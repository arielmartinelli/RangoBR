"use client";

import { unstable_rethrow } from "next/navigation";

export const OFFLINE_MSG = "Sem conexão. Nada foi alterado, tente de novo.";

/**
 * Formularios con useActionState: si se corta internet, la acción falla antes de llegar al servidor
 * y React muestra la pantalla de error. Con esto vuelve un aviso en el formulario, con lo escrito intacto.
 */
export function safeAction<S extends { error?: string }>(action: (prev: S, f: FormData) => Promise<S>) {
  return async (prev: S, f: FormData): Promise<S> => {
    try {
      return await action(prev, f);
    } catch (e) {
      unstable_rethrow(e); // redirecciones de Next: siguen su camino
      console.error(e);
      const values = Object.fromEntries([...f.entries()].filter(([, v]) => typeof v === "string"));
      return { ...prev, ok: false, error: OFFLINE_MSG, at: Date.now(), values };
    }
  };
}
