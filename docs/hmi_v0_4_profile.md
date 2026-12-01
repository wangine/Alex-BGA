# Alex-BGA v0.4 · PROFILE

Proiectul v0.4 pornește din copia locală v0.3d pentru TK6071iP / TK6072iP. Fereastra 11 conține editorul și selectorul de preseturi. Pe PRINCIPAL se urmărește profilul în curs. Eticheta PROFILE din navigare este portocalie în fereastra 11.

## Utilizare

- Deschide lista de preseturi și confirmă încărcarea în editor. Cele două preseturi de fabrică sunt PTN-1 cu plumb și PTN-2 fără plumb. Lista include și varianta fără plumb din manual.
- Editează rata în °C/s, temperatura țintă în °C și palierul în secunde. Prima rată de `-0.01` marchează END. Rândurile ulterioare rămân editabile și sunt marcate OFF. Curba estimată pornește de la 25 °C.
- Pentru un profil personalizat, selectează unul dintre sloturile HMI 0–9 din al doilea rând și confirmă SAVE HMI. Salvarea înlocuiește profilul din slotul ales. LOAD HMI aduce conținutul slotului în editor.
- Selectorul din primul rând alege programul PC410. DOWNLOAD citește din PC410 în editor. UPLOAD scrie din editor în programul ales, cu confirmare și citire înapoi. Transferurile nu comandă pornirea încălzirii.
- Pentru prima verificare pe HMI, încarcă PTN-1, urmărește cele trei segmente și END pe rândul 4, apoi schimbă un palier. Salvează într-un slot disponibil, alege un alt preset, apoi folosește LOAD HMI pe același slot. Rezultatul așteptat este revenirea valorii editate.

## Registre și modificări

| Adresă | Rol |
|---|---|
| LW30–LW33 | Comandă, rezultat, program PC410 țintă, ultima comandă |
| LW24, LW36 | Program PC410 citit, respectiv slot HMI |
| LW300–LW323, LW324–LW331 | 24 câmpuri ale editorului, respectiv diagnostic pe segment |
| RW0–RW239, RW250 | Biblioteca persistentă, respectiv markerul de inițializare existent |
| RW300–RW539, RW540–RW549 | Backup înainte de scriere și marcaj persistent al unui transfer neconfirmat, pe program |
| LB100, LB120–LB127 | Tranzacție în curs și rânduri inactive |
| LW638–LW673 | Control XY, număr de puncte și perechi pentru previzualizare |
| LW2610–LW2635 | Validitate, destinație și valorile citite pentru confirmarea editorului |
| LW2652, LW2654–LW2691 | Indicator de depășire și date pentru graficul XY cu limite dinamice |
| LW2700–LW2724 | Ultima copie a editorului și momentul ultimei previzualizări |
| LW2739–LW2751, LW2752–LW2783 | Ultima destinație, mesajul de rezultat și etichetele de segment |

Comenzile 9–11 încarcă preseturi din `factory_presets.json`. Comenzile 6–7 operează în biblioteca locală. Comanda 5 actualizează editorul numai după ce toate cele 24 de câmpuri au fost citite. Comanda 4 salvează programul destinație înainte de scriere și confirmă succesul numai după compararea celor 24 de câmpuri. Un transfer început și neconfirmat lasă marcajul de blocare pentru START din HMI. O editare după verificare sau o schimbare a destinației elimină confirmarea pentru editor.

## Fișiere și verificare

- `hmi/project/PC410_HMI_v0_4_profile.emtp` și `hmi/project/PC410_HMI_v0_4_profile.exob`
- `hmi/macros/PC410_MAIN_v0_4.txt` și `hmi/macros/factory_presets.json`
- `pc_explorer/tests/Test-MacroProfileEditor.cjs`
- `hmi/screens/PC410_HMI_v0_4_compile.jpg`, `PC410_HMI_v0_4_PROFILE_editor.jpg` și `PC410_HMI_v0_4_offline_warning.jpg`

Compilarea completă EasyBuilder 6.10.02.421s a raportat 0 erori și 0 avertismente. Editorul de macrocomenzi a afișat avertismente W2 de inițializare. Testul sursei a trecut pentru cele 24 de valori ale fiecărui preset, salvare și încărcare locală, citire incompletă, scriere eșuată și verificarea după scriere. Testele existente pentru START/STOP și graficul de proces au trecut cu sursa v0.4.

Simulatorul deschide fereastra 11 și afișează etichetele statice, dar a rămas cu un avertisment și fără obiectele dinamice vizibile. Keypadul, lista în rulare, persistența după restart, aspectul curbei și mesajele de confirmare necesită verificare pe un runtime funcțional. Curba folosește culoarea implicită din obiectul XY. Mesajele native de confirmare sunt generice, iar numărul destinației apare în selector și în rezultatul operației. Blocarea controalelor pornește când macrocomanda preia comanda, astfel că nu a fost validată fereastra dintre confirmare și preluare pentru apăsări rapide. `Lc`, `PL` și `STEP` din manual nu sunt expuse în această versiune, care folosește câmpurile rată, țintă și palier validate în proiect. Buildul este pentru verificarea paginii, fără validare pe controler sau pentru încălzire.
