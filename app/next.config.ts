import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sin cacheComponents: las páginas del painel dependen de la sesión y se renderizan en cada pedido.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // fotos del cardápio (ya llegan achicadas desde el navegador)
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
