# Tauri App Builder Router

## Runtime contract

This catalog routes Tauri 2 development, native integration and live WebView debugging requests by meaning. On `classification-required`, the runtime returns `prompts/classify.md` plus task, stack and catalog metadata; the host AI chooses explicit capability and intent pairs (or `no_match` / `needs_clarification`), and Python validates catalog binding, outputs and step order without keyword matching or fallback routing.

Automatic detection emits `stack:tauri` for a Tauri manifest hint. Verify the major in the active app and its lockfiles before applying Tauri 2 instructions. Reserve `stack:tauri-2` for a confirmed host.

## Capabilities

| id | role | when | after | outputs | intents |
|---|---|---|---|---|---|
| tauri-live-debug | live-webview-runtime | — | — | live_debug_report | tauri.mcp-bridge-setup, tauri.live-debug, tauri.live-build, tauri.live-verify |
| tauri-native-desktop | desktop-integration | — | — | desktop_native_contract | tauri.desktop-audit, tauri.desktop-native, tauri.desktop-plugins |
| tauri-native-mobile | mobile-integration | — | — | mobile_native_contract | tauri.mobile-audit, tauri.mobile-native, tauri.mobile-plugins |
| tauri-starter | project-scaffold | — | — | tauri_core_scaffold | tauri.new-app, tauri.adapt-web-app, tauri.android-starter |

Sigrid is an optional UI profile. Select the starter for new apps or an existing static web app, and the relevant native capabilities for changes to a Tauri app. Select both native capabilities for cross-platform integration. Preserve existing host shell ownership, themes, frames and navigation. Web-only design stays out of scope.

## Harmonization record

- Source absorbed: tauri-app-builder (static packaged snapshot `302fac235f2339a92810881d71b9b2f69a9505ed` derived from `source-v0.0.1`, MIT)
- Four skills map cleanly to four non-overlapping on-demand capabilities with distinct outputs (`tauri_core_scaffold`, `desktop_native_contract`, `mobile_native_contract`, `live_debug_report`) and zero absorbed domain policy or tool hooks (only Muro's host routing integration).
- Upstream slash commands (`/tauri-app-builder:bridge`, `:debug`, `:build`, `:verify`) become explicit intents on `tauri-live-debug` (`tauri.mcp-bridge-setup`, `tauri.live-debug`, `tauri.live-build`, `tauri.live-verify`), while their packaged procedures stay intact under `commands/`.
- Complementary handoffs use `reads` rather than mandatory `after` prerequisites so each capability runs standalone on existing projects and chains smoothly when starting a new app, adding desktop/mobile behavior, or verifying live.
- The `tauri` MCP server (`npx -y @hypothesi/tauri-mcp-server@0.13.3`) is declared in `delivery.json` (`mcp_servers`) so every supported host registers it automatically, with all 19 tools recorded in `server_review` as `registered` (and no `package_server` because the server also exposes 3 prompts).
- LLM review (separate from mechanical validation): verified single-step routing for starter, desktop, mobile and live-debug requests, multi-step flows (starter + desktop/mobile, debug + verify), out-of-scope rejections (web-only restyling, Tauri 1/3, unrelated backend work) and ambiguity prompts.
