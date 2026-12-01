# HMI v0.2 — meniu, monitor, grafic, profile, diagnostic (READ-ONLY)

Proiect: `hmi/project/PC410_HMI_v0_2.emtp` (pornit din `PC410_PV_v0_1.emtp`, care rămâne neschimbat).
Macro: `hmi/macros/PC410_POLL_v0_2.txt` (înlocuiește `PC410_PV_POLL` în proiect; aceeași configurație: Periodical 3 × 100 ms).
Model: TK6071iP / TK6072iP, 800 × 480. Dispozitiv `PC410_FREE` neschimbat (COM1 RS-232, 9600 7E1).

**Nicio comandă spre PC410 în afară de citirile din macro.** Butoanele scriu doar în memoria locală a HMI (LW10, LW12). Fără butoane Start/Stop, fără „Trimite profil”.

## Hartă adrese (Local HMI)

| Adresă | Conținut | Format afișare |
|---|---|---|
| LW0 | PV × 10 | 16-bit signed, 1 zecimală, °C |
| LW1 | PV valid (1/0) | lampă LINK |
| LW2 / LW3 / LW4 | status / bytes / eșecuri la rând | întreg |
| LW5 / LW15 | P2 × 10 / valid | 1 zecimală |
| LW6 / LW16 | `#3` / valid | întreg |
| LW7 / LW17 | `SW` / valid | **hex** 4 cifre |
| LW10 | cerere citire profil (buton scrie 1, macro pune 0) | — |
| LW11 | segmente complete citite (0–8) | întreg |
| LW12 | cerere reset contoare + vârf (buton scrie 1) | — |
| LW13 | număr citiri de profil efectuate | întreg |
| LW20 | vârf PV × 10 | 1 zecimală |
| LW300 + 4·(n−1) | segment n: +0 rată × 100, +1 țintă × 10, +2 timp, +3 biți valid (1 r, 2 l, 4 t) | rată 2 zecimale, țintă 1 zecimală, timp întreg |
| LW500–503 | OK / fără răspuns / BCC / cadru | întreg |

## Stil (din macheta aprobată)

- Fundal ecran închis (~#14171C), panouri ~#1E232B, text deschis (~#E6E8EB), etichete gri (~#8A93A0).
- Accent portocaliu (~#E8833A) pentru temperatură și pagina activă; verde = OK, roșu = STALE.
- Butoane mari (min. ~60 px înălțime), fonturi mari pentru valori.
- Pe fiecare pagină: **bară sus** (titlu, PV mic, lampă LINK pe LW1) și, pe paginile 11–14, **bară de navigare jos** cu 4 butoane „Change window” (Monitor / Grafic / Profile / Diagnostic) + buton „Meniu” spre fereastra 10.
- Text permanent pe meniu: `BOTTOM HEATER — INDEPENDENT / NOT MONITORED`.

## Ferestre

| Fereastră | Nume | Conținut |
|---|---|---|
| 10 (start) | Meniu | 4 butoane mari Change window: Monitor (11), Grafic (12), Profile (13), Diagnostic (14). PV + LINK în bara de sus. |
| 11 | Monitor | PV foarte mare (LW0, font maxim disponibil, portocaliu) + „°C”; casete: P2 (LW5), Stare `#3` (LW6), `SW` (LW7, hex); SV afișat ca text static „SV —” (cod necunoscut încă). |
| 12 | Grafic | **Data Sampling**: LW0, la 1 s, buffer ≥ 600 puncte. **Trend Display** pe acest eșantion: fereastră 5 min, axa Y 0–300 °C (valori × 10 → 1 zecimală), linie portocalie. Lângă grafic: PV (LW0), Vârf (LW20), buton „Reset vârf” = Set Word LW12 = 1. Viteza de încălzire și timpul peste lichidus: **amânate la v0.3**. |
| 13 | Profile | Tabel 8 rânduri × (Seg, Rată LW300+4k, Țintă LW301+4k, Timp LW302+4k), Numeric Display fără input. Coloana 5: Bit Lamp sau Numeric pe LW303+4k (7 = complet). Buton „Citește din PC410” = Set Word LW10 = 1. Indicator „Segmente citite” (LW11) și „Citiri” (LW13). Text static: „Trimitere în PC410: blocată (etapa 2)”. Fără grafic de previzualizare în v0.2 dacă EBPro nu are obiect potrivit (XY Plot, dacă există, pe LW301.. vs timp cumulat — opțional). |
| 14 | Diagnostic | Obiectele existente din v0.1: Status (LW2), Fails (LW4), OK/NoResp/BCC/Frame (LW500–503), Bytes (LW3), lampă LINK; text „Adresă 01 · COM1”; buton „Resetează contoarele” = Set Word LW12 = 1. |

Toate Numeric Display: **Allow input debifat**. Niciun obiect nu scrie în dispozitivul `PC410_FREE`.

## Livrabile

- `hmi/project/PC410_HMI_v0_2.emtp` și `PC410_HMI_v0_2.exob` (compilare 0 erori).
- Capturi `hmi/screens/2026-11-30_v0_2_*` pentru fiecare fereastră și pentru compilare.
- Orice corecție de sintaxă a macro-ului: doar sintaxă, notată în changelog-ul din `PC410_POLL_v0_2.txt`.
