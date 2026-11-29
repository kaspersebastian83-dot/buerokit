# Testdateien „Nur das Neue seit der letzten Rechnung“ (BüroKit 1.13.0)

Die vier `26-0990_Aufwand_2026-11-29*.json` sind **unverändert** von echtem **BelegKit 1.17.2** (main `830da0a`) mit „💾 Stand speichern“
gespeichert (29.11.2026, Chromium von Playwright, Projekt `26.0990 Vergleich Ka`, nur erfundene Daten). Die Eingaben (Zeiten SK/BG,
LabelKit-Datei, Berichtsangaben, Fotos, Einstellungen mit 2,50 €/Seite, 1,00 €/Foto, 15,00 € fest) hat `nachstellen.cjs` im Format der Apps
geschrieben – Angaben 1 bis 4 wie in der Tabelle des Plans `buerokit-rechnung-vergleich-plan.md` (F3).

Neu erzeugen: `node tests/fixtures/vergleich/nachstellen.cjs <BelegKit-Ordner> <BüroKit-Ordner> <Ausgabe-Ordner>` (Dateinamen tragen das Tagesdatum).
