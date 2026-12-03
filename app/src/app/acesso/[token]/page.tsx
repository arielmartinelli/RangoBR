import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { readAccessLink } from "@/lib/access";
import { store } from "@/lib/ops/store";
import { AuthCard } from "../auth-card";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Criar senha", robots: { index: false, follow: false } };

/** link de invitación (primera vez) o de recuperar contraseña: la persona elige su contraseña y entra */
export default async function AccessPage({ params }: { params: Promise<{ token: string }> }) {
  const t = await getT();
  const { token } = await params;
  const link = await readAccessLink(token);
  if (!link) {
    return (
      <AuthCard>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">{t("Link vencido")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink/65">{t("Este link já foi usado ou passou do prazo. Se você já criou sua senha, é só entrar. Se esqueceu, peça um link novo.")}</p>
        <div className="mt-6 grid gap-2">
          <Link href="/painel/login" className="rounded-xl bg-brand px-4 py-3.5 text-center font-semibold text-white transition hover:bg-brand-dark">{t("Entrar")}</Link>
          <Link href="/painel/recuperar" className="rounded-xl px-4 py-3 text-center text-sm font-semibold text-ink/70 ring-1 ring-black/10 hover:bg-cream">{t("Esqueci minha senha")}</Link>
        </div>
      </AuthCard>
    );
  }
  // quien entra todavía no tiene sesión: se lee con el servidor
  const ids = (await store.list<{ restaurant_id: string }>("members", { match: { user_id: link.userId } })).map((m) => m.restaurant_id);
  const restaurants = ids.length ? await store.list<{ name: string }>("restaurants", { in: { id: ids } }) : [];
  const invite = link.purpose === "invite";
  return (
    <AuthCard>
      <h1 className="font-display text-2xl font-extrabold tracking-tight">{invite ? (restaurants[0] ? t("Bem-vindo ao painel do {r}!", { r: restaurants[0].name }) : t("Bem-vindo!")) : t("Crie uma nova senha")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/65">
        {invite ? t("Crie sua senha para entrar. Depois você monta o cardápio, cadastra a equipe e deixa tudo pronto.") : t("Escolha a senha nova. Depois você entra direto no painel.")}
      </p>
      <PasswordForm token={token} email={link.email} cta={invite ? t("Criar senha e entrar") : t("Salvar e entrar")} />
    </AuthCard>
  );
}
