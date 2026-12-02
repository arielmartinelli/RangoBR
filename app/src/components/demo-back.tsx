"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};
/** dentro del celular de la landing (iframe) no hace falta volver */
const inFrame = () => { try { return window.self !== window.top; } catch { return true; } };

/**
 * Solo en el restaurante de demostración: un botón chico para volver a la landing de Rango.
 * Se ve en la portada del local (no tapa el cardápio, la hoja del pedido ni la conta).
 */
export function DemoBack({ lang }: { lang: "pt" | "es" }) {
  const hidden = useSyncExternalStore(noop, inFrame, () => true);
  if (hidden) return null;
  return (
    // <a> y no <Link>: carga completa, así los estilos del tema del local no se quedan en la landing
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a href="/" className="demo-back">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 5-7 7 7 7" /></svg>
      {lang === "es" ? "Volver a Rango" : "Voltar para o Rango"}
      <small>demo</small>
    </a>
  );
}
