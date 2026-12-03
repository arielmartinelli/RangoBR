"use client";

import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./dialog.css";

/**
 * Reemplazo con estilo de confirm() y prompt() del navegador. Se usan igual, pero devuelven una promesa:
 *   if (await confirmDialog("¿Borrar?", { danger: true })) …
 *   const v = await promptDialog("Nueva senha:", { minLength: 6 });
 * No hace falta montar nada: cada llamada abre su propia ventanita y la saca al cerrarse.
 */
type Opts = { title?: string; ok?: string; cancel?: string; danger?: boolean };
type PromptOpts = Opts & { value?: string; placeholder?: string; minLength?: number; readOnly?: boolean };

const es = () => typeof document !== "undefined" && /(?:^|;\s*)rango_lang=es/.test(document.cookie);
const L = () => (es() ? { ok: "Aceptar", cancel: "Cancelar", yes: "Sí, seguir", copy: "Copiar", copied: "¡Copiado!", close: "Cerrar", min: "Mínimo {n} caracteres" }
  : { ok: "Ok", cancel: "Cancelar", yes: "Sim, continuar", copy: "Copiar", copied: "Copiado!", close: "Fechar", min: "Mínimo {n} caracteres" });

function open<T>(render: (done: (v: T) => void) => React.ReactNode): Promise<T> {
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (v: T) => { resolve(v); setTimeout(() => { root.unmount(); host.remove(); }, 180); };
    root.render(render(done));
  });
}

function Frame({ onCancel, children, closing }: { onCancel: () => void; children: React.ReactNode; closing: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onCancel]);
  return (
    <div className={`dlg-wrap${closing ? " out" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div className="dlg" role="alertdialog" aria-modal="true">{children}</div>
    </div>
  );
}

function ConfirmBox({ message, o, done }: { message: string; o: Opts; done: (v: boolean) => void }) {
  const [closing, setClosing] = useState(false);
  const end = (v: boolean) => { setClosing(true); done(v); };
  const l = L();
  return (
    <Frame onCancel={() => end(false)} closing={closing}>
      <span className={`dlg-ic${o.danger ? " danger" : ""}`} aria-hidden>{o.danger ? "!" : "?"}</span>
      {o.title && <h3>{o.title}</h3>}
      <p>{message}</p>
      <div className="dlg-foot">
        <button type="button" className="dlg-btn ghost" onClick={() => end(false)}>{o.cancel ?? l.cancel}</button>
        <button type="button" className={`dlg-btn${o.danger ? " danger" : ""}`} onClick={() => end(true)} autoFocus>{o.ok ?? l.yes}</button>
      </div>
    </Frame>
  );
}

function PromptBox({ message, o, done }: { message: string; o: PromptOpts; done: (v: string | null) => void }) {
  const [closing, setClosing] = useState(false);
  const [v, setV] = useState(o.value ?? "");
  const [copied, setCopied] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, []);
  const end = (x: string | null) => { setClosing(true); done(x); };
  const l = L();
  const short = !o.readOnly && o.minLength ? v.trim().length < o.minLength : false;
  return (
    <Frame onCancel={() => end(null)} closing={closing}>
      {o.title && <h3>{o.title}</h3>}
      <form onSubmit={(e) => { e.preventDefault(); if (o.readOnly) return; if (!short) end(v); }}>
        <label className="dlg-label">{message}
          <input ref={input} value={v} readOnly={o.readOnly} placeholder={o.placeholder} onChange={(e) => setV(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} />
        </label>
        {!o.readOnly && o.minLength ? <small className={`dlg-hint${short && v ? " bad" : ""}`}>{l.min.replace("{n}", String(o.minLength))}</small> : null}
        <div className="dlg-foot">
          {o.readOnly ? <>
            <button type="button" className="dlg-btn ghost" onClick={() => end(null)}>{l.close}</button>
            <button type="button" className="dlg-btn" onClick={async () => { input.current?.select(); try { await navigator.clipboard.writeText(v); } catch { document.execCommand?.("copy"); } setCopied(true); }}>{copied ? l.copied : l.copy}</button>
          </> : <>
            <button type="button" className="dlg-btn ghost" onClick={() => end(null)}>{o.cancel ?? l.cancel}</button>
            <button className="dlg-btn" disabled={short}>{o.ok ?? l.ok}</button>
          </>}
        </div>
      </form>
    </Frame>
  );
}

export const confirmDialog = (message: string, o: Opts = {}) => open<boolean>((done) => <ConfirmBox message={message} o={o} done={done} />);
export const promptDialog = (message: string, o: PromptOpts = {}) => open<string | null>((done) => <PromptBox message={message} o={o} done={done} />);
/** cuando el portapapeles no deja copiar: muestra el texto seleccionado para copiarlo a mano */
export const copyDialog = (message: string, text: string) => promptDialog(message, { value: text, readOnly: true }).then(() => undefined);
