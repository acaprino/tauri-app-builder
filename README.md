# Tauri App Builder

> **The next version is part of [Imago](https://github.com/acaprino/imago).** Starting with 0.2.1 the generator, agent plugin, React shell and native window library share the Imago repository and release process. The installation id stays `tauri-app-builder`. This repository preserves the previous standalone releases.

## Move to Imago

Use the [unified builder guide](https://github.com/acaprino/imago/blob/develop/docs/app-builder.md) for a local checkout, desktop scaffolding, mobile profiles and installation.

1. Keep the existing installation until the [Imago 0.2.1 release](https://github.com/acaprino/imago/releases/tag/v0.2.1) includes `acaprino-imago-0.2.1.tgz`, `tauri-app-builder.mp` and its SHA-256 checksum. Verify the archive against the checksum.
2. Replace the old marketplace source with `acaprino/imago`, or open the new `tauri-app-builder.mp` in Muro. Keep just one registration of the `tauri` MCP server.
3. For an existing application, preserve its lockfiles and native core. Generate a separate reference and migrate the parts you need. The agent plugin update does not edit existing projects.

## Standalone releases

The remaining instructions cover the historical package in this checkout.

Multi-host coding-agent plugin for starting, building, auditing, live-debugging and shipping Tauri 2 desktop (Windows, macOS, Linux) and mobile (Android, iOS) apps that behave like native apps.

This is a **[Muro](https://github.com/acaprino/muro) plugin store**. The source of truth is **[tauri-app-builder.mp](tauri-app-builder.mp)**. It contains the editable project, source snapshot, decision records, changelog, history and generated adapters. This checkout includes **0.1.0**. Use the local package or adapter to try it before publication. Remote marketplace commands install the version published there.

## Start a desktop and mobile app

Choose the Sigrid profile for a new Sigrid application. Run from this checkout with Node 22.12+ and Rust 1.94+ plus the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for the target.

```sh
node tauri-app-builder/scripts/tauri-app-builder/skills/tauri-starter/scripts/instantiate.mjs --mode new --ui sigrid --target studio --name Studio --id app.example.studio --crate studio
cd studio
npm install
npm run build
npm run tauri -- dev
```

| Option | Result |
|---|---|
| `--ui sigrid` | React 19 and Sigrid 0.0.33. Focus list, settings, commands, desktop window theme and zoom, mobile haptics, Android Back and system bars. |
| `--ui web` (default) | Plain TypeScript diagnostics, appearance and display information, bounded native event history and a scoped opener. Supports Node 20.19+ on the 20.x line or Node 22.12+. |
| `--mode adapt` with either UI | Writes only `src-tauri/`. Follow [adaptation](tauri-app-builder/scripts/tauri-app-builder/skills/tauri-starter/references/adapt-web-app.md) to wire the existing app. An existing Tauri core is never overwritten. |

Both profiles target Tauri 2.13, Vite 8.4 and TypeScript 7. Commit the generated npm and Cargo locks in the app. Before upgrading check the target WebView, SDK and highest resolved Rust requirement. The [registry snapshot](tauri-app-builder/scripts/tauri-app-builder/skills/tauri-native-mobile/audit/versions-2026-12-12.json) and [platform table](tauri-app-builder/scripts/tauri-app-builder/skills/tauri-starter/references/native-plugins-data.md) record dated observations.

### Sigrid composition

In `src/look.ts` select a preset or a custom theme. Leave the layout to the theme or supply an independent named frame or partial `FrameDef`. In development try `/?theme=kinetic&frame=reading#settings`. `NativeRoot` accepts arbitrary children. The sample uses `ThemeShell`, with navigation driven by available space. Keep existing providers, Imago, routing and controls when adapting a host. See the [Sigrid integration guide](tauri-app-builder/scripts/tauri-app-builder/skills/tauri-starter/references/sigrid.md) for supported contracts, permissions and counterexamples.

On Android check [toolchain and insets](tauri-app-builder/scripts/tauri-app-builder/skills/tauri-starter/references/android.md) first. For new projects `npm run android:init` generates the stock activity and applies a repeatable, guarded inset integration. Inspect existing inset owners before merging in an adapted app. The Sigrid profile also syncs bar colors on Android. iOS uses the system appearance. Matching an app-specific iOS bar style requires a native host implementation.

## Install

### Claude Code

```sh
claude plugin marketplace add acaprino/tauri-app-builder
claude plugin install tauri-app-builder@tauri-app-builder
```

*(Local checkout: `claude plugin marketplace add <repo-path>` + `claude plugin install tauri-app-builder@tauri-app-builder`, or one session via `claude --plugin-dir <repo-path>/tauri-app-builder/adapters/claude-code`.)*

### OpenAI Codex

```sh
codex plugin marketplace add acaprino/tauri-app-builder
codex plugin add tauri-app-builder@tauri-app-builder
```

### Antigravity (`agy`)

```sh
agy plugin install <repo-path>/tauri-app-builder/adapters/antigravity
```

### Muro Desktop and other harnesses

- **Muro Desktop:** **Sync → Add plugin** → `https://github.com/acaprino/tauri-app-builder` (or select `tauri-app-builder.mp` locally).
- **OpenCode, Pi, Hermes (+ `hermes-mcp` for the `tauri` MCP server), VS Code Copilot:** follow `tauri-app-builder/adapters/<harness>/INSTALL.md` or extract an adapter from the `.mp` file:

```sh
muro project extract tauri-app-builder.mp --harness <harness> --out <dir>
```

If you previously installed the legacy standalone skills (`tauri-native-desktop`, `tauri-native-mobile`, `tauri-starter`, `tauri-live-debug`) or a separate `tauri` MCP server entry, disable or remove them to avoid competing routing or duplicate tools.

## Capabilities (`0.1.0`)

The coordinator routes requests by meaning across four on-demand capabilities (zero always-on session policy, zero active hooks). All 13 intents require a second review that records a challenged assumption, evidence, fixes and unverified behavior.

| Discovery entry | Capability | Covers |
|---|---|---|
| `tauri-app-builder-starter` | `tauri-starter` | Starting a new Tauri 2 app or wrapping an existing static web app for desktop and mobile from one shared `src-tauri` core with Sigrid or plain TypeScript (`instantiate.mjs`, `check-android.mjs`, Windows WebView2 recovery, least-privilege capabilities, non-null CSP) |
| `tauri-app-builder-desktop` | `tauri-native-desktop` | Phased Windows/macOS/Linux desktop audit, native baseline, Manual/Auto product choices (dialog placement, title bar/Snap Layouts, close to tray, start at login, notifications), web layer, context menus, keyboard/a11y, WebView recovery, credentials/passkeys, desktop plugins, packaging and updater |
| `tauri-app-builder-mobile` | `tauri-native-mobile` | Phased Android/iOS migration inventory, mobile baseline (insets/keyboard ownership, overscroll lock, permission chains, browser fallbacks, Android Back contract), camera/media, native Google/Firebase/Apple sign-in, deep links, geolocation, NFC/BLE, biometrics, push/exact alarms, file export, IAP, stale builds and store delivery |
| `tauri-app-builder-live-debug` | `tauri-live-debug` | Connecting debug-only `tauri-plugin-mcp-bridge`, evidence-first live WebView/IPC debugging, slice-by-slice live screen building and observable WebView acceptance verification through the `tauri` MCP server |

Open [`tauri-app-builder/GUIDE.html`](tauri-app-builder/GUIDE.html) for the offline interactive decision graph, intents, handoffs and example routes.

## MCP server (`tauri`)

Every adapter automatically registers the `tauri` MCP server (`npx -y @hypothesi/tauri-mcp-server@0.13.3`, MIT, requires Node 20+; 19 tools and 3 prompts, reviewed in `delivery.json` `server_review`). On Hermes, install the companion portable package `tauri-app-builder/adapters/hermes-mcp` beside `tauri-app-builder/adapters/hermes`.

Register `tauri-plugin-mcp-bridge` only in debug builds, bind desktop to `127.0.0.1` and keep `mcp-bridge:default` scoped to development windows. Bridge 0.13.3 declares Tauri `^2.12.2` and Rust 1.90. Check the full dependency graph. Tauri 2.13 requires Rust 1.92 and window-state 2.5.1 requires 1.94. On this server version only `ipc_monitor` needs `app.withGlobalTauri: true`. Keep it in a development-only overlay and inspect the release configuration.

## Evidence and limits

The [verification record](tauri-app-builder/scripts/tauri-app-builder/skills/tauri-starter/references/verification.md) separates current results from historical Windows and emulator runs. Both generated applications were built and exercised on Linux with WebKitGTK. Chromium covered five Sigrid themes across eight frames at desktop and mobile widths, plus a custom theme and a seven-destination drawer. Test coverage is representative. Verify additional component combinations and device behavior in the target application.

Windows x64 and Android ARM64 were cross-checked with Cargo. The inset and system bar Kotlin code was compiled separately. The Android SDK license was left unaccepted. APK, hardware, current Windows runtime, macOS, iOS, signing and installers remain unverified. The MCP stdio inventory returned 19 tools and 3 prompts. A live MCP WebView session remains unverified.

## Editing and releasing

Do not hand-edit `tauri-app-builder/`, `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json` or `releases/`. Use Muro to edit the `.mp` and regenerate them. The 0.1.0 inputs derive from `source-v0.0.1` (`f289773`) and use a local static Git snapshot embedded in the archive. There is no published tag for this new snapshot. The offline source test reconstructs its commit from `inputs/`. Use the [workflow's pinned Muro revision](.github/workflows/release.yml) and `muro project commit --packaged-inputs` when inputs are unchanged. For changed inputs update their actual Git pin and review records before rebuilding.

Pushing the archive to `main` triggers the project-store workflow. It verifies the archive, validates the catalog, rebuilds from packaged inputs, runs the unpacked tests and regenerates the store. Publication creates a GitHub Release tagged `tauri-app-builder-v<version>` with archive and checksum assets. Local build and verification do not publish anything.

## Tests

Run the local store tests with Python 3, Git and Node. The unpacked gate case runs separately.

```sh
python -m unittest discover -s tests -v
```

For the unpacked store gate, point `MURO` at the pinned Muro checkout and choose an empty output directory.

```sh
PYTHONPATH=$MURO python -m muro project unpack tauri-app-builder.mp --out <dir>
MURO_ROOT=$MURO MURO_PROJECT=<dir> python -m pytest -q tests
```

For browser checks set `STORE` to the absolute path of this checkout. From a generated plain app run `npm run build`, install `playwright-core` as a test dependency, then run `node "$STORE/tests/starter-ui.mjs"`. Set `CHROMIUM` to your Chromium executable where needed.

From a generated Sigrid app run `npm run check`, `npm run audit`, `npm run look` and `npm audit`. Start `npm run dev -- --host 127.0.0.1` and run `node "$STORE/tests/sigrid-ui.mjs"` in a second terminal in that app. The matrix reads the installed Sigrid presets. It uses simulated native IPC and Chromium touch streams. Exercise fast flings separately on a device. Chromium can consume the next tap to stop kinetic scrolling, including in plain HTML. Also run `cargo test --manifest-path src-tauri/Cargo.toml --lib` and verify the packaged executable without the dev server.

## License

MIT. See [`LICENSE`](LICENSE). Absorbed notices and licenses live in [`tauri-app-builder/NOTICE.md`](tauri-app-builder/NOTICE.md) and [`tauri-app-builder/LICENSES/`](tauri-app-builder/LICENSES/).
