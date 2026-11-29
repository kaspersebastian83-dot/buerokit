// Datenmodul buero-aufgaben.js gegen echte temporäre Ordner: Aufgaben anlegen, Haken setzen/wegnehmen, Versand je Empfänger,
// Rückfrage, eigene Aufgaben mit Fälligkeit, frühere Büroübergaben (Projektzentrale bis 1.27), kopierte Fremdaufgaben,
// beschädigte Einzeldateien. Nur erfundene Daten.
const assert = require('node:assert/strict'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const B = require('../buero-aufgaben.js');
const notfound = () => Object.assign(Error('Nicht gefunden'), { name: 'NotFoundError' });
class Dir {
  constructor(p){ this.path = p; this.name = path.basename(p); this.kind = 'directory'; }
  async getDirectoryHandle(n, { create = false } = {}){ const p = path.join(this.path, n); if (create) await fs.mkdir(p, { recursive: true }); try{ if (!(await fs.stat(p)).isDirectory()) throw 0; }catch{ throw notfound(); } return new Dir(p); }
  async getFileHandle(n, { create = false } = {}){
    const p = path.join(this.path, n); if (create) await fs.appendFile(p, ''); else try{ await fs.access(p); }catch{ throw notfound(); }
    return { name: n, kind: 'file', getFile: async () => { const b = await fs.readFile(p); return { size: b.length, text: async () => b.toString() }; },
      createWritable: async () => { let t = ''; return { write: async x => { t += x; }, close: async () => fs.writeFile(p, t), abort: async () => {} }; } };
  }
  // Reihenfolge der Einträge wie im Dateisystem; Dir.reihenfolge = 'auf' | 'ab' erzwingt sie (Tests, die nicht davon abhängen dürfen)
  async *values(){ const l = await fs.readdir(this.path, { withFileTypes: true }); if (Dir.reihenfolge){ l.sort((x, y) => x.name.localeCompare(y.name)); if (Dir.reihenfolge === 'ab') l.reverse(); } for (const e of l) yield e.isDirectory() ? new Dir(path.join(this.path, e.name)) : { kind: 'file', name: e.name }; }
}
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('OK ' + name); };

(async () => {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'buerokit-')), archiv = new Dir(tmp);
  try{
    const p = await archiv.getDirectoryHandle('26.0101 Musterstadt Ben', { create: true });
    await archiv.getDirectoryHandle('26.0102 Ohne Büro', { create: true });
    await archiv.getDirectoryHandle('Kein Projekt', { create: true });
    let a;

    await ok('Gutachten übergeben: Empfänger aus den Projektdaten, Pflichtangaben', async () => {
      const v = B.empfaengerVorschlag({ auftraggeber: 'Muster AG, Musterweg 5, 99999 Fiktivstadt', sachverstaendigerBeteiligt: '', versicherungsnehmer: 'Erika Beispiel' });
      assert.deepEqual(v.map(r => [r.gruppe, r.an]), [['versicherung', true], ['sachverstaendiger', false], ['versicherungsnehmer', false], ['sanierung', false]]);
      await assert.rejects(B.aufgabeAnlegen(p, { art: 'gutachten', von: 'Ben', empfaenger: [] }), /Empfänger/);
      await assert.rejects(B.aufgabeAnlegen(p, { art: 'gutachten', von: '', empfaenger: v.filter(r => r.an) }), /Kürzel/);
      await assert.rejects(B.aufgabeAnlegen(await archiv.getDirectoryHandle('Kein Projekt'), { art: 'eigene', titel: 'x', von: 'Ben' }), /kein Projektordner/);
      a = await B.aufgabeAnlegen(p, { art: 'gutachten', von: 'Ben', word: 'Mitteilungen/Gutachten 26.0101.docx', faellig: '2026-11-03', hinweis: 'Mappe liegt im Fach',
        empfaenger: [...v.filter(r => r.an), { gruppe: 'versicherungsnehmer', label: 'Versicherungsnehmer', details: 'Erika Beispiel, Beispielweg 1' }] });
      const r = await B.projektLesen(p);
      assert.deepEqual(r.fehler, []); assert.equal(r.aufgaben.length, 1);
      const x = r.aufgaben[0];
      assert.equal(x.status, 'Neu'); assert.equal(x.faellig, '2026-11-03'); assert.equal(x.empfaenger.length, 2); assert.equal(x.projekt.nr, '26.0101');
      assert.equal(B.offenText(x), 'Gegenlesen · PDF · Versand · Rechnung'); assert.ok(x.rechnungNoetig); assert.equal(x.abgeschlossen, false);
    });

    await ok('Haken setzen und wieder wegnehmen – ohne Begründung; Versand je Empfänger; erledigt erst mit allem', async () => {
      const [r1, r2] = a.empfaenger.map(r => r.id);
      await B.vermerken(p, { aufgabe: a.id, schritt: 'gegenlesen', von: 'Nad' });
      await B.vermerken(p, { aufgabe: a.id, schritt: 'pdf', von: 'Nad', pdf: 'Mitteilungen/Gutachten 26.0101.pdf' });
      await B.vermerken(p, { aufgabe: a.id, schritt: 'versand', empfaenger: r1, von: 'Nad', datum: '2026-10-28' });
      let x = (await B.projektLesen(p)).aufgaben[0];
      assert.equal(x.status, 'In Bearbeitung'); assert.equal(B.offenText(x), 'Versand 1/2 · Rechnung'); assert.equal(x.versand[r1].datum, '2026-10-28'); assert.equal(x.gegenlesen.von, 'Nad');
      await B.vermerken(p, { aufgabe: a.id, schritt: 'gegenlesen', wert: false, von: 'Nad' });   // versehentlich gehakt
      x = (await B.projektLesen(p)).aufgaben[0]; assert.equal(x.gegenlesen, null); assert.equal(B.offenText(x), 'Gegenlesen · Versand 1/2 · Rechnung');
      await B.vermerken(p, { aufgabe: a.id, schritt: 'gegenlesen', von: 'Nad' });
      await B.vermerken(p, { aufgabe: a.id, schritt: 'versand', empfaenger: r2, von: 'Ric' });
      x = (await B.projektLesen(p)).aufgaben[0]; assert.equal(x.status, 'Erledigt'); assert.ok(x.erledigtAm); assert.equal(x.verlauf.length, 6);
      // versandt heißt noch nicht abgeschlossen: die Rechnung fehlt
      assert.equal(x.abgeschlossen, false); assert.equal(B.offenText(x), 'Rechnung'); assert.equal(B.alsDurchlauf([x])[0].status, 'Erledigt');
    });

    await ok('Rechnung: eigener Haken mit BelegKit-Stand; erst dann abgeschlossen; wieder wegnehmen geht', async () => {
      const versandtAm = (await B.projektLesen(p)).aufgaben[0].erledigtAm; await new Promise(r => setTimeout(r, 15));
      await B.vermerken(p, { aufgabe: a.id, schritt: 'rechnung', von: 'Nad', stand: 'Abrechnung/26.0101_Aufwand_2026-10-28.json' });
      let x = (await B.projektLesen(p)).aufgaben[0];
      assert.equal(x.erledigtAm, versandtAm, 'erledigt = versandt: Rechnung verschiebt den Zeitpunkt nicht'); assert.ok(x.abgeschlossenAm > versandtAm);
      assert.equal(x.rechnung.von, 'Nad'); assert.equal(x.rechnung.stand, 'Abrechnung/26.0101_Aufwand_2026-10-28.json');
      assert.equal(x.abgeschlossen, true); assert.ok(x.abgeschlossenAm >= x.erledigtAm); assert.equal(B.offenText(x), 'erledigt');
      await B.vermerken(p, { aufgabe: a.id, schritt: 'rechnung', wert: false, von: 'Nad' });
      x = (await B.projektLesen(p)).aufgaben[0]; assert.equal(x.rechnung, null); assert.equal(x.abgeschlossen, false);
      await B.vermerken(p, { aufgabe: a.id, schritt: 'rechnung', von: 'Nad' });
    });

    await ok('Anlagen: Pfade und Texte, ohne Doppelte und Leere', async () => {
      const g = await B.aufgabeAnlegen(p, { art: 'gutachten', von: 'Ben', empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: 'Muster AG' }],
        anlagen: ['Fotos/26.0101_Bilddokumentation.pdf', ' ', 'Laborberichte Eurofins', 'Fotos/26.0101_Bilddokumentation.pdf', 42] });
      const x = (await B.projektLesen(p)).aufgaben.find(y => y.id === g.id);
      assert.deepEqual(x.anlagen, ['Fotos/26.0101_Bilddokumentation.pdf', 'Laborberichte Eurofins']);
      await B.vermerken(p, { aufgabe: g.id, schritt: 'geloescht', von: 'Ben' });
    });

    await ok('Rückfrage und Antwort; Fälligkeit ändern; eigene Aufgabe mit „erledigt“', async () => {
      const e = await B.aufgabeAnlegen(p, { art: 'eigene', titel: 'Laborrechnung prüfen', von: 'Nad', fuer: 'Nad', faellig: '2026-10-27' });
      await assert.rejects(B.vermerken(p, { aufgabe: e.id, schritt: 'frage', von: 'Nad', text: ' ' }), /Text/);
      await B.vermerken(p, { aufgabe: e.id, schritt: 'frage', von: 'Nad', text: 'Welche Rechnung ist gemeint?' });
      let x = (await B.projektLesen(p)).aufgaben.find(y => y.id === e.id);
      assert.equal(x.status, 'Rückfrage'); assert.equal(x.frage.text, 'Welche Rechnung ist gemeint?'); assert.equal(x.fuer, 'Nad');
      await B.vermerken(p, { aufgabe: e.id, schritt: 'antwort', von: 'Ben', text: 'Eurofins, Oktober' });
      await B.vermerken(p, { aufgabe: e.id, schritt: 'faellig', von: 'Nad', datum: '2026-10-30' });
      x = (await B.projektLesen(p)).aufgaben.find(y => y.id === e.id);
      assert.equal(x.frage, null); assert.equal(x.status, 'Neu'); assert.equal(x.faellig, '2026-10-30'); assert.equal(B.offenText(x), 'offen');
      await B.vermerken(p, { aufgabe: e.id, schritt: 'erledigt', von: 'Nad' });
      x = (await B.projektLesen(p)).aufgaben.find(y => y.id === e.id); assert.equal(x.status, 'Erledigt');
      await B.vermerken(p, { aufgabe: e.id, schritt: 'erledigt', wert: false, von: 'Nad' });
      x = (await B.projektLesen(p)).aufgaben.find(y => y.id === e.id); assert.equal(x.status, 'Neu', 'wieder geöffnet');
      await B.vermerken(p, { aufgabe: e.id, schritt: 'geloescht', von: 'Nad' });
      x = (await B.projektLesen(p)).aufgaben.find(y => y.id === e.id); assert.equal(x.status, 'Zurückgezogen');
    });

    await ok('frühere Büroübergabe (Projektzentrale bis 1.27) wird als Aufgabe gelesen; neue Haken dazu wirken', async () => {
      const id = '11111111-2222-4333-8444-555555555555', d = await (await p.getDirectoryHandle('_Buero')).getDirectoryHandle(id, { create: true });
      const put = (name, o) => fs.writeFile(path.join(d.path, name), JSON.stringify(o));
      await put('auftrag.json', { format: 'spektron-buero', version: 1, id, created: '2026-10-26T09:00:00.000Z', content: { project: { name: '26.0101 Musterstadt Ben', nr: '26.0101', ort: 'Musterstadt' },
        word: 'Mitteilungen/Alt.docx', who: 'Dr. Ka', note: 'eilig', instruction: '', recipients: [{ id: 'r-1', group: 'versicherung', label: 'Auftraggeber', details: 'Muster AG' }, { id: 'r-2', group: 'versicherungsnehmer', label: 'Versicherungsnehmer', details: 'Erika Beispiel' }] } });
      const ev = (eid, at, type, payload) => put(`rueckmeldung-${eid}.json`, { format: 'spektron-buero', version: 1, id: eid, orderId: id, at, actor: 'Nad', parents: [], type, payload });
      await ev('e1aaaaaa-0000-4000-8000-000000000001', '2026-10-26T10:00:00.000Z', 'claim', {});
      await ev('e1aaaaaa-0000-4000-8000-000000000002', '2026-10-26T10:05:00.000Z', 'proof', {});
      await ev('e1aaaaaa-0000-4000-8000-000000000003', '2026-10-26T10:10:00.000Z', 'send', { ids: ['r-1'], date: '2026-10-26', pdf: '' });
      await ev('e1aaaaaa-0000-4000-8000-000000000004', '2026-10-26T10:20:00.000Z', 'question', { text: 'Anlage fehlt?' });
      let x = (await B.projektLesen(p)).aufgaben.find(y => y.id === id);
      assert.ok(x.alt); assert.equal(x.von, 'Dr. Ka'); assert.equal(x.hinweis, 'eilig'); assert.equal(x.word, 'Mitteilungen/Alt.docx');
      assert.equal(x.status, 'Rückfrage'); assert.ok(x.gegenlesen); assert.equal(x.pdf, null); assert.equal(x.versand['r-1'].datum, '2026-10-26'); assert.equal(x.uebernommen.von, 'Nad');
      await B.vermerken(p, { aufgabe: id, schritt: 'antwort', von: 'Dr. Ka', text: 'Nein, ist dabei' });
      await B.vermerken(p, { aufgabe: id, schritt: 'pdf', von: 'Nad' });
      await B.vermerken(p, { aufgabe: id, schritt: 'versand', empfaenger: 'r-2', von: 'Nad' });
      x = (await B.projektLesen(p)).aufgaben.find(y => y.id === id); assert.equal(x.status, 'Erledigt');
      assert.equal(x.rechnungNoetig, false); assert.equal(x.abgeschlossen, true); assert.deepEqual(x.anlagen, []);   // frühere Übergaben: ohne Rechnungsschritt
      const d2 = B.alsDurchlauf([x])[0]; assert.equal(d2.status, 'Erledigt'); assert.equal(d2.order.created, '2026-10-26T09:00:00.000Z'); assert.equal(d2.sent['r-1'].date, '2026-10-26');
    });

    await ok('frühere Büroübergabe mit zwei neuen Fassungen: die zeitlich letzte gilt, egal in welcher Reihenfolge die Dateien gelesen werden', async () => {
      const eigen = new Dir(await fs.mkdtemp(path.join(os.tmpdir(), 'buerokit-fassungen-'))), q = await eigen.getDirectoryHandle('26.0104 Fassungen', { create: true });   // eigenes Archiv: zählt nicht in den Archivlisten unten
      const id = '22222222-3333-4444-8555-666666666666', d = await (await q.getDirectoryHandle('_Buero', { create: true })).getDirectoryHandle(id, { create: true });
      const put = (name, o) => fs.writeFile(path.join(d.path, name), JSON.stringify(o));
      const rcp = label => [{ id: 'r-1', group: 'versicherung', label, details: 'Muster AG' }];
      await put('auftrag.json', { format: 'spektron-buero', version: 1, id, created: '2026-10-20T09:00:00.000Z', content: { project: { name: '26.0104 Fassungen', nr: '26.0104', ort: 'Fassungen' },
        word: 'Mitteilungen/Fassung 1.docx', who: 'Dr. Ka', note: 'erste', instruction: '', recipients: rcp('Auftraggeber') } });
      const ev = (eid, at, type, payload) => put(`rueckmeldung-${eid}.json`, { format: 'spektron-buero', version: 1, id: eid, orderId: id, at, actor: 'Dr. Ka', parents: [], type, payload });
      // Dateiname der neueren Fassung sortiert VOR der älteren
      await ev('f0000000-0000-4000-8000-000000000003', '2026-10-22T09:00:00.000Z', 'revise', { content: { word: 'Mitteilungen/Fassung 3.docx', note: 'dritte', recipients: rcp('Versicherung (neu)') } });
      await ev('f9999999-0000-4000-8000-000000000002', '2026-10-21T09:00:00.000Z', 'revise', { content: { word: 'Mitteilungen/Fassung 2.docx', note: 'zweite', recipients: rcp('Versicherung (alt)') } });
      try{
        for (const r of ['auf', 'ab']){
          Dir.reihenfolge = r;
          const x = (await B.projektLesen(q)).aufgaben.find(y => y.id === id);
          assert.equal(x.word, 'Mitteilungen/Fassung 3.docx', `Word-Fassung (Lesereihenfolge ${r})`);
          assert.equal(x.hinweis, 'dritte'); assert.equal(x.empfaenger[0].label, 'Versicherung (neu)');
          assert.equal(x.gegenlesen, null); assert.equal(x.pdf, null);
        }
      }finally{ Dir.reihenfolge = ''; await fs.rm(eigen.path, { recursive: true, force: true }); }
    });

    await ok('kopierte Aufgabe aus einem anderen Projekt und kaputte Einzeldatei: genannt, Rest bleibt sichtbar', async () => {
      const q = await archiv.getDirectoryHandle('26.0103 Anderswo', { create: true });
      const fremd = await B.aufgabeAnlegen(q, { art: 'eigene', titel: 'Fremd', von: 'Ric' });
      const auf = await (await p.getDirectoryHandle('_Buero')).getDirectoryHandle('aufgaben');
      await fs.copyFile(path.join(tmp, '26.0103 Anderswo', '_Buero', 'aufgaben', fremd.id + '.json'), path.join(auf.path, fremd.id + '.json'));
      await fs.writeFile(path.join(auf.path, 'aaaaaaaa-0000-4000-8000-00000000dead.json'), '');
      const r = await B.projektLesen(p);
      assert.ok(!r.aufgaben.some(y => y.id === fremd.id));
      assert.equal(r.fehler.length, 2); assert.match(r.fehler.join('\n'), /gehört zu „26\.0103 Anderswo“/); assert.match(r.fehler.join('\n'), /leer/);
      assert.equal(r.aufgaben.length, 4);   // inkl. der entfernten Anlagen-Aufgabe (bleibt nachvollziehbar)
    });

    await ok('Archiv lesen: nur Projektordner, nur „_Buero“ wird gelesen; Projektliste für „+ Aufgabe“', async () => {
      const r = await B.archivLesen(archiv);
      assert.deepEqual(r.projekte, ['26.0103 Anderswo', '26.0102 Ohne Büro', '26.0101 Musterstadt Ben']);   // „26.0110“ kommt erst danach dazu
      assert.equal(r.aufgaben.filter(a => a.projekt.name === '26.0103 Anderswo').length, 1);
      assert.equal(r.aufgaben.length, 5);
    });

    await ok('nie überschreiben: gleicher Dateiname wird abgelehnt', async () => {
      const auf = await (await p.getDirectoryHandle('_Buero')).getDirectoryHandle('aufgaben');
      const vorher = (await fs.readdir(auf.path)).length;
      const realUuid = globalThis.crypto.randomUUID; const fest = a.id; globalThis.crypto.randomUUID = () => fest;
      try{ await assert.rejects(B.aufgabeAnlegen(p, { art: 'eigene', titel: 'Kollision', von: 'Ben' }), /gibt es schon/); }finally{ globalThis.crypto.randomUUID = realUuid; }
      assert.equal((await fs.readdir(auf.path)).length, vorher);
      assert.equal(JSON.parse(await fs.readFile(path.join(auf.path, a.id + '.json'), 'utf8')).art, 'gutachten');
    });

    await ok('NFD-Ordnername bleibt als erreichbarer Ordnername erhalten',async()=>{
      const raw='99.9001 Synthe\u0308tic A',dir=await archiv.getDirectoryHandle(raw,{create:true});
      await B.aufgabeAnlegen(dir,{art:'eigene',titel:'Synthetic task',von:'AA'});
      const r=await B.archivLesen(archiv),a=r.aufgaben.find(x=>x.projekt.nr==='99.9001');
      assert.equal(a.projekt.name,raw);assert.ok(r.projekte.includes(raw));
      assert.equal((await archiv.getDirectoryHandle(a.projekt.name)).name,raw);
    });

    // 1.12.0: Rechnung „später – mit der nächsten Mitteilung“ (Rechnungs-Haken „nein“ mit Kennzeichen) und „mit der Rechnung von …“
    const { execFileSync } = require('node:child_process');
    const STAND_1_11 = '7c6ceb9';   // BüroKit 1.11.0 auf main
    let alt = null;
    try{ const f = path.join(tmp, 'buero-aufgaben-1.11.0.cjs'); await fs.writeFile(f, execFileSync('git', ['-C', path.join(__dirname, '..'), 'show', STAND_1_11 + ':buero-aufgaben.js'])); alt = require(f); }
    catch(e){ if (process.env.GIT_HISTORIE_PFLICHT) throw Error('BüroKit 1.11.0 nicht aus der Git-Historie lesbar: ' + e.message); }
    const sp = await archiv.getDirectoryHandle('26.0110 Spaeter Ka', { create: true });
    // je Haken eine eigene Millisekunde: bei gleicher Zeit entscheidet sonst die (zufällige) Kennung, welcher der neueste ist
    const vm = async o => { await new Promise(r => setTimeout(r, 4)); return B.vermerken(sp, o); };
    const leg = word => B.aufgabeAnlegen(sp, { art: 'gutachten', von: 'Ka', word, empfaenger: [{ gruppe: 'versicherung', label: 'Auftraggeber', details: 'Muster AG' }] });
    const versenden = async g => { await vm({ aufgabe: g.id, schritt: 'erledigt', von: 'Nad' }); };
    const lies = async id => (await B.projektLesen(sp)).aufgaben.find(y => y.id === id);
    const vermerkDatei = async (id, o) => { const d = await (await (await sp.getDirectoryHandle('_Buero')).getDirectoryHandle('vermerke', { create: true })); const vid = o.id || globalThis.crypto.randomUUID();
      await fs.writeFile(path.join(d.path, vid + '.json'), JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'vermerk', id: vid, aufgabe: id, von: 'Nad', ...o, id: vid }, null, 1) + '\n'); return vid; };
    let m1, m2;

    await ok('1.12.0 später → nicht abgeschlossen, „Rechnung später“; doch jetzt → offen; geschrieben → abgeschlossen', async () => {
      m1 = await leg('Mitteilungen/1._Mitteilung_26.0110.docx'); await versenden(m1);
      const v = await vm({ aufgabe: m1.id, schritt: 'rechnung', wert: false, spaeter: true, von: 'Nad' });
      assert.deepEqual(Object.keys(v), ['format', 'version', 'typ', 'id', 'aufgabe', 'zeit', 'von', 'schritt', 'wert', 'spaeter']);
      let x = await lies(m1.id);
      assert.deepEqual(x.rechnungSpaeter, { von: 'Nad', zeit: v.zeit }); assert.equal(x.rechnung, null); assert.equal(x.abgeschlossen, false); assert.equal(x.erledigt, true);
      assert.equal(B.offenText(x), 'Rechnung später'); assert.equal(x.status, 'Erledigt'); assert.equal(x.verlauf.at(-1).spaeter, true);
      await vm({ aufgabe: m1.id, schritt: 'rechnung', wert: false, von: 'Nad' });   // doch jetzt
      x = await lies(m1.id); assert.equal(x.rechnungSpaeter, null); assert.equal(x.rechnung, null); assert.equal(B.offenText(x), 'Rechnung'); assert.equal('spaeter' in x.verlauf.at(-1), false);
      await vm({ aufgabe: m1.id, schritt: 'rechnung', wert: false, spaeter: true, von: 'Ben' });
      x = await lies(m1.id); assert.equal(x.rechnungSpaeter.von, 'Ben');
      // offen beim Büro (noch nicht versandt): offenText nennt „Rechnung später“ am Ende
      const vorab = await leg('Mitteilungen/3._Mitteilung_26.0110.docx');
      await vm({ aufgabe: vorab.id, schritt: 'rechnung', wert: false, spaeter: true, von: 'Nad' });
      assert.equal(B.offenText(await lies(vorab.id)), 'Gegenlesen · PDF · Versand · Rechnung später');
      await vm({ aufgabe: vorab.id, schritt: 'geloescht', von: 'Nad' });
      assert.equal((await lies(vorab.id)).rechnungSpaeter.von, 'Nad', 'Zustand bleibt lesbar, die Aufgabe ist entfernt');
    });

    await ok('1.12.0 mit der Rechnung der 2. Mitteilung abgehakt: rechnung.mit; der neueste Vermerk gilt (Zeit, dann Kennung)', async () => {
      m2 = await leg('Mitteilungen/2._Mitteilung_26.0110.docx'); await versenden(m2);
      await vm({ aufgabe: m2.id, schritt: 'rechnung', von: 'Nad', stand: 'Abrechnung/26.0110_Aufwand_2026-08-16.json' });
      const v = await vm({ aufgabe: m1.id, schritt: 'rechnung', von: 'Nad', stand: 'Abrechnung/26.0110_Aufwand_2026-08-16.json', mit: m2.id });
      assert.deepEqual(Object.keys(v), ['format', 'version', 'typ', 'id', 'aufgabe', 'zeit', 'von', 'schritt', 'wert', 'stand', 'mit']);
      let x = await lies(m1.id);
      assert.equal(x.rechnung.mit, m2.id); assert.equal(x.rechnung.stand, 'Abrechnung/26.0110_Aufwand_2026-08-16.json'); assert.equal(x.rechnungSpaeter, null); assert.equal(x.abgeschlossen, true);
      assert.equal('mit' in (await lies(m2.id)).rechnung, false, 'ohne mit kein Feld');
      // Vermerke mit fester Zeit: der neueste gilt, nicht der zuletzt geschriebene
      const z = new Date(Date.now() + 3600e3).toISOString();
      await vermerkDatei(m1.id, { zeit: z, schritt: 'rechnung', wert: false, spaeter: true });
      await vermerkDatei(m1.id, { zeit: new Date(Date.now() - 3600e3).toISOString(), schritt: 'rechnung', wert: true });
      x = await lies(m1.id); assert.deepEqual(x.rechnungSpaeter, { von: 'Nad', zeit: z }); assert.equal(x.rechnung, null); assert.equal(x.abgeschlossen, false);
      // gleiche Zeit: Kennung entscheidet
      const z2 = new Date(Date.now() + 7200e3).toISOString();
      await vermerkDatei(m1.id, { id: 'ffffffff-0000-4000-8000-000000000001', zeit: z2, schritt: 'rechnung', wert: true, mit: m2.id });
      await vermerkDatei(m1.id, { id: '00000000-0000-4000-8000-000000000001', zeit: z2, schritt: 'rechnung', wert: false, spaeter: true });
      x = await lies(m1.id); assert.equal(x.rechnung.mit, m2.id); assert.equal(x.rechnungSpaeter, null);
      // Kennzeichen nur, wo sie hingehören: „spaeter“ bei wert true und „mit“ bei wert false werden beim Lesen übergangen
      const q = await leg('Mitteilungen/4._Mitteilung_26.0110.docx'); await versenden(q);
      await vermerkDatei(q.id, { zeit: new Date(Date.now() + 9000e3).toISOString(), schritt: 'rechnung', wert: true, spaeter: true, mit: 'kein gültiges Zeichen!' });
      x = await lies(q.id); assert.ok(x.rechnung); assert.equal(x.rechnungSpaeter, null); assert.equal('mit' in x.rechnung, false);
      await vermerkDatei(q.id, { zeit: new Date(Date.now() + 9100e3).toISOString(), schritt: 'rechnung', wert: false, mit: m2.id });
      x = await lies(q.id); assert.equal(x.rechnung, null); assert.equal(x.rechnungSpaeter, null); assert.equal('mit' in x.verlauf.at(-1), false);
      assert.deepEqual((await B.projektLesen(sp)).fehler, []);
    });

    await ok('1.12.0 vermerken lehnt falsche Kombinationen ab', async () => {
      const r = (o, re) => assert.rejects(B.vermerken(sp, { aufgabe: m2.id, von: 'Nad', ...o }), re);
      await r({ schritt: 'rechnung', wert: true, spaeter: true }, /Später/);
      await r({ schritt: 'rechnung', spaeter: true }, /Später/);
      await r({ schritt: 'pdf', wert: false, spaeter: true }, /Später/);
      await r({ schritt: 'rechnung', wert: false, spaeter: 'ja' }, /Später/);
      await r({ schritt: 'rechnung', wert: false, mit: m1.id }, /Mit der Rechnung/);
      await r({ schritt: 'gegenlesen', mit: m1.id }, /Mit der Rechnung/);
      await r({ schritt: 'rechnung', mit: 'x y' }, /Mit der Rechnung/);
      await r({ schritt: 'rechnung', mit: m2.id }, /Mit der Rechnung/);   // nicht mit sich selbst
      // false/leer heißt „ohne“ – wie bisher
      const v = await B.vermerken(sp, { aufgabe: m2.id, von: 'Nad', schritt: 'uebernommen', spaeter: false, mit: '' });
      assert.equal('spaeter' in v || 'mit' in v, false);
    });

    await ok('1.12.0 Vermerke ohne die neuen Felder byte-gleich wie 1.11.0 (aus der Git-Historie)', async () => {
      if (!alt){ console.log('   (1.11.0 nicht in der Git-Historie – übersprungen)'); return; }
      const faelle = [{ schritt: 'gegenlesen' }, { schritt: 'pdf', pdf: 'Mitteilungen/1.pdf' }, { schritt: 'versand', empfaenger: 'e-1', datum: '2026-11-29' }, { schritt: 'rechnung', stand: 'Abrechnung/26.0110_Aufwand_2026-08-16.json' },
        { schritt: 'rechnung', wert: false }, { schritt: 'frage', text: ' Warum? ' }, { schritt: 'faellig', wert: false }, { schritt: 'erledigt' }, { schritt: 'geloescht' }];
      const RD = globalThis.Date, ru = globalThis.crypto.randomUUID, fest = '2026-11-29T15:30:00.000Z';
      for (const [i, f] of faelle.entries()){
        const dirs = [];
        for (const M of [alt, B]){
          const d = new Dir(await fs.mkdtemp(path.join(os.tmpdir(), 'buerokit-byte-'))), q = await d.getDirectoryHandle('26.0111 Byte', { create: true }); dirs.push(q);
          globalThis.Date = class extends RD { constructor(...a){ super(...(a.length ? a : [fest])); } static now(){ return RD.parse(fest); } };
          globalThis.crypto.randomUUID = () => 'abcdef01-0000-4000-8000-0000000000' + String(i).padStart(2, '0');
          try{ await M.vermerken(q, { aufgabe: 'aufgabe-0000-0001', von: 'Nad', ...f }); }finally{ globalThis.Date = RD; globalThis.crypto.randomUUID = ru; }
        }
        const lesen = q => fs.readFile(path.join(q.path, '_Buero', 'vermerke', 'abcdef01-0000-4000-8000-0000000000' + String(i).padStart(2, '0') + '.json'));
        const [a1, b1] = [await lesen(dirs[0]), await lesen(dirs[1])];
        assert.ok(a1.equals(b1), 'Vermerk ' + f.schritt + ' weicht ab');
        for (const q of dirs) await fs.rm(path.dirname(q.path), { recursive: true, force: true });
      }
    });

    await ok('1.12.0 BüroKit 1.11.0 (Git-Historie) liest die neuen Vermerke ohne Fehler: später = Rechnung offen, mit = abgerechnet; alsDurchlauf gleich', async () => {
      if (!alt){ console.log('   (1.11.0 nicht in der Git-Historie – übersprungen)'); return; }
      const z = new Date(Date.now() + 99000e3).toISOString();
      const m3 = await leg('Mitteilungen/5._Mitteilung_26.0110.docx'); await versenden(m3);
      await vermerkDatei(m3.id, { zeit: z, schritt: 'rechnung', wert: false, spaeter: true });
      const r0 = await alt.projektLesen(sp), r1 = await B.projektLesen(sp);
      assert.deepEqual(r0.fehler, []); assert.deepEqual(r1.fehler, []);
      const x0 = r0.aufgaben.find(y => y.id === m3.id), x1 = r1.aufgaben.find(y => y.id === m3.id);
      assert.equal(x0.rechnung, null); assert.equal(x0.abgeschlossen, false); assert.equal(alt.offenText(x0), 'Rechnung'); assert.ok(x1.rechnungSpaeter);
      const y0 = r0.aufgaben.find(y => y.id === m1.id); assert.ok(y0.rechnung, 'mit der 2. abgehakt: auch 1.11.0 sieht „abgerechnet“');
      // alles außer den neuen Feldern gleich; Durchlaufzeiten byte-gleich
      const ohneNeu = l => JSON.parse(JSON.stringify(l, (k, v) => k === 'rechnungSpaeter' || k === 'mit' || k === 'spaeter' ? undefined : v));
      assert.deepEqual(ohneNeu(r1.aufgaben), ohneNeu(r0.aufgaben));
      assert.equal(JSON.stringify(B.alsDurchlauf(r1.aufgaben)), JSON.stringify(alt.alsDurchlauf(r0.aufgaben)));
      for (const a of r1.aufgaben) if (!a.rechnungSpaeter) assert.equal(B.offenText(a), alt.offenText(r0.aufgaben.find(y => y.id === a.id)));
    });

    // Audit Lauf 3, C8: byte-gleich mit der Projektzentrale (bisher prüfte das nur die Projektzentrale)
    const fsSync = require('node:fs'), vorlage = path.join(__dirname, '..', '..', 'projektzentrale', 'buero-aufgaben.js');
    if (fsSync.existsSync(vorlage)){
      assert.ok(fsSync.readFileSync(path.join(__dirname, '..', 'buero-aufgaben.js')).equals(fsSync.readFileSync(vorlage)), 'buero-aufgaben.js weicht von der Projektzentrale ab – bitte byte-gleich kopieren');
      console.log('OK buero-aufgaben.js: byte-gleich mit der Projektzentrale');
    } else if (process.env.PROJEKTZENTRALE_PFLICHT) assert.fail('Projektzentrale liegt nicht daneben (../projektzentrale) – in CI muss der Vergleich laufen');
    else console.log('OK buero-aufgaben.js: Vergleich übersprungen (Projektzentrale liegt nicht daneben)');

    console.log(`${n} Prüfungen BüroKit-Daten bestanden`);
  }finally{ await fs.rm(tmp, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exitCode = 1; });
