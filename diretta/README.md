# Diretta degli eventi (`/diretta/`)

Un'area riservata piccola e separata, che fa **una cosa sola**: chi è iscritto
a un evento online entra con **la sua email e la password** che riceve via email e vede la diretta di
quell'evento. Niente ruoli, niente menu, nessun legame con l'area riservata
dello studio (`area-riservata/`): progetto Firebase diverso, account diversi,
dati diversi.

| Indirizzo | Per chi | Che cosa |
|---|---|---|
| `/diretta/` | partecipanti | accesso, attesa con conto alla rovescia, diretta |
| `/diretta/reimposta.html` | partecipanti, gestori e relatori | nuova password dal collegamento ricevuto via email |
| `/diretta/gestione/` | gestori (elenco fisso di email) | eventi, caricamento dei partecipanti, email, regia, esportazione |
| `/diretta/relatore/` | relatori (partecipanti segnati come relatori) | le domande dei partecipanti, da segnare «Risposta data», e l'elenco di chi segue (§13) |

Il resto del sito porta alla diretta dalla **pagina di Napoli** (pulsante
"Diretta" nel menu e sezione "Segui la diretta") e dalla **home** (popup
"Diretta Napoli" nei giorni dell'evento).

---

## Indice

1. [Come è fatta](#1-come-è-fatta)
2. [Il progetto Firebase `ngb-eventi`](#2-il-progetto-firebase-ngb-eventi)
3. [Le variabili su Vercel](#3-le-variabili-su-vercel)
4. [Brevo](#4-brevo)
5. [Il video: il player di Azoto](#5-il-video-il-player-di-azoto)
6. [Come si usa: dalla settimana prima al giorno dopo](#6-come-si-usa-dalla-settimana-prima-al-giorno-dopo)
7. [L'email come accesso, doppioni, password](#7-lemail-come-accesso-doppioni-password)
8. [Sicurezza: cosa è protetto e come](#8-sicurezza-cosa-è-protetto-e-come)
9. [Tenuta con 1000 persone: stime e piani](#9-tenuta-con-1000-persone-stime-e-piani)
10. [Le prove](#10-le-prove)
11. [Cambiare piattaforma video](#11-cambiare-piattaforma-video)
12. [Cosa devi fare tu](#12-cosa-devi-fare-tu)
13. [Le domande al relatore e il video su YouTube](#13-le-domande-al-relatore-e-il-video-su-youtube)

---

## 1. Come è fatta

```
 browser del partecipante                     Vercel (email-service/)                 Firebase "ngb-eventi"
 ─────────────────────────                    ──────────────────────────              ─────────────────────
 /diretta/  ── email + password ────────▶  api/diretta-accesso  ── verifica ──▶  Authentication
            ◀── token personale ─────────                       ◀──────────────
            ── accesso con il token ───────────────────────────────────────▶  Authentication
            ── UNA lettura in ascolto: eventi/{idEvento} ───────────────────▶  Firestore (regole)
            ── un segnale di presenza al minuto ────────────────────────────▶  Firestore (regole)
            ── video ───────────────────────────────▶  Azoto: il suo player in un iframe (A)
                                                        o il flusso .m3u8 (B), dalla sua CDN

 /diretta/gestione/ ── token del gestore ──▶ api/diretta-gestione ─────────────▶  Firestore + Auth
                                            api/diretta-cron (ogni 5 min) ─ email ─▶ Brevo
 sito (home, Napoli) ── stato in onda ────▶ api/diretta-stato (cache CDN 30 s) ─▶  Firestore (1 lettura ogni 30 s)
```

**File del sito** (statici, GitHub Pages):

| File | Che cosa fa |
|---|---|
| `diretta/index.html`, `diretta.css`, `diretta.js` | la pagina dei partecipanti |
| `diretta/player-azoto.js` | **modalità A**: il player di Azoto in un iframe costruito dal nostro codice (solo indirizzi di `cdn.azotosolutions.com`), usato da pagina e regia (vedi [§5](#5-il-video-il-player-di-azoto)) |
| `diretta/player-webtv.js` | **modalità B**: il nostro `<video>` per il flusso diretto **HLS** (e DASH), usato da pagina e regia |
| `diretta/sorgente-video.js` | che cosa è quello che si incolla (codice o indirizzo del player Azoto, flusso HLS o DASH), gli indirizzi ammessi (`HOST_AZOTO`) e perché un link è rifiutato: **una sola** regola per gestione, pagina e servizio |
| `diretta/hls.min.js`, `diretta/dash.all.min.js` | hls.js 1.7.3 "light" (Apache 2.0) e dash.js 5.2.1 (BSD), versioni fissate e salvate nel sito (licenze accanto); si scaricano solo in modalità B |
| `diretta/config.js` | configurazione web del progetto Firebase, indirizzo del servizio e del modulo di iscrizione (`iscrizione`, il collegamento di "Non sei ancora iscritto? Iscriviti qui.") |
| `diretta/reimposta.html` | scelta della nuova password |
| `diretta/gestione/` | la pagina dei gestori |
| `diretta/relatore/` | la pagina dei relatori: le domande dei partecipanti e l'elenco di chi segue (§13) |
| `diretta/firebase/` | regole e indici di Firestore, `firebase.json` |
| `diretta/prove/` | prove automatiche (emulatori, Playwright, carico) |
| `assets/diretta-stato.js` | legge "in onda sì/no" con la cache, per popup e pulsante |
| `assets/diretta-popup.js` | il popup "Diretta Napoli" della home |

**La cache dei file.** GitHub Pages fa tenere i file ai browser per 10 minuti,
e non si può cambiare. Quando modifichi un file di `diretta/`, cambia il `?v=`
nei collegamenti delle pagine che lo caricano (`index.html`, `reimposta.html`,
`gestione/index.html`), così nessuno si ritrova con file di versioni diverse.
Le modifiche ad `assets/diretta-stato.js` (date e orari di `EVENTO`) arrivano
ai visitatori entro 10 minuti.

**Funzioni nuove del servizio** (`email-service/`, stesso progetto Vercel di
sempre, nomi che cominciano con `diretta-`; delle funzioni esistenti sono
cambiati solo `vercel.json`, che elenca il nuovo lavoro programmato, e
`api/iscrizione-nuova.js`, il modulo di iscrizione del sito: dopo aver
registrato l'iscrizione come sempre, se l'interruttore dell'evento è acceso
crea l'account della diretta e manda la password, e dal collegamento della
conferma chi annulla un posto online esce dall'evento della diretta, §7; se
la diretta non è configurata o qualcosa va storto, l'iscrizione del sito resta
com'era. In più `lib/sito-iscrizioni.js`, l'unico file che legge, **solo in
lettura**, le schede del modulo nel progetto dello studio, per la
riconciliazione del lavoro programmato, §7, e per «Stampa il riepilogo» della
scheda *Ascolti*, §6.7):

| Funzione | Chi la chiama | Che cosa fa |
|---|---|---|
| `api/diretta-accesso` | pagina della diretta | accesso, blocco dei tentativi, password dimenticata, attivazione dei gestori |
| `api/diretta-gestione` | pagina di gestione | eventi, caricamento, partecipanti, email (anche le email programmate, `lib/diretta-programmate.js`, §6.9), regia (anche «Torna alla fase iniziale», `lib/diretta-azzera.js`, §6.8), esportazione |
| `api/diretta-stato` | home e pagina di Napoli | "in onda sì/no", pubblico, con cache |
| `api/diretta-domande` | pagina della diretta e pagina del relatore | le domande al relatore: il partecipante le manda e rilegge le sue, il relatore le legge, le segna e vede i partecipanti (`lib/diretta-domande.js`, §13) |
| `api/diretta-sondaggio` | pagina `/diretta/sondaggio/` (dai pulsanti dell'email dopo l'evento) | il sondaggio di gradimento e la richiesta di un incontro B2B in videocall, con il collegamento personale firmato (`lib/diretta-dopo.js`, §6.10) |
| `api/diretta-cron` | Vercel, ogni 5 minuti | riconciliazione delle iscrizioni dal modulo del sito, coda delle email, promemoria, email dopo l'evento, pulizie |
| `api/diretta-ascolti` | Vercel, ogni minuto | la fotografia di chi guarda, per la scheda *Ascolti* (§6.7): per ogni evento in finestra, chi ha la pagina aperta in quel minuto |
| `lib/diretta-*.js` | le funzioni qui sopra | logica, email, password, collegamento a Firebase |
| `lib/sito-iscrizioni.js` | la riconciliazione (`lib/diretta-riconcilia.js`) e la stampa degli ascolti (`lib/diretta-ascolti.js`, `iscrizioniCollegati`) | legge **in sola lettura** le schede del modulo nel progetto dello studio (la sua chiave, un'app firebase-admin a parte, una sola raccolta, nessuna scrittura: lo controlla `separazione.prova.js`) |

**I dati** (Firestore del progetto `ngb-eventi`):

| Raccolta | Chi la legge | Contenuto |
|---|---|---|
| `eventi/{idEvento}` | i partecipanti di quell'evento, i gestori | titolo, data, orari, stato, programma; il tipo di player (Azoto o flusso diretto); l'indirizzo del player o il link del flusso (e quello di riserva, e quale dei due è in uso) **solo mentre è in onda**; con i link firmati è il link senza firma, che da solo non basta (quello firmato lo dà il servizio a ciascuno); **la differita**: `differita` (sì o no) e, solo a evento terminato e in modalità differita, `differitaId` (il player del video, di Mux, di Castr o youtube-nocookie, §6.11) |
| `partecipanti/{uid}` | solo la persona stessa | nome, cognome, email, azienda, eventi, da dove arriva (import o modulo del sito), stato delle email, ultimo accesso, quando ha chiesto «Password dimenticata?» (resetInviato), quando ha annullato dal sito l'iscrizione a un evento (annullatoDalSito) |
| `indirizzi/{email}` | solo il server | → uid: garantisce che un'email abbia un solo account |
| `sessioni/{uid}` | solo il server | account attivo o disattivato, dispositivo ammesso, gli eventi appena tolti (eventiTolti: le regole li chiudono subito, anche al token di prima) |
| `eventiRiservati/{idEvento}` | solo il server | il tipo di player, l'indirizzo del player Azoto (solo l'indirizzo, mai il codice incollato), il link del flusso e quello di riserva; la chiave segreta dei link firmati; l'interruttore delle iscrizioni dal modulo e da quando è acceso |
| `eventiDifferita/{idEvento}` | solo il server (la gestione la vede e la cambia con il servizio) | la differita: il video (salvato come player di Mux, di Castr o youtube-nocookie) e la modalità (webinar o differita), con l'ora dell'ultimo cambio (§6.11) |
| `presenze/{idEvento}_{uid}` | solo il server (scritta dal partecipante con regole strette) | primo e ultimo segnale, minuti collegati durante la diretta, collegamenti |
| `accessi/{auto}` | solo il server | un documento per ogni accesso riuscito |
| `daVerificare/{impronta}` | solo il server (la gestione li vede con il servizio) | quello che arriva dal sito e che il gestore deve vedere: le iscrizioni dal modulo che la diretta non ha potuto iscrivere da sola (email di un'altra persona, email non accettata), le iscrizioni annullate dal sito, quelle riattivate a interruttore spento; evento, nome, cognome, email, motivo, quando, quante volte, vista o no. Segnate come viste **restano** (escono solo dall'elenco) |
| `riconciliazioni/{idEvento}` | solo il server | fino a dove è arrivata la riconciliazione delle iscrizioni dal modulo: l'istante dell'ultima scheda letta (e le impronte, non gli indirizzi, delle schede di quello stesso istante), da quando è acceso l'interruttore, i numeri dell'ultimo giro |
| `domande/{auto}` | solo il server (relatore e regia le vedono con il servizio) | le domande al relatore: evento, chi l'ha scritta (uid, nome, cognome, azienda, email copiati dal profilo), testo, quando, «Risposta data» (sì o no, quando, chi l'ha segnata) (§13) |
| `relatoriEventi/{idEvento}` | solo il server | i partecipanti dell'evento segnati come relatori (gli uid; scheda Partecipanti, «Segna come relatore»), chi li ha segnati e quando; lo stesso segno è nel profilo della persona (`partecipanti/{uid}.relatoreDi`), perché la diretta la porti alla pagina del relatore |
| `tentativi*`, `limiti`, `code`, `contatori`, `stato`, `gestoriAccount` | solo il server | protezioni, coda delle email, cache |

Le prime tre sono quelle chieste; le altre esistono perché qualcosa (un
limite, una garanzia, una protezione) ha bisogno di un posto dove il browser
non può arrivare.

---

## 2. Il progetto Firebase `ngb-eventi`

Un progetto **nuovo e dedicato**. È questo che rende impossibile, per
costruzione, che un partecipante entri nell'area riservata dello studio o
viceversa: i token di un progetto non valgono nell'altro (c'è una prova che lo
dimostra, [§10](#10-le-prove)), e nemmeno per sbaglio le funzioni della diretta
possono scrivere nel progetto dello studio (si rifiutano di partire se la chiave
di servizio non è di `ngb-eventi`, o se è la stessa dell'area riservata).

### 2.1 Quale piano: **Blaze** (a consumo), con un avviso di spesa

Il piano gratuito **Spark non basta**, e non di poco. Il segnale di presenza
(una scrittura al minuto per persona, chiesto per il contatore e per gli
attestati) da solo fa 1000 × 60 = 60.000 scritture all'ora: Spark ne concede
**20.000 al giorno** e le finirebbe dopo **circa 20 minuti di diretta**. Quando
la quota finisce, Firestore rifiuta **tutto**, accessi compresi, fino alla
mezzanotte del Pacifico (le 9.00 di Roma). I conti completi sono in
[§9](#9-tenuta-con-1000-persone-stime-e-piani): su Blaze una diretta di 3 ore
costa **meno di 1 $** e la giornata intera di Napoli **circa 1,2 $** (poco più
di 1 €): la quota gratuita giornaliera resta, si paga solo quello che la supera.

Blaze non ha un tetto di spesa: per questo si imposta un **avviso di budget**
(passo 3 qui sotto).

### 2.2 I passi

1. **Crea il progetto.** <https://console.firebase.google.com> → *Aggiungi
   progetto* → nome `ngb-eventi`. Google Analytics: non serve (disattivalo).
   Annota l'**ID del progetto** che la console mostra: se `ngb-eventi` è già
   preso da qualcun altro nel mondo, sarà qualcosa come `ngb-eventi-1a2b3`, e
   quell'ID va usato ovunque qui sotto al posto di `ngb-eventi`.
2. **Passa a Blaze.** In basso a sinistra *Spark* → *Esegui l'upgrade* →
   *Blaze*, collega un account di fatturazione (carta dello studio).
3. **Avviso di budget.** <https://console.cloud.google.com/billing> → il conto
   di fatturazione → *Budget e avvisi* → *Crea budget*: progetto `ngb-eventi`,
   importo **10 €**, avvisi al 50 %, 90 % e 100 %, email agli amministratori
   del conto.
4. **Firestore.** *Build* → *Firestore Database* → *Crea database*: database
   `(default)`, modalità **Native**, posizione **`eur3 (Europe)`** (oppure
   `europe-west8`, Milano). *La posizione non si può cambiare dopo.* Parti in
   modalità produzione: le regole vere si pubblicano al passo 7.
5. **Authentication.** *Build* → *Authentication* → *Inizia* → *Metodo di
   accesso* → attiva **Email/password** (solo il primo interruttore, non il
   "collegamento via email").
   Poi *Impostazioni*:
   - *Azioni utente*: **togli** "Abilita la creazione (registrazione)" e
     "Abilita l'eliminazione". Gli account li crea solo il nostro servizio; così
     nessuno può registrarsi da solo con la chiave pubblica. (Se la voce non
     compare, prima *Esegui l'upgrade a Firebase Authentication with Identity
     Platform*: su Blaze è gratuito fino a 50.000 utenti attivi al mese.)
   - *Protezione contro l'enumerazione delle email*: **attiva** (è la
     predefinita nei progetti nuovi).
   - *Domini autorizzati*: aggiungi `nextgenerationbusiness.it`.
6. **L'app web e `config.js`.** *Impostazioni progetto* (ingranaggio) →
   *Generali* → *Le tue app* → icona `</>` → nome `diretta` (niente Hosting).
   Copia **tutti** i valori di `firebaseConfig` in `diretta/config.js`, al
   posto di `DA_COMPILARE` (e correggi `authDomain`, `projectId`,
   `storageBucket` se l'ID del progetto è diverso). Finché ci sono
   `DA_COMPILARE` la pagina dice "Diretta non ancora configurata".
   Nello stesso file compila **`assistenza.email` e `assistenza.telefono`**
   con gli stessi valori di `DIRETTA_ASSISTENZA_EMAIL` e
   `DIRETTA_ASSISTENZA_TELEFONO` (§3): le variabili di Vercel valgono per le
   email, `config.js` per le pagine. Senza, le pagine mostrano solo
   `info@nextgenerationbusiness.it`.
7. **Regole e indici.** Dal computer, nella cartella `diretta/firebase/`:
   ```bash
   npx firebase-tools login
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project ngb-eventi
   ```
   In alternativa, dalla console: *Firestore* → *Regole* → incolla
   `diretta/firebase/firestore.rules` → *Pubblica*; e *Indici* → *Composito* →
   crea i due indici di `diretta/firebase/firestore.indexes.json`
   (`presenze`: `idEvento` crescente + `ultimo` crescente; `accessi`:
   `idEvento` crescente + `quando` crescente).
   **Aspetta** che gli indici risultino *Attivato*: senza, il contatore dei
   collegati e l'esportazione degli accessi falliscono (gli emulatori delle
   prove non se ne accorgono: vanno provati sul progetto vero, vedi [§12](#12-cosa-devi-fare-tu)).
8. **La chiave di servizio del server.** *Impostazioni progetto* → *Account di
   servizio* → *Genera nuova chiave privata* → scarica il JSON. **Non** va nel
   repository. Su Vercel va in `DIRETTA_FIREBASE_SERVICE_ACCOUNT`
   ([§3](#3-le-variabili-su-vercel)): il servizio accetta il JSON così com'è,
   ma se il campo *Value* non lo prende convertilo in una riga base64:
   ```bash
   base64 -w0 ngb-eventi-xxxx.json      # Linux
   base64 -i ngb-eventi-xxxx.json       # Mac
   ```
   Su Windows, da PowerShell (copia la riga negli appunti, pronta per Ctrl+V):
   ```powershell
   $f = Get-ChildItem "$env:USERPROFILE\Downloads\ngb-eventi-*.json" | Sort-Object LastWriteTime -Descending | Select-Object -First 1; [Convert]::ToBase64String([IO.File]::ReadAllBytes($f.FullName)) | Set-Clipboard; "Copiata: " + $f.Name
   ```
   È una chiave **diversa** da `FIREBASE_SERVICE_ACCOUNT` (quella dell'area
   riservata), che resta dov'è.
9. **La chiave API del server** (`DIRETTA_FIREBASE_API_KEY`). Il servizio
   verifica la password chiamando Google dal server. Crea una chiave
   **separata** da quella del browser: <https://console.cloud.google.com/apis/credentials>
   (progetto `ngb-eventi`) → *Crea credenziali* → *Chiave API*:
   - *Seleziona limitazioni dell'API* (o *Restrizioni API*): solo **Identity
     Toolkit API**, l'unica che il servizio chiama (`accounts:signInWithPassword`).
     Se non compare nell'elenco, manca il passo 5 (*Authentication* → *Inizia*);
   - *Restrizioni delle applicazioni*: **Nessuna** (le chiamate partono da Vercel, senza sito di provenienza);
   - niente service account collegato (serve solo per altre API di Google).

   E già che ci sei, limita la chiave del **browser** (quella di `config.js`):
   *Restrizioni delle applicazioni* → *Referrer HTTP* →
   `https://nextgenerationbusiness.it/*`.

---

## 3. Le variabili su Vercel

Progetto Vercel di sempre (`revilaw-email`, cartella `email-service`) →
*Settings* → *Environment Variables* → ambiente **Production**.

**Nuove, obbligatorie**

| Nome | Valore |
|---|---|
| `DIRETTA_FIREBASE_SERVICE_ACCOUNT` | la chiave di servizio di `ngb-eventi`: il JSON così com'è oppure in base64 (§2.2 passo 8) |
| `DIRETTA_FIREBASE_API_KEY` | la chiave API del server (§2.2 passo 9) |
| `DIRETTA_ADMIN_EMAILS` | le email dei gestori, separate da virgola: `a.missori@emvas.tax, altro@revilaw.it` |

**Nuove, facoltative**

| Nome | Predefinito | A che serve |
|---|---|---|
| `DIRETTA_PROGETTO_ATTESO` | `ngb-eventi` | l'ID del progetto, se è diverso (§2.2 passo 1): la chiave di servizio deve essere di quel progetto |
| `DIRETTA_ASSISTENZA_EMAIL` | `info@nextgenerationbusiness.it` | il contatto per l'assistenza nelle email (anche Reply-To) |
| `DIRETTA_ASSISTENZA_TELEFONO` | *(vuoto)* | un numero di telefono per l'assistenza, se c'è (nelle email; per le pagine scrivilo anche in `diretta/config.js`) |
| `DIRETTA_DOMINIO_TECNICO` | `utenti.diretta.nextgenerationbusiness.it` | il dominio delle email tecniche (non riceve posta, non va creato) |
| `DIRETTA_MAX_LOTTO` | `40` | quante email per giro della coda |
| `DIRETTA_CONCORRENZA` | `4` | quante email in parallelo dentro un giro |
| `DIRETTA_PAUSA_MS` | `300` | pausa fra un gruppo di email e il successivo |
| `DIRETTA_MAX_GIORNO` | `0` (nessun tetto) | tetto di email della diretta al giorno: impostalo se il piano Brevo ha un limite giornaliero (§4) |
| `DIRETTA_AUTH_AL_SECONDO` | `8` | quante modifiche agli account Firebase al secondo (creazione, nuove password): tiene lontani i limiti di Google; non serve cambiarlo |
| `DIRETTA_TETTO_IP` | `300` | quante password sbagliate ogni quarto d'ora dalla stessa rete (stesso IP; per IPv6 la stessa /64) prima che tutta la rete aspetti da 5 a 15 minuti (§8). Era 40 fino a Napoli: con una sede aziendale da centinaia di persone dietro un solo IP, 40 errori arrivano in pochi minuti e fermano anche chi ha la password giusta. Si cambia anche il giorno dell'evento, senza rilascio (§12.1) |
| `DIRETTA_MODULO_PERCENTO` | `60` | la parte del tetto giornaliero (`DIRETTA_MAX_GIORNO`) che possono usare le password fatte partire dal modulo pubblico del sito: oltre, restano in coda e partono il giorno dopo; il resto è del gestore (credenziali, promemoria) e delle reimpostazioni (che si fermano all'80 %). Senza tetto giornaliero non conta (§4) |
| `DIRETTA_PROMEMORIA_PERCENTO` | `70` | la parte del tetto giornaliero (`DIRETTA_MAX_GIORNO`) che possono usare i promemoria in più programmati dalla scheda *Email* (§6.9): chi non ci sta lo riceve il giorno dopo, se l'evento non è finito; il resto resta alle credenziali e a «Password dimenticata?». Senza tetto giornaliero non conta |
| `DIRETTA_MODULO_RETE_ORA` | `50` | quante iscrizioni dal modulo del sito all'ora fanno partire la password da sole, contate quando la persona conferma il suo indirizzo, dalla stessa rete di chi clicca (stesso IP; per IPv6 la stessa /64): oltre, la password la mandi tu (§7). Era 10 fino a Napoli: alzato per il webinar da 2.000 (§12.1) |
| `DIRETTA_MODULO_ORA` | `300` | quante iscrizioni dal modulo del sito all'ora, in tutto, fanno partire la password da sole al clic sulla conferma (7.200 al giorno al massimo): oltre, come sopra. `0` = nessuna password parte da sola. Vale anche per la riconciliazione, che oltre questo limite aspetta l'ora dopo (§7). Era 60 fino a Napoli: alzato per il webinar da 2.000 (§12.1) |
| `DIRETTA_RICONCILIA_ATTESA_MS` | `120000` | quanto aspetta la riconciliazione (§7) prima di rileggere una scheda del modulo appena arrivata: nel frattempo la sta lavorando il modulo. Non serve cambiarlo |

**Già presenti, riusate così come sono**: `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`, `APP_BASE_URL`,
`ALLOWED_ORIGIN`, `CRON_SECRET`, `BREVO_API_KEY` (quest'ultima serve per
vedere le email **respinte**, §4) e `FIREBASE_SERVICE_ACCOUNT`, la chiave del
progetto dello studio che usano già il modulo del sito e l'area riservata: la
diretta la usa **solo per leggere** le schede del modulo, nella
riconciliazione (§7) e nella stampa degli ascolti (§6.7), da un file a parte
(`lib/sito-iscrizioni.js`) e con un'app firebase-admin sua. Senza, la
riconciliazione salta, la stampa degli ascolti esce senza i dati
dell'iscrizione (e lo dice) e il resto funziona come prima.

**Solo per le prove in locale** (non vanno mai messe su Vercel, e comunque
funzionano solo con gli emulatori): `DIRETTA_EMULATORE`, `DIRETTA_PROGETTO`,
`DIRETTA_POSTA_FINTA` (la posta diventa un file in `diretta/prove/risultati/`),
`DIRETTA_POSTA_RIFIUTA`, `DIRETTA_POSTA_ERRORE_ACCOUNT`,
`DIRETTA_POSTA_ERRORE_MESSAGGIO`, `DIRETTA_POSTA_INCERTA`,
`DIRETTA_POSTA_RITARDO_MS`, `DIRETTA_BREVO_API`.

**Il lavoro programmato** `api/diretta-cron` gira ogni 5 minuti (è in
`email-service/vercel.json`): `maxDuration` 300 s, budget interno 240 s (di
cui al massimo 60 s per la riconciliazione), lucchetto 330 s (le chiamate a
mano dalla gestione: 40 s e 90 s). Se non c'è niente da fare esce subito con
poche letture (per ogni evento con l'interruttore acceso, anche una query
sulle schede nuove del modulo).

**Il lavoro programmato degli ascolti** `api/diretta-ascolti` gira **ogni
minuto** (serve il piano Pro di Vercel, che c'è già): `maxDuration` 60 s. Senza
eventi in finestra fa due piccole query ed esce.

Dopo aver aggiunto le variabili: *Deployments* → l'ultimo → *Redeploy*.

---

## 4. Brevo

Le email della diretta escono dallo stesso account Brevo di tutto il servizio,
con mittente `noreply@nextgenerationbusiness.it` e firma Revilaw S.p.A.

**Quante sono.** Per 1000 iscritti: 1000 credenziali, fino a 1000 promemoria
del giorno prima e 1000 dell'ora prima, più reinvii e "password dimenticata":
**circa 3.100 email in tre giorni**. Ogni **promemoria in più** programmato dalla
scheda *Email* (§6.9) ne aggiunge fino a 1000, una per persona con le
credenziali (con «Solo chi non è ancora mai entrato», di solito molte meno):
con due promemoria in più, circa 5.100. Il piano gratuito di Brevo (300 al giorno)
**non basta**. Con un piano a pagamento senza tetto giornaliero non serve fare
niente; se invece c'è un tetto giornaliero, imposta `DIRETTA_MAX_GIORNO` un
po' sotto quel tetto e manda le credenziali con qualche giorno di anticipo: la
coda si ferma al tetto e riprende da sola il giorno dopo. Le email di
"password dimenticata" si fermano all'80 % del tetto, e le password che
partono da sole per chi si iscrive dal modulo del sito al 60 %
(`DIRETTA_MODULO_PERCENTO`): sono richieste pubbliche, e non devono poter
togliere spazio alle credenziali che mandi tu e ai promemoria. Quelle del
modulo rimaste fuori aspettano in coda il giorno dopo (anche il lavoro
programmato le manda solo entro quella parte); la gestione dice «Invio
fermo per il limite di oggi … (partono domani da sole)».

**Le respinte.** Il server di posta di Brevo accetta quasi sempre il messaggio
e scopre solo dopo che l'indirizzo non esiste. Lo stato **respinta** arriva
quindi dall'API di Brevo (rimbalzi, indirizzi bloccati o non validi), letta dal
pulsante "Aggiorna esiti" della gestione e dal lavoro programmato: serve
`BREVO_API_KEY` (già presente per la newsletter). Contano solo i rifiuti
permanenti (indirizzo inesistente, bloccato o non valido): un rimbalzo
temporaneo (casella piena) non cambia lo stato.

**I promemoria** (giorno prima e un'ora prima, da attivare per ogni evento)
partono solo a chi ha già ricevuto le credenziali (stato *inviata*) e ha
l'account attivo, **mai con la password**: contengono il collegamento, l'email
con cui si entra e "Non trovi la password? Usa «Password dimenticata?»". Ognuno parte una
volta sola per persona; il giorno è scritto sull'ora vera ("domani alle 9.00",
"oggi alle 9.00", con "(ora italiana)").

**I promemoria in più** (§6.9) seguono le stesse regole: solo a chi ha le
credenziali *inviata* prima dell'ora di partenza, account attivo, una volta
per persona, mai la password. Con un tetto giornaliero usano al massimo il 70 %
(`DIRETTA_PROMEMORIA_PERCENTO`): chi non ci sta lo riceve il giorno dopo.

**Quando Brevo si ferma** (credito o tetto finiti, autenticazione, ritmo
troppo alto) la coda **si ferma** e lo dice in gestione, senza segnare in
errore il resto dell'elenco: chi non è stato ancora servito resta "in coda" e
riparte al giro successivo.

**Da controllare in Brevo** (una volta):
- *Senders, Domains & Dedicated IPs* → `nextgenerationbusiness.it` autenticato
  con **SPF, DKIM e DMARC** (altrimenti le credenziali finiscono nello spam);
- *Email transazionale* → *Regole di conservazione*: Brevo conserva i registri
  e le **anteprime** dei messaggi, e **l'email delle credenziali contiene la
  password in chiaro**, come richiesto. Il nostro codice non la salva da
  nessuna parte; su Brevo imposta per le anteprime il periodo più breve (i
  registri, cioè chi ha ricevuto cosa e quando, possono restare) e limita a
  poche persone l'accesso all'account.
- *Email transazionale* → *Tracciamento*: **lascialo acceso**. Riscrive i
  collegamenti delle email (con il dominio brandizzato
  `email.nextgenerationbusiness.it`), ma l'area riservata lo usa per sapere chi
  ha aperto e cliccato gli inviti (`lib/esiti-email.js`): spegnerlo
  toglierebbe quel dato a tutto lo studio.

---

## 5. Il video: il player di Azoto

La diretta la trasmette la web TV **Azoto Solutions**. Il nostro sito non
trasmette video: la pagina mostra il video che arriva dai server di Azoto,
solo dopo l'accesso. Per ogni evento la gestione ha il campo **"Tipo di
player"**, con due modalità:

| Modalità | Quando si usa | Che cosa vede chi guarda |
|---|---|---|
| **A. Player Azoto (iframe)**, quella predefinita | **adesso**: Azoto ci ha dato il codice del suo player | il player di Azoto dentro la nostra pagina, con i **suoi** comandi (play, volume, qualità) |
| **B. Flusso diretto (.m3u8)** | quando Azoto ci darà il link diretto del flusso (domanda 3 del [§5.8](#58-le-domande-per-azoto-pronte-da-inoltrare)) | il **nostro** player: nessun logo, i nostri comandi, "Attiva l'audio", "Torna in diretta", link di riserva |

Si passa da una modalità all'altra anche **durante la diretta**, dalla scheda
*Regia*: chi è collegato cambia da solo, senza ricaricare la pagina (è sempre
l'unica lettura in ascolto sull'evento).

### 5.1 Il player di Azoto, visto da vicino

Prima di scrivere il codice abbiamo aperto il codice che ci ha dato Azoto
(25 settembre 2026). È fatto così (`livetvNN` al posto del nostro canale: il
suo indirizzo vero non si scrive nei file del sito, che sono pubblici; sta solo
nel database, dove lo inserisce la gestione):

```html
<div class='azoto-player-container'>
<iframe src='https://cdn.azotosolutions.com/cloudtv/livetvNN/player' frameborder='0' scrolling='no' allowfullscreen></iframe>
</div>
<script src='https://azotosolutions.com/videojs/azoto-player.js'></script>
```

- **Lo script `azoto-player.js`** (1,6 KB) fa solo due cose: ridimensiona il
  riquadro in 16:9 (senza superare l'altezza della finestra) e mette margini
  zero e **sfondo nero a tutta la pagina che lo carica**. Non comunica con la
  pagina (niente `postMessage`), non dice se la diretta è partita. **Non lo
  carichiamo**: il 16:9 lo fa il nostro CSS, e il nero rovinerebbe la nostra
  grafica. Per questo `azotosolutions.com` non compare nemmeno nella
  Content-Security-Policy.
- **La pagina del player** (`cdn.azotosolutions.com/cloudtv/livetvNN/player/`)
  usa **OvenPlayer** (un player libero) e carica tre librerie da
  `cdn.jsdelivr.net` **senza una versione fissata** (`@latest`): possono cambiare
  da un giorno all'altro senza che Azoto lo decida.
- **Peer-to-peer**: una di quelle librerie (`swarmcloud-hls`) fa scambiare pezzi
  del video **fra gli spettatori** (WebRTC), coordinati dai server di
  `meshify.cloud` e con i server STUN di Google e Twilio. È attiva da sola: chi
  guarda usa anche la **propria connessione in uscita** e il suo **indirizzo IP**
  è visibile agli altri spettatori e a quei servizi. Sta dentro il player di
  Azoto: da fuori non si può spegnere. Va chiesto ad Azoto (domanda 8) e va
  tenuto presente nell'informativa privacy.
- **Avvio**: il player prova a partire da solo **con l'audio**; i browser di
  solito lo bloccano e il player non prova a partire muto. Quindi spesso (su
  iPhone sempre) chi guarda deve **toccare play** nel player: per questo la
  nota sotto il video.
- **Parametri**: nessuno. Avvio, audio, colori sono fissi nel codice di Azoto;
  l'indirizzo non accetta opzioni.
- **Logo**: nel codice del player non c'è; l'immagine d'attesa è tutta nera.
  Se un logo c'è, è nel video stesso: si vedrà alla prova con la diretta accesa.
- **Link diretti**: nella pagina ci sono i link del flusso (HLS `.m3u8` e DASH
  `.mpd`, con due server di riserva). **Non li usiamo** finché Azoto non ce li
  conferma: potrebbero cambiare o essere riservati a loro. Il CORS di quei
  server (se permettono la riproduzione dal nostro sito) non l'abbiamo potuto
  verificare: è la domanda 3.
- **Nessuna protezione**: la pagina del player si apre e si incorpora da
  **qualsiasi sito**, anche senza sapere da dove arriva la richiesta (niente
  `X-Frame-Options`, niente `frame-ancestors`, nessun controllo del referrer).
  Vedi il §5.5.
- In caso di errore il player di Azoto si ricarica da solo dopo un secondo.

### 5.2 Modalità A: il player di Azoto nella nostra pagina

- **Nella gestione** si incolla il codice di Azoto **oppure** solo l'indirizzo del
  player. Il sistema ne estrae e salva **solo l'indirizzo**, e accetta soltanto
  indirizzi `https://cdn.azotosolutions.com/…`. L'HTML incollato non si salva e
  non entra mai nella pagina (potrebbe contenere codice malevolo): script,
  `onload`, altri tag e iframe di altri siti vengono ignorati o rifiutati.
- **L'iframe lo costruisce il nostro codice** (`diretta/player-azoto.js`), con
  `allow="autoplay; fullscreen; picture-in-picture; encrypted-media"`,
  `allowfullscreen`, `referrerpolicy="strict-origin-when-cross-origin"`,
  `scrolling="no"` e il titolo accessibile "Diretta: *titolo dell'evento*". Il
  riquadro è 16:9 e si adatta a ogni schermo, senza bande e senza barre di
  scorrimento.
- **L'indirizzo arriva dal database solo dopo l'accesso**, solo agli iscritti a
  quell'evento e solo mentre è in onda: l'iframe esiste solo per chi è entrato
  con email e password, e non compare nel codice pubblico.
- **Prima dell'inizio, in pausa e dopo la fine** la pagina mostra le nostre
  schermate (attesa, pausa, chiusura) **al posto** dell'iframe, che si crea solo
  quando la regia va in onda e sparisce quando esce di onda: nessuno vede la
  schermata vuota della web TV.
- **Sopra e sotto il riquadro solo la nostra grafica**: titolo dell'evento,
  "IN DIRETTA", nome della persona, "Esci". **Niente sopra l'iframe**: i comandi
  di Azoto (play, volume, qualità) sono gli unici di questa modalità e devono
  restare cliccabili.
- **Sotto il video**, sul computer e sul tablet: il nostro pulsante
  **"Schermo intero"** (manda a schermo intero il riquadro, con il pulsante per
  uscire fuori dal video) e la nota fissa: *"Non senti l'audio? Premi il pulsante
  del volume nel player. Il video si blocca? Ricarica la pagina."*
- **Sul telefono** il nostro pulsante non c'è: lo schermo intero è quello del
  **player di Azoto** (il suo pulsante ⛶, in basso a destra nel player: su
  iPhone apre il player del telefono, su Android lo schermo intero vero, che si
  gira da solo). Sotto il video, al posto del pulsante: *"Schermo intero: tocca
  ⛶ nel player, in basso a destra. Oppure gira il telefono."* **Girando il
  telefono** in orizzontale il video riempie da solo l'altezza dello schermo
  (con il nero ai lati) e la pagina lo porta in vista; rigirandolo torna com'era,
  senza ricaricare il player. Prima c'era una vista "orizzontale" nostra, con
  il riquadro ruotato di 90 gradi su iPhone: con il player di un altro sito
  dentro, il video si bloccava e i tocchi finivano nel posto sbagliato
  (segnalato nelle prove sui telefoni veri, 27 settembre).
- **Se il player non risponde entro 15 secondi**, sotto il video compare "La
  diretta sta arrivando, attendi qualche secondo" con il pulsante **"Ricarica
  il video"**, che ricrea solo l'iframe (non la pagina). Il messaggio sparisce
  da solo appena il player risponde. Attenzione: da fuori si sa solo se la
  pagina del player è arrivata, non se il video sta andando (Azoto non lo
  comunica: domanda 5).

### 5.3 Modalità B: il flusso diretto (quando Azoto lo darà)

Quando Azoto ci darà il link `.m3u8`, lo si incolla nel campo **"Flusso diretto"**,
lo si prova e si sceglie la modalità B (anche durante la diretta, dalla *Regia*).
Il player è in un file a parte (`diretta/player-webtv.js`): la modalità si
cambia senza toccare il resto.

- **HLS**: su **Safari, iPhone e iPad** lo legge il browser; su **Chrome, Edge,
  Firefox e Android** lo legge **hls.js 1.7.3** (`diretta/hls.min.js`, libreria
  libera Apache 2.0, versione fissata e salvata nel sito). Se Azoto desse un
  link DASH (`.mpd`) funziona anche quello, con dash.js 5.2.1 salvato nel sito.
- **Nessun logo di terzi**, **comandi nostri**: play/pausa, muto e volume,
  **"IN DIRETTA"** al punto live, **"Torna in diretta"** solo quando si è rimasti
  indietro, **qualità** ("Automatica" più quelle del flusso, partendo dalla più
  bassa), **schermo intero** anche su iPhone e iPad, barra per tornare indietro
  se il flusso lo permette. Tastiera (con il fuoco sul video): spazio, F, M,
  frecce per il volume.
- **Parte senza audio** con il grande pulsante **"Attiva l'audio"**.
- Niente menu del tasto destro, niente "scarica video", niente
  picture-in-picture.
- **Se il flusso si interrompe**: "Stiamo ricollegando la diretta…" e nuovi
  tentativi **da soli, senza ricaricare**, con attese **crescenti e casuali**
  (1-3 s, 2-6, 4-12, 8-24, poi 15-45 s: mille persone non riprovano mai nello
  stesso secondo). Il player si accorge anche di un video fermo senza errori e
  di una playlist che non avanza.
- **Link di riserva**: se il link in uso non funziona per **più di 20 secondi**
  (fra 20 e 24, con qualche secondo casuale), ogni pagina passa **da sola**
  all'altro. Se a cadere è la rete di chi guarda, non si passa alla riserva. In
  *Regia*: "Passa alla riserva per tutti" e "Torna al link principale per tutti".
- **Link firmati a tempo**, se Azoto li usa: vedi il §5.5.

### 5.4 La prova del link, prima di salvarlo

Ogni indirizzo nuovo si prova con **"Prova"** (e comunque prima di salvare):

- **Player Azoto**: il servizio controlla che la pagina del player risponda e
  che si possa incorporare nel nostro sito; poi un'anteprima nella gestione.
- **Flusso diretto**: il servizio scarica la playlist e dice se è una diretta,
  quante qualità ha, se si può tornare indietro, il ritardo stimato e se il
  server **permette la riproduzione dal nostro sito** (CORS); il browser della
  gestione lo conferma; poi un'anteprima con il player vero. Quando la
  correzione tocca alla web TV, la gestione prepara il **testo da girarle**.
- **Si rifiuta subito**, con il motivo: indirizzi `http://`, indirizzi di altri
  siti nel campo del player Azoto, un `.m3u8` nel campo del player (va nel
  campo del flusso) e viceversa, link per trasmettere (`rtmp://`…), file video,
  link con nome utente e password, indirizzi interni.
- **Si salva dopo una conferma** quando il problema può risolversi prima della
  diretta (per esempio il flusso non risponde ancora, o manca il CORS).

Le regole stanno in `diretta/sorgente-video.js`, le stesse per gestione, pagina e
servizio (`email-service/lib/diretta-sorgente-video.js` ne è una copia identica,
controllata dalle prove). L'elenco degli indirizzi ammessi per il player è in
`HOST_AZOTO`, in cima a quel file.

### 5.5 Chi può vedere la diretta: il limite, detto chiaramente

- **Modalità A**: l'indirizzo del player di Azoto non è nel codice pubblico e
  arriva solo a chi è entrato, ma **una volta aperta la diretta chiunque può
  copiarlo** (dagli strumenti del browser) **e girarlo ad altri**: la pagina di
  Azoto oggi si apre da qualsiasi sito e anche direttamente. Da parte nostra
  non si può impedire. **La protezione vera la può dare solo Azoto**, limitando
  il player al nostro dominio (domanda 1 del §5.8).
- **Modalità B**: stesso limite per il link `.m3u8`, a meno che Azoto usi **link
  firmati a tempo**. La gestione e il servizio sono già pronti (sezione "Link
  firmati" della gestione, schemi **nginx `secure_link`** e **Akamai EdgeAuth**):
  ogni partecipante riceve un link **suo, che scade**, e la chiave segreta resta
  nel servizio. Senza link firmati, la sola limitazione al dominio (CORS e
  referrer) ferma i browser ma non un programma come VLC.

### 5.6 La sicurezza della pagina (Content-Security-Policy)

La pagina della diretta dice al browser da dove può caricare le cose:

- **`frame-src https://cdn.azotosolutions.com`**: l'unico iframe possibile è il
  player di Azoto.
- **`script-src 'self' https://www.gstatic.com`**: solo il codice del nostro sito
  (compresa hls.js, salvata nel sito) e l'SDK di Firebase. Non serve
  `azotosolutions.com`, perché il loro script non lo carichiamo (§5.1).
- `connect-src` e `media-src` per ora ammettono ogni indirizzo `https:`: servono
  alla modalità B, e il server del flusso `.m3u8` di Azoto non lo conosciamo
  ancora. Quando Azoto darà il link, si restringono al suo dominio (una riga in
  `diretta/index.html`).

### 5.7 La banda: 1000 persone insieme

Il video lo trasmette la **rete di distribuzione (CDN) di Azoto**, non il nostro
sito. La banda che serve, con 1000 persone collegate insieme:

| Qualità | Bitrate tipico | 1000 persone |
|---|---|---|
| 480p | ~1-1,5 Mbit/s | ~1-1,5 Gbit/s |
| 720p | ~2,5-3 Mbit/s | **~3 Gbit/s** |
| 1080p | ~4,5-6 Mbit/s | ~5-6 Gbit/s |

In pratica si sta fra 2 e 4 Gbit/s al picco, circa **1-1,5 TB di traffico in 3
ore**. Il peer-to-peer del player di Azoto (§5.1) sposta una parte di questo
traffico sulle connessioni degli spettatori. La domanda 4 serve a sapere se
Azoto regge.

### 5.8 Le domande per Azoto (pronte da inoltrare)

> Buongiorno,
> il 2 ottobre trasmetteremo in diretta l'evento Next Generation Business di
> Napoli sul nostro sito, https://nextgenerationbusiness.it, con il vostro player
> (il canale che ci avete indicato), per circa 1000 persone collegate insieme.
> Vi chiediamo:
>
> 1. Potete limitare il nostro player al solo dominio nextgenerationbusiness.it,
>    così che non si apra da altri siti o copiando il link?
> 2. Potete togliere il vostro logo dal player (versione senza marchio)?
> 3. Ci date anche il link diretto HLS (.m3u8) in https, con CORS abilitato per
>    nextgenerationbusiness.it?
> 4. Reggete 1000 spettatori contemporanei? Il flusso ha più qualità (adattivo)?
> 5. Il player accetta parametri (avvio automatico, muto, colori)? Comunica con la
>    pagina (postMessage) per sapere se la diretta è partita?
> 6. Avete un canale o un server di riserva in caso di problemi?
> 7. Qual è il ritardo rispetto al vivo? Possiamo fare una prova qualche giorno prima?
> 8. Il player usa la libreria swarmcloud-hls, che fa scambiare il video fra gli
>    spettatori (peer-to-peer, WebRTC, server meshify.cloud): si può disattivare
>    per il nostro evento? Se resta attivo, dove sono i server e che dati
>    trattano (serve per la nostra informativa privacy)? E potete fissare le
>    versioni delle librerie caricate da cdn.jsdelivr.net (oggi "@latest")?
>
> Grazie.

La domanda 8 l'abbiamo aggiunta noi dopo aver letto il codice del player (§5.1).

### 5.8.1 La lettera per il webinar da 2.000 (relatori su Zoom)

Per il webinar del [data] i relatori intervengono da una riunione Zoom gestita
da [organizzatore], e il video arriva al pubblico dal canale di Azoto come a
Napoli: Zoom manda il segnale ad Azoto via RTMP (la «trasmissione su servizio
di streaming personalizzato», che l'amministratore dell'account Zoom deve
attivare e che si configura con indirizzo e chiave dati da Azoto) e la nostra
pagina mostra il canale. La licenza Zoom conta solo per chi sta sul palco: la
capienza del pubblico è quella del canale di Azoto. Le domande da mandare,
con data e numeri aggiornati:

> Buongiorno,
> il [data] trasmetteremo sul nostro sito, https://nextgenerationbusiness.it,
> un webinar per circa 2.000 persone collegate insieme, con il vostro player
> sul canale che già usiamo (quello di Napoli). I relatori interverranno da
> una riunione Zoom: il segnale vi arriverebbe via RTMP dalla trasmissione
> verso servizio esterno di Zoom. Vi chiediamo:
>
> 1. Il nostro canale regge 2.000 spettatori contemporanei? Qual è il numero
>    massimo di spettatori previsto dal nostro contratto e, se è inferiore,
>    quale taglio serve e a che costo?
> 2. Quale banda in uscita garantite per il canale (a 720p sono circa 6 Gbit/s
>    di picco e 7-8 TB in 3 ore) e da quanti server o nodi è servita?
> 3. Al nostro «Vai in onda» 2.000 pagine aprono il player nello stesso
>    istante: la pagina del player e il flusso reggono 2.000 avvii simultanei?
> 4. Ingresso RTMP per il nostro canale: indirizzo del server e chiave da
>    inserire in Zoom, parametri consigliati (risoluzione, bitrate, intervallo
>    dei fotogrammi chiave), e una seconda chiave o un'origine di riserva se
>    la prima cade.
> 5. Qual è il ritardo rispetto al vivo con il segnale che arriva da Zoom?
> 6. Ci date il link diretto HLS (.m3u8) in https con CORS per
>    nextgenerationbusiness.it, e un link di riserva su un'origine diversa?
> 7. Potete limitare il player al nostro dominio e togliere il logo?
> 8. Il peer-to-peer swarmcloud del player resta attivo? Quanto traffico
>    scarica davvero dagli spettatori su eventi simili? Si può spegnere per il
>    nostro evento? Potete fissare le versioni delle librerie (oggi @latest)?
> 9. In caso di errore il player si ricarica da solo ogni secondo: con 2.000
>    player è una raffica sui vostri server; avete un'attesa crescente?
> 10. Possiamo fare una prova con la diretta accesa da Zoom qualche giorno
>     prima, e avere un referente tecnico reperibile il giorno dell'evento?
>
> Grazie.

Le risposte 1-4 decidono se si possono promettere 2.000 posti online. Il
listino pubblico di Azoto vende il canale a slot da 500, 1.000 e 5.000
spettatori: se il canale di Napoli è da 1.000, per 2.000 serve il taglio
superiore. Senza una conferma, la stessa pagina funziona in modalità B con un
altro fornitore HLS (§11), ma la capienza va comunque comprata da qualcuno.

### 5.9 Provare su iPhone, iPad e Safari (a mano)

Le prove automatiche usano Chromium e una pagina finta al posto del player di
Azoto (per non dipendere dalla loro rete): il player vero, Safari e iPhone si
provano a mano, con Azoto che trasmette una prova:

1. Crea un evento di prova nella gestione, "Tipo di player": **Player Azoto**,
   incolla il codice di Azoto, "Prova", salva, "Vai in onda".
2. Entra con un partecipante di prova da **iPhone con Safari** (e da iPad, e da un
   Mac con Safari). Controlla: il player compare solo dopo "Vai in onda"; si
   avvia con un tocco su play; l'audio si sente (volume del player o tasti del
   telefono); sotto il video l'indicazione per lo schermo intero; il pulsante
   **⛶ del player di Azoto** apre lo schermo intero del telefono e il video non
   si blocca; **gira il telefono**: il video riempie lo schermo, e rigirandolo
   torna com'era senza fermarsi.
3. **Regia**: cambia l'indirizzo del player durante la prova (o metti lo stesso):
   le pagine aperte si aggiornano da sole. "Termina": il player sparisce e
   compare la nostra schermata di chiusura.
4. **Rete**: modalità aereo per 20 secondi e poi toglila: se il player non torna,
   dopo 15 secondi compare "Ricarica il video".
5. Ripeti con un telefono **Android** (Chrome) e un computer con **Chrome, Edge e
   Firefox**.
6. Quando Azoto darà il link `.m3u8`: incollalo nel campo del flusso diretto,
   "Prova", poi in *Regia* "Passa al flusso diretto per tutti", e ripeti i punti
   2-5 (qui con i nostri comandi, "Attiva l'audio", "Torna in diretta" e la
   riserva).

---

## 6. Come si usa: dalla settimana prima al giorno dopo

### 6.1 Il primo accesso del gestore

1. Apri `https://nextgenerationbusiness.it/diretta/gestione/` e premi
   **"Primo accesso o password dimenticata"**; scrivi la tua email (deve essere
   in `DIRETTA_ADMIN_EMAILS`).
2. Arriva un'email con il collegamento: scegli la password (almeno 8 caratteri,
   con lettere e numeri). Il collegamento vale un'ora.
3. Entra con email e password. La sessione resta aperta sul dispositivo.

### 6.2 La settimana prima

1. **Evento** (scheda *Evento*): identificativo (per Napoli `napoli-2026`,
   lo stesso scritto in `assets/diretta-stato.js`; si vede nel link che
   ricevono i partecipanti, `/diretta/?e=<identificativo>`, che la gestione
   mostra sotto il campo: per gli eventi nuovi la gestione e il servizio non
   accettano il nome della piattaforma del video, come `prova-youtube`
   (youtube, you-tube, azoto e la parola castr fra trattini: `castrocaro`
   va bene), e dal titolo la proposta lo toglie da sola; negli eventi di
   prima che ce l'hanno
   nel link e nelle email c'è al suo posto un **codice neutro**,
   `?e=c.<base64url dell'identificativo>`, per esempio `prova-youtube` →
   `?e=c.cHJvdmEteW91dHViZQ`: lo fanno da soli il servizio,
   `email-service/lib/diretta-comune.js` `eventoNelLink`, e le pagine; i link
   vecchi con l'identificativo in chiaro funzionano ancora), titolo, luogo, data, ora
   di inizio e di fine, **tipo di player** e codice (o indirizzo) del player di
   Azoto (§5), programma (una voce per
   riga: `09.00 Accoglienza`), pagina dell'evento (`/napoli_ottobre_2026/`),
   le caselle dei **promemoria** (giorno prima, un'ora prima: accanto c'è quante
   persone li riceveranno) e, se serve, **"un solo dispositivo"**.
2. **Partecipanti** (scheda *Partecipanti*): carica il file degli iscritti
   online, CSV o Excel, con le colonne nome, cognome, email, azienda (vanno bene
   anche "Nominativo" in una colonna sola, "E-mail", "Società"…: se la pagina
   non le riconosce, ti chiede di abbinarle; se il file ha più fogli, di
   sceglierlo). C'è un file di esempio con tutti i casi:
   `diretta/prove/esempio-partecipanti.csv` (indirizzi finti su domini che non
   ricevono posta: serve solo a vedere l'anteprima in un evento di prova, **non
   inviare le credenziali agli indirizzi del file**).
   L'**anteprima** controlla riga per riga le **email** e mostra i problemi, a
   colori: email mancanti o non valide, nome o cognome vuoti, doppioni nel
   file, persone già nell'evento (o tolte e da rimettere, con il loro account),
   la stessa email per persone diverse dello stesso evento (da correggere), un file salvato
   con la codifica sbagliata (lettere come `Ã²`). Il filtro "Solo da controllare"
   mostra solo quelle. Per ogni riga puoi correggere o escludere;
   **"Crea gli account" resta spento finché c'è qualcosa da sistemare**. Gli
   account si creano a gruppi (per non superare i limiti di Firebase); se la
   rete cade, "Riprendi" continua senza doppioni. Ricaricare lo stesso file più
   tardi non crea niente di doppio. **Creare gli account non manda nessuna
   email**: le credenziali partono al punto 3, quando decidi tu.
   **Una persona sola, senza file** (chi vi scrive o telefona, un'azienda iscritta
   in presenza che non potrà venire): nella stessa scheda, **«Aggiungi un
   partecipante»**, con nome, cognome, email e, se c'è, l'azienda. Stessi
   controlli del file: in un evento una email = un account; la stessa email di
   un'altra persona dello stesso evento è rifiutata con il nome di chi c'è già.
   Un'email usata in un altro evento non è un problema: per questo evento nasce
   un account suo. Nell'elenco compare **«aggiunto a mano»**
   (con chi e quando), nell'Excel la colonna *Origine*. Anche qui **non parte
   nessuna email**. Subito sotto c'è **«Invia ora le credenziali»**, con la
   conferma: manda quello che manderebbe «Invia le credenziali», cioè le
   credenziali di questo evento, con una password nuova e il collegamento alla
   sua diretta (anche a chi ne aveva già una: vedi «Ogni evento, le sue
   credenziali» più sotto). Se non lo premi, la persona resta «da inviare».
3. **Email** (scheda *Email*): **"Invia email di prova a me"** e controlla la
   tua casella (anche sul telefono). Poi **"Invia le credenziali a chi non le ha
   ancora (N)"**. L'invio va avanti a gruppi finché la pagina è aperta; se la
   chiudi, lo porta avanti il lavoro programmato ogni 5 minuti. Per ogni persona
   vedi lo stato: *da inviare*, *in coda*, *inviata*, *respinta*, *errore*,
   *incerto* (l'invio si è interrotto a metà: forse è partita; si reinvia solo a
   mano, dopo aver controllato). Nessuno riceve mai due volte la stessa email.
   In fondo alla stessa scheda, **«Email programmate»** mostra tutto quello che
   partirà da solo, e da lì programmi i promemoria in più (§6.9).

### 6.3 Il giorno prima

- *Email* → **"Aggiorna esiti"**: legge da Brevo gli indirizzi che hanno
  rimbalzato (servono `BREVO_API_KEY`).
- Correggi gli indirizzi respinti (*Partecipanti* → **Correggi**) e premi
  **"Reinvia a chi non l'ha ricevuta (N)"**: solo respinte ed errori, mai chi è
  già entrato.
- Chi telefona perché non trova la password: *Partecipanti* → cerca per nome,
  email o azienda → **"Nuova password da comunicare a voce"** (la
  vedi una volta sola) oppure **"Reinvia credenziali"** (email con una password
  nuova: la vecchia smette di funzionare).
- Prova il link: *Regia* → **"Vedi come un partecipante"** (si apre in una
  scheda nuova, senza registrare presenze; "Chiudi l'anteprima" non ti fa uscire
  dalla gestione).
- Puoi anche entrare nella diretta **come un partecipante vero**, con le sue
  credenziali, nello stesso browser della gestione: dal 29 novembre 2026 la
  gestione ha una **sessione sua** (l'app di Firebase «gestione»), separata da
  quella dei partecipanti. Prima la sessione era una sola: con la gestione
  aperta in un'altra scheda, il partecipante veniva buttato fuori con «La
  sessione è scaduta» (la gestione vedeva un utente che non era un gestore e
  chiudeva la sessione, che era anche quella della diretta). La sessione della
  gestione la usano solo l'anteprima e la pagina del relatore aperta dalla
  regia (*Regia* → «Pagina del relatore», `/diretta/relatore/?regia=1`, dove il
  pulsante dice «Chiudi» e non ti fa uscire dalla gestione).
- Se nei giorni prima hai fatto una prova con **"Vai in onda"** sull'evento vero,
  *Regia* → **«Torna alla fase iniziale»** (§6.8): la riga sopra il pulsante
  deve dire **«Nessuna diretta ancora iniziata»**. Un evento lasciato
  «Terminato» dopo una prova **non manda i promemoria**.

### 6.4 Il giorno dell'evento (scheda *Regia*)

- Quando Azoto trasmette, **"Vai in onda"**: tutte le pagine aperte passano da
  sole dall'attesa alla diretta (il player compare solo adesso). Il contatore mostra le persone collegate in
  questo momento (si aggiorna ogni 20 secondi).
- **Pausa** (con l'orario di ripresa, facoltativo) e **Riprendi**: in pausa i
  partecipanti vedono "Pausa: si riprende alle 14.30", non la fine.
- **"Avviso a tutti"**: una riga che compare in cima alla pagina di tutti
  ("Problema tecnico: riprendiamo tra 5 minuti").
- **Tipo di player per tutti**: la regia mostra la modalità in uso. **"Passa al
  flusso diretto per tutti"** e **"Torna al player Azoto per tutti"** spostano
  tutti insieme, senza ricaricare (il flusso diretto si può scegliere solo
  quando c'è il link `.m3u8`).
- **Cambio del player Azoto**: nella parte *Player Azoto* incolla il nuovo codice
  o indirizzo, "Prova il player", "Cambia il player": chi guarda passa al nuovo
  indirizzo da solo. **"Guarda"** apre il player in anteprima.
- **Solo in modalità B, cambio del link del flusso**: incolla il nuovo link
  (principale o di riserva) e "Prova il link": la regia lo prova (§5.4), anche in
  una piccola anteprima, e lo blocca se non si può usare (se la web TV non ha
  ancora cominciato a trasmettere, lo salva dopo una conferma). Chi guarda passa
  al nuovo link da solo, senza ricaricare. Cambiare solo la riserva non
  disturba chi sta guardando il principale.
- **Solo in modalità B, link in uso per tutti**: la regia mostra quale link del
  flusso stanno guardando i partecipanti. **"Passa alla riserva per tutti"** e **"Torna al link principale
  per tutti"** li spostano tutti insieme, senza ricaricare; con il link già
  scelto compare **"Riporta tutti sul link principale"** (o *sulla riserva*),
  che riporta anche chi era passato da solo all'altro link per un guasto.
  **"Guarda"** apre in anteprima il principale o la riserva, come lo vedono i
  partecipanti (anche con i link firmati).
- Alla fine, **"Termina"**. Se la riapri ("Vai in onda" di nuovo), le pagine
  ripartono.
- **«Riporta in attesa»** (nel riquadro *Dopo una prova*) rimette tutti nella
  schermata di attesa senza cancellare niente: minuti, accessi e grafico degli
  ascolti restano. Dopo l'orario di inizio è l'unico modo di tornare indietro
  (§6.8).

### 6.5 Dopo

*Esporta* → file Excel con due fogli: **Partecipanti** (stato dell'account e
delle email, primo collegamento, ultimo segnale, **minuti collegati durante la
diretta**, numero di collegamenti, ultimo accesso) e **Accessi** (ogni accesso:
quando, chi, da che dispositivo). I minuti sono stimati dalla pagina (un
segnale al minuto, verificato dalle regole con l'orario del server, limitato
alla durata dell'evento): adatti agli attestati di partecipazione, con una
precisione di un paio di minuti per collegamento.

### 6.6 Il sito: popup, pillola e pagina di Napoli

- **Accesa o nascosta.** In cima ad `assets/diretta-stato.js` c'è
  l'interruttore **`PUBBLICA`** (acceso, `true`, dal 27 settembre). Con
  `false` il sito pubblico **non mostra niente** della diretta: niente
  popup né pillola in home, niente voce "Diretta" né sezione "Segui la
  diretta" a Napoli, e nessuna richiesta al servizio. Le pagine
  `/diretta/` e `/diretta/gestione/` funzionano lo stesso per chi ne conosce
  l'indirizzo (non sono indicizzate: `noindex` e `robots.txt`). Con `true`
  tutto quello che segue compare da solo.
  **Per vedere il sito come sarà da acceso**, da un browser qualsiasi e senza
  toccare niente: apri una pagina del sito aggiungendo **`?diretta=prova`**
  all'indirizzo (per esempio `https://nextgenerationbusiness.it/?diretta=prova`).
  Quel browser se lo ricorda; **`?diretta=pubblico`** lo fa tornare come lo
  vedono tutti.
- **Home**: dal 25 settembre (7 giorni prima) fino alla fine della diretta
  compare una volta per sessione il popup **"Diretta Napoli"**, con la
  precedenza sugli altri popup (quel giorno non compaiono). Il giorno
  dell'evento, se è in onda, dice **"Siamo in diretta: accedi"** con il bollino
  rosso. "Non mostrare più" lo spegne; resta comunque, in basso a sinistra, una
  piccola **pillola fissa "Diretta Napoli"** per tutta la finestra.
  Sotto i pulsanti del popup c'è una riga per **chi è iscritto in presenza ma
  non potrà venire**: «Iscriviti alla diretta, anche con la stessa email, e
  annulla il posto in sala da «Modifica o annulla» nella tua email». Il
  collegamento porta al modulo della pagina di Napoli (`urlIscrizione` in
  `EVENTO`). Ogni invio del modulo è un'iscrizione a sé, e la diretta guarda
  solo quelle online: annullare il posto in sala non tocca l'accesso alla
  diretta. La riga sta sotto i pulsanti e non sopra perché sui telefoni da 360
  px spingerebbe «Accedi alla diretta» fuori dallo schermo; lì si legge
  scorrendo il popup.
- **Pagina di Napoli**: voce **"Diretta"** nel menu, accanto a "Save the date"
  (sul telefono una pillola accanto al pulsante del menu), e la sezione **"Segui
  la diretta"** sotto la prima schermata. Mentre si è in onda, bollino rosso
  **"IN DIRETTA"**; in pausa "In pausa"; dopo la fine "La diretta si è conclusa".
- **Dettagli**: fra 1000 e 1199 px (portatili piccoli, iPad in orizzontale),
  finché la voce "Diretta" è nel menu, il menu della pagina di Napoli è a
  tendina con la pillola "Diretta" accanto (non c'era spazio per una voce in
  più); dopo la fine della diretta torna su una riga come prima. La pillola
  della home sta sotto gli avvisi del sito (esito del modulo newsletter, banner
  degli eventi). Se nella stessa sessione si è già visto il popup del bando o
  del FCD, quello della diretta non compare (resta la pillola): mai due popup
  nella stessa sessione.
- **Da dove arriva lo stato "in onda"**: `api/diretta-stato`, con la cache CDN
  di Vercel (una lettura di Firestore ogni 30 secondi circa, qualunque sia il
  numero dei visitatori), chiesto solo da 3 ore prima a 3 ore dopo l'evento. Il
  bollino può arrivare con **1-2 minuti di ritardo** rispetto alla regia.
- **Per un nuovo evento** (o se cambiano data e orario): aggiorna `EVENTO` in
  cima ad `assets/diretta-stato.js` (date con il fuso: `+02:00` d'estate,
  `+01:00` d'inverno).

### 6.7 Gli ascolti (scheda *Ascolti*)

**Che cosa si registra.** Ogni minuto il servizio (il lavoro programmato
`api/diretta-ascolti`, su Vercel) fa una **fotografia** di chi ha la pagina della
diretta aperta: le persone che hanno mandato il segnale di presenza negli ultimi
2 minuti e mezzo (la stessa regola del contatore «Collegati adesso» della
regia). Lo fa per ogni evento «in finestra»: da 2 ore prima dell'inizio a 2 ore
dopo la fine, e comunque finché l'evento è in onda o in pausa. Tiene, in un solo
documento per evento (`ascolti/{idEvento}`), la **curva** (quante persone, minuto
per minuto, e se in quel minuto l'evento era in onda, in pausa o in attesa) e,
per ogni persona, i **tratti** in cui c'era («dalle 9.58 alle 11.20»). La pagina
dei partecipanti e le regole non cambiano: niente scritture in più dai browser.

**Attenzione: quello che non si fotografa non si recupera.** La registrazione
comincia da quando questo codice è online: per Napoli va pubblicato **prima del 2
ottobre** (§12).

**Che cosa mostra la scheda** (si aggiorna da sola ogni minuto mentre è aperta):
- **Collegati adesso**: quante persone c'erano all'ultima fotografia (al più un
  minuto prima), con l'ora; **chi sono** lo dice in *Persone* il filtro
  «Collegate adesso» (e nell'elenco il segno «Collegata adesso»).
- **Riepilogo**: iscritti, credenziali inviate, persone entrate almeno una volta
  (e la percentuale), persone che hanno visto la diretta, **picco** di spettatori
  (quanti e a che ora), **minimo** mentre si era in onda, media, tempo medio di
  visione, ore totali viste.
- **Spettatori minuto per minuto**: il grafico, con le pause, le voci del
  programma, il picco, il minimo e i cali più forti.
- **Ascolto per voce del programma**: media, massimo e minimo di ogni tavola
  rotonda.
- **Quando si sono collegati**: gli ingressi ogni 5 minuti, primi ingressi e
  rientri.
- **Dispositivi**: telefono, computer, tablet e browser.
- **Persone**: l'elenco con ricerca, filtri e ordinamento; aprendo una persona,
  la sua linea del tempo.
- **Non si sono collegati**: chi ha ricevuto le credenziali e non è mai entrato,
  con «Copia gli indirizzi».
- **Esporta in Excel** (sei fogli) e **Stampa il riepilogo**.

**La stampa** («Stampa il riepilogo», A4 orizzontale): il riepilogo, i grafici,
il programma, i dispositivi e l'elenco di **chi si è collegato** (come per
«Grazie per aver partecipato» dell'email dopo l'evento: ha visto la diretta in
onda, o aveva la pagina aperta da mezz'ora prima dell'inizio in poi), in ordine
di cognome, con nome, azienda, **ruolo, email, telefono**, profilo, settore,
fatturato, interessi, quando si è iscritto e minuti visti. Ruolo, telefono e
gli altri dati dell'iscrizione non stanno nella diretta ma nella scheda del
modulo del sito (progetto dello studio): al clic sul pulsante il servizio li
legge **in sola lettura** con `lib/sito-iscrizioni.js` (azione
`ascolti-iscrizioni`, `iscrizioniCollegati` di `lib/diretta-ascolti.js`), solo
per gli indirizzi di chi si è collegato e solo per un gestore; vanno alla
pagina e basta, nella diretta non si copia niente e nei log ci sono solo numeri.
Vale la scheda della pagina dell'evento (non annullata, la più recente); se c'è
solo quella di un altro evento si usa quella, con un asterisco. Profilo, settore
e fatturato escono con le etichette dell'elenco degli iscritti dell'area
riservata («Fino a 2 mln», non «fino-2»). Chi non ha una scheda (caricato dal
file) ha solo i dati della diretta, e la nota sopra l'elenco dice quanti sono.
Se la lettura non riesce, o manca la chiave dello studio, si stampa lo stesso
con i dati della diretta, e la pagina lo dice. Con Ctrl+P, senza il pulsante,
l'elenco esce senza ruolo e telefono. **Non si sono collegati** e l'elenco
completo delle persone restano a schermo e nell'Excel, non in stampa.

**I buchi.** Se Vercel salta qualche giro, nel grafico la linea si
interrompe dove mancano i dati (oltre 3 minuti) e la scheda lo dice; chi era
collegato prima e dopo il buco si considera rimasto anche in mezzo (niente finti
«rientri»).

**Costi**: una fotografia legge le presenze di chi è collegato (circa 1.000
letture al minuto con 1000 persone, una scrittura); la scheda aperta ricalcola
al massimo una volta al minuto per tutti i gestori insieme (circa 3.500 letture
con 1000 iscritti; il risultato si tiene compresso in `ascoltiCache`, riaprirla
entro un minuto costa una lettura). Vedi §9.

**Le definizioni** (scritte anche in fondo alla scheda): spettatore in un minuto =
persona con la pagina aperta che ha mandato il segnale negli ultimi 2 minuti e
mezzo (chi chiude la pagina esce dal conto entro due minuti e mezzo); picco e
minimo solo nei minuti in onda, pause escluse, e il minimo senza i primi e gli
ultimi 5 minuti; «Vedi come un partecipante» non conta; i minuti per persona sono
gli stessi degli attestati (§6.5); orari in ora italiana.

### 6.8 Dopo una prova: «Riporta in attesa» o «Torna alla fase iniziale»

Nella *Regia*, sotto i comandi della diretta, il riquadro **«Dopo una prova»**
ha due pulsanti, con la spiegazione accanto:

- **«Riporta in attesa»**: chi ha la pagina aperta rivede l'attesa con il conto
  alla rovescia. **Non cancella niente**: minuti visti, accessi e grafico degli
  ascolti restano. Serve durante la giornata (una partenza sbagliata, uno stop
  lungo) ed è l'unico dei due che vale **dopo l'orario di inizio**.
- **«Torna alla fase iniziale»**: l'evento torna **com'era prima del primo
  «Vai in onda»**. Serve dopo le prove dei giorni prima: per Napoli, dopo la
  prova con Azoto e **prima del 2 ottobre** (meglio prima del 1° ottobre alle
  9, quando partono i promemoria del giorno prima: un evento «Terminato» non li
  manda).

Che cosa fa «Torna alla fase iniziale»:

- stato **«In attesa»**, niente avviso a tutti, niente ora di ripresa, il video
  come nella scheda *Evento* (il link principale; l'indirizzo del player esce
  dal documento pubblico, come a ogni ritorno in attesa);
- **cancella** i minuti visti e i collegamenti della prova (non finiscono negli
  attestati né nell'esportazione), il **grafico degli ascolti** (scheda
  *Ascolti*) e, se non togli la spunta (è messa di base), l'**elenco degli
  accessi**;
- **non tocca** partecipanti, account e password, credenziali inviate e stato
  delle email, promemoria, dati dell'evento (titolo, orari, programma, player),
  l'interruttore «Invia la password a chi si iscrive dal modulo del sito, dopo
  che ha confermato l'indirizzo»;
- chi ha la pagina della diretta aperta torna **da solo** all'attesa, senza
  ricaricare; al prossimo «Vai in onda» la sua presenza riparte da zero (0
  minuti, 1 collegamento).

Come si usa: premi il pulsante; la conferma elenca **che cosa si cancella, con i
numeri** (quante persone con minuti visti, quanti collegamenti, quanti accessi) e
che cosa resta; scrivi **AZZERA** e conferma. Compare «Evento riportato alla fase
iniziale. Cancellati: …». La riga sopra i pulsanti dice sempre dove sei: «In attesa, ma
restano i dati di una prova: …» oppure **«Nessuna diretta ancora iniziata:
l'evento è come appena creato.»** (allora il pulsante si spegne: non c'è niente
da azzerare).

I limiti, voluti:

- **solo prima dell'orario di inizio** dell'evento. Lo decide il servizio con
  il suo orologio, non la pagina: dopo, il pulsante è spento, la regia spiega
  perché, e il servizio rifiuta comunque (i dati della giornata sono quelli
  veri degli attestati). Resta «Riporta in attesa»;
- **solo i gestori** (`DIRETTA_ADMIN_EMAILS`);
- **non si torna indietro**: quello che si cancella non si recupera. Ogni
  azzeramento resta annotato in Firestore, nella raccolta `azzeramenti` (chi,
  quando, lo stato di prima, quanti documenti tolti), chiusa ai browser come
  tutto quello che le regole non aprono.

### 6.9 Le email programmate (scheda *Email*)

In fondo alla scheda *Email*, il riquadro **«Email programmate»** elenca **tutto
quello che partirà da solo**, in ordine di ora (ora italiana):

- le **credenziali ancora in coda** (partono a gruppi, ogni 5 minuti; ferme
  fino al giorno dopo se si è raggiunto il tetto del giorno);
- la **password a chi si iscrive dal modulo del sito**, se l'interruttore è
  acceso (parte a ogni conferma dell'indirizzo);
- i **promemoria automatici** del giorno prima e di un'ora prima (si accendono
  e si spengono nella scheda *Evento*: il collegamento accanto porta alla
  casella);
- i **promemoria in più** che programmi tu.

Per ciascuno: che cosa, quando, a chi e **quante persone oggi**, e a che punto
è: *in programma*, *in corso*, *partito* (quante email inviate, quante non
riuscite, l'ultimo giro), *annullato*, *fermato*, *non partirà* (con il
motivo: evento terminato o finito, momento passato), *non attivo*. Per i
promemoria in più anche chi l'ha programmato, modificato o annullato, e quando.
Le email partono dal lavoro programmato ogni 5 minuti: **possono arrivare fino
a 5 minuti dopo l'ora indicata**.

**Programmare un promemoria in più** («Programma un promemoria»):

1. **giorno e ora** (non nel passato, non dopo la fine dell'evento);
2. **a chi**: «Tutti quelli che hanno ricevuto le credenziali» (la scelta di
   base) oppure «Solo chi non è ancora mai entrato»; accanto, quante persone
   oggi. Non lo ricevono mai: chi è «da confermare» o non ha ancora le
   credenziali (non ha una password), chi ha l'account disattivato o è stato
   tolto dall'evento, chi riceve le credenziali **dopo** l'ora di partenza;
3. **oggetto e titolo**, già scritti («Promemoria: il link della diretta»,
   «Come collegarti alla diretta»): cambiali se vuoi. Nell'email l'oggetto
   diventa «Oggetto - nome dell'evento»;
4. una **nota** facoltativa, in cima all'email: **solo testo**, al massimo 500
   caratteri e 12 righe, **niente HTML e niente collegamenti scritti a mano**
   (il servizio li rifiuta: il collegamento giusto c'è già, e un link scritto a
   mano in un'email della diretta è proprio quello che un truffatore vorrebbe
   imitare).

Il resto dell'email è quello dei promemoria: evento, data e orario, l'email
con cui si entra, il pulsante **«Accedi alla diretta»** con l'indirizzo per
esteso, «Non trovi la password? Usa «Password dimenticata?»» con il
collegamento, l'assistenza, la frase dello Spam. **Mai la password.**

Prima di salvare: **«Anteprima»** (l'email come la riceve un partecipante, con
un nome di esempio, qui nella pagina), **«Invia email di prova a me»** (con la
scritta EMAIL DI PROVA: nessun partecipante la riceve) e la **conferma**, che
dice l'ora, quante persone lo riceverebbero oggi e, se c'è un tetto
giornaliero, avvisa quando in quel giorno non ci stanno tutte.

**Modificare, annullare, fermare.** Finché non è partito: «Modifica» e
«Annulla il promemoria» (con la conferma). Da quando il lavoro programmato
comincia a mandarlo si può solo **«Ferma»**: chi l'ha già ricevuto l'ha
ricevuto, gli altri no (il giro in corso si ferma al gruppo successivo). Al
massimo 10 promemoria in programma per evento.

**Come parte.** Dal lavoro programmato ogni 5 minuti, dall'ora scelta fino alla
fine dell'evento, **una volta sola per persona** (anche con due giri insieme o
un giro interrotto, come i promemoria automatici), dentro il tetto giornaliero
e al massimo al 70 % di quello (`DIRETTA_PROMEMORIA_PERCENTO`, §3): lo spazio
che resta è delle credenziali e di «Password dimenticata?»; chi non ci sta lo
riceve il giorno dopo. Non parte a evento **terminato** o finito, né dopo
«Annulla» o «Ferma».

**Niente parte senza una tua scelta**: un promemoria in più esiste solo se lo
programmi e lo confermi. Passa tutto dal servizio (solo i gestori); la raccolta
`programmate` di Firestore è chiusa ai browser, anche al gestore; nei log solo
numeri, mai indirizzi o testi.

**L'avviso della differita** (dall'11 dicembre 2026). Accanto a «Programma un
promemoria», il pulsante **«Avvisa che la differita è disponibile»**: un'email
che dice che la registrazione c'è e si guarda dalla pagina della diretta.
Funziona come un promemoria in più, con queste differenze:

- si programma **solo con la modalità differita scelta e il video salvato**
  (scheda *Regia*, «Webinar o differita», §6.11): senza, il pulsante dice di
  farlo prima. Si programma anche a evento terminato o finito (è proprio il
  suo momento), **da adesso a 60 giorni**; il modulo propone l'ora fra 5
  minuti;
- **a chi**: «Tutti quelli che hanno ricevuto le credenziali» oppure **«Solo
  chi non ha seguito la diretta»** (nessuna presenza registrata: la stessa
  regola dell'email dopo l'evento, §6.10); accanto, quante persone oggi.
  Esclusi come sempre «da confermare», senza credenziali, disattivati, tolti
  dall'evento;
- **oggetto e titolo** già scritti: «La differita è disponibile» (nell'email
  «La differita è disponibile - nome dell'evento») e «Guarda la differita»;
  la nota facoltativa con le stesse regole;
- l'email: «è disponibile la registrazione di «evento», in diretta *giorno*:
  la guardi quando vuoi», l'email con cui si entra, il pulsante **«Guarda la
  differita»** (la pagina della diretta dell'evento), «Password
  dimenticata?», i comandi (pausa, indietro, avanti), che la differita si
  trova anche dalla pagina dell'evento e dalla home, l'assistenza, la frase
  dello Spam. **Mai la password**;
- **parte dall'ora scelta, ma solo a diretta terminata e con la differita
  attiva**: prima resta **«in attesa»** (con il motivo: «parte quando la
  diretta è terminata» o «parte quando la modalità differita è attiva, con il
  video»), al massimo 30 giorni dall'ora scelta, poi **non partirà**. Se a
  metà invio si torna alla modalità webinar, il giro si ferma; chi non l'ha
  ancora ricevuta la riceve quando la differita torna.

Il resto è uguale: anteprima, «Invia email di prova a me», la conferma con
l'ora e il numero, una volta sola per persona, il tetto al 70 %, modifica e
«Annulla l'avviso» finché non parte, poi solo «Ferma». Nell'elenco: «Avviso
della differita: «oggetto»». Dopo la fine dell'evento «Programma un
promemoria» non serve più e lo dice, rimandando qui. Il codice:
`lib/diretta-programmate.js` (genere `differita`) e `lib/diretta-mail.js`
(`differita`).

### 6.10 L'email dopo l'evento: sondaggio e richieste di B2B (scheda *Email*)

Nella scheda *Email*, il riquadro **«Dopo l'evento: sondaggio e richieste di
B2B»**. Si accende con **«Invia l'email dopo l'evento»**: l'email parte da
sola **N minuti dopo la fine** dell'evento (predefiniti 15, da 0 a 1440) a
tutti quelli che hanno ricevuto le credenziali (account attivo, ancora
nell'evento; mai «da confermare», «respinta», tolti), anche a evento
**terminato**. **La fine è il «Termina» della regia**: se la diretta va
oltre l'orario, l'email aspetta (al massimo due ore dopo l'orario di fine,
se la regia se ne dimentica); se finisce prima, parte prima; senza diretta
conta l'orario di fine dell'evento (un «Termina» di prima dell'inizio, una
prova della mattina, non conta). Con **«Annuncia la differita»** (accesa di
base) l'email dice anche «nei prossimi giorni metteremo a disposizione la
differita»: a chi non si è collegato per prima cosa, a chi c'era in fondo. Chi ha seguito la diretta (una presenza registrata) legge
«Grazie per aver partecipato», gli altri «Grazie per esserti iscritto».

Nell'email due pulsanti, con un **collegamento personale** (l'evento e la
persona, firmati dal servizio con una chiave casuale in
`stato/segretoSondaggio`): **«Rispondi al sondaggio»** (quattro voti da 1 a 5,
un commento, i temi per un prossimo incontro) e **«Chiedi un incontro B2B»**
(di che cosa: i temi del webinar, altri, tutti e due; la richiesta scritta;
quando, facoltativo). Le domande sono facoltative, ma **a ogni invio servono i
dati di chi risponde, tutti obbligatori: nome, cognome, email, telefono,
azienda e ruolo** (dal 10 dicembre 2026). La pagina li propone già scritti:
quelli dell'ultima risposta, se no quelli dell'iscrizione (telefono e ruolo
vanno scritti); le risposte tengono quelli scritti nel modulo, con l'email
dell'iscrizione accanto se è un'altra. Niente password: chi ha il collegamento
risponde con il nome di quella persona (lo dice l'email: «non inoltrare»). Si
può tornare e cambiare le risposte (vale l'ultima; una richiesta di B2B da
sola non cancella i voti dati prima); al massimo 3 richieste di B2B per
persona; la pagina si chiude 60 giorni dopo la fine.

**Le richieste di B2B** partono **subito**, una email sola agli indirizzi
scritti nel riquadro (al massimo 8; se non ce n'è nessuno, all'assistenza),
con nome, email, telefono, azienda, ruolo (come scritti nel modulo), la
richiesta e i voti: per rispondere basta «Rispondi», la risposta va all'email
scritta nel modulo. Se Brevo non risponde, la
richiesta resta salvata e la riprova il lavoro programmato (fino a 5 volte);
con il tetto del giorno pieno aspetta, senza contare i tentativi, che ci sia
posto.
Gli indirizzi stanno in `dopoEvento/{evento}` di Firestore, chiusa ai browser
come `sondaggi` (le risposte) e `sondaggiProve`: **non** nel codice, **non**
nel documento pubblico dell'evento.

Nel riquadro: quando parte e a quante persone, quante ne sono partite, le
medie dei voti, le richieste di B2B (con lo stato della notifica) e i
commenti, e **«Scarica le risposte (CSV per Excel)»**. **«Invia email di prova
a me»** manda al gestore l'email con collegamenti di prova (Mario Rossi, valgono
7 giorni): le risposte di prova non si mescolano a quelle vere e la richiesta
di B2B di prova arriva solo al gestore. Tetto giornaliero: al massimo il 90 %.
Le prove: `dopo.prova.js`.

### 6.11 Webinar o differita (scheda *Regia*)

Finita la diretta, la registrazione nella stessa pagina della diretta, solo
per chi ha le credenziali dell'evento (dal 10 dicembre 2026): un video su
**Mux** (consigliato, dall'11 dicembre 2026), il video salvato su **Castr** o
un video di **YouTube**. Ogni evento, anche i webinar futuri, ha la sua
**modalità** e il suo video:

- **modalità webinar** (quella di partenza): l'attesa, la diretta e, alla
  fine, «La diretta è terminata»;
- **modalità differita**: finita la diretta, al suo posto il video, che
  ognuno guarda quando vuole.

**Il video da Mux (consigliato).** Mux ha un piano gratuito, con un numero
limitato di video e di minuti visti al mese (i limiti sono quelli del sito di
Mux), e il video si vede anche in una finestra in incognito, senza il
controllo «non sei un bot» che YouTube può chiedere a chi non ha fatto
l'accesso a Google. In Mux carica il file del video con la riproduzione
**pubblica («public»)** e aspetta che sia pronto («Ready»); poi apri il video
e copia il link del **player** (`https://player.mux.com/…`) o il codice
«embed». Vanno bene anche il link da condividere
(`https://player.mux.com/watch/…`, la pagina del video a tutta pagina) e il
link del flusso (`https://stream.mux.com/….m3u8`): si salva il player dello
stesso video. La riproduzione firmata («signed») non
va: il player chiederebbe un token, e la pagina salva solo l'indirizzo del
player, senza parametri. Mux vale **solo per la differita**: per la diretta il
campo del player lo rifiuta (`sorgente-video.js`: `leggi` e `perAzoto` non lo
conoscono; `player-azoto.js` lo accetta solo con l'opzione `differita`).

**Il video da Castr.** Se la diretta è su Castr: finita la diretta, in Castr
apri la diretta, scheda **«Live to VOD»**, e premi **«Save as VOD»** entro 3
giorni (dopo, la registrazione temporanea si cancella). Il video passa in
**«Video Hosting»**, dove resta finché non lo si cancella (lo spazio dipende
dal piano di Castr): da lì copia l'**«Embed Link»** (o il codice «Embed»). Il
player della diretta (`player.castr.com/live_…`) non va bene: a diretta
finita non mostra la registrazione; la gestione e il servizio lo rifiutano e
dicono come salvare il video.

**Il video da YouTube.** Carica la registrazione come video **«Non in
elenco»**, con «Consenti incorporamento» attivo, e copia il link con
«Condividi». Chi lo apre in una finestra in incognito (o senza l'accesso a
Google) può trovare il controllo «non sei un bot» di YouTube.

**Come si fa.** In gestione scegli l'evento in alto, poi scheda *Regia*,
riquadro **«Webinar o differita»**: scegli **«Modalità differita»**, incolla
il link del video (o il codice «embed» di Mux o di Castr: si salva solo
l'indirizzo del player, senza parametri né autoplay), premi **«Prova il
video»** (il servizio controlla il player di Mux o di Castr, o chiede a
YouTube se il video c'è e si può incorporare; sotto il campo l'anteprima) e
premi **«Salva»**. La regola dei link è in `sorgente-video.js`
(`perDifferita`), la stessa per la gestione e per il servizio. Con la diretta
già terminata, chi è nella pagina vede comparire la differita da solo; se non
è ancora terminata, compare a «Termina la diretta» (la conferma lo dice). Il
link si può salvare anche in modalità webinar, per passare alla differita più
tardi; tornando alla modalità webinar i partecipanti tornano alla pagina di
fine diretta e il video resta salvato; svuotando il campo il link si cancella
(e la pagina torna in modalità webinar). Con un altro link, restando in
modalità differita, chi guarda passa al nuovo video. La riga «Adesso:» dice a
che punto è. La scheda *Evento* rimanda qui, sotto «Tipo di player».

**Dirlo ai partecipanti.** Salvata la differita: nella scheda *Email*,
**«Avvisa che la differita è disponibile»** (§6.9), a tutti o solo a chi non
ha seguito la diretta. Sul sito, per il webinar del 10 dicembre: nella pagina
del webinar, dopo la fine, la sezione `#diretta` dice **«La differita è
disponibile»**, a chi è riservata (email e password della diretta) e ha il
pulsante **«Guarda la differita»** verso `/diretta/?e=webinar-2026-12-10`
(`[data-diretta-conclusa]`, acceso da `assets/diretta-stato.js`); in home la
scheda del webinar, dal giorno dopo, sta nel gruppo **«In differita»** in
cima agli eventi, con «Differita disponibile», la nota su chi la può guardare
e «Guarda la differita» verso quella sezione, **fino al 31 gennaio 2027**
compreso; poi passa da sola fra gli eventi passati. La data è
`data-event-replay-until` della scheda in `index.html` (con
`data-event-badge-replay`, `data-event-link-replay`,
`data-event-href-replay`; il gruppo `.events-group--differita` parte vuoto e
nascosto, lo riempie `script.js`): per un altro evento con la differita
bastano quegli attributi sulla sua scheda. Se la differita si toglie prima,
togli anche `data-event-replay-until` (o anticipane la data).

**Per guardare la differita bisogna essere iscritti** (dall'11 dicembre
2026). Le iscrizioni restano aperte anche dopo la fine: chi non era iscritto
si iscrive dal modulo della pagina dell'evento e, confermato l'indirizzo,
riceve **«Le tue credenziali per la differita»** (la password, il pulsante
«Guarda la differita», nessun orario). Servono due cose nella gestione:
l'interruttore della scheda *Evento* **«Invia la password a chi si iscrive
dal modulo del sito, dopo che ha confermato l'indirizzo»** acceso, e la
**modalità differita** attiva con il video (scheda *Regia*). A evento
terminato o finito, il servizio iscrive dal modulo **solo** con la differita
attiva (`accettaIscrizioni` in `lib/diretta-iscrizione.js`, usata anche dalla
riconciliazione); tolta la differita, il modulo non iscrive più nessuno, e
accanto all'interruttore la gestione lo dice. L'email delle credenziali
sceglie da sola la versione: evento concluso (terminato, o con la fine
passata) e `differita` attiva nel documento pubblico → credenziali per la
differita; altrimenti quelle di sempre (vale anche per «Invia le credenziali»,
«Invia ora» e l'email di prova). Sul sito, per il webinar: nella pagina, dopo
la fine, la sezione delle iscrizioni dice **«Iscriviti per guardare la
differita»** (senza orario, agenda né «in diretta»; `[data-webinar-prima]` e
`[data-webinar-dopo]` di `webinar_dicembre_2026/index.html`, scambiati da
`script.js`), la sezione `#diretta` conclusa invita a iscriversi, e in home la
nota della scheda dice che per guardarla serve l'iscrizione. Le email del sito
(«Richiesta di conferma», «Indirizzo confermato», e la pagina
`/conferma_email/`) parlano della differita e non allegano più l'agenda
(`differita: true` del webinar in `DETTAGLI_EVENTO` di
`email-service/lib/conferma-email.js`, `inDifferita`). I solleciti automatici
della conferma (`lib/giro-conferme.js`) si fermano comunque alla fine
dell'evento: parlano del webinar «in programma».

**Che cosa vedono i partecipanti.** Il video nel nostro riquadro; nella
testata il bollino «Differita».

- **Mux e Castr**: il loro player, con i suoi comandi (play, pausa, barra del
  tempo, audio, schermo intero), come la diretta di Castr
  (`player-azoto.js`, con l'opzione `differita`); parte quando si preme play.
  Resta il nostro pulsante «Schermo intero»; i testi della pagina parlano dei
  comandi del video, senza il nome della piattaforma (`data-piattaforma` della
  vista: `mux` o `castr`; i testi `.dif-suoi`). La pagina non ricorda il punto
  in cui ci si è fermati: i comandi sono quelli del player.
- **YouTube**: il video fermo, con **«Guarda la differita»**. Si guarda con i
  nostri comandi: play e pausa, la barra del tempo, indietro e avanti di 10
  secondi, audio e volume, schermo intero; da tastiera spazio, frecce, M e F.
  Niente titolo, logo, link o video consigliati di YouTube: in pausa e alla
  fine compare la nostra schermata. Ognuno va per conto suo e **riprende dal
  punto in cui si era fermato**, con «Guarda dall'inizio». Il punto resta sul
  suo dispositivo, nel browser: solo i secondi e un'impronta del video, mai il
  link.

**La qualità.** Con Mux e con Castr la regola il loro player in base alla
connessione. Con YouTube la sceglie YouTube, come sul suo sito, in base alla
grandezza del riquadro e alla connessione, fino alla risoluzione caricata. Il
player di YouTube senza i suoi comandi non lascia scegliere la qualità: a
schermo intero e con una buona connessione YouTube passa da solo all'alta
definizione. Per averla: caricare il file originale (almeno 1080p) e
aspettare che YouTube finisca di elaborare l'HD, che arriva qualche minuto
dopo la versione a bassa risoluzione.

**Dove sta il link.** Nel documento riservato `eventiDifferita/{idEvento}`
(`url`, e `attiva`: la modalità differita), chiuso ai browser, anche al
gestore: lo legge e lo cambia il servizio (azione `evento-differita`). Nel
documento pubblico dell'evento c'è solo `differita` (sì o no) e, **solo a
evento terminato** e in modalità differita,
`differitaId`: il player del video (di Mux, di Castr, o youtube-nocookie), che
la pagina mette nel suo iframe, come per la diretta di Castr o per la
registrazione che sembra una diretta (§13.1). Rimandando l'evento in onda, il
video sparisce dal documento pubblico; quando termina di nuovo, torna. Fuori
dall'iframe il link non compare da nessuna parte nella pagina. Il limite è
quello di ogni video incorporato (§5.5): chi sa leggere il codice della pagina
può ricavare l'indirizzo del player (su Mux il video è «public», su YouTube
«Non in elenco»: non privati). Nella CSP della pagina e della gestione,
`frame-src` ammette `https://player.mux.com` accanto agli altri player.

**Le presenze.** Guardare la differita non conta come presenza: niente
segnali, niente minuti negli *Ascolti*, nella stampa e nell'email dopo
l'evento. Contano solo i minuti della diretta.

Le prove: `player-youtube.prova.js` (il player in modalità differita, con un
YouTube finto), `pagina.prova.js` (anche con un Castr e un Mux finti),
`gestione.prova.js`, `regole.prova.js` e, nel servizio,
`diretta-video.prove.js` e `diretta-prova-link.prove.js`. I video delle prove
sono finti (`ngbDiffer01`, `ngbDifferCastr1`, `ngbDifferMux01`): nessun video
vero nel codice.

## 7. L'email come accesso, doppioni, password

**Si entra con l'email.** Nessun nome utente: la persona scrive l'indirizzo
email con cui si è iscritta e la password che le abbiamo mandato. L'email si
confronta senza maiuscole e senza spazi (anche quelli invisibili che arrivano
da Excel, e un `mailto:` davanti); punti e `+` restano come sono. È una sola
regola (`email-service/lib/diretta-email.js`), la stessa per pagina, gestione e
servizio.

**Ogni evento, i suoi partecipanti (dal 25 novembre 2026).** Gli iscritti di
un evento sono distinti da quelli degli altri: **in un evento un'email = un
account = una persona**, ma la stessa email in due eventi sono **due account
diversi**, ognuno con il suo nome, la sua password e le sue credenziali.
1. Se l'email è già nell'evento, o compare due volte nel file, non si crea
   niente di nuovo. Ricaricare lo stesso file non crea niente. Chi era stato
   tolto dall'evento ci torna con il suo account.
2. **Un'email già usata in un altro evento** (dalla stessa persona o da
   un'altra, anche con un altro nome) non è un problema e non si segnala: per
   questo evento nasce un account suo, e l'account dell'altro evento non si
   tocca (né il nome, né la password).
3. **La stessa email per persone diverse dello stesso evento** (nel file, o
   rispetto a chi c'è già con un altro nome) è da correggere prima di creare:
   con l'email come accesso non può valere per due persone. L'anteprima la
   segna in rosso e "Crea gli account" resta spento.
4. **L'accesso.** Si entra sempre con email e password: con più account per la
   stessa email (uno per evento) entra quello di cui è la password, provato per
   primo quello dell'evento del link (`?e=`). Con le credenziali di un altro
   evento sul link di questa diretta non si entra: la pagina dice per quale
   evento sono quelle credenziali, e non apre mai un'altra diretta al posto di
   quella dell'invito. Se sul dispositivo era rimasto aperto l'account di un
   altro evento, la pagina esce e chiede di entrare con le credenziali di
   questa diretta. **«Password dimenticata?»** dalla pagina di un evento
   reimposta l'account di quell'evento (l'email dice di quale evento è la
   password); senza un evento, ne parte una per ogni account dell'email.
5. **Garanzia tecnica.** Ogni email si **prenota** con una transazione nel
   server (`indirizzi/{email}`, con `perEvento.{evento}` → l'account di quel
   evento; gli account nati prima di questa regola, con più eventi, restano
   validi per i loro eventi): due caricamenti contemporanei, o un caricamento
   e un'iscrizione dal modulo del sito nello stesso momento, non possono
   creare due account per la stessa email nello stesso evento. Le prove lo
   dimostrano (§10).

**L'email tecnica.** Dietro ogni persona c'è un account Firebase con un'email
tecnica che nessuno vede e a cui non arriva niente
(`p3f9c…@utenti.diretta.nextgenerationbusiness.it`, un codice interno): la
password si prova solo attraverso il nostro servizio, con il blocco dei
tentativi, e cambiare l'email di una persona non tocca l'account.

**Le password.** Generate dal servizio: 10 caratteri, senza quelli che si
confondono (0/O/o, 1/l/I/i), sempre con maiuscole, minuscole e cifre. Non
vengono **mai** salvate: esistono solo nel momento in cui si impostano
sull'account e si mettono nell'email (o si mostrano una volta in gestione con
"Nuova password da comunicare a voce"). Per questo **"Reinvia credenziali"
genera una password nuova**: quella vecchia non la conosce più nessuno.

**Nelle email solo il pulsante, mai il collegamento per esteso (dal 28
novembre 2026).** Le email della diretta (credenziali, promemoria, email
programmate, «Password dimenticata?», l'accesso dei gestori) e quella
dell'area riservata per impostare la password portano il collegamento **solo
nel pulsante** («Accedi alla diretta», «Scegli la nuova password», «Imposta la
password») e nelle parole-collegamento («Password dimenticata?», «pagina
dell'evento», «home del sito»): niente «Se il pulsante non funziona, copia
questo indirizzo» e niente «vai su <indirizzo>», come nelle altre email del
sito. Le credenziali hanno solo il riquadro «Le tue credenziali» (l'email con
cui si entra e la password) e il pulsante, senza una frase prima che le
ripeta. Il
collegamento scritto c'è solo nella **versione di solo testo** che accompagna
ogni email (la mostrano i programmi di posta che non sanno mostrare i
pulsanti), una volta, nella riga del pulsante. Anche l'anteprima delle email
programmate nella gestione mostra il pulsante («[ Accedi alla diretta ]») e non
l'indirizzo.

**Quando partono le email con la password.** Mai da sole:
- **i primi iscritti**: carichi il file in gestione e crei gli account (nessuna
  email parte); le credenziali partono **quando decidi tu**, con "Invia le
  credenziali" nella scheda *Email*;
- **una persona aggiunta a mano** (*Partecipanti* → «Aggiungi un
  partecipante»): nessuna email all'aggiunta; «Invia ora le credenziali»
  (operazione `invia`) manda quello che manderebbe «Invia le credenziali».
  «Reinvia credenziali» della riga fa invece **sempre** una password nuova;
- **chi si iscrive dopo**, dal modulo del sito: se nella scheda *Evento* è
  acceso **"Invia la password a chi si iscrive dal modulo del sito, dopo che ha
  confermato l'indirizzo"** (spento di base), chi si iscrive online dal modulo
  della pagina dell'evento ha subito l'account, ma **la password parte solo
  dopo che ha confermato il suo indirizzo** con il pulsante «Conferma il tuo
  indirizzo email» della mail del sito: il modulo lo può usare chiunque, con
  qualunque indirizzo (anche scritto male, o di qualcun altro), e così nessuna
  password va a una casella che la persona non ha dimostrato di avere. Fino al
  clic nella gestione è **«da confermare»**; al clic riceve subito l'email con
  la password e il collegamento alla diretta dell'evento (anche se ha già un
  account per un altro evento: la password è nuova e quella di prima non vale
  più, e l'email lo dice), una volta sola anche se clicca due volte. La conferma d'ufficio dell'area riservata (il "pregresso") non fa
  partire niente: conta solo il clic della persona. Se Brevo non risponde,
  l'email resta in coda e parte appena possibile. Accendilo dopo aver caricato
  e inviato la prima lista. Il modulo è pubblico, quindi ha dei **limiti**,
  contati al clic (è lì che parte l'email): al massimo
  `DIRETTA_MODULO_RETE_ORA` (50) all'ora dalla stessa rete e
  `DIRETTA_MODULO_ORA` (300) all'ora in tutto fanno partire la password da
  sole; oltre, la password resta **"da inviare"**, con il motivo scritto
  accanto nell'elenco dei partecipanti: la mandi tu con "Invia le credenziali"
  o "Invia ora". Su Vercel il modulo del sito e la pagina della conferma **non
  aspettano** il lavoro della diretta: rispondono subito, nello stesso tempo
  per un indirizzo nuovo e per uno già iscritto (se aspettassero, il tempo
  della risposta direbbe chi è già iscritto). Accanto all'interruttore la
  gestione dice **da quando** è acceso: vale per chi si è iscritto da quel
  momento, anche se conferma dopo (spento e riacceso, si riparte dal nuovo
  momento); a interruttore spento il clic non manda niente. A evento
  terminato (o finito) il modulo iscrive ancora **solo con la modalità
  differita attiva**: la password serve a guardare la registrazione, e
  l'email è «Le tue credenziali per la differita» (§6.11).
- **chi non conferma**: nella scheda *Email* il riquadro «N persone iscritte
  dal modulo del sito non hanno ancora confermato l'indirizzo» (e il
  conteggio «da confermare») ha **«Copia gli indirizzi»** (per scrivere loro,
  in Ccn) e **«Invia anche a loro»**: la password parte senza aspettare il
  clic, dopo una conferma che ricorda il rischio (un indirizzo scritto male
  può essere di qualcun altro). Conviene farlo poco prima dell'evento, per
  esempio il giorno prima. «Invia le credenziali» non li raggiunge; "Invia
  ora" dalla scheda *Partecipanti* sì, una persona per volta. Se correggi
  l'email di una persona «da confermare», passa «da inviare» (la mandi tu).
  «Password dimenticata?» funziona anche per loro: il collegamento arriva alla
  loro casella.
- **se in quel momento qualcosa non va**, nessuno resta senza password:
  1. il modulo di Napoli ha **una strada sola**, il servizio (il foglio
     Google non riceve più le iscrizioni di Napoli): la pagina aspetta la
     risposta e, se il servizio non risponde o dice di no, mostra l'errore e
     la persona riprova. Un'iscrizione che non è arrivata al servizio, quindi,
     non esiste da nessuna parte e chi l'ha fatta lo sa. La diretta aggiunge
     alla chiamata solo il percorso della pagina (`percorso`);
  2. se invece la scheda è salvata ma il lavoro della diretta non riesce (per
     esempio il progetto della diretta non risponde in quel momento), il
     **lavoro programmato, ogni 5 minuti, fa la
     riconciliazione**: per ogni evento con l'interruttore acceso rilegge
     (solo in lettura, dal progetto dello studio: le schede del modulo le
     salva il sito prima di chiamare la diretta) le schede **online**, non
     annullate, arrivate **da quando l'interruttore è acceso**, della pagina
     dell'evento (la stessa regola del modulo, ma sulla sola etichetta della
     pagina: il percorso nella scheda non c'è). Chi non ha ancora l'account
     con l'evento lo riceve («da confermare», o in coda se aveva già
     confermato: allora la password parte nello stesso giro); chi c'è già
     non riceve niente (anche se la sua password aspetta te). Una seconda
     passata rilegge le schede **confermate** (da quando l'interruttore è
     acceso): se il clic sulla conferma non è arrivato alla diretta, lo
     ritrova, la persona passa in coda e la password parte nello stesso
     giro; la conferma d'ufficio non conta. Valgono gli
     stessi limiti del modulo: il 60 % del tetto giornaliero e il limite
     orario complessivo, oltre il quale la riconciliazione **aspetta l'ora
     dopo** (non crea account "trattenuti": ci riprova da sola). Ricorda fino
     a dove è arrivata, quindi un giro dopo l'altro non rilegge niente; lascia
     stare le schede arrivate da meno di 2 minuti (le sta ancora lavorando il
     modulo). Se la chiave del progetto dello studio manca o la lettura non
     riesce, salta quel giro e il resto del lavoro programmato va avanti. I
     due progetti Firebase restano separati: il servizio **legge** le schede
     del sito, non scrive niente nel progetto dello studio e non copia nella
     diretta altro che nome, cognome, azienda ed email di chi iscrive.

**Chi annulla dal sito esce da solo.** Dal collegamento della conferma
dell'iscrizione (la pagina *Completa iscrizione*) una persona può annullare il
suo posto, o, in un ordine con più posti, quello di un collega. Se il posto è
**online** (per gli altri posti, se hanno un'email), la diretta, subito e
senza che tu faccia niente: toglie **quell'evento** dal suo account (gli altri
eventi restano), cancella le credenziali di quell'evento **non ancora
partite** ("da inviare" o "in coda": non partiranno più; quelle già partite
restano come storia), segna sul profilo quando ha annullato e ti lascia una
riga **"Iscrizione annullata dal sito"** fra le iscrizioni da verificare. Vale
sempre, anche con l'interruttore spento (anche per chi avevi caricato tu dal
file), ma non per un evento già finito (l'esportazione delle presenze deve
restare com'è). La persona non legge più l'evento **da subito**, anche se la
pagina era aperta: il suo token direbbe ancora l'evento per un'ora al massimo,
ma le regole di Firestore guardano anche l'elenco degli eventi tolti
(`sessioni/{uid}.eventiTolti`), e la pagina, al primo segnale di presenza
rifiutato (entro un paio di minuti), dice **"Non sei più iscritto a questa
diretta"** (non un errore tecnico); rientrando, lo stesso. Due eccezioni: chi si
era iscritto **due volte** e annulla una sola delle due schede resta dentro
(l'altra iscrizione è ancora valida); e se con quell'email nell'evento c'è
l'account di **un'altra persona** (un collega con lo stesso indirizzo), non si
tocca niente e la riga te lo dice. Se la persona **toglie l'annullamento**
(ricompila i suoi dati): con l'interruttore acceso rientra come chi si iscrive
dal modulo (l'evento torna; riceve le credenziali con una password nuova,
come sempre, qui sotto: subito se quella scheda era già confermata con il
clic, altrimenti al clic); con l'interruttore spento non rientra
da sola e ti lascia una riga **"Annullamento ritirato"**: se deve seguire la
diretta, la carichi tu con il file. Anche il tuo "Togli da questo evento"
nella gestione chiude l'evento da subito, allo stesso modo (prima valeva
dal rinnovo del token, fino a un'ora).

**Ogni evento, le sue credenziali (dal 25 novembre 2026).** Ogni evento è un
invito a sé: quando partono le credenziali di un evento («Invia le
credenziali», «Invia ora», «Reinvia», il modulo del sito) partono **sempre con
una password nuova** e con il collegamento alla **diretta di quell'evento**
(`/diretta/?e=<evento>`, nel pulsante «Accedi alla diretta»). Anche a chi una
password l'aveva già:
le credenziali di un altro evento, una password detta a voce ("Nuova password
da comunicare a voce"), una scelta con **"Password dimenticata?"**, o è già
entrato. Con gli account distinti per evento (vedi «Ogni evento, i suoi
partecipanti») la password nuova vale per l'account di quell'evento e prende il
posto di quella che l'account aveva, e l'email lo scrive in testa («Questa
password sostituisce quella che usavi finora…», «Questa email sostituisce le
precedenti…»; per gli account di prima, con più eventi, anche «Avevi già
ricevuto le credenziali per un altro evento…»: lì la password è una per tutti i
loro eventi, e chi in quel momento segue un'altra diretta viene scollegato
entro un'ora e rientra con quella nuova). L'avviso
"Sei iscritto anche a…" senza password, che si mandava prima a chi una
password l'aveva già, **non parte più** (nelle email di prova non c'è più).
Chi per un evento aveva ricevuto solo quell'avviso (prima di questa regola) non
ha le credenziali di quell'evento: nell'elenco la sua riga lo dice, e nella
scheda *Email* compare un riquadro con **«Invia loro le credenziali (N)»**, che
le manda a tutti loro in un colpo solo (con la conferma, in coda come le
altre), con la password nuova e il collegamento alla diretta dell'evento. Se correggi
l'email di una persona, quello che era successo prima (credenziali,
reimpostazioni, accessi) era di un'altra casella: l'email al nuovo indirizzo
non ne parla.

**Iscrizioni dal modulo da verificare.** Nella scheda *Partecipanti*, il
riquadro **"Iscrizioni dal modulo da verificare"** (compare solo quando c'è
qualcosa) raccoglie quello che arriva dal sito e che devi vedere. Due casi in
cui la diretta non iscrive da sola chi arriva dal modulo: l'email è **già
l'account di un'altra persona** (due colleghi con `info@…`: la seconda persona
non finisce nell'account della prima, che non si tocca) e l'indirizzo che il
modulo del sito ha accettato ma la diretta **non accetta** (accenti, punto
prima della @…); nessun account, nessuna email, l'iscrizione al sito resta
valida: sistema a mano (per esempio chiedi un indirizzo suo e caricala con il
file). E due casi che non chiedono di sistemare niente, ma che devi sapere: le
iscrizioni **annullate dal sito** (già tolte dall'evento) e quelle **riattivate
con l'interruttore spento** (non sono rientrate da sole). Poi premi "Segna come
vista": la riga esce dall'elenco ma **resta nel database** del servizio (con
chi l'ha segnata e quando), e se la stessa persona ci ricasca torna da vedere.
La riconciliazione (qui sopra) non riapre mai una riga che hai già visto.

**Email o password sbagliate.** La risposta è sempre "Email o password non
corretti.", nello stesso tempo (mai prima di 0,9 secondi, più fino a 0,3 a
caso: sopra il tempo che servono Firestore e Google per controllare davvero
una password), sia che l'email non esista sia che la password sia sbagliata:
non si scopre chi è iscritto. Sotto ci sono "Password
dimenticata?" e **"Non sei ancora iscritto? Iscriviti qui."**, che porta al
modulo di iscrizione (indirizzo in `diretta/config.js`, campo `iscrizione`).
Un account disattivato, con la password giusta, legge "Il tuo accesso è stato
disattivato. Scrivi all'assistenza." Quando lo riattivi, i suoi tentativi
sbagliati si azzerano: entra subito, anche se nel frattempo aveva provato.

**Password dimenticata.** La persona scrive la sua email e legge sempre la
stessa risposta, nello stesso tempo, iscritta o no: "Se l'indirizzo è iscritto
alla diretta, tra poco ricevi un'email con il collegamento per scegliere una
nuova password. Controlla anche nella cartella Spam o Promozioni." Il
collegamento arriva solo a chi è iscritto (vale un'ora, una volta); a chi non è
iscritto non parte niente, e sotto la risposta c'è "Non sei ancora iscritto?
Iscriviti qui."

**Lo Spam.** Ogni email della diretta, la pagina di accesso e la pagina di
Napoli ricordano: "Non trovi l'email? Controlla nella cartella Spam o
Promozioni e segna il mittente come sicuro."

---

## 8. Sicurezza: cosa è protetto e come

- **Regole di Firestore**: un partecipante legge il proprio profilo e il proprio
  evento, nient'altro; scrive solo il proprio segnale di presenza, con l'orario
  del server e al massimo uno ogni 50 secondi. Tutto il resto lo scrive solo il
  servizio. Un evento tolto (annullato dal sito, tolto dal gestore) e un account
  disattivato si chiudono da subito, anche per il token che la persona ha già
  in mano. (Prove: [§10](#10-le-prove).)
- **Tentativi**: dopo 5 password sbagliate di fila dallo stesso dispositivo o
  rete, attesa crescente (30 s, 1 min, 2 min… fino a 15 min). In più un tetto
  largo per email da qualunque provenienza (50 errori all'ora) e uno per
  rete: al massimo `DIRETTA_TETTO_IP` password sbagliate ogni quarto d'ora
  (300 di base; finestre fisse: :00, :15, :30, :45), poi tutta la rete aspetta
  almeno 5 minuti, e comunque fino alla fine del quarto d'ora. Fino a Napoli
  il tetto era 40: con una sede aziendale da centinaia di persone dietro un
  solo IP, 40 errori arrivano in pochi minuti e fermano anche chi ha la
  password giusta; dal webinar del 2026 è 300 e si cambia da Vercel senza
  rilascio (§3, §12.1). Il tentativo
  si conta **prima** della verifica, quindi i limiti reggono anche a raffiche
  di richieste simultanee (la prova, con il tetto a 40: su 100 tentativi
  simultanei ne arrivano alla verifica 40); gli accessi riusciti restituiscono subito il loro
  tentativo, e se molte persone della stessa rete entrano nello stesso secondo
  al massimo si aspetta qualche secondo e compare "riprova", mai un blocco. Il
  blocco non è solo sul nome, apposta: altrimenti chiunque potrebbe tenere
  fuori una persona sbagliando la password al posto suo.
- **Risposte uguali**: "password dimenticata" e "primo accesso" dei gestori
  rispondono sempre con lo stesso testo e in 2,5-2,9 secondi, così non si
  scopre chi è iscritto. Anche quando Brevo o Google sono lenti: allo scadere
  dei 2,5-2,9 secondi la risposta parte comunque e l'invio finisce dopo, con
  `waitUntil` di Vercel (per questo `api/diretta-accesso.js` ha fino a 60
  secondi in `vercel.json`); ogni account può generare al massimo 3 di queste
  email al giorno. Tetti orari a finestra
  fissa: "password dimenticata" 20 richieste all'ora per rete e 200 email
  all'ora in tutto; "primo accesso" dei gestori 10 all'ora per rete e 20 email
  all'ora (tetto separato, così un'ondata di richieste dei partecipanti non
  blocca i gestori). In una raffica ne passano meno, mai di più. Anche
  "Email o password non corretti." parte sempre dopo 0,9-1,2 secondi, che
  l'email sia iscritta o no, e il modulo di iscrizione del sito risponde senza
  aspettare la diretta (`waitUntil`): nessuno dei due tempi dice chi è
  iscritto.
- **Il modulo del sito è pubblico**: dal modulo non parte **nessuna password
  verso un indirizzo che la persona non ha confermato** con il pulsante della
  mail del sito (la conferma è una richiesta dello script della pagina, che
  gli antispam che aprono i collegamenti non eseguono); le password che partono
  da sole al clic hanno un limite per rete e uno orario complessivo (tenuti
  nel progetto della diretta, in `limiti/`), e al massimo il 60 % del tetto
  giornaliero; la stessa email di un'altra persona dello stesso evento non si
  unisce mai al suo account (finisce fra le iscrizioni "da verificare"); in
  un altro evento nasce un account suo.
- **Gestori**: l'elenco sta nella variabile `DIRETTA_ADMIN_EMAILS` e si
  controlla a ogni chiamata; l'account di gestione lo attiva solo il servizio
  ("Primo accesso o password dimenticata" nella pagina di gestione), e chi
  provasse a registrarsi da solo con l'email di un gestore non passa. Togliere
  un'email dall'elenco chiude la porta subito, e il lavoro programmato
  disattiva l'account.
- **Promemoria in più** (§6.9): li programma solo un gestore, attraverso il
  servizio; la raccolta `programmate` è chiusa ai browser (anche al gestore:
  prova in `regole.prova.js`); la nota è solo testo (niente HTML né
  collegamenti, lo controlla il servizio) e nella pagina e nell'email entra
  sempre come testo; nei log solo numeri.
- **Dati nelle pagine e nelle email**: nomi, aziende e titoli non diventano mai
  codice HTML (niente `innerHTML` con dati, escape nelle email, e una Content
  Security Policy sulle pagine della diretta).
- **Separazione dall'area riservata**: progetto diverso, chiave diversa
  controllata all'avvio, nessun file in comune (prova automatica). L'unico
  ponte è una **lettura** lato server: la riconciliazione, e la stampa degli
  ascolti (per un gestore, al clic, solo gli indirizzi di chi si è collegato,
  §6.7), leggono le schede del modulo del sito con `lib/sito-iscrizioni.js`
  (la chiave dello studio, un'app firebase-admin sua, la sola raccolta
  `iscrizioni`, nessuna scrittura, nessun account; anche questo lo controlla
  la prova). Nel progetto della
  diretta non finiscono gli identificativi delle schede (contengono l'email):
  il cursore ne tiene solo le impronte.

---

## 9. Tenuta con 1000 persone: stime e piani

*Scenario: 1000 persone, diretta di 3 ore, collegate in media 3,5 ore (si entra
prima dell'inizio), 10 cambi di stato o di video durante la giornata.*

### Firestore, giorno dell'evento

Due scenari: quello della richiesta (**3 ore** di diretta, persone collegate in
media 3,5 ore perché si entra prima) e la **giornata vera di Napoli** (dalle
9.00 alle 17.30, con un'ora di pausa pranzo: persone collegate in media 7 ore).
In entrambi 1000 persone e una decina di cambi di stato o di video.

| Voce | 3 ore: letture | 3 ore: scritture | Napoli 9.00-17.30: letture | Napoli: scritture |
|---|---:|---:|---:|---:|
| Segnali di presenza (uno al minuto per persona, solo da un'ora prima a mezz'ora dopo) | — | 210.000 | — | 420.000 |
| Controlli delle regole a ogni segnale (stato dell'account; stato dell'evento quando si aggiunge un minuto) | ~390.000 | — | ~780.000 | — |
| Accessi (servizio): email, tentativi, profilo, evento, registro | ~7.000 | ~6.000 | ~9.000 | ~8.000 |
| Pagina: profilo, primo arrivo dell'evento, controllo delle regole | ~3.000 | — | ~5.000 | — |
| Ogni modifica dell'evento arriva a tutti (10 × 1000, con il controllo delle regole) | ~20.000 | — | ~30.000 | — |
| Gestione: elenchi, contatore ogni 20 s, esportazione | ~15.000 | ~1.000 | ~20.000 | ~1.000 |
| Promemoria dell'ora prima | ~2.000 | ~2.000 | ~2.000 | ~2.000 |
| **Totale** | **~437.000** | **~219.000** | **~846.000** | **~431.000** |
| Spark (gratuito): quota al giorno | 50.000 | 20.000 | 50.000 | 20.000 |
| **Blaze**, oltre la quota gratuita, prezzi `eur3` (0,06 $ ogni 100.000 letture, 0,18 $ ogni 100.000 scritture) | ~0,23 $ | ~0,36 $ | ~0,48 $ | ~0,74 $ |

**Gli ascolti** (§6.7) aggiungono, per la giornata di Napoli: le fotografie
di ogni minuto (circa 660 in finestra, da 2 ore prima a 2 ore dopo), ognuna con
una lettura per persona collegata: **~400.000-660.000 letture** e 660 scritture;
la scheda *Ascolti* ricalcola al massimo una volta al minuto (~3.500 letture con
1000 iscritti): tenuta aperta tutto il giorno **~2 milioni di letture**, aperta
ogni tanto poche migliaia. In tutto, nel caso peggiore, circa **1,5-2 $ in più**
per la giornata; nei giorni senza eventi circa 2.900 letture al giorno (dentro
la quota gratuita).

**Spark non regge in nessuno dei due casi** (le scritture finirebbero dopo
circa 20 minuti di diretta); **Blaze costa meno di 1 $ per 3 ore e circa
1,2 $ per la giornata intera**. I giorni prima (creazione degli account, invio
delle credenziali, promemoria del giorno prima) stanno quasi tutti dentro la
quota gratuita giornaliera. I prezzi di Firestore cambiano poco nel tempo ma
vanno ricontrollati sul listino (<https://firebase.google.com/pricing>): anche
raddoppiati, restano pochi euro.

Il segnale di presenza è l'unica voce che conta davvero. È **una scrittura al
minuto per persona**, con una partenza casuale nei primi 60 secondi (mai 1000
scritture nello stesso secondo: la prova di carico misura il picco), e si
manda solo nelle viste di attesa e di diretta, da un'ora prima a mezz'ora dopo
l'evento, da una sola scheda del browser. In pausa il segnale continua (serve
al contatore) ma non aggiunge minuti.

### Vercel (piano Pro)

| Voce | Chiamate |
|---|---:|
| Accessi (con la richiesta preliminare del browser) | ~3.000 |
| Gestione (contatore ogni 20 s, regia, elenchi) | ~1.000 |
| Stato "in onda" per home e Napoli (servito dalla cache CDN; alla funzione arriva circa 1 chiamata ogni 30 s per zona) | ~1.500 (Napoli: ~3.000) |
| Lavoro programmato (ogni 5 minuti) | 288 |
| Fotografie degli ascolti (ogni minuto, tutti i giorni) | 1.440 |
| Scheda *Ascolti* aperta (un aggiornamento al minuto per scheda) | ~600 |
| **Totale del giorno** | **~8.000** (Napoli: ~10.000) |

Il piano Pro include 1 milione di chiamate al mese: la diretta ne usa lo
0,6 %. Nessuna funzione è sul percorso del video: lo trasmette Azoto (a
1000 persone insieme, circa 3 Gbit/s: vanno chiesti a loro, §5.7 e §5.8).

### Firebase Authentication e Brevo

Account con email e password: gratuiti. Brevo: vedi §4 (~3.100 email).

### La prova di carico: 1000 accessi in 2 minuti

`diretta/prove/carico.sh` (emulatori di Firebase + funzioni vere del servizio
in locale + `carico.prova.js`). Prima si creano **1000 partecipanti con l'API
di gestione** (40 chiamate `crea` da 25 righe), poi
ognuno, a un istante casuale dentro i 2 minuti, fa quello che fa la pagina:
accesso con l'email, token, lettura del
profilo e dell'evento con le regole vere, primo segnale di presenza a un ritardo
casuale (0-60 s) e il secondo 60 secondi dopo. Risultato dell'ultima esecuzione,
sul codice dell'accesso con l'email (26 settembre 2026, questa macchina: 4
processori):

| Passo | n | p50 | p95 | p99 | massimo |
|---|---:|---:|---:|---:|---:|
| accesso con l'email (funzione `diretta-accesso`: blocco dei tentativi, verifica, token) | 1000 | 32 ms | 56 ms | 81 ms | 127 ms |
| accesso a Firebase con il token | 1000 | 3 ms | 6 ms | 12 ms | 35 ms |
| lettura del profilo (regole) | 1000 | 5 ms | 18 ms | 37 ms | 509 ms |
| lettura dell'evento (regole) | 1000 | 6 ms | 20 ms | 42 ms | 154 ms |
| primo segnale di presenza | 1000 | 8 ms | 24 ms | 49 ms | 69 ms |
| segnale "continua" (+60 s, regole con l'orario del server) | 1000 | 8 ms | 17 ms | 39 ms | 46 ms |
| `crea` (25 righe, nella preparazione) | 40 | 6,1 s | 6,6 s | 6,6 s | 6,6 s |

- **Errori: nessuno** su 6000 operazioni; 1000 presenze scritte, tutte con il
  secondo segnale accettato dalle regole.
- **Picco di accessi in un secondo: 16; picco di scritture di presenza in un
  secondo: 24** (su 1000 persone): la partenza casuale funziona, non arrivano
  mai tutte insieme.
- Creazione dei 1000 account: **250 secondi** (circa 4 al secondo: è il
  limitatore delle scritture su Firebase Auth, 8 al secondo, che tiene lontani i
  limiti di Google; con la pagina di gestione sono 40 gruppi da 25).
- Tutti i 1000 accessi arrivano dallo stesso indirizzo (127.0.0.1): nessuno è
  stato bloccato o rallentato dal limite per rete, che conta solo le password
  sbagliate.
- Il contatore della gestione alla fine ne vedeva 933: la prova smette di
  mandare segnali dopo il secondo, e chi era arrivato nei primi secondi aveva
  l'ultimo segnale da più di 150 secondi (la soglia del "collegato adesso").

**Cosa la prova NON dimostra.** Gli emulatori non sono i server di Google:
non applicano le quote di Spark, non chiedono gli indici compositi, non
limitano per IP né per account (`TOO_MANY_ATTEMPTS_TRY_LATER` di Identity
Toolkit) e non addebitano le letture delle regole; il servizio gira qui in
un solo processo e non su Vercel. La prova dice che il nostro codice regge il
volume **senza errori, senza contese e senza doppioni**; i tempi veri di
Google e Vercel sono di solito migliori ma vanno misurati sul progetto vero
(vedi [§12](#12-cosa-devi-fare-tu): prova con 300 accessi di prova la settimana
prima). Se Google dovesse limitare gli accessi che partono dagli IP di Vercel,
il servizio risponde "attendi un minuto" e lo scrive nel log.

---

## 10. Le prove

Tutte in `diretta/prove/` (più otto nel servizio, `email-service/prove/`).
Girano contro gli **emulatori di Firebase** (nessun progetto vero, nessuna
email vera: la posta diventa righe di un file) e con **Playwright** su
Chromium. Il video arriva da tre fonti di prova (`flusso-prova.js`); **nessuna
prova usa la rete vera di Azoto**:

- un **player di Azoto finto** al posto di quello vero, su
  `https://cdn.azotosolutions.com/cloudtv/…/player` intercettato dentro il
  browser (e, per la prova del link, dentro il servizio): una pagina "Player
  Azoto (prova)" con un suo pulsante play, che imita il vero (il rimando da
  `/player` a `/player/`), più un player che non risponde mai (i 15 secondi), uno
  che non si lascia incorporare e uno che rimanda a un altro sito. I canali
  usati nelle prove sono inventati (`livetv91`, `livetv92`…);
- una **web TV di prova** su `https://webtv.prova.test`: una diretta HLS vera
  trasmessa da **ffmpeg** (due qualità, segmenti da 2 secondi) che si può
  rompere a comando: link principale che cade, riserva, server senza CORS,
  diretta non ancora partita, pagina del player da incorporare, pagina che
  non si può incorporare. Anche la prova del link del servizio la raggiunge
  (solo nelle prove: `server-locale.js` con `DIRETTA_PROVE_WEBTV`);
- la **diretta pubblica di prova di Shaka Player** (Google), fatta apposta per
  provare i player: `https://storage.googleapis.com/shaka-live-assets/player-source.m3u8`
  e `.mpd`, sempre accesa, con più qualità e un'ora di DVR. Il browser di
  prova non esce in rete da solo: queste richieste passano da Node, senza
  cache.

```bash
cd diretta/prove
npm install                    # una volta: firebase-tools, firebase, playwright
pip install imageio-ffmpeg     # una volta, se ffmpeg non c'è già
node esegui-tutte.js           # tutte, circa 25 minuti
bash carico.sh                 # la prova di carico, circa 8 minuti
node e2e.prova.js              # solo il percorso completo
```

| Prova | Che cosa dimostra | Esito |
|---|---|---|
| `email-service/prove/diretta-email.prove.js` | la regola dell'email come accesso: maiuscole, spazi (anche invisibili, da Excel), `mailto:`, punti e `+` che restano; l'anteprima dell'import per email (nuovi, già registrati, già nell'evento, doppie nel file, email condivise da persone diverse, email mancanti o non valide); ogni evento le sue credenziali (tipoInvio sempre «credenziali», la nota giusta su quale password non vale più) | 59 verdi, 0 rossi |
| `email-service/prove/diretta-password.prove.js` | 10 caratteri, niente 0/O/o/1/l/I/i, 20.000 password tutte diverse, nessuna password (né chiave dei link firmati) nei log o in Firestore | 9 verdi, 0 rossi |
| `email-service/prove/diretta-mail.prove.js` | le email: HTML e testo, credenziali in carattere a spaziatura fissa, collegamenti (solo nel pulsante e nelle parole-collegamento: mai scritti per esteso nell'HTML; nel solo testo una volta, nella riga del pulsante), date, assistenza, niente trattini lunghi, niente HTML iniettato, promemoria mai con la password; l'email delle credenziali con l'email e la password (mai un nome utente), «Sei iscritto anche a…» (che non parte più) senza password, la frase dello Spam in ogni email; chi aveva già una password (anche scelta con «Password dimenticata?») legge che non vale più; **ogni evento, le sue credenziali**: anche chi ha ricevuto il collegamento di «Password dimenticata?», è già entrato o ha una password data a voce riceve le credenziali con una password nuova e la nota giusta, «vai su …/diretta/?e=<evento>»; le credenziali partite a un indirizzo poi corretto non contano; **le credenziali per la differita** (evento concluso, terminato o con la fine passata, e differita attiva: «Le tue credenziali per la differita», «Guarda la differita», niente orario; senza differita, prima della fine o con `differita` che non è `true`, quelle di sempre) | 319 verdi, 0 rossi |
| `email-service/prove/diretta-accesso-tempi.prove.js` | "password dimenticata" e "primo accesso" dei gestori rispondono sempre in 2,5-2,9 s, anche con Brevo lento (il resto finisce dopo, con `waitUntil`); un token scaduto fa uscire, un intoppo di Google (rete, chiavi pubbliche non scaricate) no; il gancio del modulo del sito su Vercel **non aspetta mai** la diretta (stessa risposta per lavori brevi e lunghi), e nemmeno quello dell'annullamento dal sito; vince il percorso della pagina, l'etichetta solo senza; "Email o password non corretti." mai prima di 900 ms (+ fino a 300 a caso) | 50 verdi, 0 rossi |
| `email-service/prove/diretta-video.prove.js` | il video: i link di YouTube (video, diretta, `youtu.be`, `shorts`, `embed`) diventano il player `youtube-nocookie.com`, canali e playlist rifiutati; il codice vero di Azoto (si prende solo l'indirizzo), codice malevolo (script, `onload`, `onerror`, `javascript:`, `data:`, iframe di altri siti, due iframe), solo `https://cdn.azotosolutions.com` (niente altri siti, sottodomini, porte, http); il flusso diretto HLS `.m3u8` (anche con token) e DASH `.mpd`; rifiutati con il motivo RTMP/RTSP/SRT, file video, link con credenziali, indirizzi interni, un `.m3u8` nel campo del player e viceversa; tipo di player e passaggio A↔B (`evento-player`), link principale e di riserva, sorgente scelta dalla regia, nessun link nel documento pubblico fuori onda; la copia del servizio è identica a quella del sito; **la differita**: un video su Mux (il player, senza parametri, anche dal codice «embed», dal link da condividere `/watch/` o dal link del flusso; solo per la differita: il campo del player della diretta lo rifiuta), il video salvato su Castr (il player, senza autoplay, anche dal codice «Embed») o un video di YouTube (il player youtube-nocookie); rifiutati con il loro messaggio il player della diretta di Castr (`live_…`), le pagine di Castr e di Mux che non sono il player e i canali di YouTube, la frase di sorgente-video.js per tutto il resto; il video ai partecipanti solo a evento terminato e mostrata, che sparisce rimandando in onda, nascosta e tolta, nessuna scrittura per la stessa scelta, l'azzeramento che toglie il video della differita | 388 verdi, 0 rossi |
| `email-service/prove/diretta-firma.prove.js` | i link firmati a tempo: nginx `secure_link` (con il vettore della documentazione di nginx) e Akamai EdgeAuth, durata, `validoSecondi`, acl non valide rifiutate, la chiave mai restituita | 64 verdi, 0 rossi |
| `email-service/prove/diretta-prova-link.prove.js` | la prova del link: il player di Azoto (si può incorporare? non risponde? rimanda altrove?), un indirizzo che non è di Azoto rifiutato senza nemmeno provarlo; per il flusso diretto playlist HLS principale e di una qualità, diretta o registrazione, qualità, DVR, codec, CORS su playlist e segmento, DASH, pagine incorporabili o no (`X-Frame-Options`, `frame-ancestors`), indirizzi interni rifiutati anche dopo un redirect o con il DNS che cambia, tempi e dimensioni massime; il video di YouTube (oEmbed: esiste? si può incorporare?); il player di un video di Mux, solo per la differita (anche dal codice «embed»; si può incorporare, vietato, rimanda altrove, non è una pagina, non risponde, 404; senza lettera e senza il link .m3u8 della pagina; le pagine di Mux che non sono il player rifiutate senza nessuna richiesta) | 152 verdi, 0 rossi |
| `email-service/prove/diretta-domande.prove.js` | **le domande al relatore**, dalla porta vera (`api/diretta-domande.js`) con Firestore e Auth finti: testo ripulito, troppo corto, lungo o con troppe righe, una ogni 8 secondi; non iscritto, disattivato, altro dispositivo; chiuse dopo «Termina» e con l'interruttore spento; «mie» solo le proprie (e se chi chiama è relatore); i relatori sono partecipanti segnati dalla regia (`relatore-segna`: solo iscritti all'evento, più d'uno, al massimo 10); il relatore vede le domande del suo evento (senza email), non quelle di un altro; un partecipante non segnato, un account qualsiasi con email e password: 403; account disattivato, tolto dall'evento, segno tolto: 403 da subito; «Risposta data» messa e tolta, da relatore e regia; i partecipanti con chi è collegato e chi è relatore; il segno anche nel profilo (`relatoreDi`), rimesso in pari da «mie» e da «Segna come relatore» | 73 verdi, 0 rossi |
| `regole.prova.js` | le regole di Firestore: un partecipante legge solo il suo evento e il suo profilo; presenze solo nelle forme e nei tempi previsti; account disattivato o secondo dispositivo; un evento **tolto** (annullato dal sito, tolto dal gestore) non si legge e non riceve segnali, anche con il token di prima, e la controprova; **gli ascolti** (`ascolti`, `ascoltiCache`) e il registro di «Torna alla fase iniziale» (`azzeramenti`) chiusi a tutti i browser, anche al gestore; presenze e registro non si cancellano dal browser; **i promemoria programmati** (`programmate`) né letti né scritti dal browser, nemmeno dal gestore; **la differita** (`eventiDifferita`) chiusa a tutti i browser, e `differita`/`differitaId` li scrive solo il servizio | 117 verdi, 0 rossi |
| `separazione.prova.js` | nessun collegamento con l'area riservata; un token della diretta è rifiutato dal progetto dello studio; l'unico ponte (`lib/sito-iscrizioni.js`, per la riconciliazione e la stampa degli ascolti) è in sola lettura: un'app con un nome suo, la sola raccolta `iscrizioni`, filtri solo su `ricevuto`, `emailConfermata.quando` ed `email`, nessuna scrittura, nessun account, e lo caricano solo la riconciliazione e gli ascolti | 20 verdi, 0 rossi |
| `doppioni.prova.js` | stesso file due volte, stessa email scritta in modi diversi, **tre caricamenti contemporanei** con le stesse persone, email condivise da persone diverse dello stesso evento, correzioni: **zero account doppi, in ogni evento un account per email**; **ogni evento i suoi partecipanti**: le stesse persone in un secondo evento hanno account loro (uid diversi, claims del solo evento, gli altri intatti), l'email di un account di un altro evento non è mai «condivisa», la correzione dell'email verso un indirizzo usato solo in un altro evento si può; **l'aggiunta a mano** con le stesse regole (email normalizzata, l'email di un'altra persona dello stesso evento rifiutata con il suo nome, errori sul campo, account disattivato, due aggiunte insieme = un account, una persona di un altro evento: un account nuovo per questo, origine «manuale» con chi e quando), mai un'email | 104 verdi, 0 rossi |
| `accesso.prova.js` | accesso con l'email (anche in maiuscolo o con spazi), 5 errori e attesa crescente, 20 tentativi contemporanei (ne arrivano 5), 100 password sbagliate insieme dalla stessa rete (ne arrivano alla verifica al massimo 40), raffiche di "password dimenticata" (mai più di 20 email l'ora per rete, e sul profilo resta quando è partita), risposte e tempi uguali (mai prima di 900 ms), un account riattivato entra subito anche dalla rete da cui aveva sbagliato, il "Reinvia" a chi aveva scelto la sua password dice che non vale più, gestori (anche chi si registra da solo con l'email di un gestore), stato pubblico; link della web TV salvati come indirizzo, http e RTMP rifiutati; `link-video` solo a chi è iscritto, in onda, dal dispositivo ammesso e solo con il flusso diretto; lo stato pubblico non dice mai niente del player; **la stessa email in due eventi**: entra l'account di cui è la password (prima quello del link), con le credenziali di un altro evento sul link di questa diretta 403 «altro-evento» con il titolo di quell'evento, «Password dimenticata?» dalla pagina di un evento reimposta solo il suo account (oggetto con il titolo, collegamento con `&e=`) e la password dell'altro resta | 210 verdi, 0 rossi |
| `coda.prova.js` | 1000 credenziali con rifiuti, errori, un processo ucciso a metà, blocco di Brevo, tetto giornaliero, due giri insieme: **nessuna email doppia**; promemoria una volta sola e mai con la password; ogni evento le sue credenziali (chi ha già le credenziali di un altro evento riceve quelle nuove, con il collegamento alla diretta del nuovo evento, e la password di prima non vale più); il modulo del sito al massimo al 60 % del tetto giornaliero, le credenziali del gestore passano anche dietro un lotto tutto fermo | 169 verdi, 0 rossi |
| `programmate.prova.js` | **le email programmate, lato servizio**, con gli emulatori e l'orologio spostato: i testi del gestore (obbligatori, lunghezze, 12 righe, niente HTML né collegamenti; nell'email la nota è testo), orari non validi, nel passato o dopo la fine, destinatari; chi lo riceve (credenziali «inviata» prima dell'ora, account attivo, ancora nell'evento; mai «da confermare», «da inviare», «respinta», «incerto»; «Solo chi non è ancora mai entrato»); modifica e annullamento con chi e quando, al massimo 10; il cron: niente prima dell'ora, **una email per persona anche con due giri insieme**, il collegamento dell'evento, «Password dimenticata?», mai la password; il tetto al 70 % con le credenziali che passano ancora; «in corso» si può solo fermare, e un giro in corso si ferma al lotto dopo; evento terminato o finito; anteprima e prova al gestore; le azioni della gestione (401, 403, 200, 400); nei log solo numeri; **l'avviso della differita** (genere `differita`): solo con la modalità differita e il video salvato (409), l'ora fino a 60 giorni, anche a evento finito, «Solo chi non ha seguito la diretta» (le presenze), «in attesa» finché la diretta non è terminata e la differita attiva, poi parte una volta per persona con «Guarda la differita» e mai la password; si ferma se si torna alla modalità webinar e riprende al ritorno; «non partirà» dopo 30 giorni; anteprima e prova | 119 verdi, 0 rossi |
| `dopo.prova.js` | **l'email dopo l'evento, il sondaggio e le richieste di B2B**, con gli emulatori e l'orologio spostato: la configurazione (minuti, destinatari, errori, evento sconosciuto); il cron che parte N minuti dopo la fine, solo a chi ha le credenziali; la fine vera (finisce prima, sfora e aspetta «Termina», in pausa, la prova della mattina che non conta, «Termina» dimenticato: al massimo due ore); con «partecipato» o «iscritto», una volta sola, collegamenti personali, solo pulsanti nell'HTML; firma e collegamenti rovinati; il sondaggio (voti, commento, temi, limiti, risposte cambiate); i dati di chi risponde obbligatori (nome, cognome, email, telefono, azienda, ruolo: mancanti, email e telefono sbagliati, troppo lunghi, la pagina di prima senza dati), proposti dall'iscrizione e poi dall'ultima risposta; la richiesta di B2B a tutti i destinatari, con «Rispondi» all'email scritta, ruolo, telefono, l'email dell'iscrizione e il testo protetto; una richiesta senza sondaggio che non cancella i voti; al massimo 3; la notifica rifatta dal cron, e con il tetto del giorno pieno «da rifare» senza tentativi; la pagina chiusa dopo 60 giorni; le azioni della gestione e la prova al gestore; la porta pubblica (405, 400, 200, 403); spenta non parte; «Annuncia la differita» (a chi non c'era per prima, a chi c'era in fondo; tolta, l'email non la nomina; anche nella prova); nei log solo numeri | 113 verdi, 0 rossi |
| `iscrizioni.prova.js` | **le iscrizioni dal modulo del sito**, con il modulo vero (`api/iscrizione-nuova.js`), **la conferma dell'indirizzo vera** (l'azione `conferma-email`, con la firma vera) e i due progetti Firebase separati: interruttore spento (nessun account, nessuna email), acceso (account subito, «da confermare», nessuna email; la password al clic sulla conferma), due clic insieme (una email), il clic che arriva prima dell'account (lo crea il clic), il clic a interruttore spento o a evento terminato (niente), **l'evento terminato con la differita attiva** (il modulo iscrive di nuovo, al clic «Le tue credenziali per la differita» con cui si entra; la riconciliazione lo guarda; tolta la differita, di nuovo niente; `accettaIscrizioni`), «Invia le credenziali» che non li raggiunge e «Invia anche a loro» che sì, il gestore che corregge l'email di chi aspetta la conferma, iscrizione ripetuta (una sola password), email già con un account per un altro evento (per questo evento un account suo, con le sue credenziali e il suo collegamento; quello dell'altro evento e la sua password restano; la stessa email di un'altra persona in un altro evento non è «da verificare»), pagina che non corrisponde a nessun evento, diretta non configurata (il modulo risponde come sempre), Brevo fermo (resta in coda); su Vercel il modulo risponde **nello stesso tempo** per un indirizzo nuovo e per uno già iscritto; vince il percorso della pagina; «Password dimenticata?» prima delle credenziali (la password scelta resta: «anche»); email corretta dal gestore (niente seconda password); **email di un'altra persona** e **email non accettata** (nessun account toccato, righe «da verificare»); limiti per rete, orario e 60 % del tetto (contati al clic); la conferma del sito per chi segue online (con il pulsante chiede prima il clic); su Vercel anche la pagina della conferma non aspetta l'invio; **la riconciliazione**: il servizio della diretta che fallisce durante l'iscrizione e durante il clic (la scheda del sito c'è, l'account no) e il giro del cron che crea l'account e manda la password **una volta** a chi aveva confermato, «da confermare» a chi no; il clic perso di chi aveva già l'account ritrovato dalla seconda passata (le schede confermate); la conferma d'ufficio (pregresso) che non manda niente; la scheda di prima dell'accensione che non parte nemmeno al clic; le schede di un altro evento, in sala o annullate lasciate stare, il limite orario (si aspetta l'ora dopo) e il 60 % del tetto, un secondo giro che non fa niente, la chiave del sito che manca o la lettura che fallisce; **l'annullamento dal sito**: account senza l'evento, credenziali non partite cancellate, riga «da verificare», con il token di prima le regole vere non fanno più leggere l'evento, il cron non manda niente e la riconciliazione non lo rimette dentro, chi ha un'altra scheda attiva resta, un altro posto dell'ordine esce, chi annulla prima di cliccare (credenziali «da confermare» cancellate, e il clic sulla scheda annullata non manda niente), la riattivazione con l'interruttore acceso («anche» subito se la scheda era confermata, altrimenti «da confermare» e la password al clic) e spento (solo la riga); **la stampa degli ascolti**: per chi si è collegato la scheda giusta (dell'evento, non annullata, la più recente; altrimenti quella di un altro evento, segnata), le etichette leggibili, fuori chi non si è collegato, chi era a un altro evento e chi non ha una scheda, letture a lotti di 30, niente scritture, nel log solo numeri, senza la chiave dello studio `{ sito: false }` | 192 verdi, 0 rossi |
| `pagina.prova.js` | la pagina della diretta su computer e iPhone (senza schermo intero, come Safari): accesso con l'email, senza «Non sei ancora iscritto? Iscriviti qui.» (`iscrizione` vuoto in `diretta/config.js`: il webinar è su invito; con un evento pubblico la frase torna, sotto «Entra» e sotto la risposta di «Password dimenticata?»), «Password dimenticata?» con la risposta sempre uguale e lo Spam; attesa, messa in onda, pausa dell'evento, fine e ritorno in onda, reimpostazione; **player Azoto**: un evento vecchio senza tipo di player che passa da solo alla modalità A, in onda senza indirizzo («Il video sta per arrivare»), indirizzo non ammesso (`javascript:`, http, un sito che imita Azoto: «Video non disponibile», nessun iframe, nessuna richiesta, e la CSP blocca davvero un iframe di un altro sito), player che non risponde con l'avviso a 15 secondi e «Ricarica il video»; **flusso diretto** con la web TV di prova: avvio muto con il grande «Attiva l'audio», il nostro `<video>` (niente comandi del browser, niente "scarica", niente picture-in-picture, tasto destro annullato), «IN DIRETTA», qualità, pausa e «Torna in diretta», scorciatoie, schermo intero, cambio del link senza ricaricare e senza aprire altri ascolti di Firestore, link non valido, connessione persa; e i casi difficili: un solo dispositivo con due browser veri, due schede e una congelata, localStorage bloccato, hls.js che arriva tardi, avvio automatico bloccato, anteprima del gestore, componenti di Firebase che non si scaricano; l'iscrizione **annullata dal sito con la pagina aperta** (il servizio vero): la pagina dice «Non sei più iscritto a questa diretta», anche rientrando; l'attesa con le carte staccate dalla fascia del titolo e **il quadrante del sito** nella fascia (niente riquadro né domande; il mezzo disco dal bordo destro, i testi a sinistra, il titolo della voce fra il suo punto e il disco; Milano in primo piano con il link alla sua pagina in un'altra scheda; le pagine del sito dei link che esistono; la voce vicina premuta; il video della home dietro la fascia, senza audio, che scorre e si ferma fuori dalla sua voce; l'anello che si riempie; il giro da solo; niente «Ferma»: le frecce con il numero della voce e l'annuncio, il giro che riparte da solo dopo un passo a mano, i tasti freccia, il trascinamento con il mouse di due passi, lo scorrimento di lato, tutte le voci fino a tornare alla prima; il giro che continua con il mouse sul disco e con il fuoco sul link di una voce (il fuoco passa al titolo); le voci lontane fuori dal tasto Tab; le cifre del conto che scendono e, passata l'ora con la regia non ancora in onda, il conto fermo a zero con «La diretta sta per iniziare»; niente video con «meno movimento»; tutto fermo fuori dall'attesa; sul telefono il disco dal bordo in basso sotto i testi e il titolo, le frecce grandi, la voce vicina che si preme, l'altezza della fascia che non cambia e il quadrante che gira con il dito di lato); il link con il **codice neutro** (`?e=c.…`) per un identificativo con il nome della piattaforma; il **player di Castr** (finto): a «Vai in onda» la sigla e sotto nessun iframe, poi il player con autoplay, nessuna sigla per chi entra dopo, nessuna violazione della CSP ; **le due sessioni**: la gestione aperta in un'altra scheda e un partecipante che entra nella diretta restano collegati tutti e due (prima il partecipante usciva con «La sessione è scaduta»), l'anteprima con la sessione della gestione (senza, il messaggio e non l'accesso dei partecipanti), «Esci» dalla vista del gestore che non scollega la gestione; sul telefono i comandi del video con hls.js e, a parte, l'iPhone con l'HLS letto dal browser (come Safari: il video va, niente menu delle qualità); **la differita** (a diretta terminata la pagina passa da sola al video fermo con «Guarda la differita»; audio, barra del tempo, spazio per la pausa, freccia per +10 secondi; il punto ricordato senza il link; dopo la ricarica «Riparte da…» e «Guarda dall'inizio»; lo schermo intero della differita; tolta dalla regia, di nuovo la fine; **la differita da Castr e da Mux** (finti): il player del video salvato su Castr senza autoplay, con i comandi di Castr (i nostri tolti, resta «Schermo intero») e i testi che ne parlano; da Castr a Mux un solo iframe, il player di Mux con i suoi comandi e gli stessi testi (senza il nome della piattaforma); il player incorporato che accetta Mux solo per la differita; lo schermo intero della differita, da Mux a YouTube il player che cambia, tolta, la fine) | 85 verdi, 0 rossi |
| `ascolti.prova.js` | **gli ascolti, lato servizio**, con gli emulatori e l'orologio spostato a mano: una curva nota (attesa, in onda, pausa, rientri), un buco del cron di 2 minuti (i tratti continuano) e uno di 6 (la linea si interrompe, ma chi c'era prima e dopo resta: niente finti rientri), il cron doppio o in ritardo (niente doppioni), gli eventi fuori finestra (nessuna lettura oltre agli eventi); controlli **esatti** di picco (a parità il primo), minimo in onda (senza i primi e gli ultimi 5 minuti), media, cali, ascolto per voce del programma (ore di Roma), ingressi ogni 5 minuti, dispositivi per persona, persone e linee del tempo; la cache di 60 s (poi 10 minuti) compressa; 404 e 400; la funzione del cron con e senza `CRON_SECRET`; **1000 persone**: fotografia in 75-110 ms con 1003 letture, documento degli ascolti di 120-243 KB, risultato di 793 KB che in cache diventa 111 KB | 85 verdi, 0 rossi |
| `ascolti-pagina.prova.js` | **la scheda *Ascolti* della gestione**, con un risultato realistico (380 persone, 8 ore, pausa pranzo, 13 voci del programma) che coincide voce per voce con quello che calcola il servizio: le tessere del riepilogo, picco e minimo nel grafico nel punto giusto, le pause, le voci del programma, il riquadro con ora e numero al passaggio, al tocco e con le frecce, «Vedi i dati del grafico», la voce più seguita, l'istogramma degli ingressi, i dispositivi, l'elenco delle persone (ricerca, filtri, ordinamento, «Mostra altre», linea del tempo), i non collegati con «Copia gli indirizzi», l'Excel con i sei fogli, la stampa (solo la scheda, con l'elenco di chi si è collegato e ruolo, telefono e gli altri dati dell'iscrizione chiesti al clic, in A4 orizzontale; anche con il servizio che non risponde o senza la chiave dello studio; senza «Non si sono collegati»), l'aggiornamento ogni minuto solo con la scheda aperta, «Collegati adesso» (la tessera e il filtro «Collegate adesso», con il segno sulle righe), l'evento senza dati, il telefono senza scorrimento di lato; e la risposta vera del servizio per un evento vuoto | 117 verdi, 0 rossi |
| `gestione.prova.js` | la gestione contro il servizio vero, su computer, tablet e telefono: anteprima di un file CSV ed Excel controllata per **email** (nuovi, già registrati, doppie, email condivise da persone diverse, email sbagliate, correzioni ed esclusioni), creazione a gruppi con "Riprendi" **senza nessuna email** (partono solo con «Invia le credenziali»), l'interruttore «Invia la password a chi si iscrive dal modulo del sito, dopo che ha confermato l'indirizzo» (con i suoi errori), chi non ha ancora confermato («da confermare» nell'elenco e nel filtro, il conteggio e il riquadro della scheda Email, «Copia gli indirizzi», «Invia anche a loro»), ricerca e azioni sul partecipante, cambio dell'email; **il tipo di player**: Azoto predefinito, flusso diretto sceglibile solo con un `.m3u8`; il **codice vero di Azoto** (si salva solo l'indirizzo, controllato nella richiesta e in Firestore); **codice malevolo** (script, `onload`, `onerror`, `srcdoc`, secondo iframe, `javascript:`): nessuno script eseguito, nessuna richiesta ad altri siti; 9 indirizzi non ammessi rifiutati dalla pagina e dal servizio; «Prova il player» (si può usare, non si lascia incorporare, rimanda altrove, non risponde); regia in onda: A→B→A per tutti, cambio del player per tutti, il flusso in uso che non si può togliere; il documento pubblico dell'evento seguito per tutta la prova (mai indirizzi fuori onda, mai HTML, mai la chiave); il flusso diretto come prima (riserva, CORS, link firmati: la chiave non esce mai); regia (in onda, pausa, termina, connessi, vedi come un partecipante), email (prova, invio, reinvio), esportazione Excel riletta; il riquadro **«Iscrizioni dal modulo da verificare»** (righe, testo mai HTML, «Segna come vista», azioni protette; anche le righe **annullata dal sito** e **annullamento ritirato**); accanto all'interruttore acceso, da quando; **le email programmate**: l'elenco di quello che partirà da solo (con il collegamento alla casella della scheda *Evento*), «Programma un promemoria» (oggetto e titolo già scritti, quante persone per ogni scelta, gli errori di orario prima della conferma, HTML e collegamenti nella nota rifiutati, l'anteprima solo testo, la prova al gestore, la conferma con l'ora e il numero), modifica, annullamento, un promemoria che parte con il cron vero, uno a metà che si può solo fermare, il telefono senza scorrimento di lato; **«Aggiungi un partecipante»**: campi vuoti, email non valida (con Invio), l'email di un'altra persona, una persona nuova senza email, il doppio clic (una richiesta), «Invia ora le credenziali» (la password, nuova anche per chi ne aveva già una, che non vale più), «aggiunto a mano» nell'elenco e la colonna *Origine* nell'Excel, 401 senza accesso, il telefono; **webinar o differita** (scheda *Regia*, «Webinar o differita»): il campo e, sotto, come prendere il link da Mux, da Castr e da YouTube; link che non sono un video di Mux, di Castr o di YouTube rifiutati dalla pagina e dal servizio (il player della diretta di Castr con come salvare il video), la modalità differita senza link, «Prova il video» (si può usare con l'anteprima; un video che YouTube non lascia vedere fuori da YouTube), modalità differita in onda (per i partecipanti nessun video finché la diretta non è terminata), un altro video (provato prima di salvarlo), rimandata in onda e terminata di nuovo, di nuovo modalità webinar, video tolto, niente da salvare; **il video salvato su Castr** (dal codice «Embed» si salva solo il player, senza autoplay; «Prova il video» con un Castr finto, senza le frasi della diretta; salvato e tolto); **il video su Mux** (una pagina di Mux che non è il player, rifiutata con cosa copiare; dal link da condividere, dal link del flusso e dal codice «embed» si salva solo il player, senza parametri; «Prova il video» con un Mux finto, senza le frasi della diretta né di Azoto; salvato e tolto); mai il link nel documento pubblico; **«Avvisa che la differita è disponibile»**: senza differita il messaggio che rimanda alla *Regia*; con la differita il modulo (oggetto e titolo già scritti, l'ora fra 5 minuti, «Solo chi non ha seguito la diretta» con il numero), anteprima, prova, la conferma, la voce nell'elenco «in attesa», «Annulla l'avviso» | 538 verdi, 0 rossi |
| `modulo.prova.js` | **il modulo di Napoli e la diretta**: una chiamata al servizio con il corpo del sito principale (main, f26e12e) byte per byte più il solo `percorso`, la conferma a video, nessuna richiesta al foglio Google; 503, rete che cade e 400 con messaggio: l'errore a video, il modulo resta, nessun tentativo automatico | 11 verdi, 0 rossi |
| `sito.prova.js` | **il webinar su invito** (`riservato: true` in `EVENTO` di `assets/diretta-stato.js`): i file (nella home la scheda del webinar fra i prossimi eventi, prima di Milano, unico collegamento alla sua pagina; nessun collegamento in `event-banner.js`, nella sitemap e nel percorso di Milano; nei contatti solo la voce nella tendina degli eventi, senza collegamento; `Disallow` in `robots.txt` e un solo meta robots, `noindex, nofollow`; `iscrizione` vuoto in `diretta/config.js`); **la home** il 20 novembre, il 5 dicembre e il 10 dicembre (8, 13, 15.30 in onda, 16 in pausa, 17.15 sforando, 18.30, 21), su computer e telefono: nessun popup né pillola (nemmeno i fogli di stile), niente `__dirPromoPlanned`, `<html>` senza `data-diretta`, nessuna frase della diretta e verso il webinar solo la sua scheda, nessuna richiesta allo stato nemmeno dopo 2 minuti; niente cambia quando la finestra della diretta si apre a pagina aperta, ricaricando o in una nuova sessione; **la finestra del prossimo evento** di `assets/event-banner.js` (Milano) si apre come sempre, anche nella settimana del webinar, unico dialogo della pagina, una volta per sessione (ESC e X la chiudono, non torna ricaricando, torna in una nuova scheda), nello schermo del telefono; `NGBDiretta` risponde come sempre (fasi, finestre, condizioni, cache: la pagina del webinar ne ha bisogno); **la pagina del webinar** (voce Diretta per ultima nel menu, pillola accanto all'hamburger fino a 960px, sezione, IN DIRETTA solo in onda; tutto nascosto prima della finestra, che si apre da sola a pagina aperta, e dopo la fine), **Napoli conclusa a mano** (nessun aggancio, nessuna richiesta, `NGBDiretta` assente), nessuna chiamata fuori dalla finestra di lettura (12.00-20.00 del 10 dicembre); **la diretta nascosta** (`PUBBLICA = false`): niente voce di menu e sezione, nessuna richiesta nemmeno il giorno dell'evento in onda; `?diretta=prova` la mostra solo a quel browser e `?diretta=pubblico` la toglie; con `PUBBLICA = true` tutto compare senza prova, e in home niente in ogni modo; **la controprova**: `diretta-stato.js` servito con `riservato: false` fa tornare popup e pillola in home, e la finestra di Milano cede loro la precedenza; **le schede degli eventi nel tempo**: fino al 10 dicembre il webinar è il primo dei prossimi eventi, in evidenza, dal giorno dopo è nel gruppo «In differita» con Milano in evidenza e, dal 1° febbraio 2027, in testa ai passati («Evento concluso», «Vai alla pagina»), dopo Milano i prossimi eventi non si mostrano; **la differita sul sito**: dall'11 dicembre la scheda del webinar nel gruppo «In differita» («Differita disponibile», la nota, «Guarda la differita» verso `#diretta` della sua pagina) fino al 31 gennaio 2027, dal 1° febbraio fra i passati; nella pagina del webinar, dopo la fine, «La differita è disponibile» con «Guarda la differita» verso la diretta dell'evento; **per vederla bisogna essere iscritti**: la nota della scheda in home invita a iscriversi, la sezione conclusa ha «Iscriviti per guardare la differita» (porta al modulo), e le iscrizioni della pagina prima della fine dicono «Iscriviti al webinar» (con orario e agenda nella conferma), dopo «Iscriviti per guardare la differita» (senza orario, luogo né agenda) | 318 verdi, 0 rossi |
| `e2e.prova.js` | **il percorso completo con tutto vero** (il player di Azoto è quello finto): il gestore si attiva dall'email, crea l'evento **incollando il codice di Azoto** (si salva solo l'indirizzo) e i partecipanti (nessuna email parte finché non preme «Invia le credenziali»), manda le credenziali; Mario le legge dalla posta, entra dal telefono **con la sua email**; il gestore accende l'interruttore e Luca, che si iscrive dal modulo del sito, ha l'account «da confermare» e nessuna email, apre la pagina vera della conferma dell'indirizzo, riceve la password ed entra; aspetta (nessun player), va in onda e compare il player di Azoto (chi non ha fatto l'accesso non riceve l'indirizzo: né nella pagina, né nello stato pubblico, né da Firestore), schermo intero (vero sul computer; sull'iPhone l'indicazione per il ⛶ del player e il video che riempie lo schermo girando il telefono), cambio del player senza ricaricare, connessione persa, pagina riaperta, pausa e fine (il player sparisce, restano le nostre schermate), un minuto di presenza e la fotografia degli ascolti, esce, «Password dimenticata?» (a chi non è iscritto non parte niente), accesso automatico; esportazione; **«Torna alla fase iniziale»** con tre pagine vere aperte (e una di loro che trova la chiusura) e un avviso a tutti: la conferma con i numeri che si abilita solo con AZZERA, le pagine che tornano da sole all'attesa, via minuti, collegamenti, accessi, grafico e cache degli ascolti, tutto il resto identico (partecipanti, indirizzi, credenziali, dati dell'evento, interruttore delle iscrizioni), annotato chi e quando, esportazione senza i minuti della prova, «Nessuna diretta ancora iniziata», le password che valgono ancora, di nuovo in onda la presenza che riparte da zero, un secondo azzeramento che tiene gli accessi; rifiutato senza la parola (400), senza accesso (401), da un partecipante (403) e dopo l'orario di inizio (409, con la regia che lascia solo «Riporta in attesa»); **un promemoria in più** programmato dalla scheda *Email* per chi non è ancora mai entrato, fra un minuto o due (ora vera): prima dell'ora non parte, dopo arriva solo a quelle 3 persone, con il collegamento dell'evento e «Password dimenticata?», mai la password; dall'email l'altro Mario sceglie una password nuova ed entra | 49 verdi, 0 rossi |
| `webtv.prova.js` | **le due modalità con la regia vera** (emulatori e servizio vero), su computer e iPhone. **Player Azoto**: prima dell'accesso nessuna richiesta ad Azoto; l'iframe con gli attributi e il titolo giusti, mai `azoto-player.js`; sotto il video solo «Schermo intero» e la nota; **niente sopra l'iframe** (un clic e un tocco veri sul play di Azoto arrivano); 16:9 senza bande né barre a 1440×900, 390×844, 360×740 e iPhone orizzontale; schermo intero vero sul computer; sul telefono niente nostro pulsante (né vista ruotata), l'indicazione per il ⛶ del player e, girando il telefono, il video che riempie l'altezza senza ricaricare l'iframe; cambio del player e A→B→A senza ricaricare la pagina e senza altri ascolti di Firestore; player fermo: avviso a 15 secondi sotto il riquadro, «Ricarica il video» ricrea solo l'iframe; CSP. **Flusso diretto**: principale che cade → "Stiamo ricollegando la diretta…" e riserva; la regia sposta tutti; **flusso pubblico HLS di Shaka** (DVR, «Torna in diretta», qualità) e DASH; link firmati | 32 verdi, 0 rossi |
| `player.prova.js` | **il player del flusso diretto da solo**, con i flussi pubblici HLS e DASH di Shaka e la diretta ffmpeg: avvio, attributi del `<video>`, qualità senza doppioni, DVR, `cerca` e `vaiAlLive`, segnale fermo, **playlist ferma**, link firmati e rinnovo della firma **senza ricaricare**, link firmato molto lungo, pezzo di DASH perso, un indirizzo di pagina rifiutato ('link'), 404, link che non risponde, avvio bloccato, pagina nascosta | 73 verdi, 0 rossi |
| `anteprima/anteprima.prova.js` | l'anteprima con accessi di prova (vedi sotto), aperta come la apre claude.ai: iframe con sandbox e CSP stretta; accesso, regia che manda in onda (il video di YouTube dell'evento di prova), **una domanda dal partecipante, la relatrice (una partecipante segnata) che entra con le sue credenziali e la vede con le due già arrivate e i partecipanti collegati, «Segna come risposta», il segno «relatore» nella scheda Partecipanti e i relatori nella scheda Evento, la regia che vede lo stesso segno con le email, il partecipante che legge «Il relatore ha risposto», la relatrice che entra dalla diretta e va da sola alla sua pagina**, la pagina del relatore sul telefono, posta, file di esempio, «Vedi come un partecipante», esportazione, password dimenticata | 57 verdi, 0 rossi |
| `carico.sh` | 1000 accessi in 2 minuti (§9) | nessun errore |

Con **le iscrizioni dopo il webinar per guardare la differita** (11 dicembre
2026) il giro completo (`node esegui-tutte.js`) ha dato **3409 verdi e 1
rosso**, in `accesso`: il controllo «stesso tempo» (le mediane di cinque
misure dell'email non iscritta e della password sbagliata devono differire
meno di 150 ms) che a volte non passa per il carico della macchina, anche sul
codice di prima (una volta su quattro, con i tempi ora da una parte ora
dall'altra). Rifatta, `accesso` 210 verdi, 0 rossi: in tutto **3410
controlli verdi, 0 rossi**. Le prove del servizio sulle email del sito:
`conferma-email.prove.js` 138, `conferme-email.prove.js` 212,
`mail-iscrizione-outlook.prove.js` 126, `iscrizione-verificata.prove.js`
262, tutte verdi.

Con **l'avviso della differita e la differita sul sito** (11 dicembre 2026)
il giro completo (`node esegui-tutte.js`) ha dato **3358 verdi e 2 rossi**,
tutti e due in `pagina`: il finto evento della prova aveva le date del webinar
del 10 dicembre, ormai passato, e il conto alla rovescia dell'attesa (che si
confronta con l'orologio vero) era fermo a zero. Ora il finto evento cade
sempre fra 5 giorni; rifatta, `pagina` 85 verdi, 0 rossi: in tutto **3360
controlli verdi, 0 rossi**.

Con **il quadrante dell'attesa sempre in giro e il conto alla rovescia sempre
visibile** (28 novembre 2026) il giro completo (`node esegui-tutte.js`) ha dato
**3147 verdi e 6 rossi**, in tre prove, nessuno dal quadrante. Prima del giro
erano già stati spostati avanti di 52 settimane gli eventi di prova del 2
ottobre 2026 di `gestione`, `e2e` e `coda`, ormai passati (per un evento finito
il servizio non programma promemoria e non crea account), con un avviso quando
le date si avvicinano. I rossi: in `coda` uno degli eventi del 20-24 novembre
2026, passati anche loro (per un evento finito i destinatari dei promemoria
sono zero), spostati come gli altri; in `pagina` il clic su «Chiudi
l'anteprima», che chiude la scheda prima che Playwright abbia finito il clic;
in `webtv` uno vero, nella pagina: sul telefono girato in orizzontale con il
player di Azoto la riga «Schermo intero: tocca nel player…» restava sotto il
video (la regola che la toglie era meno specifica di quella che la mostra).
Gli altri tre della `webtv` venivano dalle prove: il frame-src con anche
Castr, e il Chromium delle prove che ora legge l'HLS da solo, come Safari, ma
non il flusso pubblico di Shaka (errore di decodifica dopo un secondo): il
telefono della modalità B usa hls.js, e il percorso di Safari, con la qualità
automatica, lo prova `pagina` con la diretta di ffmpeg. Corretti e rifatti:
`coda` 169, `pagina` 75, `webtv` 32, `anteprima` 57, tutti con 0 rossi; in
tutto **3153 controlli verdi, 0 rossi**, più le prove del servizio
(`email-service/prove`, 63 file, tutte verdi).

Con **la password dopo la conferma dell'indirizzo** (27 settembre 2026, nel
pomeriggio) il giro completo (`node esegui-tutte.js`) ha dato 2681 verdi e 13
rossi, tutti in tre prove: in `gestione.prova.js` un controllo che leggeva il
conteggio «da confermare» prima che il servizio rispondesse, in `e2e.prova.js`
il controllo della frase della pagina di conferma (nelle prove la posta del sito
non c'è, e la pagina dice che l'invito non è partito; gli altri 10 rossi erano
la conseguenza: senza password Luca non entrava), e l'anteprima (qui sotto).
Corrette le due prove e rifatte da sole: `gestione` 403 verdi, `e2e` 45 verdi,
0 rossi; in tutto **2692 controlli verdi**, più le prove del servizio
(`email-service/prove`, 32 file, tutte verdi, `conferma-email.prove.js` con 58
controlli). L'anteprima si ferma a volte al passo «file di esempio» anche da
sola: 2 volte su 5 con questo codice, e 3 volte su 4 con il codice di prima
(main), quindi non dipende da questa modifica.

Con **le email programmate** (27 settembre 2026, sera) il giro completo ha dato
**2831 verdi e 1 rosso**: di nuovo l'anteprima al passo «file di esempio».
Questa volta se ne è trovata la causa, nella prova e non nella pagina: con
righe da sistemare la tabella si apre su «Solo da controllare», che nasconde la
prima riga del file, e la prova aspettava che fosse visibile proprio quella
(passava solo se guardava prima che il filtro si applicasse). Ora aspetta una
riga visibile qualunque: 4 volte su 4 26 verdi, 0 rossi. In tutto **2841
controlli verdi, 0 rossi**, più le prove del servizio (`email-service/prove`,
32 file, tutte verdi). Le nuove: `programmate.prova.js` 88, `regole` 111 (+11),
`gestione` 438 (+35), `e2e` 49 (+4, con un'attesa vera di uno o due minuti).

Con **l'aggiunta a mano e la riga del popup per chi è in presenza** (27
settembre 2026, notte) il giro completo ha dato **2885 verdi, 0 rossi**,
anteprima compresa; le prove del servizio (`email-service/prove`, 32 file)
tutte verdi. Le nuove: `doppioni` 102 (+13), `gestione` 458 (+20), `sito` 319
(+11).

Con «Torna alla fase iniziale» (27 settembre 2026) sono state rifatte le prove
che toccano la regia e il servizio: `regole` 100 verdi, `gestione` 395,
`ascolti-pagina` 107, `e2e` 44 (anche la sezione nuova, con tre pagine vere
aperte), tutte con 0 rossi, e le sette prove `diretta-*` del servizio (806
controlli verdi). L'anteprima, nello stesso giro, si è fermata al passo «file
di esempio» (il tempo scaduto descritto qui sotto); rifatta da sola due volte:
26 verdi su 26.

Ultimo giro completo (`node esegui-tutte.js`), sul codice di questo branch
**allineato con il sito principale** (main f26e12e: conferma dell'indirizzo
email, modulo di Napoli senza foglio Google), 26 settembre 2026: **2401 verdi
e 2 rossi**, i due controlli di `sito.prova.js` che cercavano ancora i testi
di prima dell'allineamento (`?v=18` e la vecchia frase di conferma); corretta
la prova, rifatta da sola: 287 verdi su 287. In tutto **2403 controlli verdi,
0 rossi**; più le prove del servizio (`email-service/prove`, 32 file) tutte
verdi, comprese quelle arrivate da main.

Il giro prima (26 settembre 2026, dopo la riconciliazione e l'annullamento dal sito): 2400
verdi e 2 rossi, l'anteprima (qui sotto) e un controllo dei tempi di
`accesso.prova.js` («stesso tempo»: mediane 938 e 1103 ms, con la macchina
carica dalla prova precedente); rifatte da sole, `accesso.prova.js` due volte
201 verdi su 201, l'anteprima tre volte (26 su 26 due volte, una volta ancora
il tempo scaduto qui sotto). In tutto **2411 controlli verdi**. Tre prove sono
rosse ogni tanto, senza che il codice c'entri in modo dimostrato:
- `accesso.prova.js`, il controllo «stesso tempo» (le mediane della password
  sbagliata e dell'email non iscritta a meno di 150 ms): quando la macchina è
  carica, la verifica vera della password nell'emulatore supera il pavimento
  di 900 ms; da sola la prova è verde;
- `anteprima/anteprima.prova.js`: a volte scadeva il tempo al passo "file di
  esempio". La causa era nella prova (aspettava la prima riga della tabella,
  che il filtro «Solo da controllare» nasconde): corretta il 27 settembre, vedi
  sopra;
- `coda.prova.js`: 2 volte su una dozzina di giri, con una o due email
  «respinte» in meno del previsto nello scenario del processo ucciso a metà;
  tutti gli altri controlli di quei giri, compreso «nessuna email partita due
  volte», erano verdi. Non si è più ripresentata; se ricapita, la prova stampa
  lo stato di ogni indirizzo per trovarne la causa.

### L'anteprima con accessi di prova

Per far provare la diretta prima che esistano il progetto Firebase e le
variabili su Vercel c'è un'**anteprima** che gira tutta nel browser:

```bash
cd diretta/prove
npm install                        # una volta (serve esbuild)
node anteprima/costruisci.js       # crea risultati/anteprima/ (non versionata)
node anteprima/anteprima.prova.js  # la prova: percorso completo nel browser
```

Dentro ci sono le **pagine vere** (`diretta/index.html`, `reimposta.html`,
`gestione/`, `relatore/`) e il **servizio vero** (`email-service/api/diretta-*.js`),
impacchettato con un Firebase finto in memoria che applica le stesse regole di
`firestore.rules`. Le email finiscono nella scheda «Posta di prova»; al posto
del video di YouTube c'è un riquadro «Registrazione YouTube (anteprima)» con il
punto della registrazione, uguale per tutti (`anteprima/player-youtube-anteprima.js`),
al posto del player di Azoto un riquadro «Player Azoto (anteprima)»
(`anteprima/player-azoto-anteprima.js`) e al posto del flusso diretto un video
di prova (`anteprima/player-anteprima.js`), con le stesse interfacce dei player
veri (con `node anteprima/costruisci.js --player-vero` c'è invece il player
vero del flusso con una web TV finta su `*.esempio.it`); l'esportazione Excel
si apre in una finestra.
Accessi di prova: `mario.rossi@esempio.it`, `annamaria.deluca@esempio.it` e
`nicolo.dangelo@esempio.it` (le password sono nella guida dell'anteprima), regia
`gestore@anteprima.it`, relatrice `laura.verdi@esempio.it` (una partecipante
segnata come relatrice: scheda «Relatore», §13). L'evento di prova è sempre di oggi, con il video su YouTube e le domande
al relatore accese (due già arrivate). I pochi ritocchi
fatti alle pagine per farle girare lì (da dove si caricano l'SDK e SheetJS, la
navigazione fra le pagine) sono elencati in `anteprima/costruisci.js`, che si
ferma se non li trova: l'anteprima non può restare indietro rispetto al codice.

**Cosa le prove non coprono** (e va provato a mano, vedi §5.9 e §12): **il
player vero di Azoto** (le prove usano quello finto: il vero carica librerie e
video da server che l'ambiente delle prove non raggiunge), con il suo audio, i
suoi comandi e la capacità con 1000 persone; il flusso diretto vero di Azoto
(il CORS dei loro server); Safari vero su iPhone e iPad (Playwright usa
Chromium, che simula il telefono ma non è Safari); il codec H.264 (il Chromium
delle prove non lo ha: le dirette di prova sono in VP9/AV1); Firefox ed Edge;
Brevo vero; il progetto Firebase vero (quote, indici, limiti di Google).

**Gli screenshot** di consegna sono in [`diretta/screenshot/`](screenshot/)
(telefono e computer): accesso, attesa, **diretta con il player di Azoto**
(`03-diretta-azoto-*`, con il player finto delle prove), **schermo intero**
(`03-diretta-azoto-schermo-intero-computer`; sul telefono l'indicazione per
il ⛶ del player, `03-diretta-azoto-telefono-indicazione`, e il telefono
girato, `03-diretta-azoto-telefono-girato`), **player che non risponde** con «Ricarica il video»
(`03-diretta-azoto-lenta-*`), la scheda **Ascolti** della gestione
(`08-ascolti-*`: riepilogo e grafico, ingressi e dispositivi, la linea del
tempo di una persona, il telefono; con i dati di prova), la **regia dopo una prova**
(`09-*`: il riquadro «Dopo una prova», la conferma di «Torna alla fase
iniziale» con i numeri, la regia con «Nessuna diretta ancora iniziata», la
pagina tornata all'attesa, la regia dopo l'orario di inizio), gestione con il campo **«Tipo di player»**
(`04-gestione-tipo-player-*`), la scheda *Email* con chi non ha ancora
confermato l'indirizzo (`04-gestione-da-confermare-computer`: il conteggio «da
confermare», «Invia anche a loro», «Copia gli indirizzi»), e poi la modalità B (diretta con «IN DIRETTA»,
«Torna in diretta», "Stiamo ricollegando la diretta…", video non disponibile,
schermo intero), la gestione con l'anteprima del caricamento, le email, il
popup della home e la sezione di Napoli. Si rifanno con
`node diretta/prove/screenshot-finali.js` dopo le prove. Altre foto della
gestione del player (scheda Evento, prova, regia in modalità A e B, il riquadro «Webinar o differita») sono in
`diretta/prove/risultati/screenshot-gestione-azoto/` (non versionata: le rifà
`gestione.prova.js`).

## 11. Cambiare piattaforma video

La pagina della diretta e la regia della gestione parlano con il video solo
attraverso due player con un'interfaccia simile, uno per modalità; quale usare
lo dice `tipoPlayer` dell'evento.

**Modalità A** (`window.NGBPlayerAzoto`, in `diretta/player-azoto.js`):

```js
window.NGBPlayerAzoto = { nome: 'azoto', crea(contenitore, { onPronto, onErrore }) };   // -> istanza
player.carica(url, { titolo });   // crea l'iframe (solo indirizzi di HOST_AZOTO)
player.ricarica();                // ricrea solo l'iframe ("Ricarica il video")
player.aggiornaTitolo(t); player.mostra(true|false); player.distruggi();
player.stato();      // 'vuoto', 'caricamento', 'pronto', 'lento', 'nascosto', 'link'
player.capacita();   // { comandi: false, qualita: false, dvr: false }: i comandi sono quelli di Azoto
// onPronto(): la pagina del player è arrivata (evento load dell'iframe)
// onErrore({ codice }): 'lento' (15 s senza risposta), 'link' (indirizzo non ammesso)
```

**Modalità B** (`window.NGBPlayer`, in `diretta/player-webtv.js`):

```js
window.NGBPlayer = {
    nome: 'webtv',
    crea(contenitore, { onPronto, onStato, onErrore, onVolume, onTempo, onQualita }),  // -> istanza
    idDa(testo)   // il valore da salvare dal link incollato, oppure ''
};
// istanza:
player.carica(url, { firmato });   // sempre dal punto live; firmato: true per un link firmato a tempo
player.aggiornaFirma(url);         // link firmato rinnovato: firma nuova senza ricaricare il video
player.play(); player.pausa(); player.alterna();
player.muto(); player.smuto(); player.eMuto(); player.volume(0-100); player.leggiVolume();
player.vaiAlLive(); player.finestra();   // { posizione, inizio, fine, ritardo, dvr, diretta, avanza }
player.cerca(secondi);   // un punto fra finestra().inizio e finestra().fine (per esempio fine - 120)
player.livelliQualita(); player.impostaQualita(v);
player.stato(); player.mostra(true|false); player.distruggi();
player.capacita();   // { comandi, qualita, dvr }
player.avvioBloccato();   // true se il browser non l'ha fatto partire da solo (serve un tocco)
// onErrore({ codice }): 'rete', 'media', 'segnale', 'lento', 'libreria', 'browser', 'link'
// finestra().avanza: il bordo live cresce davvero (una playlist "ferma" resta false)
```

Il player non riprova da solo dopo un errore: ricollegamento, attese e
passaggio alla riserva li decide la pagina (`diretta.js`), che chiama di nuovo
`carica()`. Il `<video>` resta lo stesso fra un `carica()` e l'altro (chi ha
attivato l'audio lo ritrova).

`player-webtv.js` legge l'HLS (nativo su Safari, hls.js altrove) e il DASH
(dash.js). Che cosa è un link lo decide `diretta/sorgente-video.js`, la stessa
regola del servizio.

- **Se Azoto cambia dominio del player** (per esempio un altro `cdn…`):
  aggiungilo a `HOST_AZOTO` in `diretta/sorgente-video.js` (e ricopia il file in
  `email-service/lib/diretta-sorgente-video.js`) e nel `frame-src` della
  Content-Security-Policy di `diretta/index.html`, `diretta/reimposta.html` e
  `diretta/gestione/index.html`.
- **Per un'altra web TV con un player da incorporare**: stessa cosa, con il suo
  dominio (e i testi che nominano Azoto).
- **Per un fornitore che dà un link HLS** (Mux, Cloudflare Stream, un'altra web
  TV): basta la modalità B, incollando il link.

## 12. Cosa devi fare tu

In ordine, pensando all'evento di Napoli del **2 ottobre** (oggi è il 25
settembre: c'è tempo, ma non tanto).

**Subito (oggi o domani)**

1. [ ] **Azoto**: manda ad Azoto **le domande del §5.8** (il testo è pronto da
   copiare). Le più importanti: **limitare il player del nostro canale al nostro
   dominio** (oggi si apre da qualsiasi sito: è l'unica vera protezione, §5.5),
   il **peer-to-peer** del loro player (domanda 8: serve anche per
   l'informativa privacy), la conferma che reggono **1000 persone insieme**
   (circa 3 Gbit/s, §5.7) e una **prova con la diretta accesa** qualche giorno
   prima. Se ti danno il **link `.m3u8`** (con il CORS per
   `nextgenerationbusiness.it`), mandamelo: lo provo e si può passare alla
   modalità B; allora restringo anche `connect-src` e `media-src` della CSP al
   loro dominio (§5.6).
   - [ ] **Privacy**: con chi cura l'informativa, valuta il peer-to-peer del
     player di Azoto (indirizzi IP degli spettatori scambiati fra loro e con i
     servizi `meshify.cloud`, Google e Twilio: §5.1) finché Azoto non lo spegne.
2. [x] **Progetto Firebase `ngb-eventi`** (§2.2, fatto il 26 settembre): crealo, passa a **Blaze** e
   imposta l'**avviso di budget** (10 €); Firestore `(default)` in `eur3` o
   `europe-west8`; Authentication con **Email/password**, **registrazione e
   eliminazione da parte degli utenti disattivate**, protezione contro
   l'enumerazione attiva, dominio `nextgenerationbusiness.it` autorizzato.
3. [x] **`diretta/config.js`**: copia i valori dell'app web al posto di
   `DA_COMPILARE` (e l'ID del progetto, se non è `ngb-eventi`), e compila
   `assistenza.email` e `assistenza.telefono`.
4. [x] **Regole e indici**: `firebase deploy --only firestore:rules,firestore:indexes`
   da `diretta/firebase/` (o a mano dalla console), e aspetta che gli indici
   siano *Attivati*. (Le regole di questo ramo chiudono subito l'evento a chi
   annulla dal sito: se le avevi già pubblicate prima, pubblicale di nuovo.)
   Nel progetto dello **studio** non c'è niente da fare: la riconciliazione
   legge le schede con un solo filtro su `ricevuto`, che usa l'indice
   automatico.
5. [x] **Chiavi**: genera la chiave di servizio (il JSON) e crea la
   **chiave API del server** limitata a Identity Toolkit API;
   limita la chiave del browser ai referrer `https://nextgenerationbusiness.it/*`.
6. [x] **Vercel** (§3): aggiungi `DIRETTA_FIREBASE_SERVICE_ACCOUNT`,
   `DIRETTA_FIREBASE_API_KEY`, `DIRETTA_ADMIN_EMAILS` (e, se vuoi,
   `DIRETTA_ASSISTENZA_TELEFONO` con un numero **presidiato il giorno
   dell'evento**, lo stesso scritto in `config.js`, e `DIRETTA_PROGETTO_ATTESO`
   se l'ID è diverso). Controlla che ci
   siano già `BREVO_API_KEY` e `CRON_SECRET`. Poi *Redeploy*. Da questo momento
   parte anche il lavoro programmato ogni 5 minuti.
7. [x] **Brevo** (§4): verifica il piano (servono circa **3.100 email** nei
   giorni prima dell'evento, più fino a 1000 per ogni promemoria in più che
   programmi (§6.9), oltre alle altre email dello studio: il piano
   gratuito da 300 al giorno non basta; se il piano ha un tetto giornaliero
   imposta `DIRETTA_MAX_GIORNO`), SPF/DKIM/DMARC del dominio verificati, e
   le anteprime delle email transazionali conservate per il periodo più breve
   (il tracciamento resta acceso: lo usa l'area riservata).
8. [x] **Pubblica** questo ramo sul sito (unisci la richiesta di modifica)
   **con la diretta nascosta** (`PUBBLICA = false`, §6.6): i visitatori non
   vedono niente, tu fai la prova generale (passi 9-12) dagli indirizzi
   diretti. Poi **accendila** (`PUBBLICA = true`, una riga): popup e pulsanti
   compaiono da soli, nella finestra dell'evento. (Pubblicata nascosta il 26
   settembre, **accesa il 27 settembre**: popup e pillola in home, voce e
   sezione a Napoli, dai 7 giorni prima dell'evento fino alla fine.)
   - [ ] **Pubblica gli ascolti PRIMA del 2 ottobre** (§6.7): la fotografia di
     chi guarda comincia da quando il codice è online, e quello che non si
     registra il giorno dell'evento non si recupera. Con la stessa
     pubblicazione arriva la correzione dello schermo intero sul telefono
     (§5.2). Dopo, nella gestione, apri la scheda *Ascolti* dell'evento di
     prova mentre è in onda: il grafico si riempie un minuto alla volta.

**Prima di inviare le credenziali** (le credenziali non partono mai da sole: le
mandi tu dalla gestione, quando decidi, con "Invia le credenziali")

9. [ ] Entra in `/diretta/gestione/` con "Primo accesso" (§6.1).
10. [ ] Crea l'evento **`napoli-2026`** con gli orari veri (stesso
    identificativo e stessi orari di `assets/diretta-stato.js`: se li cambi,
    aggiorna anche quel file), "Tipo di player": **Player Azoto**, e incolla il
    **codice che vi ha dato Azoto** (si salva solo l'indirizzo). "Prova il
    player". Il flusso diretto lascialo vuoto finché Azoto non dà il `.m3u8`.
11. [ ] **Prova generale** (con la diretta ancora nascosta sul sito: popup,
    pillola e pulsanti di Napoli li vedi aprendo il sito con `?diretta=prova`,
    §6.6) con un evento di prova e 3-4 persone vere (tu e dei
    colleghi): email di prova, credenziali, accesso **con la propria email da un iPhone con Safari,
    da un telefono Android, da un computer con Chrome, Firefox ed Edge**, "Vai in
    onda" con Azoto che trasmette una prova: il player compare, play e volume nel
    player, schermo intero (sul computer il nostro pulsante; sui telefoni il ⛶
    del player di Azoto, e il telefono girato), pausa dell'evento
    (il player sparisce e torna), cambio del player dalla *Regia*, "Termina",
    "Password dimenticata?", esportazione. Su iPhone prova anche con il
    **Risparmio energetico** attivo. I passi per Safari, iPhone e iPad sono nel
    §5.9.
    - [ ] Se la prova l'hai fatta sull'evento vero `napoli-2026`: *Regia* →
      **«Torna alla fase iniziale»** (§6.8), prima del 1° ottobre alle 9
      (dopo, un evento lasciato «Terminato» non manda i promemoria). La riga
      deve dire «Nessuna diretta ancora iniziata».
12. [ ] Prova sul progetto vero il **contatore dei collegati** e
    l'**esportazione** (servono gli indici del passo 4) e, se possibile, un
    piccolo carico: 300 accessi in 2 minuti con account di prova (§9).
13. [ ] Carica il file degli iscritti online, controlla l'anteprima (le email
    doppie o condivise da persone diverse vanno sistemate), crea gli account:
    **non parte nessuna email**. Quando decidi tu: "Invia email di prova a me",
    poi **"Invia le credenziali"**.
14. [ ] Solo **dopo** aver caricato e inviato la prima lista: nella scheda
    *Evento* accendi **"Invia la password a chi si iscrive dal modulo del sito,
    dopo che ha confermato l'indirizzo"** (accanto compare da quando è acceso).
    Da quel momento chi si iscrive online dalla pagina di Napoli riceve la
    password **appena conferma il suo indirizzo** con il pulsante della mail
    del sito (fino ad allora è «da confermare»); se il servizio in quel
    momento non risponde, ci pensa il lavoro programmato entro pochi minuti
    (§7): serve che su Vercel ci sia `FIREBASE_SERVICE_ACCOUNT` (c'è già,
    la usano il modulo e l'area riservata). Le iscrizioni arrivate **prima**
    di accenderlo non partono da sole: quelle le carichi tu con il file.
    Controlla che `iscrizione` in `diretta/config.js` porti al modulo giusto
    (oggi `/webinar_dicembre_2026/#iscrizioni`; per Napoli era
    `/napoli_ottobre_2026/#accreditamento`): è il collegamento di "Non
    sei ancora iscritto? Iscriviti qui.". E che l'etichetta della pagina nel
    modulo (`PAGINA` in `webinar_dicembre_2026/script.js`, oggi "Webinar 10
    Dicembre 2026 - Iscrizione") contenga le parole della «Pagina
    dell'evento» (webinar, dicembre, 2026): è l'unica cosa che la
    riconciliazione può confrontare.
15. [ ] Nei giorni prima e il giorno dell'evento, guarda ogni tanto il riquadro
    **"Iscrizioni dal modulo da verificare"** nella scheda *Partecipanti*: oltre
    alle email da sistemare, ci trovi chi ha **annullato** dal sito (è già fuori
    dall'evento, non devi fare niente) e chi ha tolto l'annullamento con
    l'interruttore spento (se deve seguire la diretta, caricalo tu).

**Il giorno prima (1° ottobre)**

16. [ ] "Aggiorna esiti", correggi gli indirizzi respinti, "Reinvia a chi non
    l'ha ricevuta". Se nella scheda *Email* c'è il riquadro «non hanno ancora
    confermato l'indirizzo», decidi: «Invia anche a loro» (controlla prima gli
    indirizzi con «Copia gli indirizzi») oppure scrivi loro di cliccare la
    conferma. Tieni a portata di mano il numero dell'assistenza e la
    sezione 7 ("account disattivato", "password dimenticata"). In *Regia*,
    controlla che la riga dica **«Nessuna diretta ancora iniziata»**: se dice
    che restano i dati di una prova, «Torna alla fase iniziale» (§6.8).
    - [ ] *Email* → **«Email programmate»**: guarda che cosa partirà da solo e
      quando. Se vuoi ricordare il link un'altra volta (per esempio la mattina
      del 2 ottobre a chi non è ancora entrato), **«Programma un promemoria»**
      (§6.9): prima l'anteprima e la prova a te. Niente parte senza che tu lo
      programmi e lo confermi.

**Il 2 ottobre**: *Regia* → "Vai in onda" quando Azoto trasmette; "Pausa"
a pranzo; "Termina" alla fine; poi *Esporta* per gli attestati. Dopo l'evento,
chiedi ad Azoto di spegnere il nostro canale (il suo indirizzo, una volta
copiato, resta apribile da chiunque finché è acceso).

**Da decidere con calma** (non bloccano Napoli)

- Facoltativo: in *Firestore* → *TTL*, una regola sul campo `scade` per i
  gruppi di raccolte `tentativiIp` e `limiti`, così i contatori dei limiti
  vecchi si cancellano da soli (senza, restano ma non danno fastidio).
- Per quanto tempo tenere accessi e presenze (dati personali: per esempio 12
  mesi) e se aggiungere una pulizia automatica; l'informativa privacy è già
  collegata dalla pagina di accesso e dalle email.
- Se servirà impedire davvero la condivisione del video: con il player di Azoto
  serve la limitazione al dominio da parte loro (domanda 1); con il flusso
  diretto, i **link firmati a tempo** (§5.5: la gestione e il servizio sono già
  pronti per nginx e Akamai; per un altro sistema di firma si aggiunge uno schema
  in `email-service/lib/diretta-firma.js`).

### 12.1 Il webinar da 2.000 (novembre 2026): che cosa è cambiato e che cosa verificare

Il prossimo evento è un webinar per circa 2.000 persone: il doppio di quanto la
piattaforma era stata dimensionata per Napoli (§9), con i relatori su Zoom e il
video distribuito da Azoto come a Napoli (§5.8.1). L'analisi del 2 novembre
2026 sul codice dice che a 2.000 la piattaforma regge con due ritocchi, già
fatti in questo ramo, e una serie di verifiche che può fare solo chi ha le
chiavi dei servizi.

**Già cambiato in questo ramo**

- Il tetto di password sbagliate per rete passa da 40 a 300 ogni quarto d'ora
  ed è la variabile `DIRETTA_TETTO_IP` (§3, §8): con 40, una sede da 150
  persone dietro un solo IP, o 4-5 colleghi che insistono con l'email
  sbagliata, bloccavano tutta la sede per 5-15 minuti, anche chi aveva la
  password giusta. La prova `accesso.prova.js` lo mette a 40 per esercitarlo.
- Le password automatiche dal modulo del sito passano da 60 a 300 all'ora in
  tutto e da 10 a 50 all'ora per rete (`DIRETTA_MODULO_ORA`,
  `DIRETTA_MODULO_RETE_ORA`, §3, §7): con i valori di Napoli, dopo una
  newsletter la maggior parte delle password restava «da inviare» a mano.
- Nessun'altra modifica: a 2.000 gli elenchi della gestione restano sotto i
  4,5 MB delle risposte di Vercel, il documento degli ascolti sotto i 700 KB,
  le credenziali partono in 10-20 minuti e il promemoria dell'ora prima arriva
  a tutti entro mezz'ora.

**Da verificare, in ordine**

1. [ ] **Azoto**: manda la lettera del §5.8.1 e ottieni per iscritto la
   capienza del contratto, la banda, la tenuta della pagina del player con
   2.000 avvii insieme e l'ingresso RTMP per Zoom. Senza la risposta non
   promettere 2.000 posti online.
2. [ ] **Zoom**: chi ospita la riunione dei relatori deve far attivare
   dall'amministratore del suo account la trasmissione su servizio di
   streaming personalizzato e inserire indirizzo RTMP e chiave di Azoto; una
   prova dal vivo qualche giorno prima.
3. [ ] **Progetto Firebase dello studio** (`revilaw-incarichi`, quello delle
   iscrizioni dal sito): in console controlla il piano. È documentato sul
   piano gratuito (50.000 letture al giorno) e l'area riservata rilegge tutto
   l'archivio a ogni iscrizione: con qualche centinaio di iscrizioni al giorno
   la quota può finire e fermare conferme, area riservata e la creazione degli
   account della diretta. Se è ancora gratuito, passa a Blaze con un avviso di
   budget (costa centesimi).
4. [ ] **Progetto `ngb-eventi`**: alza l'avviso di budget da 10 a 20 €: un
   webinar di 3 ore da 2.000 costa 2-4 $ di Firestore, una giornata intera
   3-6 $.
5. [ ] **Vercel**: *Settings → Functions*: la regione delle funzioni deve
   essere europea (Firestore è in `eur3` e ogni accesso fa otto andate e
   ritorno verso Firestore) e Fluid compute acceso; il piano resta Pro. Dopo
   l'unione di questo ramo fai *Redeploy*. Le variabili nuove hanno già i
   valori giusti nel codice: impostale su Vercel solo se vuoi valori diversi.
6. [ ] **Brevo**: il piano del mese dell'evento deve coprire circa 6.500 email
   della diretta (credenziali e due promemoria) più quelle del sito: una
   fascia da 10-20 mila al mese. Indirizzi puliti: oltre il 2 % di rimbalzi
   Brevo sospende l'account a metà invio. Se il modulo raccoglie il
   cellulare, imposta `SMS_MAX_GIORNO` o togli l'SMS dal sollecito di
   conferma.
7. [ ] **Assistenza**: un numero presidiato da due persone con accesso alla
   gestione, scritto in `DIRETTA_ASSISTENZA_TELEFONO` e in `diretta/config.js`
   (`assistenza.telefono`): a 2.000 iscritti sono 60-100 persone con problemi
   di accesso nei 45 minuti prima dell'inizio. Nel copione: «Troppi
   tentativi» può dipendere dalla rete dell'ufficio, cambiare rete aiuta.
8. [ ] **Copia dei dati**: il backup notturno copia solo il progetto dello
   studio. La sera prima e subito dopo «Termina»: *Esporta* dalla gestione
   (presenze e accessi) e, se possibile, un'esportazione di Firestore e degli
   utenti di `ngb-eventi` dalla console.
9. [ ] **Nuovo evento**: crea l'evento in gestione (identificativo, date,
   player, promemoria) con l'identificativo `webinar-2026-12-10`: è quello
   già scritto in `EVENTO` di `assets/diretta-stato.js` (titolo «Webinar, 10
   dicembre 2026», 15.00-17.00 con il fuso `+01:00`, pagina
   `/webinar_dicembre_2026/`, modulo `/webinar_dicembre_2026/#iscrizioni`),
   in `iscrizione` di `diretta/config.js` e nell'etichetta del modulo della
   pagina (`Webinar 10 Dicembre 2026 - Iscrizione`, che il servizio
   riconosce in `lib/iscrizione-verificata.js`). Finché in gestione l'evento
   non c'è, il sito mostra lo stesso voce di menu, pillola e fascia «Segui il
   webinar» dal 26 novembre (14 giorni prima: `mostraDaGiorni` in `EVENTO`;
   prima erano 7), con «Accedi alla diretta» che porta alla diretta di questo
   evento (`/diretta/?e=webinar-2026-12-10`, come il collegamento delle
   email: chi ha un account anche per un altro evento entra in questo), ma
   non sa mai se si è in onda e le credenziali non partono: crealo per tempo. La pagina di Napoli non
   legge più lo stato (ha `data-diretta="conclusa"` scritto a mano), come ai
   passi 1 e 14. Il webinar è **su invito** (`riservato: true` in `EVENTO`):
   in home niente popup né pillola, nella pagina di accesso alla diretta
   niente «Iscriviti qui» (`iscrizione` vuoto in `diretta/config.js`); gli
   agganci della diretta restano nella pagina del webinar. Dal 28 novembre
   2026 la pagina del webinar ha la sua **scheda nella home**, fra i prossimi
   eventi (prima di Milano, in evidenza); dal giorno dopo il webinar la
   scheda passa da sola in testa agli eventi passati (`script.js`). Per il
   resto il sito non la annuncia: niente sitemap, `noindex`, `Disallow` in
   `robots.txt`, nessun collegamento nel banner degli eventi.
10. [ ] **Prova generale la settimana prima**: 300-500 accessi veri
    (dipendenti, soci) con la diretta accesa da Zoom via Azoto, possibilmente
    con un gruppo di 20-30 persone dalla stessa rete aziendale; guarda nei log
    di Vercel se compare `TOO_MANY_ATTEMPTS_TRY_LATER` (le verifiche delle
    password partono tutte dagli IP di Vercel: è l'unico limite di Google che
    non si prova in locale).
11. [ ] **Nei giorni prima**: manda le credenziali 2-3 giorni prima e non
    lasciare code di credenziali attive nelle due ore prima dell'inizio,
    altrimenti il promemoria dell'ora prima parte in ritardo. Niente
    promemoria dal sito per gli iscritti online: usa quelli della diretta
    (§6.9).

**Se un giorno si andrà a 10.000.** Oltre a quanto sopra servono tre
interventi medi: paginare o comprimere le risposte grandi della gestione e
dell'area riservata (esportazione, ascolti, elenco partecipanti ed elenco
iscrizioni superano i 4,5 MB delle risposte di Vercel), rendere configurabili
le connessioni email e anticipare il promemoria dell'ora prima (con 10.000
persone le credenziali richiedono 1-2 ore e il promemoria non finisce in
tempo) e spezzare il documento degli ascolti (i tratti per persona superano i
700 KB). In più le attese casuali alla partenza del video e nei
ricollegamenti, tarate per mille persone, e una banda video di 25-30 Gbit/s
che oggi nessun fornitore ha confermato per iscritto.

## 13. Le domande al relatore e il video su YouTube

Dal webinar del 10 dicembre 2026 il video arriva da **YouTube**. Se la
regia le accende (evento per evento), i partecipanti possono anche **mandare
domande al relatore** durante la diretta: per il webinar non servono, e
restano spente (§13.3).

### 13.1 Il video su YouTube: una registrazione che sembra una diretta

Il link di YouTube va nella scheda Evento (o in Regia) nel campo **«Player
YouTube o Azoto»**, lo stesso del player di Azoto (modalità A). Vanno bene il
link del video o della diretta (`youtube.com/watch?v=…`, `youtube.com/live/…`,
`youtu.be/…`): `sorgente-video.js` ne prende solo l'identificativo e lo mette
nel player di `www.youtube-nocookie.com` (l'unico indirizzo di YouTube che la
CSP delle pagine lascia entrare in un iframe). Un canale, una playlist o la
pagina iniziale di YouTube sono rifiutati con il motivo.

Dal 26 novembre 2026 il video di YouTube è di solito una **registrazione**,
ma la pagina dei partecipanti lo mostra **come una diretta**: con un link di
YouTube il player è `diretta/player-youtube.js` (al posto di
`player-azoto.js`).

- **Tutti allo stesso punto.** È il punto in cui «si è» adesso:
  `inizioVideo + onda.secondi + (adesso − onda.da)`. `onda` lo scrive il
  servizio nel documento pubblico dell'evento a ogni cambio di stato
  (`email-service/lib/diretta-dati.js`, `ondaDopo`): «Vai in onda» fa partire
  il conto, «Metti in pausa» lo ferma (la pausa non conta: con «Riprendi la
  diretta» si riparte da dove ci si era fermati), «Termina» lo ferma, «Riporta
  in attesa» e «Torna alla fase iniziale» lo azzerano. `inizioVideo` è
  **«Parti dal punto»** della scheda Evento (minuti:secondi, facoltativo, si
  vede solo con un link di YouTube): da dove parte la registrazione, per
  saltarne l'inizio. Cambiato in onda, chi guarda salta al nuovo punto (la
  gestione lo chiede prima). Chi entra tardi parte dal punto giusto; chi resta
  indietro (rete lenta, scheda in secondo piano) ci torna da solo; finita la
  registrazione compare «La diretta si è conclusa».
- **L'ora giusta.** Il conto usa l'ora del sito, non quella del dispositivo:
  la pagina la legge dall'intestazione `Date` di una richiesta a `config.js`
  (al più ogni 10 minuti). Un computer con l'orologio avanti o indietro vede lo
  stesso punto degli altri.
- **Niente di YouTube.** L'iframe ha `controls=0` (niente barra, durata, tasti
  o schermo intero di YouTube), non riceve clic né tocchi (sopra c'è uno scudo
  trasparente: niente menu del tasto destro, niente clic verso YouTube) ed è
  più alto del riquadro, così il titolo e il logo che YouTube disegna in alto e
  in basso restano fuori vista. Prima che il video parta e alla fine c'è una
  nostra schermata. I comandi sono i nostri: «Attiva l'audio», audio e
  volume, «In diretta», «Schermo intero» (niente pausa né barra per tornare
  indietro).
- **Il link non si vede da nessuna parte**: né nella pagina né nei comandi;
  fuori onda il documento pubblico dice solo `videoYouTube` (sì o no). Il
  limite: per mostrare il video il browser deve sapere quale video è, quindi
  chi sa usare gli strumenti per sviluppatori del browser lo può ancora trovare
  (nell'iframe, mentre si è in onda).
- **La sigla d'apertura** (`diretta/sigla.js`). A «Vai in onda» il video
  non parte subito: nel riquadro del video ci sono prima le immagini Revilaw
  sul webinar (8 secondi l'una: «Revilaw presenta – Next Generation
  Business», il titolo, «Un dialogo in tre domande», il percorso Verona → Roma
  → Napoli → Webinar → Milano) e poi il conto alla rovescia «La diretta
  inizia tra 10… 1». Per il webinar del 10 dicembre i testi sono in
  `sigla.js` (dalla sua pagina, `/webinar_dicembre_2026/`); per gli altri
  eventi con YouTube le immagini si fanno dal titolo, dalla data, dal luogo e
  dal programma dell'evento. Intanto il video di YouTube si carica sotto,
  fermo al punto di partenza: alla fine del conto parte subito. La sigla fa
  parte del tempo della diretta: tutti vedono la stessa immagine nello stesso
  momento, chi entra durante la sigla la vede dal punto giusto e chi entra
  dopo va diretto al video; il punto della registrazione conta dalla fine
  della sigla (anche in Regia, che durante la sigla dice «Sigla d'apertura in
  corso: il video parte tra … s»). «Attiva l'audio» si può già premere
  durante la sigla: il video parte con l'audio.
- **L'audio.** I browser fanno partire un video da solo solo senza audio:
  «Attiva l'audio» lo accende. Se il browser non lo concede mentre il video
  va (succede su iPhone) compare «Tocca il video»: il tocco arriva a YouTube e
  l'audio parte.
- **Mai le schermate di YouTube.** Il nostro sipario copre YouTube finché il
  video non va. Se non parte da solo resta il nostro «Guarda la diretta»; se
  nemmeno così, e YouTube conosce il video (la sua durata), il sipario lascia
  libero solo un foro al centro, sul pulsante di YouTube, per il tocco (fuori
  dal foro i tocchi non arrivano a YouTube). Se invece YouTube non ha caricato
  il video, per esempio per il suo controllo «Accedi per confermare di non
  essere un bot» (compare con certe VPN, reti aziendali, browser che bloccano
  i cookie), il sipario resta e dice «Il video non riesce a partire», con
  «Riprova» e il consiglio di provare un'altra connessione: la pagina di
  YouTube non si vede mai. Quel controllo però lo decide YouTube: chi lo
  riceve non vede il video. L'unico modo per toglierlo del tutto è non usare
  YouTube: la registrazione su un nostro spazio (o sulla web TV di Azoto, come
  diretta «simulata») e il nostro player, quello del flusso diretto.
- **Se YouTube non risponde** ai messaggi dell'iframe (entro 12 secondi) la
  pagina mostra il player di YouTube con i suoi comandi: meglio il logo di
  YouTube che uno schermo nero.
- **In Regia**, con il video di YouTube, sotto lo stato c'è il punto della
  registrazione in cui sono i partecipanti, e va avanti da solo.
- **La pagina, in ordine.** Nell'attesa le carte (programma, «Prima di
  cominciare», domande se accese) stanno in una colonna sola, centrata sotto il
  titolo e tutte della stessa larghezza; nella diretta sono larghe quanto il
  video (programma e consigli affiancati, o una carta sola su tutta la riga). I
  consigli hanno un segno di spunta e il testo delle carte è allineato a
  sinistra (il giustificato del sito, `assets/testo.css`, nelle carte strette
  apriva buchi fra le parole). Se l'ora d'inizio è passata e la regia non è
  ancora in onda, il conto alla rovescia resta a zero (le cifre pulsano
  piano) e il titolo dice «La diretta sta per iniziare» (dal 28 novembre
  2026: prima il conto spariva e sembrava che mancasse). Con YouTube, nell'attesa e nella pausa, i
  consigli sono quelli del nostro player (non quelli di Azoto): lo dice
  `videoYouTube` dell'evento. Negli eventi salvati prima del 26 novembre 2026
  il servizio lo scrive da solo la prima volta che la gestione apre l'elenco
  degli eventi (`segnaYouTubeDiPrima`). Dal 27 novembre 2026 le carte
  dell'attesa stanno sotto la fascia del titolo, staccate (prima la prima carta
  vi stava attaccata).
- **Mentre aspetti: il quadrante del sito** (`vetrina.js`,
  `vetrina-sedi-chiara.svg`; `diretta.js`, `mostraMentreAspetti`; dal 27
  novembre 2026, al posto delle immagini della sigla, delle domande «Mettiti
  alla prova» e poi del riquadro con le scene). Niente riquadro: è la fascia
  blu del titolo che si anima, con il disegno dell'orbita della home. Sui
  computer (da 1200 px) un mezzo disco chiaro sorge dal bordo destro della
  fascia, con due anelli, e i testi (titolo, conto alla rovescia, data)
  stanno nello spazio a sinistra; sul tablet e sul telefono il disco sorge
  dal bordo in basso, sotto i testi. Sull'anello girano le voci del sito,
  come le lancette di un quadrante: il prossimo evento (Milano, 26 febbraio
  2027, solo per gli eventi che vengono prima), il video della home, le 20
  interviste di Verona, le 63 sedi, la revisione legale e sei approfondimenti.
  Ogni 8 secondi circa (il video 14, gli approfondimenti 9) il quadrante
  ruota di un passo e porta in primo piano la voce dopo: accanto al suo
  punto il titolo, con il link alla pagina del sito (in un'altra scheda),
  nel disco il segno grande (la data, il numero, la mappa, la categoria).
  Con il video della home, il video sfocato e velato dietro tutta la fascia
  (luce che si muove, senza audio; il link porta al video nella home). Un
  anello attorno al punto in primo piano si riempie fino al passo dopo.
  **Si scorre a mano fra tutte le voci** (dal 28 novembre 2026, al posto di
  «Ferma»): con le frecce sotto il quadrante, accanto al numero della voce
  («3 / 11»); premendo le voci vicine sull'anello; trascinando il quadrante
  (con il mouse in su e in giù lungo l'arco; con il dito di lato, mentre in
  su e in giù resta lo scorrimento della pagina); con lo scorrimento di lato
  del touchpad e con i tasti freccia. **Il giro è sempre automatico**: dopo
  un passo a mano riparte da lì (la voce scelta resta il tempo di una voce),
  e non si ferma con il mouse sopra o con il fuoco dentro (se il fuoco è sul
  link di una voce che esce, passa al titolo: non si perde); si ferma solo
  mentre si trascina il quadrante. La voce scelta a mano si annuncia ai
  lettori di schermo. Per chi chiede meno movimento il giro c'è lo stesso,
  senza animazioni e senza il video, come per chi chiede il risparmio dei
  dati. Fuori dall'attesa tutto si ferma, anche il video. Sul telefono l'altezza della fascia non cambia da
  una voce all'altra (la pagina sotto non salta). Il conto alla
  rovescia resta quello grande, a sinistra: le cifre che cambiano scendono al
  loro posto. Le voci sono quelle del sito di novembre 2026, scritte in
  `vetrina.js` (`VOCI`): se il sito cambia, si aggiornano lì. La sigla di
  «Vai in onda» (`sigla.js`) resta com'era.

Su YouTube il video va caricato **«Non in elenco»** (non «Privato», che non si
può incorporare) e con **«Consenti incorporamento»** acceso. «Prova il player»
della gestione chiede a YouTube (oEmbed) se il video esiste e si può
incorporare, e ne mostra titolo e canale; l'anteprima della gestione è il
player di YouTube con i suoi comandi (la vede solo la regia). Il link resta nel
documento pubblico dell'evento solo mentre si è in onda, come quello di Azoto;
un video «Non in elenco» non è protetto da password (vedi §5.5).

### 13.1.1 Il player di Castr (dal 27 novembre 2026)

Nel campo **«Player YouTube, Castr o Azoto»** va bene anche il player di
**Castr**: l'indirizzo `https://player.castr.com/live_…` oppure il codice
«Embed» (`<iframe src="https://player.castr.com/…">`) copiato da Castr. Si
salva solo il player, ricostruito da `sorgente-video.js`:
`https://player.castr.com/<id>?autoplay=on` (con `&muted=on` solo se c'era nel
link incollato); il resto del codice si scarta. La CSP delle pagine ammette
negli iframe `https://player.castr.com`. Un link di castr.com che non è il
player (il pannello, il sito) si rifiuta con il motivo. Il link HLS di Castr
(`…/index.m3u8`, se Castr lo dà) è un flusso diretto: va nel campo «Flusso
diretto (.m3u8)» e si vede con il nostro player, i nostri comandi e senza il
player di Castr.

- **Una diretta vera, con i comandi di Castr.** La diretta di Castr (anche
  quella «pre-registrata» programmata in Castr) va avanti da sola: tutti
  vedono lo stesso punto, senza i nostri conti di YouTube. Play, audio e
  schermo intero sono quelli del player di Castr: senza un modo pubblico per
  comandarlo dalla nostra pagina (l'interfaccia per gli sviluppatori di Castr
  c'è solo con alcuni abbonamenti), i nostri pulsanti dell'audio qui non ci
  sono, come con Azoto, e i consigli della pagina lo dicono. Il link non
  compare nella pagina; come per YouTube e Azoto, chi usa gli strumenti per
  sviluppatori del browser lo trova nell'iframe mentre si è in onda.
- **La sigla.** A «Vai in onda» parte la sigla d'apertura (§13.1) e sotto
  **non c'è** il player: la diretta di Castr va avanti e si sentirebbe.
  Finita la sigla si crea l'iframe di Castr, e la sigla resta finché la sua
  pagina non arriva (al massimo 8 secondi). Per non perdere l'inizio, **premi
  «Vai in onda» tanti secondi prima della partenza della diretta su Castr
  quanti ne dura la sigla**: lo dice la Regia («Premi «Vai in onda» 42
  secondi prima che parta la diretta su Castr»; durante la sigla «il player
  di Castr compare tra … s»). Chi entra a sigla finita vede subito il player.
- **«Prova il player»** scarica la pagina del player come la scaricherebbe
  l'iframe: deve rispondere, essere una pagina HTML, lasciarsi incorporare dal
  nostro sito (se in Castr l'incorporamento è limitato ad alcuni domini, va
  aggiunto nextgenerationbusiness.it) e non rimandare a un altro sito. Se
  nella pagina trova un link .m3u8 lo segnala: forse è il flusso HLS di
  Castr, da provare nel campo del flusso diretto.
- **Partenza e audio.** Il player parte da solo (`autoplay=on`). Se il
  browser non lascia partire l'audio da solo (iPhone, o chi non ha ancora
  toccato la pagina), decide il player di Castr: di solito aspetta un tocco
  su play. Con `?muted=on` nel link incollato il video parte sempre, ma senza
  audio (lo si accende dal player).
- **Da provare con il link vero**: il nostro ambiente di prova non raggiunge
  Castr (le prove usano un player finto). Prima del webinar: un evento di
  prova con il player di Castr, «Vai in onda» e la diretta di Castr che
  parte alla fine della sigla, da un computer e da un telefono.

### 13.2 Le domande: chi vede che cosa

| Chi | Dove | Che cosa vede e fa |
|---|---|---|
| partecipante | `/diretta/`, sotto il video (anche nell'attesa e nella pausa) | scrive la domanda (3-600 caratteri, una ogni 8 secondi, 20 all'ora); vede **solo le sue**, e «Il relatore ha risposto» quando il relatore la segna; dopo «Termina» il riquadro sparisce |
| relatore | `/diretta/relatore/` | tutte le domande del suo evento (dalla prima arrivata o dalla più recente; «Da rispondere», «Con risposta», «Tutte»), con numero, nome, cognome, azienda e ora, **senza email**; «Segna come risposta» (e «Annulla»); «AA» per il testo grande; l'elenco degli iscritti con **chi è collegato adesso**, chi è relatore e la ricerca. Nella pagina della diretta, al posto del modulo, vede «Apri le domande dei partecipanti» |
| regia | `/diretta/gestione/`, scheda Regia, «Domande al relatore» | le stesse domande con lo stesso segno, in più l'email di chi le ha scritte e chi ha segnato la risposta; può mettere e togliere il segno |

Gli altri partecipanti **non vedono mai** le domande: non c'è una chat, e le
domande non passano dal documento dell'evento che tutti ascoltano.

### 13.3 Come si prepara

Le domande si accendono evento per evento, e di base sono spente: per il
webinar del 10 dicembre (novembre 2026) **non servono**, quindi la casella
«Domande al relatore» va lasciata spenta (togliendola e salvando, il riquadro
sparisce subito dalla pagina di chi è collegato). Se un giorno serviranno:

1. Gestione → Evento: spunta **«Domande al relatore»** e salva.
2. Il relatore è un **partecipante dell'evento**: se non c'è già, aggiungilo in
   Gestione → Partecipanti → «Aggiungi un partecipante» con **«È un relatore di
   questo evento»** spuntato; se c'è già, sulla sua riga «Altro» → **«Segna
   come relatore»** (si toglie con «Non è più relatore»). Possono essere più
   d'uno (al massimo 10). Nella riga compare il segno «relatore» e nella
   scheda Evento l'elenco «Relatori».
3. Mandagli le **credenziali** come a tutti (scheda Email, o «Invia ora» sulla
   sua riga): con la stessa email e la stessa password entra nella diretta e in
   `nextgenerationbusiness.it/diretta/relatore`. Se le dimentica, «Password
   dimenticata?» è quella della diretta.
4. Il relatore può entrare da dove vuole: dalla pagina del relatore o dalla
   diretta (anche con il collegamento dell'email delle credenziali). Dalla
   diretta va **da solo** alla pagina del relatore (lo dice il suo profilo,
   `relatoreDi`, che il servizio scrive quando la regia lo segna); da lì
   «Guarda la diretta» apre il video in un'altra scheda (`?vista=diretta`),
   dove al posto del modulo delle domande trova «Apri le domande dei
   partecipanti». La sua pagina si aggiorna da sola ogni 5 secondi; togliendo
   il segno si chiude subito.

### 13.4 Come funziona, e la sicurezza

- Tutto passa dal servizio (`api/diretta-domande.js`, `lib/diretta-domande.js`):
  nessuna regola nuova di Firestore, le raccolte nuove (`domande`,
  `relatoriEventi`) per i browser restano chiuse dalla regola finale di
  `firestore.rules`.
- Il partecipante è controllato come per il link del video: account attivo,
  iscritto all'evento, dal dispositivo ammesso; nome, cognome, azienda ed
  email si copiano dal profilo, non da quello che manda la pagina.
- Il relatore entra con l'account di partecipante (azione `entra` di
  `api/diretta-accesso`, gli stessi limiti della diretta). A **ogni chiamata**
  il servizio controlla che l'account sia attivo, iscritto all'evento chiesto
  e fra i suoi relatori (`relatoriEventi`). I gestori passano su ogni evento,
  con il loro accesso della gestione.
- La pagina del relatore usa la **stessa sessione** della diretta (l'app
  predefinita di Firebase, lo stesso identificativo del dispositivo): «Esci»
  fa uscire anche dalla diretta in quel browser. La regia la apre dalla
  gestione con `?regia=1`, e lì usa la sessione della gestione (l'app
  «gestione», separata da quella dei partecipanti dal 29 novembre 2026):
  «Guarda la diretta» apre l'anteprima e «Chiudi» chiude solo la pagina. Un
  partecipante che non è relatore non viene fatto uscire (la sessione è anche
  quella della sua diretta): resta l'accesso, con il messaggio.
- Domande e nomi si scrivono nelle pagine solo come testo (`textContent`).

### 13.5 Quanto pesa con 1.000 partecipanti

- Chi non scrive non chiama mai il servizio, salvo una lettura delle proprie
  domande quando il riquadro compare, con un ritardo a caso fino a 15 secondi
  (mille pagine non chiamano nello stesso secondo).
- Chi ha scritto rilegge le sue domande ogni 45-75 secondi, **solo finché**
  ne ha qualcuna senza risposta.
- La pagina del relatore rilegge le domande ogni 5 secondi (una lettura per
  domanda) e i partecipanti ogni 30; la regia le domande ogni 8. Con qualche
  centinaio di domande e tre ore di diretta sono centesimi di Firestore.

### 13.6 Come provarla

- **L'anteprima** (§10): scheda «Relatore», con la relatrice di prova (Laura
  Verdi, una partecipante segnata) e due domande già arrivate; i passi sono
  nella guida dell'anteprima.
- **Sul sito, prima del webinar** (dopo la pubblicazione): crea in gestione un
  evento di prova di oggi con il link di un video YouTube «Non in elenco» e
  «Domande al relatore» acceso; aggiungi due partecipanti (per esempio due tue
  email), uno con «È un relatore di questo evento», e manda le credenziali.
  Poi: «Vai in onda», una domanda dal telefono con il partecipante, la pagina
  del relatore dal computer con le credenziali del relatore, «Segna come
  risposta», e il controllo che un altro partecipante non veda la domanda.
  Per la registrazione che sembra una diretta: apri la diretta su due
  dispositivi (sono allo stesso punto, quello che dice la Regia), «Metti in
  pausa» e dopo un minuto «Riprendi la diretta» (si riparte da dove ci si era
  fermati), e ricarica la pagina su uno dei due (torna allo stesso punto).
  Alla fine «Torna alla fase iniziale» o elimina l'evento di prova.
- **Le prove automatiche**: `diretta/prove/player-youtube.prova.js` (il player
  da solo, con un YouTube finto: punto giusto, salti, audio, «Tocca il
  video», fine, errori), `pagina.prova.js` (la pagina vera: pausa e ripresa,
  «Parti dal punto» in onda, un dispositivo con l'orologio avanti di 10
  minuti), `gestione.prova.js` («Parti dal punto», la conferma in onda, il
  punto in Regia) e `email-service/prove/diretta-video.prove.js` (`ondaDopo`,
  `leggiInizioVideo`).
