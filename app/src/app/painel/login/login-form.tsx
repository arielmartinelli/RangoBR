"use client";

import { safeAction } from "@/components/safe-action";
import { useT } from "@/components/lang";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { login, type LoginState } from "./actions";
import { Bell, ENTER_FLAG, GREEN, ORANGE, RED } from "@/components/enter-reveal";
import "./login.css";

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------------- sonido: "ding" de campana (y un "tunk" sordo cuando falla) ---------------- */
let audio: AudioContext | null = null;
function unlockAudio() {
  try { audio ??= new AudioContext(); if (audio.state === "suspended") audio.resume(); } catch { /* sin audio */ }
}
function tone(freqs: number[], dur: number, vol: number, type: OscillatorType = "sine") {
  try {
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime;
    freqs.forEach((f, i) => {
      const o = audio!.createOscillator(), g = audio!.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol / (i + 1), t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio!.destination);
      o.start(t); o.stop(t + dur + 0.05);
    });
  } catch { /* sin audio */ }
}
const ding = () => tone([1568, 3136, 4704], 1.6, 0.22);
const tunk = () => tone([150, 95], 0.22, 0.25, "triangle");

const Eye = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-5">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
    {!open && <path d="M4 4l16 16" />}
  </svg>
);

/**
 * Login del equipo. Al acertar, la campana del logo crece hasta ocupar media pantalla, suena y
 * se pone verde; mientras carga la pantalla nueva respira, y allá EnterReveal levanta la tapa y
 * abre un círculo que deja ver el painel. Al fallar, la campana dice que no
 * (se sacude), titila en rojo y el campo de la contraseña tiembla.
 */
export function LoginForm({ children, footer, team }: { children?: ReactNode; footer?: ReactNode; team?: { slug: string; name: string } | null }) {
  const t = useT();
  const [state, action, pending] = useActionState<LoginState, FormData>(safeAction(login), {});
  // equipo (garçom, cozinha, recepção): usuario + senha. Dueño y gerente: e-mail + contraseña
  const [mode, setMode] = useState<"email" | "team">(team ? "team" : "email");
  const [entering, setEntering] = useState(false);
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const form = useRef<HTMLFormElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const pass = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const router = useRouter();

  /** contraseña mal: la campana niega con la cabeza y titila en rojo; el campo tiembla */
  function fail() {
    pass.current?.focus();
    if (reduced()) return;
    tunk();
    mark.current?.querySelector<SVGGElement>(".lg-swing")?.animate(
      [{ transform: "rotate(0)" }, { transform: "rotate(-18deg)" }, { transform: "rotate(15deg)" }, { transform: "rotate(-10deg)" }, { transform: "rotate(6deg)" }, { transform: "rotate(0)" }],
      { duration: 620, easing: "cubic-bezier(.36,.07,.19,.97)" },
    );
    mark.current?.querySelectorAll<SVGElement>(".lg-fill").forEach((el) =>
      el.animate([{ fill: ORANGE }, { fill: RED, offset: 0.15 }, { fill: RED, offset: 0.6 }, { fill: ORANGE }], { duration: 900 }));
    pass.current?.parentElement?.animate(
      [{ transform: "none" }, { transform: "translateX(-10px)" }, { transform: "translateX(9px)" }, { transform: "translateX(-6px)" }, { transform: "translateX(3px)" }, { transform: "none" }],
      { duration: 460, easing: "cubic-bezier(.36,.07,.19,.97)" },
    );
  }

  /** contraseña bien: la campana vuela al centro, crece, suena y se pone verde */
  async function succeed(to: string) {
    router.prefetch(to);
    // guardar la contraseña: el navegador lo ofrece solo (campos username / current-password del formulario)
    if (reduced() || !stage.current || !mark.current) { go(to); return; }
    setEntering(true);

    const st = stage.current, wrap = st.querySelector<HTMLElement>(".lg-big-wrap")!, veil = st.querySelector<HTMLElement>(".lg-veil")!;
    const from = mark.current.getBoundingClientRect();
    st.style.visibility = "visible";
    const end = wrap.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (end.left + end.width / 2);
    const dy = from.top + from.height / 2 - (end.top + end.height / 2);
    const s = from.width / end.width;
    mark.current.style.visibility = "hidden";

    // 1) "rango" y la tarjeta se van; la campana vuela al centro en arco y crece
    word.current?.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-10px)" }], { duration: 220, fill: "forwards" });
    card.current?.animate([{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: "translateY(18px) scale(.97)", filter: "blur(4px)" }], { duration: 360, easing: "cubic-bezier(.4,0,1,1)", fill: "forwards" });
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, fill: "forwards" });
    await wrap.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
      { transform: `translate(${dx * 0.35}px, ${dy * 0.55 - 30}px) scale(${0.55 + s * 0.45}) rotate(-6deg)`, offset: 0.55 },
      { transform: "none" },
    ], { duration: 640, easing: "cubic-bezier(.3,.7,.25,1.08)", fill: "forwards" }).finished;

    // 2) suena: se balancea, salen ondas y se pone verde
    ding();
    const ring = wrap.querySelector<SVGGElement>(".lg-swing")!.animate(
      [{ transform: "rotate(0)" }, { transform: "rotate(-14deg)" }, { transform: "rotate(11deg)" }, { transform: "rotate(-7deg)" }, { transform: "rotate(4deg)" }, { transform: "rotate(0)" }],
      { duration: 820, easing: "ease-out" },
    );
    wrap.querySelectorAll<SVGPathElement>(".lg-w1, .lg-w2").forEach((w) =>
      w.animate([{ opacity: 0, transform: "scale(.85)" }, { opacity: 1, transform: "scale(1)", offset: 0.35 }, { opacity: 0, transform: "scale(1.18)" }],
        { duration: 820, delay: w.classList.contains("lg-w2") ? 140 : 0, easing: "ease-out", fill: "both" }));
    await sleep(240);
    wrap.querySelectorAll<SVGElement>(".lg-fill").forEach((el) => el.animate([{ fill: ORANGE }, { fill: GREEN }], { duration: 320, fill: "forwards" }));
    wrap.querySelector(".lg-waves")!.animate([{ stroke: ORANGE }, { stroke: GREEN }], { duration: 320, fill: "forwards" });
    await ring.finished;

    // 3) mientras carga la pantalla nueva, la campana respira; allá se levanta la tapa (EnterReveal)
    wrap.querySelector(".lg-swing")!.animate([{ transform: "scale(1)" }, { transform: "scale(1.035)" }, { transform: "scale(1)" }], { duration: 1100, iterations: Infinity, easing: "ease-in-out" });
    try { sessionStorage.setItem(ENTER_FLAG, "1"); } catch { /* sin storage */ }
    go(to);
  }

  /** entra al painel; si la navegación interna no arranca, recarga la página en ese destino */
  function go(to: string) {
    router.replace(to);
    setTimeout(() => { if (location.pathname.startsWith("/painel/login")) location.assign(to); }, 4000);
  }

  useEffect(() => {
    if (state.error) fail();
    if (state.to) succeed(state.to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const field = "w-full rounded-xl border border-black/10 bg-cream px-4 py-3 text-base font-normal text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15";
  return (
    <>
      <Link href="/" className="mb-8 flex items-center justify-center gap-2 font-display font-extrabold tracking-tight text-ink" style={{ fontSize: 31, lineHeight: 1 }} aria-label="Rango">
        <span ref={mark} className="inline-flex size-10"><Bell /></span>
        <span ref={word} style={{ letterSpacing: "-0.03em" }}>rango</span>
      </Link>

      <div ref={card} className="rounded-3xl bg-white p-7 shadow-[0_30px_80px_-30px_rgba(28,23,20,.35)] ring-1 ring-black/5">
        {children}
        <div className="mt-5 grid grid-cols-2 rounded-xl bg-cream p-1 text-sm font-semibold" role="tablist" aria-label={t("Como você entra")}>
          {([["email", "Dono / gerente"], ["team", "Equipe"]] as const).map(([m, label]) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
              className={`rounded-lg px-3 py-2 transition ${mode === m ? "bg-white text-ink shadow-sm" : "text-ink/55 hover:text-ink"}`}>{t(label)}</button>
          ))}
        </div>
        <form ref={form} action={action} className="mt-5 grid gap-4" onSubmit={unlockAudio}>
          <input type="hidden" name="mode" value={mode} />
          {mode === "email" ? (
            <label className="grid gap-1.5 text-sm font-semibold text-ink/70" htmlFor="email">
              {t("E-mail")}
              <input id="email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required defaultValue={state.email} className={field} />
            </label>
          ) : (<>
            {team && <input type="hidden" name="slug" value={team.slug} />}
            <label className="grid gap-1.5 text-sm font-semibold text-ink/70" htmlFor="username">
              {t("Usuário")}
              <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required defaultValue={state.email} className={field} />
            </label>
          </>)}
          <label className="grid gap-1.5 text-sm font-semibold text-ink/70" htmlFor="password">
            <span className="flex items-center justify-between">
              {t("Senha")}
              {mode === "email" && <Link href="/painel/recuperar" className="text-xs font-semibold text-brand-dark underline underline-offset-2">{t("Esqueci minha senha")}</Link>}
            </span>
            <span className="relative block">
              <input ref={pass} id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required
                className={`${field} pr-12 ${state.error ? "border-red-400" : ""}`} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? t("Ocultar senha") : t("Mostrar senha")} aria-pressed={show}
                className="absolute inset-y-0 right-1 my-auto grid size-10 place-items-center rounded-lg text-ink/50 transition hover:bg-black/5 hover:text-ink">
                <Eye open={!show} />
              </button>
            </span>
          </label>
          {mode === "team" && <p className="-mt-2 text-xs text-ink/55">{t("Esqueceu a senha? Peça uma nova para o dono ou gerente.")}</p>}
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink/75">
            <input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 accent-brand" />
            {t("Manter conectado neste aparelho")}
          </label>
          <p role="alert" className="min-h-5 text-sm font-semibold text-red-700">{state.error && t(state.error)}</p>
          <button disabled={pending || entering} className="rounded-xl bg-brand px-4 py-3.5 font-semibold text-white transition hover:bg-brand-dark active:scale-[.98] disabled:opacity-70">
            {pending ? t("Entrando…") : entering ? t("Bem-vindo!") : t("Entrar")}
          </button>
        </form>
      </div>
      {footer}

      {/* escenario de la animación de entrada */}
      <div ref={stage} aria-hidden className="lg-stage" style={{ visibility: "hidden" }}>
        <div className="lg-veil" />
        <div className="lg-big-wrap"><Bell big /></div>
      </div>
    </>
  );
}
