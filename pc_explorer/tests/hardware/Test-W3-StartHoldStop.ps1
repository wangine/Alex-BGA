[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Port,
    [switch]$HeatersIsolated
)

$ErrorActionPreference = 'Stop'
if (-not $HeatersIsolated) {
    throw 'Isolate power to both heaters and verify the physical stop before passing -HeatersIsolated.'
}

$explorer = Split-Path (Split-Path $PSScriptRoot)
Import-Module (Join-Path $explorer 'PC410Protocol.psm1') -Force
. (Join-Path $PSScriptRoot 'Send-PC410TestWrite.ps1')
$directory = Join-Path (Split-Path $explorer) 'protocol\local-captures'
New-Item -ItemType Directory -Path $directory -Force | Out-Null
$log = Join-Path $directory ("W3-{0:yyyyMMdd-HHmmssfff}.jsonl" -f (Get-Date))
$serial = Open-PC410Port -Port $Port
$startAttempted = $false

function Wait-TestState([int]$ExpectedState) {
    for ($i = 0; $i -lt 8; $i++) {
        Start-Sleep -Milliseconds 300
        $reply = Invoke-PC410Read -SerialPort $serial -Mnemonic '#3' -Retries 0 -LogPath $log
        if ($reply.Status -eq 'OK' -and $reply.Value -eq $ExpectedState) { return $true }
    }
    return $false
}

try {
    $initial = Invoke-PC410Read -SerialPort $serial -Mnemonic '#3' -LogPath $log
    if ($initial.Status -ne 'OK' -or $initial.Value -ne 0) {
        throw 'PC410 must report IDLE before START.'
    }
    $program = Invoke-PC410Read -SerialPort $serial -Mnemonic 'ch' -LogPath $log
    if ($program.Status -ne 'OK' -or $null -eq $program.Value) { throw 'Active program could not be verified.' }
    "Testing active program $($program.Value)"

    $startAttempted = $true
    $start = Send-PC410TestWrite -SerialPort $serial -Mnemonic '#3' -Data '0001' -LogPath $log
    if ($start.Result -ne 'ACK' -or -not (Wait-TestState 1)) { throw 'START was not confirmed.' }
    'RUN confirmed'

    $hold = Send-PC410TestWrite -SerialPort $serial -Mnemonic '#3' -Data '0002' -LogPath $log
    if ($hold.Result -ne 'ACK' -or -not (Wait-TestState 2)) { throw 'HOLD was not confirmed.' }
    'HOLD confirmed'
} finally {
    try {
        if ($startAttempted) {
            $stop = Send-PC410TestWrite -SerialPort $serial -Mnemonic '#3' -Data '0000' -LogPath $log
            if (-not (Wait-TestState 0)) { throw "STOP not confirmed. Use the physical stop. Capture: $log" }
            "IDLE confirmed after STOP ($($stop.Result)). Capture: $log"
        }
    } finally {
        $serial.Dispose()
    }
}
