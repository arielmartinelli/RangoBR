/**
 * Adicionales de un plato: "Ponto da carne" (elegir 1), "Adicionais" (hasta 3)…
 * Se guardan en products.options; lo elegido se copia como texto en el ítem del pedido.
 */
export type OptionItem = { id: string; name: string; price_cents: number };
export type OptionGroup = { id: string; name: string; min: number; max: number; items: OptionItem[] };

const text = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const ident = (v: unknown, i: number) => (/^[a-z0-9]{1,16}$/i.test(String(v ?? "")) ? String(v) : `x${i}`);

/** limpia lo que llega del formulario (o de la base); lo que no sirve se descarta */
export function parseOptions(raw: unknown): OptionGroup[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 8).map((g, gi) => {
    const items = (Array.isArray(g?.items) ? g.items : []).slice(0, 20)
      .map((o: Partial<OptionItem>, i: number) => ({ id: ident(o?.id, i), name: text(o?.name, 40), price_cents: Math.min(1_000_000, Math.max(0, Math.round(Number(o?.price_cents) || 0))) }))
      .filter((o: OptionItem) => o.name);
    const max = Math.min(items.length, Math.max(1, Math.round(Number(g?.max) || 1)));
    return { id: ident(g?.id, gi), name: text(g?.name, 40), min: Math.min(max, Math.max(0, Math.round(Number(g?.min) || 0))), max, items };
  }).filter((g) => g.name && g.items.length);
}

/** valida lo elegido contra el plato: devuelve el texto y el recargo, o el nombre del grupo que está mal */
export function resolveOptions(groups: OptionGroup[], chosen: unknown): { ok: true; label: string; extra: number } | { ok: false; group: string } {
  const ids = new Set(Array.isArray(chosen) ? chosen.filter((x): x is string => typeof x === "string") : []);
  const parts: string[] = [];
  let extra = 0, used = 0;
  for (const g of groups) {
    const picked = g.items.filter((o) => ids.has(`${g.id}.${o.id}`));
    if (picked.length < g.min || picked.length > g.max) return { ok: false, group: g.name };
    used += picked.length;
    if (picked.length) parts.push(`${g.name}: ${picked.map((o) => o.name).join(", ")}`);
    extra += picked.reduce((t, o) => t + o.price_cents, 0);
  }
  if (used !== ids.size) return { ok: false, group: groups[0]?.name ?? "" };
  return { ok: true, label: parts.join(" · ").slice(0, 300), extra };
}
