// BüroKit 1.13.1 – Fehlersuche Dezember 2026, Lauf 2 (G1–G4) im echten Browser. Erfundenes Archiv im OPFS, nie echte Daten.
//  G2  PDF neben der Word-Datei: „Bericht (PDF)“ zuerst mit „Pfad kopieren“, Word „nur zum Nachsehen“, „📄 PDF-Pfad kopieren“;
//      „Versandt ✓“ fragt einmal je Karte, wenn keine PDF daneben liegt oder sie älter ist (Ordner frisch gelesen); Abbrechen speichert
//      nichts; alte Übergabe mit PDF-Pfad am Haken „PDF“ wie BüroKit 1.13.0.
//  G3  Anschrift in einer Zeile mit Kommas: Anschriftfeld, Anrede, Verteiler (VN beauftragt selbst), „Anschrift kopieren“, „Rechnungskopf kopieren“.
//  G1  Kennzeile der Word-Datei: rot (ENTWURF, ÜBUNG) mit vorbelegter Rückfrage, gelb (Vorläufig), keine (ohne, nicht lesbar, versandt).
//  G4  Übungsband nur in einer echten Übung (archiv-echt + Archiv liegt in _Spektron-Uebung/Übung …), weg nach Wahl eines anderen
//      Ordners; BüroKit schreibt nichts in die Browser-Datenbank (außer „archiv“ beim Wählen von Hand, wie bisher), in der Übung keine
//      rote ÜBUNG-Zeile. Mit ../projektzentrale daneben zusätzlich mit der echten Übung der Projektzentrale (PROJEKTZENTRALE_PFLICHT=1).
//  Ohne diese Fälle: Karten und Details wie BüroKit 1.13.0 (Git-Historie, GIT_HISTORIE_PFLICHT=1), kein Band.
// node tests/bugrun-1.13.1-browser.cjs [chromium]
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), http = require('node:http'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.join(__dirname, '..'), browserName = process.argv[2] || 'chromium';
const PZ = ['projektzentrale', 'Projektzentrale'].map(n => path.join(root, '..', n)).find(d => fs.existsSync(path.join(d, 'index.html'))) || '';
const FIX = path.join(__dirname, 'fixtures');
const fix = n => fs.readFileSync(path.join(FIX, 'kennzeilen', n)).toString('base64');
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
const ok = s => console.log(`OK ${browserName}: ${s}`);
// nur einzelne Teile (für die Gegenprobe auf main): TEIL=G1,G4 node tests/bugrun-1.13.1-browser.cjs
const TEIL = process.env.TEIL ? new Set(process.env.TEIL.split(',')) : null, teil = g => !TEIL || TEIL.has(g);
let browser, server, altRoot = '';

(async () => {
  try{ altRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'buerokit-1.13.0-')); execFileSync('sh', ['-c', `git -C "${root}" archive 49897dd | tar -x -C "${altRoot}"`], { stdio: 'ignore' }); }
  catch(e){ if (process.env.GIT_HISTORIE_PFLICHT) throw Error('BüroKit 1.13.0 (49897dd) nicht in der Git-Historie'); altRoot = ''; console.log('(BüroKit 1.13.0 nicht in der Git-Historie – Vergleich übersprungen)'); }
  if (!PZ){ if (process.env.PROJEKTZENTRALE_PFLICHT) throw Error('Projektzentrale fehlt neben BüroKit (../projektzentrale)'); console.log('(Projektzentrale nicht daneben – echte Übung übersprungen)'); }
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (/^\/(aidkit|teamkit|rueckmeldung)\//i.test(p)){ res.writeHead(200, { 'content-type': TYP['.html'] }); return res.end('<!doctype html><title>Testziel</title>'); }
    const [b, rel] = p.startsWith('/buerokit/') ? [root, p.slice(10)] : p.startsWith('/alt/') && altRoot ? [altRoot, p.slice(5)] : p.startsWith('/Projektzentrale/') && PZ ? [PZ, p.slice(17)] : [null, ''];
    const f = b && path.join(b, rel || 'index.html');
    if (!f || !f.startsWith(b) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYP[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = p => `http://127.0.0.1:${server.address().port}${p}`;
  browser = await playwright[browserName].launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, timezoneId: 'Europe/Berlin', locale: 'de-DE' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url('') }).catch(() => {});
  // fester „zuletzt“-Stand (Abzeichen „neu“ gleich in 1.13.0 und 1.13.1), Kürzel, Schreibzugriffe auf die Browser-Datenbank mitzählen
  await ctx.addInitScript(() => {
    try{ localStorage.setItem('buerokit-zuletzt', '2026-01-01T00:00:00.000Z'); localStorage.setItem('buerokit-ich', 'Nad'); }catch(e){}
    window.__idb = [];
    for (const m of ['put', 'add', 'delete', 'clear']){ const o = IDBObjectStore.prototype[m]; IDBObjectStore.prototype[m] = function(...a){ window.__idb.push([this.name, m, m === 'put' || m === 'add' ? a[1] : a[0], m === 'put' || m === 'add' ? a[0] && a[0].name : undefined]); return o.apply(this, a); }; }
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  // Rückfragen (confirm): Antworten der Reihe nach, sonst „OK“; Texte mitschreiben
  const fragen = [], antworten = [];
  page.on('dialog', d => { fragen.push(d.message()); (antworten.length ? antworten.shift() : true) ? d.accept() : d.dismiss(); });
  const clip = () => page.evaluate(() => navigator.clipboard.readText());

  await page.goto(url('/buerokit/index.html'));
  const A = 'Mosaik Archivordner', AG1 = 'Eifel-Rur Versicherung VVaG, z. Hd. Frau Lennartz, Rurstraße 5, 52249 Eschweiler';
  await page.evaluate(async ([A, AG1, F]) => {
    const r = await navigator.storage.getDirectory(); for await (const [k] of r.entries()) await r.removeEntry(k, { recursive: true });
    const a = await r.getDirectoryHandle(A, { create: true }), B = window.BueroAufgaben;
    const put = async (d, n, t) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
    const bin = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const warte = ms => new Promise(res => setTimeout(res, ms));
    await put(a, '_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Nad', appKuerzel: 'Nad', name: 'Nadine Test', aktiv: true }, { ordnerKuerzel: 'Dr. Ka', appKuerzel: 'KA', name: 'Karl Test', aktiv: true }, { ordnerKuerzel: 'Ben', appKuerzel: 'Ben', name: 'Ben Test', aktiv: true }] }));
    const projekt = async (name, o) => {
      const p = await a.getDirectoryHandle(name, { create: true }), m = await p.getDirectoryHandle('Mitteilungen', { create: true });
      for (const [n, inhalt] of o.dateien || []){ if (n === 'warte') { await warte(inhalt); continue; } await put(m, n, typeof inhalt === 'string' ? inhalt : bin(inhalt.b64)); }
      const x = await B.aufgabeAnlegen(p, { art: 'gutachten', von: 'Dr. Ka', word: 'Mitteilungen/' + o.word, faellig: '2099-12-31', empfaenger: o.empfaenger, anlagen: [] });
      for (const s of o.haken || ['gegenlesen', 'pdf']) await B.vermerken(p, { aufgabe: x.id, schritt: s, von: 'Nad' });
      for (const e of o.versandt || []) await B.vermerken(p, { aufgabe: x.id, schritt: 'versand', empfaenger: x.empfaenger[e].id, von: 'Nad', datum: '2026-12-01' });
      return p;
    };
    const AG = { gruppe: 'versicherung', label: 'Auftraggeber', details: AG1 }, VN = { gruppe: 'versicherungsnehmer', label: 'Versicherungsnehmer', details: 'Bäckerei Classen GbR, Indestr. 88, 52249 Eschweiler' };
    const AGz = { gruppe: 'versicherung', label: 'Auftraggeber', details: 'Muster AG\nz. Hd. Frau Beispiel\nMusterweg 5\nschaden@muster-beispiel.de' }, VNz = { gruppe: 'versicherungsnehmer', label: 'Versicherungsnehmer', details: 'Erika Beispiel\nAm Hang 3' };
    // G2
    await projekt('26.9001 PDF daneben Dr. Ka', { word: '1._Mitteilung_26.9001.docx', dateien: [['1._Mitteilung_26.9001.docx', { b64: F.ohne }], ['warte', 30], ['1._Mitteilung_26.9001.pdf', '%PDF-1.4 erfunden']], empfaenger: [AG, VN] });
    await projekt('26.9002 Ohne PDF Dr. Ka', { word: '1._Mitteilung_26.9002.docx', dateien: [['1._Mitteilung_26.9002.docx', { b64: F.ohne }]], empfaenger: [AGz, VNz] });
    await projekt('26.9003 PDF älter Dr. Ka', { word: '2._Mitteilung_26.9003.docx', dateien: [['2._Mitteilung_26.9003.PDF', '%PDF-1.4 erfunden'], ['warte', 2600], ['2._Mitteilung_26.9003.docx', { b64: F.ohne }]], empfaenger: [AG] });
    await projekt('26.9009 PDF kommt später Dr. Ka', { word: '1._Mitteilung_26.9009.docx', dateien: [['1._Mitteilung_26.9009.docx', { b64: F.ohne }]], empfaenger: [AG] });
    // alte Übergabe (Projektzentrale bis 1.27): PDF-Pfad am Haken „PDF“
    const p4 = await a.getDirectoryHandle('26.9004 Alte Übergabe Dr. Ka', { create: true });
    await put(await p4.getDirectoryHandle('Mitteilungen', { create: true }), 'Alt.docx', bin(F.ohne));
    const alt = await (await p4.getDirectoryHandle('_Buero', { create: true })).getDirectoryHandle('11111111-2222-4333-8444-555555555555', { create: true });
    await put(alt, 'auftrag.json', JSON.stringify({ format: 'spektron-buero', version: 1, id: '11111111-2222-4333-8444-555555555555', created: '2026-10-26T09:00:00.000Z',
      content: { project: { name: '26.9004 Alte Übergabe Dr. Ka', nr: '26.9004', ort: 'Alte Übergabe' }, word: 'Mitteilungen/Alt.docx', who: 'Dr. Ka', note: '', instruction: '', recipients: [{ id: 'r-1', group: 'versicherung', label: 'Auftraggeber', details: 'Beispiel Versicherung\nWeg 1' }] } }));
    for (const [i, typ, payload] of [[1, 'proof', {}], [2, 'pdf', { path: 'Mitteilungen/Alt.pdf' }]])
      await put(alt, `rueckmeldung-0000000${i}-aaaa-4bbb-8ccc-dddddddddddd.json`, JSON.stringify({ format: 'spektron-buero', version: 1, id: `0000000${i}-aaaa-4bbb-8ccc-dddddddddddd`, orderId: '11111111-2222-4333-8444-555555555555', at: `2026-10-27T0${i}:00:00.000Z`, actor: 'Nad', type: typ, payload }));
    // ohne die neuen Fälle (Anschrift in Zeilen, keine Kennzeile, keine PDF) – Vergleich mit 1.13.0
    await projekt('26.9005 Wie bisher Ben', { word: '1._Mitteilung_26.9005.docx', dateien: [['1._Mitteilung_26.9005.docx', { b64: F.ohne }]], empfaenger: [AGz, VNz], haken: ['gegenlesen'] });
    // G1
    await projekt('26.9006 Entwurf Dr. Ka', { word: '2._Mitteilung_26.9006_ENTWURF.docx', dateien: [['2._Mitteilung_26.9006_ENTWURF.docx', { b64: F.entwurfVorl }]], empfaenger: [AGz], haken: [] });
    await projekt('26.9007 Vorläufig Dr. Ka', { word: '1._Mitteilung_26.9007.docx', dateien: [['1._Mitteilung_26.9007.docx', { b64: F.vorl }]], empfaenger: [AGz], haken: [] });
    await projekt('26.9008 Übungsdatei Dr. Ka', { word: '1._Mitteilung_26.9008.docx', dateien: [['1._Mitteilung_26.9008.docx', { b64: F.uebung }]], empfaenger: [AGz], haken: [] });
    await projekt('26.9010 Kaputt Dr. Ka', { word: '1._Mitteilung_26.9010.docx', dateien: [['1._Mitteilung_26.9010.docx', 'kein Word']], empfaenger: [AGz], haken: [] });
    await projekt('26.9011 Entwurf versandt Dr. Ka', { word: '1._Mitteilung_26.9011.docx', dateien: [['1._Mitteilung_26.9011.docx', { b64: F.entwurf }]], empfaenger: [AGz], versandt: [0] });
    // G3: VN beauftragt selbst, Ort anders geschrieben
    await projekt('26.9012 Selbst Dr. Ka', { word: '1._Mitteilung_26.9012.docx', dateien: [['1._Mitteilung_26.9012.docx', { b64: F.ohne }], ['1._Mitteilung_26.9012.pdf', '%PDF']], empfaenger: [
      { gruppe: 'versicherung', label: 'Auftraggeber', details: 'Erika Beispiel, Am Hang 3, 52146 Würselen' }, { gruppe: 'versicherungsnehmer', label: 'Versicherungsnehmer', details: 'Frau Erika Beispiel, Am Hang 3, 52146 Würselen-Bardenberg' }] });
    // Review: Doppelklick, Telefon/Web in einer Zeile, PDF fast gleichzeitig (unter 2 s), Mitteilung in einem Unterordner
    await projekt('26.9013 Doppelklick Dr. Ka', { word: '1._Mitteilung_26.9013.docx', dateien: [['1._Mitteilung_26.9013.docx', { b64: F.ohne }]],
      empfaenger: [AGz, { gruppe: 'versicherungsnehmer', label: 'Versicherungsnehmer', details: 'Herrn K. Meier, Lindenweg 5, 52146 Würselen, Tel. 02405 1234, www.meier-beispiel.de' }] });
    await projekt('26.9014 Doppelklick PDF Dr. Ka', { word: '1._Mitteilung_26.9014.docx', dateien: [['1._Mitteilung_26.9014.pdf', '%PDF'], ['1._Mitteilung_26.9014.docx', { b64: F.ohne }]], empfaenger: [AGz] });
    const p15 = await a.getDirectoryHandle('26.9015 Unterordner Dr. Ka', { create: true }), u15 = await (await p15.getDirectoryHandle('Mitteilungen', { create: true })).getDirectoryHandle('Teil 2', { create: true });
    await put(u15, '1._Mitteilung_26.9015.docx', bin(F.ohne)); await warte(30); await put(u15, '1._Mitteilung_26.9015.pdf', '%PDF');
    const x15 = await B.aufgabeAnlegen(p15, { art: 'gutachten', von: 'Dr. Ka', word: 'Mitteilungen/Teil 2/1._Mitteilung_26.9015.docx', faellig: '2099-12-31', empfaenger: [AGz], anlagen: [] });
    for (const s of ['gegenlesen', 'pdf']) await B.vermerken(p15, { aufgabe: x15.id, schritt: s, von: 'Nad' });
    window.showDirectoryPicker = async () => a;
  }, [A, AG1, { ohne: fix('ohne.docx'), entwurf: fix('entwurf.docx'), entwurfVorl: fix('entwurf-vorlaeufig.docx'), vorl: fix('vorlaeufig.docx'), uebung: fix('uebung.docx') }]);
  // G3 Rechnungskopf: BelegKit-Angaben aus tests/fixtures/vergleich
  await page.evaluate(async ([A, AG1, stand]) => {
    const a = await (await navigator.storage.getDirectory()).getDirectoryHandle(A), B = window.BueroAufgaben;
    const p = await a.getDirectoryHandle('26.0990 Vergleich Ka', { create: true });
    const put = async (d, n, t) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
    await put(await p.getDirectoryHandle('Mitteilungen', { create: true }), '1._Mitteilung_26.0990.docx', 'Platzhalter');
    const x = await B.aufgabeAnlegen(p, { art: 'gutachten', von: 'Dr. Ka', word: 'Mitteilungen/1._Mitteilung_26.0990.docx', empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: AG1 + '\nsach@eifelrur-beispiel.de' }], anlagen: [] });
    for (const s of ['gegenlesen', 'pdf']) await B.vermerken(p, { aufgabe: x.id, schritt: s, von: 'Nad' });
    await B.vermerken(p, { aufgabe: x.id, schritt: 'versand', empfaenger: x.empfaenger[0].id, von: 'Nad', datum: '2026-12-01' });
    await put(await (await p.getDirectoryHandle('_Spektron', { create: true })).getDirectoryHandle('BelegKit', { create: true }), '26-0990_Aufwand_2026-11-29.json', stand);
  }, [A, AG1, fs.readFileSync(path.join(FIX, 'vergleich', '26-0990_Aufwand_2026-11-29.json'), 'utf8')]);

  /* ---------- Ohne die Fälle wie 1.13.0 (gleiche Daten, gleiche Adresse) ---------- */
  const karte = nr => page.locator('.karte', { hasText: nr });
  const geladen = async () => { await page.locator('.karte').first().waitFor(); await page.waitForFunction(() => !/Lese/.test(document.getElementById('stand').textContent)); await page.waitForTimeout(400); };
  const aufklappen = async nr => { const k = karte(nr); if (!(await k.locator('.ausklapp').count())) await k.locator('[data-mehr]').first().click(); await k.locator('.ausklapp').waitFor(); await page.waitForTimeout(250); return k; };
  const vergleichHtml = async () => {
    const r = {};
    for (const nr of ['26.9004', '26.9005', '26.9002']){ r[nr + ' zu'] = await karte(nr).evaluate(e => e.outerHTML); await aufklappen(nr); r[nr + ' auf'] = await karte(nr).evaluate(e => e.outerHTML); }
    r.kopf = await page.evaluate(() => [document.body.firstElementChild.tagName, document.getElementById('uebungBand')]);
    return r;
  };
  let alt = null;
  if (altRoot){
    await page.goto(url('/alt/index.html'));
    await page.evaluate(() => { window.showDirectoryPicker = async () => (navigator.storage.getDirectory()).then(r => r.getDirectoryHandle('Mosaik Archivordner')); });
    await page.locator('#btnArchiv2').click(); await geladen();
    alt = await vergleichHtml();
  }
  await page.goto(url('/buerokit/index.html'));
  if (!altRoot) await page.evaluate(() => { window.showDirectoryPicker = async () => (navigator.storage.getDirectory()).then(r => r.getDirectoryHandle('Mosaik Archivordner')); });
  else await page.waitForFunction(() => !document.getElementById('ansicht').hidden);
  if (!altRoot) await page.locator('#btnArchiv2').click();
  await geladen();
  assert.deepEqual(await page.evaluate(() => window.__idb.filter(x => x[0] === 'kv' && x[2] !== 'archiv')), [], 'nur „archiv“ wie bisher');
  if (alt){
    const neu = await vergleichHtml();
    for (const k of Object.keys(alt)){ const a = JSON.stringify(alt[k]), b = JSON.stringify(neu[k]); let i = 0; while (i < a.length && a[i] === b[i]) i++;
      assert.ok(a === b, `wie 1.13.0: ${k} – ab Zeichen ${i}: 1.13.0 „${a.slice(i - 40, i + 120)}“ / 1.13.1 „${b.slice(i - 40, i + 120)}“`); }
    ok('ohne PDF daneben, ohne Kennzeile, Anschrift in Zeilen, alte Übergabe mit PDF-Pfad: Karten und Details wie BüroKit 1.13.0, kein Band');
  }

  let k;
  const PFAD = (nr, rel) => `C:\\Daten\\${A}\\${nr}\\${rel}`;
  const box = k => k.locator('.box', { hasText: 'Das geht mit' });
  const alles = nr => page.evaluate(async ([A, nr]) => {
    const r = {}, lauf = async (d, p) => { for await (const [n, h] of d.entries()) h.kind === 'file' ? r[p + n] = await (await h.getFile()).text() : await lauf(h, p + n + '/'); };
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle(A); for await (const [n, h] of d.entries()) if (n.startsWith(nr)) await lauf(h, n + '/');
    return r;
  }, [A, nr]);
  const rot = 'Diese Datei ist ein Entwurf („ENTWURF – nicht versenden“) – nicht versenden. Bitte beim Sachverständigen nachfragen.';
  const gelb = 'Oben in der Datei steht „Vorläufig – beruht auf einem vorläufigen Prüfbericht“.';
  const kenn = async nr => (await karte(nr).locator(':scope > .kenn').evaluateAll(es => es.map(e => e.className + ': ' + (e.querySelector('span') || e).textContent.replace(/^⚠ /, ''))));
  /* ---------- G2 ---------- */
  if (teil('G2')){
  k = await aufklappen('26.9001');
  const zeilen = await box(k).locator('.datei').evaluateAll(es => es.map(e => [e.querySelector('b').textContent, e.querySelector('button[data-kopie]').dataset.kopie]));
  const P1 = '26.9001 PDF daneben Dr. Ka';
  assert.deepEqual(zeilen.slice(0, 2), [['Bericht (PDF)', PFAD(P1, 'Mitteilungen\\1._Mitteilung_26.9001.pdf')], ['Bericht (Word) – nur zum Nachsehen', PFAD(P1, 'Mitteilungen\\1._Mitteilung_26.9001.docx')]]);
  assert.equal(await box(k).locator('button', { hasText: 'Word-Pfad kopieren' }).count(), 0);
  const pdfKnopf = box(k).locator('button', { hasText: '📄 PDF-Pfad kopieren' });
  await pdfKnopf.click(); assert.equal(await clip(), PFAD(P1, 'Mitteilungen\\1._Mitteilung_26.9001.pdf'));
  await box(k).locator('.datei').first().locator('button[data-kopie]').click(); assert.equal(await clip(), PFAD(P1, 'Mitteilungen\\1._Mitteilung_26.9001.pdf'));
  let n0 = fragen.length;
  await k.locator('.empf button.gut').first().click(); await k.locator('.empf.versandt').first().waitFor({ state: 'attached' });
  assert.equal(fragen.length, n0, 'PDF neuer als Word: keine Rückfrage');
  ok('G2: PDF neben der Word-Datei zuerst, „Pfad kopieren“ und „📄 PDF-Pfad kopieren“ geben den PDF-Pfad, Word „nur zum Nachsehen“; Versandt ohne Frage');

  const P2 = '26.9002 Ohne PDF Dr. Ka';
  k = await aufklappen('26.9002');
  assert.equal(await box(k).locator('.datei').first().locator('b').textContent(), 'Bericht (Word) – PDF daneben speichern');
  assert.equal(await box(k).locator('button', { hasText: '📝 Word-Pfad kopieren' }).getAttribute('data-kopie'), PFAD(P2, 'Mitteilungen\\1._Mitteilung_26.9002.docx'));
  const vorher = await alles('26.9002');
  n0 = fragen.length; antworten.push(false);
  await k.locator('.empf button.gut').first().click(); await page.waitForTimeout(600);
  assert.deepEqual(fragen.slice(n0), ['Neben der Mitteilung liegt keine PDF.\n\nTrotzdem als versandt markieren?']);
  assert.deepEqual(await alles('26.9002'), vorher, 'Abbrechen speichert nichts');
  assert.equal(await k.locator('.empf.versandt').count(), 0);
  antworten.push(true);
  await k.locator('.empf button.gut').first().click(); await k.locator('.empf.versandt').first().waitFor({ state: 'attached' });
  assert.equal(fragen.length, n0 + 2);
  await k.locator('.empf button.gut').first().click(); await page.waitForFunction(() => document.querySelectorAll('.karte .empf.versandt').length >= 3);
  assert.equal(fragen.length, n0 + 2, 'einmal je Karte gefragt');
  ok('G2: ohne PDF wie bisher („PDF daneben speichern“, Word-Pfad); „Versandt ✓“ fragt „Neben der Mitteilung liegt keine PDF.“, Abbrechen speichert nichts, einmal je Karte');

  k = await aufklappen('26.9003');
  assert.equal(await box(k).locator('.datei').first().locator('button[data-kopie]').getAttribute('data-kopie'), PFAD('26.9003 PDF älter Dr. Ka', 'Mitteilungen\\2._Mitteilung_26.9003.PDF'), 'Endung groß geschrieben');
  n0 = fragen.length; antworten.push(false);
  await k.locator('.empf button.gut').first().click(); await page.waitForTimeout(600);
  assert.match(fragen[n0], /^Die PDF ist älter als die Word-Datei \(PDF vom \d\d\.\d\d\.\d{4} \d\d:\d\d(:\d\d)?, Word vom \d\d\.\d\d\.\d{4} \d\d:\d\d(:\d\d)?\) – wurde nach dem PDF noch etwas geändert\?\n\nTrotzdem als versandt markieren\?$/);
  const [, pz, wz] = /PDF vom ([^,]+), Word vom ([^)]+)\)/.exec(fragen[n0]);
  assert.notEqual(pz, wz, 'gleiche Minute → mit Sekunden, damit die Zeiten verschieden aussehen');
  assert.equal(await k.locator('.empf.versandt').count(), 0);
  ok('G2: PDF älter als die Word-Datei → „Die PDF ist älter als die Word-Datei (PDF vom …, Word vom …) – wurde nach dem PDF noch etwas geändert?“');

  // frisch gelesen: PDF nach dem Öffnen gespeichert → keine Frage; PDF gelöscht → Frage
  k = await aufklappen('26.9009');
  assert.match(await box(k).locator('.datei').first().locator('b').textContent(), /PDF daneben speichern/);
  await page.evaluate(async A => { const m = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(A)).getDirectoryHandle('26.9009 PDF kommt später Dr. Ka')).getDirectoryHandle('Mitteilungen');
    const w = await (await m.getFileHandle('1._Mitteilung_26.9009.pdf', { create: true })).createWritable(); await w.write('%PDF'); await w.close(); }, A);
  n0 = fragen.length;
  await k.locator('.empf button.gut').first().click(); await k.locator('.empf.versandt').first().waitFor({ state: 'attached' });
  assert.equal(fragen.length, n0, 'PDF eben erst gespeichert: frisch gelesen, keine Frage');
  ok('G2: für die Frage wird der Ordner frisch gelesen (PDF eben erst gespeichert → keine Frage)');

  // Review: Doppelklick speichert einmal und fragt einmal; PDF unter 2 s älter → keine Frage; Unterordner
  const versandVermerke = async nr => Object.entries(await alles(nr)).filter(([n, x]) => /\/vermerke\//.test(n) && /"schritt":\s*"versand"/.test(x)).length;
  k = await aufklappen('26.9013');
  n0 = fragen.length;
  await k.locator('.empf button.gut').first().dblclick();
  await k.locator('.empf.versandt').first().waitFor({ state: 'attached' }); await page.waitForTimeout(800);
  assert.equal(fragen.length - n0, 1, 'Doppelklick: eine Frage');
  assert.equal(await versandVermerke('26.9013'), 1, 'Doppelklick: ein Vermerk');
  k = await aufklappen('26.9014');
  n0 = fragen.length;
  await k.locator('.empf button.gut').first().dblclick();
  await k.locator('.empf.versandt').first().waitFor({ state: 'attached' }); await page.waitForTimeout(800);
  assert.equal(fragen.length, n0, 'PDF weniger als 2 s älter: keine Frage');
  assert.equal(await versandVermerke('26.9014'), 1, 'Doppelklick mit PDF: ein Vermerk');
  k = await aufklappen('26.9015');
  assert.deepEqual(await box(k).locator('.datei').first().evaluate(e => [e.querySelector('b').textContent, e.querySelector('button[data-kopie]').dataset.kopie]),
    ['Bericht (PDF)', PFAD('26.9015 Unterordner Dr. Ka', 'Mitteilungen\\Teil 2\\1._Mitteilung_26.9015.pdf')]);
  n0 = fragen.length;
  await k.locator('.empf button.gut').first().click(); await k.locator('.empf.versandt').first().waitFor({ state: 'attached' });
  assert.equal(fragen.length, n0, 'Unterordner: PDF frisch gefunden, keine Frage');
  ok('G2 (Review): Doppelklick auf „Versandt ✓“ speichert einmal und fragt einmal; PDF unter 2 s älter zählt nicht als älter; Mitteilung in einem Unterordner');

  k = await aufklappen('26.9004');
  const altZeilen = await box(k).locator('.datei b').allTextContents();
  assert.deepEqual(altZeilen.slice(0, 2), ['Bericht (PDF)', 'Bericht (Word)']);
  assert.equal(await box(k).locator('button', { hasText: '📝 Word-Pfad kopieren' }).count(), 1);
  n0 = fragen.length;
  await k.locator('.empf button.gut').first().click(); await k.locator('.empf.versandt').first().waitFor({ state: 'attached' });
  assert.equal(fragen.length, n0, 'alte Übergabe: keine neue Frage');
  ok('G2: alte Übergabe mit PDF-Pfad am Haken „PDF“ wie bisher (Anzeige wie 1.13.0, keine Frage)');

  }
  /* ---------- G3 ---------- */
  if (teil('G3')){
  k = await aufklappen('26.9001');
  const ag = k.locator('.empf').first();
  await ag.locator('button', { hasText: 'Anschrift kopieren' }).click();
  assert.equal(await clip(), 'Eifel-Rur Versicherung VVaG\nz. Hd. Frau Lennartz\nRurstraße 5\n52249 Eschweiler');
  await ag.locator('[data-anschreiben]').click();
  await page.waitForFunction(() => !document.getElementById('asWord').disabled);
  assert.equal(await page.locator('#asAnschrift').inputValue(), 'Eifel-Rur Versicherung VVaG\nz. Hd. Frau Lennartz\nRurstraße 5\n52249 Eschweiler');
  assert.equal(await page.locator('#asAnrede').inputValue(), 'Sehr geehrte Frau Lennartz,');
  assert.match(await page.locator('#asText').inputValue(), /Eine Ausfertigung haben wir dem Versicherungsnehmer übersandt\./);
  await page.locator('#asSchliessen').click();
  await karte('26.9013').locator('.empf').nth(1).locator('button', { hasText: 'Anschrift kopieren' }).click();
  assert.equal(await clip(), 'Herrn K. Meier\nLindenweg 5\n52146 Würselen', 'Telefon und Web wie im Anschreiben weg');
  k = await aufklappen('26.9012');
  await k.locator('.empf').first().locator('[data-anschreiben]').click();
  await page.waitForFunction(() => !document.getElementById('asWord').disabled);
  assert.equal(await page.locator('#asAnschrift').inputValue(), 'Erika Beispiel\nAm Hang 3\n52146 Würselen');
  assert.doesNotMatch(await page.locator('#asText').inputValue(), /Ausfertigung/, 'VN beauftragt selbst: keine Ausfertigung an sich selbst');
  await page.locator('#asSchliessen').click();
  k = await aufklappen('26.0990');
  await k.locator('[data-abr-kopf]').waitFor();
  await k.locator('[data-abr-kopf]').click();
  assert.match(await clip(), /^Eifel-Rur Versicherung VVaG\r\nz\. Hd\. Frau Lennartz\r\nRurstraße 5\r\n52249 Eschweiler\r\n\r\nIhr Zeichen: S-2026-0990\r\n/);
  ok('G3: Anschrift in einer Zeile → Anschriftfeld in Zeilen, Anrede „Sehr geehrte Frau Lennartz,“, VN beauftragt selbst ohne „Ausfertigung“, Anschrift und Rechnungskopf kopieren in Zeilen');

  }
  /* ---------- G1 ---------- */
  if (teil('G1')){
  await page.waitForFunction(() => document.querySelectorAll('.karte > .kenn').length >= 3, null, { timeout: 10000 });
  assert.deepEqual(await kenn('26.9006'), ['kenn rot: ' + rot, 'kenn gelb: ' + gelb]);
  assert.deepEqual(await kenn('26.9007'), ['kenn gelb: ' + gelb]);
  assert.deepEqual(await kenn('26.9008'), ['kenn rot: Diese Datei ist eine Übung („ÜBUNG – kein echtes Gutachten“) – nicht versenden. Bitte beim Sachverständigen nachfragen.']);
  for (const nr of ['26.9010', '26.9011', '26.9001', '26.9005']) assert.deepEqual(await kenn(nr), [], nr + ': keine Zeile');
  k = karte('26.9006');
  await k.locator(':scope > .kenn.rot button[data-akt="frage"]').click();
  await page.locator('#dlgText[open]').waitFor();
  assert.equal(await page.locator('#textFeld').inputValue(), 'Die übergebene Datei „2._Mitteilung_26.9006_ENTWURF.docx“ trägt oben „ENTWURF – nicht versenden“. Bitte die fertige Mitteilung übergeben oder sagen, ob diese so raus soll.');
  const vorF = await alles('26.9006');
  await page.locator('#textAbbrechen').click();
  assert.deepEqual(await alles('26.9006'), vorF);
  await aufklappen('26.9006');
  assert.match(await box(karte('26.9006')).locator('.kenn.rot').textContent(), /Entwurf/);
  assert.equal(await box(karte('26.9006')).locator('.kenn.rot button').count(), 0, 'in den Details ohne zweiten Knopf');
  ok('G1: rot bei ENTWURF und ÜBUNG (mit vorbelegter „Rückfrage …“), gelb bei „Vorläufig“, nichts ohne Kennzeile, bei nicht lesbarer Datei oder nach dem Versand');
  assert.equal(await page.locator('#uebungBand').count(), 0, 'ohne Übung kein Band');
  assert.deepEqual(errors, []);

  }
  /* ---------- G4: erfundene Übung (Griffe wie die Projektzentrale sie setzt) ---------- */
  if (teil('G4')){
  await page.evaluate(async ([A, F]) => {
    const r = await navigator.storage.getDirectory(), a = await r.getDirectoryHandle(A), B = window.BueroAufgaben;
    const u = await (await a.getDirectoryHandle('_Spektron-Uebung', { create: true })).getDirectoryHandle('Übung Nad', { create: true });
    const p = await u.getDirectoryHandle('26.9901 ÜBUNG Musterstraße Musterstadt Nad', { create: true });
    const put = async (d, n, t) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
    await put(await p.getDirectoryHandle('_Spektron', { create: true }), '_Projekt.json', JSON.stringify({ format: 'mosaik-projekt', version: 1, uebung: true }));
    await put(await p.getDirectoryHandle('Mitteilungen', { create: true }), '1._Mitteilung_26.9901.docx', Uint8Array.from(atob(F.uebung), c => c.charCodeAt(0)));
    await put(await p.getDirectoryHandle('Mitteilungen'), '2._Mitteilung_26.9901_ENTWURF.docx', Uint8Array.from(atob(F.entwurf), c => c.charCodeAt(0)));
    for (const w of ['1._Mitteilung_26.9901.docx', '2._Mitteilung_26.9901_ENTWURF.docx'])
      await B.aufgabeAnlegen(p, { art: 'gutachten', von: 'Nad', word: 'Mitteilungen/' + w, empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: 'ÜBUNG – Muster-Versicherung AG (erfunden), Beispielallee 1, 12345 Musterstadt' }] });
    await put(u, '_Spektron-Mitarbeiter.json', await (await (await a.getFileHandle('_Spektron-Mitarbeiter.json')).getFile()).text());
    // ein Ordner in _Spektron-Uebung, der KEINE Übung ist (ohne archiv-echt bzw. falsche Tiefe)
    await (await a.getDirectoryHandle('_Spektron-Uebung')).getDirectoryHandle('Übung Ben', { create: true });
    await new Promise((ok, no) => { const q = indexedDB.open('mosaik-suite', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onerror = () => no(q.error);
      q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(u, 'archiv'); t.objectStore('kv').put(a, 'archiv-echt'); t.oncomplete = () => { q.result.close(); ok(); }; }; });
    window.showDirectoryPicker = async () => a;
  }, [A, { uebung: fix('uebung.docx'), entwurf: fix('entwurf.docx') }]);
  const kv = () => page.evaluate(() => new Promise(ok => { const q = indexedDB.open('mosaik-suite'); q.onsuccess = () => { const s = q.result.transaction('kv').objectStore('kv'); const ks = s.getAllKeys(); ks.onsuccess = () => {
    const vs = s.getAll(); vs.onsuccess = () => { q.result.close(); ok(Object.fromEntries(ks.result.map((x, i) => [x, vs.result[i] && vs.result[i].kind ? vs.result[i].kind + ':' + vs.result[i].name : vs.result[i]]))); }; }; }; }));
  const kvVorher = await kv();
  await page.reload();
  await page.locator('#uebungBand').waitFor();
  await page.locator('.karte').first().waitFor();
  assert.equal((await page.locator('#uebungBand').innerText()).replace(/\s+/g, ' ').trim(), 'ÜBUNG – du arbeitest im Übungsordner. Deine echten Aufgaben siehst du nach „Übung beenden“ in der Projektzentrale. Projektzentrale öffnen ↗');
  assert.deepEqual(await page.locator('#uebungBand a').evaluate(e => [e.getAttribute('href'), e.target]), ['../Projektzentrale/', 'projektzentrale']);
  assert.equal(await page.evaluate(() => document.body.firstElementChild.id), 'uebungBand', 'ganz oben');
  assert.equal(await page.locator('.karte').count(), 2);
  await page.waitForFunction(() => document.querySelectorAll('.karte > .kenn').length >= 1, null, { timeout: 10000 });
  await page.waitForTimeout(300);
  assert.deepEqual(await kenn('ENTWURF'), ['kenn rot: ' + rot], 'ENTWURF bleibt rot');
  assert.equal(await page.locator('.karte', { hasText: '1._Mitteilung_26.9901' }).locator('.kenn').count(), 0, 'in der Übung keine rote ÜBUNG-Zeile');
  assert.deepEqual(await page.evaluate(() => window.__idb), [], 'nichts in die Browser-Datenbank geschrieben');
  assert.deepEqual(await kv(), kvVorher);
  // 1.13.2: der Link öffnet das Fenster „projektzentrale“ ohne noopener – ein zweiter Klick (oder ⌂ Projektzentrale in einer Leiste)
  // findet dasselbe Fenster wieder statt einer zweiten Projektzentrale mit eigenem „Übung beenden“. (Testziel statt echter Projektzentrale.)
  assert.equal(await page.locator('#uebungBand a').getAttribute('rel'), null, 'ohne noopener');
  await ctx.route(/\/Projektzentrale\//, r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>PZ Testziel</title>' }));
  const vorher = ctx.pages().length;
  const [pzF] = await Promise.all([ctx.waitForEvent('page'), page.locator('#uebungBand a').click()]); await pzF.waitForLoadState();
  await page.bringToFront(); await page.locator('#uebungBand a').click(); await page.waitForTimeout(800);
  assert.equal(ctx.pages().length, vorher + 1, 'zweiter Klick: dasselbe Fenster, keine zweite Projektzentrale');
  await pzF.close(); await ctx.unroute(/\/Projektzentrale\//);
  ok('G4: Übung → rotes Band ganz oben mit Link zur Projektzentrale, keine rote ÜBUNG-Zeile (ENTWURF bleibt), nichts in die Browser-Datenbank geschrieben');

  await page.evaluate(A => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(A); }, A);
  await page.locator('#btnMehr').click(); await page.locator('[data-menue="archiv"]').click();
  await page.waitForFunction(() => !document.getElementById('uebungBand'));
  await page.locator('.karte', { hasText: '26.9001' }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.__idb), [['kv', 'put', 'archiv', A]], 'nur „archiv“ (wie bisher beim Wählen), nie „archiv-echt“');
  const kvNach = await kv();
  assert.equal(kvNach['archiv-echt'], kvVorher['archiv-echt']);
  await page.waitForFunction(() => [...document.querySelectorAll('.karte')].some(k => /26\.9008/.test(k.textContent) && k.querySelector('.kenn.rot')));
  ok('G4: anderen Archivordner von Hand gewählt → Band weg, rote ÜBUNG-Zeile wieder da; „archiv-echt“ unverändert');

  // archiv-echt da, aber BüroKit im echten Archiv; Ordner in _Spektron-Uebung ohne archiv-echt; falsche Tiefe → kein Band
  for (const [beschreibung, setzen] of [
    ['echtes Archiv, Übung woanders', async () => {}],
    ['Übungsordner ohne archiv-echt', async (A) => { const a = await (await navigator.storage.getDirectory()).getDirectoryHandle(A); return [await (await a.getDirectoryHandle('_Spektron-Uebung')).getDirectoryHandle('Übung Nad'), null]; }],
    ['_Spektron-Uebung selbst', async (A) => { const a = await (await navigator.storage.getDirectory()).getDirectoryHandle(A); return [await a.getDirectoryHandle('_Spektron-Uebung'), a]; }],
  ]){
    await page.evaluate(async ([A, f]) => {
      const r = await (eval(f))(A);
      if (!r) return;
      await new Promise(ok => { const q = indexedDB.open('mosaik-suite'); q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'), s = t.objectStore('kv'); s.put(r[0], 'archiv'); r[1] ? s.put(r[1], 'archiv-echt') : s.delete('archiv-echt'); t.oncomplete = () => { q.result.close(); ok(); }; }; });
    }, [A, setzen.toString()]);
    await page.reload(); await page.waitForFunction(() => !document.getElementById('ansicht').hidden); await page.waitForTimeout(400);
    assert.equal(await page.locator('#uebungBand').count(), 0, beschreibung);
  }
  ok('G4: kein Band ohne echte Übung (echtes Archiv mit „archiv-echt“, Übungsordner ohne „archiv-echt“, Ordner _Spektron-Uebung selbst)');
  assert.deepEqual(errors, []);

  }
  /* ---------- G4 mit der echten Übung der Projektzentrale ---------- */
  if (teil('G4')){
  if (PZ){
    require(path.join(PZ, 'tests', 'spektron-start-test.cjs'))(browser, '26.0560');
    const c2 = await browser.newContext({ viewport: { width: 1366, height: 860 }, serviceWorkers: 'block', timezoneId: 'Europe/Berlin', locale: 'de-DE' });
    await c2.addInitScript(() => { try{ localStorage.setItem('willkommen-gelesen', '1'); localStorage.setItem('buerokit-ich', 'Nad'); }catch(e){} });
    const pz = await c2.newPage(), e2 = []; pz.on('pageerror', e => e2.push(e.message));
    await pz.goto(url('/Projektzentrale/manifest.webmanifest'));
    await pz.evaluate(async () => {
      const r = await navigator.storage.getDirectory(), a = await r.getDirectoryHandle('Mosaik Archivordner', { create: true });
      const put = async (d, n, t) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
      await put(a, '_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Nad', appKuerzel: 'Nad', name: 'Nadine Test', aktiv: true }, { ordnerKuerzel: 'Ric', appKuerzel: 'Ric', name: 'Rita Beispiel', aktiv: true }] }));
      const p = await a.getDirectoryHandle('26.0612 Teststraße Köln Ric', { create: true });
      await put(await p.getDirectoryHandle('_Spektron', { create: true }), '_Projekt.json', JSON.stringify({ format: 'mosaik-projekt', version: 1, projektnummer: '26.0612', objekt: 'Erfunden', nutzung: 'Wohnen' }));
      await new Promise((ok, no) => { const q = indexedDB.open('mosaik-suite', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onerror = () => no(q.error);
        q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(a, 'archiv'); t.oncomplete = () => { q.result.close(); ok(); }; }; });
    });
    await pz.goto(url('/buerokit/index.html'));
    await pz.evaluate(async () => { const a = await (await navigator.storage.getDirectory()).getDirectoryHandle('Mosaik Archivordner');
      await window.BueroAufgaben.aufgabeAnlegen(await a.getDirectoryHandle('26.0612 Teststraße Köln Ric'), { art: 'gutachten', von: 'Ric', word: 'Mitteilungen/1._Mitteilung_26.0612.docx', empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: 'Muster AG' }] }); });
    await pz.goto(url('/Projektzentrale/index.html'));
    await pz.locator('#btnMehr').click(); await pz.locator('#btnUebung').click();
    await pz.locator('#dYes', { hasText: 'Anlegen und wechseln' }).click();
    await pz.locator('#uebIch').selectOption('Ric'); await pz.locator('#dYes', { hasText: 'Weiter' }).click();
    await pz.locator('#uebungBand').waitFor({ timeout: 20000 });
    const bk = await c2.newPage(); bk.on('pageerror', e => e2.push(e.message));
    await bk.goto(url('/buerokit/index.html'));
    await bk.locator('#uebungBand').waitFor({ timeout: 15000 });
    await bk.waitForFunction(() => document.getElementById('menueArchiv').textContent && !document.getElementById('ansicht').hidden);
    assert.equal(await bk.locator('#menueArchiv').textContent(), 'Übung Ric');
    assert.equal(await bk.locator('.karte', { hasText: '26.0612' }).count(), 0);
    await pz.locator('#uebEnde').click(); await pz.waitForFunction(() => !document.getElementById('uebungBand'));
    await bk.reload(); await bk.locator('.karte', { hasText: '26.0612' }).waitFor();
    assert.equal(await bk.locator('#uebungBand').count(), 0);
    assert.deepEqual(e2, []);
    await c2.close();
    ok('G4 mit der echten Projektzentrale: Übung begonnen → BüroKit zeigt das Band im Übungsordner; „Übung beenden“ + neu laden → echte Aufgabe, kein Band');
  }
  }
  console.log('bugrun-1.13.1-browser: alle Fälle bestanden');
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); if (altRoot) fs.rmSync(altRoot, { recursive: true, force: true }); });
