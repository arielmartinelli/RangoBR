/**
 * Logo de Rango. Un solo lugar para cambiarlo: landing, login, superadmin y painel lo usan desde acá.
 * `mark` es el ícono solo; `full` es ícono + nombre.
 */
export function LogoMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} aria-hidden>
      <rect width="120" height="120" rx="30" fill="#E8572A" />
      <text x="60" y="88" textAnchor="middle" fontFamily="var(--font-display), sans-serif" fontWeight="800" fontSize="78" fill="#fff">R</text>
    </svg>
  );
}

export function Logo({ size = 36, className = "", tone = "dark" }: { size?: number; className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display font-extrabold tracking-tight ${className}`} style={{ fontSize: size * 0.72, color: tone === "dark" ? "#1C1714" : "#FBF6EE" }}>
      <LogoMark size={size} />
      <span>rango</span>
    </span>
  );
}
