"use client";

import { useEffect, useRef } from "react";
import type { Category, Plan, Product, Restaurant, ThemeId } from "@/lib/db/types";
import type { GuestLang } from "@/lib/guest-lang";
import { engineJs, themeJs } from "@/lib/themes";

export type PublicRestaurant = Pick<Restaurant, "slug" | "name" | "initials" | "tagline" | "review_url" | "instagram" | "wifi_ssid" | "wifi_password" | "logo_url">;
export type PublicMenu = {
  restaurant: PublicRestaurant;
  categories: Pick<Category, "id" | "name">[];
  products: Pick<Product, "id" | "category_id" | "name" | "description" | "price_cents" | "photo_url" | "tag" | "options" | "allergens">[];
  plan: Plan;
  /** Rango Garçom: % de serviço que se mostra na conta */
  service_fee_pct?: number;
};

type RangoGlobal = { start?: (cfg: Record<string, unknown>) => void };
declare global {
  interface Window { Rango?: RangoGlobal; RangoTheme?: Record<string, unknown> }
}

const loaded = new Map<string, Promise<void>>();
function loadScript(src: string) {
  if (!loaded.has(src)) {
    loaded.set(src, new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("No se pudo cargar " + src));
      document.body.appendChild(s);
    }));
  }
  return loaded.get(src)!;
}

/**
 * Monta el tema (motor en JS puro + animaciones del tema) con los datos del restaurante.
 * `preview` lo usa el painel para la vista previa (no registra métricas).
 * `orderApi` (QR de mesa del plan Garçom) activa pedir, chamar garçom y pedir a conta.
 */
export function ThemeMount({ theme, data, table, preview = false, orderApi, lang = "pt" }: { theme: ThemeId; data: PublicMenu; table?: string; preview?: boolean; orderApi?: string; lang?: GuestLang }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    // se monta una sola vez por elemento (en desarrollo React corre los efectos dos veces)
    if (!el || el.dataset.started) return;
    el.dataset.started = "1";
    (async () => {
      await loadScript(engineJs());
      await loadScript(themeJs(theme));
      if (!el.isConnected || !window.Rango?.start) return;
      window.Rango.start({
        ...(window.RangoTheme ?? {}),
        mount: el,
        data,
        table: table ?? "",
        trackUrl: preview ? "" : "/api/track",
        staffUrl: "/painel",
        lang,
        orderApi: preview ? "" : (orderApi ?? ""),
      });
    })().catch((e) => console.error(e));
  }, [theme, data, table, preview, orderApi, lang]);

  return <div ref={ref} className="rango-mount" />;
}
