"use client";

import { useT } from "@/components/lang";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { act, beep, fmt, since, unlockSound, useLive, useNow, type Realtime } from "@/components/staff/client";
import { FloorMap, type FloorTable, type Sector } from "@/components/staff/floor-map";
import { TableSheet } from "@/components/staff/table-sheet";
import { useStaffToast } from "@/components/staff/toast";

type View = {
  tables: FloorTable[];
  sectors: Sector[];
  waiters: { id: string; name: string; on_shift: boolean }[];
  today: { closed: number; revenue_cents: number };
};

export function SalaoView({ role, rt }: { role: string; rt: Realtime }) {
  const t = useT();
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

  if (!data) return <div className="pn-card"><p className="rg-empty">{error ? t(error) : t("Carregando o salão…")}</p></div>;

  const busy = data.tables.filter((t) => t.state !== "free");
  const calls = data.tables.flatMap((t) => t.calls.map((c) => ({ ...c, table: t.label, table_id: t.id }))).sort((a, b) => a.at.localeCompare(b.at));
  const openTotal = busy.reduce((a, t) => a + t.total_cents, 0);

  return (
    <div className="rg-salao" style={{ display: "grid", gap: 16 }}>
      <div className="pn-stats">
        <div className="pn-card pn-stat"><small>{t("Mesas ocupadas")}</small><b>{busy.length}<span className="rg-muted" style={{ fontSize: "0.5em" }}> / {data.tables.length}</span></b><span className="pn-trend">{t("{v} em aberto", { v: fmt(openTotal) })}</span></div>
        <div className="pn-card pn-stat"><small>{t("Chamados agora")}</small><b style={calls.length ? { color: "#C93338" } : undefined}>{calls.length}</b><span className="pn-trend">{t("{n} pedindo a conta", { n: calls.filter((c) => c.type === "bill").length })}</span></div>
        <div className="pn-card pn-stat"><small>{t("Recebido hoje")}</small><b className="cash">{fmt(data.today.revenue_cents)}</b><span className="pn-trend">{t(data.today.closed === 1 ? "1 mesa fechada" : "{n} mesas fechadas", { n: data.today.closed })}</span></div>
        <div className="pn-card pn-stat"><small>{t("Garçons em turno")}</small><b>{data.waiters.filter((w) => w.on_shift).length}</b><span className="pn-trend">{data.waiters.filter((w) => w.on_shift).map((w) => w.name).join(", ") || t("ninguém em turno")}</span></div>
      </div>

      {error && <p className="rg-err">{t(error)}</p>}

      {calls.length > 0 && (
        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Chamados")}</h3><span className="pn-hint">{t("mais antigo primeiro")}</span></div>
          <div className="rg-calls">
            {calls.map((c) => (
              <div key={c.id} className={`rg-callrow ${c.type === "bill" ? "rg-bill" : "rg-call"}`}>
                <span><b>{t("Mesa {n}", { n: c.table })} · {c.type === "bill" ? t("pediu a conta") : t("chamando o garçom")}</b><small>{t("há {t}", { t: since(c.at, now) })}{c.note ? ` · ${t("vai pagar com {m}", { m: t(c.note) })}` : ""}</small></span>
                <button className="rg-btn sm ghost" onClick={() => setOpen(c.table_id)}>{t("Abrir")}</button>
                <button className="rg-btn sm ok" onClick={async () => { try { await act("resolve_call", { id: c.id }); toast.show(t("Mesa {n} atendida", { n: c.table })); reload(); } catch (e) { toast.show(t((e as Error).message)); } }}>{t("Atendido")}</button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="pn-card" style={{ display: "grid", gap: 16 }}>
        <div className="pn-card-h" style={{ marginBottom: 0, flexWrap: "wrap" }}>
          <h3>{t("Mapa do salão")}</h3>
        </div>
        <FloorMap tables={data.tables} sectors={data.sectors} now={now} onOpen={setOpen} />
        {!data.tables.length && role !== "cashier" && <Link className="pn-btn" href="/painel/mesas" style={{ justifySelf: "start" }}>{t("Cadastrar mesas")}</Link>}
      </div>

      {open && <TableSheet tableId={open} role={role} rt={rt} toast={toast.show} onClose={() => { setOpen(null); reload(); }} />}
      {toast.node}
    </div>
  );
}
