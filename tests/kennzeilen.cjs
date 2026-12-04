// 1.13.1 (G1): Kennzeilen von BerichtKit im Kopf der übergebenen Word-Datei lesen (buero-abrechnung.js, wordKennzeilen).
// Echte BerichtKit-Dateien (tests/fixtures/kennzeilen, erzeugt mit BerichtKit 1.29.3 und erfundenen Beispieldaten), dazu von Hand gebaute
// Word-Dateien: Text in mehreren Stücken (wie nach dem Speichern in Word), Ziel mit „/word/…“, Kennzeile nur im Text (kein Kopf),
// kaputte Dateien → null (BüroKit zeigt dann nichts, keine Fehlermeldung).
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const R = require('../buero-abrechnung.js');
const FIX = path.join(__dirname, 'fixtures', 'kennzeilen');
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('OK ' + name); };
const datei = buf => new Blob([buf]);
/** Blob, der mitzählt, wie viel gelesen wird (Review: nicht die ganze Datei) */
const gezaehlt = buf => { const b = new Blob([buf]), z = { bytes: 0, b }; z.datei = { size: b.size, slice: (v, bis) => { const s = b.slice(v, bis); z.bytes += s.size; return s; }, arrayBuffer: () => { throw Error('ganze Datei gelesen'); } }; return z; };

/** kleine ZIP-Datei (gespeichert oder komprimiert) */
function zip(eintraege, komprimiert = true){
  const lokal = [], zentral = []; let ofs = 0;
  for (const [name, text] of Object.entries(eintraege)){
    const roh = Buffer.from(text, 'utf8'), daten = komprimiert ? zlib.deflateRawSync(roh) : roh, nb = Buffer.from(name, 'utf8'), crc = zlib.crc32(roh);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(komprimiert ? 8 : 0, 8); h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(daten.length, 18); h.writeUInt32LE(roh.length, 22); h.writeUInt16LE(nb.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(komprimiert ? 8 : 0, 10); c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(daten.length, 20); c.writeUInt32LE(roh.length, 24); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(ofs, 42);
    lokal.push(h, nb, daten); zentral.push(c, nb); ofs += 30 + nb.length + daten.length;
  }
  const cd = Buffer.concat(zentral), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(zentral.length / 2, 8); e.writeUInt16LE(zentral.length / 2, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(ofs, 16);
  return Buffer.concat([...lokal, cd, e]);
}
const RELS = ziel => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="${ziel}"/></Relationships>`;
const KOPF = absaetze => `<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${absaetze.map(p => `<w:p>${p}</w:p>`).join('')}</w:hdr>`;
const run = (t, attr = '') => `<w:r><w:rPr><w:color w:val="C00000"/></w:rPr><w:t${attr}>${t}</w:t></w:r>`;

(async () => {
  await ok('echte BerichtKit-Dateien: ENTWURF, ÜBUNG, Vorläufig, ENTWURF + Vorläufig, ohne', async () => {
    const soll = { 'ohne.docx': [], 'entwurf.docx': ['entwurf'], 'entwurf-vorlaeufig.docx': ['entwurf', 'vorlaeufig'], 'vorlaeufig.docx': ['vorlaeufig'], 'uebung.docx': ['uebung'] };
    for (const [name, k] of Object.entries(soll)) assert.deepEqual(await R.wordKennzeilen(datei(fs.readFileSync(path.join(FIX, name)))), k, name);
  });
  await ok('Word teilt den Text in Stücke (xml:space, Zeichen-Codes, geschütztes Leerzeichen) – wird erkannt', async () => {
    const kopf = KOPF([run('Seite 1 von 3'), '', run('ENTWURF', ' xml:space="preserve"') + run(' – nicht ', ' xml:space="preserve"') + run('versenden'),
      run('ÜBUNG&#160;–&#x20;kein echtes Gutachten'), run('Vorläufig – beruht auf einem ') + run('vorläufigen Prüfbericht')]);
    for (const z of [true, false]) assert.deepEqual(await R.wordKennzeilen(datei(zip({ 'word/_rels/document.xml.rels': RELS('header1.xml'), 'word/header1.xml': kopf }, z))), ['entwurf', 'uebung', 'vorlaeufig']);
    assert.deepEqual(await R.wordKennzeilen(datei(zip({ 'word/_rels/document.xml.rels': RELS('/word/header7.xml'), 'word/header7.xml': KOPF([run('ENTWURF - nicht versenden')]) }))), ['entwurf'], 'Ziel mit /word/, Bindestrich');
  });
  await ok('nur im Kopf: über zwei Absätze verteilt, nur im Text oder in einer Kopfzeile, die nicht verwendet wird → keine Kennzeile', async () => {
    assert.deepEqual(await R.wordKennzeilen(datei(zip({ 'word/_rels/document.xml.rels': RELS('header1.xml'), 'word/header1.xml': KOPF([run('ENTWURF –'), run('nicht versenden')]) }))), []);
    assert.deepEqual(await R.wordKennzeilen(datei(zip({ 'word/_rels/document.xml.rels': RELS('header1.xml'), 'word/header1.xml': KOPF([run('Seite 1')]),
      'word/document.xml': KOPF([run('ENTWURF – nicht versenden')]), 'word/header2.xml': KOPF([run('ENTWURF – nicht versenden')]) }))), []);
  });
  await ok('nicht lesbar → null (keine Zeile, kein Fehler): kein ZIP, leer, ohne Beziehungen, abgeschnitten, alte .doc', async () => {
    assert.equal(await R.wordKennzeilen(datei(Buffer.from('kein Word'))), null);
    assert.equal(await R.wordKennzeilen(datei(Buffer.alloc(0))), null);
    assert.equal(await R.wordKennzeilen(datei(zip({ 'word/document.xml': '<x/>' }))), null);
    const echt = fs.readFileSync(path.join(FIX, 'entwurf.docx'));
    assert.equal(await R.wordKennzeilen(datei(echt.subarray(0, echt.length - 200))), null);
    assert.equal(await R.wordKennzeilen(datei(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0]))), null);
    assert.equal(await R.wordKennzeilen({ size: 5000, slice: () => ({ arrayBuffer: async () => { throw Error('Laufwerk weg'); } }) }), null);
  });
  await ok('große Word-Datei (8 MB Foto darin): gelesen werden nur Verzeichnis und Kopfzeilen, nicht die ganze Datei', async () => {
    const foto = require('node:crypto').randomBytes(8e6).toString('base64');
    const z = gezaehlt(zip({ 'word/media/foto.txt': foto, 'word/_rels/document.xml.rels': RELS('header1.xml'), 'word/header1.xml': KOPF([run('ENTWURF – nicht versenden')]) }, false));
    assert.deepEqual(await R.wordKennzeilen(z.datei), ['entwurf']);
    assert.ok(z.bytes < 100000, `gelesen: ${z.bytes} Bytes von ${z.b.size}`);
  });
  console.log(`${n} Prüfungen Kennzeilen bestanden`);
})().catch(e => { console.error(e); process.exit(1); });
