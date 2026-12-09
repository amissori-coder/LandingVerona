/* ============================================================
   Cron: Radar Bandi, il confronto giornaliero con i bandi
   ------------------------------------------------------------
   Lavoro programmato (vercel.json). Confronta le richieste aperte del
   Radar Bandi con i bandi pubblicati sul sito e avvisa per email chi
   le segue quando un bando e' riconducibile a una richiesta: ai
   referenti dei bandi per le richieste di tutti, solo a chi l'ha
   riservata per una richiesta riservata. Le regole stanno in
   lib/radar-riscontri.js.

   UNA VOLTA AL GIORNO. Il lavoro e' programmato tre volte nella
   mattina, ma il confronto lo fa il primo giro che riesce: gli altri
   trovano il giorno gia' chiuso e non fanno niente. Servono solo se il
   sito non risponde o la posta non parte (Vercel non ritenta i lavori
   falliti).

   Protezione: come gli altri lavori programmati, solo con
   l'intestazione Authorization e il segreto CRON_SECRET, che Vercel
   mette da se'. Chiamata a mano (per provare): GET con la stessa
   intestazione.
   ============================================================ */

const N = require('../lib/newsletter');
const RISCONTRI = require('../lib/radar-riscontri');

module.exports = async (req, res) => {
    const segreto = String(process.env.CRON_SECRET || '').trim();
    const auth = String((req.headers || {})['authorization'] || '');
    if (!segreto || auth !== 'Bearer ' + segreto) { res.status(401).json({ ok: false, msg: 'Non autorizzato' }); return; }
    try {
        N.initAdmin();
        const conti = await RISCONTRI.giro(N.admin.firestore());
        // i conti finiscono nei log di Vercel: e' li' che si guarda se il giro lavora
        if (conti.erroreSito || conti.mailFallite) console.warn('Radar bandi, riscontri:', JSON.stringify(conti));
        else if (!conti.giaFatto) console.log('Radar bandi, riscontri:', JSON.stringify(conti));
        res.status(200).json(Object.assign({ ok: true }, conti));
    } catch (e) {
        console.error('Radar bandi, riscontri:', String((e && e.message) || e).slice(0, 200));
        res.status(500).json({ ok: false });
    }
};
