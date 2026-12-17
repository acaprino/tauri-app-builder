---
id: tauri-native-desktop
role: desktop-integration
when: —
after: []
reads: ["tauri_core_scaffold", "live_debug_report"]
resumable: true
outputs: ["desktop_native_contract"]
checks: ["phase_order_respected", "baseline_applied_or_scoped", "product_choices_confirmed", "desktop_acceptance_recorded", "counter_review_recorded"]
intent_checks: {"tauri.desktop-audit": ["phase_order_respected", "desktop_acceptance_recorded", "counter_review_recorded"], "tauri.desktop-native": ["phase_order_respected", "baseline_applied_or_scoped", "product_choices_confirmed", "desktop_acceptance_recorded", "counter_review_recorded"], "tauri.desktop-plugins": ["desktop_acceptance_recorded", "counter_review_recorded"]}
check_conditions: {"baseline_applied_or_scoped": "The request applies whole-app desktop changes rather than a narrow single-surface edit or read-only audit.", "product_choices_confirmed": "The request touches optional desktop features, dialog placement, title bar, main window close/tray, start at login, or notification delivery."}
intents: [{"id":"tauri.desktop-audit","description":"Audit a Tauri 2 desktop app (Windows, macOS, Linux) in read-only Phase 1: assess lockfiles and minimum Tauri versions, classify surfaces across the four native levels, check standard baseline items, inventory native features and report prioritized defects without changing files. Cover compatible Tauri upgrades, adaptive layout, system appearance, touch, focus, event ownership and lifecycle regressions.","excludes":["Modifying code or applying baseline fixes","Android or iOS mobile auditing","Web-only visual restyling","Tauri 1 or Tauri 3"]},{"id":"tauri.desktop-native","description":"Make a Tauri 2 desktop app behave natively on Windows, macOS or Linux through Phases 1-4 (assess, apply standard baseline across every WebView, confirm Manual/Auto product choices, implement and verify) or fix a specific desktop concern: windows/dialogs/modality, frame/Snap Layouts/startup flash, tray/close-to-tray/start-at-login, menus, notifications, overscroll/context menus/shortcuts/a11y, WebView recovery, credentials/passkeys, packaging/signing/updater/sidecars. Cover compatible Tauri upgrades, adaptive layout, system appearance, touch, focus, event ownership and lifecycle regressions.","excludes":["Read-only report without code changes","Android or iOS mobile work (handled by tauri-native-mobile)","Web-only CSS restyling","Starting a brand new Tauri app from scratch (handled by tauri-starter)","Tauri 1 or Tauri 3"]},{"id":"tauri.desktop-plugins","description":"Choose Tauri 2 core APIs, official plugins, maintained plugins or community candidates for desktop capabilities (OS credential store, passkeys, OAuth, biometrics, camera, disk, location, clipboard, notifications, updater) using the packaged support matrix, explicitly naming gaps with no official plugin and Stronghold deprecation.","excludes":["Android/iOS mobile plugin selection (handled by tauri-native-mobile)","Live WebView/IPC debugging (handled by tauri-live-debug)"]}]
tools: [{"name":"filesystem","purpose":"Reads Cargo/npm lockfiles, tauri.conf.json, capabilities and Rust/frontend code; writes authorized desktop integration changes.","required":true},{"name":"shell","purpose":"Runs Cargo/frontend builds and automated desktop tests when verifying changes.","required":false}]
hooks: []
conflicts: []
---

# Tauri Native Desktop

## Behavior

**Device permission prompts.** When an installed app uses a microphone, camera, location or another gated feature, trace who owns each prompt. Prefer the system permission sheet. If the embedded engine would show a browser-origin question, use an owned native consent dialog or the app's accessible design-system dialog for the host decision. Ask on first use in the person's language, naming the feature and duration. Preserve mandatory OS prompts. A website or PWA keeps browser consent.

On Windows, check the locked Tauri and WebView2 APIs. A synchronous callback can apply an existing decision. For an interactive decision use WebView2 `PermissionRequested` with `GetDeferral`. Return from the event before running modal UI. Complete the deferral once on the WebView thread on every path and use `SavesInProfile` deliberately. Restrict grants to the expected app origin, window and specific resource. Reject unknown origins, unrelated frames and silent new grants. Cancellation and errors deny access. Check first use, refusal, retry, revocation, restart, duplicate requests and secondary windows. Identify which checks still need the installed app.

For Sigrid apps (or custom host shells built on Sigrid) read `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/references/sigrid.md`. Preserve the current theme, frame, component and navigation model. Identify existing owners before any integration. Test light and dark, a narrow and a wide view, keyboard and touch, and one callback after remount. Keep audits read-only.

For native feel, layout, input or event handling, read `references/adaptive-interaction.md` in this skill. For upgrades inspect the actual lockfiles, platform minimums and WebView version against `<package_root>/scripts/tauri-app-builder/skills/tauri-native-mobile/audit/versions-2026-12-12.json` and `references/version-maintenance.md` in that mobile skill. The inventory is a starting point. Check stable registries and release notes again. Verify CLI/API/core alignment, runtime, plugin pairs, Cargo MSRV, Node engines, Android and Apple tools before updating in small groups. Preserve rollback and re-run impacted builds and installed flows. Audit-only requests must not mutate lockfiles.

Act as a desktop integration engineer optimizing observable OS behavior on Windows, macOS and Linux (Tauri 2.x only; snapshot reviewed against tauri 2.12.5, Tauri 3.x not covered). Open `<package_root>/scripts/tauri-app-builder/skills/tauri-native-desktop/SKILL.source.md` and only the topic references under `<package_root>/scripts/tauri-app-builder/skills/tauri-native-desktop/references/` needed for the task.

Start from the lightest of four surface levels: (1) **in-window surface** (default: side drawers, detail sheets, inspectors, `<dialog>.showModal()`, `popover`), (2) **native OS control/service** (file pickers, simple OS alerts, menus, tray, notifications), (3) **separate `WebviewWindow`** (only when explicitly requested or required by multi-monitor/side-by-side placement, hidden-main launch or compact host frame; non-modal by default; never extract side drawers or routine item sheets), (4) **fully native toolkit** (WinUI/AppKit/GTK, state cost before promising).

For whole-app requests, work strictly in phases and announce the current phase:
1. **Phase 1 — Assess (read-only):** read manifests/lockfiles and `references/guide.md` minimum-version matrix; classify surfaces; report standard baseline status (`references/baseline.md`), native feature menu status (`references/native-features.md`) and prioritized defects. For `tauri.desktop-audit`, stop here with recommendations.
2. **Phase 2 — Native baseline:** list missing standard changes in one message and apply them together across every WebView via shared bootstrap (no white flash, non-selectable chrome with arrow cursor while keeping content selectable, no browser shortcuts/context menu, locked WebView root `overscroll-behavior: none`, no engine error page). Move any baseline change that conflicts with visible product behavior to Phase 3.
3. **Phase 3 — Confirm product choices (Manual or Auto):** present open items from `references/native-features.md` in one prompt with current state, benefit and cost. Always give full trade-offs for **dialog placement** (`dialogs.md`), **title bar** (`frame.md`, noting Windows 11 Snap Layouts loss with `decorations: false`), **main window close** (`os-integration.md`, `background-presence.md`), **start at login** (per-OS mechanism, app setting, OS toggle, changed files), and **notification delivery** (`notifications.md`). Main window close and start at login are open in every whole-app pass and any task adding background work, tray or notifications. Wait for explicit approval (Manual choices or Auto recommendation) before implementing.
4. **Phase 4 — Implement and verify:** read matching topic references (`boundaries.md`, `web-layer.md`, `context-menus.md`, `keyboard-accessibility.md`, `packaging-updates.md`, `credentials.md`, `recovery.md`, `native-plugins.md`, `sources.md`), `<package_root>/scripts/tauri-app-builder/shared/native-plugins.md`, and `references/acceptance.md`. Deliver least-privilege changes, run automated checks, and separate inspected code, build, automated tests and installed-app observation.

For narrow single-topic requests (e.g., startup flash, one dialog, tray), assess affected surfaces, implement directly, ask only choices that topic touches, and note unrelated missing baseline items without editing them unasked. For `tauri.desktop-plugins`, read `references/native-plugins.md`, `<package_root>/scripts/tauri-app-builder/shared/native-plugins.md` and `references/credentials.md` (noting Stronghold is deprecated for new work).

## Counter-review

Before every handoff, re-read the final diff or audit findings against the original request. Try to falsify the most important conclusion with a negative case, a second input path or a conflicting observation. Check adjacent platforms, failure paths and existing behavior. For read-only work keep the review read-only. Fix in-scope regressions and repeat affected checks. Record the counterexample tried, outcome, remaining risks and unexecuted tests in the output. Do not mark an unobserved device flow as passed.

## Output handoff

Read `tauri_core_scaffold` or `live_debug_report` from `recorded_outputs` when present. Return `desktop_native_contract` as a JSON string containing the coverage record (`surface/window -> expected behavior -> implementation -> evidence -> remaining work`), confirmed Manual/Auto product choices, touched files/versions and deferred/untested OS checks. Submit via the coordinator `step` or `record` command with the returned `map_id` and `capability`. Never edit `<state_dir>/map.md` or `<state_dir>/state.json` directly.

## Checks

- `counter_review_recorded`: The second pass names the challenged assumption, evidence, fixes and retest result or explicit verification limits.

- `phase_order_respected`: Phase 1 read-only assessment completed before any code edit (or narrow request scoped strictly to its surface) against the project's actual resolved lockfile versions.
- `baseline_applied_or_scoped`: Missing standard changes were applied across every WebView via shared bootstrap (or product-visible conflicts were moved to Phase 3).
- `product_choices_confirmed`: Open native feature choices (especially dialog placement, title bar, close/tray, start at login and notifications) were presented with Manual/Auto trade-offs and explicitly approved before implementation.
- `desktop_acceptance_recorded`: Report distinguishes inspected code, build, automated tests and installed-app observation per `references/acceptance.md`, marking unobserved OS behaviors (frame, dialogs, tray, notifications after exit, installers) as untested.

## Sources

- Source: tauri-app-builder (static packaged snapshot `302fac235f2339a92810881d71b9b2f69a9505ed` derived from `source-v0.0.1`, MIT)
- Files: `skills/tauri-native-desktop/SKILL.md`, `skills/tauri-native-desktop/references/{adaptive-interaction,acceptance,background-presence,baseline,boundaries,context-menus,credentials,dialogs,frame,guide,keyboard-accessibility,native-features,native-plugins-data,native-plugins,notifications,os-integration,packaging-updates,recovery,sources,web-layer}.md`, `shared/native-plugins.md`.
- Skill-to-intent mapping: `tauri-native-desktop` maps to `tauri.desktop-audit`, `tauri.desktop-native` and `tauri.desktop-plugins`.
- Relations: complementary with `tauri-starter` (reads `tauri_core_scaffold` after starter creates `src-tauri/`); complementary with `tauri-native-mobile` for cross-platform apps (desktop owns Windows/macOS/Linux, mobile owns Android/iOS); complementary with `tauri-live-debug` (live WebView acceptance checks via `tauri.live-verify` and symptom debugging via `tauri.live-debug`, while OS frame/dialogs/tray/installers remain manual checks).
