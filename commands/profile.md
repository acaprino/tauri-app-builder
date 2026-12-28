---
description: Watch a Windows process, investigate memory and CPU, compare builds or optimize WebView2 and measure again.
argument-hint: "[monitor | verify | fix] [PID] [scenario]"
context: fork
agent: tauri-app-builder:profiler
---

Apply the `tauri-profile` skill in `${CLAUDE_PLUGIN_ROOT}/skills/tauri-profile` to this Windows application. The request is `$ARGUMENTS`. Interpret it as a mode, optional app PID and scenario in plain language. Never pass it through to a shell. Default to `verify`. For `monitor`, open the interactive window with the optional PID and leave it running for the user.
