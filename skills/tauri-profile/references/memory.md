# Reduce Windows memory in a Tauri app

## Compare the same work

1. Establish which state costs the user memory. For "open and in the background", measure real interaction, a quiet foreground window and the actual background state separately. Include the return to use. Check whether closing hides the window or exits the app.
2. Record the executable path and revision, build profile, WebView2 runtime, window size, visible secondary windows, data, cache warmth and elapsed time since the last action. Use the same settings for both builds. A dev prerelease and an optimized release can differ even at the same product version. Disclose mismatches.
3. Keep the sampler outside the measured process tree. Close diagnostic tools for footprint runs. Warm the same route once. For a single-instance app, verify the running path, PID and start time after each launch. A second launch may just focus the installed build. Respect build and release permissions. Protect unsaved work before switching, and restore the original session if you changed it.
4. Choose one phase per capture. Repeat each pair under comparable conditions, alternating order when practical. Check actual sample times against the observed transitions. Discard a run if focus, input or window state departed from the scenario.

| `-Phase` label | What to reproduce |
|---|---|
| `startup` | Same cold or warm launch. The sampled peak can miss work before attachment. |
| `active` | Repeat the same interactions throughout sampling, with the same item count and pace. |
| `idle-focused` | Leave the app in front without input. Measure on either side of any idle timeout in separate runs. |
| `unfocused` | Another app is in front while the target remains visible. |
| `minimized` / `tray` | Measure each supported state separately, with the same background jobs. |
| `restored` | Reopen and repeat the first interaction. Also time the delay until it responds. |

### Collect and compare

Run from the skill folder. Replace the example PIDs with verified app PIDs. `-Phase` records the operator's label. It neither controls nor detects the window. `-DelaySeconds` pins the PID and waits before sampling so the operator can return focus. Choose a delay that covers the switch, the app's own idle threshold and settling time. Record the actual time since input separately.

```powershell
$settings = @{ Phase = 'idle-focused'; DelaySeconds = 75; Samples = 9; IntervalMs = 1000 }
$before = & .\scripts\profile.ps1 -ProcessId 4321 @settings
# After switching builds, repeat the same route, focus and last action.
$after = & .\scripts\profile.ps1 -ProcessId 5678 @settings
$pair = & .\scripts\compare.ps1 -Before $before -After $after | ConvertFrom-Json
$pair.groups.total.ramMiB
$pair.groups.total.privateMiB
$pair.groups.webview2.ramMiB
```

[compare.ps1](../scripts/compare.ps1) accepts the raw JSON strings from [profile.ps1](../scripts/profile.ps1). For saved captures, use `Get-Content -LiteralPath $path -Raw`. It requires the same phase, delay, interval and sample count (at least three), and stable process membership within each run. Keep the raw data for startup, short transitions and process churn. Investigate restarts and exits before repeating the settled comparison.

- Check `durationBeforeMs` and `durationAfterMs`. Query overhead varies. Match actual time windows and completed work. Check `processesBefore` and `processesAfter` in each group for added windows or missing helpers.
- Compare medians with their min–max ranges and run-to-run variation. `deltaMiB` and `deltaPct` use **after minus before**. A negative value means less memory. A zero baseline has no percentage. Use the measured total, since group medians need not add up.
- Report each phase separately with private resident RAM, private commit, the group responsible and any cost on return. A quiet window can still have focus. For example, 147.1 → 24.1 MiB resident after 75 seconds without input alongside 210.5 → 208.1 MiB committed suggests reduced residency. At 22 seconds, 152.3 → 152.5 MiB shows no comparable saving. Neither checkpoint measures typing or scrolling. Test those activities independently.

## Pick an intervention from the evidence

**Active use or high commit.** Identify the dominant group first. For WebView2 compare [live windows and loaded content](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance), retained data and decoded media. Open and close the same view to distinguish one-time loading from growing retention. Look for large lists kept mounted, queries retaining unused results, indexes rebuilt for a closed palette and secondary screens loaded on every launch. Bound inactive caches, release stale subscriptions or load secondary work on demand only where the trace supports it. Preserve unsaved input, offline queues and navigation state. Check first-open latency and refetches. For a large host or helper, trace its allocations separately.

**Visible but idle, or hidden with background work.** If the page must keep timers, IPC or connections alive, evaluate [MemoryUsageTargetLevel](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2_19). `LOW` is a best-effort hint and can page memory out. Set `NORMAL` explicitly on renewed activity. Memory can return during use. Measure the first response as well as the idle gain.

- Keep Windows controller access on the WebView thread through [Tauri's with_webview](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindow.html#method.with_webview). Check support for `ICoreWebView2_19` and surface failures. Keep other platforms and normal app behavior intact.
- Derive the target from visibility, minimization, foreground window, page input and dependent views. A WebView child can own keyboard focus. Losing focus alone does not mean the page is hidden. Keep a visible page drawing. A hidden main page may still drive a pinned window.
- Use an app-specific idle threshold. Avoid per-event IPC. Cancel stale idle timers, restore on first input or activation and reset after navigation or reload. Recompute when dependent windows open or close. Test rapid hide/show and switching focus while typing.

**Fully hidden and safe to pause.** Consider [TrySuspend and Resume](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2_3#trysuspend) only when the controller is invisible and pausing script timers is acceptable. Check both the call and asynchronous result, including a show during suspension. Use one policy per WebView. Avoid combining suspension with manual memory targets.

Before calling a change verified, test any required background job through its deadline with safe test data, restore the same view with its draft intact, and repeat the active workload. Report skipped checks and any regression in latency, CPU, network traffic or functionality. A smaller working set alone cannot establish that a leak was fixed.

## WebView2 and Servo on Windows

WebView2 Low used the least private resident RAM in a Windows 11 test of one hidden Tauri 2.11.5 window. Its median was 4.5 MiB below Normal and 15.4 MiB below Servo. The private commit ranges for the two WebView2 modes overlapped.

| Runtime | Private RAM, MiB | Private commit, MiB |
|---|---:|---:|
| WebView2 Normal | 110.1 (109.8–112.5) | 167.3 (165.9–168.8) |
| WebView2 Low | 105.6 (105.2–105.9) | 166.4 (165.8–168.9) |
| Servo 0.5.0 | 121.0 (120.3–121.0) | 170.3 (170.1–170.9) |

Each cell gives the median of three launch medians and their range. The test rotated the launch order, used a fresh process for every run and measured the full process tree. After the page loaded, each run waited ten seconds and collected three readings with a one-second pause between queries. All nine launches passed the same checks before and after sampling, including 1,000 order rows, a 1024 × 768 viewport and a 35,000-pixel list height.

Both development builds embedded the same HTML. WebView2 159.0.4402.78 reported the requested memory level and returned to Normal before the final page check. The [Servo runtime at the tested revision](https://github.com/copse-dev/tauri-runtime-servo/tree/2a67901aa8649241194244e78423dd8b6e9d59d5) ran in the host process. The test app created a temporary WGL context during WebView initialization, released it before sampling and loaded the page via `tauri://localhost/index.html`.

Use the result to choose what to test first on a hidden window. Repeat the comparison on your release build with representative input, background work and a timed restore. This test leaves interactive speed, GPU memory and leak behavior unmeasured.
