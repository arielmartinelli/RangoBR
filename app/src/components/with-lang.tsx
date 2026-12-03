import type { ReactNode } from "react";
import { getLang } from "@/lib/i18n/server";
import { LangProvider } from "./lang";

/** layout del panel y de las apps del equipo: pasa el idioma elegido a los componentes del navegador */
export async function WithLang({ children }: { children: ReactNode }) {
  return <LangProvider lang={await getLang()}>{children}</LangProvider>;
}
