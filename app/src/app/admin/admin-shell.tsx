"use client";

import { LangPicker, useT } from "@/components/lang";
import { ModePicker } from "@/components/mode";
import { EnterReveal } from "@/components/enter-reveal";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState, type ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { useCollapsed } from "@/components/side-state";
import { Tour, type TourStep } from "@/components/tour";
import "@/components/tabbar.css";
import { Icon, type IconName } from "../painel/(app)/icons";

const NAV: { href: string; icon: IconName; label: string }[] = [
  { href: "/admin", icon: "grid", label: "Restaurantes" },
  { href: "/admin/novo", icon: "plus", label: "Novo restaurante" },
];

const STEPS: TourStep[] = [
  { title: "Superadmin do Rango", body: "Daqui você cria os restaurantes, manda o acesso para os donos e controla o teste e o plano de cada um." },
  { target: '[data-tour="/admin/novo"]', title: "1. Crie o restaurante", body: "Só o básico: nome, dono e e-mail. Começa um teste grátis de 7 dias." },
  { target: '[data-tour="invite"]', title: "2. Mande o link de acesso", body: "O dono recebe um link para criar a própria senha. Mande por WhatsApp ou e-mail. Se perder, gere outro aqui." },
  { target: '[data-tour="billing"]', title: "3. Teste e plano", body: "Ative quando pagar, dê mais 7 dias de teste, pause ou mude entre Cardápio e Garçom." },
  { target: '[data-tour="painel"]', title: "Entrar como o restaurante", body: "Abra o painel de qualquer restaurante para ajudar a configurar." },
  { target: '[data-tour="help"]', title: "Sempre aqui", body: "Este tutorial fica em \"Como funciona\"." },
];

export function AdminShell({ email, userId, children }: { email: string; userId: string; children: ReactNode }) {
  const t = useT();
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, toggleCollapsed] = useCollapsed();
  const [tour, setTour] = useState(false);
  const active = NAV.find((n) => n.href === path) ?? NAV[0];
  const isMobile = () => matchMedia("(max-width: 959px)").matches;
  const tourPrepare = useCallback(() => { if (isMobile()) setDrawer(true); }, []);
  const tourClose = useCallback(() => { setTour(false); if (isMobile()) setDrawer(false); }, []);

  return (
    <div className={`pn panel-app admin-app${drawer ? " drawer" : ""}${collapsed ? " collapsed" : ""}`}>
      <aside className="pn-side" aria-label={t("Menu do superadmin")}>
        <div className="pn-rango">
          <span className="pn-rango-mark"><LogoMark size={30} /></span>
          <span className="pn-rango-word">{t("rango")}</span>
          <button className="pn-collapse" onClick={toggleCollapsed} aria-label={collapsed ? t("Abrir barra lateral") : t("Recolher barra lateral")}><Icon name="chevron" /></button>
          <button className="pn-close" aria-label={t("Fechar menu")} onClick={() => setDrawer(false)}><Icon name="close" /></button>
        </div>
        <div className="pn-brand">
          <span className="pn-logo"><Icon name="key" className="size-5" /></span>
          <span className="pn-brand-t"><b>{t("Superadmin")}</b><small>{t("Gestão dos restaurantes")}</small></span>
        </div>
        <nav className="pn-nav">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`pn-link adm-link${n === active ? " on" : ""}`} onClick={() => setDrawer(false)} data-tip={t(n.label)} data-tour={n.href}>
              <span className="pn-ic"><Icon name={n.icon} /></span><span>{t(n.label)}</span>
            </Link>
          ))}
        </nav>
        <div className="pn-side-foot">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga completa: el painel trae el tema del restaurante */}
          <a className="pn-link" href="/painel" data-tip={t("Painel dos restaurantes")} data-tour="painel"><span className="pn-ic"><Icon name="ext" /></span><span>{t("Painel dos restaurantes")}</span></a>
          <button className="pn-link pn-help-btn" type="button" data-tip={t("Como funciona")} data-tour="help" onClick={() => setTour(true)}><span className="pn-ic"><Icon name="help" /></span><span>{t("Como funciona")}</span></button>
          <form action="/painel/sair" method="post"><button className="pn-link" type="submit" data-tip={t("Sair")}><span className="pn-ic"><Icon name="out" /></span><span>{t("Sair")}</span></button></form>
          <LangPicker className="pn-lang block" />
          <ModePicker className="pn-lang block" />
          <small className="pn-email">{email}</small>
        </div>
      </aside>
      <div className="pn-scrim" onClick={() => setDrawer(false)} />
      <EnterReveal />
      <Tour steps={STEPS} scope="admin" user={userId} open={tour} prepare={tourPrepare} onClose={tourClose} />

      <nav className="tabbar" aria-label={t("Seções")}>
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`tabbar-i${n === active ? " on" : ""}`}><Icon name={n.icon} /><span>{n === NAV[0] ? t("Restaurantes") : t("Novo")}</span></Link>
        ))}
        <button type="button" className="tabbar-i" onClick={() => setTour(true)}><Icon name="help" /><span>{t("Ajuda")}</span></button>
        <button type="button" className={`tabbar-i${drawer ? " on" : ""}`} onClick={() => setDrawer(true)}><Icon name="burger" /><span>{t("Mais")}</span></button>
      </nav>

      <main className="pn-main has-tabbar">
        <header className="pn-top">
          <button className="pn-burger" aria-label={t("Abrir menu")} onClick={() => setDrawer(true)}><Icon name="burger" /></button>
          <div className="pn-top-t"><small>{t("Superadmin")}</small><h1 className="pn-title">{t(active.label)}</h1></div>
        </header>
        <div key={path} className="pn-view on enter">{children}</div>
      </main>
    </div>
  );
}
