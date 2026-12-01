# PC410 — specificație protocol (preliminară)

Citirea `PV`, `P2` și `#3` a fost verificată la 9600 / 7E1, mai întâi la adresa 02 și apoi la 01. Pe 1 decembrie au fost confirmate citirea profilului activ, scrieri limitate prin readback și secvența START/HOLD/STOP. Secțiunile de analiză statică de mai jos păstrează statutul pe care îl aveau când au fost scrise. [Rezultate pe echipament](../reports/test_results.md)

Răspuns real observat: `02 50 56 20 20 31 39 2E 03 23` = `STX 'P' 'V' ' ' ' ' '1' '9' '.' ETX BCC` — valoare pe 5 caractere aliniate la dreapta, terminate cu `.`; BCC = XOR peste octeții de la C1 până la ETX inclusiv (verificat pe 32 de cadre).

## Sursa principală: software-ul original ACHI IR-SOFT

Kitul `IR-PRO-SC_SOFT_EN.exe` (Inno Setup 5.3.5, nesemnat) a fost extras cu [innoextract 1.9](https://github.com/dscharrer/innoextract) pentru analiză statică. Conținea `Recorder.exe` (C++Builder, 2010), `Recorder.INI` și `Recorder.dt`. Adresele VA de mai jos sunt din `Recorder.exe`, analizat cu `dumpbin /disasm` (VS 14.16), ImageBase 0x400000.

Stare: `documented-reference` (cod original) — nu `hardware-verified`.

### Transport (VA 0x4025F4, inițializare formular)

| Parametru | Valoare | Dovadă |
|---|---|---|
| Port | **COM1 hard-codat** (string `COM1` la 0x58E8E8); mesaj de eroare GBK „程序不能打开Com1通讯端口…” | 0x40263A |
| Baud | **9600** | `push 2580h` → setter DCB+0x2C, 0x402653 |
| Parity | **2 = EVEN** | setter DCB+0x3B (`Parity`), 0x402669 |
| Data bits | **7** | setter DCB+0x3A (`ByteSize`), 0x40267D |
| Stop bits | **0 = ONESTOPBIT** | setter DCB+0x3C, 0x402691 |
| După deschidere | trimite `0D` (CR) | 0x4026BA → string la 0x58E8ED |
| DTR/RTS | flag-urile DCB nu sunt setate explicit în constructor (0x4041F4) | de confirmat |

### Cadru citire (VA 0x404C44, 0x404D3C, 0x404E34, 0x404F2C, 0x405054, 0x405158)

```
TX:  EOT '0' '0' A A C1 C2 ENQ        (8 octeți; A = '0' + adresă, adresă 0–9, o singură cifră duplicată)
     ex. PV, adresa 1:  04 30 30 31 31 50 56 05
pauză 100 ms (Sleep 64h), apoi citește tot ce e disponibil
RX:  STX C1 C2 d d d d [d] ...         rx[0] trebuie = 02; cifrele de la index 3
```

Parsare: cifre ASCII de la index 3 la 6 (întregi) sau 3..7 (rate: `-` → negativ, `.` ignorat, spațiu → 0). BCC din răspuns **nu este verificat** de software-ul original.

**Observație:** adresa este codificată ca o singură cifră (`'0'+addr`). O adresă 10 ar produce `:` (0x3A) → software-ul original funcționează doar cu adrese 0–9. Valoarea de fabrică `Addr` = 0.1 (= 1) este compatibilă.

### Mnemonice folosite de software-ul original

| Funcție VA | Mnemonic | TX exemplu (addr 1) | Răspuns parsat | Semnificație probabilă |
|---|---|---|---|---|
| 0x404D3C | `PV` | `04 30 30 31 31 50 56 05` | întreg, 4 cifre | temperatura măsurată |
| 0x404E34 | `P2` | `04 30 30 31 31 50 32 05` | întreg, 4 cifre | a doua valoare de proces (de identificat; posibil intrare 2) |
| 0x404C44 | `#3` | `04 30 30 31 31 23 33 05` | întreg, 4 cifre | stare (RUN/STOP?) |
| 0x404F2C | `r` + cifră n | `… 72 3n 05` | semn + zecimale | rata segmentului n |
| 0x405054 | `l` + cifră n | `… 6C 3n 05` | semn + zecimale | temperatura țintă segment n |
| 0x405158 | `t` + cifră n | `… 74 3n 05` | întreg/zecimal | timpul (dwell) segment n |

Tabelul editorului (`Recorder.dt`) are 24 coloane = 8 segmente × (rată `#0.00`, temperatură `#0`, timp `#0`).

### Cadru scriere — DOAR DOCUMENTAT, NU SE FOLOSEȘTE (VA 0x404B50)

```
EOT '0' '0' A A STX '#' '3' '0' '0' '0' X ETX BCC     (14 octeți), X = '1' sau '0'
BCC = XOR peste octeții de la '#' până la ETX inclusiv (indicii 6..12)
pauză 150 ms; succes dacă rx[0] = ACK (06)
```

Semnificație probabilă: `#3 = 0001` / `0000` = RUN / STOP. **Neautorizat** — vezi HANDOFF §0, §3.4. Nu se implementează până la validare cu încălzirea izolată.

## Concordanța cu explorer-ul

Cadrul `PV` trimis de `pc_explorer` este identic octet cu octet cu cel al software-ului original. Lipsa răspunsului nu este o problemă de framing.
