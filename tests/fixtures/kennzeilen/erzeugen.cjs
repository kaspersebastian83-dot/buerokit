// Erzeugt die Word-Dateien dieses Ordners mit dem echten BerichtKit daneben (../berichtkit), erfundene Beispieldaten aus BerichtKits Tests.
// node tests/fixtures/kennzeilen/erzeugen.cjs   (BerichtKit 1.29.3, a61cfe3)
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const BK = path.join(__dirname, '../../../../berichtkit');
const T = require(path.join(BK, 'bericht-text.js')), W = require(path.join(BK, 'bericht-docx.js')), B = require(path.join(BK, 'tests/daten/beispiel.cjs'));
const ASBEST = require(path.join(BK, 'tests/daten/faelle.cjs')).faelle, BRAND = require(path.join(BK, 'tests/daten/brand.cjs')).faelle;
const DOCX = fs.readFileSync(path.join(BK, 'vendor/docx.iife.js'), 'utf8');
const bilder = { logoSvg: fs.readFileSync(path.join(BK, 'assets/logo-schiffers.svg')), logoPng: fs.readFileSync(path.join(BK, 'assets/logo-schiffers.png')), sig: {}, fotos: {} };
const bericht = (f, extra) => T.bericht({ cfg: B.cfg, mitarbeiter: B.mitarbeiter, ...f, pj: { ...f.pj, ...extra } });
const DATEIEN = {
  'ohne.docx': () => bericht(BRAND.BR1_voll_Versicherung, {}),                                     // keine Kennzeile
  'entwurf.docx': () => T.alsEntwurf(bericht(BRAND.BR1_voll_Versicherung, {})),                     // ENTWURF – nicht versenden
  'entwurf-vorlaeufig.docx': () => T.alsEntwurf(bericht(ASBEST.D_ENTWURF_vorlaeufig, {})),           // ENTWURF + Vorläufig
  'vorlaeufig.docx': () => bericht(ASBEST.D_ENTWURF_vorlaeufig, {}),                                 // nur Vorläufig
  'uebung.docx': () => bericht(BRAND.BR1_voll_Versicherung, { uebung: true }),                       // ÜBUNG – kein echtes Gutachten
};
(async () => {
  for (const [name, f] of Object.entries(DATEIEN)){
    const D = vm.runInThisContext('(function(){' + DOCX + '\n;return docx;})()');
    const m = f(); console.log(name, (m.kennzeilen || []).map(k => k.art).join(' + ') || '–');
    fs.writeFileSync(path.join(__dirname, name), await D.Packer.toBuffer(W.erstellen(D, m, bilder)));
  }
})();
