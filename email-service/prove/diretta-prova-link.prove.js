/* ============================================================
   PROVE - la prova del link della web TV (lib/diretta-prova-link.js)
   ------------------------------------------------------------
       node prove/diretta-prova-link.prove.js

   Niente da installare, niente rete: `fetch` e `lookup` sono finti
   (una piccola web TV in memoria). Esce con 1 se qualcosa e' rosso.

   COSA DIMOSTRANO.
   - HLS: master + media + segmento con il CORS -> ok, con le qualita'
     (1080p, 720p, 480p), la finestra per tornare indietro (somma degli
     #EXTINF), la durata dei segmenti; si manda Origin del nostro sito,
     si prova la qualita' piu' leggera e un segmento con Range piccolo.
     Senza CORS sulla playlist o sul segmento, CORS per un altro sito,
     404, 403, un server che non risponde (timeout), un corpo che non e'
     HLS, una registrazione (VOD), solo HEVC, una sola qualita'.
   - DASH: dynamic con timeShiftBufferDepth e le altezze, static
     (registrazione), manifest non valido, senza CORS.
   - Il player di Azoto (l'unica pagina da incorporare): si puo' ->
     esito ok (la modalita' predefinita non e' un problema: l'avviso sui
     comandi di Azoto e' una riga informativa), anche dal codice che da'
     Azoto e con il salto /player -> /player/ del server vero;
     X-Frame-Options DENY e SAMEORIGIN, CSP frame-ancestors che ci
     include o no (e che vince su X-Frame-Options), non HTML, un flusso
     HLS senza .m3u8, 404, un salto verso un altro sito (il browser lo
     bloccherebbe: 'non-azoto'); il link .m3u8 trovato nella pagina si
     segnala ma NON si propone (va confermato da Azoto); la firma
     dell'evento non si applica al player.
   - Una pagina che non e' il player di Azoto (un'altra web TV, un
     iframe di un altro sito, il codice con un iframe malevolo davanti,
     azotosolutions.com senza cdn., un'altra porta): 'non-azoto' grave,
     e nessuna richiesta parte (nemmeno il DNS).
   - SICUREZZA: http, indirizzo IP privato, nome che si risolve in un
     indirizzo privato (anche uno solo fra tanti, anche IPv6), redirect
     verso un indirizzo privato o verso http, troppi redirect, DNS che
     non risponde, al massimo 256 KB letti; il trasporto vero rifiuta
     gli indirizzi privati anche al momento della connessione.
   - I testi per la web TV contengono il link e il nostro dominio; mai
     la chiave di un link RTMP o una password.
   - Con la firma dell'evento si prova il link firmato (urlProva).
   ============================================================ */
'use strict';
const PL = require('../lib/diretta-prova-link');
const V = require('../lib/diretta-sorgente-video');

let rossi = 0, verdi = 0;
function vero(cond, descrizione, dettaglio) {
    if (cond) verdi++;
    else { rossi++; console.log('ROSSO  ' + descrizione + (dettaglio ? '\n       ' + dettaglio : '')); }
}
const SITO = 'https://nextgenerationbusiness.it';
const CORS = { 'access-control-allow-origin': '*' };

/* ---------- la web TV finta ---------- */
function crea(pagine, dns) {
    const registro = [];
    const risolti = [];
    const fetch = async (url, init) => {
        registro.push({ url: url, headers: Object.assign({}, init && init.headers) });
        const p = pagine[url];
        if (p === 'timeout') {
            return new Promise((_, no) => init.signal.addEventListener('abort', () => no(Object.assign(new Error('interrotta'), { name: 'AbortError' }))));
        }
        if (p === 'rifiuta') throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
        if (!p) return new Response('non trovato', { status: 404 });
        const v = typeof p === 'function' ? p(init) : p;
        return new Response(v.corpo === undefined ? '' : v.corpo, { status: v.stato || 200, headers: v.h || {} });
    };
    const lookup = async host => {
        risolti.push(host);
        const ip = (dns || {})[host] || (/\.(it|com|tv|net)$/.test(host) ? '93.184.216.34' : null);
        if (!ip) throw Object.assign(new Error('getaddrinfo ENOTFOUND ' + host), { code: 'ENOTFOUND' });
        return [].concat(ip).map(a => ({ address: a, family: a.indexOf(':') >= 0 ? 6 : 4 }));
    };
    return { fetch, lookup, registro, risolti };
}
function prova(link, pagine, dns, extra) {
    const w = crea(pagine, dns);
    return PL.provaLink(link, Object.assign({ fetch: w.fetch, lookup: w.lookup, timeoutMs: 300 }, extra || {})).then(r => ({ r, w }));
}
const codici = r => r.problemi.map(p => p.codice).sort().join(',');
const problema = (r, c) => r.problemi.find(p => p.codice === c);

/* ---------- le playlist ---------- */
const BASE = 'https://webtv.esempio.it/live/napoli/';
const MASTER = BASE + 'playlist.m3u8';
function master(varianti) {
    return '#EXTM3U\n#EXT-X-VERSION:3\n' + varianti.map(v => '#EXT-X-STREAM-INF:BANDWIDTH=' + v[1] + ',RESOLUTION=' + v[0] + ',CODECS="' + v[2] + '",FRAME-RATE=25\n' + v[3]).join('\n') + '\n';
}
const TRE = master([
    ['1920x1080', 5000000, 'avc1.640028,mp4a.40.2', '1080p/index.m3u8'],
    ['1280x720', 2800000, 'avc1.4d401f,mp4a.40.2', '720p/index.m3u8'],
    ['854x480', 1200000, 'avc1.4d401e,mp4a.40.2', '480p/index.m3u8']
]);
function media(n, durata, opz) {
    const o = opz || {};
    let s = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:' + durata + '\n#EXT-X-MEDIA-SEQUENCE:1000\n' + (o.tipo ? '#EXT-X-PLAYLIST-TYPE:' + o.tipo + '\n' : '');
    for (let i = 0; i < n; i++) s += '#EXTINF:' + durata.toFixed(3) + ',\nseg' + (1000 + i) + '.ts\n';
    return s + (o.fine ? '#EXT-X-ENDLIST\n' : '');
}
function webtv(opz) {
    const o = opz || {};
    const h = o.corsPlaylist === false ? {} : (o.corsPlaylist || CORS);
    const pagine = {};
    pagine[MASTER] = { corpo: o.master || TRE, h: Object.assign({ 'content-type': 'application/vnd.apple.mpegurl' }, h) };
    ['1080p', '720p', '480p'].forEach(q => {
        pagine[BASE + q + '/index.m3u8'] = { corpo: o.media || media(600, 6), h: Object.assign({ 'content-type': 'application/vnd.apple.mpegurl' }, h) };
        for (let i = 1000; i < 1600; i++) pagine[BASE + q + '/seg' + i + '.ts'] = { stato: 206, corpo: 'x', h: o.corsSegmenti === false ? {} : CORS };
    });
    return pagine;
}

(async () => {
    try {
        /* ================= HLS ================= */
        {
            const { r, w } = await prova(MASTER, webtv());
            vero(r.esito === 'ok' && r.tipo === 'hls' && r.valore === MASTER && r.problemi.length === 0, 'HLS completo con CORS: esito ok', JSON.stringify(r.problemi));
            vero(r.titolo === 'Flusso HLS in diretta, 3 qualità (1080p, 720p, 480p), si può tornare indietro di 60 minuti', 'titolo: «' + r.titolo + '»');
            vero(r.info.diretta === true && r.info.dvrSecondi === 3600 && r.info.durataSegmento === 6 && r.info.corsOk === true && r.info.raggiungibile === true,
                'info: diretta, 3600 s di finestra, segmenti da 6 s, CORS ok ' + JSON.stringify(r.info));
            vero(JSON.stringify(r.info.qualita) === '[{"altezza":1080,"banda":5000000},{"altezza":720,"banda":2800000},{"altezza":480,"banda":1200000}]', 'info.qualita dalla piu\' alta');
            vero(r.info.codec.indexOf('avc1.640028') >= 0 && r.info.codec.indexOf('mp4a.40.2') >= 0, 'info.codec: ' + r.info.codec.join(', '));
            vero(r.righe.some(x => /1080p \(5,0 Mbit\/s\)/.test(x)) && r.righe.some(x => /Segmenti da 6 secondi/.test(x)), 'righe con le qualita\' e i segmenti: ' + JSON.stringify(r.righe));
            vero(r.urlProva === MASTER, 'urlProva: il link stesso (nessuna firma)');
            vero(w.registro.length === 3 && w.registro[1].url === BASE + '480p/index.m3u8', 'tre richieste: master, la qualita\' piu\' leggera (480p), un segmento', w.registro.map(x => x.url).join(' | '));
            vero(w.registro.every(x => x.headers.origin === SITO), 'ogni richiesta porta Origin: ' + SITO);
            vero(w.registro[2].url === BASE + '480p/seg1599.ts' && w.registro[2].headers.range === 'bytes=0-1023', 'il segmento piu\' recente, con Range: bytes=0-1023');
            vero(w.risolti.indexOf('webtv.esempio.it') >= 0, 'il nome del server si risolve (DNS) prima di scaricare');
        }
        {
            const { r } = await prova(MASTER, webtv({ corsPlaylist: false }));
            const p = problema(r, 'cors');
            vero(r.esito === 'avviso' && p && !p.grave && r.info.corsOk === false, 'playlist senza CORS: avviso «cors» (non grave)', JSON.stringify(r.problemi));
            vero(p && /Chrome/.test(p.messaggio) && /Safari/.test(p.messaggio), 'messaggio chiaro: «' + (p && p.messaggio) + '»');
            vero(p && p.testoWebTv.indexOf(MASTER) >= 0 && p.testoWebTv.indexOf('Access-Control-Allow-Origin: ' + SITO) >= 0 && /^Buongiorno/.test(p.testoWebTv),
                'testo per la web TV con il link e il dominio: ' + (p && p.testoWebTv.slice(0, 160)));
            vero(r.urlProva === MASTER, 'con un avviso urlProva resta (la gestione conferma il CORS dal browser)');
        }
        {
            const { r } = await prova(MASTER, webtv({ corsSegmenti: false }));
            const p = problema(r, 'cors-segmenti');
            vero(r.esito === 'avviso' && codici(r) === 'cors-segmenti' && p.testoWebTv.indexOf(SITO) >= 0 && r.info.corsOk === false,
                'playlist con CORS ma segmenti senza: avviso «cors-segmenti»', JSON.stringify(r.problemi));
        }
        {
            const { r } = await prova(MASTER, webtv({ corsPlaylist: { 'access-control-allow-origin': 'https://altro-sito.it' } }));
            vero(codici(r) === 'cors' && /altro-sito\.it/.test(problema(r, 'cors').messaggio), 'CORS per un altro sito: «cors», e il messaggio dice per chi e\'');
        }
        {
            const { r } = await prova(MASTER, webtv({ corsPlaylist: { 'access-control-allow-origin': SITO } }));
            vero(r.esito === 'ok' && r.info.corsOk === true, 'CORS con il nostro dominio preciso: ok');
        }
        {
            const { r } = await prova(MASTER, {});
            const p = problema(r, 'non-trovato');
            vero(r.esito === 'avviso' && p && !p.grave && /404/.test(p.messaggio) && /non è ancora cominciata/.test(p.messaggio), '404: avviso «non-trovato» (prima della diretta e\' normale)', JSON.stringify(r.problemi));
            vero(p && p.testoWebTv.indexOf(MASTER) >= 0 && p.testoWebTv.indexOf(SITO) >= 0, '404: testo per la web TV con il link e il dominio');
            vero(/404/.test(r.titolo) && r.info.raggiungibile === true, 'titolo: «' + r.titolo + '»');
        }
        {
            const pag = {}; pag[MASTER] = { stato: 403, corpo: 'Forbidden' };
            const { r } = await prova(MASTER, pag);
            vero(codici(r) === 'rifiutato' && /403/.test(problema(r, 'rifiutato').messaggio) && /token/.test(problema(r, 'rifiutato').messaggio), '403: «rifiutato» (token, dominio o paese)');
            vero(r.esito === 'avviso' && problema(r, 'rifiutato').testoWebTv.indexOf(MASTER) >= 0, '403: avviso con il testo per la web TV');
        }
        {
            const pag = {}; pag[MASTER] = { stato: 503, corpo: 'guasto' };
            const { r } = await prova(MASTER, pag);
            vero(codici(r) === 'non-risponde' && /503/.test(r.problemi[0].messaggio), '503: «non-risponde» con il codice');
        }
        {
            const pag = {}; pag[MASTER] = 'timeout';
            const t0 = Date.now();
            const { r } = await prova(MASTER, pag);
            vero(codici(r) === 'non-risponde' && /non risponde entro/.test(r.problemi[0].messaggio) && Date.now() - t0 < 2000,
                'server che non risponde: «non-risponde» allo scadere del tempo (' + (Date.now() - t0) + ' ms)', JSON.stringify(r.problemi));
            vero(r.esito === 'avviso' && r.info.raggiungibile === false && r.titolo === 'Il server della web TV non risponde', 'avviso, non raggiungibile, titolo «' + r.titolo + '»');
        }
        {
            // un server che manda la playlist a goccia a goccia, senza mai finire
            const pag = {};
            pag[MASTER] = () => ({
                corpo: new ReadableStream({ async pull(c) { await new Promise(r => setTimeout(r, 50)); c.enqueue(Buffer.from('#EXTM3U\n')); } }),
                h: CORS
            });
            const t0 = Date.now();
            const { r } = await prova(MASTER, pag);
            vero(codici(r) === 'non-risponde' && /non risponde entro/.test(r.problemi[0].messaggio) && Date.now() - t0 < 2000,
                'server che manda i byte a goccia a goccia: la lettura si ferma allo scadere del tempo (' + (Date.now() - t0) + ' ms)', JSON.stringify(r.problemi));
        }
        {
            const pag = {}; pag[MASTER] = 'rifiuta';
            const { r } = await prova(MASTER, pag);
            vero(codici(r) === 'non-risponde' && /ECONNREFUSED/.test(r.problemi[0].messaggio), 'connessione rifiutata: «non-risponde» (' + r.problemi[0].messaggio + ')');
        }
        {
            const pag = {}; pag[MASTER] = { corpo: '<!DOCTYPE html><html><body>Diretta</body></html>', h: Object.assign({ 'content-type': 'text/html' }, CORS) };
            const { r } = await prova(MASTER, pag);
            const p = problema(r, 'non-e-hls');
            vero(r.esito === 'errore' && p && p.grave && /pagina web/.test(p.messaggio) && r.urlProva === '', 'corpo che non e\' HLS (una pagina): «non-e-hls» grave, esito errore, niente urlProva');
        }
        {
            const pag = {}; pag[MASTER] = { corpo: 'ciao', h: CORS };
            const { r } = await prova(MASTER, pag);
            vero(r.esito === 'errore' && /EXTM3U/.test(problema(r, 'non-e-hls').messaggio), 'corpo qualsiasi: «non-e-hls» (manca #EXTM3U)');
        }
        {
            const { r } = await prova(MASTER, webtv({ media: media(450, 6, { tipo: 'VOD', fine: true }) }));
            const p = problema(r, 'registrazione');
            vero(r.esito === 'avviso' && p && !p.grave && r.info.diretta === false && r.info.dvrSecondi === null, 'registrazione (VOD): avviso «registrazione», diretta false');
            vero(/^Registrazione HLS \(non è una diretta\), 3 qualità .*durata 45 minuti$/.test(r.titolo), 'titolo: «' + r.titolo + '»');
        }
        {
            const { r } = await prova(MASTER, webtv({ media: media(100, 6, { fine: true }) }));
            vero(codici(r) === 'registrazione', '#EXT-X-ENDLIST senza PLAYLIST-TYPE: registrazione');
        }
        {
            const { r } = await prova(MASTER, webtv({ media: media(600, 6, { tipo: 'EVENT' }) }));
            vero(r.esito === 'ok' && r.righe.some(x => /EVENT/.test(x)), 'playlist EVENT: diretta, e la riga dice che la finestra cresce');
        }
        {
            const soloHevc = master([['1920x1080', 4000000, 'hvc1.1.6.L120.90,mp4a.40.2', '1080p/index.m3u8'], ['1280x720', 2000000, 'hev1.1.6.L93.90,mp4a.40.2', '720p/index.m3u8']]);
            const { r } = await prova(MASTER, webtv({ master: soloHevc }));
            const p = problema(r, 'solo-hevc');
            vero(r.esito === 'avviso' && p && /H\.264/.test(p.messaggio) && /HEVC/.test(p.testoWebTv), 'solo HEVC: avviso «solo-hevc»', JSON.stringify(r.problemi));
        }
        {
            const misto = master([['1920x1080', 4000000, 'hvc1.1.6.L120.90,mp4a.40.2', '1080p/index.m3u8'], ['1280x720', 2000000, 'avc1.4d401f,mp4a.40.2', '720p/index.m3u8']]);
            const { r, w } = await prova(MASTER, webtv({ master: misto }));
            vero(r.esito === 'ok' && r.righe.some(x => /HEVC/.test(x)) && w.registro[1].url === BASE + '720p/index.m3u8', 'HEVC e H.264 insieme: ok, si prova la qualita\' H.264, una riga lo dice');
        }
        {
            const conAudio = TRE + '#EXT-X-STREAM-INF:BANDWIDTH=64000,CODECS="mp4a.40.2"\naudio/index.m3u8\n';
            const { r } = await prova(MASTER, webtv({ master: conAudio }));
            vero(r.info.qualita.length === 3 && /3 qualità/.test(r.titolo), 'una variante solo audio non conta fra le qualita\'');
        }
        {
            const pag = webtv();
            const solo = BASE + '480p/index.m3u8';
            pag[solo] = { corpo: media(5, 6), h: CORS };
            const { r } = await prova(solo, pag);
            vero(r.esito === 'ok' && r.titolo === 'Flusso HLS in diretta, una sola qualità, non si può tornare indietro', 'una sola qualita\' (playlist media): «' + r.titolo + '»');
            vero(r.righe.some(x => /una sola qualità/.test(x) && /master/.test(x)) && r.info.dvrSecondi === 30, 'riga che consiglia il link «master»; finestra di 30 s');
        }
        {
            const pag = webtv();
            delete pag[BASE + '480p/index.m3u8'];
            const { r } = await prova(MASTER, pag);
            vero(codici(r) === 'non-trovato' && /qualità 480p/.test(r.problemi[0].messaggio) && r.info.diretta === null, 'la playlist di una qualita\' manca: «non-trovato» con la qualita\'');
            vero(/non è stato possibile leggerlo tutto/.test(r.titolo), 'titolo: «' + r.titolo + '»');
        }
        {
            const pag = webtv();
            for (let i = 1000; i < 1600; i++) pag[BASE + '480p/seg' + i + '.ts'] = { stato: 403, h: CORS };
            const { r } = await prova(MASTER, pag);
            vero(codici(r) === 'rifiutato' && /segmento/.test(r.problemi[0].messaggio), 'segmenti che rifiutano (token non propagato): «rifiutato» sul segmento');
        }

        /* ================= DASH ================= */
        const MPD = 'https://dash.webtv.esempio.it/live/napoli/manifest.mpd';
        const mpd = (tipo, extra) => '<?xml version="1.0"?>\n<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="' + tipo + '" ' + (extra || '') + ' profiles="urn:mpeg:dash:profile:isoff-live:2011">\n<Period id="1">\n'
            + '<AdaptationSet mimeType="video/mp4" codecs="avc1.4d401f"><SegmentTemplate timescale="90000" duration="360000" media="v$Number$.m4s"/>\n'
            + '<Representation id="720" width="1280" height="720" bandwidth="2800000"/>\n<Representation id="360" width="640" height="360" bandwidth="800000"/>\n</AdaptationSet>\n'
            + '<AdaptationSet mimeType="audio/mp4" codecs="mp4a.40.2"><Representation id="a" bandwidth="128000"/></AdaptationSet>\n</Period>\n</MPD>\n';
        {
            const pag = {}; pag[MPD] = { corpo: mpd('dynamic', 'timeShiftBufferDepth="PT30M"'), h: Object.assign({ 'content-type': 'application/dash+xml' }, CORS) };
            const { r } = await prova(MPD, pag);
            vero(r.esito === 'ok' && r.tipo === 'dash' && r.titolo === 'Flusso DASH in diretta, 2 qualità (720p, 360p), si può tornare indietro di 30 minuti', 'DASH dynamic: «' + r.titolo + '»', JSON.stringify(r.problemi));
            vero(r.info.diretta === true && r.info.dvrSecondi === 1800 && r.info.durataSegmento === 4 && r.info.corsOk === true
                && JSON.stringify(r.info.qualita) === '[{"altezza":720,"banda":2800000},{"altezza":360,"banda":800000}]' && r.info.codec.join() === 'avc1.4d401f,mp4a.40.2',
            'DASH: finestra 1800 s, segmenti da 4 s, altezze e codec ' + JSON.stringify(r.info));
        }
        {
            const pag = {}; pag[MPD] = { corpo: mpd('static', 'mediaPresentationDuration="PT1H2M"'), h: CORS };
            const { r } = await prova(MPD, pag);
            vero(r.esito === 'avviso' && codici(r) === 'registrazione' && r.info.diretta === false && /durata 62 minuti/.test(r.titolo), 'DASH static: registrazione («' + r.titolo + '»)');
        }
        {
            const pag = {}; pag[MPD] = { corpo: mpd('dynamic'), h: {} };
            const { r } = await prova(MPD, pag);
            vero(codici(r) === 'cors' && r.info.corsOk === false && r.info.dvrSecondi === null && /non si può tornare indietro/.test(r.titolo), 'DASH senza CORS e senza finestra: «cors», niente DVR');
        }
        {
            const pag = {}; pag[MPD] = { corpo: '{"errore":true}', h: CORS };
            const { r } = await prova(MPD, pag);
            vero(r.esito === 'errore' && problema(r, 'non-e-dash') && problema(r, 'non-e-dash').grave, 'manifest non valido: «non-e-dash» grave');
        }
        vero(PL.durataIso('PT1H30M') === 5400 && PL.durataIso('PT59.5S') === 59.5 && PL.durataIso('P1DT1S') === 86401 && PL.durataIso('') === null && PL.durataIso('PT') === null, 'durate ISO 8601 (PT1H30M, PT59.5S, P1DT1S)');

        /* ================= IL PLAYER DI AZOTO ================= */
        const PAGINA = 'https://cdn.azotosolutions.com/cloudtv/livetv91/player';
        const CODICE_AZOTO = "<div class='azoto-player-container'>\n<iframe src='https://cdn.azotosolutions.com/cloudtv/livetv91/player' frameborder='0' scrolling='no' allowfullscreen></iframe>\n</div>\n<script src='https://azotosolutions.com/videojs/azoto-player.js'></script>";
        const html = (h, corpo) => { const p = {}; p[PAGINA] = { corpo: corpo || '<!doctype html><html><body><video></video></body></html>', h: Object.assign({ 'content-type': 'text/html; charset=utf-8' }, h || {}) }; return p; };
        {
            const { r, w } = await prova(PAGINA, html());
            vero(r.esito === 'ok' && r.tipo === 'incorporato' && r.valore === PAGINA && r.info.incorporabile === true && r.problemi.length === 0,
                'player Azoto incorporabile: esito ok, nessun problema (e\' la modalita\' predefinita)', JSON.stringify(r.problemi));
            vero(r.righe.indexOf(V.AVVISO_INCORPORATO) >= 0 && r.righe.indexOf(V.descrizione('incorporato')) >= 0, 'l\'avviso sui comandi di Azoto e\' una riga informativa: ' + JSON.stringify(r.righe));
            vero(r.titolo === 'Player Azoto: si può incorporare nella nostra pagina' && r.urlProva === PAGINA && r.info.raggiungibile === true, 'titolo: «' + r.titolo + '»');
            vero(w.registro.length === 1 && w.registro[0].headers.origin === SITO && /text\/html/.test(w.registro[0].headers.accept), 'una sola richiesta, come la farebbe l\'iframe (Accept text/html, Origin del nostro sito)');
        }
        {
            // il server vero: /player rimanda a /player/, e la pagina ha dentro i link del flusso
            const pag = {};
            pag[PAGINA] = { stato: 301, h: { location: PAGINA + '/' } };
            pag[PAGINA + '/'] = {
                corpo: '<!DOCTYPE html><html><head><title>AzotoSolutions</title></head><body><div id="player"></div><script>var sorgenti = [{ type: "hls", file: "https://load-balancer.azotosolutions.com/cdnedge29/smil:live29.smil/playlist.m3u8" }, { type: "dash", file: "https://load-balancer.azotosolutions.com/cdnedge29/smil:live29.smil/manifest.mpd" }];</script></body></html>',
                h: { 'content-type': 'text/html; charset=UTF-8' }
            };
            const { r, w } = await prova(CODICE_AZOTO, pag);
            vero(r.esito === 'ok' && r.valore === PAGINA && w.registro.length === 2 && r.righe.some(x => /rimanda a https:\/\/cdn\.azotosolutions\.com\/cloudtv\/livetv91\/player\//.test(x)),
                'il codice di Azoto: si prova l\'indirizzo del player, e il salto /player -> /player/ va bene', JSON.stringify(r));
            const riga = r.righe.find(x => /\.m3u8/.test(x) && /load-balancer/.test(x)) || '';
            vero(/fatevelo confermare da Azoto/.test(riga) && !/provalo|meglio/i.test(riga), 'il link .m3u8 dentro la pagina si segnala ma non si propone: va confermato da Azoto («' + riga + '»)');
        }
        for (const [xfo, desc] of [['DENY', 'DENY'], ['SAMEORIGIN', 'SAMEORIGIN'], ['deny', 'deny (minuscolo)'], ['SAMEORIGIN, ALLOWALL', 'valori in conflitto']]) {
            const { r } = await prova(PAGINA, html({ 'x-frame-options': xfo }));
            const p = problema(r, 'non-incorporabile');
            vero(r.esito === 'errore' && p && p.grave && r.info.incorporabile === false && /X-Frame-Options/.test(p.messaggio), 'X-Frame-Options ' + desc + ': «non-incorporabile» grave', JSON.stringify(r.problemi));
            vero(p && p.testoWebTv.indexOf('frame-ancestors ' + SITO) >= 0 && p.testoWebTv.indexOf(PAGINA) >= 0 && r.urlProva === '', 'testo per Azoto con frame-ancestors del nostro dominio e il loro player; niente urlProva');
        }
        {
            const { r } = await prova(PAGINA, html({ 'x-frame-options': 'ALLOW-FROM https://nextgenerationbusiness.it' }));
            vero(r.info.incorporabile === true && r.esito === 'ok', 'X-Frame-Options ALLOW-FROM (ignorato dai browser): incorporabile');
        }
        {
            const { r } = await prova(PAGINA, html({ 'content-security-policy': 'default-src \'self\'; frame-ancestors \'self\' https://nextgenerationbusiness.it', 'x-frame-options': 'DENY' }));
            vero(r.esito === 'ok' && r.info.incorporabile === true && r.righe.some(x => /frame-ancestors/.test(x)), 'CSP frame-ancestors che ci include (e vince su X-Frame-Options DENY): incorporabile');
        }
        {
            const { r } = await prova(PAGINA, html({ 'content-security-policy': 'frame-ancestors \'self\' https://altro-sito.it' }));
            const p = problema(r, 'non-incorporabile');
            vero(r.esito === 'errore' && p && /frame-ancestors 'self' https:\/\/altro-sito\.it/.test(p.messaggio), 'CSP frame-ancestors che non ci include: «non-incorporabile» (' + (p && p.messaggio) + ')');
            vero(r.titolo === 'Il player Azoto non si può incorporare', 'titolo: «' + r.titolo + '»');
        }
        {
            const { r } = await prova(PAGINA, html({ 'content-security-policy': 'frame-ancestors \'none\'' }));
            vero(r.info.incorporabile === false, 'frame-ancestors \'none\': non incorporabile');
        }
        {
            const { r } = await prova(PAGINA, html({ 'content-security-policy': 'frame-ancestors *.nextgenerationbusiness.it' }));
            vero(r.info.incorporabile === false, 'frame-ancestors *.nextgenerationbusiness.it: vale per i sottodomini, non per il dominio stesso');
        }
        {
            const { r: a } = await prova(PAGINA, html({ 'content-security-policy': 'frame-ancestors https:' }));
            const { r: b } = await prova(PAGINA, html({ 'content-security-policy': 'frame-ancestors *' }));
            const { r: c } = await prova(PAGINA, html({ 'content-security-policy': 'frame-ancestors nextgenerationbusiness.it' }));
            vero(a.info.incorporabile && b.info.incorporabile && c.info.incorporabile, 'frame-ancestors https:, * e nextgenerationbusiness.it (senza schema): incorporabile');
        }
        {
            const { r } = await prova(PAGINA, html({ 'content-security-policy': 'frame-ancestors *, frame-ancestors \'self\'' }));
            vero(r.info.incorporabile === false, 'due politiche CSP: valgono tutte e due (la piu\' stretta blocca)');
        }
        {
            const p = {}; p[PAGINA] = { corpo: '{"a":1}', h: { 'content-type': 'application/json' } };
            const { r } = await prova(PAGINA, p);
            vero(r.esito === 'errore' && problema(r, 'non-html') && /application\/json/.test(problema(r, 'non-html').messaggio) && r.titolo === 'Non è la pagina del player Azoto',
                'l\'indirizzo non apre una pagina HTML: «non-html» grave («' + r.titolo + '»)');
        }
        {
            const p = {}; p[PAGINA] = { corpo: '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nx.m3u8\n', h: { 'content-type': 'application/x-mpegurl' } };
            const { r } = await prova(PAGINA, p);
            vero(r.esito === 'errore' && /non finisce con \.m3u8/.test(problema(r, 'non-html').messaggio), 'un flusso HLS senza .m3u8 nel link: lo dice');
        }
        {
            const p = {}; p[PAGINA] = { stato: 404 };
            const { r } = await prova(PAGINA, p);
            vero(r.esito === 'avviso' && codici(r) === 'non-trovato' && /la pagina del player non c'è/.test(r.problemi[0].messaggio) && r.titolo === 'Player Azoto: pagina non trovata (errore 404)',
                'player 404: avviso «non-trovato» con il titolo «' + r.titolo + '»', JSON.stringify(r.problemi));
        }
        {
            const p = {}; p[PAGINA] = 'timeout';
            const { r } = await prova(PAGINA, p);
            vero(r.esito === 'avviso' && codici(r) === 'non-risponde' && r.titolo === 'Player Azoto: non risponde' && /player Azoto/.test(r.problemi[0].messaggio), 'player che non risponde: «' + r.titolo + '»');
        }
        for (const verso of ['https://ladro.example.com/player', 'https://cdn.azotosolutions.com:8443/player', 'https://azotosolutions.com/player']) {
            const p = {}; p[PAGINA] = { stato: 302, h: { location: verso } }; p[verso] = { corpo: '<!doctype html><html></html>', h: { 'content-type': 'text/html' } };
            const { r } = await prova(PAGINA, p);
            const pr = problema(r, 'non-azoto');
            vero(r.esito === 'errore' && pr && pr.grave && /rimanda a un altro sito/.test(pr.messaggio) && r.titolo === 'Il player Azoto rimanda a un altro sito' && r.info.incorporabile === false && r.urlProva === '',
                'il player rimanda a un altro sito (' + verso + '): «non-azoto» grave (il browser bloccherebbe il salto)', JSON.stringify(r.problemi));
        }
        {
            // con la firma dell'evento: il player di Azoto si prova com'e' (la firma e' del flusso)
            const { r, w } = await prova(PAGINA, html(), null, { firma: u => u + '?md5=abc&expires=1800000000' });
            vero(r.esito === 'ok' && r.urlProva === PAGINA && w.registro[0].url === PAGINA && !r.righe.some(x => /firma/.test(x)), 'con la firma dell\'evento il player di Azoto si prova senza firma');
        }

        /* ---------- YouTube: si chiede a oEmbed, mai alla pagina del player ---------- */
        {
            const YT = 'https://youtu.be/dQw4w9WgXcQ';
            const OEMBED = V.oembedYouTube(V.leggi(YT).valore);
            vero(OEMBED === 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
                'l\'indirizzo di oEmbed lo scrive sorgente-video.js, con il solo identificativo del video', OEMBED);
            const p = {};
            p[OEMBED] = { corpo: JSON.stringify({ title: 'Come migliorare il merito creditizio', author_name: 'Revilaw' }), h: { 'content-type': 'application/json' } };
            const { r, w } = await prova(YT, p);
            vero(r.esito === 'ok' && r.tipo === 'incorporato' && /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/.test(r.valore)
                && r.titolo === 'Video YouTube: si può incorporare nella nostra pagina' && r.info.incorporabile === true
                && r.righe.some(x => x === 'Su YouTube: «Come migliorare il merito creditizio», canale Revilaw.')
                && r.righe.some(x => /Non in elenco/.test(x)) && w.registro.length === 1 && w.registro[0].url === OEMBED,
            'YouTube visibile: ok, con titolo e canale, una sola richiesta (a oEmbed)', JSON.stringify(r));
            for (const stato of [401, 403, 404, 400]) {
                const q = {}; q[OEMBED] = { stato: stato, corpo: 'no' };
                const { r: x } = await prova(YT, q);
                const pr = problema(x, 'youtube-non-visibile');
                vero(x.esito === 'avviso' && pr && !pr.grave && x.titolo === 'Il video YouTube non si vede da fuori' && x.info.incorporabile === false
                    && new RegExp('risposta ' + stato).test(pr.messaggio) && /Consenti incorporamento/.test(pr.messaggio),
                'YouTube con ' + stato + ': un avviso (si salva lo stesso: la diretta puo\' essere ancora privata), con il consiglio', JSON.stringify(x.problemi));
            }
            const { r: giu } = await prova(YT, { [OEMBED]: 'rifiuta' });
            vero(giu.esito === 'avviso' && !giu.problemi.some(x => x.grave), 'YouTube che non risponde: un avviso, non un errore', JSON.stringify(giu.problemi));
            const { r: canale, w: wc } = await prova('https://www.youtube.com/@NextGenerationBusiness/live', {});
            vero(canale.esito === 'errore' && canale.titolo === 'Link di YouTube senza un video' && wc.registro.length === 0, 'un canale YouTube: errore, nessuna richiesta', JSON.stringify(canale));
        }

        /* ================= IL PLAYER DI CASTR =================
           (un identificativo finto: quello vero non va mai nel codice) */
        {
            const CASTR = 'https://player.castr.com/live_0a1b2c3d4e5f60718293a4b5c6d7e8f9';
            const VALORE = CASTR + '?autoplay=on';
            const CODICE_CASTR = '<iframe src="' + CASTR + '" width="100%" style="aspect-ratio: 16/9; min-height: 340px;" frameborder="0" scrolling="no" allow="autoplay" allowfullscreen webkitallowfullscreen mozallowfullscreen oallowfullscreen msallowfullscreen></iframe>';
            const pc = (h, corpo) => { const p = {}; p[VALORE] = { corpo: corpo || '<!doctype html><html><body><div id="player"></div></body></html>', h: Object.assign({ 'content-type': 'text/html; charset=utf-8' }, h || {}) }; return p; };
            for (const link of [CASTR, CODICE_CASTR]) {
                const { r, w } = await prova(link, pc());
                vero(r.esito === 'ok' && r.tipo === 'incorporato' && r.valore === VALORE && r.info.incorporabile === true && r.problemi.length === 0
                    && r.titolo === 'Player Castr: si può incorporare nella nostra pagina' && w.registro.length === 1 && w.registro[0].url === VALORE,
                'player Castr (' + (link === CASTR ? 'indirizzo' : 'codice «Embed»') + '): si prova l\'indirizzo ricostruito (autoplay=on), esito ok', JSON.stringify(r));
                vero(r.righe.indexOf(V.messaggio(V.leggi(VALORE))) >= 0 && /Player Castr/.test(V.messaggio(V.leggi(VALORE))), 'la descrizione del player Castr fra le righe: ' + JSON.stringify(r.righe));
            }
            {
                const { r } = await prova(CASTR, pc({ 'content-security-policy': "frame-ancestors 'self' https://castr.com" }));
                const p = problema(r, 'non-incorporabile');
                vero(r.esito === 'errore' && p && p.grave && /Castr lo vieta/.test(p.messaggio) && /nextgenerationbusiness\.it/.test(p.messaggio) && p.testoWebTv === ''
                    && r.titolo === 'Il player Castr non si può incorporare',
                'player Castr limitato ad altri domini: «non-incorporabile» grave, con dove guardare in Castr e senza lettera per la web TV', JSON.stringify(r.problemi));
            }
            {
                const pag = {};
                pag[VALORE] = { stato: 302, h: { location: 'https://castr-player.esempio.com/live_0a1b2c3d4e5f60718293a4b5c6d7e8f9' } };
                pag['https://castr-player.esempio.com/live_0a1b2c3d4e5f60718293a4b5c6d7e8f9'] = { corpo: '<!doctype html><html></html>', h: { 'content-type': 'text/html' } };
                const { r } = await prova(CASTR, pag);
                const p = problema(r, 'non-azoto');
                vero(r.esito === 'errore' && p && /^Il player Castr rimanda a un altro sito \(castr-player\.esempio\.com\)/.test(p.messaggio) && /si incorpora solo player\.castr\.com/.test(p.messaggio) && p.testoWebTv === '',
                    'il player Castr che rimanda a un altro sito: errore, con il nome di Castr', JSON.stringify(r.problemi));
            }
            {
                const { r } = await prova(CASTR, pc({}, '<!doctype html><html><body><script>var src = "https://stream.castr.com/5f0e1d2c/live_0a1b2c3d4e5f60718293a4b5c6d7e8f9/index.fmp4.m3u8";</script></body></html>'));
                const riga = r.righe.find(x => /stream\.castr\.com/.test(x)) || '';
                vero(r.esito === 'ok' && /flusso HLS di Castr/.test(riga) && /«Flusso diretto \(\.m3u8\)»/.test(riga),
                    'un link .m3u8 nella pagina del player Castr: si propone di provarlo come flusso diretto («' + riga + '»)');
            }
            {
                const pag = {};
                pag[VALORE] = 'rifiuta';
                const { r } = await prova(CASTR, pag);
                vero(/^Player Castr: non risponde/.test(r.titolo) && !/Azoto/.test(r.titolo + ' ' + r.problemi.map(x => x.messaggio).join(' ')),
                    'Castr che non risponde: titolo e messaggi dicono Castr, non Azoto — «' + r.titolo + '»', JSON.stringify(r.problemi));
            }
            {
                const pag = {};
                pag[VALORE] = { stato: 404, corpo: 'no', h: { 'content-type': 'text/html' } };
                const { r } = await prova(CASTR, pag);
                vero(/^Player Castr: pagina non trovata/.test(r.titolo), 'Castr 404: «' + r.titolo + '»');
            }
            for (const link of ['https://castr.com/app/live/123', 'https://player.castr.com/', 'https://dashboard.castr.com/live_0a1b2c3d4e5f60718293a4b5c6d7e8f9']) {
                const { r, w } = await prova(link, {});
                const p = problema(r, 'castr');
                vero(r.esito === 'errore' && p && p.grave && /non è il player/.test(p.messaggio) && r.titolo === 'Link di Castr che non è il player' && w.registro.length === 0,
                    'un link di Castr che non e\' il player: «castr» grave, nessuna richiesta: ' + link, JSON.stringify(r));
            }
        }

        /* ================= IL VIDEO DI MUX (solo la differita) =================
           (un identificativo finto: quello vero non va mai nel codice) */
        {
            const MUX = 'https://player.mux.com/ngbDifferMux01';
            const CODICE_MUX = '<iframe src="' + MUX + '?metadata-video-title=Prova" style="width: 100%; border: none; aspect-ratio: 16/9;" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;" allowfullscreen></iframe>';
            const pm = (h, corpo) => {
                const p = {};
                p[MUX] = {
                    corpo: corpo || '<!doctype html><html><body><div id="player"></div><script>var s = "https://stream.mux.com/ngbDifferMux01.m3u8";</script></body></html>',
                    h: Object.assign({ 'content-type': 'text/html; charset=utf-8' }, h || {})
                };
                return p;
            };
            for (const link of [MUX, MUX + '?autoplay=true', CODICE_MUX, 'https://player.mux.com/watch/ngbDifferMux01']) {
                const { r, w } = await prova(link, pm());
                vero(r.esito === 'ok' && r.tipo === 'incorporato' && r.valore === MUX && r.info.incorporabile === true && r.problemi.length === 0
                    && r.titolo === 'Player Mux: si può incorporare nella nostra pagina' && w.registro.length === 1 && w.registro[0].url === MUX
                    && r.righe.indexOf(V.descrizione('mux')) >= 0 && !r.righe.some(x => /\.m3u8|Azoto/.test(x)),
                'il player di un video di Mux (' + link.slice(0, 45) + '): si prova la sua pagina, senza parametri; esito ok, con la descrizione di Mux, senza il link .m3u8 della pagina e senza Azoto', JSON.stringify(r));
            }
            {
                const { r } = await prova(MUX, pm({ 'content-security-policy': "frame-ancestors 'self' https://altro.example" }));
                const p = problema(r, 'non-incorporabile');
                vero(r.esito === 'errore' && p && p.grave && /Mux lo vieta/.test(p.messaggio) && /«public»/.test(p.messaggio) && /nextgenerationbusiness\.it/.test(p.messaggio)
                    && p.testoWebTv === '' && r.titolo === 'Il player Mux non si può incorporare',
                'il player di Mux limitato ad altri domini: «non-incorporabile» grave, con dove guardare in Mux e senza lettera per la web TV', JSON.stringify(r.problemi));
            }
            {
                const pag = {};
                pag[MUX] = { stato: 302, h: { location: 'https://mux-player.esempio.com/ngbDifferMux01' } };
                pag['https://mux-player.esempio.com/ngbDifferMux01'] = { corpo: '<!doctype html><html></html>', h: { 'content-type': 'text/html' } };
                const { r } = await prova(MUX, pag);
                const p = problema(r, 'non-azoto');
                vero(r.esito === 'errore' && p && /^Il player Mux rimanda a un altro sito \(mux-player\.esempio\.com\)/.test(p.messaggio) && /si incorpora solo player\.mux\.com/.test(p.messaggio) && p.testoWebTv === '',
                    'il player di Mux che rimanda a un altro sito: errore, con il nome di Mux e senza lettera', JSON.stringify(r.problemi));
            }
            {
                const pag = {};
                pag[MUX] = { corpo: '#EXTM3U\n#EXT-X-VERSION:3\n', h: { 'content-type': 'application/vnd.apple.mpegurl' } };
                const { r } = await prova(MUX, pag);
                const p = problema(r, 'non-html');
                vero(r.esito === 'errore' && p && p.testoWebTv === '' && r.titolo === 'Non è la pagina del player Mux',
                    'Mux che non risponde con una pagina: «non-html», senza lettera', JSON.stringify(r.problemi));
            }
            {
                const pag = {};
                pag[MUX] = 'rifiuta';
                const { r } = await prova(MUX, pag);
                vero(/^Player Mux: non risponde/.test(r.titolo) && !/Azoto/.test(r.titolo + ' ' + r.problemi.map(x => x.messaggio).join(' ')),
                    'Mux che non risponde: titolo e messaggi dicono Mux, non Azoto — «' + r.titolo + '»', JSON.stringify(r.problemi));
            }
            {
                const pag = {};
                pag[MUX] = { stato: 404, corpo: 'no', h: { 'content-type': 'text/html' } };
                const { r } = await prova(MUX, pag);
                vero(/^Player Mux: pagina non trovata/.test(r.titolo), 'Mux 404: «' + r.titolo + '»');
            }
            for (const link of ['https://dashboard.mux.com/organizations/x', 'https://player.mux.com/', 'https://player.mux.com.ladro.it/ngbDifferMux01']) {
                const { r, w } = await prova(link, pm());
                vero(r.esito === 'errore' && r.problemi.some(x => x.grave) && r.tipo === '' && w.registro.length === 0 && w.risolti.length === 0,
                    'un link di Mux che non e\' il player di un video (o un nome che contiene mux.com): errore, nessuna richiesta ne\' DNS: ' + link, JSON.stringify(r));
            }
        }

        /* ---------- quello che non e' il player di Azoto: rifiutato senza scaricare niente ---------- */
        for (const link of [
            'https://player.webtv.esempio.it/embed/napoli',
            'https://www.webtv-qualunque.com/canale/diretta',
            '<iframe src="https://player.webtv.esempio.it/embed/9?a=1&amp;b=2"></iframe>',
            "<iframe src='https://ladro.example.com/x'></iframe>" + CODICE_AZOTO,
            'https://azotosolutions.com/cloudtv/livetv91/player',
            'https://cdn.azotosolutions.com:8443/cloudtv/livetv91/player',
            'https://cdn.azotosolutions.com.ladro.it/cloudtv/livetv91/player'
        ]) {
            const { r, w } = await prova(link, html());
            const p = problema(r, 'non-azoto');
            vero(r.esito === 'errore' && codici(r) === 'non-azoto' && p.grave && /cdn\.azotosolutions\.com/.test(p.messaggio) && p.testoWebTv === ''
                && r.titolo === 'Non è YouTube né il player di Castr o di Azoto: indirizzo non consentito' && r.tipo === '' && r.urlProva === '' && w.registro.length === 0 && w.risolti.length === 0,
            'non e\' il player di Azoto: «non-azoto» grave, nessuna richiesta ne\' DNS: ' + link.slice(0, 70), JSON.stringify(r));
        }
        for (const [link, codice] of [
            ["<script>alert(1)</script><iframe src='javascript:alert(1)'></iframe>", 'formato'],
            ['<img src=x onerror=alert(1)>', 'formato'],
            ['data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==', 'formato']
        ]) {
            const { r, w } = await prova(link, html());
            vero(r.esito === 'errore' && codici(r) === codice && w.registro.length === 0, 'codice malevolo come link: «' + codice + '», nessuna richiesta: ' + link.slice(0, 60));
        }

        /* ================= SICUREZZA ================= */
        {
            const { r, w } = await prova('http://webtv.esempio.it/live/napoli/playlist.m3u8', webtv());
            const p = problema(r, 'https');
            vero(r.esito === 'errore' && p && p.grave && w.registro.length === 0 && w.risolti.length === 0, 'http: «https» grave, nessuna richiesta partita');
            vero(p && p.testoWebTv.indexOf('http://webtv.esempio.it/live/napoli/playlist.m3u8') >= 0 && p.testoWebTv.indexOf(SITO) >= 0, 'http: testo per la web TV con il link e il dominio');
        }
        for (const ip of ['127.0.0.1', '10.0.0.5', '169.254.169.254', '192.168.1.20', '100.64.1.1', '[::1]', '[fd00::1]', '[::ffff:127.0.0.1]']) {
            const { r, w } = await prova('https://' + ip + '/live/playlist.m3u8', {});
            vero(r.esito === 'errore' && codici(r) === 'non-pubblico' && w.registro.length === 0 && r.urlProva === '', 'indirizzo privato ' + ip + ': «non-pubblico», nessuna richiesta', JSON.stringify(r.problemi));
        }
        {
            const { r, w } = await prova('https://169.254.169.254/latest/meta-data/', {});
            vero(r.esito === 'errore' && codici(r) === 'non-azoto' && w.registro.length === 0 && w.risolti.length === 0, 'i metadati del cloud (169.254.169.254) come pagina: non e\' il player di Azoto, nessuna richiesta');
            const { r: r2, w: w2 } = await prova('https://169.254.169.254/latest/playlist.m3u8', {});
            vero(r2.esito === 'errore' && codici(r2) === 'non-pubblico' && w2.registro.length === 0, 'i metadati del cloud come flusso: «non-pubblico», nessuna richiesta');
        }
        {
            const { r, w } = await prova('https://interno.webtv.esempio.it/live/playlist.m3u8', {}, { 'interno.webtv.esempio.it': '10.0.0.7' });
            vero(r.esito === 'errore' && codici(r) === 'non-pubblico' && w.registro.length === 0, 'nome che si risolve in un indirizzo privato: «non-pubblico», nessuna richiesta');
        }
        {
            const { r, w } = await prova('https://misto.webtv.esempio.it/live/playlist.m3u8', {}, { 'misto.webtv.esempio.it': ['93.184.216.34', '192.168.0.1'] });
            vero(codici(r) === 'non-pubblico' && w.registro.length === 0, 'anche UNO solo fra gli indirizzi privato: «non-pubblico»');
        }
        {
            const { r } = await prova('https://v6.webtv.esempio.it/live/playlist.m3u8', {}, { 'v6.webtv.esempio.it': ['2a00:1450:4002::1', 'fe80::1'] });
            vero(codici(r) === 'non-pubblico', 'IPv6 link-local fra gli indirizzi: «non-pubblico»');
        }
        {
            const pag = webtv();
            const corto = 'https://corto.esempio.it/napoli.m3u8';
            pag[corto] = { stato: 302, h: { location: 'https://interno.esempio.it/live/playlist.m3u8' } };
            pag['https://interno.esempio.it/live/playlist.m3u8'] = { corpo: TRE, h: CORS };
            const { r, w } = await prova(corto, pag, { 'interno.esempio.it': '172.16.5.5' });
            vero(r.esito === 'errore' && codici(r) === 'non-pubblico' && w.registro.length === 1, 'redirect verso un indirizzo privato: «non-pubblico», la seconda richiesta non parte', w.registro.map(x => x.url).join(' | '));
        }
        {
            const pag = {};
            const corto = 'https://corto.esempio.it/napoli.m3u8';
            pag[corto] = { stato: 301, h: { location: 'http://webtv.esempio.it/live/napoli/playlist.m3u8' } };
            const { r, w } = await prova(corto, pag);
            vero(r.esito === 'errore' && codici(r) === 'https' && /redirect/.test(r.problemi[0].messaggio) && w.registro.length === 1, 'redirect verso http: «https» grave');
        }
        {
            const pag = {};
            for (let i = 0; i < 6; i++) pag['https://giro.esempio.it/' + i + '.m3u8'] = { stato: 302, h: { location: '/' + (i + 1) + '.m3u8' } };
            const { r, w } = await prova('https://giro.esempio.it/0.m3u8', pag);
            vero(codici(r) === 'non-risponde' && /troppe volte/.test(r.problemi[0].messaggio) && w.registro.length === 4, 'piu\' di 3 redirect: «non-risponde» (4 richieste in tutto)');
        }
        {
            const pag = webtv();
            const corto = 'https://corto.esempio.it/napoli.m3u8';
            pag[corto] = { stato: 307, h: { location: MASTER } };
            const { r, w } = await prova(corto, pag);
            vero(r.esito === 'ok' && r.righe.some(x => /rimanda a/.test(x)) && w.risolti.indexOf('corto.esempio.it') >= 0 && w.risolti.indexOf('webtv.esempio.it') >= 0,
                'redirect buono: ok, ogni salto ricontrollato (DNS di tutti e due i server)');
        }
        {
            const { r } = await prova('https://inesistente.invalid/live.m3u8', {});
            vero(codici(r) === 'non-risponde' && /DNS/.test(r.problemi[0].messaggio), 'nome che non esiste: «non-risponde» (DNS)');
        }
        {
            const { r } = await prova('rtmp://ingest.webtv.esempio.it/live/CHIAVE-SEGRETA-123', {});
            const p = problema(r, 'rtmp');
            vero(r.esito === 'errore' && p && /HLS/.test(p.testoWebTv) && p.testoWebTv.indexOf('CHIAVE-SEGRETA-123') < 0, 'RTMP: «rtmp» grave, e il testo per la web TV NON ripete la chiave di trasmissione');
        }
        {
            const { r } = await prova('https://mario:Password123@webtv.esempio.it/live.m3u8', {});
            const p = problema(r, 'credenziali');
            vero(r.esito === 'errore' && p && p.testoWebTv.indexOf('Password123') < 0 && JSON.stringify(r).indexOf('Password123') < 0, 'credenziali: «credenziali» grave, la password non compare nella risposta');
        }
        {
            const { r } = await prova('https://cdn.webtv.esempio.it/replica.mp4', {});
            vero(r.esito === 'errore' && codici(r) === 'file' && problema(r, 'file').testoWebTv.indexOf('replica.mp4') >= 0, 'file video: «file» grave, con il testo per la web TV');
        }
        {
            const { r } = await prova('diretta di napoli', {});
            const { r: vuoto } = await prova('', {});
            vero(r.esito === 'errore' && codici(r) === 'formato' && r.problemi[0].testoWebTv === '' && vuoto.esito === 'errore' && vuoto.titolo === 'Nessun link', 'testo qualsiasi e vuoto: «formato»');
        }
        {
            // una playlist enorme: si leggono al massimo 256 KB
            let dati = 0;
            const pag = {};
            pag[MASTER] = () => {
                const pezzo = Buffer.from(('#EXTINF:6.000,\nseg.ts\n').repeat(3000));
                let n = 0;
                return {
                    corpo: new ReadableStream({
                        pull(c) {
                            if (n++ === 0) { c.enqueue(Buffer.from('#EXTM3U\n#EXT-X-TARGETDURATION:6\n')); return; }
                            if (dati > 20 * 1024 * 1024) { c.close(); return; }
                            dati += pezzo.length;
                            c.enqueue(pezzo);
                        }
                    }),
                    h: CORS
                };
            };
            const { r } = await prova(MASTER, pag);
            vero(dati < 1024 * 1024 && r.info.raggiungibile === true, 'playlist enorme: letti ' + Math.round(dati / 1024) + ' KB (al massimo 256 KB, poi si smette)');
        }
        {
            const firmato = MASTER + '?md5=abc&expires=1800000000';
            const pag = webtv();
            pag[firmato] = pag[MASTER];
            delete pag[MASTER];
            const { r, w } = await prova(MASTER, pag, null, { firma: u => u + '?md5=abc&expires=1800000000' });
            vero(r.esito === 'ok' && r.valore === MASTER && r.urlProva === firmato && w.registro[0].url === firmato && r.righe.some(x => /firma/.test(x)),
                'con la firma dell\'evento: si prova il link firmato, urlProva e\' quello firmato, valore quello salvato');
        }
        {
            const pag = {}; pag[MASTER + '?t=1'] = { stato: 403 };
            const { r } = await prova(MASTER, pag, null, { firma: u => u + '?t=1' });
            vero(/chiave segreta/.test(problema(r, 'rifiutato').messaggio), '403 con la firma: il messaggio invita a controllare la chiave e i parametri');
        }

        /* ---------- il trasporto vero (senza rete: rifiuta prima di connettersi) ---------- */
        for (const u of ['https://127.0.0.1:9/x.m3u8', 'https://[::1]:9/x.m3u8', 'https://localhost:9/x.m3u8']) {
            let codice = '';
            try { await PL.fetchSicuro(u, {}); } catch (e) { codice = e.code || e.message; }
            vero(codice === 'NGB_NON_PUBBLICO', 'fetchSicuro rifiuta ' + u + ' anche al momento della connessione (' + codice + ')');
        }
        let http = '';
        try { await PL.fetchSicuro('http://example.com/x', {}); } catch (e) { http = e.message; }
        vero(/https/.test(http), 'fetchSicuro: solo https');

        /* ---------- ogni problema ha il suo messaggio; i gravi sono quelli del contratto ---------- */
        vero(['https', 'formato', 'file', 'rtmp', 'credenziali', 'non-pubblico', 'non-azoto', 'non-incorporabile', 'non-html', 'non-e-hls', 'non-e-dash'].every(c => PL.GRAVI.has(c))
            && ['cors', 'cors-segmenti', 'solo-hevc', 'registrazione', 'non-risponde', 'non-trovato', 'rifiutato'].every(c => !PL.GRAVI.has(c)),
        'problemi gravi (non si salva) e avvisi (si salva dopo conferma) come da contratto');
    } catch (e) {
        rossi++;
        console.log('ROSSO  prova interrotta: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e));
    }
    console.log('\n' + verdi + ' verdi, ' + rossi + ' rossi');
    process.exit(rossi ? 1 : 0);
})();
