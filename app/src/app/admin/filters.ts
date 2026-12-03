import type { AccessState } from "@/lib/billing";

/** filtros de la lista del superadmin (barra lateral y chips) */
export const FILTERS = [
  { id: "all", label: "Todos", match: (_s: AccessState) => true },
  { id: "trial", label: "Em teste", match: (s: AccessState) => s === "trial" },
  { id: "active", label: "Pagando", match: (s: AccessState) => s === "active" },
  { id: "off", label: "Vencidos ou pausados", match: (s: AccessState) => s === "expired" || s === "past_due" || s === "canceled" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];
export const filterOf = (v: string | undefined): FilterId => (FILTERS.some((f) => f.id === v) ? (v as FilterId) : "all");
export type Counts = Record<FilterId, number>;
