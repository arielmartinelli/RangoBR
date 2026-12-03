"use client";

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
  const { data, error, reload } = useLive<View>({ view: "garcom" }, 4000, rt);
  const now = useNow();
  const toast = useStaffToast();
  const [tab, setTab] = useState<"now" | "tables">("now");
  const [onlyMine, setOnlyMine] = useState(me.role === "waiter");
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [push, setPush] = useState<PushState>("checking");
  const seen = useRef<Set<string> | null>(null);
  const [tour, setTour] = useState(false);
  const closeTour = useCallback(() => setTour(false), []);

  // primer toque: habilita el sonido de los avisos
  useEffect(() => {
    const on = () => unlockSound();
    addEventListener("pointerdown", on, { once: true });
    return () => removeEventListener("pointerdown", on);
  }, []);

  // avisos con la pantalla abierta: suena y vibra cuando llega un chamado o un plato pronto
  useEffect(() => {
    if (!data) return;
    const ids = new Set([...data.calls.map((c) => "c" + c.id), ...data.ready.map((r) => "r" + r.id)]);
    if (seen.current) {
      const fresh = [...ids].filter((id) => !seen.current!.has(id));
      if (fresh.some((id) => id.startsWith("c"))) { beep("call"); vibrate([200, 100, 200]); }
      else if (fresh.length) { beep("ready"); vibrate(150); }
    }
    seen.current = ids;
  }, [data]);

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
      toast.show("Avisos ativados neste celular");
    } catch (e) { toast.show((e as Error).message || "Não foi possível ativar os avisos"); }
  }

  async function run(op: string, payload: Record<string, unknown>, ok: string) {
    setBusy(true);
    try { await act(op, payload); toast.show(ok); await reload(); }
    catch (e) { toast.show((e as Error).message); }
    finally { setBusy(false); }
  }

  const onShift = data?.me.on_shift ?? false;
  const urgent = (data?.calls.length ?? 0) + (data?.ready.length ?? 0);
  const readyByTable = data ? [...new Set(data.ready.map((r) => r.table_id))].map((id) => ({ id, label: data.ready.find((r) => r.table_id === id)!.table, items: data.ready.filter((r) => r.table_id === id) })) : [];
  const tables = data ? (onlyMine ? data.tables.filter((t) => t.waiter_id === me.id || (t.state !== "free" && !t.waiter_id)) : data.tables) : [];

  return (
    <main className="rg-app has-tabbar" style={{ paddingBottom: 90 }}>
      <header style={{ position: "sticky", top: 0, zIndex: 20, display: "flex", alignItems: "center", gap: 12, padding: "calc(12px + env(safe-area-inset-top)) 16px 12px", background: "color-mix(in srgb, var(--bg) 92%, transparent)", backdropFilter: "blur(10px)", borderBottom: "1px solid var(--border)" }}>
        <LogoMark size={34} />
        <div style={{ flex: 1, minWidth: 0, display: "grid" }}>
          <b style={{ fontFamily: "var(--font-head)", fontSize: 18, lineHeight: 1.1 }}>Olá, {me.name}</b>
          <small className="rg-muted" style={{ fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{restaurant}</small>
        </div>
        <button className="rg-x hide-on-phone" aria-label="Como funciona" title="Como funciona" data-tour="help" onClick={() => setTour(true)}><Icon name="help" /></button>
        <label className="rg-check" style={{ fontSize: 13, fontWeight: 700 }} data-tour="shift">
          <span className="sw"><input type="checkbox" checked={onShift} disabled={!data || busy} onChange={(e) => run("on_shift", { on: e.target.checked }, e.target.checked ? "Você entrou no turno" : "Você saiu do turno")} /><i style={{ background: onShift ? "#2F9E5B" : "var(--border)" }} /></span>
          {onShift ? "Em turno" : "Fora"}
        </label>
        <form action="/painel/sair" method="post"><button className="rg-x" aria-label="Sair" title="Sair"><Icon name="out" /></button></form>
      </header>

      <div style={{ display: "grid", gap: 14, padding: "14px 16px", maxWidth: 760, margin: "0 auto" }}>
        {error && <p className="rg-err">{error}</p>}
        {data && !onShift && me.role === "waiter" && (
          <div className="rg-callrow rg-busy" style={{ alignItems: "center" }}>
            <span><b>Você está fora do turno</b><small>Mesas novas não vêm para você.</small></span>
            <button className="rg-btn sm" disabled={busy} onClick={() => run("on_shift", { on: true }, "Você entrou no turno")}>Entrar</button>
          </div>
        )}
        {push === "off" && (
          <div className="rg-callrow rg-ready" data-tour="push">
            <span><b>Receba avisos no celular</b><small>Chamados e pratos prontos, mesmo com a tela bloqueada.</small></span>
            <button className="rg-btn sm" onClick={enablePush}>Ativar</button>
          </div>
        )}
        {push === "ios-install" && (
          <div className="rg-callrow rg-ready">
            <span><b>No iPhone: instale o app para receber avisos</b><small>Toque em Compartilhar <b>⬆</b> → “Adicionar à Tela de Início” e abra o Rango Garçom por lá.</small></span>
          </div>
        )}
        {push === "denied" && <p className="rg-muted" style={{ fontSize: 13 }}>Os avisos estão bloqueados neste navegador. Libere nas configurações do site para receber chamados com a tela bloqueada.</p>}

        <nav className="rg-seg hide-on-phone" style={{ gridTemplateColumns: "1fr 1fr" }} aria-label="Seções">
          <button className={tab === "now" ? "on" : ""} onClick={() => setTab("now")} data-tour="now">Agora{urgent ? ` · ${urgent}` : ""}</button>
          <button className={tab === "tables" ? "on" : ""} onClick={() => setTab("tables")} data-tour="tables">Mesas</button>
        </nav>

        {!data ? <p className="rg-empty">Carregando…</p> : tab === "now" ? (
          <>
            <section className="rg-block">
              <h4>Chamados</h4>
              {data.calls.length ? (
                <div className="rg-calls">
                  {data.calls.map((c) => (
                    <div key={c.id} className={`rg-callrow ${c.type === "bill" ? "rg-bill" : "rg-call"}`}>
                      <span>
                        <b style={{ fontSize: 17 }}>Mesa {c.table} · {c.type === "bill" ? "pediu a conta" : "chamando"}</b>
                        <small>há {since(c.at, now)}{c.note ? ` · ${c.note}` : ""}{c.escalated ? " · sem resposta, avisado a todos" : ""}</small>
                      </span>
                      <button className="rg-btn sm ghost" onClick={() => setOpen(c.table_id)}>Abrir</button>
                      <button className="rg-btn sm ok" disabled={busy} onClick={() => run("resolve_call", { id: c.id }, `Mesa ${c.table} atendida`)}>Atendido</button>
                    </div>
                  ))}
                </div>
              ) : <p className="rg-empty" style={{ padding: 10 }}>Nenhum chamado agora.</p>}
            </section>

            <section className="rg-block">
              <h4>Pronto para levar</h4>
              {readyByTable.length ? readyByTable.map((g) => (
                <div key={g.id} className="rg-tab rg-ready" style={{ borderColor: "var(--st)" }}>
                  <div className="rg-tab-h">
                    <span style={{ fontSize: 17 }}>Mesa {g.label}</span>
                    <button className="rg-btn sm ok" disabled={busy} onClick={() => run("item_status", { ids: g.items.map((i) => i.id), status: "delivered" }, `Mesa ${g.label}: entregue`)}>Entreguei tudo</button>
                  </div>
                  {g.items.map((i) => (
                    <div key={i.id} className="rg-item">
                      <span className="q">{i.qty}×</span>
                      <span className="n"><b>{i.name}</b>{i.notes && <small>{i.notes}</small>}</span>
                      <span className="rg-muted" style={{ fontSize: 12.5 }}>{since(i.at, now)}</span>
                    </div>
                  ))}
                </div>
              )) : <p className="rg-empty" style={{ padding: 10 }}>Nada esperando na cozinha.</p>}
            </section>
          </>
        ) : (
          <>
            <div className="rg-row" style={{ justifyContent: "space-between" }}>
              <div className="rg-cats">
                <button className={onlyMine ? "on" : ""} onClick={() => setOnlyMine(true)}>Minhas</button>
                <button className={!onlyMine ? "on" : ""} onClick={() => setOnlyMine(false)}>Todas</button>
              </div>
            </div>
            <Legend />
            {onlyMine && !tables.length ? <p className="rg-empty">Nenhuma mesa com você agora. Veja <button className="rg-btn sm ghost" onClick={() => setOnlyMine(false)}>todas</button></p>
              : <FloorMap tables={tables} sectors={data.sectors} now={now} me={me.id} onOpen={setOpen} />}
          </>
        )}
      </div>

      {/* celular: pestañas abajo, como una app */}
      <nav className="tabbar" aria-label="Seções">
        <button className={`tabbar-i${tab === "now" ? " on" : ""}`} onClick={() => setTab("now")} data-tour="now"><Icon name="bell" /><span>Agora</span>{urgent > 0 && <em className="tabbar-badge">{urgent}</em>}</button>
        <button className={`tabbar-i${tab === "tables" ? " on" : ""}`} onClick={() => setTab("tables")} data-tour="tables"><Icon name="table" /><span>Mesas</span></button>
        <button className="tabbar-i" onClick={() => setTour(true)} data-tour="help"><Icon name="help" /><span>Ajuda</span></button>
      </nav>
      <Tour steps={STEPS} scope="garcom" user={me.id} open={tour} onClose={closeTour} />

      {open && <TableSheet tableId={open} role={me.role} rt={rt} toast={toast.show} onClose={() => { setOpen(null); reload(); }} />}
      {toast.node}
    </main>
  );
}
