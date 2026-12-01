# Port 1:1 al logicii de clasificare/parsare din hmi/macros/PC410_PV_POLL.txt,
# rulat pe cadre reale capturate (protocol/captures/*.jsonl) și pe cadre sintetice corupte.
# Nu verifică sintaxa EBPro (doar algoritmul). Rulare:
#   powershell -NoProfile -ExecutionPolicy Bypass -File tests\Test-MacroLogic.ps1
$ErrorActionPreference = 'Stop'
$tx = [byte[]](0x04, 0x30, 0x30, 0x31, 0x31, 0x50, 0x56, 0x05)

function Invoke-MacroLogic([byte[]]$rx, [byte[]]$tx, [byte]$m1 = 0x50, [byte]$m2 = 0x56) {
    $rxlen = $rx.Length; $status = 4; $etx = -1; $pv = $null
    if ($rxlen -le 0) { return @{ status = 1; pv = $null } }
    $isecho = 0
    if ($rxlen -ge 8) { $isecho = 1; for ($i = 0; $i -le 7; $i++) { if ($rx[$i] -ne $tx[$i]) { $isecho = 0 } } }
    if ($isecho -eq 1) { $status = 7 }
    elseif ($rx[0] -eq 0x02) {
        for ($i = 1; $i -le $rxlen - 1; $i++) { if ($etx -lt 0 -and $rx[$i] -eq 0x03) { $etx = $i } }
        if ($etx -lt 0 -or $etx + 1 -ge $rxlen) { $status = 2 }
        else {
            $bcc = 0; for ($i = 1; $i -le $etx; $i++) { $bcc = $bcc -bxor $rx[$i] }     # XORSUM(rx[1], bcc, etx)
            $bccrx = $rx[$etx + 1]
            if (($bcc -band 0x7F) -ne ($bccrx -band 0x7F)) { $status = 3 }
            elseif ($rx[1] -ne $m1 -or $rx[2] -ne $m2) { $status = 6 }
            else {
                $acc = 0; $dec = 0; $neg = 0; $seendot = 0
                for ($i = 3; $i -le $etx - 1; $i++) {
                    $c = $rx[$i]
                    if ($c -eq 0x2D) { $neg = 1 }
                    elseif ($c -eq 0x2E) { $seendot = 1 }
                    elseif ($c -ge 0x30 -and $c -le 0x39) { $acc = $acc * 10 + ($c - 0x30); if ($seendot -eq 1) { $dec++ } }
                }
                if ($dec -eq 0) { $val = $acc * 10 } elseif ($dec -eq 1) { $val = $acc } else { $val = [math]::Truncate($acc / 10) }
                if ($neg -eq 1) { $val = 0 - $val }
                $pv = $val; $status = 0
            }
        }
    }
    elseif ($rx[0] -eq 0x04 -or $rx[0] -eq 0x15) { $status = 5 }
    else { $status = 4 }
    return @{ status = $status; pv = $pv }
}

function B([string]$h) { if (-not $h) { return [byte[]]@() }; [byte[]]($h -split ' ' | % { [Convert]::ToByte($_, 16) }) }
$fail = 0
function Check($name, $cond) { if ($cond) { "PASS  $name" } else { "FAIL  $name"; $script:fail++ } }

# --- cadre sintetice ---
$r = Invoke-MacroLogic (B '02 50 56 20 20 31 39 2E 03 23') $tx;              Check 'real PV 19 -> 190'          ($r.status -eq 0 -and $r.pv -eq 190)
$r = Invoke-MacroLogic (B '') $tx;                                            Check 'empty -> NO_RESPONSE'       ($r.status -eq 1)
$r = Invoke-MacroLogic (B '02 50 56 20 20 31 39 2E 03 24') $tx;              Check 'bad BCC -> 3'               ($r.status -eq 3)
$r = Invoke-MacroLogic (B '02 50 56 20 20 31') $tx;                           Check 'fragment -> INCOMPLETE'     ($r.status -eq 2)
$r = Invoke-MacroLogic (B '02 50 56 20 20 31 39 2E 03') $tx;                  Check 'no BCC -> INCOMPLETE'       ($r.status -eq 2)
$r = Invoke-MacroLogic (B '04') $tx;                                          Check 'EOT -> 5'                   ($r.status -eq 5)
$r = Invoke-MacroLogic (B '15') $tx;                                          Check 'NAK -> 5'                   ($r.status -eq 5)
$r = Invoke-MacroLogic $tx $tx;                                               Check 'echo -> 7'                  ($r.status -eq 7)
$r = Invoke-MacroLogic (B 'FF 41 42') $tx;                                    Check 'garbage -> BAD_FRAME'       ($r.status -eq 4)
$sp = [byte[]](0x02) + [Text.Encoding]::ASCII.GetBytes('SP  19.') + [byte]3; $b = 0; $sp[1..($sp.Length - 1)] | % { $b = $b -bxor $_ }; $sp += [byte]$b
$r = Invoke-MacroLogic $sp $tx;                                               Check 'mnemonic mismatch -> 6'     ($r.status -eq 6)
function Mk([string]$body) { $x = [Text.Encoding]::ASCII.GetBytes($body) + [byte]3; $b = 0; $x | % { $b = $b -bxor $_ }; [byte[]](@([byte]2) + $x + @([byte]$b)) }
$r = Invoke-MacroLogic (Mk 'PV -12.') $tx;                                    Check 'negative -12 -> -120'       ($r.pv -eq -120)
$r = Invoke-MacroLogic (Mk 'PV 241.') $tx;                                    Check '241 -> 2410'                ($r.pv -eq 2410)
$r = Invoke-MacroLogic (Mk 'PV 23.5') $tx;                                    Check '23.5 -> 235'                ($r.pv -eq 235)
$r = Invoke-MacroLogic (Mk 'PV 1.50') $tx;                                    Check '1.50 -> 15'                 ($r.pv -eq 15)

# --- toate cadrele PV reale capturate cu răspuns ---
$root = Split-Path (Split-Path $PSScriptRoot)
$real = Get-ChildItem "$root\protocol\captures\*.jsonl" | % { Get-Content $_.FullName } | % { $_ | ConvertFrom-Json } |
    ? { $_.Mnemonic -ceq 'PV' -and $_.Status -eq 'OK' }
$bad = 0
foreach ($f in $real) {
    $txr = B $f.TxHex; $rxr = B $f.RxHex
    $r = Invoke-MacroLogic $rxr $txr
    if ($r.status -ne 0 -or $r.pv -ne [int]([double]$f.Value * 10)) { $bad++ }
}
Check "all $($real.Count) real PV frames parse identically to explorer" ($real.Count -gt 0 -and $bad -eq 0)

"`n$fail failure(s)"; exit $fail
