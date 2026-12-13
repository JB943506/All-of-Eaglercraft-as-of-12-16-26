import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/* Every build is a single .html file directly inside builds/. */
export const BUILDS_DIR = "builds";
export const isBuildPath = (p) => /^builds\/[^/]+\.html?$/i.test(p);

/* Shared by tools/build-catalog.mjs and tools/import/import.mjs: details guessed from a file name. */
export function guess(file) {
  const n = file.replace(/^.*\//, "").replace(/\.html?$/i, "").replace(/[_]+/g, " ");
  const rt = /wasm/i.test(n) ? "wasm" : "js";
  let base = "?";
  let m;
  if ((m = n.match(/\bbeta[ -]?(1\.\d+(?:[._]\d+)?)/i) || n.match(/\bb(1\.\d+(?:[._]\d+)?)/i))) base = "b" + m[1];
  else if ((m = n.match(/\balpha[ -]?v?(1\.\d+(?:\.\d+)?)/i) || n.match(/\ba(1\.\d+(?:\.\d+)?)/i))) base = "a" + m[1];
  else if ((m = n.match(/\bc(0\.\d+)/i) || n.match(/classic[ -]?(0\.\d+)/i))) base = "c" + m[1];
  else if ((m = n.match(/\b(2[5-9])\.(\d+)(?:\.(\d+))?/))) base = m[0];
  else if ((m = n.match(/\b1\.(\d+)(?:\.(\d+))?/))) base = m[0];
  else if (/\brd-?\d{3,}/i.test(n)) base = "rd";
  else if (/\balpha\b/i.test(n)) base = "alpha";
  else if (/\bbeta\b/i.test(n)) base = "beta";
  else if (/indev/i.test(n)) base = "indev";
  else if (/infdev/i.test(n)) base = "infdev";
  const kind = /client/i.test(n) ? "client" : /modpack|forge|modded/i.test(n) ? "modpack" : base === "?" ? "oddity" : "release";
  return { title: n.trim(), kind, base, rt };
}

// Altitude bands: the older the game, the closer to the ground
export const ERAS = [
  { id: "pad", name: "Launch pad", range: "Classic → Beta" },
  { id: "tropo", name: "Troposphere", range: "1.0 → 1.7" },
  { id: "strato", name: "Stratosphere", range: "1.8 → 1.12" },
  { id: "meso", name: "Mesosphere", range: "1.13 → 1.21" },
  { id: "orbit", name: "Orbit", range: "26.x" },
];
export function eraOf(base) {
  if (base === "?") return "strato";   // version unknown: nearly every such client is built on 1.8
  if (/^(c|a|b|rd|indev|infdev|classic|launcher|alpha|beta)/i.test(base)) return "pad";
  const m = base.match(/^(\d+)\.(\d+)/);
  if (!m) return "pad";
  const major = +m[1], minor = +m[2];
  if (major >= 25) return "orbit";
  if (minor <= 7) return "tropo";
  if (minor <= 12) return "strato";
  return "meso";
}


/*
 * Is this HTML a self-contained Eaglercraft build? It must not load any local file: no
 * relative <script src>, and no relative .epk / .wasm / classes.js paths (a web folder that
 * needs its neighbours). Returns { ok, why, title }.
 */
export function inspectHtml(text) {
  const title = ((text.slice(0, 400000).match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "").replace(/\s+/g, " ").trim();
  if (!/<(!doctype|html|head|script)\b/i.test(text.slice(0, 200000))) return { ok: false, why: "not an HTML page", title };
  if (!/eagler|teavm|\$rt_|minecraft/i.test(text)) return { ok: false, why: "doesn't look like Eaglercraft", title };
  const isLocal = (u) => !/^(https?:|data:|blob:|\/\/|javascript:)/i.test(u.trim());
  // analytics and ad tags fail harmlessly when missing; anything else is part of the game
  const optional = (u) => /(^|\/)(ga\d?|gtag|analytics|ads?|adsbygoogle|counter|stats?)[\w.-]*\.js$/i.test(u);
  for (const m of text.matchAll(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    if (isLocal(m[1]) && !optional(m[1])) return { ok: false, why: `needs a local script (${m[1].slice(0, 60)})`, title };
  }
  // where the page's launch options (window.eaglercraftXOpts = {...}) point the game at its
  // assets: assetsURI: "assets.epk" or [{ url: "assets.epk" }], or 1.5.2's
  // minecraftOpts = [.., "assets.epk", ..]. (localesURI is optional: translations.)
  const refs = [
    /\b\w*Opts\s*=\s*\{[^]{0,800}?\bassetsURI\s*:\s*["'`]([^"'`]{1,200})["'`]/g,
    /\b\w*Opts\s*=\s*\{[^]{0,800}?\bassetsURI\s*:\s*\[\s*\{[^}]{0,200}?\burl\s*:\s*["'`]([^"'`]{1,200})["'`]/g,
    /\bminecraftOpts\s*=\s*\[[^\]]{0,300}?["'`]([^"'`]{1,200}\.epk)["'`]/g,
  ];
  // Offline builds of 26.x keep assetsURI: "assets.epk" and answer that fetch from data
  // inside the file, so the check only applies to pages too small to hold the assets
  if (text.length < 6_000_000) for (const re of refs) {
    for (const m of text.slice(0, 2_000_000).matchAll(re)) {
      if (isLocal(m[1])) return { ok: false, why: `needs a local asset file (${m[1].slice(0, 60)})`, title };
    }
    // the options block often sits at the end of the file, after the inlined code
    for (const m of text.slice(-2_000_000).matchAll(re)) {
      if (isLocal(m[1])) return { ok: false, why: `needs a local asset file (${m[1].slice(0, 60)})`, title };
    }
  }
  return { ok: true, why: "", title };
}

/* ------------------------------------------------------------ repository files */
export function gitOut(...args) {
  return execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", maxBuffer: 64 << 20 }).trim();
}
export function repoSlug() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  const url = gitOut("remote", "get-url", "origin");
  const m = url.match(/github\.com[/:]([^/]+\/[^/.]+?)(?:\.git)?$/) || url.match(/\/git\/([^/]+\/[^/]+?)(?:\.git)?$/);
  if (!m) throw new Error("can't tell the GitHub repository from origin " + url + "; set GITHUB_REPOSITORY");
  return m[1];
}

// Every file at a commit: { path, sha, size }. From the GitHub trees API (in Actions, where the
// checkout is blobless so sizes are not on disk) or from `git ls-tree` in a full clone.
export async function listFiles(repo, ref, local) {
  if (local) {
    // mode type sha size\tpath
    return gitOut("-c", "core.quotePath=false", "ls-tree", "-r", "-l", ref).split("\n").filter(Boolean).map((l) => {
      const [info, path] = l.split("\t");
      const [, type, sha, size] = info.split(/\s+/);
      return { path, type, sha, size: +size };
    }).filter((f) => f.type === "blob");
  }
  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${ref}?recursive=1`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "aerospace-launcher-tools" },
  });
  if (!res.ok) throw new Error(`trees API: HTTP ${res.status} ${await res.text()}`);
  const body = await res.json();
  if (body.truncated) console.warn("warning: the tree listing was truncated by the API");
  return body.tree.filter((f) => f.type === "blob").map((f) => ({ path: f.path, sha: f.sha, size: f.size }));
}
