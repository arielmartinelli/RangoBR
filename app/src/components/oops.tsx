"use client";

import { useEffect, useState } from "react";

const TXT = {
  pt: { guest: ["Voltamos já", "Estamos com uma falha rápida de conexão. Tente de novo em um minuto ou peça o cardápio ao garçom."], staff: ["Algo falhou", "Pode ser a internet ou o nosso servidor. O que já foi salvo continua salvo."], again: "Tentar de novo" },
  es: { guest: ["Ya volvemos", "Tenemos una falla breve de conexión. Probá de nuevo en un minuto o pedile el menú al mozo."], staff: ["Algo falló", "Puede ser internet o nuestro servidor. Lo que ya se guardó sigue guardado."], again: "Probar de nuevo" },
};

/** pantalla de error con la cara de Rango; se reintenta sola al volver internet */
export function Oops({ error, retry, guest = false }: { error: unknown; retry: () => void; guest?: boolean }) {
  const [es] = useState(() => typeof document !== "undefined" && /(?:^|;\s*)rango_lang=es/.test(document.cookie));
  const x = TXT[es ? "es" : "pt"], [title, body] = guest ? x.guest : x.staff;
  useEffect(() => { console.error(error); }, [error]);
  useEffect(() => { addEventListener("online", retry); return () => removeEventListener("online", retry); }, [retry]);
  // estilos en línea: global-error se muestra sin las hojas de estilo de la app
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, textAlign: "center", background: "#FBF6EE", color: "#1C1714", fontFamily: "var(--font-body, system-ui), system-ui, sans-serif" }}>
      <div style={{ maxWidth: 380 }}>
        <svg width="72" height="72" viewBox="0 0 120 120" aria-hidden style={{ margin: "0 auto" }}>
          <circle cx="60" cy="27" r="8" fill="#E8572A" /><path d="M12 90a48 48 0 0 1 96 0z" fill="#E8572A" /><rect x="4" y="94" width="112" height="12" rx="6" fill="#1C1714" />
        </svg>
        <h1 style={{ margin: "14px 0 0", fontSize: 26, fontWeight: 800, fontFamily: "var(--font-display, system-ui), system-ui, sans-serif" }}>{title}</h1>
        <p style={{ margin: "10px 0 0", lineHeight: 1.55, color: "#5E554C" }}>{body}</p>
        <button onClick={retry} style={{ marginTop: 22, minHeight: 48, padding: "0 24px", border: 0, borderRadius: 99, background: "#C2461C", color: "#fff", font: "inherit", fontWeight: 700, cursor: "pointer" }}>{x.again}</button>
      </div>
    </main>
  );
}
