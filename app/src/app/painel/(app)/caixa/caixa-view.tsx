"use client";

import { useT } from "@/components/lang";
import { useState } from "react";
import { fmt, useLive } from "@/components/staff/client";
import { printCashDay } from "@/components/staff/print";
import { addDays } from "@/lib/time";
import { Icon } from "../icons";

type Way = "pix" | "card" | "cash";
type Sales = {
  restaurant: string; day: string; today: string; total: number; by: Record<Way, number>; fee: number; closed: number; paid_tables: number; ticket: number;
  canceled: { qty: number; cents: number }; top: { name: string; qty: number; cents: number }[];
  payments: { id: string; method: Way; amount_cents: number; at: string; table: string; by: string }[];
};
const WAYS: [Way, string][] = [["pix", "Pix"], ["card", "Cartão"], ["cash", "Dinheiro"]];
const hour = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

export function CaixaView() {
  const t = useT();
  const [day, setDay] = useState("");
  const { data: d, error } = useLive<Sales>({ view: "caixa", day }, 20000);
  if (!d) return <div className="pn-card"><p className="rg-empty">{error ? t(error) : t("Carregando…")}</p></div>;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="pn-day">
        <button className="pn-icon-btn" aria-label={t("Dia anterior")} onClick={() => setDay(addDays(d.day, -1))}><Icon name="chevron" /></button>
        <input type="date" value={d.day} max={d.today} aria-label={t("Dia")} onChange={(e) => { if (e.target.value) setDay(e.target.value); }} />
        <button className="pn-icon-btn" aria-label={t("Dia seguinte")} disabled={d.day >= d.today} onClick={() => setDay(addDays(d.day, 1))}><Icon name="chevron" className="flip" /></button>
        <button className="pn-btn" onClick={() => printCashDay(d)}><Icon name="print" /><span>{t("Imprimir fechamento")}</span></button>
      </div>
      {error && <p className="rg-err">{t(error)}</p>}

      <div className="pn-stats">
        <div className="pn-card pn-stat"><small>{t("Total recebido")}</small><b className="cash">{fmt(d.total)}</b><span className="pn-trend">{t("{v} de taxa de serviço", { v: fmt(d.fee) })}</span></div>
        <div className="pn-card pn-stat"><small>{t("Média por mesa")}</small><b className="cash">{fmt(d.ticket)}</b><span className="pn-trend">{t(d.paid_tables === 1 ? "1 mesa pagou" : "{n} mesas pagaram", { n: d.paid_tables })}</span></div>
        <div className="pn-card pn-stat"><small>{t("Mesas fechadas")}</small><b>{d.closed}</b><span className="pn-trend">{t("de 5h a 5h do dia seguinte")}</span></div>
        <div className="pn-card pn-stat"><small>{t("Itens cancelados")}</small><b>{d.canceled.qty}</b><span className="pn-trend">{fmt(d.canceled.cents)}</span></div>
      </div>

      <div className="pn-split">
        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Por forma de pagamento")}</h3></div>
          <div className="pn-ways">
            {WAYS.map(([k, name]) => <div key={k}><span>{t(name)}</span><i style={{ "--w": `${d.total ? (d.by[k] / d.total) * 100 : 0}%` } as React.CSSProperties} /><b>{fmt(d.by[k])}</b></div>)}
          </div>
        </div>
        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Mais vendidos")}</h3></div>
          {d.top.length ? <ul className="pn-list">{d.top.map((x) => <li key={x.name}><small>{x.qty}×</small><span>{x.name}</span><b>{fmt(x.cents)}</b></li>)}</ul> : <p className="pn-help">{t("Nenhum pedido neste dia.")}</p>}
        </div>
      </div>

      <div className="pn-card">
        <div className="pn-card-h"><h3>{t("Pagamentos")}</h3><span className="pn-hint">{t("mais recente primeiro")}</span></div>
        {d.payments.length ? (
          <ul className="pn-list">{d.payments.map((p) => <li key={p.id}><small>{hour(p.at)}</small><span>{t("Mesa {n}", { n: p.table })} · {t(WAYS.find((w) => w[0] === p.method)![1])}{p.by ? <small> · {p.by}</small> : null}</span><b>{fmt(p.amount_cents)}</b></li>)}</ul>
        ) : <p className="pn-help">{t("Nenhum pagamento registrado neste dia.")}</p>}
      </div>
    </div>
  );
}
