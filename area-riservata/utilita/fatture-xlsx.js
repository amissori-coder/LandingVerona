/* Scrittore XLSX minimale (stringhe inline, stili base, filtro, riquadro bloccato, link). */
(function (root) {
  'use strict';
  function esc(s) {
    return String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function dateSerial(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso || '');
    if (!m) return null;
    const d = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    let v = d / 86400000 + 25569;
    if (m[4]) v += (+m[4] * 60 + +m[5]) / 1440;
    return v;
  }
  // styles: 0 normale, 1 intestazione, 2 importo, 3 data, 4 data e ora, 5 link, 6 grassetto, 7 importo grassetto
  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy hh:mm"/></numFmts>' +
    '<fonts count="4"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><u/><sz val="10"/><color rgb="FF164068"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0A2844"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="medium"><color rgb="FFC9A227"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="8">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  // cell: null | string | number | {v, s, f, t:'d'|'dt'|'n'|'s'}
  function cellXml(ref, c) {
    if (c === null || c === undefined || c === '') return '';
    if (typeof c === 'number') return isFinite(c) ? '<c r="' + ref + '"><v>' + c + '</v></c>' : '';
    if (typeof c === 'string') return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(c) + '</t></is></c>';
    const s = c.s ? ' s="' + c.s + '"' : '';
    if (c.f) return '<c r="' + ref + '"' + s + ' t="str"><f>' + esc(c.f) + '</f><v>' + esc(c.v || '') + '</v></c>';
    if (c.t === 'd' || c.t === 'dt') {
      const v = dateSerial(c.v); if (v === null) return c.v ? '<c r="' + ref + '" t="inlineStr"><is><t>' + esc(c.v) + '</t></is></c>' : '';
      return '<c r="' + ref + '" s="' + (c.s || (c.t === 'd' ? 3 : 4)) + '"><v>' + v + '</v></c>';
    }
    if (typeof c.v === 'number') return isFinite(c.v) ? '<c r="' + ref + '"' + s + '><v>' + c.v + '</v></c>' : '';
    if (c.v === null || c.v === undefined || c.v === '') return '';
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(c.v) + '</t></is></c>';
  }
  function sheetXml(sh) {
    const out = [];
    out.push('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">');
    const nCols = sh.header ? sh.header.length : (sh.rows[0] || []).length;
    if (sh.freeze) out.push('<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>');
    if (sh.widths) { out.push('<cols>'); sh.widths.forEach(function (w, i) { out.push('<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'); }); out.push('</cols>'); }
    out.push('<sheetData>');
    let r = 1;
    if (sh.header) {
      let x = '<row r="1" ht="30" customHeight="1">';
      sh.header.forEach(function (h, i) { x += cellXml(colName(i) + 1, { v: h, s: 1 }); });
      out.push(x + '</row>'); r = 2;
    }
    for (const row of sh.rows) {
      let x = '<row r="' + r + '">';
      for (let i = 0; i < row.length; i++) x += cellXml(colName(i) + r, row[i]);
      out.push(x + '</row>'); r++;
    }
    out.push('</sheetData>');
    if (sh.filter && sh.header && sh.rows.length) out.push('<autoFilter ref="A1:' + colName(nCols - 1) + (r - 1) + '"/>');
    out.push('</worksheet>');
    return out;
  }
  // sheets: [{name, header, rows, widths, freeze, filter}] ; fflate richiesto
  function buildXlsx(fflate, sheets) {
    const enc = function (parts) {
      // codifica a pezzi per non creare stringhe enormi
      const bufs = []; let tot = 0; let acc = '';
      for (const p of parts) { acc += p; if (acc.length > 4000000) { const b = fflate.strToU8(acc); bufs.push(b); tot += b.length; acc = ''; } }
      if (acc) { const b = fflate.strToU8(acc); bufs.push(b); tot += b.length; }
      const out = new Uint8Array(tot); let o = 0; for (const b of bufs) { out.set(b, o); o += b.length; }
      return out;
    };
    const files = {};
    files['[Content_Types].xml'] = fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>');
    files['_rels/.rels'] = fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    let defNames = '';
    sheets.forEach(function (s, i) {
      if (s.filter && s.header && s.rows.length) defNames += '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">\'' + esc(s.name).replace(/'/g, "''") + '\'!$A$1:$' + colName(s.header.length - 1) + '$' + (s.rows.length + 1) + '</definedName>';
    });
    files['xl/workbook.xml'] = fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets>' + (defNames ? '<definedNames>' + defNames + '</definedNames>' : '') + '</workbook>');
    files['xl/_rels/workbook.xml.rels'] = fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    files['xl/styles.xml'] = fflate.strToU8(STYLES);
    sheets.forEach(function (s, i) { files['xl/worksheets/sheet' + (i + 1) + '.xml'] = enc(sheetXml(s)); });
    return fflate.zipSync(files, { level: 6 });
  }
  const api = { buildXlsx: buildXlsx };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XLSXW = api;
})(typeof self !== 'undefined' ? self : this);
