import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-cream px-5 text-center font-sans text-ink">
      <div>
        <p className="font-display text-7xl font-extrabold text-brand">404</p>
        <h1 className="mt-2 font-display text-2xl font-extrabold">Não encontramos esta página</h1>
        <p className="mt-2 text-ink/60">Confira o endereço ou escaneie o QR de novo.</p>
        <Link href="/" className="mt-6 inline-block rounded-full bg-brand px-5 py-3 font-semibold text-white">Ir para o Rango</Link>
      </div>
    </main>
  );
}
