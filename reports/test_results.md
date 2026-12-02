# Rezultate teste de acceptanță

Format: data, versiune, echipament, precondiții, pași, rezultat, log, PASS/FAIL/BLOCKED. Testele hardware se marchează PASS doar cu dovadă pe echipament real.

## PROFILE v0.5 și HOME v0.6

EasyBuilder Pro Weinview 6.10.02.421s a compilat ambele versiuni cu 0 erori și 0 avertismente în raportul de proiect. Suitele offline verifică selecția din lista unificată, numele slotului 6 după repornire simulată, transferurile cu citire înapoi și pornirea programului activ confirmat. Verifică și curba planificată fără eșantioane măsurate înainte de START, apoi publicarea acelorași limite XY pentru ambele serii.

Operatorul a raportat că transmisia cu PC410 funcționează și că pagina PROFILE din v0.5 este aproximativ funcțională. Simulatorul offline a afișat layoutul static și un avertisment. Traseul măsurat și marcatorii HOME din v0.6 rămân de verificat într-un ciclu pe panoul fizic. [Utilizare, registre și criterii de verificare](../docs/hmi_v0_5_v0_6.md)

## PROFILE v0.4 · verificare offline

Cele șase suite offline din [README](../README.md#teste-offline) au trecut: cadrele protocolului, decodarea în macro, START/STOP, graficul de proces v0.3c, presetul de probă v0.3d și editorul v0.4. [Compilarea EasyBuilder](../hmi/screens/PC410_HMI_v0_4_compile.jpg) raportează 0 erori și 0 avertismente. [Simulatorul](../hmi/screens/PC410_HMI_v0_4_offline_warning.jpg) a afișat pagina statică și un avertisment. Verificarea pe panou și pe controler rămâne deschisă. [Detalii v0.4](../docs/hmi_v0_4_profile.md)

## Teste anterioare

Raport cronologic. Repo-ul păstrează capturile seriale și imaginile esențiale. Alte capturi de ecran citate mai jos provin din arhiva de lucru. Procedurile din `pc_explorer/tests/hardware/` sunt variantele portabile, pregătite pentru reluarea testelor.

| ID | Test | Stare | Data |
|---|---|---|---|
| A01 | PV read-only pe PC | **PASS** | 2026-11-30 |
| A02 | Monitor PC 30 min | pending | — |
| A03 | Erori injectate offline | PASS parțial (teste unitare: BCC invalid, fragment, NAK, EOT, gunoi, ecou) | 2026-11-30 |
| A04 | Unități r/L/d | pending | — |
| A05 | Citirea profilului activ | PASS pentru 24 de câmpuri. Inventarul celor 10 sloturi rămâne deschis. | 2026-12-01 |
| A06 | Write controlat | PASS pentru W1/W2 pe PC. | 2026-12-01 |
| A07 | Run/Hold/Stop | Confirmat pe PC. Testul integrat HMI rămâne deschis. | 2026-12-01 |
| B01 | PV pe HMI | PASS parțial (B01c) | `hmi/screens/2026-11-30_B01c_hmi_photo_addr01_PV18_OK.webp` |
| B02–B07 | HMI | pending | — |

## A01 — PV read-only pe PC — PASS

- **Data:** 2026-11-30
- **Software:** `pc_explorer/PC410Protocol.psm1` (PowerShell 5.1), read-only
- **Echipament:** PC Windows 11 → Moxa UPort 1110 (COM2, driver Moxa v4.3) → cablu 3 fire (2/3/5, TX/RX corectate de operator) → PC410, stația Scotle IR-PRO-SC
- **Configurație:** 9600 baud, 7E1, fără flow control, adresa **02**
- **Precondiții:** doar cereri de citire; nicio scriere trimisă
- **Pași:** 30 × `PV` la ~160 ms; `P2`, `#3` câte 1
- **Rezultat:** 30/30 cadre valide, BCC corect, 0 reîncercări, RTT 60–62 ms; PV = 19 la toate citirile. **Operatorul confirmă că afișajul PC410 arată 19.**
- **Log:** `protocol/captures/2026-11-30_gateA_addr2.jsonl`

## B01-prep — Construire proiect HMI în EBPro — BLOCKED

- **Data:** 2026-11-30
- **Software:** EasyBuilder Pro **V6.10.02.470** (`C:\EBpro`), operat prin computer-use
- **Precondiții:** fără download pe HMI, fără porturi seriale, fără scrieri
- **Pași:** EBPro → New Project → căutare model **TK6071iP** în lista de modele
- **Rezultat:** **BLOCKED la pasul 1.** Lista de modele a acestei instalări nu conține TK6071iP (seria iP are doar MT8051iP/MT8052iP, MT8071iP/MT8071iP2/MT8072iP, MT8102iP/MT8106iP; nu există serie TK). `C:\EBpro\Config.xml` (sursa listei) nu are modelul; el apare doar în `hmi-info.xml` (id 45, pin-out) și în utilitare (EasyDownload, UtilityManager) → EBPro-ul instalat (ediția internațională Weintek) nu permite crearea de proiecte TK6071iP.
- **Rezoluție:** neînregistrată pentru TK6071iP (MT8071iP, cel mai apropiat, afișează 800 × 480, COM1 RS-232, COM2 RS-485).
- **Neexecutat:** dispozitiv `PC410_FREE`, macro `PC410_PV_POLL` (necompilat; text neschimbat), ecran 1, `.emtp`, `.exob`.
- **Dovadă:** `hmi/screens/2026-11-30_B01prep_new_project_no_TK6071iP.jpg`
- **Decizie necesară:** (a) instalare EBPro ediția Weinview/China care listează TK6071iP, sau (b) acceptarea explicită a unui model echivalent (ex. MT8071iP) cu riscul ca download-ul să fie refuzat de HMI.

## B01-prep (reluare) — Proiect HMI construit și compilat în EBPro Weinview — PASS (fără download)

- **Data:** 2026-11-30
- **Software:** EasyBuilder Pro **Weinview V6.10.02.421s** (instalat în `C:\EBpro`, înlocuiește build-ul internațional 470), operat prin computer-use
- **Precondiții:** fără download/upload pe HMI (HMI conectat pe USB, neatins), fără EasyDownload, fără prompt firmware/OS, fără porturi seriale, fără scrieri
- **Pași și rezultat:**
  1. New Project, model **„TK6071iP / TK6072iP”** (seria TK, template `template_TK_800x480.emtp`). **Rezoluție afișată: 800 × 480**, COM1 RS-232, COM2 RS-485 2W/4W, Ethernet NA, USB Host NA. Salvat ca `hmi/project/PC410_PV_v0_1.emtp`.
  2. Dispozitiv **`PC410_FREE`**, Local, **Free Protocol Client** (FREE_PROTOCOL.e30, V.1.70), RS-232, **COM1 (9600, E, 7, 1)**. Opțiunea **7 Bits există**. Timeout 1.0 s, turnaround 0 ms (implicite).
  3. Macro **`PC410_PV_POLL`** (ID 0): prima compilare → `error C34: expected constant expression` + `error C1: syntax error` la `bccrx = rx[etx + 1]` (index de array cu expresie nepermis). Corecție **doar de sintaxă**: `i = etx + 1` + `bccrx = rx[i]`; algoritm neschimbat; changelog v0.1a adăugat în `hmi/macros/PC410_PV_POLL.txt`. Recompilare: **0 error(s), 19 warning(s)** (doar W2 „variable is not initialized”). **Periodical execution 3 × 100 ms** bifat; fără „Execute one time when HMI starts”.
  4. Ecran (WINDOW_010 = ecranul de start): Numeric **LW0** (16-bit Signed, format 3.1, font 48, eticheta „°C” alături), Word Lamp **LW1** (0 = „STALE” roșu, 1 = „OK” verde), Numeric **LW2** (Status), **LW4** (Fails), **LW500–LW503** (OK / NoResp / BCC / Frame), toate 16-bit Signed, 0 zecimale, **„Allow input” debifat** (doar afișare). Text static `BOTTOM HEATER — INDEPENDENT / NOT MONITORED`. **Niciun buton de comandă.**
  5. Compile → `hmi/project/PC410_PV_v0_1.exob` (1 760 308 B): **0 error(s), 0 warning(s), succeeded** (dimensiune totală 12.19 MB, spațiu liber 9.81 MB).
- **Neexecutat (intenționat):** download pe HMI, test B01 pe echipament.
- **Dovezi:** `hmi/screens/2026-11-30_B01prep_01…07_*.jpg`
- **Observație de verificat înainte de B01:** A01 a rulat cu PC410 la adresa **02**, iar macro-ul trimite cererea pentru adresa **01** (`04 30 30 31 31 …`). Setați PC410 pe `Addr = 0.1` sau ajustați `tx[1..4]` înainte de download.

## B01-download — Proiect PC410_PV_v0_1 pe TK6071iP — download OK, B01 FAIL (fără răspuns)

- **Data:** 2026-11-30
- **Metodă:** USB, din EBPro Weinview V6.10.02.421s; click „Download” făcut de operator (fără actualizare firmware/OS)
- **Proiect:** `hmi/project/PC410_PV_v0_1.exob`, macro cu cerere pentru adresa **01** (`04 30 30 31 31 50 56 05`)
- **Rezultat pe HMI (poză operator):** proiectul rulează; PV `0.0 °C` (valoare inițială, nicio citire bună), LINK = **STALE**, Status = **1 (NO_RESPONSE)**, Fails = 133, NoResp = 134, OK = 0, BCC = 0, Frame = 0
- **Interpretare:** macro-ul rulează periodic (~3/s) și trimite pe COM1, dar nu primește niciun byte. Cauze posibile: (1) PC410 e setat pe adresa **02** (A01), iar macro-ul cere adresa 01; (2) cablaj — TK6071iP COM1 are TxD pe pin 6 și RxD pe pin 9 și cere adaptorul 6→3 / 9→2 / 5→5 din `docs/wiring.md`; (3) PC-ul încă conectat pe aceeași linie
- **Dovadă:** `hmi/screens/2026-11-30_B01_hmi_photo_addr01_noresp.webp`

## B01b — Proiect v0.1b (adresa 02) pe TK6071iP — FAIL (fără răspuns), loopback HMI PASS

- **Data:** 2026-11-30
- **Proiect:** `PC410_PV_v0_1.exob` refăcut 20:38 cu macro v0.1b (cerere `04 30 30 32 32 50 56 05`), download USB făcut de operator
- **Cablaj:** cablul existent mutat pe mufa HMI: pinii 6 (TxD) / 9 (RxD) / 5 (GND), conform `docs/wiring.md`
- **Rezultat conectat la PC410:** Status 1 (NO_RESPONSE), Fails = NoResp = 384, OK/BCC/Frame = 0 → niciun byte primit
- **Loopback pe mufa HMI (6↔9, cablu scos):** contorul **Frame crește** (Status 7 ECHO intră în contorul „other frame error”) → **COM1 RS-232 al HMI pe pinii 6/9 funcționează, macro-ul transmite și recepționează.** Operatorul notează că cablul „era incomplet”.
- **Etichetă HMI:** TK6071iP 1WV, „COM1 [RS232] / COM2 [RS485]” pe aceeași mufă
- **Concluzie:** problema este între mufa HMI și PC410 (continuitate cablu, ordinea TX/RX, masa). Următor pas: loopback la capătul dinspre stație, apoi inversare 6↔9.
- **Dovezi:** `hmi/screens/2026-11-30_B01b_hmi_photo_addr02_pins69_noresp.webp`, `hmi/screens/2026-11-30_TK6071iP_label_COM1_RS232.webp`

## B01c — Sniff TX HMI cu PC (Moxa COM2, doar ascultare) — PASS

- **Data:** 2026-11-30
- **Montaj:** ieșirea HMI conectată la Moxa UPort 1110 (COM2) de operator; PC410 deconectat de pe linie
- **Metodă:** port deschis 9600 7E1, **fără nicio transmisie** de pe PC, 5 s ascultare
- **Rezultat:** 33 bytes; cadre identice `04 30 30 32 32 50 56 05` (PV, adresa 02) la ~1,2–1,5 s (+1 byte `3F` la deschiderea portului)
- **Concluzie:** HMI emite exact cadrul validat în A01, cu 7E1 corect. Macro v0.1b rulează. Problema rămasă: legătura HMI → stație (cablaj/pinout la capătul stației).
- **Observație:** perioada reală a cererilor este ~1,2–1,5 s, nu 300 ms cât e setat; de investigat după ce avem răspuns (influențează detecția STALE < 2 s).

## A01-recheck — PV read-only pe PC după modificările de cablaj — FAIL (fără răspuns)

- **Data:** 2026-11-30 (după B01b/B01c)
- **Montaj:** Moxa UPort 1110 (COM2) „direct la stație” (operator); HMI scos de pe linie
- **Metodă:** `PC410Protocol.psm1`, doar `PV`, adresa 02, 5 cereri cu DTR/RTS activ + 5 cu DTR/RTS inactiv, fără retry
- **Rezultat:** 10/10 NO_RESPONSE (0 bytes, nici ecou); cadrul trimis identic cu A01 (`04 30 30 32 32 50 56 05`)
- **Concluzie:** stația nu mai răspunde nici PC-ului, în condițiile în care la A01 (aceeași zi) a dat 30/30. DTR/RTS nu contează. Ceva s-a schimbat între Moxa și PC410 (cablul modificat pentru HMI, pinii la stație, alimentare/adresă PC410).
- **Log:** `protocol/captures/2026-11-30_recheck_after_hmi_addr2.jsonl`

## A01-recheck2 — după inversarea RX/TX la cablu de către operator — PASS pe adresa **01**

- **Data:** 2026-11-30
- **Rezultat:** adresa 02: 10/10 + 1 NO_RESPONSE. **Adresa 01: OK** — `02 50 56 20 20 31 38 2E 03 22` → PV = 18, BCC corect.
- **Concluzie:** cablajul Moxa ↔ stație funcționează din nou după inversarea RX/TX. **PC410 răspunde acum la adresa 01, nu la 02** (față de A01). Macro-ul v0.1b (adresa 02) nu va primi răspuns; trebuie fie revenire la adresa 01 în macro, fie PC410 setat pe `Addr = 0.2`. De confirmat cu operatorul dacă adresa din meniul PC410 a fost schimbată.
- **Log:** `protocol/captures/2026-11-30_recheck_after_hmi_addr2.jsonl`

## B01c — PV real pe TK6071iP (macro v0.1c, adresa 01) — PASS parțial

- **Data:** 2026-11-30
- **Proiect:** `PC410_PV_v0_1.exob` (21:40), macro v0.1c, cerere `04 30 30 31 31 50 56 05`; download USB făcut de operator
- **Cablaj:** HMI pin 6 = firul de pe Moxa pin 3, pin 9 = firul de pe Moxa pin 2, pin 5 = GND (după inversarea RX/TX validată cu PC în A01-recheck2); Moxa scos de pe linie
- **Rezultat pe HMI:** **PV = 18.0 °C**, LINK = **OK** (verde), Status = 0, Fails = 0, **OK = 152** (crește), NoResp = 48, BCC = 1, Frame = 0
- **Interpretare:** primul milestone atins: PV real din PC410 pe TK6071iP prin RS-232, fără PC. NoResp 48 / BCC 1 sunt cel mai probabil acumulate în timpul conectării cablului (contoarele nu se resetează la conectare); de urmărit să nu mai crească.
- **Rămas din B01:** confirmare PV = afișaj PC410; scos cablul → STALE < 2 s cu PV păstrat; reconectare → OK fără intervenție; verificat dacă NoResp/BCC mai cresc în regim normal.
- **Dovadă:** `hmi/screens/2026-11-30_B01c_hmi_photo_addr01_PV18_OK.webp`

## A04/A05-prep — Hartă de citire (read-only) pe PC, adresa 01

- **Data:** 2026-11-30
- **Montaj:** Moxa COM2 → stație; HMI nealimentat, dar mufa lui rămasă pe linie (nu a deranjat: 0 erori de cadru)
- **Metodă:** `PC410Protocol.psm1`, doar cadre de citire `EOT 0 0 1 1 C1 C2 ENQ`, 1 retry; **nicio scriere**
- **Rezultat (răspunsuri valide, BCC corect, RTT 60–73 ms):**

| Mnemonic | Valoare | Observații |
|---|---|---|
| `PV` | 18. | temperatura măsurată |
| `P2` | 18. | a doua valoare (egală cu PV acum; de identificat) |
| `#3` | 0. | probabil stare RUN/STOP (0 = oprit?) |
| `SW` | `>0020` | status word (format diferit: `>` + 4 hex?) |
| `r4…r8` | 1.00, -0.01, 3.00, -0.01, -0.01 | rate segment; -0.01 posibil marcaj special (step/END) |
| `l4…l8` | 241, 190, 205, 215, 220 | temperaturi țintă segment |
| `t4…t8` | 45, 50, 40, 40, 75 | timp segment |
| `r/l/t` 0–3 și 9, `SP`, `SL`, `OP` | fără răspuns | indexul 1–3 nu răspunde — de investigat (alt cod pentru primele segmente? profil activ?) |

- **Concluzie:** citirea parametrilor de profil funcționează pe hardware pentru indicii 4–8. Semnificația exactă (ce profil, unități, ce înseamnă -0.01, de ce 1–3 tac) rămâne de clarificat comparând cu afișajul PC410 / softul original.
- **Log:** `protocol/captures/2026-11-30_readmap_addr1.jsonl`

## A05 — Citire profil complet (read-only), adresa 01 — PASS

- **Data:** 2026-12-01
- **Montaj:** Moxa COM2 → stație, HMI scos, încălzirea de sus deconectată
- **Metodă:** citiri `r1..r8`, `l1..l8`, `t1..t8` cu **pauză 300 ms între cereri**. Captura conține răspunsuri valide pentru toate cele 24 de câmpuri. Include și câte un timeout anterior pentru `r1` și `r2`.
- **Profil activ citit:**

| Seg | r (rată) | l (țintă °C) | t (timp) |
|---|---|---|---|
| 1 | 1.00 | 130 | 130 |
| 2 | 1.50 | 176 | 40 |
| 3 | 1.00 | 200 | 50 |
| 4 | 1.00 | 241 | 45 |
| 5 | -0.01 (END?) | 190 | 50 |
| 6 | 3.00 | 205 | 40 |
| 7 | -0.01 | 215 | 40 |
| 8 | -0.01 | 220 | 75 |

- **Corecție față de A04/A05-prep:** segmentele 1–3 **răspund**; lipsa răspunsului de ieri era de timing (cereri prea dese / după un timeout), nu lipsa parametrului. De ținut o pauză între cereri.
- **Alte mnemonice:** `Lc` răspunde `225.` (semnificație neclară — manualul zice Loop Counter 1–200/cont); `d1..d8`, `P1..P8`, `HB/Hb/hb`, `LC`, `lc` fără răspuns (timeout 400 ms, un singur încercare — de reverificat cu pauză).
- **Unități:** manualul (p. 10–11) dă rata în unități/min sau /s (setare controler) și d în minute; de stabilit din PSoft/controler înainte de orice scriere.
- **Log:** `protocol/captures/2026-12-01_readmap2_addr1.jsonl`

## A06-W1/W2 — Primele scrieri pe PC410 (adresa 01) — PASS

- **Data:** 2026-12-01
- **Condiții:** încălzirea de sus deconectată de operator, încălzirea de jos goală/independentă; Moxa COM2, HMI scos; operator prezent
- **Sursa cadrelor:** `docs/psoft_protocol.md` (analiză statică PSoft Rework v2.3.1)
- **Program activ:** `ch` = **7**
- **W1 — rescriere identică:** `r1 " 1.00"` → TX `04 30 30 31 31 02 72 31 20 31 2E 30 30 03 7F` → **ACK `06`**, recitit identic; `l1 "130"` → TX `04 30 30 31 31 02 6C 31 31 33 30 03 6C` → **ACK**, recitit identic
- **W2 — modificare și restaurare:** `t8` 75 → 76 (TX `… 74 38 37 36 03 4E`, ACK) → recitit **76** → restaurat 75 (TX `… 74 38 37 35 03 4D`, ACK) → recitit **75**
- **Concluzie:** formatul de scriere din PSoft este confirmat pe hardware (r = 5 caractere cu punct, l/t = doar cifre, BCC = XOR C1..ETX); valoarea scrisă este aplicată și recitită. `#3` = 0 (oprit) pe tot parcursul. Profilul 7 este identic cu starea dinainte.
- [Procedura W1](../docs/hardware_tests.md) și capturile [W1](../protocol/captures/2026-12-01_W1_identical_write.jsonl) și [W2](../protocol/captures/2026-12-01_W2_change_restore.jsonl).
- **Încă netestat:** `ch` (scriere), Start/Hold/Stop (`#3`), citire `SP`/`SE`/`OP`/`A2`/`Hb`. **`A2` (încălzirea de jos prin alarma 2) nu va fi folosit.**

## A07-W3 — Start → Hold → Stop pe PC410 (program 7) — comenzi PASS, **ATENȚIE: s-a încălzit**

- **Data:** 2026-12-01 ~14:55
- **Condiții declarate:** încălzirea de sus deconectată de operator; HMI scos; Moxa COM2; fără `ch`, fără `A2`
- **Cadre:** Start `04 30 30 31 31 02 23 33 30 30 30 31 03 12` → ACK; Hold `… 30 30 30 32 03 11` → ACK; Stop `… 30 30 30 30 03 13` → ACK
- **Stare citită:** înainte `#3=0 SP=0 OP=0.0`; după Start `#3=1`, SP urcă 17→26 în ~9 s (rampa 1.00 °C/s a programului 7), OP 7.4→25.9 %; după Hold `#3=2`, SP fix la 27, OP scade; după Stop `#3=0`, `SP=0`, `OP=0.0`. `SE` a răspuns `0.000` tot timpul (de interpretat).
- **PROBLEMĂ DE SIGURANȚĂ:** **PV a crescut 17 → 28 °C în timpul testului (~15 s) și a continuat până la 39 °C după Stop** (inerție), apoi s-a stabilizat cu OP = 0. Deci **încălzirea de sus a primit putere** — deconectarea nu a fost completă (sau termocuplul e încălzit de altă sursă). Controlerul a oprit corect ieșirea la Stop.
- **Concluzie:** Start/Hold/Stop prin `#3` funcționează exact ca în PSoft. Următoarele teste de comenzi **nu** se fac până nu se verifică izolarea încălzirii de sus.
- [Procedura W3](../docs/hardware_tests.md) și [captura W3](../protocol/captures/2026-12-01_W3_start_hold_stop.jsonl).

### A07-W3 — completare: ce s-a încălzit

- **Operatorul:** în timpul testului W3 **s-a încălzit plita de jos** (încălzirea de sus era deconectată).
- **Citire după test (read-only):** `A2 = 500.` (pragul alarmei 2 = „jos OPRIT” în logica PSoft), `#3 = 0`, `OP = 0.0`, `PV = 27` (în răcire de la 39), `Hb = 25.`
- **Interpretare:** HMI/PC nu au trimis `A2`, iar A2 era 500. Plita de jos s-a încălzit odată cu creșterea OP (ieșirea principală a PC410) și PV a urmărit-o → **ieșirea principală OUT1 a PC410 pare să alimenteze (și) plita de jos**, iar termocuplul PV pare să măsoare zona încălzită de ea. De clarificat cablajul real (ce SSR comandă OUT1 și OUT2/AL2, unde e termocuplul PV, dacă există comutator Top/Bottom/Both pe stație) înainte de orice alt test de Start.
- **Clarificare operator (2026-12-01):** plita de jos are regulatorul ei, **REX-C100**, cu rampă și maxim setate manual. Ea primește doar un **semnal de pornire de la PC410** când pornește profilul și apoi se încălzește independent. PC410 probabil taie și repune semnalul (off/on) dacă temperatura depășește profilul. **Comportamentul din W3 este corect și așteptat.** Plita de jos **nu intră** în controlul HMI. HMI-ul nu trimite `A2` și nu are comenzi pentru ea.

## v0.3b — Build intermediar în EasyBuilder Pro Weinview 6.10.02.421s

- Proiectul de lucru este `hmi/project/PC410_HMI_v0_3_continuare.emtp`. Compilarea completă a generat fișierul `.exob` cu același nume, cu 0 erori și 0 avertismente în dialogul de build. Compilarea separată a `PC410_MAIN` a afișat 0 erori și 88 avertismente W2.
- PRINCIPAL conține acum PV la LW0, selectorul 0–9 la LW32 și comenzile START, HOLD, STOP la LW30. START cere confirmarea operatorului. BIBLIOTECĂ și SISTEM folosesc antetul și navigarea comune.
- Citirea directă a stației pe Moxa COM2, adresa 01 și 9600 7E1, a confirmat PV 18 °C, programul 7, starea oprită și ieșirea 0%. Testul a transmis exclusiv cadre de citire.
- `pc_explorer/tests/Test-MacroStartStop.cjs` execută offline ramurile modificate ale macro-ului cu răspunsuri seriale sintetice. Toate cele șapte scenarii au trecut. Simularea offline a pornit și a afișat un avertisment pe ecran, astfel că navigarea și comenzile din simulator rămân de validat.
- Graficul, editorul profilurilor, biblioteca și diagnosticul complet sunt încă în lucru. Build-ul este intermediar. Transferul și testarea pe panou nu au fost efectuate.
