/* Convertitore delle fatture elettroniche: il processo che lavora in parallelo.
   Riceve i byte di un file fattura (XML o P7M) e restituisce le righe per
   l'indice (fase di analisi) o i PDF di cortesia (fase di elaborazione).
   Lavora solo in memoria, dentro il browser: non scrive e non spedisce niente. */
importScripts('lib/jspdf.umd.min.js?v=20261207a', 'lib/jspdf.plugin.autotable.min.js?v=20261207a', 'fatture-core.js?v=20261207a');

(function () {
  var JsPDF = self.jspdf.jsPDF;
  function autoTable(doc, opts) { return doc.autoTable(opts); }
  self.onmessage = function (e) {
    var m = e.data;
    try {
      var xml = FECore.extractXmlText(new Uint8Array(m.bytes), m.name);
      var inv = FECore.parseInvoice(xml);
      if (!inv.bodies.length) throw new Error('Nessun FatturaElettronicaBody nel file');
      if (m.type === 'scan') {
        var rows = inv.bodies.map(function (b, i) { return FECore.rowData(inv, i); });
        self.postMessage({ id: m.id, ok: true, rows: rows });
      } else {
        var out = [], tr = [];
        for (var i = 0; i < m.targets.length; i++) {
          var t = m.targets[i];
          var pdf = FECore.renderPdf(JsPDF, autoTable, inv, t.bi, t.info);
          out.push({ bi: t.bi, pdf: pdf }); tr.push(pdf);
        }
        self.postMessage({ id: m.id, ok: true, out: out }, tr);
      }
    } catch (err) {
      self.postMessage({ id: m.id, ok: false, error: String((err && err.message) || err) });
    }
  };
})();
