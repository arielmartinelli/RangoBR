import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/lang";
import Link from "next/link";
import { accessState, trialDaysLeft } from "@/lib/billing";
import { db } from "@/lib/db";
import type { Restaurant } from "@/lib/db/types";
import { THEME_META } from "@/lib/themes";
import { AccessButton } from "./access-button";
import { setBilling } from "./actions";

/** lista de restaurantes: estado del teste/plano, link de acceso del dueño y acciones de cobro */
export default async function AdminPage() {
  const t = await getT();
  const restaurants = await db.listAllRestaurants();
  const states = restaurants.map((r) => accessState(r));
  const count = (...s: string[]) => states.filter((x) => s.includes(x)).length;
  const endingSoon = restaurants.filter((r) => { const d = trialDaysLeft(r); return accessState(r) === "trial" && d !== null && d <= 2; }).length;

  return (
    <div className="grid gap-5 font-sans">
      <div className="admin-stats">
        <div className="admin-stat"><b>{restaurants.length}</b><small>{t("restaurantes")}</small></div>
        <div className="admin-stat ok"><b>{count("active")}</b><small>{t("pagando")}</small></div>
        <div className="admin-stat warn"><b>{count("trial")}</b><small>{t("em teste")}{endingSoon ? ` · ${t("{n} acabando", { n: endingSoon })}` : ""}</small></div>
        <div className="admin-stat bad"><b>{count("expired", "past_due", "canceled")}</b><small>{t("vencidos ou pausados")}</small></div>
      </div>

      <section className="rounded-3xl bg-white p-5 ring-1 ring-black/5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold">{t("Restaurantes")}</h2>
          <Link href="/admin/novo" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark">{t("+ Novo restaurante")}</Link>
        </div>
        {!restaurants.length && <p className="mt-6 text-sm text-ink/60">{t("Nenhum restaurante ainda. Crie o primeiro.")}</p>}
        <div className="mt-3 divide-y divide-ink/10">
          {restaurants.map((r, i) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 py-4">
              <span className="grid size-10 place-items-center rounded-xl text-sm font-bold text-white" style={{ background: THEME_META[r.theme].accent }}>{r.initials || r.name.slice(0, 2)}</span>
              <span className="min-w-0 flex-1">
                <b className="block">{r.name}</b>
                <small className="text-ink/55">/{r.slug} · {THEME_META[r.theme].name} · {r.plan === "garcom" ? t("Garçom") : t("Cardápio")} · {t("desde")} {new Date(r.created_at).toLocaleDateString("pt-BR")}</small>
              </span>
              <BillingBadge r={r} t={t} />
              <a href={`/${r.slug}`} target="_blank" rel="noopener" className="rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ring-ink/15 hover:bg-cream">{t("Abrir")}</a>
              <AccessButton id={r.id} first={i === 0} />
              <form action={setBilling} className="flex w-full flex-wrap gap-2 pl-[52px] text-xs" data-tour={i === 0 ? "billing" : undefined}>
                <input type="hidden" name="id" value={r.id} />
                {r.status !== "active" && <button name="op" value="activate" className={btn}>{t("Ativar (pago)")}</button>}
                <button name="op" value="extend" className={btn}>{t("+7 dias de teste")}</button>
                {r.status !== "past_due" && <button name="op" value="pause" className={btn}>{t("Pausar")}</button>}
                <button name="op" value={r.plan === "garcom" ? "plan_cardapio" : "plan_garcom"} className={btn}>{t("Mudar para")} {r.plan === "garcom" ? t("Cardápio") : t("Garçom")}</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

const btn = "rounded-full px-3 py-1.5 font-semibold ring-1 ring-ink/15 hover:bg-cream";

function BillingBadge({ r, t }: { r: Restaurant; t: T }) {
  const state = accessState(r);
  const days = trialDaysLeft(r);
  const label = state === "trial" ? (days === null ? t("teste") : `${t("teste")} · ${t(days === 1 ? "1 dia" : "{n} dias", { n: days })}`)
    : t({ active: "ativo", expired: "teste vencido", past_due: "pausado", canceled: "cancelado" }[state]);
  const color = state === "active" ? "bg-green-100 text-green-800" : state === "trial" ? (days !== null && days <= 2 ? "bg-orange-100 text-orange-900" : "bg-amber-100 text-amber-900") : "bg-red-100 text-red-800";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${color}`}>{label}</span>;
}
