"use client";

import { useT } from "@/components/lang";
import { useState, useTransition } from "react";
import { ownerAccessLink, type AdminState } from "./actions";
import { InviteBox } from "./invite-box";

/** genera un link nuevo para el dueño (invitación perdida u olvidó la contraseña) */
export function AccessButton({ id, first }: { id: string; first?: boolean }) {
  const t = useT();
  const [res, setRes] = useState<AdminState | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button type="button" disabled={pending} data-tour={first ? "invite" : undefined}
        onClick={() => start(async () => setRes(await ownerAccessLink(id)))}
        className="rounded-full bg-ink px-3 py-1.5 text-sm font-semibold text-white hover:bg-ink/85 disabled:opacity-60">
        {pending ? t("Gerando…") : t("Link de acesso")}
      </button>
      {res && (
        <div className="w-full pl-[52px]">
          {res.link ? <InviteBox link={res.link} restaurant={res.restaurant ?? ""} owner={res.owner} ownerName={res.ownerName} onClose={() => setRes(null)} />
            : <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{res.error && t(res.error)}</p>}
        </div>
      )}
    </>
  );
}
