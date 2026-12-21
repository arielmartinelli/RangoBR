/**
 * Impresión en papel de 80 mm (sirve también en 58 mm y en A4). Usa la impresora del aparato:
 * abre el diálogo del navegador, o sale directo si Chrome se abrió con --kiosk-printing.
 */
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const when = (iso: string | number = Date.now()) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const CSS = `@page{margin:3mm}*{box-sizing:border-box}body{margin:0;max-width:74mm;font:13px/1.35 Arial,Helvetica,sans-serif;color:#000}
h1{margin:0;font-size:17px;text-align:center}h2{margin:2px 0;font-size:26px;text-align:center}p{margin:3px 0}.c{text-align:center}.s{font-size:11.5px}
hr{border:0;border-top:1px dashed #000;margin:7px 0}.r{display:flex;justify-content:space-between;gap:8px;margin:3px 0}.r span:last-child{white-space:nowrap}
.big{font-size:17px;font-weight:700}.k{margin:7px 0;font-size:18px;font-weight:700;line-height:1.2}.k small{display:block;font-size:15px}.sub{padding-left:14px;font-size:11.5px}img{display:block;width:44mm;margin:6px auto}`;

let queue: Promise<unknown> = Promise.resolve();
/** imprime un documento; si se piden varios, salen de a uno */
function print(body: string) {
  queue = queue.then(() => new Promise<void>((done) => {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    f.srcdoc = `<!doctype html><meta charset="utf-8"><title>Rango</title><style>${CSS}</style>${body}`;
    const end = () => { setTimeout(() => f.remove(), 500); done(); };
    f.onload = () => {
      const w = f.contentWindow;
      if (!w) return end();
      try { w.focus(); w.print(); } finally { end(); }
    };
    document.body.appendChild(f);
  }));
  return queue;
}

const row = (a: string, b: string, cls = "") => `<div class="r ${cls}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;

export type KitchenTicket = { table: string; tab: string; at: string; items: { qty: number; name: string; options?: string; notes: string }[] };
/** comanda para la cocina: letra grande, sin precios */
export const printTicket = (t: KitchenTicket, station = "") =>
  print(`${station ? `<p class="c">${esc(station)}</p>` : ""}<h2>MESA ${esc(t.table)}</h2><p class="c">${esc(t.tab)} · ${when(t.at)}</p><hr>${t.items.map((i) => `<p class="k">${i.qty}x ${esc(i.name)}${i.options ? `<small>${esc(i.options)}</small>` : ""}${i.notes ? `<small>** ${esc(i.notes)} **</small>` : ""}</p>`).join("")}<hr>`);

export type Bill = {
  restaurant: string; table: string;
  tabs: { label: string; subtotal: number; items: { qty: number; name: string; options?: string; cents: number }[] }[];
  subtotal: number; fee: number; feePct: number; total: number; payments: { label: string; cents: number }[]; due: number;
  /** QR de Pix con el valor (data URL) */
  pixQr?: string;
};
/** cuenta para el cliente. No es documento fiscal: lo dice al pie. */
export const printBill = (b: Bill) =>
  print(`<h1>${esc(b.restaurant)}</h1><p class="c">Mesa ${esc(b.table)} · ${when()}</p><hr>${b.tabs.map((t) => `${b.tabs.length > 1 ? row(t.label, money(t.subtotal), "big") : ""}${t.items.map((i) => row(`${i.qty}x ${i.name}`, money(i.cents)) + (i.options ? `<p class="sub">${esc(i.options)}</p>` : "")).join("")}`).join("<hr>")}<hr>
${row("Consumo", money(b.subtotal))}${b.fee ? row(`Serviço (${b.feePct}%, opcional)`, money(b.fee)) : ""}${row("TOTAL R$", money(b.total), "big")}${b.payments.map((p) => row(`Pago · ${p.label}`, `-${money(p.cents)}`)).join("")}${b.payments.length ? row("FALTA PAGAR R$", money(b.due), "big") : ""}
${b.pixQr && b.due ? `<hr><p class="c"><b>Pague com Pix</b></p><img src="${b.pixQr}" alt="">` : ""}<hr><p class="c s">Conferência de conta. Não é documento fiscal.</p>`);

export type CashDay = {
  restaurant: string; day: string; total: number; by: { pix: number; card: number; cash: number }; fee: number; closed: number; ticket: number;
  canceled: { qty: number; cents: number }; top: { name: string; qty: number; cents: number }[];
};
export const printCashDay = (d: CashDay) =>
  print(`<h1>${esc(d.restaurant)}</h1><p class="c">Fechamento do caixa · ${d.day.split("-").reverse().join("/")}</p><hr>
${row("Pix", money(d.by.pix))}${row("Cartão", money(d.by.card))}${row("Dinheiro", money(d.by.cash))}${row("TOTAL R$", money(d.total), "big")}<hr>
${row("Taxa de serviço incluída", money(d.fee))}${row("Mesas fechadas", String(d.closed))}${row("Média por mesa", money(d.ticket))}${row(`Cancelados (${d.canceled.qty})`, money(d.canceled.cents))}
${d.top.length ? `<hr><p><b>Mais vendidos</b></p>${d.top.map((t) => row(`${t.qty}x ${t.name}`, money(t.cents))).join("")}` : ""}<hr><p class="c s">Impresso em ${when()}</p>`);
