# Changelog

One section per released version of the plugin, matching `version` in `.claude-plugin/plugin.json`.

## 2.8.3

- The Sigrid starter uses 0.0.87 for both the React interface and the native Tauri plugin. New apps and existing web apps wrapped with the Sigrid profile use the same release.

## 2.8.2

- The Sigrid starter uses 0.0.83 for both the React interface and the native Tauri plugin. New apps and existing web apps wrapped with the Sigrid profile use the same release.

## 2.8.1

- Compare CPU usage alongside resident RAM and private commit for the app, WebView2, helpers and the whole process tree. Each capture uses its actual duration, with 100% representing one busy logical core.
- The Windows profiling guide explains how to retry a failed WebView2 memory change and restore Normal before reopening a window. It includes separate measurements for minimized and hidden windows across nine launches with WebView2 Normal, Low and Servo on a Windows Server VM.

## 2.8.0

### Windows profiling

- Open the [Windows process monitor](README.md#profile-a-running-windows-app) with `/tauri-app-builder:profile monitor` in Claude Code or `$tauri-profile monitor` in Codex. Choose a process or supply its PID. Pause, resume or switch targets while the app stays running.
- The new `tauri-profile` skill and Claude Code `/tauri-app-builder:profile` command measure a running Tauri or Rust app. The PowerShell sampler separates the host, WebView2 and other child processes using Windows performance counters.
- The profiler defaults to a read-only investigation. Use `fix` to trace a reproducible cause, change the relevant code and check the same workload again.
- Compare private RAM and commit across builds in the same window state. Delayed sampling gives the app time to regain focus. The comparison flags process changes and the memory guide covers WebView2 activity, background work and responsiveness after restore.
- The [WebView2 and Servo example](skills/tauri-profile/references/memory.md#webview2-and-servo-on-windows) reports private RAM and commit across nine hidden-window launches. The test app used Servo only for the comparison.

### Starter skill

- The `--ui sigrid` starter now uses Sigrid 0.0.77.

## 2.7.0

### Starter skill

- A new app opens without a white flash, with `--ui web` and with `--ui sigrid`. On desktop its window starts hidden, takes the page's own background in the light or dark theme and appears when the page says that it is ready, or after three seconds if it does not. With `--ui web` the page also says which theme it draws, because a Linux desktop without a settings portal reports light. The two colours are in `ground` (`src-tauri/src/lib.rs`): change them together with the page's.
- The window-state plugin no longer decides whether the window is visible: with its default flags it showed the hidden window at once. Size, position and the maximized state are kept as before.
- An adapted app stays visible from the start, because its page does not call `app_ready`. The adapt and Sigrid pages say how to give it the same start.
- The `--ui sigrid` profile uses Sigrid 0.0.68 (it was 0.0.54). The sample adds the Omakase icon pack and holds its screens in `Places`, each with a heading, so that a change of place never opens on a blank frame.
- Three helpers that only Windows uses are compiled only there, so a build on Linux or macOS no longer warns about them.
- Run on Linux with both profiles. Windows, macOS, Android, iOS and installers were not run for this version: see the skill's verification record.

### Desktop skill

- The frame guide names two things that defeat a hidden start: the window-state plugin's default flags, and a page that waits for an animation frame which a hidden WebView does not run.
- It no longer says that the window's color cannot show through the web view on macOS: wry does that since 0.56.0.

### Mobile skill

- The skill says what its audit records cover: its own documentation and examples, not the application you work on.

## 2.6.0

### CI skill

- New `tauri-ci` skill for slow or wasteful CI builds of Tauri and Rust apps, with two modes: `optimize` measures the runs, removes one cause at a time and proves it with two runs on the same ref; `verify` checks workflows, Cargo profiles and Dockerfiles and changes nothing.
- `references/build-speed.md`: eleven guidelines with recipes for GitHub Actions, Cargo, Docker and Vitest, each with how to tell that it applies and how to prove it.
- `scripts/ci-report.mjs` reads the runs through `gh` and prints minutes, crates compiled, cache state, cores and parallel Cargo jobs for each job. It starts no run and writes no file.
- New command `/tauri-app-builder:ci <optimize | verify>`.
- Builds and tests run in CI; on the user's computer only when they ask for it, `tauri dev` included. The starter, live debug, packaging and mobile build texts say so, and the CI texts point to the skill.

## 2.5.0

### Starter skill

- Tauri 2.13, Vite 8.4 and TypeScript 7. The plain profile ships responsive navigation, system appearance, scoped native actions and an event history.
- New `--ui sigrid` profile: a React 19 workspace on Sigrid 0.0.54 with `tauri-plugin-sigrid` (`v0.0.54`) and `tauri-plugin-haptics`. `npm run android:init` and `npm run ios:init` need no patch afterwards.
- A shared `src/desktop.rs` filters the WebView2 shortcuts and context menu on Windows and reads the system accent. Older WebView2 runtimes keep their default menu and log a warning.
- Adapt mode refuses incompatible or ambiguous Tauri API and CLI versions before it writes a file, checks the npm resolution and keeps the host's code.
- The Android inset installer runs after `android init`, is idempotent and switches between the two inset designs.
- The unexpanded templates are named `_Cargo.toml` and `_gitignore`, so Cargo and npm leave them alone.
- New iOS and Sigrid references.

### Desktop and mobile skills

- New interaction guides for desktop and mobile.
- Android and iOS Back: which sub-pages and overlays own a history entry, and what stays right after a reload.
- Device consent: native and app-owned prompts, scoped to the trusted origin, window and resource.
- Pull to refresh with the Sigrid profile is `ScrollArea onRefresh`.

### Live debugging

- The `tauri` MCP server is pinned to `@hypothesi/tauri-mcp-server` 0.13.3.

### Repository

- One `skills/` tree for every host, with manifests for Claude Code, Codex and Gemini CLI. See the README for the install steps of each host.
- The desktop, mobile and starter skills each carry the plugin table again, so a skill folder works wherever a host copies it.
- The skill validators are gone. `python -m unittest discover -s tests` runs the starter's tests.

## 2.4.0

### Mobile skill

- Android Back as part of the native baseline: close what is on top, then a second press at the root to leave, with `onBackButtonPress` on Android and history entries on the web; the listener that survives a page reload, and the capability it needs. Not run on a device.
- Android defaults to decide before shipping: backup and device transfer, the source of the target SDK, the version code fields, user CAs and cleartext for a server the user names.
- Reminders a server decides: push, or a foreground service with an open connection, with the service-type limits.
- Signing and 16 KB alignment when the artifact is signed after Gradle, per-ABI artifacts, and an emulator job for the built APK.
- New reference for Android insets and keyboard, in four parts. Guidelines: one owner per inset, two designs (native padding by default, measured CSS variables when the page paints behind the bars), which inset types are layout padding, no running maximum, zeroed insets instead of consumed ones, the keyboard per WebView version (M136, M139, M144) with `adjustResize`. Code: the Kotlin inset owner, how it survives a regenerated `gen/android`, the viewport tag and CSS. Checks: searches for the known defects, a pass/fail review checklist, page-side commands with expected values and a device procedure that says which commands are documented. References with the access date. Nothing was compiled or run for the skill and no device was used; a zeroing listener of the native-padding design ran in one project's emulator job on Android 14 and 15, on WebViews older than M136.

### Starter skill

- The Android page names three defaults of the generated project (Tauri's launcher icon, backup on, Back closing the app) and what to do about each; the verification record lists them as not run.
- The wiring and Android pages no longer say that `env(safe-area-inset-*)` handles the insets on Android: a WebView reports the bars to the page only from M136. They point to the mobile skill for the owner of the insets and the keyboard.

## 2.3.0

### Live debugging

- The plugin starts the `tauri` MCP server (`@hypothesi/tauri-mcp-server` 0.13.2, Tauri 2 only) through `.mcp.json`: screenshots, DOM snapshots, input, console and logcat output and IPC monitoring of a running app.
- New skill `tauri-live-debug`: when to use the server, how to check that its tools are available, the evidence-first procedure, which tools only read, and which references of the desktop and mobile skills to take for each symptom.
- Four commands: `/tauri-app-builder:bridge` adds the debug-only MCP bridge crate, `:debug` finds the cause of a symptom in the running app, `:build` builds a screen and checks each step live, `:verify` runs the acceptance checks the webview can show.
- The desktop and mobile skills point to the commands, and the desktop guide says what the webview cannot prove: the native frame, OS dialogs, tray, notifications after exit, installers and the task switcher.
- The server connected on a Windows machine (19 tools, 3 prompts). No app was driven with it, the commands were not run against an app, and a phone or emulator reaching the bridge was not checked.

## 2.2.0

### Starter skill

- New skill `tauri-starter`: starts a new Tauri 2 app, or wraps an existing web app in Tauri 2, for Windows and Android from one shared `src-tauri` core.
- The core has least-privilege capability files per platform, a Content Security Policy that is not null, window state and single instance on desktop, an opener limited to one address with a navigation guard, and logging.
- On Windows the WebView is recovered: a dead renderer is reloaded at most three times a minute and a dead WebView2 browser process restarts the app.
- A dependency-free script copies the template and refuses to overwrite anything; a second script checks the Android toolchain and stops without installing it.
- The adapt path detects the package manager, static output, router, base path, service worker and remote origins, refuses what cannot work and shows a diff before editing the project's own files.
- Run on Windows and on an Android 16 emulator; the live `tauri android dev` session, a phone, installers and macOS, Linux and iOS were not verified. See the skill's verification record.

## 2.1.0

### Desktop skill

- New reference on credentials, saved passwords and passkeys: the three needs behind "the system password wallet" and what each one uses on Windows.
- Storing the app's own secrets in the OS credential store through a keyring crate behind an app command.
- Windows has no OS API that hands an app the user's saved passwords; signing in through the system browser is the route that reuses them.
- Passkeys through Windows Hello and the WebAuthn API, with what is still unverified inside WebView2.
- Passkey sign-in added to the native feature menu.

### Mobile skill

- Android Credential Manager for the user's saved passwords and passkeys, the website association it needs, and its WebView support.

### Both

- Stronghold is marked as not for new work: a Tauri maintainer announced its deprecation and removal in Tauri 3.

## 2.0.0

Both skills now work in phases instead of going straight to changes.

### Desktop skill

- **Phase 1, assess:** a status of the app before anything changes: which standard changes are in place, which native features exist, which defects were found.
- **Phase 2, native baseline:** eleven standard changes that stop the app behaving like a web page are applied together, without a question for each one.
- **Phase 3, native features:** a menu of optional integrations is offered in one prompt, each with what the user gets and what it costs: dialog placement, title bar, close button and tray icon, start at login, second launch, window position, menu bar, notifications, taskbar status, links into the app, updates, the OS credential store, unlock with the OS, sign-in in the system browser, device access.
- Nothing beyond the baseline and the chosen features is added. A request about one thing still goes straight to it.

### Mobile skill

- The same order: assess with the capability inventory, apply the layout and permission baseline, then ask which native capabilities to add, since each one adds permissions and store declarations.

## 1.6.0

### Desktop skill

- The window's content never moves as a whole: locking the root of every WebView against overscroll is now a default, on Windows too, where a precision touchpad or a touchscreen makes the whole view slide and uncover the background.
- The lock is applied without waiting to observe the effect on a device; an audit can no longer defer it as "to be observed first".
- Explains why a full-height shell with hidden overflow does not prevent it, and that it is not WebView2's pull to refresh.
- New acceptance checks for the locked root.

### Mobile skill

- New section on overscroll and pull to refresh: lock the root, scroll inside each screen's container, match the background, and build pull to refresh as a gesture of the list that needs it.

## 1.5.0

### Desktop skill

- Asks the user whether the main window's close button quits the app or hides it to the tray, and whether the app starts at login (with its window or in the tray).
- Before the choice, explains how start at login works on each OS, which setting the app gains and where, and where the user can turn it off in the OS.
- Lists the project files each choice changes, to show the user before implementing.
- Both questions are open in every whole-app pass and in any task that adds background work, a tray icon or notifications.

### Repository

- Releases are published by a GitHub Actions workflow from the plugin version and this changelog.
- The README describes what each skill covers, when to use it and how it works.

## 1.4.0

### Desktop skill

- New reference for apps that keep running with their window closed: tray icon, close to tray, one restore path and start at login are decided together.
- Start at login with the official autostart plugin: what each OS writes, off until the user turns it on, the OS as the source of truth, and a launch argument to start in the tray.
- Explains why a windowed app cannot be a Windows service and what to use instead: a separate headless service binary, a Task Scheduler task, or a signed-in session with a startup entry.
- New acceptance checks for tray and start at login.

## 1.3.0

### Desktop skill

- Present unresolved product choices for dialog placement, the title bar, the main window's close action, and notification delivery together.
- In **Manual**, apply the user's explicit choices. In **Auto**, recommend an option for each open choice and wait for approval before implementing.
- Explain the effects on main window interaction, native window controls, running work, and notification delivery. Check that notification delivery works with the chosen close behavior.

## 1.2.0

- Hardened the standalone skill bundles, the boundaries between surfaces and the plugin validation.

## 1.1.0

- The desktop and mobile skills share one native plugin data file, mirrored into each skill so either works standalone.

## 1.0.0

- Initial release: the `tauri-native-desktop` and `tauri-native-mobile` skills.
