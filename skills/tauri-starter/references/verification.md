# Starter update on 2026-12-22 (hidden start, Sigrid 0.0.68)

Apps generated with both profiles, built with `tauri build --debug --no-bundle` and started on Ubuntu 24.04 x64, each on its own Xvfb display (1280×800, openbox). WebKitGTK 2.52.6, Rust 1.97.0, Node 22.24.0, tauri 2.13.1, tao 0.38.0, wry 0.58.2, window-state 2.5.1. A stand-in for the desktop's settings portal said which theme the system uses. The map state of the window was read every few milliseconds and every change on screen was photographed. The machine was shared and busy: compare the two columns, not the values with your own.

| New app, dark theme | 2.5.0 | 2.7.0 |
|---|---|---|
| `--ui web`: window on screen | 0.2 s | 1.1 s |
| `--ui web`: near-white `#f6f5f4` | 0.9 to 2.5 s | never |
| `--ui web`: page drawn | 2.5 s | 2.4 s |
| `--ui sigrid`: window on screen | 0.3 s | 1.5 s |
| `--ui sigrid`: near-white `#f6f5f4` | 1.0 to 1.6 s | never |
| `--ui sigrid`: page drawn | 4.0 s | 3.5 s |

- The window appears on the page's own background and the content follows. WebKitGTK ran no animation frame while the window was hidden, so the signal came from the 250 ms timer.
- A display without a compositor shows a new window black for its first frame. This lasted 0.7 s with 2.5.0 and about 0.03 s with 2.7.0 on the quieter runs.
- No near-white frame either with the light theme (`#f7f8fb` and `#ffffff`), with a system theme changed while the window was hidden, or with a theme chosen in the app and kept for the next start.
- A page that never calls `app_ready`: the window appears after about 3.4 s on its ground.
- Second start: a window moved and resized to 760×520 comes back in its place. A state file that says maximized or full screen is restored so. All start hidden.
- The measures above come from builds made before two late changes: the page of `--ui web` tells `app_ready` its theme, and the Sigrid sample names its screens. Both final samples were built again and started, on a machine with no idle time: in the dark theme, and `--ui web` also in the light one, they appeared on the page's background as before.
- No settings portal and GTK set to dark: the window reports a light theme and the page is dark. Both final samples appeared on the dark background when the page answered within three seconds. When it took longer, the failsafe showed the window on the light one.
- Adapted apps are visible from the start as before, near-white from 0.9 to 1.5 s in the dark theme.
- Chromium with simulated native IPC: `tests/starter-ui.mjs` on the plain profile and `tests/sigrid-ui.mjs` on the Sigrid profile passed. The second covers 10 themes × 12 frames × 2 viewports, then Back, haptics, system bars, the ready signal and the colours of `ground` against the page's.
- Clean on the generated apps: type check and frontend build, `sigrid-check`, `sigrid-audit`, `npm audit`, rustfmt, `cargo clippy --lib --tests -- -D warnings` and `cargo test --lib` (5 tests for each profile). `sigrid-look` on the final sample reported one change of place of 132 ms, over its limit of 100, on a busy machine. Most runs on earlier drafts did the same there, and two on a quieter machine were clean.
- Read in the source of tao 0.38.0, not run: on Windows a hidden window that is maximized stays hidden, on macOS a theme set by the app sends no event, so the window's background keeps following the system's theme, and Android and iOS ignore `visible`.
- Not run for this version: Windows, macOS, Android, iOS, installers and release builds.

---

# Starter update on 2026-12-17 (Sigrid 0.0.54)

- Upgraded `--ui sigrid` from Sigrid `0.0.33` and manual Rust/Kotlin/Swift bridges to `@acaprino/sigrid` `0.0.54` and `tauri-plugin-sigrid` (`v0.0.54` Git tag), and added shared `src/desktop.rs` (`ICoreWebView2_11` `add_ContextMenuRequested`, Windows DWM `get_system_accent`) plus profile-scoped `web-native/ready.rs.inc` (`app_ready` compiled only for `--ui web`).
- Windows x86_64 MSVC (`x86_64-pc-windows-msvc`). Instantiated both `--ui web` and `--ui sigrid` and ran `cargo fmt --check`, `cargo clippy --lib --tests -- -D warnings` and `cargo test --lib` (9/9 unit tests passed on `--ui web` and 9/9 on `--ui sigrid` linking `tauri-plugin-sigrid` `v0.0.54` and `webview2-com` `0.39.1`), then verified the extracted `trim_menu_indices` context-menu separator helper in `desktop.rs` with `rustfmt --check` and `rustc --edition 2021 --test -D warnings` (3/3 `desktop.rs` tests passed).
- Contract suite verified Tauri 2 manifest and npm lockfile guards in `--mode adapt`, `_Cargo.toml`/`_gitignore` template protection, and idempotent Design A/B switching in `install-insets.mjs`. Live macOS, iOS and physical Android device runs remain to be verified per target application.

---

# Starter verification on 2026-12-12

The current starter was instantiated with Node 24.22.3 and Rust 1.100.1. The declared Rust floor is 1.94 from window-state, above Tauri 2.13's 1.92. Recheck transitive requirements against the resolved target. No minimum-toolchain run was made.

- npm resolved API and CLI 2.13.0, TypeScript 7.0.2 and Vite 8.4.2. Typecheck and production frontend build passed. Cargo resolved tauri and tauri-runtime-wry 2.13.0, tauri-build 2.8.0, Wry 0.58.2, webview2-com 0.39.1, opener 2.7.3, log plugin 2.10.2, single-instance 2.5.5 and window-state 2.5.1.
- Linux x64, Debian 13, WebKitGTK 2.54.0 in a local test prefix, Xvfb. Rust origin tests and `tauri build --debug --no-bundle` passed. The executable loaded embedded assets. Observed the runtime version, the refused window-state command, event history, narrow navigation and Escape.
- Chromium with simulated native IPC and inset values. Exercised 320×568 through 844×390 and 768×1024, touch and keyboard, theme switch, Back, event filtering, bounded history and disposal during listener registration. These checks cover frontend behavior.
- Windows x64 MSVC target. Cargo checked tests including the recovery module. WebView2 runtime behavior, installer, window placement and restart need Windows.
- Android. CLI 2.13 generated MainActivity and the inset step applied. Built the Rust arm64 library with NDK r29. Compiled the inset body in isolation with Kotlin and AndroidX Core 1.17.0. The CLI template uses SDK 37, AGP 9.5.2, Gradle 9.9.2 and Kotlin 2.2.10. Gradle required Android SDK license acceptance for its requested packages. No APK, device, OEM, keyboard or predictive Back result.
- Apple. No Xcode, macOS or iOS build or runtime observation. No MCP-controlled device session.

## Sigrid 0.0.33

- Generated the Sigrid profile and resolved the published release tarball. Sigrid check, audit and look passed. Look covered two pages at two widths and two schemes. npm audit reported no known vulnerabilities in either generated app. Vite reports a large initial Sigrid chunk. Icon packs load on demand.
- Chromium against Vite, Android and Linux IPC simulated. All 5 built-in themes × 8 frame presets × 2 viewports passed the light and dark navigation, overflow and draft preservation checks. Exercised list selection, a command overlay, Back, confirmed exit, Android bar payloads, haptic calls, desktop zoom, narrow resizing, browser and simulated iOS paths and CSS safe areas. This exercises representative components. Also verified a separate custom theme derived from Margin, Tabler glyphs, a rail override and seven destinations. A narrow touch view switched to a drawer and preserved the draft through Settings and Back. Additional custom component compositions require their own tests.
- Linux WebKitGTK executable loaded the embedded Sigrid app and switched to Settings by keyboard, then to bottom navigation at a narrow width. Three Rust tests passed. Windows x64 test code and Android ARM64 library code passed Cargo checks. Generated a stock Android activity and compiled its new Kotlin members in isolation. No Gradle APK, real Android bridge, physical haptics, iOS or Windows runtime verification. Both profiles passed rustfmt and Clippy on Linux with cross-target lint checks for Windows x64 and Android ARM64. The Windows build script warned that GNU is unsupported for the MSVC target. No Windows linking or execution was attempted.

---

# Historical verification of the previous starter (2026-11-22)

What was run, on what, and what was not. Date: 2026-11-22. A result here is an observation on one machine, not a guarantee for other versions: compare the lockfile of your own project.

## Machine and versions

- This record has two parts: the first runs (new app, Android, adapt) used the template before the WebView2 recovery was added; the recovery was then tested on its own scratch app, and its Android build is listed below.
- Windows 10.0.26200 Home (x86_64), WebView2 runtime 157.0.4341.60, Visual Studio Build Tools 2022.
- Rust 1.99.1, Node 24.14.1, JDK 17.0.19. These are the only versions run. The floors the docs state (Rust 1.90, Node 20.19 or 22.12) come from the packages' metadata and were not run.
- Crates as resolved by `Cargo.lock`: tauri 2.12.7, tauri-build 2.7.6, tauri-runtime-wry 2.12.5, wry 0.57.3, webview2-com 0.39.1, tauri-plugin-log 2.10.2, tauri-plugin-opener 2.7.3, tauri-plugin-single-instance 2.5.5, tauri-plugin-window-state 2.5.0. The plugin map lists window-state 2.5.1; that release was not on crates.io on this date, so the template asks for `2.5`.
- npm as resolved: @tauri-apps/cli 2.12.6, @tauri-apps/api 2.12.5, vite 8.3.8, typescript 5.9.3.
- Android: Gradle 9.6.1, Android Gradle plugin 9.3.1, Kotlin 2.2.10, compile and target SDK 37 (platform installed by Gradle), minSdk 24, build-tools 36.0.0, NDK 28.2.13676358, emulator 37.3.10, system image Android 16 (API 36) Google APIs x86_64, run headless (`-no-window`, software GPU) with Windows Hypervisor Platform acceleration.

## New app

| Check | Result | Note |
|---|---|---|
| Instantiate, `npm install`, `tauri dev` opens a window on Windows | passed | |
| Page shows "Running on windows" | passed | |
| Granted plugin call (opener) | passed | `opener: allowed` |
| Plugin call not granted | passed | refused with the ACL message |
| Opener scope | passed on Windows | `https://tauri.app` allowed, `https://example.org` refused with `Not allowed to open url`; the Android capability file has the same scope; the Windows build validated both files, but the Android app was not re-run |
| Packaged origin | passed on Windows | `http://tauri.localhost` (also seen on Android) |
| Navigation guard on an external link | passed | the window stays on the app and the log line is written; the browser opening was not seen on Windows (on Android Chrome started) |
| A request to the app's own origin from a packaged build | passed after a fix | the first policy blocked it (`connect-src` had no `'self'`), the corrected one allowed it |
| Log lines | passed | on the terminal in dev |
| Window size and place restored after a restart | passed | dev run and packaged build |
| Single instance | passed | second launch exits, the minimized first window comes to the front |
| CSP blocks a script created at run time | passed in the packaged build | `tauri dev` does not enforce it on the dev server's page |
| Packaged build without bundling, run without the dev server | passed | `tauri build --no-bundle` |
| Installers and bundles | not run | |
| WebView2 recovery: renderer killed | passed | the page returned in about 1 s with the same app process, in the debug and the packaged app; the test instance had its own WebView2 data folder and only its own processes were stopped |
| WebView2 recovery: reload limit | passed | the fourth kill within a minute was not reloaded, the log says the limit is reached and the engine's error page stays |
| WebView2 recovery: browser process killed | passed on the packaged app | the app restarted with a new process id and showed the page; one app process afterwards |
| Normal close after the recovery code is installed | passed | no restart, no process left |
| Recovery unit tests | passed | five tests on the decisions and the retry limit (`cargo test --lib`, Windows) |
| Recovery on a navigation failure, an unresponsive renderer, frames, other windows | not covered | |

## Android

| Check | Result | Note |
|---|---|---|
| Toolchain check script | passed | unit tests, and run on this machine with and without the variables |
| `android init --skip-targets-install`, x86_64 debug APK | passed | 133.9 MB, native code x86_64 only, minSdk 24 |
| Install and run on the emulator | passed | page below the status bar, origin `http://tauri.localhost/` |
| Granted call, refused call, navigation guard, CSP, log in logcat, Back closes the app | passed | the refused call says `Plugin not found` (desktop-only plugin) |
| DevTools through `adb forward` | passed | used to drive the page |
| `tauri android dev` with Vite on `TAURI_DEV_HOST` | not verified | Gradle finished, the CLI never installed or started the app, three tries |
| x86_64 debug APK of the revision with the WebView2 recovery | built, not run | 133.8 MB; the recovery code is Windows-only and compiles out on Android, so only the build was repeated |
| `aarch64` debug APK | built, not run | native code arm64-v8a only, 133.4 MB; nothing arm64 was available to run it on |
| A physical phone | not run | none was connected |
| Release or bundle build, signing | not run | |
| Target SDK 37 behavior | not observed | the emulator ran API 36 |
| `tauri icon` for Android, backup rules in the manifest, a Back handler | not run | added to `android.md` from documentation; "Back closes the app" above is the template's default, not a decision |

## Adapt

| Check | Result | Note |
|---|---|---|
| Detection on five fixtures | passed | existing Tauri with pnpm, non-root base path, server-rendered Next.js, remote origins, service worker |
| Script refuses an existing `src-tauri` | passed | exit 3, nothing written |
| Vite plus React sample with a history router | passed | window on Windows (dev and packaged), debug APK on the emulator, a route loaded directly |
| The sample's own dev and build scripts afterwards | passed | same output file list and the same hashed file name |
| Remote origins loaded or blocked at run time | not run | the origins were only listed |
| Real installs with pnpm, yarn or bun | not run | |

## Not covered

macOS, Linux and iOS targets; custom title bars, tray, notifications, deep links, updater and sign-in (see `tauri-native-desktop` and `tauri-native-mobile`).
