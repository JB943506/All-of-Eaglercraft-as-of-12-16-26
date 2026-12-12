/*
 * The hero sky, still version: painted straight away (and kept when WebGL2 is missing or
 * too slow). Stars, the planet's curved limb with its glowing air, and the rising sun.
 */
(() => {
  "use strict";
  const c = document.getElementById("sky");
  if (!c) return;
  const { rng } = window.QNoise;

  function paint() {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (c.width === W && c.height === H) return;
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    const r = rng("aerospace-sky");
    ctx.fillStyle = "#010207";
    ctx.fillRect(0, 0, W, H);
    // stars
    for (let i = 0; i < (W * H) / 1800; i++) {
      const s = r() < 0.04 ? 1.6 * dpr : (0.5 + r() * 0.7) * dpr;
      ctx.globalAlpha = 0.25 + r() * 0.75;
      ctx.fillStyle = r() < 0.15 ? "#ffd9a8" : r() < 0.3 ? "#bcd8ff" : "#ffffff";
      ctx.fillRect(r() * W, r() * H * 0.8, s, s);
    }
    ctx.globalAlpha = 1;
    // the planet: a huge circle whose top edge is the horizon
    const hero = document.querySelector(".hero");
    const hy = Math.min(H * 0.72, (hero ? hero.getBoundingClientRect().height * dpr : H) * 0.7);
    const R = W * 2.2;
    const cx = W * 0.45, cy = hy + R;
    const sunX = W * 0.74;
    // air glow over the limb
    for (const [w, a, col] of [[H * 0.16, 0.18, "40,110,255"], [H * 0.05, 0.45, "90,170,255"], [H * 0.012, 0.9, "170,220,255"]]) {
      const g = ctx.createRadialGradient(cx, cy, R, cx, cy, R + w);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R + w, 0, Math.PI * 2);
      ctx.fill();
    }
    // the night side, with a warm band where the sun is coming up
    const pg = ctx.createLinearGradient(0, hy, 0, H);
    pg.addColorStop(0, "#0b1c3a");
    pg.addColorStop(0.15, "#061022");
    pg.addColorStop(1, "#02050c");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    const dawn = ctx.createRadialGradient(sunX, hy, 0, sunX, hy, W * 0.5);
    dawn.addColorStop(0, "rgba(255,170,80,0.55)");
    dawn.addColorStop(0.3, "rgba(255,110,40,0.18)");
    dawn.addColorStop(1, "rgba(255,90,30,0)");
    ctx.fillStyle = dawn;
    ctx.fillRect(0, 0, W, H);
    // city lights
    for (let i = 0; i < 260; i++) {
      const x = r() * W, y = hy + Math.pow(r(), 0.7) * (H - hy);
      if (Math.hypot(x - cx, y - cy) > R - 4) continue;
      ctx.globalAlpha = 0.25 + r() * 0.5;
      ctx.fillStyle = "#ffb15c";
      ctx.fillRect(x, y, dpr, dpr);
    }
    ctx.globalAlpha = 1;
    // the sun on the limb
    const sg = ctx.createRadialGradient(sunX, hy - 2 * dpr, 0, sunX, hy, W * 0.22);
    sg.addColorStop(0, "rgba(255,250,235,1)");
    sg.addColorStop(0.03, "rgba(255,225,170,0.9)");
    sg.addColorStop(0.2, "rgba(255,170,90,0.25)");
    sg.addColorStop(1, "rgba(255,140,60,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
  }
  paint();
  let t = 0;
  window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => !c.hidden && paint(), 150); });
})();
