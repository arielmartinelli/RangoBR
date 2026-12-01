import { cookies, headers } from "next/headers";
import type { Lang } from "./i18n";
import { Landing } from "./landing";
import "./landing.css";

/** idioma: el que la persona eligió (cookie) o, si no, el del navegador; portugués por defecto */
async function pickLang(): Promise<Lang> {
  const saved = (await cookies()).get("rango_lang")?.value;
  if (saved === "pt" || saved === "es") return saved;
  const accept = (await headers()).get("accept-language") ?? "";
  return /^es\b|,\s*es\b/i.test(accept) && !/^pt/i.test(accept) ? "es" : "pt";
}

export default async function Home() {
  return <Landing initialLang={await pickLang()} />;
}
