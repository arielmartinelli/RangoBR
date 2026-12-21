"use client";

import { useT } from "@/components/lang";
import { confirmDialog, promptDialog } from "@/components/dialog";
import { useState } from "react";
import { act, useLive } from "@/components/staff/client";
import { Icon } from "../icons";
import { slugify, tableCardsPdf, type CardInfo } from "../qr/card";
import { useToast } from "../toast";

type Table = { id: string; label: string; sector_id: string | null; token: string; busy: boolean };
type Setup = { sectors: { id: string; name: string }[]; tables: Table[] };

type Pay = { pix_key: string; pix_name: string; pix_city: string };

export function MesasEditor({ base, info, fee, pay, needOpen }: { base: string; info: CardInfo; fee: number; pay: Pay; needOpen: boolean }) {
  const t = useT();
  const { data, error, reload } = useLive<Setup>({ view: "setup" }, 20000);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [labels, setLabels] = useState("");
  const [sector, setSector] = useState("");
  const [sectorName, setSectorName] = useState("");
  const [pct, setPct] = useState(String(fee));
  const [pix, setPix] = useState(pay);
  const [guard, setGuard] = useState(needOpen);

  async function run(op: string, payload: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try { const res = await act<{ added?: number; skipped?: number }>(op, payload); if (ok) toast.show(t(ok)); await reload(); return res ?? {}; }
    catch (e) { toast.show(t((e as Error).message)); return null; }
    finally { setBusy(false); }
  }

  const link = (t: Table) => `${base}/m/${t.token}`;
  async function pdf(list: Table[], name: string) {
    if (!list.length) return;
    setBusy(true);
    try { await tableCardsPdf(list.map((tb) => ({ link: link(tb), table: tb.label })), info, `qr-mesas-${slugify(name)}.pdf`); toast.show(t(list.length === 1 ? "1 cartão baixado" : "{n} cartões baixados", { n: list.length })); }
    finally { setBusy(false); }
  }

  if (!data) return <div className="pn-card"><p className="rg-empty">{error ? t(error) : t("Carregando…")}</p></div>;
  const groups = [...data.sectors, { id: "", name: data.sectors.length ? t("Sem praça") : t("Mesas") }]
    .map((g) => ({ ...g, tables: data.tables.filter((t) => (t.sector_id ?? "") === g.id) }))
    .filter((g) => g.id || g.tables.length);

  return (
    <div className="pn-split" style={{ alignItems: "start" }}>
      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>{t("Adicionar mesas")}</h3><span className="pn-hint">{t("{n} cadastradas", { n: data.tables.length })}</span></div>
          <p className="pn-help">{t("Cada mesa ganha um QR próprio: quem escaneia já cai na mesa certa e pode pedir, chamar o garçom e pedir a conta.")}</p>
          <form className="pn-form" onSubmit={async (e) => { e.preventDefault(); const r = await run("tables_add", { labels, sector_id: sector }); if (r) { toast.show(`${t(r.added === 1 ? "1 mesa criada" : "{n} mesas criadas", { n: r.added ?? 0 })}${r.skipped ? ` (${t("{n} já existiam", { n: r.skipped })})` : ""}`); setLabels(""); } }}>
            <label><span>{t("Números ou nomes")}</span><input value={labels} onChange={(e) => setLabels(e.target.value)} placeholder={t("Ex.: 1-12, 20, Balcão")} required /></label>
            {data.sectors.length > 0 && (
              <label><span>{t("Praça")}</span>
                <select value={sector} onChange={(e) => setSector(e.target.value)}>
                  <option value="">{t("Sem praça")}</option>
                  {data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            )}
            <button className="pn-btn" disabled={busy}><Icon name="plus" /><span>{t("Adicionar")}</span></button>
          </form>
        </div>

        {groups.map((g) => (
          <div key={g.id || "none"} className="pn-card">
            <div className="pn-card-h" style={{ flexWrap: "wrap" }}>
              {g.id ? (
                <input className="pn-cat-name" defaultValue={g.name} aria-label={t("Nome da praça")} maxLength={30}
                  onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== g.name) run("sector_rename", { id: g.id, name: v }, "Praça renomeada"); }} />
              ) : <h3>{g.name}</h3>}
              <div className="pn-actions" style={{ gap: 6 }}>
                {g.id && <button className="pn-icon-btn" title={t("Renomear praça")} disabled={busy} onClick={() => { void promptDialog(t("Nome da praça"), { title: t("Renomear praça"), value: g.name, ok: t("Salvar") }).then((v) => { if (v?.trim() && v.trim() !== g.name) run("sector_rename", { id: g.id, name: v.trim() }, "Praça renomeada"); }); }}><Icon name="edit" /></button>}
                <button className="pn-mini" disabled={busy || !g.tables.length} onClick={() => pdf(g.tables, `${info.name}-${g.name}`)}><Icon name="download" />{t("Cartões em PDF")}</button>
                {g.id && <button className="pn-icon-btn danger" title={t("Apagar praça")} disabled={busy} onClick={() => { void confirmDialog(t("Apagar a praça \"{p}\"? As mesas continuam, só ficam sem praça.", { p: g.name }), { danger: true }).then((ok) => { if (ok) run("sector_delete", { id: g.id }, "Praça apagada"); }); }}><Icon name="trash" /></button>}
              </div>
            </div>
            {!g.tables.length ? <p className="pn-empty-row">{t("Nenhuma mesa nesta praça.")}</p> : g.tables.map((tb) => (
              <div key={tb.id} className="pn-row" style={{ flexWrap: "wrap" }}>
                <span className="pn-tbl">{tb.label}</span>
                <span className="pn-row-t">
                  <b>{t("Mesa {n}", { n: tb.label })}{tb.busy ? ` · ${t("aberta agora")}` : ""}</b>
                  <small>{link(tb).replace(/^https?:\/\//, "")}</small>
                </span>
                {data.sectors.length > 0 && (
                  <select className="pn-select" style={{ width: "auto" }} value={tb.sector_id ?? ""} disabled={busy} aria-label={t("Praça")} onChange={(e) => run("table_update", { id: tb.id, sector_id: e.target.value }, "Mesa movida")}>
                    <option value="">{t("Sem praça")}</option>
                    {data.sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
                <div className="pn-actions">
                  <button className="pn-icon-btn" title={t("Renomear mesa")} disabled={busy} onClick={() => { void promptDialog(t("Número ou nome da mesa"), { title: t("Renomear mesa"), value: tb.label, ok: t("Salvar") }).then((v) => { if (v?.trim() && v.trim() !== tb.label) run("table_update", { id: tb.id, label: v.trim() }, "Mesa renomeada"); }); }}><Icon name="edit" /></button>
                  <button className="pn-icon-btn" title={t("Baixar cartão")} disabled={busy} onClick={() => pdf([tb], `${info.name}-mesa-${tb.label}`)}><Icon name="download" /></button>
                  <button className="pn-icon-btn" title={t("Abrir como cliente")} onClick={() => window.open(link(tb), "_blank", "noopener")}><Icon name="ext" /></button>
                  <button className="pn-icon-btn" title={t("Gerar QR novo (o antigo para de funcionar)")} disabled={busy} onClick={() => { void confirmDialog(t("Gerar um QR novo para a mesa {n}? O cartão impresso atual deixa de funcionar.", { n: tb.label }), { danger: true }).then((ok) => { if (ok) run("table_token", { id: tb.id }, "QR novo gerado. Imprima o cartão de novo."); }); }}><Icon name="refresh" /></button>
                  <button className="pn-icon-btn danger" title={t("Apagar mesa")} disabled={busy || tb.busy} onClick={() => { void confirmDialog(t("Apagar a mesa {n}?", { n: tb.label }), { danger: true }).then((ok) => { if (ok) run("table_delete", { id: tb.id }, "Mesa apagada"); }); }}><Icon name="trash" /></button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>{t("Praças")}</h3></div>
          <p className="pn-help">{t("Divida o salão (Salão, Varanda, Mezanino…). Com a distribuição “por praça”, cada garçom fica com as mesas da praça dele.")}</p>
          <form className="pn-inline-form" onSubmit={async (e) => { e.preventDefault(); if (await run("sector_add", { name: sectorName }, "Praça criada")) setSectorName(""); }}>
            <input value={sectorName} onChange={(e) => setSectorName(e.target.value)} placeholder={t("Nome da praça")} maxLength={30} required />
            <button className="pn-btn" disabled={busy}><Icon name="plus" /></button>
          </form>
        </div>

        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>{t("Taxa de serviço")}</h3></div>
          <p className="pn-help">{t("Aparece na conta como opcional. Use 0 para não cobrar.")}</p>
          <form className="pn-inline-form" onSubmit={(e) => { e.preventDefault(); run("settings", { service_fee_pct: Number(pct) }, "Taxa salva"); }}>
            <input type="number" min={0} max={20} value={pct} onChange={(e) => setPct(e.target.value)} aria-label={t("Taxa de serviço em %")} />
            <button className="pn-btn" disabled={busy}>{t("Salvar %")}</button>
          </form>
        </div>

        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>{t("Cobrar com Pix")}</h3></div>
          <p className="pn-help">{t("Com a sua chave, o garçom mostra um QR com o valor da conta e o cliente também pode pagar pelo celular. O dinheiro vai direto para você; confira no banco antes de registrar.")}</p>
          <form className="pn-form" style={{ padding: 0 }} onSubmit={(e) => { e.preventDefault(); run("settings", pix, pix.pix_key.trim() ? "Pix salvo" : "Pix desativado"); }}>
            <label><span>{t("Chave Pix")}</span><input value={pix.pix_key} maxLength={77} autoComplete="off" onChange={(e) => setPix({ ...pix, pix_key: e.target.value })} placeholder={t("CNPJ, CPF, e-mail, +55… ou chave aleatória")} /></label>
            <div className="pn-form-2">
              <label><span>{t("Nome de quem recebe")}</span><input value={pix.pix_name} maxLength={25} onChange={(e) => setPix({ ...pix, pix_name: e.target.value })} placeholder={info.name} /></label>
              <label><span>{t("Cidade")}</span><input value={pix.pix_city} maxLength={15} onChange={(e) => setPix({ ...pix, pix_city: e.target.value })} /></label>
            </div>
            <button className="pn-btn" disabled={busy}>{t("Salvar Pix")}</button>
          </form>
        </div>

        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Pedidos pelo QR")}</h3></div>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <p className="pn-help" style={{ flex: 1 }}><b style={{ display: "block", color: "var(--ink)", fontSize: 14.5 }}>{t("Só aceitar com a mesa aberta pela equipe")}</b>{t("Evita pedidos de quem ficou com o link e não está no restaurante. O cliente chama, o garçom abre a mesa e aí os pedidos passam direto.")}</p>
            <label className="sw"><input type="checkbox" checked={guard} disabled={busy} aria-label={t("Só aceitar com a mesa aberta pela equipe")} onChange={async (e) => { const on = e.target.checked; setGuard(on); if (!(await run("settings", { guest_orders: on ? "open_table" : "always" }, "Alterações salvas"))) setGuard(!on); }} /><i /></label>
          </div>
        </div>

        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Imprimir tudo")}</h3></div>
          <p className="pn-help" style={{ marginBottom: 12 }}>{t("Um cartão por mesa, 4 por folha A4, cada um com o QR daquela mesa.")}</p>
          <button className="pn-btn" disabled={busy || !data.tables.length} onClick={() => pdf(data.tables, info.name)}><Icon name="download" /><span>{t("Cartões de todas as mesas")}</span></button>
        </div>
      </div>
      {toast.node}
    </div>
  );
}
