# Hartă memorie locală HMI (Local HMI)

Harta de mai jos descrie v0.1. Pentru adresele noi sau schimbate în v0.3, vezi [specificația v0.3](hmi_v0_3_spec.md#hartă-adrese-suplimentare-vezi-antetul-pc410_main_v0_3txt) și antetul [macro-ului actual](../hmi/macros/PC410_MAIN_v0_3.txt).

Pentru editor, preseturi și transferurile din fereastra 11, vezi [registrele PROFILE v0.4](hmi_v0_4_profile.md#registre-și-modificări).

Pentru lista cu nume și graficul HOME, vezi [registrele adăugate în v0.5–v0.6](hmi_v0_5_v0_6.md#registre).

Convenție inițială (HANDOFF §4.3). Registrele sunt ale HMI-ului, **nu** ale PC410. Valorile întregi sunt `signed short` (1 word) dacă nu se precizează altfel.

## Implementat în `hmi/macros/PC410_PV_POLL.txt` v0.1

| Adresă | Tip | Conținut | Note |
|---|---|---|---|
| LW0 | short | PV × 10 (°C) | 19 °C → 190. Afișare cu 1 zecimală. Păstrează ultima valoare bună la eroare. |
| LW1 | short | Valid: 1 = ultima citire OK, 0 = eșuată | UI: PV gri / „STALE” când 0 |
| LW2 | short | Cod stare ultima tranzacție | 0 OK, 1 NO_RESPONSE, 2 INCOMPLETE, 3 BAD_BCC, 4 BAD_FRAME, 5 EOT/NAK, 6 MNEMONIC, 7 ECHO |
| LW3 | short | Octeți recepționați | diagnostic |
| LW4 | short | Citiri eșuate consecutiv | 0 la succes; UI: „OFFLINE” peste prag (ex. ≥ 5) |
| LW500 | short | Contor cadre OK | wrap la 32767 |
| LW501 | short | Contor fără răspuns | |
| LW502 | short | Contor erori BCC | |
| LW503 | short | Contor alte erori de cadru | |

## Rezervat (de implementat)

| Domeniu | Rol |
|---|---|
| LW5–LW99 | Telemetrie: SP, OP, P2, `#3`, SW, segment, timp |
| LW100–199 | Configurație serială și parametri shadow |
| LW200–299 | Mailbox comenzi: ID secvență, rezultat, handshake |
| LW300–499 | Profil activ citit / profil editat (separat) |
| LW504–599 | Metrici ciclu și diagnostic suplimentar |
| LB0–99 | Flag-uri UI / validare / alarme / lock |

Valorile cu 2 zecimale ale controlerului (rate `r1…r8`, ex. `1.50`) vor folosi scalare × 100 într-un registru separat, pentru a nu pierde rezoluția.
