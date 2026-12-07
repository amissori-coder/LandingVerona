# Grafiche del webinar

Le grafiche animate da inserire nella registrazione del webinar del 10 dicembre 2026,
**«Come migliorare il merito creditizio. Il ruolo del bilancio, della revisione legale e
degli adeguati assetti»** (Sergio Miele con Stefano Pizzutelli e Vincenzo A. Napolitano).

Sono 123 schede animate a tutto schermo e 3 sottopancia con il fondo trasparente,
una per ogni passaggio del copione che merita di essere visto oltre che ascoltato:
aperture dei capitoli, schemi, numeri, confronti, casi, citazioni, le domande dei
partecipanti, la sintesi finale.

## Che cosa c'è

| | |
|---|---|
| `index.html` | L'anteprima: l'elenco delle grafiche, la scheda animata, la frase del copione su cui entra. |
| `SCALETTA.md`, `scaletta.csv` | La scaletta per il montaggio: per ogni grafica il punto del copione, la durata e la colonna del minuto, da riempire sulla registrazione. |
| `scene/` | Le grafiche, un file per capitolo. Ogni scena dice su quale frase entra (`quando`) e come si compone (`fai`). |
| `motore.js` | I pezzi con cui si scrivono le scene (titoli, schede, elenchi, confronti, flussi, cifre, citazioni…) e il tempo. |
| `grafiche.css` | L'aspetto e il movimento: colori e caratteri del sito, animazioni. |
| `genera.cjs` | Trasforma le scene in video e immagini. |
| `catalogo.cjs` | Dopo la generazione, impagina un PDF con la miniatura di ogni grafica, la frase su cui entra e lo spazio per il minuto. |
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

- `mp4/NNN-nome.mp4`: la scheda animata, 1920 × 1080, 30 fotogrammi al secondo, H.264;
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

Finita la generazione, `node catalogo.cjs` scrive `out/catalogo.pdf`: il catalogo da sfogliare
o stampare, con la miniatura di ogni grafica.

Tutte le grafiche insieme richiedono circa un'ora. Il video è uguale a ogni generazione:
le animazioni non vanno a tempo reale, il generatore le porta avanti un fotogramma alla volta.

## Usarle nel montaggio

- Le **schede** vanno a tutto schermo, sopra il video, mentre l'audio del relatore continua.
  Ognuna si compone da sola in pochi secondi e poi resta ferma: se serve più a lungo si
  prolunga con il suo `jpg`, se serve meno si taglia la coda.
- I **sottopancia** si sovrappongono al video (in basso a sinistra): entrano, restano e
  escono da soli in 8 secondi.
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

Le icone sono quelle di [Lucide](https://lucide.dev/icons): per usarne una nuova si aggiunge il
nome all'elenco in `prepara-risorse.cjs` e si lancia `node prepara-risorse.cjs`.

## Crediti

Caratteri Montserrat e Inter (licenza OFL), icone Lucide (licenza ISC), profilo dell'Italia
da Natural Earth (pubblico dominio).
