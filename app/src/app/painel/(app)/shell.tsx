"use client";

import { LangPicker, useT } from "@/components/lang";
import { ModePicker } from "@/components/mode";
import { EnterReveal } from "@/components/enter-reveal";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { useCollapsed } from "@/components/side-state";
import { Tour, type TourStep } from "@/components/tour";
import "@/components/tabbar.css";
import { RANGO_CONTACT_URL, type AccessState } from "@/lib/billing";
import { selectRestaurant } from "./actions";
import { Icon, type IconName } from "./icons";

type NavItem = { href: string; icon: IconName; label: string; short?: string; garcom?: boolean; cashier?: boolean };
const ALL_NAV: NavItem[] = [
  { href: "/painel", icon: "grid", label: "Visão geral", short: "Início" },
  { href: "/painel/salao", icon: "table", label: "Salão", garcom: true, cashier: true },
  { href: "/painel/cardapio", icon: "menu", label: "Cardápio" },
  { href: "/painel/caixa", icon: "cash", label: "Caixa do dia", short: "Caixa", garcom: true, cashier: true },
  { href: "/painel/mesas", icon: "qr", label: "Mesas e QR", short: "Mesas", garcom: true },
  { href: "/painel/equipe", icon: "users", label: "Equipe e cozinha", short: "Equipe", garcom: true },
  { href: "/painel/links", icon: "link", label: "Links e Wi-Fi", short: "Links" },
  { href: "/painel/aparencia", icon: "palette", label: "Aparência" },
  { href: "/painel/qr", icon: "qr", label: "QR do local" },
];

/** el tutorial del painel: los pasos de secciones que esta persona no ve se saltean solos */
const STEPS: TourStep[] = [
  { title: "Bem-vindo ao Rango!", body: "São só três paradas. Em cada tela, o botão ? explica o que dá para fazer ali." },
  { target: '[data-tour="/painel/salao"]', title: "Salão", body: "As mesas em tempo real: pedidos, chamados do garçom, conta e pagamentos." },
  { target: '[data-tour="/painel/cardapio"]', title: "Cardápio", body: "Categorias, pratos, fotos e preços. Acabou um prato? Marque como esgotado com um toque." },
  { target: '[data-tour="/painel/mesas"]', title: "Mesas e QR", body: "Crie as mesas e imprima um QR para cada uma. O cliente pede e chama o garçom direto da mesa." },
  { target: '[data-tour="/painel/qr"]', title: "QR do local", body: "Baixe o QR e as plaquinhas prontas para imprimir." },
  { target: '[data-tour="help"]', title: "Sempre aqui", body: "Este tutorial fica em \"Como funciona\". Abra de novo quando quiser." },
];

/** ayuda corta de cada pantalla (botón "?" al lado del título) */
const HELP: Record<string, string> = {
  "/painel": "Vendas do dia, pratos mais pedidos e escaneios do QR. A lista à direita mostra o que ainda falta configurar.",
  "/painel/salao": "Toque numa mesa para ver a conta, lançar pedido, cobrar ou imprimir. As que precisam de atenção ficam em cima.",
  "/painel/caixa": "Tudo o que foi recebido no dia, por forma de pagamento. O dia vai das 5h às 5h, para a noite não ficar dividida em dois.",
  "/painel/cardapio": "Toque num prato para editar. Arraste pelos pontinhos para mudar a ordem e use o interruptor quando algo esgotar.",
  "/painel/mesas": "Cada mesa tem o seu QR. Se um cartão for copiado ou perdido, gere um QR novo e o antigo para de funcionar.",
  "/painel/equipe": "Cada pessoa entra com usuário e senha e vê só a sua tela: garçom, cozinha ou caixa.",
  "/painel/links": "O que o cliente vê na página inicial: Instagram, Wi-Fi e o botão de avaliar no Google.",
  "/painel/aparencia": "Escolha o estilo da página do cliente. A mudança aparece na hora.",
  "/painel/qr": "Baixe o QR e as plaquinhas prontas para imprimir.",
};

type Props = {
  restaurant: { id: string; name: string; initials: string; slug: string; plan: string; status: string };
  restaurants: { id: string; name: string }[];
  /** prueba / activo / prueba vencida / pausado (lib/billing.ts) */
  access: AccessState;
  daysLeft: number | null;
  email: string;
  userId: string;
  isAdmin: boolean;
  role: string;
  children: ReactNode;
};

export function PanelShell({ restaurant, restaurants, access, daysLeft, email, userId, isAdmin, role, children }: Props) {
  const t = useT();
  const [collapsed, toggleCollapsed] = useCollapsed();
  const [tour, setTour] = useState(false);
  const [helpFor, setHelpFor] = useState("");
  const paused = access === "expired" || access === "past_due" || access === "canceled";
  const garcom = restaurant.plan === "garcom";
  // el caixa solo ve el salão; las secciones del Garçom solo aparecen con ese plan
  const NAV = ALL_NAV.filter((n) => (!n.garcom || garcom) && (role !== "cashier" || n.cashier) && !(garcom && n.href === "/painel/qr"));
  // en el celular las 4 primeras secciones van en la barra de abajo
  const TABS = NAV.slice(0, 4);
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  const [, start] = useTransition();
  // en el celular el tutorial abre el menú lateral para mostrar cada sección
  const isMobile = () => matchMedia("(max-width: 959px)").matches;
  const tourPrepare = useCallback(() => { if (isMobile()) setDrawer(true); }, []);
  const tourClose = useCallback(() => { setTour(false); if (isMobile()) setDrawer(false); }, []);
  const active = NAV.find((n) => (n.href === "/painel" ? path === "/painel" : path.startsWith(n.href))) ?? NAV[0];

  // el indicador de la barra lateral se desliza hasta la opción activa
  const moveInd = () => {
    const on = nav.current?.querySelector<HTMLElement>(".pn-link.on");
    if (!on || !ind.current) return;
    ind.current.style.transform = `translateY(${on.offsetTop}px)`;
    ind.current.style.height = `${on.offsetHeight}px`;
  };
  useLayoutEffect(moveInd, [path, collapsed]);
  useEffect(() => {
    addEventListener("resize", moveInd);
    return () => removeEventListener("resize", moveInd);
  }, []);

  return (
    <div className={`pn panel-app${drawer ? " drawer" : ""}${collapsed ? " collapsed" : ""}`}>
      <aside className="pn-side" aria-label={t("Menu do painel")}>
        <div className="pn-rango">
          <span className="pn-rango-mark"><LogoMark size={30} /></span>
          <span className="pn-rango-word">{t("rango")}</span>
          <button className="pn-collapse" data-tour="collapse" onClick={toggleCollapsed} aria-label={collapsed ? t("Abrir barra lateral") : t("Recolher barra lateral")} title={collapsed ? t("Abrir barra") : t("Recolher barra")}><Icon name="chevron" /></button>
          <button className="pn-close" aria-label={t("Fechar menu")} onClick={() => setDrawer(false)}><Icon name="close" /></button>
        </div>
        <div className="pn-brand" title={restaurant.name}>
          <span className="pn-logo">{restaurant.initials || restaurant.name.slice(0, 2)}</span>
          <span className="pn-brand-t"><b>{restaurant.name}</b><small>{restaurant.plan === "garcom" ? t("Rango Garçom") : t("Rango Cardápio")}{access === "trial" ? ` · ${t("teste")}` : paused ? ` · ${t("pausado")}` : ""}</small></span>
        </div>

        {restaurants.length > 1 && (
          <select className="pn-select" value={restaurant.id} onChange={(e) => start(async () => {
            await selectRestaurant(e.target.value);
            // recarga entera: cada restaurante tiene su tema, y React no saca la hoja de estilos del anterior
            window.location.reload();
          })} aria-label={t("Restaurante")}>
            {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}

        <nav className="pn-nav" ref={nav}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`pn-link${n === active ? " on" : ""}`} onClick={() => setDrawer(false)} data-tip={t(n.label)} data-tour={n.href}>
              <span className="pn-ic"><Icon name={n.icon} /></span><span>{t(n.label)}</span>
            </Link>
          ))}
          <span className="pn-nav-ind" ref={ind} />
        </nav>

        <div className="pn-side-foot">
          {garcom && role !== "cashier" && <a className="pn-link" href="/garcom" target="_blank" rel="noopener" data-tip={t("App do garçom")}><span className="pn-ic"><Icon name="bell" /></span><span>{t("App do garçom")}</span></a>}
          {garcom && <a className="pn-link" href="/cozinha" target="_blank" rel="noopener" data-tip={t("Tela da cozinha")} data-tour="cozinha"><span className="pn-ic"><Icon name="flame" /></span><span>{t("Tela da cozinha")}</span></a>}
          <a className="pn-link" href={`/${restaurant.slug}`} target="_blank" rel="noopener" data-tip={t("Página do cliente")}><span className="pn-ic"><Icon name="ext" /></span><span>{t("Ver página do cliente")}</span></a>
          {/* <a> y no <Link>: carga completa para no arrastrar los estilos del tema al superadmin */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          {isAdmin && <a className="pn-link" href="/admin" data-tip={t("Superadmin")}><span className="pn-ic"><Icon name="grid" /></span><span>{t("Superadmin")}</span></a>}
          <button className="pn-link pn-help-btn" type="button" data-tip={t("Como funciona")} data-tour="help" onClick={() => setTour(true)}><span className="pn-ic"><Icon name="help" /></span><span>{t("Como funciona")}</span></button>
          <form action="/painel/sair" method="post">
            <button className="pn-link" type="submit" data-tip={t("Sair")}><span className="pn-ic"><Icon name="out" /></span><span>{t("Sair")}</span></button>
          </form>
          <LangPicker className="pn-lang block" />
          <ModePicker className="pn-lang block" />
          <small className="pn-email">{email}</small>
        </div>
      </aside>
      <div className="pn-scrim" onClick={() => setDrawer(false)} />
      <EnterReveal />
      <Tour steps={STEPS} scope="painel" user={userId} open={tour}
        prepare={tourPrepare} onClose={tourClose} />

      {/* celular: pestañas abajo como una app; "Mais" abre el resto del menú */}
      <nav className="tabbar" aria-label={t("Seções")}>
        {TABS.map((n) => (
          <Link key={n.href} href={n.href} className={`tabbar-i${n === active ? " on" : ""}`} aria-current={n === active ? "page" : undefined}>
            <Icon name={n.icon} /><span>{t(n.short ?? n.label)}</span>
          </Link>
        ))}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga completa: la cocina no usa el tema */}
        {garcom && role === "cashier" && <a className="tabbar-i" href="/cozinha"><Icon name="flame" /><span>{t("Cozinha")}</span></a>}
        <button type="button" className={`tabbar-i${drawer ? " on" : ""}`} onClick={() => setDrawer(true)}><Icon name="burger" /><span>{t("Mais")}</span></button>
      </nav>

      <main className="pn-main has-tabbar">
        <header className="pn-top">
          <div className="pn-top-t"><small>{restaurant.name}</small><h1 className="pn-title">{t(active.label)}</h1></div>
          <button type="button" className="pn-help-q" aria-label={t("Ajuda desta tela")} aria-expanded={helpFor === active.href} onClick={() => setHelpFor(helpFor === active.href ? "" : active.href)}><Icon name="help" /></button>
          <a className={`pn-live${paused ? " off" : ""}`} href={`/${restaurant.slug}`} target="_blank" rel="noopener"><i />{paused ? t("Pausado") : t("No ar")}</a>
        </header>
        {paused && (
          <div className="pn-billing off" role="alert">
            <span><b>{access === "expired" ? t("Seu período de teste terminou.") : t("Seu plano está pausado.")}</b> {t("O QR e os pedidos estão desativados para os clientes. Tudo o que você cadastrou continua salvo.")}</span>
            <a href={RANGO_CONTACT_URL} target="_blank" rel="noopener">{t("Ativar meu plano")}</a>
          </div>
        )}
        {access === "trial" && daysLeft !== null && daysLeft <= 14 && (
          <div className={`pn-billing${daysLeft <= 3 ? " soon" : ""}`}>
            <span><b>{t("Teste grátis:")}</b> {daysLeft === 0 ? t("termina hoje") : daysLeft === 1 ? t("falta 1 dia") : t("faltam {n} dias", { n: daysLeft })}.</span>
            <a href={RANGO_CONTACT_URL} target="_blank" rel="noopener">{t("Quero ativar")}</a>
          </div>
        )}
        {helpFor === active.href && (
          <div className="pn-helpbox"><p>{t(HELP[active.href])}</p><button type="button" className="pn-icon-btn" aria-label={t("Fechar")} onClick={() => setHelpFor("")}><Icon name="close" /></button></div>
        )}
        {/* la key reinicia la animación de entrada en cada sección */}
        <div key={path} className="pn-view on enter">{children}</div>
      </main>
    </div>
  );
}
