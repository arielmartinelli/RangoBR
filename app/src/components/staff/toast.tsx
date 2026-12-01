"use client";

import { useCallback, useEffect, useState } from "react";

/** aviso corto abajo de la pantalla, uno a la vez */
export function useStaffToast() {
  const [msg, setMsg] = useState<{ text: string; key: number } | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2800);
    return () => clearTimeout(t);
  }, [msg]);
  const show = useCallback((text: string) => setMsg({ text, key: Date.now() }), []);
  const node = msg ? <div key={msg.key} className="rg-toast" role="status">{msg.text}</div> : null;
  return { show, node };
}
