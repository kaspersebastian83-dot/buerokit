// 1.13.1 (G3): Anschriften in einer Zeile mit Kommas („Name, z. Hd. Frau X, Straße 5, 12345 Ort“ – so speichert die Projektzentrale
// Auftraggeber, Versicherungsnehmer usw.) werden geteilt wie in BerichtKit (bericht-gemeinsam.js, zeilen): Zeilenumbruch, „;“ und „, “.
//  1. Gleich wie BerichtKit: dieselbe Funktion (Wortlaut) und dieselben Zeilen für viele Anschriften (BerichtKit daneben: ../berichtkit,
//     in der CI Pflicht mit BERICHTKIT_PFLICHT=1).
//  2. Anschreiben: Anschriftfeld, Anrede („z. Hd. Frau …“ in der Zeile), Verteiler-Satz (Namenszeile statt ganzer Anschrift – der
//     Versicherungsnehmer, der selbst beauftragt, bekommt keine „Ausfertigung“ an sich selbst).
//  3. Ohne Kommas und Semikolons (Anschrift schon in Zeilen) alles wie BüroKit 1.13.0 (Git-Historie, GIT_HISTORIE_PFLICHT=1).
//  4. Firmenname mit Komma („Müller, Meier & Partner GmbH“): wird wie in BerichtKit mitgeteilt – festgehalten, keine Sonderregel.
// „Anschrift kopieren“ und „Rechnungskopf kopieren“ prüft tests/bugrun-1.13.1-browser.cjs in der echten Oberfläche.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const A = require('../anschreiben.js');
const ROOT = path.join(__dirname, '..'), BK = ['berichtkit', 'BerichtKit'].map(n => path.join(ROOT, '..', n, 'bericht-gemeinsam.js')).find(f => fs.existsSync(f));
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('OK ' + name); };
const E = (gruppe, details) => ({ id: 'e' + Math.random().toString(36).slice(2, 8), gruppe, label: gruppe, details });

const KORPUS = [
  'Eifel-Rur Versicherung VVaG, z. Hd. Frau Lennartz, Rurstraße 5, 52249 Eschweiler',
  'ÜBUNG – Muster-Versicherung AG (erfunden), Beispielallee 1, 12345 Musterstadt',
  'Muster AG\nz. Hd. Frau Beispiel\nMusterweg 5\nschaden@muster-beispiel.de',
  'Muster AG; Musterweg 5;12345 Musterstadt',
  'Muster AG,Musterweg 5, 12345 Musterstadt',            // Komma ohne Leerzeichen teilt nicht (wie BerichtKit)
  '  Erika Beispiel ,  Am Hang 3 ,\n 52146 Würselen  ',
  'Müller, Meier & Partner GmbH, Gartenweg 1, 52062 Aachen',
  'Herrn Klaus Meier, Lindenweg 5, 52146 Würselen, Tel. 02405 1234, meier@beispiel.de',
  'Bäckerei Classen GbR\r\nIndestr. 88\r\n52249 Eschweiler',
  '', ' ', ',', ';;', 'nur ein Name',
];

(async () => {
  /* ---------- 1. gleich wie BerichtKit ---------- */
  if (!BK){ if (process.env.BERICHTKIT_PFLICHT) throw Error('BerichtKit fehlt neben BüroKit (../berichtkit/bericht-gemeinsam.js)'); console.log('(BerichtKit nicht daneben – Vergleich übersprungen)'); }
  else {
    const G = require(BK), quelle = f => (fs.readFileSync(f, 'utf8').match(/^function zeilen\(v\) \{[^\n]*\}$/m) || [])[0];
    ok('Regel byte-gleich mit BerichtKit (function zeilen, ' + path.relative(ROOT, BK) + ')', () => {
      assert.ok(quelle(BK), 'BerichtKit: function zeilen gefunden');
      assert.equal(quelle(path.join(ROOT, 'anschreiben.js')), quelle(BK));
    });
    ok(`gleiche Zeilen wie BerichtKit für ${KORPUS.length} Anschriften`, () => {
      for (const v of KORPUS) assert.deepEqual(A.zeilen(v), G.zeilen(v), JSON.stringify(v));
      assert.deepEqual(A.zeilen(null), G.zeilen(null)); assert.deepEqual(A.zeilen(undefined), G.zeilen(undefined));
    });
  }

  /* ---------- 2. Anschreiben ---------- */
  const AG = E('versicherung', 'Eifel-Rur Versicherung VVaG, z. Hd. Frau Lennartz, Rurstraße 5, 52249 Eschweiler');
  ok('Anschriftfeld: eine Zeile mit Kommas → Name / z. Hd. / Straße / PLZ Ort; E-Mail, Telefon, Web bleiben draußen', () => {
    assert.deepEqual(A.anschrift(AG), ['Eifel-Rur Versicherung VVaG', 'z. Hd. Frau Lennartz', 'Rurstraße 5', '52249 Eschweiler']);
    assert.deepEqual(A.anschrift(E('x', 'Herrn Klaus Meier, Lindenweg 5, 52146 Würselen, Tel. 02405 1234, meier@beispiel.de, www.meier-beispiel.de')),
      ['Herrn Klaus Meier', 'Lindenweg 5', '52146 Würselen']);
    assert.deepEqual(A.anschrift(E('x', 'Muster AG; Musterweg 5; 12345 Musterstadt')), ['Muster AG', 'Musterweg 5', '12345 Musterstadt']);
  });
  ok('Anrede: „z. Hd. Frau …“ mitten in der Zeile wird erkannt', () => {
    assert.equal(A.anrede(AG), 'Sehr geehrte Frau Lennartz,');
    assert.equal(A.anrede(E('x', 'Versicherung X, z. Hd. Herrn Dr. Peters, Weg 1, 12345 Ort')), 'Sehr geehrter Herr Dr. Peters,');
    assert.equal(A.anrede(E('x', 'Herrn Klaus Meier, Lindenweg 5, 52146 Würselen')), 'Sehr geehrter Herr Klaus Meier,');
    assert.equal(A.anrede(E('x', 'Muster AG, Musterweg 5, 12345 Musterstadt')), 'Sehr geehrte Damen und Herren,');
  });
  ok('Verteiler: „dieselbe Stelle“ vergleicht die Namenszeile – VN beauftragt selbst, Ort anders geschrieben → keine Ausfertigung an sich selbst', () => {
    const ag = E('versicherung', 'Erika Beispiel, Am Hang 3, 52146 Würselen'), vn = E('versicherungsnehmer', 'Frau Erika Beispiel, Am Hang 3, 52146 Würselen-Bardenberg');
    const sv = E('sachverstaendiger', 'Ing.-Büro Mertens, mertens@ib-beispiel.de');
    assert.equal(A.ausfertigungSatz([ag, vn], ag), '');
    assert.equal(A.ausfertigungSatz([ag, vn], vn), '');
    assert.equal(A.ausfertigungSatz([ag, vn, sv], ag), 'Eine Ausfertigung haben wir dem beteiligten Sachverständigen übersandt.');
    assert.equal(A.ausfertigungSatz([ag, vn, sv], sv), 'Eine Ausfertigung haben wir dem Auftraggeber übersandt.');
    // verschiedene Stellen bleiben verschieden
    assert.equal(A.ausfertigungSatz([AG, vn], AG), 'Eine Ausfertigung haben wir dem Versicherungsnehmer übersandt.');
    // unbekannte Gruppe: im Satz steht nur der Name, nicht die ganze Anschrift
    assert.equal(A.ausfertigungSatz([AG, E('sonstige', 'Hausverwaltung Rurblick GmbH, Rurweg 2, 52249 Eschweiler')], AG), 'Eine Ausfertigung erhalten außerdem: Hausverwaltung Rurblick GmbH.');
  });
  ok('Modell des Briefs: Anschrift, Anrede, Verteiler aus einzeiligen Anschriften', () => {
    const ag = E('versicherung', 'Eifel-Rur Versicherung VVaG, z. Hd. Frau Lennartz, Rurstraße 5, 52249 Eschweiler'), vn = E('versicherungsnehmer', 'Bäckerei Classen GbR, Indestr. 88, 52249 Eschweiler');
    const m = A.modell({ aufgabe: { word: 'Mitteilungen/1._Mitteilung_26.9999.docx', empfaenger: [ag, vn], anlagen: [] }, an: ag, projekt: { nr: '26.9999', ort: 'Musterstadt', kuerzel: 'Dr. Ka' }, pj: {}, bk: {}, heute: '2026-12-04' });
    assert.deepEqual(m.anschrift, ['Eifel-Rur Versicherung VVaG', 'z. Hd. Frau Lennartz', 'Rurstraße 5', '52249 Eschweiler']);
    assert.equal(m.anrede, 'Sehr geehrte Frau Lennartz,');
    assert.match(m.absaetze.join(' '), /Eine Ausfertigung haben wir dem Versicherungsnehmer übersandt\./);
    assert.equal(m.perPost, true);
  });

  /* ---------- 3. ohne Kommas wie 1.13.0 ---------- */
  let alt = null;
  try{ alt = execFileSync('git', ['-C', ROOT, 'show', '49897dd:anschreiben.js'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch(e){ if (process.env.GIT_HISTORIE_PFLICHT) throw Error('BüroKit 1.13.0 (49897dd) nicht in der Git-Historie'); console.log('(BüroKit 1.13.0 nicht in der Git-Historie – Vergleich übersprungen)'); }
  if (alt){
    const box = {}; vm.runInNewContext(alt, { globalThis: box, module: undefined }); const A0 = box.Anschreiben;
    ok('Anschriften schon in Zeilen (ohne „, “ und „;“): Anschrift, Anrede, Verteiler und ganzer Brief wie BüroKit 1.13.0', () => {
      const L = [E('versicherung', 'Muster AG\nz. Hd. Frau Beispiel\nMusterweg 5\nschaden@muster-beispiel.de'), E('versicherungsnehmer', 'Erika Beispiel\nAm Hang 3'),
        E('sachverstaendiger', 'Ing.-Büro Mertens\nmertens@ib-beispiel.de'), E('versicherungsnehmer', 'Herr Klaus Meier\nLindenweg 5\n52146 Würselen'),
        E('versicherung', 'Herrn Klaus Meier\nLindenweg 5\nTel. 02405 1234'), E('sanierung', 'Brandsanierung Kreuder\r\ndispo@kreuder-beispiel.de'), E('sonstige', 'Hausverwaltung Rurblick GmbH')];
      for (const e of L){
        assert.equal(JSON.stringify(A.anschrift(e)), JSON.stringify(A0.anschrift(e))); assert.equal(A.anrede(e), A0.anrede(e));
        for (const f of L) assert.equal(A.gleicheStelle(e, f), A0.gleicheStelle(e, f));
        assert.equal(A.ausfertigungSatz(L, e), A0.ausfertigungSatz(L, e));
        const o = { aufgabe: { word: 'Mitteilungen/1._Mitteilung_26.0101.docx', empfaenger: L, anlagen: ['Fotos/26.0101_Bilddokumentation.pdf'] }, an: e, projekt: { nr: '26.0101', ort: 'Musterstadt', kuerzel: 'Ben' }, pj: { schadennummer: 'SN-1' }, bk: {}, heute: '2026-12-04' };
        assert.equal(JSON.stringify(A.modell(o)), JSON.stringify(A0.modell(o)));
      }
    });
  }

  /* ---------- 4. Firmenname mit Komma (keine Sonderregel – so kommt es heraus) ---------- */
  ok('„Müller, Meier & Partner GmbH, …“: Name in zwei Zeilen wie in BerichtKit; Namenszeile „Müller“ – gleiche Stelle wie ein „Herr Müller“', () => {
    const fa = E('versicherung', 'Müller, Meier & Partner GmbH, z. Hd. Frau Schmitz, Gartenweg 1, 52062 Aachen');
    assert.deepEqual(A.anschrift(fa), ['Müller', 'Meier & Partner GmbH', 'z. Hd. Frau Schmitz', 'Gartenweg 1', '52062 Aachen']);
    assert.equal(A.anrede(fa), 'Sehr geehrte Frau Schmitz,');
    const vn = E('versicherungsnehmer', 'Herr Müller, Lindenweg 5, 52146 Würselen');
    assert.equal(A.gleicheStelle(fa, vn), true, 'bekannte Grenze: nur die erste Zeile „Müller“ wird verglichen');
    assert.equal(A.ausfertigungSatz([fa, vn], fa), '');
  });

  console.log(`${n} Prüfungen Anschrift-Zeilen bestanden`);
})().catch(e => { console.error(e); process.exit(1); });
