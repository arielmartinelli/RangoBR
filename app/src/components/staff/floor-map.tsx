"use client";

import { useT } from "@/components/lang";
import { Icon } from "@/app/painel/(app)/icons";
import { useState, type ReactNode } from "react";
import { fmt, since } from "./client";

export type FloorTable = {
  id: string; label: string; sector_id: string | null; state: "free" | "busy" | "ready" | "call" | "bill";
  session_id: string | null; waiter_id: string | null; waiter: string; opened_at: string | null;
  total_cents: number; items: number; pending: number; ready: number;
  calls: { id: string; type: "waiter" | "bill"; note: string; at: string; escalated: boolean }[];
  last_order: { at: string; by: string | null; summary: string } | null;
};
export type Sector = { id: string; name: string };

// cartel chico arriba a la derecha: ícono y una palabra (en mesas angostas, solo el ícono)
const FLAG: Record<FloorTable["state"], { text: string; icon: "check" | "bell" | "cash" } | null> = {
  free: null, busy: null, ready: { text: "Pronto", icon: "check" }, call: { text: "Chamando", icon: "bell" }, bill: { text: "Conta", icon: "cash" },
};

/** "pedido nuevo" se ve hasta que alguien abre la mesa en este aparato, o pasan 15 minutos */
const SEEN_KEY = "rango_seen_orders";
const NEW_FOR_MS = 15 * 60_000;
function readSeen(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}"); } catch { return {}; }
}

function Legend() {
  const t = useT();
  return (
    <div className="rg-legend">
      <span className="rg-free"><i />{t("Livre")}</span>
      <span className="rg-busy"><i />{t("Ocupada")}</span>
      <span className="rg-ready"><i />{t("Prato pronto")}</span>
      <span className="rg-call"><i />{t("Chamando")}</span>
      <span className="rg-bill"><i />{t("Pediu a conta")}</span>
    </div>
  );
}

/** orden "por situación": primero lo que pide atención, al final las libres */
const BY_STATE: { state: FloorTable["state"]; name: string }[] = [
  { state: "call", name: "Chamando o garçom" },
  { state: "bill", name: "Pediram a conta" },
  { state: "ready", name: "Prato pronto para levar" },
  { state: "busy", name: "Ocupadas, em atendimento" },
  { state: "free", name: "Livres" },
];
const VIEW_KEY = "rango_floor_view";

/** mapa de mesas: por situación (llamando, cuenta, listo, ocupada, libre) o por praça */
export function FloorMap({ tables, sectors, now, me, onOpen, filter }: { tables: FloorTable[]; sectors: Sector[]; now: number; me?: string; onOpen: (id: string) => void; /** botones extra en la misma fila (ej. Minhas / Todas) */ filter?: ReactNode }) {
  const t = useT();
  const [seen, setSeen] = useState<Record<string, string>>(readSeen);
  const isNew = (tb: FloorTable) => {
    const o = tb.last_order;
    if (!o || (me && o.by === me) || now - new Date(o.at).getTime() > NEW_FOR_MS) return false;
    return !seen[tb.id] || seen[tb.id] < o.at;
  };
  const open = (tb: FloorTable) => {
    if (tb.last_order) {
      const next = { ...seen, [tb.id]: tb.last_order.at };
      setSeen(next);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
    }
    onOpen(tb.id);
  };
  const [view, setView] = useState<"state" | "sector">(() => { try { return localStorage.getItem(VIEW_KEY) === "sector" ? "sector" : "state"; } catch { return "state"; } });
  const pickView = (v: "state" | "sector") => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* sin almacenamiento */ } };
  const sectorName = (id: string | null) => sectors.find((s) => s.id === id)?.name;
  const groups = view === "state"
    ? BY_STATE.map((g) => ({ id: g.state, name: t(g.name), state: g.state, tables: tables.filter((tb) => tb.state === g.state) })).filter((g) => g.tables.length)
    : [...sectors.map((s) => ({ id: s.id, name: s.name })), { id: "", name: sectors.length ? t("Sem praça") : t("Mesas") }]
      .map((g) => ({ ...g, state: null, tables: tables.filter((tb) => (tb.sector_id ?? "") === g.id) }))
      .filter((g) => g.tables.length);
  if (!tables.length) return <>{filter && <div className="rg-floor-bar">{filter}</div>}<p className="rg-empty">{filter ? t("Nenhuma mesa com você agora.") : t("Nenhuma mesa cadastrada ainda. O dono cadastra em Painel → Mesas e QR.")}</p></>;
  return (
    <>
      <div className="rg-floor-bar">{filter}<div className="rg-cats rg-floor-view" role="tablist" aria-label={t("Organizar mesas")}>
        <button role="tab" aria-selected={view === "state"} className={view === "state" ? "on" : ""} onClick={() => pickView("state")}>{t("Por situação")}</button>
        <button role="tab" aria-selected={view === "sector"} className={view === "sector" ? "on" : ""} onClick={() => pickView("sector")}>{t("Por praça")}</button>
      </div></div>
      {/* por situación, cada grupo ya dice qué es: la leyenda de colores solo hace falta por praça */}
      {view === "sector" && <Legend />}
      {groups.map((g) => {
        const busy = g.tables.filter((t) => t.state !== "free").length;
        return (
          <section key={g.id || "none"} className={`rg-sector${g.state ? ` rg-by-state rg-${g.state}` : ""}`}>
            <h3>{g.state && <i className="rg-dot" />}{g.name} <small>{g.state ? (g.tables.length === 1 ? t("1 mesa") : t("{n} mesas", { n: g.tables.length })) : t("{a} de {b} ocupadas", { a: busy, b: g.tables.length })}</small></h3>
            <div className="rg-tables">
              {g.tables.map((tb) => {
                const flag = FLAG[tb.state], fresh = isNew(tb);
                return (
                <button key={tb.id} className={`rg-t rg-${tb.state}${me && tb.waiter_id === me ? " mine" : ""}${fresh ? " fresh" : ""}`} onClick={() => open(tb)} aria-label={t("Mesa {n}", { n: tb.label })}>
                  <span className="rg-t-top">
                    <b>{tb.label}</b>
                    {flag && <span className="rg-t-flag" title={t(flag.text)}><Icon name={flag.icon} /><span>{t(flag.text)}</span></span>}
                  </span>
                  {fresh && <span className="rg-t-new" title={tb.last_order!.summary}>{t("Pedido novo")} · {since(tb.last_order!.at, now)}</span>}
                  {view === "state" && sectorName(tb.sector_id) && <small className="rg-t-sector">{sectorName(tb.sector_id)}</small>}
                  {tb.state === "free" ? <small>{t("Livre")}</small> : (
                    <>
                      <span className="rg-t-total">{fmt(tb.total_cents)}</span>
                      <small>{since(tb.opened_at, now)}{tb.waiter ? ` · ${tb.waiter}` : ` · ${t("sem garçom")}`}{tb.pending ? ` · ${t("{n} na cozinha", { n: tb.pending })}` : ""}</small>
                    </>
                  )}
                </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
