"use client";

import { useEffect, useState } from "react";
import { MODE_KEY, type ModePref } from "@/lib/mode";
import { useT } from "@/components/lang";
import "./lang.css";

declare global { interface Window { __rangoMode?: () => void } }

/** cambia el modo en todo Rango (en este aparato) sin recargar */
export function setMode(p: ModePref) {
  try { if (p === "auto") localStorage.removeItem(MODE_KEY); else localStorage.setItem(MODE_KEY, p); } catch { /* sin almacenamiento */ }
  window.__rangoMode?.();
  window.dispatchEvent(new Event("rango-mode"));
}

function readPref(): ModePref {
  const p = typeof document !== "undefined" ? document.documentElement.getAttribute("data-mode-pref") : null;
  return p === "light" || p === "dark" ? p : "auto";
}

const SUN = <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" /></svg>;
const MOON = <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5a8.5 8.5 0 1 0 10.8 10.8z" /></svg>;
const AUTO = <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" /></svg>;

/** tres botones Claro / Escuro / Auto, con el mismo estilo que el selector de idioma; `compact` muestra solo los íconos */
export function ModePicker({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const t = useT();
  const [pref, setPref] = useState<ModePref>("auto");
  useEffect(() => {
    const sync = () => setPref(readPref());
    sync();
    addEventListener("rango-mode", sync);
    return () => removeEventListener("rango-mode", sync);
  }, []);
  const opts: [ModePref, React.ReactNode, string][] = [["light", SUN, t("Claro")], ["dark", MOON, t("Escuro")], ["auto", AUTO, t("Automático")]];
  return (
    <div className={`lang-pick mode-pick ${className}`} role="group" aria-label={t("Aparência da tela")}>
      {opts.map(([p, icon, name]) => (
        <button key={p} type="button" aria-pressed={pref === p} onClick={() => setMode(p)} title={p === "auto" ? t("Igual ao celular ou computador") : name}>
          {icon}{compact ? null : <span>{p === "auto" ? t("Auto") : name}</span>}
        </button>
      ))}
    </div>
  );
}
