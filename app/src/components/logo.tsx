/**
 * Logo de Rango: la campana de servir (cloche) sólida, con un reflejo que sigue la curva de la cúpula.
 * Un solo lugar para cambiarlo: landing, login y superadmin lo usan desde acá.
 * El mismo dibujo está en src/app/icon.svg (ícono de la pestaña) y en la tarjeta de WhatsApp (opengraph-image).
 */
const ORANGE = "#E8572A";
const INK = "#1C1714";
const CREAM = "#FBF6EE";

/** `onDark`: base crema para fondos oscuros. `inverse`: campana crema para fondos naranjas. */
export function LogoMark({ size = 36, onDark = false, inverse = false, className = "" }: { size?: number; onDark?: boolean; inverse?: boolean; className?: string }) {
  const dome = inverse ? CREAM : ORANGE;
  const shine = inverse ? ORANGE : CREAM;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden>
      <circle cx="60" cy="27" r="8" fill={dome} />
      <path d="M12 90a48 48 0 0 1 96 0z" fill={dome} />
      <path d="M26.2 77.7A36 36 0 0 1 44.8 57.4" stroke={shine} strokeWidth="7" fill="none" strokeLinecap="round" />
      <rect x="4" y="94" width="112" height="12" rx="6" fill={onDark || inverse ? (inverse ? INK : CREAM) : INK} />
    </svg>
  );
}

export function Logo({ size = 36, className = "", tone = "dark" }: { size?: number; className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-extrabold tracking-tight ${className}`} style={{ fontSize: size * 0.78, color: tone === "dark" ? INK : CREAM, lineHeight: 1 }}>
      <LogoMark size={size} onDark={tone === "light"} />
      <span style={{ letterSpacing: "-0.03em" }}>rango</span>
    </span>
  );
}
