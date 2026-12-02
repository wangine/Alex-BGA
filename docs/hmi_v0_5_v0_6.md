# PROFILE v0.5 și HOME v0.6

Proiectele sunt pentru Weinview **TK6071iP / TK6072iP**, 800 × 480. Deschide sursa `.emtp` în **EasyBuilder Pro Weinview 6.10.02.421s**. Cu **Project → Compile → Compile**, IDE-ul generează fișierul `.exob` lângă proiect. Configurația serială și pașii de transfer sunt în [ghidul de compilare](hmi_build_and_download.md).

| Versiune | Proiect | Compilat | Sursa macrocomenzii periodice |
|---|---|---|---|
| v0.5 PROFILE | [EMTP](../hmi/project/PC410_HMI_v0_5_profile.emtp) | [EXOB](../hmi/project/PC410_HMI_v0_5_profile.exob) | [PC410_MAIN v0.5](../hmi/macros/PC410_MAIN_v0_5.txt) |
| v0.6 HOME | [EMTP](../hmi/project/PC410_HMI_v0_6_home.emtp) | [EXOB](../hmi/project/PC410_HMI_v0_6_home.exob) | [PC410_MAIN v0.6](../hmi/macros/PC410_MAIN_v0_6.txt) |

## PROFILE

- **Preseturi** încarcă în editor cele trei profiluri standard și sloturile HMI salvate cu nume. Profilurile de fabrică sunt PTN-1 cu plumb, PTN-2 fără plumb și profilul alternativ fără plumb. [Valorile sursă](../hmi/macros/factory_presets.json)
- Pentru un profil personalizat, editează cele opt rânduri, completează **NUME** și selectează un slot HMI de la 0 la 9. **SAVE HMI** scrie parametrii și numele în slot. Profilul apare în listă cu prefixul slotului, de exemplu `6 - BGA fără plumb`. Câmpul de nume are 20 de octeți în UTF-8. **LOAD HMI** permite și încărcarea sloturilor vechi fără nume.
- Deasupra graficului apare numele profilului încărcat. Un asterisc semnalează o modificare de parametri în editor. Curba estimată pornește de la 25 °C și se oprește la prima rată END (`-0.01`).
- Selectorul de lângă **DOWNLOAD / UPLOAD** alege programul PC410. **DOWNLOAD** citește profilul în editor. **UPLOAD** scrie parametrii din editor și recitește toate cele 24 de câmpuri pentru confirmare. **LOAD HMI / SAVE HMI** lucrează cu memoria locală a panoului.

## HOME

- La **PROGRAM** și sub **STOP** apare numărul programului activ citit din PC410. Câmpul de sub STOP este transparent și doar în citire. **START** recitește programul activ din controler înainte de pornire. Un transfer incomplet marcat pentru acel slot blochează pornirea.
- După un upload verificat sau o citire completă a programului, curba albastră arată profilul calculat cu PV de la momentul citirii ca punct de plecare. La START, profilul se recalculează cu temperatura de atunci. Curba portocalie și punctele arată PV înregistrată aproximativ la fiecare 3 secunde.
- După pornirea panoului, poți folosi **DOWNLOAD** din PROFILE pentru a citi și afișa curba programului dorit înainte de START. Schimbarea programului activ din PC410 golește graficul anterior când noul program este detectat.

## Registre

| Adresă | Rol |
|---|---|
| LW24 / LW32 / LW36 | Program activ citit, destinație PC410 setată în PROFILE, respectiv slot local HMI |
| RW0–RW239 / RW560–RW659 | Parametrii existenți ai sloturilor HMI, respectiv numele lor persistente |
| LW2800 și LW2820 | Câmpul pentru nume și titlul editorului |
| LW2900–LW2902 / LW2920–LW3087 / LW3154–LW3163 | Alegere, actualizare și număr de intrări Preseturi, textul intrărilor și corespondența cu sloturile HMI |
| LW1392 / LW1394–LW1395 | Programul graficului HOME, comanda XY și numărul comun de puncte |
| LW1396–LW1999 / LW1996–LW2599 | Datele curbei albastre și ale temperaturii reale, cu câte patru registre de limite la începutul fiecărei serii. Zonele se suprapun în LW1996–LW1999. La 299 sau 300 de puncte, limitele seriei măsurate pot apărea ca puncte în curba albastră. |

## Verificare

Rezultatele deja obținute sunt în [raportul de teste](../reports/test_results.md#profile-v05-și-home-v06). Pentru acceptanță pe panou, salvează un profil cu nume într-un slot disponibil, verifică dacă reapare în listă după o repornire și încarcă-l din nou în editor. După un transfer verificat într-un program de test, treci pe HOME și verifică numărul fără tastatură, curba albastră înainte de START și punctele portocalii după START. Comenzile și condițiile de test sunt în [procedura de laborator](hardware_tests.md).
