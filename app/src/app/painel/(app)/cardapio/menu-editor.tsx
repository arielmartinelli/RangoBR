"use client";

import { useT } from "@/components/lang";
import { confirmDialog, promptDialog } from "@/components/dialog";
import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { OFFLINE_MSG, safeAction } from "@/components/safe-action";
import type { Category, Product } from "@/lib/db/types";
import type { OptionGroup } from "@/lib/options";
import { addCategory, deleteCategory, deleteProduct, moveCategory, moveProduct, renameCategory, saveProduct, sortProducts, toggleProduct, type FormState } from "../actions";
import { Icon, type IconName } from "../icons";
import { useToast } from "../toast";
import { OptionsEditor } from "./options-editor";

const fmt = (c: number) => "R$ " + (c / 100).toFixed(2).replace(".", ",");
const priceInput = (c: number) => (c / 100).toFixed(2).replace(".", ",");

/** achica la foto en el navegador (máx. 1000 px, JPEG) para que suba rápido, no pese en el celular del cliente y sirva para la vista previa de WhatsApp */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, 1000 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}

export function MenuEditor({ categories, products }: { categories: Category[]; products: Product[] }) {
  const t = useT();
  const toast = useToast();
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [, start] = useTransition();
  const [catState, catAction, catPending] = useActionState<FormState, FormData>(safeAction(addCategory), {});
  const catForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (catState.ok) { catForm.current?.reset(); toast.show(t("Categoria criada")); }
    if (catState.error) toast.show(t(catState.error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catState]);

  // cambios que se ven al toque; si el servidor no los toma (sin internet), React vuelve a lo que estaba
  const [shown, patch] = useOptimistic(products, (list: Product[], p: { id: string; available: boolean } | { ids: string[] }) => {
    if ("ids" in p) { const at = new Map(p.ids.map((id, i) => [id, i])); return [...list].sort((a, b) => (at.has(a.id) && at.has(b.id) ? at.get(a.id)! - at.get(b.id)! : 0)); }
    return list.map((x) => (x.id === p.id ? { ...x, available: p.available } : x));
  });
  const run = (fn: () => Promise<unknown>, msg?: string, now?: Parameters<typeof patch>[0]) => start(async () => {
    if (now) patch(now);
    try { await fn(); if (msg) toast.show(t(msg)); }
    catch (e) { console.error(e); toast.show(t(OFFLINE_MSG)); }
  });

  return (
    <>
      <div className="pn-card pn-toolbar">
        <form ref={catForm} action={catAction} className="pn-inline-form">
          <input name="name" placeholder={t("Nova categoria (ex.: Sobremesas)")} maxLength={40} aria-label={t("Nome da nova categoria")} />
          <button className="pn-mini" disabled={catPending}><Icon name="plus" />{t("Categoria")}</button>
        </form>
        <button className="pn-btn" onClick={() => setEditing("new")} disabled={!categories.length}><Icon name="plus" /><span>{t("Novo item")}</span></button>
      </div>

      {!categories.length && <div className="pn-card pn-empty">{t("Crie a primeira categoria para começar o cardápio.")}</div>}

      {categories.map((c, ci) => {
        const items = shown.filter((p) => p.category_id === c.id);
        return (
          <section key={c.id} className="pn-card pn-cat">
            <div className="pn-cat-h">
              <input
                className="pn-cat-name"
                defaultValue={c.name}
                aria-label={t("Nome da categoria")}
                onBlur={(e) => { if (e.target.value.trim() && e.target.value !== c.name) run(() => renameCategory(c.id, e.target.value), "Categoria renomeada"); }}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
              />
              <span className="pn-count">{t(items.length === 1 ? "1 item" : "{n} itens", { n: items.length })}</span>
              <RowMenu label={t("Opções da categoria {c}", { c: c.name })} actions={[
                { icon: "edit", text: t("Renomear"), on: () => { void promptDialog(t("Nome da categoria"), { title: t("Renomear categoria"), value: c.name, ok: t("Salvar") }).then((v) => { if (v?.trim() && v.trim() !== c.name) run(() => renameCategory(c.id, v.trim()), "Categoria renomeada"); }); } },
                { icon: "up", text: t("Subir"), off: ci === 0, on: () => run(() => moveCategory(c.id, -1)) },
                { icon: "down", text: t("Descer"), off: ci === categories.length - 1, on: () => run(() => moveCategory(c.id, 1)) },
                { icon: "trash", text: t("Apagar"), danger: true, on: () => { void confirmDialog(t(items.length ? "Apagar a categoria \"{c}\" e os {n} itens dela? Não dá para desfazer." : "Apagar a categoria \"{c}\"? Não dá para desfazer.", { c: c.name, n: items.length }), { danger: true }).then((ok) => { if (ok) run(() => deleteCategory(c.id), "Categoria apagada"); }); } },
              ]} />
            </div>
            {items.length === 0 && <p className="pn-empty-row">{t("Nenhum item nesta categoria.")}</p>}
            <SortList ids={items.map((p) => p.id)} onSort={(ids) => run(() => sortProducts(ids), undefined, { ids })}>
              {(handle) => items.map((p, pi) => (
                <div key={p.id} data-sort={p.id} className={`pn-prod${p.available ? "" : " off"}`}>
                  <button type="button" className="pn-drag" aria-label={t("Mover {p}: arraste, ou use as setas para cima e para baixo", { p: p.name })} {...handle(p.id)}><Icon name="drag" /></button>
                  <button type="button" className="pn-prod-open" onClick={() => setEditing(p)} aria-label={t("Editar {p}", { p: p.name })}>
                    {p.photo_url ? <img src={p.photo_url} alt="" /> : <span className="pn-noimg"><Icon name="image" /></span>}
                    <span className="pn-prod-t">
                      <b>{p.name}{p.tag && <em className="pn-tag">{p.tag}</em>}</b>
                      <small>{fmt(p.price_cents)}{p.description ? ` · ${p.description}` : ""}</small>
                    </span>
                  </button>
                  <label className="sw" title={p.available ? t("Disponível") : t("Esgotado")}>
                    <input type="checkbox" checked={p.available} aria-label={t("{p} disponível", { p: p.name })} onChange={(e) => { const available = e.target.checked; run(() => toggleProduct(p.id, available), available ? t("{p} disponível", { p: p.name }) : t("{p} marcado como esgotado", { p: p.name }), { id: p.id, available }); }} />
                    <i />
                  </label>
                  <RowMenu label={t("Opções de {p}", { p: p.name })} actions={[
                    { icon: "edit", text: t("Editar"), on: () => setEditing(p) },
                    { icon: "up", text: t("Subir"), off: pi === 0, on: () => run(() => moveProduct(p.id, -1)) },
                    { icon: "down", text: t("Descer"), off: pi === items.length - 1, on: () => run(() => moveProduct(p.id, 1)) },
                    { icon: "trash", text: t("Apagar"), danger: true, on: () => { void confirmDialog(t("Apagar \"{p}\"? Não dá para desfazer.", { p: p.name }), { danger: true }).then((ok) => { if (ok) run(() => deleteProduct(p.id), "Item apagado"); }); } },
                  ]} />
                </div>
              ))}
            </SortList>
          </section>
        );
      })}

      {editing && (
        <ProductDialog
          key={editing === "new" ? "new" : editing.id}
          product={editing === "new" ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); toast.show(msg); }}
        />
      )}
      {toast.node}
    </>
  );
}

type RowAction = { icon: IconName; text: string; on: () => void; off?: boolean; danger?: boolean };
/** botón "⋯" con las acciones de una fila: borrar ya no queda pegado a editar */
function RowMenu({ label, actions }: { label: string; actions: RowAction[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [open]);
  const onKey = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape" || e.key === "Tab") { setOpen(false); box.current?.querySelector("button")?.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const list = [...box.current!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')];
    list[(list.indexOf(document.activeElement as HTMLButtonElement) + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus();
  };
  return (
    <div className="pn-menu" ref={box} onKeyDown={onKey}>
      <button type="button" className="pn-icon-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="dots" /></button>
      {open && (
        <div className="pn-menu-list" role="menu">
          {actions.map((a) => <button key={a.text} type="button" role="menuitem" className={a.danger ? "danger" : ""} disabled={a.off} onClick={() => { setOpen(false); a.on(); }}><Icon name={a.icon} />{a.text}</button>)}
        </div>
      )}
    </div>
  );
}

/** ordenar arrastrando (dedo o mouse) o con las flechas del teclado sobre la manija */
function SortList({ ids, onSort, children }: { ids: string[]; onSort: (ids: string[]) => void; children: (handle: (id: string) => Record<string, unknown>) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; y: number; from: number; to: number; rows: HTMLElement[]; mids: number[]; h: number } | null>(null);
  const clear = () => { drag.current?.rows.forEach((x) => { x.style.transform = ""; x.classList.remove("dragging"); }); box.current?.classList.remove("sorting"); drag.current = null; };
  const handle = (id: string) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || !box.current) return;
      const rows = [...box.current.querySelectorAll<HTMLElement>("[data-sort]")], from = ids.indexOf(id);
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id, y: e.pageY, from, to: from, rows, mids: rows.map((x) => { const q = x.getBoundingClientRect(); return q.top + q.height / 2; }), h: rows[from].offsetHeight };
      rows[from].classList.add("dragging"); box.current.classList.add("sorting");
    },
    onPointerMove: (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dy = e.pageY - d.y, mid = d.mids[d.from] + dy;
      d.to = d.mids.filter((m, i) => i !== d.from && m < mid).length;
      d.rows.forEach((x, i) => {
        const shift = i === d.from ? dy : i > d.from && i <= d.to ? -d.h : i < d.from && i >= d.to ? d.h : 0;
        x.style.transform = shift ? `translateY(${shift}px)` : "";
      });
    },
    onPointerUp: () => {
      const d = drag.current;
      clear();
      if (!d || d.to === d.from) return;
      const next = ids.filter((x) => x !== d.id);
      next.splice(d.to, 0, d.id);
      onSort(next);
    },
    onPointerCancel: clear,
    onKeyDown: (e: KeyboardEvent) => {
      const dir = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0, i = ids.indexOf(id), j = i + dir;
      if (!dir) return;
      e.preventDefault();
      if (j < 0 || j >= ids.length) return;
      const next = [...ids];
      [next[i], next[j]] = [next[j], next[i]];
      onSort(next);
    },
  });
  return <div ref={box}>{children(handle)}</div>;
}

function ProductDialog({ product, categories, onClose, onSaved }: { product: Product | null; categories: Category[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const t = useT();
  const dlg = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState(product?.photo_url ?? "");
  const [removed, setRemoved] = useState(false);
  const fileRef = useRef<File | null>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    if (fileRef.current) fd.set("photo", await shrink(fileRef.current));
    else fd.delete("photo");
    return safeAction(saveProduct)(prev, fd);
  }, {});

  useEffect(() => { dlg.current?.showModal(); }, []);
  // al volver un error, el formulario se rearma con lo que la persona había puesto
  const options = (() => { try { return state.values?.options ? (JSON.parse(state.values.options) as OptionGroup[]) : product?.options ?? []; } catch { return product?.options ?? []; } })();
  const val = (k: string, d: string | undefined) => state.values?.[k] ?? d;
  const handled = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!state.ok || handled.current === state.at) return;
    handled.current = state.at;
    onSaved(product ? t("Item atualizado") : t("Item criado"));
  }, [state, product, onSaved, t]);

  const close = () => {
    const d = dlg.current;
    if (!d) return onClose();
    d.classList.add("closing");
    setTimeout(onClose, 180);
  };

  return (
    <dialog ref={dlg} className="pn-dialog" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === dlg.current) close(); }}>
      <form key={state.at ?? 0} action={action} className="pn-form">
        <div className="pn-card-h"><h3>{product ? t("Editar item") : t("Novo item")}</h3><button type="button" className="pn-icon-btn" aria-label={t("Fechar")} onClick={close}><Icon name="close" /></button></div>
        {product && <input type="hidden" name="id" value={product.id} />}
        <input type="hidden" name="photo_url" value={removed ? "" : product?.photo_url ?? ""} />
        {removed && <input type="hidden" name="remove_photo" value="1" />}

        <div className="pn-photo">
          {preview ? <img src={preview} alt="" /> : <span className="pn-noimg big"><Icon name="image" /></span>}
          <div>
            <label className="pn-mini pn-file">
              {preview ? t("Trocar foto") : t("Escolher foto")}
              <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                fileRef.current = f;
                if (f) { setPreview(URL.createObjectURL(f)); setRemoved(false); }
              }} />
            </label>
            {preview && <button type="button" className="pn-link-btn" onClick={() => { setPreview(""); setRemoved(true); fileRef.current = null; }}>{t("Tirar foto")}</button>}
            <small>{t("JPG, PNG ou WebP. A gente reduz o tamanho sozinho.")}</small>
          </div>
        </div>

        <label><span>{t("Nome")}</span><input name="name" required maxLength={80} defaultValue={val("name", product?.name)} placeholder={t("Ex.: Pastel de queijo")} /></label>
        <label><span>{t("Descrição")}</span><input name="description" maxLength={240} defaultValue={val("description", product?.description)} placeholder={t("Ingredientes, tamanho, para quantas pessoas…")} /></label>
        <div className="pn-form-2">
          <label><span>{t("Preço (R$)")}</span><input name="price" inputMode="decimal" required defaultValue={val("price", product ? priceInput(product.price_cents) : "")} placeholder="39,90" /></label>
          <label><span>{t("Categoria")}</span>
            <select name="category_id" defaultValue={val("category_id", product?.category_id ?? categories[0]?.id)}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <div className="pn-form-2">
          <label><span>{t("Etiqueta (opcional)")}</span><input name="tag" maxLength={24} defaultValue={val("tag", product?.tag)} placeholder={t("Mais pedido, Vegano…")} /></label>
          <label className="pn-check-row"><input type="checkbox" name="available" defaultChecked={state.values ? state.values.available === "on" : product?.available ?? true} /><span>{t("Disponível no cardápio")}</span></label>
        </div>
        <label><span>{t("Contém alérgenos (opcional)")}</span><input name="allergens" maxLength={120} defaultValue={val("allergens", product?.allergens)} placeholder={t("Ex.: glúten, leite, amendoim")} /></label>
        <OptionsEditor initial={options} />
        {state.error && <p className="pn-error" role="alert">{t(state.error)}</p>}
        <div className="pn-dialog-foot">
          <button type="button" className="pn-mini" onClick={close}>{t("Cancelar")}</button>
          <button className="pn-btn" disabled={pending}>{pending ? t("Salvando…") : t("Salvar")}</button>
        </div>
      </form>
    </dialog>
  );
}
