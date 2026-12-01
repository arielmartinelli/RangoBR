import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { ThemeId } from "./db/types";

/**
 * next/og solo genera PNG, y con fotos pesa ~800 KB: WhatsApp no muestra la vista previa
 * si la imagen es muy pesada. Se pasa a JPEG (~100 KB).
 */
export async function toJpeg(png: Response): Promise<Response> {
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}

/**
 * Imagen para compartir por WhatsApp (y redes): 1200×630.
 * Se dibuja con next/og (Satori): solo flexbox, y las fotos tienen que ser JPG o PNG.
 */
export const OG_SIZE = { width: 1200, height: 630 };

const font = (f: string) => readFile(join(process.cwd(), "assets/fonts", f));
export async function ogFonts() {
  const [display, body] = await Promise.all([font("bricolage-800.ttf"), font("dmsans-500.ttf")]);
  return [
    { name: "Display", data: display, weight: 800 as const, style: "normal" as const },
    { name: "Body", data: body, weight: 500 as const, style: "normal" as const },
  ];
}

/** colores de la tarjeta según el tema del restaurante */
export const OG_THEME: Record<ThemeId, { bg: string; ink: string; soft: string; accent: string; chipInk: string }> = {
  boteco: { bg: "#1D4E89", ink: "#FFFFFF", soft: "#C9D8EC", accent: "#E2A72E", chipInk: "#1D4E89" },
  tropical: { bg: "#0E8A4F", ink: "#FFFFFF", soft: "#D3F2DF", accent: "#FFB627", chipInk: "#1F1A17" },
  gala: { bg: "#1A1714", ink: "#F3EDE2", soft: "#B9AC96", accent: "#C9A96E", chipInk: "#1A1714" },
  madrugada: { bg: "#121110", ink: "#FFC872", soft: "#B7A890", accent: "#E8A33D", chipInk: "#1A120A" },
};

/**
 * Foto como data URL. Las rutas /demo/*.webp usan su copia .jpg (Satori no lee WebP).
 * Las fotos subidas (Supabase) se usan por URL si son JPG/PNG.
 */
export async function ogPhoto(url: string | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    if (url.startsWith("/")) {
      const local = url.replace(/\.webp$/, ".jpg");
      if (!/\.(jpe?g|png)$/i.test(local)) return null;
      const buf = await readFile(join(process.cwd(), "public", local));
      return `data:image/${/\.png$/i.test(local) ? "png" : "jpeg"};base64,${buf.toString("base64")}`;
    }
    if (/\.(jpe?g|png)(\?|$)/i.test(url)) {
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return null;
      const type = res.headers.get("content-type") ?? "image/jpeg";
      if (!/image\/(jpeg|png)/.test(type)) return null;
      return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
    }
  } catch {
    // sin foto, la tarjeta igual sale
  }
  return null;
}
