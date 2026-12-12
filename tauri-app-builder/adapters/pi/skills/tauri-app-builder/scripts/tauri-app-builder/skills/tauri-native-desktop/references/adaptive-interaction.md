# Desktop layout, input and event ownership

## Inspect the app as a window

Inventory each WebviewWindow and each embedded view. Record its OS frame, minimum usable bounds, scale, initial and restored monitor, theme and keyboard path. Use the OS frame by default. Keep a custom drag region clear of controls and hit-test maximize, resize and system-menu regions on the shipped OS. Prefer system font, native title bar and menu accelerators. Use restrained platform spacing and system selection and focus colors. Keep desktop density for mouse users and make controls operable on a hybrid touchscreen without relying on hover.

Size each pane from its actual container. Collapse a sidebar before content clips, keep essential commands reachable and preserve one route and selection across the transition. Use a shrinking center track (minmax(0, 1fr)) and explicit scroll owners. Test at 100%, 150% and 200% zoom, narrow split-screen and a disconnected external monitor. Use CSS pixels for page layout. Tauri resize and move payloads are physical pixels. Convert once using the current scale factor if the window API expects logical units. Re-query after a monitor transition. Clamp to the current work area, including negative monitor origins. Never resize from the same unguarded resize callback.

## One command per action

Route toolbar, native menu, accelerators, assistive activation and context commands to the same action and enablement check. Prefer native file dialogs and desktop link opening via scoped plugin calls. Keep the system edit menu for input, selection and clipboard work. Verify Cmd on macOS and Ctrl on Windows/Linux, AltGr, IME composition, repeat, Escape, Tab order and focus return. Do not swallow keys globally. Reserve pointer capture for real drags. Handle cancellation and lost capture. Maintain a keyboard alternative and test a touch-to-mouse transition on a hybrid device.

## Window event contract

- Register per-window listeners once with getCurrentWindow().listen. For Tauri window events use a matching window target. App-wide broadcast, WebView and window events have different audiences. Never broadcast secrets. Validate payloads and keep privileged effects behind scoped commands.
- Use the window's focus/blur and scale change events for native state. Follow prefers-color-scheme for the page and check actual OS theme events per target. Linux may omit native theme notifications. Do not close a draft or assume suspension on blur. Size changes update layout immediately in CSS. Coalesce expensive work and persist placement after settling.
- A listener registration resolves asynchronously. Guard late callbacks, release a handle returned after teardown, and release all earlier registrations if a later one fails. Handle rejected subscriptions visibly. Prefer a single state owner with idempotent transitions. For React test setup → cleanup → setup, hot reload and a second window. Do not log keystrokes, personal paths or IPC payloads.
- On a dirty close request prevent close synchronously, then show one owned prompt. Re-entry while waiting must not show a second prompt. Clear the guard on cancel, restore focus and permit exactly one approved close. Distinguish hide, close, quit and restart. Recover unsaved work from checkpoints if a renderer or process exits before cleanup.

## Counter-review

Reproduce the original issue in a second window and on a second scale. Disconnect a monitor, reopen, resize rapidly, toggle theme and press Escape during composition. Retry an action during a pending native dialog. Check event counts, no leaked listeners or duplicate IPC calls and no changes to browser behavior in a shared frontend. Report evidence by OS and leave unknowns explicit.

Sources include [Tauri window API](https://v2.tauri.app/reference/javascript/api/namespacewindow/), [event targets](https://v2.tauri.app/develop/calling-frontend/), [Windows scaling](https://learn.microsoft.com/windows/win32/hidpi/high-dpi-desktop-application-development-on-windows) and [Apple keyboards](https://developer.apple.com/design/human-interface-guidelines/keyboards).
