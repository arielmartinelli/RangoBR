/* Rango · tema boteco: estilos de animación (generado desde disenos/d1-boteco.html) */
(function () {
  const { el, overlay, anim, rect, sleep, rand, $, $$ } = Rango;

  const MUG = `<svg viewBox="0 0 86 120"><path d="M8 26h56v80a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8z" fill="#F4B942" stroke="#fff" stroke-width="4"/><path d="M64 44h8a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10h-8" fill="none" stroke="#fff" stroke-width="5"/><path d="M4 30c0-12 8-20 18-18 4-8 18-10 24-2 10-4 22 2 22 14 0 4-4 8-8 8H10c-4 0-6-1-6-2z" fill="#fff"/><path d="M22 52v44M36 52v44M50 52v44" stroke="rgba(255,255,255,.45)" stroke-width="3" stroke-linecap="round"/></svg>`;

  window.RangoTheme = ({
    theme: "boteco",
    cartIcon: `<span class="glass"><span class="beer"></span><span class="foam"></span></span>`,
    homeDecor: `<div class="home-decor">${'<i></i>'.repeat(35)}</div>`,
    fx: {
      // azulejos que giran uno por uno, en diagonal
      async intro(app) {
        $$(".home-decor i", app).forEach((t, i) => {
          const r = Math.floor(i / 7), c = i % 7;
          t.style.setProperty("--d", (r + c) * 36 + "ms");
          t.classList.add("flip");
        });
        await sleep(240);
      },

      // el plato vuela al vaso y el chopp sube con burbujas
      async addToCart(img, target, item, tr) {
        const a = rect(img), b = (tr || rect(target));
        const f = el(`<div class="fly" style="background-image:url(${img.src});border:2px solid #1D4E89"></div>`);
        Object.assign(f.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
        $(".fx-layer").appendChild(f);
        const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
        await anim(f, [
          { transform: "translate(0,0) rotate(0) scale(1)" },
          { transform: `translate(${dx * .4}px,${dy * .4 - 140}px) rotate(-200deg) scale(.5)`, offset: .5 },
          { transform: `translate(${dx}px,${dy}px) rotate(-380deg) scale(.08)`, opacity: .6 },
        ], { duration: 720, easing: "cubic-bezier(.45,0,.55,1)" });
        f.remove();
        for (let i = 0; i < 7; i++) {
          const bub = el('<span class="bubble"></span>');
          bub.style.left = b.left + b.width / 2 + rand(-10, 10) + "px";
          bub.style.top = b.top + b.height * .6 + "px";
          $(".fx-layer").appendChild(bub);
          anim(bub, [{ transform: "translateY(0) scale(1)", opacity: 1 }, { transform: `translate(${rand(-14, 14)}px,${rand(-50, -30)}px) scale(.3)`, opacity: 0 }], { duration: rand(500, 800), delay: i * 50, easing: "ease-out" }).then(() => bub.remove());
        }
      },

      // dos chopps que brindan: ¡Saúde!
      async orderSent({ name }) {
        const o = overlay(`<div class="stage"><div class="mug l">${MUG}</div><div class="mug r" style="transform:scaleX(-1)">${MUG}</div><div class="msg">Saúde!<small>${Rango.tr("Pedido na cozinha,")} ${name}</small></div></div>`, "fx-brinde");
        const L = $(".mug.l", o), Rm = $(".mug.r", o), msg = $(".msg", o);
        msg.style.opacity = 0;
        anim(L, [{ transform: "translateX(-260px) rotate(-30deg)" }, { transform: "translateX(28px) rotate(18deg)", offset: .7 }, { transform: "translateX(18px) rotate(8deg)" }], { duration: 650, easing: "cubic-bezier(.3,1.2,.5,1)" });
        await anim(Rm, [{ transform: "scaleX(-1) translateX(-260px) rotate(-30deg)" }, { transform: "scaleX(-1) translateX(28px) rotate(18deg)", offset: .7 }, { transform: "scaleX(-1) translateX(18px) rotate(8deg)" }], { duration: 650, easing: "cubic-bezier(.3,1.2,.5,1)" });
        const st = $(".stage", o);
        anim(st, [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], 260);
        for (let i = 0; i < 16; i++) {
          const d = el('<span class="drop"></span>');
          st.appendChild(d);
          const ang = rand(-170, -10) * Math.PI / 180, dist = rand(60, 130);
          anim(d, [{ transform: "translate(-50%,0) scale(1)", opacity: 1 }, { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist}px) scale(.4)`, opacity: 0 }], { duration: rand(500, 800), easing: "cubic-bezier(.2,.8,.4,1)" });
        }
        anim(msg, [{ opacity: 0, transform: "scale(2.2) rotate(-8deg)" }, { opacity: 1, transform: "scale(1) rotate(-3deg)" }], { duration: 420, easing: "cubic-bezier(.3,1.6,.5,1)" });
        await sleep(950);
        anim(L, [{ transform: "translateX(18px) rotate(8deg)" }, { transform: "translateX(-300px) rotate(-20deg)" }], { duration: 400, easing: "ease-in" });
        anim(Rm, [{ transform: "scaleX(-1) translateX(18px) rotate(8deg)" }, { transform: "scaleX(-1) translateX(-300px) rotate(-20deg)" }], { duration: 400, easing: "ease-in" });
        await anim(msg, [{ opacity: 1 }, { opacity: 0, transform: "translateY(20px)" }], 350);
        await sleep(150);
        o.remove();
      },

      // sininho de balcão: plim!
      async callWaiter() {
        const o = overlay(`<div class="bell-wrap"><span class="ring"></span><span class="ring"></span><span class="ring"></span><div class="bell">${Rango.ICONS.bell}</div><div class="lbl">Plim! Garçom avisado</div></div>`, "fx-sino");
        const bell = $(".bell", o), lbl = $(".lbl", o);
        anim(o, [{ background: "rgba(246,239,227,0)" }, { background: "rgba(246,239,227,.9)" }], 200);
        await anim(bell, [{ transform: "translateY(-300px)" }, { transform: "translateY(0) scale(1.15,.85)", offset: .7 }, { transform: "scale(1)" }], { duration: 520, easing: "cubic-bezier(.5,0,.5,1)" });
        $$(".ring", o).forEach((r, i) => anim(r, [{ transform: "scale(.7)", opacity: .9 }, { transform: "scale(2.4)", opacity: 0 }], { duration: 900, delay: i * 180, easing: "ease-out" }));
        anim(bell, [{ transform: "rotate(0)" }, { transform: "rotate(-18deg)" }, { transform: "rotate(14deg)" }, { transform: "rotate(-8deg)" }, { transform: "rotate(4deg)" }, { transform: "rotate(0)" }], 700);
        anim(lbl, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: 150 });
        await sleep(900);
        await anim(o, [{ opacity: 1 }, { opacity: 0 }], 300);
        o.remove();
      },

      // contraseña mal: la placa tiembla y se raja
      async loginError(card) {
        Rango.bump(card, "shake");
        const c = el(`<svg class="crack" viewBox="0 0 300 300" preserveAspectRatio="none"><path d="M300 40 L250 70 L262 96 L214 120 L228 150 L190 170"/></svg>`);
        card.appendChild(c);
        setTimeout(() => c.remove(), 1400);
      },

      // contraseña bien: azulejos cubren la pantalla y se dan vuelta mostrando el panel
      async loginSuccess(card, goPanel) {
        const cols = 6, rows = Math.ceil(innerHeight / (innerWidth / cols)) + 1;
        const o = overlay(`${'<i></i>'.repeat(cols * rows)}`, "fx-tiles");
        o.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
        const tiles = $$("i", o);
        await Promise.all(tiles.map((t, i) => {
          const r = Math.floor(i / cols), c = i % cols;
          return anim(t, [{ transform: "perspective(500px) rotateY(-90deg)" }, { transform: "perspective(500px) rotateY(0)" }], { duration: 380, delay: (r + c) * 35, easing: "cubic-bezier(.3,1.3,.5,1)", fill: "both" });
        }));
        await goPanel();
        await sleep(120);
        await Promise.all(tiles.map((t, i) => {
          const r = Math.floor(i / cols), c = i % cols;
          return anim(t, [{ transform: "perspective(500px) rotateY(0)" }, { transform: "perspective(500px) rotateY(90deg)" }], { duration: 340, delay: (r + c) * 35, easing: "ease-in" });
        }));
        o.remove();
      },
    },
  });
})();
