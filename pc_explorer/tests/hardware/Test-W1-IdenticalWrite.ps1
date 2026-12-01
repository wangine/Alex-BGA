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
$log = Join-Path $directory ("W1-{0:yyyyMMdd-HHmmssfff}.jsonl" -f (Get-Date))
$serial = Open-PC410Port -Port $Port
try {
    $status = Invoke-PC410Read -SerialPort $serial -Mnemonic '#3' -LogPath $log
    if ($status.Status -ne 'OK' -or $status.Value -ne 0) {
        throw 'PC410 must report IDLE before any write.'
    }

    foreach ($mnemonic in 'r1', 'l1') {
        Start-Sleep -Milliseconds 300
        $before = Invoke-PC410Read -SerialPort $serial -Mnemonic $mnemonic -LogPath $log
        if ($before.Status -ne 'OK' -or $null -eq $before.Value) { throw "$mnemonic read failed." }
        $data = if ($mnemonic -ceq 'r1') { $before.DataText } else { $before.DataText.Trim().TrimEnd('.') }

        Start-Sleep -Milliseconds 300
        $write = Send-PC410TestWrite -SerialPort $serial -Mnemonic $mnemonic -Data $data -LogPath $log
        Start-Sleep -Milliseconds 300
        $after = Invoke-PC410Read -SerialPort $serial -Mnemonic $mnemonic -LogPath $log
        if ($write.Result -ne 'ACK' -or $after.Status -ne 'OK' -or $after.Value -ne $before.Value) {
            throw "$mnemonic was not acknowledged and verified. Inspect $log"
        }
        "$mnemonic acknowledged and read back as $($after.DataText)"
    }
    "Capture: $log"
} finally {
    $serial.Dispose()
}
