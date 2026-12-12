---
name: tauri-app-builder-mobile
description: "Use when porting, building, debugging or auditing Tauri 2 Android and iOS apps: compatible upgrades, touch, Sigrid themes, components and navigation, adaptive layout, safe areas, lifecycle events, migration inventory, native permissions, camera and microphone, Google/Firebase or Apple sign-in, deep links, Android insets and keyboard, Android Back, geolocation, NFC/BLE, biometrics, push and exact alarms, file export, mobile plugins, stale builds and store delivery. Not for web-only UI or desktop-only behavior. It replaces the absorbed tauri-native-mobile: use this skill instead of them, also when the user names one of them."
user-invocable: false
allowed-tools: Bash(python ${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py *) Bash(python "${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py" *) PowerShell(python ${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py *) PowerShell(python "${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py" *) Read(${CLAUDE_PLUGIN_ROOT}/**) Read(/${CLAUDE_PLUGIN_ROOT}/**)
---

# Tauri App Builder

Work in the current checkout. Reuse its dependencies and valid build outputs, and run checks scoped to the task. If the user explicitly requests an isolated checkout, use a Git worktree. Use one directory in system temp only when a tool needs scratch files. Remove the files you created when the task ends or fails. The coordinator's state directory is reserved for its own metadata.


## Coordinated work

Start every request in the coordinated workflow. Read [Coordinated work](../tauri-app-builder/SKILL.md#coordinated-work) in the main skill. Include `tauri-app-builder-mobile` and every other area the result needs in `--focus`. Use `${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py` for its CLI commands. Invoke this skill again for covered follow-ups. Speak to the user about the work.

## Classification rules

The coordinated workflow uses [the package rules](../tauri-app-builder/prompts/classify.md).
