# Alex-BGA · PC410 Reflow HMI

Panou autonom Weinview TK6071iP pentru stația de rework Scotle IR‑PRO‑SC. Panoul comunică direct cu SHANM PC410 prin RS‑232. PC410 execută profilul termic, iar REX‑C100 reglează plita de jos și primește semnalul de pornire de la stație.

## Ce versiune să deschizi

Pentru dezvoltare, pornește de la [v0.6 HOME](hmi/project/PC410_HMI_v0_6_home.emtp). Versiunea include editorul PROFILE din v0.5 și adaugă noul ecran de monitorizare. [Utilizare și verificare](docs/hmi_v0_5_v0_6.md)

| Versiune | Sursă EasyBuilder | Build | Stare |
|---|---|---|---|
| v0.1c | [EMTP](hmi/project/PC410_PV_v0_1.emtp) | [EXOB](hmi/project/PC410_PV_v0_1.exob) | Citire PV verificată pe panoul fizic. Punctul de plecare pentru prima conectare. |
| v0.2 | [EMTP](hmi/project/PC410_HMI_v0_2.emtp) | [EXOB](hmi/project/PC410_HMI_v0_2.exob) | Build de monitorizare cu pagini pentru grafic, profil și diagnostic. |
| v0.3b | [EMTP](hmi/project/PC410_HMI_v0_3_continuare.emtp) | [EXOB](hmi/project/PC410_HMI_v0_3_continuare.exob) | Build intermediar compilat. Are PV, selector și START/HOLD/STOP. Validarea pe panou și completarea interfeței sunt în curs. |
| v0.3c | [EMTP](hmi/project/PC410_HMI_v0_3c_live.emtp) | [EXOB](hmi/project/PC410_HMI_v0_3c_live.exob) | Grafic de proces cu profilul estimat și temperatura măsurată. |
| v0.3d | [EMTP](hmi/project/PC410_HMI_v0_3d_profile.emtp) | [EXOB](hmi/project/PC410_HMI_v0_3d_profile.exob) | Grafic PRINCIPAL lărgit și selector mutat sub STOP. Baza proiectului v0.4. |
| v0.4 | [EMTP](hmi/project/PC410_HMI_v0_4_profile.emtp) | [EXOB](hmi/project/PC410_HMI_v0_4_profile.exob) | Editor PROFILE cu opt segmente, trei preseturi și zece sloturi locale. Compilat și verificat la nivel de macro. [Note și limitări](docs/hmi_v0_4_profile.md) |
| v0.5 | [EMTP](hmi/project/PC410_HMI_v0_5_profile.emtp) | [EXOB](hmi/project/PC410_HMI_v0_5_profile.exob) | O singură listă Preseturi, nume persistente pentru sloturile HMI și titlul profilului în editor. |
| v0.6 | [EMTP](hmi/project/PC410_HMI_v0_6_home.emtp) | [EXOB](hmi/project/PC410_HMI_v0_6_home.exob) | HOME cu programul activ doar în citire, curbă planificată albastră și temperatură reală portocalie cu marcatori. Compilat și testat offline, cu verificare pe panou în curs. |

## Reproducere

1. Clonează repo-ul și intră în el.

   ```powershell
   git clone https://github.com/wangine/Alex-BGA.git
   cd Alex-BGA
   ```

2. Deschide proiectul v0.1c în **EasyBuilder Pro Weinview 6.10.02.421s**. Modelul apare în IDE ca **TK6071iP / TK6072iP**, 800 × 480. Verifică dispozitivul `PC410_FREE` pe **COM1, RS‑232, 9600 / 7E1** și controlerul la `Addr 0.1`. [Proiect și compilare](docs/hmi_build_and_download.md) · [Descărcări Weinview](https://www.weinview.cn/list_72)
3. Verifică întâi citirea PV de pe PC prin MOXA, apoi treci la HMI. Folosește un singur master RS‑232 la un moment dat. [Schema cablului](docs/wiring.md)
4. Compilează cu **Project → Compile**. Pentru proba pe panou, salvează proiectul existent și folosește build-ul v0.1c prin USB. [Pașii de transfer și verificare](docs/hmi_build_and_download.md)

Pentru lucrul la HOME și PROFILE, deschide sursa v0.6 în aceeași ediție EasyBuilder Pro. Macrocomenzile sunt incluse în proiect. Sursele editabile separat sunt [PC410_MAIN v0.6](hmi/macros/PC410_MAIN_v0_6.txt), [PC410_MAIN v0.5](hmi/macros/PC410_MAIN_v0_5.txt), [PC410_INIT](hmi/macros/PC410_INIT_v0_3.txt) și [valorile presetate](hmi/macros/factory_presets.json).

### Citire de probă din PowerShell

Rulează din rădăcina repo-ului în Windows PowerShell. Înlocuiește `COM2` cu portul atribuit adaptorului în Device Manager.

```powershell
[System.IO.Ports.SerialPort]::GetPortNames()
Import-Module .\pc_explorer\PC410Protocol.psm1 -Force
$port = Open-PC410Port -Port COM2 -Baud 9600 -DataBits 7 -Parity Even -StopBits One
try {
    Invoke-PC410Read -SerialPort $port -Address 1 -Mnemonic PV -Retries 0
} finally {
    $port.Dispose()
}
```

Așteaptă `Status = OK` și compară `Value` cu PV de pe PC410. Configurația folosită de modulele HMI este adresa numerică `1`, afișată ca `0.1` pe regulator.

### Teste offline

Necesită Windows PowerShell 5.1 și Node.js. Aceste comenzi folosesc cadrele incluse în repo.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\pc_explorer\tests\Test-PC410Protocol.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\pc_explorer\tests\Test-MacroLogic.ps1
node .\pc_explorer\tests\Test-MacroStartStop.cjs
node .\pc_explorer\tests\Test-MacroLivePlot.cjs
node .\pc_explorer\tests\Test-MacroManualProfile.cjs
node .\pc_explorer\tests\Test-MacroProfileEditor.cjs
node .\pc_explorer\tests\Test-NamedProfiles.cjs
```

## Surse și evidență

- [Macro-urile EBPro](hmi/macros) și [harta registrelor HMI](docs/register_map.md)
- [Protocolul RS‑232 și exemplele de cadre](docs/protocol_spec.md), [analiza PSoft](docs/psoft_protocol.md) și [capturile TX/RX](protocol/captures)
- [Rezultatele testelor pe echipament](reports/test_results.md) și [procedurile de laborator](docs/hardware_tests.md)
- [Specificația v0.3](docs/hmi_v0_3_spec.md) și [documentația producătorilor](docs/references.md)

**Pentru teste de comandă:** izolează fizic puterea ambelor încălzitoare și verifică oprirea fizică înainte de START. În testul documentat, plita de jos s-a încălzit când a pornit profilul, deși încălzitorul de sus fusese deconectat. Comanda serială STOP are nevoie de o legătură funcțională cu PC410. [Rezultatul testului W3](reports/test_results.md#a07-w3--completare-ce-s-a-încălzit)
