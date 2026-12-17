# iOS: generate the Apple project and install the native WKWebView bridge

Use this on macOS with Xcode after scaffolding. Compare the generated project with [sigrid.md](sigrid.md) and `tauri-native-mobile` iOS distribution rules.

## 1. Initialize iOS and install the Swift bridge

```sh
npm run tauri -- ios init
node src-tauri/ios/install-ios.mjs
```

New Sigrid projects can run `npm run ios:init` for both commands together.

The installer copies `src-tauri/ios/SigridIosBridge.swift` into `src-tauri/gen/apple/Sources/<app>/SigridIosBridge.swift` (refusing unexpected drift if modified) and enables the `ios-bridge` Cargo feature in `src-tauri/Cargo.toml` so Rust's `#[cfg(all(target_os = "ios", feature = "ios-bridge"))]` calls link cleanly.

Verify that `SigridIosBridge.swift` is listed in the Xcode target's **Build Phases → Compile Sources** before building.

## 2. What the native iOS layer gives you

| Native behaviour | Where it lives | Effect |
|---|---|---|
| Remove Safari `< > Done` bar above keyboard | `tauri.conf.json` (`"disableInputAccessoryView": true`) | Native Tauri 2.13 `WKWebView` option; no private-API swizzling |
| Disable Force Touch link preview popups | `tauri.conf.json` (`"allowLinkPreview": false`) | Prevents browser-style link previews on UI controls |
| Disable document rubber-banding | `SigridIosBridge.swift` (`scrollView.bounces = false`) | Locks the app frame while inner scroll areas keep native scrolling |
| Disable `WKWebView` edge-swipe | `SigridIosBridge.swift` (`allowsBackForwardNavigationGestures = false`) | Lets Sigrid's 1:1 `NavPages` edge swipe own back gestures cleanly |
| Status bar style + WebView ground sync | `set_system_bars` → `sigrid_ios_set_system_bars` | Syncs `window.overrideUserInterfaceStyle` and `WKWebView`/`scrollView` background colour (zero white flash in overscroll/keyboard) |
| Zero-flash launch screen hold | `app_ready` → `sigrid_ios_app_ready` | Holds a theme-matched launch cover overlay until Sigrid paints its first frame (3s failsafe) |

## 3. Device verification

Test on an iOS simulator and physical device in both light and dark schemes, portrait and landscape:

1. Cold launch shows no white flash between `LaunchScreen.storyboard` and Sigrid's first painted screen.
2. Focusing an input opens the software keyboard without the Safari `< > Done` accessory bar and without page zoom (`16px` Sigrid coarse fields).
3. Switching light/dark updates status bar text contrast and the background behind safe areas immediately.
4. Swiping from the leading edge in `NavPages` tracks the finger 1:1 without triggering `WKWebView` history navigation.
5. Pulling past the top or bottom of the shell does not rubber-band the header or bottom tabs.
