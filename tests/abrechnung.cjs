// buero-abrechnung.js gegen echte temporäre Ordner: neuester BelegKit-Stand, Prüfsummen der Quellen, neue Zeitdateien,
// Kopierformat fürs Rechnungsprogramm. Nur erfundene Daten.
const assert = require('node:assert/strict'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const R = require('../buero-abrechnung.js');
const notfound = () => Object.assign(Error('Nicht gefunden'), { name: 'NotFoundError' });
class Dir {
  constructor(p){ this.path = p; this.name = path.basename(p); this.kind = 'directory'; }
  async getDirectoryHandle(n){ const p = path.join(this.path, n); try{ if (!(await fs.stat(p)).isDirectory()) throw 0; }catch{ throw notfound(); } return new Dir(p); }
  async getFileHandle(n){
    const p = path.join(this.path, n); try{ await fs.access(p); }catch{ throw notfound(); }
    return { name: n, kind: 'file', getFile: async () => { const b = await fs.readFile(p), st = await fs.stat(p);
      return { size: b.length, lastModified: st.mtimeMs, text: async () => b.toString(), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } };
  }
  async *values(){ for (const e of await fs.readdir(this.path, { withFileTypes: true })) yield e.isDirectory() ? new Dir(path.join(this.path, e.name)) : { kind: 'file', name: e.name }; }
}
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
/** Kleine .docx (ZIP) mit docProps/app.xml (deflate wie Word). */
function docx(seiten, woerter, text = ''){
  const zlib = require('node:zlib'), dateien = [['word/document.xml', `<w:document>${text}</w:document>`], ['docProps/app.xml', `<Properties><Pages>${seiten}</Pages><Words>${woerter}</Words></Properties>`]];
  const lokal = [], zentral = []; let off = 0;
  for (const [name, inhalt] of dateien){
    const roh = Buffer.from(inhalt), dat = zlib.deflateRawSync(roh), n = Buffer.from(name), crc = zlib.crc32 ? zlib.crc32(roh) : 0;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc >>> 0, 14); h.writeUInt32LE(dat.length, 18); h.writeUInt32LE(roh.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc >>> 0, 16); c.writeUInt32LE(dat.length, 20); c.writeUInt32LE(roh.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    lokal.push(h, n, dat); zentral.push(c, n); off += 30 + n.length + dat.length;
  }
  const cd = Buffer.concat(zentral), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(dateien.length, 8); e.writeUInt16LE(dateien.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...lokal, cd, e]);
}
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('OK ' + name); };

(async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'buerokit-abr-'));
  try{
    const PROJ = '26.0560 Musterstadt Dr. Ka', pd = path.join(tmp, PROJ), abr = path.join(pd, 'Abrechnung'), lab = path.join(pd, 'Laboraufträge');
    await fs.mkdir(abr, { recursive: true }); await fs.mkdir(lab, { recursive: true });
    const archiv = new Dir(tmp), projekt = await archiv.getDirectoryHandle(PROJ);
    const schreib = async (p, t) => { await fs.writeFile(p, t); return Buffer.from(t); };
    const zeitBen = await schreib(path.join(abr, 'Aufwand_BEN.json'), '{"format":"aufwandkit-zeiten","eintraege":[1]}');
    const daten = await schreib(path.join(lab, '26.0560_Daten.json'), '{"proben":[]}');
    const einst = await schreib(path.join(tmp, '_AufwandKit-Einstellungen.json'), '{"format":"aufwandkit-einstellungen"}');
    const stand = (erstellt, quellen) => JSON.stringify({ format: 'aufwandkit-stand', version: 1, projekt: PROJ, erstellt, von: 'BEN', programm: 'BelegKit 1.10.1',
      titel: [{ nr: 1, text: 'Ortstermin am 21.10.2026\nZeitaufwand', summe: 300, zeilen: [{ nr: '1.001', text: 'Sachverständiger', menge: 2.5, einheit: 'Std.', preis: 120, gesamt: 300 }] },
              { nr: 2, text: 'Analysen', summe: null, zeilen: [{ nr: '2.010', text: 'PAK Wischprobe', menge: 12, einheit: 'St.', preis: null, gesamt: null }] }],
      hinweise: ['3.002: Satz fehlt'], netto: null, quellen });
    const q = [{ datei: 'Abrechnung/Aufwand_BEN.json', bytes: zeitBen.length, sha256: sha(zeitBen) }, { datei: 'Laboraufträge/26.0560_Daten.json', bytes: daten.length, sha256: sha(daten) },
               { datei: '_AufwandKit-Einstellungen.json (Archivordner)', bytes: einst.length, sha256: sha(einst) }];

    await ok('kein Ordner „Abrechnung“ / kein Stand: kein Fehler, nur leer', async () => {
      await fs.mkdir(path.join(tmp, '26.0561 Leer'));
      const r = await R.neuesterStand(await archiv.getDirectoryHandle('26.0561 Leer'));
      assert.equal(r.stand, null); assert.equal(r.anzahl, 0);
      const r2 = await R.neuesterStand(projekt); assert.equal(r2.stand, null);
    });

    await fs.writeFile(path.join(abr, '26.0560_Aufwand_2026-10-27.json'), stand('2026-10-27T10:00:00.000Z', q));
    await fs.writeFile(path.join(abr, '26.0560_Aufwand_2026-10-28.json'), stand('2026-10-28T09:00:00.000Z', q));
    await fs.writeFile(path.join(abr, '26.0560_Aufwand_2026-10-28_2.json'), stand('2026-10-28T10:00:00.000Z', q));
    await fs.writeFile(path.join(abr, '26.0560_Aufwand_2026-10-28_2.csv'), 'egal');

    await ok('neuester Stand: Datum, dann laufende Nummer', async () => {
      const r = await R.neuesterStand(projekt);
      assert.equal(r.datei, 'Abrechnung/26.0560_Aufwand_2026-10-28_2.json'); assert.equal(r.anzahl, 3); assert.equal(r.stand.erstellt, '2026-10-28T10:00:00.000Z');
      assert.equal(r.stand.titel[0].zeilen[0].menge, 2.5); assert.deepEqual(r.stand.hinweise, ['3.002: Satz fehlt']);
    });

    await ok('Kopieren wie in BelegKit: Position, Text, Menge, Einheit', async () => {
      const t = R.tsv((await R.neuesterStand(projekt)).stand);
      assert.equal(t, 'Position\tText\tMenge\tEinheit\r\nTitel 1\tOrtstermin am 21.10.2026 – Zeitaufwand\t\t\r\n1.001\tSachverständiger\t2,5\tStd.\r\nTitel 2\tAnalysen\t\t\r\n2.010\tPAK Wischprobe\t12\tSt.\r\n');
    });

    await ok('Quellen unverändert: aktuell', async () => {
      const v = await R.standVergleichen(projekt, (await R.neuesterStand(projekt)).stand, archiv);
      assert.deepEqual(v, { aktuell: true, geaendert: [], ungeprueft: [], hinweise: [], storno: null });
    });

    await ok('geänderte Zeiten, neue Zeitdatei eines Kollegen, neuere LabelKit-Datei: gemeldet', async () => {
      await fs.writeFile(path.join(abr, 'Aufwand_BEN.json'), '{"format":"aufwandkit-zeiten","eintraege":[1,2]}');
      await fs.writeFile(path.join(abr, 'Aufwand_NAD.json'), '{}');
      const neu = path.join(lab, '26.0560_v2_Daten.json'); await fs.writeFile(neu, '{}'); await fs.utimes(neu, new Date('2026-10-29'), new Date('2026-10-29'));
      const v = await R.standVergleichen(projekt, (await R.neuesterStand(projekt)).stand, archiv);
      assert.equal(v.aktuell, false);
      assert.deepEqual(v.geaendert.sort(), ['Proben (LabelKit) neu seit dem Stand: 26.0560_v2_Daten.json', 'Zeiten BEN geändert', 'Zeiten NAD neu seit dem Stand'].sort());
    });

    await ok('ohne Archivordner: Einstellungen „ungeprüft“ statt still übergangen', async () => {
      const v = await R.standVergleichen(projekt, (await R.neuesterStand(projekt)).stand, null);
      assert.ok(v.ungeprueft.some(x => /Einstellungen/.test(x)));
    });

    await ok('beschädigter neuester Stand: gemeldet, nächstälterer gilt; fremdes Projekt abgelehnt', async () => {
      await fs.writeFile(path.join(abr, '26.0560_Aufwand_2026-10-29.json'), '{kaputt');
      await fs.writeFile(path.join(abr, '26.0560_Aufwand_2026-10-30.json'), stand('2026-10-30T10:00:00.000Z', q).replace(PROJ, '26.0999 Anderswo'));
      const r = await R.neuesterStand(projekt);
      assert.equal(r.datei, 'Abrechnung/26.0560_Aufwand_2026-10-28_2.json'); assert.equal(r.fehler.length, 2);
      assert.match(r.fehler.join('\n'), /gehört zu „26\.0999 Anderswo“/);
      const v = R.standBewerten(r, { aktuell: true, geaendert: [], ungeprueft: [] });
      assert.equal(v.aktuell, false, 'neuerer Stand unbrauchbar: älterer gilt nicht als aktuell'); assert.equal(v.ungeprueft.length, 2); assert.match(v.ungeprueft[0], /^Neuerer Abrechnungsstand nicht verwendbar – /);
      assert.equal(R.standBewerten({ fehler: [] }, { aktuell: true, geaendert: [], ungeprueft: [] }).aktuell, true);
    });

    await ok('Kopieren: Tabulator und Zeilenumbruch in Texten verschieben keine Spalten oder Zeilen', async () => {
      const t = R.tsv({ titel: [{ nr: 1, text: 'Ortstermin\nZeit\taufwand', zeilen: [{ nr: '1.001', text: 'Sachverständiger\tvor Ort\r\nund Büro', menge: 2.5, einheit: 'Std.\n' }] }] });
      const zeilen = t.trimEnd().split('\r\n');
      assert.equal(zeilen.length, 3); assert.ok(zeilen.every(z => z.split('\t').length === 4), zeilen.join(' | '));
      assert.equal(zeilen[1], 'Titel 1\tOrtstermin – Zeit aufwand\t\t'); assert.equal(zeilen[2].split('\t')[1], 'Sachverständiger vor Ort – und Büro');
    });

    await ok('je Person: Ortstermin/Bericht, SV/PN, km, Spesen, Übernachtung; Komma-Zahlen; Unklares gezählt; kaputte Datei genannt', async () => {
      await fs.writeFile(path.join(abr, 'Aufwand_BEN.json'), JSON.stringify({ format: 'aufwandkit-zeiten', version: 1, eintraege: [
        { datum: '2026-10-21', art: 'ort', rolle: 'Sachverständiger', stunden: '3,5', km: '84', spesen: '1' },
        { datum: '2026-10-22', art: 'ort', rolle: 'Sachverständiger', stunden: '2', km: '', hotelAnzahl: '1', hotelBetrag: '89,50' },
        { datum: '2026-10-25', art: 'buero', rolle: 'Sachverständiger', stunden: '4' },
        { datum: '2026-10-21', art: 'ort', rolle: 'Probenehmer', stunden: '1.250' } ] }));
      await fs.writeFile(path.join(abr, 'Aufwand_NAD.json'), JSON.stringify({ format: 'aufwandkit-zeiten', version: 1, eintraege: [{ datum: '2026-10-21', art: 'ort', rolle: 'Probenehmer', stunden: '3.5' }] }));
      await fs.writeFile(path.join(abr, 'Aufwand_RIC.json'), '{kaputt');
      const r = await R.jePerson(projekt);
      assert.deepEqual(r.personen.map(p => p.kuerzel), ['BEN', 'NAD']);
      const ben = r.personen[0];
      assert.deepEqual([ben.sv1, ben.pn1, ben.sv3, ben.km, ben.spesen, ben.hotelAnzahl, ben.hotelBetrag, ben.unklar], [5.5, 0, 4, 84, 1, 1, 89.5, 1]);
      assert.deepEqual(ben.termine, ['2026-10-21', '2026-10-22']);
      assert.equal(r.personen[1].pn1, 3.5);
      assert.equal(r.fehler.length, 1); assert.match(r.fehler[0], /Aufwand_RIC\.json/);
      assert.deepEqual(await R.jePerson(await archiv.getDirectoryHandle('26.0561 Leer')), { personen: [], fehler: [] });
    });

    // ---- Audit Lauf 3: C4 (alter Stand rechnet Storno mit), C5 (ResultKit-Hinweis), C6 (Mitteilung beim Gegenlesen geändert)
    const P2 = '26.0400 Test Ben', pd2 = path.join(tmp, P2);
    for (const d of ['Abrechnung', 'Mitteilungen', 'Laboraufträge', 'Laborergebnisse']) await fs.mkdir(path.join(pd2, d), { recursive: true });
    const lk2 = Buffer.from(JSON.stringify({ projekt: { nr: '26.0400' }, proben: [{ _nr: 1 }, { _nr: 2, storniert: { am: '2026-11-01' } }], chloridProben: [{ _nr: 3, storniert: true }] }));
    const w1 = docx(7, 2100, 'Fassung 1'), abrJson = Buffer.from(JSON.stringify({ berichte: { '1._Mitteilung_26.0400': { abrechnen: true, seiten: '7' } } }));
    await fs.writeFile(path.join(pd2, 'Laboraufträge', '26.0400_Daten.json'), lk2);
    await fs.writeFile(path.join(pd2, 'Mitteilungen', '1._Mitteilung_26.0400.docx'), w1);
    await fs.writeFile(path.join(pd2, 'Abrechnung', '_Abrechnung.json'), abrJson);
    const q2 = [{ datei: 'Laboraufträge/26.0400_Daten.json', bytes: lk2.length, sha256: sha(lk2) }, { datei: 'Mitteilungen/1._Mitteilung_26.0400.docx', bytes: w1.length, sha256: sha(w1) },
                { datei: 'Abrechnung/_Abrechnung.json', bytes: abrJson.length, sha256: sha(abrJson) }];
    const stand2 = programm => ({ format: 'aufwandkit-stand', version: 1, projekt: P2, erstellt: '2026-11-20T08:00:00.000Z', von: 'BEN', programm, titel: [], quellen: q2 });
    const p2 = await archiv.getDirectoryHandle(P2);

    await ok('C4: Stand aus BelegKit 1.16.1 mit stornierten Proben in unveränderter LabelKit-Datei → nicht aktuell, Proben genannt', async () => {
      const v = await R.standVergleichen(p2, R.standPruefen(stand2('BelegKit 1.16.1'), P2), null);
      assert.equal(v.aktuell, false);
      assert.deepEqual(v.geaendert, ['Diese Angaben wurden mit BelegKit 1.16.1 gespeichert und rechnen stornierte Proben noch mit (P2 PAK, P3 Chlorid) – bitte neue Angaben anfordern.']);
      for (const [pr, alt] of [['AufwandKit 1.20.0', true], ['', true], ['BelegKit 1.9.3', true], ['BelegKit 1.17.0', false], ['BelegKit 1.17.1', false], ['BelegKit 2.0.0', false]]) assert.equal(R.standRechnetStornoMit(pr), alt, pr);
    });

    await ok('C4/C5: Stand aus BelegKit 1.17.1 → aktuell; Hinweis nennt stornierte Proben, mit Laborergebnis laut ResultKit hervorgehoben', async () => {
      let v = await R.standVergleichen(p2, R.standPruefen(stand2('BelegKit 1.17.1'), P2), null);
      assert.equal(v.geaendert.length, 0); assert.equal(R.stornoText(v.storno), 'In LabelKit storniert und nicht abgerechnet: P2 PAK, P3 Chlorid.');
      await fs.writeFile(path.join(pd2, 'Laborergebnisse', '_Ergebnisse.json'), JSON.stringify({ format: 'spektron-ergebnisse', version: 1, projekt: '26.0400', uebernommen: '2026-11-19T10:00:00Z', storniertMitWert: ['P3'] }));
      v = await R.standVergleichen(p2, R.standPruefen(stand2('BelegKit 1.17.1'), P2), null);
      assert.match(R.stornoText(v.storno), /P3 Chlorid hat laut ResultKit \(übernommen am 19\.11\.2026\) aber ein Laborergebnis/);
      await fs.writeFile(path.join(pd2, 'Laborergebnisse', '_Ergebnisse.json'), JSON.stringify({ format: 'spektron-ergebnisse', version: 1, projekt: '26.0400', uebernommen: '2026-11-19T10:00:00Z' }));
      v = await R.standVergleichen(p2, R.standPruefen(stand2('BelegKit 1.17.1'), P2), null);
      assert.match(R.stornoText(v.storno), /zeigt ResultKit nach „Erneut übernehmen“/);
      await fs.writeFile(path.join(pd2, 'Laborergebnisse', '_Ergebnisse.json'), JSON.stringify({ format: 'spektron-ergebnisse', version: 1, projekt: '25.0100', storniertMitWert: ['P3'] }));
      v = await R.standVergleichen(p2, R.standPruefen(stand2('BelegKit 1.17.1'), P2), null);
      assert.equal(R.stornoText(v.storno), 'In LabelKit storniert und nicht abgerechnet: P2 PAK, P3 Chlorid.', 'Übernahme eines anderen Projekts zählt nicht');
      assert.ok(!q2.some(x => /_Ergebnisse/.test(x.datei)), '_Ergebnisse.json ist keine Quelle des Stands');
    });

    await ok('C6: Mitteilung geändert, gleiche Seitenzahl → gelbe Zeile, aktuell; andere Seitenzahl → veraltet; nicht lesbar → gelbe Zeile', async () => {
      const st = R.standPruefen(stand2('BelegKit 1.17.1'), P2), mitt = path.join(pd2, 'Mitteilungen', '1._Mitteilung_26.0400.docx');
      await fs.writeFile(mitt, docx(7, 2100, 'Fassung 2 – Tippfehler korrigiert'));
      let v = await R.standVergleichen(p2, st, null);
      assert.equal(v.geaendert.length, 0); assert.equal(v.hinweise.length, 1); assert.match(v.hinweise[0], /Seitenzahl gleich \(7\)/);
      await fs.writeFile(mitt, docx(8, 2400, 'Fassung 3 – Absatz ergänzt'));
      v = await R.standVergleichen(p2, st, null);
      assert.deepEqual(v.geaendert, ['Bericht 1._Mitteilung_26.0400.docx geändert: jetzt 8 Seiten, abgerechnet 7']);
      await fs.writeFile(mitt, docx(1, 5000, 'Word hat die Seitenzahl nicht aktualisiert'));
      v = await R.standVergleichen(p2, st, null);
      assert.equal(v.geaendert.length, 0); assert.match(v.hinweise[0], /Seitenzahl ließ sich nicht sicher lesen.*noch 7 Seiten/);
      await fs.writeFile(mitt, 'kein ZIP');
      v = await R.standVergleichen(p2, st, null);
      assert.equal(v.geaendert.length, 0); assert.match(v.hinweise[0], /nicht sicher lesen/);
    });

    await ok('C10: Rechnungskopf – Anschrift, Ihr Zeichen, Unser Zeichen, Objekt', async () => {
      assert.equal(R.rechnungskopf({ anschrift: ['Muster AG', 'z. Hd. Frau Beispiel', 'Musterweg 5', ''], schadennummer: 'SN-77', projekt: '26.0101', objekt: 'EFH, Am Hang 3' }),
        'Muster AG\r\nz. Hd. Frau Beispiel\r\nMusterweg 5\r\n\r\nIhr Zeichen: SN-77\r\nUnser Zeichen: 26.0101\r\nObjekt: EFH, Am Hang 3');
      assert.equal(R.rechnungskopf({ anschrift: [], projekt: '26.0101' }), 'Unser Zeichen: 26.0101');
    });

    // ---- 1.13.0: „Nur das Neue seit der letzten Rechnung“ – vier Angaben, unverändert von echtem BelegKit 1.17.2 gespeichert
    const FIX = path.join(__dirname, 'fixtures', 'vergleich'), PV = '26.0990 Vergleich Ka';
    const roh = n => JSON.parse(require('node:fs').readFileSync(path.join(FIX, `26-0990_Aufwand_2026-11-29${n}.json`), 'utf8'));
    const [g1, g2, g3, g4] = ['', '_2', '_3', '_4'].map(x => R.standPruefen(roh(x), PV));
    const F15 = { fester: { betrag: 15 } };
    const zeile = (d, key) => d.titel.flatMap(t => t.zeilen).find(r => r.key === key);

    await ok('standPruefen: bisherige Felder genau wie BüroKit 1.12.0 (Git-Historie), neu nur key, seiten, fotos, ortstermine', async () => {
      let alt;
      try{ alt = require('node:child_process').execFileSync('git', ['-C', path.join(__dirname, '..'), 'show', 'ae796a5:buero-abrechnung.js'], { encoding: 'utf8' }); }
      catch(e){ if (process.env.GIT_HISTORIE_PFLICHT) throw e; console.log('  (1.12.0 nicht in der Git-Historie – Vergleich übersprungen)'); }
      if (alt){
        const f = path.join(tmp, 'abrechnung-1.12.0.cjs'); await fs.writeFile(f, alt); const R0 = require(f);
        for (const x of ['', '_2', '_3', '_4']){
          const neu = R.standPruefen(roh(x), PV), vorher = R0.standPruefen(roh(x), PV);
          const ohne = s => { const { seiten, fotos, ortstermine, ...rest } = s; return { ...rest, titel: rest.titel.map(t => ({ ...t, zeilen: t.zeilen.map(({ key, ...z }) => z) })) }; };
          assert.deepEqual(ohne(neu), vorher, x); assert.equal(R.tsv(neu), R0.tsv(vorher), 'Kopie „Alles“ byte-gleich ' + x);
        }
      }
      assert.deepEqual([g1.seiten, g1.fotos, g1.ortstermine, g2.seiten, g2.fotos, g2.ortstermine], [12, 20, ['2026-08-14'], 21, 33, ['2026-08-14', '2026-10-02']]);
      assert.deepEqual(g2.titel.flatMap(t => t.zeilen.map(z => z.key)), ['sv1', 'pn1', 'km', 'spesen', 'hotel', 'lab-pak', 'lab-chlorid-wisch', 'lab-asbest', 'sv3', 'pn3', 'neben']);
      const alt2 = roh('_2'); delete alt2.seiten; alt2.fotos = '33'; alt2.ortstermine = ['2026-08-14', 'kaputt', 7]; alt2.titel[0].zeilen[0].key = 5;
      const s = R.standPruefen(alt2, PV);
      assert.deepEqual([s.seiten, s.fotos, s.ortstermine, s.titel[0].zeilen[0].key], [null, null, ['2026-08-14'], ''], 'nur gültige Werte');
    });

    await ok('1→2 genau wie Plan F3: über den festen Namen, Übernachtung und 3.002 über den Betrag, fester Anteil eigens', async () => {
      const d = R.standDifferenz(g1, g2, F15);
      assert.equal(d.ok, true); assert.equal(d.nichts, false);
      const t = d.titel.flatMap(x => x.zeilen).map(r => [r.key, r.nr, r.art, r.menge, r.jetzt, r.abgerechnet, r.neu]);
      assert.deepEqual(t, [
        ['sv1', '1.007', 'mehr', 4, 10, 6, false], ['pn1', '1.006', 'mehr', 3.5, 9.5, 6, false], ['km', '1.004', 'mehr', 140, 280, 140, false], ['spesen', '1.005', 'mehr', 1, 2, 1, false],
        ['hotel', '1.002', 'mehr', 1, 1, 1, false], ['lab-pak', '2.001', 'mehr', 3, 13, 10, false], ['lab-chlorid-wisch', '2.008', 'gleich', 0, 6, 6, false], ['lab-asbest', '2.010', 'mehr', 1, 1, 0, true],
        ['sv3', '3.001', 'mehr', 5, 9, 4, false], ['pn3', '3.003', 'gleich', 0, 2, 2, false], ['neben', '3.002', 'mehr', 1, 1, 1, false]]);
      const h = zeile(d, 'hotel'), nb = zeile(d, 'neben');
      assert.deepEqual([h.betrag, h.erklaerung], [95, '1 Übernachtung mehr']);
      assert.deepEqual([nb.betragOhne, nb.fester, nb.betrag, nb.erklaerung], [35.5, 15, 50.5, '9 Seiten mehr, 13 Fotos mehr, neu: 2. Mitteilung']);
      assert.deepEqual(d.neueTermine, ['2026-10-02']); assert.deepEqual(d.storniert, ['P3 PAK']); assert.deepEqual(d.berichteNeu, ['2. Mitteilung']);
      assert.ok(d.hinweise.some(x => x.art === 'grau' && /Positionsnummer von „Probenehmer“.*ohne → „3\.003“.*ohne Wirkung/.test(x.text)), 'Nummer „“ → „3.003“ ohne Wirkung');
      assert.ok(d.hinweise.some(x => /Vorschaupreis von „Fahrkosten“.*0,75 € → 0,80 €/.test(x.text)));
      assert.ok(!d.hinweise.some(x => x.art === 'gelb'), JSON.stringify(d.hinweise));
      assert.equal(R.tsvDifferenz(d), 'Position\tText\tMenge\tEinheit\r\n'
        + 'Titel 1\tAufsuchen der Schadenstelle mit Probenahme zur Durchführung der erforderlichen chemischen Untersuchungen am 02.10.2026 – Zeitaufwand\t\t\r\n'
        + '1.007\tSachverständiger\t4\tStd.\r\n1.006\tProbenehmer\t3,5\tStd.\r\n1.004\tFahrkosten\t140\tkm\r\n1.005\tTagesspesen\t1\tTage\r\n1.002\tÜbernachtungen\t1\tpsch\r\n'
        + 'Titel 2\tUntersuchung der am Schadenort genommenen Proben einschl. Labornebenkosten\t\t\r\n2.001\tAnalyse(n) auf PAK n. EPA\t3\t\r\n2.010\tAsbestanalyse(n)\t1\t\r\n'
        + 'Titel 3\tAuswertung der Untersuchungsergebnisse sowie Ausarbeitung und Anfertigung eines Sanierungsvorschlags und eines Untersuchungsberichtes\t\t\r\n'
        + '3.001\tSachverständiger\t5\tStd.\r\n3.002\tSchreib-, Versand- und Nebenkosten, Fotos etc.\t1\tpsch\r\n');
      // Probe: Angaben 1 + Unterschied = Angaben 2 (alle Mengen ohne „psch“)
      for (const r of d.titel.flatMap(x => x.zeilen).filter(r => !r.pauschal)) assert.equal(Math.round(r.abgerechnet * 100) + (r.art === 'weniger' ? -1 : r.art === 'mehr' ? 1 : 0) * Math.round(r.menge * 100), Math.round(r.jetzt * 100), r.key);
      // ohne festen Anteil: 35,50 €
      const d0 = R.standDifferenz(g1, g2, { fester: { betrag: 0 } });
      assert.deepEqual([zeile(d0, 'neben').betrag, zeile(d0, 'neben').fester], [35.5, 0]); assert.ok(!d0.hinweise.some(x => /feste Anteil/.test(x.text)));
    });

    await ok('2→3 nichts dazugekommen: keine Kopie (nie leer), kein fester Anteil', async () => {
      const d = R.standDifferenz(g2, g3, F15);
      assert.equal(d.ok, true); assert.equal(d.nichts, true); assert.equal(d.mehr.length, 0); assert.equal(d.weniger.length, 0);
      assert.equal(R.tsvDifferenz(d), null); assert.equal(zeile(d, 'neben').fester, 0);
    });

    await ok('3→4: Chlorid −2 weniger (nicht in der Kopie), 0,7 Std. und 0,1 km exakt, Stunden ohne neuen Ortstermin', async () => {
      const d = R.standDifferenz(g3, g4, F15), cl = zeile(d, 'lab-chlorid-wisch');
      assert.deepEqual([cl.art, cl.menge, cl.jetzt, cl.abgerechnet], ['weniger', 2, 4, 6]); assert.deepEqual(d.weniger.map(r => r.key), ['lab-chlorid-wisch']);
      assert.equal(zeile(d, 'pn3').menge, 0.7); assert.equal(zeile(d, 'km').menge, 0.1);
      const t = R.tsvDifferenz(d);
      assert.ok(!/2\.008|Chlorid|-/.test(t.split('\r\n').slice(1).map(z => z.split('\t').slice(2).join('\t')).join('\n')) && !/Chlorid/.test(t), t);
      assert.match(t, /\r\n3\.003\tProbenehmer\t0,7\tStd\.\r\n/); assert.match(t, /\r\n1\.004\tFahrkosten\t0,1\tkm\r\n/);
      assert.ok(t.split('\r\n').filter(z => /^\d/.test(z)).every(z => Number(z.split('\t')[2].replace(',', '.')) > 0), 'nie eine negative Menge');
      assert.match(t, /am 14\.08\. und 02\.10\.2026 – Zeitaufwand/, 'ohne neuen Termin: Titel 1 wie in den Angaben');
      assert.ok(d.hinweise.some(x => x.art === 'gelb' && /^Fahrt, Spesen oder Übernachtung ohne neuen Ortstermin – Nachtrag\?/.test(x.text)), 'Review K1: nur km neu');
      const mitStd = roh('_4'); mitStd.titel[0].zeilen[0].menge = 10.5;
      assert.ok(R.standDifferenz(g3, R.standPruefen(mitStd, PV), F15).hinweise.some(x => /^Stunden ohne neuen Ortstermin – Nachtrag\?/.test(x.text)), 'V8 mit Stunden');
      assert.deepEqual(d.storniert, ['P11 Chlorid', 'P12 Chlorid']);
      // Basti, 29.11.2026, 21:12: fester Anteil nur, wenn eine neue Mitteilung mitkommt – 3→4 ist ein reiner Nachtrag
      assert.deepEqual([zeile(d, 'neben').art, zeile(d, 'neben').fester], ['gleich', 0], 'kein neuer Bericht: kein fester Anteil, 3.002 nicht in der Kopie');
      assert.ok(!/3\.002/.test(t)); assert.ok(d.hinweise.some(x => x.art === 'grau' && /^Ohne neue Mitteilung kein fester Anteil/.test(x.text)));
      assert.ok(!R.standDifferenz(g3, g4, { fester: { betrag: 0 } }).hinweise.some(x => /Ohne neue Mitteilung/.test(x.text)), 'ohne eingetragenen Anteil kein Hinweis');
      const mehrSeiten = roh(''); mehrSeiten.seiten = 14; const nbS = mehrSeiten.titel[2].zeilen.find(z => z.key === 'neben'); nbS.preis = nbS.gesamt = 70;
      const dS = R.standDifferenz(g1, R.standPruefen(mehrSeiten, PV), F15);
      assert.deepEqual([zeile(dS, 'neben').art, zeile(dS, 'neben').betrag, zeile(dS, 'neben').fester], ['mehr', 5, 0], 'mehr Seiten derselben Mitteilung: Betrag ja, fester Anteil nein');
    });

    await ok('kein Vergleich: Zeile ohne festen Namen, doppelte Position, andere Einheit, Menge fehlt – Grund genannt', async () => {
      const ohneKey = roh('_2'); ohneKey.titel[1].zeilen[0].key = '';
      let d = R.standDifferenz(g1, R.standPruefen(ohneKey, PV), F15);
      assert.equal(d.ok, false); assert.match(d.grund, /keinen festen Namen/); assert.equal(R.tsvDifferenz(d), null);
      d = R.standDifferenz(R.standPruefen(ohneKey, PV), g2, F15); assert.equal(d.ok, false);
      const doppelt = roh('_2'); doppelt.titel[0].zeilen.push({ ...doppelt.titel[0].zeilen[0] });
      assert.match(R.standDifferenz(g1, R.standPruefen(doppelt, PV)).grund, /doppelt/);
      const einheit = roh('_2'); einheit.titel[0].zeilen[0].einheit = 'Tage';
      assert.match(R.standDifferenz(g1, R.standPruefen(einheit, PV)).grund, /Einheit/);
      const menge = roh('_2'); menge.titel[0].zeilen[0].menge = '10';
      assert.match(R.standDifferenz(g1, R.standPruefen(menge, PV)).grund, /keine Menge/);
    });

    await ok('ältere Angaben ohne seiten/fotos/ortstermine: 3.002 nur über den Betrag, Titel 1 wie in den Angaben', async () => {
      const alt = roh(''), neu = roh('_2'); for (const o of [alt, neu]){ delete o.seiten; delete o.fotos; delete o.ortstermine; }
      const d = R.standDifferenz(R.standPruefen(alt, PV), R.standPruefen(neu, PV), F15), nb = zeile(d, 'neben');
      assert.deepEqual([nb.art, nb.betragOhne, nb.betrag, nb.erklaerung], ['mehr', 35.5, 50.5, 'neu: 2. Mitteilung']);
      assert.equal(d.neueTermine, null); assert.match(R.tsvDifferenz(d), /am 14\.08\. und 02\.10\.2026 – Zeitaufwand/);
      // ohne Beträge (keine Sätze) und ohne Seiten/Fotos: nicht sicher → kein Vergleich
      for (const o of [alt, neu]) for (const z of o.titel[2].zeilen) if (z.key === 'neben'){ z.preis = null; z.gesamt = null; }
      assert.match(R.standDifferenz(R.standPruefen(alt, PV), R.standPruefen(neu, PV), F15).grund, /nicht sicher sagen/);
    });

    await ok('3.002 ohne Betrag, aber mit Seiten/Fotos: nur Seiten und Fotos, Hinweis „Betrag von Hand“', async () => {
      const alt = roh(''), neu = roh('_2'); for (const o of [alt, neu]) for (const z of o.titel[2].zeilen) if (z.key === 'neben'){ z.preis = null; z.gesamt = null; }
      const d = R.standDifferenz(R.standPruefen(alt, PV), R.standPruefen(neu, PV), F15), nb = zeile(d, 'neben');
      assert.deepEqual([nb.art, nb.betrag, nb.fester, nb.erklaerung], ['mehr', null, 15, '9 Seiten mehr, 13 Fotos mehr, neu: 2. Mitteilung']);
      assert.ok(d.hinweise.some(x => /kein Betrag – bitte den Betrag in MOS'aik von Hand/.test(x.text)));
    });

    await ok('weggefallene Position = weniger, neue Position = neu; fester Anteil nicht lesbar → gelbe Zeile, Betrag ohne Zuschlag', async () => {
      const neu = roh('_2'); neu.titel[0].zeilen = neu.titel[0].zeilen.filter(z => z.key !== 'hotel');
      const d = R.standDifferenz(g1, R.standPruefen(neu, PV), { fester: { fehler: '„_AufwandKit-Einstellungen.json“ nicht gefunden' } }), h = zeile(d, 'hotel');
      assert.deepEqual([h.art, h.weg, h.betragOhne], ['weniger', true, 89]); assert.ok(d.weniger.includes(h)); assert.ok(!/1\.002/.test(R.tsvDifferenz(d)));
      assert.deepEqual([zeile(d, 'neben').betrag, zeile(d, 'neben').fester], [35.5, 0]);
      assert.ok(d.hinweise.some(x => x.art === 'gelb' && /feste Anteil.*ließ sich nicht lesen.*nicht gefunden.*rechnet ihn nicht ein/.test(x.text)));
      assert.ok(R.standDifferenz(g1, g2).hinweise.every(x => !/feste Anteil/.test(x.text)), 'ohne Angabe zum festen Anteil: kein Zuschlag');
    });

    await ok('standLesen: „Abrechnung/…“ in _Spektron/BelegKit und im alten Ordner; fehlend, kaputt, anderes Projekt, falscher Name', async () => {
      const pv = path.join(tmp, PV), neuOrt = path.join(pv, '_Spektron', 'BelegKit'), altOrt = path.join(pv, 'Abrechnung');
      await fs.mkdir(neuOrt, { recursive: true }); await fs.mkdir(altOrt, { recursive: true });
      await fs.copyFile(path.join(FIX, '26-0990_Aufwand_2026-11-29.json'), path.join(neuOrt, '26-0990_Aufwand_2026-11-29.json'));
      await fs.copyFile(path.join(FIX, '26-0990_Aufwand_2026-11-29_2.json'), path.join(altOrt, '26-0990_Aufwand_2026-11-29_2.json'));
      await fs.writeFile(path.join(neuOrt, '26-0990_Aufwand_2026-11-29_3.json'), '{kaputt');
      await fs.writeFile(path.join(neuOrt, '26-0990_Aufwand_2026-11-29_4.json'), JSON.stringify({ ...roh('_4'), projekt: '26.0991 Anderswo' }));
      const p = await archiv.getDirectoryHandle(PV);
      let r = await R.standLesen(p, 'Abrechnung/26-0990_Aufwand_2026-11-29.json');
      assert.equal(r.datei, 'Abrechnung/26-0990_Aufwand_2026-11-29.json'); assert.equal(r.stand.erstellt, g1.erstellt); assert.equal(r.stand.titel[0].zeilen[0].key, 'sv1');
      r = await R.standLesen(p, 'Abrechnung/26-0990_Aufwand_2026-11-29_2.json'); assert.equal(r.stand.seiten, 21, 'im alten Ordner gefunden');
      assert.match((await R.standLesen(p, 'Abrechnung/26-0990_Aufwand_2026-11-30.json')).fehler, /gibt es nicht mehr/);
      assert.match((await R.standLesen(p, 'Abrechnung/26-0990_Aufwand_2026-11-29_3.json')).fehler, /nicht lesbar/);
      assert.match((await R.standLesen(p, 'Abrechnung/26-0990_Aufwand_2026-11-29_4.json')).fehler, /gehört zu „26\.0991 Anderswo“/);
      for (const x of ['Abrechnung/../x_Aufwand_2026-11-29.json', 'Mitteilungen/26-0990_Aufwand_2026-11-29.json', '', null]) assert.match((await R.standLesen(p, x)).fehler, /unbekannter Dateiname/);
      await fs.writeFile(path.join(neuOrt, '26-0990_Aufwand_2026-11-28.json'), 'x'.repeat(4 * 1024 * 1024 + 1));
      assert.match((await R.standLesen(p, 'Abrechnung/26-0990_Aufwand_2026-11-28.json')).fehler, /zu groß/);
      assert.equal(R.standVergleich('Abrechnung/26-0990_Aufwand_2026-11-29_2.json', 'Abrechnung/26-0990_Aufwand_2026-11-29.json'), 1);
      assert.equal(R.standVergleich('Abrechnung/26-0990_Aufwand_2026-11-28_9.json', 'Abrechnung/26-0990_Aufwand_2026-11-29.json'), -1);
      assert.equal(R.standVergleich('Abrechnung/x.json', 'Abrechnung/26-0990_Aufwand_2026-11-29.json'), null);
    });

    await ok('festerAnteil aus den BelegKit-Einstellungen: fehlen, unlesbar, ohne Anteil, Komma/Punkt, „1.250“ gilt nicht', async () => {
      const ad = path.join(tmp, 'archiv-einst'); await fs.mkdir(ad); const a = new Dir(ad), e = path.join(ad, '_AufwandKit-Einstellungen.json');
      assert.match((await R.festerAnteil(a)).fehler, /nicht gefunden/); assert.match((await R.festerAnteil(null)).fehler, /Archivordner/);
      await fs.writeFile(e, '{kaputt'); assert.match((await R.festerAnteil(a)).fehler, /nicht lesbar/);
      for (const [v, soll] of [[undefined, 0], ['', 0], ['15,00', 15], ['15.5', 15.5], [12, 12]]){
        await fs.writeFile(e, JSON.stringify({ format: 'aufwandkit-einstellungen', version: 1, saetze: { seite: '2,50', pauschale: v } })); assert.deepEqual(await R.festerAnteil(a), { betrag: soll, seite: 2.5, foto: null }, String(v));
      }
      for (const v of ['1.250', 'fünfzehn', '-3', { x: 1 }]){ await fs.writeFile(e, JSON.stringify({ format: 'aufwandkit-einstellungen', saetze: { pauschale: v } })); assert.ok((await R.festerAnteil(a)).fehler, String(v)); }
      await fs.writeFile(e, JSON.stringify({ format: 'etwas-anderes' })); assert.match((await R.festerAnteil(a)).fehler, /unbekanntes Format/);
    });

    // ---- Review (unabhängig, 29.11.2026): M3, M4, S3, S4, S6, K5
    await ok('Review M3: 3.002 erstmals in der Teilrechnung → fester Anteil steckt schon im Betrag, nicht noch einmal', async () => {
      const alt = roh(''); alt.titel[2].zeilen = alt.titel[2].zeilen.filter(z => z.key !== 'neben');
      const nb = zeile(R.standDifferenz(R.standPruefen(alt, PV), g2, F15), 'neben');
      assert.deepEqual([nb.art, nb.neu, nb.betrag, nb.fester], ['mehr', true, 100.5, 0]);
    });

    await ok('Review M4: weniger nie kopiert → zählt weiter als abgerechnet (Höchstwert früherer Rechnungen), keine doppelte Rechnung', async () => {
      const fuenf = roh('_4'); fuenf.titel[1].zeilen.find(z => z.key === 'lab-chlorid-wisch').menge = 6;
      const g5 = R.standPruefen(fuenf, PV);
      const ohne = R.standDifferenz(g4, g5, F15); assert.equal(zeile(ohne, 'lab-chlorid-wisch').art, 'mehr', 'ohne frühere Rechnungen: +2 (das war der Fehler)');
      const d = R.standDifferenz(g4, g5, { ...F15, frueher: [g3] }), cl = zeile(d, 'lab-chlorid-wisch');
      assert.deepEqual([cl.art, cl.jetzt, cl.abgerechnet], ['gleich', 6, 6]); assert.equal(d.nichts, true); assert.equal(R.tsvDifferenz(d), null);
      assert.ok(d.hinweise.some(x => x.art === 'gelb' && /„Chloridanalyse\(n\) \(Wischproben\)“: in einer früheren Rechnung schon 6 \(in der letzten 4.*kopiert darum nichts dazu/.test(x.text)));
      const sieben = roh('_4'); sieben.titel[1].zeilen.find(z => z.key === 'lab-chlorid-wisch').menge = 7;
      const d7 = R.standDifferenz(g4, R.standPruefen(sieben, PV), { ...F15, frueher: [g3] });
      assert.deepEqual([zeile(d7, 'lab-chlorid-wisch').art, zeile(d7, 'lab-chlorid-wisch').menge], ['mehr', 1]);
      // drei Rechnungen ohne „weniger“: gleich wie nur gegen die neueste
      assert.deepEqual(R.tsvDifferenz(R.standDifferenz(g2, g4, { ...F15, frueher: [g1] })), R.tsvDifferenz(R.standDifferenz(g2, g4, F15)));
      // Codex #20: doppelte Position, andere Einheit oder fehlende Menge in einer früheren Rechnung → kein Vergleich (nicht still in den Höchstwert)
      const doppelt = roh(''); doppelt.titel[1].zeilen.push({ ...doppelt.titel[1].zeilen.find(z => z.key === 'lab-pak'), menge: 99 });
      assert.match(R.standDifferenz(g2, g4, { frueher: [R.standPruefen(doppelt, PV)] }).grund, /früheren Rechnung steht „Analyse\(n\) auf PAK n\. EPA“ doppelt/);
      const einheit = roh(''); einheit.titel[0].zeilen[0].einheit = 'Tage'; einheit.titel[0].zeilen[0].menge = 99;
      assert.match(R.standDifferenz(g2, g4, { frueher: [R.standPruefen(einheit, PV)] }).grund, /Einheit von „Sachverständiger“ ist in einer früheren Rechnung anders/);
      const ohneMenge = roh(''); ohneMenge.titel[0].zeilen[0].menge = '6';
      assert.match(R.standDifferenz(g2, g4, { frueher: [R.standPruefen(ohneMenge, PV)] }).grund, /in einer früheren Rechnung keine Menge/);
      const kaputt = roh(''); kaputt.titel[0].zeilen[0].key = '';
      assert.match(R.standDifferenz(g2, g4, { frueher: [R.standPruefen(kaputt, PV)] }).grund, /früheren Rechnung.*keinen festen Namen/);
    });

    await ok('Review S4: Position in BelegKit neu zugeordnet (gleiche Nummer, anderer Name) → kein Vergleich', async () => {
      const neu = roh('_2'); neu.titel[1].zeilen.find(z => z.key === 'lab-asbest').key = 'lab-m1abc';
      const neu1 = roh('_2'); const a2 = R.standPruefen(neu1, PV);
      assert.match(R.standDifferenz(a2, R.standPruefen(neu, PV), F15).grund, /anderen Position zugeordnet/);
    });

    await ok('Review S3/K5: Betrag geändert bei gleichen Seiten/Fotos bzw. mehr Übernachtungen bei gleichem Betrag → gelbe Zeile', async () => {
      const neu = roh('_3'); const nb = neu.titel[2].zeilen.find(z => z.key === 'neben'); nb.preis = nb.gesamt = 121.5;
      let d = R.standDifferenz(g2, R.standPruefen(neu, PV), F15);
      assert.ok(d.hinweise.some(x => x.art === 'gelb' && /obwohl Seiten und Fotos gleich sind – wurde in BelegKit ein Satz geändert/.test(x.text)));
      // Satz €/Seite inzwischen 3,00 statt 2,50: 24 Seiten × 3 + 33 Fotos × 1 + 15 fest = 120 € – die alten 65 € passen nicht zu den neuen Sätzen
      const s2 = roh('_2'); s2.seiten = 24; const n2 = s2.titel[2].zeilen.find(z => z.key === 'neben'); n2.preis = n2.gesamt = 120;
      d = R.standDifferenz(g1, R.standPruefen(s2, PV), { fester: { betrag: 15, seite: 3, foto: 1 } });
      assert.ok(d.hinweise.some(x => /Sätze für Seiten\/Fotos in BelegKit haben sich seit der Rechnung geändert/.test(x.text)), JSON.stringify(d.hinweise));
      const h = roh('_3'); h.titel[0].zeilen.find(z => z.key === 'hotel').zusatz = '3 Übernachtungen';
      d = R.standDifferenz(g2, R.standPruefen(h, PV), F15);
      assert.equal(zeile(d, 'hotel').art, 'gleich'); assert.ok(d.hinweise.some(x => /Übernachtungen: 1 Übernachtung mehr, aber der Betrag ist gleich geblieben – nicht kopiert/.test(x.text)));
    });

    await ok('Review S6: Angaben der Rechnung aus BelegKit vor 1.17.0 → gelbe Zeile', async () => {
      const alt = roh(''); alt.programm = 'BelegKit 1.16.1';
      assert.ok(R.standDifferenz(R.standPruefen(alt, PV), g2, F15).hinweise.some(x => /BelegKit 1\.16\.1, die stornierte Proben noch mitzählte/.test(x.text)));
      assert.ok(!R.standDifferenz(g1, g2, F15).hinweise.some(x => /mitzählte/.test(x.text)));
    });

    console.log(`${n} Prüfungen Abrechnung bestanden`);
  }finally{ await fs.rm(tmp, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exitCode = 1; });
