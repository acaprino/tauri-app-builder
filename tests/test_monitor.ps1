# Run in its own STA PowerShell process. Drive the real WPF controls off screen.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName WindowsBase,PresentationCore,PresentationFramework
$monitor = Join-Path $PSScriptRoot '../skills/tauri-profile/scripts/monitor.ps1'
$check = @{ stage = 0; timer = [Diagnostics.Stopwatch]::StartNew(); failure = $null }
$probe = [Windows.Threading.DispatcherTimer]::new()
$probe.Interval = [timespan]::FromMilliseconds(150)
$application = [Windows.Application]::new()
$application.ShutdownMode = 'OnExplicitShutdown'

function Invoke-Click($Control) {
    $Control.RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent))
}

$hide = [Windows.RoutedEventHandler]{
    param($Sender, $Event)
    $Sender.Left = -30000
    $Sender.Top = -30000
    $Sender.ShowInTaskbar = $false
    $Sender.Width = $Sender.MinWidth
    $Sender.Height = $Sender.MinHeight
}
[Windows.EventManager]::RegisterClassHandler([Windows.Window], [Windows.FrameworkElement]::LoadedEvent, $hide)

$start = [Diagnostics.ProcessStartInfo]::new()
$start.FileName = (Get-Process -Id $PID).Path
$start.Arguments = '-NoProfile -NonInteractive -Command "[void][Console]::ReadLine()"'
$start.UseShellExecute = $false
$start.RedirectStandardInput = $true
$start.CreateNoWindow = $true
$child = [Diagnostics.Process]::Start($start)

# Simulate a PID reused by the same executable between listing and attaching.
function Get-Process([int]$Id) {
    if ($Id) {
        Microsoft.PowerShell.Management\Get-Process -Id $Id
    } elseif ($check.stage -eq 2 -and !$check.ContainsKey('stale')) {
        $check.stale = $true
        $child | Select-Object Id,ProcessName,@{n='StartTime';e={$_.StartTime.AddSeconds(-1)}}
    } else {
        Microsoft.PowerShell.Management\Get-Process
    }
}

$probe.Add_Tick({
    if (!$application.Windows.Count) { return }
    $dialog = $application.Windows[0]
    $picker = $dialog.FindName('Picker')
    $pause = $dialog.FindName('Pause')
    $status = $dialog.FindName('Status').Text
    $ram = $dialog.FindName('Ram').Text
    try {
        if ($check.timer.Elapsed.TotalSeconds -gt 40) {
            throw "Timeout at stage $($check.stage), $status, $($dialog.FindName('Note').Text)"
        }
        switch ($check.stage) {
            0 {
                if ($status -notlike 'Live*') { return }
                if ($ram -notlike '* MiB') { throw 'No memory reading.' }
                $picker.Text = 'invalid'
                Invoke-Click $dialog.FindName('Attach')
                $check.stage = 'plot'
            }
            'plot' {
                $lines = @($dialog.FindName('Plot').Children | Where-Object {
                    $_ -is [Windows.Shapes.Path] -and $_.Data.Bounds.Width -gt 0
                })
                if ($lines.Count -ne 2) { return }
                if ($dialog.FindName('SelectionError').Text -notlike '*numeric PID*') {
                    throw 'A new reading overwrote the attach error.'
                }
                Invoke-Click $pause
                $check.reading = $ram
                $check.wait = $check.timer.Elapsed.TotalSeconds + 3
                $check.stage = 1
            }
            1 {
                if ($check.timer.Elapsed.TotalSeconds -lt $check.wait) { return }
                if ($status -ne 'Paused' -or $check.reading -ne $ram) { throw 'Pause failed.' }
                Invoke-Click $pause
                $check.stage = 2
            }
            2 {
                if ($status -notlike 'Live*') { return }
                Invoke-Click $dialog.FindName('Refresh')
                $picker.SelectedItem = $picker.Items | Where-Object { $_ -like "* (PID $($child.Id))" } | Select-Object -First 1
                Invoke-Click $dialog.FindName('Attach')
                if ($dialog.FindName('SelectionError').Text -notlike '*Cannot attach*' -or
                    $dialog.FindName('Target').Text -notlike "* (PID $PID)") {
                    throw 'The monitor attached to a reused process ID from a stale list.'
                }
                Invoke-Click $dialog.FindName('Refresh')
                $picker.SelectedItem = $picker.Items | Where-Object { $_ -like "* (PID $($child.Id))" } | Select-Object -First 1
                Invoke-Click $dialog.FindName('Attach')
                if ($dialog.FindName('Target').Text -notlike "* (PID $($child.Id))" -or $dialog.FindName('Ram').Text -ne '-') {
                    throw 'Selecting another process did not clear the old readings.'
                }
                $check.stage = 3
            }
            3 {
                if ($status -notlike 'Live*') { return }
                $child.StandardInput.Close()
                $check.stage = 4
            }
            4 {
                if ($status -ne 'Stopped') { return }
                if ($pause.IsEnabled -or !$child.HasExited) { throw 'Target exit was not handled.' }
                $picker.Text = 'invalid'
                Invoke-Click $dialog.FindName('Attach')
                if ($dialog.FindName('SelectionError').Text -notlike '*numeric PID*') { throw 'Invalid target accepted.' }
                $picker.Text = "$PID"
                Invoke-Click $dialog.FindName('Attach')
                $check.stage = 5
            }
            5 {
                if ($status -notlike 'Live*') { return }
                $check.stage = 6
                $probe.Stop()
                $dialog.Close()
            }
        }
    } catch { $check.failure = $_; $probe.Stop(); $dialog.Close() }
})

try {
    $probe.Start()
    & $monitor -ProcessId $PID
    if ($check.failure) { throw $check.failure }
    if ($check.stage -ne 6) { throw 'Window closed before all controls were tested.' }
    Write-Output 'Live monitor passed: attach, plot, pause, resume, switch, exit and reconnect.'
} finally {
    $probe.Stop()
    $application.Shutdown()
    if (!$child.HasExited) { $child.StandardInput.Close() }
    [void]$child.WaitForExit(5000)
    $child.Dispose()
}
