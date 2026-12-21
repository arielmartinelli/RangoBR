"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { RANGO_CONTACT_URL } from "@/lib/billing";
import { DICT, type Lang } from "./i18n";

const DEMO = "/boteco-da-vila";
const THEMES = [
  { id: "boteco", name: "Boteco", pal: ["#1D4E89", "#F6EFE3", "#E2A72E", "#C2452D"], desc: { pt: "Azulejo, retro e acolhedor", es: "Azulejo, retro y cálido" } },
  { id: "tropical", name: "Tropical", pal: ["#0E8A4F", "#FFB627", "#FF5D73", "#5B2A86"], desc: { pt: "Colorido e divertido", es: "Colorido y divertido" } },
  { id: "gala", name: "Gala", pal: ["#F6F1E7", "#A88A52", "#1A1714", "#8E2B3A"], desc: { pt: "Elegante, marfim e dourado", es: "Elegante, marfil y dorado" } },
  { id: "madrugada", name: "Madrugada", pal: ["#121110", "#E8A33D", "#B8693D", "#EFE6D6"], desc: { pt: "Escuro, para bares", es: "Oscuro, para bares" } },
] as const;
// capturas del modo demo (public/landing)
const SHOTS = [
  { id: "garcom", w: 780, h: 1560, sizes: "(min-width: 960px) 330px, 80vw" },
  { id: "cozinha", w: 1600, h: 900, sizes: "(min-width: 960px) 780px, 100vw" },
  { id: "painel", w: 1600, h: 900, sizes: "(min-width: 960px) 780px, 100vw" },
] as const;
type ThemeId = (typeof THEMES)[number]["id"];

const ICONS = [
  '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  '<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.5 12.5a9.5 9.5 0 0 1 13 0"/><path d="M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.2" r="1"/>',
  '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
];
const Svg = ({ d, className }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden dangerouslySetInnerHTML={{ __html: d }} />
);
type CSSVars = React.CSSProperties & Record<`--${string}`, number | string>;
/** cada palabra sube desde abajo de su línea (los títulos aparecen palabra por palabra) */
const Words = ({ text, from = 0 }: { text: string; from?: number }) => (
  <>
    {text.split(" ").map((w, i) => (
      <span key={i}>
        <span className="w" style={{ "--w": from + i } as CSSVars}><span>{w}</span></span>{" "}
      </span>
    ))}
  </>
);

const Arrow = () => <Svg d='<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>' className="btn-arrow" />;

export function Landing({ initialLang }: { initialLang: Lang }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [theme, setTheme] = useState<ThemeId>("boteco");
  const [frameReady, setFrameReady] = useState(true);
  // celular: menú con las secciones, entrar y el idioma
  const [menu, setMenu] = useState(false);
  const t = DICT[lang];

  const changeLang = (l: Lang) => {
    setLang(l);
    document.documentElement.lang = l === "pt" ? "pt-BR" : "es";
    document.cookie = `rango_lang=${l}; path=/; max-age=31536000; samesite=lax`;
  };
  const changeTheme = (id: ThemeId) => {
    if (id === theme) return;
    setFrameReady(false);
    setTheme(id);
  };

  const mainRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const stepsRef = useRef<HTMLOListElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  // efectos atados al scroll: barra de progreso, header compacto, parallax del hero y los pasos que se encienden
  useEffect(() => {
    const main = mainRef.current, hero = heroRef.current, steps = stepsRef.current, bar = barRef.current;
    if (!main || !hero || !steps || !bar) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, lastScrolled = "", lastLit = -1;
    const update = () => {
      raf = 0;
      const y = scrollY, vh = innerHeight;
      const max = document.documentElement.scrollHeight - vh;
      bar.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      const scrolled = y > 8 ? "1" : "0";
      if (scrolled !== lastScrolled) { main.dataset.scrolled = scrolled; lastScrolled = scrolled; }
      if (reduce) return;
      hero.style.setProperty("--hero", Math.min(1, Math.max(0, y / (vh * 0.9))).toFixed(3));
      // la línea de los pasos avanza mientras la sección cruza la pantalla
      const r = steps.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.8 - r.top) / (r.height + vh * 0.25)));
      steps.style.setProperty("--line", p.toFixed(3));
      const lit = p <= 0.02 ? 0 : p < 0.5 ? 1 : p < 0.98 ? 2 : 3;
      if (lit !== lastLit) {
        steps.querySelectorAll(".step").forEach((el, i) => el.classList.toggle("lit", i < lit));
        lastLit = lit;
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); cancelAnimationFrame(raf); };
  }, []);

  // las secciones aparecen suavemente al bajar
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [lang]); // al cambiar de idioma puede haber nodos nuevos: se vuelven a observar

  return (
    <main className="landing" ref={mainRef}>
      <header className="lp-header">
        <div className="lp-wrap lp-header-in">
          <Link href="/" aria-label="Rango"><Logo size={34} /></Link>
          <nav className="lp-nav" aria-label="Menu">
            <a href="#como">{t.nav.how}</a>
            <a href="#estilos">{t.nav.styles}</a>
            <a href="#planos">{t.nav.plans}</a>
            <a href="#duvidas">{t.nav.faq}</a>
          </nav>
          <div className="lp-header-actions">
            <div className="lang" role="group" aria-label={t.langLabel} data-lang={lang}>
              <span className="lang-ind" />
              <button onClick={() => changeLang("pt")} aria-pressed={lang === "pt"}>PT</button>
              <button onClick={() => changeLang("es")} aria-pressed={lang === "es"}>ES</button>
            </div>
            <Link href="/painel/login" className="btn btn-quiet">{t.nav.login}</Link>
            <button className="lp-burger" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
              <Svg d={menu ? '<path d="M6 6l12 12M18 6 6 18"/>' : '<path d="M4 7h16M4 12h16M4 17h16"/>'} />
            </button>
          </div>
        </div>
        <span className="lp-progress" ref={barRef} aria-hidden />
        <div className={`lp-sheet${menu ? " open" : ""}`} onClick={() => setMenu(false)}>
          <nav className="lp-sheet-in" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            {([["#como", t.nav.how], ["#estilos", t.nav.styles], ["#planos", t.nav.plans], ["#duvidas", t.nav.faq]] as const).map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMenu(false)}>{label}<Arrow /></a>
            ))}
            <div className="lp-sheet-lang" role="group" aria-label={t.langLabel}>
              <span>{t.langLabel}</span>
              <button onClick={() => changeLang("pt")} aria-pressed={lang === "pt"}>🇧🇷 Português</button>
              <button onClick={() => changeLang("es")} aria-pressed={lang === "es"}>🇦🇷 Español</button>
            </div>
            <Link href="/painel/login" className="btn btn-primary btn-lg">{t.nav.login}</Link>
          </nav>
        </div>
      </header>

      <section className="lp-wrap hero" ref={heroRef}>
        <div className="hero-copy">
          <p className="pill hero-in" style={{ "--d": 0 } as React.CSSProperties}><span className="pill-dot" />{t.hero.badge}</p>
          <h1 className="hero-title hero-in" style={{ "--d": 1 } as React.CSSProperties}>
            <Words text={t.hero.title1} /><span className="hero-accent"><Words text={t.hero.title2} from={t.hero.title1.split(" ").length} /></span>
          </h1>
          <p className="hero-sub hero-in" style={{ "--d": 2 } as React.CSSProperties}>{t.hero.sub}</p>
          <div className="hero-ctas hero-in" style={{ "--d": 3 } as React.CSSProperties}>
            <a href={RANGO_CONTACT_URL} target="_blank" rel="noopener" className="btn btn-primary btn-lg">{t.hero.cta}<Arrow /></a>
            <a href={DEMO} className="btn btn-secondary btn-lg">{t.hero.cta2}</a>
          </div>
          <ul className="trust hero-in" style={{ "--d": 4 } as React.CSSProperties}>
            {t.hero.trust.map((x) => <li key={x}><Svg d='<path d="m5 12.5 4.5 4.5L19 7"/>' />{x}</li>)}
          </ul>
        </div>

        <div className="hero-demo hero-in" style={{ "--d": 2 } as React.CSSProperties}>
          <div className="hero-glow" />
          <div className="phone-par"><div className="phone">
            <iframe
              key={theme}
              src={`${DEMO}?tema=${theme}&preview=1`}
              title="Demonstração do Rango"
              className={frameReady ? "" : "loading"}
              onLoad={() => setFrameReady(true)}
            />
          </div></div>
          <div className="theme-pick" role="group" aria-label={t.hero.tryStyle}>
            <span className="theme-pick-label">{t.hero.tryStyle}</span>
            <div className="theme-pick-row">
              {THEMES.map((th) => (
                <button key={th.id} onClick={() => changeTheme(th.id)} aria-pressed={theme === th.id} className="theme-chip">
                  <span className="theme-dot" style={{ background: `conic-gradient(${th.pal[0]} 0 50%, ${th.pal[2]} 50% 100%)` }} />
                  {th.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="como" className="lp-wrap section">
        <div className="section-head" data-reveal>
          <h2><Words text={t.how.title} /></h2>
          <p>{t.how.sub}</p>
        </div>
        <ol className="steps" ref={stepsRef}>
          {t.how.steps.map((s, i) => (
            <li key={i} className="step" data-reveal style={{ "--d": i } as React.CSSProperties}>
              <span className="step-n">{i + 1}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section section-tint">
        <div className="lp-wrap">
          <div className="section-head" data-reveal><h2><Words text={t.features.title} /></h2></div>
          <div className="features">
            {t.features.items.map((f, i) => (
              <div key={i} className="feature" data-reveal style={{ "--d": i } as React.CSSProperties}>
                <span className="feature-ic"><Svg d={ICONS[i]} /></span>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-wrap section">
        <div className="section-head" data-reveal>
          <h2><Words text={t.inside.title} /></h2>
          <p>{t.inside.sub}</p>
        </div>
        <div className="shots">
          {SHOTS.map((x, i) => (
            <figure key={x.id} className={`shot shot-${x.id}`} data-reveal style={{ "--d": i } as CSSVars}>
              <Image src={`/landing/${x.id}.webp`} width={x.w} height={x.h} sizes={x.sizes} alt={`${t.inside.shots[i].t}: ${t.inside.shots[i].d}`} />
              <figcaption><b>{t.inside.shots[i].t}</b>{t.inside.shots[i].d}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="estilos" className="lp-wrap section">
        <div className="section-head" data-reveal>
          <h2><Words text={t.styles.title} /></h2>
          <p>{t.styles.sub}</p>
        </div>
        <div className="themes">
          {THEMES.map((th, i) => (
            <a key={th.id} href={`${DEMO}?tema=${th.id}&preview=1`} className="theme-card" data-reveal style={{ "--d": i } as React.CSSProperties}>
              <span className="theme-swatch">{th.pal.map((c, j) => <i key={c} style={{ background: c, "--i": j } as CSSVars} />)}</span>
              <span className="theme-card-t"><b>{th.name}</b><small>{th.desc[lang]}</small></span>
              <span className="theme-open">{t.styles.open}<Arrow /></span>
            </a>
          ))}
        </div>
      </section>

      <section id="planos" className="lp-wrap section">
        <div className="section-head" data-reveal><h2><Words text={t.plans.title} /></h2></div>
        <div className="plans">
          <div className="plan plan-main" data-reveal="left">
            <span className="plan-tag">{t.plans.available}</span>
            <h3>{t.plans.cardapio.name}</h3>
            <ul>{t.plans.cardapio.items.map((x, j) => <li key={x} style={{ "--i": j } as CSSVars}><Svg d='<path d="m5 12.5 4.5 4.5L19 7"/>' />{x}</li>)}</ul>
            <a href={DEMO} className="btn btn-primary">{t.plans.cardapio.cta}<Arrow /></a>
          </div>
          <div className="plan plan-dark" data-reveal="right" style={{ "--d": 1 } as React.CSSProperties}>
            <span className="plan-tag">{t.plans.available}</span>
            <h3>{t.plans.garcom.name}</h3>
            <ul>{t.plans.garcom.items.map((x, j) => <li key={x} style={{ "--i": j } as CSSVars}><Svg d='<path d="m5 12.5 4.5 4.5L19 7"/>' />{x}</li>)}</ul>
            <a href={`${DEMO}/m/demo-mesa-1`} className="btn btn-light">{t.plans.garcom.cta}<Arrow /></a>
          </div>
        </div>
      </section>

      <section id="duvidas" className="lp-wrap section section-narrow">
        <div className="section-head" data-reveal><h2><Words text={t.faq.title} /></h2></div>
        <div className="faq">
          {t.faq.items.map((f, i) => (
            <details key={i} data-reveal style={{ "--d": i } as CSSVars}>
              <summary>{f.q}<span className="faq-plus" aria-hidden /></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="lp-wrap section">
        <div className="final" data-reveal="zoom">
          <h2><Words text={t.final.title} /></h2>
          <p>{t.final.sub}</p>
          <a href={RANGO_CONTACT_URL} target="_blank" rel="noopener" className="btn btn-light btn-lg">{t.final.cta}<Arrow /></a>
          <a href={DEMO} className="final-link">{t.final.cta2}</a>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-in">
          <Logo size={26} />
          <span>{t.footer}</span>
          <a href="https://instagram.com/rango.cardapio" target="_blank" rel="noopener" className="lp-footer-login">Instagram</a>
          <Link href="/painel/login" className="lp-footer-login">{t.nav.login}</Link>
        </div>
      </footer>
    </main>
  );
}
