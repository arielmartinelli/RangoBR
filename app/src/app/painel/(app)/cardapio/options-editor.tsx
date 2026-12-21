"use client";

import { useT } from "@/components/lang";
import { useState } from "react";
import type { OptionGroup } from "@/lib/options";
import { Icon } from "../icons";

type Row = { id: string; name: string; price: string };
type Group = { id: string; name: string; required: boolean; max: string; items: Row[] };

const id = () => Math.random().toString(36).slice(2, 8);
const toPrice = (c: number) => (c ? (c / 100).toFixed(2).replace(".", ",") : "");
const toCents = (v: string) => Math.round((Number(v.replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0) * 100);
const row = (name = ""): Row => ({ id: id(), name, price: "" });

/** adicionales de un plato. Viaja en el formulario como JSON (campo oculto "options"). */
export function OptionsEditor({ initial }: { initial: OptionGroup[] }) {
  const t = useT();
  const [groups, setGroups] = useState<Group[]>(() => initial.map((g) => ({ id: g.id, name: g.name, required: g.min > 0, max: String(g.max), items: g.items.map((o) => ({ id: o.id, name: o.name, price: toPrice(o.price_cents) })) })));
  const patch = (gid: string, p: Partial<Group>) => setGroups((l) => l.map((g) => (g.id === gid ? { ...g, ...p } : g)));
  const add = (name: string, required: boolean, max: string, items: Row[]) => setGroups((l) => [...l, { id: id(), name, required, max, items }]);
  const value = groups.map((g) => ({ id: g.id, name: g.name, min: g.required ? 1 : 0, max: Number(g.max) || 1, items: g.items.map((o) => ({ id: o.id, name: o.name, price_cents: toCents(o.price) })) }));

  return (
    <div className="pn-opts">
      <input type="hidden" name="options" value={JSON.stringify(value)} />
      <span className="pn-opts-t">{t("Escolhas do cliente (opcional)")}</span>
      {groups.map((g) => (
        <fieldset key={g.id}>
          <div className="pn-opts-h">
            <input value={g.name} maxLength={40} aria-label={t("Nome do grupo")} placeholder={t("Ex.: Adicionais")} onChange={(e) => patch(g.id, { name: e.target.value })} />
            <button type="button" className="pn-icon-btn danger" aria-label={t("Apagar grupo")} onClick={() => setGroups((l) => l.filter((x) => x.id !== g.id))}><Icon name="trash" /></button>
          </div>
          <div className="pn-opts-rule">
            <label><input type="checkbox" checked={g.required} onChange={(e) => patch(g.id, { required: e.target.checked })} />{t("Obrigatório")}</label>
            <label>{t("Pode escolher até")}<input type="number" min={1} max={20} value={g.max} onChange={(e) => patch(g.id, { max: e.target.value })} /></label>
          </div>
          {g.items.map((o) => (
            <div key={o.id} className="pn-opts-i">
              <input value={o.name} maxLength={40} aria-label={t("Opção")} placeholder={t("Ex.: Bacon extra")} onChange={(e) => patch(g.id, { items: g.items.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)) })} />
              <input value={o.price} inputMode="decimal" aria-label={t("Preço extra")} placeholder="+ 0,00" onChange={(e) => patch(g.id, { items: g.items.map((x) => (x.id === o.id ? { ...x, price: e.target.value } : x)) })} />
              <button type="button" className="pn-icon-btn danger" aria-label={t("Tirar opção")} onClick={() => patch(g.id, { items: g.items.filter((x) => x.id !== o.id) })}><Icon name="close" /></button>
            </div>
          ))}
          <button type="button" className="pn-link-btn" onClick={() => patch(g.id, { items: [...g.items, row()] })}>+ {t("Opção")}</button>
        </fieldset>
      ))}
      <div className="pn-opts-add">
        <button type="button" className="pn-mini" onClick={() => add(t("Adicionais"), false, "3", [row(), row()])}><Icon name="plus" />{t("Adicionais")}</button>
        <button type="button" className="pn-mini" onClick={() => add("Ponto da carne", true, "1", [row("Mal passado"), row("Ao ponto"), row("Bem passado")])}><Icon name="plus" />{t("Ponto da carne")}</button>
      </div>
    </div>
  );
}
