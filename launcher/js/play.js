/*
 * Launch pad: fuels one build (streams it from the repository, or takes the stowed copy),
 * then flies it in an iframe from a blob: URL this page makes. A blob: URL belongs to the
 * page that made it, so the game runs on the launcher's origin and its saved worlds and
 * settings stay put between launches.
 *
 * ?id=<build>             the build
 * &join=wss://..&server=  ask the build to connect to a server as it starts: a tiny script
 *                         put in front of the game fills in joinServer (and adds the server
 *                         to its list) in the launch options the page sets. Builds that
 *                         don't read those options just open normally.
 */
(() => {
  "use strict";
  const A = window.AERO;
  const $ = (s) => document.querySelector(s);
  const q = new URLSearchParams(location.search);
  const id = q.get("id") || "";
  const join = q.get("join");
  const server = q.get("server") || join;
  const frame = $("#game");
  const launch = $("#launch");
  let blobUrl = null, ctrl = null, b = null;

  const autoStow = $("#autoStow");
  autoStow.checked = A.store.get("autoStow", false);
  autoStow.onchange = () => A.store.set("autoStow", autoStow.checked);

  /* ------------------------------------------------------------ gauge + stages */
  function gauge(p, label) {
    $("#gFill").style.strokeDashoffset = String(100 - Math.max(0, Math.min(1, p)) * 100);
    $("#gPct").textContent = Math.floor(p * 100) + "%";
    if (label) $("#gLabel").textContent = label;
  }
  function stage(s) {
    const order = ["fuel", "ign", "lift"];
    for (const li of document.querySelectorAll("#stages li")) {
      const i = order.indexOf(li.dataset.s), k = order.indexOf(s);
      li.className = i < k ? "done" : i === k ? "now" : "";
    }
  }
  function fail(title, msg) {
    launch.hidden = false;
    launch.classList.add("error");
    $("#lTitle").textContent = title;
    $("#lMsg").textContent = msg;
    $("#lActions").hidden = false;
    $("#gLabel").textContent = "ABORT";
  }

  /* ------------------------------------------------------------ the join hint */
  function joinScript(addr, name) {
    const J = JSON.stringify({ addr, name }).replace(/</g, "\\u003c");
    return `<script>(function(){var J=${J};function p(o){try{if(o&&typeof o==="object"){if(!o.joinServer)o.joinServer=J.addr;var s=o.servers;if(Array.isArray(s)){if(!s.some(function(x){return x&&x.addr===J.addr}))s.unshift({addr:J.addr,name:J.name,hideAddr:false});}else if(s==null){o.servers=[{addr:J.addr,name:J.name,hideAddr:false}];}}}catch(e){}return o;}["eaglercraftXOpts","eaglercraftOpts"].forEach(function(k){var v;try{Object.defineProperty(window,k,{configurable:true,enumerable:true,get:function(){return v},set:function(n){v=p(n)}});}catch(e){}});})();<\/script>`;
  }
  // put extra markup right after <head> (before the game's own scripts), keeping the doctype
  function inject(buf, html) {
    const bytes = new Uint8Array(buf);
    const head = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 65536)));
    const m = head.match(/<head\b[^>]*>/i) || head.match(/<html\b[^>]*>/i) || head.match(/<!doctype[^>]*>/i);
    const at = m ? m.index + m[0].length : 0;
    return [bytes.subarray(0, at), new TextEncoder().encode(html), bytes.subarray(at)];
  }

  /* ------------------------------------------------------------ launch */
  async function fly() {
    ctrl?.abort();
    ctrl = new AbortController();
    frame.removeAttribute("src");
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
    launch.hidden = false;
    launch.classList.remove("error", "lift");
    $("#lActions").hidden = true;
    $("#lKicker").textContent = join ? `Launch sequence · comms to ${server}` : "Launch sequence";
    $("#lTitle").textContent = b.title;
    $("#lMsg").textContent = "Fuelling from the repository…";
    stage("fuel");
    gauge(0, "FUEL");
    $("#rSize").textContent = A.fmtBytes(b.size);
    const t0 = performance.now();
    let res;
    try {
      res = await A.fetchBuild(b, {
        signal: ctrl.signal,
        stow: autoStow.checked,
        onProgress: ({ got, total, rate, from }) => {
          gauge(total ? got / total : 0, "FUEL");
          $("#rFrom").textContent = from === "stow" ? "stowed copy" : "github";
          if (rate) {
            $("#rRate").textContent = A.fmtBytes(rate) + "/s";
            $("#rEta").textContent = total > got ? Math.ceil((total - got) / rate) + " s" : "0 s";
          }
        },
      });
    } catch (e) {
      if (e.name === "AbortError") return;
      return fail("Fuel line cut", `Couldn't fetch ${b.file} (${e.message}). Check your connection; stowed builds launch offline.`);
    }
    $("#rFrom").textContent = res.from === "stow" ? "stowed copy" : "github";
    if (res.from === "stow") $("#lMsg").textContent = "Fuel on board: launching the stowed copy.";
    else $("#rEta").textContent = ((performance.now() - t0) / 1000).toFixed(1) + " s total";
    gauge(1, "FUEL");
    stage("ign");
    $("#lMsg").textContent = "Ignition…";
    const parts = join ? inject(res.buf, joinScript(join, server)) : [res.buf];
    blobUrl = URL.createObjectURL(new Blob(parts, { type: "text/html" }));
    res = null;
    A.logLaunch(b.id, join ? { server } : {});
    stage("lift");
    gauge(1, "LIFTOFF");
    frame.onload = () => {
      launch.classList.add("lift");
      setTimeout(() => { launch.hidden = true; }, 650);
      frame.focus();
      peek();
    };
    frame.src = blobUrl;
  }

  /* ------------------------------------------------------------ top bar */
  let hideT;
  function peek() {
    document.body.classList.remove("bar-hidden");
    clearTimeout(hideT);
    hideT = setTimeout(() => { if (launch.hidden) document.body.classList.add("bar-hidden"); }, 2500);
  }
  document.addEventListener("pointermove", (e) => { if (e.clientY < 64) peek(); });
  $("#pbar").addEventListener("pointerenter", peek);
  $("#pReload").onclick = () => b && fly();
  $("#lRetry").onclick = () => b && fly();
  $("#pFull").onclick = () => {
    const el = $("#stage");
    if (document.fullscreenElement) document.exitFullscreen();
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
  };

  A.ready.then(() => {
    b = A.byId.get(id);
    if (!b) {
      $("#pTitle").textContent = "Unknown build";
      return fail("Unknown build", "That build isn't in the catalog. It may have been renamed; pick it again from the hangar.");
    }
    if (b.linked) return location.replace(b.url);   // played on its maker's site
    document.title = `${b.title} · Aerospace Launcher`;
    $("#pTitle").textContent = b.title;
    $("#pSub").textContent = `${A.baseLabel(b.base)} · ${b.rt.toUpperCase()} · ${A.fmtBytes(b.size)}`;
    $("#lRepo").href = A.repoUrl(b);
    if (join) {
      const ps = $("#pServer");
      ps.hidden = false;
      ps.textContent = "⟶ " + server;
      ps.title = join;
      navigator.clipboard?.writeText(join).catch(() => {});
    }
    if (b.rt === "wasm" && !A.wasmReady()) {
      const w = $("#lWarn");
      w.hidden = false;
      w.textContent = "Heads up: this WebAssembly build needs WASM-GC and JSPI (Chrome or Edge 137+). Trying anyway…";
    }
    fly();
  }).catch((e) => fail("No catalog", `Couldn't load the catalog (${e.message}).`));
})();
