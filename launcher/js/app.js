/*
 * Aerospace Launcher: the hangar (every build), the flight-plan sheet, shaders, cargo
 * (packs, skins, worlds) and the flight log. Servers are js/comms.js.
 */
(() => {
  "use strict";
  const A = window.AERO;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  /* ------------------------------------------------------------ mission clock */
  const t0 = Date.now();
  function tick() {
    const s = Math.floor((Date.now() - t0) / 1000);
    const p = (n) => String(n).padStart(2, "0");
    $("#clock").textContent = `T+ ${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  }
  tick();
  setInterval(tick, 1000);
  // the bar gets a backing once the page scrolls
  const bar = $("#bar");
  const onScroll = () => bar.classList.toggle("solid", window.scrollY > 40);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ------------------------------------------------------------ hangar */
  const view = { era: "", kind: "", rt: "", q: "", sort: "alt", fav: false, list: A.store.get("view") === "list" };
  let stowed = new Set();
  const ERA_ORDER = ["orbit", "meso", "strato", "tropo", "pad"];   // top of the altimeter first

  function verKey(b) {
    // sortable version: 26.3 > 1.21 > 1.8 > b1.7 > a1.2 > c0.30
    const v = b.base || "";
    let m;
    if ((m = v.match(/^(\d+)\.(\d+)(?:\.(\d+))?/))) return 3e6 + +m[1] * 1e4 + +m[2] * 100 + (+m[3] || 0);
    if ((m = v.match(/^b(\d+)\.(\d+)/))) return 2e6 + +m[2] * 100;
    if ((m = v.match(/^a(\d+)\.(\d+)/))) return 1e6 + +m[2] * 100;
    if (/^(indev|infdev)/.test(v)) return 5e5;
    return 0;
  }

  function filtered() {
    const q = view.q.toLowerCase().trim();
    const favs = A.favs();
    const words = q.split(/\s+/).filter(Boolean);
    let list = A.cat.builds.filter((b) => {
      if (view.era && b.era !== view.era) return false;
      if (view.kind && b.kind !== view.kind) return false;
      if (view.rt && b.rt !== view.rt) return false;
      if (view.fav && !favs.has(b.id)) return false;
      if (words.length) {
        const hay = `${b.title} ${b.file || ""} ${b.by || ""} ${b.base} ${A.baseLabel(b.base)} ${b.kind} ${b.rt} ${b.note || ""} ${(b.aka || []).join(" ")}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const recent = new Map(A.log().map((e, i) => [e.id, i]));
    if (view.sort === "name") list.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
    else if (view.sort === "size") list.sort((a, b) => a.size - b.size);
    else if (view.sort === "recent") list.sort((a, b) => (recent.get(a.id) ?? 1e9) - (recent.get(b.id) ?? 1e9) || a.title.localeCompare(b.title));
    else list.sort((a, b) => verKey(b) - verKey(a) || a.title.localeCompare(b.title, "en", { numeric: true }));
    return list;
  }

  function renderEras() {
    const counts = {};
    for (const b of A.cat.builds) counts[b.era] = (counts[b.era] || 0) + 1;
    const eras = new Map(A.cat.eras.map((e) => [e.id, e]));
    $("#eras").innerHTML =
      `<li><button type="button" data-era="" aria-pressed="${!view.era}"><span class="alt-tick"></span><b>All altitudes</b><small class="mono">${A.cat.builds.length}</small></button></li>` +
      ERA_ORDER.filter((id) => eras.has(id)).map((id) => {
        const e = eras.get(id);
        return `<li class="era-${id}"><button type="button" data-era="${id}" aria-pressed="${view.era === id}"><span class="alt-tick"></span><b>${e.name}</b><small class="mono">${e.range} · ${counts[id] || 0}</small></button></li>`;
      }).join("");
  }

  function renderKinds() {
    const kinds = [["", "All"], ["release", "Releases"], ["client", "Clients"], ["modpack", "Modpacks"], ["oddity", "Oddities"]];
    $("#kinds").innerHTML = kinds.map(([v, l]) => `<button type="button" class="chip" data-kind="${v}" aria-pressed="${view.kind === v}">${l}</button>`).join("");
  }

  function badge(b) {
    const bits = [];
    if (b.rt === "wasm") bits.push(`<span class="pill pill-wasm" title="WebAssembly build: needs a recent Chrome or Edge">WASM</span>`);
    else bits.push(`<span class="pill">JS</span>`);
    if (b.shaders) bits.push(`<span class="pill pill-shader" title="Has PBR shaders">SHADERS</span>`);
    if (stowed.has(b.id)) bits.push(`<span class="pill pill-stow" title="Stowed: launches offline">STOWED</span>`);
    return bits.join("");
  }

  function renderBuilds() {
    const list = filtered();
    const box = $("#builds");
    box.classList.toggle("as-list", view.list);
    $("#viewGrid").setAttribute("aria-pressed", !view.list);
    $("#viewList").setAttribute("aria-pressed", view.list);
    $("#buildsEmpty").hidden = !!list.length;
    $("#hangarCount").textContent = list.length === A.cat.builds.length ? `${list.length} builds aboard.` : `${list.length} of ${A.cat.builds.length} shown.`;
    const favs = A.favs();
    const frag = document.createDocumentFragment();
    if (view.list) {
      const t = document.createElement("table");
      t.className = "manifest";
      t.innerHTML = `<thead><tr><th></th><th>Build</th><th>Base</th><th>Kind</th><th class="num">Payload</th><th></th></tr></thead>`;
      const tb = document.createElement("tbody");
      for (const b of list) {
        const tr = document.createElement("tr");
        tr.dataset.id = b.id;
        tr.innerHTML = `<td><canvas class="mini-patch" aria-hidden="true"></canvas></td>
          <td><a href="#b/${b.id}" class="bname">${A.esc(b.title)}</a> ${favs.has(b.id) ? '<span class="star" title="Favourite">★</span>' : ""}<div class="small muted mono">${b.linked ? "official site · " + A.esc(b.by) : A.esc(b.file)}</div></td>
          <td class="mono">${A.esc(A.baseLabel(b.base))}</td>
          <td>${A.KIND[b.kind] || b.kind} ${badge(b)}</td>
          <td class="num mono">${A.fmtBytes(b.size)}</td>
          <td class="row-act"><a class="btn btn-amber btn-sm" ${A.launchAttrs(b)}>${b.linked ? "Play ↗" : "Launch"}</a></td>`;
        AeroPatch.lazy(tr.querySelector("canvas"), b, 40);
        tb.append(tr);
      }
      t.append(tb);
      frag.append(t);
    } else {
      for (const b of list) {
        const el = document.createElement("article");
        el.className = `bcard era-${b.era} kind-${b.kind}`;
        el.dataset.id = b.id;
        el.innerHTML = `
          <a class="bcard-hit" href="#b/${b.id}" aria-label="${A.esc(b.title)}: flight plan"></a>
          <canvas class="patch" aria-hidden="true"></canvas>
          <h3>${A.esc(b.title)}</h3>
          <p class="bmeta mono small">${A.esc(A.baseLabel(b.base))} · ${A.fmtBytes(b.size)}</p>
          <div class="badges">${badge(b)}</div>
          <div class="bcard-act">
            <a class="btn btn-amber btn-sm" ${A.launchAttrs(b)}>${b.linked ? "Play ↗" : "Launch"}</a>
            <button type="button" class="icon-btn fav" data-fav="${b.id}" aria-pressed="${favs.has(b.id)}" aria-label="Favourite ${A.esc(b.title)}">${favs.has(b.id) ? "★" : "☆"}</button>
          </div>`;
        AeroPatch.lazy(el.querySelector("canvas"), b, 150);
        frag.append(el);
      }
    }
    box.textContent = "";
    box.append(frag);
  }

  $("#eras").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-era]");
    if (!b) return;
    view.era = b.dataset.era;
    renderEras();
    renderBuilds();
  });
  $("#kinds").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-kind]");
    if (!b) return;
    view.kind = b.dataset.kind;
    renderKinds();
    renderBuilds();
  });
  let qT;
  $("#q").addEventListener("input", (e) => {
    clearTimeout(qT);
    qT = setTimeout(() => { view.q = e.target.value; renderBuilds(); }, 80);
  });
  $("#rt").addEventListener("change", (e) => { view.rt = e.target.value; renderBuilds(); });
  $("#sort").addEventListener("change", (e) => { view.sort = e.target.value; renderBuilds(); });
  $("#favOnly").addEventListener("click", (e) => {
    view.fav = !view.fav;
    e.currentTarget.setAttribute("aria-pressed", view.fav);
    renderBuilds();
  });
  $("#viewGrid").addEventListener("click", () => { view.list = false; A.store.set("view", "grid"); renderBuilds(); });
  $("#viewList").addEventListener("click", () => { view.list = true; A.store.set("view", "list"); renderBuilds(); });
  $("#builds").addEventListener("click", (e) => {
    const f = e.target.closest("[data-fav]");
    if (!f) return;
    const on = A.toggleFav(f.dataset.fav);
    f.setAttribute("aria-pressed", on);
    f.textContent = on ? "★" : "☆";
    renderLog();
  });

  // "/" jumps to search, wherever you are
  function focusSearch() {
    $("#hangar").scrollIntoView({ behavior: "smooth" });
    setTimeout(() => $("#q").focus({ preventScroll: true }), 300);
  }
  $("#searchBtn").addEventListener("click", focusSearch);
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && !document.querySelector("dialog[open]")) {
      e.preventDefault();
      focusSearch();
    }
  });

  /* ------------------------------------------------------------ flight plan sheet */
  const dlg = $("#flight");
  let current = null;
  function openFlight(id) {
    const b = A.byId.get(id);
    if (!b) return;
    current = b;
    const era = A.cat.eras.find((e) => e.id === b.era);
    $("#fKicker").textContent = `${A.KIND[b.kind] || b.kind} · ${era ? era.name : ""}`;
    $("#fTitle").textContent = b.title;
    $("#fNote").textContent = b.note || (b.htmlTitle ? `The page calls itself “${b.htmlTitle}”.` : "");
    const specs = [
      ["Base", A.baseLabel(b.base)],
      ["Runtime", b.rt === "wasm" ? "WebAssembly (WASM-GC)" : "JavaScript"],
      ["Payload", A.fmtBytes(b.size)],
      ...(b.linked
        ? [["Made by", b.by], ["Plays on", b.home.replace(/^https:\/\//, "")]]
        : [["File", b.file], ["Blob", b.sha.slice(0, 12)]]),
    ];
    if (b.aka && b.aka.length) specs.push(["Also known as", b.aka.join(", ")]);
    if (b.shaders) specs.splice(2, 0, ["Shaders", "PBR, built in"]);
    $("#fSpecs").innerHTML = specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${A.esc(v)}</dd></div>`).join("");
    const warn = $("#fWarn");
    warn.hidden = !(b.rt === "wasm" && !A.wasmReady());
    warn.textContent = "This WebAssembly build needs WASM-GC and JSPI: Chrome or Edge 137 or newer. Your browser may not run it; the JS builds of the same version will.";
    const fl = $("#fLaunch");
    fl.href = A.launchHref(b);
    fl.textContent = b.linked ? "Play on the official site ↗" : "Launch";
    if (b.linked) { fl.target = "_blank"; fl.rel = "noopener"; } else { fl.removeAttribute("target"); fl.removeAttribute("rel"); }
    // stowing and downloading are for files kept here; a linked build is its maker's to serve
    $("#fStow").hidden = $("#fDl").hidden = !!b.linked;
    const fav = A.favs().has(b.id);
    $("#fFav").setAttribute("aria-pressed", fav);
    $("#fFav").textContent = fav ? "★ Favourite" : "☆ Favourite";
    $("#fStow").textContent = stowed.has(b.id) ? "Unstow" : "Stow offline";
    $("#fSource").innerHTML = b.linked
      ? `Made by <b>${A.esc(b.by)}</b> and played from their site. <a href="${A.esc(b.repo)}" target="_blank" rel="noopener">Source</a> · <a href="${A.esc(b.home)}" target="_blank" rel="noopener">Official page</a>.`
      : b.source
      ? `Imported from <a href="${A.esc(b.source.split(" → ")[0])}" target="_blank" rel="noopener">${A.esc(b.source.replace(/^https:\/\/github\.com\//, "").split("/blob/")[0])}</a>. <a href="${A.repoUrl(b)}" target="_blank" rel="noopener">View in the repository</a>.`
      : `<a href="${A.repoUrl(b)}" target="_blank" rel="noopener">View in the repository</a>.`;
    const c = $("#fPatch");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(260 * dpr);
    AeroPatch.draw(c, b);
    if (!dlg.open) dlg.showModal();
  }
  dlg.addEventListener("close", () => {
    current = null;
    if (location.hash.startsWith("#b/")) history.replaceState(null, "", location.pathname + location.search + "#hangar");
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });   // click the backdrop
  $("#fFav").addEventListener("click", () => {
    if (!current) return;
    const on = A.toggleFav(current.id);
    $("#fFav").setAttribute("aria-pressed", on);
    $("#fFav").textContent = on ? "★ Favourite" : "☆ Favourite";
    renderBuilds();
    renderLog();
  });
  $("#fDl").addEventListener("click", () => current && transfer(current, "download"));
  $("#fStow").addEventListener("click", async () => {
    if (!current) return;
    if (stowed.has(current.id)) {
      await A.unstow(current);
      stowed.delete(current.id);
      A.toast(`Unstowed <b>${A.esc(current.title)}</b>`);
      $("#fStow").textContent = "Stow offline";
      afterStow();
    } else transfer(current, "stow");
  });

  // download or stow with a progress toast
  async function transfer(b, what) {
    const t = A.toast(`<b>${what === "stow" ? "Stowing" : "Downloading"} ${A.esc(b.title)}</b><div class="tbar"><i></i></div><small class="mono">0%</small>`, { ms: 0 });
    try {
      const opts = {
        stow: what === "stow",
        onProgress: ({ got, total, rate }) => {
          const p = total ? got / total : 0;
          t.el.querySelector(".tbar i").style.width = (p * 100).toFixed(1) + "%";
          t.el.querySelector("small").textContent = `${(p * 100).toFixed(0)}% · ${A.fmtBytes(got)} / ${A.fmtBytes(total)}${rate ? " · " + A.fmtBytes(rate) + "/s" : ""}`;
        },
      };
      if (what === "download") await A.downloadBuild(b, opts);
      else await A.fetchBuild(b, opts);
      t.set(`<b>${what === "stow" ? "Stowed" : "Saved"} ${A.esc(b.title)}</b><small>${what === "stow" ? "It launches instantly, even offline." : b.file}</small>`);
      setTimeout(t.close, 3500);
      if (what === "stow") {
        stowed.add(b.id);
        if (current === b) $("#fStow").textContent = "Unstow";
        afterStow();
      }
    } catch (e) {
      t.set(`<b>Couldn't ${what} ${A.esc(b.title)}</b><small>${A.esc(e.message)}</small>`);
      t.el.classList.add("bad");
      setTimeout(t.close, 6000);
    }
  }
  function afterStow() {
    $("#tStowed").textContent = stowed.size;
    renderBuilds();
    renderLog();
  }

  function route() {
    const m = location.hash.match(/^#b\/(.+)$/);
    if (m) openFlight(decodeURIComponent(m[1]));
    else if (dlg.open) dlg.close();
  }
  window.addEventListener("hashchange", route);

  /* ------------------------------------------------------------ optics (shaders) */
  function renderShaders() {
    const list = A.cat.builds.filter((b) => b.shaders || (/^1\.8/.test(b.base) && b.kind === "release" && /official|wasm|shader/i.test(b.title)));
    list.sort((a, b) => (b.shaders ? 1 : 0) - (a.shaders ? 1 : 0) || a.title.localeCompare(b.title));
    $("#shaders").innerHTML = list.map((b) => `
      <article class="shader" data-id="${b.id}">
        <canvas class="mini-patch" aria-hidden="true"></canvas>
        <div><h3><a href="#b/${b.id}">${A.esc(b.title)}</a></h3>
        <p class="small muted mono">${A.esc(A.baseLabel(b.base))} · ${b.rt.toUpperCase()} · ${A.fmtBytes(b.size)}${b.shaders ? " · PBR pack" : " · built-in shaders"}</p></div>
        <div class="shader-act">
          <button class="btn btn-ghost btn-sm" type="button" data-dl="${b.id}">Download</button>
          <a class="btn btn-amber btn-sm" href="play.html?id=${encodeURIComponent(b.id)}">Launch</a>
        </div>
      </article>`).join("") || `<p class="muted">No shader builds yet.</p>`;
    // shader and PBR resource packs brought in by the import (extras/packs)
    const packs = (A.cat.extras || []).filter((x) => x.kind === "shader" || (x.kind === "pack" && /shader|pbr|normal|specular|labpbr/i.test(x.path)));
    if (packs.length) $("#shaders").insertAdjacentHTML("beforeend", `<h3 class="optics-sub">Shader &amp; PBR packs</h3>` + packs.map((x) => `
      <article class="shader shader-pack">
        <div class="crate-ico" aria-hidden="true">▦</div>
        <div><h3>${A.esc(x.path.split("/").pop().replace(/\.zip$/i, ""))}</h3>
        <p class="small muted mono">${x.kind === "shader" ? "shader pack" : "resource pack"} · ${A.fmtBytes(x.size)}${x.credit ? " · by " + A.esc(x.credit) : ""}</p></div>
        <div class="shader-act"><button class="btn btn-ghost btn-sm" type="button" data-xp="${A.esc(x.path)}">Download</button></div>
      </article>`).join(""));
    for (const el of $$("#shaders .shader[data-id]")) AeroPatch.lazy(el.querySelector("canvas"), A.byId.get(el.dataset.id), 48);
    // which GPU this browser draws with, since shaders care
    try {
      const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance" });
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      const name = gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : null;
      $("#gpuName").textContent = name ? `This browser draws with: ${name}` : "This browser has no WebGL 2, so shaders won't run here.";
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {}
  }
  $("#shaders").addEventListener("click", (e) => {
    const b = e.target.closest("[data-dl]");
    if (b) transfer(A.byId.get(b.dataset.dl), "download");
    const p = e.target.closest("[data-xp]");
    if (p) {
      const x = (A.cat.extras || []).find((y) => y.path === p.dataset.xp);
      if (x) A.downloadExtra(x).catch((err) => A.toast(`Couldn't download: ${A.esc(err.message)}`, { kind: "bad" }));
    }
  });

  /* ------------------------------------------------------------ cargo (extras) */
  let cargoKind = "pack";
  function renderCargo() {
    const all = A.cat.extras || [];
    for (const k of ["pack", "skin", "world"]) {
      const n = all.filter((x) => x.kind === k).length;
      const el = document.querySelector(`[data-n="${k}"]`);
      if (el) el.textContent = n ? n : "";
    }
    for (const t of $$("#cargoTabs [role=tab]")) t.setAttribute("aria-selected", t.dataset.k === cargoKind);
    const list = all.filter((x) => x.kind === cargoKind);
    $("#cargoEmpty").hidden = !!list.length;
    const grid = $("#cargoGrid");
    grid.className = "cargo cargo-" + cargoKind;
    grid.innerHTML = list.map((x, i) => {
      const name = x.path.split("/").pop().replace(/\.(zip|png|epk)$/i, "");
      return `<article class="crate" data-i="${i}">
        ${x.kind === "skin" ? `<canvas class="skin" width="96" height="192" aria-hidden="true"></canvas>` : `<div class="crate-ico" aria-hidden="true">${x.kind === "world" ? "◍" : "▦"}</div>`}
        <h3 title="${A.esc(name)}">${A.esc(name)}</h3>
        <p class="small muted mono">${A.fmtBytes(x.size)}${x.credit ? " · by " + A.esc(x.credit) : ""}</p>
        <button class="btn btn-ghost btn-sm" type="button" data-x="${i}">Download</button>
      </article>`;
    }).join("");
    if (cargoKind === "skin") for (const el of $$("#cargoGrid .crate")) drawSkin(el.querySelector("canvas"), list[+el.dataset.i]);
    grid._list = list;
  }
  // a front view of the skin: head, body, arms and legs cut from the texture
  function drawSkin(cv, x) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const ctx = cv.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const s = 6, legacy = img.height === img.width / 2, k = img.width / 64;
      const part = (sx, sy, w, h, dx, dy) => ctx.drawImage(img, sx * k, sy * k, w * k, h * k, dx * s, dy * s, w * s, h * s);
      part(8, 8, 8, 8, 4, 0);       // head
      part(40, 8, 8, 8, 4, 0);      // hat
      part(20, 20, 8, 12, 4, 8);    // body
      part(44, 20, 4, 12, 0, 8);    // right arm
      if (legacy) { ctx.save(); ctx.scale(-1, 1); part(44, 20, 4, 12, -16, 8); ctx.restore(); }
      else part(36, 52, 4, 12, 12, 8);
      part(4, 20, 4, 12, 4, 20);    // right leg
      if (legacy) { ctx.save(); ctx.scale(-1, 1); part(4, 20, 4, 12, -12, 20); ctx.restore(); }
      else part(20, 52, 4, 12, 8, 20);
    };
    img.src = A.extraUrl(x);
  }
  $("#cargoTabs").addEventListener("click", (e) => {
    const t = e.target.closest("[role=tab]");
    if (!t) return;
    cargoKind = t.dataset.k;
    renderCargo();
  });
  $("#cargoGrid").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-x]");
    if (!b) return;
    const x = $("#cargoGrid")._list[+b.dataset.x];
    try { await A.downloadExtra(x); } catch (err) { A.toast(`Couldn't download: ${A.esc(err.message)}`, { kind: "bad" }); }
  });

  /* ------------------------------------------------------------ flight log */
  function row(b, extra = "") {
    return `<li><canvas class="mini-patch" data-id="${b.id}" aria-hidden="true"></canvas><a href="#b/${b.id}">${A.esc(b.title)}</a><span class="small muted mono">${extra}</span><a class="btn btn-amber btn-xs" ${A.launchAttrs(b)}>Launch</a></li>`;
  }
  function renderLog() {
    const log = A.log().filter((e) => A.byId.has(e.id));
    $("#recent").innerHTML = log.slice(0, 8).map((e) => row(A.byId.get(e.id), A.fmtAgo(e.at) + (e.server ? " · " + A.esc(e.server) : ""))).join("") || `<li class="muted small">No flights yet. Launch something!</li>`;
    const favs = [...A.favs()].filter((id) => A.byId.has(id));
    $("#favList").innerHTML = favs.map((id) => row(A.byId.get(id), A.baseLabel(A.byId.get(id).base))).join("") || `<li class="muted small">Tap ☆ on a build to keep it here.</li>`;
    const st = [...stowed].filter((id) => A.byId.has(id));
    $("#stowList").innerHTML = st.map((id) => row(A.byId.get(id), A.fmtBytes(A.byId.get(id).size))).join("") || `<li class="muted small">Nothing stowed. Open a build and choose “Stow offline”.</li>`;
    for (const c of $$(".loglist canvas")) AeroPatch.lazy(c, A.byId.get(c.dataset.id), 32);
    navigator.storage?.estimate?.().then(({ usage, quota }) => {
      $("#storage").textContent = quota ? `Browser storage: ${A.fmtBytes(usage)} used of ${A.fmtBytes(quota)} available.` : "";
    });
    const last = log[0] && A.byId.get(log[0].id);
    const resume = $("#resume");
    resume.hidden = !last;
    if (last) {
      resume.textContent = `Resume: ${last.title}`;
      resume.href = A.launchHref(last);
    }
  }

  /* ------------------------------------------------------------ GB counter */
  // How much is in the repository: an odometer that counts up to the total, and a split
  // of builds / extras / everything else.
  function showMass(cat, buildBytes) {
    const t = cat.totals || { bytes: buildBytes, builds: buildBytes, extras: 0, other: 0, files: cat.builds.length };
    const GB = 1024 ** 3, gb = t.bytes / GB;
    const exact = `${gb.toFixed(2)} GB in ${t.files.toLocaleString()} files`;
    $("#massBar").textContent = `${gb.toFixed(2)} GB`;
    $("#mass").title = `The repository holds ${exact}`;
    const pct = (n) => (t.bytes ? (100 * n) / t.bytes : 0);
    const [b, e, o] = $$("#massSplit i");
    b.style.width = pct(t.builds) + "%";
    e.style.width = pct(t.extras) + "%";
    o.style.width = pct(t.other) + "%";
    // a legend in the bar's colours, leaving out parts too small to show
    $("#massNote").innerHTML = [["builds", t.builds, "var(--amber)"], ["extras", t.extras, "var(--cyan)"], ["other", t.other, "#8a7dff"]]
      .filter(([, n]) => n / GB >= 0.01)
      .map(([k, n, c]) => `<span><b style="background:${c}"></b>${k} ${(n / GB).toFixed(2)}</span>`).join(" · ");
    $("#massPanel").title = exact;
    const out = $("#tMass");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { out.textContent = gb.toFixed(2); return; }
    const t0 = performance.now(), dur = 1800;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - k, 4);
      out.textContent = (gb * ease).toFixed(2);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------ boot */
  A.ready.then(async (cat) => {
    const total = cat.builds.reduce((s, b) => s + b.size, 0);
    $("#tBuilds").textContent = cat.builds.length;
    showMass(cat, total);
    $("#buildRef").textContent = `catalog @ ${cat.ref.slice(0, 7)}`;
    $("#repoLink").href = `https://github.com/${cat.repo}`;
    renderEras();
    renderKinds();
    renderBuilds();
    renderShaders();
    renderCargo();
    renderLog();
    route();
    stowed = await A.stowedSet();
    $("#tStowed").textContent = stowed.size;
    if (stowed.size) { renderBuilds(); renderLog(); }
  }).catch((e) => {
    console.error(e);
    $("#builds").innerHTML = `<p class="empty">Couldn't load the catalog (${A.esc(e.message)}). If you're running this locally, run <code>node tools/build-catalog.mjs --local</code> first.</p>`;
  });
})();
