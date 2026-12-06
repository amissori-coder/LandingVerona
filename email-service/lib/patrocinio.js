/* ============================================================
   Il patrocinio di Regione Lombardia
   ------------------------------------------------------------
   Concesso dall'Assessore allo Sviluppo economico il 2 dicembre 2026
   per UNA sola iniziativa: «Merito creditizio, crescita e competitività
   delle imprese», Milano, Excelsior Hotel Gallia, 26 febbraio 2027.
   Il marchio va sulle comunicazioni di quella giornata e di nessun'altra:
   per questo tutto passa da patrocinioDi(pagina), che risponde solo per
   le pagine di Milano 2027 (non per il webinar del 10 dicembre, che a
   Milano rimanda ma non e' patrocinato).

   LE REGOLE DEL MARCHIO (lettera di concessione e Brandbook regionale;
   per esteso in assets/README.md):
   - il file e' quello fornito dalla Regione e si puo' solo ingrandire o
     ridurre in proporzione: niente ritagli, filtri, opacita';
   - base minima 76 px (20 mm in stampa);
   - area di rispetto libera su ogni lato pari a 1/4 del quadrato, che e'
     alto quanto tutto il marchio (marchio alto 48 px -> 12 px liberi);
   - preceduto dalla dizione «Con il Patrocinio di» in SF Old Republic:
     qui e' un'immagine (il carattere convertito in tracciati, poi
     rasterizzato), perche' il carattere non si puo' incorporare e
     nessun programma di posta lo avrebbe;
   - su fondo bianco, separato dai marchi privati (Revilaw): nelle mail
     del sito sta in fondo al corpo bianco, lontano dal logo Revilaw della
     testata; nella lettera d'invito, dove Revilaw e' nella firma in fondo,
     sta in cima (testataLettera).

   Nelle mail le immagini sono quelle pubblicate sul sito (assets/):
   i programmi di posta non leggono gli SVG, quindi la dizione e' in PNG.
   Nel PDF dell'invito entrano invece come JPEG su fondo bianco (il PDF
   scritto a mano di lib/pdf-prenotazione.js accetta solo DCTDecode): il
   marchio e' la versione JPG fornita dalla Regione, ridotta a 600 px.
   ============================================================ */

const SITO = 'https://nextgenerationbusiness.it';

const MARCHIO_JPEG = Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8Q' +
    'EBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQ' +
    'EBAQEBAQEBD/wAARCACuAlgDAREAAhEBAxEB/8QAHgABAAEEAwEBAAAAAAAAAAAAAAkBBQcIAwQGAgr/xABcEAABAwMCAwUEBAcI' +
    'DQkIAwABAgMEAAUGBxEIEiEJEzFBURQiYXEyOIG0FUJSdXaRsyMzN2J0gqGyFhcZKDZTVVdkkpSV0hhEVnKTosPR0yQmNDVDwsTw' +
    'ZXPB/8QAHAEBAAIDAQEBAAAAAAAAAAAAAAECAwQFBwYI/8QAPBEBAAEDAwIDBgIHCAIDAAAAAAECAxEEEjEFIQZBURNhcYGRsTOh' +
    'ByIkNELB0RQjJTJSsvDxFXJiguH/2gAMAwEAAhEDEQA/AN6+JXiVxvh7xtt1xhFzyW5pULVag5y8+3QvOkdUtJPn4qPQeZGK7di1' +
    'HvcLrvXbPRbO6rvXPEfzn3fdG1nuu2smqtwdmZfnV0Wy6olMGI8qNEaT5JS0ggEDp1VufU1z67ldfMvG+peJNdr6pm7cnHpHaPo8' +
    'c1bS4rmcJUSepUdyaxzL5u7qpmcy7qLa2noED9VV3NSrU1S5kWxO/wBAfqqJqUm/VLl/BqQPoD9VRvV9rVKv4O8+Wm49pUoben8n' +
    '+ip3J9pUfg5I8Ef0VG89pU+Tbx+SKb076nGq3J235fD4VO5em5Vlx/g7+LTez71Rb0j8UfbUbzeGAgDcJFNxvfPsSR4pFNydyhiI' +
    '/JH6qbk5cSoiR1AqYqJmfJwqY28qtuTFUuJSeWpytE5cferaUFIUUkeBB2IqWSn1hkXTPiN1a0oubE3G8umuxG1Au22a8t+I8nzS' +
    'W1H3fmjYj1q9Fyqie0u70zr3UOl1xVZuTj/TPeJ+X9MSk40G1wxnXfCWsqsQMaWwoR7lb1rCnIj+2/Lv+MgjqlXmPQggdG3ci5GY' +
    'e19E6xZ61pov2+0x2mPSf6ek/wA2SayOwUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgUCgU' +
    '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',
    'base64');
const DIZIONE_JPEG = Buffer.from(
    '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMU' +
    'FRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQU' +
    'FBQUFBQUFBT/wAARCABgBNkDAREAAhEBAxEB/8QAHgABAQEBAAMBAQEBAAAAAAAAAAkIBwUGCgQDAgH/xABcEAABAwMCAwMGBgoM' +
    'CwcFAQABAgMEAAUGBxEIEiEJMUETFDhRYbQiMnF1doEVN0JSV2JydJWzGBkzgpGSoaKxssHRFiMkQ1NWc4W1xNQXY5OUpdLTJTRU' +
    'g/DD/8QAFwEBAQEBAAAAAAAAAAAAAAAAAAIDAf/EABwRAQEAAwEBAQEAAAAAAAAAAAABAhExEiFBUf/aAAwDAQACEQMRAD8AqnQK' +
    'DxuRZJasQssu8Xy5RbRaoiPKPzZryWmmk+tSlEAUGBNd+1os9kkSLXpXYRf321FH2cvKVtRT7W2QQ4se1RR3dxoqYsX55xya46hO' +
    'umdqFdLdHWekayLFvQkfe7shKiPyiSfHeitRx275VesgeW7dLvPuTq/jLmSVuqV8pUTvR1/K25BdLM6h233KZBdbO6Fxn1NqSfWC' +
    'CNqDtmnfHXrfpq835lnlwu8VOwMS/K+yDak/e7u7rSPyVJo5qNs6BdrBjmUOR7VqlaRis9ZCBebYlbsBRPitskuND2grHiSBRNxb' +
    'ys16t+R2qLc7VOjXO2ykB1iXEdS606g9ykqSSCPaKJftoFAoFAoFAoFAoFAoFAoFAoFAoFAoFAoFAoFAoFAoFAoJxdqPrVnul2oe' +
    'FRMQy+8Y3GlWt119q2y1spcWHtgpQSep26UVIy7oZxT6v3zWzT623DUnJZsCZkNvjyIz1ycUh1tcltK0KBPUEEgj20VZFv6Myg5L' +
    'xZZDc8T4btQrxZp79susO0uuxpkVwodaWNtlJUOoNHZ1GP8AZd61/hSyr9KO/wB9F6itXZ+5pftQOF3G73kt3mXy7vyZqXZs54uu' +
    'rCZLiUgqPU7AAD5KIvWjKOFAoFAoFAoJW9o/r9qRpxxHKs+LZvfLBa/sRFe8zt81bTXOor5lcoO252H8FFyfGW/2Xetf4Usq/Sjv' +
    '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' +
    '8Xbeg6Rp/wAKerup0xLFg0/vbySRvJlxjEjp+V17lR9W+9DcbY0A7JhEd9m66uXlElKVBScfsbqghQ9T0ggH1gpbA9i/Cibl/FEs' +
    'cxu1YfYoVlslvj2q0wmwzGhxGw200geCUiiHkqBQKBQKBQKBQKDhHEtwb4FxOQ0P3xh21ZLHaLUW/wBvAD6E94Q4D0dQD9yrqNzy' +
    'qTuaOy6TT1a7NHWXTd+S9aLYznNobJKJVkWC+UeHNHVsvm9iOfb1mi9xnPIdM8wxLm+zmKXuzcvxvshbnmNvl50ijr/ePaW5nl3J' +
    '9gsRvt65/i/Y62PP7/JyJNBpDSPsydYdRJUV6/QI+C2ZxQLkm7OBUkI8SmOglXN+Kso+Wjm4pnw6cJGn/DRbCMbt6pd9ea8nLv0/' +
    'Zct8dCUg7bNo3A+AgAdBvzEb0RbtNvjO4a9Vcz4nc+vVi0+yG72mZMbXHmxLe4406kMtglKgNj1BH1UVL8e/dm7oFqPpvxGG75Th' +
    'F8x+1/YaUz55cIS2m+dSm+VPMRtudj09lC34qfRBQY17UHTTK9UNHsWt+I49ccjnR78l92PbY6nlob83eTzEJHQbqA39ooqJp/sR' +
    'Na/wW5V+i3f7qK3F9qM3/9k=',
    'base64');
const MISURE = { marchio: [600, 174], dizione: [1241, 96] };

const REGIONE_LOMBARDIA = {
    ente: 'Regione Lombardia',
    dizione: 'Con il Patrocinio di',
    mail: {
        // 801 x 232 e 621 x 48 i file; qui le misure a cui si vedono nella mail
        marchio: { url: SITO + '/assets/logo-regione-lombardia.png', larghezza: 166, altezza: 48 },
        dizione: { url: SITO + '/assets/dizione-con-il-patrocinio-di.png', larghezza: 156, altezza: 12 },
        rispetto: 12
    },
    pdf: {
        marchio: { larghezza: MISURE.marchio[0], altezza: MISURE.marchio[1], dati: MARCHIO_JPEG },
        dizione: { larghezza: MISURE.dizione[0], altezza: MISURE.dizione[1], dati: DIZIONE_JPEG }
    }
};

/* Le pagine di Milano 2027: il modulo del sito ("Milano 26 Febbraio 2027 -
   Iscrizione"), gli aderenti, sponsor e relatori. Il webinar no: il suo
   titolo non nomina Milano, e comunque si escludono i webinar. */
function patrocinioDi(pagina) {
    const p = String(pagina || '');
    return (/milano/i.test(p) && /2027/.test(p) && !/webinar/i.test(p)) ? REGIONE_LOMBARDIA : null;
}

function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* Il blocco per le mail: due righe di tabella centrate, la dizione e sotto
   il marchio, con fra le due l'area di rispetto. Misure negli attributi
   (Outlook) e negli stili (gli altri); i testi alternativi dicono la stessa
   cosa a chi blocca le immagini. Nessun collegamento: il marchio non porta
   da nessuna parte. */
function bloccoMail(p, font) {
    const m = p.mail;
    const img = (x, alt, corpo) => '<img src="' + x.url + '" width="' + x.larghezza + '" height="' + x.altezza + '" alt="' + esc(alt) + '" '
        + 'style="display:block;width:' + x.larghezza + 'px;height:' + x.altezza + 'px;max-width:' + x.larghezza + 'px;border:0;margin:0 auto;'
        + 'font-family:' + (font || 'Arial, Helvetica, sans-serif') + ';font-size:' + corpo + 'px;line-height:1.3;color:#231F20;">';
    return '<table role="presentation" align="center" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 auto;">'
        + '<tr><td align="center" style="padding:0 0 ' + m.rispetto + 'px;text-align:center;">' + img(m.dizione, p.dizione, 13) + '</td></tr>'
        + '<tr><td align="center" style="text-align:center;">' + img(m.marchio, p.ente, 15) + '</td></tr>'
        + '</table>';
}

// la riga per la versione in solo testo delle mail
function rigaTesto(p) {
    return p ? p.dizione + ' ' + p.ente : '';
}

/* In cima alla lettera d'invito, come un'intestazione. Nell'invito il marchio
   privato (Revilaw) sta nella firma in fondo: qui il patrocinio va all'altro
   capo, cosi' i due non si toccano. Sotto, una riga sottile e lo spazio che
   lo stacca dalla prima riga della lettera. */
function testataLettera(p, font) {
    if (!p) return '';
    return '<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 20px;">'
        + '<tr><td align="center" style="padding:' + Math.round(p.mail.rispetto / 2) + 'px 0 ' + (p.mail.rispetto + 8) + 'px;border-bottom:1px solid #E2E8F0;text-align:center;">'
        + bloccoMail(p, font)
        + '</td></tr></table>';
}

module.exports = { patrocinioDi, bloccoMail, rigaTesto, testataLettera, REGIONE_LOMBARDIA };
