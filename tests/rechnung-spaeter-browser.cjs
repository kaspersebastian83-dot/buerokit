// 1.12.0 Rechnung „später – mit der nächsten Mitteilung“ im echten Browser (OPFS, erfundene Daten):
//  A. Projekt mit einer Übergabe ohne „später“: Karten wie 1.11.0 (Git-Historie, gleiche Adresse), Öffnen schreibt keine Datei, nur der neue Knopf
//  B. Später-Knopf → Gruppe „Rechnung später“, Kachel zählt sie nicht; Träger „gilt auch für“; Abbrechen (kein Vermerk), Nein (einer), danach
//     „frühere Rechnung“ mit Stand an der Später-Karte
//  C. Ja → zwei Vermerke (mit), Verlauf „Rechnung ✓ (mit der 2. Mitteilung)“
//  D. frühere inzwischen auf „jetzt“ gestellt → nicht mitgehakt, genannt; D2 (Bastis Prüffall): inzwischen auf „jetzt“ und wieder zurück
//     auf „später“ gestellt → das alte „Ja“ hakt sie nicht mit ab, die aktuelle Rechnung bleibt vermerkt, Hinweis zur Prüfung;
//     D3 (Codex #19): Lesen nach dem Vermerk der aktuellen Rechnung scheitert → niemand wird mitgehakt, Hinweis;
//     D4: Knöpfe bleiben gesperrt, bis auch die frühere geschrieben ist; D5: aktuelle Rechnung in einem anderen Fenster zurückgenommen → niemand mitgehakt
//  E. Erinnerung: Vormerkung vor 9 Wochen ohne Träger → zurück in „Rechnung schreiben“ mit gelber Zeile, „Wieder später“; mit Träger bleibt sie später
//  F. „frühere Rechnung“ ohne Stand; „Doch jetzt abrechnen“
//  H. (Codex #19) Rechnung des Trägers zurückgenommen → die mitgehakte frühere wieder „später“, Träger zeigt wieder „gilt auch für“
//  H3. (Codex #19, Runde 5) das Fenster kennt die Mit-Abhakung noch nicht (anderes Fenster hat sie gerade geschrieben) → „rückgängig“ findet sie trotzdem
//  H4. (Codex #19, Runde 6) dazu scheitert das Lesen nach dem Zurücknehmen → Warnung, obwohl das Fenster die Mit-Abhakung nicht kannte
//  H5. (Codex #19, Runde 7) Kollegin hakt die aktuelle Rechnung fast gleichzeitig wieder ab, während die frühere zurückgesetzt wird → Warnung
//  H6. (Codex #19, Runde 8) Kollegin rechnet die frühere eigens ab, unmittelbar bevor sie zurückgesetzt wird → Warnung
//  H7. (Codex #19, Runde 9) Lesen nach dem Zurücksetzen scheitert → „nicht geprüft“ statt Prüfung mit altem Stand
//  D8. (Codex #19, Runde 11) aktuelle Rechnung wird zurückgenommen, unmittelbar nachdem die frühere mitgehakt wurde → frühere wieder „später“, Warnung
//  D9–D11. (1.13.0, Bastis Hinweis zu 1.12.0) Träger zurückgenommen, die früheren kommen wieder auf „später“: scheitert das Schreiben bei einer,
//     wird sie mit Namen als „weiter abgerechnet“ genannt (D9); eine inzwischen eigens abgerechnete bleibt abgerechnet und wird genannt (D10);
//     wird sie fast gleichzeitig eigens abgerechnet, sagt BüroKit es (D11)
//  D6/D7. (Codex #19, Runde 6) Kollegin rechnet fast gleichzeitig selbst ab (beim Mithaken bzw. bei „Doch jetzt abrechnen“) → Warnung
//  I. (Review) Kollegin rechnet die frühere ab, während die Rückfrage offen ist → „Ja“ speichert nichts, Warnung
//  J. (Codex #19, Runde 10) halb geschriebene Vermerk-Datei im Projekt → „später“ speichert nichts; Neulesen nach „später“ scheitert → „nicht geprüft“
//  G. echtes BüroKit 1.11.0 zeigt eine Später-Aufgabe als „Rechnung schreiben“, ohne Fehlerzeile
// node tests/rechnung-spaeter-browser.cjs [chromium]   (braucht die Git-Historie bis 1.11.0, in CI fetch-depth 0)
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), http = require('node:http'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.join(__dirname, '..'), browserName = process.argv[2] || 'chromium', STAND_1_11 = '7c6ceb9';
let browser, server, altRoot = '';
(async () => {
  try{
    altRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'buerokit-1.11.0-'));
    execFileSync('sh', ['-c', `git -C "${root}" archive ${STAND_1_11} | tar -x -C "${altRoot}"`]);
  }catch(e){ if (process.env.GIT_HISTORIE_PFLICHT) throw Error('BüroKit 1.11.0 nicht aus der Git-Historie: ' + e.message); altRoot = ''; console.log('(BüroKit 1.11.0 nicht in der Git-Historie – Vergleich übersprungen)'); }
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
  await ctx.addInitScript(() => { try{ localStorage.setItem('buerokit-ich', 'Nad'); }catch(e){} window.showDirectoryPicker = async () => navigator.storage.getDirectory(); });
  const errors = [], dialoge = [];
  const seite = async p => { const pg = await ctx.newPage(); pg.on('pageerror', e => errors.push(p + ': ' + e.message)); pg.on('dialog', d => { dialoge.push(d.message()); d.accept(); }); await pg.goto(url(p)); return pg; };
  const ok = s => console.log(`OK ${browserName}: ${s}`);
  const page = await seite('/neu/index.html');
  await page.waitForFunction(() => window.BueroAufgaben);

  // ---------- erfundene Projekte ----------
  const anlegen = (name, o) => page.evaluate(async ([name, o]) => {
    const B = window.BueroAufgaben, r = await navigator.storage.getDirectory();
    const put = async (d, n, t) => { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); };
    await put(r, '_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Nad', appKuerzel: 'Nad', name: 'Nadine Test', aktiv: true }, { ordnerKuerzel: 'Ka', appKuerzel: 'Ka', name: 'Dr. Sebastian Test', aktiv: true }, { ordnerKuerzel: 'Ben', appKuerzel: 'Ben', name: 'Ben Test', aktiv: true }] }));
    const p = await r.getDirectoryHandle(name, { create: true }), nr = name.slice(0, 7), ids = [];
    const m = await p.getDirectoryHandle('Mitteilungen', { create: true });
    for (let i = 1; i <= o.n; i++){
      await put(m, `${i}._Mitteilung_${nr}.docx`, 'Synthetic placeholder');
      const a = await B.aufgabeAnlegen(p, { art: 'gutachten', titel: 'Gutachten', von: 'Ka', word: `Mitteilungen/${i}._Mitteilung_${nr}.docx`,
        empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: 'Muster Versicherung AG\nMusterweg 5' }], anlagen: [`Fotos/Bilddokumentation_${nr}.pdf`] });
      ids.push(a.id);
      if (i <= (o.versandt ?? o.n)) for (const s of ['gegenlesen', 'pdf']) await B.vermerken(p, { aufgabe: a.id, schritt: s, von: 'Nad' });
      if (i <= (o.versandt ?? o.n)) await B.vermerken(p, { aufgabe: a.id, schritt: 'versand', empfaenger: a.empfaenger[0].id, von: 'Nad', datum: '2026-11-29' });
      await new Promise(res => setTimeout(res, 15));
    }
    if (o.stand !== false) await put(await p.getDirectoryHandle('Abrechnung', { create: true }), `${nr}_Aufwand_2026-08-16.json`, JSON.stringify({ format: 'aufwandkit-stand', version: 1, projekt: name,
      erstellt: '2026-08-16T10:00:00.000Z', von: 'Ka', titel: [{ nr: 1, text: 'Ortstermin\nZeitaufwand', zeilen: [{ nr: '1.001', text: 'Sachverständiger', menge: 3.5, einheit: 'Std.' }] }], hinweise: [], netto: null, quellen: [] }));
    return ids;
  }, [name, o]);
  const mod = (name, f, arg) => page.evaluate(async ([name, f, arg]) => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name); return window.BueroAufgaben[f](p, arg); }, [name, f, arg]);
  const handVermerk = (name, o) => page.evaluate(async ([name, o]) => {
    const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name), id = crypto.randomUUID();
    const v = await (await p.getDirectoryHandle('_Buero', { create: true })).getDirectoryHandle('vermerke', { create: true });
    const w = await (await v.getFileHandle(id + '.json', { create: true })).createWritable();
    await w.write(JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'vermerk', id, von: 'Nad', ...o }, null, 1) + '\n'); await w.close();
  }, [name, o]);
  const dateien = name => page.evaluate(async name => {
    const out = {}, p = await (await navigator.storage.getDirectory()).getDirectoryHandle(name);
    const lauf = async (d, pre) => { for await (const [n, h] of d.entries()){ if (h.kind === 'directory') await lauf(h, pre + n + '/'); else out[pre + n] = await (await h.getFile()).text(); } };
    await lauf(p, ''); return out;
  }, name);
  const vermerke = async name => Object.entries(await dateien(name)).filter(([k]) => k.startsWith('_Buero/vermerke/')).map(([, t]) => JSON.parse(t)).sort((a, b) => a.zeit.localeCompare(b.zeit));
  const neuLesen = async (pg = page) => { await pg.evaluate(() => { document.querySelector('[data-menue="neu"]').click(); }); await pg.waitForFunction(() => /aktualisiert/.test(document.getElementById('stand').textContent)); await pg.waitForTimeout(300); };
  const fertig = (pg = page) => pg.waitForFunction(() => !document.querySelector('#liste button[data-s]:disabled, #liste button[data-akt]:disabled'));
  const kachel = async (pg = page) => (await pg.locator('#kacheln').innerText()).replace(/\s+/g, ' ');
  const karte = (gruppe, text, pg = page) => pg.locator(`${gruppe} .karte`).filter({ has: pg.locator('.titel, .nr', { hasText: text }) });
  const aufklappen = async k => { if (!(await k.locator('.ausklapp').count())) await k.locator('button[data-mehr]').first().click(); await k.locator('.block .aktionen, .block .ampel').first().waitFor(); await page.waitForFunction(() => !/werden gelesen/.test(document.getElementById('liste').textContent)); };

  const A = '26.0120 Einmal Ka', Bp = '26.0121 Zweimal Ka', C = '26.0122 Ja Ka', I = '26.0127 Doppelt Ka', D2 = '26.0128 Zurueck Ka', D3 = '26.0129 Lesefehler Ka', D4 = '26.0130 Gesperrt Ka', H3 = '26.0132 Veraltet Ka', H4 = '26.0135 Unlesbar Ka', H5 = '26.0136 Wieder Ka', H6 = '26.0137 Eigens Ka', H7 = '26.0138 Ungeprueft Ka', J = '26.0139 Halb Ka', D6 = '26.0133 Zugleich Ka', D8 = '26.0140 Danach Ka', D7 = '26.0134 Jetzt Ka', D5 = '26.0131 Zurueckgenommen Ka', D = '26.0123 Geaendert Ka', E = '26.0124 Erinnerung Ka', E2 = '26.0125 Traeger Ka', F = '26.0126 Ohnestand Ka';
  await anlegen(A, { n: 1 });
  const [b1, b2] = await anlegen(Bp, { n: 2, versandt: 1 });
  const [c1, c2] = await anlegen(C, { n: 2 });
  const [d1, d2] = await anlegen(D, { n: 2 });
  const [e1] = await anlegen(E, { n: 1 });
  const [e21] = await anlegen(E2, { n: 2, versandt: 1 });
  await anlegen(F, { n: 2, stand: false });
  const [i1] = await anlegen(I, { n: 2 });
  const [d21, d22] = await anlegen(D2, { n: 2 });
  const [d31, d32] = await anlegen(D3, { n: 2 });
  const [d41] = await anlegen(D4, { n: 2 });
  const [h31, h32] = await anlegen(H3, { n: 2 });
  const [h41, h42] = await anlegen(H4, { n: 2 });
  const [h51, h52] = await anlegen(H5, { n: 2 });
  const [h61, h62] = await anlegen(H6, { n: 2 });
  const [h71, h72] = await anlegen(H7, { n: 2 });
  await anlegen(J, { n: 1 });
  await anlegen(D6, { n: 2 }); const [d81] = await anlegen(D8, { n: 2 });
  const [d91, d92] = await anlegen('26.0141 Drei Ka', { n: 3 }), [d101] = await anlegen('26.0142 Eigens2 Ka', { n: 2 }), [d111] = await anlegen('26.0143 Knapp Ka', { n: 2 }); await anlegen(D7, { n: 1 });
  const [d51, d52] = await anlegen(D5, { n: 2 });
  const neunWochen = new Date(Date.now() - 63 * 864e5).toISOString();
  await handVermerk(E, { aufgabe: e1, zeit: neunWochen, schritt: 'rechnung', wert: false, spaeter: true });
  await handVermerk(E2, { aufgabe: e21, zeit: neunWochen, schritt: 'rechnung', wert: false, spaeter: true });
  const vorherA = await dateien(A);

  await page.locator('#btnArchiv2').click();
  await page.locator('.karte').first().waitFor();
  await page.waitForTimeout(400);

  // ---------- A ----------
  const kartenText = async (pg, name) => (await pg.locator('.karte', { hasText: name.slice(0, 7) }).allInnerTexts()).map(t => t.replace(/\s+/g, ' '));
  const aNeu = await kartenText(page, A);
  assert.equal(aNeu.length, 1); assert.match(aNeu[0], /^26\.0120 Einmal Dr\. Sebastian Test versandt \S+ \d\d\.\d\d\. 1\._Mitteilung_26\.0120 ✓ Gegenlesen ✓ PDF ✓ Versand 4 Rechnung Rechnung schreiben →$/);
  const kA = karte('section.rechnung', '26.0120');
  await aufklappen(kA);
  await kA.locator('.abr', { hasText: 'Sachverständiger' }).waitFor();
  assert.equal(await kA.locator('button[data-akt="spaeter"]').innerText(), 'Später – mit der nächsten Mitteilung');
  assert.equal(await kA.locator('[data-fruehere], [data-gilt-auch], [data-spaeter-stand]').count(), 0, 'eine Übergabe: keine neue Zeile');
  assert.deepEqual(await dateien(A), vorherA, 'Öffnen und Aufklappen schreibt keine Datei');
  if (altRoot){
    const alt = await seite('/alt/index.html');
    await alt.locator('.karte').first().waitFor(); await alt.waitForTimeout(400);
    assert.match(await alt.locator('#menueVersion').innerText(), /1\.11\.0/);
    assert.deepEqual(await kartenText(alt, A), aNeu, 'Karte wie BüroKit 1.11.0');
    await alt.close();
  }
  ok('A: eine Übergabe ohne „später“ – Karte wie 1.11.0, Öffnen schreibt nichts, nur der neue Knopf');

  // ---------- B ----------
  const kB1 = karte('section.rechnung', '1._Mitteilung_26.0121');
  const vor = await kachel();
  assert.match(vor, /(\d+) Rechnung schreiben/);
  const nVor = +/(\d+) Rechnung schreiben/.exec(vor)[1];
  await aufklappen(kB1);
  dialoge.length = 0;
  await kB1.locator('button[data-akt="spaeter"]').click();
  await karte('#g-spaeter', '1._Mitteilung_26.0121').waitFor({ state: 'attached' });
  await fertig();
  assert.match(dialoge[0], /^Die Rechnung für die 1\. Mitteilung kommt dann mit der nächsten Mitteilung dieses Projekts\. BüroKit erinnert dich nach 8 Wochen, falls keine kommt\.$/);
  assert.equal(+/(\d+) Rechnung schreiben/.exec(await kachel())[1], nVor - 1, 'Kachel zählt die Später-Karte nicht');
  assert.match(await page.locator('#g-spaeter > summary').textContent(), /^Rechnung später \(2\)$/, 'mit 26.0125 (Träger da)');
  assert.equal(await page.evaluate(() => document.getElementById('g-spaeter').open), false, 'zugeklappt');
  await page.locator('#g-spaeter > summary').click();
  const sB1 = karte('#g-spaeter', '1._Mitteilung_26.0121');
  assert.match((await sB1.innerText()).replace(/\s+/g, ' '), /später · seit \d\d\.\d\d\.[\s\S]*wartet auf die Rechnung der 2\. Mitteilung \(beim Büro seit \d\d\.\d\d\.\) – vorgemerkt von Nadine Test[\s\S]*Rechnung später[\s\S]*Doch jetzt abrechnen/);
  const vB = await vermerke(Bp);
  assert.deepEqual(Object.keys(vB.at(-1)), ['format', 'version', 'typ', 'id', 'aufgabe', 'zeit', 'von', 'schritt', 'wert', 'spaeter']);
  assert.equal(vB.at(-1).aufgabe, b1); assert.equal(vB.at(-1).spaeter, true); assert.equal(vB.at(-1).wert, false);
  // Zustand gemerkt
  await page.reload(); await page.locator('.karte').first().waitFor(); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.getElementById('g-spaeter').open), true, 'Aufklappen im Browser gemerkt');
  // 2. Mitteilung versandt → Träger
  const [e2b] = (await mod(Bp, 'projektLesen')).aufgaben.filter(a => a.id === b2).map(a => a.empfaenger);
  for (const s of ['gegenlesen', 'pdf']) await mod(Bp, 'vermerken', { aufgabe: b2, schritt: s, von: 'Nad' });
  await mod(Bp, 'vermerken', { aufgabe: b2, schritt: 'versand', empfaenger: e2b[0].id, von: 'Nad', datum: '2026-11-29' });
  await neuLesen();
  const kB2 = karte('section.rechnung', '2._Mitteilung_26.0121');
  await aufklappen(kB2);
  assert.match((await kB2.locator('[data-gilt-auch]').innerText()), /^Diese Rechnung gilt auch für: 1\. Mitteilung \(später vorgemerkt am \d\d\.\d\d\. von Nadine Test\)\.$/);
  assert.match((await karte('#g-spaeter', '1._Mitteilung_26.0121').innerText()).replace(/\s+/g, ' '), /wartet auf die Rechnung der 2\. Mitteilung/);
  const n0 = (await vermerke(Bp)).length;
  await kB2.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor();
  assert.equal(await page.locator('#mitTitel').innerText(), 'Gilt diese Rechnung auch für die 1. Mitteilung?');
  assert.deepEqual(await page.locator('#dlgMit .knoepfe button').allInnerTexts(), ['Abbrechen', 'Nein, nur diese Mitteilung', 'Ja, auch für die 1. Mitteilung']);
  await page.locator('#mitAbbrechen').click(); await fertig();
  assert.equal((await vermerke(Bp)).length, n0, 'Abbrechen: kein Vermerk');
  await kB2.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor();
  await page.locator('#mitNein').click();
  await karte('#g-erledigt', '2._Mitteilung_26.0121').waitFor({ state: 'attached' }); await fertig();
  const vB2 = await vermerke(Bp);
  assert.equal(vB2.length, n0 + 1, 'Nein: ein Vermerk'); assert.equal(vB2.at(-1).aufgabe, b2); assert.equal('mit' in vB2.at(-1), false); assert.equal(vB2.at(-1).stand, 'Abrechnung/26.0121_Aufwand_2026-08-16.json');
  const sB1b = karte('#g-spaeter', '1._Mitteilung_26.0121');
  assert.match((await sB1b.innerText()).replace(/\s+/g, ' '), /kommt mit der nächsten Mitteilung – vorgemerkt von Nadine Test/);
  await aufklappen(sB1b);
  // 1.13.0 (V12): mit Uhrzeit und Namen der Angaben, sobald sie gelesen sind (bis 1.12.0 nur das Datum aus dem Dateinamen)
  assert.match((await sB1b.locator('[data-fruehere]').innerText()).replace(/\s+/g, ' '),
    /^Zu diesem Projekt gibt es schon eine Rechnung: 2\. Mitteilung, vermerkt am \d\d\.\d\d\.\d{4} von Nadine Test, nach den Angaben vom 16\.08\.2026, 12:00 \(Dr\. Sebastian Test\)\. Die Positionen unten sind das ganze Projekt – bitte nur abrechnen, was noch nicht berechnet ist\.$/);
  ok('B: Später-Knopf → Gruppe (Kachel zählt nicht, zugeklappt, gemerkt); Träger „gilt auch für“; Abbrechen kein Vermerk, Nein einer; „frühere Rechnung“ mit Stand');

  // ---------- C ----------
  const kC1 = karte('section.rechnung', '1._Mitteilung_26.0122');
  await aufklappen(kC1);
  await kC1.locator('button[data-akt="spaeter"]').click();
  await karte('#g-spaeter', '1._Mitteilung_26.0122').waitFor({ state: 'attached' }); await fertig();
  const kC2 = karte('section.rechnung', '2._Mitteilung_26.0122');
  await aufklappen(kC2);
  const nC = (await vermerke(C)).length;
  await kC2.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor();
  await page.locator('#mitJa').click();
  await karte('#g-erledigt', '1._Mitteilung_26.0122').waitFor({ state: 'attached' }); await fertig();
  const vC = await vermerke(C);
  assert.equal(vC.length, nC + 2, 'Ja: zwei Vermerke');
  const [eigen, mit] = vC.slice(-2);
  assert.equal(eigen.aufgabe, c2); assert.equal('mit' in eigen, false);
  assert.equal(mit.aufgabe, c1); assert.equal(mit.mit, c2); assert.equal(mit.wert, true); assert.equal(mit.stand, 'Abrechnung/26.0122_Aufwand_2026-08-16.json');
  assert.ok(eigen.zeit <= mit.zeit, 'zuerst der eigene Vermerk');
  assert.match(await page.locator('#hinweise').innerText(), /Rechnung vermerkt – auch für die 1\. Mitteilung\./);
  assert.equal(await karte('#g-spaeter', '26.0122').count(), 0);
  await page.evaluate(() => { document.getElementById('g-erledigt').open = true; });
  const eC1 = karte('#g-erledigt', '1._Mitteilung_26.0122');
  await aufklappen(eC1);
  assert.match(await eC1.locator('.ampel.ok').first().innerText(), /✓ Rechnung geschrieben – Nadine Test, .* \(mit der 2\. Mitteilung\)/);
  await eC1.locator('.verlauf summary').click();
  assert.match(await eC1.locator('.verlauf').innerText(), /Rechnung später \(mit der nächsten Mitteilung\)[\s\S]*Rechnung ✓ \(mit der 2\. Mitteilung\)/);
  ok('C: „Ja, auch für die 1. Mitteilung“ → zwei Vermerke (eigener zuerst, dann mit), Verlauf und Haken nennen die 2. Mitteilung');

  // ---------- H ----------
  dialoge.length = 0;
  const nH = (await vermerke(C)).length;
  await page.evaluate(() => { document.getElementById('g-erledigt').open = true; });
  const eC2 = karte('#g-erledigt', '2._Mitteilung_26.0122');
  await aufklappen(eC2);
  await eC2.locator('.ampel.ok button[data-s="rechnung"][data-wert="0"]').click();
  await page.locator('#g-spaeter .karte .titel', { hasText: '1._Mitteilung_26.0122' }).waitFor({ state: 'attached' }); await fertig();
  assert.match(dialoge[0], /zurücknehmen\?\n\nDiese Rechnung galt auch für die 1\. Mitteilung\. Sie steht dann wieder unter „Rechnung später“/);
  const vH = await vermerke(C);
  assert.equal(vH.length, nH + 2); assert.equal(vH.at(-2).aufgabe, c2); assert.equal(vH.at(-2).wert, false);
  assert.deepEqual([vH.at(-1).aufgabe, vH.at(-1).wert, vH.at(-1).spaeter], [c1, false, true]);
  assert.match((await karte('#g-spaeter', '1._Mitteilung_26.0122').innerText()).replace(/\s+/g, ' '), /wartet auf die Rechnung der 2\. Mitteilung/);
  await aufklappen(karte('section.rechnung', '2._Mitteilung_26.0122'));
  assert.match(await karte('section.rechnung', '2._Mitteilung_26.0122').locator('[data-gilt-auch]').innerText(), /gilt auch für: 1\. Mitteilung/);
  ok('H: Rechnung des Trägers zurückgenommen → frühere wieder „später“ (eigener Vermerk), Träger zeigt wieder „gilt auch für“');
  // H2 (Codex #19): Neulesen nach dem Zurücknehmen scheitert einmal → die frühere kommt trotzdem wieder auf „später“
  const kC2b = karte('section.rechnung', '2._Mitteilung_26.0122');
  await kC2b.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor(); await page.locator('#mitJa').click();
  await karte('#g-erledigt', '1._Mitteilung_26.0122').waitFor({ state: 'attached' }); await fertig();
  const nH2 = (await vermerke(C)).length;
  // 1. Aufruf = frisches Lesen vor der Rückfrage, 2. = Neulesen nach dem gespeicherten Haken → nur dieses scheitert
  await page.evaluate(() => { const echt = window.projektNeu; let n = 0; window.projektNeu = async x => { if (++n === 2) throw Error('Laufwerk kurz weg'); return echt(x); }; });
  const eC2b = karte('#g-erledigt', '2._Mitteilung_26.0122');
  await aufklappen(eC2b);
  await eC2b.locator('.ampel.ok button[data-s="rechnung"][data-wert="0"]').click();
  await karte('#g-spaeter', '1._Mitteilung_26.0122').waitFor({ state: 'attached' }); await fertig();
  const vH2 = await vermerke(C);
  assert.equal(vH2.length, nH2 + 2, 'trotz gescheitertem Neulesen beide Vermerke'); assert.equal(vH2.at(-1).spaeter, true);
  assert.match(await page.locator('#hinweise').innerText(), /Gespeichert \(26\.0122 Ja Ka\), aber die Liste ließ sich gerade nicht neu lesen/);
  ok('H2: Neulesen scheitert nach dem Zurücknehmen → frühere trotzdem wieder „später“, Meldung „gespeichert“');
  // H3: im Fenster ist die 2. abgerechnet, die 1. noch „später“; ein anderes Fenster hakt die 1. gerade mit ab – dieses Fenster liest nicht neu
  await mod(H3, 'vermerken', { aufgabe: h31, schritt: 'rechnung', wert: false, spaeter: true, von: 'Ben' });
  await page.waitForTimeout(20);
  await mod(H3, 'vermerken', { aufgabe: h32, schritt: 'rechnung', von: 'Ben' });
  await neuLesen();
  await page.waitForTimeout(20);
  await mod(H3, 'vermerken', { aufgabe: h31, schritt: 'rechnung', von: 'Ben', mit: h32 });   // anderes Fenster, nach dem letzten Lesen
  dialoge.length = 0;
  await page.evaluate(() => { document.getElementById('g-erledigt').open = true; });
  const eH32 = karte('#g-erledigt', '2._Mitteilung_26.0132');
  await aufklappen(eH32);
  const nH3 = (await vermerke(H3)).length;
  await eH32.locator('.ampel.ok button[data-s="rechnung"][data-wert="0"]').click();
  for (let i = 0; i < 100 && (await vermerke(H3)).length < nH3 + 2; i++) await page.waitForTimeout(100);
  await fertig();
  assert.equal(await karte('#g-spaeter', '1._Mitteilung_26.0132').count(), 1);
  assert.match(dialoge[0], /Diese Rechnung galt auch für die 1\. Mitteilung/, 'Rückfrage kennt die frisch gelesene Mit-Abhakung');
  const vH3 = (await vermerke(H3)).filter(v => v.schritt === 'rechnung');
  assert.deepEqual(vH3.slice(-2).map(v => [v.aufgabe === h31 ? '1' : '2', v.wert, !!v.spaeter]), [['2', false, false], ['1', false, true]]);
  ok('H3: Fenster kannte die Mit-Abhakung nicht → „rückgängig“ liest frisch und stellt die 1. wieder auf „später“');
  // H4: wie H3, aber nach dem Klick lässt sich das Projekt nicht lesen (vor der Rückfrage, nach dem Speichern und vor dem Zurücksetzen)
  await mod(H4, 'vermerken', { aufgabe: h41, schritt: 'rechnung', wert: false, spaeter: true, von: 'Ben' });
  await page.waitForTimeout(20);
  await mod(H4, 'vermerken', { aufgabe: h42, schritt: 'rechnung', von: 'Ben' });
  await neuLesen();
  await page.waitForTimeout(20);
  await mod(H4, 'vermerken', { aufgabe: h41, schritt: 'rechnung', von: 'Ben', mit: h42 });
  await page.evaluate(() => { document.getElementById('g-erledigt').open = true; });
  const eH42 = karte('#g-erledigt', '2._Mitteilung_26.0135');
  await aufklappen(eH42);
  await page.evaluate(() => { const B = window.BueroAufgaben, echt = B.projektLesen; let aus = 3; window.__echt = () => { B.projektLesen = echt; };
    B.projektLesen = async d => { if (aus > 0){ aus--; throw Error('Laufwerk kurz weg'); } return echt(d); }; });
  await eH42.locator('.ampel.ok button[data-s="rechnung"][data-wert="0"]').click();
  await page.locator('#hinweise', { hasText: 'frühere Mitteilungen, die mit dieser Rechnung abgehakt sind' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Nicht gespeichert für frühere Mitteilungen, die mit dieser Rechnung abgehakt sind \(das Projekt ließ sich gerade nicht vollständig lesen: Laufwerk kurz weg\)/);
  ok('H4: Lesen scheitert nach dem Zurücknehmen → Warnung, auch wenn das Fenster die Mit-Abhakung nicht kannte');
  // H5: 1. mit der 2. abgehakt; beim Zurücknehmen hakt Ben die 2. unmittelbar vor dem Zurücksetzen der 1. wieder ab
  await mod(H5, 'vermerken', { aufgabe: h51, schritt: 'rechnung', wert: false, spaeter: true, von: 'Ben' }); await page.waitForTimeout(15);
  await mod(H5, 'vermerken', { aufgabe: h52, schritt: 'rechnung', von: 'Ben' }); await page.waitForTimeout(15);
  await mod(H5, 'vermerken', { aufgabe: h51, schritt: 'rechnung', von: 'Ben', mit: h52 });
  await neuLesen();
  await page.evaluate(() => { document.getElementById('g-erledigt').open = true; });
  const eH52 = karte('#g-erledigt', '2._Mitteilung_26.0136');
  await aufklappen(eH52);
  await page.evaluate(([t]) => { const B = window.BueroAufgaben, schreib = B.vermerken; window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => { if (v.spaeter && v.von !== 'Ben'){ await schreib(d, { aufgabe: t, schritt: 'rechnung', von: 'Ben' }); await new Promise(x => setTimeout(x, 15)); } return schreib(d, v); }; }, [h52]);
  await eH52.locator('.ampel.ok button[data-s="rechnung"][data-wert="0"]').click();
  await page.locator('#hinweise', { hasText: 'fast gleichzeitig wieder als geschrieben' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Achtung: Ben Test hat die Rechnung der 2\. Mitteilung fast gleichzeitig wieder als geschrieben vermerkt .* Die 1\. Mitteilung steht jetzt unter „Rechnung später“/);
  for (let i = 0; i < 50 && !(await vermerke(H5)).some(v => v.aufgabe === h51 && v.spaeter && v.von === 'Nad'); i++) await page.waitForTimeout(100);
  assert.match((await karte('#g-spaeter', '1._Mitteilung_26.0136').innerText()).replace(/\s+/g, ' '), /die 2\. Mitteilung ist am \d\d\.\d\d\. ohne diese abgerechnet/);
  ok('H5: aktuelle Rechnung fast gleichzeitig wieder abgehakt → Warnung, frühere sichtbar „später“ mit „ohne diese abgerechnet“');
  // H6: wie H5, aber Ben rechnet die 1. eigens ab (Haken ohne „mit“), unmittelbar bevor sie zurückgesetzt wird
  await mod(H6, 'vermerken', { aufgabe: h61, schritt: 'rechnung', wert: false, spaeter: true, von: 'Ben' }); await page.waitForTimeout(15);
  await mod(H6, 'vermerken', { aufgabe: h62, schritt: 'rechnung', von: 'Ben' }); await page.waitForTimeout(15);
  await mod(H6, 'vermerken', { aufgabe: h61, schritt: 'rechnung', von: 'Ben', mit: h62 });
  await neuLesen();
  await page.evaluate(() => { document.getElementById('g-erledigt').open = true; });
  const eH62 = karte('#g-erledigt', '2._Mitteilung_26.0137');
  await aufklappen(eH62);
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken; window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => { if (v.spaeter && v.von !== 'Ben'){ await schreib(d, { aufgabe: v.aufgabe, schritt: 'rechnung', von: 'Ben' }); await new Promise(x => setTimeout(x, 15)); } return schreib(d, v); }; });
  await eH62.locator('.ampel.ok button[data-s="rechnung"][data-wert="0"]').click();
  await page.locator('#hinweise', { hasText: 'fast gleichzeitig eigens vermerkt' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Achtung: Ben Test hat die Rechnung der 1\. Mitteilung fast gleichzeitig eigens vermerkt/);
  assert.doesNotMatch(await page.locator('#hinweise').innerText(), /26\.0137[^\n]*wieder als geschrieben/);
  ok('H6: frühere fast gleichzeitig eigens abgerechnet, während sie zurückgesetzt wird → Warnung');
  // H7: Lesevorgänge beim Zurücknehmen: 1. vor dem Fragen, 2. nach dem eigenen Haken, 3. vor dem Zurücksetzen, 4. danach → nur der 4. scheitert
  await mod(H7, 'vermerken', { aufgabe: h71, schritt: 'rechnung', wert: false, spaeter: true, von: 'Ben' }); await page.waitForTimeout(15);
  await mod(H7, 'vermerken', { aufgabe: h72, schritt: 'rechnung', von: 'Ben' }); await page.waitForTimeout(15);
  await mod(H7, 'vermerken', { aufgabe: h71, schritt: 'rechnung', von: 'Ben', mit: h72 });
  await neuLesen();
  await page.evaluate(() => { document.getElementById('g-erledigt').open = true; });
  const eH72 = karte('#g-erledigt', '2._Mitteilung_26.0138');
  await aufklappen(eH72);
  await page.evaluate(() => { const B = window.BueroAufgaben, echt = B.projektLesen; let n = 0; window.__echt = () => { B.projektLesen = echt; }; B.projektLesen = async d => { if (++n === 4) throw Error('Laufwerk kurz weg'); return echt(d); }; });
  await eH72.locator('.ampel.ok button[data-s="rechnung"][data-wert="0"]').click();
  await page.locator('#hinweise', { hasText: 'ist nicht geprüft' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Zurückgesetzt \(1\. Mitteilung\), aber die Liste ließ sich danach nicht neu lesen – ob eine Kollegin fast gleichzeitig abgerechnet hat, ist nicht geprüft/);
  ok('H7: Lesen nach dem Zurücksetzen scheitert → Hinweis „nicht geprüft“');

  // ---------- I ----------
  const kI1 = karte('section.rechnung', '1._Mitteilung_26.0127');
  await aufklappen(kI1);
  await kI1.locator('button[data-akt="spaeter"]').click();
  await page.locator('#g-spaeter .karte .titel', { hasText: '1._Mitteilung_26.0127' }).waitFor({ state: 'attached' }); await fertig();
  const kI2 = karte('section.rechnung', '2._Mitteilung_26.0127');
  await aufklappen(kI2);
  await kI2.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor();
  await mod(I, 'vermerken', { aufgabe: i1, schritt: 'rechnung', von: 'Ben' });   // Kollegin rechnet die 1. inzwischen ab
  const nI = (await vermerke(I)).length;
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'inzwischen abgerechnet' }).waitFor(); await fertig();
  assert.match(await page.locator('#hinweise').innerText(), /die 1\. Mitteilung hat Ben Test inzwischen abgerechnet .*Nichts gespeichert\./);
  assert.equal((await vermerke(I)).length, nI, 'nichts gespeichert');
  await neuLesen();
  assert.match(await page.locator('#hinweise').innerText(), /inzwischen abgerechnet/, 'Meldung übersteht das Neulesen');
  ok('I: frühere während der Rückfrage abgerechnet → „Ja“ speichert nichts, Warnung bleibt stehen');

  // ---------- D ----------
  const kD1 = karte('section.rechnung', '1._Mitteilung_26.0123');
  await aufklappen(kD1);
  await kD1.locator('button[data-akt="spaeter"]').click();
  await karte('#g-spaeter', '1._Mitteilung_26.0123').waitFor({ state: 'attached' }); await fertig();
  const kD2 = karte('section.rechnung', '2._Mitteilung_26.0123');
  await aufklappen(kD2);
  await kD2.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor();
  await mod(D, 'vermerken', { aufgabe: d1, schritt: 'rechnung', wert: false, von: 'Ben' });   // Kollegin stellt die 1. inzwischen auf „jetzt“
  const nD = (await vermerke(D)).length;
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'Nicht mitgehakt' }).waitFor(); await fertig();
  assert.match(await page.locator('#hinweise').innerText(), /Nicht mitgehakt: 1\. Mitteilung \(inzwischen auf „jetzt“ gestellt\)/);
  const vD = await vermerke(D);
  assert.equal(vD.length, nD + 1, 'nur der eigene Vermerk'); assert.equal(vD.at(-1).aufgabe, d2);
  assert.ok(await karte('section.rechnung', '1._Mitteilung_26.0123').count(), '1. steht wieder unter „Rechnung schreiben“');
  ok('D: frühere inzwischen geändert → nicht mitgehakt, in der Meldung genannt');
  // D2: Kollegin stellt die 1. auf „jetzt“ und gleich wieder auf „später“, während bei Nadine die Rückfrage offen ist
  const kD21 = karte('section.rechnung', '1._Mitteilung_26.0128');
  await aufklappen(kD21);
  await kD21.locator('button[data-akt="spaeter"]').click();
  await page.locator('#g-spaeter .karte .titel', { hasText: '1._Mitteilung_26.0128' }).waitFor({ state: 'attached' }); await fertig();
  const kD22 = karte('section.rechnung', '2._Mitteilung_26.0128');
  await aufklappen(kD22);
  await kD22.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor();
  await mod(D2, 'vermerken', { aufgabe: d21, schritt: 'rechnung', wert: false, von: 'Ben' });                 // „Doch jetzt abrechnen“
  await page.waitForTimeout(20);
  await mod(D2, 'vermerken', { aufgabe: d21, schritt: 'rechnung', wert: false, spaeter: true, von: 'Ben' });  // … und wieder „später“
  const nD2 = (await vermerke(D2)).length;
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'neu auf „später“ gestellt' }).waitFor(); await fertig();
  assert.match(await page.locator('#hinweise').innerText(), /Nicht mitgehakt: 1\. Mitteilung \(inzwischen geändert und neu auf „später“ gestellt – bitte prüfen, ob sie mit dieser Rechnung abgerechnet ist\)/);
  const vD2 = await vermerke(D2);
  assert.equal(vD2.length, nD2 + 1, 'nur die aktuelle Rechnung'); assert.equal(vD2.at(-1).aufgabe, d22); assert.equal(vD2.at(-1).wert, true);
  assert.ok(!vD2.some(v => v.aufgabe === d21 && v.schritt === 'rechnung' && v.wert), 'die 1. ist nicht abgerechnet');
  assert.equal(await karte('#g-spaeter', '1._Mitteilung_26.0128').count(), 1, 'die 1. bleibt unter „Rechnung später“');
  assert.equal(await karte('#g-erledigt', '2._Mitteilung_26.0128').count(), 1, 'die aktuelle Rechnung bleibt vermerkt');
  ok('D2: frühere inzwischen auf „jetzt“ und wieder „später“ → nicht mitgehakt, bleibt „später“, Hinweis; aktuelle Rechnung vermerkt');
  // D3: nach dem Vermerk der aktuellen Rechnung scheitern die nächsten beiden Lesevorgänge (Neulesen und frisches Lesen vor dem Mithaken)
  const kD31 = karte('section.rechnung', '1._Mitteilung_26.0129');
  await aufklappen(kD31);
  await kD31.locator('button[data-akt="spaeter"]').click();
  await page.locator('#g-spaeter .karte .titel', { hasText: '1._Mitteilung_26.0129' }).waitFor({ state: 'attached' }); await fertig();
  const kD32 = karte('section.rechnung', '2._Mitteilung_26.0129');
  await aufklappen(kD32);
  await kD32.locator('button.gut[data-s="rechnung"]').click();
  await page.locator('#dlgMit[open]').waitFor();
  const nD3 = (await vermerke(D3)).length;
  await page.evaluate(() => { const B = window.BueroAufgaben, echt = B.projektLesen, schreib = B.vermerken; let aus = 0;
    window.__echt = () => { B.projektLesen = echt; B.vermerken = schreib; };
    B.vermerken = async (d, v) => { const r = await schreib(d, v); if (v.schritt === 'rechnung' && v.wert !== false && !v.mit) aus = 2; return r; };
    B.projektLesen = async d => { if (aus > 0){ aus--; throw Error('Laufwerk kurz weg'); } return echt(d); }; });
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'Nicht mitgehakt: 1. Mitteilung (das Projekt' }).waitFor(); await fertig();
  assert.match(await page.locator('#hinweise').innerText(), /Nicht mitgehakt: 1\. Mitteilung \(das Projekt ließ sich gerade nicht vollständig lesen: Laufwerk kurz weg/);
  const vD3 = await vermerke(D3);
  assert.equal(vD3.length, nD3 + 1, 'nur die aktuelle Rechnung'); assert.equal(vD3.at(-1).aufgabe, d32);
  assert.ok(!vD3.some(v => v.aufgabe === d31 && v.schritt === 'rechnung' && v.wert), 'die 1. ist nicht abgerechnet');
  await page.evaluate(() => window.__echt());
  await neuLesen();
  assert.equal(await karte('#g-spaeter', '1._Mitteilung_26.0129').count(), 1, 'die 1. bleibt unter „Rechnung später“');
  ok('D3: Lesen nach dem Vermerk scheitert → niemand mitgehakt, frühere bleibt „später“, Hinweis');
  const vorbereiten = async (nr) => {
    const k1 = karte('section.rechnung', `1._Mitteilung_${nr}`);
    await aufklappen(k1); await k1.locator('button[data-akt="spaeter"]').click();
    await page.locator('#g-spaeter .karte .titel', { hasText: `1._Mitteilung_${nr}` }).waitFor({ state: 'attached' }); await fertig();
    const k2 = karte('section.rechnung', `2._Mitteilung_${nr}`);
    await aufklappen(k2); await k2.locator('button.gut[data-s="rechnung"]').click();
    await page.locator('#dlgMit[open]').waitFor();
  };
  // D4: der Vermerk an der früheren dauert – solange sind alle Haken-Knöpfe gesperrt
  await vorbereiten('26.0130');
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken;
    window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => { if (v.mit){ window.__mitLaeuft = true; await new Promise(r => setTimeout(r, 1200)); } return schreib(d, v); }; });
  await page.locator('#mitJa').click();
  await page.waitForFunction(() => window.__mitLaeuft);
  assert.equal(await page.evaluate(() => [...document.querySelectorAll('#liste button[data-s], #liste button[data-akt]')].every(b => b.disabled)), true, 'gesperrt, solange die frühere geschrieben wird');
  await karte('#g-erledigt', '1._Mitteilung_26.0130').waitFor({ state: 'attached' }); await fertig();
  await page.evaluate(() => window.__echt());
  assert.deepEqual((await vermerke(D4)).filter(v => v.schritt === 'rechnung' && v.wert).map(v => v.aufgabe === d41 ? 'mit' : 'eigen'), ['eigen', 'mit']);
  ok('D4: Knöpfe bleiben gesperrt, bis auch die frühere Mitteilung vermerkt ist');
  // D5: direkt nach dem Vermerk nimmt eine Kollegin die aktuelle Rechnung zurück (anderes Fenster)
  await vorbereiten('26.0131');
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken;
    window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => { const r = await schreib(d, v);
      if (v.schritt === 'rechnung' && v.wert !== false && !v.mit && v.von !== 'Ben'){ await new Promise(x => setTimeout(x, 15)); await schreib(d, { aufgabe: v.aufgabe, schritt: 'rechnung', wert: false, von: 'Ben' }); }
      return r; }; });
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'inzwischen zurückgenommen' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Nicht mitgehakt: 1\. Mitteilung \(die Rechnung dieser Mitteilung ist inzwischen zurückgenommen\)/);
  assert.ok(!(await vermerke(D5)).some(v => v.aufgabe === d51 && v.schritt === 'rechnung' && v.wert), 'die 1. ist nicht abgerechnet');
  assert.equal(await karte('#g-spaeter', '1._Mitteilung_26.0131').count(), 1);
  ok('D5: aktuelle Rechnung inzwischen zurückgenommen → niemand mitgehakt, frühere bleibt „später“');
  // D6: Ben rechnet die 1. selbst ab, unmittelbar bevor sie mitgehakt wird
  await vorbereiten('26.0133');
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken; window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => { if (v.mit){ await schreib(d, { aufgabe: v.aufgabe, schritt: 'rechnung', von: 'Ben' }); await new Promise(x => setTimeout(x, 15)); } return schreib(d, v); }; });
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'Rechnung der 1. Mitteilung fast gleichzeitig vermerkt' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Achtung: Ben Test hat die Rechnung der 1\. Mitteilung fast gleichzeitig vermerkt/);
  ok('D6: Kollegin rechnet die frühere fast gleichzeitig selbst ab → Warnung nach dem Mithaken');
  // D8: direkt nach dem Mit-Haken nimmt Ben die aktuelle Rechnung zurück
  await vorbereiten('26.0140');
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken; window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => { const r = await schreib(d, v); if (v.mit && v.von !== 'Ben'){ await new Promise(x => setTimeout(x, 15)); await schreib(d, { aufgabe: v.mit, schritt: 'rechnung', wert: false, von: 'Ben' }); } return r; }; });
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'inzwischen zurückgenommen (anderes Fenster)' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Die Rechnung der 2\. Mitteilung wurde inzwischen zurückgenommen \(anderes Fenster\)\. Die 1\. Mitteilung steht deshalb wieder unter „Rechnung später“/);
  const vD8 = (await vermerke(D8)).filter(v => v.aufgabe === d81 && v.schritt === 'rechnung');
  assert.deepEqual([vD8.at(-1).wert, vD8.at(-1).spaeter], [false, true]);
  assert.equal(await karte('#g-spaeter', '1._Mitteilung_26.0140').count(), 1);
  ok('D8: aktuelle Rechnung direkt nach dem Mithaken zurückgenommen → frühere wieder „später“, Warnung');
  // D9: zwei frühere mitgehakt, Träger danach zurückgenommen; das Zurücksetzen der 2. scheitert → sie wird genannt
  for (const n of [1, 2]){ const k = karte('section.rechnung', `${n}._Mitteilung_26.0141`); await aufklappen(k); await k.locator('button[data-akt="spaeter"]').click();
    await page.locator('#g-spaeter .karte .titel', { hasText: `${n}._Mitteilung_26.0141` }).waitFor({ state: 'attached' }); await fertig(); }
  const k93 = karte('section.rechnung', '3._Mitteilung_26.0141'); await aufklappen(k93); await k93.locator('button.gut[data-s="rechnung"]').click(); await page.locator('#dlgMit[open]').waitFor();
  await page.evaluate(([zwei]) => { const B = window.BueroAufgaben, schreib = B.vermerken; let mit = 0; window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => {
      if (v.spaeter && v.von !== 'Ben' && v.aufgabe === zwei) throw Error('Laufwerk kurz weg');
      const r = await schreib(d, v);
      if (v.mit && v.von !== 'Ben' && ++mit === 2){ await new Promise(x => setTimeout(x, 15)); await schreib(d, { aufgabe: v.mit, schritt: 'rechnung', wert: false, von: 'Ben' }); }
      return r; }; }, [d92]);
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'Nicht zurückgesetzt – steht weiter als abgerechnet' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Die 1\. Mitteilung steht deshalb wieder unter „Rechnung später“\. Nicht zurückgesetzt – steht weiter als abgerechnet: 2\. Mitteilung \(Laufwerk kurz weg\)\. Bitte dort in MOS'aik prüfen/);
  const v92 = (await vermerke('26.0141 Drei Ka')).filter(v => v.aufgabe === d92 && v.schritt === 'rechnung');
  assert.equal(v92.at(-1).wert, true, 'die 2. steht wirklich weiter als abgerechnet – und wird genannt');
  ok('D9: Zurücksetzen scheitert bei einer früheren → sie wird mit Namen als „weiter abgerechnet“ genannt');
  // D10: Ben nimmt die aktuelle Rechnung zurück und rechnet die 1. eigens ab – nachdem dieses Fenster das Projekt gelesen hat, aber bevor es
  //      die 1. zurücksetzt → die 1. bleibt abgerechnet (nicht überschrieben) und wird genannt
  await vorbereiten('26.0142');
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken, lesen = window.nachLesen; let dir = null, eins = null;
    window.__echt = () => { B.vermerken = schreib; window.nachLesen = lesen; };
    B.vermerken = async (d, v) => { const r = await schreib(d, v); if (v.mit && v.von !== 'Ben'){ dir = d; eins = v.aufgabe; await new Promise(x => setTimeout(x, 15)); await schreib(d, { aufgabe: v.mit, schritt: 'rechnung', wert: false, von: 'Ben' }); } return r; };
    window.nachLesen = async p => { const r = await lesen(p); if (eins){ await new Promise(x => setTimeout(x, 15)); await schreib(dir, { aufgabe: eins, schritt: 'rechnung', von: 'Ben' }); eins = null; } return r; }; });
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'Inzwischen eigens abgerechnet und darum nicht zurückgesetzt' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Inzwischen eigens abgerechnet und darum nicht zurückgesetzt: 1\. Mitteilung \(Ben Test, /);
  const v101 = (await vermerke('26.0142 Eigens2 Ka')).filter(v => v.aufgabe === d101 && v.schritt === 'rechnung');
  assert.deepEqual([v101.at(-1).wert, v101.at(-1).von, 'mit' in v101.at(-1)], [true, 'Ben', false], 'eigene Rechnung nicht überschrieben');
  assert.equal(await karte('#g-spaeter', '1._Mitteilung_26.0142').count(), 0);
  ok('D10: inzwischen eigens abgerechnete frühere bleibt abgerechnet und wird genannt');
  // D11: Ben rechnet die 1. eigens ab, unmittelbar bevor sie zurück auf „später“ kommt → Warnung
  await vorbereiten('26.0143');
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken; window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => {
      if (v.spaeter && v.von !== 'Ben' && window.__zurueck){ await schreib(d, { aufgabe: v.aufgabe, schritt: 'rechnung', von: 'Ben' }); await new Promise(x => setTimeout(x, 15)); }
      const r = await schreib(d, v);
      if (v.mit && v.von !== 'Ben'){ await new Promise(x => setTimeout(x, 15)); await schreib(d, { aufgabe: v.mit, schritt: 'rechnung', wert: false, von: 'Ben' }); window.__zurueck = true; }
      return r; }; });
  await page.locator('#mitJa').click();
  await page.locator('#hinweise', { hasText: 'fast gleichzeitig eigens abgerechnet, steht jetzt' }).waitFor(); await fertig();
  await page.evaluate(() => { window.__echt(); window.__zurueck = false; });
  assert.match(await page.locator('#hinweise').innerText(), /Die 1\. Mitteilung wurde fast gleichzeitig eigens abgerechnet, steht jetzt aber unter „Rechnung später“ – bitte absprechen/);
  ok('D11: frühere fast gleichzeitig eigens abgerechnet, während sie zurückgesetzt wird → Warnung');
  // D7: „Doch jetzt abrechnen“, während Ben sie fast gleichzeitig als geschrieben vermerkt
  const kD7 = karte('section.rechnung', '1._Mitteilung_26.0134');
  await aufklappen(kD7); await kD7.locator('button[data-akt="spaeter"]').click();
  await page.locator('#g-spaeter .karte .titel', { hasText: '1._Mitteilung_26.0134' }).waitFor({ state: 'attached' }); await fertig();
  await page.evaluate(() => { const B = window.BueroAufgaben, schreib = B.vermerken; window.__echt = () => { B.vermerken = schreib; };
    B.vermerken = async (d, v) => { if (v.schritt === 'rechnung' && v.wert === false && !v.spaeter && v.von !== 'Ben'){ await schreib(d, { aufgabe: v.aufgabe, schritt: 'rechnung', von: 'Ben' }); await new Promise(x => setTimeout(x, 15)); } return schreib(d, v); }; });
  await karte('#g-spaeter', '1._Mitteilung_26.0134').locator('.unten button[data-akt="jetzt"]').click();
  await page.locator('#hinweise', { hasText: 'wieder offen' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Achtung: Ben Test hat die Rechnung fast gleichzeitig als geschrieben markiert .* Jetzt steht sie wieder offen/);
  ok('D7: „Doch jetzt abrechnen“ fast gleichzeitig mit einer geschriebenen Rechnung → Warnung');

  // ---------- E ----------
  const kE = karte('section.rechnung', '1._Mitteilung_26.0124');
  assert.match((await kE.locator('[data-erinnerung]').innerText()).replace(/\s+/g, ' '), /^Später vorgemerkt am \d\d\.\d\d\.\d{4}, seit 8 Wochen keine weitere Mitteilung – jetzt abrechnen oder wieder später\?/);
  assert.equal(await karte('#g-spaeter', '26.0124').count(), 0);
  assert.equal(await karte('#g-spaeter', '1._Mitteilung_26.0125').count(), 1, 'mit Träger: bleibt „später“, auch nach 9 Wochen');
  assert.equal(await page.locator('[data-erinnerung]', { hasText: '' }).count(), 1);
  const vorE = await dateien(E);
  await neuLesen();
  assert.deepEqual(await dateien(E), vorE, 'Anzeigen der Erinnerung schreibt nichts');
  const nE = +/(\d+) Rechnung schreiben/.exec(await kachel())[1];
  await karte('section.rechnung', '1._Mitteilung_26.0124').locator('button[data-akt="wiederSpaeter"]').click();
  await karte('#g-spaeter', '1._Mitteilung_26.0124').waitFor({ state: 'attached' }); await fertig();
  assert.equal(+/(\d+) Rechnung schreiben/.exec(await kachel())[1], nE - 1);
  const vE = await vermerke(E);
  assert.equal(vE.at(-1).spaeter, true); assert.ok(vE.at(-1).zeit > neunWochen);
  ok('E: Erinnerung nach 8 Wochen ohne Träger (gelbe Zeile, Kachel zählt), Anzeigen schreibt nichts; „Wieder später“; mit Träger bleibt sie später');

  // ---------- F ----------
  const kF1 = karte('section.rechnung', '1._Mitteilung_26.0126');
  await aufklappen(kF1);
  dialoge.length = 0;
  await kF1.locator('button.gut[data-s="rechnung"]').click();
  await karte('#g-erledigt', '1._Mitteilung_26.0126').waitFor({ state: 'attached' }); await fertig();
  assert.match(dialoge.join('|'), /keine Rechnungsangaben aus BelegKit/);
  const kF2 = karte('section.rechnung', '2._Mitteilung_26.0126');
  await aufklappen(kF2);
  assert.match((await kF2.locator('[data-fruehere]').innerText()).replace(/\s+/g, ' '), /^Zu diesem Projekt gibt es schon eine Rechnung: 1\. Mitteilung, vermerkt am \d\d\.\d\d\.\d{4} von Nadine Test, ohne Angaben aus BelegKit\./);
  // später und „Doch jetzt abrechnen“ (B3)
  await kF2.locator('button[data-akt="spaeter"]').click();
  await karte('#g-spaeter', '2._Mitteilung_26.0126').waitFor({ state: 'attached' }); await fertig();
  await karte('#g-spaeter', '2._Mitteilung_26.0126').locator('.unten button[data-akt="jetzt"]').click();
  await karte('section.rechnung', '2._Mitteilung_26.0126').waitFor({ state: 'attached' }); await fertig();
  const vF = await vermerke(F);
  assert.equal(vF.at(-1).wert, false); assert.equal('spaeter' in vF.at(-1), false);
  await karte('section.rechnung', '2._Mitteilung_26.0126').locator('.verlauf summary').click();
  assert.match(await karte('section.rechnung', '2._Mitteilung_26.0126').locator('.verlauf').innerText(), /Rechnung später \(mit der nächsten Mitteilung\)[\s\S]*Rechnung wieder jetzt/);
  ok('F: „frühere Rechnung … ohne Angaben aus BelegKit“; „Doch jetzt abrechnen“ → zurück, Verlauf „Rechnung wieder jetzt“');

  // ---------- J ----------
  await page.evaluate(async n => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(n);
    const v = await (await p.getDirectoryHandle('_Buero')).getDirectoryHandle('vermerke'); const w = await (await v.getFileHandle('aaaaaaaa-0000-4000-8000-00000000beef.json', { create: true })).createWritable(); await w.write(''); await w.close(); }, J);
  await neuLesen();
  const kJ = karte('section.rechnung', '1._Mitteilung_26.0139');
  await aufklappen(kJ);
  const anzahl = async () => Object.keys(await dateien(J)).filter(k => k.startsWith('_Buero/vermerke/')).length;
  const nJ = await anzahl();
  await kJ.locator('button[data-akt="spaeter"]').click();
  await page.locator('#hinweise', { hasText: 'nichts gespeichert, bitte gleich noch einmal' }).waitFor(); await fertig();
  assert.match(await page.locator('#hinweise').innerText(), /Das Projekt ließ sich gerade nicht vollständig lesen \(.*leer.*\) – nichts gespeichert/);
  assert.equal(await anzahl(), nJ, 'nichts gespeichert');
  await page.evaluate(async n => { const p = await (await navigator.storage.getDirectory()).getDirectoryHandle(n);
    await (await (await p.getDirectoryHandle('_Buero')).getDirectoryHandle('vermerke')).removeEntry('aaaaaaaa-0000-4000-8000-00000000beef.json'); }, J);
  await neuLesen();
  // Neulesen nach dem Speichern scheitert (Aufrufe: 1. schonAbgerechnet, 2. nach dem Vermerk)
  await page.evaluate(() => { const echt = window.projektNeu; let n = 0; window.__echt = () => { window.projektNeu = echt; }; window.projektNeu = async x => { if (++n === 2) throw Error('Laufwerk kurz weg'); return echt(x); }; });
  await aufklappen(karte('section.rechnung', '1._Mitteilung_26.0139'));
  await karte('section.rechnung', '1._Mitteilung_26.0139').locator('button[data-akt="spaeter"]').click();
  await page.locator('#hinweise', { hasText: 'Auf „später“ gestellt.' }).waitFor(); await fertig();
  await page.evaluate(() => window.__echt());
  assert.match(await page.locator('#hinweise').innerText(), /Auf „später“ gestellt\. Ob eine Kollegin fast gleichzeitig abgerechnet hat, ist nicht geprüft/);
  assert.equal((await vermerke(J)).at(-1).spaeter, true);
  ok('J: unvollständig lesbar → „später“ speichert nichts; Neulesen danach scheitert → „nicht geprüft“');

  // ---------- G ----------
  if (altRoot){
    const alt = await seite('/alt/index.html');
    await alt.locator('.karte').first().waitFor(); await alt.waitForTimeout(500);
    for (const n of ['1._Mitteilung_26.0124', '1._Mitteilung_26.0125']) assert.equal(await karte('section.rechnung', n, alt).count(), 1, n + ' in 1.11.0 unter „Rechnung schreiben“');
    assert.doesNotMatch(await alt.locator('#hinweise').innerText(), /nicht gelesen/);
    ok('G: BüroKit 1.11.0 zeigt Später-Aufgaben als „Rechnung schreiben“, ohne Fehlerzeile');
    await alt.close();
  }
  assert.doesNotMatch(await page.locator('#hinweise').innerText(), /nicht gelesen werden/);
  assert.deepEqual(errors, []);
  console.log('rechnung-spaeter-browser: alle Fälle bestanden');
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => { if (browser) await browser.close(); if (server) server.close(); if (altRoot) fs.rmSync(altRoot, { recursive: true, force: true }); });
