#!/usr/bin/env node
// Genera le grafiche del webinar: per ogni scena un video e un'immagine ferma.
//
//   out/mp4/NNN-nome.mp4       la scheda animata, 1920x1080, H.264 (si apre ovunque)
//   out/jpg/NNN-nome.jpg       la scheda completa, ferma: per allungare la durata
//                              nel montaggio o per usarla come immagine
//   out/alfa/NNN-nome.mov      i sottopancia con il fondo trasparente (ProRes 4444)
//   out/alfa/NNN-nome.webm     gli stessi in WebM con trasparenza (VP9)
//   out/alfa/NNN-nome.png      il sottopancia fermo, trasparente
//   SCALETTA.md, scaletta.csv  dove va ogni grafica: la frase del copione su cui
//                              entra, la durata, e una colonna vuota per il minuto
//
// Uso:  node genera.cjs                    tutte le scene
//       node genera.cjs titolo navigatore  solo alcune (per id, per numero, o capitolo-*)
//       node genera.cjs --foto             solo le immagini ferme
//       node genera.cjs --prove=2,-1.3     fotografie di controllo ai secondi dati (negativi:
//                                          dalla fine), in out/prove/, senza passare da ffmpeg
//       node genera.cjs --fps=25           fotogrammi al secondo (di serie 30)
//       node genera.cjs --rifai-fondi      rigenera anche i fondi animati
//       node genera.cjs --fondi            prepara solo i fondi animati, tutti
//       node genera.cjs --scaletta         riscrive solo la scaletta, senza generare i video
//
// Come funziona. Apre palco.html con Chromium (Playwright), monta la scena e la
// porta avanti un fotogramma alla volta (NGBGrafiche.monta -> vai(t)): il video
// non dipende dalla velocita' del computer ed e' uguale a ogni generazione.
// Il fondo (le luci lente, il marchio in filigrana, la grana) e' uguale per
// tutte le schede che hanno il marchio nello stesso punto: si registra una
// volta per posizione (out/.fondi/), poi ffmpeg ci appoggia sopra la scena,
// fotografata su trasparente.
//
// Richiede Playwright (npm i playwright) e ffmpeg.
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn, spawnSync } = require('child_process');

const radice = path.resolve(__dirname, '..');
const USCITA = path.join(__dirname, 'out');
const FONDI = path.join(USCITA, '.fondi');
const LARGHEZZA = 1920, ALTEZZA = 1080;
const DURATA_FONDO = 20;      // secondi: nessuna scena dura di piu'
const GRANA = 0.08;           // come .fondo-grana in grafiche.css

const argomenti = process.argv.slice(2);
const opzione = (nome, serie) => {
    const a = argomenti.find((x) => x === '--' + nome || x.startsWith('--' + nome + '='));
    if (!a) return serie;
    return a.includes('=') ? a.split('=')[1] : true;
};
const FPS = Number(opzione('fps', 30));
const CRF = String(opzione('crf', 21));
const SOLO_FONDI = !!opzione('fondi', false);
const SOLO_FOTO = !!opzione('foto', false);
const PROVE = opzione('prove', '') ? String(opzione('prove')).split(',').map(Number) : null;
const LAVORATORI = Number(opzione('lavoratori', 3));
const RIFAI_FONDI = !!opzione('rifai-fondi', false);
const SOLO_SCALETTA = !!opzione('scaletta', false);
const scelte = argomenti.filter((a) => !a.startsWith('--'));

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

// un piccolo server dei file del sito, solo per questa generazione
function servi() {
    return new Promise((fatto) => {
        const server = http.createServer((richiesta, risposta) => {
            const percorso = path.normalize(path.join(radice, decodeURIComponent(richiesta.url.split('?')[0])));
            if (!percorso.startsWith(radice) || !fs.existsSync(percorso) || fs.statSync(percorso).isDirectory()) {
                risposta.writeHead(404); risposta.end(); return;
            }
            risposta.writeHead(200, { 'Content-Type': TIPI[path.extname(percorso)] || 'application/octet-stream' });
            fs.createReadStream(percorso).pipe(risposta);
        });
        server.listen(0, '127.0.0.1', () => fatto(server));
    });
}

async function apri(browser, indirizzo) {
    const contesto = await browser.newContext({ viewport: { width: LARGHEZZA, height: ALTEZZA }, deviceScaleFactor: 1 });
    const pagina = await contesto.newPage();
    pagina.on('pageerror', (e) => { console.error('Errore nella pagina:', e.message); process.exitCode = 1; });
    await pagina.goto(indirizzo);
    await pagina.evaluate(async () => {
        const pesi = ['400', '500', '600', '700', '800', '900'];
        await Promise.all(pesi.map((p) => document.fonts.load(p + ' 40px Montserrat')).concat(pesi.map((p) => document.fonts.load(p + ' 40px Inter'))));
        await document.fonts.ready;
    });
    const cdp = await contesto.newCDPSession(pagina);
    return { pagina, cdp };
}
async function trasparente(p, si) {
    await p.cdp.send('Emulation.setDefaultBackgroundColorOverride', si ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
}
async function scatta(p) {
    const { data } = await p.cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, captureBeyondViewport: false });
    return Buffer.from(data, 'base64');
}
async function monta(p, id, solo) {
    return p.pagina.evaluate(async ([id, solo]) => {
        window.__scena = window.NGBGrafiche.monta(document.getElementById('palco'), id, { solo: solo });
        await Promise.all([].map.call(document.images, (i) => i.decode().catch(() => {})));
        return { durata: window.__scena.durata, fermo: window.__scena.fermo, fondo: window.__scena.fondo };
    }, [id, solo]);
}
async function fotogramma(p, t) {
    await p.pagina.evaluate((t) => window.__scena.vai(t), t);
    return scatta(p);
}

function ffmpeg(args, conIngresso) {
    const processo = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(args), { stdio: [conIngresso ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
    const finito = new Promise((ok, no) => {
        processo.on('error', no);
        processo.on('close', (codice) => codice === 0 ? ok() : no(new Error('ffmpeg e\' uscito con codice ' + codice)));
    });
    const scrivi = (dati) => new Promise((ok) => { if (processo.stdin.write(dati)) ok(); else processo.stdin.once('drain', ok); });
    return { scrivi, chiudi: () => { if (conIngresso) processo.stdin.end(); return finito; } };
}

const fileFondo = (posizione) => path.join(FONDI, posizione + '-' + FPS + '.mkv');
const fileGrana = path.join(FONDI, 'grana-' + LARGHEZZA + '.png');

// il fondo animato di una posizione, con la sua grana (si riusa per tutte le sue schede):
// in RGB e a qualita' altissima, cosi' la scheda finale si comprime una volta sola
async function generaFondo(p, posizione) {
    await trasparente(p, false);
    await p.pagina.evaluate((posizione) => { window.__scena = window.NGBGrafiche.montaFondo(document.getElementById('palco'), posizione); }, posizione);
    const provvisorio = fileFondo(posizione) + '.parziale.mkv';
    const video = ffmpeg(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
        '-loop', '1', '-framerate', String(FPS), '-i', fileGrana,
        '-filter_complex', '[0:v]format=gbrp[f];[1:v]format=gbrp[g];[f][g]blend=all_mode=overlay:all_opacity=' + GRANA + ':shortest=1[o]', '-map', '[o]',
        '-c:v', 'libx264rgb', '-preset', 'fast', '-crf', '8', '-tune', 'fastdecode', '-an', provvisorio], true);
    const fotogrammi = DURATA_FONDO * FPS;
    for (let f = 0; f < fotogrammi; f++) await video.scrivi(await fotogramma(p, f / FPS));
    await video.chiudi();
    fs.renameSync(provvisorio, fileFondo(posizione));
}

// scena sopra il fondo, in RGB; si passa a YUV (4:2:0, pixel quadrati: 16:9) solo alla fine
const FILTRO = '[0:v]format=gbrp[f];[1:v]format=gbrap[s];[f][s]overlay=format=gbrp:eof_action=repeat';

async function genera(p, scena) {
    const alfa = scena.tipo === 'alfa';

    if (PROVE) {
        await trasparente(p, alfa);
        const info = await monta(p, scena.id);
        scena.durata = info.durata;
        for (const t of PROVE) {
            fs.writeFileSync(path.join(USCITA, 'prove', scena.file + '_' + String(t).replace('.', '_') + '.png'), await fotogramma(p, t < 0 ? info.durata + t : t));
        }
        return;
    }

    await trasparente(p, true);
    const info = await monta(p, scena.id, alfa ? undefined : 'scena');
    scena.durata = info.durata;
    const fotogrammi = Math.round(info.durata * FPS);

    if (alfa) {
        fs.writeFileSync(path.join(USCITA, 'alfa', scena.file + '.png'), await fotogramma(p, info.fermo));
        if (SOLO_FOTO) return;
        const video = ffmpeg(['-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
            '-map', '0:v', '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0', '-qscale:v', '9', '-an', path.join(USCITA, 'alfa', scena.file + '.mov'),
            '-map', '0:v', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '22', '-auto-alt-ref', '0', '-an', path.join(USCITA, 'alfa', scena.file + '.webm')], true);
        for (let f = 0; f < fotogrammi; f++) await video.scrivi(await fotogramma(p, f / FPS));
        await video.chiudi();
        return;
    }

    // l'immagine ferma: la scena al secondo "fermo", sul suo fondo dello stesso istante
    const ferma = ffmpeg(['-ss', String(info.fermo), '-i', fileFondo(info.fondo), '-f', 'image2pipe', '-c:v', 'png', '-i', '-',
        '-filter_complex', FILTRO + ',format=yuvj444p[o]', '-map', '[o]', '-frames:v', '1', '-q:v', '2', path.join(USCITA, 'jpg', scena.file + '.jpg')], true);
    await ferma.scrivi(await fotogramma(p, info.fermo));
    await ferma.chiudi();
    if (SOLO_FOTO) return;

    const video = ffmpeg(['-i', fileFondo(info.fondo),
        '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
        '-filter_complex', FILTRO + ',scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1[o]', '-map', '[o]',
        '-frames:v', String(fotogrammi), '-aspect', '16:9',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', CRF, '-r', String(FPS),
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-movflags', '+faststart', '-an', path.join(USCITA, 'mp4', scena.file + '.mp4')], true);
    for (let f = 0; f < fotogrammi; f++) await video.scrivi(await fotogramma(p, f / FPS));
    await video.chiudi();
}

// la scaletta per il montaggio: per ogni grafica la frase del copione su cui farla
// entrare, la durata e una colonna vuota dove segnare il minuto della registrazione
function scriviScaletta(tutte) {
    fs.writeFileSync(path.join(USCITA, 'scaletta.json'), JSON.stringify({ fps: FPS, scene: tutte }, null, 1));
    const secondi = (s) => String(s.durata).replace('.', ',');
    const cella = (x) => String(x == null ? '' : x).replace(/\|/g, '\\|').replace(/\n/g, ' ');
    const schede = tutte.filter((s) => s.tipo !== 'alfa');
    const sottopancia = tutte.filter((s) => s.tipo === 'alfa');
    const totale = schede.reduce((somma, s) => somma + s.durata, 0);

    const righe = [
        '# Scaletta delle grafiche del webinar',
        '',
        '**Come migliorare il merito creditizio. Il ruolo del bilancio, della revisione legale e degli adeguati assetti** · Next Generation Business, 10 dicembre 2026',
        '',
        schede.length + ' schede animate a tutto schermo (' + Math.floor(totale / 60) + ' minuti e ' + Math.round(totale % 60) + ' secondi in tutto) e ' + sottopancia.length + ' sottopancia con il fondo trasparente.',
        '',
        '- **Entra quando…** è la frase del copione su cui far partire la grafica: la scheda si compone da sola mentre il relatore parla.',
        '- **Durata** è quella del video. Se il relatore parla più a lungo, si allunga in montaggio con l’immagine ferma che ha lo stesso nome (`jpg/`); se parla meno, si taglia la coda.',
        '- **Minuto** è da riempire sulla registrazione.',
        ''
    ];
    let cap = null;
    for (const s of schede) {
        if (s.cap !== cap) {
            cap = s.cap;
            righe.push('', '## ' + (cap >= 1 && cap <= 7 ? 'Capitolo ' + cap + ' · ' : '') + s.capitolo, '',
                '| N. | Grafica | Copione | Entra quando… | Durata | Minuto |', '|---:|---|---|---|---:|---|');
        }
        righe.push('| ' + [s.file.slice(0, 3), '**' + cella(s.nome) + '**<br>`' + s.file + '.mp4`' + (s.nota ? '<br>_' + cella(s.nota) + '_' : ''),
            cella(s.rif) + '<br>' + cella(s.chi), cella(s.quando), secondi(s) + ' s', ''].join(' | ') + ' |');
    }
    if (sottopancia.length) {
        righe.push('', '## Sottopancia (fondo trasparente, da sovrapporre al video)', '',
            '| N. | Grafica | Entra quando… | Durata | Minuto |', '|---:|---|---|---:|---|');
        for (const s of sottopancia) {
            righe.push('| ' + [s.file.slice(0, 3), '**' + cella(s.nome) + '**<br>`' + s.file + '.mov` · `.webm` · `.png`', cella(s.quando), secondi(s) + ' s', ''].join(' | ') + ' |');
        }
    }
    fs.writeFileSync(path.join(__dirname, 'SCALETTA.md'), righe.join('\n') + '\n');

    // la stessa cosa in un foglio che Excel apre da solo (punto e virgola, UTF-8 con BOM)
    const campo = (x) => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
    const foglio = [['N.', 'File', 'Grafica', 'Capitolo', 'Punto del copione', 'Chi parla', 'Entra quando', 'Durata (secondi)', 'Nota', 'Minuto di ingresso']]
        .concat(tutte.map((s) => [s.file.slice(0, 3), s.file + (s.tipo === 'alfa' ? '.mov' : '.mp4'), s.nome, s.tipo === 'alfa' ? 'Sottopancia' : s.capitolo, s.rif, s.chi, s.quando, secondi(s), s.nota, '']));
    fs.writeFileSync(path.join(__dirname, 'scaletta.csv'), '\ufeff' + foglio.map((r) => r.map(campo).join(';')).join('\r\n') + '\r\n');
}

(async () => {
    const { chromium } = require('playwright');
    for (const c of ['mp4', 'jpg', 'alfa', 'prove', '.fondi']) fs.mkdirSync(path.join(USCITA, c), { recursive: true });
    const server = await servi();
    const indirizzo = 'http://127.0.0.1:' + server.address().port + '/grafiche-webinar/palco.html';
    const browser = await chromium.launch();
    const inizio = Date.now();

    const prima = await apri(browser, indirizzo);
    const tutte = await prima.pagina.evaluate(() => window.NGBGrafiche.scene());
    let scene = tutte;
    if (scelte.length) scene = tutte.filter((s) => scelte.includes(s.id) || scelte.includes(String(s.n)) || scelte.some((x) => x.endsWith('*') && s.id.startsWith(x.slice(0, -1))));
    if (!scene.length) { console.error('Nessuna scena con questo nome.'); process.exit(1); }

    if (SOLO_SCALETTA) {
        for (const s of tutte) s.durata = (await monta(prima, s.id)).durata;
        scriviScaletta(tutte);
        await browser.close();
        server.close();
        console.log('Scaletta scritta: %d grafiche (SCALETTA.md, scaletta.csv).', tutte.length);
        return;
    }

    const pagine = [prima];
    const quante = Math.min(PROVE ? 2 : LAVORATORI, Math.max(scene.length, 2));
    while (pagine.length < quante) pagine.push(await apri(browser, indirizzo));
    const inParallelo = async (coda, fai) => {
        coda = coda.slice();
        await Promise.all(pagine.map(async (p) => { for (let x = coda.shift(); x !== undefined; x = coda.shift()) await fai(p, x); }));
    };

    if (!PROVE) {
        // la grana a tutto schermo, dallo stesso riquadro che il CSS ripete
        if (!fs.existsSync(fileGrana)) {
            spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-loop', '1', '-i', path.join(__dirname, 'grana.png'),
                '-vf', 'tile=8x5,crop=' + LARGHEZZA + ':' + ALTEZZA + ':0:0', '-frames:v', '1', fileGrana], { stdio: 'inherit' });
        }
        // i fondi che servono a queste scene
        const posizioni = new Set();
        if (SOLO_FONDI) ['centro', 'sinistra', 'destra', 'basso', 'angolo'].forEach((x) => posizioni.add(x));
        else for (const s of scene) {
            if (s.tipo === 'alfa') continue;
            const info = await monta(prima, s.id, 'scena');
            // meglio saperlo subito che a meta' della generazione
            if (info.durata > DURATA_FONDO) throw new Error(s.id + ': dura ' + info.durata + 's, piu\' del fondo (' + DURATA_FONDO + 's)');
            posizioni.add(info.fondo);
        }
        const daFare = [...posizioni].filter((x) => RIFAI_FONDI || !fs.existsSync(fileFondo(x)));
        await inParallelo(daFare, async (p, posizione) => {
            const t0 = Date.now();
            await generaFondo(p, posizione);
            console.log('fondo «%s»: %ss, fatto in %ss', posizione, DURATA_FONDO, ((Date.now() - t0) / 1000).toFixed(0));
        });
    }

    let fatte = 0;
    if (SOLO_FONDI) scene = [];
    await inParallelo(scene, async (p, s) => {
        const t0 = Date.now();
        await genera(p, s);
        fatte++;
        console.log('[%d/%d] %s  %ss di video, fatto in %ss', fatte, scene.length, s.file, s.durata, ((Date.now() - t0) / 1000).toFixed(1));
    });

    // la scaletta con le durate: solo quando si generano tutte le scene
    if (!scelte.length && !PROVE && !SOLO_FONDI) scriviScaletta(tutte);
    await browser.close();
    server.close();
    console.log('Fatto: %d scene in %ss, in %s', scene.length, ((Date.now() - inizio) / 1000).toFixed(0), path.relative(process.cwd(), USCITA) || '.');
})().catch((e) => { console.error(e); process.exit(1); });
