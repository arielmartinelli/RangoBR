"use client";

import { useActionState, useEffect, useRef } from "react";
import { THEMES } from "@/lib/db/types";
import { createRestaurant, type AdminState } from "./actions";

const field = "w-full rounded-xl border border-black/10 bg-cream px-3 py-2.5 text-[15px] outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15";

export function NewRestaurantForm() {
  const [state, action, pending] = useActionState<AdminState, FormData>(createRestaurant, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <form ref={form} action={action} className="mt-4 grid gap-3 text-sm">
      <label className="grid gap-1 font-semibold text-ink/70">Nome<input name="name" required className={field} placeholder="Bar do Zé" /></label>
      <label className="grid gap-1 font-semibold text-ink/70">Endereço (opcional)<input name="slug" className={field} placeholder="bar-do-ze" /></label>
      <label className="grid gap-1 font-semibold text-ink/70">E-mail do dono<input name="email" type="email" required className={field} /></label>
      <label className="grid gap-1 font-semibold text-ink/70">Senha inicial<input name="password" type="text" minLength={8} required className={field} placeholder="mínimo 8 caracteres" /></label>
      <label className="grid gap-1 font-semibold text-ink/70">Tema
        <select name="theme" className={field} defaultValue="boteco">{THEMES.map((t) => <option key={t} value={t}>{t}</option>)}</select>
      </label>
      {state.error && <p className="font-semibold text-red-700">{state.error}</p>}
      {state.ok && <p className="font-semibold text-green-700">{state.ok}</p>}
      <button disabled={pending} className="mt-1 rounded-xl bg-brand px-4 py-3 font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60">{pending ? "Criando…" : "Criar restaurante"}</button>
    </form>
  );
}
