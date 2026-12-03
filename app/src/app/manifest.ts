import type { MetadataRoute } from "next";

/** "Adicionar à tela de início" (Android/Chrome): abre el painel como app */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rango",
    short_name: "Rango",
    description: "Cardápio digital com QR, pedidos na mesa e painel do restaurante.",
    start_url: "/painel",
    scope: "/",
    display: "standalone",
    background_color: "#FBF6EE",
    theme_color: "#E8572A",
    lang: "pt-BR",
    icons: [
      { src: "/icons/rango-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/rango-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/rango-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
