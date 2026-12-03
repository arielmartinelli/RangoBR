"use client";

import { useT } from "@/components/lang";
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

/** mapa de mesas agrupado por praça, con el color del estado de cada una */
export function FloorMap({ tables, sectors, now, me, onOpen }: { tables: FloorTable[]; sectors: Sector[]; now: number; me?: string; onOpen: (id: string) => void }) {
  const t = useT();
  const groups = [...sectors.map((s) => ({ id: s.id, name: s.name })), { id: "", name: sectors.length ? t("Sem praça") : t("Mesas") }]
    .map((g) => ({ ...g, tables: tables.filter((t) => (t.sector_id ?? "") === g.id) }))
    .filter((g) => g.tables.length);
  if (!tables.length) return <p className="rg-empty">{t("Nenhuma mesa cadastrada ainda. O dono cadastra em Painel → Mesas e QR.")}</p>;
  return (
    <>
      {groups.map((g) => {
        const busy = g.tables.filter((t) => t.state !== "free").length;
        return (
          <section key={g.id || "none"} className="rg-sector">
            <h3>{g.name} <small>{t("{a} de {b} ocupadas", { a: busy, b: g.tables.length })}</small></h3>
            <div className="rg-tables">
              {g.tables.map((tb) => (
                <button key={tb.id} className={`rg-t rg-${tb.state}${me && tb.waiter_id === me ? " mine" : ""}`} onClick={() => onOpen(tb.id)} aria-label={t("Mesa {n}", { n: tb.label })}>
                  {FLAG[tb.state] && <span className="rg-t-flag">{t(FLAG[tb.state])}</span>}
                  <b>{tb.label}</b>
                  {tb.state === "free" ? <small>{t("Livre")}</small> : (
                    <>
                      <span className="rg-t-total">{fmt(tb.total_cents)}</span>
                      <small>{since(tb.opened_at, now)}{tb.waiter ? ` · ${tb.waiter}` : ` · ${t("sem garçom")}`}{tb.pending ? ` · ${t("{n} na cozinha", { n: tb.pending })}` : ""}</small>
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
