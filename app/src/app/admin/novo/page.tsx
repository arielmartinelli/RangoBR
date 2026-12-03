import { getT } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/site";
import { DEMO_MODE } from "@/lib/db";
import { EMAIL_ENABLED } from "@/lib/email";
import { NewRestaurantForm } from "./new-restaurant-form";

export default async function NewRestaurantPage() {
  const t = await getT();
  return (
    <div className="grid max-w-2xl gap-4 font-sans">
      <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
        <h2 className="font-display text-xl font-extrabold">{t("Novo restaurante")}</h2>
        <p className="mt-1 text-sm text-ink/60">{t("Só o básico. O dono completa o resto no painel (cardápio, equipe, Wi-Fi…). Começa um teste grátis de 7 dias.")}</p>
        <NewRestaurantForm emailEnabled={EMAIL_ENABLED} site={SITE_URL.replace(/^https?:\/\//, "")} />
      </section>
      {!EMAIL_ENABLED && (
        <p className="rounded-2xl bg-sand p-4 text-sm text-ink/70">
          {t("O envio por e-mail ainda não está ativo (falta")} <code>RESEND_API_KEY</code>). {t("Mande o link de acesso por WhatsApp.")}
          {DEMO_MODE && ` ${t("Modo demo: os dados ficam em .data/demo-db.json.")}`}
        </p>
      )}
    </div>
  );
}
