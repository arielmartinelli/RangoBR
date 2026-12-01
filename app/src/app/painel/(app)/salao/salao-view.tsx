"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { act, beep, fmt, since, unlockSound, useLive, useNow, type Realtime } from "@/components/staff/client";
import { FloorMap, Legend, type FloorTable, type Sector } from "@/components/staff/floor-map";
import { TableSheet } from "@/components/staff/table-sheet";
import { useStaffToast } from "@/components/staff/toast";

type View = {
  tables: FloorTable[];
  sectors: Sector[];
  waiters: { id: string; name: string; on_shift: boolean }[];
  today: { closed: number; revenue_cents: number };
};

export function SalaoView({ role, rt }: { role: string; rt: Realtime }) {
  const { data, error, reload } = useLive<View>({ view: "salao" }, 4000, rt);
  const now = useNow();
  const toast = useStaffToast();
  const [open, setOpen] = useState<string | null>(null);
  const seen = useRef<Set<string> | null>(null);

  // el primer toque habilita el sonido; después suena cuando una mesa chama o pide la cuenta
  useEffect(() => {
    const on = () => unlockSound();
    addEventListener("pointerdown", on, { once: true });
    return () => removeEventListener("pointerdown", on);
  }, []);
  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.tables.flatMap((t) => t.calls.map((c) => c.id)));
    if (seen.current && [...ids].some((id) => !seen.current!.has(id))) beep("call");
    seen.current = ids;
  }, [data]);

  if (!data) return <div className="pn-card"><p className="rg-empty">{error || "Carregando o salão…"}</p></div>;

  const busy = data.tables.filter((t) => t.state !== "free");
  const calls = data.tables.flatMap((t) => t.calls.map((c) => ({ ...c, table: t.label, table_id: t.id }))).sort((a, b) => a.at.localeCompare(b.at));
  const openTotal = busy.reduce((a, t) => a + t.total_cents, 0);

  return (
    <div className="rg-salao" style={{ display: "grid", gap: 16 }}>
      <div className="pn-stats">
        <div className="pn-card pn-stat"><small>Mesas ocupadas</small><b>{busy.length}<span className="rg-muted" style={{ fontSize: "0.5em" }}> / {data.tables.length}</span></b><span className="pn-trend">{fmt(openTotal)} em aberto</span></div>
        <div className="pn-card pn-stat"><small>Chamados agora</small><b style={calls.length ? { color: "#E5484D" } : undefined}>{calls.length}</b><span className="pn-trend">{calls.filter((c) => c.type === "bill").length} pedindo a conta</span></div>
        <div className="pn-card pn-stat"><small>Fechadas hoje</small><b>{data.today.closed}</b><span className="pn-trend">{fmt(data.today.revenue_cents)} recebidos</span></div>
        <div className="pn-card pn-stat"><small>Garçons em turno</small><b>{data.waiters.filter((w) => w.on_shift).length}</b><span className="pn-trend">{data.waiters.filter((w) => w.on_shift).map((w) => w.name).join(", ") || "ninguém em turno"}</span></div>
      </div>

      {error && <p className="rg-err">{error}</p>}

      {calls.length > 0 && (
        <div className="pn-card">
          <div className="pn-card-h"><h3>Chamados</h3><span className="pn-hint">mais antigo primeiro</span></div>
          <div className="rg-calls">
            {calls.map((c) => (
              <div key={c.id} className={`rg-callrow ${c.type === "bill" ? "rg-bill" : "rg-call"}`}>
                <span><b>Mesa {c.table} · {c.type === "bill" ? "pediu a conta" : "chamando o garçom"}</b><small>há {since(c.at, now)}{c.note ? ` · vai pagar com ${c.note}` : ""}</small></span>
                <button className="rg-btn sm ghost" onClick={() => setOpen(c.table_id)}>Abrir</button>
                <button className="rg-btn sm ok" onClick={async () => { try { await act("resolve_call", { id: c.id }); toast.show(`Mesa ${c.table} atendida`); reload(); } catch (e) { toast.show((e as Error).message); } }}>Atendido</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="pn-card" style={{ display: "grid", gap: 16 }}>
        <div className="pn-card-h" style={{ marginBottom: 0, flexWrap: "wrap" }}>
          <h3>Mapa do salão</h3>
          <Legend />
        </div>
        <FloorMap tables={data.tables} sectors={data.sectors} now={now} onOpen={setOpen} />
        {!data.tables.length && role !== "cashier" && <Link className="pn-btn" href="/painel/mesas" style={{ justifySelf: "start" }}>Cadastrar mesas</Link>}
      </div>

      {open && <TableSheet tableId={open} role={role} rt={rt} toast={toast.show} onClose={() => { setOpen(null); reload(); }} />}
      {toast.node}
    </div>
  );
}
