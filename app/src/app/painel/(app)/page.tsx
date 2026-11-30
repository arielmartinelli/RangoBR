import Link from "next/link";
import { requireRestaurant } from "@/lib/auth";
import { db } from "@/lib/db";
import { CountUp } from "./count-up";
import { Icon } from "./icons";

const WEEKDAY = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default async function Overview() {
  const { restaurant } = await requireRestaurant();
  const [days, products, categories] = await Promise.all([
    db.stats(restaurant.id, 14),
    db.listProducts(restaurant.id),
    db.listCategories(restaurant.id),
  ]);
  const last7 = days.slice(-7), prev7 = days.slice(0, 7);
  const sum = (list: typeof days, k: keyof (typeof days)[number]) => list.reduce((t, d) => t + (d[k] as number), 0);
  const today = days[days.length - 1];
  const scans7 = sum(last7, "scan"), scansPrev = sum(prev7, "scan");
  const trend = scansPrev ? Math.round(((scans7 - scansPrev) / scansPrev) * 100) : 0;
  const max = Math.max(1, ...last7.map((d) => d.scan));
  const unavailable = products.filter((p) => !p.available).length;
  const withoutPhoto = products.filter((p) => !p.photo_url).length;

  const todo: { done: boolean; text: string; href: string }[] = [
    { done: products.length > 0, text: "Cadastrar os itens do cardápio", href: "/painel/cardapio" },
    { done: withoutPhoto === 0 && products.length > 0, text: withoutPhoto ? `Colocar foto em ${withoutPhoto} ${withoutPhoto === 1 ? "item" : "itens"}` : "Fotos em todos os itens", href: "/painel/cardapio" },
    { done: Boolean(restaurant.review_url), text: "Colar o link de avaliação do Google", href: "/painel/links" },
    { done: Boolean(restaurant.wifi_ssid), text: "Cadastrar o Wi-Fi", href: "/painel/links" },
    { done: false, text: "Imprimir o QR e colocar nas mesas", href: "/painel/qr" },
  ];

  return (
    <>
      <div className="pn-stats">
        <div className="pn-card pn-stat"><small>Escaneios hoje</small><CountUp value={today.scan} /><span className="pn-trend">{today.menu_open} abriram o cardápio</span></div>
        <div className="pn-card pn-stat"><small>Escaneios na semana</small><CountUp value={scans7} /><span className={`pn-trend${trend >= 0 ? " up" : " down"}`}>{trend >= 0 ? "+" : ""}{trend}% vs. semana anterior</span></div>
        <div className="pn-card pn-stat"><small>Cliques em avaliar</small><CountUp value={sum(last7, "review_click")} /><span className="pn-trend">nos últimos 7 dias</span></div>
        <div className="pn-card pn-stat"><small>Wi-Fi copiado</small><CountUp value={sum(last7, "wifi_copy")} /><span className="pn-trend">nos últimos 7 dias</span></div>
      </div>

      <div className="pn-split">
        <div className="pn-card">
          <div className="pn-card-h"><h3>Escaneios por dia</h3><span className="pn-hint">últimos 7 dias</span></div>
          <div className="pn-chart" role="img" aria-label={`Escaneios por dia: ${last7.map((d) => d.scan).join(", ")}`}>
            {last7.map((d, i) => (
              <div key={d.day} className="pn-col-bar" style={{ "--h": `${(d.scan / max) * 100}%`, "--i": i } as React.CSSProperties}>
                <b>{d.scan}</b><i /><small>{WEEKDAY[new Date(d.day + "T12:00:00").getDay()]}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="pn-card">
          <div className="pn-card-h"><h3>Para deixar tudo pronto</h3></div>
          <ul className="pn-todo">
            {todo.map((t) => (
              <li key={t.text} className={t.done ? "done" : ""}>
                <span className="pn-check">{t.done && <Icon name="check" />}</span>
                {t.done ? <span>{t.text}</span> : <Link href={t.href}>{t.text}</Link>}
              </li>
            ))}
          </ul>
          <div className="pn-mini-stats">
            <span><b>{categories.length}</b> categorias</span>
            <span><b>{products.length}</b> itens</span>
            <span><b>{unavailable}</b> esgotados</span>
          </div>
        </div>
      </div>
    </>
  );
}
