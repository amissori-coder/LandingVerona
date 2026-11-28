/* ============================================================
   MANDATO DI REVISIONE LEGALE PER GLI ENTI DEL TERZO SETTORE
   ------------------------------------------------------------
   Compone il PDF della proposta di incarico triennale per un ETS
   (ODV, APS, fondazioni, altri enti del Terzo settore): la
   revisione legale e' quella dell'art. 31 del D.Lgs. 117/2017,
   svolta secondo il D.Lgs. 39/2010.

   Rispetto al mandato delle societa' cambiano i riferimenti
   normativi e il lessico: "Ente" e non "Societa'", "relazione di
   missione" e non "relazione sulla gestione", "rendiconto
   gestionale", "Organo di Controllo", "governo associativo".

   Il testo sta TUTTO qui sotto, in testoLettera(): per correggere
   una clausola si cambia quella riga e basta. Le parti fra **due
   asterischi** escono in grassetto.

   Gli allegati per il cliente (scheda di identificazione, privacy,
   dati per la fatturazione) non si riscrivono: si prendono dal
   modello PDF della revisione triennale gia' caricato in "Dati e
   backup", togliendogli le pagine della lettera. Cosi' restano
   uguali a quelli di tutti gli altri mandati, campi compilabili
   compresi.

   Lo carica app.js solo quando serve (stampa di un mandato ETS).
   Funziona anche fuori dal browser: le prove lo usano da Node.
   ============================================================ */
(function (radice) {
    'use strict';

    const A4 = [595.28, 841.89];
    const STUDIO = 'REVILAW S.p.A.';
    const SEDE = 'Via XX Settembre, 9';
    const CITTA = 'Verona';
    const PIEDE = [STUDIO + ' - Revisione Legale', SEDE + ' - 37129 ' + CITTA, 'Codice Fiscale: 04641610235'];
    // il modello triennale ha la firma a pagina 20: le pagine fino a quella sono la lettera
    const PAGINA_FIRMA_MODELLO = 19;

    // numeri all'italiana con il punto delle migliaia anche a quattro cifre (4.000,00):
    // il formato di sistema lo mette solo da 10.000 in su
    function numero(v, decimali) {
        const parti = Math.abs(Number(v) || 0).toFixed(decimali).split('.');
        return parti[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (parti[1] ? ',' + parti[1] : '');
    }
    const ore = v => (Number(v) > 0 ? numero(v, 0) : '');
    const euro = v => (Number(v) > 0 ? numero(v, 2) : '');
    const perc = p => String(Math.round(Number(p) * 100) / 100).replace('.', ',');

    // un dato dell'incarico non deve poter accendere il grassetto ne' andare a capo
    function dato(v, vuoto) {
        const s = String(v == null ? '' : v).replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
        return s || (vuoto == null ? '' : vuoto);
    }

    /* ---------- IL TESTO DELLA LETTERA ----------
       Ogni voce e' [tipo, testo]:
         p        paragrafo giustificato
         centro   riga centrata in grassetto
         h        titolo di paragrafo numerato: [h, numero, titolo]
         sub      sottotitolo in grassetto con il punto elenco
         capo     sottotitolo in grassetto senza punto elenco
         li       voce di elenco con il trattino
         let      voce di elenco con la lettera: [let, 'a)', testo]
         tabella  la tabella di ore e corrispettivi
         pagina   salto pagina                                          */
    function testoLettera(d) {
        const S = STUDIO;
        const resp = d.responsabile ? 'Dott. ' + d.responsabile : 'Dott. ____________________';
        const spese = d.spesePerc > 0
            ? 'I corrispettivi sopra indicati riguardano esclusivamente le prestazioni professionali per la revisione legale e non comprendono le spese sostenute per lo svolgimento del lavoro, quali, indicativamente, le spese relative a viaggi e pernottamenti, nella stessa misura in cui sono sostenute, le spese accessorie relative alla tecnologia (banche dati, software, ecc.) ed ai servizi di segreteria e comunicazione, **addebitate nella misura forfettaria del ' + perc(d.spesePerc) + '% degli onorari, nonché l\'IVA.**'
            : 'I corrispettivi sopra indicati riguardano esclusivamente le prestazioni professionali per la revisione legale e non comprendono le spese sostenute per lo svolgimento del lavoro, quali, indicativamente, le spese relative a viaggi e pernottamenti, **addebitate nella stessa misura in cui sono sostenute, nonché l\'IVA.**';
        const fatt = d.fatturazione === 'specifica'
            ? 'fatturazione in un\'unica soluzione alla data ' + (d.fattData ? 'del ' + d.fattData : 'concordata')
            : 'fatturazione ' + (d.fatturazione === 'mensile' ? 'mensile' : (d.fatturazione === 'annuale' ? 'annuale' : 'trimestrale')) + ' fino a completamento del lavoro';
        // primo esercizio con un corrispettivo diverso da quello a regime: la lettera lo dice.
        // La ragione (attivita' non ricorrenti) si scrive solo quando e' piu' alto.
        const primoAnno = !d.primoAnno ? ''
            : ' Per il primo esercizio (' + d.primo + ')'
                + (d.primoAnno.compenso > d.compensoTotale
                    ? ', in considerazione delle attività non ricorrenti del primo anno, '
                        + (d.primoAnno.ore ? 'le ore stimate sono ' + ore(d.primoAnno.ore) + ' e ' : '')
                    : ' ')
                + 'il corrispettivo è pari a euro ' + euro(d.primoAnno.compenso) + '.';

        /* Paragrafo 15: il mandato dice se il cliente HA un Modello 231 oppure no, secondo
           la risposta data nel wizard alla creazione o al rinnovo. Senza risposta (non
           dovrebbe capitare: il wizard la pretende) la frase resta in forma condizionale,
           cosi' il mandato non afferma una cosa che nessuno ha verificato. */
        const mog = 'Modello di Organizzazione, Gestione e Controllo ai sensi del D.Lgs. n. 231/2001';
        const modello231 = d.modello231 === true
            ? 'Il cliente dispone di un ' + mog + ' e non richiede a ' + S + ' alcuna attestazione concernente il rispetto degli standard di condotta in esso contenuti.'
            : d.modello231 === false
                ? 'Il cliente non dispone di un ' + mog + '. Qualora il Modello venisse adottato nel corso dell\'incarico, il cliente ne darà comunicazione a ' + S + ', alla quale non è comunque richiesta alcuna attestazione concernente il rispetto degli standard di condotta in esso contenuti.'
                : 'Qualora il cliente disponga di un ' + mog + ', non è richiesta a ' + S + ' alcuna attestazione concernente il rispetto degli standard di condotta in esso contenuti.';

        return [
            ['oggetto', 'Oggetto: Proposta di revisione legale ex art. 13 D.Lgs. n. 39/2010 e art. 31 D.Lgs. n. 117/2017'],
            ['p', 'Egregi Signori,'],
            ['p', 'facendo seguito alla Vostra gradita richiesta, siamo lieti di sottoporre la nostra proposta per i servizi di Revisione legale ai sensi dell\'art. 13 del D.Lgs. n. 39/2010 secondo le caratteristiche e le condizioni di seguito esposte.'],
            ['p', 'Precisiamo che la presente proposta è stata predisposta sulla base del sopracitato decreto. Tale decreto prevede l\'emanazione di una serie di regolamenti/provvedimenti di attuazione che potrebbero avere effetto sul contenuto della presente proposta e sulle modalità di svolgimento del nostro incarico. Sarà pertanto nostra cura comunicarVi eventuali modifiche alla presente che si dovessero rendere necessarie nel corso dello svolgimento dell\'incarico, derivanti dall\'emanazione dei regolamenti/provvedimenti sopracitati.'],
            ['centro', 'Oggetto dell\'incarico'],
            ['p', 'Oggetto della proposta, formulata in ottemperanza alle disposizioni di cui agli artt. 14, c. 1, e art. 17, comma 1, del D.Lgs. n. 39/2010, è il seguente:'],
            ['li', 'la revisione legale prevista dall\'art. 31 del D.Lgs. n. 117/2017 è la medesima revisione legale del D.Lgs. n. 39/2010;'],
            ['li', 'l\'attività dell\'organo di controllo e di quello di revisione, oltre che dalle previsioni del D.Lgs. n. 117/2017 e dalla regolamentazione statutaria, è regolata dalle disposizioni del c.c. in tema di società di capitali;'],
            ['li', 'la revisione legale del bilancio d\'esercizio per ciascuno dei tre esercizi con chiusura dal **31 dicembre ' + d.primo + ' al 31 dicembre ' + d.ultimo + '**, di **' + d.cliente + '** (di seguito anche “Ente”) ai sensi e per gli effetti dell\'art. 14, comma 1, lettera a) del D.Lgs. n. 39/2010;'],
            ['li', 'la verifica nel corso dell\'esercizio della regolare tenuta della contabilità sociale e della corretta rilevazione dei fatti di gestione nelle scritture contabili ai sensi e per gli effetti dell\'art. 14, comma 1, lettera b) del D.Lgs. n. 39/2010;'],
            ['li', 'la verifica della coerenza della relazione di missione con il bilancio d\'esercizio, come previsto dall\'art. 14, comma 2, lettera e) del D.Lgs. n. 39/2010 e dal citato articolo;'],
            ['li', 'la durata dell\'incarico è di tre esercizi ai sensi dell\'art. 17, comma 1, del D.Lgs. n. 39/2010.'],
            ['p', 'Formano, inoltre, oggetto della proposta:'],
            ['li', 'le attività volte alla sottoscrizione delle dichiarazioni fiscali in base all\'art. 1, comma 5, D.P.R. 22 luglio 1998, n. 322 come modificato dall\'art. 1, comma 94, L. n. 244/2007.'],

            ['pagina'],
            ['h', '1', 'Natura dell\'incarico'],
            ['capo', 'Revisione del bilancio d\'esercizio'],
            ['p', 'L\'incarico oggetto di questa proposta comporterà l\'espletamento delle funzioni e delle attività di revisione legale previste dall\'art. 14, comma 1, del D.Lgs. n. 39/2010.'],
            ['p', 'In particolare, verificheremo:'],
            ['li', 'nel corso dell\'esercizio, la regolare tenuta della contabilità sociale e la corretta rilevazione dei fatti di gestione nelle scritture contabili;'],
            ['li', 'che il bilancio d\'esercizio sia conforme alle norme che ne disciplinano la redazione e rappresenti in modo veritiero e corretto la situazione patrimoniale e finanziaria e il risultato economico dell\'esercizio.'],
            ['p', 'La revisione del bilancio d\'esercizio farà riferimento allo stato patrimoniale, al rendiconto gestionale ed alla relativa relazione di missione, che costituiscono il bilancio d\'esercizio redatti secondo le leggi che lo disciplinano interpretate ed integrate dai principi contabili predisposti dall\'Organismo Italiano di Contabilità.'],
            ['p', 'La revisione legale del bilancio d\'esercizio sarà svolta in conformità all\'art. 11 del D.Lgs. n. 39/2010 e verrà da noi effettuata secondo le norme tecnico-deontologiche della revisione contabile generalmente osservate e comporterà i sondaggi delle procedure e delle registrazioni contabili e le altre procedure di verifica necessari nella fattispecie per consentirci di esprimere un giudizio professionale sul bilancio d\'esercizio dell\'Ente ai sensi dell\'art. 14 del D.Lgs. n. 39/2010.'],
            ['p', 'I principi di revisione cui faremo riferimento nello svolgimento dell\'incarico sono i principi di revisione internazionali ISA Italia ai sensi dell\'art. 11, comma 3 del citato decreto.'],
            ['p', 'La pianificazione e l\'effettuazione della revisione è finalizzata ad ottenere una ragionevole sicurezza che il bilancio d\'esercizio ed il bilancio consolidato non sia viziato da errori significativi, tali da alterare la rappresentazione veritiera e corretta della situazione patrimoniale e finanziaria e del risultato d\'esercizio dell\'Ente. La revisione legale, al fine della valutazione complessiva dell\'attendibilità del bilancio d\'esercizio comporterà, tra l\'altro, l\'esame a campione della documentazione giustificativa dei dati e dell\'informativa di bilancio, nonché la valutazione sull\'adeguatezza e correttezza dei principi contabili applicati e sulla congruità delle stime effettuate dagli Amministratori nonché la valutazione della presentazione del bilancio d\'esercizio nel loro complesso.'],
            ['p', 'L\'analisi del sistema di controllo interno, come previsto dai principi di revisione di riferimento, è effettuata al solo scopo di valutare i rischi di controllo, di determinare la natura, l\'estensione e la periodicità delle verifiche campionarie ai fini della revisione contabile del bilancio. Le nostre conclusioni, quindi, non potranno rappresentare una valutazione del sistema di controllo interno dell\'Ente nella sua globalità.'],
            ['p', 'A causa della natura selettiva e degli altri limiti insiti sia nelle procedure di revisione sia in ogni sistema di controllo interno, rimane un inevitabile rischio che eventuali frodi, errori ed irregolarità, anche significative, possano non essere individuate. Peraltro, qualora tali frodi, errori, ed irregolarità venissero rilevate, esse saranno immediatamente comunicate all\'Organo di Controllo e trattate in conformità ai principi di revisione di riferimento.'],
            ['p', 'L\'espletamento dell\'incarico presuppone che il revisore legale, ai sensi dell\'art. 14 c. 6 del D.Lgs. n. 39/2010 abbia la disponibilità di documenti e notizie utili all\'attività di revisione legale, e di poter procedere ad accertamenti, controlli ed esame di atti e documentazione.'],
            ['p', 'Nel corso del nostro lavoro di revisione, in base alla complessità o atipicità dei problemi riscontrati, potrà rendersi necessario impiegare consulenti esterni in materie specialistiche quali, ad esempio, quelle informatiche, legali o tributarie, naturalmente con impegno di riservatezza da parte loro.'],
            ['sub', 'Verifica della regolare tenuta della contabilità e della corretta rilevazione dei fatti di gestione nelle scritture contabili'],
            ['p', 'In conformità a quanto previsto dall\'art. 14, c. 1, lett. b), del D.Lgs. n. 39/2010 effettueremo nel corso degli esercizi di riferimento della presente proposta la verifica periodica della regolare tenuta della contabilità e della corretta rilevazione dei fatti di gestione nelle scritture contabili.'],
            ['p', 'Tali verifiche periodiche saranno effettuate facendo riferimento al principio di revisione SA Italia 250 B.'],
            ['p', 'Va ricordato che alle verifiche periodiche in questione si applicano gli stessi limiti insiti in ogni procedimento revisionale tra cui, si ricordano, i limiti insiti nell\'applicazione del metodo del campione e quelli connessi a qualsiasi sistema contabile-amministrativo ed al relativo sistema dei controlli interni. Pertanto, errori ed irregolarità, anche di entità significativa, possono non essere rilevati.'],
            ['sub', 'Sottoscrizione delle dichiarazioni fiscali'],
            ['p', 'La legge n. 244 del 24 dicembre 2007 (legge finanziaria 2008) ha modificato l\'art. 1, comma 5, del D.P.R. 322 del 22 luglio 1998 stabilendo che le dichiarazioni relative alle imposte sul reddito o come sostituti di imposta degli Enti soggetti a revisione contabile ai sensi del codice civile o di leggi speciali siano sottoscritte, oltre che dal dichiarante, anche dai soggetti che sottoscrivono la relazione di revisione, e non più, come precedentemente previsto, dal soggetto incaricato del controllo contabile, al momento dell\'invio delle dichiarazioni.'],
            ['p', 'Inoltre la stessa disposizione legislativa ha sostituito l\'art. 9, comma 5, del D.Lgs. 471/1997 – rubricato: “Riforma delle sanzioni tributarie non penali in materia di imposte dirette, di imposte indirette, di imposta sul valore aggiunto e di riscossione dei tributi”, eliminando la previsione di punibilità in caso di mancata denuncia da parte del soggetto preposto alla sottoscrizione delle scritture contabili sottostanti le dichiarazioni fiscali (imposte dirette e indirette).'],
            ['p', 'Alla luce delle attuali disposizioni normative, la sottoscrizione fiscale ha infatti esclusivamente lo scopo di identificare il soggetto che ha svolto la revisione contabile e che ha espresso un giudizio sul bilancio.'],
            ['p', 'Nel prosieguo della presente proposta sono dettagliate le procedure di verifica che comunque verranno svolte ai fini della sottoscrizione delle dichiarazioni fiscali relative agli esercizi del presente incarico.'],
            ['p', 'Precisiamo, tuttavia, che la sottoscrizione non rappresenta l\'espressione di un giudizio di merito circa la correttezza e completezza della dichiarazione dei redditi, il rispetto della vigente normativa tributaria né un\'attestazione che non ricorra la mancanza delle scritture contabili.'],
            ['p', 'In particolare, ferma restando la nostra responsabilità nei confronti dell\'autorità fiscale derivante dall\'art. 9 comma 5 del D.Lgs. 471/97, in caso di accertamenti non assumiamo, in nessun caso, alcuna responsabilità nei confronti dell\'Ente, dei soci e degli Amministratori.'],
            ['p', 'Al termine della nostra attività richiederemo il rilascio da parte Vostra di specifica lettera di attestazione.'],

            ['h', '2', 'Modalità di svolgimento dell\'incarico'],
            ['sub', 'Metodologia della revisione legale'],
            ['p', 'Gli aspetti peculiari del procedimento di revisione legale, conformemente a quanto previsto dai principi di revisione, sono la conoscenza dell\'attività dell\'impresa, il concetto di significatività nella revisione, la valutazione dei rischi e del sistema di controllo interno e l\'acquisizione degli elementi probativi dell\'attività di revisione.'],
            ['sub', 'Procedure di revisione del bilancio'],
            ['p', 'Il nostro lavoro sarà articolato in due fasi, preliminare e finale, rispettivamente prima e dopo la chiusura dell\'esercizio.'],
            ['p', 'L\'intervento preliminare ha lo scopo di conoscere l\'Ente con riferimento al grado di organizzazione, alle procedure, al sistema di controllo interno in essere ed ai principi contabili adottati nella redazione del bilancio, al fine di procedere ad un\'adeguata pianificazione della revisione contabile successiva.'],
            ['p', 'Gli interventi svolti nel corso dell\'esercizio in esame saranno pianificati in modo coordinato con quelli previsti per la verifica della regolare tenuta della contabilità, descritti di seguito.'],
            ['p', 'La fase preliminare prevede le seguenti attività:'],
            ['li', 'raccolta di tutte le informazioni inerenti la conoscenza dell\'attività aziendale con particolare riguardo al settore di attività, all\'andamento finanziario ed ai risultati economici conseguiti e previsti;'],
            ['li', 'esame del grado di affidabilità del controllo interno relativo al sistema contabile-amministrativo dell\'Ente e determinazione delle loro implicazioni sull\'attendibilità dei dati e delle scritture contabili;'],
            ['li', 'la valutazione del rischio intrinseco e del rischio di controllo;'],
            ['li', 'la definizione, in via preliminare, del livello di significatività ai fini della revisione legale;'],
            ['li', 'lo sviluppo del piano di revisione sulla base delle considerazioni riguardanti la specifica valutazione del rischio intrinseco, del rischio di controllo e dei risultati attesi dalla esecuzione di procedure di conformità e di validità (attività di pianificazione);'],
            ['li', 'controlli procedurali a sondaggio volti alla verifica del corretto svolgimento delle operazioni aziendali;'],
            ['li', 'determinazione, sulla base delle conoscenze acquisite circa il sistema di controllo interno e dei risultati degli accertamenti eseguiti, dell\'ampiezza e natura delle verifiche da effettuarsi sui saldi di bilancio di fine esercizio;'],
            ['li', 'definizione di appropriati metodi di selezione;'],
            ['li', 'predisposizione ed invio delle lettere di richiesta di informazioni e conferme saldo a terzi.'],
            ['p', 'La fase finale prevede il nostro intervento successivamente alla chiusura dell\'esercizio e, comunque, alle date e per i periodi di lavoro da concordare con l\'Ente al fine di rispettare i termini previsti dalla normativa applicabile. Le attività svolte in questa fase riguardano, in particolare, i seguenti aspetti:'],
            ['li', 'valutazione ed eventuale adattamento, sulla base del lavoro svolto nella fase preliminare, del programma di revisione con particolare attenzione alla metodologia, all\'ampiezza ed alla natura delle procedure di conformità e validità, nel caso di percentuali di eccezioni superiori alle attese;'],
            ['li', 'verifica della correttezza delle valutazioni e dell\'informativa sugli investimenti in immobilizzazioni finanziarie, anche attraverso l\'esame delle risultanze dei lavori di revisione svolti sui bilanci dei relativi Enti;'],
            ['li', 'acquisizione di sufficienti ed appropriati elementi probativi a supporto della ragionevolezza delle stime contabili presenti in bilancio;'],
            ['li', 'esame di eventuali operazioni con “parti correlate”, mediante analisi critica delle informazioni fornite dalla Direzione e di altra documentazione a supporto della esistenza, valutazione, corretta contabilizzazione ed esposizione in bilancio di dette operazioni;'],
            ['li', 'esame degli eventi successivi.'],
            ['sub', 'Verifica della coerenza delle informazioni contenute nella relazione di missione con il bilancio'],
            ['p', 'In conformità alle previsioni contenute nel secondo comma, lettera e) dell\'art. 14 del D.Lgs. n. 39/2010, effettueremo le procedure indicate nel principio di revisione SA Italia n. 720 B.'],
            ['p', 'È necessario sottolineare, anche ai fini di una corretta comprensione della portata dell\'attività di revisione legale, che la relazione di missione è parte integrante del bilancio d\'esercizio dell\'Ente, insieme allo stato patrimoniale e al rendiconto gestionale (art. 13, comma 1, del D.Lgs. n. 117/2017). Il giudizio di coerenza con il bilancio ha ad oggetto la parte della relazione di missione che illustra l\'andamento economico e finanziario dell\'Ente e le modalità di perseguimento delle finalità statutarie; la responsabilità sul contenuto della relazione di missione nonché sulla conformità della stessa al dettato normativo rimane in capo agli Amministratori.'],
            ['p', 'Con riguardo alle verifiche svolte dalla Società di revisione al fine del rilascio del giudizio in oggetto, esse comporteranno:'],
            ['li', 'con riferimento alle informazioni finanziarie contenute nella relazione di missione, la lettura della relazione di missione e la verifica delle stesse con il bilancio d\'esercizio;'],
            ['li', 'con riferimento alle altre informazioni contenute nella relazione di missione, la lettura d\'insieme delle stesse sulla base delle informazioni acquisite nel corso del lavoro di revisione, svolto secondo i principi di revisione soprarichiamati.'],
            ['sub', 'Verifica della regolare tenuta della contabilità e della corretta rilevazione dei fatti di gestione nelle scritture contabili'],
            ['p', 'In conformità a quanto previsto dall\'art. 14, c. 1, lett. b), del D.Lgs. n. 39/2010 effettueremo nel corso degli esercizi di riferimento della presente proposta le verifiche periodiche della regolare tenuta della contabilità e della corretta rilevazione dei fatti di gestione nelle scritture contabili, che saranno pianificate in funzione della dimensione e della complessità del Vostro Ente.'],
            ['p', 'Tale verifica verrà svolta nel corso dell\'esercizio, secondo un calendario da concordare e comprenderà lo svolgimento delle procedure di revisione previste dal principio di revisione SA Italia n. 250 B.'],
            ['p', 'In particolare, durante ogni verifica periodica, effettueremo i seguenti accertamenti:'],
            ['li', 'acquisizione di informazioni sulle procedure in essere presso l\'Ente per la tenuta dei libri obbligatori, richiesti dalla normativa civilistica, fiscale, previdenziale e di eventuali altre leggi, rilevanti ai fini della regolare tenuta della contabilità, volte ad assicurare la tempestiva e regolare vidimazione e bollatura dei libri obbligatori, e ad assicurare l\'osservanza degli adempimenti fiscali e previdenziali;'],
            ['li', 'verifica su base campionaria della regolare tenuta e del tempestivo aggiornamento dei libri obbligatori;'],
            ['li', 'verifica su base campionaria dell\'esistenza dei suddetti libri obbligatori;'],
            ['li', 'verifica su base campionaria dell\'esecuzione degli adempimenti fiscali e previdenziali, attraverso l\'esame della documentazione pertinente e delle relative registrazioni;'],
            ['li', 'verifica della sistemazione da parte della direzione delle carenze nelle procedure adottate per la regolare tenuta della contabilità e delle non conformità nell\'esecuzione degli adempimenti richiesti dalla normativa di riferimento, eventualmente riscontrate in occasione delle precedenti verifiche;'],
            ['li', 'verifica della sistemazione da parte della direzione di errori nelle scritture contabili laddove riscontrati in esito allo svolgimento delle verifiche precedenti;'],
            ['li', 'svolgimento di analisi comparativa sulle situazioni contabili periodiche predisposte dall\'Ente;'],
            ['li', 'esame di registrazioni o documenti, sia interni che esterni, in formato cartaceo, elettronico o in altro formato.'],
            ['p', 'Saranno inoltre possibili indagini presso la direzione o altro personale dell\'Ente.'],
            ['p', 'I tempi di svolgimento di alcune verifiche periodiche potranno coincidere parzialmente con le fasi del procedimento di revisione legale del bilancio d\'esercizio. Di conseguenza, alcune informazioni e alcuni dati potranno avere comune utilità per le finalità sia delle verifiche periodiche che del procedimento revisionale dei summenzionati bilanci.'],
            ['sub', 'Sottoscrizione delle dichiarazioni fiscali e del modello 770 semplificato o ordinario'],
            ['p', 'La responsabilità della redazione delle dichiarazioni fiscali e del modello 770 compete agli Amministratori dell\'Ente. Il nostro intervento comporterà lo svolgimento delle procedure di verifica di seguito indicate.'],
            ['p', 'Dichiarazione dei redditi (unico, IRAP, consolidato nazionale e mondiale):'],
            ['li', 'riscontro con le scritture contabili dei dati esposti nella dichiarazione;'],
            ['li', 'analisi del prospetto di raccordo tra valori civilistici e fiscali unicamente sotto il profilo della continuità dei valori con i corrispondenti valori dell\'esercizio precedente;'],
            ['li', 'ottenimento di specifica lettera di attestazione.'],
            ['p', 'Modello 770 semplificato ed ordinario:'],
            ['li', 'riscontro, per alcuni soggetti scelti con il metodo del campione, per i quali sono state applicate le ritenute, dei dati risultanti dal modello 770 semplificato con quanto risulta dalla contabilità;'],
            ['li', 'riscontro con le scritture contabili dei dati esposti nel modello 770 ordinario;'],
            ['li', 'ottenimento di specifica lettera di attestazione.'],
            ['p', 'In relazione alla natura dell\'incarico non verrà da noi emessa alcuna relazione e l\'incarico sarà concluso con la sottoscrizione delle suddette dichiarazioni fiscali.'],
            ['p', 'Si precisa che nella presente proposta non sono incluse altre eventuali attività di sottoscrizione o attestazione richieste ai fini fiscali.'],

            ['h', '3', 'Responsabilità e attestazioni degli Amministratori e della società di revisione'],
            ['p', 'La responsabilità della redazione del bilancio d\'esercizio e della relazione di missione, della correttezza delle informazioni in essi contenute, nonché della regolare tenuta delle scritture contabili, dell\'adeguatezza dell\'assetto organizzativo, amministrativo e contabile e dell\'integrità del patrimonio sociale compete agli Amministratori. È altresì responsabilità degli Amministratori l\'implementazione ed il funzionamento di un adeguato sistema di controllo interno finalizzato, tra l\'altro, a prevenire ed individuare frodi ed errori.'],
            ['p', 'La responsabilità del revisore è, invece, quella di esprimere un giudizio professionale sui bilanci nel loro complesso sulla base di una revisione contabile condotta in conformità ai principi di revisione di cui ai precedenti paragrafi “Revisione del bilancio d\'esercizio”.'],
            ['p', 'Per quanto riguarda le evidenze documentali predisposte da Voi o dai Vostri consulenti a supporto delle relazioni predisposte dagli organi amministrativi delegati è necessario che le stesse, ed i loro aggiornamenti, ci siano rese disponibili in tempo utile per lo svolgimento del nostro lavoro. Resta, inoltre, inteso che non esprimeremo alcun giudizio sulle relazioni predisposte dagli organi amministrativi delegati.'],
            ['p', 'È inoltre responsabilità degli Amministratori informare il revisore circa il verificarsi di eventi che possono influire sul bilancio durante il periodo che intercorre fra la data della relazione di revisione e la data di approvazione del bilancio stesso. L\'espletamento del nostro incarico presuppone la disponibilità della documentazione oggetto sia del nostro esame sia delle verifiche periodiche. In particolare, per consentirci di svolgere le nostre verifiche in tempi utili per l\'emissione delle nostre relazioni, Vi impegnate a trasmetterci il progetto del bilancio d\'esercizio, le relative relazioni di missione almeno **quaranta giorni** prima della data fissata per l\'approvazione degli stessi da parte dell\'Assemblea dei Soci o dell\'organo statutariamente designato.'],
            ['p', 'Facciamo presente che la mancata o ritardata consegna della documentazione sopra indicata così come l\'indisponibilità delle persone dipendenti e/o collaboratori esterni di riferimento nel periodo successivo alla consegna dei documenti sopra indicati e fino al termine per il deposito e/o la pubblicazione delle nostre relazioni, potranno rappresentare una limitazione allo svolgimento delle procedure di revisione con effetti conseguenti nella formulazione delle relazioni di revisione ovvero sui tempi di emissione delle stesse.'],
            ['p', 'In conformità con quanto previsto dal principio di revisione ISA Italia n. 580 provvederete a fornirci la conferma scritta, anche ai sensi e per gli effetti degli artt. 1227 e 2049 del Codice Civile, della completezza, autenticità e attendibilità della documentazione messaci a disposizione nel corso del nostro lavoro, nonché della correttezza ed esattezza delle informazioni ivi contenute e di quelle comunicateci verbalmente (di seguito le “Lettere di Attestazione”).'],
            ['p', 'Il rilascio delle Lettere di Attestazione costituirà presupposto per una corretta possibilità di svolgimento della nostra attività di revisione e per la conseguente emissione delle nostre relazioni.'],
            ['p', 'Le Lettere di Attestazione dovranno essere sottoscritte dai legali rappresentanti dell\'Ente (Presidente o Amministratore Delegato, se persona diversa), anche per conto del Consiglio di Amministrazione nonché da coloro che sono responsabili dell\'amministrazione e della predisposizione dei bilanci e delle relative relazioni di missione, ivi incluse le informazioni sul governo associativo e gli assetti proprietari, compreso il Dirigente preposto alla redazione dei documenti contabili dell\'Ente, sulla base delle conoscenze più approfondite.'],
            ['p', 'Considerata l\'importanza che le informazioni e le attestazioni forniteci dagli Amministratori e dalla Direzione dell\'Ente e del Gruppo hanno per il corretto svolgimento della revisione legale, resta inteso che il Vostro Ente dovrà tenere indenni la nostra società ed il personale che ha partecipato all\'incarico da eventuali danni che dovessero subire in conseguenza dei servizi professionali oggetto della presente proposta a seguito di false e/o omesse informazioni e attestazioni da Voi fornite.'],
            ['p', 'Il mancato rilascio da parte Vostra delle lettere di attestazione sopraindicate costituisce una limitazione al procedimento di revisione e sarà trattato in conformità ai principi di revisione di riferimento.'],

            ['h', '4', 'Personale impiegato, tempi, corrispettivi e altre spese accessorie della revisione'],
            ['sub', 'Personale impiegato'],
            ['p', 'L\'incarico verrà svolto dal personale del nostro ufficio di Verona, coordinato e diretto da un nostro dirigente e sotto la responsabilità del **' + resp + '**, socio della nostra società.'],
            ['p', 'Nel corso dello svolgimento delle nostre attività di verifica, potremo, qualora ritenuto necessario, avvalerci della collaborazione di professionisti esperti in specifiche discipline che opereranno con obbligo di riservatezza.'],
            ['p', 'La scelta degli esperti viene effettuata dalla nostra società in considerazione della competenza tecnica necessaria per l\'intervento richiesto e in maniera da garantire l\'indipendenza del giudizio dello stesso esperto.'],
            ['p', 'Sarà nostra cura informarVi, tempestivamente, degli obiettivi e delle modalità di svolgimento dell\'eventuale attività dell\'esperto in maniera da permettere all\'esperto l\'accesso alle registrazioni e, più in generale, alle informazioni necessarie.'],
            ['sub', 'Tempi e corrispettivi'],
            ['p', 'La determinazione dei tempi e dei corrispettivi relativi all\'incarico oggetto della presente proposta è stata effettuata in conformità ai criteri generali fissati in base all\'art. 10, c. 10 del D.Lgs. n. 39/2010.'],
            ['p', 'In particolare, per quanto riguarda le risorse professionali e le ore da impiegare nell\'incarico abbiamo considerato:'],
            ['li', 'la dimensione, composizione e rischiosità delle più significative grandezze patrimoniali, economiche e finanziarie del bilancio del Vostro Ente, basandoci, anche, sugli elementi informativi acquisiti dal precedente revisore;'],
            ['li', 'la preparazione tecnica e l\'esperienza che il lavoro di revisione richiede;'],
            ['li', 'la necessità di assicurare, oltre all\'esecuzione materiale delle verifiche, un\'adeguata attività di supervisione e di indirizzo, nel rispetto dei principi e dei criteri stabiliti dagli artt. 20 e 22 del D.Lgs. n. 39/2010.'],
            ['p', 'Ai tempi di lavoro stimati per categoria sono state applicate le rispettive tariffe orarie, che peraltro variano nell\'ambito di ogni categoria in rapporto ai livelli di esperienza.'],
            ['p', 'Il riepilogo delle stime dei tempi di lavoro e dei relativi corrispettivi per l\'attività di revisione legale del bilancio d\'esercizio e per le verifiche della regolare tenuta della contabilità e della corretta rilevazione dei fatti di gestione nelle scritture contabili, risulta essere il seguente:'],
            ['tabella'],
            ['p', 'Le ore e i corrispettivi sopra indicati si riferiscono ad ognuno degli esercizi di riferimento della presente proposta.' + primoAnno],
            ['p', 'I tempi di lavoro sono stati stimati presupponendo che potremo contare sulla collaborazione del personale dell\'Ente per la messa a disposizione di dati e documenti e delle elaborazioni che si renderanno necessarie per l\'effettuazione della revisione dei bilanci e delle verifiche periodiche.'],
            ['sub', 'Altre spese e modalità di fatturazione'],
            ['p', spese],
            ['p', 'Secondo la nostra prassi, la fatturazione dei corrispettivi relativi alla revisione legale del bilancio d\'esercizio, del bilancio consolidato e della regolare tenuta della contabilità avverrà con una **' + fatt + '**.'],
            ['p', 'Il pagamento dovrà essere effettuato a **30 giorni data fattura**.'],
            ['p', 'Ad eccezione di situazioni qualificabili quale giusta causa, qualunque contestazione fosse sollevata dall\'Ente o dovesse comunque sorgere tra le parti, l\'Ente non potrà sospendere o ritardare l\'obbligo di pagare nei termini fissati nella presente proposta le somme dovute, né gli altri obblighi assunti con l\'accettazione della presente proposta, con espressa rinuncia a sollevare eccezioni di qualsiasi genere.'],
            ['p', 'In caso di ritardato pagamento rispetto ai termini indicati nella presente proposta, ' + S + ', senza necessità di intimazione o formale messa in mora da parte di quest\'ultima, si riserva la possibilità di addebitare gli interessi sugli importi scaduti calcolati nella misura prevista dal Decreto Legislativo n. 231 del 09/10/2002 decorrenti dalla data di scadenza del pagamento sino al saldo.'],
            ['p', 'Ogni pagamento previsto nella presente proposta, salvo diverso accordo scritto, dovrà essere adempiuto in favore della ' + S + ' presso la sede legale e amministrativa e contabile della stessa, sita in ' + CITTA + ', ' + SEDE + ', a mezzo bonifico bancario sul conto corrente di cui alle coordinate bancarie che saranno indicate di volta in volta in fattura.'],
            ['sub', 'Criteri di adeguamento dei corrispettivi'],
            ['p', 'Il numero di ore e quindi di corrispettivi precedentemente indicati sono riferiti alla situazione attuale e, pertanto, sono suscettibili di eventuali variazioni.'],
            ['p', 'In particolare, se si dovessero presentare circostanze tali da comportare un aggravio dei tempi rispetto a quanto stimato nella presente lettera di incarico quali, a titolo esemplificativo, il cambiamento della struttura e dimensione dell\'Ente, modifiche nei presidi istituiti nell\'ambito del sistema di controllo interno, cambiamenti di principi di revisione nonché, in base all\'art. 14, comma 6 del D.Lgs. n. 39/2010 le eventuali attività addizionali effettuate in relazione agli enti esaminati da altri revisori - esse saranno discusse con la Direzione dell\'Ente per formulare un\'integrazione scritta alla stessa.'],
            ['p', 'Sarà Vostra cura trasmettere tale integrazione all\'organo di governance competente.'],
            ['p', 'Le sopramenzionate circostanze saranno tempestivamente e vicendevolmente rese note tra le parti al fine di definire la variazione dei corrispettivi.'],
            ['p', 'Resta inteso che eventuali altre attività che fossimo chiamati a svolgere, alla luce delle sopravvenute modifiche del quadro normativo di riferimento e delle regole contabili applicabili, o in relazione ad operazioni straordinarie cui dovesse partecipare il Vostro Ente (quali ad esempio: aumenti di capitale, fusioni e scissioni, recesso dei soci, distribuzioni di acconti sui dividendi, ecc.) o ad ulteriori adempimenti previsti da normative specifiche, nonché gli ulteriori pareri, relazioni ed attestazioni che potrebbero essere richieste alla nostra società in quanto incaricata della revisione legale, non sono comprese nella presente lettera di incarico e saranno oggetto di volta in volta di proposte autonome ad integrazione del presente incarico.'],
            ['p', 'Inoltre, i corrispettivi precedentemente esposti dovranno essere adeguati per tenere conto delle variazioni delle tariffe nel tempo; l\'adeguamento annuale sarà pari alla percentuale di variazione dell\'indice ISTAT relativo al costo della vita (base mese di Gennaio) e decorrerà dalla revisione del bilancio dell\'esercizio successivo all\'anno di riferimento.'],

            ['h', '5', 'Comunicazioni con l\'Organo di Controllo e i responsabili dell\'attività di governance'],
            ['p', 'In accordo con i principi di revisione ISA Italia n. 260 e n. 265, nonché tenuto conto di quanto disposto dall\'art. 19 del D.Lgs. n. 39/2010, definiremo con l\'Organo di Controllo le modalità per l\'attuazione dello scambio di dati ed informazioni rilevanti per l\'espletamento dei rispettivi compiti.'],
            ['p', 'In tale ambito chiederemo all\'Organo di Controllo i risultati dell\'attività di vigilanza da esso svolta ai sensi della disciplina applicabile.'],
            ['p', 'Secondo le indicazioni del principio di revisione ISA Italia n. 265, in particolare, presenteremo, tempestivamente, ma non prima dell\'emissione della relazione di revisione sul bilancio, all\'Organo di Controllo una relazione sulle questioni fondamentali emerse in sede di revisione, ed in particolare sulle carenze significative rilevate nel sistema di controllo interno in relazione al processo di informativa finanziaria ed inoltre, in accordo con quanto previsto dall\'art. 19, comma 1, comunicheremo all\'Organo di Controllo gli eventuali rischi per la nostra indipendenza, e le misure adottate per limitarli, incorsi durante lo svolgimento del nostro incarico. Tali comunicazioni verranno riportate e documentate anche nelle carte di lavoro.'],
            ['p', 'Le comunicazioni che effettueremo saranno predisposte nell\'esclusivo interesse dell\'Ente e per finalità informative interne: non potranno, quindi, essere in nessun caso diffuse o menzionate, anche solo parzialmente, a terzi salvi i casi previsti dalla legge, senza il nostro consenso scritto.'],
            ['p', 'Per mantenere un adeguato livello di comunicazione, è nostro intendimento incontrare periodicamente la Direzione dell\'Ente per:'],
            ['li', 'comunicare la portata e la tempistica pianificate della revisione;'],
            ['li', 'comunicare l\'approccio proposto al controllo interno;'],
            ['li', 'comunicare l\'applicazione del concetto di significatività nell\'ambito della revisione;'],
            ['li', 'le modalità proposte per fronteggiare i rischi significativi di errori;'],
            ['li', 'individuare le aspettative della Direzione, la pianificazione degli incontri e delle comunicazioni con il revisore;'],
            ['li', 'comunicare i risultati del nostro lavoro di revisione;'],
            ['li', 'gli aspetti significativi delle prassi contabili adottate;'],
            ['li', 'le difficoltà significative riscontrate nel corso della revisione;'],
            ['li', 'altri aspetti significativi attinenti il processo di predisposizione dell\'informazione finanziaria;'],
            ['li', 'il punto di vista dei responsabili della governance in merito alle figure con cui scambiare le informazioni, la ripartizione delle responsabilità, gli obiettivi e le strategie aziendali che possono causare errori significativi.'],

            ['h', '6', 'Documenti Finali'],
            ['p', 'Al termine dello svolgimento della revisione legale emetteremo, per ciascun esercizio, una relazione sul bilancio d\'esercizio dell\'Ente, ai sensi dell\'art. 14 del D.Lgs. n. 39/2010 ed in accordo con i principi di revisione ISA Italia applicabili.'],
            ['p', 'La versione definitiva ed ufficiale delle nostre relazioni sarà quella firmata in originale e non saremo responsabili per errori od inesattezze esistenti in qualsiasi riproduzione da Voi effettuata.'],
            ['p', 'La riproduzione o la pubblicazione a mezzo stampa o con altri mezzi di diffusione del progetto di bilancio d\'esercizio, unitamente alle nostre relazioni, dovrà essere da noi preventivamente autorizzata per iscritto.'],
            ['p', 'A tale proposito e, tenuto conto delle condizioni sopra esposte, rimarrete responsabili della riproduzione completa ed accurata in formato elettronico delle nostre relazioni qualora ciò sia necessario per rispettare adempimenti normativi (ad esempio per la pubblicazione del bilancio ai sensi dell\'art. 2435 del Codice Civile o per altre disposizioni normative e regolamentari applicabili al Vostro Ente).'],
            ['p', 'Le nostre relazioni (e/o le relative traduzioni) non potranno da Voi essere riprodotte od utilizzate disgiuntamente dal bilancio cui si riferiscono.'],
            ['p', 'Con riguardo alla pubblicazione del progetto del bilancio d\'esercizio e dei bilanci corredati dalle nostre relazioni di revisione sul proprio sito web sia alle altre modalità di diffusione in formato elettronico, fermo restando quanto sopra indicato, Vi precisiamo che è Vostra responsabilità verificare che tali modalità di diffusione avvengano in modo completo ed accurato e che il nostro incarico non si estende alla verifica delle informazioni finanziarie pubblicate.'],

            ['h', '7', 'Indipendenza'],
            ['p', 'Ai fini del rispetto delle prescrizioni di cui all\'art. 17 del D.Lgs. n. 39/2010 in tema di indipendenza, Vi invitiamo a trasmetterci tempestivamente l\'elenco dei componenti del Consiglio di Amministrazione, dell\'Organo di Controllo (membri effettivi e supplenti) e di coloro che svolgono funzioni di direzione aziendale o tali da consentire l\'esercizio di un\'influenza diretta sulla preparazione delle registrazioni contabili e del bilancio del Vostro Ente.'],
            ['p', 'Vi chiediamo, altresì, di informarci tempestivamente in merito ad ogni variazione che dovesse intervenire in relazione agli organi o alle persone di cui sopra.'],
            ['p', 'Resta convenuto che, al fine di rispettare quanto previsto dall\'art. 17 del D.Lgs. n. 39/2010 il Vostro Ente si impegna, anche in nome e per conto delle società e/o enti del Vostro gruppo, ad evitare di porre in essere comportamenti non conformi a quanto previsto dalle citate norme, informandoci tempestivamente di ogni circostanza di cui veniste a conoscenza potenzialmente in grado di compromettere la nostra indipendenza.'],
            ['p', 'Ovviamente da parte nostra confermiamo l\'impegno a monitorare eventuali minacce alla nostra indipendenza che possano sorgere nel corso dell\'incarico ed a porre in essere tempestivamente le misure di salvaguardia che si rendessero di volta in volta necessarie in conformità con le disposizioni regolamentari e i principi di revisione applicabili.'],
            ['p', 'Nel corso del nostro incarico provvederemo altresì ad effettuare le comunicazioni all\'Organo di Controllo in accordo con le disposizioni dell\'art. 17, comma 9 del D.Lgs. 39/2010.'],

            ['h', '8', 'Riservatezza dei dati'],
            ['p', 'Ai sensi e per gli effetti dell\'art. 13 del Regolamento (UE) 2016/679 (di seguito anche “GDPR”) e del D.Lgs. 196/2003, come modificato dal D.Lgs. 101/2018 (codice in materia di protezione dei dati personali, di seguito anche “Codice”), ' + S + ', con sede in ' + CITTA + ', ' + SEDE + ', in qualità di Titolare del trattamento dei dati, è tenuta a fornire alcune informazioni riguardanti l\'utilizzo dei dati ottenuti durante lo svolgimento dell\'incarico.'],
            ['p', 'I dati e le informazioni raccolte durante lo svolgimento dell\'incarico sono trattati per:'],
            ['li', 'finalità strettamente connesse alla gestione dell\'incarico oggetto della presente proposta;'],
            ['li', 'finalità connesse agli obblighi previsti da leggi, regolamenti e normativa comunitaria nonché da disposizioni impartite da autorità a ciò legittimate dalla legge;'],
            ['li', 'finalità connesse alla disciplina in tema di antiriciclaggio;'],
            ['li', 'finalità informative del servizio resoVi al fine di partecipare a gare ad evidenza pubblica ovvero quali referenze o credenziali in offerte presentate a soggetti terzi.'],
            ['p', 'In relazione alle indicate finalità il trattamento dei dati avverrà in modo da garantire la sicurezza e la riservatezza e potrà essere effettuato attraverso strumenti manuali, informatici e telematici atti a memorizzare, gestire e trasmettere i dati stessi nel rispetto delle misure di sicurezza previste dall\'art. 32 del GDPR. Tutti gli Amministratori e dipendenti di ' + S + ' sono tenuti al segreto previsto dall\'art. 2407 del codice civile.'],
            ['p', 'I dati in possesso di ' + S + ' vengono raccolti direttamente presso di Voi; il conferimento dei dati è obbligatorio; la mancata disponibilità di dati rilevanti ai fini del corretto e completo svolgimento dell\'attività di ' + S + ' in relazione all\'incarico conferitole può rendere più difficile, più costoso ed - in alcuni casi - impossibile l\'attività di ' + S],
            ['p', 'L\'accettazione della presente proposta comporta il Vostro consenso affinché da parte nostra si possa accedere ai - ed utilizzare i - dati che ci saranno necessari per lo svolgimento dell\'attività di revisione legale e di verifica della regolare tenuta della contabilità e della corretta rilevazione dei fatti di gestione nelle scritture contabili.'],
            ['p', 'Tutti i dati e le informazioni acquisite, in aggiunta alle comunicazioni previste nei confronti di soggetti e organi che hanno responsabilità di direzione, supervisione e controllo potranno essere comunicati esclusivamente a:'],
            ['li', 'autorità di Vigilanza, italiane o estere, nei casi e con le limitazioni previste dalla legge;'],
            ['li', 'autorità Amministrativa, giudiziaria e fiscale, nei casi e con le limitazioni previsti dalla Legge;'],
            ['li', 'altre Società di revisione, nei limiti previsti dalla normativa vigente e dai principi di revisione di riferimento e associazioni di categoria nell\'ambito dello svolgimento delle procedure di controllo della qualità.'],
            ['p', 'In questi casi provvederemo ad ottenere il Vostro preventivo consenso scritto, assicurandoci comunque che i destinatari della comunicazione assumano un obbligo di riservatezza e confidenzialità identico al nostro.'],
            ['p', 'Nei casi in cui, per lo svolgimento della nostra attività fosse necessario trattare informazioni e dati personali di terzi, spetta a Voi garantire che la comunicazione a ' + S + ' di tali informazioni o dati personali di terzi avviene nel pieno e totale rispetto di quanto previsto dal GDPR e dal Codice. Qualora tale comunicazione di informazioni e dati personali di terzi richieda il consenso degli interessati, sarà Vostra cura procurare tale consenso in modo da consentirci il corretto esercizio dell\'attività di revisione.'],
            ['p', 'Vi informiamo che gli artt. da 15 a 22 del GDPR conferiscono all\'interessato il potere di esercitare specifici diritti a propria tutela (accesso, rettifica, cancellazione, limitazione, portabilità e opposizione), e l\'art. 77 quello di proporre reclamo al Garante per la protezione dei dati personali.'],
            ['p', 'Vi informiamo infine che il soggetto designato per il trattamento dei dati, ai sensi dell\'art. 2-quaterdecies del Codice, sarà il socio che assumerà la responsabilità dell\'incarico.'],

            ['h', '9', 'Carte di lavoro'],
            ['p', 'Le carte di lavoro, sia su formato cartaceo che elettronico, da noi preparate ovvero acquisite dall\'Ente o da terzi, a supporto dell\'attività di revisione oggetto del presente incarico, sono di proprietà di ' + S + ' e tutte le informazioni in esse contenute saranno da noi considerate strettamente riservate e confidenziali e trattate in conformità a quanto indicato nell\'informativa sulla riservatezza dei dati di cui al precedente paragrafo.'],
            ['p', 'Qualsiasi richiesta di consultazione delle nostre carte di lavoro da parte Vostra o di soggetti terzi verrà trattata nei limiti e con le modalità previste dai principi di revisione di riferimento e dalle procedure di risk management. Al fine di preservare la riservatezza e la confidenzialità delle informazioni contenute nelle nostre carte di lavoro, sarà Vostra cura fare in modo che i locali che saranno assegnati al team di revisione per lo svolgimento delle fasi di lavoro presso il Vostro Ente siano dotati di ragionevoli misure di sicurezza.'],

            ['h', '10', 'Comunicazioni elettroniche'],
            ['p', 'In considerazione del fatto che durante lo svolgimento dell\'incarico oggetto della presente proposta saranno utilizzate comunicazioni elettroniche, si precisa che la trasmissione elettronica di informazioni non garantisce la riservatezza e l\'assenza di errori e che tali informazioni possono essere intercettate, modificate, perse, distrutte, tardive o incomplete, o essere in altro modo danneggiate risultando non sicure per la loro utilizzazione.'],
            ['p', 'L\'invio da parte nostra in formato elettronico di qualsiasi documento destinato ad avere validità legale potrà avvenire solo a titolo di anticipazione del documento firmato in originale dal socio responsabile dell\'incarico, che Vi sarà successivamente trasmesso e che rappresenterà il documento su cui fare affidamento.'],

            ['h', '11', 'Accesso alla rete informatica del cliente'],
            ['p', 'Durante lo svolgimento del nostro lavoro si può rendere necessaria la connessione alla rete informatica del Vostro Ente, al fine di accedere ai sistemi informativi della nostra società di revisione e archiviare elettronicamente le carte di lavoro.'],

            ['h', '12', 'Normativa Antiriciclaggio'],
            ['p', S + ' è destinataria degli obblighi previsti dal Decreto Legislativo 21 novembre 2007, n. 231 e s.m.i. (di seguito “Decreto Antiriciclaggio”) in attuazione della direttiva 2005/60/CE relativa alla prevenzione dell\'uso del sistema finanziario a scopo di riciclaggio dei proventi di attività criminose e di finanziamento del terrorismo.'],
            ['p', 'In particolare, fra tali obblighi figurano:'],
            ['let', 'a)', 'l\'identificazione di tutti i Clienti nonché delle persone politicamente esposte (PEP), la verifica dei dati acquisiti nello svolgimento della propria attività professionale e la registrazione e conservazione delle informazioni relative in un apposito Registro Elettronico Antiriciclaggio;'],
            ['let', 'b)', 'l\'identificazione e la verifica dell\'identità del “titolare effettivo” della prestazione;'],
            ['let', 'c)', 'la segnalazione all\'Unità di Informazione Finanziaria, ai sensi dell\'art. 41 del Decreto Antiriciclaggio, delle operazioni sospette;'],
            ['let', 'd)', 'la comunicazione al Ministero dell\'Economia e delle Finanze, ai sensi dell\'art. 51 del Decreto Antiriciclaggio, delle infrazioni in merito alle limitazioni all\'uso del contante e dei titoli al portatore.'],
            ['p', 'L\'obbligo di identificazione di cui al punto a) precedente non si applica invece nei confronti di determinate categorie di soggetti indicate dall\'art. 25 del Decreto Antiriciclaggio (a scopo esemplificativo: banche, intermediari finanziari, Poste italiane S.p.A., uffici della pubblica amministrazione, istituzioni o organismi che svolgono funzioni pubbliche conformemente al trattato sull\'Unione europea, ai trattati sulle Comunità europee o al diritto comunitario derivato), fermo restando l\'obbligo di verificare che il cliente appartenga ad una delle suddette categorie.'],
            ['p', 'Si evidenzia, con riferimento all\'obbligo di cui al punto c) precedente, la cui violazione comporta l\'applicazione di sanzioni, che lo stesso dovrà essere assolto, laddove ne ricorrano i presupposti, con la massima tempestività da parte di ' + S + ' e che esso è presidiato dal vincolo di riservatezza, anche nei confronti del Vostro Ente, con l\'unica eccezione delle autorità di vigilanza ed investigative competenti.'],
            ['p', 'Al fine di assolvere all\'obbligo di identificazione il Cliente deve fornire, sotto la propria responsabilità, tutte le informazioni necessarie e aggiornate per consentire l\'adeguata verifica sulla base dell\'obbligo previsto dall\'art. 21 del Decreto Antiriciclaggio; la violazione di tale obbligo espone il Cliente a responsabilità penali.'],
            ['p', 'Dal suo canto, la società di revisione è chiamata ad effettuare, prima dell\'inizio dell\'attività professionale, le seguenti attività:'],
            ['li', 'acquisizione dei dati identificativi del cliente (persona fisica o persona giuridica) e verifica dei relativi dati;'],
            ['li', 'verifica dei poteri del firmatario della proposta di servizi professionali, se diverso dal rappresentante legale;'],
            ['li', 'l\'acquisizione e contestuale verifica dei predetti dati ed informazioni sono svolte mediante documenti ufficiali consegnati dal Cliente oppure raccolti dalla società di revisione, di cui occorre conservare copia cartacea od elettronica. Può trattarsi, ad esempio, di una visura del Registro delle Imprese, una comunicazione/estratto dal sito istituzionale delle autorità di vigilanza o un atto pubblico, e, per quanto concerne trust o istituti analoghi, dell\'atto istitutivo, purché aggiornati, e da cui risultino tutti i dati ed informazioni necessarie per l\'adempimento degli obblighi antiriciclaggio;'],
            ['li', 'acquisizione dei dati identificativi del titolare effettivo e verifica dei relativi dati;'],
            ['li', 'verifica, ai sensi dell\'art. 28 del Decreto Antiriciclaggio, dell\'appartenenza del cliente o del titolare effettivo alla categoria delle persone politicamente esposte (PEP), così come individuate dall\'Allegato Tecnico del Decreto Antiriciclaggio.'],
            ['p', 'L\'inadempimento degli obblighi di identificazione così come l\'omesso, tardivo o incompleto obbligo di registrazione comporta per la società di revisione l\'applicazione di sanzioni penali. Resta inteso che, in virtù di quanto previsto dall\'art. 14 della Delibera Consob n. 18802 del 18 febbraio 2014, la società di revisione nel caso in cui non sia in grado di rispettare gli obblighi di adeguata verifica della clientela, non accetterà l\'incarico ovvero, se il rapporto contrattuale è in corso di esecuzione, porrà fine al rapporto medesimo, rassegnando le dimissioni, secondo le modalità previste dall\'art. 13 del Decreto Legislativo n. 39/2010, ove si tratti di revisione legale.'],
            ['p', 'Vi invitiamo a prendere visione dell\'allegata “Scheda antiriciclaggio” e delle relative istruzioni, necessarie ai fini dell\'assolvimento del nostro obbligo di adeguata verifica del Cliente. Tale scheda dovrà esserci restituita da Voi debitamente compilata (per le sezioni della medesima a Voi applicabili) e firmata.'],
            ['p', 'Nel caso in cui nei confronti del Vostro Ente sia applicabile l\'obbligo di identificazione del cliente, unitamente alla scheda antiriciclaggio dovrà essere consegnata altresì una fotocopia dei documenti d\'identità dei soggetti identificati e la documentazione necessaria alla verifica dei poteri di rappresentanza in capo agli stessi.'],

            ['h', '13', 'Normativa in materia di Salute e Sicurezza nei luoghi di lavoro'],
            ['p', 'In considerazione del fatto che i servizi professionali di natura intellettuale oggetto dell\'incarico di cui alla presente proposta saranno resi prevalentemente presso i Vostri locali, si richiamano le disposizioni di cui al Decreto Legislativo 9 aprile 2008, n. 81 (Testo unico in materia di salute e sicurezza nei luoghi di lavoro) al fine di invitarVi a fornire, in contestualità all\'accettazione della presente proposta e comunque non oltre la data concordata per l\'avvio delle attività, tutte le più dettagliate informazioni in merito agli eventuali specifici rischi esistenti negli ambienti di lavoro a cui il nostro personale avrà accesso, nonché a precisare quali siano le misure di prevenzione più appropriate da adottare per escludere tali rischi.'],

            ['h', '14', 'Interruzione dell\'incarico'],
            ['p', 'Le eventuali dimissioni dall\'incarico, la risoluzione consensuale del contratto e la revoca per giusta causa sono disciplinate dalle disposizioni previste dall\'art. 13 del D.Lgs. n. 39/2010 nonché dal relativo Regolamento di attuazione approvato con Decreto del Ministero dell\'Economia e delle Finanze del 28 dicembre 2012, n. 261, pubblicato sulla Gazzetta Ufficiale n. 43 del 20 febbraio 2013. Si rimanda alla determina della Ragioneria Generale dello Stato del 2 aprile 2013, il cui art. 2 stabilisce le modalità ed i termini di comunicazione al MEF da parte della società di revisione e da parte dell\'ente e/o società sottoposta a revisione.'],

            ['h', '15', 'Modello Organizzativo ex D.Lgs. 231/2001'],
            ['p', modello231],

            ['h', '16', 'Legislazione applicabile e Foro Competente'],
            ['p', 'La presente Lettera, inclusi i rispettivi diritti e doveri delle parti e tutte le controversie che possono sorgere dalla, o in relazione alla, presente Lettera di Incarico o al suo oggetto, dovranno essere regolate e interpretate ai sensi della legge italiana, senza applicazione delle norme sui conflitti di leggi.'],
            ['p', 'Il Foro di Verona avrà esclusiva giurisdizione e competenza su ogni controversia relativa a questa Lettera di Incarico, al suo oggetto o alla sua interpretazione.'],

            ['h', '17', 'Eventuali modifiche della proposta'],
            ['p', 'Ogni modifica delle condizioni e dei termini della presente proposta richiede la forma scritta a pena di nullità.'],

            ['h', '18', 'Allegati'],
            ['p', 'Gli Allegati formano parte integrante della presente proposta.'],
            ['centro', '- o o O o o -']
        ];
    }

    // le righe della pagina di chiusura, prima delle firme
    function testoChiusura() {
        return [
            'Desideriamo esprimere i nostri ringraziamenti per l\'opportunità offertaci e ribadire il nostro vivo interesse professionale per l\'assegnazione dell\'incarico, che svolgeremo con la massima cura.',
            'La presente proposta è trasmessa all\'Organo di Controllo per la formulazione della proposta motivata all\'Assemblea dei Soci, e al Consiglio di Amministrazione.',
            'Vorrete quindi comunicarci per iscritto la Vostra determinazione in ordine al conferimento dell\'incarico di revisione, sulla base della deliberazione al riguardo da parte dell\'Assemblea dei soci del Vostro Ente in conformità a quanto previsto dall\'art. 13 del D.Lgs. n. 39/2010, restituendoci la presente proposta firmata per accettazione.',
            'Con i migliori saluti'
        ];
    }
    const ACCETTAZIONE_SPECIFICA = 'Per accettazione specifica, in quanto ciò possa occorrere, dei paragrafi dal n. 8 al n. 18 inclusi, per quanto espressamente indicato dagli artt. 1341 e 1342 del codice civile:';

    /* ---------- I DATI ---------- */
    function normalizza(dati) {
        const d = dati || {};
        const terna = v => [0, 1, 2].map(i => Number((v || [])[i]) || 0);
        const primo = Number(d.primo) || new Date().getFullYear();
        const pa = d.primoAnno && Number(d.primoAnno.compenso) > 0
            ? { ore: Number(d.primoAnno.ore) || 0, compenso: Number(d.primoAnno.compenso) } : null;
        return {
            cliente: dato(d.cliente, '____________________'),
            localita: dato(d.localita),
            codiceFiscale: dato(d.codiceFiscale),
            pec: dato(d.pec),
            luogo: dato(d.luogo, CITTA),
            data: dato(d.data),
            primo: primo,
            ultimo: Number(d.ultimo) || primo + 2,
            responsabile: dato(d.responsabile),
            ore: terna(d.ore), oreTotale: Number(d.oreTotale) || 0,
            compensi: terna(d.compensi), compensoTotale: Number(d.compensoTotale) || 0,
            primoAnno: pa,
            spesePerc: Number(d.spesePerc) > 0 ? Number(d.spesePerc) : 0,
            fatturazione: dato(d.fatturazione, 'trimestrale'),
            fattData: dato(d.fattData),
            // true = il cliente ha un Modello 231, false = non lo ha, null = non indicato
            modello231: d.modello231 === true ? true : (d.modello231 === false ? false : null),
            allegati: dato(d.allegati, '3')
        };
    }

    /* ---------- IL MODELLO DA CUI PRENDERE GLI ALLEGATI ----------
       Del modello triennale restano solo le pagine DOPO quella della firma:
       scheda di identificazione, informativa e consensi, dati per la
       fatturazione, con i loro campi ancora compilabili. Le pagine della
       lettera (e i campi che ci stanno sopra) si tolgono. Torna quante
       pagine di allegati sono rimaste. */
    function indiceFirma(pdf, modulo) {
        const pagine = pdf.getPages();
        // "Testo13" e' il numero degli allegati, "Testo12" il nome di chi firma: stanno
        // entrambi sulla pagina della firma. Se il modello li ha, comandano loro.
        for (const nome of ['Testo13', 'Testo12']) {
            try {
                const campo = modulo.getTextField(nome);
                const ref = modulo.findWidgetPage(campo.acroField.getWidgets()[0]).ref;
                const i = pagine.findIndex(p => p.ref === ref);
                if (i >= 0) return i;
            } catch (e) { /* campo assente: si prova il successivo */ }
        }
        return PAGINA_FIRMA_MODELLO;
    }

    // i riferimenti ai flussi di contenuto di una pagina (uno solo, o un elenco)
    function contenuti(PDFLib, pdf, p) {
        const out = [];
        try {
            let c = p.node.get(PDFLib.PDFName.of('Contents'));
            if (c instanceof PDFLib.PDFRef) {
                out.push(c);
                c = pdf.context.lookup(c);
            }
            if (c instanceof PDFLib.PDFArray) {
                for (let i = 0; i < c.size(); i++) { const r = c.get(i); if (r instanceof PDFLib.PDFRef) out.push(r); }
            }
        } catch (e) { /* si lascia com'e' */ }
        return out;
    }

    function togliLettera(PDFLib, pdf) {
        const modulo = pdf.getForm();
        const pagine = pdf.getPages();
        const ultima = Math.min(indiceFirma(pdf, modulo), pagine.length - 1);
        const via = new Set(pagine.slice(0, ultima + 1).map(p => p.ref));
        // i campi che vivono solo sulle pagine tolte se ne vanno con loro
        modulo.getFields().forEach(campo => {
            let widgets = [];
            try { widgets = campo.acroField.getWidgets(); } catch (e) { return; }
            if (!widgets.length) return;
            const tutteVia = widgets.every(w => {
                try { return via.has(modulo.findWidgetPage(w).ref); } catch (e) { return false; }
            });
            if (!tutteVia) return;
            try { modulo.removeField(campo); }
            catch (e) { try { modulo.acroForm.removeField(campo.acroField); } catch (e2) { /* resta un campo senza pagina: innocuo */ } }
        });
        // il contenuto delle pagine tolte non deve restare nel file: lo si cancella,
        // salvo (caso raro) che una pagina che resta lo usi anche lei
        const usati = new Set();
        pagine.slice(ultima + 1).forEach(p => contenuti(PDFLib, pdf, p).forEach(r => usati.add(r.tag)));
        const daCancellare = [];
        pagine.slice(0, ultima + 1).forEach(p => contenuti(PDFLib, pdf, p).forEach(r => { if (!usati.has(r.tag)) daCancellare.push(r); }));
        for (let i = ultima; i >= 0; i--) pdf.removePage(i);
        daCancellare.forEach(r => { try { pdf.context.delete(r); } catch (e) { /* innocuo */ } });
        via.forEach(r => { try { pdf.context.delete(r); } catch (e) { /* innocuo */ } });
        // segnalibri, pagina di apertura, numerazione e struttura descrivevano la lettera
        // di prima: puntano a pagine che non ci sono piu', quindi si tolgono
        ['Outlines', 'OpenAction', 'PageLabels', 'StructTreeRoot', 'MarkInfo'].forEach(chiave => {
            try { pdf.catalog.delete(PDFLib.PDFName.of(chiave)); } catch (e) { /* innocuo */ }
        });
        return pagine.length - (ultima + 1);
    }

    /* ---------- IL COMPOSITORE ----------
       Scrive il testo parola per parola: cosi' le righe si giustificano e
       il grassetto puo' stare in mezzo a una frase. */
    function compositore(PDFLib, pdf, ris, d) {
        const rgb = PDFLib.rgb;
        const NERO = rgb(0.11, 0.11, 0.13), BLU = rgb(0.086, 0.251, 0.408), GRIGIO = rgb(0.35, 0.37, 0.42);
        const L = A4[0], H = A4[1];
        const X0 = 64, X1 = L - 64, LARGH = X1 - X0;
        const Y_ALTO = H - 108, Y_BASSO = 88;
        const CORPO = 9.8, INTER = 14.2, DOPO = 6;
        let pagina = null, y = 0, fatte = 0;

        const font = g => (g ? ris.grassetto : ris.normale);
        const larg = (t, dim, g) => font(g).widthOfTextAtSize(t, dim);
        const scrivi = (t, x, yy, dim, g, colore) => { if (t) pagina.drawText(t, { x: x, y: yy, size: dim, font: font(g), color: colore || NERO }); };
        const centrato = (t, yy, dim, g, colore) => scrivi(t, (L - larg(t, dim, g)) / 2, yy, dim, g, colore);

        // solo i caratteri che il font sa scrivere; l'apostrofo diventa tipografico
        function pulisci(s) {
            s = String(s == null ? '' : s).replace(/'/g, '’').replace(/[‐‑−]/g, '-')
                .replace(/[ -  ]/g, ' ').replace(/[​﻿]/g, '');
            let out = '';
            for (const c of s) {
                if (c === ' ' || ris.caratteri.has(c.codePointAt(0))) { out += c; continue; }
                const base = c.normalize('NFD').replace(/[̀-ͯ]/g, '');
                out += (base && Array.from(base).every(x => ris.caratteri.has(x.codePointAt(0)))) ? base : '?';
            }
            return out;
        }
        // "art. 14", "n. 39/2010", "Dott. Rossi" non si spezzano a fine riga
        const legaSigle = s => s.replace(/\b(artt?|n|c|lett|Dott)\. (?=\S)/g, '$1. ');

        // testo -> parole; ogni parola e' fatta di pezzi normali o in grassetto
        function parole(testo) {
            const s = legaSigle(pulisci(testo));
            const out = [];
            let cor = null, g = false;
            const chiudi = () => {
                if (cor && cor.pezzi.length) { cor.pezzi.forEach(z => { z.t = z.t.replace(/ /g, ' '); }); out.push(cor); }
                cor = null;
            };
            for (let i = 0; i < s.length; i++) {
                const c = s[i];
                if (c === '*' && s[i + 1] === '*') { g = !g; i++; continue; }
                if (c === ' ' || c === '\n' || c === '\t') { chiudi(); continue; }
                if (!cor) cor = { pezzi: [] };
                const ult = cor.pezzi[cor.pezzi.length - 1];
                if (ult && ult.g === g) ult.t += c; else cor.pezzi.push({ t: c, g: g });
            }
            chiudi();
            return out;
        }
        function spezza(lista, larghezza, dim) {
            const spazio = larg(' ', dim, false);
            const righe = [];
            let riga = [], w = 0;
            lista.forEach(p => {
                p.w = p.pezzi.reduce((s, z) => s + larg(z.t, dim, z.g), 0);
                if (riga.length && w + spazio + p.w > larghezza) { righe.push({ parole: riga, w: w }); riga = []; w = 0; }
                w += (riga.length ? spazio : 0) + p.w;
                riga.push(p);
            });
            if (riga.length) righe.push({ parole: riga, w: w });
            return righe;
        }
        function disegnaRiga(riga, x, larghezza, yy, dim, o) {
            const spazio = larg(' ', dim, false);
            const n = riga.parole.length;
            let passo = spazio, x0 = x;
            if (o.allinea === 'centro') x0 = x + (larghezza - riga.w) / 2;
            else if (o.giustifica && n > 1) {
                const extra = (larghezza - riga.w) / (n - 1);
                if (extra <= spazio * 2.4) passo = spazio + extra;   // una riga troppo corta resta a bandiera
            }
            let cx = x0;
            riga.parole.forEach((p, i) => {
                p.pezzi.forEach(z => { scrivi(z.t, cx, yy, dim, z.g, o.colore); cx += larg(z.t, dim, z.g); });
                if (i < n - 1) cx += passo;
            });
            if (o.sottolinea) pagina.drawLine({ start: { x: x0, y: yy - 1.7 }, end: { x: cx, y: yy - 1.7 }, thickness: 0.55, color: o.colore || NERO });
        }

        function testata() {
            let yy = H - 26;
            if (ris.logo) {
                const lato = 34;
                pagina.drawImage(ris.logo, { x: (L - lato) / 2, y: yy - lato, width: lato, height: lato });
                yy -= lato + 9;
            } else yy -= 22;
            centrato('REVILAW', yy, 8.6, true, BLU);
            centrato('REVISIONE LEGALE', yy - 7.5, 5.2, false, BLU);
        }
        function piede() {
            centrato(PIEDE[0], 58, 8, true, GRIGIO);
            centrato(PIEDE[1], 48, 7.4, false, GRIGIO);
            centrato(PIEDE[2], 38.5, 7.4, false, GRIGIO);
        }
        function nuovaPagina() {
            pagina = pdf.insertPage(fatte, A4);
            fatte++;
            testata(); piede();
            y = Y_ALTO;
        }
        const assicura = alt => { if (y - alt < Y_BASSO) nuovaPagina(); };

        /* Paragrafo che scorre e va a pagina nuova quando serve.
           o.rientro   quanto rientra tutto il testo
           o.marcatore trattino, lettera o punto elenco davanti alla prima riga */
        function paragrafo(testo, o) {
            o = o || {};
            const dim = o.dim || CORPO, inter = o.inter || INTER;
            const x = X0 + (o.rientro || 0), larghezza = LARGH - (o.rientro || 0);
            const righe = spezza(parole(testo), larghezza, dim);
            // niente riga sola in fondo alla pagina
            const posto = Math.floor((y - Y_BASSO) / inter) + 1;
            if (righe.length >= 2 && posto < 2) nuovaPagina();
            righe.forEach((riga, i) => {
                if (y < Y_BASSO) nuovaPagina();
                if (i === 0 && o.marcatore) scrivi(o.marcatore, X0 + (o.xMarcatore || 0), y, dim, !!o.marcatoreGrassetto);
                disegnaRiga(riga, x, larghezza, y, dim, {
                    allinea: o.allinea, sottolinea: o.sottolinea,
                    giustifica: !o.allinea && i < righe.length - 1
                });
                y -= inter;
            });
            y -= (o.dopo != null ? o.dopo : DOPO);
        }
        // blocco di testo in un punto preciso, senza cambi pagina: torna la y finale
        function blocco(testo, x, larghezza, yy, o) {
            o = o || {};
            const dim = o.dim || CORPO, inter = o.inter || INTER;
            spezza(parole(testo), larghezza, dim).forEach(riga => {
                disegnaRiga(riga, x, larghezza, yy, dim, { allinea: o.allinea || 'sx', colore: o.colore });
                yy -= inter;
            });
            return yy;
        }

        function titolo(numero, testo) {
            assicura(INTER * 4 + 16);
            y -= 10;
            scrivi(numero + '.', X0, y, 10.2, true);
            paragrafo('**' + testo + '**', { rientro: 52, allinea: 'sx', sottolinea: true, dim: 10.2, dopo: 8 });
        }
        function sottotitolo(testo, conPunto) {
            assicura(INTER * 3 + 10);
            y -= 4;
            paragrafo('**' + testo + '**', conPunto
                ? { rientro: 34, marcatore: '•', xMarcatore: 2, allinea: 'sx' }
                : { allinea: 'sx' });
        }

        function tabella() {
            const colonne = [LARGH - 66 - 96, 66, 96];
            const dim = 9.6, inter = 12.6, margine = 6;
            const righe = [
                { c: ['Corrispettivi', 'Ore', 'Euro'], testa: true },
                { let: 'a)', c: ['Revisione legale del bilancio d\'esercizio dell\'Ente', ore(d.ore[0]), euro(d.compensi[0])] },
                { let: 'b)', c: ['Verifica della regolare tenuta della contabilità e della corretta rilevazione dei fatti di gestione nelle scritture contabili', ore(d.ore[1]), euro(d.compensi[1])] },
                { let: 'c)', c: ['Sottoscrizione delle dichiarazioni fiscali', ore(d.ore[2]), euro(d.compensi[2])] },
                { c: ['TOTALE', ore(d.oreTotale), euro(d.compensoTotale)] }
            ];
            const rientroLet = 22;
            righe.forEach(r => {
                r.righe = spezza(parole('**' + r.c[0] + '**'), colonne[0] - margine * 2 - (r.let ? rientroLet : 0), dim);
                r.alt = r.righe.length * inter + 8;
            });
            assicura(righe.reduce((s, r) => s + r.alt, 0) + 10);
            let alto = y + 8;
            righe.forEach(r => {
                const basso = alto - r.alt;
                let x = X0;
                colonne.forEach((w, i) => {
                    pagina.drawRectangle({
                        x: x, y: basso, width: w, height: r.alt,
                        color: r.testa ? rgb(0.74, 0.82, 0.91) : undefined,
                        borderColor: NERO, borderWidth: 0.6
                    });
                    if (i === 0) {
                        let yy = alto - 4 - dim;
                        if (r.let) scrivi(r.let, x + margine, yy, dim, true);
                        r.righe.forEach(riga => {
                            disegnaRiga(riga, x + margine + (r.let ? rientroLet : 0), w, yy, dim, { allinea: 'sx' });
                            yy -= inter;
                        });
                    } else {
                        const t = pulisci(r.c[i]);
                        const yy = basso + (r.alt - dim) / 2 + 1.6;
                        // intestazione centrata, numeri allineati a destra
                        scrivi(t, r.testa ? x + (w - larg(t, dim, true)) / 2 : x + w - margine - larg(t, dim, true), yy, dim, true);
                    }
                    x += w;
                });
                alto = basso;
            });
            y = alto - INTER - 4;
        }

        function copertina() {
            pagina = pdf.insertPage(fatte, A4);
            fatte++;
            // fondo azzurro sfumato, piu' chiaro al centro
            const fasce = 48;
            for (let i = 0; i < fasce; i++) {
                const t = Math.abs((i + 0.5) / fasce - 0.5) * 2;
                pagina.drawRectangle({
                    x: 0, y: H * i / fasce, width: L, height: H / fasce + 0.6,
                    color: rgb(0.86 - 0.20 * t, 0.91 - 0.15 * t, 0.96 - 0.08 * t)
                });
            }
            const px = 100, py = 159, pw = L - 200, ph = 566;
            pagina.drawRectangle({ x: px, y: py, width: pw, height: ph, color: rgb(1, 1, 1), borderColor: rgb(0.55, 0.49, 0.2), borderWidth: 1.1 });
            if (ris.logo) pagina.drawImage(ris.logo, { x: (L - 56) / 2, y: 622, width: 56, height: 56 });
            centrato('REVILAW', 606, 11, true, BLU);
            centrato('REVISIONE LEGALE', 596.5, 6.2, false, BLU);
            centrato(pulisci('Proposta di Incarico di Revisione Legale'), 549, 15, true);
            centrato(pulisci('per il triennio ' + d.primo + ' – ' + d.ultimo), 521, 15, true);
            let yy = 488;
            spezza(parole('**' + d.cliente + '**'), pw - 56, 10.6).forEach(riga => {
                disegnaRiga(riga, px + 28, pw - 56, yy, 10.6, { allinea: 'centro' });
                yy -= 14.5;
            });
            if (d.localita) { yy -= 3; centrato(pulisci(d.localita), yy, 11, false); yy -= 14; }
            yy = Math.min(yy - 16, 437);
            ['ex art. 13 D.Lgs. n. 39/2010', 'ex artt. 2409-bis e seguenti del C.C.', 'ex art. 31 D.Lgs. n. 117/2017'].forEach(t => {
                centrato(pulisci(t), yy, 9.6, false);
                yy -= 18;
            });
            centrato(pulisci(STUDIO + ' – Revisione Legale'), 305, 10.4, true, BLU);
            pagina.drawRectangle({ x: 190, y: 251, width: L - 380, height: 9.5, color: rgb(0.29, 0.5, 0.74) });
        }

        function destinatario() {
            const righe = [
                ['Spettabile', false],
                [d.cliente, true],
                [d.localita, false],
                [d.codiceFiscale ? 'C.f.: ' + d.codiceFiscale : '', false],
                [d.pec ? 'Pec: ' + d.pec : '', false],
                ['Alla cortese attenzione dell\'Organo Amministrativo', false],
                [d.luogo + (d.data ? ', ' + d.data : ''), false]
            ];
            righe.forEach(r => {
                if (!r[0]) return;
                y = blocco((r[1] ? '**' : '') + r[0] + (r[1] ? '**' : ''), X0, LARGH, y) - 2.6;
            });
            y -= 12;
        }

        async function chiusura() {
            nuovaPagina();
            y -= 26;
            testoChiusura().forEach(t => paragrafo(t));
            y -= 20;
            centrato(pulisci(STUDIO), y, 10.2, true);
            y -= 15;
            if (d.responsabile) { centrato(pulisci('Dott. ' + d.responsabile), y, 10.2, true); y -= 8; }
            // la firma autografa sta sotto il nome; senza immagine resta lo spazio per firmare a mano
            let altFirma = 52;
            if (ris.firma) {
                const sc = Math.min(180 / ris.firma.width, 50 / ris.firma.height);
                const w = ris.firma.width * sc, h = ris.firma.height * sc;
                pagina.drawImage(ris.firma, { x: (L - w) / 2, y: y - h, width: w, height: h });
                altFirma = h + 6;
            }
            y -= altFirma + 26;
            // due colonne: accettazione, e accettazione specifica delle clausole
            const xSx = X0 + 18, lSx = 170, xDx = X0 + 226, lDx = X1 - xDx;
            scrivi(pulisci('Per accettazione:'), xSx, y, CORPO, false);
            const fineDx = blocco(ACCETTAZIONE_SPECIFICA, xDx, lDx, y);
            y = Math.min(y - INTER, fineDx) - 20;
            [[xSx, lSx], [xDx, lDx]].forEach(c => {
                scrivi('Data:', c[0], y, CORPO, false);
                scrivi('Timbro e Firma:', c[0], y - 32, CORPO, false);
                pagina.drawLine({ start: { x: c[0], y: y - 86 }, end: { x: c[0] + Math.min(c[1], 190), y: y - 86 }, thickness: 0.6, color: NERO });
            });
            y -= 132;
            scrivi(pulisci('Allegati N°   ' + d.allegati), X0, y, CORPO, false);
        }

        async function componi() {
            copertina();
            nuovaPagina();
            destinatario();
            testoLettera(d).forEach(v => {
                const tipo = v[0];
                if (tipo === 'p') paragrafo(v[1]);
                else if (tipo === 'li') paragrafo(v[1], { rientro: 34, marcatore: '-', xMarcatore: 2, dopo: 3.5 });
                else if (tipo === 'let') paragrafo(v[2], { rientro: 34, marcatore: v[1], dopo: 3.5 });
                else if (tipo === 'h') titolo(v[1], v[2]);
                else if (tipo === 'sub') sottotitolo(v[1], true);
                else if (tipo === 'capo') sottotitolo(v[1], false);
                else if (tipo === 'centro') { assicura(INTER * 3); y -= 6; paragrafo('**' + v[1] + '**', { allinea: 'centro', dopo: 10 }); }
                else if (tipo === 'oggetto') { paragrafo('**' + v[1] + '**', { allinea: 'sx', sottolinea: true, dopo: 12 }); }
                else if (tipo === 'tabella') tabella();
                else if (tipo === 'pagina') nuovaPagina();
            });
            await chiusura();
            return fatte;
        }
        return { componi: componi };
    }

    /* ---------- IL PUNTO DI INGRESSO ----------
       opzioni:
         dati     i dati dell'incarico (vedi normalizza)
         modello  i byte del modello triennale, da cui prendere gli allegati (facoltativo)
         logo     i byte del logo PNG (facoltativo)
         firma    la firma del responsabile, come data URL PNG o JPG (facoltativo)
       Torna { bytes, pagineLettera, pagineAllegati }. */
    async function componi(PDFLib, opzioni) {
        const o = opzioni || {};
        const d = normalizza(o.dati);
        let pdf = null, pagineAllegati = 0;
        if (o.modello) {
            pdf = await PDFLib.PDFDocument.load(o.modello.slice(0));
            pagineAllegati = togliLettera(PDFLib, pdf);
        } else {
            pdf = await PDFLib.PDFDocument.create();
        }
        const ris = {
            normale: await pdf.embedFont(PDFLib.StandardFonts.Helvetica),
            grassetto: await pdf.embedFont(PDFLib.StandardFonts.HelveticaBold),
            logo: null, firma: null
        };
        ris.caratteri = new Set(ris.normale.getCharacterSet());
        if (o.logo) { try { ris.logo = await pdf.embedPng(o.logo); } catch (e) { /* si scrive solo il nome dello studio */ } }
        if (o.firma) {
            try { ris.firma = /^data:image\/png/i.test(o.firma) ? await pdf.embedPng(o.firma) : await pdf.embedJpg(o.firma); }
            catch (e) { /* resta lo spazio per la firma a mano */ }
        }
        const pagineLettera = await compositore(PDFLib, pdf, ris, d).componi();
        try {
            pdf.setTitle('Proposta di incarico di revisione legale ' + d.primo + '-' + d.ultimo + ' - ' + d.cliente);
            pdf.setAuthor(STUDIO);
            pdf.setSubject('Revisione legale ex art. 13 D.Lgs. 39/2010 e art. 31 D.Lgs. 117/2017');
        } catch (e) { /* i metadati non sono essenziali */ }
        const bytes = await pdf.save();
        return { bytes: bytes, pagineLettera: pagineLettera, pagineAllegati: pagineAllegati };
    }

    const api = { componi: componi, testoLettera: d => testoLettera(normalizza(d)) };
    radice.RV_MANDATO_ETS = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
