/* Utilità dell'area riservata: fatture elettroniche XML in PDF con indice Excel.
   Converte gli ZIP del download massivo del cassetto fiscale (file XML e P7M) in
   PDF di cortesia, classificati per trimestre e ciclo attivo/passivo, con un
   indice Excel. Tutto avviene nel browser di chi la usa:
   - i file non vengono inviati a nessun server e non vengono salvati nell'area
     riservata (niente database, niente memoria del browser);
   - i PDF e l'indice restano in memoria solo finche' la pagina e' aperta: alla
     fine dell'elaborazione si vedono cartelle e file creati, si scarica tutto
     e si stampa il riepilogo con il nome del revisore, la data e l'ora.
   Lo monta l'area riservata (vista «utilitaFatture» in app.js):
     RVFatture.monta(elemento, { revisore: { nome, perConto }, base, esc, stampa })
     RVFatture.daScaricare()  -> true se ci sono risultati non ancora scaricati
     RVFatture.inCorso()      -> true durante analisi o elaborazione
     RVFatture.chiudi()       -> ferma tutto e libera la memoria */
(function () {
  'use strict';

  let S = null;          // stato dell'elaborazione corrente (solo in memoria)
  let O = null;          // opzioni passate dall'area riservata
  let R = null;          // radice dell'interfaccia
  const $ = id => R ? R.querySelector('#' + id) : null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function nuovoStato() {
    return { files: [], items: [], byKey: new Map(), meta: new Map(), groups: new Map(), errors: [], readErrors: [], docs: [],
      company: '', companyName: '', running: false, stop: false, out: [], outBytes: 0, risultato: null, scaricato: false, pool: null };
  }

  // ---------------- utilità ----------------
  function fmtBytes(n) { if (n > 1e9) return (n / 1e9).toFixed(2).replace('.', ',') + ' GB'; if (n > 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' MB'; return Math.max(1, Math.round(n / 1e3)) + ' KB'; }
  function fmtTime(ms) { const s = Math.round(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ' h ' : '') + (h || m ? m + ' min ' : '') + x + ' s'; }
  function fmtEuro(v) { return (Math.round((v || 0) * 100) / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function fmtGiornoOra(ms) { const d = new Date(ms); return { giorno: d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' }), ora: d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) }; }
  function log(msg, cls) {
    const el = $('fx-log'); if (!el) return;
    const d = document.createElement('div'); if (cls) d.className = cls;
    d.textContent = new Date().toLocaleTimeString('it-IT') + '  ' + msg; el.appendChild(d); el.scrollTop = el.scrollHeight;
    el.hidden = false;
  }
  function quarterOf(d) { const m = /^(\d{4})-(\d{2})/.exec(d || ''); return m ? { y: +m[1], q: Math.floor((+m[2] - 1) / 3) + 1 } : null; }
  function san(s, max) { s = FECore.clean(s || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); return (s || 'SN').slice(0, max); }
  function nomeCartella(s) { return String(s || '').replace(/[^A-Za-z0-9 _-]+/g, '').replace(/\s+/g, ' ').trim() || 'PDF FT'; }
  function setProgress(done, total, label, t0) {
    const pct = total ? Math.min(100, done / total * 100) : 0;
    const bar = $('fx-bar'); if (bar) bar.style.width = pct.toFixed(1) + '%';
    const el = Date.now() - t0; const eta = done > 0 ? el / done * (total - done) : 0;
    const t = $('fx-prog'); if (!t) return;
    t.textContent = label + ': ' + done.toLocaleString('it-IT') + ' di ' + total.toLocaleString('it-IT') + ' (' + pct.toFixed(1).replace('.', ',') + '%) · tempo ' + fmtTime(el)
      + (done > 0 && done < total ? ' · fine stimata tra ' + fmtTime(eta) : '') + (S.errors.length ? ' · file con problemi: ' + S.errors.length : '');
  }

  // ---------------- lettura ZIP (anche annidati) ----------------
  // Lettura tramite la directory centrale: robusta con data descriptor, file grandi e ZIP64.
  function wanted(name) { return /\.(zip|xml|p7m)$/i.test(name); }
  function blobReader(blob) { return { size: blob.size, read: async function (off, len) { return new Uint8Array(await blob.slice(off, off + len).arrayBuffer()); } }; }
  function bytesReader(u8) { return { size: u8.length, read: async function (off, len) { return u8.subarray(off, off + len); } }; }
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)) + b[o + 3] * 16777216; }
  function u64(b, o) { return u32(b, o) + u32(b, o + 4) * 4294967296; }
  async function zipEntries(rd, label) {
    const tailLen = Math.min(rd.size, 65557 + 20);
    const tail = await rd.read(rd.size - tailLen, tailLen);
    let e = -1;
    for (let i = tail.length - 22; i >= 0; i--) { if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) { e = i; break; } }
    if (e < 0) throw new Error('ZIP non valido o incompleto: ' + label);
    let count = u16(tail, e + 10), cdSize = u32(tail, e + 12), cdOff = u32(tail, e + 16);
    if (count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) {
      const l = e - 20;
      if (l >= 0 && u32(tail, l) === 0x07064b50) {
        const z64off = u64(tail, l + 8);
        const z = await rd.read(z64off, 56);
        if (u32(z, 0) === 0x06064b50) { count = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48); }
      }
    }
    const cd = await rd.read(cdOff, cdSize);
    const out = []; let p = 0; const td = new TextDecoder('utf-8');
    for (let i = 0; i < count && p + 46 <= cd.length; i++) {
      if (u32(cd, p) !== 0x02014b50) break;
      const method = u16(cd, p + 10); let csize = u32(cd, p + 20); let usize = u32(cd, p + 24);
      const nl = u16(cd, p + 28), xl = u16(cd, p + 30), cl = u16(cd, p + 32); let lho = u32(cd, p + 42);
      const name = td.decode(cd.subarray(p + 46, p + 46 + nl));
      let x = p + 46 + nl; const xe = x + xl;
      while (x + 4 <= xe) {
        const id = u16(cd, x), sz = u16(cd, x + 2);
        if (id === 1) { let q = x + 4; if (usize === 0xffffffff) { usize = u64(cd, q); q += 8; } if (csize === 0xffffffff) { csize = u64(cd, q); q += 8; } if (lho === 0xffffffff) { lho = u64(cd, q); q += 8; } }
        x += 4 + sz;
      }
      out.push({ name: name, method: method, csize: csize, usize: usize, lho: lho });
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  async function entryData(rd, en) {
    const lh = await rd.read(en.lho, 30);
    if (u32(lh, 0) !== 0x04034b50) throw new Error('intestazione locale non valida per ' + en.name);
    const start = en.lho + 30 + u16(lh, 26) + u16(lh, 28);
    const comp = await rd.read(start, en.csize);
    if (en.method === 0) return comp.slice ? comp.slice() : comp;
    if (en.method === 8) return fflate.inflateSync(comp, { out: new Uint8Array(en.usize) });
    throw new Error('metodo di compressione non supportato (' + en.method + ') per ' + en.name);
  }
  async function iterZip(rd, label, onEntry) {
    const ents = await zipEntries(rd, label);
    for (const en of ents) {
      if (S.stop) return;
      const base = en.name.split('/').pop();
      if (!base || !wanted(base) || base.indexOf('._') === 0) continue;
      let data;
      try { data = await entryData(rd, en); }
      catch (err) { S.readErrors.push({ file: en.name, src: label, err: err.message, fase: 'estrazione' }); log('Errore di estrazione ' + en.name + ': ' + err.message, 'err'); continue; }
      if (/\.zip$/i.test(base)) await iterZip(bytesReader(data), label + ' > ' + en.name, onEntry);
      else await onEntry({ src: label, inner: en.name, name: base, bytes: data });
    }
  }
  async function iterFile(file, onEntry) {
    const label = file.webkitRelativePath || file.name;
    if (/\.zip$/i.test(file.name)) await iterZip(blobReader(file), label, onEntry);
    else if (/\.(xml|p7m)$/i.test(file.name)) await onEntry({ src: label, inner: file.name, name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
  }
  function groupOf(src, inner) {
    const all = src + ' > ' + inner;
    const m = /(\d{30})_fileProdotto/i.exec(all) || /(\d{30})/.exec(all);
    if (m) return m[1];
    const parts = src.split(/\s>\s|\//); return parts.length > 1 ? parts[parts.length - 2] : 'LOTTO';
  }
  function metaQuick(bytes) {
    const t = new TextDecoder('utf-8').decode(bytes);
    const get = function (k) { const m = new RegExp('<nome>' + k + '</nome>\\s*<valore>([^<]*)</valore>').exec(t); return m ? m[1].trim() : ''; };
    return { idfile: get('idfile'), ricezione: get('dataaccoglienza'), nomefile: get('nomefile'), idregistro: get('idregistro') };
  }

  // ---------------- processi paralleli ----------------
  function makePool(n) {
    const url = O.base + 'fatture-worker.js?v=' + (O.versione || '');
    const workers = [], idle = [], waiting = new Map(); let seq = 0; const backlog = [];
    for (let i = 0; i < n; i++) {
      const w = new Worker(url);
      w.onmessage = function (e) { const cb = waiting.get(e.data.id); waiting.delete(e.data.id); idle.push(w); pump(); cb(e.data); };
      w.onerror = function (e) { log('Errore di un processo di conversione: ' + (e.message || 'sconosciuto'), 'err'); };
      workers.push(w); idle.push(w);
    }
    function pump() { while (idle.length && backlog.length) { const j = backlog.shift(); const w = idle.pop(); waiting.set(j.msg.id, j.cb); w.postMessage(j.msg, j.tr); } }
    const pool = {
      size: n,
      run: function (msg, tr) { return new Promise(function (res) { msg.id = ++seq; backlog.push({ msg: msg, tr: tr || [], cb: res }); pump(); }); },
      inflight: function () { return waiting.size + backlog.length; },
      close: function () { workers.forEach(function (w) { w.terminate(); }); if (S && S.pool === pool) S.pool = null; }
    };
    S.pool = pool;
    return pool;
  }
  async function throttle(pool, pending) {
    while (pool.inflight() > pool.size * 3) { await Promise.race(pending); }
  }
  const nProcessi = () => Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1));

  // ---------------- FASE 1: analisi ----------------
  async function scan() {
    S.items = []; S.byKey = new Map(); S.meta = new Map(); S.groups = new Map(); S.errors = []; S.readErrors = []; S.stop = false;
    liberaRisultato();
    const nW = nProcessi();
    const pool = makePool(nW);
    const t0 = Date.now(); let done = 0; let bytesDone = 0;
    const totBytes = S.files.reduce(function (s, f) { return s + f.size; }, 0);
    const pending = new Set();
    log('Lettura di ' + S.files.length + ' file (' + fmtBytes(totBytes) + ') con ' + nW + (nW === 1 ? ' processo' : ' processi paralleli'));
    for (const file of S.files) {
      if (S.stop) break;
      await iterFile(file, async function (e) {
        if (/_metaDato\.xml$/i.test(e.name)) { S.meta.set(e.name.replace(/_metaDato\.xml$/i, ''), metaQuick(e.bytes)); return; }
        const key = e.src + '|' + e.inner;
        if (S.byKey.has(key)) return;
        const item = { key: key, gid: groupOf(e.src, e.inner), src: e.src, name: e.name, rows: null, err: null, docs: [] };
        S.items.push(item); S.byKey.set(key, item);
        const p = pool.run({ type: 'scan', name: e.name, bytes: e.bytes.buffer }, [e.bytes.buffer]).then(function (r) {
          if (r.ok) item.rows = r.rows; else { item.err = r.error; }
          done++; pending.delete(p);
          if (done % 50 === 0) setProgress(done, S.items.length, 'Analisi delle fatture', t0);
        });
        pending.add(p);
        await throttle(pool, pending);
      });
      bytesDone += file.size;
      const sub = $('fx-sub'); if (sub) sub.textContent = 'File letti: ' + fmtBytes(bytesDone) + ' di ' + fmtBytes(totBytes);
    }
    await Promise.all(Array.from(pending));
    pool.close();
    setProgress(done, S.items.length, 'Analisi delle fatture', t0);
    if (S.stop) { log('Analisi interrotta.', 'warn'); return; }
    if (!S.items.length) { log('Nella selezione non ci sono fatture elettroniche (file XML o P7M).', 'err'); return; }
    buildGroups();
    log('Analisi completata: ' + S.items.length.toLocaleString('it-IT') + ' file fattura, ' + S.items.filter(function (i) { return i.err; }).length + ' non leggibili, '
      + S.meta.size.toLocaleString('it-IT') + ' metadati SdI. Tempo ' + fmtTime(Date.now() - t0), 'ok');
  }

  function buildGroups() {
    const cnt = new Map();
    for (const it of S.items) if (it.rows) for (const r of it.rows) { [r.cedPiva, r.cesPiva].forEach(function (p) { if (p) cnt.set(p, (cnt.get(p) || 0) + 1); }); }
    let best = '', bn = 0; cnt.forEach(function (v, k) { if (v > bn) { bn = v; best = k; } });
    S.company = best;
    let compName = '';
    for (const it of S.items) { if (!it.rows) continue; const r = it.rows[0]; if (r.cedPiva === best) { compName = r.cedNome; break; } if (r.cesPiva === best) { compName = r.cesNome; break; } }
    S.companyName = compName;
    const G = new Map();
    for (const it of S.items) {
      let g = G.get(it.gid);
      if (!g) { g = { gid: it.gid, n: 0, nFiles: 0, att: 0, pas: 0, q: new Map(), dmin: '', dmax: '', rmin: '', rmax: '', srcs: new Set(), err: 0 }; G.set(it.gid, g); }
      g.nFiles++; g.srcs.add(it.src.split(' > ').slice(-1)[0]);
      if (!it.rows) { g.err++; continue; }
      const meta = S.meta.get(it.name);
      for (const r of it.rows) {
        g.n++;
        if (r.cedPiva === best) g.att++; else g.pas++;
        const q = quarterOf(r.data); if (q) { const k = q.y + '-' + q.q; g.q.set(k, (g.q.get(k) || 0) + 1); }
        if (r.data) { if (!g.dmin || r.data < g.dmin) g.dmin = r.data; if (!g.dmax || r.data > g.dmax) g.dmax = r.data; }
        if (meta && meta.ricezione) { const d = meta.ricezione.slice(0, 10); if (!g.rmin || d < g.rmin) g.rmin = d; if (!g.rmax || d > g.rmax) g.rmax = d; }
      }
    }
    G.forEach(function (g) {
      let bk = '', bv = 0; g.q.forEach(function (v, k) { if (v > bv) { bv = v; bk = k; } });
      const p = bk.split('-'); g.year = +p[0] || new Date().getFullYear(); g.quarter = +p[1] || 1;
      g.ciclo = g.att >= g.pas ? 'ATTIVO' : 'PASSIVO';
    });
    S.groups = G;
    renderGroups();
  }
  const gruppiOrdinati = () => Array.from(S.groups.values()).sort(function (a, b) { return a.ciclo === b.ciclo ? (a.year - b.year || a.quarter - b.quarter) : (a.ciclo < b.ciclo ? -1 : 1); });

  function renderGroups() {
    const tb = $('fx-gruppi').querySelector('tbody'); tb.innerHTML = '';
    const arr = gruppiOrdinati();
    for (const g of arr) {
      const tr = document.createElement('tr');
      const dates = (g.dmin ? FECore.fmtDate(g.dmin) + ' - ' + FECore.fmtDate(g.dmax) : '');
      const rec = (g.rmin ? FECore.fmtDate(g.rmin) + ' - ' + FECore.fmtDate(g.rmax) : '');
      tr.innerHTML = '<td data-label="Richiesta" class="fx-mono">' + esc(g.gid) + '</td><td data-label="ZIP" class="num">' + g.srcs.size + '</td>'
        + '<td data-label="Documenti" class="num">' + g.n.toLocaleString('it-IT') + (g.err ? ' <span class="fx-errtxt">(' + g.err + ' non leggibili)</span>' : '') + '</td>'
        + '<td data-label="Date documenti">' + esc(dates) + '</td><td data-label="Ricezione SdI">' + esc(rec) + '</td>'
        + '<td data-label="Ciclo"><select data-k="ciclo"><option>ATTIVO</option><option>PASSIVO</option></select></td>'
        + '<td data-label="Trimestre"><select data-k="quarter"><option value="1">T1</option><option value="2">T2</option><option value="3">T3</option><option value="4">T4</option></select></td>'
        + '<td data-label="Anno"><input data-k="year" type="number" min="2000" max="2100" class="fx-anno"></td>';
      tr.querySelector('[data-k=ciclo]').value = g.ciclo;
      tr.querySelector('[data-k=quarter]').value = String(g.quarter);
      tr.querySelector('[data-k=year]').value = g.year;
      tr.querySelectorAll('select,input').forEach(function (el) { el.addEventListener('change', function () { const k = el.dataset.k; g[k] = k === 'ciclo' ? el.value : +el.value; liberaRisultato(); }); });
      tb.appendChild(tr);
    }
    $('fx-societa').textContent = S.company ? ((S.companyName || 'Società') + ' (P.IVA ' + S.company + ')') : 'non rilevata';
    $('fx-passo2').hidden = false;
    const rn = $('fx-radice');
    rn.value = rn.value || ('PDF FT ' + (S.companyName ? S.companyName.replace(/[^A-Za-z0-9 ]+/g, '').split(' ')[0] + ' ' : '') + (arr[0] ? arr[0].year : ''));
  }

  // ---------------- nomi dei file ----------------
  function assignNames() {
    const buckets = new Map();
    for (const it of S.items) {
      it.docs = []; it.rendered = false;
      if (!it.rows) continue;
      const g = S.groups.get(it.gid);
      const bk = g.year + '_T' + g.quarter + '_' + g.ciclo;
      let b = buckets.get(bk); if (!b) { b = { key: bk, g: g, list: [] }; buckets.set(bk, b); }
      it.rows.forEach(function (r, bi) { b.list.push({ it: it, bi: bi, r: r }); });
    }
    // duplicati: stesso file SdI presente piu' volte
    const seen = new Map();
    for (const it of S.items) { const k = it.name; seen.set(k, (seen.get(k) || 0) + 1); }
    S.docs = [];
    buckets.forEach(function (b) {
      const ctrp = function (d) { return b.g.ciclo === 'ATTIVO' ? d.r.cesNome : d.r.cedNome; };
      b.list.sort(function (a, c) { return (a.r.data || '').localeCompare(c.r.data || '') || (ctrp(a) || '').localeCompare(ctrp(c) || '') || (a.r.numero || '').localeCompare(c.r.numero || '', 'it', { numeric: true }); });
      const pre = 'T' + b.g.quarter + (b.g.ciclo === 'ATTIVO' ? 'A' : 'P');
      const folder = b.g.year + '_T' + b.g.quarter + '/' + b.g.ciclo;
      b.list.forEach(function (d, i) {
        const id = pre + '_' + String(i + 1).padStart(5, '0');
        const name = id + '_' + (d.r.data || '').replace(/-/g, '') + '_' + san(d.r.numero, 20) + '.pdf';
        const doc = { id: id, name: name, folder: folder, bucket: b.key, g: b.g, it: d.it, bi: d.bi, r: d.r, dup: seen.get(d.it.name) > 1, nBodies: d.it.rows.length, ok: false, size: 0 };
        d.it.docs.push(doc); S.docs.push(doc);
      });
    });
    return buckets;
  }

  // ---------------- FASE 2: elaborazione di tutti i file, in memoria ----------------
  function scrivi(path, name, bytes) { S.out.push({ path: path, name: name, bytes: bytes }); S.outBytes += bytes.length; }
  function liberaRisultato() {
    if (!S) return;
    S.out = []; S.outBytes = 0; S.risultato = null; S.scaricato = false;
    const p3 = $('fx-passo3'); if (p3) { p3.hidden = true; const c = $('fx-risultato'); if (c) c.innerHTML = ''; }
  }

  async function elabora(rootName) {
    S.stop = false; liberaRisultato(); S.errors = S.readErrors.slice();
    assignNames();
    const total = S.docs.length;
    const nW = nProcessi();
    const pool = makePool(nW);
    const pending = new Set(); const t0 = Date.now(); let done = 0;
    log('Elaborazione di ' + total.toLocaleString('it-IT') + ' documenti in PDF (' + nW + (nW === 1 ? ' processo' : ' processi paralleli') + ')');
    // file non leggibili: copia dell'originale nella cartella ERRORI
    for (const it of S.items) if (it.err) S.errors.push({ file: it.name, src: it.src, err: it.err, fase: 'lettura' });
    const errNames = new Set(S.items.filter(function (i) { return i.err; }).map(function (i) { return i.key; }));
    for (const file of S.files) {
      if (S.stop) break;
      await iterFile(file, async function (e) {
        if (/_metaDato\.xml$/i.test(e.name)) return;
        const key = e.src + '|' + e.inner;
        const it = S.byKey.get(key);
        if (!it) return;
        if (errNames.has(key)) { scrivi('ERRORI', e.name, e.bytes); return; }
        if (!it.docs.length || it.rendered) return;
        it.rendered = true;
        const meta = S.meta.get(it.name) || {};
        const targets = it.docs.map(function (d) {
          return { bi: d.bi, info: {
            idLabel: d.id + '  |  ' + d.g.ciclo + ' ' + d.g.year + ' T' + d.g.quarter,
            footer: 'File SdI: ' + (meta.nomefile || it.name) + (meta.idfile ? '  |  Id SdI: ' + meta.idfile : '') + (meta.ricezione ? '  |  Ricezione SdI: ' + FECore.fmtDateTime(meta.ricezione) : '') + '  |  ' + d.name,
            multi: d.nBodies > 1 ? 'Documento ' + (d.bi + 1) + ' di ' + d.nBodies + ' contenuti nello stesso file SdI ' + it.name : ''
          } };
        });
        const p = pool.run({ type: 'render', name: e.name, bytes: e.bytes.buffer, targets: targets }, [e.bytes.buffer]).then(function (r) {
          if (r.ok) {
            for (const o of r.out) {
              const d = it.docs.find(function (x) { return x.bi === o.bi; });
              const b = new Uint8Array(o.pdf);
              scrivi(d.folder, d.name, b); d.ok = true; d.size = b.length;
            }
          } else {
            S.errors.push({ file: it.name, src: it.src, err: r.error, fase: 'conversione' });
          }
          done += it.docs.length; pending.delete(p);
          if (done % 25 < it.docs.length) setProgress(done, total, 'Creazione dei PDF', t0);
        });
        pending.add(p);
        await throttle(pool, pending);
      });
    }
    await Promise.all(Array.from(pending));
    pool.close();
    setProgress(done, total, 'Creazione dei PDF', t0);
    if (S.stop) { log('Elaborazione interrotta: i file creati finora sono stati scartati.', 'warn'); liberaRisultato(); return; }
    log('Creazione dell\'indice Excel');
    const xname = 'INDICE ' + nomeCartella(rootName) + '.xlsx';
    const xbytes = buildIndex();
    scrivi('', xname, xbytes);
    const ok = S.docs.filter(function (d) { return d.ok; }).length;
    const fine = Date.now();
    S.risultato = { rootName: nomeCartella(rootName), xname: xname, total: total, ok: ok, errori: S.errors.slice(), inizio: t0, fine: fine, durata: fine - t0 };
    log('Elaborazione completata: ' + ok.toLocaleString('it-IT') + ' PDF creati su ' + total.toLocaleString('it-IT') + ' documenti; file con problemi: ' + S.errors.length + '. Tempo ' + fmtTime(fine - t0), S.errors.length ? 'warn' : 'ok');
    mostraRisultato();
  }

  function riepilogoCartelle() {
    const sum = new Map();
    for (const d of S.docs) {
      const k = d.folder; let s = sum.get(k);
      if (!s) { s = { cartella: k, t: d.g.year + ' T' + d.g.quarter, c: d.g.ciclo, n: 0, nc: 0, imp: 0, iva: 0, tot: 0, ok: 0, bytes: 0 }; sum.set(k, s); }
      s.n++; if (d.ok) { s.ok++; s.bytes += d.size; } if (/^TD0[48]$/.test(d.r.tipo)) s.nc++;
      s.imp += d.r.imponibile || 0; s.iva += d.r.iva || 0; s.tot += d.r.totale || 0;
    }
    return Array.from(sum.keys()).sort().map(function (k) { return sum.get(k); });
  }

  function buildIndex() {
    const header = ['ID', 'Trimestre', 'Ciclo', 'File PDF (link)', 'Cartella', 'Tipo doc.', 'Descrizione tipo', 'Numero', 'Data documento', 'Controparte', 'P.IVA controparte', 'C.F. controparte',
      'Imponibile', 'Imposta', 'Totale documento', 'Divisa', 'Bollo', 'Ritenute', 'Ricezione SdI', 'Id SdI', 'Nome file SdI', 'Scadenze pagamento', 'Mod. pagamento',
      'Rif. DDT', 'Rif. ordini', 'Fatture collegate', 'Causale', 'N. linee', 'N. allegati', 'Cedente', 'P.IVA cedente', 'Cessionario', 'P.IVA cessionario', 'Richiesta cassetto', 'ZIP di origine', 'Note'];
    const docs = S.docs.slice().sort(function (a, b) { return a.folder.localeCompare(b.folder) || a.id.localeCompare(b.id); });
    const rows = docs.map(function (d) {
      const r = d.r; const meta = S.meta.get(d.it.name) || {};
      const att = d.g.ciclo === 'ATTIVO';
      const notes = [];
      if (!d.ok) notes.push('PDF non creato');
      if (d.nBodies > 1) notes.push('documento ' + (d.bi + 1) + ' di ' + d.nBodies + ' nello stesso file SdI');
      if (d.dup) notes.push('file SdI presente piu volte nel download');
      if (r.totale === null) notes.push('totale documento non indicato nel file');
      return [d.id, d.g.year + ' T' + d.g.quarter, d.g.ciclo,
        d.ok ? { f: 'HYPERLINK("' + d.folder + '/' + d.name + '","' + d.name + '")', v: d.name, s: 5 } : d.name,
        d.folder, r.tipo, r.tipoDescr, r.numero, { v: r.data, t: 'd' },
        att ? r.cesNome : r.cedNome, att ? r.cesPiva : r.cedPiva, att ? r.cesCf : r.cedCf,
        { v: r.imponibile, s: 2 }, { v: r.iva, s: 2 }, { v: r.totale, s: 2 }, r.divisa, { v: r.bollo, s: 2 }, { v: r.ritenuta, s: 2 },
        { v: meta.ricezione || '', t: 'dt' }, meta.idfile || '', meta.nomefile || d.it.name, r.scadenza ? r.scadenza.split('; ').map(FECore.fmtDate).join('; ') : '', r.modPag,
        r.ddt, r.ordini, r.collegate, r.causale, r.nLinee, r.nAllegati,
        r.cedNome, r.cedPiva, r.cesNome, r.cesPiva, d.it.gid, d.it.src.split(' > ').slice(-1)[0].split('/').pop(), notes.join('; ')];
    });
    const rrows = [];
    const T = { n: 0, ok: 0, nc: 0, imp: 0, iva: 0, tot: 0 };
    riepilogoCartelle().forEach(function (s) {
      rrows.push([s.t, s.c, s.cartella, s.n, s.ok, s.nc, { v: Math.round(s.imp * 100) / 100, s: 2 }, { v: Math.round(s.iva * 100) / 100, s: 2 }, { v: Math.round(s.tot * 100) / 100, s: 2 }]);
      T.n += s.n; T.ok += s.ok; T.nc += s.nc; T.imp += s.imp; T.iva += s.iva; T.tot += s.tot;
    });
    rrows.push([{ v: 'Totale', s: 6 }, '', '', { v: T.n, s: 6 }, { v: T.ok, s: 6 }, { v: T.nc, s: 6 }, { v: Math.round(T.imp * 100) / 100, s: 7 }, { v: Math.round(T.iva * 100) / 100, s: 7 }, { v: Math.round(T.tot * 100) / 100, s: 7 }]);
    rrows.push([]);
    rrows.push(['Società', (S.companyName || '') + (S.company ? ' (P.IVA ' + S.company + ')' : '')]);
    rrows.push(['Elaborazione', 'Revilaw S.p.A. - area riservata, Utilità: eseguita da ' + revisoreTesto() + ' il ' + new Date().toLocaleString('it-IT')]);
    rrows.push(['Origine', S.files.length + ' file selezionati; ' + S.items.length + ' file fattura; ' + S.meta.size + ' metadati SdI']);
    rrows.push(['Nota', 'Importi come riportati nei file XML (note di credito TD04 con segno positivo). Imponibile e imposta dai riepiloghi IVA.']);
    rrows.push(['Dati', 'Elaborazione eseguita nel browser: i file non sono stati inviati a server né salvati nell\'area riservata.']);
    const sheets = [
      { name: 'Indice', header: header, rows: rows, freeze: true, filter: true, widths: [12, 9, 9, 34, 16, 8, 22, 16, 11, 34, 14, 16, 13, 12, 14, 6, 8, 10, 15, 13, 28, 18, 8, 30, 30, 20, 40, 7, 7, 30, 14, 30, 14, 32, 40, 30] },
      { name: 'Riepilogo', header: ['Trimestre', 'Ciclo', 'Cartella', 'N. documenti', 'PDF creati', 'di cui note di credito', 'Imponibile', 'Imposta', 'Totale documenti'], rows: rrows, freeze: true, widths: [12, 10, 18, 13, 11, 13, 16, 14, 16] }
    ];
    if (S.errors.length) sheets.push({ name: 'Errori', header: ['File', 'Origine', 'Fase', 'Errore'], rows: S.errors.map(function (e) { return [e.file, e.src, e.fase, e.err]; }), freeze: true, filter: true, widths: [40, 60, 12, 80] });
    return XLSXW.buildXlsx(fflate, sheets);
  }

  function revisoreTesto() {
    const r = (O && O.revisore) || {};
    return (r.nome || 'utente dell\'area riservata') + (r.perConto ? ' (collaboratore di ' + r.perConto + ')' : '');
  }

  // ---------------- PASSO 3: cartelle e file creati ----------------
  function mostraRisultato() {
    const ris = S.risultato; if (!ris) return;
    const cart = riepilogoCartelle();
    const errori = S.out.filter(function (f) { return f.path === 'ERRORI'; });
    const kbMedi = d => d.size ? fmtBytes(d.size) : '';
    const tabFile = function (s) {
      const suoi = S.docs.filter(function (d) { return d.folder === s.cartella; }).sort(function (a, b) { return a.id.localeCompare(b.id); });
      return '<div class="tabella-wrap fx-tab-file"><table class="dati"><thead><tr><th>File PDF</th><th>Numero</th><th>Data</th><th>Controparte</th><th class="num">Totale</th><th class="num">Dimensione</th></tr></thead><tbody>'
        + suoi.map(function (d) {
          const ctrp = d.g.ciclo === 'ATTIVO' ? d.r.cesNome : d.r.cedNome;
          return '<tr><td data-label="File PDF" class="fx-mono">' + esc(d.name) + (d.ok ? '' : ' <span class="badge rosso">non creato</span>') + '</td><td data-label="Numero">' + esc(d.r.numero) + '</td>'
            + '<td data-label="Data">' + esc(FECore.fmtDate(d.r.data)) + '</td><td data-label="Controparte">' + esc(ctrp) + '</td>'
            + '<td data-label="Totale" class="num">' + (d.r.totale === null ? '' : fmtEuro(d.r.totale)) + '</td><td data-label="Dimensione" class="num">' + kbMedi(d) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    };
    const cartelle = cart.map(function (s) {
      return '<details class="fx-cartella"><summary><span class="fx-ico">' + ICO_CARTELLA + '</span><span class="fx-percorso">' + esc(ris.rootName) + ' / ' + esc(s.cartella.replace('/', ' / ')) + '</span>'
        + '<span class="fx-conta">' + s.ok.toLocaleString('it-IT') + (s.ok === 1 ? ' PDF' : ' PDF') + (s.ok < s.n ? ' su ' + s.n : '') + ' · ' + fmtBytes(s.bytes) + '</span></summary>' + tabFile(s) + '</details>';
    }).join('');
    const indice = S.out.find(function (f) { return f.name === ris.xname; });
    const righeErr = errori.length ? '<details class="fx-cartella fx-cartella-err"><summary><span class="fx-ico">' + ICO_CARTELLA + '</span><span class="fx-percorso">' + esc(ris.rootName) + ' / ERRORI</span>'
      + '<span class="fx-conta">' + errori.length + (errori.length === 1 ? ' file originale' : ' file originali') + ' non leggibili</span></summary>'
      + '<ul class="fx-elenco">' + errori.map(function (f) { return '<li class="fx-mono">' + esc(f.name) + '</li>'; }).join('') + '</ul></details>' : '';
    const problemi = ris.errori.length ? '<details class="fx-problemi"><summary>' + ris.errori.length + (ris.errori.length === 1 ? ' file con problemi' : ' file con problemi') + ': vedi il dettaglio</summary>'
      + '<div class="tabella-wrap"><table class="dati"><thead><tr><th>File</th><th>Fase</th><th>Errore</th></tr></thead><tbody>'
      + ris.errori.map(function (e) { return '<tr><td data-label="File" class="fx-mono">' + esc(e.file) + '</td><td data-label="Fase">' + esc(e.fase) + '</td><td data-label="Errore">' + esc(e.err) + '</td></tr>'; }).join('')
      + '</tbody></table></div></details>' : '';
    const nFile = S.out.length;
    const dir = typeof window.showDirectoryPicker === 'function';
    $('fx-risultato').innerHTML =
      '<div class="fx-numeri">'
      + numero(ris.ok === ris.total ? 'verde' : 'ambra', 'PDF creati', ris.ok.toLocaleString('it-IT'), 'su ' + ris.total.toLocaleString('it-IT') + (ris.total === 1 ? ' documento' : ' documenti'))
      + numero('', 'Cartelle', cart.length + (errori.length ? 1 : 0), errori.length ? 'compresa ERRORI' : 'per trimestre e ciclo')
      + numero(ris.errori.length ? 'rosso' : 'verde', 'File con problemi', ris.errori.length, ris.errori.length ? 'nel foglio Errori dell\'indice' : 'nessuno')
      + numero('', 'Da scaricare', fmtBytes(S.outBytes), nFile.toLocaleString('it-IT') + (nFile === 1 ? ' file' : ' file') + ' · ' + fmtTime(ris.durata))
      + '</div>'
      + '<h3 class="fx-h3">Cartelle e contenuti</h3>'
      + '<p class="descrizione">Il download contiene la cartella principale <strong>' + esc(ris.rootName) + '</strong> con una sottocartella per trimestre e, dentro, ATTIVO e PASSIVO. Apri una cartella per vedere i file.</p>'
      + '<div class="fx-albero">'
      + '<div class="fx-file-radice"><span class="fx-ico">' + ICO_EXCEL + '</span><span class="fx-percorso">' + esc(ris.rootName) + ' / <strong>' + esc(ris.xname) + '</strong></span><span class="fx-conta">indice di tutti i documenti, con i link ai PDF · ' + fmtBytes(indice ? indice.bytes.length : 0) + '</span></div>'
      + cartelle + righeErr + '</div>'
      + problemi
      + '<div class="fx-azioni">'
      + '<button type="button" class="btn btn-primary" id="fx-zip">' + ICO_SCARICA + 'Scarica tutto (ZIP)</button>'
      + '<button type="button" class="btn btn-secondary" id="fx-dir"' + (dir ? '' : ' disabled title="Disponibile con Chrome o Edge"') + '>Salva in una cartella del computer</button>'
      + '<button type="button" class="btn btn-secondary" id="fx-stampa">' + ICO_STAMPA + 'Stampa il riepilogo</button>'
      + '<button type="button" class="btn btn-ghost" id="fx-nuova">Nuova elaborazione</button>'
      + '</div>'
      + '<p class="hint" id="fx-stato-download">I file sono pronti ma <strong>solo in questa pagina</strong>: scaricali prima di cambiare sezione o chiudere la finestra. Dopo non si possono recuperare, perché non vengono salvati.</p>'
      + (dir ? '' : '<p class="hint">Il salvataggio diretto in una cartella funziona con Chrome o Edge; con questo browser usa «Scarica tutto (ZIP)».</p>');
    $('fx-passo3').hidden = false;
    $('fx-zip').addEventListener('click', () => conBusy(scaricaZip));
    $('fx-dir').addEventListener('click', () => conBusy(salvaCartella));
    $('fx-stampa').addEventListener('click', stampaRiepilogo);
    $('fx-nuova').addEventListener('click', () => {
      if (!S.scaricato && !confirm('I file elaborati non sono ancora stati scaricati e andranno persi. Iniziare una nuova elaborazione?')) return;
      ricomincia();
    });
    $('fx-passo3').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function numero(classe, et, n, nota) {
    return '<div class="fx-numero' + (classe ? ' ' + classe : '') + '"><span>' + esc(et) + '</span><strong>' + esc(n) + '</strong><em>' + esc(nota) + '</em></div>';
  }
  function segnaScaricato(come) {
    S.scaricato = true;
    const el = $('fx-stato-download');
    if (el) el.innerHTML = '<span class="badge verde">' + esc(come) + '</span> Ricorda: nell\'area riservata non resta nulla. Per un\'altra copia rifai l\'elaborazione dagli ZIP originali.';
  }

  // ---------------- download ----------------
  function scaricaBlob(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  }
  const LIMITE_ZIP = 700 * 1024 * 1024;   // oltre, lo ZIP si divide in parti (i browser faticano con file enormi)
  function ordineFile() {
    // prima l'indice, poi le cartelle in ordine, poi ERRORI
    const peso = f => f.path === '' ? 0 : f.path === 'ERRORI' ? 2 : 1;
    return S.out.slice().sort(function (a, b) { return peso(a) - peso(b) || a.path.localeCompare(b.path) || a.name.localeCompare(b.name); });
  }
  function costruisciZip(files, radice) {
    return new Promise(function (ok, ko) {
      const chunks = [];
      const zip = new fflate.Zip(function (err, dat, fin) {
        if (err) { ko(err); return; }
        if (dat && dat.length) chunks.push(dat);
        if (fin) ok(new Blob(chunks, { type: 'application/zip' }));
      });
      for (const f of files) {
        const e = new fflate.ZipPassThrough(radice + '/' + (f.path ? f.path + '/' : '') + f.name);
        zip.add(e); e.push(f.bytes, true);
      }
      zip.end();
    });
  }
  async function scaricaZip() {
    const ris = S.risultato; if (!ris) return;
    const tutti = ordineFile();
    const parti = []; let cur = [], dim = 0;
    for (const f of tutti) {
      if (cur.length && dim + f.bytes.length > LIMITE_ZIP) { parti.push(cur); cur = []; dim = 0; }
      cur.push(f); dim += f.bytes.length;
    }
    if (cur.length) parti.push(cur);
    log('Preparazione del download: ' + tutti.length.toLocaleString('it-IT') + ' file' + (parti.length > 1 ? ', in ' + parti.length + ' parti' : ''));
    for (let i = 0; i < parti.length; i++) {
      const blob = await costruisciZip(parti[i], ris.rootName);
      const nome = ris.rootName + (parti.length > 1 ? ' parte ' + (i + 1) + ' di ' + parti.length : '') + '.zip';
      scaricaBlob(blob, nome);
      log('Scaricato ' + nome + ' (' + fmtBytes(blob.size) + ')', 'ok');
      if (i < parti.length - 1) await new Promise(r => setTimeout(r, 800));
    }
    if (parti.length > 1) log('Se il browser chiede di consentire più download, rispondi di sì.', 'warn');
    segnaScaricato(parti.length > 1 ? 'Scaricato in ' + parti.length + ' ZIP' : 'Scaricato');
  }
  async function salvaCartella() {
    const ris = S.risultato; if (!ris) return;
    let h;
    try { h = await window.showDirectoryPicker({ mode: 'readwrite' }); } catch (e) { return; }
    const root = await h.getDirectoryHandle(ris.rootName, { create: true });
    const cache = new Map();
    async function dirFor(path) {
      if (cache.has(path)) return cache.get(path);
      let d = root;
      for (const p of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(p, { create: true });
      cache.set(path, d); return d;
    }
    const tutti = ordineFile(); const t0 = Date.now(); let n = 0;
    for (const f of tutti) {
      const d = await dirFor(f.path); const fh = await d.getFileHandle(f.name, { create: true });
      const w = await fh.createWritable(); await w.write(f.bytes); await w.close();
      n++; if (n % 25 === 0 || n === tutti.length) setProgress(n, tutti.length, 'Salvataggio nella cartella', t0);
    }
    log('Salvati ' + n.toLocaleString('it-IT') + ' file nella cartella «' + ris.rootName + '».', 'ok');
    segnaScaricato('Salvato nella cartella');
  }

  // ---------------- stampa del riepilogo ----------------
  function stampaRiepilogo() {
    const ris = S.risultato; if (!ris || !O.stampa) return;
    const fine = fmtGiornoOra(ris.fine), ora = fmtGiornoOra(Date.now());
    const cart = riepilogoCartelle();
    const T = cart.reduce(function (t, s) { t.n += s.n; t.ok += s.ok; t.nc += s.nc; t.imp += s.imp; t.iva += s.iva; t.tot += s.tot; return t; }, { n: 0, ok: 0, nc: 0, imp: 0, iva: 0, tot: 0 });
    const totBytes = S.files.reduce(function (s, f) { return s + f.size; }, 0);
    const vuoto = '<span class="pc-rep-muto">-</span>';
    const dati = [
      ['Elaborazione eseguita da', revisoreTesto()],
      ['Data e ora dell\'elaborazione', fine.giorno + ' alle ' + fine.ora],
      ['File selezionati', S.files.length.toLocaleString('it-IT') + ' (' + fmtBytes(totBytes) + ')'],
      ['File fattura letti', S.items.length.toLocaleString('it-IT') + ' · metadati SdI ' + S.meta.size.toLocaleString('it-IT')],
      ['Cartella principale', ris.rootName],
      ['Durata dell\'elaborazione', fmtTime(ris.durata)]
    ];
    const numeri = [
      ['', 'Documenti', T.n.toLocaleString('it-IT'), 'nei file fattura'],
      [ris.ok === ris.total ? 'verde' : 'ambra', 'PDF creati', ris.ok.toLocaleString('it-IT'), ris.ok === ris.total ? 'tutti i documenti' : (ris.total - ris.ok) + ' non creati'],
      ['', 'Note di credito', T.nc.toLocaleString('it-IT'), 'TD04 e TD08'],
      [ris.errori.length ? 'rosso' : 'verde', 'File con problemi', ris.errori.length.toLocaleString('it-IT'), ris.errori.length ? 'elencati sotto' : 'nessuno']
    ];
    const tabCartelle = '<section class="pc-rep-sez"><h2><b>Cartelle create</b><span>' + cart.length + (cart.length === 1 ? ' cartella' : ' cartelle') + ' · indice ' + esc(ris.xname) + '</span></h2>'
      + '<table class="pc-rep-tab fx-rep-tab fx-rep-cart"><thead><tr><th class="fx-c-cart">Cartella</th><th class="num">Documenti</th><th class="num">PDF creati</th><th class="num">Note di credito</th><th class="num">Imponibile</th><th class="num">Imposta</th><th class="num">Totale documenti</th></tr></thead><tbody>'
      + cart.map(function (s) { return '<tr><td>' + esc(ris.rootName + '/' + s.cartella) + '</td><td class="num">' + s.n.toLocaleString('it-IT') + '</td><td class="num">' + s.ok.toLocaleString('it-IT') + '</td><td class="num">' + s.nc.toLocaleString('it-IT') + '</td><td class="num">' + fmtEuro(s.imp) + '</td><td class="num">' + fmtEuro(s.iva) + '</td><td class="num">' + fmtEuro(s.tot) + '</td></tr>'; }).join('')
      + '</tbody><tfoot><tr><td>Totale</td><td class="num">' + T.n.toLocaleString('it-IT') + '</td><td class="num">' + T.ok.toLocaleString('it-IT') + '</td><td class="num">' + T.nc.toLocaleString('it-IT') + '</td><td class="num">' + fmtEuro(T.imp) + '</td><td class="num">' + fmtEuro(T.iva) + '</td><td class="num">' + fmtEuro(T.tot) + '</td></tr></tfoot></table></section>';
    const gr = gruppiOrdinati();
    const tabRichieste = '<section class="pc-rep-sez"><h2><b>Richieste del cassetto fiscale</b><span>' + gr.length + (gr.length === 1 ? ' richiesta' : ' richieste') + '</span></h2>'
      + '<table class="pc-rep-tab fx-rep-tab"><thead><tr><th class="fx-c-rich">Richiesta</th><th class="num">ZIP</th><th class="num">Documenti</th><th>Date documenti</th><th>Ricezione SdI</th><th>Classificata come</th></tr></thead><tbody>'
      + gr.map(function (g) {
        return '<tr><td class="pc-rep-rif">' + esc(g.gid) + '</td><td class="num">' + g.srcs.size + '</td><td class="num">' + g.n.toLocaleString('it-IT') + (g.err ? '<span class="pc-rep-sotto">' + g.err + ' non leggibili</span>' : '') + '</td>'
          + '<td>' + (g.dmin ? esc(FECore.fmtDate(g.dmin) + ' - ' + FECore.fmtDate(g.dmax)) : vuoto) + '</td><td>' + (g.rmin ? esc(FECore.fmtDate(g.rmin) + ' - ' + FECore.fmtDate(g.rmax)) : vuoto) + '</td>'
          + '<td>' + esc(g.ciclo + ' ' + g.year + ' T' + g.quarter) + '</td></tr>';
      }).join('') + '</tbody></table></section>';
    const MAX_ERR = 300;
    const tabErrori = ris.errori.length ? '<section class="pc-rep-sez"><h2><b>File con problemi</b><span>' + ris.errori.length + (ris.errori.length === 1 ? ' file' : ' file') + (ris.errori.length > MAX_ERR ? ', i primi ' + MAX_ERR + ' (tutti nel foglio Errori dell\'indice)' : '') + '</span></h2>'
      + '<table class="pc-rep-tab fx-rep-tab"><thead><tr><th class="fx-c-file">File</th><th class="fx-c-fase">Fase</th><th>Errore</th></tr></thead><tbody>'
      + ris.errori.slice(0, MAX_ERR).map(function (e) { return '<tr><td class="pc-rep-rif fx-a-capo">' + esc(e.file) + '</td><td>' + esc(e.fase) + '</td><td>' + esc(e.err) + '</td></tr>'; }).join('')
      + '</tbody></table></section>' : '';
    const firma = t => '<div class="pc-rep-firma"><strong>' + t + '</strong><div><span>Nome e cognome</span><span>Data</span><span>Firma</span></div></div>';
    const foglio = '<article class="pc-rep fx-rep" lang="it">'
      + '<header class="pc-rep-testa"><div class="pc-rep-marchio"><img src="../zls_zes/img/logo-revilaw.png" alt=""><div><strong>Revilaw S.p.A.</strong><span>Società di revisione legale</span></div></div>'
      + '<div class="pc-rep-titolo"><span class="pc-rep-occhiello">Utilità · Fatture elettroniche XML in PDF</span><h1>Riepilogo della conversione delle fatture</h1><p>Elaborazione del ' + esc(fine.giorno) + ' alle ' + esc(fine.ora) + '</p></div></header>'
      + '<section class="pc-rep-chi"><div class="pc-rep-societa"><span>Società rilevata</span><strong>' + esc(S.companyName || 'non rilevata') + '</strong><em>' + (S.company ? 'P.IVA ' + esc(S.company) : '&nbsp;') + '</em></div>'
      + '<dl class="pc-rep-dati">' + dati.map(([a, b]) => '<div><dt>' + esc(a) + '</dt><dd>' + esc(b || '-') + '</dd></div>').join('') + '</dl></section>'
      + '<section class="pc-rep-numeri">' + numeri.map(([cl, et, n, nota]) => '<div class="pc-rep-numero' + (cl ? ' ' + cl : '') + '"><span>' + esc(et) + '</span><strong>' + esc(n) + '</strong><em>' + esc(nota) + '</em></div>').join('') + '</section>'
      + tabCartelle + tabRichieste + tabErrori
      + '<footer class="pc-rep-chiusa"><p class="pc-rep-nota"><strong>Dati non salvati.</strong> Le fatture sono state lette ed elaborate solo nel browser di chi ha eseguito l\'elaborazione: '
      + 'i file non sono stati inviati a nessun server e né i file né i risultati sono stati salvati nell\'area riservata. I PDF sono copie di cortesia generate dai file XML scaricati dal cassetto fiscale: '
      + 'non sostituiscono i documenti originali trasmessi tramite SdI. Gli importi sono riportati come indicati nei file XML (note di credito con segno positivo); imponibile e imposta derivano dai riepiloghi IVA.</p>'
      + '<div class="pc-rep-firme">' + firma('Il revisore') + firma('Verificato da') + '</div>'
      + '<p class="pc-rep-doc"><span>Revilaw S.p.A. · Utilità · ' + esc(S.companyName || ris.rootName) + '</span><span>Stampato il ' + esc(ora.giorno) + ' alle ' + esc(ora.ora) + ' da ' + esc(revisoreTesto()) + '</span></p></footer>'
      + '</article>';
    O.stampa(foglio, {
      barra: 'Riepilogo della conversione delle fatture · ' + (S.companyName || ris.rootName),
      spiega: 'Anteprima del foglio A4. Per averlo in PDF, nella finestra di stampa scegli «Salva come PDF».',
      piede: 'Revilaw S.p.A. · Utilità · Fatture XML in PDF · ' + (S.companyName || ris.rootName),
      nomeFile: 'Riepilogo conversione fatture - ' + (S.companyName || ris.rootName) + ' - ' + fine.giorno.replace(/\//g, '-'),
      verticale: true
    });
  }

  // ---------------- interfaccia ----------------
  const ICO_CARTELLA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const ICO_EXCEL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13l4 5m0-5l-4 5"/></svg>';
  const ICO_SCARICA = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
  const ICO_STAMPA = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';

  function scheletro() {
    return '<section class="card fx-passo" id="fx-passo1">'
      + '<h2 class="fx-tit"><span class="fx-n">1</span>Seleziona gli ZIP scaricati dal cassetto fiscale</h2>'
      + '<div class="fx-drop" id="fx-drop">Trascina qui la cartella (ad esempio «DAL I AL III TRIM 2026») oppure i file ZIP.'
      + '<span class="hint">Vanno bene anche gli ZIP creati da Google Drive quando si scarica una cartella intera, e i file XML o P7M sciolti.</span></div>'
      + '<div class="fx-riga">'
      + '<label class="btn btn-primary fx-scegli">Scegli una cartella<input id="fx-in-cartella" type="file" webkitdirectory directory multiple></label>'
      + '<label class="btn btn-secondary fx-scegli">Scegli singoli file<input id="fx-in-file" type="file" multiple accept=".zip,.xml,.p7m"></label>'
      + '<span id="fx-info" class="hint">Nessun file selezionato</span></div>'
      + '<div class="fx-riga"><button type="button" class="btn btn-primary" id="fx-analizza" disabled>Analizza i file</button>'
      + '<button type="button" class="btn btn-secondary" id="fx-stop" hidden>Interrompi</button></div>'
      + '<div class="fx-barra"><div id="fx-bar"></div></div><div id="fx-prog" class="hint"></div><div id="fx-sub" class="hint"></div>'
      + '<div id="fx-log" class="fx-log" hidden></div>'
      + '</section>'
      + '<section class="card fx-passo" id="fx-passo2" hidden>'
      + '<h2 class="fx-tit"><span class="fx-n">2</span>Controlla la classificazione ed elabora</h2>'
      + '<p class="descrizione">Ogni riga è una richiesta di download del cassetto fiscale. Ciclo e trimestre sono proposti in base alle fatture contenute (società rilevata: <strong id="fx-societa"></strong>): correggili se serve.</p>'
      + '<div class="tabella-wrap"><table class="dati" id="fx-gruppi"><thead><tr><th>Richiesta del cassetto</th><th class="num">ZIP</th><th class="num">Documenti</th><th>Date documenti</th><th>Ricezione SdI</th><th>Ciclo</th><th>Trimestre</th><th>Anno</th></tr></thead><tbody></tbody></table></div>'
      + '<div class="campo fx-campo-radice"><label for="fx-radice">Nome della cartella principale</label><input id="fx-radice" type="text" maxlength="80"></div>'
      + '<p class="hint">Struttura: <span class="fx-mono">cartella principale / ANNO_T1 / ATTIVO o PASSIVO / T1A_00001_20260115_numero.pdf</span>, più l\'<span class="fx-mono">INDICE ... .xlsx</span> nella cartella principale, con i link ai PDF. I numeri progressivi seguono la data del documento.</p>'
      + '<div class="fx-riga"><button type="button" class="btn btn-primary" id="fx-elabora">Elabora tutti i file</button>'
      + '<span class="hint">Vengono creati tutti i PDF e l\'indice; alla fine vedi cartelle e contenuti e scarichi tutto in una volta.</span></div>'
      + '</section>'
      + '<section class="card fx-passo" id="fx-passo3" hidden>'
      + '<h2 class="fx-tit"><span class="fx-n">3</span>Risultato: cartelle, download e riepilogo</h2>'
      + '<div id="fx-risultato"></div>'
      + '</section>';
  }

  function conBusy(fn) {
    if (S.running) return Promise.resolve();
    busy(true);
    return Promise.resolve().then(fn).catch(function (err) { log('Errore: ' + ((err && err.message) || err), 'err'); }).then(function () { busy(false); });
  }
  function busy(b) {
    S.running = b;
    ['fx-analizza', 'fx-elabora', 'fx-in-cartella', 'fx-in-file', 'fx-zip', 'fx-dir', 'fx-stampa', 'fx-nuova', 'fx-radice'].forEach(function (id) { const el = $(id); if (el) el.disabled = b || (id === 'fx-analizza' && !S.files.length) || (id === 'fx-dir' && typeof window.showDirectoryPicker !== 'function'); });
    R.querySelectorAll('#fx-gruppi select, #fx-gruppi input').forEach(function (el) { el.disabled = b; });
    const st = $('fx-stop'); if (st) st.hidden = !b;
    R.classList.toggle('fx-occupato', b);
  }
  function setFiles(list) {
    if (S.running) return;
    if (S.risultato && !S.scaricato && !confirm('I file elaborati non sono ancora stati scaricati e andranno persi. Continuare con la nuova selezione?')) return;
    S.files = Array.from(list).filter(function (f) { return /\.(zip|xml|p7m)$/i.test(f.name); });
    S.files.sort(function (a, b) { return (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'it', { numeric: true }); });
    const tot = S.files.reduce(function (s, f) { return s + f.size; }, 0);
    $('fx-info').textContent = S.files.length ? S.files.length + (S.files.length === 1 ? ' file selezionato' : ' file selezionati') + ' (' + fmtBytes(tot) + ')' : 'Nella selezione non ci sono file ZIP, XML o P7M';
    $('fx-analizza').disabled = !S.files.length;
    $('fx-passo2').hidden = true; liberaRisultato();
    S.items = []; S.groups = new Map(); S.docs = [];
  }
  async function collectDropped(items) {
    const files = [];
    async function walk(entry, path) {
      if (entry.isFile) { const f = await new Promise(function (res, rej) { entry.file(res, rej); }); try { Object.defineProperty(f, 'webkitRelativePath', { value: path + f.name }); } catch (e) { /* proprieta' non ridefinibile */ } files.push(f); }
      else if (entry.isDirectory) {
        const reader = entry.createReader();
        for (;;) { const ents = await new Promise(function (res, rej) { reader.readEntries(res, rej); }); if (!ents.length) break; for (const e of ents) await walk(e, path + entry.name + '/'); }
      }
    }
    for (const it of items) { const e = it.webkitGetAsEntry && it.webkitGetAsEntry(); if (e) await walk(e, ''); }
    return files;
  }
  function ricomincia() {
    chiudi();
    S = nuovoStato();
    R.innerHTML = scheletro();
    collega();
  }
  function collega() {
    $('fx-in-cartella').addEventListener('change', function (e) { setFiles(e.target.files); e.target.value = ''; });
    $('fx-in-file').addEventListener('change', function (e) { setFiles(e.target.files); e.target.value = ''; });
    const dz = $('fx-drop');
    dz.addEventListener('dragover', function (e) { e.preventDefault(); dz.classList.add('sopra'); });
    dz.addEventListener('dragleave', function () { dz.classList.remove('sopra'); });
    dz.addEventListener('drop', async function (e) { e.preventDefault(); dz.classList.remove('sopra'); if (S.running) return; const fs = await collectDropped(e.dataTransfer.items); setFiles(fs.length ? fs : e.dataTransfer.files); });
    $('fx-analizza').addEventListener('click', () => conBusy(scan));
    $('fx-stop').addEventListener('click', function () { S.stop = true; log('Interruzione richiesta', 'warn'); });
    $('fx-elabora').addEventListener('click', () => {
      if (S.risultato && !S.scaricato && !confirm('C\'è già un\'elaborazione non scaricata: rifacendola, quella andrà persa. Procedere?')) return;
      conBusy(() => elabora(($('fx-radice').value || 'PDF FT').trim()));
    });
  }

  function monta(el, opzioni) {
    chiudi();
    O = opzioni || {};
    R = el;
    S = nuovoStato();
    R.classList.add('fx-app');
    R.innerHTML = scheletro();
    collega();
  }
  // ferma i processi e butta via tutto quello che c'e' in memoria
  function chiudi() {
    if (S) {
      S.stop = true;
      if (S.pool) { try { S.pool.close(); } catch (e) { /* gia' chiuso */ } }
      S.out = []; S.files = []; S.items = []; S.byKey = new Map(); S.docs = []; S.meta = new Map();
    }
    S = null;
  }

  window.RVFatture = {
    monta: monta,
    chiudi: chiudi,
    inCorso: function () { return !!(S && S.running); },
    daScaricare: function () { return !!(S && S.risultato && !S.scaricato); }
  };
})();
