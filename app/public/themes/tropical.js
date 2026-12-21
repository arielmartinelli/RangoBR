/* Rango · tema tropical: estilos de animación (generado desde disenos/d2-tropical.html) */
(function () {
  const { el, overlay, anim, rect, sleep, rand, $, $$ } = Rango;
  const LEAF = `<svg class="leaf-svg" viewBox="0 0 100 140"><path d="M50 138C50 100 50 60 50 8" stroke="currentColor" stroke-width="4" fill="none"/><path d="M50 10C20 30 6 60 12 98c10 20 30 30 38 40 8-10 28-20 38-40C94 60 80 30 50 10z" fill="currentColor"/><path d="M50 40 26 56M50 62 22 82M50 84 30 104M50 40l24 16M50 62l28 20M50 84l20 20" stroke="#FFF6E5" stroke-width="5" stroke-linecap="round"/></svg>`;
  const COLORS = ["#0E8A4F", "#FFB627", "#FF5D73", "#5B2A86", "#B6E05A"];
  // caipirinha: vaso bajo, hielo picado, limón en gajos, hojita y pajita
  const CAIPI = `<svg viewBox="0 0 160 190" overflow="visible"><g stroke="#1F1A17" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
    <rect x="98" y="-14" width="11" height="120" rx="5" fill="#FF5D73" transform="rotate(14 103 46)"/>
    <path d="M22 30L32 172Q34 182 44 182H116Q126 182 128 172L138 30Z" fill="rgba(255,255,255,.75)"/>
    <path d="M27 82L33 168Q35 176 44 176H116Q125 176 127 168L133 82Z" fill="#E4F5A2" stroke="none"/>
    <g class="ices" stroke="#8ECFE0" stroke-width="2.5">
      <g class="ice"><rect x="36" y="64" width="28" height="24" rx="6" fill="#fff" transform="rotate(-12 50 76)"/></g>
      <g class="ice"><rect x="68" y="54" width="30" height="26" rx="6" fill="#fff" transform="rotate(8 83 67)"/></g>
      <g class="ice"><rect x="100" y="64" width="26" height="22" rx="6" fill="#fff" transform="rotate(18 113 75)"/></g>
      <g class="ice"><rect x="50" y="98" width="24" height="20" rx="5" fill="#fff" transform="rotate(10 62 108)"/></g>
    </g>
    <path d="M44 150a22 22 0 0 1 44 0z" fill="#0E8A4F"/><path d="M50 150a16 16 0 0 1 32 0z" fill="#B6E05A" stroke-width="2.5"/>
    <path d="M66 150v-14M58 150l-6-9M74 150l6-9" stroke="#0E8A4F" stroke-width="2"/>
    <path d="M84 134a22 22 0 0 1 44 0z" fill="#0E8A4F" transform="rotate(-16 106 134)"/>
    <path d="M90 134a16 16 0 0 1 32 0z" fill="#B6E05A" stroke-width="2.5" transform="rotate(-16 106 134)"/>
    <path d="M112 40c10-14 26-14 32-4-8 12-22 14-32 4z" fill="#2FAA5E"/>
    <path d="M22 30H138"/>
  </g><path d="M34 44L42 164" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/></svg>`;
  // cuchara de bar con mango retorcido
  const SPOON = `<svg viewBox="0 0 30 180" overflow="visible"><g stroke="#1F1A17" stroke-width="3" stroke-linejoin="round"><rect x="12" y="0" width="6" height="142" rx="3" fill="#D9DDE3"/><path d="M12 20l6 6M12 36l6 6M12 52l6 6M12 68l6 6M12 84l6 6M12 100l6 6M12 116l6 6" stroke-width="1.6" stroke="#8A9099"/><ellipse cx="15" cy="158" rx="12" ry="18" fill="#E9ECF0"/></g><ellipse cx="11" cy="152" rx="3" ry="7" fill="#fff" opacity=".8"/></svg>`;

  function confetti(host, n = 46, origin) {
    for (let i = 0; i < n; i++) {
      const c = el('<i class="confetti"></i>');
      const col = COLORS[i % COLORS.length], shape = i % 3;
      c.style.background = col;
      if (shape === 0) c.style.borderRadius = "50%";
      if (shape === 1) { c.style.width = "8px"; c.style.height = "22px"; c.style.borderRadius = "4px"; }
      if (origin) { c.style.left = origin.x + "px"; c.style.top = origin.y + "px"; }
      host.appendChild(c);
      const ang = rand(0, Math.PI * 2), dist = rand(120, 280);
      anim(c, [
        { transform: "translate(-50%,-50%) scale(0) rotate(0)", opacity: 1 },
        { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist - 40}px) scale(1) rotate(${rand(180, 720)}deg)`, opacity: 1, offset: .55 },
        { transform: `translate(${Math.cos(ang) * dist * 1.1}px,${Math.sin(ang) * dist + 260}px) scale(.8) rotate(${rand(720, 1080)}deg)`, opacity: 0 },
      ], { duration: rand(1300, 1900), easing: "cubic-bezier(.15,.7,.4,1)" }).then(() => c.remove());
    }
  }

  window.RangoTheme = ({
    theme: "tropical",
    homeDecor: `<div class="home-decor"><span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span><span class="leaf l1">${LEAF}</span><span class="leaf l2">${LEAF}</span></div>`,
    loginDecor: `<div class="home-decor login-decor" style="height:100%"><span class="blob b1"></span><span class="blob b2"></span></div>`,
    fx: {
      // manchas que explotan y letras que saltan
      async intro(app) {
        const name = $(".r-name", app);
        name.innerHTML = [...name.textContent].map((ch, i) => ch === " " ? " " : `<span class="ch" style="--c:${i}">${ch}</span>`).join("");
        // "scale" es una propiedad aparte de "transform": así el rebote no corta el movimiento orgánico de las manchas
        $$(".s-home .blob, .s-home .leaf", app).forEach((b, i) => b.animate([{ scale: 0 }, { scale: 1 }], { duration: 850, delay: i * 80, easing: "cubic-bezier(.3,1.55,.5,1)", fill: "backwards" }));
        await sleep(320);
      },

      // el plato se hace una pelota y rebota hasta la bolsa
      async addToCart(img, target, item, tr) {
        const a = rect(img), b = (tr || rect(target)), s = 70;
        const f = el(`<div class="fly ball" style="background-image:url(${img.src})"></div>`);
        Object.assign(f.style, { left: a.left + a.width / 2 - s / 2 + "px", top: a.top + a.height / 2 - s / 2 + "px", width: s + "px", height: s + "px" });
        $(".fx-layer").appendChild(f);
        const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
        await anim(f, [
          { transform: "translate(0,0) scale(.3)" },
          { transform: "translate(0,-30px) scale(1.1)", offset: .12 },
          { transform: `translate(${dx * .35}px,${dy * .35 - 110}px) scale(1) rotate(180deg)`, offset: .38, easing: "ease-in" },
          { transform: `translate(${dx * .6}px,${dy * .6}px) scale(1.1,.85) rotate(260deg)`, offset: .58, easing: "ease-out" },
          { transform: `translate(${dx * .8}px,${dy * .8 - 60}px) scale(.8) rotate(330deg)`, offset: .76, easing: "ease-in" },
          { transform: `translate(${dx}px,${dy}px) scale(.25) rotate(400deg)` },
        ], { duration: 950 });
        f.remove();
        Rango.bump(target, "squash");
      },

      // confeti tropical + sticker "Pedido feito!"
      async orderSent({ name }) {
        const o = overlay(`<div class="sticker"><span>${Rango.tr("Pedido")}<br>${Rango.tr("feito!")}<small>${Rango.tr("Já tá na cozinha,")} ${name}</small></span></div>`, "fx-sticker");
        anim(o, [{ background: "rgba(255,246,229,0)" }, { background: "rgba(255,246,229,.85)" }], 250);
        const st = $(".sticker", o);
        confetti(o, 60);
        await anim(st, [{ transform: "scale(0) rotate(-200deg)" }, { transform: "scale(1.15) rotate(10deg)", offset: .7 }, { transform: "scale(1) rotate(-6deg)" }], { duration: 700, easing: "cubic-bezier(.3,1.4,.5,1)" });
        anim(st, [{ transform: "scale(1) rotate(-6deg)" }, { transform: "scale(1.05) rotate(-3deg)" }, { transform: "scale(1) rotate(-6deg)" }], { duration: 600, iterations: 2 });
        await sleep(950);
        await anim(st, [{ transform: "scale(1) rotate(-6deg)" }, { transform: "scale(0) rotate(160deg)" }], { duration: 380, easing: "cubic-bezier(.6,-.4,.7,1)" });
        await anim(o, [{ opacity: 1 }, { opacity: 0 }], 200);
        o.remove();
      },

      // una cuchara golpea la caipirinha tres veces: tin, tin, tin
      async callWaiter() {
        const o = overlay(`<div class="scene"><div class="glass">${CAIPI}</div><div class="spoon">${SPOON}</div><div class="lbl">Tin tin!<small>${Rango.tr("O garçom já vem até sua mesa")}</small></div></div>`, "fx-caipi");
        anim(o, [{ background: "rgba(255,246,229,0)" }, { background: "rgba(255,246,229,.94)" }], 220);
        const scene = $(".scene", o), glass = $(".glass", o), spoon = $(".spoon", o), lbl = $(".lbl", o), ices = $$(".ice", o);
        lbl.style.opacity = 0;
        await anim(glass, [{ transform: "scale(0) rotate(-12deg)" }, { transform: "scale(1.06) rotate(3deg)", offset: .7 }, { transform: "scale(1) rotate(0)" }], { duration: 480, easing: "cubic-bezier(.3,1.4,.5,1)" });
        await anim(spoon, [{ transform: "translate(80px,-120px) rotate(-40deg)", opacity: 0 }, { transform: "rotate(-14deg)", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.8,.3,1)" });
        const HIT = { x: 188, y: 122 };
        const words = ["TIN!", "TIN!", "TIN!"];
        for (let i = 0; i < 3; i++) {
          await anim(spoon, [{ transform: "rotate(-14deg)" }, { transform: "rotate(15deg)" }], { duration: 130, easing: "cubic-bezier(.6,0,1,1)" });
          // impacto: el vaso se sacude, el hielo salta, salen ondas, gotitas y la palabra
          anim(glass, [{ transform: "rotate(0)" }, { transform: "rotate(-3.5deg) translateX(-3px)" }, { transform: "rotate(2deg)" }, { transform: "rotate(0)" }], { duration: 300, easing: "ease-out" });
          ices.forEach((c, k) => anim(c, [{ transform: "translateY(0)" }, { transform: `translateY(${-4 - (k % 3) * 2}px)` }, { transform: "translateY(0)" }], { duration: 260, delay: k * 18 }));
          for (let k = 0; k < 2; k++) {
            const r = el(`<span class="ring" style="left:${HIT.x}px;top:${HIT.y}px;border-color:${COLORS[(i + k * 2) % COLORS.length]}"></span>`);
            scene.appendChild(r);
            anim(r, [{ transform: "translate(-50%,-50%) scale(.2)", opacity: 1 }, { transform: "translate(-50%,-50%) scale(1)", opacity: 0 }], { duration: 520, delay: k * 90, easing: "ease-out" }).then(() => r.remove());
          }
          for (let k = 0; k < 5; k++) {
            const d = el(`<span class="drop" style="left:${rand(90, 160)}px;top:118px;background:${k % 2 ? "#B6E05A" : "#E4F5A2"}"></span>`);
            scene.appendChild(d);
            const dx = rand(-40, 40), up = rand(40, 80);
            anim(d, [{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${dx * .6}px,${-up}px) scale(1)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${-up + 50}px) scale(.5)`, opacity: 0 }], { duration: 620, easing: "cubic-bezier(.2,.7,.5,1)" }).then(() => d.remove());
          }
          const w = el(`<span class="word" style="left:${HIT.x + 18}px;top:${HIT.y - 40 - i * 26}px;color:${COLORS[(i + 2) % COLORS.length]}">${words[i]}</span>`);
          scene.appendChild(w);
          anim(w, [{ transform: "scale(0) rotate(-20deg)", opacity: 1 }, { transform: "scale(1.15) rotate(8deg)", opacity: 1, offset: .35 }, { transform: "scale(1) rotate(6deg) translateY(-14px)", opacity: 0 }], { duration: 700, easing: "ease-out" }).then(() => w.remove());
          if (i === 0) anim(lbl, [{ opacity: 0, transform: "translateY(14px) scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.3,1.5,.5,1)" });
          await anim(spoon, [{ transform: "rotate(15deg)" }, { transform: "rotate(-14deg)" }], { duration: 220, easing: "cubic-bezier(0,0,.3,1)" });
        }
        await sleep(650);
        anim(spoon, [{ transform: "rotate(-14deg)", opacity: 1 }, { transform: "translate(80px,-120px) rotate(-40deg)", opacity: 0 }], { duration: 260, easing: "ease-in" });
        await anim(o, [{ opacity: 1 }, { opacity: 0 }], 300);
        o.remove();
      },

      async loginError(card) { Rango.bump(card, "jelly"); },

      // círculos de fruta que llenan la pantalla desde el botón
      async loginSuccess(card, goPanel) {
        const btn = $(".btn-main", card), b = rect(btn);
        const x = b.left + b.width / 2, y = b.top + b.height / 2, R = Math.hypot(innerWidth, innerHeight) * 1.1;
        const o = overlay("", "fx-circle");
        confetti(o, 30, { x, y });
        const circles = ["#FFB627", "#FF5D73", "#0E8A4F"].map((c, i) => {
          const d = el(`<i style="left:${x - R}px;top:${y - R}px;width:${R * 2}px;height:${R * 2}px;background:${c}"></i>`);
          o.appendChild(d);
          return anim(d, [{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: 650, delay: i * 130, easing: "cubic-bezier(.6,0,.3,1)", fill: "both" });
        });
        await Promise.all(circles);
        await goPanel();
        const last = $$("i", o);
        last.forEach((c) => c.style.display = "none");
        const top = last[2]; top.style.display = "";
        await anim(top, [{ transform: "scale(1)" }, { transform: "scale(0)" }], { duration: 600, easing: "cubic-bezier(.6,0,.3,1)" });
        o.remove();
      },
    },
  });
})();
