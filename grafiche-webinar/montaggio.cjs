#!/usr/bin/env node
// Il piano di montaggio: per ogni video della registrazione, il minuto in cui entra ogni
// grafica, quando esce e la frase su cui parte. I tempi sono in montaggio.json (vengono
// dalla trascrizione parola per parola della registrazione); nomi e durate delle grafiche
// da out/scaletta.json, quindi va lanciato dopo genera.cjs.
//
//   MONTAGGIO.md, montaggio.csv     la guida e la tabella, da leggere e da aprire in Excel
//   out/piano-di-montaggio.pdf      la guida e la stessa tabella con la miniatura di ogni grafica
//
// Uso:  node montaggio.cjs
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const USCITA = path.join(__dirname, 'out');
const MINIATURE = path.join(USCITA, '.miniature');
const piano = JSON.parse(fs.readFileSync(path.join(__dirname, 'montaggio.json'), 'utf8'));
const generate = JSON.parse(fs.readFileSync(path.join(USCITA, 'scaletta.json'), 'utf8'));
const scaletta = generate.scene;
// il formato della registrazione: i timecode si contano con i suoi fotogrammi
const REG = Object.assign({ larghezza: 1920, altezza: 1080, fps: 25 }, piano.registrazione);
const FPS_GRAFICHE = generate.fps || 30;
if (FPS_GRAFICHE !== REG.fps) console.warn('Attenzione: le grafiche sono a %d fotogrammi al secondo, la registrazione a %d (node genera.cjs --fps=%d).', FPS_GRAFICHE, REG.fps, REG.fps);
const perNumero = Object.fromEntries(scaletta.map((s) => [s.file.slice(0, 3), s]));

const due = (n) => String(n).padStart(2, '0');
// 71.3 -> «01:11,3»
const tempo = (s) => { const d = Math.round(s * 10); return due(Math.floor(d / 600)) + ':' + due(Math.floor(d / 10) % 60) + ',' + (d % 10); };
// i secondi sul video unico, se i cinque file si mettono in fila senza tagli: «1:12:05»
const unito = (s) => { const t = Math.round(s); return Math.floor(t / 3600) + ':' + due(Math.floor(t / 60) % 60) + ':' + due(t % 60); };
const secondi = (s) => String(Math.round(s * 10) / 10).replace('.', ',');
// il timecode dei programmi di montaggio, con i fotogrammi della registrazione: «00:01:11:08»
const tc = (s) => { const f = Math.round(s * REG.fps); const t = Math.floor(f / REG.fps); return due(Math.floor(t / 3600)) + ':' + due(Math.floor(t / 60) % 60) + ':' + due(t % 60) + ':' + due(f % REG.fps); };
const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inizio = {};
piano.video.reduce((somma, v) => { inizio[v.n] = somma; return somma + v.durata; }, 0);

// ogni riga con tutto quello che serve a chi monta
const righe = piano.righe.map((r) => {
    const s = perNumero[r.grafica];
    if (!s) throw new Error('Grafica sconosciuta nel piano di montaggio: ' + r.grafica);
    const alfa = s.tipo === 'alfa';
    const fineClip = r.entra + s.durata;
    const esce = r.ferma ? r.fino : (r.taglia || fineClip);
    let comeEsce;
    if (r.ferma) comeEsce = tempo(r.fino);
    else if (r.taglia) comeEsce = tempo(r.taglia) + ' (tagliata)';
    else if (r.fino && r.fino > fineClip + .5) comeEsce = tempo(r.fino) + ' (video fino a ' + tempo(fineClip) + ', poi immagine ferma)';
    else comeEsce = tempo(fineClip);
    return Object.assign({}, r, {
        scena: s, alfa, esce, comeEsce,
        file: r.ferma ? 'jpg/' + s.file + '.jpg' : alfa ? 'alfa/' + s.file + '.mov' : 'mp4/' + s.file + '.mp4',
        che: r.ferma ? 'immagine ferma' : alfa ? 'sottopancia' : 'video',
        uscita: r.ferma || (r.fino && r.fino > fineClip + .5) ? r.fino : esce
    });
});

// --------------------------------------------------------------------- la guida
// Come si mettono le grafiche nel video: una sola stesura, che finisce in MONTAGGIO.md e
// nelle prime pagine del PDF. **così** è in grassetto, `così` è il nome di un file.
const usate = scaletta.filter((s) => !piano.non_usate.includes(s.file.slice(0, 3)));
const GUIDA = [
    { titolo: 'Che cosa c’è nella cartella', voci: [
        '**`GUIDA AL MONTAGGIO.pdf`**: questo documento. Prima come si procede, poi, video per video, il minuto in cui entra ogni grafica, con la sua miniatura.',
        '**`piano-di-montaggio.csv`**: la stessa tabella da aprire in Excel o Numbers, con i tempi scritti anche come timecode (ore:minuti:secondi:fotogrammi).',
        '**`mp4/`**: le ' + usate.filter((s) => s.tipo !== 'alfa').length + ' schede animate, a tutto schermo: ' + REG.larghezza + ' × ' + REG.altezza + ', ' + FPS_GRAFICHE + ' fotogrammi al secondo, senza audio.',
        '**`jpg/`**: la stessa scheda, completa e ferma. Serve a prolungarla quando il relatore continua a parlarne.',
        '**`alfa/`**: i ' + usate.filter((s) => s.tipo === 'alfa').length + ' sottopancia con il fondo trasparente (`.mov` ProRes 4444; in alternativa `.webm` e, fermo, `.png`).',
        '**`slide-16x9.pdf`**: tutte le schede ferme, una per pagina, da sfogliare o far vedere ai relatori.',
        'La registrazione non è in questa cartella: i ' + piano.video.length + ' video restano dove sono.'
    ] },
    { titolo: 'Come impostare il progetto', voci: [
        'Timeline a **' + REG.larghezza + ' × ' + REG.altezza + ', ' + REG.fps + ' fotogrammi al secondo**, come la registrazione. ' +
            (FPS_GRAFICHE === REG.fps ? 'Le grafiche sono nello stesso formato: non c’è niente da convertire.' : 'Le grafiche sono a ' + FPS_GRAFICHE + ' fotogrammi al secondo: il programma le adatta da solo.'),
        '**Una timeline per ciascun video della registrazione**, che parte da 00:00:00:00: così i tempi del piano, contati dall’inizio di ogni file, si usano così come sono. Alla fine le ' + piano.video.length + ' timeline si mettono in fila in quella finale.',
        'Sulla prima traccia video (**V1**) va la registrazione, con il suo audio. Sulla traccia sopra (**V2**) vanno le grafiche.',
        'Le grafiche non hanno audio: mentre sono a schermo si continua a sentire il relatore. L’audio della registrazione non si tocca.'
    ] },
    { titolo: 'Il procedimento, un video alla volta', numerate: true, voci: [
        'Metti sulla timeline il video della registrazione, **intero**, dall’inizio. I tempi del piano sono contati dall’inizio di ciascun file: finché il file non viene accorciato in testa, tornano.',
        'Per ogni riga del piano vai al tempo **Entra** e appoggia sulla traccia V2 il file indicato (`mp4/…`). La scheda copre tutto lo schermo e si compone da sola.',
        'Guarda **Esce**. Se c’è solo un tempo, la grafica finisce lì da sola. **«Tagliata»**: accorcia la clip a quel tempo, perché subito dopo entra la successiva. **«Poi immagine ferma»**: finita la clip metti di seguito il `jpg` con lo stesso numero e allungalo fino al tempo indicato; è identico all’ultimo fotogramma del video, il passaggio non si vede.',
        'Le righe **«solo immagine ferma»** usano soltanto il `jpg`, da Entra a Esce: il relatore torna su una scheda già vista.',
        'I **sottopancia** (`alfa/….mov`) vanno sulla traccia sopra il video e non lo coprono: il fondo è trasparente, entrano e escono da soli in 8 secondi. Se il programma non legge la trasparenza del `.mov` usa il `.webm`, oppure il `.png` con una dissolvenza in entrata e in uscita.',
        'L’ingresso di ogni grafica è già animato: non servono transizioni in entrata. In uscita va bene lo stacco netto; chi preferisce può mettere una dissolvenza di 8-10 fotogrammi verso il relatore.',
        'Finite le grafiche di quel video, elimina la coda segnata come **da tagliare** (è la pausa fra una ripresa e l’altra: nessuna grafica ci cade dentro) e passa al video successivo, in una timeline nuova. Alla fine metti in fila le ' + piano.video.length + ' timeline.'
    ], dopo: 'Chi preferisce una timeline sola può mettere in fila i ' + piano.video.length + ' video interi e usare il tempo «sul video unito», che è indicativo (al secondo); le code si tolgono alla fine, con un taglio che sposta insieme tutte le tracce.' },
    { titolo: 'Nei programmi più usati', voci: [
        '**DaVinci Resolve** (gratuito): quando importi il primo video e il programma chiede se adeguare il progetto ai suoi fotogrammi al secondo, rispondi di sì. La timeline di norma parte da 01:00:00:00: portala a 00:00:00:00 (clic destro sulla timeline nel Media Pool, Timelines, Starting Timecode). Per andare a un tempo, con la timeline attiva, digita il timecode e premi Invio.',
        '**Final Cut Pro**: le grafiche si trascinano sopra il video principale, nel punto voluto, e gli restano agganciate. Per andare a un tempo premi Ctrl-P, digita il timecode e premi Invio.',
        '**Premiere Pro**: crea la sequenza dal video della registrazione, così ne prende formato e fotogrammi. Per andare a un tempo fai clic sul timecode in alto a sinistra della timeline, digita e premi Invio.',
        '**iMovie**: crea il progetto mettendo per primo il video della registrazione. Trascina la grafica sopra il video e, nelle impostazioni di sovrapposizione, scegli la modalità che copre tutto lo schermo («Cutaway»). Il tempo non si può digitare: ci si regola con il cursore.'
    ] },
    { titolo: 'Come leggere i tempi', voci: [
        '`03:02,5` vuol dire 3 minuti, 2 secondi e 5 decimi **dall’inizio di quel video**. Nei programmi di montaggio lo stesso punto si scrive con i fotogrammi, `' + tc(182.5) + '`: è il **timecode**, già scritto sotto ogni tempo e nel CSV (a ' + REG.fps + ' fotogrammi al secondo un decimo vale ' + String(REG.fps / 10).replace('.', ',') + ' fotogrammi).',
        'I tempi vengono dalla trascrizione automatica della registrazione, parola per parola: sono precisi a due o tre decimi. Dove una scritta deve comparire proprio su una parola conviene un controllo a orecchio.',
        'Le schede dell’introduzione (dalla 127 alla 143) sono costruite sul parlato: i loro elementi compaiono quando Miele li nomina, purché la scheda entri al tempo indicato.'
    ] },
    { titolo: 'Da sapere', voci: [
        'L’introduzione di Sergio Miele (video 1, da 01:26 a 10:24) è coperta dalle schede senza interruzioni. Per rivederlo in volto basta togliere una scheda prima: dopo i suoi 20 secondi di animazione ogni scheda è ferma.',
        'Le ' + piano.non_usate.length + ' grafiche elencate in fondo non sono nella cartella: nella registrazione il passaggio corrispondente non c’è.',
        'La scheda sul patrocinio di Regione Lombardia è solo testo: il marchio della Regione si usa soltanto sui materiali che la Regione ha autorizzato.',
        'Esportazione: H.264, ' + REG.larghezza + ' × ' + REG.altezza + ', ' + REG.fps + ' fotogrammi al secondo, audio AAC a 48 kHz, come la registrazione.'
    ] }
];

// --------------------------------------------------------------------- MONTAGGIO.md
const md = [
    '# Piano di montaggio',
    '',
    '**Come migliorare il merito creditizio** · registrazione del 7 dicembre 2026, cinque video.',
    '',
    'Come si mettono le grafiche nel video e, per ogni video, il punto in cui entra ciascuna. I tempi sono presi dal parlato, parola per parola, e sono quelli del singolo file (minuti:secondi,decimi dall’inizio di quel video); sotto, lo stesso punto come timecode a ' + REG.fps + ' fotogrammi al secondo.',
    '',
    '## Come si monta'
];
for (const g of GUIDA) {
    md.push('', '### ' + g.titolo, '');
    g.voci.forEach((v, i) => md.push((g.numerate ? (i + 1) + '. ' : '- ') + v));
    if (g.dopo) md.push('', g.dopo);
}
md.push('', '## Il piano, video per video');
for (const v of piano.video) {
    md.push('', '### Video ' + v.n + ' · `' + v.file + '`', '', v.titolo + ' · dura ' + tempo(v.durata) + (inizio[v.n] ? ' · sul video unito comincia a ' + unito(inizio[v.n]) : ''), '',
        '| Entra | Grafica | Esce | Sulla frase | Note |', '|---|---|---|---|---|');
    for (const r of righe.filter((x) => x.video === v.n)) {
        md.push('| **' + tempo(r.entra) + '**<br>' + tc(r.entra) + ' | `' + r.file + '`<br>' + r.scena.nome.replace(/\|/g, ' ') + (r.ferma ? ' *(immagine ferma)*' : '') + ' | ' + r.comeEsce + ' | ' + r.frase.replace(/\|/g, ' ') + ' | ' + (r.nota || '').replace(/\|/g, ' ') + ' |');
    }
    const tagli = piano.tagli.filter((t) => t.video === v.n);
    if (tagli.length) md.push('', tagli.map((t) => '**Da ' + tempo(t.da) + ' alla fine:** ' + t.nota).join('  \n'));
}
md.push('', '## Passaggi senza grafica', '', 'Punti della registrazione che nel copione non c’erano (o erano diversi) e per i quali una scheda nuova starebbe bene.', '',
    '| Video | Minuto | Che cosa si dice | Scheda possibile |', '|---|---|---|---|');
for (const p of piano.senza_grafica) md.push('| ' + p.video + ' | ' + tempo(p.da) + ' | ' + p.frase + ' | ' + p.idea + ' |');
md.push('', '## Grafiche da non usare', '', 'Nella registrazione il passaggio corrispondente non c’è: i relatori lo hanno saltato o detto in un altro modo.', '');
for (const n of piano.non_usate) md.push('- `' + perNumero[n].file + '` · ' + perNumero[n].nome);
fs.writeFileSync(path.join(__dirname, 'MONTAGGIO.md'), md.join('\n') + '\n');

// --------------------------------------------------------------------- montaggio.csv
const campo = (x) => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
const foglio = [['Video', 'File del video', 'Entra', 'Entra (timecode)', 'Entra (secondi)', 'Sul video unito', 'Che cosa', 'File della grafica', 'Grafica', 'Esce', 'Esce (timecode)', 'Esce (secondi)', 'Frase', 'Note']]
    .concat(righe.map((r) => [r.video, piano.video[r.video - 1].file, tempo(r.entra), tc(r.entra), secondi(r.entra), unito(inizio[r.video] + r.entra), r.che, r.file, r.scena.nome,
        tempo(r.uscita), tc(r.uscita), secondi(r.uscita), r.frase, [r.taglia ? 'Tagliata a ' + tempo(r.taglia) + '.' : '', !r.ferma && r.fino && r.fino > r.entra + r.scena.durata + .5 ? 'Video fino a ' + tempo(r.entra + r.scena.durata) + ', poi immagine ferma.' : '', r.nota || ''].filter(Boolean).join(' ')]));
fs.writeFileSync(path.join(__dirname, 'montaggio.csv'), '﻿' + foglio.map((x) => x.map(campo).join(';')).join('\r\n') + '\r\n');

// --------------------------------------------------------------------- il PDF con le miniature
function miniatura(s) {
    const alfa = s.tipo === 'alfa';
    const origine = path.join(USCITA, alfa ? 'alfa' : 'jpg', s.file + (alfa ? '.png' : '.jpg'));
    if (!fs.existsSync(origine)) return null;
    const file = path.join(MINIATURE, s.file + '.jpg');
    const args = alfa
        ? ['-f', 'lavfi', '-i', 'color=c=0x4a4f57:s=1920x1080', '-i', origine, '-filter_complex', '[0][1]overlay,scale=760:-2', '-frames:v', '1']
        : ['-i', origine, '-vf', 'scale=760:-2', '-frames:v', '1'];
    const esito = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(args, ['-q:v', '4', file]), { stdio: 'inherit' });
    return esito.status === 0 ? file : null;
}

(async () => {
    fs.mkdirSync(MINIATURE, { recursive: true });
    const PER_PAGINA = 6;
    const pagine = [];
    for (const v of piano.video) {
        const sue = righe.filter((x) => x.video === v.n);
        for (let i = 0; i < sue.length; i += PER_PAGINA) {
            const corpo = sue.slice(i, i + PER_PAGINA).map((r) => {
                const immagine = miniatura(r.scena);
                return '<article>' +
                    '<div class="quando"><b>' + tempo(r.entra) + '</b><em>' + tc(r.entra) + '</em><span>esce ' + esc(r.comeEsce) + '</span><i>sul video unito ' + unito(inizio[r.video] + r.entra) + '</i></div>' +
                    (immagine ? '<img src="' + pathToFileURL(immagine).href + '" alt="">' : '<div class="vuota"></div>') +
                    '<div class="testo"><h2>' + esc(r.scena.nome) + '</h2><p class="file">' + esc(r.file) + (r.ferma ? ' · solo immagine ferma' : r.alfa ? ' · sottopancia, sopra il video' : '') + '</p>' +
                    '<p class="frase">' + esc(r.frase) + '</p>' + (r.nota ? '<p class="nota">' + esc(r.nota) + '</p>' : '') + '</div></article>';
            }).join('');
            const tagli = i + PER_PAGINA >= sue.length ? piano.tagli.filter((t) => t.video === v.n).map((t) => '<p class="taglio"><b>Da ' + tempo(t.da) + ' alla fine</b> ' + esc(t.nota) + '</p>').join('') : '';
            pagine.push('<section><header><span>Video ' + v.n + ' · ' + esc(v.file) + (i ? ' (segue)' : '') + '</span><span>' + esc(v.titolo) + '</span></header>' + corpo + tagli + '</section>');
        }
    }
    const altre = '<section><header><span>Passaggi senza grafica</span><span>Idee per schede nuove</span></header><table>' +
        piano.senza_grafica.map((p) => '<tr><td><b>Video ' + p.video + ' · ' + tempo(p.da) + '</b></td><td>' + esc(p.frase) + '</td><td>' + esc(p.idea) + '</td></tr>').join('') + '</table>' +
        '<header class="secondo"><span>Grafiche da non usare</span><span>Nella registrazione il passaggio non c’è</span></header><ul>' +
        piano.non_usate.map((n) => '<li><code>' + esc(perNumero[n].file) + '</code> ' + esc(perNumero[n].nome) + '</li>').join('') + '</ul></section>';

    // la guida: quattro pagine dopo la copertina
    const ricco = (x) => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
    const capitolo = (g, n) => '<div class="passo"><h3><i>' + n + '</i>' + esc(g.titolo) + '</h3><' + (g.numerate ? 'ol' : 'ul') + '>' +
        g.voci.map((v) => '<li>' + ricco(v) + '</li>').join('') + '</' + (g.numerate ? 'ol' : 'ul') + '>' + (g.dopo ? '<p class="dopo">' + ricco(g.dopo) + '</p>' : '') + '</div>';
    const guida = [[0, 1], [2], [3, 4], [5]].map((quali, i) => '<section class="guida"><header><span>Come si monta' + (i ? ' (segue)' : '') + '</span><span>Le grafiche nel video, passo per passo</span></header>' +
        quali.map((k) => capitolo(GUIDA[k], k + 1)).join('') + '</section>').join('');

    const carattere = (nome) => pathToFileURL(path.join(__dirname, 'font', nome)).href;
    const html = '<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8"><title>Piano di montaggio</title><style>' +
        '@font-face{font-family:Montserrat;src:url("' + carattere('montserrat.woff2') + '");font-weight:100 900}' +
        '@font-face{font-family:Inter;src:url("' + carattere('inter.woff2') + '");font-weight:100 900}' +
        '@page{size:A4;margin:0}*{box-sizing:border-box;margin:0;padding:0}' +
        'body{font:8.6pt/1.4 Inter,sans-serif;color:#0A2844;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
        'section{width:210mm;height:297mm;padding:12mm 13mm 10mm;page-break-after:always;overflow:hidden}section:last-child{page-break-after:auto}' +
        'header{display:flex;justify-content:space-between;gap:6mm;align-items:baseline;padding-bottom:2.6mm;border-bottom:.5pt solid #B9DAF7;font:700 7.4pt Montserrat,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#2A5A85}' +
        'header span:last-child{font-weight:600;color:#7a93ab;letter-spacing:.06em;text-align:right;text-transform:none}header.secondo{margin-top:10mm}' +
        'article{display:grid;grid-template-columns:31mm 60mm minmax(0,1fr);gap:5mm;padding:3.6mm 0;border-bottom:.5pt solid #dbe7f2;height:42.6mm;align-items:start}' +
        '.quando b{display:block;font:800 17pt/1.05 Montserrat,sans-serif;color:#164068;font-variant-numeric:tabular-nums}' +
        '.quando em{display:block;margin-top:.6mm;font:600 7.6pt ui-monospace,Menlo,Consolas,monospace;font-style:normal;color:#2A5A85}' +
        '.quando span{display:block;margin-top:1.4mm;font-size:7.4pt;line-height:1.3;color:#3f5d79}.quando i{display:block;margin-top:1.4mm;font-style:normal;font-size:6.8pt;color:#8aa0b5}' +
        'img,.vuota{width:60mm;height:33.75mm;border-radius:1.5mm;display:block;background:#0A2844}' +
        '.testo{min-width:0;overflow:hidden;max-height:35mm}h2{font:800 9.6pt/1.22 Montserrat,sans-serif}.file{margin-top:.6mm;font:500 6.8pt ui-monospace,Menlo,Consolas,monospace;color:#5f7a94}' +
        '.frase{margin-top:1.4mm}.nota{margin-top:1mm;font-size:7.6pt;font-style:italic;color:#5f7a94}' +
        '.taglio{margin-top:3mm;padding:2.4mm 3mm;background:#fdf3e1;border-left:2pt solid #EEBB5E;font-size:8pt}.taglio b{margin-right:1.5mm}' +
        'table{width:100%;border-collapse:collapse;margin-top:3mm}td{padding:2.4mm 2mm 2.4mm 0;border-bottom:.5pt solid #dbe7f2;vertical-align:top}td:first-child{white-space:nowrap;color:#164068}' +
        'ul{margin-top:3mm;list-style:none}li{padding:1.6mm 0;border-bottom:.5pt solid #dbe7f2}code{font:500 7.4pt ui-monospace,Menlo,Consolas,monospace;color:#5f7a94;margin-right:2mm}' +
        '.guida{font-size:11.6pt;line-height:1.5}.guida code{font-size:9.8pt;color:#164068;margin-right:0}.passo{margin-top:9mm}' +
        '.guida h3{display:flex;align-items:center;gap:3.4mm;font:800 14pt/1.2 Montserrat,sans-serif;color:#0A2844}' +
        '.guida h3 i{flex:none;width:8.4mm;height:8.4mm;display:grid;place-items:center;background:#164068;color:#fff;font:800 10pt Montserrat,sans-serif;font-style:normal}' +
        '.guida ul,.guida ol{margin-top:3mm;list-style:none;counter-reset:passo}.guida li{position:relative;padding:2.5mm 0 2.5mm 9mm;border-bottom:.5pt solid #dbe7f2}' +
        '.guida ul li::before{content:"";position:absolute;left:2.6mm;top:5.1mm;width:2mm;height:2mm;background:#7DB8EE}' +
        '.guida ol li{counter-increment:passo}.guida ol li::before{content:counter(passo);position:absolute;left:1.6mm;top:2.5mm;font:800 11.6pt/1.5 Montserrat,sans-serif;color:#2A7BC0}' +
        '.guida b{color:#0A2844}.dopo{margin-top:5mm;padding:3.4mm 4.4mm;background:#eef5fc;border-left:2pt solid #7DB8EE;font-size:10.6pt}' +
        '.copertina{display:flex;flex-direction:column;justify-content:center;background:linear-gradient(150deg,#0B2A49,#12395F 50%,#194876);color:#fff}' +
        '.copertina img{width:58mm;height:auto;background:none;border-radius:0;margin-bottom:20mm}' +
        '.copertina small{font:700 8pt Montserrat,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#7DB8EE}' +
        '.copertina h1{font:900 30pt/1.1 Montserrat,sans-serif;margin:4mm 0 5mm}.copertina p{font-size:11pt;line-height:1.5;color:rgba(255,255,255,.82);max-width:160mm}' +
        '.copertina ul{margin-top:12mm;font-size:9.6pt;line-height:1.5;color:rgba(255,255,255,.84);max-width:165mm}.copertina li{padding:2.2mm 0;border-top:.5pt solid rgba(255,255,255,.18);border-bottom:0}.copertina li b{color:#fff}' +
        '</style></head><body>' +
        '<section class="copertina"><img src="' + pathToFileURL(path.join(__dirname, '..', 'assets', 'logo-revilaw-bianco.png')).href + '" alt="Revilaw">' +
        '<small>Next Generation Business · Webinar sul merito creditizio</small><h1>Guida al montaggio</h1>' +
        '<p>Come si mettono le grafiche nel video e dove entra ciascuna nei ' + piano.video.length + ' video della registrazione: ' + righe.length + ' inserimenti, con i tempi presi dal parlato parola per parola.</p>' +
        '<ul><li><b>Come si monta</b>: le prime pagine, da leggere una volta. Che cosa c’è nella cartella, come impostare il progetto, il procedimento.</li>' +
        '<li><b>Il piano, video per video</b>: il tempo grande è il momento di ingresso, dall’inizio di quel video (minuti:secondi,decimi); sotto, lo stesso punto come timecode a ' + REG.fps + ' fotogrammi al secondo.</li>' +
        '<li><b>Esce</b> dice quando la grafica finisce, e se va tagliata prima o prolungata con la sua immagine ferma.</li>' +
        '<li>In fondo: i passaggi rimasti senza grafica e le grafiche da non usare.</li></ul></section>' +
        guida + pagine.join('') + altre + '</body></html>';
    const pagina = path.join(USCITA, 'piano.html');
    fs.writeFileSync(pagina, html);
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    const p = await browser.newPage();
    await p.goto(pathToFileURL(pagina).href);
    await p.evaluate(() => document.fonts.ready);
    // una pagina troppo piena perderebbe le ultime righe senza dirlo
    const piene = await p.evaluate(() => [].map.call(document.querySelectorAll('section'), (x, i) => x.scrollHeight > x.clientHeight + 1 ? i + 1 : 0).filter(Boolean));
    if (piene.length) { console.error('Pagine troppo piene nel PDF: ' + piene.join(', ')); process.exitCode = 1; }
    await p.pdf({ path: path.join(USCITA, 'piano-di-montaggio.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
    await browser.close();
    fs.unlinkSync(pagina);
    console.log('Piano di montaggio scritto: %d inserimenti (MONTAGGIO.md, montaggio.csv, out/piano-di-montaggio.pdf, %d pagine)', righe.length, pagine.length + 6);
})().catch((e) => { console.error(e); process.exit(1); });
