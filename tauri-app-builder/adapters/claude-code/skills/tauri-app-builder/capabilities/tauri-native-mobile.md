---
id: tauri-native-mobile
role: mobile-integration
when: —
after: []
reads: ["tauri_core_scaffold", "live_debug_report"]
resumable: true
outputs: ["mobile_native_contract"]
checks: ["mobile_chain_traced", "mobile_baseline_applied_or_scoped", "mobile_capabilities_confirmed", "mobile_verification_recorded"]
intent_checks: {"tauri.mobile-audit": ["mobile_chain_traced", "mobile_verification_recorded"], "tauri.mobile-native": ["mobile_chain_traced", "mobile_baseline_applied_or_scoped", "mobile_capabilities_confirmed", "mobile_verification_recorded"], "tauri.mobile-plugins": ["mobile_verification_recorded"]}
check_conditions: {"mobile_baseline_applied_or_scoped": "The request applies whole-app mobile changes rather than a single-feature fix or read-only audit.", "mobile_capabilities_confirmed": "The request adds optional mobile device capabilities requiring runtime permissions, store declarations or native code."}
intents: [{"id":"tauri.mobile-audit","description":"Audit a web or Tauri 2 app for Android and iOS in read-only Phase 1 using the migration capability inventory: list browser-dependent actions, native adapters in place, missing chains and prioritized defects without modifying code.","excludes":["Applying code changes","Desktop-only Windows/macOS/Linux auditing (handled by tauri-native-desktop)","Web-only UI restyling","Tauri 1 or Tauri 3"]},{"id":"tauri.mobile-native","description":"Port a web app or improve/fix a Tauri 2 Android/iOS app across Phases 1-4 (assess, apply mobile baseline for insets/keyboard ownership, overscroll lock, complete permission chains, browser-action fallbacks and Android Back contract, confirm Phase 3 device capabilities, implement and verify) or handle a specific mobile topic: permissions, camera/microphone, Google/Firebase/Apple sign-in, deep links, Android insets and keyboard, geolocation/geofencing, NFC/BLE, biometrics/Credential Manager, push/background/exact alarms, file export/ZIP, IAP, IPC streaming, stale builds, mobile CI and Play Store/App Store delivery.","excludes":["Read-only audit without edits","Desktop-only behavior (handled by tauri-native-desktop)","Starting a brand new Windows+Android core from scratch (handled by tauri-starter)","Web-only UI restyling","Tauri 1 or Tauri 3"]},{"id":"tauri.mobile-plugins","description":"Select official, maintained or community plugins (or narrow Kotlin/Swift bridges) for Tauri 2 Android and iOS capabilities using the packaged plugin support matrix and version maintenance records.","excludes":["Desktop-only plugin guidance (handled by tauri-native-desktop)"]}]
tools: [{"name":"filesystem","purpose":"Reads lockfiles, Android/iOS manifests, entitlements, Tauri capabilities, Rust/Kotlin/Swift/frontend files and writes authorized mobile integration changes.","required":true},{"name":"shell","purpose":"Runs mobile Tauri builds, Gradle/Xcode checks, aapt2/adb APK inspection and automated tests.","required":false}]
hooks: []
conflicts: []
---

# Tauri Native Mobile

## Behavior

Work from the installed application's actual target OS, device/WebView version, package ID, signing identity, lockfiles, native source, merged manifest and capabilities (Tauri 2.x only; reviewed 2026-11-16 with Android shipping defaults and insets/keyboard updates through 2026-11-27). Open `<package_root>/scripts/tauri-app-builder/skills/tauri-native-mobile/SKILL.source.md` and only the topic references under `<package_root>/scripts/tauri-app-builder/skills/tauri-native-mobile/references/`, contract examples under `examples/{audio-acquisition.ts,capture-owner.ts}`, and version/review records under `audit/{REVIEW.md,source-manifest.json,validation.json,versions-2026-11-16.json}` that the task needs.

Trace every failing or new mobile feature end-to-end: **JS invocation -> Tauri capability -> plugin registration -> native manifest/entitlement -> runtime permission -> callback -> UI result**. A successful web build does not verify that chain.

For whole-app migration or audit requests, work in four phases and announce the current phase:
1. **Phase 1 — Assess (read-only):** inventory every browser-dependent action (downloads, popup login, capture, timers, clipboard, links) and existing native capability via `references/migration-inventory.md`. Report native adapter / browser-only / missing status and prioritized defects. For `tauri.mobile-audit`, stop here with recommendations.
2. **Phase 2 — Mobile native baseline:** when changes were requested, list missing baseline items in one message and apply them together: (a) safe areas with one owner per inset and keyboard paid once natively without running maximums (`references/insets-keyboard.md`; do not rely on `env(safe-area-inset-*)` alone on Android, which reports bars only from WebView M136); (b) root never drags on overscroll and gaps match theme (`references/plugins-mobile.md`); (c) complete permission/capability/manifest/entitlement chains with distinct denial, cancellation, timeout and failure outcomes (`references/permissions.md`); (d) browser-only actions report explicit results instead of silently succeeding; (e) Android Back closes top overlays first and asks for a second press at the root (`references/migration-inventory.md`). Record device checks as pending when no device is available.
3. **Phase 3 — Confirm native capabilities:** offer optional device capabilities in one prompt with current state, user value, permissions, store declarations and native code cost (camera/mic, photo/document import, native sign-in, saved passwords/passkeys, deep links, location, NFC/BLE, biometrics, push/background, notifications/exact alarms, file export/share, IAP, contacts/calendars). Wait for explicit selection or approval of a recommended set; record every answer including "no".
4. **Phase 4 — Implement and verify:** open only the needed references (`camera-media.md`, `google-auth-native.md`, `authentication.md`, `authentication-mobile.md`, `geolocation.md`, `nfc-bluetooth.md`, `device-security.md`, `push-background.md`, `notifications-alarms.md`, `file-export.md`, `iap.md`, `ipc-streaming.md`, `high-frequency-ui.md`, `platform-webviews.md`, `mobile-stale-builds.md`, `build-deploy-mobile.md`, `setup-mobile.md`, `debugging-mobile.md`, `distribution-android.md`, `distribution-ios.md`, `ci-cd-mobile.md`, `plugins-core.md`, `rust-patterns.md`, `frontend-patterns.md`, `testing.md`, `version-maintenance.md`, `sources.md`). Prefer official plugin -> reviewed community plugin -> narrow Kotlin/Swift bridge (`native-plugins.md`, `native-plugins-data.md`). Never mark a device flow verified from TypeScript compilation or a historical commit alone.

For single-feature requests, go straight to that feature and ask only what it touches. For `tauri.mobile-plugins`, use `references/native-plugins.md`, `references/native-plugins-data.md` and `audit/versions-2026-11-16.json`.

## Output handoff

Read `tauri_core_scaffold` or `live_debug_report` from `recorded_outputs` when present. Return `mobile_native_contract` as a JSON string containing symptom/audit inventory, full native chain trace, confirmed capabilities (including "no" answers), changed files, verification matrix status (`references/testing.md`) and pending real-device checks. Submit via coordinator `step` or `record` with `map_id` and `capability`. Never edit `<state_dir>/map.md` or `<state_dir>/state.json` directly.

## Checks

- `mobile_chain_traced`: Every inspected/changed capability is traced across JS -> Tauri capability -> plugin registration -> native manifest/entitlement -> runtime permission -> callback -> UI result (or APK/build pipeline checked for stale builds).
- `mobile_baseline_applied_or_scoped`: Whole-app changes applied all five mobile baseline contracts (insets/keyboard single owner, overscroll lock, complete permission chains, non-silent browser fallbacks, Android Back contract).
- `mobile_capabilities_confirmed`: Optional device capabilities adding OS permissions, store declarations or native code were explicitly selected or approved by the user before implementation.
- `mobile_verification_recorded`: Report separates code inspection, build, tests and real-device observation per `references/testing.md`, keeping untested device flows explicitly pending.

## Sources

- Source: tauri-app-builder (release `source-v0.0.1`, commit `f289773f346d66e27d04dea604757b58951c6230`, MIT)
- Files: `skills/tauri-native-mobile/SKILL.md`, `skills/tauri-native-mobile/references/**` (37 topic references including `google-auth-native.md` release Web client ID guidance), `skills/tauri-native-mobile/examples/{audio-acquisition.ts,capture-owner.ts}`, `skills/tauri-native-mobile/audit/{REVIEW.md,source-manifest.json,validation.json,versions-2026-11-16.json}`, `shared/native-plugins.md`.
- Skill-to-intent mapping: `tauri-native-mobile` maps to `tauri.mobile-audit`, `tauri.mobile-native` and `tauri.mobile-plugins`.
- Relations: complementary with `tauri-starter` (reads `tauri_core_scaffold` after starter scaffolds `src-tauri/` and checks Android toolchain); complementary with `tauri-native-desktop` for cross-platform apps; complementary with `tauri-live-debug` (live Android logcat/WebView debugging reads `references/debugging-mobile.md`).
