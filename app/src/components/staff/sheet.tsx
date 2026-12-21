"use client";

import { useEffect, useRef, type ReactNode } from "react";

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Ventana del equipo: al abrir lleva el foco adentro, el Tab no se escapa a la pantalla de atrás,
 * Escape cierra y al cerrar el foco vuelve al botón que la abrió.
 */
export function Sheet({ label, onClose, className = "", children }: { label: string; onClose: () => void; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      // hay una ventanita de confirmación encima: las teclas son de ella
      if (document.querySelector(".dlg-wrap:not(.out)")) return;
      if (e.key === "Escape") { close.current(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const list = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent);
      if (!list.length) return;
      const first = list[0], last = list[list.length - 1], at = document.activeElement;
      if (!box.current.contains(at)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (at === first || at === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
    };
    addEventListener("keydown", onKey);
    return () => { removeEventListener("keydown", onKey); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);

  return (
    <div className="rg-sheet-wrap" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={`rg-sheet ${className}`} role="dialog" aria-modal aria-label={label} tabIndex={-1}>{children}</div>
    </div>
  );
}
