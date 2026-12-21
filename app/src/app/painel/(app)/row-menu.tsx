"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon, type IconName } from "./icons";

export type RowAction = { icon: IconName; text: string; on: () => void; off?: boolean; danger?: boolean };
/** botón "⋯" con las acciones de una fila: borrar ya no queda pegado a editar */
export function RowMenu({ label, actions, busy = false }: { label: string; actions: RowAction[]; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    // sin lugar abajo (o tapado por la barra del celular) se abre hacia arriba
    const list = box.current?.querySelector<HTMLElement>(".pn-menu-list");
    if (list && list.getBoundingClientRect().bottom > innerHeight - (innerWidth < 960 ? 84 : 8)) list.classList.add("up");
    box.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [open]);
  const onKey = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape" || e.key === "Tab") { setOpen(false); box.current?.querySelector("button")?.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const list = [...box.current!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')];
    list[(list.indexOf(document.activeElement as HTMLButtonElement) + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
  };
  return (
    <div className="pn-menu" ref={box} onKeyDown={onKey}>
      <button type="button" className="pn-icon-btn" disabled={busy} aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="dots" /></button>
      {open && (
        <div className="pn-menu-list" role="menu">
          {actions.map((a) => <button key={a.text} type="button" role="menuitem" className={a.danger ? "danger" : ""} disabled={a.off} onClick={() => { setOpen(false); a.on(); }}><Icon name={a.icon} />{a.text}</button>)}
        </div>
      )}
    </div>
  );
}
