# Cablaj RS-232

## Legătura validată cu PC-ul (2026-11-30)

```
PC  ── USB ── Moxa UPort 1110 (DB9 tată, pinout PC/DTE: 2=RxD, 3=TxD, 5=GND)
                    │
                    └── cablu existent, 3 fire pe pinii 2 / 3 / 5
                        (TX/RX corectate de operator) ── conector stație ── PC410
```

Această combinație a dat 30/30 cadre PV valide în testul documentat. Dacă folosești alt cablu, verifică traseul TxD → RxD, RxD ← TxD și GND ↔ GND la PC410. Poziția pinilor din conectorul stației depinde de cablajul echipamentului. [Captură](../protocol/captures/2026-11-30_gateA_addr2.jsonl)

## TK6071iP COM1 — pinout NEstandard

Sursă: help EasyBuilder Pro V6.10.02.470, `hidd_portpin_2.htm` (COM1 RS-232 / COM2 RS-485, DB9 tată).

| Pin TK6071iP | Semnal |
|---|---|
| 1 | COM2 RS-485 Data− / Rx− |
| 2 | COM2 RS-485 Data+ / Rx+ |
| 3 | COM2 RS-485 Tx− (4W) |
| 4 | COM2 RS-485 Tx+ (4W) |
| **5** | **GND** |
| **6** | **COM1 TxD** |
| 7 | COM1 RTS |
| 8 | COM1 CTS |
| **9** | **COM1 RxD** |

Un cablu DB9 standard **nu funcționează** direct pe TK6071iP: acolo pinii 2/3 sunt RS-485.

## Adaptor recomandat: HMI → pinout PC standard

Un adaptor scurt care face ca HMI-ul să arate exact ca adaptorul Moxa, astfel încât cablul existent, deja validat, să fie refolosit fără modificări:

| DB9 **mamă** (în TK6071iP COM) | → | DB9 **tată** (în cablul existent) | Semnal |
|---|---|---|---|
| 6 (TxD HMI) | → | 3 | TxD |
| 9 (RxD HMI) | → | 2 | RxD |
| 5 (GND) | → | 5 | GND |
| 1, 2, 3, 4, 7, 8 | | nelegați | |

Reguli:
- **Nu legați pinii 1–4** ai HMI (RS-485) la nimic.
- Doar 3 fire; fără handshake (RTS/CTS nelegate, macro-ul nu le folosește).
- Verificați cu multimetrul continuitatea 6→3, 9→2, 5→5 și lipsa scurtcircuitelor înainte de conectare.
- Un singur master: nu conectați simultan PC-ul și HMI-ul la PC410.

## Alimentare HMI

10.5–28 VDC conform etichetei TK6071iP. Verificați polaritatea; GND-ul alimentării și GND-ul RS-232 sunt comune la majoritatea modelelor — nu legați GND-ul RS-232 la un potențial diferit.

Legătura prin pinii 6/9/5 ai panoului a fost verificată în testul B01c, cu adresa 01 și 9600 / 7E1. [Raport](../reports/test_results.md#b01c--pv-real-pe-tk6071ip-macro-v01c-adresa-01--pass-parțial)
