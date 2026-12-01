# PSoft Rework v2.3.1 (Scotle.exe): protocolul serial (reverse engineering STATIC)

> Analiză statică PSoft Rework 2.3.1. Comenzile reproduse ulterior pe echipament sunt marcate separat în [raportul de teste](../reports/test_results.md).
> Sursa este `Scotle.exe` (VB.NET, clasa `Project1.Pomiar`). Numerele `Lnnnnn` se referă la exportul IL produs cu `ildasm` în analiza locală.
> SHA-256 al executabilului analizat: `6C32D318AFF1D3F4D845E658125E644C1A670C4ED03312192973F57B33F77683`.
> Data analizei: 2026-12-01.

---

## Rezumat pentru operator (pe scurt)

- Programul original folosește **același tip de mesaje** ca HMI-ul nostru: o cerere de citire are 8 octeți, iar o scriere are forma `adresă + STX + nume + valoare + ETX + sumă de control`. Adresa **01** este fixată în program.
- **Start** = scrie `#3` cu valoarea `0001`. **Stop** = `#3` cu `0000`. **Hold** (pauză) = `#3` cu `0002`. După Stop, programul trimite și o comandă care **oprește încălzirea de jos**.
- **Încălzirea de jos (IR jos) NU are o comandă proprie.** Programul o pornește și o oprește „păcălind” alarma 2 a regulatorului: `A2 = 001` înseamnă pornit, `A2 = 500` înseamnă oprit. Pornirea și oprirea se repetă ciclic, cam la fiecare 0,77 s, iar așa se obține procentul ales (10…100 %).
- **Alegerea profilului** (0…9) se face cu `ch` urmat de o cifră. Trimiterea unui profil înseamnă: `ch`, apoi rampele r1…r8, temperaturile l1…l8, timpii t1…t8 și la final `Hb`.
- Programul original **nu verifică** dacă scrierile au reușit. Afișează doar „Transfer OK” când primește ACK. Singura verificare reală este butonul **Compare**, care citește înapoi profilul din regulator și îl compară cu cel din PC.
- **De ce nu răspundeau segmentele 1–3:** nu are legătură cu profilul ales. Înregistrările noastre arată că regulatorul **tace câteva secunde (≈ 3–6 s) după ce primește o cerere pe care nu o cunoaște** (de exemplu `r0` sau `r9`). În testul A04 am cerut `r0` chiar înainte de `r1`. În testul de la 19:16, fără cereri greșite înainte, `r1…t3` au răspuns normal la adresa 01.
- Atenție: când nu rulează niciun proces, programul original **oprește automat** regulatorul dacă îl găsește pornit (de exemplu pornit de la panou) și oprește și încălzirea de jos. PSoft și HMI-ul **nu trebuie să fie conectate în același timp**.
- Manualul IR6000 (vezi §8) descrie 10 programe (0–9), 8 perechi rampă + palier și tasta RUN/PROG. Testul W3 a observat o rampă de aproximativ 1 °C/s pentru valoarea `1.00`. Interpretarea timpului de palier și a marcajului `-0.01` trebuie confirmată pe fiecare variantă de firmware înainte de transfer.
- Vezi [procedurile de laborator](hardware_tests.md) pentru scrieri cu puterea ambelor încălzitoare izolată și operatorul prezent.

---

## 0. Transport și framing

| Element | Valoare | Dovadă |
|---|---|---|
| Port, baud, biți de date, stop | din `Scotle.ini` `[PortCom]` | `Form1_Load` L18087–L18127 |
| Paritate | **forțată EVEN** (`set_Parity(2)`), indiferent de ini | L18095, L26097 |
| ReadTimeout / WriteTimeout | 500 ms / 500 ms | L18132, L18137 |
| La deschiderea portului (meniu) | `ReadExisting()` (golește bufferul), nu trimite nimic | `OpenComPortToolStripMenuItem_Click` L26133–L26137 |
| `Scotle.ini` | Instalarea analizată avea și o configurație de 19200 baud. PC410 din test răspunde la 9600 baud. | configurații locale, capturi seriale |

### 0.1 Funcții helper (fiecare face un `SerialPort.Write` separat, fără pauză între ele)

| Metodă IL | Linie | Octeți scriși | Efect secundar |
|---|---|---|---|
| `adress()` | L29796 | `04 30 30 31 31` (EOT `0 0 1 1`, **adresa 01 hard-codată**) | `flaga_send = 3` |
| `stx_()` | L29841 | `02` | — |
| `ENQ_()` | L29867 | `05` | — |
| `chanel()` | L29893 | `63 68 <Asc(Hex(Nr_index))> 03 <BCC>` (fără antet) | `flaga_send = 4` |
| `endoftransmision()` | L29969 | `03` | **nu este apelată nicăieri** |

### 0.2 Cadrul de citire

```
TX: 04 30 30 31 31 C1 C2 05          (adress() + Write(buf,1,3) cu buf[1..3] = C1 C2 ENQ)
```
Exemplu: `Timer2_Tick` L19733–L19753 (PV).

### 0.3 Cadrul de scriere

```
TX: 04 30 30 31 31 02 C1 C2 <date ASCII> 03 BCC
BCC = XOR peste toți octeții de la C1 până la ETX inclusiv (STX și antetul NU intră)
```
Lungimea datelor depinde de comandă (vezi §3). În IL, BCC-ul se calculează ca XOR peste un buffer de lungime fixă, cu poziții nefolosite = 0x00. Zerourile nu schimbă rezultatul, deci regula de mai sus este exactă. Exemple: `chanel` L29938–L29949, `Timer3` HB L21341–L21373.

Verificare încrucișată: BCC-ul calculat pentru scrierea `r4 " 1.00"` (`…72 34 20 31 2E 30 30 03` → **7A**) este identic cu BCC-ul răspunsului real `02 72 34 20 31 2E 30 30 03 7A` din `2026-11-30_readmap_addr1.jsonl`. Regula și formatul de date coincid.

### 0.4 Recepția: `ComPort_DataReceived` → `Invoke(ComPort_Receiving)` (L23440, L23459)

1. `ReadByte()`. Dacă octetul este **`02` (STX)**, se mai citesc **exact 9 octeți**: `vname1 vname2 value1..value5 etx crc` (L23481–L23550). Cadru total = 10 octeți, identic cu ce vedem pe hardware.
2. `crc_compare = XOR(vname1 … etx)` (L23553–L23575). Cadrul este procesat **numai dacă** `crc == crc_compare` (L23653–L23659). Altfel este ignorat în tăcere, fără retry.
3. Dacă `value3 == '.'`, este înlocuit cu `','` (pentru locale cu virgulă) (L23589–L23598). `wartosc` = cele 5 caractere, `wart_dec = Val(wartosc)` (L23645–L23651).
4. Dispatch după `smbl = Chr(vname1)&Chr(vname2)` (L23663 …). **Răspunsurile sunt asociate după mnemonicul din răspuns, nu după ordinea cererilor.** De aceea programul își poate permite să nu aștepte răspunsul înainte de cererea următoare.
5. Dacă primul octet este **`06` (ACK)**: se afișează doar „Transfer OK” (L25758–L25767). Nu există altă logică.
6. Dacă primul octet este **`15` (NAK)**: urmează `switch (flaga_send)` (L25773–L25893), vezi §6.2.
7. Orice alt octet este ignorat. La `TimeoutException`, se apelează `ReadExisting()` și se afișează „Read Timeout” (L25915–L25932).

---

## 1. Polling: Timer1…Timer4

Intervale (InitializeComponent): **Timer1 = 1000 ms** (L3507), **Timer2 = 70 ms** (L11196), **Timer3 = 50 ms** (L11257), **Timer4 = implicit 100 ms** (doar `Enabled`, L11356). La pornire sunt activate Timer1 și Timer2 (L18223, L18228). Pe durata unui transfer de profil, Timer2 este oprit și Timer3 pornit (Button3/6/7/8/9, L35458–L35668). `change_timer()` revine la Timer2 când transferul se termină (L23421).

### 1.1 Timer1_Tick (L18897), 1 s: **nu trimite nimic pe serial**

- Evaluează rezultatul Compare (`flaga_compare`): `error_counter` 1…30 → `compare_messagenok()`, 0 → `compare_messageok()` (L18913–L18990).
- **Watchdog:** `worktime++` în fiecare secundă, cât timp Timer3 este oprit, portul e deschis, `counter7<5` și PV < CritTemp. Dacă ajunge la **10**, închide portul și afișează „Comunication error or machine not connect!” (L18993–L19090). `worktime` este pus pe 0 de orice răspuns `#3` cu valoarea 0, 1 sau 2 (L25645–L25664).
- Graficul, ceasul procesului și alarma sonoră (`time_alarm`).

### 1.2 Timer2_Tick (L19478), 70 ms: polling și comenzi

La fiecare tick se evaluează, în ordine:

1. `flaga_hot_update` → `hot_update()` și ieșire din tick (L19540–L19552).
2. **Repaus** (`!runing && port deschis && !flaga_stop && !flaga_start && !flaga_gostart && !flaga_hold`), L19555–L19670, contor `counter6`:
   - `counter6 == 10` → citește **`A2`**: `04 30 30 31 31 41 32 05` (L19602–L19627)
   - `counter6 == 20` → citește **`#3`**: `04 30 30 31 31 23 33 05`, apoi `counter6 = 0` (L19638–L19670)
   - Rezultă câte un `A2` și un `#3` la fiecare **1,4 s**.
3. **Proces în desfășurare** (`runing && !flaga_stop && !flaga_hold && !flaga_start && !flaga_gostart`), L19673–L20637, contor `counter3`, ciclu de **11 tick-uri = 770 ms**:

| `counter3` | Acțiune | TX (hex) | Linie |
|---|---|---|---|
| 2 | citește `PV` | `04 30 30 31 31 50 56 05` | L19727 |
| 4 | citește `P2` | `04 30 30 31 31 50 32 05` | L19760 |
| 6 | citește `OP` („Power Top”) | `04 30 30 31 31 4F 50 05` | L19793 |
| 8 | alternativ (`counter11`): `SE` / `SP` | `04 30 30 31 31 53 45 05` / `… 53 50 05` | L19826–L19911 |
| 10 | citește `#3` | `04 30 30 31 31 23 33 05` | L19916 |
| 11 | slot PWM încălzire jos (§5.4), apoi `counter3 = 0` | — | L19949–L20637 |

   Rezultă PV, P2, OP și #3 la 0,77 s, iar SE și SP la 1,54 s fiecare.
4. Indiferent de stare, în același tick (L20640–L20787): `al2_stop` → oprire jos (§5.3), `flaga_hold` → `holds()`, `flaga_stop` → `stops()`, `flaga_gostart` → `starts()`, `flaga_start` → secvența de start (§5.1).
5. Alarma sonoră locală (`SoundAlarm`, `alert.wav`), fără serial (L20791–L20861).

**Programul nu așteaptă răspunsul.** Fiecare cerere este trimisă la momentul ei din ciclu. Răspunsurile sunt procesate asincron (§0.4).

### 1.3 Parsarea răspunsurilor de polling (în `ComPort_Receiving`)

| Mnemonic | Prelucrare | Linie |
|---|---|---|
| `PV` | `pomiar_t = Round(wart_dec)`. Dacă `pomiar_t ≥ CritTemp` (NUD26), pune `flaga_stop = true` (deci **Stop automat**) + mesaj. Dacă `Auto_mode` e oprit, comută automat puterea de jos (CB2) la praguri: Bottom40% (NUD27) → 40 %, NUD29 → 60 %, NUD30 → 80 %, NUD31 → 100 %, doar dacă bifa respectivă e activă | L25117–L25370 |
| `P2` | `pomiar_t2 = Round(wart_dec)` (a doua curbă din grafic) | L25374–L25393 |
| `OP` | `power = wartosc` (text brut). Eticheta afișează **„Power Top: ” + wartosc + „%”**, bara PB2 primește `Round(Val(wartosc))`. Deci **OP = puterea de ieșire a regulatorului (încălzirea de sus), în %** | L25397–L25439 |
| `SE` | dacă rulează: `segment1 = Val(value4 & value5)`, adică numărul segmentului curent, folosit doar la grafic | L25443–L25498 |
| `SP` | `set_point = Round(wart_dec)` (setpoint curent, la grafic) | L25502–L25521 |
| `#3` | `ifruning = Val(value4)`, adică cifra de dinaintea `.`, ex. `"   0."` → 0. **0** = oprit, **1** = rulează, **2** = hold (Button10 colorat) | L25525–L25683 |
| `A2` | `alarm2 = Round(wart_dec)` | L25687–L25723 |
| `ch` | dacă `wart_dec == Nr_index`, atunci `try_do_change = true` (confirmă profilul la start) | L25727–L25751 |
| `r1…r8` | Compare: dacă diferă de NUD → `error_counter++`. Altfel scrie valoarea în NUD (`ToDecimal(wartosc)`, cu virgulă) | L23666–L24128 |
| `l1…l8`, `t1…t8`, `Hb` | idem, cu `wart_dec` (float) | L24131–L25113 |

Reacții la `#3` și `A2` care **trimit comenzi automat**:

- `#3 == 0` cât `runing` e true și modul nu este „Bottom”: `counter7++`. La **5** citiri consecutive apare mesajul „Profile complette… stop bottom heater”, apoi `stops()` (L25545–L25618).
- `#3 == 1` cât `runing` e false: **`stops()`**, adică PSoft oprește regulatorul pornit din afara lui (L25667–L25680).
- `A2 < 500` cât `runing` e false: **`stops()`**, ceea ce forțează oprirea încălzirii de jos (L25707–L25720).

### 1.4 Timer3_Tick (L20888), 50 ms: transferuri de profil (§2, §4)
### 1.5 Timer4_Tick (L22455): regulator software local (`Auto_mode`, `Regulator()`, `Objects()`). **Nu trimite nimic pe serial.**

---

## 2. Selecția programului/profilului și descărcarea profilelor

### 2.1 `ch`: selectarea programului (0…9)

`Nr_index = CB1.SelectedIndex` (`CB1_SelectedIndexChanged` L26472–L26485). Tastele F1…F10 aleg indexul 0…9 (`Form1_KeyDown` L36116–L36251).

Scriere completă (antetul trimis de apelant cu `adress()` + `stx_()`, restul de `chanel()`):

| Profil | TX (hex) |
|---|---|
| 0 | `04 30 30 31 31 02 63 68 30 03 38` |
| 1 | `04 30 30 31 31 02 63 68 31 03 39` |
| 2 | `04 30 30 31 31 02 63 68 32 03 3A` |
| 3 | `04 30 30 31 31 02 63 68 33 03 3B` |
| 4 | `04 30 30 31 31 02 63 68 34 03 3C` |
| 5 | `04 30 30 31 31 02 63 68 35 03 3D` |
| 6 | `04 30 30 31 31 02 63 68 36 03 3E` |
| 7 | `04 30 30 31 31 02 63 68 37 03 3F` |
| 8 | `04 30 30 31 31 02 63 68 38 03 30` |
| 9 | `04 30 30 31 31 02 63 68 39 03 31` |

Câmpul de date are **un singur caracter**: `Asc(Hex(n))`, adică `'0'…'9'`. Răspuns așteptat: ACK `06` (afișat „Transfer OK”). Citirea `ch`: `04 30 30 31 31 63 68 05`. Răspunsul presupus are forma `02 63 68 …n. 03 BCC`, iar programul compară `Val(...)` cu `Nr_index`.

**Interpretare (inferență):** `ch` pare să fie registrul „program activ” al PC410. După `ch n`, citirile și scrierile `r/l/t/Hb` se referă la programul n. Hot Update (§4.3) **nu** trimite `ch`, deci scrie în programul activ în acel moment.

### 2.2 Download single (Button6 / PgDn) și Compare (Button3)

`Button6_Click` L35452: `fla_single = true`, `counter = 0`, Timer2 oprit, Timer3 pornit. `Button3_Click` L35629 face la fel, plus `compare = true`.

Secvența în Timer3 (un cadru la fiecare 50 ms, **fără așteptarea răspunsului**):

| Tick | TX | Linie |
|---|---|---|
| 1 | `ch n` (scriere, tabelul de mai sus) | L22340–L22359 |
| 2…9 | citește `r1`…`r8`: `04 30 30 31 31 72 3k 05` | L22272–L22336 |
| 10…17 | citește `l1`…`l8`: `04 30 30 31 31 6C 3k 05` | L22212–L22268 |
| 18…25 | citește `t1`…`t8`: `04 30 30 31 31 74 3k 05` | L22144–L22200 |
| 26 | citește `Hb`: `04 30 30 31 31 48 62 05`. **În același tick**, fără să aștepte răspunsul: `compare` → `flaga_compare = true`, altfel → `writetoini()` (salvează în `Profile.ini`) | L22091–L22138 |
| 27 | toate flag-urile false → `change_timer()` (revine la Timer2) | L21249–L21255 |

### 2.3 Download all (Button8)

`Button8_Click` L35536: `flall = true`, `counter2 = 0`. Pentru `counter2 = 0…9` (L22362–L22428): `CB1.SelectedIndex = counter2` (care încarcă ini-ul profilului în NUD-uri), `ch counter2`, apoi secvența r/l/t/Hb de la §2.2 (+ `writetoini()`). Total **10 × 26 cadre ≈ 13 s**.

### 2.4 De ce nu au răspuns r/l/t 1..3 în testul A04

Analiza IL arată că PSoft citește `r1…r8` exact la fel ca noi (`"r" & counter` + ENQ, L22305–L22318), fără alt cod pentru segmentele 1–3. Prin urmare, cauza nu este în cadru. Comparând capturile noastre:

| Captură | Ce s-a cerut imediat înainte | r/l/t 1..3 |
|---|---|---|
| `2026-11-30_verify_after_psoft.jsonl` (19:16, adresa **01**) | nimic invalid | **toate OK** (`r1=" 1.00"`, `l1=" 130."`, `t1=" 130."` …) |
| `2026-11-30_readout_params.jsonl` (19:04, adresa 02) | `hb`, `XP`, `TI`, `TD`, `HO`, `HA`, `PT`, `PN`, `SG`, `TM` (necunoscute) | `r1`, `r2` tăcute, `r3` OK după ≈ 3 s |
| `2026-11-30_readmap_addr1.jsonl` (A04, 21:56) | `r0` (invalid) → r1–r3 tăcute; `r9` + `l0` → l1–l3 tăcute; `t9` + `t0` → t1–t3 tăcute; după `t9`: `SP`, `SL`, `OP` (valide!) tăcute, `SW` OK abia la a doua încercare | tăcute |

**Concluzie (inferență din capturi, de confirmat):** după o cerere cu mnemonic/index necunoscut, PC410 nu răspunde (corect), dar **rămâne mut ≈ 3–6 s și ignoră și cererile valide** din acest interval. În A04, indicii 1–3 au căzut fix în fereastra de după `r0`/`l0`/`t0`, iar 4–8 au venit după ce fereastra s-a închis. PSoft nu trimite niciodată mnemonice invalide, așa că nu se lovește de asta.

**Recomandare pentru HMI:** nu trimiteți niciodată mnemonice sau indici care nu există (folosiți doar 1…8). Dacă o cerere rămâne fără răspuns, așteptați ≥ 6 s înainte de a trage concluzii. Test read-only util: `r1` imediat după `PV`, fără nicio cerere invalidă înainte.

---

## 3. Scrierea parametrilor

Mapare NUD ↔ parametru (din `pobierz_ini` L26549–L26890): `r1..r8` = NUD3,6,9,…,24; `l1..l8` = NUD2,5,…,23; `d1..d8` (în ini), adică **`t1..t8` pe fir**, = NUD1,4,…,22; `hb` = NUD25.

Valoarea vine din `Conversion.Str(NumericUpDown.Value)`, care este **independent de cultură**. Rezultatul are **punct zecimal**, **spațiu în față** pentru valorile pozitive, `-` pentru cele negative și păstrează zerourile finale ale Decimal-ului. NUD-urile pentru r au `DecimalPlaces = 2`, iar ini-ul are formatul `1,00`, așa că valorile r arată ca `" 1.00"` sau `"-0.01"`. Comportamentul `Str()` a fost verificat în PowerShell pe Microsoft.VisualBasic: `Str(1,00m) = " 1.00"`, `Str(-0,01m) = "-0.01"`, `Str(85) = " 85"`.

### 3.1 `r1…r8` (rampă), Timer3 L21788–L21995 (identic cu `hot_update` L30700–L30893)

```
buffer[10] = 'r' k 00 00 00 00 00 03
buffer[2..] = Str(valoare) ÎNTREG (inclusiv spațiul din față)    // max 5 caractere
BCC = XOR(buffer[0..7])
Write: 04 30 30 31 31 | 02 | 'r' k | Str(valoare) | 03 BCC
```
- Datele au **5 caractere**: `" 1.00"`, `" 0.46"`, `"-0.01"`, `" 3.00"`, adică exact formatul cu care PC410 răspunde la citire.
- Separatorul zecimal pe fir este **punctul** (`2E`). Virgula există doar în `Profile.ini` și în UI.
- Limitare: o valoare mai lungă de 5 caractere ar suprascrie ETX în buffer (bug). Nu apare la r ∈ [-9.99, 99.99].

### 3.2 `l1…l8` (temperatură), `t1…t8` (timp), `Hb`: Timer3 L21605–L21784 / L21422–L21601 / L21259–L21417 (și `hot_update` L30897–L31297)

```
buffer[8] = C1 C2 00 00 00 03
buffer[2..Len] = caracterele 2..Len din Str(valoare)   // PRIMUL caracter (spațiul) este OMIS
BCC = XOR(buffer[0..5])
Write: 04 30 30 31 31 | 02 | C1 C2 | cifre (1…3) | 03 BCC
```
- C1 C2 = `'l' k`, `'t' k` sau **`'H' 'b'`** (`b` mic, 0x62).
- Datele sunt **doar cifrele**, fără spațiu și fără punct: `85`, `190`, `0`. Lungime variabilă, 1…3 caractere.
- Limitări: valorile ≥ 1000 ar suprascrie ETX (bug). Un `-` ar fi pierdut, fiind primul caracter. Nu contează pentru temperaturi și timpi pozitivi.

### 3.3 Exemplu complet: profilul `[0]` din `Profile.ini`, adresa 01

| Parametru | TX (hex) |
|---|---|
| `r1 = 0,46` | `04 30 30 31 31 02 72 31 20 30 2E 34 36 03 7C` |
| `r2 = 1,00` | `04 30 30 31 31 02 72 32 20 31 2E 30 30 03 7C` |
| `r3 = 1,00` | `04 30 30 31 31 02 72 33 20 31 2E 30 30 03 7D` |
| `r4 = 1,00` | `04 30 30 31 31 02 72 34 20 31 2E 30 30 03 7A` |
| `r5 = -0,01` | `04 30 30 31 31 02 72 35 2D 30 2E 30 31 03 76` |
| `r6 = -0,01` | `04 30 30 31 31 02 72 36 2D 30 2E 30 31 03 75` |
| `r7 = -0,01` | `04 30 30 31 31 02 72 37 2D 30 2E 30 31 03 74` |
| `r8 = -0,01` | `04 30 30 31 31 02 72 38 2D 30 2E 30 31 03 7B` |
| `l1 = 85` | `04 30 30 31 31 02 6C 31 38 35 03 53` |
| `l2 = 140` | `04 30 30 31 31 02 6C 32 31 34 30 03 68` |
| `l3 = 170` | `04 30 30 31 31 02 6C 33 31 37 30 03 6A` |
| `l4 = 190` | `04 30 30 31 31 02 6C 34 31 39 30 03 63` |
| `l5 = 200` | `04 30 30 31 31 02 6C 35 32 30 30 03 68` |
| `l6 = 0` | `04 30 30 31 31 02 6C 36 30 03 69` |
| `l7 = 0` | `04 30 30 31 31 02 6C 37 30 03 68` |
| `l8 = 0` | `04 30 30 31 31 02 6C 38 30 03 67` |
| `t1 = 85` (ini `d1`) | `04 30 30 31 31 02 74 31 38 35 03 4B` |
| `t2 = 45` | `04 30 30 31 31 02 74 32 34 35 03 44` |
| `t3 = 40` | `04 30 30 31 31 02 74 33 34 30 03 40` |
| `t4 = 20` | `04 30 30 31 31 02 74 34 32 30 03 41` |
| `t5 = 50` | `04 30 30 31 31 02 74 35 35 30 03 47` |
| `t6 = 0` | `04 30 30 31 31 02 74 36 30 03 71` |
| `t7 = 0` | `04 30 30 31 31 02 74 37 30 03 70` |
| `t8 = 0` | `04 30 30 31 31 02 74 38 30 03 7F` |
| `Hb = 25` | `04 30 30 31 31 02 48 62 32 35 03 2E` |

`-0.01` la r = marcaj de sfârșit de program sau pas (inferență; profilele din ini îl folosesc pentru segmentele nefolosite).

### 3.4 Răspuns așteptat, retry, write-verify

- Răspuns așteptat: **ACK `06`** sau **NAK `15`** (un singur octet). Mai multe nu se pot spune din IL. PSoft doar afișează „Transfer OK” la ACK.
- **Retry:** codul de NAK (L25782–L25815) ar decrementa `counter` (deci ar retrimite același parametru la tick-ul următor) pentru `flaga_send ∈ {1, 2}`. Însă `adress()` suprascrie `flaga_send = 3` la **fiecare** cadru (L29796–L29803), după ce Timer3 a pus 1 sau 2 (L22278 → L22305, L21794 → L21947). Ramura care se execută efectiv este **`flaga_send = 3` → retrimite doar antetul `04 30 30 31 31`** (L25835). **În practică nu există retry funcțional pentru parametri.**
- **Nu există read-back automat** după scriere. Verificarea se face numai manual, prin Compare (§4.4). Un parametru **care nu răspunde** la Compare **nu** este numărat ca eroare.
- Timing: un cadru la 50 ms, cu RTT măsurat de 60–73 ms. PSoft trimite cererea următoare înainte de ACK-ul precedentei.

---

## 4. Send single / all, Hot Update, Compare

### 4.1 Send single (Button7 / PgUp), `Button7_Click` L35494 → `flaga_single = true`

Timer3 (câte 50 ms):
1. `ch n` (n = profilul selectat în CB1) (L22069–L22088)
2. `r1…r8` (8 cadre, §3.1)
3. `l1…l8` (8 cadre)
4. `t1…t8` (8 cadre)
5. `Hb` (1 cadru), apoi `change_timer()`

Total 26 de cadre în ≈ 1,3 s, fără așteptarea ACK-urilor. Valorile vin din NUD-urile curente, recitite la fiecare tick (L20961–L21183).

### 4.2 Send all (Button9), `Button9_Click` L35587 → `flagall = true`

Pentru `counter2 = 0…9` (L21999–L22065): `CB1.SelectedIndex = counter2` (`pobierz_ini()` încarcă profilul din ini în NUD-uri), `ch counter2`, apoi secvența r/l/t/Hb. **Particularitate:** `Hb`-ul unui profil și `ch`-ul următorului pleacă **în același tick, unul după altul, fără pauză**. Total ≈ 13 s.

### 4.3 Hot Update (Button2), L30309

- Dacă procesul rulează: `flaga_hot_update = true`. Altfel: `flaga_hot_update = true` + `writetoini()`. În ambele cazuri, la următorul tick Timer2 apelează `hot_update()` (L19540).
- `hot_update()` (L30339) scrie **un singur parametru**: cel ultim modificat. `sel` este setat de `NumericUpDownN_ValueChanged` la N (ex. L31420). Maparea: sel 3,6,…,24 → `r1..r8`; 2,5,…,23 → `l1..l8`; 1,4,…,22 → `t1..t8`; 25 → `Hb`. Formatul este identic cu §3.1 / §3.2.
- **Nu trimite `ch`**, deci scrie în programul activ din regulator. Nu există confirmare și nici read-back.

### 4.4 Compare (Button3), L35629

1. Execută secvența de download (§2.2) cu `compare = true`.
2. Fiecare răspuns r/l/t/Hb este comparat cu NUD-ul. La diferență: `error_counter++` și numele parametrului este adăugat la `name_error`.
3. După `Hb`, `flaga_compare = true`. Timer1 (≤ 1 s) afișează fie `compare_messagenok()` (L23256), cu „N parameters is different… YES = Update parameters in controller” → **Yes** = `Button7_Click` (Send single) + oferă Start, fie `compare_messageok()` (L23175), cu „All parameters is correct. Do you want start” → **Yes** = `Button4_Click` (Start).
4. **Puncte slabe:** un parametru care nu răspunde trece drept „corect”. Decizia se ia la maximum 1 s după cererea `Hb`, posibil înainte să fi sosit toate răspunsurile.

*Notă:* Compare este **Button3**, nu Button4. Button4 este Start, iar Compare doar îl poate apela la final.

---

## 5. Start, Hold, Stop, alarmă, încălzirea de jos

CB3 (modul încălzitorului, L9898–L9939 și `language.ini`): **0 = Together** (sus + jos), **1 = Top**, **2 = Bottom**. CB2 = puterea de jos 10 %…100 % (index 0…9).

### 5.1 Start (Button4), `Button4_Click` L29995

`Button4_Click` doar golește graficele și pune `flaga_start = true`. Secvența rulează în Timer2 (L20701–L20787), cu `counter9` incrementat la fiecare 70 ms:

| Pas | TX | Condiție / răspuns |
|---|---|---|
| `counter9 = 1` | `ch n`: `04 30 30 31 31 02 63 68 3n 03 BCC` | se așteaptă ACK (doar afișat) |
| `counter9 = 2` | citește `ch`: `04 30 30 31 31 63 68 05` | răspunsul cu valoarea n pune `try_do_change = true` (L25740–L25751) |
| `counter9 = 3` | dacă `try_do_change`: `flaga_start = false`, `flaga_gostart = true` | dacă nu, **nu se mai încearcă**. `counter9` continuă să crească (la 256, `conv.ovf.u1` aruncă excepție → `Error_sub`). Fereastra pentru răspunsul `ch` este de doar ~70 ms |
| tick următor | `starts()` (L30065), apoi `runing = true` | `starts()` trimite `#3` **doar dacă** CB3 = Together sau Top |

**Cadrul Start (`starts()` L30093–L30138):**
```
04 30 30 31 31 02 23 33 30 30 30 31 03 12        "#3" "0001"
```
Răspuns așteptat ACK `06`. La NAK cu `flaga_send = 5` ar apărea „Probably the machine was started!” + Stop. Ramura este însă moartă: `adress()` pune `flaga_send = 3` (vezi §3.4). În modul **Bottom** nu se trimite `#3`, procesul este doar PWM-ul pe A2.

### 5.2 Hold (Button10 / tasta H), `Button10_Click` L31372

- Prima apăsare: `flaga_hold = true`, `hold = true`. Timer2 trimite `holds()` (L30249):
```
04 30 30 31 31 02 23 33 30 30 30 32 03 11        "#3" "0002"
```
- A doua apăsare: `flaga_start = true`, `hold = false`. **Reluarea parcurge toată secvența de start** (§5.1): `ch n`, citire `ch`, `#3 0001`.
- Hold **nu** oprește PWM-ul încălzirii de jos. Polling-ul de proces continuă.
- `#3 == 2` la citire este afișat ca stare de hold (L25622–L25639).

### 5.3 Stop (Button5 / Space / Esc-Exit / CritTemp / sfârșit de profil)

`Button5_Click` L31306: `pobierz_ini()`, resetări UI, `flaga_stop = true`. Același flag este setat de Exit (L26443), de PV ≥ CritTemp (L25154) și de NAK-urile §6.2. Sfârșitul de profil (`#3 == 0` de 5 ori) apelează direct `stops()`.

`stops()` (L30148), la tick-ul Timer2 următor:
```
04 30 30 31 31 02 23 33 30 30 30 30 03 13        "#3" "0000"
```
Apoi `runing = false`, `al2_stop = true`, iar etichetele „Power Top/Bottom” trec pe 0 %. **La tick-ul următor (+70 ms)**, ramura `al2_stop` (L20640–L20657) trimite oprirea încălzirii de jos, cu antet **dublat** (vezi §5.4):
```
04 30 30 31 31 02 04 30 30 31 31 02 41 32 35 30 30 03 45      "A2" "500"
```

### 5.4 Încălzirea de jos: `Alarm_start()` / `Alarm_stop()` (L29684 / L29740)

Nu există o comandă dedicată pentru încălzirea de jos. **Releul alarmei 2 a PC410 comandă încălzitorul de jos**, iar PSoft îl comută modificând pragul `A2`:

| Funcție | Date | Cadru simplu (recomandat) | Ce trimite PSoft efectiv |
|---|---|---|---|
| `Alarm_start` (jos PORNIT) | `A2` `001` | `04 30 30 31 31 02 41 32 30 30 31 03 41` | `04 30 30 31 31 02` **`04 30 30 31 31 02`** `41 32 30 30 31 03 41` |
| `Alarm_stop` (jos OPRIT) | `A2` `500` | `04 30 30 31 31 02 41 32 35 30 30 03 45` | `04 30 30 31 31 02` **`04 30 30 31 31 02`** `41 32 35 30 30 03 45` |

- Câmpul de date are **3 caractere** (`001` / `500`), spre deosebire de cele 4 de la `#3`.
- **Antet dublat:** apelanții (Timer2 L20023–L20030 etc., L20646–L20653) execută `adress()` + `stx_()`, iar `Alarm_start`/`Alarm_stop` repetă intern `adress()` + `stx_()` (L29708–L29715). Probabil PC410 se resincronizează la al doilea EOT, pentru că PSoft funcționează. Pentru HMI se recomandă cadrul **simplu**. Ambele variante sunt neverificate.
- Interpretare (inferență): A2 este o alarmă de tip „PV peste prag”. Cu prag 1 °C, releul este activ (jos pornit). Cu prag 500 °C, releul este inactiv (jos oprit).

**PWM** (slotul `counter3 = 11`, la 770 ms; activ doar pentru CB3 = Together sau Bottom, L19949–L20637). `counter4` numără 1…11, apoi revine la 0, deci perioada este de **11 sloturi = 8,47 s**:

| CB2 | Putere afișată | `Alarm_start` la | `Alarm_stop` la | Durată „pornit” |
|---|---|---|---|---|
| 0 | 10 % | counter4 = 1 | counter4 = 2 | 1/11 din perioadă |
| 1 | 20 % | 1 | 3 | 2/11 |
| 2 | 30 % | 1 | 4 | 3/11 |
| 3 | 40 % | 1 | 5 | 4/11 |
| 4 | 50 % | 1 | 6 | 5/11 |
| 5 | 60 % | 1 | 7 | 6/11 |
| 6 | 70 % | 1 | 8 | 7/11 |
| 7 | 80 % | 1 | 9 | 8/11 |
| 8 | 90 % | 1 | 10 | 9/11 |
| 9 | 100 % | **la fiecare slot** (770 ms), fără stop | — | 100 % |

Între comenzi releul își păstrează starea, pentru că A2 rămâne setat. **Risc de siguranță:** dacă PC-ul se blochează după un `A2 = 001`, încălzirea de jos rămâne pornită până la următorul `A2 = 500` (sau până la acțiunea watchdog-ului din §1.1, care doar închide portul și nu trimite nimic).

### 5.5 Supraveghere automată în repaus

În repaus, A2 și #3 sunt citite la 1,4 s. Dacă `#3 == 1` sau `A2 < 500`, PSoft trimite **Stop** (`#3 0000` + `A2 500`), vezi §1.3.

---

## 6. Inventarul complet al cadrelor pe care PSoft le poate trimite (adresa 01)

### 6.1 Citiri: `04 30 30 31 31 C1 C2 05`

| Mnemonic | TX | Folosit în |
|---|---|---|
| `PV` | `04 30 30 31 31 50 56 05` | Timer2, proces |
| `P2` | `04 30 30 31 31 50 32 05` | Timer2, proces |
| `OP` | `04 30 30 31 31 4F 50 05` | Timer2, proces („Power Top”) |
| `SE` | `04 30 30 31 31 53 45 05` | Timer2, proces |
| `SP` | `04 30 30 31 31 53 50 05` | Timer2, proces |
| `#3` | `04 30 30 31 31 23 33 05` | Timer2, proces și repaus |
| `A2` | `04 30 30 31 31 41 32 05` | Timer2, repaus |
| `ch` | `04 30 30 31 31 63 68 05` | Timer2, start |
| `r1…r8` | `04 30 30 31 31 72 31 05` … `72 38 05` | Timer3, download/compare |
| `l1…l8` | `04 30 30 31 31 6C 31 05` … `6C 38 05` | Timer3 |
| `t1…t8` | `04 30 30 31 31 74 31 05` … `74 38 05` | Timer3 |
| `Hb` | `04 30 30 31 31 48 62 05` | Timer3 |

### 6.2 Scrieri: `04 30 30 31 31 02 … 03 BCC`

| Comandă | Date | TX | Metodă / linie |
|---|---|---|---|
| Start | `#3` `0001` | `04 30 30 31 31 02 23 33 30 30 30 31 03 12` | `starts` L30065 |
| Stop | `#3` `0000` | `04 30 30 31 31 02 23 33 30 30 30 30 03 13` | `stops` L30148 |
| Hold | `#3` `0002` | `04 30 30 31 31 02 23 33 30 30 30 32 03 11` | `holds` L30249 |
| Jos PORNIT | `A2` `001` | `04 30 30 31 31 02 [04 30 30 31 31 02] 41 32 30 30 31 03 41` | `Alarm_start` L29684 |
| Jos OPRIT | `A2` `500` | `04 30 30 31 31 02 [04 30 30 31 31 02] 41 32 35 30 30 03 45` | `Alarm_stop` L29740 |
| Program | `ch` `n` | `04 30 30 31 31 02 63 68 3n 03 BCC` (tabel §2.1) | `chanel` L29893 |
| Rampă | `r1..r8` + 5 caractere | ex. `04 30 30 31 31 02 72 31 20 30 2E 34 36 03 7C` | Timer3 L21788, `hot_update` |
| Temperatură | `l1..l8` + 1–3 cifre | ex. `04 30 30 31 31 02 6C 31 38 35 03 53` | Timer3 L21605, `hot_update` |
| Timp | `t1..t8` + 1–3 cifre | ex. `04 30 30 31 31 02 74 31 38 35 03 4B` | Timer3 L21422, `hot_update` |
| HB | `Hb` + 1–3 cifre | ex. `04 30 30 31 31 02 48 62 32 35 03 2E` | Timer3 L21259, `hot_update` |

`[…]` = antetul dublat pe care îl trimite PSoft (§5.4).

### 6.3 Fragmente trimise la NAK (efecte secundare, L25773–L25893)

| `flaga_send` efectiv la NAK | Ce se trimite |
|---|---|
| 3 (după orice cadru care începe cu `adress()`) | doar `04 30 30 31 31` (antet izolat) |
| 4 (după `chanel()`, adică `ch n`) | `63 68 3n 03 BCC` **fără antet și fără STX** |
| 1, 2, 5, 6 (nominal: download, scriere r, start, stop) | ramuri practic moarte, pentru că `adress()` suprascrie cu 3 |
| 7…11 | nimic |

Nu există alte apeluri `SerialPort.Write` în program. Toate locurile cu `SerialPort.Write`, apeluri de helper, `Open`, `Close` sau `ReadExisting` au fost inventariate automat în IL: Timer2, Timer3, `hot_update`, helper-ele, `ComPort_Receiving` (NAK). Timer1, Timer4, `Regulator()` și meniurile doar deschid sau închid portul.

---

## 7. Recomandări pentru implementarea pe HMI (din analiza statică, încă neverificate)

1. Folosiți **exact** cadrele din §6 (adresa 01, BCC = XOR de la C1 până la ETX inclusiv). Pentru `A2`, trimiteți cadrul **simplu**.
2. Spre deosebire de PSoft: **o singură cerere în aer**. Așteptați ACK/NAK sau datele (timeout ≈ 300 ms), apoi trimiteți următorul cadru. Faceți retry limitat la NAK sau la lipsa răspunsului, ținând cont de fereastra de tăcere de ≈ 6 s din §2.4.
3. Format: `r` = 5 caractere `[ -]d.dd`; `l`/`t`/`Hb` = numai cifre, fără spațiu și fără punct. Separatorul zecimal pe fir este **punctul**.
4. După upload, faceți **read-back** pentru r/l/t 1…8 + `Hb` și considerați orice lipsă de răspuns drept eroare (PSoft nu face asta).
5. La Stop trimiteți **ambele** cadre: `#3 0000`, apoi `A2 500`. Încălzirea de jos trebuie să aibă o oprire sigură și un watchdog propriu în HMI.
6. Ordinea pentru prima validare cu rezistențele izolate (propunere): `ch n` → read-back `ch` → `Hb` → un `l` → un `t` → un `r` → `#3 0002/0000` → `A2 500` → `A2 001`/`500` → `#3 0001` → Stop.

---

## 8. Verificare încrucișată cu manualul IR6000

Sursa este [manualul TOUCHBGA IR6000](https://touchbga.pl/files/IR6000_Manual_1250W.pdf), 17 pagini. Paginile citate sunt pagini PDF. Documentul servește drept referință pentru PC410. Stația testată este Scotle IR‑PRO‑SC, cu plita de jos descrisă în [raportul W3](../reports/test_results.md).

### 8.1 Comunicație

- p. 3, pct. 4: „built-in PC RS232 serial port and proprietary Software”. p. 8: conectorul RS232 de pe capul de sus. p. 16, pct. 12: „can be managed by dedicated software using RS232 cable” (captură de ecran cu un alt software, „Auto BGA Maintain Station v2.0”).
- p. 10, indicatorul **COM**: „flashes when the controller is in active communication with a host computer”. Este util ca semn vizual la testele cu HMI.
- **Manualul nu descrie deloc protocolul:** nu dă baud, adresă, cadre sau mnemonice seriale. Tot ce e în §0–§7 rămâne bazat pe IL și pe capturi.

### 8.2 Programe 0–9 și segmente

- p. 3, pct. 3: „8 rising temperature segments and 8 constant temperature segments … save 10 groups of temperature curves”.
- p. 9: „10*16 segments (0 9 10 Sets of Curves)”, ordinea „Ramp 1, Dwell 1, Ramp 2, Dwell 2 …”. Tasta **PTN** alege programul „0~9”, iar afișajul PTN arată numărul programului.
- Concordă cu PSoft: `ch` + o cifră 0…9 (§2.1) și indicii 1…8 pentru `r`/`l`/`t` (§3). Concordă și cu ce am observat: indicii 0 și 9 nu există, ceea ce întărește explicația din §2.4.
- p. 11 (lista de parametri) mai arată `Lc` (Program Loop Counter, 1–200/cont) și `PL1`, `PL2`… (limită de putere pe segment, 0–100 %). **PSoft nu le folosește.** Mnemonicele lor seriale nu sunt cunoscute și **nu trebuie încercate** (vezi fereastra de tăcere din §2.4).

### 8.3 Parametrii r / L / d, unități și „End”

| Sursă | r (rampă) | L (țintă) | d (palier) |
|---|---|---|---|
| p. 10 (text generic PC410) | „units per minute (0.01~99.99)”. „If R1 = END, the program will be ended” | „target setpoint in display units” | „duration in minutes (0~9999)”. 0 = sărit |
| p. 11 (tabel) | „End; StEP; 0.01~99.99 units/(min, sec)” | SPL~SPH | 0~9999 min |
| p. 16 (tabel IR6000) | „1” (exemplu) | „0~230, End” | „0~9999**sec**” |
| p. 17 (exemple de profile) | coloana „slope/S”: 0.40…1 | 85…220 °C | coloana „time S”: 40…92 |
| PSoft (IL) | `DecimalPlaces = 2` | întreg | întreg |

- **Unitatea de timp este configurabilă în PC410** (p. 11: „units/(min, sec)”). Stația folosește **secunde**. Dovezi:
  1. p. 16–17 folosesc secunde.
  2. Exemplele de pe p. 17 (Lead: r1 0.45, L1 85, d1 85, r2 1, L2 150, d2 40, r3 1, L3 185, d3 40) sunt aproape identice cu `Profile.ini` [0]/[1] (r1 0,46/0,45, l1 85, d1 85, d2 45/40 …).
  3. **PSoft însuși calculează în secunde:** în `pobierz_ini` (L27100–L27240), previzualizarea profilului are durata rampei = (L − start)/r, la care se adaugă d. Aceasta este desenată pe aceeași axă cu `czas_cyklu`, care crește cu 1 la fiecare tick de Timer1 = 1 s (L19142–L19147, L19197–L19206).

  Concluzie (inferență): pe această stație **r este în °C/s, iar t/d în s**. Textul „per minute” de pe p. 10 este cel generic al regulatorului. **De confirmat** pe afișajul PC410 sau cronometrând un segment cu rezistențele izolate.
- **End / StEP:** p. 10–11 spun că r poate lua valorile `End` sau `StEP`. Pe fir, PSoft și regulatorul folosesc `-0.01` (`Profile.ini` și citirile r5, r7, r8 = `"-0.01"`). Cel mai probabil `-0.01` este „End”. Există și varianta ca `-0.01` să fie „StEP”, cu „End” codat altfel. Este de verificat pe afișaj citind un segment setat la End de la panou. PSoft nu are nicio reprezentare separată pentru StEP.
- **d = 0 sare palierul** (p. 10), ceea ce explică `d6..d8 = 0` din `Profile.ini`.
- p. 16 arată „L1 … 0~230, End”, adică și ținta poate avea un marcaj End. PSoft nu îl folosește.

### 8.4 Hb (holdback / temperatură maximă)

- **Manualul (p. 15–16, pct. 10):** „Hb means the max heating temperature of the upper heating. We set the max temperature at 230°C … needn't to be changed”. Tabelul de pe p. 16 dă „Hb 230”.
- **PSoft (L18762, tooltip pe NUD25):** „Parameter -Holdback- delaying profile when real temperature be higher by X degrees”, cu eticheta „HB” (`language.ini` `holdback=HB`).
- **Regulatorul real** răspunde `Hb = "  25."` (`2026-11-30_backup_active_profile.json`), iar `Profile.ini` are `hb=25` la toate profilele.
- **Contradicție.** Valoarea 25 se potrivește cu interpretarea PSoft (bandă de holdback de 25 °C: programul așteaptă dacă PV se abate cu peste 25 °C de setpoint) și nu cu „temperatură maximă 230 °C”. Probabil manualul IR6000 descrie altă configurație sau traduce greșit. În plus, regulatorul are și un mnemonic separat `HB` (majuscule), care răspunde `"   0."` și pe care PSoft nu îl folosește. **Recomandare:** HMI-ul scrie `Hb` doar cu valoarea din profil (25) și nu tratează Hb ca limită de siguranță. Limita de temperatură rămâne CritTemp, verificată în HMI.

### 8.5 Run / Hold / Stop și încălzirea de jos

- p. 9: tasta **RUN/PROG** „Starts/hold the program, changes the mode from fixed value control to program control”. Indicatorul **RUN** este aprins în timpul programului (p. 9–10). Concordă cu `#3`: 0 = oprit, 1 = rulează, 2 = hold (§1.3, §5).
- p. 6: stația IR6000 are comutatoare separate **Start (9)** și **Stop (10)**. p. 14, pct. 2.1–2.2: „select the appropriate temperature program segment, and then press the start switch … press the stop switch”. După terminarea programului urmează o alarmă de 8 s și oprirea automată a încălzirii. Comportamentul se potrivește cu mesajul PSoft „Profile complette … stop bottom heater” (§1.3), dar pe IR6000 oprirea este hardware.
- **Încălzirea de jos diferă:** pe IR6000 (p. 5 și p. 12) jos are un **regulator separat** (tip RKC REX-C100, setpoint fix 180 °C, „NO Alarm”), care nu este pe RS232. Pe Scotle IR-PRO-SC, PSoft comandă jos prin **releul alarmei 2 a PC410** (`A2 001`/`500`, §5.4). p. 5 („Control mode of Upper … Alarm”) confirmă că PC410 are ieșire de alarmă (indicatorul AL1 de pe p. 10). **Cablarea A2 → încălzire jos pe stația Scotle trebuie confirmată fizic**, pentru că manualul IR6000 nu o acoperă.

### 8.6 Ce schimbă §8 în recomandările din §7

1. Unitățile pentru HMI: r în °C/s (0.01–99.99, cu 2 zecimale), l în °C, t în s (0–9999). Notă: PSoft ar trunchia valorile t > 999 (§3.2). HMI-ul poate trimite 4 cifre doar după verificare.
2. `-0.01` = End (probabil). HMI-ul trebuie să ofere „End” ca opțiune explicită pentru segmentele nefolosite.
3. Nu trimiteți `Lc`, `PL1…` sau alte mnemonice ghicite.
4. Hb nu este o limită de siguranță (§8.4).
