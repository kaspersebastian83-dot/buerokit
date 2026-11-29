// 1.13.0 „Nur das Neue seit der letzten Rechnung“ im echten Browser (OPFS, erfundene Daten). Angaben = die vier von echtem BelegKit 1.17.2
// gespeicherten Testdateien (tests/fixtures/vergleich; für weitere Projekte nur der Projektname ersetzt), feste Sätze in den BelegKit-Einstellungen.
//  A. zwei Übergaben, 1. nach Angaben 1 abgerechnet, Angaben 2 neuer → „Nur das Neue“ vorgewählt, Tabelle und Kopie (Plan F3);
//     „Alles“ zeigt und kopiert byte-gleich wie echtes BüroKit 1.12.0 (Git-Historie, gleiche Adresse); Umschalten schreibt nichts
//  B. 1. nach Angaben 3 abgerechnet, Angaben 4 neuer → „weniger“ rot, nicht kopiert, Rückfrage vorbereitet; Stunden ohne neuen Termin gelb
//  C. „nichts dazugekommen“: gleiche Mengen (Angaben 3 gegen 2) und gleiche Datei – Kopierknopf aus, Rückfrage vorbereitet
//  D. frühere Rechnung ohne Angaben → keine Umschaltung, gelbe Zeile mit Grund, Kopie = alles
//  E. eine Übergabe bzw. zwei Übergaben ohne Rechnung → Rechnungs-Schritt wie 1.12.0, Öffnen/Aufklappen schreibt keine Datei
//  F. V9: Angaben zwischen ① und ③ neu gespeichert → Rückfrage; „Ja“ vermerkt die gezeigte Datei, „Nein“ speichert nichts
//  G. Träger mit mitgehakter früherer („später“) + V9: beide Vermerke mit der gezeigten Datei
//  H. Angaben der früheren Rechnung nicht mehr lesbar → keine Umschaltung, gelbe Zeile
//  I. (Review) zwischen ① und ③ wird bei einer anderen Mitteilung eine Rechnung vermerkt → Rückfrage vor dem Speichern
//  J. neuere Angaben unlesbar → kein Vergleich (nicht „nichts dazugekommen“)
//  K. (Review M1) entfernte, schon abgerechnete Übergabe → kein Vergleich; L. (Review M2) neuere Übergabe ohne diese abgerechnet → kein Vergleich
//  M. (Review M4) drei Rechnungen: in der 2. weniger (nicht kopiert), jetzt wieder mehr → nichts doppelt
// node tests/rechnung-vergleich-browser.cjs [chromium]   (braucht die Git-Historie bis 1.12.0, in CI fetch-depth 0)
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), http = require('node:http'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.join(__dirname, '..'), browserName = process.argv[2] || 'chromium', STAND_1_12 = 'ae796a5';
const FIX = path.join(__dirname, 'fixtures', 'vergleich');
const fixture = n => fs.readFileSync(path.join(FIX, `26-0990_Aufwand_2026-11-29${n}.json`), 'utf8');
let browser, server, altRoot = '';
(async () => {
  try{
    altRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'buerokit-1.12.0-'));
    execFileSync('sh', ['-c', `git -C "${root}" archive ${STAND_1_12} | tar -x -C "${altRoot}"`]);
  }catch(e){ if (process.env.GIT_HISTORIE_PFLICHT) throw Error('BüroKit 1.12.0 nicht aus der Git-Historie: ' + e.message); altRoot = ''; console.log('(BüroKit 1.12.0 nicht in der Git-Historie – Vergleich übersprungen)'); }
  server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const [base, rel] = u.startsWith('/alt/') && altRoot ? [altRoot, u.slice(5)] : u.startsWith('/neu/') ? [root, u.slice(5)] : [null, ''];
    const file = base && path.join(base, rel || 'index.html');
    if (!file || !file.startsWith(base + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'text/javascript' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = p => `http://127.0.0.1:${server.address().port}${p}`;
  browser = await playwright[browserName].launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  await ctx.addInitScript(() => {
    try{ localStorage.setItem('buerokit-ich', 'Nad'); }catch(e){}
    window.showDirectoryPicker = async () => navigator.storage.getDirectory();
    window.__kopien = []; try{ Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.__kopien.push(t); } }, configurable: true }); }catch(e){}
  });
  const errors = [], dialoge = [];
  const seite = async p => { const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(p + ': ' + e.message)); pg.on('dialog', d => { dialoge.push(d.message()); d.accept(); }); await pg.goto(url(p)); return pg; };
  const ok = s => console.log(`OK ${browserName}: ${s}`);
  const page = await seite('/neu/index.html');
  await page.waitForFunction(() => window.BueroAufgaben);

  // ---------- erfundene Projekte ----------
  const anlegen = (name, o) => page.evaluate(async ([name, o]) => {
    const B = window.BueroAufgaben, r = await navigator.storage.getDirectory();
    const put = async (d, n, t) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
    await put(r, '_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Nad', appKuerzel: 'Nad', name: 'Nadine Test', aktiv: true }, { ordnerKuerzel: 'Ka', appKuerzel: 'SK', name: 'Dr. Sebastian Test', aktiv: true }] }));
    await put(r, '_AufwandKit-Einstellungen.json', JSON.stringify({ format: 'aufwandkit-einstellungen', version: 1, saetze: { seite: '2,50', foto: '1,00', pauschale: '15,00' } }));
    const p = await r.getDirectoryHandle(name, { create: true }), nr = name.slice(0, 7), ids = [];
    const m = await p.getDirectoryHandle('Mitteilungen', { create: true });
    for (let i = 1; i <= o.n; i++){
      await put(m, `${i}._Mitteilung_${nr}.docx`, 'Synthetic placeholder');
      const a = await B.aufgabeAnlegen(p, { art: 'gutachten', titel: 'Gutachten', von: 'SK', word: `Mitteilungen/${i}._Mitteilung_${nr}.docx`,
        empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: 'Muster Versicherung AG\nMusterweg 5' }], anlagen: [] });
      ids.push(a.id);
      for (const s of ['gegenlesen', 'pdf']) await B.vermerken(p, { aufgabe: a.id, schritt: s, von: 'Nad' });
      await B.vermerken(p, { aufgabe: a.id, schritt: 'versand', empfaenger: a.empfaenger[0].id, von: 'Nad', datum: '2026-11-29' });
      await new Promise(res => setTimeout(res, 15));
    }
    const bk = await (await p.getDirectoryHandle('_Spektron', { create: true })).getDirectoryHandle('BelegKit', { create: true });
    for (const [datei, text] of Object.entries(o.staende || {})) await put(bk, datei, text);
    for (const x of o.rechnung || []){ await B.vermerken(p, { aufgabe: ids[x.i], schritt: 'rechnung', wert: true, von: 'Nad', ...(x.stand ? { stand: x.stand } : {}) }); await new Promise(res => setTimeout(res, 15)); }
    return ids;
  }, [name, o]);
  const nrDatei = (name, n) => `${name.slice(0, 7).replace('.', '-')}_Aufwand_2026-11-29${n}.json`;
  /** Angaben 1–4 für ein Projekt: für 26.0990 die Testdateien unverändert, sonst nur Projektname und Dateiname ersetzt */
  const staende = (name, liste) => Object.fromEntries(liste.map(n => [nrDatei(name, n), name.startsWith('26.0990') ? fixture(n) : fixture(n).replace('"projekt": "26.0990 Vergleich Ka"', JSON.stringify('projekt') + ': ' + JSON.stringify(name))]));
  const handVermerk = (name, o) => page.evaluate(async ([name, o]) => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name), id = crypto.randomUUID();
    const v = await (await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('Buero')).getDirectoryHandle('vermerke');
    const w = await (await v.getFileHandle(id + '.json', { create: true })).createWritable();
    await w.write(JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'vermerk', id, zeit: new Date().toISOString(), von: 'Nad', ...o }, null, 1) + '\n'); await w.close();
  }, [name, o]);
  const schreibeStand = (name, datei, text) => page.evaluate(async ([name, datei, text]) => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name), bk = await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('BelegKit');
    const w = await (await bk.getFileHandle(datei, { create: true })).createWritable(); await w.write(text); await w.close();
  }, [name, datei, text]);
  const dateien = (name, pg = page) => pg.evaluate(async name => {
    const out = {}, p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name);
    const lauf = async (d, pre) => { for await (const [n, h] of d.entries()){ if (h.kind === 'directory') await lauf(h, pre + n + '/'); else { const f = await h.getFile(); out[pre + n] = [f.size, f.lastModified, await f.text()]; } } };
    await lauf(p, ''); return out;
  }, name);
  const vermerke = async name => Object.entries(await dateien(name)).filter(([k]) => /^(_Buero|_Spektron\/Buero)\/vermerke\//.test(k)).map(([, t]) => JSON.parse(t[2])).sort((a, b) => a.zeit.localeCompare(b.zeit));
  const fertig = (pg = page) => pg.waitForFunction(() => !document.querySelector('#liste button[data-s]:disabled, #liste button[data-akt]:disabled'));
  const karte = (gruppe, text, pg = page) => pg.locator(`${gruppe} .karte`).filter({ has: pg.locator('.titel, .nr', { hasText: text }) });
  const aufklappen = async (k, pg = page) => { if (!(await k.locator('.ausklapp').count())) await k.locator('button[data-mehr]').first().click(); await k.locator('.block .aktionen, .block .ampel').first().waitFor();
    await pg.waitForFunction(() => !/werden gelesen/.test(document.getElementById('liste').textContent)); await pg.waitForTimeout(150); };
  const kopien = (pg = page) => pg.evaluate(() => window.__kopien.slice());
  /** ① klicken und warten, bis kopiert ist (und „Ich kümmere mich“ gespeichert) → kopierter Text */
  const kopiere = async (k, pg = page) => { const n = (await kopien(pg)).length; await k.locator('[data-abr-kopie]').click(); await pg.waitForFunction(n => window.__kopien.length > n, n); await fertig(pg); await pg.waitForTimeout(250); return (await kopien(pg)).at(-1); };
  const text = async l => (await l.innerText()).replace(/\s+/g, ' ').trim();

  const A = '26.0990 Vergleich Ka', Bp = '26.0991 Weniger Ka', C = '26.0992 Nichts Ka', C2 = '26.0993 Gleich Ka', D = '26.0994 Ohne Ka', E1 = '26.0995 Einmal Ka', E2 = '26.0996 Offen Ka',
    F = '26.0997 Kopiert Ka', F2 = '26.0998 Nein Ka', G = '26.0999 Traeger Ka', H = '26.0989 Weg Ka', I = '26.0988 Dazwischen Ka', J = '26.0987 Kaputt Ka', Kp = '26.0986 Entfernt Ka', L = '26.0985 Spaeter Ka', M = '26.0984 Drei Ka';
  await anlegen(A, { n: 2, staende: staende(A, ['', '_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(A, '') }] });
  await anlegen(Bp, { n: 2, staende: staende(Bp, ['_3', '_4']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(Bp, '_3') }] });
  await anlegen(C, { n: 2, staende: staende(C, ['_2', '_3']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(C, '_2') }] });
  await anlegen(C2, { n: 2, staende: staende(C2, ['_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(C2, '_2') }] });
  await anlegen(D, { n: 2, staende: staende(D, ['', '_2']), rechnung: [{ i: 0 }] });
  await anlegen(E1, { n: 1, staende: staende(E1, ['', '_2']) });
  await anlegen(E2, { n: 2, staende: staende(E2, ['', '_2']) });
  await anlegen(F, { n: 2, staende: staende(F, ['', '_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(F, '') }] });
  await anlegen(F2, { n: 2, staende: staende(F2, ['', '_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(F2, '') }] });
  const [g1, g2, g3] = await anlegen(G, { n: 3, staende: staende(G, ['', '_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(G, '') }] });
  await handVermerk(G, { aufgabe: g2, schritt: 'rechnung', wert: false, spaeter: true });
  await anlegen(H, { n: 2, staende: staende(H, ['_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(H, '') }] });
  const [, i2] = await anlegen(I, { n: 3, staende: staende(I, ['', '_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(I, '') }] });
  const [, k2] = await anlegen(Kp, { n: 3, staende: staende(Kp, ['', '_2']), rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(Kp, '') }, { i: 1, stand: 'Abrechnung/' + nrDatei(Kp, '_2') }] });
  await page.evaluate(async ([name, id]) => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name);
    await window.BueroAufgaben.vermerken(p, { aufgabe: id, schritt: 'geloescht', von: 'Nad' }); }, [Kp, k2]);
  const [l1] = await anlegen(L, { n: 2, staende: staende(L, ['', '_2']), rechnung: [{ i: 1, stand: 'Abrechnung/' + nrDatei(L, '_2') }] });
  await handVermerk(L, { aufgabe: l1, schritt: 'rechnung', wert: false, spaeter: true });
  const fuenf = JSON.parse(staende(M, ['_4'])[nrDatei(M, '_4')]); fuenf.titel[1].zeilen.find(z => z.key === 'lab-chlorid-wisch').menge = 6; fuenf.erstellt = new Date().toISOString();
  await anlegen(M, { n: 3, staende: { ...staende(M, ['_3', '_4']), [nrDatei(M, '_5')]: JSON.stringify(fuenf) }, rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(M, '_3') }, { i: 1, stand: 'Abrechnung/' + nrDatei(M, '_4') }] });
  await anlegen(J, { n: 2, staende: { ...staende(J, ['']), [nrDatei(J, '_2')]: '{kaputt' }, rechnung: [{ i: 0, stand: 'Abrechnung/' + nrDatei(J, '') }] });

  await page.locator('#btnArchiv2').click();
  await page.locator('.karte').first().waitFor();
  await page.waitForTimeout(400);

  // ---------- A ----------
  const vorherA = await dateien(A);
  const kA = karte('section.rechnung', '2._Mitteilung_26.0990');
  await aufklappen(kA);
  await kA.locator('[data-umschalt]').waitFor();
  assert.deepEqual(await kA.locator('[data-umschalt] button').allInnerTexts(), ['Nur das Neue seit dieser Rechnung', 'Alles']);
  assert.equal(await kA.locator('[data-vergleich="neu"]').getAttribute('aria-pressed'), 'true', 'vorgewählt: Nur das Neue');
  assert.match(await text(kA.locator('[data-fruehere]')), /^Zu diesem Projekt gibt es schon eine Rechnung: 1\. Mitteilung, vermerkt am \d\d\.\d\d\.\d{4} von Nadine Test, nach den Angaben vom 29\.11\.2026, \d\d:\d\d \(Dr\. Sebastian Test\)\.$/, 'V12 Uhrzeit und Name, ohne Schlusssatz');
  const tabA = await kA.locator('table[data-nur-neu]').innerText();
  const zeilenA = tabA.split('\n').map(z => z.split('\t').map(x => x.trim()));
  assert.deepEqual(zeilenA.filter(z => /^\d/.test(z[0])).map(z => [z[0], z[2], z[3]]), [['1.007', '4', 'Std.'], ['1.006', '3,5', 'Std.'], ['1.004', '140', 'km'], ['1.005', '1', 'Tage'], ['1.002', '1', 'psch'],
    ['2.001', '3', ''], ['2.010', '1', ''], ['3.001', '5', 'Std.'], ['3.002', '1', 'psch']]);
  assert.match(tabA, /Sachverständiger jetzt 10, abgerechnet 6/); assert.match(tabA, /Asbestanalyse\(n\) neu/);
  assert.match(tabA, /Übernachtungen Betrag 95,00 € \(1 Übernachtung mehr\)/);
  assert.match(tabA, /Betrag 50,50 € \(35,50 € für 9 Seiten mehr, 13 Fotos mehr, neu: 2\. Mitteilung; fester Anteil 15,00 € noch einmal enthalten\)/);
  assert.match(tabA, /chemischen Untersuchungen am 02\.10\.2026 – Zeitaufwand/);
  assert.match(await text(kA.locator('[data-storno-neu]')), /^Seit der Rechnung in LabelKit storniert: P3 PAK/);
  assert.match((await kA.locator('[data-vergleich-hinweis]').allInnerTexts()).join('\n'), /Positionsnummer von „Probenehmer“.*ohne → „3\.003“/);
  assert.equal(await kA.locator('[data-weniger]').count(), 0);
  assert.equal(await kA.locator('[data-abr-kopie]').innerText(), '① Neue Positionen kopieren');
  const kopieNeuA = await kopiere(kA);
  assert.equal(kopieNeuA, 'Position\tText\tMenge\tEinheit\r\n'
    + 'Titel 1\tAufsuchen der Schadenstelle mit Probenahme zur Durchführung der erforderlichen chemischen Untersuchungen am 02.10.2026 – Zeitaufwand\t\t\r\n'
    + '1.007\tSachverständiger\t4\tStd.\r\n1.006\tProbenehmer\t3,5\tStd.\r\n1.004\tFahrkosten\t140\tkm\r\n1.005\tTagesspesen\t1\tTage\r\n1.002\tÜbernachtungen\t1\tpsch\r\n'
    + 'Titel 2\tUntersuchung der am Schadenort genommenen Proben einschl. Labornebenkosten\t\t\r\n2.001\tAnalyse(n) auf PAK n. EPA\t3\t\r\n2.010\tAsbestanalyse(n)\t1\t\r\n'
    + 'Titel 3\tAuswertung der Untersuchungsergebnisse sowie Ausarbeitung und Anfertigung eines Sanierungsvorschlags und eines Untersuchungsberichtes\t\t\r\n'
    + '3.001\tSachverständiger\t5\tStd.\r\n3.002\tSchreib-, Versand- und Nebenkosten, Fotos etc.\t1\tpsch\r\n');
  const vA = await vermerke(A);
  assert.equal(vA.at(-1).schritt, 'uebernommen', 'Kopieren setzt wie bisher „Ich kümmere mich“');
  // „Alles“: wie 1.12.0
  const vorUm = await dateien(A);
  await kA.locator('[data-vergleich="alles"]').click();
  await kA.locator('[data-vergleich="alles"][aria-pressed="true"]').waitFor();
  assert.match(await text(kA.locator('[data-fruehere]')), /Die Positionen unten sind das ganze Projekt – bitte nur abrechnen, was noch nicht berechnet ist\.$/);
  assert.equal(await kA.locator('[data-abr-kopie]').innerText(), '① Positionen kopieren');
  const tabAlles = await kA.locator('table.abr').first().innerText();
  const kopieAlles = await kopiere(kA);
  await kA.locator('[data-vergleich="neu"]').click(); await kA.locator('table[data-nur-neu]').waitFor();
  assert.deepEqual(await dateien(A), vorUm, 'Umschalten schreibt keine Datei');
  if (altRoot){
    const alt = await seite('/alt/index.html');
    await alt.locator('.karte').first().waitFor(); await alt.waitForTimeout(400);
    assert.match(await alt.locator('#menueVersion').innerText(), /1\.12\.0/);
    const kAlt = karte('section.rechnung', '2._Mitteilung_26.0990', alt);
    await aufklappen(kAlt, alt);
    assert.equal(await kAlt.locator('table.abr').first().innerText(), tabAlles, '„Alles“: Tabelle wie 1.12.0');
    assert.equal(await kopiere(kAlt, alt), kopieAlles, '„Alles“: Kopie byte-gleich wie 1.12.0');
    await alt.close();
  } else assert.match(kopieAlles, /^Position\tText\tMenge\tEinheit\r\nTitel 1\t[^\n]*am 14\.08\. und 02\.10\.2026/);
  assert.notDeepEqual(Object.keys(vorherA), [], 'Projekt gelesen');
  ok('A: „Nur das Neue“ vorgewählt – Tabelle und Kopie wie Plan F3; „Alles“ wie BüroKit 1.12.0; Umschalten schreibt nichts');

  // Zuklappen und wieder öffnen: wieder „Nur das Neue“
  await kA.locator('[data-vergleich="alles"]').click(); await kA.locator('[data-vergleich="alles"][aria-pressed="true"]').waitFor();
  await kA.locator('button[data-mehr]').first().click(); await page.waitForTimeout(100); await aufklappen(kA);
  assert.equal(await kA.locator('[data-vergleich="neu"]').getAttribute('aria-pressed'), 'true', 'nicht gespeichert: beim nächsten Öffnen wieder „Nur das Neue“');

  // ---------- B ----------
  const kB = karte('section.rechnung', '2._Mitteilung_26.0991');
  await aufklappen(kB);
  await kB.locator('[data-weniger]').waitFor();
  assert.match(await text(kB.locator('[data-weniger]')), /^Weniger als in der Rechnung vom \d\d\.\d\d\.\d{4} \(1\. Mitteilung\) – nicht kopiert: Chloridanalyse\(n\) \(Wischproben\): jetzt 4, abgerechnet 6\. Bitte mit Dr\. Sebastian Test klären \(Gutschrift\?\)\. Rückfrage …$/);
  assert.match(await kB.locator('[data-weniger] [data-akt="frage"]').getAttribute('data-vorgabe'), /^Zur 2\. Mitteilung: Seit der Rechnung vom \d\d\.\d\d\.\d{4} \(1\. Mitteilung\) ist in BelegKit weniger geworden – Chloridanalyse\(n\) \(Wischproben\): jetzt 4, abgerechnet 6\. Gutschrift oder Fehler\?/);
  assert.ok((await kB.locator('[data-vergleich-hinweis]').allInnerTexts()).some(t => /^Fahrt, Spesen oder Übernachtung ohne neuen Ortstermin – Nachtrag\?/.test(t)), 'V8 (nur km neu)');
  const kopieB = await kopiere(kB);
  assert.doesNotMatch(kopieB, /Chlorid|2\.008/); assert.doesNotMatch(kopieB, /3\.002/, 'reiner Nachtrag: kein fester Anteil (Basti, 29.11.2026)');
  assert.ok((await kB.locator('[data-vergleich-hinweis]').allInnerTexts()).some(t => /^Ohne neue Mitteilung kein fester Anteil/.test(t))); assert.match(kopieB, /\r\n1\.004\tFahrkosten\t0,1\tkm\r\n/); assert.match(kopieB, /\r\n3\.003\tProbenehmer\t0,7\tStd\.\r\n/);
  assert.ok(kopieB.split('\r\n').filter(z => /^\d/.test(z)).every(z => !/^-|\t-/.test(z.split('\t')[2]) && Number(z.split('\t')[2].replace(',', '.')) > 0), 'nie eine negative Menge');
  ok('B: weniger geworden → rot, nicht kopiert, Rückfrage vorbereitet; 0,7 Std./0,1 km exakt');

  // ---------- C ----------
  for (const [name, re] of [[C, /^Seit der Rechnung vom \d\d\.\d\d\.\d{4} \(1\. Mitteilung\) ist nichts dazugekommen\. Nichts zu kopieren\.$/], [C2, /^Seit der Rechnung vom \d\d\.\d\d\.\d{4} \(1\. Mitteilung\) hat BelegKit keine neuen Angaben gespeichert\. Nichts zu kopieren\.$/]]){
    const k = karte('section.rechnung', '2._Mitteilung_' + name.slice(0, 7));
    await aufklappen(k);
    assert.match(await text(k.locator('[data-nichts]')), re, name);
    assert.equal(await k.locator('[data-abr-kopie]').isDisabled(), true, 'Kopierknopf aus');
    assert.equal(await k.locator('table[data-nur-neu]').count(), 0, 'keine leere Tabelle');
    assert.match(await k.locator('[data-nichts-frage] [data-akt="frage"]').getAttribute('data-vorgabe'), /^Für die Rechnung der 2\. Mitteilung: Seit der Rechnung vom .* Bitte in BelegKit prüfen und „Stand speichern“\.$/);
  }
  ok('C: nichts dazugekommen (gleiche Mengen / gleiche Datei) – deutliche Zeile, Kopierknopf aus, Rückfrage vorbereitet');

  // ---------- D / H ----------
  for (const [name, re] of [[D, /^Bei der Rechnung der 1\. Mitteilung sind keine Angaben aus BelegKit vermerkt – BüroKit kann nicht vergleichen\. Bitte in MOS'aik nachsehen\. BüroKit zeigt darum alle Positionen\.$/],
    [H, /^Die Angaben, nach denen die 1\. Mitteilung abgerechnet wurde, sind nicht mehr lesbar \(die Datei „26-0989_Aufwand_2026-11-29\.json“ gibt es nicht mehr\) – bitte in MOS'aik nachsehen\. BüroKit zeigt darum alle Positionen\.$/]]){
    const k = karte('section.rechnung', '2._Mitteilung_' + name.slice(0, 7));
    await aufklappen(k);
    assert.equal(await k.locator('[data-umschalt]').count(), 0, name + ': keine Umschaltung');
    assert.match(await text(k.locator('[data-kein-vergleich]')), re);
    assert.match(await text(k.locator('[data-fruehere]')), /Die Positionen unten sind das ganze Projekt – bitte nur abrechnen, was noch nicht berechnet ist\.$/);
    assert.equal(await k.locator('[data-abr-kopie]').innerText(), '① Positionen kopieren');
    assert.match(await kopiere(k), /\r\n1\.007\tSachverständiger\t10\tStd\.\r\n/, 'Kopie = alles');
  }
  ok('D/H: Rechnung ohne Angaben bzw. Angaben nicht mehr lesbar → keine Umschaltung, gelbe Zeile mit Grund, Kopie = alles');

  // ---------- E ----------
  const vorE = { [E1]: await dateien(E1), [E2]: await dateien(E2) };
  const blockE = {};
  for (const [name, n] of [[E1, 1], [E2, 1], [E2, 2]]){
    const k = karte('section.rechnung', `${n}._Mitteilung_${name.slice(0, 7)}`);
    await aufklappen(k);
    assert.equal(await k.locator('[data-umschalt], [data-kein-vergleich], [data-fruehere]').count(), 0, name);
    blockE[name + n] = await k.locator('.block').innerHTML();
  }
  assert.deepEqual(await dateien(E1), vorE[E1], 'Öffnen und Aufklappen schreibt keine Datei'); assert.deepEqual(await dateien(E2), vorE[E2]);
  if (altRoot){
    const alt = await seite('/alt/index.html');
    await alt.locator('.karte').first().waitFor(); await alt.waitForTimeout(400);
    for (const [name, n] of [[E1, 1], [E2, 1], [E2, 2]]){
      const k = karte('section.rechnung', `${n}._Mitteilung_${name.slice(0, 7)}`, alt);
      await aufklappen(k, alt);
      assert.equal(await k.locator('.block').innerHTML(), blockE[name + n], `${name} ${n}: Rechnungs-Schritt byte-gleich wie 1.12.0`);
    }
    await alt.close();
  }
  ok('E: eine Übergabe / zwei ohne Rechnung – Rechnungs-Schritt byte-gleich wie 1.12.0, Öffnen schreibt nichts');

  // ---------- F (V9) ----------
  for (const [name, antwort] of [[F, 'ja'], [F2, 'nein']]){
    const k = karte('section.rechnung', '2._Mitteilung_' + name.slice(0, 7));
    await aufklappen(k);
    await kopiere(k);
    await schreibeStand(name, nrDatei(name, '_3'), staende(name, ['_3'])[nrDatei(name, '_3')]);   // BelegKit speichert inzwischen neue Angaben
    const n0 = (await vermerke(name)).length;
    dialoge.length = 0;
    await k.locator('button.gut[data-s="rechnung"]').click();
    await page.locator('#dlgAngaben[open]').waitFor();
    assert.match(await page.locator('#angabenText').innerText(), /^Inzwischen gibt es neuere Angaben \(vom 29\.11\.2026, \d\d:\d\d, von Dr\. Sebastian Test\)\. Hast du die Rechnung nach den Angaben vom 29\.11\.2026, \d\d:\d\d geschrieben\?$/);
    await page.locator(antwort === 'ja' ? '#angabenJa' : '#angabenNein').click(); await fertig(); await page.waitForTimeout(300);
    const v = await vermerke(name);
    if (antwort === 'ja'){
      assert.equal(v.length, n0 + 1); assert.deepEqual([v.at(-1).schritt, v.at(-1).wert, v.at(-1).stand], ['rechnung', true, 'Abrechnung/' + nrDatei(name, '_2')], '„Ja“ vermerkt die gezeigte Datei');
    } else {
      assert.equal(v.length, n0, '„Nein“: nichts gespeichert');
      assert.match(await page.locator('#hinweise').innerText(), /Nichts gespeichert\. Oben stehen jetzt die neuen Angaben/);
      // danach ohne erneutes Kopieren: wie 1.12.0 (neueste Angaben, keine Rückfrage)
      await k.locator('button.gut[data-s="rechnung"]').click(); await fertig(); await page.waitForTimeout(300);
      assert.equal(await page.locator('#dlgAngaben[open]').count(), 0);
      assert.equal((await vermerke(name)).at(-1).stand, 'Abrechnung/' + nrDatei(name, '_3'));
    }
  }
  ok('F: V9 – neue Angaben zwischen ① und ③ → Rückfrage; „Ja“ vermerkt die gezeigte Datei, „Nein“ speichert nichts');

  // ---------- G (Träger + mitgehakte frühere + V9) ----------
  const kG = karte('section.rechnung', '3._Mitteilung_26.0999');
  await aufklappen(kG);
  assert.match(await text(kG.locator('[data-gilt-auch]')), /^Diese Rechnung gilt auch für: 2\. Mitteilung/);
  assert.equal(await kG.locator('[data-vergleich="neu"]').getAttribute('aria-pressed'), 'true');
  await kopiere(kG);
  await schreibeStand(G, nrDatei(G, '_3'), staende(G, ['_3'])[nrDatei(G, '_3')]);
  await kG.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgAngaben[open]').waitFor(); await page.locator('#angabenJa').click();
  await page.locator('#dlgMit[open]').waitFor(); await page.locator('#mitJa').click();
  await fertig(); await page.waitForTimeout(400);
  const vG = (await vermerke(G)).filter(v => v.schritt === 'rechnung' && v.wert);
  assert.deepEqual(vG.slice(-2).map(v => [v.aufgabe, v.mit || '', v.stand]), [[g3, '', 'Abrechnung/' + nrDatei(G, '_2')], [g2, g3, 'Abrechnung/' + nrDatei(G, '_2')]]);
  assert.equal(vG[0].aufgabe, g1);
  ok('G: Träger mit mitgehakter früherer + V9 – beide Vermerke mit der gezeigten Datei');

  // ---------- I ----------
  const kI = karte('section.rechnung', '3._Mitteilung_26.0988');
  await aufklappen(kI); await kopiere(kI);
  await page.evaluate(async ([name, id, stand]) => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name);
    await window.BueroAufgaben.vermerken(p, { aufgabe: id, schritt: 'rechnung', wert: true, von: 'Ka', stand }); }, [I, i2, 'Abrechnung/' + nrDatei(I, '_2')]);   // anderes Fenster
  dialoge.length = 0;
  await kI.locator('button.gut[data-s="rechnung"]').click(); await fertig(); await page.waitForTimeout(300);
  assert.ok(dialoge.some(d => /^Seit dem Kopieren wurde bei einer anderen Mitteilung dieses Projekts eine Rechnung vermerkt oder zurückgenommen\./.test(d)), dialoge.join(' | '));
  ok('I: andere Rechnung zwischen ① und ③ vermerkt → Rückfrage vor dem Speichern');

  // ---------- J ----------
  const kJ = karte('section.rechnung', '2._Mitteilung_26.0987');
  await aufklappen(kJ);
  assert.equal(await kJ.locator('[data-umschalt]').count(), 0);
  assert.match(await text(kJ.locator('[data-kein-vergleich]')), /^Neuere Angaben aus BelegKit sind nicht lesbar/);
  ok('J: neuere Angaben unlesbar → kein Vergleich');

  // ---------- K / L / M ----------
  for (const [name, n, re] of [[Kp, 3, /^Die 2\. Mitteilung ist entfernt, war aber schon abgerechnet/], [L, 1, /^Die neuere 2\. Mitteilung ist schon abgerechnet – ob die 1\. Mitteilung darin enthalten ist, weiß BüroKit nicht/]]){
    const k = karte(n === 1 ? '#liste' : 'section.rechnung', `${n}._Mitteilung_${name.slice(0, 7)}`);
    if (n === 1){ await page.locator('#g-spaeter > summary').click().catch(() => {}); }
    await aufklappen(k);
    assert.equal(await k.locator('[data-umschalt]').count(), 0, name);
    assert.match(await text(k.locator('[data-kein-vergleich]')), re);
  }
  const kM = karte('section.rechnung', '3._Mitteilung_26.0984');
  await aufklappen(kM);
  assert.match(await text(kM.locator('[data-nichts]')), /ist nichts dazugekommen/, 'Chlorid wieder 6 – war schon in der 1. Rechnung');
  assert.ok((await kM.locator('[data-vergleich-hinweis]').allInnerTexts()).some(t => /in einer früheren Rechnung schon 6 \(in der letzten 4/.test(t)));
  ok('K/L/M (Review): entfernte abgerechnete Übergabe, neuere ohne diese abgerechnet → kein Vergleich; „weniger“ später wieder mehr → nichts doppelt');

  assert.doesNotMatch(await page.locator('#hinweise').innerText(), /nicht gelesen werden/);
  assert.deepEqual(errors, []);
  console.log('rechnung-vergleich-browser: alle Fälle bestanden');
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); if (altRoot) fs.rmSync(altRoot, { recursive: true, force: true }); });
