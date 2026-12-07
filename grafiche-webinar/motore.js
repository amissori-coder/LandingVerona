/* ============================================================
   IL MOTORE DELLE GRAFICHE DEL WEBINAR
   ------------------------------------------------------------
   Ogni grafica e' una "scena": una scheda animata a tutto schermo
   (1920 x 1080) da inserire nella registrazione, oppure un
   sottopancia con il fondo trasparente da sovrapporre al video.

   Le scene si scrivono nei file di scene/ con NGBGrafiche.scena({...}):
     id       il nome del file (minuscole e trattini)
     cap      il capitolo del webinar: 0 apertura, 1-7, 8 conclusione
     rif      il punto del copione («Domanda 3», «Partecipanti 6»...)
     chi      chi parla: 'M' Miele, 'P' Pizzutelli, 'N' Napolitano
     nome     il titolo della grafica, per l'elenco e la scaletta
     quando   la frase del copione su cui farla entrare
     fai(S)   costruisce la scheda con i pezzi di S (titolo, schede,
              elenco, confronto, flusso, cifre, citazione, chiusa...)

   Il tempo. S.t e' il secondo in cui entra il prossimo pezzo: ogni
   pezzo lo sposta in avanti, cosi' la scheda si compone da sola nell'
   ordine in cui e' scritta. La durata della scena si calcola dalla
   quantita' di testo da leggere (o si fissa con "durata").

   Il movimento e' tutto in animazioni CSS (grafiche.css) piu' pochi
   elementi guidati da qui (contatori, testo che si scrive, cifre che
   scorrono): monta() ferma tutto e vai(t) porta la scena al secondo t.
   Cosi' la pagina di anteprima e il generatore del video (genera.cjs)
   mostrano esattamente la stessa cosa.

   window.NGBGrafiche = {
     scena(def)            registra una scena
     scene()               l'elenco, nell'ordine del copione
     monta(palco, id)      -> { durata, fermo, vai(t) }
   }
   ============================================================ */
(function () {
    'use strict';

    var ICONE = window.NGB_ICONE || {};
    var SCENE = [];
    var PER_ID = {};

    var CAPITOLI = [
        { n: 0, titolo: 'Apertura', breve: '' },
        { n: 1, titolo: 'Breve premessa sul merito creditizio', breve: 'Il merito creditizio' },
        { n: 2, titolo: 'Adeguati assetti nella pratica', breve: 'Adeguati assetti nella pratica' },
        { n: 3, titolo: 'Continuità e raccordo con la revisione', breve: 'Continuità e revisione' },
        { n: 4, titolo: 'Bilancio e revisione legale', breve: 'Bilancio e revisione legale' },
        { n: 5, titolo: 'Costi, impegno e tempi', breve: 'Costi, impegno e tempi' },
        { n: 6, titolo: 'Chiusura operativa', breve: 'Chiusura operativa' },
        { n: 7, titolo: 'Le domande dei partecipanti', breve: 'Le domande dei partecipanti' },
        { n: 8, titolo: 'Conclusione', breve: 'Conclusione' }
    ];
    var RELATORI = {
        M: { nome: 'Sergio Miele', ruolo: 'Responsabile marketing e comunicazione Revilaw' },
        P: { nome: 'Stefano Pizzutelli', ruolo: 'Presidente del Comitato Scientifico Revilaw' },
        N: { nome: 'Vincenzo A. Napolitano', ruolo: 'Equity partner Revilaw' }
    };
    var LOGO = '../assets/logo-revilaw-bianco.png';

    // ------------------------------------------------------------ i testi
    function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function sec(n) { return (Math.round(n * 100) / 100) + 's'; }

    // *parole* in azzurro, _parole_ evidenziate, ~parole~ barrate, ^parole^ in neretto, | a capo
    var SEGNI = { '*': 'em', '_': 'u', '~': 's', '^': 'b' };
    function pezzi(testo) {
        var esito = [];
        String(testo).split(/(\*[^*]+\*|_[^_]+_|~[^~]+~|\^[^^]+\^)/).forEach(function (p) {
            if (!p) return;
            var tag = p.length > 2 && SEGNI[p.charAt(0)] && p.charAt(p.length - 1) === p.charAt(0) ? SEGNI[p.charAt(0)] : '';
            esito.push({ tag: tag, testo: tag ? p.slice(1, -1) : p });
        });
        return esito;
    }
    // le righe di un titolo: un segno che attraversa l'a capo vale per ogni riga
    function righe(testo) {
        var esito = [''];
        pezzi(testo).forEach(function (p) {
            var segno = '';
            for (var k in SEGNI) if (SEGNI[k] === p.tag) segno = k;
            p.testo.split('|').forEach(function (frammento, i) {
                if (i) esito.push('');
                if (frammento) esito[esito.length - 1] += segno + frammento + segno;
            });
        });
        return esito;
    }
    // il testo con i suoi segni; du e' il secondo in cui parte l'evidenziatore (o la barra)
    function fmt(testo, du) {
        return pezzi(testo).map(function (p) {
            var dentro = esc(p.testo).replace(/\|/g, '<br>');
            if (!p.tag) return dentro;
            var stile = (p.tag === 'u' || p.tag === 's') && du != null ? ' style="--du:' + sec(du) + '"' : '';
            return '<' + p.tag + stile + '>' + dentro + '</' + p.tag + '>';
        }).join('');
    }
    // lo stesso testo, una parola alla volta: ogni parola entra "passo" secondi dopo la precedente
    function parole(testo, da, passo) {
        var t = da, html = '';
        pezzi(testo).forEach(function (p) {
            var dentro = p.testo.split(/(\s+|\|)/).map(function (w) {
                if (w === '|') return '<br>';
                if (!w || /^\s+$/.test(w)) return w ? ' ' : '';
                var s = '<span class="parola" style="--d:' + sec(t) + '">' + esc(w) + '</span>';
                t += passo;
                return s;
            }).join('');
            if (!p.tag) { html += dentro; return; }
            var stile = p.tag === 'u' || p.tag === 's' ? ' style="--du:' + sec(t + .15) + '"' : '';
            html += '<' + p.tag + stile + '>' + dentro + '</' + p.tag + '>';
        });
        return { html: html, fine: t };
    }
    function icona(nome, t, classe) {
        if (!ICONE[nome]) throw new Error('Icona mancante: ' + nome + ' (aggiungerla in prepara-risorse.cjs)');
        return '<svg class="icona' + (classe ? ' ' + classe : '') + '" viewBox="0 0 24 24" style="--d:' + sec(t || 0) + '">' + ICONE[nome] + '</svg>';
    }
    // i numeri all'italiana: 900.000 e 3,5
    function numero(v, dec) {
        var s = Math.abs(v).toFixed(dec || 0).split('.');
        s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        return (v < 0 ? '−' : '') + s[0] + (s[1] ? ',' + s[1] : '');
    }

    // un caso che non cambia mai: stesse particelle e stesse cifre a ogni generazione
    function caso(seme) {
        var a = seme >>> 0;
        return function () {
            a |= 0; a = a + 0x6D2B79F5 | 0;
            var t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    function impronta(testo) {
        var h = 2166136261;
        for (var i = 0; i < testo.length; i++) { h ^= testo.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }

    // ------------------------------------------------------------- il fondo
    // Le particelle dipendono solo da dove stanno gli anelli (centro, destra...): cosi' il
    // generatore fa il fondo una volta per posizione e lo riusa per tutte le schede.
    function fondo(posizione) {
        var c = caso(impronta('fondo-' + posizione));
        var particelle = '';
        for (var i = 0; i < 34; i++) {
            var lato = 2 + c() * 5;
            var durata = 9 + c() * 12;
            particelle += '<i style="left:' + Math.round(c() * 1920) + 'px;top:' + Math.round(120 + c() * 1080) + 'px;width:' + lato.toFixed(1) +
                'px;height:' + lato.toFixed(1) + 'px;--o:' + (.12 + c() * .42).toFixed(2) + ';--dx:' + Math.round(-60 + c() * 120) +
                'px;animation-duration:' + durata.toFixed(1) + 's;animation-delay:' + (-c() * durata).toFixed(1) + 's"></i>';
        }
        return '<div class="fondo">' +
            '<div class="fondo-base"></div>' +
            '<div class="fondo-aurora a1"></div><div class="fondo-aurora a2"></div><div class="fondo-aurora a3"></div>' +
            '<div class="fondo-punti"></div>' +
            '<svg class="fondo-anelli" viewBox="0 0 1800 1800">' +
            '<defs>' +
            '<linearGradient id="ngbArco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9DAF7" stop-opacity="0"/><stop offset=".5" stop-color="#B9DAF7" stop-opacity=".9"/><stop offset="1" stop-color="#6FD6C4" stop-opacity="0"/></linearGradient>' +
            '<linearGradient id="ngbNumero" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B9DAF7"/><stop offset=".6" stop-color="#7DB8EE"/><stop offset="1" stop-color="#6FD6C4"/></linearGradient>' +
            '</defs>' +
            '<circle class="an1" cx="900" cy="900" r="330"/><circle class="an2" cx="900" cy="900" r="470"/>' +
            '<circle class="an3" cx="900" cy="900" r="620"/><circle class="an4" cx="900" cy="900" r="800"/>' +
            '<circle class="arco" cx="900" cy="900" r="470"/>' +
            '</svg>' +
            '<div class="fondo-marchio"></div>' +
            '<div class="fondo-particelle">' + particelle + '</div>' +
            '<div class="fondo-luce"></div><div class="fondo-grana"></div><div class="fondo-vignetta"></div>' +
            '</div>';
    }

    // ---------------------------------------------- il contesto di una scena (S)
    function Contesto(def, contenuto) {
        this.def = def;
        this.t = .55;
        this.dove = contenuto;
        this.contenuto = contenuto;
        this.guidati = [];
        this.fondo = 'destra';
        this.cornice = 'piena';
        this.durata = def.durata || null;
        this.icona = icona;
        this.fmt = fmt;
        this.numero = numero;
        this.esc = esc;
    }
    Contesto.prototype = {
        // --- il tempo
        at: function (dt) { return sec(this.t + (dt || 0)); },
        // l'attributo style con il ritardo: <div class="a-sali" ${S.d(.2)}>
        d: function (dt, altro) { return 'style="--d:' + this.at(dt) + (altro ? ';' + altro : '') + '"'; },
        passa: function (dt) { this.t += dt; return this; },
        ora: function (t) { this.t = t; return this; },

        // --- i pezzi liberi
        html: function (testo, dove) {
            var modello = document.createElement('template');
            modello.innerHTML = String(testo).trim();
            var primo = modello.content.firstElementChild;
            (dove || this.dove).appendChild(modello.content);
            return primo;
        },
        dentro: function (elemento, costruisci) {
            var prima = this.dove;
            this.dove = elemento;
            costruisci.call(this, this);
            this.dove = prima;
            return this;
        },
        centro: function () { this.contenuto.classList.add('centro'); return this; },
        alto: function () { this.contenuto.classList.add('alto'); return this; },
        spazio: function (px) { this.html('<div style="height:' + px + 'px"></div>'); return this; },
        // due o piu' colonne: S.colonne('1fr 620px', function (S) {...}, function (S) {...})
        colonne: function (misure) {
            var griglia = this.html('<div class="colonne" style="grid-template-columns:' + misure + '"></div>');
            for (var i = 1; i < arguments.length; i++) {
                if (typeof arguments[i] !== 'function') continue;
                var colonna = this.html('<div class="colonna"></div>', griglia);
                this.dentro(colonna, arguments[i]);
            }
            return griglia;
        },

        // --- i testi
        occhiello: function (testo) {
            this.html('<div class="occhiello"><i class="a-riga" ' + this.d() + '></i><span class="a-sx" ' + this.d(.1) + '>' + fmt(testo) + '</span></div>');
            this.t += .25;
            return this;
        },
        // il titolo entra riga per riga da dietro una maschera; le righe si separano con |
        titolo: function (testo, opz) {
            opz = opz || {};
            var io = this, t = this.t, passo = opz.passo || .13;
            var linee = righe(testo).map(function (riga, i) {
                return '<span class="riga"><span class="a-maschera" style="--d:' + sec(t + i * passo) + '">' + fmt(riga, t + i * passo + .7) + '</span></span>';
            });
            var el = this.html('<h1 class="titolo ' + (opz.taglia || '') + (opz.classe ? ' ' + opz.classe : '') + '">' + linee.join('') + '</h1>');
            this.t += linee.length * passo + .45;
            return el;
        },
        sotto: function (testo, opz) {
            opz = opz || {};
            var el = this.html('<p class="sotto a-sali ' + (opz.classe || '') + '" ' + this.d() + '>' + fmt(testo, this.t + .8) + '</p>');
            this.t += .5;
            return el;
        },
        // una frase che entra una parola alla volta
        frase: function (testo, opz) {
            opz = opz || {};
            var p = parole(testo, this.t, opz.passo || .07);
            var el = this.html('<p class="' + (opz.classe || 'frase') + '">' + p.html + '</p>');
            this.t = p.fine + .3;
            return el;
        },
        citazione: function (testo, opz) {
            opz = opz || {};
            var html = '<div class="citazione">';
            if (opz.virgolette !== false) html += '<div class="virgolette a-sali" ' + this.d() + '>“</div>';
            this.t += opz.virgolette !== false ? .3 : 0;
            var p = parole(testo, this.t, opz.passo || .085);
            html += '<p class="citazione-testo ' + (opz.taglia || '') + '">' + p.html + '</p>';
            this.t = p.fine + .2;
            if (opz.chi) {
                html += '<div class="citazione-chi"><i class="a-riga" ' + this.d() + '></i><span class="a-sx" ' + this.d(.15) + '>' + fmt(opz.chi) + '</span></div>';
                this.t += .5;
            }
            html += '</div>';
            return this.html(html);
        },
        // la frase che chiude la scheda
        chiusa: function (testo, opz) {
            opz = opz || {};
            var simbolo = opz.icona === false ? '' : icona(opz.icona || 'arrow-right', this.t + .15);
            var el = this.html('<div class="chiusa a-sali ' + (opz.banda ? 'banda ' : '') + (opz.classe || '') + '" ' + this.d() + '>' + simbolo + '<p>' + fmt(testo, this.t + .7) + '</p></div>');
            this.t += .8;
            return el;
        },
        pillole: function (lista, opz) {
            opz = opz || {};
            var io = this, passo = opz.passo || .12;
            var html = lista.map(function (p, i) {
                if (typeof p === 'string') p = { t: p };
                return '<span class="pillola a-pop ' + (opz.taglia || '') + ' ' + (p.colore || opz.colore || '') + '" style="--d:' + sec(io.t + i * passo) + '">' +
                    (p.icona ? icona(p.icona, io.t + i * passo + .1) : '') + fmt(p.t) + '</span>';
            }).join('');
            var el = this.html('<div class="pillole ' + (opz.classe || '') + '">' + html + '</div>');
            this.t += lista.length * passo + .35;
            return el;
        },

        // --- le schede di vetro
        schede: function (lista, opz) {
            opz = opz || {};
            var io = this, passo = opz.passo || .22;
            var html = lista.map(function (s, i) {
                var t = io.t + i * passo;
                return '<div class="scheda vetro ' + (opz.entra || 'a-sali') + ' ' + (s.colore || '') + '" style="--d:' + sec(t) + '">' +
                    (s.numero ? '<div class="scheda-numero">' + esc(s.numero) + '</div>' : '') +
                    (s.icona ? '<div class="tondo ' + (s.colore || '') + '">' + icona(s.icona, t + .3) + '</div>' : '') +
                    (s.etichetta ? '<div class="scheda-etichetta">' + fmt(s.etichetta) + '</div>' : '') +
                    (s.titolo ? '<div class="scheda-titolo">' + fmt(s.titolo, t + .9) + '</div>' : '') +
                    (s.testo ? '<p class="scheda-testo">' + fmt(s.testo, t + 1.1) + '</p>' : '') +
                    (s.fondo ? '<div class="scheda-fondo">' + fmt(s.fondo) + '</div>' : '') +
                    '</div>';
            }).join('');
            var el = this.html('<div class="schede n' + (opz.colonne || lista.length) + ' ' + (opz.classe || '') + '">' + html + '</div>');
            this.t += lista.length * passo + .5;
            return el;
        },
        // un elenco: numeri (di serie), spunte o un'icona per voce
        elenco: function (lista, opz) {
            opz = opz || {};
            var io = this, passo = opz.passo || .3;
            var html = lista.map(function (v, i) {
                if (typeof v === 'string') v = { t: v };
                var t = io.t + i * passo;
                var segno = v.icona || opz.icona
                    ? '<span class="voce-i">' + icona(v.icona || opz.icona, t + .15) + '</span>'
                    : '<b class="voce-n">' + (opz.da != null ? opz.da + i : i + 1) + '</b>';
                return '<li class="voce a-sali ' + (v.colore || opz.colore || '') + '" style="--d:' + sec(t) + '">' + segno +
                    '<div><div class="voce-t">' + fmt(v.t, t + .8) + '</div>' + (v.s ? '<div class="voce-s">' + fmt(v.s, t + 1) + '</div>' : '') + '</div></li>';
            }).join('');
            var el = this.html('<ol class="elenco ' + (opz.fitto ? 'fitto ' : '') + (opz.due ? 'due ' : '') + (opz.classe || '') + '">' + html + '</ol>');
            this.t += lista.length * passo + .4;
            return el;
        },
        // due riquadri a confronto, con un segno al centro («vs», una freccia...)
        confronto: function (sx, dx, opz) {
            opz = opz || {};
            var io = this;
            function lato(l, entra, t) {
                return '<div class="lato vetro ' + (l.tipo || 'blu') + ' ' + entra + '" style="--d:' + sec(t) + '">' +
                    (l.etichetta ? '<div class="lato-testa">' + (l.icona ? icona(l.icona, t + .3) : '') + '<span>' + fmt(l.etichetta) + '</span></div>' : '') +
                    (l.titolo ? '<div class="lato-titolo">' + fmt(l.titolo, t + 1) + '</div>' : '') +
                    (l.testo ? '<p class="lato-testo">' + fmt(l.testo, t + 1.1) + '</p>' : '') +
                    (l.voci ? '<ul class="lato-voci">' + l.voci.map(function (v, i) {
                        return '<li class="a-sali" style="--d:' + sec(t + .45 + i * .16) + '">' + fmt(v, t + 1.2 + i * .16) + '</li>';
                    }).join('') + '</ul>' : '') +
                    '</div>';
            }
            var attesa = opz.attesa != null ? opz.attesa : 1.1;
            var centro = opz.centro === undefined ? 'VS' : opz.centro;
            var segno = ICONE[centro] ? icona(centro, io.t + attesa * .5 + .2) : esc(centro);
            var el = this.html('<div class="confronto ' + (opz.classe || '') + '">' +
                lato(sx, 'a-sx', io.t) +
                '<div class="contro" style="--d:' + sec(io.t + .2) + '">' + (centro ? '<span class="a-pop" style="--d:' + sec(io.t + attesa * .5) + '">' + segno + '</span>' : '') + '</div>' +
                lato(dx, 'a-dx', io.t + attesa) +
                '</div>');
            var voci = Math.max((sx.voci || []).length, (dx.voci || []).length);
            this.t += attesa + .7 + voci * .16;
            return el;
        },
        // una catena di passaggi collegati da frecce
        flusso: function (nodi, opz) {
            opz = opz || {};
            var io = this, passo = opz.passo || .55, html = '';
            nodi.forEach(function (n, i) {
                var t = io.t + i * passo;
                if (i) html += '<div class="freccia ' + (opz.taglia === 'p' ? 'p' : '') + ' ' + (n.coloreFreccia || '') + '" style="--d:' + sec(t - passo * .55) + '"><i class="a-riga" style="--d:' + sec(t - passo * .55) + '"></i>' + (opz.corsa === false ? '' : '<b></b>') + '</div>';
                html += '<div class="nodo a-sali ' + (n.colore || '') + '" style="--d:' + sec(t) + (opz.larghezza ? ';width:' + opz.larghezza + 'px' : '') + '">' +
                    '<div class="tondo ' + (opz.taglia === 'p' ? '' : 'g') + ' ' + (n.colore || '') + '">' + icona(n.icona, t + .25) + '</div>' +
                    '<div class="nodo-t">' + fmt(n.titolo, t + .9) + '</div>' + (n.testo ? '<div class="nodo-s">' + fmt(n.testo, t + 1.1) + '</div>' : '') +
                    '</div>';
            });
            var el = this.html('<div class="flusso ' + (opz.classe || '') + '">' + html + '</div>');
            this.t += nodi.length * passo + .5;
            return el;
        },
        // un contatore che sale (o scende) da "da" ad "a": restituisce l'HTML
        conta: function (da, a, opz) {
            opz = opz || {};
            return '<span data-conta="' + [da, a, this.t + (opz.dt || 0), opz.durata || 1.6, opz.dec || 0].join(';') + '"' +
                (opz.pre ? ' data-pre="' + esc(opz.pre) + '"' : '') + (opz.post ? ' data-post="' + esc(opz.post) + '"' : '') + '>' +
                esc((opz.pre || '') + numero(a, opz.dec || 0) + (opz.post || '')) + '</span>';
        },
        // le grandi cifre
        cifre: function (lista, opz) {
            opz = opz || {};
            var io = this, passo = opz.passo || .28;
            var html = lista.map(function (c, i) {
                var t = io.t + i * passo;
                var io2 = Object.create(io); io2.t = t + .2;
                var n = c.testoFisso != null ? esc(c.testoFisso) : io2.conta(c.da || 0, c.a, { dec: c.dec, pre: c.pre, post: c.post, durata: c.durata });
                return '<div class="cifra vetro a-sali ' + (c.colore || '') + '" style="--d:' + sec(t) + '">' +
                    (c.etichetta ? '<div class="scheda-etichetta">' + fmt(c.etichetta) + '</div>' : '') +
                    '<div class="cifra-n">' + n + (c.unita ? '<small>' + esc(c.unita) + '</small>' : '') + '</div>' +
                    (c.titolo ? '<div class="cifra-t">' + fmt(c.titolo, t + 1) + '</div>' : '') +
                    (c.testo ? '<div class="cifra-s">' + fmt(c.testo, t + 1.2) + '</div>' : '') + '</div>';
            }).join('');
            var el = this.html('<div class="cifre n' + (opz.colonne || lista.length) + ' ' + (opz.classe || '') + '">' + html + '</div>');
            this.t += lista.length * passo + 1.2;
            return el;
        }
    };

    // l'apertura di un capitolo: il numero che si disegna, il titolo, i sette passi
    Contesto.prototype.capitolo = function (n, titolo, sotto) {
        this.cornice = 'logo';
        this.fondo = 'sinistra';
        var passi = '';
        for (var i = 1; i <= 7; i++) {
            passi += '<span class="a-pop ' + (i < n ? 'fatto' : i === n ? 'ora' : '') + '" style="--d:' + sec(1.5 + i * .07) + '"></span>';
        }
        var el = this.html('<div class="capitolo"><div class="capitolo-numero"><i class="v-gira"></i><span class="riga"><b class="a-maschera" style="--d:.35s;--t:1.5s">' + n + '</b></span></div><div class="capitolo-testo"></div></div>');
        this.dentro(el.querySelector('.capitolo-testo'), function (S) {
            S.t = .9;
            S.occhiello('Capitolo ' + n + ' di 7');
            S.titolo(titolo, { taglia: 'l' });
            if (sotto) S.sotto(sotto);
            S.html('<div class="capitolo-passi">' + passi + '</div>');
            S.t += .6;
        });
        return el;
    };

    // la domanda di un partecipante: la cartina con la sua citta', il nome, la domanda
    Contesto.prototype.domanda = function (nome, citta, testo, opz) {
        opz = opz || {};
        var I = window.NGB_ITALIA, p = I.citta[citta];
        if (!p) throw new Error('Città senza posizione: ' + citta + ' (aggiungerla in prepara-risorse.cjs)');
        this.fondo = 'sinistra';
        var el = this.html('<div class="domanda">' +
            '<svg class="cartina" viewBox="0 0 ' + I.larghezza + ' ' + I.altezza + '">' +
            '<path class="terra" pathLength="1" d="' + I.tracciato + '"/>' +
            '<circle class="onda" cx="' + p[0] + '" cy="' + p[1] + '" r="13" style="--d:2.3s"/>' +
            '<circle class="onda" cx="' + p[0] + '" cy="' + p[1] + '" r="13" style="--d:3.5s"/>' +
            '<circle class="alone" cx="' + p[0] + '" cy="' + p[1] + '" r="24" style="--d:2.1s"/>' +
            '<circle class="punto" cx="' + p[0] + '" cy="' + p[1] + '" r="10" style="--d:2s"/>' +
            '</svg><div class="domanda-colonna"></div></div>');
        this.dentro(el.querySelector('.domanda-colonna'), function (S) {
            S.t = .8;
            S.occhiello('La domanda di');
            S.html('<div class="domanda-nome"><span class="riga" style="display:block;overflow:hidden;padding:.05em 0 .12em"><span class="a-maschera" ' + S.d() + '>' + esc(nome) + '</span></span></div>');
            S.t += .35;
            S.html('<div class="domanda-da a-sx" ' + S.d() + '>' + icona('map-pin', S.t + .2) + '<span>da ' + esc(citta.replace(/'/g, '\u2019')) + '</span></div>');
            S.t += .7;
            var pr = parole('«' + testo + '»', S.t + .3, .06);
            S.html('<p class="domanda-testo ' + (opz.taglia || '') + '" ' + S.d() + '>' + pr.html + '</p>');
            S.t = pr.fine + .3;
        });
        return el;
    };

    // un'equazione: riquadri alternati a segni ('minus', 'equal', 'arrow-right'...)
    Contesto.prototype.equazione = function (termini, opz) {
        opz = opz || {};
        var io = this, passo = opz.passo || .45, html = '';
        termini.forEach(function (x, i) {
            var t = io.t + i * passo;
            if (typeof x === 'string') { html += '<div class="segno a-pop" style="--d:' + sec(t) + '">' + icona(x, t + .1) + '</div>'; return; }
            html += '<div class="termine vetro a-sali ' + (x.colore || '') + '" style="--d:' + sec(t) + (x.largo ? ';flex-grow:' + x.largo : '') + '">' +
                (x.icona ? '<div class="tondo ' + (x.colore || '') + '">' + icona(x.icona, t + .25) + '</div>' : '') +
                (x.etichetta ? '<div class="scheda-etichetta">' + fmt(x.etichetta) + '</div>' : '') +
                '<b>' + fmt(x.t, t + .9) + '</b>' + (x.s ? '<span>' + fmt(x.s, t + 1.1) + '</span>' : '') + '</div>';
        });
        var el = this.html('<div class="equazione ' + (opz.classe || '') + '">' + html + '</div>');
        this.t += termini.length * passo + .5;
        return el;
    };
    // un riquadro di vetro con un titolo e un elenco dentro
    Contesto.prototype.riquadro = function (titolo, simbolo, costruisci, opz) {
        opz = opz || {};
        var el = this.html('<div class="riquadro vetro ' + (opz.entra || 'a-sali') + ' ' + (opz.colore || '') + '" ' + this.d() + '>' +
            '<div class="riquadro-titolo">' + (simbolo ? icona(simbolo, this.t + .25) : '') + '<span>' + fmt(titolo) + '</span></div></div>');
        this.t += .3;
        this.dentro(el, costruisci);
        return el;
    };

    // un anello a spicchi con un numero che sale al centro: S.anello(12, 'mesi')
    Contesto.prototype.anello = function (n, unita, opz) {
        opz = opz || {};
        var N = opz.spicchi || 12, r = 170, spicchi = '', passo = opz.passo || .22;
        for (var i = 0; i < N; i++) {
            var a0 = (i * 360 / N - 90 + 2.2) * Math.PI / 180, a1 = ((i + 1) * 360 / N - 90 - 2.2) * Math.PI / 180;
            spicchi += '<path class="spicchio" style="--d:' + this.at(.4 + i * passo) + '" d="M' + (200 + r * Math.cos(a0)).toFixed(1) + ' ' + (200 + r * Math.sin(a0)).toFixed(1) +
                ' A ' + r + ' ' + r + ' 0 0 1 ' + (200 + r * Math.cos(a1)).toFixed(1) + ' ' + (200 + r * Math.sin(a1)).toFixed(1) + '"/>';
        }
        var el = this.html('<svg class="anello a-zoom ' + (opz.classe || '') + '" ' + this.d() + ' viewBox="0 0 400 400"><circle class="binario12" cx="200" cy="200" r="170"/>' + spicchi +
            '<text x="200" y="222" text-anchor="middle" font-size="150" font-weight="900" letter-spacing="-6">' +
            '<tspan data-conta="' + [opz.da || 0, n, this.t + .4, N * passo, 0].join(';') + '">' + n + '</tspan></text>' +
            '<text x="200" y="278" text-anchor="middle" font-size="34" font-weight="700" fill="#B9DAF7" letter-spacing="6">' + esc(String(unita).toUpperCase()) + '</text></svg>');
        this.t += N * passo + .8;
        return el;
    };

    // una raggiera: un centro e i suoi satelliti, collegati da linee che si disegnano
    Contesto.prototype.raggiera = function (centro, satelliti, opz) {
        opz = opz || {};
        var io = this, L = opz.larghezza || 760, A = opz.altezza || 700, R = opz.raggio || 262;
        var cx = L / 2, cy = A / 2 + (opz.dy || 0), linee = '', nodi = '';
        satelliti.forEach(function (s, i) {
            var angolo = ((opz.da != null ? opz.da : -90) + i * (360 / satelliti.length)) * Math.PI / 180;
            var x = cx + R * Math.cos(angolo), y = cy + R * Math.sin(angolo);
            var t = io.t + .8 + i * .3;
            var c = 'x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '"';
            linee += '<line class="a-traccia" pathLength="1" ' + c + ' style="--d:' + sec(t - .35) + '"/>' +
                '<line class="scorre" ' + c + ' style="--d:' + sec(t + .3) + '"/>';
            nodi += '<div class="raggiera-nodo a-pop" style="left:' + x.toFixed(1) + 'px;top:' + y.toFixed(1) + 'px;--d:' + sec(t) + '">' +
                '<div class="tondo ' + (s.colore || '') + '">' + icona(s.icona, t + .25) + '</div><span>' + fmt(s.t) + '</span></div>';
        });
        var el = this.html('<div class="raggiera" style="width:' + L + 'px;height:' + A + 'px">' +
            '<svg viewBox="0 0 ' + L + ' ' + A + '">' + linee + '</svg>' +
            '<div class="raggiera-centro a-zoom" style="left:' + cx + 'px;top:' + cy + 'px;--d:' + sec(io.t) + '">' +
            '<i class="v-gira"></i><div>' + icona(centro.icona, io.t + .3) + '<b>' + fmt(centro.t) + '</b></div></div>' +
            nodi + '</div>');
        this.t += .8 + satelliti.length * .3 + .5;
        return el;
    };

    // --------------------------------------------------------- registro
    function scena(def) {
        if (!def.id || !/^[a-z0-9-]+$/.test(def.id)) throw new Error('Scena senza id valido: ' + def.id);
        if (PER_ID[def.id]) throw new Error('Due scene con lo stesso id: ' + def.id);
        def.n = SCENE.length + 1;
        def.file = ('00' + def.n).slice(-3) + '-' + def.id;
        def.tipo = def.tipo || 'pieno';
        PER_ID[def.id] = def;
        SCENE.push(def);
        return def;
    }
    function scheda(def) {
        var cap = CAPITOLI[def.cap] || CAPITOLI[0];
        var chi = RELATORI[def.chi];
        return {
            n: def.n, id: def.id, file: def.file, tipo: def.tipo, nome: def.nome, cap: def.cap, capitolo: cap.titolo,
            rif: def.rif || '', chi: chi ? chi.nome : '', quando: def.quando || '', nota: def.nota || ''
        };
    }

    // ----------------------------------------------------------- monta
    function facile(x) { return 1 - Math.pow(1 - x, 4); }

    // opz.solo = 'scena': senza il fondo, su trasparente (il generatore lo aggiunge dopo)
    function monta(palco, id, opz) {
        opz = opz || {};
        var def = PER_ID[id];
        if (!def) throw new Error('Scena sconosciuta: ' + id);
        var cap = CAPITOLI[def.cap] || CAPITOLI[0];
        var chi = RELATORI[def.chi];
        var alfa = def.tipo === 'alfa';

        palco.className = 'palco';
        palco.removeAttribute('style');
        palco.setAttribute('data-tipo', def.tipo);
        palco.setAttribute('data-cap', def.cap);
        if (opz.solo) palco.setAttribute('data-solo', opz.solo); else palco.removeAttribute('data-solo');
        palco.innerHTML = '<div class="scena"><main class="contenuto"></main></div>';
        var scenaEl = palco.querySelector('.scena');
        var contenuto = palco.querySelector('.contenuto');

        var S = new Contesto(def, contenuto);
        S.capitoli = CAPITOLI;
        S.relatori = RELATORI;
        def.fai(S);
        if (!alfa && opz.solo !== 'scena') palco.insertAdjacentHTML('afterbegin', fondo(S.fondo));
        palco.setAttribute('data-fondo', S.fondo);
        palco.setAttribute('data-cornice', alfa ? 'no' : S.cornice);

        if (!alfa && S.cornice !== 'no') {
            var testa = '<header class="testa">';
            testa += S.cornice === 'piena' && cap.breve
                ? '<div class="testa-cap">' + (def.cap >= 1 && def.cap <= 7 ? '<b class="a-sx" style="--d:.15s">0' + def.cap + '</b>' : '') +
                  '<i class="a-riga" style="--d:.3s"></i><span class="a-sx" style="--d:.35s">' + esc(cap.breve) + '</span></div>'
                : '<div></div>';
            testa += '<img class="testa-logo a-appari" style="--d:.2s" src="' + LOGO + '" alt="Revilaw"></header>';
            var piede = '<footer class="piede">' +
                (chi && S.cornice === 'piena'
                    ? '<div class="piede-chi a-sx" style="--d:.5s"><i></i><div><b>' + esc(chi.nome) + '</b><span>' + esc(chi.ruolo) + '</span></div></div>'
                    : '<div></div>') +
                '<div class="piede-ngb a-appari" style="--d:.6s"><b>Next Generation Business</b> · Webinar 10 dicembre 2026</div></footer>';
            scenaEl.insertAdjacentHTML('afterbegin', testa);
            scenaEl.insertAdjacentHTML('beforeend', piede);
        }

        // la durata: il tempo di comporre la scheda piu' quello di leggerla
        var durata = S.durata;
        if (!durata) {
            var nParole = (contenuto.textContent || '').trim().split(/\s+/).length;
            durata = S.t + .6 + Math.max(3.2, nParole / 3.2) + .7;
            durata = Math.max(7, Math.min(18, Math.ceil(durata * 2) / 2));
        }
        palco.style.setProperty('--fine', sec(durata - .6));

        // gli elementi guidati da qui: contatori, testo che si scrive, cifre che scorrono
        var contatori = [].map.call(palco.querySelectorAll('[data-conta]'), function (el) {
            var v = el.getAttribute('data-conta').split(';').map(Number);
            return { el: el, da: v[0], a: v[1], inizio: v[2], durata: v[3], dec: v[4], pre: el.getAttribute('data-pre') || '', post: el.getAttribute('data-post') || '' };
        });
        var scritti = [].map.call(palco.querySelectorAll('[data-scrivi]'), function (el) {
            var v = el.getAttribute('data-scrivi').split(';').map(Number);
            // il posto per la frase intera e' tenuto da subito: scrivendo, il testo non si sposta
            el.style.display = 'inline-block';
            el.style.textAlign = 'left';
            el.style.minWidth = el.offsetWidth + 'px';
            return { el: el, testo: el.textContent, inizio: v[0], ritmo: v[1] || 24 };
        });
        var rulli = [].map.call(palco.querySelectorAll('[data-rulli]'), function (el) {
            var v = el.getAttribute('data-rulli').split(';');
            return { el: el, fine: el.textContent, inizio: Number(v[0]), ferma: Number(v[1]), seme: impronta(el.textContent + v[0]) };
        });
        function aggiorna(t) {
            contatori.forEach(function (c) {
                var x = Math.max(0, Math.min(1, (t - c.inizio) / c.durata));
                var testo = c.pre + numero(c.da + (c.a - c.da) * facile(x), c.dec) + c.post;
                if (c.el.textContent !== testo) c.el.textContent = testo;
            });
            scritti.forEach(function (s) {
                var n = Math.max(0, Math.min(s.testo.length, Math.floor((t - s.inizio) * s.ritmo)));
                var testo = s.testo.slice(0, n);
                if (s.el.textContent !== testo) s.el.textContent = testo;
            });
            rulli.forEach(function (r) {
                var testo = '';
                var scatto = Math.floor(t * 15);
                for (var i = 0; i < r.fine.length; i++) {
                    var ch = r.fine.charAt(i);
                    // ogni cifra si ferma un po' dopo la precedente; "ferma" a 0 = non si ferma mai
                    var fermo = r.ferma && t >= r.ferma + i * .09;
                    if (!/\d/.test(ch) || fermo) testo += ch;
                    else testo += String(Math.floor(caso(r.seme + i * 7919 + scatto * 104729)() * 10));
                }
                if (r.el.textContent !== testo) r.el.textContent = testo;
            });
        }

        // tutte le animazioni ferme: si va avanti solo con vai(t)
        palco.getBoundingClientRect();
        var animazioni = palco.getAnimations({ subtree: true });
        animazioni.forEach(function (a) { a.pause(); });
        function vai(t) {
            var ms = Math.max(0, t) * 1000;
            for (var i = 0; i < animazioni.length; i++) animazioni[i].currentTime = ms;
            aggiorna(t);
        }
        vai(0);
        return { id: id, def: def, durata: durata, fermo: Math.max(0, durata - 1.3), fondo: alfa ? '' : S.fondo, vai: vai, animazioni: animazioni.length };
    }

    // il solo fondo, senza grana: e' quello che il generatore registra una volta per posizione
    function montaFondo(palco, posizione) {
        palco.className = 'palco';
        palco.removeAttribute('style');
        palco.setAttribute('data-tipo', 'pieno');
        palco.setAttribute('data-solo', 'fondo');
        palco.setAttribute('data-fondo', posizione);
        palco.innerHTML = fondo(posizione);
        palco.getBoundingClientRect();
        var animazioni = palco.getAnimations({ subtree: true });
        animazioni.forEach(function (a) { a.pause(); });
        function vai(t) { for (var i = 0; i < animazioni.length; i++) animazioni[i].currentTime = Math.max(0, t) * 1000; }
        vai(0);
        return { vai: vai };
    }

    window.NGBGrafiche = {
        scena: scena,
        scene: function () { return SCENE.map(scheda); },
        monta: monta,
        montaFondo: montaFondo,
        capitoli: CAPITOLI,
        relatori: RELATORI,
        // per chi scrive le scene
        icona: icona, fmt: fmt, parole: parole, numero: numero, esc: esc, sec: sec
    };
})();
