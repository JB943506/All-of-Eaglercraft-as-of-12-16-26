#!/usr/bin/env node
/*
 * Builds launcher/data/catalog.json: every playable build in builds/ plus the
 * extras (resource packs, skins, worlds), with the details the launcher shows.
 *
 * The site on GitHub Pages holds only the launcher (the builds are far over the 1 GB Pages
 * limit). The launcher streams each build from raw.githubusercontent.com at the commit this
 * catalog was made from, so links never break while files move.
 *
 * File list, sizes and blob ids come from one of:
 *   - the GitHub API (default in Actions: GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_TOKEN), which
 *     works from a checkout that doesn't hold the 7+ GB of builds, or
 *   - `git ls-tree` in a full local clone: node tools/build-catalog.mjs --local
 *
 * Details per build come from launcher/data/meta.json (hand-written, and filled in by the
 * import workflow). A build missing there gets details guessed from its file name.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ERAS, eraOf, gitOut, guess, isBuildPath, listFiles, repoSlug } from "./lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const META = JSON.parse(readFileSync(join(ROOT, "launcher/data/meta.json"), "utf8")).builds;
const local = process.argv.includes("--local") || !process.env.GITHUB_TOKEN;


// ids come from the file name alone, so favourites and stowed builds survive a move between folders
const slug = (s) => s.replace(/^.*\//, "").toLowerCase().replace(/\.html?$/, "").replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");

const EXTRA_KINDS = [
  ["packs", "pack"],
  ["skins", "skin"],
  ["worlds", "world"],
  ["shaders", "shader"],
];

async function main() {
  const repo = repoSlug();
  const ref = process.env.GITHUB_SHA || gitOut("rev-parse", "HEAD");
  const files = await listFiles(repo, ref, local);
  const builds = [];
  const extras = [];
  const seen = new Set();
  for (const f of files) {
    if (isBuildPath(f.path)) {
      const m = Object.assign(guess(f.path), META[f.path] || {});
      let id = slug(f.path);
      while (seen.has(id)) id += "-x";
      seen.add(id);
      builds.push({ id, file: f.path, size: f.size, sha: f.sha, era: eraOf(m.base), known: !!META[f.path], ...m });
    } else if (f.path.startsWith("extras/")) {
      const dir = f.path.split("/")[1];
      const kind = (EXTRA_KINDS.find(([d]) => d === dir) || [])[1];
      if (!kind || /(^|\/)(README|\.)/i.test(f.path.split("/").pop())) continue;
      extras.push({ kind, path: f.path, size: f.size });
    }
  }
  // builds played from their makers' own sites (launcher/data/linked.json)
  const linkedPath = join(ROOT, "launcher/data/linked.json");
  if (existsSync(linkedPath)) {
    for (const l of JSON.parse(readFileSync(linkedPath, "utf8")).builds || []) {
      if (seen.has(l.id)) throw new Error(`linked build id ${l.id} is already used`);
      seen.add(l.id);
      builds.push({ ...l, linked: true, era: eraOf(l.base), known: true });
    }
  }
  builds.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  // the whole repository at this commit, for the launcher's GB counter
  const sum = (xs) => xs.reduce((s, f) => s + (f.size || 0), 0);
  const all = sum(files), inBuilds = sum(builds.filter((b) => !b.linked)), inExtras = sum(extras);
  const totals = { bytes: all, files: files.length, builds: inBuilds, extras: inExtras, other: all - inBuilds - inExtras };
  const out = {
    repo,
    ref,
    generated: new Date().toISOString(),
    totals,
    eras: ERAS,
    builds,
    extras,
  };
  writeFileSync(join(ROOT, "launcher/data/catalog.json"), JSON.stringify(out));
  const total = builds.filter((b) => !b.linked).reduce((s, b) => s + b.size, 0);
  console.log(`catalog: repository ${(all / 2 ** 30).toFixed(2)} GiB in ${files.length} files; ${builds.length} builds (${(total / 2 ** 30).toFixed(2)} GiB), ${extras.length} extras, ${builds.filter((b) => !b.known).length} without hand-written details; ${repo}@${ref.slice(0, 7)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
