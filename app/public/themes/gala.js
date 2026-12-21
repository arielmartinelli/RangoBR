/* Rango · tema gala: estilos de animación (generado desde disenos/d3-gala.html) */
(function () {
  const { el, overlay, anim, rect, sleep, rand, $, $$ } = Rango;
  const E = "cubic-bezier(.7,0,.2,1)";

  // marco art déco: doble línea con esquinas escalonadas
  const FRAME = `<svg viewBox="0 0 100 100" preserveAspectRatio="none">
    <rect class="draw" x="0" y="0" width="100" height="100" pathLength="1"/>
    <path class="draw d2" pathLength="1" d="M4 8V4h4M92 4h4v4M96 92v4h-4M8 96H4v-4"/>
    <path class="draw d2" pathLength="1" d="M2 14V2h12M86 2h12v12M98 86v12H86M14 98H2V86"/>
  </svg>`;
  // puertas con abanico art déco
  const DECO = `<svg viewBox="0 0 100 300" preserveAspectRatio="none"><rect x="8" y="8" width="84" height="284"/><rect x="14" y="14" width="72" height="272"/><path d="M14 150 L86 40 M14 150 L86 80 M14 150 L86 120 M14 150 L86 150 M14 150 L86 180 M14 150 L86 220 M14 150 L86 260"/><path d="M14 150 m-0 0 a40 40 0 0 1 40 40 M14 150 a60 60 0 0 1 60 60" /></svg>`;
  const FLUTE = `<svg class="glass" viewBox="0 0 90 180"><defs><linearGradient id="champ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2DFB0"/><stop offset="1" stop-color="#C9A96E"/></linearGradient><clipPath id="bowl"><path d="M25 8h40c0 40-4 70-20 86C29 78 25 48 25 8z"/></clipPath></defs><rect class="liq" x="20" y="30" width="50" height="80" fill="url(#champ)" clip-path="url(#bowl)"/><g class="bubs" clip-path="url(#bowl)"></g><path d="M25 8h40c0 40-4 70-20 86C29 78 25 48 25 8z" fill="none" stroke="#A88A52" stroke-width="1.5"/><path d="M45 94v66M28 170h34" stroke="#A88A52" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>`;

  window.RangoTheme = ({
    theme: "gala",
    homeDecor: `<div class="home-decor">${FRAME}</div>`,
    fx: {
      // el marco dorado se dibuja, el rombo gira y el nombre se cierra desde letras abiertas
      async intro(app) {
        $(".r-name", app).classList.add("gold-text");
        $(".home-decor", app).classList.add("go");
        // al terminar el trazo se saca el guion para que el marco quede entero
        setTimeout(() => $$(".home-decor .draw", app).forEach((d) => d.classList.remove("draw")), 2600);
        await sleep(600);
      },

      // el plato se vuelve una moneda dorada que deja una estela de destellos
      async addToCart(img, target, item, tr) {
        const a = rect(img), b = (tr || rect(target)), s = 56;
        const sx = a.left + a.width / 2, sy = a.top + a.height / 2;
        const ex = b.left + b.width / 2, ey = b.top + b.height / 2;
        const c = el(`<div class="coin" style="background-image:url(${img.src});width:${s}px;height:${s}px;left:${sx - s / 2}px;top:${sy - s / 2}px"></div>`);
        $(".fx-layer").appendChild(c);
        await anim(c, [{ transform: "scale(.4)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 300, easing: E });
        const cx = (sx + ex) / 2 - 70, cy = Math.min(sy, ey) - 120, dur = 800, t0 = performance.now();
        let last = 0;
        await new Promise((res) => {
          const tick = (t) => {
            const p = Math.min(1, (t - t0) / dur), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
            const x = (1 - e) ** 2 * sx + 2 * (1 - e) * e * cx + e * e * ex, y = (1 - e) ** 2 * sy + 2 * (1 - e) * e * cy + e * e * ey;
            c.style.transform = `translate(${x - sx}px,${y - sy}px) scale(${1 - e * .7}) rotateY(${e * 540}deg)`;
            if (t - last > 28) {
              last = t;
              const sp = el(`<span class="spark" style="left:${x + rand(-12, 12)}px;top:${y + rand(-12, 12)}px"></span>`);
              $(".fx-layer").appendChild(sp);
              anim(sp, [{ transform: "scale(0) rotate(0)", opacity: 1 }, { transform: `scale(${rand(.8, 1.6)}) rotate(90deg)`, opacity: 1, offset: .4 }, { transform: "scale(0) rotate(180deg)", opacity: 0 }], { duration: rand(500, 900) }).then(() => sp.remove());
            }
            p < 1 ? requestAnimationFrame(tick) : res();
          };
          requestAnimationFrame(tick);
        });
        c.remove();
      },

      // la comanda entra en un sobre, se cierra y se sella con lacre
      async orderSent({ name, table }) {
        const FLAP = `<svg viewBox="0 0 260 104" preserveAspectRatio="none"><path d="M0 0H260L136 100Q130 105 124 100Z" fill="#E9DCC1"/><path d="M0 0L124 100Q130 105 136 100L260 0" fill="none" stroke="rgba(120,92,48,.22)" stroke-width="1.2"/></svg>`;
        const POCKET = `<svg class="pocket" viewBox="0 0 260 170" preserveAspectRatio="none"><defs><linearGradient id="pk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3EAD7"/><stop offset="1" stop-color="#E6D7BA"/></linearGradient></defs><path d="M0 0L130 96L260 0V166Q260 170 256 170H4Q0 170 0 166Z" fill="url(#pk)"/><path d="M0 170L118 86M260 170L142 86" stroke="rgba(120,92,48,.18)" stroke-width="1.2" fill="none"/><path d="M0 0L130 96L260 0" stroke="rgba(120,92,48,.25)" stroke-width="1.2" fill="none"/></svg>`;
        const o = overlay(`<div class="scene"><div class="env"><div class="env-back"></div><div class="flap">${FLAP}</div><div class="card"><h4>${Rango.tr("Pedido")}</h4><hr><p>${table ? Rango.tr("Mesa") + " " + table : ""}</p><p>${name}</p></div>${POCKET}<div class="seal">R</div></div><div class="msg">${Rango.tr("Enviado à cozinha")}<small>${Rango.tr("Obrigado,")} ${name}</small></div></div>`, "fx-letter");
        anim(o, [{ background: "rgba(246,241,231,0)" }, { background: "rgba(246,241,231,.97)" }], 350);
        const scene = $(".scene", o), env = $(".env", o), card = $(".card", o), flap = $(".flap", o), seal = $(".seal", o), msg = $(".msg", o);
        // 1) aparece el sobre abierto con la comanda arriba
        await anim(scene, [{ transform: "translateY(40px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 450, easing: E });
        await sleep(150);
        // 2) la comanda baja y entra entera en el bolsillo
        await anim(card, [{ transform: "translateY(0)" }, { transform: "translateY(168px)" }], { duration: 650, easing: E });
        // 3) la solapa se pliega: primero hasta quedar de canto (detrás), después ya por delante
        await anim(flap, [{ transform: "scaleY(-1)" }, { transform: "scaleY(0)" }], { duration: 200, easing: "cubic-bezier(.5,0,1,1)" });
        flap.style.zIndex = 5;
        await anim(flap, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { duration: 240, easing: "cubic-bezier(0,0,.3,1)" });
        // 4) el lacre cae y se aplasta
        await anim(seal, [{ transform: "scale(2.2)", opacity: 0 }, { transform: "scale(.9)", opacity: 1, offset: .7 }, { transform: "scale(1)", opacity: 1 }], { duration: 340, easing: "cubic-bezier(.5,0,.75,0)" });
        anim(env, [{ transform: "translateY(0)" }, { transform: "translateY(3px)" }, { transform: "translateY(0)" }], 180);
        await anim(msg, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 450, easing: E });
        await sleep(650);
        // 5) el sobre sale volando
        anim(msg, [{ opacity: 1 }, { opacity: 0 }], 250);
        await anim(env, [{ transform: "none", opacity: 1 }, { transform: "translate(140px,-380px) rotate(14deg) scale(.55)", opacity: 0 }], { duration: 650, easing: "cubic-bezier(.6,0,.4,1)" });
        await anim(o, [{ opacity: 1 }, { opacity: 0 }], 250);
        o.remove();
      },

      // copa de champagne con burbujas y ondas: "Um momento, por favor"
      async callWaiter() {
        const o = overlay(`<div class="scene"><span class="ring"></span><span class="ring"></span><span class="ring"></span>${FLUTE}<div class="lbl">${Rango.tr("Um momento, por favor")}<small>${Rango.tr("O maître já vem à sua mesa")}</small></div></div>`, "fx-flute");
        anim(o, [{ background: "rgba(246,241,231,0)" }, { background: "rgba(246,241,231,.96)" }], 350);
        const glass = $(".glass", o), lbl = $(".lbl", o), bubs = $(".bubs", o), liq = $(".liq", o);
        await anim(glass, [{ transform: "translateY(30px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 600, easing: E });
        anim(liq, [{ transform: "translateY(60px)" }, { transform: "translateY(0)" }], { duration: 700, easing: E });
        for (let i = 0; i < 14; i++) {
          const b = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          b.setAttribute("cx", rand(36, 54)); b.setAttribute("cy", 92); b.setAttribute("r", rand(.8, 1.8)); b.setAttribute("fill", "#FFF8E6");
          bubs.appendChild(b);
          anim(b, [{ transform: "translateY(0)", opacity: 0 }, { opacity: .9, offset: .2 }, { transform: `translateY(${-rand(55, 80)}px)`, opacity: 0 }], { duration: rand(900, 1500), delay: 300 + i * 70, easing: "ease-in" });
        }
        $$(".ring", o).forEach((r, i) => anim(r, [{ transform: "scale(.5)", opacity: .9 }, { transform: "scale(2.3)", opacity: 0 }], { duration: 1500, delay: 400 + i * 350, easing: "ease-out" }));
        anim(glass, [{ transform: "rotate(0)" }, { transform: "rotate(-4deg)" }, { transform: "rotate(3deg)" }, { transform: "rotate(0)" }], { duration: 700, delay: 400 });
        await anim(lbl, [{ opacity: 0, letterSpacing: ".2em" }, { opacity: 1, letterSpacing: "0em" }], { duration: 1000, delay: 200, easing: E });
        await sleep(700);
        await anim(o, [{ opacity: 1 }, { opacity: 0 }], 450);
        o.remove();
      },

      async loginError(card) { Rango.bump(card, "sway"); },

      // puertas art déco se cierran, brillan y se abren en 3D sobre el panel
      async loginSuccess(card, goPanel) {
        const o = overlay(`<div class="door l">${DECO}<span class="knob"></span></div><div class="door r" >${DECO.replace('<svg', '<svg style="transform:scaleX(-1)"')}<span class="knob"></span></div><div class="glow"></div>`, "fx-doors");
        const [l, r] = $$(".door", o), glow = $(".glow", o);
        await Promise.all([
          anim(l, [{ transform: "rotateY(-100deg)" }, { transform: "rotateY(0)" }], { duration: 750, easing: E, fill: "both" }),
          anim(r, [{ transform: "rotateY(100deg)" }, { transform: "rotateY(0)" }], { duration: 750, easing: E, fill: "both" }),
        ]);
        await goPanel();
        await sleep(200);
        anim(glow, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], 900);
        await sleep(250);
        await Promise.all([
          anim(l, [{ transform: "rotateY(0)" }, { transform: "rotateY(-105deg)", opacity: 0 }], { duration: 1000, easing: E }),
          anim(r, [{ transform: "rotateY(0)" }, { transform: "rotateY(105deg)", opacity: 0 }], { duration: 1000, easing: E }),
        ]);
        o.remove();
      },
    },
  });
})();
