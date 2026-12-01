# Teste de laborator pe PC410

Începe cu citirea PV din [README](../README.md). Pentru testele de mai jos, alimentează controlerele cu **puterea ambelor încălzitoare izolată fizic**. Verifică oprirea fizică și ține HMI-ul decuplat de la linia serială. START poate activa semnalul pentru plita de jos chiar când capul de sus este decuplat.

Verifică pe panoul PC410 adresa `0.1`, viteza `9600`, starea IDLE și programul activ. Fă un backup al profilului înaintea oricărei scrieri. Înlocuiește `COM2` cu portul atribuit adaptorului.

## W1 · Rescriere identică și recitire

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\pc_explorer\tests\hardware\Test-W1-IdenticalWrite.ps1 -Port COM2 -HeatersIsolated
```

W1 citește `r1` și `l1` din programul activ, scrie aceleași valori și verifică ACK și recitirea. Comanda se oprește la primul rezultat incert.

## W3 · START, HOLD, STOP

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\pc_explorer\tests\hardware\Test-W3-StartHoldStop.ps1 -Port COM2 -HeatersIsolated
```

W3 cere starea IDLE înainte de pornire. Folosește programul activ și verifică `#3` după START și HOLD. La ieșire, după orice încercare de START, emite STOP și încearcă să confirme IDLE prin recitire. Folosește oprirea fizică dacă legătura se pierde sau oprirea rămâne neconfirmată.

Scripturile publicate sunt variante portabile ale procedurilor istorice. Capturile validate pe echipament sunt cele din [raportul W1/W2/W3](../reports/test_results.md#a06-w1w2--primele-scrieri-pe-pc410-adresa-01--pass). Noile capturi se scriu în `protocol/local-captures/`.
