# Servizio email dell'Area riservata

Questa piccola funzione invia le email di impostazione/reimpostazione password
dell'area riservata **da un server di posta autenticato sul dominio dello studio** (oggi Brevo), con:

- mittente `noreply@nextgenerationbusiness.it` (firma Revilaw S.p.A.);
- testo in italiano, firmato;
- link di conferma **sul dominio nextgenerationbusiness.it** (non più `firebaseapp.com`).

Così le email superano i filtri antispam e risultano inviate da voi.

Si ospita gratis su **Vercel**. Nessuna password finisce nel codice: tutto sta
nelle variabili d'ambiente di Vercel.

---

## 1. L'account Vercel

1. Vai su https://vercel.com e registrati con GitHub (l'account `amissori-coder`).
2. **Il progetto gira sul piano Pro**, e non è un dettaglio contabile. Il piano
   Hobby vieta l'uso commerciale, ammette **12 funzioni** per rilascio e fa
   girare i lavori programmati **una volta al giorno**. Tutti e tre i vincoli
   hanno lasciato tracce nel codice: sono segnalate qui sotto, una per una.

## 2. Genera la chiave di servizio Firebase

Serve per generare i link di reimpostazione password.

1. Console Firebase → **Impostazioni progetto** (ingranaggio) → scheda **Account di servizio**.
2. Premi **Genera nuova chiave privata** → scarica il file JSON.
3. Tienilo da parte: NON va messo nel repository. Il contenuto lo incollerai in una variabile su Vercel (passo 4).

## 3. Importa il progetto su Vercel

1. Su Vercel: **Add New… → Project** → importa il repository `LandingVerona`.
2. In **Root Directory** scegli la cartella **`email-service`** (importante: non la radice).
3. Framework preset: **Other**. Lascia i comandi di build vuoti.
4. Prima di premere Deploy, apri **Environment Variables** e aggiungi quelle del passo 4.

## 4. Variabili d'ambiente (su Vercel)

| Nome | Valore |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | la chiave del passo 2, **in base64** (vedi nota qui sotto) |
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `587` |
| `SMTP_USER` | il **login SMTP di Brevo** (del tipo `xxxxxxx@smtp-brevo.com`) |
| `SMTP_PASS` | la **chiave SMTP di Brevo** (non la password con cui si accede al sito) |
| `SMTP_FROM_NAME` | `Revilaw S.p.A.` |
| `SMTP_FROM_EMAIL` | `noreply@nextgenerationbusiness.it` |
| `APP_BASE_URL` | `https://nextgenerationbusiness.it` |
| `ALLOWED_ORIGIN` | `https://nextgenerationbusiness.it` |
| `PRESENZA_NAPOLI_CHIAVE` | la chiave stampata nel QR del cartello al desk (lettere e numeri, 12-20 caratteri): **la stessa** con cui si genera il cartello, vedi "Accredito dal QR al desk" |
| `DOMANDE_DESTINATARI` | *(facoltativa)* a chi arrivano le domande del modulo `/contatti/` e le richieste di check-up dalle pagine dei temi, indirizzi separati da virgola. Senza: `info@nextgenerationbusiness.it`. Vedi "Domande dal sito" |
| `BANDI_DESTINATARI` | *(facoltativa)* chi segue i bandi, indirizzi separati da virgola: riceve le richieste di informazioni dell'area `/bandi/`, il resoconto di ogni aggiornamento della newsletter dei bandi e le risposte degli iscritti. Senza: `a.missori@emvas.tax` e `dott.venturasara@gmail.com`. Vedi "Richieste dall'area bandi" e "Newsletter dei bandi" |
| `RADAR_SMISTA` | *(facoltativa)* chi **smista** le richieste del Radar Bandi: l'unico a cui arriva una richiesta nuova e l'unico che la vede finche' non decide se riservarla a se' o condividerla. Un solo indirizzo, quello con cui entra nell'area (deve essere un amministratore). Senza: il titolare (`a.missori@emvas.tax`). Vedi "Lo smistamento" |
| `CONFERMA_RISPONDI_A` | *(facoltativa)* l'indirizzo a cui va "Rispondi" sulla mail di conferma dell'iscrizione. Senza: `info@nextgenerationbusiness.it` |
| `PROMEMORIA_SECONDA_PERSONA` | *(facoltativa)* `no` spegne la mail "l'invito vale per due persone" (per esempio a sala piena). Senza: accesa. Vedi "L'invito vale per due persone" |
| `SOLLECITO_FROM_EMAIL` | *(facoltativa)* il mittente del sollecito personale della conferma email (a un'ora dalla mail non cliccata). Senza: `revilaw@nextgenerationbusiness.it` (il dominio autenticato su Brevo: `revilaw.it` non lo e'). **Deve essere un mittente verificato su Brevo** o di un dominio autenticato: il giro lo controlla prima di spedire. Vedi "Il sollecito personale" |
| `SOLLECITO_FROM_NAME` | *(facoltativa)* il nome del mittente del sollecito. Senza: `Andrea Missori - Revilaw` |
| `SOLLECITO_RISPONDI_A` | *(facoltativa)* a chi torna "Rispondi" sul sollecito. Senza: `andreamissori@revilaw.it` |
| `SOLLECITO_CCN` | *(facoltativa)* chi riceve il sollecito in copia nascosta. Senza: `andreamissori@revilaw.it`; `no` per nessuno |
| `SOLLECITO_PEC` | *(facoltativa)* `no` spegne la PEC di sollecito del giorno dopo (vedi "La PEC di sollecito"). Senza: accesa, se il canale PEC e' configurato (`PEC_SMTP_*`) |
| `SOLLECITO_CONFERMA` | *(facoltativa)* `no` spegne il sollecito personale; resta il promemoria del giorno dopo. Senza: acceso |
| `CHECKUP_MAX_GIORNO` | *(facoltativa)* quanti avvisi delle richieste di check-up dalle pagine dei temi possono partire in tutto in un giorno (intero positivo). Senza: `40`. Vedi "Le richieste di check-up dalle pagine dei temi" |

> **Il server di posta e' Brevo, non piu' Aruba (dal 21/07/2026).** Aruba aveva
> bloccato gli invii con un `525 5.7.13` (protezione anti-abuso della casella:
> non e' fatta per mandare decine di email in sequenza). Da allora TUTTO esce da
> Brevo: attivazioni e reimpostazioni password, Comunicazioni, inviti ai
> questionari e newsletter. La casella Aruba continua a **ricevere** la posta
> normalmente, e il mittente che i destinatari vedono resta
> `noreply@nextgenerationbusiness.it`: il login `...@smtp-brevo.com` serve solo
> ad autenticarsi.
>
> Conseguenza da tenere a mente: **un solo account Brevo regge tutte le email
> dello studio**. Il monte invii del piano e' condiviso, e una sospensione
> dell'account fermerebbe anche le email con cui le persone entrano nell'area
> riservata.

### Inviti alle aziende (sezione Eventi)

Nella sezione Eventi si carica un elenco di aziende **non ancora iscritte** e
si manda l'invito. L'invito puo' partire su due canali, scelti al momento
dell'invio.

**Canale normale: email ordinaria da Brevo.** Funziona **senza aggiungere
niente**: usa le variabili `SMTP_*` gia' presenti qui sopra. Ogni messaggio
porta il collegamento di disiscrizione e le intestazioni `List-Unsubscribe`,
e chi si e' gia' disiscritto viene saltato (stesso elenco della newsletter).

**Gli iscritti di un altro evento.** Dalla finestra "Carica l'elenco"
("Oppure: gli iscritti di un altro evento") si aggiungono all'elenco le
persone iscritte a un altro evento, per esempio gli iscritti di Milano al
webinar. Prima di aggiungerle l'area riservata (`righeDaIscritti` in
`area-riservata/app.js`) lascia fuori, e mostra con il perche', **chi c'e'
gia' nell'evento a cui le si invita**: chi e' gia' iscritto (stessa email o
stesso cellulare) e chi l'invito l'ha gia' avuto o lo avra' dall'elenco, al
suo indirizzo o alla sua azienda (la PEC dell'invito con cui si e' iscritto,
il codice fiscale o la partita IVA, la ragione sociale). Se una delle letture
non riesce non aggiunge niente. Le schede portano `provenienza` (la colonna
"Evento di provenienza"): la finestra dell'invito propone la lettera scritta
per loro (`invitoIscritti` in `EVENTI_DEF`) e non la ricorda come testo
dell'invito, che resta quello delle aziende. Al momento di spedire il motore
(`iscrittaAllEvento` in `lib/invio-inviti.js`) salta chi nel frattempo si e'
iscritto all'evento con l'indirizzo a cui si sta per scrivere, e segna la
scheda "iscritta": vale per ogni invio, a mano o programmato, e si conta fra
le saltate (`giaIscritte`).

Facoltative, ma **consigliate** per un invio a freddo:

| Nome | Valore |
|---|---|
| `MKT_SMTP_HOST` | `smtp-relay.brevo.com` |
| `MKT_SMTP_PORT` | `587` |
| `MKT_SMTP_USER` | login SMTP di un **secondo** account (o sotto-account) Brevo |
| `MKT_SMTP_PASS` | la chiave SMTP di quell'account |
| `MKT_FROM_EMAIL` | il mittente degli inviti (es. `eventi@nextgenerationbusiness.it`) |
| `MKT_FROM_NAME` | `Next Generation Business` |
| `MKT_REPLY_TO` | dove far arrivare le risposte (se manca, risponde a chi ha premuto invia) |
| `MKT_MAX_LOTTO` | quanti messaggi per chiamata (predefinito 40) |
| `MKT_MAX_ORA` | tetto orario per utente (predefinito 500, quanto il gruppo piu' grande selezionabile) |
| `MKT_PAUSA_MS` | pausa fra un messaggio e il successivo (predefinito 0: il relay ha le sue code) |

> **Perche' un secondo account Brevo.** Come dice la nota qui sopra, un solo
> account Brevo regge oggi TUTTE le email dello studio, comprese quelle con cui
> le persone entrano nell'area riservata. Un invio a freddo porta rimbalzi e
> segnalazioni di spam: se il conto viene sospeso per quelli, si ferma anche
> l'accesso all'area riservata. Con `MKT_SMTP_*` gli inviti viaggiano su un
> conto separato e il danno resta li'. Se le variabili non ci sono, l'invio
> funziona lo stesso dal mittente di sempre.

**Secondo canale: PEC.** Per l'invito formale. La casella dello studio e'
**`revilawngb@pec.it`**: il dominio `pec.it` e' di Aruba (gli MX puntano a
`mx.pec.aruba.it`), quindi host e porte predefiniti nel codice sono gia' quelli
giusti e **le sole variabili davvero necessarie sono tre**:
`PEC_SMTP_USER`, `PEC_SMTP_PASS`, `PEC_FROM_EMAIL`. Finche' le variabili mancano,
il canale resta spento nell'area riservata e il servizio **si rifiuta di
spedire**: l'elenco si puo' comunque caricare e preparare.

| Nome | Valore |
|---|---|
| `PEC_SMTP_USER` | `revilawngb@pec.it` |
| `PEC_SMTP_PASS` | la password di quella casella (vedi la nota sulla verifica in due passaggi) |
| `PEC_FROM_EMAIL` | `revilawngb@pec.it` (lo stesso: il gestore rifiuta qualunque altro mittente) |
| `PEC_FROM_NAME` | `Revilaw S.p.A.` |
| `PEC_REPLY_TO` | **da lasciare vuota** se le risposte si vogliono leggere nell'area riservata (vedi la nota) |
| `PEC_SMTP_HOST` | `smtps.pec.aruba.it` — **si puo' omettere**, e' il predefinito |
| `PEC_SMTP_PORT` | `465` — si puo' omettere |
| `PEC_MAX_LOTTO` | quante PEC per chiamata (predefinito 15) |
| `PEC_MAX_ORA` | tetto di PEC all'ora per utente (predefinito 250, quanto il gruppo piu' grande selezionabile) |
| `PEC_PAUSA_MS` | pausa fra una PEC e la successiva (predefinito 1500) |

#### Invii programmati: quando l'elenco e' lungo

L'invio a mano lo guida il browser: si preme Invia e i gruppi partono finche'
la finestra resta aperta. Su qualche centinaio di aziende va benissimo; su
cinquemila no, perche' nessuno tiene aperta una finestra per otto ore e il
tetto orario qui sopra si esaurisce nel primo quarto d'ora.

Per quel caso, nella finestra dell'invito c'e' **"Programmato: lo manda avanti
il servizio"**. Non spedisce niente: mette in coda, e a spedire e' il lavoro
programmato `/api/invii-programmati`, che gira **ogni dieci minuti** e a ogni
giro fa partire quanti messaggi il RITMO concede in quel momento.

I ritmi proposti (`lib/ritmi-invito.js`, gemello della costante `INV_RITMI`
nell'area riservata):

| Canale | Predefinito | Altri |
|---|---|---|
| PEC | **250 ogni 90 minuti** | 250/ora, 100/ora, 50/ora |
| Email ordinaria | **1.000 ogni ora** | 500/ora, 250/ora, 100/ora |

Due cose che vale la pena sapere prima di guardare i numeri.

- **Il ritmo non e' il tetto orario per utente.** `PEC_MAX_ORA` e
  `MKT_MAX_ORA` frenano l'invio *a mano*: sono la protezione contro l'invio
  partito per sbaglio da una finestra aperta. Sul programmato non valgono, e
  non e' una scappatoia: il freno li' e' il ritmo, scritto sulla
  programmazione e verificato a ogni giro. E' anche il motivo per cui si
  possono chiedere 1.000 email l'ora mentre `MKT_MAX_ORA` resta 500.
- **Il ritmo si spalma sui giri, non esce tutto insieme.** Mille email
  all'ora, con il cron ogni dieci minuti, vogliono dire circa 250 per giro e
  non mille nei primi quattro minuti seguiti da cinquantasei di silenzio:
  quel secondo profilo e' esattamente quello che i filtri antispam cercano.

Variabili facoltative:

| Nome | Valore |
|---|---|
| `INVITI_PASSO_CRON_MIN` | ogni quanti minuti gira il lavoro (predefinito 10). **Va tenuta uguale alla pianificazione in `vercel.json`**: serve a calcolare quanti messaggi far partire per giro |
| `PEC_MAX_RITMO` | il massimo accettato per finestra sulla PEC (predefinito 500) |
| `MKT_MAX_RITMO` | lo stesso sull'email ordinaria (predefinito 2000) |

Una programmazione sola per elenco, garantita dall'identificativo del
documento (`evento~campagna`): due programmazioni sulla stessa lista
scriverebbero alle stesse aziende senza saperlo l'una dell'altra. Si mette in
pausa, si riprende e si annulla dal riquadro in cima all'elenco delle aziende,
dove si vede anche a che punto e' e fra quanto riparte.

**Tre doppioni che non possono succedere**, ed e' bene sapere perche':

- *ripassare l'elenco* non rispedisce, perche' l'esito vive sulla scheda
  dell'azienda: chi ha gia' ricevuto viene saltato. Su un rinvio (quello che
  in finestra si chiede con "manda una seconda volta") il segno e'
  `invio.prog`, che vale "gia' servita **da questa corsa**". Non "da questo
  elenco": l'identificativo del documento e' `evento~campagna`, sempre lo
  stesso, quindi ogni programmazione porta con se' una chiave di corsa e il
  timbro identifica l'invio. Senza, il secondo invio di ogni campagna - il
  sollecito - avrebbe trovato il proprio timbro gia' scritto dal primo e
  sarebbe finito senza spedire a nessuno;
- *il servizio muore fra la consegna al server di posta e la riga che la
  registra*: prima di spedire si lascia un timbro sulla scheda e lo si toglie
  subito dopo. Un timbro sopravvissuto e vecchio vuol dire "esito ignoto", e
  quella scheda **non si ritenta**: passa in "Con errore" con scritto perche',
  dove una persona decide. Una copia in meno e' meglio di una in piu' - e su
  una PEC, che si paga e non si richiama, non e' un modo di dire.
  `INCERTO_DOPO_MS` sta sempre **sopra** il passo del cron (25 minuti contro
  10): con i due numeri uguali, il giro seguente trovava il timbro sempre piu'
  giovane della soglia e quella scheda non finiva mai sotto gli occhi di
  nessuno;
- *il lavoro automatico e "Invia" premuto a mano nello stesso minuto*. Il
  lucchetto della programmazione esclude due giri fra loro, non un giro e una
  persona - e l'area riservata lascia Invia premibile apposta. Percio' la
  scheda si prende in una **transazione**: dentro c'e' tutto quello che decide
  se spedire (compreso il timbro), fuori restano solo le cose lente. Senza,
  fra la lettura e il timbro passavano decine di millisecondi, e in quella
  finestra ci passavano tutti e due.

**Il secondo invio a chi non si e' iscritto.** Nella finestra delle aziende da
invitare, scheda "Inviate", il pulsante **"Secondo invio a chi non si e'
iscritto (N)"** riapre l'invio gia' pronto per le aziende che l'invito l'hanno
ricevuto e da allora non si sono fatte vive. Fuori restano quelle che:
- si sono iscritte col codice;
- hanno risposto alla PEC;
- hanno chiesto di essere contattate;
- hanno la PEC non arrivata o un errore;
- sono state escluse o si sono disiscritte;
- **il secondo invio l'hanno gia' avuto**.

Il messaggio e' **identico al primo**: stesso oggetto, stesso testo, stessa
versione e **lo stesso codice** di ogni azienda (il motore tiene quello gia'
assegnato, o quello scritto sul primo invio se la scheda e' stata spostata su
un indirizzo nuovo). Ognuna lo riceve **sul canale del primo invio**: si sceglie
quale gruppo parte (PEC o email) e l'altro con un secondo passaggio. Si
spedisce a mano o programmato, come un invio normale. Come funziona:
- **Dove sta il testo.** Gli inviti *nuovi*, a mano o programmati, portano anche
  il testo com'e' scritto nella finestra, con la versione. Il servizio lo
  ricorda su `meta/testoInvito-<evento>~<campagna>` (`ricordaTesto` in
  `lib/programmazione-inviti.js`) **solo quando qualcosa e' partito davvero**:
  dopo un invio a mano con messaggi spediti, e nel giro della programmazione
  dopo un lotto spedito. Una programmazione annullata, un invio tutto saltato
  o fermato dal tetto non lo cambiano. Torna con la prima pagina dell'elenco
  (`testoInvito`).
- **Cosa non lo cambia.** I rinvii ("manda una seconda volta") e i secondi
  invii non lo sovrascrivono.
- **Testo non salvato.** Se manca (inviti partiti prima di questa funzione),
  la finestra lo dice e propone il testo attuale.
- **Il controllo di chi lo riceve.** L'invio porta `soloNonIscritte: true`, che
  per il servizio vale anche `forza`. Il motore (`fuoriDalSecondoInvio` in
  `lib/invio-inviti.js`) **ricontrolla ogni scheda** nella transazione prima di
  spedire, anche nel lavoro programmato. Salta chi si e' iscritta o ha
  risposto nel frattempo, chi non e' piu' "inviata", chi ha la PEC non
  arrivata, chi era stata invitata su un altro canale e chi ha gia'
  `secondoInvio`.
- **Una volta sola.** `secondoInvio` (`{ quando, canale, prog }`) si scrive
  sulla scheda a ogni secondo invio riuscito, fuori da `invio`. Riprendere un
  invio fermato dal tetto orario o da "Ferma", ripremere il pulsante o fare il
  passaggio sull'altro canale non manda mai una terza copia. Il pulsante conta
  solo le aziende ancora da sollecitare e accanto dice quante lo sono gia'.
- **Un indirizzo corretto non cambia niente.** Con "Modifica" su PEC o email la
  scheda passa a un identificativo nuovo, e si porta dietro quello che e'
  dell'azienda: codice, `secondoInvio`, ricevute e risposte. Il codice in
  `codiciInvito` viene spostato sulla scheda nuova, cosi' l'iscrizione col
  codice la ritrova e la segna "iscritta". Per le schede spostate prima di
  questa correzione ci pensa il secondo invio, che ripete il codice scritto sul
  primo invio e lo rimette sulla scheda viva.

Un'ultima cosa che vale la pena sapere: il ritmo scritto a video e' una
promessa che regge finche' il server di posta risponde in fretta. Se una
sendMail comincia a costare tre secondi invece di uno, in un giro escono meta'
messaggi e in un'ora ne escono molti meno di quelli promessi. Quando succede,
il servizio lo **scrive nel riquadro** ("il server di posta sta rispondendo
lentamente: in questo giro sono partiti N messaggi degli M che il ritmo
concedeva") invece di lasciar contare i giorni sul calendario.

Le prove stanno in `prove/inviti-programmati.prove.js` e si lanciano con
`node prove/inviti-programmati.prove.js`: non richiedono niente di installato.
Coprono il ritmo e la finestra scorrevole, i tre doppioni qui sopra (compresi
il sollecito e i due invii in parallelo), il secondo invio a chi non si e'
iscritto (chi resta fuori, il canale del primo invio, lo stesso codice anche
su una scheda spostata, una volta sola anche riprendendo, il testo ricordato
solo dopo un invio vero, l'iscrizione arrivata dopo la programmazione),
l'elenco piu' lungo della finestra
di lettura dei lotti, la rotazione fra programmazioni, e l'invio a mano dopo
l'estrazione del motore.

> **Dipendenza aggiunta: `imapflow`** (licenza MIT, usabile in un prodotto
> chiuso). Attenzione se un domani si tocca la versione: imapflow e' stato
> AGPL-3.0 dalla 1.0.28 alla 1.0.63 ed e' MIT dalla 1.0.65 in poi, quindi non
> va mai fissato un intervallo che possa risolversi sotto quella versione. Il
> `package-lock.json` e' nel repository apposta: senza, ogni deploy
> reinstallerebbe l'ultima versione pubblicata, licenza compresa.
>
> > **Perche' la PEC non passa da Brevo.** Una PEC ha valore legale solo se parte
> da una casella PEC attraverso l'SMTP del gestore accreditato: e' il gestore a
> produrre la ricevuta di accettazione e quella di consegna. Brevo non e' un
> gestore PEC, quindi da li' uscirebbe posta ordinaria, senza ricevute, e
> diverse caselle PEC aziendali sono impostate per rifiutarla. Per questo il
> canale PEC ha credenziali sue (`lib/canali-invito.js`).
>
> **Le ricevute** (accettazione e consegna) arrivano nella casella PEC, non
> qui: l'area riservata registra la presa in carico da parte del gestore e
> l'eventuale rifiuto, non la consegna finale.

> **Dove sta il codice degli inviti.** Non in un endpoint suo:
> `lib/aziende-invito.js`, con `api/presenze.js` che gli devia le richieste
> che portano `sezione: "aziende"`. Il motivo era il tetto di **12 funzioni
> serverless per rilascio** del piano Hobby, che qui era gia' raggiunto: la
> tredicesima faceva fallire la distribuzione con *"No more than 12 Serverless
> Functions can be added to a Deployment on the Hobby plan"*. Le librerie in
> `lib/` non contano, quindi tutto il lavoro sta li'.
>
> **Sul piano Pro quel tetto non c'e' piu'** (si sta abbondantemente sotto il
> limite del piano), quindi oggi questa e' una scelta e non una costrizione:
> si puo' riportare fuori come endpoint suo, e guadagnarci log ed errori
> separati invece che mescolati a quelli delle presenze. Non e' una modifica
> a costo zero - cambia l'indirizzo che chiama l'area riservata - quindi va
> fatta lasciando per un po' anche la vecchia deviazione, non tagliando netto.

> **Il modulo si carica solo quando serve, e non e' un dettaglio.**
> `api/presenze.js` chiede `require('../lib/aziende-invito')` **dentro** il
> ramo che gestisce `sezione: "aziende"`, e `lib/lettore-pec.js` carica
> `imapflow` solo quando apre davvero la casella. Con i `require` in cima
> succedeva questo: `imapflow` si tira dietro `pino` e `thread-stream`
> (quest'ultimo dichiara `node >= 20`), e se una di quelle librerie non parte
> sul runtime non muore la sezione aziende, muore **tutto** `presenze.js` —
> prima di scrivere le intestazioni CORS. Il browser non riceve una risposta
> con i permessi, quindi `fetch` **solleva** invece di tornare un errore, e
> l'area riservata puo' solo dire *"Servizio non raggiungibile"*: nessun
> codice, nessun messaggio, e presenze e cancellazioni giu' insieme a una
> libreria di posta che magari non si usa nemmeno. La distribuzione, intanto,
> risultava riuscita: il guasto era all'invocazione, non alla compilazione.
> Per lo stesso motivo `package.json` fissa `engines.node` a `22.x`, cosi'
> il runtime soddisfa quel `node >= 20` invece di dipendere dal valore
> predefinito del progetto Vercel.

### Ricevute PEC: consegne, errori e risposte

Dopo un invio PEC il gestore risponde nella casella del mittente (accettazione,
avvenuta consegna, mancata consegna) e li' arrivano anche le risposte delle
aziende. Il servizio legge quella casella in **IMAP, in sola lettura**, e
riporta gli esiti sulla scheda di ciascuna azienda: nell'area riservata compare
la colonna **Ricevute PEC** con "Consegnata", "NON consegnata" e il motivo
scritto dal gestore, "Consegna in dubbio", "Ha risposto".

| Nome | Valore |
|---|---|
| `PEC_IMAP_HOST` | `imaps.pec.aruba.it` — **si puo' omettere**, e' il predefinito |
| `PEC_IMAP_PORT` | `993` — si puo' omettere |
| `PEC_IMAP_USER` | si puo' **omettere**: senza, usa `PEC_SMTP_USER` (`revilawngb@pec.it`) |
| `PEC_IMAP_PASS` | si puo' **omettere**: senza, usa `PEC_SMTP_PASS`. Da riempire solo se la casella ha una password dedicata ai programmi di posta diversa da quella dell'invio |
| `PEC_IMAP_CARTELLA` | `INBOX` (predefinito). Da cambiare solo se un filtro sposta le ricevute altrove: quello che il lettore non vede, non esiste |
| `PEC_LETTORE_MAX` | quanti messaggi per giro (predefinito 40) |
| `PEC_LETTORE_RECUPERO` | quanti messaggi guardare all'indietro alla prima accensione (predefinito 200) |
| `PEC_CRON_SECRET` | **di norma non serve**: solo per guidare il controllo da uno scheduler ESTERNO al posto del cron di Vercel (vedi sotto) |
| `PEC_RISPOSTE_DESTINATARI` | **si puo' omettere**: a chi arrivano per email le risposte delle aziende alla PEC (indirizzi separati da virgola). Senza, solo ad `andreamissori@revilaw.it` |

> **La password che scade: e' il punto piu' fragile di tutto l'impianto.** Con
> la verifica in due passaggi attiva sulla casella PEC (obbligatoria nel
> percorso verso la PEC europea), i programmi di posta non possono piu' usare
> la password principale: serve la **password dedicata ai programmi di posta**,
> che Aruba fa generare dalla webmail e che **scade ogni sei mesi**. Quando
> scade il lettore smette di funzionare. Per questo: dopo tre rifiuti di
> password consecutivi il lettore **si ferma da solo** invece di ribattere (un
> login sbagliato ripetuto fa scattare le protezioni del gestore, e quelle
> bloccherebbero anche l'INVIO delle PEC), e nell'area riservata compare un
> riquadro rosso che dice esattamente cosa e' successo. Conviene annotarsi la
> scadenza da qualche parte.

> **Come si aggiorna: da solo, ogni quarto d'ora.** Sul piano Pro il lettore
> ha un lavoro programmato suo (`/api/presenze` in `vercel.json`, `*/15`), e
> ricevute, errori e risposte compaiono senza che nessuno prema niente. Il
> pulsante **"Controlla le ricevute"** nella finestra delle aziende resta e
> serve ancora: legge la casella *adesso*, quando si e' appena spedito e non
> si vuole aspettare.
>
> Prima non era cosi': sul piano Hobby i cron girano **una volta al giorno**,
> che per una PEC e' inutile, e il controllo era solo manuale.
>
> Il giro automatico si riconosce dal segreto nell'intestazione
> `Authorization: Bearer <segreto>`, in **GET**. Ne valgono due, e la
> differenza conta:
>
> - `CRON_SECRET` — lo mette **Vercel da se'** quando fa partire i lavori di
>   `vercel.json`. Non esce mai da Vercel. E' quello in uso normalmente.
> - `PEC_CRON_SECRET` — **dedicato** a questo solo giro, da consegnare a uno
>   scheduler **esterno** (per esempio un workflow GitHub Actions) se un
>   domani si volesse guidarlo da fuori: cio' che si da' fuori deve poter fare
>   una cosa sola. Oggi non serve impostarlo.

> **`PEC_REPLY_TO`: attenzione, decide DOVE finiscono le risposte.**
> Lasciata vuota (consigliato) la risposta dell'azienda torna alla casella
> `revilawngb@pec.it`, cioe' proprio dove il lettore va a prenderla: e' cosi'
> che compare sulla scheda dell'azienda e si legge nell'area riservata.
> Impostandola, le risposte vengono dirottate su quella casella ordinaria e
> **spariscono dall'area riservata**, perche' il lettore guarda solo la PEC.
> Ha senso solo se si preferisce gestirle a mano dalla posta di sempre.
>
> Sul canale email ordinaria e' l'opposto: li' non c'e' nessun lettore, quindi
> se `MKT_REPLY_TO` non c'e' la risposta va a chi ha premuto invia.

> **Ricevute e risposte si leggono dall'area riservata.** Nella colonna
> Ricevute PEC la pastiglia dell'esito e il "Ha risposto il..." sono
> cliccabili: si apre la finestra con l'elenco dei messaggi di quell'azienda
> (accettazione, consegna, avvisi, risposte) e il testo di quello scelto.
>
> Il testo **non viene copiato su Firestore**: si va a prenderlo nella casella
> nel momento in cui qualcuno lo apre. Sulla scheda restano solo le coordinate
> (quale messaggio, di che tipo, quando), poche decine di byte. Il motivo e'
> che quella casella e' la PEC dello studio: contiene corrispondenza, e
> copiarne il testo in un archivio di marketing - che finisce anche nei backup
> notturni - vorrebbe dire conservare per sempre dati che nessuno ha chiesto.
> Per la stessa ragione il contenuto lo vedono solo amministratore, equity e
> founding partner, e il servizio accetta di leggere **solo** un messaggio
> gia' collegato alla scheda che si sta guardando: senza quel controllo
> l'endpoint diventerebbe "leggimi qualunque messaggio della PEC dello studio".

> **Le risposte arrivano anche per email.** Quando un'azienda risponde alla
> PEC dell'invito (o della sponsorizzazione), oltre a comparire sulla scheda la
> risposta parte con un'**email ordinaria** agli organizzatori
> (`lib/inoltro-risposte-pec.js`): azienda, mittente, ora, oggetto, codice
> invito, il **testo del messaggio** (quello scritto dall'azienda, dentro la
> busta PEC: solo testo, solo HTML o tutti e due) e i suoi **allegati** fino a
> circa 4 MB in tutto; quelli che non ci stanno sono elencati e restano nella
> casella. Destinatario: solo `andreamissori@revilaw.it` (non gli
> organizzatori del riepilogo), a meno che `PEC_RISPOSTE_DESTINATARI` indichi
> un elenco diverso.
>
> Le **risposte automatiche** ("fuori sede", "risposta automatica", o con
> l'intestazione `Auto-Submitted` dentro la busta) non si inoltrano e non
> segnano "ha risposto", ma restano elencate sulla scheda e si possono aprire.
>
> Come funziona: il lettore, quando riconosce una risposta, la mette in coda
> (`pecInoltri`, una riga per messaggio con chiave il suo Message-ID: riletto
> due volte resta una riga sola); a fine giro, con la casella ancora aperta,
> l'inoltro legge il testo e spedisce. Quindi arriva entro un quarto d'ora, o
> subito con "Controlla le ricevute". Se la coda non si scrive, il messaggio
> non si segna come letto e si rilegge al giro dopo (dopo tre giri falliti e
> almeno un'ora si va avanti, per non fermare le ricevute, e l'area riservata
> lo dice). Se la **posta non parte** si riprova dopo 10 minuti, poi 20,
> 40... fino a 6 ore fra un tentativo e l'altro: i tentativi si contano nel
> tempo, quindi premere "Controlla le ricevute" durante un guasto non li
> consuma. Dopo poco piu' di un giorno (dieci tentativi) si smette, e il
> riquadro della casella PEC nell'area riservata dice, per una settimana,
> quali risposte di quell'evento non sono partite. Se il server di posta
> rifiuta proprio quel messaggio quando lo riceve (un allegato), o la
> spedizione non finisce in tempo, si rispedisce senza allegati; una password
> sbagliata o un guasto no. Se la casella cade mentre si legge un messaggio
> non si consuma il tentativo, ma alla terza volta il messaggio parte senza
> testo invece di bloccare gli altri; se la casella rifiuta proprio quel
> messaggio, all'ultimo tentativo parte senza testo. "Elimina" toglie anche
> i riferimenti PEC dei primi invii. Se la cartella e' stata rigenerata, il messaggio si ritrova dal suo
> Message-ID. Nella coda **non c'e' il testo**, solo le coordinate che la
> scheda ha gia', e mittente e oggetto si cancellano appena la mail e'
> partita; le righe seguono la scheda se cambia identificativo ("Modifica") e
> se ne vanno con lei quando la si elimina. Risposte di piu' di un mese fa
> (una casella riletta da capo) non si inoltrano.
>
> "Rispondi" su quella mail non porta mai a una PEC: una casella PEC di norma
> rifiuta la posta non certificata (vedi sotto), e la risposta rimbalzerebbe.
> Porta all'indirizzo da cui l'azienda ha scritto, se non era una PEC, oppure
> all'email ordinaria della scheda; altrimenti la mail dice di rispondere
> dalla casella PEC dello studio.

> **Cosa il lettore non fa.** Non segna niente come letto, non sposta e non
> cancella: quella casella e' l'archivio con valore legale, e il segno "letto"
> e' condiviso con la webmail. Non verifica la firma S/MIME con cui il gestore
> sigilla le ricevute: per un cruscotto interno va bene, ma la prova in una
> contestazione resta il messaggio nella casella, non la riga sullo schermo.
> Nell'area riservata gli allegati delle risposte sono solo elencati: il file
> si apre dalla casella (o dall'email di inoltro, qui sopra).

> **Le risposte da posta ordinaria non arrivano.** Di predefinito una casella
> PEC Aruba **rifiuta** i messaggi non certificati: se un'azienda risponde
> dalla propria mail normale, quel messaggio non entra proprio, e non e' il
> lettore a perderlo. La ricezione ordinaria si accende dalla webmail Aruba;
> in quel caso quelle risposte compaiono, segnate come non certificate.

> **Lo spazio della casella.** Ogni invio genera almeno un'accettazione e una
> consegna: il volume in casella e' piu' che doppio rispetto a quello spedito.
> A casella piena Aruba continua a ricevere ma **blocca l'uscita**, quindi gli
> inviti successivi non partono. Prima di una campagna grossa conviene
> guardare quanto spazio resta.

Su entrambi i canali si spedisce **un destinatario per messaggio**, a lotti:
un elenco lungo parte in piu' riprese, e l'area riservata tiene il segno e non
rispedisce a chi ha gia' ricevuto.

> **Nota sulla chiave (`FIREBASE_SERVICE_ACCOUNT`).** Il file JSON è su più righe e
> Vercel non lo fa incollare bene nel campo valore. Conviene incollarlo **in base64**
> (una sola riga). Dal tuo PC, in **PowerShell**, esegui — sostituendo il percorso col
> file scaricato al passo 2 — questo comando, che copia la stringa già negli appunti:
>
> ```powershell
> [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\percorso\della\chiave.json")) | Set-Clipboard
> ```
>
> Poi incolla (Ctrl+V) nel campo valore di `FIREBASE_SERVICE_ACCOUNT`. La funzione
> riconosce da sola sia il base64 sia il JSON grezzo. La chiave resta solo su Vercel,
> mai nel repository.

Poi premi **Deploy**.

## 5. Copia l'indirizzo della funzione

A deploy finito, l'indirizzo sarà del tipo:

```
https://<nome-progetto>.vercel.app/api/invia-email
```

Comunicalo: verrà inserito in `area-riservata/firebase-config.js`
(campo `window.RV_EMAIL_SERVICE_URL`). Da quel momento l'app userà questo
servizio per tutte le email di accesso, con mittente e link Revilaw.

---

## Come funziona (in breve)

- L'app chiama `POST /api/invia-email` con `{ email, tipo }`.
- La funzione verifica che l'email sia un **utente abilitato** (collezione `utenti` su Firestore)
  oppure, se una scheda utente non c'e', un **collaboratore esterno attivo del Radar Bandi**
  (`radarEsterni`, vedi piu' sotto): a lui la mail dice che e' stato abilitato a quella sola sezione.
- Genera con Firebase Admin il link di reimpostazione, ne estrae il codice e
  costruisce un link su `nextgenerationbusiness.it/area-riservata/reimposta.html`.
- Invia l'email via il relay SMTP configurato (Brevo, con DKIM del dominio → niente spam).
- La pagina `reimposta.html` fa impostare la nuova password all'utente.

Se `RV_EMAIL_SERVICE_URL` non è configurato, l'app continua a usare l'invio
standard (mittente firebaseapp.com): niente si rompe durante la transizione.

---

## Collaboratori: chi chiama e a nome di chi

L'area riservata ha il profilo **collaboratore**: una scheda in `utenti` con
`ruolo: 'collaboratore'` e `collaboratoreDi: <email di un altro utente>`. Il
collaboratore lavora a nome di quell'utente, con i suoi stessi permessi, e le
sue azioni compaiono a tutti con il nome del riferimento.

Ogni funzione che verifica l'ID token passa poi da
`lib/utente-effettivo.js` (`utenteEffettivo(db, email)`): per un utente normale
restituisce la sua scheda; per un collaboratore restituisce la scheda del suo
**riferimento** (email, dati, ruolo), purche' esista, sia attiva e non sia a
sua volta un collaboratore o un invitato "solo sondaggio". Su quella scheda si
decidono `admin`, `eventi`, `newsletter` e l'appartenenza ai partner; con
quell'indirizzo si firmano le schede (`da`, `daNome`) e si impostano il
Reply-To delle comunicazioni e delle newsletter. Il collaboratore reale resta
nel campo `sessione` (usato per i rate limit e per la mail di prova della
newsletter) e finisce nelle firme come `collab`, nel formato `Nome <email>`
(`firmaCollaboratore(ue)`, lo stesso dell'area riservata), che l'area
riservata mostra soltanto al riferimento. Un collaboratore senza riferimento
valido riceve 403 con il motivo.

**Chi e' amministratore.** Il ruolo `viceadmin` (Vice amministratore) ha gli
stessi poteri del ruolo `admin`, in tutto. Nel servizio il ruolo non si
confronta mai con `'admin'` a mano: si chiede a `eRuoloAdmin(ruolo)`, esportata
dallo stesso `lib/utente-effettivo.js`, che vale per tutti e due. Dove questo
documento dice "amministratore" o "ruolo `admin`" si intende quindi anche il
vice. Come l'amministratore, il vice non puo' fare da riferimento a un
collaboratore. La stessa regola sta nell'app (`eRuoloAdmin` in
`area-riservata/app.js`) e nelle regole Firestore (funzione `admin()` in
`area-riservata/FIREBASE-SETUP.md`); la prova `prove/vice-amministratore.prove.js`
controlla che i tre posti restino allineati.

Non passano dall'helper, di proposito: `/api/invia-email` (attivazione e
recupero password: il collaboratore ha il proprio account e la propria
scheda) e i lavori programmati (`cron-comunicazioni`, `giro-newsletter`),
che non hanno una sessione e prendono Reply-To e firma da `creato.da`, che
l'area riservata scrive gia' con l'email del riferimento (e il collaboratore
in `creato.collab`). Il gruppo dinamico "Utenti abilitati" delle
comunicazioni include anche i collaboratori: hanno una casella propria.

## Comunicazioni (mail composte nell'area riservata)

Oltre a `invia-email`, il progetto include due funzioni per la sezione
**Comunicazioni**:

- `POST /api/invia-comunicazione` — invia una mail composta dall'utente.
  Verifica l'**ID token Firebase** del mittente (solo utenti abilitati possono
  inviare: niente relay aperto), poi invia via il relay SMTP configurato (più destinatari → BCC).
  Usa le stesse variabili d'ambiente già configurate. L'app la richiama tramite
  `window.RV_COMUNICAZIONI_URL` (in `firebase-config.js`).
  **Come arriva a più destinatari** lo sceglie chi scrive, nel compositore
  ("Come arriva ai destinatari"). Senza indicazioni vale l'invio di sempre:
  nessuno vede gli altri (una mail a testa se il testo usa le variabili
  personali, altrimenti un invio solo in BCC). Con `destinatariVisibili: true`
  nel corpo della richiesta parte invece **un'unica mail con tutti gli
  indirizzi nel campo "A"**, così ognuno vede chi l'ha ricevuta e può
  rispondere a tutti; chi scrive è in copia (Cc), a meno che sia già fra i
  destinatari. Vale solo il valore `true` esatto e solo con più di un
  destinatario. Insieme alle variabili personali (`{nome}`, `{cognome}`,
  `{nome_completo}`, `{email}`, `{incarichi}`) la richiesta è respinta con 400,
  prima del rate limit: il testo è uno solo per tutti. Al ruolo Revisore la
  scelta non si applica (i suoi riepiloghi partono come prima). Sulla
  comunicazione salvata la scelta è il campo `destinatariVisibili`, che il
  cron qui sotto rispetta negli invii programmati; lì, se un record avesse sia
  la scelta sia le variabili personali, vincono le variabili (una mail a
  testa), perché non c'è nessuno a cui rispondere di no. La risposta, oltre a
  `inviati` e `falliti`, dice in `modo` com'è partita: `personale` (una mail a
  testa), `singola` (un destinatario solo), `visibile` (unica mail, indirizzi
  in chiaro) o `nascosta` (BCC). L'area riservata lo scrive nello storico
  dell'invio e lo mostra nella finestra "Dettagli" degli Invii effettuati.
  Prove: `node prove/invia-comunicazione.prove.js` (niente da installare).
- `GET /api/cron-comunicazioni` — invii **programmati/periodici**. Vercel la
  richiama **una volta al giorno** (vedi `vercel.json`): invia le comunicazioni
  in stato "programmata" la cui data è arrivata e aggiorna la pianificazione.

## Nuovi accessi abilitati da chi non e' amministratore (`/api/abilita-utente`)

Nell'area riservata gli utenti li gestisce l'amministratore, e le regole
Firestore lasciano scrivere la raccolta `utenti` solo a lui. La sezione **Nuovi
accessi** dell'area da' un potere piccolo e preciso a chi i revisori li conosce:
i **responsabili della qualita'**, gli **equity partner** e i **founding
partner** possono **aggiungere** un utente, e solo con il ruolo `revisore`
(ogni altro ruolo lo assegna l'amministratore). Siccome il browser non puo'
scrivere in `utenti`, la scheda la crea questo servizio, che e' quello che
decide davvero (`lib/abilita-utente.js`).

`POST { idToken, azione }`:

| Azione | Che cosa fa |
|---|---|
| `stato` | dice se chi chiama puo' abilitare (`puo`), a che titolo (`come`) e con quale ruolo |
| `abilita` | con `{ email, ruolo }` crea `utenti/<email>` con il nome preso dalla scheda, `attivo: true`, `creatoDa` (chi ha abilitato) e `delega` (a che titolo: `qualita`, `equity`, `founding`, `amministratore`) |
| `candidati` | l'elenco che mostra la sezione: le persone attive di Aderenti Revilaw con un indirizzo email e senza accesso (con quanti incarichi le citano, senza telefono ne' indirizzo) e gli accessi abilitati da chi chiama. Lo usa l'area quando chi abilita ha a sua volta il ruolo `revisore`: a lui il database non consegna ne' l'anagrafica ne' l'elenco degli utenti |

**Chi puo'.** Equity e founding partner sono qualifiche della scheda in
Aderenti Revilaw (`archivio/persone`, agganciata per email, scheda attiva);
responsabile della qualita' e' chi ha il ruolo di accesso `qualita` oppure la
qualifica sulla scheda. Amministratore, vice e titolare possono sempre. Un
collaboratore no: i poteri sugli utenti non si delegano.

**Che cosa non si puo' fare da qui**, nemmeno per l'amministratore:

- abilitare un indirizzo che non ha una scheda **attiva in Aderenti Revilaw**
  (400): non si abilita un indirizzo scritto a mano. Un revisore nuovo si
  inserisce prima in anagrafica (e negli incarichi), poi gli si da' l'accesso;
- assegnare un ruolo diverso da `revisore` (400): coordinatore, vice e tutti
  gli altri li assegna l'amministratore dalla sezione Utenti;
- toccare un indirizzo che ha gia' una scheda, anche disabilitata (409): chi e'
  stato tolto dall'amministratore non rientra da questa porta, e nessuno si
  cambia il ruolo da solo;
- abilitare piu' di 60 accessi in 24 ore a testa (429; il conteggio sta in
  `meta/abilitazioni`, l'amministratore non ha il freno).

La scheda sola non fa entrare nessuno: l'email per impostare la password parte
poi dall'area riservata, come dalla sezione Utenti (`/api/invia-email`). Dopo
il deploy l'indirizzo e' quello di `invia-email` con `abilita-utente` al posto
del nome (l'area lo ricava da sola da `RV_EMAIL_SERVICE_URL`).

Nelle circolarizzazioni il ruolo `revisore` non cambia niente: ognuno vede
gia' solo gli incarichi in cui compare. Per il resto vedi il capitolo
seguente.

Prove: `node prove/abilita-utente.prove.js`.

## I dati del Revisore (`/api/revisore`)

Chi entra con il ruolo `revisore` deve vedere solo cio' che riguarda i suoi
incarichi. Gli archivi dell'area sono salvati ognuno in un solo documento, e le
regole di Firestore non sanno darne una parte: con le regole di
`area-riservata/firestore.rules` a un revisore il database **non consegna
nessun archivio**, ne' l'elenco degli utenti. I suoi dati glieli prepara questa
porta, che legge gli archivi con la chiave di servizio e gli passa solo quelli
dei suoi incarichi (`lib/revisore.js`; le regole dei nomi sono in
`lib/nomi-incarichi.js`, uguali a quelle dell'app).

`POST { idToken, azione }`:

| Azione | Chi | Che cosa fa |
|---|---|---|
| `dati` | revisore (o suo collaboratore) | torna `archivi`: gli **incarichi** in cui compare la sua scheda di Aderenti Revilaw (team, responsabile dell'incarico o della qualita', referente, coordinatore); l'**anagrafica ridotta** (la sua scheda per intero; dei colleghi dei suoi incarichi nome, email e qualifiche; degli equity partner e dei coordinatori quanto serve per una richiesta di correzione; degli omonimi il solo nome); le **fatture** e i **controlli qualita'** dei suoi incarichi; del **registro** le voci dei suoi incarichi e le sue; le **richieste** di cui e' parte; la sua **firma**. Piu' `miei` (gli id dei suoi incarichi) e `scheda` |
| `salva` | revisore | con `{ archivio, upserts }` salva le sole cose che un revisore scrive: `audit` (voci nuove del registro: la firma e l'ora le mette il servizio, una voce esistente non si riscrive, al massimo 300 in 24 ore), `richieste` (una richiesta nuova solo su un suo incarico o su una funzione dell'area e solo verso un equity partner, con cliente, regione e persone in copia decisi dal servizio; su una esistente di cui e' parte aggiunge messaggi a suo nome, la ritira se e' sua, ne cambia lo stato solo se la riceve), `firmeEmail` (la sua). Ogni altro archivio: 403. Niente si cancella |
| `prova-inizio` | amministratore, vice, titolare | crea un **revisore di prova** (scheda `utenti/prova-protezione-…@nextgenerationbusiness.it` segnata `provaProtezione`, account con una password casuale) e torna il gettone con cui il browser dell'amministratore entra a suo nome e tenta di leggere il database. Toglie prima le prove rimaste a meta' |
| `prova-fine` | amministratore, vice, titolare | con `{ email }` toglie il revisore di prova (mai un utente vero) e il documento di prova `archivio/provaProtezione` |

Chi non e' revisore riceve 403 da `dati` e `salva`: questa porta non da'
niente di piu' a nessuno. Senza scheda in anagrafica con il suo indirizzo, o
senza incarichi, un revisore non riceve alcun incarico.

**Le altre porte.** `invia-comunicazione` lascia partire a un revisore solo le
email delle sue richieste di correzione: gli indirizzi ammessi sono quelli
delle persone di quelle richieste e degli equity partner, al massimo 12, e il
nome del mittente e' quello della sua scheda utente (prima, con un accesso da
revisore, da li' si poteva spedire qualunque email a chiunque con il mittente
dello studio). `sblocco-incarico` gli lascia chiedere o ritirare lo sblocco
solo dei suoi incarichi. Per gli altri ruoli le due porte non cambiano.

L'indirizzo e' quello di `invia-email` con `revisore` al posto del nome
(l'area lo ricava da sola da `RV_EMAIL_SERVICE_URL`). Non servono variabili
nuove.

Prove: `node prove/revisore.prove.js` (servizio, con Firestore finto) e
`scripts/regole/` (le regole di Firestore, sull'emulatore).

## Sblocco del calcolo congelato (`/api/sblocco-incarico`)

Quando il calcolo del compenso di un incarico è **congelato**, il compenso
concordato non si tocca più. Per riaprirlo serve il **responsabile
dell'incarico**, e il consenso viaggia per posta: chi lavora sull'incarico
chiede, il responsabile decide.

1. **`POST {azione:'richiedi', idToken, incaricoId, motivo}`** — dall'area
   riservata. Verifica l'ID token (come `invia-comunicazione`), legge
   `archivio/incarichi` e `archivio/persone`, ricava **da sé** l'indirizzo del
   responsabile (il destinatario non arriva dal browser: non si può usare questa
   funzione per scrivere a chi si vuole), crea un gettone casuale in
   `sbloccoIncarichi/<gettone>`, segna la richiesta sull'incarico
   (`sbloccoRichiesto`, così si vede nell'elenco) e manda la mail al
   responsabile. Se la mail non parte, gettone e segno vengono tolti: nessun
   incarico resta "in attesa" di una decisione che nessuno ha ricevuto.
2. **`POST {azione:'stato', token}`** — la usa la pagina di conferma
   `area-riservata/sblocco.html`, aperta dal pulsante della mail, per mostrare
   cliente, richiedente e motivo.
3. **`POST {azione:'approva'|'rifiuta', token}`** — la decisione. Con
   l'approvazione il servizio sblocca davvero il calcolo su
   `archivio/incarichi`, scrive la voce nel registro (`archivio/audit`), lascia
   l'allerta al titolare (`archivio/allerte`) e manda a chi aveva chiesto la
   mail con l'esito. Il gettone vale **una volta sola** e scade dopo 14 giorni.
4. **`POST {azione:'annulla', idToken, incaricoId}`** — ritira una richiesta
   rimasta senza risposta (la può ritirare chi l'ha fatta, oppure un
   amministratore), così se ne può fare un'altra.

Il pulsante della mail **non sblocca da solo**: apre la pagina di conferma. Una
GET qui non decide nulla, e risponde 405: i controlli antivirus dei programmi di
posta aprono i collegamenti per conto loro, e con una GET che sblocca sarebbe
l'antivirus a dare l'approvazione (stessa ragione per cui la disiscrizione dalla
newsletter non agisce mai su GET).

Nessuna variabile d'ambiente nuova: usa quelle già configurate
(`FIREBASE_SERVICE_ACCOUNT`, `SMTP_*`, `APP_BASE_URL`, `ALLOWED_ORIGIN`).
L'app la richiama tramite `window.RV_SBLOCCO_URL` (in `firebase-config.js`).

> **La collezione `sbloccoIncarichi` non va esposta ai client.** I gettoni sono
> l'unica chiave dell'approvazione: le regole di Firestore non hanno un `match`
> per quella collezione, quindi dal browser non è leggibile e ci arriva solo
> l'account di servizio. Non aggiungere regole che la aprano allo staff:
> chiunque potrebbe leggersi il gettone e approvare da sé la propria richiesta.

### Variabile in più da impostare su Vercel: `CRON_SECRET`

Perché gli invii programmati partano (e solo Vercel possa attivarli), aggiungi
in **Settings → Environment Variables** una variabile:

| Nome | Valore |
|---|---|
| `CRON_SECRET` | una stringa segreta a piacere (lunga e casuale) |

Vercel invierà quel segreto nell'header `Authorization` a ogni esecuzione del
cron; la funzione rifiuta chiunque non lo presenti. La variabile va abilitata per
l'ambiente **Production** (è lì che gira il cron). Dopo averla aggiunta, fai un
**Redeploy della Production**. Senza `CRON_SECRET` il cron resta inattivo (l'invio
immediato e la composizione funzionano comunque).

> **Prima di attivare, controlla le "Comunicazioni programmate".** Al primo giro
> del cron dopo il redeploy vengono inviate **davvero** tutte le comunicazioni
> ancora attive con data già passata (comprese eventuali prove). Apri Area
> riservata → Comunicazioni e invia a mano, annulla o riprogramma a una data
> futura ogni record scaduto, così non parte nulla di inatteso.

## I lavori programmati (cron)

Stanno tutti in `email-service/vercel.json`. Vercel li fa partire **solo sulla
Production** e solo dal ramo predefinito, mettendo da se' l'intestazione
`Authorization: Bearer <CRON_SECRET>`: senza `CRON_SECRET` fra le variabili
d'ambiente non ne parte nessuno.

| Percorso | Quando | Cosa fa |
|---|---|---|
| `/api/cron-comunicazioni` | `0 6-18 * * *` — ogni ora, dalle 06:00 alle 18:00 UTC | invia le comunicazioni programmate dovute, riprendendo quelle lasciate a meta' |
| `/api/programma-newsletter` | `*/15 * * * *` — ogni quarto d'ora | manda avanti le newsletter programmate, un lotto per volta |
| `/api/presenze` | `*/15 * * * *` — ogni quarto d'ora | legge la casella PEC: ricevute, errori, risposte |
| `/api/invii-programmati` | `*/10 * * * *` — ogni dieci minuti | manda avanti gli inviti programmati alle aziende, quanti il ritmo concede |
| `/api/promemoria-eventi` | `0 * * * *` — ogni ora piena | spedisce i promemoria agli iscritti previsti per oggi all'ora di Roma di adesso (il giro legge da se' l'ora legale o solare); quello delle 20 recupera anche chi si e' iscritto dopo un invio e segna scaduti i giorni passati |
| `/api/riepilogo-iscrizioni` | `0 22,23 * * *` | il riepilogo serale delle iscrizioni agli organizzatori (lavora solo a mezzanotte di Milano; per il webinar del 10 dicembre 2026 non parte piu') |
| `/api/conferme-email` | `*/10 * * * *` — ogni dieci minuti | rispedisce la mail di conferma dell'iscrizione a chi non l'ha avuta (mai partita, o rifiutata dal server di posta) e manda UN promemoria, mail e SMS (dalle 8 alle 21), a chi dopo un giorno non ha ancora confermato; fino alla fine dell'evento, un giro alla volta. Vedi "Il giro automatico delle mail di conferma" |
| `/api/newsletter-bandi` | `4,19,34,49 * * * *` — ogni quarto d'ora | legge i bandi pubblicati sul sito e, quando ce ne sono di nuovi, li manda agli iscritti alla newsletter dei bandi (un'ora dopo l'ultimo bando nuovo, dalle 8 alle 20 ora di Roma), riprendendo un invio lasciato a meta'. Vedi "Newsletter dei bandi" |
| `/api/radar-riscontri` | `23 6,8,10 * * *` — tre volte nella mattina (ora UTC) | Radar Bandi: confronta le richieste aperte con i bandi pubblicati sul sito e avvisa per email quando un bando e' riconducibile a una richiesta (ai referenti dei bandi per le richieste condivise; per quelle riservate o ancora da smistare, solo a chi smista). Il confronto lo fa il primo giro che riesce, gli altri trovano il giorno gia' chiuso. A ogni giro riprova anche gli avvisi del diario dei messaggi che non erano partiti. Vedi "Il confronto giornaliero con i bandi" e "Il diario dei messaggi" |
| `/api/promemoria-seconda-persona` | `8,28,48 7-18 * * 1-5` — ogni venti minuti, giorni feriali | "l'invito vale per due persone": UNA mail, solo testo, a chi si e' iscritto con il codice riservato arrivato per PEC quando e' l'unica persona della sua azienda (lavora solo lun-ven, 9-19 ora di Milano). Vedi "L'invito vale per due persone" |
| `/api/circolarizzazioni` | `*/5 * * * *` — ogni cinque minuti | circolarizzazioni via PEC: legge la casella dedicata (ricevute e risposte), poi spedisce le lettere in coda e i solleciti arrivati alla data, e fa le pulizie. Vedi "Circolarizzazioni via PEC" |

Sul piano Hobby i primi due giravano **una volta al giorno** e gli altri non
esistevano: i cron Hobby sono due in tutto e girano una volta al giorno, a
orario approssimativo. Il piano Pro toglie il vincolo, ed e' quello che rende
possibile un invio a ritmo: 250 PEC ogni novanta minuti hanno bisogno di un
giro ogni dieci minuti, non di uno al giorno.

### Le comunicazioni: perche' piu' giri al giorno non rispediscono

Un invio **personalizzato** (con `{nome}`, `{incarichi}`… nell'oggetto o nel
testo) manda **una mail per destinatario, in fila**: puo' durare minuti. Prima
`api/cron-comunicazioni.js` inviava **e poi** registrava l'avanzamento, per cui
una funzione che moriva a meta' non lasciava traccia e il giro dopo
ricominciava **da tutti**. Con un giro al giorno era una rispedizione; con
tredici giri sarebbero state tredici.

Ora l'avanzamento si scrive **durante** l'invio, in
`lib/comunicazioni-avanzamento.js`: un documento per comunicazione, con
l'elenco di chi e' gia' stato servito, scritto ogni **20 destinatari**. Alla
ripresa quelli si saltano. E' la stessa strada del giro delle newsletter, che
scrive dopo ogni lotto.

Le regole che ne governano i casi storti, tutte verificate:

- **Il tempo si guarda prima di spedire, mai dopo.** La funzione ha un budget
  di 240 secondi dentro i 300 di `maxDuration`: quando scade si ferma senza
  cominciare una mail nuova, **non** fa avanzare la programmazione, e il giro
  dopo riprende da li'. Una comunicazione lasciata a meta' resta "dovuta".
- **Prima lo storico, poi la pulizia dell'avanzamento.** Nell'ordine inverso,
  un guasto in mezzo cancellerebbe la memoria di chi ha gia' ricevuto
  lasciando la comunicazione ancora dovuta: cioe' il doppio invio che tutto
  questo evita. Cosi' invece l'avanzamento sopravvive un giro di troppo e
  viene scartato da se', perche' l'occorrenza non combacia piu'.
- **L'avanzamento e' legato all'ISTANTE dell'occorrenza.** Una ricorrente
  rispedisce ogni mese con lo stesso identificativo: senza il campo `quando`,
  l'invio di settembre salterebbe tutti quelli serviti ad agosto.
- **"Servito" vuol dire tentato**, riuscito o no: un indirizzo che rifiuta
  (casella inesistente o piena) non si ritenta a ogni giro per sempre, e il
  motivo finisce nello storico della comunicazione, dove si legge dall'area
  riservata.
- **Ma finche' non parte nemmeno una mail non si segna nessuno.** Se a
  rifiutare e' il *server* (irraggiungibile, credenziali scadute) falliscono
  tutti allo stesso modo: segnarli vorrebbe dire non riprovare mai piu' e
  chiudere la comunicazione con "0 destinatari". Al primo invio riuscito si sa
  che il canale c'e', e da li' un fallimento e' dell'indirizzo.
- **Un lucchetto** (6 minuti, piu' della durata della funzione) impedisce che
  due giri lavorino la stessa comunicazione. Con il solo cron non
  capiterebbe; basterebbe un'esecuzione lanciata a mano dalla dashboard mentre
  il cron gira.
- Il **BCC** (nessuna variabile nel testo) resta una sola transazione SMTP: non
  c'e' un "a meta'" da riprendere. Si registra subito dopo, e se non e' partito
  niente non si segna nessuno. Lo stesso vale per **l'unica mail a tutti con i
  destinatari in chiaro** (`destinatariVisibili` sulla comunicazione): cambia
  solo dove stanno gli indirizzi, nel campo "A" invece che in copia nascosta,
  con chi l'ha preparata in copia.

**Che cosa resta di un invio programmato.** Ogni invio aggiunge una voce allo
storico della comunicazione (`invii`): data, numero, falliti e, per la
finestra "Dettagli" dell'area riservata, anche `modo` (com'e' partita, con gli
stessi valori di `invia-comunicazione`) e `periodo` (quello messo al posto di
`{periodo}`). Il testo NON si ripete: e' quello della comunicazione, e se
qualcuno la modifica e' l'area riservata a mettere da parte la versione
vecchia. L'elenco dei destinatari (`destinatari`) si scrive solo quando la
comunicazione va a **gruppi**, perche' quelli si risolvono a ogni invio e
l'elenco in archivio e' di quando e' stata scritta; se i destinatari sono
fissi, sono gia' sulla comunicazione. Tutte le comunicazioni stanno in un
documento solo, che non puo' superare 1 MiB: per questo ogni elenco ha un
tetto (`MAX_FOTO_DESTINATARI`, 500 indirizzi) e resta solo sugli ultimi
`ELENCHI_TENUTI` (6) invii programmati di ogni comunicazione. I piu' vecchi lo
perdono, tenendo data, numero, modo e periodo, e l'area riservata lo dice.

Tutto questo e' verificato da `prove/cron-comunicazioni.prove.js`, che si
lancia con `node prove/cron-comunicazioni.prove.js` e non richiede di
installare niente: Firestore, il server di posta e l'orologio sono finti e
stanno nel file. Esce con codice 1 se qualcosa e' rosso. Se un domani si tocca
`inviaUna()` o l'ordine fra `applicaPatch` e `AV.chiudi`, e' li' che ci si
accorge di aver rotto qualcosa.

Di indirizzi, li' dentro, non ce ne sono: di ogni servito si tiene solo
l'**impronta** (`improntaEmail`, la stessa della newsletter e dell'area
riservata). In chiaro compaiono solo i falliti, perche' devono finire nello
storico leggibile, e il documento si cancella appena l'invio si conclude.

**Il primo giro resta quello delle 06:00 UTC**, la mattina presto in Italia, e
non e' un dettaglio: chi programma sceglie un **giorno** e l'area riservata lo
fissa a **mezzanotte**, quindi un cron che girasse anche di notte manderebbe
posta di lavoro alle 00:30. I giri dalle 07:00 alle 18:00 servono a finire gli
invii lunghi e a riprovare quelli andati storti, non ad anticipare. Per chi
programma non cambia niente: la comunicazione parte al primo mattino utile **a
partire dalla** data scelta, che e' quello che l'area riservata promette.

### La newsletter: `NEWSLETTER_PASSO_CRON`

Con il cron ogni quarto d'ora va impostata anche questa variabile, **altrimenti
l'area riservata continua a dire il falso** a chi programma un invio:

| Nome | Valore |
|---|---|
| `NEWSLETTER_PASSO_CRON` | `15min` |

Questa variabile decide anche **cosa si vede** nella finestra di
programmazione, non solo cosa annuncia:

| `NEWSLETTER_PASSO_CRON` | La finestra chiede | Primo giorno scegliibile | La frase dice |
|---|---|---|---|
| assente o `giornaliero` | solo **Giorno dell'invio** | domani | *"Parte nella prima mattina di …, conta il giorno non l'ora"* |
| `15min` | **Giorno** e **Ora** | **oggi** | *"Parte \<giorno\> alle \<ora\>, entro un quarto d'ora"* |

L'ora si offre **solo** con il cron ogni quarto d'ora, e non e' pudore: con il
cron giornaliero il campo sarebbe una promessa che il server non puo'
mantenere. Per la stessa ragione con `15min` si puo' programmare anche per
**oggi** - il primo giro utile arriva entro quindici minuti - mentre con quello
giornaliero no, perche' il giro della mattina e' gia' passato e "oggi"
vorrebbe dire domani.

Senza ora scelta l'istante resta **mezzogiorno**, che e' quello che la
programmazione usava da sempre (`T12:00`, per non farsi spostare il giorno dal
fuso orario). Le newsletter programmate **prima** di questo cambiamento hanno
un `quandoTesto` senza ora: `frasePartenza` legge tutte e due le forme apposta,
altrimenti dopo il rilascio quelle diventerebbero illeggibili.

> **Prima cambiava il giorno, non solo l'ora.** Con il cron delle 05:00 UTC una
> newsletter fissata a mezzogiorno del giorno X non era ancora dovuta quando il
> cron passava quella mattina, quindi partiva **il giorno dopo**. Ogni quarto
> d'ora, parte quando deve.

### I tempi massimi delle funzioni

Il blocco `functions` di `vercel.json` alza `maxDuration` dove serve. Sul piano
Hobby il tetto era **60 secondi**; sul Pro si arriva a 300.

| Funzione | Prima | Ora | Perche' |
|---|---|---|---|
| `api/cron-comunicazioni.js` | 60 | **300** | un invio personalizzato manda **una mail per destinatario**, in fila |
| `api/importa-iscrizioni.js` | *(predefinito, ~10 s)* | **300** | importa il foglio intero, a blocchi di 400 scritture |
| `api/invia-comunicazione.js` | *(predefinito, ~10 s)* | **120** | stesso invio in fila, avviato a mano dall'area riservata |
| `api/invii-programmati.js` | *(nuova)* | **300** | una PEC ogni secondo e mezzo: quaranta messaggi sono gia' un minuto |
| `api/promemoria-eventi.js` | *(nuova)* | **300** | una mail per iscritto, a quattro alla volta: con un giro al giorno il tempo deve bastare, e se non basta il resto parte domattina |
| `api/iscrizione-nuova.js` | 30 | **60** | l'iscrizione a Milano spedisce in fila la mail di conferma (con un secondo tentativo se l'errore passa) e l'SMS "conferma la tua email": con i tempi massimi del server di posta (8 s per collegarsi, 15 s di silenzio) e di Brevo (8 s) il caso peggiore sta intorno ai 40 secondi |
| `api/conferme-email.js` | *(nuova)* | **60** | il giro delle mail di conferma comincia schede nuove solo nei primi 35 s (una scheda nel caso peggiore ne chiede altri venti): quello che resta lo prende il giro dopo, dieci minuti piu' tardi |
| `api/promemoria-seconda-persona.js` | *(nuova)* | **60** | al piu' 15 mail a giro, cominciate solo nei primi 30 s, e ognuna con 25 s al massimo: quello che resta lo prende il giro dopo, venti minuti piu' tardi |
| `api/circolarizzazioni.js` | *(nuova)* | **300** | il giro programmato legge la casella (45 s al massimo) e poi spedisce una PEC ogni secondo abbondante, fino a 80 per giro; le azioni dell'area riservata durano pochi secondi, ma "Invia" fa partire subito un giro breve (40 s) |

> **E perche' gli invii programmati non entrano da `presenze.js`**, che pure
> e' la porta di tutta la sezione aziende. Perche' `presenze.js` ha gia' un
> lavoro programmato suo, il lettore PEC, con la terna qui sopra tarata su di
> lui: 60 / 40 s / 3 min. Un invio a ritmo ha bisogno di minuti, non di
> secondi, e infilarlo li' avrebbe voluto dire alzare il `maxDuration` di una
> funzione che serve anche ogni singolo clic dell'area riservata, e far
> concorrere due lavori diversi sullo stesso budget. Il tetto delle 12
> funzioni per rilascio, che a suo tempo aveva costretto a quelle deviazioni,
> sul piano Pro non c'e' piu'.

**Le altre sono rimaste a 60 apposta.** `api/programma-newsletter.js` e
`api/presenze.js` hanno un budget interno legato a quel numero (`BUDGET_MS` in
`lib/giro-newsletter.js` e `lib/lettore-pec.js`) e un lucchetto che deve durare
**piu'** della funzione. Alzarli non serviva, perche' a fare il lavoro adesso
e' la **frequenza**: quindici minuti per volta, novantasei volte al giorno,
invece di un solo giro lungo.

> **Tre numeri che si muovono insieme, in tutti e tre i lavori programmati.**
>
> | Funzione | `maxDuration` | budget interno | lucchetto |
> |---|---|---|---|
> | `cron-comunicazioni` | 300 | 240 s | 6 min |
> | `programma-newsletter` | 60 | 45 s (`giro-newsletter`) | 6 min |
> | `presenze` (lettore PEC) | 60 | 40 s (`lettore-pec`) | 3 min |
> | `invii-programmati` | 300 | 240 s (`giro-inviti`) | 6 min |
>
> Il budget sta **dentro** il `maxDuration`, con margine per scrivere prima di
> essere interrotti; il lucchetto dura **piu'** del `maxDuration`, o un secondo
> giro entrerebbe mentre il primo sta ancora spedendo. Alzarne uno solo fa
> perdere l'ultimo lotto oppure lascia entrare due giri insieme: si toccano
> tutti e tre o nessuno.

## Circolarizzazioni via PEC (`/api/circolarizzazioni`)

Nell'area riservata, dentro **Strumenti di revisione**, i team mandano le
lettere di circolarizzazione (richieste di conferma esterna, ISA Italia 505)
direttamente a mezzo PEC: una PEC per destinatario, con la lettera in PDF, la
data entro cui rispondere e fino a due solleciti programmati al momento
dell'invio. Poi seguono le ricevute del gestore e le risposte dei terzi, che
scaricano e salvano nelle carte di lavoro.

Il codice: `api/circolarizzazioni.js` (la porta: permessi e forma delle
risposte), `lib/circ-comune.js` (casella, limiti, controlli, **i testi dei tre
messaggi**), `lib/circ-dati.js` (le schede su Firestore e chi le vede),
`lib/circ-giro.js` (la coda che spedisce), `lib/circ-lettore.js` (la casella:
ricevute, risposte, scaricamenti), `lib/circ-bozze.js` (la bozza delle nuove
lettere, salvata sul portale), `lib/circ-registro.js` (il registro delle
operazioni: chi ha fatto che cosa), `lib/circ-inoltri.js` (le risposte
inoltrate per email a chi ha la revisione legale, negli incarichi "per conto
di"). La parte a video e' in
`area-riservata/app.js`, blocco "CIRCOLARIZZAZIONI VIA PEC".

### Le variabili da impostare su Vercel

La casella e' **un'altra** rispetto a quella degli inviti agli eventi
(`PEC_SMTP_*`): le risposte dei terzi sono elementi probativi della revisione e
non devono mescolarsi con altra posta. Finche' le prime due variabili mancano
la funzione risponde "non ancora attiva" e non spedisce niente.

| Nome | Valore |
|---|---|
| `CIRC_PEC_USER` | la casella PEC delle circolarizzazioni, per esempio `circolarizzazionirevilaw@pec.it` |
| `CIRC_PEC_PASS` | la sua password (con la verifica in due passaggi: la "password per i programmi di posta" di Aruba, che **scade ogni sei mesi**) |
| `CIRC_PEC_FROM_NAME` | *(facoltativa)* il nome del mittente. Senza: `Revilaw S.p.A.` |
| `CIRC_PEC_FROM_EMAIL` | *(facoltativa)* da lasciare vuota: il gestore accetta come mittente solo la casella stessa |
| `CIRC_PEC_SMTP_HOST`, `CIRC_PEC_SMTP_PORT` | *(facoltative)* senza: `smtps.pec.aruba.it`, `465` |
| `CIRC_PEC_IMAP_HOST`, `CIRC_PEC_IMAP_PORT`, `CIRC_PEC_IMAP_CARTELLA` | *(facoltative)* senza: `imaps.pec.aruba.it`, `993`, `INBOX` |
| `CIRC_PEC_IMAP_USER`, `CIRC_PEC_IMAP_PASS` | *(facoltative)* solo se la lettura ha credenziali diverse dall'invio |
| `CIRC_PEC2_USER`, `CIRC_PEC2_PASS` | *(facoltative)* una **seconda casella PEC**, per gli incarichi "per conto di" (il collegio sindacale, il sindaco unico o un'altra societa' di revisione): le lettere di quegli incarichi partono da qui e le risposte si leggono qui. Per altre caselle: `CIRC_PEC3_…`, `CIRC_PEC4_…`, fino a `CIRC_PEC9_…`. Vedi "Gli incarichi per conto di" |
| `CIRC_PEC2_NOME` | *(facoltativa)* come si chiama la casella nell'area riservata, per esempio `PEC del collegio sindacale`. Senza: `PEC 2` |
| `CIRC_PEC2_SMTP_HOST`, `…_SMTP_PORT`, `…_IMAP_HOST`, `…_IMAP_PORT`, `…_IMAP_USER`, `…_IMAP_PASS`, `…_IMAP_CARTELLA`, `…_FROM_EMAIL`, `…_PROXY` | *(facoltative)* come le omonime della casella dello studio, per la seconda casella (e per le altre, con il loro numero). Senza `…_PROXY` vale il ponte della casella dello studio, se c'e' |
| `CIRC_PDF_MAX_MB` | *(facoltativa)* quanto puo' pesare la lettera in PDF. Senza: `5` |
| `CIRC_PDF_GIORNI` | *(facoltativa)* per quanti giorni, dalla preparazione della lettera, il suo PDF resta sul portale. Senza: `365` |
| `CIRC_BOZZA_GIORNI` | *(facoltativa)* per quanti giorni dall'ultima modifica una bozza di nuove lettere non inviata (righe e PDF) resta sul portale. Senza: `30` |
| `CIRC_RISPOSTA_MAX_MB` | *(facoltativa)* fino a che peso un allegato di risposta si scarica dall'area riservata; oltre, si apre dalla casella. Senza: `20` |
| `CIRC_MAX_ORA` | *(facoltativa)* tetto di PEC all'ora, per tutti insieme. Senza: `400` |
| `CIRC_MAX_GIRO` | *(facoltativa)* quante PEC per giro. Senza: `80` |
| `CIRC_PAUSA_MS` | *(facoltativa)* pausa fra una PEC e la successiva. Senza: `1200` |
| `CIRC_LETTORE_RECUPERO` | *(facoltativa)* se il gestore rigenera la cartella, quanti messaggi rileggere all'indietro. Senza: `200`. Alla prima accensione non si guarda indietro: la posta gia' presente non entra fra le "non associate" |
| `CIRC_PEC_PROXY` | *(facoltativa: serve se il gestore non autorizza la casella a spedire dal servizio)* Il "ponte": `http://utente:password@indirizzo:porta` di un proxy con indirizzo di rete italiano da cui passano gli invii. Senza, il gestore respinge gli invii perche' arrivano dall'estero (`554 5.7.1`). La riga la stampa `strumenti/ponte-pec.sh`. Vedi "Quando il gestore sospende gli invii" |
| `CIRC_AVVISI_EMAIL` | *(facoltativa)* la casella che riceve l'email degli errori del portale e quella delle PEC da associare; piu' indirizzi separati da virgola (al massimo cinque). Senza, o con un valore scritto male: `revilawlazio@revilaw.it`. Vedi "Il registro degli errori" e "Le PEC da associare" |
| `CIRC_EMAIL_ALLEGATI_MB` | *(facoltativa)* quanti megabyte di file (ricevute, PEC da associare) possono stare in una email del servizio, da 1 a 18. Senza: `10`. Oltre, le email diventano piu' d'una |
| `CIRC_IP_SERVIZI` | *(facoltativa)* a chi chiedere l'indirizzo di rete da cui e' uscito il servizio quando il gestore lo respinge, separati da virgola. Senza: `https://checkip.amazonaws.com/` e `https://api.ipify.org/`. Vuota: non si chiede |

Servono anche `FIREBASE_SERVICE_ACCOUNT`, `ALLOWED_ORIGIN` e `CRON_SECRET`, che
ci sono gia'. **Nessuna regola Firestore da aggiungere**: le raccolte
`circInvii`, `circRiferimenti`, `circMessaggi`, `circIncarichi`, `circErrori`, `circAvvisi`, `circBozze`, `circRegistro`, `circInoltri` e i documenti
`meta/circolarizzazioni`, `meta/circGiro`, `meta/circLettore` (e `meta/circLettore~pec2`… per le altre caselle) non hanno un
`match`, quindi dal browser non si leggono e non si scrivono (stessa scelta di
`sbloccoIncarichi`). Le interrogazioni usano solo uguaglianze, o un intervallo
sullo stesso campo su cui si ordina: **nessun indice da creare a mano**.

### Chi vede che cosa

Lo decide il servizio a ogni chiamata (`profilo` in `lib/circ-dati.js`),
leggendo `archivio/incarichi` e `archivio/persone` con le stesse regole
dell'area riservata per riconoscere le persone dalle etichette:

- chi e' nel **team**, il **responsabile dell'incarico** e il **responsabile
  della qualita'** vedono i propri incarichi e nient'altro (la persona si
  riconosce dall'indirizzo email della sua scheda in anagrafica);
- l'**amministratore**, il titolare e i **supervisori** vedono tutto: il
  riepilogo, ogni incarico e le risposte non associate. I supervisori li
  indica l'amministratore dalla scheda "Impostazioni" della sezione (stanno
  in `meta/circolarizzazioni`);
- gli **equity partner** e i **founding partner** vedono invii e risposte di
  **tutti** gli incarichi: su quelli in cui hanno un ruolo (team, responsabile
  dell'incarico o della qualita') lavorano come gli altri, gli altri li hanno in
  **sola visualizzazione** (`soloLettura` sull'incarico). Leggono l'elenco, la
  scheda di ogni lettera, ricevute e risposte, il registro dell'incarico,
  scaricano e stampano il report; non preparano lettere, non toccano solleciti,
  non annullano, non reinviano, non segnano risposte. Non sono "chi vede
  tutto": risposte non associate, errori, registro generale e impostazioni
  restano ad amministratore e supervisori. Partner e' chi ha la qualifica in
  anagrafica (la scheda in Aderenti Revilaw collegata all'indirizzo con cui
  entra, attiva: la stessa regola dei controlli qualita') oppure un ruolo di
  accesso il cui identificativo dice "equity" o "founding";
- il **coordinatore** e il **vice coordinatore territoriale** vedono, oltre
  agli incarichi in cui hanno un ruolo (in qualunque regione), quelli del loro
  **territorio**: le regioni coordinate spuntate sulla loro scheda in Aderenti
  Revilaw, piu' gli incarichi in cui sono scritti come coordinatore. Li hanno
  in **sola visualizzazione**, con gli stessi limiti dei partner (`soloLettura`
  e `territorio` sull'incarico): leggono, scaricano e stampano, non modificano.
  Conta il **ruolo di accesso** (`coordinatore` o `vicecoordinatore`), come
  nelle altre sezioni dell'area riservata: la sola spunta sulla scheda non
  allarga quello che si vede, e senza regioni spuntate il territorio e' vuoto.
  Nemmeno loro sono "chi vede tutto";
- solo l'amministratore nomina i supervisori, cancella i dati di un incarico,
  cancella una lettera o una risposta e ne cambia l'associazione (vedi
  "L'amministratore: cancellare e riassociare").

Nell'elenco ognuno trova i propri incarichi **divisi per ruolo**, nello stesso
ordine delle altre sezioni dell'area riservata: prima quelli di cui e'
responsabile dell'incarico (in evidenza), poi quelli in cui e' nel team, poi
quelli di cui e' responsabile della qualita', poi quelli che vede come
coordinatore o vice coordinatore territoriale, con un filtro in alto e il
conteggio di ciascun gruppo. Chi ha piu' ruoli sullo stesso incarico lo trova
una volta sola, sotto il piu' alto, con tutti i ruoli scritti nella riga. Chi
vede tutto ha in fondo anche gli "altri incarichi", quelli su cui non ha un
ruolo. Un gruppo che si puo' solo leggere lo dice nel titolo ("Coordinatore
territoriale · sola visualizzazione", "Altri incarichi · sola
visualizzazione").

**Vale per ogni procedura per incarico**, comprese quelle che verranno. La
regola sta in due punti soli: nel servizio `profilo()` di `lib/circ-dati.js`
(chi vede quali incarichi, con quali ruoli, e quali solo da leggere), a video
`procDivisione()` di `area-riservata/app.js` (l'elenco diviso per ruolo). Una
procedura nuova prende gli incarichi da `prof.incarichi`, legge con
`DATI.incaricoDi`, modifica solo dopo `incaricoScrivibile`, manda all'area
riservata `DATI.profiloBreve(prof)` e disegna l'elenco con `procDivisione()`:
cosi' non c'e' niente da riscrivere e niente che possa restare diverso.

Ogni azione che cambia qualcosa passa da `incaricoScrivibile()` o
`letteraDaModificare()` (`api/circolarizzazioni.js`): su un incarico in sola
visualizzazione il servizio risponde 403, qualunque cosa mostri la pagina.

Ogni azione su una lettera ricontrolla che il suo incarico sia fra quelli di
chi chiama, e un messaggio della casella si apre solo se e' elencato su quella
lettera: senza, basterebbe un numero a caso per leggere la posta di un altro
incarico. Gli incarichi in stato "proposta" o "non accettato" non compaiono.

### Quanto ci mette ad aprirsi

Ogni lettura di Firestore e' un viaggio dal servizio al database, e una dopo
l'altra i viaggi si sommano. Per questo la pagina degli incarichi (azione
`stato`) ne fa pochi, e **sempre gli stessi qualunque sia il numero degli
incarichi** di chi entra:

- le impostazioni e le due anagrafiche (`leggiBase`) partono insieme, mentre
  si controlla l'utenza;
- i conteggi si leggono con **una lettura sola** della raccolta
  `circIncarichi`, dove c'e' un documento solo per gli incarichi che hanno
  lettere. Chiederli incarico per incarico voleva dire, per chi ne segue
  duecento, duecento viaggi in fila prima di vedere la pagina;
- stato del giro, della casella, errori e risposte non associate partono
  insieme ai conteggi;
- i conteggi si rifanno solo per gli incarichi toccati (`sporco`) e, al cambio
  di giorno, solo per quelli con lettere ancora senza risposta ("oltre il
  termine" e' l'unico numero che dipende dal calendario), a gruppi di dieci.

Nell'area riservata chi torna all'elenco (da un incarico, da un'altra sezione)
rivede subito quello di poco fa, mentre il servizio lo rilegge.

Se le pagine restano lente, la cosa da guardare e' **dove gira il servizio
rispetto al database**. Con Firestore in Europa (`europe-west8`, `eur3`) e le
funzioni nella regione predefinita di Vercel (Washington), ogni lettura
attraversa due volte l'oceano. La funzione delle circolarizzazioni gira gia' a
Francoforte: lo dice `vercel.json` (`"regions": ["fra1"]` sulla sola
`api/circolarizzazioni.js`: non risolve il blocco del gestore PEC, che vuole un
indirizzo italiano, ma la avvicina alla casella e al ponte, vedi piu' sotto).
Le altre funzioni restano nella regione del progetto, che si cambia su
Vercel in Settings -> Functions -> Function Regions: portarle a Francoforte
conviene solo se Firestore e' in Europa.

### Due aree, e dentro ogni area le tipologie di lettera

Le lettere stanno in **due aree** (`AMBITI` in `lib/circ-comune.js`), le
stesse due attivita' del piano in Strumenti di revisione, ognuna con il suo
pulsante "Invia le PEC" accanto ad "Apri":

- **Circolarizzazioni obbligatorie**: istituti di credito, consulenti legali,
  consulenti fiscali e le altre tipologie senza saldo;
- **Circolarizzazione clienti e fornitori**: clienti e fornitori, con il
  **saldo** alla data di bilancio.

L'area di una lettera la decide la sua tipologia (`CATEGORIE`, campo `ambito`):
non si sceglie a mano e non puo' essere sbagliata. Ogni scheda porta anche il
`saldo` (solo dove la tipologia lo prevede) e una `nota` libera di 200
caratteri (il conto, la pratica, la fattura): servono al report, **non entrano
nel testo della PEC**. I conteggi di ogni incarico sono tenuti anche per area
(`perAmbito` in `circIncarichi`): l'elenco di un'area mostra solo i suoi numeri.

**La pagina dell'incarico mostra sempre tutte le tabelle.** Invii, solleciti e
risposte hanno una tabella per tipologia, e la tabella si vede anche quando per
quella tipologia non c'e' ancora niente: l'intestazione, i conteggi a zero e
una riga che lo dice. E' la struttura del lavoro, e si deve leggere tutta anche
prima del primo invio. Solo con un filtro attivo le tabelle senza righe
spariscono. Lo stesso vale per il report: tutte le tipologie dell'area, anche
quelle senza lettere, nel riepilogo e nelle tabelle, e si stampa anche prima
del primo invio.

**"Nuove lettere" e' in evidenza, e serve anche a integrare gli invii.** Il
pulsante sta in testa alla pagina e in una fascia sopra le tabelle, che dice a
che cosa serve: prima del primo invio a preparare le lettere, dopo ad
aggiungere altri destinatari o altre tipologie (le lettere partite restano
nelle tabelle). Ogni tabella ha il suo "Aggiungi", che apre la finestra gia'
su quella tipologia. Chi ha l'incarico in sola visualizzazione non vede ne'
l'uno ne' l'altro.

**Preparare l'invio.** Nella finestra "Nuove lettere" le tabelle delle
tipologie sono **tutte gia' pronte**, fatte come fogli di calcolo: una cella
per dato, griglia sottile, numeri di riga, larghe quanto le loro colonne e
non quanto la pagina (su uno schermo stretto scorrono di lato, con la
denominazione ferma). Ogni tabella ha sempre in fondo una riga libera, e
"Aggiungi una riga" e "Incolla da Excel" nella testata. In ogni riga si scrive
tutto quello che serve alla lettera: denominazione, PEC, saldo dove previsto,
nota, **la sua lettera in PDF (una per riga: non si caricano piu' PDF
insieme)** e poi **quando**: il giorno entro cui rispondere e, per ciascuno
dei due solleciti, giorno, ora e nuovo termine. Il giorno si sceglie dal
calendario (si apre appena si tocca la cella), l'ora da un elenco, ogni
mezz'ora dalle 6 alle 21. Sopra le tabelle resta solo "Bilancio al", che vale
per tutto l'incarico.

**Le stesse date per piu' lettere.** Una riga nuova (aggiunta o incollata)
parte dalle date dell'ultima riga toccata, e cambiando il termine i solleciti
lo seguono finche' non li si sceglie a mano. Per chi ha gia' compilato piu'
righe c'e' **"Copia date"**, in ogni riga: copia il termine e i solleciti di
QUELLA riga su tutte le altre ancora da inviare, in tutte le tabelle. Prima
di farlo dice quali date sono, quante righe cambiano e che le lettere gia'
inviate non cambiano. Un sollecito senza giorno non parte.

**Le lettere gia' inviate restano in tabella**, in grigio, sopra le righe
nuove: subito dopo l'invio e anche tornando in un secondo momento. Quello che
e' gia' stato fatto non si tocca: destinatario, PEC, lettera e termine della
prima PEC sono fermi, e cosi' un sollecito gia' partito. Si possono cambiare
**solo i solleciti che non sono ancora partiti** (giorno, ora, nuovo termine;
anche aggiungerne o toglierne uno), e non quando la lettera e' annullata, non
consegnata o ha gia' avuto risposta. La modifica non vale finche' non si
preme "Salva" nella riga: fino ad allora le celle cambiate restano colorate,
"Annulla" rimette le date di prima, e chiudendo la finestra si viene avvisati.
"Salva" chiama l'azione `solleciti`, quindi la modifica finisce nel registro
delle operazioni con il prima e il dopo.

Le tabelle a video e quelle del report hanno la stessa divisione: quello che
si inserisce qui e' quello che si ritrova stampato.

**La bozza sta sul portale.** Mentre si compila, righe (ognuna con le sue date) e PDF si
salvano da soli nella raccolta `circBozze` (`lib/circ-bozze.js`, azioni
`bozza-leggi`, `bozza-salva`, `bozza-pdf`, `bozza-pdf-leggi`, `bozza-togli`):
chi ha cominciato su un computer riapre "Nuove lettere" da un altro e ritrova
tutto, lettere comprese, e puo' riaprire ogni PDF per controllarlo.

- **Una bozza per persona, incarico e area.** E' di chi la scrive: un collega
  dello stesso team ha la sua. Due persone sulla stessa bozza si
  sovrascriverebbero a vicenda senza accorgersene.
- **La stessa persona su due computer.** Ogni salvataggio dice da quale
  versione parte (`base`): se sul portale ce n'e' un'altra, la bozza e' stata
  cambiata altrove e il servizio risponde `conflitto` senza toccare niente.
  L'area riservata smette di salvare sul portale, lo dice, e alla riapertura
  chiede quale delle due tenere.
- **I PDF salgono una volta sola.** Salgono a pezzi da 600 kB appena scelti,
  uno per volta, in sottofondo; ogni riga dice dove sta il suo ("sul portale",
  in salita, "per ora solo su questo computer"). All'invio non risalgono: la
  lettera prende il PDF dalla bozza (`allegato-da-bozza`) e la riga ne esce.
  Quelli non ancora saliti partono direttamente con la lettera, come prima.
- **Se la connessione cade mentre si scrive.** Resta anche una copia nel
  browser (righe in `localStorage`, PDF in IndexedDB, base `rvCircBozze`): e'
  la rete di sicurezza, non l'archivio. L'area riservata avvisa che il portale
  non risponde, continua a salvare li' e riprova da sola ogni quindici secondi.
  Alla riapertura vale la bozza del portale, a meno che sul computer ci siano
  modifiche che non hanno fatto in tempo a salire.
- **Non resta per sempre.** Una bozza ferma da `CIRC_BOZZA_GIORNI` (30) si
  toglie con le pulizie del giro, PDF compresi; se ne va anche quando le sue
  lettere sono in coda, quando la si svuota e quando l'amministratore cancella
  i dati dell'incarico. Al massimo 500 destinatari per bozza.

**Il report degli invii.** Dalla pagina dell'incarico, "Stampa il report" apre
per l'area aperta l'**anteprima** di un foglio A4 orizzontale: testata con il
marchio, societa' e responsabili, i numeri, il **riepilogo per tipologia**
(lettere, consegnate, risposte e, per clienti e fornitori, saldo circolarizzato
e saldo con risposta, con le percentuali) e poi **una tabella per tipologia**:
destinatario e PEC, riferimento, saldo, invio, recapito, primo e secondo
sollecito, risposta, note, con i totali. In fondo le firme di chi prepara e di
chi verifica. Dall'anteprima si stampa, o si salva in PDF scegliendo "Salva
come PDF" fra le stampanti: il nome proposto e' gia' quello del report. I
colori di fondo escono anche con "Grafica di sfondo" spenta, l'intestazione
delle tabelle si ripete a ogni foglio e in fondo c'e' "Pagina N di M" (nei
browser che lo sanno fare: Chrome ed Edge). E' la carta di lavoro che
sostituisce il vecchio "Report del team" in Excel, tolto dagli allegati delle
due attivita'. Il riepilogo in Excel resta, con le stesse colonne.

### Dalla lettera alla PEC

1. `crea`: i dati passano i controlli (`controllaRichiesta`) e nasce una
   scheda **in bozza**, con il suo riferimento `RVL-XXXXXX`. Se per lo stesso
   incarico c'e' gia' una lettera a quell'indirizzo, il servizio lo dice e
   aspetta una conferma esplicita (`forza`).
2. `allegato`: il PDF sale a pezzi da 600 kB (una richiesta al servizio non
   supera 4,5 MB, un documento Firestore 1 MB). Con l'ultimo il file si
   ricompone, si controlla che sia intero e che sia davvero un PDF, e solo
   allora la scheda entra **in coda**. Una lettera non parte senza allegato.
3. Il **giro** (`lib/circ-giro.js`) prende le schede che hanno qualcosa di
   dovuto adesso e le spedisce, una per volta, dalla stessa connessione.

**Piu' persone che inviano insieme.** Nessuno spedisce dal proprio clic:
ognuno aggiunge schede alla coda, e chi spedisce e' sempre **un giro solo**
(lucchetto su `meta/circGiro`), ogni cinque minuti e subito quando qualcuno
preme "Invia". Ogni scheda viene poi presa in carico in transazione (`prendi`),
quindi due giri partiti insieme non spediscono due volte la stessa PEC. Il
tetto orario vale per tutti insieme.

**Se il giro si ferma a meta'.** Il Message-ID si annota *prima* di spedire. Un
passo rimasto "in invio" non si rispedisce alla cieca: dopo venti minuti lo si
riguarda, e si rispedisce solo se nel frattempo la casella e' stata letta e la
ricevuta di accettazione non c'e'. Se la ricevuta c'e', la PEC era partita e la
scheda si aggiorna da sola.

**Se il server PEC rifiuta.** Un rifiuto del solo destinatario segna quella
scheda "non partita" e si va avanti. Un rifiuto che puo' riguardare noi (tetto
superato, indirizzo bloccato, password, server irraggiungibile) rimette la
scheda in coda; **una PEC bloccata pero' non tiene ferme le altre**: vedi qui
sotto.

### Una PEC bloccata non tiene ferme le altre

Quando il gestore respinge una lettera con un "bloccato" o un "abuso", da quel
solo rifiuto non si sa se il problema sia di quella lettera o di tutto il
servizio. Lo dice la lettera dopo (`lib/circ-giro.js`):

- **si prova la successiva.** Se parte, il problema era della prima: il giro
  va avanti con tutte le altre, e non c'e' nessuna pausa ne' avviso di
  sospensione. Se viene respinta anche lei, e' il servizio a essere bloccato:
  il giro si ferma e parte la pausa (sezione seguente);
- **la lettera respinta mentre le altre partono si ritenta da sola** dopo un
  quarto d'ora, senza toccare la coda. Qui il tentativo conta: al terzo rifiuto
  va in "non partita" con il motivo ("Il server PEC ha rifiutato questa lettera
  3 volte mentre le altre partivano: ..."), compare nel registro degli errori e
  chi l'ha preparata riceve l'avviso. In tabella si legge "Respinta, si
  ritenta", con il numero del tentativo e l'ora del prossimo;
- **vale anche da un giro all'altro**: una lettera respinta, poi un'altra PEC
  che parte, poi la stessa lettera respinta di nuovo -> il problema e' suo;
- **respinta quando e' sola in coda**, non c'e' un'altra lettera che lo dica:
  si tratta come un blocco di tutti (pausa, tentativo non contato). Ma **in
  pausa una lettera nuova si prova subito** (chi preme Invia non aspetta la
  fine della pausa): se parte, la pausa finisce li'; se viene respinta, il
  blocco e' confermato e la pausa resta quella di prima, senza allungarsi. Le
  lettere gia' respinte in pausa non si ritentano;
- **non si prova la lettera dopo** quando il rifiuto riguarda di certo tutti:
  il collegamento non si apre, le credenziali non passano, il gestore chiede di
  rallentare (`421`, `45x`, "too many"), il ponte non risponde
  (`bloccoCerto()`).

Con il blocco per indirizzo estero descritto qui sotto vengono respinte tutte:
in quel caso ogni giro fa due tentativi invece di uno, poi si ferma.

### Quando il gestore sospende gli invii (`554 5.7.1 Indirizzo IP bloccato`)

E' successo al primo invio vero: Aruba ha risposto `554 5.7.1 Indirizzo IP
bloccato temporaneamente per sospetto abuso. Contattare assistenza e utilizzare
la Webmail`. **La causa e' che il servizio si collega dall'estero.** Lo dice la
guida di Aruba agli errori della PEC: l'errore compare quando si spedisce da un
programma di posta collegandosi dall'estero via SMTP, e nell'attesa si puo'
usare la webmail. Le funzioni Vercel girano fuori dall'Italia (Stati Uniti; la
funzione delle circolarizzazioni ora a Francoforte, `vercel.json`), e Vercel
non ha una regione italiana: cambiare regione non basta, e infatti da
Francoforte il rifiuto e' lo stesso. La lettura della casella (IMAP) dall'estero
invece passa. Non c'entrano le lettere ne' la password.

**Primo rimedio: farsi autorizzare dal gestore.** Per la casella degli inviti
agli eventi (`revilawngb@pec.it`), che spedisce dallo stesso servizio, il
titolare ha gia' ottenuto l'autorizzazione dall'assistenza del gestore: la
stessa richiesta va fatta per la casella delle circolarizzazioni, citando quel
precedente. Non costa e non richiede altro; ottenuta l'autorizzazione basta
"Riprova adesso".

L'assistenza ha risposto che il rifiuto viene dai controlli automatici di
sicurezza delle caselle PEC, e che per autorizzare la casella le servono:
l'indirizzo IP pubblico della connessione, se e' statico o dinamico, data e ora
esatta dell'ultimo invio fallito, le caselle coinvolte. **L'indirizzo non e'
quello del computer di chi usa l'area riservata**: a spedire e' il servizio. Per
questo, quando il gestore respinge l'indirizzo, il servizio lo rileva subito
dopo il rifiuto (`indirizzoUscita()`: lo chiede a `checkip.amazonaws.com`, poi
a `api.ipify.org`; una lettura, non esce nessun dato) e l'avviso mostra a chi
vede tutto il riquadro "Dati da comunicare all'assistenza del gestore", con il
pulsante Copia: indirizzo e regione, tipo di connessione (dinamico: l'indirizzo
cambia a ogni collegamento), data e ora al secondo, casella. Al team
l'indirizzo non viene mandato. Con un indirizzo dinamico il gestore apre la
casella "verso tutte le reti": le sue protezioni automatiche si riducono,
quindi raccomanda una password complessa, cambiata periodicamente, e la
verifica in due passaggi. Con la verifica in due passaggi il servizio deve
usare la password per i programmi di posta (`CIRC_PEC_PASS`), che scade ogni
sei mesi.

**Secondo rimedio: il ponte (`CIRC_PEC_PROXY`).** Se il gestore non autorizza,
gli invii devono arrivargli da un indirizzo di rete italiano. Il servizio sa
farli passare da un proxy HTTP con credenziali:

    CIRC_PEC_PROXY=http://utente:password@indirizzo:porta

Con la variabile impostata la connessione a `smtps.pec.aruba.it` parte dal
ponte. Dentro il passaggio resta cifrata e verificata contro il nome del server
del gestore: il ponte vede solo traffico cifrato, non la password della casella
ne' le lettere. La lettura della casella continua a collegarsi direttamente.
Nell'area riservata, accanto alla casella, compare "invii dal ponte italiano"
(l'indirizzo solo a chi vede tutto; le credenziali non escono mai dal
servizio). Se la variabile e' scritta male il servizio non spedisce affatto e
lo segnala: senza ponte tornerebbe il rifiuto del gestore, e non si capirebbe
perche'.

**Come si prepara il ponte.** Serve un piccolo server Linux (Ubuntu o Debian)
con indirizzo pubblico italiano, per esempio il taglio piu' piccolo di un
fornitore italiano, in un data center in Italia. Sul server, da amministratore:

    sudo bash ponte-pec.sh

Lo script e' `strumenti/ponte-pec.sh`: installa `tinyproxy`, crea utente e
password, ammette **solo** `smtps.pec.aruba.it` e `imaps.pec.aruba.it` sulle
porte 465 e 993, e alla fine stampa la riga `CIRC_PEC_PROXY=...` da mettere
nelle variabili d'ambiente di Vercel (poi serve un nuovo deployment). Va aperta
la porta 8443 anche nel firewall del fornitore, se ce n'e' uno. Rilanciarlo non
cambia la password.

Provato qui con `tinyproxy` 1.11 e un server di posta finto: con le credenziali
giuste la PEC (con un PDF di 3 MB) passa; password sbagliata, nessuna
credenziale, un'altra destinazione o un'altra porta vengono rifiutate. **Non
provato contro Aruba**: che un indirizzo italiano basti lo dice la guida del
gestore, e si vede solo al primo invio dal ponte.

**Che cosa fa il servizio quando il gestore (o il ponte) rifiuta**
(`lib/circ-giro.js`):

- **le lettere restano in coda e il tentativo non conta.** Quando il blocco e'
  di tutti, il rifiuto non consuma i tre tentativi della lettera: un blocco di
  ore non manda nessuna lettera in "non partita" e non fa partire avvisi a chi
  l'ha preparata;
- **gli invii si fermano per un po', per tutta la coda**: dieci minuti dopo il
  primo rifiuto, poi venti, quaranta, un'ora (e un'ora per i successivi). In
  pausa il giro programmato non apre connessioni di invio; la prima PEC
  accettata azzera tutto;
- **lo dice**: nell'area riservata un avviso riporta la risposta del server, che
  cosa vuol dire e a che ora si riprova (lo vede anche il team, nella pagina
  dell'incarico), e nel registro degli errori c'e' la riga "Il server PEC ha
  sospeso gli invii". L'avviso resta finche' una PEC non parte davvero
  (`meta/circGiro.rifiuto`). La spiegazione cambia con la causa: indirizzo
  estero, ponte che non risponde o con credenziali sbagliate, password della
  casella, troppi invii;
- **il ponte che non risponde e' trattato allo stesso modo** (la lettera non
  c'entra): pausa, avviso, niente "non partita". L'indirizzo del ponte non
  compare nel testo dell'avviso;
- **chi vede tutto puo' riprovare subito** con "Riprova adesso" (azione
  `riprova-invii`): il tentativo resta nel registro delle operazioni.

Un'altra strada, piu' cara e meno diretta: gli "Static IPs" di Vercel (a
pagamento, per progetto) per avere indirizzi fissi da far autorizzare al
gestore; restano indirizzi esteri.

### I solleciti

Si programmano con la lettera: giorno e **orario** di partenza e nuovo termine
per rispondere, per il primo e per il secondo. Partono il giorno e all'ora
indicati (ora italiana; senza orario valgono le 9:00), con un testo diverso
dalla richiesta e fra loro (`paragrafi` in `lib/circ-comune.js`), e riallegano
la lettera. Il giro passa ogni cinque minuti: un sollecito delle 10:30 parte
fra le 10:30 e le 10:35. Giorno e orario si cambiano anche dopo, lettera per
lettera ("Date dei solleciti"), finche' il sollecito non e' partito.

**Un sollecito non parte se la risposta e' arrivata.** Quando il lettore
abbina una risposta a una lettera, i solleciti non ancora partiti diventano
"bloccati"; e il giro lo ricontrolla nella transazione che prende il passo. Per
questo il giro programmato legge la casella *prima* di spedire. Si fermano
anche se la prima PEC non e' stata consegnata (c'e' da correggere l'indirizzo e
reinviare) e se il team segna a mano una risposta arrivata per altra via.

### Ricevute e risposte

Il lettore (`lib/circ-lettore.js`) fa le stesse scelte di `lib/lettore-pec.js`:
casella aperta in **sola lettura**, lettura incrementale con il segnaposto su
Firestore, nessun testo copiato nel database. Le ricevute si agganciano per
Message-ID (quello imposto all'invio, che il gestore ricopia in
`X-Riferimento-Message-ID` e in `daticert.xml`).

**A chi appartiene una risposta.** Con migliaia di lettere a soggetti diversi
(e la stessa banca che riceve lettere per piu' societa') l'abbinamento deve
essere sicuro prima che comodo. Si prova in quest'ordine:

1. il messaggio a cui si risponde (`In-Reply-To` / `References`, sulla busta e
   dentro `postacert.eml`): la nostra PEC, o l'identificativo che il gestore
   le ha dato (annotato all'accettazione);
2. il riferimento `RVL-XXXXXX` nell'oggetto;
3. l'indirizzo di chi scrive, se a quell'indirizzo e' partita una sola lettera,
   oppure piu' lettere di cui una sola ha la societa' revisionata citata
   nell'oggetto.

Se nessuna strada porta a **una** lettera, la risposta non si abbina a caso:
resta fra le **non associate** (`circMessaggi`, stato `non-associato`) con le
lettere candidate, e la associa chi vede tutto. Una risposta automatica ("sono
assente") si elenca sulla lettera ma non ferma i solleciti.

**Quando si legge la casella.** Sempre prima di spedire (un sollecito non deve
partire se la risposta e' gia' arrivata), a richiesta con "Aggiorna ricevute e
risposte", e altrimenti ogni dieci minuti (ogni cinque finche' qualche lettera
partita aspetta ancora le ricevute); mai se nessun incarico ha lettere.
La primissima lettura la fa il giro degli invii *prima* di spedire la prima
PEC: fissa il punto di partenza (da li' in poi) e verifica che la lettura
funzioni. Se la casella non si legge, le lettere restano in coda: spedire senza
poter leggere le ricevute vorrebbe dire non sapere se sono arrivate.

**Aprire e scaricare.** Il testo di una risposta si legge dalla casella al
momento (`leggi`). Ricevute e risposte si scaricano come file `.eml` (il
messaggio intero, con la firma del gestore) e gli allegati come file loro
(`scarica`): il servizio da' i byte a tratti di 2 MB, cosi' come stanno nella
casella, e li ricompone l'area riservata. "Scarica ricevute e risposte" mette
tutto in un archivio ZIP con il riepilogo in Excel.

### L'amministratore: cancellare e riassociare

Una lettera o una risposta finita sul portale per errore si toglie; una
risposta abbinata alla lettera sbagliata si sposta su quella giusta. Lo fa solo
l'amministratore, dalla scheda della lettera, e **ogni azione resta nel
registro delle operazioni** con quello che c'era: dopo, e' l'unica traccia.

| Azione | Che cosa fa |
|---|---|
| `cancella-lettera` | toglie dal portale UNA lettera: scheda, PDF, date dei solleciti, indice dei riferimenti, ricevute e risposte abbinate. Vuole la conferma. Nel registro resta il riepilogo della lettera (destinatario, PEC, stato, date di invio, consegna e risposta) e il motivo scritto da chi cancella. Se la PEC era gia' partita, le risposte che arriveranno finiranno fra le non associate |
| `risposta-cancella` | toglie una risposta dalla lettera; il messaggio resta nella casella PEC e non torna fra le non associate |
| `risposta-sposta` | sposta la risposta su un'altra lettera, dello stesso incarico o di un altro (per riferimento `RVL-XXXXXX`). Due voci nel registro: lo spostamento sull'incarico di partenza (da quale lettera a quale), l'arrivo su quello di destinazione |
| `risposta-dissocia` | rimette la risposta fra le "non associate", da dove si associa o si scarta come le altre |

Quando una risposta esce da una lettera, la lettera resta "con risposta" se ne
ha un'altra vera; altrimenti **torna senza risposta e i solleciti che la
risposta aveva fermato ripartono**, se la loro data non e' passata. Sulla
lettera di arrivo i solleciti in programma si fermano, come per ogni risposta,
e chi l'ha preparata riceve l'avviso. Una lettera con una PEC che sta partendo
in quel momento non si cancella: si riprova un minuto dopo.

### Il registro degli errori

Tutto quello che va storto finisce in un posto solo (`lib/circ-errori.js`,
raccolta `circErrori`), e la casella dello studio viene avvisata per email:

| Tipo | Che cosa |
|---|---|
| Recapito | la PEC non e' stata accettata dal gestore o non e' stata consegnata (un preavviso di mancata consegna entra come "da tenere d'occhio") |
| Invio | la lettera non e' partita: rifiuto del server per quel destinatario, PDF non piu' leggibile, tre tentativi rimasti senza esito |
| Server PEC | il server ha sospeso gli invii (tetto superato, indirizzo bloccato, password): le lettere restano in coda, con l'ora del prossimo tentativo e la spiegazione |
| Casella PEC | la casella rifiuta la password (subito), non si legge per due giri di fila, o un messaggio non si e' potuto leggere |
| Servizio | un errore imprevisto di un'azione dell'area riservata o del giro programmato |

**Una riga per problema.** Ogni errore ha una chiave (la lettera e il passo,
oppure "casella", "server"): se si ripresenta mentre la riga e' aperta si
aggiornano il conteggio e la data, senza un'altra email. Nell'area riservata
(scheda "Errori", per l'amministratore e i supervisori) si **spunta** quando e'
risolto; se lo stesso problema torna *dopo* la spunta, la riga si riapre da
sola e l'avviso riparte. Togliendo la spunta si riapre a mano.

**L'email** parte dal giro programmato, quindi entro cinque minuti, ed e' **una
sola** per tutti gli errori nuovi: cinquanta lettere non consegnate non
diventano cinquanta messaggi. Parte dalla posta ordinaria del servizio
(`SMTP_*`, mittente `SMTP_FROM_EMAIL`), non dalla casella PEC. Arriva sempre
alla **casella dello studio**, `revilawlazio@revilaw.it` (si cambia con
`CIRC_AVVISI_EMAIL`, anche piu' indirizzi separati da virgola); ai supervisori
se l'amministratore lo sceglie dalle "Impostazioni" (`avvisaSupervisori` in
`meta/circolarizzazioni`). Non arriva piu' al titolare. Se l'email non parte,
gli errori restano da avvisare e ci riprova il giro dopo.

Quello che il registro **non** puo' dire: se e' il giro programmato a non
partire affatto (per esempio `CRON_SECRET` mancante) non c'e' nessuno che
scriva l'errore. Si vede dai Request Logs di Vercel, dove `/api/circolarizzazioni`
deve comparire ogni cinque minuti.

### Il registro delle operazioni: chi ha fatto che cosa

Ogni azione che cambia qualcosa lascia una voce nella raccolta `circRegistro`
(`lib/circ-registro.js`), con **chi** l'ha fatta (la persona entrata davvero
e, se lavora come collaboratore, l'utente per conto del quale ha agito),
**quando**, su quale incarico, area e lettera, e **che cosa e' cambiato**:

| Operazione | Che cosa resta scritto |
|---|---|
| Lettera preparata e messa in coda | destinatario, PEC, tipologia, date, saldo e nota; il nome, il peso e l'**impronta SHA-256** del PDF; se il PDF e' salito dal computer o dalla bozza |
| Solleciti modificati / annullati | le date di prima e quelle di dopo |
| Lettera annullata | che la PEC non era ancora partita |
| Risposta segnata a mano / tolta | la nota scritta da chi l'ha segnata, e i solleciti che si fermano o ripartono |
| Lettera reinviata | l'indirizzo di prima e quello di dopo |
| Risposta associata / messaggio scartato | mittente, data e oggetto del messaggio, e a quale lettera e' stato associato |
| Errore segnato come risolto / riaperto | quali errori, e la nota |
| Supervisori e destinatari degli avvisi | l'elenco di prima e quello di dopo |
| Bozza svuotata | quante righe non inviate sono state tolte |
| Dati dell'incarico cancellati | il **riepilogo di ogni lettera tolta**: a chi, da chi e quando e' stata preparata, quando e' partita, se e' stata consegnata, i solleciti, la risposta |
| Pulizie automatiche | quanti PDF scaduti e quante bozze ferme sono stati tolti (a nome del servizio) |

Tre regole:

- **Le voci non si cancellano e non si modificano.** La raccolta non ha regole
  Firestore: dal browser non si scrive, e il servizio sa solo aggiungere. Il
  registro resta anche quando l'amministratore toglie dal portale i dati di un
  incarico: e' li' apposta, con il riepilogo delle lettere tolte.
- **Un'azione rifiutata non lascia voci**; i salvataggi automatici della bozza
  nemmeno. Quello che il servizio fa da solo lettera per lettera (la PEC che
  parte, le ricevute, la risposta abbinata) sta sulla scheda della lettera, e
  finisce nel riepilogo quando l'incarico viene cancellato.
- **Se la voce non si riesce a scrivere** l'azione vale lo stesso (a quel
  punto e' gia' avvenuta), ma nasce un errore nel registro degli errori, cosi'
  chi amministra lo viene a sapere per email.

Si legge con l'azione `registro`: quello **di un incarico** chi lo segue
(scheda "Registro" nella pagina dell'incarico, con le operazioni dell'area
aperta e quelle che riguardano tutto l'incarico); quello **generale**, con
anche impostazioni ed errori, l'amministratore e i supervisori (scheda
"Registro" della sezione, duecento voci per volta dalla piu' recente). Tutti e
due si filtrano per persona, operazione e periodo e si scaricano in Excel.

Non ha una scadenza: ogni voce pesa meno di un kilobyte (di piu' solo quelle
delle cancellazioni, che portano il riepilogo), quindi 5.000 lettere fanno
pochi megabyte. Contiene denominazioni e indirizzi PEC dei destinatari: se un
giorno servisse un termine di conservazione, va aggiunto alle pulizie.

### Le email a chi ha inviato la lettera: ricevute, risposte, PEC non partite

Chi prepara una lettera riceve per email (`lib/circ-avvisi.js`, raccolta
`circAvvisi`), al suo indirizzo:

- **ogni ricevuta della sua PEC, buona o cattiva**: accettazione, consegna,
  non accettazione, mancata consegna, preavviso di mancata consegna; vale anche
  per i solleciti. **Con il file della ricevuta allegato**, cosi' com'e' nella
  casella PEC (un `.eml` con la firma del gestore): e' la prova da tenere nelle
  carte di lavoro, e non serve piu' andarla a scaricare. Per una PEC non
  accettata o non consegnata l'email dice anche di controllare l'indirizzo su
  INI-PEC e di reinviare;
- la notizia che la PEC **non e' partita** (non c'e' ricevuta: non e' uscita);
- la notizia che **e' arrivata la risposta**, anche quando l'ha associata a
  mano chi amministra: con mittente, data e nomi degli allegati, e il
  promemoria di salvarla nelle carte di lavoro. Una risposta automatica ("sono
  assente") non avvisa nessuno.

Vale per tutti allo stesso modo, amministratore compreso: gli errori del
portale vanno alla casella dello studio, le ricevute a chi ha inviato.

Le notizie si mettono in coda e le spedisce il giro programmato: **una email
per persona a ogni giro**, con tutte le sue novita' (trenta ricevute lette
insieme non diventano trenta messaggi). Dalla coda si toglie solo quello che e'
partito: il resto ci riprova al giro dopo. Stessa posta ordinaria degli errori
(`SMTP_*`). Una ricevuta riletta (il gestore la rimanda, la cartella viene
rigenerata) non dice niente di nuovo e non fa partire una seconda email.

**I file allegati.** Nel database non c'e' il testo dei messaggi: il file si va
a prendere nella casella PEC al momento di spedire, con un collegamento solo
per tutto il giro (`LETTORE.sessione`).

- In una email stanno al massimo 25 file e `CIRC_EMAIL_ALLEGATI_MB` megabyte
  di file (di base 10: in base64 pesano un terzo in piu', e i server di posta
  di norma si fermano a 20-25 MB). Se le ricevute di un giro pesano di piu', le
  email diventano due o piu'. Una ricevuta di consegna contiene la lettera
  originale: con PDF grandi, poche per email.
- Una ricevuta che **da sola** supera il tetto parte senza file, con
  l'indicazione di scaricarla dall'area riservata.
- Se la casella in quel momento **non risponde**, la ricevuta aspetta il giro
  dopo, fino a mezz'ora; poi parte senza file. Le notizie senza file (risposte,
  PEC non partite) non aspettano.
- Se il server di posta **respinge l'email per il peso** (552), dopo tre
  tentativi la notizia parte senza file. Un guasto qualunque della posta non
  conta come tentativo: quando la posta riparte, il file c'e'.

### Le PEC da associare, alla casella dello studio

Un messaggio arrivato nella casella PEC che il portale non sa attribuire a una
lettera (vedi "A chi appartiene una risposta") resta fra le "non associate", e
finche' resta li' **i solleciti di quella lettera partono lo stesso**. Per
questo viene segnalato per email (`AVVISI.spedisciDaAssociare`): alla stessa
casella degli errori (`CIRC_AVVISI_EMAIL`, di base `revilawlazio@revilaw.it`) e
ai supervisori se ricevono anche gli errori.

- Una email per giro con tutti i messaggi nuovi: da chi arrivano, se sono PEC o
  posta ordinaria, oggetto, nomi degli allegati e le lettere a cui potrebbero
  riferirsi (societa', destinatario, riferimento). **Con il messaggio
  allegato** (`.eml`), con gli stessi limiti di peso e la stessa attesa delle
  ricevute.
- Per lo stesso messaggio l'avviso parte una volta sola (`avvisato` su
  `circMessaggi`); nell'area riservata, accanto alla data, si legge quando e'
  stato segnalato.
- Non si segnala una risposta che l'amministratore ha **rimesso a mano** fra le
  non associate (lo sa gia'), ne' un messaggio rimasto li' da piu' di trenta
  giorni.
- L'associazione si fa sempre dall'area riservata (amministratore o
  supervisori): l'email serve a saperlo subito e a leggere il messaggio.

### Gli incarichi "per conto di": altre caselle, lettere inviate da altri, risposte inoltrate

In alcuni incarichi lo studio lavora **per conto di chi ha la revisione
legale**: il collegio sindacale, il sindaco unico o un'altra societa' di
revisione. Per questi incarichi cambiano tre cose.

**1. Le lettere partono da un'altra PEC, a nome di chi ha la revisione.**
L'amministratore (o un supervisore della sezione) apre l'incarico e preme
**«Indica per conto di chi»**: sceglie il tipo (collegio sindacale, sindaco
unico, societa' di revisione, altro), scrive il nome come deve comparire sulle
lettere (per esempio `Collegio sindacale di ALFA S.r.l.`), sceglie la casella
PEC da cui partono e, se serve, fino a cinque indirizzi email a cui inoltrare
le risposte. Il team vede il riquadro ma non lo modifica; ogni cambio resta nel
registro delle operazioni (azione `committente`, con il prima e il dopo).

Da quel momento le nuove lettere dell'incarico:

- partono dalla casella scelta (`CIRC_PEC2_…`), con il nome di chi ha la
  revisione come mittente;
- hanno l'intestazione, il riquadro ("Soggetto incaricato della revisione
  legale") e la firma a nome suo: il testo non presenta lo studio come
  revisore. «Vedi il testo della PEC» mostra come arrivano;
- portano con se' la casella e il nome: i solleciti partono dalla stessa
  casella con lo stesso nome anche se l'impostazione cambia dopo. Le lettere
  gia' partite restano sulla casella da cui sono partite.

**Ogni casella e' letta e spedita per conto suo.** Il giro programmato legge
tutte le caselle configurate (ricevute e risposte si abbinano solo alle lettere
partite da quella casella); se il gestore sospende gli invii di una casella,
la pausa vale solo per quella e le lettere delle altre continuano a partire.
Lo stato di ogni casella e' nelle Impostazioni della sezione («Le caselle
PEC»). La seconda casella, se e' di Aruba, ha lo stesso problema della prima
con gli invii dall'estero: va autorizzata allo stesso modo, o passa dal ponte
(`CIRC_PEC2_PROXY`, oppure quello dello studio). Vedi "Quando il gestore
sospende gli invii".

**2. Alcune lettere le manda qualcun altro.** In «Nuove lettere», con la
spunta **«Alcune lettere le invia un altro soggetto»** (gia' accesa negli
incarichi "per conto di"), compare la colonna **«Chi la invia»**: "Noi, dal
portale" oppure la societa' di revisione, il collegio sindacale o il sindaco,
il revisore del gruppo (EY, PwC, Deloitte, KPMG…: va scritto il nome) o un
altro soggetto. Le lettere inviate da altri si registrano senza PEC, senza PDF
e senza date: in tabella compaiono come **«A cura di altri»**. Quando la
risposta arriva, si apre la lettera e si preme **«Risposta ricevuta»**,
scrivendo come e' arrivata. Contano nei numeri e nel report (lettere, "a cura
di altri", risposte). Nel registro: `lettera-esterna`.

**3. Le risposte si inoltrano anche a chi ha la revisione.** Se sull'incarico
ci sono indirizzi di inoltro, ogni risposta abbinata a una lettera (dal giro o
associata a mano) entra in coda (`circInoltri`, una riga per lettera e
messaggio: la stessa risposta non parte due volte). Il giro programmato prende
dalla casella PEC il testo e gli allegati (nel database non ci sono) e li
spedisce per posta ordinaria, con il messaggio originale `.eml` quando ci sta;
oltre `CIRC_EMAIL_ALLEGATI_MB` le email diventano piu' d'una. Rispondi a: chi
ha preparato la lettera. L'oggetto e' `Circolarizzazione <societa'>: risposta
di <destinatario> (rif. <codice>)`. Se la casella o la posta non rispondono si
riprova al giro dopo; dopo due ore l'inoltro va nel registro degli errori, e si
continua a provare per tre giorni. L'inoltro fatto resta scritto sulla
risposta ("inoltrata a … il …") e nel registro (`risposta-inoltrata`).

### Copie, inoltri e indirizzi per la risposta (incarichi attivati dall'amministratore)

Sono un'opzione per incarico che **attiva solo l'amministratore** (azione
`copie-attiva`, `{ incaricoId, attive }`; campo `copieAttive` di
`meta/circolarizzazioni`; registro `copie-attivate`). Negli incarichi non
attivati non si usano (gestione normale): il profilo non le porta, le lettere
non le fissano, le risposte non si inoltrano per questa via, l'azione `copie`
risponde 403. Disattivate, i valori restano salvati e tornano riattivandole.

Negli incarichi attivati chi ci lavora (team, responsabile dell'incarico e
della qualita'; non chi ha la sola visualizzazione) puo' indicare, con
l'azione `copie` (`{ incaricoId, copie: { cc, inoltro, rispondi } }`, `null`
per togliere i valori):

| Campo | Che cosa fa |
|---|---|
| `cc` (fino a 5) | la PEC parte in copia a questi indirizzi, al primo invio e ai solleciti |
| `inoltro` (fino a 5) | ogni risposta del destinatario si inoltra per posta ordinaria (lib/circ-inoltri.js), anche se l'incarico non e' "per conto di"; si sommano a quelli del committente |
| `rispondi` (tipologia -> indirizzo) | il testo della PEC chiede di inviare la risposta anche a quell'indirizzo (per esempio l'organo di controllo di un gruppo); l'anteprima lo mostra |

Stanno in `meta/circolarizzazioni`, campo `copie`. Copie e indirizzo si
**fissano sulla lettera** quando e' preparata (`copie` della scheda in
`circInvii`): cambiarli vale per le lettere nuove, i solleciti di quelle gia'
preparate partono come il loro primo invio. L'inoltro vale per ogni risposta
che arriva. Ogni cambio va nel registro (`copie-incarico`), campo per campo.

**Chi e' in copia non e' il destinatario**:

- la ricevuta di consegna di una copia si ignora (come prima); quella di
  mancata consegna (`<consegna>` diversa dal destinatario) non tocca la
  lettera e diventa un avviso nel registro degli errori;
- un messaggio che arriva da chi e' in copia (per esempio un «rispondi a
  tutti» del revisore del gruppo) resta sulla lettera con `copia: true`, ma
  non e' la risposta: i solleciti restano, niente avviso a chi ha preparato la
  lettera e niente inoltro.

    node prove/circ-copie.prove.js

### Autorizzazione della societa' (tutti gli incarichi, obbligatoria)

Con la nuova procedura il cliente non firma piu' le singole lettere: firma
**una** lettera di autorizzazione, con cui la societa' fa proprie le richieste,
autorizza Revilaw a inviarle a suo nome e autorizza i destinatari a rispondere
direttamente al revisore. Il portale allega quel PDF, sempre lo stesso, a ogni
PEC dell'incarico, e mette in copia la PEC della societa' indicata con
l'autorizzazione (lib/circ-autorizzazioni.js).

Vale per **tutti gli incarichi**, senza niente da attivare (le copie e gli
indirizzi per la risposta sono un'altra cosa), ed e' **obbligatoria**: le PEC
partono solo con l'autorizzazione della societa' verificata. Chi lavora
sull'incarico (non chi ha la sola visualizzazione):

| Azione | Che cosa fa |
|---|---|
| `autorizzazione-nuova` `{ incaricoId, nome, dimensione, data, firmatario, ruolo }` | la scheda in `circAutorizzazioni` (ruolo `legale` o `procuratore`; data non nel futuro; PDF fino a `CIRC_PDF_MAX_MB`) |
| `autorizzazione-pezzo` `{ incaricoId, id, n, dati }` | il PDF a pezzi, come le lettere; con l'ultimo si controlla che sia un PDF, se ne prende l'impronta e diventa quella in uso (registro `autorizzazione-caricata`, con l'impronta); quella di prima resta salvata come `sostituita` |
| `autorizzazione-verifica` `{ incaricoId, verificati }` | "poteri del firmatario verificati" sull'autorizzazione in uso (registro `autorizzazione-verificata`); una nuova autorizzazione va verificata di nuovo |
| `autorizzazione-togli` `{ incaricoId }` | toglie quella in uso (registro `autorizzazione-tolta`); il PDF resta salvato |
| `autorizzazione-leggi` `{ incaricoId, id, n }` | un pezzo del PDF, per aprirlo (anche in sola visualizzazione; solo autorizzazioni di quell'incarico) |

Quella in uso sta in `meta/circolarizzazioni`, campo `autorizzazioni`, e
arriva all'area riservata nel profilo (`autorizzazione`). **Senza
autorizzazione, o finche' i poteri del firmatario non sono verificati, `crea`
risponde 409**: le lettere dell'incarico non si preparano ("nessun invio senza
autorizzazione firmata e poteri verificati"). Se la verifica viene tolta, il giro
non spedisce le PEC in programma con quell'autorizzazione: restano in coda con
il motivo e si riguardano ogni mezz'ora, finche' non e' verificata di nuovo.
La PEC della societa' (`pec`, obbligatoria nel caricamento) va in copia di ogni
PEC: per il lettore e' come le altre copie (C.copiaDi), quindi le sue ricevute e
i suoi messaggi non cambiano lo stato della lettera. Le lettere preparate prima
di questa regola, senza autorizzazione, finiscono il loro giro com'erano nate.
**Allegarla o no** (azione `autorizzazione-allega`, `{ incaricoId, allega }`;
campo `autorizzazioneEsclusa` di `meta/circolarizzazioni`; registro
`autorizzazione-allegata`): di base si allega. La tolgono o la rimettono solo
gli equity partner, i responsabili della qualita' (dello studio o
dell'incarico) e l'amministratore; tolta, `crea` non la chiede e le lettere
partono senza, come prima (firmate dalla societa'). Gli stessi, oltre a chi vede
tutto, impostano "per conto di" e la casella di invio (azione `committente`);
a loro lo `stato` manda anche l'elenco delle caselle (senza credenziali).
Negli incarichi "per conto di" il testo della PEC dice che la societa' autorizza
a rispondere "direttamente al soggetto incaricato della revisione legale
(nome)"; i modelli di autorizzazione e di lettera per questi incarichi sono le
versioni "per conto di" negli Strumenti di revisione.
Le lettere "a cura di altri" si registrano lo stesso: non partono dal portale.

L'autorizzazione si **fissa sulla lettera** quando e' preparata
(`autorizzazione` della scheda in `circInvii`, con id e impronta): la PEC parte
con due allegati, la lettera e l'autorizzazione (lib/circ-giro.js; se il file
non c'e' piu' o l'impronta non torna, la lettera va in errore invece di
partire senza), al primo invio e ai solleciti. Il testo della PEC dice chi l'ha
firmata, in che veste e quando; l'anteprima mostra l'allegato. Sostituirla o
toglierla vale per le lettere nuove: per questo i PDF in `circAutorizzazioni`
non si cancellano finche' l'incarico e' in corso. A lavoro concluso, quando
l'amministratore toglie i dati dell'incarico (`cancella-incarico`), vanno via
anche le sue autorizzazioni, e il registro lo dice.

### I dati non restano sul portale

Ai team l'area riservata lo dice in ogni pagina: ricevute e risposte vanno
salvate nelle carte di lavoro, perche' a lavoro concluso i dati si cancellano.

- **Il PDF** della lettera si toglie da solo **365 giorni dopo che la lettera
  e' stata preparata** (`CIRC_PDF_GIORNI`), e comunque mai prima dell'ultimo
  sollecito in programma. La scheda resta, con ricevute e risposte; il PDF
  resta anche nella ricevuta di consegna, dentro la casella PEC.
- **Le schede** di un incarico le cancella l'amministratore dalla pagina
  dell'incarico ("Cancella i dati di questo incarico", azione
  `cancella-incarico`): schede, PDF, indice dei riferimenti. I solleciti ancora
  in programma non partono piu'.
- **I messaggi** restano nella casella PEC, che e' l'archivio con valore legale.
- **Il registro delle operazioni** resta: chi ha fatto che cosa non si
  cancella con i dati dell'incarico (vedi sopra).
- Le lettere rimaste a meta' (caricamento del PDF interrotto) si tolgono dopo
  un giorno.
- **Le bozze** delle nuove lettere non inviate si tolgono, righe e PDF, dopo
  `CIRC_BOZZA_GIORNI` (30) dall'ultima modifica.

### Quanto spazio occupa, e che cosa costa

Su **Firestore** pesano quasi solo i PDF delle lettere, tenuti a pezzi sotto
ogni scheda per `CIRC_PDF_GIORNI`: 5.000 lettere da mezzo megabyte sono circa
2,5 GB per un anno. Tutto il resto (schede, indice, segnaposto dei messaggi)
sta in poche decine di megabyte: il testo e gli allegati delle risposte non
vengono mai copiati, restano nella casella PEC. Le **bozze** occupano spazio
solo finche' non si inviano: il PDF di una riga passa dalla bozza alla lettera,
non resta in due posti. Costano invece qualche scrittura in piu': una per ogni
salvataggio automatico (pochi secondi dopo l'ultima modifica) e, per ogni PDF,
i suoi pezzi piu' due di servizio, alla salita e di nuovo all'invio.

> **Il piano gratuito di Firebase (Spark) non basta per questi volumi.** Ha un
> tetto di 1 GiB di dati e di 20.000 scritture al giorno, e sono tetti di
> TUTTO il database, cioe' di tutta l'area riservata: superati, si ferma ogni
> salvataggio, non solo le circolarizzazioni. Ogni lettera costa una ventina
> di scritture fra preparazione, invio e ricevute: mille lettere in un giorno
> esauriscono da sole la quota. Prima di usare la funzione a pieno regime il
> progetto va portato sul piano a consumo (Blaze), dove quelle quote restano
> gratuite e si paga solo l'eccedenza: qualche euro l'anno per lo spazio dei
> PDF, centesimi per le operazioni. Conviene impostare un avviso di spesa.

Su **Vercel** non resta niente: il giro programmato a riposo dura un secondo,
legge poche righe e non scrive. La **casella PEC** invece si riempie: ogni
ricevuta di consegna completa contiene la lettera con il suo PDF, e a quelle si
aggiungono le risposte. Va tenuta d'occhio (e svuotata o archiviata): a casella
piena le risposte dei terzi vengono respinte.

### La verifica di magazzino: la check list dell'inventario per incarico

La carta «Inventario di magazzino» degli Strumenti di revisione diventa una
check list per incarico e per esercizio (`lib/circ-magazzino.js`), nella
sezione **Verifica di magazzino** dell'area riservata (pulsante «Check list»
accanto ad «Apri» nella riga dell'inventario del piano, e nella carta al
passo 1). **Il portale non manda email**: il testo dell'email di inizio (quello
della carta, con le date dell'esercizio scelto al posto di quelle del modello)
e quello dei solleciti (con i soli documenti che mancano) li prepara l'area
riservata; il team li copia, li manda dalla propria casella e segna nel
portale che sono partiti.

| Che cosa | Come si segna |
|---|---|
| Passi da 1 a 29 della carta, nelle sue quattro fasi (il 30, il modulo per i controlli di qualita', resta nella carta) | fatto, non necessario (con il perche', obbligatorio) o di nuovo da fare; alcuni chiedono una data o un testo (a chi e' stata mandata l'email, le merci di terzi in magazzino, chi ha partecipato alla conta, gli ultimi DDT di entrata e di uscita per il cut-off, la data del verbale) |
| Passi dei documenti (2-6 e 15) | sono fatti quando i loro documenti sono arrivati o non servono: ogni documento si segna ricevuto (con la data) o non serve |
| Dati dell'inventario | inizio e fine (con le due date il passo 2 e' fatto), luoghi, referente, merci presso terzi (con la risposta il passo 6 e' fatto; con «no» il passo 7, il depositario, non serve) |
| Solleciti | i documenti sollecitati, chi e quando, una nota (a chi e' stato mandato) |
| Verifica che non si svolge | per l'esercizio la verifica di magazzino non si svolge (per esempio la societa' non ha rimanenze), con le note (obbligatorie); si segna dall'elenco (pulsante «Non si svolge» accanto ad «Apri», finche' la check list non e' cominciata) o dalla pagina dell'incarico; si riapre quando si vuole. L'elenco mostra le note, chi e quando (`nonApplicabileNote`, `nonApplicabileDa`, `nonApplicabileIl` nel riepilogo) |

Il depositario delle merci presso terzi (passo 7) si circolarizza dalle
circolarizzazioni obbligatorie dell'incarico, tipologia «Depositari di merci»:
il pulsante del passo apre quella pagina.

I passi della check list hanno gli stessi numeri della carta: se la carta
cambia (passi aggiunti o tolti), `PASSI` in `lib/circ-magazzino.js` cambia
insieme. Dicembre 2026: la carta e' passata da 22 a 30 passi dopo il confronto
con il modello di revisione «Gestione incarichi» (memorandum della conta,
merci di terzi, ultimi DDT, roll-back, market test, analisi finale); la check
list non era ancora pubblicata, quindi nessuna scheda salvata e' cambiata di
numero.

**Chi vede e chi modifica** e' lo stesso delle circolarizzazioni: il team, il
responsabile dell'incarico e quello della qualita' lavorano sui loro
incarichi; equity e founding partner vedono gli altri in sola visualizzazione,
coordinatore e vice coordinatore territoriale quelli del loro territorio;
l'amministratore e i supervisori vedono e modificano tutto. Lo controlla il
servizio, azione per azione (`magazzino-stato`, `magazzino-incarico`,
`magazzino-salva`, `magazzino-sollecito`, `magazzino-registro` di
`/api/circolarizzazioni`).

I dati stanno in `circMagazzino`, un documento per incarico ed esercizio
(`<incarico>~<anno>`), **senza regole Firestore** come le altre raccolte delle
circolarizzazioni. Ogni modifica si fa in una transazione (due persone che
spuntano passi diversi nello stesso momento non si cancellano a vicenda) e
lascia una voce nel registro delle operazioni (`circRegistro`, area
`magazzino`), con il prima e il dopo di ogni campo; salvare la stessa cosa non
scrive niente. Il registro di magazzino si legge a parte (scheda «Registro»
nella pagina dell'incarico; quello di tutti gli incarichi, per chi vede tutto,
nella pagina della sezione), e il registro delle PEC non mostra le voci di
magazzino.

La pagina dell'incarico stampa il **report della check list** (A4 verticale:
dati dell'inventario, passi con chi li ha segnati e quando, documenti,
solleciti, firme), da allegare nella carta 3.4.4.

### Le procedure che per una societa' non si svolgono

Non tutte le societa' hanno bisogno di tutte le procedure: chi non ha crediti
verso clienti ne' debiti verso fornitori significativi non fa la
circolarizzazione clienti e fornitori, chi non ha magazzino non fa la
verifica di magazzino. Chi lavora sull'incarico lo segna, **per l'esercizio e
con le note obbligatorie** che spiegano perche'; chi controlla trova la
procedura chiusa con il motivo, e il registro dice chi l'ha segnata e quando.

- **Verifica di magazzino**: e' il segno `nonApplicabile` della check list
  (le note restano nel campo `motivo`), vedi sopra.
- **Circolarizzazioni** (le due aree, obbligatorie e clienti e fornitori):
  `lib/circ-non-svolte.js`, raccolta `circNonSvolte`, un documento per
  incarico, area ed esercizio (`<incarico>~<area>~<anno>`) con note, chi e
  quando; **senza regole Firestore** come le altre raccolte delle
  circolarizzazioni. L'azione `non-svolta` di `/api/circolarizzazioni`
  (`{ incaricoId, ambito, esercizio, nonSvolta, note }`) la segna o la
  riapre (alla riapertura il documento si cancella: la storia resta nel
  registro, azione `procedura-non-svolta`, con le note). Solo chi lavora
  sull'incarico, non chi ha la sola visualizzazione. Un'area che ha gia'
  lettere non annullate per l'esercizio (anno della data di bilancio) non si
  chiude. Nell'area chiusa `crea` rifiuta le lettere di quell'esercizio (409);
  per gli altri esercizi si'. `stato` ed `elenco` portano, per ogni incarico,
  le aree che non si svolgono nell'esercizio corrente (`nonSvolte`), con una
  sola lettura in piu' qualunque sia il numero degli incarichi.

L'esercizio e' quello della revisione in corso: fino ad agosto l'anno prima,
da settembre l'anno in corso (come la verifica di magazzino).

    node prove/circ-non-svolte.prove.js

### Le prove

    node prove/circolarizzazioni.prove.js

Firestore, il server di posta e la casella sono finti (`prove/circ-finti.js`),
il codice provato e' quello vero: permessi, PDF, invii concorrenti, ricevute,
solleciti e blocco alla risposta, abbinamento delle risposte, giro interrotto,
tetto orario, registro degli errori (una riga per problema, una sola email,
spunta e riapertura), avvisi a chi ha inviato la lettera, aree con i loro
conteggi, saldo e note, la bozza sul portale (ripresa da un altro computer,
conflitto fra due computer, PDF preso dalla bozza all'invio, scadenza),
l'orario dei solleciti (parte all'ora scelta e non prima, senza orario alle
9:00, le date di ogni riga nella bozza), il
registro delle operazioni (una voce per ogni azione riuscita, nessuna per
quelle rifiutate, chi lo legge, che resta dopo la cancellazione), le letture
della pagina degli incarichi (poche, e non crescono con gli incarichi), il
gestore che respinge il servizio (pausa che cresce, nessun tentativo in pausa,
la lettera che non consuma i tentativi, ripresa a mano, avviso che resta
finche' una PEC non parte), una PEC bloccata che non tiene ferme le altre (le
altre partono nello stesso giro, la respinta si ritenta da sola e al terzo
rifiuto va in "non partita", la lettera nuova provata in pausa, il blocco di
tutti che non allunga la pausa), il ponte (gli invii passano di li', il ponte
spento o con credenziali sbagliate, la variabile scritta male, l'indirizzo che
non esce dal servizio), i dati per l'assistenza del gestore (indirizzo di
uscita rilevato al rifiuto, non mandato al team), l'amministratore che
cancella e riassocia (solo lui, solleciti che ripartono, registro con il
riepilogo), equity e founding partner in sola visualizzazione (leggono tutto,
ogni modifica rifiutata), coordinatore e vice coordinatore territoriale (il
territorio in sola visualizzazione, i propri incarichi in lavoro anche fuori
regione, niente oltre il territorio), cancellazione.

Gli incarichi "per conto di" hanno le loro prove:

    node prove/circ-caselle.prove.js

chi puo' impostarli, la lettera che parte dalla seconda casella con il nome di
chi ha la revisione (anche i solleciti, anche se l'impostazione cambia dopo),
ricevute e risposte lette e abbinate per casella, la pausa di una casella che
non ferma l'altra, le lettere inviate da altri (senza PEC e senza PDF, segnate
a mano, contate), l'inoltro delle risposte (allegati, una volta sola, diviso
oltre il tetto, errori e ripresa), il registro.

La verifica di magazzino ha le sue:

    node prove/circ-magazzino.prove.js

chi vede e chi modifica (il partner senza ruolo legge soltanto, chi non segue
l'incarico non la vede), i passi con chi e quando, i passi dei documenti che si
completano da soli, il depositario che non serve senza merci presso terzi,
date e scelte sbagliate respinte, una voce di registro per ogni modifica (e
nessuna per quelle che non cambiano niente), i solleciti, l'incarico senza
magazzino, gli esercizi separati, tre modifiche insieme, i due registri
separati.

Per provare **la sezione nell'area riservata senza spedire niente** c'e' un
banco di prova locale, con lo stesso codice e gli stessi finti:

    node prove/circolarizzazioni.banco.js 8790

L'area riservata in modalita' dimostrativa lo usa se prima di caricarla si
imposta `window.RV_CIRCOLARIZZAZIONI_URL = 'http://127.0.0.1:8790/api/circolarizzazioni'`.
In quella modalita' si presenta con `demo:<indirizzo della sessione>`, che solo
il banco accetta: il servizio vero verifica il gettone Firebase e lo rifiuta.

## Nuova iscrizione dal sito (`/api/iscrizione-nuova`)

Endpoint **pubblico**: lo chiama il form dell'evento sul sito, in parallelo al
solito invio al foglio Google. Scrive la scheda nella collezione Firestore
`iscrizioni` usando l'account di servizio (Admin SDK), quindi le regole di
sicurezza non entrano in gioco e nessuno puo scrivere sul database dal browser.

Protezioni: accetta solo POST, solo i campi noti e con lunghezza massima, esige
`pagina` (l'evento) e almeno un recapito, valida l'indirizzo email, limita gli
invii dallo stesso IP (8 ogni 10 minuti) e non restituisce mai dati.
L'identificativo del documento deriva da email e data, quindi un doppio invio
aggiorna la stessa scheda invece di creare un duplicato.

Nessuna configurazione aggiuntiva: usa `FIREBASE_SERVICE_ACCOUNT`, gia presente.
Per collegare un altro form basta aggiungere nella pagina un secondo `fetch` a
questo indirizzo con lo stesso payload (vedi `napoli_ottobre_2026/script.js`).

## Domande dal sito (`/contatti/`, dentro `/api/iscrizione-nuova`)

La pagina `https://nextgenerationbusiness.it/contatti/` raccoglie le domande
su tutti i temi del sito e sugli eventi. Manda `azione: "domanda-sito"` a
`/api/iscrizione-nuova` (text/plain, come gli altri moduli), **senza
`pagina`**: l'azione si smista prima della scrittura generica, e una domanda
non diventa mai una riga fra le iscrizioni. Il lavoro sta in
`lib/domande-sito.js`.

- **Campi**: `nome`, `cognome`, `email`, `tema` e `messaggio` (fino a 2000
  caratteri; puo' mancare solo per "mail di conferma non ricevuta"),
  `privacy: true`; facoltativi `telefono`, `azienda`, `marketing`. Per
  `tema: 'eventi'` anche `evento` e `motivo`. Gli identificativi li
  controlla il servizio: uno sconosciuto vale `altro`.
  - `tema`: eventi, governance, assetti, revisione, modello-231, tcf,
    legalita, ia, credito, bandi, crisi, esg, altro
  - `evento`: milano-2027, milano-2027-aderenti, napoli-2026, roma-2026,
    verona-2026, altro
  - `motivo`: mail-non-ricevuta, modifica-annulla, info, diretta,
    sponsor-relatore, altro
- **I freni**: il campo nascosto `sito` (pieno: risposta "ok" e non succede
  niente), `ms` (il modulo aperto da meno di tre secondi: `400` con "Attendi
  un attimo e premi di nuovo «Invia la domanda»." - non un "ok" finto, perche'
  il browser che rimette i campi col tasto indietro lo fa anche a una
  persona; il gettone di Turnstile non si consuma), Turnstile
  con la stessa chiave del modulo di Milano e l'azione `domanda-sito`
  (`captchaKo` se manca o e' di un altro modulo; senza `TURNSTILE_SECRET` e'
  spento), **cinque domande al giorno per indirizzo** (`domandeSitoLimiti`,
  per impronta) e il freno per IP dei moduli aperti (8 in 10 minuti, `429`).
- **L'indirizzo e' solo un indirizzo**: lettere, cifre e `. _ % + ' -`, la
  chiocciola, un dominio; niente spazi, virgolette, `< > , ; : ( ) [ ]` o
  barre. Con `testo<vittima@altro.it>` la ricevuta partirebbe per l'altro con
  quel testo in vista, e ogni testo diverso aggirerebbe le cinque al giorno.
  Il contatore conta l'indirizzo senza `+qualcosa` e, per Gmail (anche
  googlemail.com), senza i punti: le varianti della stessa casella contano
  insieme. Ricevuta, "Rispondi" e archivio usano l'indirizzo com'e' stato
  scritto (in minuscolo).
- **Prima si salva** (`domandeSito`), poi due mail: **a noi**, a
  `DOMANDE_DESTINATARI` (o `info@nextgenerationbusiness.it`), oggetto
  "Domanda dal sito - <Argomento> [· <Evento> · <Motivo>] - Nome Cognome", con
  "Rispondi" che scrive alla persona; **a chi scrive**, una ricevuta che **non
  ripete il messaggio** (il modulo non deve servire a far arrivare un testo
  qualsiasi a un indirizzo qualsiasi con il nostro nome) e dice di guardare
  nello spam. Sulla domanda restano `avvisati` e `confermato`. La risposta e'
  `{ ok: true }` appena la domanda e' salva, anche con la posta giu'.
- **"Mail di conferma non ricevuta"** (`?t=mail` sulla pagina): nella mail a
  noi, e **solo li'**, il riquadro "Solo per noi" con le iscrizioni di
  quell'indirizzo (evento, data, conferma, mail partita o con che errore, SMS,
  annullamento). Se una di loro aspetta la conferma a un evento che la chiede,
  la mail **riparte subito** (con il freno del pulsante "rimandala": due
  minuti, cinque al giorno) e il riquadro lo dice. La ricevuta dice a tutti
  allo stesso modo "se risulta un'iscrizione in attesa di conferma con questo
  indirizzo, ti abbiamo rimandato la mail": non rivela se l'indirizzo e'
  iscritto.
- **Le prove**: `node prove/domande-sito.prove.js`.

### Le richieste di check-up dalle pagine dei temi

Il modulo in fondo alle pagine dei temi ("Richiedi un check-up riservato" o
"Richiedi informazioni": `crisi_impresa/`, `modello_231/`... con
`zls_zes/script.js`; `revisione-demo/`, `lazio_bandi_2026/` e `fcd_2026/` con
il loro script) passa dalla **scrittura generica** con
`pagina: "<Tema> - Contatto"`, come prima: riga fra le `iscrizioni` (sezione
Newsletter, gruppo della pagina) e foglio Google. In piu', salvata la riga,
parte **una mail a noi** (`avvisaCheckUp` in `lib/domande-sito.js`):

- agli stessi indirizzi delle domande (`DOMANDE_DESTINATARI`, o info@),
  oggetto "Richiesta di check-up dal sito - <Tema> - Nome Cognome", una
  tabella con nome, cognome, email, azienda, ruolo, telefono, pagina, data,
  privacy e marketing (piu' il messaggio, quando la pagina lo manda: il
  riassunto dei simulatori di Lazio e FCD, con gli a capo), tutto
  neutralizzato. Il tema viene da una lista nostra, `PAGINE_CHECK_UP` in
  `lib/domande-sito.js`: i `data-pagina` "<...> - Contatto" del sito, che le
  prove confrontano con i file HTML. **Una pagina nuova va aggiunta li'**:
  finche' manca, le sue richieste arrivano con "tema non riconosciuto"
  nell'oggetto (e la pagina scritta nel modulo solo dentro la mail);
- "Rispondi" scrive a chi ha chiesto, e la mail parte **solo se
  l'indirizzo e' nudo** (la stessa regola delle domande) **e c'e' il nome o
  il cognome**: la scrittura generica accetta indirizzi piu' larghi, e con
  `testo<vittima@altro.it>` la risposta partirebbe per l'altro;
- **i tetti**, perche' qui non c'e' Turnstile e il freno per IP vive nella
  memoria della funzione (chi cambia IP lo salta): **tre avvisi al giorno
  per indirizzo** (il contatore delle domande, `domandeSitoLimiti`, con il
  prefisso `checkup|`: stessa impronta, stesse varianti contate insieme) e
  **quaranta in tutto al giorno** (`checkUpLimiti/<giorno italiano>`, in
  transazione; `CHECKUP_MAX_GIORNO` lo cambia). Oltre un tetto, o se un
  contatore non si legge, la riga si salva e la mail non parte;
- **nessuna ricevuta** a chi scrive: qui non c'e' Turnstile, e una mail
  all'indirizzo scritto nel modulo farebbe partire la nostra posta verso
  chiunque. La pagina dice "ti risponderemo da info@" solo se il servizio
  ha risposto `ok`; con un `400`/`429` mostra il suo messaggio (e dove
  scriverci), con il servizio irraggiungibile ma il foglio arrivato
  "Richiesta registrata: ti ricontatteremo al più presto";
- **quando**: solo `pagina` che finisce con " - Contatto", senza `azione`,
  non dal desk, mai una pagina che nomina un evento (`RE_PAGINA_EVENTO`, ne'
  Milano verificata). Restano fuori la newsletter della home e degli ebook
  (`- Newsletter`), le iscrizioni agli eventi (Roma, Napoli e `p26/`,
  Milano), le cene, gli aderenti, le domande di `/contatti/` e ogni altra
  azione. Vale il freno per IP dei moduli aperti (8 in 10 minuti);
- **non ferma niente**: con la posta giu' o un tetto raggiunto la risposta
  resta `{ ok: true }`. Sulla riga resta `avvisoInterno: { quando, ok, a,
  errore }` (per esempio `tetto del giorno: 40 avvisi`); una riga gia'
  avvisata (lo stesso modulo spedito due volte nello stesso secondo) non
  avvisa di nuovo.

Sotto il modulo le pagine mostrano "Hai una domanda su un altro tema o sugli
eventi? Scrivici da Domande e contatti", verso `/contatti/?tema=<id>` con il
tema ricavato dalla pagina (`TEMI_CONTATTI` in `zls_zes/script.js`; scritta
nell'HTML nelle tre pagine con uno script loro). Le prove:
`node prove/check-up-temi.prove.js`.

## Richieste dall'area bandi (`/bandi/`, dentro `/api/iscrizione-nuova`)

La pagina `https://nextgenerationbusiness.it/bandi/` elenca le schede dei
bandi (i dati stanno in `bandi/dati.js`, nel sito: per aggiungere un bando
non serve ripubblicare il servizio) e chiude con il modulo "Richiedi
informazioni". Manda `azione: "richiesta-bando"` a `/api/iscrizione-nuova`
(text/plain, come gli altri moduli), **senza `pagina`**: l'azione si smista
prima della scrittura generica, e una richiesta non diventa mai una riga fra
le iscrizioni. Il lavoro sta in `lib/richieste-bandi.js`.

- **Campi**: `nome`, `cognome`, `azienda`, `email`, `privacy: true`;
  facoltativi `telefono` (se c'e', almeno sei cifre), `sede` (la regione
  dell'azienda), `messaggio` (fino a 2000 caratteri), `marketing`. Il bando:
  `bando` (l'identificativo della scheda), `bandoTitolo`, `bandoRegione`,
  `bandoTipologia`. Senza bando e' una richiesta generica. I testi del bando
  arrivano dal browser: si ripuliscono, si accorciano e finiscono **solo**
  nella mail a noi e in archivio.
- **I freni**, gli stessi delle domande del sito: il campo nascosto `sito`,
  `ms` (meno di tre secondi: `400` con "premi di nuovo"), Turnstile con
  l'azione `richiesta-bando` (`captchaKo`; spento senza `TURNSTILE_SECRET`),
  **cinque richieste al giorno per indirizzo** (`richiesteBandiLimiti`, per
  impronta) e il freno per IP dei moduli aperti (8 in 10 minuti, `429`).
- **Prima si salva** (`richiesteBandi`), poi due mail: **a noi**, a
  `BANDI_DESTINATARI` (senza: `a.missori@emvas.tax` e
  `dott.venturasara@gmail.com`), oggetto "Richiesta bando - <Titolo del
  bando> - <Azienda>", con "Rispondi" che scrive alla persona; **a chi
  scrive**, una ricevuta che non ripete ne' il messaggio ne' il titolo del
  bando, con "Rispondi" verso i destinatari. Sulla richiesta restano
  `avvisati` e `confermato`. La risposta e' `{ ok: true }` appena la
  richiesta e' salva, anche con la posta giu'.
- **Le prove**: `node prove/richieste-bandi.prove.js`.

## Newsletter dei bandi (`/bandi/`, `/api/newsletter-bandi`)

Chi visita `https://nextgenerationbusiness.it/bandi/` puo' iscriversi agli
aggiornamenti sui bandi (il riquadro "I nuovi bandi, appena escono"): ogni volta
che sul sito compaiono bandi nuovi parte **da sola** una mail con le loro sintesi
a tutti gli iscritti. Il lavoro sta in `lib/newsletter-bandi.js`; il file dei
bandi lo legge `lib/dati-bandi.js`.

**Nessuna configurazione nuova**: usa le variabili gia' presenti (posta di
servizio, `BREVO_API_KEY` e `NEWSLETTER_FROM_EMAIL` per gli aggiornamenti,
`TURNSTILE_SECRET`, `CRON_SECRET`); `BANDI_DESTINATARI` e' facoltativa.

### L'iscrizione, con la conferma

- Il modulo manda `azione: "bandi-newsletter"` a `/api/iscrizione-nuova`
  (text/plain): `nome`, `cognome`, `email`, `azienda` (tutti obbligatori),
  `privacy: true`, `captcha`, il campo nascosto `sito`, `ms`. Freni: campo nascosto, tempo minimo (3 secondi),
  Turnstile con l'azione `bandi-newsletter`, **tre mail al giorno per
  indirizzo** (`bandiNewsletterLimiti`, per impronta; le varianti con il `+`
  contano insieme) e il freno per IP dei moduli aperti.
- La scheda va in `bandiNewsletter` (identificativo: impronta dell'indirizzo)
  con `stato: "attesa"` e parte la mail **"Conferma l'iscrizione"** (dalla
  posta di servizio, risposte a chi segue i bandi). Finche' non si tocca il
  pulsante non arriva niente: e' il doppio consenso, e nessuno puo' iscrivere
  l'indirizzo di un altro.
- Il pulsante apre `/bandi/newsletter/?d=&q=&t=`: la pagina conferma con
  `azione: "bandi-newsletter-conferma"`, con una POST dello script (gli
  antispam aziendali visitano i collegamenti ma non eseguono lo script). La
  firma copre la scheda e il **momento della richiesta**: il collegamento vale
  **trenta giorni** e non riporta dentro chi si e' disiscritto dopo (risposta
  `410`).
- A chi e' **gia' iscritto** non parte la conferma ma la mail "Sei gia'
  iscritto", con il collegamento per disiscriversi e il nome gia' registrato (il
  modulo non riscrive i dati di un iscritto: lo puo' compilare chiunque). La
  risposta al modulo e' la stessa nei due casi (`{ ok: true }`): non dice a chi
  compila se un indirizzo e' iscritto.
- Sulla scheda resta il consenso (`privacy`, `consenso: { versione, quando }`).
  La versione `bandi-newsletter-1` e' il testo della casella: *"Voglio ricevere
  via email gli aggiornamenti sui nuovi bandi e acconsento al trattamento dei
  miei dati come descritto nella privacy policy."* Se si cambia il testo, si
  cambia anche `VERSIONE_CONSENSO` in `lib/newsletter-bandi.js`.

### La disiscrizione tocca solo i bandi

In fondo a ogni aggiornamento c'e' un collegamento personale firmato (contesto
`bandi-disiscrizione`, diverso da quello della newsletter dello studio) verso
`/bandi/newsletter/?e=&t=`, che chiede conferma con un pulsante e permette di
tornare indietro ("Ho cambiato idea"). La pagina chiama `/api/disiscrizione`
con `l: "bandi"`; con la casella SMTP di ripiego l'"un clic" dei programmi di
posta (RFC 8058) va a `/api/disiscrizione?l=bandi&e=&t=`. La scheda resta, con
`stato: "disiscritta"`: **newsletterDisiscritti non si tocca**, e la firma di
una lista non vale per l'altra.

Chi ha chiesto di non ricevere piu' **niente** dalla newsletter dello studio
(`newsletterDisiscritti`, dove `/api/newsletter` riporta anche i bloccati di
Brevo) e' saltato **se quella richiesta e' piu' recente della sua conferma ai
bandi**: vale l'ultima cosa che ha detto. Come per la newsletter dello studio,
con Brevo l'"Annulla iscrizione" accanto al mittente lo mette Brevo e porta alla
sua blocklist.

### L'aggiornamento automatico

Il lavoro programmato (`/api/newsletter-bandi`, ogni quarto d'ora) legge
`https://nextgenerationbusiness.it/bandi/dati.js` **dal sito pubblicato** e lo
confronta con i bandi gia' annunciati (`meta/bandiNewsletter`, campo
`annunciati`).

- **La prima volta non manda niente**: i bandi che ci sono diventano gia'
  annunciati. Da li' conta solo un **identificativo nuovo**: correggere una
  scheda non manda niente, e una nuova edizione dello stesso bando va annunciata
  con un identificativo nuovo. I bandi gia' chiusi non si annunciano.
- **Un'ora di quiete**: si spedisce un'ora dopo l'ultimo bando nuovo (al massimo
  sei ore dopo il primo), cosi' i bandi caricati insieme arrivano in una mail
  sola. Fino ad allora sono in `visti`, con l'ora in cui sono comparsi; uno tolto
  dal sito prima della spedizione esce anche da li'.
- **Solo di giorno**: dalle 8 alle 20 ora di Roma. Un bando pubblicato la sera
  parte la mattina dopo.
- Il file **non si esegue**: `lib/dati-bandi.js` legge i valori scritti (testi,
  numeri, true/false, elenchi, schede) e si ferma su qualunque altra cosa. Un
  servizio con le chiavi di Firebase non esegue codice preso dalla rete. Per
  questo in `bandi/dati.js` vanno solo valori scritti, e il controllo su GitHub
  (`.github/workflows/controllo-bandi.yml`, `scripts/bandi/controlla-dati.cjs`)
  verifica a ogni modifica che la pagina e la newsletter leggano gli stessi
  bandi. Se il sito non risponde, il giro lo scrive nel battito
  (`meta/bandiNewsletter`, `ultimoGiro`) e riprova al quarto d'ora dopo.

Quando e' ora nasce un **giro** in `bandiNewsletterGiri`, con la mail gia'
composta (oggetto: "Nuovo bando: <titolo>" o "<n> nuovi bandi per le imprese";
per ogni bando sintesi, agevolazione, destinatari, scadenza, il bollo del
revisore, i collegamenti alla scheda, al PDF e a "chiedi informazioni" con il
bando gia' scelto). Nella stessa transazione i suoi bandi passano fra gli
annunciati: due giri non annunciano mai lo stesso bando.

La spedizione usa il motore della newsletter dello studio
(`lib/invio-newsletter.js`: Brevo a lotti da 200, o la casella SMTP da 20), con i
collegamenti di disiscrizione dei bandi, l'etichetta Brevo `newsletter-bandi` e
le risposte a chi segue i bandi. Gli iscritti attivi si leggono in ordine di
scheda e sul giro resta il `cursore` dell'ultima servita, scritto **dopo ogni
lotto**: un giro interrotto riprende da li'. Come per le newsletter programmate,
**un lotto dall'esito ignoto non si ritenta** (`lottoInCorso` rimasto scritto:
si conta fra gli `incerti`), e un lucchetto su `meta/bandiNewsletter` fa lavorare
un giro alla volta.

Finito il giro, chi segue i bandi (`BANDI_DESTINATARI`, o i due indirizzi
predefiniti) riceve il **resoconto**: quali bandi, quante mail consegnate,
saltate, non partite, incerte. Se l'invio viene rifiutato **otto volte di fila**
(di solito crediti o chiave di Brevo) il giro si ferma (`stato: "fermo"`) e
arriva l'avviso. Per farlo ripartire da dove si era fermato: sul documento del
giro in `bandiNewsletterGiri` rimettere `stato: "in-corso"` ed `errori: 0`.

### Nell'area riservata

Sezione **Newsletter**, scheda **Newsletter dei bandi** (stesso permesso della
sezione): i conti (attivi, in attesa di conferma, disiscritti), l'elenco degli
iscritti con cognome, nome, email, azienda, stato e date (filtri per colonna ed
esportazione CSV, come le altre tabelle) e gli ultimi invii automatici con i loro
conti. Gli stati: **Iscritto**; **Escluso** (attivo, ma dopo la conferma ha
chiesto di non ricevere piu' nulla dalla newsletter dello studio: le mail dei
bandi non gli arrivano); **Da confermare** (con l'errore, se la mail di conferma
non e' partita); **Disiscritto** (quando e come).

Dalla scheda si puo' **disiscrivere** a mano chi lo chiede per telefono o per
email, e **rimettere fra gli iscritti** chi si era disiscritto, ma solo se aveva
gia' confermato almeno una volta: il consenso lo da' la persona, con il pulsante
della mail, non lo staff. Le operazioni restano nel registro delle attivita'.

Il servizio e' `/api/newsletter` con `azione: "bandi"` (iscritti, ultimi venti
giri senza il contenuto delle mail, conti), `"bandi-disiscrivi"` e
`"bandi-riattiva"` (con `email`). Gli iscritti ai bandi **non** entrano nei
gruppi delle newsletter dello studio: hanno dato il consenso ai soli
aggiornamenti sui bandi.

Le raccolte `bandiNewsletter`, `bandiNewsletterGiri`, `bandiNewsletterLimiti` e
`meta/bandiNewsletter` le scrive solo l'account di servizio: le regole di
Firestore non le aprono a nessuno, e il backup notturno le copia con tutte le
altre.

- **Le prove**: `node prove/newsletter-bandi.prove.js`.

## Radar Bandi (`/bandi/radar/`, dentro `/api/iscrizione-nuova`, e `/api/radar-bandi`)

Il **Radar Bandi** rovescia il lavoro della pagina dei bandi: invece di venire a
controllare che cosa e' uscito, l'impresa ci racconta una volta sola
l'investimento che vuole fare, e i bandi li seguiamo noi. La pagina
`/bandi/radar/` ha un questionario breve; chi lo manda viene richiamato quando
esce l'agevolazione adatta. Il servizio e' gratuito e non impegna a niente.

Tutto sta in `lib/radar-bandi.js`. Le porte sono due: quella pubblica del
questionario (un'azione di `/api/iscrizione-nuova`, come gli altri moduli del
sito) e quella riservata dell'area (`/api/radar-bandi`).

### Il questionario

La pagina manda `azione: "bandi-radar"` con:

- **che cosa** vuole finanziare (`ambiti`, una o piu' voci: macchinari, immobili,
  digitale, energia, ricerca, export, personale, start-up, proprieta'
  industriale, altro), **quanto** (`importo`, per fasce), **quando** (`tempi`)
  e **dove** (`regione`, o "piu' regioni");
- le **note**: lo spazio libero in cui descrivere l'operazione (al massimo
  2.000 caratteri);
- i **dati dell'impresa**, quelli che un bando guarda per primi. Obbligatori:
  l'azienda, gli **addetti** in ULA (`dimensione`, per classi: micro, piccola,
  media, grande, da costituire, professionista), i **ricavi dell'ultimo
  esercizio** (`ricavi`, per fasce che seguono le soglie europee di micro,
  piccola e media impresa: 2, 10 e 50 milioni) e la **polizza contro i rischi
  catastrofali** (`polizza`: si', in corso, no, non tenuti, non so). Facoltativi:
  la **partita IVA** (`piva`: undici cifre con la cifra di controllo, altrimenti
  errore sul campo), le **certificazioni** (`certificazioni`: ISO 9001, 14001,
  45001, 50001, 27001, parita' di genere, rating di legalita', oppure
  "nessuna"; `certificazioniAltre` per quelle fuori elenco), la forma giuridica
  (`forma`), da quanto e' attiva (`anni`), il settore e il codice ATECO
  (`settore`, `ateco`), gli aiuti **de minimis** degli ultimi tre anni
  (`deminimis`), la regolarita' contributiva (`durc`) e le caratteristiche che
  aprono bandi dedicati (`profilo`: femminile, giovanile, startup o PMI
  innovativa, artigiana, agricola);
- i **recapiti**: nome, cognome, ruolo, email, telefono e come
  preferisce essere richiamato (`contatto`: email o telefono; se sceglie il
  telefono, il numero diventa obbligatorio);
- il consenso al trattamento (`privacy`, obbligatorio);
- la **newsletter dei bandi** (`newsletter`, facoltativa): un riquadro a parte,
  con un consenso suo, mai gia' spuntato. Il testo della casella e' lo stesso
  del modulo di `/bandi/` (versione `bandi-newsletter-1`, vedi "Newsletter dei
  bandi"): se si cambia, si cambia in tutti e due i moduli e si cambia la
  versione. Una prova controlla che i due testi coincidano.

Ogni campo ha sotto la sua **descrizione** (che cosa scrivere e perche' un
bando lo guarda), collegata al campo con `aria-describedby`; ogni blocco
comincia con due righe di introduzione. Una prova controlla che nessun campo
resti senza.

Le risposte a scelta fissa sono chiavi: il servizio accetta solo quelle che
conosce (gli elenchi sono in testa a `lib/radar-bandi.js`, e una prova verifica
che la pagina e il servizio abbiano le stesse voci). Un errore torna con il
campo a cui si riferisce (`campo`), cosi' la pagina lo mostra accanto alla
domanda giusta.

Le difese sono quelle degli altri moduli: limite per indirizzo IP, campo
nascosto (`sito`), tempo minimo di compilazione (3 secondi), casella di
Turnstile con l'azione `bandi-radar`, e al massimo **3 richieste al giorno** per
indirizzo email (il contatore sta in `radarBandiLimiti`, per impronta
dell'indirizzo e non in chiaro).

### Che cosa succede a una richiesta

1. Viene **salvata** nella raccolta `radarBandi`, con lo stato `nuova` e la
   prima riga della storia. Si salva prima di spedire: una mail che non parte
   non fa perdere la richiesta.
2. Se la casella e' spuntata, l'indirizzo viene **iscritto alla newsletter dei
   bandi** con il giro di sempre (mail di conferma, vale dopo il clic). Sulla
   richiesta restano il consenso (`consensoNewsletter: { versione, quando }`,
   distinto da quello al servizio) e l'esito (`newsletterEsito`); sulla scheda
   dell'iscritto resta il suo, con `origine: 'radar'`. L'area riservata mostra
   quando il consenso e' stato dato.
3. Parte la **mail interna**, ma **solo a chi smista le richieste**
   (`RADAR_SMISTA`, altrimenti il titolare): agli altri referenti dei bandi
   non arriva ancora niente (vedi "Lo smistamento"). Oggetto
   `Radar Bandi - <azienda> - <primo ambito>`,
   risposta diretta al richiedente (`Reply-To`), tutte le risposte in tre
   blocchi (l'investimento, l'impresa, il referente) e il collegamento alla
   sezione dell'area riservata, con una riga che dice che la richiesta e'
   arrivata solo a lui e che tocca a lui decidere. Se l'impresa dice di non
   avere la polizza catastrofale la riga lo segnala: per molti incentivi e' un
   requisito.
4. Parte la **ricevuta** al richiedente: conferma che il Radar e' attivo e
   riepiloga le sole risposte a scelta fissa sull'investimento (non i dati
   dell'impresa). Il testo libero non viene mai
   rispedito indietro: un modulo pubblico non deve poter usare il nostro
   mittente per recapitare a terzi un testo scelto da chi lo compila. Chi
   risponde alla ricevuta scrive a chi smista.

Sulla richiesta restano `avvisati` (a quanti destinatari e' arrivata la mail
interna: uno all'arrivo, poi anche gli altri referenti se viene condivisa) e
`confermato` (la ricevuta e' partita). Se la mail interna non parte
la pagina lo dice e invita a scrivere o telefonare; la richiesta resta comunque
in archivio e nell'area riservata chi smista la vede.

### Nell'area riservata

Sezione **Radar Bandi** (gruppo Comunicazioni): i conti per stato, l'elenco
delle richieste con i filtri per colonna e l'esportazione CSV, e la scheda di
ogni richiesta con tutte le risposte, la descrizione, i recapiti, la storia.
Gli stati sono quattro, nell'ordine in cui una richiesta li attraversa:

| Stato | Vuol dire |
|---|---|
| **Nuova** | appena arrivata, nessuno l'ha ancora guardata |
| **Presa in carico** | qualcuno ha sentito il cliente |
| **In monitoraggio** | sappiamo che cosa cerca e aspettiamo il bando giusto |
| **Evasa** | ha avuto la sua risposta |

Lo stato si cambia con un clic dalla scheda, e si puo' tornare indietro. Ogni
passaggio finisce nella `storia` della richiesta, con la data e chi l'ha fatto
(per un collaboratore, l'utente per cui lavora). C'e' anche una **nota interna**,
che vede solo chi ha accesso alla sezione.

Il servizio e' `/api/radar-bandi`, con il token dell'utente:

| `azione` | Che cosa fa |
|---|---|
| `elenco` | le richieste **che chi chiama puo' vedere**, dalla piu' recente (al massimo 1.000), con i bandi riconducibili a ciascuna, i conti per stato, le etichette delle risposte, i destinatari delle mail, chi smista (`smista`) e a chi parte la mail di una richiesta condivisa (`altri`) (a un esterno questi indirizzi non arrivano; all'amministratore arriva anche l'elenco degli esterni), `puoRiservare` (vero solo per chi smista) e l'ora dell'ultimo confronto con i bandi. Ogni richiesta dice se e' `daSmistare`, se e' `riservata` e se la mail agli altri referenti deve ancora partire (`daInoltrare`) |
| `aggiorna` | con `id`, e `stato` e/o `notaInterna`: cambia lo stato (aggiungendo una riga alla storia) e/o la nota |
| `elimina` | con `id`: toglie la richiesta dall'archivio. **Solo l'amministratore**: serve per le prove, i doppioni e per chi chiede la cancellazione dei suoi dati |
| `riserva` | con `id` e `riservata`: **vero** riserva la richiesta a chi chiama, **falso** la condivide con chi ha accesso alla sezione (e, se agli altri referenti non e' ancora arrivata, manda loro la mail della richiesta: la risposta porta `inoltro`, `fatto`, `nessuno` o `non-partito`). **Solo chi smista le richieste, con il suo accesso** (non un altro amministratore, non chi lavora per suo conto): agli altri 403 |
| `confronta` | fa partire subito il confronto con i bandi pubblicati, senza aspettare quello del mattino. **Solo l'amministratore**; non piu' di una volta ogni due minuti (429) |
| `profilo` | dice chi sta chiamando: amministratore, utente abilitato o collaboratore esterno (con nome e societa'). L'area lo usa per far entrare un esterno, che non ha una scheda utente da leggere |
| `esterni` | l'elenco dei collaboratori esterni. **Solo l'amministratore** |
| `esterno-salva` | con `email`, e `nome`, `societa`, `attivo`: aggiunge un esterno o ne cambia i dati e lo stato (attivo o sospeso). **Solo l'amministratore** |
| `esterno-elimina` | con `email`: toglie un esterno. **Solo l'amministratore** |
| `diario` | con `id`: il diario dei messaggi di una richiesta che chi chiama vede (i messaggi, quando il cliente l'ha aperto, com'e' andato l'avviso). Chi lo apre ha letto: la risposta del cliente non e' piu' "da leggere" per lui |
| `diario-scrivi` | con `id`, `testo` e un contrassegno `eco`: scrive un messaggio al cliente (il primo apre il diario) e lo avvisa per email. La risposta porta `avviso`: `fatto`, `gia-avvisato`, `non-partito`, `senza-indirizzo` o `doppione` |
| `diario-avvisa` | con `id`: rimanda subito al cliente la mail con il collegamento al diario. Non piu' di una ogni due minuti (429) |
| `diario-collegamento` | con `id`: rigenera il collegamento personale del cliente; quelli spediti prima non aprono piu' niente. **Solo l'amministratore** |

**Chi puo' entrare.** L'amministratore (e il titolare), piu' gli utenti che
hanno il contrassegno `radar: true` sulla propria scheda (`utenti/<email>`): lo
mette l'amministratore dalla sezione, con **Gestisci accessi**. E' un permesso
**a parte** da quello della Newsletter (`lib/newsletter.js`, `autorizzaRadar`):
chi segue le richieste dei bandi non per questo puo' spedire email a nome dello
studio, e viceversa. Vale per qualunque ruolo, anche per chi nell'area non vede
altro: la sezione legge e scrive solo attraverso questo servizio. I
collaboratori ereditano il permesso dell'utente per cui lavorano.

**I collaboratori esterni.** Consulenti che non fanno parte dello studio e che
nell'area devono vedere **solo il Radar Bandi**. Li aggiunge l'amministratore
da **Gestisci accessi** (nome, email, societa'), e da li' li sospende, li
riattiva e li toglie; ogni modifica vale subito. **Non sono utenti dell'area**:
non hanno una scheda in `utenti`, ma una riga nella raccolta `radarEsterni`
(`lib/radar-esterni.js`: `nome`, `societa`, `attivo`, `creato`, `creatoDa`,
`ultimoAccesso`; al massimo 50), che legge e scrive solo l'account di servizio.
E' una scelta di sicurezza, non di comodo:

- le regole di Firestore aprono il database solo a chi ha una scheda utente
  attiva. Un esterno non ce l'ha, quindi dal browser **non legge e non scrive
  niente**: ne' archivi, ne' utenti, ne' le richieste, ne' la sua stessa riga.
  Non serve cambiare le regole, e non c'e' un momento in cui regole vecchie
  potrebbero dargli piu' di quanto deve avere;
- tutte le altre porte del servizio riconoscono solo gli utenti dell'area
  (`lib/utente-effettivo.js`): a un esterno rispondono 403. Lo riconosce
  soltanto `autorizzaRadar`, e soltanto quando una scheda utente **non c'e'**:
  una scheda in `utenti`, anche disattivata, vince sempre sull'elenco degli
  esterni (un indirizzo che e' gia' un utente non si puo' aggiungere come
  esterno: risposta 409);
- un esterno lavora le richieste come un utente abilitato (stato, nota
  interna, con il suo indirizzo nella storia), ma **non le elimina, non
  gestisce gli accessi** e non riceve gli indirizzi interni a cui arrivano gli
  avvisi.

**Si entra solo dalla mail d'invito.** Un accesso (email e password) chiunque
puo' crearselo per un indirizzo qualsiasi: finche' l'indirizzo non e' abilitato
non apre niente, ma se qualcuno l'avesse creato *prima*, con una password sua,
per l'indirizzo di un consulente, entrerebbe al posto suo nel momento in cui
l'amministratore lo aggiunge. Per questo `esterno-salva`, quando l'esterno e'
nuovo e subito prima di scriverlo (`accessoPulito`): se un accesso c'e' gia'
gli mette una password casuale e ne chiude le sessioni; se non c'e' lo crea,
sempre con una password casuale. E `autorizzaRadar`, per gli esterni, verifica
il gettone **con il controllo della revoca**: una sessione aperta prima
dell'invito non vale nemmeno per l'ora in cui il gettone sarebbe ancora buono.
Se l'accesso non si riesce a mettere in sicurezza, l'esterno non viene aggiunto.

Poi l'area gli manda la mail per impostare la password (`/api/invia-email`, la
stessa degli utenti, con un testo che parla del Radar Bandi). Entra dalla schermata di accesso di sempre: l'area
chiede al servizio chi e' (`profilo`) e gli mostra una sola voce di menu, senza
sincronizzare archivi, senza presenza e senza registro. Sospeso o tolto, alla
prima lettura viene riportato alla schermata di accesso; l'account (email e
password) resta, ma non apre piu' niente.

### Lo smistamento: richieste riservate e richieste condivise

Le richieste non arrivano a tutti. C'e' **una persona sola che le smista**
(`smistatore()` in `lib/radar-bandi.js`: `RADAR_SMISTA`, altrimenti il
titolare), e ogni richiesta passa da lui prima di arrivare a chiunque altro:

1. **Appena arrivata e' "da smistare"** (`daSmistare: true`,
   `altriAvvisati: false`). La mail interna parte solo a lui; nell'area la vede
   solo lui, con il cartellino *Da smistare*, un avviso in cima all'elenco e il
   filtro *Da smistare (n)*. Per tutti gli altri (gli altri amministratori, gli
   utenti abilitati, i collaboratori esterni, chi lavora per suo conto) **non
   esiste**: non e' nell'elenco, non entra nei conti, e `aggiorna`, `elimina` e
   `riserva` rispondono 404 o 403.
2. Lui decide, dalla riga o dalla scheda:
   - **Riserva a me**: sulla richiesta resta `riservata: <il suo indirizzo>` e
     `riservataDal`. Continua a vederla e a lavorarla solo lui, e agli altri
     referenti la mail della richiesta non parte mai;
   - **Condividi** (dopo una conferma): la richiesta diventa visibile a chi ha
     accesso alla sezione, e **la mail della richiesta parte anche agli altri
     referenti dei bandi** (`altriDestinatari()`: `BANDI_DESTINATARI` meno chi
     smista), con una riga che dice che e' stata condivisa. Parte una volta
     sola (`altriAvvisati`, `inoltrata`); se la posta non va la richiesta e'
     condivisa lo stesso, l'area lo dice e il confronto giornaliero ritenta
     l'inoltro.
   La prima decisione chiude lo smistamento (`daSmistare: false`, `smistata`,
   `smistataDa`).
3. La scelta **si puo' cambiare**: una richiesta riservata si condivide, una
   condivisa si riserva (e sparisce dall'elenco degli altri; quello che hanno
   gia' letto o ricevuto resta a loro).

Chi vede che cosa lo decide `visibile()` in `lib/radar-bandi.js`, e si guarda
l'indirizzo **con cui si e' entrati** (`sessione`), non l'utente per cui si
lavora. Gli **avvisi sui bandi riconducibili** seguono la stessa regola: per
una richiesta da smistare o riservata arrivano solo a chi smista, per una
condivisa a tutti i referenti (vedi sotto). Nel registro delle attivita'
dell'area, che leggono anche gli altri amministratori, quello che si fa su una
richiesta da smistare o riservata e' annotato **senza il nome dell'impresa**.

Tre cose da sapere. Le richieste arrivate **prima** di questa regola non hanno
`daSmistare`: restano condivise, come erano, e ai referenti erano gia' arrivate.
Le mail vanno ai **referenti dei bandi** (`BANDI_DESTINATARI`): un collaboratore
esterno aggiunto da *Gestisci accessi* vede le richieste condivise nell'area, ma
le mail le riceve solo se il suo indirizzo e' fra i referenti. E tutto e' legato
all'indirizzo di chi smista: se venisse tolto dall'area, le richieste da
smistare e quelle riservate resterebbero invisibili a tutti; per liberarle si
cambia `RADAR_SMISTA` (per quelle da smistare) o si svuota il campo `riservata`
dalla console di Firebase.

### Il confronto giornaliero con i bandi (`/api/radar-riscontri`)

Una volta al giorno il servizio confronta ogni richiesta ancora aperta (tutte
tranne le **evase**) con i bandi pubblicati sul sito, e quando un bando e'
**riconducibile** a una richiesta avvisa per email. Le regole stanno in
`lib/radar-riscontri.js`:

- **i bandi** si leggono dal sito (`/bandi/dati.js`, lo stesso file della pagina
  dei bandi, senza eseguirlo). Contano quelli aperti, quelli che devono aprire e
  quelli "in arrivo"; i chiusi no;
- **il territorio**: un bando nazionale vale per tutti, uno regionale solo per
  chi investe in quella regione (chi ha risposto "piu' regioni" si confronta con
  tutti);
- **la finalita'**: serve almeno una finalita' in comune fra quello che
  l'impresa vuole finanziare e le finalita' del bando (`FINALITA_DI`: macchinari
  e immobili sono *investimenti*, brevetti e marchi sono *proprieta'
  industriale* e *certificazioni*, e cosi' via; "Altro" da solo non fa scattare
  niente). I bandi per le nuove imprese non si segnalano a un'impresa con piu'
  di cinque anni che non vuole avviarne una; chi sta avviando un'impresa si
  confronta con quei bandi anche se non l'ha spuntato;
- e' un'**indicazione da verificare**, non un controllo dei requisiti: lo dicono
  la mail e la scheda.

Sulla richiesta restano `riscontri` (i bandi riconducibili oggi: id, titolo,
ente, regione, stato, date, il perche' e da quando), `riscontriQuando`,
`riscontriAvvisati` (gli id gia' segnalati a tutti i referenti) e
`riscontriAvvisatiSolo` (quelli segnalati solo a chi smista). L'area li mostra
sulla riga e nella scheda, con il collegamento alla scheda del bando sul sito.

**Gli avvisi.** Una mail sola per giro, e solo se c'e' qualcosa di **nuovo**:
ogni coppia richiesta-bando si segnala una volta (un bando prorogato non si
risegnala; una richiesta nuova si confronta con tutti i bandi che ci sono gia').
Le richieste **condivise** vanno in una mail ai referenti dei bandi
(`BANDI_DESTINATARI`); quelle **riservate o ancora da smistare** in una mail a
parte, **solo a chi smista** (oggetto `Radar Bandi (solo per te): ...`, e
accanto a ogni impresa "riservata a te" o "da smistare"), e nella mail dei
referenti non compaiono. Un bando segnalato solo a lui, se poi la richiesta
viene condivisa, al giro dopo viene segnalato anche agli altri referenti.
Lo stesso giro ritenta, prima degli avvisi, l'**inoltro** delle richieste
condivise la cui mail agli altri referenti non era partita.

**Quando.** Il lavoro e' programmato in `vercel.json` tre volte nella mattina
(`23 6,8,10 * * *`, ora UTC), ma il confronto lo fa il primo giro che riesce:
gli altri trovano il giorno gia' chiuso (`meta/radarRiscontri`) e non fanno
niente. Servono se il sito non risponde o la posta non parte: in quei casi non
si perde niente (i bandi trovati si scrivono lo stesso, ma non risultano
segnalati) e il giro dopo riprova. Dall'area l'amministratore puo' farlo partire
quando vuole con **Confronta adesso**, per esempio subito dopo aver pubblicato
un bando. La porta del lavoro programmato risponde solo con `CRON_SECRET`.

Le richieste **non** passano dall'archivio condiviso dell'area ne' restano nel
browser: l'area le chiede al servizio ogni volta. Le raccolte `radarBandi`,
`radarBandiLimiti`, `radarEsterni` e `radarDiari` le scrive solo l'account di
servizio (le regole di Firestore non le aprono a nessuno) e il backup notturno
le copia con tutte le altre.

### Il diario dei messaggi (`/api/radar-bandi` e `/api/radar-diario`)

Per ogni richiesta chi la segue puo' aprire un **diario**: una conversazione
scritta con la persona che l'ha mandata, che resta agli atti accanto alla
richiesta. Tutto sta in `lib/radar-diario.js`.

**Chi scrive dallo studio.** Chiunque **veda** la richiesta nell'area (la
stessa regola dell'elenco, `visibile()`): chi smista finche' e' da smistare o
riservata a lui; se e' condivisa, gli amministratori, gli utenti abilitati e i
collaboratori esterni. Ogni messaggio porta il nome e l'indirizzo di chi l'ha
scritto, quello con cui e' entrato. Il cliente legge **solo il nome**: mai
l'indirizzo, mai la societa' di un collaboratore esterno.

**Chi ha mandato la richiesta non ha un accesso.** Entra da un collegamento
personale che gli arriva per email:

    https://nextgenerationbusiness.it/bandi/radar/diario/?r=<richiesta>&t=<firma>

La pagina (`bandi/radar/diario/index.html`, fuori dai motori di ricerca e da
`robots.txt`) non chiede nome utente ne' password: mostra i messaggi e il campo
per rispondere, e si rilegge da sola finche' resta aperta. La firma
(`firmaRadarDiario` in `lib/newsletter.js`) lega l'identificativo della
richiesta al **giro** del collegamento, un numero scritto sul diario:

- **non scade**: il cliente puo' tornare sulla mail anche dopo settimane;
- **si rigenera** dall'area (`diario-collegamento`, solo l'amministratore): il
  giro avanza e i collegamenti spediti prima non aprono piu' niente. Serve se
  la mail e' finita a qualcun altro. Rigenerare **non** spedisce niente (se
  l'indirizzo e' sbagliato non deve partire verso quell'indirizzo): il
  collegamento nuovo arriva con il messaggio successivo, con *Rimanda
  l'avviso*, o quando il cliente lo chiede dalla pagina;
- **dalla pagina si puo' chiedere di riceverlo di nuovo**: parte solo
  all'indirizzo scritto sulla richiesta, al massimo tre volte al giorno e a
  dieci minuti l'una dall'altra, e la risposta e' sempre la stessa (non dice se
  la richiesta esiste);
- un collegamento che non apre risponde **sempre allo stesso modo** (403,
  `motivo: 'collegamento'`), che la firma sia sbagliata, il collegamento
  rigenerato o la richiesta cancellata.

Nell'area il collegamento **non compare mai**, nemmeno nelle risposte del
servizio: e' del cliente, e chi lo ha puo' scrivere al posto suo.

**Le mail sono due avvisi**, mai il veicolo della conversazione:

| A chi | Oggetto | Che cosa porta |
|---|---|---|
| al cliente | `Radar Bandi: hai una nuova comunicazione - Next Generation Business` | il pulsante *Leggi e rispondi* e il nome di chi ha scritto. Il **testo del messaggio non c'e'**: si legge solo dalla pagina, cosi' un indirizzo scritto male o una mail inoltrata non portano in giro quello che lo studio ha scritto. Chi risponde alla mail scrive a chi smista le richieste (e la mail avverte che quelle risposte non entrano nel diario) |
| allo studio | `Radar Bandi - <azienda>: risposta nel diario` | il testo della risposta. Va a **chi ha scritto in quel diario**, purche' la richiesta la veda ancora e abbia ancora accesso alla sezione: ciascuno con una mail sua, gli indirizzi non girano. Se non resta nessuno, a chi smista. Rispondendo alla mail si scrive direttamente al cliente, fuori dal diario |

Per non riempire le caselle, a ciascun lato **non parte un secondo avviso** se
il primo e' di meno di dieci minuti fa e nel frattempo non ha aperto il
diario: i messaggi li trova tutti insieme.

**L'ordine conta**, come per le richieste: prima il messaggio si scrive in
archivio, poi parte l'avviso. Se la posta non parte il messaggio c'e' lo
stesso: resta segnato che l'avviso manca, l'area lo dice e offre *Rimanda
l'avviso*, e lo ritenta `/api/radar-riscontri` a ogni giro del mattino (fino a
nove tentativi, poi resta da rimandare a mano).

**L'archivio.** Raccolta `radarDiari`, **un documento per richiesta** con lo
stesso identificativo: i messaggi (`da: 'studio' | 'cliente'`, chi, quando, il
testo), il giro del collegamento, quando il cliente ha aperto la pagina, fin
dove ha letto ciascuno dello studio, lo stato degli avvisi e i contatori dei
freni. Ogni scrittura e' una transazione che riscrive il documento insieme alla
**sintesi** sulla richiesta (campo `diario` di `radarBandi`: quanti messaggi,
l'ultimo e di chi), che e' quello che serve all'elenco dell'area per dire
*Risposta da leggere* a chi non ha ancora aperto il diario. Eliminando una
richiesta se ne va prima il suo diario.

**I freni.**

- un messaggio: al massimo 3.000 caratteri; un diario: 120 messaggi (e 600 KB),
  poi risponde 409 e invita a proseguire per email;
- il cliente: 30 risposte al giorno per diario (429);
- la porta pubblica `/api/radar-diario` accetta solo POST e limita le chiamate
  per indirizzo IP (ogni dieci minuti: 90 letture, 15 messaggi, 6 richieste del
  collegamento);
- **lo stesso messaggio due volte**: chi scrive manda un contrassegno (`eco`)
  scelto dalla pagina; se la risposta del servizio si perde e la pagina
  riprova, il messaggio non viene scritto una seconda volta;
- nei registri del servizio finisce chi ha scritto e su quale richiesta, mai il
  testo ne' la firma del collegamento.

`/api/radar-diario` (pubblica, corpo JSON spedito come `text/plain`):

| `azione` | Che cosa fa |
|---|---|
| `leggi` | con `r` e `t`: i messaggi e, della richiesta, quel tanto che serve a riconoscerla (data, impresa, ambiti). Segna quando il cliente ha aperto il diario |
| `scrivi` | con `r`, `t`, `testo` e `eco`: la risposta del cliente; parte l'avviso a chi segue la richiesta |
| `collegamento` | con `r`: "mandami di nuovo il collegamento". Risponde sempre `{ ok: true }` |

**Quello che NON fa.** Le risposte date per email (alla mail di avviso) **non**
entrano nel diario: arrivano nella casella di chi smista, o del cliente. Il
diario non porta allegati. E i messaggi non si modificano ne' si cancellano uno
per uno: se ne va tutto il diario insieme alla richiesta.

### La newsletter che presenta il servizio

Nella sezione **Newsletter**, scheda **Radar Bandi**, il pulsante *Prepara la
newsletter* crea una bozza gia' scritta (perche' non serve piu' rincorrere i
bandi, come funziona, che cosa fare, l'invito alla newsletter dei bandi) con il
pulsante che porta a `/bandi/radar/?origine=newsletter`. E' una newsletter
commerciale come le altre: si rilegge, si scelgono i destinatari e si spedisce
dal compositore. Il parametro `origine` finisce sulla richiesta, cosi' si sa
quante arrivano dalla newsletter e quante dal sito.

- **Le prove**: `node prove/radar-bandi.prove.js` (anche lo smistamento, le
  richieste riservate e il confronto giornaliero con i bandi) e
  `node prove/radar-diario.prove.js` (il diario dei messaggi: chi scrive, il
  collegamento personale, le mail, i freni, gli avvisi ritentati). Il giro
  completo nel browser, dalla scheda dell'area alla pagina del cliente e
  ritorno, e' in `scripts/regole/prova-radar.cjs`.

## Download dell'ebook per gli iscritti (`/api/scarica-ebook`)

Endpoint **pubblico**: lo chiamano le pagine degli ebook sul sito
(`/responsabilita_amministratori/`, `/tax_control_framework/`). Riceve
`{ email, ebook }` e risponde solo
`{ ok, iscritto: true|false }`: l'ebook si scarica soltanto se l'indirizzo è
già fra gli iscritti alla newsletter.

"Iscritto" significa: l'indirizzo compare fra le iscrizioni raccolte dai
moduli del sito (Firestore `iscrizioni`, qualunque pagina — lo stesso
perimetro della sezione Newsletter dell'area riservata) oppure nel foglio
storico, e non risulta una disiscrizione **posteriore** all'ultima
iscrizione. Chi si era disiscritto e poi si riscrive dal modulo della pagina
torna quindi "iscritto" da sé, perché la nuova iscrizione è più recente della
disiscrizione registrata.

Protezioni: accetta solo POST, valida l'indirizzo, riconosce solo le chiavi
di ebook note (mai un percorso) e limita i tentativi per indirizzo IP
(12 ogni 10 minuti): senza il freno sarebbe un oracolo con cui scoprire chi è
in rubrica provando indirizzi a caso. Non restituisce mai altri dati della
scheda. A download concesso registra la traccia (best effort) nella
collezione `ebookScaricati` (indirizzo, ebook, quante volte, quando): se la
scrittura fallisce il download parte lo stesso.

Nessuna configurazione aggiuntiva: usa `FIREBASE_SERVICE_ACCOUNT` e, se
presente, `EVENTI_SHEET_ID` per il foglio storico (letto con memoria di 5
minuti, e solo quando l'indirizzo non risulta su Firestore). Il PDF sta sul
sito, non qui: il "cancello" è la pagina, che avvia il download solo dopo il
sì di questo endpoint.

## Presenze, note e cancellazioni (`/api/presenze`)

Stato ("confermato / presente / assente") e nota di ogni iscritto stanno nella
collezione `presenze`, non piu in un archivio condiviso: cosi li vede e li puo
cambiare **chiunque sia abilitato alla sezione Eventi**, qualunque sia il ruolo,
perche la decisione la prende il servizio e non le regole di Firestore.

Autorizzazione identica a quella di `/api/iscrizioni`: amministratore, contrassegno
`eventi` sulla scheda utente, oppure presenza nell'elenco di `archivio/eventiConfig`.
Le due condizioni vanno tenute allineate: se divergono si ottengono utenti che
possono scrivere ma non leggere, o viceversa. C'e anche un limite di 60 modifiche
al minuto per utente.

- `azione: "imposta"` con `stato`, `nota` e/o `modalita`: aggiorna una sola scheda
  (merge) e registra chi ha fatto la modifica e quando. Risponde con lo stato
  **completo** dopo la modifica, cosi salvare la sola nota non azzera lo stato.
  `modalita` vale `presenza`, `aderenti`, `online` o vuoto (= in presenza).
- `azione: "cancella"`: **solo amministratore**. Cancella l'iscrizione e la sua
  presenza, e scrive una traccia in `iscrizioniCancellate` cosi la persona non
  ricompare se la sua riga esiste ancora sul foglio.
- `azione: "modifica"`: **solo amministratore**. Corregge nome, email,
  azienda, ruolo, telefono, data e messaggio. Il nome del documento nasce da
  email e data: se cambiano, la scheda **trasloca** su un documento nuovo con
  la sua presenza, e si porta dietro cio' che dice da dove viene e cosa le e'
  gia' successo (`inserito`, `extra` con il Portale, `importato`, il codice
  invito con `invitoAzienda`, `invitoScheda`, `selezionata` e `datiInvito`, il
  cellulare verificato, i consensi, `mailConferma` e `mailInvito`, i posti
  dell'ordine, l'annullamento). `emailConfermata` la segue solo se
  l'indirizzo e' lo stesso: un indirizzo nuovo non e' confermato, e a Milano
  la riga va "In attesa di conferma mail" finche' dal menu non si rimanda la
  mail (subito: la pausa di dieci minuti era del vecchio). Prima di
  cancellare il documento vecchio, `iscrizioniUsate` del codice invito e i
  documenti di unicita' del cellulare (e dell'email, se e' la stessa) passano
  al nome nuovo (`VERIFICATA.trasloca`): il codice continua a contare questa
  iscrizione fra le sue due. Restano indietro gli inviti B2B e il richiamo
  dopo il convegno, legati al documento vecchio (i collegamenti firmati, i
  referenti dell'agenda): vanno rifatti. Le prove:
  `node prove/modifica-iscrizione.prove.js` (Firestore finto).
- **Gli indirizzi doppi** (stesso indirizzo su piu iscrizioni dello stesso
  evento) non sono un caso del servizio ma dell'area riservata, e vale la pena
  saperlo qui perche' toccano gli invii: gli invii scartano i doppioni PER
  INDIRIZZO (una mail sola anche con due iscrizioni), quindi di due righe una
  resta senza `avvisoModalita` e sembra non avvisata; e per la sala due righe
  sono due posti contati. Sopra l'elenco compare il pulsante "Indirizzi doppi"
  con quanti indirizzi sono: la finestra li raggruppa, propone quale riga
  tenere (quella con stato, nota, sezione o avviso decisi da chi organizza;
  poi quella con incontri B2B prenotati o dati completati; poi la piu
  completa; a parita, la prima arrivata) e cancella le altre con la stessa
  `azione: "cancella"` e la stessa domanda di conferma.
- `azione: "aggiungi"`: **amministratore, equity partner e founding partner**.
  Conta **solo il ruolo di accesso** dell'utente (`utenti/<email>.ruolo`; per un
collaboratore, quello del suo utente di riferimento): un
  ruolo il cui id o nome contiene "equity" o "founding/founder" abilita; la
  spunta Equity/Founding partner in anagrafica non vale. Registra un'iscrizione
  a mano,
  per chi si e iscritto da un portale esterno (dall'evento di Napoli in poi
  l'iscrizione passa anche da Eventbrite). Nel corpo: `pagina` (titolo del
  modulo dell'evento), `campi` (nome, cognome, email, telefono, azienda,
  ruolo, partecipanti, data; `partecipanti` e il numero di posti coperti
  dall'iscrizione, 1-99, e finisce anche nella colonna aggiuntiva
  "Partecipanti"), `portale` (`{ id, nome }`: id fra `eventbrite`, `sito`,
  `email`, `telefono`, `altro`; per le voci fisse l'etichetta la mette il
  servizio, con `altro` vale il `nome` scritto a mano - LinkedIn, Meetup... -
  ripulito e accorciato a 40 caratteri; finisce nella colonna aggiuntiva
  "Portale" e nella mail), `modalita` (facoltativa: in quale delle quattro
  sezioni entra - `presenza`, `aderenti`, `sponsor`, `online`) e, facoltativa,
  `mail` `{ oggetto, html, testo }`: la conferma in formato NGB gia composta
  dall'area riservata (stesso schema della newsletter), spedita SOLO
  all'indirizzo dell'iscritto appena registrato, con copia nascosta a chi la
  inserisce (salvo che stia iscrivendo se stesso). L'identificativo della
  scheda e lo stesso del form del sito. Risposta: `{ ok, id, modalita, mail: {
  inviata, msg } }`; se la mail non parte l'iscrizione resta comunque
  registrata.
- **La sezione scelta inserendo a mano finisce in `presenze`, non sulla
  scheda**: e' una decisione di chi organizza, la stessa che prende spostando
  una riga, e la scheda dice invece quello che la persona ha dichiarato (qui
  non ha dichiarato niente). `presenza` e l'assenza del campo non scrivono
  niente: il documento che dice "presenza" e il documento che non c'e'
  raccontano la stessa cosa. Una modalita non riconosciuta fa fallire la
  chiamata **prima** di scrivere la scheda, cosi non resta un'iscrizione a
  meta. Dal riepilogo di tutti gli eventi (`evento: "tutti"`) la sezione non si
  scrive: li' le presenze non si leggono.
- **La mail di conferma cambia solo per l'online.** Il formato
  (`area-riservata/newsletter-format.js`, `confermaEvento`) accetta
  `modalita`: con `online` non promette nessun posto in sala, aggiunge la riga
  "Partecipazione: Online", toglie la sede e chiude con "Ci colleghiamo
  insieme"; con `presenza`, `aderenti` e `sponsor` e' la mail di sempre, parola
  per parola - quelle due sezioni sono divisioni interne di chi organizza e
  scriverle a chi si iscrive non direbbe niente di utile.
- La mail di conferma dell'inserimento manuale porta anche il collegamento
  personale firmato per **modificare o annullare** l'iscrizione (segnaposto
  `{{COMPLETA}}` sostituito qui).
- `azione: "richiedi-dati"`: stessi permessi di `aggiungi`. Manda
  all'intestatario di un'iscrizione manuale la mail (gia composta, formato NGB)
  con il collegamento personale FIRMATO verso `/completa_iscrizione/`: il
  segnaposto `{{COMPLETA}}` viene sostituito qui, con copia nascosta a chi
  chiede. Sulla scheda resta `datiRichiesti` (da chi e quando).
- `azione: "sposta-modalita"`: stessi permessi di `aggiungi`. Sposta **fra le
  sezioni** le iscrizioni indicate (`destinatari`: `[{ id, doc }]`, fino a 300, o
  il solo `idIscritto`) e, se richiesto, manda l'avviso. Nel corpo: `modalita`
  (`presenza`, `aderenti`, `sponsor` o `online`) e, facoltativa, `mail` `{ oggetto, html, testo }` gia
  composta in formato NGB con i segnaposti `{{NOME}}` e `{{COMPLETA}}`,
  sostituiti qui per destinatario. Il destinatario lo decide il servizio
  leggendo l'email dalla scheda: da qui non si spedisce ad altri. Prima si
  sposta (scrittura in blocco su `presenze`), poi si spedisce: se la posta si
  ferma a meta strada, chi risulta spostato lo e per davvero e l'esito dice chi
  non e stato avvisato. Un indirizzo riceve una mail sola anche se ha due
  iscrizioni; chi ha annullato nel frattempo non riceve nulla. A invio riuscito
  resta `avvisoModalita` (modalita, da chi, quando) sulla presenza, cosi l'area
  riservata mostra "mail inviata il ..." sulla riga. Risposta: `{ ok, spostate,
  modalita, mail: { inviate, senzaScheda, senzaEmail, doppie, giaAvvisati,
  restanti, falliti }, conferme }`.
  **Verso `aderenti` e `sponsor` la conferma dell'email non si chiede piu'.**
  Dopo lo spostamento, ogni scheda di un evento che chiede la conferma (Milano
  2027) ancora in attesa (`inAttesaDiConferma`) si conferma d'ufficio:
  `emailConfermata: { quando, come: 'spostamento', da, verso }` e via la
  bandiera `confermaInAttesa`, una transazione per scheda
  (`confermaPerSpostamento` in `lib/conferma-email.js`), che non riscrive un
  clic arrivato prima. Una conferma che non riesce (contesa, rete) non ferma
  le altre ne' gli avvisi: si conta in `nonConfermate`, e ripetere lo
  spostamento la riprova. Poi parte l'invito in PDF, come dopo il clic
  (`invitoDopoSpostamento`, `mailInvito` con `da: 'spostamento'` e `a`,
  l'indirizzo a cui e' andato), in copia nascosta a chi sposta: prima gli
  inviti, poi gli avvisi, dentro lo stesso tetto di 45 secondi. L'invito si
  PRENOTA in transazione prima di partire (`mailInvito.inCorsoFino`, 90
  secondi): due spostamenti insieme sulle stesse righe non lo mandano due
  volte. A evento finito l'invito non parte (la conferma si'). Un invito non
  partito si rimanda dal menu della riga, **"Rimanda l'invito in PDF"**, che
  ripete lo spostamento nella stessa sezione: parte a chi e' confermato dallo
  spostamento e non ha l'invito a quell'indirizzo (`invitoPartito`; la
  Modifica che cambia l'indirizzo segna quello vecchio su `mailInvito.a`).
  Succede con o senza `mail`; verso l'online e fra gli ospiti la conferma
  resta da dare. Non si toccano le righe senza scheda, le annullate, le
  inserite a mano o da altri portali, quelle gia' confermate e gli eventi che
  la conferma non la chiedono. Chi aspetta la conferma ed e' GIA' fra aderenti
  o sponsor (la pagina di sponsor e relatori, la tendina) trova nel menu anche
  la sua sezione: e' lo spostamento a togliere la conferma. `conferme`:
  `{ confermate, righe: [{ id, doc }], nonConfermate, inviti, invitiFalliti,
  invitiRestanti }`, `null` per le altre sezioni.
  **Cena e meeting degli aderenti (Milano 2027).** Entrare fra gli aderenti
  iscrive anche alla cena del 26 e al meeting del 27 della quota dell'evento
  (`iscriviDaSpostamento` in `lib/iscrizioni-aderenti.js`): una scheda in
  `iscrizioniAderenti` con i dati della persona, la quota, la fattura da
  emettere e i dati per la fattura VUOTI, `origine: 'spostamento'` e
  `daSpostamento: { quando, da, idIscritto, doc }`. Chi era gia' iscritto
  (dalla pagina o da uno spostamento di prima) non si tocca. L'avviso agli
  aderenti dice date e quota e chiede i dati per la fattura con il pulsante
  "Completa i dati per la fattura": un collegamento PERSONALE alla pagina
  degli aderenti, `?d=<id della scheda>&t=<firma>` (segnaposto
  `{{FIRMA_FATTURA}}` in coda all'indirizzo, sostituito qui per ogni
  destinatario con `parametriFattura`; firma `firmaFatturaAderente` in
  `lib/newsletter.js`, contesto suo). La pagina legge la scheda
  (`azione: 'aderenti-leggi'` su `/api/iscrizione-nuova`), mette nome, email
  e telefono nel modulo con l'email bloccata e mette in evidenza i dati di
  fatturazione; l'invio porta `d` e `t` e `ricevi` aggiorna quella scheda,
  con l'indirizzo della scheda e non con quello del modulo. Firma storta:
  403, niente dati. Uscendo dagli aderenti, la scheda nata dallo spostamento si toglie
  se la fattura non e' emessa (`togliDaSpostamento`). Risposta: `cena`,
  `{ iscritti, gia, falliti }` o `{ tolti, tenuti }`, `null` fuori da un
  evento con la quota. Nel riquadro "Aderenti" e nel riepilogo di mezzanotte
  chi non ha ancora mandato i dati e' segnato "dati da ricevere".
  "Riconosci aderenti" passa dalla finestra dello spostamento. Il riepilogo serale non
  conta queste conferme fra quelle del giorno (non le ha date la persona), ma
  nel totale si'. Provato in
  `prove/sposta-modalita.prove.js` e, per la finestra e la mail,
  `prove/avviso-sezione.prove.js`.
- **Ogni mail che parte da un comando dell'area riservata torna in copia
  nascosta a chi l'ha fatta partire** (`ccnOperatore` in `api/presenze.js`):
  conferma dell'inserimento manuale, richiesta dati, invito B2B, avviso di
  passaggio fra le sezioni. In copia vanno **due** indirizzi quando servono:
  l'utente a nome del quale si opera e, se a premere e un collaboratore, anche
  lui - e lui "chi sta facendo l'operazione", e la conferma serve prima di tutto
  a lui. Il destinatario si toglie sempre dalla copia (chi iscrive se stesso
  riceverebbe la stessa mail due volte), e la copia e **nascosta**: chi la
  riceve non vede l'indirizzo di chi lo ha spostato. Su un elenco lungo sono
  altrettante copie in casella: la finestra dello spostamento lo dice PRIMA di
  premere, con il numero.
- **Chi ha gia ricevuto quell'avviso si salta**, salvo `forza: true` (la voce
  "Invia di nuovo l'avviso" della singola riga). Serve a rendere innocuo il
  RILANCIO: le mail partono una per volta e la funzione ha un tetto di durata
  (60 s in `vercel.json`), quindi su un elenco lungo il tempo puo finire a meta
  strada. Un budget interno di 45 s ferma il giro prima di essere uccisi e
  risponde `restanti: n`; si ripreme sullo stesso elenco e parte solo cio che
  manca, senza mail doppie.
- **L'avviso vale per la sezione in cui uno si trova.** Spostando qualcuno in
  un'altra sezione - da `sposta-modalita` o dalla tendina della riga
  (`imposta`) - `avvisoModalita` viene cancellato. Senza, chi e stato avvisato
  del passaggio online, poi riportato in sala perche un posto si era liberato,
  e poi rispostato online resterebbe muto (marcato "gia avvisato") e si
  presenterebbe a una sala piena.

## Le quattro sezioni: in presenza, aderenti Revilaw, sponsor e relatori, online

Un'iscrizione sta in **una** sezione sola. Tre sono in sala, e solo l'online no:

| Sezione | Valore | In sala | Cosa vuol dire |
|---|---|---|---|
| Aziende in presenza | `presenza` (o vuoto) | si | gli **ospiti** in sala, le aziende. Sopra l'elenco questa voce, gli aderenti e sponsor e relatori stanno in un riquadro solo, "tutti in presenza", e dentro il riquadro la voce si legge solo "Aziende"; in fondo al riquadro sta anche "Aziende in attesa di conferma mail" (chi la aspetta si e' iscritto dal modulo, che iscrive in presenza; nel CSV la sezione resta "In attesa di conferma mail"); nella riga la modalita' si legge ancora "In presenza" |
| Aderenti Revilaw | `aderenti` | si | gli **aderenti** in sala: occupano un posto come gli altri, ma si contano a parte - sono la rete dello studio, non ospiti da invitare |
| Sponsor e relatori | `sponsor` | si | chi l'evento lo **fa**: occupa un posto come gli altri e va sempre contato fra quelli in sala, ma a parte dalle aziende (nei totali di Milano e' la casella "sponsor e relatori"). Ci si entra dall'area riservata oppure iscrivendosi dalla **pagina riservata** `/milano_febbraio_2027/sponsor_relatori/` (vedi sotto); spostando qualcuno qui dall'area riservata si puo' mandargli l'avviso (vedi sotto) |
| Online | `online` | no | chi segue **da remoto**, che in sala non occupa niente |

Fino all'evento di Napoli il modulo non chiedeva nulla e le iscrizioni erano
tutte in presenza: per questo **il valore vuoto vale "in presenza"**, non "non
si sa". I posti in sala (`totale in sala` nella testata) sono la somma delle
tre sezioni in sala: nessuno dei tre numeri, da solo, dice quanti posti servono.

**Gli incontri B2B si fanno in sala, e sono per gli ospiti.** Nell'elenco la
voce "Invita agli incontri B2B" compare solo sulle righe `presenza` e
`sponsor` (non su chi si mostra fra gli aderenti perche' e' iscritto alla cena
e al meeting: la regola e' la stessa dell'invito a tutte): chi segue online a
un tavolo non ci si siede, e un aderente Revilaw non e un'azienda da abbinare a
un'altra. Il menu della riga si rifa a ogni
cambio di sezione, quindi la voce sparisce nel momento in cui si sposta
qualcuno, non al ridisegno successivo.

La sezione si legge da due posti, in quest'ordine:

1. `presenze.<evento~iscritto>.modalita` — la decisione di **chi organizza**
   (`sposta-modalita`, oppure la tendina della colonna "Modalita"). Quando i
   posti in sala finiscono, chi resta fuori si sposta online: non si cancella.
   Gli aderenti si riconoscono uno per uno, dall'elenco.
2. `iscrizioni.<scheda>.modalita` — quello che la persona **dichiara**
   iscrivendosi. `/api/iscrizione-nuova` accetta il campo `modalita` e lo scrive
   solo se arriva davvero; **il modulo di Napoli lo manda gia**, fisso su
   `online`, da quando la sala e al completo. La conferma automatica (`lib/mail-ngb.js`,
   `confermaSito`) sa gia dirlo, e a chi si iscrive online non promette un posto
   in sala. Dal modulo pubblico dell'evento si accettano **solo `presenza` e
   `online`**: nella sezione degli aderenti non ci si mette da soli, e un
   `modalita: "aderenti"` o `"sponsor"` arrivato dal modulo dell'evento viene
   semplicemente ignorato.

**La pagina riservata a sponsor e relatori** (`/milano_febbraio_2027/sponsor_relatori/`,
Milano 2027) e' l'unica strada per iscriversi direttamente nella sezione
"Sponsor e relatori". Si raggiunge solo con il collegamento che si manda a
loro: `noindex`, esclusa in `robots.txt`, fuori dalla sitemap, senza link dal
resto del sito (come la pagina degli aderenti). Usa lo stesso `script.js` e lo
stesso servizio della pagina dell'evento - cellulare verificato per SMS,
conferma dell'email, invito in PDF, codice invito non richiesto - e scrive in
`pagina` "Milano 26 Febbraio 2027 - Sponsor e relatori" con `modalita:
"sponsor"`: `/api/iscrizione-nuova` accetta `sponsor` **solo** con quella coda
(`PAGINA_SPONSOR`) e segna la scheda con `sponsor: true` (la dichiarazione,
distinta dalla sezione, come `aderente`: nell'elenco si legge "dal modulo", e
chi organizza puo' spostare la persona come sempre). La pagina chiede anche
"Partecipo come" (sponsor o relatore): e' una nota, `ruoloEvento`, che
nell'elenco compare nella colonna aggiuntiva "Sponsor o relatore" e nella mail
di conferma ("Partecipazione: Sponsor e relatori - relatore").

**Gli iscritti alla cena e al meeting nella sezione "Aderenti Revilaw"** (Milano
2027). Chi si iscrive alla cena del 26 e al meeting del 27 dalla pagina degli
aderenti e' un aderente, e i totali lo contano cosi'; nell'elenco del convegno
pero' non c'era. Ora la sezione "Aderenti Revilaw" li mostra (`righeElenco`,
`sezioneElenco` in `area-riservata/app.js`): chi e' iscritto **anche** al
convegno (stesso indirizzo email) si mostra con la sua riga del convegno fra
gli aderenti, con sotto "anche cena e meeting", qualunque sia la sua sezione in
sala (la tendina non cambia e si puo' spostare come sempre). Restano dove sono,
con la stessa scritta e un suggerimento che dice perche', l'attesa della
conferma, l'online e la riga che vale per piu' persone (gli altri non sono
aderenti: i totali ne tolgono uno solo); in un ordine con piu' posti, un
compagno con l'indirizzo dell'intestatario e' un'altra persona e non si sposta.
Chi si mostra fra gli aderenti e' un aderente anche per l'elenco definitivo,
gli inviti B2B e i relatori della giornata (non e' un ospite in sala); i
conteggi dei posti e i promemoria restano sulla sezione della riga, come il
servizio. Chi e' iscritto **solo** alla cena ha
una riga in sola lettura, con "Cena e meeting" nella colonna Portale e i dati
della scheda della cena - niente casella, tendine o menu: per fattura e dati c'e'
"Aderenti" > "Apri le iscrizioni". Queste righe stanno nelle voci sopra
l'elenco, nella tabella e nel CSV (con la sezione "Aderenti Revilaw"), non nei
conteggi dei posti, nei promemoria o negli inviti B2B, che leggono le sole
iscrizioni del convegno come il servizio; nell'elenco stanno al loro posto per
data, dalla piu' recente. Quando le iscrizioni alla cena arrivano o cambiano
(una nuova, una tolta, un dato corretto), l'elenco si ridisegna da solo (appena
la pagina e' libera).

**La casella "Sono un aderente Revilaw"** del modulo di Napoli fa due cose:
spuntandola l'iscrizione chiede **solo nome, cognome ed email** - la scheda
lunga (azienda, ruolo, settore, fatturato, incontri B2B, interessi) serve ad
abbinare fra loro gli ospiti, e un aderente non e un ospite da abbinare - e la
persona finisce **direttamente nella sezione degli aderenti**:
`/api/iscrizione-nuova` scrive `aderente: true` (la dichiarazione, che resta) e
`modalita: 'aderenti'` (la sezione). Chi organizza non rifa a mano una
classificazione gia fatta, e i posti in sala si contano giusti dal primo minuto.

Il confine resta: **la casella e l'unica strada**. Un `modalita: "aderenti"`
spedito a mano a quell'endpoint pubblico continua a essere ignorato, e la
decisione di chi organizza - che vive fra le presenze - vince comunque su quella
dichiarata. Nell'elenco, sotto la modalita, chi ci e finito cosi porta scritto
"dal modulo" finche nessuno lo sposta: senza, la prima domanda davanti alla
tabella sarebbe "chi lo ha messo li?".

Lo stesso vale nella sezione **Online**, da quando il modulo di un evento con la
sala al completo iscrive direttamente per la diretta (`modalita: "online"`
dichiarata iscrivendosi): anche li chi e arrivato da se porta scritto "dal
modulo", e li quella scritta dice una cosa in piu - che non c'e nessun avviso da
mandargli.

"Riconosci aderenti" continua a servire per gli ALTRI: chi non ha spuntato la
casella ma combacia per indirizzo con una scheda di Aderenti Revilaw. Sotto ogni
riga c'e scritto da dove viene il riconoscimento.

L'ultima parola e della prima: in quale sezione si sta lo decide chi organizza.
`/api/iscrizioni` restituisce entrambe (`modalita` sulla riga e dentro
`presenze`, con `avvisoModalita`) e l'area riservata conta le quattro sezioni
separatamente, con il filtro sopra l'elenco per guardarne una alla volta.

**L'avviso per posta lo propone la finestra dello spostamento** in due casi.
Il PASSAGGIO all'online toglie qualcosa a chi lo riceve (il posto in sala) e va
spiegato (`passaggioOnline`). L'INGRESSO fra gli aderenti Revilaw o fra sponsor
e relatori (`passaggioSezione` in `area-riservata/newsletter-format.js`) dice
dove e' registrata l'iscrizione, che ha un posto riservato in sala, che non
c'e' niente da fare e che la conferma dell'indirizzo email non serve piu'. In
tutti e due i casi la casella parte spuntata e si puo' togliere; il ritorno fra
gli ospiti non si annuncia. A Milano chi entra fra aderenti o sponsor mentre
aspetta ancora di confermare l'email e' confermato d'ufficio e riceve subito
l'invito in PDF, avviso o no: la finestra lo dice prima, con il numero.
"Riconosci aderenti" sposta in silenzio, e per questo non propone chi aspetta
ancora la conferma: quelle righe si spostano dal menu, con la finestra.
La tendina "Modalita'" della riga resta com'era: cambia la sezione e basta,
senza mail e senza conferma.

E non si annuncia a chi online ci e nato: chi si iscrive dal modulo per la
diretta un passaggio non lo ha mai fatto - la pagina glielo ha detto prima di
iscriversi e la conferma automatica gliel'ha ripetuto. Sulla sua riga l'area
riservata non scrive "mail da inviare" (sarebbe una cosa da fare che non va
fatta) ma "dal modulo", e il menu della sua riga non offre di avvisarlo: dietro
quella voce c'e uno spostamento, che scrive la sezione fra le presenze prima
ancora di provare a spedire - bastava un invio non riuscito e la riga perdeva
"dal modulo" e tornava in ambra, senza un gesto per rimediare. Il discriminante e
`!p.modalita && r.modalita === 'online'`, lo stesso `!p.modalita` degli aderenti:
appena chi organizza tocca la sezione la decisione diventa sua e la riga torna a
chiedere la mail. La prova che lo fissa e `prove/hint-modalita.prove.js`.

## Promemoria agli iscritti (`/api/promemoria-eventi`)

Le mail che ricordano l'evento a chi si e' **gia' iscritto**, nei giorni
prima: "mancano due settimane", "come arrivare", "a domani", "ecco il
collegamento alla diretta". Due serie, perche' a chi viene in sala e a chi
segue online servono cose diverse:

| Serie | Sezioni | Cosa dice |
|---|---|---|
| In sala | `presenza`, `aderenti`, `sponsor` | indirizzo, orari, come arrivare, badge, incontri B2B, e il posto da liberare se non si viene piu' |
| Online | `online` | cosa serve per seguire, a che ora collegarsi, il collegamento alla diretta (scritto da chi programma) |

Dopo l'evento, per ciascuna serie, c'e' una mail sola: il **ringraziamento**
(`dopoEvento: true` sulla proposta e sul record, `giorniPrima` negativo: il
lunedi' dopo, alle 8). E' l'unica che il servizio spedisce a evento passato,
e l'unica che va anche a chi e' segnato assente: dice a chi non e' riuscito a
venire, e a chi era online senza incontri B2B, che puo' chiedere una video
call con uno specialista scrivendo a info@nextgenerationbusiness.it con
l'argomento che gli interessa.

**Chi decide sta nell'area riservata, chi spedisce sta qui.** I testi e il
calendario stanno in `area-riservata/promemoria-eventi.js`, evento per evento
(oggi: Napoli, 2 ottobre 2026); la forma della mail in
`newsletter-format.js` (`promemoriaEvento`). Nella pagina dell'evento
(sezione Eventi) la scheda **"Promemoria agli iscritti"** li mostra come
proposte: chi organizza le apre, corregge quello che vuole, sceglie giorno e
le sezioni, e conferma. **Finche' non conferma non parte niente.** La
conferma scrive in `archivio/promemoriaEventi` un record con la mail **gia'
composta** (formato NGB, con i segnaposti `{{NOME}}` e `{{COMPLETA}}` ancora al
loro posto), il giorno (a mezzanotte, ora di chi programma), le sezioni, chi
l'ha programmata.

Il lavoro programmato passa **ogni ora piena** (`vercel.json`: `0 * * * *`)
e calcola da se' l'ora di Roma, legale o solare: di un promemoria si
scelgono **il giorno e l'ora** (dalle 6 alle 22; la proposta del catalogo da'
quella predefinita), e l'area riservata non lascia confermare per oggi
un'ora gia' passata. Prima i giri erano cinque, a ore fisse, uno per cron, e
si sceglieva solo il giorno. Il giro delle 20 fa in piu' il benvenuto e
segna scaduti i giorni passati. Per ogni record `programmato` previsto per
oggi, all'ora del giro:

1. risolve **gli iscritti di quel momento** dalla copia condivisa
   dell'archivio (`lib/copia-iscrizioni.js`): le iscrizioni la cui pagina
   contiene il filtro dell'evento (`napoli`), nelle sezioni scelte. La sezione
   e' quella decisa da chi organizza (`presenze.modalita`), altrimenti quella
   dichiarata iscrivendosi, altrimenti in presenza: la stessa regola
   dell'area riservata. Restano fuori chi ha annullato, chi e' stato
   cancellato, chi e' segnato **assente** (la mail `dopoEvento` invece lo
   comprende), chi non ha un indirizzo valido; un
   indirizzo riceve **una** mail anche se ha due iscrizioni. Dove
   l'iscrizione vale solo dopo la conferma dell'email (Milano 2027) resta
   fuori anche chi **non l'ha ancora confermata** (`inAttesaDiConferma`, in
   "Conferma dell'indirizzo email"): non ha l'invito in PDF, e non e' un posto
   in sala. Si conta a parte e non come doppione: se la stessa persona ha
   anche una scheda valida (dal desk, inserita a mano) la mail arriva a
   quella. Chi lo staff ha segnato **presente** pero' era in sala, confermato
   o no: le mail del giorno e il ringraziamento gli arrivano (solo
   "presente", non "confermato");
2. personalizza: `{{NOME}}` diventa **nome e cognome** ("Gentile Maria
   Rossi": le mail al singolo danno del Lei; un nome scritto tutto maiuscolo
   o tutto minuscolo si rimette in forma), `{{COMPLETA}}` il collegamento personale firmato
   della scheda (`lib/newsletter.js`, `linkCompleta`), da cui si correggono i
   dati o si rinuncia;
3. spedisce **una mail per destinatario**, con Reply-To a chi ha programmato,
   e a chi ha programmato manda **una** copia (oggetto "[Copia per te] ...")
   all'inizio del primo giro: e' la prova di cosa e' partito e con che testo,
   senza una copia nascosta per ogni destinatario;
4. scrive l'esito sul record (`stato: 'inviato'`, `invio: { il, inviate,
   falliti, dettaglioFalliti, senzaEmail, doppie, inAttesa, destinatari }`),
   che l'area riservata mostra sulla riga e nella finestra.

**Perche' piu' giri non rispediscono**: e' la stessa strada delle
comunicazioni programmate. L'avanzamento si scrive **durante** l'invio in
`comunicazioniInvio/promemoria~<id>` (`lib/comunicazioni-avanzamento.js`),
con l'impronta di chi ha gia' ricevuto; un lucchetto tiene fuori un secondo
giro mentre il primo spedisce. Se il budget (240 s dentro i 300 di
`maxDuration`) finisce a meta', il record resta `programmato` con
`invio.inCorso` e il conteggio, e il giro dopo riprende da chi manca. Con un
giro al giorno "il giro dopo" e' domani sera: per questo le mail partono **a
quattro alla volta** (`IN_PARALLELO`) invece che una dietro l'altra, e
trecento iscritti stanno in un paio di minuti. La copia a chi ha programmato
parte solo al primo giro.

**I giorni che mancano si contano la sera dell'invio**
(`lib/promemoria-tempo.js`). I testi non scrivono "manca una settimana": portano
segnaposti che il servizio riempie il giorno in cui la mail parte davvero.
`{{MANCANO}}`/`{{mancano}}` diventa "Mancano 5 giorni" o "manca un giorno",
`{{QUANDO}}`/`{{quando}}` "Domani", "oggi" o "venerdì 2 ottobre",
`{{CHIUSURA_B2B}}` "il 30 settembre", "domani" o "oggi". Un paragrafo segnato
`se: 'B2B'` (nell'HTML fra `<!--SE_B2B-->` e `<!--/SE_B2B-->`, nel solo testo fra
`[[SE_B2B]]` e `[[/SE_B2B]]`) vale fino al giorno di chiusura delle prenotazioni
compreso, e dopo sparisce. Le date vengono dal record: `giornoEvento` e
`chiusuraB2B`, che l'area riservata ricava da `scadenzaB2B` della scheda
dell'evento. La stessa funzione ha una copia gemella in
`area-riservata/promemoria-eventi.js` per l'anteprima, e una prova le confronta
giorno per giorno.

**Chi arriva dopo: il benvenuto** (solo promemoria con `recupera: true`, cioe'
confermati con i testi nuovi). Chi entra in una serie dopo che la sua mail
`benvenuto` e' partita - si e' iscritto dopo, oppure e' stato spostato fra sala
e online - e da quella serie non ha ancora ricevuto niente, alla prima sera utile
riceve la mail `benvenuto`, che e' la mail completa (programma e informazioni
essenziali), con i giorni ricalcolati e il paragrafo B2B solo se le
prenotazioni sono ancora aperte. Poi segue il calendario di tutti. Le regole:

- **una mail al giorno a persona.** Il benvenuto gira prima delle mail del
  giorno; se quella sera per gli altri parte una mail normale della serie,
  chi riceve il benvenuto viene segnato come servito anche in quella, e non la
  riceve in doppio;
- **la vigilia ha la precedenza** (`soloIlGiorno`):
  quel giorno arrivano a tutti, anche a chi si e' appena iscritto, e il
  benvenuto non parte;
- **le altre mail perse non si recuperano**: il benvenuto le contiene;
- **mai dopo il giorno dell'evento**, e mai con i promemoria della prima
  versione.

"Ha gia' ricevuto qualcosa dalla serie" si legge dalla memoria degli invii: a
fine invio l'avanzamento in `comunicazioniInvio/promemoria~<id>` **non si
cancella**, e resta l'elenco (in impronte) di chi ha ricevuto ogni promemoria.
Sul record del benvenuto restano `invio.recuperi` (quanti) e
`invio.ultimoRecupero`; per un benvenuto non parte la copia a chi ha
programmato. La copia della mail del giorno parte comunque: il "primo giro" si
riconosce dalle mail davvero spedite, non da chi e' gia' segnato.

**Un promemoria vecchio non parte.** Un promemoria appartiene al suo giorno:
"a domani" spedito il giorno dopo e' peggio di niente. Se il giro trova un
record previsto per un giorno **gia' passato** (servizio fermo, cron non
attivo, giorno gia' finito quando lo si e' confermato) lo segna `scaduto`, con
il motivo, e non lo spedisce; l'unica eccezione e' un invio rimasto a meta' il
giorno prima, che si completa. Dopo il giorno dell'evento non parte niente,
nemmeno il resto di un invio a meta': l'unica mail che parte dopo e' quella
scritta per il dopo, il ringraziamento (`dopoEvento: true`), per cui vale solo
la regola del giorno passato. Dall'area riservata compare "Non
partito" con il pulsante per riprogrammarlo. I giorni si contano nell'ora di Roma.

**Il record si tocca per campo, in transazione** (`applicaPatch`): l'area
riservata riscrive il documento intero quando qualcuno programma o sospende, e
il servizio cambia solo `stato` e `invio` del record che ha lavorato. Dal
browser, `PromemoriaEventi.salvaUna` non riporta mai indietro un record che il
servizio ha gia' segnato inviato.

Stati del record: `programmato` (parte all'ora scelta), `sospeso` (fermo
finche' non lo si riprende), `inviato` (se e' il `benvenuto`, da allora va a chi arriva dopo),
`scaduto`. Una proposta senza record
non e' niente: e' solo un testo pronto nell'elenco.

Nessuna variabile nuova: usa `CRON_SECRET`, `FIREBASE_SERVICE_ACCOUNT`, `SMTP_*`,
`APP_BASE_URL` e il segreto delle firme (`NEWSLETTER_SECRET` o quello ricavato
dall'account di servizio) gia' configurati. Le prove stanno in
`prove/promemoria-eventi.prove.js` (`node prove/promemoria-eventi.prove.js`,
niente da installare): a chi parte e a chi no, la personalizzazione, il tempo
finito a meta', lo scaduto, i record non dovuti, i giorni contati il giorno
dell'invio, il benvenuto a chi arriva dopo (una mail al giorno, la precedenza
della vigilia e della mattina, il paragrafo B2B a scadenza, il cambio di serie)
e le due copie del calcolo dei giorni, confrontate giorno per giorno.

## Completamento dati partecipanti (dentro `/api/iscrizione-nuova`)

Azioni `completa-leggi` e `completa-salva` della funzione `iscrizione-nuova`:
NON e una funzione a parte. Il motivo era il tetto di **12 funzioni per deploy**
del piano Hobby, dove la tredicesima faceva fallire l'intera pubblicazione (il
servizio restava alla versione precedente senza che nulla lo dicesse). Sul piano
Pro il tetto non c'e' piu' e resta solo il motivo buono: e' lo stesso tipo di
endpoint, pubblico e con limite per IP, e cambia solo l'azione nel corpo. Flusso
**pubblico** (lo apre l'iscritto dal collegamento nella mail), con
firma HMAC dell'identificativo del documento: stesso segreto della
disiscrizione, contesto diverso, quindi un collegamento vale per quella sola
scheda e nessuno puo fabbricarne per le altre. Rate limit per IP.

- `azione: "completa-leggi"`: evento, posti, dati gia noti dell'intestatario
  e dei partecipanti gia scritti (con lo stato di eventuali posti annullati),
  per precompilare il modulo della pagina. Sull'intestatario due bandiere per
  i campi che da qui non si cambiano: `telefonoBloccato` (il cellulare
  verificato per SMS) e `aziendaBloccata` (chi si e' registrato con il
  **codice invito** a un evento con le iscrizioni verificate, Milano 2027:
  l'azienda e' quella dell'invito, l'unica che combacia con l'elenco delle
  aziende invitate). `completa-salva` le rispetta comunque, qualunque cosa
  arrivi dalla pagina: l'azienda resta quella della scheda, e la mail di
  riepilogo dice quella. Agli altri eventi (Napoli) il codice non tocca
  l'azienda, che resta quella scritta nel modulo: non e' bloccata, e da qui
  si corregge come prima.
- `azione: "completa-salva"`: un elemento PER POSTO (dati, `{annulla:true}`,
  oppure null = posto riservato senza nome). Il primo aggiorna la scheda
  originale (mai l'email); gli altri diventano schede proprie con documenti dal
  nome fisso (`<id>~p2`...), quindi rimandare il modulo sovrascrive invece di
  duplicare. I posti senza nome restano contati sulla scheda originale, gli
  ANNULLATI escono dal conteggio (l'annullamento e reversibile ricompilando):
  il totale non puo mai crescere da questo modulo. Ogni scheda scritta porta
  `compilato` (nome dell'intestatario e quando), che l'area riservata mostra in
  "Aggiornato da" come "Nome (dal modulo)"; le schede con `annullato` escono
  dall'elenco. A ogni salvataggio parte all'intestatario la mail di riepilogo
  (composta DAL SERVIZIO, lib/mail-ngb.js) con lo stesso collegamento per
  modificare o annullare ancora, in copia nascosta a chi aveva chiesto i dati.
- **Riattivare con un codice invito** (Milano 2027, gli eventi di
  `lib/iscrizione-verificata.js`): chi ha annullato e ricompila riprende il
  posto del codice **solo se e' ancora libero**. Mentre la scheda era
  annullata il posto puo' essere andato a un altro (A e B si iscrivono, A
  annulla, C si iscrive con lo stesso codice): senza questo controllo A
  tornava attiva e il codice si ritrovava con tre iscrizioni. Il conto e' lo
  stesso della registrazione, in una transazione con la scheda
  (`VERIFICATA.riattiva`); se il codice ha gia' due iscrizioni attive non si
  scrive niente e la pagina riceve `409` con `codiceKo` e il motivo.
  Email e cellulare non si ricontrollano: restano le regole di prima.

Le iscrizioni dai **moduli degli eventi del sito** (pagina che contiene
verona/roma/napoli/milano) ricevono ora anche loro una conferma automatica in
formato NGB con il collegamento personale per modificare o annullare: la
stessa possibilita di chi viene inserito a mano. Gli altri moduli del sito
(approfondimenti, newsletter) non ricevono nulla, come prima.

`/api/iscrizioni` restituisce ora anche `presenze` e toglie le cancellate: l'area
riservata riceve tutto con una sola richiesta e mostra l'elenco gia completo.

### Le due schede di chi in elenco non c'e'

L'elenco degli iscritti mostra chi viene al convegno, e per farlo deve lasciare
fuori due gruppi di persone. Sono scelte giuste, e tutte e due lasciavano chi
guarda senza una risposta. Ora ciascuna ha la sua scheda, aperta dai pulsanti
del riquadro "Iscrizioni": **due schede a parte, non due sezioni dell'elenco**,
cosi' nessuno dei due gruppi torna in mezzo agli ospiti nelle ricerche, nelle
esportazioni e nei conteggi. Le compone una funzione sola
(`schedaElenco` in `area-riservata/app.js`), perche' due finestre che si
somigliano e divergono sono due finestre da tenere allineate a mano; ognuna
porta ricerca, filtri per colonna ed esportazione in CSV come qualunque altra
tabella.

**Cancellati** (solo l'amministratore, che e' l'unico che puo' cancellare). La
cancellazione toglie la riga per tutti, e con lei spariva la domanda "chi l'ha
tolta, e quando?": una cancellazione per sbaglio restava invisibile finche'
qualcuno non chiedeva di quella persona. La traccia sul server c'era da sempre
(`iscrizioniCancellate`, con `da`, `daNome`, `collab` e `quando`); quello che
mancava era un posto dove leggerla. `rispondi` in `api/iscrizioni.js` non butta
piu' via le righe che scarta: le mette da parte e le rimanda in `cancellati`,
con `tolta` accanto. Due provenienze, e si vedono diverse:

- la riga **c'e' ancora** sul foglio dei moduli (o su Firestore): torna intera,
  con nome, azienda e recapiti. E' il caso normale, perche' il foglio non si
  tocca;
- non c'e' **piu' nessuna riga**: restano l'indirizzo e la data, che stanno
  dentro l'identificativo (`email|data`), e la riga si marca `sparita` -
  una scheda mezza vuota senza spiegazione sembra un errore di lettura.

**Incontri B2B: chi partecipa.** Tutte le persone invitate ai tavoli o che
hanno gia' prenotato, con una colonna **In sala** che dice chi viene anche al
convegno. Nasceva come scheda dei soli invitati che in sala non si siedono, e
cosi' la distinzione aveva righe da una parte sola: dentro c'erano per
definizione solo quelli, e chi la apriva per sapere chi non viene al convegno
non aveva niente da confrontare. Ora ci sono tutti, il conto in testa dice
quanti dei primi non sono iscritti in presenza, e il filtro per colonna isola
gli uni o gli altri.

Chi risulta **no, solo B2B** viene al desk per il suo appuntamento e in sala non
si siede: non occupa un posto, non entra nel totale e l'elenco degli iscritti
non lo porta (vedi "La sezione Solo incontri B2B"). Nel conto rientra anche chi
segue **online**, che e' un iscritto a tutti gli effetti ma un posto in sala non
lo occupa: alla domanda "chi non viene in sala?" la risposta lo comprende.
Accanto, che cosa ha gia' prenotato e la data dell'invito.

**Se l'invito e' arrivato.** "Inviata" vuol dire soltanto che il relay ha preso
in carico il messaggio; se poi sia arrivato, il nostro servizio non lo sa. Lo sa
Brevo, e gliele si chiede per indirizzo (`lib/esiti-email.js`, azione
`b2b-esiti-mail` in `api/presenze.js`): consegnata, aperta, pulsante premuto,
rimbalzata - con il motivo scritto dal server del destinatario - o segnata come
spam. Tre scelte dietro questa colonna:

- **a richiesta, non all'apertura.** La quota di Brevo e' di 300 chiamate
  l'ora per tutto il servizio, e una scheda che la chiede ogni volta che si apre
  la brucerebbe in un pomeriggio. C'e' un pulsante, e quanto letto resta in
  memoria per evento;
- **gli indirizzi li raccoglie il server**, dall'archivio, tenendo le schede il
  cui `b2bAzienda.evento` e' questo evento. Chi guarda quegli indirizzi li ha
  gia' davanti in tabella, ma lasciar decidere al browser quali interrogare
  vorrebbe dire aprire una finestra su chiunque;
- **non sapere non e' "non arrivata".** L'assenza della riga vuol dire che Brevo
  non riporta niente per quell'indirizzo (guarda indietro novanta giorni e non
  garantisce di avere tutto): si scrive "non risulta", in grigio. Leggerlo come
  un errore di consegna farebbe richiamare gente a cui la mail e' arrivata
  benissimo. Per lo stesso motivo, finche' nessuno ha premuto il pulsante la
  colonna dice "da verificare" e non una colonna di "non risulta", che si
  leggerebbe come "non e' arrivata a nessuno".

Il riquadro "Iscrizioni" porta anche i **due numeri**, cosi' si leggono senza
aprire niente: un pulsante da solo non dice se vale la pena premerlo. Compaiono
solo quando c'e' qualcosa da dire.

**Il servizio indietro si riconosce.** `cancellati` arriva solo dal servizio
aggiornato; dal vecchio non arriva affatto, e l'area riservata tiene `null`,
che non e' la stessa cosa di "nessuno cancellato". La scheda lo dice, invece di
annunciare zero cancellazioni che nessuno ha contato: il servizio si pubblica
per conto suo e il sito e' statico, quindi per qualche minuto le due meta'
raccontano storie diverse. Le prove stanno in
`prove/schede-fuori-elenco.prove.js`.

## Conferma dell'indirizzo email (`lib/conferma-email.js`)

La mail di conferma dell'iscrizione (`confermaSito` in `lib/mail-ngb.js`, e la
gemella composta dall'area riservata in `newsletter-format.js` per le schede
inserite a mano) porta **in cima** un pulsante "Conferma il tuo indirizzo
email". Chi lo tocca apre `/conferma_email/?d=<idDoc>&t=<firma>`; la pagina
chiama il servizio e sulla scheda resta `emailConfermata: { quando, come }`.
Nell'area riservata e' il **baffetto verde** accanto all'indirizzo, il
riquadro "indirizzi confermati" in testa all'evento, e la voce "Rimanda la
mail di conferma" nel menu della riga per chi non ce l'ha ancora.

- **La firma** (`NL.firmaConfermaEmail`, `NL.linkConfermaEmail`): stesso
  segreto degli altri collegamenti personali, contesto suo
  (`conferma-email|<idDoc>`). Il token che conferma l'indirizzo non apre
  `/completa_iscrizione/`, che scrive, e viceversa. Nessuna variabile nuova.
- **`azione: "conferma-email"`** su `/api/iscrizione-nuova`, con `d` e `t`.
  Firma cattiva: `403` e nessuna lettura. Scrive `emailConfermata: { quando,
  come: 'mail' }` con merge, **idempotente** (la seconda apertura risponde
  `gia: true` con la data della prima e non riscrive), poi alza la revisione.
  Risponde solo `{ ok, gia, quando, nome, evento }`: mai email o telefono, la
  pagina e' raggiungibile da chiunque abbia il collegamento. Il freno e' per
  **scheda** (20 in 10 minuti), non per IP: dieci persone dello stesso
  ufficio confermano nello stesso minuto.
- **Perche' la pagina conferma con una POST dallo script** e non aprendosi:
  gli antispam aziendali (Safe Links di Outlook, i proxy di sicurezza)
  visitano ogni collegamento della mail prima della persona, ma non eseguono
  JavaScript. Se bastasse aprire l'indirizzo, ogni iscritto risulterebbe
  confermato da un robot.
- **Il pregresso.** Chi era iscritto prima che la mail avesse il pulsante -
  in sala, aderente, sponsor o online - e' confermato d'ufficio e non riceve
  nessuna mail: `azione: "conferma-email-pregresso"` su `/api/presenze`
  (**solo amministratore**, con `filtro` = la parola dell'evento, es.
  `napoli`) scrive `{ come: 'pregresso', da }` su tutte le schede dell'evento
  senza il campo, a lotti da 400, e salta chi lo ha gia' - dalla mail o da un
  lancio precedente. Nell'area riservata e' il pulsante **"Segna confermati
  gli iscritti finora"**, che compare finche' c'e' qualcuno senza baffetto.
  Le righe del foglio Google storico non hanno una scheda: `/api/iscrizioni`
  le restituisce gia' come pregresso. Il suggerimento sul baffetto dice
  se e' d'ufficio.
- **Lo spostamento.** Chi organizza sposta fra gli aderenti Revilaw o fra
  sponsor e relatori qualcuno che aspetta ancora di confermare: la scheda si
  conferma d'ufficio con `{ come: 'spostamento', da, verso }` e l'invito in
  PDF parte subito, come dopo il clic (vedi `sposta-modalita`). Nell'export
  e' "si' (d'ufficio)", come il pregresso; la diretta, che vuole il clic
  (`come: 'mail'`), non la conta - ma aderenti e sponsor sono in sala.
- **L'ORDINE CONTA: prima si pubblica il servizio con la mail nuova, poi si
  preme il pulsante del pregresso su ogni evento aperto** (Napoli in testa).
  Al contrario chi si iscrive nel mezzo riceverebbe la mail E verrebbe
  segnato d'ufficio: non e' grave (chi clicca dopo resta "pregresso", il
  campo c'e' gia'), ma e' un baffetto che dice meno del vero.
- **La seconda mail: l'invito.** Alla prima conferma (non a quelle dopo) il
  servizio spedisce una seconda mail: per chi e' in sala "Il tuo invito", con
  l'**invito in PDF** allegato da esibire all'ingresso anche dal telefono
  (`lib/pdf-invito.js`, stesso Foglio del PDF degli incontri B2B); per chi
  segue online "Indirizzo confermato", senza allegato, con il promemoria del
  collegamento. Giorno, orario e sede stanno in `DETTAGLI_EVENTO` di
  `lib/conferma-email.js`, per titolo del modulo. L'esito resta sulla scheda
  in `mailInvito: { quando, ok, errore }`; se la posta e' giu' l'indirizzo
  resta confermato e la pagina lo dice ("all'ingresso basta il tuo nome").
  Da qui la mail di iscrizione dice "richiesta registrata", non "posto
  riservato": l'iscrizione e' completa dopo il clic, e le pagine (sito, QR
  al desk, cartello) lo spiegano nello stesso modo.
- **`azione: "richiedi-conferma-email"`** su `/api/presenze` (tutti gli
  abilitati agli Eventi): rispedisce la stessa mail dell'iscrizione dal
  sito, composta dal servizio (il pulsante porta una firma che solo il
  servizio conosce), una volta ogni 10 minuti per scheda; sulla scheda resta
  `emailConfermaRimandata: { da, daNome, quando }`. A chi ha gia' confermato
  risponde `gia: true` senza spedire. Il rinvio **riscrive `mailConferma`**:
  un "mail non inviata" rimasto dall'iscrizione sparisce quando il rinvio
  riesce (e se fallisce resta, con il motivo nuovo). Agli eventi che chiedono
  la conferma parte anche l'**SMS "conferma la tua email"** al cellulare
  verificato (`smsConferma` sulla scheda, `sms: { inviato }` nella risposta),
  e la scheda torna nel giro automatico per il promemoria del giorno dopo.
  **Una scheda che non viene dal modulo del sito** (inserita a mano, da un
  `Portale`, importata senza `mailConferma`: `CONF.dalModuloDelSito`, deciso
  sulla scheda di prima dell'invio) riceve la mail ma **non la sua traccia**
  (`spedisciConferma` con `traccia: false`): niente `mailConferma`,
  `invioConferma` o bandiera, che la farebbero diventare "in attesa di
  conferma" (fuori dai conti della sala e dai promemoria), e niente SMS.
  Com'e' andata resta in `mailConfermaStaff: { quando, ok, errore, via, a }`.
- **La mail parte da un posto solo** (`spedisciConferma`): l'iscrizione dal
  sito, il rinvio dall'area riservata, il pulsante "rimandala" della pagina,
  la domanda "non ho ricevuto la mail" dal modulo `/contatti/` e il giro
  automatico. Ha "Rispondi" verso `info@nextgenerationbusiness.it`
  (`CONFERMA_RISPONDI_A`), l'intestazione `X-Mailin-Tag: conferma-iscrizione`
  (nei log transazionali di Brevo si filtra per tag), i **tempi massimi** del
  server di posta (8 s per collegarsi e per il saluto, 15 s di silenzio, 5 s
  per il DNS: senza, nodemailer aspetta minuti e la funzione si chiude senza
  lasciare traccia) e **un secondo tentativo**, dopo un secondo e mezzo, solo
  per gli errori che passano (tempo scaduto, connessione caduta, un 4xx). Sulla
  scheda scrive `mailConferma: { quando, ok, errore, via, a }` - `via` dice chi
  l'ha fatta partire (`iscrizione`, `rimanda`, `automatico`, `promemoria`,
  `staff`), `a` a quale indirizzo - e `invioConferma: { a, tentativi, falliti,
  ultimo }`. Una `mailConferma` partita per un indirizzo che l'amministratore
  ha corretto dopo, per quello nuovo non vale.
- **`azione: "rimanda-conferma"`** su `/api/iscrizione-nuova` (pubblica, dalla
  pagina di Milano dopo l'invio: "Non e' arrivata? Rimandala"): `{ d, t }` con
  la stessa firma di `stato-iscrizione` (`NL.firmaStato`, resa
  all'iscrizione). Firma cattiva: `403`. Solo per chi deve ancora confermare,
  a un evento che chiede la conferma. **Due minuti** fra un invio e l'altro
  (contando anche la mail dell'iscrizione) e **cinque rinvii nelle
  ventiquattr'ore**, sulla scheda (`rimandaConferma`), in una transazione.
  Risponde `{ ok: true, inviata: true, a }` (l'indirizzo, perche' chi l'ha
  scritto male se ne accorga) oppure `{ ok: false, msg, attesa }` (secondi da
  aspettare, `429`); a chi ha gia' confermato `{ ok: false, confermata: true }`.
  Dentro i due minuti il messaggio dice com'e' andato l'ultimo invio: "Ti
  abbiamo appena mandato la mail..." solo se e' partito, altrimenti "Abbiamo
  appena provato a spedirti la mail e riproviamo in automatico: per chiederne
  un'altra aspetta N secondi." Con i cinque rinvii del giorno finiti vale quel
  limite (anche dentro i due minuti). Non pesa sul freno per IP: ha il suo,
  per scheda.
- **`stato-iscrizione`** porta anche `mail`: `'inviata'`, `'errore'` (l'ultimo
  invio non e' partito: lo riprova il giro automatico) o `'in-attesa'`
  (nessun invio registrato per l'indirizzo di adesso), e **`attesaRimanda`**:
  i secondi prima che "rimandala" possa chiederne un'altra (`0`: adesso),
  calcolati dallo stesso freno di `rimanda-conferma` (`frenoRimanda`: due
  minuti dall'ultimo tentativo, riuscito o no, e il tetto dei cinque al
  giorno), cosi' il conto alla rovescia del pulsante e il servizio non si
  contraddicono.
- **La risposta all'iscrizione** agli eventi verificati porta, oltre a
  `azienda` e `stato`, **`sms`** (vero solo se l'SMS "conferma la tua email"
  e' partito davvero: tetto del giorno o Brevo giu' lo fanno falso) e
  **`smsTipo`**: `'inviata'` se la mail e' partita, `'non-inviata'` se no (e'
  il testo dell'SMS che e' stato usato).
- **Chi si riscrive mentre la sua iscrizione aspetta la conferma** (stessa
  email, o stesso cellulare) non legge piu' "usa il collegamento nella mail
  di conferma", che era un vicolo cieco: il `409` dice che l'iscrizione c'e'
  ma l'indirizzo non e' confermato, di cercare la mail anche in Spam,
  Posta indesiderata e Promozioni, e di scriverci da
  `https://nextgenerationbusiness.it/contatti/?t=mail`. Se si riscrive con il
  numero gia' verificato, la mail riparte (con il freno del pulsante) e il
  messaggio lo dice. Mai l'indirizzo dell'iscrizione trovata. A chi ha gia'
  confermato resta il messaggio di sempre.
- **La bandiera `confermaInAttesa`.** Scritta a `true` sulle iscrizioni dal
  sito agli eventi che chiedono la conferma, **nella stessa transazione della
  scheda** (`VERIFICATA.registra`): se la funzione si chiudesse prima di
  spedire, il giro automatico la ritrova. Si toglie con la conferma (il clic,
  il pregresso e lo spostamento fra aderenti o sponsor), con l'annullamento
  dal collegamento personale (e torna se
  l'iscrizione si riattiva senza conferma), e dal giro quando non ha piu'
  niente da fare. La Modifica dall'area riservata la porta sul documento nuovo
  se l'indirizzo e' lo stesso, e la **accende** se l'indirizzo e' cambiato su
  una scheda del sito di Milano: al nuovo indirizzo la mail la manda il giro,
  entro dieci minuti.
- **Chi e' "in attesa di conferma"** (`inAttesaDiConferma`): non annullata,
  con un indirizzo, iscritta dal sito e senza `emailConfermata`. Mai una
  scheda inserita a mano dall'area riservata (`inserito`), arrivata con un
  `Portale` (Eventbrite, il desk) o caricata con "Importa" (`importato` senza
  `mailConferma`): quelle non hanno una mail da confermare. Una scheda del
  sito che un'importazione ha solo aggiornato (la colonna degli inviti B2B)
  ha la sua `mailConferma`, e resta in attesa. E mai chi lo staff ha segnato
  **presente** (il secondo argomento, la presenza, per chi la conosce: i
  promemoria).
  Conta solo dove l'iscrizione **vale dopo la conferma** (gli eventi di
  `lib/iscrizione-verificata.js`, oggi Milano 2027): li' chi attende non e'
  un posto in sala, non riceve i promemoria (`/api/promemoria-eventi`) e nel
  riepilogo serale sta fra gli in attesa. A Napoli una scheda senza conferma
  e' un iscritto come gli altri. La stessa regola, in `area-riservata/app.js`
  (`inAttesaConfermaMail`), riempie la sezione "In attesa di conferma mail":
  vanno cambiate insieme.
- **L'area riservata** riceve da `/api/iscrizioni`, oltre a `mailConferma`,
  `smsConferma: { quando, ok }`, `invioConferma: { tentativi }` e
  `promemoriaConferma: { quando }`: chi risponde a "non mi e' arrivata" vede
  dall'elenco cosa e' gia' stato fatto.
- **Le prove**: `node prove/conferma-email.prove.js` (Firestore finto).

## Il giro automatico delle mail di conferma (`/api/conferme-email`)

Agli eventi dove l'iscrizione vale solo dopo la conferma dell'email (Milano
2027) una mail con il pulsante che non arriva vuol dire un iscritto che non e'
iscritto, e che di solito non lo sa. Ogni dieci minuti il giro
(`lib/giro-conferme.js`) legge **solo** le schede con la bandiera
`confermaInAttesa` (fino a 2000 per giro; schede nuove solo nei primi 35
secondi, e senza il secondo tentativo immediato della mail: riprova il giro,
con le sue pause) e per ognuna:

| Com'e' la scheda | Cosa fa |
|---|---|
| confermata, annullata, inserita a mano, importata senza mail, da un Portale (Eventbrite, desk), di un evento che non chiede la conferma, segnata **presente** (il documento `presenze/<evento~idIscritto>`, come per i promemoria degli eventi), o **dopo la fine dell'evento** (`fine` in `VERIFICATA.EVENTI`: Milano, 26 febbraio 2027 alle 18) | toglie la bandiera, non spedisce niente |
| nessuna `mailConferma` per l'indirizzo di adesso (la funzione si e' chiusa prima di spedire, o l'indirizzo e' stato corretto) | passati **5 minuti** dall'iscrizione spedisce (`via: 'automatico'`), con l'SMS "conferma la tua email" se non era partito |
| `mailConferma.ok` falso | riprova dopo **5 minuti, 30 minuti, 2 ore e 12 ore** dall'ultimo tentativo: **cinque tentativi** in tutto, poi toglie la bandiera e la lascia allo staff ("mail non inviata" nell'elenco) |
| `mailConferma.ok` vero e niente clic da **un'ora** (e da meno di **22 ore**: oltre tocca al promemoria) | **il sollecito personale** (sotto), solo dalle 8 alle 21 ora di Milano; se il server di posta dice un **no temporaneo** (una risposta 4xx al destinatario o al messaggio) si riprova dopo **30 minuti**, tre tentativi in tutto; un **no definitivo** (5xx: la casella non esiste, il messaggio rifiutato) chiude al primo colpo (`definitivo`), senza riprovare; se la linea cade **dopo il via al testo** (la risposta 354 al DATA: lo sa il registro dei comandi del trasporto), o la funzione si chiude a meta', l'esito e' **incerto** e non si ripete; se il no arriva **prima del destinatario** (il mittente rifiutato, le credenziali, il saluto) o la linea cade **prima del via al testo** (connessione, DNS: non e' partito niente) e' un **guasto del canale**: il tentativo non si conta, si riprova fra mezz'ora, e il giro non prova altre lettere (`sollecitoBloccato` nei conti); resta `sollecitoConferma: { quando, ok, incerto, canale, definitivo, errore, tentativi, a, copia }`, e la scheda resta nel giro per il promemoria |
| `mailConferma.ok` vero e niente clic da **24 ore** | **UN promemoria**, **solo dalle 8 alle 21 ora di Milano** (di notte aspetta, con la bandiera): la stessa mail con "Promemoria:" davanti all'oggetto e l'SMS del promemoria; resta `promemoriaConferma: { quando, mail, sms }` e la bandiera se ne va. Mai un secondo promemoria |

**Il sollecito personale** (`lib/sollecito-conferma.js`). A un'ora dalla mail
con il pulsante partita e non cliccata, una seconda mail: a nome di **Andrea
Missori**, da `revilaw@nextgenerationbusiness.it` (il dominio autenticato su
Brevo con DKIM e DMARC: `revilaw.it` non lo e', e una lettera "da revilaw.it"
firmata da un altro dominio e' il profilo che i filtri guardano storto), con
"Rispondi" verso `andreamissori@revilaw.it` e lui in **copia nascosta**,
**solo testo**, senza collegamenti, immagini o intestazioni da invio di massa
(e' una lettera, non una circolare: e' quello che le fa passare i filtri). Dice
che la richiesta per l'azienda e' registrata ma l'iscrizione non e' completa,
di cercare la mail di `noreply@nextgenerationbusiness.it` anche nello spam e
nelle cartelle Promozioni e Aggiornamenti, che dopo il clic arriva l'invito
in PDF (per chi segue online: la conferma, e le istruzioni con un'email a
parte), e di rispondere se non la trova. Personalizzata con nome, azienda del modulo, data e sede dell'evento
(`CONF.dettagliEvento`); tag Brevo `X-Mailin-Tag: sollecito-conferma`. Una
per scheda. Sulla riga dell'area riservata, sotto l'indirizzo email,
"email da confermare" e ogni invio tentato con data e ora ("sollecito
26/10/2026 15:51", "PEC 27/10/2026 15:51, consegnata (ha risposto)"), in
rosso quello che non e' andato ("NON partito", "PEC non mandata: nessun
indirizzo PEC"). **La copia nascosta non copre un no alla persona**: con due
destinatari, davanti a un no alla casella dell'iscritto, nodemailer va avanti
con la copia e la spedizione "riesce"; il rifiuto si legge dopo, in
`info.rejected` (`rifiutato`, con il dominio in punycode com'e' nella busta),
ed e' un no come gli altri (temporaneo: mezz'ora e si riprova; 5xx:
definitivo), non una lettera mandata; con tutti e due rifiutati nodemailer
lancia un errore solo, con la risposta dell'ultimo, e la persona si giudica
dalla sua (`rejectedErrors`). La copia che il server ha gia' accettato
resta segnata (`copia`) e ai tentativi dopo non si rimanda: Andrea ha gia' la
lettera, e' la persona che manca. Nell'area riservata il suggerimento sulla riga dice "Sollecito
personale mandato il ..." (o "NON partito", "dall'esito incerto", con il
motivo).

**Quello che il giro scrive si vede subito.** L'area riservata legge da una
copia condivisa dell'archivio (`lib/copia-iscrizioni.js`) che si rinnova solo
quando chi scrive alza il numero di revisione (`meta/iscrizioni.rev`): il
giro lo alza una volta per giro, se ha scritto su qualche scheda (mail
partita o riprovata, sollecito, promemoria, PEC, scheda uscita dal giro,
errore). Prima una lettera partita si vedeva solo dopo un'altra scrittura o
dopo sei ore.

**Lo stato del giro si vede nell'area riservata.** Ogni giro lascia su
`meta/confermeEmail` l'ultimo giro con i suoi conti (`ultimoGiro: { quando,
durata, conti }`); `api/iscrizioni.js` lo manda con l'elenco (`giroConferme`,
anche con la risposta "invariato", perche' cambia da solo), e sotto i totali
dell'evento una riga dice "ultimo giro delle conferme alle hh:mm · N
solleciti, N promemoria, N PEC; N in attesa", in rosso con "giro fermo" se
l'ultimo giro ha piu' di 25 minuti e "solleciti fermi: motivo" quando il
mittente non passa o la posta e' giu' (il suggerimento ha tutti i conti e
l'esito del controllo del mittente). Prima un fermo si leggeva solo nei log
di Vercel.

**Il mittente va verificato su Brevo, e il giro lo controlla.** Brevo spedisce
solo da un indirizzo verificato o da un dominio autenticato, e **non lo dice
al momento**: il relay accetta la mail e la scarta dopo, in silenzio ("sender
not valid", solo nei suoi log). Per non segnare partita una lettera mai
arrivata, prima della prima lettera di ogni giro il servizio chiede a Brevo
(API, la chiave `BREVO_API_KEY` degli SMS: `/senders`, poi `/senders/domains`)
se il mittente e' fra i verificati o il suo dominio fra gli autenticati
(`mittenteVerificato`); un si' vale un'ora. Se no, o se non riesce a
chiederlo, **le lettere aspettano** senza consumare tentativi (`sollecitoBloccato`
e `sollecitoMotivo` nei conti e nel log; su `meta/confermeEmail`
`sollecitoMittente: { quando, ok, motivo, mittente }`), e si riprova al giro
dopo. Il mittente predefinito (`revilaw@nextgenerationbusiness.it`) e' gia'
fra i verificati; se si cambia `SOLLECITO_FROM_EMAIL`, il nuovo indirizzo va
aggiunto ai mittenti di Brevo (Mittenti e IP › Aggiungi mittente, con la
conferma dalla casella): al giro successivo partono tutte.

**La PEC di sollecito, un giorno dopo** (`lib/sollecito-pec.js`, azione `pec`
del giro). Se un giorno dopo la lettera l'indirizzo non e' ancora confermato,
lo stesso testo parte **per PEC** dalla casella PEC dello studio (il canale
degli inviti: `PEC_SMTP_*`, `PEC_FROM_EMAIL`) all'indirizzo PEC con cui
l'azienda e' stata invitata, **firmato Revilaw S.p.A.** ("la ringraziamo",
"ci risponda pure a questa PEC"), solo testo. L'azienda e' quella collegata
all'iscrizione: la scheda di `aziendeInvito` scritta sull'iscrizione
(`invitoScheda`), quella a cui punta il codice, o quella con quel codice
(`codice`, `invio.codice`); senza un'azienda con una PEC la scheda resta
`esclusa` e lo dice (chi si e' iscritto senza codice: si assegna il codice dal
menu della riga, e da li' la PEC parte). Di giorno; viene **dopo il promemoria**
di sempre (la scheda resta nel giro finche' la PEC non e' fatta), e dopo la
PEC la scheda esce. Un no temporaneo del gestore (4xx, alla casella o al
messaggio) si riprova dopo mezz'ora, tre volte; un no definitivo (5xx: la
casella PEC non c'e') chiude al primo (`definitivo`); un no sulle credenziali o sul saluto, o la
linea caduta **prima del via al testo** (connessione, DNS, saluto: non e'
partito niente), e' un guasto del canale (`pecBloccato`): non conta, e si
riprova; la linea caduta **dopo** il via al testo e' un esito incerto, che
non si ripete (lo sa il registro dei comandi del trasporto). Sulla scheda resta `pecSollecito: { quando, ok, incerto, canale,
definitivo, esclusa, errore, tentativi, a, azienda, riferimento, messageId }`.
**Le ricevute e la risposta** tornano nella casella PEC: il Message-ID si
registra prima di spedire (`pecRiferimenti`, `tipo: 'sollecito'`, con
l'iscrizione), e il lettore (`lib/lettore-pec.js`) scrive accettazione,
consegna, problema e risposta su `pecSollecito` dell'iscrizione - **non**
sull'invito dell'azienda - e mette la risposta in coda per l'**inoltro per
email ad Andrea Missori** (`lib/inoltro-risposte-pec.js`, come le risposte
agli inviti: oggetto "Risposta alla PEC di sollecito (conferma email) -
<azienda>"). Nell'area riservata, sulla riga: a vista "sollecito gg/mm hh:mm ·
PEC gg/mm hh:mm (ha risposto)", e nel suggerimento a chi, consegnata quando,
la risposta.

**Gli arretrati, una volta** (`recuperoSollecito`, `VERSIONE_SOLLECITO`). Al
primo giro dopo la pubblicazione si rilegge l'archivio e chi aspettava gia' da
prima - fuori dal giro, con il promemoria gia' ricevuto o la mail di giorni
fa - viene segnato (`sollecitoArretrato`) e rimesso nel giro: riceve il
sollecito, di giorno, poche schede per giro, con la presenza riletta prima
di spedire (e, dopo un rinvio della mail con il pulsante, l'ora di tutti), e
poi esce: dopo la lettera non arriva un altro promemoria. Se la mail con il
pulsante riparte dopo la lettera (un rinvio dello staff) la scheda torna
sulla strada di tutti, ma un secondo promemoria non parte mai: lo riceve solo
chi non l'aveva ancora avuto. Chi era ancora nel giro segue la strada di tutti. Su
`meta/confermeEmail` resta `sollecitoArretrati: 1` con `sollecitiArretrati`
(quante). Spento (`SOLLECITO_CONFERMA=no`) il recupero non parte e resta da
fare; spento dopo, gli arretrati aspettano e ripartono quando si riaccende. Il mittente va verificato su Brevo una volta
(Mittenti e IP › Aggiungi mittente); si cambia con `SOLLECITO_FROM_EMAIL` /
`SOLLECITO_FROM_NAME`, e `SOLLECITO_CONFERMA=no` lo spegne.

**Prima i guasti.** Le schede lette si lavorano per urgenza: prima le mail
mai partite e quelle da riprovare, poi le bandiere da togliere, poi i
solleciti, per ultimi i promemoria (i piu' lenti): una fila di promemoria
arretrati non fa aspettare chi si e' appena iscritto. Se le schede lette
arrivano al limite il giro lo scrive nel log (`limitePieno`).

**La scheda di adesso.** La ricerca e' una fotografia: prima di agire su una
scheda il giro la **rilegge** (con la sua presenza) e rifa' il conto. Una
scheda cancellata o spostata nel frattempo si lascia stare, una confermata
non riceve niente; la bandiera si toglie con `update()`, che su un documento
cancellato fallisce invece di ricrearlo vuoto.

**Un giro alla volta.** All'inizio il giro prende un lucchetto su
`meta/confermeEmail` (`lucchettoFino`, 120 secondi, piu' della funzione, e
`lucchettoGiro`) in una transazione; se lo trova preso risponde `occupato` e
non fa niente (un giro lanciato a mano mentre lavora quello programmato, o lo
stesso cron consegnato due volte, manderebbe due mail e due SMS). Alla fine lo
molla solo se e' ancora suo; se la funzione muore, scade da solo.

**Un invio alla volta, anche fra il giro e la persona.** Il lucchetto tiene
lontani due giri, non il giro e il pulsante «Rimandala» (o il rinvio del modulo
/contatti/). Per questo chi sta per spedire lo scrive sulla scheda in una
transazione, PRIMA di spedire: `invioInCorsoFino` (un minuto, azzerato da chi
finisce scrivendo la traccia). Il giro prende cosi' ogni scheda da riprovare;
il rinvio, se trova un invio in corso, risponde di aspettare. Le tracce del
giro (mail, SMS, promemoria) si scrivono con `update()`: una scheda cancellata
dallo staff mentre la mail parte non rinasce come guscio vuoto, che bloccherebbe
una nuova iscrizione con quell'email o quel cellulare.

**Il recupero, una volta.** Le iscrizioni fatte prima della bandiera non
l'hanno: al primo giro dopo la pubblicazione si rilegge l'archivio una volta,
si mette la bandiera a chi aspetta ancora la conferma (e non ha gia' avuto il
promemoria) e si segna su `meta/confermeEmail` (`recupero: 1`). **Chi era in
attesa da piu' di un giorno riceve subito il promemoria, mail e SMS**: e' il
caso di chi dice di non aver mai ricevuto la mail. Per non farlo, prima di
pubblicare si scrive a mano `recupero: 1` su `meta/confermeEmail`.

Protezione come gli altri lavori programmati: `Authorization: Bearer
<CRON_SECRET>`. A mano: `GET /api/conferme-email` con la stessa intestazione;
risponde i conti del giro (`occupato`, `lette`, `limitePieno`, `inviate`,
`riprovate`, `promemoria`, `sms`, `tolte`, `aspettano`, `cambiate` - sparite o
uscite dal giro fra la ricerca e il lavoro -, `errori`, `rimaste`). Le prove:
`node prove/conferme-email.prove.js`.

## L'invito vale per due persone (`/api/promemoria-seconda-persona`)

A Milano 2027 il codice riservato della PEC di invito vale per **due**
iscrizioni (`MAX_PER_CODICE`). Il giro (`lib/promemoria-seconda-persona.js`)
scrive **una** mail, **solo testo** (`MNGB.secondaPersona`), a chi si e'
iscritto con il codice quando e' l'unica persona della sua azienda: l'invito e'
per due, la seconda persona si registri prima che i posti finiscano, con il
codice riportato su una riga sua e il modulo della pagina dell'evento.

**A chi**, tutte le condizioni insieme, rilette sulla scheda di adesso prima
di spedire:

- iscrizione **attiva** a un evento con il tetto per codice (oggi Milano) fatta
  con il codice (`selezionata`, `invitoCodice`);
- con quel codice **una sola iscrizione attiva**, nell'elenco e nel conto del
  codice (`iscrizioniUsate`): un'annullata non conta;
- **indirizzo email confermato** (`emailConfermata`): la mail va li';
- **un giorno** dalla conferma (chi era iscritto da prima la riceve al primo
  giro utile dopo la pubblicazione);
- il codice e' di un **invito** (`campagna: 'invito'`, non degli sponsor) e
  all'azienda e' partito **per PEC**: sulla scheda di `aziendeInvito`
  `invio.canale` o `secondoInvio.canale` `'pec'`, oppure la ricevuta di
  consegna (`ricevute.consegnata`, che un invio dopo per email non cancella),
  oppure una PEC dall'esito mai scritto (`errore.incerto`/`tentativo` sul
  canale `'pec'`, senza invii dopo). La scheda dell'azienda si cerca da quella
  del codice, poi da quella dell'iscrizione, poi per `codice` e per
  `invio.codice` (le schede spostate prima del 22 ottobre 2026), e vale solo
  una scheda con un invio e con quel codice; se non c'e' l'azienda si salta
  (senza segno) e si riprova al giro dopo;
- l'evento non e' a meno di un giorno.

**Chi si e' iscritto senza scrivere il codice** non ha `invitoCodice` e il
giro non lo vede. L'amministratore glielo assegna dall'area riservata, dal
menu della riga, «Assegna codice invito» (`api/presenze.js`,
`assegna-codice`). Vale solo un codice fra quelli spediti per quell'evento
(`codiciInvito`, `CODICI.verifica`): uno sconosciuto o di un altro evento si
rifiuta e non si scrive niente. Prima di scrivere l'area riservata chiede
l'anteprima (`anteprima: 1`, stessi controlli senza scritture) e mostra a quale
azienda e' riservato il codice, e quante iscrizioni ha gia', chiedendo
conferma. Poi si scrive quello che avrebbe scritto il modulo con il
codice (codice, ragione sociale e scheda dell'invito, l'azienda del codice, le
colonne del file, il segno dell'uso sul codice e `stato: 'iscritta'`
sull'azienda). La scheda e, agli eventi con il tetto, il posto nel conto del
codice si scrivono in una transazione che rilegge la scheda
(`lib/iscrizione-verificata.js`, `assegnaCodice`): un codice gia' pieno dice
di no, due richieste insieme (un doppio clic, due amministratori) non contano
due volte ne' su due codici. Un codice gia' sulla scheda non si cambia da li';
i posti 2..N di un ordine (`gruppo`) non lo prendono, e' dell'intestatario.
Sulla scheda resta `codiceAssegnato: { da, daNome, collab, quando, codice,
aziendaPrima }`, che Modifica si porta dietro. Da li' in poi vale
tutto quanto sopra: la mail parte a un giorno dalla conferma dell'email, al
primo giro feriale fra le 9 e le 19. Le prove: `node prove/assegna-codice.prove.js`.

**Una per azienda, una volta.** Il segno sta sul codice:
`codiciInvito/<codice>.secondaPersona: { stato, quando, iscrizione, a,
tentativi, rinvii, errore, prossimo, fino }`, preso in una transazione **prima** di
spedire (`in-corso`, due minuti). Stati: `inviata`; `errore` (un no del server
di posta: si riprova dopo **30 minuti** e dopo **3 ore**, tre tentativi in
tutto, solo per un no a quella casella o a quel messaggio) e poi
`non-partita`; `incerta` (la connessione e' caduta, il tempo e' scaduto o il
server non ha risposto entro 25 secondi **dopo il via al testo** - la risposta
354 al comando DATA -, o la funzione si e' chiusa a meta': il messaggio puo'
essere arrivato e **non** si riprova, meglio una mail in meno che due uguali).
Se il via sia arrivato lo sa la posta del giro: il trasporto delle conferme con
`transactionLog` e un logger che guarda solo il comando DATA e la risposta dopo
(il testo e la password non passano di li'), e la connessione aperta dal giro
(`getSocket`, nodemailer ci fa sopra STARTTLS o TLS e verifica il certificato
come sempre): ai 25 secondi, se il via non e' arrivato, la connessione si
chiude subito e niente puo' piu' partire. Un **guasto del canale**
(credenziali mancanti o sbagliate, server irraggiungibile, lento o muto prima
del via al testo, TLS, conto Brevo bloccato o al tetto, mittente rifiutato,
421/4xx, anche quando arrivano sul destinatario) non
consuma i tentativi: l'azienda resta in `errore` con i tentativi di prima e
riprova fra mezz'ora, poi un'ora, due... fino a un giorno (`rinvii`), e il
giro si ferma (`bloccato` nei conti e nel log), cosi' durante un guasto si
prova al piu' un'azienda per giro. Lo stesso dopo un esito incerto. A lavoro finito il segno si copia sulla scheda,
`promemoriaSecondaPersona: { quando, codice, ok }` (con `escluso` per le
aziende fuori per sempre: codice di sponsor o sparito, invito non per PEC), e
Modifica se lo porta dietro: e' quello che fa saltare l'azienda ai giri dopo.

**Quando.** Dal lunedi' al venerdi', dalle **9 alle 19** ora di Milano; fuori
orario il giro non legge niente. Al piu' **15 mail a giro**. Mittente quello
delle mail di conferma, "Rispondi" verso `info@nextgenerationbusiness.it`
(`CONFERMA_RISPONDI_A`), tag Brevo `X-Mailin-Tag: seconda-persona`.

**Spegnerlo** (per esempio a sala piena): `PROMEMORIA_SECONDA_PERSONA=no` su
Vercel, poi un nuovo deploy; il giro risponde `spento`.

Un giro alla volta (lucchetto su `meta/promemoriaSecondaPersona`, come quello
delle conferme). A mano: `GET /api/promemoria-seconda-persona` con
`Authorization: Bearer <CRON_SECRET>`; risponde i conti (`spento`,
`fuoriOrario`, `occupato`, `lette`, `candidate`, `inviate`, `errori`,
`incerte`, `aspettano`, `escluse`, `saltate`, `rimaste`, `bloccato`). Le prove:
`node prove/seconda-persona.prove.js`.

## Mail di conferma non arrivata: cosa controllare

Quando qualcuno scrive "non ho ricevuto la mail di conferma" (di solito dal
modulo `/contatti/`, e allora la mail a info@ ha gia' in fondo il riquadro
**"Solo per noi"** con quello che risulta):

1. **La scheda su Firestore** (`iscrizioni`, o il riquadro della domanda):
   - nessuna scheda con quell'indirizzo: quasi sempre un **errore di
     battitura**. Si cerca per nome o cellulare nell'area riservata e si
     corregge l'indirizzo con Modifica (la mail al nuovo indirizzo la manda il
     giro automatico entro dieci minuti, o subito con "Rimanda la mail di
     conferma");
   - `mailConferma` assente: la mail non e' mai partita (la funzione si e'
     chiusa prima). Il giro automatico la manda da solo;
   - `mailConferma.ok: false`: il server di posta l'ha rifiutata, con il
     motivo in `errore`. Il giro riprova cinque volte; poi "Rimanda la mail di
     conferma" dal menu della riga;
   - `mailConferma.ok: true`: Brevo l'ha **presa in carico**, che non vuol dire
     consegnata. Avanti al punto 2.
2. **I log transazionali di Brevo** (Transactional -> Logs, filtrando per
   l'indirizzo o per il tag `conferma-iscrizione`): consegnata, rinviata
   (deferred), rimbalzata (soft/hard bounce), bloccata (blocked), segnalata come
   spam.
3. **La blocklist di Brevo** (Contacts -> Blocklisted, transazionali): chi si
   e' disiscritto da una newsletter con il pulsante di Brevo, o ha avuto un
   rimbalzo duro, o ha segnalato spam, finisce li', e da quel momento Brevo
   **accetta e poi scarta in silenzio** anche le mail di conferma
   (`mailConferma.ok` resta vero). Se l'indirizzo e' li' e la persona vuole le
   mail, lo si toglie dalla blocklist e si rimanda.
4. **Lo spam della persona**: cartelle Spam, Posta indesiderata, Promozioni
   (Gmail), e la **quarantena aziendale** che la persona non vede (va chiesta
   al suo reparto informatico). Il mittente e' `noreply@nextgenerationbusiness.it`
   e l'oggetto comincia con "Richiesta di conferma".
5. **Il tracciamento di Brevo.** Con il tracciamento di aperture e clic acceso
   sulle mail transazionali Brevo aggiunge un pixel e riscrive i collegamenti
   (il pulsante passa da un dominio di tracciamento): e' una delle cose che
   piu' fanno finire una mail fra lo spam, soprattutto con Outlook, Libero,
   Aruba e i filtri aziendali. **Si spegne dal pannello di Brevo**, nelle
   impostazioni delle mail transazionali (la voce sul tracciamento di aperture
   e clic), senza toccare il codice; in alternativa serve un dominio di
   tracciamento proprio ben configurato.
6. **Sempre**: la persona ha anche l'SMS "conferma la tua email" con il
   collegamento al modulo, e dalla pagina di Milano il pulsante "rimandala".

## Iscrizioni con il cellulare verificato per SMS (`lib/iscrizione-verificata.js`)

Il modulo di **Milano 2027** (`/milano_febbraio_2027/#iscrizioni`, pagina
`Milano 26 Febbraio 2027 - Iscrizione`) chiede due conferme: il **cellulare**,
con un codice di 6 cifre che arriva per SMS e si scrive nel modulo **prima** di
inviare, e l'**email**, con il pulsante della mail di conferma (come Napoli,
sezione sopra). Valgono tre regole, per evento: **una sola iscrizione per
email**, **una sola per numero**, **un codice invito per due iscrizioni al
massimo**. Gli eventi con queste regole stanno in `EVENTI`, in cima al modulo:
per un evento nuovo basta una riga.

Il **webinar del 10 dicembre 2026** (`/webinar_dicembre_2026/#iscrizioni`,
pagina `Webinar 10 Dicembre 2026 - Iscrizione`, chiave `webinar-2026-12-10`)
ha la stessa riga, con tre cose in piu': `riprese: false` (nessuno e' ripreso,
`iscrizione-nuova` non chiede il consenso alle riprese), `soloOnline: true`
(non c'e' una sala: una scheda senza modalita' vale "online" per i promemoria
e i totali, `sezionePredefinita`, come nell'area riservata) e `contatti:
'webinar-2026'` (il collegamento «scrivici dal modulo» delle risposte,
`linkModuloMail`, apre il modulo dei contatti con il webinar gia' scelto:
`contatti/?t=mail&evento=webinar-2026`). Il modulo manda `modalita: "online"`
per tutti e ha il **codice invito** facoltativo come Milano (`codiceInvito`,
`verifica-codice` appena scritto, azienda bloccata su quella dell'invito,
`MAX_PER_CODICE` iscrizioni per codice): il codice lo assegna il servizio
azienda per azienda quando la PEC parte da «Invii alle aziende»
(`lib/invio-inviti.js`, `CODICI.assegna`, con `pagina: "Webinar 10 Dicembre
2026"`, che e' l'inizio dell'etichetta del modulo: `CODICI.verifica` confronta
il prefisso), e la lettera e' quella scritta sull'evento nell'area riservata
(`invito.lettera` in `EVENTI_DEF`: senza sala, una versione sola,
`invVersioniDi`). Le mail (conferma, sollecito) dicono «il webinar del 10
dicembre 2026» invece di «il convegno di ...» (`tipoEvento` in
`lib/mail-ngb.js`, `online: true` in
`DETTAGLI_EVENTO` di `lib/conferma-email.js`), e la conferma dell'indirizzo
non allega il PDF: solo il file per l'agenda. La pagina è **su invito**:
non compare sul sito (noindex, fuori dalla sitemap, nessun collegamento,
niente popup della diretta in home) e la raggiunge solo chi riceve il
collegamento per email; nell'area riservata sta fra i «Moduli riservati»
dell'evento. Nella tendina del modulo dei contatti c'è la voce del webinar
(solo il nome e la data, senza collegamento alla pagina).

- **`azione: "sms-invia"`** (`pagina`, `telefono`, `email`): solo cellulari
  italiani (`+39 3...`, scritti come capita). Prima di spendere un SMS guarda
  se email o numero sono gia' iscritti (risponde `409` con `campo`): a un
  numero gia' iscritto all'evento il codice non parte mai, nemmeno se
  l'iscrizione l'ha inserita la segreteria scrivendo il numero a modo suo
  ("333 123 4567", "+39 3331234567": `variantiNumero`). Un SMS al minuto per
  numero e **nessun tetto al giorno**, ne' per numero ne' per il servizio
  (`SMS_MAX_GIORNO` vale solo se lo si imposta). Un SMS che non parte (tetto
  pieno, Brevo) non conta: l'invio si toglie e si riprova subito. Il codice
  non si salva in chiaro (`verificheSms.codici`, solo le impronte) e scade
  dopo **5 minuti**; dopo «Invia di nuovo il codice»
  vale anche quello di prima, se arriva in ritardo (alla verifica si
  cancellano tutti).
- **`azione: "sms-verifica"`** (`pagina`, `telefono`, `codice`): cinque
  tentativi per codice, il codice vale una volta. A codice giusto rende
  `token`, la firma del numero (`NL.firmaSms`: evento + numero + scadenza di
  due ore) che il modulo rimanda con l'iscrizione in `smsToken`. Non pesa sul
  freno per IP: ha il suo, per numero.
- **L'iscrizione** senza `smsToken` valido per quel numero risponde `400` con
  `smsKo`. Con la firma buona, una **transazione** scrive la scheda e i
  documenti di unicita' (`iscrizioniUniche`, `<evento>|email|...` e
  `<evento>|tel|...`), e aggiunge la scheda a `iscrizioniUsate` del codice
  invito. Se l'email o il numero sono di un'iscrizione ancora attiva, o il
  codice ha gia' due iscrizioni attive, non si scrive niente e risponde `409`
  (`campo`: `email`, `telefono` o `codice`). **Un'iscrizione annullata libera
  email, numero e posto del codice.** Per l'email contano anche le schede
  inserite a mano dall'area riservata (Eventbrite). Sulla scheda:
  `telefono` leggibile (`+39 333 123 4567`), `telefonoNumero`
  (`+393331234567`) e `telefonoVerificato: { quando, come: 'sms' }`, che
  nell'area riservata e' il baffetto accanto al numero. Il numero verificato
  non si cambia da `/completa_iscrizione/`.
- **Il codice invito e l'azienda.** `verifica-codice` per questi eventi
  risponde `motivo: "esaurito"` quando il codice ha gia' due iscrizioni
  attive, e il modulo lo dice subito. Riconosciuto il codice, il modulo
  scrive da se' la ragione sociale dell'invito nel campo azienda e lo blocca;
  il servizio la tiene ferma comunque, anche dopo: da `/completa_iscrizione/`
  l'azienda di chi ha il codice non si cambia (`aziendaBloccata`), e chi ha
  annullato e ricompila riprende il posto del codice solo se e' ancora libero
  (vedi "Completamento dati partecipanti"). La risposta all'iscrizione porta
  `azienda`, quella scritta davvero sulla scheda: la conferma a video mostra
  quella, anche se il campo era rimasto libero (una verifica del codice
  andata a vuoto).
- **Al desk** (chiave del cartello) il numero non si chiede: la persona e' li'.

**Le variabili.** Gli SMS partono da **Brevo**, con la stessa
`BREVO_API_KEY` della newsletter: sul conto vanno **acquistati i crediti
SMS** (Brevo → SMS), senza crediti l'invio risponde `402` e il modulo dice
"non riusciamo a mandare l'SMS".

| Nome | Valore |
|---|---|
| `SMS_MITTENTE` | il mittente che compare sul telefono, fino a 11 lettere e cifre (predefinito `Revilaw`, il mittente registrato su Brevo per l'Italia: deve restare identico, maiuscole comprese) |
| `SMS_MAX_GIORNO` | tetto di SMS al giorno per tutto il servizio; senza, nessun tetto (predefinito: nessuno) |
| `TURNSTILE_SECRET` | la chiave **segreta** di Cloudflare Turnstile (vedi sotto). Senza, il CAPTCHA e' spento |

> **Il mittente alfanumerico in Italia va registrato.** Dal 2023 gli SMS con
> mittente alfanumerico verso numeri italiani devono avere il mittente
> registrato presso l'operatore (registro AGCOM): si chiede dal pannello
> Brevo, prima di aprire le iscrizioni. Senza, gli operatori possono
> scartare i messaggi.

**Il codice si inserisce da solo sul telefono.** L'SMS finisce con la riga
`@nextgenerationbusiness.it #123456`: e' il formato con cui Android (WebOTP:
Chrome, Edge, Samsung Internet) e iPhone legano il codice al sito e lo
propongono da soli nel campo (`autocomplete="one-time-code"`). Il messaggio
resta sotto i 160 caratteri.

**Il CAPTCHA prima dell'SMS (Cloudflare Turnstile, `lib/captcha.js`).** Prima
di ogni SMS il modulo chiede il gettone di Turnstile (gratuito). La casella
"Non sono un robot" si vede SOLO quando Cloudflare chiede davvero un clic
(`appearance: interaction-only`): di norma la verifica avviene senza che la
persona veda niente, e chi preme «Invia il codice» prima che finisca aspetta
qualche secondo invece di ricevere un errore. Il gettone viaggia con
`sms-invia` in `captcha` e il servizio lo verifica con Cloudflare; un gettone
vale una volta, e la pagina ne chiede uno nuovo SOLO quando la persona chiede
un altro codice (`refresh-expired: 'never'`, niente `reset` in sottofondo:
una verifica rifatta dopo ogni SMS faceva comparire la casella a meta' strada
e cancellava il messaggio del servizio sotto il cellulare). Se Cloudflare
chiede la spunta, la pagina lo dice e aspetta senza limite: il codice parte
da solo appena la casella e' spuntata. Se lo script di Cloudflare non si
carica (rete, estensioni) lo dice subito. Per accenderlo:

1. Cloudflare (account gratuito) -> **Turnstile** -> **Add widget**: dominio
   `nextgenerationbusiness.it`, modalita' **Managed**.
2. La chiave **pubblica** (Site Key) va in `milano_febbraio_2027/script.js`,
   costante `TURNSTILE_CHIAVE` (gia' inserita: widget "NGB Milano iscrizioni"); la chiave **segreta** va su Vercel in
   `TURNSTILE_SECRET`.

Con la chiave pubblica vuota la casella non compare; senza `TURNSTILE_SECRET`
il servizio non la chiede. Con il segreto impostato invece il controllo e'
chiuso: niente gettone buono, o Cloudflare che non risponde, niente SMS.

**Il freno per IP del modulo di Milano** e' di 30 richieste in 10 minuti
(gli altri moduli restano a 8): dallo stesso ufficio si iscrivono in piu'
persone, e il freno vero agli SMS sono il CAPTCHA e i limiti per numero.

**Il secondo SMS: "conferma la tua email"** (`smsConfermaEmail`). Subito dopo
la mail con il pulsante, al cellulare appena verificato parte un SMS (tag
Brevo `conferma-email`, stesso mittente) che dice quale pulsante premere,
nella mail mandata a quale indirizzo, di guardare nello Spam, e che per
qualunque problema puo' scriverci a **info@** o dal **modulo contatti** del
sito ("Problemi? Scrivici a info@nextgenerationbusiness.it o dal modulo
contatti del sito."). **Senza link**: finche' l'SMS ha avuto
`https://nextgenerationbusiness.it/contatti/?t=mail`, alle prove non e'
arrivato, mentre quello con il codice (nessun indirizzo web) arrivava;
operatori e filtri anti-phishing scartano gli SMS aziendali con un link.
Tre testi: mail **partita**, mail **non partita** ("iscrizione
registrata... riproviamo in automatico") e il **promemoria** del giro
automatico dopo un giorno. Regole:

- solo agli eventi verificati e con il numero verificato: mai al desk, mai a
  Napoli; parte anche dal rinvio "Rimanda la mail di conferma" dell'area
  riservata;
- tutti nell'**alfabeto GSM-7** (niente virgolette tipografiche, trattini
  lunghi, puntini di sospensione, maiuscole accentate: `caratteriSms` li conta
  e li rifiuta) e dentro **due SMS** (306 caratteri): l'indirizzo email c'e'
  quando ci sta, altrimenti c'e' la versione senza. Mai la riga
  `@dominio #codice` dell'SMS con il codice;
- **costano due SMS** ciascuno (Brevo conta ogni segmento come un SMS) e
  contano nel tetto giornaliero `SMS_MAX_GIORNO`, se impostato: a tetto pieno non partono, e
  l'iscrizione passa lo stesso;
- aspettano Brevo al massimo 8 secondi (`chiamataBrevo` con `attesa`), e un
  SMS che non parte non ferma niente: resta scritto sulla scheda in
  `smsConferma: { quando, ok, errore, id, tipo }` (senza il numero);
- **il testo e' nuovo**: se sul conto Brevo i contenuti degli SMS vanno
  approvati per il mittente registrato (`Revilaw`), questi tre vanno fatti
  approvare prima di aprire le iscrizioni, o gli operatori possono scartarli.

- **Le prove**: `node prove/iscrizione-verificata.prove.js` (Firestore,
  Brevo e Cloudflare finti).

## Riepilogo serale delle iscrizioni (`/api/riepilogo-iscrizioni`)

**Il webinar del 10 dicembre 2026 non ha il riepilogo.** Dal 16 dicembre
2026, su richiesta di chi organizza, la mail di mezzanotte non parte piu' per
il webinar (`riepilogoMezzanotte: false` sulla sua voce in `EVENTI` di
`lib/iscrizione-verificata.js`; `lib/riepilogo-iscrizioni.js` la lascia fuori
dai suoi `EVENTI`), nemmeno con la chiamata a mano: chi si iscrive per la
differita si vede nell'area riservata. Il resto del webinar (modulo, conferma
dell'email, credenziali) non cambia. Per un altro evento basta la stessa voce.

A **mezzanotte, ora di Milano**, per gli eventi di
`lib/iscrizione-verificata.js` (oggi Milano 2027) parte agli organizzatori una
mail con le iscrizioni **completate** nella giornata appena finita (l'email
confermata quel giorno, anche se il modulo era di giorni prima: nome,
azienda, ruolo, email, cellulare, ora, azienda invitata), chi e' ancora **in
attesa di confermare** l'email, i totali (aziende, aderenti, sponsor e
relatori, e la loro somma: vedi sotto) e il pulsante per l'area riservata (`/area-riservata/#eventi`). **Se non ci sono
conferme nuove ne' persone in attesa non parte niente.** Le annullate non
contano. "In attesa" e' la stessa regola dei promemoria e dell'area
riservata (`inAttesaDiConferma`, in "Conferma dell'indirizzo email"): le
iscrizioni inserite a mano, quelle arrivate con un Portale (Eventbrite, il
desk) e quelle caricate con "Importa" non hanno una mail da confermare e non
ci compaiono mai.

**UNA MAIL SOLA per aziende e aderenti** (`riepilogoSerale` in
`lib/mail-ngb.js`; fino a ottobre 2026 erano due). Dall'alto: la giornata in
numeri (nuove conferme e attese delle aziende, iscrizioni nuove e corrette
degli aderenti, fatture da emettere), i totali dell'evento, la parte
degli **aderenti** e poi quella delle **aziende** (le confermate del giorno,
chi e' in attesa). Gli aderenti vengono prima perche' i loro dati per la
fattura stanno solo in questa mail: se la mail e' troppo lunga si accorciano
gli elenchi delle aziende, mai quelli degli aderenti (vedi sotto). L'oggetto
dice tutte e due: "Iscrizioni Milano del 15/01/2027 - aziende: 2 confermate,
1 in attesa; aderenti: 1 nuova (aziende 152, con aderenti e sponsor 190)"; una
notte recuperata lo dice anche qui e nel riquadro in cima ("aderenti dal
06/02/2027 al 07/02/2027: 2 nuove"). Parte se almeno una delle due parti ha
qualcosa di nuovo; l'altra c'e' lo stesso, con i suoi numeri. Una parte che
non si e' potuta leggere, o che per quel giorno e' gia' stata mandata, non
ha numeri (direbbero zero): c'e' solo una riga che lo dice.

**Gli aderenti** (cena del 26 e meeting del 27 febbraio, la pagina
`/milano_febbraio_2027/aderenti/`, collezione `iscrizioniAderenti`, in
`lib/iscrizioni-aderenti.js`): a ogni iscrizione non parte piu' nessun avviso
interno, parte solo la mail all'iscritto, con quota e dati di fatturazione.
Qui non c'e' un'email da confermare, perche' l'iscrizione vale da quando
arriva: niente "in attesa" e niente "confermata". Per ogni quota
(`contiAderenti` in `lib/riepilogo-iscrizioni.js`) la loro parte contiene:
- **le nuove iscrizioni del giorno** (`primaVolta`), con recapiti, studio e
  citta', tutti i dati per la fattura, la quota IVA inclusa e le note per la
  cena. Chi ha corretto il modulo lo stesso giorno resta fra le nuove, con i
  dati nuovi;
- **le iscrizioni aggiornate**: arrivate prima e inviate di nuovo quel giorno
  (`quando`), con i campi della fatturazione cambiati rispetto a fine giornata
  precedente (dalla `storia` della scheda);
- **i numeri**: iscritti alla cena e al meeting e fatture da emettere, con
  l'importo.

Se a qualcuno la mail con quota e dati di fatturazione **non e' partita**
(`mail: false` sulla scheda), il riepilogo lo scrive sotto il suo nome.

**I totali, nella mail** (e negli stessi termini nell'area riservata,
in testa all'elenco di Milano, dove pero' si leggono in due riepiloghi,
"Totali in presenza" e "Totali online": vedi sotto):
- **Totale aziende**: le persone iscritte al convegno, in sala e online, senza
  gli aderenti, senza sponsor e relatori e senza chi aspetta ancora di
  confermare l'email. Si contano le
  STESSE righe dell'elenco dell'area riservata: la pagina che contiene
  "milano" (il `filtro` dell'evento in `VERIFICATA.EVENTI`), anche le
  iscrizioni inserite a mano, dal desk e importate, una riga per le persone
  della colonna Partecipanti; la conferma dell'email vale per l'indirizzo (una
  riga confermata con lo stesso indirizzo basta) e chi e' segnato "presente"
  non aspetta piu'. Non contano le annullate, le righe cancellate dall'elenco
  (`iscrizioniCancellate`) e gli invitati ai soli incontri B2B;
- **Aderenti**: gli iscritti alla cena e al meeting, piu' chi chi organizza ha
  messo nella sezione "Aderenti Revilaw" del convegno ("38 (35 cena e
  meeting, 3 solo convegno)");
- **Sponsor e relatori**: le persone nella sezione "Sponsor e relatori"
  dell'elenco (chi l'evento lo fa): un posto lo occupano, ma non sono aziende
  ospiti, e si contano a parte;
- **Totale aziende + aderenti + sponsor**: la somma dei tre, cioe' tutte le
  persone dell'evento una volta sola. Chi e' iscritto al convegno **e** alla
  cena (stesso indirizzo email) e' un aderente e si conta una volta, con la
  cena, anche se la sua riga sta fra sponsor e relatori; la mail lo dice. Se
  la sua riga del convegno vale per piu' persone (un ordine da Eventbrite),
  gli altri restano dove sono.

Nella parte degli aderenti il numero della cena si chiama "Iscritti", per non
confonderlo con i totali. La lista "in attesa di conferma" delle aziende
non porta piu' chi e' gia' segnato presente in sala.

La regola sta in `totaliConAderenti` (`lib/riepilogo-iscrizioni.js`) e, uguale,
in `area-riservata/app.js`: `prove/totali-aderenti.prove.js` le confronta. Per
sapere chi e' nella sezione degli aderenti e chi e' stato cancellato il lavoro
legge anche le presenze e `iscrizioniCancellate`; se una di queste letture, o
quella degli aderenti, non riesce, la mail parte senza i totali, con le
confermate delle aziende ("Aziende: iscrizioni confermate in tutto").

**Nell'area riservata i totali sono due riepiloghi**, "Totali in presenza" e
"Totali online" (`RIEPILOGHI` e `totaliPerDove` in `area-riservata/app.js`),
uno sotto l'altro con le stesse caselle della mail (totale aziende + aderenti
in tutto + sponsor e relatori = totale, e accanto,
in ambra e fuori dalla somma, le aziende in attesa di conferma mail e i totali
con le attese dentro): la sala e la diretta si
preparano separatamente, e la somma dei due riepiloghi e' l'evento intero,
cioe' i totali della mail. Sono gli unici numeri in testa all'elenco di
Milano: i riquadri dei conteggi degli altri eventi (iscrizioni, indirizzi,
sezioni in sala, il riquadro dei posti) li' non ci sono; i conteggi per
sezione restano nelle voci sopra l'elenco. Le righe del convegno vanno dove dice la loro
modalita' - in presenza, aderenti Revilaw e sponsor e relatori in presenza,
online online - anche quelle in attesa di conferma, che aspettano nel
riepilogo della modalita' scelta. Gli iscritti alla cena e al meeting vengono
di persona e stanno in presenza, salvo chi si e' iscritto al convegno online
(e non anche in sala): e' un aderente che si conta online, una volta, con la
cena; il suggerimento del riquadro lo dice. I totali si aggiornano con
l'elenco e, per le iscrizioni alla cena e al meeting, ogni quattro minuti.
Dopo le aziende in attesa ci sono **i totali con le attese dentro**
("aziende con le attese" e "totale con le attese", cioe' aziende + aderenti +
sponsor), in evidenza
su tutto il resto, in un riquadro a fondo blu pieno: quanti sarebbero se
confermassero tutte, con la stessa regola, per
cui chi aspetta ed e' iscritto alla cena e al meeting e' gia' fra gli
aderenti e non si aggiunge (il suggerimento lo dice quando la somma non
torna). `prove/totali-aderenti.prove.js` verifica
anche la spartizione: riepilogo per riepilogo aziende + aderenti + sponsor =
tutti, e i due riepiloghi insieme fanno il totale intero. Chi aspetta fra
sponsor e relatori sta nel riquadro dell'attesa, ma non fra le "aziende con le
attese": confermando va fra sponsor e relatori (salvo chi e' iscritto alla cena
e al meeting, gia' contato fra gli aderenti), e il suggerimento lo dice.

**Le due parti tengono ognuna il suo modo di non spedire due volte.** Le
aziende si prenotano su `meta/riepilogoIscrizioni-<evento>` solo quando hanno
qualcosa da dire (e se la mail non parte la prenotazione si toglie; se e'
partita resta, anche quando dopo Firestore non risponde). Gli
aderenti, una volta per notte su
`meta/riepilogoAderenti-<quota>`, che tiene l'**ultimo giorno spedito
davvero** (`ultimoGiorno`, segnato solo DOPO che la mail e' partita; mentre
spedisce c'e' `inCorso`, che ferma qualunque altro giro, anche per un altro
giorno, finche' non finisce o non passano dieci minuti). Senza `ultimoGiorno`
(la prima notte, anche se e' fallita prima di cominciare) si parte da
`riepilogoDal` della quota, il giorno in cui il riepilogo ha preso il posto
degli avvisi (2026-10-22).
Questa mail e' l'unico avviso di un'iscrizione da fatturare, quindi **non si
perde un giorno**: se una notte la posta non risponde, o la funzione si ferma
a meta', la notte dopo la mail copre anche il giorno rimasto indietro ("dal
... al ...", fino a una settimana), anche la prima notte in assoluto. Con
`&forza=1` un giorno gia' coperto si rispedisce da solo, uno non ancora
coperto si copre insieme a quelli prima: forza non salta giorni. Senza
niente di nuovo il periodo degli aderenti si segna coperto lo stesso. Un
errore nella lettura delle aziende non ferma gli aderenti (la mail parte e lo
dice), e viceversa. Ogni persona e' un blocco solo, e la mail resta sotto il
taglio di Gmail a 102 KB: la parte HTML si misura come viaggia, in
quoted-printable (`LIMITE_MAIL`, 98 KB: per un testo italiano il 7% in piu'
dei byte, per dei nomi in cirillico anche il triplo). Gli aderenti ci stanno
sempre interi (trenta in un giorno pesano una settantina di KB); se con loro
non c'e' posto, la mail accorcia gli elenchi delle aziende, prima gli in
attesa piu' vecchi e poi le ultime confermate, e scrive quante ne mancano ("E
altri 85, iscritti prima di questi: l'elenco completo e' nell'area
riservata"). Gli in attesa, che tornano ogni notte, sono comunque al massimo
quaranta, gli ultimi arrivati; i numeri nel riquadro in cima li contano tutti.
Se anche senza le righe delle aziende la mail passa il taglio vero di Gmail
(102 KB: gli aderenti da soli sono troppi, dalla cinquantina in su in una
notte) toglierle non servirebbe: restano intere, e in cima la mail dice che
Gmail potrebbe accorciarla e come aprirla tutta ("Visualizza intero
messaggio"); gli aderenti sono anche nell'area riservata.

- **Quando.** I cron di Vercel contano in UTC: il lavoro gira alle 22 e alle
  23 UTC (`vercel.json`) e fa qualcosa solo quando a Milano e' mezzanotte,
  cosi' regge il cambio dell'ora legale.
- **Una volta sola per giorno**: il giorno spedito resta su
  `meta/riepilogoIscrizioni-<evento>`. Se la posta non risponde il giorno si
  libera, e si recupera a mano.
- **A mano** (prova o recupero): `GET /api/riepilogo-iscrizioni?giorno=aaaa-mm-gg`
  con `Authorization: Bearer <CRON_SECRET>`; `&forza=1` rispedisce un giorno
  gia' mandato. Con il **giorno di oggi** (o uno futuro) e' un'**anteprima**:
  le mail partono con "Anteprima:" nell'oggetto e il giorno non si segna,
  cosi' a mezzanotte la mail vera parte lo stesso, con chi si e' iscritto
  dopo la prova.
- **Destinatari**: in `lib/riepilogo-iscrizioni.js` (DESTINATARI); si possono
  cambiare senza toccare il codice con la variabile `RIEPILOGO_DESTINATARI`
  (indirizzi separati da virgola).
- **Le prove**: `node prove/riepilogo-iscrizioni.prove.js` (anche gli aderenti) e `node prove/iscrizioni-aderenti.prove.js` (all'iscrizione parte solo la mail all'iscritto).

## Accredito dal QR al desk (dentro `/api/iscrizione-nuova`, `lib/accredito-desk.js`)

Il giorno del convegno al desk c'e' un cartello con un QR (lo produce
`badge-napoli/cartello.js`). Chi arriva **senza essersi iscritto online** lo
inquadra e apre `/p26/` dal proprio telefono: scrive l'email (o nome e
cognome), e

- se **risulta iscritto online**, con un tocco passa in sala e riceve per
  mail l'invito in PDF da esibire all'ingresso;
- se **risulta gia' in sala** (presenza, aderente, sponsor), si fa rimandare
  una copia dell'invito;
- se **non risulta**, compila il questionario - gli stessi campi del modulo
  del sito - e segue la strada di tutti (conferma dell'indirizzo, poi
  l'invito). La presenza la segna lo staff all'ingresso, con l'invito in mano.

Due azioni sull'endpoint pubblico, piu' un caso dell'iscrizione normale:

- `azione: "presenza-cerca"` con `email` e/o `nome` + `cognome`, `evento`
  (`napoli-2026-10-02`), `chiave`. Cerca fra le schede dell'evento (archivio
  condiviso di `lib/copia-iscrizioni.js`, cancellate escluse) prima per email
  normalizzata, poi per nome e cognome senza accenti. Risponde **solo**
  `{ ok, trovato, rif, nome, cognome, azienda, modalita, giaPresente, perNome }`:
  mai email, telefono o identificativo. `rif` e' l'impronta
  dell'identificativo, non l'identificativo (che contiene l'email): chi ha
  cercato per nome non scopre con quale indirizzo si e' iscritta la persona.
- `azione: "presenza-invito"` con `rif`, `evento`, `chiave`. Chi era iscritto
  **online** passa in **presenza** (fra le presenze, dove la sezione vince
  sulla scheda; la coda per la sala finisce; nota "In sala dal QR gg/mm hh:mm"
  con la firma `da: "qr-desk"`); chi e' gia' in sala (presenza, aderenti,
  sponsor) resta dov'e'. A tutti parte la mail **"Il tuo invito"** con il PDF
  da esibire all'ingresso (`lib/conferma-email.js`, `spedisciInvito`), e
  l'esito resta sulla scheda in `mailInvito`. Lo stato "presente" NON si
  scrive: lo mette lo staff all'ingresso, con l'invito in mano. Risponde
  `{ ok, trovato, spostato, invito, nome, cognome }`.
- L'**iscrizione nuova** dal telefono e' il payload del sito con in piu'
  `origine: "qr-desk"` e `chiave`: la scheda viene scritta in `presenza`,
  senza coda, con `extra.Portale = "Desk (QR)"` (si legge nella colonna
  Portale dell'elenco, e l'area riservata la conta nel riquadro "registrati al
  desk"). Da li' segue la strada di tutti: mail "Richiesta di conferma", clic,
  mail "Il tuo invito" con il PDF. Nessuna presenza scritta dalla pagina. Senza la chiave buona, un'iscrizione che si dichiara dal
  desk e' un'iscrizione dal sito come le altre.

**La chiave.** Le due azioni funzionano solo con `chiave` uguale a
`PRESENZA_NAPOLI_CHIAVE` (confronto a tempo costante) e **solo dal 25 settembre al 3
ottobre 2026** (fuso di Roma). Altrimenti rispondono `{ ok: true, trovato:
false }` senza dire perche' e senza scrivere nulla: "passa in sala e mandami l'invito" non si
deve poter fare da casa, e "questo indirizzo e' iscritto?" non deve diventare
un modo per scoprire chi viene al convegno provando indirizzi. Senza la
variabile impostata NON esiste una chiave buona: tutto resta spento. La
chiave sta nel QR come frammento (`/p26/#k=...`), quindi non viaggia verso il
server della pagina.

**Il freno per IP e' un altro.** Tutta la sala esce dal wifi dell'hotel con
un indirizzo solo: 8 richieste in 10 minuti le consumerebbero le prime tre
persone in fila. Le richieste con la chiave buona hanno un freno loro (240 in
10 minuti per IP), che ferma solo un telefono impazzito.

**Le prove**: `node prove/accredito-desk.prove.js` (Firestore finto, niente
da installare).

**Il piano B**: senza rete al desk si usa la lista stampata (`badge-napoli`,
`out/codici.csv`) e si segna a mano dall'area riservata dopo.

**Il foglio Google non riceve piu' le iscrizioni di Napoli** (ne' dal sito ne'
dal QR): era una copia, e a ogni riga nuova un automatismo agganciato al foglio
spediva da solo altre due mail all'iscritto ("Manifestazione di interesse").
Il servizio e' l'unica strada; gli altri moduli del sito scrivono sul foglio
come prima.

## Incontri B2B

**L'unita' e' l'AZIENDA, non la persona.** Un invito per impresa, un
collegamento per impresa, una prima preferenza per impresa. La mail parte una
sola volta a tutti i referenti insieme e li nomina; il collegamento
(`?a=<azienda>&e=<evento>&t=<firma>`) e' lo stesso per tutti loro, e ha un
contesto di firma SUO - non quello della scheda, perche' quel token apre anche
`/completa_iscrizione/`, che SCRIVE, e un collegamento fatto per girare fra i
referenti darebbe a ciascuno la facolta' di riscrivere l'iscrizione di un
collega. Dalla pagina l'azienda indica TRE preferenze in ordine (la prima
prenota tavolo e orario, la seconda e la terza sono solo il tavolo e le assegna
lo staff), il NOMINATIVO di chi partecipa a ciascuna - scelto fra i referenti
dell'invito - e le altre esigenze da approfondire. A ogni modifica parte una
mail sola a tutti i referenti, con il foglio del desk aggiornato; lo stesso
quando lo staff sposta, assegna o annulla. Il pezzo di modello sta in
`lib/chiavi-azienda.js` (la chiave: partita IVA, ragione sociale, dominio, e -
ultima spiaggia - la scheda stessa), in `lib/agenda-modello.js`
(`b2bAziende/{evento}--{aziendaId}`, con coda ed esigenze) e in
`lib/agenda-b2b.js` (le operazioni); le prove stanno in
`prove/azienda-b2b.prove.js`.

Il modo di prima - un invito per PERSONA, un tavolo, un orario - resta vivo e
provato (`prove/agenda-b2b.prove.js`): lo sceglie la scheda, e chi ha in casella
una mail vecchia continua a vedere la pagina di cui quella mail parla.

L'invito B2B non e un sondaggio di gradimento: e la convocazione con cui
Revilaw chiama le aziende agli incontri. Ogni argomento del convegno e un
tavolo, piu la revisione legale e la certificazione ISO, che tappe del
programma non sono ma tavoli si; gli argomenti tenuti da due persone hanno
anche il loro secondo tavolo. Dodici tavoli in tutto (`lib/temi-b2b.js`,
`AREE_B2B`), e ci sono solo quelli che si tengono davvero.

### Tavoli GEMELLI e tavoli INTERNI

Due proprieta' su `AREE_B2B` dicono come un tavolo si comporta:

- `gemelloDi` - il secondo tavolo di uno stesso argomento. Per chi organizza
  restano DUE tavoli (due referenti, due griglie, due chiusure); per l'azienda
  sono UNO con il doppio dei posti. Il modulo mostra una voce per famiglia
  (`famiglieB2B`, `slotDiFamiglia`), la stessa ora si prenota due volte e a
  quale dei due gemelli finisce lo decide `prendiSlot` DENTRO la transazione -
  il primo libero, il capofila per primo. Prima il modulo li elencava tutti e
  due con lo stesso titolo: sembrava un errore, e all'impresa toccava scegliere
  una cosa che non e' sua;
- `interno` - il desk Revilaw. Nasce ACCESO (`normalizzaAree`: e' l'unico
  caso in cui `attiva` vale true senza che nessuno l'abbia toccato), non
  compare nell'invito ne' nel modulo, e `prendiSlot` lo rifiuta a chi non
  e' lo staff. Ci si arriva solo da `esigenza-assegna`: l'azienda lo legge
  nella mail, con il foglio allegato.

Chi assegna dall'area riservata passa `staff: true`: il tavolo e' quello
PRECISO che ha scelto (spostare sul gemello e' una decisione, non un ripiego),
i controlli restano accesi e i tavoli interni sono ammessi. `forzato` e'
un'altra cosa ancora: spegne anche i controlli.

#### La mail del desk dice QUALE questione

"Per la questione che ci avete segnalato" non basta: un'impresa che ce ne ha
scritte tre non sa quale, e chi si presenta al desk nemmeno. `esigenza-assegna`
passa ora la domanda a `inviaConfermaAzienda` (quarto argomento,
`{ questione: { testo, perChi } }`), e la mail la riporta per intero in un
blocco suo - "La questione che ci avete segnalato" - subito sotto gli incontri:
chi apre questa mail vuole sapere l'ora e di che cosa si parlera', e le due cose
si leggono insieme o non si leggono.

Sul **foglio allegato** la stessa domanda sta sotto l'incontro (`nota` sul
tavolo, stampata da `lib/pdf-prenotazione.js`), accorciata a 240 caratteri e a
tre righe: e' un campo libero, e venti righe spingerebbero fuori pagina
l'incontro dopo. Vale per qualunque incontro con una nota, non solo per il
desk: e' l'unica riga che dice perche' quelle due persone si siedono.

Attenzione a `normalizzaTavoli` (`lib/orari-b2b.js`): riduce ogni tavolo ai
campi che elenca, e quello che non e' elencato **sparisce senza un errore**,
prima della mail e prima del foglio. `nota` ha dovuto essere aggiunta li',
come a suo tempo i nominativi.

La mail parte **a tutti i referenti** dell'azienda, in un messaggio solo:
l'appuntamento e' dell'impresa, e chi si presenta al desk puo' non essere chi
ha scritto la domanda. Lo fa gia' `inviaConfermaAzienda` per costruzione (una
mail, tutti gli indirizzi), e `prove/desk-revilaw.prove.js` adesso lo verifica
riga per riga invece di darlo per scontato.

### La sezione "Solo incontri B2B"

Un'azienda aggiunta a mano dalla finestra degli inviti e' invitata agli
INCONTRI, non al convegno: messa fra gli iscritti in presenza farebbe contare
un posto che nessuno occupera', e il totale in sala e' proprio il numero con cui
si prepara la sala. Nasce quindi con `modalita: 'b2b'` - una quinta sezione
(`MODALITA_SCELTE` in `api/presenze.js`, `SEZIONI_MODALITA` in
`area-riservata/app.js`) che vale `sala: false` come l'online, ma che
`daInvitareB2B` comprende: agli incontri ci va, in sala no. Da li' si sposta
in presenza come da qualunque altra sezione, il giorno in cui quell'impresa
decide di venire anche al convegno.

E dall'ELENCO degli iscritti resta fuori del tutto: la sezione ha
`fuoriElenco: true`, e `soloIscritti` (in `area-riservata/app.js`) la toglie
prima che l'elenco la disegni o la conti. Non e' una sezione in piu' da
guardare: quelle schede non sono iscrizioni al convegno, e tenerle in elenco
vorrebbe dire trovarsele in mezzo agli ospiti a ogni ricerca, in ogni
esportazione e in ogni conto degli indirizzi doppi. Vivono dentro la finestra
degli inviti B2B, che e' l'unico posto dove servono - e la finestra avverte
prima di toglierne una, perche' tolta di li' non si trova piu' da nessuna
parte.

**Chi la cerca fra gli iscritti, pero', non trova niente e non sa perche'.** E'
il rovescio della stessa scelta: da fuori non si vede che quell'elenco salta
una sezione, si vede solo che l'azienda non c'e', e chi la cerca conclude che
e' stata dimenticata. Succede spesso, perche' un referente che ha prenotato un
incontro esiste per forza da qualche parte: se la sua impresa non risulta fra
gli iscritti, e' quasi sempre questo.

Ora la ricerca dell'elenco lo dice. Quando non lascia nessuna riga, si guarda
anche fra gli invitati ai soli incontri (`invitatiFuoriElenco`, che cerca in
ragione sociale, nominativo, indirizzo, ruolo e telefono) e, se il nome e' li',
sotto la tabella compare un riquadro: quale impresa, con quali referenti e a
quale indirizzo le e' arrivato l'invito, perche' non sta in elenco, e un
pulsante che apre la finestra degli inviti **gia' filtrata su quel nome**
(terzo parametro di `modaleInvitoB2B`) - arrivarci e dover rifare la ricerca a
mano vanificherebbe il pulsante. Se quell'impresa deve venire anche in sala,
da li' la si riporta in presenza.

Il riquadro lo monta `attrezzaTabella` (`opts.seVuoto`, generico: riceve il
testo cercato e restituisce l'HTML da mettere sotto la tabella, o niente) e si
legge **solo** quando la ricerca non ha lasciato righe: un avviso accanto a una
tabella piena direbbe una cosa falsa. Le prove stanno in
`prove/cerca-fuori-elenco.prove.js`, e verificano anche il montaggio - le
funzioni possono essere giuste e non servire a nessuno, se nessuno le chiama.

### Il giustificato e la sillabazione

Il testo delle mail e' **giustificato**, ed e' una scelta di chi le firma.
Giustificare pero' vuol dire allargare gli spazi fra le parole finche' la riga
arriva in fondo, e in una mail non c'e' niente che spezzi le parole a fine
riga: i programmi di posta non sillabano, e `hyphens:auto` lo capiscono in
pochi (Outlook no). Su una colonna di 520px vengono i "fiumi" bianchi che
attraversano il paragrafo.

I punti di sillabazione quindi ce li mettiamo noi, con il **trattino morbido**
(U+00AD): e' un carattere, non uno stile, quindi lo capiscono tutti i lettori
di posta, e dove la riga non si spezza non si vede niente. Le regole sono
quelle dell'italiano (`sillabeIt` in `area-riservata/newsletter-format.js`): i
gruppi di vocali non si dividono mai, una consonante fra due vocali va con la
vocale dopo, le doppie si dividono, restano attaccate la s impura, i digrammi
e muta+liquida. Niente trattino se da una parte resterebbero meno di tre
lettere, perche' "a-zienda" a fine riga si legge come un errore di stampa.

Due cose che, sbagliate, fanno danno e sono sotto prova
(`prove/mail-sillabe.prove.js`):

- i **segnaposto** (`{{REFERENTI}}`, `{{AZIENDA}}`, `{{B2B}}`) non si toccano:
  sono parole lunghe fatte di sole lettere, e sillabarle vorrebbe dire non
  riconoscerle piu' al momento di sostituirle - al destinatario arriverebbe la
  mail con il segnaposto stampato dentro;
- **indirizzi e collegamenti** nemmeno: si sillaba solo cio' che e' una parola
  e basta, mai un token che contenga `@`, `.` o `/`. Un indirizzo si
  seleziona, si incolla e deve funzionare. Una parola seguita da un punto o
  dai due punti ("attivita'.", "specialista:") invece si sillaba: la
  punteggiatura si stacca, si spezza la parola e la coda si riattacca;
- il **marchio e i nomi della sede** non si spezzano (`NON_SILLABARE`: Next
  Generation Business, Eurostars Excelsior, Partenope...): "Next Gene-" a
  fine riga e' il difetto che la tipografia evita con un'eccezione, e le
  regole italiane su un nome inglese darebbero tagli sbagliati;
- **titoli, sopratitoli, etichette e valori del riquadro** dei promemoria
  passano da `testoHtml(x, true)`: senza trattini morbidi, senza
  `hyphens:auto` e a sinistra. Un titolo non si giustifica (come nelle
  altre testate del formato e nell'invito B2B), e un valore del riquadro e'
  un dato breve: sul telefono va su due righe, e giustificato lascerebbe tre
  parole con buchi larghi. Un titolo sillabato si legge come un errore, e un
  indirizzo copiato dal riquadro deve arrivare in Maps senza caratteri
  invisibili dentro.

Il **testo semplice** resta pulito: li' un carattere invisibile non serve a
nessuno.

### La mail in ogni lettore di posta, Outlook in testa

Il formato dei promemoria (`promemoriaEvento` in
`area-riservata/newsletter-format.js`) e' stato passato al setaccio dei
lettori di posta: Outlook classico per Windows (che impagina con il motore
di Word), il nuovo Outlook e Outlook.com, le app Outlook, Gmail (anche con
account non Google, dove il foglio di stile non arriva), Apple Mail, Samsung,
Yahoo, Thunderbird, e i temi scuri di ciascuno. Quello che ne e' venuto, e
perche':

- **Outlook per Windows a 125% e 150%**: la tabella a larghezza fissa dentro
  il commento condizionale porta la larghezza anche nello stile, e l'`<html>`
  dichiara `xmlns:o`, senza il quale il blocco `PixelsPerInch` viene
  ignorato. Word tratta i pixel degli attributi come fisici e quelli del CSS
  come punti scalati: la colonna restava 600 fisici e i margini crescevano.
- **Spaziatori e filetti** (`stileVuoto`): corpo 1px, interlinea pari
  all'altezza e `mso-line-height-rule:exactly`. Word non onora `font-size:0`
  e tratta altezza e interlinea come minimi: un `&nbsp;` senza corpo prende
  l'altezza di una riga di Times 12pt. Mai su una cella con un'immagine
  dentro, che con "exactly" verrebbe ritagliata.
- **Immagini con `height`** calcolato dalle dimensioni reali del file: con le
  immagini bloccate (l'impostazione predefinita di Outlook) il segnaposto ha
  l'altezza giusta e la testata non salta al download. `height:auto` nello
  stile resta e vince negli altri client, cosi' la fascia resta fluida.
- **Tema scuro**: il meta `color-scheme` vale `light only` (con `light` da
  solo le app Gmail lo ignorano e invertono la testata); il logo e' un PNG
  opaco con il navy dentro (`logo-revilaw-bianco-su-navy.png`) e la fascia
  ha il fondo trasparente (`fascia-filigrana-trasparente.png`): dove un
  client schiarisce la cella il marchio resta leggibile e la fascia segue la
  testata. Per gli Outlook a motore web, che segnano con `data-ogsb` e
  `data-ogsc` quello che ricolorano, le classi `bd` e `bx` scuriscono i soli
  bordi, che altrimenti restano righe luminose sul grigio. Le classi stanno
  su tutte le mail del formato (riquadri, scheda, piedi), e il selettore e'
  solo nella forma sull'antenato (`[data-ogsb] .bd`): quella composta con la
  classe Outlook.com non la legge.
- **Niente `<br>` nelle celle giustificate** (`perRiga`): Word stira fino al
  margine anche la riga che finisce con un'interruzione manuale ("Cordiali
  saluti," a tutta larghezza). Una riga per cella e' sempre l'ultima del suo
  paragrafo.
- **Indirizzi di posta nel testo** diventano un `mailto:` esplicito con il
  colore dello studio (`linkPosta`): Outlook classico non li renderebbe
  cliccabili, Gmail li farebbe blu a modo suo. Dopo la chiocciola un `<wbr>`,
  cosi' nei riquadri stretti l'indirizzo puo' andare a capo senza sfondare.
  Via e codice fiscale del piede stanno in un `<a>` del colore del piede, per
  la stessa ragione (`rigaMittente`).
- **Titoli veri** (`<h1>`, `<h2>`) con tutti gli stili in linea e
  `margin:0`, cosi' un lettore di schermo ha una struttura da scorrere; a
  sinistra e senza trattini morbidi, come detto sopra.
- **Pulsante alto 48px** in ogni client (interlinea esplicita nel link, 48
  nel VML di Outlook) e, nel **solo testo**, il `mailto` del pulsante scritto
  in chiaro ("scrivere a info@..., oggetto: ...") con il separatore di firma
  `-- ` di RFC 3676, che Thunderbird riconosce.
- `lang="it"` anche su `<body>` e sulle tabelle di involucro: i webmail
  incollano solo il corpo nella loro pagina, e l'`<html>` non arriva.

Le prove in `prove/mail-telefono.prove.js` e `prove/mail-sillabe.prove.js`
coprono quello che si legge dal codice; quello che si vede solo aprendo la
mail (Outlook a 125%, i temi scuri) va controllato con un invio di prova.
**I gemelli del servizio** (`lib/mail-ngb.js`, `lib/diretta-mail.js`) hanno
ancora l'involucro di prima: in Outlook per Windows manca perfino la tabella
a larghezza fissa, e le mail che spediscono da li' (conferme, inviti B2B,
diretta) si allargano a tutta la finestra. Da allineare in un passaggio a
parte, insieme a `lib/mail-layout.js` (gli manca solo `:root{color-scheme}`
e il `lang` sul body) e a `diretta/prove/anteprima/costruisci.js`, che
elenca ancora i file di prima del logo e della fascia.

**Scelte prese in questa revisione**, da sapere perche' si vedono: titolo,
sopratitoli, etichette e valori del riquadro dei promemoria sono passati a
sinistra (prima erano giustificati, e su due righe si stiravano); nel
catalogo (`area-riservata/promemoria-eventi.js`) le due anteprime del
ringraziamento stanno sotto i 90 caratteri e nel riquadro l'indirizzo per la
video call sta da solo, con `VERSIONE_TESTI` aggiornata (i promemoria gia'
confermati con la versione precedente vengono segnalati da riaprire);
l'oggetto non e' cambiato; la sillabazione delle parole seguite da punto o
due punti riguarda la prosa di tutte le mail del formato, non solo i
promemoria.

### La forma dell'invito B2B

Giustificato vuol dire **tutto** il corpo, non i soli paragrafi: le voci
dell'elenco "Come funziona", le righe del riquadro "Quando e dove", le note in
coda. Basta un blocco lasciato a bandiera perche' la pagina si veda montata da
due mani diverse, e sono proprio i blocchi che si aggiungono dopo a
dimenticarselo. Fuori restano il **titolo** della testata (un titolo non si
giustifica) e il **piede**, centrato apposta.

Le tre sezioni del corpo - "Quando e dove", "I tavoli della giornata", "Come
funziona" - hanno una forma sola (`sezione` dentro `invitoB2BAzienda`):
etichetta in alto, contenuto sotto, filetto blu a sinistra. Prima erano due
riquadri disegnati a mano e, in mezzo, un titoletto nudo per i tavoli: tre pesi
diversi nella stessa pagina.

Dei tavoli si scrive **solo il titolo**. La descrizione dice in una riga e mezza
quello che il titolo dice in tre parole, e ripetuta nove volte trasformava
l'elenco in una colonna di grigio in cui non si distingueva piu' un tavolo
dall'altro: chi legge deve poter scorrere gli argomenti con l'occhio e fermarsi
sul suo. Per esteso stanno sulla pagina di prenotazione, dove si sceglie
davvero.

L'ordine e' quello in cui si legge: perche' scriviamo, quando e dove, che cosa
si puo' scegliere, come si sceglie, e **solo a quel punto** il pulsante. Le due
note sul collegamento - chi altri l'ha ricevuto, fin dove lo si puo' passare -
stanno in coda: quella sui colleghi stava fra le regole e il pulsante, e
interrompeva proprio nel punto in cui chi legge ha finito di capire e sta per
prenotare.

### L'invito ricorda di guardare il programma dei lavori

Gli incontri corrono **a margine dei lavori in sala**, e la scaletta si aggiorna
fino agli ultimi giorni: chi sceglie un orario senza averla riletta rischia di
prendersi l'incontro proprio durante l'intervento per cui era venuto, e a quel
punto salta l'uno o salta l'altro. La riga sta nel riquadro "Quando e dove" -
dove si parla della giornata - con il collegamento alla pagina del convegno
(`urlPagina` in `EVENTI_DEF`, che arriva alla mail come `evento.url`), perche'
la scaletta vive li' e li' si aggiorna da se'.

Senza quell'indirizzo resta il consiglio **senza** il collegamento: meglio una
frase in meno che un link a vuoto. Le prove stanno in
`prove/mail-invito-forma.prove.js`, con e senza pagina dell'evento.

### La copia nascosta a chi preme il pulsante

Ogni mail che parte da un comando dell'area riservata torna in **copia
nascosta** a chi l'ha fatta partire: e' la prova che e' partita, e con che
testo. Il manuale lo prometteva da sempre; le mail dell'agenda B2B - un orario
assegnato (`coda-assegna`, `esigenza-assegna`), un incontro spostato
(`b2b-sposta`), una prenotazione disdetta (`agenda-libera`), un'azienda tolta
dagli incontri (`b2b-azienda-elimina`) - partivano **senza**.

Ora la portano. L'indirizzo lo passa chi chiama (`{ ccn: chi }` a
`inviaConfermaAzienda`, dove `chi` e' `ctx.email`), e la regola sta in un posto
solo: `ccnDiChiAgisce` in `lib/agenda-b2b.js`.

**Il rovescio conta quanto il dritto.** Quando a prenotare e' l'**impresa**
dalla sua pagina (`b2b-azienda-salva` in `api/iscrizione-nuova.js`), chi ha
premuto e' lei: non c'e' nessun operatore, e in copia non deve finire nessuno.
Percio' l'indirizzo lo passa chi chiama e, quando non c'e', non si inventa. Chi
e' gia' fra i destinatari non si mette anche in copia, che sarebbe la stessa
mail due volte.

`prove/azienda-b2b.prove.js` percorre i cinque casi uno per uno: la prenotazione
dell'impresa (nessuna copia), l'assegnazione, lo spostamento, la disdetta e
l'eliminazione (copia a chi ha premuto), e controlla che l'indirizzo stia in
`bcc` e non fra i destinatari veri.

### Che si leggano sul telefono

Quasi tutti aprono la posta dal telefono, e una mail composta su una colonna da
600 pixel li' arriva stretta a 320. Le cose che si rompono sono sempre le
stesse, e nessuna si vede rileggendo il testo:

- **Il corpo troppo piccolo.** Sotto i **14px** una frase intera, su un
  telefono, si legge storcendo gli occhi. Le etichette - corte, maiuscole,
  spaziate, in grassetto - reggono i **13**, non meno. Erano a 12 e 13: le
  misure sono salite di un passo **ovunque**, non solo sul telefono, cosi' non
  ci sono due rese da tenere allineate.
- **Il contrasto.** Un grigio chiaro su fondo chiaro sparisce al sole. La
  soglia e' quella delle linee guida, **4,5 a 1**: la riga del motivo in fondo
  (`#94A3B8` su fondo chiaro, 2,4 a 1) e' passata al grigio del resto del
  piede, e il navy-glow sopra il titolo (`#5B89B8` sul fondo scuro, 4,1 a 1) e'
  stato schiarito a `#7FA8CE`, che sta a 6 a 1 e resta piu' tenue del sommario.
- **Il giustificato, che non si tocca.** Giustificare vuol dire allargare gli
  spazi finche' la riga arriva in fondo, e su una colonna da una quarantina di
  caratteri basta una ragione sociale in maiuscolo che non si spezza perche' la
  riga si apra in voragini ("Gentile      COMPAGNIA      UNICA"). Per un po'
  sotto i 480px si era andati a bandiera; **e' stato deciso il contrario**: il
  giustificato e' il modo in cui questo studio scrive le lettere, su ogni
  schermo, ed e' una scelta di chi le firma. Contro i buchi resta quello che si
  puo' fare davvero, cioe' **spezzare le parole**: `hyphens:auto` sta sia negli
  stili delle celle (`ALLINEA`) sia nel foglio di stile (`.par`), e riduce lo
  spazio da recuperare a fine riga. La prova controlla che la bandiera **non
  torni**: e' il genere di riga che si riaggiunge "per leggibilita'" senza
  chiedere.
- **Le larghezze fisse.** La colonna dell'ora, 110px comodi su 600, su 320 si
  prende il 39% della riga e spezza in tre il nome del tavolo. Sotto i 480px si
  stringe a 62 e l'ora va a capo fra le due ("10:00 -" sopra, "10:30" sotto):
  senza togliere il "a capo" la colonna non si stringerebbe comunque, perche' a
  tenerla larga e' il testo.
- **`text-size-adjust`.** I telefoni ingrandiscono da se' il testo che giudicano
  piccolo, e nel farlo scompaginano la colonna. L'involucro dell'area riservata
  lo impediva da sempre, quello del servizio no: le mail si vedevano diverse a
  seconda di chi le aveva composte.

Le prove stanno in `prove/mail-telefono.prove.js`, e leggono l'HTML vero senza
aprire un browser: le misure stanno scritte nel foglio di stile e negli stili
delle celle. Controllano anche che le **due copie** delle regole - l'involucro
dell'area riservata e quello del servizio - dicano la stessa cosa: se una resta
indietro, meta' delle mail si legge bene e meta' no, e non lo scopre nessuno.

### Due versioni della stessa mail, e la scelta e' di chi spedisce

L'invito B2B si compone in due forme, e nella finestra degli inviti si sceglie
quale mandare (due pulsanti sopra l'anteprima, che la segue):

- **Lettera completa** (`invitoB2BAzienda`): spiega perche' scriviamo, quando e
  dove, i tavoli, le sette regole della prenotazione, e arriva al pulsante alla
  fine. E' quella giusta per un'impresa che non ci conosce, o per un primo
  invito: chi ci arriva ha gia' deciso.
- **Versione breve** (`invitoB2BAziendaBreve`): il **pulsante per prenotare sta
  in cima**, sopra ogni spiegazione. E' quella giusta per chi apre la posta dal
  telefono fra due riunioni, e per un secondo giro a chi la lettera lunga non
  l'ha letta. Sotto il pulsante restano i tavoli, e in un riquadro "In breve" le
  quattro cose che servono per decidere: quanto dura un incontro, quando e dove,
  entro quando si prenota, che cosa si sceglie dal collegamento.

Non sono una buona e una brutta: sono due modi di aprire la posta.

**Che cosa NON cambia fra le due.** L'oggetto, che si compone in un posto solo
(`oggettoInvitoB2B`): e' la riga su cui si decide se aprire, e averne due da
tenere allineate a mano vorrebbe dire ritoccarne una e scoprire l'altra fra un
mese, in una casella altrui. E i **segnaposto** (`{{NOME}}`, `{{AZIENDA}}`,
`{{REFERENTI}}`, `{{SE_COLLEGHI}}`, `{{B2B}}`), che sono gli stessi: a
sostituirli e' il servizio, e un nome diverso in una delle due vorrebbe dire una
mail spedita con `{{AZIENDA}}` scritto dentro.

**Le sette regole nella breve non ci sono.** Sono sette frasi, ed e'
esattamente quello che questa mail evita: stanno sulla pagina, dove si prenota,
e una riga dice che ci sono. La prova `prove/mail-invito-forma.prove.js`
verifica che prima del pulsante non ci sia **ne' un riquadro ne' un paragrafo**
di prosa (altrimenti non sarebbe piu' una seconda versione: sarebbe la prima, un
po' piu' corta), che il testo sia meno della meta' di quello della lettera, che
l'oggetto sia lo stesso, che i segnaposto ci siano tutti e che anche qui si dia
del Voi e si scriva giustificato.

Il servizio non sa quale delle due gli arriva, e non deve saperlo: la mail gli
arriva **gia' composta** dall'area riservata (`mail: {oggetto, html, testo}` nel
corpo di `invita-b2b-azienda`), come per tutte le altre.

### Un invito riservato, e si legge prima di aprire la mail

L'oggetto e' **"Importante - {{NOME}}: INVITO RISERVATO agli incontri B2B, Next
Generation Business, ..."**, e a spedire diventa *"Importante - ANTUR S.R.L.
BENEFIT: INVITO RISERVATO agli incontri B2B, ..."*.

**Due registri, e non e' una svista.** "Importante" ha la sola iniziale
maiuscola, "INVITO RISERVATO" e' tutto maiuscolo: la prima e' la parola che dice
di aprire la mail, le seconde sono quelle che dicono che non e' una circolare,
ed e' su quelle che si vuole l'occhio. Un oggetto tutto maiuscolo e' una delle
cose che i filtri della posta pesano, e questa e' posta che arriva a chi non ci
ha mai scritto: alzare la voce su DUE parole soltanto, senza punti esclamativi,
dentro una riga per il resto normale, e' quanto si puo' fare senza pagarlo alla
consegna. La prova `prove/mail-invito-forma.prove.js` conta le parole maiuscole
dell'oggetto e pretende che siano esattamente quelle due (le sigle con cifre o
punti, come "B2B", non contano). In una casella piena l'oggetto e' spesso l'unica riga che
qualcuno legge: "Gli incontri B2B della Vostra azienda" si scambiava per una
comunicazione di servizio mandata a tutti gli iscritti, e una mail del genere si
apre la settimana dopo. Questa non va a tutti - va alle imprese scelte una per
una, con la colonna `Invito B2B` - e chi la riceve deve saperlo dalla riga
dell'elenco.

**Il nome dell'impresa subito dopo**, perche' "riservato" da solo e' quello che
scrive chiunque mandi la stessa lettera a duemila indirizzi: la parola che non
si puo' falsificare e' la ragione sociale di chi legge. Prima del nome stanno
tredici caratteri: anche "COMPAGNIA UNICA LAVORATORI PORTUALI", trentacinque
caratteri, rientra nei primi quaranta che un telefono mostra.

Il nome resta un **segnaposto**: la mail si compone una volta sola per tutte le
aziende, e a sostituirlo e' il servizio al momento dell'invio, che e' l'unico a
sapere a chi sta spedendo. Vale anche per l'oggetto - `subject` passa da
`sostituisci()` in `invita-b2b-azienda` come il testo e l'HTML. Finche' non ci
passava, un segnaposto messo li' sarebbe partito **scritto per esteso**, che e'
il peggior modo di dire a un'impresa che la lettera non era per lei;
`prove/azienda-b2b.prove.js` manda due inviti a due aziende diverse e controlla
che ciascuna riceva il proprio nome e che di `{{` non resti traccia. Le
virgolette dell'HTML nell'oggetto non si mettono: un oggetto non e' HTML, e
`&amp;` li' si legge.

Nella finestra degli inviti l'oggetto si **vede**, sopra l'anteprima, gia'
scritto con il nome della prima azienda spuntata: ora che cambia da una mail
all'altra, lasciarlo invisibile vorrebbe dire spedire centoventi oggetti diversi
senza averne letto nemmeno uno.

Le due parole stanno in **testa** all'oggetto perche' i telefoni lo tagliano
dopo una quarantina di caratteri, e quello che conta deve stare prima del
taglio. Poi lo ripetono l'anteprima (la riga grigia accanto all'oggetto), il
titolo della testata, il sommario e la nota in coda ("Questo invito e' riservato
a {{AZIENDA}}"). Nel corpo c'e' anche il **perche' proprio a loro**, in un
paragrafo corto che si legge anche scorrendo: i posti ai desk sono limitati e
l'invito va alle imprese che si scelgono una per una.

La pagina di prenotazione dice le stesse parole ("Il Vostro invito riservato
agli incontri B2B", in `incontri_b2b/index.html`): chi apre il collegamento deve
ritrovarsi dove si aspettava.

Le prove stanno in `prove/mail-invito-forma.prove.js`: ritagliano il corpo dalla
mail vera, cercano i blocchi di prosa (trenta lettere in su, cioe' quelli che
vanno a capo davvero) e pretendono il giustificato su tutti; controllano anche
che l'oggetto cominci da "Invito riservato" e che le stesse parole tornino nella
testata e nel testo semplice.

### Una mail per indirizzo, e nomina gli altri

L'invito e' dell'AZIENDA - un collegamento solo, le stesse scelte - ma i
messaggi partono uno per **indirizzo**. La frase "questo invito e' arrivato
anche a ..." elencava tutti i referenti, compreso chi la stava leggendo, che si
vedeva annunciare se stesso; adesso ciascuno legge gli ALTRI. Due persone che
condividono la casella ricevono una mail sola e vengono nominate tutte e due:
chi apre quella posta e' uno dei due e non sappiamo quale, quindi "gli altri"
li' non si puo' dire.

La copia nascosta a chi manda parte una volta per azienda, non una per
referente. La risposta porta `inviate` (le aziende) e `mail` (i messaggi).

### "Assegnata" lo dicono le prenotazioni, non la memoria

Una preferenza in coda e un'altra esigenza diventano `assegnata` quando gli si
da' un orario, ma l'orario vive in un altro documento e si puo' annullare da
li'. Senza ritorno, quelle restavano assegnate per sempre: il riepilogo non le
mostrava piu' fra quelle da assegnare (sono "fatte") e il modulo dell'azienda
continuava a dire "questo incontro e' gia' fissato". Due schermi che raccontano
due cose diverse, e nessuno dei due quella vera.

Adesso `agenda-libera` riapre quello che aveva portato li' l'incontro
(`rilasciaCoda` per la coda, `riapriEsigenzeAssegnate` per le esigenze), e in
lettura `codaViva` / `esigenzeVive` (in `lib/agenda-modello.js`) confrontano lo
stato scritto con le prenotazioni vere: se l'incontro non c'e' piu', la voce
torna in attesa. Il secondo serve per quello che e' gia' rimasto indietro - una
riga di verita' che non dipende dall'essere passati dal punto giusto.

### Eliminare un'azienda dagli incontri (`b2b-azienda-elimina`)

Non e' "toglierla dall'elenco" (`invito-b2b-segna` con valore vuoto, che spegne
la scelta e lascia tutto dov'e'): qui gli orari che l'azienda aveva prenotato
tornano liberi per le altre, la sua richiesta a orari esauriti si chiude e il
documento `b2bAziende/{evento}--{id}` sparisce - con lui il collegamento, la
coda e le altre esigenze. L'iscrizione all'evento non si tocca: e' un'altra
cosa, vive nell'elenco degli iscritti e si cancella da li', dove si vede chi si
sta cancellando. Nessuna mail, e riservato all'amministratore come tutte le
cancellazioni.

L'area riservata la usa dalla riga della singola azienda e, subito dopo, spegne
la scelta; se quell'azienda esisteva SOLO per gli incontri (tutti i suoi
referenti in sezione `b2b`) cancella anche le schede, che altrimenti
resterebbero invisibili dappertutto.

### Allineare gli incontri al programma nuovo (`b2b-allinea`)

Salvare un programma che manda sul palco chi tiene un tavolo con un'impresa
gia' prenotata viene rifiutato (`conflittiConPrenotazioni`, in
`lib/programma-evento.js`). Dire soltanto di no pero' vuol dire mandare chi
organizza ad aprire il riepilogo, cercare quegli orari, spostarli uno per uno e
tornare indietro a risalvare - e intanto il programma nuovo resta fuori.

`b2b-allinea` riceve la scaletta NUOVA (quella che si sta salvando, non quella
scritta) e sposta gli incontri che ci finiscono sotto:

1. la **stessa ora sul tavolo gemello**, quando c'e': l'impresa tiene l'orario
   che si era scelta e cambia solo chi la riceve;
2. altrimenti l'**ora piu' vicina** sullo stesso argomento (fra i gemelli: il
   tema l'ha scelto lei).

La destinazione dev'essere libera, non chiusa a mano e non coperta dal palco
**secondo la scaletta nuova** - spostare un incontro dentro un altro impegno
vorrebbe dire rifare il giro domani - e per questo il posto lo sceglie l'azione
e lo prende con `forzato`, perche' `prendiSlot` da solo leggerebbe la scaletta
ancora salvata. Chi non trova posto resta dov'e' e torna in risposta
(`nonSpostati`): a quell'impresa si telefona, non le si cancella l'incontro.
Una mail per azienda alla fine, non una per incontro. Prove:
`prove/desk-revilaw.prove.js`.

### Le altre esigenze

Tre azioni, in `agenda-b2b.js`: `esigenza-segna` (gestita/riaperta),
`esigenza-cancella` (sparisce; non si "scarta" come le preferenze, perche' e'
testo libero e tenerne memoria non serve a nessuno) e `esigenza-assegna`, che
la porta a un tavolo. Quest'ultima prende l'orario con `scelta = 4`
(`SCELTA_ESIGENZA`) e non con 2 o 3: "il posto della stessa azienda con la
stessa preferenza" e' la regola con cui il modello decide quale incontro
liberare, e senza un numero suo portare un'esigenza al desk cancellerebbe la
seconda preferenza gia' fissata a quell'impresa. Prove:
`prove/desk-revilaw.prove.js`.

Chi riceve la mail sceglie **l'ORARIO** del suo incontro: la giornata di ogni
tavolo e divisa in appuntamenti e se ne prenota **uno** (vedi "L'agenda a
slot" qui sotto). Prima c'era un modo diverso - si spuntavano i tavoli a cui
sedersi, ognuno con la sua fascia oraria - e resta vivo per gli inviti gia
partiti cosi ("Un orario per ogni tavolo", piu avanti): a decidere quale
pagina vede l'ospite e il SUO invito, non la versione del programma.

### Il modello dell'agenda (`lib/agenda-modello.js`)

Documenti, orari e stato dei tavoli stanno in un file loro, senza posta ne
PDF: cosi lo puo leggere anche chi ha bisogno solo di SAPERE chi ha prenotato
- per esempio `programma-evento.js`, che prima di salvare la scaletta deve
controllare se manda sul palco qualcuno gia atteso a un tavolo. `agenda-b2b.js`
lo usa e ne riespone tutto, quindi per il resto del servizio non cambia niente.

### L'agenda a slot: tavoli, referenti, orari (`lib/agenda-b2b.js`)

Due documenti per evento, e non uno, perche si scrivono in momenti diversi e
da mani diverse: chi configura non deve poter sovrascrivere una prenotazione
presa un attimo prima.

- `b2bAgenda/{evento}` - **la configurazione**, scritta dall'area riservata
  (sezione Eventi, finestra "La giornata", sotto "La giornata degli incontri"):
  `giornata` (`inizio`, `fine`, `durata` in minuti, `pranzoDa`/`pranzoA`) e,
  per ciascuna area, `attiva`, `referenti` (chi tiene il tavolo),
  `chiusi` (gli orari chiusi A MANO) e `nota`. Di partenza: dalle 10:00
  alle 17:00, mezz'ora per incontro, pausa 13:30-14:30 - dodici
  appuntamenti per tavolo, come la giornata del convegno.
- `b2bPrenotazioni/{evento}` - **chi ha preso cosa**: `aree[area][chiave
  oraria]` con la scheda del prenotato, e `richieste`, quelle di chi ha
  trovato tutto esaurito. La chiave oraria e `"1030"` e non `"10:30"`: e il
  nome di un campo dentro una mappa di Firestore, e li i due punti sono un
  carattere da evitare.

**UN ORARIO PRENOTATO NON SI TOCCA** (`bloccoSuPrenotazioni`). Dall'altra
parte di ogni prenotazione c'e un'impresa che ha in mano un foglio con
quell'ora, quel tavolo e quel nome sopra. Quindi `agenda-salva` risponde
**409** - e non scrive niente - quando la modifica farebbe sparire un incontro
gia preso:

- **chiudere** quell'orario;
- **spegnere** il tavolo che lo contiene;
- **cambiare la forma della giornata** (inizio, fine, durata, pausa) in modo
  che quell'orario non esista piu. E' il caso piu insidioso: senza il blocco
  la prenotazione resterebbe scritta in `b2bPrenotazioni` ma non comparirebbe
  piu da nessuna parte, e il giorno del convegno si presenterebbe qualcuno che
  non aspettiamo piu.

Si blocca il **cambiamento**, non lo stato: un orario prenotato che era gia
chiuso (succede assegnando un posto d'ufficio con `forzato`) resta chiuso,
altrimenti quel tavolo non si potrebbe piu salvare nemmeno per cambiargli la
nota. Il messaggio dice quale orario, quale tavolo, chi ci sarebbe e cosa fare
prima. L'area riservata non fa nemmeno premere quegli orari, ma fra quando ha
disegnato la griglia e quando qualcuno preme possono passare dieci minuti: qui
si decide sull'ultima versione dei dati.

Le regole, tutte dentro una **transazione**, perche e qui che due ospiti si
incontrano:

- **un orario, una persona**: chi arriva secondo si sente rispondere
  `motivo: "occupato"` e la pagina si ricarica da sola con la griglia
  aggiornata. Se a decidere fosse il browser, si prenoterebbero tutti e due e
  uno dei due lo scoprirebbe il giorno del convegno;
- **un solo orario a testa** (per evento): chi cambia idea SPOSTA la sua
  prenotazione - il posto vecchio si libera nello stesso passaggio - invece di
  tenerne impegnati due;
- **la pausa pranzo non produce appuntamenti**: uno slot che si sovrappone
  anche solo in parte alla pausa non esiste. Meglio un buco di venti minuti
  che un ospite convocato mentre la sala mangia;
- **un orario chiuso non e un orario occupato**, e la pagina lo dice con
  parole diverse: il primo non c'e mai stato (il referente e sul palco), il
  secondo l'ha preso qualcun altro;
- **gli orari chiusi si ripuliscono da soli**: cambiando durata o orari della
  giornata, una chiusura che non corrisponde piu a nessuno slot sparisce,
  altrimenti toglierebbe un posto senza che si veda dove.

**CHI TIENE IL TAVOLO E' SUL PALCO: quell'orario si chiude da se**
(`chiusureDaPalco` in `lib/agenda-modello.js`). Una persona sola non puo stare
in due posti: se la scaletta (`programmaEventi/{evento}`) la manda sul palco
alle 10:40, alle 10:40 il suo tavolo non e prenotabile. Prima lo si diceva
soltanto - un avviso giallo nell'area riservata, "chiudi quegli orari prima
che qualcuno li prenoti" - e fra l'avviso e la mano di chi organizza c'era una
finestra in cui un'impresa poteva prenotare un incontro che non sarebbe mai
potuto avvenire. Ora quegli orari si ricavano dalla scaletta ogni volta che
l'agenda si legge, e valgono anche dentro `prendiSlot` (`motivo: "palco"`),
non solo a video.

- **dieci minuti di margine**, prima e dopo (`MARGINE_PALCO`): fra il leggio e
  il tavolo c'e la sala da attraversare e chi ti ferma per una domanda. Un
  incontro attaccato alla tavola rotonda e' un incontro che comincia in
  ritardo, con un'impresa che aspetta e non sa perche. Lo stesso numero sta in
  `area-riservata/programma-giornata.js`, che con quello dipinge di rosso
  mentre si scrive la scaletta, e in `conflittiConPrenotazioni`, che con quello
  RIFIUTA di salvare una scaletta sovrapposta a una prenotazione gia presa;
- **non si riapre premendoci sopra**: nella griglia dell'area riservata un
  orario cosi e ambra, dice "chiuso / sul palco" e non si preme. Si riapre
  spostando la voce nella scaletta, oppure si usa lo stesso assegnando
  l'orario d'ufficio (`agenda-assegna`, che e sempre `forzato`): forzare e una
  decisione di chi organizza, non un errore da impedire;
- **senza scaletta non si chiude niente**: un evento senza programma scritto,
  o una voce senza ore, non toglie nessun posto. Non sapere dove sono le
  persone non e una ragione per togliere orari.

**I TAVOLI DOPPI sono due tavoli.** Un orario di un tavolo ospita UNA
prenotazione sola, quindi un argomento tenuto da due persone in parallelo ha
due voci in `AREE_B2B` (`modello-231` e `modello-231-b`, `rating-legalita` e
`rating-legalita-b`, `merito-creditizio` e `desk-revilaw-b`, `finanza-agevolata`
e `finanza-agevolata-b`): ognuna con i suoi
referenti, i suoi orari e le sue chiusure, cosi se uno dei due e sul palco
l'altro continua a ricevere. Chi invita sceglie a quale dei due convocare
l'impresa. L'azienda invece vede **una voce sola con il doppio dei posti**:
l'argomento e l'ora sono suoi, a quale dei due professionisti mandarla no.

> **`desk-revilaw-b` e il secondo tavolo del MERITO CREDITIZIO**, non un desk
> della segreteria: era nato cosi' ed e' stato convertito, perche' il merito
> creditizio e l'argomento piu' richiesto e il desk interno ne serviva uno
> solo. **L'identificativo non e stato cambiato**: e la chiave con cui il
> tavolo viaggia fra invito, prenotazione e agenda, e riscriverlo avrebbe
> staccato dal loro tavolo gli appuntamenti gia presi e le chiusure gia
> decise. Per la stessa ragione la riga resta in fondo all'elenco e non accanto
> al merito creditizio: l'ordine e quello con cui viaggiano le prenotazioni per
> indice. E' il caso per cui `id` e `nome` sono due cose diverse. Il nome di
> prima resta in `NOMI_STORICI`, perche' un invito partito mesi fa parla ancora
> per nome.
>
> **In agenda quel tavolo va dato al referente giusto.** Il tavolo si attiva
> quando gli si assegna un referente: se ci fosse rimasta la persona del desk
> della segreteria, si ritroverebbe seduta a un tavolo di merito creditizio.


> **`finanza-agevolata-b` e' un POSTO IN PIU', non un desk nuovo.** La richiesta
> era "un altro slot per ogni orario sullo stesso tavolo": nel modello pero' un
> orario di un tavolo tiene UNA prenotazione (`aree[tavolo][ora]` e' una casella
> sola), quindi il secondo posto alle 10:00 e' per forza una seconda voce in
> `AREE_B2B`, che si fonde con la prima nella stessa famiglia. Per l'azienda non
> cambia niente: vede "Finanza agevolata" con due posti a ogni ora, e il nome
> resta quello di sempre. Per chi organizza e' una riga in piu' in agenda, a cui
> va dato **il referente che siede in quel secondo posto**: due imprese alla
> stessa ora sono due persone, o una persona che ne riceve due insieme.

**L'area invitata sta sulla SCHEDA, non nel collegamento**
(`b2bInvito.aree` + `b2bInvito.eventoId`, scritti da `invita-b2b` con
`body.area`): cosi chi riceve la mail non puo cambiarla ritoccando
l'indirizzo, e `b2b-slot-prenota` rifiuta un tavolo fuori invito anche a chi
ha in mano il collegamento firmato. Due inviti a due tavoli si sommano - sono
due convocazioni - e restano un solo orario da prenotare.

**Azioni pubbliche** (`/api/iscrizione-nuova`, stessa firma della scheda):

- `b2b-leggi` risponde `modo: "slot"` quando l'invito e quello nuovo: aree
  invitate e attive, referenti (nome e ruolo, non l'email), orari con stato
  `libero` / `occupato` / `chiuso` / `mio`, `esaurito`, l'appuntamento gia
  preso. **Gli orari presi non portano mai il nome di chi li ha presi**: chi
  viene a un incontro non deve poter leggere l'agenda degli altri; il proprio
  invece si riconosce, altrimenti sembrerebbe di uno sconosciuto;
- `b2b-slot-prenota` (`area`, `ora`, `nota`) prende lo slot, scrive
  l'appuntamento sulla scheda (`b2bAppuntamento`, piu `b2bScelte` allineato
  per la colonna "B2B prenotati" che c'era gia) e manda la conferma con il
  foglio per il desk. Se la posta non risponde, la prenotazione resta e la
  pagina lo dice: perdere il posto varrebbe molto piu di una mail;
- `b2b-slot-richiedi` (`area`, `nota`) e la richiesta **fuori orario**, quella
  del pulsante che compare a orari esauriti. Non impegna nessuno slot, e il
  servizio la accetta SOLO se davvero non c'e piu posto (se un orario libero
  c'e, si prenota). Avvisa per mail chi ha mandato l'invito (`b2bInvito.da`) e
  compare nell'area riservata; si chiude da se quando quella persona ottiene
  un orario.

**Azioni dell'area riservata** (`/api/presenze`, `sezione: "b2b"`): `agenda`
(sola lettura: la vede chiunque veda gli Eventi), `agenda-salva` (giornata e
aree, una alla volta, cosi due persone su due tavoli diversi non si
sovrascrivono), `agenda-assegna` (assegna un orario a una persona, anche
chiuso o su un tavolo spento: e la risposta alle richieste fuori orario, e
manda la stessa mail con il foglio), `agenda-libera` (libera un orario; non
avvisa nessuno, perche e un gesto che si fa DOPO aver parlato con l'impresa) e
`agenda-richiesta` (segna una richiesta gestita, la riapre o la toglie). Le
tre che scrivono sono per amministratore, equity e founding partner, come gli
inviti: chiudere uno slot o liberare un posto disfa una convocazione gia
partita.

Provato da `prove/agenda-b2b.prove.js` (`node prove/agenda-b2b.prove.js`,
niente da installare): due ospiti sullo stesso orario, il cambio di orario,
gli orari chiusi, il tavolo fuori invito, l'esaurito con la richiesta, la mail
che non parte, l'invito vecchio che continua a funzionare, e gli orari che si
chiudono da se quando il referente e sul palco (con il margine ai due lati).
`prove/tavoli-b2b.prove.js` mette invece uno accanto all'altro i TRE elenchi
dei tavoli - il servizio, le mail dell'area riservata e la pagina dell'ospite -
perche viaggiano per indice e una riga aggiunta in due file su tre sposterebbe
le prenotazioni da un argomento all'altro.

- **Invito massivo** (`/api/presenze`, `azione: "invita-b2b"`; amministratore,
  equity e founding partner): riceve `destinatari` (fino a 50 per chiamata,
  `{id, doc}`; l'area riservata manda i lotti in sequenza) e la mail gia
  composta (formato NGB) con i segnaposti `{{NOME}}` e `{{B2B}}`, sostituiti
  QUI per destinatario con nome e collegamento personale firmato verso
  `/incontri_b2b/`; il tratto fra `{{SE_TEMI}}` e `{{/SE_TEMI}}` resta solo per
  chi ha gia scelto i suoi incontri, con `{{TEMI}}` sostituito dall'elenco (cosi
  la mail li riporta e invita a confermarli o cambiarli). Dal menu della riga si
  puo invitare anche UNA SOLA persona. Chi manda sceglie prima, nell'area
  riservata, le AZIENDE da invitare (la mail parte a TUTTI i referenti iscritti
  delle imprese spuntate) e l'ORARIO DI OGNI TAVOLO, che entra nella mail gia
  composta: qui non cambia nulla, il servizio riceve comunque solo l'elenco dei
  destinatari e l'HTML. Una mail per destinatario; i doppioni
  di indirizzo partono una volta sola. L'area riservata manda sempre
  `forza: true`: chi ha gia ricevuto l'invito (`b2bInvito` sulla scheda) lo
  riceve di nuovo, perche saltarlo vorrebbe dire non convocarlo. Il salto resta
  possibile a chi chiama il servizio senza quel flag. `maxDuration` 60s in
  vercel.json.
- **Pagina di prenotazione** (`/api/iscrizione-nuova`, azioni `b2b-leggi` e
  `b2b-salva`, pubbliche con la stessa firma della scheda): le scelte gia fatte
  tornano come caselle spuntate, comprese le etichette storiche del form del
  sito (alias in `ALIAS_B2B`); le voci non riconducibili ai nove temi non si
  cancellano al salvataggio. L'iscritto sceglie i tavoli (viaggiano solo gli
  INDICI: le etichette le decide il servizio, costante `TEMI_B2B`) e racconta il
  progetto; almeno un tavolo e obbligatorio, la sola nota non e una
  prenotazione. All'apertura le caselle segnate sono la prenotazione se c'e gia,
  altrimenti le preferenze dell'iscrizione come punto di partenza (`daPreferenze`
  lo dice alla pagina, che avverte che finche non conferma prenotazione non ce
  n'e). La scelta va in `b2bScelte`, la nota nella colonna "Nota B2B",
  `incontro` diventa "si". L'area riservata le raccoglie anche nel riepilogo per
  argomento, con i prenotati per tavolo.
- **Chi e dello stesso EVENTO**: il campo `pagina` dice da dove arriva
  un'iscrizione e non e scritto uguale da tutti - il modulo del sito di Napoli
  scrive "Napoli 2 Ottobre 2026 - Manifestazione di interesse", l'area riservata
  (quando si aggiunge a mano) solo "Napoli 2 Ottobre 2026", dal foglio importato
  puo arrivare altro. Confrontare la stringa intera spezzava lo stesso evento in
  tanti eventi quante sono le sue provenienze: due colleghi della stessa azienda,
  uno iscritto dal sito e uno aggiunto a mano, non si vedevano. L'evento e quindi
  la parte PRIMA del trattino, ridotta all'osso; le schede si chiedono per
  intervallo su `pagina` (una lettura mirata) e, se da li non esce nessuno oltre
  a chi sta guardando, si rilegge tutto e si filtra a mano.
- **Le prenotazioni dei colleghi**: siccome l'invito parte a tutti i referenti
  di un'azienda, `b2b-leggi` restituisce anche `colleghi` - le altre persone
  della STESSA impresa per lo STESSO evento, con nome, ruolo, tavoli prenotati e
  (a parte) preferenze dell'iscrizione. Senza, due referenti si prenoterebbero
  allo stesso tavolo senza saperlo. Email e nota non escono: la nota e scritta a
  noi. Le schede dell'evento restano in memoria una trentina di secondi per non
  rileggere l'archivio a ogni apertura; chi salva butta via quella memoria, cosi
  il collega che apre la pagina un attimo dopo vede la scelta appena fatta.
- **Chi e della stessa azienda** (`chiaveAzienda` + `dominioMail` +
  `radiciAziende`): la ragione sociale la scrive ognuno a modo suo, quindi il
  confronto e tollerante. Il nome si riduce all'osso (minuscole, senza accenti,
  senza punteggiatura, senza forma giuridica: "Alfa S.r.l." e "ALFA SPA"
  diventano tutte e due `alfa`) e, nel dubbio, decide il DOMINIO della mail: chi
  scrive da `@alfa.it` e di Alfa anche con il campo azienda in bianco. I domini
  pubblici (gmail, libero, aruba, pec.it...) non contano; un prefisso `pec.` si
  toglie solo se quel che resta e ancora un dominio. Le due chiavi uniscono a
  catena. Unica eccezione: chi e stato spostato a mano (vedi sotto) non si
  unisce piu per dominio. La STESSA regola sta nell'area riservata (`app.js`,
  `raggruppaPerAzienda`), che con quella raggruppa le aziende da invitare:
  devono vedere le stesse imprese, altrimenti si invita un gruppo e se ne mostra
  un altro.

### Prenotazioni e preferenze non sono la stessa cosa

`interessi` sono le PREFERENZE spuntate dal form di iscrizione del sito: dicono
cosa interessa all'impresa, non che qualcuno verra a un tavolo. La PRENOTAZIONE
e la risposta all'invito e sta per conto suo in `b2bScelte` (etichette dei
tavoli), con `b2bRisposta` a fare da data; `b2b-salva` non tocca piu `interessi`.

- L'area riservata riceve le due cose in due colonne distinte:
  `B2B prenotati` (da `b2bScelte`) e `Interessi` ("Preferenze iscrizione" in
  tabella); negli eventi con inserimento manuale stanno nel catalogo delle
  colonne (sotto), le preferenze fra quelle di base e le prenotazioni a
  richiesta dal "+": e' il confronto fra le due che dice a chi vale la pena
  richiedere la prenotazione.
- Il riepilogo per argomento conta SOLO le prenotazioni: sommarci le preferenze
  gonfierebbe i tavoli di gente che non ha detto di venire.
- Il riquadro "La Sua scelta attuale" della mail riporta la prenotazione, non le
  preferenze. Chi non ha ancora prenotato non lo vede.
- Vale SOLO `b2bScelte`: prima di questo invito nessun modulo di prenotazione
  era mai partito, quindi non c'e' niente da recuperare altrove e `interessi`
  non e mai una prenotazione.

### Le colonne dell'elenco degli iscritti (area riservata)

Ogni colonna della tabella ha una chiave nel **catalogo** (`catalogoColonne`
in `area-riservata/app.js`): `b:` le colonne della tabella (data, nome,
azienda, ruolo, email, telefono; negli eventi manuali portale, partecipanti,
B2B prenotati, preferenze; modalita', stato, nota, aggiornato da; nel
riepilogo l'evento), `x:` quelle di `extra` (il modulo, gli altri portali, i
file importati), `file:` quelle del file delle aziende invitate, `d:` le due
**calcolate** dal file: `Regione (sede operativa)` - quella del file se c'e',
altrimenti ricavata dalla provincia della sede operativa (`regioneDaProvincia`,
nomi e sigle di tutte le province con le varianti d'uso) - e `Revisore e data
nomina` ("Dott. Mario Rossi · 30/06/2026"). I nomi delle colonne del file si
riconoscono senza badare a maiuscole e accenti.

**Le colonne di base**, senza una scelta: data, nome, azienda, ruolo, email,
telefono, preferenze iscrizione, ricavi, regione e comune della sede
operativa, revisore e data nomina, settore di attivita', modalita'
(`COLONNE_DI_BASE`); quelle che l'evento non ha si saltano. **Il "+"** in cima all'ultima colonna - appiccicata
a destra con le azioni della riga, sempre in vista - apre il pannello con
tutto il catalogo: una spunta aggiunge la colonna in coda o la toglie,
"Colonne di base" rimette quelle di partenza. **Le frecce** sulle
intestazioni (compaiono passandoci sopra) spostano la colonna di un posto,
la x la toglie. La scelta, con l'ordine, resta nel browser per evento
(`rvArea.evColonne.<evento>`: le chiavi in fila; una scelta della versione
di prima, senza le colonne di base, si legge ancora). Sotto la tabella larga
una barra di scorrimento appiccicata al fondo della finestra la fa scorrere
senza arrivare in fondo all'elenco. Il CSV esporta sempre tutte le colonne,
compresa la regione ricavata.

### Gli orari sono di tutti, e la pagina lo mostra mentre succede

Gli orari se li dividono tutte le imprese invitate. La pagina li calcola a ogni
lettura da `b2bPrenotazioni` (`slotDiFamiglia`), quindi quello che mostra e'
sempre lo stato vero: un orario preso da un'altra azienda si vede `occupato` e
non si puo' premere, e sui **tavoli gemelli** diventa occupato solo quando sono
pieni tutti e due (`posti` dice quanti ne restano). La transazione di
`prendiSlot` resta l'ultima parola: due imprese che premono lo stesso orario
nello stesso istante non passano tutte e due.

Restava una fotografia: chi apriva il modulo e lo lasciava li' mezz'ora
sceglieva su un'agenda vecchia, e lo scopriva solo premendo Salva. Ora la
pagina **rilegge da sola**: una riga sopra le griglie dice da quanto tempo sono
quelli che si vedono ("Orari aggiornati un minuto fa"), si rilegge ogni due
minuti, tornando sulla scheda dopo averla lasciata, e con il pulsante
"Aggiorna". Si ridisegna il meno possibile:

- se un **collega ha salvato** (la revisione e' cambiata) vale quello che ha
  scritto lui e la pagina si rifa' per intero: sovrascriverlo sarebbe
  cancellargli il lavoro senza dirglielo;
- se sono cambiati **i nostri incontri** (li ha spostati chi organizza) si rifa'
  tutto, ma tenendo quello che chi sta compilando ha gia' scritto e non ha
  ancora salvato;
- altrimenti si rifanno le sole **griglie**. Se l'orario che si era scelto nel
  frattempo l'ha preso un altro, la pagina lo dice e toglie la selezione.

### Due imprese sullo stesso orario, nello stesso istante

Non e' un caso raro: gli inviti partono insieme, e alle dieci del mattino dopo
sono in venti sulla stessa pagina. Il posto pero' e' uno.

La risposta vera si da' **dentro la transazione** di `prendiSlot`, perche' e'
l'unico punto in cui e' vera: fuori, fra la lettura e la scrittura, quell'ora
puo' essere gia' di un altro. Chi arriva secondo riceve `motivo: 'occupato'` e
un messaggio che dice le tre cose che servono - non e' stato preso, perche', e
che si puo' fare adesso: *"Quell'orario e' stato appena prenotato da un'altra
azienda: non e' piu' disponibile. Qui sotto trova gli orari aggiornati: ne
scelga un altro."*

Sulla pagina l'avviso sta **in testa alla ricevuta e in rosso**, con il titolo
che cambia ("Manca l'orario del primo incontro") e un pulsante per tornare a
scegliere: *"scelte salvate"* con sotto, piccolo, *"il Suo incontro pero' non
c'e'"* e' il modo migliore per far presentare qualcuno a un tavolo che non lo
aspetta. **Il resto delle scelte resta salvato** - seconda e terza preferenza,
nominativi, domande - e si torna al modulo solo per l'orario.

Se il salvataggio viene respinto per intero, la pagina non ricarica piu' tutto:
per `occupato` rifa' le sole **griglie** (chi stava scrivendo la sua domanda non
perde quello che ha scritto) e toglie la selezione sbagliata; per `collega` usa i
dati che la risposta gia' porta con se', perche' li' vale quello che ha salvato
lui.

`prove/azienda-b2b.prove.js` lancia le due prenotazioni **insieme**
(`Promise.all`) e verifica che ne passi una sola, che l'altra riceva il motivo e
il messaggio, che a quel tavolo resti un orario occupato solo, e che a chi ha
perso l'orario resti tutto il resto.

### La seconda e la terza sono PREFERENZE, e si annullano

Non sono un orario che aspetta conferma: diventano un incontro solo se a quel
tavolo avanzano posti dopo le prime preferenze di tutti, e **l'orario lo
scegliamo noi** fra quelli rimasti, anche lontano da quello del primo incontro.
Detto a meta', chi legge si aspetta "il suo orario, da confermare".

Quindi l'orario assegnato puo' cadere quando quella persona non c'e'. Prima la
pagina diceva *"per spostarlo ci scriva"*, e nel frattempo il posto restava
impegnato per qualcuno che non sarebbe venuto. Ora l'azienda lo **annulla da
se'** (azione pubblica `b2b-azienda-annulla`, dal collegamento firmato
dell'impresa):

- lo slot si libera e nello stesso istante e' prenotabile da un'altra impresa;
- si libera **solo se e' suo**: il controllo di proprieta' sta DENTRO la
  transazione di `liberaSlot` (`slotDa.aziendaId`), perche' fra una lettura e
  la scrittura quell'orario puo' essere passato a qualcun altro, e liberare il
  suo sarebbe il danno peggiore che quella funzione possa fare;
- la preferenza non sparisce: torna **in attesa**, perche' quel tavolo
  l'impresa lo vuole ancora e con un altro orario glielo si puo' proporre;
- parte la mail con il foglio aggiornato a **tutti i referenti**: un collega
  puo' avere in tasca il foglio di prima.

**Anche l'appuntamento al desk Revilaw.** Il desk resta fuori dai tavoli del
modulo - li' non si prenota e non si sposta, l'ora gliela diciamo noi - ma
l'appuntamento esiste e puo' cadere quando quella persona non c'e': si vede nel
riepilogo degli incontri (`interni` nella lettura), con la domanda da cui e'
nato, e da li' si annulla. Vedere una cosa e poterla disdire non e' come poterla
spostare: lo spostamento resta nostro, la rinuncia e' di chi non puo' venire.
Annullandolo, la **domanda torna aperta** (`riapriEsigenzeAssegnate`): altrimenti
sparirebbe dal riepilogo di chi organizza pur essendo rimasta senza risposta.

#### Un tavolo, un incontro per azienda

Lo stesso tavolo due volte alla stessa impresa non ha senso: si parla della
stessa cosa con le stesse persone, e intanto quel posto non c'e' per un'altra
azienda. Succedeva per una via sola e silenziosa: la prima preferenza su
"Adeguati assetti" **piu'** la seconda, assegnata da noi, sullo stesso tavolo -
due preferenze diverse, quindi la regola di `appuntamentoDaLiberare` (stessa
azienda, stessa preferenza) non le vedeva come la stessa cosa.

Si chiude da due parti:

- **prima di scrivere**: il salvataggio rifiuta tre preferenze con due tavoli
  uguali (`motivo: 'doppione'`) e dice quale sistemare. Il confronto e' per
  FAMIGLIA - i due gemelli per chi sceglie sono un tavolo solo - e la pagina lo
  controlla anche da se', per non far perdere il salvataggio;
- **dentro la transazione**: `prendiSlot` libera gli altri incontri di
  quell'impresa sullo stesso argomento, gemelli compresi. **Vale l'ultimo**:
  quello che si prende adesso resta. La risposta porta `doppiLiberati`, cosi'
  chi assegna dal riepilogo legge che quell'incontro e' stato tolto - e' un
  incontro che sparisce da un foglio gia' spedito.

#### Chi assegna viene fermato prima, non dopo

La rete dentro la transazione ("vale l'ultimo") serve a non lasciare due
incontri appesi, non a far sparire in silenzio un incontro che sta gia' su un
foglio spedito. Quindi `coda-assegna`, `esigenza-assegna` e `b2b-sposta`
**rifiutano** (`motivo: 'stesso-tavolo'`) una destinazione dove quell'impresa ha
gia' qualcosa, e dicono che cosa e a che ora (`occupatoDaLei`):

- un suo **incontro** su quel tavolo - la prima preferenza, una gia' assegnata,
  un'altra questione portata li';
- un'altra sua **preferenza in attesa** su quel tavolo: spostare la terza dove
  ha gia' chiesto la seconda vorrebbe dire assegnarle due volte lo stesso
  argomento appena la seconda trova posto.

Il confronto e' per **famiglia** (i gemelli sono un tavolo solo) e i tavoli
**interni** restano sempre possibili: il desk Revilaw e' nostro, non e' una
delle sue preferenze. `forzato: true` passa sopra la regola - e allora vale la
rete di `prendiSlot`, con `doppiLiberati` a dire che cosa e' stato tolto.

Nel riepilogo le tendine non propongono nemmeno quei tavoli
(`tavoliVietatiPer`): il servizio rifiuta comunque, ma un giro perso e' un giro
perso mentre si ha al telefono l'impresa. Spostando un incontro, il tavolo da
cui si parte non e' un divieto - e' proprio quello che si sta liberando.

#### Togliere un'azienda dagli incontri, dal riepilogo

Un'azienda che non viene piu' - o che e' stata cancellata dagli iscritti -
restava negli incontri con i suoi orari impegnati: la si poteva togliere solo
dalla finestra degli inviti, e solo se la sua scheda portava ancora
l'identificativo dell'azienda B2B. Nella vista **per azienda** del riepilogo il
comando c'e' ora sempre (amministratore), e l'identificativo e' quello che si
sta guardando: `b2b-azienda-elimina` libera tutti i suoi orari, toglie le sue
richieste, cancella il documento - e da quel momento il suo collegamento non
apre piu' niente, quindi non puo' piu' prenotare.

**E l'invito sparisce dalle schede dei referenti**, nella stessa azione: senza
quel pezzo l'azienda tornava. La scheda di ogni referente continuava a portare
`b2bAzienda` - la chiave con cui il suo **collegamento personale** apre il modulo
dell'impresa - e la colonna `Invito B2B`, che e' quella che la tiene nell'elenco
degli inviti: bastava riaprire un collegamento, o un altro giro di inviti, e il
documento si rifaceva con dentro gli stessi referenti. Tolta di qua, tornava di
la'. Si azzerano `b2bAzienda`, `b2bInvito`, `b2bProgramma`, `b2bAppuntamento`,
`b2bScelte` e la colonna della scelta; **l'iscrizione all'evento resta**, che e'
un'altra decisione e si prende dall'elenco degli iscritti.

Lo fa il SERVIZIO e non il browser con una seconda chiamata: se il browser si
chiude a meta', l'azienda tornerebbe. E il riepilogo non elenca gli inviti
**revocati**: chi lo guarda cerca chi viene, non chi non viene piu'.

**E glielo si dice** (`MNGB.invitoB2BAnnullato`). Dall'altra parte c'e' chi quel
collegamento ce l'ha in casella, e magari un foglio con un'ora sopra: senza una
riga da noi si presenta al desk a un'ora che per noi non esiste piu', oppure apre
il collegamento, legge "non valido" e pensa a un guasto nostro. La mail ha due
facce, decise da quello che aveva prenotato:

- **con incontri**: oggetto "Incontri B2B annullati", l'elenco di quelli tolti
  con ora e nominativo, e che il foglio ricevuto non vale piu';
- **senza**: oggetto "Invito agli incontri B2B annullato", e l'unica cosa che lo
  riguarda - il collegamento non apre piu' nulla. Nessun elenco di incontri che
  non ha mai avuto.

In tutti e due i casi si dice che **l'iscrizione al convegno non c'entra** - chi
legge "annullato" pensa di essere stato tolto dall'evento e rischia di non
presentarsi - e a chi scrivere se e' un errore. **Nessun pulsante**: non c'e'
piu' niente da aprire, e un pulsante che porta a una pagina che rifiuta sarebbe
una beffa. `avvisa: false` la salta; se la posta non risponde, l'azienda resta
tolta lo stesso e la risposta lo dice (`avvisoNonPartito`).

#### Tre provenienze, tre cose diverse da poter fare

Le tre righe del riepilogo non si governano allo stesso modo, e confonderle
costa un posto. Le regole (`regoleB2B`, che la pagina e la mail d'invito dicono
alla lettera) e ogni riga del riquadro lo scrivono per esteso:

- **prima preferenza** - per cambiare orario o tavolo si preme quello nuovo e si
  salva: la prenotazione **si sposta** e l'ora di prima torna libera nello stesso
  momento (`appuntamentoDaLiberare` libera lo slot con la stessa `scelta`).
  **Non serve annullarla prima**, e dirlo conta: chi crede di dover disdire per
  poi riprenotare libera il suo posto e rischia di restare senza niente.
  Annullare serve solo a chi rinuncia all'incontro;
- **seconda e terza, una volta assegnate** - l'orario gliel'abbiamo dato noi ed
  **e' confermato**: dalla pagina non si sposta e non se ne puo' chiedere un
  altro. L'unica cosa che l'impresa puo' farne e' **annullarlo**. Il modulo non
  mostra nemmeno le tendine per quella preferenza, perche' lasciarle attive
  vorrebbe dire far scegliere qualcosa che al salvataggio verrebbe ignorato - e
  chi ha scelto crederebbe di aver cambiato. Chi ci prova lo stesso (l'orario
  gliel'abbiamo assegnato mentre aveva la pagina aperta) se lo sente dire:
  `salvaPreferenze` risponde `bloccate`;
- **desk Revilaw** - lo fissiamo noi, e vale come sopra: si vede, si annulla, non
  si sposta.

### Tre preferenze e una domanda: quattro cose diverse

I passi del modulo stavano uno sotto l'altro con tre titoletti, e si leggevano
come un modulo solo lungo: la prima preferenza - l'unica che **prenota davvero**
- aveva lo stesso peso della terza, e l'altra questione, che un incontro B2B non
e', sembrava la quarta preferenza. Ora ogni passo e' un riquadro suo, numerato,
con scritto in testa che cosa fa: **1** prenota, **2 e 3** sono preferenze che
non prenotano niente, e la domanda in fondo ha un'altra faccia - tratteggiata,
senza numero, sfondo diverso - perche' non e' un incontro e non e' una quarta
preferenza.

### "I Vostri incontri": un riquadro solo, e da li' si annulla

Erano tre cose sparse - la prima preferenza in un riquadro verde, quelli
assegnati da noi in un altro, il desk da nessuna parte - e nessuna diceva a
colpo d'occhio che cosa se ne poteva fare. Ora e' un elenco solo, con la stessa
forma per tutti: **l'ora** a sinistra, il **tavolo** e da dove viene quell'orario
al centro, il **pulsante** per annullare a destra.

La provenienza e' un contrassegno colorato, perche' e' quella che decide che cosa
se ne puo' fare: *prima preferenza* (verde - l'ora l'avete scelta voi, e si
sposta scegliendone un'altra), *seconda/terza preferenza* (ambra - gliel'abbiamo
data noi), *su nostra indicazione* (blu - il desk, che nel modulo non si
prenota). Sotto, una riga spiega che cosa succede annullando: l'orario torna
libero e un'altra impresa puo' prenderlo subito, la preferenza resta in lista.

Il pulsante e' un **pulsante vero** e non un trattino sottolineato in mezzo a una
frase: annullare libera un posto che un'altra impresa puo' prendere in un
minuto, e un comando del genere deve vedersi.

### Entro quando si prenota

La data sta con gli altri dati dell'evento (`EVENTI_DEF` in
`area-riservata/app.js`, campo `scadenzaB2B`; per Napoli **30 settembre**), passa
in `eventoDati.scadenzaB2B` sull'agenda e da li' raggiunge le regole
(`regoleB2B(giornata, scadenza)`), il modulo, la mail d'invito e tutte le
conferme. Scritta a mano in sei posti, prima o poi due ne direbbero due diverse.

**Vuota vuol dire "non la diciamo"**, non "non c'e'": le frasi che la nominano
si tolgono da sole invece di inventare una data. `prove/tavoli-b2b.prove.js`
confronta le due copie delle regole - servizio e mail - con la scadenza e senza.

### La ricevuta a video, dopo il salvataggio

Chiusa la scelta, la pagina dell'azienda (`incontri_b2b/index.html`,
`fattoAzienda`) mostra la ricevuta. Erano cinque paragrafi centrati uno sotto
l'altro: quello che e' **prenotato davvero** e quello che **aspetta ancora un
orario** si leggevano con lo stesso peso, e al desk quella differenza e' l'unica
che conti. Ora sono due blocchi con la loro etichetta e il loro colore - verde
cio' che c'e', blu cio' che aspetta - e dentro una riga per incontro: il tavolo
a sinistra, a destra l'ora oppure la posizione della preferenza, e sotto, in
piccolo, chi ci va e da dove viene quell'orario.

Per ogni incontro prenotato si dice **da dove viene**: "prima preferenza,
orario scelto da Voi" oppure "seconda preferenza, orario assegnato da noi".
Senza, chi legge non ricorda di aver scelto quell'orario - perche' non l'ha
scelto - e telefona.

Le preferenze senza orario dicono **che cosa ne sara'**: *"Se al tavolo
resteranno posti liberi, l'orario glielo assegniamo noi e Le arriva una mail con
il foglio aggiornato. Finche' quella mail non arriva non sono prenotazioni: al
desk non risulta nessun incontro a quei tavoli."* "In attesa di un orario" da
solo lasciava in sospeso la domanda vera - qualcuno ci pensera'? - e la risposta
esiste. La **stessa frase** sta nella mail di conferma (`fraseCoda` in
`lib/mail-ngb.js`): sono due copie della stessa regola, e
`prove/azienda-b2b.prove.js` le tiene legate controllando che la dicano tutte e
due.

### Il riepilogo di chi organizza: due viste, e ogni riga dice da dove viene

Il riepilogo (`apriRiepilogoB2B` in `area-riservata/app.js`, che legge
`azione: 'riepilogo'`) e' il foglio su cui si lavora il giorno prima del
convegno, e ogni riga chiede una decisione: questo incontro lo posso spostare?
questa preferenza la assegno?

**Da dove viene la riga**, ora, c'e' scritto. Un incontro nasce in quattro modi
(`SCELTE_B2B`), e la differenza non e' un dettaglio: la **1a scelta** l'orario
se l'e' preso l'azienda - spostarlo vuol dire disdirle un impegno che ha gia' in
agenda - la **2a** e la **3a** gliel'abbiamo dato noi da una sua preferenza, e
quella **da esigenza** (valore 4) non era fra le tre: e' una domanda che ci ha
scritto e che abbiamo portato a un tavolo. Prima il riepilogo scriveva "2a
scelta" o "3a scelta" e basta: la prima non aveva contrassegno e si riconosceva
per esclusione, e l'esigenza finiva nel ramo dell'else di un ternario e si
leggeva **"2a scelta"** - una riga che dichiarava una cosa falsa. Il nome sta in
un posto solo e lo usano la schermata e il foglio stampato, che ha ora una
colonna "Scelta" sua invece della parentesi accanto al nome. In cima c'e' la
legenda.

**Due viste.** "Per tavolo" e' com'e' fatta la giornata, e serve a chi prepara i
desk. "Per azienda" risponde alla domanda piu' frequente - *questa impresa che
cosa ha?* - per la quale prima toccava scorrere nove tavoli cercando lo stesso
nome, con le sue preferenze in coda sparse in altri tre. Si sceglie l'azienda da
un elenco (accanto al nome c'e' gia' quanto ha in mano) e si vedono in una
schermata gli incontri fissati, le preferenze che aspettano, le domande che ci
ha scritto, i referenti con indirizzo e telefono - che e' quello che serve
quando si e' al telefono - e il collegamento al modulo che vede lei.

Le righe delle due viste le disegnano **le stesse funzioni** (`rigaSlot`,
`rigaCoda`, `rigaEsigenza`, con un `conTavolo`/`conAzienda` che dice che cosa e'
gia' scritto in testa): da "per azienda" si sposta e si assegna come da "per
tavolo", e non c'e' una seconda copia da tenere allineata. La lista delle
aziende arriva gia' dal servizio (`aziende` nella risposta del riepilogo, con
`incontri`, `coda`, `esigenze` e il `link`), quindi la vista non costa una
lettura in piu'.

Le prove stanno in `prove/riepilogo-b2b.prove.js`: ritagliano le funzioni dal
sorgente vero di `app.js` e le fanno girare con un DOM finto, quindi collaudano
la schermata che si apre davvero.

**Si stampa anche un tavolo solo.** Il foglio intero e' di chi organizza la
giornata; chi TIENE un tavolo ha bisogno del suo, e dargli dodici pagine per
leggerne una vuol dire che al desk arriva con le pagine di tutti gli altri in
mano. Ogni blocco del riepilogo ha quindi il suo pulsante "Stampa", accanto ai
conti del tavolo - e' li' che si guarda quando si decide che cosa stampare - e
`stampaRiepilogoB2B(ev, soloArea)` compone il foglio di quel tavolo. Quello in
fondo alla finestra stampa ancora tutto: la stampa del singolo si aggiunge, non
sostituisce.

Il foglio di un tavolo non e' il foglio intero ritagliato. Porta quello che
riguarda quel tavolo e lascia fuori il resto, perche' deve stare aperto davanti
a chi riceve:

- il titolo e' il NOME DEL TAVOLO, anche nel nome del file che si salva: e' il
  foglio che finisce in mano al referente, e deve riconoscerlo da lontano in
  mezzo agli altri sul banco dell'accoglienza;
- i conti in testa sono i suoi (incontri, coda, orari liberi), non quelli della
  giornata: "12 aziende invitate" su un foglio che ne mostra tre e' un numero
  che non torna con niente di quello che si ha davanti;
- le **richieste a orari esauriti** del suo ARGOMENTO (confronto per famiglia,
  perche' l'impresa ha chiesto l'argomento, non il tavolo su cui lo mettiamo
  noi): chi ha bussato al merito creditizio deve comparire davanti a chi il
  merito creditizio lo tiene;
- i **doppioni d'orario che lo toccano**: a chi siede li' importa che l'azienda
  delle 10:30 sia attesa anche altrove - e' l'incontro suo che rischia di
  saltare - non che due altre imprese si pestino i piedi a tavoli che non sono
  i suoi;
- **non** le altre esigenze segnalate, che non appartengono a nessun tavolo.

**Il foglio stampato porta tutto quello che le imprese hanno SCRITTO.** Il
riepilogo si stampa e ci si lavora sopra il giorno prima, quindi sul foglio
vanno anche le parole che sul foglio del desk non ci stanno:

- le **altre esigenze segnalate** (le domande che a un tavolo del convegno non
  appartengono), che c'erano gia';
- le **richieste a orari esauriti** (`b2bPrenotazioni.richieste`): chi ha
  trovato tutto prenotato e ha chiesto un incontro lo stesso, scrivendolo.
  Vivono nella giornata, dove si gestiscono, e il riepilogo non le portava: una
  richiesta che resta solo a video e' qualcuno che ha bussato e di cui, con il
  foglio in mano, non si ricorda nessuno. Ora l'azione `riepilogo` le
  restituisce (con `conti.richiesteAperte`), **le aperte prima** e a parita' le
  piu' recenti, che e' l'ordine in cui si guardano. Le **gestite si stampano
  lo stesso, marcate**: servono a non richiamare due volte la stessa persona.

Le prove stanno in `prove/riepilogo-b2b.prove.js` (il foglio si compone davvero
e si legge quello che ne esce) e in `prove/azienda-b2b.prove.js` (la risposta
del servizio, con l'ordine e il conto).

**Quando lo staff sposta un incontro, resta scritto che cosa l'impresa aveva
chiesto.** Spostare una prenotazione su un altro ARGOMENTO non e' spostare un
orario: cambia di che cosa quell'azienda verra' a parlare. Chi legge il
riepilogo il giorno prima non aveva modo di saperlo, e al desk si presentava
un'impresa convinta di parlare d'altro. Ora `b2b-sposta` scrive sulla
prenotazione il tavolo di partenza (`chiesta`), che da li' in avanti viaggia
con lei: a video e' il bollino ambra "aveva chiesto X" accanto al nome
dell'azienda, sul foglio stampato una colonna sua, "Aveva chiesto", fra la
scelta e chi partecipa - li' e' il dato con cui si decide se telefonare.

Tre regole, e tutte e tre hanno un motivo:

- **per argomento, non per tavolo.** Spostare sul gemello dello stesso tema non
  sostituisce niente: per l'impresa quei due tavoli sono lo stesso tavolo
  (`capofilaDi`), e segnalarlo riempirebbe il riepilogo di avvisi che non
  dicono nulla;
- **resta la PRIMA.** Tre spostamenti di fila non cancellano quello che
  l'impresa aveva indicato all'inizio, che e' il dato che serve;
- **si azzera da se'** se l'incontro torna sull'argomento chiesto, e non si
  scrive affatto quando l'azienda ricompone le sue scelte dal modulo: li' la
  preferenza e' di nuovo la sua. Per questo `prendiSlot` legge `dati.chiesta`
  con `!== undefined` e non con `||`: lo zero deve poter cancellare il valore
  vecchio che viaggia dentro `persona`.

Le prove stanno in `prove/azienda-b2b.prove.js` (lo spostamento vero, e il
riepilogo che lo riporta) e in `prove/riepilogo-b2b.prove.js` (il bollino nelle
due viste e la colonna sul foglio).

**Il tavolo che e' cambiato sotto a chi aveva gia' prenotato.** L'identificativo
di un tavolo non si tocca mai - e' la chiave con cui viaggia fra invito,
prenotazione e agenda - ma il suo ARGOMENTO si', quando la giornata si
riorganizza. Il 26 settembre `desk-revilaw-b` e' passato da secondo desk
Revilaw a secondo tavolo del merito creditizio: le prenotazioni prese prima
sono rimaste attaccate a quell'identificativo e oggi risultano a un tavolo di
merito creditizio. Quelle imprese avevano chiesto dell'altro, e la marcatura
dello spostamento non le copre - non sono state spostate, e' stato il tavolo a
cambiare sotto di loro.

Il riepilogo le segnala con lo stesso bollino ("aveva prenotato il Desk
Revilaw") e nella stessa colonna del foglio: per chi legge il giorno prima e' la
stessa informazione - quell'azienda si aspetta un altro argomento - e due
colonne direbbero che sono due cose. Si riconoscono dalla data della
prenotazione (`TAVOLI_CONVERTITI` in `area-riservata/app.js`, una riga per
tavolo convertito): `quando` si riscrive a ogni tocco, quindi una riga gia'
rivista dopo la conversione non si segnala, ed e' giusto - qualcuno l'ha gia'
guardata. Senza data non si marca nulla, e il bollino dello spostamento ha la
precedenza, perche' e' la ragione piu' recente.

**Due incontri alla stessa ora, in cima al riepilogo.** Il servizio impedisce
che un'azienda finisca due volte allo **stesso tavolo** (`occupatoDaLei` in
`lib/agenda-b2b.js`), ma non che finisca a **due tavoli diversi alla stessa
ora**: la prima preferenza se la prende lei, la seconda e la terza gliele
assegniamo noi, e chi assegna guarda il tavolo, non l'agenda dell'impresa. Il
giorno del convegno quell'incontro salta, e a saltarlo e' quello che nessuno ha
guardato. I doppioni si contano ora nella schermata (`conflittiOrarioB2B` in
`app.js`) e stanno **in cima**, prima della legenda, sia a video sia sul foglio
stampato: non sono un dato da consultare, sono una cosa da sistemare prima del
convegno. Sul foglio portano anche i **contatti**, perche' li' non si sposta
niente e l'unica cosa da fare e' telefonare.

I casi sono due e sono diversi: la **stessa persona** attesa in due posti e'
impossibile, e si legge rossa e per prima; la stessa azienda con **due persone
diverse** si puo' fare, ed e' anzi il modo di sfruttare la giornata, ma solo se
quell'impresa viene davvero in due - lo sa chi l'ha invitata, quindi si segnala
senza allarmare. Un incontro **senza nominativo** conta come il caso grave:
non si puo' escludere che sia la stessa persona, e meglio un avviso in piu' che
qualcuno atteso in due stanze. Il confronto fra i nomi ignora spazi doppi,
maiuscole e accenti (`chiaveNominativo`), altrimenti "Andrea  Missori" e
"andrea missori" sarebbero due persone.

Il conto si fa nella schermata e non nel servizio per due motivi: i dati ci sono
gia' tutti (il riepilogo porta ogni tavolo con i suoi orari occupati), e cosi'
si vede appena si ricarica la pagina, senza aspettare che il servizio riparta.


### Conferma della prenotazione, con il foglio per il desk

Appena l'ospite salva la scelta, `b2b-salva` gli manda una mail di conferma
(`MNGB.confermaB2B`) con in allegato il PDF della prenotazione
(`lib/pdf-prenotazione.js`): nome, azienda, convegno, orario, luogo e i tavoli
scelti, da presentare al desk "Incontri B2B". La scelta si puo cambiare quante
volte si vuole: ogni salvataggio rimanda la mail con un foglio aggiornato, e in
fondo al foglio c'e la data di emissione, perche vale sempre l'ultimo.

- **Da dove vengono orari, luogo e nome dell'evento**: dall'invito. L'area
  riservata li manda insieme ai destinatari (`orari` e `eventoDati` nel corpo di
  `invita-b2b`) e `presenze.js` li scrive su `b2bInvito` di ogni scheda. Il
  servizio non ha una tabella degli eventi - sta nell'area riservata - e tenerne
  una seconda qui vorrebbe dire vederle divergere.

### Come sono scritte: si da' del Voi, e la lettera e' una sola

Le mail del B2B all'impresa - l'invito (`invitoB2BAzienda`, nell'area
riservata), la conferma delle prenotazioni (`confermaB2BAzienda`) e l'avviso di
annullamento (`invitoB2BAnnullato`) - **danno del Voi**, dalla prima riga
all'ultima. Non e' un vezzo: l'invito e' dell'AZIENDA, e lo stesso collegamento
lo aprono piu' referenti, quindi il destinatario e' un'impresa e non una
persona. Le mail al singolo iscritto (`confermaB2B`, `invitoB2BArea`) danno del
Lei, e va bene cosi': cambia il destinatario, non lo stile.

Quello che non si puo' fare e' **mescolarli nella stessa lettera**. "Alla Vostra
impresa... Le dedichiamo" e' la cosa che piu' fa sembrare scritta male una
lettera per il resto corretta, e capita sempre ai pezzi aggiunti dopo:
l'etichetta di un pulsante ("Rivedi le prenotazioni" dentro una lettera che da'
del Voi), una nota in coda, la riga del piede.
`prove/mail-invito-forma.prove.js` e `prove/azienda-b2b.prove.js` passano le
lettere al setaccio cercando le forme del tu.

**La riga in fondo** (`MOTIVO_B2B`, in due copie gemelle: `lib/mail-ngb.js` e
`area-riservata/newsletter-format.js`) dice perche' quella email e' arrivata.
Sotto l'invito c'era scritto *"Ricevi questa email come conferma della tua
iscrizione all'evento"*: non era vero - un invito non conferma niente - ed era
detto del tu. Ora e' impersonale apposta, cosi' vale anche sotto le lettere che
danno del Lei. Le due copie devono restare identiche alla lettera, e una prova
le mette una accanto all'altra.

**Ogni mail ha due versioni**, l'HTML e il solo testo, e dicono le stesse cose
nello stesso ordine: chi ha la posta che non mostra l'HTML legge la stessa
lettera. Il modo in cui si allontanano e' sempre lo stesso - la frase e'
scritta due volte, si ritocca quella dell'HTML e l'altra resta indietro: e'
successo davvero (l'HTML diceva "e' stata concepita" e il testo "e' stata
pensata"). Le frasi che le due versioni si dividono si scrivono percio' **una
volta sola**, in una costante (`apertura` nell'invito, `fraseOrari`,
`fraseCollegamento`, `fraseIscrizione`, `fraseErrore` nell'annullamento,
`fraseModifica` e `fraseAnnulla` nella conferma), e le prove controllano che la
stessa frase si trovi in tutte e due.

### Un orario per ogni tavolo (il modo PRECEDENTE, ancora vivo)

Come funzionavano gli inviti prima dell'agenda a slot. Non si mandano piu cosi
- l'area riservata invita un tavolo per volta, con gli orari da scegliere - ma
chi ha ricevuto QUELLA mail continua a vedere QUELLA pagina: cambiare le regole
sotto i piedi di chi ha gia una convocazione in casella vorrebbe dire dargli una
pagina che non parla piu di quello che gli abbiamo scritto.

Gli incontri non si tengono tutti insieme: ogni argomento e un tavolo con il suo
orario, ed e l'unico modo perche chi prenota sappia se due si sovrappongono.

- `b2bInvito.orari` e una mappa `etichetta corta del tavolo -> orario` ("dalle
  14:30 alle 15:15"). `presenze.js` accetta solo le etichette che conosce
  (`lib/temi-b2b.js`), cosi nessuno puo infilare voci inventate nel foglio del
  desk.
- **L'orario si scrive in due caselle dell'ora**, inizio e fine (area riservata),
  e da li si compone la frase. Un orario scritto a mano ("14.30-15,15",
  "pomeriggio") sarebbe quattro modi di dire la stessa cosa e nessuno
  confrontabile: senza due ore confrontabili non si puo dire se due tavoli si
  sovrappongono ne mettere gli incontri in fila sul foglio del desk. La finestra
  riempie i nove tavoli in sequenza (ora del primo, durata, pausa) o con lo
  stesso orario per tutti, segnala le sovrapposizioni e non lascia partire un
  invito con un tavolo a meta o che finisce prima di cominciare.
- `lib/orari-b2b.js` rilegge le ore dalla frase e mette i tavoli in ordine di
  orario: lo usano la mail di conferma e il PDF. Riconosce SOLO la forma che le
  caselle compongono (`dalle HH:MM alle HH:MM`). Pescare due ore da una frase
  qualunque sembrerebbe generoso e invece inventa: da "sala 2.30, dalle 14:00
  alle 15:00" verrebbero fuori le 02:30 come inizio - il numero della sala - e
  il foglio del desk annuncerebbe un orario che nessuno ha mai comunicato,
  mettendo per giunta quell'incontro per primo. Un orario scritto a mano prima
  delle caselle si stampa com'e stato scritto, accanto al nome dell'incontro, e
  va in coda. L'area riservata usa la stessa identica regola e avverte quando un
  orario ricordato non si rilegge nelle caselle, invece di lasciarlo sparire.
- **Un tavolo senza orario non e in programma** a quell'evento: non compare
  nell'elenco della mail di invito, `b2b-leggi` lo rimanda con orario vuoto e la
  pagina non lo propone, e `b2b-salva` rifiuta una prenotazione che lo contenga
  (la firma sul collegamento non e un lasciapassare per scrivere quel che si
  vuole). Chi aveva gia prenotato un tavolo che nel frattempo e uscito dal
  programma lo legge scritto sulla pagina, invece di vederselo sparire.
- **Svuotare un orario lo toglie davvero.** `set(..., {merge:true})` fonde le
  mappe annidate CHIAVE PER CHIAVE: una chiave assente non viene cancellata.
  Percio `presenze.js` scrive una voce per ogni tavolo, con
  `FieldValue.delete()` dove l'orario e stato tolto; senza, al secondo invito il
  tavolo svuotato sarebbe sparito dalla mail ma sarebbe rimasto prenotabile
  dalla pagina, con tanto di orario stampato sul foglio del desk.
- **Gli orari tornano con l'elenco** (`orariB2B` su ogni riga, da
  `b2bInvito.orari`): l'area riservata li usa per riproporli anche da un altro
  computer, invece di tenerli solo nel browser di chi ha spedito.
- Se all'invito non erano stati dati orari per tavolo ma il vecchio `orario`
  unico - inviti partiti con la versione precedente - vale quello per tutti i
  tavoli: e quello che quella mail diceva davvero.
- I tavoli stanno in `lib/temi-b2b.js`, condiviso fra `presenze.js`,
  `iscrizione-nuova.js` e `agenda-b2b.js`: finche erano due copie bastava una
  virgola di differenza perche un orario arrivasse su un tavolo e la
  prenotazione su un altro. Ogni area ha un `id` STABILE (`merito-creditizio`,
  `rating-legalita`...), con cui viaggia fra invito, prenotazione e agenda, e un
  `nome`, che e l'etichetta che si legge: cosi riscrivere un'etichetta non
  stacca le prenotazioni gia prese dal loro tavolo. L'ordine non si cambia e le
  voci non si tolgono - la prenotazione a caselle viaggia per INDICE - e le
  aggiunte vanno in fondo. Le stesse etichette, nello stesso ordine, vivono
  anche in `area-riservata/newsletter-format.js` (con le descrizioni lunghe e
  gli id) e in `incontri_b2b/index.html`: sono altri pezzi del sistema, senza
  moduli in comune con il servizio.

### Spostare un referente da un'azienda a un'altra

`/api/presenze`, `azione: "sposta-azienda"` (amministratore, equity e founding
partner: la stessa mano che compone i tavoli). Serve perche chi organizza sa
cose che l'iscritto non ha scritto - che "Mario di Alfa" lavora per la
controllata, che due ragioni sociali sono la stessa impresa, che un indirizzo
personale appartiene a un'azienda che non ha nominato.

- Riceve `docs` (i nomi dei documenti: una persona puo avere piu iscrizioni allo
  stesso evento, e spostarne una sola la lascerebbe mezza di qua e mezza di la)
  e `azienda`. Tocca SOLO il campo azienda, mai email o data: l'identificativo
  del documento nasce da quelle due, e cambiarle farebbe traslocare la scheda
  perdendo prenotazione, invito e allegati, e invaliderebbe il collegamento
  firmato gia spedito.
- Lascia traccia in tre modi: `azienda` cambia ed e il dato che tutti leggono;
  `aziendaSpostata` dice l'ultimo spostamento; `aziendaStorico` li tiene tutti,
  perche la domanda vera - da dove viene questa persona - un campo singolo non
  la regge dal secondo spostamento in poi.
- `iscrizioni.js` espone la traccia come colonna aggiuntiva "Spostamento
  azienda" (la lettura e una whitelist campo per campo: senza quella riga il
  dato resterebbe sul database e non si vedrebbe mai). La frase la compone
  `lib/traccia-azienda.js`, condiviso, cosi la riga non cambia testo da sola
  fra la risposta immediata e la lettura successiva.
- La traccia serve anche da BANDIERA: chi e stato spostato a mano non si unisce
  piu per dominio della mail, ne qui (`radiciAziende`) ne nell'area riservata
  (`raggruppaPerAzienda`). Senza, mario@alfa.it spostato in Beta tornerebbe fra
  i colleghi di Alfa al primo ridisegno, e lo spostamento sembrerebbe non aver
  funzionato.
- **Il PDF e un programma della giornata**: gli incontri in ordine di orario,
  impaginati come un orario - a sinistra l'ora, a destra l'argomento - perche la
  domanda di chi ha il foglio in mano non e "a che ora e il merito creditizio"
  ma "dove devo essere adesso".
- **Il PDF e scritto a mano** (nessuna libreria): una pagina A4, i due font
  standard Helvetica in codifica WinAnsi, testo e rettangoli. Una libreria di
  impaginazione porterebbe megabyte in una funzione che deve partire in fretta.
  Cio che Latin-1 non ha (virgolette curve, trattini lunghi) viene ricondotto al
  carattere semplice piu vicino prima di scrivere.
- **Se la posta non risponde** la prenotazione resta comunque registrata e la
  risposta porta `mailInviata: false`: la pagina lo dice a chi ha appena
  prenotato, invece di far credere che il foglio sia in arrivo.
- **I limiti**: le azioni che si aprono solo dal collegamento firmato
  (`completa-*`, `b2b-*`) NON passano dal limite per indirizzo IP - i referenti
  di un'azienda escono tutti dallo stesso IP dell'ufficio e se lo mangerebbero
  in due persone - ma il salvataggio ha un tetto per SCHEDA (12 ogni 10 minuti),
  che lascia passare i ripensamenti veri e ferma l'accanimento sul pulsante, che
  sarebbe una mail dietro l'altra.

### Dopo il convegno: programmare un nuovo incontro

Ai tavoli mezz'ora a testa non basta per tutti. Qualcuno non trova posto,
qualcuno ha due impegni alla stessa ora, qualcuno si ferma a parlare e salta il
turno dopo, qualcuno ha seguito online e un tavolo non ce l'aveva proprio.
Finito il convegno si scrive a quelle persone, e da quella mail chiedono un
incontro NUOVO: scelgono gli argomenti, **senza orario** (una data non c'e'
ancora), e dicono quando preferirebbero.

**La mail la manda chi organizza**, dal pulsante "Programma nuovi incontri"
nella scheda Iscrizioni dell'evento. Compare **solo a convegno passato**:
proporre di rifare un incontro mentre la giornata si prepara vorrebbe dire
offrire di rifare una cosa che non si e' ancora tenuta.

**Due platee, spuntate separate**, perche' sono due decisioni diverse:

- **chi era agli incontri B2B**: invitata ai tavoli di questo evento
  (`aziendaB2B`) oppure con una prenotazione scritta sulla scheda (colonna
  "B2B prenotati"). Chi aveva solo l'invito, senza nessuna prenotazione, si
  riconosce riga per riga dal contrassegno "solo invito": e' una decisione che
  si prende guardando, non un elenco che decide da se';
- **chi ha seguito online**: chi risulta nella sezione online. Se poi si sia
  collegato davvero lo sa la regia della diretta, che e' un altro archivio: qui
  si scrive a chi risulta iscritto, e chi non si e' collegato riceve comunque
  una proposta, che non e' un danno.

La mail cambia **oggetto, anteprima e i primi due paragrafi** fra le due
platee: a chi era online non si puo' dire "non e' riuscito a fare l'incontro al
desk", perche' un desk non ce l'aveva, e nemmeno scriverglielo nell'anteprima,
che e' la riga che si legge prima di aprire. Per questo partono come due invii,
uno per platea (`invitoNuovoIncontro` in `area-riservata/newsletter-format.js`,
con `online`). La lettera non da' per scontato che l'incontro sia saltato: la
stessa mail va a chi l'ha fatto benissimo e a chi non e' nemmeno venuto, quindi
si dice quello che vale per tutti ("non tutte le imprese invitate hanno potuto
svolgerli: qualora sia stato anche il Vostro caso") e si lascia che sia chi
legge a riconoscersi.

**E' una lettera dello studio**, nel registro delle altre mail B2B: Voi, periodi
distesi ma impersonali, formule di rito ("sara' nostra cura ricontattarVi"),
saluti in chiusura, nessun aneddoto e nessuna confidenza. I paragrafi si
scrivono **una volta sola** e valgono per la versione con la grafica e per
quella in solo testo: finche' erano ricopiati nelle due, le due erano gia'
divergenti e nessuno se ne accorgeva, perche' nessuno le legge tutte e due.

**IL SEGNAPOSTO NEL PULSANTE, e il guasto che ne e' venuto.** Il collegamento
nella mail e' un segnaposto finche' non parte: lo sostituisce il servizio, con
il link firmato di quella persona. Ma `urlSicuro` - la funzione che impedisce a
un "javascript:" incollato per sbaglio di diventare un collegamento attivo -
davanti a una stringa che non sembra un indirizzo ci mette davanti `https://`.
L'href diventava `https://{{NUOVO_INCONTRO}}` e, dopo la sostituzione,
`https://https://nextgenerationbusiness.it/nuovo_incontro/...`: il browser legge
"https" come nome dell'host e non arriva da nessuna parte. **Tutte le mail del
richiamo gia' spedite hanno il pulsante rotto**; il collegamento nella versione
a solo testo invece e' sempre stato giusto, perche' li' il segnaposto non passa
dal pulsante. Adesso `urlSicuro` lascia passare i segnaposto tali e quali (forma
ancorata, solo maiuscole, cifre e trattino basso: un "javascript:" resta
scartato), cosi' la trappola non c'e' piu' per nessuna mail - prima le altre la
schivavano scrivendosi l'href a mano, una per una.

Le prove di questo guardano **l'indirizzo vero**, non la presenza del
segnaposto: si compone la mail, si sostituisce il segnaposto come fa il
servizio, e si pretende che `new URL(href).hostname` sia il nostro dominio. Un
confronto per sottostringa e' cieco ai prefissi, ed e' il motivo per cui
centosessantacinque prove verdi non avevano visto niente.

**Chi ha gia' ricevuto il richiamo resta fuori di suo**: la traccia e' sulla
scheda (`nuovoIncontroInvito`, esposta dalla lettura delle iscrizioni), e
scrivere due volte la stessa cosa alla stessa persona e' il modo piu' rapido di
farsi mettere fra la posta da buttare. Si puo' forzare dicendolo. Due schede con
la stessa casella sono **una mail sola**: due righe nostre non sono due persone
da disturbare due volte.

Il confronto e' **per evento**: chi e' stato richiamato dopo Verona deve poter
essere richiamato dopo Napoli, e un controllo che guardasse solo se la traccia
esiste lo terrebbe fuori per sempre. Una traccia senza evento - quelle scritte
prima che il campo ci fosse - vale come "gia' richiamato": una mail in meno e'
meglio di una mail doppia. **Chi si e' disiscritto non si richiama**, e si conta
a parte: un destinatario che sparisce senza una riga nel riassunto sembra un
guasto.

**L'elenco e' in ordine alfabetico e si puo' cercare.** Dal servizio le righe
arrivano dalla piu' recente, che e' l'ordine giusto per l'elenco degli iscritti
("chi si e' iscritto adesso") e nessun ordine per una finestra in cui si cerca
un nome preciso fra duecento. Si ordina sulla stessa stringa che si legge in
grassetto - l'azienda quando c'e', il nome quando manca - con un confronto
italiano in cui accenti e maiuscole non contano e i numeri si leggono da numeri
(`inOrdineAlfabetico` in `area-riservata/app.js`). La casella di ricerca sta
dentro la sua platea, perche' le due liste si spuntano separate, e **nasconde le
righe in posto**: ridisegnare ricaricherebbe l'anteprima a ogni tasto premuto.
Cerca per azienda, nome e indirizzo su una chiave costruita dai DATI e non dal
testo disegnato, altrimenti cercando "venuto" risponderebbero tutti quelli
segnati "non e' venuto". Nella chiave **l'apostrofo curvo e quello dritto sono
lo stesso apostrofo**: nei nostri dati convivono - il telefono e il correttore
automatico scrivono quello curvo, la tastiera quello dritto - e in italiano
l'apostrofo sta nei cognomi e nelle ragioni sociali piu' comuni, quindi senza
quella riduzione chi cerca "dell'orto" trova il vuoto e ne conclude che
l'iscrizione non c'e'. **Le spunte fuori ricerca restano** - la verita' di chi
riceve e' l'elenco delle spunte, non quello che e' a video - e questo si dice:
"la ricerca ne mostra 3, 12 spuntati restano fuori". La spunta di testa, mentre
si cerca, agisce **solo sulle righe mostrate**: "togli tutti" davanti a tre
risultati deve togliere quei tre, non la selezione costruita prima.

**CHI HA RISPOSTO, e chi no.** Le due meta' del fatto vivono in due archivi
diversi: "a questa persona ho scritto" sta sulla sua scheda
(`nuovoIncontroInvito`), "questa persona ha scritto a noi" sta fra le richieste
della giornata. Si uniscono per `doc`, lo stesso identificativo da entrambe le
parti - non per l'indirizzo, che due schede della stessa persona possono
condividere. Non costa nessuna lettura in piu': le richieste sono gia' in
memoria entrando nell'evento, e se non ci sono la finestra le chiede una volta
prima di aprirsi.

Si vede in due posti:

- nel riquadro **Iscrizioni**, senza aprire niente: "Nuovi incontri: 40
  richiamati di 112, 12 hanno risposto". E' la domanda che si fa chi torna
  sull'evento, e il pulsante che la risolve e' li' accanto;
- nella **finestra del richiamo**, riga per riga: "ha risposto il ..." (e
  ", gestita" quando lo staff l'ha chiusa), oppure "nessuna risposta", piu' il
  conto per platea e un interruttore **"Solo chi non ha ancora risposto"**, che
  e' la riga su cui si agisce.

Tre regole perche' quei contrassegni non dicano il falso:

- **"nessuna risposta" solo a chi la mail e' partita davvero**: a chi non
  abbiamo ancora scritto un silenzio non si puo' rimproverare;
- **finche' le richieste non sono state lette non si scrive niente**, e il
  conto dice "risposte non lette": una riga muta si leggerebbe come un no, e
  zero e' un numero mentre quello che abbiamo e' nessun dato;
- **i due conti non sono una frazione**. "2 su 1 richiamati hanno risposto" e'
  quello che usciva scrivendoli cosi': il timbro del richiamo e' uno per
  scheda e un convegno successivo lo riscrive, mentre la risposta resta, quindi
  il numeratore puo' superare il denominatore. Si dicono separati.

**Ogni confronto dice DI QUALE richiesta si parla.** Da quando le due possono
convivere, "la richiesta di Mario" non individua piu' niente: "Togli" e "Segna
gestita" le marcavano tutte e due (chiudendo la vecchia si chiudeva anche una
risposta che nessuno aveva letto), l'esito dell'avviso allo studio si scriveva
su entrambe (mettendo un "avviso non partito" accanto a una richiesta che non
doveva far partire nessuna mail), e il modulo degli orari esauriti cancellava la
risposta al richiamo - bastava che un COLLEGA della stessa azienda chiedesse un
posto. Adesso il tipo viaggia con il pulsante fino alla transazione, l'avviso si
scrive sulla sola voce nata dal richiamo, e `chiediFuoriSlot` salta quelle del
richiamo come gia' faceva `prendiSlot`.

E **"Togli" non cancella piu' la richiesta, la marca** (`stato: 'tolta'`).
Sparire dall'elenco e sparire dall'archivio sono due cose diverse: la prima la
decide chi lavora la giornata, la seconda cancellerebbe il fatto che quella
persona ci ha scritto, e la farebbe ricomparire fra i silenziosi - con una
seconda mail. Gli elenchi saltano le tolte: e' il loro mestiere, non quello
dell'archivio.

**Le richieste si chiedono sempre prima di aprire la finestra.** La copia in
memoria non scade da sola: entrando nell'evento si legge una volta, e da li' in
avanti resta quella. Ma le risposte arrivano mentre la pagina e' aperta - e' il
punto di questa funzione - e aprendo la finestra su una copia di due ore prima
si leggerebbe "nessuna risposta" accanto a chi ha risposto, e l'interruttore la
rispunterebbe: un secondo richiamo a chi aveva gia' scritto. Chiedere non costa
quasi niente, perche' la lettura ha il suo controllo di freschezza e sotto i
venti secondi risponde con quella che ha.

Nello stesso giro, **il doppione si guarda fra richieste dello stesso tipo**.
Una persona puo' avere mandato una richiesta a orari esauriti il giorno prima
del convegno e, un mese dopo, chiedere un incontro nuovo: confrontando il solo
`doc`, la seconda cancellava la prima in silenzio e si dichiarava pure
"correzione", cioe' mandava allo studio una mail che diceva di correggere una
richiesta che nessuno aveva corretto.

**Chi resta fuori dalle due platee e' scritto in testa alla finestra.** Questo
elenco non e' quello degli iscritti: basta che un nome non abbia un tavolo
perche' qui non ci sia, e cercarlo senza trovarlo si legge come un dato perduto
- e' successo. Quindi si dice quanti iscritti restano fuori e perche', e quando
non c'e' proprio nessuno da richiamare il messaggio lo spiega invece di dire
soltanto "nessuno". Le ragioni sono **due e si contano separate**: un tavolo non
ce l'avevano, oppure un indirizzo non ce l'hanno - un'iscrizione si puo' salvare
con il solo nome e cognome, e quella e' proprio la riga che si cerca e non si
trova. Sommarle in un numero solo farebbe cercare la seconda fra le prime.

**L'incontro l'hanno fatto o no? Non lo sappiamo**, al tavolo non si timbra.
Quello che sappiamo e' chi quel giorno era in sala (`presenze`): chi risulta
assente il suo incontro non l'ha fatto di sicuro ed e' la riga da richiamare per
prima, chi risulta presente forse l'ha fatto. Si scrive accanto al nome e si puo'
filtrare ("Solo chi non risulta in sala"), ma il filtro parte spento, perche' la
presenza non sempre viene segnata e un elenco che si assottiglia da solo e'
peggio di un elenco lungo.

**Si manda a lotti di venticinque, e il lotto che non riesce non si perde.**
Lo stato dell'invio vive fuori dalla funzione che spedisce: premendo di nuovo si
riprende da quello fermo, non dal primo - ricominciare da capo con "scrivi anche
a chi e' gia' stato richiamato" acceso vorrebbe dire rimandare le prime
venticinque mail a chi le aveva ricevute un minuto prima. Gli indirizzi gia'
serviti viaggiano con il lotto successivo (`giaServiti`), perche' la difesa dei
doppioni vive dentro una chiamata sola e due schede con la stessa casella
finiscono in due lotti diversi. E il servizio **smette di spedire prima di
essere troncato** dal tempo massimo: dice quanti e **quali** destinatari non ha
servito (`rimasti`, `daRifare`), e la finestra li rimette nello stesso lotto.
Il taglio non scatta mai sul primo, perche' una chiamata che non spedisce niente
e risponde "riprova" sarebbe un giro a vuoto.

**L'azione e' sua** (`invita-nuovo-incontro` in `api/presenze.js`) e non
`invita-b2b`. Quella scrive `b2bInvito`, che vuol dire "invitata agli incontri
di quel convegno": qui il convegno e' passato, e scriverlo sarebbe falso due
volte, perche' direbbe che e' stata invitata a una giornata finita e farebbe
credere alla finestra degli inviti che quell'azienda e' gia' a posto. Una mail
per PERSONA e non per azienda: chi ha seguito online spesso un'impresa fra
quelle invitate non ce l'ha, e il collegamento e' della scheda.

**La pagina** e' `/nuovo_incontro/`, raggiunta con `?d=<scheda>&t=<firma>`
(`firmaNuovoIncontro`, contesto `nuovo-incontro|<idDoc>|<quando>`). Firma **per
la scheda** e non per l'azienda, per la stessa ragione: chi ha seguito online
spesso un'azienda non ce l'ha. **Dentro la firma c'e' il momento del richiamo**,
lo stesso che il servizio scrive sulla scheda nell'istante in cui spedisce:
senza, un collegamento sarebbe buono per sempre, e uno inoltrato per sbaglio o
rimasto nei messaggi inviati di una casella condivisa lascerebbe a chiunque
l'anagrafica di quella persona e la facolta' di riscriverle la richiesta. Cosi'
invece un richiamo nuovo invalida da se' quelli vecchi: vale l'ultimo mandato. Contesto suo, come tutte le altre pagine: il
token che apre questa non deve aprire `/completa_iscrizione/`, che riscrive i
nominativi dei partecipanti, e viceversa. Le azioni (`nuovo-incontro-leggi` e
`nuovo-incontro-salva`) stanno dentro `/api/iscrizione-nuova`: gli endpoint
Vercel sono contati, e le pagine firmate hanno il freno per scheda invece di
quello per indirizzo IP.

Nel modulo:

- **gli argomenti li manda il servizio**, non la pagina: sono i tavoli veri,
  meno quelli interni (il desk della segreteria non si chiede, ci si finisce
  quando siamo noi a portarci una domanda) e con i gemelli contati una volta
  sola, perche' per chi sceglie sono un argomento solo. Una quarta copia
  dell'elenco nella pagina direbbe, il giorno che un tavolo cambia nome, quello
  di ieri;
- **fino a quattro**, e l'ordine in cui si spuntano e' la preferenza: non si
  chiede di numerarli, un passaggio in piu' che nessuno fa volentieri;
- **riaprendo il collegamento la richiesta si rivede e si corregge**: la seconda
  sostituisce la prima, invece di lasciarne due di cui nessuno sa quale vale.

**La richiesta vive dove vivono le altre**, in `b2bPrenotazioni/{evento}.richieste`
(`chiediNuovoIncontro` in `lib/agenda-b2b.js`). Una richiesta fuori slot e questa
sono la stessa cosa per chi organizza - una persona che vuole un incontro e non
ce l'ha - e tenerle in due posti vorrebbe dire due elenchi da guardare, due
conti da sommare e due volte il rischio di richiamare qualcuno due volte. Si
distinguono per `tipo: 'nuovo-incontro'`, e il riquadro della giornata le mostra
diverse. Tre differenze nei campi, e ciascuna ha la sua ragione:

- **`aree`** (fino a quattro) invece di una sola: qui non c'e' un orario da
  prendere, quindi non c'e' ragione di far scegliere un tavolo solo. `area`
  resta scritto e vale il primo, perche' e' il campo che leggono il riquadro
  della giornata, il foglio stampato e il filtro per tavolo: cambiarlo di forma
  li avrebbe fatti smettere di funzionare in silenzio;
- **`quandoPref`**: un orario non glielo possiamo far scegliere, ma "di mattina"
  o "non il lunedi" fa risparmiare tre telefonate;
- **il doppione si guarda solo per PERSONA**, non per azienda. Nelle richieste
  fuori slot due colleghi che bussano sono un bussare solo, perche' li' si
  chiede un posto per l'impresa a un tavolo che sta per riempirsi. Qui no: due
  persone della stessa azienda possono volere due incontri su due argomenti
  diversi, e cancellare il primo quando arriva il secondo vorrebbe dire perdere
  una richiesta che qualcuno ha scritto.

Un argomento che il servizio non conosce **non entra in archivio**: da li' in
avanti nessuna schermata saprebbe piu' che nome dargli. Senza nessun argomento
valido la richiesta non si registra, perche' chi organizza leggerebbe un nome
senza sapere di che cosa parlargli.

**Quando l'elenco e' pieno non si butta via la piu' vecchia in silenzio.**
Finche' le richieste erano quelle di chi trovava i tavoli esauriti erano poche
decine; adesso la mail del richiamo va a tutta la platea, e un taglio muto
farebbe sparire una richiesta che qualcuno ha scritto - con la sua nota e il suo
"gestita" - mentre alla persona si risponde "grazie, ricevuta". Si fa spazio
togliendo le **gia' gestite**, dalla piu' vecchia, che la loro risposta l'hanno
gia' avuta; se non ce ne sono abbastanza la richiesta non si registra e si dice,
con l'indirizzo a cui scrivere.

**L'avviso a chi organizza** (`avvisaNuovoIncontro`) porta **tutta
l'anagrafica** nel messaggio: nome, azienda, ruolo, indirizzo, telefono,
argomenti per esteso, quando preferirebbe e quello che ha scritto. Chi legge
deve poter richiamare senza aprire niente altro, e `replyTo` e' l'indirizzo di
chi ha chiesto, cosi' rispondere basta a parlargli. Gli indirizzi stanno in
Firestore (`avvisiNuovoIncontro/{evento}`, campo `a`, massimo 10) e non nel
codice, per la stessa ragione per cui ci stanno quelli delle richieste di
contatto: li cambia chi organizza, non chi pubblica il servizio. I tre di
partenza sono scritti nel codice perche' il primo giro deve funzionare senza
che nessuno configuri niente. **Prima l'archivio, poi la posta**: se la mail non
parte la richiesta resta comunque registrata, e la pagina dice di si'. L'oggetto
dice se e' una **richiesta nuova** o una **correzione**, e la prima riga se quella
persona aveva **seguito online**: tre persone davanti alla stessa casella,
altrimenti, leggono due mail che sembrano due imprese e due di loro telefonano
alla stessa.

**Il tetto delle mail allo studio.** Il salvataggio si puo' rifare, ed e' giusto:
qualcuno aggiunge un argomento due minuti dopo. Ma ogni salvataggio suona in tre
caselle, e il freno dei salvataggi ne lascia passare dodici in dieci minuti:
trentasei mail, dove la quarta nessuno la legge piu'. Il tetto e' **sugli
avvisi** (tre ogni dieci minuti) e il conto viaggia **sulla richiesta in
archivio**, non in memoria: su serverless l'istanza cambia fra una chiamata e
l'altra, e un freno in memoria non frena niente. Oltre il tetto la richiesta si
registra lo stesso - quella non si perde mai - e resta scritto che una
correzione e' arrivata senza avvisare nessuno.

**L'esito dell'avviso resta accanto alla richiesta** (`avviso`), e il riquadro
della giornata lo dice in due casi, perche' in tutti e due chi guarda e' l'ultimo
che puo' accorgersene: la mail **non e' partita** (quella persona ha scritto e
nelle tre caselle non e' arrivato niente, quindi quella riga e' l'unica traccia
che esista) oppure sono arrivate **correzioni oltre il tetto** (gli argomenti in
elenco sono gli ultimi, quelli nella mail sono di prima, e telefonare con la mail
in mano vorrebbe dire parlare della cosa sbagliata).

**Quattro punti in cui questa richiesta e' DIVERSA dalle altre, e il codice lo
dice.** La risposta dell'azione `riepilogo` e' una whitelist campo per campo, e
finche' non portava `tipo`, `aree` e `quandoPref` il foglio stampato riceveva le
richieste nuove senza sapere che cosa fossero e con un argomento solo: stampava
la cosa sbagliata senza dirlo a nessuno. `prendiSlot` chiude le richieste di
tutta l'azienda quando una sua persona ottiene un incontro, ed e' giusto per
quelle a orari esauriti - li' si chiede un posto per l'impresa - ma non per
queste, che sono di quella persona su argomenti suoi: assegnare un incontro a un
collega le cancellerebbe senza che nessuno le abbia lette. `b2b-azienda-elimina`
non le tocca, perche' togliere un'azienda dagli incontri e' un gesto dell'epoca
della giornata, mentre quella e' una persona che ha chiesto di essere richiamata
dieci giorni dopo. E `letturaOspite` non le racconta al modulo degli incontri:
dire "la Sua richiesta e' gia' arrivata" a chi ne ha mandata una da un'altra
pagina e per un'altra cosa gli farebbe credere di aver gia' chiesto un posto che
invece e' ancora libero.

**La copia nascosta a chi preme parte su OGNI mail**, come nell'invito agli
incontri e nell'avviso di spostamento fra le sezioni: chi manda deve avere agli
atti che cosa e' partito e a chi, e la prova di settanta mail non sono tre mail.

Prima partiva solo sulla prima mail "del lotto", e la ragione scritta accanto
era sbagliata in tre modi, tutti misurati:

- diceva che l'invito agli incontri faceva lo stesso. Non e' vero: quello la
  copia la manda a ognuna, con gli stessi collegamenti firmati personali che
  qui venivano addotti come ragione per non mandarla;
- diceva "una volta sola", ma il contatore nasce dentro la chiamata e la
  finestra manda a lotti di venticinque: su settanta destinatari ne partivano
  **tre**, e se il server di posta era lento il taglio del tempo spezzava i
  lotti e ne partivano cinque. Un numero che chi guarda la casella non ha modo
  di prevedere;
- e bruciava lo slot: se il primo servito del lotto era l'operatore stesso -
  che da se' si toglie dalla copia - quel lotto partiva con **zero** copie, e
  niente lo diceva.

**Un indirizzo che il server di posta rifiuta non sparisce piu' in silenzio.**
Un destinatario scartato non fa sollevare niente a nodemailer: la mail "parte",
e il riassunto dice che e' andato tutto bene. Qui conta doppio, perche' fra i
rifiutati puo' esserci proprio l'indirizzo in copia, cioe' la prova: chi manda
si ritroverebbe senza, dopo che il servizio gli ha dichiarato l'invio riuscito.
Adesso i rifiutati finiscono fra i `falliti`, con il motivo del server, e se il
rifiutato e' il DESTINATARIO quella mail non si conta fra le inviate e la scheda
non prende il timbro - altrimenti al giro dopo risulterebbe "gia' richiamato"
senza averla mai ricevuta.

**Una cosa da sapere, guardando la propria casella.** La copia arriva senza
intestazione `Bcc` - esce dal relay come destinatario di busta - quindi in
casella si presenta con il nome del destinatario nell'oggetto e nel `To`: sono
mail che sembrano indirizzate a qualcun altro, e cercandole fra le proprie non
si trovano. Si riconoscono dall'oggetto degli incontri B2B, non dal fatto che
siano indirizzate a noi.

**Una iscrizione ai soli incontri B2B non resta invisibile.** La sezione "Solo
incontri B2B" e' `fuoriElenco`: non occupa un posto in sala e l'elenco degli
iscritti non la porta, il che e' giusto. Ma la finestra "Aggiungi iscrizione" e'
l'unico punto che la offre nella tendina, e la nota sotto diceva "Un posto in
sala" come per le altre sezioni interne: chi la sceglieva salvava una riga che
poi cercava e non trovava, in nessuna schermata. Adesso la nota dice dove quella
riga andra' a finire, e la scheda **"Incontri B2B: chi partecipa"** la mostra
anche quando un invito non e' ancora partito e una prenotazione non c'e'.

Le prove stanno in `prove/elenco-persone.prove.js` (l'ordine alfabetico e la
chiave di ricerca, ritagliati dal sorgente vero dell'area riservata; il
montaggio si fa **due volte**, con e senza `Intl`, perche' montandolo una volta
sola senza le prove passavano tutte dal ramo di scorta e si poteva rompere il
collatore vero senza che nessuna diventasse rossa), in
`prove/nuovo-incontro.prove.js` (il flusso intero, dalle
firme all'avviso, piu' il tetto delle mail allo studio e il taglio del tempo, e i
quattro punti qui sopra provati dalla risposta VERA del servizio e non da un
riepilogo costruito a mano), in `prove/riepilogo-b2b.prove.js` (il capitolo del
foglio stampato, con gli argomenti e il "quando") e in
`prove/tavoli-b2b.prove.js`, che controlla che la mail del richiamo **nomini
tutti** i tavoli che si possono chiedere: li elenca a parole, in una frase, ed e'
una copia dell'elenco dei tavoli che senza quella prova resterebbe indietro al
primo tavolo nuovo.


## Programma della giornata (`lib/programma-evento.js`)

La scaletta dell'evento: dall'apertura della registrazione alla chiusura dei
lavori. Una VOCE per ogni momento - registrazione, saluti iniziali, saluti
istituzionali, interventi, tavole rotonde, coffee break, pausa pranzo,
chiusura - con la sua ora di inizio e di fine. Un documento per evento,
`programmaEventi/{evento}`, e le richieste arrivano da `/api/presenze` con
`sezione: 'programma'` (stessa deviazione dell'agenda B2B).

- **Il tipo decide cosa la voce si porta dietro** (costante `TIPI`): una tavola
  rotonda ha il MODERATORE e i partecipanti, i saluti istituzionali hanno chi
  parla ma nessun moderatore, la pausa pranzo non ha ne l'uno ne gli altri. Se
  arrivano lo stesso, si buttano: una voce che non puo' averli non li tiene.
- **Chi sale sul palco arriva dall'elenco iscritti**: moderatore e partecipanti
  si scelgono fra le persone iscritte a quell'evento nelle sezioni "Sponsor e
  relatori" e "Aderenti Revilaw". Non si scrivono a mano, perche' un nome
  scritto a mano e' un nome che nessuno ha confermato e che il giorno del
  convegno puo' non esserci. Di ciascuno restano scritti nome, ruolo, azienda e
  la scheda di provenienza (`doc`), cosi' la scaletta si stampa senza rileggere
  l'elenco. Chi deve comparire senza essere iscritto (un ospite istituzionale
  annunciato all'ultimo) si annota nella `nota` della voce, che resta libera.
- **Le voci si mettono in fila da sole**, in ordine di orario; quella senza ora
  va in fondo e non sparisce - e' una voce che qualcuno deve ancora collocare.
  Un'ora di fine prima dell'inizio si perde (la voce resta): si butta l'ora
  sbagliata, non il lavoro di chi stava scrivendo.
- **Accanto a ogni nome c'e' il TITOLO** con cui la persona va annunciata
  ("Avv.", "Dott.ssa", "Presidente"): e' l'unica cosa che si scrive a mano, e
  parte dal ruolo dell'iscrizione. Non e' un dato dell'iscritto - li' c'e' il
  ruolo in azienda - ma il modo in cui quel giorno lo si chiama dal palco.
- **La stampa e' uno SCHEMA.** Tre colonne - orario, fase, titolo e chi
  interviene - e dentro la terza l'ordine con cui si legge una voce: prima
  COS'E' (il titolo, in grassetto), poi DI CHE COSA SI PARLA (la descrizione,
  subito sotto il titolo), e in fondo CHI ci sale. La descrizione in coda,
  dopo l'elenco dei nomi, sembrava una nota di servizio invece del contenuto
  della sessione. Ogni cosa e' scritta una volta sola: quando il titolo coincide
  col nome della fase non si ripete accanto (prima la riga lo diceva due
  volte, e chi legge si chiede quale delle due e' quella giusta). Chi e' sul
  palco va IN ELENCO, uno per riga: prima il NOME, poi un trattino, poi la
  QUALIFICA ("Pier Luigi Sterzi - Amministratore Unico Revilaw"). In fila su
  una riga sola, con la qualifica davanti al nome, otto relatori diventavano
  un paragrafo in cui i nomi non si trovavano piu' - ed e' il nome quello che
  si cerca. La qualifica e' quella scritta a mano; se manca vale il ruolo
  dell'iscrizione, e ne compare UNA sola, perche' due di fila ("Equity Partner
  Revilaw, PARTNER") si leggono come un errore. Azienda e contatti no: vengono
  dal modulo, servono a riconoscere la persona e su un programma sono rumore.
  Sull'agenda B2B restano, perche' quello e' il foglio del desk.
- **Gli appunti di lavorazione non vanno sul foglio.** Chi riporta un
  programma proposto si porta dietro, nelle note, due diciture che servono a
  COMPORRE e non a leggere: "Dal programma: ..." e "Da completare: ...". Nella
  finestra si vedono - sono promemoria per chi scrive - ma la stampa le taglia
  (`notaDaStampare`). Si taglia dall'inizio della FRASE che le contiene,
  perche' l'appunto non comincia sempre con la dicitura ("Al tavolo, dal
  programma, due di Banca Intesa Sanpaolo: ..." e' tutto appunto). La
  dicitura vale solo se subito dopo ha i due punti o la virgola: una nota che
  parla "del programma di sala" non perde mezza riga.
- **Sul foglio del programma gli incontri B2B stanno in una COLONNA A
  DESTRA.** Non sono una fase del palco - si tengono in parallelo, mentre in
  sala si va avanti - quindi non stanno in fila con le altre voci: stanno
  accanto. La colonna si riempie solo sulle due fasce dedicate (mattina e
  pomeriggio, divise dalla pausa pranzo), una cella per fascia con `rowspan`
  alto quanto le voci che le corrono a fianco: orario, quanti tavoli vanno
  insieme, che e' solo su invito, quali sono e quanti gia' prenotati. Dove i
  tavoli non ricevono la colonna resta vuota. Se in una fascia in sala non e'
  previsto niente, quella fascia prende una riga sua invece di sparire dal
  foglio: e' proprio il caso in cui contava dirlo. Ore e nomi si leggono
  dall'agenda.
- **Chi e' sul palco si chiama RELATORI** nelle tavole rotonde (prima "al
  tavolo"), e il MODERATORE si vede anche quando manca: sul foglio la riga
  "Modera" c'e' sempre, e se e' vuota dice "da indicare" in rosso invece di
  sparire. Una tavola rotonda senza moderatore non e' una tavola rotonda -
  qualcuno deve darle il tempo e le domande - e un buco che il foglio tace si
  scopre il giorno del convegno, sul palco.
- **L'orario si sceglie con la DURATA.** Accanto alle due ore c'e' quanto dura
  la voce, ed e' quella che si tocca: un orario si pensa "comincia alle 14:30 e
  dura un'ora", non "dalle 14:30 alle 15:30". Scegliendo la durata la fine si
  scrive da se'; **spostando l'inizio la fine SEGUE**, tenendo la stessa
  durata, perche' un intervento che si sposta di un quarto d'ora non cambia
  lunghezza - e rifare il conto a mente e' il modo piu' facile per lasciarsi
  dietro una fine vecchia, cioe' una voce che si sovrappone alla dopo senza
  che si veda. Chi vuole un'ora di fine qualsiasi la scrive lo stesso nella
  sua casella: la durata si adegua.
- **Il tipo di una voce si cambia** (tendina al posto dell'etichetta). Prima
  era solo un'etichetta: una voce nata "intervento" che diventava una tavola
  rotonda si poteva solo buttare e rifare, perdendo titolo, ore, nota e chi
  era gia' stato messo sul palco - ed e' la modifica piu' normale che ci sia
  mentre un programma prende forma. Se il tipo nuovo non ammette moderatore o
  relatori, si avvisa PRIMA: quei nomi erano stati scelti uno per uno.
- **Aggiungere una fase si vede.** I pulsanti dicono cosa succede prima di
  premerli (dove nasce la voce e che le voci si mettono in fila da sole), e
  dopo la pressione la voce nuova si accende, si porta a schermo e prende il
  fuoco sul titolo, mentre la riga in fondo dice a che ora e' finita e in
  quale meta' della giornata. Prima si premeva un pulsante e non si vedeva
  muoversi niente: la voce compariva piu' in basso, nella colonna della sua
  ora. L'accensione si spegne appena si scrive dentro.
- **Gli avvisi non si calcolano qui.** Cosa non torna in una giornata - ore
  mancanti, cose in contemporanea, tavole senza moderatore, e le
  incompatibilita' con gli incontri B2B - vive in
  `area-riservata/programma-giornata.js` (vedi sotto): si deve vedere MENTRE si
  scrive, non dopo un salvataggio, e una copia anche qui vorrebbe dire due
  regole che si allontanano.
- **Non si salva sopra una prenotazione** (`conflittiConPrenotazioni`).
  Se la scaletta manda sul palco qualcuno che in quell'ora ha gia un incontro
  B2B **prenotato** al tavolo che tiene, `programma-salva` risponde **409** e
  non scrive: sono due impegni presi con due persone diverse, e uno dei due
  salterebbe il giorno del convegno. La risposta porta con se i conflitti, cosi
  l'area riservata li dipinge di rosso al posto giusto. Un orario soltanto
  ancora *prenotabile* non blocca niente: resta un avviso, si chiude dai
  tavoli, e intanto la giornata si scrive.
  Questa meta della regola vive in due posti - qui, che decide sull'ultima
  versione dei dati, e in `programma-giornata.js`, che dipinge di rosso mentre
  si scrive - e `prove/programma-giornata.prove.js` mette le due
  implementazioni davanti agli stessi casi e pretende la stessa risposta: se
  una cambia senza l'altra, la prova diventa rossa.
- **Si salva tutta insieme** (`programma-salva`): la scaletta si compone
  guardandola intera - spostare un intervento vuol dire spostare quello dopo - e
  la risposta riporta la scaletta RIFATTA, non un "ok", perche' la
  normalizzazione puo' averla rimessa in fila o aver tolto un'ora impossibile.
  La lettura (`programma`) porta con se' anche i `TIPI`, cosi' l'area riservata
  non ne tiene una copia che il giorno dopo non combacia.
- **Permessi**: legge chiunque veda gli Eventi (il giorno del convegno la
  scaletta serve a tutti quelli che stanno al desk), scrive chi manda gli inviti
  - amministratore, equity e founding partner.

Provato da `prove/programma-evento.prove.js` (`node prove/programma-evento.prove.js`).

### La giornata come si legge: `area-riservata/programma-giornata.js`

Funzioni pure, caricate dal browser nell'area riservata e provate da
`prove/programma-giornata.prove.js`. Stanno fuori dal servizio perche' servono
a ogni tasto mentre si scrive la scaletta, e fuori dall'applicazione perche'
cosi' si possono provare da sole.

- **Mattina e pomeriggio** (`confine`, `dividi`): il confine non e' mezzogiorno
  per convenzione, e' la FINE DELLA PAUSA PRANZO - quella scritta in scaletta,
  altrimenti quella degli incontri B2B, altrimenti le 13:00. La fine e non
  l'inizio perche' la pausa CHIUDE la mattina, com'e' su un programma stampato.
  Le voci senza orario non stanno ne' di qua ne' di la': restano da collocare.
- **Cosa non torna** (`avvisi`): ore mancanti, una voce che finisce prima di
  cominciare, due cose in contemporanea, una tavola rotonda senza moderatore.
  Si dicono e basta: una giornata si compone a pezzi.
- **Le INCOMPATIBILITA' con gli incontri B2B** (`conflittiB2B`): chi e' sul
  palco non puo' essere contemporaneamente al suo tavolo. E' l'errore che
  nessuno vedeva, perche' viveva in due schermate diverse - la scaletta e
  l'agenda dei tavoli - e ognuna, da sola, era coerente. Due gravita':
  **grave** quando in quell'ora c'e' gia' un'impresa che ha prenotato (sono due
  impegni presi con due persone diverse, e uno salta), **da sistemare** quando
  l'orario e' soltanto ancora prenotabile (basta chiuderlo dall'agenda, prima
  che qualcuno lo prenoti). Un tavolo spento e un orario gia' chiuso non sono
  conflitti: una segnalazione inventata farebbe perdere fiducia a tutte le
  altre. La stessa persona si riconosce dall'INDIRIZZO EMAIL, non dal nome.
- `oreInConflitto` da' gli orari da dipingere di rosso nella panoramica, cosi'
  la griglia e l'elenco degli errori non possono raccontare due cose diverse.

### Una finestra sola: "La giornata" (area riservata)

La scaletta e i tavoli B2B erano due schermate, e l'incompatibilita' fra chi e'
sul palco e chi tiene un tavolo non la vedeva nessuno: ognuna delle due, da
sola, era coerente. Ora sono una finestra sola, con dentro due parti distinte:

- in alto il **programma**, in due colonne: **mattina e pomeriggio**, divise
  sulla fine della pausa pranzo;
- sotto, le **prenotazioni B2B di tutta la giornata** in una tabella sola:
  **una riga per orario, una colonna per tavolo**, perche gli incontri non si
  fanno uno dopo l'altro - alle 14:30 si tengono tutti insieme, uno per tavolo
  - e in fila per tavolo la cosa piu importante, che alle 14:30 servono tre
  stanze e tre persone, non si vedeva. Una riga di mezzo separa la mattina dal
  pomeriggio, e accanto all'ora c'e scritto quanti incontri partono **in
  parallelo** in quel momento. Sopra la tabella si dice per intero quando si
  tengono, quanti ne partono insieme, che ci si va SOLO SU INVITO, quante
  prenotazioni ci sono finora e QUALI sono i tavoli, coi nomi completi (nelle
  colonne stanno stretti). Ore e nomi si leggono dall'agenda: un tavolo che si
  attiva o si spegne cambia anche quella riga. Nella cella c'e la prenotazione: chi arriva e da
  che azienda. Verde libero, blu prenotato, grigio chiuso, **rosso** quando chi
  tiene quel tavolo in quell'ora e' sul palco - e li' il quadratino non dice
  piu "libero" ma **"non disponibile / sul palco"**: rosso e "libero" insieme
  si leggevano come due cose che si contraddicono. Prenotabile lo e' ancora, ed
  e' proprio per questo che va chiuso. Un orario libero si preme e si chiude,
  uno chiuso si riapre; su uno **prenotato non si preme niente** - ha il
  lucchetto, ed e' bloccato finche' la prenotazione c'e' - e si sblocca
  liberandola dalla crocetta, che chiede conferma. Stanno DOPO il programma e
  non dentro le colonne: prima erano spezzate in due, e per leggere gli
  appuntamenti bisognava guardare in due posti;
- sotto, **l'impostazione dei tavoli**, che e' la stessa di sempre: "La
  giornata degli incontri" (inizio, fine, durata, pausa, e il suo "Salva la
  giornata") e poi un tavolo per riga che si apre e mostra chi lo tiene, la
  griglia dei suoi orari e la nota, con "Salva questo tavolo". Sta sotto le
  colonne e non dentro, perche' non e' una cosa che succede a un'ora: e'
  com'e' fatto un tavolo, e vale per l'intera giornata;
- in fondo le **richieste a orari esauriti**.

**Ogni parte ha il suo salvataggio, ed e' voluto**: il programma si salva col
pulsante in fondo alla finestra, la giornata degli incontri con "Salva la
giornata", ogni tavolo con il suo "Salva questo tavolo". Quello che si tocca
resta nella copia locale finche' non si preme: un tavolo si prepara
guardandolo intero - il referente, gli orari da chiudere, la sala - e mandarlo
al servizio a ogni tocco vorrebbe dire pubblicare mezza configurazione a chi in
quel momento sta prenotando. La riga in fondo dice ogni volta cosa e' stato
scritto. Se un salvataggio non riesce, l'agenda si **rilegge** dal servizio
invece di restare a schermo com'era: su un'agenda che sta prendendo
prenotazioni, quello che si vede deve essere quello che c'e' - e un rifiuto
`motivo: "prenotato"` vuol dire proprio che e' arrivata una prenotazione
mentre guardavamo, quindi deve comparire.

**Le prenotazioni bloccano, in tutte e due le direzioni.** Il pulsante
"Salva il programma" si ferma da solo se la scaletta manda sul palco qualcuno
gia atteso al suo tavolo (e il riquadro rosso lo dice: *il programma non si
salva*); nella griglia di un tavolo un orario prenotato porta il **lucchetto**
e non si preme; la spunta "Tavolo attivo" di un tavolo con prenotazioni e'
disabilitata; e "La giornata degli incontri" avverte, prima che si prema, che
cambiare durata o orari le farebbe sparire. Sono gli stessi rifiuti che fa il
servizio: qui si evita di far premere un pulsante per poi cercare il perche'.

Sopra l'elenco degli iscritti resta il **cruscotto**: quattro riquadri della
STESSA grandezza - iscrizioni, invii alle aziende, comunicazioni periodiche, la
giornata - con il minimo che serve a decidere se aprire qualcosa: i numeri e le
righe in rosso. Uguali apposta, perche' si guardano insieme e uno piu' alto
degli altri fa credere che dica di piu': ognuno ha la fascia in testa, i numeri
in mezzo e i pulsanti in fondo, ancorati al piede e quindi incolonnati fra un
riquadro e l'altro. Un riquadro che contiene qualcosa scritto in rosso si
ACCENDE (fascia e bordo ambra): e' la spia del cruscotto, e fa guardare li'
prima che altrove senza doverli leggere tutti. Il resto sta dentro le finestre,
che e' dove si lavora.

Accanto alle iscrizioni, dove l'evento ne ha, c'e' il riquadro **Moduli
riservati**: le pagine di iscrizione che sul sito non si vedono (`noindex`,
fuori dalla sitemap, senza link), una per riga con "Apri" e "Copia" per il
collegamento da mandare. Le elenca `moduliRiservati` nella definizione
dell'evento (`EVENTI_DEF` in `area-riservata/app.js`); per Milano 2027 sono
`/milano_febbraio_2027/aderenti/` e `/milano_febbraio_2027/sponsor_relatori/`.

## Le cene del convegno (`lib/cene-evento.js`)

Le due serate di Napoli: il **1 ottobre** tutti gli aderenti Revilaw, il **2
ottobre** i coordinatori, i vice coordinatori e i partner. Chi e' invitato non
si iscrive dal sito: riceve un collegamento e conferma da li'. Le due pagine
sono `/cene_napoli/aderenti/` e `/cene_napoli/coordinatori/`, con
`noindex, nofollow`, escluse in `robots.txt` e fuori dalla sitemap - come le
agende personali degli ospiti (`/n26/`): l'indirizzo e' l'invito.

Le risposte vivono nella collezione `ceneEventi`, un documento per persona e
per serata (`{cena}~{email}`).

- **Due azioni sull'endpoint pubblico** `/api/iscrizione-nuova`:
  `cena-leggi` restituisce la scheda della serata (titolo, data, luogo, termine,
  quanti ospiti si possono portare) e l'ora del servizio; `cena-conferma`
  registra la risposta. La prima non scrive e non spedisce, quindi non pesa sul
  freno per indirizzo IP: tre persone dello stesso studio che aprono la pagina
  non devono mangiarsi gli invii veri di tutti gli altri.
- **Le date e il termine stanno qui, non nella pagina.** Se arrivassero dal
  browser basterebbe cambiarne una riga per riaprire un modulo chiuso. L'HTML
  delle due pagine si tiene solo una copia di riserva dei testi, per non restare
  bianco se il servizio non risponde.
- **Il termine e' un istante**: `2026-09-27T23:59:59+02:00`, la mezzanotte
  italiana fra domenica 27 e lunedi 28 settembre. Dopo, il servizio rifiuta con
  `403` e `chiusa: true`, anche se la pagina era rimasta aperta da giorni. Il
  conto alla rovescia in pagina va sull'ora DEL SERVIZIO, non su quella del
  computer di chi guarda.
- **I posti li conta il servizio**: chi conferma vale un posto, piu' uno per
  ogni ospite che porta. Chi risponde che non viene resta in elenco - e' un'
  informazione, non un vuoto - ma non occupa niente, e gli ospiti che aveva
  scritto prima di cambiare idea non restano a contare coperti. I nomi degli
  ospiti sono facoltativi: chi non li sa ancora dichiara quanti sono.
- **Un indirizzo, una scheda.** Chi compila due volte aggiorna la prima
  risposta invece di crearne una seconda, e nella scheda resta la storia degli
  ultimi cinque ripensamenti (quando, presente o no, quanti posti): "eravamo
  40, adesso siamo 38" si deve poter ricostruire senza chiedere in giro.
- **La mail di riepilogo e' una conseguenza, non una condizione**: se l'SMTP
  non risponde la conferma resta comunque registrata e si vede nell'area
  riservata.
- **Dall'area riservata** le richieste arrivano a `/api/presenze` con
  `sezione: 'cene'` (stessa deviazione dell'agenda B2B e del programma). Cinque
  azioni:
  - `elenco` — tutte e due le serate con i conti gia' fatti (risposte,
    presenti, assenti, ospiti, posti). Lo legge chiunque veda gli Eventi.
  - `aggiungi` — registra una persona a mano, per chi ha risposto a voce, in
    chat o al telefono e non compilera' mai il modulo. Se per quell'indirizzo
    una scheda c'e' gia', la AGGIORNA invece di crearne una seconda: due righe
    per la stessa persona sono due coperti prenotati e uno solo che si presenta.
  - `modifica` — corregge una scheda: presenza, ospiti, note, recapiti. Cambiare
    l'email SPOSTA la scheda (l'identificativo nasce da li'); se all'indirizzo
    nuovo una risposta esiste gia' ci si ferma con un `409`, perche' unirle
    vorrebbe dire scegliere quale buttare.
  - `togli-ospite` — toglie UN ospite, non tutta la scheda: quello con un nome
    per posizione (`indice`), il posto dichiarato e mai intestato scalando il
    numero. Il coperto torna libero subito.
  - `cancella` — toglie la risposta intera.

  Chi puo' fare cosa: leggono tutti quelli abilitati agli Eventi; aggiungono,
  correggono e tolgono un ospite gli stessi che possono aggiungere
  un'iscrizione (**amministratore, equity e founding partner**, la regola di
  `ePartner()`); `cancella` resta del solo **amministratore**.

  **Il termine del 27 settembre non vale per queste azioni**: si chiude il
  modulo pubblico, non il lavoro di chi organizza, e le ultime conferme
  arrivano sempre nella settimana della cena. Il tetto degli ospiti della
  pagina (tre) qui sale a dieci: chi ricopia quello che una persona ha detto al
  telefono non deve trovarsi "siamo in cinque" tagliato a tre.

  **Niente mail automatiche**: qui si registra quello che uno ha gia' detto, e
  una conferma non richiesta sembrerebbe un errore. Con `mandaMail: true` -
  la spunta nel modulo, spenta di suo - il riepilogo parte lo stesso.

  Ogni scheda dice da dove viene: `aMano` e `inseritaDa` per chi e' stato
  scritto da qualcuno, `modificataDa` per chi e' stato corretto, e la `storia`
  tiene le ultime cinque versioni con il nome di chi ha cambiato. Se un numero
  non torna, si sa a chi chiedere.

  Il riquadro "Le cene" nel cruscotto dell'evento mostra presenti e posti per
  serata. Dentro la finestra le due serate stanno in cima come due tessere con
  i loro numeri - posti, presenti, ospiti, chi non viene - e si premono per
  passare dall'una all'altra: i conti di tutte e due restano sempre a vista,
  gli elenchi si leggono uno alla volta. Di ogni serata ci sono il collegamento
  da mandare agli invitati, "Aggiungi persona", "Stampa l'elenco", la barra con
  ricerca ed esportazione in CSV, "Modifica" su ogni riga e la crocetta accanto
  a ogni ospite. I presenti sono in ordine di cognome (l'elenco si legge
  cercando una persona); chi ha risposto che non viene sta raccolto in fondo,
  perche' non occupa posti e non si stampa.

- **Il foglio da stampare** (solo area riservata, nessuna chiamata al servizio):
  la sera della cena non c'e' un'area riservata da aprire, c'e' un foglio in
  mano a chi accoglie e uno che si porta in cucina. Percio' il foglio dice, in
  quest'ordine: i COPERTI in grande (il numero comunicato al ristorante), CHI
  ARRIVA in ordine di cognome con i suoi ospiti sotto il nome e una casella
  vuota da spuntare all'arrivo, le NOTE, INTOLLERANZE E ALLERGIE raccolte tutte
  insieme con il nome accanto - cercarle riga per riga dentro l'elenco, in
  cucina, non le guarda nessuno - e in fondo, breve, chi ha risposto che non
  viene. Usa `apriStampa()` e il foglio di stile condiviso delle stampe degli
  eventi (`STAMPA_EVENTI_CSS`), con l'intestazione ripetuta a ogni pagina e le
  righe che non si spezzano a meta'.
- **Le prove**: `node prove/cene-evento.prove.js` (Firestore e posta finti,
  niente da installare).

## Importazione una tantum (`/api/importa-iscrizioni`)

Riservato all'**amministratore** (ID token verificato, ruolo `admin` o `viceadmin`). Porta
dentro la collezione `iscrizioni` le iscrizioni raccolte finora, in due modi:

- senza `csv` nel corpo: legge il foglio con l'API Google (serve il foglio
  condiviso con l'account di servizio);
- con `csv`: usa il testo inviato, cioe il file scaricato dal foglio
  (*File > Scarica > Valori separati da virgole*). Non richiede nulla.

Si usa dall'area riservata: **Eventi > Importa dal foglio**. L'identificativo dei
documenti e lo stesso del form, quindi reimportare non crea doppioni e non tocca
stati e note gia collegati. Scrive a blocchi di 400 per rispettare i limiti di
Firestore.

Fatta l'importazione, il foglio non serve piu: si puo togliere `EVENTI_SHEET_ID`
dalle variabili su Vercel e la lettura restera sulle sole iscrizioni Firestore.

## Iscrizioni agli eventi (`/api/iscrizioni`)

Restituisce **solo** le iscrizioni dell'evento richiesto (di default "napoli"),
unendo **due fonti**: la collezione Firestore `iscrizioni` (dove arrivano quelle
nuove) e il foglio Google (dove ci sono quelle raccolte prima). A parita di
identificativo vince Firestore. Se il foglio non risponde, o non e configurato,
si mostrano comunque le iscrizioni presenti su Firestore. I dati sono personali, quindi
l'endpoint non e pubblico: verifica l'ID token Firebase di chi chiama, controlla
che sia un utente abilitato e attivo, e che sia amministratore **oppure**
presente nell'elenco `abilitati` di `archivio/eventiConfig`.

Configurazione del foglio (una tantum, ora **facoltativa**: serve solo a vedere
anche le iscrizioni raccolte prima del passaggio a Firestore):

1. **Condividi il foglio** con l'account di servizio gia usato da Firebase.
   L'indirizzo e il campo `client_email` dentro `FIREBASE_SERVICE_ACCOUNT`
   (finisce con `@...iam.gserviceaccount.com`): dallo Sheet, *Condividi* ->
   incolla quell'indirizzo -> permesso **Visualizzatore**.
2. **Abilita l'API Google Sheets** nel progetto Google Cloud del service account
   (console Google Cloud > API e servizi > Libreria > "Google Sheets API" > Abilita).
3. Aggiungi su Vercel la variabile d'ambiente:
   - `EVENTI_SHEET_ID` = l'ID del foglio (la parte fra `/d/` e `/edit` nell'URL)
   - facoltativa: `EVENTI_SHEET_RANGE` (default `A:Z`)
4. **Redeploy** del servizio.

Le colonne vengono lette **per nome** dall'intestazione (`Data, Pagina, Nome,
Cognome, Email, Azienda, Ruolo, Telefono, Messaggio, ...`), quindi l'ordine puo
cambiare senza rompere nulla. Il filtro dell'evento confronta la colonna
`Pagina` (senza accenti/maiuscole).

### La colonna `Invito B2B`, l'unica che cancella

Agli incontri B2B non si invitano tutti gli iscritti: si invitano le aziende
**scelte**, e la scelta si fa qui, con una colonna `Invito B2B` che vale "si"
(si accettano anche `x`, `1`, `s`). Finisce fra le colonne aggiuntive con quel
nome esatto, comunque sia scritta nel foglio, e l'area riservata la legge da li'
(`segnatoInvitoB2B` / `iscrittiPerInvitoB2B` in `area-riservata/app.js`): la
finestra degli inviti mostra **soltanto** chi e' segnato, e non c'e' nessun modo
di farle mostrare gli altri. Un interruttore "vedi tutti gli iscritti in sala"
c'e' stato per poco ed e' stato tolto: e' il genere di comodita' da cui, un
giorno di fretta, parte un invito a duecento persone che non dovevano riceverlo.
Un elenco vuoto non chiude la finestra, perche' e' da li' che si importa.

Tutte le altre colonne si scrivono **solo quando hanno un valore**: un elenco
parziale non deve cancellare il telefono di nessuno. Questa no. E' una
selezione, e il file si reimporta proprio per cambiarla: la cella svuotata
**cancella** il "si" della volta prima. Senza, l'azienda tolta dall'elenco
resterebbe fra gli invitati - la scrittura e' a sovrapposizione (`merge`), e la
sovrapposizione di una mappa unisce le chiavi invece di sostituirle.

Un file **senza** quella colonna non tocca la scelta gia' fatta: non ne parla.

### Un file di inviti non aggiunge iscritti al convegno

Le aziende che si segnano per gli incontri **non sono** gli iscritti all'evento:
sono imprese scelte una per una, che vengono al desk per il loro appuntamento e
non ai lavori in sala. Quasi nessuna di loro si e' iscritta.

Per un po' l'importazione le ha semplicemente **saltate**: scriverle come fa
un'importazione normale faceva nascere schede nuove - il nome del documento
porta dentro la data, e la data del foglio non e' quella con cui la persona si
era iscritta - quindi lo stesso ospite compariva due volte in elenco e contava
**due posti in sala**. La regola pero' rispondeva alla domanda sbagliata: non
c'era nessun ospite da duplicare, perche' non erano iscritti. Il risultato,
davanti al file vero, e' stato *"0 aziende segnate su 122 lette"*, e cento
aziende da aggiungere a mano una per una.

Quando il file ha la colonna `Invito B2B`, l'importazione quindi:

- legge una volta sola tutta la collezione `iscrizioni` (`select` di email,
  pagina e azienda) e ne fa un indice `pagina|email`;
- le righe che trovano il loro iscritto **aggiornano quella scheda**: la
  scelta, la partita IVA del foglio, e la ragione sociale solo se la scheda
  non ce l'ha (quello che la persona ha dichiarato non si sovrascrive);
- le righe **segnate** che un iscritto non lo trovano **nascono**, come
  **aziende dei soli incontri**: la stessa scheda che crea "Aggiungi
  un'azienda" dalla finestra degli inviti - bandiera `soloB2B` sulla scheda,
  sezione **"Solo incontri B2B"** fra le presenze - che in elenco non compare e
  nel totale della sala non conta;
- le righe **non segnate** che un iscritto non lo trovano non si scrivono mai:
  la cella vuota dice di NON invitare quell'azienda, e crearla per poi non
  invitarla riempirebbe l'archivio di schede che nessuno ha chiesto. Si contano
  (`nonIscritte`) e si riportano indietro (`nonTrovate`, i primi venticinque).

**Il posto in sala resta salvo lo stesso**, che era la ragione della regola di
prima. La sezione di una scheda non sta sulla scheda: sta fra le presenze, in
un documento che si chiama `evento~iscritto`. Senza l'identificativo
dell'evento quella sezione non si puo' scrivere, e una scheda senza sezione
vale "in presenza" e si porta via un posto - percio' **senza `evento` nel corpo
della richiesta non si crea niente** e le righe tornano indietro come prima. Lo
manda la finestra degli inviti (`ev.id`), e lo manda "Eventi > Importa dal
foglio" con l'evento scelto nella tendina.

Il nome del documento delle presenze lo compongono due punti diversi
(`idDoc` in `api/presenze.js`, `idPresenza` in `api/importa-iscrizioni.js`) e
devono restare identici alla lettera: scritti diversi, la sezione sarebbe di
nessuno e la scheda tornerebbe a contare un posto.
`prove/scelta-invito-b2b.prove.js` mette i due corpi uno accanto all'altro.

**Reimportare non duplica.** L'identificativo della scheda e' `indirizzo|data`,
lo stesso del modulo del sito: la seconda importazione trova le aziende che ha
creato la prima fra gli iscritti dell'evento e le **aggiorna**. Vale anche il
ripensamento: tolto il "si" dal file, la scelta si spegne anche sulle schede
nate da noi. Due referenti sulla stessa casella restano due schede solo se nel
file hanno **date diverse** (basta un secondo): con la stessa data una delle
due sparirebbe dentro l'altra.

La risposta porta `soloInviti: true`, `aggiornate` e `create`, cosi' l'area
riservata dice quante ne ha segnate e quante ne ha aggiunte. Le prove stanno in
`prove/scelta-invito-b2b.prove.js`.

### Il secondo elenco: di partenza sono spuntate solo le nuove

Gli inviti non si mandano tutti lo stesso giorno. Si importa un elenco, si
spedisce, e qualche giorno dopo se ne importa un altro: la finestra allora
contiene le aziende di ieri **e** quelle di oggi, e chi preme Invia ne vuole
una meta' sola.

Finche' l'elenco era uno solo, aprire la finestra con **tutte spuntate** era la
risposta giusta: erano tutte da invitare. Dal secondo elenco in poi e' la
risposta pericolosa - basta premere Invia e partono cento inviti ripetuti a chi
li ha gia' avuti - ed e' anche la piu' scomoda, perche' l'unica difesa sarebbe
togliere cento spunte a mano, che su cento righe non fa nessuno.

Adesso, quando almeno un'azienda risulta gia' invitata, la finestra si apre con
spuntate **solo le nuove**, e sopra l'elenco compaiono tre viste: **Mai
invitate**, **Gia' invitate**, **Tutte**, ciascuna con il suo numero. Le viste
compaiono solo quando c'e' qualcosa da dividere: al primo invio sono tutte
nuove, e tre pulsanti di cui due vuoti sarebbero rumore.

Chi vuole rimandare l'invito a chi l'ha gia' ricevuto lo puo' fare: cambia
vista e spunta. E' una cosa che si fa **apposta**, non per inerzia, e resta
possibile perche' l'invito e' la convocazione agli incontri, non un sondaggio
da mandare una volta sola.

**Da dove si sa chi e' gia' stato invitato.** Dalla scheda, non dal browser:
quando la mail parte, `invita-b2b-azienda` scrive `b2bAzienda` su ogni
referente con l'identificativo dell'impresa, l'evento e il giorno. Il browser
non lo ricalcola - non saprebbe da dove - e non lo tiene in memoria, che
durerebbe quanto la finestra aperta. La lettura e' una whitelist campo per
campo, quindi `quando` va esposto esplicitamente (`aziendaB2B` in
`api/iscrizioni.js`): senza, "invitata il 22/09" non si potrebbe nemmeno
scrivere accanto al nome.

Tre regole decidono, e stanno **fuori dalla finestra** (`invitoB2BDi`,
`aziendaGiaInvitata`, `daSpuntareB2B` in `area-riservata/app.js`) per una
ragione pratica: sono le uniche che stabiliscono se un invito parte due volte,
e dentro una chiusura non si potrebbero provare.

- **L'invito di un altro evento non conta.** Un'impresa invitata a Verona a
  marzo non e' invitata a Napoli: le schede sono le stesse, l'evento no. Senza
  questo controllo, al primo invio di un convegno nuovo meta' elenco
  risulterebbe gia' invitato e resterebbe fuori senza che nulla lo dica.
- **Basta un referente.** Un gruppo conta come gia' invitato se almeno uno dei
  suoi referenti ce l'ha: il collegamento e' dell'impresa ed e' lo stesso per
  tutti, quindi chi e' stato aggiunto dopo non ne ha bisogno di un altro. Il
  suo caso pero' si vede scritto in riga ("1 referente aggiunto dopo"), perche'
  e' l'unico in cui rimandare l'invito serve davvero.
- **La vista e la ricerca sono due setacci diversi**, e "Spunta le mostrate"
  legge quello che entrambi lasciano passare: quello che si spunta e'
  esattamente quello che si ha davanti, che e' l'unica cosa che rende sicuro un
  pulsante che spunta a mazzi.

Le prove stanno in `prove/scelta-invito-b2b.prove.js`.

### Ritoccare l'elenco senza il file (`invito-b2b-segna`)

La stessa colonna si scrive dalla finestra degli inviti, con l'azione
`invito-b2b-segna` di `/api/presenze` (`docs`, `valore` = `si` o vuoto; stessi
permessi dell'invio degli inviti). Riguarda **l'azienda intera**, cioe' tutte le
schede dei suoi referenti: l'invito e' uno per impresa. Dalla finestra si usa
per TOGLIERE (`valore` vuoto: "Svuota l'elenco" e "Togli" sulla riga); a mettere
ci pensano il file e "Aggiungi un'azienda".

Due cose che l'azione fa apposta:

- **legge prima di scrivere** (`getAll` a mazzi da cento). La scrittura e' a
  sovrapposizione, e una sovrapposizione su un documento che non esiste lo
  **crea**: un identificativo vecchio rimasto in una pagina aperta da ieri
  farebbe nascere una scheda fatta di una colonna sola, senza nome ne'
  indirizzo, che comparirebbe fra gli iscritti. Le schede che non ci sono si
  contano (`nonTrovate`) invece di inventarle;
- **non cancella niente**: spegne la colonna e basta. Chi non riceve l'invito
  resta iscritto all'evento. Dalla finestra degli inviti non si cancellano
  iscrizioni: la cancellazione non si disfa, e un pulsante che la fa a duecento
  schede insieme, dentro la finestra da cui si sistema un elenco, e' il genere
  di comando che prima o poi si preme per sbaglio. Resta nell'elenco degli
  iscritti, riga per riga, dove si vede chi si sta cancellando.

L'azione `aggiungi` accetta ora `invitoB2B: true` e `campi.piva`, per l'azienda
aggiunta a mano dalla finestra degli inviti: nasce gia' scelta (altrimenti
sparirebbe dall'elenco da cui la si aggiunge) e con la partita IVA ridotta alle
sole cifre. Senza `mail` nel corpo non parte nessuna conferma, che e' quello che
serve qui: la prima mail che quell'impresa ricevera' e' l'invito.

Oltre **trecento** schede l'azione **rifiuta** invece di tagliare: tagliare in
silenzio vorrebbe dire rispondere "fatto" avendo toccato le prime trecento, e
chi ha premuto "Svuota l'elenco" si ritroverebbe mezzo elenco ancora invitato
senza sospettarlo. A dividere in lotti e' chi chiama (`aLotti`, in
`area-riservata/app.js`, che manda duecento schede per volta).

Le prove stanno in `prove/elenco-inviti-b2b.prove.js`.

### Una lista a parte: l'avviso delle nuove iscrizioni non le annuncia

Entrando nell'area riservata si apre la finestra **"N nuove iscrizioni dal
sito"**. Le aziende della finestra degli inviti non sono quelle: sono imprese
gia' note - quasi sempre gia' iscritte - riscritte in forma di impresa da
abbinare ai tavoli. Chi prepara gli inviti ne aggiunge dieci di fila, e senza
un setaccio si ritrova dieci finestre da chiudere, ognuna che gli annuncia
come "nuova iscrizione dal sito" una riga che ha appena digitato lui.

Quindi la scheda creata da `aggiungi` con `invitoB2B: true` porta la bandiera
**`soloB2B: true`**, che `/api/iscrizioni` e `/api/newsletter` riportano in
elenco, e `area-riservata/app.js` toglie dall'avviso (`natoPerInvitiB2B`,
`senzaInvitiB2B`) tutto quello che riconosce come nato per gli inviti:

- la bandiera `soloB2B` sulla scheda;
- la sezione `b2b` ("Solo incontri B2B") dichiarata sulla scheda;
- le schede scritte **prima** che la bandiera esistesse: inserite a mano
  (`inserito`, che le iscrizioni dai moduli del sito non hanno) e segnate nella
  colonna `Invito B2B`.

L'ultimo setaccio guarda anche `inserito` apposta: la colonna `Invito B2B` si
mette **anche agli iscritti veri** importando il foglio, e da sola farebbe
sparire dall'avviso proprio le iscrizioni per cui l'avviso esiste.

La bandiera sta sulla **scheda** e non fra le presenze come la sezione: l'avviso
legge l'archivio delle iscrizioni, delle presenze non sa nulla, e li' la
bandiera non la vedrebbe nessuno. Il setaccio lavora in due tempi - riga per
riga dove la bandiera si vede, poi per chiave di iscrizione (indirizzo piu'
data) - perche' la stessa azienda arriva anche dall'elenco della newsletter, e
senza il secondo passaggio rientrerebbe dalla finestra.

Le prove stanno in `prove/avviso-iscritti.prove.js`.

### Quante letture costa (e la copia condivisa)

L'archivio si legge dalla **copia condivisa** di `lib/copia-iscrizioni.js`, la
stessa che usa `/api/newsletter`. Prima ogni istanza di Vercel rileggeva per
conto suo tutte le collezioni (`iscrizioni`, `presenze`, `iscrizioniCancellate`)
appena si accendeva, e con nove persone che interrogano la sezione ogni pochi
minuti si superavano le 50.000 letture al giorno del piano gratuito di
Firebase: a tutti compariva `8 RESOURCE_EXHAUSTED: Quota exceeded.`.

Ora:

- `meta/iscrizioni.rev` (lo alza chi scrive) dice se qualcosa e cambiato;
- `meta/iscrizioniCopia` contiene l'archivio intero, compresso, con il numero di
  revisione a cui e stato letto (oltre il MiB si spezza in `iscrizioniCopiaParti`);
- una richiesta costa **due letture** (revisione + copia) e nessuna copia dell'archivio
  se il numero e uguale a quello gia in memoria; le collezioni si rileggono per
  intero solo dopo una scrittura, una volta per tutti, e la copia viene riscritta;
- il corpo puo portare `rev` (il numero ricevuto con l'elenco precedente): se sul
  server non e cambiato nulla la risposta e `{ ok: true, invariato: true, rev }`,
  senza elenco. L'area riservata lo fa a ogni aggiornamento automatico;
- `forza: true` ("Aggiorna adesso") rilegge davvero le collezioni, ma non piu di
  una volta al minuto per tutte le istanze insieme; una copia piu vecchia di sei
  ore si rilegge comunque, per non restare fermi se qualcuno ha scritto dalla
  console senza alzare la revisione.

**Tempo reale.** L'area riservata ascolta `meta/iscrizioni` con il proprio
accesso a Firestore (serve la regola `match /meta/iscrizioni` di
`area-riservata/FIREBASE-SETUP.md`): quando il numero cambia, chiama
`/api/iscrizioni` con la revisione nota, sfalsata di qualche secondo fra un
utente e l'altro cosi che il primo faccia rileggere l'archivio e gli altri
trovino la copia pronta. Con l'ascolto attivo il ricontrollo a tempo passa da
quattro a quindici minuti. Senza la regola non compare nessun errore: resta il
ricontrollo ogni quattro minuti.

Se Firebase rifiuta le letture per quota esaurita, la funzione risponde con
l'ultima copia in memoria e un `avviso`; se non ha niente in memoria risponde
**503** con `quota: true` e un messaggio in italiano, e l'area riservata
sospende l'aggiornamento automatico per un quarto d'ora invece di insistere.

---

## Newsletter

Quattro funzioni servono la sezione **Newsletter** dell'area riservata. Le parti in
comune (firma dei collegamenti, permessi, lettura dei disiscritti) stanno in
`lib/newsletter.js`: non e una funzione, e solo codice condiviso.

### `POST /api/newsletter` — destinatari e disiscritti

Restituisce in una sola richiesta:

- `iscritti`: **tutte** le iscrizioni raccolte dai moduli del sito, con la pagina
  di provenienza (l'area riservata le divide da sola fra eventi e altre sezioni).
  Unisce le due fonti come `/api/iscrizioni`: collezione Firestore `iscrizioni`
  (che vince) e foglio Google (lo storico);
- `disiscritti`: gli indirizzi che hanno chiesto di non ricevere piu' nulla.

Accetta anche `azione: "disiscrivi" | "riattiva"` con un `email`, per registrare
a mano una richiesta arrivata per telefono. Con `azione: "bandi" |
"bandi-disiscrivi" | "bandi-riattiva"` serve invece la scheda della newsletter dei
bandi (vedi "Newsletter dei bandi").

Ogni iscritto porta con se' il **consenso** alle comunicazioni promozionali
(`marketing`), letto dalla scheda su Firestore o dalla colonna omonima del
foglio: `true` = l'ha spuntato, `false` = no, `null` = non risulta (elenchi
importati). L'area riservata mette fra i destinatari **solo chi ha `true`**.

**Chi puo' chiamarla:** utente autenticato e attivo che sia amministratore
**oppure** abbia il contrassegno `newsletter` sulla propria scheda in `utenti`.
Non si guarda l'elenco `archivio/newsletterConfig`, che pure esiste e pilota il
menu dell'area riservata: quel documento, per le regole di Firestore, e'
scrivibile da qualunque utente dello staff, quindi chiunque potrebbe
aggiungercisi e concedersi da solo la rubrica e l'invio. La scheda in `utenti`
la scrive invece solo l'amministratore. Quando si salvano gli accessi, l'area
riservata scrive entrambi: per chi usa l'interfaccia non cambia niente.

### Chi spedisce la newsletter: Brevo

Tutte le email dello studio escono gia' da Brevo tramite il relay SMTP (vedi
sopra). La newsletter usa invece l'**API** di Brevo, che e' la strada giusta per
gli invii di massa: un solo colpo per l'intero lotto invece di una connessione
SMTP per ogni destinatario.

Il dominio `nextgenerationbusiness.it` risulta **gia autenticato per Brevo**:
verificando i DNS pubblici il 28/07/2026 c'erano il codice di verifica
(`brevo-code:...`), entrambe le chiavi DKIM (`brevo1._domainkey` e
`brevo2._domainkey` che puntano a `dkim.brevo.com`) e il record DMARC che manda
i rapporti a `rua@dmarc.brevo.com`. **Non serve toccare l'SPF**: Brevo firma con
le proprie chiavi DKIM e usa un proprio percorso di ritorno; le guide che
consigliano di aggiungere un `include:` di Brevo non riguardano questo caso.

Per accendere Brevo bastano **due variabili d'ambiente**:

| Nome | Valore |
|---|---|
| `BREVO_API_KEY` | la chiave creata dal pannello Brevo (Impostazioni → chiavi API) |
| `NEWSLETTER_FROM_EMAIL` | `revilaw@nextgenerationbusiness.it` (mittente della sola newsletter, da verificare in Brevo) |
| `NEWSLETTER_FROM_NAME` | facoltativa; senza di essa vale `SMTP_FROM_NAME` (Revilaw S.p.A.) |
| `NEWSLETTER_REPLY_TO` | facoltativa; senza di essa le risposte vanno al mittente qui sopra |

Le **risposte** alla newsletter arrivano alla casella del mittente, non a quella
personale di chi ha premuto Invia: chi risponde si aspetta di scrivere
all'indirizzo che vede scritto. Quella casella va quindi presidiata da qualcuno.
Con `NEWSLETTER_REPLY_TO` si puo' dirottarle altrove (per esempio a
`info@`), senza cambiare il mittente.

Senza `BREVO_API_KEY` l'invio della newsletter torna sul relay SMTP, che e'
comunque Brevo: cambia solo il modo (una connessione per destinatario invece di
una richiesta per l'intero lotto). Si puo' accendere e spegnere senza toccare il
codice.

**Non toccare `SMTP_FROM_EMAIL`.** Quella e' condivisa con le email di
reimpostazione password (`invia-email.js`) e con le Comunicazioni
(`invia-comunicazione.js` e il cron), che partono da `noreply@`: cambiandola
cambierebbero mittente anche loro. La newsletter ha una variabile sua apposta,
cosi' i due mittenti restano distinti agli occhi di chi riceve e la reputazione
di una lista non si mescola con quella delle email di servizio.

> **Attenzione: la separazione e' solo nel mittente, non nell'infrastruttura.**
> Entrambi i canali passano dallo stesso account Brevo, quindi condividono il
> monte invii del piano e la sorte dell'account. Una sospensione per le metriche
> di una lista fermerebbe anche le email di attivazione password. E' il motivo
> per cui vale la pena tenere le liste pulite (consenso verificato, rimbalzi
> bassi) e valutare un ripiego SMTP per le sole email di servizio.

> **Il piano gratuito non basta**: 300 email al giorno condivise fra newsletter,
> comunicazioni ed email di servizio, e con la dicitura "Sent with Brevo" in
> fondo ai messaggi. Serve almeno lo Starter (nessun limite giornaliero,
> scaglioni da 5.000 invii al mese).

**Cosa cambia rispetto alla casella SMTP.** Con Brevo tutto il lotto parte in
**una sola richiesta** (una "versione" per destinatario, con dentro il suo
collegamento di disiscrizione), quindi i lotti passano da 20 a **200** e l'invio
diventa molto piu' rapido. In piu' la richiesta porta una **chiave di non
ripetizione**: se lo stesso lotto viene rimandato entro mezz'ora (per esempio
dopo un errore di rete), Brevo non lo esegue una seconda volta.

**Due cose da sapere, che non si possono aggirare:**

1. **L'header "Annulla iscrizione" lo mette Brevo.** La documentazione dice che
   Brevo inserisce da se' il `list-unsubscribe` e non accetta header standard
   nostri. Quindi il pulsante che Gmail e Apple Mail mostrano accanto al
   mittente porta alla disiscrizione di Brevo, non alla nostra pagina. Il
   collegamento **dentro** la mail resta il nostro, firmato. Per non avere due
   elenchi che si contraddicono, `/api/newsletter` legge la blocklist di Brevo
   (`GET /v3/smtp/blockedContacts`) e riporta i nomi nuovi nella nostra
   collezione `newsletterDisiscritti`: da quel momento valgono per tutti,
   compreso l'invio.
2. **Brevo risponde per l'intera richiesta, non per singolo destinatario.** O il
   lotto e' accettato o e' rifiutato: non esiste l'elenco di chi non e' passato.
   Rimbalzi, blocchi e reclami si vedono dopo, nel pannello di Brevo. Per questo
   la sezione, quando spedisce con Brevo, scrive "consegnate a Brevo per la
   spedizione" invece di far credere che siano tutte arrivate.

Per una prova a vuoto (Brevo risponde ok senza spedire niente) si puo' passare
`sandbox: true` nel corpo della richiesta.

### `POST /api/invia-newsletter` — invio a lotti

L'area riservata manda l'HTML gia pronto (lo costruisce
`area-riservata/newsletter-format.js`) con dentro il segnaposto
`{{DISISCRIVITI}}`. La funzione, **per ogni destinatario**:

- sostituisce il segnaposto con il suo collegamento personale firmato;
- sostituisce le variabili `{nome} {cognome} {nome_completo} {azienda} {email}`;
- invia **una mail sola a quella persona** (niente BCC: il collegamento di
  disiscrizione e' personale e nessuno deve vedere gli indirizzi degli altri);
- aggiunge gli header `List-Unsubscribe` e `List-Unsubscribe-Post`, cioe' il
  pulsante "Annulla iscrizione" che Gmail e Apple Mail mostrano accanto al
  mittente.

Chi risulta disiscritto viene **saltato qui**, sul server: e' il controllo che
vale, anche se l'elenco a video fosse vecchio di qualche minuto. Una newsletter
senza `{{DISISCRIVITI}}` viene **rifiutata**.

Massimo **200 destinatari per chiamata con Brevo**, **20** con la casella SMTP:
il numero lo dichiara `/api/newsletter` e l'area riservata si regola da sola.
L'elenco viene spezzato e le chiamate si susseguono mostrando l'avanzamento, con
una pausa fra un lotto e l'altro (il servizio impone almeno 2 secondi, e non
piu' di 80 lotti l'ora per utente).
In `vercel.json` la funzione ha `maxDuration: 60`, e il ciclo si ferma da solo
dopo **45 secondi**: gli indirizzi non ancora trattati tornano indietro in
`rimasti` e l'area riservata li rimette in coda. Cosi' non capita mai che la
funzione venga troncata lasciando chi invia senza sapere quante mail sono
partite davvero.

Se l'invio si interrompe (rete, sessione scaduta, server di posta), l'area
riservata registra **le impronte** degli indirizzi gia serviti - non gli
indirizzi - e alla riapertura propone di **riprendere da dove si era fermato**,
saltando chi ha gia ricevuto.

> **Limite del piano Brevo.** Il monte invii mensile e' condiviso fra newsletter,
> comunicazioni ed email di servizio. Sul piano gratuito ci sono anche 300 invii
> al giorno, non cumulabili: per una newsletter serve almeno lo Starter.

### `POST /api/andamento-newsletter` — come e andato un invio

Restituisce, per una o piu **etichette di giro**, quante mail Brevo ha accettato,
consegnate, aperte e cliccate. L'area riservata la mostra dentro la finestra
della singola newsletter, con un grafico a torta.

L'etichetta di giro (`invio` nel corpo di `/api/invia-newsletter`) la genera
l'area riservata, e' uguale per tutti i lotti dello stesso invio ed e diversa fra
un invio e l'altro. Serve perche l'etichetta di **campagna** non basta: la
condividono i due invii di una ripresa dopo un'interruzione, e ci finiscono
dentro anche le prove, che sono mail vere.

Corpo: `{ idToken, blocchi: [{ chiave, per, dal }], forza }`, massimo 8 blocchi.
Risposta: un blocco per etichetta, ciascuno con uno `stato` dichiarato
(`ok`, `attesa`, `fuori-finestra`, `non-disponibile`, `errore`) e i numeri
**solo** nello stato `ok`.

Tre scelte da non disfare per sbaglio:

- si interroga l'**aggregato** (`/smtp/statistics/aggregatedReport`) e non
  l'elenco degli eventi. L'elenco degli eventi restituisce una riga per evento
  **con dentro l'indirizzo del destinatario**: sarebbe l'elenco di chi apre le
  nostre mail, e questo servizio non deve nemmeno maneggiarlo. La risposta di
  questo endpoint contiene solo numeri, stati e date;
- **cache obbligatoria**, non un'ottimizzazione: gli endpoint `/v3/smtp/...` di
  Brevo hanno una quota di **300 chiamate all'ora**, condivisa con la lettura
  della blocklist che la sezione fa gia per conto suo. Qui: memoria dell'istanza
  piu collezione Firestore `newsletterEsiti` (su Vercel le istanze sono piu
  d'una), scadenza 10 minuti, massimo 3 letture vere per richiesta, 60 secondi di
  silenzio su un'etichetta dopo un errore;
- **zero richieste non e zero consegnate**: significa che Brevo non ha ancora
  niente su quell'etichetta, ed esce come `attesa`. Se Brevo non risponde si
  serve l'ultima lettura riuscita dichiarando che e vecchia.

Brevo guarda indietro **90 giorni**: oltre quelli il blocco esce
`fuori-finestra`. Le aperture si contano con un'immagine invisibile, quindi non
vanno mai presentate come "persone che hanno letto": i filtri antispam le
gonfiano e le immagini bloccate le nascondono. Il numero affidabile e il **clic**.

### `POST|GET /api/disiscrizione` — endpoint pubblico

Registra la disiscrizione. Il collegamento in fondo a ogni newsletter e'
personale e **firmato**: `?e=<email>&t=<firma>`, dove la firma e' un HMAC
dell'indirizzo. Senza quella firma nessuno puo' disiscrivere gli altri, e nessuno
puo' provare indirizzi a caso per scoprire chi e' iscritto (a firma sbagliata la
risposta e' sempre la stessa).

- **POST** dalla pagina pubblica `newsletter/disiscriviti.html`, che chiede
  conferma con un pulsante;
- **POST** `List-Unsubscribe=One-Click` dal client di posta (RFC 8058);
- **GET**: non disiscrive nessuno, rimanda alla pagina di conferma. Serve perche'
  i controlli antivirus dei client aprono i collegamenti da soli.

Gli indirizzi finiscono nella collezione `newsletterDisiscritti`, scritta solo
con l'account di servizio: dal browser non ci arriva nessuno.

L'endpoint **legge prima di scrivere** e, se lo stato e' gia quello richiesto,
non scrive nulla. Serve a proteggere la quota: il collegamento non scade e ce
l'ha ogni destinatario, quindi senza quel controllo bastava riaprirlo a
ripetizione per consumare le scritture giornaliere del database e bloccare
l'intera area riservata.

### Variabile facoltativa: `NEWSLETTER_SECRET`

| Nome | Valore |
|---|---|
| `NEWSLETTER_SECRET` | una stringa segreta a piacere (lunga e casuale) |

**Non e' obbligatoria.** Se manca, il segreto della firma si ricava dalla chiave
privata dentro `FIREBASE_SERVICE_ACCOUNT`, che e' gia segreta e gia configurata:
la disiscrizione funziona subito, senza toccare niente.

> Attenzione: cambiare `NEWSLETTER_SECRET` (o rigenerare la chiave di servizio, se
> il segreto non e' impostato) **invalida i collegamenti gia spediti**. Chi ci
> clicca vede un messaggio con l'indirizzo a cui scrivere, quindi non si perde la
> richiesta, ma va gestita a mano dalla sezione Newsletter.

Se il progetto Vercel non si chiama `revilaw-email`, imposta anche
`NEWSLETTER_API_BASE` con l'indirizzo del servizio (serve a costruire il
collegamento "un clic" negli header della mail).


## Invii PEC: il ritmo, e cosa succede quando il gestore blocca

Fra una PEC e la successiva il servizio aspetta un secondo e mezzo
(`PEC_PAUSA_MS`). Non e' prudenza generica: i gestori misurano il ritmo con
cui arriva la posta, e una raffica da un indirizzo che non conoscono e' il
profilo che fa scattare i filtri antiabuso. La pausa non si nota — la
funzione ha comunque i suoi 60 secondi e l'area riservata richiama finche'
l'elenco non e' finito — e cambia il profilo dell'invio.

Quando il rifiuto riguarda **noi** e non il destinatario, il lotto si ferma
subito. La distinzione la fa `CANALI.fermaTutto()` e conta piu' di quanto
sembri:

| Risposta del server | Cosa vuol dire | Cosa fa il servizio |
|---|---|---|
| `550 User unknown` | quell'indirizzo non esiste | segna la scheda in errore e **va avanti** |
| `554 5.7.1 Indirizzo IP bloccato` | il gestore rifiuta la nostra connessione | **ferma il lotto** |
| `421`, `450`, `451`, `452` | rifiuto temporaneo o servizio non disponibile | **ferma il lotto** |
| credenziali rifiutate (`EAUTH`) | la casella non ci fa entrare | **ferma il lotto** |

Insistere dopo un blocco fa due danni: allunga il blocco stesso, e marca
"errore" decine di aziende che non hanno alcun problema, costringendo poi a
ripulirle a mano. Fermandosi, le schede mai tentate restano `da-invitare` e
l'invio riprende da li' quando si preme di nuovo Invia.

> **Il blocco dell'IP non si risolve dal codice.** Le funzioni girano su
> indirizzi condivisi e rotanti: la pausa riduce la probabilita' di finire
> nel mirino, non la elimina. La soluzione stabile e' spedire da un IP fisso
> italiano — un piccolo server dedicato che faccia da ponte verso
> `smtps.pec.aruba.it` — oppure autorizzare quell'IP presso il gestore.

## Il modello per il caricamento delle aziende

L'area riservata genera un `.xlsx` da compilare (pulsante *Scarica il
modello*), lo rilegge, e lo converte in CSV prima di consegnarlo al servizio:
il lettore dei fogli sta nel browser, non qui, cosi' il servizio non si porta
dietro un lettore di zip dentro una funzione che ha sessanta secondi.

Obbligatorie **Denominazione** e **PEC**; le righe che ne sono prive vengono
scartate e **contate a parte** (`senzaDenominazione`, `senzaRecapito`), perche'
un elenco che entra a meta' senza spiegazioni e' peggio di uno che non entra.
L'asterisco che nel modello segna le colonne obbligatorie viene ignorato in
lettura: toglierlo o lasciarlo non cambia nulla.

**Non serve il modello: entra anche un file fatto altrove**, come quello delle
imprese lombarde per Milano 2027 (diciotto colonne: `#`, `Ragione sociale
(file)`, `Codice fiscale`, `PEC`, ricavi, utile, attivo, capitale,
dipendenti, chiusura del bilancio, provincia e comune della sede operativa,
provincia della sede legale, `Settore di attivita`, `Partita IVA`, numero
CCIAA, revisore, data di nomina). Le intestazioni si riconoscono per nome
(`ALIAS` in `lib/aziende-invito.js`), prima esatte e poi **senza la
parentesi in fondo**: "Ragione sociale (file)" vale "Ragione sociale",
"Comune (sede operativa)" vale "Comune". Prima di questa regola quel file
entrava con **zero** aziende, tutte "senza denominazione". La parentesi non
si toglie mai per la **provincia**: il campo e' la sigla (si tiene fino a
quattro caratteri), e "Milano" o "Monza e della Brianza" diventerebbero
"Mila" e "Monz". Un nome esatto vince su uno che lo diventa togliendo la
parentesi, e per ogni campo vince la prima colonna.

**Ogni colonna del file resta nella scheda**, riconosciuta o no: in
`datiFile`, un elenco `[{ c: intestazione, v: valore }]` **nell'ordine del
file**, celle vuote comprese (`v: ''`), fino a 80 colonne, intestazioni fino
a 80 caratteri (senza l'asterisco del modello) e valori fino a 1.000 (i
settori lunghi, 600 caratteri e piu', restano interi; i campi riconosciuti si
fermano a 300). `extra`, la mappa delle sole colonne non riconosciute, si
scrive come prima per chi la legge gia'. `datiFile` **non torna** nell'elenco
della finestra degli inviti: su undicimila aziende peserebbe piu' di tutto il
resto. Cambiando la PEC a mano la scheda cambia identificativo, e `datiFile`
ed `extra` vanno con lei.

Quando un'azienda si registra con il suo **codice invito**, quelle colonne
passano sulla scheda dell'iscritto (`datiInvito`, stessa forma: lo copia
`api/iscrizione-nuova.js` leggendo la scheda indicata dal codice) e
`/api/iscrizioni` le restituisce, cosi' l'elenco degli iscritti le mostra
come colonne in piu' senza interrogare l'elenco delle aziende riga per riga.
Per le aziende caricate prima di `datiFile` l'elenco si ricostruisce dai
campi riconosciuti non vuoti e dalle colonne di `extra` in ordine alfabetico
(`lib/dati-file-azienda.js`, `datiFileDi`). Se la lettura non riesce,
l'iscrizione passa lo stesso. Il modulo e' a parte, senza dipendenze, perche'
l'endpoint pubblico dell'iscrizione non deve caricare `lib/aziende-invito.js`
(vedi "Il modulo si carica solo quando serve").

Le prove: `node prove/aziende-invito.prove.js` carica un CSV con le diciotto
intestazioni esatte del file lombardo (celle vuote, un settore di 630
caratteri, partite IVA con lo zero davanti, un utile negativo) e il modello
di sempre; `node prove/iscrizione-verificata.prove.js` copre la copia in
`datiInvito`, anche per le schede caricate prima.


## Codici di invito: il filo fra le due tabelle

Ogni azienda invitata riceve, dentro il messaggio, un codice di **5 caratteri**
riservato a lei. Lo scrive nel modulo di registrazione, e da quel momento le
due tabelle si parlano: nell'elenco delle aziende si vede chi si e' registrato,
nell'elenco degli iscritti si vede chi e' arrivato perche' era stato scelto.
Senza il codice le due liste restano estranee, e l'unico modo di incrociarle e'
confrontare i nomi a occhio, che con "Alfa S.r.l." e "ALFA SRL" non funziona.

**L'alfabeto e' quello di Crockford**, senza `I`, `L`, `O`, `U`: le prime tre
si confondono con `1` e `0` quando il codice viene letto al telefono o
ricopiato da una stampa. In lettura `I` e `L` diventano `1` e `O` diventa `0`,
cosi' chi trascrive male viene comunque riconosciuto invece di ricevere un
"codice non valido" che non sa come correggere.

L'unicita' non e' affidata alla fortuna: **il codice e' l'identificativo del
documento** in `codiciInvito`, e `create()` fallisce se esiste gia' (su 20.000
sorteggi di prova gli scontri sono stati 5, quindi il caso si presenta davvero).

Regole che valgono la pena di essere ricordate:

- **Il codice nasce PRIMA che il messaggio parta.** Se partisse la mail e poi
  fallisse la scrittura, l'azienda avrebbe in mano un codice che qui non
  risulta, e al momento di registrarsi si sentirebbe dire di no.
- **Un secondo invito ripete lo stesso codice**, non ne crea un altro:
  altrimenti quello ricevuto per primo smetterebbe di valere in silenzio.
- **Il codice non si consuma al primo uso, ma ha un tetto.** Un'azienda
  selezionata puo' mandare due persone; si contano gli usi e si ricorda il
  primo. Agli eventi con le iscrizioni verificate (Milano 2027,
  `lib/iscrizione-verificata.js`) un codice ammette **al massimo due
  iscrizioni attive** (`MAX_PER_CODICE`): la terza viene respinta, e lo dice
  la PEC di invito. Un'iscrizione annullata libera il posto; chi ha annullato
  lo riprende solo se e' ancora libero. Agli altri eventi il tetto non c'e'.
- **Nel modulo pubblico e' facoltativo**, perche' la pagina resta aperta a
  tutti. Ma se viene scritto dev'essere uno di quelli spediti davvero: un
  codice inventato che passasse renderebbe "azienda selezionata" un'etichetta
  che chiunque puo' mettersi da solo.
- **Un codice di un altro evento non vale.** Il modulo pubblico conosce
  l'evento solo per nome, quindi la pagina di iscrizione viaggia insieme al
  codice e si confronta con quella. I codici spediti prima di questa regola
  continuano a valere.
- La verifica dal modulo passa per l'azione `verifica-codice`, che ricade
  **sotto il limite per indirizzo IP** come tutti i moduli aperti: e' cio' che
  rende impraticabile provare codici a tappeto.

Quando qualcuno si registra con un codice, la scheda dell'iscritto porta
`invitoCodice`, `invitoAzienda`, `invitoScheda`, `selezionata` e le colonne
del file da cui era stata caricata l'azienda (`datiInvito`, vedi "Il modello
per il caricamento delle aziende"), e la scheda dell'azienda passa a
`iscritta` con l'elenco di chi si e' registrato. Se questa parte non riesce,
**l'iscrizione resta valida**: e' informazione di servizio, non una condizione.
Agli eventi con le iscrizioni verificate (Milano 2027), dove l'azienda della
scheda e' quella del codice, da `/completa_iscrizione/` non si cambia
(`aziendaBloccata`).

## Diretta degli eventi (`/api/diretta-*`)

Quattro funzioni e le loro librerie (`api/diretta-*.js`, `lib/diretta-*.js`)
servono la nuova area `/diretta/`: accesso dei partecipanti con la propria
**email** e la password generata dal servizio (nessun nome utente), gestione,
stato pubblico "in onda" e un lavoro programmato ogni 5
minuti (`/api/diretta-cron`: `maxDuration` 300 s, budget 240 s, lucchetto
330 s). Usano un progetto Firebase **separato** (`ngb-eventi`) con la sua
chiave, `DIRETTA_FIREBASE_SERVICE_ACCOUNT`, e un'app firebase-admin con nome
proprio: non toccano l'app e i dati di queste funzioni, e le funzioni esistenti
non sono cambiate. Condividono solo le variabili `SMTP_*` (Brevo),
`APP_BASE_URL`, `ALLOWED_ORIGIN`, `CRON_SECRET` e `BREVO_API_KEY`, e
`FIREBASE_SERVICE_ACCOUNT` **in sola lettura** per la riconciliazione (qui
sotto). Tutto il resto (variabili nuove, passi di configurazione, prove, stime)
sta in [`diretta/README.md`](../diretta/README.md).

L'unico punto di contatto con le altre funzioni e' in `api/iscrizione-nuova.js`:
per un'iscrizione `online` con email, **dopo** aver salvato la scheda e mandato
la conferma, chiama `lib/diretta-iscrizione.js` (`dalModulo`, dentro un
try/catch). Se sull'evento della diretta con la stessa pagina il gestore ha
acceso "Invia subito la password a chi si iscrive dal modulo del sito"
(`iscrizioniAutomatiche`), la persona riceve subito le credenziali di
quell'evento, con la password e il collegamento alla sua diretta (ogni evento
ha i suoi partecipanti: chi ha gia' un account per un altro evento ne riceve uno
nuovo per questo, e quello dell'altro evento non si tocca). Se la diretta non e'
configurata non succede niente. Su Vercel la risposta del modulo non aspetta
mai il lavoro della diretta (finisce dopo, con `waitUntil`): cosi' risponde
nello stesso tempo per un indirizzo nuovo e per uno gia' iscritto. Il modulo
passa anche l'IP del visitatore, per i limiti del modulo pubblico che la
diretta tiene nel suo progetto (per rete e all'ora: vedi
`DIRETTA_MODULO_RETE_ORA` e `DIRETTA_MODULO_ORA` in `diretta/README.md`).
La conferma del sito per chi si iscrive `online` (`lib/mail-ngb.js`,
`confermaSito`) dice che la password arrivera' con un'email a parte, senza
date, e ricorda di guardare nello Spam.

**Se la diretta non risponde.** La scheda del sito si salva prima di chiamare
la diretta, quindi un intoppo della diretta non perde niente: il modulo di
Napoli ripete da solo la chiamata a `api/iscrizione-nuova` (tre tentativi, dopo
circa 3 e 10 secondi, solo per errori di rete, 5xx e 429; il foglio Google non
cambia), e ogni 5 minuti `/api/diretta-cron` fa la **riconciliazione**
(`lib/diretta-riconcilia.js`): per gli eventi con l'interruttore acceso rilegge
le schede `online`, non annullate, arrivate da quando e' acceso, e da' account
e password a chi il modulo non ha raggiunto (stessi limiti del modulo; chi e'
gia' iscritto non riceve niente). Le schede le legge `lib/sito-iscrizioni.js`,
l'unico file che apre il progetto dello studio per la diretta: in **sola
lettura**, con la chiave `FIREBASE_SERVICE_ACCOUNT`, un'app firebase-admin con
nome proprio (`sito-lettura`, non quella predefinita di queste funzioni) e una
sola query su `iscrizioni` (un filtro di intervallo su `ricevuto`: indice
automatico). Senza la chiave, o se la lettura fallisce, la riconciliazione
salta e il resto del cron va avanti.

**Annullare dal sito.** Nel flusso `completa-salva` (il collegamento della
conferma), quando un posto `online` passa da attivo ad annullato
(l'intestatario, o un altro posto dell'ordine con la sua email),
`api/iscrizione-nuova.js` chiama `lib/diretta-iscrizione.js` (`dalSito`, dentro
un try/catch, senza far aspettare la risposta su Vercel): la persona esce
dall'evento della diretta (credenziali non ancora partite cancellate, una riga
"da verificare" per il gestore). Non succede se la stessa persona ha un'altra
scheda `online` attiva per la stessa pagina (si era iscritta due volte). Quando
l'annullamento si toglie, la persona rientra (con l'interruttore acceso) o
diventa una riga "da verificare" (con l'interruttore spento).
