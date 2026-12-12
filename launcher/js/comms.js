/*
 * Comms array: the public servers (data/servers.json plus any the player added), pinged
 * live from the browser.
 *
 * Eaglercraft servers (EaglercraftXServer / EaglerXBungee) answer a status query over the
 * same WebSocket players connect to: send the text "Accept: MOTD" and they reply with JSON
 * ({ name, vers, data: { motd: [..], online, max, icon } }), then, if icon is true, the
 * server's 64×64 icon as raw RGBA bytes.
 */
(() => {
  "use strict";
  const A = window.AERO;
  const $ = (s) => document.querySelector(s);
  const grid = $("#servers");
  if (!grid) return;

  let LIST = [];
  const state = new Map();   // addr → { status: "wait"|"up"|"down", ping, online, max, motd, icon, vers }
  let mode = "";
  let upOnly = true;

  /* ------------------------------------------------------------ ping */
  function ping(addr, timeout = 8000) {
    return new Promise((done) => {
      const t0 = performance.now();
      let ws, res = null, finished = false;
      const end = (r) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        try { ws && ws.close(); } catch {}
        done(r);
      };
      const timer = setTimeout(() => end(res || { status: "down", why: "no answer" }), timeout);
      try {
        ws = new WebSocket(addr);
      } catch {
        return end({ status: "down", why: "bad address" });
      }
      ws.binaryType = "arraybuffer";
      ws.onopen = () => ws.send("Accept: MOTD");
      ws.onerror = () => end(res || { status: "down", why: "refused" });
      ws.onclose = () => end(res || { status: "down", why: "closed" });
      ws.onmessage = (m) => {
        if (typeof m.data === "string") {
          let j = {};
          try { j = JSON.parse(m.data); } catch {}
          const d = j.data || {};
          res = { status: "up", ping: Math.round(performance.now() - t0), online: d.online ?? null, max: d.max ?? null, motd: Array.isArray(d.motd) ? d.motd : [], vers: j.vers || "", players: Array.isArray(d.players) ? d.players : [] };
          if (!d.icon) end(res);
        } else if (res && m.data.byteLength === 64 * 64 * 4) {
          res.icon = new Uint8ClampedArray(m.data);
          end(res);
        }
      };
    });
  }

  // ping everything, a few at a time, and update cards as answers come in
  let scanId = 0;
  async function scan() {
    const id = ++scanId;
    for (const s of LIST) state.set(s.addr, { status: "wait" });
    render();
    const queue = [...LIST];
    const worker = async () => {
      while (queue.length && id === scanId) {
        const s = queue.shift();
        const r = await ping(s.addr);
        if (id !== scanId) return;
        state.set(s.addr, r);
        updateCard(s);
        telemetry();
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    if (id === scanId) render();
  }

  function telemetry() {
    let up = 0, players = 0;
    for (const s of LIST) {
      const r = state.get(s.addr);
      if (r?.status === "up") { up++; players += Math.max(0, r.online || 0); }
    }
    const done = LIST.every((s) => state.get(s.addr)?.status !== "wait");
    $("#tServers").textContent = `${up}/${LIST.length}${done ? "" : "…"}`;
    $("#tPlayers").textContent = players.toLocaleString("en");
  }

  /* ------------------------------------------------------------ §-formatted text */
  const COL = { 0: "#000", 1: "#00a", 2: "#0a0", 3: "#0aa", 4: "#a00", 5: "#a0a", 6: "#fa0", 7: "#aaa", 8: "#555", 9: "#55f", a: "#5f5", b: "#5ff", c: "#f55", d: "#f5f", e: "#ff5", f: "#fff" };
  function mc(text) {
    const out = document.createDocumentFragment();
    let st = {};
    const parts = String(text).replace(/&([0-9a-fk-or])/gi, "§$1").split(/(§[0-9a-fk-or])/i);
    for (const p of parts) {
      const m = p.match(/^§([0-9a-fk-or])$/i);
      if (m) {
        const k = m[1].toLowerCase();
        if (COL[k]) st = { color: COL[k] };
        else if (k === "r") st = {};
        else st = { ...st, [k]: true };
        continue;
      }
      if (!p) continue;
      const span = document.createElement("span");
      span.textContent = st.k ? p.replace(/\S/g, "▒") : p;
      if (st.color) span.style.color = st.color;
      if (st.l) span.style.fontWeight = "700";
      if (st.o) span.style.fontStyle = "italic";
      if (st.n || st.m) span.style.textDecoration = [st.n && "underline", st.m && "line-through"].filter(Boolean).join(" ");
      out.append(span);
    }
    return out;
  }

  /* ------------------------------------------------------------ cards */
  function card(s) {
    const el = document.createElement("article");
    el.className = "srv";
    el.dataset.addr = s.addr;
    el.innerHTML = `
      <canvas class="srv-icon" width="64" height="64" aria-hidden="true"></canvas>
      <div class="srv-main">
        <header><h3>${A.esc(s.name)}</h3><span class="led" aria-hidden="true"></span><span class="srv-status mono small"></span></header>
        <p class="motd mono"></p>
        <div class="srv-meta mono small">
          <span class="srv-addr" title="Address">${A.esc(s.addr.replace(/^wss?:\/\//, "").replace(/\/$/, ""))}</span>
          ${s.versions ? `<span>${A.esc(s.versions)}</span>` : ""}
          ${(s.tags || []).map((t) => `<span class="tag">${A.esc(t)}</span>`).join("")}
          ${s.mine ? `<span class="tag mine">yours</span>` : ""}
        </div>
        <div class="srv-bar" aria-hidden="true"><i></i></div>
      </div>
      <div class="srv-actions">
        <button class="btn btn-amber btn-sm" data-act="join" type="button">Join</button>
        <button class="btn btn-ghost btn-sm" data-act="copy" type="button" title="Copy the address">Copy</button>
        ${s.mine ? `<button class="btn btn-ghost btn-sm" data-act="del" type="button" title="Remove">✕</button>` : ""}
      </div>`;
    drawIcon(el.querySelector("canvas"), null, s.name);
    return el;
  }

  function drawIcon(cv, rgba, name) {
    const ctx = cv.getContext("2d");
    if (rgba) return ctx.putImageData(new ImageData(rgba, 64, 64), 0, 0);
    // no icon (yet): a little dish antenna on a colour from the name
    const r = window.QNoise.rng("srv:" + name);
    const h = Math.floor(r() * 360);
    const g = ctx.createLinearGradient(0, 0, 64, 64);
    g.addColorStop(0, `hsl(${h} 60% 22%)`);
    g.addColorStop(1, `hsl(${(h + 50) % 360} 70% 8%)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = `hsl(${h} 90% 70%)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(28, 36, 16, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(28, 36);
    ctx.lineTo(40, 24);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(42, 22, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function updateCard(s) {
    const el = grid.querySelector(`[data-addr="${CSS.escape(s.addr)}"]`);
    if (!el) return;
    const r = state.get(s.addr) || { status: "wait" };
    el.dataset.status = r.status;
    const st = el.querySelector(".srv-status");
    const motd = el.querySelector(".motd");
    if (r.status === "wait") st.textContent = "pinging…";
    else if (r.status === "down") st.textContent = "no signal";
    else st.textContent = `${r.ping} ms`;
    motd.textContent = "";
    if (r.status === "up") {
      r.motd.slice(0, 2).forEach((line, i) => {
        if (i) motd.append(document.createElement("br"));
        motd.append(mc(line.trim()));
      });
      const online = Math.max(0, r.online || 0);
      const max = r.max > 0 ? r.max : null;
      el.querySelector(".srv-bar i").style.width = max ? Math.min(100, (online / max) * 100) + "%" : Math.min(100, Math.log10(online + 1) * 30) + "%";
      el.querySelector(".srv-bar").dataset.label = `${online.toLocaleString("en")}${max ? " / " + max.toLocaleString("en") : ""} playing`;
      if (r.icon) drawIcon(el.querySelector("canvas"), r.icon, s.name);
    } else if (r.status === "down") {
      motd.textContent = "Didn't answer. It may be down, moved, or blocking pings.";
    }
  }

  function render() {
    const q = $("#sq").value.trim().toLowerCase();
    const sort = $("#ssort").value;
    let list = LIST.filter((s) => {
      const r = state.get(s.addr);
      if (upOnly && r?.status === "down") return false;
      if (mode && !(s.tags || []).some((t) => t.toLowerCase().includes(mode))) return false;
      if (q && !`${s.name} ${s.addr} ${(s.tags || []).join(" ")} ${s.versions || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const val = (s) => state.get(s.addr) || {};
    list.sort((a, b) => {
      const ra = val(a), rb = val(b);
      const upA = ra.status === "up" ? 0 : ra.status === "wait" ? 1 : 2, upB = rb.status === "up" ? 0 : rb.status === "wait" ? 1 : 2;
      if (upA !== upB) return upA - upB;
      if (sort === "players") return (rb.online || 0) - (ra.online || 0) || a.name.localeCompare(b.name);
      if (sort === "ping") return (ra.ping || 1e9) - (rb.ping || 1e9);
      return a.name.localeCompare(b.name);
    });
    grid.textContent = "";
    for (const s of list) {
      grid.append(card(s));
      updateCard(s);
    }
    if (!list.length) grid.innerHTML = `<p class="empty muted">No servers match. ${upOnly ? "Some may be hidden because they're down." : ""}</p>`;
  }

  function modes() {
    const count = {};
    for (const s of LIST) for (const t of s.tags || []) count[t.toLowerCase()] = (count[t.toLowerCase()] || 0) + 1;
    const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([t]) => t);
    const box = $("#modes");
    box.innerHTML = [["", "All"], ...top.map((t) => [t, t.replace(/\b\w/g, (c) => c.toUpperCase())])]
      .map(([v, l]) => `<button type="button" class="chip" data-v="${A.esc(v)}" aria-pressed="${v === mode}">${A.esc(l)}</button>`).join("");
  }

  /* ------------------------------------------------------------ joining */
  // which builds can talk to a server: by the versions it lists (most speak 1.8)
  function buildsFor(s) {
    const v = (s.versions || "").toLowerCase();
    const want = [];
    if (/26|1\.2[01]|any/.test(v)) want.push((b) => /^26\./.test(b.base));
    if (/1\.12|any/.test(v)) want.push((b) => /^1\.12/.test(b.base));
    if (/1\.8|any|→/.test(v) || !want.length) want.push((b) => /^1\.8/.test(b.base));
    return A.cat.builds.filter((b) => !b.linked && want.some((f) => f(b)) && b.kind !== "oddity");
  }
  function defaultBuild(list) {
    const pref = ["eaglercraftx-1.8-official-2026-11", "eaglercraft-1.12.2-wasm", "eaglercraft-26.3", "eaglercraft-26.2-official-2026-11"];
    const okRt = (b) => b.rt === "js" || A.wasmReady();
    const last = A.store.get("joinWith");
    return list.find((b) => b.id === last) || pref.map((id) => list.find((b) => b.id === id && okRt(b))).find(Boolean) || list.find(okRt) || list[0];
  }
  function openJoin(s) {
    const dlg = $("#joinDlg");
    const r = state.get(s.addr) || {};
    $("#jTitle").textContent = s.name;
    $("#jInfo").textContent = `${s.addr}${s.versions ? " · " + s.versions : ""}${r.status === "up" ? ` · ${r.online ?? "?"} playing · ${r.ping} ms` : ""}`;
    const list = buildsFor(s);
    const def = defaultBuild(list);
    const sel = $("#jBuild");
    sel.innerHTML = list.map((b) => `<option value="${b.id}" ${b === def ? "selected" : ""}>${A.esc(b.title)} · ${A.baseLabel(b.base)} · ${b.rt.toUpperCase()}</option>`).join("");
    const go = $("#jGo");
    const link = () => {
      go.href = `play.html?id=${encodeURIComponent(sel.value)}&join=${encodeURIComponent(s.addr)}&server=${encodeURIComponent(s.name)}`;
    };
    sel.onchange = () => { A.store.set("joinWith", sel.value); link(); };
    link();
    go.onclick = () => copy(s.addr, false);
    $("#jCopy").onclick = () => copy(s.addr);
    dlg.showModal();
  }
  async function copy(text, say = true) {
    try {
      await navigator.clipboard.writeText(text);
      if (say) A.toast(`Copied <b class="mono">${A.esc(text)}</b>`);
    } catch {
      if (say) A.toast(`Address: <b class="mono">${A.esc(text)}</b>`, { ms: 8000 });
    }
  }

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    if (!btn) return;
    const addr = btn.closest(".srv").dataset.addr;
    const s = LIST.find((x) => x.addr === addr);
    if (!s) return;
    if (btn.dataset.act === "join") openJoin(s);
    else if (btn.dataset.act === "copy") copy(s.addr);
    else if (btn.dataset.act === "del") {
      A.store.set("servers", A.store.get("servers", []).filter((x) => x.addr !== addr));
      LIST = LIST.filter((x) => x.addr !== addr);
      render();
      telemetry();
    }
  });
  $("#modes").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    mode = b.dataset.v;
    modes();
    render();
  });
  $("#sq").addEventListener("input", render);
  $("#ssort").addEventListener("change", render);
  $("#upOnly").addEventListener("click", (e) => {
    upOnly = !upOnly;
    e.currentTarget.setAttribute("aria-pressed", upOnly);
    render();
  });
  $("#rescan").addEventListener("click", scan);
  $("#addServer").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    let addr = String(f.get("addr")).trim();
    if (!/^wss?:\/\//.test(addr)) addr = "wss://" + addr;
    const s = { name: String(f.get("name")).trim(), addr, tags: [], mine: true };
    if (LIST.some((x) => x.addr === addr)) return A.toast("That server's already on the list.");
    A.store.set("servers", [...A.store.get("servers", []), s]);
    LIST.unshift(s);
    e.currentTarget.reset();
    state.set(addr, { status: "wait" });
    render();
    ping(addr).then((r) => { state.set(addr, r); updateCard(s); telemetry(); });
  });

  // start pinging once the section is close (it's a few dozen sockets; no need on load)
  async function start() {
    try {
      const j = await (await fetch("data/servers.json", { cache: "no-cache" })).json();
      LIST = [...A.store.get("servers", []).map((s) => ({ ...s, mine: true })), ...j.servers];
    } catch {
      LIST = A.store.get("servers", []);
    }
    await A.ready.catch(() => {});
    modes();
    scan();
  }
  let started = false;
  const go = () => { if (!started) { started = true; start(); } };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { io.disconnect(); go(); } }, { rootMargin: "800px" });
    io.observe(grid);
  }
  // the hero's telemetry wants the numbers too: start soon after load regardless
  window.addEventListener("load", () => setTimeout(go, 1200), { once: true });

  window.AeroComms = { ping };
})();
