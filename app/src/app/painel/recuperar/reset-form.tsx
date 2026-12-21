"use client";

import { safeAction } from "@/components/safe-action";
import { useT } from "@/components/lang";
import Link from "next/link";
import { useActionState } from "react";
import { requestReset, type ResetState } from "@/app/acesso/actions";
import { authField } from "@/app/acesso/auth-card";
import { RANGO_CONTACT_URL } from "@/lib/billing";

export function ResetForm() {
  const t = useT();
  const [state, action, pending] = useActionState<ResetState, FormData>(safeAction(requestReset), {});
  if (state.sent) {
    return (
      <div className="mt-6 grid gap-4">
        <p className="rounded-xl bg-green-50 p-4 text-sm leading-relaxed text-green-900">{t("Se esse e-mail tiver uma conta no Rango, o link chega em alguns minutos. Olhe também a caixa de spam.")}</p>
        {state.demoLink && <a href={state.demoLink} className="rounded-xl bg-sand p-3 text-xs text-ink/70 underline">{t("Modo demo (sem e-mail): abrir o link")}</a>}
        <Link href="/painel/login" className="text-center text-sm font-semibold text-ink/70 underline underline-offset-2">{t("Voltar para entrar")}</Link>
      </div>
    );
  }
  return (
    <form action={action} className="mt-6 grid gap-4">
      <label className="grid gap-1.5 text-sm font-semibold text-ink/70">
        {t("E-mail")}
        <input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required className={authField} />
      </label>
      {state.noEmail && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-900">
          O envio por e-mail ainda não está ativo. <a href={RANGO_CONTACT_URL} target="_blank" rel="noopener" className="font-semibold underline">{t("Fale com a gente")}</a> que mandamos um link novo pelo WhatsApp.
        </p>
      )}
      <p role="alert" className="min-h-5 text-sm font-semibold text-red-700">{state.error && t(state.error)}</p>
      <button disabled={pending} className="rounded-xl bg-brand px-4 py-3.5 font-semibold text-white transition hover:bg-brand-dark disabled:opacity-70">{pending ? t("Enviando…") : t("Mandar link")}</button>
      <Link href="/painel/login" className="text-center text-sm font-semibold text-ink/60 underline underline-offset-2">{t("Voltar para entrar")}</Link>
      <p className="text-center text-xs text-ink/50">{t("É da equipe e entra com usuário? Peça uma senha nova ao dono ou gerente.")}</p>
    </form>
  );
}
