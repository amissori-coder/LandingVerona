#!/usr/bin/env node
// Due PDF da sfogliare, fatti con le immagini ferme delle grafiche:
//
//   out/catalogo.pdf       il catalogo (A4): la miniatura di ogni grafica, la frase del
//                          copione su cui entra, la durata e lo spazio per il minuto;
//   out/slide-16x9.pdf     le schede ferme, una per pagina, in 16:9: per sfogliarle
//                          tutte o proiettarle come diapositive.
//
// Va lanciato dopo genera.cjs: usa le immagini ferme di out/jpg e out/alfa
// e l'elenco di out/scaletta.json.
//
// Uso:  node catalogo.cjs
//       node catalogo.cjs --usate    senza le grafiche che il piano di montaggio dice di non usare
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const USCITA = path.join(__dirname, 'out');
const MINIATURE = path.join(USCITA, '.miniature');
const PER_PAGINA = 4;

const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const secondi = (s) => String(s.durata).replace('.', ',') + ' s';

function miniatura(s) {
    const alfa = s.tipo === 'alfa';
    const origine = path.join(USCITA, alfa ? 'alfa' : 'jpg', s.file + (alfa ? '.png' : '.jpg'));
    if (!fs.existsSync(origine)) return null;
    const file = path.join(MINIATURE, s.file + '.jpg');
    // i sottopancia sono trasparenti: nel catalogo stanno su un fondo grigio
    const args = alfa
        ? ['-f', 'lavfi', '-i', 'color=c=0x4a4f57:s=1920x1080', '-i', origine, '-filter_complex', '[0][1]overlay,scale=760:-2', '-frames:v', '1']
        : ['-i', origine, '-vf', 'scale=760:-2', '-frames:v', '1'];
    const esito = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(args, ['-q:v', '4', file]), { stdio: 'inherit' });
    return esito.status === 0 ? file : null;
}

(async () => {
    const scaletta = JSON.parse(fs.readFileSync(path.join(USCITA, 'scaletta.json'), 'utf8'));
    if (process.argv.includes('--usate')) {
        const fuori = JSON.parse(fs.readFileSync(path.join(__dirname, 'montaggio.json'), 'utf8')).non_usate || [];
        scaletta.scene = scaletta.scene.filter((x) => !fuori.includes(x.file.slice(0, 3)));
    }
    fs.mkdirSync(MINIATURE, { recursive: true });

    // le grafiche, capitolo per capitolo; i sottopancia in fondo
    const gruppi = [];
    for (const s of scaletta.scene) {
        const titolo = s.tipo === 'alfa' ? 'Sottopancia' : (s.cap >= 1 && s.cap <= 7 ? 'Capitolo ' + s.cap + ' · ' : '') + s.capitolo;
        if (!gruppi.length || gruppi[gruppi.length - 1].titolo !== titolo) gruppi.push({ titolo, scene: [] });
        gruppi[gruppi.length - 1].scene.push(s);
    }

    let mancanti = 0;
    const pagine = [];
    for (const g of gruppi) {
        for (let i = 0; i < g.scene.length; i += PER_PAGINA) {
            const righe = g.scene.slice(i, i + PER_PAGINA).map((s) => {
                const immagine = miniatura(s);
                if (!immagine) mancanti++;
                const alfa = s.tipo === 'alfa';
                return '<article>' +
                    (immagine ? '<img src="' + pathToFileURL(immagine).href + '" alt="">' : '<div class="vuota">non ancora generata</div>') +
                    '<div class="testo">' +
                    '<h2><b>' + s.file.slice(0, 3) + '</b>' + esc(s.nome) + '</h2>' +
                    '<p class="file">' + esc(s.file) + (alfa ? '.mov · .webm · .png' : '.mp4') + ' · ' + secondi(s) + '</p>' +
                    '<p class="quando"><span>Entra quando</span>' + esc(s.quando) + '</p>' +
                    (s.nota ? '<p class="nota">' + esc(s.nota) + '</p>' : '') +
                    '<p class="piede"><span>' + esc(alfa ? s.chi : s.rif + ' · ' + s.chi) + '</span><span class="minuto">Minuto <i></i></span></p>' +
                    '</div></article>';
            }).join('');
            pagine.push('<section><header><span>' + esc(g.titolo) + (i ? ' (segue)' : '') + '</span><span>Grafiche del webinar · 10 dicembre 2026</span></header>' + righe + '</section>');
        }
    }

    const schede = scaletta.scene.filter((s) => s.tipo !== 'alfa');
    const totale = schede.reduce((somma, s) => somma + s.durata, 0);
    const carattere = (nome) => pathToFileURL(path.join(__dirname, 'font', nome)).href;
    const html = '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Grafiche del webinar · Catalogo</title><style>' +
        '@font-face{font-family:Montserrat;src:url("' + carattere('montserrat.woff2') + '");font-weight:100 900}' +
        '@font-face{font-family:Inter;src:url("' + carattere('inter.woff2') + '");font-weight:100 900}' +
        '@page{size:A4;margin:0}' +
        '*{box-sizing:border-box;margin:0;padding:0}' +
        'body{font:9.4pt/1.42 Inter,sans-serif;color:#0A2844;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        'section{width:210mm;height:297mm;padding:13mm 14mm 11mm;display:flex;flex-direction:column;page-break-after:always;overflow:hidden}' +
        'section:last-child{page-break-after:auto}' +
        'header{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:3mm;margin-bottom:1mm;border-bottom:.5pt solid #B9DAF7;font:700 7.6pt Montserrat,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#2A5A85}' +
        'header span:last-child{font-weight:600;color:#7a93ab;letter-spacing:.1em}' +
        'article{display:grid;grid-template-columns:84mm minmax(0,1fr);gap:6mm;padding:5mm 0;border-bottom:.5pt solid #dbe7f2;height:65.5mm}' +
        'article:last-of-type{border-bottom:0}' +
        'img,.vuota{width:84mm;height:47.25mm;border-radius:2mm;display:block;object-fit:cover;background:#0A2844}' +
        '.vuota{display:grid;place-items:center;color:#9CC3E8;font-size:8pt}' +
        '.testo{display:flex;flex-direction:column;min-height:0}' +
        'h2{font:800 11.6pt/1.22 Montserrat,sans-serif;color:#0A2844}' +
        'h2 b{display:inline-block;margin-right:2.2mm;padding:.2mm 1.8mm;border-radius:1.2mm;background:#164068;color:#fff;font-size:8.6pt;vertical-align:.3mm;font-variant-numeric:tabular-nums}' +
        '.file{margin-top:1mm;font:500 7.4pt ui-monospace,Menlo,Consolas,monospace;color:#5f7a94}' +
        '.quando{margin-top:2.2mm;flex:1;overflow:hidden}' +
        '.quando span,.minuto{font:700 6.6pt Montserrat,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#2A7FC9}' +
        '.quando span{display:block;margin-bottom:.4mm}' +
        '.nota{margin-top:1mm;font-size:8pt;font-style:italic;color:#5f7a94}' +
        '.piede{display:flex;justify-content:space-between;align-items:flex-end;gap:4mm;margin-top:1.5mm;font-size:8pt;color:#5f7a94}' +
        '.minuto{white-space:nowrap}.minuto i{display:inline-block;width:24mm;border-bottom:.6pt solid #0A2844;margin-left:1.5mm}' +
        '.copertina{justify-content:center;background:linear-gradient(150deg,#051322,#0A2844 45%,#164068);color:#fff}' +
        '.copertina img{width:58mm;height:auto;background:none;border-radius:0;margin-bottom:22mm}' +
        '.copertina small{font:700 8pt Montserrat,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#7DB8EE}' +
        '.copertina h1{font:900 30pt/1.1 Montserrat,sans-serif;margin:4mm 0 5mm}' +
        '.copertina p{font-size:12pt;line-height:1.5;color:rgba(255,255,255,.8);max-width:150mm}' +
        '.copertina ul{margin-top:14mm;list-style:none;font-size:10pt;line-height:1.55;color:rgba(255,255,255,.82);max-width:160mm}' +
        '.copertina li{padding:2.4mm 0;border-top:.5pt solid rgba(255,255,255,.18)}.copertina li b{color:#fff}' +
        '</style></head><body>' +
        '<section class="copertina"><img src="' + pathToFileURL(path.join(__dirname, '..', 'assets', 'logo-revilaw-bianco.png')).href + '" alt="Revilaw">' +
        '<small>Next Generation Business · Webinar del 10 dicembre 2026</small><h1>Le grafiche<br>del webinar</h1>' +
        '<p>Come migliorare il merito creditizio. Il ruolo del bilancio, della revisione legale e degli adeguati assetti.</p>' +
        '<ul><li><b>' + schede.length + ' schede animate</b> a tutto schermo (' + Math.floor(totale / 60) + ' minuti e ' + Math.round(totale % 60) + ' secondi in tutto) e <b>' + (scaletta.scene.length - schede.length) + ' sottopancia</b> con il fondo trasparente, nell’ordine del copione.</li>' +
        '<li><b>Entra quando</b> è la frase su cui far partire la grafica: la scheda si compone da sola mentre il relatore parla.</li>' +
        '<li><b>La durata</b> è quella del video. Se serve più a lungo si prolunga con l’immagine ferma che ha lo stesso nome; se serve meno si taglia la coda.</li>' +
        '<li><b>Minuto</b> è lo spazio per segnare il punto della registrazione in cui inserirla.</li></ul></section>' +
        pagine.join('') + '</body></html>';

    const pagina = path.join(USCITA, 'catalogo.html');
    fs.writeFileSync(pagina, html);
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const p = await browser.newPage();
    await p.goto(pathToFileURL(pagina).href);
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(USCITA, 'catalogo.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
    fs.unlinkSync(pagina);
    console.log('Catalogo scritto: %d pagine, out/catalogo.pdf%s', pagine.length + 1, mancanti ? ' (' + mancanti + ' grafiche non ancora generate)' : '');

    // le schede ferme, una per pagina, in 16:9 (a 1600 punti di base bastano per lo schermo)
    const DIAPOSITIVE = path.join(USCITA, '.diapositive');
    fs.mkdirSync(DIAPOSITIVE, { recursive: true });
    const fogli = [];
    for (const s of schede) {
        const origine = path.join(USCITA, 'jpg', s.file + '.jpg');
        if (!fs.existsSync(origine)) continue;
        const file = path.join(DIAPOSITIVE, s.file + '.jpg');
        spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', origine, '-vf', 'scale=1600:900', '-frames:v', '1', '-q:v', '3', file], { stdio: 'inherit' });
        fogli.push('<img src="' + pathToFileURL(file).href + '" alt="">');
    }
    if (fogli.length) {
        const pagina2 = path.join(USCITA, 'slide.html');
        fs.writeFileSync(pagina2, '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Grafiche del webinar · Le schede in 16:9</title><style>' +
            '@page{size:1600px 900px;margin:0}*{margin:0;padding:0}img{display:block;width:1600px;height:900px;page-break-after:always}img:last-child{page-break-after:auto}' +
            '</style></head><body>' + fogli.join('') + '</body></html>');
        await p.goto(pathToFileURL(pagina2).href);
        await p.pdf({ path: path.join(USCITA, 'slide-16x9.pdf'), width: '1600px', height: '900px', printBackground: true, preferCSSPageSize: true });
        fs.unlinkSync(pagina2);
        console.log('Schede in 16:9 scritte: %d pagine, out/slide-16x9.pdf', fogli.length);
    }
    await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
