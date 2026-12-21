"use client";

import { safeAction } from "@/components/safe-action";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { useT } from "@/components/lang";
import type { AccessState } from "@/lib/billing";
import { Icon } from "../../../painel/(app)/icons";
import { useToast } from "../../../painel/(app)/toast";
import { AccessButton } from "../../access-button";
import { AccessMenu } from "../../access-menu";
import { removeRestaurant, saveRestaurant, type AdminState } from "../../actions";
import { StateBadge } from "../../restaurant-list";

type R = { id: string; name: string; slug: string; initials: string; tagline: string; theme: string; plan: "cardapio" | "garcom"; status: "trial" | "active" | "past_due" | "canceled"; until: string; created: string };

const STATUS: { id: R["status"]; label: string; hint: string }[] = [
  { id: "trial", label: "Em teste", hint: "Funciona tudo até a data do fim do teste." },
  { id: "active", label: "Ativo (pago)", hint: "Plano pago em dia, sem data de fim." },
  { id: "past_due", label: "Pausado", hint: "QR e pedidos param. O dono ainda entra no painel." },
  { id: "canceled", label: "Cancelado", hint: "Igual a pausado, para quem saiu do Rango." },
];

const addDays = (d: string, n: number) => {
  const base = d && new Date(`${d}T12:00:00`) > new Date() ? new Date(`${d}T12:00:00`) : new Date();
  return new Date(base.getTime() + n * 86_400_000).toISOString().slice(0, 10);
};

export function EditRestaurant({ r, state, days, canResume, themes, owner, team, site }: {
  r: R; state: AccessState; days: number | null; canResume: boolean; themes: { id: string; name: string; accent: string }[];
  owner: { name: string; email: string } | null; team: number; site: string;
}) {
  const t = useT();
  const [saved, save, saving] = useActionState<AdminState, FormData>(safeAction(saveRestaurant), {});
  const [del, remove, removing] = useActionState<AdminState, FormData>(safeAction(removeRestaurant), {});
  const [status, setStatus] = useState(r.status);
  const [until, setUntil] = useState(r.until || addDays("", 7));
  const quick = useToast();
  const [slug, setSlug] = useState(r.slug);
  const [confirm, setConfirm] = useState("");
  // aviso "Cambios guardados": se ve 2,6 s después de cada guardado
  const [hiddenAt, setHiddenAt] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!saved.ok) return;
    const id = setTimeout(() => setHiddenAt(saved.at), 2600);
    return () => clearTimeout(id);
  }, [saved]);
  const toast = saved.ok && saved.at !== hiddenAt ? t(saved.ok) : "";

  return (
    <div className="adm-edit-page">
      <Link href="/admin" className="adm-back"><Icon name="chevron" />{t("Todos os restaurantes")}</Link>

      <header className="adm-head">
        <span className="adm-av lg" style={{ background: themes.find((th) => th.id === r.theme)?.accent }}>{r.initials || r.name.slice(0, 2)}</span>
        <div className="adm-head-t">
          <h2>{r.name}</h2>
          <small>/{r.slug} · {t("desde")} {r.created} · {t(team === 1 ? "1 pessoa na equipe" : "{n} pessoas na equipe", { n: team })}</small>
        </div>
        <StateBadge state={state} days={days} />
        <div className="adm-head-acts">
          <a className="pn-btn ghost" href={`/${r.slug}`} target="_blank" rel="noopener"><Icon name="ext" />{t("Ver página")}</a>
          {/* se guarda al toque; el formulario de abajo queda con el estado nuevo */}
          <AccessMenu id={r.id} name={r.name} state={state} canResume={canResume} show={quick.show} onDone={(x) => { if (x.status) setStatus(x.status); if (x.until) setUntil(x.until); }} />
        </div>
      </header>

      {/* onSubmit en vez de action: así React no reinicia el formulario después de guardar */}
      <form className="adm-grid" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => save(fd)); }}>
        <input type="hidden" name="id" value={r.id} />

        <section className="pn-card pn-form">
          <h3 className="adm-h3">{t("Dados do restaurante")}</h3>
          <label>{t("Nome")}<input name="name" defaultValue={r.name} required maxLength={80} /></label>
          <label>{t("Endereço da página")}
            <span className="adm-slug"><span>{site}/</span><input name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} required minLength={3} maxLength={60} pattern="[a-z0-9\-]+" /></span>
            {slug !== r.slug && <small className="adm-warn">{t("Atenção: os QR já impressos usam o endereço antigo e vão parar de funcionar. Imprima de novo depois de mudar.")}</small>}
          </label>
          <div className="adm-2">
            <label>{t("Iniciais")}<input name="initials" defaultValue={r.initials} maxLength={3} placeholder={t("automático")} /></label>
            <label>{t("Tema")}
              <select name="theme" defaultValue={r.theme}>{themes.map((th) => <option key={th.id} value={th.id}>{th.name}</option>)}</select>
            </label>
          </div>
          <label>{t("Frase da página")}<input name="tagline" defaultValue={r.tagline} maxLength={120} placeholder={t("Ex.: Petiscos, chopp gelado e samba")} /></label>
        </section>

        <section className="pn-card pn-form">
          <h3 className="adm-h3">{t("Plano e acesso")}</h3>
          <div className="adm-field">
            <span className="adm-label">{t("Plano")}</span>
            <div className="adm-seg" role="radiogroup">
              {(["cardapio", "garcom"] as const).map((p) => (
                <label key={p}><input type="radio" name="plan" value={p} defaultChecked={r.plan === p} /><span><b>{p === "garcom" ? t("Garçom") : t("Cardápio")}</b><small>{p === "garcom" ? t("Pedidos, mesas e equipe") : t("Cardápio, avaliações e Wi-Fi")}</small></span></label>
              ))}
            </div>
          </div>
          <div className="adm-field">
            <span className="adm-label">{t("Estado")}</span>
            <div className="adm-seg adm-seg-4" role="radiogroup">
              {STATUS.map((s) => (
                <label key={s.id} className={`st-${s.id}`}><input type="radio" name="status" value={s.id} checked={status === s.id} onChange={() => setStatus(s.id)} /><span><b>{t(s.label)}</b></span></label>
              ))}
            </div>
            <small className="adm-hint">{t(STATUS.find((s) => s.id === status)!.hint)}</small>
          </div>
          {status === "trial" && (
            <div className="adm-field">
              <span className="adm-label">{t("Teste até")}</span>
              <div className="adm-until">
                <input type="date" name="trial_until" value={until} onChange={(e) => setUntil(e.target.value)} required />
                <button type="button" className="pn-btn ghost" onClick={() => setUntil(addDays(until, 7))}>{t("+7 dias")}</button>
                <button type="button" className="pn-btn ghost" onClick={() => setUntil(addDays(until, 30))}>{t("+30 dias")}</button>
              </div>
            </div>
          )}
        </section>

        <div className="adm-save">
          {saved.error && <p className="adm-err">{t(saved.error)}</p>}
          <button className="pn-btn" disabled={saving}><Icon name="check" />{saving ? t("Salvando…") : t("Salvar alterações")}</button>
        </div>
      </form>

      <div className="adm-grid">
        <section className="pn-card">
          <h3 className="adm-h3">{t("Dono")}</h3>
          {owner ? (
            <div className="adm-owner">
              <span className="adm-av sm"><Icon name="users" /></span>
              <span className="adm-owner-t"><b>{owner.name || owner.email}</b>{owner.name && <small>{owner.email}</small>}</span>
            </div>
          ) : <p className="pn-help">{t("Esse restaurante não tem dono cadastrado.")}</p>}
          {owner && <div className="adm-owner-acts"><p className="pn-help">{t("Se o dono perdeu o convite ou esqueceu a senha, gere um link novo e mande por WhatsApp.")}</p><AccessButton id={r.id} /></div>}
        </section>

        <section className="pn-card adm-danger">
          <h3 className="adm-h3">{t("Apagar restaurante")}</h3>
          <p className="pn-help">{t("Apaga para sempre o cardápio, as fotos, as mesas, os pedidos, a equipe e as métricas. A página e os QR param na hora. Não dá para desfazer.")}</p>
          <form action={remove} className="pn-form">
            <input type="hidden" name="id" value={r.id} />
            <label>{t("Para confirmar, digite o endereço: {s}", { s: r.slug })}<input name="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" placeholder={r.slug} /></label>
            {del.error && <p className="adm-err">{t(del.error)}</p>}
            <button className="pn-btn danger" disabled={removing || confirm.trim().replace(/^\//, "") !== r.slug}><Icon name="trash" />{removing ? t("Apagando…") : t("Apagar restaurante")}</button>
          </form>
        </section>
      </div>

      {quick.node}
      {toast && <div className="pn-toast" role="status">{toast}</div>}
    </div>
  );
}
