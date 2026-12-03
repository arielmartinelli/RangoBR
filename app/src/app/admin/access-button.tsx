"use client";

import { useT } from "@/components/lang";
import { useState, useTransition } from "react";
import { Icon } from "../painel/(app)/icons";
import { ownerAccessLink, type AdminState } from "./actions";
import { InviteBox } from "./invite-box";

/** genera un link nuevo para el dueño (invitación perdida u olvidó la contraseña); `compact` = botón solo con la llave */
export function AccessButton({ id, first, compact = false }: { id: string; first?: boolean; compact?: boolean }) {
  const t = useT();
  const [res, setRes] = useState<AdminState | null>(null);
  const [pending, start] = useTransition();
  const label = pending ? t("Gerando…") : t("Link de acesso do dono");
  return (
    <>
      <button type="button" disabled={pending} data-tour={first ? "invite" : undefined}
        onClick={() => start(async () => setRes(await ownerAccessLink(id)))}
        className={compact ? "adm-ic" : "pn-btn ghost"} title={label} aria-label={label}>
        <Icon name="key" />{!compact && label}
      </button>
      {res && (
        <div className="adm-access-res">
          {res.link ? <InviteBox link={res.link} restaurant={res.restaurant ?? ""} owner={res.owner} ownerName={res.ownerName} onClose={() => setRes(null)} />
            : <p className="adm-err">{res.error && t(res.error)}</p>}
        </div>
      )}
    </>
  );
}
