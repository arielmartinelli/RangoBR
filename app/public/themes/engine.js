/* =====================================================================
   Rango · motor de la página pública del restaurante
   Arma las pantallas (página del QR, cardápio y, en el plan Garçom,
   pedido y llamar al garçom) con los datos reales. Cada tema pone su
   estilo y sus animaciones (window.RangoTheme.fx).

   Reglas para que las animaciones no se pisen:
   - Las pantallas salen primero y recién después entra la nueva.
   - Solo corre una animación grande (overlay) a la vez; tocarla la saltea.
   - Si el sistema pide "reducir movimiento", se usan efectos mínimos.
   ===================================================================== */
(function () {
  "use strict";

  const LANGS = ["pt", "es", "en"];
  const R = (window.Rango = window.Rango || {});
  if (R.start) return; // ya cargado
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmt = (c) => "R$ " + (c / 100).toFixed(2).replace(".", ",");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  R.$ = $; R.$$ = $$; R.sleep = sleep; R.fmt = fmt; R.reduced = REDUCED;

  const s = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    menu: s('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>'),
    star: s('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
    wifi: s('<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.5 12.5a9.5 9.5 0 0 1 13 0"/><path d="M8.6 16a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19.2" r="1" fill="currentColor"/>'),
    bell: s('<path d="M3 18h18"/><path d="M5 18a7 7 0 0 1 14 0"/><path d="M12 8V6"/><path d="M10 6h4"/>'),
    bag: s('<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
    arrow: s('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
    back: s('<path d="m15 5-7 7 7 7"/>'),
    copy: s('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>'),
    check: s('<path d="m5 12.5 4.5 4.5L19 7"/>'),
    plus: s('<path d="M12 5v14M5 12h14"/>'),
    minus: s('<path d="M5 12h14"/>'),
    lock: s('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
    receipt: s('<path d="M6 3.5h12v17l-2.2-1.4-1.9 1.4-1.9-1.4-1.9 1.4-1.9-1.4L6 20.5z"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/>'),
    search: s('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
    close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
    note: s('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
    insta: s('<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".9" fill="currentColor"/>'),
  };
  R.ICONS = ICONS;

  /* ---------------- idiomas ----------------
     La frase en portugués es la clave. Los platos quedan como los escribió el local. */
  const TXT = {
    es: {
      "Ver cardápio": "Ver el menú", "Peça direto da sua mesa": "Pedí directo desde tu mesa", "Pratos, bebidas e preços": "Platos, bebidas y precios",
      "Avaliar no Google": "Opinar en Google", "Sua opinião ajuda muito a gente": "Tu opinión nos ayuda mucho", "Wi-Fi grátis": "Wi-Fi gratis", "Toque para ver a senha": "Tocá para ver la contraseña",
      "Rede": "Red", "Senha": "Contraseña", "Rede aberta": "Red abierta", "Copiar senha": "Copiar contraseña", "Senha copiada!": "¡Contraseña copiada!",
      "Chamar garçom": "Llamar al mozo", "Ele vem até a sua mesa": "Viene hasta tu mesa", "Meus pedidos e conta": "Mis pedidos y cuenta", "Acompanhe e peça a conta": "Seguí tu pedido y pedí la cuenta",
      "Bem-vindo": "Bienvenido", "Área do restaurante": "Área del restaurante", "feito com": "hecho con", "Modo claro ou escuro": "Modo claro u oscuro", "Idioma": "Idioma",
      "Voltar": "Volver", "Cardápio": "Menú", "Buscar no cardápio": "Buscar en el menú", "Fechar busca": "Cerrar búsqueda", "Nada encontrado para “{q}”.": "No encontramos nada para “{q}”.",
      "Recebido": "Recibido", "Já está com a cozinha": "Ya lo tiene la cocina", "Com carinho": "Con cariño", "Pronto": "Listo", "Já vai chegar na mesa": "Ya va a tu mesa",
      "Pedir mais alguma coisa": "Pedir algo más", "Ver pedidos e conta": "Ver pedidos y cuenta", "Pedidos e conta": "Pedidos y cuenta", "Como vai pagar?": "¿Cómo vas a pagar?", "Forma de pagamento": "Forma de pago",
      "Cartão": "Tarjeta", "Dinheiro": "Efectivo", "Pedir a conta": "Pedir la cuenta", "O garçom traz a conta e a maquininha até a mesa.": "El mozo lleva la cuenta y el posnet a la mesa.",
      "Seu pedido": "Tu pedido", "Comanda": "Cuenta", "Nome da nova comanda": "Nombre de la cuenta nueva", "Comanda de": "Cuenta de", "Seu nome, ou “Ana e Bruno”": "Tu nombre, o “Ana y Bruno”",
      "Vão dividir a conta? Cada pessoa ou casal abre a sua comanda, e a conta sai separada.": "¿Van a dividir? Cada persona o pareja abre su cuenta y se paga por separado.",
      "Enviar para a cozinha": "Enviar a la cocina", "Adicionar {p}": "Agregar {p}", "Nenhum item nesta categoria por enquanto.": "Todavía no hay nada en esta categoría.",
      "Mais": "Más", "Observação (ex.: sem cebola, ao ponto)": "Aclaración (ej.: sin cebolla)", "Observação": "Aclaración", "Seu pedido está vazio": "Tu pedido está vacío", "você": "vos", "+ Nova comanda": "+ Cuenta nueva",
      "Contém:": "Contiene:", "Adicionar": "Agregar", "Fechar": "Cerrar", "Escolha {n}": "Elegí {n}", "Escolha até {n}": "Elegí hasta {n}", "Falta escolher “{g}”.": "Falta elegir “{g}”.", "Dá para escolher até {n}.": "Podés elegir hasta {n}.", "{p} no pedido": "{p} en el pedido",
      "Sem conexão. Tente de novo.": "Sin conexión. Probá de nuevo.", "O garçom já foi avisado. Ele está a caminho!": "El mozo ya fue avisado. ¡Está en camino!", "Avisamos o garçom da mesa {n}": "Avisamos al mozo de la mesa {n}",
      "A conta já foi pedida. O garçom está a caminho!": "La cuenta ya fue pedida. ¡El mozo está en camino!", "Pronto! O garçom já vai trazer a conta.": "¡Listo! El mozo ya trae la cuenta.",
      "Na fila": "En espera", "Na mesa": "En la mesa", "Conta fechada. Obrigado e volte sempre!": "Cuenta cerrada. ¡Gracias y volvé pronto!", "{p} está pronto!": "¡{p} está listo!", "Seu pedido está pronto!": "¡Tu pedido está listo!",
      "Nada pedido ainda": "Todavía no pediste nada", "Pedido recebido!": "¡Pedido recibido!", "Preparando seu pedido": "Preparando tu pedido", "Pronto! Já vai chegar": "¡Listo! Ya llega", "Tudo na mesa. Bom apetite!": "Todo en la mesa. ¡Buen provecho!",
      "Comanda de {n}": "Cuenta de {n}", "Com serviço ({n}%)": "Con servicio ({n}%)", "Nada pedido nesta mesa ainda.": "Todavía no pidieron nada en esta mesa.", "Serviço ({n}%, opcional)": "Servicio ({n}%, opcional)",
      "Já pago": "Ya pagado", "Falta pagar": "Falta pagar", "Conta paga. Obrigado!": "Cuenta pagada. ¡Gracias!", "Conta pedida · o garçom já vem": "Cuenta pedida · el mozo ya viene",
      "Pagar agora com Pix": "Pagar ahora con Pix", "Minha comanda": "Mi cuenta", "Mesa toda": "Toda la mesa", "Código copiado!": "¡Código copiado!",
      "Cole no app do seu banco, em Pix copia e cola. Depois mostre o comprovante ao garçom.": "Pegalo en la app de tu banco, en Pix copia y pega. Después mostrale el comprobante al mozo.",
      "O garçom precisa abrir a mesa antes do primeiro pedido.": "El mozo tiene que abrir la mesa antes del primer pedido.", "Chamar garçom para abrir a mesa": "Llamar al mozo para abrir la mesa",
      "Pedido enviado!": "¡Pedido enviado!", "Garçom a caminho": "El mozo está en camino", "feito!": "¡hecho!", "Já tá na cozinha,": "Ya está en la cocina,", "O garçom já vem até sua mesa": "El mozo ya va a tu mesa",
      "Enviado à cozinha": "Enviado a la cocina", "Obrigado,": "Gracias,", "Um momento, por favor": "Un momento, por favor", "O maître já vem à sua mesa": "El maître ya va a tu mesa", "Pedido na cozinha,": "Pedido en la cocina,", "Garçom, por favor!": "¡Mozo, por favor!",
    },
    en: {
      "Ver cardápio": "See the menu", "Peça direto da sua mesa": "Order from your table", "Pratos, bebidas e preços": "Food, drinks and prices",
      "Avaliar no Google": "Review us on Google", "Sua opinião ajuda muito a gente": "Your review helps us a lot", "Wi-Fi grátis": "Free Wi-Fi", "Toque para ver a senha": "Tap to see the password",
      "Rede": "Network", "Senha": "Password", "Rede aberta": "Open network", "Copiar senha": "Copy password", "Senha copiada!": "Password copied!",
      "Chamar garçom": "Call the waiter", "Ele vem até a sua mesa": "They come to your table", "Meus pedidos e conta": "My orders and bill", "Acompanhe e peça a conta": "Track orders, ask for the bill",
      "Mesa": "Table", "Bem-vindo": "Welcome", "Área do restaurante": "Restaurant login", "feito com": "made with", "Modo claro ou escuro": "Light or dark mode", "Idioma": "Language",
      "Voltar": "Back", "Cardápio": "Menu", "Buscar no cardápio": "Search the menu", "Buscar": "Search", "Fechar busca": "Close search", "Nada encontrado para “{q}”.": "Nothing found for “{q}”.",
      "Recebido": "Received", "Já está com a cozinha": "The kitchen has it", "Preparando": "Cooking", "Com carinho": "Made with care", "Pronto": "Ready", "Já vai chegar na mesa": "On its way to you",
      "Pedir mais alguma coisa": "Order something else", "Ver pedidos e conta": "See orders and bill", "Pedidos e conta": "Orders and bill", "Como vai pagar?": "How will you pay?", "Forma de pagamento": "Payment method",
      "Cartão": "Card", "Dinheiro": "Cash", "Pedir a conta": "Ask for the bill", "O garçom traz a conta e a maquininha até a mesa.": "The waiter brings the bill and card reader to your table.",
      "Ver pedido": "View order", "Seu pedido": "Your order", "Comanda": "Tab", "Nome da nova comanda": "Name for the new tab", "Comanda de": "Tab for", "Seu nome, ou “Ana e Bruno”": "Your name, or “Ana and Bruno”",
      "Vão dividir a conta? Cada pessoa ou casal abre a sua comanda, e a conta sai separada.": "Splitting the bill? Each person or couple opens their own tab and pays separately.",
      "Enviar para a cozinha": "Send to the kitchen", "Enviando…": "Sending…", "Adicionar {p}": "Add {p}", "Nenhum item nesta categoria por enquanto.": "Nothing in this category yet.",
      "Menos": "Less", "Mais": "More", "Observação (ex.: sem cebola, ao ponto)": "Note (e.g. no onion)", "Observação": "Note", "Seu pedido está vazio": "Your order is empty", "você": "you", "+ Nova comanda": "+ New tab",
      "Contém:": "Contains:", "Adicionar": "Add", "Fechar": "Close", "Escolha {n}": "Choose {n}", "Escolha até {n}": "Choose up to {n}", "Opcional": "Optional", "Falta escolher “{g}”.": "Please choose “{g}”.", "Dá para escolher até {n}.": "You can choose up to {n}.", "{p} no pedido": "{p} added",
      "Sem conexão. Tente de novo.": "No connection. Please try again.", "O garçom já foi avisado. Ele está a caminho!": "The waiter has been told and is on the way!", "Avisamos o garçom da mesa {n}": "We told the waiter for table {n}",
      "A conta já foi pedida. O garçom está a caminho!": "The bill was already requested. The waiter is on the way!", "Pronto! O garçom já vai trazer a conta.": "Done! The waiter will bring the bill.",
      "Na fila": "Queued", "Na mesa": "Served", "Conta fechada. Obrigado e volte sempre!": "Bill closed. Thank you, see you soon!", "{p} está pronto!": "{p} is ready!", "Seu pedido está pronto!": "Your order is ready!",
      "Nada pedido ainda": "Nothing ordered yet", "Pedido recebido!": "Order received!", "Preparando seu pedido": "Cooking your order", "Pronto! Já vai chegar": "Ready! On its way", "Tudo na mesa. Bom apetite!": "All served. Enjoy!",
      "Comanda de {n}": "Tab for {n}", "Com serviço ({n}%)": "With service ({n}%)", "Nada pedido nesta mesa ainda.": "Nothing ordered at this table yet.", "Consumo": "Subtotal", "Serviço ({n}%, opcional)": "Service ({n}%, optional)",
      "Já pago": "Already paid", "Falta pagar": "Left to pay", "Conta paga. Obrigado!": "Bill paid. Thank you!", "Conta pedida · o garçom já vem": "Bill requested · waiter on the way",
      "Pagar agora com Pix": "Pay now with Pix", "Minha comanda": "My tab", "Mesa toda": "Whole table", "Copiar código Pix": "Copy Pix code", "Código copiado!": "Code copied!",
      "Cole no app do seu banco, em Pix copia e cola. Depois mostre o comprovante ao garçom.": "Paste it in your Brazilian bank app (Pix copia e cola). Then show the receipt to the waiter.",
      "O garçom precisa abrir a mesa antes do primeiro pedido.": "The waiter needs to open the table before your first order.", "Chamar garçom para abrir a mesa": "Call the waiter to open the table",
      "Pedido enviado!": "Order sent!", "Garçom a caminho": "Waiter on the way", "Pedido": "Order", "feito!": "sent!", "Já tá na cozinha,": "The kitchen has it,", "O garçom já vem até sua mesa": "The waiter is on the way",
      "Enviado à cozinha": "Sent to the kitchen", "Obrigado,": "Thank you,", "Um momento, por favor": "One moment, please", "O maître já vem à sua mesa": "The maître is on the way", "Pedido na cozinha,": "The kitchen has it,", "Garçom, por favor!": "Waiter, please!",
    },
  };
  let lang = "pt";
  const tr = (k, v) => { let x = (TXT[lang] && TXT[lang][k]) || k; for (const n in v || {}) x = x.split(`{${n}}`).join(v[n]); return x; };
  R.tr = tr;

  /* ---------------- estado ----------------
     cart: { clave: { id, opts: ["grupo.opcion"], qty, note } }; el mismo plato con otro punto es otra línea */
  const state = { cart: {}, cat: null, q: "", dish: null, ref: null, screen: "home", busy: false, flights: 0, timers: [], navigating: false, sending: false, guest: null, poll: null, tick: 0, pay: "Pix", pixAll: false, readySeen: {} };
  let cfg, fx, app, rest, data, ordering;

  const prodById = (id) => data.products.find((p) => p.id === id);
  const groupsOf = (p) => (p && p.options) || [];
  const extraOf = (p, opts) => groupsOf(p).reduce((t, g) => t + g.items.reduce((a, o) => a + (opts.includes(g.id + "." + o.id) ? o.price_cents : 0), 0), 0);
  const optsLabel = (p, opts) => groupsOf(p).flatMap((g) => g.items.filter((o) => opts.includes(g.id + "." + o.id)).map((o) => o.name)).join(", ");
  const unitOf = (l) => { const p = prodById(l.id); return p ? p.price_cents + extraOf(p, l.opts) : 0; };
  const cartCount = () => Object.values(state.cart).reduce((a, l) => a + l.qty, 0);
  const cartTotal = () => Object.values(state.cart).reduce((t, l) => t + unitOf(l) * l.qty, 0);
  function putInCart(id, opts, qty, note) {
    const key = [id, [...opts].sort().join(","), note].join("|");
    const l = state.cart[key];
    if (l) l.qty = Math.min(50, l.qty + qty); else state.cart[key] = { id, opts, qty, note };
  }

  /* ---------------- helpers públicos para los temas ---------------- */
  R.el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  R.overlay = (html, cls = "") => { const o = R.el(`<div class="fx-overlay ${cls}">${html}</div>`); $(".fx-layer").appendChild(o); return o; };
  R.anim = (el, kf, opts) => {
    if (!el || !el.isConnected) return Promise.resolve();
    const o = Object.assign({ fill: "forwards", easing: "ease" }, typeof opts === "number" ? { duration: opts } : opts);
    return el.animate(kf, o).finished.catch(() => {});
  };
  R.rect = (el) => el.getBoundingClientRect();
  R.rand = (a, b) => a + Math.random() * (b - a);
  R.bump = (el, cls = "bump") => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  R.vibrate = (p) => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) {} };
  R.toast = (msg) => {
    const layer = $(".toast-layer");
    $$(".toast", layer).forEach((t) => { t.classList.remove("in"); t.classList.add("out"); setTimeout(() => t.remove(), 400); });
    const t = R.el(`<div class="toast" role="status">${esc(msg)}</div>`);
    layer.appendChild(t);
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("in")));
    setTimeout(() => { t.classList.remove("in"); t.classList.add("out"); setTimeout(() => t.remove(), 450); }, 2600);
  };

  /* ---------------- métricas ---------------- */
  function track(type) {
    if (!cfg.trackUrl) return;
    try {
      const body = JSON.stringify({ slug: rest.slug, type });
      if (navigator.sendBeacon) navigator.sendBeacon(cfg.trackUrl, new Blob([body], { type: "application/json" }));
      else fetch(cfg.trackUrl, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    } catch (e) {}
  }

  /* ---------------- efectos por defecto ---------------- */
  const DEFAULT_FX = {
    async intro() {},
    async addToCart() {},
    async orderSent() {
      const o = R.overlay(`<div class="fx-check">${ICONS.check}</div><p>${tr("Pedido enviado!")}</p>`, "fx-default");
      await R.anim(o, [{ opacity: 0 }, { opacity: 1 }], 200); await sleep(900); await R.anim(o, [{ opacity: 1 }, { opacity: 0 }], 200); o.remove();
    },
    async callWaiter() {
      const o = R.overlay(`<div class="fx-check">${ICONS.bell}</div><p>${tr("Garçom a caminho")}</p>`, "fx-default");
      await R.anim(o, [{ opacity: 0 }, { opacity: 1 }], 200); await sleep(900); await R.anim(o, [{ opacity: 1 }, { opacity: 0 }], 200); o.remove();
    },
  };

  async function runFx(fn) {
    state.busy = true;
    app.classList.add("fx-busy");
    const layer = $(".fx-layer", app);
    let skipped = false, onTap;
    const skip = new Promise((res) => {
      const t0 = performance.now();
      onTap = (e) => {
        if (!e.target.closest(".fx-overlay") || performance.now() - t0 < 450 || skipped) return;
        skipped = true;
        const ovs = $$(".fx-overlay", app);
        Promise.all(ovs.map((o) => o.animate([{ opacity: getComputedStyle(o).opacity }, { opacity: 0 }], { duration: 180, fill: "forwards" }).finished.catch(() => {})))
          .then(() => { ovs.forEach((o) => o.remove()); res(); });
      };
      layer.addEventListener("pointerdown", onTap);
    });
    try { await Promise.race([Promise.resolve().then(fn), skip]); } catch (err) { console.error(err); }
    layer.removeEventListener("pointerdown", onTap);
    if (skipped) $$(".fx-overlay", app).forEach((o) => o.remove());
    app.classList.remove("fx-busy");
    state.busy = false;
  }

  /* ---------------- markup ---------------- */
  function linkBtn(cls, icon, title, sub, i, extra = "") {
    return `<button class="link ${cls}" style="--i:${i}" ${extra}><span class="ic">${ICONS[icon]}</span><span class="lt"><b>${title}</b><small>${sub}</small></span><span class="arr">${ICONS.arrow}</span></button>`;
  }

  function template() {
    const links = [];
    links.push(linkBtn("link-menu", "menu", tr("Ver cardápio"), ordering ? tr("Peça direto da sua mesa") : tr("Pratos, bebidas e preços"), links.length, 'data-go="menu"'));
    if (rest.reviewUrl) links.push(linkBtn("link-review", "star", tr("Avaliar no Google"), tr("Sua opinião ajuda muito a gente"), links.length));
    if (rest.wifi.ssid) links.push(`<div class="link link-wifi" style="--i:${links.length}">
        <button class="wifi-top" aria-expanded="false"><span class="ic">${ICONS.wifi}</span><span class="lt"><b>${tr("Wi-Fi grátis")}</b><small>${tr("Toque para ver a senha")}</small></span><span class="arr">${ICONS.arrow}</span></button>
        <div class="wifi-body"><div class="wifi-inner">
          <div class="wifi-row"><small>${tr("Rede")}</small><b>${esc(rest.wifi.ssid)}</b></div>
          ${rest.wifi.pass ? `<div class="wifi-row"><small>${tr("Senha")}</small><b>${esc(rest.wifi.pass)}</b></div><button class="copy-btn">${ICONS.copy}<span>${tr("Copiar senha")}</span></button>` : `<div class="wifi-row"><small>${tr("Senha")}</small><b>${tr("Rede aberta")}</b></div>`}
        </div></div>
      </div>`);
    if (rest.instagram) links.push(linkBtn("link-insta", "insta", "Instagram", esc(rest.instagram), links.length));
    if (ordering) links.push(linkBtn("link-waiter", "bell", tr("Chamar garçom"), tr("Ele vem até a sua mesa"), links.length));
    if (ordering) links.push(linkBtn("link-bill", "receipt", tr("Meus pedidos e conta"), tr("Acompanhe e peça a conta"), links.length, 'data-go="bill"'));
    const cartIcon = cfg.cartIcon || ICONS.bag;
    return `
<div class="device">
  <section class="screen s-home" data-screen="home">
    ${cfg.homeDecor || ""}
    <div class="home-hero">
      <div class="logo-mark">${rest.logoUrl ? `<img src="${esc(rest.logoUrl)}" alt="">` : `<span>${esc(rest.initials)}</span>`}</div>
      <p class="eyebrow">${rest.table ? tr("Mesa") + " " + esc(rest.table) : tr("Bem-vindo")}</p>
      <h1 class="r-name">${cfg.splitName ? esc(rest.name).split(" ").map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(" ") : esc(rest.name)}</h1>
      ${rest.tagline ? `<p class="r-tag">${esc(rest.tagline)}</p>` : ""}
    </div>
    <nav class="links">${links.join("")}</nav>
    <footer class="home-foot">
      <a class="staff-link" href="${esc(cfg.staffUrl || "/painel")}">${ICONS.lock}<span>${tr("Área do restaurante")}</span></a>
      <span class="made">${tr("feito com")} <b>Rango</b></span>
      <span class="lang-pick" role="group" aria-label="${tr("Idioma")}">${LANGS.map((l) => `<button type="button" class="lang-btn${l === lang ? " on" : ""}" data-lang="${l}" aria-pressed="${l === lang}">${l.toUpperCase()}</button>`).join("")}</span>
      <button type="button" class="mode-btn" aria-label="${tr("Modo claro ou escuro")}" title="${tr("Modo claro ou escuro")}">${s('<path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5a8.5 8.5 0 1 0 10.8 10.8z"/>')}${s('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>')}</button>
    </footer>
  </section>

  <section class="screen s-menu" data-screen="menu">
    <header class="m-head">
      <button class="back" data-go="home" aria-label="${tr("Voltar")}">${ICONS.back}</button>
      <div class="m-title"><small>${esc(rest.name)}${rest.table ? " · " + tr("Mesa") + " " + esc(rest.table) : ""}</small><h2>${tr("Cardápio")}</h2></div>
      <label class="m-search">${ICONS.search}<input type="search" enterkeyhint="search" autocomplete="off" placeholder="${tr("Buscar no cardápio")}" aria-label="${tr("Buscar no cardápio")}"></label>
      <button class="back m-search-btn" aria-label="${tr("Buscar")}" aria-expanded="false">${ICONS.search}${ICONS.close}</button>
      ${ordering ? `<button class="m-waiter link-waiter" aria-label="${tr("Chamar garçom")}">${ICONS.bell}</button>` : ""}
    </header>
    <div class="chips" role="tablist">${data.categories.map((c) => `<button class="chip${c.id === state.cat ? " on" : ""}" data-cat="${c.id}" role="tab">${esc(c.name)}</button>`).join("")}<span class="chip-ind"></span></div>
    <div class="items"></div>
  </section>

  <section class="screen s-status" data-screen="status">
    <div class="st-card">
      <div class="st-ico">${ICONS.check}</div>
      <h2 class="st-h">${tr("Pedido recebido!")}</h2>
      <p class="st-sub"></p>
      <ol class="steps">
        <li class="on"><span class="dot"></span><b>${tr("Recebido")}</b><small>${tr("Já está com a cozinha")}</small></li>
        <li><span class="dot"></span><b>${tr("Preparando")}</b><small>${tr("Com carinho")}</small></li>
        <li><span class="dot"></span><b>${tr("Pronto")}</b><small>${tr("Já vai chegar na mesa")}</small></li>
      </ol>
      <div class="st-list" aria-live="polite"></div>
      <button class="btn-main" data-go="menu">${tr("Pedir mais alguma coisa")}</button>
      <button class="btn-ghost" data-go="bill">${ICONS.receipt}<span>${tr("Ver pedidos e conta")}</span></button>
      <button class="btn-ghost link-waiter">${ICONS.bell}<span>${tr("Chamar garçom")}</span></button>
    </div>
  </section>

  <section class="screen s-status s-bill" data-screen="bill">
    <div class="st-card bill-card">
      <div class="bill-head">
        <button class="back" data-go="home" aria-label="${tr("Voltar")}">${ICONS.back}</button>
        <div><small>${esc(rest.name)}${rest.table ? " · " + tr("Mesa") + " " + esc(rest.table) : ""}</small><h2>${tr("Pedidos e conta")}</h2></div>
      </div>
      <div class="bill-list" aria-live="polite"></div>
      <div class="bill-sum"></div>
      <div class="bill-pix" hidden></div>
      <div class="bill-pay">
        <p class="bill-q">${tr("Como vai pagar?")}</p>
        <div class="pay-opts" role="radiogroup" aria-label="${tr("Forma de pagamento")}">
          ${["Pix", "Cartão", "Dinheiro"].map((m, i) => `<button class="pay-opt${i === 0 ? " on" : ""}" data-pay="${m}" role="radio" aria-checked="${i === 0}">${tr(m)}</button>`).join("")}
        </div>
        <button class="btn-main bill-btn">${tr("Pedir a conta")}</button>
        <p class="bill-note">${tr("O garçom traz a conta e a maquininha até a mesa.")}</p>
      </div>
      <button class="btn-ghost" data-go="menu">${ICONS.menu}<span>${tr("Pedir mais alguma coisa")}</span></button>
    </div>
  </section>

  <div class="cartbar">
    <button class="cart-btn"><span class="cart-ic">${cartIcon}<span class="cart-count">0</span></span><span class="cart-label">${tr("Ver pedido")}</span><span class="cart-total">R$ 0,00</span></button>
  </div>

  <div class="sheet-wrap cart-wrap" inert>
    <div class="sheet-back"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${tr("Seu pedido")}" tabindex="-1">
      <div class="sheet-grip"></div>
      <h3>${tr("Seu pedido")} <small>${rest.table ? tr("Mesa") + " " + esc(rest.table) : ""}</small></h3>
      <div class="sheet-items"></div>
      <div class="tab-box">
        <span class="tab-title">${tr("Comanda")}</span>
        <div class="tab-pick" role="radiogroup" aria-label="${tr("Comanda")}" hidden></div>
        <label class="tab-name"><span>${tr("Nome da nova comanda")}</span><input placeholder="${tr("Seu nome, ou “Ana e Bruno”")}"></label>
        <small class="tab-help">${tr("Vão dividir a conta? Cada pessoa ou casal abre a sua comanda, e a conta sai separada.")}</small>
      </div>
      <div class="sheet-total"><span>${tr("Total")}</span><b>R$ 0,00</b></div>
      <p class="send-note" hidden>${tr("O garçom precisa abrir a mesa antes do primeiro pedido.")}</p>
      <button class="btn-main send-btn">${tr("Enviar para a cozinha")}</button>
    </div>
  </div>

  <div class="sheet-wrap dish-wrap" inert>
    <div class="sheet-back"></div>
    <div class="sheet dish" role="dialog" aria-modal="true" tabindex="-1"></div>
  </div>

  <div class="fx-layer"></div>
  <div class="toast-layer" aria-live="polite"></div>
</div>`;
  }

  function photo(m) {
    return m.photo_url
      ? `<img class="item-img" src="${esc(m.photo_url)}" alt="${esc(m.name)}" loading="lazy">`
      : `<div class="item-img item-img-empty" aria-hidden="true"><span>${esc(m.name.slice(0, 1))}</span></div>`;
  }

  const fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function renderItems() {
    const list = $(".items", app);
    const words = fold(state.q).split(/\s+/).filter(Boolean);
    const items = data.products.filter((m) => {
      if (!words.length) return m.category_id === state.cat;
      const text = fold([m.name, m.description, m.tag, (data.categories.find((c) => c.id === m.category_id) || {}).name].join(" "));
      return words.every((w) => text.includes(w));
    });
    app.classList.toggle("is-searching", words.length > 0);
    list.innerHTML = items.length ? items.map((m, i) => `
      <article class="item${ordering ? "" : " no-order"}" style="--i:${Math.min(i, 8)}" data-open="${m.id}">
        <div class="item-img-wrap">${photo(m)}${m.tag ? `<span class="item-tag">${esc(m.tag)}</span>` : ""}</div>
        <div class="item-body">
          <h3><button class="item-open" data-open="${m.id}">${esc(m.name)}</button></h3>
          ${m.description ? `<p>${esc(m.description)}</p>` : ""}
          <div class="item-foot"><span class="price">${fmt(m.price_cents)}</span>${ordering ? `<button class="add" data-id="${m.id}" aria-label="${esc(tr("Adicionar {p}", { p: m.name }))}">${ICONS.plus}</button>` : ""}</div>
        </div>
      </article>`).join("") : `<p class="items-empty">${words.length ? esc(tr("Nada encontrado para “{q}”.", { q: state.q.trim() })) : tr("Nenhum item nesta categoria por enquanto.")}</p>`;
    list.classList.remove("enter"); void list.offsetWidth; if (!words.length) list.classList.add("enter");
    requestAnimationFrame(moveChipInd);
  }

  function setSearch(open) {
    const head = $(".m-head", app), btn = $(".m-search-btn", app), input = $(".m-search input", app);
    head.classList.toggle("searching", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.setAttribute("aria-label", tr(open ? "Fechar busca" : "Buscar"));
    if (open) { input.focus(); return; }
    input.value = "";
    if (state.q) { state.q = ""; renderItems(); }
  }

  /* ---------------- detalle del plato: foto grande, adicionales, alérgenos ---------------- */
  function renderDish() {
    const d = state.dish, m = d && prodById(d.id);
    if (!m) return;
    const rule = (g) => (g.min === g.max ? tr("Escolha {n}", { n: g.max }) : g.max > 1 ? tr("Escolha até {n}", { n: g.max }) : tr("Opcional"));
    const row = (g, o) => {
      const v = g.id + "." + o.id, price = o.price_cents ? `<em>+ ${fmt(o.price_cents)}</em>` : "";
      return ordering
        ? `<label class="opt-row"><input type="${g.min === 1 && g.max === 1 ? "radio" : "checkbox"}" name="opt-${esc(g.id)}" value="${esc(v)}"><span>${esc(o.name)}</span>${price}</label>`
        : `<div class="opt-row"><span>${esc(o.name)}</span>${price}</div>`;
    };
    const box = $(".dish", app);
    box.setAttribute("aria-label", m.name);
    box.innerHTML = `
      <button class="dish-x" aria-label="${tr("Fechar")}">${ICONS.close}</button>
      ${m.photo_url ? `<img class="dish-img" src="${esc(m.photo_url)}" alt="${esc(m.name)}">` : ""}
      <h3>${esc(m.name)}</h3>
      ${m.description ? `<p class="dish-desc">${esc(m.description)}</p>` : ""}
      ${m.allergens ? `<p class="dish-alg"><b>${tr("Contém:")}</b> ${esc(m.allergens)}</p>` : ""}
      ${groupsOf(m).map((g) => `<fieldset class="opt" data-g="${esc(g.id)}"><legend><b>${esc(g.name)}</b><small>${rule(g)}</small></legend>${g.items.map((o) => row(g, o)).join("")}</fieldset>`).join("")}
      ${ordering ? `<label class="s-note">${ICONS.note}<input class="dish-note" maxlength="140" aria-label="${tr("Observação")}" placeholder="${tr("Observação (ex.: sem cebola, ao ponto)")}"></label>
      <div class="dish-foot"><span class="qty"><button data-dq="-1" aria-label="${tr("Menos")}">${ICONS.minus}</button><b class="dish-q"></b><button data-dq="1" aria-label="${tr("Mais")}">${ICONS.plus}</button></span><button class="btn-main dish-add"></button></div>`
      : `<p class="dish-price">${fmt(m.price_cents)}</p>`}`;
    dishTotal();
  }
  function dishTotal() {
    const d = state.dish, b = $(".dish-add", app);
    if (!d || !b) return;
    $(".dish-q", app).textContent = d.qty;
    b.textContent = `${tr("Adicionar")} · ${fmt(unitOf(d) * d.qty)}`;
  }
  let lastFocus = null;
  /** muestra u oculta una de las dos hojas (pedido o plato); cerrada no se puede enfocar */
  function toggleSheet(wrap, cls, open) {
    if (app.classList.contains(cls) === open) return;
    const el = $(wrap, app);
    if (open) lastFocus = document.activeElement;
    app.classList.toggle(cls, open);
    el.inert = !open;
    const sh = $(".sheet", el);
    if (open) { sh.scrollTop = 0; sh.focus({ preventScroll: true }); }
    else if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    syncHistory();
  }
  function openDish(id) {
    if (id) { state.dish = { id, opts: [], qty: 1, note: "" }; renderDish(); }
    toggleSheet(".dish-wrap", "dish-open", Boolean(id));
  }
  function addDish() {
    const d = state.dish, m = prodById(d.id);
    const bad = groupsOf(m).find((g) => g.items.filter((o) => d.opts.includes(g.id + "." + o.id)).length < g.min);
    if (bad) {
      R.toast(tr("Falta escolher “{g}”.", { g: bad.name })); R.vibrate([30, 60, 30]);
      const f = $$(".opt", app).find((x) => x.dataset.g === bad.id);
      if (f) { f.scrollIntoView({ block: "center", behavior: REDUCED ? "auto" : "smooth" }); R.bump(f, "miss"); }
      return;
    }
    putInCart(d.id, d.opts, d.qty, d.note.replace(/\s+/g, " ").trim());
    R.vibrate(12);
    openDish(null);
    renderCart();
    R.bump($(".cart-btn", app)); R.bump($(".cart-count", app), "pop");
    R.toast(tr("{p} no pedido", { p: m.name }));
  }

  function moveChipInd() {
    const on = $(".chip.on", app), ind = $(".chip-ind", app);
    if (!on || !ind || !on.offsetWidth) return;
    ind.style.width = on.offsetWidth + "px";
    ind.style.transform = `translateX(${on.offsetLeft}px)`;
  }

  function renderCart() {
    const n = cartCount();
    $(".cart-count", app).textContent = n;
    $(".cart-total", app).textContent = fmt(cartTotal());
    app.classList.toggle("has-cart", n > 0);
    app.style.setProperty("--cart-n", n);
    $(".sheet-items", app).innerHTML = Object.entries(state.cart).map(([key, l]) => {
      const m = prodById(l.id), k = esc(key), opts = optsLabel(m, l.opts);
      return `<div class="s-line"><div class="s-row">${m.photo_url ? `<img src="${esc(m.photo_url)}" alt="">` : ""}<span class="s-name"><b>${esc(m.name)}</b>${opts ? `<i>${esc(opts)}</i>` : ""}<small>${fmt(unitOf(l) * l.qty)}</small></span>
        <span class="qty"><button data-dec="${k}" aria-label="${tr("Menos")}">${ICONS.minus}</button><b>${l.qty}</b><button data-inc="${k}" aria-label="${tr("Mais")}">${ICONS.plus}</button></span></div>
        ${ordering ? `<label class="s-note">${ICONS.note}<input data-note="${k}" maxlength="140" aria-label="${tr("Observação")}" placeholder="${tr("Observação (ex.: sem cebola, ao ponto)")}" value="${esc(l.note)}"></label>` : ""}</div>`;
    }).join("") || `<p class="s-empty">${tr("Seu pedido está vazio")}</p>`;
    $(".sheet-total b", app).textContent = fmt(cartTotal());
  }

  /* ---------------- navegación: sale una, después entra la otra ---------------- */
  const ORDER = ["home", "menu", "status", "bill"];

  /* El botón "atrás" del celular cierra la hoja abierta o vuelve al inicio, en vez de salir de la página.
     Cada nivel (inicio, pantalla, hoja) es una entrada del historial y se mantiene igual a lo que se ve. */
  const embedded = (() => { try { return window.top !== window; } catch (e) { return true; } })();
  const nav = { have: 0, pending: false, popping: false };
  const sheetOpen = () => app.classList.contains("sheet-open") || app.classList.contains("dish-open");
  function syncHistory() {
    if (embedded || nav.pending || nav.popping) return;
    const want = (state.screen === "home" ? 0 : 1) + (sheetOpen() ? 1 : 0);
    while (nav.have < want) { nav.have++; history.pushState({ rangoDepth: nav.have }, ""); }
    if (nav.have > want) { nav.pending = true; history.go(want - nav.have); }
  }
  async function onPop(e) {
    if (!app.isConnected) return;
    nav.have = (e.state && e.state.rangoDepth) || 0;
    if (nav.pending) { nav.pending = false; syncHistory(); return; }
    if (nav.popping) return;
    nav.popping = true;
    while (state.navigating || state.busy) await sleep(60);
    if (sheetOpen()) { openDish(null); openSheet(false); }
    if (nav.have === 0) await go("home");
    nav.popping = false;
    syncHistory();
  }

  async function go(name) {
    if (state.screen === name || state.navigating) return;
    state.navigating = true;
    const from = $(`.screen[data-screen="${state.screen}"]`, app);
    const to = $(`.screen[data-screen="${name}"]`, app);
    const dir = ORDER.indexOf(name) >= ORDER.indexOf(state.screen) ? 1 : -1;
    openDish(null);
    openSheet(false);
    clearTimers();
    from.classList.remove("enter");
    if (!REDUCED) await R.anim(from, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-18 * dir}px)` }], { duration: 170, easing: "cubic-bezier(.4,0,1,1)", fill: "none" });
    from.classList.remove("active");
    state.screen = name;
    app.dataset.screen = name;
    syncHistory();
    to.classList.add("active");
    to.scrollTop = 0;
    if (name === "menu") { renderItems(); track("menu_open"); }
    // estado y conta se actualizan solos mientras están abiertos
    if (name === "status" || name === "bill") { renderGuest(); refresh(); }
    void to.offsetWidth;
    to.classList.add("enter");
    if (!REDUCED) await R.anim(to, [{ opacity: 0, transform: `translateX(${22 * dir}px)` }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(0,0,.2,1)", fill: "none" });
    state.navigating = false;
  }
  R.go = go;

  function clearTimers() { state.timers.forEach(clearTimeout); state.timers = []; }
  function openSheet(open) { if (open) { renderTabPick(); renderSend(); } toggleSheet(".cart-wrap", "sheet-open", open); }

  /* comandas de la mesa: botones con las que ya existen + "Nova comanda" */
  const sameName = (a, b) => String(a || "").toLowerCase() === String(b || "").toLowerCase();
  function tableTabs() { return state.guest ? [...new Set(state.guest.items.map((i) => i.tab))] : []; }
  function renderTabPick() {
    const box = $(".tab-pick", app);
    if (!box) return;
    const names = tableTabs(), mine = myTab();
    // primera vez: la comanda que usó este celular, si sigue en la mesa; si no, una nueva
    if (state.tabSel === undefined || (state.tabSel && !names.some((n) => sameName(n, state.tabSel)))) state.tabSel = names.find((n) => sameName(n, mine)) || "";
    box.innerHTML = names.map((n) => {
      const on = sameName(n, state.tabSel);
      return `<button type="button" class="tab-chip${on ? " on" : ""}" role="radio" aria-checked="${on}" data-tabsel="${esc(n)}">${esc(n)}${sameName(n, mine) ? ` <em>${tr("você")}</em>` : ""}</button>`;
    }).join("") + `<button type="button" class="tab-chip new${state.tabSel ? "" : " on"}" role="radio" aria-checked="${!state.tabSel}" data-tabsel="">${tr("+ Nova comanda")}</button>`;
    box.hidden = !names.length;
    $(".tab-name", app).hidden = Boolean(state.tabSel);
    $(".tab-name span", app).textContent = tr(names.length ? "Nome da nova comanda" : "Comanda de");
  }

  /** mesa sin abrir por el equipo (opción del dueño): en lugar de enviar, llama al garçom */
  const locked = () => Boolean(state.guest && state.guest.can_order === false);
  function renderSend() {
    const btn = $(".send-btn", app);
    if (!btn || state.sending) return;
    btn.textContent = tr(locked() ? "Chamar garçom para abrir a mesa" : "Enviar para a cozinha");
    $(".send-note", app).hidden = !locked();
  }

  /* ---------------- acciones (pedido y garçom: plan Garçom) ---------------- */
  function cartTarget() {
    const bar = $(".cartbar", app);
    if (!app.classList.contains("has-cart")) {
      bar.style.transition = "none";
      app.classList.add("has-cart");
      const r = R.rect($(".cart-ic", app));
      app.classList.remove("has-cart");
      void bar.offsetWidth;
      bar.style.transition = "";
      app.classList.add("has-cart");
      return r;
    }
    return R.rect($(".cart-ic", app));
  }

  async function add(id, btn) {
    if (state.busy || !ordering) return;
    // con adicionales o punto de la carne hay que elegir primero
    if (groupsOf(prodById(id)).length) { openDish(id); return; }
    putInCart(id, [], 1, "");
    R.bump(btn, "pressed");
    R.vibrate(12);
    const img = btn.closest(".item").querySelector(".item-img");
    const targetRect = cartTarget();
    if (!REDUCED && state.flights < 3 && img && img.tagName === "IMG") {
      state.flights++;
      try { await fx.addToCart(img, $(".cart-ic", app), prodById(id), targetRect); } catch (e) { console.error(e); }
      state.flights--;
    }
    renderCart();
    R.bump($(".cart-btn", app));
    R.bump($(".cart-count", app), "pop");
  }

  /* ---------------- API de la mesa ---------------- */
  async function api(body) {
    let res;
    try { res = await fetch(cfg.orderApi, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" }); }
    catch (e) { throw new Error(tr("Sem conexão. Tente de novo.")); }
    let data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error(data.error || tr("Sem conexão. Tente de novo."));
    return data;
  }
  const TAB_KEY = () => "rango-tab-" + rest.slug;
  const myTab = () => { try { return localStorage.getItem(TAB_KEY()) || ""; } catch (e) { return ""; } };
  const myLabel = () => myTab() || "Mesa " + rest.table;

  const newRef = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12));
  async function sendOrder() {
    if (!cartCount() || state.busy || state.navigating || state.sending) return;
    if (locked()) { openSheet(false); await callWaiter(); return; }
    const input = $(".tab-name input", app);
    const name = (state.tabSel || input.value).replace(/\s+/g, " ").trim().slice(0, 30);
    try { if (name) localStorage.setItem(TAB_KEY(), name); } catch (e) {}
    const items = Object.values(state.cart).map((l) => ({ product_id: l.id, qty: l.qty, notes: l.note, options: l.opts }));
    const tab = name || myLabel(), sign = JSON.stringify([tab, items]);
    // el mismo pedido reintentado (se cortó la señal) lleva el mismo código: el servidor no lo carga dos veces
    if (!state.ref || state.ref.sign !== sign) state.ref = { id: newRef(), sign };
    const btn = $(".send-btn", app);
    state.sending = true; btn.disabled = true; btn.textContent = tr("Enviando…");
    let res;
    try { res = await api({ action: "order", tab, items, ref: state.ref.id }); }
    catch (e) { R.toast(e.message); R.vibrate([30, 60, 30]); return; }
    finally { state.sending = false; btn.disabled = false; renderSend(); }
    const total = cartTotal(), count = cartCount();
    openSheet(false);
    R.vibrate([10, 40, 20]);
    await sleep(320);
    await runFx(() => fx.orderSent({ name: esc(res.tab), table: esc(rest.table), count, total }));
    state.cart = {}; state.ref = null;
    state.tabSel = res.tab; input.value = "";
    renderCart();
    if (res.state) state.guest = res.state;
    await go("status");
  }

  async function callWaiter() {
    if (state.busy || state.navigating || !ordering) return;
    R.vibrate(15);
    let res;
    try { res = await api({ action: "call", type: "waiter" }); }
    catch (e) { R.toast(e.message); return; }
    await runFx(() => fx.callWaiter());
    R.toast(res.already ? tr("O garçom já foi avisado. Ele está a caminho!") : tr("Avisamos o garçom da mesa {n}", { n: rest.table }));
    refresh();
  }

  async function requestBill() {
    if (state.busy || state.navigating || state.sending) return;
    const btn = $(".bill-btn", app);
    state.sending = true; btn.disabled = true;
    let res;
    try { res = await api({ action: "call", type: "bill", note: state.pay }); }
    catch (e) { R.toast(e.message); return; }
    finally { state.sending = false; btn.disabled = false; }
    R.vibrate(15);
    await runFx(() => (fx.billRequested || fx.callWaiter)());
    R.toast(tr(res.already ? "A conta já foi pedida. O garçom está a caminho!" : "Pronto! O garçom já vai trazer a conta."));
    await refresh();
  }

  /* ---------------- estado de la mesa (se actualiza solo) ---------------- */
  const STATUS = { queued: "Na fila", preparing: "Preparando", ready: "Pronto", delivered: "Na mesa" };
  async function refresh() {
    if (!ordering) return;
    try {
      const prev = state.guest;
      state.guest = await api();
      // la mesa se cerró (pagó): se empieza de cero
      if (prev && prev.session_id && !state.guest.session_id) { R.toast(tr("Conta fechada. Obrigado e volte sempre!")); state.readySeen = {}; state.tabSel = undefined; }
      // aviso cuando algo de mi comanda queda pronto
      const mine = state.guest.items.filter((i) => i.tab.toLowerCase() === myLabel().toLowerCase());
      const fresh = mine.filter((i) => i.status === "ready" && !state.readySeen[i.id]);
      fresh.forEach((i) => (state.readySeen[i.id] = 1));
      if (prev && fresh.length) { R.toast(fresh.length === 1 ? tr("{p} está pronto!", { p: fresh[0].name }) : tr("Seu pedido está pronto!")); R.vibrate([20, 60, 20]); }
      renderGuest();
      if (app.classList.contains("sheet-open")) { renderTabPick(); renderSend(); }
    } catch (e) { /* sin conexión: se reintenta en el próximo ciclo */ }
  }
  /* cada 5 s con el estado o la cuenta abiertos; cada 15 s en las otras pantallas mientras haya algo pendiente
     (un plato en camino o un llamado sin atender: con esto el servidor también re-avisa al equipo) */
  function startPoll() {
    clearInterval(state.poll);
    state.poll = setInterval(() => {
      if (document.hidden) return;
      state.tick++;
      const g = state.guest;
      const near = state.screen === "status" || state.screen === "bill" || (sheetOpen() && locked());
      const waiting = !g || g.calls.waiter || g.calls.bill || g.items.some((i) => i.status !== "delivered");
      if (near || (waiting && state.tick % 3 === 0)) refresh();
    }, 5000);
  }

  function itemRow(i) {
    return `<div class="g-row st-${i.status}"><span class="g-q">${i.qty}×</span><span class="g-n"><b>${esc(i.name)}</b>${i.notes ? `<small>${esc(i.notes)}</small>` : ""}</span><span class="g-st">${tr(STATUS[i.status] || "")}</span></div>`;
  }

  function renderGuest() {
    const g = state.guest;
    if (!g || !app) return;
    const label = myLabel();
    const isMe = (t) => t.toLowerCase() === label.toLowerCase();
    const mine = g.items.filter((i) => isMe(i.tab));
    // pantalla de estado: el paso más atrasado de lo que todavía no llegó a la mesa
    const pending = mine.filter((i) => i.status !== "delivered");
    const stage = !mine.length ? -1 : !pending.length ? 3 : pending.some((i) => i.status === "queued") ? 0 : pending.some((i) => i.status === "preparing") ? 1 : 2;
    $$('.screen[data-screen="status"] .steps li', app).forEach((li, i) => li.classList.toggle("on", stage >= i));
    $(".st-h", app).textContent = tr(stage < 0 ? "Nada pedido ainda" : stage === 0 ? "Pedido recebido!" : stage === 1 ? "Preparando seu pedido" : stage === 2 ? "Pronto! Já vai chegar" : "Tudo na mesa. Bom apetite!");
    $(".st-sub", app).textContent = tr("Comanda de {n}", { n: label }) + (rest.table ? ` · ${tr("Mesa")} ${rest.table}` : "");
    $(".st-list", app).innerHTML = mine.slice().reverse().map(itemRow).join("");

    // conta: todo lo de la mesa, por comanda (la mía primero)
    const tabs = [...new Set(g.items.map((i) => i.tab))].sort((a, b) => Number(isMe(b)) - Number(isMe(a)));
    $(".bill-list", app).innerHTML = g.items.length
      ? tabs.map((t) => {
        const its = g.items.filter((i) => i.tab === t);
        const sub = its.reduce((a, i) => a + i.qty * i.unit_price_cents, 0);
        const pctT = g.service_fee_pct || 0;
        const withFee = pctT ? `<div class="bill-tab-fee"><span>${tr("Com serviço ({n}%)", { n: pctT })}</span><b>${fmt(sub + Math.round((sub * pctT) / 100))}</b></div>` : "";
        return `<div class="bill-tab${isMe(t) ? " me" : ""}"><h4><span>${esc(t)}${isMe(t) ? ` <em>${tr("você")}</em>` : ""}</span><b>${fmt(sub)}</b></h4>${its.map(itemRow).join("")}${withFee}</div>`;
      }).join("")
      : `<p class="bill-empty">${tr("Nada pedido nesta mesa ainda.")}</p>`;
    const pct = g.service_fee_pct || 0, paid = g.paid_cents || 0;
    const fee = Math.round((g.subtotal_cents * pct) / 100);
    // con pagos hechos manda el servidor: el servicio solo corre sobre lo que falta, igual que en la caja
    const due = paid ? g.due_cents : g.subtotal_cents + fee;
    const line = (a, b, cls) => `<div${cls ? ` class="${cls}"` : ""}><span>${a}</span><b>${b}</b></div>`;
    $(".bill-sum", app).innerHTML = !g.items.length ? ""
      : line(tr("Consumo"), fmt(g.subtotal_cents))
        + (paid ? line(tr("Já pago"), "− " + fmt(paid)) + (due ? line(tr("Falta pagar"), fmt(due), "bill-total") : `<p class="bill-ok">${tr("Conta paga. Obrigado!")}</p>`)
          : (pct ? line(tr("Serviço ({n}%, opcional)", { n: pct }), fmt(fee)) : "") + line(tr("Total"), fmt(due), "bill-total"));
    $(".bill-pay", app).hidden = !g.items.length || !due;
    renderPix(g, label, tabs.length);
    const asked = Boolean(g.calls && g.calls.bill);
    $(".bill-btn", app).textContent = tr(asked ? "Conta pedida · o garçom já vem" : "Pedir a conta");
    $(".bill-btn", app).classList.toggle("done", asked);
  }

  /** Pix copia e cola con el valor puesto: la comanda propia o la mesa entera */
  function renderPix(g, label, nTabs) {
    const box = $(".bill-pix", app), pix = g.pix;
    const mine = pix && pix.tabs[Object.keys(pix.tabs).find((k) => sameName(k, label))];
    box.hidden = !pix || !g.due_cents || state.pay !== "Pix";
    if (box.hidden) { box.dataset.code = ""; return; }
    const all = state.pixAll || !mine || nTabs < 2, code = all ? pix.all : mine;
    if (box.dataset.code === code) return;
    box.dataset.code = code;
    box.innerHTML = `<p class="bill-q">${tr("Pagar agora com Pix")}</p>
      ${mine && nTabs > 1 ? `<div class="pix-who" role="radiogroup">${[[false, "Minha comanda"], [true, "Mesa toda"]].map(([v, k]) => `<button class="tab-chip${v === all ? " on" : ""}" role="radio" aria-checked="${v === all}" data-pixall="${v ? 1 : ""}">${tr(k)}</button>`).join("")}</div>` : ""}
      <button class="btn-ghost pix-copy">${ICONS.copy}<span>${tr("Copiar código Pix")} · ${fmt(pixCents(code))}</span></button>
      <p class="bill-note">${tr("Cole no app do seu banco, em Pix copia e cola. Depois mostre o comprovante ao garçom.")}</p>`;
  }
  /** el valor que lleva el código (campo 54, después de la moneda 986) */
  function pixCents(code) { const i = code.indexOf("530398654") + 9, n = Number(code.substr(i, 2)); return Math.round(Number(code.substr(i + 2, n)) * 100); }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    const a = R.el('<textarea readonly style="position:fixed;opacity:0"></textarea>');
    a.value = text; document.body.appendChild(a); a.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    a.remove(); return ok;
  }

  function setLang(l) {
    lang = l; state.q = "";
    try { localStorage.setItem("rango-guest-lang", l); } catch (e) {}
    app.innerHTML = template();
    $(".s-home", app).classList.add("active", "enter");
    renderCart();
    const input = $(".tab-name input", app); input.value = myTab(); input.maxLength = 30;
    const b = $(`.lang-btn[data-lang="${l}"]`, app); if (b) b.focus();
  }

  /* ---------------- eventos ---------------- */
  function bind() {
    app.addEventListener("click", (e) => {
      const t = e.target.closest("button, .sheet-back, .item");
      // claro / oscuro: lo guarda en el celular (igual que el painel)
      if (t && t.classList.contains("mode-btn")) {
        const dark = document.documentElement.getAttribute("data-mode") !== "dark";
        try { localStorage.setItem("rango_mode", dark ? "dark" : "light"); } catch (er) {}
        if (window.__rangoMode) window.__rangoMode();
        R.vibrate(8);
        return;
      }
      if (!t || state.busy) return;
      if (t.dataset.lang) { if (t.dataset.lang !== lang) setLang(t.dataset.lang); return; }
      if (t.dataset.go) { if (!state.navigating) go(t.dataset.go); return; }
      if (t.dataset.cat) {
        if (t.classList.contains("on")) return;
        $$(".chip", app).forEach((c) => c.classList.toggle("on", c === t));
        state.cat = t.dataset.cat; renderItems(); t.scrollIntoView({ inline: "center", block: "nearest", behavior: REDUCED ? "auto" : "smooth" }); return;
      }
      if (t.classList.contains("add")) { add(t.dataset.id, t); return; }
      if (t.dataset.open) { openDish(t.dataset.open); return; }
      if (t.classList.contains("m-search-btn")) { setSearch(!$(".m-head", app).classList.contains("searching")); return; }
      if (t.classList.contains("dish-x")) { openDish(null); return; }
      if (t.classList.contains("dish-add")) { addDish(); return; }
      if (t.dataset.dq) { state.dish.qty = Math.max(1, Math.min(50, state.dish.qty + Number(t.dataset.dq))); dishTotal(); return; }
      if (t.dataset.pixall !== undefined) { state.pixAll = Boolean(t.dataset.pixall); renderGuest(); return; }
      if (t.classList.contains("pix-copy")) {
        copyText($(".bill-pix", app).dataset.code).then((ok) => { if (ok) { R.vibrate(12); R.toast(tr("Código copiado!")); } });
        return;
      }
      if (t.dataset.inc) { const l = state.cart[t.dataset.inc]; l.qty = Math.min(50, l.qty + 1); renderCart(); return; }
      if (t.dataset.dec) { if (--state.cart[t.dataset.dec].qty <= 0) delete state.cart[t.dataset.dec]; renderCart(); if (!cartCount()) openSheet(false); return; }
      if (t.classList.contains("cart-btn")) { if (cartCount()) openSheet(true); return; }
      if (t.classList.contains("sheet-back")) { openDish(null); openSheet(false); return; }
      if (t.classList.contains("send-btn")) { sendOrder(); return; }
      if (t.dataset.tabsel !== undefined) {
        state.tabSel = t.dataset.tabsel; R.vibrate(8); renderTabPick();
        if (!state.tabSel) $(".tab-name input", app).focus();
        return;
      }
      if (t.classList.contains("link-waiter")) { callWaiter(); return; }
      if (t.classList.contains("bill-btn")) { requestBill(); return; }
      if (t.dataset.pay) { state.pay = t.dataset.pay; $$(".pay-opt", app).forEach((b) => { b.classList.toggle("on", b === t); b.setAttribute("aria-checked", String(b === t)); }); renderGuest(); return; }
      if (t.classList.contains("link-review")) { R.bump(t, "pressed"); track("review_click"); window.open(rest.reviewUrl, "_blank", "noopener"); return; }
      if (t.classList.contains("link-insta")) { R.bump(t, "pressed"); window.open("https://instagram.com/" + rest.instagram.replace(/^@/, ""), "_blank", "noopener"); return; }
      if (t.classList.contains("wifi-top")) { const w = t.parentElement; w.classList.toggle("open"); t.setAttribute("aria-expanded", w.classList.contains("open")); return; }
      if (t.classList.contains("copy-btn")) {
        copyText(rest.wifi.pass);
        track("wifi_copy");
        t.classList.add("copied"); $("span", t).textContent = tr("Senha copiada!");
        setTimeout(() => { t.classList.remove("copied"); $("span", t).textContent = tr("Copiar senha"); }, 1800);
      }
    });
    window.addEventListener("resize", moveChipInd);
    app.addEventListener("input", (e) => {
      const el = e.target, id = el.dataset && el.dataset.note;
      if (id && state.cart[id]) state.cart[id].note = el.value;
      else if (el.classList.contains("dish-note") && state.dish) state.dish.note = el.value;
      else if (el.closest(".m-search")) { state.q = el.value; renderItems(); }
    });
    app.addEventListener("change", (e) => {
      const el = e.target, box = el.closest(".opt");
      if (!box || !state.dish) return;
      const g = groupsOf(prodById(state.dish.id)).find((x) => x.id === box.dataset.g);
      const on = $$("input:checked", box);
      if (on.length > g.max) {
        if (g.max === 1) on.forEach((x) => { if (x !== el) x.checked = false; });
        else { el.checked = false; R.toast(tr("Dá para escolher até {n}.", { n: g.max })); }
      }
      state.dish.opts = $$(".opt input:checked", app).map((x) => x.value);
      dishTotal();
    });
    app.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (sheetOpen()) { openDish(null); openSheet(false); }
      else if ($(".m-head", app).classList.contains("searching")) setSearch(false);
    });
    if (!embedded) {
      if (history.state && history.state.rangoDepth) history.replaceState({ rangoDepth: 0 }, "");
      window.addEventListener("popstate", onPop);
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden && ordering && state.guest && state.guest.session_id) refresh(); });
  }

  /* ---------------- arranque ----------------
     Rango.start({ ...window.RangoTheme, mount, data: { restaurant, categories, products, plan }, trackUrl, staffUrl })
  */
  R.start = function (c) {
    cfg = Object.assign({}, c || {});
    data = cfg.data;
    const r = data.restaurant;
    rest = { slug: r.slug, name: r.name, initials: r.initials || r.name.slice(0, 2).toUpperCase(), tagline: r.tagline, table: cfg.table || "", reviewUrl: r.review_url, instagram: r.instagram, logoUrl: r.logo_url, wifi: { ssid: r.wifi_ssid, pass: r.wifi_password } };
    // se pide solo desde el QR de una mesa (plan Garçom): cfg.orderApi lo pone la página /[slug]/m/[token]
    ordering = data.plan === "garcom" && Boolean(cfg.orderApi);
    state.cat = (data.categories.find((c) => data.products.some((p) => p.category_id === c.id)) || data.categories[0] || {}).id;
    fx = REDUCED ? Object.assign({}, DEFAULT_FX) : Object.assign({}, DEFAULT_FX, cfg.fx || {});
    app = cfg.mount;
    app.id = "app";
    if (REDUCED) app.classList.add("reduced");
    lang = LANGS.includes(cfg.lang) ? cfg.lang : "pt";
    if (cfg.trackUrl) try { const l = localStorage.getItem("rango-guest-lang"); if (LANGS.includes(l)) lang = l; } catch (e) {}
    app.innerHTML = template();
    renderCart();
    bind();
    if (ordering) {
      const tabInput = $(".tab-name input", app);
      tabInput.value = myTab();
      tabInput.maxLength = 30;
      refresh();
      startPoll();
    }

    // un escaneo por sesión del navegador
    try { const k = "rango-scan-" + rest.slug; if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, "1"); track("scan"); } } catch (e) { track("scan"); }

    app.dataset.screen = "home";
    $(".s-home", app).classList.add("active");
    app.classList.add("booting");
    const boot = async () => {
      try { await fx.intro(app); } catch (e) { console.error(e); }
      app.classList.remove("booting");
      app.classList.add("ready");
      $(".s-home", app).classList.add("enter");
    };
    const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, sleep(1200)]) : Promise.resolve();
    fontsReady.then(() => requestAnimationFrame(boot));
  };
})();
