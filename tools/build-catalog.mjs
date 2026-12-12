#!/usr/bin/env node
/*
 * Builds launcher/data/catalog.json: every playable build in the repository root plus the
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
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ERAS, eraOf, guess } from "./lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const META = JSON.parse(readFileSync(join(ROOT, "launcher/data/meta.json"), "utf8")).builds;
const local = process.argv.includes("--local") || !process.env.GITHUB_TOKEN;

function gitOut(...args) {
  return execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", maxBuffer: 64 << 20 }).trim();
}
function repoSlug() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  const url = gitOut("remote", "get-url", "origin");
  const m = url.match(/github\.com[/:]([^/]+\/[^/.]+?)(?:\.git)?$/) || url.match(/\/git\/([^/]+\/[^/]+?)(?:\.git)?$/);
  if (!m) throw new Error("can't tell the GitHub repository from origin " + url + "; set GITHUB_REPOSITORY");
  return m[1];
}

async function listFiles(repo, ref) {
  if (local) {
    // mode type sha size\tpath
    return gitOut("-c", "core.quotePath=false", "ls-tree", "-r", "-l", ref).split("\n").filter(Boolean).map((l) => {
      const [info, path] = l.split("\t");
      const [, type, sha, size] = info.split(/\s+/);
      return { path, type, sha, size: +size };
    }).filter((f) => f.type === "blob");
  }
  const res = await fetch(`https://api.github.com/repos/${repo}/git/trees/${ref}?recursive=1`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: "application/vnd.github+json", "user-agent": "aerospace-launcher-catalog" },
  });
  if (!res.ok) throw new Error(`trees API: HTTP ${res.status} ${await res.text()}`);
  const body = await res.json();
  if (body.truncated) console.warn("warning: the tree listing was truncated by the API");
  return body.tree.filter((f) => f.type === "blob").map((f) => ({ path: f.path, sha: f.sha, size: f.size }));
}

const slug = (s) => s.toLowerCase().replace(/\.html?$/, "").replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");

const EXTRA_KINDS = [
  ["packs", "pack"],
  ["skins", "skin"],
  ["worlds", "world"],
  ["shaders", "shader"],
];

async function main() {
  const repo = repoSlug();
  const ref = process.env.GITHUB_SHA || gitOut("rev-parse", "HEAD");
  const files = await listFiles(repo, ref);
  const builds = [];
  const extras = [];
  const seen = new Set();
  for (const f of files) {
    if (!f.path.includes("/") && /\.html?$/i.test(f.path)) {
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
  builds.sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  const out = {
    repo,
    ref,
    generated: new Date().toISOString(),
    eras: ERAS,
    builds,
    extras,
  };
  writeFileSync(join(ROOT, "launcher/data/catalog.json"), JSON.stringify(out));
  const total = builds.reduce((s, b) => s + b.size, 0);
  console.log(`catalog: ${builds.length} builds (${(total / 2 ** 30).toFixed(2)} GiB), ${extras.length} extras, ${builds.filter((b) => !b.known).length} without hand-written details; ${repo}@${ref.slice(0, 7)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
