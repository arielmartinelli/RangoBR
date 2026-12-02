/** lo que ve el cliente al escanear el QR de un restaurante con la prueba vencida o el plan pausado */
export function Unavailable({ name }: { name?: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-cream px-6 text-center font-sans text-ink">
      <div className="max-w-sm">
        <svg width="72" height="72" viewBox="0 0 120 120" aria-hidden className="mx-auto">
          <circle cx="60" cy="27" r="8" fill="#E8572A" />
          <path d="M12 90a48 48 0 0 1 96 0z" fill="#E8572A" />
          <rect x="4" y="94" width="112" height="12" rx="6" fill="#1C1714" />
        </svg>
        {name && <p className="mt-4 font-display text-xl font-extrabold">{name}</p>}
        <h1 className="mt-2 font-display text-2xl font-extrabold">Cardápio temporariamente indisponível</h1>
        <p className="mt-3 text-ink/65">O cardápio digital deste local está pausado no momento. Peça o cardápio ao garçom.</p>
      </div>
    </main>
  );
}
