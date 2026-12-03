"use client";

import { LangPicker, useT } from "@/components/lang";
import { ModePicker } from "@/components/mode";
import { EnterReveal } from "@/components/enter-reveal";
import { useCallback, useEffect, useRef, useState } from "react";
import { Tour, type TourStep } from "@/components/tour";
import "@/components/tabbar.css";
import { LogoMark } from "@/components/logo";
import { act, beep, since, unlockSound, useLive, useNow, vibrate, type Realtime } from "@/components/staff/client";
import { FloorMap, Legend, type FloorTable, type Sector } from "@/components/staff/floor-map";
import { TableSheet } from "@/components/staff/table-sheet";
import { useStaffToast } from "@/components/staff/toast";
import { Icon } from "@/app/painel/(app)/icons";

type View = {
  me: { id: string; name: string; role: string; on_shift: boolean };
  calls: { id: string; type: "waiter" | "bill"; note: string; at: string; escalated: boolean; table: string; table_id: string }[];
  ready: { id: string; name: string; qty: number; notes: string; at: string; table: string; table_id: string }[];
  news: { id: string; at: string; by_customer: boolean; table: string; table_id: string; summary: string }[];
  tables: FloorTable[];
  sectors: Sector[];
};

const STEPS: TourStep[] = [
  { title: "Seu app de garçom", body: "Aqui chegam os chamados das mesas e os pratos prontos. Te mostro rapidinho." },
  { target: '[data-tour="shift"]', title: "Turno", body: "Ligue quando começar a trabalhar: só quem está em turno recebe mesas novas." },
  { target: '[data-tour="push"]', title: "Avisos no celular", body: "Ative para o celular tocar e vibrar com chamados e pratos prontos, mesmo bloqueado." },
  { target: '[data-tour="now"]', title: "Agora", body: "Chamados das mesas e o que está pronto na cozinha para levar. Toque em Atendido ou Entreguei quando terminar." },
  { target: '[data-tour="tables"]', title: "Mesas", body: "O mapa do salão. Abra uma mesa para lançar pedidos, ver a conta e fechar." },
  { target: '[data-tour="help"]', title: "Sempre aqui", body: "Abra este tutorial de novo quando quiser." },
];

type PushState = "checking" | "on" | "off" | "denied" | "unsupported" | "ios-install";

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function GarcomApp({ restaurant, me, pushKey, rt }: { restaurant: string; me: { id: string; name: string; role: string }; pushKey: string; rt: Realtime }) {
  const t = useT();
  const { data, error, reload } = useLive<View>({ view: "garcom" }, 4000, rt);
  const now = useNow();
  const toast = useStaffToast();
  const showToast = toast.show;
  const [tab, setTab] = useState<"now" | "tables">("now");
  const [onlyMine, setOnlyMine] = useState(me.role === "waiter");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [push, setPush] = useState<PushState>("checking");
  const seen = useRef<Set<string> | null>(null);
  const [tour, setTour] = useState(false);
  // celular: hoja "Mais" (tutorial, idioma, salir)
  const [more, setMore] = useState(false);
  const closeTour = useCallback(() => setTour(false), []);
  // pedidos nuevos que ya vio (se guardan en el celular)
  const [dismissed, setDismissed] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("rango_seen_news") ?? "[]"); } catch { return []; } });
  const dismiss = (ids: string[]) => {
    const next = [...new Set([...dismissed, ...ids])].slice(-200);
    setDismissed(next);
    try { localStorage.setItem("rango_seen_news", JSON.stringify(next)); } catch { /* sin almacenamiento */ }
  };

  // primer toque: habilita el sonido de los avisos
  useEffect(() => {
    const on = () => unlockSound();
    addEventListener("pointerdown", on, { once: true });
    return () => removeEventListener("pointerdown", on);
  }, []);

  // avisos con la pantalla abierta: suena y vibra cuando llega un chamado o un plato pronto
  useEffect(() => {
    if (!data) return;
    const ids = new Set([...data.calls.map((c) => "c" + c.id), ...data.ready.map((r) => "r" + r.id), ...data.news.map((n) => "n" + n.id)]);
    if (seen.current) {
      const fresh = [...ids].filter((id) => !seen.current!.has(id));
      if (fresh.some((id) => id.startsWith("c"))) { beep("call"); vibrate([200, 100, 200]); }
      else if (fresh.length) { beep("ready"); vibrate(150); }
      const order = data.news.find((n) => fresh.includes("n" + n.id));
      if (order) showToast(t("Mesa {n}: pedido novo", { n: order.table }));
    }
    seen.current = ids;
  }, [data, t, showToast]);

  // estado de los avisos push (funcionan con el celular bloqueado)
  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      if (!pushKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setPush(ios && !standalone ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") { setPush("denied"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      if (sub) { act("push_sub", { sub: sub.toJSON() }).catch(() => {}); setPush("on"); }
      else setPush("off");
    })().catch(() => setPush("unsupported"));
  }, [pushKey]);

  async function enablePush() {
    unlockSound();
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { setPush("denied"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(pushKey) });
      await act("push_sub", { sub: sub.toJSON() });
      setPush("on");
      toast.show(t("Avisos ativados neste celular"));
    } catch (e) { toast.show(t((e as Error).message || "Não foi possível ativar os avisos")); }
  }

  async function run(op: string, payload: Record<string, unknown>, ok: string) {
    setBusy(true);
    try { await act(op, payload); toast.show(t(ok)); await reload(); }
    catch (e) { toast.show(t((e as Error).message)); }
    finally { setBusy(false); }
  }

  const onShift = data?.me.on_shift ?? false;
  const news = data ? data.news.filter((n) => !dismissed.includes(n.id)) : [];
  const urgent = (data?.calls.length ?? 0) + (data?.ready.length ?? 0) + news.length;
  const readyByTable = data ? [...new Set(data.ready.map((r) => r.table_id))].map((id) => ({ id, label: data.ready.find((r) => r.table_id === id)!.table, items: data.ready.filter((r) => r.table_id === id) })) : [];
  const tables = data ? (onlyMine ? data.tables.filter((t) => t.waiter_id === me.id || (t.state !== "free" && !t.waiter_id)) : data.tables) : [];

  return (
    <main className="rg-app has-tabbar" style={{ paddingBottom: 90 }}>
      <header style={{ position: "sticky", top: 0, zIndex: 20, display: "flex", alignItems: "center", gap: 12, padding: "calc(12px + env(safe-area-inset-top)) 16px 12px", background: "color-mix(in srgb, var(--bg) 92%, transparent)", backdropFilter: "blur(10px)", borderBottom: "1px solid var(--border)" }}>
        <LogoMark size={34} />
        <div style={{ flex: 1, minWidth: 0, display: "grid" }}>
          <b style={{ fontFamily: "var(--font-head)", fontSize: 18, lineHeight: 1.1 }}>{t("Olá, {n}", { n: me.name })}</b>
          <small className="rg-muted" style={{ fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{restaurant}</small>
        </div>
        <button className="rg-x hide-on-phone" aria-label={t("Como funciona")} title={t("Como funciona")} data-tour="help" onClick={() => setTour(true)}><Icon name="help" /></button>
        <label className="rg-check" style={{ fontSize: 13, fontWeight: 700 }} data-tour="shift">
          <span className="sw"><input type="checkbox" checked={onShift} disabled={!data || busy} onChange={(e) => run("on_shift", { on: e.target.checked }, e.target.checked ? t("Você entrou no turno") : t("Você saiu do turno"))} /><i style={{ background: onShift ? "#2F9E5B" : "var(--border)" }} /></span>
          {onShift ? t("Em turno") : t("Fora")}
        </label>
        <LangPicker compact className="hide-on-phone" />
        <ModePicker compact className="hide-on-phone compact-ic" />
        <form action="/painel/sair" method="post" className="hide-on-phone"><button className="rg-x" aria-label={t("Sair")} title={t("Sair")}><Icon name="out" /></button></form>
      </header>

      <div style={{ display: "grid", gap: 14, padding: "14px 16px", maxWidth: 760, margin: "0 auto" }}>
        {error && <p className="rg-err">{t(error)}</p>}
        {data && !onShift && me.role === "waiter" && (
          <div className="rg-callrow rg-busy" style={{ alignItems: "center" }}>
            <span><b>{t("Você está fora do turno")}</b><small>{t("Mesas novas não vêm para você.")}</small></span>
            <button className="rg-btn sm" disabled={busy} onClick={() => run("on_shift", { on: true }, "Você entrou no turno")}>{t("Entrar")}</button>
          </div>
        )}
        {push === "off" && (
          <div className="rg-callrow rg-ready" data-tour="push">
            <span><b>{t("Receba avisos no celular")}</b><small>{t("Chamados e pratos prontos, mesmo com a tela bloqueada.")}</small></span>
            <button className="rg-btn sm" onClick={enablePush}>{t("Ativar")}</button>
          </div>
        )}
        {push === "ios-install" && (
          <div className="rg-callrow rg-ready">
            <span><b>{t("No iPhone: instale o app para receber avisos")}</b><small>{t("Toque em Compartilhar")} <b>⬆</b> {t("→ “Adicionar à Tela de Início” e abra o Rango Garçom por lá.")}</small></span>
          </div>
        )}
        {push === "denied" && <p className="rg-muted" style={{ fontSize: 13 }}>{t("Os avisos estão bloqueados neste navegador. Libere nas configurações do site para receber chamados com a tela bloqueada.")}</p>}

        <nav className="rg-seg hide-on-phone" style={{ gridTemplateColumns: "1fr 1fr" }} aria-label={t("Seções")}>
          <button className={tab === "now" ? "on" : ""} onClick={() => setTab("now")} data-tour="now">{t("Agora")}{urgent ? ` · ${urgent}` : ""}</button>
          <button className={tab === "tables" ? "on" : ""} onClick={() => setTab("tables")} data-tour="tables">{t("Mesas")}</button>
        </nav>

        {!data ? <p className="rg-empty">{t("Carregando…")}</p> : tab === "now" ? (
          <>
            {news.length > 0 && (
              <section className="rg-block">
                <h4 style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>{t("Pedidos novos")}
                  {news.length > 1 && <button className="rg-btn sm ghost" onClick={() => dismiss(news.map((n) => n.id))}>{t("Marcar tudo como visto")}</button>}
                </h4>
                <div className="rg-calls">
                  {news.map((n) => (
                    <div key={n.id} className="rg-callrow rg-new">
                      <span>
                        <b style={{ fontSize: 17 }}>{t("Mesa {n}", { n: n.table })} · {n.by_customer ? t("pedido pelo QR") : t("pedido lançado")}</b>
                        <small>{n.summary} · {t("há {t}", { t: since(n.at, now) })}</small>
                      </span>
                      <button className="rg-btn sm ghost" onClick={() => { dismiss([n.id]); setOpen(n.table_id); }}>{t("Abrir")}</button>
                      <button className="rg-btn sm" onClick={() => dismiss([n.id])}>{t("Visto")}</button>
                    </div>
                  ))}
                </div>
              </section>
            )}
            <section className="rg-block">
              <h4>{t("Chamados")}</h4>
              {data.calls.length ? (
                <div className="rg-calls">
                  {data.calls.map((c) => (
                    <div key={c.id} className={`rg-callrow ${c.type === "bill" ? "rg-bill" : "rg-call"}`}>
                      <span>
                        <b style={{ fontSize: 17 }}>{t("Mesa {n}", { n: c.table })} · {c.type === "bill" ? t("pediu a conta") : t("chamando")}</b>
                        <small>{t("há {t}", { t: since(c.at, now) })}{c.note ? ` · ${t(c.note)}` : ""}{c.escalated ? ` · ${t("sem resposta, avisado a todos")}` : ""}</small>
                      </span>
                      <button className="rg-btn sm ghost" onClick={() => setOpen(c.table_id)}>{t("Abrir")}</button>
                      <button className="rg-btn sm ok" disabled={busy} onClick={() => run("resolve_call", { id: c.id }, t("Mesa {n} atendida", { n: c.table }))}>{t("Atendido")}</button>
                    </div>
                  ))}
                </div>
              ) : <p className="rg-empty" style={{ padding: 10 }}>{t("Nenhum chamado agora.")}</p>}
            </section>

            <section className="rg-block">
              <h4>{t("Pronto para levar")}</h4>
              {readyByTable.length ? readyByTable.map((g) => (
                <div key={g.id} className="rg-tab rg-ready" style={{ borderColor: "var(--st)" }}>
                  <div className="rg-tab-h">
                    <span style={{ fontSize: 17 }}>{t("Mesa {n}", { n: g.label })}</span>
                    <button className="rg-btn sm ok" disabled={busy} onClick={() => run("item_status", { ids: g.items.map((i) => i.id), status: "delivered" }, t("Mesa {n}: entregue", { n: g.label }))}>{t("Entreguei tudo")}</button>
                  </div>
                  {g.items.map((i) => (
                    <div key={i.id} className="rg-item">
                      <span className="q">{i.qty}×</span>
                      <span className="n"><b>{i.name}</b>{i.notes && <small>{i.notes}</small>}</span>
                      <span className="rg-muted" style={{ fontSize: 12.5 }}>{since(i.at, now)}</span>
                    </div>
                  ))}
                </div>
              )) : <p className="rg-empty" style={{ padding: 10 }}>{t("Nada esperando na cozinha.")}</p>}
            </section>
          </>
        ) : (
          <>
            <div className="rg-row" style={{ justifyContent: "space-between" }}>
              <div className="rg-cats">
                <button className={onlyMine ? "on" : ""} onClick={() => setOnlyMine(true)}>{t("Minhas")}</button>
                <button className={!onlyMine ? "on" : ""} onClick={() => setOnlyMine(false)}>{t("Todas")}</button>
              </div>
            </div>
            <Legend />
            {onlyMine && !tables.length ? <p className="rg-empty">{t("Nenhuma mesa com você agora. Veja")} <button className="rg-btn sm ghost" onClick={() => setOnlyMine(false)}>{t("todas")}</button></p>
              : <FloorMap tables={tables} sectors={data.sectors} now={now} me={me.id} onOpen={setOpen} />}
          </>
        )}
      </div>

      {/* celular: pestañas abajo, como una app */}
      <nav className="tabbar" aria-label={t("Seções")}>
        <button className={`tabbar-i${tab === "now" ? " on" : ""}`} onClick={() => setTab("now")} data-tour="now"><Icon name="bell" /><span>{t("Agora")}</span>{urgent > 0 && <em className="tabbar-badge">{urgent}</em>}</button>
        <button className={`tabbar-i${tab === "tables" ? " on" : ""}`} onClick={() => setTab("tables")} data-tour="tables"><Icon name="table" /><span>{t("Mesas")}</span></button>
        <button className={`tabbar-i${more ? " on" : ""}`} onClick={() => setMore(true)} data-tour="help"><Icon name="burger" /><span>{t("Mais")}</span></button>
      </nav>
      {more && (
        <div className="rg-sheet-wrap" role="dialog" aria-modal aria-label={t("Mais")} onClick={(e) => { if (e.target === e.currentTarget) setMore(false); }}>
          <div className="rg-sheet rg-more">
            <header className="rg-sheet-h"><h2>{me.name}</h2><button className="rg-x" onClick={() => setMore(false)} aria-label={t("Fechar")}><Icon name="close" /></button></header>
            <div className="rg-sheet-b">
              <button className="rg-btn ghost wide" onClick={() => { setMore(false); setTour(true); }}><Icon name="help" />{t("Como funciona")}</button>
              <div className="rg-block"><h4>{t("Idioma")}</h4><LangPicker className="block" /></div>
              <div className="rg-block"><h4>{t("Aparência da tela")}</h4><ModePicker className="block" /></div>
              <form action="/painel/sair" method="post"><button className="rg-btn ghost wide"><Icon name="out" />{t("Sair")}</button></form>
            </div>
          </div>
        </div>
      )}
      <EnterReveal />
      <Tour steps={STEPS} scope="garcom" user={me.id} open={tour} onClose={closeTour} />

      {open && <TableSheet tableId={open} role={me.role} rt={rt} toast={toast.show} onClose={() => { setOpen(null); reload(); }} />}
      {toast.node}
    </main>
  );
}
