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

foreach ($run in $baseline,$candidate) {
    if (!$run.phase) { throw 'Label both captures with -Phase.' }
    if ($run.samples.Count -lt 3) { throw 'Collect at least three readings per phase.' }
    if ($run.durationMs -le 0) { throw 'The capture has no measurable duration.' }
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
        $value = $point.$Group.$Metric
        # ConvertFrom-Json reads fractional MiB as Decimal on Windows PowerShell 5.1.
        if ($value -isnot [decimal] -and $value -isnot [double] -and
            $value -isnot [long] -and $value -isnot [int]) {
            throw "Invalid $Group.$Metric reading."
        }
        if ($value -lt 0 -or [double]::IsNaN($value) -or [double]::IsInfinity($value)) {
            throw "Invalid $Group.$Metric reading."
        }
        [double]$value
    }
    $sorted = @($values | Sort-Object)
    $mid = [int][math]::Floor($sorted.Count / 2)
    $median = ($sorted[$mid] + $sorted[$sorted.Count - 1 - $mid]) / 2
    [ordered]@{ median = $median; min = $sorted[0]; max = $sorted[-1] }
}

$groups = [ordered]@{}
foreach ($group in 'host','webview2','other','total') {
    $groups[$group] = [ordered]@{
        processesBefore = $baseline.samples[0].$group.pids.Count
        processesAfter = $candidate.samples[0].$group.pids.Count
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
