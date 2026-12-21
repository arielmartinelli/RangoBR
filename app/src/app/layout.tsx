import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import { MODE_SCRIPT } from "@/lib/mode";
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
  // íconos: favicon.ico, icon.svg y apple-icon.png salen solos de src/app; este PNG de 48px es el que prefiere Google
  icons: { other: [{ rel: "icon", url: "/icons/rango-48.png", sizes: "48x48", type: "image/png" }] },
  // iPhone: "Adicionar à Tela de Início" abre como app, con el nombre Rango
  appleWebApp: { capable: true, title: "Rango", statusBarStyle: "default" },
  applicationName: "Rango",
};

/** se puede agrandar con los dedos (accesibilidad); los campos usan 16 px en el celular para que iPhone no haga zoom solo */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: el script de abajo pone data-mode en <html> antes de que React lo tome
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        {/* modo claro / oscuro antes de pintar (sin parpadeo) */}
        <script dangerouslySetInnerHTML={{ __html: MODE_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
