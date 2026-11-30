"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { login, type LoginState } from "./actions";

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [entering, setEntering] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    // contraseña mal: la tarjeta tiembla
    if (state.error && form.current && !reduced()) {
      form.current.animate(
        [{ transform: "none" }, { transform: "translateX(-9px) rotate(-.6deg)" }, { transform: "translateX(8px) rotate(.5deg)" }, { transform: "translateX(-5px)" }, { transform: "translateX(2px)" }, { transform: "none" }],
        { duration: 440, easing: "cubic-bezier(.36,.07,.19,.97)" },
      );
    }
    // contraseña bien: un círculo naranja crece desde el botón, aparece la marca y recién ahí entra al painel
    if (state.to) {
      const to = state.to;
      router.prefetch(to);
      if (reduced() || !btn.current || !veil.current) { router.replace(to); return; }
      setEntering(true);
      const b = btn.current.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const circle = veil.current.querySelector<HTMLElement>(".veil-circle")!;
      const mark = veil.current.querySelector<HTMLElement>(".veil-mark")!;
      circle.style.left = `${x - r}px`; circle.style.top = `${y - r}px`; circle.style.width = circle.style.height = `${r * 2}px`;
      const grow = circle.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 620, easing: "cubic-bezier(.7,0,.25,1)", fill: "forwards" });
      grow.finished.then(() => mark.animate(
        [{ transform: "scale(.4) rotate(-18deg)", opacity: 0 }, { transform: "scale(1.08) rotate(4deg)", opacity: 1, offset: .65 }, { transform: "scale(1) rotate(0)", opacity: 1 }],
        { duration: 480, easing: "cubic-bezier(.3,1.4,.5,1)", fill: "forwards" },
      ).finished).then(() => router.replace(to));
    }
  }, [state, router]);

  const field = "rounded-xl border border-black/10 bg-cream px-4 py-3 text-base font-normal text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15";
  return (
    <>
      <form ref={form} action={action} className="mt-6 grid gap-4">
        <label className="grid gap-1.5 text-sm font-semibold text-ink/70">
          E-mail
          <input name="email" type="email" autoComplete="email" required defaultValue={state.email} className={field} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-ink/70">
          Senha
          <input name="password" type="password" autoComplete="current-password" required className={`${field} ${state.error ? "border-red-400" : ""}`} />
        </label>
        <p role="alert" className="min-h-5 text-sm font-semibold text-red-700">{state.error}</p>
        <button ref={btn} disabled={pending || entering} className="rounded-xl bg-brand px-4 py-3.5 font-semibold text-white transition hover:bg-brand-dark active:scale-[.98] disabled:opacity-70">
          {pending ? "Entrando…" : entering ? "Bem-vindo!" : "Entrar"}
        </button>
      </form>
      <div ref={veil} aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden" style={{ visibility: entering ? "visible" : "hidden" }}>
        <div className="veil-circle absolute rounded-full bg-brand" style={{ transform: "scale(0)" }} />
        <div className="veil-mark absolute inset-0 grid place-items-center opacity-0">
          <div className="flex items-center gap-3 font-display text-5xl font-extrabold tracking-tight text-white">
            <span className="grid size-16 place-items-center rounded-2xl bg-white text-brand">R</span> Rango
          </div>
        </div>
      </div>
    </>
  );
}
