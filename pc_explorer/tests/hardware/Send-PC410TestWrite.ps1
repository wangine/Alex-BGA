function Send-PC410TestWrite {
    param(
        [System.IO.Ports.SerialPort]$SerialPort,
        [ValidateSet('r1', 'l1', '#3')][string]$Mnemonic,
        [string]$Data,
        [string]$LogPath
    )

    $body = [Text.Encoding]::ASCII.GetBytes($Mnemonic + $Data) + [byte]3
    $bcc = Get-PC410Bcc ([byte[]]$body)
    $frame = [byte[]](@(4, 48, 48, 49, 49, 2) + $body + [byte]$bcc)
    $SerialPort.DiscardInBuffer()
    $SerialPort.Write($frame, 0, $frame.Length)
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $reply = [Collections.Generic.List[byte]]::new()
    while ($timer.ElapsedMilliseconds -lt 600 -and $reply.Count -eq 0) {
        while ($SerialPort.BytesToRead -gt 0) {
            $reply.Add([byte]$SerialPort.ReadByte())
        }
        if ($reply.Count -eq 0) { Start-Sleep -Milliseconds 5 }
    }

    $result = switch ($reply.Count) {
        0 { 'NO_RESPONSE' }
        default {
            switch ($reply[0]) {
                6 { 'ACK' }
                21 { 'NAK' }
                default { 'OTHER' }
            }
        }
    }
    $record = [pscustomobject]@{
        Wall = (Get-Date).ToString('o')
        Kind = 'WRITE'
        Mnemonic = $Mnemonic
        Data = $Data
        TxHex = Format-PC410Hex $frame
        RxHex = Format-PC410Hex $reply.ToArray()
        Result = $result
    }
    $record | ConvertTo-Json -Compress | Add-Content -LiteralPath $LogPath -Encoding UTF8
    $record
}
