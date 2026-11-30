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
    insta: s('<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".9" fill="currentColor"/>'),
  };
  R.ICONS = ICONS;

  /* ---------------- estado ---------------- */
  const state = { cart: {}, cat: null, screen: "home", busy: false, flights: 0, timers: [], navigating: false };
  let cfg, fx, app, rest, data, ordering;

  const prodById = (id) => data.products.find((p) => p.id === id);
  const cartCount = () => Object.values(state.cart).reduce((a, b) => a + b, 0);
  const cartTotal = () => Object.entries(state.cart).reduce((t, [id, q]) => t + (prodById(id)?.price_cents ?? 0) * q, 0);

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
      const o = R.overlay(`<div class="fx-check">${ICONS.check}</div><p>Pedido enviado!</p>`, "fx-default");
      await R.anim(o, [{ opacity: 0 }, { opacity: 1 }], 200); await sleep(900); await R.anim(o, [{ opacity: 1 }, { opacity: 0 }], 200); o.remove();
    },
    async callWaiter() {
      const o = R.overlay(`<div class="fx-check">${ICONS.bell}</div><p>Garçom a caminho</p>`, "fx-default");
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
    links.push(linkBtn("link-menu", "menu", "Ver cardápio", ordering ? "Peça direto da sua mesa" : "Pratos, bebidas e preços", links.length, 'data-go="menu"'));
    if (rest.reviewUrl) links.push(linkBtn("link-review", "star", "Avaliar no Google", "Sua opinião ajuda muito a gente", links.length));
    if (rest.wifi.ssid) links.push(`<div class="link link-wifi" style="--i:${links.length}">
        <button class="wifi-top" aria-expanded="false"><span class="ic">${ICONS.wifi}</span><span class="lt"><b>Wi-Fi grátis</b><small>Toque para ver a senha</small></span><span class="arr">${ICONS.arrow}</span></button>
        <div class="wifi-body"><div class="wifi-inner">
          <div class="wifi-row"><small>Rede</small><b>${esc(rest.wifi.ssid)}</b></div>
          ${rest.wifi.pass ? `<div class="wifi-row"><small>Senha</small><b>${esc(rest.wifi.pass)}</b></div><button class="copy-btn">${ICONS.copy}<span>Copiar senha</span></button>` : `<div class="wifi-row"><small>Senha</small><b>Rede aberta</b></div>`}
        </div></div>
      </div>`);
    if (rest.instagram) links.push(linkBtn("link-insta", "insta", "Instagram", esc(rest.instagram), links.length));
    if (ordering) links.push(linkBtn("link-waiter", "bell", "Chamar garçom", "Ele vem até a sua mesa", links.length));
    const cartIcon = cfg.cartIcon || ICONS.bag;
    return `
<div class="device">
  <section class="screen s-home" data-screen="home">
    ${cfg.homeDecor || ""}
    <div class="home-hero">
      <div class="logo-mark">${rest.logoUrl ? `<img src="${esc(rest.logoUrl)}" alt="">` : `<span>${esc(rest.initials)}</span>`}</div>
      <p class="eyebrow">${rest.table ? "Mesa " + esc(rest.table) : "Bem-vindo"}</p>
      <h1 class="r-name">${cfg.splitName ? esc(rest.name).split(" ").map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(" ") : esc(rest.name)}</h1>
      ${rest.tagline ? `<p class="r-tag">${esc(rest.tagline)}</p>` : ""}
    </div>
    <nav class="links">${links.join("")}</nav>
    <footer class="home-foot">
      <a class="staff-link" href="${esc(cfg.staffUrl || "/painel")}">${ICONS.lock}<span>Área do restaurante</span></a>
      <span class="made">feito com <b>Rango</b></span>
    </footer>
  </section>

  <section class="screen s-menu" data-screen="menu">
    <header class="m-head">
      <button class="back" data-go="home" aria-label="Voltar">${ICONS.back}</button>
      <div class="m-title"><small>${esc(rest.name)}${rest.table ? " · Mesa " + esc(rest.table) : ""}</small><h2>Cardápio</h2></div>
      ${ordering ? `<button class="m-waiter link-waiter" aria-label="Chamar garçom">${ICONS.bell}</button>` : `<span class="m-spacer" style="width:42px"></span>`}
    </header>
    <div class="chips" role="tablist">${data.categories.map((c) => `<button class="chip${c.id === state.cat ? " on" : ""}" data-cat="${c.id}" role="tab">${esc(c.name)}</button>`).join("")}<span class="chip-ind"></span></div>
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

  <div class="cartbar">
    <button class="cart-btn"><span class="cart-ic">${cartIcon}<span class="cart-count">0</span></span><span class="cart-label">Ver pedido</span><span class="cart-total">R$ 0,00</span></button>
  </div>

  <div class="sheet-wrap">
    <div class="sheet-back"></div>
    <div class="sheet" role="dialog" aria-label="Seu pedido">
      <div class="sheet-grip"></div>
      <h3>Seu pedido <small>${rest.table ? "Mesa " + esc(rest.table) : ""}</small></h3>
      <div class="sheet-items"></div>
      <label class="tab-name"><span>Comanda de</span><input placeholder="Seu nome"></label>
      <div class="sheet-total"><span>Total</span><b>R$ 0,00</b></div>
      <button class="btn-main send-btn">Enviar para a cozinha</button>
    </div>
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

  function renderItems() {
    const list = $(".items", app);
    const items = data.products.filter((m) => m.category_id === state.cat);
    list.innerHTML = items.length ? items.map((m, i) => `
      <article class="item${ordering ? "" : " no-order"}" style="--i:${i}">
        <div class="item-img-wrap">${photo(m)}${m.tag ? `<span class="item-tag">${esc(m.tag)}</span>` : ""}</div>
        <div class="item-body">
          <h3>${esc(m.name)}</h3>
          ${m.description ? `<p>${esc(m.description)}</p>` : ""}
          <div class="item-foot"><span class="price">${fmt(m.price_cents)}</span>${ordering ? `<button class="add" data-id="${m.id}" aria-label="Adicionar ${esc(m.name)}">${ICONS.plus}</button>` : ""}</div>
        </div>
      </article>`).join("") : `<p class="items-empty">Nenhum item nesta categoria por enquanto.</p>`;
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
      const m = prodById(id);
      return `<div class="s-row">${m.photo_url ? `<img src="${esc(m.photo_url)}" alt="">` : ""}<span class="s-name"><b>${esc(m.name)}</b><small>${fmt(m.price_cents * q)}</small></span>
        <span class="qty"><button data-dec="${id}" aria-label="Menos">${ICONS.minus}</button><b>${q}</b><button data-inc="${id}" aria-label="Mais">${ICONS.plus}</button></span></div>`;
    }).join("") || `<p class="s-empty">Seu pedido está vazio</p>`;
    $(".sheet-total b", app).textContent = fmt(cartTotal());
  }

  /* ---------------- navegación: sale una, después entra la otra ---------------- */
  const ORDER = ["home", "menu", "status"];
  async function go(name) {
    if (state.screen === name || state.navigating) return;
    state.navigating = true;
    const from = $(`.screen[data-screen="${state.screen}"]`, app);
    const to = $(`.screen[data-screen="${name}"]`, app);
    const dir = ORDER.indexOf(name) >= ORDER.indexOf(state.screen) ? 1 : -1;
    openSheet(false);
    clearTimers();
    from.classList.remove("enter");
    if (!REDUCED) await R.anim(from, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-18 * dir}px)` }], { duration: 170, easing: "cubic-bezier(.4,0,1,1)", fill: "none" });
    from.classList.remove("active");
    state.screen = name;
    app.dataset.screen = name;
    to.classList.add("active");
    to.scrollTop = 0;
    if (name === "menu") { renderItems(); track("menu_open"); }
    void to.offsetWidth;
    to.classList.add("enter");
    if (!REDUCED) await R.anim(to, [{ opacity: 0, transform: `translateX(${22 * dir}px)` }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(0,0,.2,1)", fill: "none" });
    state.navigating = false;
  }
  R.go = go;

  function clearTimers() { state.timers.forEach(clearTimeout); state.timers = []; }
  function openSheet(open) { app.classList.toggle("sheet-open", open); }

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
    state.cart[id] = (state.cart[id] || 0) + 1;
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

  async function sendOrder() {
    if (!cartCount() || state.busy || state.navigating) return;
    const name = $(".tab-name input", app).value.trim() || (rest.table ? "Mesa " + rest.table : "Cliente");
    openSheet(false);
    R.vibrate([10, 40, 20]);
    await sleep(320);
    await runFx(() => fx.orderSent({ name, count: cartCount(), total: cartTotal() }));
    state.cart = {};
    renderCart();
    $(".st-sub", app).textContent = `Comanda de ${name}${rest.table ? " · Mesa " + rest.table : ""}`;
    const steps = $$(".steps li", app);
    steps.forEach((s, i) => s.classList.toggle("on", i === 0));
    await go("status");
    state.timers.push(setTimeout(() => steps[1].classList.add("on"), 2600));
    state.timers.push(setTimeout(() => { steps[2].classList.add("on"); R.toast("Seu pedido está a caminho!"); }, 6000));
  }

  async function callWaiter() {
    if (state.busy || state.navigating || !ordering) return;
    R.vibrate(15);
    await runFx(() => fx.callWaiter());
    R.toast(rest.table ? `Avisamos o garçom da mesa ${rest.table}` : "Avisamos o garçom");
  }

  /* ---------------- eventos ---------------- */
  function bind() {
    app.addEventListener("click", (e) => {
      const t = e.target.closest("button, .sheet-back");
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
      if (t.classList.contains("link-review")) { R.bump(t, "pressed"); track("review_click"); window.open(rest.reviewUrl, "_blank", "noopener"); return; }
      if (t.classList.contains("link-insta")) { R.bump(t, "pressed"); window.open("https://instagram.com/" + rest.instagram.replace(/^@/, ""), "_blank", "noopener"); return; }
      if (t.classList.contains("wifi-top")) { const w = t.parentElement; w.classList.toggle("open"); t.setAttribute("aria-expanded", w.classList.contains("open")); return; }
      if (t.classList.contains("copy-btn")) {
        navigator.clipboard && navigator.clipboard.writeText(rest.wifi.pass).catch(() => {});
        track("wifi_copy");
        t.classList.add("copied"); $("span", t).textContent = "Senha copiada!";
        setTimeout(() => { t.classList.remove("copied"); $("span", t).textContent = "Copiar senha"; }, 1800);
      }
    });
    window.addEventListener("resize", moveChipInd);
  }

  /* ---------------- arranque ----------------
     Rango.start({ ...window.RangoTheme, mount, data: { restaurant, categories, products, plan }, trackUrl, staffUrl })
  */
  R.start = function (c) {
    cfg = Object.assign({}, c || {});
    data = cfg.data;
    const r = data.restaurant;
    rest = { slug: r.slug, name: r.name, initials: r.initials || r.name.slice(0, 2).toUpperCase(), tagline: r.tagline, table: cfg.table || "", reviewUrl: r.review_url, instagram: r.instagram, logoUrl: r.logo_url, wifi: { ssid: r.wifi_ssid, pass: r.wifi_password } };
    ordering = data.plan === "garcom" && cfg.ordersEnabled === true; // los pedidos llegan en la fase 2
    state.cat = (data.categories.find((c) => data.products.some((p) => p.category_id === c.id)) || data.categories[0] || {}).id;
    fx = REDUCED ? Object.assign({}, DEFAULT_FX) : Object.assign({}, DEFAULT_FX, cfg.fx || {});
    app = cfg.mount;
    app.id = "app";
    if (REDUCED) app.classList.add("reduced");
    app.innerHTML = template();
    renderCart();
    bind();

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
