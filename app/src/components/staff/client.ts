"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useRef, useState } from "react";

/** datos para escuchar cambios al instante (Supabase Realtime). null en modo demo: solo se consulta cada pocos segundos. */
export type Realtime = { url: string; key: string; restaurantId: string } | null;

export const fmt = (c: number) => "R$ " + (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const parseMoney = (v: string) => Math.round(Number(v.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) * 100) || 0;

/** "agora", "3 min", "1 h 05" */
export function since(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "";
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  // "ahora" en español (los tiempos se calculan en el navegador, después de cargar)
  if (m < 1) return typeof document !== "undefined" && /(^|; )rango_lang=es/.test(document.cookie) ? "ahora" : "agora";
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}
export const minutes = (iso: string, now = Date.now()) => (now - new Date(iso).getTime()) / 60000;

/** el reloj que hace avanzar los "há 3 min" */
export function useNow(ms = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/** acción del equipo; devuelve el resultado o lanza el mensaje de error para mostrar */
export async function act<T = unknown>(op: string, data: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch("/api/staff/action", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op, ...data }) })
    .catch(() => { throw new Error("Sem conexão. Tente de novo."); });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) { location.href = "/painel/login"; throw new Error("Sessão expirada"); }
  if (!res.ok) throw new Error(body.error || "Sem conexão. Tente de novo.");
  return body.result as T;
}

/**
 * Datos en vivo de una pantalla. Consulta cada `every` ms (pausado con la pestaña oculta)
 * y, si hay Realtime, recarga al toque cuando cambia un pedido, un chamado o una mesa.
 */
export function useLive<T>(params: Record<string, string | null | undefined> | null, every = 4000, rt: Realtime = null) {
  const query = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString() : "";
  // los datos quedan atados a su consulta: al cambiar de estación o de mesa no se muestran los de la anterior
  const [state, setState] = useState<{ q: string; data: T | null; error: string }>({ q: "", data: null, error: "" });
  const data = state.q === query ? state.data : null;
  const error = state.q === query ? state.error : "";
  const seq = useRef(0);

  const reload = useCallback(async () => {
    if (!query) return;
    const my = ++seq.current;
    try {
      const res = await fetch(`/api/staff/live?${query}`, { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) { location.href = "/painel/login"; return; }
      if (my !== seq.current) return; // llegó una respuesta más nueva
      if (!res.ok) { setState((s) => ({ q: query, data: s.q === query ? s.data : null, error: body.error || "Erro ao carregar" })); return; }
      setState({ q: query, data: body as T, error: "" });
    } catch {
      if (my === seq.current) setState((s) => ({ q: query, data: s.q === query ? s.data : null, error: "Sem conexão. Tentando de novo…" }));
    }
  }, [query]);

  useEffect(() => {
    const first = setTimeout(reload, 0);
    const t = setInterval(() => { if (!document.hidden) reload(); }, every);
    const onVis = () => { if (!document.hidden) reload(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearTimeout(first); clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [reload, every]);

  // Realtime: un canal por restaurante; los cambios llegan filtrados por RLS (solo miembros)
  useEffect(() => {
    if (!rt || !query) return;
    const sb = createBrowserClient(rt.url, rt.key);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bump = () => { clearTimeout(timer); timer = setTimeout(reload, 250); };
    const ch = sb.channel(`rango-${rt.restaurantId}-${Math.random().toString(36).slice(2)}`);
    for (const table of ["order_items", "service_calls", "table_sessions"]) {
      ch.on("postgres_changes", { event: "*", schema: "public", table, filter: `restaurant_id=eq.${rt.restaurantId}` }, bump);
    }
    ch.subscribe();
    return () => { clearTimeout(timer); sb.removeChannel(ch); };
  }, [rt, query, reload]);

  return { data, error, reload };
}

/** mantiene la pantalla encendida mientras esta vista está abierta (cocina: tablet o TV en la pared) */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null, off = false;
    const ask = async () => {
      if (off || document.hidden || !("wakeLock" in navigator)) return;
      try { lock = await navigator.wakeLock.request("screen"); if (off) lock.release(); } catch { /* batería baja o sin permiso */ }
    };
    ask();
    // el navegador lo suelta al cambiar de pestaña: se vuelve a pedir al volver
    document.addEventListener("visibilitychange", ask);
    return () => { off = true; document.removeEventListener("visibilitychange", ask); lock?.release().catch(() => {}); };
  }, []);
}

/** preferencia de este aparato (sonido, impresión): queda guardada al recargar */
export function useDeviceFlag(key: string): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  const set = (v: boolean) => { setOn(v); try { localStorage.setItem(key, v ? "1" : "0"); } catch { /* sin almacenamiento */ } };
  return [on, set];
}

/** sonido corto (cocina y garçom). Los navegadores lo permiten recién después de un toque del usuario. */
let ctx: AudioContext | null = null;
export function unlockSound() {
  try { ctx ??= new AudioContext(); if (ctx.state === "suspended") ctx.resume(); } catch { /* sin audio */ }
}
export const soundReady = () => ctx?.state === "running";
export function beep(kind: "new" | "call" | "ready" = "new") {
  try {
    if (!ctx || ctx.state !== "running") return;
    const notes = kind === "call" ? [880, 660, 880] : kind === "ready" ? [660, 990] : [740, 990];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain();
      const t = ctx!.currentTime + i * 0.16;
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(ctx!.destination);
      o.start(t); o.stop(t + 0.16);
    });
  } catch { /* sin audio */ }
}
export function vibrate(p: number | number[]) {
  try { navigator.vibrate?.(p); } catch { /* sin vibración */ }
}
