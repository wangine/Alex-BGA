# Teste offline (fără hardware) pentru framing, BCC și parser. Rulare:
#   powershell -ExecutionPolicy Bypass -File tests\Test-PC410Protocol.ps1
Import-Module (Join-Path $PSScriptRoot '..\PC410Protocol.psm1') -Force
$fail = 0
function Check($name, $cond) { if ($cond) { "PASS  $name" } else { "FAIL  $name"; $script:fail++ } }
function B([string]$hex) { [byte[]]($hex -split ' ' | % { [Convert]::ToByte($_, 16) }) }
function Mk([string]$body) { $b = [Text.Encoding]::ASCII.GetBytes($body) + [byte]3; [byte[]](@([byte]2) + $b + @(Get-PC410Bcc $b)) }

Check 'frame PV addr01 = 04 30 30 31 31 50 56 05' ((Format-PC410Hex (New-PC410ReadFrame -Address 1 -Mnemonic 'PV')) -eq '04 30 30 31 31 50 56 05')
Check 'frame addr 12 -> 1 1 2 2' ((Format-PC410Hex (New-PC410ReadFrame -Address 12 -Mnemonic 'SP')) -eq '04 31 31 32 32 53 50 05')
Check 'mnemonic case preserved' ((Format-PC410Hex (New-PC410ReadFrame -Address 1 -Mnemonic 'r1')) -eq '04 30 30 31 31 72 31 05')
Check 'status #3 frame (IR-SOFT 0x404C44)' ((Format-PC410Hex (New-PC410ReadFrame -Address 1 -Mnemonic '#3')) -eq '04 30 30 31 31 23 33 05')
Check 'BCC xor' ((Get-PC410Bcc (B '50 56 32 35 2E 30 03')) -eq (0x50 -bxor 0x56 -bxor 0x32 -bxor 0x35 -bxor 0x2E -bxor 0x30 -bxor 0x03))

$ok = ConvertFrom-PC410Response -Rx (Mk 'PV25.4') -ExpectedMnemonic 'PV'
Check 'valid frame OK'      ($ok.Status -eq 'OK' -and $ok.Value -eq 25.4)
$neg = ConvertFrom-PC410Response -Rx (Mk 'PV-12.5') -ExpectedMnemonic 'PV'
Check 'negative value'      ($neg.Status -eq 'OK' -and $neg.Value -eq -12.5)
$bad = Mk 'PV25.4'; $bad[-1] = $bad[-1] -bxor 0xFF
Check 'bad BCC rejected'    ((ConvertFrom-PC410Response -Rx $bad -ExpectedMnemonic 'PV').Status -eq 'BAD_BCC')
$frag = (Mk 'PV25.4')[0..4]
Check 'fragment INCOMPLETE' ((ConvertFrom-PC410Response -Rx $frag -ExpectedMnemonic 'PV').Status -eq 'INCOMPLETE')
Check 'no BCC INCOMPLETE'   ((ConvertFrom-PC410Response -Rx (Mk 'PV25.4')[0..7] -ExpectedMnemonic 'PV').Status -eq 'INCOMPLETE')
Check 'EOT reject'          ((ConvertFrom-PC410Response -Rx (B '04') -ExpectedMnemonic 'PV').Status -eq 'EOT_REJECT')
Check 'NAK'                 ((ConvertFrom-PC410Response -Rx (B '15') -ExpectedMnemonic 'PV').Status -eq 'NAK')
Check 'empty NO_RESPONSE'   ((ConvertFrom-PC410Response -Rx @() -ExpectedMnemonic 'PV').Status -eq 'NO_RESPONSE')
Check 'garbage BAD_FRAME'   ((ConvertFrom-PC410Response -Rx (B 'FF 7F 41') -ExpectedMnemonic 'PV').Status -eq 'BAD_FRAME')
$junk = [byte[]](@([byte]0xFF, [byte]0x00) + (Mk 'PV25.4'))
Check 'leading junk skipped' ((ConvertFrom-PC410Response -Rx $junk -ExpectedMnemonic 'PV').Status -eq 'OK')
Check 'mnemonic mismatch'   ((ConvertFrom-PC410Response -Rx (Mk 'SP25.4') -ExpectedMnemonic 'PV').Status -eq 'MNEMONIC_MISMATCH')
Check 'non-numeric data'    ((ConvertFrom-PC410Response -Rx (Mk 'SW>0003') -ExpectedMnemonic 'SW').Value -eq $null)

"`n$fail failure(s)"; exit $fail
