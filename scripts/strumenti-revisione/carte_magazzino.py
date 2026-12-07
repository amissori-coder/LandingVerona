# -*- coding: utf-8 -*-
"""Le carte di lavoro Excel della verifica di magazzino (scheda «Inventario di
magazzino» di Strumenti di revisione), in formato Revilaw: allegato 4 per la
societa' (valorizzazione), conta fisica (con il roll-back alla chiusura), slow
moving, price test (con la distinta base), cut-off, memorandum dell'inventario
fisico, campionamento MUS e market test.

Ogni file ha il foglio «Istruzioni», la carta da compilare e un «Esempio»
compilato con dati di fantasia (conta fisica e price test hanno due carte con
il loro esempio; il campionamento MUS ha anche i parametri del rischio). Le formule usano solo funzioni presenti in
tutte le versioni di Excel e in LibreOffice (niente TEXT con codici di data, che
cambiano con la lingua: le date diventano testo con DAY, MONTH e YEAR).

    python3 scripts/strumenti-revisione/carte_magazzino.py [cartella di uscita]

Senza cartella scrive in area-riservata/strumenti-revisione/allegati. Excel
ricalcola tutto all'apertura; per salvare nei file anche i valori calcolati
(anteprime) aprirli e salvarli una volta con LibreOffice o Excel. Poi
rilanciare fascicoli.py e cambiare SR_DATI_VERSIONE in app.js.
"""
import os, sys, datetime as dt
import openpyxl
from openpyxl.styles import Alignment
from openpyxl.worksheet.pagebreak import Break
from openpyxl.workbook.properties import CalcProperties
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from revilaw_xls import *  # noqa

D = dt.datetime


def nuovo():
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    return wb


def proprieta(wb, titolo, oggetto):
    wb.properties.creator = 'Revilaw S.p.A.'
    wb.properties.lastModifiedBy = 'Revilaw S.p.A.'
    wb.properties.title = titolo
    wb.properties.subject = oggetto
    wb.properties.company = 'Revilaw S.p.A.'


def finisci(wb, file):
    wb.calculation = CalcProperties(fullCalcOnLoad=True)
    for ws in wb.worksheets:
        ws.sheet_view.tabSelected = False
    wb.active = 0
    wb.worksheets[0].sheet_view.tabSelected = True
    wb.save(file)


def ident(ws, r, sx, dx, ultima):
    """Campi dell'intestazione: (etichetta, valore, formato, c_et1, c_et2, c_v1, c_v2[, riga]).
    Senza riga esplicita i campi vanno uno sotto l'altro a partire da r."""
    for gruppo in (sx, dx):
        for i, campo in enumerate(gruppo):
            et, val, fmt, a, b, c, d = campo[:7]
            riga = campo[7] if len(campo) > 7 else r + i
            etichetta_valore(ws, riga, a, b, et, c, d, val, fmt=fmt)


# =====================================================================
# 1. Allegato 4: valorizzazione dell'inventario di magazzino (cliente)
# =====================================================================

VAL_RIGHE = 300
VAL_ES = [
    dict(cod='MP-0101', des='Granulo di polipropilene', cat='MP', um='kg', q=18500, car=120000, sca=115300, p=1.4235),
    dict(cod='MP-0144', des='Pigmento blu concentrato', cat='MP', um='kg', q=640, car=2400, sca=2150, p=6.81),
    dict(cod='SL-2030', des='Corpo contenitore stampato', cat='SL', um='pezzi', q=12400, car=85000, sca=82600, p=0.915),
    dict(cod='PF-1001', des='Contenitore 5 litri', cat='PF', um='pezzi', q=22750, car=140000, sca=138200, p=1.96),
    dict(cod='PF-1002', des='Contenitore 10 litri', cat='PF', um='pezzi', q=9800, car=60000, sca=61300, p=2.87),
    dict(cod='PF-1105', des='Coperchio standard', cat='PF', um='pezzi', q=48000, car=210000, sca=205500, p=0.245),
    dict(cod='MC-5001', des='Etichette adesive', cat='MC', um='pezzi', q=35000, car=100000, sca=90000, p=0.038),
    dict(cod='MC-5002', des='Imballi in cartone', cat='MC', um='pezzi', q=4200, car=30000, sca=29100, p=0.52,
         note='di cui 1.000 pezzi presso il terzista'),
]
METODI = ['Costo medio ponderato annuale', 'Costo medio ponderato per periodo', 'FIFO', 'LIFO',
          'Costo specifico', 'Altro (indicare nelle note)']


def val_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 18, 32, 11, 11, 14, 14, 14, 15, 17, 30])
    U = 11
    testata(ws, U, 'Valorizzazione dell\'inventario di magazzino',
            'Allegato 4 · Da compilare a cura della società' + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 5),
        ('Compilato da', 'Ufficio amministrazione' if es else None, None, 1, 2, 3, 5),
        ('Metodo di valorizzazione', METODI[0] if es else None, None, 1, 2, 3, 5),
    ], [
        ('Data di riferimento dell\'inventario', D(2026, 12, 31) if es else None, DATA, 7, 8, 9, 10),
        ('Data di compilazione', D(2027, 1, 20) if es else None, DATA, 7, 8, 9, 10),
        ('Valore delle rimanenze nel bilancio di verifica', None, EURO, 7, 8, 9, 10),
    ], U)
    lista(ws, METODI, 'C7:E7')
    for rr in (4, 8, 11):
        ws.row_dimensions[rr].height = 6
    r0, n = 14, VAL_RIGHE
    rf = r0 + n - 1
    rt = rf + 1
    TOT = '$J$%d' % rt
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 9, [
        (1, 3, 'Totale della valorizzazione', '=' + TOT, EURO),
        (4, 5, 'Codici compilati', '=COUNTA(%s)' % rng('B'), NUM0),
        (6, 7, 'Differenza con il bilancio di verifica', '=IF($I$7="","",%s-$I$7)' % TOT, EURO),
        (8, 9, 'Righe incomplete (quantità o costo mancanti)',
         '=SUMPRODUCT((%s<>"")*(((%s="")+(%s=""))>0))' % (rng('B'), rng('F'), rng('I')), NUM0),
        (10, 10, 'Quantità o costi negativi', '=COUNTIF(%s,"<0")+COUNTIF(%s,"<0")' % (rng('F'), rng('I')), NUM0),
        (11, 11, 'Esito dei controlli',
         '=IF(D10=0,"in attesa dei dati",IF(OR(H10>0,J10>0),"da verificare: righe incomplete o negative",'
         'IF($I$7="","manca il valore del bilancio di verifica",IF(ABS(F10)>=1,"da verificare: differenza con il bilancio","ok"))))',
         None),
    ])
    ws['K10'].alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws['K10'].font = font(9, True, NAVY)
    esiti(ws, 'K10', ok=('ok',), ko=('da verificare',), warn=('in attesa', 'manca'))
    legenda(ws, 12, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice articolo', k='cod'),
        dict(t='Descrizione', k='des'),
        dict(t='Categoria\n(MP, SL, PF, MC)', k='cat', al='center'),
        dict(t='Unità di misura', k='um', al='center'),
        dict(t='Quantità in giacenza (Q)', k='q', fmt=NUM),
        dict(t='Carichi dell\'esercizio (quantità)', k='car', fmt=NUM),
        dict(t='Scarichi dell\'esercizio (quantità)', k='sca', fmt=NUM),
        dict(t='Costo unitario (P)', k='p', fmt=UNIT),
        dict(t='Valore (P × Q)', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(F{0}="",I{0}=""),"",F{0}*I{0})'.format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, ['MP', 'SL', 'PF', 'MC'], 'D%d:D%d' % (r0, rf), 'Categoria')
    unisci(ws, rt, 1, 9)
    cella(ws, rt, 1, 'TOTALE', font(10, True, NAVY), bg=F_TOT, al=Alignment(horizontal='right', vertical='center'))
    stile_area(ws, rt, 1, U, bg=F_TOT)
    cella(ws, rt, 10, '=SUM(J%d:J%d)' % (r0, rf), font(10, True, NAVY), fmt=EURO, bg=F_TOT,
          al=Alignment(horizontal='right', vertical='center'), bordo=True)
    ws.row_dimensions[rt].height = 20
    if es:
        tot = round(sum(x['q'] * x['p'] for x in es), 2)
        ws['I7'] = tot
    ws.freeze_panes = 'C%d' % r0
    ws.auto_filter.ref = 'A%d:K%d' % (r0 - 1, rf)
    ultima = r0 + len(es) + 2 if es else rt
    stampa(ws, 'A1:K%d' % (rt if not es else rt), titoli='%d:%d' % (r0 - 1, r0 - 1),
           piede='Allegato 4 · Valorizzazione dell\'inventario di magazzino')
    if es:
        # nell'esempio si stampano solo le righe compilate e il totale
        for r in range(r0 + len(es), rf + 1):
            ws.row_dimensions[r].hidden = True
    return ws


def valorizzazione(file):
    wb = nuovo()
    proprieta(wb, 'Allegato 4 · Valorizzazione dell\'inventario di magazzino',
              'Verifica di magazzino · da compilare a cura della società')
    val_foglio(wb, 'Valorizzazione', None)
    val_foglio(wb, 'Esempio', VAL_ES)
    istruzioni(wb, 'Istruzioni per la compilazione', 'Allegato 4 · Valorizzazione dell\'inventario di magazzino · a cura della società', [
        ('h', 'A che cosa serve'),
        ('p', 'Con questo file la società comunica al revisore le giacenze di magazzino alla data di riferimento '
              'dell\'inventario, di norma la data di chiusura dell\'esercizio, articolo per articolo: quantità, '
              'carichi e scarichi dell\'esercizio, costo unitario e valore. Il revisore lo usa per estrarre il campione '
              'degli articoli da ricontare e per le verifiche sulla valorizzazione (price test), sui prodotti a lento '
              'rigiro (slow moving) e sulla competenza dei movimenti (cut-off).'),
        ('h', 'Come si compila'),
        ('l', ['Nel foglio «Valorizzazione» compilare l\'intestazione: denominazione della società, data di riferimento '
               'dell\'inventario, nome di chi compila, data di compilazione e metodo di valorizzazione adottato (si sceglie '
               'dall\'elenco).',
               'Indicare il valore delle rimanenze che risulta dal bilancio di verifica alla stessa data: il file lo '
               'confronta con il totale della valorizzazione.',
               'Inserire un articolo per riga, dalla prima riga della tabella e senza lasciare righe vuote in mezzo. Se il '
               'tabulato si esporta dal gestionale, incollare solo i valori (Incolla speciale, Valori) nelle colonne gialle, '
               'così formule e formati restano intatti.',
               'La colonna «Valore (P × Q)» e il totale si calcolano da soli: non vanno compilati né sovrascritti.',
               'Prima di inviare il file controllare il riquadro «Esito dei controlli», che deve risultare «ok». Se compare '
               '«da verificare», correggere le righe incomplete, i valori negativi o la differenza con il bilancio di '
               'verifica, oppure spiegarne il motivo nella colonna «Note».'], 'num'),
        ('h', 'Le colonne della tabella'),
        ('tab', ['Colonna', 'Contenuto', 'Compilazione'], [
            ['Codice articolo', 'Codice dell\'articolo nel gestionale di magazzino.', 'Da compilare'],
            ['Descrizione', 'Descrizione dell\'articolo.', 'Da compilare'],
            ['Categoria', 'MP materie prime, SL semilavorati, PF prodotti finiti, MC merci: si sceglie dall\'elenco.', 'Da compilare'],
            ['Unità di misura', 'Pezzi, kg, litri, metri: la stessa usata per la quantità e per il costo unitario.', 'Da compilare'],
            ['Quantità in giacenza (Q)', 'Quantità di proprietà alla data di riferimento, comprese le merci presso terzi e '
             'escluse le merci di terzi presenti nei magazzini della società.', 'Da compilare'],
            ['Carichi e scarichi dell\'esercizio', 'Quantità caricate e scaricate nell\'esercizio: servono al revisore per '
             'l\'analisi del lento rigiro.', 'Da compilare'],
            ['Costo unitario (P)', 'Costo unitario di acquisto o di produzione, determinato con il metodo indicato '
             'nell\'intestazione.', 'Da compilare'],
            ['Valore (P × Q)', 'Quantità per costo unitario; il totale è in fondo alla tabella e nel riquadro di sintesi.', 'Automatica'],
            ['Note', 'Precisazioni utili: merci presso terzi, articoli obsoleti o danneggiati, svalutazioni già stanziate.', 'Da compilare'],
        ], [1, 2, 1]),
        ('h', 'Controlli automatici'),
        ('l', ['Totale della valorizzazione e numero dei codici compilati.',
               'Differenza tra il totale e il valore delle rimanenze nel bilancio di verifica (tollerati gli arrotondamenti '
               'sotto un euro).',
               'Righe incomplete: codice presente ma quantità o costo unitario mancanti.',
               'Quantità o costi unitari negativi.']),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Se servono più righe'),
        ('p', 'La tabella ha %d righe. Se ne servono di più, selezionare una riga all\'interno della tabella (non la riga '
              'del totale), inserire le righe necessarie e copiarvi dalla riga sopra la formula della colonna «Valore»: il '
              'totale e i controlli le comprendono automaticamente.' % VAL_RIGHE),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra la tabella compilata con dati di fantasia. Serve solo come riferimento: non va '
              'modificato né restituito al posto del foglio «Valorizzazione».'),
        ('spazio',),
        ('nota', 'Il file compilato va restituito al revisore insieme all\'attestazione dell\'inventario e al bilancio di '
                 'verifica alla data di chiusura dell\'esercizio.'),
    ], 'Allegato 4 · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 2. Conta fisica del revisore (allegato 1)
# =====================================================================

CF_RIGHE = 25
SELEZIONI = ['MUS', 'Ragionata', 'Dal fisico al contabile']
CF_ES = [
    dict(cod='MP-0101', des='Granulo di polipropilene', ub='Magazzino A, scaffale 3', sel='MUS', um='kg', a=18500, p=1.4235, v=26334.75, b=18500),
    dict(cod='MP-0144', des='Pigmento blu concentrato', ub='Magazzino A, scaffale 7', sel='MUS', um='kg', a=640, p=6.81, v=4358.40, b=640),
    dict(cod='SL-2030', des='Corpo contenitore stampato', ub='Reparto stampaggio', sel='MUS', um='pezzi', a=12400, p=0.915, v=11346.00, b=12380,
         note='20 pezzi scartati non scaricati: la società rettifica'),
    dict(cod='PF-1001', des='Contenitore 5 litri', ub='Magazzino B e terzista', sel='MUS', um='pezzi', a=22750, p=1.96, v=44590.00, b=22750,
         note='contati anche i 2.000 pezzi presso il terzista'),
    dict(cod='PF-1002', des='Contenitore 10 litri', ub='Magazzino B', sel='MUS', um='pezzi', a=9800, p=2.87, v=28126.00, b=9800),
    dict(cod='PF-1105', des='Coperchio standard', ub='Magazzino B, area 2', sel='Ragionata', um='pezzi', a=48000, p=0.245, v=11760.00, b=47600,
         note='differenza di 400 pezzi: richiesto il movimento'),
    dict(cod='MP-0233', des='Additivo antistatico', ub='Magazzino A, scaffale 1', sel='Dal fisico al contabile', um='kg', a=310, p=12.40, v=3844.00, b=310,
         note='articolo scelto in magazzino e cercato nel tabulato'),
]
CF_LAVORO = ('Sulla base degli accordi con la società abbiamo ottenuto il tabulato valorizzato delle giacenze complessive '
             '(materie prime, semilavorati e prodotti finiti). Con l\'ausilio del campionamento statistico (MUS) abbiamo '
             'estratto i codici da ricontare. Per assicurare la completezza della riconta abbiamo individuato l\'esatta '
             'ubicazione di ciascun codice nei diversi magazzini della società e lo abbiamo contato nella sua interezza, '
             'anche quando l\'articolo era dislocato in più magazzini. Per introdurre un elemento di imprevedibilità abbiamo '
             'scelto un articolo presente in magazzino e non compreso nel campione, siamo risaliti al relativo codice nel '
             'tabulato e lo abbiamo fatto contare per intero (verifica dal fisico al contabile).')
CF_CONCL_ES = ('Per i codici selezionati abbiamo ricalcolato il valore totale moltiplicando la quantità per il costo '
               'unitario, senza differenze. Le differenze di conta rilevate su due codici sono di importo inferiore '
               'all\'errore trascurabile e sono state comunicate alla società per la rettifica. Ci riserviamo di verificare '
               'la corrispondenza delle quantità contate con il tabulato definitivo delle giacenze alla data di chiusura e di '
               'approfondire la valorizzazione nel price test. In base al lavoro svolto non sono emersi rilievi.')
CF_CONCL = ('Per i codici selezionati abbiamo ricalcolato il valore totale moltiplicando la quantità per il costo unitario. '
            'Ci riserviamo di verificare la corrispondenza delle quantità contate con il tabulato definitivo delle giacenze '
            'alla data di chiusura, con eventuali procedure di roll-forward, e di approfondire la valorizzazione nelle '
            'procedure di revisione pianificate su tale asserzione (price test). In base al lavoro svolto non sono emersi '
            'rilievi.')


def cf_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 13, 27, 18, 15, 9, 13, 12, 14, 12, 13, 12, 13, 14, 30])
    U = 15
    testata(ws, U, 'Carta di lavoro · Conta fisica del revisore',
            'Verifica di magazzino · Allegato 1 · Riepilogo della conta fisica campionaria' + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
        ('Data della conta', D(2026, 12, 30) if es else None, DATA, 1, 2, 3, 4),
        ('Luogo della conta', 'Stabilimento di Verona' if es else None, None, 1, 2, 3, 4),
    ], [
        ('Valore complessivo del tabulato di magazzino', 251230.80 if es else None, EURO, 6, 8, 9, 10),
        ('Errore trascurabile (dalla pianificazione)', 2500 if es else None, EURO, 6, 8, 9, 10),
        ('Preparato da', 'M. Rossi, 30/12/2026' if es else None, None, 12, 13, 14, 15, 5),
        ('Rivisto da', 'L. Bianchi, 15/01/2027' if es else None, None, 12, 13, 14, 15, 6),
    ], U)
    r0, n = 16, CF_RIGHE
    rf = r0 + n - 1
    rt = rf + 1
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 10, [
        (1, 3, 'Valore verificato (somma del valore da tabulato dei codici contati)', '=$I$%d' % rt, EURO),
        (4, 5, 'Copertura sul valore del tabulato', '=IF(OR($I$5="",$I$5=0),"",$I$%d/$I$5)' % rt, PERC),
        (6, 7, 'Codici contati', '=COUNT(%s)' % rng('K'), NUM0),
        (8, 9, 'Codici con differenze di quantità', '=COUNTIF(%s,">0")+COUNTIF(%s,"<0")' % (rng('L'), rng('L')), NUM0),
        (10, 11, 'Differenze in valore (somma)', '=$M$%d' % rt, EURO),
        (12, 13, 'Errori di ricalcolo (oltre 1 euro)', '=COUNTIF(%s,">=1")+COUNTIF(%s,"<=-1")' % (rng('J'), rng('J')), NUM0),
        (14, 15, 'Confronto con l\'errore trascurabile',
         '=IF(F11=0,"in attesa della conta",IF($I$6="","manca l\'errore trascurabile",'
         'IF(ABS($M$%d)<=$I$6,"ok: entro l\'errore trascurabile","da segnalare: sopra l\'errore trascurabile")))' % rt, None),
    ])
    ws['N11'].alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws['N11'].font = font(9, True, NAVY)
    esiti(ws, 'N11', ok=('ok',), ko=('da segnalare',), warn=('in attesa', 'manca'))
    legenda(ws, 13, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice articolo', k='cod'),
        dict(t='Descrizione', k='des'),
        dict(t='Ubicazione (magazzino, scaffale)', k='ub'),
        dict(t='Selezione', k='sel', al='center'),
        dict(t='Unità di misura', k='um', al='center'),
        dict(t='Quantità da tabulato (A)', k='a', fmt=NUM),
        dict(t='Costo unitario (P)', k='p', fmt=UNIT),
        dict(t='Valore da tabulato', k='v', fmt=EURO),
        dict(t='Ricalcolo: A × P meno valore', tipo='calc', fmt=NUM,
             f=lambda r: '=IF(OR(G{0}="",H{0}="",I{0}=""),"",G{0}*H{0}-I{0})'.format(r)),
        dict(t='Quantità contata (B)', k='b', fmt=NUM),
        dict(t='Differenza di quantità (B - A)', tipo='calc', fmt=NUM,
             f=lambda r: '=IF(OR(G{0}="",K{0}=""),"",K{0}-G{0})'.format(r)),
        dict(t='Differenza in valore (B - A) × P', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(L{0}="",H{0}=""),"",L{0}*H{0})'.format(r)),
        dict(t='Esito', tipo='calc', al='center',
             f=lambda r: '=IF(K{0}="","",IF(AND(L{0}=0,ABS(N(J{0}))<1),"ok","da verificare"))'.format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols)
    ws.cell(row=r0 - 2, column=7, value='A').font = font(9, True, GOLDD)
    ws.cell(row=r0 - 2, column=11, value='B').font = font(9, True, GOLDD)
    for c in (7, 11):
        ws.cell(row=r0 - 2, column=c).alignment = Alignment(horizontal='center')
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, SELEZIONI, 'E%d:E%d' % (r0, rf), 'Selezione')
    esiti(ws, 'N%d:N%d' % (r0, rf), ok=('ok',), ko=('da verificare',))
    diverso_da_zero(ws, 'J%d:J%d' % (r0, rf), 0.99)
    diverso_da_zero(ws, 'L%d:M%d' % (r0, rf))
    unisci(ws, rt, 1, 8)
    stile_area(ws, rt, 1, U, bg=F_TOT)
    cella(ws, rt, 1, 'TOTALE', font(10, True, NAVY), bg=F_TOT, al=Alignment(horizontal='right', vertical='center'))
    for c, col in ((9, 'I'), (13, 'M')):
        cella(ws, rt, c, '=SUM(%s%d:%s%d)' % (col, r0, col, rf), font(10, True, NAVY), fmt=EURO, bg=F_TOT,
              al=Alignment(horizontal='right', vertical='center'), bordo=True)
    ws.row_dimensions[rt].height = 20
    r = rt + 2
    sezione(ws, r, 1, U, 'Lavoro svolto')
    paragrafo(ws, r + 1, 1, U, CF_LAVORO, color=C_INPUT, bg=F_INPUT, bordo=True)
    sezione(ws, r + 3, 1, U, 'Conclusioni')
    auto = ('=IF($F$11=0,"Il riepilogo automatico compare quando si inseriscono le quantità contate.",'
            '"Con la conta campionaria abbiamo verificato il "&IF($D$11="","n.d.",FIXED($D$11*100,1)&"%%")&" del valore del '
            'tabulato ("&$F$11&" codici contati, "&$H$11&" con differenze di quantità; differenze in valore pari a "'
            '&FIXED($M$%d,2)&" euro).")' % rt)
    paragrafo(ws, r + 4, 1, U, auto, bg=F_CALC, bordo=True, minimo=30)
    ws.cell(row=r + 4, column=1).font = font(10, True, NAVY)
    paragrafo(ws, r + 5, 1, U, CF_CONCL_ES if es else CF_CONCL, color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:O%d' % (r + 5), piede='Allegato 1 · Conta fisica del revisore')
    if es:
        for rr in range(r0 + len(es), rf + 1):
            ws.row_dimensions[rr].hidden = True
    return ws


def conta_fisica(file):
    wb = nuovo()
    proprieta(wb, 'Carta di lavoro · Conta fisica del revisore', 'Verifica di magazzino · Allegato 1')
    cf_foglio(wb, 'Carta di lavoro', None)
    cf_foglio(wb, 'Esempio', CF_ES)
    rb_foglio(wb, 'Roll-back', None)
    rb_foglio(wb, 'Esempio roll-back', RB_ES)
    istruzioni(wb, 'Istruzioni · Conta fisica del revisore', 'Verifica di magazzino · Allegato 1 · carta di lavoro del revisore', [
        ('h', 'A che cosa serve'),
        ('p', 'La carta riepiloga la conta fisica campionaria svolta dal revisore: per ciascun codice estratto confronta la '
              'quantità del tabulato di magazzino (A) con la quantità contata (B), ricalcola il valore del tabulato e misura '
              'le differenze in quantità e in valore. Il riepilogo indica la copertura ottenuta sul valore complessivo del '
              'magazzino e confronta le differenze con l\'errore trascurabile.'),
        ('p', 'Si usa nella scheda «Inventario di magazzino» di Strumenti di revisione, al passaggio 17 (verifica del '
              'campione e riconciliazione con DDT e fatture) e, per il dal fisico al contabile, al passaggio 18.'),
        ('h', 'Come si compila'),
        ('l', ['Nell\'intestazione indicare società, data di chiusura dell\'esercizio, data e luogo della conta, valore '
               'complessivo del tabulato di magazzino ed errore trascurabile tratto dalla pianificazione.',
               'Per ogni codice del campione riportare dal tabulato codice, descrizione, unità di misura, quantità (A), costo '
               'unitario e valore; indicare l\'ubicazione e come è stato selezionato (MUS, ragionata o dal fisico al '
               'contabile).',
               'Durante la conta inserire la quantità contata (B). Differenze, ricalcolo ed esito si calcolano da soli.',
               'Per ogni riga con esito «da verificare» annotare nella colonna «Note» la causa (movimento non registrato, '
               'errore di conta, merce di terzi) e il documento che la giustifica.',
               'Adattare il testo di «Lavoro svolto» e delle «Conclusioni» al lavoro effettivamente svolto: la prima riga '
               'delle conclusioni si compila in automatico con copertura e differenze.',
               'Compilare «Preparato da» e «Rivisto da» con nome e data, poi allegare la carta in Revisoft (passaggio 28).'], 'num'),
        ('h', 'Le colonne della tabella'),
        ('tab', ['Colonna', 'Contenuto', 'Compilazione'], [
            ['Ubicazione', 'Magazzino e posizione in cui si trova l\'articolo: se è in più magazzini si contano tutti.', 'Da compilare'],
            ['Selezione', 'MUS (campionamento statistico), ragionata, oppure dal fisico al contabile per l\'elemento di '
             'imprevedibilità.', 'Da compilare'],
            ['Quantità, costo e valore da tabulato', 'Dati del tabulato valorizzato della società (allegato 4).', 'Da compilare'],
            ['Ricalcolo', 'Quantità per costo unitario meno il valore del tabulato: deve essere zero; in rosso se supera '
             'un euro.', 'Automatica'],
            ['Quantità contata (B)', 'Quantità rilevata dal revisore.', 'Da compilare'],
            ['Differenze', 'Differenza di quantità (B - A) e sua valorizzazione al costo unitario.', 'Automatica'],
            ['Esito', '«ok» se la quantità contata coincide e il ricalcolo torna, altrimenti «da verificare».', 'Automatica'],
        ], [1, 2, 1]),
        ('h', 'Riepilogo e controlli'),
        ('l', ['Valore verificato e copertura: somma del valore da tabulato dei codici della tabella e sua incidenza sul '
               'valore complessivo del tabulato.',
               'Codici contati, codici con differenze di quantità ed errori di ricalcolo.',
               'Differenze in valore confrontate con l\'errore trascurabile: se lo superano vanno segnalate alla società '
               '(passaggio 26) e, se non corrette, riportate nella scheda «Errori rilevati» di Revisoft (passaggio 27).']),
        ('h', 'Il foglio «Roll-back»'),
        ('p', 'Quando la conta del revisore non avviene alla data di chiusura (per esempio la verifica del campione fatta a '
              'gennaio), le quantità contate vanno riportate alla chiusura. Per ogni codice si indicano la quantità contata '
              'alla data della verifica e i carichi e gli scarichi intervenuti tra le due date, riscontrati sui documenti: il '
              'foglio ricostruisce la quantità alla chiusura e la confronta con il tabulato definitivo. Se la verifica è '
              'successiva alla chiusura si tolgono i carichi e si aggiungono gli scarichi (roll-back); se è precedente si fa '
              'il contrario (roll-forward). Le differenze in valore si confrontano con l\'errore trascurabile.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra la carta compilata con dati di fantasia, compresa una differenza di conta e un '
              'articolo scelto dal fisico al contabile; il foglio «Esempio roll-back» riporta alla chiusura le quantità '
              'contate il 20 gennaio. Sono solo un riferimento: si lavora sui fogli «Carta di lavoro» e «Roll-back».'),
        ('spazio',),
        ('nota', 'Se servono più righe, inserirle all\'interno della tabella (non sotto il totale) e copiarvi le formule '
                 'delle colonne grigie dalla riga sopra: totali e riepilogo le comprendono automaticamente.'),
    ], 'Allegato 1 · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 3. Slow moving (allegato 6)
# =====================================================================

SM_RIGHE = 40
SM_ES = [
    dict(cod='PF 10101', des='Prodotto finito 1', cat='PF', qi=120000, qf=95000, sc=610000, p=0.98),
    dict(cod='PF 03059', des='Prodotto finito 2', cat='PF', qi=90000, qf=30500, sc=800000, p=1.11),
    dict(cod='PF 15478', des='Prodotto finito 3', cat='PF', qi=60000, qf=31960, sc=400000, p=0.93),
    dict(cod='PF 52698', des='Prodotto finito 4', cat='PF', qi=85000, qf=76685, sc=150000, p=1.95,
         note='vicino alla soglia: verificate le vendite di gennaio'),
    dict(cod='PF 31101', des='Prodotto finito 5', cat='PF', qi=98000, qf=98230, sc=30000, p=2.60, sv=127699,
         note='linea fuori catalogo: svalutazione al 50%'),
    dict(cod='PF 41589', des='Prodotto finito 6', cat='PF', qi=25000, qf=10826, sc=12000, p=3.00, sv=9743.40,
         note='confezioni danneggiate: svalutazione al 30%'),
    dict(cod='PF 43081', des='Prodotto finito 7', cat='PF', qi=40000, qf=14586, sc=300000, p=2.00),
    dict(cod='PF 21345', des='Prodotto finito 8', cat='PF', qi=150000, qf=137076, sc=900000, p=4.00),
]
SM_OBIETTIVO = ('Verificare la completezza e l\'accuratezza dell\'analisi dei codici a lento rigiro (slow moving e no '
                'moving) e l\'adeguatezza del fondo obsolescenza stanziato in bilancio.')
SM_LAVORO = ('Il revisore ha considerato per l\'analisi del lento rigiro solo i prodotti finiti poiché, dai piani di '
             'produzione e dalle previsioni di vendita dell\'ufficio commerciale, non emergono rischi specifici di lento '
             'rigiro per materie prime e semilavorati. Ottenuta dal management l\'analisi dei codici a lenta movimentazione '
             'alla data di chiusura, ne abbiamo verificato i dati di quantità e di scarico, ricalcolato l\'indice di rotazione '
             'e i giorni di giacenza, discusso con la società le possibilità di utilizzo futuro degli articoli oltre la soglia '
             'e verificato la congruità del fondo obsolescenza stanziato in bilancio.')
SM_CONCL = ('La società, per policy interna, svaluta le rimanenze che non presentano movimenti per un periodo superiore a '
            '200 giorni. Dall\'analisi emergono due articoli oltre la soglia (PF 31101 e PF 41589). Sulla base degli elementi '
            'raccolti la svalutazione stimata supera il fondo obsolescenza stanziato e la differenza è superiore all\'errore '
            'trascurabile: abbiamo chiesto alla società di adeguare il fondo (passaggio 26).')


def sm_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 12, 24, 10, 13, 13, 14, 11, 15, 14, 11, 11, 14, 15, 30])
    U = 15
    testata(ws, U, 'Carta di lavoro · Prodotti a lento rigiro (slow moving)',
            'Verifica di magazzino · Allegato 6 · Analisi della rotazione e del fondo obsolescenza' + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
        ('Preparato da', 'M. Rossi, 20/01/2027' if es else None, None, 1, 2, 3, 4),
        ('Rivisto da', 'L. Bianchi, 02/02/2027' if es else None, None, 1, 2, 3, 4),
    ], [
        ('Soglia di lento rigiro (giorni di giacenza)', 200 if es else 180, NUM0, 5, 7, 8, 8),
        ('Giorni dell\'esercizio', 365, NUM0, 5, 7, 8, 8),
        ('Fondo obsolescenza in bilancio', 120000 if es else None, EURO, 10, 12, 13, 14, 5),
        ('Errore trascurabile (dalla pianificazione)', 15000 if es else None, EURO, 10, 12, 13, 14, 6),
    ], U)
    r0, n = 16, SM_RIGHE
    rf = r0 + n - 1
    rt = rf + 1
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    lenti = 'SUMIF({m},"slow moving",{x})+SUMIF({m},"no moving",{x})'
    kpi(ws, 10, [
        (1, 3, 'Valore delle giacenze analizzate', '=$I$%d' % rt, EURO),
        (4, 5, 'Articoli oltre la soglia (slow e no moving)',
         '=COUNTIF(%s,"slow moving")+COUNTIF(%s,"no moving")' % (rng('M'), rng('M')), NUM0),
        (6, 7, 'Valore degli articoli oltre la soglia', '=' + lenti.format(m=rng('M'), x=rng('I')), EURO),
        (8, 9, 'Incidenza sul valore analizzato', '=IF($I$%d=0,"",F11/$I$%d)' % (rt, rt), PERC),
        (10, 11, 'Svalutazione stimata dal revisore', '=$N$%d' % rt, EURO),
        (12, 13, 'Fondo meno svalutazione stimata', '=IF($M$5="","",$M$5-$N$%d)' % rt, EURO),
        (14, 15, 'Congruità del fondo',
         '=IF(COUNTA(%s)=0,"in attesa dei dati",IF($M$5="","manca il fondo in bilancio",IF(L11>=0,"ok: fondo capiente",'
         'IF($M$6="","manca l\'errore trascurabile",IF(-L11<=$M$6,"ok: insufficienza entro l\'errore trascurabile",'
         '"da segnalare: fondo insufficiente")))))' % rng('B'), None),
    ])
    ws['N11'].alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws['N11'].font = font(9, True, NAVY)
    esiti(ws, 'N11', ok=('ok',), ko=('da segnalare',), warn=('in attesa', 'manca'))
    legenda(ws, 13, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice', k='cod'),
        dict(t='Descrizione', k='des'),
        dict(t='Categoria', k='cat', al='center'),
        dict(t='Quantità iniziale', k='qi', fmt=NUM),
        dict(t='Quantità finale', k='qf', fmt=NUM),
        dict(t='Scarichi dell\'esercizio (quantità)', k='sc', fmt=NUM),
        dict(t='Costo unitario', k='p', fmt=UNIT),
        dict(t='Valore della giacenza finale', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(F{0}="",H{0}=""),"",F{0}*H{0})'.format(r)),
        dict(t='Giacenza media (iniziale + finale) / 2', tipo='calc', fmt=NUM,
             f=lambda r: '=IF(OR(E{0}="",F{0}=""),"",(E{0}+F{0})/2)'.format(r)),
        dict(t='Indice di rotazione (scarichi / giacenza media)', tipo='calc', fmt=NUM,
             f=lambda r: '=IF(OR(J{0}="",G{0}=""),"",IF(J{0}=0,"",G{0}/J{0}))'.format(r)),
        dict(t='Giorni di giacenza (DOI)', tipo='calc', fmt=NUM0,
             f=lambda r: '=IF(OR(J{0}="",G{0}=""),"",IF(G{0}=0,"",J{0}/G{0}*$H$6))'.format(r)),
        dict(t='Esito', tipo='calc', al='center',
             f=lambda r: ('=IF(B{0}="","",IF(OR(E{0}="",F{0}="",G{0}=""),"dati mancanti",IF(F{0}=0,"senza giacenza",'
                          'IF(G{0}=0,"no moving",IF(L{0}>$H$5,"slow moving","ok")))))').format(r)),
        dict(t='Svalutazione stimata dal revisore (euro)', k='sv', fmt=EURO),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=54)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, ['MP', 'SL', 'PF', 'MC'], 'D%d:D%d' % (r0, rf), 'Categoria')
    esiti(ws, 'M%d:M%d' % (r0, rf), ok=('ok', 'senza giacenza'), ko=('slow moving', 'no moving'), warn=('dati mancanti',))
    unisci(ws, rt, 1, 8)
    stile_area(ws, rt, 1, U, bg=F_TOT)
    cella(ws, rt, 1, 'TOTALE', font(10, True, NAVY), bg=F_TOT, al=Alignment(horizontal='right', vertical='center'))
    for c, col in ((9, 'I'), (14, 'N')):
        cella(ws, rt, c, '=SUM(%s%d:%s%d)' % (col, r0, col, rf), font(10, True, NAVY), fmt=EURO, bg=F_TOT,
              al=Alignment(horizontal='right', vertical='center'), bordo=True)
    ws.row_dimensions[rt].height = 20
    r = rt + 2
    sezione(ws, r, 1, U, 'Obiettivo')
    paragrafo(ws, r + 1, 1, U, SM_OBIETTIVO)
    sezione(ws, r + 3, 1, U, 'Lavoro svolto')
    paragrafo(ws, r + 4, 1, U, SM_LAVORO, color=C_INPUT, bg=F_INPUT, bordo=True)
    sezione(ws, r + 6, 1, U, 'Conclusioni')
    auto = ('=IF(COUNTA(%s)=0,"Il riepilogo automatico compare quando si inseriscono gli articoli.",'
            '"Articoli analizzati: "&COUNTA(%s)&"; oltre la soglia di "&$H$5&" giorni: "&$D$11&" per un valore di "'
            '&FIXED($F$11,2)&" euro. Svalutazione stimata dal revisore: "&FIXED($N$%d,2)&" euro"&IF($M$5="",".",'
            '"; fondo obsolescenza in bilancio: "&FIXED($M$5,2)&" euro."))' % (rng('B'), rng('B'), rt))
    paragrafo(ws, r + 7, 1, U, auto, bg=F_CALC, bordo=True, minimo=30)
    ws.cell(row=r + 7, column=1).font = font(10, True, NAVY)
    paragrafo(ws, r + 8, 1, U, SM_CONCL if es else 'Indicare le conclusioni: articoli da svalutare, adeguatezza del fondo, '
              'eventuali richieste alla società.', color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:O%d' % (r + 8), piede='Allegato 6 · Slow moving')
    if es:
        for rr in range(r0 + len(es), rf + 1):
            ws.row_dimensions[rr].hidden = True
    return ws


def slow_moving(file):
    wb = nuovo()
    proprieta(wb, 'Carta di lavoro · Slow moving', 'Verifica di magazzino · Allegato 6')
    sm_foglio(wb, 'Carta di lavoro', None)
    sm_foglio(wb, 'Esempio', SM_ES)
    istruzioni(wb, 'Istruzioni · Prodotti a lento rigiro', 'Verifica di magazzino · Allegato 6 · carta di lavoro del revisore', [
        ('h', 'A che cosa serve'),
        ('p', SM_OBIETTIVO + ' Per ogni articolo la carta calcola la giacenza media, l\'indice di rotazione e i giorni di '
              'giacenza (DOI), li confronta con la soglia di lento rigiro e mette a confronto la svalutazione stimata dal '
              'revisore con il fondo obsolescenza in bilancio.'),
        ('p', 'Si usa nella scheda «Inventario di magazzino» di Strumenti di revisione, al passaggio 19.'),
        ('h', 'Come si compila'),
        ('l', ['Nell\'intestazione indicare società, data di chiusura, soglia di lento rigiro in giorni (quella della policy '
               'della società o, in mancanza, quella stimata dal revisore), giorni dell\'esercizio (365, o la durata '
               'effettiva se diversa), fondo obsolescenza in bilancio ed errore trascurabile.',
               'Riportare per ogni articolo, dal tabulato della società (allegato 4), quantità iniziale, quantità finale, '
               'scarichi dell\'esercizio e costo unitario.',
               'Leggere l\'esito: «slow moving» se i giorni di giacenza superano la soglia, «no moving» se nell\'esercizio '
               'non ci sono scarichi, «ok» negli altri casi.',
               'Per gli articoli oltre la soglia discutere con la società le possibilità di utilizzo o di vendita e '
               'indicare la svalutazione stimata, spiegando il criterio nella colonna «Note».',
               'Controllare il riquadro «Congruità del fondo» e completare lavoro svolto e conclusioni; se il fondo è '
               'insufficiente oltre l\'errore trascurabile, segnalarlo alla società (passaggio 26).'], 'num'),
        ('h', 'Le formule'),
        ('tab', ['Indicatore', 'Calcolo', 'Compilazione'], [
            ['Giacenza media', '(quantità iniziale + quantità finale) / 2', 'Automatica'],
            ['Indice di rotazione', 'scarichi dell\'esercizio / giacenza media: quante volte la giacenza si rinnova '
             'nell\'anno.', 'Automatica'],
            ['Giorni di giacenza (DOI)', 'giacenza media / scarichi × giorni dell\'esercizio: per quanti giorni la '
             'giacenza copre gli scarichi.', 'Automatica'],
            ['Valore della giacenza', 'quantità finale × costo unitario.', 'Automatica'],
            ['Esito', 'slow moving, no moving, senza giacenza, dati mancanti oppure ok.', 'Automatica'],
            ['Svalutazione stimata', 'Importo che il revisore ritiene necessario per l\'articolo.', 'Da compilare'],
        ], [1, 2, 1]),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra l\'analisi di otto prodotti finiti con soglia di 200 giorni: due articoli risultano '
              'oltre la soglia e la svalutazione stimata supera il fondo in bilancio. È solo un riferimento: si lavora sul '
              'foglio «Carta di lavoro».'),
        ('spazio',),
        ('nota', 'Le quantità devono essere espresse nella stessa unità di misura per giacenze e scarichi. Se servono più '
                 'righe, inserirle all\'interno della tabella e copiarvi le formule delle colonne grigie dalla riga sopra.'),
    ], 'Allegato 6 · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 4. Price test (allegato 4 del revisore)
# =====================================================================

PT_RIGHE = 20
_carichi = [((1, 1), (1, 1), 138, 22000, 37920), ((1, 13), (1, 15), 222, 43500, 41125), ((1, 28), (1, 31), 365, 37200, 47600),
            ((1, 30), (1, 31), 428, 29300, 51861), ((2, 2), (2, 4), 598, 25200, 47376), ((2, 1), (2, 3), 632, 26500, 46640),
            ((2, 26), (2, 28), 742, 27700, 49029), ((3, 3), (3, 5), 840, 29900, 49634), ((3, 10), (3, 12), 913, 20000, 46705),
            ((4, 15), (4, 17), 1269, 27700, 52076), ((12, 12), (12, 15), 2784, 37700, 52353), ((12, 19), (12, 22), 2866, 23000, 43470)]
PT_ES = []
for i, (dd, dr, nd, q, imp) in enumerate(_carichi):
    PT_ES.append(dict(dd=D(2026, *dd), dr=D(2026, *dr), nd=str(nd), ca='Carico da fornitore', q=q, cf='F0417',
                      fo='Fornitore Polimeri S.r.l.', imp=imp,
                      ri='Fattura e DDT verificati' if i in (0, 3, 8) else 'Non verificato',
                      note='al netto della nota di credito di 9.995 euro' if i == 8 else None))
RISCONTRI = ['Fattura e DDT verificati', 'Solo fattura verificata', 'Non verificato']
PT_LAVORO = ('Abbiamo ottenuto il tabulato delle movimentazioni della materia prima selezionata. Abbiamo confrontato la '
             'giacenza iniziale, in quantità e in valore, con il tabulato di magazzino dell\'esercizio precedente, verificato a '
             'campione le fatture di acquisto e i documenti di carico dell\'esercizio e ricalcolato il costo medio ponderato '
             'alla data di chiusura.')
PT_CONCL = ('La differenza tra il costo medio ponderato della società e quello ricalcolato è inferiore all\'errore '
            'trascurabile: il costo medio ponderato risulta correttamente determinato.')


def pt_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 12, 12, 12, 20, 14, 11, 24, 15, 13, 22, 30])
    U = 12
    testata(ws, U, 'Carta di lavoro · Price test',
            'Verifica di magazzino · Allegato 4 del revisore · Controllo della valorizzazione al costo medio ponderato'
            + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 5),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 5),
        ('Preparato da', 'M. Rossi, 22/01/2027' if es else None, None, 1, 2, 3, 5),
        ('Rivisto da', 'L. Bianchi, 02/02/2027' if es else None, None, 1, 2, 3, 5),
    ], [
        ('Codice articolo selezionato', '41716' if es else None, None, 7, 8, 9, 10),
        ('Descrizione', 'Granulo di polietilene' if es else None, None, 7, 8, 9, 10),
        ('Unità di misura', 'kg' if es else None, None, 7, 8, 9, 10),
        ('Metodo di valorizzazione', METODI[0] if es else None, None, 7, 8, 9, 10),
    ], U)
    lista(ws, METODI, 'I8:J8')
    r = 10
    sezione(ws, r, 1, U, 'A. Carichi dell\'esercizio (acquisti)')
    legenda(ws, r + 1, 1, U)
    r0, n = r + 3, PT_RIGHE
    rf = r0 + n - 1
    rt = rf + 1
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Data documento', k='dd', fmt=DATA, al='center'),
        dict(t='Data registrazione', k='dr', fmt=DATA, al='center'),
        dict(t='Numero documento', k='nd', al='center'),
        dict(t='Causale', k='ca'),
        dict(t='Quantità caricata', k='q', fmt=NUM),
        dict(t='Codice fornitore', k='cf', al='center'),
        dict(t='Fornitore', k='fo'),
        dict(t='Importo del carico (euro)', k='imp', fmt=EURO),
        dict(t='Prezzo unitario', tipo='calc', fmt=UNIT,
             f=lambda r: '=IF(OR(F{0}="",I{0}=""),"",IF(F{0}=0,"",I{0}/F{0}))'.format(r)),
        dict(t='Riscontro documentale', k='ri'),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, RISCONTRI, 'K%d:K%d' % (r0, rf), 'Riscontro')
    esiti(ws, 'K%d:K%d' % (r0, rf), ok=('Fattura e DDT', 'Solo fattura'))
    unisci(ws, rt, 1, 5)
    stile_area(ws, rt, 1, U, bg=F_TOT)
    cella(ws, rt, 1, 'TOTALE ACQUISTI E PREZZO MEDIO', font(10, True, NAVY), bg=F_TOT, al=Alignment(horizontal='right', vertical='center'))
    cella(ws, rt, 6, '=SUM(F%d:F%d)' % (r0, rf), font(10, True, NAVY), fmt=NUM, bg=F_TOT, al=Alignment(horizontal='right'), bordo=True)
    cella(ws, rt, 9, '=SUM(I%d:I%d)' % (r0, rf), font(10, True, NAVY), fmt=EURO, bg=F_TOT, al=Alignment(horizontal='right'), bordo=True)
    cella(ws, rt, 10, '=IF(F{0}=0,"",I{0}/F{0})'.format(rt), font(10, True, NAVY), fmt=UNIT, bg=F_TOT, al=Alignment(horizontal='right'), bordo=True)
    cella(ws, rt, 11, '=COUNTIF(K%d:K%d,"Fattura*")&" carichi verificati su "&COUNT(F%d:F%d)' % (r0, rf, r0, rf),
          font(9, True, NAVY), bg=F_TOT, al=Alignment(horizontal='left', vertical='center'), bordo=True)
    ws.row_dimensions[rt].height = 20
    r = rt + 2
    sezione(ws, r, 1, U, 'B. Ricalcolo del costo medio ponderato')
    r += 1
    # righe del ricalcolo: (etichetta, tipo, valore o formula, formato, nota)
    R = {}
    righe = [
        ('qi', 'Giacenza iniziale: quantità (rimanenze finali dell\'esercizio precedente)', 'in', 662000 if es else None, NUM),
        ('vi', 'Giacenza iniziale: valore', 'in', 1055620 if es else None, EURO),
        ('ri', 'Riscontro della giacenza iniziale con il tabulato dell\'esercizio precedente', 'in', 'Verificato' if es else None, None),
        ('qa', 'Quantità acquistate nell\'esercizio (totale della tabella A)', 'calc', '=F%d' % rt, NUM),
        ('va', 'Valore degli acquisti dell\'esercizio (totale della tabella A)', 'calc', '=I%d' % rt, EURO),
        ('cr', 'Costo medio ponderato ricalcolato dal revisore: (valore iniziale + acquisti) / (quantità iniziale + acquistate)', 'calc', None, UNIT),
        ('cs', 'Costo medio ponderato dal tabulato di magazzino della società', 'in', 1.60333 if es else None, UNIT),
        ('du', 'Differenza sul costo unitario (società meno revisore)', 'calc', None, UNIT),
        ('qf', 'Giacenza finale: quantità', 'in', 352000 if es else None, NUM),
        ('vr', 'Valore della giacenza finale secondo il revisore (quantità × costo ricalcolato)', 'calc', None, EURO),
        ('vs', 'Valore della giacenza finale secondo la società (quantità × costo da tabulato)', 'calc', None, EURO),
        ('dv', 'Differenza di valore (società meno revisore): positiva se le rimanenze sono sopravvalutate', 'calc', None, EURO),
        ('et', 'Errore trascurabile (dalla pianificazione)', 'in', 5000 if es else None, EURO),
        ('es', 'Esito', 'calc', None, None),
    ]
    for i, (k, *_x) in enumerate(righe):
        R[k] = 'F%d' % (r + i)
    formule = {
        'cr': '=IF(OR({qi}="",{vi}=""),"",IF({qi}+{qa}=0,"",({vi}+{va})/({qi}+{qa})))',
        'du': '=IF(OR({cs}="",{cr}=""),"",{cs}-{cr})',
        'vr': '=IF(OR({qf}="",{cr}=""),"",{qf}*{cr})',
        'vs': '=IF(OR({qf}="",{cs}=""),"",{qf}*{cs})',
        'dv': '=IF(OR({vs}="",{vr}=""),"",{vs}-{vr})',
        'es': '=IF({dv}="","in attesa dei dati",IF({et}="","manca l\'errore trascurabile",IF(ABS({dv})<={et},'
              '"ok: differenza entro l\'errore trascurabile","da segnalare: differenza oltre l\'errore trascurabile")))',
    }
    for i, (k, et, tipo, val, fmt) in enumerate(righe):
        rr = r + i
        if k in formule:
            val = formule[k].format(**R)
        etichetta_valore(ws, rr, 1, 5, et, 6, 7 if k != 'es' else 9, val, tipo=tipo, fmt=fmt, al_val='right' if k != 'es' else 'center')
        if tipo == 'calc':
            ws.cell(row=rr, column=6).font = font(10, True, NAVY)
        if k in ('cr', 'dv', 'es'):
            ws.cell(row=rr, column=1).font = font(9, True, NAVY)
        ws.row_dimensions[rr].height = max(18, altezza_testo(et, larghezza_tot(ws, 1, 5), 9))
    lista(ws, ['Verificato', 'Non verificato'], R['ri'], 'Riscontro')
    esiti(ws, R['es'], ok=('ok',), ko=('da segnalare',), warn=('in attesa', 'manca'))
    r += len(righe) + 1
    sezione(ws, r, 1, U, 'Lavoro svolto')
    paragrafo(ws, r + 1, 1, U, PT_LAVORO, color=C_INPUT, bg=F_INPUT, bordo=True)
    sezione(ws, r + 3, 1, U, 'Conclusioni')
    paragrafo(ws, r + 4, 1, U, PT_CONCL if es else 'Indicare le conclusioni del test.', color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:L%d' % (r + 4), piede='Price test')
    if es:
        for rr in range(r0 + len(es), rf + 1):
            ws.row_dimensions[rr].hidden = True
    return ws, R


def price_test(file):
    wb = nuovo()
    proprieta(wb, 'Carta di lavoro · Price test', 'Verifica di magazzino · Allegato 4 del revisore')
    pt_foglio(wb, 'Carta di lavoro', None)
    pt_foglio(wb, 'Esempio', PT_ES)
    db_foglio(wb, 'Distinta base', None)
    db_foglio(wb, 'Esempio distinta base', DB_ES)
    istruzioni(wb, 'Istruzioni · Price test', 'Verifica di magazzino · Allegato 4 del revisore · carta di lavoro', [
        ('h', 'A che cosa serve'),
        ('p', 'Il price test verifica che il costo unitario con cui la società valorizza un articolo di magazzino sia '
              'corretto. Per l\'articolo selezionato la carta raccoglie i carichi dell\'esercizio, ricalcola il costo medio '
              'ponderato a partire dalla giacenza iniziale e dagli acquisti, lo confronta con quello del tabulato della '
              'società e misura la differenza sul valore della giacenza finale.'),
        ('p', 'Si usa nella scheda «Inventario di magazzino» di Strumenti di revisione, al passaggio 20. La carta va '
              'compilata per ciascun articolo selezionato: per più articoli si duplica il foglio «Carta di lavoro».'),
        ('h', 'Come si compila'),
        ('l', ['Nell\'intestazione indicare società, data di chiusura, articolo selezionato, unità di misura e metodo di '
               'valorizzazione.',
               'Nella tabella A riportare dal tabulato delle movimentazioni tutti i carichi da acquisto dell\'esercizio: '
               'date, numero del documento, quantità, fornitore e importo (al netto di eventuali note di credito, da '
               'indicare nelle note).',
               'Per i carichi verificati sui documenti scegliere il riscontro nella colonna «Riscontro documentale».',
               'Nella parte B inserire giacenza iniziale in quantità e valore (da confrontare con il tabulato '
               'dell\'esercizio precedente), costo medio ponderato del tabulato, giacenza finale ed errore trascurabile.',
               'Il costo ricalcolato, le differenze e l\'esito si calcolano da soli: se la differenza supera l\'errore '
               'trascurabile va segnalata alla società (passaggio 26).'], 'num'),
        ('h', 'Il calcolo'),
        ('tab', ['Voce', 'Calcolo', 'Compilazione'], [
            ['Prezzo unitario del carico', 'importo del carico / quantità caricata.', 'Automatica'],
            ['Costo medio ponderato ricalcolato', '(valore giacenza iniziale + valore acquisti) / (quantità iniziale + '
             'quantità acquistate).', 'Automatica'],
            ['Differenza sul costo unitario', 'costo da tabulato meno costo ricalcolato.', 'Automatica'],
            ['Differenza di valore', 'giacenza finale × (costo da tabulato - costo ricalcolato): se positiva le rimanenze '
             'sono sopravvalutate.', 'Automatica'],
            ['Esito', 'confronto della differenza di valore con l\'errore trascurabile.', 'Automatica'],
        ], [1, 2, 1]),
        ('h', 'Il foglio «Distinta base»'),
        ('p', 'Per i prodotti finiti e i semilavorati il costo è un costo di produzione: il foglio «Distinta base» lo ricalcola '
              'componente per componente (materie prime, imballi, manodopera diretta, lavorazioni esterne e costi indiretti di '
              'produzione), con il documento di riscontro di ciascun costo, e confronta il costo industriale ricalcolato con '
              'quello del tabulato. I costi indiretti comprendono solo costi di produzione, ripartiti sulla capacità produttiva '
              'normale; i costi di distribuzione e le spese generali amministrative non si includono (OIC 13). Si compila un '
              'foglio per ogni prodotto selezionato.'),
        ('nota', 'Il ricalcolo vale per il costo medio ponderato annuale. Se la società usa il costo medio per periodo, '
                 'il FIFO o un altro metodo, la tabella A resta valida ma il ricalcolo va adattato al metodo e spiegato nel '
                 'lavoro svolto.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» riporta il test su una materia prima con dodici carichi nell\'esercizio: il costo '
              'ricalcolato differisce di pochi decimali da quello della società e la differenza sul valore finale è entro '
              'l\'errore trascurabile. Il foglio «Esempio distinta base» ricalcola il costo di un prodotto finito.'),
    ], 'Price test · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 5. Cut-off (allegato 3)
# =====================================================================

CO_RIGHE = 8
INCOTERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP',
             'Franco partenza', 'Franco destino', 'Porto franco', 'Porto assegnato']


def _m(ddt, dd, sp, inc, mag, fn, fd, imp, sog, reg, pp, note=None):
    return dict(ddt=ddt, dd=dd, sp=sp, inc=inc, mag=mag, fn=fn, fd=fd, imp=imp, sog=sog, reg=reg, pp=pp, note=note)


CO_ES = {
    'ep': [
        _m('982', D(2026, 12, 22), D(2026, 12, 22), 'FCA', D(2026, 12, 23), '6608/01', D(2026, 12, 31), 10546, 'Fornitore Alfa S.r.l.', D(2026, 12, 31), D(2026, 12, 22)),
        _m('689', D(2026, 12, 23), D(2026, 12, 23), 'EXW', D(2026, 12, 27), '725/02', D(2026, 12, 29), 50687, 'Fornitore Beta S.p.A.', D(2026, 12, 30), D(2026, 12, 23)),
        _m('542', D(2026, 12, 18), D(2026, 12, 18), 'CIF', D(2026, 12, 22), '102/EC', D(2026, 12, 16), 70564, 'Gamma GmbH', D(2026, 12, 19), D(2026, 12, 18)),
        _m('909', D(2026, 12, 20), D(2026, 12, 20), 'DAP', D(2026, 12, 23), '6604/01', D(2026, 12, 23), 9854, 'Fornitore Delta S.r.l.', D(2026, 12, 23), D(2026, 12, 23)),
        _m('765', D(2026, 12, 15), D(2026, 12, 15), 'Franco destino', D(2026, 12, 17), '6615/01', D(2026, 12, 17), 11345, 'Fornitore Alfa S.r.l.', D(2026, 12, 18), D(2026, 12, 17)),
    ],
    'ed': [
        _m('3', D(2027, 1, 2), D(2027, 1, 2), 'Porto assegnato', D(2027, 1, 5), '759/01', D(2027, 1, 5), 16547, 'Fornitore Beta S.p.A.', D(2027, 1, 12), D(2027, 1, 2)),
        _m('2245', D(2026, 12, 30), D(2026, 12, 30), 'EXW', D(2027, 1, 7), '757/01', D(2026, 12, 30), 24896, 'Gamma GmbH', D(2027, 1, 8), D(2026, 12, 30),
           'merce in viaggio al 31/12, già di proprietà: da includere nelle rimanenze e nei debiti'),
        _m('11', D(2027, 1, 7), D(2027, 1, 7), 'DAP', D(2027, 1, 9), '956/01', D(2027, 1, 31), 85732, 'Fornitore Delta S.r.l.', D(2027, 2, 4), D(2027, 1, 9)),
        _m('6', D(2027, 1, 8), D(2027, 1, 8), 'FCA', D(2027, 1, 9), '748', D(2027, 1, 31), 42896, 'Fornitore Alfa S.r.l.', D(2027, 2, 4), D(2027, 1, 8)),
        _m('9', D(2027, 1, 9), D(2027, 1, 9), 'CIF', D(2027, 1, 14), '2/02', D(2027, 1, 9), 63289, 'Fornitore Beta S.p.A.', D(2027, 1, 14), D(2027, 1, 9)),
    ],
    'up': [
        _m('697', D(2026, 12, 24), D(2026, 12, 24), 'Franco partenza', D(2026, 12, 24), '4656', D(2026, 12, 24), 12435.87, 'Cliente Uno S.p.A.', D(2026, 12, 24), D(2026, 12, 24)),
        _m('654', D(2026, 12, 5), D(2026, 12, 5), 'Franco partenza', D(2026, 12, 5), '4684', D(2026, 12, 24), 133180, 'Cliente Due S.r.l.', D(2026, 12, 24), D(2026, 12, 5)),
        _m('1166', D(2026, 12, 5), D(2026, 12, 5), 'EXW', D(2026, 12, 5), '4685', D(2026, 12, 24), 8068, 'Cliente Tre S.r.l.', D(2026, 12, 24), D(2026, 12, 5)),
        _m('1418', D(2026, 12, 19), D(2026, 12, 19), 'FCA', D(2026, 12, 19), '4699', D(2026, 12, 30), 45431.95, 'Cliente Uno S.p.A.', D(2026, 12, 30), D(2026, 12, 19)),
        _m('700', D(2026, 12, 30), D(2026, 12, 30), 'Franco partenza', D(2026, 12, 30), '4700', D(2026, 12, 30), 9098.94, 'Cliente Quattro S.p.A.', D(2026, 12, 30), D(2026, 12, 30)),
    ],
    'ud': [
        _m('16', D(2027, 1, 12), D(2027, 1, 12), 'Franco partenza', D(2027, 1, 12), '79', D(2027, 1, 12), 75129, 'Cliente Due S.r.l.', D(2027, 1, 12), D(2027, 1, 12)),
        _m('4', D(2027, 1, 8), D(2027, 1, 8), 'Franco partenza', D(2027, 1, 8), '40', D(2027, 1, 8), 37185, 'Cliente Uno S.p.A.', D(2027, 1, 8), D(2027, 1, 8)),
        _m('12', D(2027, 1, 9), D(2027, 1, 9), 'EXW', D(2027, 1, 9), '63', D(2027, 1, 9), 75129.60, 'Cliente Tre S.r.l.', D(2027, 1, 9), D(2027, 1, 9)),
        _m('5', D(2027, 1, 5), D(2027, 1, 5), 'DAP', D(2027, 1, 5), '16', D(2027, 1, 5), 40464, 'Cliente Quattro S.p.A.', D(2027, 1, 5), D(2027, 1, 7)),
        _m('3', D(2027, 1, 5), D(2027, 1, 5), 'Franco partenza', D(2027, 1, 5), '15', D(2027, 1, 5), 75504, 'Cliente Due S.r.l.', D(2027, 1, 5), D(2027, 1, 5)),
    ],
}
CO_LAVORO = ('A seguito della conta fisica campionaria abbiamo richiesto alla società copia degli ultimi movimenti di '
             'magazzino in entrata e in uscita prima della data di chiusura dell\'esercizio e dei primi movimenti in '
             'entrata e in uscita dopo tale data, per verificare la corretta imputazione delle transazioni di merci e '
             'prodotti finiti in base al principio della competenza. Dai movimenti di magazzino siamo risaliti ai relativi '
             'giustificativi (documento di trasporto e fattura) e alla data di registrazione contabile, e abbiamo '
             'individuato la data del passaggio di proprietà in base alla resa (incoterms) indicata nei documenti.')
CO_CONCL = ('Le verifiche svolte confermano la corretta competenza dei movimenti esaminati, ad eccezione dell\'acquisto '
            'con DDT 2245 (EXW, merce in viaggio al 31/12 già di proprietà della società), caricato e registrato nel nuovo '
            'esercizio. L\'importo è superiore all\'errore trascurabile: abbiamo chiesto alla società di includere la merce '
            'nelle rimanenze e il debito verso il fornitore al 31/12 (passaggio 26).')


def co_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 13, 11, 11, 15, 11, 10, 11, 13, 21, 13, 13, 12, 12, 12, 20, 30])
    U = 17
    testata(ws, U, 'Carta di lavoro · Cut-off dei movimenti di magazzino',
            'Verifica di magazzino · Allegato 3 · Competenza delle entrate e delle uscite' + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 5),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 5),
        ('Data della conta', D(2026, 12, 30) if es else None, DATA, 1, 2, 3, 5),
    ], [
        ('Errore trascurabile (dalla pianificazione)', 2500 if es else None, EURO, 7, 9, 10, 10),
        ('Preparato da', 'M. Rossi, 26/01/2027' if es else None, None, 7, 9, 10, 11),
        ('Rivisto da', 'L. Bianchi, 04/02/2027' if es else None, None, 7, 9, 10, 11),
    ], U)
    chiusura = '$C$6'
    dtx = data_testo(chiusura)
    tabelle = [
        ('ep', 'ENTRATE', 'Entrate: ultimi movimenti prima della chiusura', 'Fornitore', 'Data spedizione', 'Data carico magazzino'),
        ('ed', 'ENTRATE', 'Entrate: primi movimenti dopo la chiusura', 'Fornitore', 'Data spedizione', 'Data carico magazzino'),
        ('up', 'USCITE', 'Uscite: ultimi movimenti prima della chiusura', 'Cliente', 'Data uscita merce', 'Data scarico magazzino'),
        ('ud', 'USCITE', 'Uscite: primi movimenti dopo la chiusura', 'Cliente', 'Data uscita merce', 'Data scarico magazzino'),
    ]
    rk = 10
    r = rk + 3
    legenda(ws, r, 1, U)
    r += 2
    prima_es = None
    ultima_es = None
    for chiave, gruppo, titolo, soggetto, dsp, dmag in tabelle:
        if chiave == 'up':
            ws.row_breaks.append(Break(id=r - 1))
        f_tit = '="%s del "&IF(%s="","…",%s)' % (titolo, chiusura, dtx)
        sezione(ws, r, 1, U, f_tit)
        r += 1
        cols = [
            dict(t='N.', tipo='n'),
            dict(t='DDT numero', k='ddt', al='center'),
            dict(t='DDT data', k='dd', fmt=DATA, al='center'),
            dict(t=dsp, k='sp', fmt=DATA, al='center'),
            dict(t='Resa (incoterms)', k='inc', al='center'),
            dict(t=dmag, k='mag', fmt=DATA, al='center'),
            dict(t='Fattura numero', k='fn', al='center'),
            dict(t='Fattura data', k='fd', fmt=DATA, al='center'),
            dict(t='Importo (euro)', k='imp', fmt=EURO),
            dict(t=soggetto, k='sog'),
            dict(t='Data registrazione contabile', k='reg', fmt=DATA, al='center'),
            dict(t='Data passaggio di proprietà (revisore)', k='pp', fmt=DATA, al='center'),
            dict(t='Esercizio del movimento di magazzino', tipo='calc', fmt=INT, al='center',
                 f=lambda x: '=IF(F{0}="","",YEAR(F{0}))'.format(x)),
            dict(t='Esercizio della registrazione contabile', tipo='calc', fmt=INT, al='center',
                 f=lambda x: '=IF(K{0}="","",YEAR(K{0}))'.format(x)),
            dict(t='Esercizio di competenza (revisore)', tipo='calc', fmt=INT, al='center',
                 f=lambda x: '=IF(L{0}="","",YEAR(L{0}))'.format(x)),
            dict(t='Esito', tipo='calc', al='center',
                 f=lambda x: ('=IF(AND(B{0}="",G{0}=""),"",IF(OR(F{0}="",K{0}="",L{0}=""),"dati mancanti",'
                              'IF(AND(M{0}=O{0},N{0}=O{0}),"ok","verificare competenza")))').format(x)),
            dict(t='Note', k='note', wrap=True),
        ]
        intestazione_tabella(ws, r, cols, altezza=60)
        r += 1
        dati = (es or {}).get(chiave)
        righe_tabella(ws, r, CO_RIGHE, cols, dati)
        lista(ws, INCOTERMS, 'E%d:E%d' % (r, r + CO_RIGHE - 1), 'Resa')
        esiti(ws, 'P%d:P%d' % (r, r + CO_RIGHE - 1), ok=('ok',), ko=('verificare',), warn=('dati mancanti',))
        if prima_es is None:
            prima_es = r
        ultima_es = r + CO_RIGHE - 1
        if es:
            for rr in range(r + len(dati), r + CO_RIGHE):
                ws.row_dimensions[rr].hidden = True
        r += CO_RIGHE + 1
    P = '$P$%d:$P$%d' % (prima_es, ultima_es)
    I = '$I$%d:$I$%d' % (prima_es, ultima_es)
    kpi(ws, rk, [
        (1, 3, 'Movimenti esaminati', '=COUNTIF(%s,"ok")+COUNTIF(%s,"verificare*")+COUNTIF(%s,"dati*")' % (P, P, P), NUM0),
        (4, 5, 'Esito ok', '=COUNTIF(%s,"ok")' % P, NUM0),
        (6, 7, 'Da verificare (competenza)', '=COUNTIF(%s,"verificare*")' % P, NUM0),
        (8, 9, 'Con dati mancanti', '=COUNTIF(%s,"dati*")' % P, NUM0),
        (10, 11, 'Importo dei movimenti da verificare', '=SUMIF(%s,"verificare*",%s)' % (P, I), EURO),
        (12, 17, 'Confronto con l\'errore trascurabile',
         '=IF(A11=0,"in attesa dei dati",IF(F11=0,IF(H11=0,"ok: nessun errore di competenza","completare i dati mancanti"),'
         'IF($J$5="","manca l\'errore trascurabile",IF(J11<=$J$5,"ok: importo entro l\'errore trascurabile",'
         '"da segnalare: importo oltre l\'errore trascurabile"))))', None),
    ])
    ws['L11'].font = font(10, True, NAVY)
    esiti(ws, 'L11', ok=('ok',), ko=('da segnalare',), warn=('in attesa', 'manca', 'completare'))
    sezione(ws, r, 1, U, 'Lavoro svolto')
    paragrafo(ws, r + 1, 1, U, CO_LAVORO, color=C_INPUT, bg=F_INPUT, bordo=True)
    sezione(ws, r + 3, 1, U, 'Conclusioni')
    paragrafo(ws, r + 4, 1, U, CO_CONCL if es else 'Indicare le conclusioni: movimenti fuori competenza, importi, richieste '
              'alla società.', color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:Q%d' % (r + 4), piede='Allegato 3 · Cut-off')
    return ws


def cut_off(file):
    wb = nuovo()
    proprieta(wb, 'Carta di lavoro · Cut-off', 'Verifica di magazzino · Allegato 3')
    co_foglio(wb, 'Carta di lavoro', None)
    co_foglio(wb, 'Esempio', CO_ES)
    istruzioni(wb, 'Istruzioni · Cut-off', 'Verifica di magazzino · Allegato 3 · carta di lavoro del revisore', [
        ('h', 'A che cosa serve'),
        ('p', 'Il cut-off verifica che i movimenti di magazzino a cavallo della data di chiusura siano imputati '
              'all\'esercizio giusto. Per ciascun movimento la carta confronta tre date: quella del movimento di magazzino, '
              'quella della registrazione contabile della fattura e quella del passaggio di proprietà della merce, che '
              'stabilisce l\'esercizio di competenza.'),
        ('p', 'Si usa nella scheda «Inventario di magazzino» di Strumenti di revisione, al passaggio 22. I primi movimenti da '
              'esaminare partono dagli ultimi DDT annotati durante la conta (passaggio 14).'),
        ('h', 'Come si compila'),
        ('l', ['Nell\'intestazione indicare società, data di chiusura dell\'esercizio (i titoli delle tabelle la riportano '
               'in automatico), data della conta ed errore trascurabile.',
               'Chiedere alla società gli ultimi movimenti in entrata e in uscita prima della chiusura e i primi dopo la '
               'chiusura (di norma cinque per tipo) e riportarli nelle quattro tabelle.',
               'Per ogni movimento risalire al documento di trasporto e alla fattura e indicare date, importo, controparte '
               'e data di registrazione contabile.',
               'Indicare la data del passaggio di proprietà secondo la resa: con resa franco partenza (EXW, FCA, FOB e '
               'simili) è di norma la data di spedizione; con resa franco destino (DAP, DPU, DDP) è la data di consegna.',
               'L\'esito è «ok» quando movimento di magazzino, registrazione contabile e passaggio di proprietà cadono nello '
               'stesso esercizio; altrimenti «verificare competenza». Annotare nelle note la spiegazione e la rettifica '
               'chiesta alla società.'], 'num'),
        ('h', 'Le colonne calcolate'),
        ('tab', ['Colonna', 'Calcolo', 'Compilazione'], [
            ['Esercizio del movimento di magazzino', 'anno della data di carico o di scarico.', 'Automatica'],
            ['Esercizio della registrazione contabile', 'anno della data di registrazione della fattura.', 'Automatica'],
            ['Esercizio di competenza (revisore)', 'anno della data del passaggio di proprietà.', 'Automatica'],
            ['Esito', 'ok, verificare competenza oppure dati mancanti.', 'Automatica'],
        ], [1, 2, 1]),
        ('h', 'Riepilogo'),
        ('p', 'In alto la carta conta i movimenti esaminati, quelli con esito ok, quelli da verificare e quelli con dati '
              'mancanti, somma l\'importo dei movimenti da verificare e lo confronta con l\'errore trascurabile: se lo '
              'supera, la rettifica va chiesta alla società (passaggio 26) e, se non corretta, riportata nella scheda '
              '«Errori rilevati» di Revisoft (passaggio 27).'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» riporta venti movimenti a cavallo del 31/12/2026: uno è un acquisto EXW spedito il 30 '
              'dicembre, quindi già di proprietà della società, ma caricato e registrato a gennaio. La carta lo segnala come '
              '«verificare competenza».'),
    ], 'Allegato 3 · Istruzioni')
    finisci(wb, file)


# =====================================================================
# Fogli aggiunti dopo il confronto con il modello di revisione «Gestione
# incarichi» (cartella D-08 Rimanenze): roll-back della conta, distinta
# base nel price test, memorandum dell'inventario fisico, campionamento
# MUS e market test.
# =====================================================================

def _esito_box(ws, coord, ok=('ok',), ko=('da verificare', 'da segnalare', 'svalutare'), warn=('in attesa', 'manca', 'da completare', 'punto di partenza', 'mancano', 'dati')):
    ws[coord].alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws[coord].font = font(9, True, NAVY)
    esiti(ws, coord, ok=ok, ko=ko, warn=warn)


def _totale(ws, rt, fino, U, somme, etichetta='TOTALE'):
    unisci(ws, rt, 1, fino)
    stile_area(ws, rt, 1, U, bg=F_TOT)
    cella(ws, rt, 1, etichetta, font(10, True, NAVY), bg=F_TOT, al=Alignment(horizontal='right', vertical='center'))
    for c, (f, fmt) in somme.items():
        cella(ws, rt, c, f, font(10, True, NAVY), fmt=fmt, bg=F_TOT, al=Alignment(horizontal='right', vertical='center'), bordo=True)
    ws.row_dimensions[rt].height = 20


# ---------------------------------------------------------------------
# Conta fisica: roll-back alla data di chiusura
# ---------------------------------------------------------------------

RB_RIGHE = 25
RB_ES = [
    dict(cod='MP-0101', des='Granulo di polipropilene', um='kg', a=16200, car=9000, sca=11300, doc='DDT 15 e 22 (carichi); buoni di prelievo 1-18', e=18500, p=1.4235),
    dict(cod='MP-0144', des='Pigmento blu concentrato', um='kg', a=520, car=0, sca=120, doc='buoni di prelievo 4 e 11', e=640, p=6.81),
    dict(cod='SL-2030', des='Corpo contenitore stampato', um='pezzi', a=9800, car=4200, sca=6780, doc='bolle di produzione 1-12', e=12380, p=0.915,
         note='tabulato definitivo già rettificato dei 20 pezzi scartati'),
    dict(cod='PF-1001', des='Contenitore 5 litri', um='pezzi', a=19950, car=8000, sca=10800, doc='bolle di produzione; DDT di vendita 3, 5, 16', e=22750, p=1.96),
    dict(cod='PF-1002', des='Contenitore 10 litri', um='pezzi', a=8950, car=3000, sca=3850, doc='bolle di produzione; DDT di vendita 4 e 12', e=9800, p=2.87),
    dict(cod='PF-1105', des='Coperchio standard', um='pezzi', a=45100, car=12000, sca=14500, doc='bolle di produzione; DDT di vendita 9 e 16', e=48000, p=0.245,
         note='differenza di 400 pezzi già emersa alla conta: la società non ha ancora rettificato'),
]
RB_LAVORO = ('La verifica del campione è stata svolta in una data successiva alla chiusura dell\'esercizio. Per ciascun codice '
             'abbiamo contato la giacenza alla data della verifica, ottenuto dalla società i movimenti di carico e di scarico '
             'intervenuti tra la chiusura e la verifica, riscontrati sui documenti (DDT, bolle di produzione, buoni di '
             'prelievo), e ricostruito la quantità alla data di chiusura. La quantità ricostruita è stata confrontata con il '
             'tabulato definitivo delle giacenze alla chiusura (allegato 4).')
RB_CONCL_ES = ('Le quantità ricostruite alla chiusura coincidono con il tabulato definitivo, salvo il codice PF-1105 (400 '
               'pezzi, 98 euro), già segnalato alla società in sede di conta. La differenza è inferiore all\'errore '
               'trascurabile. In base al lavoro svolto riteniamo di aver ottenuto elementi probativi sufficienti e appropriati '
               'sull\'esistenza delle giacenze alla data di chiusura.')


def rb_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 12, 25, 8, 13, 12, 12, 24, 14, 14, 12, 11, 13, 14, 30])
    U = 15
    testata(ws, U, 'Carta di lavoro · Roll-back della conta alla data di chiusura',
            'Verifica di magazzino · Allegato 1 · Quantità contate riportate alla chiusura dell\'esercizio' + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
        ('Data della verifica del revisore', D(2027, 1, 20) if es else None, DATA, 1, 2, 3, 4),
    ], [
        ('Errore trascurabile (dalla pianificazione)', 2500 if es else None, EURO, 6, 8, 9, 10),
        ('Preparato da', 'M. Rossi, 20/01/2027' if es else None, None, 6, 8, 9, 10),
        ('Rivisto da', 'L. Bianchi, 04/02/2027' if es else None, None, 6, 8, 9, 10),
    ], U)
    CH, VE, ET = '$C$6', '$C$7', '$I$5'
    etichetta_valore(ws, 8, 1, 2, 'Calcolo', 3, 10,
                     '=IF(OR(%s="",%s=""),"indicare le due date",IF(%s>%s,"roll-back: si toglie ciò che è entrato dopo la chiusura e si aggiunge ciò che è uscito",'
                     'IF(%s<%s,"roll-forward: si aggiungono le entrate fino alla chiusura e si tolgono le uscite","stessa data: il roll-back non serve")))'
                     % (CH, VE, VE, CH, VE, CH), tipo='calc')
    ws['C8'].font = font(9, True, NAVY)
    r0, n = 16, RB_RIGHE
    rf = r0 + n - 1
    rt = rf + 1
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 10, [
        (1, 3, 'Codici verificati', '=COUNT(%s)' % rng('I'), NUM0),
        (4, 6, 'Codici con differenze rispetto al tabulato definitivo', '=COUNTIF(%s,"da verificare")' % rng('N'), NUM0),
        (7, 9, 'Differenze in valore (somma)', '=$M$%d' % rt, EURO),
        (10, 15, 'Confronto con l\'errore trascurabile',
         '=IF(A11=0,"in attesa dei dati",IF(COUNTIF(%s,"dati*")>0,"da completare: dati mancanti",IF(%s="","manca l\'errore trascurabile",'
         'IF(ABS($M$%d)<=%s,"ok: entro l\'errore trascurabile","da segnalare: sopra l\'errore trascurabile"))))' % (rng('N'), ET, rt, ET), None),
    ])
    _esito_box(ws, 'J11')
    legenda(ws, 13, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice articolo', k='cod'),
        dict(t='Descrizione', k='des'),
        dict(t='Unità di misura', k='um', al='center'),
        dict(t='Quantità contata alla verifica (A)', k='a', fmt=NUM),
        dict(t='Carichi tra le due date (B)', k='car', fmt=NUM),
        dict(t='Scarichi tra le due date (C)', k='sca', fmt=NUM),
        dict(t='Documenti dei movimenti riscontrati', k='doc', wrap=True),
        dict(t='Quantità ricostruita alla chiusura (D)', tipo='calc', fmt=NUM,
             f=lambda r: '=IF(OR(E{0}="",{ch}="",{ve}=""),"",IF({ve}>={ch},E{0}-N(F{0})+N(G{0}),E{0}+N(F{0})-N(G{0})))'.format(r, ch=CH, ve=VE)),
        dict(t='Quantità del tabulato definitivo alla chiusura (E)', k='e', fmt=NUM),
        dict(t='Differenza (E - D)', tipo='calc', fmt=NUM,
             f=lambda r: '=IF(OR(I{0}="",J{0}=""),"",J{0}-I{0})'.format(r)),
        dict(t='Costo unitario (P)', k='p', fmt=UNIT),
        dict(t='Differenza in valore (E - D) × P', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(K{0}="",L{0}=""),"",K{0}*L{0})'.format(r)),
        dict(t='Esito', tipo='calc', al='center',
             f=lambda r: '=IF(B{0}="","",IF(OR(I{0}="",J{0}=""),"dati mancanti",IF(ROUND(K{0},4)=0,"ok","da verificare")))'.format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=54)
    righe_tabella(ws, r0, n, cols, es)
    esiti(ws, 'N%d:N%d' % (r0, rf), ok=('ok',), ko=('da verificare',), warn=('dati mancanti',))
    diverso_da_zero(ws, 'K%d:K%d' % (r0, rf))
    diverso_da_zero(ws, 'M%d:M%d' % (r0, rf))
    _totale(ws, rt, 12, U, {13: ('=SUM(M%d:M%d)' % (r0, rf), EURO)})
    r = rt + 2
    sezione(ws, r, 1, U, 'Lavoro svolto')
    paragrafo(ws, r + 1, 1, U, RB_LAVORO, color=C_INPUT, bg=F_INPUT, bordo=True)
    sezione(ws, r + 3, 1, U, 'Conclusioni')
    paragrafo(ws, r + 4, 1, U, RB_CONCL_ES if es else 'Indicare le conclusioni: differenze, cause e richieste alla società.',
              color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:O%d' % (r + 4), piede='Allegato 1 · Roll-back della conta')
    if es:
        for rr in range(r0 + len(es), rf + 1):
            ws.row_dimensions[rr].hidden = True
    return ws


# ---------------------------------------------------------------------
# Price test: costo di produzione da distinta base
# ---------------------------------------------------------------------

DB_RIGHE = 20
DB_TIPI = ['Materia prima', 'Semilavorato', 'Materiale di consumo o imballo', 'Manodopera diretta',
           'Lavorazione esterna', 'Costi indiretti di produzione']
DB_RISC = ['Verificato', 'Non verificato']
DB_ES = [
    dict(tipo='Materia prima', cod='MP-0101', des='Granulo di polipropilene', um='kg', q=0.95, c=1.4235,
         doc='costo medio ponderato verificato nel price test della materia prima', ri='Verificato'),
    dict(tipo='Materia prima', cod='MP-0144', des='Pigmento blu concentrato', um='kg', q=0.012, c=6.81,
         doc='fattura 1188 del 12/11/2026', ri='Verificato'),
    dict(tipo='Materiale di consumo o imballo', cod='MC-5001', des='Etichetta adesiva', um='pezzi', q=1, c=0.038,
         doc='fattura 77 del 03/12/2026', ri='Verificato'),
    dict(tipo='Materiale di consumo o imballo', cod='MC-5002', des='Imballo in cartone (quota per pezzo)', um='pezzi', q=0.02, c=0.52,
         doc='fattura 2301 del 28/11/2026', ri='Non verificato'),
    dict(tipo='Manodopera diretta', cod='STAMP', des='Stampaggio (ore macchina e operatore)', um='ore', q=0.004, c=45,
         doc='costo orario da contabilità industriale e cedolini di dicembre', ri='Verificato'),
    dict(tipo='Costi indiretti di produzione', cod='IND', des='Energia, ammortamento stampi e manutenzioni', um='pezzi', q=1, c=0.29,
         doc='prospetto di riparto dei costi indiretti 2026', ri='Verificato',
         note='esclusi costi di distribuzione e spese generali amministrative'),
]
DB_LAVORO = ('Per il prodotto finito selezionato abbiamo ottenuto la distinta base e il prospetto del costo industriale. Per '
             'ciascun componente abbiamo verificato la quantità impiegata per unità e il costo unitario sui documenti (fatture '
             'di acquisto, costo orario della manodopera, prospetto di riparto dei costi indiretti), accertando che i costi '
             'indiretti comprendano solo costi di produzione, ripartiti sulla capacità produttiva normale.')
DB_CONCL_ES = ('Il costo industriale ricalcolato differisce da quello del tabulato di meno di un centesimo per pezzo; sulla '
               'giacenza la differenza è inferiore all\'errore trascurabile. I costi indiretti attribuiti sono costi di '
               'produzione. Il costo di produzione del prodotto finito risulta correttamente determinato.')


def db_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 20, 12, 28, 8, 12, 12, 14, 30, 14, 30])
    U = 11
    testata(ws, U, 'Carta di lavoro · Price test sulla distinta base',
            'Verifica di magazzino · Allegato 4 del revisore · Costo di produzione di prodotti finiti e semilavorati'
            + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
        ('Codice articolo', 'PF-1001' if es else None, None, 1, 2, 3, 4),
        ('Descrizione', 'Contenitore 5 litri' if es else None, None, 1, 2, 3, 4),
    ], [
        ('Quantità in giacenza', 22750 if es else None, NUM, 6, 7, 8, 8),
        ('Costo unitario da tabulato', 1.96 if es else None, UNIT, 6, 7, 8, 8),
        ('Errore trascurabile', 5000 if es else None, EURO, 6, 7, 8, 8),
        ('Unità di misura', 'pezzi' if es else None, None, 6, 7, 8, 8),
        ('Preparato da', 'M. Rossi, 23/01/2027' if es else None, None, 9, 9, 10, 11, 5),
        ('Rivisto da', 'L. Bianchi, 02/02/2027' if es else None, None, 9, 9, 10, 11, 6),
    ], U)
    Q, CT, ET = '$H$5', '$H$6', '$H$7'
    r0, n = 17, DB_RIGHE
    rf = r0 + n - 1
    rt = rf + 1
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 10, [
        (1, 2, 'Costo industriale ricalcolato', '=$H$%d' % rt, UNIT),
        (3, 4, 'di cui costi indiretti di produzione', '=SUMIF(%s,"Costi indiretti*",%s)' % (rng('B'), rng('H')), UNIT),
        (5, 6, 'Differenza unitaria (tabulato - ricalcolato)', '=IF(OR(%s="",COUNT(%s)=0),"",%s-$H$%d)' % (CT, rng('H'), CT, rt), UNIT),
        (7, 8, 'Differenza sulla giacenza', '=IF(OR(E11="",%s=""),"",E11*%s)' % (Q, Q), EURO),
        (9, 9, 'Componenti verificati', '=COUNTIF(%s,"Verificato")&" su "&COUNT(%s)' % (rng('J'), rng('H')), None),
        (10, 11, 'Esito',
         '=IF(COUNT(%s)=0,"in attesa dei dati",IF(OR(%s="",%s=""),"mancano costo da tabulato o giacenza",IF(%s="","manca l\'errore trascurabile",'
         'IF(ABS(G11)<=%s,"ok: differenza entro l\'errore trascurabile","da segnalare: differenza oltre l\'errore trascurabile"))))'
         % (rng('H'), CT, Q, ET, ET), None),
    ])
    _esito_box(ws, 'J11')
    legenda(ws, 13, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Tipo di costo', k='tipo'),
        dict(t='Codice componente', k='cod'),
        dict(t='Descrizione', k='des'),
        dict(t='Unità di misura', k='um', al='center'),
        dict(t='Quantità per unità di prodotto (A)', k='q', fmt=UNIT),
        dict(t='Costo unitario del componente (B)', k='c', fmt=UNIT),
        dict(t='Costo per unità di prodotto (A × B)', tipo='calc', fmt=UNIT,
             f=lambda r: '=IF(OR(F{0}="",G{0}=""),"",F{0}*G{0})'.format(r)),
        dict(t='Documento di riscontro', k='doc', wrap=True),
        dict(t='Riscontro', k='ri', al='center'),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=44)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, DB_TIPI, 'B%d:B%d' % (r0, rf), 'Tipo di costo')
    lista(ws, DB_RISC, 'J%d:J%d' % (r0, rf), 'Riscontro')
    esiti(ws, 'J%d:J%d' % (r0, rf), ok=('Verificato',), warn=('Non verificato',))
    _totale(ws, rt, 7, U, {8: ('=SUM(H%d:H%d)' % (r0, rf), UNIT)}, 'COSTO INDUSTRIALE RICALCOLATO PER UNITÀ')
    r = rt + 2
    sezione(ws, r, 1, U, 'Lavoro svolto')
    paragrafo(ws, r + 1, 1, U, DB_LAVORO, color=C_INPUT, bg=F_INPUT, bordo=True)
    sezione(ws, r + 3, 1, U, 'Conclusioni')
    paragrafo(ws, r + 4, 1, U, DB_CONCL_ES if es else 'Indicare le conclusioni del test.', color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:K%d' % (r + 4), piede='Price test sulla distinta base')
    if es:
        for rr in range(r0 + len(es), rf + 1):
            ws.row_dimensions[rr].hidden = True
    return ws


# ---------------------------------------------------------------------
# Memorandum dell'inventario fisico
# ---------------------------------------------------------------------

MI_DOMANDE = [
    ('B. Prima della conta: istruzioni della società e pianificazione', [
        'Le istruzioni di inventario della società sono scritte, chiare e consegnate per tempo a chi partecipa alla conta.',
        'Le istruzioni assegnano alle squadre di conta aree e scaffali chiaramente identificati.',
        'Le istruzioni indicano unità di misura, descrizioni e condizioni degli articoli da rilevare.',
        'I cartellini o i tabulati ciechi sono prenumerati ed è tenuto l\'elenco delle numerazioni consegnate alle squadre.',
        'È previsto un contrassegno sulle merci contate, per evitare doppie conte od omissioni.',
        'Le merci obsolete, danneggiate o a lento rigiro sono identificabili e vengono rilevate a parte.',
        'Le merci di terzi (conto deposito, conto lavorazione, vendite con consegna differita) sono identificate e tenute separate.',
        'Durante la conta i movimenti di merci sono sospesi o, se inevitabili, documentati.',
        'La conta è svolta da personale diverso da chi custodisce le rimanenze, con una seconda conta o una verifica a campione.',
        'Un responsabile dell\'inventario della società è presente per tutta la durata della conta.',
        'È previsto un giro finale dei magazzini per accertare che tutte le aree siano state contate.',
        'Abbiamo discusso con la direzione le variazioni delle rimanenze nell\'anno, i saldi negativi e gli articoli di valore elevato.',
        'Abbiamo esaminato le carte dell\'inventario dell\'esercizio precedente (o le informazioni del revisore precedente).',
        'Abbiamo individuato le sedi e i depositi da visitare in base al valore delle giacenze e al rischio.',
        'Se la conta non è alla data di chiusura, abbiamo previsto il roll-back o il roll-forward delle quantità.',
        'Per le merci presso terzi abbiamo previsto la conferma del depositario o la partecipazione alla conta.',
        'Abbiamo valutato se servono esperti per merci di difficile identificazione o misurazione (prodotti chimici, cumuli, lavori in corso).',
    ]),
    ('C. Durante la conta', [
        'La conta si svolge secondo le istruzioni ed è organizzata in modo ordinato.',
        'I cartellini o i tabulati ciechi sono compilati in modo completo (codice, descrizione, quantità, unità di misura, firma).',
        'Gli articoli contati sono contrassegnati e non risultano doppie conte od omissioni.',
        'La seconda conta (o la verifica a campione) è fatta da una persona diversa da chi ha fatto la prima.',
        'Non ci sono stati movimenti di merci oppure i movimenti sono stati controllati e documentati (indicare i DDT nelle note).',
        'Le merci obsolete, danneggiate o in eccesso sono identificate e documentate (anche con foto) per la valutazione.',
        'Le merci di terzi sono separate, contate a parte ed escluse dalle rimanenze della società.',
        'Sono state considerate le merci fuori dai magazzini (camion, container, aree esterne) e gli imballaggi che fanno parte delle rimanenze.',
        'I beni iscritti tra le immobilizzazioni sono esclusi dalla conta.',
        'Le rimanenze sono protette da furti, danni ed eventi atmosferici e l\'accesso ai magazzini è controllato.',
        'Abbiamo svolto conte di prova dal tabulato al fisico e dal fisico al tabulato, compreso un articolo scelto sul posto fuori dal campione.',
        'Le differenze emerse nelle conte di prova sono state discusse e risolte con il responsabile dell\'inventario.',
    ]),
    ('D. Prima di lasciare il magazzino', [
        'Abbiamo ottenuto copia dei cartellini o dei tabulati usati (o almeno l\'elenco delle numerazioni).',
        'I cartellini quadrano: consegnati = usati + annullati + restituiti in bianco.',
        'Abbiamo annotato numero e data degli ultimi DDT di entrata e di uscita, per il cut-off (riportarli nelle note).',
        'Il giro finale dei magazzini con il responsabile conferma che tutte le aree sono state contate.',
    ]),
    ('E. Dopo la conta', [
        'Le quantità da noi contate corrispondono a quelle del tabulato valorizzato finale (allegato 4).',
        'Le differenze inventariali sono state registrate in contabilità e ne sono state analizzate le cause.',
        'Se la conta non è alla data di chiusura, i movimenti tra la conta e la chiusura sono riflessi correttamente (roll-back o roll-forward).',
        'Le carenze di controllo rilevate durante la conta sono state documentate e comunicate alla direzione.',
    ]),
]
MI_N = sum(len(d) for _t, d in MI_DOMANDE)
MI_RISPOSTE = ['Sì', 'No', 'N.A.']
MI_METODI = ['Cartellini prenumerati', 'Tabulati ciechi', 'Lettore ottico (barcode)', 'Altro (indicare nelle note)']
# esempio: numero della domanda -> (risposta, carta di lavoro, nota); le altre domande sono «Sì»
MI_ES = {
    9: ('No', '', 'I magazzinieri contano le proprie aree. Abbiamo aumentato le conte di prova (sette codici, compreso uno fuori '
                  'campione) e la seconda conta è stata fatta dall\'ufficio amministrativo.'),
    13: ('Sì', '', 'Carte 2025: nessuna criticità; differenze di conta inferiori all\'errore trascurabile.'),
    15: ('Sì', 'Conta fisica del revisore', 'Conta il 30/12, nessun movimento il 31/12 (stabilimento chiuso); verifica del campione '
                                            'a gennaio con roll-back.'),
    16: ('Sì', 'Circolarizzazioni obbligatorie', 'Circolarizzato il terzista che detiene 2.000 pezzi del codice PF-1001.'),
    17: ('N.A.', '', 'Merci facilmente identificabili e misurabili.'),
    22: ('Sì', '', 'Una sola uscita durante la conta (DDT 700 del 30/12), caricata sul camion prima dell\'inizio ed esclusa dalla conta.'),
    25: ('N.A.', '', 'Nessuna merce fuori dai magazzini.'),
    28: ('Sì', 'Conta fisica del revisore', 'Conte di prova su sette codici; articolo fuori campione: MP-0233.'),
    29: ('Sì', 'Conta fisica del revisore', 'Differenze su SL-2030 (20 pezzi scartati) e PF-1105 (400 pezzi): rettifica chiesta.'),
    32: ('Sì', 'Cut-off', 'Ultimo DDT di entrata n. 982 del 22/12/2026; ultimo DDT di uscita n. 700 del 30/12/2026.'),
    35: ('Sì', 'Roll-back', 'Rettificati i 20 pezzi di SL-2030; per PF-1105 la rettifica è ancora da registrare.'),
    36: ('Sì', 'Roll-back', 'Movimenti dal 31/12 al 20/01 riscontrati sui documenti.'),
}
MI_LOG_ES = [D(2026, 12, 30), 'Stabilimento di Verona: magazzini A e B, reparto stampaggio', 6, 'G. Neri (responsabile logistica)',
             'M. Rossi, G. Verdi', 'Materie prime e prodotti finiti a scaffale; semilavorati in reparto', MI_METODI[1], 251230.80,
             '2.000 pezzi del codice PF-1001 presso il terzista; nessuna merce di terzi in magazzino']
MI_CONCL_ES = ('La conta si è svolta in modo ordinato e secondo le istruzioni della società. L\'unica carenza riguarda '
               'l\'indipendenza delle squadre di conta, compensata con un maggior numero di conte di prova. Le differenze '
               'emerse sono state comunicate alla società per la rettifica. Riteniamo che la conta fornisca una base attendibile '
               'per la determinazione delle quantità in giacenza.')


def mi_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [6, 66, 11, 18, 44])
    U = 5
    testata(ws, U, 'Memorandum dell\'inventario fisico',
            'Verifica di magazzino · Osservazione della conta fisica delle rimanenze' + (' · ESEMPIO COMPILATO' if es else ''))
    for i, (et, v, fmt) in enumerate([('Società', 'Esempio S.p.A.' if es else None, None),
                                       ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA),
                                       ('Preparato da', 'M. Rossi, 30/12/2026' if es else None, None),
                                       ('Rivisto da', 'L. Bianchi, 15/01/2027' if es else None, None)]):
        etichetta_valore(ws, 5 + i, 2, 2, et, 3, 5, v, fmt=fmt)
    r = 15
    sezione(ws, r, 1, U, 'A. Logistica dell\'inventario')
    r += 1
    logistica = [('Data dell\'inventario', DATA), ('Luogo dell\'inventario (magazzini visitati)', None),
                 ('Durata della visita (ore)', NUM0), ('Responsabile dell\'inventario per la società', None),
                 ('Componenti del team di revisione presenti', None), ('Tipo e ubicazione delle rimanenze', None),
                 ('Metodo di rilevazione delle quantità', None), ('Valore approssimativo delle giacenze', EURO),
                 ('Merci presso terzi e merci di terzi', None)]
    for i, (et, fmt) in enumerate(logistica):
        etichetta_valore(ws, r + i, 2, 2, et, 3, 5, MI_LOG_ES[i] if es else None, fmt=fmt)
    lista(ws, MI_METODI, 'C%d' % (r + 6), 'Metodo')
    r += len(logistica) + 1
    intestazione_tabella(ws, r, [dict(t='N.'), dict(t='Controllo'), dict(t='Risposta'), dict(t='Carta di lavoro o documento'), dict(t='Note')], altezza=24)
    r += 1
    r0 = r
    k = 0
    for titolo, domande in MI_DOMANDE:
        sezione(ws, r, 1, U, titolo, altezza=22)
        r += 1
        for d in domande:
            k += 1
            risp, rif, nota = ('Sì', '', '') if es else (None, None, None)
            if es and k in MI_ES:
                risp, rif, nota = MI_ES[k]
            cella(ws, r, 1, k, font(9, False, GREY), fmt=INT, bg=F_CALC, al=Alignment(horizontal='center', vertical='top'), bordo=True)
            cella(ws, r, 2, d, font(9), bg=F_CALC, al=Alignment(horizontal='justify', vertical='top', wrap_text=True), bordo=True)
            for c, v, al in ((3, risp, 'center'), (4, rif or None, 'left'), (5, nota or None, 'justify')):
                cella(ws, r, c, v, font(9, False, C_INPUT), bg=F_INPUT, al=Alignment(horizontal=al, vertical='top', wrap_text=True), bordo=True)
            ws.row_dimensions[r].height = max(altezza_testo(d, 64, 9), altezza_testo(nota or '', 42, 9), 16)
            r += 1
    rf = r - 1
    RC, RE = '$C$%d:$C$%d' % (r0, rf), '$E$%d:$E$%d' % (r0, rf)
    lista(ws, MI_RISPOSTE, 'C%d:C%d' % (r0, rf), 'Risposta')
    esiti(ws, 'C%d:C%d' % (r0, rf), ok=('Sì',), ko=('No',))
    date = 'COUNTIF({c},"Sì")+COUNTIF({c},"No")+COUNTIF({c},"N.A.")'.format(c=RC)
    kpi(ws, 10, [
        (1, 2, 'Domande con risposta', '=%s&" su %d"' % (date, MI_N), None),
        (3, 3, 'Risposte «No»', '=COUNTIF(%s,"No")' % RC, NUM0),
        (4, 4, 'Risposte «No» senza nota', '=SUMPRODUCT((%s="No")*(%s=""))' % (RC, RE), NUM0),
        (5, 5, 'Esito',
         '=IF({d}=0,"in attesa dei dati",IF(D11>0,"da completare: commentare le risposte «No»",IF({d}<{n},"da completare: "&({n}-{d})&" domande senza risposta",'
         'IF(C11>0,"da verificare: "&C11&IF(C11=1," risposta «No»"," risposte «No»")&" (vedi note)","ok"))))'.format(d=date, n=MI_N), None),
    ])
    _esito_box(ws, 'E11')
    legenda(ws, 13, 1, U)
    r += 1
    sezione(ws, r, 1, U, 'Conclusioni')
    auto = ('=IF({d}=0,"Il riepilogo automatico compare con le prime risposte.","Domande con risposta: "&{d}&" su {n}; risposte «No»: "&C11&".")'
            .format(d=date, n=MI_N))
    paragrafo(ws, r + 1, 1, U, auto, bg=F_CALC, bordo=True, minimo=20)
    ws.cell(row=r + 1, column=1).font = font(10, True, NAVY)
    paragrafo(ws, r + 2, 1, U, MI_CONCL_ES if es else 'Indicare le conclusioni sull\'attendibilità della conta: carenze rilevate, '
              'procedure aggiuntive svolte, richieste alla società.', color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:E%d' % (r + 2), verticale=True, piede='Memorandum dell\'inventario fisico')
    return ws


def memorandum(file):
    wb = nuovo()
    proprieta(wb, 'Memorandum dell\'inventario fisico', 'Verifica di magazzino · osservazione della conta fisica')
    mi_foglio(wb, 'Memorandum', None)
    mi_foglio(wb, 'Esempio', MI_ES)
    istruzioni(wb, 'Istruzioni · Memorandum dell\'inventario fisico', 'Verifica di magazzino · carta di lavoro del revisore', [
        ('h', 'A che cosa serve'),
        ('p', 'Il memorandum documenta l\'osservazione della conta fisica delle rimanenze: come la società ha organizzato '
              'l\'inventario, se la conta si è svolta secondo le istruzioni, quali conte di prova abbiamo fatto e quali '
              'informazioni abbiamo raccolto prima di lasciare il magazzino (copie dei cartellini, ultimi DDT per il '
              'cut-off). Le domande seguono il principio di revisione ISA Italia 501.'),
        ('p', 'Si usa nella scheda «Inventario di magazzino» di Strumenti di revisione: la sezione B ai passaggi 9 e 10 '
              '(prima della conta), le sezioni C e D ai passaggi da 11 a 14 (durante la conta), la sezione E dopo la verifica '
              'del campione (passaggio 17).'),
        ('h', 'Come si compila'),
        ('l', ['Compilare l\'intestazione e la sezione A «Logistica dell\'inventario» con data, luogo, durata, persone presenti, '
               'tipo di rimanenze, metodo di rilevazione e valore approssimativo delle giacenze.',
               'Rispondere a ogni domanda con Sì, No oppure N.A. (non applicabile). Le domande sono scritte in modo che «Sì» '
               'sia la risposta attesa.',
               'Ogni risposta «No» va commentata nella colonna «Note»: che cosa non ha funzionato e quale procedura aggiuntiva '
               'è stata svolta (per esempio più conte di prova o un nuovo conteggio di un\'area).',
               'Nella colonna «Carta di lavoro o documento» indicare dove si trova l\'evidenza (conta fisica del revisore, '
               'roll-back, cut-off, foto).',
               'Alla domanda sugli ultimi DDT riportare nelle note numero e data dell\'ultimo DDT di entrata e di uscita: '
               'servono per il cut-off.',
               'Completare le conclusioni e allegare il memorandum in Revisoft con le altre carte della verifica.'], 'num'),
        ('h', 'Riepilogo automatico'),
        ('tab', ['Casella', 'Significato', 'Compilazione'], [
            ['Domande con risposta', 'Risposte date sul totale delle %d domande.' % MI_N, 'Automatica'],
            ['Risposte «No»', 'Controlli che non hanno funzionato: vanno commentati e valutati.', 'Automatica'],
            ['Risposte «No» senza nota', 'Risposte negative ancora da commentare.', 'Automatica'],
            ['Esito', '«ok» se tutte le domande hanno risposta e non ci sono «No»; «da verificare» se ci sono risposte '
             'negative, commentate; «da completare» se mancano risposte o commenti.', 'Automatica'],
        ], [1, 2, 1]),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» riporta il memorandum di una conta di fine anno con una sola carenza (squadre di conta non '
              'indipendenti), compensata con più conte di prova. È solo un riferimento: si lavora sul foglio «Memorandum».'),
    ], 'Memorandum dell\'inventario fisico · Istruzioni')
    finisci(wb, file)


# ---------------------------------------------------------------------
# Campionamento MUS degli articoli di magazzino
# ---------------------------------------------------------------------

MUS_RIGHE = 3000
MUS_LIVELLI = ['Minimale', 'Basso', 'Moderato', 'Alto']
MUS_RISCHI = ['Basso', 'Moderato', 'Alto']
MUS_MATRICE = [['Minimale', 'Basso', 'Moderato'], ['Basso', 'Moderato', 'Alto'], ['Moderato', 'Alto', 'Alto']]
MUS_FATTORI = [0.67, 1, 2, 3]
PAR = "'Parametri del rischio'"


def _mus_esempio():
    import random
    rnd = random.Random(2025)
    pref = [('MP', 'Materia prima'), ('SL', 'Semilavorato'), ('PF', 'Prodotto finito'), ('MC', 'Merce')]
    righe = []
    for i in range(80):
        p, d = pref[i % 4]
        q = rnd.choice([120, 340, 860, 1500, 2400, 5200, 9800, 15000])
        v = round(rnd.choice([350, 900, 1800, 3500, 6200, 9800, 14500, 21000]) * rnd.uniform(0.6, 1.4), 2)
        righe.append(dict(cod='%s-%04d' % (p, 1000 + i * 7), des='%s %d' % (d, i + 1), q=q, v=v))
    righe[5].update(v=95300.00, des='Prodotto finito ad alto valore')
    righe[22].update(v=62480.50)
    righe[47].update(v=48210.00)
    righe[30].update(v=-1250.00, note='rettifica di prezzo in attesa di nota di credito')
    righe[61].update(v=0, q=0)
    return righe


MUS_ES = _mus_esempio()
MUS_TOT_ES = round(sum(x['v'] for x in MUS_ES), 2)


def mus_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [6, 14, 28, 12, 15, 15, 11, 12, 24, 15, 30])
    U = 11
    testata(ws, U, 'Campionamento MUS degli articoli di magazzino',
            'Verifica di magazzino · Selezione dei codici da contare (Monetary Unit Sampling)' + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
        ('Data del tabulato', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
        ('Rimanenze nel bilancio di verifica', MUS_TOT_ES if es else None, EURO, 1, 2, 3, 4),
    ], [
        ('Significatività operativa (pianificazione)', 80000 if es else None, EURO, 5, 6, 7, 8),
        ('Rischio intrinseco (asserzione esistenza)', 'Moderato' if es else None, None, 5, 6, 7, 8),
        ('Rischio di controllo (asserzione esistenza)', 'Moderato' if es else None, None, 5, 6, 7, 8),
        ('Punto di partenza casuale (da 1 all\'intervallo)', 17350 if es else None, NUM, 5, 6, 7, 8),
        ('Preparato da', 'M. Rossi, 21/01/2027' if es else None, None, 9, 9, 10, 11, 5),
        ('Rivisto da', 'L. Bianchi, 22/01/2027' if es else None, None, 9, 9, 10, 11, 6),
    ], U)
    lista(ws, MUS_RISCHI, 'G6:G7', 'Rischio')
    r0, n = 24, (MUS_RIGHE if not es else len(es) + 20)
    rf = r0 + n - 1
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    SO, IR, CR, S, J = '$G$5', '$G$6', '$G$7', '$G$8', '$F$11'
    etichetta_valore(ws, 7, 9, 9, 'Numero casuale suggerito: copiarlo e incollarlo come valore nel punto di partenza', 10, 11,
                     '=IF(OR(%s="",%s<1),"",RANDBETWEEN(1,INT(%s)))' % (J, J, J), tipo='calc', fmt=NUM0, al_val='right')
    ws.row_dimensions[7].height = 30
    POS = 'SUMIF(%s,">0")' % rng('E')
    kpi(ws, 10, [
        (1, 2, 'Totale del tabulato', '=SUM(%s)' % rng('E'), EURO),
        (3, 3, 'Codici nel tabulato', '=COUNTA(%s)' % rng('B'), NUM0),
        (4, 4, 'Rischio di errore significativo',
         '=IF(OR({ir}="",{cr}=""),"",INDEX({p}!$C$6:$E$8,MATCH({ir},{p}!$B$6:$B$8,0),MATCH({cr},{p}!$C$5:$E$5,0)))'.format(ir=IR, cr=CR, p=PAR), None),
        (5, 5, 'Fattore di confidenza', '=IF(D11="","",INDEX({p}!$C$12:$C$15,MATCH(D11,{p}!$B$12:$B$15,0)))'.format(p=PAR), NUM),
        (6, 6, 'Intervallo di selezione', '=IF(OR({so}="",E11="",N(E11)=0),"",{so}/E11)'.format(so=SO), EURO),
        (7, 7, 'Codici selezionati', '=COUNTIF(%s,"Sì")' % rng('H'), NUM0),
        (8, 8, 'di cui codici chiave', '=COUNTIF(%s,"chiave*")' % rng('I'), NUM0),
        (9, 9, 'Valore selezionato', '=SUM(%s)' % rng('J'), EURO),
        (10, 10, 'Copertura', '=IF(%s=0,"",I11/%s)' % (POS, POS), PERC),
        (11, 11, 'Esito',
         '=IF(C11=0,"in attesa del tabulato",IF(F11="","mancano significatività o rischi",IF({s}="","manca il punto di partenza",'
         'IF(OR({s}<1,{s}>F11),"punto di partenza fuori intervallo",IF(N($D$19)<>0,"da verificare: riconciliazione",'
         'IF(AND($C$8<>"",ABS(A11-$C$8)>=1),"da verificare: totale diverso dal bilancio","ok: "&G11&" codici da contare"))))))'.format(s=S), None),
    ])
    _esito_box(ws, 'K11')
    sezione(ws, 13, 1, 5, 'Riconciliazione della selezione')
    pts = lambda x: 'IF({x}<{s},0,INT(({x}-{s})/{j})+1)'.format(x=x, s=S, j=J)
    ric = [
        ('Popolazione campionata (codici con valore positivo)', '=' + POS, EURO),
        ('Punto di partenza casuale', '=IF(%s="","",%s)' % (S, S), EURO),
        ('Punti di selezione (n)', '=IF(OR(D15="",%s=""),"",%s)' % (J, pts('D14')), NUM0),
        ('(n - 1) × intervallo', '=IF(OR(D16="",N(D16)=0),"",(D16-1)*%s)' % J, EURO),
        ('Resto finale, inferiore all\'intervallo (popolazione - partenza - (n - 1) × intervallo)', '=IF(D17="","",D14-D15-D17)', EURO),
        ('Controllo: punti assegnati ai codici meno n (deve essere zero)', '=IF(D16="","",SUM(%s)-D16)' % rng('G'), NUM0),
    ]
    for i, (et, f, fmt) in enumerate(ric):
        etichetta_valore(ws, 14 + i, 1, 3, et, 4, 5, f, tipo='calc', fmt=fmt, al_val='right')
    diverso_da_zero(ws, 'D19', 0.5)
    sezione(ws, 13, 7, U, 'Codici esclusi dalla selezione')
    etichetta_valore(ws, 14, 7, 9, 'Codici con valore negativo o nullo (da esaminare a parte)', 10, 11,
                     '=COUNTIF(%s,"escluso*")' % rng('I'), tipo='calc', fmt=NUM0, al_val='right')
    etichetta_valore(ws, 15, 7, 9, 'Valore dei codici esclusi', 10, 11, '=SUMIF(%s,"escluso*",%s)' % (rng('I'), rng('E')),
                     tipo='calc', fmt=EURO, al_val='right')
    legenda(ws, 21, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice articolo', k='cod'),
        dict(t='Descrizione', k='des'),
        dict(t='Quantità', k='q', fmt=NUM),
        dict(t='Valore', k='v', fmt=EURO),
        dict(t='Valore cumulato (solo valori positivi)', tipo='calc', fmt=EURO,
             f=lambda r: ('=IF(N(E{0})>0,E{0},0)' if r == r0 else '=F{1}+IF(N(E{0})>0,E{0},0)').format(r, r - 1)),
        dict(t='Punti di selezione nel codice', tipo='calc', fmt=NUM0, al='center',
             f=lambda r: '=IF(OR(N(E{0})<=0,{j}="",{s}=""),"",{a}-{b})'.format(r, j=J, s=S, a=pts('F%d' % r), b=pts('(F%d-E%d)' % (r, r)))),
        dict(t='Selezionato', tipo='calc', al='center', f=lambda r: '=IF(N(G{0})>0,"Sì","")'.format(r)),
        dict(t='Tipo', tipo='calc', wrap=True,
             f=lambda r: ('=IF(B{0}="","",IF(N(E{0})<=0,"escluso: valore negativo o nullo",IF(AND({j}<>"",E{0}>={j}),"chiave (oltre l\'intervallo)",'
                          'IF(H{0}="Sì","campione",""))))').format(r, j=J)),
        dict(t='Valore selezionato', tipo='calc', fmt=EURO, f=lambda r: '=IF(H{0}="Sì",E{0},0)'.format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=44)
    righe_tabella(ws, r0, n, cols, es)
    esiti(ws, 'H%d:H%d' % (r0, rf), ok=('Sì',))
    esiti(ws, 'I%d:I%d' % (r0, rf), ok=('chiave', 'campione'), warn=('escluso',))
    ws.freeze_panes = 'C%d' % r0
    ws.auto_filter.ref = 'A%d:K%d' % (r0 - 1, rf)
    stampa(ws, 'A1:K%d' % rf, titoli='%d:%d' % (r0 - 1, r0 - 1), piede='Campionamento MUS del magazzino')
    if es:
        for rr in range(r0 + len(es), rf + 1):
            ws.row_dimensions[rr].hidden = True
    return ws


def mus_parametri(wb):
    ws = wb.create_sheet('Parametri del rischio')
    larghezze(ws, [4, 30, 16, 16, 16, 30])
    testata(ws, 6, 'Parametri del rischio', 'Campionamento MUS · matrice del rischio e fattori di confidenza (modificabili)')
    sezione(ws, 4, 2, 5, 'Rischio di errore significativo')
    cella(ws, 5, 2, 'Rischio intrinseco ↓  ·  di controllo →', font(9, True, 'FFFFFF'), bg=NAVY, al=Alignment(vertical='center', wrap_text=True), bordo=True)
    for j, cr in enumerate(MUS_RISCHI):
        cella(ws, 5, 3 + j, cr, font(9, True, 'FFFFFF'), bg=NAVY, al=Alignment(horizontal='center', vertical='center'), bordo=True)
    for i, ir in enumerate(MUS_RISCHI):
        cella(ws, 6 + i, 2, ir, font(9, True, NAVY), bg=F_CALC, al=Alignment(vertical='center'), bordo=True)
        for j in range(3):
            cella(ws, 6 + i, 3 + j, MUS_MATRICE[i][j], font(9, False, C_INPUT), bg=F_INPUT, al=Alignment(horizontal='center', vertical='center'), bordo=True)
    ws.row_dimensions[5].height = 28
    lista(ws, MUS_LIVELLI, 'C6:E8', 'Livello')
    sezione(ws, 10, 2, 5, 'Fattore di confidenza per livello di rischio')
    cella(ws, 11, 2, 'Rischio di errore significativo', font(9, True, 'FFFFFF'), bg=NAVY, bordo=True)
    cella(ws, 11, 3, 'Fattore', font(9, True, 'FFFFFF'), bg=NAVY, al=Alignment(horizontal='center'), bordo=True)
    for i, (lv, fa) in enumerate(zip(MUS_LIVELLI, MUS_FATTORI)):
        cella(ws, 12 + i, 2, lv, font(9, True, NAVY), bg=F_CALC, bordo=True)
        cella(ws, 12 + i, 3, fa, font(9, False, C_INPUT), fmt='0.00', bg=F_INPUT, al=Alignment(horizontal='center'), bordo=True)
    paragrafo(ws, 17, 2, 6, 'Matrice e fattori sono quelli del modello di campionamento di partenza (approccio metodologico del '
              'CNDCEC per la revisione nelle imprese di minori dimensioni). L\'intervallo di selezione è la significatività '
              'operativa divisa per il fattore: più alto il rischio, più piccolo l\'intervallo e più numeroso il campione. Se il '
              'manuale dello studio prevede valori diversi, si modificano qui e valgono per entrambi i fogli.', size=9,
              color=C_WARN, bg=F_WARN, bordo=True)
    stampa(ws, 'A1:F18', verticale=True, piede='Campionamento MUS · Parametri')
    return ws


def campionamento_mus(file):
    wb = nuovo()
    proprieta(wb, 'Campionamento MUS degli articoli di magazzino', 'Verifica di magazzino · selezione dei codici da contare')
    mus_foglio(wb, 'Campionamento', None)
    mus_foglio(wb, 'Esempio', MUS_ES)
    mus_parametri(wb)
    istruzioni(wb, 'Istruzioni · Campionamento MUS', 'Verifica di magazzino · selezione dei codici da contare', [
        ('h', 'A che cosa serve'),
        ('p', 'Il file estrae dal tabulato valorizzato di magazzino i codici da sottoporre alla conta del revisore con il '
              'campionamento per unità monetarie (MUS): ogni euro del tabulato ha la stessa probabilità di essere scelto, '
              'quindi gli articoli di valore più alto entrano più facilmente nel campione e quelli di valore superiore '
              'all\'intervallo entrano sempre (codici chiave).'),
        ('p', 'Si usa nella scheda «Inventario di magazzino» di Strumenti di revisione al passaggio 16, in alternativa al '
              'campionamento di Revisoft. Lo stesso file serve per scegliere gli articoli del price test e del market test, '
              'usando il tabulato definitivo alla data di chiusura. Non usa macro: tutto è calcolato con formule.'),
        ('h', 'Come si compila'),
        ('l', ['Incollare nel foglio «Campionamento», solo come valori (Incolla speciale, Valori), il tabulato valorizzato '
               'della società (allegato 4) senza cambiarne l\'ordine: codice, descrizione, quantità e valore.',
               'Compilare l\'intestazione: società, date e valore delle rimanenze nel bilancio di verifica (il file controlla '
               'che il totale del tabulato coincida).',
               'Indicare la significatività operativa della pianificazione e scegliere il rischio intrinseco e il rischio di '
               'controllo valutati per l\'asserzione «esistenza» delle rimanenze: il file ricava il rischio di errore '
               'significativo, il fattore di confidenza e l\'intervallo di selezione.',
               'Copiare il «Numero casuale suggerito» e incollarlo come valore nella cella del punto di partenza (oppure '
               'indicare un altro numero da 1 all\'intervallo). Il numero casuale cambia a ogni ricalcolo: la selezione '
               'dipende solo dal valore incollato, così resta la stessa.',
               'Controllare che l\'esito sia «ok» e che il controllo della riconciliazione sia zero, poi applicare il filtro '
               '«Sì» alla colonna «Selezionato»: sono i codici da contare. Riportarli nella carta della conta fisica del '
               'revisore con selezione «MUS».',
               'I codici con valore negativo o nullo sono esclusi dalla selezione e vanno esaminati a parte.'], 'num'),
        ('h', 'Come funziona la selezione'),
        ('tab', ['Calcolo', 'Spiegazione', 'Compilazione'], [
            ['Intervallo di selezione', 'significatività operativa / fattore di confidenza.', 'Automatica'],
            ['Punti di selezione', 'partenza, partenza + intervallo, partenza + 2 × intervallo, … fino al totale dei valori '
             'positivi.', 'Automatica'],
            ['Codice selezionato', 'il codice in cui cade almeno un punto di selezione, confrontando il valore cumulato prima '
             'e dopo il codice.', 'Automatica'],
            ['Codice chiave', 'codice con valore pari o superiore all\'intervallo: è sempre selezionato.', 'Automatica'],
            ['Riconciliazione', 'partenza + (n - 1) × intervallo + resto finale = popolazione campionata; i punti assegnati '
             'ai codici devono essere n.', 'Automatica'],
            ['Matrice e fattori', 'Nel foglio «Parametri del rischio»: si possono adattare al manuale dello studio.', 'Da compilare'],
        ], [1, 2, 1]),
        ('nota', 'Rispetto al modello di partenza (file con macro) sono stati corretti due errori: il rischio di controllo '
                 '«Nessuno» non veniva mai riconosciuto per uno spazio in più nell\'elenco, e la riconciliazione conteneva un '
                 'riferimento non più valido. Qui il rischio di controllo si sceglie tra Basso, Moderato e Alto (Alto = nessun '
                 'affidamento sui controlli).'),
        ('h', 'Se servono più righe'),
        ('p', 'Il foglio «Campionamento» ha %d righe. Se il tabulato è più lungo, inserire righe all\'interno della tabella e '
              'copiarvi le formule delle colonne grigie dalla riga sopra.' % MUS_RIGHE),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» applica il metodo a un tabulato di ottanta codici con significatività operativa di 80.000 '
              'euro e rischio moderato: l\'intervallo è di 40.000 euro, i punti di selezione sono diciotto e i codici da '
              'contare quattordici, compresi i tre codici chiave. Un codice con valore negativo e uno a zero sono esclusi e '
              'segnalati.'),
    ], 'Campionamento MUS · Istruzioni')
    finisci(wb, file)


# ---------------------------------------------------------------------
# Market test: confronto tra costo e valore di realizzo
# ---------------------------------------------------------------------

MT_RIGHE = 25
MT_RIF = ['Prezzo di vendita (fattura dell\'esercizio successivo)', 'Listino o ordine di vendita', 'Costo di sostituzione (materie prime)']
MT_SEL = ['MUS', 'Ragionata', 'MUS e ragionata']
MT_ES = [
    dict(cod='PF-1001', des='Contenitore 5 litri', cat='PF', um='pezzi', q=22750, c=1.96, rif=MT_RIF[0], doc='fattura 16 del 12/01/2027', pv=2.45, cv=0.12),
    dict(cod='PF-1002', des='Contenitore 10 litri', cat='PF', um='pezzi', q=9800, c=2.87, rif=MT_RIF[0], doc='fattura 9 del 09/01/2027', pv=3.40, cv=0.15),
    dict(cod='PF-1105', des='Coperchio standard', cat='PF', um='pezzi', q=48000, c=0.245, rif=MT_RIF[0], doc='fattura 63 del 09/01/2027', pv=0.29, cv=0.02),
    dict(cod='SL-2030', des='Corpo contenitore stampato', cat='SL', um='pezzi', q=12400, c=0.915, rif=MT_RIF[1], doc='listino 2027 del prodotto finito', pv=1.45, cv=0.45,
         note='prezzo del prodotto finito meno costi di completamento (0,40) e di vendita (0,05)'),
    dict(cod='MP-0101', des='Granulo di polipropilene', cat='MP', um='kg', q=18500, c=1.4235, rif=MT_RIF[2], doc='fattura fornitore 41 del 15/01/2027', pv=1.47, cv=0),
    dict(cod='PF 31101', des='Prodotto finito 5 (linea fuori catalogo)', cat='PF', um='pezzi', q=98230, c=2.60, rif=MT_RIF[0], doc='fattura 40 del 08/01/2027', pv=1.40, cv=0.10,
         sg=120000, note='venduto in stock a prezzo ridotto; svalutazione stanziata dalla società 120.000 euro'),
    dict(cod='MC-5002', des='Imballi in cartone', cat='MC', um='pezzi', q=4200, c=0.52, rif=MT_RIF[2], doc='ordine 2026/12 del 07/01/2027', pv=0.55, cv=0),
]
MT_LAVORO = ('Abbiamo selezionato dal tabulato definitivo alla data di chiusura gli articoli da sottoporre al test. Per ciascun '
             'articolo abbiamo determinato il valore di realizzo desumibile dall\'andamento del mercato: per prodotti finiti e '
             'merci il prezzo di vendita delle prime fatture dell\'esercizio successivo, al netto dei costi diretti di vendita; '
             'per i semilavorati il prezzo del prodotto finito al netto dei costi di completamento e di vendita; per le materie '
             'prime il costo di sostituzione. Abbiamo confrontato il valore di realizzo con il costo e verificato che le '
             'rimanenze siano iscritte al minore tra i due (art. 2426, n. 9 c.c. e OIC 13).')
MT_CONCL_ES = ('Per il codice PF 31101 (linea fuori catalogo) il valore di realizzo è inferiore al costo: la svalutazione '
               'necessaria è di 127.699 euro, a fronte di 120.000 euro stanziati dalla società. La differenza di 7.699 euro '
               'supera l\'errore trascurabile e va segnalata alla società (passaggio 26). Per gli altri articoli il valore di '
               'realizzo è superiore al costo.')


def mt_foglio(wb, nome, es):
    ws = wb.create_sheet(nome)
    larghezze(ws, [5, 11, 24, 8, 8, 11, 11, 13, 22, 18, 11, 11, 11, 13, 13, 13, 13, 18, 30])
    U = 19
    testata(ws, U, 'Carta di lavoro · Market test',
            'Verifica di magazzino · Confronto tra costo e valore di realizzo (minore tra costo e mercato)' + (' · ESEMPIO COMPILATO' if es else ''))
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 5),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 5),
        ('Selezione degli articoli', 'MUS e ragionata' if es else None, None, 1, 2, 3, 5),
    ], [
        ('Valore complessivo del tabulato', 1012480.00 if es else None, EURO, 7, 9, 10, 11),
        ('Errore trascurabile (dalla pianificazione)', 5000 if es else None, EURO, 7, 9, 10, 11),
        ('Preparato da', 'M. Rossi, 26/01/2027' if es else None, None, 13, 14, 15, 17, 5),
        ('Rivisto da', 'L. Bianchi, 04/02/2027' if es else None, None, 13, 14, 15, 17, 6),
    ], U)
    lista(ws, MT_SEL, 'C7:E7', 'Selezione')
    TAB, ET = '$J$5', '$J$6'
    r0, n = 16, MT_RIGHE
    rf = r0 + n - 1
    rt = rf + 1
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 10, [
        (1, 3, 'Valore a costo degli articoli verificati', '=$H$%d' % rt, EURO),
        (4, 5, 'Copertura sul tabulato', '=IF(OR(%s="",N(%s)=0),"",$H$%d/%s)' % (TAB, TAB, rt, TAB), PERC),
        (6, 8, 'Articoli con valore di realizzo inferiore al costo', '=COUNTIF(%s,">0")' % rng('O'), NUM0),
        (9, 11, 'Svalutazione necessaria', '=$O$%d' % rt, EURO),
        (12, 14, 'Svalutazione mancante', '=$Q$%d' % rt, EURO),
        (15, 19, 'Confronto con l\'errore trascurabile',
         '=IF(COUNT({h})=0,"in attesa dei dati",IF(COUNTIF({r},"dati*")>0,"da completare: dati mancanti",IF(L11=0,"ok: nessuna svalutazione mancante",'
         'IF({et}="","manca l\'errore trascurabile",IF(L11<={et},"ok: svalutazione mancante entro l\'errore trascurabile",'
         '"da segnalare: svalutazione mancante oltre l\'errore trascurabile")))))'.format(h=rng('H'), r=rng('R'), et=ET), None),
    ])
    _esito_box(ws, 'O11')
    legenda(ws, 13, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice', k='cod'),
        dict(t='Descrizione', k='des'),
        dict(t='Categoria', k='cat', al='center'),
        dict(t='Unità di misura', k='um', al='center'),
        dict(t='Quantità (A)', k='q', fmt=NUM),
        dict(t='Costo unitario (B)', k='c', fmt=UNIT),
        dict(t='Valore a costo (A × B)', tipo='calc', fmt=EURO, f=lambda r: '=IF(OR(F{0}="",G{0}=""),"",F{0}*G{0})'.format(r)),
        dict(t='Riferimento del valore di mercato', k='rif', wrap=True),
        dict(t='Documento (numero e data)', k='doc', wrap=True),
        dict(t='Prezzo unitario di vendita o di sostituzione (C)', k='pv', fmt=UNIT),
        dict(t='Costi unitari di completamento e di vendita (D)', k='cv', fmt=UNIT),
        dict(t='Valore unitario di realizzo (C - D)', tipo='calc', fmt=UNIT,
             f=lambda r: '=IF(K{0}="","",K{0}-N(L{0}))'.format(r)),
        dict(t='Valore di realizzo (A × (C - D))', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(F{0}="",M{0}=""),"",F{0}*M{0})'.format(r)),
        dict(t='Svalutazione necessaria', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(H{0}="",N{0}=""),"",MAX(0,H{0}-N{0}))'.format(r)),
        dict(t='Svalutazione già stanziata o non necessaria', k='sg', fmt=EURO),
        dict(t='Svalutazione mancante', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(O{0}="","",MAX(0,O{0}-N(P{0})))'.format(r)),
        dict(t='Esito', tipo='calc', al='center', wrap=True,
             f=lambda r: ('=IF(B{0}="","",IF(OR(F{0}="",G{0}="",K{0}=""),"dati mancanti",IF(O{0}<=0,"ok",'
                          'IF(Q{0}<=0,"ok: svalutazione già stanziata","svalutare"))))').format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=66)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, ['MP', 'SL', 'PF', 'MC'], 'D%d:D%d' % (r0, rf), 'Categoria')
    lista(ws, MT_RIF, 'I%d:I%d' % (r0, rf), 'Riferimento')
    esiti(ws, 'R%d:R%d' % (r0, rf), ok=('ok',), ko=('svalutare',), warn=('dati mancanti',))
    diverso_da_zero(ws, 'Q%d:Q%d' % (r0, rf))
    _totale(ws, rt, 7, U, {8: ('=SUM(H%d:H%d)' % (r0, rf), EURO), 14: ('=SUM(N%d:N%d)' % (r0, rf), EURO),
                           15: ('=SUM(O%d:O%d)' % (r0, rf), EURO), 16: ('=SUM(P%d:P%d)' % (r0, rf), EURO),
                           17: ('=SUM(Q%d:Q%d)' % (r0, rf), EURO)})
    r = rt + 2
    sezione(ws, r, 1, U, 'Lavoro svolto')
    paragrafo(ws, r + 1, 1, U, MT_LAVORO, color=C_INPUT, bg=F_INPUT, bordo=True)
    sezione(ws, r + 3, 1, U, 'Conclusioni')
    paragrafo(ws, r + 4, 1, U, MT_CONCL_ES if es else 'Indicare le conclusioni: articoli da svalutare, confronto con il fondo '
              'stanziato, richieste alla società.', color=C_INPUT, bg=F_INPUT, bordo=True)
    stampa(ws, 'A1:S%d' % (r + 4), piede='Market test')
    if es:
        for rr in range(r0 + len(es), rf + 1):
            ws.row_dimensions[rr].hidden = True
    return ws


def market_test(file):
    wb = nuovo()
    proprieta(wb, 'Carta di lavoro · Market test', 'Verifica di magazzino · valore di realizzo delle rimanenze')
    mt_foglio(wb, 'Carta di lavoro', None)
    mt_foglio(wb, 'Esempio', MT_ES)
    istruzioni(wb, 'Istruzioni · Market test', 'Verifica di magazzino · carta di lavoro del revisore', [
        ('h', 'A che cosa serve'),
        ('p', 'Le rimanenze si iscrivono al minore tra il costo e il valore di realizzo desumibile dall\'andamento del mercato '
              '(art. 2426, n. 9 del codice civile e principio OIC 13). Il market test verifica, per gli articoli selezionati, '
              'che il valore di realizzo non sia inferiore al costo e, se lo è, che la svalutazione sia stata stanziata.'),
        ('p', 'Si usa nella scheda «Inventario di magazzino» di Strumenti di revisione al passaggio 21, dopo il price test. Gli '
              'articoli si scelgono dal tabulato definitivo alla chiusura (anche con il file di campionamento MUS), dando '
              'priorità a quelli a lento rigiro, fuori catalogo o con margini bassi.'),
        ('h', 'Come si compila'),
        ('l', ['Compilare l\'intestazione con il valore complessivo del tabulato e l\'errore trascurabile.',
               'Per ogni articolo riportare dal tabulato quantità e costo unitario e scegliere il riferimento del valore di '
               'mercato: prezzo di vendita delle prime fatture dell\'esercizio successivo, listino od ordine di vendita, oppure '
               'costo di sostituzione per le materie prime.',
               'Indicare il prezzo unitario e i costi unitari ancora da sostenere: costi diretti di vendita (provvigioni, '
               'trasporti, imballaggi) e, per i semilavorati, i costi di completamento.',
               'Se la società ha già stanziato una svalutazione sull\'articolo, indicarla nella colonna «Svalutazione già '
               'stanziata o non necessaria». Per le materie prime la svalutazione al costo di sostituzione non serve se i '
               'prodotti finiti in cui sono impiegate si vendono sopra il costo: in quel caso indicare lo stesso importo della '
               'svalutazione necessaria e spiegarlo nelle note.',
               'Leggere l\'esito: se la svalutazione mancante supera l\'errore trascurabile va segnalata alla società '
               '(passaggio 26) e, se non corretta, riportata nella scheda «Errori rilevati» di Revisoft (passaggio 27).'], 'num'),
        ('h', 'Le colonne calcolate'),
        ('tab', ['Colonna', 'Calcolo', 'Compilazione'], [
            ['Valore a costo', 'quantità × costo unitario.', 'Automatica'],
            ['Valore unitario di realizzo', 'prezzo unitario meno costi di completamento e di vendita.', 'Automatica'],
            ['Valore di realizzo', 'quantità × valore unitario di realizzo.', 'Automatica'],
            ['Svalutazione necessaria', 'valore a costo meno valore di realizzo, se positivo.', 'Automatica'],
            ['Svalutazione mancante', 'svalutazione necessaria meno quella già stanziata o non necessaria.', 'Automatica'],
            ['Esito', 'ok, ok con svalutazione già stanziata, svalutare oppure dati mancanti.', 'Automatica'],
        ], [1, 2, 1]),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» riporta sette articoli: per il prodotto di una linea fuori catalogo il valore di realizzo è '
              'inferiore al costo e la svalutazione stanziata dalla società non basta; la differenza supera l\'errore '
              'trascurabile.'),
    ], 'Market test · Istruzioni')
    finisci(wb, file)


FILE = {
    'allegato-4-valorizzazione-dell-inventario-di-magazzino-cliente.xlsx': valorizzazione,
    'carta-di-lavoro-conta-fisica-del-revisore.xlsx': conta_fisica,
    'carta-di-lavoro-slow-moving.xlsx': slow_moving,
    'carta-di-lavoro-price-test.xlsx': price_test,
    'carta-di-lavoro-cut-off.xlsx': cut_off,
    'memorandum-dell-inventario-fisico.xlsx': memorandum,
    'campionamento-mus-degli-articoli-di-magazzino.xlsx': campionamento_mus,
    'carta-di-lavoro-market-test.xlsx': market_test,
}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REPO, 'area-riservata', 'strumenti-revisione', 'allegati')
    os.makedirs(out, exist_ok=True)
    for nome, fn in FILE.items():
        fn(os.path.join(out, nome))
        print('scritto', nome)
