"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { RANGO_CONTACT_URL, type AccessState } from "@/lib/billing";
import { logout } from "../login/actions";
import { selectRestaurant } from "./actions";
import { Icon, type IconName } from "./icons";

type NavItem = { href: string; icon: IconName; label: string; garcom?: boolean; cashier?: boolean };
const ALL_NAV: NavItem[] = [
  { href: "/painel", icon: "grid", label: "Visão geral" },
  { href: "/painel/salao", icon: "table", label: "Salão", garcom: true, cashier: true },
  { href: "/painel/cardapio", icon: "menu", label: "Cardápio" },
  { href: "/painel/mesas", icon: "qr", label: "Mesas e QR", garcom: true },
  { href: "/painel/equipe", icon: "users", label: "Equipe e cozinha", garcom: true },
  { href: "/painel/links", icon: "link", label: "Links e Wi-Fi" },
  { href: "/painel/aparencia", icon: "palette", label: "Aparência" },
  { href: "/painel/qr", icon: "qr", label: "QR do local" },
];

type Props = {
  restaurant: { id: string; name: string; initials: string; slug: string; plan: string; status: string };
  restaurants: { id: string; name: string }[];
  /** prueba / activo / prueba vencida / pausado (lib/billing.ts) */
  access: AccessState;
  daysLeft: number | null;
  email: string;
  isAdmin: boolean;
  role: string;
  children: ReactNode;
};

export function PanelShell({ restaurant, restaurants, access, daysLeft, email, isAdmin, role, children }: Props) {
  const paused = access === "expired" || access === "past_due" || access === "canceled";
  const garcom = restaurant.plan === "garcom";
  // el caixa solo ve el salão; las secciones del Garçom solo aparecen con ese plan
  const NAV = ALL_NAV.filter((n) => (!n.garcom || garcom) && (role !== "cashier" || n.cashier) && !(garcom && n.href === "/painel/qr"));
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const ind = useRef<HTMLSpanElement>(null);
  const [, start] = useTransition();
  const active = NAV.find((n) => (n.href === "/painel" ? path === "/painel" : path.startsWith(n.href))) ?? NAV[0];

  // el indicador de la barra lateral se desliza hasta la opción activa
  const moveInd = () => {
    const on = nav.current?.querySelector<HTMLElement>(".pn-link.on");
    if (!on || !ind.current) return;
    ind.current.style.transform = `translateY(${on.offsetTop}px)`;
    ind.current.style.height = `${on.offsetHeight}px`;
  };
  useLayoutEffect(moveInd, [path]);
  useEffect(() => {
    addEventListener("resize", moveInd);
    return () => removeEventListener("resize", moveInd);
  }, []);

  return (
    <div className={`pn panel-app${drawer ? " drawer" : ""}`}>
      <aside className="pn-side" aria-label="Menu do painel">
        <div className="pn-brand">
          <span className="pn-logo">{restaurant.initials || restaurant.name.slice(0, 2)}</span>
          <span className="pn-brand-t"><b>{restaurant.name}</b><small>{restaurant.plan === "garcom" ? "Rango Garçom" : "Rango Cardápio"}{access === "trial" ? " · teste" : paused ? " · pausado" : ""}</small></span>
          <button className="pn-close" aria-label="Fechar menu" onClick={() => setDrawer(false)}><Icon name="close" /></button>
        </div>

        {restaurants.length > 1 && (
          <select className="pn-select" value={restaurant.id} onChange={(e) => start(async () => {
            await selectRestaurant(e.target.value);
            // recarga entera: cada restaurante tiene su tema, y React no saca la hoja de estilos del anterior
            window.location.reload();
          })} aria-label="Restaurante">
            {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}

        <nav className="pn-nav" ref={nav}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`pn-link${n === active ? " on" : ""}`} onClick={() => setDrawer(false)}>
              <span className="pn-ic"><Icon name={n.icon} /></span><span>{n.label}</span>
            </Link>
          ))}
          <span className="pn-nav-ind" ref={ind} />
        </nav>

        <div className="pn-side-foot">
          {garcom && <a className="pn-link" href="/garcom" target="_blank" rel="noopener"><span className="pn-ic"><Icon name="bell" /></span><span>App do garçom</span></a>}
          {garcom && role !== "cashier" && <a className="pn-link" href="/cozinha" target="_blank" rel="noopener"><span className="pn-ic"><Icon name="flame" /></span><span>Tela da cozinha</span></a>}
          <a className="pn-link" href={`/${restaurant.slug}`} target="_blank" rel="noopener"><span className="pn-ic"><Icon name="ext" /></span><span>Ver página do cliente</span></a>
          {/* <a> y no <Link>: carga completa para no arrastrar los estilos del tema al superadmin */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          {isAdmin && <a className="pn-link" href="/admin"><span className="pn-ic"><Icon name="grid" /></span><span>Superadmin</span></a>}
          <form action={logout}>
            <button className="pn-link" type="submit"><span className="pn-ic"><Icon name="out" /></span><span>Sair</span></button>
          </form>
          <small className="pn-email">{email}</small>
        </div>
      </aside>
      <div className="pn-scrim" onClick={() => setDrawer(false)} />

      <main className="pn-main">
        <header className="pn-top">
          <button className="pn-burger" aria-label="Abrir menu" onClick={() => setDrawer(true)}><Icon name="burger" /></button>
          <div className="pn-top-t"><small>{restaurant.name}</small><h1 className="pn-title">{active.label}</h1></div>
          <a className={`pn-live${paused ? " off" : ""}`} href={`/${restaurant.slug}`} target="_blank" rel="noopener"><i />{paused ? "Pausado" : "No ar"}</a>
        </header>
        {paused && (
          <div className="pn-billing off" role="alert">
            <span><b>{access === "expired" ? "Seu período de teste terminou." : "Seu plano está pausado."}</b> O QR e os pedidos estão desativados para os clientes. Tudo o que você cadastrou continua salvo.</span>
            <a href={RANGO_CONTACT_URL} target="_blank" rel="noopener">Ativar meu plano</a>
          </div>
        )}
        {access === "trial" && daysLeft !== null && daysLeft <= 14 && (
          <div className={`pn-billing${daysLeft <= 3 ? " soon" : ""}`}>
            <span><b>Teste grátis:</b> {daysLeft === 0 ? "termina hoje" : daysLeft === 1 ? "falta 1 dia" : `faltam ${daysLeft} dias`}.</span>
            <a href={RANGO_CONTACT_URL} target="_blank" rel="noopener">Quero ativar</a>
          </div>
        )}
        {/* la key reinicia la animación de entrada en cada sección */}
        <div key={path} className="pn-view on enter">{children}</div>
      </main>
    </div>
  );
}
