# FIND MORE AT https://drive.google.com/drive/folders/1S405_0KWmbdr4b70FosYeZx17_6zyHtr

A collection of single-file, offline Eaglercraft builds and clients. Download any `.html` file and open it in a recent Chrome, Edge or Firefox; no server or other files are needed. WASM builds need a browser with WebAssembly GC support.

## Aerospace Launcher

`launcher/` is a web launcher for everything in this repository, published to GitHub Pages by `.github/workflows/pages.yml`:

- **Hangar**: every build, sorted by "altitude" (Classic and Beta on the launch pad, 26.x in orbit), with search, filters, favourites and a manifest view. Each build streams from the repository when you launch it. **Stow offline** keeps a copy in the browser so it starts without a connection.
- **Servers**: a list of public Eaglercraft servers, pinged live from your browser (MOTD, icon, players, latency). **Join** starts a matching build and connects it to the server. You can add your own servers too.
- **Shaders**: the builds with PBR shaders built in, plus shader and PBR packs, to download or launch.
- **Cargo**: resource packs, skins (with a preview) and worlds from `extras/`.
- **Flight log**: recent launches, favourites, stowed builds and storage use.
- The **Aerospace vs Quasoria Client** war card, and a physically based view of Earth from orbit drawn on the GPU (with a lighter 2D sky for machines without hardware acceleration).

Pages holds only the launcher: the builds are several GB, far over the 1 GB Pages limit. At deploy, `tools/build-catalog.mjs` lists the builds at that commit into `launcher/data/catalog.json`, and the launcher fetches each one from `raw.githubusercontent.com` at that commit. Details for each build (title, base version, kind) are in `launcher/data/meta.json`; the server list is `launcher/data/servers.json`.

**Setup:** Settings → Pages → Build and deployment → Source: **GitHub Actions**. The next push to `main` (or running "Deploy launcher to Pages" by hand) publishes it.

**Local preview:** `node tools/build-catalog.mjs --local`, then serve `launcher/` with any static server (for example `python3 -m http.server -d launcher`).

## One-time import of community archives

`.github/workflows/import-sources.yml` ("Import community sources" in the Actions tab) brings in builds and extras from the archives listed in `tools/import/sources.json`:

| Source | |
| --- | --- |
| [sillysausage892/eaglercraft-version-list](https://github.com/sillysausage892/eaglercraft-version-list) | builds |
| [Eaglercraft-Archive](https://github.com/Eaglercraft-Archive) (every repository in the organization) | builds, packs |
| [Eaglercraft-Archive/Eaglercraft-PBR-shaders](https://github.com/Eaglercraft-Archive/Eaglercraft-PBR-shaders) | shader builds and packs |
| [eaglercraftx1-8/eaglercraftx1-8.github.io](https://github.com/eaglercraftx1-8/eaglercraftx1-8.github.io) | builds |
| [nyasys/EaglerCraft-Website](https://github.com/nyasys/EaglerCraft-Website) | builds |
| [x8rr/Eaglercraft-Extras](https://github.com/x8rr/Eaglercraft-Extras) | packs, skins, worlds |
| [mrjo3000/--Eaglercraft-Clients---](https://github.com/mrjo3000/--Eaglercraft-Clients---) | clients |
| [dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale) | clients |
| [chiikabu/webcraft](https://github.com/chiikabu/webcraft) | builds |

It follows the same rules as the rest of the repository. It takes only self-contained single-file builds (from files, zips and release assets). It skips anything already here (same git blob) or nearly identical (size within 0.1% and the same title or version). It keeps every file under GitHub's 100 MB limit, and it records where each file came from in `launcher/data/meta.json` and `launcher/data/extras.json`. It pushes to an `import/community-sources-N` branch in batches under 1 GB, then opens a pull request into `main` for review. Tick **dry run** first to see the list without committing anything. After the import is merged, `tools/import/imported.json` stops it from running again unless **force** is ticked.

## Duplicate detector

`.github/workflows/dedupe.yml` ("Remove duplicates") runs `tools/dedupe.mjs` whenever builds or extras change on `main`, for example when an import is merged. You can also run it from the Actions tab, with or without **dry run**.

- **Removed automatically:** exact copies (the same bytes), and builds that are the same apart from whitespace and line endings. It keeps the copy that was here first, then the one with hand-written details, then the more descriptive name. The removed name stays searchable in the launcher as an "also known as".
- **Reported, never removed:** look-alikes that share 95% or more of their content. These are usually rebrands, JS and WASM builds of the same client, or modded builds, so a person decides.

Each run lists both in its summary. Removals are logged in `tools/dedupe/report.json`, and the launcher is redeployed after a removal.

<!-- imports:start -->
<!-- imports:end -->

## Sources of the files added in the December 2026 update

Every file below is self-contained: it has no references to local `.js`, `.epk` or `.wasm` files. None is an exact or near copy of a file that was already in the repository.

### Clients

| File | Base | Source |
| --- | --- | --- |
| `Aerospace Client 26.3.html` | Eaglercraft 26.3 | [MilkdromedaStudios/Aerospace-Client](https://github.com/MilkdromedaStudios/Aerospace-Client) (`docs/index.html`) |
| `ForestX Client.html` | Eaglercraft 26.3 | [v0-forestx.vercel.app](https://v0-forestx.vercel.app/) (`/forestx.html`) |
| `Resent Client 1.8 JS.html` | EaglercraftX 1.8 | [sillysausage892/eaglercraft-version-list](https://github.com/sillysausage892/eaglercraft-version-list) |
| `Resent Client 1.8 WASM.html` | EaglercraftX 1.8 | [sillysausage892/eaglercraft-version-list](https://github.com/sillysausage892/eaglercraft-version-list) |
| `Resent Client v5 WASM.html` | EaglercraftX 1.8 | [TheCookeringYT/resent-v5](https://github.com/TheCookeringYT/resent-v5) |
| `Starlike Client.html` | EaglercraftX 1.8 | [JosiahAppsInc/Starlike-Client](https://github.com/JosiahAppsInc/Starlike-Client) (archive of zumbiepig's client) |
| `Shadow Client 4.0.html` | EaglercraftX 1.8 | [PeytonPlayz595/Shadow-4.0](https://github.com/PeytonPlayz595/Shadow-4.0) |
| `Precision Client 1.5.2.html` | Eaglercraft 1.5.2 | [neon443/precision152](https://github.com/neon443/precision152), packed into one file (see below) |
| `Tuff Client 1.12 WASM.html` | Eaglercraft 1.12 | [GupGupMC/Tuff-Client-1.12.2-](https://github.com/GupGupMC/Tuff-Client-1.12.2-) |
| `Crystal Client 1.12 JS.html` | Eaglercraft 1.12 | [Emusf135/Crystal-Client-1.12](https://github.com/Emusf135/Crystal-Client-1.12) |
| `Crystal Client 1.12 WASM.html` | Eaglercraft 1.12 | [Emusf135/Crystal-Client-1.12](https://github.com/Emusf135/Crystal-Client-1.12) |
| `Pixel Client 1.8.html` | EaglercraftX 1.8 | [TheCookeringYT/pixel-client](https://github.com/TheCookeringYT/pixel-client) |
| `Pixel Client 1.12.2 WASM.html` | Eaglercraft 1.12.2 | [Penqiuno/pixelclientpenqiunomc](https://github.com/Penqiuno/pixelclientpenqiunomc) |
| `NX Eaglercraft Mobile 1.21.11 WASM.html` | EaglercraftX 1.21.11 | [exgg1453/NX-Eaglercraft-Mobile](https://github.com/exgg1453/NX-Eaglercraft-Mobile) |

### Versions

| File | Source |
| --- | --- |
| `Eaglercraft Indev.html` | [dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale) |
| `Eaglercraft 1.3.2.html` | [TheCookeringYT/Eaglercraft-1.3.2](https://github.com/TheCookeringYT/Eaglercraft-1.3.2) |
| `Eaglercraft 1.5.2 sp2.01.html` | eaglercraft.com downloads (final 1.5.2 release, 2025-01-18) |
| `Eaglercraft 1.5.2 Legacy.html` | [dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale) (older 1.5.2 offline build) |
| `EaglercraftX 1.10.2.html` | [UserArham/Eaglercraft-1.10.2](https://github.com/UserArham/Eaglercraft-1.10.2), packed into one file (see below) |
| `EaglercraftX 1.8 Official 2026-11.html` | eaglercraft.com downloads, build `867b547f` |
| `EaglercraftX 1.12 WASM Official 2026-11.html` | eaglercraft.com downloads, build `867b547f` |
| `Eaglercraft 26.2 Official 2026-11.html` | eaglercraft.com downloads, build `867b547f` |

### Packed builds

Two sources were published as a web folder (an `index.html` plus `classes.js`, `.epk` asset packs and other files) instead of an offline file. They were packed into single files like this:

- **Precision Client 1.5.2**: `classes.js` and `eagswebrtc.js` are inlined, the integrated-server worker runs from a Blob, and the asset overrides, font and background are data URIs. Five of the eleven texture packs are embedded (Default Old, Default 1.17+, Bare Bones, Nebula, Rhedd), because all eleven would put the file over GitHub's 100 MB limit. Only the pack you pick is decoded at launch. The `file://` refusal and the arc.io widget were removed. The missing `records/wait.mp3` override was dropped.
- **EaglercraftX 1.10.2**: `classes.js` is inlined and `assets.epk` is decoded from an embedded copy at launch. The `file://` refusal and the Google Analytics tag were removed.
