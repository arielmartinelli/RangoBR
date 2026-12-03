"use client";

import { useT } from "@/components/lang";
import { confirmDialog, copyDialog, promptDialog } from "@/components/dialog";
import { useState } from "react";
import { act, useLive } from "@/components/staff/client";
import { normUsername, staffUsername } from "@/lib/staff-id";
import { Icon } from "../icons";
import { useToast } from "../toast";

type Role = "owner" | "manager" | "waiter" | "kitchen" | "cashier";
type Member = { user_id: string; role: Role; name: string; email: string; on_shift: boolean; sectors: string[] };
type Setup = {
  sectors: { id: string; name: string }[];
  stations: { id: string; name: string }[];
  members: Member[];
  categories: { id: string; name: string; station_id: string | null }[];
};

const ROLE: Record<Role, string> = { owner: "Dono", manager: "Gerente", waiter: "Garçom", kitchen: "Cozinha / bar", cashier: "Recepção / caixa" };
const ROLE_HELP: Record<Exclude<Role, "owner">, string> = {
  waiter: "App do garçom: chamados, pratos prontos, lançar pedidos e cobrar. Fechar a mesa fica com o caixa ou a gerência. Entra com usuário e senha.",
  kitchen: "Só a tela da cozinha/bar. Entra com usuário e senha.",
  cashier: "Salão, contas e pagamentos, e acompanha a tela da cozinha. Entra com usuário e senha.",
  manager: "Tudo do painel, com métricas e equipe, menos mudar o dono. Entra com e-mail e senha.",
};

/** senha fácil de ditar: duas palavras + número */
function suggestPassword() {
  const w = ["mesa", "chopp", "feijao", "pastel", "caipira", "samba", "coxinha", "farofa", "guarana", "pao"];
  const r = (n: number) => Math.floor(Math.random() * n);
  return `${w[r(w.length)]}-${w[r(w.length)]}-${10 + r(90)}`;
}


type Created = { name: string; login: string; secret: string; pin: boolean; phone: string };
/** wa.me con el número (Brasil por defecto si tiene 10 u 11 dígitos), o sin número para elegir el contacto */
const waLink = (phone: string, text: string) => {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d ? (d.length <= 11 ? `55${d}` : d) : ""}?text=${encodeURIComponent(text)}`;
};

export function EquipeEditor({ me, myRole, mode, base, slug }: { me: string; myRole: string; mode: string; base: string; slug: string }) {
  const t = useT();
  const { data, error, reload } = useLive<Setup>({ view: "setup" }, 20000);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [assign, setAssign] = useState(mode);
  const [form, setForm] = useState({ name: "", username: "", userEdited: false, pin: "", email: "", password: suggestPassword(), phone: "", role: "waiter" as Role, sectors: [] as string[] });
  const [created, setCreated] = useState<Created | null>(null);
  const teamLink = `${base}/painel/login?r=${slug}`;
  const usesPin = form.role !== "manager";
  const copy = async (text: string, ok: string) => { try { await navigator.clipboard.writeText(text); toast.show(t(ok)); } catch { void copyDialog(t("Copie:"), text); } };
  const shareText = (c: Created) => c.pin
    ? `${t("Oi {n}! Seu acesso ao Rango:", { n: c.name })}\n${teamLink}\n${t("Usuário")}: ${c.login}\n${t("Senha")}: ${c.secret}`
    : `${t("Oi {n}! Seu acesso ao painel do Rango:", { n: c.name })}\n${base}/painel/login\n${t("E-mail")}: ${c.login}\n${t("Senha")}: ${c.secret}`;
  const [stationName, setStationName] = useState("");

  async function run(op: string, payload: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try { await act(op, payload); if (ok) toast.show(t(ok)); await reload(); return true; }
    catch (e) { toast.show(t((e as Error).message)); return false; }
    finally { setBusy(false); }
  }

  if (!data) return <div className="pn-card"><p className="rg-empty">{error ? t(error) : t("Carregando…")}</p></div>;
  const staff = [...data.members].sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner") || a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  const roles: Exclude<Role, "owner">[] = myRole === "owner" ? ["waiter", "kitchen", "cashier", "manager"] : ["waiter", "kitchen", "cashier"];

  return (
    <div className="pn-split" style={{ alignItems: "start" }}>
      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Equipe")}</h3><span className="pn-hint">{t("{n} pessoas", { n: staff.length })}</span></div>
          {staff.map((m) => {
            const editable = m.role !== "owner" && m.user_id !== me && (myRole === "owner" || m.role !== "manager");
            return (
              <div key={m.user_id} className="pn-row pn-staff-row">
                <span className="pn-tbl" style={{ background: m.on_shift ? "#2F9E5B" : undefined }}>{(m.name || m.email).slice(0, 1).toUpperCase()}</span>
                <span className="pn-row-t">
                  <b>{m.name || m.email.split("@")[0]}{m.user_id === me ? ` (${t("você")})` : ""}</b>
                  <small>{staffUsername(m.email) ? `${t("usuário")}: ${staffUsername(m.email)}` : m.email}{m.role === "waiter" ? ` · ${m.on_shift ? t("em turno") : t("fora do turno")}` : ""}</small>
                </span>
                {editable ? (
                  <select className="pn-select pn-staff-role" value={m.role} disabled={busy} aria-label={t("Função")} onChange={(e) => run("staff_update", { user_id: m.user_id, role: e.target.value }, "Função atualizada")}>
                    {roles.map((r) => <option key={r} value={r}>{t(ROLE[r])}</option>)}
                  </select>
                ) : <span className="pn-tag pn-staff-role">{t(ROLE[m.role])}</span>}
                {editable ? (
                  <div className="pn-actions pn-staff-acts">
                    <button className="pn-icon-btn" title={t("Editar nome")} disabled={busy} onClick={() => { void promptDialog(t("Nome"), { title: t("Editar nome"), value: m.name, ok: t("Salvar") }).then((v) => { if (v?.trim() && v.trim() !== m.name) run("staff_update", { user_id: m.user_id, name: v.trim() }, "Nome atualizado"); }); }}><Icon name="edit" /></button>
                    {m.role === "waiter" ? <button className="pn-icon-btn" title={m.on_shift ? t("Tirar do turno") : t("Colocar em turno")} disabled={busy} onClick={() => run("on_shift", { user_id: m.user_id, on: !m.on_shift }, m.on_shift ? t("Saiu do turno") : t("Entrou no turno"))}><Icon name="clock" /></button> : <span className="pn-icon-gap" aria-hidden />}
                    <button className="pn-icon-btn" title={t("Nova senha")} disabled={busy} onClick={() => {
                      const pin = Boolean(staffUsername(m.email));
                      void promptDialog(pin ? t("Nova senha para {n}:", { n: m.name }) : t("Nova senha para {n}:", { n: m.name || m.email }), { title: t("Nova senha"), value: pin ? "" : suggestPassword(), minLength: pin ? 6 : 8, ok: t("Salvar") })
                        .then((p) => { if (p) run("staff_update", { user_id: m.user_id, password: p.trim() }, t("Senha trocada. Passe a nova senha para a pessoa.")); });
                    }}><Icon name="key" /></button>
                    <button className="pn-icon-btn danger" title={t("Remover")} disabled={busy} onClick={() => { void confirmDialog(t("Remover {n} da equipe? A conta dela é apagada.", { n: m.name || m.email }), { danger: true }).then((ok) => { if (ok) run("staff_remove", { user_id: m.user_id }, "Pessoa removida"); }); }}><Icon name="trash" /></button>
                  </div>
                ) : <span className="pn-staff-acts" aria-hidden />}
                  {m.role === "waiter" && data.sectors.length > 0 && (
                    <span className="rg-quick pn-staff-sectors" aria-label={t("Praças")}>
                      {data.sectors.map((s) => {
                        const on = m.sectors.includes(s.id);
                        return <button key={s.id} className={`rg-btn sm ${on ? "" : "ghost"}`} disabled={busy}
                          onClick={() => run("staff_sectors", { user_id: m.user_id, sectors: on ? m.sectors.filter((x) => x !== s.id) : [...m.sectors, s.id] }, "Praças atualizadas")}>{s.name}</button>;
                      })}
                    </span>
                  )}
              </div>
            );
          })}
        </div>

        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>{t("Adicionar pessoa")}</h3></div>
          {created ? (
            <div className="pn-created">
              <span className="pn-created-ic" aria-hidden><Icon name="check" /></span>
              <b>{t("Acesso criado! Passe estes dados para {n}:", { n: created.name })}</b>
              <dl>
                <dt>{t("Entrar em")}</dt><dd>{created.pin ? teamLink.replace(/^https?:\/\//, "") : `${base.replace(/^https?:\/\//, "")}/painel/login`}</dd>
                <dt>{created.pin ? t("Usuário") : t("E-mail")}</dt><dd>{created.login}</dd>
                <dt>{t("Senha")}</dt><dd>{created.secret}</dd>
              </dl>
              <div className="pn-created-btns">
                <a className="pn-btn wa" href={waLink(created.phone, shareText(created))} target="_blank" rel="noopener">{created.phone.replace(/\D/g, "") ? t("Mandar no WhatsApp") : t("WhatsApp")}</a>
                <button type="button" className="pn-btn ghost" onClick={() => copy(shareText(created), "Dados copiados")}>{t("Copiar")}</button>
                <button type="button" className="pn-btn ghost" onClick={() => setCreated(null)}>{t("Pronto")}</button>
              </div>
            </div>
          ) : (
            <form className="pn-form" onSubmit={async (e) => {
              e.preventDefault();
              const payload = usesPin
                ? { name: form.name, username: form.username, pin: form.pin, role: form.role, sectors: form.sectors }
                : { name: form.name, email: form.email, password: form.password, role: form.role, sectors: [] };
              if (await run("staff_add", payload, "Pessoa adicionada")) {
                setCreated(usesPin
                  ? { name: form.name.trim(), login: normUsername(form.username), secret: form.pin, pin: true, phone: form.phone }
                  : { name: form.name.trim(), login: form.email.trim().toLowerCase(), secret: form.password, pin: false, phone: form.phone });
                setForm({ name: "", username: "", userEdited: false, pin: "", email: "", password: suggestPassword(), phone: "", role: form.role, sectors: [] });
              }
            }}>
              <div className="pn-form-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
                <label><span>{t("Nome")}</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, username: form.userEdited ? form.username : normUsername(e.target.value.split(" ")[0] ?? "") })} maxLength={40} required placeholder={t("Ex.: Carla")} /></label>
                {usesPin ? <>
                  <label><span>{t("Usuário")}</span><input value={form.username} onChange={(e) => setForm({ ...form, username: normUsername(e.target.value), userEdited: true })} required minLength={2} maxLength={24} placeholder="carla" autoComplete="off" autoCapitalize="none" /></label>
                  <label><span>{t("Senha")}</span><input value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} required minLength={6} maxLength={40} placeholder={t("Mínimo 6 caracteres")} autoComplete="new-password" autoCapitalize="none" spellCheck={false} /></label>
                </> : <>
                  <label><span>{t("E-mail")}</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required placeholder="gerente@email.com" autoComplete="off" /></label>
                  <label><span>{t("Senha")}</span><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={8} required autoComplete="new-password" /></label>
                </>}
                <label><span>{t("WhatsApp")} <small className="rg-muted" style={{ fontWeight: 400 }}>{t("(opcional)")}</small></span><input inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(11) 98765-4321" autoComplete="off" /></label>
                <label><span>{t("Função")}</span>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                    {roles.map((r) => <option key={r} value={r}>{t(ROLE[r])}</option>)}
                  </select>
                </label>
              </div>
              <p className="pn-help">{t(ROLE_HELP[form.role as Exclude<Role, "owner">])}</p>
              {form.role === "waiter" && data.sectors.length > 0 && (
                <div className="rg-quick">
                  {data.sectors.map((s) => {
                    const on = form.sectors.includes(s.id);
                    return <button type="button" key={s.id} className={`rg-btn sm ${on ? "" : "ghost"}`} onClick={() => setForm({ ...form, sectors: on ? form.sectors.filter((x) => x !== s.id) : [...form.sectors, s.id] })}>{s.name}</button>;
                  })}
                </div>
              )}
              <button className="pn-btn" disabled={busy}><Icon name="plus" /><span>{t("Criar acesso")}</span></button>
            </form>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>{t("Distribuição das mesas")}</h3></div>
          {([
            ["rotation", "Rodízio", "A mesa nova vai para o garçom em turno com menos mesas abertas."],
            ["sector", "Por praça", "Cada garçom atende as mesas das praças dele. Se ninguém da praça está em turno, vale o rodízio."],
          ] as const).map(([id, title, help]) => (
            <label key={id} className="rg-check" style={{ alignItems: "flex-start", gap: 10, color: "var(--ink)", fontWeight: 500 }}>
              <input type="radio" name="assign" checked={assign === id} disabled={busy} onChange={async () => { setAssign(id); await run("settings", { assignment_mode: id }, "Distribuição salva"); }} style={{ marginTop: 2 }} />
              <span style={{ display: "grid", gap: 2 }}><b>{t(title)}</b><small className="rg-muted" style={{ fontWeight: 400 }}>{t(help)}</small></span>
            </label>
          ))}
          <p className="pn-help">{t("Chamados sem resposta em 3 minutos são avisados a todos os garçons em turno.")}</p>
        </div>

        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>{t("Telas de preparo")}</h3></div>
          <p className="pn-help">{t("Cada categoria do cardápio vai para uma tela: os drinks no bar, os pratos na cozinha.")}</p>
          {data.stations.map((s) => (
            <div key={s.id} className="pn-inline-form">
              <input defaultValue={s.name} maxLength={30} aria-label={t("Nome da tela")} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.name) run("station_rename", { id: s.id, name: v }, "Tela renomeada"); }} />
              <button type="button" className="pn-icon-btn danger" title={t("Apagar tela")} disabled={busy} onClick={() => { void confirmDialog(t("Apagar a tela \"{n}\"?", { n: s.name }), { danger: true }).then((ok) => { if (ok) run("station_delete", { id: s.id }, "Tela apagada"); }); }}><Icon name="trash" /></button>
            </div>
          ))}
          <form className="pn-inline-form" onSubmit={async (e) => { e.preventDefault(); if (await run("station_add", { name: stationName }, "Tela criada")) setStationName(""); }}>
            <input value={stationName} onChange={(e) => setStationName(e.target.value)} placeholder={t("Nova tela (ex.: Bar, Sobremesas)")} maxLength={30} required />
            <button className="pn-btn" disabled={busy}><Icon name="plus" /></button>
          </form>
          {data.stations.length > 0 && data.categories.map((c) => (
            <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
              <span style={{ color: "var(--ink)", fontWeight: 500 }}>{c.name}</span>
              <select style={{ width: "auto" }} value={c.station_id ?? ""} disabled={busy} onChange={(e) => run("category_station", { category_id: c.id, station_id: e.target.value }, "Salvo")}>
                <option value="">{data.stations[0].name} ({t("padrão")})</option>
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          ))}
        </div>

        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Telas da equipe")}</h3></div>
          <div className="pn-todo">
            <li><span className="pn-check"><Icon name="bell" /></span><span><b>{t("App do garçom")}</b> · {base.replace(/^https?:\/\//, "")}/garcom<br /><small className="rg-muted">{t("No celular. Dá para instalar na tela de início e receber avisos.")}</small></span></li>
            <li><span className="pn-check"><Icon name="flame" /></span><span><b>{t("Cozinha / bar")}</b> · {base.replace(/^https?:\/\//, "")}/cozinha<br /><small className="rg-muted">{t("Num tablet ou TV na cozinha. Escolha a tela (Cozinha, Bar) no topo.")}</small></span></li>
          </div>
          <p className="pn-help" style={{ marginTop: 10 }}>{t("Link de entrada da equipe (usuário + senha). Cada um cai direto na sua tela:")}</p>
          <div className="pn-inline-form" style={{ marginTop: 8 }}>
            <input readOnly value={teamLink} onFocus={(e) => e.currentTarget.select()} aria-label={t("Link de entrada da equipe")} />
            <button type="button" className="pn-btn" onClick={() => copy(teamLink, "Link copiado")}>{t("Copiar")}</button>
          </div>
        </div>
      </div>
      {toast.node}
    </div>
  );
}
