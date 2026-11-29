// Schritt 0: Befund auf main nachstellen – echtes BelegKit (main) und echtes BüroKit (main) auf derselben Adresse,
// Projekt 26.0990 Vergleich Ka, viermal „💾 Stand speichern“ in BelegKit. Nur erfundene Daten.
// node nachstellen.cjs <belegkit-dir> <buerokit-dir> <out-dir>
process.env.TZ = 'Europe/Berlin';
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const playwright = require('playwright');
const [BELEG, BUERO, OUT] = process.argv.slice(2).map(p => path.resolve(p));
const PROJ = '26.0990 Vergleich Ka';

(async () => {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const [base, rel] = u.startsWith('/belegkit/') ? [BELEG, u.slice(10)] : u.startsWith('/buerokit/') ? [BUERO, u.slice(10)] : [null, ''];
    const f = base && path.join(base, rel || 'index.html');
    if (!f || !f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
    res.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = p => `http://127.0.0.1:${server.address().port}${p}`;
  const browser = await playwright.chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, locale: 'de-DE', timezoneId: 'Europe/Berlin' });
  ctx.setDefaultTimeout(60000);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.addInitScript(() => { window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Mosaik Archivordner'); });
  const errors = [];
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { console.log('DIALOG', d.message()); d.accept(); });
  await page.goto(url('/belegkit/index.html'));

  // ---------- Eingaben im Format der Apps ----------
  const zeitDatei = (kz, eintraege) => ({ format: 'aufwandkit-zeiten', version: 1, projekt: '26.0990', kuerzel: kz, geaendert: new Date().toISOString(), eintraege });
  const probe = (nr, matrix, z2, extra) => Object.assign({ id: 'p' + nr, _nr: nr, matrix, z2, z3: 'Wand' }, extra || {});
  const einst = km => ({ format: 'aufwandkit-einstellungen', version: 1,
    positionen: [
      { key: 'sv1', titel: 1, nr: '1.007', text: 'Sachverständiger', einheit: 'Std.', preis: '145,00' },
      { key: 'pn1', titel: 1, nr: '1.006', text: 'Probenehmer', einheit: 'Std.', preis: '85,00' },
      { key: 'km', titel: 1, nr: '1.004', text: 'Fahrkosten', einheit: 'km', preis: km },
      { key: 'spesen', titel: 1, nr: '1.005', text: 'Tagesspesen', einheit: 'Tage', preis: '28,00' },
      { key: 'hotel', titel: 1, nr: '1.002', text: 'Übernachtungen', einheit: 'psch', preis: '' },
      { key: 'lab-pak', titel: 2, nr: '2.001', text: 'Analyse(n) auf PAK n. EPA', einheit: '', preis: '95,00' },
      { key: 'lab-chlorid-wisch', titel: 2, nr: '2.008', text: 'Chloridanalyse(n) (Wischproben)', einheit: '', preis: '50,00' },
      ...(km === '0,80' ? [{ key: 'lab-asbest', titel: 2, nr: '2.010', text: 'Asbestanalyse(n)', einheit: '', preis: '65,00' }] : []),
      { key: 'sv3', titel: 3, nr: '3.001', text: 'Sachverständiger', einheit: 'Std.', preis: '145,00' },
      { key: 'pn3', titel: 3, nr: km === '0,80' ? '3.003' : '', text: 'Probenehmer', einheit: 'Std.', preis: '85,00' },
      { key: 'neben', titel: 3, nr: '3.002', text: 'Schreib-, Versand- und Nebenkosten, Fotos etc.', einheit: 'psch', preis: '' }],
    zuordnung: Object.assign({ 'pak-wisch': 'lab-pak', 'pak-material': 'lab-pak', 'chlorid-wisch': 'lab-chlorid-wisch', 'brandgeruch': '-' }, km === '0,80' ? { 'asbest-material': 'lab-asbest' } : {}),
    personen: [{ kuerzel: 'SK', name: 'Dr. Sebastian Test', rolle: 'Sachverständiger' }, { kuerzel: 'BG', name: 'Ben Test', rolle: 'Probenehmer' }],
    saetze: { seite: '2,50', foto: '1,00', pauschale: '15,00' }, geaendert: new Date().toISOString() });
  const L1 = { version: '5.5.0', proben: [...Array.from({ length: 8 }, (_, i) => probe(i + 1, 'Wischprobe', 'EG Raum ' + (i + 1))), probe(9, 'Putz', 'EG Flur'), probe(10, 'Putz', 'OG Flur')],
    chloridProben: Array.from({ length: 6 }, (_, i) => probe(11 + i, 'Wischprobe', 'KG Raum ' + (i + 1))) };
  const sto = { am: '2026-10-03T08:00:00.000Z', kuerzel: 'SK', grund: 'doppelt' };
  const L2 = JSON.parse(JSON.stringify(L1));
  L2.proben[2].storniert = sto;
  L2.proben.push(...Array.from({ length: 4 }, (_, i) => probe(17 + i, 'Wischprobe', 'OG Raum ' + (i + 1))));
  L2.asbestProben = [probe(21, 'Putz', 'OG Bad')];
  const L4 = JSON.parse(JSON.stringify(L2));
  L4.chloridProben[0].storniert = sto; L4.chloridProben[1].storniert = sto;
  const SK1 = [{ id: 'sk1', datum: '2026-08-14', art: 'ort', rolle: 'Sachverständiger', stunden: '6', km: '140', spesen: '1', hotelAnzahl: '1', hotelBetrag: '89' },
    { id: 'sk2', datum: '2026-08-20', art: 'buero', rolle: 'Sachverständiger', stunden: '4' }];
  const BG1 = [{ id: 'bg1', datum: '2026-08-14', art: 'ort', rolle: 'Probenehmer', stunden: '6' }, { id: 'bg2', datum: '2026-08-21', art: 'buero', rolle: 'Probenehmer', stunden: '2' }];
  const SK2 = [{ ...SK1[0], stunden: '6,5' }, SK1[1], { id: 'sk3', datum: '2026-10-02', art: 'ort', rolle: 'Sachverständiger', stunden: '3,5', km: '140', spesen: '1', hotelAnzahl: '1', hotelBetrag: '95' },
    { id: 'sk4', datum: '2026-10-06', art: 'buero', rolle: 'Sachverständiger', stunden: '5' }];
  const BG2 = [...BG1, { id: 'bg3', datum: '2026-10-02', art: 'ort', rolle: 'Probenehmer', stunden: '3,5' }];
  const SK4 = SK2.map(e => e.id === 'sk3' ? { ...e, km: '140,1' } : e);
  const BG4 = [...BG2, { id: 'bg4', datum: '2026-11-20', art: 'buero', rolle: 'Probenehmer', stunden: '0,7' }];
  const ber1 = { berichte: { '1._Mitteilung_26.0990': { abrechnen: true, seiten: '12' } } };
  const ber2 = { berichte: { '1._Mitteilung_26.0990': { abrechnen: true, seiten: '13' }, '2._Mitteilung_26.0990': { abrechnen: true, seiten: '8' } } };

  const schreiben = (dateien, loeschen) => page.evaluate(async ([PROJ, dateien, loeschen]) => {
    const r = await navigator.storage.getDirectory(), a = await r.getDirectoryHandle('Mosaik Archivordner', { create: true });
    const dirVon = async teile => { let d = a; for (const t of teile) d = await d.getDirectoryHandle(t === '§' ? PROJ : t, { create: true }); return d; };
    for (const [pfad, inhalt] of Object.entries(dateien)){
      const t = pfad.split('/'), d = await dirVon(t.slice(0, -1));
      const w = await (await d.getFileHandle(t[t.length - 1], { create: true })).createWritable(); await w.write(typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt, null, 1)); await w.close();
    }
    for (const pfad of loeschen || []){ const t = pfad.split('/'), d = await dirVon(t.slice(0, -1)); await d.removeEntry(t[t.length - 1]); }
  }, [PROJ, dateien, loeschen]);
  const fotos = (von, bis) => Object.fromEntries(Array.from({ length: bis - von + 1 }, (_, i) => [`§/Fotos/26.0990_${String(von + i).padStart(3, '0')}.jpg`, 'jpg']));

  // Archiv anlegen + gemeinsamer Archivordner (IndexedDB mosaik-suite/kv/archiv = Unterordner, nicht die Wurzel)
  await page.evaluate(async () => {
    const r = await navigator.storage.getDirectory();
    for await (const [x] of r.entries()) await r.removeEntry(x, { recursive: true });
    const a = await r.getDirectoryHandle('Mosaik Archivordner', { create: true });
    await new Promise((res, rej) => { const q = indexedDB.open('mosaik-suite', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { const t = q.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(a, 'archiv'); t.oncomplete = res; t.onerror = rej; }; q.onerror = rej; });
  });
  await schreiben({
    '_Spektron-Mitarbeiter.json': { format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Nad', appKuerzel: 'Nad', name: 'Nadine Test', aktiv: true }, { ordnerKuerzel: 'Ka', appKuerzel: 'SK', name: 'Dr. Sebastian Test', aktiv: true }, { ordnerKuerzel: 'Ben', appKuerzel: 'BG', name: 'Ben Test', aktiv: true }] },
    '_AufwandKit-Einstellungen.json': einst('0,75'),
    '§/_Projekt.json': { format: 'mosaik-projekt', version: 1, objekt: 'Bürogebäude, Musterstraße 1, 52146 Würselen', auftraggeber: 'Muster Versicherung AG', schadennummer: 'S-2026-0990', ortstermin: '2026-08-14' },
    '§/_Spektron/BelegKit/Aufwand_SK.json': zeitDatei('SK', SK1), '§/_Spektron/BelegKit/Aufwand_BG.json': zeitDatei('BG', BG1),
    '§/_Spektron/BelegKit/_Abrechnung.json': ber1,
    '§/_Spektron/LabelKit/26.0990_Daten.json': L1,
    '§/_Spektron/FotoKit/_Bildumbenenner.json': { bilder: {} },
    '§/Mitteilungen/1._Mitteilung_26.0990.docx': 'Synthetic placeholder 1',
    ...fotos(1, 20) });

  const speichern = async n => {
    await page.goto(url('/belegkit/index.html#abrechnung&projekt=' + encodeURIComponent(PROJ)));
    await page.reload();
    if (await page.locator('#kzEin').count()){ await page.locator('#kzEin').fill('SK'); await page.locator('#kzOk').click(); }
    await page.locator('nav.tabs').waitFor();
    await page.locator('button[data-tab="abrechnung"]').click();
    await page.locator('#aStand').waitFor();
    await page.locator('#aStand').click();
    await page.waitForFunction(() => /Stand gespeichert/.test(document.getElementById('status').textContent), null, { timeout: 30000 })
      .catch(async e => { console.log('STATUS', await page.locator('#status').textContent()); throw e; });
    console.log(`Angaben ${n}:`, (await page.locator('#status').textContent()).trim());
  };
  await page.evaluate(() => { localStorage.setItem('mosaik-kuerzel', 'SK'); });
  await speichern(1);
  await page.waitForTimeout(1100);
  await schreiben({ '_AufwandKit-Einstellungen.json': einst('0,80'), '§/_Spektron/BelegKit/Aufwand_SK.json': zeitDatei('SK', SK2), '§/_Spektron/BelegKit/Aufwand_BG.json': zeitDatei('BG', BG2),
    '§/_Spektron/BelegKit/_Abrechnung.json': ber2, '§/_Spektron/LabelKit/26.0990_Daten.json': L2, '§/Mitteilungen/2._Mitteilung_26.0990.docx': 'Synthetic placeholder 2',
    '§/Mitteilungen/1._Mitteilung_26.0990.docx': 'Synthetic placeholder 1 korrigiert',
    '§/_Spektron/FotoKit/_Bildumbenenner.json': { bilder: { '26.0990_003.jpg': { aussortiert: true }, '26.0990_007.jpg': { aussortiert: true } } }, ...fotos(21, 35) });
  await speichern(2);
  await page.waitForTimeout(1100);
  await speichern(3);
  await page.waitForTimeout(1100);
  await schreiben({ '§/_Spektron/BelegKit/Aufwand_SK.json': zeitDatei('SK', SK4), '§/_Spektron/BelegKit/Aufwand_BG.json': zeitDatei('BG', BG4), '§/_Spektron/LabelKit/26.0990_Daten.json': L4 });
  await speichern(4);

  const gespeichert = await page.evaluate(async PROJ => {
    const d = await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Mosaik Archivordner')).getDirectoryHandle(PROJ)).getDirectoryHandle('_Spektron')).getDirectoryHandle('BelegKit');
    const out = {}; for await (const [n, h] of d.entries()) if (/_Aufwand_/.test(n)) out[n] = await (await h.getFile()).text(); return out;
  }, PROJ);
  fs.mkdirSync(OUT, { recursive: true });
  for (const [n, t] of Object.entries(gespeichert)) fs.writeFileSync(path.join(OUT, n), t);
  console.log('Dateien:', Object.keys(gespeichert).sort().join(', '));

  // ---------- BüroKit (main) auf derselben Adresse ----------
  const namen = Object.keys(gespeichert).sort((a, b) => a.length - b.length || a.localeCompare(b));
  const pb = await ctx.newPage(); pb.on('pageerror', e => errors.push('BüroKit: ' + e.message)); pb.on('dialog', d => d.accept());
  await pb.addInitScript(() => { try{ localStorage.setItem('buerokit-ich', 'Nad'); }catch(e){} });
  await pb.goto(url('/buerokit/index.html'));
  await pb.waitForFunction(() => window.BueroAufgaben);
  const ids = await pb.evaluate(async ([PROJ, stand1]) => {
    const B = window.BueroAufgaben, p = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Mosaik Archivordner')).getDirectoryHandle(PROJ), ids = [];
    for (let i = 1; i <= 2; i++){
      const a = await B.aufgabeAnlegen(p, { art: 'gutachten', titel: 'Gutachten', von: 'SK', word: `Mitteilungen/${i}._Mitteilung_26.0990.docx`,
        empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: 'Muster Versicherung AG\nMusterweg 5' }], anlagen: [] });
      ids.push(a.id);
      for (const s of ['gegenlesen', 'pdf']) await B.vermerken(p, { aufgabe: a.id, schritt: s, von: 'Nad' });
      await B.vermerken(p, { aufgabe: a.id, schritt: 'versand', empfaenger: a.empfaenger[0].id, von: 'Nad', datum: '2026-11-29' });
      await new Promise(r => setTimeout(r, 20));
    }
    await B.vermerken(p, { aufgabe: ids[0], schritt: 'rechnung', wert: true, von: 'Nad', stand: 'Abrechnung/' + stand1 });
    return ids;
  }, [PROJ, namen[0]]);
  await pb.reload();
  await pb.locator('.karte').first().waitFor({ timeout: 20000 }).catch(async () => { await pb.locator('#btnArchiv2').click(); await pb.locator('.karte').first().waitFor(); });
  await pb.waitForTimeout(500);
  const k2 = pb.locator('.karte').filter({ hasText: '2._Mitteilung' });
  await k2.locator('button[data-mehr]').first().click();
  await pb.waitForFunction(() => document.querySelector('.block table.abr'));
  await pb.waitForTimeout(500);
  console.log('\n--- BüroKit 2. Karte (gelbe Zeile) ---\n' + (await k2.locator('[data-fruehere]').allInnerTexts()).join('\n'));
  console.log('--- Tabelle ---\n' + (await k2.locator('table.abr').first().innerText()));
  await k2.locator('[data-abr-kopie]').click();
  await pb.waitForTimeout(400);
  console.log('--- Kopie ---\n' + await pb.evaluate(() => navigator.clipboard.readText()));
  const pruef = await pb.evaluate(async t => { const o = JSON.parse(t); const s = window.BueroAbrechnung.standPruefen(o); return { hatKey: 'key' in s.titel[0].zeilen[0], seiten: 'seiten' in s, rohKeys: o.titel.flatMap(x => x.zeilen.map(z => z.key)) }; }, gespeichert[namen[1]]);
  console.log('standPruefen (main):', JSON.stringify(pruef));
  console.log('Fehler:', JSON.stringify(errors));
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
