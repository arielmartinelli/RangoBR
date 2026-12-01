import { ImageResponse } from "next/og";
import { OG_SIZE, ogFonts, ogPhoto, toJpeg } from "@/lib/og";
import { SITE_URL } from "@/lib/site";

const LOGO = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="27" r="8" fill="#E8572A"/><path d="M12 90a48 48 0 0 1 96 0z" fill="#E8572A"/><path d="M26.2 77.7A36 36 0 0 1 44.8 57.4" stroke="#FBF6EE" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="4" y="94" width="112" height="12" rx="6" fill="#1C1714"/></svg>',
);

export const alt = "Rango: o QR do seu restaurante, com a cara dele";
export const size = OG_SIZE;
export const contentType = "image/jpeg";

/** tarjeta de WhatsApp de la landing de Rango */
export default async function Image() {
  const [fonts, a, b, c] = await Promise.all([
    ogFonts(),
    ogPhoto("/demo/pizza.jpg"),
    ogPhoto("/demo/rabas.jpg"),
    ogPhoto("/demo/aperol.jpg"),
  ]);
  const photos = [a, b, c].filter(Boolean) as string[];

  return toJpeg(new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#FBF6EE", fontFamily: "Body" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 690, padding: "60px 56px 54px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: "Display", fontSize: 44, color: "#1C1714" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={LOGO} alt="" width={64} height={64} />
            rango
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "flex", fontFamily: "Display", fontSize: 70, lineHeight: 0.98, color: "#1C1714", letterSpacing: -2 }}>O QR do seu restaurante, com a cara dele.</div>
            <div style={{ display: "flex", fontSize: 28, lineHeight: 1.35, color: "#5E554C" }}>Cardápio digital, avaliações no Google e Wi-Fi num só lugar. Você edita tudo pelo celular.</div>
          </div>
          <div style={{ display: "flex", fontSize: 24, color: "#B83F17" }}>{SITE_URL.replace(/^https?:\/\//, "")}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 510, padding: "28px 28px 28px 0" }}>
          {photos[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photos[0]} alt="" width={482} height={330} style={{ width: 482, height: 330, objectFit: "cover", borderRadius: 28 }} />
          ) : null}
          <div style={{ display: "flex", gap: 12 }}>
            {photos.slice(1).map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={p} alt="" width={235} height={232} style={{ width: 235, height: 232, objectFit: "cover", borderRadius: 28 }} />
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  ));
}
