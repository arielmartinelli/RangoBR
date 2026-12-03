"use client";

import { useT } from "@/components/lang";
import { confirmDialog, promptDialog } from "@/components/dialog";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { Category, Product } from "@/lib/db/types";
import { addCategory, deleteCategory, deleteProduct, moveCategory, moveProduct, renameCategory, saveProduct, toggleProduct, type FormState } from "../actions";
import { Icon } from "../icons";
import { useToast } from "../toast";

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
  const [catState, catAction, catPending] = useActionState<FormState, FormData>(addCategory, {});
  const catForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (catState.ok) { catForm.current?.reset(); toast.show(t("Categoria criada")); }
    if (catState.error) toast.show(t(catState.error));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catState]);

  const run = (fn: () => Promise<unknown>, msg?: string) => start(async () => { await fn(); if (msg) toast.show(t(msg)); });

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
        const items = products.filter((p) => p.category_id === c.id);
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
              <div className="pn-actions">
                <button className="pn-icon-btn" aria-label={t("Renomear categoria")} title={t("Renomear categoria")} onClick={() => { void promptDialog(t("Nome da categoria"), { title: t("Renomear categoria"), value: c.name, ok: t("Salvar") }).then((v) => { if (v?.trim() && v.trim() !== c.name) run(() => renameCategory(c.id, v.trim()), "Categoria renomeada"); }); }}><Icon name="edit" /></button>
                <button className="pn-icon-btn" aria-label={t("Subir categoria")} disabled={ci === 0} onClick={() => run(() => moveCategory(c.id, -1))}><Icon name="up" /></button>
                <button className="pn-icon-btn" aria-label={t("Descer categoria")} disabled={ci === categories.length - 1} onClick={() => run(() => moveCategory(c.id, 1))}><Icon name="down" /></button>
                <button className="pn-icon-btn danger" aria-label={t("Apagar categoria")} onClick={() => { void confirmDialog(t(items.length ? "Apagar a categoria \"{c}\" e os {n} itens dela? Não dá para desfazer." : "Apagar a categoria \"{c}\"? Não dá para desfazer.", { c: c.name, n: items.length }), { danger: true }).then((ok) => { if (ok) run(() => deleteCategory(c.id), "Categoria apagada"); }); }}><Icon name="trash" /></button>
              </div>
            </div>
            {items.length === 0 && <p className="pn-empty-row">{t("Nenhum item nesta categoria.")}</p>}
            {items.map((p, pi) => (
              <div key={p.id} className={`pn-prod${p.available ? "" : " off"}`}>
                {p.photo_url ? <img src={p.photo_url} alt="" /> : <span className="pn-noimg"><Icon name="image" /></span>}
                <span className="pn-prod-t">
                  <b>{p.name}{p.tag && <em className="pn-tag">{p.tag}</em>}</b>
                  <small>{p.description || t("Sem descrição")}</small>
                </span>
                <span className="pn-price">{fmt(p.price_cents)}</span>
                <label className="sw" title={p.available ? t("Disponível") : t("Esgotado")}>
                  <input type="checkbox" defaultChecked={p.available} aria-label={t("{p} disponível", { p: p.name })} onChange={(e) => run(() => toggleProduct(p.id, e.target.checked), e.target.checked ? t("{p} disponível", { p: p.name }) : t("{p} marcado como esgotado", { p: p.name }))} />
                  <i />
                </label>
                <div className="pn-actions">
                  <button className="pn-icon-btn" aria-label={t("Subir item")} disabled={pi === 0} onClick={() => run(() => moveProduct(p.id, -1))}><Icon name="up" /></button>
                  <button className="pn-icon-btn" aria-label={t("Descer item")} disabled={pi === items.length - 1} onClick={() => run(() => moveProduct(p.id, 1))}><Icon name="down" /></button>
                  <button className="pn-icon-btn" aria-label={t("Editar item")} onClick={() => setEditing(p)}><Icon name="edit" /></button>
                  <button className="pn-icon-btn danger" aria-label={t("Apagar item")} onClick={() => { void confirmDialog(t("Apagar \"{p}\"? Não dá para desfazer.", { p: p.name }), { danger: true }).then((ok) => { if (ok) run(() => deleteProduct(p.id), "Item apagado"); }); }}><Icon name="trash" /></button>
                </div>
              </div>
            ))}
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

function ProductDialog({ product, categories, onClose, onSaved }: { product: Product | null; categories: Category[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const t = useT();
  const dlg = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState(product?.photo_url ?? "");
  const [removed, setRemoved] = useState(false);
  const fileRef = useRef<File | null>(null);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    if (fileRef.current) fd.set("photo", await shrink(fileRef.current));
    else fd.delete("photo");
    return saveProduct(prev, fd);
  }, {});

  useEffect(() => { dlg.current?.showModal(); }, []);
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
          <label><span>Preço (R$)</span><input name="price" inputMode="decimal" required defaultValue={val("price", product ? priceInput(product.price_cents) : "")} placeholder="39,90" /></label>
          <label><span>{t("Categoria")}</span>
            <select name="category_id" defaultValue={val("category_id", product?.category_id ?? categories[0]?.id)}>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
        <div className="pn-form-2">
          <label><span>Etiqueta (opcional)</span><input name="tag" maxLength={24} defaultValue={val("tag", product?.tag)} placeholder={t("Mais pedido, Vegano…")} /></label>
          <label className="pn-check-row"><input type="checkbox" name="available" defaultChecked={state.values ? state.values.available === "on" : product?.available ?? true} /><span>{t("Disponível no cardápio")}</span></label>
        </div>
        {state.error && <p className="pn-error" role="alert">{t(state.error)}</p>}
        <div className="pn-dialog-foot">
          <button type="button" className="pn-mini" onClick={close}>{t("Cancelar")}</button>
          <button className="pn-btn" disabled={pending}>{pending ? t("Salvando…") : t("Salvar")}</button>
        </div>
      </form>
    </dialog>
  );
}
