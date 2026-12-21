"use client";

import { LangPicker, useT } from "@/components/lang";
import { ModePicker } from "@/components/mode";
import { EnterReveal } from "@/components/enter-reveal";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Tour, type TourStep } from "@/components/tour";
import "@/components/tabbar.css";
import { LogoMark } from "@/components/logo";
import { printTicket } from "@/components/staff/print";
import { Sheet } from "@/components/staff/sheet";
import { act, beep, minutes, since, soundReady, unlockSound, useDeviceFlag, useLive, useNow, useWakeLock, type Realtime } from "@/components/staff/client";
import { useStaffToast } from "@/components/staff/toast";
import { Icon } from "@/app/painel/(app)/icons";
import "./cozinha.css";

type Item = { id: string; name: string; qty: number; notes: string; options: string; status: "queued" | "preparing" | "ready" | "delivered" | "canceled"; station_id: string | null };
type Ticket = { order_id: string; table: string; tab: string; at: string; source: "customer" | "waiter"; items: Item[] };
type View = { stations: { id: string; name: string }[]; station: string | null; tickets: Ticket[] };

const STEPS: TourStep[] = [
  { title: "Tela da cozinha", body: "Os pedidos chegam aqui na hora, do mais antigo ao mais novo. Te mostro rapidinho." },
  { target: '[data-tour="stations"]', title: "Cozinha ou bar", body: "Escolha o que esta tela mostra. Fica salvo neste aparelho." },
  { target: '[data-tour="sound"]', title: "Som", body: "Ligue para tocar um aviso a cada pedido novo." },
  { target: '[data-tour="col-new"]', title: "Novos → Preparando → Prontos", body: "Toque em Começar quando for fazer e em Pronto quando sair. O garçom recebe o aviso na hora." },
  { target: '[data-tour="help"]', title: "Sempre aqui", body: "Abra este tutorial de novo quando quiser." },
];

const KEY = "rango-kds-station";
const noop = () => () => {};
const readSaved = () => { try { return localStorage.getItem(KEY) || null; } catch { return null; } };
const NEXT: Record<string, Item["status"]> = { queued: "preparing", preparing: "ready", ready: "preparing" };

/** columna del ticket: lo más atrasado manda */
const colOf = (t: Ticket) => (t.items.some((i) => i.status === "queued") ? "new" : t.items.some((i) => i.status === "preparing") ? "doing" : "done");
/** semáforo: verde hasta 10 min, amarillo hasta 20, rojo después */
const heat = (iso: string, now: number) => { const m = minutes(iso, now); return m < 10 ? "ok" : m < 20 ? "warn" : "late"; };

export function CozinhaApp({ restaurant, rt, readOnly = false, user }: { restaurant: string; rt: Realtime; readOnly?: boolean; user: string }) {
  const t = useT();
  // celular: una columna por vez, elegida en la barra de abajo
  const [col, setCol] = useState<"new" | "doing" | "done">("new");
  const [tour, setTour] = useState(false);
  // celular: hoja "Mais" (tutorial, idioma, salir)
  const [more, setMore] = useState(false);
  const closeTour = useCallback(() => setTour(false), []);
  // la estación elegida queda guardada en esta tablet (en el servidor todavía no se sabe: undefined)
  const saved = useSyncExternalStore(noop, readSaved, () => undefined);
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const station = chosen !== undefined ? chosen : saved;
  const { data, error, reload } = useLive<View>(station !== undefined ? { view: "cozinha", station: station ?? "" } : null, 3000, rt);
  const now = useNow(10000);
  const toast = useStaffToast();
  // sonido e impresión quedan elegidos en este aparato, también después de recargar
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [sound, setSound] = useDeviceFlag("rango-kds-sound");
  const [paper, setPaper] = useDeviceFlag("rango-kds-print");
  // el navegador exige un toque para dejar sonar: hasta entonces el botón lo pide
  const [ready, setReady] = useState(false);
  useWakeLock();
  const [busy, setBusy] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);

  const pick = (id: string | null) => {
    setChosen(id); seen.current = null;
    try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
  };

  // pedido nuevo: suena (si el sonido está activado)
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.tickets.map((t) => t.order_id));
    const fresh = seen.current ? data.tickets.filter((x) => !seen.current!.has(x.order_id)) : [];
    if (fresh.length && sound) beep("new");
    if (paper) for (const x of fresh) printTicket(x, data.stations.find((s) => s.id === data.station)?.name);
    seen.current = ids;
  }, [data, sound, paper]);
  useEffect(() => {
    const on = () => { unlockSound(); setTimeout(() => setReady(soundReady()), 120); };
    addEventListener("pointerdown", on);
    return () => removeEventListener("pointerdown", on);
  }, []);

  async function move(ids: string[], status: Item["status"], key: string) {
    setBusy(key);
    try { await act("item_status", { ids, status }); await reload(); }
    catch (e) { toast.show(t((e as Error).message)); }
    finally { setBusy(null); }
  }

  const tickets = data?.tickets ?? [];
  const cols = [
    { id: "new", title: "Novos", list: tickets.filter((t) => colOf(t) === "new") },
    { id: "doing", title: "Preparando", list: tickets.filter((t) => colOf(t) === "doing") },
    { id: "done", title: "Prontos", list: tickets.filter((t) => colOf(t) === "done").reverse() },
  ];
  const stationName = data?.stations.find((s) => s.id === station)?.name;

  return (
    <main className="rg-app rg-dark kds has-tabbar">
      <header className="kds-h">
        <LogoMark size={30} onDark />
        <div className="kds-title"><b>{stationName ?? t("Todos os pedidos")}</b><small>{restaurant}</small></div>
        {data && data.stations.length > 0 && (
          <nav className="rg-cats kds-stations" aria-label={t("Tela")} data-tour="stations">
            <button className={!station ? "on" : ""} onClick={() => pick(null)}>{t("Todas")}</button>
            {data.stations.map((s) => <button key={s.id} className={station === s.id ? "on" : ""} onClick={() => pick(s.id)}>{s.name}</button>)}
          </nav>
        )}
        <button className="rg-x hide-on-phone" aria-label={t("Como funciona")} title={t("Como funciona")} data-tour="help" onClick={() => setTour(true)}><Icon name="help" /></button>
        <button data-tour="sound" className={`rg-btn sm ${mounted && sound && ready ? "ok" : "ghost"}`} aria-pressed={mounted && sound} onClick={() => { unlockSound(); const on = !(sound && ready); setSound(on); if (on) setTimeout(() => { beep("new"); setReady(soundReady()); }, 80); }}>{!mounted || !sound ? t("Ligar som") : ready ? t("Som ligado") : t("Toque para ativar o som")}</button>
        {!readOnly && <button className={`rg-btn sm hide-on-phone ${mounted && paper ? "ok" : "ghost"}`} aria-pressed={mounted && paper} title={t("Imprime cada pedido novo na impressora deste aparelho")} onClick={() => setPaper(!paper)}><Icon name="print" />{mounted && paper ? t("Imprimindo pedidos") : t("Imprimir pedidos")}</button>}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga completa: el painel trae el tema del restaurante */}
        {readOnly && <a className="rg-btn sm ghost" href="/painel/salao">{t("Voltar ao salão")}</a>}
        <LangPicker compact className="hide-on-phone" />
        <ModePicker compact className="hide-on-phone compact-ic" />
        <form action="/painel/sair" method="post" className="hide-on-phone"><button className="rg-x" aria-label={t("Sair")} title={t("Sair")}><Icon name="out" /></button></form>
      </header>

      {error && <p className="rg-err" style={{ margin: "12px 16px 0" }}>{t(error)}</p>}
      {!data ? <p className="rg-empty">{t("Carregando pedidos…")}</p> : (
        <div className="kds-board">
          {cols.map((c) => (
            <section key={c.id} className={`kds-col kds-${c.id}${col === c.id ? " on" : ""}`} data-tour={`col-${c.id}`}>
              <h2>{t(c.title)} <em>{c.list.length}</em></h2>
              {!c.list.length && <p className="kds-empty">{c.id === "new" ? t("Nenhum pedido novo") : c.id === "doing" ? t("Nada no fogo") : t("Os prontos aparecem aqui por 10 minutos")}</p>}
              {c.list.map((tk) => {
                const queued = tk.items.filter((i) => i.status === "queued");
                const doing = tk.items.filter((i) => i.status === "preparing");
                const done = tk.items.filter((i) => i.status === "ready");
                return (
                  <article key={tk.order_id} className={`kds-t heat-${c.id === "done" ? "done" : heat(tk.at, now)}`}>
                    <header>
                      <b>{t("Mesa {n}", { n: tk.table })}</b>
                      <button className="kds-print" aria-label={t("Imprimir pedido da mesa {n}", { n: tk.table })} title={t("Imprimir")} onClick={() => printTicket(tk, stationName)}><Icon name="print" /></button>
                      <span className="kds-time"><Icon name="clock" />{since(tk.at, now)}</span>
                    </header>
                    <p className="kds-meta">{tk.tab}{tk.source === "waiter" ? ` · ${t("lançado pelo garçom")}` : ""}</p>
                    <ul>
                      {tk.items.map((i) => (
                        <li key={i.id}>
                          <button className={`kds-i st-${i.status}`} disabled={busy !== null || readOnly} onClick={() => move([i.id], NEXT[i.status], i.id)}
                            title={i.status === "queued" ? t("Começar") : i.status === "preparing" ? t("Marcar pronto") : t("Voltar para preparando")}>
                            <span className="kds-q">{i.qty}</span>
                            <span className="kds-n">{i.name}{i.options && <em>{i.options}</em>}{i.notes && <small>{i.notes}</small>}</span>
                            <span className="kds-s">{t(i.status === "queued" ? "novo" : i.status === "preparing" ? "fazendo" : "pronto")}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {!readOnly && <footer>
                      {queued.length > 0 && <button className="rg-btn wide" disabled={busy !== null} onClick={() => move(queued.map((i) => i.id), "preparing", tk.order_id)}>{t(queued.length > 1 ? "Começar tudo" : "Começar")}</button>}
                      {!queued.length && doing.length > 0 && <button className="rg-btn ok wide" disabled={busy !== null} onClick={() => move(doing.map((i) => i.id), "ready", tk.order_id)}>{t(doing.length > 1 ? "Pronto tudo" : "Pronto")}</button>}
                      {c.id === "done" && <button className="rg-btn ghost wide" disabled={busy !== null} onClick={() => move(done.map((i) => i.id), "preparing", tk.order_id)}>{t("Desfazer")}</button>}
                    </footer>}
                  </article>
                );
              })}
            </section>
          ))}
        </div>
      )}
      <nav className="tabbar" aria-label={t("Pedidos")}>
        {cols.map((c) => (
          <button key={c.id} className={`tabbar-i${col === c.id ? " on" : ""}`} onClick={() => setCol(c.id as typeof col)} data-tour={c.id === "new" ? "col-new" : undefined}>
            <Icon name={c.id === "new" ? "bell" : c.id === "doing" ? "flame" : "check"} /><span>{t(c.id === "doing" ? "No fogo" : c.title)}</span>
            {c.list.length > 0 && <em className="tabbar-badge">{c.list.length}</em>}
          </button>
        ))}
        <button className={`tabbar-i${more ? " on" : ""}`} onClick={() => setMore(true)} data-tour="help"><Icon name="burger" /><span>{t("Mais")}</span></button>
      </nav>
      {more && (
        <Sheet label={t("Mais")} className="rg-more" onClose={() => setMore(false)}>
            <header className="rg-sheet-h"><h2>{restaurant}</h2><button className="rg-x" onClick={() => setMore(false)} aria-label={t("Fechar")}><Icon name="close" /></button></header>
            <div className="rg-sheet-b">
              <button className="rg-btn ghost wide" onClick={() => { setMore(false); setTour(true); }}><Icon name="help" />{t("Como funciona")}</button>
              <div className="rg-block"><h4>{t("Idioma")}</h4><LangPicker className="block" /></div>
              <div className="rg-block"><h4>{t("Aparência da tela")}</h4><ModePicker className="block" /></div>
              <form action="/painel/sair" method="post"><button className="rg-btn ghost wide"><Icon name="out" />{t("Sair")}</button></form>
            </div>
        </Sheet>
      )}
      <EnterReveal />
      <Tour steps={STEPS} scope="cozinha" user={user} open={tour} onClose={closeTour} />
      {toast.node}
    </main>
  );
}
