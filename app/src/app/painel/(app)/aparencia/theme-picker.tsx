"use client";

import { useT } from "@/components/lang";
import { useState, useTransition } from "react";
import type { ThemeId } from "@/lib/db/types";
import { setTheme } from "../actions";
import { Icon } from "../icons";
import { OFFLINE_MSG } from "@/components/safe-action";

type T = { id: ThemeId; name: string; desc: string; pal: string[] };

export function ThemePicker({ current, slug, themes }: { current: ThemeId; slug: string; themes: T[] }) {
  const t = useT();
  const [selected, setSelected] = useState<ThemeId>(current);
  // solo se oculta mientras carga un tema nuevo (si arranca oculta, el onLoad puede llegar antes de React y queda en negro)
  const [loading, setLoading] = useState(false);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);

  const pick = (id: ThemeId) => {
    if (id === selected) return;
    setLoading(true);
    setSelected(id);
  };
  const apply = () => start(async () => {
    try { await setTheme(selected); } catch (e) { console.error(e); setFailed(true); return; }
    // recarga entera: el painel también cambia de colores y letras
    window.location.reload();
  });

  return (
    <div className="pn-split pn-theme-split">
      <div className="pn-card">
        <div className="pn-card-h"><h3>{t("Tema da página")}</h3><small className="pn-hint">{t("Seus clientes veem este estilo ao escanear o QR")}</small></div>
        {failed && <p className="pn-error" role="alert">{t(OFFLINE_MSG)}</p>}
        <div className="pn-themes">
          {themes.map((th) => (
            <button key={th.id} className={`pn-theme${th.id === selected ? " on" : ""}`} onClick={() => pick(th.id)}>
              <span className="pn-sw">{th.pal.map((c) => <i key={c} style={{ background: c }} />)}</span>
              <b>{th.name}</b>
              <small>{t(th.desc)}</small>
              {th.id === current && <em><Icon name="check" />{t("Em uso")}</em>}
            </button>
          ))}
        </div>
        <div className="pn-apply">
          {selected === current
            ? <p className="pn-help">{t("Toque em outro tema para ver como fica.")}</p>
            : <button className="pn-btn" onClick={apply} disabled={pending}><Icon name="check" /><span>{pending ? t("Aplicando…") : t("Usar o tema {n}", { n: themes.find((th) => th.id === selected)?.name ?? "" })}</span></button>}
        </div>
      </div>
      <div className="pn-card pn-preview-card">
        <div className="pn-card-h"><h3>{t("Prévia")}</h3><a className="pn-mini" href={`/${slug}?tema=${selected}&preview=1`} target="_blank" rel="noopener"><Icon name="eye" />{t("Abrir")}</a></div>
        <div className="pn-phone">
          <iframe
            key={selected}
            title={t("Prévia da página do cliente")}
            src={`/${slug}?tema=${selected}&preview=1`}
            className={loading ? "loading" : ""}
            onLoad={() => setLoading(false)}
          />
        </div>
      </div>
    </div>
  );
}
