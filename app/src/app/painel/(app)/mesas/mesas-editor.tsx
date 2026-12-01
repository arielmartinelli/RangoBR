"use client";

import { useState } from "react";
import { act, useLive } from "@/components/staff/client";
import { Icon } from "../icons";
import { slugify, tableCardsPdf, type CardInfo } from "../qr/card";
import { useToast } from "../toast";

type Table = { id: string; label: string; sector_id: string | null; token: string; busy: boolean };
type Setup = { sectors: { id: string; name: string }[]; tables: Table[] };

export function MesasEditor({ base, info, fee }: { base: string; info: CardInfo; fee: number }) {
  const { data, error, reload } = useLive<Setup>({ view: "setup" }, 20000);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [labels, setLabels] = useState("");
  const [sector, setSector] = useState("");
  const [sectorName, setSectorName] = useState("");
  const [pct, setPct] = useState(String(fee));

  async function run(op: string, payload: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try { const res = await act<{ added?: number; skipped?: number }>(op, payload); if (ok) toast.show(ok); await reload(); return res ?? {}; }
    catch (e) { toast.show((e as Error).message); return null; }
    finally { setBusy(false); }
  }

  const link = (t: Table) => `${base}/m/${t.token}`;
  async function pdf(list: Table[], name: string) {
    if (!list.length) return;
    setBusy(true);
    try { await tableCardsPdf(list.map((t) => ({ link: link(t), table: t.label })), info, `qr-mesas-${slugify(name)}.pdf`); toast.show(`${list.length} ${list.length === 1 ? "cartão baixado" : "cartões baixados"}`); }
    finally { setBusy(false); }
  }

  if (!data) return <div className="pn-card"><p className="rg-empty">{error || "Carregando…"}</p></div>;
  const groups = [...data.sectors, { id: "", name: data.sectors.length ? "Sem praça" : "Mesas" }]
    .map((g) => ({ ...g, tables: data.tables.filter((t) => (t.sector_id ?? "") === g.id) }))
    .filter((g) => g.id || g.tables.length);

  return (
    <div className="pn-split" style={{ alignItems: "start" }}>
      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>Adicionar mesas</h3><span className="pn-hint">{data.tables.length} cadastradas</span></div>
          <p className="pn-help">Cada mesa ganha um QR próprio: quem escaneia já cai na mesa certa e pode pedir, chamar o garçom e pedir a conta.</p>
          <form className="pn-form" onSubmit={async (e) => { e.preventDefault(); const r = await run("tables_add", { labels, sector_id: sector }); if (r) { toast.show(`${r.added} ${r.added === 1 ? "mesa criada" : "mesas criadas"}${r.skipped ? ` (${r.skipped} já existiam)` : ""}`); setLabels(""); } }}>
            <label><span>Números ou nomes</span><input value={labels} onChange={(e) => setLabels(e.target.value)} placeholder="Ex.: 1-12, 20, Balcão" required /></label>
            {data.sectors.length > 0 && (
              <label><span>Praça</span>
                <select value={sector} onChange={(e) => setSector(e.target.value)}>
                  <option value="">Sem praça</option>
                  {data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            )}
            <button className="pn-btn" disabled={busy}><Icon name="plus" /><span>Adicionar</span></button>
          </form>
        </div>

        {groups.map((g) => (
          <div key={g.id || "none"} className="pn-card">
            <div className="pn-card-h" style={{ flexWrap: "wrap" }}>
              {g.id ? (
                <input className="pn-cat-name" defaultValue={g.name} aria-label="Nome da praça" maxLength={30}
                  onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== g.name) run("sector_rename", { id: g.id, name: v }, "Praça renomeada"); }} />
              ) : <h3>{g.name}</h3>}
              <div className="pn-actions" style={{ gap: 6 }}>
                <button className="pn-mini" disabled={busy || !g.tables.length} onClick={() => pdf(g.tables, `${info.name}-${g.name}`)}><Icon name="download" />Cartões em PDF</button>
                {g.id && <button className="pn-icon-btn danger" title="Apagar praça" disabled={busy} onClick={() => { if (confirm(`Apagar a praça "${g.name}"? As mesas continuam, só ficam sem praça.`)) run("sector_delete", { id: g.id }, "Praça apagada"); }}><Icon name="trash" /></button>}
              </div>
            </div>
            {!g.tables.length ? <p className="pn-empty-row">Nenhuma mesa nesta praça.</p> : g.tables.map((t) => (
              <div key={t.id} className="pn-row" style={{ flexWrap: "wrap" }}>
                <span className="pn-tbl">{t.label}</span>
                <span className="pn-row-t">
                  <b>Mesa {t.label}{t.busy ? " · aberta agora" : ""}</b>
                  <small>{link(t).replace(/^https?:\/\//, "")}</small>
                </span>
                {data.sectors.length > 0 && (
                  <select className="pn-select" style={{ width: "auto" }} value={t.sector_id ?? ""} disabled={busy} aria-label="Praça" onChange={(e) => run("table_update", { id: t.id, sector_id: e.target.value }, "Mesa movida")}>
                    <option value="">Sem praça</option>
                    {data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
                <div className="pn-actions">
                  <button className="pn-icon-btn" title="Baixar cartão" disabled={busy} onClick={() => pdf([t], `${info.name}-mesa-${t.label}`)}><Icon name="download" /></button>
                  <button className="pn-icon-btn" title="Abrir como cliente" onClick={() => window.open(link(t), "_blank", "noopener")}><Icon name="ext" /></button>
                  <button className="pn-icon-btn" title="Gerar QR novo (o antigo para de funcionar)" disabled={busy} onClick={() => { if (confirm(`Gerar um QR novo para a mesa ${t.label}? O cartão impresso atual deixa de funcionar.`)) run("table_token", { id: t.id }, "QR novo gerado. Imprima o cartão de novo."); }}><Icon name="refresh" /></button>
                  <button className="pn-icon-btn danger" title="Apagar mesa" disabled={busy || t.busy} onClick={() => { if (confirm(`Apagar a mesa ${t.label}?`)) run("table_delete", { id: t.id }, "Mesa apagada"); }}><Icon name="trash" /></button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>Praças</h3></div>
          <p className="pn-help">Divida o salão (Salão, Varanda, Mezanino…). Com a distribuição “por praça”, cada garçom fica com as mesas da praça dele.</p>
          <form className="pn-inline-form" onSubmit={async (e) => { e.preventDefault(); if (await run("sector_add", { name: sectorName }, "Praça criada")) setSectorName(""); }}>
            <input value={sectorName} onChange={(e) => setSectorName(e.target.value)} placeholder="Nome da praça" maxLength={30} required />
            <button className="pn-btn" disabled={busy}><Icon name="plus" /></button>
          </form>
        </div>

        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>Taxa de serviço</h3></div>
          <p className="pn-help">Aparece na conta como opcional. Use 0 para não cobrar.</p>
          <form className="pn-inline-form" onSubmit={(e) => { e.preventDefault(); run("settings", { service_fee_pct: Number(pct) }, "Taxa salva"); }}>
            <input type="number" min={0} max={20} value={pct} onChange={(e) => setPct(e.target.value)} aria-label="Taxa de serviço em %" />
            <button className="pn-btn" disabled={busy}>Salvar %</button>
          </form>
        </div>

        <div className="pn-card">
          <div className="pn-card-h"><h3>Imprimir tudo</h3></div>
          <p className="pn-help" style={{ marginBottom: 12 }}>Um cartão por mesa, 4 por folha A4, cada um com o QR daquela mesa.</p>
          <button className="pn-btn" disabled={busy || !data.tables.length} onClick={() => pdf(data.tables, info.name)}><Icon name="download" /><span>Cartões de todas as mesas</span></button>
        </div>
      </div>
      {toast.node}
    </div>
  );
}
