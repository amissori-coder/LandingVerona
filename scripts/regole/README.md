# Prove delle regole del database

Le regole di sicurezza di Firestore (`area-riservata/firestore.rules`) decidono
chi legge e chi scrive che cosa nel database dell'area riservata. Qui si provano
sull'**emulatore** di Firebase, senza toccare il database vero e senza chiavi:
per ogni tipo di utente (amministratore, vice, responsabile qualita',
procuratore, coordinatore, marketing, ruolo su misura, revisore, collaboratori,
invitati al sondaggio, utente disabilitato, collaboratore esterno del Radar
Bandi, sconosciuto, senza accesso) si tentano una sessantina di operazioni e si
guarda se passano.

```
cd scripts/regole
npm install
npm run prova
```

Serve Java (lo usa l'emulatore). GitHub esegue la stessa prova a ogni modifica
delle regole: `.github/workflows/prova-regole.yml`.

## Che cosa controlla

1. **La guida e il file dicono la stessa cosa.** Le regole sono scritte in due
   posti: `area-riservata/firestore.rules` (il testo da incollare in console) e
   la guida `area-riservata/FIREBASE-SETUP.md`, che le spiega. Devono essere
   uguali.
2. **Il Revisore.** A chi ha il ruolo `revisore`, e al suo collaboratore, il
   database non consegna nessun archivio ne' l'elenco degli utenti, e non gli
   lascia scrivere nulla: i suoi dati glieli prepara il servizio email
   (`email-service/lib/revisore.js`), che gli passa solo quelli dei suoi
   incarichi. Gli restano la propria scheda utente, la definizione dei ruoli, i
   modelli e i messaggi privati.
3. **Il collaboratore esterno del Radar Bandi.** Ha un accesso (email e
   password) e una riga nell'elenco degli esterni tenuto dal servizio
   (`radarEsterni`), ma non e' un utente dell'area: il database non gli da' e
   non gli lascia scrivere **niente**, nemmeno la sua stessa riga. Le richieste
   gliele porge il servizio (`email-service/api/radar-bandi.js`). E le raccolte
   del Radar Bandi (le richieste, l'elenco degli esterni, i diari dei messaggi
   con i clienti) dal browser non le legge e non le scrive nessuno,
   amministratore compreso.
4. **Tutti gli altri.** Ogni operazione di ogni ruolo deve dare l'esito scritto
   in `attesi.json`: e' una fotografia di 1.062 esiti. Se una modifica alle
   regole ne cambia anche uno solo, la prova si ferma e dice quale.

## La prova nel browser

`npm run prova-area` (prima, una volta: `npx playwright install chromium`) mette
insieme i pezzi veri: l'area riservata aperta in un browser, il servizio email
(`email-service/api`, con la posta finta) e il database di prova con le regole.
Controlla che:

- sullo stesso computer, dopo l'amministratore, un **revisore** si ritrovi nel
  browser solo i suoi incarichi (a video e in memoria), che leggendo il database
  da se' venga respinto, e che quello che scrive (l'accesso nel registro, una
  richiesta di correzione con la sua email) passi dal servizio;
- lo stesso valga per il collaboratore di un revisore, e che un equity partner
  entrato come revisore usi "Nuovi accessi" con l'elenco preparato dal servizio;
- chi non e' revisore lavori come prima;
- la **Prova la protezione** dell'amministratore dica "protezione attiva" con le
  regole vere e "protezione NON attiva" con regole a cui e' stata tolta la riga
  che tiene fuori il revisore;
- le altre porte del servizio (email libere, sblocco) lo tengano nel suo
  perimetro.

## Il Radar Bandi, dall'inizio alla fine

`npm run prova-radar` usa gli stessi pezzi (area riservata, servizio email con la
posta finta, database di prova con le regole) e in piu' le pagine pubbliche
`/bandi/radar/` e `/bandi/newsletter/`. Di finto, oltre alla posta, c'e' solo
Cloudflare: la casella "non sono un robot" e la sua verifica rispondono dalla
prova, ma il controllo del servizio e' acceso e un gettone sbagliato viene
respinto. Segue una richiesta per tutta la sua strada:

- l'amministratore prepara la newsletter dalla scheda "Radar Bandi" e se ne
  manda una prova: nella mail c'e' il pulsante che porta al questionario;
- il cliente apre quel collegamento: ogni campo ha sotto la sua descrizione, e
  la newsletter dei bandi e' un consenso a parte, non spuntato. Compila e invia:
  la richiesta e' in archivio con risposte, recapiti, consenso e provenienza, e
  con il consenso alla newsletter scritto a parte (quando, e su quale testo);
- partono l'avviso **solo a chi smista le richieste** (qui l'amministratore
  dello studio di prova, con `RADAR_SMISTA`; agli altri referenti dei bandi non
  arriva niente), la ricevuta al cliente e la conferma dell'iscrizione alla
  newsletter dei bandi, che il cliente conferma dal suo collegamento;
- nell'area l'amministratore vede la richiesta segnata **"Da smistare"**, la
  prende in carico, scrive una nota e abilita una collega: finche' lui non
  decide, la collega non la vede e non la cambia. Poi la **condivide** (con una
  conferma che dice a chi parte la mail): solo adesso la mail della richiesta
  arriva agli altri referenti. La collega la lavora ma non la elimina; chi non
  e' abilitato non la vede; nessuno legge o cambia le richieste dal database
  scavalcando il servizio, e nessuno si abilita da se';
- le **richieste riservate** e il **confronto con i bandi**: l'amministratore fa
  partire il confronto ("Confronta adesso") e il bando riconducibile alla
  richiesta viene segnalato per email ai referenti; poi riserva la richiesta a
  se' e la collega abilitata non la vede piu' (ne' dal servizio, ne' nell'area)
  e non la cambia; il giorno dopo esce un bando nuovo e il lavoro programmato
  (che parte solo con il suo segreto) avvisa **solo lui**; nella scheda ci sono
  i bandi con il collegamento al sito; condivisa di nuovo, la richiesta torna di
  tutti (senza una seconda mail della richiesta) e il bando che aveva saputo
  solo lui arriva, al giro dopo, anche agli altri referenti, una volta sola.
  I bandi "pubblicati" sono un file di prova, non quelli veri del sito;
- i **collaboratori esterni**: l'amministratore ne aggiunge uno da "Gestisci
  accessi" (un indirizzo che e' gia' un utente dell'area viene rifiutato). Non
  diventa un utente: gli arriva la mail per impostare la password, e un accesso
  che qualcun altro si fosse creato prima con il suo indirizzo smette di valere
  (password azzerata, sessione chiusa). La imposta dalla pagina vera, entra e
  nel menu ha **solo** il Radar Bandi, anche
  ricaricando la pagina con un'altra sezione nell'indirizzo. Lavora la
  richiesta (il suo nome resta nella storia), ma dal database non legge e non
  scrive niente, le altre dodici porte del servizio gli rispondono 403, non
  elimina e non gestisce gli accessi; una richiesta che l'amministratore
  riserva a se' non la vede. Sospeso, alla prima lettura torna alla
  schermata di accesso e non rientra; riattivato rientra; tolto, e' fuori;
- il **diario dei messaggi**: l'amministratore scrive al cliente dalla scheda
  della richiesta, e al cliente parte una mail che lo avvisa, senza il testo
  del messaggio e senza l'indirizzo di chi ha scritto. Il cliente apre il
  collegamento della mail sulla pagina vera (`/bandi/radar/diario/`) **senza
  accesso**, legge e risponde: la risposta arriva per email a chi ha scritto e
  nell'area la richiesta e' segnata "Risposta da leggere" finche' non si apre
  il diario. Un collaboratore esterno scrive anche lui (il cliente ne legge il
  nome, non l'indirizzo ne' la societa'), e da li' le risposte arrivano a tutti
  e due, ciascuno con una mail sua. La collega abilitata lo legge; chi non e'
  abilitato no. Una richiesta riservata la segue solo chi l'ha riservata,
  diario e avvisi compresi. Un collegamento sbagliato non apre e non dice
  perche'; l'amministratore lo rigenera (quello vecchio smette di aprire, il
  cliente se ne fa mandare uno nuovo dalla pagina, e solo al suo indirizzo);
  lo stesso messaggio spedito due volte resta una volta sola; dal database i
  diari non li legge nessuno; eliminata la richiesta, se ne va anche il diario;
- i freni del servizio: campo nascosto, modulo troppo veloce, gettone sbagliato
  o mancante, consenso mancante, tre richieste al giorno per indirizzo, troppe
  richieste ravvicinate dalla stessa rete.

Con `SCATTI=/una/cartella npm run prova-radar` la prova salva anche le schermate
dei collaboratori esterni (la finestra degli accessi e quello che vede
l'esterno) e del diario dei messaggi (nell'area e sulla pagina del cliente):
servono a guardarle, non a verificarle.

## Quando si cambiano le regole

1. Si modifica `area-riservata/firestore.rules` e si riporta lo stesso testo
   nella guida.
2. `npm run prova`: dice quali esiti sono cambiati.
3. Se il cambiamento e' voluto, `npm run aggiorna` rifa' la fotografia: il
   confronto di git su `attesi.json` mostra, riga per riga, che cosa e' cambiato
   e per chi. Va guardato prima di pubblicare.
4. Le regole provate qui sono quelle del repository: quelle in uso sono quelle
   **pubblicate nella console Firebase**. Dopo averle incollate si fa la prova
   vera dall'area riservata: Ruoli e permessi, scheda del ruolo Revisore,
   **Prova la protezione**.
