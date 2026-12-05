# Tauri App Builder on antigravity

Install this complete adapter directory as the host's native plugin/package, including its manifest and entrypoint. `skills/tauri-app-builder` holds the standalone runtime, catalog, license notices and offline `GUIDE.html`. Install the discovery entries `skills/tauri-app-builder-starter`, `skills/tauri-app-builder-desktop`, `skills/tauri-app-builder-mobile`, `skills/tauri-app-builder-live-debug` beside it, in the same skills folder: each holds only a SKILL.md that runs the runtime of `skills/tauri-app-builder`. Open `skills/tauri-app-builder/GUIDE.html` for this release's illustrated decision graph and commands. The universal fallback is `python muro.py` inside that folder. See README.md in the source project for current verification limits.

This package absorbs these skills or plugins: `tauri-native-desktop`, `tauri-native-mobile`, `tauri-starter`, `tauri-live-debug`. If any is installed on this host, switch it off: hosts pick a skill by its description, and an installed original competes with this coordinator for the same requests.

MCP server `tauri`: registered automatically through the plugin's root `mcp_config.json`, with `${PLUGIN_ROOT}` expanded by the host, and started from this package's own files. If a server with the same tools is already configured on this host (the original this package absorbed), remove it: two copies offer the same tools twice. A server's tools ask for permission; `agy -p` cannot ask and denies them, so allow them for that run with `agy -p "<request>" --settings '{"permissions":{"allow":["mcp(*)"]}}'` (run live), which allows every MCP tool of that session.

`policy.md`, the Muro system section, registers automatically through the plugin's `rules/AGENTS.md`, which Antigravity merges into its rules while the plugin is enabled (run live on agy 1.5.19). Its own guide says always-on rules share a 20,000-token budget and a rule over it reaches the model as a path to read instead of its text: with large rules of your own or of other plugins, this policy may arrive that way (not run live). Install or load the complete adapter as a native plugin/package; copying only its skills does not load the policy. The factory never edits host configuration or changes permissions.

## Install

```sh
agy plugin install <path of this folder>
```

Antigravity IDE shares `~/.gemini/config` with `agy`, so plugins installed here are available to both. Everything this release declares is active from the next session: there is no further step.
