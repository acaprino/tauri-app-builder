#Requires -Version 5.1
[CmdletBinding()]
param([ValidateRange(1, 2147483647)][int]$ProcessId)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:OS -ne 'Windows_NT' -or [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') {
    throw 'Start the monitor on Windows with powershell.exe -STA -File monitor.ps1'
}

Add-Type -AssemblyName WindowsBase,PresentationCore,PresentationFramework
$window = [Windows.Markup.XamlReader]::Parse([IO.File]::ReadAllText("$PSScriptRoot/monitor.xaml"))
$ui = @{}
foreach ($name in 'Picker','Refresh','Attach','Pause','Target','Status','Ram','Commit','Peak','Delta','Scale','Plot','Empty','Breakdown','Note','SelectionError') {
    $ui[$name] = $window.FindName($name)
}

function Update-ProcessList {
    $selection = $ui.Picker.Text
    $view.listed = @{}
    $ui.Picker.ItemsSource = @(foreach ($app in (Get-Process | Sort-Object ProcessName,Id)) {
        try {
            $start = $app.StartTime
            if (!$start -or $app.Id -le 0) { continue }
            $view.listed[$app.Id] = $start.ToFileTimeUtc()
            '{0}  (PID {1})' -f $app.ProcessName, $app.Id
        } finally {
            if ($app -is [IDisposable]) { $app.Dispose() }
        }
    })
    $ui.Picker.Text = $selection
}

function Initialize-Table {
    $headers = 'Group','Processes','RAM (MiB)','Commit (MiB)','CPU (ms)','Threads','Handles'
    $cells = @{}
    foreach ($header in $headers) {
        $column = [Windows.Controls.ColumnDefinition]::new()
        if ($header -eq 'Commit (MiB)') { $column.Width = '1.3*' }
        $ui.Breakdown.ColumnDefinitions.Add($column)
    }
    $rows = 'Group','Host','WebView2','Other','Total'
    for ($i = 0; $i -lt $rows.Count; $i++) {
        $ui.Breakdown.RowDefinitions.Add([Windows.Controls.RowDefinition]::new())
        $cells[$rows[$i]] = @(for ($j = 0; $j -lt $headers.Count; $j++) {
            $cell = [Windows.Controls.TextBlock]::new()
            $cell.Padding = '6,6'
            if ($j) { $cell.TextAlignment = 'Right' }
            if (!$i) {
                $cell.Text = $headers[$j]
                $cell.Background = '#EDF2F8'
                $cell.FontSize = 13
            } elseif (!$j) { $cell.Text = $rows[$i] }
            if ($i -eq 4) {
                $cell.Background = '#F2F6FB'
                $cell.FontWeight = 'SemiBold'
            }
            [Windows.Controls.Grid]::SetRow($cell, $i)
            [Windows.Controls.Grid]::SetColumn($cell, $j)
            [void]$ui.Breakdown.Children.Add($cell)
            $cell
        })
    }
    $cells
}

function Update-Table($Sample) {
    foreach ($name in 'Host','WebView2','Other','Total') {
        $values = if ($Sample) {
            $group = $Sample.$name
            $group.pids.Count
            '{0:N1}' -f $group.ramMiB
            '{0:N1}' -f $group.privateMiB
            if ($null -eq $group.cpuMs) { '-' } else { '{0:N1}' -f $group.cpuMs }
            $group.threads
            $group.handles
        } else { @('-') * 6 }
        for ($i = 0; $i -lt 6; $i++) { $cells[$name][$i + 1].Text = $values[$i] }
    }
}

function Update-Plot {
    $plot = $ui.Plot
    $plot.Children.Clear()
    if (!$history.Count -or !$plot.ActualWidth) { return }
    $w = $plot.ActualWidth
    $h = $plot.ActualHeight
    $end = $history[-1].time
    $top = ($history | Measure-Object -Property ramMiB,privateMiB -Maximum | Measure-Object Maximum -Maximum).Maximum
    $limit = [math]::Max(10.0, [math]::Ceiling($top * 1.08 / 10) * 10)
    $ui.Scale.Text = '{0:N0}' -f $limit
    foreach ($ratio in 0,0.25,0.5,0.75,1) {
        $line = [Windows.Shapes.Line]::new()
        $line.X2 = $w
        $line.Y1 = $line.Y2 = ($h - 1) * $ratio
        $line.Stroke = '#DCE4EF'
        [void]$plot.Children.Add($line)
    }
    foreach ($metric in 'ramMiB','privateMiB') {
        $color = if ($metric -eq 'ramMiB') { '#1457BA' } else { '#A44716' }
        $segments = [Windows.Media.StreamGeometry]::new()
        $ctx = $segments.Open()
        try {
            $newLine = $true
            foreach ($point in $history) {
                $x = 3 + ($w - 6) * (1 - ($end - $point.time).TotalSeconds / 60)
                $y = ($h - 4) * (1 - $point.$metric / $limit) + 2
                $position = [Windows.Point]::new($x,$y)
                if ($newLine -or $point.gap) { $ctx.BeginFigure($position,$false,$false) }
                else { $ctx.LineTo($position,$true,$false) }
                $newLine = $false
            }
        } finally { $ctx.Close() }
        $path = [Windows.Shapes.Path]::new()
        $path.Data = $segments
        $path.Stroke = $color
        $path.StrokeThickness = 2.5
        if ($metric -eq 'privateMiB') { $path.StrokeDashArray = '4,2' }
        [void]$plot.Children.Add($path)
        $dot = [Windows.Shapes.Ellipse]::new()
        $dot.Width = $dot.Height = 6
        $dot.Fill = $color
        [Windows.Controls.Canvas]::SetLeft($dot, $x - 3)
        [Windows.Controls.Canvas]::SetTop($dot, $y - 3)
        [void]$plot.Children.Add($dot)
    }
}

function Show-Reading($Sample) {
    $time = [datetime]::Parse($Sample.atUtc).ToUniversalTime()
    if (!$view.gap) {
        $ui.Note.Text = 'CPU time over {0:N1} s. A dash means no comparable reading.' -f ($time - $history[-1].time).TotalSeconds
    }
    $ram = $Sample.total.ramMiB
    if (!$history.Count) { $view.baseline = $ram }
    $view.peak = [math]::Max([double]$view.peak, $ram)
    $history.Add([pscustomobject]@{
        time = $time; ramMiB = $ram; privateMiB = $Sample.total.privateMiB; gap = $view.gap
    })
    $view.gap = $false
    while ($history.Count -gt 120 -or ($time - $history[0].time).TotalSeconds -gt 60) { $history.RemoveAt(0) }
    $ui.Empty.Visibility = 'Collapsed'
    $ui.Status.Text = 'Live   {0:HH:mm:ss}' -f $time.ToLocalTime()
    $ui.Ram.Text = '{0:N1} MiB' -f $ram
    $ui.Commit.Text = '{0:N1} MiB' -f $Sample.total.privateMiB
    $ui.Peak.Text = '{0:N1} MiB' -f $view.peak
    $ui.Delta.Text = '{0:+0.0;-0.0;0.0} MiB' -f ($ram - $view.baseline)
    Update-Table $Sample
    Update-Plot
}

function Connect-Target {
    $choice = $ui.Picker.Text.Trim()
    if ($choice -notmatch '^(?:(.+)  \(PID (\d+)\)|(\d+))$') {
        $ui.SelectionError.Text = 'Select a process from the list or enter a numeric PID.'
        return
    }
    $app = $null
    try {
        $id = if ($Matches[2]) { [int]$Matches[2] } else { [int]$Matches[3] }
        if ($id -le 0) { throw 'Enter a positive process ID.' }
        $app = Get-Process -Id $id
        $started = $app.StartTime.ToFileTimeUtc()
        if ($Matches[1] -and ($app.ProcessName -ne $Matches[1] -or $view.listed[$id] -ne $started)) {
            throw 'The selected process has changed.'
        }
        $label = '{0}  (PID {1})' -f $app.ProcessName,$id
    } catch {
        $ui.SelectionError.Text = 'Cannot attach. Refresh the list and choose a running process you can access.'
        return
    } finally {
        if ($app) { $app.Dispose() }
    }
    $ui.SelectionError.Text = ''
    $view.id = $id
    $view.session = @{ Started = $started }
    $view.peak = 0
    $view.gap = $true
    $view.mode = 'live'
    $view.next = 0
    $history.Clear()
    $ui.Picker.Text = $label
    $ui.Target.Text = $label
    $ui.Status.Text = 'Connecting...'
    $ui.Pause.IsEnabled = $true
    $ui.Pause.Content = '_Pause'
    $ui.Note.Text = 'CPU time per sample interval. A dash means no comparable reading.'
    $ui.Empty.Text = 'Waiting for first sample...'
    $ui.Empty.Visibility = 'Visible'
    $ui.Scale.Text = ''
    foreach ($key in 'Ram','Commit','Peak','Delta') { $ui[$key].Text = '-' }
    Update-Table $null
    Update-Plot
}

function Switch-Sampling {
    if ($view.mode -eq 'live') {
        $view.mode = 'paused'
        $ui.Pause.Content = '_Resume'
        $ui.Status.Text = 'Paused'
        $ui.Note.Text = 'Sampling paused. The application is still running.'
    } elseif ($view.mode -eq 'paused') {
        $view.mode = 'live'
        $view.next = 0
        $view.gap = $true
        $ui.Pause.Content = '_Pause'
        $ui.Status.Text = 'Resuming...'
        $ui.Note.Text = 'CPU time starts with the next full interval.'
    }
    # A query already in progress belongs to the old interval.
    $view.session = @{ Started = $view.session.Started }
}

function Read-Counters {
    $reader = $view.reader
    if ($view.job) {
        if (!$view.job.IsCompleted) { return }
        $job = $view.job
        $view.job = $null
        try {
            $data = $reader.EndInvoke($job)
            if ($reader.HadErrors) { throw $reader.Streams.Error[0] }
        } catch {
            # Windows PowerShell 5.1 can lose the next result after EndInvoke throws.
            $reader.Dispose()
            $view.reader = [powershell]::Create()
            if ($view.pending -eq $view.session) { throw }
            return
        }
        if ($view.pending -eq $view.session) { Show-Reading $data[0] }
    }
    if ($view.mode -ne 'live' -or $clock.ElapsedMilliseconds -lt $view.next) { return }
    $view.pending = $view.session
    $reader.Commands.Clear()
    $reader.Streams.Error.Clear()
    [void]$reader.AddScript({
        param($Path,$TargetId,$State)
        $ErrorActionPreference = 'Stop'
        Set-StrictMode -Version Latest
        . $Path
        Get-ProfileSample $TargetId $State
    }).AddArgument("$PSScriptRoot/sample.ps1").AddArgument($view.id).AddArgument($view.pending)
    $view.job = $reader.BeginInvoke()
    $view.next = $clock.ElapsedMilliseconds + 2000
}

$view = @{ mode = 'idle'; job = $null }
$history = [Collections.Generic.List[object]]::new()
$clock = [Diagnostics.Stopwatch]::StartNew()
$cells = Initialize-Table
Update-Table $null
$timer = [Windows.Threading.DispatcherTimer]::new()
$timer.Interval = [timespan]::FromMilliseconds(150)
$timer.Add_Tick({
    try { Read-Counters } catch {
        $view.mode = 'stopped'
        $ui.Pause.IsEnabled = $false
        $ui.Status.Text = 'Stopped'
        $ui.Empty.Text = 'No data'
        $ui.Note.Text = "$($_.Exception.GetBaseException().Message) Refresh and attach again."
    }
})
$ui.Pause.Add_Click({ Switch-Sampling })
$ui.Attach.Add_Click({ Connect-Target })
$ui.Refresh.Add_Click({ Update-ProcessList })
$ui.Plot.Add_SizeChanged({ Update-Plot })
$window.Add_Loaded({
    Update-ProcessList
    if ($ProcessId) {
        $ui.Picker.Text = "$ProcessId"
        Connect-Target
    }
    [void]$ui.Picker.Focus()
    $timer.Start()
})

$view.reader = [powershell]::Create()
try {
    [void]$window.ShowDialog()
} finally {
    $timer.Stop()
    $view.reader.Dispose()
}
