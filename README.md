# tauri-app-builder

Six agent skills for starting, building, auditing, debugging, profiling and shipping native-feeling Tauri 2 apps. Claude Code, Codex, OpenCode and other Agent Skills hosts share the same `skills/` tree.

Tauri gives a web frontend a native shell: an OS window, a system WebView, a Rust backend and installers. What it does not give is native behavior. Out of the box the app still acts like a web page in a frame: a white flash at startup, selectable interface text, the browser's context menu and shortcuts, dialogs that ignore OS conventions, permissions that fail silently on a phone. These skills hold the knowledge for that layer, the part between the web UI and the operating system, so Claude handles it deliberately instead of leaving browser defaults in place.

The desktop and mobile skills are documentation and decision guides that the agent loads when the task calls for them; they add nothing to your app's dependencies. The starter skill also ships a small project template and two dependency-free Node scripts, and copies that template into a new or an existing project only when you ask it to start an app.

| Skill | Platforms | Use it for |
|---|---|---|
| `tauri-native-desktop` | Windows, macOS, Linux | Windows and dialogs, title bar, tray and start at login, menus, notifications, installers and updates, keyboard and accessibility, WebView lifecycle and recovery |
| `tauri-native-mobile` | Android, iOS | Permissions, camera and microphone, sign-in, deep links, safe areas, location, NFC/BLE, biometrics, push and background work, file export, builds and store delivery |
| `tauri-starter` | Windows, macOS, Linux, Android, iOS | Starting a new Tauri 2 app, or wrapping an existing web app: one shared `src-tauri` core (with recovery of the WebView on Windows), a plain TypeScript shell or a Sigrid workspace (`--ui sigrid`), a check of the Android toolchain, and the build and run steps |
| `tauri-live-debug` | Running Tauri 2 apps | Debugging and checking a running app through the plugin's MCP server: blank or wrong window, console errors, failing or denied IPC, a screen to build and check live. Loads on those symptoms |
| `tauri-profile` | Windows | Monitor RAM, commit, CPU time, handles and threads. Trace leaks, optimize WebView2 and compare builds by window state. |
| `tauri-ci` | GitHub Actions | Slow or wasteful CI builds of Tauri and Rust apps: caches that never hit, crates compiled twice, Cargo profiles, Docker layers, test jobs. `optimize` fixes and proves it with two runs, `verify` only reports |

## Install

Install the skills together because they link to each other.

| Host | Install | Brings |
|---|---|---|
| Claude Code | `/plugin marketplace add acaprino/tauri-app-builder`, then `/plugin install tauri-app-builder@tauri-app-builder` | Skills, commands, profiler agent, MCP server |
| Codex | `codex plugin marketplace add acaprino/tauri-app-builder`, then install it from `/plugins` | Skills, MCP server |
| Gemini CLI | `gemini extensions install https://github.com/acaprino/tauri-app-builder` | Skills, MCP server |
| VS Code Copilot | **Chat: Install Plugin from Source** with the repository's URL | Skills, MCP server |
| Pi | `pi install git:github.com/acaprino/tauri-app-builder` | Skills |
| Hermes | `hermes skills tap add acaprino/tauri-app-builder` | Skills |
| OpenCode and any other agent | `npx skills add acaprino/tauri-app-builder` | Skills |

The installation instructions reflect each host's documentation as of 2026-12-18. For a specific version, download and extract its source archive from [GitHub Releases](https://github.com/acaprino/tauri-app-builder/releases). The standalone Windows scripts work from the extracted folder.

To update in Claude Code, run `/plugin marketplace update tauri-app-builder`.

### The MCP server where the host does not start it

`tauri-live-debug` needs the `tauri` MCP server. Add it by hand on a host whose install brings skills only:

| Host | Add |
|---|---|
| Codex | `codex mcp add tauri -- npx -y @hypothesi/tauri-mcp-server@0.13.3` |
| OpenCode | In `opencode.json`, under `mcp.servers`: `"tauri": { "type": "local", "command": ["npx", "-y", "@hypothesi/tauri-mcp-server@0.13.3"] }` |
| Hermes | `hermes mcp add tauri --command npx --args -y @hypothesi/tauri-mcp-server@0.13.3` |

Codex is in this table in case its plugin does not start a local server: its documentation shows only remote ones.

### Commands

The six commands in `commands/` are for Claude Code. On other hosts, ask in words or invoke the corresponding skill directly.

## When to use it

The agent loads a skill by itself when the request matches. You can also name the skill in the prompt.

| You want to | Example request | Skill |
|---|---|---|
| Start an app | "Start a new Tauri 2 app" or "Put this web app in Tauri" | starter |
| Audit a whole desktop app | "Audit this Tauri app and tell me where it still behaves like a web page" | desktop |
| Choose native features | "Which native features could this app use? Let me pick" | desktop or mobile |
| Store secrets safely | "Keep the login token in the system credential store" | desktop |
| Make a desktop app feel native | "Make this app behave natively on Windows 11" | desktop |
| Fix the startup flash | "The window flashes white before the UI appears" | desktop |
| Decide where a dialog lives | "Should the settings dialog be a separate window?" | desktop |
| Choose the title bar | "I want a custom title bar but keep Snap Layouts" | desktop |
| Keep the app running in the background | "Closing the window should hide the app to the tray" | desktop |
| Start the app with the computer | "Start the app when the user signs in" | desktop |
| Send desktop alerts | "Notify the user when a job finishes while the window is hidden" | desktop |
| Remove browser behavior | "Remove the Edge right-click menu and the F5 reload" | desktop |
| Stop the whole view from dragging | "Pulling down moves the entire app and shows a white strip" | desktop or mobile |
| Survive WebView failures | "The app shows a blank page after the WebView crashes" | desktop |
| Watch a Windows process | "Open the [live memory monitor](#profile-a-running-windows-app) so I can choose a process." | profile |
| Investigate memory growth | "Memory grows each time I close Settings. Find the cause and verify a fix." | profile |
| Package and update | "Set up the NSIS installer, signing and the updater" | desktop |
| Pick a plugin for a capability | "How do I store a token in the OS keychain?" | desktop or mobile |
| Port a web app to phones | "List what breaks when this web app runs on Android and iOS" | mobile |
| Fix a permission that never prompts | "The camera permission dialog never appears on Android" | mobile |
| Add native sign-in | "Add Google sign-in on Android without the external browser" | mobile |
| Handle notches and the keyboard | "Content hides under the status bar and the keyboard" | mobile |
| Add background delivery | "Send a reminder at an exact time even when the app is closed" | mobile |
| Export files | "The download button does nothing in the mobile app" | mobile |
| Debug a stale build | "The APK still shows the old UI after I rebuilt" | mobile |
| Ship to the stores | "Prepare the Play Store and App Store builds and the CI" | mobile |
| Speed up the CI | "The release build takes 20 minutes and recompiles everything" | ci |
| Check the build setup | "Check my workflows and Dockerfile for wasted build time, change nothing" | ci |

The desktop and mobile skills cover platform behavior. Web-only restyling is outside their scope.

## What the desktop skill covers

| Area | What it handles |
|---|---|
| Windows and dialogs | Which surfaces stay in the main window (drawers, inspectors, in-page dialogs) and which need a separate OS window; owner and parent, modality, sizing, focus and the full close lifecycle |
| Frame | System or custom title bar, drag regions, Windows Snap Layouts, the macOS app menu, Mica, vibrancy and Liquid Glass, no white flash on the first frame |
| Background presence | Tray icon, close to tray, one restore path, start at login, starting in the tray, and when a Windows service fits |
| OS integration | Menus, single instance, deep links, window-state restore, badge and overlay icon, taskbar progress, exit and reopen, Linux file dialogs |
| Notifications | System notifications against in-app feedback, delivery while focused, hidden or exited, Windows toast identity, permissions, callbacks |
| Web layer | Bootstrap shared by every WebView, text selection and cursors, a root that never drags on overscroll, bounce in lists, scrollbars, WebView2 switches |
| Context menus | Removing the engine's menu, native or app-owned replacements, editing menus that keep working |
| Keyboard and accessibility | Disabling browser shortcuts and replacing the needed ones, zoom and text size, screen readers, forced colors, system accent, IME, a command registry |
| Boundaries | What each window may call and read: capabilities, credentials, events between windows |
| Recovery | The engine's error page, WebView process crashes, reload handled by the app, release builds that load the dev URL |
| Packaging and updates | NSIS, MSI, DMG and Linux packages, signing and notarization, updater artifacts and keys, sidecars, CI |
| Credentials and passkeys | The app's secrets in the OS credential store, the user's saved passwords, passkey sign-in with Windows Hello, why Stronghold is not for new work |
| Native plugins | Which core API or plugin covers a capability, and which have no official plugin (keychain, Windows Hello, OAuth, camera, location) |

## What the mobile skill covers

| Area | What it handles |
|---|---|
| Migration inventory | Every browser-dependent action in a web app (downloads, popup login, capture, timers, clipboard, links) and the native adapter each one needs |
| Permissions | The chain from Tauri capability to manifest or entitlement to runtime grant; denial, cancellation and recovery |
| Camera and media | Camera, gallery and microphone capture, cancellation and timeouts |
| Sign-in | Native Google and Firebase sign-in, Apple sign-in, other OAuth, callback lifecycle and deep links |
| Layout | Safe areas, the on-screen keyboard, a screen that never drags as a whole on overscroll, older WebView engines |
| Device features | Geolocation and geofencing, NFC and Bluetooth LE, biometric unlock and credential protection, saved passwords and passkeys through Credential Manager |
| Background work | Push, background jobs, offline sync, notifications, exact alarms and snooze |
| Files | ZIP export, downloads, save and share |
| Purchases | In-app purchases |
| Performance | IPC streaming and high-frequency rendering |
| Builds and debugging | Toolchain setup, stale builds, device investigation, a verification matrix |
| Release | Play Store and App Store delivery, mobile CI, dependency updates |

## How the skills work

**Three steps, in order.** For a whole app, both skills work the same way:

1. **Assess.** The agent reads the project and reports where the app stands. Nothing changes yet.
2. **Native baseline.** The standard changes that every Tauri app needs are applied together, without a question for each: no white flash, interface text that does not select, no browser shortcuts or browser menu, content that does not drag as a whole, no engine error page.
3. **Your choice of native features.** The agent offers a menu and adds only what you pick. On desktop: dialog placement, title bar, tray icon and close behavior, start at login, notifications, the OS credential store, sign-in in the system browser, updates and more. On mobile: camera, sign-in, location, push, biometrics, file export and the other device capabilities.

A request about one thing, such as the startup flash, goes straight to it.

**The lightest level that fits.** The desktop skill separates four levels: a surface inside the main window, a native OS control or service, a separate window with web content, and a fully native interface. It starts from the first. Making an app native does not mean turning every panel into an OS window.

**Product choices are asked, not assumed.** For each feature in the menu the skill says what the app has today, what you would get and what it costs. Some choices need more explanation, and get it:

- where each dialog opens
- system or custom title bar
- whether the close button quits the app or hides it to the tray
- whether the app starts at login, how that works on each OS, which setting it adds and which files change
- which events become system notifications

You answer each one (**Manual**) or approve a recommended set (**Auto**).

**Evidence over appearance.** Both skills trace a feature through the whole chain and keep inspected code, a passing build, automated tests and behavior observed on the installed app apart. The desktop skill ships an acceptance checklist; the mobile skill ships a verification matrix. Something that was not tested is reported as not tested.

**Sourced and dated.** Statements in the references cite the Tauri, plugin and OS documentation they come from, with the version examined. Points that could not be confirmed are marked unverified.

## Native plugin map

Each skill maps capabilities to plugins for its platforms and names the capabilities with no official plugin. The data lives in [`shared/native-plugins.md`](shared/native-plugins.md): the support level of the 31 official plugins on all five platforms, the maintained plugins and the community candidates. The desktop, mobile and starter skills each carry a copy in `references/native-plugins-data.md`, so a skill folder works wherever a host puts it. After editing the shared file, copy it over those three files.

## Repository layout

| Path | Content |
|---|---|
| `skills/tauri-native-desktop/` | `SKILL.md` and its reference files |
| `skills/tauri-native-mobile/` | `SKILL.md`, its reference files and example adapters |
| `skills/tauri-starter/` | `SKILL.md`, its reference files, the project templates in `assets/` (plain TypeScript and Sigrid) and the Node scripts |
| `skills/tauri-live-debug/` | `SKILL.md` |
| `skills/tauri-profile/` | Windows profiling guide, PowerShell sampler, capture comparison and live WPF monitor |
| `skills/tauri-ci/` | `SKILL.md`, the build-speed guidelines and the report script |
| `commands/`, `agents/` | Four MCP commands, `ci`, `profile` and the Claude Code profiler agent |
| `.mcp.json` | The `tauri` MCP server the plugin starts |
| `.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/`, `gemini-extension.json` | The manifest of each host |
| `shared/native-plugins.md` | Plugin data, copied into three skills |
| `tests/` | Starter, CI report, Windows sampler, comparison and monitor tests |
| `CHANGELOG.md` | What changed in each version |

## Start an app

Ask for a new Tauri 2 app, or to wrap a web app in Tauri 2, for desktop and mobile. The default project is plain HTML, CSS and TypeScript; ask for Sigrid (`--ui sigrid`) to get a React 19 workspace on the [Sigrid](https://github.com/acaprino/sigrid) toolkit, with its native plugin wired. The `tauri-starter` skill copies its template with `scripts/instantiate.mjs` (Node, no dependencies) and checks the Android toolchain with `scripts/check-android.mjs`; it never installs that toolchain. What was run to prove it, and what was not, is in `skills/tauri-starter/references/verification.md`.

## MCP server: debug and drive a running app

The plugin starts [`@hypothesi/tauri-mcp-server`](https://github.com/hypothesi/mcp-server-tauri) (MIT, Tauri 2 only, pinned to 0.13.3 in `.mcp.json`, checked 2026-12-12; needs Node 20+). It gives the agent screenshots, DOM snapshots, clicks and typing, console and Android logcat output, and IPC monitoring of the running app.

The app must register the `tauri-plugin-mcp-bridge` crate. It needs Tauri ^2.12.2 and Rust 1.90+ for bridge 0.13.3, subject to all resolved dependency minimums. Register it under `#[cfg(debug_assertions)]` only. By default the bridge binds `0.0.0.0`; on desktop use `Builder::new().bind_address("127.0.0.1").build()`. Use `mcp-bridge:default` in development. Enable `app.withGlobalTauri: true` in dev only for IPC monitoring.

The `tauri-live-debug` skill tells the agent when to use the server and how. Four commands run its procedures on request:

| Command | Use it for |
|---|---|
| `/tauri-app-builder:bridge` | Add the debug-only bridge crate to a project and prove the connection |
| `/tauri-app-builder:debug <symptom>` | Capture logs, DOM, IPC and screenshots, find the cause, fix it and show the change |
| `/tauri-app-builder:build <what>` | Build or change a screen and check each step in the live window |
| `/tauri-app-builder:verify [area]` | Run the acceptance checks the webview can show and list what stays manual |

The server connected on the author's Windows machine on 2026-11-22 (`/mcp` showed 19 tools and 3 prompts). No app was driven with it, and the skill's activation was tried once with a simulated router, not in a live session.

## Profile a running Windows app

Start your Tauri or Rust app on Windows. The profiler reads local Windows performance counters and works without the MCP bridge or a rebuild.

| Goal | Claude Code | Codex |
|---|---|---|
| Open the process picker | `/tauri-app-builder:profile monitor` | `$tauri-profile monitor` |
| Watch a known PID | `/tauri-app-builder:profile monitor 4321` | `$tauri-profile monitor 4321` |
| Investigate without edits | `/tauri-app-builder:profile verify 4321` | `$tauri-profile verify 4321` |
| Fix a proven cause and repeat the test | `/tauri-app-builder:profile fix 4321` | `$tauri-profile fix 4321` |

Replace `4321` with the app's PID. To open the viewer directly, run this from the plugin folder on an interactive Windows desktop.

```powershell
powershell.exe -NoProfile -STA -File .\skills\tauri-profile\scripts\monitor.ps1
```

1. Select the app executable or enter its PID and choose **Attach**. Selecting the Rust host includes its WebView2 processes and helpers. Use **Refresh** if you just started the app.
2. Repeat the action you want to measure. The graph shows the last minute, with a reading about every two seconds. Peak RAM and change cover the whole attachment.
3. Choose **Pause** to freeze readings while the app keeps running. **Resume** leaves a gap for the pause. Attaching again resets the graph. Closing the monitor leaves the app running.

![Windows process monitor showing separate RAM and commit lines, a pause in sampling and a table for the host, six WebView2 processes and one helper](docs/windows-process-monitor.png)

The blue line shows private pages resident in RAM. The dashed line shows private committed memory, which can include pages outside RAM. The two values overlap. A dash in the CPU column means there is no comparable previous reading. For a controlled benchmark, close the viewer and run the sampler from a separate terminal.

### Investigate a suspected leak

For an investigation, give the profiler a repeatable action in the app's project. Supply the app PID if more than one instance is running.

```text
/tauri-app-builder:profile verify 4321 open and close Settings
/tauri-app-builder:profile verify 4321 compare active use, focused idle, tray and restore
/tauri-app-builder:profile fix 4321 open and close Settings
/tauri-app-builder:profile fix 4321 reduce tray memory and check responsiveness after restore
```

The default `verify` reports findings without editing the app. In `fix`, the agent traces the cause, changes the source when the evidence supports it and repeats the scenario. A single memory spike cannot confirm a leak.

### Compare two builds

Run the [sampler](skills/tauri-profile/scripts/profile.ps1) in Windows PowerShell 5.1 or PowerShell 7 from the plugin directory. For a single JSON capture, run `& .\skills\tauri-profile\scripts\profile.ps1 -ProcessId 4321`.

For a comparison, minimize the first build and run the first three lines below. Switch builds, repeat the same actions and minimize the second build before running the remaining lines. Use the same terminal so the variables persist. Replace both example PIDs with the IDs of your builds.

```powershell
$scripts = '.\skills\tauri-profile\scripts'
$settings = @{ Phase = 'minimized'; DelaySeconds = 10; Samples = 9; IntervalMs = 1000 }
$before = & "$scripts\profile.ps1" -ProcessId 4321 @settings

# Launch the second build and repeat the same steps before minimizing it.
$after = & "$scripts\profile.ps1" -ProcessId 5678 @settings
$result = & "$scripts\compare.ps1" -Before $before -After $after | ConvertFrom-Json
$result.groups.total.ramMiB
$result.groups.total.privateMiB
$result.groups.total.cpuOneCorePct
```

`-Phase` labels the state you reproduce yourself. Minimize each window before its capture. The delay lets it settle. [compare.ps1](skills/tauri-profile/scripts/compare.ps1) requires matching settings, at least three readings per capture and stable process membership within each run. A negative `deltaMiB` means the second median was lower. Check the ranges and actual durations before drawing conclusions.

`cpuOneCorePct` compares CPU time over each capture's actual duration. One busy logical core is 100%. `deltaPoints` is the change in percentage points. Check the same field on `groups.host`, `groups.webview2` and `groups.other` to locate the cost.

The [profiling guide](skills/tauri-profile/SKILL.md) explains process attribution, handles and threads. The [Windows memory guide](skills/tauri-profile/references/memory.md) covers active use, idle, tray and restore. Its [WebView2 and Servo comparison](skills/tauri-profile/references/memory.md#webview2-and-servo-on-windows) shows why hiding a window and minimizing it need separate measurements.

## Fast CI builds

The `tauri-ci` skill starts from the runs, not from the configuration: a cache step in a workflow does not show whether the crates are compiled again. Its script reads the finished runs through a logged-in [`gh`](https://cli.github.com) and needs Node, no packages:

```
node skills/tauri-ci/scripts/ci-report.mjs <owner/repo> --workflow release.yml --runs 3
```

It prints the minutes, crates compiled, cache state, cores and parallel Cargo jobs of each job. It only reads. In Claude Code, `/tauri-app-builder:ci verify` reports what wastes build time and `/tauri-app-builder:ci optimize` fixes it. The guidelines and recipes are in [`build-speed.md`](skills/tauri-ci/references/build-speed.md).

## Limits

The native plugin map records support declared in plugin manifests. Check your lockfile and verify behavior on the installed app. The starter has a separate [verification record](skills/tauri-starter/references/verification.md). The profiler runs on Windows and measures private memory for processes visible in the selected tree. It excludes shared pages and GPU memory. The skills target Tauri 2.

## Tests

On Windows, run the sampler and comparison tests with `powershell.exe -NoProfile -File tests/test_profile.ps1`. In a desktop session, run `powershell.exe -NoProfile -STA -File tests/test_monitor.ps1` to exercise the WPF window. Both also work with `pwsh`. Run the other suites with Python.

```
python -m unittest discover -s tests
```

The tests instantiate the starter's templates and check how the CI report script reads a log. They need Python 3.11 or newer and Node, and skip what a missing tool cannot run. `tests/starter-ui.mjs` and `tests/sigrid-ui.mjs` check a generated app in a browser and are run by hand from that app.

## Releases

A release is the same new `version` in `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json` and `gemini-extension.json`, with a matching section in [`CHANGELOG.md`](CHANGELOG.md).

## License

MIT. See [LICENSE](LICENSE).
