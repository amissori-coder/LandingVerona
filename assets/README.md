# Loghi dei Partner

Salvare in questa cartella i seguenti file immagine (PNG con sfondo trasparente consigliato):

| File atteso             | Contenuto                                                       |
|-------------------------|-----------------------------------------------------------------|
| `logo-revilaw.png`      | Logo Revilaw completo (R + wordmark in blu navy)               |
| `logo-revilaw-mark.png` | Marchio "R" Revilaw in bianco, per la navbar scura             |
| `logo-advant-nctm.png`  | Logo Advant Nctm (ADVANT in rosso + Nctm in grigio)            |
| `logo-unindustria.png`  | Logo Unindustria "associato" con aquila                        |
| `logo-sole24ore.png`    | Logo Gruppo Il Sole 24 Ore (media partner)                     |

## Formati e dimensioni consigliate

- **Formato**: PNG con sfondo trasparente (oppure SVG)
- **Risoluzione**: almeno 2x per retina display
  - `logo-revilaw.png`: 400 × 120 px
  - `logo-advant-nctm.png`: 600 × 180 px
  - `logo-unindustria.png`: 600 × 240 px
  - `logo-revilaw-mark.png`: 128 × 128 px

## Come salvare i file

Copiare i file nelle rispettive posizioni:

```
29.04/
└── assets/
    ├── logo-revilaw.png
    ├── logo-revilaw-mark.png
    ├── logo-advant-nctm.png
    └── logo-unindustria.png
```

Una volta salvati, la landing page li mostrerà automaticamente al posto dei placeholder.

## Marchio Regione Lombardia (patrocinio)

Patrocinio concesso dall'Assessore allo Sviluppo economico il 2 dicembre 2026
per **una sola iniziativa**: «Merito creditizio, crescita e competitività delle
imprese», Milano, Excelsior Hotel Gallia, 26 febbraio 2027. Non va usato per
altri eventi o pagine.

| File                                | Contenuto                                                                  |
|-------------------------------------|----------------------------------------------------------------------------|
| `logo-regione-lombardia.png`        | Marchio "a bandiera" in positivo, sfondo trasparente: il file fornito dalla Regione, non modificato (801 × 232 px) |
| `dizione-con-il-patrocinio-di.svg`  | La dizione «Con il Patrocinio di» nel carattere SF Old Republic, convertita in tracciati (il carattere non consente l'incorporamento, quindi non lo pubblichiamo come webfont) |
| `dizione-con-il-patrocinio-di.png`  | La stessa dizione in PNG trasparente (621 × 48 px), per le mail: i programmi di posta non leggono gli SVG |

Regole (lettera di concessione e Brandbook regionale 2018), da rispettare
ovunque compaia il marchio:

- il marchio si puo' **solo ingrandire o ridurre** in proporzione: niente
  ritagli, ricolorazioni, opacita', filtri, ombre o effetti al passaggio
  del mouse; rosa camuna, quadrato e scritta restano insieme;
- **base minima 76 px** (20 mm in stampa);
- **area di rispetto** libera su tutti e quattro i lati pari a 1/4 del
  quadrato (il quadrato e' alto quanto tutto il marchio: marchio alto
  64 px -> 16 px liberi);
- preceduto dalla dizione **«Con il Patrocinio di»** in SF Old Republic;
- su **sfondo neutro** (questo file e' per fondi chiari), **una sola volta**
  nella stessa composizione;
- **separato in modo chiaro dai marchi privati** (Revilaw, sponsor, media
  partner) e, se ci sono altri enti, prima di province e comuni;
- ogni materiale di comunicazione con il marchio (pagine web, inviti, PDF,
  locandine, social, newsletter) va **sottoposto in bozza alla Regione e
  autorizzato** sulla piattaforma Bandi online prima di essere diffuso.

Dove compare oggi:

- pagina `milano_febbraio_2027/` (fascia sotto l'apertura), scheda
  dell'evento di Milano nella home e finestra che si apre sulla home
  (`event-banner.js`, campo `finestra.patrocinio`);
- immagine di anteprima della pagina di Milano (`og/milano_febbraio_2027.jpg`,
  quella che si vede condividendo il link su WhatsApp, LinkedIn, Facebook):
  riquadro bianco a destra, marchio largo 400 punti su 1200 perche' si legga
  anche nell'anteprima piccola del telefono. La disegna
  `scripts/anteprime/genera-anteprime.cjs` (elenco `PATROCINI`);
- save the date in PDF e sue anteprime (fascia bianca in basso);
- mail del sito per Milano 2027 (conferma, invito d'ingresso, variazioni,
  conferme B2B), PDF dell'invito d'ingresso e lettere d'invito alle aziende:
  tutto passa da `email-service/lib/patrocinio.js`.
