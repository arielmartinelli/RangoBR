import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

/** marco de las pantallas de acceso (crear contraseña, recuperar), igual al login */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh grid place-items-center bg-cream px-4 py-10 font-sans text-ink">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex justify-center" aria-label="Rango"><Logo size={40} /></Link>
        <div className="rounded-3xl bg-white p-7 shadow-[0_30px_80px_-30px_rgba(28,23,20,.35)] ring-1 ring-black/5">{children}</div>
      </div>
    </main>
  );
}

export const authField = "w-full rounded-xl border border-black/10 bg-cream px-4 py-3 text-base font-normal text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15";
