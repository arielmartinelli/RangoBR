import { DEMO_MODE } from "@/lib/db";
import { EMAIL_ENABLED } from "@/lib/email";
import { NewRestaurantForm } from "./new-restaurant-form";

export default function NewRestaurantPage() {
  return (
    <div className="grid max-w-2xl gap-4 font-sans">
      <section className="rounded-3xl bg-white p-6 ring-1 ring-black/5">
        <h2 className="font-display text-xl font-extrabold">Novo restaurante</h2>
        <p className="mt-1 text-sm text-ink/60">Só o básico. O dono completa o resto no painel (cardápio, equipe, Wi-Fi…). Começa um teste grátis de 7 dias.</p>
        <NewRestaurantForm emailEnabled={EMAIL_ENABLED} />
      </section>
      {!EMAIL_ENABLED && (
        <p className="rounded-2xl bg-sand p-4 text-sm text-ink/70">
          O envio por e-mail ainda não está ativo (falta <code>RESEND_API_KEY</code>). Mande o link de acesso por WhatsApp.
          {DEMO_MODE && " Modo demo: os dados ficam em .data/demo-db.json."}
        </p>
      )}
    </div>
  );
}
