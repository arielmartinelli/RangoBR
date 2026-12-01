"use client";

import { useState } from "react";
import { act, useLive } from "@/components/staff/client";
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

const ROLE: Record<Role, string> = { owner: "Dono", manager: "Gerente", waiter: "Garçom", kitchen: "Cozinha / bar", cashier: "Caixa" };
const ROLE_HELP: Record<Exclude<Role, "owner">, string> = {
  waiter: "App do garçom: chamados, pratos prontos, lançar pedidos e fechar mesas.",
  kitchen: "Só a tela da cozinha/bar.",
  cashier: "Só o Salão: mapa de mesas, conta e pagamentos.",
  manager: "Tudo do painel, menos mudar o dono.",
};

/** senha fácil de ditar: duas palavras + número */
function suggestPassword() {
  const w = ["mesa", "chopp", "feijao", "pastel", "caipira", "samba", "coxinha", "farofa", "guarana", "pao"];
  const r = (n: number) => Math.floor(Math.random() * n);
  return `${w[r(w.length)]}-${w[r(w.length)]}-${10 + r(90)}`;
}

export function EquipeEditor({ me, myRole, mode, base }: { me: string; myRole: string; mode: string; base: string }) {
  const { data, error, reload } = useLive<Setup>({ view: "setup" }, 20000);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [assign, setAssign] = useState(mode);
  const [form, setForm] = useState({ name: "", email: "", password: suggestPassword(), role: "waiter" as Role, sectors: [] as string[] });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [stationName, setStationName] = useState("");

  async function run(op: string, payload: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try { await act(op, payload); if (ok) toast.show(ok); await reload(); return true; }
    catch (e) { toast.show((e as Error).message); return false; }
    finally { setBusy(false); }
  }

  if (!data) return <div className="pn-card"><p className="rg-empty">{error || "Carregando…"}</p></div>;
  const staff = [...data.members].sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner") || a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  const roles: Exclude<Role, "owner">[] = myRole === "owner" ? ["waiter", "kitchen", "cashier", "manager"] : ["waiter", "kitchen", "cashier"];

  return (
    <div className="pn-split" style={{ alignItems: "start" }}>
      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card">
          <div className="pn-card-h"><h3>Equipe</h3><span className="pn-hint">{staff.length} pessoas</span></div>
          {staff.map((m) => {
            const editable = m.role !== "owner" && m.user_id !== me && (myRole === "owner" || m.role !== "manager");
            return (
              <div key={m.user_id} className="pn-row" style={{ flexWrap: "wrap", alignItems: "flex-start" }}>
                <span className="pn-tbl" style={{ background: m.on_shift ? "#2F9E5B" : undefined }}>{(m.name || m.email).slice(0, 1).toUpperCase()}</span>
                <span className="pn-row-t" style={{ minWidth: 160 }}>
                  <b>{m.name || m.email.split("@")[0]}{m.user_id === me ? " (você)" : ""}</b>
                  <small>{m.email}{m.role === "waiter" ? (m.on_shift ? " · em turno" : " · fora do turno") : ""}</small>
                  {m.role === "waiter" && data.sectors.length > 0 && (
                    <span className="rg-quick" style={{ marginTop: 6 }}>
                      {data.sectors.map((s) => {
                        const on = m.sectors.includes(s.id);
                        return <button key={s.id} className={`rg-btn sm ${on ? "" : "ghost"}`} disabled={busy}
                          onClick={() => run("staff_sectors", { user_id: m.user_id, sectors: on ? m.sectors.filter((x) => x !== s.id) : [...m.sectors, s.id] }, "Praças atualizadas")}>{s.name}</button>;
                      })}
                    </span>
                  )}
                </span>
                {editable ? (
                  <select className="pn-select" style={{ width: "auto" }} value={m.role} disabled={busy} aria-label="Função" onChange={(e) => run("staff_update", { user_id: m.user_id, role: e.target.value }, "Função atualizada")}>
                    {roles.map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}
                  </select>
                ) : <span className="pn-tag" style={{ alignSelf: "center" }}>{ROLE[m.role]}</span>}
                {editable && (
                  <div className="pn-actions" style={{ alignSelf: "center" }}>
                    {m.role === "waiter" && <button className="pn-icon-btn" title={m.on_shift ? "Tirar do turno" : "Colocar em turno"} disabled={busy} onClick={() => run("on_shift", { user_id: m.user_id, on: !m.on_shift }, m.on_shift ? "Saiu do turno" : "Entrou no turno")}><Icon name="clock" /></button>}
                    <button className="pn-icon-btn" title="Nova senha" disabled={busy} onClick={() => {
                      const p = prompt(`Nova senha para ${m.name || m.email} (mínimo 8 caracteres):`, suggestPassword());
                      if (p) run("staff_update", { user_id: m.user_id, password: p }, "Senha trocada. Passe a nova senha para a pessoa.");
                    }}><Icon name="key" /></button>
                    <button className="pn-icon-btn danger" title="Remover" disabled={busy} onClick={() => { if (confirm(`Remover ${m.name || m.email} da equipe? A conta dela é apagada.`)) run("staff_remove", { user_id: m.user_id }, "Pessoa removida"); }}><Icon name="trash" /></button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>Adicionar pessoa</h3></div>
          {created ? (
            <div className="rg-callrow rg-ready">
              <span>
                <b>Conta criada! Passe estes dados para a pessoa:</b>
                <small>Entrar em <b>{base}/painel/login</b></small>
                <small>E-mail: <b>{created.email}</b> · Senha: <b>{created.password}</b></small>
              </span>
              <button className="rg-btn sm ghost" onClick={() => setCreated(null)}>Ok</button>
            </div>
          ) : (
            <form className="pn-form" onSubmit={async (e) => {
              e.preventDefault();
              if (await run("staff_add", form, "Pessoa adicionada")) {
                setCreated({ email: form.email.trim().toLowerCase(), password: form.password });
                setForm({ name: "", email: "", password: suggestPassword(), role: form.role, sectors: [] });
              }
            }}>
              <div className="pn-form-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
                <label><span>Nome</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={40} required placeholder="Ex.: Carla" /></label>
                <label><span>E-mail</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required placeholder="carla@email.com" autoComplete="off" /></label>
                <label><span>Senha</span><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={8} required autoComplete="new-password" /></label>
                <label><span>Função</span>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                    {roles.map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}
                  </select>
                </label>
              </div>
              <p className="pn-help">{ROLE_HELP[form.role as Exclude<Role, "owner">]}</p>
              {form.role === "waiter" && data.sectors.length > 0 && (
                <div className="rg-quick">
                  {data.sectors.map((s) => {
                    const on = form.sectors.includes(s.id);
                    return <button type="button" key={s.id} className={`rg-btn sm ${on ? "" : "ghost"}`} onClick={() => setForm({ ...form, sectors: on ? form.sectors.filter((x) => x !== s.id) : [...form.sectors, s.id] })}>{s.name}</button>;
                  })}
                </div>
              )}
              <button className="pn-btn" disabled={busy}><Icon name="plus" /><span>Criar acesso</span></button>
            </form>
          )}
        </div>
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>Distribuição das mesas</h3></div>
          {([
            ["rotation", "Rodízio", "A mesa nova vai para o garçom em turno com menos mesas abertas."],
            ["sector", "Por praça", "Cada garçom atende as mesas das praças dele. Se ninguém da praça está em turno, vale o rodízio."],
          ] as const).map(([id, title, help]) => (
            <label key={id} className="rg-check" style={{ alignItems: "flex-start", gap: 10, color: "var(--ink)", fontWeight: 500 }}>
              <input type="radio" name="assign" checked={assign === id} disabled={busy} onChange={async () => { setAssign(id); await run("settings", { assignment_mode: id }, "Distribuição salva"); }} style={{ marginTop: 2 }} />
              <span style={{ display: "grid", gap: 2 }}><b>{title}</b><small className="rg-muted" style={{ fontWeight: 400 }}>{help}</small></span>
            </label>
          ))}
          <p className="pn-help">Chamados sem resposta em 3 minutos são avisados a todos os garçons em turno.</p>
        </div>

        <div className="pn-card pn-form">
          <div className="pn-card-h"><h3>Telas de preparo</h3></div>
          <p className="pn-help">Cada categoria do cardápio vai para uma tela: os drinks no bar, os pratos na cozinha.</p>
          {data.stations.map((s) => (
            <div key={s.id} className="pn-inline-form">
              <input defaultValue={s.name} maxLength={30} aria-label="Nome da tela" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.name) run("station_rename", { id: s.id, name: v }, "Tela renomeada"); }} />
              <button type="button" className="pn-icon-btn danger" title="Apagar tela" disabled={busy} onClick={() => { if (confirm(`Apagar a tela "${s.name}"?`)) run("station_delete", { id: s.id }, "Tela apagada"); }}><Icon name="trash" /></button>
            </div>
          ))}
          <form className="pn-inline-form" onSubmit={async (e) => { e.preventDefault(); if (await run("station_add", { name: stationName }, "Tela criada")) setStationName(""); }}>
            <input value={stationName} onChange={(e) => setStationName(e.target.value)} placeholder="Nova tela (ex.: Bar, Sobremesas)" maxLength={30} required />
            <button className="pn-btn" disabled={busy}><Icon name="plus" /></button>
          </form>
          {data.stations.length > 0 && data.categories.map((c) => (
            <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
              <span style={{ color: "var(--ink)", fontWeight: 500 }}>{c.name}</span>
              <select style={{ width: "auto" }} value={c.station_id ?? ""} disabled={busy} onChange={(e) => run("category_station", { category_id: c.id, station_id: e.target.value }, "Salvo")}>
                <option value="">{data.stations[0].name} (padrão)</option>
                {data.stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          ))}
        </div>

        <div className="pn-card">
          <div className="pn-card-h"><h3>Telas da equipe</h3></div>
          <div className="pn-todo">
            <li><span className="pn-check"><Icon name="bell" /></span><span><b>App do garçom</b> · {base.replace(/^https?:\/\//, "")}/garcom<br /><small className="rg-muted">No celular. Dá para instalar na tela de início e receber avisos.</small></span></li>
            <li><span className="pn-check"><Icon name="flame" /></span><span><b>Cozinha / bar</b> · {base.replace(/^https?:\/\//, "")}/cozinha<br /><small className="rg-muted">Num tablet ou TV na cozinha. Escolha a tela (Cozinha, Bar) no topo.</small></span></li>
          </div>
          <p className="pn-help" style={{ marginTop: 10 }}>Todos entram com o próprio e-mail e senha em /painel/login. Cada um cai direto na sua tela.</p>
        </div>
      </div>
      {toast.node}
    </div>
  );
}
