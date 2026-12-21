"use client";

import { safeAction } from "@/components/safe-action";
import { useT } from "@/components/lang";
import { useActionState, useState } from "react";
import { setPasswordFromLink, type PassState } from "../actions";
import { authField } from "../auth-card";

/** contraseña nueva + confirmación, con "ver contraseña" y un medidor simple */
export function PasswordForm({ token, email, cta }: { token: string; email: string; cta: string }) {
  const t = useT();
  const [state, action, pending] = useActionState<PassState, FormData>(safeAction(setPasswordFromLink.bind(null, token)), {});
  const [show, setShow] = useState(false);
  const [pw, setPw] = useState("");
  const strength = pw.length === 0 ? 0 : pw.length < 8 ? 1 : (/\d/.test(pw) && /[a-zA-Z]/.test(pw) && pw.length >= 10) ? 3 : 2;
  const label = ["", "Curta demais", "Boa", "Forte"][strength];
  const color = ["", "bg-red-400", "bg-amber-400", "bg-green-500"][strength];
  return (
    <form action={action} className="mt-6 grid gap-4">
      {/* para que el navegador ofrezca guardar la contraseña con este e-mail */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly className="sr-only" tabIndex={-1} aria-hidden />
      <p className="rounded-xl bg-cream px-4 py-3 text-sm text-ink/70">{t("Conta:")} <b className="text-ink">{email}</b></p>
      <label className="grid gap-1.5 text-sm font-semibold text-ink/70">
        {t("Nova senha")}
        <span className="relative block">
          <input name="password" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} className={`${authField} pr-20`} />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-2 my-auto h-9 rounded-lg px-2 text-xs font-semibold text-ink/55 hover:bg-black/5">{show ? t("Ocultar") : t("Mostrar")}</button>
        </span>
        <span className="flex items-center gap-2 text-xs font-medium text-ink/55">
          <span className="flex flex-1 gap-1">{[1, 2, 3].map((i) => <i key={i} className={`h-1.5 flex-1 rounded-full transition ${strength >= i ? color : "bg-black/10"}`} />)}</span>
          {label ? t(label) : t("Mínimo 8 caracteres")}
        </span>
      </label>
      <label className="grid gap-1.5 text-sm font-semibold text-ink/70">
        {t("Repita a senha")}
        <input name="confirm" type={show ? "text" : "password"} autoComplete="new-password" minLength={8} required className={authField} />
      </label>
      <p role="alert" className="min-h-5 text-sm font-semibold text-red-700">{state.error && t(state.error)}</p>
      <button disabled={pending} className="rounded-xl bg-brand px-4 py-3.5 font-semibold text-white transition hover:bg-brand-dark active:scale-[.98] disabled:opacity-70">{pending ? "Salvando…" : cta}</button>
    </form>
  );
}
