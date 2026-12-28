function Measure-Processes($Rows, $Previous) {
    $ram = $privateBytes = $handles = $threads = $cpuTicks = 0L
    $before = @{}
    foreach ($row in $Previous) { $before[$row.IDProcess] = $row }
    $comparable = $null -ne $Previous -and $before.Count -eq $Rows.Count
    foreach ($row in $Rows) {
        $ram += $row.WorkingSetPrivate
        $privateBytes += $row.PrivateBytes
        $handles += $row.HandleCount
        $threads += $row.ThreadCount
        $last = $before[$row.IDProcess]
        if (!$last -or $last.ElapsedTime -ne $row.ElapsedTime) {
            $comparable = $false
        } else {
            $cpuTicks += $row.PercentProcessorTime - $last.PercentProcessorTime
        }
    }
    [pscustomobject]@{
        pids = @(foreach ($row in $Rows) { $row.IDProcess })
        ramMiB = [math]::Round($ram / 1MB, 3)
        privateMiB = [math]::Round($privateBytes / 1MB, 3)
        handles = $handles
        threads = $threads
        cpuMs = if ($comparable) { $cpuTicks / [timespan]::TicksPerMillisecond } else { $null }
    }
}

function Get-ProcessTree([int]$RootId) {
    $fields = 'Name','IDProcess','CreatingProcessID','ElapsedTime','Timestamp_Sys100NS',
              'WorkingSetPrivate','PrivateBytes','HandleCount','ThreadCount','PercentProcessorTime'
    $rows = Get-CimInstance -ClassName Win32_PerfRawData_PerfProc_Process -Property $fields -OperationTimeoutSec 8
    $children = @{}
    $root = $null
    foreach ($row in $rows) {
        if ($row.IDProcess -eq $RootId) { $root = $row }
        $parent = $row.CreatingProcessID
        if (!$children.ContainsKey($parent)) { $children[$parent] = [Collections.Generic.List[object]]::new() }
        $children[$parent].Add($row)
    }
    if (!$root) { throw "Process $RootId missing from Windows performance counters." }

    $tree = [Collections.Generic.List[object]]::new()
    $tree.Add($root)
    $seen = @{ $root.IDProcess = $true }
    for ($i = 0; $i -lt $tree.Count; $i++) {
        $parent = $tree[$i]
        foreach ($field in $fields) {
            if ($null -eq $parent.$field) { throw "Missing $field for process $($parent.IDProcess)." }
        }
        foreach ($child in $children[$parent.IDProcess]) {
            # A parent PID can be reused. The raw elapsed-time counter stores the start tick.
            if ($null -eq $child.ElapsedTime) { throw "Missing ElapsedTime for process $($child.IDProcess)." }
            if ($child.ElapsedTime -lt $parent.ElapsedTime -or $seen.ContainsKey($child.IDProcess)) { continue }
            $seen[$child.IDProcess] = $true
            $tree.Add($child)
        }
    }
    $tree
}

function Get-ProfileSample([int]$ProcessId, [hashtable]$State) {
    $previous = $State['Previous']
    if (!$previous) { $previous = @{} }
    $tree = @(Get-ProcessTree $ProcessId)
    $root = $tree[0]
    if (!$State['Started']) { $State.Started = $root.ElapsedTime }
    if ($root.ElapsedTime -ne $State.Started) { throw "Process $ProcessId was replaced during sampling." }

    $descendants = @($tree | Select-Object -Skip 1)
    $webview = '^msedgewebview2(#\d+)?$'
    $groups = [ordered]@{
        host = @($root)
        webview2 = @($descendants | Where-Object Name -Match $webview)
        other = @($descendants | Where-Object Name -NotMatch $webview)
        total = $tree
    }
    $sample = [ordered]@{ atUtc = [datetime]::FromFileTimeUtc($root.Timestamp_Sys100NS).ToString('o') }
    foreach ($key in $groups.Keys) {
        $sample[$key] = Measure-Processes $groups[$key] $previous[$key]
    }
    $State.Previous = $groups
    [pscustomobject]$sample
}
