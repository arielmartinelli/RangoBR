"use client";

import { fmt, since } from "./client";

export type FloorTable = {
  id: string; label: string; sector_id: string | null; state: "free" | "busy" | "ready" | "call" | "bill";
  session_id: string | null; waiter_id: string | null; waiter: string; opened_at: string | null;
  total_cents: number; items: number; pending: number; ready: number;
  calls: { id: string; type: "waiter" | "bill"; note: string; at: string; escalated: boolean }[];
};
export type Sector = { id: string; name: string };

const FLAG: Record<FloorTable["state"], string> = { free: "", busy: "", ready: "PRONTO", call: "CHAMANDO", bill: "CONTA" };

export function Legend() {
  return (
    <div className="rg-legend">
      <span className="rg-free"><i />Livre</span>
      <span className="rg-busy"><i />Ocupada</span>
      <span className="rg-ready"><i />Prato pronto</span>
      <span className="rg-call"><i />Chamando</span>
      <span className="rg-bill"><i />Pediu a conta</span>
    </div>
  );
}

/** mapa de mesas agrupado por praça, con el color del estado de cada una */
export function FloorMap({ tables, sectors, now, me, onOpen }: { tables: FloorTable[]; sectors: Sector[]; now: number; me?: string; onOpen: (id: string) => void }) {
  const groups = [...sectors.map((s) => ({ id: s.id, name: s.name })), { id: "", name: sectors.length ? "Sem praça" : "Mesas" }]
    .map((g) => ({ ...g, tables: tables.filter((t) => (t.sector_id ?? "") === g.id) }))
    .filter((g) => g.tables.length);
  if (!tables.length) return <p className="rg-empty">Nenhuma mesa cadastrada ainda. O dono cadastra em Painel → Mesas e QR.</p>;
  return (
    <>
      {groups.map((g) => {
        const busy = g.tables.filter((t) => t.state !== "free").length;
        return (
          <section key={g.id || "none"} className="rg-sector">
            <h3>{g.name} <small>{busy} de {g.tables.length} ocupadas</small></h3>
            <div className="rg-tables">
              {g.tables.map((t) => (
                <button key={t.id} className={`rg-t rg-${t.state}${me && t.waiter_id === me ? " mine" : ""}`} onClick={() => onOpen(t.id)} aria-label={`Mesa ${t.label}`}>
                  {FLAG[t.state] && <span className="rg-t-flag">{FLAG[t.state]}</span>}
                  <b>{t.label}</b>
                  {t.state === "free" ? <small>Livre</small> : (
                    <>
                      <span className="rg-t-total">{fmt(t.total_cents)}</span>
                      <small>{since(t.opened_at, now)}{t.waiter ? ` · ${t.waiter}` : " · sem garçom"}{t.pending ? ` · ${t.pending} na cozinha` : ""}</small>
                    </>
                  )}
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
