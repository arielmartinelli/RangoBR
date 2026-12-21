"use client";

import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { LANG_COOKIE, makeT, type Lang, type T } from "@/lib/i18n/lang";
import "./lang.css";

const Ctx = createContext<Lang>("pt");

/** lo pone cada layout del panel / apps con el idioma leído en el servidor */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  // para lectores de pantalla y el traductor del navegador
  useEffect(() => { document.documentElement.lang = lang === "es" ? "es" : "pt-BR"; }, [lang]);
  return <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);

export function useT(): T {
  const lang = useContext(Ctx);
  return useMemo(() => makeT(lang), [lang]);
}

/** cambia el idioma de todo (panel, equipo y landing) y recarga para traducir también lo del servidor */
export function setLang(l: Lang) {
  document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

/** dos botones Português / Español; `compact` muestra solo PT / ES */
export function LangPicker({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const lang = useLang();
  const opts: [Lang, string, string][] = [["pt", "🇧🇷", "Português"], ["es", "🇦🇷", "Español"]];
  return (
    <div className={`lang-pick ${className}`} role="group" aria-label="Idioma">
      {opts.map(([l, flag, name]) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => l !== lang && setLang(l)} title={name}>
          <span aria-hidden>{flag}</span>{compact ? l.toUpperCase() : name}
        </button>
      ))}
    </div>
  );
}
