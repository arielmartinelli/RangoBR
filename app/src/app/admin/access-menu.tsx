"use client";

import { useTransition } from "react";
import { confirmDialog } from "@/components/dialog";
import { useT } from "@/components/lang";
import { OFFLINE_MSG } from "@/components/safe-action";
import type { AccessState } from "@/lib/billing";
import { RowMenu, type RowAction } from "../painel/(app)/row-menu";
import { setAccess, type AccessOp, type AccessResult } from "./actions";

/** acciones rápidas de acceso: renovar la prueba, pausar, reactivar, marcar como pagando o cancelar */
export function AccessMenu({ id, name, state, canResume, show, onDone }: {
  id: string; name: string; state: AccessState; canResume: boolean; show: (text: string) => void; onDone?: (r: AccessResult) => void;
}) {
  const t = useT();
  const [busy, start] = useTransition();
  const run = (op: AccessOp) => start(async () => {
    try {
      const r = await setAccess(id, op);
      show(r.error ? t(r.error) : t(r.ok ?? "", { r: name, d: r.until ? r.until.split("-").reverse().join("/") : "" }));
      if (!r.error) onDone?.(r);
    } catch (e) { console.error(e); show(t(OFFLINE_MSG)); }
  });
  const ask = (op: AccessOp, message: string, ok: string) => { void confirmDialog(t(message, { r: name }), { danger: true, ok: t(ok) }).then((yes) => { if (yes) run(op); }); };
  const off = state === "past_due" || state === "canceled";

  const actions: RowAction[] = [
    ...(off && canResume ? [{ icon: "play" as const, text: t("Reativar"), on: () => run("resume") }] : []),
    { icon: "refresh", text: t(state === "trial" ? "Mais 7 dias de teste" : "Renovar teste por 7 dias"), on: () => run("trial_7") },
    { icon: "refresh", text: t(state === "trial" ? "Mais 30 dias de teste" : "Renovar teste por 30 dias"), on: () => run("trial_30") },
    ...(state !== "active" ? [{ icon: "check" as const, text: t("Marcar como pagando"), on: () => run("activate") }] : []),
    ...(!off ? [{ icon: "pause" as const, text: t("Pausar"), on: () => ask("pause", "Pausar {r}? O QR e os pedidos param na hora. Nada é apagado e você pode reativar quando quiser.", "Pausar") }] : []),
    ...(state !== "canceled" ? [{ icon: "close" as const, text: t("Marcar como cancelado"), danger: true, on: () => ask("cancel", "Marcar {r} como cancelado? O QR e os pedidos param na hora. Nada é apagado.", "Marcar como cancelado") }] : []),
  ];
  return <RowMenu label={t("Teste e acesso de {r}", { r: name })} actions={actions} busy={busy} />;
}
