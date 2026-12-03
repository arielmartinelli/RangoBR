"use client";

import { copyDialog } from "@/components/dialog";
import { useT } from "@/components/lang";
import { useState } from "react";

/** el link de acceso del dueño, listo para copiar o mandar por WhatsApp */
export function InviteBox({ link, restaurant, owner, ownerName, phone, emailed, onClose }: {
  link: string; restaurant: string; owner?: string; ownerName?: string; phone?: string; emailed?: boolean; onClose?: () => void;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  // saludo con el nombre del dueño (nunca con el e-mail)
  const first = (ownerName ?? "").trim().split(/\s+/)[0];
  const msg = `Oi${first ? ` ${first}` : ""}! O painel do ${restaurant} no Rango está pronto.\n\nCrie sua senha por este link:\n${link}\n\nVocê tem 7 dias grátis para testar tudo. Qualquer dúvida, é só chamar.`;
  const digits = (phone ?? "").replace(/\D/g, "");
  const wa = `https://wa.me/${digits ? (digits.length <= 11 ? `55${digits}` : digits) : ""}?text=${encodeURIComponent(msg)}`;
  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { void copyDialog(t("Copie o link:"), link); }
  }
  return (
    <div className="grid gap-3 rounded-2xl bg-green-50 p-4 text-sm ring-1 ring-green-200">
      <p className="font-semibold text-green-900">{t("Link de acesso de {r}", { r: restaurant })}{owner ? ` (${owner})` : ""}</p>
      <p className="text-green-900/80">
        {emailed ? `${t("Também mandamos por e-mail.")} ` : ""}{t("O link vale por 7 dias e serve uma vez: o dono cria a senha e entra direto no painel.")}
      </p>
      <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="w-full rounded-xl border border-green-200 bg-white px-3 py-2.5 font-mono text-xs text-ink" aria-label={t("Link de acesso")} />
      <div className="flex flex-wrap gap-2">
        <a href={wa} target="_blank" rel="noopener" className="rounded-full bg-[#25D366] px-4 py-2 font-semibold text-white hover:brightness-95">{t("Mandar por WhatsApp")}</a>
        <button type="button" onClick={copy} className="rounded-full bg-white px-4 py-2 font-semibold text-ink ring-1 ring-black/10 hover:bg-cream">{copied ? t("Copiado!") : t("Copiar link")}</button>
        {onClose && <button type="button" onClick={onClose} className="rounded-full px-3 py-2 font-semibold text-ink/60 hover:bg-white">{t("Fechar")}</button>}
      </div>
    </div>
  );
}
