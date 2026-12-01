import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { redirect } from "next/navigation";
import { db, DEMO_MODE } from "@/lib/db";
import { getStaff, homeFor } from "@/lib/ops/staff";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar no painel" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const user = await db.currentUser();
  const { erro } = await searchParams;
  if (user && !erro) {
    const staff = user.platformAdmin ? null : await getStaff();
    redirect(user.platformAdmin ? "/admin" : staff ? homeFor(staff.role) : "/painel");
  }

  return (
    <main className="min-h-dvh grid place-items-center bg-cream px-4 py-10 font-sans text-ink">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 flex justify-center" aria-label="Rango">
          <Logo size={40} />
        </Link>
        <div className="rounded-3xl bg-white p-7 shadow-[0_30px_80px_-30px_rgba(28,23,20,.35)] ring-1 ring-black/5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight">Painel do restaurante</h1>
          <p className="mt-1 text-sm text-ink/60">Entre para editar cardápio, links, Wi-Fi e aparência.</p>
          {erro === "sem-acesso" && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sua função não tem acesso a essa parte do painel.</p>}
          {erro === "sem-restaurante" && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Sua conta ainda não está ligada a nenhum restaurante. Fale com a gente.</p>}
          <LoginForm />
        </div>
        {DEMO_MODE && (
          <p className="mt-5 rounded-2xl bg-sand p-4 text-center text-sm text-ink/70">
            Modo demo: <b>dono@botecodavila.com.br</b> · senha <b>rango</b>
            <br />Superadmin: <b>admin@rango.app</b> · senha <b>rango</b>
          </p>
        )}
      </div>
    </main>
  );
}
