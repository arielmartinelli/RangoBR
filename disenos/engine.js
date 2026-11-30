/* =====================================================================
   Rango · motor común de los temas
   Arma las pantallas (QR del local, cardápio, pedido, login, painel) y
   deja que cada tema ponga su estilo y sus animaciones propias (fx).

   Reglas para que las animaciones no se pisen:
   - Las pantallas salen primero y recién después entra la nueva.
   - Solo corre una animación grande (overlay) a la vez; mientras dura,
     la app ignora toques y navegación. Tocar el overlay lo saltea.
   - Si el sistema pide "reducir movimiento", se usan efectos mínimos.
   ===================================================================== */
(function () {
  "use strict";

  const R = (window.Rango = {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmt = (c) => "R$ " + (c / 100).toFixed(2).replace(".", ",");
  const REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  R.$ = $; R.$$ = $$; R.sleep = sleep; R.fmt = fmt; R.reduced = REDUCED;

  /* ---------------- datos de la demo ---------------- */
  const DEFAULT_REST = {
    name: "Boteco da Vila",
    initials: "BV",
    tagline: "Petiscos, chopp gelado e samba desde 1998",
    table: 7,
    wifi: { ssid: "BotecoDaVila", pass: "caipirinha2026" },
  };

  const CATS = [
    { id: "petiscos", name: "Petiscos" },
    { id: "pratos", name: "Pratos" },
    { id: "bebidas", name: "Bebidas" },
  ];

  const MENU = [
    { id: "lula", cat: "petiscos", name: "Lula à dorê", desc: "Anéis crocantes com limão e molho tártaro", price: 5800, img: "rabas", tag: "Mais pedido" },
    { id: "batata", cat: "petiscos", name: "Batata com cheddar e bacon", desc: "Porção generosa para dividir", price: 3900, img: "papas-cheddar" },
    { id: "tabua", cat: "petiscos", name: "Tábua de frios", desc: "Queijos, embutidos, azeitonas e pão de fermentação natural", price: 7900, img: "picada-tabla" },
    { id: "almondegas", cat: "petiscos", name: "Almôndegas ao sugo", desc: "Seis unidades com parmesão e pão italiano", price: 4200, img: "albondigas" },
    { id: "parmegiana", cat: "pratos", name: "Frango com queijo e tomate seco", desc: "Peito de frango grelhado, mozzarella de búfala e legumes", price: 7200, img: "milanesa-burrata", tag: "Do chef" },
    { id: "pizza", cat: "pratos", name: "Pizza margherita", desc: "Massa de longa fermentação, tomate e manjericão", price: 6400, img: "pizza" },
    { id: "sanduiche", cat: "pratos", name: "Sanduíche de filé", desc: "Filé mignon, queijo, alface e tomate no pão francês", price: 4600, img: "lomito" },
    { id: "espaguete", cat: "pratos", name: "Espaguete à bolonhesa", desc: "Molho de carne cozido por seis horas", price: 5200, img: "spaghetti" },
    { id: "costelinha", cat: "pratos", name: "Batata recheada com frango", desc: "Frango desfiado, molhos da casa e salada de repolho", price: 4900, img: "papas-bondiola" },
    { id: "aperol", cat: "bebidas", name: "Aperol spritz", desc: "Aperol, espumante e laranja", price: 3400, img: "aperol" },
    { id: "gin", cat: "bebidas", name: "Gin tônica de frutas vermelhas", desc: "Gin, tônica e frutas frescas", price: 3600, img: "gin-frutos" },
    { id: "limonada", cat: "bebidas", name: "Limonada suíça", desc: "Limão, leite condensado e muito gelo", price: 1600, img: "limonada" },
  ];
  R.MENU = MENU;

  const THEMES = [
    { id: "boteco", file: "d1-boteco.html", name: "Boteco", desc: "Azulejo, retro e cálido", pal: ["#1D4E89", "#F6EFE3", "#E2A72E", "#C2452D"] },
    { id: "tropical", file: "d2-tropical.html", name: "Tropical", desc: "Colorido e divertido", pal: ["#0E8A4F", "#FFB627", "#FF5D73", "#5B2A86"] },
    { id: "gala", file: "d3-gala.html", name: "Gala", desc: "Elegante, marfim e dourado", pal: ["#F6F1E7", "#A88A52", "#1A1714", "#8E2B3A"] },
    { id: "madrugada", file: "d4-madrugada.html", name: "Madrugada", desc: "Escuro, para bares", pal: ["#121110", "#E8A33D", "#B8693D", "#EFE6D6"] },
  ];

  const ORDERS = [
    { id: 1, table: 5, who: "Ana", items: "2× Lula à dorê · 1× Aperol spritz", min: 2, col: 0 },
    { id: 2, table: 12, who: "Mesa 12", items: "1× Parmegiana com burrata", min: 6, col: 0 },
    { id: 3, table: 3, who: "Rafael", items: "1× Pizza margherita · 2× Limonada suíça", min: 11, col: 1 },
    { id: 4, table: 8, who: "Carla", items: "1× Tábua de frios · 2× Gin tônica", min: 14, col: 1 },
    { id: 5, table: 1, who: "Mesa 1", items: "3× Batata com cheddar e bacon", min: 18, col: 2 },
  ];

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
    grid: s('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
    receipt: s('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
    qr: s('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2"/>'),
    link: s('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    palette: s('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.5-1.6 0-1.3-1-1.6-1-2.9 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>'),
    out: s('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="m9 16-4-4 4-4"/><path d="M5 12h11"/>'),
    ext: s('<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'),
    burger: s('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
    download: s('<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>'),
    clock: s('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'),
  };
  R.ICONS = ICONS;

  /* ---------------- estado ---------------- */
  const state = { cart: {}, cat: "petiscos", screen: "home", busy: false, flights: 0, timers: [], view: "home", navigating: false };
  let cfg, fx, app, rest;

  const cartCount = () => Object.values(state.cart).reduce((a, b) => a + b, 0);
  const cartTotal = () => Object.entries(state.cart).reduce((t, [id, q]) => t + MENU.find((m) => m.id === id).price * q, 0);

  /* ---------------- helpers públicos para los temas ---------------- */
  R.el = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  };
  /** agrega un overlay a la capa de efectos y lo devuelve (bloquea toques debajo) */
  R.overlay = (html, cls = "") => {
    const o = R.el(`<div class="fx-overlay ${cls}">${html}</div>`);
    $(".fx-layer").appendChild(o);
    return o;
  };
  /** Web Animations API con promesa. Si el elemento ya no está en la página, resuelve enseguida. */
  R.anim = (el, kf, opts) => {
    if (!el || !el.isConnected) return Promise.resolve();
    const o = Object.assign({ fill: "forwards", easing: "ease" }, typeof opts === "number" ? { duration: opts } : opts);
    return el.animate(kf, o).finished.catch(() => {});
  };
  R.rect = (el) => el.getBoundingClientRect();
  R.rand = (a, b) => a + Math.random() * (b - a);
  R.bump = (el, cls = "bump") => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  // vibración corta en Android (solo después de que la persona tocó la pantalla, si no el navegador la bloquea)
  R.vibrate = (p) => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch (e) {} };

  /** un solo aviso a la vez: el nuevo reemplaza al anterior */
  R.toast = (msg) => {
    const layer = $(".toast-layer");
    $$(".toast", layer).forEach((t) => { t.classList.remove("in"); t.classList.add("out"); setTimeout(() => t.remove(), 400); });
    const t = R.el(`<div class="toast" role="status">${msg}</div>`);
    layer.appendChild(t);
    requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add("in")));
    setTimeout(() => { t.classList.remove("in"); t.classList.add("out"); setTimeout(() => t.remove(), 450); }, 2600);
  };

  /* ---------------- efectos por defecto (y los que se usan con "reducir movimiento") ---------------- */
  const DEFAULT_FX = {
    async intro() {},
    async addToCart() {},
    async orderSent() {
      const o = R.overlay(`<div class="fx-check">${ICONS.check}</div><p>Pedido enviado!</p>`, "fx-default");
      await R.anim(o, [{ opacity: 0 }, { opacity: 1 }], 200);
      await sleep(900);
      await R.anim(o, [{ opacity: 1 }, { opacity: 0 }], 200);
      o.remove();
    },
    async callWaiter() {
      const o = R.overlay(`<div class="fx-check">${ICONS.bell}</div><p>Garçom a caminho</p>`, "fx-default");
      await R.anim(o, [{ opacity: 0 }, { opacity: 1 }], 200);
      await sleep(900);
      await R.anim(o, [{ opacity: 1 }, { opacity: 0 }], 200);
      o.remove();
    },
    async loginError(card) { R.bump(card, "shake"); },
    async loginSuccess(card, goPanel) { await goPanel(); },
  };

  /**
   * Corre un efecto grande (con overlay) de a uno por vez.
   * Tocar el overlay lo saltea: se desvanece y la app sigue.
   */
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
    try {
      await Promise.race([Promise.resolve().then(fn), skip]);
    } catch (err) {
      console.error(err);
    }
    layer.removeEventListener("pointerdown", onTap);
    if (skipped) $$(".fx-overlay", app).forEach((o) => o.remove());
    app.classList.remove("fx-busy");
    state.busy = false;
    return skipped;
  }

  /* ---------------- markup ---------------- */
  function linkBtn(cls, icon, title, sub, i, extra = "") {
    return `<button class="link ${cls}" style="--i:${i}" ${extra}><span class="ic">${ICONS[icon]}</span><span class="lt"><b>${title}</b><small>${sub}</small></span><span class="arr">${ICONS.arrow}</span></button>`;
  }

  function fakeQR(seed = 7) {
    let x = seed; const rnd = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
    const n = 25, cells = [];
    const finder = (cx, cy) => `<rect x="${cx}" y="${cy}" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1"/><rect x="${cx + 2}" y="${cy + 2}" width="3" height="3"/>`;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const inF = (r < 8 && c < 8) || (r < 8 && c > n - 9) || (r > n - 9 && c < 8);
      if (!inF && rnd() > .52) cells.push(`<rect x="${c}" y="${r}" width="1" height="1"/>`);
    }
    return `<svg viewBox="-1 -1 27 27" fill="currentColor" shape-rendering="crispEdges">${finder(0.5, 0.5)}${finder(n - 7.5, 0.5)}${finder(0.5, n - 7.5)}${cells.join("")}</svg>`;
  }

  function orderCard(o) {
    const next = ["Começar preparo", "Marcar pronto", "Entregue"][o.col];
    return `<div class="pn-card pn-order" data-order="${o.id}"><div class="pn-order-h"><span class="pn-tbl">${o.table}</span><b>${o.who}</b><span class="pn-time">${ICONS.clock}${o.min} min</span></div><p>${o.items}</p><button class="pn-mini" data-advance="${o.id}">${next}</button></div>`;
  }

  function panelTemplate() {
    const nav = [
      ["home", "grid", "Visão geral"], ["menu", "menu", "Cardápio"], ["orders", "receipt", "Pedidos", 2],
      ["tables", "qr", "Mesas e QR"], ["links", "link", "Links e Wi-Fi"], ["theme", "palette", "Aparência"],
    ];
    const top = [...MENU].sort((a, b) => b.price - a.price).slice(0, 5);
    const col = (i, title) => `<div class="pn-col" data-col="${i}"><h4>${title} <em>${ORDERS.filter((o) => o.col === i).length}</em></h4>${ORDERS.filter((o) => o.col === i).map(orderCard).join("")}</div>`;
    const slug = rest.name.toLowerCase().normalize("NFD").replace(/[^a-z ]/g, "").trim().replace(/ +/g, "-");
    return `
  <section class="screen s-panel" data-screen="panel">
    <div class="pn">
      <aside class="pn-side" aria-label="Menu do painel">
        <div class="pn-brand"><span class="pn-logo">${rest.initials}</span><span class="pn-brand-t"><b>${rest.name}</b><small>Rango Garçom</small></span><button class="pn-close" aria-label="Fechar menu">${ICONS.close}</button></div>
        <nav class="pn-nav">${nav.map(([id, ic, t, badge]) => `<button class="pn-link${id === "home" ? " on" : ""}" data-pn="${id}"><span class="pn-ic">${ICONS[ic]}</span><span>${t}</span>${badge ? `<em class="pn-badge">${badge}</em>` : ""}</button>`).join("")}<span class="pn-nav-ind"></span></nav>
        <div class="pn-side-foot">
          <button class="pn-link" data-go="home"><span class="pn-ic">${ICONS.ext}</span><span>Ver página do cliente</span></button>
          <button class="pn-link" data-go="home"><span class="pn-ic">${ICONS.out}</span><span>Sair</span></button>
        </div>
      </aside>
      <div class="pn-scrim"></div>
      <main class="pn-main">
        <header class="pn-top">
          <button class="pn-burger" aria-label="Abrir menu">${ICONS.burger}</button>
          <div class="pn-top-t"><small>Bom dia, Ariel</small><h2 class="pn-title">Visão geral</h2></div>
          <span class="pn-live"><i></i>Aberto agora</span>
        </header>

        <div class="pn-view on" data-view="home">
          <div class="pn-stats">
            <div class="pn-card pn-stat"><small>Escaneios hoje</small><b data-count="214">0</b><span class="pn-trend up">+18% vs. ontem</span></div>
            <div class="pn-card pn-stat"><small>Pedidos</small><b data-count="58">0</b><span class="pn-trend up">+6 vs. ontem</span></div>
            <div class="pn-card pn-stat"><small>Avaliações novas</small><b data-count="12">0</b><span class="pn-trend">★ 4,8 no Google</span></div>
            <div class="pn-card pn-stat"><small>Ticket médio</small><b data-count="87" data-prefix="R$ ">0</b><span class="pn-trend up">+R$ 4</span></div>
          </div>
          <div class="pn-split">
            <div class="pn-card">
              <div class="pn-card-h"><h3>Pedidos agora</h3><button class="pn-mini" data-pn="orders">Ver todos</button></div>
              ${ORDERS.slice(0, 4).map((o) => `<div class="pn-row"><span class="pn-tbl">${o.table}</span><span class="pn-row-t"><b>${o.who}</b><small>${o.items}</small></span><span class="pn-time">${ICONS.clock}${o.min} min</span></div>`).join("")}
            </div>
            <div class="pn-card">
              <div class="pn-card-h"><h3>Mais pedidos hoje</h3></div>
              ${top.map((m, i) => `<div class="pn-bar"><span>${m.name}</span><i style="--w:${92 - i * 16}%"></i><b>${18 - i * 3}</b></div>`).join("")}
            </div>
          </div>
        </div>

        <div class="pn-view" data-view="menu">
          <div class="pn-card pn-table">
            <div class="pn-card-h"><h3>Cardápio</h3><button class="pn-btn" data-toast="Em breve: novo item">${ICONS.plus}<span>Novo item</span></button></div>
            <div class="pn-thead"><span>Item</span><span>Categoria</span><span>Preço</span><span>Disponível</span></div>
            ${MENU.map((m, i) => `<div class="pn-tr"><span class="pn-td-item"><img src="img/${m.img}.webp" alt=""><b>${m.name}</b></span><span class="pn-td-cat">${CATS.find((c) => c.id === m.cat).name}</span><span class="pn-td-price">${fmt(m.price)}</span><label class="sw"><input type="checkbox" ${i !== 2 ? "checked" : ""} aria-label="Disponível"><i></i></label></div>`).join("")}
          </div>
        </div>

        <div class="pn-view" data-view="orders">
          <div class="pn-kanban">${col(0, "Recebidos")}${col(1, "Preparando")}${col(2, "Prontos")}</div>
        </div>

        <div class="pn-view" data-view="tables">
          <div class="pn-split">
            <div class="pn-card">
              <div class="pn-card-h"><h3>Mesas</h3><span class="pn-legend"><i class="free"></i>Livre <i class="busy"></i>Ocupada <i class="call"></i>Chamando</span></div>
              <div class="pn-tables">${Array.from({ length: 16 }, (_, i) => { const st = [2, 4, 6, 7, 10, 12, 13].includes(i + 1) ? "busy" : i + 1 === 5 ? "call" : "free"; return `<span class="pn-t ${st}">${i + 1}</span>`; }).join("")}</div>
            </div>
            <div class="pn-card pn-qr">
              <div class="pn-card-h"><h3>QR do local</h3></div>
              <div class="pn-qr-box">${fakeQR()}</div>
              <p>userango.com.br/<b>${slug}</b></p>
              <button class="pn-btn wide" data-toast="Baixando o PDF para imprimir…">${ICONS.download}<span>Baixar PDF para imprimir</span></button>
            </div>
          </div>
        </div>

        <div class="pn-view" data-view="links">
          <div class="pn-card pn-form">
            <div class="pn-card-h"><h3>Links e Wi-Fi</h3></div>
            <label><span>Link para avaliar no Google</span><input value="https://g.page/r/${slug}/review"></label>
            <div class="pn-form-2">
              <label><span>Nome da rede Wi-Fi</span><input value="${rest.wifi.ssid}"></label>
              <label><span>Senha do Wi-Fi</span><input value="${rest.wifi.pass}"></label>
            </div>
            <label><span>Instagram</span><input value="@${slug.replace(/-/g, "")}"></label>
            <button class="pn-btn" data-toast="Alterações salvas">${ICONS.check}<span>Salvar alterações</span></button>
          </div>
        </div>

        <div class="pn-view" data-view="theme">
          <div class="pn-card">
            <div class="pn-card-h"><h3>Aparência</h3><small class="pn-hint">Escolha o tema da página dos seus clientes</small></div>
            <div class="pn-themes">${THEMES.map((t) => `<button class="pn-theme${t.id === cfg.theme ? " on" : ""}" data-theme="${t.file}"><span class="pn-sw">${t.pal.map((c) => `<i style="background:${c}"></i>`).join("")}</span><b>${t.name}</b><small>${t.desc}</small>${t.id === cfg.theme ? `<em>${ICONS.check}Em uso</em>` : ""}</button>`).join("")}</div>
          </div>
        </div>
      </main>
    </div>
  </section>`;
  }

  function template() {
    const cartIcon = cfg.cartIcon || ICONS.bag;
    return `
<div class="device">
  <section class="screen s-home" data-screen="home">
    ${cfg.homeDecor || ""}
    <div class="home-hero">
      <div class="logo-mark"><span>${rest.initials}</span></div>
      <p class="eyebrow">Mesa ${rest.table}</p>
      <h1 class="r-name">${cfg.splitName ? rest.name.split(" ").map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(" ") : rest.name}</h1>
      <p class="r-tag">${rest.tagline}</p>
    </div>
    <nav class="links">
      ${linkBtn("link-menu", "menu", "Ver cardápio", "Peça direto da sua mesa", 0, 'data-go="menu"')}
      ${linkBtn("link-review", "star", "Avaliar no Google", "Sua opinião ajuda muito a gente", 1)}
      <div class="link link-wifi" style="--i:2">
        <button class="wifi-top" aria-expanded="false"><span class="ic">${ICONS.wifi}</span><span class="lt"><b>Wi-Fi grátis</b><small>Toque para ver a senha</small></span><span class="arr">${ICONS.arrow}</span></button>
        <div class="wifi-body"><div class="wifi-inner">
          <div class="wifi-row"><small>Rede</small><b>${rest.wifi.ssid}</b></div>
          <div class="wifi-row"><small>Senha</small><b>${rest.wifi.pass}</b></div>
          <button class="copy-btn">${ICONS.copy}<span>Copiar senha</span></button>
        </div></div>
      </div>
      ${linkBtn("link-waiter", "bell", "Chamar garçom", "Ele vem até a sua mesa", 3)}
    </nav>
    <footer class="home-foot">
      <button class="staff-link" data-go="login">${ICONS.lock}<span>Área do restaurante</span></button>
      <span class="made">feito com <b>Rango</b></span>
    </footer>
  </section>

  <section class="screen s-menu" data-screen="menu">
    <header class="m-head">
      <button class="back" data-go="home" aria-label="Voltar">${ICONS.back}</button>
      <div class="m-title"><small>${rest.name} · Mesa ${rest.table}</small><h2>Cardápio</h2></div>
      <button class="m-waiter link-waiter" aria-label="Chamar garçom">${ICONS.bell}</button>
    </header>
    <div class="chips" role="tablist">${CATS.map((c) => `<button class="chip${c.id === state.cat ? " on" : ""}" data-cat="${c.id}" role="tab">${c.name}</button>`).join("")}<span class="chip-ind"></span></div>
    <div class="items"></div>
  </section>

  <section class="screen s-status" data-screen="status">
    <div class="st-card">
      <div class="st-ico">${ICONS.check}</div>
      <h2>Pedido na cozinha!</h2>
      <p class="st-sub"></p>
      <ol class="steps">
        <li class="on"><span class="dot"></span><b>Recebido</b><small>A cozinha já viu</small></li>
        <li><span class="dot"></span><b>Preparando</b><small>Com carinho</small></li>
        <li><span class="dot"></span><b>A caminho</b><small>Já vai chegar na mesa</small></li>
      </ol>
      <button class="btn-main" data-go="menu">Pedir mais alguma coisa</button>
      <button class="btn-ghost link-waiter">${ICONS.bell}<span>Chamar garçom</span></button>
    </div>
  </section>

  <section class="screen s-login" data-screen="login">
    <button class="back" data-go="home" aria-label="Voltar">${ICONS.back}</button>
    ${cfg.loginDecor || ""}
    <form class="auth-card" autocomplete="off">
      <div class="auth-logo">Rango</div>
      <h2>Painel do restaurante</h2>
      <p class="auth-sub">Entre para editar cardápio, links e Wi-Fi</p>
      <label><span>E-mail</span><input name="email" value="dono@seurestaurante.com.br"></label>
      <label><span>Senha</span><input name="password" type="password" placeholder="••••••"></label>
      <p class="auth-err" role="alert">Senha incorreta. Tente de novo.</p>
      <button class="btn-main" type="submit">Entrar</button>
      <p class="auth-hint">Demo: a senha é <b>rango</b></p>
    </form>
  </section>

  ${panelTemplate()}

  <div class="cartbar">
    <button class="cart-btn"><span class="cart-ic">${cartIcon}<span class="cart-count">0</span></span><span class="cart-label">Ver pedido</span><span class="cart-total">R$ 0,00</span></button>
  </div>

  <div class="sheet-wrap">
    <div class="sheet-back"></div>
    <div class="sheet" role="dialog" aria-label="Seu pedido">
      <div class="sheet-grip"></div>
      <h3>Seu pedido <small>Mesa ${rest.table}</small></h3>
      <div class="sheet-items"></div>
      <label class="tab-name"><span>Comanda de</span><input placeholder="Seu nome" value="Ana"></label>
      <div class="sheet-total"><span>Total</span><b>R$ 0,00</b></div>
      <button class="btn-main send-btn">Enviar para a cozinha</button>
    </div>
  </div>

  <div class="fx-layer"></div>
  <div class="toast-layer" aria-live="polite"></div>
</div>`;
  }

  function renderItems() {
    const list = $(".items", app);
    list.innerHTML = MENU.filter((m) => m.cat === state.cat).map((m, i) => `
      <article class="item" style="--i:${i}">
        <div class="item-img-wrap"><img class="item-img" src="img/${m.img}.webp" alt="${m.name}" loading="lazy">${m.tag ? `<span class="item-tag">${m.tag}</span>` : ""}</div>
        <div class="item-body">
          <h3>${m.name}</h3>
          <p>${m.desc}</p>
          <div class="item-foot"><span class="price">${fmt(m.price)}</span><button class="add" data-id="${m.id}" aria-label="Adicionar ${m.name}">${ICONS.plus}</button></div>
        </div>
      </article>`).join("");
    list.classList.remove("enter"); void list.offsetWidth; list.classList.add("enter");
    requestAnimationFrame(moveChipInd);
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
    $(".sheet-items", app).innerHTML = Object.entries(state.cart).filter(([, q]) => q > 0).map(([id, q]) => {
      const m = MENU.find((x) => x.id === id);
      return `<div class="s-row"><img src="img/${m.img}.webp" alt=""><span class="s-name"><b>${m.name}</b><small>${fmt(m.price * q)}</small></span>
        <span class="qty"><button data-dec="${id}" aria-label="Menos">${ICONS.minus}</button><b>${q}</b><button data-inc="${id}" aria-label="Mais">${ICONS.plus}</button></span></div>`;
    }).join("") || `<p class="s-empty">Seu pedido está vazio</p>`;
    $(".sheet-total b", app).textContent = fmt(cartTotal());
  }

  /* ---------------- navegación: sale una, después entra la otra ---------------- */
  const ORDER = ["home", "menu", "status", "login", "panel"];
  async function go(name) {
    if (state.screen === name || state.navigating) return;
    state.navigating = true;
    const from = $(`.screen[data-screen="${state.screen}"]`, app);
    const to = $(`.screen[data-screen="${name}"]`, app);
    const dir = ORDER.indexOf(name) >= ORDER.indexOf(state.screen) ? 1 : -1;
    openSheet(false);
    clearTimers();
    // 1) sale la pantalla actual
    from.classList.remove("enter");
    if (!REDUCED) await R.anim(from, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-18 * dir}px)` }], { duration: 170, easing: "cubic-bezier(.4,0,1,1)", fill: "none" });
    from.classList.remove("active");
    // 2) cambia el estado (el ancho del dispositivo puede cambiar acá, sin nadie mirando)
    state.screen = name;
    app.dataset.screen = name;
    to.classList.add("active");
    to.scrollTop = 0;
    if (name === "menu") renderItems();
    if (name === "panel") showView(state.view);
    void to.offsetWidth;
    to.classList.add("enter");
    // 3) entra la nueva
    if (!REDUCED) await R.anim(to, [{ opacity: 0, transform: `translateX(${22 * dir}px)` }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(0,0,.2,1)", fill: "none" });
    state.navigating = false;
  }
  R.go = go;

  function clearTimers() { state.timers.forEach(clearTimeout); state.timers = []; }

  function countUp(root) {
    $$("[data-count]", root).forEach((b, i) => {
      const target = +b.dataset.count, pre = b.dataset.prefix || "";
      if (REDUCED) { b.textContent = pre + target; return; }
      const t0 = performance.now() + 150 + i * 90, dur = 1000;
      const step = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / dur));
        b.textContent = pre + Math.round(target * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  function openSheet(open) { app.classList.toggle("sheet-open", open); }

  /* ---------------- painel ---------------- */
  const TITLES = { home: "Visão geral", menu: "Cardápio", orders: "Pedidos", tables: "Mesas e QR", links: "Links e Wi-Fi", theme: "Aparência" };
  function showView(id) {
    state.view = id;
    const panel = $(".s-panel", app);
    $$(".pn-nav .pn-link", panel).forEach((l) => l.classList.toggle("on", l.dataset.pn === id));
    requestAnimationFrame(moveNavInd);
    $(".pn-title", panel).textContent = TITLES[id];
    $$(".pn-view", panel).forEach((v) => { v.classList.toggle("on", v.dataset.view === id); v.classList.remove("enter"); });
    const v = $(`.pn-view[data-view="${id}"]`, panel);
    void v.offsetWidth;
    v.classList.add("enter");
    $(".pn-main", panel).scrollTop = 0;
    if (id === "home") countUp(v);
    panel.classList.remove("drawer");
  }
  function moveNavInd() {
    const on = $(".pn-nav .pn-link.on", app), ind = $(".pn-nav-ind", app);
    if (!on || !ind) return;
    ind.style.transform = `translateY(${on.offsetTop}px)`;
    ind.style.height = on.offsetHeight + "px";
  }
  function advanceOrder(id, btn) {
    const o = ORDERS.find((x) => x.id === id);
    if (!o) return;
    const card = btn.closest(".pn-order");
    if (o.col === 2) {
      ORDERS.splice(ORDERS.indexOf(o), 1);
      R.anim(card, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.94)" }], { duration: 220 }).then(() => { card.remove(); updateCounts(); });
      R.toast(`Mesa ${o.table} entregue`);
      return;
    }
    const first = card.getBoundingClientRect();
    o.col++;
    const nu = R.el(orderCard(o));
    const dest = $(`.pn-col[data-col="${o.col}"]`, app);
    dest.insertBefore(nu, dest.children[1] || null);
    card.remove();
    updateCounts();
    const last = nu.getBoundingClientRect();
    R.anim(nu, [{ transform: `translate(${first.left - last.left}px,${first.top - last.top}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)", fill: "none" });
    if (o.col === 2) R.toast(`Pedido da mesa ${o.table} pronto. Avisamos o garçom.`);
  }
  function updateCounts() {
    $$(".pn-col", app).forEach((c) => { $("h4 em", c).textContent = $$(".pn-order", c).length; });
    const n = ORDERS.filter((o) => o.col < 2).length;
    const b = $('.pn-link[data-pn="orders"] .pn-badge', app);
    if (b) { b.textContent = n; b.style.display = n ? "" : "none"; }
  }

  /* ---------------- acciones ---------------- */
  /** muestra la barra del carrito y devuelve dónde va a quedar el ícono cuando termine de subir */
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
    if (state.busy) return;
    state.cart[id] = (state.cart[id] || 0) + 1;
    R.bump(btn, "pressed");
    R.vibrate(12);
    const img = btn.closest(".item").querySelector(".item-img");
    const targetRect = cartTarget();
    const target = $(".cart-ic", app);
    const m = MENU.find((x) => x.id === id);
    if (!REDUCED && state.flights < 3) {
      state.flights++;
      try { await fx.addToCart(img, target, m, targetRect); } catch (e) { console.error(e); }
      state.flights--;
    }
    renderCart();
    R.bump($(".cart-btn", app));
    R.bump($(".cart-count", app), "pop");
  }

  async function sendOrder() {
    if (!cartCount() || state.busy || state.navigating) return;
    const name = $(".tab-name input", app).value.trim() || "Mesa " + rest.table;
    const info = { name, count: cartCount(), total: cartTotal() };
    openSheet(false);
    R.vibrate([10, 40, 20]);
    await sleep(320);
    await runFx(() => fx.orderSent(info));
    state.cart = {};
    renderCart();
    $(".st-sub", app).textContent = `Comanda de ${name} · Mesa ${rest.table}`;
    const steps = $$(".steps li", app);
    steps.forEach((s, i) => s.classList.toggle("on", i === 0));
    await go("status");
    state.timers.push(setTimeout(() => steps[1].classList.add("on"), 2600));
    state.timers.push(setTimeout(() => { steps[2].classList.add("on"); R.toast("Seu pedido está a caminho!"); }, 6000));
  }

  async function callWaiter() {
    if (state.busy || state.navigating) return;
    R.vibrate(15);
    await runFx(() => fx.callWaiter());
    R.toast(`Avisamos o garçom da mesa ${rest.table}`);
  }

  async function login(e) {
    e && e.preventDefault();
    if (state.busy || state.navigating) return;
    const card = $(".auth-card", app);
    const pass = $('input[name="password"]', card).value.trim().toLowerCase();
    if (pass !== "rango") {
      card.classList.add("error");
      R.vibrate([20, 30, 20]);
      await fx.loginError(card);
      return;
    }
    card.classList.remove("error");
    $('input[name="password"]', card).blur();
    let wentToPanel = false;
    const goPanel = async () => { if (wentToPanel) return; wentToPanel = true; await go("panel"); };
    await runFx(() => fx.loginSuccess(card, goPanel));
    while (state.navigating) await sleep(30);
    if (state.screen !== "panel") await go("panel");
    $('input[name="password"]', card).value = "";
  }

  /* ---------------- eventos ---------------- */
  function bind() {
    app.addEventListener("click", (e) => {
      const t = e.target.closest("button, .sheet-back, .pn-scrim");
      if (!t || state.busy) return;
      if (t.dataset.go) { if (!state.navigating) go(t.dataset.go); return; }
      if (t.dataset.cat) {
        if (t.classList.contains("on")) return;
        $$(".chip", app).forEach((c) => c.classList.toggle("on", c === t));
        state.cat = t.dataset.cat; renderItems(); return;
      }
      if (t.classList.contains("add")) { add(t.dataset.id, t); return; }
      if (t.dataset.inc) { state.cart[t.dataset.inc]++; renderCart(); return; }
      if (t.dataset.dec) { state.cart[t.dataset.dec]--; if (state.cart[t.dataset.dec] <= 0) delete state.cart[t.dataset.dec]; renderCart(); if (!cartCount()) openSheet(false); return; }
      if (t.classList.contains("cart-btn")) { if (cartCount()) openSheet(true); return; }
      if (t.classList.contains("sheet-back")) { openSheet(false); return; }
      if (t.classList.contains("send-btn")) { sendOrder(); return; }
      if (t.classList.contains("link-waiter")) { callWaiter(); return; }
      if (t.classList.contains("link-review")) { R.bump(t, "pressed"); R.toast("Abrindo o Google Avaliações…"); return; }
      if (t.classList.contains("wifi-top")) { const w = t.parentElement; w.classList.toggle("open"); t.setAttribute("aria-expanded", w.classList.contains("open")); return; }
      if (t.classList.contains("copy-btn")) {
        navigator.clipboard && navigator.clipboard.writeText(rest.wifi.pass).catch(() => {});
        t.classList.add("copied"); $("span", t).textContent = "Senha copiada!";
        setTimeout(() => { t.classList.remove("copied"); $("span", t).textContent = "Copiar senha"; }, 1800);
        return;
      }
      // painel
      if (t.dataset.pn) { if (t.dataset.pn !== state.view) showView(t.dataset.pn); else $(".s-panel", app).classList.remove("drawer"); return; }
      if (t.classList.contains("pn-burger")) { $(".s-panel", app).classList.add("drawer"); return; }
      if (t.classList.contains("pn-close") || t.classList.contains("pn-scrim")) { $(".s-panel", app).classList.remove("drawer"); return; }
      if (t.dataset.advance) { advanceOrder(+t.dataset.advance, t); return; }
      if (t.dataset.toast) { R.bump(t, "pressed"); R.toast(t.dataset.toast); return; }
      if (t.dataset.theme) {
        if (t.classList.contains("on")) return;
        const file = t.dataset.theme;
        if (window.parent !== window) window.parent.postMessage({ rangoPick: file }, "*");
        location.href = file + "#panel";
        return;
      }
    });
    $(".auth-card", app).addEventListener("submit", login);
    $(".auth-card", app).addEventListener("input", () => $(".auth-card", app).classList.remove("error"));
    window.addEventListener("resize", () => { moveChipInd(); moveNavInd(); });

    // controles desde la galería (index.html)
    window.addEventListener("message", async (e) => {
      const cmd = e.data && e.data.rango;
      if (!cmd || state.busy || state.navigating) return;
      openSheet(false);
      if (cmd === "intro") { history.replaceState(null, "", location.pathname); location.reload(); return; }
      if (cmd === "panel") { if (state.screen !== "panel") await go("panel"); return; }
      if (cmd === "waiter") { if (state.screen !== "home" && state.screen !== "menu") { await go("home"); await sleep(250); } callWaiter(); }
      if (cmd === "add" || cmd === "order") {
        if (state.screen !== "menu") { await go("menu"); await sleep(500); }
        const btns = $$(".add", app);
        await add(btns[0].dataset.id, btns[0]);
        if (cmd === "order") {
          await sleep(200); await add(btns[1].dataset.id, btns[1]);
          await sleep(450); openSheet(true); await sleep(1000); sendOrder();
        }
      }
      if (cmd === "login-ok" || cmd === "login-bad") {
        if (state.screen !== "login") { await go("login"); await sleep(350); }
        const inp = $('input[name="password"]', app);
        inp.value = "";
        const word = cmd === "login-ok" ? "rango" : "senha1";
        for (const ch of word) { inp.value += ch; await sleep(65); }
        await sleep(180); login();
      }
      if (cmd === "home") go("home");
    });
  }

  /* ---------------- arranque ---------------- */
  R.start = function (c) {
    cfg = Object.assign({ theme: "boteco" }, c || {});
    rest = Object.assign({}, DEFAULT_REST, cfg.restaurant || {});
    fx = REDUCED ? Object.assign({}, DEFAULT_FX) : Object.assign({}, DEFAULT_FX, cfg.fx || {});
    app = document.getElementById("app");
    if (REDUCED) app.classList.add("reduced");
    app.innerHTML = template();
    renderCart();
    bind();
    updateCounts();

    // entrar directo al login o al painel (lo usa el selector de temas)
    const hash = location.hash.replace("#", "");
    if (hash === "panel" || hash === "login") {
      state.screen = hash;
      app.dataset.screen = hash;
      $(`.screen[data-screen="${hash}"]`, app).classList.add("active", "enter");
      if (hash === "panel") showView("theme");
      app.classList.add("ready");
      return;
    }

    app.dataset.screen = "home";
    $(".s-home", app).classList.add("active");
    app.classList.add("booting");
    const boot = async () => {
      try { await fx.intro(app); } catch (e) { console.error(e); }
      app.classList.remove("booting");
      app.classList.add("ready");
      $(".s-home", app).classList.add("enter");
    };
    // espera las fuentes para que la intro no cambie de tipografía a mitad de camino
    const fontsReady = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, sleep(1200)]) : Promise.resolve();
    fontsReady.then(() => requestAnimationFrame(boot));
  };
})();
