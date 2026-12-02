# Compilare și test pe Weinview TK6071iP

## Deschide proiectul verificat la citire

1. Instalează ediția **Weinview** a EasyBuilder Pro. A fost folosită versiunea **6.10.02.421s**. Lista de modele trebuie să includă **TK6071iP / TK6072iP**.
2. Deschide [PC410_PV_v0_1.emtp](../hmi/project/PC410_PV_v0_1.emtp). Rezoluția este 800 × 480.
3. În **System Parameters → Device** verifică `PC410_FREE`, dispozitiv local **Free Protocol Client**, **COM1 RS‑232**, **9600 baud, 7 biți, paritate Even și 1 bit de stop**.
4. În **Project → Macro** verifică `PC410_PV_POLL`, execuție periodică setată la **3 × 100 ms**. Macro-ul trimite la adresa 01. Sursa este [PC410_PV_POLL.txt](../hmi/macros/PC410_PV_POLL.txt).
5. Salvează și alege **Project → Compile → Compile**. Rezultatul este `PC410_PV_v0_1.exob`, lângă proiect.

Pentru refacerea ecranului de la zero, creează fereastra de start 10. Adaugă un Numeric Display la **LW0**, 16-bit Signed cu o zecimală, o lampă de stare la **LW1**, starea la **LW2**, eșecurile consecutive la **LW4** și contoarele la **LW500–503**. Toate aceste adrese sunt în **Local HMI**. [Harta de registre](register_map.md)

## Transfer și acceptanță la citire

1. Salvează o copie a proiectului existent pe panou, dacă acesta este accesibil. Verifică modelul și versiunea OS înainte de transfer.
2. Conectează panoul prin USB. Folosește **Project → Download (PC → HMI)** cu build-ul v0.1c și metoda USB. Dacă apare o cerere de actualizare OS, oprește transferul până când ai confirmat compatibilitatea și backup-ul.
3. Deconectează MOXA de la linia PC410 și leagă COM1 al panoului prin [adaptorul de pini documentat](wiring.md). PC410 trebuie să aibă `Addr 0.1` și `bAud 9600`.
4. Compară PV pe panou cu afișajul PC410 și urmărește contorul **OK**. Verifică semnalizarea **STALE** la deconectare și revenirea pe **OK** după reconectare, fără pierderea ultimei citiri valide.
5. Notează modelul, build-ul, valoarea citită și contoarele înainte și după reconectare. Captura existentă arată 18,0 °C și 152 răspunsuri valide. [Raport](../reports/test_results.md)

## Versiunile următoare

- [v0.2](../hmi/project/PC410_HMI_v0_2.emtp) folosește [PC410_POLL](../hmi/macros/PC410_POLL_v0_2.txt) și adaugă monitorizare, trend, profil și diagnostic. [Specificația v0.2](hmi_v0_2_spec.md)
- [v0.3b](../hmi/project/PC410_HMI_v0_3_continuare.emtp) folosește [PC410_MAIN](../hmi/macros/PC410_MAIN_v0_3.txt) periodic și [PC410_INIT](../hmi/macros/PC410_INIT_v0_3.txt) o singură dată la pornire. Build-ul intermediar conține comenzile START/HOLD/STOP. Acceptanța pe panou rămâne deschisă. [Specificația v0.3](hmi_v0_3_spec.md) · [Teste de laborator](hardware_tests.md)
- [v0.3c](../hmi/project/PC410_HMI_v0_3c_live.emtp) și [v0.3d](../hmi/project/PC410_HMI_v0_3d_profile.emtp) adaugă și dezvoltă graficul de proces. Sursele macro corespunzătoare sunt [v0.3c](../hmi/macros/PC410_MAIN_v0_3c.txt) și [v0.3d](../hmi/macros/PC410_MAIN_v0_3d.txt).
- [v0.4](../hmi/project/PC410_HMI_v0_4_profile.emtp) include editorul PROFILE, preseturi și salvare locală. Rămân de verificat afișarea dinamică și transferurile pe panou. [Utilizare, registre și teste](hmi_v0_4_profile.md)
- [v0.5](../hmi/project/PC410_HMI_v0_5_profile.emtp) adaugă numele profilurilor HMI în lista Preseturi. [Macrocomanda PC410_MAIN](../hmi/macros/PC410_MAIN_v0_5.txt)
- [v0.6](../hmi/project/PC410_HMI_v0_6_home.emtp) este sursa curentă pentru lucrul la HOME și PROFILE. Selectează **Project → Compile → Compile** pentru a genera `PC410_HMI_v0_6_home.exob`. [Macrocomanda PC410_MAIN](../hmi/macros/PC410_MAIN_v0_6.txt) · [Pașii de utilizare și testare](hmi_v0_5_v0_6.md)
