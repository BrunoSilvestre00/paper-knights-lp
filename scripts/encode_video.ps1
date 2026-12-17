param(
    [Parameter(Mandatory=$true)][string]$InputVideo,
    [Parameter(Mandatory=$true)][string]$OutputVideo,
    [int]$Width = 1280,
    [int]$Height = 720,
    [int]$Fps = 30,
    [double]$TrimStart = 0.0,
    [string]$EditList = '',
    [string]$MixedAudio = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null = [Windows.Storage.StorageFolder,Windows.Storage,ContentType=WindowsRuntime]
$null = [Windows.Media.Transcoding.MediaTranscoder,Windows.Media.Transcoding,ContentType=WindowsRuntime]
$null = [Windows.Media.MediaProperties.MediaEncodingProfile,Windows.Media.MediaProperties,ContentType=WindowsRuntime]

function Wait-WinRTResult($Operation, [Type]$ResultType) {
    $method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Count -eq 1 -and
        $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
    } | Select-Object -First 1
    $task = $method.MakeGenericMethod($ResultType).Invoke($null, @($Operation))
    $task.Wait()
    return $task.Result
}

$sourcePath = (Resolve-Path -LiteralPath $InputVideo).Path
$outputPath = [System.IO.Path]::GetFullPath($OutputVideo)
$parent = Split-Path -Parent $outputPath
if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent | Out-Null }
$source = Wait-WinRTResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync($sourcePath)) ([Windows.Storage.StorageFile])
$folder = Wait-WinRTResult ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($parent)) ([Windows.Storage.StorageFolder])
$target = Wait-WinRTResult ($folder.CreateFileAsync([System.IO.Path]::GetFileName($outputPath), [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
$profile = [Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp4([Windows.Media.MediaProperties.VideoEncodingQuality]::HD1080p)
$profile.Video.Width = $Width
$profile.Video.Height = $Height
$profile.Video.FrameRate.Numerator = $Fps
$profile.Video.FrameRate.Denominator = 1
$profile.Video.Bitrate = 2200000
$profile.Audio.Bitrate = 96000
$profile.Audio.ChannelCount = 2
$profile.Audio.SampleRate = 48000
if ($TrimStart -gt 0 -or $EditList) {
    $null = [Windows.Media.Editing.MediaClip,Windows.Media.Editing,ContentType=WindowsRuntime]
    $null = [Windows.Media.Editing.MediaComposition,Windows.Media.Editing,ContentType=WindowsRuntime]
    $composition = [Windows.Media.Editing.MediaComposition]::new()
    $collection = [System.Collections.Generic.ICollection[Windows.Media.Editing.MediaClip]]
    if ($EditList) {
        $edits = (Get-Content -LiteralPath $EditList -Raw -Encoding UTF8 | ConvertFrom-Json).edits
        if (-not $edits -or $edits.Count -lt 1) { throw 'Empty edit list.' }
        foreach ($edit in $edits) {
            $clip = Wait-WinRTResult ([Windows.Media.Editing.MediaClip]::CreateFromFileAsync($source)) ([Windows.Media.Editing.MediaClip])
            $duration = $clip.OriginalDuration.TotalSeconds
            if ($edit.start -lt 0 -or $edit.end -le $edit.start -or $edit.end -gt $duration) { throw "Invalid edit: $($edit.name)" }
            $clip.TrimTimeFromStart = [TimeSpan]::FromSeconds($edit.start)
            $clip.TrimTimeFromEnd = [TimeSpan]::FromSeconds($duration-$edit.end)
            if ($MixedAudio) { $clip.Volume = 0.0 }
            $collection.GetMethod('Add').Invoke($composition.Clips, @($clip))
        }
    } else {
        $clip = Wait-WinRTResult ([Windows.Media.Editing.MediaClip]::CreateFromFileAsync($source)) ([Windows.Media.Editing.MediaClip])
        $clip.TrimTimeFromStart = [TimeSpan]::FromSeconds($TrimStart)
        $collection.GetMethod('Add').Invoke($composition.Clips, @($clip))
    }
    if ($MixedAudio) {
        $null = [Windows.Media.Editing.BackgroundAudioTrack,Windows.Media.Editing,ContentType=WindowsRuntime]
        $musicFile = Wait-WinRTResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path -LiteralPath $MixedAudio).Path)) ([Windows.Storage.StorageFile])
        $track = Wait-WinRTResult ([Windows.Media.Editing.BackgroundAudioTrack]::CreateFromFileAsync($musicFile)) ([Windows.Media.Editing.BackgroundAudioTrack])
        $trackCollection = [System.Collections.Generic.ICollection[Windows.Media.Editing.BackgroundAudioTrack]]
        $trackCollection.GetMethod('Add').Invoke($composition.BackgroundAudioTracks,@($track))
    }
    $operation = $composition.RenderToFileAsync($target, [Windows.Media.Editing.MediaTrimmingPreference]::Precise, $profile)
    $method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Count -eq 2 -and
        $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperationWithProgress`2'
    } | Select-Object -First 1
    $task = $method.MakeGenericMethod([Windows.Media.Transcoding.TranscodeFailureReason], [double]).Invoke($null, @($operation))
    $task.Wait()
    if ([int]$task.Result -ne 0) { throw "Video render failed: $($task.Result)" }
    Write-Output "Encoded H.264/AAC (trim $TrimStart s): $outputPath"
    exit 0
}
$transcoder = [Windows.Media.Transcoding.MediaTranscoder]::new()
$transcoder.AlwaysReencode = $true
$transcoder.HardwareAccelerationEnabled = $true
$prepared = Wait-WinRTResult ($transcoder.PrepareFileTranscodeAsync($source, $target, $profile)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if (-not $prepared.CanTranscode) { throw "Windows could not transcode this Movie Maker file: $($prepared.FailureReason)" }
$operation = $prepared.TranscodeAsync()
$method = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Count -eq 1 -and
    $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1'
} | Select-Object -First 1
$task = $method.MakeGenericMethod([double]).Invoke($null, @($operation))
$task.Wait()
Write-Output "Encoded H.264/AAC: $outputPath"
