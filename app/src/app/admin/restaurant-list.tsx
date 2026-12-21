"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useT } from "@/components/lang";
import type { AccessState } from "@/lib/billing";
import { Icon } from "../painel/(app)/icons";
import { useToast } from "../painel/(app)/toast";
import { AccessButton } from "./access-button";
import { AccessMenu } from "./access-menu";
import { FILTERS, type Counts, type FilterId } from "./filters";

export type AdminRow = {
  id: string; name: string; initials: string; slug: string; theme: string; accent: string;
  plan: "cardapio" | "garcom"; state: AccessState; days: number | null; canResume: boolean; created: string;
};

/** lista de restaurantes: buscar, filtrar por estado y entrar a editar cada uno */
export function RestaurantList({ rows, filter, counts }: { rows: AdminRow[]; filter: FilterId; counts: Counts }) {
  const t = useT();
  const [q, setQ] = useState("");
  const toast = useToast();
  const match = FILTERS.find((f) => f.id === filter)!.match;
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter((r) => match(r.state) && (!s || r.name.toLowerCase().includes(s) || r.slug.includes(s)));
  }, [rows, q, match]);

  return (
    <section className="pn-card adm-list">
      <div className="adm-list-h">
        <label className="adm-search">
          <Icon name="search" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Buscar por nome ou endereço")} aria-label={t("Buscar restaurante")} />
        </label>
        <Link href="/admin/novo" className="pn-btn"><Icon name="plus" />{t("Novo restaurante")}</Link>
      </div>
      <nav className="adm-chips" aria-label={t("Filtrar")}>
        {FILTERS.map((f) => (
          <Link key={f.id} href={f.id === "all" ? "/admin" : `/admin?f=${f.id}`} className={f.id === filter ? "on" : ""} scroll={false}>
            {t(f.label)} <span>{counts[f.id]}</span>
          </Link>
        ))}
      </nav>

      {!rows.length ? <p className="pn-empty">{t("Nenhum restaurante ainda. Crie o primeiro.")}</p>
        : !shown.length ? <p className="pn-empty">{t("Nenhum restaurante com esse filtro.")}</p> : (
        <div className="adm-rows">
          {shown.map((r, i) => (
            <div key={r.id} className="adm-row">
              <span className="adm-av" style={{ background: r.accent }}>{r.initials || r.name.slice(0, 2)}</span>
              <Link href={`/admin/r/${r.id}`} className="adm-row-t">
                <b>{r.name}</b>
                <small>/{r.slug} · {r.theme} · {r.plan === "garcom" ? t("Garçom") : t("Cardápio")} · {t("desde")} {r.created}</small>
              </Link>
              <StateBadge state={r.state} days={r.days} />
              <div className="adm-acts">
                <a className="adm-ic" href={`/${r.slug}`} target="_blank" rel="noopener" title={t("Ver página do cliente")} aria-label={t("Ver página do cliente")}><Icon name="ext" /></a>
                <AccessButton id={r.id} first={i === 0} compact />
                <Link href={`/admin/r/${r.id}`} className="pn-btn ghost adm-edit" data-tour={i === 0 ? "edit" : undefined}><Icon name="edit" />{t("Editar")}</Link>
                <AccessMenu id={r.id} name={r.name} state={r.state} canResume={r.canResume} show={toast.show} />
              </div>
            </div>
          ))}
        </div>
      )}
      {toast.node}
    </section>
  );
}

export function StateBadge({ state, days }: { state: AccessState; days: number | null }) {
  const t = useT();
  const label = state === "trial" ? (days === null ? t("teste") : `${t("teste")} · ${t(days === 1 ? "1 dia" : "{n} dias", { n: days })}`)
    : t({ active: "ativo", expired: "teste vencido", past_due: "pausado", canceled: "cancelado" }[state]);
  const tone = state === "active" ? "ok" : state === "trial" ? (days !== null && days <= 2 ? "soon" : "warn") : "bad";
  return <span className={`adm-badge ${tone}`}>{label}</span>;
}
