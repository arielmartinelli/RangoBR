import type { ThemeId } from "./db/types";

/** versión de los archivos de /public/themes: subirla cuando cambien, para que los celulares no usen la copia vieja */
export const THEME_ASSETS_VERSION = "3";

export const THEME_META: Record<ThemeId, { name: string; desc: string; fonts: string; pal: string[]; accent: string }> = {
  boteco: {
    name: "Boteco", desc: "Azulejo, retro e acolhedor",
    fonts: "https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,700&display=swap",
    pal: ["#1D4E89", "#F6EFE3", "#E2A72E", "#C2452D"], accent: "#1D4E89",
  },
  tropical: {
    name: "Tropical", desc: "Colorido e divertido",
    fonts: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&display=swap",
    pal: ["#0E8A4F", "#FFB627", "#FF5D73", "#5B2A86"], accent: "#0E8A4F",
  },
  gala: {
    name: "Gala", desc: "Elegante, marfim e dourado",
    fonts: "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;1,400&family=Jost:wght@300;400;500&display=swap",
    pal: ["#F6F1E7", "#A88A52", "#1A1714", "#8E2B3A"], accent: "#A88A52",
  },
  madrugada: {
    name: "Madrugada", desc: "Escuro, para bares",
    fonts: "https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800&family=Barlow:wght@400;500;600&display=swap",
    pal: ["#121110", "#E8A33D", "#B8693D", "#EFE6D6"], accent: "#C9822A",
  },
};

export const themeCss = (id: ThemeId) => `/themes/${id}.css?v=${THEME_ASSETS_VERSION}`;
export const themeJs = (id: ThemeId) => `/themes/${id}.js?v=${THEME_ASSETS_VERSION}`;
export const baseCss = () => `/themes/base.css?v=${THEME_ASSETS_VERSION}`;
export const engineJs = () => `/themes/engine.js?v=${THEME_ASSETS_VERSION}`;
