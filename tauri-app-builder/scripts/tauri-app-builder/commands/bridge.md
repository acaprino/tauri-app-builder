---
description: Connect a Tauri 2 project to this plugin's tauri MCP server by adding the debug-only MCP bridge crate.
argument-hint: [project path]
---

Set up `tauri-plugin-mcp-bridge` in the Tauri 2 project at `$ARGUMENTS` (default: the current directory). The `tauri` MCP server of this plugin can only drive an app that registers the bridge.

1. **Check the versions first.** Read the Cargo manifest, lockfiles, Tauri config and capabilities. Bridge 0.13.3 declares tauri ^2.12.2 (>=2.12.2 and <3) and Rust 1.90. Check the maximum resolved MSRV. Tauri 2.13 needs Rust 1.92, window-state 2.5.1 needs 1.94. For a different bridge inspect its published manifest. Report conflicts before upgrading dependencies.
2. **Take the exact steps from the server.** Call the `get_setup_instructions` tool of the `tauri` MCP server (registered under `tauri`, `tauri-app-builder_tauri`, or `mcp__plugin_tauri-app-builder_tauri__<tool>` depending on the host; check deferred/lazy MCP tools first) and follow it for the crate version, the registration and any capability permission. If the server's tools are not available, ask the user to check that this plugin's `tauri` MCP server is connected in their host (for example `/mcp` in Claude Code), then stop.
3. **Register it for debug builds only.** Put the plugin behind `#[cfg(debug_assertions)]` so a release build never contains it. On desktop bind it to `127.0.0.1` with `Builder::new().bind_address("127.0.0.1").build()`: the default is `0.0.0.0`, which exposes script execution and IPC to the local network. How a phone or emulator reaches the bridge was not verified: if the target is a device, say so and ask before choosing the bind.
4. **Scope development access.** Limit `mcp-bridge:default` to debug windows. The 0.13.3 server requires `app.withGlobalTauri: true` only for `ipc_monitor`. It exposes `window.__TAURI__` to page scripts. Ask before enabling it and use a dev-only config overlay. Inspect the merged release config to prove these additions are absent.
5. **Show the diff before applying it.** Change only `Cargo.toml`, the builder registration, `tauri.conf.json` and the capability file.
6. **Prove the connection.** Ask the user to restart `tauri dev`, then call `driver_session` to start a session and `manage_window` with `action: "list"`. Report what answered. If nothing did, say so and give the first failing step. Do not claim the bridge works from the diff alone.

Finish with the files changed, the resolved versions and whether step 6 ran.
