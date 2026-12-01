import { ImageResponse } from "next/og";
import { db } from "@/lib/db";
import { OG_SIZE, OG_THEME, ogFonts, ogPhoto, toJpeg } from "@/lib/og";

export const alt = "Cardápio digital no Rango";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

/** tarjeta de WhatsApp del restaurante: colores del tema, nombre, frase y la foto de un plato */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = await db.getRestaurantBySlug(slug);
  const fonts = await ogFonts();

  const theme = OG_THEME[r?.theme ?? "boteco"];
  const name = r?.name ?? "Rango";
  const menu = r ? await db.getPublicMenu(r.id) : { products: [] };
  // la foto: el primer plato con etiqueta (ej. "Mais pedido") o, si no, el primero con foto
  const pick = menu.products.find((p) => p.tag && p.photo_url) ?? menu.products.find((p) => p.photo_url);
  const photo = await ogPhoto(pick?.photo_url);
  const features = ["Cardápio", r?.review_url && "Avaliar no Google", r?.wifi_ssid && "Wi-Fi"].filter(Boolean) as string[];

  return toJpeg(new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: theme.bg, fontFamily: "Body" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: photo ? 700 : 1200, padding: "64px 64px 56px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 84, height: 84, borderRadius: 22, background: theme.accent, color: theme.chipInk, fontFamily: "Display", fontSize: 36 }}>
              {(r?.initials || name.slice(0, 2)).toUpperCase()}
            </div>
            <div style={{ display: "flex", fontSize: 26, color: theme.soft, letterSpacing: 3, textTransform: "uppercase" }}>Cardápio digital</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", fontFamily: "Display", fontSize: name.length > 22 ? 64 : 82, lineHeight: 1, color: theme.ink, letterSpacing: -1 }}>{name}</div>
            {r?.tagline ? <div style={{ display: "flex", fontSize: 32, lineHeight: 1.3, color: theme.soft }}>{r.tagline}</div> : null}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", gap: 12 }}>
              {features.map((f) => (
                <div key={f} style={{ display: "flex", padding: "10px 20px", borderRadius: 999, background: theme.accent, color: theme.chipInk, fontSize: 24 }}>{f}</div>
              ))}
            </div>
            <div style={{ display: "flex", fontSize: 22, color: theme.soft }}>Escaneie o QR na mesa · feito com Rango</div>
          </div>
        </div>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" width={500} height={630} style={{ width: 500, height: 630, objectFit: "cover" }} />
        ) : null}
      </div>
    ),
    { ...size, fonts },
  ));
}
