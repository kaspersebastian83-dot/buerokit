# BüroKit – Aufgaben des Büros

**App öffnen:** https://kaspersebastian83-dot.github.io/buerokit/ · Version **1.13.3** · Teil der Suite **Spektron**, läuft aber auch allein (nur Chrome oder Edge und der Archivordner).

Eine Tagesliste für das Büro: übergebene Gutachten (Gegenlesen, PDF, Versand je Empfänger, Rechnung) und eigene Aufgaben je Projekt, sortiert nach überfällig, heute fällig, später fällig, „Rechnung schreiben“ und erledigt. Für die Bürokräfte ist BüroKit die einzige Spektron-App – darum ohne Spektron-Leiste und ohne Fachbegriffe der anderen Apps.

## Neu in 1.13.3 · 10.12.2026 (Telefon nach DIN 5008)

- Die Telefonnummer des Büros steht im Briefkopf des Anschreibens und in der Signatur der E-Mail jetzt nach DIN 5008 als **„02405 41848-0“** (Vorwahl mit Leerzeichen, Bindestrich vor der Durchwahl) statt „02405-418 480“ – wie im Bericht ab BerichtKit 1.31.0. Sonst unverändert; „z. Hd.“ im Anschriftfeld bleibt.
- Test: neue Prüfung in `tests/anschreiben.cjs`.

## Neu in 1.13.2 · 04.12.2026 (Übungsband)

- Der Link „Projektzentrale öffnen ↗“ im roten Übungsband öffnet die Projektzentrale wieder im gemeinsamen Fenster „projektzentrale“ (wie ⌂ Projektzentrale in der Leiste der anderen Apps). Bisher (1.13.1, `rel="noopener"`) fand ein zweiter Klick oder ⌂ in einer Leiste dieses Fenster nicht wieder und öffnete eine zweite Projektzentrale – in der Übung also zwei Fenster mit „Übung beenden“. Sonst unverändert. Wie BelegKit 1.18.1.

## Neu in 1.13.1 · 04.12.2026 (Fehlersuche Dezember, Lauf 2: Versand und Anschreiben)

- **Die PDF geht raus, nicht die Word-Datei:** Liegt neben der Mitteilung eine PDF mit gleichem Namen (z. B. `1._Mitteilung_26.0123.pdf`), steht unter „📎 Das geht mit“ zuerst **„Bericht (PDF)“** mit „Pfad kopieren“, darunter „Bericht (Word) – nur zum Nachsehen“. Unten heißt der Knopf dann **„📄 PDF-Pfad kopieren“** statt „📝 Word-Pfad kopieren“. Ohne PDF wie bisher („Bericht (Word) – PDF daneben speichern“). BüroKit sieht dafür im Ordner nach, den es ohnehin jede Minute liest.
- **Rückfrage bei „Versandt ✓“:** Liegt keine PDF neben der Mitteilung („Neben der Mitteilung liegt keine PDF.“) oder ist sie älter als die Word-Datei („Die PDF ist älter als die Word-Datei (PDF vom …, Word vom …) – wurde nach dem PDF noch etwas geändert?“; erst ab 2 Sekunden Unterschied, in derselben Minute mit Sekunden), fragt BüroKit einmal je Karte „Trotzdem als versandt markieren?“. Abbrechen speichert nichts. Der Ordner wird dafür frisch gelesen. Keine Sperre.
- **Anschrift in einer Zeile:** Die Projektzentrale speichert Auftraggeber, Versicherungsnehmer usw. als eine Zeile mit Kommas („Name, z. Hd. Frau X, Straße 5, 12345 Ort“). BüroKit teilt sie jetzt wie BerichtKit (an Zeilenumbrüchen, „;“ und „, “) – im Anschriftfeld des Anschreibens, bei der Anrede („Sehr geehrte Frau X,“ statt „Sehr geehrte Damen und Herren,“), beim Satz „Eine Ausfertigung …“ (verglichen wird die Namenszeile – wer selbst beauftragt, bekommt keine Ausfertigung an sich selbst) und bei „Anschrift kopieren“ / „Rechnungskopf kopieren“ (dort jetzt wie im Anschreiben ohne E-Mail-, Telefon- und Web-Zeilen). Wirkt auch für Gutachten, die schon beim Büro liegen; gespeichert wird nichts anders. Ein Komma im Firmennamen selbst („Müller, Meier & Partner GmbH“) teilt auch den Namen – wie in BerichtKit.
- **Entwurf erkannt:** Trägt die übergebene Word-Datei oben „ENTWURF – nicht versenden“ oder „ÜBUNG – kein echtes Gutachten“, steht an der Karte rot „Diese Datei ist ein Entwurf … – nicht versenden. Bitte beim Sachverständigen nachfragen.“ mit dem Knopf „Rückfrage …“ (Text vorbereitet). „Vorläufig – beruht auf einem vorläufigen Prüfbericht“: nur eine gelbe Zeile. BüroKit liest dafür nur die Kopfzeilen der Word-Datei (nicht die ganze Datei); ist sie nicht lesbar, steht nichts da. Nur bis zum Versand, keine Sperre.
- **Übung:** Läuft in der Projektzentrale die Übung „Lernen durch Machen“, zeigt BüroKit oben ein rotes Band „ÜBUNG – du arbeitest im Übungsordner. Deine echten Aufgaben siehst du nach „Übung beenden“ in der Projektzentrale.“ mit Link zur Projektzentrale. Die rote ÜBUNG-Zeile an den Karten entfällt dann (dort ist sie gewollt). BüroKit liest dafür nur den Eintrag der Projektzentrale im Browser, schreibt ihn nie und beendet die Übung nicht. Wer in BüroKit von Hand einen anderen Archivordner wählt, sieht das Band nicht mehr.
- **Daten:** kein neues Feld, kein neues Format; `buero-aufgaben.js` und `spektron-ordner.js` unverändert (byte-gleich mit der Projektzentrale); Rechnung wie 1.13.0. Alte Übergaben mit PDF-Pfad am Haken „PDF“ wie bisher.
- Tests: neu `tests/anschrift-zeilen.cjs` (gleich wie BerichtKit, BerichtKit daneben), `tests/kennzeilen.cjs` (Word-Dateien von BerichtKit, `tests/fixtures/kennzeilen`), `tests/bugrun-1.13.1-browser.cjs` (G1–G4, BüroKit 1.13.0 und die echte Projektzentrale daneben).

## Neu in 1.13.0 · 29.11.2026 (Nur das Neue seit der letzten Rechnung)

- **Umschaltung im Rechnungs-Schritt:** Gibt es zum Projekt schon eine Rechnung mit lesbaren Angaben aus BelegKit, steht oben **„Nur das Neue seit dieser Rechnung“ | „Alles“** – vorgewählt „Nur das Neue“. Die Tabelle zeigt je Position, was dazugekommen ist, daneben klein „jetzt 10, abgerechnet 6“ bzw. „neu“; **„① Neue Positionen kopieren“** kopiert genau das (Titel ohne neue Positionen entfallen, Titel 1 nennt nur die neuen Ortstermine). „Alles“ zeigt und kopiert alles wie bisher. Die Wahl gilt nur für die offene Karte und wird nicht gespeichert.
- **Zugeordnet wird über die Position selbst**, nicht über die Positionsnummer (die lässt sich in BelegKit ändern). Mengen werden genau gerechnet (0,7 Std., nicht 0,7000000000000002).
- **Übernachtungen und 3.002** sind immer „1 psch“ – das Neue steht beim Betrag („Betrag 95,00 € (1 Übernachtung mehr)“, „Betrag 50,50 € (35,50 € für 9 Seiten mehr, 13 Fotos mehr …; fester Anteil 15,00 € noch einmal enthalten)“). Der feste Anteil (Versand/Porto) kommt bei jeder Teilrechnung mit einer neuen Mitteilung noch einmal dazu und steht eigens da (reiner Nachtrag ohne neuen Bericht: kein fester Anteil, graue Zeile); er wird aus den BelegKit-Einstellungen gelesen – sind sie nicht lesbar, gelbe Zeile und Betrag ohne festen Anteil.
- **Weniger heißt Rückfrage, nicht Rechnung:** Was seit der Rechnung weniger geworden ist (z. B. Proben nachträglich storniert), kommt nie in die Kopie, sondern steht rot darunter mit „Rückfrage …“ und vorbereitetem Text. Ist nichts dazugekommen, steht das deutlich da, und der Kopierknopf ist aus. Seit der Rechnung stornierte Proben werden genannt.
- **Lieber kein Vergleich als ein falscher:** Ist bei einer früheren Rechnung keine Angabe aus BelegKit vermerkt, sind die Angaben nicht mehr lesbar, gab es eine frühere Übergabe ohne Rechnungs-Schritt, wurde eine schon abgerechnete Übergabe entfernt, ist eine neuere Mitteilung ohne diese abgerechnet oder wurde in BelegKit eine Position neu zugeordnet, zeigt BüroKit alles wie bisher und sagt gelb, warum.
- **Was einmal abgerechnet war, bleibt abgerechnet:** War eine Position in einer früheren Rechnung höher als in der letzten (das Weniger wurde ja nie kopiert), rechnet BüroKit mit dem höheren Wert und sagt es gelb – so wird nichts doppelt berechnet.
- **Frühere Rechnung mit Uhrzeit:** Die gelbe Zeile nennt die Angaben mit Uhrzeit und Namen („nach den Angaben vom 29.11.2026, 19:26 (Dr. Sebastian Test)“) – am selben Tag kann es mehrere geben.
- **Neuere Angaben zwischen Kopieren und Abhaken:** Wurde in diesem Fenster kopiert und hat BelegKit danach neue Angaben gespeichert, fragt „③ Rechnung geschrieben ✓“: „Hast du die Rechnung nach den Angaben vom … geschrieben?“ – „Ja“ vermerkt die Angaben, die beim Kopieren zu sehen waren (auch für mitgehakte frühere Mitteilungen), „Nein“ speichert nichts.
- **Zwei Fenster, Rechnung zurückgenommen (Lücken aus 1.12.0):** Wird die Rechnung, mit der frühere Mitteilungen mitgehakt wurden, in einem anderen Fenster zurückgenommen, sieht BüroKit vor dem Zurücksetzen jede frühere Mitteilung frisch nach. Eine inzwischen eigens abgerechnete bleibt abgerechnet und wird genannt; was nicht zurückgesetzt werden konnte, steht mit Namen da („weiter als abgerechnet“); wird eine fast gleichzeitig eigens abgerechnet, warnt BüroKit.
- **Daten:** kein neues Format, keine neue Datei, kein neuer Haken; `buero-aufgaben.js` unverändert (byte-gleich mit der Projektzentrale). BelegKit bleibt unverändert – BüroKit liest nur. Projekte ohne frühere Rechnung sehen genau aus wie bisher.
- Tests: `tests/abrechnung.cjs` mit vier von echtem BelegKit 1.17.2 gespeicherten Angaben (`tests/fixtures/vergleich`), neu `tests/rechnung-vergleich-browser.cjs` (u. a. echtes BüroKit 1.12.0 daneben).

## Neu in 1.12.0 · 29.11.2026 (Rechnung später – mit der nächsten Mitteilung)

- **Rechnung später:** Im Rechnungs-Schritt steht unter „③ Rechnung geschrieben ✓“ der Knopf **„Später – mit der nächsten Mitteilung“**. Nach einer kurzen Rückfrage wandert die Karte in die zugeklappte Gruppe **„Rechnung später (n)“** – sie ist nie weg. Die Kachel „Rechnung schreiben“ zählt diese Karten nicht; die Zahl im Fenstertitel bleibt wie bisher. „Doch jetzt abrechnen“ stellt sie mit einem Klick zurück.
- **Die nächste Mitteilung nimmt sie mit:** Kommt eine neuere Übergabe desselben Projekts, steht auf ihrer Karte „Diese Rechnung gilt auch für: 1. Mitteilung (später vorgemerkt am … von …)“, und die Später-Karte sagt „wartet auf die Rechnung der 2. Mitteilung“. Beim Abhaken fragt BüroKit einmal: „Ja, auch für die 1. Mitteilung“ (hakt sie mit eigenem Eintrag mit ab) · „Nein, nur diese Mitteilung“ (sie bleibt „später“) · „Abbrechen“. Vorher wird frisch gelesen; eine inzwischen geänderte frühere Mitteilung wird nicht mitgehakt und genannt.
- **Erinnerung nach 8 Wochen:** Kommt so lange keine weitere Mitteilung, rückt die Karte zurück nach „Rechnung schreiben“ mit gelber Zeile („… jetzt abrechnen oder wieder später?“). Nur beim Anzeigen gerechnet – es wird nichts geschrieben.
- **Frühere Rechnung:** Gibt es zum Projekt schon eine Rechnung (andere Übergabe mit Haken), steht im Rechnungs-Schritt gelb „Zu diesem Projekt gibt es schon eine Rechnung: 1. Mitteilung, vermerkt am … von …, nach den Angaben vom … – bitte nur abrechnen, was noch nicht berechnet ist“. Projekte mit einer einzigen Übergabe sehen aus wie bisher.
- **Zurücknehmen und gleichzeitiges Arbeiten** (Codex #19, unabhängiges Review): Wird die Rechnung des Trägers mit „rückgängig“ zurückgenommen, kommen die mit ihr abgehakten früheren Mitteilungen wieder auf „später“ (Rückfrage nennt sie, je ein eigener Eintrag). Hat eine Kollegin eine frühere Mitteilung abgerechnet, während die Rückfrage offen war, speichert „Ja“ nichts und warnt vor einer doppelten Rechnung. Wurde eine frühere Mitteilung in der Zeit auf „jetzt“ und wieder auf „später“ gestellt, nimmt das alte „Ja“ sie nicht mit: die aktuelle Rechnung wird vermerkt, die frühere bleibt unter „Rechnung später“, mit Hinweis zur Prüfung. Wird eine neuere Mitteilung ohne die vorgemerkte abgerechnet, sagt die Später-Karte das. Ist die Mitteilung selbst „später“ (nach der Erinnerung), bietet das Abhaken auch die älteren „später“-Mitteilungen an. Meldungen dazu bleiben drei Minuten stehen, auch wenn die Liste neu liest.
- **Daten:** kein neues Format, keine neue Haken-Art. „Später“ ist ein Rechnungs-Haken „nein“ mit `spaeter: true`, das Mit-Abhaken ein Rechnungs-Haken mit `mit: <Kennung>` (`buero-aufgaben.js`, byte-gleich in der Projektzentrale 1.59.0). Ältere Fenster zeigen eine „später“-Rechnung einfach weiter offen. Haken ohne die neuen Felder werden byte-gleich wie bisher geschrieben.
- Tests: neue Fälle in `tests/aufgaben.cjs` (u. a. gegen `buero-aufgaben.js` von 1.11.0 aus der Git-Historie), neu `tests/rechnung-spaeter-browser.cjs` (u. a. echtes BüroKit 1.11.0 daneben).

## Neu in 1.11.0 · 28.11.2026 (mehrere Mitteilungen)

- **Anschreiben zur richtigen Mitteilung:** Stehen in den BerichtKit-Angaben mehrere Einträge zur selben Word-Datei (neu gespeichert), nimmt das Anschreiben den neuesten – Datum und Anlagen passen dann zur zuletzt gespeicherten Fassung (bis 1.10.0: der erste).
- **Titel je Mitteilung:** Ab BerichtKit 1.28.0 trägt jeder Eintrag die Form des Brandberichts („Sanierungsvorschlag“/„Untersuchungsbericht“) seiner Mitteilung. Betreff und Einleitung nehmen diese; ohne den Eintrag wie bisher die des Projekts.
- Tests: neuer Fall in `tests/anschreiben.cjs`; ohne `titel` und mit einem Eintrag byte-gleich mit 1.10.0 (`tests/fixtures/anschreiben-1.10.0.js`).

## Neu in 1.10.0 · 20.11.2026 (Audit Lauf 3)

- **Liste bleibt aktuell:** Auch wenn ein Knopf in der Liste den Fokus hat (nach „Pfad kopieren“, „E-Mail-Adresse kopieren“, „In Word öffnen“), liest BüroKit jede Minute und beim Zurückkommen neu. Ausgesetzt wird nur, solange jemand im Datumsfeld tippt; der Fokus bleibt auf demselben Knopf.
- **Keine doppelte Rechnung:** Vor „① Positionen kopieren“ und vor „③ Rechnung geschrieben ✓“ liest BüroKit das Projekt frisch. Hat eine Kollegin die Rechnung schon geschrieben, steht das oben („Die Rechnung hat … schon geschrieben“) und es wird nichts kopiert bzw. gespeichert. „① Positionen kopieren“ setzt „Ich kümmere mich“, damit die anderen sehen, wer gerade abrechnet. Kümmert sich schon jemand anderes, fragt BüroKit vor dem Kopieren nach. Ist das Projekt in dem Moment nicht lesbar, bricht BüroKit ab statt mit dem alten Stand weiterzumachen. Prüfen und Speichern sind auf dem Laufwerk kein einzelner Schritt – klicken zwei Kolleginnen fast gleichzeitig, sieht BüroKit das direkt nach dem Speichern und warnt („… fast gleichzeitig … bitte absprechen“).
- **Rechnungskopf kopieren:** neuer Knopf neben ①: Anschrift des Auftraggebers (aus der Übergabe, ohne E-Mail), „Ihr Zeichen“ (Schaden-Nr.), „Unser Zeichen“ (Projekt-Nr.) und Objekt – zum Einfügen in MOS'aik.
- **Fälligkeit tippen:** gespeichert wird erst beim Verlassen des Felds oder mit Enter (vorher speicherte schon der erste getippte Teil). Ein Jahr außerhalb von „letztes Jahr bis in fünf Jahren“ wird nicht gespeichert.
- **Alte BelegKit-Angaben mit stornierten Proben:** Angaben aus BelegKit vor 1.17.0 rechneten stornierte Proben noch mit. Ist die LabelKit-Datei seitdem unverändert und hat stornierte Proben, gelten die Angaben als nicht aktuell („… rechnen stornierte Proben noch mit (P2 PAK) – bitte neue Angaben anfordern“).
- **Stornierte Proben im Rechnungsblock:** Neuere Angaben nennen die in LabelKit stornierten (nicht abgerechneten) Proben; hat eine davon laut ResultKit ein Laborergebnis (`_Ergebnisse.json`, Feld `storniertMitWert`, nur gelesen), steht das dabei. `_Ergebnisse.json` gehört nicht zu den Quellen der Angaben.
- **Korrektur beim Gegenlesen:** Ändert sich eine abgerechnete Mitteilung nach den Angaben, vergleicht BüroKit ihre Seitenzahl (Word: `docProps/app.xml`, PDF: gezählt) mit der abgerechneten. Nur eine andere Seitenzahl macht die Angaben veraltet; gleiche oder nicht sicher lesbare Seitenzahl → gelbe Zeile.
- Tests: `tests/kollegen-browser.cjs` (zwei Fenster), neue Fälle in `tests/abrechnung.cjs`; `tests/aufgaben.cjs` vergleicht `buero-aufgaben.js` jetzt auch von BüroKit aus byte-gleich mit der Projektzentrale (in CI Pflicht).

## Neu in 1.9.0 · 13.11.2026

- **Mitteilung und Anschreiben getrennt öffnen:** BüroKit liest den Ordner „Mitteilungen“ der offenen Gutachten und zeigt unter „Das geht mit“ den Bericht *und* die Anschreiben dieser Mitteilung, jedes mit „In Word öffnen“ und „Pfad kopieren“. Anschreiben gehören über die Nummer zur Mitteilung („Anschreiben 1. Mitteilung.docx“, „Anschreiben_2. Mitteilung_Auftraggeber.docx“), ohne Nummer über den Namen der Mitteilung.
- **Nennt eine Übergabe das Anschreiben statt der Mitteilung** (ältere Übergaben, Wahl von Hand), nimmt BüroKit die Mitteilung mit derselben Nummer – für Titel, „In Word öffnen“ beim Gegenlesen, „Word-Pfad kopieren“ und das Anschreiben. Ist sie nicht da, steht das in der Karte.
- **2., 3. Mitteilung …:** jede Karte zeigt ihre eigene Mitteilung mit ihren Anschreiben; die übrigen Mitteilungen des Projekts (mit ihren Anschreiben) stehen zugeklappt unter „Andere Mitteilungen in diesem Projekt“.
- Entwürfe (`_Entwurf`, Vorlage, Vorbereitung) und Word-Sperrdateien (`~$…`) zählen nicht; bei mehreren Fassungen derselben Nummer gilt die neueste. Gelesen wird höchstens einmal pro Minute je Projekt und sofort nach einem gespeicherten Anschreiben. Logik: `wordDateien` in `anschreiben.js`.

## Neu in 1.8.0 · 13.11.2026

- **Word-Dateien direkt öffnen:** „📝 In Word öffnen“ statt „Word-Pfad kopieren“ beim Gegenlesen, dazu „In Word öffnen“ neben „Pfad kopieren“ bei jeder Word-Datei im Versand-Schritt (Bericht, Word-Anlagen) und beim gespeicherten Anschreiben. Gleicher Weg wie „Bericht in Word öffnen“ in LexiKit: ein `ms-word:ofe|u|file:///…`-Link auf den Windows-Pfad aus „Mehr … › Pfad im Explorer“ (zum Bearbeiten, damit Korrekturen beim Gegenlesen gehen). Edge fragt beim ersten Mal „Word öffnen?“ – „Immer zulassen“ anhaken.
- Der Klick kopiert zusätzlich den Pfad – falls Word nicht aufgeht, geht es wie bisher mit Einfügen weiter.
- **„Pfad kopieren“ bleibt** für Outlook (Datei anfügen → Dateiname einfügen), ebenso „Projektordner-Pfad kopieren“ und „Word-Pfad kopieren“ unter den Unterlagen. Ordner öffnet der Browser nicht direkt.

## Neu in 1.7.0 · 05.11.2026

- **Anschreiben zur Mitteilung:** Im Versand-Schritt hat jeder Empfänger „📄 Anschreiben“. Ein einseitiger Brief mit Logo und Firmenkopf (wie das Deckblatt der Berichte), Anschriftfeld für den Fensterumschlag (DIN 5008 Form B), Infoblock (Ihr Zeichen = Schaden-Nr. beim Auftraggeber, sonst „Schaden-Nr.“; Unser Zeichen; Ansprechpartner; Datum), Betreff je Berichtsart, Text, Unterschrift (Bild aus `_Spektron-Unterschriften`, sonst Linie) und Anlagenliste.
  - Vorbelegt aus `_Projekt.json`, `_BerichtKit.json` (Berichtsart, Nr./Datum der Mitteilung, Anlagen), `_Spektron-BerichtKit.json` und der Mitarbeiterliste – alles nur gelesen. Anschrift, Anrede, Betreff, Text und Unterschrift sind vor dem Speichern änderbar.
  - Anrede aus „z. Hd. Frau/Herrn …“, sonst „Sehr geehrte Damen und Herren“.
  - „Eine Ausfertigung haben wir … übersandt.“ nennt die übrigen Empfänger des Verteilers – ohne den Adressaten und ohne Doppelte (gleiche E-Mail oder gleicher Name, z. B. VN beauftragt selbst). Niemand sonst → Satz entfällt.
  - „Word speichern“ legt `Anschreiben_<Mitteilung>_<Empfänger>.docx` in „Mitteilungen“ ab (vorhanden → ersetzen oder daneben). Der Name beginnt bewusst nicht mit „1. Mitteilung“, damit die Suite das Anschreiben nie für den Bericht hält. „E-Mail-Text kopieren“ und „Betreff kopieren“ liefern denselben Inhalt für die E-Mail.
  - Texte stehen an einer Stelle: `TEXTE` in `anschreiben.js`. Word-Baustein und Logo wie in BerichtKit (`vendor/docx.iife.js`, `assets/logo-schiffers.*`), nur beim ersten Anschreiben geladen.

## Neu in 1.6.0 · 05.11.2026 – einfache Oberfläche für die Bürokräfte

- Kopf mit Begrüßung („Guten Morgen, Nadine“) und Datum, „aktualisiert … · läuft von selbst“ und ein Knopf **„Mehr …“** (Jetzt neu laden, Kürzel wählen, Pfad im Explorer, Handbuch, Fehler oder Wunsch melden, Archivordner wechseln, Version).
- **Kürzel einmal wählen** – BüroKit fragt beim ersten Start, danach nur noch unter „Mehr …“.
- **Fünf Zähl-Kacheln** (überfällig · heute · später · Rechnung schreiben · diese Woche erledigt), Klick springt zur Gruppe; Zahl der fälligen Aufgaben im Fenstertitel („(3) BüroKit“) für die Taskleiste.
- **Karten:** Farbstreifen je Gruppe, **Schritt-Leiste** Gegenlesen → PDF → Versand → Rechnung (✓ / jetzt / später; Klick setzt einen Haken oder nimmt ihn nach Rückfrage zurück) und **ein großer Knopf für den nächsten Handgriff** („Gegengelesen ✓“ mit „Word-Pfad kopieren“, „PDF ist gemacht ✓“, „Weiter versenden (2 offen) →“, „Rechnung schreiben →“, bei eigenen Aufgaben „✓ Erledigt“). Titel aus der Word-Datei („1. Mitteilung“) statt „Gutachten“. Badges „neu“ (seit dem letzten Öffnen), „für dich“, „per Post“.
- **Rückfrage steht in der Karte** („Wartet auf Antwort: …“) mit „Antwort eintragen“.
- **Details je Schritt:** Versand = links „Das geht mit“ (Bericht + Anlagen, Pfad kopieren), rechts „An wen“ mit großem „Versandt ✓“ je Empfänger, E-Mail-Adresse/Anschrift kopieren; Rechnung = Anleitung in drei Schritten, Positionen, „① Positionen kopieren“ und „③ Rechnung geschrieben ✓“ (Warnung bei geändertem Stand wie bisher).
- **Volle Windows-Pfade** zum Einfügen in Outlook („Datei anfügen → Diesen PC durchsuchen → Dateiname“) und Explorer. Der Browser kennt nur den Ordnernamen – der Archivordner im Explorer wird einmal unter „Mehr …“ › „Pfad im Explorer“ eingestellt (vorbelegt `C:\Daten\<Archivordner>`).
- Daten, Dateien und Haken unverändert: `buero-aufgaben.js` und `buero-abrechnung.js` sind nicht angefasst, die Projektzentrale sieht alles wie bisher.

## Neu in 1.5.1 · 30.10.2026

- Gemeinsames Modul spektron-ordner.js: neuer Bereich „BerichtKit“ (Angaben zum Bericht in „_Spektron/BerichtKit“); sonst unverändert.

## Neu in 1.5.0 · 29.10.2026

- **Projekte mit Umlauten im Ordnernamen** (Prüfbericht 29.10.): BüroKit merkt sich die echte Schreibweise des Projektordners. Bisher konnte ein Projekt gelistet sein, sich aber nicht öffnen lassen („nicht gefunden“), wenn der Ordner auf dem Laufwerk in einer anderen Unicode-Form gespeichert ist (gemeinsames Modul `buero-aufgaben.js`, gleich in der Projektzentrale 1.35).
- Abrechnung: Hinweise nennen beide Orte – die Daten liegen in `_Spektron/BelegKit` (ältere Projekte: „Abrechnung“), die CSV für Excel immer in „Abrechnung“.

## Neu in 1.4.1 · 29.10.2026

- Gemeinsames Modul spektron-ordner.js: Beim Umzug und bei der Ortswahl zählen in „Abrechnung“ nur noch die Dateien, die BelegKit selbst schreibt (Aufwand_<Kürzel>.json, _Abrechnung.json, <Nr>_Aufwand_<Datum>.json, _BelegKit_Sicherungen) – andere JSON dort bleiben liegen.

## Neu in 1.4.0 · 28.10.2026

- **Spektron-Ordner ist da:** Neue Projekte (ab 26.0560) und per Projektzentrale umgezogene Projekte haben Aufgaben und Haken jetzt unter `_Spektron/Buero`, die BelegKit-Stände unter `_Spektron/BelegKit`. Noch nicht umgezogene Projekte werden weiter am bisherigen Ort gelesen und geschrieben (`spektron-ordner.js`, Umstellung aktiv).

## Neu in 1.3.0 · 28.10.2026

- **Vorbereitung „Spektron-Ordner“:** Die App-Daten eines Projekts ziehen später in den Unterordner `_Spektron` (`_Buero` → `_Spektron/Buero`, BelegKit-Dateien → `_Spektron/BelegKit`). BüroKit liest und schreibt Aufgaben und Haken und liest die Abrechnung jetzt über `spektron-ordner.js`; gespeicherte BelegKit-Stände bleiben auch nach dem Umzug prüfbar. Bis zum Umzug ändert sich nichts.

## Neu in 1.2.0 · 28.10.2026

- **Je Person** unter „Abrechnung“ (zugeklappt): Stunden Ortstermin/Bericht als Sachverständiger bzw. Probenehmer, km, Spesen, Übernachtungen und Ortstermine je Kürzel, mit Summe – direkt aus den Zeitdateien `Abrechnung/Aufwand_<Kürzel>.json` (nur lesen). Nur in BüroKit; in den anderen Apps sieht jeder nur seine eigenen Zeiten. Einträge, die keine Zahl sind, stehen als „unklar“ daneben.

## Neu in 1.1.0 · 28.10.2026

- **Rechnung** als eigener Haken am Gutachten. Nach dem Versand wandert das Gutachten in die Gruppe „Versandt – Rechnung schreiben“; erledigt ist es erst mit dem Rechnungs-Haken. Frühere Übergaben (Projektzentrale bis 1.27) bleiben ohne Rechnungsschritt.
- **Abrechnung** unter „mehr“: die Positionen aus dem neuesten BelegKit-Stand (`Abrechnung/<Nr>_Aufwand_<Datum>.json`, „💾 Stand speichern“ in BelegKit) mit Menge und Einheit – „⧉ Positionen kopieren“ wie in BelegKit. BüroKit prüft dabei die Quellen des Stands (Zeiten aller Kollegen, LabelKit-Proben, Berichte, Fotos, Einstellungen) gegen die gespeicherten Prüfsummen und warnt, wenn sich seitdem etwas geändert hat; dann per Rückfrage einen neuen Stand anfordern. Gezeigt werden nur die Rechnungspositionen, keine Stunden einzelner Kollegen.
- **Anlagen**: Was mit dem Gutachten mitgeschickt werden muss, steht an der Aufgabe (aus der Projektzentrale „Ans Büro“, ab 1.30), Pfade zum Kopieren.
- Beim Haken „Rechnung“ wird vermerkt, nach welchem Stand abgerechnet wurde. Kein Stand oder ein veralteter: Rückfrage vor dem Haken.

## Neu in 1.0.1 · 27.10.2026

- Frühere Büroübergaben (Projektzentrale bis 1.27) mit mehreren neuen Fassungen: Die Änderungen werden jetzt in zeitlicher Reihenfolge gelesen. Vorher konnte je nach Dateisystem eine ältere Word-Datei (samt Empfängern und Hinweis) als aktuelle erscheinen. Gemeinsames Modul `buero-aufgaben.js` – byte-gleich in der Projektzentrale.

## So geht's

1. Einmal den **Archivordner** wählen (der Ordner mit allen Projektordnern, z. B. „Mosaik Archivordner“) und das eigene **Kürzel**. Der Browser merkt sich beides.
2. Oben zeigen die Kacheln, was heute dran ist. Jede Karte hat **einen großen Knopf** für den nächsten Handgriff.
3. **Gegenlesen:** „📝 In Word öffnen“ (beim ersten Mal in Edge „Immer zulassen“), lesen und korrigieren, dann „Gegengelesen ✓“. **PDF:** in Word als PDF speichern, dann „PDF ist gemacht ✓“.
4. **Versand:** „Jetzt versenden →“ zeigt, was mitgeht (Pfade kopieren) und an wen. Je Empfänger „📄 Anschreiben“ (Word speichern, E-Mail-Text kopieren), versenden, dann „Versandt ✓“.
5. **Rechnung:** „① Positionen kopieren“ (und „Rechnungskopf kopieren“), im Rechnungsprogramm einfügen, „③ Rechnung geschrieben ✓“. Die Projektzentrale zeigt dann „abgerechnet“.
6. Versehen? Auf den Schritt in der Leiste klicken nimmt den Haken (nach Rückfrage) zurück. „Details“ hat Rückfrage, „Ich kümmere mich“, Fälligkeit, Entfernen und den Verlauf.
7. **„＋ Neue Aufgabe“** legt eine eigene Aufgabe zu einem Projekt an (z. B. „Laborrechnung prüfen“), mit Fälligkeit und für wen.

Gutachten kommen aus der **Projektzentrale** („Ans Büro übergeben“). Rückfragen sieht der Sachverständige dort am Projekt und kann sie dort beantworten.

## Gespeichert wird

Je Projekt im Ordner `_Spektron/Buero` (ältere Projekte: `_Buero`), ohne zentrale Datei und ohne Server. Anschreiben landen als Word-Datei in „Mitteilungen“.

```text
<Archiv>/<JJ.Nummer Ort Kürzel>/_Buero/aufgaben/<id>.json   eine Aufgabe
<Archiv>/<JJ.Nummer Ort Kürzel>/_Buero/vermerke/<id>.json   ein Haken (oder sein Zurücknehmen)
```

Jede Datei wird einmal geschrieben und nie geändert – zwei Kollegen können sich nichts überschreiben. Der Stand eines Schritts ist der neueste Vermerk dazu. Frühere Büroübergaben der Projektzentrale (bis 1.27, `_Buero/<Auftrags-UUID>/`) werden mitgelesen und wie Aufgaben gezeigt.

Das Datenmodul `buero-aufgaben.js` ist in BüroKit und Projektzentrale byte-gleich. `buero-abrechnung.js` (nur BüroKit) liest den BelegKit-Stand und die Zeitdateien und schreibt nie in „Abrechnung“.

## Tests

```sh
node tests/aufgaben.cjs                    # Datenmodul gegen echte temporäre Ordner (+ byte-gleich mit ../projektzentrale)
node tests/abrechnung.cjs                  # BelegKit-Stand lesen, Quellen vergleichen, Kopierformat, je Person
node tests/anschreiben.cjs                 # Anschreiben: Verteiler-Satz ohne Doppelung, Anrede, Texte, echte Word-Datei
node tests/anschrift-zeilen.cjs             # 1.13.1: Anschrift in einer Zeile teilen wie BerichtKit (+ gleich mit ../berichtkit)
node tests/kennzeilen.cjs                  # 1.13.1: ENTWURF/ÜBUNG/Vorläufig im Kopf der Word-Datei
node tests/buerokit-browser.cjs chromium   # Oberfläche im echten Browser (Playwright)
node tests/kollegen-browser.cjs chromium   # zwei Büro-Fenster: Aktualisieren, doppelte Rechnung, Fälligkeit tippen
node tests/bugrun-1.13.1-browser.cjs chromium  # 1.13.1: PDF beim Versand, Anschrift, Entwurf, Übungsband (+ ../projektzentrale)
```
