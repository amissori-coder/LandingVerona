# Grafiche del webinar

Le grafiche animate da inserire nella registrazione del webinar del 10 dicembre 2026,
**«Come migliorare il merito creditizio. Il ruolo del bilancio, della revisione legale e
degli adeguati assetti»** (Sergio Miele con Stefano Pizzutelli e Vincenzo A. Napolitano).

Sono 140 schede animate a tutto schermo (1920 × 1080, 16:9) e 7 sottopancia con il fondo
trasparente, una per ogni passaggio del copione che merita di essere visto oltre che
ascoltato: l'introduzione, le aperture dei capitoli, schemi, numeri, confronti, casi,
citazioni, le domande dei partecipanti, la sintesi finale.

Le 17 schede dell'introduzione di Sergio Miele (Revilaw, il convegno di Milano, come è
cambiata la valutazione del merito creditizio, i due pilastri di oggi) sono nate dopo la
registrazione: stanno in `scene/10-introduzione.js`, hanno i numeri da 127 a 143 e i loro
tempi interni seguono già il parlato, contando dall'ingresso indicato nel piano di montaggio.
La scheda sul patrocinio di Regione Lombardia è solo testo: il marchio della Regione si usa
solo sui materiali che la Regione ha autorizzato (vedi `assets/README.md`).

Dopo la registrazione le schede sono state riviste sul parlato: dove i relatori si sono
scostati dal copione (esempi e numeri diversi, passaggi saltati) la scheda dice quello che
è stato detto davvero. Nove schede non hanno più un passaggio corrispondente e non vanno
usate: sono elencate in fondo a `MONTAGGIO.md`.

## Lo stile

È quello della brochure Revilaw, messo in movimento: blu pieno con il marchio in filigrana
e la cornice a filo, azzurro per le parole in evidenza, riquadri squadrati con il filetto
d'accento in alto, numeri d'ordine (01, 02, 03), Montserrat per i titoli e Inter per i testi.
I simboli sono pittogrammi a due toni (tratto bianco, piano azzurro). Niente sfumature nei
testi, niente bagliori, niente sfocature: il movimento è fatto di linee che si tirano,
maschere che scoprono i titoli, numeri che salgono.

## Che cosa c'è

| | |
|---|---|
| `index.html` | L'anteprima: l'elenco delle grafiche, la scheda animata, la frase del copione su cui entra. |
| `SCALETTA.md`, `scaletta.csv` | La scaletta per il montaggio: per ogni grafica il punto del copione, la durata e la colonna del minuto, da riempire sulla registrazione. |
| `MONTAGGIO.md`, `montaggio.csv` | La guida al montaggio e il piano: come si mettono le grafiche nel video e, per ognuno dei cinque video della registrazione, il minuto in cui entra ogni grafica (anche come timecode), quando esce e la frase su cui parte. I tempi (in `montaggio.json`) vengono dalla trascrizione parola per parola della registrazione. |
| `scene/` | Le grafiche, un file per capitolo. Ogni scena dice su quale frase entra (`quando`) e come si compone (`fai`). |
| `motore.js` | I pezzi con cui si scrivono le scene (titoli, schede, elenchi, confronti, flussi, cifre, citazioni…) e il tempo. |
| `grafiche.css` | L'aspetto e il movimento: colori e caratteri del sito, animazioni. |
| `genera.cjs` | Trasforma le scene in video e immagini. |
| `catalogo.cjs` | Dopo la generazione, impagina due PDF: il catalogo (miniatura di ogni grafica, frase su cui entra, spazio per il minuto) e le schede ferme una per pagina, in 16:9. |
| `montaggio.cjs` | Riscrive la guida e il piano di montaggio da `montaggio.json` e ne impagina il PDF con le miniature (`out/piano-di-montaggio.pdf`). |
| `consegna.cjs` | Compone la cartella da dare a chi monta: le grafiche che il piano usa, la guida, il piano in CSV, le slide in PDF. Senza la registrazione. |
| `sigla.cjs`, `sigla.html` | I video della sigla d'apertura per chi trasmette la diretta: le immagini in loop e il conto alla rovescia (vedi sotto). |
| `prepara-risorse.cjs` | Prepara caratteri, icone e cartina (già nel repository: serve solo per aggiungerne). |

I video non stanno nel repository: si generano in `out/`, che git ignora.

## Generare i video

Servono Node, Playwright con Chromium e ffmpeg.

```bash
cd grafiche-webinar
npm install
node genera.cjs
```

In `out/` si trovano:

- `mp4/NNN-nome.mp4`: la scheda animata, 1920 × 1080 (16:9), H.264, 30 fotogrammi al secondo (25 con `--fps=25`: la registrazione di questo webinar è a 25);
- `jpg/NNN-nome.jpg`: la stessa scheda completa e ferma, per allungarla in montaggio;
- `alfa/NNN-nome.mov` (ProRes 4444), `.webm` (VP9) e `.png`: i sottopancia con il fondo trasparente.

Alcune varianti:

```bash
node genera.cjs navigatore 44 capitolo-*   # solo alcune: per nome, per numero, per inizio del nome
node genera.cjs --fps=25                   # se la registrazione è a 25 fotogrammi al secondo
node genera.cjs --foto                     # solo le immagini ferme
node genera.cjs --scaletta                 # riscrive solo la scaletta
node genera.cjs --prove=2,-1.3 navigatore  # fotografie di controllo in out/prove/
```

Finita la generazione, `node catalogo.cjs` scrive `out/catalogo.pdf` (il catalogo da sfogliare
o stampare, con la miniatura di ogni grafica) e `out/slide-16x9.pdf` (le schede ferme, una per
pagina, in 16:9: per sfogliarle tutte o proiettarle come diapositive).

Tutte le grafiche insieme richiedono circa cinquanta minuti. Il video è uguale a ogni generazione:
le animazioni non vanno a tempo reale, il generatore le porta avanti un fotogramma alla volta.

## La cartella per chi monta

La registrazione di questo webinar è a 25 fotogrammi al secondo: le grafiche vanno generate
allo stesso modo, così in montaggio non c'è niente da convertire.

```bash
node genera.cjs --fps=25        # video, immagini ferme, sottopancia
node catalogo.cjs --usate       # le slide in PDF, senza le grafiche da non usare
node montaggio.cjs              # la guida e il piano di montaggio
node consegna.cjs "~/Downloads/Grafiche webinar"   # la cartella: grafiche, guida, piano
```

Nella cartella ci sono `GUIDA AL MONTAGGIO.pdf` (come si fa e, video per video, a che minuto
entra ogni grafica), `piano-di-montaggio.csv`, le cartelle `mp4/`, `jpg/` e `alfa/` con le sole
grafiche che il piano usa, `slide-16x9.pdf` e un `LEGGIMI.txt`. La registrazione non viene copiata.

## I video della sigla, per chi trasmette

Sulla pagina della diretta, a «Vai in onda», passano le immagini Revilaw sul webinar e poi
il conto alla rovescia (`diretta/sigla.js`). `node sigla.cjs` ne fa tre file, da mettere nel
flusso prima del video del webinar:

- `out/sigla/attesa-loop.mp4`: le quattro immagini, 32 secondi; la fine si riattacca
  all'inizio, da mandare in loop mentre si aspetta;
- `out/sigla/attesa-10-minuti.mp4`: lo stesso giro ripetuto per dieci minuti, per chi non
  può mandare un file in loop (un po' più compresso, per non pesare troppo);
- `out/sigla/conto-alla-rovescia.mp4`: «La diretta inizia tra 10… 1», dieci secondi, da far
  partire subito prima del video.

Sono in 1920 × 1080, H.264, 25 fotogrammi al secondo come la registrazione, con una traccia
audio muta (AAC 48 kHz stereo), così si accodano al video senza che l'audio compaia a metà.
Immagini e conto sono disegnati dalla sigla vera (`sigla.html` carica `diretta/sigla.js` e
`diretta/diretta.css` in un riquadro di 1920 × 1080): se la sigla cambia, basta rigenerare.
Tre differenze dalla pagina: ogni immagine esce in dissolvenza (sulla pagina lo stacco è
netto), i titoli su due righe vanno a capo in modo equilibrato, e il terzo punto del programma
è scritto come sulla pagina del webinar, «Le ultime domande, e il passo successivo».

## Usarle nel montaggio

- Le **schede** vanno a tutto schermo, sopra il video, mentre l'audio del relatore continua.
  Ognuna si compone da sola in pochi secondi e poi resta ferma: se serve più a lungo si
  prolunga con il suo `jpg`, se serve meno si taglia la coda.
- I **sottopancia** si sovrappongono al video: entrano, restano e escono da soli in 8 secondi
  (10 quello con i tre relatori). Per i primi piani ci sono `124`, `125` e `126`, in basso a
  sinistra, con il marchio. Per l'inquadratura larga, con i tre relatori al tavolo, c'è `144`:
  una targa sotto ciascuno (a sinistra Pizzutelli, al centro Miele, a destra Napolitano);
  `145`, `146` e `147` sono la stessa targa per uno solo, nello stesso posto. Di ognuno c'è
  anche il `png` fermo, trasparente, in 16:9.
- La scheda `119` mostra insieme le tre idee finali di Napolitano; le `120`, `121` e `122`
  le mostrano una alla volta. Si usa l'una o le altre.

## Modificare o aggiungere una grafica

Le scene sono in `scene/`, nell'ordine del copione. Una scena è fatta così:

```js
G.scena({
    id: 'quanto-vale', cap: 1, chi: 'N', rif: 'Domanda 1',
    nome: 'Non «quanto costa», ma «quanto vale»',
    quando: 'Napolitano: «…la domanda giusta non è “quanto costa”…»',
    fai: function (S) {
        S.occhiello('La domanda giusta');
        S.titolo('Non ~quanto costa~,|ma *quanto vale*');
    }
});
```

Nei testi `*così*` mette in evidenza, `_così_` sottolinea, `~così~` cancella, `^così^` è in
grassetto e `|` va a capo. Dopo una modifica si guarda il risultato in `index.html` (aperto da
un piccolo server locale, per esempio `npx serve ..` dalla cartella) e si rigenera la sola scena.

I simboli sono pittogrammi a due toni di [Phosphor](https://phosphoricons.com): per usarne uno
nuovo si aggiunge una riga all'elenco in `prepara-risorse.cjs` (il nome usato nelle scene e il
pittogramma che lo disegna) e si lancia `node prepara-risorse.cjs`.

## Crediti

Caratteri Montserrat e Inter (licenza OFL), pittogrammi Phosphor Icons (licenza MIT), profilo
dell'Italia da Natural Earth (pubblico dominio).
