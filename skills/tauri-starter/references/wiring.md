# Wiring: what the core contains and in what order

The core is `src-tauri/`. This page describes the shared core and the default diagnostics profile. [Sigrid](sigrid.md) registers `tauri-plugin-sigrid` at the tag from the Sigrid tarball in `package.json` and mobile `tauri-plugin-haptics` for desktop zoom and window theme, mobile feedback, Android Back, safe-area insets and system bar synchronization. Sigrid and adapted apps omit the demo URL grant. This is the order in which it is put together and what each part is for.

## 1. Rust, once at start (`src/lib.rs`, function `run`)

1. `main.rs` only calls the library's `run`; the `#[cfg_attr(mobile, tauri::mobile_entry_point)]` attribute on `run` is what lets Android and iOS start the same code.
2. Desktop-only plugins are added first and only under `#[cfg(desktop)]`: single instance (it must be the first plugin registered, so a second launch focuses the first window) and window state (size and place survive a restart). Window state runs without its `VISIBLE` flag: with the default flags the plugin shows a hidden window as soon as it is created. Their crates sit in the Cargo target table that excludes Android and iOS, because those plugins have no mobile support.
3. Logging, the opener and the navigation guard follow on every platform. Only the current local app origin may navigate. The defaults are `tauri://localhost` on Linux and Apple, `http://tauri.localhost` on Windows and Android, or the configured development origin under `tauri dev`. If changing `useHttpsScheme` or `androidTauriProtocolHostname`, update the exact origin and tests. External navigation is denied. Route intentional user actions through the scoped opener command. Review redirects and new windows when adapting a site.
4. `platform_name` and `get_system_accent` (`#rrggbb` from Windows DWM in `src/desktop.rs`) are available on all profiles. The plain web profile also exposes `app_ready`, with which the page shows the hidden window and says whether it is dark (in Sigrid, `tauri-plugin-sigrid` provides `plugin:sigrid|app_ready`). The page's answer matters on Linux: without a settings portal the window reports a light theme whatever the page draws.
5. On desktop, `setup` calls `desktop::install` (`src/desktop.rs`: disables WebView2 browser accelerator keys and filters WebView2's context menu via `ICoreWebView2_11` to editing commands in release builds on Windows). When `main` starts hidden (`visible: false`), `setup` gives it the page's background in the current theme and follows theme changes (on macOS only the system's, because tao 0.38.0 sends no event for a theme that the app sets), then starts a failsafe that shows the window after 3 seconds if the page never calls `app_ready`. The two colours, light and dark, are in `ground`: change them together with the page's. On Windows, `setup` also calls `recovery::install` (`src/recovery.rs`, see section 6).

## 2. Capabilities (`capabilities/`)

One file per platform family in the base core: `desktop.json` for Windows, macOS and Linux, `mobile.json` for Android and iOS. In `--mode new --ui web`, each grants the main window `core:default` (the standard baseline) and one scoped permission, `opener:allow-open-url` for `https://tauri.app` only, which is what the demo button uses; Sigrid and adapted apps omit that URL grant. The Sigrid profile adds `sigrid-desktop.json`, `sigrid-mobile.json` and Android-only `sigrid-back.json` with least-privilege `sigrid:allow-*` and `haptics:allow-*` grants. A capability cannot grant an Android or iOS runtime OS permission; see `tauri-native-mobile`.

## 3. Content Security Policy and Window Defaults (`tauri.conf.json`)

`csp` is a real policy, never null. `devCsp` is the same plus `ws:` so the Vite reload socket works in development; it is not used by packaged builds. The main window sets `allowLinkPreview: false`, `disableInputAccessoryView: true` (hiding Safari's keyboard accessory bar on iOS) and `scrollBarStyle: "fluentOverlay"`. In a new app it also sets `visible: false`, so the window appears on the page's own background instead of flashing white. An adapted app has no such key and its window is visible from the start, because its page does not call `app_ready`. Android and iOS ignore the key (read in tao 0.38.0). Widen the CSP only for origins the user names. Check the policy on a packaged build, because `tauri dev` does not enforce it on the dev server's page.

## 4. The page (`src/main.ts`, `index.html`)

The framework-free sample uses system appearance, one bounded pane, responsive navigation and a 50-entry local event list. The page calls `app_ready` with its theme after two animation frames, or after 250 ms where a hidden WebView runs none, and does not wait for any other native call. The frontend reads versions and platform via IPC, listens to the current window and releases late listeners on disposal. The desktop permission probe matches Tauri 2 debug and release ACL denials so missing plugins or broken IPC remain inconclusive. `vite.config.ts` binds to `TAURI_DEV_HOST` for device development.

One shell owns CSS safe areas (`--safe-top|right|bottom|left` falling back to `env(safe-area-inset-*)`). For Android on `--ui web`, run the [post-init step](android.md) to fit bars, cutout and IME natively (Design A) or inject `--safe-*` variables behind transparent bars (Design B). On `--ui sigrid`, `tauri-plugin-sigrid` owns Android and iOS insets automatically.

## 5. What is not here

Updater, tray, notifications, deep links, sign-in, a custom title bar and dialogs. Each is a decision for `tauri-native-desktop` or `tauri-native-mobile`; check their references and the plugin map before adding one.

On Android the generated project also keeps three defaults the core does not change: Tauri's launcher icon, data backup switched on, and system Back at the root (in `--ui web`). `android.md` section 3 says what to do about each.

Failed navigations, an unresponsive renderer, frames and windows other than `main` are not covered by the recovery in section 6; see the recovery reference of `tauri-native-desktop` for them.

## 6. WebView2 recovery (Windows, `src/recovery.rs`)

Without it, a WebView2 renderer that dies leaves the engine's own error page on screen and the app never recovers. The module registers a `ProcessFailed` handler on the main window's WebView2 (`webview2-com`, a Windows-only dependency whose version must match the one `tauri` resolves) and decides by the kind of failure:

- Renderer exited: reload the page, at most three times per minute. After that the engine's error page stays and the log says why, so a page that crashes at once does not reload forever.
- Browser process exited: restart the app, but only while the window still exists, because a normal exit also ends that process. A restart loses in-memory state; an app with unsaved work must persist it first.
- Anything else: logged only.

The handler copies what it needs and returns, and the reload or restart runs from another thread after a short delay, as WebView2 requires of its callbacks. The decisions and the retry limit have unit tests (`cargo test --lib` in an instantiated project, on Windows). To prove the whole thing on a real app, give the app its own WebView2 user-data folder with `WEBVIEW2_USER_DATA_FOLDER`, then stop only the processes whose command line carries that folder: the one with `--type=renderer` (the page must come back and the log shows the reload), and the one without a `--type` (the app must restart with a new process id). Never stop every `msedgewebview2.exe`: other applications use it.
