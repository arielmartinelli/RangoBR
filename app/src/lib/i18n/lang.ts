import { ES } from "./es";

/**
 * Idioma del panel y de las apps del equipo. La clave de cada texto es la frase en portugués:
 * t("Salvar") en español busca ES["Salvar"]; si falta, queda en portugués (nunca se rompe).
 * Variables con llaves: t("Mesa {n}", { n: 4 }).
 */
export type Lang = "pt" | "es";
export const LANG_COOKIE = "rango_lang";
export type Vars = Record<string, string | number>;
export type T = (s: string, vars?: Vars) => string;

export function translate(lang: Lang, s: string, vars?: Vars): string {
  const out = lang === "es" ? (ES[s] ?? s) : s;
  return vars ? out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : out;
}

export const makeT = (lang: Lang): T => (s, vars) => translate(lang, s, vars);

/** cookie guardada (la misma de la landing) o, si no hay, el idioma del navegador */
export function pickLang(cookie: string | undefined, acceptLanguage: string | null): Lang {
  if (cookie === "pt" || cookie === "es") return cookie;
  const accept = acceptLanguage ?? "";
  return /^es\b|,\s*es\b/i.test(accept) && !/^pt/i.test(accept) ? "es" : "pt";
}
