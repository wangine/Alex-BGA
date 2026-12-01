# HMI v0.3: ecran principal cu proces, Start/Hold/Stop, profile cu încărcare în PC410

Proiect: `hmi/project/PC410_HMI_v0_3.emtp`, pornit din `PC410_HMI_v0_2.emtp`, care rămâne neschimbat.
Macro-uri:
- `hmi/macros/PC410_MAIN_v0_3.txt` înlocuiește `PC410_POLL`. Execuție periodică, 3 × 100 ms.
- `hmi/macros/PC410_INIT_v0_3.txt`, nou. Rulează doar „Execute one time when HMI starts”, nu periodic.

Model: TK6071iP / TK6072iP, 800 × 480. Dispozitivul `PC410_FREE` rămâne neschimbat.

Cadrele de comandă sunt verificate pe hardware (raport A06-W1/W2, A07-W3). Singurele scrieri spre PC410 sunt cele din `PC410_MAIN`: `#3`, `ch`, `r/l/t 1..8`. **`A2` și `Hb` nu se trimit niciodată.** Niciun obiect EBPro nu scrie direct în `PC410_FREE`. Butoanele scriu doar memorie locală HMI (LW30/LW32/LW36/LW12, editor LW300–323, RW260) sau schimbă fereastra.

## Stil (preluat după HMI-ul de acasă al operatorului)

- Fundal ecran: bleumarin închis (~#0E1A2B). Panouri ușor mai deschise (~#14243A) cu **chenar subțire 1 px** (~#2A4A6B).
- **Colțuri drepte sau rază foarte mică (≤ 4 px).** Fără butoane rotunjite agresiv și fără butoane-pastilă.
- Titluri de panou: **portocaliu** (~#F28C28), majuscule, font mic (12–14 px).
- Etichete: gri-albăstrui (~#8FA6BF), 10–12 px, majuscule. **Valori: cyan** (~#35C6F4), 16–22 px. PV mare pe ecranul principal: 40–48 px.
- Bara de navigare de jos: butoane dreptunghiulare plate, bleumarin cu chenar subțire. **Butonul paginii curente are chenar portocaliu și text portocaliu.** Iconițe din biblioteca EBPro dacă există.
- Stare / link: **punct mic colorat + text mic** în colțul din dreapta sus (ca „● ONLINE”): verde „OK”, roșu „FAIL”. Nu e buton, nu e lampă mare.
- **Niciun text nu iese din obiect.** Font redus unde e nevoie, etichete scurte. Verifică fiecare fereastră la 800×480.

## Hartă adrese suplimentare (vezi antetul `PC410_MAIN_v0_3.txt`)

| Adresă | Conținut |
|---|---|
| LW0 / LW1 | PV × 10 / link valid |
| LW6 | `#3` brut (0 oprit, 1 rulează, 2 hold) |
| LW20 | vârf PV × 10 |
| LW21 / LW22 | SP × 10 (setat acum) / OP × 10 (% putere sus) |
| LW23 | SE × 100 (segment, de interpretat) |
| LW24 | program activ citit (`ch`) |
| LW25 | stare afișare: 0 STANDBY (gri), 1 RULEAZĂ (verde), 2 HOLD (galben), 3 FĂRĂ LEGĂTURĂ (roșu) |
| LW26 / LW27 | secunde de la Start / durată planificată (s) |
| LW28 | 0 = fără oprire la prag, 1 = oprire confirmată, 2 = oprire neconfirmată |
| LW30 | comandă: 1 START, 2 HOLD, 3 STOP, 4 ÎNCARCĂ editor→program, 5 CITEȘTE program→editor, 6 BIBLIOTECĂ→editor, 7 editor→BIBLIOTECĂ, 8 CITEȘTE program→activ (curbă) |
| LW31 | rezultat: 0 —, 1 LUCREZ…, 2 OK, 3 REFUZAT, 4 EROARE COMUNICAȚIE, 5 VERIFICARE EȘUATĂ |
| LW32 | program 0–9 (țintă pentru Start / citire / încărcare) |
| LW36 | slot bibliotecă 0–9 |
| LW300–LW323 | editor: segment k → LW300+3(k−1): rată × 100 (−1 = END), țintă °C, timp s |
| LW324–LW331 | biți verificare per segment (7 = r, l, t identice după recitire) |
| LW340–LW363 | profilul activ (același format) |
| LW599 / LW600–633 | curbă planificată (puncte, perechi X=s, Y=°C) |
| LW639 / LW640–673 | curbă previzualizare editor |
| LW698 / LW700–1299 | curbă reală PV (perechi X=s, Y=°C, la 3 s, max 300) |
| RW0–RW239 | bibliotecă 10 profile (24 cuvinte fiecare, umplută de `PC410_INIT` din PSoft) |
| RW260 | temperatura critică °C (implicit 250); Stop automat dacă PV ≥ ea în RUN/HOLD |

## Ferestre

### 10: PRINCIPAL (fereastra de start)

Aranjare 800×480:
- **Bara de sus (~36 px):** „PC410 REFLOW” portocaliu; lângă el textul stării pe LW25 (Word Lamp / text multi-stare: STANDBY / RULEAZĂ / HOLD / FĂRĂ LEGĂTURĂ, culori ca mai sus); „PROGRAM” + LW24; în colț punctul de link pe LW1.
- **Stânga (~560 × 360): XY Plot** cu 3 canale, axa X în secunde (0 … max(LW27, 600)), axa Y 0–300 °C:
  - canal 1 **verde**: profil planificat, LW600 (puncte LW599)
  - canal 2 **roșu**: temperatura reală, LW700 (puncte LW698)
  - grilă discretă, fundal închis, legendă mică „SETAT” verde, „REAL” roșu
- **Dreapta (~220 px), de sus în jos:**
  1. panou „TOP HEATER”: PV mare (LW0, 1 zecimală, °C), cyan sau roșu deschis
  2. rând mic: „SETAT” LW21 (1 zec.) | „PUTERE” LW22 (1 zec., %)
  3. rând mic: „TIMP” LW26 / LW27 (s, sau mm:ss dacă e simplu) | „VÂRF” LW20
  4. „PROGRAM” LW32 (Numeric Input 0–9, tastatură numerică)
  5. **butoane pe verticală**, late cât coloana, ~52 px înălțime, colțuri drepte:
     - **START**: verde închis, Set Word LW30 = 1, **cu confirmare** („Pornești programul N?”)
     - **HOLD**: galben închis, Set Word LW30 = 2
     - **STOP**: roșu, Set Word LW30 = 3, fără confirmare
  6. linie mică de rezultat: text multi-stare pe LW31
- Bara de navigare de jos, ca pe celelalte pagini: PRINCIPAL / PROFILE / BIBLIOTECĂ / SISTEM.

### 11: PROFILE (editor și încărcare)

- Stânga: tabel 8 rânduri × (SEG, RATĂ °C/s = LW300+3k, 2 zecimale, interval −0.01…9.99 (−0.01 = END); ȚINTĂ °C = LW301+3k, 0…300; TIMP s = LW302+3k, 0…999), toate **Numeric Input** cu tastatură numerică. Coloană mică „✓” pe LW324+k (7 = verde, altfel gri).
- Dreapta sus: **XY Plot previzualizare** (LW640, puncte LW639), linie verde.
- Dreapta jos:
  - „PROGRAM PC410” LW32 (0–9)
  - butoane **CITEȘTE DIN PC410** (LW30 = 5) și **ÎNCARCĂ ÎN PC410** (LW30 = 4, **cu confirmare** „Suprascrii programul N din PC410?”)
  - text rezultat LW31
  - notă mică: „Încărcarea e permisă doar în STANDBY. Hb nu se modifică.”

### 12: BIBLIOTECĂ

- Selector slot LW36 (0–9) cu butoane mari 0…9, sau Numeric Input.
- **Previzualizare: XY Plot** pe LW640 (editorul). După „ÎNCARCĂ ÎN EDITOR” se vede curba.
- Butoane:
  - **ÎNCARCĂ ÎN EDITOR** (LW30 = 6)
  - **SALVEAZĂ EDITORUL ÎN SLOT** (LW30 = 7, cu confirmare)
  - **MERGI LA PROFILE** (Change window 11)
- Tabel mic doar pentru afișare cu editorul LW300–323 (sau trimitere la pagina Profile).

### 13: SISTEM (înlocuiește Diagnostic, compact)

- Un singur panou „COMUNICAȚIE”: punct link (LW1), „OK” LW500, „FĂRĂ RĂSPUNS” LW501, „BCC” LW502, „CADRU” LW503, „EȘECURI LA RÂND” LW4, text „Adresă 01 · COM1 · 9600 7E1”. Buton **RESET** (LW12 = 1).
- Panou „SIGURANȚĂ”: „TEMP. CRITICĂ °C” RW260 (Numeric Input 150–300). Indicator LW28 cu stări distincte „OPRIRE CONFIRMATĂ” și „OPRIRE NECONFIRMATĂ”.
- Panou mic „PC410”: P2 LW5, SW LW7 (hex), SE LW23.
- Fereastra veche Grafic (12 din v0.2) se șterge sau se înlocuiește. Trendul e acum pe pagina principală. Fereastra Monitor dispare și ea; conținutul ei e pe pagina principală.

## Livrabile

- `PC410_HMI_v0_3.emtp` + `.exob`, compilate cu 0 erori.
- Capturi `hmi/screens/2026-12-01_v0_3_*` pentru fiecare fereastră și pentru compilările macro și exob.
- Orice corecție de sintaxă în macro-uri: **doar sintaxă**, notată în changelog. Cadrele, adresele și condițiile (refuz în afara STANDBY, Stop mereu permis, fără A2/Hb) rămân identice.
- Puncte posibil nesuportate de compilator: `sub` cu parametri tablou, `sub` fără tip, `break`, `%`, adrese variabile în `SetData(..., LW, m, 2)`, registre ceas LW9010–9012. Înlocuiri acceptate: variabile globale în loc de parametri tablou, cod inline, buclă cu flag în loc de `break`, `x - (x / 10) * 10` în loc de `%`, adresa corectă a ceasului din lista de registre de sistem EBPro. Pentru adrese variabile, dacă nu se acceptă: un buffer intern de 600 de cuvinte scris integral cu `SetData(buf[0], LW, 700, 600)` la fiecare punct nou.
