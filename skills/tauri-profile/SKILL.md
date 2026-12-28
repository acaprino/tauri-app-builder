---
name: tauri-profile
description: Profile a Windows Tauri 2 or Rust app, monitor a PID with a live memory graph, investigate leaks or high CPU, reduce WebView2 memory, or compare builds during use, idle, tray and restore. Excludes build performance and other operating systems.
---

# Profile a Windows app

## Monitor a live process

For `monitor` or a request to watch a process in a live window, launch [monitor.ps1](scripts/monitor.ps1) on an interactive Windows desktop. Use the script in this installed skill. The viewer works independently of the app, without a restart or MCP bridge.

From the skill directory, launch it in a separate process so the caller can return while the window stays open.

```powershell
$scriptPath = (Resolve-Path -LiteralPath '.\scripts\monitor.ps1').Path
$options = "-NoProfile -STA -File `"$scriptPath`""
$viewer = Start-Process powershell.exe -WindowStyle Hidden -ArgumentList $options -PassThru
```

For a supplied PID, verify the target as below and append ` -ProcessId 4321` to the options **before** launching, substituting only the validated positive integer. Otherwise open the picker. Check that the viewer's process presents a window before reporting success. On failure surface the error. Leave the viewer running. Closing it ends only monitoring.

**Attach** starts a fresh history. **Pause** freezes the display and stops new queries. **Resume** leaves a gap for elapsed time. The chart covers the last 60 seconds. Peak and change refer to the current attachment. The table shows the latest group measurements. If the app exits, the last reading stays visible until a new attachment. Stay read-only in this mode.

## Investigate or repair

Use `verify` by default. Measure, identify the likely owner and recommend a change without editing the project. In `fix` mode, or when the user explicitly requests a repair or optimization, make a targeted change supported by the evidence and repeat the measurement. An explicit `verify` always stays read-only. Treat a scenario as a description of user actions, never executable input.

For **high RAM, optimization or a build comparison**, use the [Windows memory guide](references/memory.md). It covers matched captures, how to reduce active allocations and how to keep a background WebView responsive. A large stable footprint can warrant optimization without a leak.

For interpretation of supplied numbers or saved captures, answer from that evidence without attaching to a process. Identify what the figures establish and which measurement would resolve any uncertainty.

## Find the right process

1. Run the sampler on the same Windows machine as the test app. For a requested VM, use its interactive desktop, toolchain or approved build artifacts, and guest PIDs. Keep builds and tests off the user's workstation. Identify the binary from Cargo, the launch configuration or a standalone executable path. Use `Get-Process -Name 'my-app' | Select-Object Id,Path,StartTime` with that name. Verify any supplied PID against the intended executable. Select the app itself, excluding Cargo, Vite, the terminal and individual WebView2 processes. If multiple candidates remain, ask for the PID.
2. Record the build profile, runtime version when known, window state, data set and exact action to repeat. Prefer a representative release build for footprint comparisons. If a launch or build is needed, follow the project's permissions. Without an authorized running target, report what's missing and the exact way to start it. Never attach to unrelated apps.

## Measure

Run [profile.ps1](scripts/profile.ps1) from the **installed skill directory** using Windows PowerShell 5.1 or PowerShell 7. Replace the example PID with the verified integer. No bridge or app instrumentation is required for these counters.

```powershell
& .\scripts\profile.ps1 -ProcessId 4321 -Samples 10 -IntervalMs 1000
```

The script writes JSON to stdout. Keep captures local. `durationMs` spans the first and last UTC readings. `IntervalMs` is the pause between queries and excludes query time. Use one sample only for a checkpoint. Check `processId` and `startedUtc` across captures. Start a fresh baseline after a restart. On a counter error, report the error and the missing measurement.

- `host`, `webview2` and `other` split the live process tree by PID. `total` includes all three. Check `other.pids` for sidecars and unrelated programs launched by the app. A shared browser outside the tree, orphaned children and short-lived processes can be missed. An empty WebView2 group proves only that no matching descendant was seen.
- `ramMiB` is the private working set in RAM. `privateMiB` is private committed memory. They overlap. Do not add them. Neither measures shared pages, GPU memory or just the Rust heap. The report gives sampled peaks and first-to-last changes for both. These deltas describe one run.
- `changedGroups` lists groups whose membership changed between samples, including replacement under the same PID. Inspect raw samples around each change. A process exit can dominate the total.
- `cpuMs` is CPU time across threads since the previous sample. Compare over equal elapsed times. A null means the first observation or a change in process membership. Track `handles` and `threads` as well.

## Reproduce and attribute

1. Warm up once. Take an idle baseline and observe normal variation. With a safe local fixture, repeat the same action and its cleanup in three equal batches, for example five opens and closes of Settings per batch. Capture during activity and at each return to the same idle state after the same wait. Compare with an equally long idle run. Record completed cycles and process changes.
2. Use existing automation or the [live debug skill](../tauri-live-debug/SKILL.md) for a connected development build, respecting its rules for real commands and input. For manual steps, coordinate the action and record only the cycles actually performed. Without a reproducible action, report the idle observations and the missing trigger. Never run destructive actions on production data.
3. Compare settled private bytes, handles and threads by group across batches. Separate transient peaks, a cache that stabilizes, sustained growth and a large steady footprint. A rising working set or positive delta alone cannot establish a leak. For CPU, isolate the busy interval and capture a matching stack trace.

| Where the cost appears | Evidence to seek before editing |
|---|---|
| Host or sidecar | Compare live allocation stacks with a Windows heap trace or an existing instrumented build. Inspect retained buffers, unbounded queues, tasks, reference cycles and handles at their owner. Use CPU samples with symbols for hot paths. |
| WebView2 | Compare [Edge heap snapshots](https://learn.microsoft.com/en-us/microsoft-edge/devtools/memory-problems/heap-snapshots) after identical cleanup. Trace retaining references to detached nodes, listeners, timers or subscriptions. Check which windows actually close. JavaScript heap snapshots cover only part of WebView2. |
| High steady footprint | Follow the [memory guide](references/memory.md) for phase comparisons and WebView2 lifecycle choices. |

Keep sensitive dumps out of the repository. If a trace is unavailable, use a focused lifetime test or bounded diagnostic counters in an authorized test build. Report a suspected cause as such until evidence ties the symptom to its owner.

## Fix and prove

In `fix`, establish a focused regression test or repeatable baseline. Trace the relevant code and callers. Make the smallest change at the owner of the retained resource or expensive operation. Preserve user edits, window semantics and required background work. Avoid forced working-set trims, process kills, security changes and runtime swaps. If the evidence is insufficient, leave the source unchanged and name the next measurement.

For WebView2, inspect existing memory and visibility controls before adding one. Test the actual tray path separately from minimizing. Verify Normal on return, including error recovery, and preserve any work the hidden page owns. See the [transition checks](references/memory.md#verify-the-webview2-transitions).

Run the relevant checks. Launch the changed build under the same conditions and replay the baseline, workload and cleanup. Compare per-cycle growth, settled values and peaks against idle variation. Use `compare.ps1` for RAM, commit and CPU by group. Time the first successful interaction separately. Verify the feature still works. If only a debug build was measured, limit the claim to that build.

Report **verified**, **inconclusive** or **blocked**, the target and scenario, before/after numbers by group, evidence with source locations, changes or proposed fix, tests and remaining gaps. Only claim a repair when the reproducer improves beyond noise and the functional check passes. If it does not, explain the failed hypothesis and identify any unverified edits.
