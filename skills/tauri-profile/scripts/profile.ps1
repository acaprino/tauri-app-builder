#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateRange(1, 2147483647)][int]$ProcessId,
    [ValidateRange(1, 300)][int]$Samples = 10,
    [ValidateRange(250, 60000)][int]$IntervalMs = 1000,
    [ValidateRange(0, 3600)][int]$DelaySeconds = 0,
    [ValidateSet('startup','active','idle-focused','unfocused','minimized','tray','restored')]
    [string]$Phase
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:OS -ne 'Windows_NT') { throw 'Profiling requires Windows and local CIM performance counters.' }

. "$PSScriptRoot/sample.ps1"
$state = @{}
if ($DelaySeconds) {
    # Pin the target before the operator switches focus or waits for idle.
    $target = Get-Process -Id $ProcessId
    try { $state.Started = $target.StartTime.ToFileTimeUtc() }
    finally { $target.Dispose() }
    Start-Sleep -Seconds $DelaySeconds
}
$series = @(for ($n = 0; $n -lt $Samples; $n++) {
    if ($n) { Start-Sleep -Milliseconds $IntervalMs }
    Get-ProfileSample $ProcessId $state
})

$duration = [datetimeoffset]::Parse($series[-1].atUtc) - [datetimeoffset]::Parse($series[0].atUtc)
[ordered]@{
    processId = $ProcessId
    startedUtc = [datetime]::FromFileTimeUtc($state.Started).ToString('o')
    phase = $Phase
    delaySeconds = $DelaySeconds
    intervalMs = $IntervalMs
    durationMs = [math]::Round($duration.TotalMilliseconds, 3)
    changedGroups = @(foreach ($group in 'host','webview2','other') {
        # After the first sample, CPU is null only when PID or start tick membership changed.
        for ($i = 1; $i -lt $series.Count; $i++) {
            if ($null -eq $series[$i].$group.cpuMs) { $group; break }
        }
    })
    peakRamMiB = ($series.total | Measure-Object ramMiB -Maximum).Maximum
    peakPrivateMiB = ($series.total | Measure-Object privateMiB -Maximum).Maximum
    deltaRamMiB = [math]::Round($series[-1].total.ramMiB - $series[0].total.ramMiB, 3)
    deltaPrivateMiB = [math]::Round($series[-1].total.privateMiB - $series[0].total.privateMiB, 3)
    samples = $series
} | ConvertTo-Json -Depth 6 -Compress
