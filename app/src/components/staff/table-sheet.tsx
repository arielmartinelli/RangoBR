"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/app/painel/(app)/icons";
import { act, fmt, parseMoney, since, useLive, useNow, type Realtime } from "./client";

type Item = { id: string; name: string; qty: number; notes: string; status: "queued" | "preparing" | "ready" | "delivered" | "canceled"; unit_price_cents: number; at: string };
type Detail = {
  table: { id: string; label: string };
  session: { id: string; opened_at: string; waiter_id: string | null; waiter: string } | null;
  tabs: { id: string; label: string; subtotal: number; items: Item[] }[];
  payments: { id: string; method: "pix" | "card" | "cash"; amount_cents: number; service_fee_cents: number; at: string }[];
  calls: { id: string; type: "waiter" | "bill"; note: string; at: string }[];
  totals: { subtotal: number; fee: number; total: number; paid: number; due: number };
  fee_pct: number;
  waiters: { id: string; name: string }[];
};
type Menu = { categories: { id: string; name: string }[]; products: { id: string; category_id: string; name: string; price_cents: number }[] };

const STATUS: Record<Item["status"], string> = { queued: "Na fila", preparing: "Preparando", ready: "Pronto", delivered: "Entregue", canceled: "Cancelado" };
const PAY = { pix: "Pix", card: "Cartão", cash: "Dinheiro" } as const;

/**
 * Detalle de una mesa: llamados, comandas con el estado de cada ítem, lanzar pedido,
 * pagos (con o sin 10%), dividir y cerrar. Lo usan el app del garçom y el Salão del painel.
 */
export function TableSheet({ tableId, role, rt, onClose, toast }: { tableId: string; role: string; rt: Realtime; onClose: () => void; toast: (m: string) => void }) {
  const { data: d, error, reload } = useLive<Detail>({ view: "table", id: tableId }, 4000, rt);
  const now = useNow();
  const boss = role === "owner" || role === "manager" || role === "cashier";
  const [mode, setMode] = useState<"view" | "order" | "pay">("view");
  const [busy, setBusy] = useState(false);
  const [withFee, setWithFee] = useState(true);

  // cerrar con Escape
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onClose]);

  async function run(op: string, data: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try { await act(op, data); if (ok) toast(ok); await reload(); return true; }
    catch (e) { toast((e as Error).message); return false; }
    finally { setBusy(false); }
  }

  const total = d ? d.totals.subtotal + (withFee ? d.totals.fee : 0) : 0;
  const due = d ? Math.max(0, total - d.totals.paid) : 0;
  const items = d?.tabs.flatMap((t) => t.items) ?? [];
  const pending = items.filter((i) => i.status === "queued" || i.status === "preparing").length;

  async function closeTable() {
    if (!d?.session) return;
    const warn = [due > 0 && `ainda faltam ${fmt(due)}`, pending && `${pending} ${pending === 1 ? "item ainda não saiu" : "itens ainda não saíram"} da cozinha`].filter(Boolean).join(" e ");
    if (warn && !confirm(`Mesa ${d.table.label}: ${warn}. Fechar mesmo assim?`)) return;
    if (await run("close", { session_id: d.session.id }, `Mesa ${d.table.label} fechada`)) onClose();
  }

  return (
    <div className="rg-sheet-wrap" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} role="dialog" aria-modal aria-label={d ? `Mesa ${d.table.label}` : "Mesa"}>
      <div className="rg-sheet">
        <header className="rg-sheet-h">
          <div>
            <h2>Mesa {d?.table.label ?? "…"}</h2>
            <small>
              {!d ? "Carregando…" : !d.session ? "Livre" : `Aberta há ${since(d.session.opened_at, now)}${d.session.waiter ? ` · ${d.session.waiter}` : " · sem garçom"}`}
            </small>
          </div>
          {boss && d?.session && (
            <select className="rg-select" style={{ width: "auto", maxWidth: 150 }} value={d.session.waiter_id ?? ""} disabled={busy}
              onChange={(e) => run("assign", { session_id: d.session!.id, waiter_id: e.target.value }, "Garçom trocado")} aria-label="Garçom da mesa">
              <option value="">Sem garçom</option>
              {d.waiters.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          )}
          <button className="rg-x" onClick={onClose} aria-label="Fechar"><Icon name="close" /></button>
        </header>

        <div className="rg-sheet-b">
          {error && <p className="rg-err">{error}</p>}

          {d && d.calls.length > 0 && (
            <div className="rg-calls">
              {d.calls.map((c) => (
                <div key={c.id} className={`rg-callrow ${c.type === "bill" ? "rg-bill" : "rg-call"}`}>
                  <span><b>{c.type === "bill" ? "Pediu a conta" : "Chamando o garçom"}</b><small>há {since(c.at, now)}{c.note ? ` · vai pagar com ${c.note}` : ""}</small></span>
                  <button className="rg-btn sm ok" disabled={busy} onClick={() => run("resolve_call", { id: c.id }, "Chamado atendido")}>Atendido</button>
                </div>
              ))}
            </div>
          )}

          {mode === "order" && d ? (
            <OrderPicker table={d} busy={busy} onCancel={() => setMode("view")}
              onSend={async (tab, lines) => { if (await run("order", { table_id: tableId, tab, items: lines }, "Pedido enviado para a cozinha")) setMode("view"); }} />
          ) : mode === "pay" && d?.session ? (
            <PayForm d={d} due={due} withFee={withFee} busy={busy} onCancel={() => setMode("view")}
              onPay={async (method, amount) => {
                const fee = withFee && d.fee_pct ? Math.round((amount * d.fee_pct) / (100 + d.fee_pct)) : 0;
                if (await run("payment_add", { session_id: d.session!.id, method, amount_cents: amount, fee_cents: fee }, "Pagamento registrado")) setMode("view");
              }} />
          ) : (
            <>
              {d && !d.tabs.length && <p className="rg-empty">{d.session ? "Mesa aberta, mas ainda sem pedidos." : "Mesa livre. Lance um pedido para abrir."}</p>}
              {d?.tabs.map((t) => (
                <div key={t.id || "mesa"} className="rg-tab">
                  <div className="rg-tab-h"><span>{t.label}<small> · {((c) => `${c} ${c === 1 ? "item" : "itens"}`)(t.items.filter((x) => x.status !== "canceled").reduce((n, x) => n + x.qty, 0))}</small></span><span>{fmt(t.subtotal)}</span></div>
                  {t.items.map((i) => (
                    <div key={i.id} className={`rg-item is-${i.status}`}>
                      <span className="q">{i.qty}</span>
                      <span className="n"><b>{i.name}</b>{i.notes && <em>“{i.notes}”</em>}<small>{fmt(i.qty * i.unit_price_cents)} · há {since(i.at, now)}</small></span>
                      <span className="side">
                        <span className={`rg-chip ${i.status}`}>{STATUS[i.status]}</span>
                        {i.status === "ready" && <button className="rg-ib ok" title="Marcar como entregue" aria-label={`Entregue: ${i.name}`} disabled={busy} onClick={() => run("item_status", { ids: [i.id], status: "delivered" }, "Marcado como entregue")}><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7" /></svg></button>}
                        {i.status !== "delivered" && i.status !== "canceled" && (boss || i.status === "queued") && (
                          <button className="rg-ib danger" title="Cancelar item" aria-label={`Cancelar ${i.name}`} disabled={busy} onClick={() => { if (confirm(`Cancelar ${i.qty}× ${i.name}?`)) run("item_status", { ids: [i.id], status: "canceled" }, "Item cancelado"); }}><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              ))}

              {d?.session && d.tabs.length > 0 && (
                <div className="rg-block">
                  <h4>Conta</h4>
                  <div className="rg-money">
                    <div><span>Consumo</span><b>{fmt(d.totals.subtotal)}</b></div>
                    {d.fee_pct > 0 && (
                      <div>
                        <label className="rg-check"><input type="checkbox" checked={withFee} onChange={(e) => setWithFee(e.target.checked)} />Serviço ({d.fee_pct}%)</label>
                        <b>{withFee ? fmt(d.totals.fee) : "—"}</b>
                      </div>
                    )}
                    <div className="big"><span>Total</span><b>{fmt(total)}</b></div>
                    {d.payments.map((p) => (
                      <div key={p.id}>
                        <span>Pago · {PAY[p.method]} <small className="rg-muted">{since(p.at, now)}</small></span>
                        <span className="rg-row" style={{ gap: 6 }}>
                          <b>− {fmt(p.amount_cents)}</b>
                          {boss && <button className="rg-x" style={{ width: 28, height: 28 }} aria-label="Apagar pagamento" disabled={busy} onClick={() => { if (confirm("Apagar este pagamento?")) run("payment_remove", { id: p.id }, "Pagamento apagado"); }}><Icon name="close" /></button>}
                        </span>
                      </div>
                    ))}
                    {d.payments.length > 0 && <div className="big due"><span>{due > 0 ? "Falta pagar" : "Tudo pago"}</span><b>{fmt(due)}</b></div>}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {mode === "view" && d && (
          <footer className="rg-sheet-f">
            <button className="rg-btn ghost" disabled={busy} onClick={() => setMode("order")}><Icon name="plus" />Pedido</button>
            {d.session && d.tabs.length > 0 && due > 0 && <button className="rg-btn ghost" disabled={busy} onClick={() => setMode("pay")}><Icon name="cash" />Pagamento</button>}
            {d.session && <button className="rg-btn" disabled={busy} onClick={closeTable}><Icon name="check" />Fechar mesa</button>}
          </footer>
        )}
      </div>
    </div>
  );
}

/** cobro manual: forma de pago, valor (total, por comanda o dividido) */
function PayForm({ d, due, withFee, busy, onCancel, onPay }: { d: Detail; due: number; withFee: boolean; busy: boolean; onCancel: () => void; onPay: (m: "pix" | "card" | "cash", amount: number) => void }) {
  const [method, setMethod] = useState<"pix" | "card" | "cash">("pix");
  const [value, setValue] = useState((due / 100).toFixed(2).replace(".", ","));
  const [split, setSplit] = useState(2);
  const amount = parseMoney(value);
  const feeMul = withFee ? 1 + d.fee_pct / 100 : 1;
  const set = (c: number) => setValue((c / 100).toFixed(2).replace(".", ","));
  const change = method === "cash" && amount > due ? amount - due : 0;
  return (
    <div className="rg-pay">
      <div className="rg-block"><h4>Registrar pagamento <span className="rg-muted" style={{ textTransform: "none" }}>falta {fmt(due)}</span></h4></div>
      <div className="rg-seg" role="radiogroup" aria-label="Forma de pagamento">
        {(["pix", "card", "cash"] as const).map((m) => <button key={m} className={method === m ? "on" : ""} role="radio" aria-checked={method === m} onClick={() => setMethod(m)}>{PAY[m]}</button>)}
      </div>
      <label className="rg-block"><span className="rg-muted" style={{ fontSize: 13, fontWeight: 600 }}>Valor recebido (R$)</span>
        <input className="rg-input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <div className="rg-quick">
        <button className="rg-btn sm ghost" onClick={() => set(due)}>Tudo ({fmt(due)})</button>
        {d.tabs.length > 1 && d.tabs.map((t) => <button key={t.id || "m"} className="rg-btn sm ghost" onClick={() => set(Math.round(t.subtotal * feeMul))}>{t.label} ({fmt(Math.round(t.subtotal * feeMul))})</button>)}
      </div>
      <div className="rg-row">
        <span className="rg-muted" style={{ fontSize: 13.5 }}>Dividir o que falta por</span>
        <div className="rg-qty"><button onClick={() => setSplit(Math.max(2, split - 1))} aria-label="Menos">−</button><b>{split}</b><button onClick={() => setSplit(Math.min(30, split + 1))} aria-label="Mais">+</button></div>
        <button className="rg-btn sm ghost" onClick={() => set(Math.ceil(due / split))}>{fmt(Math.ceil(due / split))} cada</button>
      </div>
      {change > 0 && <p className="rg-muted" style={{ fontSize: 14 }}>Troco: <b style={{ color: "var(--ink)" }}>{fmt(change)}</b></p>}
      <div className="rg-row">
        <button className="rg-btn ghost" onClick={onCancel} disabled={busy}>Voltar</button>
        <button className="rg-btn" style={{ flex: 1 }} disabled={busy || amount <= 0} onClick={() => onPay(method, method === "cash" ? Math.min(amount, due) : amount)}>Registrar {fmt(method === "cash" ? Math.min(amount, due) : amount)}</button>
      </div>
    </div>
  );
}

/** lanzar un pedido por el cliente (el garçom anota en el celular) */
function OrderPicker({ table, busy, onCancel, onSend }: { table: Detail; busy: boolean; onCancel: () => void; onSend: (tab: string, lines: { product_id: string; qty: number; notes: string }[]) => void }) {
  const { data: menu } = useLive<Menu>({ view: "menu" }, 60000);
  const [cat, setCat] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [tab, setTab] = useState(table.tabs[0]?.label ?? "");
  const current = cat ?? menu?.categories.find((c) => menu.products.some((p) => p.category_id === c.id))?.id ?? null;
  const lines = Object.entries(cart).filter(([, q]) => q > 0);
  const total = useMemo(() => lines.reduce((t, [id, q]) => t + (menu?.products.find((p) => p.id === id)?.price_cents ?? 0) * q, 0), [lines, menu]);
  const add = (id: string, d: number) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(20, (c[id] ?? 0) + d)) }));

  return (
    <div className="rg-picker">
      <div className="rg-block">
        <h4>Lançar pedido</h4>
        <input className="rg-input" list="rg-tabs" placeholder={`Comanda (ex.: nome do cliente) · vazio = Mesa ${table.table.label}`} value={tab} maxLength={30} onChange={(e) => setTab(e.target.value)} />
        <datalist id="rg-tabs">{table.tabs.map((t) => <option key={t.id || "m"} value={t.label} />)}</datalist>
      </div>
      {!menu ? <p className="rg-empty">Carregando cardápio…</p> : (
        <>
          <div className="rg-cats">
            {menu.categories.map((c) => <button key={c.id} className={c.id === current ? "on" : ""} onClick={() => setCat(c.id)}>{c.name}</button>)}
          </div>
          <div className="rg-prods">
            {menu.products.filter((p) => p.category_id === current).map((p) => (
              <div key={p.id} className="rg-prod" style={{ flexWrap: "wrap" }}>
                <span><b>{p.name}</b><small>{fmt(p.price_cents)}</small></span>
                <div className="rg-qty">
                  {cart[p.id] ? <><button onClick={() => add(p.id, -1)} aria-label="Menos">−</button><b>{cart[p.id]}</b></> : null}
                  <button className="add" onClick={() => add(p.id, 1)} aria-label={`Adicionar ${p.name}`}>+</button>
                </div>
                {cart[p.id] ? <input className="rg-input" style={{ flexBasis: "100%", padding: "8px 11px", fontSize: 13.5 }} placeholder="Observação (opcional)" maxLength={140} value={notes[p.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))} /> : null}
              </div>
            ))}
          </div>
        </>
      )}
      <div className="rg-row">
        <button className="rg-btn ghost" onClick={onCancel} disabled={busy}>Voltar</button>
        <button className="rg-btn" style={{ flex: 1 }} disabled={busy || !lines.length} onClick={() => onSend(tab.trim(), lines.map(([id, q]) => ({ product_id: id, qty: q, notes: notes[id] ?? "" })))}>
          Enviar {lines.length ? `${lines.reduce((t, [, q]) => t + q, 0)} itens · ${fmt(total)}` : ""}
        </button>
      </div>
    </div>
  );
}
