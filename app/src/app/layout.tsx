import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], weight: ["600", "800"] });
const body = DM_Sans({ variable: "--font-body", subsets: ["latin"] });

const DESCRIPTION = "QR do restaurante com cardápio digital, avaliações no Google e Wi-Fi. Painel simples para o dono.";

export const metadata: Metadata = {
  // base para que la imagen de WhatsApp (opengraph-image) salga con dirección absoluta
  metadataBase: new URL(SITE_URL),
  title: { default: "Rango · Cardápio digital com QR", template: "%s · Rango" },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Rango",
    locale: "pt_BR",
    title: "Rango · O QR do seu restaurante, com a cara dele",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
