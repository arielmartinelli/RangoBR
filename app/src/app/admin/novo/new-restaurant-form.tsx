"use client";

import { safeAction } from "@/components/safe-action";
import { useT } from "@/components/lang";
import { useActionState, useState } from "react";
import { THEMES } from "@/lib/db/types";
import { createRestaurant, type AdminState } from "../actions";
import { InviteBox } from "../invite-box";

const field = "w-full rounded-xl border border-black/10 bg-cream px-3 py-2.5 text-[15px] outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15";
const slugify = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const THEME_NAME: Record<string, string> = { boteco: "Boteco", tropical: "Tropical", gala: "Gala", madrugada: "Madrugada" };

export function NewRestaurantForm({ emailEnabled, site }: { emailEnabled: boolean; site: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<AdminState, FormData>(safeAction(createRestaurant), {});
  const [name, setName] = useState("");
  // la dirección sale sola del nombre; si la tocan a mano, deja de seguirlo
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [phone, setPhone] = useState("");
  const [dismissed, setDismissed] = useState<number | undefined>(undefined);
  const showResult = state.ok && state.at !== dismissed;

  if (showResult) {
    return (
      <div className="mt-5 grid gap-4">
        <p className="rounded-2xl bg-cream p-4 text-sm"><b>{state.restaurant}</b> {t("foi criado.")} {state.ok}. {t("Teste grátis de 7 dias começando hoje.")}</p>
        {state.link
          ? <InviteBox link={state.link} restaurant={state.restaurant ?? ""} owner={state.owner} ownerName={state.ownerName} phone={phone} emailed={state.emailed} />
          : <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">{state.owner} {t("já tinha conta no Rango: entra com a senha que já usa. O restaurante novo aparece no painel dele.")}</p>}
        <button type="button" onClick={() => { setDismissed(state.at); setName(""); setSlug(""); setSlugEdited(false); setPhone(""); }} className="justify-self-start rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/10 hover:bg-cream">{t("Criar outro")}</button>
      </div>
    );
  }

  return (
    <form action={action} className="mt-5 grid gap-3 text-sm">
      <label className="grid gap-1 font-semibold text-ink/70">{t("Nome do restaurante")}
        <input name="name" required className={field} placeholder="Bar do Zé" value={name} onChange={(e) => { setName(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); }} />
      </label>
      <label className="grid gap-1 font-semibold text-ink/70">{t("Endereço da página")} <small className="font-normal text-ink/50">{t("(sai do nome, pode mudar)")}</small>
        <span className="flex items-center rounded-xl border border-black/10 bg-cream pl-3 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
          <span className="shrink-0 text-ink/45">{site}/</span>
          <input name="slug" className="w-full bg-transparent px-1 py-2.5 text-[15px] outline-none" placeholder="bar-do-ze" value={slug} onChange={(e) => { setSlug(slugify(e.target.value)); setSlugEdited(e.target.value !== ""); }} />
        </span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 font-semibold text-ink/70">{t("Nome do dono")}<input name="owner" className={field} placeholder="José" /></label>
        <label className="grid gap-1 font-semibold text-ink/70">{t("E-mail do dono")}<input name="email" type="email" required className={field} placeholder="ze@email.com" /></label>
      </div>
      <label className="grid gap-1 font-semibold text-ink/70">{t("WhatsApp do dono")} <small className="font-normal text-ink/50">{t("(opcional, só para abrir a conversa com o link)")}</small>
        <input inputMode="tel" className={field} placeholder="(11) 98765-4321" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 font-semibold text-ink/70">{t("Plano")}
          <select name="plan" className={field} defaultValue="cardapio"><option value="cardapio">{t("Rango Cardápio")}</option><option value="garcom">{t("Rango Garçom")}</option></select>
        </label>
        <label className="grid gap-1 font-semibold text-ink/70">{t("Estilo inicial")}
          <select name="theme" className={field} defaultValue="boteco">{THEMES.map((th) => <option key={th} value={th}>{THEME_NAME[th] ?? th}</option>)}</select>
        </label>
      </div>
      <p className="text-ink/55">{emailEnabled ? t("O dono recebe um e-mail para criar a senha, e você também pode mandar o link por WhatsApp.") : t("Depois de criar, você manda o link de acesso por WhatsApp. O dono cria a senha e entra.")}</p>
      {state.error && <p className="font-semibold text-red-700">{t(state.error)}</p>}
      <button disabled={pending} className="mt-1 rounded-xl bg-brand px-4 py-3 font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60">{pending ? t("Criando…") : t("Criar e gerar link de acesso")}</button>
    </form>
  );
}
