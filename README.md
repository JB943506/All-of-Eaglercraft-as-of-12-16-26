# FIND MORE AT https://drive.google.com/drive/folders/1S405_0KWmbdr4b70FosYeZx17_6zyHtr

A collection of single-file, offline Eaglercraft builds and clients. Every build is in `builds/`. Download any `.html` file there and open it in a recent Chrome, Edge or Firefox; no server or other files are needed. WASM builds need a browser with WebAssembly GC support.

## Aerospace Launcher

`launcher/` is a web launcher for everything in this repository, published to GitHub Pages by `.github/workflows/pages.yml`:

- **Hangar**: every build, sorted by "altitude" (Classic and Beta on the launch pad, 26.x in orbit), with search, filters, favourites and a manifest view. Each build streams from the repository when you launch it. **Stow offline** keeps a copy in the browser so it starts without a connection.
- **Servers**: a list of public Eaglercraft servers, pinged live from your browser (MOTD, icon, players, latency). **Join** starts a matching build and connects it to the server. You can add your own servers too.
- **Shaders**: the builds with PBR shaders built in, plus shader and PBR packs, to download or launch.
- **Cargo**: resource packs, skins (with a preview) and worlds from `extras/`.
- **Flight log**: recent launches, favourites, stowed builds and storage use.
- The **Aerospace vs Quasoria Client** war card (Aerospace Client by MilkdromedaStudios, and the real [Quasoria Client](https://github.com/QuasoriaClient/Quasoria-Client) by QuasoriaClient, played from its official site), and a physically based view of Earth from orbit drawn on the GPU (with a lighter 2D sky for machines without hardware acceleration).

Pages holds only the launcher: the builds are several GB, far over the 1 GB Pages limit. At deploy, `tools/build-catalog.mjs` lists the builds at that commit into `launcher/data/catalog.json`, and the launcher fetches each one from `raw.githubusercontent.com` at that commit. Details for each build (title, base version, kind) are in `launcher/data/meta.json`; the server list is `launcher/data/servers.json`.

**Credits:** parts of the launcher come from [QuasoriaLauncher](https://github.com/QuasoriaClient/QuasoriaLauncher) by QuasoriaClient, by way of the [MilkdromedaStudios/QuasoriaLauncher](https://github.com/MilkdromedaStudios/QuasoriaLauncher) fork: `js/noise.js` (unchanged), `js/thumbs.js` (extended) and the font setup in `assets/fonts/`. Quasoria Client itself isn't stored here. The hangar and the war card link to [its official site](https://quasoriaclient.github.io/Quasoria-Client/), and its author keeps control of it (`launcher/data/linked.json`).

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
## Imported from community archives

Added by the one-time import workflow (`.github/workflows/import-sources.yml`) on 2026-12-12: 135 builds and 115 extras. The same rules apply: every build is a single self-contained file, and none is an exact or near copy of one already here. Resource packs, skins and worlds are in `extras/`; `launcher/data/extras.json` lists where each came from.

### From [sillysausage892/eaglercraft-version-list](https://github.com/sillysausage892/eaglercraft-version-list)

| File | Base | Source |
| --- | --- | --- |
| `builds/Eaglercraft 1.12.2 WASM (version list).html` | 1.12.2 | [Eaglercraft-1.12.2-WASM.html](https://github.com/sillysausage892/eaglercraft-version-list/blob/89db10bf4f7ad7f1871db20eb162848d6fe3e97d/Eaglercraft-1.12.2-WASM.html) |
| `builds/Eaglercraft 1.12.2 (version list).html` | 1.12.2 | [Eaglercraft-1.12.2.html](https://github.com/sillysausage892/eaglercraft-version-list/blob/89db10bf4f7ad7f1871db20eb162848d6fe3e97d/Eaglercraft-1.12.2.html) |

### From [Eaglercraft-Archive/Eaglercraft-PBR-shaders](https://github.com/Eaglercraft-Archive/Eaglercraft-PBR-shaders)

| File | Base | Source |
| --- | --- | --- |
| `builds/EaglercraftX Shaders 1.8 en US.html` | 1.8 | [Stable-Offline-Downloads/EaglercraftX_Shaders_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/Eaglercraft-PBR-shaders/blob/488c793f20ce666eec471493c36f674ed16d6a41/Stable-Offline-Downloads/EaglercraftX_Shaders_1.8_Offline_en_US.html) |
| `builds/EaglercraftX Shaders 1.8 International.html` | 1.8 | [Stable-Offline-Downloads/EaglercraftX_Shaders_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/Eaglercraft-PBR-shaders/blob/488c793f20ce666eec471493c36f674ed16d6a41/Stable-Offline-Downloads/EaglercraftX_Shaders_1.8_Offline_International.html) |

### From [Eaglercraft-Archive/Eagler-Reborn-compiled-beta-1.0](https://github.com/Eaglercraft-Archive/Eagler-Reborn-compiled-beta-1.0)

| File | Base | Source |
| --- | --- | --- |
| `builds/EaglerReborn beta 1.0 en US.html` | 1.8 | [EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/Eagler-Reborn-compiled-beta-1.0/blob/a59f165fac2d289fd16450d8ae2b40242f95abdf/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglerReborn beta 1.0 International.html` | 1.8 | [EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/Eagler-Reborn-compiled-beta-1.0/blob/a59f165fac2d289fd16450d8ae2b40242f95abdf/EaglercraftX_1.8_Offline_International.html) |

### From [Eaglercraft-Archive/Eaglercraft-SP2-1.5-src](https://github.com/Eaglercraft-Archive/Eaglercraft-SP2-1.5-src)

| File | Base | Source |
| --- | --- | --- |

### From [Eaglercraft-Archive/Eaglerreborn-beta-1.2-compiled](https://github.com/Eaglercraft-Archive/Eaglerreborn-beta-1.2-compiled)

| File | Base | Source |
| --- | --- | --- |
| `builds/EaglerReborn beta1.2 1.8 en US.html` | b1.2 | [EaglerReborn_beta1.2_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/Eaglerreborn-beta-1.2-compiled/blob/e271dde42c628873f240b4d7301a63f16f4530b6/EaglerReborn_beta1.2_1.8_Offline_en_US.html) |
| `builds/Eaglerreborn beta1.2 1.8 International.html` | b1.2 | [Eaglerreborn_beta1.2_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/Eaglerreborn-beta-1.2-compiled/blob/e271dde42c628873f240b4d7301a63f16f4530b6/Eaglerreborn_beta1.2_1.8_Offline_International.html) |

### From [Eaglercraft-Archive/EaglerReborn-compiled-old](https://github.com/Eaglercraft-Archive/EaglerReborn-compiled-old)

| File | Base | Source |
| --- | --- | --- |
| `builds/EaglerReborn old en US.html` | 1.8 | [Stable-download/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/EaglerReborn-compiled-old/blob/f4970499026e6ab39b97a6cc8d4d0323a0f3e746/Stable-download/EaglercraftX_1.8_Offline_en_US.html) |

### From [Eaglercraft-Archive/Fuchsia-X-1.5.2-SRC](https://github.com/Eaglercraft-Archive/Fuchsia-X-1.5.2-SRC)

| File | Base | Source |
| --- | --- | --- |
| `builds/Fuchsia-X 1.5.2.html` |  | [stable-download/Offline_Download_Version.html](https://github.com/Eaglercraft-Archive/Fuchsia-X-1.5.2-SRC/blob/e17157852d20b2196de2970ea5ad9df66bf924bb/stable-download/Offline_Download_Version.html) |

### From [Eaglercraft-Archive/injected-eaglerforge](https://github.com/Eaglercraft-Archive/injected-eaglerforge)

| File | Base | Source |
| --- | --- | --- |
| `builds/EaglerForge Injected 1.8.html` | 1.8 | [processed.html](https://github.com/Eaglercraft-Archive/injected-eaglerforge/blob/1516a36afafea3011ede90bd42157fe4a9f94e42/processed.html) |

### From [Eaglercraft-Archive/Koneclient-1.8-web](https://github.com/Eaglercraft-Archive/Koneclient-1.8-web)

| File | Base | Source |
| --- | --- | --- |
| `builds/Kone Client 1.8.html` |  | [offlineDownload.html](https://github.com/Eaglercraft-Archive/Koneclient-1.8-web/blob/1d44d043bb182619637a512722d672d885016c96/offlineDownload.html) |

### From [Eaglercraft-Archive/OddFuture-1.5.2-SRC](https://github.com/Eaglercraft-Archive/OddFuture-1.5.2-SRC)

| File | Base | Source |
| --- | --- | --- |
| `builds/OddFuture Client 1.5.2.html` |  | [stable-download/Offline_Download_Version.html](https://github.com/Eaglercraft-Archive/OddFuture-1.5.2-SRC/blob/2a5954e79436c1b175bf91b11facb3d74496063c/stable-download/Offline_Download_Version.html) |

### From [Eaglercraft-Archive/Resent-3.8_Patch-0-offline](https://github.com/Eaglercraft-Archive/Resent-3.8_Patch-0-offline)

| File | Base | Source |
| --- | --- | --- |
| `builds/Resent 3.8 Patch-0 International.html` |  | [Resent_3.8_Patch-0_Offline_International.html](https://github.com/Eaglercraft-Archive/Resent-3.8_Patch-0-offline/blob/d439d4cd7498e49d9ffcf1783aa42dc083cfb4c5/Resent_3.8_Patch-0_Offline_International.html) |
| `builds/Resent 3.8 Patch-0 US.html` |  | [Resent_3.8_Patch-0_Offline_US.html](https://github.com/Eaglercraft-Archive/Resent-3.8_Patch-0-offline/blob/d439d4cd7498e49d9ffcf1783aa42dc083cfb4c5/Resent_3.8_Patch-0_Offline_US.html) |

### From [Eaglercraft-Archive/unminified-eaglercraft-builds](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds)

| File | Base | Source |
| --- | --- | --- |
| `builds/EaglercraftX 1.8 u53 en US unminified.html` | 1.8 | [releases/u53/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u53/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglercraftX 1.8 u50 en US unminified.html` | 1.8 | [releases/u50/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u50/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglercraftX 1.8 u48 en US unminified.html` | 1.8 | [releases/u48/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u48/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglercraftX 1.8 u43 en US unminified.html` | 1.8 | [releases/u43/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u43/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglercraftX 1.8 u39 en US unminified.html` | 1.8 | [releases/u39/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u39/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglercraftX 1.8 u38 en US unminified.html` | 1.8 | [releases/u38/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u38/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglercraftX 1.8 u35 en US unminified.html` | 1.8 | [releases/u35/EaglercraftX_1.8_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u35/EaglercraftX_1.8_Offline_en_US.html) |
| `builds/EaglercraftX 1.8 u50 International unminified.html` | 1.8 | [releases/u50/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u50/EaglercraftX_1.8_Offline_International.html) |
| `builds/EaglercraftX 1.8 u48 International unminified.html` | 1.8 | [releases/u48/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u48/EaglercraftX_1.8_Offline_International.html) |
| `builds/EaglercraftX 1.8 u43 International unminified.html` | 1.8 | [releases/u43/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u43/EaglercraftX_1.8_Offline_International.html) |
| `builds/EaglercraftX 1.8 u40 International unminified.html` | 1.8 | [releases/u40/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u40/EaglercraftX_1.8_Offline_International.html) |
| `builds/EaglercraftX 1.8 u39 International unminified.html` | 1.8 | [releases/u39/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u39/EaglercraftX_1.8_Offline_International.html) |
| `builds/EaglercraftX 1.8 u38 International unminified.html` | 1.8 | [releases/u38/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u38/EaglercraftX_1.8_Offline_International.html) |
| `builds/EaglercraftX 1.8 u35 International unminified.html` | 1.8 | [releases/u35/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u35/EaglercraftX_1.8_Offline_International.html) |
| `builds/EaglercraftX 1.8 u53 International unminified.html` | 1.8 | [releases/u53/EaglercraftX_1.8_Offline_International.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds/releases/download/u53/EaglercraftX_1.8_Offline_International.html) |

### From [Eaglercraft-Archive/unminified-eaglercraft-builds-1.12](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds-1.12)

| File | Base | Source |
| --- | --- | --- |
| `builds/Eaglercraft 1.12 u2 en US unminified.html` | 1.12 | [releases/u2/Eaglercraft_1.12_Offline_en_US.html](https://github.com/Eaglercraft-Archive/unminified-eaglercraft-builds-1.12/releases/download/u2/Eaglercraft_1.12_Offline_en_US.html) |

### From [eaglercraftx1-8/eaglercraftx1-8.github.io](https://github.com/eaglercraftx1-8/eaglercraftx1-8.github.io)

| File | Base | Source |
| --- | --- | --- |
| `builds/Eaglercraft Infdev-20100630-1.html` | infdev | [eagler-files/infdev/Infdev-20100630-1.html](https://github.com/eaglercraftx1-8/eaglercraftx1-8.github.io/blob/5ab5aebccd4f8f83e8c864eeb07ba457e49b6c3c/eagler-files/infdev/Infdev-20100630-1.html) |
| `builds/EaglerForge u48 v2.7.html` |  | [eagler-files/modded/1.8/ef_u48_v2.7_minify.html](https://github.com/eaglercraftx1-8/eaglercraftx1-8.github.io/blob/5ab5aebccd4f8f83e8c864eeb07ba457e49b6c3c/eagler-files/modded/1.8/ef_u48_v2.7_minify.html) |
| `builds/Precision Client Beta 1.5.2.html` | 1.5.2 | [eagler-files/1.5.2/PrecisionBeta.html](https://github.com/eaglercraftx1-8/eaglercraftx1-8.github.io/blob/5ab5aebccd4f8f83e8c864eeb07ba457e49b6c3c/eagler-files/1.5.2/PrecisionBeta.html) |

### From [nyasys/EaglerCraft-Website](https://github.com/nyasys/EaglerCraft-Website)

| File | Base | Source |
| --- | --- | --- |
| `builds/Aero Client.html` | 1.12.2 | [GAMES/Aero Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Aero%20Client.html) |
| `builds/Astra Client 2-1.8.8.html` | 1.8.8 | [GAMES/Astra Client 2-1.8.8.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Astra%20Client%202-1.8.8.html) |
| `builds/Astra Client.html` | 1.8 | [GAMES/Astra Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Astra%20Client.html) |
| `builds/DragonX New Click GUI.html` |  | [GAMES/DragonX New Click GUI.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/DragonX%20New%20Click%20GUI.html) |
| `builds/Eaglercraft 1.0 WASM.html` | 1.0 | [GAMES/1.0-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.0-wasm.html) |
| `builds/Eaglercraft 1.0.html` | 1.0 | [GAMES/1.0.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.0.html) |
| `builds/Eaglercraft 1.1.html` | 1.1 | [GAMES/1.1.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.1.html) |
| `builds/Eaglercraft 1.12.2 WASM (nyasys).html` | 1.12.2 | [GAMES/1.12.2-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.12.2-wasm.html) |
| `builds/Eaglercraft 1.12.2.html` | 1.12.2 | [GAMES/1.12.2.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.12.2.html) |
| `builds/Eaglercraft 1.13.2 WASM.html` | 1.13.2 | [GAMES/1.13.2-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.13.2-wasm.html) |
| `builds/Eaglercraft 1.13.2.html` | 1.13.2 | [GAMES/1.13.2.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.13.2.html) |
| `builds/Eaglercraft 1.14.4 WASM (nyasys).html` | 1.14.4 | [GAMES/1.14.4-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.14.4-wasm.html) |
| `builds/Eaglercraft 1.14.4.html` | 1.14.4 | [GAMES/1.14.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.14.4.html) |
| `builds/Eaglercraft 1.15.2 WASM (nyasys).html` | 1.15.2 | [GAMES/1.15.2-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.15.2-wasm.html) |
| `builds/Eaglercraft 1.16.5 WASM.html` | 1.16.5 | [GAMES/1.16.5-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.16.5-wasm.html) |
| `builds/Eaglercraft 1.16.5.html` | 1.16.5 | [GAMES/1.16.5.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.16.5.html) |
| `builds/Eaglercraft 1.19.4 WASM.html` | 1.19.4 | [GAMES/1.19.4-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.19.4-wasm.html) |
| `builds/Eaglercraft 1.19.4.html` | 1.19.4 | [GAMES/1.19.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.19.4.html) |
| `builds/Eaglercraft 1.2.3 WASM.html` | 1.2.3 | [GAMES/1.2.3-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.2.3-wasm.html) |
| `builds/Eaglercraft 1.2.3.html` | 1.2.3 | [GAMES/1.2.3.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.2.3.html) |
| `builds/Eaglercraft 1.2.5 WASM.html` | 1.2.5 | [GAMES/1.2.5-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.2.5-wasm.html) |
| `builds/Eaglercraft 1.2.5.html` | 1.2.5 | [GAMES/1.2.5.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.2.5.html) |
| `builds/Eaglercraft 1.20.6 WASM.html` | 1.20.6 | [GAMES/1.20.6-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.20.6-wasm.html) |
| `builds/Eaglercraft 1.21.11 WASM.html` | 1.21.11 | [GAMES/1.21.11-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.21.11-wasm.html) |
| `builds/Eaglercraft 1.21.11.html` | 1.21.11 | [GAMES/1.21.11.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.21.11.html) |
| `builds/Eaglercraft 1.3.2 WASM.html` | 1.3.2 | [GAMES/1.3.2-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.3.2-wasm.html) |
| `builds/Eaglercraft 1.4.7 (nyasys).html` | 1.4.7 | [GAMES/1.4.7.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.4.7.html) |
| `builds/Eaglercraft 1.4.7 WASM.html` | 1.4.7 | [GAMES/1.4.7-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.4.7-wasm.html) |
| `builds/Eaglercraft 1.5.2 WASM.html` | 1.5.2 | [GAMES/1.5.2-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.5.2-wasm.html) |
| `builds/Eaglercraft 1.6.4.html` | 1.6.4 | [GAMES/1.6.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.6.4.html) |
| `builds/Eaglercraft 1.7.10 WASM.html` | 1.7.10 | [GAMES/1.7.10-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.7.10-wasm.html) |
| `builds/Eaglercraft 1.7.10.html` | 1.7.10 | [GAMES/1.7.10.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.7.10.html) |
| `builds/Eaglercraft 1.8.8 WASM.html` | 1.8.8 | [GAMES/1.8.8-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.8.8-wasm.html) |
| `builds/Eaglercraft 1.8.8.html` | 1.8.8 | [GAMES/1.8.8.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.8.8.html) |
| `builds/Eaglercraft 1.9.4 WASM.html` | 1.9.4 | [GAMES/1.9.4-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.9.4-wasm.html) |
| `builds/Eaglercraft 1.9.4.html` | 1.9.4 | [GAMES/1.9.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/1.9.4.html) |
| `builds/Eaglercraft 26.1.2 WASM.html` | 26.1.2 | [GAMES/26.1.2-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/26.1.2-wasm.html) |
| `builds/Eaglercraft 26.2 WASM.html` | 26.2 | [GAMES/26.2-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/26.2-wasm.html) |
| `builds/Eaglercraft 26.3 WASM.html` | 26.3 | [GAMES/26.3-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/26.3-wasm.html) |
| `builds/Eaglercraft alpha-1.0.16 02 WASM.html` | a1.0.16 | [GAMES/alpha-1.0.16_02-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/alpha-1.0.16_02-wasm.html) |
| `builds/Eaglercraft alpha-1.0.6 03.html` | a1.0.6 | [GAMES/alpha-1.0.6_03.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/alpha-1.0.6_03.html) |
| `builds/Eaglercraft alpha-1.1.2 01.html` | a1.1.2 | [GAMES/alpha-1.1.2_01.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/alpha-1.1.2_01.html) |
| `builds/Eaglercraft alpha-1.2.6 WASM.html` | a1.2.6 | [GAMES/alpha-1.2.6-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/alpha-1.2.6-wasm.html) |
| `builds/Eaglercraft alpha-1.2.6.html` | a1.2.6 | [GAMES/alpha-1.2.6.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/alpha-1.2.6.html) |
| `builds/Eaglercraft beta-1.0.2.html` | b1.0.2 | [GAMES/beta-1.0.2.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.0.2.html) |
| `builds/Eaglercraft beta-1.1.html` | b1.1 | [GAMES/beta-1.1.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.1.html) |
| `builds/Eaglercraft beta-1.3 WASM.html` | b1.3 | [GAMES/beta-1.3-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.3-wasm.html) |
| `builds/Eaglercraft beta-1.3.html` | b1.3 | [GAMES/beta-1.3.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.3.html) |
| `builds/Eaglercraft beta-1.6.4.html` | b1.6.4 | [GAMES/beta-1.6.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.6.4.html) |
| `builds/Eaglercraft beta-1.7.3.html` | b1.7.3 | [GAMES/beta-1.7.3.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.7.3.html) |
| `builds/Eaglercraft beta-1.8.1 WASM.html` | b1.8.1 | [GAMES/beta-1.8.1-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.8.1-wasm.html) |
| `builds/Eaglercraft beta-1.8.1.html` | b1.8.1 | [GAMES/beta-1.8.1.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.8.1.html) |
| `builds/Eaglercraft beta-1.9 WASM.html` | b1.9 | [GAMES/beta-1.9-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.9-wasm.html) |
| `builds/Eaglercraft beta-1.9.html` | b1.9 | [GAMES/beta-1.9.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/beta-1.9.html) |
| `builds/Eaglercraft classic-0.0.22a-05 WASM.html` | c0.0 | [GAMES/classic-0.0.22a-05-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/classic-0.0.22a-05-wasm.html) |
| `builds/Eaglercraft classic-0.0.23a-01 WASM.html` | c0.0 | [GAMES/classic-0.0.23a-01-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/classic-0.0.23a-01-wasm.html) |
| `builds/Eaglercraft classic-0.0.24a-03 WASM.html` | c0.0 | [GAMES/classic-0.0.24a-03-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/classic-0.0.24a-03-wasm.html) |
| `builds/Eaglercraft classic-0.3.0 WASM.html` | c0.3 | [GAMES/classic-0.3.0-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/classic-0.3.0-wasm.html) |
| `builds/Eaglercraft indev-20100214 WASM.html` | indev | [GAMES/indev-20100214-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/indev-20100214-wasm.html) |
| `builds/Eaglercraft indev-20100214.html` | indev | [GAMES/indev-20100214.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/indev-20100214.html) |
| `builds/Eaglercraft indev-20100219 WASM.html` | indev | [GAMES/indev-20100219-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/indev-20100219-wasm.html) |
| `builds/Eaglercraft infdev WASM.html` | infdev | [GAMES/infdev-wasm.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/infdev-wasm.html) |
| `builds/EB Client 1.14.4.html` | 1.14.4 | [GAMES/EB Client 1.14.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/EB%20Client%201.14.4.html) |
| `builds/EB Client 1.8.8.html` | 1.8.8 | [GAMES/EB Client 1.8.8.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/EB%20Client%201.8.8.html) |
| `builds/EB Client.html` |  | [GAMES/EB Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/EB%20Client.html) |
| `builds/Eclipse Client.html` | 1.8.8 | [GAMES/Eclipse Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Eclipse%20Client.html) |
| `builds/efi-1.12.2.html` | 1.12.2 | [GAMES/efi-1.12.2.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/efi-1.12.2.html) |
| `builds/efi-1.8.8.html` | 1.8.8 | [GAMES/efi-1.8.8.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/efi-1.8.8.html) |
| `builds/flameclient 3.7.html` |  | [GAMES/flameclient 3.7.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/flameclient%203.7.html) |
| `builds/Forge 1.6.4.html` | 1.6.4 | [GAMES/Forge 1.6.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Forge%201.6.4.html) |
| `builds/GX-Client.html` |  | [GAMES/GX-Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/GX-Client.html) |
| `builds/Huzzium Client.html` | 1.8 | [GAMES/Huzzium Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Huzzium%20Client.html) |
| `builds/Kozmo Client.html` | 1.12.2 | [GAMES/Kozmo Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Kozmo%20Client.html) |
| `builds/Larp Client 1.12.2.html` | 1.12.2 | [GAMES/Larp Client 1.12.2.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Larp%20Client%201.12.2.html) |
| `builds/Larp Client 1.14.4.html` | 1.14.4 | [GAMES/Larp Client 1.14.4.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Larp%20Client%201.14.4.html) |
| `builds/Myven Client.html` | 1.8 | [GAMES/Myven Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Myven%20Client.html) |
| `builds/Pi Client (nyasys).html` |  | [GAMES/PiClient.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/PiClient.html) |
| `builds/Pixel Client.html` | 1.12.2 | [GAMES/Pixel Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Pixel%20Client.html) |
| `builds/Precision Client.html` | 1.0.0 | [GAMES/Precision Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Precision%20Client.html) |
| `builds/Reflex Client.html` | 1.8 | [GAMES/Reflex Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Reflex%20Client.html) |
| `builds/Resent Client.html` |  | [GAMES/Resent Client.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Resent%20Client.html) |
| `builds/Shadow Client 2.5 1.8.8 International.html` | 1.8.8 | [GAMES/Shadow_Client_2.5_1.8.8_International.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Shadow_Client_2.5_1.8.8_International.html) |
| `builds/Shadow Client en US.html` | 1.8 | [GAMES/Shadow_Client_en_US.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Shadow_Client_en_US.html) |
| `builds/Shadow Network.html` |  | [GAMES/Shadow Network.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Shadow%20Network.html) |
| `builds/Tuff Client Beta.html` | beta | [GAMES/Tuff Client Beta.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/Tuff%20Client%20Beta.html) |
| `builds/UwUClient v1 Full.html` | 1.8 | [GAMES/UwUClient v1 Full.html](https://github.com/nyasys/EaglerCraft-Website/blob/ea5bc0bdf0964453e2f8eec3b2d73527fecf6032/GAMES/UwUClient%20v1%20Full.html) |

### From [x8rr/Eaglercraft-Extras](https://github.com/x8rr/Eaglercraft-Extras)

| File | Base | Source |
| --- | --- | --- |
| `builds/DragonX Lite.html` |  | [clients/1.8/DragonXLite.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.8/DragonXLite.html) |
| `builds/Eaglercraft 1.11.2 (x8rr).html` | 1.11 | [clients/1.11/eag1_11_2.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.11/eag1_11_2.html) |
| `builds/Eaglercraft 1.9.4 (x8rr).html` | 1.9 | [clients/1.9/eag1_9_4.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.9/eag1_9_4.html) |
| `builds/EaglerReborn (x8rr).html` |  | [clients/1.8/Eagler-Reborn.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.8/Eagler-Reborn.html) |
| `builds/Eaglercraft 1.5 (x8rr).html` | 1.5.2 | [clients/1.5/eagler1.5.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.5/eagler1.5.html) |
| `builds/Kerosene Client 1.5.2 (x8rr).html` |  | [clients/1.5/kerosene.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.5/kerosene.html) |
| `builds/Nit Client 1.5.2 (x8rr).html` |  | [clients/1.5/nitclient.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.5/nitclient.html) |
| `builds/OddFuture Client 1.5.2 (x8rr).html` |  | [clients/1.5/oddfutureclient.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.5/oddfutureclient.html) |
| `builds/Pi Client 1.8 (x8rr).html` |  | [clients/1.8/pi-client.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.8/pi-client.html) |
| `builds/Precision Client 1.5.2 (x8rr).html` | 1.5.2 | [clients/1.5/PrecisionClient.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.5/PrecisionClient.html) |
| `builds/Starlike Client (x8rr).html` |  | [clients/1.8/Starlike_Client.html](https://github.com/x8rr/Eaglercraft-Extras/blob/e167fcbd684a436c410a3dd4041730f55929424e/clients/1.8/Starlike_Client.html) |

### From [mrjo3000/--Eaglercraft-Clients---](https://github.com/mrjo3000/--Eaglercraft-Clients---)

| File | Base | Source |
| --- | --- | --- |
| `builds/Resent Client 5.0.html` |  | [Resent Client 5.0.html](https://github.com/mrjo3000/--Eaglercraft-Clients---/blob/d27363471793223ef2ad43b79d3b05636887afee/Resent%20Client%205.0.html) |

### From [dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale)

| File | Base | Source |
| --- | --- | --- |
| `builds/Eaglercraft Alpha.html` | alpha | [Alpha_Offline_Download.html](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale/blob/2b530e649c8536304852da17d673c1e22e50af38/Alpha_Offline_Download.html) |
| `builds/Eaglercraft Beta 1.3.html` | b1.3 | [Eaglercraft_Beta_1.3_Offline_Download.html](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale/blob/2b530e649c8536304852da17d673c1e22e50af38/Eaglercraft_Beta_1.3_Offline_Download.html) |
<!-- imports:end -->

## Sources of the files added in the December 2026 update

Every file below is self-contained: it has no references to local `.js`, `.epk` or `.wasm` files. None is an exact or near copy of a file that was already in the repository.

### Clients

| File | Base | Source |
| --- | --- | --- |
| `builds/Aerospace Client 26.3.html` | Eaglercraft 26.3 | [MilkdromedaStudios/Aerospace-Client](https://github.com/MilkdromedaStudios/Aerospace-Client) (`docs/index.html`) |
| `builds/ForestX Client.html` | Eaglercraft 26.3 | [v0-forestx.vercel.app](https://v0-forestx.vercel.app/) (`/forestx.html`) |
| `builds/Resent Client 1.8 JS.html` | EaglercraftX 1.8 | [sillysausage892/eaglercraft-version-list](https://github.com/sillysausage892/eaglercraft-version-list) |
| `builds/Resent Client 1.8 WASM.html` | EaglercraftX 1.8 | [sillysausage892/eaglercraft-version-list](https://github.com/sillysausage892/eaglercraft-version-list) |
| `builds/Resent Client v5 WASM.html` | EaglercraftX 1.8 | [TheCookeringYT/resent-v5](https://github.com/TheCookeringYT/resent-v5) |
| `builds/Starlike Client.html` | EaglercraftX 1.8 | [JosiahAppsInc/Starlike-Client](https://github.com/JosiahAppsInc/Starlike-Client) (archive of zumbiepig's client) |
| `builds/Shadow Client 4.0.html` | EaglercraftX 1.8 | [PeytonPlayz595/Shadow-4.0](https://github.com/PeytonPlayz595/Shadow-4.0) |
| `builds/Precision Client 1.5.2.html` | Eaglercraft 1.5.2 | [neon443/precision152](https://github.com/neon443/precision152), packed into one file (see below) |
| `builds/Tuff Client 1.12 WASM.html` | Eaglercraft 1.12 | [GupGupMC/Tuff-Client-1.12.2-](https://github.com/GupGupMC/Tuff-Client-1.12.2-) |
| `builds/Crystal Client 1.12 JS.html` | Eaglercraft 1.12 | [Emusf135/Crystal-Client-1.12](https://github.com/Emusf135/Crystal-Client-1.12) |
| `builds/Crystal Client 1.12 WASM.html` | Eaglercraft 1.12 | [Emusf135/Crystal-Client-1.12](https://github.com/Emusf135/Crystal-Client-1.12) |
| `builds/Pixel Client 1.8.html` | EaglercraftX 1.8 | [TheCookeringYT/pixel-client](https://github.com/TheCookeringYT/pixel-client) |
| `builds/Pixel Client 1.12.2 WASM.html` | Eaglercraft 1.12.2 | [Penqiuno/pixelclientpenqiunomc](https://github.com/Penqiuno/pixelclientpenqiunomc) |
| `builds/NX Eaglercraft Mobile 1.21.11 WASM.html` | EaglercraftX 1.21.11 | [exgg1453/NX-Eaglercraft-Mobile](https://github.com/exgg1453/NX-Eaglercraft-Mobile) |

### Versions

| File | Source |
| --- | --- |
| `builds/Eaglercraft Indev.html` | [dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale) |
| `builds/Eaglercraft 1.3.2.html` | [TheCookeringYT/Eaglercraft-1.3.2](https://github.com/TheCookeringYT/Eaglercraft-1.3.2) |
| `builds/Eaglercraft 1.5.2 sp2.01.html` | eaglercraft.com downloads (final 1.5.2 release, 2025-01-18) |
| `builds/Eaglercraft 1.5.2 Legacy.html` | [dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale](https://github.com/dustinhale14-max/Eaglercraft-Clients-by-Dustin-Hale) (older 1.5.2 offline build) |
| `builds/EaglercraftX 1.10.2.html` | [UserArham/Eaglercraft-1.10.2](https://github.com/UserArham/Eaglercraft-1.10.2), packed into one file (see below) |
| `builds/EaglercraftX 1.8 Official 2026-11.html` | eaglercraft.com downloads, build `867b547f` |
| `builds/EaglercraftX 1.12 WASM Official 2026-11.html` | eaglercraft.com downloads, build `867b547f` |
| `builds/Eaglercraft 26.2 Official 2026-11.html` | eaglercraft.com downloads, build `867b547f` |

### Packed builds

Two sources were published as a web folder (an `index.html` plus `classes.js`, `.epk` asset packs and other files) instead of an offline file. They were packed into single files like this:

- **Precision Client 1.5.2**: `classes.js` and `eagswebrtc.js` are inlined, the integrated-server worker runs from a Blob, and the asset overrides, font and background are data URIs. Five of the eleven texture packs are embedded (Default Old, Default 1.17+, Bare Bones, Nebula, Rhedd), because all eleven would put the file over GitHub's 100 MB limit. Only the pack you pick is decoded at launch. The `file://` refusal and the arc.io widget were removed. The missing `records/wait.mp3` override was dropped.
- **EaglercraftX 1.10.2**: `classes.js` is inlined and `assets.epk` is decoded from an embedded copy at launch. The `file://` refusal and the Google Analytics tag were removed.
