# Evidence log — PC410 protocol

Stări: `documented-reference`, `observed`, `hardware-verified`, `unsupported`, `unknown`.
Capturi brute (JSON lines, TX/RX hex): `protocol/captures/`.

## Mediu

| Element | Valoare | Sursă / dată |
|---|---|---|
| PC dezvoltare | Windows 11 Pro 10.0.26200, fără Python; explorer în PowerShell 5.1/.NET | 2026-11-30 |
| Adaptor serial | Prolific PL2303, `USB\VID_067B&PID_2303`, **COM6** | Win32_PnPEntity, 2026-11-30 |
| COM1 PC | port intern placă de bază (ACPI PNP0501) — **nu se folosește** | 2026-11-30 |
| EasyBuilder Pro | V6.10.02.470, build 2026-10-21, ediția Standard, `C:\EBpro` | `Version.xml`, `edition` |
| TK6071iP în EBPro | **CORECTAT 2026-11-30: NU poate fi selectat.** Apare doar în `hmi-info.xml` (tabel de pinout, id 45), nu în `Config.xml` (lista New Project). Instalarea este ediția internațională Weintek 6.10.02.470; seria TK lipsește. Concluzia inițială „prezent” a fost greșită. | `observed` |
| TK6071iP COM1 RS-232 pinout | DB9 tată: **5=GND, 6=TxD, 9=RxD, 7=RTS, 8=CTS**; pinii 1–4 = COM2 RS-485 | EBPro help `hidd_portpin_2.htm` — `documented-reference` |
| Funcții macro serial | `OUTPORT`, `INPORT`, `INPORT2(…, wait_time ms)`, `PURGE(com 1..3)`, `XORSUM` | `MacroHelp.chm` — `documented-reference` |
| Free Protocol | dispozitiv „Free Protocol Client”, implicit 9600 E 8 1 | `devicetype.def` — `documented-reference` |
| 7 data bits pe COM1 | neconfirmat | `unknown` |
| Operatori pe biți în macro | nu apar în help-ul local | `unknown` (de confirmat prin compilare) |

## Probe hardware — 2026-11-30, COM6, read-only

Precondiție declarată de operator: unitatea de reflow activă și conectată pe RS232. Starea izolării încălzitoarelor: **neconfirmată** (doar cereri de citire au fost trimise).

| # | Cerere | Configurații | TX | RX | Stare |
|---|---|---|---|---|---|
| 1 | Ascultare pasivă 2 s | 9600 8N1 | — | 0 bytes | nimic emis spontan |
| 2 | AL808 read `PV`, addr 01 | 9600 7E1 (2 încercări, 800 ms) | `04 30 30 31 31 50 56 05` | — | NO_RESPONSE |
| 3 | AL808 read `PV`, addr 01 | 9600 8N1, 9600 8E1, 19200 7E1, 19200 8N1, 4800 7E1, 4800 8N1, 2400 7E1 (500 ms) | idem | — | NO_RESPONSE |
| 4 | Modbus RTU FC03/FC04, slave 1, reg 0, 1 word | 9600 8N1, 9600 8E1 | `01 03 00 00 00 01 84 0A` / `01 04 00 00 00 01 31 CA` | — | NO_RESPONSE |
| 5 | Linii modem | — | — | CTS=0 DSR=0 CD=0 | nicio linie activă dinspre aparat |

| 6 | Loopback adaptor (operator: pinii 2–3 scurtcircuitați pe DB9 adaptor, cablul spre stație deconectat) | 9600 7E1, 9600 8N1 | `04 30 30 31 31 50 56 05 41 5A` | — | **FAIL** — adaptorul nu-și primește propriile date |
| 7 | Loopback după re-enumerare USB (operator a scos/reintrodus adaptorul; tot COM6, același InstanceId) | 9600 8N1, 9600 7E1, 2400 8N1 | `55 AA 41 5A 04 30 31 05` | — | **INVALID** — operatorul a constatat ulterior că șuntul era pe pinii 2–9, nu 2–3 |
| 8 | Loopback cu șunt corect pe pinii 2–3 | 9600 8N1, 9600 7E1, 2400 8N1 | `55 AA 41 5A 04 30 31 05` (7E1: `55 2A …`) | identic cu TX | **PASS** — adaptor COM6 + driver funcționale, inclusiv 7 data bits |

Testele 6–7 sunt invalide (șunt pe pini greșiți). Testul 8 validează lanțul PC → adaptor.

| # | Cerere | Configurații | Rezultat |
|---|---|---|---|
| 9 | Cablu reconectat la stație; 15 × read `PV` addr 01, ~1/s (fereastră de observare LED COM) | 9600 7E1, 700 ms | 15 × NO_RESPONSE; CTS=0 DSR=0 CD=0 |
| 10 | read `PV`, adrese 00–03 | 9600 7E1, 9600 8N1, 19200 7E1, 4800 7E1 (400 ms) | 0/16 răspunsuri |

Captură: `protocol/captures/2026-11-30_probe_PV_2.jsonl`.

Cablu (inspectat de operator): 3 fire, pinii 2, 3, 5 ai DB9. Operatorul a inversat firele 2↔3 la un capăt.

| # | Cerere (cablaj 2↔3 inversat) | Configurații | Rezultat |
|---|---|---|---|
| 11 | 10 × read `PV` addr 01 | 9600 7E1, 700 ms | 10 × NO_RESPONSE; CTS=0 DSR=0 CD=0 |
| 12 | read `PV`, adrese 00–02 | 9600 7E1/8N1/8E1, 19200 7E1/8N1, 4800 7E1/8N1, 2400 7E1 | 0/24 |
| 13 | Modbus RTU FC03/FC04, slave 1, reg 0 | 9600 8N1, 9600 8E1 | 0/4 |

Captură: `protocol/captures/2026-11-30_probe_PV_3_swapped.jsonl`.

Meniu PC410 (operator): `Addr` afișa inițial **0.1** (= adresa 1, concordant cu manualul p. 11), **bAud = 9600** — `observed`. Operatorul a modificat `Addr` cu +9 pași la **1.0** (= adresa 10), crezând că evită un conflict cu porturile COM ale PC-ului (nu există o astfel de legătură: adresa este doar în protocol). **Valoare originală de restaurat: 0.1.** Testele 1–13 au fost deci la adresa reală 01 (fără răspuns în ambele cablaje); testele 14–15 la adresa 10 după modificare.

| # | Cerere (cablaj 2↔3 inversat) | Configurații | Rezultat |
|---|---|---|---|
| 14 | 3 × read `PV` addr 10 (`04 31 31 30 30 50 56 05`) | 9600 7E1/8N1/8E1 | 0/9 |
| 15 | după „am setat”: 2 × `PV` addr 01 și addr 10 | 9600 7E1/8N1 | 0/8 |

Captură: `protocol/captures/2026-11-30_probe_PV_4_addr10.jsonl`, `…_5_after_set.jsonl`. Adresa originală 01 a fost testată în ambele cablaje fără răspuns → adresa nu este cauza tăcerii.

**Concluzie:** zero octeți în ambele orientări TX/RX, adaptor validat. Ipoteze rămase: conectorul stației nu este legat intern la PC410; interfața PC410 este RS485 (nu RS232) sau lipsește modulul de comunicație; comunicația este dezactivată / setată diferit în meniu; protocol neacoperit. Necesită inspecție fizică (cu stația scoasă din priză) și valorile din meniu.

Adaptor: PL2303 `REV_0400`, driver Prolific 3.9.6.0 din 2024-06-17 (`oem32.inf`) — funcțional (testul 8).

**Concluzie provizorie:** adaptorul este validat prin loopback (testul 8), deci tăcerea din probele 1–5 este reală: problema este între conectorul adaptorului și PC410 (cablu, TX/RX inversat, pinout conector stație, conector neconectat intern, adresă/protocol). Driverul PL2303 nu este cauza. Nu se continuă scanarea până la verificarea cablajului. Status protocol: `unknown`, **NOT HARDWARE VERIFIED**.

## Software original furnizat de operator (2026-11-30)

| Fișier | Observații |
|---|---|
| `IR-PRO-SC_SOFT_EN.exe` | installer **Inno Setup**, x86, **nesemnat**, „ACHI IR-SOFT Setup”, companie 北京泰克尼森科技有限公司; SHA-256 `FA11CEC5C3A0E13AA990144911DCD66C0F5ABF6E2A40ABDA106FFE6A3A90DF07` |
| `IR-PRO-SC_SOFT_EN.rar` | conține doar același `.exe` (data 2010-07-23) |
| `IR-PRO-SC-Manual-EN.pdf`, `Setting of the temperature parameters…pdf`, `IR6500-Manual-EN.pdf` | generate cu Ghostscript 7.06; text neextractibil fără unelte (fonturi încorporate) |
| `USB_driver\…PL2303…` | installere driver Prolific — **nu se rulează** (adaptorul funcționează cu driverul actual) |

Installerul **nu a fost executat**. Extras cu `innoextract 1.9` (descărcat cu acordul operatorului) și analizat static — rezultate complete în [protocol_spec.md](protocol_spec.md): **9600 7E1, COM1 hard-codat, cadru citire `EOT 0 0 A A C1 C2 ENQ`, mnemonice `PV`, `P2`, `#3`, `r n`, `l n`, `t n`** — `documented-reference`.

| # | Cerere | Configurație | Rezultat |
|---|---|---|---|
| 16 | stil IR-SOFT: CR după deschidere, `PV` addr 01 și 10, DTR/RTS off și on (cablaj 2↔3 inversat) | 9600 7E1 | 0/8 |
| 17 | **stare de fabrică restaurată** (Addr 0.1, cablaj original): stil IR-SOFT, `PV`, `P2`, `#3`, addr 01, DTR/RTS off și on | 9600 7E1 | 0/10; CTS=DSR=CD=0 |

Captură: `protocol/captures/2026-11-30_probe_PV_7_factory.jsonl`. Cu framing-ul confirmat din software-ul original, setări de fabrică și ambele cablaje testate, cauza rămasă este fizică (interfață RS485, conector neconectat intern sau cablaj intern diferit).

## Alte surse — 2026-11-30

### curve514/sendaltec (GitHub, GPL-3.0, ultimul commit 2018-04-03) — `documented-reference`

Citit prin web (README, `sendaltec.c`, `logaltec.sh`, `LICENSE`). Client CLI Linux pentru „Altec temperature controllers”, fără model precizat. **9600 7E1, fără flow control**, DTR/RTS nemodificate. Adresă zecimală: zeci duplicate, unități duplicate (`01` → `30 30 31 31`). Citire `EOT AA BB p1 p2 ENQ` (ex. `PV` = `04 30 30 31 31 50 56 05`). Scriere `EOT AA BB STX p1 p2 valoare ETX BCC`, BCC = XOR de la p1 până la ETX inclusiv. Răspuns: `ACK`/`NAK` sau `STX … ETX BCC` cu verificare BCC. Concordă cu IR-SOFT și cu explorer-ul. Codul nu a fost copiat (licență GPL-3.0).

### PSoft Rework (instalat de operator în `C:\Program Files (x86)\PSoft Rework`) — `documented-reference`

`Scotle.exe` (.NET, „POMIAR SYS”, v1.0.5196.15673, nesemnat; citit static, neexecutat de agent). `Scotle.ini`: **COM1, 19200, EVEN, 7, 1**. Mnemonice prezente în binar: `PV`, `SP`, `OP`, `#3`, `Hb`, `PBH`, `r1–r8`, `l1–l8`, `t1–t8`. `Profile.ini` (profil 0): `r1=0,46`, `r2–r4=1,00`, `r5–r8=-0,01` (probabil marcaj END), `l1..l5 = 85/140/170/190/200`, `d1..d5 = 85/45/40/20/50`, `hb=25`, `CritTemp=225`. Unitățile (°C/s, s) rămân de confirmat (HANDOFF §3.5).

Notă: PSoft folosește implicit **19200** baud, IR-SOFT și manualul **9600**. 19200 7E1 a fost deja testat la addr 01 fără răspuns (testele 3, 12), dar nu cu setările de fabrică și cablul nou.

### Cablu nou — 2026-11-30

Operatorul a înlocuit cablul/adaptorul: **Moxa UPort 1110** (`USB\VID_110A&PID_1110&REV_0200`), stare **Code 28 — driver neinstalat**, niciun port COM creat. PL2303 (COM6) nu mai este prezent. Portul intern al plăcii de bază apare acum ca **COM20** (ACPI PNP0501, fost COM1). Driver oficial: Moxa „Driver for UPort 1100 Series (Windows 11…, WHQL)” v4.3, 2026-04-17, pagina https://www.moxa.com/en/products/industrial-edge-connectivity/usb-to-serial-converters-usb-hubs/usb-to-serial-converters/uport-1100-series .

Driverul a fost instalat pe 30 noiembrie 2026. SHA-512 al arhivei a corespuns valorii publicate de MOXA, iar semnătura kitului v4.3 a fost validă. Windows a enumerat apoi **MOXA USB Serial Port (COM2)**.

| # | Cerere (Moxa COM2, cablu nou, stare de fabrică) | Configurații | Rezultat |
|---|---|---|---|
| 18 | `PV`, `#3` addr 01, DTR/RTS on și off, 1 retry | 9600 7E1, 19200 7E1 | 0/8; CTS=DSR=CD=0 |

Captură: `protocol/captures/2026-11-30_probe_PV_8_moxa.jsonl`. | 19 | Loopback Moxa COM2, șunt pinii 2–3, cablu stație deconectat | 9600 8N1, 9600 7E1, 19200 7E1 | **PASS** (RX = TX) |

| 20 | Șunt scos, cablu reconectat la stație (operator: Addr 1, Moxa COM2): `PV`, `#3` addr 01, DTR/RTS on/off, 1 retry | 9600 7E1, 19200 7E1 | 0/8; CTS=DSR=CD=0. Captură `…_10_moxa_station.jsonl` |

| 21 | Operator: „rezolvat, erau RX/TX inversate”. `PV`, `P2`, `#3` addr 01, 1 retry | 9600 7E1, 19200 7E1, 9600 8N1 | 0/9 — **neconfirmat de agent** |

Config PSoft efectivă (VirtualStore, 2026-11-30 18:29:07): COM2, 9600, NONE, 8, 1. `Error.log` PSoft 18:29:08: repetat „The port is closed.” — nu indică o comunicație reușită. Captură `…_first_contact.jsonl`.

Operatorul a observat apoi pâlpâirea LED-ului COM de pe display la trimiterea cererilor (stația recepționează).

| # | Cerere | Configurații | Rezultat |
|---|---|---|---|
| 22 | 10 × `PV` addr 01 la 2 s (corelare LED) | 9600 7E1 | 0/10 |
| 23 | scan read-only `PV`, adrese 00–09 | 9600 7E1/8N1, 19200 7E1/8N1, 4800 7E1, 2400 7E1 | **1/60: addr 02 @ 9600 7E1** |
| 24 | `P2`, `#3`, 30 × `PV`, addr 02 | 9600 7E1 | **30/30 OK**, 0 retry, BCC valid, RTT 60–62 ms |

## ✅ Prima comunicație reușită — 2026-11-30, COM2 (Moxa UPort 1110), 9600 7E1, **adresa 02** — `observed`

| Mnemonic | TX | RX | Valoare |
|---|---|---|---|
| `PV` | `04 30 30 32 32 50 56 05` | `02 50 56 20 20 31 39 2E 03 23` (`<STX>PV  19.<ETX>#`) | 19 |
| `P2` | `04 30 30 32 32 50 32 05` | `02 50 32 20 20 31 38 2E 03 46` (`<STX>P2  18.<ETX>F`) | 18 |
| `#3` | `04 30 30 32 32 23 33 05` | `02 23 33 20 20 20 30 2E 03 2D` (`<STX>#3   0.<ETX>-`) | 0 |

- Răspuns: `STX C1 C2` + 5 caractere aliniate la dreapta cu spații, terminate cu `.` (fără zecimale) + `ETX` + BCC. BCC = XOR peste `C1 … ETX` — **confirmat** pe 32 de cadre.
- Adresa reală este **02**, nu 01 cum a raportat operatorul din meniu (de clarificat ce afișează meniul; posibil a fost modificată în timpul sesiunii).
- Concordanța PV = 19 cu afișajul aparatului: **neconfirmată** (A01 în așteptare).
- Semnificația `P2` (18) și `#3` (0): de identificat.
- Cauza fizică a tăcerii anterioare: TX/RX inversate în cablaj (rezolvat de operator) **și** adresă diferită de cea presupusă.

Captură: `protocol/captures/2026-11-30_scan_after_swap.jsonl`, `…_gateA_addr2.jsonl`.

A01 **PASS**: operatorul confirmă PV = 19 pe afișajul PC410 (vezi `reports/test_results.md`).

## Citire parametri și profil activ — 2026-11-30, addr 02, 9600 7E1, read-only — `observed`

Captură: `protocol/captures/2026-11-30_readout_params.jsonl`.

| Mnemonic | Răspuns | Observații |
|---|---|---|
| `SP` | `   0.` | setpoint curent (0 în STOP?) |
| `SL` | `   0.` | |
| `OP` | `  0.0` | putere ieșire, 1 zecimală |
| `Hb` | `  25.` | **BCC = 00** (valid; atenție la implementări care tratează 0 ca terminator) |
| `HB` | `   0.` | mnemonic distinct de `Hb` → **case-sensitive** |
| `SW` | `>0020` | status word hex, prefix `>` |
| `OS` | `>0000` | |
| `XS` | `>0000` | |
| `r1`…`r8` | 1.00, 1.50, 1.00, 1.00, **-0.01**, 3.00, -0.01, -0.01 | 2 zecimale, semn |
| `l1`…`l8` | 130, 176, 200, 241, 190, 205, 215, 220 | °C (presupus) |
| `t1`…`t8` | 130, 40, 50, 45, 50, 40, 40, 75 | unitate neconfirmată |
| fără răspuns | `hb`, `XP`, `TI`, `TD`, `HO`, `HA`, `PT`, `PN`, `SG`, `TM`, `d1`…`d8` | aparatul **tace** (nu trimite EOT/NAK) la mnemonice necunoscute |

**Interpretare provizorie (nevalidată):** profil activ = 4 segmente: 1.00→130 / 130, 1.50→176 / 40, 1.00→200 / 50, 1.00→241 / 45, apoi `r5 = -0.01` = END (concordă cu `Profile.ini` PSoft, unde -0,01 marchează segmentele nefolosite). Segmentele 6–8 conțin valori rămase după END. Slotul (0–9) din care provine profilul activ: necunoscut.

**Observație driver:** după un șir de mnemonice necunoscute (`PT`, `PN`, `SG`, `TM`), următoarele două cereri valide (`r1`, `r2`, câte 2 încercări × 500 ms) au rămas fără răspuns; reluate după ~1 s au răspuns normal. Aparatul pare să aibă nevoie de un timp de revenire după o cerere necunoscută → driverul HMI nu trebuie să trimită mnemonice nevalidate în bucla de polling.

Backup profil activ: `protocol/captures/2026-11-30_backup_active_profile.json`.

## PSoft Rework — analiză statică a codului (.NET, reflection-only, neexecutat) — `documented-reference`

Metode din `Project1.Pomiar` (Scotle.exe v1.0.5196.15673):

| Metodă | Ce trimite | Concluzie |
|---|---|---|
| `adress` | `'0' '0' '1' '1'` constant | **adresa 01 hard-codată** → PSoft nu poate comunica cu aparatul aflat la adresa 02 |
| `starts` | `EOT 0011 STX # 3 0 0 0 1 ETX 12` | **START** = `#3 ← 0001` (BCC 0x12 verificat manual) |
| `stops` | `… # 3 0 0 0 0 ETX 13` | **STOP** = `#3 ← 0000` |
| `holds` | `… # 3 0 0 0 2 ETX 11` | **HOLD** = `#3 ← 0002` |
| `Timer2_Tick` (polling) | citiri `A2`, `#3`, `PV`, `P2`, `OP`, `SE`, `SP`; plus `Alarm_start`/`Alarm_stop` (scrieri) asociate cu „Power Bottom 10…100%” | PSoft **scrie periodic** parametri de alarmă pentru a comanda încălzitorul inferior |
| `Timer3_Tick`, `hot_update` | scrieri `r`, `l`, `t`, `Hb` (cadre STX) | PSoft **suprascrie profilul din aparat** cu profilul din `Profile.ini` |
| `Button3/6/7/8/9_Click` | pornesc `Timer2`/`Timer3` | butoanele de profil activează transferul și polling-ul |
| `Form1_KeyDown` | Space → `Button5`, PgDn/PgUp → `Button6/7`, F1–F10 → selectare profil | **tastele declanșează acțiuni** |
| `OpenComPortToolStripMenuItem_Click` | citește `Scotle.ini` din folderul aplicației (Windows îl redirecționează în VirtualStore) | config efectivă curentă: COM2, 9600, **NONE, 8** — incorectă pentru aparat (7E1) |

Mnemonice noi observate în cod: `A2`, `SE`. Stare `#3` citită pe aparat = 0 → concordă cu STOP.

**Concluzie de siguranță:** PSoft nu este un instrument read-only — la conectare/selectarea unui profil poate suprascrie profilul și parametrii de alarmă și poate porni programul. Nu se rulează pe aparat fără încălzitoare izolate și fără backup (backup-ul profilului activ există).

## Schimbare adresă — 2026-11-30 — `observed`

Operatorul a setat în meniu `Addr = 0.1`, `bAud = 9600`, declarând că stația nu are nimic care să fie afectat. Verificare read-only: addr 01 răspunde (`PV` = 19, `#3` = 0, apoi 20/20 `PV` OK), addr 02 nu mai răspunde → **afișajul `0.1` = adresa 1** confirmat. Captură `…_addr_change_to_1.jsonl`. Adresa de lucru curentă: **01**.

În test, PSoft a fost configurat la `Port=COM2, BaudRate=9600, Parity=EVEN, DataBits=7, StopBits=1`. Setările au fost citite din `Scotle.ini`.

PSoft pornit de operator la 19:12 (ver. 2.3.1 RTM, fereastra „Rework Station Controller”), ține COM2, fără erori noi în `Error.log`. Captură fereastră (PrintWindow, fără interacțiune) la 19:13:36: „COM OPEN”, `Temperature.1 0°C`, `Temperature.2 0°C`, `Set Point 0°C`, profil afișat = profilul local 0 din `Profile.ini` (0,46/85/85 …), **nu** profilul din aparat (130/176/200/241). Concordă cu codul: polling-ul (`Timer2`) pornește doar după butoanele Start/Hot Update/Single/All, iar acestea scriu în aparat. Butoane prezente: Start, Hold, Stop, Hot Update, Save, CNT=PC/Start, Single From, Single To, All From, All To.

### Istoric diagnostic (înainte de rezolvare)

Două adaptoare diferite (PL2303, Moxa), ambele validate prin loopback, două cabluri, ambele orientări TX/RX, setări de fabrică, framing confirmat din trei surse independente → **cauza este în stație** (interfață RS485, conector neconectat intern sau cablaj intern).

## Comenzi — stare

| Funcție | Mnemonic candidat | Stare |
|---|---|---|
| PV | `PV` | `documented-reference` (AL808, de verificat sursa S1) — fără răspuns hardware |
| toate celelalte | vezi HANDOFF §3.4 | `unknown` |
