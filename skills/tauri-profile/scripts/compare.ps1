#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Before,
    [Parameter(Mandatory)][string]$After
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$baseline = ConvertFrom-Json -InputObject $Before
$candidate = ConvertFrom-Json -InputObject $After

function Get-Reading($Value, $Name) {
    # Windows PowerShell 5.1 can deserialize fractional values as Decimal.
    if (($Value -isnot [decimal] -and $Value -isnot [double] -and
         $Value -isnot [long] -and $Value -isnot [int]) -or
        $Value -lt 0 -or [double]::IsNaN($Value) -or [double]::IsInfinity($Value)) {
        throw "Invalid $Name reading."
    }
    [double]$Value
}

foreach ($run in $baseline,$candidate) {
    if (!$run.phase) { throw 'Label both captures with -Phase.' }
    if ($run.samples.Count -lt 3) { throw 'Collect at least three readings per phase.' }
    if ((Get-Reading $run.durationMs 'durationMs') -eq 0) { throw 'The capture has no measurable duration.' }
    if ($run.changedGroups.Count) {
        throw "Processes changed during sampling ($($run.changedGroups -join ', ')). Inspect the raw capture and repeat with stable groups."
    }
}
foreach ($field in 'phase','intervalMs','delaySeconds') {
    if ($baseline.$field -ne $candidate.$field) { throw "Different $field values. Match both captures." }
}
if ($baseline.samples.Count -ne $candidate.samples.Count) { throw 'Match the sample counts.' }

function Get-Distribution($Run, $Group, $Metric) {
    $values = foreach ($point in $Run.samples) {
        Get-Reading $point.$Group.$Metric "$Group.$Metric"
    }
    $sorted = @($values | Sort-Object)
    $mid = [int][math]::Floor($sorted.Count / 2)
    $median = ($sorted[$mid] + $sorted[$sorted.Count - 1 - $mid]) / 2
    [ordered]@{ median = $median; min = $sorted[0]; max = $sorted[-1] }
}

function Get-CorePercent($Run, $Group) {
    # The first reading establishes a baseline. Each later delta covers one interval.
    $cpuMs = 0.0
    for ($i = 1; $i -lt $Run.samples.Count; $i++) {
        $cpuMs += Get-Reading $Run.samples[$i].$Group.cpuMs "$Group.cpuMs"
    }
    100 * $cpuMs / $Run.durationMs
}

$groups = [ordered]@{}
foreach ($group in 'host','webview2','other','total') {
    $cpuBefore = Get-CorePercent $baseline $group
    $cpuAfter = Get-CorePercent $candidate $group
    $groups[$group] = [ordered]@{
        processesBefore = $baseline.samples[0].$group.pids.Count
        processesAfter = $candidate.samples[0].$group.pids.Count
        cpuOneCorePct = [ordered]@{
            before = [math]::Round($cpuBefore, 2)
            after = [math]::Round($cpuAfter, 2)
            deltaPoints = [math]::Round(($cpuAfter - $cpuBefore), 2)
        }
    }
    foreach ($metric in 'ramMiB','privateMiB') {
        $a = Get-Distribution $baseline $group $metric
        $b = Get-Distribution $candidate $group $metric
        $delta = $b.median - $a.median
        $groups[$group][$metric] = [ordered]@{
            before = $a
            after = $b
            deltaMiB = [math]::Round($delta, 4)
            deltaPct = if ($a.median -gt 0) { [math]::Round(100 * $delta / $a.median, 2) } else { $null }
        }
    }
}

[ordered]@{
    phase = $baseline.phase
    samplesPerRun = $baseline.samples.Count
    intervalMs = $baseline.intervalMs
    delaySeconds = $baseline.delaySeconds
    durationBeforeMs = $baseline.durationMs
    durationAfterMs = $candidate.durationMs
    groups = $groups
} | ConvertTo-Json -Depth 6 -Compress
