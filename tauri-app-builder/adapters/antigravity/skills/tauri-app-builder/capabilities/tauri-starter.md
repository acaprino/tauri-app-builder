---
id: tauri-starter
role: project-scaffold
when: —
after: []
resumable: true
outputs: ["tauri_core_scaffold"]
checks: ["core_instantiated", "windows_run_or_pending", "adapt_diff_approved", "android_toolchain_checked"]
intent_checks: {"tauri.new-app": ["core_instantiated", "windows_run_or_pending"], "tauri.adapt-web-app": ["core_instantiated", "adapt_diff_approved", "windows_run_or_pending"], "tauri.android-starter": ["android_toolchain_checked"]}
check_conditions: {"windows_run_or_pending": "The host machine can run Windows npm install and tauri dev/build; otherwise record pending verification.", "adapt_diff_approved": "Existing host web project files (dev server host, base path, or service worker toggle) require edits."}
intents: [{"id":"tauri.new-app","description":"Start a new Tauri 2 app for Windows and Android from an empty directory with one shared src-tauri core, least-privilege platform capabilities, non-null CSP, Windows WebView2 recovery and a minimal HTML/TypeScript frontend.","excludes":["Wrapping an existing web application","Auditing or customizing native desktop/mobile features on an already initialized Tauri app","Visual design or UI framework setup","Tauri 1 or Tauri 3"]},{"id":"tauri.adapt-web-app","description":"Wrap an existing static web application in Tauri 2 by running read-only project detection (package manager, static output, router, base path, service worker, remote origins), instantiating only src-tauri and showing diffs before editing host project files.","excludes":["Starting a brand new app from an empty directory","Projects that already have src-tauri or @tauri-apps/cli","Server-rendered apps without static export","Visual restyling or web-only changes"]},{"id":"tauri.android-starter","description":"Verify the Android toolchain (read-only, never installing it), run tauri android init --skip-targets-install, build a debug APK and install/run it on an emulator or device for a starter Tauri 2 app.","excludes":["Installing JDK, Android SDK, NDK or Rust Android targets automatically","Mobile permissions, insets/keyboard, Back contract, native plugins or Play Store/App Store release (handled by tauri-native-mobile)","iOS builds"]}]
tools: [{"name":"node-instantiate","purpose":"Executes <package_root>/scripts/tauri-app-builder/skills/tauri-starter/scripts/instantiate.mjs with Node; reads packaged template assets (including starter icons) and writes src-tauri/ (and minimal frontend in --mode new) into the target directory, refusing to overwrite existing files (exit 3).","required":true},{"name":"node-check-android","purpose":"Executes <package_root>/scripts/tauri-app-builder/skills/tauri-starter/scripts/check-android.mjs with Node; read-only check of JDK, ANDROID_HOME, SDK platform, build-tools, adb, NDK_HOME and rustup Android targets; installs nothing.","required":false},{"name":"shell","purpose":"Checks rustc (>=1.90) and node (>=20.19 or >=22.12), installs project dependencies with the detected package manager, runs project-pinned tauri dev/build/android commands and adb.","required":true},{"name":"filesystem","purpose":"Inspects existing web project files during adapt detection and applies approved edits to tauri.conf.json, package.json and host build config.","required":true}]
hooks: []
conflicts: []
---

# Tauri Starter

## Behavior

Start a Tauri 2 app for Windows and Android from one shared `src-tauri` core (adding no visual layer or UI framework), or check and run its Android starter build. Open `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/SKILL.source.md` and the specific reference needed for the task:

- **New app** (`tauri.new-app`): open `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/references/new-app.md` and `wiring.md`. Check `rustc --version` (>=1.90) and `node --version` (>=20.19 or >=22.12); stop at the first missing tool. Decide product name, reverse-DNS identifier and lowercase kebab-case crate name, run `node <package_root>/scripts/tauri-app-builder/skills/tauri-starter/scripts/instantiate.mjs --mode new --target <dir> --name "<Product Name>" --id <identifier> --crate <crate-name>`, install project deps (`npm install`, pinning `@tauri-apps/cli` per project, never relying on a global CLI), and run the Windows verification checks (`npm run tauri -- dev`, capability grant/deny, navigation guard, window state, single instance, WebView2 recovery, `tauri build --no-bundle`).
- **Wrap an existing web app** (`tauri.adapt-web-app`): open `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/references/adapt-web-app.md`. Run the 7-point read-only detection first (existing Tauri, package manager, dev/build scripts and output dir, static output requirement, router/base path, service worker, remote origins). Stop on existing `src-tauri/` or non-static server output. Ask before widening CSP/navigation guard/capabilities for remote origins, switching non-root base path (`TAURI_ENV_PLATFORM`), or disabling a service worker for Tauri builds. Instantiate with `--mode adapt`, wire `tauri.conf.json` and `package.json`, show a diff and require explicit user approval before editing existing host files (such as `TAURI_DEV_HOST` in dev config), and verify the browser `dev`/`build` path still works unchanged.
- **Android starter** (`tauri.android-starter`): open `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/references/android.md`. Always run `node <package_root>/scripts/tauri-app-builder/skills/tauri-starter/scripts/check-android.mjs` first; if exit code 1, report each missing item and stop without installing anything. Run `tauri android init --skip-targets-install`, build the debug APK (`--target x86_64` for emulator or `aarch64` for phone), install/run via `adb`, and flag the three shipping defaults (launcher icon, `android:allowBackup`, Back closing app) and the unverified status of `tauri android dev` and Android insets (`tauri-native-mobile` owns those).

## Specifics

- Core includes desktop-only `single-instance` and `window-state` under `#[cfg(desktop)]`, logging, scoped `opener` with navigation guard, non-null `csp`/`devCsp`, and Windows `WebView2` `ProcessFailed` recovery (`src/recovery.rs`: max 3 renderer reloads/minute, browser-process restart while window exists).
- System title bar stays the default; dialog placement, title bar, close/tray, notifications, updater and mobile permissions/insets are handed off to `tauri-native-desktop` and `tauri-native-mobile`. Check `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/references/native-plugins-data.md` before adding plugins, and `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/references/verification.md` for what was and was not run.
- Never bypass `instantiate.mjs` exit 3 by deleting user files. Never run a global `tauri` CLI.

## Output handoff

Return `tauri_core_scaffold` as a JSON string summarizing mode (`new`, `adapt`, or `android`), target path, product name, identifier, crate name, written/edited files, detected package manager/remote origins, toolchain check result and pending verifications. Submit outputs and checks through the coordinator `step` or `record` command with the returned `map_id` and `capability`. Never edit `<state_dir>/map.md` or `<state_dir>/state.json` directly.

## Checks

- `core_instantiated`: `instantiate.mjs` exited 0 without overwriting existing files, and `src-tauri/` (plus minimal frontend for `new`) is wired to project-pinned `@tauri-apps/cli`.
- `windows_run_or_pending`: Windows `tauri dev` / `tauri build --no-bundle` checks (and browser-path parity for `adapt`) ran with observed output, or are explicitly recorded as pending when not on Windows.
- `adapt_diff_approved`: Every edit to pre-existing host web files and any CSP/base-path/service-worker change was shown as a diff and explicitly approved by the user before applying.
- `android_toolchain_checked`: `check-android.mjs` ran before any Android command; missing items stopped the flow without automatic toolchain installation, or APK build/install results and unverified items were recorded.

## Sources

- Source: tauri-app-builder (release `source-v0.0.1`, commit `f289773f346d66e27d04dea604757b58951c6230`, MIT)
- Files: `skills/tauri-starter/SKILL.md`, `skills/tauri-starter/references/{new-app,adapt-web-app,android,wiring,verification,native-plugins-data}.md`, `skills/tauri-starter/scripts/{instantiate.mjs,check-android.mjs}`, `skills/tauri-starter/assets/{core,web}/**` (including MIT placeholder icons in `assets/core/icons/*` declared in `media_paths`).
- Skill-to-intent mapping: `tauri-starter` splits into `tauri.new-app`, `tauri.adapt-web-app` and `tauri.android-starter`.
- Adaptation: `instantiate.mjs` resolves `../assets` relative to its own packaged path, so running it from `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/scripts/instantiate.mjs` works unchanged.
- Relations: complementary with `tauri-native-desktop` (order: `tauri-starter` then `tauri-native-desktop`, handoff via `tauri_core_scaffold` read by `tauri-native-desktop`); complementary with `tauri-native-mobile` (order: `tauri-starter` then `tauri-native-mobile` for Android insets, permissions, Back contract and release); complementary with `tauri-live-debug` (order: `tauri-starter` then `tauri-live-debug` once running in dev).
