---
name: tauri-starter
description: "Use when starting a new Tauri 2 app, or wrapping an existing web app in Tauri 2, for desktop and mobile: it adds one shared src-tauri core with least-privilege capabilities, a responsive diagnostics shell or a Sigrid desktop and mobile profile and a check of the Android toolchain, then hands over to tauri-native-desktop and tauri-native-mobile. Not for auditing an existing Tauri app or for visual design."
---

# Tauri Starter

Start a Tauri 2 app that runs on desktop (Windows, macOS, Linux) and mobile (Android, iOS) from one shared `src-tauri` core, either as a new app or by wrapping an existing web app. After the start, `tauri-native-desktop` owns desktop behavior and `tauri-native-mobile` owns mobile behavior. The default project uses plain HTML, CSS and TypeScript with system appearance, touch controls and a live event list.

For the Sigrid profile start with [sigrid.md](references/sigrid.md). Use `--ui sigrid` for Sigrid. Preserve existing providers, components, themes, frames and navigation on desktop and mobile.

## Pick the path

- **New app**, from an empty directory: [new-app.md](references/new-app.md). The part of the core each file is for: [wiring.md](references/wiring.md).
- **Existing web app**, to wrap in Tauri: [adapt-web-app.md](references/adapt-web-app.md).

Both paths use the same core. The default new-app path also adds a responsive diagnostics shell with plain HTML and TypeScript; the adapt path leaves the host app's frontend alone and edits its files only after the user approves a shown diff.

## The core

- One `src-tauri` for desktop and mobile: desktop-only dependencies behind `cfg` and target-specific tables, platform-scoped capabilities, a Content Security Policy that is not null.
- Included native services: window state, single instance, an opener with a navigation guard, logging, desktop WebView2 shortcut/context-menu guard and Windows system accent (`src/desktop.rs`), and on Windows recovery of the WebView (`src/recovery.rs`: a dead renderer is reloaded within a limit, a dead browser process restarts the app). The Sigrid profile also registers `tauri-plugin-sigrid` and mobile `tauri-plugin-haptics`. Everything else (updater, tray, notifications, deep links, sign-in) belongs to the two native skills.
- The system title bar stays the default. Title bar, close behavior, dialog placement and notification delivery are the choices `tauri-native-desktop` asks the user to make.
- Pin the Tauri CLI per project as an npm dev dependency and run it with `npm run tauri -- ...`; never rely on a global CLI.

## Where it compiles

Compile and test in CI. `tauri dev`, `tauri build`, `tauri android build`, `tauri ios dev` and `cargo` all compile on the user's computer, so the steps in the reference pages that use them run there only when the user asks for it. Otherwise build the same target in a workflow, hand over its artifact and mark the checks that need a window or a device as not run.

## Before any mobile step

For Android run the toolchain check in [android.md](references/android.md) (`scripts/check-android.mjs`): JDK, SDK platform, build-tools, NDK, the Rust Android targets, `ANDROID_HOME`, `NDK_HOME` and `adb`. When something is missing, name it and stop. This skill never installs the Android toolchain; setup is described in `tauri-native-mobile`. Check only the requested ABI when relevant. For iOS on macOS see [ios.md](references/ios.md).

## Hand-off

When the app gets its first workflow, use `tauri-ci`, so the first cache already matches the build. Once the app starts, move to `tauri-native-desktop` for windows, dialogs, frame, notifications and packaging, and to `tauri-native-mobile` for permissions, capture, sign-in, builds and store delivery. Choose plugins from [references/native-plugins-data.md](references/native-plugins-data.md): check the target platform columns before adding one. What was run to prove the starter, and what was not: [verification.md](references/verification.md).
