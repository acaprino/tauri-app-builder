$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$collector = Join-Path $PSScriptRoot '../skills/tauri-profile/scripts/profile.ps1'
$compare = Join-Path $PSScriptRoot '../skills/tauri-profile/scripts/compare.ps1'

function New-CounterRow($Id, $Parent, $Start, $Name, $Ram, $Commit) {
    [pscustomobject]@{
        IDProcess = [uint32]$Id
        CreatingProcessID = [uint32]$Parent
        ElapsedTime = [uint64]$Start
        Name = $Name
        WorkingSetPrivate = $Ram * 1MB
        PrivateBytes = $Commit * 1MB
        HandleCount = 8
        ThreadCount = 2
        Timestamp_Sys100NS = 134429248706845553
        PercentProcessorTime = 1000000
    }
}

# Replace the Windows counter provider only, exercising the script's public JSON output.
& {
    function Get-CimInstance {
        New-CounterRow 2 1 11 'msedgewebview2#1' 4 8
        New-CounterRow 1 90 10 'demo' 20 30
        New-CounterRow 3 2 12 'msedgewebview2' 7 11
        New-CounterRow 4 1 12 'sidecar' 2 5
        New-CounterRow 5 1 8 'old-child' 100 200
        New-CounterRow 6 90 10 'msedgewebview2#3' 100 200
    }
    $report = & $collector -ProcessId 1 -Samples 1 | ConvertFrom-Json
    $first = $report.samples[0]
    if ($first.host.privateMiB -ne 30 -or $first.webview2.privateMiB -ne 19 -or
        $first.other.privateMiB -ne 5 -or $first.total.privateMiB -ne 54 -or
        $first.total.ramMiB -ne 33 -or $first.total.handles -ne 32 -or
        $first.total.threads -ne 8 -or ($first.webview2.pids -join ',') -ne '2,3') {
        throw 'Incorrect process attribution or counters.'
    }
}

& {
    function Get-CimInstance { New-CounterRow 42 1 11 'app' 8 12 }
    $sample = (& $collector -ProcessId 42 -Samples 1 | ConvertFrom-Json).samples[0]
    if ($sample.webview2.pids.Count -ne 0 -or $sample.other.privateMiB -ne 0 -or
        $sample.total.ramMiB -ne 8) { throw 'A standalone app should have empty child groups.' }
}

& {
    $steps = [Collections.Queue]::new()
    foreach ($index in 0..2) {
        $row = New-CounterRow 12 1 11 'app' 8 (10,30,12)[$index]
        $row.Timestamp_Sys100NS += $index * 10000000
        $row.PercentProcessorTime += $index * 500000
        $steps.Enqueue($row)
    }
    function Get-CimInstance {
        $steps.Dequeue()
        if ($steps.Count -eq 1) { New-CounterRow 13 12 14 'msedgewebview2' 7 11 }
    }
    $report = & $collector -ProcessId 12 -Samples 3 -IntervalMs 250 -Phase active | ConvertFrom-Json
    if ($report.phase -ne 'active' -or $report.intervalMs -ne 250 -or
        $report.durationMs -ne 2000 -or $report.deltaRamMiB -ne 0 -or
        ($report.changedGroups -join ',') -ne 'webview2') {
        throw 'Missing phase, measured time span or transient WebView2 process.'
    }
    if ($report.samples.Count -ne 3 -or $report.peakPrivateMiB -ne 41 -or
        $report.deltaPrivateMiB -ne 2 -or $report.peakRamMiB -ne 15 -or
        $null -ne $report.samples[0].host.cpuMs -or $report.samples[1].host.cpuMs -ne 50 -or
        $null -ne $report.samples[2].total.cpuMs -or $report.samples[2].webview2.pids.Count -ne 0) {
        throw "Unexpected peaks, delta or interval CPU: $($report | ConvertTo-Json -Depth 6 -Compress)"
    }
}

function Assert-ProfileError($Action, $Expected) {
    try { & $Action } catch {
        if ($_.Exception.Message -like $Expected) { return }
        throw
    }
    throw "Expected an error matching $Expected"
}

& {
    function Get-CimInstance { New-CounterRow 2 1 11 'app' 8 12 }
    Assert-ProfileError { & $collector -ProcessId 3 -Samples 1 } '*Process 3 missing*'
    Assert-ProfileError { & $collector -ProcessId 0 } '*ProcessId*'
    Assert-ProfileError { & $collector -ProcessId 2 -Samples 0 } '*Samples*'
    Assert-ProfileError { & $collector -ProcessId 2 -IntervalMs 10 } '*IntervalMs*'
}

& {
    $start = [Collections.Queue]::new()
    $start.Enqueue(10)
    $start.Enqueue(20)
    function Get-CimInstance { New-CounterRow 9 1 ($start.Dequeue()) 'app' 8 12 }
    Assert-ProfileError { & $collector -ProcessId 9 -Samples 2 -IntervalMs 250 } '*Process 9 was replaced*'
}

& {
    function Get-CimInstance {
        $row = New-CounterRow 9 1 11 'app' 8 12
        $row.WorkingSetPrivate = $null
        $row
    }
    Assert-ProfileError { & $collector -ProcessId 9 -Samples 1 } '*WorkingSetPrivate*'
}

& {
    function Get-CimInstance {
        New-CounterRow 9 1 11 'app' 8 12
        $child = New-CounterRow 10 9 12 'msedgewebview2' 7 11
        $child.ElapsedTime = $null
        $child
    }
    Assert-ProfileError { & $collector -ProcessId 9 -Samples 1 } '*ElapsedTime*10*'
}

& {
    # The first reading after the wait must still belong to the selected process.
    function Get-CimInstance { New-CounterRow $PID 0 42 'replacement' 7 11 }
    Assert-ProfileError { & $collector -ProcessId $PID -DelaySeconds 1 -Samples 1 } '*was replaced*'
}

& {
    # A resident-page reduction can leave committed memory unchanged.
    $steps = [Collections.Queue]::new()
    foreach ($ram in 137,250.125,138,136,15,14,100,13.25) { $steps.Enqueue($ram) }
    function Start-Sleep {}
    function Get-CimInstance {
        $hostRow = New-CounterRow 20 1 11 'app' 10 20
        $hostRow.Timestamp_Sys100NS += (8 - $steps.Count) * 10000000
        $hostRow
        New-CounterRow 21 20 12 'msedgewebview2' ($steps.Dequeue()) 190
    }
    $before = & $collector -ProcessId 20 -Samples 4 -Phase idle-focused
    $after = & $collector -ProcessId 20 -Samples 4 -Phase idle-focused
    $result = & $compare -Before $before -After $after | ConvertFrom-Json
    $ram = $result.groups.total.ramMiB
    if ($result.phase -ne 'idle-focused' -or $result.samplesPerRun -ne 4 -or
        $ram.before.median -ne 147.5 -or $ram.before.max -ne 260.125 -or $ram.after.min -ne 23.25 -or
        $ram.after.median -ne 24.5 -or $ram.deltaMiB -ne -123 -or $ram.deltaPct -ne -83.39 -or
        $result.groups.webview2.ramMiB.deltaMiB -ne -123 -or
        $result.groups.total.privateMiB.deltaMiB -ne 0 -or
        $null -ne $result.groups.other.ramMiB.deltaPct) {
        throw 'Expected independent median and range comparisons for RAM and commit by group.'
    }

    # Equal sample counts can cover different elapsed times. CPU can span several cores.
    $a = $before | ConvertFrom-Json
    $b = $after | ConvertFrom-Json
    $b.durationMs = 4000
    foreach ($n in 1..3) {
        $a.samples[$n].webview2.cpuMs = $a.samples[$n].total.cpuMs = 1250
        $b.samples[$n].webview2.cpuMs = $b.samples[$n].total.cpuMs = 1000
    }
    $first = $a | ConvertTo-Json -Depth 6
    $pair = & $compare $first ($b | ConvertTo-Json -Depth 6) | ConvertFrom-Json
    $cpu = $pair.groups.total.cpuOneCorePct
    if ($cpu.before -ne 125 -or $cpu.after -ne 75 -or $cpu.deltaPoints -ne -50 -or
        $pair.groups.webview2.cpuOneCorePct.before -ne 125 -or $pair.groups.host.cpuOneCorePct.after -ne 0) {
        throw 'Expected CPU time per logical core divided by the actual capture duration.'
    }
    foreach ($invalid in $null,-1,'150') {
        $b.samples[2].total.cpuMs = $invalid
        Assert-ProfileError { & $compare $first ($b | ConvertTo-Json -Depth 6) } '*total.cpuMs*'
    }
    $b.durationMs = '4000'
    Assert-ProfileError { & $compare $first ($b | ConvertTo-Json -Depth 6) } '*durationMs*'

    $different = $after | ConvertFrom-Json
    foreach ($field in 'phase','intervalMs','delaySeconds') {
        $saved = $different.$field
        $different.$field = if ($field -eq 'phase') { 'active' } else { 5 }
        Assert-ProfileError { & $compare $before ($different | ConvertTo-Json -Depth 6) } "*$field*"
        $different.$field = $saved
    }
    $different.samples = @($different.samples[0..2])
    Assert-ProfileError { & $compare $before ($different | ConvertTo-Json -Depth 6) } '*sample counts*'
    $different.samples = @($different.samples[0])
    Assert-ProfileError { & $compare $before ($different | ConvertTo-Json -Depth 6) } '*three*'
    $different = $after | ConvertFrom-Json
    $different.samples[1].webview2.privateMiB = $null
    Assert-ProfileError { & $compare $before ($different | ConvertTo-Json -Depth 6) } '*webview2.privateMiB*'
    $different.phase = ''
    Assert-ProfileError { & $compare $before ($different | ConvertTo-Json -Depth 6) } '*-Phase*'
}

& {
    # A browser restart can reuse the same PID and look like a memory saving.
    $ticks = [Collections.Queue]::new()
    foreach ($tick in 12,12,12,12,22,22) { $ticks.Enqueue($tick) }
    function Start-Sleep {}
    function Get-CimInstance {
        $appRow = New-CounterRow 20 1 11 'app' 10 20
        $appRow.Timestamp_Sys100NS += (6 - $ticks.Count) * 10000000
        $appRow
        $tick = $ticks.Dequeue()
        New-CounterRow 21 20 $tick 'msedgewebview2' (152 - $tick) 190
    }
    $before = & $collector -ProcessId 20 -Samples 3 -Phase tray
    $after = & $collector -ProcessId 20 -Samples 3 -Phase tray
    Assert-ProfileError { & $compare $before $after } '*webview2*'
}

# Exercise the actual counter provider with this test host only.
$live = & $collector -ProcessId $PID -Samples 1 | ConvertFrom-Json
$expectedStart = (Get-Process -Id $PID).StartTime.ToUniversalTime()
if (([datetime]$live.startedUtc).ToUniversalTime() -ne $expectedStart -or
    $live.samples[0].host.pids[0] -ne $PID -or $live.samples[0].host.privateMiB -le 0) {
    throw 'The Windows counters did not identify this test host.'
}
Write-Output 'Windows profile tests passed.'
