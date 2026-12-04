# Word-Dateien mit Kennzeilen (BüroKit 1.13.1, G1)

Erzeugt mit dem echten BerichtKit 1.29.3 (`a61cfe3`) und den erfundenen Beispieldaten aus BerichtKits Tests – keine echten Berichte:

| Datei | Kennzeilen im Kopf |
|---|---|
| `ohne.docx` | keine (Brand BR1) |
| `entwurf.docx` | ENTWURF – nicht versenden |
| `entwurf-vorlaeufig.docx` | ENTWURF – nicht versenden · Vorläufig – beruht auf einem vorläufigen Prüfbericht (Asbest D) |
| `vorlaeufig.docx` | Vorläufig – beruht auf einem vorläufigen Prüfbericht |
| `uebung.docx` | ÜBUNG – kein echtes Gutachten (`uebung: true`) |

Neu erzeugen (BerichtKit daneben als `../berichtkit`): `node tests/fixtures/kennzeilen/erzeugen.cjs`
