import { getT } from "@/lib/i18n/server";
import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { db } from "@/lib/db";
import { salesByDay, salesOf } from "@/lib/ops/service";
import { CountUp } from "./count-up";
import { Icon } from "./icons";

const money = (c: number) => "R$ " + (c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default async function Overview() {
  const t = await getT();
  const { restaurant, user, role } = await requireRestaurant();
  const garcom = restaurant.plan === "garcom";
  const ctx = { userId: user.id, role, restaurant, name: "" };
  const [days, products, categories, sales, week] = await Promise.all([
    db.stats(restaurant.id, 14),
    db.listProducts(restaurant.id),
    db.listCategories(restaurant.id),
    garcom ? salesOf(ctx) : null,
    garcom ? salesByDay(ctx, 7) : null,
  ]);
  const last7 = days.slice(-7), prev7 = days.slice(0, 7);
  const sum = (list: typeof days, k: keyof (typeof days)[number]) => list.reduce((t, d) => t + (d[k] as number), 0);
  const weekTotal = week?.reduce((a, d) => a + d.cents, 0) ?? 0, weekMax = Math.max(1, ...(week ?? []).map((d) => d.cents));
  const weekday = (day: string) => t(WEEKDAY[new Date(day + "T12:00:00").getDay()]);
  const today = days[days.length - 1];
  const scans7 = sum(last7, "scan"), scansPrev = sum(prev7, "scan");
  const trend = scansPrev ? Math.round(((scans7 - scansPrev) / scansPrev) * 100) : 0;
  const max = Math.max(1, ...last7.map((d) => d.scan));
  const unavailable = products.filter((p) => !p.available).length;
  const withoutPhoto = products.filter((p) => !p.photo_url).length;

  const todo: { done: boolean; text: string; href: string }[] = [
    { done: products.length > 0, text: t("Cadastrar os itens do cardápio"), href: "/painel/cardapio" },
    { done: withoutPhoto === 0 && products.length > 0, text: withoutPhoto ? t(withoutPhoto === 1 ? "Colocar foto em 1 item" : "Colocar foto em {n} itens", { n: withoutPhoto }) : t("Fotos em todos os itens"), href: "/painel/cardapio" },
    { done: Boolean(restaurant.review_url), text: t("Colar o link de avaliação do Google"), href: "/painel/links" },
    { done: Boolean(restaurant.wifi_ssid), text: t("Cadastrar o Wi-Fi"), href: "/painel/links" },
    { done: false, text: t("Imprimir o QR e colocar nas mesas"), href: garcom ? "/painel/mesas" : "/painel/qr" },
  ];

  return (
    <>
      {sales && week && (
        <>
          <div className="pn-stats">
            <div className="pn-card pn-stat"><small>{t("Recebido hoje")}</small><b className="cash">{money(sales.total)}</b><span className="pn-trend">{t(sales.paid_tables === 1 ? "1 mesa pagou" : "{n} mesas pagaram", { n: sales.paid_tables })}</span></div>
            <div className="pn-card pn-stat"><small>{t("Média por mesa")}</small><b className="cash">{money(sales.ticket)}</b><span className="pn-trend">{t("hoje")}</span></div>
            <div className="pn-card pn-stat"><small>{t("Recebido na semana")}</small><b className="cash">{money(weekTotal)}</b><span className="pn-trend">{t("últimos 7 dias")}</span></div>
            <div className="pn-card pn-stat"><small>{t("Itens cancelados")}</small><b>{sales.canceled.qty}</b><span className="pn-trend">{t("{v} hoje", { v: money(sales.canceled.cents) })}</span></div>
          </div>
          <div className="pn-split">
            <div className="pn-card">
              <div className="pn-card-h"><h3>{t("Vendas por dia")}</h3><Link className="pn-hint" href="/painel/caixa">{t("Ver caixa do dia")}</Link></div>
              <div className="pn-chart" role="img" aria-label={`${t("Vendas por dia")}: ${week.map((d) => `${weekday(d.day)} ${money(d.cents)}`).join(", ")}`}>
                {week.map((d, i) => (
                  <div key={d.day} className="pn-col-bar" style={{ "--h": `${(d.cents / weekMax) * 100}%`, "--i": i } as React.CSSProperties}>
                    <b className="money">{Math.round(d.cents / 100).toLocaleString("pt-BR")}</b><i /><small>{weekday(d.day)}</small>
                  </div>
                ))}
              </div>
            </div>
            <div className="pn-card">
              <div className="pn-card-h"><h3>{t("Mais pedidos hoje")}</h3></div>
              {sales.top.length
                ? <ul className="pn-list">{sales.top.slice(0, 5).map((x) => <li key={x.name}><small>{x.qty}×</small><span>{x.name}</span><b>{money(x.cents)}</b></li>)}</ul>
                : <p className="pn-help">{t("Os pratos mais pedidos do dia aparecem aqui.")}</p>}
            </div>
          </div>
        </>
      )}
      <div className="pn-stats">
        <div className="pn-card pn-stat"><small>{t("Escaneios hoje")}</small><CountUp value={today.scan} /><span className="pn-trend">{t("{n} abriram o cardápio", { n: today.menu_open })}</span></div>
        <div className="pn-card pn-stat"><small>{t("Escaneios na semana")}</small><CountUp value={scans7} /><span className={`pn-trend${trend >= 0 ? " up" : " down"}`}>{trend >= 0 ? "+" : ""}{trend}% {t("vs. semana anterior")}</span></div>
        <div className="pn-card pn-stat"><small>{t("Cliques em avaliar")}</small><CountUp value={sum(last7, "review_click")} /><span className="pn-trend">{t("nos últimos 7 dias")}</span></div>
        <div className="pn-card pn-stat"><small>{t("Wi-Fi copiado")}</small><CountUp value={sum(last7, "wifi_copy")} /><span className="pn-trend">{t("nos últimos 7 dias")}</span></div>
      </div>

      <div className="pn-split">
        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Escaneios por dia")}</h3><span className="pn-hint">{t("últimos 7 dias")}</span></div>
          <div className="pn-chart" role="img" aria-label={`${t("Escaneios por dia")}: ${last7.map((d) => d.scan).join(", ")}`}>
            {last7.map((d, i) => (
              <div key={d.day} className="pn-col-bar" style={{ "--h": `${(d.scan / max) * 100}%`, "--i": i } as React.CSSProperties}>
                <b>{d.scan}</b><i /><small>{weekday(d.day)}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="pn-card">
          <div className="pn-card-h"><h3>{t("Para deixar tudo pronto")}</h3></div>
          <ul className="pn-todo">
            {todo.map((t) => (
              <li key={t.text} className={t.done ? "done" : ""}>
                <span className="pn-check">{t.done && <Icon name="check" />}</span>
                {t.done ? <span>{t.text}</span> : <Link href={t.href}>{t.text}</Link>}
              </li>
            ))}
          </ul>
          <div className="pn-mini-stats">
            <span><b>{categories.length}</b> {t("categorias")}</span>
            <span><b>{products.length}</b> {t("itens")}</span>
            <span><b>{unavailable}</b> {t("esgotados")}</span>
          </div>
        </div>
      </div>
    </>
  );
}
