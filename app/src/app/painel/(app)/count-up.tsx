"use client";

import { useEffect, useRef } from "react";

/** número que sube desde 0 al entrar (respeta "reducir movimiento") */
export function CountUp({ value, prefix = "" }: { value: number; prefix?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = prefix + value; return; }
    let raf = 0;
    const t0 = performance.now() + 120;
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - t0) / 900));
      el.textContent = prefix + Math.round(value * (1 - Math.pow(1 - p, 4))).toLocaleString("pt-BR");
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, prefix]);
  return <b ref={ref}>{prefix}{value.toLocaleString("pt-BR")}</b>;
}
