/* Rango · tema madrugada: estilos de animación (generado desde disenos/d4-madrugada.html) */
(function () {
  const { el, overlay, anim, rect, sleep, rand, $, $$ } = Rango;

  // foco Edison: cable, portalámparas de bronce con roscas, vidrio con reflejo y filamento que se enciende
  const BULB = "M31 250h18c0 9 3 14 9 21 8 10 12 19 12 30a30 30 0 0 1-60 0c0-11 4-20 12-30 6-7 9-12 9-21z";
  const LAMP = `<svg viewBox="0 0 80 360"><defs>
    <linearGradient id="brass" x1="0" x2="1"><stop offset="0" stop-color="#4A2E16"/><stop offset=".45" stop-color="#C99A5B"/><stop offset=".6" stop-color="#EBC88F"/><stop offset="1" stop-color="#3E2612"/></linearGradient>
    <radialGradient id="bulbLit" cx=".5" cy=".64" r=".62"><stop offset="0" stop-color="#FFF6DE"/><stop offset=".3" stop-color="#FFD992" stop-opacity=".96"/><stop offset="1" stop-color="#E8A33D" stop-opacity=".5"/></radialGradient>
    <filter id="fglow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
    <path d="M40 0V208" stroke="#2A2420" stroke-width="2.5"/>
    <rect x="34" y="202" width="12" height="10" rx="2" fill="url(#brass)"/>
    <path d="M28 212h24v34a4 4 0 0 1-4 4H32a4 4 0 0 1-4-4z" fill="url(#brass)"/>
    <path d="M28 221h24M28 228h24M28 235h24M28 242h24" stroke="rgba(0,0,0,.32)" stroke-width="1.2"/>
    <path class="bulb-base" d="${BULB}" fill="rgba(255,240,215,.05)" stroke="rgba(255,226,180,.5)" stroke-width="1.4"/>
    <path class="bulb-fill" d="${BULB}" fill="url(#bulbLit)" opacity="0"/>
    <path d="M35 252v40M45 252v40" stroke="rgba(255,226,180,.35)" stroke-width="1"/>
    <path class="fil" d="M31 292q2.25-8 4.5 0t4.5 0 4.5 0 4.5 0" fill="none" stroke="#7A4E26" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M21 292c1-12 7-20 11-24" stroke="rgba(255,255,255,.4)" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </svg>`;
  // mano levantada (ilustración propia, no emoji): dedos, palma, pulgar y puño de la camisa
  const HAND = `<svg viewBox="0 0 150 250"><defs><linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7CD8E"/><stop offset="1" stop-color="#E2A05A"/></linearGradient></defs>
    <g fill="url(#skin)">
      <rect x="38" y="32" width="20" height="92" rx="10"/><rect x="62" y="14" width="21" height="110" rx="10.5"/><rect x="87" y="26" width="20" height="98" rx="10"/><rect x="111" y="52" width="17" height="74" rx="8.5"/>
      <path d="M36 98H128V152C128 186 106 206 80 206S36 188 36 160Z"/>
      <rect x="8" y="102" width="22" height="72" rx="11" transform="rotate(-30 19 138)"/>
      <ellipse cx="40" cy="160" rx="14" ry="22"/>
    </g>
    <path d="M44 40v40M68 22v44M93 34v40" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linecap="round"/>
    <rect x="40" y="194" width="80" height="14" rx="5" fill="#8E4E2B"/><rect x="44" y="204" width="72" height="46" rx="4" fill="#B8693D"/>
  </svg>`;
  const SHAKER = `<svg viewBox="0 0 80 160"><defs><linearGradient id="cu" x1="0" x2="1"><stop offset="0" stop-color="#7A3E1E"/><stop offset=".4" stop-color="#E9A06A"/><stop offset=".6" stop-color="#C97A45"/><stop offset="1" stop-color="#6E3518"/></linearGradient></defs><rect x="30" y="0" width="20" height="16" rx="4" fill="url(#cu)"/><path d="M22 16h36l4 30H18z" fill="url(#cu)"/><path d="M14 46h52l-8 110a6 6 0 0 1-6 4H28a6 6 0 0 1-6-4z" fill="url(#cu)"/><path d="M24 60l4 86" stroke="rgba(255,255,255,.35)" stroke-width="4" stroke-linecap="round"/></svg>`;
  const CAP = `<svg viewBox="0 0 130 130"><defs><radialGradient id="cg" cx=".35" cy=".3"><stop offset="0" stop-color="#F5D08C"/><stop offset=".6" stop-color="#C98A3A"/><stop offset="1" stop-color="#7A4E1C"/></radialGradient></defs><path d="${Array.from({ length: 21 }, (_, i) => { const a = i / 21 * Math.PI * 2, r = i % 2 ? 58 : 64; return `${i ? "L" : "M"}${65 + Math.cos(a) * r} ${65 + Math.sin(a) * r}`; }).join("")}Z" fill="url(#cg)"/><circle cx="65" cy="65" r="46" fill="#1B1917" stroke="#E8A33D" stroke-width="3"/><text x="65" y="78" text-anchor="middle" font-family="Big Shoulders Display, Impact" font-weight="800" font-size="40" fill="#FFC872">RANGO</text></svg>`;

  window.RangoTheme = ({
    theme: "madrugada",
    homeDecor: `<div class="home-decor"><div class="spot"></div><div class="lamp">${LAMP}<span class="glow"></span></div></div>`,
    fx: {
      // la lámpara baja balanceándose, parpadea y se prende
      async intro(app) {
        const lamp = $(".lamp", app), glow = $(".lamp .glow", app), glass = $(".bulb-fill", app);
        // baja balanceándose; el parpadeo arranca antes de que termine de quietarse
        const drop = lamp.animate([{ transform: "translateY(-260px) rotate(0)" }, { transform: "translateY(0) rotate(12deg)", offset: .5 }, { transform: "rotate(-7deg)", offset: .7 }, { transform: "rotate(3deg)", offset: .86 }, { transform: "rotate(0)" }], { duration: 1100, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" });
        await sleep(650);
        const fl = [{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: .15, offset: .24 }, { opacity: 1, offset: .4 }, { opacity: .35, offset: .5 }, { opacity: 1, offset: .62 }, { opacity: 1 }];
        anim(glass, fl, { duration: 620, fill: "none" });
        await anim(glow, fl, { duration: 620, fill: "none" });
        app.classList.add("lit");
        await drop.finished.catch(() => {});
        // se suelta la animación de bajada para que tome el balanceo suave de CSS (sin salto: los dos terminan en reposo)
        drop.cancel();
      },

      // el plato se vuelve un posavasos que baja a la barra y se desliza hasta el carrito
      async addToCart(img, target, item, tr) {
        const a = rect(img), b = (tr || rect(target)), s = 58;
        const sx = a.left + a.width / 2 - s / 2, sy = a.top + a.height / 2 - s / 2;
        const ex = b.left + b.width / 2 - s / 2, ey = b.top + b.height / 2 - s / 2;
        const c = el(`<div class="coaster" style="background-image:url(${img.src});width:${s}px;height:${s}px;left:${sx}px;top:${sy}px"></div>`);
        $(".fx-layer").appendChild(c);
        // baja hasta la barra (con un rebotito)
        await anim(c, [{ transform: "translate(0,0) scale(.5)", opacity: 0 }, { transform: "translate(0,0) scale(1)", opacity: 1, offset: .25 }, { transform: `translate(${(ex - sx) * .15}px,${ey - sy}px) scale(1.08,.9)`, offset: .85 }, { transform: `translate(${(ex - sx) * .15}px,${ey - sy}px)` }], { duration: 520, easing: "cubic-bezier(.5,0,.6,1)" });
        // se desliza por la barra con estela
        const startX = sx + (ex - sx) * .15;
        const skid = el(`<span class="skid" style="top:${ey + s / 2 + 22}px;left:${Math.min(startX, ex) + s / 2}px;width:0"></span>`);
        $(".fx-layer").appendChild(skid);
        anim(skid, [{ width: "0px", opacity: 1 }, { width: Math.abs(startX - ex) + "px", opacity: .9, offset: .6 }, { width: Math.abs(startX - ex) + "px", opacity: 0 }], 700).then(() => skid.remove());
        await anim(c, [
          { transform: `translate(${startX - sx}px,${ey - sy}px) rotate(0)`, filter: "blur(0)" },
          { transform: `translate(${ex - sx - 10}px,${ey - sy}px) rotate(-200deg)`, filter: "blur(1.5px)", offset: .75 },
          { transform: `translate(${ex - sx + 3}px,${ey - sy}px) rotate(-230deg) scale(.6)`, filter: "blur(0)", offset: .9 },
          { transform: `translate(${ex - sx}px,${ey - sy}px) rotate(-240deg) scale(.2)`, opacity: 0 },
        ], { duration: 500, easing: "cubic-bezier(.2,.7,.3,1)" });
        c.remove();
      },

      // la coctelera se sacude y sirve el trago: "Saindo!"
      async orderSent({ name }) {
        const o = overlay(`<div class="scene"><div class="shaker">${SHAKER}</div><span class="stream"></span><div class="glass"><div class="liquid"></div><span class="ice" style="left:14px;bottom:-30px"></span><span class="ice" style="left:46px;bottom:-30px"></span></div><div class="msg">Saindo!<small>${Rango.tr("Pedido na cozinha,")} ${name}</small></div></div>`, "fx-bar");
        anim(o, [{ background: "rgba(10,9,8,0)" }, { background: "rgba(10,9,8,.94)" }], 250);
        const shaker = $(".shaker", o), stream = $(".stream", o), liquid = $(".liquid", o), ices = $$(".ice", o), msg = $(".msg", o), glass = $(".glass", o);
        anim(glass, [{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: "ease-out" });
        await anim(shaker, [{ transform: "translateY(-300px)" }, { transform: "none" }], { duration: 400, easing: "cubic-bezier(.3,1.3,.5,1)" });
        await anim(shaker, [{ transform: "translate(0,0) rotate(0)" }, { transform: "translate(-6px,-18px) rotate(-16deg)" }, { transform: "translate(6px,10px) rotate(14deg)" }, { transform: "translate(0,0) rotate(0)" }], { duration: 150, iterations: 5 });
        await anim(shaker, [{ transform: "rotate(0)" }, { transform: "translate(-40px,-103px) rotate(118deg)" }], { duration: 420, easing: "cubic-bezier(.5,0,.4,1)", fill: "forwards" });
        await anim(stream, [{ height: "0px" }, { height: "118px" }], { duration: 220, easing: "ease-in", fill: "forwards" });
        anim(liquid, [{ height: "0%" }, { height: "78%" }], { duration: 1000, easing: "ease-out", fill: "forwards" });
        ices.forEach((ic, i) => anim(ic, [{ transform: "translateY(0) rotate(0)" }, { transform: `translateY(${-62 - i * 6}px) rotate(${i ? 20 : -14}deg)`, offset: .7 }, { transform: `translateY(${-56 - i * 6}px) rotate(${i ? 14 : -8}deg)` }], { duration: 1100, easing: "ease-out", fill: "forwards" }));
        await sleep(800);
        anim(stream, [{ height: "118px", transform: "translateY(0)" }, { height: "0px", transform: "translateY(118px)" }], { duration: 220, fill: "forwards" });
        anim(shaker, [{ transform: "translate(-40px,-103px) rotate(118deg)" }, { transform: "translate(-40px,-300px) rotate(30deg)" }], { duration: 500, easing: "ease-in", fill: "forwards" });
        await anim(msg, [{ opacity: 0, transform: "scale(1.6)", filter: "blur(6px)" }, { opacity: 1, transform: "scale(1)", filter: "blur(0)" }], { duration: 400, easing: "cubic-bezier(.3,1.5,.5,1)" });
        await sleep(750);
        await anim(o, [{ opacity: 1 }, { opacity: 0 }], 300);
        o.remove();
      },

      // una mano se levanta desde abajo, iluminada, y saluda para llamar al garçom
      async callWaiter() {
        const o = overlay(`<div class="scene"><span class="halo"></span><span class="sig l"></span><span class="sig r"></span><div class="hand">${HAND}</div><div class="lbl">${Rango.tr("Garçom, por favor!")}<small>${Rango.tr("O garçom já vem até sua mesa")}</small></div></div>`, "fx-hand");
        anim(o, [{ background: "rgba(10,9,8,0)" }, { background: "rgba(10,9,8,.94)" }], 220);
        const hand = $(".hand", o), halo = $(".halo", o), sigs = $$(".sig", o), lbl = $(".lbl", o);
        lbl.style.opacity = 0;
        anim(halo, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }], { duration: 600, easing: "ease-out" });
        // sube con un pequeño rebote
        await anim(hand, [{ transform: "translateY(300px) rotate(-6deg)" }, { transform: "translateY(-14px) rotate(2deg)", offset: .72 }, { transform: "translateY(0) rotate(0)" }], { duration: 620, easing: "cubic-bezier(.2,.8,.3,1)" });
        anim(lbl, [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "ease-out" });
        // saluda: cada inclinación emite un par de ondas
        const tilt = [-13, 11, -9, 5, 0];
        let prev = 0;
        for (const deg of tilt) {
          if (deg !== 0) sigs.forEach((s) => anim(s, [{ opacity: .95, transform: `${s.classList.contains("l") ? "scaleX(-1) " : ""}scale(.7)` }, { opacity: 0, transform: `${s.classList.contains("l") ? "scaleX(-1) " : ""}scale(1.35)` }], { duration: 480, easing: "ease-out" }));
          await anim(hand, [{ transform: `rotate(${prev}deg)` }, { transform: `rotate(${deg}deg)` }], { duration: 210, easing: "cubic-bezier(.45,0,.55,1)" });
          prev = deg;
        }
        await sleep(600);
        anim(hand, [{ transform: "none", opacity: 1 }, { transform: "translateY(40px)", opacity: 0 }], { duration: 280, easing: "ease-in" });
        await anim(o, [{ opacity: 1 }, { opacity: 0 }], 300);
        o.remove();
      },

      // la luz parpadea y se corta, como un apagón
      async loginError(card) { Rango.bump(card, "blackout"); },

      // salta la tapita y la espuma llena la pantalla
      async loginSuccess(card, goPanel) {
        const o = overlay(`<div class="foam">${Array.from({ length: 18 }, () => `<i style="left:${rand(0, 100)}%;top:${rand(0, 14)}%;width:${rand(14, 38)}px;height:${rand(14, 38)}px"></i>`).join("")}</div><div class="cap">${CAP}</div>`, "fx-cap");
        const cap = $(".cap", o), foam = $(".foam", o);
        await anim(cap, [{ transform: "scale(0) rotate(-90deg)" }, { transform: "scale(1) rotate(0)" }], { duration: 380, easing: "cubic-bezier(.3,1.6,.5,1)" });
        await anim(cap, [{ transform: "translateX(0)" }, { transform: "translateX(-4px) rotate(-4deg)" }, { transform: "translateX(4px) rotate(4deg)" }, { transform: "translateX(0)" }], { duration: 100, iterations: 4 });
        anim(cap, [{ transform: "translateY(0) rotate(0)" }, { transform: "translateY(-120px) rotate(320deg) scale(1.1)", offset: .4 }, { transform: "translateY(-700px) rotate(900deg) scale(.6)" }], { duration: 900, easing: "cubic-bezier(.2,.8,.4,1)", fill: "forwards" });
        await anim(foam, [{ transform: "translateY(100%)" }, { transform: "translateY(0)" }], { duration: 700, easing: "cubic-bezier(.3,1.1,.5,1)", fill: "forwards" });
        $$("i", foam).forEach((b) => anim(b, [{ transform: "translateY(0) scale(1)", opacity: 1 }, { transform: `translateY(${-rand(20, 60)}px) scale(.3)`, opacity: 0 }], { duration: rand(500, 900), iterations: 2 }));
        await goPanel();
        await sleep(250);
        await anim(foam, [{ transform: "translateY(0)" }, { transform: "translateY(110%)" }], { duration: 750, easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" });
        o.remove();
      },
    },
  });
})();
