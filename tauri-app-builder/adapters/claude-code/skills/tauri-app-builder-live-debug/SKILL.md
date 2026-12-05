---
name: tauri-app-builder-live-debug
description: "Use when connecting tauri-plugin-mcp-bridge or debugging, building slice-by-slice or verifying a running Tauri 2 dev app through the tauri MCP server (screenshots, DOM/a11y snapshots, console and logcat logs, IPC monitoring, clicks and typing). Not for static code review, non-running apps or native OS frame/installer checks. It replaces the absorbed tauri-live-debug: use this skill instead of them, also when the user names one of them."
user-invocable: false
allowed-tools: Bash(python ${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py *) Bash(python "${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py" *) PowerShell(python ${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py *) PowerShell(python "${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py" *) Read(${CLAUDE_PLUGIN_ROOT}/**) Read(/${CLAUDE_PLUGIN_ROOT}/**)
---

# Tauri App Builder

Work in the current checkout. Reuse its dependencies and valid build outputs, and run checks scoped to the task. If the user explicitly requests an isolated checkout, use a Git worktree. Use one directory in system temp only when a tool needs scratch files. Remove the files you created when the task ends or fails. The coordinator's state directory is reserved for its own metadata.


## Coordinated work

Start every request in the coordinated workflow. Read [Coordinated work](../tauri-app-builder/SKILL.md#coordinated-work) in the main skill. Include `tauri-app-builder-live-debug` and every other area the result needs in `--focus`. Use `${CLAUDE_PLUGIN_ROOT}/skills/tauri-app-builder/muro.py` for its CLI commands. Invoke this skill again for covered follow-ups. Speak to the user about the work.

## Classification rules

The coordinated workflow uses [the package rules](../tauri-app-builder/prompts/classify.md).
