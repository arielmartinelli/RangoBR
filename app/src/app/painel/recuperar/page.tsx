import type { Metadata } from "next";
import { AuthCard } from "@/app/acesso/auth-card";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function ResetPage() {
  return (
    <AuthCard>
      <h1 className="font-display text-2xl font-extrabold tracking-tight">Esqueceu a senha?</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink/65">Escreva o e-mail da sua conta. Mandamos um link para você criar uma senha nova.</p>
      <ResetForm />
    </AuthCard>
  );
}
