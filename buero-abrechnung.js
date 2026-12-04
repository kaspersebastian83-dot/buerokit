/* BUEROKIT-ABRECHNUNG v1 – BüroKit liest den neuesten BelegKit-Stand eines Projekts (nur lesen, nie schreiben).

     <Projekt>/Abrechnung/<Nr>_Aufwand_<Datum>[_n].json   „Stand speichern“ in BelegKit: Positionen, Hinweise, SHA-256 jeder Quelle

   Das Büro überträgt die Positionen ins Rechnungsprogramm. Damit es nicht nach einem veralteten Stand abrechnet, werden die
   Quellen des Stands (Zeiten der Kollegen, LabelKit-Proben, Berichte, Fotos, Einstellungen) erneut gelesen und mit den
   gespeicherten Prüfsummen verglichen; neue Zeitdateien, die im Stand fehlen, werden ebenfalls gemeldet.
   Die Positionen der Rechnung stehen oben; „je Person“ (Stunden, km, Spesen, Übernachtungen je Kürzel, aus
   Abrechnung/Aufwand_<Kürzel>.json) ist nur fürs Büro und standardmäßig zugeklappt.
   Läuft im Browser (window.BueroAbrechnung) und in Node (module.exports, für Tests). */
(function(root){
'use strict';
const ORDNER = 'Abrechnung', FORMAT = 'aufwandkit-stand', EINST = '_AufwandKit-Einstellungen.json';
const STAND = /^(.+)_Aufwand_(\d{4}-\d{2}-\d{2})(?:_(\d+))?\.json$/i, ZEITEN = /^Aufwand_([A-Za-zÄÖÜäöü]{1,6})\.json$/;
const MAX_STAND = 4 * 1024 * 1024;
const fehlt = e => e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');
const str = v => v == null ? '' : String(v);
const zahl = v => typeof v === 'number' && Number.isFinite(v) ? v : null;

async function unter(dir, name){
  try{ return await dir.getDirectoryHandle(name); }catch(e){ if (fehlt(e)) return null; throw e; }
}
async function datei(dir, name){
  try{ return await (await dir.getFileHandle(name)).getFile(); }catch(e){ if (fehlt(e)) return null; throw e; }
}
/* Spektron-Ordner (spektron-ordner.js, falls geladen): Die App-Daten liegen künftig in „<Projekt>/_Spektron/…“.
   In den Ständen stehen weiter die festen Namen („Abrechnung/…“, „Laboraufträge/…“, „Fotos/_Bildumbenenner.json“,
   „_Projekt.json“) – hier wird daraus der tatsächliche Ort. So bleiben auch Stände von vor dem Umzug prüfbar. */
async function bereichDir(projektDir, bereich, altOrdner){
  const SO = root.SpektronOrdner;
  if (!SO) return altOrdner ? unter(projektDir, altOrdner) : projektDir;
  return (await SO.ort(projektDir, bereich)).dir;
}
const FESTE_NAMEN = [['', '_Projekt.json', 'projekt'], [ORDNER, null, 'belegkit'], ['Laboraufträge', /_Daten\.json$/i, 'labelkit'], ['Fotos', '_Bildumbenenner.json', 'fotokit']];
async function quelleLesen(projektDir, pfad){
  const teile = pfad.split('/'), name = teile[teile.length - 1], ordner = teile.slice(0, -1).join('/');
  for (const [o, n, bereich] of FESTE_NAMEN){
    if (ordner !== o || (n && (typeof n === 'string' ? n !== name : !n.test(name)))) continue;
    const dir = await bereichDir(projektDir, bereich, o);
    return dir ? datei(dir, name) : null;
  }
  let dir = projektDir;
  for (const t of teile.slice(0, -1)){ dir = dir && await unter(dir, t); }
  return dir ? datei(dir, name) : null;
}
async function sha256(file){
  const c = (root.crypto || globalThis.crypto).subtle;
  const b = new Uint8Array(await c.digest('SHA-256', await file.arrayBuffer()));
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

/* ---------- Seitenzahl einer geänderten Mitteilung (Audit Lauf 3, C6) ----------
   Eine abgerechnete Mitteilung, die sich nach dem Stand geändert hat (z. B. Korrektur beim Gegenlesen), macht den Stand nur
   veraltet, wenn sich ihre Seitenzahl geändert hat. Word: docProps/app.xml (<Pages>), PDF: Seiten gezählt – gleich halten mit
   BelegKit appXml / wordSeitenPlausibel / pdfSeiten. */
async function zipEintrag(file, gesucht){
  const b = new Uint8Array(await file.arrayBuffer()), v = new DataView(b.buffer, b.byteOffset, b.byteLength), dec = new TextDecoder();
  let eocd = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
  if (eocd < 0) return null;
  const cdSize = v.getUint32(eocd + 12, true), cdOff = v.getUint32(eocd + 16, true);
  for (let p = cdOff; p + 46 <= cdOff + cdSize && v.getUint32(p, true) === 0x02014b50;){
    const meth = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    if (dec.decode(b.subarray(p + 46, p + 46 + nl)) === gesucht){
      const start = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), roh = b.subarray(start, start + cs);
      if (meth === 0) return dec.decode(roh);
      const DS = (root.DecompressionStream || globalThis.DecompressionStream);
      if (meth === 8 && DS) return dec.decode(await new Response(new Blob([roh]).stream().pipeThrough(new DS('deflate-raw'))).arrayBuffer());
      return null;
    }
    p += 46 + nl + xl + cl;
  }
  return null;
}
function pdfSeiten(text){
  const s = str(text); if (!/^%PDF-/.test(s)) return null;
  const obj = new Map(), re = /(\d+)\s+(\d+)\s+obj\b([\s\S]*?)\bendobj\b/g; let m;
  while ((m = re.exec(s))) obj.set(m[1] + ' ' + m[2], m[3]);
  const ref = (body, name) => { const r = new RegExp('/' + name + '\\s+(\\d+)\\s+(\\d+)\\s+R').exec(str(body)); return r ? r[1] + ' ' + r[2] : null; };
  const roots = [...s.matchAll(/\/Root\s+(\d+)\s+(\d+)\s+R/g)];
  if (roots.length){
    const r = roots[roots.length - 1], kat = obj.get(r[1] + ' ' + r[2]), baum = kat && obj.get(ref(kat, 'Pages'));
    const c = baum && /\/Count\s+(\d+)/.exec(baum);
    if (c && +c[1] > 0) return +c[1];
  }
  let n = 0; for (const body of obj.values()) if (/\/Type\s*\/Page(?![a-zA-Z])/.test(body)) n++;
  return n > 0 ? n : null;
}
/** Seitenzahl der Datei jetzt – null, wenn nicht sicher lesbar (Word speichert sie nicht immer aktuell). */
async function seitenJetzt(file, name){
  try{
    if (/\.docx$/i.test(name)){
      const xml = await zipEintrag(file, 'docProps/app.xml'), g = n => { const m = new RegExp('<' + n + '>(\\d+)</' + n + '>').exec(str(xml)); return m ? Number(m[1]) : null; };
      const seiten = g('Pages'), woerter = g('Words');
      return seiten > 0 && !(woerter && woerter / seiten > 900) ? seiten : null;
    }
    if (/\.pdf$/i.test(name) && file.size < 80e6) return pdfSeiten(new TextDecoder('latin1').decode(await file.arrayBuffer()));
  }catch(e){}
  return null;
}

/* ---------- 1.13.1 (G1): Kennzeilen von BerichtKit im Kopf der Word-Datei ----------
   BerichtKit schreibt sie rot bzw. schwarz in die Kopfzeile jeder Folgeseite (und aufs Deckblatt): „ENTWURF – nicht versenden“
   (gesperrter Bericht, „Entwurf herunterladen“), „ÜBUNG – kein echtes Gutachten“ (Übungsprojekt), „Vorläufig – beruht auf einem
   vorläufigen Prüfbericht“. Gelesen werden nur die Kopfzeilen (word/headerN.xml laut document.xml.rels), Absatz für Absatz – Word
   teilt Text beim Speichern oft in mehrere Stücke. Nur lesen, nur die nötigen Stücke der Datei. → ['entwurf'|'uebung'|'vorlaeufig', …]
   (leer = keine), null = nicht lesbar (dann zeigt BüroKit nichts). */
const KENNZEILEN = [['entwurf', /ENTWURF *[–-] *nicht +versenden/], ['uebung', /ÜBUNG *[–-] *kein +echtes +Gutachten/],
  ['vorlaeufig', /Vorläufig *[–-] *beruht +auf +einem +vorläufigen +Prüfbericht/]];   // je in einem Absatz
const xmlText = t => str(t).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
/** Text einer Word-XML-Datei, ein Absatz je Zeile */
const absatzTexte = xml => str(xml).split(/<\/w:p>/).map(p => [...p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map(m => xmlText(m[1])).join(''))
  .map(z => z.normalize('NFC').replace(/[\u00a0\u202f\t]/g, ' ')).filter(z => z.trim()).join('\n');
/** ZIP stückweise lesen (Review: eine Word-Datei mit Fotos kann viele MB haben – gelesen werden nur das Ende mit dem Verzeichnis
    und die gesuchten Einträge, nicht die ganze Datei). file = File/Blob. → async name → Text | null */
async function zipStueckweise(file){
  const teil = async (von, bis) => new Uint8Array(await file.slice(von, bis).arrayBuffer());
  const n = file.size; if (!(n >= 22)) return null;
  const ende = await teil(Math.max(0, n - 66000), n), ve = new DataView(ende.buffer, ende.byteOffset, ende.byteLength), dec = new TextDecoder();
  let eocd = -1; for (let i = ende.length - 22; i >= 0; i--) if (ve.getUint32(i, true) === 0x06054b50){ eocd = i; break; }
  if (eocd < 0) return null;
  const cdSize = ve.getUint32(eocd + 12, true), cdOff = ve.getUint32(eocd + 16, true);
  if (cdOff + cdSize > n) return null;
  const cd = await teil(cdOff, cdOff + cdSize), vc = new DataView(cd.buffer, cd.byteOffset, cd.byteLength), eintraege = new Map();
  for (let p = 0; p + 46 <= cd.length && vc.getUint32(p, true) === 0x02014b50;){
    const nl = vc.getUint16(p + 28, true), xl = vc.getUint16(p + 30, true), cl = vc.getUint16(p + 32, true);
    eintraege.set(dec.decode(cd.subarray(p + 46, p + 46 + nl)), { meth: vc.getUint16(p + 10, true), cs: vc.getUint32(p + 20, true), lo: vc.getUint32(p + 42, true) });
    p += 46 + nl + xl + cl;
  }
  return async name => {
    const x = eintraege.get(name); if (!x) return null;
    const k = await teil(x.lo, x.lo + 30), vk = new DataView(k.buffer, k.byteOffset, k.byteLength);
    if (k.length < 30 || vk.getUint32(0, true) !== 0x04034b50) return null;
    const start = x.lo + 30 + vk.getUint16(26, true) + vk.getUint16(28, true), roh = await teil(start, start + x.cs);
    if (x.meth === 0) return dec.decode(roh);
    const DS = (root.DecompressionStream || globalThis.DecompressionStream);
    if (x.meth === 8 && DS) return dec.decode(await new Response(new Blob([roh]).stream().pipeThrough(new DS('deflate-raw'))).arrayBuffer());
    return null;
  };
}
async function wordKennzeilen(file){
  try{
    const lies = await zipStueckweise(file);
    const rels = lies && await lies('word/_rels/document.xml.rels');
    if (rels == null) return null;
    const ziele = [...new Set([...str(rels).matchAll(/Target="([^"]*header\d*\.xml)"/g)].map(m => 'word/' + m[1].replace(/^\/?(word\/)?/, '')))];
    let text = '';
    for (const z of ziele){ const x = await lies(z); if (x != null) text += absatzTexte(x) + '\n'; }
    return KENNZEILEN.filter(([, re]) => re.test(text)).map(([k]) => k);
  }catch(e){ return null; }
}

/* ---------- Stornierte Proben (Audit Lauf 3, C4/C5) ----------
   Gleich halten mit BelegKit labelkitInfo/storniert: fünf Listen, jede Probe mit wahrem „storniert“. BelegKit vor 1.17.0 hat
   stornierte Proben noch mitgezählt. */
const LK_LISTEN = [['proben', 'PAK'], ['chloridProben', 'Chlorid'], ['asbestProben', 'Asbest'], ['sonstigeProben', 'Sonstige'], ['brandgeruchProben', 'Brandgeruch']];
const probeNr = p => { for (const v of [p._nr, p.chloridNr]){ const n = Number(v); if (Number.isSafeInteger(n) && n > 0) return 'P' + n; } return ''; };
function stornierteProben(daten){
  const d = daten && typeof daten === 'object' ? daten : {};
  return LK_LISTEN.flatMap(([n, liste]) => (Array.isArray(d[n]) ? d[n] : []).filter(p => p && typeof p === 'object' && p.storniert).map(p => ({ nr: probeNr(p), liste })))
    .sort((a, b) => (Number(a.nr.slice(1)) || 1e9) - (Number(b.nr.slice(1)) || 1e9));
}
/** Stand von BelegKit/AufwandKit vor 1.17.0 (oder ohne erkennbare Version)? Diese Fassungen rechneten stornierte Proben mit. */
function standRechnetStornoMit(programm){
  const m = /^(BelegKit|AufwandKit)\s+(\d+)\.(\d+)(?:\.(\d+))?/i.exec(str(programm).trim());
  if (!m) return true;
  if (/^aufwandkit$/i.test(m[1])) return true;
  return +m[2] < 1 || (+m[2] === 1 && +m[3] < 17);
}
const probenText = l => l.map(x => (x.nr ? x.nr + ' ' : '') + x.liste).join(', ');
/** ResultKit-Übernahme (_Ergebnisse.json, nur lesen) – wie BelegKit ergebnisInfo. null = keine gültige Übernahme dieses Projekts. */
async function ergebnisInfo(projektDir){
  const dir = await bereichDir(projektDir, 'resultkit', 'Laborergebnisse');
  const f = dir ? await datei(dir, '_Ergebnisse.json') : null;
  if (!f) return null;
  const d = JSON.parse(await f.text());
  if (!d || typeof d !== 'object' || d.format !== 'spektron-ergebnisse' || d.version !== 1) return null;
  const nr = (/^(\d{2}\.\d{2,6})/.exec(str(projektDir.name).normalize('NFC').trim()) || [])[1] || '';
  if (str(d.projekt).trim() && nr && str(d.projekt).trim() !== nr) return null;
  const u = /^\d{4}-\d{2}-\d{2}/.exec(str(d.uebernommen));
  return { uebernommen: u ? u[0] : '', storniertMitWert: Array.isArray(d.storniertMitWert) ? d.storniertMitWert.map(x => str(x).trim().toUpperCase()).filter(Boolean) : null };
}

/** Mengen wie in BelegKit: höchstens zwei Nachkommastellen, deutsches Komma. */
function fmt(x){
  if (x == null || Number.isNaN(x)) return '';
  const r = Math.round(x * 100) / 100, d = Number.isInteger(r) ? 0 : Number.isInteger(r * 10) ? 1 : 2;
  return r.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
}
const euro = x => x == null || Number.isNaN(x) ? '' : (Math.round(x * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';

/** Stand prüfen und auf das Nötige kürzen. Wirft bei fremdem oder beschädigtem Format.
    1.13.0: zusätzlich je Zeile `key` (fester Name der Position in BelegKit, '' wenn er fehlt) und oben `seiten`, `fotos`
    (null, wenn nicht als Zahl gespeichert – ältere Angaben) und `ortstermine` (null, wenn nicht gespeichert). Alles andere wie bisher. */
function standPruefen(o, projektName){
  if (!o || o.format !== FORMAT || o.version !== 1 || !Array.isArray(o.titel)) throw Error('kein BelegKit-Stand (unbekanntes Format)');
  if (projektName && o.projekt && str(o.projekt).normalize('NFC') !== str(projektName).normalize('NFC')) throw Error(`gehört zu „${str(o.projekt).slice(0, 200)}“`);
  const titel = o.titel.filter(t => t && Array.isArray(t.zeilen)).map(t => ({
    nr: str(t.nr), text: str(t.text), summe: zahl(t.summe),
    zeilen: t.zeilen.filter(Boolean).map(x => ({ nr: str(x.nr), text: str(x.text), zusatz: str(x.zusatz), menge: zahl(x.menge), einheit: str(x.einheit), preis: zahl(x.preis), gesamt: zahl(x.gesamt),
      key: typeof x.key === 'string' ? x.key.trim() : '' }))
  }));
  const anzahl = v => { const n = zahl(v); return n != null && n >= 0 && Number.isInteger(n) ? n : null; };
  return { erstellt: str(o.erstellt), von: str(o.von), programm: str(o.programm), titel, netto: zahl(o.netto),
    hinweise: Array.isArray(o.hinweise) ? o.hinweise.map(str).filter(Boolean) : [],
    projektdaten: o.projektdaten && typeof o.projektdaten === 'object' ? o.projektdaten : {},
    quellen: Array.isArray(o.quellen) ? o.quellen.filter(q => q && typeof q.datei === 'string' && typeof q.sha256 === 'string') : [],
    seiten: anzahl(o.seiten), fotos: anzahl(o.fotos),
    ortstermine: Array.isArray(o.ortstermine) ? [...new Set(o.ortstermine.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort() : null };
}

/** Neuester lesbarer Stand: {stand, datei, anzahl, fehler} – stand null, wenn es keinen gibt. */
async function neuesterStand(projektDir){
  const abr = await bereichDir(projektDir, 'belegkit', ORDNER), fehler = [];
  if (!abr) return { stand: null, datei: '', anzahl: 0, fehler };
  const namen = [];
  for await (const h of abr.values()){ const m = h.kind === 'file' && STAND.exec(h.name); if (m) namen.push({ name: h.name, datum: m[2], n: +(m[3] || 1) }); }
  namen.sort((a, b) => b.datum.localeCompare(a.datum) || b.n - a.n);
  for (const k of namen){
    try{
      const f = await datei(abr, k.name);
      if (!f) continue;
      if (f.size > MAX_STAND) throw Error('Datei ist zu groß');
      const stand = standPruefen(JSON.parse(await f.text()), projektDir.name);
      return { stand, datei: ORDNER + '/' + k.name, anzahl: namen.length, fehler };
    }catch(e){ fehler.push(`${k.name}: ${e.message}`); }   // beschädigt: nächstälteren nehmen, aber melden
  }
  return { stand: null, datei: '', anzahl: namen.length, fehler };
}

/** Lesbarer Name einer Quelle („Zeiten BEN“, „Proben (LabelKit)“ …). */
function quelleName(pfad){
  const p = str(pfad), n = p.split('/').pop();
  const z = ZEITEN.exec(n);
  if (z) return `Zeiten ${z[1].toUpperCase()}`;
  if (n === '_Abrechnung.json') return 'Berichtsseiten (BelegKit)';
  if (n === '_Projekt.json') return 'Projektdaten';
  if (/^Laborauftr/i.test(p)) return 'Proben (LabelKit)';
  if (n === '_Bildumbenenner.json') return 'Fotos (FotoKit)';
  if (/^Mitteilungen\//i.test(p)) return `Bericht ${n}`;
  if (p.startsWith(EINST)) return 'BelegKit-Einstellungen';
  return p;
}

/**
 * Sind die Quellen noch so wie beim Stand? → {aktuell, geaendert: [Text], ungeprueft: [Text], hinweise: [Text], storno}
 * geaendert/ungeprueft machen den Stand veraltet; hinweise sind gelbe Zeilen ohne Wirkung auf „aktuell“.
 * storno: {proben: [{nr, liste}], mitgerechnet, erg} – stornierte Proben der LabelKit-Datei des Stands (für den Hinweis im Rechnungsblock).
 * archivDir: der Archivordner (für die Einstellungen); darf fehlen.
 */
async function standVergleichen(projektDir, stand, archivDir){
  const geaendert = [], ungeprueft = [], hinweise = [];
  const bekannt = new Set(stand.quellen.map(q => q.datei)), anders = new Set();
  const mitteilungen = [];
  for (const q of stand.quellen){
    let f = null;
    try{
      if (q.datei.startsWith(EINST)) f = archivDir ? await datei(archivDir, EINST) : undefined;
      else f = await quelleLesen(projektDir, q.datei);
    }catch(e){ ungeprueft.push(`${quelleName(q.datei)}: nicht lesbar (${e.message})`); continue; }
    if (f === undefined){ ungeprueft.push(`${quelleName(q.datei)}: Archivordner nicht verfügbar`); continue; }
    if (!f){ geaendert.push(`${quelleName(q.datei)} gibt es nicht mehr`); anders.add(q.datei); continue; }
    if (f.size !== q.bytes || await sha256(f) !== q.sha256){
      anders.add(q.datei);
      if (/^Mitteilungen\/[^/]+\.(docx|pdf)$/i.test(q.datei)) mitteilungen.push({ q, f });   // erst nach den Berichtsangaben bewerten (C6)
      else geaendert.push(`${quelleName(q.datei)} geändert`);
    }
  }
  // C6: geänderte Mitteilung – nur eine andere Seitenzahl als abgerechnet macht den Stand veraltet
  if (mitteilungen.length){
    let berichte = null;
    try{ const f = await quelleLesen(projektDir, ORDNER + '/_Abrechnung.json'); const o = f ? JSON.parse(await f.text()) : null; berichte = o && o.berichte && typeof o.berichte === 'object' ? o.berichte : null; }catch(e){ berichte = null; }
    for (const { q, f } of mitteilungen){
      const name = q.datei.split('/').pop(), stamm = name.replace(/\.(docx?|pdf)$/i, '');
      const roh = berichte && berichte[stamm] ? str(berichte[stamm].seiten).trim() : '', abgerechnet = /^\d+$/.test(roh) ? +roh : null;
      const jetzt = await seitenJetzt(f, name);
      if (jetzt != null && abgerechnet != null && jetzt !== abgerechnet) geaendert.push(`${quelleName(q.datei)} geändert: jetzt ${jetzt} Seite${jetzt === 1 ? '' : 'n'}, abgerechnet ${abgerechnet}`);
      else if (jetzt != null && abgerechnet != null) hinweise.push(`${quelleName(q.datei)} wurde nach den Angaben geändert (z. B. beim Gegenlesen) – Seitenzahl gleich (${jetzt}), die Rechnung bleibt richtig.`);
      else hinweise.push(`${quelleName(q.datei)} wurde nach den Angaben geändert (z. B. beim Gegenlesen) – die Seitenzahl ließ sich nicht sicher lesen. Bitte in Word nachsehen, ob es noch ${abgerechnet != null ? abgerechnet + ' Seite' + (abgerechnet === 1 ? '' : 'n') : 'die abgerechnete Seitenzahl'} sind.`);
    }
  }
  // Neue Dateien, die BelegKit beim Stand noch nicht kannte
  try{
    const abr = await bereichDir(projektDir, 'belegkit', ORDNER);
    if (abr) for await (const h of abr.values()){
      if (h.kind !== 'file') continue;
      const pfad = ORDNER + '/' + h.name;
      if ((ZEITEN.test(h.name) || h.name === '_Abrechnung.json') && !bekannt.has(pfad)) geaendert.push(`${quelleName(pfad)} neu seit dem Stand`);
    }
  }catch(e){ ungeprueft.push(`Abrechnung: nicht lesbar (${e.message})`); }
  try{
    const la = await bereichDir(projektDir, 'labelkit', 'Laboraufträge'), t = Date.parse(stand.erstellt);
    if (la && Number.isFinite(t)) for await (const h of la.values()){
      if (h.kind !== 'file' || !/_Daten\.json$/i.test(h.name) || bekannt.has('Laboraufträge/' + h.name)) continue;
      const f = await datei(la, h.name);
      if (f && f.lastModified > t) geaendert.push(`Proben (LabelKit) neu seit dem Stand: ${h.name}`);
    }
  }catch(e){ ungeprueft.push(`Laboraufträge: nicht lesbar (${e.message})`); }
  // C4/C5: stornierte Proben der LabelKit-Datei, nach der abgerechnet wurde
  let storno = null;
  const lq = stand.quellen.find(q => /^Laborauftr[^/]*\/[^/]+_Daten\.json$/i.test(q.datei));
  if (lq && !anders.has(lq.datei)){
    try{
      const f = await quelleLesen(projektDir, lq.datei), proben = f ? stornierteProben(JSON.parse(await f.text())) : [];
      if (proben.length){
        const mitgerechnet = standRechnetStornoMit(stand.programm);
        let erg = null; try{ erg = await ergebnisInfo(projektDir); }catch(e){ erg = null; }
        storno = { proben, mitgerechnet, erg };
        if (mitgerechnet) geaendert.push(`Diese Angaben wurden mit ${stand.programm || 'einer älteren BelegKit-Fassung'} gespeichert und rechnen stornierte Proben noch mit (${probenText(proben)}) – bitte neue Angaben anfordern.`);
      }
    }catch(e){ ungeprueft.push(`Proben (LabelKit): nicht lesbar (${e.message})`); }
  }
  return { aktuell: !geaendert.length && !ungeprueft.length, geaendert, ungeprueft, hinweise, storno };
}

/** Text zu stornierten Proben für den Rechnungsblock (C5): '' wenn nichts zu sagen ist. */
function stornoText(storno){
  if (!storno || !storno.proben.length || storno.mitgerechnet) return '';
  const set = new Set(storno.erg && Array.isArray(storno.erg.storniertMitWert) ? storno.erg.storniertMitWert : []);
  const mit = storno.proben.filter(x => x.nr && set.has(x.nr.toUpperCase())), am = storno.erg && storno.erg.uebernommen ? ` (übernommen am ${storno.erg.uebernommen.split('-').reverse().join('.')})` : '';
  let t = `In LabelKit storniert und nicht abgerechnet: ${probenText(storno.proben)}.`;
  if (mit.length) t += ` ${probenText(mit)} ${mit.length === 1 ? 'hat' : 'haben'} laut ResultKit${am} aber ein Laborergebnis – soll${mit.length === 1 ? ' sie' : 'en sie'} berechnet werden, muss der Sachverständige das Storno in LabelKit aufheben und neue Angaben speichern.`;
  else if (storno.erg && Array.isArray(storno.erg.storniertMitWert)) t += ` Laut ResultKit${am} hat keine davon ein Laborergebnis.`;
  else if (storno.erg) t += ' Ob eine davon ein Laborergebnis hat, zeigt ResultKit nach „Erneut übernehmen“.';
  return t;
}

/** Rechnungskopf (C10): Empfänger, Ihr Zeichen, Objekt, Projekt – Zeilen zum Einfügen ins Rechnungsprogramm. */
function rechnungskopf({ anschrift, schadennummer, objekt, projekt, schadendatum }){
  const z = [];
  for (const x of anschrift || []) if (str(x).trim()) z.push(str(x).trim());
  if (z.length) z.push('');
  if (str(schadennummer).trim()) z.push(`Ihr Zeichen: ${str(schadennummer).trim()}`);
  if (str(projekt).trim()) z.push(`Unser Zeichen: ${str(projekt).trim()}`);
  if (str(objekt).trim()) z.push(`Objekt: ${str(objekt).trim()}`);
  if (str(schadendatum).trim()) z.push(`Schadentag: ${/^\d{4}-\d{2}-\d{2}$/.test(str(schadendatum).trim()) ? str(schadendatum).trim().split('-').reverse().join('.') : str(schadendatum).trim()}`);
  while (z.length && !z[z.length - 1]) z.pop();
  return z.join('\r\n');
}

/** Zahl wie in BelegKit: „7,5“ oder „7.5“; leer = 0; „1.250“ (mehrdeutig) oder Unlesbares = NaN. */
function zahlText(v){
  const r = str(v).trim().replace(/\s/g, '');
  if (!r) return 0;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(r)) return NaN;
  const s = r.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
/**
 * Zeiten je Person aus Abrechnung/Aufwand_<Kürzel>.json → {personen: [{kuerzel, sv1, pn1, sv3, pn3, km, spesen, hotelAnzahl,
 * hotelBetrag, termine: [Datum], geaendert, unklar}], fehler: [Text]}. Ortstermin = Titel 1 (…1), Auswertung/Bericht = Titel 3 (…3).
 */
async function jePerson(projektDir){
  const abr = await bereichDir(projektDir, 'belegkit', ORDNER), personen = [], fehler = [];
  if (!abr) return { personen, fehler };
  for await (const h of abr.values()){
    const m = h.kind === 'file' && ZEITEN.exec(h.name);
    if (!m) continue;
    const kuerzel = m[1].toUpperCase();
    try{
      const f = await datei(abr, h.name);
      if (!f) continue;
      if (f.size > MAX_STAND) throw Error('Datei ist zu groß');
      const o = JSON.parse(await f.text());
      if (!o || o.format !== 'aufwandkit-zeiten' || !Array.isArray(o.eintraege)) throw Error('unbekanntes Format');
      const p = { kuerzel, sv1: 0, pn1: 0, sv3: 0, pn3: 0, km: 0, spesen: 0, hotelAnzahl: 0, hotelBetrag: 0, termine: [], geaendert: str(o.geaendert), unklar: 0 };
      const termine = new Set();
      for (const e of o.eintraege){
        if (!e || typeof e !== 'object') continue;
        const n = feld => { const x = zahlText(e[feld]); if (Number.isNaN(x) || x < 0){ p.unklar++; return 0; } return x; };
        const art = e.art === 'buero' ? 3 : 1, rolle = e.rolle === 'Probenehmer' ? 'pn' : 'sv';
        p[rolle + art] += n('stunden'); p.km += n('km'); p.spesen += n('spesen'); p.hotelAnzahl += n('hotelAnzahl'); p.hotelBetrag += n('hotelBetrag');
        if (art === 1 && /^\d{4}-\d{2}-\d{2}$/.test(str(e.datum))) termine.add(e.datum);
      }
      p.termine = [...termine].sort();
      personen.push(p);
    }catch(e){ fehler.push(`${h.name}: ${e.message}`); }
  }
  personen.sort((a, b) => a.kuerzel.localeCompare(b.kuerzel, 'de'));
  return { personen, fehler };
}

/** Wie „Kopieren“ in BelegKit: Position, Text, Menge, Einheit – tabulatorgetrennt fürs Rechnungsprogramm oder Excel. */
function tsv(stand){
  // Tabulator und Zeilenumbruch in einer Zelle würden beim Einfügen Spalten bzw. Zeilen verschieben
  const zelle = s => String(s == null ? '' : s).replace(/\r?\n/g, ' – ').replace(/[\t\r\n]+/g, ' ').trim();
  const z = ['Position\tText\tMenge\tEinheit'];
  for (const ti of stand.titel){ z.push([`Titel ${zelle(ti.nr)}`, zelle(ti.text), '', ''].join('\t')); for (const x of ti.zeilen) z.push([x.nr, x.text, fmt(x.menge), x.einheit].map(zelle).join('\t')); }
  return z.join('\r\n') + '\r\n';
}

/** Ist ein neuerer Stand unlesbar oder aus einem anderen Projekt, gilt der ältere nicht als aktuell (sonst Rechnung vom veralteten Stand). */
function standBewerten(r, v){
  if (!v || !r || !r.fehler || !r.fehler.length) return v;
  return { ...v, aktuell: false, ungeprueft: [...v.ungeprueft, ...r.fehler.map(f => `Neuerer Abrechnungsstand nicht verwendbar – ${f}`)] };
}

/* ---------- 1.13.0: „Nur das Neue seit der letzten Rechnung“ ----------
   Der Rechnungs-Haken einer früheren Übergabe nennt die Angaben, nach denen abgerechnet wurde („Abrechnung/<Nr>_Aufwand_<Datum>[_n].json“).
   Diese Angaben und die neuesten werden je Position über den festen Namen (key) verglichen – nie über die Positionsnummer, die sich in
   BelegKit ändern lässt und leer sein darf. Mengen in Hundertsteln (wie BelegKit rundet), Beträge in Cent. Was weniger geworden ist, kommt
   nie in die Kopie. Bei jeder Unsicherheit gibt es keinen Vergleich (ok: false, grund) – dann gilt „Alles“ wie bisher. Nur lesen. */

/** Reihenfolge der Angaben: Datum, dann laufende Nummer (wie neuesterStand). → [datum, n] oder null */
function standSchluessel(datei){
  const m = STAND.exec(str(datei).split('/').pop());
  return m ? [m[2], +(m[3] || 1)] : null;
}
/** a neuer als b? (−1/0/1 wie sort) – null, wenn einer der Namen keine Angaben-Datei ist */
function standVergleich(a, b){
  const x = standSchluessel(a), y = standSchluessel(b);
  if (!x || !y) return null;
  return x[0].localeCompare(y[0]) || Math.sign(x[1] - y[1]);
}

/** Angaben aus einem Rechnungs-Haken lesen (nur lesen). datei: „Abrechnung/<Name>“ wie im Haken – liegt sie nicht am Ort, an dem BelegKit
    heute speichert, wird am anderen nachgesehen („_Spektron/BelegKit“ bzw. „Abrechnung“). → {stand, datei} oder {fehler: Text}; wirft nie. */
async function standLesen(projektDir, pfad){
  const d = str(pfad), name = d.slice(ORDNER.length + 1);
  if (!d.startsWith(ORDNER + '/') || name.includes('/') || !STAND.test(name)) return { fehler: `unbekannter Dateiname „${d.slice(0, 200)}“` };
  try{
    // zuerst der Ort, an dem BelegKit heute speichert, dann beide festen Orte (doppelt nachsehen schadet nicht)
    const sp = await unter(projektDir, (root.SpektronOrdner && root.SpektronOrdner.ORDNER) || '_Spektron');
    const orte = [await bereichDir(projektDir, 'belegkit', ORDNER), sp && await unter(sp, 'BelegKit'), await unter(projektDir, ORDNER)].filter(Boolean);
    let f = null;
    for (const o of orte){ f = await datei(o, name); if (f) break; }
    if (!f) return { fehler: `die Datei „${name}“ gibt es nicht mehr` };
    if (f.size > MAX_STAND) return { fehler: `„${name}“ ist zu groß` };
    let o; try{ o = JSON.parse(await f.text()); }catch(e){ return { fehler: `„${name}“ ist nicht lesbar (${e.message})` }; }
    return { stand: standPruefen(o, projektDir.name), datei: d };
  }catch(e){ return { fehler: `„${name}“: ${e.message || e}` }; }
}

/** Fester Anteil (Versand/Porto) für 3.002 aus den BelegKit-Einstellungen im Archivordner (nur lesen, Zahl wie BelegKit).
    → {betrag: Zahl > 0 | 0 (kein fester Anteil eingetragen)} oder {fehler: Text} – nie ein geratener Betrag. */
async function festerAnteil(archivDir){
  if (!archivDir) return { fehler: 'Archivordner nicht verfügbar' };
  try{
    const f = await datei(archivDir, EINST);
    if (!f) return { fehler: `„${EINST}“ nicht gefunden` };
    if (f.size > MAX_STAND) return { fehler: `„${EINST}“ ist zu groß` };
    const o = JSON.parse(await f.text());
    if (!o || typeof o !== 'object' || (o.format && o.format !== 'aufwandkit-einstellungen')) return { fehler: `„${EINST}“: unbekanntes Format` };
    const roh = o.saetze && typeof o.saetze === 'object' ? o.saetze.pauschale : '';
    if (roh != null && typeof roh !== 'string' && typeof roh !== 'number') return { fehler: 'fester Anteil ist keine Zahl' };
    const n = zahlText(roh);
    if (Number.isNaN(n) || n < 0) return { fehler: `fester Anteil „${str(roh).slice(0, 40)}“ ist keine Zahl` };
    const satz = k => { const v = o.saetze && o.saetze[k]; if (v != null && typeof v !== 'string' && typeof v !== 'number') return null; const x = zahlText(v); return Number.isNaN(x) || x < 0 || !str(v).trim() ? null : x; };
    return { betrag: Math.round(n * 100) / 100, seite: satz('seite'), foto: satz('foto') };
  }catch(e){ return { fehler: `„${EINST}“ ist nicht lesbar (${e.message || e})` }; }
}

/** „am 28.07. und 21.08.2026“ – gleich halten mit BelegKit terminText (Titel 1 der Angaben). */
function terminText(daten){
  const d = [...new Set((daten || []).map(x => str(x).trim()).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)))].sort();
  if (!d.length) return '';
  const de = x => `${x.slice(8, 10)}.${x.slice(5, 7)}.${x.slice(0, 4)}`, jahre = new Set(d.map(x => x.slice(0, 4)));
  const teile = d.map((x, i) => jahre.size > 1 || i === d.length - 1 ? de(x) : `${x.slice(8, 10)}.${x.slice(5, 7)}.`);
  return 'am ' + (teile.length === 1 ? teile[0] : teile.slice(0, -1).join(', ') + ' und ' + teile[teile.length - 1]);
}
const hundertstel = x => Math.round(x * 100), cent = x => Math.round(x * 100);
const STORNO_HINWEIS = /^LabelKit: \d+ stornierte Proben? nicht abgerechnet \(([^)]*)\)/;
/** Stornierte Proben laut Hinweisen der Angaben (BelegKit ab 1.17.0 schreibt sie dort hin) → ['P3 PAK', …] */
function stornoAusHinweisen(stand){
  const out = [];
  for (const h of stand.hinweise || []){ const m = STORNO_HINWEIS.exec(h); if (m) out.push(...m[1].split(',').map(x => x.trim()).filter(Boolean)); }
  return [...new Set(out)];
}
/** Abgerechnete Berichte laut Quellen der Angaben → Dateistämme ohne Endung */
const berichteAus = stand => [...new Set((stand.quellen || []).map(q => q.datei).filter(p => /^Mitteilungen\/[^/]+\.(docx?|pdf)$/i.test(p)).map(p => p.split('/').pop().replace(/\.(docx?|pdf)$/i, '')))];
const berichtName = stamm => { const m = /^(\d+)\._?\s*Mitteilung/i.exec(stamm); return m ? `${m[1]}. Mitteilung` : stamm; };
const uebernachtungen = zusatz => { const m = /^\s*(\d+(?:[.,]\d+)?)\s+Übernachtung/.exec(str(zusatz)); return m ? Number(m[1].replace(',', '.')) : null; };
const mitZahl = (n, eins, viele) => `${fmt(Math.abs(n))} ${Math.abs(n) === 1 ? eins : viele}`;

/** Review M4: Was einmal abgerechnet war, gilt als abgerechnet – auch wenn es in der letzten Rechnung weniger war (das Weniger wird nie
    kopiert, also nie gutgeschrieben). → Angaben mit dem Höchstwert je Position über die Grundlage und alle früheren Rechnungen,
    dazu die Positionen, bei denen eine frühere Rechnung mehr hatte. Wirft (Text) bei Zeilen ohne festen Namen. */
function hoechststand(alt, frueher){
  const wert = (key, z) => key === 'hotel' || key === 'neben' ? (z.gesamt != null ? z.gesamt : z.preis) : z.menge;
  const titel = alt.titel.map(t => ({ ...t, zeilen: t.zeilen.map(z => ({ ...z })) })), hoeher = [];
  const finde = key => { for (const t of titel) for (const z of t.zeilen) if (z.key === key) return z; return null; };
  let seiten = alt.seiten, fotos = alt.fotos;
  const ort = new Set(alt.ortstermine || []), hinweise = [...alt.hinweise], quellen = [...alt.quellen];
  for (const f of frueher || []){
    const gesehen = new Set();
    for (const t of f.titel) for (const z of t.zeilen){
      if (!z.key) throw `in den Angaben einer früheren Rechnung hat „${z.text || z.nr || '?'}“ keinen festen Namen`;
      // Codex #20: jede frühere Rechnung so streng prüfen wie Grundlage und neueste Angaben, bevor ihr Wert in den Höchstwert eingeht
      if (gesehen.has(z.key)) throw `in den Angaben einer früheren Rechnung steht „${z.text || z.key}“ doppelt`;
      gesehen.add(z.key);
      const da = finde(z.key), w = wert(z.key, z);
      if (da && da.einheit !== z.einheit) throw `die Einheit von „${z.text}“ ist in einer früheren Rechnung anders (${z.einheit || '–'} statt ${da.einheit || '–'})`;
      if (w == null && z.key !== 'hotel' && z.key !== 'neben') throw `„${z.text}“ hat in einer früheren Rechnung keine Menge`;
      if (!da){ let ziel = titel.find(x => x.nr === t.nr); if (!ziel){ ziel = { ...t, zeilen: [] }; titel.push(ziel); } ziel.zeilen.push({ ...z }); hoeher.push({ key: z.key, text: z.text, alt: 0, max: w }); continue; }
      const wd = wert(z.key, da);
      if (w != null && (wd == null || Math.round(w * 100) > Math.round(wd * 100))){
        const e = hoeher.find(x => x.key === z.key);
        if (e) e.max = w; else hoeher.push({ key: z.key, text: z.text, alt: wd, max: w });
        Object.assign(da, { menge: z.menge, preis: z.preis, gesamt: z.gesamt, zusatz: z.zusatz });
      }
    }
    if (f.seiten != null && seiten != null) seiten = Math.max(seiten, f.seiten); else if (f.seiten == null) seiten = null;
    if (f.fotos != null && fotos != null) fotos = Math.max(fotos, f.fotos); else if (f.fotos == null) fotos = null;
    if (Array.isArray(f.ortstermine)) f.ortstermine.forEach(d => ort.add(d));
    hinweise.push(...f.hinweise); quellen.push(...f.quellen);
  }
  return { stand: { ...alt, titel, seiten, fotos, ortstermine: alt.ortstermine ? [...ort].sort() : null, hinweise, quellen }, hoeher };
}

/**
 * Unterschied zweier Angaben (rein, ohne Dateien). alt = Angaben der letzten Rechnung, neu = neueste Angaben (beide aus standPruefen).
 * optionen.fester: Ergebnis von festerAnteil() (V7) – fehlt es, kein Zuschlag. optionen.frueher: Angaben weiterer früherer Rechnungen (Review M4).
 * → { ok, grund, titel: [{nr, text, textNeu, zeilen: [Zeile]}], mehr: [Zeile], weniger: [Zeile], nichts, neueTermine, storniert, berichteNeu, hinweise: [{art, text}] }
 *   Zeile: {key, nr, text, einheit, art: 'mehr'|'weniger'|'gleich', menge (Unterschied, > 0 bei „mehr“), jetzt, abgerechnet, neu, weg,
 *           pauschal, betrag, betragOhne, fester, gesamt (Vorschau), erklaerung}
 */
function standDifferenz(alt, neu, optionen){
  const nein = grund => ({ ok: false, grund, titel: [], mehr: [], weniger: [], nichts: false, neueTermine: null, storniert: [], berichteNeu: [], hinweise: [] });
  if (!alt || !neu || !Array.isArray(alt.titel) || !Array.isArray(neu.titel)) return nein('Angaben fehlen');
  const letzte = alt;
  let hoeher = [];
  if (optionen && Array.isArray(optionen.frueher) && optionen.frueher.length){
    try{ const h = hoechststand(alt, optionen.frueher); alt = h.stand; hoeher = h.hoeher; }catch(e){ if (typeof e === 'string') return nein(e); throw e; }
  }
  const index = (stand, wer) => {
    const m = new Map();
    for (const t of stand.titel) for (const z of t.zeilen){
      if (!z.key) return `in den Angaben ${wer} hat „${z.text || z.nr || '?'}“ keinen festen Namen (ältere BelegKit-Fassung)`;
      if (m.has(z.key)) return `in den Angaben ${wer} steht „${z.text || z.key}“ doppelt`;
      m.set(z.key, { z, titel: t });
    }
    return m;
  };
  const A = index(alt, 'der Rechnung'), N = index(neu, 'von jetzt');
  if (typeof A === 'string') return nein(A);
  if (typeof N === 'string') return nein(N);
  // Review S4: weggefallene und neue Position mit gleicher Nummer oder gleichem Text – vermutlich in BelegKit neu zugeordnet
  for (const [ka, a] of A) if (!N.has(ka)) for (const [kn, n] of N) if (!A.has(kn) && ((a.z.nr && a.z.nr === n.z.nr) || (a.z.text && a.z.text === n.z.text)))
    return nein(`„${n.z.text}“ ist in BelegKit offenbar einer anderen Position zugeordnet worden (${a.z.nr || 'ohne Nummer'})`);
  const fester = optionen && optionen.fester, hinweise = [];
  const zeileVon = (key, a, n) => {
    const z = (n || a).z, pauschal = key === 'hotel' || key === 'neben';
    const r = { key, nr: z.nr, text: z.text, einheit: z.einheit, zusatz: n ? n.z.zusatz : '', art: 'gleich', menge: 0, jetzt: n ? n.z.menge : 0, abgerechnet: a ? a.z.menge : 0,
      neu: !a, weg: !n, pauschal, betrag: null, betragOhne: null, fester: 0, gesamt: null, preis: n ? n.z.preis : null, erklaerung: '' };
    if (a && n && a.z.einheit !== n.z.einheit) return `die Einheit von „${z.text}“ hat sich geändert (${a.z.einheit || '–'} → ${n.z.einheit || '–'})`;
    if (!pauschal){
      if ((n && n.z.menge == null) || (a && a.z.menge == null)) return `„${z.text}“ hat keine Menge`;
      const d = hundertstel(r.jetzt) - hundertstel(r.abgerechnet);
      r.menge = Math.abs(d) / 100; r.art = d > 0 ? 'mehr' : d < 0 ? 'weniger' : 'gleich';
      if (r.art === 'mehr' && r.preis != null) r.gesamt = cent(r.menge * r.preis) / 100;
      return r;
    }
    // Übernachtungen und 3.002: immer „1 psch“ – das Neue steckt im Betrag (V6)
    const b = x => x ? (x.z.gesamt != null ? x.z.gesamt : x.z.preis) : 0;
    const bA = a ? b(a) : 0, bN = n ? b(n) : 0, betragDa = (!a || bA != null) && (!n || bN != null);
    const dB = betragDa ? cent(bN) - cent(bA) : null;
    const teile = [];
    let dMenge = null;   // Übernachtungen bzw. Seiten/Fotos: Vorzeichen, wenn kein Betrag da ist
    if (key === 'hotel'){
      const nA = a ? uebernachtungen(a.z.zusatz) : 0, nN = n ? uebernachtungen(n.z.zusatz) : 0;
      if (nA != null && nN != null && nN !== nA){ dMenge = nN - nA; teile.push(`${mitZahl(nN - nA, 'Übernachtung', 'Übernachtungen')} ${nN > nA ? 'mehr' : 'weniger'}`); }
      else if (nA != null && nN != null) dMenge = 0;
    } else {
      const sA = a ? alt.seiten : 0, sN = n ? neu.seiten : 0, fA = a ? alt.fotos : 0, fN = n ? neu.fotos : 0;
      const seitenDa = sA != null && sN != null, fotosDa = fA != null && fN != null;
      if (seitenDa && sN !== sA) teile.push(`${mitZahl(sN - sA, 'Seite', 'Seiten')} ${sN > sA ? 'mehr' : 'weniger'}`);
      if (fotosDa && fN !== fA) teile.push(`${mitZahl(fN - fA, 'Foto', 'Fotos')} ${fN > fA ? 'mehr' : 'weniger'}`);
      if (seitenDa && fotosDa) dMenge = (sN - sA < 0 || fN - fA < 0) ? -1 : (sN - sA > 0 || fN - fA > 0) ? 1 : 0;
      const berNeu = berichteAus(neu).filter(x => !berichteAus(alt).includes(x)).map(berichtName);
      if (berNeu.length) teile.push('neu: ' + berNeu.join(', '));
    }
    if (dB != null){
      r.art = dB > 0 ? 'mehr' : dB < 0 ? 'weniger' : 'gleich';
      // Review K5: mehr Übernachtungen/Seiten/Fotos, aber kein höherer Betrag – nichts zu kopieren, aber sagen
      if (dB === 0 && dMenge) hinweise.push({ art: 'gelb', text: `${z.text}: ${teile.filter(x => !/^neu:/.test(x)).join(', ') || 'geändert'}, aber der Betrag ist gleich geblieben – nicht kopiert. Bitte in BelegKit prüfen (Beleg oder Satz fehlt?).` });
      // Review S3: Betrag anders, Seiten und Fotos gleich – die Sätze in BelegKit wurden geändert, der Unterschied wäre eine Neubewertung
      if (dB !== 0 && dMenge === 0) hinweise.push({ art: 'gelb', text: `${z.text}: Betrag ${dB > 0 ? 'höher' : 'niedriger'} als in der Rechnung (${euro(bA)} → ${euro(bN)}), obwohl ${key === 'hotel' ? 'die Übernachtungen' : 'Seiten und Fotos'} gleich sind – wurde in BelegKit ein Satz geändert? Bitte mit dem Sachverständigen klären.` });
    }
    else if (dMenge != null) r.art = dMenge > 0 ? 'mehr' : dMenge < 0 ? 'weniger' : 'gleich';
    else r.art = !a && n ? 'mehr' : a && !n ? 'weniger' : 'unklar';
    if (r.art === 'unklar') return `bei „${z.text}“ lässt sich nicht sicher sagen, was neu ist (kein Betrag, keine Anzahl in den Angaben)`;
    if (key === 'neben' && a && n && dB != null && dMenge !== 0 && fester && fester.seite != null && fester.foto != null && fester.betrag != null && alt.seiten != null && alt.fotos != null && neu.seiten != null && neu.fotos != null){
      const soll = (sx, fx) => cent(sx * fester.seite) + cent(fx * fester.foto) + cent(fester.betrag);
      if (soll(neu.seiten, neu.fotos) === cent(bN) && soll(alt.seiten, alt.fotos) !== cent(bA))
        hinweise.push({ art: 'gelb', text: `${z.text}: Die Sätze für Seiten/Fotos in BelegKit haben sich seit der Rechnung geändert – im Betrag steckt auch eine Neubewertung schon abgerechneter Seiten und Fotos. Bitte mit dem Sachverständigen klären.` });
    }
    r.menge = 1; r.betragOhne = dB != null ? Math.abs(dB) / 100 : null; r.betrag = r.betragOhne;
    r.erklaerung = teile.join(', ');
    if (dB == null && n && r.art === 'mehr') hinweise.push({ art: 'grau', text: `${z.text}: in den Angaben steht kein Betrag – bitte den Betrag in MOS'aik von Hand ermitteln.` });
    return r;
  };
  const zeilen = new Map();
  for (const t of neu.titel) for (const z of t.zeilen){ const r = zeileVon(z.key, A.get(z.key), N.get(z.key)); if (typeof r === 'string') return nein(r); zeilen.set(z.key, { r, titelNr: t.nr }); }
  for (const t of alt.titel) for (const z of t.zeilen) if (!N.has(z.key)){ const r = zeileVon(z.key, A.get(z.key), null); if (typeof r === 'string') return nein(r); zeilen.set(z.key, { r, titelNr: t.nr }); }
  const alle = [...zeilen.values()].map(x => x.r), mehr = alle.filter(r => r.art === 'mehr'), weniger = alle.filter(r => r.art === 'weniger');
  // V7: 3.002 bekommt den festen Anteil noch einmal – nur wenn die neuen Angaben 3.002 haben und es überhaupt etwas Neues gibt.
  // Basti, 29.11.2026, 21:12: und nur, wenn mit der Teilrechnung eine neue Mitteilung (neuer abgerechneter Bericht) kommt – ein reiner
  // Nachtrag (z. B. 0,7 Std.) verschickt keinen Bericht.
  const nb = zeilen.get('neben'), berNeu = berichteAus(neu).filter(x => !berichteAus(alt).includes(x));
  // Review M3: hatte die Grundlage noch kein 3.002, steckt der feste Anteil schon im neuen Betrag – nicht noch einmal
  const etwasNeu = nb && N.has('neben') && A.has('neben') && nb.r.art !== 'weniger' && (mehr.length > (nb.r.art === 'mehr' ? 1 : 0) || nb.r.art === 'mehr');
  if (etwasNeu && !berNeu.length && fester && fester.betrag > 0) hinweise.push({ art: 'grau', text: `Ohne neue Mitteilung kein fester Anteil (Versand/Porto) bei ${nb.r.nr || '3.002'} – mit dieser Rechnung wird kein neuer Bericht verschickt.` });
  if (etwasNeu && berNeu.length){
    if (fester && fester.fehler) hinweise.push({ art: 'gelb', text: `Ob bei ${nb.r.nr || '3.002'} der feste Anteil (Versand/Porto) noch einmal dazukommt, ließ sich nicht lesen (BelegKit-Einstellungen: ${fester.fehler}) – BüroKit rechnet ihn nicht ein, bitte in BelegKit nachsehen.` });
    else if (fester && fester.betrag > 0){
      const r = nb.r;
      if (r.art === 'gleich'){ r.art = 'mehr'; r.menge = 1; r.betragOhne = r.betragOhne == null ? null : 0; mehr.push(r); }
      r.fester = fester.betrag;
      r.betrag = r.betragOhne == null ? null : (cent(r.betragOhne) + cent(fester.betrag)) / 100;
    }
  }
  for (const r of alle) if (r.pauschal && r.art === 'mehr') r.gesamt = r.betrag;
  // Hinweise: Positionsnummer oder Vorschaupreis geändert (ohne Wirkung), Proben seit der Rechnung storniert (V11)
  for (const [key, n] of N){ const a = A.get(key); if (!a) continue;
    if (a.z.nr !== n.z.nr) hinweise.push({ art: 'grau', text: `Positionsnummer von „${n.z.text}“ seit der Rechnung geändert (${a.z.nr ? '„' + a.z.nr + '“' : 'ohne'} → ${n.z.nr ? '„' + n.z.nr + '“' : 'ohne'}) – ohne Wirkung, zugeordnet wird über die Position selbst.` });
    if (key !== 'hotel' && key !== 'neben' && a.z.preis != null && n.z.preis != null && cent(a.z.preis) !== cent(n.z.preis)) hinweise.push({ art: 'grau', text: `Vorschaupreis von „${n.z.text}“ seit der Rechnung geändert (${euro(a.z.preis)} → ${euro(n.z.preis)}) – die Vorschau rechnet mit dem neuen Preis.` });
  }
  const storniert = stornoAusHinweisen(neu).filter(x => !stornoAusHinweisen(alt).includes(x));
  // V8: neue Ortstermine (für den Text von Titel 1 in der Kopie)
  const neueTermine = Array.isArray(alt.ortstermine) && Array.isArray(neu.ortstermine) ? neu.ortstermine.filter(d => !alt.ortstermine.includes(d)) : null;
  const titel = neu.titel.map(t => ({ nr: t.nr, text: t.text, textNeu: t.text, zeilen: t.zeilen.map(z => zeilen.get(z.key).r) }));
  for (const t of alt.titel) for (const z of t.zeilen) if (!N.has(z.key)){
    let ziel = titel.find(x => x.nr === t.nr); if (!ziel){ ziel = { nr: t.nr, text: t.text, textNeu: t.text, zeilen: [] }; titel.push(ziel); }
    ziel.zeilen.push(zeilen.get(z.key).r);
  }
  const t1 = titel.find(t => str(t.nr) === '1');
  if (t1 && t1.zeilen.some(r => r.art === 'mehr')){
    const alleT = Array.isArray(neu.ortstermine) ? terminText(neu.ortstermine) : '';
    if (neueTermine && neueTermine.length && alleT && t1.text.includes(' ' + alleT)) t1.textNeu = t1.text.replace(' ' + alleT, ' ' + terminText(neueTermine));
    else if (neueTermine && !neueTermine.length) hinweise.push({ art: 'gelb', text: `${t1.zeilen.some(r => r.art === 'mehr' && (r.key === 'sv1' || r.key === 'pn1')) ? 'Stunden' : 'Fahrt, Spesen oder Übernachtung'} ohne neuen Ortstermin – Nachtrag? Titel 1 nennt darum die Ortstermine wie in den Angaben; bitte in MOS'aik prüfen.` });
    else if (!neueTermine) hinweise.push({ art: 'grau', text: 'Welche Ortstermine neu sind, steht in diesen Angaben nicht – Titel 1 wie in den Angaben.' });
    else hinweise.push({ art: 'gelb', text: `Neuer Ortstermin ${terminText(neueTermine)} – Titel 1 nennt alle Ortstermine wie in den Angaben; bitte in MOS'aik auf den neuen kürzen.` });
  }
  for (const h of hoeher){ const r = zeilen.get(h.key);
    hinweise.push({ art: 'gelb', text: `„${h.text}“: in einer früheren Rechnung schon ${h.key === 'hotel' || h.key === 'neben' ? euro(h.max) : fmt(h.max)} (in der letzten ${h.key === 'hotel' || h.key === 'neben' ? euro(h.alt) : fmt(h.alt)}; das Weniger wurde nie kopiert) – BüroKit zieht ${h.key === 'hotel' || h.key === 'neben' ? euro(h.max) : fmt(h.max)} ab${r && r.art === 'mehr' ? '' : ' und kopiert darum nichts dazu'}. Gab es dafür eine Gutschrift, bitte „Alles“ prüfen.` }); }
  // Review S6: Angaben der Rechnung aus BelegKit vor 1.17.0 zählten stornierte Proben noch mit
  if (standRechnetStornoMit(letzte.programm)) hinweise.push({ art: 'gelb', text: `Die Angaben der Rechnung stammen aus ${letzte.programm || 'einer älteren BelegKit-Fassung'}, die stornierte Proben noch mitzählte – „weniger“ bei Proben kann daher kommen, und welche Proben seit der Rechnung storniert wurden, ist nicht sicher.` });
  return { ok: true, grund: '', titel: titel.sort((x, y) => Number(x.nr) - Number(y.nr)), mehr, weniger, nichts: !mehr.length, neueTermine, storniert,
    berichteNeu: berichteAus(neu).filter(x => !berichteAus(alt).includes(x)).map(berichtName), hinweise };
}

const zelle = s => String(s == null ? '' : s).replace(/\r?\n/g, ' – ').replace(/[\t\r\n]+/g, ' ').trim();
/** Kopie „nur das Neue“ (wie tsv): nur Positionen mit „mehr“, Titel ohne solche Zeilen entfallen, Titel 1 mit den neuen Ortsterminen.
    Nie eine negative Menge, nie eine leere Kopie: ohne „mehr“ → null. */
function tsvDifferenz(diff){
  if (!diff || !diff.ok) return null;
  const z = ['Position\tText\tMenge\tEinheit'];
  for (const ti of diff.titel){
    const zeilen = ti.zeilen.filter(x => x.art === 'mehr' && x.menge > 0);
    if (!zeilen.length) continue;
    z.push([`Titel ${zelle(ti.nr)}`, zelle(ti.textNeu), '', ''].join('\t'));
    for (const x of zeilen) z.push([x.nr, x.text, fmt(x.menge), x.einheit].map(zelle).join('\t'));
  }
  return z.length > 1 ? z.join('\r\n') + '\r\n' : null;
}

const api = { ORDNER, neuesterStand, standVergleichen, standBewerten, standPruefen, quelleName, jePerson, zahlText, tsv, fmt, euro,
  seitenJetzt, wordKennzeilen, stornierteProben, standRechnetStornoMit, ergebnisInfo, stornoText, rechnungskopf,
  standLesen, standSchluessel, standVergleich, festerAnteil, standDifferenz, tsvDifferenz, terminText, stornoAusHinweisen };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BueroAbrechnung = api;
})(typeof window !== 'undefined' ? window : globalThis);
