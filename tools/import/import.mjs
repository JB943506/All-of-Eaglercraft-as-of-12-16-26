#!/usr/bin/env node
/*
 * One-time import of community Eaglercraft archives into this repository.
 * Run by .github/workflows/import-sources.yml (Actions tab → Import community sources).
 *
 * For every source in tools/import/sources.json it scans the file tree and the release
 * assets, and takes:
 *   - builds: single-file .html builds (1 MB to 99 MB) that need no other file, plus the
 *     ones inside .zip downloads. They go in the repository root, like the rest.
 *   - extras: resource packs (extras/packs), skins (extras/skins), worlds (extras/worlds)
 * and skips anything already here (same git blob), near copies (same size within 0.1% and
 * same title or base version) and web folders (an index.html that needs classes.js,
 * assets.epk and so on next to it).
 *
 * Each new build gets an entry in launcher/data/meta.json (title, kind, base version,
 * runtime, source), extras get one in launcher/data/extras.json, and the README gets a
 * table of where every file came from. The work is committed in batches of at most
 * BATCH_MB and pushed to IMPORT_BRANCH as it goes (GitHub refuses pushes over 2 GB).
 *
 * Environment: GITHUB_TOKEN, GITHUB_REPOSITORY, IMPORT_BRANCH, DRY_RUN=1, MAX_TOTAL_GB,
 * BATCH_MB, ONLY (comma-separated owner/repo or org names), GITHUB_STEP_SUMMARY.
 * Needs git and unzip. Works in a blobless, sparse checkout (the builds aren't downloaded).
 */
import { execFileSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { guess, inspectHtml } from "../lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const env = process.env;
const TOKEN = env.GITHUB_TOKEN;
const TARGET = env.GITHUB_REPOSITORY || "MilkdromedaStudios/all-of-eaglercraft";
const DRY = env.DRY_RUN === "1" || env.DRY_RUN === "true";
const BRANCH = env.IMPORT_BRANCH || "import/community-sources";
const MAX_TOTAL = (+env.MAX_TOTAL_GB || 8) * 2 ** 30;
const BATCH = (+env.BATCH_MB || 900) * 2 ** 20;
const ONLY = (env.ONLY || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const MIN_BUILD = 1_000_000, MAX_FILE = 99_000_000, MAX_ZIP = 400 * 2 ** 20;
const WORK = mkdtempSync(join(tmpdir(), "import-"));

const log = (...a) => console.log(...a);
const git = (...args) => execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", maxBuffer: 256 << 20 }).trim();

/* ------------------------------------------------------------ GitHub */
async function api(path, { all = false } = {}) {
  const out = [];
  for (let page = 1; ; page++) {
    const url = `https://api.github.com/${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`;
    let res;
    for (let tries = 0; ; tries++) {
      res = await fetch(url, { headers: { accept: "application/vnd.github+json", "user-agent": "all-of-eaglercraft-import", ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {}) } });
      if (res.status < 500 || tries >= 3) break;
      await new Promise((r) => setTimeout(r, 2000 * (tries + 1)));
    }
    if (!res.ok) throw new Error(`GET ${path}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const body = await res.json();
    if (!all) return body;
    out.push(...body);
    if (body.length < 100) return out;
  }
}
async function download(url, dest) {
  for (let tries = 0; ; tries++) {
    try {
      const res = await fetch(url, { redirect: "follow", headers: { "user-agent": "all-of-eaglercraft-import" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
      return statSync(dest).size;
    } catch (e) {
      if (tries >= 3) throw new Error(`download ${url}: ${e.message}`);
      await new Promise((r) => setTimeout(r, 3000 * (tries + 1)));
    }
  }
}
const rawUrl = (repo, ref, path, media = false) =>
  `https://${media ? "media.githubusercontent.com/media" : "raw.githubusercontent.com"}/${repo}/${ref}/${path.split("/").map(encodeURIComponent).join("/")}`;

/* ------------------------------------------------------------ state */
const metaPath = join(ROOT, "launcher/data/meta.json");
const extrasPath = join(ROOT, "launcher/data/extras.json");
const META = JSON.parse(readFileSync(metaPath, "utf8"));
const EXTRAS = existsSync(extrasPath) ? JSON.parse(readFileSync(extrasPath, "utf8")) : { _about: "Where each file in extras/ came from. Written by tools/import/import.mjs.", files: {} };

const known = new Set();        // git blob ids already in the repository (or taken this run)
const names = new Set();        // lower-case paths in use
const sizes = [];               // { size, title, base } of every build, for near-copy checks
const taken = [];               // what this run imported, for the README and the summary
const skipped = [];             // { source, path, why }
let pendingBytes = 0, totalBytes = 0, batchNo = 0;

async function loadTarget() {
  const head = git("rev-parse", "HEAD");
  const tree = TOKEN ? (await api(`repos/${TARGET}/git/trees/${head}?recursive=1`)).tree : git("-c", "core.quotePath=false", "ls-tree", "-r", "-l", head).split("\n").map((l) => {
    const [info, path] = l.split("\t");
    const [, type, sha, size] = info.split(/\s+/);
    return { path, type, sha, size: +size };
  });
  for (const f of tree) {
    if (f.type !== "blob") continue;
    known.add(f.sha);
    names.add(f.path.toLowerCase());
    if (!f.path.includes("/") && /\.html?$/i.test(f.path)) {
      const m = Object.assign(guess(f.path), META.builds[f.path] || {});
      sizes.push({ size: f.size, title: norm(m.title), base: m.base });
    }
  }
  log(`target ${TARGET}@${head.slice(0, 7)}: ${tree.length} files, ${sizes.length} builds`);
}
const norm = (t) => (t || "").toLowerCase().replace(/[^a-z0-9.]+/g, " ").trim();

/* ------------------------------------------------------------ naming */
function cleanName(s) {
  return s
    .replace(/§./g, "")
    .replace(/[_+]+/g, " ")
    .replace(/%20/g, " ")
    .replace(/\s*\(\d+\)\s*$/, "")
    .replace(/\b(offline[ -]?downloads?|offline|download|signed|minif(y|ied)|prod)\b/gi, " ")
    .replace(/-wasm\b/gi, " WASM")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
}
const GENERIC = /^(index|test|game|play|main|version|eagler|eaglercraft|home|client|build|new|latest|\d)$/i;
function buildName(srcPath, title) {
  let n = cleanName(basename(srcPath).replace(/\.html?$/i, ""));
  if (!n || GENERIC.test(n)) {
    const t = cleanName(title || "");
    const dir = cleanName(basename(dirname(srcPath)));
    const usefulTitle = t && !/^(eaglercraft|eagler|home|minecraft|untitled|document)$|google drive|my drive/i.test(t);
    n = usefulTitle ? t : dir && dir !== "." && !GENERIC.test(dir) ? dir
      : basename(srcPath).replace(/\.html?$/i, "").replace(/[_+]+/g, " ").trim() || "Imported build";
  }
  // a bare version ("1.12.2", "b1.7.3", "26.3 WASM") reads better with the game's name
  if (/^(\d+\.\d+|[abc]\d|rd|beta|alpha|classic|indev|infdev)/i.test(n)) n = "Eaglercraft " + n;
  return n;
}
function freePath(dir, name, ext, owner) {
  const at = (n) => (dir ? `${dir}/` : "") + n + ext;
  let p = at(name);
  if (!names.has(p.toLowerCase())) return p;
  p = at(`${name} (${owner})`);
  for (let i = 2; names.has(p.toLowerCase()); i++) p = at(`${name} (${owner} ${i})`);
  return p;
}

/* ------------------------------------------------------------ candidates */
function classify(path, size) {
  const ext = extname(path).toLowerCase();
  const p = path.toLowerCase();
  if (/(^|\/)(node_modules|\.github|\.git)\//.test(p)) return null;
  if ((ext === ".html" || ext === ".htm") && size >= MIN_BUILD && size <= MAX_FILE) return "build";
  if (ext === ".zip" && /(^|\/)(resource|texture)?[ _-]?packs?\//.test(p) && size <= MAX_FILE) return "pack";
  if ((ext === ".zip" || ext === ".epk") && /(^|\/)worlds?\//.test(p) && size <= MAX_FILE) return "world";
  if (ext === ".png" && /(^|\/)skins?\//.test(p) && size <= 64 * 1024) return "skin";
  if (ext === ".zip" && size <= MAX_ZIP) return "zip";
  return null;
}

function pngIsSkin(file) {
  const b = readFileSync(file);
  if (b.length < 24 || b.toString("latin1", 1, 4) !== "PNG") return false;
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  return (w === 64 && (h === 64 || h === 32)) || (w === 128 && (h === 128 || h === 64));
}
const blobSha = (file) => execFileSync("git", ["hash-object", file], { encoding: "utf8" }).trim();

/* ------------------------------------------------------------ taking files */
async function takeBuild(file, src, extra = {}) {
  const size = statSync(file).size;
  if (size < MIN_BUILD || size > MAX_FILE) return skip(src, `size ${size}`);
  const sha = src.sha || blobSha(file);
  if (known.has(sha)) return skip(src, "already in the repository");
  const text = readFileSync(file, "latin1");
  const r = inspectHtml(text);
  if (!r.ok) return skip(src, r.why);
  let name = buildName(src.path, r.title);
  if (extra.shaders && !/shader|pbr/i.test(name)) name += " Shaders";
  // details from the file name, falling back to the page's <title>
  const gn = guess(name), gt = guess(r.title || "");
  const g = { kind: gn.kind === "oddity" ? gt.kind : gn.kind, base: gn.base !== "?" ? gn.base : gt.base, rt: gn.rt === "wasm" || gt.rt === "wasm" ? "wasm" : "js" };
  const near = sizes.find((s) => Math.abs(s.size - size) / size < 0.001 && (s.title === norm(r.title) || s.title === norm(name) || (g.base !== "?" && s.base === g.base)));
  if (near) return skip(src, `near copy of a build already here (${near.title})`);
  if (totalBytes + size > MAX_TOTAL) return skip(src, "over the MAX_TOTAL_GB budget for this run");
  const dest = freePath("", name, ".html", src.repo.split("/")[0]);
  known.add(sha);
  names.add(dest.toLowerCase());
  sizes.push({ size, title: norm(r.title || name), base: g.base });
  META.builds[dest] = {
    title: name,
    kind: extra.shaders ? "release" : g.kind,
    base: g.base,
    rt: g.rt,
    ...(extra.shaders ? { shaders: true } : {}),
    ...(r.title && norm(r.title) !== norm(name) ? { htmlTitle: r.title } : {}),
    source: src.url,
  };
  await place(file, dest, size, { kind: "build", src, title: name, base: g.base });
}

async function takeExtra(file, src, kind) {
  const size = statSync(file).size;
  const sha = src.sha || blobSha(file);
  if (known.has(sha)) return skip(src, "already in the repository");
  if (kind === "skin" && !pngIsSkin(file)) return skip(src, "not a skin-sized PNG");
  if (totalBytes + size > MAX_TOTAL) return skip(src, "over the MAX_TOTAL_GB budget for this run");
  const ext = extname(src.path).toLowerCase();
  const dir = `extras/${kind}s`;
  const dest = freePath(dir, cleanName(basename(src.path, extname(src.path))) || kind, ext, src.repo.split("/")[0]);
  known.add(sha);
  names.add(dest.toLowerCase());
  EXTRAS.files[dest] = { kind, source: src.url, ...(src.credit ? { credit: src.credit } : {}) };
  await place(file, dest, size, { kind, src, title: basename(dest) });
}

function skip(src, why) {
  skipped.push({ source: src.repo, path: src.path, why });
}

async function place(file, dest, size, info) {
  taken.push({ dest, size, ...info });
  totalBytes += size;
  log(`  + ${dest} (${(size / 2 ** 20).toFixed(1)} MB) ← ${info.src.repo}/${info.src.path}`);
  if (DRY) return rmSync(file, { force: true });
  mkdirSync(dirname(join(ROOT, dest)), { recursive: true });
  renameSync(file, join(ROOT, dest));
  git("add", "--sparse", "--", dest);
  pendingBytes += size;
  if (pendingBytes >= BATCH) commitBatch();
}

function commitBatch(final = false) {
  if (DRY) return;
  if (final) {
    writeFileSync(metaPath, JSON.stringify(META, null, 1) + "\n");
    writeFileSync(extrasPath, JSON.stringify(EXTRAS, null, 1) + "\n");
    writeReadme();
    writeFileSync(join(ROOT, "tools/import/imported.json"), JSON.stringify({ at: new Date().toISOString(), run: env.GITHUB_RUN_ID || null, builds: taken.filter((t) => t.kind === "build").length, extras: taken.filter((t) => t.kind !== "build").length, bytes: totalBytes }, null, 1) + "\n");
    git("add", "--sparse", "--", "launcher/data/meta.json", "launcher/data/extras.json", "README.md", "tools/import/imported.json");
  }
  if (!git("diff", "--cached", "--name-only")) return;
  batchNo++;
  const msg = final ? `Import community sources: details, credits and README` : `Import community sources, part ${batchNo}`;
  git("commit", "-q", "-m", msg);
  for (let tries = 0; ; tries++) {
    try {
      execFileSync("git", ["-C", ROOT, "push", "-q", "origin", `HEAD:refs/heads/${BRANCH}`], { stdio: "inherit" });
      break;
    } catch (e) {
      if (tries >= 3) throw e;
      execFileSync("sleep", [String(5 * 2 ** tries)]);
    }
  }
  log(`pushed batch ${batchNo} (${(pendingBytes / 2 ** 20).toFixed(0)} MB) to ${BRANCH}`);
  pendingBytes = 0;
  // drop the pushed builds from the working tree (they're outside the sparse checkout)
  try { git("sparse-checkout", "reapply"); } catch {}
}

/* ------------------------------------------------------------ zips */
async function takeZip(file, src, opts) {
  let list;
  try {
    list = execFileSync("unzip", ["-Z1", file], { encoding: "utf8", maxBuffer: 64 << 20 }).split("\n").filter(Boolean);
  } catch {
    return skip(src, "not a readable zip");
  }
  const html = list.filter((e) => /\.html?$/i.test(e) && !e.startsWith("__MACOSX/"));
  if (!html.length) return skip(src, "zip without an HTML build");
  const dir = mkdtempSync(join(WORK, "zip-"));
  for (const entry of html) {
    try {
      execFileSync("unzip", ["-qq", "-o", "-j", file, entry, "-d", dir]);
    } catch {
      continue;
    }
    const out = join(dir, basename(entry));
    if (!existsSync(out)) continue;
    // name it after the zip when the page inside is generic (index.html, offline.html, ...)
    const inner = GENERIC.test(cleanName(basename(entry).replace(/\.html?$/i, ""))) ? basename(src.path).replace(/\.zip$/i, ".html") : basename(entry);
    await takeBuild(out, { ...src, sha: null, path: dirname(src.path) === "." ? inner : `${dirname(src.path)}/${inner}`, url: `${src.url} → ${entry}` }, opts);
    rmSync(out, { force: true });
  }
  rmSync(dir, { recursive: true, force: true });
}

/* ------------------------------------------------------------ sources */
async function scanRepo(repo, opts = {}) {
  let info;
  try {
    info = await api(`repos/${repo}`);
  } catch (e) {
    return log(`! ${repo}: ${e.message}`);
  }
  if (info.full_name.toLowerCase() === TARGET.toLowerCase()) return log(`= ${repo}: this repository (the target)`);
  const branch = info.default_branch;
  const commit = (await api(`repos/${repo}/commits/${encodeURIComponent(branch)}`)).sha;
  const tree = await api(`repos/${repo}/git/trees/${commit}?recursive=1`);
  const credits = await packCredits(repo, commit, tree.tree);
  const items = [];
  for (const f of tree.tree) {
    if (f.type !== "blob") continue;
    const kind = classify(f.path, f.size);
    if (kind) items.push({ kind, path: f.path, size: f.size, sha: f.sha, url: `https://github.com/${repo}/blob/${commit}/${f.path.split("/").map(encodeURIComponent).join("/")}`, dl: [rawUrl(repo, commit, f.path), rawUrl(repo, commit, f.path, true)] });
  }
  let releases = [];
  try {
    releases = await api(`repos/${repo}/releases`);
  } catch {}
  for (const rel of releases) {
    for (const a of rel.assets || []) {
      const kind = classify(a.name, a.size);
      if (kind === "build" || kind === "zip") items.push({ kind, path: `releases/${rel.tag_name}/${a.name}`, size: a.size, sha: null, url: a.browser_download_url, dl: [a.browser_download_url] });
    }
  }
  log(`* ${repo}@${commit.slice(0, 7)}: ${items.length} candidates${tree.truncated ? " (tree truncated by the API)" : ""}`);
  for (const it of items) {
    const src = { repo, path: it.path, sha: it.sha, url: it.url, credit: credits[basename(it.path)] };
    if (it.sha && known.has(it.sha)) { skip(src, "already in the repository"); continue; }
    if (totalBytes >= MAX_TOTAL) { skip(src, "over the MAX_TOTAL_GB budget for this run"); continue; }
    const tmp = join(WORK, "dl" + extname(it.path).toLowerCase());
    try {
      await download(it.dl[0], tmp);
      // Git LFS: the raw URL serves a pointer file; the media URL serves the file
      if (statSync(tmp).size < 1024 && it.dl[1] && /^version https:\/\/git-lfs/.test(readFileSync(tmp, "utf8"))) await download(it.dl[1], tmp);
    } catch (e) {
      skip(src, e.message);
      continue;
    }
    try {
      if (it.kind === "build") await takeBuild(tmp, src, opts);
      else if (it.kind === "zip") await takeZip(tmp, src, opts);
      else await takeExtra(tmp, src, it.kind);
    } catch (e) {
      skip(src, "error: " + e.message);
    }
    rmSync(tmp, { force: true });
  }
}

// x8rr/Eaglercraft-Extras names each pack's authors in assets/json/packs.json
async function packCredits(repo, commit, tree) {
  const out = {};
  const f = tree.find((t) => /(^|\/)packs\.json$/i.test(t.path));
  if (!f) return out;
  try {
    const res = await fetch(rawUrl(repo, commit, f.path));
    const j = await res.json();
    const walk = (v) => {
      if (Array.isArray(v)) return v.forEach(walk);
      if (v && typeof v === "object") {
        const file = v.file || v.download || v.url || v.path || v.link;
        const by = v.author || v.authors || v.creator || v.by;
        if (typeof file === "string" && by) out[decodeURIComponent(basename(file))] = Array.isArray(by) ? by.join(", ") : String(by);
        Object.values(v).forEach(walk);
      }
    };
    walk(j);
  } catch {}
  return out;
}

/* ------------------------------------------------------------ README */
function writeReadme() {
  const p = join(ROOT, "README.md");
  let md = readFileSync(p, "utf8");
  const A = "<!-- imports:start -->", B = "<!-- imports:end -->";
  const builds = taken.filter((t) => t.kind === "build");
  const extras = taken.filter((t) => t.kind !== "build");
  const bySrc = new Map();
  for (const t of builds) (bySrc.get(t.src.repo) || bySrc.set(t.src.repo, []).get(t.src.repo)).push(t);
  let s = `${A}\n## Imported from community archives\n\n`;
  s += `Added by the one-time import workflow (\`.github/workflows/import-sources.yml\`) on ${new Date().toISOString().slice(0, 10)}: ${builds.length} builds and ${extras.length} extras. The same rules apply: every build is a single self-contained file, and none is an exact or near copy of one already here. Resource packs, skins and worlds are in \`extras/\`; \`launcher/data/extras.json\` lists where each came from.\n`;
  for (const [repo, list] of bySrc) {
    s += `\n### From [${repo}](https://github.com/${repo})\n\n| File | Base | Source |\n| --- | --- | --- |\n`;
    for (const t of list.sort((a, b) => a.dest.localeCompare(b.dest))) s += `| \`${t.dest}\` | ${t.base === "?" ? "" : t.base} | [${t.src.path.replace(/\|/g, "\\|")}](${t.src.url.split(" → ")[0]}) |\n`;
  }
  s += B;
  md = md.includes(A) ? md.replace(new RegExp(`${A}[\\s\\S]*?${B}`), s) : md.trimEnd() + "\n\n" + s + "\n";
  writeFileSync(p, md);
}

/* ------------------------------------------------------------ summary */
function summary(repos) {
  const mb = (n) => (n / 2 ** 20).toFixed(1);
  let s = `## Community import ${DRY ? "(dry run: nothing committed)" : ""}\n\n`;
  s += `Scanned ${repos.length} repositories. Took **${taken.filter((t) => t.kind === "build").length} builds** and **${taken.filter((t) => t.kind !== "build").length} extras**, ${mb(totalBytes)} MB in all.\n\n`;
  s += `| Took | MB | From |\n| --- | --- | --- |\n` + taken.map((t) => `| \`${t.dest}\` | ${mb(t.size)} | ${t.src.repo}/${t.src.path} |`).join("\n") + "\n\n";
  const reasons = {};
  for (const k of skipped) reasons[k.why.replace(/\(.*\)/, "").trim()] = (reasons[k.why.replace(/\(.*\)/, "").trim()] || 0) + 1;
  s += `### Skipped ${skipped.length}\n\n` + Object.entries(reasons).sort((a, b) => b[1] - a[1]).map(([w, n]) => `- ${n} × ${w}`).join("\n") + "\n\n";
  s += `<details><summary>Every skipped file</summary>\n\n| Source | File | Why |\n| --- | --- | --- |\n` + skipped.map((k) => `| ${k.source} | ${k.path.replace(/\|/g, "\\|")} | ${k.why.replace(/\|/g, "\\|")} |`).join("\n") + "\n\n</details>\n";
  writeFileSync(join(WORK, "..", "import-summary.md"), s);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, s);
  log(`\ntook ${taken.length} files (${mb(totalBytes)} MB), skipped ${skipped.length}`);
}

/* ------------------------------------------------------------ main */
async function main() {
  const cfg = JSON.parse(readFileSync(join(ROOT, "tools/import/sources.json"), "utf8"));
  await loadTarget();
  // every repo once, in order; the first mention of a repo decides its options
  const repos = [];
  const seen = new Set();
  const add = (repo, opts) => {
    if (seen.has(repo.toLowerCase())) return;
    seen.add(repo.toLowerCase());
    repos.push([repo, opts]);
  };
  for (const s of cfg.sources) {
    if (s.role === "target") continue;
    const want = !ONLY.length || ONLY.includes((s.repo || s.org).toLowerCase());
    if (!want) continue;
    if (s.repo) add(s.repo, { shaders: !!s.shaders });
    else if (s.org) {
      try {
        const list = await api(`orgs/${s.org}/repos?type=public&sort=full_name`, { all: true });
        log(`org ${s.org}: ${list.length} repositories`);
        for (const r of list) if (!r.fork || r.size > 0) add(r.full_name, { shaders: /shader|pbr/i.test(r.name) });
      } catch (e) {
        log(`! org ${s.org}: ${e.message}`);
      }
    }
  }
  for (const [repo, opts] of repos) {
    try {
      await scanRepo(repo, opts);
    } catch (e) {
      log(`! ${repo}: ${e.message}`);
      skipped.push({ source: repo, path: "(whole repository)", why: e.message });
    }
  }
  if (!DRY && taken.length) commitBatch(true);
  summary(repos);
  rmSync(WORK, { recursive: true, force: true });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
