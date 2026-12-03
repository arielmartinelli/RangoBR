"use client";

import { useT } from "@/components/lang";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { firstVisible, visible } from "./side-state";
import "./tour.css";

/**
 * Tutorial guiado: oscurece la pantalla, ilumina una parte (por selector) y explica qué hace.
 * Arranca solo la primera vez (por usuario y por pantalla) y se vuelve a abrir con "Como funciona".
 * Los pasos cuyo elemento no existe (por rol o por plan) se saltean solos.
 */
export type TourStep = { target?: string; title: string; body: string };

const seenKey = (scope: string, user: string) => `rango-tour:${scope}:${user}`;

export function Tour({ steps, scope, user, open, onClose, prepare }: {
  steps: TourStep[];
  scope: string;
  user: string;
  /** abierto desde afuera (botón "Como funciona") */
  open: boolean;
  onClose: () => void;
  /** antes de empezar (ej. abrir el menú lateral en el celular) */
  prepare?: () => void;
}) {
  const t = useT();
  const [list, setList] = useState<TourStep[] | null>(null);
  const [i, setI] = useState(0);
  const spot = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);

  const start = useCallback(() => {
    prepare?.();
    // espera a que el menú lateral termine de abrirse antes de medir
    setTimeout(() => {
      setList(steps.filter((s) => !s.target || visible(s.target)));
      setI(0);
    }, 460);
  }, [steps, prepare]);

  const finish = useCallback(() => {
    setList(null);
    try { localStorage.setItem(seenKey(scope, user), "1"); } catch { /* sin almacenamiento */ }
    onClose();
  }, [scope, user, onClose]);

  // primera vez de esta persona en esta pantalla: arranca solo
  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(seenKey(scope, user)) === "1"; } catch { /* sin almacenamiento */ }
    if (seen) return;
    const t = setTimeout(start, 700);
    return () => clearTimeout(t);
  }, [scope, user, start]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(start, 0);
    return () => clearTimeout(t);
  }, [open, start]);

  const step = list?.[i];

  // ilumina el elemento y pone la tarjeta al lado (o abajo/arriba; sin elemento, al centro)
  useLayoutEffect(() => {
    if (!step) return;
    const place = () => {
      const s = spot.current, c = card.current;
      if (!s || !c) return;
      const el = step.target ? firstVisible(step.target) : null;
      const r0 = el?.getBoundingClientRect();
      const r = r0 && r0.width && r0.height ? { top: r0.top - 6, left: r0.left - 6, width: r0.width + 12, height: r0.height + 12 } : null;
      s.classList.toggle("none", !r);
      Object.assign(s.style, r ? { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px` } : { top: "50%", left: "50%", width: "0px", height: "0px" });
      const cw = c.offsetWidth, ch = c.offsetHeight, vw = innerWidth, vh = innerHeight, m = 14;
      let top: number, left: number;
      if (!r) { top = (vh - ch) / 2; left = (vw - cw) / 2; }
      else if (vw >= 640 && r.left + r.width + m + cw < vw - m) { left = r.left + r.width + m; top = Math.min(Math.max(m, r.top + r.height / 2 - ch / 2), vh - ch - m); }
      else {
        left = vw < 640 ? (vw - cw) / 2 : Math.min(Math.max(m, r.left), vw - cw - m);
        top = r.top + r.height + m + ch < vh ? r.top + r.height + m : Math.max(m, r.top - ch - m);
      }
      // nunca fuera de la pantalla
      top = Math.min(Math.max(m, top), Math.max(m, vh - ch - m));
      left = Math.min(Math.max(m, left), Math.max(m, vw - cw - m));
      Object.assign(c.style, { top: `${top}px`, left: `${left}px`, visibility: "visible" });
    };
    const el = step.target ? firstVisible(step.target) : null;
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    place();
    // otra vez cuando termina el scroll suave (y el menú del celular)
    const t = setTimeout(place, 340), t2 = setTimeout(place, 760);
    addEventListener("resize", place);
    return () => { clearTimeout(t); clearTimeout(t2); removeEventListener("resize", place); };
  }, [step]);

  // teclado: Esc cierra, flechas avanzan y vuelven
  useEffect(() => {
    if (!list) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, list.length - 1));
      else if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [list, finish]);

  if (!list || !step) return null;
  const last = i === list.length - 1;
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={t("Como funciona")}>
      <div ref={spot} className="tour-spot none" onClick={finish} />
      <div ref={card} className="tour-card" style={{ visibility: "hidden" }} key={i}>
        <div className="tour-top">
          <span className="tour-count">{t("{i} de {n}", { i: i + 1, n: list.length })}</span>
          <button className="tour-skip" onClick={finish}>{t("Pular")}</button>
        </div>
        <h3>{t(step.title)}</h3>
        <p>{t(step.body)}</p>
        <div className="tour-foot">
          <span className="tour-dots" aria-hidden>{list.map((_, k) => <i key={k} className={k === i ? "on" : k < i ? "done" : ""} />)}</span>
          {i > 0 && <button className="tour-btn ghost" onClick={() => setI(i - 1)}>{t("Voltar")}</button>}
          <button className="tour-btn" onClick={() => (last ? finish() : setI(i + 1))} autoFocus>{last ? t("Entendi!") : t("Próximo")}</button>
        </div>
      </div>
    </div>
  );
}
