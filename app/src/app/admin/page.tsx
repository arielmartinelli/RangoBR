import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/auth";
import { accessState, trialDaysLeft } from "@/lib/billing";
import { db, DEMO_MODE } from "@/lib/db";
import { THEME_META } from "@/lib/themes";
import { logout } from "../painel/login/actions";
import { setBilling } from "./actions";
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
                <BillingBadge r={r} />
                <a href={`/${r.slug}`} target="_blank" rel="noopener" className="rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-ink/15 hover:bg-cream">Abrir</a>
                <form action={setBilling} className="flex w-full flex-wrap gap-2 pl-[52px] text-xs">
                  <input type="hidden" name="id" value={r.id} />
                  {r.status !== "active" && <button name="op" value="activate" className={btn}>Ativar (pago)</button>}
                  <button name="op" value="extend" className={btn}>+14 dias de teste</button>
                  {r.status !== "past_due" && <button name="op" value="pause" className={btn}>Pausar</button>}
                  <button name="op" value={r.plan === "garcom" ? "plan_cardapio" : "plan_garcom"} className={btn}>Mudar para {r.plan === "garcom" ? "Cardápio" : "Garçom"}</button>
                </form>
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

const btn = "rounded-full px-3 py-1.5 font-semibold ring-1 ring-ink/15 hover:bg-cream";

function BillingBadge({ r }: { r: Parameters<typeof accessState>[0] & { trial_ends_at?: string | null } }) {
  const state = accessState(r);
  const days = trialDaysLeft(r);
  const label = state === "trial" ? (days === null ? "teste" : `teste · ${days} ${days === 1 ? "dia" : "dias"}`)
    : { active: "ativo", expired: "teste vencido", past_due: "pausado", canceled: "cancelado" }[state];
  const color = state === "active" ? "bg-green-100 text-green-800" : state === "trial" ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-800";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{label}</span>;
}
