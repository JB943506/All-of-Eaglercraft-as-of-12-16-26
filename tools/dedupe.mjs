#!/usr/bin/env node
/*
 * Duplicate detector: finds builds and extras that are copies of each other and removes
 * the extra copies, keeping one.
 *
 * Removed automatically:
 *   - exact copies: two files with the same git blob, so byte for byte the same;
 *   - whitespace copies: builds that are the same once spaces, tabs and line endings are
 *     dropped (one was saved with CRLF line endings, re-indented, and so on).
 *
 * Reported only, never removed: look-alikes, builds that share 95% or more of their content
 * (content-defined chunks). Rebrands, JS and WASM builds of the same client, and modded
 * builds all look like this while being different builds. They are listed for a person to
 * decide.
 *
 * Which copy stays: one already in the repository before an import, then one with
 * hand-written details in launcher/data/meta.json, then the longer (more descriptive) name.
 * The removed name is kept as an "aka" of the kept build, so a search still finds it.
 * Every removal is logged in tools/dedupe/report.json.
 *
 *   node tools/dedupe.mjs            find and remove (stages the change with git rm)
 *   node tools/dedupe.mjs --dry-run  only report
 *
 * Works in a full clone, and in the blobless sparse checkout used in Actions: file lists
 * and sizes come from the GitHub API there, and only the builds that could be copies of
 * each other (same base version, sizes within 3%) are fetched.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, guess, listFiles, repoSlug, gitOut } from "./lib.mjs";

const DRY = process.argv.includes("--dry-run") || /^(1|true)$/i.test(process.env.DRY_RUN || "");
const local = process.argv.includes("--local") || !process.env.GITHUB_TOKEN;
const LOOKALIKE = 0.95;
const SIZE_SPREAD = 0.03;

const metaPath = join(ROOT, "launcher/data/meta.json");
const extrasPath = join(ROOT, "launcher/data/extras.json");
const reportPath = join(ROOT, "tools/dedupe/report.json");
const readmePath = join(ROOT, "README.md");
const META = JSON.parse(readFileSync(metaPath, "utf8"));
const EXTRAS = existsSync(extrasPath) ? JSON.parse(readFileSync(extrasPath, "utf8")) : null;
const REPORT = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : { removed: [], lookalikes: [] };

const isBuild = (p) => !p.includes("/") && /\.html?$/i.test(p);
const isExtra = (p) => p.startsWith("extras/") && !/(^|\/)(README[^/]*|\.[^/]*)$/i.test(p);
const info = (p) => Object.assign(guess(p), META.builds[p] || {});

/* ------------------------------------------------------------ reading content */
function blob(f) {
  const onDisk = join(ROOT, f.path);
  try { if (existsSync(onDisk)) return readFileSync(onDisk); } catch {}
  // blobless checkout: git fetches the one blob on demand
  return execFileSync("git", ["-C", ROOT, "cat-file", "blob", f.sha], { maxBuffer: 512 << 20 });
}

// gear table for content-defined chunking
const GEAR = new Uint32Array(256);
for (let i = 0, x = 2463534242; i < 256; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; GEAR[i] = x >>> 0; }

// One pass: a hash of the content without whitespace, and its set of ~8 KB chunks.
function fingerprint(buf) {
  const h = createHash("sha256");
  const chunks = new Set();
  const MASK = (1 << 13) - 1;
  let g = 0, start = 0, f = 2166136261, run = 0;
  const keep = Buffer.allocUnsafe(1 << 16);
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i];
    if (b !== 32 && b !== 9 && b !== 10 && b !== 13) {
      keep[run++] = b;
      if (run === keep.length) { h.update(keep); run = 0; }
    }
    g = ((g << 1) + GEAR[b]) >>> 0;
    f = Math.imul(f ^ b, 16777619);
    if ((i - start >= 2048 && (g & MASK) === 0) || i - start >= 65536) {
      chunks.add(((f >>> 0) ^ Math.imul(i - start, 2654435761)) >>> 0);
      f = 2166136261;
      start = i + 1;
    }
  }
  if (run) h.update(keep.subarray(0, run));
  chunks.add(f >>> 0);
  return { norm: h.digest("hex"), chunks };
}

function similarity(a, b) {
  let inter = 0;
  const [small, big] = a.size < b.size ? [a, b] : [b, a];
  for (const x of small) if (big.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/* ------------------------------------------------------------ which copy stays */
function rank(p) {
  const m = META.builds[p];
  const ex = EXTRAS && EXTRAS.files && EXTRAS.files[p];
  return [
    m ? (m.source ? 1 : 2) : ex ? 1 : 0, // here before any import > imported > unknown
    m ? 1 : 0,                           // hand-written details
    p.length,                            // the more descriptive name
  ];
}
function pickKeeper(paths) {
  return [...paths].sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return rb[i] - ra[i];
    return a.localeCompare(b);
  })[0];
}

/* ------------------------------------------------------------ main */
async function main() {
  const repo = repoSlug();
  const ref = process.env.GITHUB_SHA || gitOut("rev-parse", "HEAD");
  const files = (await listFiles(repo, ref, local)).filter((f) => isBuild(f.path) || isExtra(f.path));
  const removals = new Map(); // path → { keptAs, reason }

  // 1. exact copies: same blob
  const bySha = new Map();
  for (const f of files) (bySha.get(f.sha) || bySha.set(f.sha, []).get(f.sha)).push(f);
  for (const group of bySha.values()) {
    if (group.length < 2) continue;
    // a build and an extra with the same bytes are left alone: they are different kinds of file
    for (const kind of [isBuild, isExtra]) {
      const paths = group.map((f) => f.path).filter(kind);
      if (paths.length < 2) continue;
      const keep = pickKeeper(paths);
      for (const p of paths) if (p !== keep) removals.set(p, { keptAs: keep, reason: "exact copy (same bytes)" });
    }
  }

  // 2. builds that could be copies: same base version, sizes within 3%
  const builds = files.filter((f) => isBuild(f.path) && !removals.has(f.path));
  for (const b of builds) b.base = info(b.path).base;
  builds.sort((a, b) => a.size - b.size);
  const pairs = [];
  for (let i = 0; i < builds.length; i++) {
    for (let j = i + 1; j < builds.length && builds[j].size <= builds[i].size * (1 + SIZE_SPREAD); j++) {
      if (builds[i].base === builds[j].base && builds[i].sha !== builds[j].sha) pairs.push([builds[i], builds[j]]);
    }
  }
  const need = new Map();
  for (const [a, b] of pairs) { need.set(a.path, a); need.set(b.path, b); }
  console.log(`${files.length} files; ${removals.size} exact copies; checking ${pairs.length} look-alike pairs across ${need.size} builds`);
  const fp = new Map();
  let n = 0;
  for (const f of need.values()) {
    fp.set(f.path, fingerprint(blob(f)));
    if (++n % 10 === 0) console.log(`  fingerprinted ${n}/${need.size}`);
  }

  // whitespace copies: union the pairs whose content matches without whitespace
  const lookalikes = [];
  const wsGroups = new Map();
  for (const [a, b] of pairs) {
    const A = fp.get(a.path), B = fp.get(b.path);
    if (A.norm === B.norm) {
      const key = A.norm;
      (wsGroups.get(key) || wsGroups.set(key, new Set()).get(key)).add(a.path).add(b.path);
      continue;
    }
    const s = similarity(A.chunks, B.chunks);
    if (s >= LOOKALIKE) lookalikes.push({ a: a.path, b: b.path, similarity: +s.toFixed(4) });
  }
  for (const set of wsGroups.values()) {
    const keep = pickKeeper(set);
    for (const p of set) if (p !== keep && !removals.has(p)) removals.set(p, { keptAs: keep, reason: "same build apart from whitespace and line endings" });
  }
  // a kept file might itself be removed in favour of another: follow to the final keeper
  for (const r of removals.values()) while (removals.has(r.keptAs)) r.keptAs = removals.get(r.keptAs).keptAs;

  /* -------------------------------------------------------- report */
  const sizeOf = new Map(files.map((f) => [f.path, f.size]));
  const freed = [...removals.keys()].reduce((s, p) => s + (sizeOf.get(p) || 0), 0);
  let md = `## Duplicate check\n\n`;
  md += removals.size
    ? `${DRY ? "Would remove" : "Removed"} **${removals.size}** duplicate${removals.size === 1 ? "" : "s"} (${(freed / 2 ** 20).toFixed(1)} MB):\n\n| Removed | Kept | Why |\n| --- | --- | --- |\n` +
      [...removals].map(([p, r]) => `| \`${p}\` | \`${r.keptAs}\` | ${r.reason} |`).join("\n") + "\n"
    : `No duplicates found.\n`;
  if (lookalikes.length) {
    md += `\n**Look-alikes** (kept; similar enough to be worth a look, but these are often rebrands, JS/WASM pairs or modded builds):\n\n| Build | Build | Shared content |\n| --- | --- | --- |\n` +
      lookalikes.sort((x, y) => y.similarity - x.similarity).map((l) => `| \`${l.a}\` | \`${l.b}\` | ${(l.similarity * 100).toFixed(1)}% |`).join("\n") + "\n";
  }
  console.log("\n" + md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  if (DRY || !removals.size) {
    if (!DRY && lookalikes.length) saveReport(lookalikes, []);
    return;
  }

  /* -------------------------------------------------------- remove */
  const removedPaths = [...removals.keys()];
  for (let i = 0; i < removedPaths.length; i += 100) {
    execFileSync("git", ["-C", ROOT, "rm", "-q", "--sparse", "--ignore-unmatch", "--", ...removedPaths.slice(i, i + 100)]);
  }
  // details: the kept build remembers the removed names
  for (const [p, r] of removals) {
    const gone = META.builds[p];
    if (gone) {
      if (isBuild(r.keptAs)) {
        const kept = (META.builds[r.keptAs] ||= { ...guess(r.keptAs) });
        const aka = new Set([...(kept.aka || []), gone.title || p.replace(/\.html?$/i, "")]);
        aka.delete(kept.title);
        if (aka.size) kept.aka = [...aka];
      }
      delete META.builds[p];
    }
    if (EXTRAS && EXTRAS.files && EXTRAS.files[p]) delete EXTRAS.files[p];
  }
  writeFileSync(metaPath, JSON.stringify(META, null, 1) + "\n");
  if (EXTRAS) writeFileSync(extrasPath, JSON.stringify(EXTRAS, null, 1) + "\n");
  // README: drop table rows for files that are gone
  if (existsSync(readmePath)) {
    const gone = new Set(removedPaths);
    const lines = readFileSync(readmePath, "utf8").split("\n");
    const kept = lines.filter((l) => { const m = l.match(/^\|\s*`([^`]+)`\s*\|/); return !(m && gone.has(m[1])); });
    if (kept.length !== lines.length) writeFileSync(readmePath, kept.join("\n"));
  }
  saveReport(lookalikes, [...removals].map(([p, r]) => ({ file: p, keptAs: r.keptAs, reason: r.reason, size: sizeOf.get(p) || 0, date: new Date().toISOString().slice(0, 10) })));
  execFileSync("git", ["-C", ROOT, "add", "--sparse", "--", "launcher/data/meta.json", "tools/dedupe/report.json", "README.md", ...(EXTRAS ? ["launcher/data/extras.json"] : [])]);
  console.log(`staged: ${removals.size} removals`);
}

function saveReport(lookalikes, removed) {
  mkdirSync(join(ROOT, "tools/dedupe"), { recursive: true });
  REPORT._about = "Written by tools/dedupe.mjs: duplicates it removed, and look-alikes it found and left for a person to judge.";
  REPORT.removed = [...(REPORT.removed || []), ...removed];
  REPORT.lookalikes = lookalikes;
  writeFileSync(reportPath, JSON.stringify(REPORT, null, 1) + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
