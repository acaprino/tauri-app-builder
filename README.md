# Tauri App Builder

Multi-host coding-agent plugin for starting, building, auditing, live-debugging and shipping Tauri 2 desktop (Windows, macOS, Linux) and mobile (Android, iOS) apps that behave like native apps.

This repository is a **[Muro](https://github.com/acaprino/muro) plugin store**. The single source of truth is **[`tauri-app-builder.mp`](tauri-app-builder.mp)**, which carries the Muro package, the source inputs pinned to tag `source-v0.0.1` (`f289773`), decision records, history, changelog and the built adapters for every supported host. `tauri-app-builder/`, `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json` and `releases/` are generated from `tauri-app-builder.mp` on release.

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

## Capabilities (`0.0.2`)

The coordinator routes requests by meaning across four on-demand capabilities (zero always-on session policy, zero active hooks):

| Discovery entry | Capability | Covers |
|---|---|---|
| `tauri-app-builder-starter` | `tauri-starter` | Starting a new Tauri 2 app or wrapping an existing static web app for Windows and Android from one shared `src-tauri` core (`instantiate.mjs`, `check-android.mjs`, Windows WebView2 recovery, least-privilege capabilities, non-null CSP) |
| `tauri-app-builder-desktop` | `tauri-native-desktop` | Phased Windows/macOS/Linux desktop audit, native baseline, Manual/Auto product choices (dialog placement, title bar/Snap Layouts, close to tray, start at login, notifications), web layer, context menus, keyboard/a11y, WebView recovery, credentials/passkeys, desktop plugins, packaging and updater |
| `tauri-app-builder-mobile` | `tauri-native-mobile` | Phased Android/iOS migration inventory, mobile baseline (insets/keyboard ownership, overscroll lock, permission chains, browser fallbacks, Android Back contract), camera/media, native Google/Firebase/Apple sign-in, deep links, geolocation, NFC/BLE, biometrics, push/exact alarms, file export, IAP, stale builds and store delivery |
| `tauri-app-builder-live-debug` | `tauri-live-debug` | Connecting debug-only `tauri-plugin-mcp-bridge`, evidence-first live WebView/IPC debugging, slice-by-slice live screen building and observable WebView acceptance verification through the `tauri` MCP server |

Open [`tauri-app-builder/GUIDE.html`](tauri-app-builder/GUIDE.html) for the offline interactive decision graph, intents, handoffs and example routes.

## MCP server (`tauri`)

Every adapter automatically registers the `tauri` MCP server (`npx -y @hypothesi/tauri-mcp-server@0.13.2`, MIT, requires Node 20+; 19 tools and 3 prompts, reviewed in `delivery.json` `server_review`). On Hermes, install the companion portable package `tauri-app-builder/adapters/hermes-mcp` beside `tauri-app-builder/adapters/hermes`.

The target Tauri 2 app must register `tauri-plugin-mcp-bridge` strictly behind `#[cfg(debug_assertions)]` (requires Tauri 2.12.2+ within 2.12.x and Rust 1.90+), bind `127.0.0.1` on desktop (`Builder::new().bind_address("127.0.0.1").build()`), and enable `app.withGlobalTauri: true` + `mcp-bridge:default` only in dev.

## Limits

The desktop and mobile references are sourced decision guides (not compiled or executed across every platform/device; Tauri 1 and Tauri 3 are not covered). The `tauri-starter` template was verified on Windows and an Android 16 emulator within the limits recorded in `tauri-app-builder/scripts/tauri-app-builder/skills/tauri-starter/references/verification.md`. The `tauri` MCP server connected on Windows with 19 tools and 3 prompts (2026-11-22), without driving a live app; native OS frame, OS dialogs, tray, notifications after exit, installers and task switcher remain manual checks on the installed package.

## Editing and releasing

Do not edit `tauri-app-builder/`, `.claude-plugin/marketplace.json`, `.agents/plugins/marketplace.json` or `releases/` by hand: the next release regenerates them from `tauri-app-builder.mp`.

To update the plugin, edit the `.mp` project in Muro and release it:

```sh
muro project release tauri-app-builder.mp
```

Pushing `tauri-app-builder.mp` to `main` triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which calls Muro's `project-store.yml@muro-v1.0.0`: it verifies the archive, validates the catalog, checks pinned sources, runs `tests/` on the unpacked project, regenerates the store and publishes the GitHub Release `tauri-app-builder-v<version>` with `.mp`, `.zip` and `.sha256` checksums.

## Tests

Run the local store tests (Python 3 standard library):

```sh
python -m unittest discover -s tests -v
```

Run the unpacked project-store gate tests (same as GitHub Actions `project-store.yml`):

```sh
PYTHONPATH=$MURO python -m muro project unpack tauri-app-builder.mp --out <dir>
MURO_ROOT=$MURO MURO_PROJECT=<dir> python -m pytest -q tests
```

## License

MIT. See [`LICENSE`](LICENSE). Absorbed notices and licenses live in [`tauri-app-builder/NOTICE.md`](tauri-app-builder/NOTICE.md) and [`tauri-app-builder/LICENSES/`](tauri-app-builder/LICENSES/).
