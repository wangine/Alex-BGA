# PC410Protocol.psm1 — READ-ONLY protocol helpers for PC410 (candidate AL808 / EI-Bisynch framing)
# Nu conține nicio funcție de scriere. Scrierile se adaugă separat, după validare (vezi HANDOFF §3).

Set-StrictMode -Version 2

$script:EOT = 0x04; $script:ENQ = 0x05; $script:STX = 0x02; $script:ETX = 0x03
$script:ACK = 0x06; $script:NAK = 0x15

function Get-PC410Bcc {
    # XOR peste octeții de după STX până la ETX inclusiv (candidat AL808)
    param([byte[]]$Bytes)
    $b = 0
    foreach ($x in $Bytes) { $b = $b -bxor $x }
    return [byte]$b
}

function New-PC410ReadFrame {
    # EOT G G U U C1 C2 ENQ ; adresa 01 -> G='0', U='1' (fiecare cifră duplicată)
    param([ValidateRange(0, 99)][int]$Address = 1,
          [ValidatePattern('^[A-Za-z0-9#]{2}$')][string]$Mnemonic)
    $a = '{0:D2}' -f $Address
    $g = [byte][char]$a[0]; $u = [byte][char]$a[1]
    $m = [Text.Encoding]::ASCII.GetBytes($Mnemonic)   # case-sensitive, nu se modifică
    return [byte[]](@($script:EOT, $g, $g, $u, $u) + $m + @($script:ENQ))
}

function Format-PC410Hex { param([byte[]]$Bytes) if (-not $Bytes) { return '' }; ($Bytes | % { '{0:X2}' -f $_ }) -join ' ' }

function Format-PC410Ascii {
    param([byte[]]$Bytes)
    $names = @{ 2 = '<STX>'; 3 = '<ETX>'; 4 = '<EOT>'; 5 = '<ENQ>'; 6 = '<ACK>'; 0x15 = '<NAK>' }
    -join ($Bytes | % { if ($names.ContainsKey([int]$_)) { $names[[int]$_] } elseif ($_ -ge 0x20 -and $_ -lt 0x7F) { [char]$_ } else { '<{0:X2}>' -f $_ } })
}

function ConvertFrom-PC410Response {
    # Parser pentru un buffer complet primit. Returnează obiect cu Status:
    #  OK | NO_RESPONSE | EOT_REJECT | NAK | INCOMPLETE | BAD_BCC | BAD_FRAME | MNEMONIC_MISMATCH
    param([byte[]]$Rx, [string]$ExpectedMnemonic)
    $r = [ordered]@{ Status = ''; Mnemonic = $null; DataText = $null; Value = $null; BccRx = $null; BccCalc = $null; Junk = 0 }
    if (-not $Rx -or $Rx.Length -eq 0) { $r.Status = 'NO_RESPONSE'; return [pscustomobject]$r }
    $i = [Array]::IndexOf($Rx, [byte]$script:STX)
    if ($i -lt 0) {
        if ($Rx -contains [byte]$script:EOT) { $r.Status = 'EOT_REJECT' }
        elseif ($Rx -contains [byte]$script:NAK) { $r.Status = 'NAK' }
        else { $r.Status = 'BAD_FRAME' }
        return [pscustomobject]$r
    }
    $r.Junk = $i
    $e = [Array]::IndexOf($Rx, [byte]$script:ETX, $i + 1)
    if ($e -lt 0 -or $e + 1 -ge $Rx.Length) { $r.Status = 'INCOMPLETE'; return [pscustomobject]$r }
    $body = [byte[]]$Rx[($i + 1)..$e]                # C1 C2 data... ETX
    $r.BccRx = $Rx[$e + 1]; $r.BccCalc = Get-PC410Bcc $body
    if ($r.BccRx -ne $r.BccCalc) { $r.Status = 'BAD_BCC'; return [pscustomobject]$r }
    if ($body.Length -lt 3) { $r.Status = 'BAD_FRAME'; return [pscustomobject]$r }
    $r.Mnemonic = [Text.Encoding]::ASCII.GetString($body, 0, 2)
    $r.DataText = [Text.Encoding]::ASCII.GetString($body, 2, $body.Length - 3)
    $v = 0.0
    if ([double]::TryParse($r.DataText.Trim(), [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$v)) { $r.Value = $v }
    $r.Status = if ($ExpectedMnemonic -and $r.Mnemonic -cne $ExpectedMnemonic) { 'MNEMONIC_MISMATCH' } else { 'OK' }
    return [pscustomobject]$r
}

function Open-PC410Port {
    param([Parameter(Mandatory)][string]$Port, [int]$Baud = 9600, [ValidateSet(7, 8)][int]$DataBits = 7,
          [ValidateSet('Even', 'Odd', 'None')][string]$Parity = 'Even', [ValidateSet('One', 'Two')][string]$StopBits = 'One')
    $sp = New-Object System.IO.Ports.SerialPort $Port, $Baud, ([System.IO.Ports.Parity]$Parity), $DataBits, ([System.IO.Ports.StopBits]$StopBits)
    $sp.Handshake = 'None'; $sp.DtrEnable = $true; $sp.RtsEnable = $true
    $sp.ReadTimeout = 50; $sp.WriteTimeout = 500
    $sp.Open()
    return $sp
}

function Invoke-PC410Read {
    # O singură tranzacție, read-only. Retry doar pentru citiri (max 2).
    param([Parameter(Mandatory)][System.IO.Ports.SerialPort]$SerialPort, [int]$Address = 1,
          [Parameter(Mandatory)][string]$Mnemonic, [ValidateRange(100, 3000)][int]$TimeoutMs = 600,
          [ValidateRange(0, 2)][int]$Retries = 1, [string]$LogPath)
    $tx = New-PC410ReadFrame -Address $Address -Mnemonic $Mnemonic
    for ($attempt = 1; $attempt -le $Retries + 1; $attempt++) {
        $SerialPort.DiscardInBuffer()
        $wall = (Get-Date).ToString('o'); $sw = [Diagnostics.Stopwatch]::StartNew()
        $SerialPort.Write($tx, 0, $tx.Length)
        $buf = New-Object System.Collections.Generic.List[byte]
        $etxSeen = -1
        while ($sw.ElapsedMilliseconds -lt $TimeoutMs) {
            $n = $SerialPort.BytesToRead
            if ($n -gt 0) {
                $chunk = New-Object byte[] $n; [void]$SerialPort.Read($chunk, 0, $n); $buf.AddRange($chunk)
                if ($etxSeen -lt 0) { $etxSeen = $buf.IndexOf([byte]$script:ETX) }
                if ($etxSeen -ge 0 -and $buf.Count -gt $etxSeen + 1) { break }        # ETX + BCC primit
                if ($buf.IndexOf([byte]$script:STX) -lt 0 -and ($buf.Contains([byte]$script:EOT) -or $buf.Contains([byte]$script:NAK))) { Start-Sleep -Milliseconds 30; continue }
            } else { Start-Sleep -Milliseconds 5 }
        }
        # scurtă așteptare pentru reziduuri
        Start-Sleep -Milliseconds 20
        if ($SerialPort.BytesToRead -gt 0) { $n = $SerialPort.BytesToRead; $chunk = New-Object byte[] $n; [void]$SerialPort.Read($chunk, 0, $n); $buf.AddRange($chunk) }
        $rtt = $sw.ElapsedMilliseconds
        $rx = $buf.ToArray()
        $p = ConvertFrom-PC410Response -Rx $rx -ExpectedMnemonic $Mnemonic
        # ecou local (șunt/loopback sau linie TX-RX legată): RX începe cu propriul TX și nu conține STX
        if ($rx.Length -ge $tx.Length -and (Format-PC410Hex $rx[0..($tx.Length - 1)]) -eq (Format-PC410Hex $tx) -and -not ($rx -contains [byte]$script:STX)) {
            $p = [pscustomobject]@{ Status = 'ECHO'; DataText = $null; Value = $null }
        }
        $rec = [pscustomobject]@{
            Wall = $wall; Port = $SerialPort.PortName
            Config = '{0} {1}{2}{3}' -f $SerialPort.BaudRate, $SerialPort.DataBits, $SerialPort.Parity.ToString()[0], ($(if ($SerialPort.StopBits -eq 'Two') { 2 } else { 1 }))
            Addr = $Address; Mnemonic = $Mnemonic; Attempt = $attempt; RttMs = $rtt
            TxHex = Format-PC410Hex $tx; RxHex = Format-PC410Hex $rx; RxAscii = Format-PC410Ascii $rx
            Status = $p.Status; DataText = $p.DataText; Value = $p.Value
        }
        if ($LogPath) { $rec | ConvertTo-Json -Compress | Add-Content -Path $LogPath -Encoding UTF8 }
        if ($p.Status -in 'OK', 'EOT_REJECT', 'NAK', 'MNEMONIC_MISMATCH', 'ECHO') { return $rec }
        if ($attempt -gt $Retries) { return $rec }
    }
}

Export-ModuleMember -Function Get-PC410Bcc, New-PC410ReadFrame, Format-PC410Hex, Format-PC410Ascii, ConvertFrom-PC410Response, Open-PC410Port, Invoke-PC410Read
