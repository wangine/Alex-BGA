# Referințe și software

| Resursă | Rol în proiect |
|---|---|
| [EasyBuilder Pro Weinview](https://www.weinview.cn/list_72) | Ediția folosită pentru proiectul TK6071iP. Build-ul de referință din teste este 6.10.02.421s. |
| [Manualele Weinview pentru seria TK](https://www.weinview.cn/cpsms_7.html) | Ghidul TK6071iP, alimentarea și porturile panoului. |
| [Manualul EasyBuilder Pro](https://dl.weintek.com/wksite/SharedDocument/EBProManual/EasyBuilder-Pro-V61001-UserManual-eng.pdf) | Free Protocol, macro-uri, compilarea și transferul de proiect. |
| [Manualul MOXA UPort 1100](https://www.moxa.com/getmedia/a2924269-6076-4c8f-9c1e-7268e235dde1/moxa-uport-1100-series-manual-v9.0.pdf) | Pinout-ul adaptorului USB–RS‑232. |
| [MOXA UPort 1110](https://www.moxa.com/en/products/industrial-edge-connectivity/usb-to-serial-converters-usb-hubs/usb-to-serial-converters/uport-1100-series/uport-1110) | Specificațiile și driverul oficial al adaptorului de test. |
| [Documentația ALTEC](https://www.china-altec.com/downloads/) | Specificații AL808 și PC900 folosite ca referință pentru framing. Compatibilitatea cu SHANM se verifică prin capturi. |
| [Manualul TouchBGA IR6000](https://touchbga.pl/files/IR6000_Manual_1250W.pdf) | Referință secundară pentru panoul și parametrii PC410. Stația testată este Scotle IR‑PRO‑SC. |

Manualul Scotle IR‑PRO‑SC rev. 1.2 și aplicațiile vechi ACHI IR‑SOFT și PSoft Rework 2.3.1 au fost consultate în analiza inițială. Pentru refacerea proiectului sunt suficiente EasyBuilder Pro, sursele HMI și cadrele documentate aici. Notele de analiză rămân în [protocol_spec.md](protocol_spec.md) și [psoft_protocol.md](psoft_protocol.md).

Valorile presetate pentru PROFILE v0.4 provin din manualul Scotle IR‑PRO‑SC rev. 1.2, paginile tipărite 15–17. Datele transcrise, unitățile și convenția pentru END sunt în [fișierul de preseturi](../hmi/macros/factory_presets.json).
