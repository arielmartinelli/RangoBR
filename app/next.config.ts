import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // npm run dev:demo usa su propia carpeta, así puede correr al lado del servidor normal
  ...(process.env.RANGO_DEMO === "1" ? { distDir: ".next-demo" } : {}),
  // Sin cacheComponents: las páginas del painel dependen de la sesión y se renderizan en cada pedido.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // la tarjeta de WhatsApp lee del disco las fuentes y las fotos JPG del demo:
  // se declaran para que Vercel las incluya en el servidor
  outputFileTracingIncludes: {
    "/opengraph-image": ["./assets/fonts/*.ttf", "./public/demo/*.jpg"],
    "/\\[slug\\]/opengraph-image": ["./assets/fonts/*.ttf", "./public/demo/*.jpg"],
  },
  experimental: {
    // fotos del cardápio (ya llegan achicadas desde el navegador)
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
