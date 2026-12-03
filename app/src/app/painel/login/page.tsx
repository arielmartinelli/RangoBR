import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, DEMO_MODE } from "@/lib/db";
import { getStaff, homeFor } from "@/lib/ops/staff";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar no painel" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ erro?: string; r?: string; ok?: string }> }) {
  const t = await getT();
  const user = await db.currentUser();
  const { erro, r, ok } = await searchParams;
  // link de entrada de la equipe: /painel/login?r=slug-do-restaurante
  const teamOf = r ? await db.getRestaurantBySlug(r.toLowerCase()) : null;
  // recién entró: la página se vuelve a pintar al guardar la sesión, pero dejamos terminar la animación
  const entering = (await cookies()).get("rango_entering")?.value === "1";
  if (user && !erro && !entering) {
    const staff = user.platformAdmin ? null : await getStaff();
    redirect(user.platformAdmin ? "/admin" : staff ? homeFor(staff.role) : "/painel");
  }

  return (
    <main className="min-h-dvh grid place-items-center bg-cream px-4 py-10 font-sans text-ink">
      <div className="w-full max-w-sm">
        <LoginForm
          team={teamOf ? { slug: teamOf.slug, name: teamOf.name } : null}
          footer={DEMO_MODE && (
            <p className="mt-5 rounded-2xl bg-sand p-4 text-center text-sm text-ink/70">
              {t("Modo demo:")} <b>dono@botecodavila.com.br</b> {t("· senha")} <b>rango</b>
              <br />{t("Superadmin:")} <b>admin@rango.app</b> {t("· senha")} <b>rango</b>
              <br />{t("Equipe (código")} <b>boteco-da-vila</b>): <b>carla</b> {t("· PIN")} <b>123456</b>
            </p>
          )}
        >
          <h1 className="font-display text-2xl font-extrabold tracking-tight">{teamOf ? teamOf.name : t("Painel do restaurante")}</h1>
          <p className="mt-1 text-sm text-ink/60">{teamOf ? t("Entre com seu usuário e PIN.") : t("Entre com seu e-mail e senha, ou com usuário e PIN se você é da equipe.")}</p>
          {ok === "senha" && <p className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">{t("Senha criada! Entre com ela.")}</p>}
          {erro === "sem-acesso" && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("Sua função não tem acesso a essa parte do painel.")}</p>}
          {erro === "sem-restaurante" && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("Sua conta ainda não está ligada a nenhum restaurante. Fale com a gente.")}</p>}
        </LoginForm>
      </div>
    </main>
  );
}
