"use client";

import { useLayoutEffect, useRef } from "react";
import "./enter-reveal.css";

export const ORANGE = "#E8572A", GREEN = "#2F9E5B", RED = "#D0433A", INK = "#1C1714", CREAM = "#FBF6EE";
/** la pantalla de login lo marca justo antes de navegar: la pantalla de destino termina la animación */
export const ENTER_FLAG = "rango_enter";

/** la campana del logo, con sus partes separadas para animarlas */
export function Bell({ big = false, color = ORANGE }: { big?: boolean; color?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={big ? "lg-bell-big" : "lg-bell"} aria-hidden overflow="visible">
      {big && (
        <g className="lg-waves" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round">
          <path className="lg-w1" d="M24 36 Q10 58 24 80" /><path className="lg-w2" d="M10 26 Q-10 58 10 90" />
          <path className="lg-w1" d="M96 36 Q110 58 96 80" /><path className="lg-w2" d="M110 26 Q130 58 110 90" />
        </g>
      )}
      <g className="lg-swing">
        <g className="lg-lid">
          <circle className="lg-fill" cx="60" cy="27" r="8" fill={color} />
          <path className="lg-fill" d="M12 90a48 48 0 0 1 96 0z" fill={color} />
          <path d="M26.2 77.7A36 36 0 0 1 44.8 57.4" stroke={CREAM} strokeWidth="7" fill="none" strokeLinecap="round" />
        </g>
        <rect className="lg-plate" x="4" y="94" width="112" height="12" rx="6" fill={INK} />
      </g>
    </svg>
  );
}

/**
 * Segunda mitad de la entrada: arranca en el mismo cuadro en que terminó el login (fondo crema y
 * la campana verde en el centro). Se levanta la tapa, como al servir el plato, y desde la campana
 * se abre un círculo que deja ver la pantalla nueva.
 */
export function EnterReveal() {
  const root = useRef<HTMLDivElement>(null);
  // antes de pintar, así la pantalla nueva no se asoma un cuadro antes de la animación
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    let flagged = false;
    try { flagged = sessionStorage.getItem(ENTER_FLAG) === "1"; sessionStorage.removeItem(ENTER_FLAG); } catch { /* sin storage */ }
    if (!flagged || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.style.display = "block";
    const lid = el.querySelector(".lg-lid")!, plate = el.querySelector(".lg-plate")!, hole = el.querySelector<HTMLElement>(".er-hole")!;
    lid.animate(
      [{ transform: "none" }, { transform: "translateY(-12px) rotate(-5deg)", offset: 0.25 }, { transform: "translateY(-70vh) rotate(-20deg)" }],
      { duration: 760, easing: "cubic-bezier(.5,0,.75,.2)", fill: "forwards" },
    );
    plate.animate([{ transform: "scaleX(1)", opacity: 1 }, { transform: "scaleX(1.5)", opacity: 0 }], { duration: 420, delay: 140, easing: "ease-in", fill: "forwards" });
    const open = hole.animate([{ width: "0px", height: "0px" }, { width: "260vmax", height: "260vmax" }], { duration: 820, delay: 180, easing: "cubic-bezier(.65,0,.25,1)", fill: "forwards" });
    open.finished.then(() => { el.style.display = "none"; }, () => {});
    return () => { el.style.display = "none"; };
  }, []);

  return (
    <div ref={root} className="er-stage" aria-hidden style={{ display: "none" }}>
      <div className="er-hole" />
      <div className="er-center"><div className="lg-big-wrap"><Bell big color={GREEN} /></div></div>
    </div>
  );
}
