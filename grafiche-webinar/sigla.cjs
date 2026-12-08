#!/usr/bin/env node
// I video della sigla d'apertura, per chi trasmette la diretta.
//
// Sulla pagina della diretta (diretta/sigla.js) a «Vai in onda» passano le immagini
// Revilaw sul webinar e poi il conto alla rovescia. Qui le stesse immagini e lo stesso
// conto diventano file video, da mettere nel flusso prima del webinar:
//
//   out/sigla/attesa-loop.mp4          le immagini, un giro: l'ultimo fotogramma si
//                                      riattacca al primo, da mandare in loop
//   out/sigla/attesa-10-minuti.mp4     lo stesso giro ripetuto per circa dieci minuti,
//                                      per chi non può mandare un file in loop (un po'
//                                      più compresso, per non pesare troppo)
//   out/sigla/conto-alla-rovescia.mp4  «La diretta inizia tra 10… 1», dieci secondi
//
// 1920 × 1080, H.264, 25 fotogrammi al secondo (come la registrazione), con una traccia
// audio muta (AAC 48 kHz stereo): chi trasmette li accoda al video del webinar senza
// che l'audio compaia a metà.
//
// Uso:  node sigla.cjs            tutti e tre
//       node sigla.cjs --fps=30   con altri fotogrammi al secondo
//       node sigla.cjs --prove    solo fotografie di controllo, in out/sigla/prove/
//       node sigla.cjs --lungo    rifà solo il video da dieci minuti, dal loop che c'è già
// Richiede Playwright e ffmpeg, come genera.cjs.
'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const radice = path.join(__dirname, '..');
const USCITA = path.join(__dirname, 'out', 'sigla');
const argomenti = process.argv.slice(2);
const opzione = (nome, serie) => {
    const a = argomenti.find((x) => x === '--' + nome || x.startsWith('--' + nome + '='));
    if (!a) return serie;
    return a.includes('=') ? a.split('=')[1] : true;
};
const FPS = Number(opzione('fps', 25));
const PROVE = !!opzione('prove', false);
const SOLO_LUNGO = !!opzione('lungo', false);
const MINUTI_LUNGO = 10;

const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
function servi() {
    return new Promise((fatto) => {
        const server = http.createServer((richiesta, risposta) => {
            const percorso = path.normalize(path.join(radice, decodeURIComponent(richiesta.url.split('?')[0])));
            if (!percorso.startsWith(radice) || !fs.existsSync(percorso) || fs.statSync(percorso).isDirectory()) { risposta.writeHead(404); risposta.end(); return; }
            risposta.writeHead(200, { 'Content-Type': TIPI[path.extname(percorso)] || 'application/octet-stream' });
            fs.createReadStream(percorso).pipe(risposta);
        });
        server.listen(0, '127.0.0.1', () => fatto(server));
    });
}

// un video dai fotogrammi che arrivano uno alla volta, con l'audio muto
function codifica(file, fotogrammi) {
    const durata = (fotogrammi / FPS).toFixed(3);
    const processo = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
        '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
        '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p,setsar=1',
        '-frames:v', String(fotogrammi), '-t', durata, '-aspect', '16:9',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-level', '4.1', '-r', String(FPS),
        // un fotogramma chiave ogni due secondi: chi trasmette puo' attaccare e staccare pulito
        '-g', String(FPS * 2), '-keyint_min', String(FPS * 2), '-sc_threshold', '0', '-bf', '2',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
        '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const finito = new Promise((ok, no) => {
        processo.on('error', no);
        processo.on('close', (codice) => codice === 0 ? ok() : no(new Error('ffmpeg è uscito con codice ' + codice)));
    });
    return {
        scrivi: (dati) => new Promise((ok) => { if (processo.stdin.write(dati)) ok(); else processo.stdin.once('drain', ok); }),
        chiudi: () => { processo.stdin.end(); return finito; }
    };
}

// il giro ripetuto per circa dieci minuti. Alla qualità del loop peserebbe 170 MB: il giro
// si ricodifica una volta più compresso (la differenza non si vede) e poi si ripete così
// com'è; l'audio muto si rifà lungo quanto serve.
function lungo() {
    const loop = path.join(USCITA, 'attesa-loop.mp4');
    const giro = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', loop]).stdout.toString().trim());
    if (!giro) throw new Error('Manca out/sigla/attesa-loop.mp4: prima va generato il loop.');
    const giri = Math.ceil(MINUTI_LUNGO * 60 / giro);
    const leggero = path.join(USCITA, '.giro-leggero.mp4');
    const fai = (args) => { if (spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(args), { stdio: 'inherit' }).status !== 0) throw new Error('Non sono riuscito a fare il video lungo.'); };
    fai(['-i', loop, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-profile:v', 'high', '-level', '4.1',
        '-g', String(FPS * 2), '-keyint_min', String(FPS * 2), '-sc_threshold', '0', '-bf', '2', '-pix_fmt', 'yuv420p',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', leggero]);
    fai(['-stream_loop', String(giri - 1), '-i', leggero, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
        '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
        '-t', String(giri * giro), '-movflags', '+faststart', path.join(USCITA, 'attesa-' + MINUTI_LUNGO + '-minuti.mp4')]);
    fs.unlinkSync(leggero);
    console.log('attesa-%d-minuti.mp4: %d giri, %d secondi', MINUTI_LUNGO, giri, giri * giro);
}

(async () => {
    if (SOLO_LUNGO) { lungo(); return; }
    const { chromium } = require('playwright');
    fs.mkdirSync(path.join(USCITA, 'prove'), { recursive: true });
    const server = await servi();
    const browser = await chromium.launch();
    const contesto = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const pagina = await contesto.newPage();
    pagina.on('pageerror', (e) => { console.error('Errore nella pagina:', e.message); process.exitCode = 1; });
    await pagina.goto('http://127.0.0.1:' + server.address().port + '/grafiche-webinar/sigla.html');
    await pagina.evaluate(async () => {
        const pesi = ['400', '500', '600', '700', '800', '900'];
        await Promise.all(pesi.map((p) => document.fonts.load(p + ' 40px Montserrat')).concat(pesi.map((p) => document.fonts.load(p + ' 40px Inter'))));
        await document.fonts.ready;
    });
    const cdp = await contesto.newCDPSession(pagina);
    const info = await pagina.evaluate(() => ({ giro: window.SIGLA.giro, conto: window.SIGLA.conto, testi: window.SIGLA.testi }));
    const scatta = async (quale, t) => {
        await pagina.evaluate(async ([quale, t]) => {
            window.SIGLA[quale](t);
            await Promise.all([].map.call(document.images, (i) => i.decode().catch(() => {})));
        }, [quale, t]);
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true, captureBeyondViewport: false });
        return Buffer.from(data, 'base64');
    };

    if (PROVE) {
        const tempi = [];
        for (let i = 0; i * 8 < info.giro; i++) tempi.push(['immagini', i * 8 + .3], ['immagini', i * 8 + 6], ['immagini', i * 8 + 7.8]);
        tempi.push(['contoAllaRovescia', 0], ['contoAllaRovescia', .5], ['contoAllaRovescia', 4.6], ['contoAllaRovescia', 9.96]);
        for (const [quale, t] of tempi) fs.writeFileSync(path.join(USCITA, 'prove', quale + '-' + String(t).replace('.', '_') + '.png'), await scatta(quale, t));
        console.log('Fotografie di controllo in out/sigla/prove/ (%d).', tempi.length);
    } else {
        const fai = async (nome, quale, secondi) => {
            const fotogrammi = Math.round(secondi * FPS);
            const video = codifica(path.join(USCITA, nome), fotogrammi);
            for (let f = 0; f < fotogrammi; f++) await video.scrivi(await scatta(quale, f / FPS));
            await video.chiudi();
            console.log('%s: %d secondi, %d fotogrammi', nome, secondi, fotogrammi);
        };
        await fai('attesa-loop.mp4', 'immagini', info.giro);
        await fai('conto-alla-rovescia.mp4', 'contoAllaRovescia', info.conto);
        lungo();
    }
    await browser.close();
    server.close();
    console.log('Immagini della sigla: %s', info.testi.join(' · '));
})().catch((e) => { console.error(e); process.exit(1); });
