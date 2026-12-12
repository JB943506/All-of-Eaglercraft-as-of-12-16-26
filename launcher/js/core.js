/*
 * Aerospace Launcher core: the catalog, saved state, and getting builds off the ground.
 *
 * The site on GitHub Pages is only this launcher. Builds stay in the repository and are
 * streamed from raw.githubusercontent.com at the exact commit the catalog was made from
 * (data/catalog.json, written by tools/build-catalog.mjs on every deploy), so a link
 * never points at a file that changed. raw.githubusercontent.com allows any origin and
 * reports the length, so downloads show real progress.
 *
 * "Stow" keeps a build in the browser's Cache Storage so it launches instantly and
 * offline. Builds run from a blob: URL made by this page, so they share the launcher's
 * origin: worlds and settings saved by a build stay between launches.
 */
(() => {
  "use strict";
  const CACHE = "aerospace-builds-v1";
  const PREFIX = "aero:";

  /* ------------------------------------------------------------ saved state */
  const store = {
    get(k, d = null) {
      try {
        const v = localStorage.getItem(PREFIX + k);
        return v == null ? d : JSON.parse(v);
      } catch {
        return d;
      }
    },
    set(k, v) {
      try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch {}
    },
  };
  const favs = () => new Set(store.get("favs", []));
  function toggleFav(id) {
    const f = favs();
    f.has(id) ? f.delete(id) : f.add(id);
    store.set("favs", [...f]);
    return f.has(id);
  }
  // flight log: the last 30 launches, newest first
  const log = () => store.get("log", []);
  function logLaunch(id, extra = {}) {
    const l = log().filter((e) => e.id !== id);
    l.unshift({ id, at: Date.now(), ...extra });
    store.set("log", l.slice(0, 30));
  }

  /* ------------------------------------------------------------ format */
  function fmtBytes(n) {
    if (!n && n !== 0) return "";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + " KB";
    if (n < 1024 ** 3) return (n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + " MB";
    return (n / 1024 ** 3).toFixed(2) + " GB";
  }
  const fmtAgo = (t) => {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " d ago";
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const KIND = { release: "Release", client: "Client", modpack: "Modpack", oddity: "Oddity" };
  const baseLabel = (b) => {
    if (!b || b === "?") return "unknown";
    if (/^b\d/.test(b)) return "Beta " + b.slice(1);
    if (/^a\d/.test(b)) return "Alpha " + b.slice(1);
    if (/^c\d/.test(b)) return "Classic " + b.slice(1);
    if (b === "rd") return "Pre-Classic";
    return b[0].toUpperCase() + b.slice(1);
  };

  /* ------------------------------------------------------------ catalog */
  let CAT = null;
  const byId = new Map();
  const ready = fetch("data/catalog.json", { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error("catalog: HTTP " + r.status);
      return r.json();
    })
    .then((c) => {
      CAT = c;
      for (const b of c.builds) byId.set(b.id, b);
      return c;
    });
  // a linked build is played on its maker's site; everything else through play.html
  const launchHref = (b) => (b.linked ? b.url : `play.html?id=${encodeURIComponent(b.id)}`);
  const launchAttrs = (b) => (b.linked ? `href="${esc(b.url)}" target="_blank" rel="noopener"` : `href="play.html?id=${encodeURIComponent(b.id)}"`);
  const rawUrl = (b) => `https://raw.githubusercontent.com/${CAT.repo}/${CAT.ref}/${b.file.split("/").map(encodeURIComponent).join("/")}`;
  const extraUrl = (x) => `https://raw.githubusercontent.com/${CAT.repo}/${CAT.ref}/${x.path.split("/").map(encodeURIComponent).join("/")}`;
  const repoUrl = (b) => `https://github.com/${CAT.repo}/blob/${CAT.ref}/${b.file.split("/").map(encodeURIComponent).join("/")}`;

  /* ------------------------------------------------------------ browser support */
  let _gc;
  function wasmGC() {
    if (_gc !== undefined) return _gc;
    try {
      // (module (type (struct))): the smallest module that uses the GC proposal
      _gc = WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 3, 1, 95, 0]));
    } catch {
      _gc = false;
    }
    return _gc;
  }
  const jspi = () => typeof WebAssembly !== "undefined" && ("Suspending" in WebAssembly || "Suspender" in WebAssembly);
  const wasmReady = () => wasmGC() && jspi();

  /* ------------------------------------------------------------ stowing (offline) */
  const hasCache = () => "caches" in window;
  async function stowed(b) {
    if (!hasCache()) return false;
    try {
      const c = await caches.open(CACHE);
      return !!(await c.match(rawUrl(b)));
    } catch {
      return false;
    }
  }
  async function stowedSet() {
    const out = new Set();
    if (!hasCache()) return out;
    try {
      const keys = await (await caches.open(CACHE)).keys();
      const urls = new Set(keys.map((k) => k.url));
      for (const b of CAT.builds) if (!b.linked && urls.has(rawUrl(b))) out.add(b.id);
    } catch {}
    return out;
  }
  async function unstow(b) {
    if (!hasCache()) return;
    await (await caches.open(CACHE)).delete(rawUrl(b));
  }

  /**
   * Get a build's bytes, from the stow if it's there, else streamed from GitHub.
   * onProgress({ got, total, rate, from }) about 10 times a second.
   * stow: keep a copy in Cache Storage afterwards.
   */
  async function fetchBuild(b, { onProgress, stow = false, signal } = {}) {
    const url = rawUrl(b);
    if (hasCache()) {
      try {
        const hit = await (await caches.open(CACHE)).match(url);
        if (hit) {
          const buf = await hit.arrayBuffer();
          onProgress?.({ got: buf.byteLength, total: buf.byteLength, rate: 0, from: "stow" });
          return { buf, from: "stow" };
        }
      } catch {}
    }
    const res = await fetch(url, { signal, cache: "default" });
    if (!res.ok) throw new Error(`GitHub answered HTTP ${res.status}`);
    const total = +res.headers.get("content-length") || b.size || 0;
    const parts = [];
    let got = 0, last = 0, lastGot = 0, rate = 0;
    const t0 = performance.now();
    if (res.body && res.body.getReader) {
      const rd = res.body.getReader();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        parts.push(value);
        got += value.byteLength;
        const now = performance.now();
        if (now - last > 100) {
          const inst = ((got - lastGot) / (now - last)) * 1000;
          rate = rate ? rate * 0.8 + inst * 0.2 : got / ((now - t0) / 1000 || 1);
          last = now;
          lastGot = got;
          onProgress?.({ got, total, rate, from: "net" });
        }
      }
    } else {
      parts.push(new Uint8Array(await res.arrayBuffer()));
      got = parts[0].byteLength;
    }
    const buf = new Uint8Array(got);
    let o = 0;
    for (const p of parts) { buf.set(p, o); o += p.byteLength; }
    onProgress?.({ got, total: got, rate, from: "net" });
    if (stow && hasCache()) {
      try {
        navigator.storage?.persist?.();
        await (await caches.open(CACHE)).put(url, new Response(buf, { headers: { "content-type": "text/plain", "content-length": String(got) } }));
      } catch (e) {
        console.warn("[aerospace] couldn't stow", b.file, e);
      }
    }
    return { buf: buf.buffer, from: "net" };
  }

  /** Save a build to disk as its .html file. */
  async function downloadBuild(b, opts = {}) {
    const { buf } = await fetchBuild(b, opts);
    saveBlob(new Blob([buf], { type: "text/html" }), b.file);
  }
  function saveBlob(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name.split("/").pop();
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function downloadExtra(x) {
    const res = await fetch(extraUrl(x));
    if (!res.ok) throw new Error("HTTP " + res.status);
    saveBlob(await res.blob(), x.path);
  }

  /* ------------------------------------------------------------ toasts */
  function toast(html, { ms = 3800, kind = "" } = {}) {
    let box = document.getElementById("toasts");
    if (!box) {
      box = document.createElement("div");
      box.id = "toasts";
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      document.body.append(box);
    }
    const t = document.createElement("div");
    t.className = "toast " + kind;
    t.innerHTML = html;
    box.append(t);
    requestAnimationFrame(() => t.classList.add("in"));
    const close = () => { t.classList.remove("in"); setTimeout(() => t.remove(), 300); };
    if (ms) setTimeout(close, ms);
    return { el: t, close, set: (h) => (t.innerHTML = h) };
  }

  window.AERO = {
    ready,
    get cat() { return CAT; },
    byId,
    store, favs, toggleFav, log, logLaunch,
    fmtBytes, fmtAgo, esc, KIND, baseLabel,
    rawUrl, extraUrl, repoUrl, launchHref, launchAttrs,
    wasmGC, jspi, wasmReady,
    stowed, stowedSet, unstow, fetchBuild, downloadBuild, downloadExtra, saveBlob,
    toast,
  };
})();
