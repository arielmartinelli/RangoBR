"use client";

import { useT } from "@/components/lang";
import { confirmDialog } from "@/components/dialog";
import { useEffect, useRef, useState } from "react";
import { toDataURL } from "qrcode";
import { Icon } from "@/app/painel/(app)/icons";
import type { OptionGroup } from "@/lib/options";
import { pixCode, type PixAccount } from "@/lib/pix";
import { printBill } from "./print";
import { Sheet } from "./sheet";
import { act, fmt, parseMoney, since, useLive, useNow, type Realtime } from "./client";

type Item = { id: string; name: string; qty: number; notes: string; options: string; status: "queued" | "preparing" | "ready" | "delivered" | "canceled"; unit_price_cents: number; at: string };
type Detail = {
  restaurant: string;
  pix: PixAccount | null;
  table: { id: string; label: string };
  session: { id: string; guest_ok: boolean; opened_at: string; waiter_id: string | null; waiter: string } | null;
  tabs: { id: string; label: string; subtotal: number; items: Item[] }[];
  payments: { id: string; method: "pix" | "card" | "cash"; amount_cents: number; service_fee_cents: number; at: string }[];
  calls: { id: string; type: "waiter" | "bill"; note: string; at: string }[];
  totals: { subtotal: number; fee: number; total: number; paid: number; /** consumo sin pagar */ left: number; /** lo que falta, con servicio */ due: number };
  fee_pct: number;
  waiters: { id: string; name: string }[];
};
type Menu = { categories: { id: string; name: string }[]; products: { id: string; category_id: string; name: string; price_cents: number; options: OptionGroup[] }[] };
type Line = { key: string; id: string; name: string; unit: number; opts: string[]; label: string; qty: number; note: string };

const STATUS: Record<Item["status"], string> = { queued: "Na fila", preparing: "Preparando", ready: "Pronto", delivered: "Entregue", canceled: "Cancelado" };
const PAY = { pix: "Pix", card: "Cartão", cash: "Dinheiro" } as const;

/**
 * Detalle de una mesa: llamados, comandas con el estado de cada ítem, lanzar pedido,
 * pagos (con o sin 10%), dividir y cerrar. Lo usan el app del garçom y el Salão del painel.
 */
export function TableSheet({ tableId, role, rt, onClose, toast }: { tableId: string; role: string; rt: Realtime; onClose: () => void; toast: (m: string) => void }) {
  const t = useT();
  const { data: d, error, reload } = useLive<Detail>({ view: "table", id: tableId }, 4000, rt);
  const now = useNow();
  const boss = role === "owner" || role === "manager" || role === "cashier";
  const [mode, setMode] = useState<"view" | "order" | "pay">("view");
  const [busy, setBusy] = useState(false);
  const [feeChoice, setFeeChoice] = useState<boolean | null>(null);
  // si lo que ya pagaron fue sin servicio, la mesa sigue sin servicio
  const withFee = feeChoice ?? !(d?.payments.length && d.payments.every((p) => !p.service_fee_cents));

  async function run(op: string, data: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try { await act(op, data); if (ok) toast(t(ok)); await reload(); return true; }
    catch (e) { toast(t((e as Error).message)); return false; }
    finally { setBusy(false); }
  }

  const due = d ? (withFee ? d.totals.due : d.totals.left) : 0;
  const total = d ? d.totals.paid + due : 0;
  const fee = d ? total - d.totals.subtotal : 0;
  const items = d?.tabs.flatMap((t) => t.items) ?? [];
  const pending = items.filter((i) => i.status === "queued" || i.status === "preparing").length;

  async function closeTable() {
    if (!d?.session) return;
    const warn = [due > 0 && t("ainda faltam {v}", { v: fmt(due) }), pending && t(pending === 1 ? "1 item ainda não saiu da cozinha" : "{n} itens ainda não saíram da cozinha", { n: pending })].filter(Boolean).join(` ${t("e")} `);
    if (warn && !(await confirmDialog(t("Mesa {n}: {w}. Fechar mesmo assim?", { n: d.table.label, w: warn }), { ok: t("Fechar mesa") }))) return;
    if (await run("close", { session_id: d.session.id, force: Boolean(warn) }, t("Mesa {n} fechada", { n: d.table.label }))) onClose();
  }

  async function print() {
    if (!d) return;
    const code = d.pix && due > 0 ? pixCode(d.pix, due) : null;
    printBill({
      restaurant: d.restaurant, table: d.table.label, subtotal: d.totals.subtotal, fee, feePct: d.fee_pct, total, due,
      tabs: d.tabs.map((tb) => ({ label: tb.label, subtotal: tb.subtotal, items: tb.items.filter((x) => x.status !== "canceled").map((x) => ({ qty: x.qty, name: x.name, options: x.options, cents: x.qty * x.unit_price_cents })) })),
      payments: d.payments.map((p) => ({ label: PAY[p.method], cents: p.amount_cents })),
      pixQr: code ? await toDataURL(code, { margin: 1, width: 360 }) : undefined,
    });
  }

  return (
    <Sheet label={d ? t("Mesa {n}", { n: d.table.label }) : t("Mesa")} onClose={onClose}>
        <header className="rg-sheet-h">
          <div>
            <h2>{t("Mesa {n}", { n: d?.table.label ?? "…" })}</h2>
            <small>
              {!d ? t("Carregando…") : !d.session ? t("Livre") : `${t("Aberta há {t}", { t: since(d.session.opened_at, now) })}${d.session.waiter ? ` · ${d.session.waiter}` : ` · ${t("sem garçom")}`}`}
            </small>
          </div>
          {boss && d?.session && (
            <select className="rg-select" style={{ width: "auto", maxWidth: 150 }} value={d.session.waiter_id ?? ""} disabled={busy}
              onChange={(e) => run("assign", { session_id: d.session!.id, waiter_id: e.target.value }, "Garçom trocado")} aria-label={t("Garçom da mesa")}>
              <option value="">{t("Sem garçom")}</option>
              {d.waiters.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          )}
          <button className="rg-x" onClick={onClose} aria-label={t("Fechar")}><Icon name="close" /></button>
        </header>

        <div className="rg-sheet-b">
          {error && <p className="rg-err">{t(error)}</p>}

          {d && d.calls.length > 0 && (
            <div className="rg-calls">
              {d.calls.map((c) => (
                <div key={c.id} className={`rg-callrow ${c.type === "bill" ? "rg-bill" : "rg-call"}`}>
                  <span><b>{c.type === "bill" ? t("Pediu a conta") : t("Chamando o garçom")}</b><small>{t("há {t}", { t: since(c.at, now) })}{c.note ? ` · ${t("vai pagar com {m}", { m: t(c.note) })}` : ""}</small></span>
                  <button className="rg-btn sm ok" disabled={busy} onClick={() => run("resolve_call", { id: c.id }, "Chamado atendido")}>{t("Atendido")}</button>
                </div>
              ))}
            </div>
          )}

          {mode === "order" && d ? (
            <OrderPicker table={d} busy={busy} onCancel={() => setMode("view")}
              onSend={async (tab, items, ref) => { if (await run("order", { table_id: tableId, tab, items, ref }, "Pedido enviado para a cozinha")) setMode("view"); }} />
          ) : mode === "pay" && d?.session ? (
            <PayForm d={d} due={due} withFee={withFee} busy={busy} onCancel={() => setMode("view")}
              onPay={async (method, amount) => {
                if (await run("payment_add", { session_id: d.session!.id, method, amount_cents: amount, with_fee: withFee }, "Pagamento registrado")) setMode("view");
              }} />
          ) : (
            <>
              {d && !d.tabs.length && <p className="rg-empty">{d.session ? t("Mesa aberta, mas ainda sem pedidos.") : t("Mesa livre. Lance um pedido para abrir.")}</p>}
              {d?.session && !d.session.guest_ok && (
                <div className="rg-callrow rg-busy"><span><b>{t("Mesa esperando você abrir")}</b><small>{t("O cliente só consegue pedir pelo QR depois disso.")}</small></span>
                  <button className="rg-btn sm ok" disabled={busy} onClick={() => run("table_open", { table_id: tableId }, "Mesa aberta")}>{t("Abrir mesa")}</button></div>
              )}
              {d?.tabs.map((tb) => (
                <div key={tb.id || "mesa"} className="rg-tab">
                  <div className="rg-tab-h"><span>{tb.label}<small> · {((c) => t(c === 1 ? "1 item" : "{n} itens", { n: c }))(tb.items.filter((x) => x.status !== "canceled").reduce((n, x) => n + x.qty, 0))}</small></span><span>{fmt(tb.subtotal)}</span></div>
                  {tb.items.map((i) => (
                    <div key={i.id} className={`rg-item is-${i.status}`}>
                      <span className="q">{i.qty}</span>
                      <span className="n"><b>{i.name}</b>{i.options && <small>{i.options}</small>}{i.notes && <em>“{i.notes}”</em>}<small>{fmt(i.qty * i.unit_price_cents)} · {t("há {t}", { t: since(i.at, now) })}</small></span>
                      <span className="side">
                        <span className={`rg-chip ${i.status}`}>{t(STATUS[i.status])}</span>
                        {i.status === "ready" && <button className="rg-ib ok" title={t("Marcar como entregue")} aria-label={`${t("Entregue")}: ${i.name}`} disabled={busy} onClick={() => run("item_status", { ids: [i.id], status: "delivered" }, "Marcado como entregue")}><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7" /></svg></button>}
                        {i.status !== "delivered" && i.status !== "canceled" && (boss || i.status === "queued") && (
                          <button className="rg-ib danger" title={t("Cancelar item")} aria-label={`${t("Cancelar")} ${i.name}`} disabled={busy} onClick={() => { void confirmDialog(`${t("Cancelar")} ${i.qty}× ${i.name}?`, { danger: true }).then((ok) => { if (ok) run("item_status", { ids: [i.id], status: "canceled" }, "Item cancelado"); }); }}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              ))}

              {d?.session && d.tabs.length > 0 && (
                <div className="rg-block">
                  <h4>{t("Conta")}<button className="rg-btn sm ghost" onClick={print}><Icon name="print" />{t("Imprimir")}</button></h4>
                  <div className="rg-money">
                    <div><span>{t("Consumo")}</span><b>{fmt(d.totals.subtotal)}</b></div>
                    {d.fee_pct > 0 && (
                      <div>
                        <label className="rg-check"><input type="checkbox" checked={withFee} onChange={(e) => setFeeChoice(e.target.checked)} />{t("Serviço")} ({d.fee_pct}%)</label>
                        <b>{fee ? fmt(fee) : "—"}</b>
                      </div>
                    )}
                    <div className="big"><span>{t("Total")}</span><b>{fmt(total)}</b></div>
                    {d.payments.map((p) => (
                      <div key={p.id}>
                        <span>{t("Pago")} · {t(PAY[p.method])} <small className="rg-muted">{since(p.at, now)}</small></span>
                        <span className="rg-row" style={{ gap: 6 }}>
                          <b>− {fmt(p.amount_cents)}</b>
                          {boss && <button className="rg-x sm" aria-label={t("Apagar pagamento")} disabled={busy} onClick={() => { void confirmDialog(t("Apagar este pagamento?"), { danger: true }).then((ok) => { if (ok) run("payment_remove", { id: p.id }, "Pagamento apagado"); }); }}><Icon name="close" /></button>}
                        </span>
                      </div>
                    ))}
                    {d.payments.length > 0 && <div className="big due"><span>{due > 0 ? t("Falta pagar") : t("Tudo pago")}</span><b>{fmt(due)}</b></div>}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {mode === "view" && d && (
          <footer className="rg-sheet-f">
            {/* el total siempre a la vista, aunque la lista de pedidos sea larga */}
            {d.session && d.tabs.length > 0 && <p className="rg-sum"><span>{due > 0 ? (d.payments.length ? t("Falta pagar") : t("Total")) : t("Tudo pago")}</span><b>{fmt(due > 0 ? due : total)}</b></p>}
            {!d.session && <button className="rg-btn ghost" disabled={busy} onClick={() => run("table_open", { table_id: tableId }, "Mesa aberta")}><Icon name="check" />{t("Abrir mesa")}</button>}
            <button className="rg-btn ghost" disabled={busy} onClick={() => setMode("order")}><Icon name="plus" />{t("Pedido")}</button>
            {d.session && d.tabs.length > 0 && due > 0 && <button className="rg-btn ghost" disabled={busy} onClick={() => setMode("pay")}><Icon name="cash" />{t("Pagamento")}</button>}
            {d.session && (boss
              ? <button className="rg-btn" disabled={busy} onClick={closeTable}><Icon name="check" />{t("Fechar mesa")}</button>
              : <small className="rg-close-note">{t("Quem fecha a mesa é o caixa ou a gerência.")}</small>)}
          </footer>
        )}
    </Sheet>
  );
}

/** cobro manual: forma de pago, valor (total, por comanda o dividido) */
function PayForm({ d, due, withFee, busy, onCancel, onPay }: { d: Detail; due: number; withFee: boolean; busy: boolean; onCancel: () => void; onPay: (m: "pix" | "card" | "cash", amount: number) => void }) {
  const t = useT();
  const [method, setMethod] = useState<"pix" | "card" | "cash">("pix");
  const [value, setValue] = useState((due / 100).toFixed(2).replace(".", ","));
  const [split, setSplit] = useState(2);
  const typed = parseMoney(value);
  const over = typed > due;
  // en efectivo se puede escribir con cuánto paga y se calcula el vuelto; en Pix y tarjeta no se cobra de más
  const amount = method === "cash" ? Math.min(typed, due) : typed;
  const feeMul = withFee ? 1 + d.fee_pct / 100 : 1;
  const set = (c: number) => setValue((Math.min(c, due) / 100).toFixed(2).replace(".", ","));
  const code = method === "pix" && d.pix && !over ? pixCode(d.pix, amount) : null;
  return (
    <div className="rg-pay">
      <div className="rg-block"><h4>{t("Registrar pagamento")} <span className="rg-muted" style={{ textTransform: "none" }}>{t("falta {v}", { v: fmt(due) })}</span></h4></div>
      <div className="rg-seg" role="radiogroup" aria-label={t("Forma de pagamento")}>
        {(["pix", "card", "cash"] as const).map((m) => <button key={m} className={method === m ? "on" : ""} role="radio" aria-checked={method === m} onClick={() => setMethod(m)}>{t(PAY[m])}</button>)}
      </div>
      <label className="rg-block"><span className="rg-muted" style={{ fontSize: 13, fontWeight: 600 }}>{t("Valor recebido (R$)")}</span>
        <input className="rg-input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <div className="rg-quick">
        <button className="rg-btn sm ghost" onClick={() => set(due)}>{t("Tudo")} ({fmt(due)})</button>
        {d.tabs.length > 1 && d.tabs.map((tb) => <button key={tb.id || "m"} className="rg-btn sm ghost" onClick={() => set(Math.round(tb.subtotal * feeMul))}>{tb.label} ({fmt(Math.round(tb.subtotal * feeMul))})</button>)}
      </div>
      <div className="rg-row">
        <span className="rg-muted" style={{ fontSize: 13.5 }}>{t("Dividir o que falta por")}</span>
        <div className="rg-qty"><button onClick={() => setSplit(Math.max(2, split - 1))} aria-label={t("Menos")}>−</button><b>{split}</b><button onClick={() => setSplit(Math.min(30, split + 1))} aria-label={t("Mais")}>+</button></div>
        <button className="rg-btn sm ghost" onClick={() => set(Math.ceil(due / split))}>{fmt(Math.ceil(due / split))} {t("cada")}</button>
      </div>
      {code && <PixQr code={code} amount={amount} />}
      {method === "pix" && !d.pix && <p className="rg-muted" style={{ fontSize: 13 }}>{t("Cadastre a chave Pix em Mesas e QR para mostrar o QR com o valor aqui.")}</p>}
      {over && method === "cash" && <p className="rg-muted" style={{ fontSize: 14 }}>{t("Troco:")} <b style={{ color: "var(--ink)" }}>{fmt(typed - due)}</b></p>}
      {over && method !== "cash" && <p className="rg-err" role="alert">{t("O valor passa do que falta pagar ({v}).", { v: fmt(due) })}</p>}
      <div className="rg-row">
        <button className="rg-btn ghost" onClick={onCancel} disabled={busy}>{t("Voltar")}</button>
        <button className="rg-btn" style={{ flex: 1 }} disabled={busy || amount <= 0 || (over && method !== "cash")} onClick={() => onPay(method, amount)}>{t("Registrar")} {fmt(amount)}</button>
      </div>
    </div>
  );
}

/** QR de Pix con el valor puesto, para que el cliente lo escanee desde la pantalla del garçom */
function PixQr({ code, amount }: { code: string; amount: number }) {
  const t = useT();
  const [qr, setQr] = useState<{ code: string; src: string } | null>(null);
  useEffect(() => {
    let live = true;
    toDataURL(code, { margin: 1, width: 440 }).then((src) => { if (live) setQr({ code, src }); }).catch(() => {});
    return () => { live = false; };
  }, [code]);
  return (
    <div className="rg-pix">
      {qr?.code === code ? <img src={qr.src} alt={t("QR do Pix de {v}", { v: fmt(amount) })} /> : <span />}
      <p><b>{t("Mostre ao cliente")} · {fmt(amount)}</b>{t("Confira se caiu na conta do restaurante antes de registrar.")}</p>
    </div>
  );
}

const NEW_TAB = "\u0000";
/** lanzar un pedido por el cliente (el garçom anota en el celular) */
function OrderPicker({ table, busy, onCancel, onSend }: { table: Detail; busy: boolean; onCancel: () => void; onSend: (tab: string, items: { product_id: string; qty: number; notes: string; options: string[] }[], ref: string) => void }) {
  const t = useT();
  const { data: menu } = useLive<Menu>({ view: "menu" }, 60000);
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [asking, setAsking] = useState<{ id: string; opts: string[] } | null>(null);
  const whole = `Mesa ${table.table.label}`;
  const names = table.tabs.map((x) => x.label);
  // con comandas de personas abiertas hay que elegir: nunca se le carga el pedido a alguien por defecto
  const [tab, setTab] = useState<string | null>(names.every((n) => n === whole) ? whole : null);
  const [newName, setNewName] = useState("");
  const sent = useRef({ sign: "", ref: "" });
  const current = cat ?? menu?.categories.find((c) => menu.products.some((p) => p.category_id === c.id))?.id ?? null;
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const list = menu?.products.filter((p) => (q.trim() ? norm(p.name).includes(norm(q.trim())) : p.category_id === current)) ?? [];
  const total = lines.reduce((a, l) => a + l.unit * l.qty, 0);
  const label = tab === NEW_TAB ? newName.trim() : tab;

  function add(p: Menu["products"][number], opts: string[]) {
    const picked = p.options.flatMap((g) => g.items.filter((o) => opts.includes(`${g.id}.${o.id}`)));
    const key = [p.id, ...[...opts].sort()].join("|");
    setLines((l) => l.some((x) => x.key === key)
      ? l.map((x) => (x.key === key ? { ...x, qty: Math.min(50, x.qty + 1) } : x))
      : [...l, { key, id: p.id, name: p.name, unit: p.price_cents + picked.reduce((a, o) => a + o.price_cents, 0), opts, label: picked.map((o) => o.name).join(", "), qty: 1, note: "" }]);
    setAsking(null);
  }
  const edit = (key: string, patch: Partial<Line>) => setLines((l) => l.map((x) => (x.key === key ? { ...x, ...patch } : x)).filter((x) => x.qty > 0));
  function send() {
    const items = lines.map((l) => ({ product_id: l.id, qty: l.qty, notes: l.note, options: l.opts }));
    const sign = JSON.stringify([label, items]);
    // el mismo pedido reintentado lleva el mismo código: no entra dos veces
    if (sent.current.sign !== sign) sent.current = { sign, ref: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}` };
    onSend(label ?? "", items, sent.current.ref);
  }

  return (
    <div className="rg-picker">
      <div className="rg-block">
        <h4>{t("Lançar pedido para")}</h4>
        <div className="rg-tabpick" role="radiogroup" aria-label={t("Comanda")}>
          {[...new Set([...names, whole])].map((n) => <button key={n} role="radio" aria-checked={tab === n} className={tab === n ? "on" : ""} onClick={() => setTab(n)}>{n === whole ? t("Mesa {n}", { n: table.table.label }) : n}</button>)}
          <button role="radio" aria-checked={tab === NEW_TAB} className={tab === NEW_TAB ? "on" : ""} onClick={() => setTab(NEW_TAB)}>+ {t("Nova comanda")}</button>
        </div>
        {tab === NEW_TAB && <input className="rg-input" autoFocus placeholder={t("Nome do cliente")} aria-label={t("Nome do cliente")} value={newName} maxLength={30} onChange={(e) => setNewName(e.target.value)} />}
      </div>
      {!menu ? <p className="rg-empty">{t("Carregando cardápio…")}</p> : (
        <>
          <input className="rg-input" type="search" placeholder={t("Buscar prato")} aria-label={t("Buscar prato")} value={q} onChange={(e) => setQ(e.target.value)} />
          {!q.trim() && (
            <div className="rg-cats">
              {menu.categories.map((c) => <button key={c.id} className={c.id === current ? "on" : ""} onClick={() => setCat(c.id)}>{c.name}</button>)}
            </div>
          )}
          <div className="rg-prods">
            {!list.length && <p className="rg-empty">{t("Nada encontrado.")}</p>}
            {list.map((p) => {
              const n = lines.filter((l) => l.id === p.id).reduce((a, l) => a + l.qty, 0);
              return (
                <div key={p.id} className="rg-prod">
                  <span><b>{p.name}</b><small>{fmt(p.price_cents)}</small></span>
                  <div className="rg-qty">
                    {n > 0 && <b>{n}×</b>}
                    <button className="add" onClick={() => (p.options.length ? setAsking(asking?.id === p.id ? null : { id: p.id, opts: [] }) : add(p, []))} aria-label={`${t("Adicionar")} ${p.name}`}>+</button>
                  </div>
                  {asking?.id === p.id && <OptionPick groups={p.options} opts={asking.opts} onChange={(opts) => setAsking({ id: p.id, opts })} onAdd={() => add(p, asking.opts)} />}
                </div>
              );
            })}
          </div>
          {lines.length > 0 && (
            <div className="rg-block">
              <h4>{t("Neste pedido")}</h4>
              {lines.map((l) => (
                <div key={l.key} className="rg-line">
                  <span><b>{l.name}</b>{l.label && <small>{l.label}</small>}</span>
                  <div className="rg-qty"><button onClick={() => edit(l.key, { qty: l.qty - 1 })} aria-label={`${t("Menos")}: ${l.name}`}>−</button><b>{l.qty}</b><button onClick={() => edit(l.key, { qty: Math.min(50, l.qty + 1) })} aria-label={`${t("Mais")}: ${l.name}`}>+</button></div>
                  <input className="rg-input" placeholder={t("Observação (opcional)")} aria-label={`${t("Observação (opcional)")}: ${l.name}`} maxLength={140} value={l.note} onChange={(e) => edit(l.key, { note: e.target.value })} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <div className="rg-row rg-picker-f">
        <button className="rg-btn ghost" onClick={onCancel} disabled={busy}>{t("Voltar")}</button>
        <button className="rg-btn" style={{ flex: 1 }} disabled={busy || !lines.length || !label} onClick={send}>
          {!label && lines.length ? t("Escolha a comanda") : <>{t("Enviar")} {lines.length ? `${((n) => t(n === 1 ? "1 item" : "{n} itens", { n }))(lines.reduce((a, l) => a + l.qty, 0))} · ${fmt(total)}` : ""}</>}
        </button>
      </div>
    </div>
  );
}

/** adicionales y punto de la carne de un plato */
function OptionPick({ groups, opts, onChange, onAdd }: { groups: OptionGroup[]; opts: string[]; onChange: (o: string[]) => void; onAdd: () => void }) {
  const t = useT();
  const inGroup = (g: OptionGroup) => opts.filter((o) => g.items.some((i) => `${g.id}.${i.id}` === o));
  const toggle = (g: OptionGroup, id: string) => {
    const mine = inGroup(g), rest = opts.filter((o) => !mine.includes(o));
    if (mine.includes(id)) onChange([...rest, ...mine.filter((o) => o !== id)]);
    else if (g.max === 1) onChange([...rest, id]);
    else if (mine.length < g.max) onChange([...opts, id]);
  };
  const missing = groups.find((g) => inGroup(g).length < g.min);
  return (
    <div className="rg-opts">
      {groups.map((g) => (
        <div key={g.id} role="group" aria-label={g.name}>
          <p>{g.name} <small>{g.min === g.max ? t("escolha {n}", { n: g.max }) : t("até {n}", { n: g.max })}</small></p>
          <div className="rg-tabpick">
            {g.items.map((i) => { const id = `${g.id}.${i.id}`, on = opts.includes(id); return <button key={id} aria-pressed={on} className={on ? "on" : ""} onClick={() => toggle(g, id)}>{i.name}{i.price_cents ? ` +${fmt(i.price_cents)}` : ""}</button>; })}
          </div>
        </div>
      ))}
      <button className="rg-btn sm" disabled={Boolean(missing)} onClick={onAdd}>{missing ? t("Falta escolher: {g}", { g: missing.name }) : t("Adicionar")}</button>
    </div>
  );
}
