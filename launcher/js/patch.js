/*
 * Mission patches: every build gets its own round, embroidered-looking crew patch, drawn
 * from code (no images). The sky inside is the build's altitude band (older versions fly
 * lower), the craft is its kind (client: rocket, release: ringed planet, modpack: station,
 * oddity: comet), and the name is stitched around the rim. Seeded by the build id, so a
 * build's patch never changes.
 */
(() => {
  "use strict";
  const { rng } = window.QNoise;

  // altitude band → [sky top, sky bottom, ground/planet, accent]
  const ERA = {
    pad: ["#ffb25c", "#3a1606", "#2b1408", "#ffcf7a"],
    tropo: ["#6fd2ff", "#0b2c5c", "#13385a", "#bff0ff"],
    strato: ["#2f6dff", "#040c2c", "#0c2a4a", "#7fe3ff"],
    meso: ["#8c5cff", "#0a0424", "#1d0f45", "#d2b8ff"],
    orbit: ["#0a0d1a", "#000000", "#0e1a2e", "#ffc46b"],
  };
  const RIM = { release: "#5ee7ff", client: "#ffb547", modpack: "#7dffb1", oddity: "#ff7ad9" };

  function stars(ctx, r, R, n) {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R;
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      const s = r() < 0.08 ? 1.6 : 0.4 + r() * 0.8;
      ctx.globalAlpha = 0.35 + r() * 0.65;
      ctx.fillStyle = "#fff";
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function rocket(ctx, r, R, accent) {
    ctx.save();
    const ang = -0.55 + (r() - 0.5) * 0.5;
    ctx.translate(R * (0.05 + (r() - 0.5) * 0.2), R * (0.02 + (r() - 0.5) * 0.2));
    ctx.rotate(ang);
    const L = R * 0.62, W = R * 0.15;
    // exhaust plume
    const g = ctx.createLinearGradient(0, L * 0.45, 0, L * 1.5);
    g.addColorStop(0, "rgba(255,240,200,0.95)");
    g.addColorStop(0.3, "rgba(255,160,60,0.75)");
    g.addColorStop(1, "rgba(255,90,40,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-W * 0.55, L * 0.42);
    ctx.quadraticCurveTo(0, L * 1.9, W * 0.55, L * 0.42);
    ctx.fill();
    // fins
    ctx.fillStyle = accent;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * W * 0.5, L * 0.05);
      ctx.lineTo(s * W * 1.25, L * 0.46);
      ctx.lineTo(s * W * 0.5, L * 0.36);
      ctx.fill();
    }
    // body
    const bg = ctx.createLinearGradient(-W, 0, W, 0);
    bg.addColorStop(0, "#9fb0c4");
    bg.addColorStop(0.45, "#ffffff");
    bg.addColorStop(1, "#7d8ea6");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, -L * 0.62);
    ctx.bezierCurveTo(W * 0.95, -L * 0.35, W * 0.6, L * 0.2, W * 0.5, L * 0.42);
    ctx.lineTo(-W * 0.5, L * 0.42);
    ctx.bezierCurveTo(-W * 0.6, L * 0.2, -W * 0.95, -L * 0.35, 0, -L * 0.62);
    ctx.fill();
    // window
    ctx.fillStyle = "#0b1730";
    ctx.beginPath();
    ctx.arc(0, -L * 0.18, W * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = W * 0.12;
    ctx.stroke();
    ctx.restore();
  }

  // a quasar: a white-hot core, a tilted accretion disk and twin jets (Quasoria's emblem)
  function quasar(ctx, r, R, accent) {
    const tilt = -0.5 + (r() - 0.5) * 0.3;
    ctx.save();
    ctx.rotate(tilt);
    ctx.globalCompositeOperation = "lighter";
    for (const dir of [-1, 1]) {   // jets
      const g = ctx.createLinearGradient(0, 0, 0, dir * R * 0.95);
      g.addColorStop(0, "rgba(160, 235, 255, 0.95)");
      g.addColorStop(1, "rgba(120, 90, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-R * 0.05, 0);
      ctx.lineTo(0, dir * R * 0.95);
      ctx.lineTo(R * 0.05, 0);
      ctx.fill();
    }
    ctx.save();   // disk
    ctx.scale(1, 0.26);
    const d = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R * 0.62);
    d.addColorStop(0, "rgba(255, 255, 255, 1)");
    d.addColorStop(0.3, accent);
    d.addColorStop(0.7, "rgba(90, 60, 220, 0.55)");
    d.addColorStop(1, "rgba(60, 30, 160, 0)");
    ctx.fillStyle = d;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.2);   // core glow
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.4, "rgba(220, 200, 255, 0.9)");
    core.addColorStop(1, "rgba(150, 110, 255, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function ringed(ctx, r, R, c, accent) {
    const x = (r() - 0.5) * R * 0.35, y = -R * 0.05 + (r() - 0.5) * R * 0.2, pr = R * (0.26 + r() * 0.1);
    const tilt = -0.35 + (r() - 0.5) * 0.4;
    const ring = (front) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(1, 0.28);
      ctx.beginPath();
      ctx.arc(0, 0, pr * 1.75, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = pr * 0.5;
      ctx.stroke();
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = pr * 0.12;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
      ctx.restore();
    };
    ring(false);
    const g = ctx.createRadialGradient(x - pr * 0.4, y - pr * 0.45, pr * 0.1, x, y, pr);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.25, accent);
    g.addColorStop(1, c[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, pr, 0, Math.PI * 2);
    ctx.fill();
    ring(true);
    // moon
    const ma = r() * Math.PI * 2;
    ctx.fillStyle = "#e9eef7";
    ctx.beginPath();
    ctx.arc(x + Math.cos(ma) * pr * 2.3, y + Math.sin(ma) * pr * 1.3, pr * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  function station(ctx, r, R, accent) {
    ctx.save();
    ctx.translate((r() - 0.5) * R * 0.2, -R * 0.05);
    ctx.rotate((r() - 0.5) * 0.8);
    const s = R * 0.5;
    // solar wings
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#1d3c7a";
      ctx.fillRect(side > 0 ? s * 0.22 : -s * 0.98, -s * 0.2, s * 0.76, s * 0.4);
      ctx.strokeStyle = accent;
      ctx.lineWidth = s * 0.035;
      ctx.strokeRect(side > 0 ? s * 0.22 : -s * 0.98, -s * 0.2, s * 0.76, s * 0.4);
      for (let i = 1; i < 4; i++) {
        const xx = side > 0 ? s * 0.22 + (s * 0.76 * i) / 4 : -s * 0.98 + (s * 0.76 * i) / 4;
        ctx.beginPath();
        ctx.moveTo(xx, -s * 0.2);
        ctx.lineTo(xx, s * 0.2);
        ctx.stroke();
      }
    }
    // modules
    ctx.fillStyle = "#e8eef6";
    ctx.fillRect(-s * 0.22, -s * 0.1, s * 0.44, s * 0.2);
    ctx.fillRect(-s * 0.08, -s * 0.42, s * 0.16, s * 0.84);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function comet(ctx, r, R, accent) {
    const a = -0.6 + (r() - 0.5) * 0.6;
    const hx = R * 0.25, hy = -R * 0.22;
    const tx = hx - Math.cos(a) * R * 1.1, ty = hy - Math.sin(a) * R * 1.1;
    const g = ctx.createLinearGradient(hx, hy, tx, ty);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.15, accent);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    const nx = -Math.sin(a), ny = Math.cos(a);
    ctx.moveTo(hx + nx * R * 0.07, hy + ny * R * 0.07);
    ctx.lineTo(tx + nx * R * 0.3, ty + ny * R * 0.3);
    ctx.lineTo(tx - nx * R * 0.3, ty - ny * R * 0.3);
    ctx.lineTo(hx - nx * R * 0.07, hy - ny * R * 0.07);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.shadowColor = accent;
    ctx.shadowBlur = R * 0.2;
    ctx.beginPath();
    ctx.arc(hx, hy, R * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function arcText(ctx, text, R, center, bottom, size, color) {
    ctx.save();
    ctx.font = `700 ${size}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const chars = [...text];
    const widths = chars.map((c) => ctx.measureText(c).width + size * 0.12);
    const total = widths.reduce((s, w) => s + w, 0);
    let a = center - ((bottom ? -1 : 1) * total) / R / 2;
    for (let i = 0; i < chars.length; i++) {
      const w = widths[i] / R;
      const mid = a + ((bottom ? -1 : 1) * w) / 2;
      ctx.save();
      ctx.rotate(mid);
      ctx.translate(0, bottom ? R : -R);   // top: reads clockwise; bottom: upright, left to right
      ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      a += (bottom ? -1 : 1) * w;
    }
    ctx.restore();
  }

  /** Paint a build's patch into a square canvas (its pixel size is kept). */
  function draw(canvas, b) {
    const S = canvas.width;
    const ctx = canvas.getContext("2d");
    const r = rng("patch:" + b.id);
    const c = ERA[b.era] || ERA.strato;
    const rim = b.patch === "quasar" ? "#b98cff" : RIM[b.kind] || RIM.release;
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.translate(S / 2, S / 2);
    const R = S / 2 - S * 0.02;
    const ringW = S * 0.13;
    const Ri = R - ringW;
    // outer band
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fillStyle = "#070b16";
    ctx.fill();
    ctx.lineWidth = S * 0.022;
    ctx.strokeStyle = rim;
    ctx.stroke();
    // stitches
    ctx.setLineDash([S * 0.012, S * 0.012]);
    ctx.lineWidth = S * 0.006;
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.beginPath();
    ctx.arc(0, 0, R - S * 0.03, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // inner sky
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, Ri, 0, Math.PI * 2);
    ctx.clip();
    const sky = ctx.createLinearGradient(0, -Ri, 0, Ri);
    sky.addColorStop(0, c[1]);
    sky.addColorStop(0.7, c[0]);
    sky.addColorStop(1, c[0]);
    ctx.fillStyle = sky;
    ctx.fillRect(-Ri, -Ri, Ri * 2, Ri * 2);
    stars(ctx, r, Ri, b.era === "pad" ? 14 : b.era === "tropo" ? 22 : 60);
    if (b.era === "orbit") {
      // a sun just over the planet's limb
      const sx = (r() - 0.5) * Ri * 0.8, sy = Ri * 0.38;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, Ri * 0.8);
      sg.addColorStop(0, "rgba(255,230,180,0.95)");
      sg.addColorStop(0.12, "rgba(255,180,90,0.5)");
      sg.addColorStop(1, "rgba(255,140,60,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(-Ri, -Ri, Ri * 2, Ri * 2);
    }
    // the planet's curve (ground for the pad)
    const curve = b.era === "pad" ? 2.6 : b.era === "tropo" ? 1.9 : b.era === "strato" ? 1.45 : b.era === "meso" ? 1.15 : 0.95;
    const py = Ri * 0.55 + Ri * curve;
    const pg = ctx.createRadialGradient(0, py, Ri * curve * 0.9, 0, py, Ri * curve);
    pg.addColorStop(0, c[2]);
    pg.addColorStop(1, c[3]);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, py, Ri * curve, 0, Math.PI * 2);
    ctx.fill();
    // atmosphere glow on the limb
    ctx.strokeStyle = c[3];
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = S * 0.02;
    ctx.beginPath();
    ctx.arc(0, py, Ri * curve + S * 0.008, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // the craft
    if (b.patch === "quasar") quasar(ctx, r, Ri, rim);
    else if (b.kind === "client") rocket(ctx, r, Ri, rim);
    else if (b.kind === "modpack") station(ctx, r, Ri, rim);
    else if (b.kind === "oddity") comet(ctx, r, Ri, rim);
    else ringed(ctx, r, Ri, c, rim);
    // fabric sheen
    const sh = ctx.createLinearGradient(-Ri, -Ri, Ri, Ri);
    sh.addColorStop(0, "rgba(255,255,255,0.12)");
    sh.addColorStop(0.5, "rgba(255,255,255,0)");
    sh.addColorStop(1, "rgba(0,0,0,0.25)");
    ctx.fillStyle = sh;
    ctx.fillRect(-Ri, -Ri, Ri * 2, Ri * 2);
    ctx.restore();
    // inner edge
    ctx.beginPath();
    ctx.arc(0, 0, Ri, 0, Math.PI * 2);
    ctx.lineWidth = S * 0.012;
    ctx.strokeStyle = rim;
    ctx.stroke();
    // lettering
    let name = b.title.toUpperCase().replace(/[^\x20-\x7e]/g, "");
    if (name.length > 26) name = name.slice(0, 25) + "…";
    const fs = Math.max(6, Math.min(S * 0.062, (Math.PI * (R - ringW / 2) * 0.9) / Math.max(10, name.length) / 0.72));
    arcText(ctx, name, R - ringW / 2, 0, false, fs, "#eaf6ff");
    const sub = `${(b.base && b.base !== "?" ? b.base : "—").toUpperCase()} · ${b.rt === "wasm" ? "WASM" : "JS"}`;
    arcText(ctx, sub, R - ringW / 2, 0, true, S * 0.052, rim);
    ctx.restore();
  }

  // paint patches as they scroll into view
  let io = null;
  const queue = new WeakMap();
  function lazy(canvas, b, size) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = Math.round(size * dpr);
    if (!("IntersectionObserver" in window)) return draw(canvas, b);
    io ||= new IntersectionObserver((ens) => {
      for (const en of ens) {
        if (!en.isIntersecting) continue;
        io.unobserve(en.target);
        const bb = queue.get(en.target);
        if (bb) draw(en.target, bb);
      }
    }, { rootMargin: "400px" });
    queue.set(canvas, b);
    io.observe(canvas);
  }

  window.AeroPatch = { draw, lazy };
})();
