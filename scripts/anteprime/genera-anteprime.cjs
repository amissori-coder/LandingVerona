#!/usr/bin/env node
// Genera l'immagine di anteprima social di ogni pagina del sito,
// con il titolo e la descrizione della pagina stessa, e la collega nei meta
// og:image / twitter:image. Così, quando si condivide il link su LinkedIn,
// Facebook, WhatsApp o X, la scheda mostra di che cosa parla la pagina
// invece della copertina generica Revilaw uguale per tutte.
//
// Uso:  node scripts/anteprime/genera-anteprime.cjs           (tutte le pagine)
//       node scripts/anteprime/genera-anteprime.cjs fcd_2026  (solo alcune)
//       node scripts/anteprime/genera-anteprime.cjs --forza   (rigenera tutto)
//
// Richiede Playwright (npm i -D playwright, oppure installato globalmente) e,
// per una compressione migliore, sharp (facoltativo).
//
// Risoluzione: il modello è disegnato a 1200x630 (il formato dei social) ma
// fotografato a densità doppia, 2400x1260. Sui telefoni e sugli schermi ad
// alta densità i social mostrano l'anteprima a 2-3 pixel per punto: a
// 1200x630 testo e logo arrivano ingranditi e sfocati. Il JPEG è fatto con
// sharp (mozjpeg, colori pieni 4:4:4) e resta sotto i 290 KB, perché WhatsApp
// non mostra le immagini troppo pesanti.
//
// Quali pagine: ogni index.html che ha già i meta Open Graph. Le pagine con
// un'immagine scelta a mano (per esempio le interviste di Verona) restano
// come sono: il generatore sostituisce solo la copertina generica.
//
// Le immagini finiscono in assets/og/<pagina>.jpg. Il file manifest.json
// accanto ricorda con quale titolo e descrizione è stata fatta ciascuna:
// se non cambiano, l'immagine non viene rifatta. Nell'indirizzo dell'immagine
// c'è "?v=<impronta>", che cambia quando cambia il testo: i social tengono in
// cache le immagini per indirizzo, così alla prossima lettura della pagina
// scaricano quella nuova. La pagina stessa resta in cache qualche giorno: per
// vederla subito si usa LinkedIn Post Inspector o il Debugger di Facebook.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const radice = path.resolve(__dirname, '..', '..');
const SITO = 'https://nextgenerationbusiness.it';
const CARTELLA = path.join(radice, 'assets', 'og');
const MANIFEST = path.join(CARTELLA, 'manifest.json');
const VERSIONE_GRAFICA = 3; // da aumentare quando si cambia il modello qui sotto
const LARGHEZZA = 1200, ALTEZZA = 630; // misure del modello, in punti
const DENSITA = 2;                      // pixel per punto: l'immagine è 2400x1260
const PESO_MASSIMO = 290 * 1024;        // byte: oltre, WhatsApp può non mostrarla

// Le copertine che il generatore può sostituire. Tutto il resto è una scelta
// fatta a mano e non si tocca.
const GENERICHE = [
    /\/assets\/og-revilaw-1200x630\.jpg/,
    /\/assets\/og-ngb-1200x630\.jpg/,
    /tuosito\.it/,
    /\/assets\/og\/[^"?]+\.jpg/, // le nostre, da aggiornare
];

// Cartelle che non sono pagine da condividere.
const ESCLUSE = new Set([
    'node_modules', 'assets', 'scripts', 'tools', 'area-riservata', 'diretta',
    'badge-napoli', 'email-service', 'news-demo', 'stima-ore-test',
]);

// Etichetta sopra il titolo per le pagine che non sono approfondimenti.
// Il resto prende "Approfondimento" (og:type article) o il nome del progetto.
const ETICHETTE = {
    '': 'Eventi B2B · Legalità, innovazione, crescita',
    'milano_febbraio_2027': 'Evento · Milano',
    'milano_febbraio_2027/aderenti': 'Riservato agli aderenti Revilaw',
    'milano_febbraio_2027/sponsor_relatori': 'Riservato a sponsor e relatori',
    'napoli_ottobre_2026': 'Evento · Napoli',
    'roma_aprile_2026': 'Evento · Roma',
    'verona_marzo_2026': 'Evento · Verona',
    'webinar_dicembre_2026': 'Su invito · Webinar online',
    'chi_siamo': 'Chi siamo',
    'contatti': 'Domande e contatti',
    'bandi': 'Bandi e agevolazioni',
    'approfondimenti': 'Approfondimenti per argomento',
};

// Le pagine di un evento con il patrocinio di un ente pubblico: l'anteprima
// lo porta, e deve leggersi anche dove l'immagine si vede piccola. WhatsApp la
// mostra larga circa 300 punti, cioè a un quarto del modello: per questo il
// marchio è largo 400 punti (le due righe "Regione / Lombardia" arrivano a
// circa 9 punti sul telefono) e la dizione quasi altrettanto.
// Regole del marchio (assets/README.md): il file della Regione solo scalato in
// proporzione, su fondo bianco, preceduto da «Con il Patrocinio di», con
// l'area di rispetto libera (1/4 dell'altezza) e lontano dal logo Revilaw.
// Solo la pagina dell'evento patrocinato: non gli aderenti (la cena è
// un'altra cosa) né il webinar.
const PATROCINI = {
    'milano_febbraio_2027/index.html': {
        ente: 'Regione Lombardia',
        dizione: 'assets/dizione-con-il-patrocinio-di.svg',
        marchio: 'assets/logo-regione-lombardia.png',
    },
};

// ---------------------------------------------------------------- pagine

function trovaPagine(filtro) {
    const pagine = [];
    const visita = (dir, rel) => {
        for (const voce of fs.readdirSync(dir, { withFileTypes: true })) {
            if (voce.name.startsWith('.')) continue;
            const relVoce = rel ? `${rel}/${voce.name}` : voce.name;
            if (voce.isDirectory()) {
                if (!rel && ESCLUSE.has(voce.name)) continue;
                visita(path.join(dir, voce.name), relVoce);
            } else if (voce.name === 'index.html' || (rel === 'zls_zes' && /^z[le]s\.html$/.test(voce.name))) {
                pagine.push(relVoce);
            }
        }
    };
    visita(radice, '');
    return pagine
        .filter((p) => !filtro.length || filtro.some((f) => p.startsWith(f)))
        .sort();
}

function meta(html, attr, nome) {
    const re = new RegExp(`<meta\\s+${attr}="${nome}"\\s+content="([^"]*)"`, 'i');
    const m = html.match(re);
    return m ? m[1] : null;
}

function decodifica(s) {
    return s
        .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
        .replace(/&amp;/g, '&');
}

function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// "Titolo | Revilaw S.p.A." -> "Titolo": il marchio c'è già nell'immagine.
function pulisciTitolo(t) {
    return t.replace(/\s*[|–—-]\s*(Revilaw( S\.p\.A\.)?|Next Generation Business)\s*$/i, '')
        .replace(/\s+\|\s+/g, ' · ') // "2026 | Convegno Napoli" -> "2026 · Convegno Napoli"
        .trim();
}

// Un nome di file per la pagina: "zls_zes/zes.html" -> "zls_zes-zes".
function nomeImmagine(rel) {
    const base = rel.replace(/(^|\/)index\.html$/, '').replace(/\.html$/, '').replace(/\//g, '-');
    return base || 'home';
}

function leggiPagina(rel) {
    const html = fs.readFileSync(path.join(radice, rel), 'utf8');
    const immagine = meta(html, 'property', 'og:image');
    if (!immagine) return null; // pagina senza Open Graph: non è fatta per essere condivisa
    if (!GENERICHE.some((re) => re.test(immagine))) return { rel, saltata: 'immagine scelta a mano' };

    const titolo = meta(html, 'property', 'og:title') || (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || '';
    const descrizione = meta(html, 'property', 'og:description') || meta(html, 'name', 'description') || '';
    const tipo = meta(html, 'property', 'og:type') || 'website';
    const cartella = rel.split('/')[0] === 'index.html' ? '' : rel.split('/')[0];
    // prima la sottocartella (per esempio "milano_febbraio_2027/aderenti"), poi la cartella
    const sottocartella = path.dirname(rel).split(path.sep).join('/');
    const etichetta = ETICHETTE[sottocartella] || ETICHETTE[cartella] || (tipo === 'article' ? 'Approfondimento' : 'Next Generation Business');

    return {
        rel,
        html,
        nome: nomeImmagine(rel),
        titolo: pulisciTitolo(decodifica(titolo)),
        descrizione: decodifica(descrizione),
        etichetta,
        patrocinio: PATROCINI[rel] || null,
    };
}

// ---------------------------------------------------------------- grafica

function logoDataUri() {
    const png = fs.readFileSync(path.join(radice, 'assets', 'logo-revilaw-bianco.png'));
    return `data:image/png;base64,${png.toString('base64')}`;
}

function fileDataUri(rel, tipo) {
    return `data:${tipo};base64,${fs.readFileSync(path.join(radice, rel)).toString('base64')}`;
}

// Il riquadro bianco del patrocinio, a destra: dizione, area di rispetto,
// marchio. Il marchio è alto 400 x 232/801 = 116 punti, l'area di rispetto è
// 1/4 di quell'altezza (29 punti) e resta libera su ogni lato.
const PATROCINIO_LARGO = 400;
function riquadroPatrocinio(pat) {
    if (!pat) return '';
    const rispetto = Math.round(PATROCINIO_LARGO * 232 / 801 / 4);
    return `<div class="patrocinio">
    <img class="dizione" src="${fileDataUri(pat.dizione, 'image/svg+xml')}" alt="Con il Patrocinio di" style="margin-bottom:${rispetto}px">
    <img class="marchio" src="${fileDataUri(pat.marchio, 'image/png')}" alt="${escapeHtml(pat.ente)}">
  </div>`;
}

function modello(p, logo) {
    // Solo titolo, grande: LinkedIn e Facebook mostrano gia' titolo e
    // descrizione sotto l'immagine, e in anteprima piccola un testo lungo
    // diventa illeggibile. Titoli lunghi: si scala il carattere invece di
    // tagliare il testo.
    const n = p.titolo.length;
    const pat = p.patrocinio;
    // con il patrocinio il titolo ha poco più di metà larghezza: carattere più piccolo
    const corpo = pat
        ? (n <= 30 ? 72 : n <= 45 ? 64 : n <= 65 ? 58 : n <= 85 ? 52 : 46)
        : (n <= 30 ? 92 : n <= 45 ? 84 : n <= 65 ? 76 : n <= 85 ? 68 : n <= 115 ? 58 : 50);
    // il riquadro bianco: 40 punti dai bordi, largo il marchio più l'area di rispetto abbondante
    const riquadro = pat ? PATROCINIO_LARGO + 2 * 36 : 0;
    const destra = pat ? 40 + riquadro + 56 : 80;
    return `<!doctype html><html lang="it"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;800&display=block" rel="stylesheet">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; }
  body {
    font-family: Inter, 'Segoe UI', Arial, sans-serif; color: #fff; overflow: hidden; position: relative;
    background:
      radial-gradient(circle at 88% 12%, rgba(91,137,184,.30) 0, rgba(91,137,184,0) 45%),
      linear-gradient(135deg, #0A2844 0%, #123A60 55%, #1E4E7A 100%);
  }
  .anelli { position: absolute; right: -220px; bottom: -260px; width: 620px; height: 620px; border-radius: 50%;
    border: 2px solid rgba(255,255,255,.07); box-shadow: 0 0 0 80px rgba(255,255,255,.022), 0 0 0 160px rgba(255,255,255,.014); }
  .contenuto { position: absolute; left: 80px; right: ${destra}px; top: 64px; bottom: 56px; display: flex; flex-direction: column; }
  .patrocinio { position: absolute; top: 40px; right: 40px; bottom: 40px; width: ${riquadro}px; background: #fff; border-radius: 18px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .patrocinio .dizione { display: block; width: ${Math.round(PATROCINIO_LARGO * 0.94)}px; height: auto; }
  .patrocinio .marchio { display: block; width: ${PATROCINIO_LARGO}px; height: auto; }
  .etichetta { display: inline-flex; align-self: flex-start; align-items: center; gap: 14px;
    font-size: 22px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; color: #BFD3E8; }
  .etichetta::before { content: ''; width: 40px; height: 4px; background: #6E9CCB; border-radius: 2px; }
  .centro { flex: 1; display: flex; align-items: center; }
  h1 { font-size: ${corpo}px; line-height: 1.08; font-weight: 800; letter-spacing: -.025em; max-width: ${1200 - 80 - destra}px;
    display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; text-wrap: balance; }
  .piede { display: flex; align-items: center; justify-content: space-between; }
  .piede img { height: 62px; }
  .sito { font-size: 24px; font-weight: 600; color: #BFD3E8; letter-spacing: .01em; }
</style></head><body>
  <div class="anelli"></div>
  <div class="contenuto">
    <div class="etichetta">${escapeHtml(p.etichetta)}</div>
    <div class="centro"><h1>${escapeHtml(p.titolo)}</h1></div>
    <div class="piede"><img src="${logo}" alt=""><span class="sito">nextgenerationbusiness.it</span></div>
  </div>
  ${riquadroPatrocinio(pat)}
</body></html>`;
}

// ---------------------------------------------------------------- meta tag

function aggiornaMeta(html, url, alt) {
    let out = html;
    const sostituisci = (attr, nome, valore) => {
        const re = new RegExp(`(<meta\\s+${attr}="${nome}"\\s+content=")[^"]*(")`, 'i');
        if (re.test(out)) { out = out.replace(re, `$1${valore}$2`); return true; }
        return false;
    };
    // Aggiunge un meta subito dopo un altro, con lo stesso rientro e la stessa
    // chiusura (alcune pagine usano " />", altre ">").
    const aggiungiDopo = (attrRif, nomeRif, attr, nome, valore) => {
        const re = new RegExp(`([ \\t]*)(<meta\\s+${attrRif}="${nomeRif}"\\s+content="[^"]*"\\s*(/?)>)`, 'i');
        out = out.replace(re, (_, rientro, tag, barra) =>
            `${rientro}${tag}\n${rientro}<meta ${attr}="${nome}" content="${valore}"${barra ? ' />' : '>'}`);
    };

    sostituisci('property', 'og:image', url);
    sostituisci('property', 'og:image:secure_url', url);
    if (!sostituisci('name', 'twitter:image', url)) aggiungiDopo('name', 'twitter:description', 'name', 'twitter:image', url);
    if (!sostituisci('property', 'og:image:type', 'image/jpeg')) aggiungiDopo('property', 'og:image', 'property', 'og:image:type', 'image/jpeg');
    const w = String(LARGHEZZA * DENSITA), h = String(ALTEZZA * DENSITA);
    if (!sostituisci('property', 'og:image:width', w)) {
        aggiungiDopo('property', 'og:image:type', 'property', 'og:image:height', h);
        aggiungiDopo('property', 'og:image:type', 'property', 'og:image:width', w);
    } else {
        sostituisci('property', 'og:image:height', h);
    }
    if (!sostituisci('property', 'og:image:alt', alt)) aggiungiDopo('property', 'og:image:height', 'property', 'og:image:alt', alt);
    if (!sostituisci('name', 'twitter:image:alt', alt)) aggiungiDopo('name', 'twitter:image', 'name', 'twitter:image:alt', alt);
    if (!/name="twitter:card"/.test(out)) aggiungiDopo('name', 'twitter:image', 'name', 'twitter:card', 'summary_large_image');
    return out;
}

// ---------------------------------------------------------------- main

// sharp è facoltativo: senza, il JPEG lo fa Chromium (un po' meno nitido).
function caricaSharp() {
    try { return require('sharp'); } catch (_) { /* proviamo globale */ }
    try {
        const globale = require('child_process').execSync('npm root -g', { encoding: 'utf8' }).trim();
        return require(path.join(globale, 'sharp'));
    } catch (_) {
        console.warn('sharp non trovato: JPEG di Chromium (npm i -D sharp per immagini più nitide).');
        return null;
    }
}

// Il JPEG più nitido che resta sotto PESO_MASSIMO.
async function salvaJpeg(pagina, sharp, file) {
    const qualita = [90, 86, 82, 78, 74, 70];
    if (sharp) {
        const png = await pagina.screenshot({ type: 'png' });
        let jpeg = null;
        for (const q of qualita) {
            jpeg = await sharp(png).jpeg({ quality: q, chromaSubsampling: '4:4:4', mozjpeg: true, progressive: true }).toBuffer();
            if (jpeg.length <= PESO_MASSIMO) break;
        }
        fs.writeFileSync(file, jpeg);
        return jpeg.length;
    }
    let jpeg = null;
    for (const q of qualita) {
        jpeg = await pagina.screenshot({ type: 'jpeg', quality: q });
        if (jpeg.length <= PESO_MASSIMO) break;
    }
    fs.writeFileSync(file, jpeg);
    return jpeg.length;
}

function caricaPlaywright() {
    try { return require('playwright'); } catch (_) { /* proviamo globale */ }
    try {
        const globale = require('child_process').execSync('npm root -g', { encoding: 'utf8' }).trim();
        return require(path.join(globale, 'playwright'));
    } catch (_) {
        console.error('Serve Playwright: npm i -D playwright && npx playwright install chromium');
        process.exit(2);
    }
}

async function main() {
    const argomenti = process.argv.slice(2);
    const forza = argomenti.includes('--forza');
    const filtro = argomenti.filter((a) => !a.startsWith('--'));

    fs.mkdirSync(CARTELLA, { recursive: true });
    const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {};

    const pagine = trovaPagine(filtro).map(leggiPagina).filter(Boolean);
    const daFare = [];
    for (const p of pagine) {
        if (p.saltata) { console.log(`  = ${p.rel} (${p.saltata})`); continue; }
        p.impronta = crypto.createHash('sha1')
            // il patrocinio entra nell'impronta solo dove c'è: le altre pagine non cambiano
            .update(JSON.stringify([VERSIONE_GRAFICA, p.titolo, p.descrizione, p.etichetta]
                .concat(p.patrocinio ? [p.patrocinio.ente, p.patrocinio.marchio] : [])))
            .digest('hex').slice(0, 10);
        p.url = `${SITO}/assets/og/${p.nome}.jpg?v=${p.impronta}`;
        const giaFatta = manifest[p.nome] && manifest[p.nome].impronta === p.impronta
            && fs.existsSync(path.join(CARTELLA, `${p.nome}.jpg`));
        p.rigenera = forza || !giaFatta;
        daFare.push(p);
    }

    const daDisegnare = daFare.filter((p) => p.rigenera);
    if (daDisegnare.length) {
        const { chromium } = caricaPlaywright();
        const browser = await chromium.launch();
        const pagina = await browser.newPage({ viewport: { width: LARGHEZZA, height: ALTEZZA }, deviceScaleFactor: DENSITA });
        const sharp = caricaSharp();
        const logo = logoDataUri();
        for (const p of daDisegnare) {
            await pagina.setContent(modello(p, logo), { waitUntil: 'networkidle' });
            await pagina.evaluate(() => document.fonts.ready);
            const peso = await salvaJpeg(pagina, sharp, path.join(CARTELLA, `${p.nome}.jpg`));
            manifest[p.nome] = { pagina: p.rel, impronta: p.impronta, titolo: p.titolo };
            console.log(`  + ${p.rel} -> assets/og/${p.nome}.jpg (${Math.round(peso / 1024)} KB)`);
        }
        await browser.close();
    }

    let modificate = 0;
    for (const p of daFare) {
        const alt = escapeHtml(p.titolo);
        const nuovo = aggiornaMeta(p.html, p.url, alt);
        if (nuovo !== p.html) {
            fs.writeFileSync(path.join(radice, p.rel), nuovo);
            modificate++;
            if (!p.rigenera) console.log(`  ~ ${p.rel} (solo meta)`);
        }
    }

    const ordinato = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
    fs.writeFileSync(MANIFEST, `${JSON.stringify(ordinato, null, 2)}\n`);
    console.log(`\nImmagini disegnate: ${daDisegnare.length}, pagine aggiornate: ${modificate}, invariate: ${daFare.length - daDisegnare.length}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
