"use client";

import { useState, useTransition } from "react";
import type { ThemeId } from "@/lib/db/types";
import { setTheme } from "../actions";
import { Icon } from "../icons";

type T = { id: ThemeId; name: string; desc: string; pal: string[] };

export function ThemePicker({ current, slug, themes }: { current: ThemeId; slug: string; themes: T[] }) {
  const [selected, setSelected] = useState<ThemeId>(current);
  // solo se oculta mientras carga un tema nuevo (si arranca oculta, el onLoad puede llegar antes de React y queda en negro)
  const [loading, setLoading] = useState(false);
  const [pending, start] = useTransition();

  const pick = (id: ThemeId) => {
    if (id === selected) return;
    setLoading(true);
    setSelected(id);
  };
  const apply = () => start(async () => {
    await setTheme(selected);
    // recarga entera: el painel también cambia de colores y letras
    window.location.reload();
  });

  return (
    <div className="pn-split pn-theme-split">
      <div className="pn-card">
        <div className="pn-card-h"><h3>Tema da página</h3><small className="pn-hint">Seus clientes veem este estilo ao escanear o QR</small></div>
        <div className="pn-themes">
          {themes.map((t) => (
            <button key={t.id} className={`pn-theme${t.id === selected ? " on" : ""}`} onClick={() => pick(t.id)}>
              <span className="pn-sw">{t.pal.map((c) => <i key={c} style={{ background: c }} />)}</span>
              <b>{t.name}</b>
              <small>{t.desc}</small>
              {t.id === current && <em><Icon name="check" />Em uso</em>}
            </button>
          ))}
        </div>
        <div className="pn-apply">
          {selected === current
            ? <p className="pn-help">Toque em outro tema para ver como fica.</p>
            : <button className="pn-btn" onClick={apply} disabled={pending}><Icon name="check" /><span>{pending ? "Aplicando…" : `Usar o tema ${themes.find((t) => t.id === selected)?.name}`}</span></button>}
        </div>
      </div>
      <div className="pn-card pn-preview-card">
        <div className="pn-card-h"><h3>Prévia</h3><a className="pn-mini" href={`/${slug}?tema=${selected}&preview=1`} target="_blank" rel="noopener"><Icon name="eye" />Abrir</a></div>
        <div className="pn-phone">
          <iframe
            key={selected}
            title="Prévia da página do cliente"
            src={`/${slug}?tema=${selected}&preview=1`}
            className={loading ? "loading" : ""}
            onLoad={() => setLoading(false)}
          />
        </div>
      </div>
    </div>
  );
}
