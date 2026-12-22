# New app: from an empty directory to a running window

Use this path when there is no web app yet. It writes the shared `src-tauri` core and a responsive diagnostics shell (plain HTML and TypeScript with Vite, no framework). For an existing web app use `adapt-web-app.md`.

For Sigrid see [sigrid.md](sigrid.md), use Node 22.12+ and append `--ui sigrid`. At steps 4 and 5 exercise Focus, Settings, Commands and the native bridge checks in that guide. The diagnostics probes below apply to `--ui web`.

## Before you start

Check, and stop at the first missing item (name it to the user):

```text
rustc --version        Rust 1.94 or newer for window-state 2.5.1
node --version         Node ^20.19.0 or >=22.12.0 (Vite 8), prefer a supported LTS
```

See [verification](verification.md) for what was built. Preserve both generated lockfiles. Review the resolved dependencies and their engine requirements before refreshing either one.

On Windows the Visual Studio Build Tools with the C++ workload and the WebView2 runtime are also needed. Android steps have their own check in `android.md`; iOS steps on macOS are in `ios.md`.

## Steps

1. **Decide three values.** The product name (shown in the title bar; Tauri refuses `/ \ : * ? " < > |` in it, so the script does too), the identifier (reverse-DNS such as `com.example.notes`, letters and digits in each segment, starting with a letter, no Java keywords) and the crate name (lowercase kebab-case such as `notes`). Pick the target directory.
2. **Instantiate.** Run the skill's script. `<skill-dir>` is this skill's own directory.

   ```text
   node <skill-dir>/scripts/instantiate.mjs --mode new --target <dir> --name "<Product Name>" --id <identifier> --crate <crate-name>
   ```

   Expected: one line of JSON listing the files written, exit code 0. Exit 3 means something would have been overwritten and nothing was written; exit 2 is an invalid value; exit 4 is a placeholder left in the template. Never work around an exit code by deleting the user's files.
3. **Install.** In the target directory run `npm install`. This also installs the Tauri CLI for this project; always run it as `npm run tauri -- <command>`.
4. **Run.** `npm run tauri -- dev`. The first build compiles the Tauri crates and takes several minutes. Expected: a window titled with the product name opens and shows Connected and Windows in Overview.
5. **Check the page.** Confirm the app and Tauri versions. Open Tauri documentation should open the system browser and leave the app in place. Check window permissions should report a specific ACL denial. An unexpected grant or inconclusive result needs investigation. Exercise Events with keyboard, touch and mouse, filter and clear the list, resize, then return to Overview. Relaunch and verify saved placement and second-instance focus. A standalone browser must show Browser preview and skip native probes.
6. **Check the recovery (Windows).** Follow the kill test in section 6 of `wiring.md` on the packaged build: after the renderer is stopped the page returns by itself; after the browser process is stopped the app restarts.
7. **Check the packaged build.** `npm run tauri -- build --no-bundle`, then start `src-tauri/target/release/<crate-name>.exe` without the dev server. Expected: the same page, with no white flash before it in the light and in the dark theme. A window that appears only after about three seconds means that the page never called `app_ready`. Installers are not part of this check.

## After the start

The core and the page are a baseline, not a product. Continue with `tauri-native-desktop` for desktop behavior and `tauri-native-mobile` for Android and iOS, and see `wiring.md` for what each part of the core is for and where to add to it.
