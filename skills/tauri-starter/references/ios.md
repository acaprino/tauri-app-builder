# Run the iOS starter

On macOS, install Xcode and the Tauri iOS prerequisites. Confirm the application identifier, SDK and signing team before generating the Apple project.

For `--ui sigrid`, run `npm run ios:init` once, then `npm run tauri -- ios dev`. For an adapted app or plain web profile, use the app's package manager to run `tauri ios init` and `tauri ios dev`.

The [Sigrid profile](sigrid.md) uses the Swift code bundled in `tauri-plugin-sigrid`. Tauri links it during native integration. A separate Swift bridge would register the same work twice. Review previous manual launch covers and inset handlers when migrating.

On an actual device, check the first frame and its timeout, status bar contrast in both schemes, keyboard opening and closing, rotation, safe areas, link previews and navigation gestures. Report what you tested and which device and OS you used. A successful desktop build cannot verify Swift or the phone's behaviour.
