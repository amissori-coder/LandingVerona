# Piano di montaggio

**Come migliorare il merito creditizio** · registrazione del 7 dicembre 2026, cinque video.

Come si mettono le grafiche nel video e, per ogni video, il punto in cui entra ciascuna. I tempi sono presi dal parlato, parola per parola, e sono quelli del singolo file (minuti:secondi,decimi dall’inizio di quel video); sotto, lo stesso punto come timecode a 25 fotogrammi al secondo.

## Come si monta

### Che cosa c’è nella cartella

- **`GUIDA AL MONTAGGIO.pdf`**: questo documento. Prima come si procede, poi, video per video, il minuto in cui entra ogni grafica, con la sua miniatura.
- **`piano-di-montaggio.csv`**: la stessa tabella da aprire in Excel o Numbers, con i tempi scritti anche come timecode (ore:minuti:secondi:fotogrammi).
- **`mp4/`**: le 131 schede animate, a tutto schermo: 1920 × 1080, 25 fotogrammi al secondo, senza audio.
- **`jpg/`**: la stessa scheda, completa e ferma. Serve a prolungarla quando il relatore continua a parlarne.
- **`alfa/`**: i 7 sottopancia con il fondo trasparente (`.mov` ProRes 4444; in alternativa `.webm` e, fermo, `.png`).
- **`slide-16x9.pdf`**: tutte le schede ferme, una per pagina, da sfogliare o far vedere ai relatori.
- La registrazione non è in questa cartella: i 5 video restano dove sono.

### Come impostare il progetto

- Timeline a **1920 × 1080, 25 fotogrammi al secondo**, come la registrazione. Le grafiche sono nello stesso formato: non c’è niente da convertire.
- **Una timeline per ciascun video della registrazione**, che parte da 00:00:00:00: così i tempi del piano, contati dall’inizio di ogni file, si usano così come sono. Alla fine le 5 timeline si mettono in fila in quella finale.
- Sulla prima traccia video (**V1**) va la registrazione, con il suo audio. Sulla traccia sopra (**V2**) vanno le grafiche.
- Le grafiche non hanno audio: mentre sono a schermo si continua a sentire il relatore. L’audio della registrazione non si tocca.

### Il procedimento, un video alla volta

1. Metti sulla timeline il video della registrazione, **intero**, dall’inizio. I tempi del piano sono contati dall’inizio di ciascun file: finché il file non viene accorciato in testa, tornano.
2. Per ogni riga del piano vai al tempo **Entra** e appoggia sulla traccia V2 il file indicato (`mp4/…`). La scheda copre tutto lo schermo e si compone da sola.
3. Guarda **Esce**. Se c’è solo un tempo, la grafica finisce lì da sola. **«Tagliata»**: accorcia la clip a quel tempo, perché subito dopo entra la successiva. **«Poi immagine ferma»**: finita la clip metti di seguito il `jpg` con lo stesso numero e allungalo fino al tempo indicato; è identico all’ultimo fotogramma del video, il passaggio non si vede.
4. Le righe **«solo immagine ferma»** usano soltanto il `jpg`, da Entra a Esce: il relatore torna su una scheda già vista.
5. I **sottopancia** (`alfa/….mov`) vanno sulla traccia sopra il video e non lo coprono: il fondo è trasparente, entrano e escono da soli in 8 secondi. Se il programma non legge la trasparenza del `.mov` usa il `.webm`, oppure il `.png` con una dissolvenza in entrata e in uscita.
6. L’ingresso di ogni grafica è già animato: non servono transizioni in entrata. In uscita va bene lo stacco netto; chi preferisce può mettere una dissolvenza di 8-10 fotogrammi verso il relatore.
7. Finite le grafiche di quel video, elimina la coda segnata come **da tagliare** (è la pausa fra una ripresa e l’altra: nessuna grafica ci cade dentro) e passa al video successivo, in una timeline nuova. Alla fine metti in fila le 5 timeline.

Chi preferisce una timeline sola può mettere in fila i 5 video interi e usare il tempo «sul video unito», che è indicativo (al secondo); le code si tolgono alla fine, con un taglio che sposta insieme tutte le tracce.

### Nei programmi più usati

- **DaVinci Resolve** (gratuito): quando importi il primo video e il programma chiede se adeguare il progetto ai suoi fotogrammi al secondo, rispondi di sì. La timeline di norma parte da 01:00:00:00: portala a 00:00:00:00 (clic destro sulla timeline nel Media Pool, Timelines, Starting Timecode). Per andare a un tempo, con la timeline attiva, digita il timecode e premi Invio.
- **Final Cut Pro**: le grafiche si trascinano sopra il video principale, nel punto voluto, e gli restano agganciate. Per andare a un tempo premi Ctrl-P, digita il timecode e premi Invio.
- **Premiere Pro**: crea la sequenza dal video della registrazione, così ne prende formato e fotogrammi. Per andare a un tempo fai clic sul timecode in alto a sinistra della timeline, digita e premi Invio.
- **iMovie**: crea il progetto mettendo per primo il video della registrazione. Trascina la grafica sopra il video e, nelle impostazioni di sovrapposizione, scegli la modalità che copre tutto lo schermo («Cutaway»). Il tempo non si può digitare: ci si regola con il cursore.

### Come leggere i tempi

- `03:02,5` vuol dire 3 minuti, 2 secondi e 5 decimi **dall’inizio di quel video**. Nei programmi di montaggio lo stesso punto si scrive con i fotogrammi, `00:03:02:13`: è il **timecode**, già scritto sotto ogni tempo e nel CSV (a 25 fotogrammi al secondo un decimo vale 2,5 fotogrammi).
- I tempi vengono dalla trascrizione automatica della registrazione, parola per parola: sono precisi a due o tre decimi. Dove una scritta deve comparire proprio su una parola conviene un controllo a orecchio.
- Le schede dell’introduzione (dalla 127 alla 143) sono costruite sul parlato: i loro elementi compaiono quando Miele li nomina, purché la scheda entri al tempo indicato.

### Da sapere

- L’introduzione di Sergio Miele (video 1, da 01:26 a 10:24) è coperta dalle schede senza interruzioni. Per rivederlo in volto basta togliere una scheda prima: dopo i suoi 20 secondi di animazione ogni scheda è ferma.
- Le 9 grafiche elencate in fondo non sono nella cartella: nella registrazione il passaggio corrispondente non c’è.
- La scheda sul patrocinio di Regione Lombardia è solo testo: il marchio della Regione si usa soltanto sui materiali che la Regione ha autorizzato.
- Esportazione: H.264, 1920 × 1080, 25 fotogrammi al secondo, audio AAC a 48 kHz, come la registrazione.

## Il piano, video per video

### Video 1 · `2026-12-07 14-51-30.mp4`

Apertura e capitolo 1 · dura 21:32,3

| Entra | Grafica | Esce | Sulla frase | Note |
|---|---|---|---|---|
| **00:16,0**<br>00:00:16:00 | `mp4/001-titolo.mp4`<br>Il titolo del webinar | 00:24,4 (tagliata) | «…che abbiamo intitolato Come migliorare il merito creditizio…» | Meglio ancora come cartello di apertura, prima che il video cominci: in quel caso dura tutti i suoi 10 secondi. |
| **00:24,5**<br>00:00:24:13 | `alfa/124-sottopancia-miele.mov`<br>Sottopancia · Sergio Miele | 00:32,5 | «Sono Sergio Miele, Revilaw, mi occupo di marketing, comunicazione…» |  |
| **00:33,0**<br>00:00:33:00 | `mp4/002-relatori.mp4`<br>Conduttore e relatori | 00:59,0 (video fino a 00:44,0, poi immagine ferma) | «Oggi avrò il piacere di condurre questo incontro insieme a due professionisti di Revilaw…» | Presenta Napolitano a 00:39,9 e Pizzutelli a 00:47,6: se si preferisce vederli in volto, si esce a 00:39,5 e sull’inquadratura larga si mette il sottopancia dei tre relatori (alfa/144-sottopancia-tre-relatori). |
| **01:26,5**<br>00:01:26:13 | `mp4/127-intro-revilaw-una-rete.mp4`<br>Revilaw: una rete di professionisti, dal 2019 | 01:58,9 (video fino a 01:46,5, poi immagine ferma) | «Revilaw nasce nel 2019 su iniziativa di Pier Luigi Sterzi, un commercialista di Verona…» (01:28,0) | Da qui a 10:24 le schede dell’introduzione si susseguono senza vuoti e sono già a tempo con il parlato. Per rivedere Miele in volto basta uscire prima: dopo i 20 secondi di animazione ogni scheda è ferma. |
| **01:59,0**<br>00:01:59:00 | `mp4/128-intro-oltre-130-professionisti.mp4`<br>Oltre 130 commercialisti e revisori legali | 02:27,9 (video fino a 02:19,0, poi immagine ferma) | «Oggi la rete riunisce oltre 130 commercialisti e revisori legali presenti sul territorio nazionale.» (02:00,0) |  |
| **02:28,0**<br>00:02:28:00 | `mp4/129-intro-valore-distintivo.mp4`<br>Il valore distintivo: vicinanza alle PMI e rigore di una grande società | 03:00,5 (video fino a 02:48,0, poi immagine ferma) | «Il valore distintivo di Revilaw sta nel coniugare un rapporto di vicinanza alle PMI…» |  |
| **03:02,5**<br>00:03:02:13 | `mp4/130-intro-convegno-milano.mp4`<br>Il convegno Next Generation Business: Milano, 26 febbraio 2027 | 03:22,5 | «…un’anticipazione del convegno Next Generation Business, che si terrà il 26 febbraio 2027 a Milano…» (la frase comincia a 03:00,9) | «Milano · 26 febbraio 2027» compare a 03:09,5, le tappe di Verona, Roma e Napoli a 03:18,7. |
| **03:24,0**<br>00:03:24:00 | `mp4/131-intro-la-domanda-di-partenza.mp4`<br>La domanda da cui nasce il progetto | 03:46,0 (video fino a 03:43,5, poi immagine ferma) | «Alla base di questo progetto c’è una domanda molto concreta…» |  |
| **03:46,5**<br>00:03:46:13 | `mp4/132-intro-valutazione-ieri.mp4`<br>Come si valutava il merito creditizio: l’andamento storico e le garanzie | 04:13,8 (video fino a 04:06,5, poi immagine ferma) | «Su questo tema nel corso degli ultimi decenni c’è stata una profonda evoluzione.» (la frase comincia a 03:44,1) |  |
| **04:13,9**<br>00:04:13:23 | `mp4/133-intro-valutazione-poi.mp4`<br>Poi: la capacità di rimborso | 04:45,9 (video fino a 04:33,9, poi immagine ferma) | «…nel corso dei decenni si è data sempre più importanza alla valutazione della capacità di rimborso…» |  |
| **04:46,0**<br>00:04:46:00 | `mp4/134-intro-valutazione-oggi.mp4`<br>Oggi: e se cambiano le condizioni? | 05:11,2 (video fino a 05:06,0, poi immagine ferma) | «…una patrimonializzazione adeguata, una redditività soddisfacente…» | La domanda finale («…anche se cambiano le condizioni in cui l’impresa opera?») compare a 05:02,3, con il parlato. |
| **05:11,3**<br>00:05:11:08 | `mp4/135-intro-rischi-esg.mp4`<br>All’impresa si chiede di essere sostenibile: i rischi ESG | 06:05,8 (video fino a 05:31,3, poi immagine ferma) | «In altre parole, oggi all’impresa viene chiesto di essere sostenibile…» | Le tre schede E, S e G entrano fra 05:22,8 e 05:25,4. |
| **06:05,9**<br>00:06:05:23 | `mp4/136-intro-missione-revilaw.mp4`<br>La missione di Revilaw: aiutare le imprese a costruire questa solidità | 06:42,3 (video fino a 06:25,9, poi immagine ferma) | «La missione di Revilaw è aiutare le imprese a costruire questa solidità.» | La revisione legale (riquadro di destra) entra a 06:22,2. |
| **06:42,4**<br>00:06:42:10 | `mp4/137-intro-dai-rischi-al-credito.mp4`<br>Dai rischi governati a un miglior merito creditizio | 07:07,2 (video fino a 07:02,4, poi immagine ferma) | «Un’impresa che conosce i propri rischi, li governa e sa documentare come intenda garantire i flussi di cassa…» |  |
| **07:07,3**<br>00:07:07:08 | `mp4/138-intro-processo-irreversibile.mp4`<br>La sostenibilità nella valutazione del credito: un processo irreversibile | 07:39,0 (video fino a 07:27,3, poi immagine ferma) | «L’integrazione della sostenibilità nella gestione dell’impresa e nella valutazione del credito dunque è oggi un processo irreversibile.» |  |
| **07:39,1**<br>00:07:39:03 | `mp4/139-intro-linee-guida-eba.mp4`<br>Le linee guida dell’Autorità Bancaria Europea | 08:23,4 (video fino a 07:59,1, poi immagine ferma) | «Le linee guida dell’autorità bancaria europea, che praticamente costituiscono la Bibbia per le banche di tutta Europa…» |  |
| **08:23,5**<br>00:08:23:13 | `mp4/140-intro-programma-del-convegno.mp4`<br>Il convegno di Milano: il confronto la mattina, gli incontri B2B il pomeriggio | 08:57,7 (video fino a 08:43,5, poi immagine ferma) | «Parleremo di adeguati assetti, continuità aziendale, revisione legale, sostenibilità…» (08:24,0) | Il pomeriggio (gli incontri B2B) entra a 08:40,0. |
| **08:57,8**<br>00:08:57:20 | `mp4/141-intro-patrocinio-regione-lombardia.mp4`<br>Il patrocinio di Regione Lombardia al convegno di Milano | 09:24,2 (video fino a 09:17,8, poi immagine ferma) | «La Regione Lombardia ha riconosciuto la rilevanza degli argomenti trattati nel convegno…» | Solo testo, senza il marchio della Regione: ogni materiale con il marchio va prima autorizzato dalla Regione. |
| **09:24,3**<br>00:09:24:07 | `mp4/142-intro-un-dialogo.mp4`<br>Il webinar è impostato come un dialogo | 10:00,0 (video fino a 09:44,3, poi immagine ferma) | «Torniamo dunque al webinar: abbiamo scelto di impostare il webinar come un dialogo…» |  |
| **10:00,1**<br>00:10:00:03 | `mp4/143-intro-due-pilastri.mp4`<br>I due pilastri di oggi: adeguati assetti e revisione legale | 10:24,0 (video fino a 10:20,1, poi immagine ferma) | «Oggi ci concentreremo su due pilastri della struttura aziendale…» | Poi si torna su Miele per la prima domanda (10:44,4) e, a 10:48,7, entra la scheda 003. |
| **10:48,7**<br>00:10:48:18 | `mp4/003-capitolo-1.mp4`<br>Capitolo 1 · Breve premessa sul merito creditizio | 10:56,7 | «La mia impresa è sana e la banca mi conosce da vent’anni.» (la domanda comincia a 10:44,4) |  |
| **11:07,3**<br>00:11:07:08 | `alfa/125-sottopancia-pizzutelli.mov`<br>Sottopancia · Stefano Pizzutelli | 11:15,3 | «Il rapporto diretto non basta più.» (prima frase di Pizzutelli) |  |
| **11:17,1**<br>00:11:17:03 | `mp4/004-rapporto-diretto.mp4`<br>Il rapporto diretto non basta più | 11:41,0 (video fino a 11:32,1, poi immagine ferma) | «Le società non vengono più affidate perché l’amministratore ha un rapporto diretto, personale…» |  |
| **12:16,5**<br>00:12:16:13 | `alfa/126-sottopancia-napolitano.mov`<br>Sottopancia · Vincenzo Antonio Napolitano | 12:21,6 (tagliata) | «Grazie Sergio. Stefano ha spiegato brevemente…» (prima frase di Napolitano) |  |
| **12:21,8**<br>00:12:21:20 | `mp4/005-pratica-lascia-la-filiale.mp4`<br>Quando la pratica lascia la filiale | 12:37,5 (tagliata) | «Aggiungo che cosa succede quando una pratica di fido lascia la filiale…» |  |
| **12:37,6**<br>00:12:37:15 | `mp4/006-numeri-spendibili.mp4`<br>La revisione rende i numeri spendibili con chiunque | 12:52,0 (video fino a 12:48,1, poi immagine ferma) | «Gli assetti producono quei numeri, la revisione invece aggiunge un passaggio, li rende spendibili con chiunque…» |  |
| **12:58,9**<br>00:12:58:23 | `mp4/007-quanto-vale.mp4`<br>Non «quanto costa», ma «quanto vale» | 13:10,4 | «…quando invece lo facciamo in modo volontario è perché noi vogliamo dimostrare a chiunque che i numeri sono veri…» | Il relatore non dice «quanto costa» e «quanto vale»: la scheda riassume il concetto. Si può anche non usare. |
| **14:04,7**<br>00:14:04:18 | `mp4/008-sistema-adeguato.mp4`<br>Quando un sistema amministrativo-contabile è adeguato | 14:47,0 (video fino a 14:22,7, poi immagine ferma) | «Le norme di comportamento del collegio sindacale emesse dal Consiglio nazionale dei dottori commercialisti…» | «Cash is king» arriva a 15:12,1: lì si può riprendere l’immagine ferma per qualche secondo. |
| **15:37,9**<br>00:15:37:23 | `mp4/010-errore-si-moltiplica.mp4`<br>Il piano eredita l’errore e lo moltiplica | 15:55,9 | «Dal 2021 le linee guida EBA chiedono alle banche di valutare la capacità di rimborso futura…» | Nella registrazione viene prima della 009 (il navigatore). |
| **15:56,5**<br>00:15:56:13 | `mp4/009-navigatore.mp4`<br>Il navigatore: partenza sbagliata, destinazione sbagliata | 16:12,0 | «Pensate ad un navigatore…» |  |
| **17:01,5**<br>00:17:01:13 | `mp4/011-fotografia-telecamera-progetto.mp4`<br>Una fotografia, una telecamera e un progetto | 17:25,0 (video fino a 17:19,5, poi immagine ferma) | «…pensiamo a tre strumenti: una fotografia, una telecamera e un progetto.» |  |
| **17:27,5**<br>00:17:27:13 | `mp4/012-analista-crede-alla-telecamera.mp4`<br>L’analista crede alla telecamera | 18:01,0 (video fino a 17:45,5, poi immagine ferma) | «…ogni banca ha dei propri modelli interni…» (poi «Per un fido di cassa conta molto la telecamera», 17:36,3) |  |
| **18:27,0**<br>00:18:27:00 | `mp4/013-fatturato-non-e-liquidita.mp4`<br>Il fatturato che cresce non è ancora liquidità | 19:02,0 (video fino a 18:45,0, poi immagine ferma) | «…un’azienda che incrementa il proprio fatturato ma che non riesce a incassare i crediti…» |  |
| **20:27,3**<br>00:20:27:08 | `mp4/014-fondo-di-garanzia-modello.mp4`<br>Il modello del Fondo di Garanzia: tre moduli, una classe | 20:45,9 (video fino a 20:44,3, poi immagine ferma) | «Il modello del fondo di garanzia combina più moduli…» |  |
| **20:46,0**<br>00:20:46:00 | `mp4/015-fondo-di-garanzia-criticita.mp4`<br>Le tre criticità più frequenti, e che cosa dice un esito favorevole | 21:20,0 (video fino a 21:04,0, poi immagine ferma) | «Le criticità che vedo più spesso sono tre…» |  |

**Da 21:20,0 alla fine:** Dopo la risposta sul Fondo di Garanzia Miele comincia una frase e chiama la pausa: da tagliare.

### Video 2 · `2026-12-07 15-20-45.mp4`

Capitoli 2 e 3 · dura 32:36,8 · sul video unito comincia a 0:21:32

| Entra | Grafica | Esce | Sulla frase | Note |
|---|---|---|---|---|
| **00:01,8**<br>00:00:01:20 | `mp4/016-capitolo-2.mp4`<br>Capitolo 2 · Adeguati assetti nella pratica | 00:10,3 | «A questo punto parliamo in maniera più approfondita degli adeguati assetti.» |  |
| **02:14,8**<br>00:02:14:20 | `mp4/018-caso-crescita-senza-assetti.mp4`<br>Il caso: la filiale che cresce più in fretta dei suoi assetti | 02:57,0 (video fino a 02:32,8, poi immagine ferma) | «…è stata una crescita impetuosa da parte di un’azienda, una subsidiary in Italia di una nota azienda americana…» | Scheda nuova: sostituisce il caso del grande appalto, che nella registrazione non c’è. |
| **02:57,2**<br>00:02:57:05 | `mp4/017-dalla-contabilita-al-previsionale.mp4`<br>Non si cresce destinando tutto alla produzione | 03:57,0 (video fino a 03:15,2, poi immagine ferma) | «Una qualsiasi azienda, magari fra i 5 e i 20 milioni di euro di fatturato, che è in crescita impetuosa…» |  |
| **04:55,7**<br>00:04:55:18 | `mp4/020-definizione-di-crisi.mp4`<br>La definizione di crisi: i flussi di cassa dei dodici mesi | 05:43,0 (video fino a 05:13,7, poi immagine ferma) | «…la definizione che il codice della crisi di impresa dà della crisi è lo stato del debitore che rende probabile l’insolvenza…» |  |
| **06:41,0**<br>00:06:41:00 | `mp4/021-segnali-ogni-mese.mp4`<br>I segnali si raccolgono ogni mese | 07:56,0 (video fino a 06:59,0, poi immagine ferma) | «Non sono più segnali che possono semplicemente essere ritratti dalla contabilità aziendale.» |  |
| **09:53,5**<br>00:09:53:13 | `mp4/023-previsione-credibile.mp4`<br>Quando una previsione è credibile: da 5 a 6,5 milioni | 10:39,0 (video fino a 10:13,5, poi immagine ferma) | «…se una società sono tre anni che fattura 5 milioni di euro…» | Scheda nuova, costruita sui tempi del parlato: il «6,5» compare a 10:03, la seconda riga a 10:11. |
| **12:56,5**<br>00:12:56:13 | `mp4/024-un-click-o-adeguati-assetti.mp4`<br>La situazione infrannuale da portare in banca | 13:19,5 (video fino a 13:14,5, poi immagine ferma) | «…noi dobbiamo portare dati aggiornati, accompagnati da una previsione a 12 mesi…» (12:59,3) |  |
| **14:24,5**<br>00:14:24:13 | `mp4/025-rettifiche-e-controlli.mp4`<br>Situazione infrannuale: le rettifiche e i controlli che fanno la differenza | 15:26,0 (video fino a 14:42,5, poi immagine ferma) | «…parliamo degli ammortamenti, dei ratei e dei risconti, delle rimanenze da inventario…» | I controlli (colonna di destra) vengono detti da 14:57. |
| **16:55,4**<br>00:16:55:10 | `mp4/026-tribunale-di-cagliari.mp4`<br>Il Tribunale di Cagliari sugli adeguati assetti | 17:33,0 (video fino a 17:12,9, poi immagine ferma) | «…che è un decreto del Tribunale di Cagliari interessantissimo…» |  |
| **17:50,5**<br>00:17:50:13 | `mp4/027-amministratore-giudiziario.mp4`<br>Dalla denuncia all’azione di responsabilità | 18:14,0 (video fino a 18:08,5, poi immagine ferma) | «C’è una denuncia al tribunale perché mancano gli adeguati assetti…» | La riga finale (il danno senza tetto) viene detta a 18:35: lì si può riprendere l’immagine ferma. |
| **19:14,4**<br>00:19:14:10 | `mp4/028-scudo-tre-punti-scoperti.mp4`<br>La società di capitali è uno scudo, con tre punti scoperti | 19:32,5 (tagliata) | «Il primo è quello più frequente e non passa dai tribunali, ed è la firma.» (19:17,0) |  |
| **19:32,6**<br>00:19:32:15 | `mp4/029-fiducia-e-garanzie.mp4`<br>Meno la banca si fida dei numeri, più chiede garanzie personali | 19:41,3 (tagliata) | «È per questo che un bilancio credibile conviene prima di tutto a chi garantisce.» |  |
| **19:41,4**<br>00:19:41:10 | `jpg/028-scudo-tre-punti-scoperti.jpg`<br>La società di capitali è uno scudo, con tre punti scoperti *(immagine ferma)* | 21:01,0 | «Il secondo riguarda chi amministra.» (il terzo, il socio, a 20:21,5) |  |
| **21:04,1**<br>00:21:04:02 | `mp4/030-chi-ha-la-documentazione.mp4`<br>Ha la meglio chi ha la documentazione | 21:31,0 (video fino a 21:13,6, poi immagine ferma) | «La lezione pratica, dal mio punto di vista, è una sola.» |  |
| **21:41,0**<br>00:21:41:00 | `mp4/031-capitolo-3.mp4`<br>Capitolo 3 · Continuità e raccordo con la revisione | 21:49,5 | «Intendo riferirmi alla continuità aziendale.» |  |
| **22:31,0**<br>00:22:31:00 | `mp4/032-tre-norme-una-verifica.mp4`<br>La continuità si valuta tutto l’anno | 23:30,0 (video fino a 22:49,0, poi immagine ferma) | «All’interno di questo principio contabile OIC 11 c’è l’indicazione…» |  |
| **24:07,4**<br>00:24:07:10 | `mp4/033-attiva-tra-dodici-mesi.mp4`<br>La prima domanda: «La mia azienda sarà ancora attiva tra 12 mesi?» | 24:18,9 | «…che si è risposto alla domanda basilare, e cioè: la mia azienda sarà o non sarà ancora attiva e funzionante fra 12 mesi?» |  |
| **24:26,9**<br>00:24:26:23 | `mp4/034-tre-orologi.mp4`<br>I tre orologi: amministratori, revisore, banca | 25:02,8 (video fino a 24:44,9, poi immagine ferma) | «Stefano ha descritto quello che è il primo orologio, che è quello degli amministratori…» |  |
| **25:02,9**<br>00:25:02:23 | `mp4/035-giudizio-non-e-garanzia.mp4`<br>Il giudizio del revisore: non una garanzia, ma un punto fermo | 25:22,8 (video fino a 25:20,9, poi immagine ferma) | «Le differenze vanno dette con chiarezza: il giudizio del revisore non è una garanzia di continuità futura…» |  |
| **25:22,9**<br>00:25:22:23 | `jpg/034-tre-orologi.jpg`<br>I tre orologi: amministratori, revisore, banca *(immagine ferma)* | 25:37,0 | «…la tesoreria a 12 mesi… è la stessa che il revisore esaminerà e che la banca vorrà vedere. Un solo documento per tre lettori diversi.» |  |
| **26:38,5**<br>00:26:38:13 | `mp4/036-segnali-di-allarme.mp4`<br>I segnali di allarme dell’art. 3, comma 4 del Codice della crisi | 27:07,4 (video fino a 26:56,5, poi immagine ferma) | «…esistenza di debiti per retribuzioni scadute da almeno 30 giorni…» |  |
| **27:30,0**<br>00:27:30:00 | `mp4/037-segnalazione-tempestiva.mp4`<br>La segnalazione è tempestiva entro 60 giorni | 28:20,0 (video fino a 27:48,0, poi immagine ferma) | «Questa segnalazione è tempestiva, dice il codice della crisi, se interviene entro 60 giorni dalla conoscenza della crisi.» (27:33,1) |  |
| **28:25,1**<br>00:28:25:03 | `mp4/038-sindaco-e-revisore-due-strade.mp4`<br>Sindaco e revisore: due strade verso la stessa segnalazione | 29:08,0 (video fino a 28:43,1, poi immagine ferma) | «Dal settembre 2024, con il correttivo-ter, l’obbligo di segnalare per iscritto agli amministratori riguarda anche il revisore legale…» |  |
| **29:08,2**<br>00:29:08:05 | `mp4/039-il-tempo-finisce-prima-della-cassa.mp4`<br>Il tempo finisce prima della cassa: marzo e novembre | 29:25,9 (tagliata) | «Perché quindi intervenire presto tutela l’impresa? Perché il tempo è la risorsa che finisce prima della cassa.» |  |
| **29:26,0**<br>00:29:26:00 | `mp4/040-si-dimostra-con-le-date.mp4`<br>La tempestività si dimostra con le date | 29:40,0 (video fino a 29:35,0, poi immagine ferma) | «Ed ecco perché un consiglio operativo…: ogni comunicazione rilevante va messa per iscritto e verbalizzata.» |  |
| **30:35,1**<br>00:30:35:03 | `mp4/041-la-banca-avvisa-il-collegio.mp4`<br>Art. 25-decies: la banca avvisa anche l’organo di controllo | 31:16,0 (video fino a 30:53,1, poi immagine ferma) | «L’articolo 25-decies che cosa dice? Dice che nel caso in cui vi sia un peggioramento…» |  |
| **31:49,0**<br>00:31:49:00 | `mp4/042-il-revisore-non-resta-all-oscuro.mp4`<br>Se dialogano, la notizia arriva anche al revisore | 32:08,2 (tagliata) | «…se l’organo di controllo e il revisore dialogano in modo sano, questa notizia raggiunge anche il revisore esterno…» |  |
| **32:08,3**<br>00:32:08:08 | `mp4/043-debito-da-medio-a-breve.mp4`<br>Revoca o covenant violato: il debito a medio termine diventa a breve | 32:23,5 (tagliata) | «Per esempio, se… viene meno un covenant e quindi viene revocato un finanziamento, il debito diventa breve…» |  |

**Da 32:23,6 alla fine:** Fine della risposta di Napolitano: quello che segue è la pausa.

### Video 3 · `2026-12-07 16-03-53.mp4`

Capitolo 4, prima parte · dura 16:57,8 · sul video unito comincia a 0:54:09

| Entra | Grafica | Esce | Sulla frase | Note |
|---|---|---|---|---|
| **00:04,8**<br>00:00:04:20 | `mp4/044-capitolo-4.mp4`<br>Capitolo 4 · Bilancio e revisione legale | 00:13,3 | «Bene, dopo aver parlato di adeguati assetti, parliamo ora del bilancio.» |  |
| **01:09,5**<br>00:01:09:13 | `mp4/045-paradosso-della-crescita.mp4`<br>Il bilancio festeggia, la cassa no | 01:36,5 (video fino a 01:27,5, poi immagine ferma) | «Un esempio. Un’impresa passa da 8 a 10 milioni di fatturato e chiude con 400 mila euro di utile.» |  |
| **01:36,6**<br>00:01:36:15 | `mp4/046-due-letture-dello-stesso-bilancio.mp4`<br>L’imprenditore vede l’utile, l’analista i flussi e la struttura | 01:51,9 (tagliata) | «L’imprenditore ha visto l’utile; l’analista invece ha visto un’impresa che si finanzia a breve…» |  |
| **01:52,0**<br>00:01:52:00 | `mp4/047-operazioni-dell-analista.mp4`<br>Le quattro operazioni dell’analista | 02:39,4 (video fino a 02:10,0, poi immagine ferma) | «…e nel leggerli fa tre operazioni.» |  |
| **02:39,5**<br>00:02:39:13 | `mp4/048-debiti-netti-su-margine.mp4`<br>Debiti finanziari netti su margine operativo lordo: da poco più di 2 a quasi 3,5 | 03:10,5 (video fino a 02:57,5, poi immagine ferma) | «Un indicatore che l’analista calcola subito è il rapporto tra debiti finanziari netti e margine operativo lordo.» |  |
| **03:10,6**<br>00:03:10:15 | `mp4/049-non-nascondere-anticipare.mp4`<br>Non nascondere, anticipare | 03:52,0 (video fino a 03:28,6, poi immagine ferma) | «A questo punto cosa può fare l’impresa? Non deve sicuramente nascondere, ma deve anticipare.» |  |
| **05:20,6**<br>00:05:20:15 | `mp4/050-test-della-sostituzione.mp4`<br>Il test della sostituzione | 05:58,0 (video fino a 05:38,6, poi immagine ferma) | «…io vi propongo un test che uso spesso, che è il test della sostituzione.» |  |
| **05:58,2**<br>00:05:58:05 | `mp4/051-che-cosa-legge-l-analista.mp4`<br>Che cosa interessa all’analista in nota integrativa, rendiconto e relazione sulla gestione | 06:36,0 (video fino a 06:16,2, poi immagine ferma) | «Il dato che interessa all’analista invece è un altro…» |  |
| **06:36,5**<br>00:06:36:13 | `mp4/052-causa-importo-effetto.mp4`<br>Ogni variazione: una causa, un importo, un effetto sulla cassa | 07:02,0 (video fino a 06:54,5, poi immagine ferma) | «…la regola è semplice: ogni variazione rilevante deve avere una causa, un importo e un effetto sulla cassa.» |  |
| **07:02,1**<br>00:07:02:03 | `jpg/051-che-cosa-legge-l-analista.jpg`<br>Che cosa interessa all’analista in nota integrativa, rendiconto e relazione sulla gestione *(immagine ferma)* | 07:15,0 | «Sul rendiconto finanziario, infine, mi permetto di dare un consiglio…» |  |
| **07:45,9**<br>00:07:45:23 | `mp4/053-errori-piu-frequenti.mp4`<br>Gli errori più frequenti in bilancio | 08:24,5 (video fino a 08:03,9, poi immagine ferma) | «L’errore è sicuramente una violazione dei principi contabili…» |  |
| **08:27,5**<br>00:08:27:13 | `mp4/054-magazzino-un-terzo.mp4`<br>Il magazzino iscritto a 300.000 euro che ne vale forse un terzo | 08:45,5 | «…un magazzino di ricambi per macchinari fuori produzione, iscritto a 300.000 euro…» |  |
| **08:46,0**<br>00:08:46:00 | `mp4/055-errore-o-riclassificazione.mp4`<br>L’errore si evita, la riclassificazione si rende facile | 09:42,0 (video fino a 09:04,0, poi immagine ferma) | «La riclassificazione invece… non è un errore, è una scelta dell’analista sui dati corretti.» |  |
| **10:01,6**<br>00:10:01:15 | `mp4/056-che-cosa-dice-il-revisore.mp4`<br>Che cosa non dice il revisore, e l’unica cosa che dice | 10:39,0 (video fino a 10:19,6, poi immagine ferma) | «Il revisore non dice che l’azienda va bene…» |  |
| **10:39,2**<br>00:10:39:05 | `mp4/057-le-procedure-del-revisore.mp4`<br>Le procedure del revisore | 11:04,9 (video fino a 10:57,2, poi immagine ferma) | «Per arrivare a dirlo non si limita a guardare i conti…» |  |
| **11:16,4**<br>00:11:16:10 | `mp4/058-circolarizzazione.mp4`<br>La circolarizzazione: il credito da 180.000 euro che ne vale 60.000 | 11:34,4 | «Un esempio. In una circolarizzazione un cliente risponde che il debito non è di 180.000 euro ma di 60.000…» |  |
| **11:50,2**<br>00:11:50:05 | `mp4/059-il-valore-per-l-imprenditore.mp4`<br>Che cosa ci guadagna l’impresa: tre effetti | 12:34,0 (video fino a 12:08,2, poi immagine ferma) | «…il revisore è arrivato prima che vi arrivi qualcun altro.» (11:51,6) |  |
| **12:44,0**<br>00:12:44:00 | `mp4/060-l-incertezza-ha-un-prezzo.mp4`<br>Per chi concede credito: l’incertezza ha un prezzo | 13:13,0 (video fino a 13:02,0, poi immagine ferma) | «Infatti l’analista sa che i crediti, il magazzino, la liquidità sono stati verificati da un soggetto terzo ed indipendente…» (12:41,5) |  |
| **13:13,1**<br>00:13:13:03 | `mp4/061-posso-fidarmi-di-questi-numeri.mp4`<br>«Posso fidarmi di questi numeri?» | 13:31,0 (video fino a 13:24,6, poi immagine ferma) | «Una precisazione però dobbiamo farla: nessuno può promettere che un bilancio revisionato ottenga automaticamente un tasso… migliore.» |  |
| **14:09,1**<br>00:14:09:03 | `mp4/062-revisione-solo-formale.mp4`<br>Il revisore che arriva tardi e chiede poco | 14:22,1 | «Quando un revisore arriva tardi, e quindi compare solo a ridosso dell’assemblea…» |  |
| **14:22,4**<br>00:14:22:10 | `mp4/063-revisione-di-qualita.mp4`<br>Come si riconosce una revisione di qualità | 15:13,0 (video fino a 14:40,4, poi immagine ferma) | «Un revisore di qualità invece parte dalla comprensione dell’azienda…» |  |
| **15:15,5**<br>00:15:15:13 | `mp4/064-cinque-domande-per-scegliere.mp4`<br>Cinque domande per scegliere il revisore | 15:40,0 (video fino a 15:33,5, poi immagine ferma) | «…non partire dal prezzo ma da 5 domande.» (15:17,7) |  |
| **15:54,1**<br>00:15:54:03 | `mp4/065-due-documenti-del-revisore.mp4`<br>Alla fine, due documenti: la relazione e la management letter | 16:14,0 (video fino a 16:08,1, poi immagine ferma) | «…il revisore deve lasciare due documenti…» | Scheda nuova: sostituisce «giudizio, data, firma», che nella registrazione non viene detto. |

**Da 16:14,4 alla fine:** L’ultimo passaggio (da «E un ultimo pensiero…») è confuso e si interrompe con la pausa: valutare se tenerlo.

### Video 4 · `2026-12-07 16-30-17.mp4`

Capitolo 4 (seconda parte), capitoli 5 e 6, domande dei partecipanti · dura 40:03,8 · sul video unito comincia a 1:11:07

| Entra | Grafica | Esce | Sulla frase | Note |
|---|---|---|---|---|
| **00:21,1**<br>00:00:21:03 | `mp4/066-articolo-2477.mp4`<br>Art. 2477: quando la S.r.l. deve nominare organo di controllo o revisore | 00:49,3 (video fino a 00:39,1, poi immagine ferma) | «La regola è nell’articolo 2477 del Codice Civile.» |  |
| **00:49,4**<br>00:00:49:10 | `mp4/067-nomina-entro-trenta-giorni.mp4`<br>La nomina entro trenta giorni, l’incarico di tre esercizi | 01:05,0 (tagliata) | «L’obbligo cessa… solo se per tre esercizi consecutivi non si supera nessuno dei limiti. Quando scatta, l’assemblea…» |  |
| **01:05,1**<br>00:01:05:02 | `mp4/068-organo-di-controllo-o-revisore.mp4`<br>Organo di controllo o revisore: la scelta non è indifferente | 01:52,0 (video fino a 01:23,1, poi immagine ferma) | «La scelta non è indifferente…» |  |
| **02:20,7**<br>00:02:20:17 | `mp4/069-se-la-nomina-viene-omessa.mp4`<br>Se la nomina viene omessa | 02:54,0 (video fino a 02:38,7, poi immagine ferma) | «Se la nomina viene omessa, poi vi può provvedere il Tribunale…» |  |
| **03:14,0**<br>00:03:14:00 | `mp4/070-revisione-volontaria-quando.mp4`<br>Quando ha senso la revisione volontaria | 03:39,5 (video fino a 03:32,0, poi immagine ferma) | «…la revisione volontaria ha senso in momenti precisi…» |  |
| **03:39,6**<br>00:03:39:15 | `mp4/071-revisione-o-esame-limitato.mp4`<br>Revisione o esame limitato: due livelli di sicurezza | 04:34,0 (video fino a 03:57,6, poi immagine ferma) | «L’alternativa è l’esame limitato, che costa meno ma offre una sicurezza diversa.» |  |
| **04:52,7**<br>00:04:52:18 | `mp4/072-rilievi-richiamo-incertezza.mp4`<br>Giudizio con rilievi, richiamo d’informativa, incertezza significativa | 05:58,0 (video fino a 05:10,7, poi immagine ferma) | «…sono tre espressioni che sembrano simili, ma per chi legge invece hanno un peso molto diverso.» |  |
| **05:58,4**<br>00:05:58:10 | `mp4/073-il-giudizio-si-costruisce.mp4`<br>Il giudizio non si negozia: si costruisce durante l’anno | 06:44,0 (video fino a 06:16,4, poi immagine ferma) | «Come si gestisce tutto ciò? …con il tempo.» |  |
| **06:49,5**<br>00:06:49:13 | `mp4/074-non-deve-scoprirla-leggendola.mp4`<br>La banca non deve scoprire la relazione leggendola | 06:59,5 | «…la banca non deve scoprire la relazione leggendola…» (06:51,0) |  |
| **07:27,0**<br>00:07:27:00 | `mp4/075-tre-cose-davanti-all-incertezza.mp4`<br>Davanti a un’incertezza sulla continuità: presentarsi con tre cose | 08:39,0 (video fino a 07:45,0, poi immagine ferma) | «Tra queste informative c’è sicuramente il piano d’azione…» |  |
| **09:03,7**<br>00:09:03:18 | `mp4/076-ha-il-controllo-della-situazione.mp4`<br>Ritardo, perdita, patrimonio eroso: l’impresa ha il controllo? | 09:18,0 (tagliata) | «…ritardo, perdita e patrimonio eroso sono tre fatti diversi che la banca legge sempre con la stessa domanda.» |  |
| **09:18,1**<br>00:09:18:03 | `mp4/077-la-causa-quantificata.mp4`<br>La causa: non «la congiuntura», ma causa ed effetto | 09:45,0 (video fino a 09:36,1, poi immagine ferma) | «…non certo la congiuntura, ma la perdita riportata in bilancio deriva da una svalutazione del credito…» |  |
| **10:11,3**<br>00:10:11:07 | `mp4/080-capitolo-5.mp4`<br>Capitolo 5 · Costi, impegno e tempi | 10:19,8 | «Bene, passiamo ora ad esaminare un altro argomento molto interessante, e cioè quanto costa una revisione…» |  |
| **10:53,1**<br>00:10:53:03 | `mp4/081-il-costo-sono-le-ore.mp4`<br>Il costo della revisione non si valuta a peso: si valuta in ore | 11:53,0 (video fino a 11:11,1, poi immagine ferma) | «…il prezzo e il costo di una revisione non si valuta a peso, si valuta in termini orari.» | Gli esempi (magazzino, società correlate, clienti e fornitori) vengono detti da 11:20. |
| **13:24,5**<br>00:13:24:13 | `mp4/086-tre-scelte-organizzative.mp4`<br>Per gestire il lavoro aggiuntivo: tre scelte | 13:57,0 (video fino a 13:42,5, poi immagine ferma) | «…servono tre scelte.» (13:26,6) |  |
| **13:57,1**<br>00:13:57:03 | `mp4/087-una-scadenza-come-le-altre.mp4`<br>La revisione diventa una scadenza come le altre | 14:11,7 (video fino a 14:07,6, poi immagine ferma) | «Quando queste tre cose funzionano, la revisione smette di essere un’interruzione e diventa una scadenza come le altre.» |  |
| **14:33,8**<br>00:14:33:20 | `mp4/088-lo-stesso-lavoro-serve-due-volte.mp4`<br>Adeguati assetti e revisione: lo stesso lavoro serve due volte | 15:14,0 (video fino a 14:51,8, poi immagine ferma) | «Ma buona parte del lavoro che il revisore deve fare… è lo stesso lavoro che deve fare l’azienda…» |  |
| **16:34,0**<br>00:16:34:00 | `mp4/089-fisco-e-banca.mp4`<br>Pianificazione fiscale ed equilibrio finanziario | 17:27,0 (video fino a 16:52,0, poi immagine ferma) | «…molte agevolazioni lavorano fuori dal bilancio civilistico.» |  |
| **18:37,3**<br>00:18:37:08 | `mp4/090-l-impianto-in-pochi-mesi.mp4`<br>La pianificazione economico-finanziaria si imposta in pochi mesi | 19:42,0 (video fino a 18:55,3, poi immagine ferma) | «…di riuscire a implementare un sistema di pianificazione finanziaria e di pianificazione economica…» |  |
| **19:53,8**<br>00:19:53:20 | `mp4/091-due-orologi-con-la-banca.mp4`<br>Con la banca, due orologi: l’informazione e i risultati | 20:40,0 (video fino a 20:11,8, poi immagine ferma) | «Con la banca però dobbiamo distinguere due orologi.» |  |
| **20:42,0**<br>00:20:42:00 | `mp4/092-capitolo-6.mp4`<br>Capitolo 6 · Chiusura operativa | 20:50,5 | «Bene, ci stiamo lentamente avvicinando alla chiusura del webinar…» |  |
| **21:16,7**<br>00:21:16:18 | `mp4/093-un-errore-di-tempo.mp4`<br>«Non era un errore di calcolo. Era un errore di tempo.» | 21:23,3 (tagliata) | «…l’errore più costoso che ho visto non era un errore di calcolo, ma un errore di tempo.» |  |
| **21:23,4**<br>00:21:23:10 | `mp4/094-due-bilanci-incompatibili.mp4`<br>Il caso dell’impresa di costruzioni: due bilanci incompatibili | 21:58,8 (video fino a 21:41,4, poi immagine ferma) | «…ad esempio un’impresa di costruzioni, bilanci in utile, buoni rapporti con tre banche…» |  |
| **21:58,9**<br>00:21:58:23 | `mp4/095-che-cosa-avrebbe-cambiato-le-cose.mp4`<br>Che cosa avrebbe cambiato le cose | 22:16,9 | «Cosa avrebbe cambiato tutto questo? Un budget di commessa aggiornato ogni trimestre…» |  |
| **24:47,5**<br>00:24:47:13 | `mp4/096-esg-il-mese-prossimo.mp4`<br>ESG: non è una questione del 2040, ma del mese prossimo | 25:10,0 (video fino a 25:05,5, poi immagine ferma) | «…sembra che stiamo parlando di problematiche del 2040 e del 2050…» |  |
| **25:27,8**<br>00:25:27:20 | `mp4/097-vsme-pochi-dati-rigorosi.mp4`<br>Un dato ESG verificabile: oggi un vantaggio, domani un requisito | 25:46,0 (video fino a 25:41,8, poi immagine ferma) | «…il consiglio e il compito del revisore è quello di fare in modo che l’informativa che viene data sia coerente…» |  |
| **26:25,5**<br>00:26:25:13 | `mp4/098-assetti-quando-le-cose-vanno-bene.mp4`<br>La grande sfida: un sistema di bilanci preventivi | 26:50,0 (video fino a 26:39,5, poi immagine ferma) | «Io direi che la grande sfida dei prossimi anni è la costruzione di un sistema di bilanci preventivi…» |  |
| **27:37,8**<br>00:27:37:20 | `mp4/099-tre-azioni-per-i-prossimi-sei-mesi.mp4`<br>Tre azioni per i prossimi sei mesi | 28:10,0 (video fino a 27:55,8, poi immagine ferma) | «…approvare il bilancio nei quattro mesi, quindi in primavera…» (27:44,2) |  |
| **28:11,0**<br>00:28:11:00 | `mp4/101-capitolo-7.mp4`<br>Capitolo 7 · Le domande dei partecipanti | 28:19,5 | «Dunque, in fase di iscrizione abbiamo ricevuto tantissime domande…» |  |
| **28:34,4**<br>00:28:34:10 | `mp4/102-domanda-mirella.mp4`<br>La domanda di Mirella, da L’Aquila | 28:46,0 (video fino a 28:43,9, poi immagine ferma) | «Allora inizierei con Mirella dall’Aquila…» |  |
| **29:04,6**<br>00:29:04:15 | `mp4/036-segnali-di-allarme.mp4`<br>I segnali di allarme dell’art. 3, comma 4 del Codice della crisi | 29:33,0 (video fino a 29:22,6, poi immagine ferma) | «…se i debiti per retribuzione scaduti da oltre 30 giorni siano superiori…» (29:06,3) | La stessa scheda dei segnali di allarme, usata una seconda volta: Pizzutelli ripete qui i tre indicatori. |
| **30:22,0**<br>00:30:22:00 | `mp4/103-domanda-antonello.mp4`<br>La domanda di Antonello, da Catania | 30:30,0 | «Bene, Antonello da Catania ci chiede come fa a revocare garanzie personali precedentemente concesse.» |  |
| **31:42,0**<br>00:31:42:00 | `mp4/104-domanda-stefania.mp4`<br>La domanda di Stefania, da Fano | 31:52,0 | «Stefania da Fano ci chiede quale può essere il valore aggiunto per l’impresa che è soggetta a revisione…» |  |
| **32:07,0**<br>00:32:07:00 | `mp4/105-tre-vantaggi-meno-evidenti.mp4`<br>Tre vantaggi meno evidenti della revisione | 33:00,0 (video fino a 32:25,0, poi immagine ferma) | «…aggiungo però tre vantaggi meno evidenti.» (32:09,5) |  |
| **33:00,8**<br>00:33:00:20 | `mp4/106-domanda-maria-cristina.mp4`<br>La domanda di Maria Cristina, da Milano | 33:11,3 | «Maria Cristina da Milano ci chiede quali responsabilità incombono sul revisore e quali sull’amministratore…» |  |
| **33:16,4**<br>00:33:16:10 | `mp4/107-chi-risponde-di-che-cosa.mp4`<br>L’amministratore risponde dell’errore, il revisore di non averlo visto | 34:24,0 (video fino a 33:34,4, poi immagine ferma) | «L’amministratore risponde dell’errore, il revisore risponde di non averlo visto…» |  |
| **34:24,4**<br>00:34:24:10 | `mp4/108-domanda-stefano.mp4`<br>La domanda di Stefano, da Genova | 34:32,4 | «Stefano, c’è un tuo omonimo, Stefano da Genova, che chiede come utilizzare la liquidità in eccesso.» |  |
| **35:05,9**<br>00:35:05:23 | `mp4/109-liquidita-in-eccesso.mp4`<br>La liquidità in eccesso: consolidarsi e investire | 36:01,0 (video fino a 35:23,9, poi immagine ferma) | «…a non restare indietro rispetto ai concorrenti…» (35:07,3) |  |
| **36:38,0**<br>00:36:38:00 | `mp4/110-domanda-katia.mp4`<br>La domanda di Katia, da Besana in Brianza | 36:48,0 | «…come presentarsi al meglio per una richiesta di credito alle banche.» (36:43,8) |  |
| **36:48,6**<br>00:36:48:15 | `mp4/111-un-dossier-non-una-richiesta.mp4`<br>In banca con un dossier di cinque documenti | 37:15,8 (video fino a 37:06,6, poi immagine ferma) | «Il consiglio principale è quello di presentarsi con un dossier, non con una richiesta.» |  |
| **37:16,0**<br>00:37:16:00 | `mp4/112-due-regole-con-la-banca.mp4`<br>Due regole: la forma tecnica giusta, e niente sorprese | 37:53,0 (video fino a 37:34,0, poi immagine ferma) | «E poi andare avanti con due regole.» |  |
| **38:00,0**<br>00:38:00:00 | `mp4/113-domanda-alessandra.mp4`<br>La domanda di Alessandra, da Roma | 38:10,5 | «Quali sono le azioni da compiere in modo da avere sempre un rating positivo?» (38:05,0) |  |
| **38:11,4**<br>00:38:11:10 | `mp4/114-il-rating-si-costruisce-ogni-mese.mp4`<br>Il rating si costruisce ogni mese: tre tipi di azioni | 39:19,0 (video fino a 38:29,4, poi immagine ferma) | «Il rating non si costruisce una volta all’anno con il bilancio, ma si costruisce ogni mese…» |  |

**Da 39:19,6 alla fine:** Falso avvio dell’ultima domanda (Valentino): è rifatta per intero all’inizio del quinto video.

### Video 5 · `2026-12-07 17-11-18.mp4`

Ultima domanda, conclusione e saluti · dura 04:53,5 · sul video unito comincia a 1:51:11

| Entra | Grafica | Esce | Sulla frase | Note |
|---|---|---|---|---|
| **00:10,0**<br>00:00:10:00 | `mp4/115-domanda-valentino.mp4`<br>La domanda di Valentino, da Palau | 00:25,0 (video fino a 00:20,5, poi immagine ferma) | «Valentino, dalla bellissima Palau, ci chiede…» (00:11,0) |  |
| **01:01,5**<br>00:01:01:13 | `mp4/116-un-biglietto-da-visita-decisivo.mp4`<br>La società in crescita che va in banca con tutto il pacchetto | 02:02,0 (video fino a 01:21,5, poi immagine ferma) | «Immaginiamo una società che nel 2024 ha fatto 3 milioni di fatturato, nel 2025 4 milioni, 4 milioni e mezzo…» |  |
| **02:29,5**<br>00:02:29:13 | `mp4/117-conclusione.mp4`<br>Conclusione · Le idee da portarsi a casa | 02:38,0 | «…prima di salutarci vi chiedo uno sforzo di sintesi…» |  |
| **02:44,8**<br>00:02:44:20 | `mp4/118-the-future-is-unwritten.mp4`<br>Joe Strummer: «The future is unwritten» | 03:30,0 (video fino a 02:59,8, poi immagine ferma) | «…mi viene in mente un grande cantante, uno dei miei idoli, che diceva che il futuro non è scritto…» | Il relatore non fa il nome né cita la frase in inglese: la scheda li aggiunge. |
| **03:36,1**<br>00:03:36:03 | `mp4/120-idea-1-compra-il-futuro.mp4`<br>Idea 1 · La banca compra il futuro, ma lo misura sul passato | 03:43,6 (tagliata) | «La prima è che la banca compra il futuro, ma lo misura sul passato.» (03:36,9) | In alternativa alle tre schede singole: la 119 a 03:36,4, che le mostra tutte e tre con questi stessi tempi. |
| **03:43,7**<br>00:03:43:18 | `mp4/121-idea-2-li-rende-credibili-sintesi.mp4`<br>Idea 2 · La revisione non cambia i numeri: li rende credibili | 03:52,2 (tagliata) | «La seconda è che la revisione non cambia i numeri, li rende credibili…» (03:44,5) |  |
| **03:52,3**<br>00:03:52:08 | `mp4/122-idea-3-prima-della-cassa.mp4`<br>Idea 3 · Il tempo finisce prima della cassa | 04:02,3 | «La terza ed ultima: il tempo finisce prima della cassa.» (03:53,1) |  |
| **04:47,9**<br>00:04:47:22 | `mp4/123-grazie.mp4`<br>Grazie · La scheda di chiusura | 04:57,9 | «Grazie a tutti e buona serata.» | Il video finisce a 04:53: la scheda prosegue da sola come cartello di chiusura. |

## Passaggi senza grafica

Punti della registrazione che nel copione non c’erano (o erano diversi) e per i quali una scheda nuova starebbe bene.

| Video | Minuto | Che cosa si dice | Scheda possibile |
|---|---|---|---|
| 2 | 00:51,1 | «…abbiamo un articolo del codice civile che è il 2086, secondo comma…» | Art. 2086 c.c.: assetti adeguati alla natura e alla dimensione dell’impresa |
| 4 | 15:25,6 | «…la statistica che dice che le società soggette a revisione e a organi di controllo falliscono di meno…» | Chi ha un controllo fallisce di meno |
| 4 | 30:40,0 | La risposta di Pizzutelli sulle garanzie personali (fino a 31:40) | Le garanzie personali: facili da dare, difficili da farsi restituire |

## Grafiche da non usare

Nella registrazione il passaggio corrispondente non c’è: i relatori lo hanno saltato o detto in un altro modo.

- `019-separare-le-funzioni` · Separare le funzioni è la base degli adeguati assetti
- `022-flussi-di-cassa-prospettici` · I flussi di cassa prospettici: la gestione caratteristica deve pagare anche il resto
- `078-i-soci-devono-decidere` · Se il patrimonio è eroso, i soci devono decidere
- `079-una-perdita-senza-un-programma` · La banca non accetta una perdita senza un programma
- `082-come-leggere-un-offerta` · In un’offerta di revisione, guardare tre cose
- `083-benefici-misurabili` · I benefici misurabili: diretti, organizzativi, sul credito
- `084-che-cosa-non-promettere` · Che cosa non sarebbe corretto promettere
- `085-li-rende-credibili` · La revisione non cambia i numeri: li rende credibili
- `100-il-compito-per-questa-settimana` · Il compito per questa settimana: i tre parametri dell’art. 2477
