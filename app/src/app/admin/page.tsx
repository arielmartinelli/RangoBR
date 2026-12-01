import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/auth";
import { db, DEMO_MODE } from "@/lib/db";
import { THEME_META } from "@/lib/themes";
import { logout } from "../painel/login/actions";
import { NewRestaurantForm } from "./new-restaurant-form";

export const metadata: Metadata = { title: "Superadmin" };

export default async function AdminPage() {
  const user = await requireAdmin();
  const restaurants = await db.listAllRestaurants();
  return (
    <main className="min-h-dvh bg-cream font-sans text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <span className="flex items-center gap-3"><Logo size={32} /><span className="font-display text-xl font-extrabold text-ink/40">superadmin</span></span>
        <form action={logout} className="flex items-center gap-3 text-sm text-ink/60">{user.email}<button className="rounded-full px-3 py-1.5 font-semibold text-ink ring-1 ring-ink/15 hover:bg-white">Sair</button></form>
      </header>
      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-16 lg:grid-cols-[1fr_360px]">
        <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
          <h1 className="font-display text-2xl font-extrabold">Restaurantes <span className="text-ink/40">{restaurants.length}</span></h1>
          <div className="mt-4 divide-y divide-ink/10">
            {restaurants.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="grid size-10 place-items-center rounded-xl text-sm font-bold text-white" style={{ background: THEME_META[r.theme].accent }}>{r.initials || r.name.slice(0, 2)}</span>
                <span className="min-w-0 flex-1">
                  <b className="block">{r.name}</b>
                  <small className="text-ink/55">/{r.slug} · {THEME_META[r.theme].name} · {r.plan === "garcom" ? "Garçom" : "Cardápio"}</small>
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${r.status === "active" ? "bg-green-100 text-green-800" : r.status === "trial" ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-800"}`}>{{ trial: "teste", active: "ativo", past_due: "atrasado", canceled: "cancelado" }[r.status]}</span>
                <a href={`/${r.slug}`} target="_blank" rel="noopener" className="rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-ink/15 hover:bg-cream">Abrir</a>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-ink/55">Para editar um restaurante, entre em <Link href="/painel" className="underline">/painel</Link> e escolha-o no seletor da barra lateral.</p>
        </section>
        <section className="h-fit rounded-3xl bg-white p-6 ring-1 ring-black/5">
          <h2 className="font-display text-xl font-extrabold">Novo restaurante</h2>
          <p className="mt-1 text-sm text-ink/60">Cria o restaurante, o usuário do dono e uma categoria inicial.</p>
          <NewRestaurantForm />
          {DEMO_MODE && <p className="mt-4 rounded-xl bg-sand p-3 text-xs text-ink/60">Modo demo: os dados ficam em <code>.data/demo-db.json</code>.</p>}
        </section>
      </div>
    </main>
  );
}
