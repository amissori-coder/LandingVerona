/* Core: estrazione XML da p7m, parsing FatturaPA, PDF di cortesia, riga indice.
   Funziona nel browser (main thread e Web Worker) e in Node (per i test). */
(function (root) {
  'use strict';

  // ---------- p7m (CMS SignedData, BER anche a lunghezza indefinita) ----------
  function berRead(b, pos) {
    const tag = b[pos];
    let p = pos + 1;
    if ((tag & 0x1f) === 0x1f) { while (b[p] & 0x80) p++; p++; }
    let lenByte = b[p++];
    let len;
    if (lenByte === 0x80) len = -1;
    else if (lenByte & 0x80) {
      const n = lenByte & 0x7f; len = 0;
      for (let i = 0; i < n; i++) len = len * 256 + b[p++];
    } else len = lenByte;
    return { tag: tag, cons: (tag & 0x20) !== 0, hs: p, len: len };
  }
  // restituisce {node, end} con figli se costruito
  function berNode(b, pos, depth) {
    const h = berRead(b, pos);
    const node = { tag: h.tag, cons: h.cons, start: h.hs, end: 0, kids: null };
    if (h.len >= 0) {
      node.end = h.hs + h.len;
      if (h.cons && depth < 8) {
        node.kids = [];
        let p = h.hs;
        while (p < node.end) { const k = berNode(b, p, depth + 1); node.kids.push(k.node); p = k.end; }
      }
      return { node: node, end: node.end };
    }
    // indefinita
    node.kids = [];
    let p = h.hs;
    while (!(b[p] === 0 && b[p + 1] === 0)) {
      const k = berNode(b, p, depth + 1); node.kids.push(k.node); p = k.end;
      if (p >= b.length) break;
    }
    node.end = p; // contenuto
    return { node: node, end: p + 2 };
  }
  function collectOctets(b, node, out) {
    if (!node.cons) { out.push(b.subarray(node.start, node.end)); return; }
    for (const k of node.kids) collectOctets(b, k, out);
  }
  function p7mContent(b) {
    // ContentInfo -> [0] -> SignedData -> encapContentInfo -> [0] -> OCTET STRING
    const ci = berNode(b, 0, 0).node;
    const sd = ci.kids[1].kids[0];
    let enc = null;
    for (const k of sd.kids) { if (k.tag === 0x30 && k.kids && k.kids.length && k.kids[0].tag === 0x06) { enc = k; break; } }
    if (!enc) throw new Error('p7m: encapContentInfo non trovato');
    const ctx = enc.kids[1];
    const os = ctx.kids[0];
    const parts = [];
    collectOctets(b, os, parts);
    let tot = 0; for (const p of parts) tot += p.length;
    const out = new Uint8Array(tot); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  function b64ToBytes(s) {
    s = s.replace(/[^A-Za-z0-9+/=]/g, '');
    if (typeof atob === 'function') {
      const bin = atob(s); const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(s, 'base64'));
  }
  function decodeText(bytes) {
    let start = 0;
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) start = 3;
    const head = String.fromCharCode.apply(null, bytes.subarray(start, Math.min(bytes.length, start + 200)));
    const m = /encoding\s*=\s*["']([^"']+)["']/i.exec(head);
    let enc = m ? m[1].toLowerCase() : 'utf-8';
    if (enc.indexOf('8859') >= 0 || enc.indexOf('1252') >= 0 || enc === 'latin1') enc = 'windows-1252';
    else enc = 'utf-8';
    let txt = new TextDecoder(enc).decode(bytes.subarray(start));
    if (enc === 'utf-8' && txt.indexOf('�') >= 0) {
      // file dichiarato utf-8 ma scritto in latin1: ripiego
      txt = new TextDecoder('windows-1252').decode(bytes.subarray(start));
    }
    return txt;
  }
  function extractXmlText(bytes, name) {
    let b = bytes;
    const isP7m = /\.p7m$/i.test(name || '');
    if (isP7m || (b[0] === 0x30 && b[1] === 0x80) || (b[0] === 0x30 && (b[1] & 0x80))) {
      if (b[0] !== 0x30) {
        // p7m codificato base64
        const s = new TextDecoder('ascii').decode(b);
        b = b64ToBytes(s.replace(/-----[^-]+-----/g, ''));
      }
      if (b[0] === 0x30) b = p7mContent(b);
    }
    return decodeText(b);
  }

  // ---------- parser XML minimale (senza namespace) ----------
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  function decEnt(s) {
    if (s.indexOf('&') < 0) return s;
    return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, function (m, e) {
      if (e[0] === '#') {
        const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        try { return String.fromCodePoint(cp); } catch (x) { return ''; }
      }
      return ENT[e] !== undefined ? ENT[e] : m;
    });
  }
  function parseXml(s) {
    const rootN = { n: '#root', c: [], t: '' };
    const stack = [rootN];
    let i = 0; const L = s.length;
    while (i < L) {
      const lt = s.indexOf('<', i);
      if (lt < 0) break;
      if (lt > i) {
        const top = stack[stack.length - 1];
        if (top.n !== 'Attachment') top.t += s.slice(i, lt);
        else top.alen = (top.alen || 0) + (lt - i);
      }
      const c1 = s.charCodeAt(lt + 1);
      if (c1 === 63) { const e = s.indexOf('?>', lt); i = e < 0 ? L : e + 2; continue; } // <?
      if (c1 === 33) { // <!
        if (s.startsWith('<!' + '--', lt)) { const e = s.indexOf('-->', lt); i = e < 0 ? L : e + 3; continue; }
        if (s.startsWith('<![CDATA[', lt)) {
          const e = s.indexOf(']]>', lt);
          const top = stack[stack.length - 1];
          if (top.n !== 'Attachment') top.cd = (top.cd || '') + s.slice(lt + 9, e < 0 ? L : e);
          i = e < 0 ? L : e + 3; continue;
        }
        const e = s.indexOf('>', lt); i = e < 0 ? L : e + 1; continue;
      }
      if (c1 === 47) { // </
        const e = s.indexOf('>', lt);
        const node = stack.pop();
        if (node) { node.t = decEnt(node.t) + (node.cd || ''); }
        if (stack.length === 0) stack.push(rootN);
        i = e < 0 ? L : e + 1; continue;
      }
      let j = lt + 1; let q = 0;
      while (j < L) {
        const ch = s.charCodeAt(j);
        if (q) { if (ch === q) q = 0; }
        else if (ch === 34 || ch === 39) q = ch;
        else if (ch === 62) break;
        j++;
      }
      let tc = s.slice(lt + 1, j);
      const self = tc.charCodeAt(tc.length - 1) === 47;
      if (self) tc = tc.slice(0, -1);
      let k = 0; while (k < tc.length && !/\s/.test(tc[k])) k++;
      let name = tc.slice(0, k);
      const col = name.indexOf(':'); if (col >= 0) name = name.slice(col + 1);
      const node = { n: name, c: [], t: '' };
      stack[stack.length - 1].c.push(node);
      if (!self) stack.push(node);
      i = j + 1;
    }
    return rootN;
  }
  function ch(node, name) { if (!node) return null; for (const c of node.c) if (c.n === name) return c; return null; }
  function chs(node, name) { if (!node) return []; return node.c.filter(function (c) { return c.n === name; }); }
  function at(node, path) {
    let cur = node; const parts = path.split('/');
    for (const p of parts) { cur = ch(cur, p); if (!cur) return null; }
    return cur;
  }
  function tx(node, path) { const n = path ? at(node, path) : node; return n ? n.t.trim() : ''; }
  function findDeep(node, name) {
    if (!node) return null;
    if (node.n === name) return node;
    for (const c of node.c) { const r = findDeep(c, name); if (r) return r; }
    return null;
  }

  // ---------- modello fattura ----------
  function anag(n) {
    if (!n) return {};
    const da = ch(n, 'DatiAnagrafici');
    const a = ch(da, 'Anagrafica');
    let nome = tx(a, 'Denominazione');
    if (!nome) nome = [tx(a, 'Titolo'), tx(a, 'Nome'), tx(a, 'Cognome')].filter(Boolean).join(' ');
    const sede = ch(n, 'Sede');
    const rea = ch(n, 'IscrizioneREA');
    const con = ch(n, 'Contatti');
    return {
      nome: nome,
      paese: tx(da, 'IdFiscaleIVA/IdPaese'),
      piva: tx(da, 'IdFiscaleIVA/IdCodice'),
      cf: tx(da, 'CodiceFiscale'),
      regime: tx(da, 'RegimeFiscale'),
      ind: [tx(sede, 'Indirizzo'), tx(sede, 'NumeroCivico')].filter(Boolean).join(' '),
      cap: tx(sede, 'CAP'), comune: tx(sede, 'Comune'), prov: tx(sede, 'Provincia'), nazione: tx(sede, 'Nazione'),
      rea: rea ? [tx(rea, 'Ufficio'), tx(rea, 'NumeroREA')].filter(Boolean).join(' ') : '',
      capsoc: rea ? tx(rea, 'CapitaleSociale') : '',
      tel: tx(con, 'Telefono'), email: tx(con, 'Email')
    };
  }
  function parseInvoice(xmlText) {
    const r = parseXml(xmlText);
    let fe = null;
    for (const c of r.c) { if (/^FatturaElettronica/.test(c.n)) { fe = c; break; } }
    if (!fe) fe = findDeep(r, 'FatturaElettronicaHeader') ? r : null;
    if (!fe) throw new Error('Elemento FatturaElettronica non trovato');
    const semplificata = fe.n === 'FatturaElettronicaSemplificata';
    const h = ch(fe, 'FatturaElettronicaHeader');
    const dt = ch(h, 'DatiTrasmissione');
    const header = {
      formato: tx(dt, 'FormatoTrasmissione') || (fe.n === 'FatturaElettronicaSemplificata' ? 'FSM10' : ''),
      codDest: tx(dt, 'CodiceDestinatario'), pecDest: tx(dt, 'PECDestinatario'),
      progressivo: tx(dt, 'ProgressivoInvio'),
      ced: anag(ch(h, 'CedentePrestatore')),
      ces: anag(ch(h, 'CessionarioCommittente')),
      rapp: anag(ch(h, 'RappresentanteFiscale')),
      terzo: anag(ch(h, 'TerzoIntermediarioOSoggettoEmittente')),
      emittente: tx(h, 'SoggettoEmittente'),
      semplificata: semplificata
    };
    if (semplificata) {
      // identificativi della semplificata
      const ce = ch(h, 'CessionarioCommittente');
      const idf = ch(ce, 'IdentificativiFiscali');
      if (idf) { header.ces.piva = tx(idf, 'IdFiscaleIVA/IdCodice'); header.ces.cf = tx(idf, 'CodiceFiscale'); }
      const ao = ch(ce, 'AltriDatiIdentificativi');
      if (ao) {
        header.ces.nome = tx(ao, 'Denominazione') || [tx(ao, 'Nome'), tx(ao, 'Cognome')].filter(Boolean).join(' ');
        const sd = ch(ao, 'Sede');
        header.ces.ind = [tx(sd, 'Indirizzo'), tx(sd, 'NumeroCivico')].filter(Boolean).join(' ');
        header.ces.cap = tx(sd, 'CAP'); header.ces.comune = tx(sd, 'Comune'); header.ces.prov = tx(sd, 'Provincia'); header.ces.nazione = tx(sd, 'Nazione');
      }
      const cp = ch(h, 'CedentePrestatore');
      if (cp && !header.ced.nome) {
        header.ced.nome = tx(cp, 'Denominazione') || [tx(cp, 'Nome'), tx(cp, 'Cognome')].filter(Boolean).join(' ');
        header.ced.piva = tx(cp, 'IdFiscaleIVA/IdCodice'); header.ced.paese = tx(cp, 'IdFiscaleIVA/IdPaese');
        header.ced.cf = tx(cp, 'CodiceFiscale'); header.ced.regime = tx(cp, 'RegimeFiscale');
        const sd = ch(cp, 'Sede');
        header.ced.ind = [tx(sd, 'Indirizzo'), tx(sd, 'NumeroCivico')].filter(Boolean).join(' ');
        header.ced.cap = tx(sd, 'CAP'); header.ced.comune = tx(sd, 'Comune'); header.ced.prov = tx(sd, 'Provincia'); header.ced.nazione = tx(sd, 'Nazione');
      }
    }
    const bodies = chs(fe, 'FatturaElettronicaBody').map(function (b) {
      const dg = ch(b, 'DatiGenerali');
      const dgd = ch(dg, 'DatiGeneraliDocumento');
      const dbs = ch(b, 'DatiBeniServizi');
      const body = {
        tipo: tx(dgd, 'TipoDocumento'), divisa: tx(dgd, 'Divisa'), data: tx(dgd, 'Data'), numero: tx(dgd, 'Numero'),
        totale: tx(dgd, 'ImportoTotaleDocumento'), arrotondamento: tx(dgd, 'Arrotondamento'), art73: tx(dgd, 'Art73'),
        causale: chs(dgd, 'Causale').map(function (c) { return c.t.trim(); }).filter(Boolean),
        bollo: tx(dgd, 'DatiBollo/ImportoBollo'), bolloVirtuale: tx(dgd, 'DatiBollo/BolloVirtuale'),
        ritenute: chs(dgd, 'DatiRitenuta').map(function (n) { return { tipo: tx(n, 'TipoRitenuta'), importo: tx(n, 'ImportoRitenuta'), aliq: tx(n, 'AliquotaRitenuta'), causale: tx(n, 'CausalePagamento') }; }),
        cassa: chs(dgd, 'DatiCassaPrevidenziale').map(function (n) { return { tipo: tx(n, 'TipoCassa'), aliq: tx(n, 'AlCassa'), importo: tx(n, 'ImportoContributoCassa'), imponibile: tx(n, 'ImponibileCassa'), iva: tx(n, 'AliquotaIVA'), natura: tx(n, 'Natura') }; }),
        sconti: chs(dgd, 'ScontoMaggiorazione').map(function (n) { return { tipo: tx(n, 'Tipo'), perc: tx(n, 'Percentuale'), importo: tx(n, 'Importo') }; }),
        ordini: chs(dg, 'DatiOrdineAcquisto').map(function (n) { return { id: tx(n, 'IdDocumento'), data: tx(n, 'Data') }; }),
        contratti: chs(dg, 'DatiContratto').map(function (n) { return { id: tx(n, 'IdDocumento'), data: tx(n, 'Data') }; }),
        convenzioni: chs(dg, 'DatiConvenzione').map(function (n) { return { id: tx(n, 'IdDocumento'), data: tx(n, 'Data') }; }),
        ricezioni: chs(dg, 'DatiRicezione').map(function (n) { return { id: tx(n, 'IdDocumento'), data: tx(n, 'Data') }; }),
        collegate: chs(dg, 'DatiFattureCollegate').map(function (n) { return { id: tx(n, 'IdDocumento'), data: tx(n, 'Data') }; }),
        ddt: chs(dg, 'DatiDDT').map(function (n) { return { id: tx(n, 'NumeroDDT'), data: tx(n, 'DataDDT') }; }),
        linee: [], riepilogo: [], pagamenti: [], allegati: []
      };
      if (semplificata) {
        // TipoDocumento e altri dati nella semplificata
        body.linee = chs(b, 'DatiBeniServizi').map(function (n, i) {
          return { num: String(i + 1), cod: '', descr: tx(n, 'Descrizione'), qta: '', um: '', prezzo: '', sconto: '', tot: tx(n, 'Importo'), iva: tx(n, 'DatiIVA/Aliquota'), natura: tx(n, 'Natura'), imposta: tx(n, 'DatiIVA/Imposta') };
        });
      } else {
        body.linee = chs(dbs, 'DettaglioLinee').map(function (n) {
          const codes = chs(n, 'CodiceArticolo').map(function (c) { return tx(c, 'CodiceValore'); }).filter(Boolean);
          const sc = chs(n, 'ScontoMaggiorazione').map(function (s) {
            const sign = tx(s, 'Tipo') === 'MG' ? '+' : '-';
            const p = tx(s, 'Percentuale'); const imp = tx(s, 'Importo');
            return p ? sign + fmtNum(p, 0) + '%' : (imp ? sign + fmtNum(imp, 2) : '');
          }).filter(Boolean).join(' ');
          return {
            num: tx(n, 'NumeroLinea'), cod: codes[0] || '', descr: tx(n, 'Descrizione'), qta: tx(n, 'Quantita'), um: tx(n, 'UnitaMisura'),
            prezzo: tx(n, 'PrezzoUnitario'), sconto: sc, tot: tx(n, 'PrezzoTotale'), iva: tx(n, 'AliquotaIVA'), natura: tx(n, 'Natura'),
            tipoCess: tx(n, 'TipoCessionePrestazione')
          };
        });
        body.riepilogo = chs(dbs, 'DatiRiepilogo').map(function (n) {
          return { iva: tx(n, 'AliquotaIVA'), natura: tx(n, 'Natura'), spese: tx(n, 'SpeseAccessorie'), arr: tx(n, 'Arrotondamento'), imponibile: tx(n, 'ImponibileImporto'), imposta: tx(n, 'Imposta'), esig: tx(n, 'EsigibilitaIVA'), rif: tx(n, 'RiferimentoNormativo') };
        });
      }
      body.pagamenti = chs(b, 'DatiPagamento').map(function (n) {
        return {
          cond: tx(n, 'CondizioniPagamento'),
          det: chs(n, 'DettaglioPagamento').map(function (d) {
            return { benef: tx(d, 'Beneficiario'), mod: tx(d, 'ModalitaPagamento'), scad: tx(d, 'DataScadenzaPagamento'), gg: tx(d, 'GiorniTerminiPagamento'), importo: tx(d, 'ImportoPagamento'), istituto: tx(d, 'IstitutoFinanziario'), iban: tx(d, 'IBAN') };
          })
        };
      });
      body.allegati = chs(b, 'Allegati').map(function (n) { return { nome: tx(n, 'NomeAttachment'), formato: tx(n, 'FormatoAttachment'), descr: tx(n, 'DescrizioneAttachment') }; });
      return body;
    });
    return { header: header, bodies: bodies };
  }
  function parseMeta(text) {
    const r = parseXml(text);
    const out = {};
    const m = findDeep(r, 'metadatiFattura') || r;
    for (const md of chs(m, 'metadato')) out[tx(md, 'nome')] = tx(md, 'valore');
    return out;
  }

  // ---------- formattazione ----------
  function fmtNum(s, minDec) {
    if (s === undefined || s === null || s === '') return '';
    const v = String(s).trim();
    if (!/^-?\d*(\.\d+)?$/.test(v)) return v;
    let neg = v[0] === '-'; let a = neg ? v.slice(1) : v;
    let ip = a.split('.')[0] || '0'; let dp = a.split('.')[1] || '';
    dp = dp.replace(/0+$/, '');
    while (dp.length < minDec) dp += '0';
    ip = ip.replace(/^0+(?=\d)/, '');
    ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + ip + (dp ? ',' + dp : '');
  }
  function fmtImp(s) { return fmtNum(s, 2); }
  function fmtDate(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : (s || ''); }
  function fmtDateTime(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(s || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] : (s || '');
  }
  const PUNCT = { '‘': "'", '’': "'", '‚': "'", '′': "'", '“': '"', '”': '"', '„': '"', '″': '"', '–': '-', '—': '-', '…': '...', '€': 'EUR', '•': '-', ' ': ' ', '‐': '-', '‑': '-', '−': '-', '™': 'TM', 'Œ': 'OE', 'œ': 'oe' };
  function clean(s) {
    if (!s) return '';
    s = String(s).replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
    let out = '';
    for (const c of s) {
      const cp = c.codePointAt(0);
      if (cp < 32 && c !== '\n') continue;
      if (cp <= 0xff) { out += c; continue; }
      if (PUNCT[c] !== undefined) { out += PUNCT[c]; continue; }
      const n = c.normalize('NFKD').replace(/[̀-ͯ]/g, '');
      out += (n && n.codePointAt(0) <= 0xff) ? n : '?';
    }
    return out;
  }
  const TIPI = {
    TD01: 'Fattura', TD02: 'Acconto/anticipo su fattura', TD03: 'Acconto/anticipo su parcella', TD04: 'Nota di credito', TD05: 'Nota di debito', TD06: 'Parcella',
    TD07: 'Fattura semplificata', TD08: 'Nota di credito semplificata', TD09: 'Nota di debito semplificata',
    TD16: 'Integrazione fattura reverse charge interno', TD17: 'Integrazione/autofattura acquisto servizi dall\'estero', TD18: 'Integrazione acquisto beni intracomunitari',
    TD19: 'Integrazione/autofattura acquisto beni ex art.17 c.2', TD20: 'Autofattura per regolarizzazione e integrazione', TD21: 'Autofattura per splafonamento',
    TD22: 'Estrazione beni da Deposito IVA', TD23: 'Estrazione beni da Deposito IVA con versamento IVA', TD24: 'Fattura differita art.21 c.4 lett. a)',
    TD25: 'Fattura differita art.21 c.4 terzo periodo lett. b)', TD26: 'Cessione beni ammortizzabili e passaggi interni', TD27: 'Fattura per autoconsumo o cessioni gratuite senza rivalsa',
    TD28: 'Acquisti da San Marino con IVA', TD29: 'Comunicazione per omessa o irregolare fatturazione'
  };
  const MODPAG = { MP01: 'Contanti', MP02: 'Assegno', MP03: 'Assegno circolare', MP04: 'Contanti presso Tesoreria', MP05: 'Bonifico', MP06: 'Vaglia cambiario', MP07: 'Bollettino bancario', MP08: 'Carta di pagamento', MP09: 'RID', MP10: 'RID utenze', MP11: 'RID veloce', MP12: 'RIBA', MP13: 'MAV', MP14: 'Quietanza erario', MP15: 'Giroconto contabilita speciale', MP16: 'Domiciliazione bancaria', MP17: 'Domiciliazione postale', MP18: 'Bollettino c/c postale', MP19: 'SEPA Direct Debit', MP20: 'SEPA Direct Debit CORE', MP21: 'SEPA Direct Debit B2B', MP22: 'Trattenuta su somme gia riscosse', MP23: 'PagoPA' };
  const CONDPAG = { TP01: 'Pagamento a rate', TP02: 'Pagamento completo', TP03: 'Anticipo' };
  const ESIG = { I: 'Immediata', D: 'Differita', S: 'Scissione pagamenti' };
  const REGIMI = { RF01: 'Ordinario', RF02: 'Contribuenti minimi', RF04: 'Agricoltura e pesca', RF05: 'Vendita sali e tabacchi', RF06: 'Commercio fiammiferi', RF07: 'Editoria', RF08: 'Telefonia pubblica', RF09: 'Rivendita documenti trasporto', RF10: 'Intrattenimenti e giochi', RF11: 'Agenzie viaggi', RF12: 'Agriturismo', RF13: 'Vendite a domicilio', RF14: 'Rivendita beni usati', RF15: 'Agenzie vendite all\'asta', RF16: 'IVA per cassa P.A.', RF17: 'IVA per cassa', RF18: 'Altro', RF19: 'Forfettario', RF20: 'Regime transfrontaliero franchigia' };

  function addrLines(a) {
    const out = [];
    if (a.ind) out.push(a.ind);
    const c = [a.cap, a.comune, a.prov ? '(' + a.prov + ')' : '', a.nazione && a.nazione !== 'IT' ? a.nazione : ''].filter(Boolean).join(' ');
    if (c) out.push(c);
    return out;
  }
  function partyText(a, kind, header) {
    const L = [];
    L.push(a.nome || '');
    if (a.piva) L.push('Partita IVA: ' + (a.paese && a.paese !== 'IT' ? a.paese : '') + a.piva);
    if (a.cf) L.push('Codice fiscale: ' + a.cf);
    if (kind === 'ced' && a.regime) L.push('Regime fiscale: ' + a.regime + (REGIMI[a.regime] ? ' ' + REGIMI[a.regime] : ''));
    for (const l of addrLines(a)) L.push(l);
    if (a.rea) L.push('REA: ' + a.rea + (a.capsoc ? '  Cap. soc.: ' + fmtImp(a.capsoc) : ''));
    const con = [a.tel ? 'Tel. ' + a.tel : '', a.email || ''].filter(Boolean).join('  ');
    if (con) L.push(con);
    if (kind === 'ces') {
      if (header.pecDest) L.push('PEC destinatario: ' + header.pecDest);
      if (header.codDest) L.push('Codice destinatario: ' + header.codDest);
    }
    return clean(L.join('\n'));
  }
  function natLbl(n) { return n || ''; }

  // ---------- PDF ----------
  // JsPDF: costruttore; autoTable: funzione (doc, opts)
  function renderPdf(JsPDF, autoTable, inv, bodyIdx, info) {
    const header = inv.header; const b = inv.bodies[bodyIdx];
    const doc = new JsPDF({ unit: 'mm', format: 'a4', compress: true });
    const M = 10; const W = 210 - 2 * M;
    // colori Revilaw: intestazioni delle tabelle in azzurro chiaro, titolo in blu
    const grey = [232, 239, 246];
    const blu = [10, 40, 68];
    const base = { theme: 'grid', margin: { left: M, right: M, bottom: 16, top: 12 }, styles: { font: 'helvetica', fontSize: 7, cellPadding: 1, lineColor: [150, 150, 150], lineWidth: 0.1, textColor: [20, 20, 20], overflow: 'linebreak' }, headStyles: { fillColor: grey, textColor: blu, fontStyle: 'bold' } };
    function T(opts) { const o = Object.assign({}, base, opts); o.styles = Object.assign({}, base.styles, opts.styles || {}); o.headStyles = Object.assign({}, base.headStyles, opts.headStyles || {}); autoTable(doc, o); return doc.lastAutoTable.finalY; }

    // titolo
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(blu[0], blu[1], blu[2]);
    const tdesc = TIPI[b.tipo] || '';
    doc.text(clean((tdesc || 'Documento') + '  n. ' + b.numero + '  del ' + fmtDate(b.data)), M, 14);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(20, 20, 20);
    doc.text(clean(info.idLabel || ''), 210 - M, 14, { align: 'right' });

    // anagrafiche
    let y = T({ startY: 18, head: [['Cedente/prestatore (fornitore)', 'Cessionario/committente (cliente)']], body: [[partyText(header.ced, 'ced', header), partyText(header.ces, 'ces', header)]], styles: { fontSize: 7.5, cellPadding: 1.5 }, columnStyles: { 0: { cellWidth: W / 2 }, 1: { cellWidth: W / 2 } } });
    if (header.rapp && header.rapp.nome) y = T({ startY: y + 1, head: [['Rappresentante fiscale']], body: [[partyText(header.rapp, 'rapp', header)]] });
    if (header.terzo && header.terzo.nome) y = T({ startY: y + 1, head: [['Terzo intermediario o soggetto emittente' + (header.emittente ? ' (' + header.emittente + ')' : '')]], body: [[partyText(header.terzo, 'terzo', header)]] });

    // dati documento
    y = T({ startY: y + 2, head: [['Tipologia documento', 'Numero documento', 'Data documento', 'Divisa', 'Art. 73', 'Codice destinatario', 'Formato']], body: [[clean(b.tipo + (tdesc ? ' ' + tdesc : '')), clean(b.numero), fmtDate(b.data), b.divisa, b.art73 || '', clean(header.codDest || ''), header.formato || '']] });
    if (b.causale.length) y = T({ startY: y + 1, head: [['Causale']], body: [[clean(b.causale.join(' '))]] });
    const refs = [];
    function refRow(lbl, arr) { if (arr.length) refs.push([lbl, clean(arr.map(function (r) { return r.id + (r.data ? ' del ' + fmtDate(r.data) : ''); }).join('; '))]); }
    refRow('Ordini di acquisto', b.ordini); refRow('Contratti', b.contratti); refRow('Convenzioni', b.convenzioni); refRow('Ricezioni', b.ricezioni); refRow('Fatture collegate', b.collegate); refRow('DDT', b.ddt);
    if (refs.length) y = T({ startY: y + 1, head: [['Riferimenti', '']], body: refs, columnStyles: { 0: { cellWidth: 30, fontStyle: 'bold' } } });

    // linee
    const rows = b.linee.map(function (l) {
      return [l.num, clean(l.cod), clean(l.descr), fmtNum(l.qta, 2), fmtNum(l.prezzo, 2), clean(l.um), clean(l.sconto), (l.iva !== '' ? fmtNum(l.iva, 2) : '') + (l.natura ? ' ' + l.natura : ''), fmtImp(l.tot)];
    });
    y = T({ startY: y + 2, head: [['N.', 'Cod. articolo', 'Descrizione', 'Quantita', 'Prezzo unitario', 'UM', 'Sconto o magg.', '%IVA', 'Prezzo totale']], body: rows.length ? rows : [['', '', '(nessuna linea di dettaglio)', '', '', '', '', '', '']],
      columnStyles: { 0: { cellWidth: 7, halign: 'right' }, 1: { cellWidth: 20 }, 2: { cellWidth: 'auto' }, 3: { cellWidth: 15, halign: 'right' }, 4: { cellWidth: 18, halign: 'right' }, 5: { cellWidth: 9 }, 6: { cellWidth: 15, halign: 'right' }, 7: { cellWidth: 12, halign: 'right' }, 8: { cellWidth: 19, halign: 'right' } } });

    // riepilogo IVA
    let totImp = 0, totIva = 0;
    const rr = b.riepilogo.map(function (r) {
      totImp += parseFloat(r.imponibile || '0') || 0; totIva += parseFloat(r.imposta || '0') || 0;
      return [fmtNum(r.iva, 2), clean(r.natura), clean(r.rif), clean((r.esig ? r.esig + ' ' + (ESIG[r.esig] || '') : '')), fmtImp(r.spese), fmtImp(r.arr), fmtImp(r.imponibile), fmtImp(r.imposta)];
    });
    if (rr.length) {
      y = T({ startY: y + 2, head: [['%IVA', 'Natura', 'Riferimento normativo', 'Esigibilita IVA', 'Spese accessorie', 'Arrotond.', 'Totale imponibile', 'Totale imposta']], body: rr, pageBreak: 'avoid',
        columnStyles: { 0: { cellWidth: 12, halign: 'right' }, 1: { cellWidth: 13 }, 2: { cellWidth: 'auto' }, 3: { cellWidth: 26 }, 4: { cellWidth: 20, halign: 'right' }, 5: { cellWidth: 15, halign: 'right' }, 6: { cellWidth: 24, halign: 'right' }, 7: { cellWidth: 22, halign: 'right' } } });
    }
    // altri importi e totale
    const extra = [];
    for (const r of b.ritenute) extra.push(['Ritenuta ' + clean(r.tipo) + (r.aliq ? ' ' + fmtNum(r.aliq, 2) + '%' : '') + (r.causale ? ' caus. ' + r.causale : ''), fmtImp(r.importo)]);
    for (const c of b.cassa) extra.push(['Cassa previdenziale ' + clean(c.tipo) + (c.aliq ? ' ' + fmtNum(c.aliq, 2) + '%' : ''), fmtImp(c.importo)]);
    for (const s of b.sconti) extra.push([(s.tipo === 'MG' ? 'Maggiorazione' : 'Sconto') + ' sul documento' + (s.perc ? ' ' + fmtNum(s.perc, 2) + '%' : ''), fmtImp(s.importo)]);
    if (b.bollo) extra.push(['Importo bollo' + (b.bolloVirtuale ? ' (virtuale)' : ''), fmtImp(b.bollo)]);
    if (b.arrotondamento) extra.push(['Arrotondamento', fmtImp(b.arrotondamento)]);
    if (header.semplificata) { totImp = 0; totIva = 0; for (const l of b.linee) { totIva += parseFloat(l.imposta || '0') || 0; totImp += (parseFloat(l.tot || '0') || 0); } totImp -= totIva; }
    const totDoc = b.totale ? fmtImp(b.totale) : fmtImp((totImp + totIva).toFixed(2)) + ' (calcolato)';
    const totRows = [['Totale imponibile', fmtImp(totImp.toFixed(2))], ['Totale imposta', fmtImp(totIva.toFixed(2))]].concat(extra).concat([['Totale documento (' + (b.divisa || 'EUR') + ')', totDoc]]);
    y = T({ startY: y + 2, body: totRows, pageBreak: 'avoid', margin: { left: 210 - M - 90, right: M, bottom: 16, top: 12 }, columnStyles: { 0: { cellWidth: 60 }, 1: { cellWidth: 30, halign: 'right' } },
      didParseCell: function (d) { if (d.row.index === totRows.length - 1) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fontSize = 8.5; d.cell.styles.fillColor = grey; } } });

    // pagamento
    const pr = [];
    for (const p of b.pagamenti) for (const d of p.det) pr.push([clean((p.cond ? p.cond + ' ' + (CONDPAG[p.cond] || '') : '')), clean(d.mod + ' ' + (MODPAG[d.mod] || '')), clean(d.benef), clean(d.iban), clean(d.istituto), fmtDate(d.scad), fmtImp(d.importo)]);
    if (pr.length) y = T({ startY: y + 2, head: [['Condizioni', 'Modalita', 'Beneficiario', 'IBAN', 'Istituto', 'Scadenza', 'Importo']], body: pr, pageBreak: 'avoid',
      columnStyles: { 0: { cellWidth: 26 }, 1: { cellWidth: 28 }, 3: { cellWidth: 40 }, 5: { cellWidth: 16 }, 6: { cellWidth: 20, halign: 'right' } } });
    if (b.allegati.length) y = T({ startY: y + 2, head: [['Allegati presenti nel file XML (non riprodotti)']], body: b.allegati.map(function (a) { return [clean(a.nome + (a.formato ? ' [' + a.formato + ']' : '') + (a.descr ? ' - ' + a.descr : ''))]; }) });
    if (info.multi) { doc.setFontSize(7); doc.text(clean(info.multi), M, Math.min(y + 5, 280)); }

    // piè di pagina
    const n = doc.internal.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(90, 90, 90);
      doc.text(clean(info.footer || ''), M, 290);
      doc.text('Pag. ' + i + '/' + n, 210 - M, 290, { align: 'right' });
      doc.text('Copia di cortesia generata dal file XML scaricato dal cassetto fiscale: non sostituisce il documento originale trasmesso tramite SdI.', M, 293);
    }
    return doc.output('arraybuffer');
  }

  // ---------- dati per indice ----------
  function sumRiep(b, key) { let s = 0; for (const r of b.riepilogo) s += parseFloat(r[key] || '0') || 0; return Math.round(s * 100) / 100; }
  function toNum(s) { if (s === '' || s === undefined || s === null) return null; const v = parseFloat(s); return isNaN(v) ? null : v; }
  function rowData(inv, bi) {
    const h = inv.header, b = inv.bodies[bi];
    let imp = sumRiep(b, 'imponibile'), iva = sumRiep(b, 'imposta');
    let totSem = null;
    if (h.semplificata) { iva = 0; totSem = 0; for (const l of b.linee) { iva += parseFloat(l.imposta || '0') || 0; totSem += parseFloat(l.tot || '0') || 0; } imp = Math.round((totSem - iva) * 100) / 100; totSem = Math.round(totSem * 100) / 100; }
    return {
      tipo: b.tipo, tipoDescr: TIPI[b.tipo] || '', numero: b.numero, data: b.data, divisa: b.divisa,
      cedNome: h.ced.nome || '', cedPiva: (h.ced.piva ? (h.ced.paese && h.ced.paese !== 'IT' ? h.ced.paese : '') + h.ced.piva : ''), cedCf: h.ced.cf || '',
      cesNome: h.ces.nome || '', cesPiva: (h.ces.piva ? (h.ces.paese && h.ces.paese !== 'IT' ? h.ces.paese : '') + h.ces.piva : ''), cesCf: h.ces.cf || '',
      imponibile: imp, iva: iva, totale: h.semplificata && !b.totale ? totSem : toNum(b.totale), bollo: toNum(b.bollo),
      ritenuta: b.ritenute.length ? b.ritenute.reduce(function (s, r) { return s + (parseFloat(r.importo) || 0); }, 0) : null,
      causale: b.causale.join(' ').slice(0, 250),
      ddt: b.ddt.map(function (r) { return r.id + (r.data ? ' ' + fmtDate(r.data) : ''); }).join('; ').slice(0, 250),
      ordini: b.ordini.map(function (r) { return r.id + (r.data ? ' ' + fmtDate(r.data) : ''); }).join('; ').slice(0, 250),
      collegate: b.collegate.map(function (r) { return r.id + (r.data ? ' ' + fmtDate(r.data) : ''); }).join('; ').slice(0, 250),
      scadenza: (b.pagamenti[0] && b.pagamenti[0].det[0]) ? b.pagamenti[0].det.map(function (d) { return d.scad; }).filter(Boolean).join('; ') : '',
      modPag: (b.pagamenti[0] && b.pagamenti[0].det[0]) ? b.pagamenti[0].det[0].mod : '',
      nLinee: b.linee.length, nAllegati: b.allegati.length
    };
  }

  const api = { extractXmlText: extractXmlText, parseInvoice: parseInvoice, parseMeta: parseMeta, renderPdf: renderPdf, rowData: rowData, fmtDate: fmtDate, fmtDateTime: fmtDateTime, fmtImp: fmtImp, clean: clean, TIPI: TIPI };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FECore = api;
})(typeof self !== 'undefined' ? self : this);
