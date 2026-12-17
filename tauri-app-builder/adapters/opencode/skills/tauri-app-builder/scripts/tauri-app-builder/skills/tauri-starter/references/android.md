# Android: check the toolchain, then build and run

Use this after scaffolding. Compare the current CLI template with the [dated observations](verification.md). An SDK check does not prove that Gradle has the required platform, build tools, licenses or a connected device.

## 1. Check the requested target

```sh
node <skill-dir>/scripts/check-android.mjs --target x86_64
```

Use `aarch64` for a phone of that ABI. Omit the option to require both. Exit 2 indicates invalid arguments. Exit 1 lists missing items in JSON. Stop and report those items without installing tools. Check JDK 17+ (java and javac under JAVA_HOME or on PATH), ANDROID_HOME with android.jar, aapt2 and adb, NDK_HOME with the LLVM toolchain and the requested rustup target. Compare installed versions and accepted SDK licenses against the generated Gradle project separately. Prefer a supported NDK with 16 KB page support.

## 2. Things that bite

- Keep the project and `CARGO_HOME` on the same volume: plugin sources on another volume can break the Kotlin build (see `tauri-native-mobile`).
- On Windows, Developer Mode must be on for the symlinks Tauri creates.
- `android init` installs all four Android Rust targets with rustup, which writes into `RUSTUP_HOME`. On a small system disk run it with `--skip-targets-install` and install only the targets you build for.
- Give every project its own Cargo target directory. Sharing one `CARGO_TARGET_DIR` between projects made a second project's Android build fail with `Unresolved reference 'TauriActivity'`: the cached `wry` build did not regenerate the Kotlin files into the new project. Rebuilding with the project's own `target` fixed it (see `tauri-native-mobile` on stale builds).
- Record the versions you actually used (CLI, crates, JDK, Gradle, AGP, SDK platform, NDK); a newer release is not a tested combination.

## 3. Generate the Android project and build an APK

```text
npm run tauri -- android init --skip-targets-install
node src-tauri/android/install-insets.mjs              # Design A (default): native content padding + smooth IME
# or for immersive edge-to-edge behind transparent bars (CoverLayout, media, maps):
node src-tauri/android/install-insets.mjs --design=b   # Design B: CSS --safe-top|right|bottom|left + native IME
npm run tauri -- android build --apk --debug --target x86_64
```

The [Sigrid profile](sigrid.md) installs the kept `applySigridBars` and `releaseSigridSplash` methods with the inset listener and uses its own Back policy. Both Design A and Design B attach a `WindowInsetsAnimationCompat.Callback` for frame-by-frame IME keyboard animation, set `WebView.OVER_SCROLL_NEVER`, suppress browser long-press context menus outside editable text inputs, and hold a launch splash (`androidx.core:core-splashscreen` when added to `build.gradle.kts`, or a theme-matched cover view) until `app_ready` fires (3-second failsafe). The default Back notes below apply to `--ui web`. New projects can run `npm run android:init` for the first two commands together. The installer accepts a stock CLI 2.13 activity and is safe to repeat. It refuses modified templates. Review the generated diff after every regeneration. For an adapted application, first inspect existing inset handling. If the host already owns any edge or the IME, merge deliberately instead of running the installer. Compare `src-tauri/android/insets.kt.inc` (or `insets-design-b.kt.inc`), the activity, the merged manifest and the page. Never add duplicate keyboard subtraction.

`init` writes `src-tauri/gen/android`; run it after the identifier is final and review a diff before regenerating. The generated project takes its compile and target SDK from Tauri's template (37 here) and Gradle installs a missing SDK platform itself once the SDK licence is accepted. The first build takes several minutes. Expected: `src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk`. The file name says universal but it holds only the ABI you asked for: check with `aapt2 dump badging <apk>` (the `native-code` line). Use `--target aarch64` for a phone.

Review these three shipping defaults before distribution.

- **Launcher icon.** The project carries Tauri's own icon. Run `npm run tauri -- icon <source>` after `init`, and again after every regeneration: it writes the Android icons into `gen/android`, not into `icons/`. A JSON manifest as the source (`android_bg`, `android_fg`, `android_monochrome`) gives the adaptive icon its layers. The icon pages do not cover a notification's small icon: give notifications a drawable of their own.
- **Backup.** Android backs the app's data up unless the manifest says otherwise (`android:allowBackup` defaults to true). For data that must stay on the phone set it to false and add `android:dataExtractionRules` with both a `<cloud-backup>` and a `<device-transfer>` section; see device security in `tauri-native-mobile`.
- **Target SDK.** Tauri's configuration has no field for the compile or target SDK (only `minSdkVersion` and the version code): the template of the installed CLI decides, so a CLI update can raise it. Record the value, keep it in the tracked Gradle file and run the app on a system image of that API level. Here the target was 37 and the emulator API 36, so target-37 behavior was not observed.

## 4. Install and run

```text
adb install -r <apk>
adb shell monkey -p <identifier> -c android.intent.category.LAUNCHER 1
```

Expect Connected, Android and the resolved versions. The page should remain inside all edges. Open Tauri documentation should open the system browser. The desktop window-state probe must be absent. Tap Events, edit the filter, rotate, dismiss the IME, return with Back and background/resume. Verify one result per action and an unobstructed bottom bar. The sample uses a history entry for Events. At the root the system owns predictive Back. Decide separately whether the product needs a second-press guard.

To drive the page from the computer, forward the WebView's DevTools socket: find `webview_devtools_remote_<pid>` in `adb shell cat /proc/net/unix`, then `adb forward tcp:<port> localabstract:<that name>`. This is the same view as `chrome://inspect`.

## 5. Device verification

Record build output, OS, WebView and whether the app was installed. Exercise cutouts, gesture and three-button navigation, landscape cold start, split screen, large fonts and repeated keyboard show/hide on an emulator and real hardware. Probe all four CSS insets after native padding. They should be zero. Confirm the layout shrinks only once and returns to its original bounds. Use the mobile insets guide for the diagnostic procedure. Run `tauri android dev` separately from the APK workflow.

## 6. Emulator notes

Hardware acceleration must be usable (`emulator -accel-check`). On Windows the windowed emulator hung twice on a crash-report dialog; `emulator -avd <name> -no-window -gpu swiftshader_indirect` was stable, and screenshots and input still work through adb.
