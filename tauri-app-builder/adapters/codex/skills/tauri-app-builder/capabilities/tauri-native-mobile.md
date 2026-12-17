---
id: tauri-native-mobile
role: mobile-integration
when: —
after: []
reads: ["tauri_core_scaffold", "live_debug_report"]
resumable: true
outputs: ["mobile_native_contract"]
checks: ["mobile_chain_traced", "mobile_baseline_applied_or_scoped", "mobile_capabilities_confirmed", "mobile_verification_recorded", "counter_review_recorded"]
intent_checks: {"tauri.mobile-audit": ["mobile_chain_traced", "mobile_verification_recorded", "counter_review_recorded"], "tauri.mobile-native": ["mobile_chain_traced", "mobile_baseline_applied_or_scoped", "mobile_capabilities_confirmed", "mobile_verification_recorded", "counter_review_recorded"], "tauri.mobile-plugins": ["mobile_verification_recorded", "counter_review_recorded"]}
check_conditions: {"mobile_baseline_applied_or_scoped": "The request applies whole-app mobile changes rather than a single-feature fix or read-only audit.", "mobile_capabilities_confirmed": "The request adds optional mobile device capabilities requiring runtime permissions, store declarations or native code."}
intents: [{"id":"tauri.mobile-audit","description":"Audit a web or Tauri 2 app for Android and iOS in read-only Phase 1 using the migration capability inventory: list browser-dependent actions, native adapters in place, missing chains and prioritized defects without modifying code. Cover compatible Tauri upgrades, adaptive layout, system appearance, touch, focus, event ownership and lifecycle regressions.","excludes":["Applying code changes","Desktop-only Windows/macOS/Linux auditing (handled by tauri-native-desktop)","Web-only UI restyling","Tauri 1 or Tauri 3"]},{"id":"tauri.mobile-native","description":"Port a web app or improve/fix a Tauri 2 Android/iOS app across Phases 1-4 (assess, apply mobile baseline for insets/keyboard ownership, overscroll lock, complete permission chains, browser-action fallbacks and Android Back contract, confirm Phase 3 device capabilities, implement and verify) or handle a specific mobile topic: permissions, camera/microphone, Google/Firebase/Apple sign-in, deep links, Android insets and keyboard, geolocation/geofencing, NFC/BLE, biometrics/Credential Manager, push/background/exact alarms, file export/ZIP, IAP, IPC streaming, stale builds, mobile CI and Play Store/App Store delivery. Cover compatible Tauri upgrades, adaptive layout, system appearance, touch, focus, event ownership and lifecycle regressions.","excludes":["Read-only audit without edits","Desktop-only behavior (handled by tauri-native-desktop)","Starting a brand new Windows+Android core from scratch (handled by tauri-starter)","Web-only UI restyling","Tauri 1 or Tauri 3"]},{"id":"tauri.mobile-plugins","description":"Select official, maintained or community plugins (or narrow Kotlin/Swift bridges) for Tauri 2 Android and iOS capabilities using the packaged plugin support matrix and version maintenance records.","excludes":["Desktop-only plugin guidance (handled by tauri-native-desktop)"]}]
tools: [{"name":"filesystem","purpose":"Reads lockfiles, Android/iOS manifests, entitlements, Tauri capabilities, Rust/Kotlin/Swift/frontend files and writes authorized mobile integration changes.","required":true},{"name":"shell","purpose":"Runs mobile Tauri builds, Gradle/Xcode checks, aapt2/adb APK inspection and automated tests.","required":false}]
hooks: []
conflicts: []
---

# Tauri Native Mobile

## Behavior

**Device permission prompts.** For microphone, camera, location and similar access, identify the prompt owner at every layer. Prefer the Android runtime or iOS system prompt on first use. Check the actual Wry or plugin path before adding a bridge. A design-system explanation may precede the OS prompt when context is needed. Avoid a second browser-style consent dialog inside an installed app. Websites and PWAs keep the browser's permission flow.

Grant a WebView request only for a trusted app origin and the specific resource the person chose, after the OS grants access. Never grant every requested resource. Handle cancellation, partial grants, denial, revocation, missing hardware and retries. Offer Settings when access cannot be requested again. Verify on device that the same gesture prompts only once, blocked access captures nothing and leaving the screen releases the device. Distinguish source inspection from a device check.

For Sigrid apps (or custom host shells built on Sigrid) read `<package_root>/scripts/tauri-app-builder/skills/tauri-starter/references/sigrid.md`. Preserve the current theme, frame, component and navigation model. Identify existing owners before any integration. Test light and dark, a narrow and a wide view, keyboard and touch, and one callback after remount. Keep audits read-only.

For native feel, layout, input or event handling, read `references/adaptive-interaction.md` in this skill. For upgrades inspect the actual lockfiles, platform minimums and WebView version against `<package_root>/scripts/tauri-app-builder/skills/tauri-native-mobile/audit/versions-2026-12-12.json` and `references/version-maintenance.md` in that mobile skill. The inventory is a starting point. Check stable registries and release notes again. Verify CLI/API/core alignment, runtime, plugin pairs, Cargo MSRV, Node engines, Android and Apple tools before updating in small groups. Preserve rollback and re-run impacted builds and installed flows. Audit-only requests must not mutate lockfiles.

Work from the installed application's actual target OS, device/WebView version, package ID, signing identity, lockfiles, native source, merged manifest and capabilities (Tauri 2.x only; reviewed 2026-11-16 with Android shipping defaults and insets/keyboard updates through 2026-11-27). Open `<package_root>/scripts/tauri-app-builder/skills/tauri-native-mobile/SKILL.source.md` and only the topic references under `<package_root>/scripts/tauri-app-builder/skills/tauri-native-mobile/references/`, contract examples under `examples/{audio-acquisition.ts,capture-owner.ts}`, and version/review records under `audit/{REVIEW.md,source-manifest.json,validation.json,versions-2026-11-16.json,versions-2026-12-12.json}` that the task needs.

Trace every failing or new mobile feature end-to-end: **JS invocation -> Tauri capability -> plugin registration -> native manifest/entitlement -> runtime permission -> callback -> UI result**. A successful web build does not verify that chain.

For whole-app migration or audit requests, work in four phases and announce the current phase:
1. **Phase 1 — Assess (read-only):** inventory every browser-dependent action (downloads, popup login, capture, timers, clipboard, links) and existing native capability via `references/migration-inventory.md`. Report native adapter / browser-only / missing status and prioritized defects. For `tauri.mobile-audit`, stop here with recommendations.
2. **Phase 2 — Mobile native baseline**. For requested changes, list missing items together and apply them as a set.
   - Follow `references/insets-keyboard.md`. Design A uses one native `InsetsOwner.kt` or the starter installer on `android.R.id.content`. Pay each inset and the IME once, without running maximums. Clear paid types to `Insets.NONE` so Sigrid `AppShell` needs no JS bridge. Android WebView versions before M136 cannot supply bars through CSS alone. Only for intentional drawing behind bars, Design B supplies `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` to Sigrid's `--safe-area-inset-*` and `--safe-area-max-inset-bottom`.
   - Keep `data-native-host` and overscroll under Sigrid `<TauriNative />` or an existing host shell provider. In Sigrid 0.0.54+ `tauri-plugin-sigrid` owns edge insets, keyboard, splash hold and bar contrast (`plugin:sigrid|set_system_bars`, `plugin:sigrid|app_ready`) across Android and iOS; in custom hosts match theme and ground natively behind the bars via `WindowInsetsControllerCompat` / `WKWebView`. See `references/plugins-mobile.md`.
   - Verify the full permission chain and distinguish denial, cancellation, timeout and failure per `references/permissions.md`. Register `tauri-plugin-haptics` under `#[cfg(mobile)]`. Check the installed `TAURI_PERMISSIONS.mobile` against the effective capabilities. Grant `haptics:allow-selection-feedback`, `haptics:allow-impact-feedback` and `haptics:allow-notification-feedback` on mobile, and `core:app:allow-register-listener`, `core:app:allow-remove-listener` and `core:app:allow-exit` on Android for the Back handler.
   - Browser-only paths report explicit outcomes. Android Back closes the top overlay before route history and sub-pages held in app state, keeps an overlay that refuses to close, and asks for a second root press in the Sigrid profile. Honor an existing system Back policy. Follow `references/migration-inventory.md`.
   - On migration remove legacy safe-area bridges, cold-start inset scripts, global haptic wrappers and Back hooks once their replacements own those actions. Record device checks as pending when no device is available.
3. **Phase 3 — Confirm native capabilities:** offer optional device capabilities in one prompt with current state, user value, permissions, store declarations and native code cost (camera/mic, photo/document import, native sign-in, saved passwords/passkeys, deep links, location, NFC/BLE, biometrics, push/background, notifications/exact alarms, file export/share, IAP, contacts/calendars). Wait for explicit selection or approval of a recommended set; record every answer including "no".
4. **Phase 4 — Implement and verify:** open only the needed references (`camera-media.md`, `google-auth-native.md`, `authentication.md`, `authentication-mobile.md`, `geolocation.md`, `nfc-bluetooth.md`, `device-security.md`, `push-background.md`, `notifications-alarms.md`, `file-export.md`, `iap.md`, `ipc-streaming.md`, `high-frequency-ui.md`, `platform-webviews.md`, `mobile-stale-builds.md`, `build-deploy-mobile.md`, `setup-mobile.md`, `debugging-mobile.md`, `distribution-android.md`, `distribution-ios.md`, `ci-cd-mobile.md`, `plugins-core.md`, `rust-patterns.md`, `frontend-patterns.md`, `testing.md`, `version-maintenance.md`, `sources.md`). Prefer official plugin -> reviewed community plugin -> narrow Kotlin/Swift bridge (`native-plugins.md`, `<package_root>/scripts/tauri-app-builder/shared/native-plugins.md`). Never mark a device flow verified from TypeScript compilation or a historical commit alone.

For single-feature requests, go straight to that feature and ask only what it touches. For `tauri.mobile-plugins`, use `references/native-plugins.md`, `<package_root>/scripts/tauri-app-builder/shared/native-plugins.md` and `audit/versions-2026-12-12.json`.

## Counter-review

Before every handoff, re-read the final diff or audit findings against the original request. Try to falsify the most important conclusion with a negative case, a second input path or a conflicting observation. Check adjacent platforms, failure paths and existing behavior. For read-only work keep the review read-only. Fix in-scope regressions and repeat affected checks. Record the counterexample tried, outcome, remaining risks and unexecuted tests in the output. Do not mark an unobserved device flow as passed.

## Output handoff

Read `tauri_core_scaffold` or `live_debug_report` from `recorded_outputs` when present. Return `mobile_native_contract` as a JSON string containing symptom/audit inventory, full native chain trace, confirmed capabilities (including "no" answers), changed files, verification matrix status (`references/testing.md`) and pending real-device checks. Submit via coordinator `step` or `record` with `map_id` and `capability`. Never edit `<state_dir>/map.md` or `<state_dir>/state.json` directly.

## Checks

- `counter_review_recorded`: The second pass names the challenged assumption, evidence, fixes and retest result or explicit verification limits.

- `mobile_chain_traced`: Every inspected/changed capability is traced across JS -> Tauri capability -> plugin registration -> native manifest/entitlement -> runtime permission -> callback -> UI result (or APK/build pipeline checked for stale builds).
- `mobile_baseline_applied_or_scoped`: Whole-app changes applied all five mobile baseline contracts (insets/keyboard single owner, overscroll lock, complete permission chains, non-silent browser fallbacks, Android Back contract).
- `mobile_capabilities_confirmed`: Optional device capabilities adding OS permissions, store declarations or native code were explicitly selected or approved by the user before implementation.
- `mobile_verification_recorded`: Report separates code inspection, build, tests and real-device observation per `references/testing.md`, keeping untested device flows explicitly pending.

## Sources

- Source: tauri-app-builder (static packaged snapshot `302fac235f2339a92810881d71b9b2f69a9505ed` derived from `source-v0.0.1`, MIT)
- Files: `skills/tauri-native-mobile/SKILL.md`, `skills/tauri-native-mobile/references/**` (39 topic references including `adaptive-interaction.md` and `google-auth-native.md` release Web client ID guidance), `skills/tauri-native-mobile/examples/{audio-acquisition.ts,capture-owner.ts}`, `skills/tauri-native-mobile/audit/{REVIEW.md,source-manifest.json,validation.json,versions-2026-11-16.json,versions-2026-12-12.json}`, `shared/native-plugins.md`.
- Skill-to-intent mapping: `tauri-native-mobile` maps to `tauri.mobile-audit`, `tauri.mobile-native` and `tauri.mobile-plugins`.
- Relations: complementary with `tauri-starter` (reads `tauri_core_scaffold` after starter scaffolds `src-tauri/` and checks Android toolchain); complementary with `tauri-native-desktop` for cross-platform apps; complementary with `tauri-live-debug` (live Android logcat/WebView debugging reads `references/debugging-mobile.md`).
