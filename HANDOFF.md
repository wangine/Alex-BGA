# HANDOFF — PC410 Reflow HMI / Weinview TK6071iP

Specificația de pornire din noiembrie 2026. Pentru starea actuală a build-urilor, pornește de la [README](README.md) și [raportul de teste](reports/test_results.md).

- **Revizie:** 1.0 · 30.11.2026
- **Destinatar:** Codex / Claude Opus — agent de cercetare și implementare
- **Obiectiv:** realizarea unui HMI autonom pentru stația Scotle IR-PRO-SC, prin RS232, fără PC în exploatare, fără PLC și fără microcontroler intermediar.

## 0. Mandat și limite obligatorii

Agentul trebuie să cerceteze, implementeze, testeze și documenteze protocolul PC410, apoi să construiască proiectul EasyBuilder Pro pentru modelul exact de HMI. Nu se cere doar o propunere sau o simulare grafică. Se cer surse, proiect editabil dacă mediul permite și pași reproductibili de compilare și transfer.

- **Singurul dispozitiv controlat este PC410.** REX-C100 nu este conectat la HMI; rămâne independent, în afara proiectului. Nu modificați, nu înlocuiți și nu simulați existența unei comunicații cu acesta.
- PID-ul, generatorul profilului, comanda SSR și bucla termică rămân în PC410. HMI = supervizare, editare, monitorizare și comenzi validate.
- Nu modificați electronica sau firmware-ul controlerului. Nu introduceți PLC/STM32, gateway sau PC permanent fără aprobarea proprietarului.
- Nicio scriere în dispozitiv în etapa inițială. Nicio pornire automată a încălzirii la lansarea aplicației, conectare, reconectare, download HMI sau restaurarea unui profil.
- Nu presupuneți că STOP prin serial înseamnă deconectarea încălzitoarelor. Oprirea de urgență și protecțiile originale rămân independente; verificați efectul fizic al comenzilor înainte de utilizare.
- Testele inițiale de comunicație și scriere se execută cu puterea încălzitoarelor izolată în siguranță, dar controlerele alimentate, sub supravegherea operatorului. Testele termice se execută separat, pe PCB de sacrificiu, cu supraveghere și protecții funcționale.
- Nu pretindeți că un test hardware sau compilarea EasyBuilder a fost efectuată dacă nu există acces la echipament / IDE și dovadă de execuție.
- Lucrați într-un director nou `PC410_Reflow_HMI/`, ales relativ la workspace-ul curent; nu există o cale absolută impusă de proprietar. Nu suprascrieți alte proiecte sau configurații HMI.

## 1. Hardware și documentație de bază

| Element | Configurație |
|---|---|
| Stație | Scotle IR-PRO-SC, manual rev. 1.2 |
| HMI | Weinview TK6071iP, marcaj 1WV, alimentare 10.5–28 VDC conform etichetei |
| Controler superior | SHANM PC410 (marcaj observat), compatibilitatea cu ALTEC PC410 de demonstrat |
| Legătură | RS232 între COM1 al HMI și PC410, pinout exact de verificat |
| Controler inferior | RKC REX-C100; independent și fără legătură serială în proiect |
| Puteri | 400 W superior, 2000 W inferior, conform manualului stației, p. 7 |
| PC de dezvoltare | Windows; adaptor USB–RS232, COM detectat dinamic; adaptorul și cablul concret nu sunt confirmate |

### 1.1. Surse de referință

S0. `ir-pro-sc manual.pdf`, manualul furnizat de proprietar, Scotle rev. 1.2. Copiați fișierul în `docs/vendor/` dacă este disponibil, fără a-l modifica. Pagini relevante:

- p. 3: structura stației și comenzile fizice, inclusiv emergency stop.
- p. 7–9: 10 profiluri (0–9), fiecare cu 16 segmente alternante (8 rampe și 8 dwell); R/L/D; LED COM; PV/SV/MV/TIME.
- p. 10–12: fotografii setări originale, inclusiv `Addr=01`, `bAud=9600` la p. 11, `Loc=808`; verificați pe aparatul real, nu schimbați lock-ul automat.
- p. 14: manualul declară întreruperea automată a puterii de încălzire după program; verificați circuitul real și comportamentul la STOP serial, care nu este demonstrat de această afirmație.
- p. 16–17: exemple de profile, limita `Hb=230°C` recomandată de producător pentru încălzirea superioară. Exemplele nu sunt rețete universale și nu se execută automat.
- p. 18: IRSOFT poate descărca datele în controler și porni profilul selectat. Atenție la suprascrierea profilului activ.
- p. 20: captură „Scotle Bga Rework Station Common Software V1.0”.

S1. ALTEC AL808 Communication Protocol: https://www.china-altec.com/DownloadFile/AL808CommsProtocol.pdf — documentație de referință pentru framing; nu reprezintă dovada compatibilității SHANM.

S2. ALTEC PC900/PC410/PC400: https://www.altec-sz.com/en/products/pc900 și https://www.altec-sz.com/downloads — localizați manualul englezesc și anexele de comunicație.

S3. Weintek EasyBuilder Pro, manual oficial: https://dl.weintek.com/public/EBPro/UserManual/eng/EasyBuilder-Pro-V61001-UserManual-eng.pdf — secțiunile Macro Reference, Free Protocol, Data Sampling, Trend Display, Recipe și transfer proiect. Folosiți și manualul versiunii efectiv instalate.

S4. Weinview China: https://www.weinview.cn/ — identificați versiunea EBPro care suportă **TK6071iP**, nu selectați automat TK6071iP1 / TK6072iP / MT8071iP. Verificați firmware, port COM, pinout, rezoluție (800×480 este ipoteza de proiectare) și memoria disponibilă.

S5. BGA Reflow Studio: https://glowelectronics.net/software/bga-reflow-studio/ — aplicație care declară suport PC410, editarea profilurilor și control serial. Localizați repository-ul și verificați efectiv accesul, licența și implementarea; nu presupuneți existența unui repo sau a unei licențe MIT fără dovadă. Dacă se reutilizează cod, păstrați atribuirea și licențele.

S6. Referință istorică: https://www.antalife.com/2018/10/project-hot-plate-mod.html — căutați exemple de software PC410 / IRSOFT / BGA Mods / PSOFT; verificați proveniența înainte de rularea oricărui executabil. Folosiți capturi offline și mediu izolat pentru software vechi.

În `docs/evidence.md`, pentru fiecare comandă notați sursa, pagina sau commit-ul, data, bytes TX/RX și starea: `documented-reference`, `observed`, `hardware-verified`, `unsupported`, `unknown`. Sursele online și codul trebuie verificate de agent; această specificație nu certifică testare hardware.

## 2. Arhitectura finală

```text
                  ETAPA DE DEZVOLTARE
Windows PC ── USB–RS232 ── PC410 (încălzire izolată la test)
  Protocol Explorer / logger / emulator / test vectors

                  EXPLOATARE FINALĂ
Weinview TK6071iP ── COM1 RS232 ── PC410 ── SSR ── Top heater
       │                            ▲
       │                            └── Termocuplu existent
       ├── Macro driver Free Protocol
       ├── Profile library / editor / monitor
       └── Trend / history / diagnostics

REX-C100 ── Bottom heater (independent, nicio legătură cu HMI)
Emergency STOP / protecții / enable fizic: circuit original independent
```

Un singur master RS232 activ. Nu conectați simultan două ieșiri TX (PC + HMI) la aceeași intrare. Pentru sniffing folosiți intrări RX pasive, nivel RS232 corect, pe ambele direcții, sau un proxy serial validat. Nu confundați RS232 cu TTL/UART; nu presupuneți pinout DB9 standard. Verificați TX/RX/GND, DTE/DCE, nivelurile și eventualele semnale de handshake. Verificați comportamentul cu cablul original dacă este disponibil.

## 3. Faza A — cercetare protocol și explorer Windows

### 3.1. Transport inițial

Setări candidate: 9600 baud, 7 data bits, even parity, 1 stop bit (7E1), fără flow control pentru legătura TX/RX/GND, adresa 01. Manualul stației confirmă numai adresa și baud rate-ul de fabrică; framing-ul provine din AL808. Verificați meniul și cablajul înainte de scanare. Dacă este necesar, testați alte configurații plauzibile (8N1 etc.) doar prin cereri read-only, cu listă explicită de opțiuni și timeout limitat.

### 3.2. Framing candidat AL808

Caractere de control: EOT=04h, ENQ=05h, STX=02h, ETX=03h, ACK=06h, NAK=15h.

Citire candidată pentru PV, adresa 01 (fiecare cifră a adresei duplicată):

```text
EOT '0' '0' '1' '1' 'P' 'V' ENQ
04 30 30 31 31 50 56 05
```

Răspunsul candidat: `STX + mnemonic + ASCII data + ETX + BCC`. Scrierea: framing conform S1, cu adresă și BCC; **nu activați scrieri înainte de verificarea documentului și a capturilor reale**. BCC candidat = XOR al octeților de după STX până la ETX inclusiv. Verificați exact regula, inclusiv eventualele transformări ale BCC și răspunsurile de eroare, pe vectorii oficiali. Nu tratați ACK ca dovadă că valoarea a fost aplicată.

### 3.3. Aplicație PC

Python 3 + pyserial pentru primul explorer (GUI opțional Tkinter); CLI obligatoriu, dependențe minime, simulator fără hardware. Nu este necesar un driver kernel sau acces administrativ pentru protocolul normal.

- Enumerare COM: VID/PID, descriere, serial adaptor dacă disponibil; selectare explicită, fără deschiderea indiscriminată a porturilor altor echipamente.
- `list`, `probe --port COMx`, `read --mnemonic PV`, `monitor`, `capture`, `export-map`, `replay` (offline). Comenzile de scriere se adaugă separat, dezactivate implicit și protejate prin opțiune explicită.
- TX/RX log în HEX și ASCII escapate, timestamp monoton și wall-clock, configurație port, latență, validare checksum, status, număr de încercări.
- Parser incremental pentru răspuns fragmentat, lipsă de răspuns, date reziduale, NAK, frame invalid, caractere nevalide, număr negativ, zecimale și valori speciale.
- O singură tranzacție outstanding; timeout inițial configurabil 300–1000 ms, maxim 1–2 retry pentru citiri; fără retry orb al comenzilor cu efect (START, write). După timeout de scriere, citire de verificare / stare necunoscută.
- Teste unitare pentru framing, BCC, parser, adresă, răspunsuri corupte; teste de integrare cu simulator / replay.
- Captura software-ului original: citire parametru, citire profil, selectare profil, modificare controlată a unui câmp, upload/download, start/hold/stop cu încălzirea izolată. Modificați un singur parametru per captură, restaurați valorile și păstrați backup.

### 3.4. Dicționar de comenzi — ipoteze, nu mapare validată

| Funcție | Mnemonic candidat AL808 | Verificare necesară |
|---|---|---|
| PV | `PV` | concordanță cu afișajul |
| SV/SP actual | `SP` | diferența dintre setpoint instantaneu și local |
| SP local | `SL` | citire, scaling, RW |
| Putere / MV | `OP` | unitate și domeniu, disponibilitate |
| PID P/I/D | `XP`, `TI`, `TD` | bandă proporțională vs gain; unități |
| Limitare putere | `HO` | domeniu, efect și permisiuni |
| Alarmă | `HA` | semnificație exactă |
| Status | `SW`, `XS`, `OS` | bitmask, stări, tip acces |
| Rampe | `r1` ... | case, indexare, cod END |
| Ținte | `l1` ... | case, zecimale |
| Dwell | `t1` ... | manualul frontal folosește `d1`; nu presupuneți echivalență serială |
| Profil activ PTN | necunoscut | selectare 0–9 și readback |
| Segment curent / timp | necunoscut | identificare prin captură |
| Holdback / Hb | necunoscut | identificați semantic, nu confundați cu alte limite |
| START / HOLD / STOP / autotune | status-word, de cercetat | comenzi exacte, efecte secundare, confirmarea fizică |

Ipotezele din discuția preliminară (`OS >0000/0002/0003`, `XS >0000/0001`) nu constituie comenzi autorizate. Verificați în S1 și captura reală inclusiv dacă trebuie modificat doar un bit, pentru a nu suprascrie alte stări. Nu implementați write prin brute force.

Pentru fiecare parametru salvați în `protocol_map.json`: nume logic, cod exact case-sensitive, format, unitate, factor, offset, min/max, RO/RW, memorie volatilă/persistentă, profil/index, condiție de scriere, răspuns, evidență, stare validare. Funcțiile nevalidate rămân dezactivate în UI.

### 3.5. Punct critic: unitățile timpului

Manualul S0 este inconsistent: textul generic p. 8–9 vorbește despre rate și dwell în minute, dar tabelele specifice stației p. 9, 16–17 exprimă dwell în secunde și ratele exemplificate sunt 1. Verificați firmware-ul concret:

- r = °C/s, °C/min sau scalare internă? D = secunde, minute sau altă unitate?
- Verificați cu valori mici, încălzire izolată și cronometrare a setpointului/timerului (dacă simulatorul/setpointul intern progresează în aceste condiții).
- Dacă nu se poate determina fără temperatură reală, planificați test termic separat, supravegheat.
- Nu calculați durata sau nu scrieți profiluri până la rezolvarea ambiguității. Modelul intern folosește °C, s, °C/s după validarea conversiei.
- `Hb=230°C` este prezentat în manualul stației ca limită superioară; nu îl modificați implicit și nu îl echivalați automat cu holdback din alte firmware-uri.

**Gate A:** PV citit repetabil, răspuns validat prin checksum, configurare serială și scaling documentate; comenzile suplimentare se deblochează individual după validare. Dacă nu există acces hardware, livrați simulatorul și checklist-ul, cu status `NOT HARDWARE VERIFIED`.

## 4. Faza B — driver nativ EasyBuilder Pro

### 4.1. Confirmarea platformei

1. Identificați ediția/versiunea EasyBuilder Pro care recunoaște exact TK6071iP; verificați compatibilitatea regională Weinview și capabilitățile firmware-ului. Nu actualizați firmware-ul fără backup și acord.
2. Salvați proiectul existent dacă este accesibil în mod autorizat; nu forțați parolele și nu resetați HMI fără acord.
3. Creați un proiect minimal, COM1 RS232, dispozitiv `PC410_FREE` de tip `Free Protocol`, parametrii validați în faza A.
4. Testați macro minimal PV cu `OUTPORT` / `INPORT` (sau varianta disponibilă pe model), `GetData` / `SetData` pentru memoria locală. Nu confundați o simulare offline cu un test pe HMI.
5. Confirmați limitele macro, tipurile `char`, `short`, `int`, endianness, operații bitwise/XOR, temporizarea INPORT și bufferul. Verificați suportul 7E1 pe COM1.

### 4.2. Driver / scheduler

Portați algoritmul verificat din explorer, nu Python în HMI. Implementați macrocomenzi native EBPro și păstrați-le separat în format text pentru versionare.

- Un singur dispatcher de tranzacții seriale; niciun buton UI nu scrie direct pe COM.
- Stări: `INIT`, `OFFLINE`, `SYNC`, `IDLE`, `RUNNING`, `HOLD`, `TRANSFER`, `FAULT`, `UNKNOWN` (maparea RUN/HOLD/STOP bazată pe statusul real).
- Poll PV/SV la 2–5 Hz țintă, MV/status la 1–2 Hz, parametrii statici doar la cerere. Ajustați la latența măsurată; nu permiteți suprapunerea macro-urilor sau saturarea portului.
- Valori publicate atomic după validarea răspunsului; `valid`, vârsta datelor, eroare și timestamp. La pierderea comunicației, valori gri/stale, nu zero și nu „ONLINE”.
- Blocați START, editările și transferurile când statusul este necunoscut/offline sau profilul nu este validat. Nu reluați automat comenzile după reconectare; resincronizați prin citire.
- STOP este comandă prioritară dacă disponibilă și conexiunea funcționează, nu emergency stop. La pierderea comunicației, semnalizați clar necesitatea opririi fizice; HMI nu poate garanta oprirea PC410.
- Păstrați ultima comandă, răspuns, eroare, număr retry și contoare. Evitați scrierile repetate în EEPROM/flash.

### 4.3. Mapare memorie locală propusă (nu registre PC410)

Maparea este o convenție inițială; documentați tipurile exacte și ocupația în cuvinte după verificarea EBPro. Folosiți un singur registru de comandă + ID monoton / acknowledge; nu declanșați repetat aceeași comandă.

| Domeniu | Rol |
|---|---|
| LW 0–99 | Telemetrie: PV, SV, MV, status, PTN, segment, timp, calitatea datelor |
| LW 100–199 | Configurație serială și parametri PID shadow |
| LW 200–299 | Command mailbox, sequence ID, result, handshake, progress |
| LW 300–499 | Profil activ citit și profil editat, separat |
| LW 500–599 | Metrici ciclu și diagnostic comunicație |
| LB 0–99 | Flags UI / validare / alarme / lock / stare transfer |
| RW sau Recipe DB | Biblioteca persistentă, dacă modelul și versiunea suportă |

Temperaturile pot fi stocate ca signed int32 în zecimi sau sutimi °C, timpii în secunde, rampele în °C/s scalat; păstrați separat valorile raw. Evitați suprapunerea registrelor 32-bit. Documentați word order, intervale și sentinel. Alegeți o reprezentare care nu pierde rezoluția controlerului.

## 5. HMI — design și funcții

Interfață industrială întunecată, contrast ridicat, text lizibil, 800×480 ca rezoluție de lucru până la confirmarea modelului. Etichete UI concise în engleză; documentație și instrucțiuni în română. Nu afișați date simulate ca date reale.

### 5.1. MONITOR (pagina principală)

- PV (temperatura măsurată de PC410), SV (setpoint curent), MV (% dacă disponibil), PTN, segment, stare, timer.
- Trend live PV și SV + profil nominal planificat dacă modelul este calculabil. Legende distincte; profilul nominal nu este o predicție garantată, în special când există holdback, HOLD sau lag termic.
- START / HOLD / RESUME / STOP cu confirmări și readback; RESUME doar dacă verificat. STOP accesibil permanent fără confirmări care întârzie acțiunea, dar separat vizual de emergency stop fizic.
- Indicator comunicație + alarmă + timp de la ultimul frame valid. Nu afișați temperatură inferioară, putere IR sau stări REX-C100 inexistente.

### 5.2. PROFILE MANAGER / EDITOR

- 10 sloturi fizice 0–9 în PC410, plus bibliotecă locală HMI de dimensiune stabilită după măsurarea memoriei.
- Nume profil, descriere, aliaj, dată/revizie; până la 8 perechi rampă–dwell. Fiecare pereche: rată, temperatură țintă, dwell, END conform firmware-ului.
- Editare tabelară cu tastatură numerică, preview grafic recalculat, validare intervale și unități. Editor grafic interactiv doar dacă EBPro/modelul îl permite; tabel + preview este alternativa acceptată.
- Separare clară: `Read from PC410`, `Save to HMI`, `Upload to PC410`, `Select slot`. Nicio confuzie între transfer și START.
- Nu modificați automat Hb, limitele sau PID odată cu transferul unui profil. Includeți avertismente pentru unități neconfirmate, profile incompatibile, depășirea limitelor configurate și END invalid.
- Transfer: numai IDLE verificat; backup slot vechi; prevalidare completă; scriere secvențială confirmată; readback integral și comparație; marcaj `VERIFIED`. În caz de transfer parțial, blocați START, semnalizați slot invalid și oferiți restaurare explicită, nu scrieri automate repetate. Dacă selectarea slotului are efecte secundare, documentați-le.
- Profilele inițiale sunt șabloane goale sau copii citite din aparatul real. Nu instalați automat profile din manual; exemplele lui diferă între p. 16 și 17.

### 5.3. PID / SERVICE

- Citire P/I/D, limitări, alarme, offset, mod de control și parametri suplimentari confirmați. Editare protejată (nivel service), cu backup și readback.
- Autotune disponibil numai dacă este confirmat și activat explicit de operator; poate energiza încălzirea. Nicio comandă automată de tune.
- Nu expuneți coduri brute sau comenzi de scriere necunoscute în UI normal.

### 5.4. HISTORY / QUALITY

- Log eșantionat la ~1 Hz inițial (configurabil): timestamp, elapsed, PV, SV, MV dacă există, PTN, segment/status, validitate; evenimente START/HOLD/STOP/FAULT.
- Peak PV, viteza de încălzire (regresie locală sau diferență pe fereastră de câteva secunde), overshoot față de SV, timpul peste pragul de lichidus configurat per aliaj (TAL), durata ciclului. Unități explicite; excludeți datele stale, semnalizați intervalele lipsă și nu interpolați peste întreruperi mari. TAL este calculat pentru termocuplul existent, nu direct pentru bilele BGA.
- Stocare locală cu retenție limitată; verificați capabilități Data Sampling / Trend Display / History ale modelului. Buffer circular și evitarea uzurii flash. Export CSV numai dacă interfața/modelul îl suportă; dacă nu, livrați istoric local și metoda de extragere realmente disponibilă. Nu presupuneți USB Host sau Ethernet.

### 5.5. DIAGNOSTICS / SYSTEM

- COM, configurație, ultimul TX/RX (HEX), timeout, BCC errors, NAK, total valid frames, RTT, versiune protocol și listă funcții validate.
- Port test read-only, setări service, backup/restore local, status memorie și versiune proiect.
- Indicator explicit: `BOTTOM HEATER — INDEPENDENT / NOT MONITORED` opțional, fără comenzi.

## 6. Teste de acceptanță

| ID | Test | Criteriu |
|---|---|---|
| A01 | PV read-only pe PC | concordanță cu afișajul la rezoluția lui; cadre validate |
| A02 | Monitor PC 30 min | log complet, rate/erori măsurate; țintă ≥99% răspunsuri valide pe legătură stabilă |
| A03 | Erori injectate offline | BCC invalid, frame fragmentat, NAK, timeout respinse corect |
| A04 | Unități r/L/d | identificate, documentate și reproduse |
| A05 | Read sloturi | toate sloturile suportate; backup înainte de write |
| A06 | Write controlat | încălzire izolată; readback egal cu profilul cerut; backup restaurabil |
| A07 | Run/Hold/Stop | status confirmat; efect fizic documentat; fără pornire la reconectare |
| B01 | Proiect HMI minimal | compilare în EBPro pentru modelul exact și PV valid pe HMI |
| B02 | Driver concurență | fără tranzacții suprapuse, UI responsivă la timeout |
| B03 | Cablu scos / reconectat | stale/offline vizibil, fără start/write spontan, resincronizare RO |
| B04 | Transfer întrerupt | START blocat; slot incomplet identificat; restaurare explicită |
| B05 | Restart HMI / PC410 | starea se recitește, niciun replay de comandă |
| B06 | Istoric / TAL | date sintetice cu rezultat de referință; gaps marcate |
| B07 | Ciclu termic pe PCB de test | PV/SV comparate cu instrument independent; protecții validate; operator prezent |

Fiecare test: data, versiune, echipament, precondiții, pași, rezultat, log/captură, PASS/FAIL/BLOCKED. Nu marcați PASS pentru hardware dacă testul a fost doar simulat.

## 7. Structură și livrabile

```text
PC410_Reflow_HMI/
  README.md
  HANDOFF.md
  docs/
    vendor/
    evidence.md
    protocol_spec.md
    wiring.md
    register_map.md
    hmi_build_and_download.md
    safety_and_test_plan.md
  pc_explorer/
    requirements.txt
    pc410_explorer/
    tests/
  protocol/
    protocol_map.json
    frame_vectors.json
    captures/
    simulator/
  hmi/
    macros/
    project/              # fișiere native editabile, generate în EBPro
    screens/              # layout-uri, obiecte, capturi
    recipes/
  reports/
    test_results.md
    limitations.md
```

Livrați aplicația PC utilizabilă, codul sursă, testele, dicționarul de protocol, macrocomenzile, proiectul nativ și compilatul pentru transfer dacă EBPro este disponibil. Dacă formatul nativ este proprietar și IDE-ul nu este disponibil sau nu poate fi automatizat, **nu inventați un fișier .emtp/.exob valid**: livrați macro-urile, harta registrelor, specificația fiecărui obiect HMI, schema conexiunilor și instrucțiuni click-by-click, cu limitarea declarată. Nu folosiți alt model ca substitut fără acord.

## 8. Ordinea de execuție pentru agent

1. Inventariați workspace-ul, disponibilitatea manualului și versiunile EasyBuilder instalate; creați directorul separat și un repo local dacă nu există deja unul dedicat.
2. Cercetați sursele și construiți `evidence.md` + specificația preliminară a protocolului. Nu pierdeți timp cu REX-C100.
3. Implementați explorer-ul read-only și simulatorul, rulați testele unitare. Dacă adaptorul nu apare, diagnosticați enumerarea Windows/driverul, fără instalare arbitrară de drivere.
4. Validați hardware cu operatorul, începând strict cu PV. Capturați comenzile lipsă din softul original sau implementare publică verificată.
5. Implementați și validați gradual scrierea, readback, profilurile, START/HOLD/STOP, fără încălzire activă la primele teste.
6. Portați în Free Protocol, confirmați proiectul minimal și apoi construiți ferestrele, istoricul și biblioteca de profile.
7. Executați testele de acceptanță, documentați toate blocajele și limitările; nu livrați în producție funcții nevalidate.

**Primul milestone practic:** citirea temperaturii PV reale din PC410 pe ecranul TK6071iP, prin RS232, fără PC intermediar. Apoi adăugăm funcțiile una câte una, pe protocol demonstrat.

**Definiția finalizării:** HMI autonom, controler PC410 nemodificat, profile editabile și transferabile cu readback, monitorizare PV/SV și comenzi validate, istoric în limita hardware, proiect reproductibil, protecții originale intacte și REX-C100 complet independent.
