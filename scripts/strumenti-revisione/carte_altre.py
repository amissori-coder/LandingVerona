# -*- coding: utf-8 -*-
"""Gli altri dodici file Excel degli allegati di Strumenti di revisione, in formato
Revilaw: elenchi clienti e fornitori, PEC per il campionamento, aging, test dei
segnali di crisi, bilancio comparato, test sui cespiti (overall, ricalcolo,
incrementi e decrementi), check list delle dichiarazioni, ciclo delle verifiche
periodiche e pacchetto kickoff.

Ogni file ha il foglio «Istruzioni», la carta da compilare e, quando serve, un
«Esempio» compilato con dati di fantasia. Le formule usano solo funzioni presenti
in tutte le versioni di Excel e in LibreOffice.

    python3 scripts/strumenti-revisione/carte_altre.py [cartella di uscita] [nome file ...]

Senza cartella scrive in area-riservata/strumenti-revisione/allegati. Poi
rilanciare fascicoli.py e cambiare SR_DATI_VERSIONE in app.js.
"""
import os, sys, datetime as dt
from openpyxl.styles import Alignment, Border, Side
from openpyxl.worksheet.pagebreak import Break
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from revilaw_xls import *  # noqa
from carte_magazzino import nuovo, proprieta, finisci, ident

D = dt.datetime
SI_NO_NA = ['Sì', 'No', 'N.A.']
ESITI_STD = dict(ok=('ok',), ko=('da verificare', 'da approfondire', 'SEGNALE', 'da segnalare'),
                 warn=('in attesa', 'manca', 'da compilare', 'da completare', 'differenza trascurabile', 'indicare',
                       'verificare'))


def carta(wb, nome, larg, titolo, sott, es=None):
    ws = wb.create_sheet(nome)
    larghezze(ws, larg)
    U = len(larg)
    testata(ws, U, titolo, sott + (' · ESEMPIO COMPILATO' if es else ''))
    ws.row_dimensions[4].height = 8
    return ws, U


def riga_totale(ws, rt, fino, U, somme, etichetta='TOTALE', fmt=EURO):
    unisci(ws, rt, 1, fino)
    stile_area(ws, rt, 1, U, bg=F_TOT)
    cella(ws, rt, 1, etichetta, font(10, True, NAVY), bg=F_TOT, al=Alignment(horizontal='right', vertical='center'))
    for col, f in somme.items():
        c = ws[col + str(rt)].column
        cella(ws, rt, c, f, font(10, True, NAVY), fmt=fmt, bg=F_TOT,
              al=Alignment(horizontal='right', vertical='center'), bordo=True)
    ws.row_dimensions[rt].height = 20


def nascondi_vuote(ws, r0, rf, es):
    """Nell'esempio si vedono e si stampano solo le righe compilate."""
    if es:
        for r in range(r0 + len(es), rf + 1):
            ws.row_dimensions[r].hidden = True


def esito_box(ws, coord, size=9):
    ws[coord].alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws[coord].font = font(size, True, NAVY)
    esiti(ws, coord, **ESITI_STD)


def firme(ws, riga, c_et1, c_et2, c_v1, c_v2, es, chi=('M. Rossi', 'L. Bianchi'), date=('', '')):
    ident(ws, riga, [
        ('Preparato da', ('%s, %s' % (chi[0], date[0])) if es else None, None, c_et1, c_et2, c_v1, c_v2, riga),
        ('Rivisto da', ('%s, %s' % (chi[1], date[1])) if es else None, None, c_et1, c_et2, c_v1, c_v2, riga + 1),
    ], [], 0)


# =====================================================================
# 1-2. Elenco clienti / elenco fornitori (da far compilare alla società)
# =====================================================================

EL_RIGHE = 500
EL_ES = {
    'clienti': [
        dict(cod='C0012', rag='Alfa Distribuzione S.r.l.', iva='01234560235', prog=1250400.00, saldo=318250.40),
        dict(cod='C0027', rag='Beta Retail S.p.A.', iva='02345670236', prog=980150.00, saldo=241900.00),
        dict(cod='C0031', rag='Gamma Food S.r.l.', iva='03456780237', prog=410300.50, saldo=96410.10),
        dict(cod='C0048', rag='Delta Market S.n.c.', iva='04567890238', prog=158200.00, saldo=38120.00),
        dict(cod='C0055', rag='Epsilon Trading S.r.l.', iva='05678900239', prog=72400.00, saldo=-2150.00,
             note='saldo avere: acconto ricevuto su ordine di gennaio'),
        dict(cod='C0063', rag='Zeta Servizi S.r.l.', iva='06789010230', prog=36900.00, saldo=12800.00),
    ],
    'fornitori': [
        dict(cod='F0104', rag='Polimeri Italia S.p.A.', iva='07890120231', prog=860300.00, saldo=212400.00),
        dict(cod='F0118', rag='Trasporti Veloci S.r.l.', iva='08901230232', prog=215700.00, saldo=48300.00),
        dict(cod='F0125', rag='Imballaggi Nord S.r.l.', iva='09012340233', prog=184250.00, saldo=39880.50),
        dict(cod='F0139', rag='Energia Più S.p.A.', iva='10123450234', prog=142900.00, saldo=26150.00),
        dict(cod='F0142', rag='Studio Tecnico Verdi', iva='11234560235', prog=18300.00, saldo=-1200.00,
             note='saldo dare: nota di credito da compensare'),
        dict(cod='F0156', rag='Manutenzioni Industriali S.r.l.', iva='12345670236', prog=64100.00, saldo=15600.00),
    ],
}


def el_foglio(wb, nome, tipo, es):
    cli = tipo == 'clienti'
    sog = 'cliente' if cli else 'fornitore'
    ws, U = carta(wb, nome, [5, 13, 36, 19, 18, 18, 11, 30],
                  'Elenco %s con i saldi' % tipo,
                  'Circolarizzazione clienti e fornitori · Da compilare a cura della società', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Compilato da', 'Ufficio amministrazione' if es else None, None, 1, 2, 3, 4),
    ], [
        ('Data di riferimento dei saldi', D(2026, 12, 31) if es else None, DATA, 5, 6, 7, 8),
        ('Saldo dei %s nel bilancio di verifica' % tipo, None, EURO, 5, 6, 7, 8),
    ], U)
    r0, n = 14, EL_RIGHE
    rf, rt = r0 + n - 1, r0 + n
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 8, [
        (1, 3, 'Totale dei saldi', '=$F$%d' % rt, EURO),
        (4, 4, '%s compilati' % tipo.capitalize(), '=COUNTA(%s)' % rng('C'), NUM0),
        (5, 5, 'Differenza con il bilancio di verifica', '=IF($G$6="","",$F$%d-$G$6)' % rt, EURO),
        (6, 6, 'Saldi di segno opposto (%s)' % ('avere' if cli else 'dare'), '=COUNTIF(%s,"<0")' % rng('F'), NUM0),
        (7, 8, 'Esito dei controlli',
         '=IF(D9=0,"in attesa dei dati",IF($G$6="","manca il saldo del bilancio di verifica",'
         'IF(ABS(E9)>=1,"da verificare: differenza con il bilancio",IF(F9>0,"ok: spiegare nelle note "'
         '&IF(F9=1,"il saldo","i "&F9&" saldi")&" di segno opposto","ok"))))', None),
    ])
    esito_box(ws, 'G9')
    legenda(ws, 11, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice %s' % sog, k='cod'),
        dict(t='Ragione sociale', k='rag'),
        dict(t='Partita IVA o codice fiscale', k='iva', al='center'),
        dict(t='Progressivo %s dell\'esercizio' % ('dare' if cli else 'avere'), k='prog', fmt=EURO),
        dict(t='Saldo alla data di riferimento\n(%s positivo)' % ('dare' if cli else 'avere'), k='saldo', fmt=EURO),
        dict(t='% sul totale dei saldi', tipo='calc', fmt=PERC,
             f=lambda r: '=IF(OR(F{0}="",$F${1}=0),"",F{0}/$F${1})'.format(r, rt)),
        dict(t='Note', k='note', wrap=True),
    ]
    for c in cols:
        if c.get('k') == 'iva':
            c['fmt'] = '@'
    intestazione_tabella(ws, r0 - 1, cols)
    righe_tabella(ws, r0, n, cols, es)
    riga_totale(ws, rt, 4, U, {'E': '=SUM(E%d:E%d)' % (r0, rf), 'F': '=SUM(F%d:F%d)' % (r0, rf)})
    if es:
        ws['G6'] = round(sum(x['saldo'] for x in es), 2)
    ws.freeze_panes = 'D%d' % r0
    ws.auto_filter.ref = 'A%d:H%d' % (r0 - 1, rf)
    stampa(ws, 'A1:H%d' % rt, titoli='%d:%d' % (r0 - 1, r0 - 1), piede='Elenco %s con i saldi' % tipo)
    nascondi_vuote(ws, r0, rf, es)


def elenco(file, tipo):
    cli = tipo == 'clienti'
    wb = nuovo()
    proprieta(wb, 'Elenco %s con i saldi' % tipo, 'Circolarizzazione clienti e fornitori · da compilare a cura della società')
    el_foglio(wb, 'Elenco %s' % tipo, tipo, None)
    el_foglio(wb, 'Esempio', tipo, EL_ES[tipo])
    istruzioni(wb, 'Istruzioni per la compilazione', 'Elenco %s con i saldi · a cura della società' % tipo, [
        ('h', 'A che cosa serve'),
        ('p', 'Con questo file la società comunica al revisore l\'elenco completo dei %s con il progressivo %s '
              'dell\'esercizio e il saldo alla data di riferimento, di norma la data di chiusura dell\'esercizio. Il '
              'revisore lo usa per scegliere i %s da circolarizzare e per quadrare i saldi con la contabilità.'
              % (tipo, 'dare' if cli else 'avere', tipo)),
        ('p', 'Si usa nella scheda «Circolarizzazione clienti e fornitori» di Strumenti di revisione, al passaggio 1, '
              'insieme all\'email di richiesta.'),
        ('h', 'Come si compila'),
        ('l', ['Nel foglio «Elenco %s» indicare la società, chi compila, la data di riferimento dei saldi e il saldo '
               'complessivo dei %s che risulta dal bilancio di verifica alla stessa data.' % (tipo, tipo),
               'Inserire un %s per riga, dalla prima riga e senza righe vuote in mezzo. Se l\'elenco si esporta dal '
               'gestionale, incollare solo i valori (Incolla speciale, Valori) nelle colonne gialle.' % ('cliente' if cli else 'fornitore'),
               'Il saldo va indicato con il segno: positivo se %s, negativo se di segno opposto (ad esempio %s).'
               % (('dare', 'acconti ricevuti o note di credito da emettere') if cli else
                  ('avere', 'anticipi pagati o note di credito da ricevere')),
               'Prima di inviare il file controllare il riquadro «Esito dei controlli»: il totale dei saldi deve '
               'coincidere con il bilancio di verifica. Le eventuali differenze vanno spiegate nelle note.'], 'num'),
        ('h', 'Le colonne della tabella'),
        ('tab', ['Colonna', 'Contenuto', 'Compilazione'], [
            ['Codice e ragione sociale', 'Codice del %s nel gestionale e denominazione completa.' % ('cliente' if cli else 'fornitore'), 'Da compilare'],
            ['Partita IVA o codice fiscale', 'Serve al revisore per individuare la controparte e il suo indirizzo PEC.', 'Da compilare'],
            ['Progressivo %s' % ('dare' if cli else 'avere'), 'Totale dei movimenti %s dell\'esercizio: %s.'
             % (('dare', 'misura il volume delle vendite') if cli else ('avere', 'misura il volume degli acquisti')), 'Da compilare'],
            ['Saldo', 'Saldo del conto alla data di riferimento, con il segno.', 'Da compilare'],
            ['% sul totale', 'Peso del saldo sul totale: aiuta il revisore a scegliere il campione.', 'Automatica'],
            ['Note', 'Precisazioni: saldi di segno opposto, contenziosi, partite in contestazione.', 'Da compilare'],
        ], [1, 2, 1]),
        ('h', 'Controlli automatici'),
        ('l', ['Totale dei saldi e numero dei %s compilati.' % tipo,
               'Differenza tra il totale e il saldo del bilancio di verifica (tollerati gli arrotondamenti sotto un euro).',
               'Numero dei saldi di segno opposto, da spiegare nelle note.']),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Se servono più righe'),
        ('p', 'La tabella ha %d righe. Se ne servono di più, inserirle all\'interno della tabella (non sotto il totale) e '
              'copiarvi la formula della colonna «%% sul totale» dalla riga sopra.' % EL_RIGHE),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra l\'elenco compilato con dati di fantasia, compreso un saldo di segno opposto. '
              'È solo un riferimento: va compilato il foglio «Elenco %s».' % tipo),
    ], 'Elenco %s · Istruzioni' % tipo)
    finisci(wb, file)


# =====================================================================
# 3. PEC di clienti e fornitori campionati
# =====================================================================

PEC_RIGHE = 220
PEC_ES = [
    dict(tipo='Cliente', cod='C0012', rag='Alfa Distribuzione S.r.l.', iva='01234560235', saldo=318250.40,
         pec='amministrazione@pec.alfadistribuzione.it'),
    dict(tipo='Cliente', cod='C0027', rag='Beta Retail S.p.A.', iva='02345670236', saldo=241900.00,
         pec='betaretail@legalmail.it'),
    dict(tipo='Cliente', cod='C0055', rag='Epsilon Trading S.r.l.', iva='05678900239', saldo=-2150.00, pec=None,
         note='PEC non trovata in INI-PEC: chiesta al cliente'),
    dict(tipo='Fornitore', cod='F0104', rag='Polimeri Italia S.p.A.', iva='07890120231', saldo=212400.00,
         pec='polimeriitalia@pec.it'),
    dict(tipo='Fornitore', cod='F0118', rag='Trasporti Veloci S.r.l.', iva='08901230232', saldo=48300.00,
         pec='trasportiveloci pec.it', note='indirizzo da correggere'),
    dict(tipo='Fornitore', cod='F0139', rag='Energia Più S.p.A.', iva='10123450234', saldo=26150.00,
         pec='energiapiu@pec.energiapiu.com'),
]


def pec_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [5, 12, 12, 34, 18, 16, 36, 16, 28],
                  'PEC di clienti e fornitori campionati',
                  'Circolarizzazione clienti e fornitori · Da completare a cura della società', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Data di riferimento dei saldi', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
    ], [
        ('Compilato da', 'Ufficio amministrazione' if es else None, None, 5, 6, 7, 7),
        ('Data di compilazione', D(2027, 1, 22) if es else None, DATA, 5, 6, 7, 7),
    ], U)
    r0, n = 14, PEC_RIGHE
    rf = r0 + n - 1
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 8, [
        (1, 3, 'Soggetti campionati', '=COUNTA(%s)' % rng('D'), NUM0),
        (4, 4, 'PEC inserite', '=COUNTA(%s)' % rng('G'), NUM0),
        (5, 5, 'PEC mancanti', '=COUNTIF(%s,"manca*")' % rng('H'), NUM0),
        (6, 6, 'Indirizzi da verificare', '=COUNTIF(%s,"da verificare*")' % rng('H'), NUM0),
        (7, 9, 'Esito dei controlli',
         '=IF(A9=0,"in attesa dei dati",IF(E9+F9>0,"da completare: "&(E9+F9)&IF(E9+F9=1," indirizzo mancante o da verificare"," indirizzi mancanti o da verificare"),"ok"))', None),
    ])
    esito_box(ws, 'G9')
    legenda(ws, 11, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Tipo', k='tipo', al='center'),
        dict(t='Codice', k='cod'),
        dict(t='Ragione sociale', k='rag'),
        dict(t='Partita IVA o codice fiscale', k='iva', al='center', fmt='@'),
        dict(t='Saldo alla data di riferimento', k='saldo', fmt=EURO),
        dict(t='Indirizzo PEC', k='pec'),
        dict(t='Controllo dell\'indirizzo', tipo='calc', al='center',
             f=lambda r: ('=IF(D{0}="","",IF(G{0}="","manca la PEC",IF(AND(ISNUMBER(FIND("@",G{0})),'
                          'ISERROR(FIND(" ",TRIM(G{0}))),ISNUMBER(FIND(".",MID(G{0},FIND("@",G{0})+2,200)))),'
                          '"ok","da verificare")))').format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, ['Cliente', 'Fornitore'], 'B%d:B%d' % (r0, rf), 'Tipo')
    esiti(ws, 'H%d:H%d' % (r0, rf), **ESITI_STD)
    ws.freeze_panes = 'E%d' % r0
    ws.auto_filter.ref = 'A%d:I%d' % (r0 - 1, rf)
    stampa(ws, 'A1:I%d' % rf, titoli='%d:%d' % (r0 - 1, r0 - 1), piede='PEC di clienti e fornitori campionati')
    nascondi_vuote(ws, r0, rf, es)


def pec(file):
    wb = nuovo()
    proprieta(wb, 'PEC di clienti e fornitori campionati', 'Circolarizzazione clienti e fornitori')
    pec_foglio(wb, 'PEC campionati', None)
    pec_foglio(wb, 'Esempio', PEC_ES)
    istruzioni(wb, 'Istruzioni per la compilazione', 'PEC di clienti e fornitori campionati', [
        ('h', 'A che cosa serve'),
        ('p', 'Il revisore elenca nel file i clienti e i fornitori estratti nel campione e lo invia alla società, che '
              'completa la colonna «Indirizzo PEC». Con gli indirizzi raccolti si preparano le lettere di '
              'circolarizzazione da inviare per PEC.'),
        ('p', 'Si usa nella scheda «Circolarizzazione clienti e fornitori» di Strumenti di revisione, al passaggio 4. '
              'Gli invii si fanno poi dalla sezione «Circolarizzazioni PEC» dell\'area riservata.'),
        ('h', 'Come si compila'),
        ('l', ['Il revisore compila l\'intestazione e, per ogni soggetto del campione, tipo, codice, ragione sociale, '
               'partita IVA e saldo alla data di riferimento.',
               'La società inserisce l\'indirizzo PEC di ciascun soggetto, verificandolo se possibile nell\'elenco '
               'pubblico INI-PEC o nel registro delle imprese.',
               'La colonna «Controllo dell\'indirizzo» segnala gli indirizzi mancanti e quelli scritti in modo non '
               'corretto (senza chiocciola, con spazi o senza dominio).',
               'Prima di restituire il file controllare il riquadro «Esito dei controlli»: le PEC mancanti vanno '
               'spiegate nelle note (ad esempio soggetto estero o privo di PEC).'], 'num'),
        ('h', 'Le colonne della tabella'),
        ('tab', ['Colonna', 'Contenuto', 'Compilazione'], [
            ['Tipo', 'Cliente o fornitore: si sceglie dall\'elenco.', 'Da compilare'],
            ['Codice, ragione sociale, partita IVA e saldo', 'Dati del campione, a cura del revisore.', 'Da compilare'],
            ['Indirizzo PEC', 'Indirizzo di posta elettronica certificata del soggetto, a cura della società.', 'Da compilare'],
            ['Controllo dell\'indirizzo', 'ok, manca la PEC oppure da verificare se l\'indirizzo non è scritto '
             'correttamente.', 'Automatica'],
            ['Note', 'Precisazioni della società o del revisore.', 'Da compilare'],
        ], [1, 2, 1]),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra sei soggetti: quattro con la PEC corretta, uno senza PEC e uno con un indirizzo '
              'scritto male, segnalati dal controllo automatico.'),
        ('spazio',),
        ('nota', 'Il controllo verifica solo che l\'indirizzo sia scritto correttamente, non che la casella esista: '
                 'l\'esito dell\'invio si legge nelle ricevute della sezione «Circolarizzazioni PEC».'),
    ], 'PEC dei campionati · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 4. Test dei segnali di crisi (art. 3, c. 4 e art. 25-novies CCII)
# =====================================================================

FORME = ['Impresa individuale', 'Società di persone', 'Altra società']
SC_PARAM = [  # (chiave, etichetta, valore, formato)
    ('ret', 'a) Retribuzioni: quota del monte retribuzioni mensile', 0.5, PERC),
    ('ban', 'c) Banche: quota minima sul totale delle esposizioni', 0.05, PERC),
    ('inps_p', 'd) INPS con dipendenti: quota dei contributi dell\'anno precedente', 0.3, PERC),
    ('inps_i', 'd) INPS con dipendenti: importo minimo', 15000, EURO0),
    ('inps_s', 'd) INPS senza dipendenti: importo minimo', 5000, EURO0),
    ('inail', 'd) INAIL: importo minimo', 5000, EURO0),
    ('iva_i', 'd) IVA: importo minimo', 5000, EURO0),
    ('iva_p', 'd) IVA: quota minima del volume d\'affari dell\'anno precedente', 0.1, PERC),
    ('iva_s', 'd) IVA: importo oltre il quale il segnale c\'è sempre', 20000, EURO0),
    ('ader_1', 'd) Agente della riscossione: imprese individuali', 100000, EURO0),
    ('ader_2', 'd) Agente della riscossione: società di persone', 200000, EURO0),
    ('ader_3', 'd) Agente della riscossione: altre società', 500000, EURO0),
]
SC_ES = dict(a=(18000, 60000), b=(210000, 180000), c=(12000, 800000), d1=(9000, 240000), d2=(0, None),
             d3=(4000, 3200000), d4=(0, None))
SC_NOTE_ES = dict(b='scaduto concentrato su due fornitori, con piano di rientro concordato a novembre')


def sc_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [7, 36, 27, 15, 27, 15, 11, 26, 16, 32, 28],
                  'Test dei segnali di crisi', 'Art. 3, c. 4 e art. 25-novies, c. 1 del Codice della crisi · Verifiche '
                  'periodiche trimestrali', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.r.l.' if es else None, None, 1, 2, 3, 4),
        ('Data di riferimento (fine del trimestre)', D(2026, 9, 30) if es else None, DATA, 1, 2, 3, 4),
        ('Forma giuridica', 'Altra società' if es else None, None, 1, 2, 3, 4),
        ('Lavoratori subordinati o parasubordinati', 'Sì' if es else None, None, 1, 2, 3, 4),
    ], [], U)
    firme(ws, 5, 8, 9, 10, 11, es, date=('20/10/2026', '24/10/2026'))
    lista(ws, FORME, 'C7:D7', 'Forma giuridica')
    lista(ws, ['Sì', 'No'], 'C8:D8')
    # soglie in fondo al foglio, riferite con indirizzi assoluti
    r0 = 15
    righe = ['a', 'b', 'c', 'd1', 'd2', 'd3', 'd4']
    rp0 = r0 + len(righe) + 12  # prima riga dei parametri
    P = {k: '$D$%d' % (rp0 + i) for i, (k, _, _, _) in enumerate(SC_PARAM)}
    kpi(ws, 10, [
        (1, 2, 'Segnali rilevati', '=COUNTIF($I$%d:$I$%d,"SEGNALE")' % (r0, r0 + 6), NUM0),
        (3, 4, 'Righe da completare', '=COUNTIF($I$%d:$I$%d,"da compilare")+COUNTIF($I$%d:$I$%d,"indicare*")'
         % (r0, r0 + 6, r0, r0 + 6), NUM0),
        (5, 8, 'Esito del test',
         '=IF(C11>0,"in attesa dei dati: "&C11&" righe da completare",IF(A11=0,"ok: nessun segnale di crisi",'
         '"da segnalare: "&A11&IF(A11=1," segnale"," segnali")&" di crisi"))', None),
        (9, 11, 'Fonte delle soglie', '="art. 3, c. 4 e art. 25-novies, c. 1 CCII (righe "&%d&"-"&%d&")"'
         % (rp0, rp0 + len(SC_PARAM) - 1), None),
    ])
    esito_box(ws, 'E11', 10)
    ws['I11'].font = font(9, False, GREY2)
    ws['I11'].alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    legenda(ws, 13, 1, U)
    teste = ['Rif.', 'Segnale (norma)', 'Dato 1', 'Importo 1', 'Dato 2', 'Importo 2', 'Indicatore', 'Soglia',
             'Esito', 'Documenti da acquisire', 'Note']
    intestazione_tabella(ws, r0 - 1, [dict(t=t) for t in teste], altezza=30)
    dip = '$C$8'
    forma = '$C$7'
    spec = {
        'a': dict(seg='Debiti per retribuzioni scaduti da almeno 30 giorni pari a oltre la metà dell\'ammontare '
                      'complessivo mensile delle retribuzioni (art. 3, c. 4, lett. a)',
                  d1='Retribuzioni scadute da almeno 30 giorni', d2='Ammontare complessivo mensile delle retribuzioni',
                  ind='=IF(OR(D{r}="",F{r}=""),"",IF(F{r}=0,"n.d.",D{r}/F{r}))', fmt=PERC,
                  sog='="oltre il "&FIXED({ret}*100,0)&"% del monte mensile"',
                  es='=IF(OR(D{r}="",F{r}=""),"da compilare",IF(AND(D{r}>0,D{r}>F{r}*{ret}),"SEGNALE","nessun segnale"))',
                  doc='Libro unico del lavoro, prospetto delle retribuzioni maturate e pagate, estratti conto dei '
                      'pagamenti degli stipendi.'),
        'b': dict(seg='Debiti verso fornitori scaduti da almeno 90 giorni di ammontare superiore a quello dei debiti '
                      'non scaduti (art. 3, c. 4, lett. b)',
                  d1='Debiti verso fornitori scaduti da almeno 90 giorni', d2='Debiti verso fornitori non scaduti',
                  ind='=IF(OR(D{r}="",F{r}=""),"",IF(F{r}=0,"n.d.",D{r}/F{r}))', fmt='0.00" volte";[Red]-0.00" volte";"-"',
                  sog='scaduto oltre 90 giorni maggiore del non scaduto',
                  es='=IF(OR(D{r}="",F{r}=""),"da compilare",IF(D{r}>F{r},"SEGNALE","nessun segnale"))',
                  doc='Scadenzario fornitori (aging) alla data di riferimento, quadrato con la contabilità.'),
        'c': dict(seg='Esposizioni verso banche e intermediari scadute da più di 60 giorni o oltre il fido da almeno '
                      '60 giorni, se almeno il 5% del totale delle esposizioni (art. 3, c. 4, lett. c)',
                  d1='Esposizioni scadute o sconfinate da oltre 60 giorni', d2='Totale delle esposizioni verso banche e '
                  'intermediari',
                  ind='=IF(OR(D{r}="",F{r}=""),"",IF(F{r}=0,"n.d.",D{r}/F{r}))', fmt=PERC,
                  sog='="almeno il "&FIXED({ban}*100,0)&"% delle esposizioni"',
                  es='=IF(OR(D{r}="",F{r}=""),"da compilare",IF(AND(D{r}>0,D{r}>=F{r}*{ban}),"SEGNALE","nessun segnale"))',
                  doc='Centrale dei rischi della Banca d\'Italia, estratti conto e comunicazioni delle banche, contratti '
                      'di affidamento.'),
        'd1': dict(seg='INPS: contributi versati con ritardo di oltre 90 giorni (art. 25-novies, c. 1, lett. a)',
                   d1='Contributi non versati da oltre 90 giorni', d2='Contributi dovuti nell\'anno precedente',
                   ind='=IF(OR(D{r}="",F{r}=""),"",IF(F{r}=0,"n.d.",D{r}/F{r}))', fmt=PERC,
                   sog='=IF({dip}="No","oltre "&FIXED({inps_s},0)&" € (senza dipendenti)","oltre il "&FIXED({inps_p}*100,0)'
                       '&"% dei contributi dell\'anno precedente e oltre "&FIXED({inps_i},0)&" €")',
                   es='=IF(D{r}="","da compilare",IF({dip}="","indicare se ci sono dipendenti",IF({dip}="Sì",IF(F{r}="",'
                      '"da compilare",IF(AND(D{r}>F{r}*{inps_p},D{r}>{inps_i}),"SEGNALE","nessun segnale")),'
                      'IF(D{r}>{inps_s},"SEGNALE","nessun segnale"))))',
                   doc='Estratto conto contributivo INPS, DURC, F24 dei contributi, denunce UniEmens.'),
        'd2': dict(seg='INAIL: premi assicurativi scaduti da oltre 90 giorni e non versati (art. 25-novies, c. 1, lett. b)',
                   d1='Premi INAIL scaduti da oltre 90 giorni', d2=None,
                   ind=None, fmt=None, sog='="oltre "&FIXED({inail},0)&" €"',
                   es='=IF(D{r}="","da compilare",IF(D{r}>{inail},"SEGNALE","nessun segnale"))',
                   doc='Autoliquidazione INAIL, DURC, F24 dei premi.'),
        'd3': dict(seg='IVA: debito scaduto e non versato risultante dalle comunicazioni delle liquidazioni periodiche '
                       '(art. 25-novies, c. 1, lett. c)',
                   d1='Debito IVA scaduto e non versato (LIPE)', d2='Volume d\'affari della dichiarazione IVA dell\'anno '
                   'precedente',
                   ind='=IF(OR(D{r}="",F{r}=""),"",IF(F{r}=0,"n.d.",D{r}/F{r}))', fmt=PERC,
                   sog='="oltre "&FIXED({iva_i},0)&" € e almeno il "&FIXED({iva_p}*100,0)&"% del volume d\'affari; '
                       'sempre oltre "&FIXED({iva_s},0)&" €"',
                   es='=IF(D{r}="","da compilare",IF(D{r}>{iva_s},"SEGNALE",IF(F{r}="","da compilare",'
                      'IF(AND(D{r}>{iva_i},D{r}>=F{r}*{iva_p}),"SEGNALE","nessun segnale"))))',
                   doc='Comunicazioni LIPE con ricevute, F24 dell\'IVA, dichiarazione IVA dell\'anno precedente.'),
        'd4': dict(seg='Agente della riscossione: carichi affidati, autodichiarati o definitivamente accertati, scaduti '
                       'da oltre 90 giorni (art. 25-novies, c. 1, lett. d)',
                   d1='Carichi scaduti da oltre 90 giorni', d2='Soglia per la forma giuridica (automatica)',
                   ind=None, fmt=None, sog='oltre la soglia della forma giuridica',
                   es='=IF(D{r}="","da compilare",IF(F{r}="","indicare la forma giuridica",IF(D{r}>F{r},"SEGNALE",'
                      '"nessun segnale")))',
                   doc='Prospetto della situazione debitoria presso l\'agente della riscossione (estratto di ruolo).'),
    }
    for i, k in enumerate(righe):
        r = r0 + i
        s = spec[k]
        sub = dict(P, r=r, dip=dip)
        cella(ws, r, 1, k, font(9, True, NAVY), bg=F_CALC, al=Alignment(horizontal='center', vertical='center'), bordo=True)
        cella(ws, r, 2, s['seg'], font(9), al=Alignment(horizontal='justify', vertical='center', wrap_text=True), bordo=True)
        cella(ws, r, 3, s['d1'], font(9, False, GREY2), al=Alignment(vertical='center', wrap_text=True), bordo=True)
        v1, v2 = (SC_ES[k] if es else (None, None))
        cella(ws, r, 4, v1, font(9, False, C_INPUT), fmt=EURO0, bg=F_INPUT, al=Alignment(vertical='center'), bordo=True)
        if k == 'd4':
            cella(ws, r, 5, s['d2'], font(9, False, GREY2), al=Alignment(vertical='center', wrap_text=True), bordo=True)
            cella(ws, r, 6, '=IF({f}="{a}",{ader_1},IF({f}="{b}",{ader_2},IF({f}="{c}",{ader_3},"")))'.format(
                f=forma, a=FORME[0], b=FORME[1], c=FORME[2], **P), font(9), fmt=EURO0, bg=F_CALC,
                al=Alignment(vertical='center'), bordo=True)
        elif s['d2']:
            cella(ws, r, 5, s['d2'], font(9, False, GREY2), al=Alignment(vertical='center', wrap_text=True), bordo=True)
            cella(ws, r, 6, v2, font(9, False, C_INPUT), fmt=EURO0, bg=F_INPUT, al=Alignment(vertical='center'), bordo=True)
        else:
            for c in (5, 6):
                cella(ws, r, c, None, bg=F_CALC, bordo=True)
        if s['ind']:
            cella(ws, r, 7, s['ind'].format(**sub), font(9), fmt=s['fmt'], bg=F_CALC,
                  al=Alignment(horizontal='right', vertical='center'), bordo=True)
        else:
            cella(ws, r, 7, None, bg=F_CALC, bordo=True)
        cella(ws, r, 8, s['sog'].format(**sub) if s['sog'].startswith('=') else s['sog'], font(8, False, GREY2), bg=F_CALC,
              al=Alignment(vertical='center', wrap_text=True), bordo=True)
        cella(ws, r, 9, s['es'].format(**sub), font(9, True), bg=F_CALC,
              al=Alignment(horizontal='center', vertical='center', wrap_text=True), bordo=True)
        cella(ws, r, 10, s['doc'], font(8, False, GREY2), al=Alignment(horizontal='justify', vertical='center', wrap_text=True),
              bordo=True)
        cella(ws, r, 11, (SC_NOTE_ES.get(k) if es else None), font(9, False, C_INPUT), bg=F_INPUT,
              al=Alignment(vertical='center', wrap_text=True), bordo=True)
        ws.row_dimensions[r].height = 62
    esiti(ws, 'I%d:I%d' % (r0, r0 + 6), ok=('nessun',), ko=('SEGNALE',), warn=('da compilare', 'indicare'))
    # conclusioni
    r = r0 + len(righe) + 1
    sezione(ws, r, 1, U, 'Conclusioni')
    auto = ('=IF($C$11>0,"Il riepilogo automatico compare quando tutte le righe sono compilate.",'
            'IF($A$11=0,"Alla data di riferimento non emergono segnali di crisi ai sensi dell\'art. 3, c. 4 CCII.",'
            '"Alla data di riferimento "&IF($A$11=1,"emerge 1 segnale","emergono "&$A$11&" segnali")&" di crisi ai sensi dell\'art. 3, '
            'c. 4 CCII: righe "&IF($I$%d="SEGNALE","a ","")&IF($I$%d="SEGNALE","b ","")&IF($I$%d="SEGNALE","c ","")'
            '&IF($I$%d="SEGNALE","d1 ","")&IF($I$%d="SEGNALE","d2 ","")&IF($I$%d="SEGNALE","d3 ","")'
            '&IF($I$%d="SEGNALE","d4","")&"."))' % tuple(range(r0, r0 + 7)))
    paragrafo(ws, r + 1, 1, U, auto, bg=F_CALC, bordo=True, minimo=30)
    ws.cell(row=r + 1, column=1).font = font(10, True, NAVY)
    concl = ('Il segnale sui debiti verso fornitori deriva da due posizioni con piano di rientro concordato a novembre: '
             'ne abbiamo discusso con l\'organo amministrativo, che ha illustrato le previsioni di cassa del quarto '
             'trimestre. Monitoreremo il rispetto del piano nella prossima verifica periodica e ne valuteremo gli effetti '
             'sulla continuità aziendale.') if es else (
             'Per ogni segnale rilevato descrivere le cause, gli approfondimenti svolti, il confronto con l\'organo '
             'amministrativo e di controllo e le valutazioni sulla continuità aziendale.')
    paragrafo(ws, r + 2, 1, U, concl, color=C_INPUT, bg=F_INPUT, bordo=True, minimo=45)
    # soglie
    sezione(ws, rp0 - 2, 1, U, 'Soglie di legge usate dal test')
    paragrafo(ws, rp0 - 1, 1, U, 'Valori dell\'art. 3, c. 4 e dell\'art. 25-novies, c. 1 del Codice della crisi (D.Lgs. '
              '14/2019) nel testo in vigore a dicembre 2026. Se la norma cambia, aggiornare qui le soglie: il test le '
              'riprende in automatico.', size=9, color=GREY2)
    for i, (k, et, v, fmt) in enumerate(SC_PARAM):
        rr = rp0 + i
        unisci(ws, rr, 1, 3)
        cella(ws, rr, 1, et, font(9, False, GREY2), al=Alignment(vertical='center', indent=1), bordo=True)
        stile_area(ws, rr, 1, 3)
        cella(ws, rr, 4, v, font(9, False, C_INPUT), fmt=fmt, bg=F_INPUT, al=Alignment(horizontal='right'), bordo=True)
        ws.row_dimensions[rr].height = 15
    ws.row_breaks.append(Break(id=rp0 - 3))
    stampa(ws, 'A1:K%d' % (rp0 + len(SC_PARAM) - 1), piede='Test dei segnali di crisi')
    ws.freeze_panes = 'A%d' % r0


def segnali_crisi(file):
    wb = nuovo()
    proprieta(wb, 'Test dei segnali di crisi', 'Art. 3, c. 4 e art. 25-novies CCII · verifiche periodiche')
    sc_foglio(wb, 'Test', None)
    sc_foglio(wb, 'Esempio', True)
    istruzioni(wb, 'Istruzioni · Test dei segnali di crisi', 'Art. 3, c. 4 e art. 25-novies, c. 1 del Codice della crisi', [
        ('h', 'A che cosa serve'),
        ('p', 'Il test verifica, alla fine di ogni trimestre, i segnali di crisi previsti dall\'art. 3, comma 4, del Codice '
              'della crisi d\'impresa e dell\'insolvenza: debiti per retribuzioni, debiti verso fornitori, esposizioni '
              'verso banche e intermediari e debiti verso i creditori pubblici qualificati dell\'art. 25-novies, comma 1 '
              '(INPS, INAIL, Agenzia delle entrate e agente della riscossione).'),
        ('p', 'Si usa nella scheda «Verifiche periodiche trimestrali» di Strumenti di revisione, nel blocco sull\'analisi '
              'delle situazioni di crisi in corso di esercizio (principio SA Italia 250B).'),
        ('h', 'Come si compila'),
        ('l', ['Compilare l\'intestazione: società, data di riferimento (fine del trimestre), forma giuridica e presenza '
               'di lavoratori subordinati o parasubordinati. Gli ultimi due dati cambiano le soglie INPS e dell\'agente '
               'della riscossione.',
               'Per ogni riga inserire gli importi alla data di riferimento nelle celle gialle «Importo 1» e «Importo 2», '
               'tratti dai documenti indicati nella colonna «Documenti da acquisire».',
               'Indicatore, soglia ed esito si calcolano da soli: «SEGNALE» in rosso quando la soglia è superata, '
               '«nessun segnale» in verde, «da compilare» finché mancano i dati.',
               'Se un dato è pari a zero scrivere 0: una cella vuota lascia la riga «da compilare».',
               'Nelle conclusioni la prima riga si compila in automatico; sotto descrivere cause, approfondimenti, '
               'confronto con gli organi sociali e valutazioni sulla continuità aziendale.',
               'Compilare «Preparato da» e «Rivisto da» con nome e data e allegare il test alla carta di lavoro delle '
               'verifiche periodiche.'], 'num'),
        ('h', 'Le soglie'),
        ('tab', ['Rif.', 'Quando c\'è il segnale'], [
            ['a', 'Retribuzioni scadute da almeno 30 giorni superiori alla metà del monte retribuzioni mensile.'],
            ['b', 'Debiti verso fornitori scaduti da almeno 90 giorni superiori ai debiti non scaduti.'],
            ['c', 'Esposizioni verso banche e intermediari scadute da più di 60 giorni o oltre il fido da almeno 60 giorni, '
                  'pari ad almeno il 5% del totale delle esposizioni.'],
            ['d1', 'INPS: con lavoratori dipendenti, contributi non versati da oltre 90 giorni superiori al 30% di quelli '
                   'dovuti nell\'anno precedente e, insieme, a 15.000 euro; senza dipendenti, superiori a 5.000 euro.'],
            ['d2', 'INAIL: premi scaduti da oltre 90 giorni e non versati superiori a 5.000 euro.'],
            ['d3', 'IVA: debito scaduto e non versato superiore a 5.000 euro e pari ad almeno il 10% del volume '
                   'd\'affari dell\'anno precedente; sopra 20.000 euro il segnale c\'è comunque.'],
            ['d4', 'Agente della riscossione: carichi scaduti da oltre 90 giorni superiori a 100.000 euro per le imprese '
                   'individuali, 200.000 euro per le società di persone, 500.000 euro per le altre società.'],
        ], [1, 3]),
        ('nota', 'Le soglie sono nella tabella in fondo al foglio «Test» e si possono aggiornare se la norma cambia. Il '
                 'vecchio foglio indicava per l\'INPS «30% oppure 15.000 euro»: la norma richiede che le due condizioni '
                 'ricorrano insieme, come ora calcola il test.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra il test di una società di capitali con dipendenti al 30 settembre: i debiti '
              'verso fornitori scaduti da almeno 90 giorni (210.000 euro) superano quelli non scaduti (180.000 euro) e '
              'il test segnala la riga b; le altre righe sono sotto soglia.'),
    ], 'Test dei segnali di crisi · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 5. Test overall del fondo ammortamento
# =====================================================================

TO_RIGHE = 12
TO_ES = [
    dict(cl='FAB', des='Fabbricati industriali', al=0.03, fi=240000, amm=36000, ut=0, alt=0, reg=276000, bv=276000,
         ci=1200000, cf=1200000, ia=0),
    dict(cl='IMP', des='Impianti e macchinari', al=0.10, fi=410000, amm=61500, ut=22000, alt=0, reg=449500, bv=449500,
         ci=640000, cf=650000, ia=30000),
    dict(cl='ATT', des='Attrezzature industriali', al=0.25, fi=52000, amm=14200, ut=0, alt=0, reg=66200, bv=66200,
         ci=70000, cf=78000, ia=18000),
    dict(cl='MEL', des='Macchine elettroniche d\'ufficio', al=0.20, fi=38000, amm=9900, ut=4500, alt=0, reg=43400, bv=43400,
         ci=60000, cf=66000, ia=12000),
    dict(cl='AUT', des='Autovetture', al=0.25, fi=30000, amm=12500, ut=0, alt=0, reg=42500, bv=42500,
         ci=50000, cf=50000, ia=0),
    dict(cl='MOB', des='Mobili e arredi', al=0.12, fi=20000, amm=6900, ut=0, alt=0, reg=26900, bv=26900,
         ci=22000, cf=26000, ia=0, note='acquisti di dicembre ammortizzati per l\'intero anno: approfondire nel test di '
                                       'ricalcolo'),
]


def to_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [5, 11, 27, 9, 14, 14, 14, 13, 15, 15, 12, 15, 12, 16, 28],
                  'Test overall del fondo ammortamento', 'Verifica cespiti · Quadratura del fondo e ragionevolezza degli '
                  'ammortamenti per classe', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
    ], [
        ('Errore trascurabile', 2500 if es else None, EURO0, 6, 7, 8, 9),
        ('Scostamento accettabile nel test overall', 2500 if es else None, EURO0, 6, 7, 8, 9),
    ], U)
    firme(ws, 5, 11, 12, 13, 15, es, date=('12/02/2027', '20/02/2027'))
    ET, SA = '$H$5', '$H$6'
    ra0 = 15
    raf, rat = ra0 + TO_RIGHE - 1, ra0 + TO_RIGHE
    rb0 = rat + 4
    rbf, rbt = rb0 + TO_RIGHE - 1, rb0 + TO_RIGHE
    kpi(ws, 8, [
        (1, 3, 'Classi esaminate', '=COUNTA($B$%d:$B$%d)' % (ra0, raf), NUM0),
        (4, 5, 'Differenze di quadratura oltre l\'errore trascurabile', '=COUNTIF($N$%d:$N$%d,"da verificare*")' % (ra0, raf), NUM0),
        (6, 7, 'Ammortamenti contabilizzati', '=$J$%d' % rbt, EURO0),
        (8, 9, 'Ammortamenti attesi (test overall)', '=$I$%d' % rbt, EURO0),
        (10, 11, 'Differenza complessiva', '=IF(H9="","",F9-H9)', EURO0),
        (12, 15, 'Esito complessivo',
         '=IF(A9=0,"in attesa dei dati",IF(OR({et}="",{sa}=""),"manca l\'errore trascurabile o lo scostamento accettabile",'
         'IF(D9+COUNTIF($N${b0}:$N${bf},"da approfondire*")>0,"da verificare: "'
         '&IF(D9>0,D9&IF(D9=1," differenza"," differenze")&" di quadratura","")'
         '&IF(AND(D9>0,COUNTIF($N${b0}:$N${bf},"da approfondire*")>0),", ","")'
         '&IF(COUNTIF($N${b0}:$N${bf},"da approfondire*")>0,COUNTIF($N${b0}:$N${bf},"da approfondire*")'
         '&IF(COUNTIF($N${b0}:$N${bf},"da approfondire*")=1," classe"," classi")&" da approfondire",""),"ok")))'
         .format(et=ET, sa=SA, b0=rb0, bf=rbf), None),
    ])
    esito_box(ws, 'L9')
    legenda(ws, 11, 1, U)
    # tabella A: quadratura del fondo
    sezione(ws, ra0 - 3, 1, U, 'A. Quadratura del fondo ammortamento per classe')
    ws.row_dimensions[ra0 - 2].height = 6
    cols_a = [
        dict(t='N.', tipo='n'),
        dict(t='Classe', k='cl', al='center'),
        dict(t='Descrizione', k='des'),
        dict(t='Aliquota', k='al', fmt=PERC),
        dict(t='Fondo iniziale (A)', k='fi', fmt=EURO0),
        dict(t='Ammortamenti dell\'esercizio (B)', k='amm', fmt=EURO0),
        dict(t='Utilizzi per vendite e dismissioni (C)', k='ut', fmt=EURO0),
        dict(t='Altre variazioni ± (D)', k='alt', fmt=EURO0),
        dict(t='Fondo finale ricalcolato\nA + B - C + D', tipo='calc', fmt=EURO0,
             f=lambda r: '=IF(B{0}="","",N(E{0})+N(F{0})-N(G{0})+N(H{0}))'.format(r)),
        dict(t='Fondo finale dal registro cespiti', k='reg', fmt=EURO0),
        dict(t='Differenza con il registro', tipo='calc', fmt=EURO0,
             f=lambda r: '=IF(OR(I{0}="",J{0}=""),"",J{0}-I{0})'.format(r)),
        dict(t='Fondo dal bilancio di verifica', k='bv', fmt=EURO0),
        dict(t='Differenza con il bilancio', tipo='calc', fmt=EURO0,
             f=lambda r: '=IF(OR(J{0}="",L{0}=""),"",L{0}-J{0})'.format(r)),
        dict(t='Esito', tipo='calc', al='center', wrap=True,
             f=lambda r: ('=IF(B{0}="","",IF(OR(J{0}="",L{0}=""),"da completare",IF(OR(ABS(K{0})>{et},ABS(M{0})>{et}),'
                          '"da verificare",IF(OR(ABS(K{0})>=1,ABS(M{0})>=1),"differenza trascurabile","ok"))))').format(r, et=ET)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, ra0 - 1, cols_a, altezza=44)
    righe_tabella(ws, ra0, TO_RIGHE, cols_a, es)
    riga_totale(ws, rat, 4, U, {c: '=SUM(%s%d:%s%d)' % (c, ra0, c, raf) for c in 'EFGHIJKLM'}, fmt=EURO0)
    esiti(ws, 'N%d:N%d' % (ra0, raf), **ESITI_STD)
    diverso_da_zero(ws, 'K%d:K%d' % (ra0, rat), 0.99)
    diverso_da_zero(ws, 'M%d:M%d' % (ra0, rat), 0.99)
    # tabella B: test overall
    sezione(ws, rb0 - 3, 1, U, 'B. Ragionevolezza degli ammortamenti (test overall)')
    ws.row_dimensions[rb0 - 2].height = 6
    cols_b = [
        dict(t='N.', tipo='n'),
        dict(t='Classe', tipo='calc', al='center', f=lambda r: '=IF(B{0}="","",B{0})'.format(r - rb0 + ra0)),
        dict(t='Descrizione', tipo='calc', al='left', f=lambda r: '=IF(C{0}="","",C{0})'.format(r - rb0 + ra0)),
        dict(t='Aliquota', tipo='calc', fmt=PERC, f=lambda r: '=IF(D{0}="","",D{0})'.format(r - rb0 + ra0)),
        dict(t='Costo storico iniziale', k='ci', fmt=EURO0),
        dict(t='Costo storico finale', k='cf', fmt=EURO0),
        dict(t='di cui beni interamente ammortizzati', k='ia', fmt=EURO0),
        dict(t='Base media ammortizzabile', tipo='calc', fmt=EURO0,
             f=lambda r: '=IF(OR(E{0}="",F{0}=""),"",MAX(0,(E{0}+F{0})/2-N(G{0})))'.format(r)),
        dict(t='Ammortamento atteso', tipo='calc', fmt=EURO0,
             f=lambda r: '=IF(OR(H{0}="",D{0}=""),"",H{0}*D{0})'.format(r)),
        dict(t='Ammortamento contabilizzato (B)', tipo='calc', fmt=EURO0,
             f=lambda r: '=IF(F{0}="","",F{0})'.format(r - rb0 + ra0)),
        dict(t='Differenza', tipo='calc', fmt=EURO0,
             f=lambda r: '=IF(OR(I{0}="",J{0}=""),"",J{0}-I{0})'.format(r)),
        dict(t='Differenza %', tipo='calc', fmt=PERC,
             f=lambda r: '=IF(OR(K{0}="",N(I{0})=0),"",K{0}/I{0})'.format(r)),
        dict(t='Aliquota implicita', tipo='calc', fmt=PERC,
             f=lambda r: '=IF(OR(J{0}="",N(H{0})=0),"",J{0}/H{0})'.format(r)),
        dict(t='Esito', tipo='calc', al='center', wrap=True,
             f=lambda r: ('=IF(I{0}="","",IF(J{0}="","da completare",IF(ABS(K{0})>{sa},"da approfondire","ok")))').format(r, sa=SA)),
        dict(t='Note', k='nb', wrap=True),
    ]
    intestazione_tabella(ws, rb0 - 1, cols_b, altezza=44)
    righe_tabella(ws, rb0, TO_RIGHE, cols_b, es)
    riga_totale(ws, rbt, 4, U, {c: '=SUM(%s%d:%s%d)' % (c, rb0, c, rbf) for c in 'EFGHIJK'}, fmt=EURO0)
    esiti(ws, 'N%d:N%d' % (rb0, rbf), **ESITI_STD)
    diverso_da_zero(ws, 'K%d:K%d' % (rb0, rbt), 0.99)
    if es:
        for i, x in enumerate(es):
            if x.get('note'):
                ws.cell(row=ra0 + i, column=15).value = None
                ws.cell(row=rb0 + i, column=15).value = x['note']
                ws.row_dimensions[rb0 + i].height = altezza_testo(x['note'], 28, 9)
        for r in list(range(ra0 + len(es), raf + 1)) + list(range(rb0 + len(es), rbf + 1)):
            ws.row_dimensions[r].hidden = True
    r = rbt + 2
    sezione(ws, r, 1, U, 'Conclusioni')
    concl = ('Il fondo ammortamento quadra con il registro dei cespiti e con il bilancio di verifica per tutte le classi. '
             'Gli ammortamenti contabilizzati sono coerenti con quelli attesi, tranne per la classe «Mobili e arredi» '
             '(differenza di 4.020 euro, sopra lo scostamento accettabile): approfondita nel test di ricalcolo delle '
             'quote, dove è emerso che gli acquisti di dicembre sono stati ammortizzati per l\'intero anno.') if es else (
             'Descrivere l\'esito della quadratura e del test overall e gli approfondimenti svolti sulle classi con '
             'differenze.')
    paragrafo(ws, r + 1, 1, U, concl, color=C_INPUT, bg=F_INPUT, bordo=True, minimo=40)
    stampa(ws, 'A1:O%d' % (r + 1), piede='Test overall del fondo ammortamento')


def test_overall(file):
    wb = nuovo()
    proprieta(wb, 'Test overall del fondo ammortamento', 'Verifica cespiti · carta di lavoro del revisore')
    to_foglio(wb, 'Carta di lavoro', None)
    to_foglio(wb, 'Esempio', TO_ES)
    istruzioni(wb, 'Istruzioni · Test overall del fondo ammortamento', 'Verifica cespiti · passaggio 5', [
        ('h', 'A che cosa serve'),
        ('p', 'La carta verifica il fondo ammortamento classe per classe in due modi. La tabella A ricostruisce il fondo '
              'finale partendo da quello iniziale (fondo iniziale più ammortamenti, meno utilizzi per vendite e '
              'dismissioni, più o meno altre variazioni) e lo confronta con il registro dei cespiti e con il bilancio di '
              'verifica. La tabella B stima l\'ammortamento atteso moltiplicando la base media ammortizzabile per '
              'l\'aliquota e lo confronta con quello contabilizzato.'),
        ('p', 'Si usa nella scheda «Check list verifica cespiti» di Strumenti di revisione, al passaggio 5. Le classi con '
              'differenze si approfondiscono nel test di ricalcolo delle quote (passaggio 6).'),
        ('h', 'Come si compila'),
        ('l', ['Compilare l\'intestazione: società, data di chiusura, errore trascurabile tratto dalla pianificazione e '
               'scostamento accettabile per il test overall (di norma non superiore all\'errore trascurabile).',
               'Nella tabella A inserire una classe di cespiti per riga con aliquota, fondo iniziale, ammortamenti '
               'dell\'esercizio, utilizzi del fondo per vendite e dismissioni, altre variazioni con il segno, fondo finale '
               'del registro dei cespiti e fondo del bilancio di verifica.',
               'Nella tabella B, sulla stessa riga della classe, inserire il costo storico iniziale e finale e il costo dei '
               'beni già interamente ammortizzati, che non generano più ammortamenti. Classe, aliquota e ammortamento '
               'contabilizzato si riprendono dalla tabella A.',
               'Le classi con esito «da verificare» o «da approfondire» vanno spiegate nelle note e approfondite.',
               'Completare le conclusioni e le firme e allegare la carta in Revisoft.'], 'num'),
        ('h', 'Come si leggono i risultati'),
        ('tab', ['Colonna', 'Significato', 'Compilazione'], [
            ['Fondo finale ricalcolato', 'A + B - C + D: le dismissioni riducono il fondo. Il vecchio foglio le sommava.', 'Automatica'],
            ['Differenze con registro e bilancio', 'Devono essere zero: in rosso se superano un euro.', 'Automatica'],
            ['Esito della tabella A', 'ok, differenza trascurabile (entro l\'errore trascurabile) oppure da verificare.', 'Automatica'],
            ['Base media ammortizzabile', 'Media tra costo iniziale e finale, meno i beni interamente ammortizzati.', 'Automatica'],
            ['Ammortamento atteso', 'Base media per aliquota: approssima l\'effetto degli acquisti e delle vendite '
             'dell\'anno, ammortizzati in media per metà esercizio.', 'Automatica'],
            ['Aliquota implicita', 'Ammortamento contabilizzato diviso la base media: va confrontata con l\'aliquota '
             'della classe.', 'Automatica'],
            ['Esito della tabella B', 'ok se la differenza rientra nello scostamento accettabile, altrimenti da '
             'approfondire.', 'Automatica'],
        ], [1, 2, 1]),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» riporta sei classi di cespiti: il fondo quadra ovunque, mentre per «Mobili e arredi» '
              'l\'ammortamento contabilizzato supera quello atteso di oltre lo scostamento accettabile e la classe va '
              'approfondita.'),
    ], 'Test overall · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 6. Test di ricalcolo delle quote di ammortamento
# =====================================================================

RQ_RIGHE = 30
RQ_ES = [
    dict(cl='IMP', des='Linea di confezionamento', dt=D(2020, 5, 2), co=120000, vr=0, fi=66000, al=0.10, me=12, rid='No', qc=12000),
    dict(cl='ATT', des='Stampi per iniezione', dt=D(2026, 3, 17), co=48000, vr=0, fi=0, al=0.25, me=12, rid='Sì', qc=6000),
    dict(cl='MEL', des='Server e sistema di archiviazione', dt=D(2024, 7, 3), co=18500, vr=0, fi=5550, al=0.20, me=12, rid='No', qc=3700),
    dict(cl='AUT', des='Autovettura aziendale', dt=D(2023, 2, 1), co=42000, vr=0, fi=26250, al=0.25, me=12, rid='No', qc=10500),
    dict(cl='MOB', des='Arredi uffici amministrativi', dt=D(2026, 12, 10), co=9600, vr=0, fi=0, al=0.12, me=12, rid='Sì', qc=1152,
         note='entrato in funzione a dicembre e ammortizzato per l\'intero anno anziché a metà: chiesta la rettifica'),
    dict(cl='FAB', des='Capannone di via Roma (al netto del terreno)', dt=D(2011, 1, 4), co=900000, vr=0, fi=405000, al=0.03,
         me=12, rid='No', qc=27000),
    dict(cl='IMP', des='Impianto elettrico', dt=D(2013, 6, 1), co=30000, vr=0, fi=30000, al=0.10, me=12, rid='No', qc=0,
         note='bene interamente ammortizzato'),
]


def rq_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [5, 9, 30, 13, 14, 13, 14, 9, 10, 11, 14, 14, 13, 18, 30],
                  'Test di ricalcolo delle quote di ammortamento', 'Verifica cespiti · Ricalcolo bene per bene dei '
                  'cespiti campionati', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio chiuso al', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
    ], [
        ('Errore trascurabile', 2500 if es else None, EURO0, 5, 6, 7, 8),
        ('Ammortamenti dell\'esercizio da conto economico (B.10.a + B.10.b)', 121000 if es else None, EURO0, 5, 6, 7, 8),
    ], U)
    firme(ws, 5, 11, 12, 13, 15, es, date=('13/02/2027', '20/02/2027'))
    FINE, ET, CE = '$C$6', '$G$5', '$G$6'
    r0, n = 14, RQ_RIGHE
    rf, rt = r0 + n - 1, r0 + n
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 8, [
        (1, 3, 'Beni esaminati', '=COUNTA(%s)' % rng('C'), NUM0),
        (4, 5, 'Quote contabilizzate', '=$L$%d' % rt, EURO0),
        (6, 7, 'Copertura sugli ammortamenti', '=IF(OR({0}="",N({0})=0),"",$L${1}/{0})'.format(CE, rt), PERC),
        (8, 9, 'Differenza complessiva', '=$M$%d' % rt, EURO0),
        (10, 11, 'Beni da verificare', '=COUNTIF(%s,"da verificare*")+COUNTIF(%s,"verificare*")' % (rng('N'), rng('N')), NUM0),
        (12, 15, 'Esito complessivo',
         '=IF(A9=0,"in attesa dei dati",IF({et}="","manca l\'errore trascurabile",IF(ABS(H9)>{et},'
         '"da segnalare: differenza complessiva sopra l\'errore trascurabile",IF(J9>0,"verificare i beni segnalati",'
         '"ok"))))'.format(et=ET), None),
    ])
    esito_box(ws, 'L9')
    legenda(ws, 11, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Classe', k='cl', al='center'),
        dict(t='Descrizione del bene', k='des', wrap=True),
        dict(t='Data di entrata in funzione', k='dt', fmt=DATA, al='center'),
        dict(t='Costo storico', k='co', fmt=EURO0),
        dict(t='Valore residuo di realizzo', k='vr', fmt=EURO0),
        dict(t='Fondo all\'inizio dell\'esercizio', k='fi', fmt=EURO0),
        dict(t='Aliquota', k='al', fmt=PERC),
        dict(t='Mesi di utilizzo nell\'esercizio', k='me', fmt=NUM0, al='center'),
        dict(t='Riduzione a metà nel primo anno', k='rid', al='center'),
        dict(t='Quota ricalcolata', tipo='calc', fmt=EURO,
             f=lambda r: ('=IF(OR(E{0}="",H{0}=""),"",MAX(0,MIN(E{0}-N(F{0})-N(G{0}),(E{0}-N(F{0}))*H{0}*IF(I{0}="",12,I{0})/12'
                          '*IF(J{0}="Sì",0.5,1))))').format(r)),
        dict(t='Quota contabilizzata', k='qc', fmt=EURO),
        dict(t='Differenza', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(K{0}="",L{0}=""),"",L{0}-K{0})'.format(r)),
        dict(t='Esito', tipo='calc', al='center', wrap=True,
             f=lambda r: ('=IF(OR(K{0}="",L{0}=""),"",IF(ABS(M{0})>{et},"da verificare",IF(AND(D{0}<>"",{fine}<>"",'
                          'YEAR(D{0})=YEAR({fine}),IF(I{0}="",12,I{0})>=12,J{0}<>"Sì",ABS(M{0})<1),"verificare il primo anno",'
                          'IF(ABS(M{0})<1,"ok","differenza trascurabile"))))').format(r, et=ET, fine=FINE)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=44)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, ['Sì', 'No'], 'J%d:J%d' % (r0, rf))
    riga_totale(ws, rt, 4, U, {c: '=SUM(%s%d:%s%d)' % (c, r0, c, rf) for c in 'EKLM'})
    for c in ('E',):
        ws['%s%d' % (c, rt)].number_format = EURO0
    esiti(ws, 'N%d:N%d' % (r0, rf), **ESITI_STD)
    diverso_da_zero(ws, 'M%d:M%d' % (r0, rt), 0.99)
    ws.freeze_panes = 'D%d' % r0
    r = rt + 2
    sezione(ws, r, 1, U, 'Conclusioni')
    concl = ('Le quote ricalcolate coincidono con quelle contabilizzate, tranne per gli arredi entrati in funzione a '
             'dicembre, ammortizzati per l\'intero anno anziché con l\'aliquota ridotta del primo anno (differenza di '
             '576 euro, sotto l\'errore trascurabile). Abbiamo chiesto la rettifica alla società.') if es else (
             'Descrivere l\'esito del ricalcolo e le differenze emerse, con la loro causa e la rettifica chiesta.')
    paragrafo(ws, r + 1, 1, U, concl, color=C_INPUT, bg=F_INPUT, bordo=True, minimo=40)
    stampa(ws, 'A1:O%d' % (r + 1), titoli='%d:%d' % (r0 - 1, r0 - 1), piede='Test di ricalcolo delle quote di ammortamento')
    nascondi_vuote(ws, r0, rf, es)


def test_ricalcolo(file):
    wb = nuovo()
    proprieta(wb, 'Test di ricalcolo delle quote di ammortamento', 'Verifica cespiti · carta di lavoro del revisore')
    rq_foglio(wb, 'Carta di lavoro', None)
    rq_foglio(wb, 'Esempio', RQ_ES)
    istruzioni(wb, 'Istruzioni · Ricalcolo delle quote di ammortamento', 'Verifica cespiti · passaggio 6', [
        ('h', 'A che cosa serve'),
        ('p', 'La carta ricalcola la quota di ammortamento dell\'esercizio dei cespiti estratti nel campione e la '
              'confronta con quella contabilizzata. Il ricalcolo segue il metodo a quote costanti: costo storico meno '
              'valore residuo di realizzo, per l\'aliquota, per i mesi di utilizzo, con la riduzione a metà nel primo anno '
              'quando la società la applica, senza superare il valore ancora da ammortizzare.'),
        ('p', 'Si usa nella scheda «Check list verifica cespiti» di Strumenti di revisione, al passaggio 6, dopo il '
              'campionamento (passaggi 3 e 4) e il test overall (passaggio 5).'),
        ('h', 'Come si compila'),
        ('l', ['Compilare l\'intestazione: società, data di chiusura, errore trascurabile e ammortamenti dell\'esercizio '
               'del conto economico, che servono a misurare la copertura del campione.',
               'Per ogni bene del campione riportare dal registro dei cespiti classe, descrizione, data di entrata in '
               'funzione, costo storico, fondo all\'inizio dell\'esercizio, aliquota e quota contabilizzata.',
               'Il valore residuo di realizzo si indica solo se la società lo stima (di norma è zero).',
               'I mesi di utilizzo sono 12 per i beni in uso tutto l\'anno; per i beni acquistati o venduti nell\'anno '
               'indicare i mesi effettivi oppure, se la società applica la riduzione a metà del primo anno, lasciare 12 e '
               'scegliere «Sì» nella colonna della riduzione: non vanno usati entrambi.',
               'Quota ricalcolata, differenza ed esito si calcolano da soli. Spiegare nelle note le differenze e '
               'completare conclusioni e firme.'], 'num'),
        ('h', 'Gli esiti'),
        ('tab', ['Esito', 'Quando'], [
            ['ok', 'La quota contabilizzata coincide con quella ricalcolata (differenza sotto un euro).'],
            ['differenza trascurabile', 'C\'è una differenza, ma entro l\'errore trascurabile.'],
            ['verificare il primo anno', 'Il bene è entrato in funzione nell\'esercizio ed è ammortizzato per 12 mesi '
                                         'senza riduzione: verificare il criterio adottato dalla società.'],
            ['da verificare', 'La differenza supera l\'errore trascurabile.'],
        ], [1, 3]),
        ('nota', 'Il vecchio foglio divideva per la vita utile in mesi e dava errore di divisione per zero sulle righe vuote; usava '
                 'inoltre il valore netto contabile al posto del valore residuo di realizzo. Il nuovo ricalcolo usa '
                 'l\'aliquota e non dà errori sulle righe vuote.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» ricalcola sette beni: sei tornano, mentre gli arredi entrati in funzione a dicembre '
              'risultano ammortizzati per l\'intero anno anziché a metà e la carta segnala la differenza.'),
    ], 'Ricalcolo ammortamenti · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 7. Test incrementi e decrementi delle immobilizzazioni materiali
# =====================================================================

ID_RIGHE = 30
INC_ES = [
    dict(conto='02.03.010', cl='IMP', des='Pressa idraulica da 250 tonnellate', da=D(2026, 4, 14), imp=86500, al=0.10,
         df=D(2026, 4, 10), nf='125/2026', forn='Meccanica Ovest S.r.l.', imf=86500, c1='Sì', c2='Sì', c3='Sì', c4='Sì',
         note='imponibile 85.200 euro più trasporto e montaggio 1.300 euro'),
    dict(conto='02.04.020', cl='ATT', des='Stampi per iniezione', da=D(2026, 3, 17), imp=48000, al=0.25,
         df=D(2026, 3, 12), nf='FT 88', forn='Stampi Lombardi S.p.A.', imf=48000, c1='Sì', c2='Sì', c3='Sì', c4='Sì'),
    dict(conto='02.05.010', cl='MEL', des='Notebook e monitor per 12 postazioni', da=D(2026, 9, 22), imp=14880, al=0.20,
         df=D(2026, 9, 18), nf='2026/1544', forn='Informatica Veneta S.r.l.', imf=14880, c1='Sì', c2='Sì', c3='Sì', c4='Sì'),
    dict(conto='02.05.030', cl='MOB', des='Arredi uffici amministrativi', da=D(2026, 12, 10), imp=9600, al=0.12,
         df=D(2026, 12, 5), nf='412', forn='Arredo Design S.r.l.', imf=9600, c1='Sì', c2='Sì', c3='Sì', c4='Sì'),
    dict(conto='02.03.010', cl='IMP', des='Manutenzione linea 2', da=D(2026, 6, 30), imp=12400, al=0.10,
         df=D(2026, 6, 25), nf='A-77', forn='Service Impianti S.n.c.', imf=12400, c1='Sì', c2='Sì', c3='No', c4='Sì',
         note='sostituzione di parti usurate: manutenzione ordinaria da imputare a conto economico'),
]
DEC_ES = [
    dict(conto='02.03.010', cl='IMP', des='Linea di imbottigliamento', tipo='Vendita', dd=D(2026, 5, 20), co=85000, fa=63000,
         corr=25000, pmc=3000, doc='FT 45/2026', cp='Beverage Tech S.r.l.', c1='Sì', c2='Sì', c3='Sì'),
    dict(conto='02.06.010', cl='AUT', des='Autovettura aziendale', tipo='Permuta', dd=D(2026, 9, 30), co=38000, fa=33250,
         corr=3500, pmc=-1250, doc='FT 1209', cp='Concessionaria Auto Nord S.p.A.', c1='Sì', c2='Sì', c3='Sì'),
    dict(conto='02.05.010', cl='MEL', des='Personal computer obsoleti (8 pezzi)', tipo='Rottamazione', dd=D(2026, 11, 15),
         co=6400, fa=6100, corr=0, pmc=-300, doc='Verbale di rottamazione e formulario', cp='Smaltimenti Eco S.r.l.',
         c1='Sì', c2='Sì', c3='No', note='la quota di dicembre è stata calcolata anche sui beni rottamati'),
]
TIPI_DEC = ['Vendita', 'Permuta', 'Rottamazione', 'Altro']


def inc_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [5, 12, 8, 26, 12, 14, 8, 12, 11, 22, 14, 12, 10, 11, 11, 11, 11, 15, 28],
                  'Test sugli incrementi delle immobilizzazioni materiali',
                  'Verifica cespiti · Acquisti e capitalizzazioni dell\'esercizio verificati sui documenti', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Inizio dell\'esercizio', D(2026, 1, 1) if es else None, DATA, 1, 2, 3, 4),
        ('Fine dell\'esercizio', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
    ], [
        ('Errore trascurabile', 2500 if es else None, EURO0, 6, 7, 8, 10),
        ('Totale incrementi dal prospetto dei movimenti', 205000 if es else None, EURO, 6, 7, 8, 10),
    ], U)
    firme(ws, 5, 14, 15, 16, 18, es, date=('14/02/2027', '20/02/2027'))
    INI, FINE, TOT = '$C$6', '$C$7', '$H$6'
    r0, n = 15, ID_RIGHE
    rf, rt = r0 + n - 1, r0 + n
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 9, [
        (1, 4, 'Incrementi verificati', '=$F$%d' % rt, EURO),
        (5, 7, 'Copertura sul totale degli incrementi', '=IF(OR({0}="",N({0})=0),"",$F${1}/{0})'.format(TOT, rt), PERC),
        (8, 10, 'Elementi esaminati', '=COUNTA(%s)' % rng('D'), NUM0),
        (11, 13, 'Elementi da verificare', '=COUNTIF(%s,"da verificare")' % rng('R'), NUM0),
        (14, 19, 'Esito complessivo',
         '=IF(H10=0,"in attesa dei dati",IF(K10>0,"da verificare: "&K10&IF(K10=1," elemento"," elementi"),'
         'IF(COUNTIF(%s,"da completare")>0,"da completare","ok")))' % rng('R'), None),
    ])
    esito_box(ws, 'N10')
    legenda(ws, 12, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Conto contabile', k='conto', al='center'),
        dict(t='Classe', k='cl', al='center'),
        dict(t='Descrizione del bene', k='des', wrap=True),
        dict(t='Data di acquisto nel registro', k='da', fmt=DATA, al='center'),
        dict(t='Importo capitalizzato', k='imp', fmt=EURO),
        dict(t='Aliquota', k='al', fmt=PERC),
        dict(t='Data della fattura', k='df', fmt=DATA, al='center'),
        dict(t='Numero della fattura', k='nf', al='center'),
        dict(t='Fornitore', k='forn', wrap=True),
        dict(t='Importo dei documenti (fattura e oneri accessori)', k='imf', fmt=EURO),
        dict(t='Differenza di importo', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(F{0}="",K{0}=""),"",F{0}-K{0})'.format(r)),
        dict(t='Data nell\'esercizio', tipo='calc', al='center',
             f=lambda r: '=IF(OR(E{0}="",{i}="",{f}=""),"",IF(AND(E{0}>={i},E{0}<={f}),"sì","no"))'.format(r, i=INI, f=FINE)),
        dict(t='Proprietà o possesso del bene', k='c1', al='center'),
        dict(t='Rilevazione conforme a OIC 16', k='c2', al='center'),
        dict(t='Solo costi capitalizzabili', k='c3', al='center'),
        dict(t='Classe e aliquota corrette', k='c4', al='center'),
        dict(t='Esito', tipo='calc', al='center',
             f=lambda r: ('=IF(F{0}="","",IF(OR(AND(L{0}<>"",ABS(N(L{0}))>=1),M{0}="no",COUNTIF(N{0}:Q{0},"No")>0),'
                          '"da verificare",IF(OR(K{0}="",COUNTBLANK(N{0}:Q{0})>0),"da completare","ok")))').format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=56)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, SI_NO_NA, 'N%d:Q%d' % (r0, rf))
    riga_totale(ws, rt, 5, U, {'F': '=SUM(F%d:F%d)' % (r0, rf), 'K': '=SUM(K%d:K%d)' % (r0, rf),
                               'L': '=SUM(L%d:L%d)' % (r0, rf)})
    esiti(ws, 'R%d:R%d' % (r0, rf), **ESITI_STD)
    esiti(ws, 'M%d:M%d' % (r0, rf), ok=('sì',), ko=('no',))
    esiti(ws, 'N%d:Q%d' % (r0, rf), ok=('Sì',), ko=('No',))
    diverso_da_zero(ws, 'L%d:L%d' % (r0, rt), 0.99)
    ws.freeze_panes = 'E%d' % r0
    r = rt + 2
    sezione(ws, r, 1, U, 'Conclusioni')
    concl = ('Gli incrementi esaminati coprono l\'84% di quelli dell\'esercizio e sono supportati da fatture di importo e '
             'data corrispondenti. La capitalizzazione della manutenzione della linea 2 (12.400 euro) riguarda la '
             'sostituzione di parti usurate: si tratta di manutenzione ordinaria da imputare a conto economico. Abbiamo '
             'chiesto la rettifica alla società.') if es else (
             'Descrivere la copertura ottenuta, l\'esito delle verifiche e le rettifiche chieste alla società.')
    paragrafo(ws, r + 1, 1, U, concl, color=C_INPUT, bg=F_INPUT, bordo=True, minimo=40)
    stampa(ws, 'A1:S%d' % (r + 1), titoli='%d:%d' % (r0 - 1, r0 - 1), piede='Test sugli incrementi delle immobilizzazioni materiali')
    nascondi_vuote(ws, r0, rf, es)


def dec_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [5, 12, 8, 24, 12, 12, 13, 13, 13, 13, 13, 13, 11, 18, 20, 10, 12, 11, 11, 15, 26],
                  'Test sui decrementi delle immobilizzazioni materiali',
                  'Verifica cespiti · Vendite e dismissioni dell\'esercizio verificate sui documenti', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Inizio dell\'esercizio', D(2026, 1, 1) if es else None, DATA, 1, 2, 3, 4),
        ('Fine dell\'esercizio', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 4),
    ], [
        ('Errore trascurabile', 2500 if es else None, EURO0, 6, 7, 8, 9),
        ('Totale decrementi (costo storico) dal prospetto dei movimenti', 135000 if es else None, EURO, 6, 7, 8, 9),
    ], U)
    firme(ws, 5, 15, 16, 17, 19, es, date=('14/02/2027', '20/02/2027'))
    INI, FINE, TOT = '$C$6', '$C$7', '$H$6'
    r0, n = 15, ID_RIGHE
    rf, rt = r0 + n - 1, r0 + n
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    kpi(ws, 9, [
        (1, 4, 'Costo storico verificato', '=$G$%d' % rt, EURO),
        (5, 7, 'Copertura sul totale dei decrementi', '=IF(OR({0}="",N({0})=0),"",$G${1}/{0})'.format(TOT, rt), PERC),
        (8, 10, 'Plusvalenze e minusvalenze contabilizzate (saldo)', '=$K$%d' % rt, EURO),
        (11, 13, 'Elementi da verificare', '=COUNTIF(%s,"da verificare")' % rng('T'), NUM0),
        (14, 21, 'Esito complessivo',
         '=IF(COUNTA(%s)=0,"in attesa dei dati",IF(K10>0,"da verificare: "&K10&IF(K10=1," elemento"," elementi"),'
         'IF(COUNTIF(%s,"da completare")>0,"da completare","ok")))' % (rng('D'), rng('T')), None),
    ])
    esito_box(ws, 'N10')
    legenda(ws, 12, 1, U)
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Conto contabile', k='conto', al='center'),
        dict(t='Classe', k='cl', al='center'),
        dict(t='Descrizione del bene', k='des', wrap=True),
        dict(t='Tipo di operazione', k='tipo', al='center'),
        dict(t='Data dell\'operazione', k='dd', fmt=DATA, al='center'),
        dict(t='Costo storico', k='co', fmt=EURO),
        dict(t='Fondo ammortamento alla data', k='fa', fmt=EURO),
        dict(t='Valore netto contabile', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(G{0}="","",G{0}-N(H{0}))'.format(r)),
        dict(t='Corrispettivo dal documento', k='corr', fmt=EURO),
        dict(t='Plus (+) o minusvalenza (-) contabilizzata', k='pmc', fmt=EURO),
        dict(t='Plus o minusvalenza ricalcolata', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(I{0}="",J{0}=""),"",J{0}-I{0})'.format(r)),
        dict(t='Differenza', tipo='calc', fmt=EURO,
             f=lambda r: '=IF(OR(K{0}="",L{0}=""),"",K{0}-L{0})'.format(r)),
        dict(t='Documento (fattura o verbale)', k='doc', wrap=True),
        dict(t='Controparte', k='cp', wrap=True),
        dict(t='Data nell\'esercizio', tipo='calc', al='center',
             f=lambda r: '=IF(OR(F{0}="",{i}="",{f}=""),"",IF(AND(F{0}>={i},F{0}<={f}),"sì","no"))'.format(r, i=INI, f=FINE)),
        dict(t='Proprietà trasferita o dismissione documentata', k='c1', al='center'),
        dict(t='Bene eliminato dal registro', k='c2', al='center'),
        dict(t='Ammortamento fermato alla data', k='c3', al='center'),
        dict(t='Esito', tipo='calc', al='center',
             f=lambda r: ('=IF(G{0}="","",IF(OR(AND(M{0}<>"",ABS(N(M{0}))>=1),P{0}="no",COUNTIF(Q{0}:S{0},"No")>0),'
                          '"da verificare",IF(OR(J{0}="",K{0}="",COUNTBLANK(Q{0}:S{0})>0),"da completare","ok")))').format(r)),
        dict(t='Note', k='note', wrap=True),
    ]
    intestazione_tabella(ws, r0 - 1, cols, altezza=56)
    righe_tabella(ws, r0, n, cols, es)
    lista(ws, TIPI_DEC, 'E%d:E%d' % (r0, rf), 'Tipo di operazione')
    lista(ws, SI_NO_NA, 'Q%d:S%d' % (r0, rf))
    riga_totale(ws, rt, 6, U, {c: '=SUM(%s%d:%s%d)' % (c, r0, c, rf) for c in 'GHIJKLM'})
    esiti(ws, 'T%d:T%d' % (r0, rf), **ESITI_STD)
    esiti(ws, 'P%d:P%d' % (r0, rf), ok=('sì',), ko=('no',))
    esiti(ws, 'Q%d:S%d' % (r0, rf), ok=('Sì',), ko=('No',))
    diverso_da_zero(ws, 'M%d:M%d' % (r0, rt), 0.99)
    ws.freeze_panes = 'E%d' % r0
    r = rt + 2
    sezione(ws, r, 1, U, 'Conclusioni')
    concl = ('I decrementi esaminati coprono il 96% di quelli dell\'esercizio; plusvalenze e minusvalenze ricalcolate '
             'coincidono con quelle contabilizzate. Per i personal computer rottamati a novembre la società ha calcolato '
             'anche la quota di dicembre: l\'effetto è irrilevante ed è stato comunicato alla società.') if es else (
             'Descrivere la copertura ottenuta, l\'esito delle verifiche e le rettifiche chieste alla società.')
    paragrafo(ws, r + 1, 1, U, concl, color=C_INPUT, bg=F_INPUT, bordo=True, minimo=40)
    stampa(ws, 'A1:U%d' % (r + 1), titoli='%d:%d' % (r0 - 1, r0 - 1), piede='Test sui decrementi delle immobilizzazioni materiali')
    nascondi_vuote(ws, r0, rf, es)


def test_incrementi(file):
    wb = nuovo()
    proprieta(wb, 'Test incrementi e decrementi delle immobilizzazioni materiali', 'Verifica cespiti · carta di lavoro del revisore')
    inc_foglio(wb, 'Incrementi', None)
    dec_foglio(wb, 'Decrementi', None)
    inc_foglio(wb, 'Esempio incrementi', INC_ES)
    dec_foglio(wb, 'Esempio decrementi', DEC_ES)
    istruzioni(wb, 'Istruzioni · Test incrementi e decrementi', 'Verifica cespiti · passaggio 7', [
        ('h', 'A che cosa serve'),
        ('p', 'Il foglio «Incrementi» verifica sui documenti gli acquisti e le capitalizzazioni dell\'esercizio: importo e '
              'data, titolo di proprietà, rilevazione secondo il principio OIC 16, capitalizzazione dei soli costi '
              'attribuibili al bene e corretta classe di appartenenza. Il foglio «Decrementi» verifica vendite e '
              'dismissioni: valore netto contabile, plusvalenza o minusvalenza, eliminazione del bene dal registro e '
              'interruzione dell\'ammortamento.'),
        ('p', 'Si usa nella scheda «Check list verifica cespiti» di Strumenti di revisione, al passaggio 7; i documenti '
              'si acquisiscono al passaggio 9.'),
        ('h', 'Come si compila'),
        ('l', ['In ciascun foglio compilare l\'intestazione: società, inizio e fine dell\'esercizio, errore trascurabile e '
               'totale degli incrementi o dei decrementi (al costo storico) risultante dal prospetto dei movimenti delle '
               'immobilizzazioni. Serve a calcolare la copertura del campione.',
               'Per ogni elemento del campione riportare i dati del registro dei cespiti o della contabilità e quelli del '
               'documento esaminato (fattura, atto, verbale di rottamazione).',
               'Nelle colonne di controllo scegliere Sì, No o N.A. Differenze, data nell\'esercizio, plusvalenza ricalcolata '
               'ed esito si calcolano da soli.',
               'Spiegare nelle note ogni esito «da verificare» e completare conclusioni e firme.'], 'num'),
        ('h', 'Gli esiti'),
        ('tab', ['Esito', 'Quando'], [
            ['ok', 'Importi e date tornano e tutti i controlli sono Sì o N.A.'],
            ['da completare', 'Mancano l\'importo del documento o la risposta a qualche controllo.'],
            ['da verificare', 'C\'è una differenza di importo di almeno un euro, la data non cade nell\'esercizio o un '
                              'controllo è No.'],
        ], [1, 3]),
        ('nota', 'Il vecchio foglio usava elenchi in inglese (Yes, No, Not selected), indicava esercizi diversi nei due '
                 'fogli (2025 e 2024) e lasciava da scrivere a mano il totale testato: ora il totale e la copertura si '
                 'calcolano dalla tabella.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'I fogli di esempio'),
        ('p', 'Nell\'«Esempio incrementi» la manutenzione della linea 2 è stata capitalizzata pur essendo manutenzione '
              'ordinaria: il controllo «Solo costi capitalizzabili» è No e la riga risulta da verificare. '
              'Nell\'«Esempio decrementi» i personal computer rottamati hanno continuato ad ammortizzarsi dopo la '
              'dismissione.'),
    ], 'Incrementi e decrementi · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 8. Bilancio standard comparato (stato patrimoniale, conto economico, indici)
# =====================================================================

def _S(et):
    return ('s', None, et, None)


def _H(et):
    return ('h', None, et, None)


def _V(k, et):
    return ('v', k, et, None)


def _T(k, et, termini):
    return ('t', k, et, termini)


def _eo(k, et, tot):
    """Voce con importi esigibili entro e oltre l'esercizio successivo."""
    return [_H(et), _V(k + 'e', 'esigibili entro l\'esercizio successivo'),
            _V(k + 'o', 'esigibili oltre l\'esercizio successivo'), _T(k, tot, '%se + %so' % (k, k))]


SOTTO_GRUPPO = ['controllate', 'collegate', 'controllanti', 'sottoposte al controllo delle controllanti']

SP = (
    [_S('ATTIVO'),
     _H('A) Crediti verso soci per versamenti ancora dovuti'),
     _V('A1', 'parte richiamata'), _V('A2', 'parte non richiamata'),
     _T('A', 'Totale crediti verso soci (A)', 'A1 + A2'),
     _H('B) Immobilizzazioni'), _H('I - Immobilizzazioni immateriali'),
     _V('BI1', '1) costi di impianto e di ampliamento'), _V('BI2', '2) costi di sviluppo'),
     _V('BI3', '3) diritti di brevetto industriale e diritti di utilizzazione delle opere dell\'ingegno'),
     _V('BI4', '4) concessioni, licenze, marchi e diritti simili'), _V('BI5', '5) avviamento'),
     _V('BI6', '6) immobilizzazioni in corso e acconti'), _V('BI7', '7) altre'),
     _T('BI', 'Totale immobilizzazioni immateriali', 'BI1 + BI2 + BI3 + BI4 + BI5 + BI6 + BI7'),
     _H('II - Immobilizzazioni materiali'),
     _V('BII1', '1) terreni e fabbricati'), _V('BII2', '2) impianti e macchinario'),
     _V('BII3', '3) attrezzature industriali e commerciali'), _V('BII4', '4) altri beni'),
     _V('BII5', '5) immobilizzazioni in corso e acconti'),
     _T('BII', 'Totale immobilizzazioni materiali', 'BII1 + BII2 + BII3 + BII4 + BII5'),
     _H('III - Immobilizzazioni finanziarie'), _H('1) partecipazioni in'),
     _V('BIII1a', 'a) imprese controllate'), _V('BIII1b', 'b) imprese collegate'), _V('BIII1c', 'c) imprese controllanti'),
     _V('BIII1d', 'd) imprese sottoposte al controllo delle controllanti'), _V('BIII1e', 'd-bis) altre imprese'),
     _T('BIII1', 'Totale partecipazioni', 'BIII1a + BIII1b + BIII1c + BIII1d + BIII1e'),
     _H('2) crediti')]
    + _eo('BIII2a', 'a) verso imprese controllate', 'Totale crediti verso imprese controllate')
    + _eo('BIII2b', 'b) verso imprese collegate', 'Totale crediti verso imprese collegate')
    + _eo('BIII2c', 'c) verso controllanti', 'Totale crediti verso controllanti')
    + _eo('BIII2d', 'd) verso imprese sottoposte al controllo delle controllanti',
          'Totale crediti verso imprese sottoposte al controllo delle controllanti')
    + _eo('BIII2e', 'd-bis) verso altri', 'Totale crediti verso altri')
    + [_T('BIII2', 'Totale crediti', 'BIII2a + BIII2b + BIII2c + BIII2d + BIII2e'),
       _V('BIII3', '3) altri titoli'), _V('BIII4', '4) strumenti finanziari derivati attivi'),
       _T('BIII', 'Totale immobilizzazioni finanziarie', 'BIII1 + BIII2 + BIII3 + BIII4'),
       _T('B', 'Totale immobilizzazioni (B)', 'BI + BII + BIII'),
       _H('C) Attivo circolante'), _H('I - Rimanenze'),
       _V('CI1', '1) materie prime, sussidiarie e di consumo'), _V('CI2', '2) prodotti in corso di lavorazione e semilavorati'),
       _V('CI3', '3) lavori in corso su ordinazione'), _V('CI4', '4) prodotti finiti e merci'), _V('CI5', '5) acconti'),
       _T('CI', 'Totale rimanenze', 'CI1 + CI2 + CI3 + CI4 + CI5'),
       _V('CV', 'Immobilizzazioni materiali destinate alla vendita'),
       _H('II - Crediti')]
    + _eo('CII1', '1) verso clienti', 'Totale crediti verso clienti')
    + _eo('CII2', '2) verso imprese controllate', 'Totale crediti verso imprese controllate')
    + _eo('CII3', '3) verso imprese collegate', 'Totale crediti verso imprese collegate')
    + _eo('CII4', '4) verso controllanti', 'Totale crediti verso controllanti')
    + _eo('CII5', '5) verso imprese sottoposte al controllo delle controllanti',
          'Totale crediti verso imprese sottoposte al controllo delle controllanti')
    + _eo('CII5b', '5-bis) crediti tributari', 'Totale crediti tributari')
    + [_V('CII5t', '5-ter) imposte anticipate')]
    + _eo('CII5q', '5-quater) verso altri', 'Totale crediti verso altri')
    + [_T('CII', 'Totale crediti', 'CII1 + CII2 + CII3 + CII4 + CII5 + CII5b + CII5t + CII5q'),
       _H('III - Attività finanziarie che non costituiscono immobilizzazioni'),
       _V('CIII1', '1) partecipazioni in imprese controllate'), _V('CIII2', '2) partecipazioni in imprese collegate'),
       _V('CIII3', '3) partecipazioni in imprese controllanti'),
       _V('CIII3b', '3-bis) partecipazioni in imprese sottoposte al controllo delle controllanti'),
       _V('CIII4', '4) altre partecipazioni'), _V('CIII5', '5) strumenti finanziari derivati attivi'),
       _V('CIII6', '6) altri titoli'), _V('CIII7', 'attività finanziarie per la gestione accentrata della tesoreria'),
       _T('CIII', 'Totale attività finanziarie che non costituiscono immobilizzazioni',
          'CIII1 + CIII2 + CIII3 + CIII3b + CIII4 + CIII5 + CIII6 + CIII7'),
       _H('IV - Disponibilità liquide'),
       _V('CIV1', '1) depositi bancari e postali'), _V('CIV2', '2) assegni'), _V('CIV3', '3) danaro e valori in cassa'),
       _T('CIV', 'Totale disponibilità liquide', 'CIV1 + CIV2 + CIV3'),
       _T('C', 'Totale attivo circolante (C)', 'CI + CV + CII + CIII + CIV'),
       _V('Dr', 'D) Ratei e risconti'),
       _T('TA', 'TOTALE ATTIVO', 'A + B + C + Dr'),
       _S('PASSIVO'),
       _H('A) Patrimonio netto'),
       _V('PI', 'I - Capitale'), _V('PII', 'II - Riserva da soprapprezzo delle azioni'),
       _V('PIII', 'III - Riserve di rivalutazione'), _V('PIV', 'IV - Riserva legale'), _V('PV', 'V - Riserve statutarie'),
       _H('VI - Altre riserve, distintamente indicate'),
       _V('PVI1', 'riserva straordinaria'), _V('PVI2', 'riserva da deroghe ex art. 2423 c.c.'),
       _V('PVI3', 'riserva azioni o quote della società controllante'), _V('PVI4', 'riserva da rivalutazione delle partecipazioni'),
       _V('PVI5', 'versamenti in conto aumento di capitale'), _V('PVI6', 'versamenti in conto futuro aumento di capitale'),
       _V('PVI7', 'versamenti in conto capitale'), _V('PVI8', 'versamenti a copertura perdite'),
       _V('PVI9', 'riserva da riduzione del capitale sociale'), _V('PVI10', 'riserva avanzo di fusione'),
       _V('PVI11', 'riserva per utili su cambi non realizzati'), _V('PVI12', 'riserva da conguaglio utili in corso'),
       _V('PVI13', 'varie altre riserve (compresi gli arrotondamenti)'),
       _T('PVI', 'Totale altre riserve',
          'PVI1 + PVI2 + PVI3 + PVI4 + PVI5 + PVI6 + PVI7 + PVI8 + PVI9 + PVI10 + PVI11 + PVI12 + PVI13'),
       _V('PVII', 'VII - Riserva per operazioni di copertura dei flussi finanziari attesi (±)'),
       _V('PVIII', 'VIII - Utili (perdite) portati a nuovo (±)'),
       _V('PIX', 'IX - Utile (perdita) dell\'esercizio (±)'),
       _V('PPR', 'Perdita ripianata nell\'esercizio'),
       _V('PX', 'X - Riserva negativa per azioni proprie in portafoglio (con il segno meno)'),
       _T('PA', 'Totale patrimonio netto (A)', 'PI + PII + PIII + PIV + PV + PVI + PVII + PVIII + PIX + PPR + PX'),
       _H('B) Fondi per rischi e oneri'),
       _V('PB1', '1) per trattamento di quiescenza e obblighi simili'), _V('PB2', '2) per imposte, anche differite'),
       _V('PB3', '3) strumenti finanziari derivati passivi'), _V('PB4', '4) altri'),
       _T('PB', 'Totale fondi per rischi e oneri (B)', 'PB1 + PB2 + PB3 + PB4'),
       _V('PC', 'C) Trattamento di fine rapporto di lavoro subordinato'),
       _H('D) Debiti')]
    + _eo('PD1', '1) obbligazioni', 'Totale obbligazioni')
    + _eo('PD2', '2) obbligazioni convertibili', 'Totale obbligazioni convertibili')
    + _eo('PD3', '3) debiti verso soci per finanziamenti', 'Totale debiti verso soci per finanziamenti')
    + _eo('PD4', '4) debiti verso banche', 'Totale debiti verso banche')
    + _eo('PD5', '5) debiti verso altri finanziatori', 'Totale debiti verso altri finanziatori')
    + _eo('PD6', '6) acconti', 'Totale acconti')
    + _eo('PD7', '7) debiti verso fornitori', 'Totale debiti verso fornitori')
    + _eo('PD8', '8) debiti rappresentati da titoli di credito', 'Totale debiti rappresentati da titoli di credito')
    + _eo('PD9', '9) debiti verso imprese controllate', 'Totale debiti verso imprese controllate')
    + _eo('PD10', '10) debiti verso imprese collegate', 'Totale debiti verso imprese collegate')
    + _eo('PD11', '11) debiti verso controllanti', 'Totale debiti verso controllanti')
    + _eo('PD11b', '11-bis) debiti verso imprese sottoposte al controllo delle controllanti',
          'Totale debiti verso imprese sottoposte al controllo delle controllanti')
    + _eo('PD12', '12) debiti tributari', 'Totale debiti tributari')
    + _eo('PD13', '13) debiti verso istituti di previdenza e di sicurezza sociale',
          'Totale debiti verso istituti di previdenza e di sicurezza sociale')
    + _eo('PD14', '14) altri debiti', 'Totale altri debiti')
    + [_T('PD', 'Totale debiti (D)', ' + '.join('PD%s' % x for x in
                                                 ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '11b', '12', '13', '14'])),
       _V('PE', 'E) Ratei e risconti'),
       _T('TP', 'TOTALE PASSIVO', 'PA + PB + PC + PD + PE')]
)

CE = (
    [_H('A) Valore della produzione'),
     _V('A1', '1) ricavi delle vendite e delle prestazioni'),
     _V('A2', '2) variazioni delle rimanenze di prodotti in corso di lavorazione, semilavorati e finiti (±)'),
     _V('A3', '3) variazioni dei lavori in corso su ordinazione (±)'),
     _V('A4', '4) incrementi di immobilizzazioni per lavori interni'),
     _H('5) altri ricavi e proventi'), _V('A5a', 'contributi in conto esercizio'), _V('A5b', 'altri'),
     _T('A5', 'Totale altri ricavi e proventi', 'A5a + A5b'),
     _T('A', 'Totale valore della produzione (A)', 'A1 + A2 + A3 + A4 + A5'),
     _H('B) Costi della produzione'),
     _V('B6', '6) per materie prime, sussidiarie, di consumo e di merci'), _V('B7', '7) per servizi'),
     _V('B8', '8) per godimento di beni di terzi'),
     _H('9) per il personale'), _V('B9a', 'a) salari e stipendi'), _V('B9b', 'b) oneri sociali'),
     _V('B9c', 'c) trattamento di fine rapporto'), _V('B9d', 'd) trattamento di quiescenza e simili'),
     _V('B9e', 'e) altri costi'),
     _T('B9', 'Totale costi per il personale', 'B9a + B9b + B9c + B9d + B9e'),
     _H('10) ammortamenti e svalutazioni'),
     _V('B10a', 'a) ammortamento delle immobilizzazioni immateriali'),
     _V('B10b', 'b) ammortamento delle immobilizzazioni materiali'),
     _V('B10c', 'c) altre svalutazioni delle immobilizzazioni'),
     _V('B10d', 'd) svalutazioni dei crediti compresi nell\'attivo circolante e delle disponibilità liquide'),
     _T('B10', 'Totale ammortamenti e svalutazioni', 'B10a + B10b + B10c + B10d'),
     _V('B11', '11) variazioni delle rimanenze di materie prime, sussidiarie, di consumo e merci (±)'),
     _V('B12', '12) accantonamenti per rischi'), _V('B13', '13) altri accantonamenti'),
     _V('B14', '14) oneri diversi di gestione'),
     _T('B', 'Totale costi della produzione (B)', 'B6 + B7 + B8 + B9 + B10 + B11 + B12 + B13 + B14'),
     _T('AB', 'Differenza tra valore e costi della produzione (A - B)', 'A - B'),
     _H('C) Proventi e oneri finanziari'), _H('15) proventi da partecipazioni')]
    + [_V('C15%d' % i, 'da imprese %s' % s) for i, s in enumerate(SOTTO_GRUPPO, 1)] + [_V('C155', 'altri')]
    + [_T('C15', 'Totale proventi da partecipazioni', 'C151 + C152 + C153 + C154 + C155'),
       _H('16) altri proventi finanziari'), _H('a) da crediti iscritti nelle immobilizzazioni')]
    + [_V('C16a%d' % i, 'da imprese %s' % s) for i, s in enumerate(SOTTO_GRUPPO, 1)] + [_V('C16a5', 'altri')]
    + [_T('C16a', 'Totale proventi da crediti iscritti nelle immobilizzazioni', 'C16a1 + C16a2 + C16a3 + C16a4 + C16a5'),
       _V('C16b', 'b) da titoli iscritti nelle immobilizzazioni che non costituiscono partecipazioni'),
       _V('C16c', 'c) da titoli iscritti nell\'attivo circolante che non costituiscono partecipazioni'),
       _H('d) proventi diversi dai precedenti')]
    + [_V('C16d%d' % i, 'da imprese %s' % s) for i, s in enumerate(SOTTO_GRUPPO, 1)] + [_V('C16d5', 'altri')]
    + [_T('C16d', 'Totale proventi diversi dai precedenti', 'C16d1 + C16d2 + C16d3 + C16d4 + C16d5'),
       _T('C16', 'Totale altri proventi finanziari', 'C16a + C16b + C16c + C16d'),
       _H('17) interessi e altri oneri finanziari')]
    + [_V('C17%d' % i, 'verso imprese %s' % s) for i, s in enumerate(SOTTO_GRUPPO, 1)] + [_V('C175', 'altri')]
    + [_T('C17', 'Totale interessi e altri oneri finanziari', 'C171 + C172 + C173 + C174 + C175'),
       _V('C17b', '17-bis) utili e perdite su cambi (±)'),
       _T('C', 'Totale proventi e oneri finanziari (C) = 15 + 16 - 17 ± 17-bis', 'C15 + C16 - C17 + C17b'),
       _H('D) Rettifiche di valore di attività e passività finanziarie'), _H('18) rivalutazioni'),
       _V('D18a', 'a) di partecipazioni'),
       _V('D18b', 'b) di immobilizzazioni finanziarie che non costituiscono partecipazioni'),
       _V('D18c', 'c) di titoli iscritti nell\'attivo circolante che non costituiscono partecipazioni'),
       _V('D18d', 'd) di strumenti finanziari derivati'),
       _V('D18e', 'e) di attività finanziarie per la gestione accentrata della tesoreria'),
       _T('D18', 'Totale rivalutazioni', 'D18a + D18b + D18c + D18d + D18e'),
       _H('19) svalutazioni'),
       _V('D19a', 'a) di partecipazioni'),
       _V('D19b', 'b) di immobilizzazioni finanziarie che non costituiscono partecipazioni'),
       _V('D19c', 'c) di titoli iscritti nell\'attivo circolante che non costituiscono partecipazioni'),
       _V('D19d', 'd) di strumenti finanziari derivati'),
       _V('D19e', 'e) di attività finanziarie per la gestione accentrata della tesoreria'),
       _T('D19', 'Totale svalutazioni', 'D19a + D19b + D19c + D19d + D19e'),
       _T('D', 'Totale rettifiche di valore (D) = 18 - 19', 'D18 - D19'),
       _T('RAI', 'Risultato prima delle imposte (A - B ± C ± D)', 'AB + C + D'),
       _H('20) imposte sul reddito dell\'esercizio, correnti, differite e anticipate'),
       _V('E1', 'imposte correnti'), _V('E2', 'imposte relative a esercizi precedenti'),
       _V('E3', 'imposte differite e anticipate (±)'),
       _V('E4', 'proventi (+) od oneri (-) da adesione al consolidato fiscale o alla trasparenza fiscale'),
       _T('E', 'Totale imposte sul reddito dell\'esercizio', 'E1 + E2 + E3 - E4'),
       _T('UT', '21) Utile (perdita) dell\'esercizio', 'RAI - E')]
)


def _formula(termini, col, righe):
    out = ''
    for tok in termini.split():
        if tok in '+-':
            out += tok
        else:
            out += '%s%d' % (col, righe[tok])
    return '=' + out


BC_COLS = [62, 17, 17, 15, 11, 15, 38]
SOGLIA_E, SOGLIA_P = "'Stato patrimoniale'!$F$5", "'Stato patrimoniale'!$F$6"


def bc_voci(ws, r, schema, righe):
    """Scrive le voci dello schema dalla riga r; righe: chiave → riga (per i totali)."""
    U = 7
    for tipo, k, et, termini in schema:
        if tipo == 's':
            unisci(ws, r, 1, U)
            cella(ws, r, 1, et, font(11, True, 'FFFFFF'), bg=NAVY, al=Alignment(vertical='center', indent=1))
            stile_area(ws, r, 1, U, bg=NAVY)
            ws.row_dimensions[r].height = 20
        elif tipo == 'h':
            cella(ws, r, 1, et, font(9, True, NAVY), al=Alignment(vertical='center', indent=0 if et[:2] in ('A)', 'B)', 'C)', 'D)', 'E)') else 1))
            ws.row_dimensions[r].height = 15
        else:
            righe[k] = r
            tot = tipo == 't'
            forte = tot and (et.isupper() or any('(%s)' % x in et for x in 'ABCDE')
                             or et.startswith(('Differenza', 'Risultato', '21)')))
            ind = 1 if tot else 2
            cella(ws, r, 1, et, font(9, tot, NAVY if forte else '000000'),
                  al=Alignment(vertical='center', indent=ind, wrap_text=True), bordo=True)
            for c, col in ((2, 'B'), (3, 'C')):
                if tot:
                    cella(ws, r, c, _formula(termini, col, righe), font(9, True, NAVY if forte else '000000'), fmt=EURO0,
                          bg=F_TOT if forte else F_CALC, bordo=True)
                else:
                    cella(ws, r, c, None, font(9, False, C_INPUT), fmt=EURO0, bg=F_INPUT, bordo=True)
            cella(ws, r, 4, '=IF(AND(B{0}="",C{0}=""),"",N(B{0})-N(C{0}))'.format(r), font(9, tot), fmt=EURO0,
                  bg=F_CALC, bordo=True)
            cella(ws, r, 5, '=IF(N(C{0})=0,"",D{0}/ABS(C{0}))'.format(r), font(9, tot), fmt=PERC, bg=F_CALC, bordo=True)
            cella(ws, r, 6, ('=IF(OR(D{0}="",{e}="",{p}=""),"",IF(AND(ABS(D{0})>={e},OR(N(C{0})=0,ABS(N(E{0}))>={p})),'
                             '"da commentare",""))').format(r, e=SOGLIA_E, p=SOGLIA_P),
                  font(8, True, C_WARN), bg=F_CALC, al=Alignment(horizontal='center', vertical='center'), bordo=True)
            cella(ws, r, 7, None, font(9, False, C_INPUT), bg=F_INPUT, al=Alignment(vertical='center', wrap_text=True),
                  bordo=True)
            ws.row_dimensions[r].height = 15 if len(et) < 75 else 26
            if forte:
                ws.row_dimensions[r].height = max(ws.row_dimensions[r].height, 18)
        r += 1
    return r


def bc_intestazione_colonne(ws, r):
    teste = ['Voce', '=IF(OR(%s="",%s=""),"Periodo corrente","Dal "&%s&" al "&%s)' % (
        "'Stato patrimoniale'!$B$6", "'Stato patrimoniale'!$B$7",
        data_testo("'Stato patrimoniale'!$B$6"), data_testo("'Stato patrimoniale'!$B$7")),
        '=IF(OR(%s="",%s=""),"Periodo di confronto","Dal "&%s&" al "&%s)' % (
        "'Stato patrimoniale'!$B$8", "'Stato patrimoniale'!$B$9",
        data_testo("'Stato patrimoniale'!$B$8"), data_testo("'Stato patrimoniale'!$B$9")),
        'Variazione', 'Variazione %', 'Da commentare', 'Commento alla variazione']
    intestazione_tabella(ws, r, [dict(t=t) for t in teste], altezza=32)


def bilancio(file):
    wb = nuovo()
    proprieta(wb, 'Bilancio standard comparato', 'Verifiche periodiche · stato patrimoniale, conto economico e indici')
    # --- stato patrimoniale
    ws = wb.create_sheet('Stato patrimoniale')
    larghezze(ws, BC_COLS)
    U = 7
    testata(ws, U, 'Bilancio comparato · Stato patrimoniale', 'Schema dell\'art. 2424 c.c. · periodo corrente e periodo '
                                                             'di confronto')
    ws.row_dimensions[4].height = 8
    ident(ws, 5, [
        ('Società', None, None, 1, 1, 2, 3),
        ('Periodo corrente: dal', None, DATA, 1, 1, 2, 3),
        ('Periodo corrente: al', None, DATA, 1, 1, 2, 3),
        ('Periodo di confronto: dal', None, DATA, 1, 1, 2, 3),
        ('Periodo di confronto: al', None, DATA, 1, 1, 2, 3),
    ], [
        ('Soglia di variazione da commentare (euro)', None, EURO0, 4, 5, 6, 7),
        ('Soglia di variazione da commentare (%)', None, PERC, 4, 5, 6, 7),
        ('Preparato da', None, None, 4, 5, 6, 7),
        ('Rivisto da', None, None, 4, 5, 6, 7),
    ], U)
    ws['F6'].value = None
    r_kpi = 11
    r_head = 15
    righe_sp = {}
    r = bc_voci(ws, r_head + 1, SP, righe_sp)
    # quadratura
    rq = r + 1
    sezione(ws, rq, 1, U, 'Controlli di quadratura')
    q1, q2 = rq + 1, rq + 2
    for rr, et, fb in ((q1, 'Totale attivo meno totale passivo', '={c}%d-{c}%d' % (righe_sp['TA'], righe_sp['TP'])),
                       (q2, 'Utile del conto economico meno utile dello stato patrimoniale (A.IX)', None)):
        cella(ws, rr, 1, et, font(9, True, NAVY), al=Alignment(vertical='center', indent=1), bordo=True)
        ws.row_dimensions[rr].height = 16
    righe_sp['q1'], righe_sp['q2'] = q1, q2
    # --- conto economico
    wc = wb.create_sheet('Conto economico')
    larghezze(wc, BC_COLS)
    testata(wc, U, 'Bilancio comparato · Conto economico', 'Schema dell\'art. 2425 c.c. · importi positivi, salvo le voci '
                                                          'con il segno (±)')
    wc.row_dimensions[4].height = 8
    for i, (et, f) in enumerate([('Società', "='Stato patrimoniale'!B5"),
                                 ('Soglie di variazione', '=IF(OR(%s="",%s=""),"da indicare nello stato patrimoniale",'
                                  'FIXED(%s,0)&" euro e "&FIXED(%s*100,0)&"%%")' % (SOGLIA_E, SOGLIA_P, SOGLIA_E, SOGLIA_P))]):
        etichetta_valore(wc, 5 + i, 1, 1, et, 2, 3, f, tipo='calc')
    righe_ce = {}
    rc_head = 8
    bc_intestazione_colonne(wc, rc_head)
    rcf = bc_voci(wc, rc_head + 1, CE, righe_ce)
    # quadrature nello stato patrimoniale (ora che le righe del conto economico sono note)
    for c in ('B', 'C'):
        cella(ws, q1, ws[c + '1'].column, '=%s%d-%s%d' % (c, righe_sp['TA'], c, righe_sp['TP']), font(9, True), fmt=EURO0,
              bg=F_CALC, bordo=True)
        cella(ws, q2, ws[c + '1'].column, "=IF(AND('Conto economico'!%s%d=\"\",%s%d=\"\"),\"\",N('Conto economico'!%s%d)-N(%s%d))"
              % (c, righe_ce['UT'], c, righe_sp['PIX'], c, righe_ce['UT'], c, righe_sp['PIX']),
              font(9, True), fmt=EURO0, bg=F_CALC, bordo=True)
    for rr in (q1, q2):
        unisci(ws, rr, 4, 7)
        cella(ws, rr, 4, '=IF(AND(N(B{1})=0,N(C{1})=0),"",IF(AND(ABS(N(B{0}))<1,ABS(N(C{0}))<1),"ok","da verificare"))'.format(rr, righe_sp['TA']),
              font(9, True), bg=F_CALC, al=Alignment(horizontal='center', vertical='center'), bordo=True)
        stile_area(ws, rr, 4, 7, bg=F_CALC)
        esiti(ws, 'D%d' % rr, **ESITI_STD)
    diverso_da_zero(ws, 'B%d:C%d' % (q1, q2), 0.99)
    ta = righe_sp['TA']
    kpi(ws, r_kpi, [
        (1, 1, 'Totale attivo del periodo corrente', '=B%d' % ta, EURO0),
        (2, 2, 'Quadratura attivo e passivo (corrente)', '=B%d' % q1, EURO0),
        (3, 3, 'Quadratura attivo e passivo (confronto)', '=C%d' % q1, EURO0),
        (4, 5, 'Variazioni da commentare (stato patrimoniale e conto economico)',
         '=COUNTIF($F$%d:$F$%d,"da commentare")+COUNTIF(\'Conto economico\'!$F$%d:$F$%d,"da commentare")'
         % (r_head + 1, rq - 1, rc_head + 1, rcf - 1), NUM0),
        (6, 7, 'Esito dei controlli',
         '=IF(AND(N(B%d)=0,N(C%d)=0),"in attesa dei dati",IF(OR(D%d="da verificare",D%d="da verificare"),'
         '"da verificare: le quadrature non tornano",IF(D%d>0,"commentare "&D%d&" variazioni","ok")))'
         % (ta, ta, q1, q2, r_kpi + 1, r_kpi + 1), None),
    ])
    esito_box(ws, 'F%d' % (r_kpi + 1))
    esiti(ws, 'F%d' % (r_kpi + 1), warn=('commentare',))
    legenda(ws, r_kpi + 2, 1, U)
    bc_intestazione_colonne(ws, r_head)
    for w in (ws, wc):
        w.freeze_panes = 'B%d' % ((r_head if w is ws else rc_head) + 1)
        esiti(w, 'F1:F400', warn=('da commentare',))
    stampa(ws, 'A1:G%d' % q2, titoli='%d:%d' % (r_head, r_head), piede='Bilancio comparato · Stato patrimoniale')
    stampa(wc, 'A1:G%d' % (rcf - 1), titoli='%d:%d' % (rc_head, rc_head), piede='Bilancio comparato · Conto economico')
    # --- indici
    wi = wb.create_sheet('Indici')
    larghezze(wi, [46, 17, 17, 15, 60])
    testata(wi, 5, 'Bilancio comparato · Riclassificazioni e indici', 'Calcolati in automatico dallo stato patrimoniale '
                                                                     'e dal conto economico')
    wi.row_dimensions[4].height = 8
    etichetta_valore(wi, 5, 1, 1, 'Società', 2, 3, "='Stato patrimoniale'!B5", tipo='calc')
    etichetta_valore(wi, 6, 1, 1, 'Giorni dei due periodi', 2, 2,
                     "=IF(OR('Stato patrimoniale'!$B$6=\"\",'Stato patrimoniale'!$B$7=\"\"),\"\","
                     "'Stato patrimoniale'!$B$7-'Stato patrimoniale'!$B$6+1)", tipo='calc', fmt=NUM0)
    cella(wi, 6, 3, "=IF(OR('Stato patrimoniale'!$B$8=\"\",'Stato patrimoniale'!$B$9=\"\"),\"\","
                    "'Stato patrimoniale'!$B$9-'Stato patrimoniale'!$B$8+1)", font(10, True), fmt=NUM0, bg=F_CALC, bordo=True)
    GG = {'B': '$B$6', 'C': '$C$6'}
    rh = 8
    teste = ['Voce o indicatore', "='Stato patrimoniale'!B%d" % r_head, "='Stato patrimoniale'!C%d" % r_head,
             'Variazione', 'Come si calcola']
    intestazione_tabella(wi, rh, [dict(t=t) for t in teste], altezza=32)

    def sp(k, c):
        return "'Stato patrimoniale'!%s%d" % (c, righe_sp[k])

    def ce(k, c):
        return "'Conto economico'!%s%d" % (c, righe_ce[k])

    entro = [k for k in righe_sp if k.startswith('CII') and k.endswith('e')]
    oltre = [k for k in righe_sp if k.startswith('CII') and k.endswith('o')]
    deb_e = [k for k in righe_sp if k.startswith('PD') and k.endswith('e')]
    deb_o = [k for k in righe_sp if k.startswith('PD') and k.endswith('o')]
    VOLTE = '0.00 "volte";[Red]-0.00 "volte";"-"'
    GIORNI = '0 "giorni";[Red]-0 "giorni";"-"'
    R = {}
    voci = [
        ('s', 'Stato patrimoniale riclassificato (criterio finanziario)'),
        ('LI', 'Liquidità immediate', lambda c: '=%s+%s' % (sp('CIV', c), sp('CIII', c)), EURO0,
         'Disponibilità liquide (C.IV) più attività finanziarie che non costituiscono immobilizzazioni (C.III).'),
        ('LD', 'Liquidità differite', lambda c: '=' + '+'.join(sp(k, c) for k in entro + ['A1', 'Dr']), EURO0,
         'Crediti dell\'attivo circolante esigibili entro l\'esercizio, crediti verso soci richiamati, ratei e risconti '
         'attivi.'),
        ('DI', 'Disponibilità (magazzino)', lambda c: '=%s+%s' % (sp('CI', c), sp('CV', c)), EURO0,
         'Rimanenze (C.I) e immobilizzazioni materiali destinate alla vendita.'),
        ('AC', 'Attivo corrente', lambda c: '={0}{1}+{0}{2}+{0}{3}'.format(c, '{LI}', '{LD}', '{DI}'), EURO0,
         'Liquidità immediate, liquidità differite e disponibilità.'),
        ('AI', 'Attivo immobilizzato', lambda c: '=' + '+'.join(sp(k, c) for k in ['B'] + oltre + ['CII5t', 'A2']), EURO0,
         'Immobilizzazioni (B), crediti dell\'attivo circolante esigibili oltre l\'esercizio, imposte anticipate e crediti '
         'verso soci non richiamati.'),
        ('QA', 'Quadratura con il totale attivo', lambda c: '={0}{1}+{0}{2}-{3}'.format(c, '{AC}', '{AI}', sp('TA', c)), EURO0,
         'Attivo corrente più attivo immobilizzato meno totale attivo: deve essere zero.'),
        ('PCo', 'Passività correnti', lambda c: '=' + '+'.join(sp(k, c) for k in deb_e + ['PE']), EURO0,
         'Debiti esigibili entro l\'esercizio successivo, ratei e risconti passivi.'),
        ('PCn', 'Passività consolidate', lambda c: '=' + '+'.join(sp(k, c) for k in deb_o + ['PB', 'PC']), EURO0,
         'Debiti esigibili oltre l\'esercizio successivo, fondi per rischi e oneri, trattamento di fine rapporto.'),
        ('PN', 'Patrimonio netto', lambda c: '=' + sp('PA', c), EURO0, 'Totale A del passivo.'),
        ('QP', 'Quadratura con il totale passivo', lambda c: '={0}{1}+{0}{2}+{0}{3}-{4}'.format(c, '{PCo}', '{PCn}', '{PN}', sp('TP', c)),
         EURO0, 'Passività correnti, consolidate e patrimonio netto meno totale passivo: deve essere zero.'),
        ('CCN', 'Capitale circolante netto', lambda c: '={0}{1}-{0}{2}'.format(c, '{AC}', '{PCo}'), EURO0,
         'Attivo corrente meno passività correnti.'),
        ('MT', 'Margine di tesoreria', lambda c: '={0}{1}+{0}{2}-{0}{3}'.format(c, '{LI}', '{LD}', '{PCo}'), EURO0,
         'Liquidità immediate e differite meno passività correnti.'),
        ('MS', 'Margine di struttura primario', lambda c: '={0}{1}-{0}{2}'.format(c, '{PN}', '{AI}'), EURO0,
         'Patrimonio netto meno attivo immobilizzato.'),
        ('PFN', 'Posizione finanziaria netta (+ debito netto)',
         lambda c: '=' + '+'.join(sp(k, c) for k in ['PD1', 'PD2', 'PD3', 'PD4', 'PD5']) + '-{0}{1}'.format(c, '{LI}'), EURO0,
         'Obbligazioni, finanziamenti dei soci, debiti verso banche e altri finanziatori meno liquidità immediate.'),
        ('s', 'Conto economico riclassificato (valore aggiunto)'),
        ('RIC', 'Ricavi delle vendite e delle prestazioni', lambda c: '=' + ce('A1', c), EURO0, 'Voce A.1.'),
        ('VP', 'Valore della produzione', lambda c: '=' + ce('A', c), EURO0, 'Totale A.'),
        ('CEs', 'Costi esterni', lambda c: '=' + '+'.join(ce(k, c) for k in ['B6', 'B7', 'B8', 'B11', 'B14']), EURO0,
         'Materie e merci (B.6), servizi (B.7), godimento di beni di terzi (B.8), variazione delle rimanenze di materie '
         '(B.11), oneri diversi (B.14).'),
        ('VA', 'Valore aggiunto', lambda c: '={0}{1}-{0}{2}'.format(c, '{VP}', '{CEs}'), EURO0,
         'Valore della produzione meno costi esterni.'),
        ('PER', 'Costo del personale', lambda c: '=' + ce('B9', c), EURO0, 'Voce B.9.'),
        ('MOL', 'Margine operativo lordo (EBITDA)', lambda c: '={0}{1}-{0}{2}'.format(c, '{VA}', '{PER}'), EURO0,
         'Valore aggiunto meno costo del personale.'),
        ('AMM', 'Ammortamenti, svalutazioni e accantonamenti', lambda c: '=' + '+'.join(ce(k, c) for k in ['B10', 'B12', 'B13']),
         EURO0, 'Voci B.10, B.12 e B.13.'),
        ('EBIT', 'Risultato operativo (EBIT)', lambda c: '={0}{1}-{0}{2}'.format(c, '{MOL}', '{AMM}'), EURO0,
         'Margine operativo lordo meno ammortamenti e accantonamenti: coincide con A - B.'),
        ('GF', 'Saldo della gestione finanziaria', lambda c: '=%s+%s' % (ce('C', c), ce('D', c)), EURO0,
         'Proventi e oneri finanziari (C) e rettifiche di valore (D).'),
        ('RAI', 'Risultato prima delle imposte', lambda c: '=' + ce('RAI', c), EURO0, 'A - B ± C ± D.'),
        ('IMP', 'Imposte sul reddito', lambda c: '=' + ce('E', c), EURO0, 'Voce 20.'),
        ('UT', 'Utile (perdita) del periodo', lambda c: '=' + ce('UT', c), EURO0, 'Voce 21.'),
        ('s', 'Indici'),
        ('i1', 'Liquidità corrente', lambda c: '=IFERROR({0}{1}/{0}{2},"n.d.")'.format(c, '{AC}', '{PCo}'), VOLTE,
         'Attivo corrente diviso passività correnti: sotto 1 le attività a breve non coprono i debiti a breve.'),
        ('i2', 'Liquidità immediata (acid test)', lambda c: '=IFERROR(({0}{1}+{0}{2})/{0}{3},"n.d.")'.format(c, '{LI}', '{LD}', '{PCo}'),
         VOLTE, 'Liquidità immediate e differite divise per le passività correnti, senza il magazzino.'),
        ('i3', 'Indipendenza finanziaria', lambda c: '=IFERROR({0}{1}/{2},"n.d.")'.format(c, '{PN}', sp('TP', c)), PERC,
         'Patrimonio netto diviso totale delle fonti.'),
        ('i4', 'Indebitamento (leverage)', lambda c: '=IFERROR(({0}{1}+{0}{2})/{0}{3},"n.d.")'.format(c, '{PCo}', '{PCn}', '{PN}'),
         VOLTE, 'Passività correnti e consolidate divise per il patrimonio netto.'),
        ('i5', 'Copertura delle immobilizzazioni', lambda c: '=IFERROR(({0}{1}+{0}{2})/{0}{3},"n.d.")'.format(c, '{PN}', '{PCn}', '{AI}'),
         VOLTE, 'Patrimonio netto e passività consolidate diviso attivo immobilizzato: sotto 1 le immobilizzazioni sono '
                'finanziate anche con debiti a breve.'),
        ('i6', 'Posizione finanziaria netta su EBITDA', lambda c: '=IFERROR({0}{1}/{0}{2},"n.d.")'.format(c, '{PFN}', '{MOL}'), VOLTE,
         'Per i periodi infrannuali l\'EBITDA va riportato all\'anno prima di confrontarlo con quello di fine esercizio.'),
        ('i7', 'Posizione finanziaria netta su patrimonio netto', lambda c: '=IFERROR({0}{1}/{0}{2},"n.d.")'.format(c, '{PFN}', '{PN}'),
         VOLTE, 'Debito finanziario netto per ogni euro di mezzi propri.'),
        ('i8', 'ROE', lambda c: '=IFERROR({0}{1}/{0}{2},"n.d.")'.format(c, '{UT}', '{PN}'), PERC,
         'Utile del periodo diviso patrimonio netto.'),
        ('i9', 'ROI', lambda c: '=IFERROR({0}{1}/{2},"n.d.")'.format(c, '{EBIT}', sp('TA', c)), PERC,
         'Risultato operativo diviso totale attivo.'),
        ('i10', 'ROS', lambda c: '=IFERROR({0}{1}/{0}{2},"n.d.")'.format(c, '{EBIT}', '{RIC}'), PERC,
         'Risultato operativo diviso ricavi delle vendite e delle prestazioni.'),
        ('i11', 'Oneri finanziari su ricavi', lambda c: '=IFERROR({0}/{1}{2},"n.d.")'.format(ce('C17', c), c, '{RIC}'), PERC,
         'Interessi e altri oneri finanziari (C.17) divisi per i ricavi.'),
        ('i12', 'Giorni medi di incasso dei crediti verso clienti',
         lambda c: '=IFERROR({0}/{1}{2}*{3},"n.d.")'.format(sp('CII1', c), c, '{RIC}', GG[c]), GIORNI,
         'Crediti verso clienti diviso ricavi, per i giorni del periodo. I crediti comprendono l\'IVA, i ricavi no.'),
        ('i13', 'Giorni medi di pagamento dei fornitori',
         lambda c: '=IFERROR({0}/({1}+{2}+{3})*{4},"n.d.")'.format(sp('PD7', c), ce('B6', c), ce('B7', c), ce('B8', c), GG[c]),
         GIORNI, 'Debiti verso fornitori diviso acquisti (B.6, B.7, B.8), per i giorni del periodo. I debiti comprendono '
                 'l\'IVA, i costi no.'),
        ('i14', 'Giorni medi di giacenza del magazzino',
         lambda c: '=IFERROR({0}/({1}+{2})*{3},"n.d.")'.format(sp('CI', c), ce('B6', c), ce('B11', c), GG[c]), GIORNI,
         'Rimanenze diviso consumi (B.6 più B.11), per i giorni del periodo.'),
    ]
    # riga di ogni voce, contando i titoli di sezione
    r = rh + 1
    pos = {}
    for v in voci:
        if v[0] == 's':
            r += 1
            continue
        pos[v[0]] = r
        r += 1
    r = rh + 1
    for v in voci:
        if v[0] == 's':
            unisci(wi, r, 1, 5)
            cella(wi, r, 1, v[1], font(10, True, 'FFFFFF'), bg=NAVY2, al=Alignment(vertical='center', indent=1))
            stile_area(wi, r, 1, 5, bg=NAVY2)
            wi.row_dimensions[r].height = 18
            r += 1
            continue
        k, et, fn, fmt, come = v
        forte = k in ('AC', 'AI', 'PN', 'PFN', 'VA', 'MOL', 'EBIT', 'UT', 'CCN')
        cella(wi, r, 1, et, font(9, forte, NAVY if forte else '000000'), al=Alignment(vertical='center', indent=1, wrap_text=True),
              bordo=True)
        for c in ('B', 'C'):
            f = fn(c)
            for kk, rr in pos.items():
                f = f.replace('{%s}' % kk, str(rr))
            cella(wi, r, wi[c + '1'].column, f, font(9, forte), fmt=fmt, bg=F_TOT if forte else F_CALC,
                  al=Alignment(horizontal='right', vertical='center'), bordo=True)
        cella(wi, r, 4, '=IF(OR(ISTEXT(B{0}),ISTEXT(C{0})),"",B{0}-C{0})'.format(r), font(9), fmt=fmt, bg=F_CALC,
              al=Alignment(horizontal='right', vertical='center'), bordo=True)
        cella(wi, r, 5, come, font(8, False, GREY2), al=Alignment(horizontal='justify', vertical='center', wrap_text=True),
              bordo=True)
        wi.row_dimensions[r].height = max(16, altezza_testo(come, 60, 8))
        if k in ('QA', 'QP'):
            diverso_da_zero(wi, 'B%d:D%d' % (r, r), 0.99)
        r += 1
    wi.freeze_panes = 'B%d' % (rh + 1)
    stampa(wi, 'A1:E%d' % (r - 1), titoli='%d:%d' % (rh, rh), piede='Bilancio comparato · Riclassificazioni e indici')
    istruzioni(wb, 'Istruzioni · Bilancio standard comparato', 'Verifiche periodiche trimestrali · carta di lavoro 4.12', [
        ('h', 'A che cosa serve'),
        ('p', 'Il file mette a confronto la situazione contabile del periodo (di norma il trimestre o la frazione di '
              'esercizio verificata) con lo stesso periodo dell\'anno precedente, secondo gli schemi degli articoli 2424 '
              'e 2425 del codice civile. Calcola variazioni assolute e percentuali, segnala quelle da commentare in base '
              'alle soglie scelte dal revisore e ricava in automatico riclassificazioni e indici.'),
        ('p', 'Si usa nella scheda «Verifiche periodiche trimestrali» di Strumenti di revisione, per il bilancio comparato '
              'da importare nella carta di lavoro 4.12.'),
        ('h', 'Come si compila'),
        ('l', ['Nel foglio «Stato patrimoniale» indicare società, date di inizio e fine dei due periodi, soglie di '
               'variazione da commentare (in euro e in percentuale) e firme.',
               'Inserire gli importi del periodo corrente e del periodo di confronto nelle celle gialle dello stato '
               'patrimoniale e del conto economico. I totali sono automatici.',
               'Nel conto economico gli importi si scrivono positivi, anche i costi: le formule li sottraggono. Solo le '
               'voci con (±) vanno scritte con il proprio segno (variazioni delle rimanenze, utili e perdite su cambi, '
               'imposte differite e anticipate).',
               'Nel patrimonio netto le perdite e la riserva negativa per azioni proprie si scrivono con il segno meno.',
               'Per ogni voce segnalata «da commentare» spiegare la variazione nella colonna «Commento alla variazione».',
               'Controllare le quadrature in fondo allo stato patrimoniale: attivo e passivo devono coincidere e l\'utile '
               'del conto economico deve essere uguale a quello indicato nel patrimonio netto (A.IX).'], 'num'),
        ('h', 'Quando una variazione è da commentare'),
        ('p', 'La variazione è segnalata quando, in valore assoluto, raggiunge la soglia in euro e, insieme, la soglia '
              'percentuale; se nel periodo di confronto la voce era zero basta la soglia in euro. Le soglie si scelgono '
              'in base alla significatività stabilita nella pianificazione.'),
        ('tab', ['Voce (esempio)', 'Corrente', 'Confronto', 'Variazione', 'Esito'], [
            ['Crediti verso clienti', '520.000', '410.000', '+110.000 (+26,8%)', 'da commentare'],
            ['Debiti tributari', '48.000', '45.500', '+2.500 (+5,5%)', '-'],
        ], [1, 1, 1, 1]),
        ('p', 'Esempio con soglie di 25.000 euro e 10%: la variazione dei crediti verso clienti supera entrambe le '
              'soglie e va commentata (ad esempio «fatturato di settembre superiore di un terzo, incassi a 60 giorni»); '
              'quella dei debiti tributari no.'),
        ('h', 'Il foglio «Indici»'),
        ('p', 'Il foglio «Indici» non si compila: riclassifica lo stato patrimoniale con il criterio finanziario e il conto '
              'economico a valore aggiunto, poi calcola gli indici di liquidità, solidità, redditività e rotazione per i '
              'due periodi. I giorni medi di incasso, pagamento e giacenza tengono conto della durata dei periodi. Se un '
              'indice non è calcolabile (ad esempio con denominatore zero) compare «n.d.».'),
        ('nota', 'Il vecchio file escludeva dai totali dei proventi finanziari le voci 16.b e 16.c, nei fogli nascosti '
                 'prendeva i debiti verso soci oltre l\'esercizio dalla riga delle obbligazioni convertibili e mostrava '
                 'errori di divisione per zero quando era vuoto: questi difetti sono stati corretti.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
    ], 'Bilancio comparato · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 9. Aging dei crediti e dei debiti
# =====================================================================

AG_RIGHE = 300
AG_ES = [
    dict(cod='C0012', rag='Alfa Distribuzione S.r.l.', doc='FT 2101', dd=D(2026, 11, 28), dil=60, imp=120400.00),
    dict(cod='C0012', rag='Alfa Distribuzione S.r.l.', doc='FT 1985', dd=D(2026, 10, 15), dil=60, imp=98250.40),
    dict(cod='C0027', rag='Beta Retail S.p.A.', doc='FT 1890', dd=D(2026, 9, 30), dil=30, imp=141900.00,
         note='sollecitato il 10/12: pagamento promesso a gennaio'),
    dict(cod='C0027', rag='Beta Retail S.p.A.', doc='FT 2150', dd=D(2026, 12, 12), dil=30, imp=100000.00),
    dict(cod='C0031', rag='Gamma Food S.r.l.', doc='FT 1502', dd=D(2026, 7, 31), dil=60, imp=46410.10),
    dict(cod='C0048', rag='Delta Market S.n.c.', doc='FT 0988', dd=D(2026, 4, 30), dil=60, imp=38120.00,
         note='in contenzioso: valutare la svalutazione'),
    dict(cod='C0063', rag='Zeta Servizi S.r.l.', doc='FT 2077', dd=D(2026, 11, 20), sc=D(2026, 12, 20), imp=12800.00),
]
FASCE = [('A scadere', None, 0), ('Scaduto da 1 a 30 giorni', 1, 30), ('da 31 a 60 giorni', 31, 60),
         ('da 61 a 90 giorni', 61, 90), ('da 91 a 120 giorni', 91, 120), ('oltre 120 giorni', 121, None)]


def ag_foglio(wb, nome, tipo, es):
    cli = tipo == 'crediti'
    ws, U = carta(wb, nome, [5, 10, 28, 11, 11, 9, 11, 11, 14, 9, 13, 12, 12, 12, 12, 12, 26],
                  'Aging dei %s' % ('crediti verso clienti' if cli else 'debiti verso fornitori'),
                  'Circolarizzazione clienti e fornitori · Anzianità delle partite aperte per fasce di scaduto', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 5),
        ('Data di riferimento', D(2026, 12, 31) if es else None, DATA, 1, 2, 3, 5),
    ], [
        ('Saldo %s nel bilancio di verifica' % ('crediti verso clienti' if cli else 'debiti verso fornitori'),
         557880.50 if es else None, EURO, 6, 8, 9, 10),
    ], U)
    firme(ws, 5, 12, 13, 14, 17, es, date=('15/01/2027', '22/01/2027'))
    RIF, BV = '$C$6', '$I$5'
    r0, n = 15, AG_RIGHE
    rf, rt = r0 + n - 1, r0 + n
    rng = lambda c: '$%s$%d:$%s$%d' % (c, r0, c, rf)
    caselle = [
        (1, 3, 'Totale delle partite aperte', '=$I$%d' % rt, EURO),
        (4, 6, 'Differenza con il bilancio di verifica', '=IF(%s="","",$I$%d-%s)' % (BV, rt, BV), EURO),
        (7, 8, 'Quota scaduta', '=IF(N($I$%d)=0,"",SUM($L$%d:$P$%d)/$I$%d)' % (rt, rt, rt, rt), PERC),
        (9, 10, 'Scaduto da almeno 90 giorni', '=SUMIF(%s,">=90",%s)' % (rng('J'), rng('I')), EURO),
        (11, 12, 'Righe senza scadenza', '=SUMPRODUCT((%s<>"")*(%s=""))' % (rng('I'), rng('H')), NUM0),
    ]
    if cli:
        caselle.append((13, 17, 'Esito dei controlli',
                        '=IF(COUNT(%s)=0,"in attesa dei dati",IF(%s="","manca il saldo del bilancio di verifica",'
                        'IF(ABS(D9)>=1,"da verificare: differenza con il bilancio",IF(K9>0,"da completare: righe senza scadenza",'
                        'IF($P$%d>0,"verificare la svalutazione dello scaduto oltre 120 giorni","ok")))))' % (rng('I'), BV, rt), None))
    else:
        caselle.append((13, 17, 'Segnale art. 3, c. 4, lett. b CCII (scaduto da almeno 90 giorni oltre il non scaduto)',
                        '=IF(COUNT(%s)=0,"in attesa dei dati",IF(I9>$K$%d,"SEGNALE: riportarlo nel test dei segnali di crisi",'
                        '"nessun segnale"))' % (rng('I'), rt), None))
    kpi(ws, 8, caselle)
    ws.row_dimensions[8].height = 34
    esito_box(ws, 'M9')
    esiti(ws, 'M9', ok=('nessun',))
    legenda(ws, 11, 1, U)
    unisci(ws, 13, 12, 16)
    cella(ws, 13, 12, 'Scaduto', font(9, True, NAVY), bg=F_TOT, al=Alignment(horizontal='center'))
    stile_area(ws, 13, 12, 16, bg=F_TOT)
    sog = 'cliente' if cli else 'fornitore'
    cols = [
        dict(t='N.', tipo='n'),
        dict(t='Codice %s' % sog, k='cod'),
        dict(t='Ragione sociale', k='rag'),
        dict(t='Numero del documento', k='doc', al='center'),
        dict(t='Data del documento', k='dd', fmt=DATA, al='center'),
        dict(t='Dilazione (giorni)', k='dil', fmt=NUM0, al='center'),
        dict(t='Data di scadenza (se diversa)', k='sc', fmt=DATA, al='center'),
        dict(t='Scadenza usata', tipo='calc', fmt=DATA, al='center',
             f=lambda r: '=IF(G{0}<>"",G{0},IF(AND(E{0}<>"",F{0}<>""),E{0}+F{0},""))'.format(r)),
        dict(t='Importo residuo', k='imp', fmt=EURO),
        dict(t='Giorni di scaduto', tipo='calc', fmt=NUM0, al='center',
             f=lambda r: '=IF(OR(H{0}="",I{0}="",{rif}=""),"",{rif}-H{0})'.format(r, rif=RIF)),
    ]
    for i, (et, lo, hi) in enumerate(FASCE):
        if lo is None:
            f = lambda r: '=IF(J{0}="","",IF(J{0}<=0,I{0},0))'.format(r)
        elif hi is None:
            f = (lambda lo: lambda r: '=IF(J{0}="","",IF(J{0}>={1},I{0},0))'.format(r, lo))(lo)
        else:
            f = (lambda lo, hi: lambda r: '=IF(J{0}="","",IF(AND(J{0}>={1},J{0}<={2}),I{0},0))'.format(r, lo, hi))(lo, hi)
        cols.append(dict(t=et, tipo='calc', fmt=EURO, f=f))
    cols.append(dict(t='Note', k='note', wrap=True))
    intestazione_tabella(ws, r0 - 1, cols, altezza=44)
    righe_tabella(ws, r0, n, cols, es)
    riga_totale(ws, rt, 8, U, {c: '=SUM(%s%d:%s%d)' % (c, r0, c, rf) for c in 'IKLMNOP'})
    unisci(ws, rt + 1, 1, 10)
    cella(ws, rt + 1, 1, '% sul totale', font(9, True, GREY2), al=Alignment(horizontal='right'))
    for c in 'KLMNOP':
        cella(ws, rt + 1, ws[c + '1'].column, '=IF(N($I${0})=0,"",{1}{0}/$I${0})'.format(rt, c), font(9, True, GREY2),
              fmt=PERC, bg=F_CALC, al=Alignment(horizontal='right'), bordo=True)
    ws.freeze_panes = 'D%d' % r0
    ws.auto_filter.ref = 'A%d:Q%d' % (r0 - 1, rf)
    stampa(ws, 'A1:Q%d' % (rt + 1), titoli='%d:%d' % (r0 - 1, r0 - 1),
           piede='Aging dei %s' % ('crediti verso clienti' if cli else 'debiti verso fornitori'))
    nascondi_vuote(ws, r0, rf, es)


def aging(file):
    wb = nuovo()
    proprieta(wb, 'Aging dei crediti e dei debiti', 'Circolarizzazione clienti e fornitori · anzianità delle partite aperte')
    ag_foglio(wb, 'Crediti', 'crediti', None)
    ag_foglio(wb, 'Debiti', 'debiti', None)
    ag_foglio(wb, 'Esempio', 'crediti', AG_ES)
    istruzioni(wb, 'Istruzioni · Aging dei crediti e dei debiti', 'Circolarizzazione clienti e fornitori · passaggio 16', [
        ('h', 'A che cosa serve'),
        ('p', 'Il file distribuisce le partite aperte dei clienti e dei fornitori alla data di riferimento per fasce di '
              'anzianità: a scadere e scaduto da 1 a 30, da 31 a 60, da 61 a 90, da 91 a 120 e oltre 120 giorni. Serve '
              'al revisore per valutare la recuperabilità dei crediti e la capienza del fondo svalutazione e, per i '
              'debiti, per il segnale di crisi sui fornitori dell\'art. 3, comma 4, lettera b del Codice della crisi.'),
        ('p', 'Si usa nella scheda «Circolarizzazione clienti e fornitori» di Strumenti di revisione, al passaggio 16: '
              'il file si può chiedere compilato alla società.'),
        ('h', 'Come si compila'),
        ('l', ['In ciascun foglio indicare società, data di riferimento e saldo del bilancio di verifica.',
               'Inserire una partita aperta per riga (fattura, nota di credito con il segno meno, acconto): codice e '
               'ragione sociale, numero e data del documento, importo residuo.',
               'Per la scadenza basta la dilazione in giorni: la data si calcola dalla data del documento. Se la '
               'scadenza è diversa, ad esempio fine mese, scriverla nella colonna «Data di scadenza»: prevale sulla '
               'dilazione.',
               'Giorni di scaduto e fasce si calcolano da soli; i totali e le percentuali sono in fondo alla tabella.',
               'Se il gestionale produce già lo scadenziario, incollare solo i valori nelle colonne gialle.'], 'num'),
        ('h', 'Controlli automatici'),
        ('l', ['Differenza tra il totale delle partite e il saldo del bilancio di verifica.',
               'Quota scaduta, scaduto da almeno 90 giorni e righe senza scadenza.',
               'Crediti: lo scaduto oltre 120 giorni chiede una verifica della svalutazione.',
               'Debiti: se lo scaduto da almeno 90 giorni supera il non scaduto compare «SEGNALE», da riportare nel test dei '
               'segnali di crisi delle verifiche periodiche.']),
        ('nota', 'Il vecchio file chiedeva di ripartire a mano ogni importo nelle fasce e aveva due colonne «+120 gg»; ora '
                 'le fasce si calcolano dalla data di scadenza e dalla data di riferimento.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra sette partite di crediti verso clienti al 31/12/2026: una fattura di aprile '
              'scaduta da oltre 120 giorni e in contenzioso fa scattare la richiesta di verificare la svalutazione.'),
    ], 'Aging · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 10. Check list per la sottoscrizione delle dichiarazioni fiscali
# =====================================================================

DR_SOC = 16
DOC_DICH = ['Modello Redditi', 'Modello IRAP', 'Brogliaccio delle variazioni in aumento e in diminuzione',
            'Dichiarazioni dell\'anno precedente', 'Prospetto IRAP del consulente del lavoro (deduzioni per il personale)',
            'Modello 770 dipendenti', 'Modello 770 autonomi', 'Modello CNM (consolidato)',
            'Ricevute di presentazione delle dichiarazioni']
STATI_DOC = ['Ricevuto', 'Mancante', 'N.A.']
STATI_CHK = ['Fatto', 'Anomalia', 'N.A.']
CONTROLLI = (
    [('Redditi', 'Generale', 'Verificare l\'eventuale adesione al concordato preventivo biennale'),
     ('Redditi', 'Frontespizio', 'Verificare la casella ISA del frontespizio e le cause di esclusione indicate nel rigo RF1'),
     ('Redditi', 'Frontespizio', 'Verificare la data di approvazione del bilancio con il verbale dell\'assemblea'),
     ('Redditi', 'Frontespizio', 'Verificare i dati del legale rappresentante'),
     ('Redditi', 'Frontespizio', 'Verificare i dati di firma della società di revisione e del responsabile dell\'incarico'),
     ('Redditi', 'Quadro RF', 'Verificare il codice attività (rigo RF1)'),
     ('Redditi', 'Quadro RF', 'Verificare che l\'utile o la perdita del conto economico sia riportato correttamente'),
     ('Redditi', 'Quadro RF', 'Verificare che l\'importo del rigo RF2 coincida con quello indicato negli ISA'),
     ('Redditi', 'Quadro RF', 'Verificare che le imposte del rigo RF16 coincidano con quelle di bilancio'),
     ('Redditi', 'Quadro RF', 'Verificare le perdite di esercizi precedenti'),
     ('Redditi', 'Quadro RF', 'Verificare le variazioni in aumento e in diminuzione con il brogliaccio'),
     ('Redditi', 'Quadro RF', 'Verificare gli interessi passivi deducibili (righi RF118-RF124)'),
     ('Redditi', 'Quadro RN', 'Verificare che il rigo RN1 coincida con il rigo RF63'),
     ('Redditi', 'Quadro RN', 'Verificare i versamenti degli acconti con gli F24 e i mastrini'),
     ('Redditi', 'Quadro RN', 'Verificare l\'eccedenza dell\'anno precedente e le compensazioni'),
     ('Redditi', 'Quadro RO', 'Verificare il quadro RO con la visura aggiornata (amministratori e collegio sindacale)'),
     ('Redditi', 'Quadro RS', 'Se nei righi RF51-RF69 ci sono importi rilevanti, verificare i prospetti del quadro RS con il '
                              'bilancio'),
     ('Redditi', 'Quadro RS', 'Verificare i ricavi del rigo RS107 con il bilancio'),
     ('Redditi', 'Quadro RS', 'Verificare il test di operatività (rigo RS123)'),
     ('Redditi', 'Quadro RS', 'Verificare le riserve in sospensione d\'imposta (rigo RS140) con il patrimonio netto della nota '
                              'integrativa'),
     ('Redditi', 'Quadro RU', 'Verificare i crediti d\'imposta del quadro RU'),
     ('IRAP', 'Frontespizio', 'Verificare i dati del legale rappresentante'),
     ('IRAP', 'Frontespizio', 'Verificare i dati di firma della società di revisione e del responsabile dell\'incarico'),
     ('IRAP', 'Quadro IC', 'Verificare i dati del quadro IC con il bilancio'),
     ('IRAP', 'Quadro IC', 'Verificare i componenti positivi e negativi con il brogliaccio'),
     ('IRAP', 'Quadro IC', 'Verificare le deduzioni per il personale (rigo IC69 e quadro IS) con il prospetto del consulente '
                           'del lavoro'),
     ('IRAP', 'Quadro IR', 'Verificare il codice aliquota del rigo IR1 (di norma codice 1)'),
     ('IRAP', 'Quadro IR', 'Verificare i versamenti degli acconti con gli F24 e i mastrini'),
     ('IRAP', 'Quadro IR', 'Verificare l\'eccedenza dell\'anno precedente e le compensazioni')]
    + [(m, ['Frontespizio', 'Frontespizio', 'Frontespizio', 'Quadro ST', 'Quadro SX'][i], t) for m in ('770 autonomi', '770 dipendenti') for i, t in enumerate([
        'Verificare i dati del legale rappresentante',
        'Verificare i dati di firma della società di revisione e del responsabile dell\'incarico',
        'Verificare il tipo di invio (unico o separato) e l\'eventuale altro incaricato',
        'Verificare le ritenute indicate con i versamenti F24 e i mastrini',
        'Verificare il credito dell\'anno precedente e le compensazioni'])]
    + [('CNM', 'Frontespizio', 'Verificare i dati del legale rappresentante'),
       ('CNM', 'Frontespizio', 'Verificare i dati di firma della società di revisione e del responsabile dell\'incarico'),
       ('CNM', 'Quadro NF', 'Verificare i redditi delle controllate (quadro NF) e il reddito complessivo'),
       ('CNM', 'Quadro CN', 'Verificare il quadro CN'),
       ('CNM', 'Quadro CS', 'Verificare il quadro CS')]
)
DR_ES_SOC = [
    dict(soc='Alfa S.r.l.', inv=D(2026, 10, 6), sol=None, doc=['Ricevuto'] * 4 + ['Ricevuto', 'Ricevuto', 'N.A.', 'N.A.', 'Ricevuto'],
         att='Ricevuto'),
    dict(soc='Beta S.p.A.', inv=D(2026, 10, 6), sol=D(2026, 10, 20), doc=['Ricevuto', 'Ricevuto', 'Mancante', 'Ricevuto',
                                                                         'Ricevuto', 'Ricevuto', 'Ricevuto', 'N.A.', None],
         att='Ricevuto', note='sollecitato il brogliaccio delle variazioni'),
    dict(soc='Gamma S.r.l.', inv=D(2026, 10, 8), sol=None, doc=[None] * 9, att=None),
]


def dr_documenti(wb, nome, es):
    ws, U = carta(wb, nome, [5, 26, 12, 12, 11] + [11] * 9 + [20, 26],
                  'Sottoscrizione delle dichiarazioni fiscali · Documenti ricevuti',
                  'Dichiarazioni dei redditi · Memorandum sulla sottoscrizione', es)
    ident(ws, 5, [
        ('Periodo d\'imposta', 2025 if es else None, INT, 1, 2, 3, 4),
        ('Scadenza della presentazione', D(2026, 10, 31) if es else None, DATA, 1, 2, 3, 4),
    ], [], U)
    ws['C5'].alignment = Alignment(horizontal='left', vertical='center')
    firme(ws, 5, 12, 13, 14, 16, es, date=('31/10/2026', '31/10/2026'))
    r0, n = 13, DR_SOC
    rf = r0 + n - 1
    kpi(ws, 8, [
        (1, 2, 'Società', '=COUNTA($B$%d:$B$%d)' % (r0, rf), NUM0),
        (3, 5, 'Attestazioni ricevute', '=COUNTIF($E$%d:$E$%d,"Ricevuto")' % (r0, rf), NUM0),
        (6, 9, 'Documenti mancanti', '=COUNTIF($F$%d:$N$%d,"Mancante")' % (r0, rf), NUM0),
        (10, 13, 'Società con la documentazione completa', '=COUNTIF($O$%d:$O$%d,"ok")' % (r0, rf), NUM0),
        (14, 16, 'Esito', '=IF(A9=0,"in attesa dei dati",IF(J9=A9,"ok","da completare: "&(A9-J9)&" società"))', None),
    ])
    esito_box(ws, 'N9')
    legenda(ws, 11, 1, U)
    cols = [dict(t='N.', tipo='n'), dict(t='Società', k='soc'),
            dict(t='Email con l\'attestazione inviata il', k='inv', fmt=DATA, al='center'),
            dict(t='Sollecito inviato il', k='sol', fmt=DATA, al='center'),
            dict(t='Attestazione ricevuta', k='att', al='center')]
    cols += [dict(t=t, k='d%d' % i, al='center') for i, t in enumerate(DOC_DICH)]
    cols += [dict(t='Stato', tipo='calc', al='center', wrap=True,
                  f=lambda r: ('=IF(B{0}="","",IF(COUNTIF(E{0}:N{0},"Mancante")>0,"da completare: "&IF(COUNTIF(E{0}:N{0},'
                               '"Mancante")=1,"manca 1 documento","mancano "&COUNTIF(E{0}:N{0},"Mancante")&" documenti"),'
                               'IF(COUNTBLANK(E{0}:N{0})>0,"da completare: "&COUNTBLANK(E{0}:N{0})'
                               '&IF(COUNTBLANK(E{0}:N{0})=1," voce"," voci")&" da indicare","ok")))').format(r)),
             dict(t='Note', k='note', wrap=True)]
    dati = []
    for x in (es or []):
        d = dict(x)
        for i, v in enumerate(x['doc']):
            d['d%d' % i] = v
        dati.append(d)
    intestazione_tabella(ws, r0 - 1, cols, altezza=70)
    righe_tabella(ws, r0, n, cols, dati)
    for r in range(r0, rf + 1):
        ws.row_dimensions[r].height = 30
    lista(ws, STATI_DOC, 'E%d:N%d' % (r0, rf))
    esiti(ws, 'E%d:N%d' % (r0, rf), ok=('Ricevuto',), ko=('Mancante',))
    esiti(ws, 'O%d:O%d' % (r0, rf), **ESITI_STD)
    ws.freeze_panes = 'C%d' % r0
    stampa(ws, 'A1:P%d' % rf, titoli='%d:%d' % (r0 - 1, r0 - 1), piede='Sottoscrizione delle dichiarazioni · Documenti')
    nascondi_vuote(ws, r0, rf, dati if es else None)


def dr_controlli(wb, nome, foglio_doc, es):
    n_soc = DR_SOC
    ws, U = carta(wb, nome, [5, 13, 13, 56] + [9] * n_soc,
                  'Sottoscrizione delle dichiarazioni fiscali · Controlli',
                  'Dichiarazioni dei redditi · Un controllo per riga, una società per colonna', es)
    etichetta_valore(ws, 5, 1, 3, 'Periodo d\'imposta', 4, 4, "='%s'!C5" % foglio_doc, tipo='calc', fmt=INT)
    r_soc = 8
    r0 = r_soc + 1
    nc = len(CONTROLLI)
    rf = r0 + nc - 1
    teste = ['N.', 'Modello', 'Quadro', 'Controllo'] + [
        "=IF('%s'!B%d=\"\",\"Società %d\",'%s'!B%d)" % (foglio_doc, 13 + i, i + 1, foglio_doc, 13 + i) for i in range(n_soc)]
    intestazione_tabella(ws, r_soc, [dict(t=t) for t in teste], altezza=60)
    for c in range(5, 5 + n_soc):
        ws.cell(row=r_soc, column=c).alignment = Alignment(horizontal='center', vertical='center', wrap_text=True, textRotation=90)
    ws.row_dimensions[r_soc].height = 90
    prec = None
    for i, (mod, quadro, testo) in enumerate(CONTROLLI):
        r = r0 + i
        cella(ws, r, 1, i + 1, font(8, False, GREY), fmt=INT, bg=F_CALC, al=Alignment(horizontal='center', vertical='center'), bordo=True)
        cella(ws, r, 2, mod, font(8, mod != prec, NAVY), bg=F_CALC, al=Alignment(vertical='center'), bordo=True)
        cella(ws, r, 3, quadro, font(8, False, GREY2), bg=F_CALC, al=Alignment(vertical='center'), bordo=True)
        cella(ws, r, 4, testo, font(9), al=Alignment(vertical='center', wrap_text=True), bordo=True)
        for c in range(5, 5 + n_soc):
            v = None
            if es and c - 5 < len(es):
                v = es[c - 5][i] if i < len(es[c - 5]) else None
            cella(ws, r, c, v, font(8, False, C_INPUT), bg=F_INPUT, al=Alignment(horizontal='center', vertical='center'), bordo=True)
        ws.row_dimensions[r].height = 26 if len(testo) > 62 else 15
        if mod != prec and prec is not None:
            for c in range(1, 5 + n_soc):
                ws.cell(row=r, column=c).border = Border(left=SOTTILE, right=SOTTILE, bottom=SOTTILE,
                                                         top=Side(style='medium', color=GOLD))
        prec = mod
    ult = L(4 + n_soc)
    lista(ws, STATI_CHK, 'E%d:%s%d' % (r0, ult, rf))
    esiti(ws, 'E%d:%s%d' % (r0, ult, rf), ok=('Fatto',), ko=('Anomalia',))
    # riepilogo per società
    rr = rf + 1
    righe_riep = [('Controlli fatti', 'COUNTIF({c}{a}:{c}{b},"Fatto")', NUM0),
                  ('Anomalie', 'COUNTIF({c}{a}:{c}{b},"Anomalia")', NUM0),
                  ('Non applicabili', 'COUNTIF({c}{a}:{c}{b},"N.A.")', NUM0),
                  ('Da fare', 'COUNTBLANK({c}{a}:{c}{b})', NUM0),
                  ('Avanzamento', '({c}{x1}+{c}{x2}+{c}{x3})/%d' % nc, PERC)]
    for j, (et, f, fmt) in enumerate(righe_riep):
        r = rr + j
        unisci(ws, r, 1, 4)
        cella(ws, r, 1, et, font(9, True, NAVY), bg=F_TOT, al=Alignment(horizontal='right', vertical='center'))
        stile_area(ws, r, 1, 4, bg=F_TOT)
        for c in range(5, 5 + n_soc):
            col = L(c)
            ff = f.format(c=col, a=r0, b=rf, x1=rr, x2=rr + 1, x3=rr + 2)
            cella(ws, r, c, '=' + ff, font(8, True), fmt=fmt, bg=F_TOT,
                  al=Alignment(horizontal='center', vertical='center'), bordo=True)
        ws.row_dimensions[r].height = 16
    diverso_da_zero(ws, 'E%d:%s%d' % (rr + 1, ult, rr + 1), 0.5)
    ws.freeze_panes = 'E%d' % r0
    stampa(ws, 'A1:%s%d' % (ult, rr + len(righe_riep) - 1), titoli='%d:%d' % (r_soc, r_soc),
           piede='Sottoscrizione delle dichiarazioni · Controlli')
    if es:
        for c in range(5 + len(es), 5 + n_soc):
            ws.column_dimensions[L(c)].hidden = True
        stampa(ws, 'A1:%s%d' % (L(4 + len(es)), rr + len(righe_riep) - 1), titoli='%d:%d' % (r_soc, r_soc),
               piede='Sottoscrizione delle dichiarazioni · Controlli')


def dichiarazioni(file):
    wb = nuovo()
    proprieta(wb, 'Sottoscrizione delle dichiarazioni fiscali', 'Documenti ricevuti e controlli sulle dichiarazioni')
    dr_documenti(wb, 'Documenti ricevuti', None)
    dr_controlli(wb, 'Controlli', 'Documenti ricevuti', None)
    dr_documenti(wb, 'Esempio documenti', DR_ES_SOC)
    nc = len(CONTROLLI)
    # indici: Redditi 0-20, IRAP 21-28, 770 autonomi 29-33, 770 dipendenti 34-38, CNM 39-43
    alfa = ['Fatto'] * nc
    alfa[29:34] = ['N.A.'] * 5
    alfa[39:44] = ['N.A.'] * 5
    beta = ['Fatto'] * nc
    beta[8] = 'Anomalia'
    beta[10] = None
    beta[39:44] = ['N.A.'] * 5
    gamma = ['Fatto'] * 12 + [None] * (nc - 12)
    es_chk = [alfa, beta, gamma]
    dr_controlli(wb, 'Esempio controlli', 'Esempio documenti', es_chk)
    istruzioni(wb, 'Istruzioni · Sottoscrizione delle dichiarazioni', 'Dichiarazioni dei redditi · Memorandum sulla '
                                                                       'sottoscrizione', [
        ('h', 'A che cosa serve'),
        ('p', 'Il file tiene traccia, società per società, della richiesta dell\'attestazione e dei documenti necessari per '
              'sottoscrivere le dichiarazioni fiscali (Redditi, IRAP, 770 e consolidato) e dei controlli svolti su ciascun '
              'modello prima della firma.'),
        ('p', 'Si usa nella scheda «Dichiarazioni dei redditi» di Strumenti di revisione, insieme al memorandum sulla '
              'sottoscrizione della dichiarazione dei redditi (passaggio 1).'),
        ('h', 'Come si compila'),
        ('l', ['Nel foglio «Documenti ricevuti» indicare il periodo d\'imposta e la scadenza della presentazione, poi una '
               'società per riga con la data dell\'email con l\'attestazione e dell\'eventuale sollecito.',
               'Per l\'attestazione e per ogni documento scegliere Ricevuto, Mancante oppure N.A. se il documento non '
               'riguarda la società (ad esempio il 770 autonomi senza compensi a professionisti). La colonna «Stato» '
               'indica cosa manca.',
               'Nel foglio «Controlli» le società compaiono da sole in colonna, nello stesso ordine. Per ogni controllo '
               'scegliere Fatto, Anomalia oppure N.A.; le anomalie vanno descritte nel memorandum o in una nota.',
               'In fondo al foglio «Controlli» il riepilogo conta per ogni società controlli fatti, anomalie, non '
               'applicabili, controlli ancora da fare e avanzamento.'], 'num'),
        ('nota', 'I numeri dei righi (RF1, RF16, RF63, RS107, IC69 e gli altri) sono quelli dei modelli dell\'anno scorso: '
                 'verificarli ogni anno sulle istruzioni dei modelli in uso.'),
        ('h', 'Le scelte degli elenchi'),
        ('tab', ['Valore', 'Significato'], [
            ['Ricevuto / Fatto', 'Documento acquisito oppure controllo svolto senza rilievi.'],
            ['Mancante / Anomalia', 'Documento non ancora ricevuto oppure controllo con un rilievo da risolvere prima della '
                                    'firma.'],
            ['N.A.', 'Non applicabile alla società.'],
            ['cella vuota', 'Ancora da fare.'],
        ], [1, 3]),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'I fogli di esempio'),
        ('p', 'Gli esempi mostrano tre società: Alfa ha tutto, Beta ha un documento mancante e un\'anomalia sul confronto '
              'tra le imposte del rigo RF16 e il bilancio, Gamma è ancora all\'inizio dei controlli.'),
    ], 'Sottoscrizione delle dichiarazioni · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 11. Ciclo delle verifiche periodiche (area 4)
# =====================================================================

# codice | voce | frequenza (T tutti i trimestri, 2, 1, NA non applicabile; S sezione, H sottotitolo) | note
CICLO = '''
4.1|Libri sociali|S|
4.1.1|Libro dei soci|T|
4.1.2|Libro dei verbali delle assemblee e delle decisioni dei soci|T|
4.1.3|Libro dei verbali delle riunioni del consiglio di amministrazione|T|
4.1.4|Libro degli obbligazionisti e certificati obbligazionari|T|
4.1.5|Libro dei verbali delle assemblee degli obbligazionisti|T|
4.1.6|Libro del collegio sindacale|T|
4.1.7|Libro delle determine dell'amministratore unico|T|
4.1.11|Libri diversi|T|
4.2|Libri e registri contabili|S|
4.2.1|Libro degli inventari|1|
4.2.2|Libro giornale e sezionali|1|
4.2.3|Registro dei beni ammortizzabili|1|
4.2.4|Registro delle fatture emesse|T|
4.2.5|Registro dei corrispettivi (corrispettivi telematici)|T|
4.2.6|Registro delle fatture di acquisto|T|
4.2.7|Registro delle fatture emesse intra ed extra UE|T|
4.2.8|Registro delle fatture di acquisto intra ed extra UE|T|
4.2.9|Registro degli omaggi|1|
4.2.10|Registri di acquisto e cessione di beni usati|H|
4.2.10.1|Regime analitico|1|
4.2.10.2|Regime forfetario|1|
4.2.10.3|Regime globale|1|
4.2.11|Registro delle fatture in sospeso|1|
4.2.12|Registro riepilogativo delle operazioni IVA|T|
4.2.13|Registro delle società controllanti (IVA di gruppo)|1|
4.2.14|Registro delle merci in conto lavorazione|T|
4.2.15|Registro delle merci in deposito|T|
4.2.16|Registri multiaziendali dei centri di elaborazione dati|T|
4.2.17|Registri di carico e scarico dei centri di elaborazione dati|T|
4.2.18|Registro delle lettere d'intento ricevute|T|
4.2.19|Registro delle lettere d'intento emesse|T|
4.2.20|Libro unico del lavoro|T|
4.2.31|Scritture ausiliarie di magazzino|1|
4.2.32|Registro di carico e scarico dei rifiuti|T|
4.3|Adempimenti IVA|S|
4.3.1|Liquidazioni periodiche dell'imposta|T|
4.3.2|Acconto IVA|H|
4.3.2.1|Metodo storico|1|
4.3.2.2|Metodo previsionale|1|
4.3.2.3|Metodo delle operazioni effettuate|1|
4.3.2.4|Contribuenti mensili con contabilità presso terzi|1|
4.3.3|Richiesta di rimborso dell'imposta|1|
4.3.4|Plafond per le esportazioni|1|
4.3.5|Elenchi riepilogativi Intrastat|T|
4.3.8|Comunicazioni IVA (liquidazioni periodiche e altre)|T|Comunicazioni LIPE con le ricevute
4.3.9|Dichiarazione IVA annuale|1|
4.4|Adempimenti dell'imposta di registro|S|
4.4.1|Registrazione dei contratti di locazione|T|
4.4.2|Registrazione delle delibere di distribuzione dei dividendi|1|
4.4.3|Registrazione di altre operazioni|T|
4.5|Adempimenti delle imposte dirette|S|
4.5.1|Dichiarazione dei redditi annuale|1|
4.5.4|Dichiarazione dei sostituti d'imposta (modello 770)|1|
4.5.5|Consolidato fiscale|H|
4.5.5.1|Società controllata|1|
4.5.5.2|Società controllante|1|
4.5.6|Tassazione per trasparenza|H|
4.5.6.1|Adempimenti della società|1|
4.5.6.2|Adempimenti dei soci|1|
4.5.11|Comunicazioni all'amministrazione finanziaria|1|
4.6|Adempimenti delle imposte diverse|S|
4.6.1|IMU|H|
4.6.1.1|Acconti e saldi|2|
4.6.1.2|Dichiarazioni|1|
4.6.3|Canone unico patrimoniale (ex imposta sulla pubblicità)|2|
4.6.4|Imposte sostitutive|1|
4.6.5|TARI|2|
4.6.11|MUD (dichiarazione ambientale)|1|
4.6.21|CONAI|1|
4.7|Versamenti e compensazioni|S|
4.7.1|Versamenti di imposte e contributi|NA|
4.7.2|Compensazioni|T|
4.7.11|Versamenti F24 di tributi e contributi|T|
4.7.12|Quadratura tra contabilità generale e F24|T|
4.7.13|UniEmens e contributi previdenziali complementari|T|
4.7.14|Contributi degli agenti (Enasarco)|1|
4.7.15|Certificazione unica (CU) e altre certificazioni|1|
4.7.31|Ritenute sui lavoratori autonomi|T|
4.8|Adempimenti societari|S|
4.8.1|Adempimenti del bilancio d'esercizio|1|
4.8.2|Deposito del bilancio consolidato|1|
4.8.3|Deposito degli atti societari|1|
4.9|Cassa|S|
4.9.1|Cassa contanti|T|
4.9.2|Cassa valori bollati|T|
4.9.3|Cassa assegni|T|
4.9.4|Cassa titoli|T|
4.9.5|Sospesi di cassa|T|
4.10|Banche|S|
4.10.1|Rapporti bancari, affidamenti e garanzie|T|
4.10.2|Rapporti bancari e fideiussioni|T|
4.10.3|Mutui ipotecari e chirografari|T|
4.10.4|Contratti di leasing|T|
4.10.5|Contratti di factoring|T|
4.10.6|Strumenti finanziari derivati|1|
4.10.7|Riconciliazioni tra banche e contabilità|T|
4.10.8|Altro|T|
4.11|Garanzie assicurative|S|
4.11.1|Polizze degli automezzi|T|
4.11.2|Polizze per rischi diversi|T|
4.12|Situazioni periodiche economiche, patrimoniali e finanziarie|S|
4.12.1|Bilancio periodico ordinario|T|
4.12.2|Bilancio periodico abbreviato|NA|
4.12.11|Dati di periodo: check list delle situazioni economiche, patrimoniali e finanziarie|T|
4.12.12|Osservazioni e commenti|T|
4.13|Organismo di vigilanza|S|
4.13.1|Commenti alla relazione periodica dell'organismo di vigilanza|1|
4.14|Antiriciclaggio|S|
4.14.1|Operazioni sospette rilevate e segnalate|T|
4.14.6|Controlli sui destinatari degli obblighi del D.Lgs. 231/2007|T|
4.15|Commenti e osservazioni|S|
4.15|Commenti e osservazioni ulteriori o conclusivi|T|
4.31|Test periodici sulle procedure del sistema di controllo interno|S|
4.31.1|Ciclo vendite: test della procedura|NA|
4.31.2|Ciclo acquisti: test della procedura|NA|
4.31.3|Ciclo magazzino: test della procedura|NA|
4.31.4|Ciclo tesoreria: test della procedura|NA|
4.31.5|Ciclo personale dipendente: test della procedura|NA|
4.97|Altre carte|S|
4.97|Discussioni del team|T|
4.98|Allegati liberi non associati a carte di lavoro|T|
4.99|Tempi di revisione|T|
'''
FREQ = {'T': 'Tutti i trimestri', '2': 'Due trimestri', '1': 'Un trimestre', 'NA': 'Non applicabile'}
STATI_TRIM = ['Previsto', 'Fatto']


def ciclo_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [9, 50, 16, 10, 10, 10, 10, 9, 10, 8, 20, 32],
                  'Ciclo delle verifiche periodiche · Area 4',
                  'Verifiche periodiche · Quali libri e adempimenti verificare e in quali trimestri', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 1, 2, 2),
        ('Esercizio', 2026 if es else None, INT, 1, 1, 2, 2),
    ], [], U)
    ws['B6'].alignment = Alignment(horizontal='left', vertical='center')
    firme(ws, 5, 3, 4, 5, 8, es, date=('15/10/2026', '20/10/2026'))
    voci = [l.split('|') for l in CICLO.strip().split('\n')]
    r0 = 14
    rf = r0 + len(voci) - 1
    kpi(ws, 8, [
        (1, 2, 'Voci applicabili', '=COUNTIF($H$%d:$H$%d,">0")' % (r0, rf), NUM0),
        (3, 4, 'Verifiche richieste nell\'anno', '=SUM($H$%d:$H$%d)' % (r0, rf), NUM0),
        (5, 6, 'Verifiche fatte', '=SUM($J$%d:$J$%d)' % (r0, rf), NUM0),
        (7, 8, 'Avanzamento', '=IF(N(C9)=0,"",E9/C9)', PERC),
        (9, 10, 'Voci da pianificare', '=COUNTIF($K$%d:$K$%d,"da pianificare*")' % (r0, rf), NUM0),
        (11, 12, 'Esito', '=IF(N(C9)=0,"in attesa dei dati",IF(I9>0,"da pianificare: "&I9&IF(I9=1," voce"," voci"),IF(E9>=C9,"ok: ciclo completato",'
                          '"in corso: "&FIXED(G9*100,0)&"%% fatto")))', None),
    ])
    esito_box(ws, 'K9')
    esiti(ws, 'K9', warn=('in corso',))
    legenda(ws, 11, 1, U)
    teste = ['Codice', 'Voce', 'Frequenza', '1° trimestre (31/03)', '2° trimestre (30/06)', '3° trimestre (30/09)',
             '4° trimestre (31/12)', 'Verifiche richieste', 'Verifiche previste o fatte', 'Fatte', 'Esito',
             'Allegati da inserire e note']
    intestazione_tabella(ws, r0 - 1, [dict(t=t) for t in teste], altezza=44)
    visibili = 0
    for i, (cod, voce, fr, nota) in enumerate(voci):
        r = r0 + i
        if fr in ('S', 'H'):
            sez = fr == 'S'
            cella(ws, r, 1, cod if not (sez and cod in ('4.15', '4.97')) else None, font(9, True, 'FFFFFF' if sez else NAVY),
                  bg=NAVY2 if sez else F_TOT, al=Alignment(vertical='center'))
            unisci(ws, r, 2, U)
            cella(ws, r, 2, voce if not sez else voce.upper(), font(9, True, 'FFFFFF' if sez else NAVY),
                  bg=NAVY2 if sez else F_TOT, al=Alignment(vertical='center'))
            stile_area(ws, r, 1, U, bg=NAVY2 if sez else F_TOT)
            ws.row_dimensions[r].height = 17
        else:
            cella(ws, r, 1, cod, font(9, False, GREY2), fmt='@', bg=F_CALC, al=Alignment(horizontal='left', vertical='center'),
                  bordo=True)
            cella(ws, r, 2, voce, font(9), al=Alignment(vertical='center', wrap_text=True), bordo=True)
            cella(ws, r, 3, FREQ[fr], font(9, False, C_INPUT), bg=F_INPUT, al=Alignment(horizontal='center', vertical='center'),
                  bordo=True)
            for c in range(4, 8):
                v = None
                if es and (cod.startswith('4.1.') or cod.startswith('4.2.')):
                    if fr == 'T':
                        v = ['Fatto', 'Fatto', 'Fatto', 'Previsto'][c - 4]
                    elif fr == '1':
                        v = 'Fatto' if c == 5 else None
                cella(ws, r, c, v, font(9, False, C_INPUT), bg=F_INPUT, al=Alignment(horizontal='center', vertical='center'),
                      bordo=True)
            cella(ws, r, 8, '=IF(C{0}="Tutti i trimestri",4,IF(C{0}="Due trimestri",2,IF(C{0}="Un trimestre",1,0)))'.format(r),
                  font(9), fmt=NUM0, bg=F_CALC, al=Alignment(horizontal='center', vertical='center'), bordo=True)
            cella(ws, r, 9, '=COUNTA(D{0}:G{0})'.format(r), font(9), fmt=NUM0, bg=F_CALC,
                  al=Alignment(horizontal='center', vertical='center'), bordo=True)
            cella(ws, r, 10, '=COUNTIF(D{0}:G{0},"Fatto")'.format(r), font(9), fmt=NUM0, bg=F_CALC,
                  al=Alignment(horizontal='center', vertical='center'), bordo=True)
            cella(ws, r, 11, ('=IF(C{0}="","",IF(H{0}=0,"non applicabile",IF(J{0}>=H{0},"ok: completata",IF(I{0}<H{0},'
                              '"da pianificare: "&(H{0}-I{0})&IF(H{0}-I{0}=1," trimestre"," trimestri"),'
                              '"in corso: "&J{0}&" di "&H{0}))))').format(r),
                  font(9, True), bg=F_CALC, al=Alignment(horizontal='center', vertical='center'), bordo=True)
            cella(ws, r, 12, nota or None, font(9, False, C_INPUT), bg=F_INPUT, al=Alignment(vertical='center', wrap_text=True),
                  bordo=True)
            ws.row_dimensions[r].height = 26 if len(voce) > 58 else 15
        if es and not (cod in ('4.1', '4.2') or cod.startswith('4.1.') or cod.startswith('4.2.')):
            ws.row_dimensions[r].hidden = True
        else:
            visibili = r
    lista(ws, list(FREQ.values()), 'C%d:C%d' % (r0, rf), 'Frequenza')
    lista(ws, STATI_TRIM, 'D%d:G%d' % (r0, rf), 'Trimestre')
    esiti(ws, 'K%d:K%d' % (r0, rf), ok=('ok',), warn=('in corso', 'non applicabile'), ko=('da pianificare',))
    esiti(ws, 'D%d:G%d' % (r0, rf), ok=('Fatto',), warn=('Previsto',))
    ws.freeze_panes = 'C%d' % r0
    stampa(ws, 'A1:L%d' % (visibili if es else rf), titoli='%d:%d' % (r0 - 1, r0 - 1), piede='Ciclo delle verifiche periodiche')


def ciclo(file):
    wb = nuovo()
    proprieta(wb, 'Ciclo delle verifiche periodiche · Area 4', 'Verifiche periodiche · frequenza dei controlli')
    ciclo_foglio(wb, 'Ciclo delle verifiche', None)
    ciclo_foglio(wb, 'Esempio', True)
    istruzioni(wb, 'Istruzioni · Ciclo delle verifiche periodiche', 'Area 4 delle carte di lavoro · controlli di qualità', [
        ('h', 'A che cosa serve'),
        ('p', 'Il file elenca i libri, i registri e gli adempimenti da verificare nelle carte di lavoro dell\'area 4 e indica '
              'con quale frequenza: in tutti i trimestri, in due trimestri, in un solo trimestre oppure non applicabile. Per '
              'ogni società permette di pianificare in quali trimestri fare ciascuna verifica e di seguirne '
              'l\'avanzamento.'),
        ('p', 'Si usa nella scheda «Controlli di qualità» di Strumenti di revisione (frequenza delle verifiche sulle carte '
              'dell\'area 4 al 31/03, 30/06, 30/09 e 31/12), oltre che nella strategia di revisione e nelle verifiche '
              'trimestrali.'),
        ('h', 'Come si compila'),
        ('l', ['Indicare società, esercizio e firme.',
               'La colonna «Frequenza» è precompilata con la frequenza standard: si può cambiare per la singola società '
               'scegliendo dall\'elenco, ad esempio «Non applicabile» se la società non tiene quel registro.',
               'Nelle colonne dei trimestri scegliere «Previsto» quando si pianifica la verifica e «Fatto» quando è svolta.',
               'Le colonne grigie contano le verifiche richieste dalla frequenza, quelle previste o fatte e quelle fatte; '
               'l\'esito dice se la voce è da pianificare, in corso o completata.',
               'Nella colonna «Allegati da inserire e note» annotare i documenti da allegare alla carta, quelli che spesso '
               'non si sa dove inserire.'], 'num'),
        ('h', 'Che cosa è cambiato rispetto al vecchio file'),
        ('l', ['I codici delle carte erano salvati come orari (4.1.1 compariva come 04:01:01): ora sono testo. I codici '
               '4.97, 4.98 e 4.99 erano diventati 05:37, 05:38 e 05:39.',
               'Tolte le voci di tributi soppressi: Tarsu e Tia (sostituite dalla TARI, già presente) e TASI (abolita dal '
               '2020). L\'ICI è diventata IMU, l\'imposta sulla pubblicità il canone unico patrimoniale e il CUD la '
               'Certificazione unica.',
               'Corretti alcuni nomi: libro dei soci, libro unico del lavoro, ciclo tesoreria.']),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra le sezioni 4.1 e 4.2 a fine settembre: le verifiche trimestrali dei primi tre '
              'trimestri sono fatte e quella del quarto è prevista; le verifiche annuali risultano fatte nel secondo '
              'trimestre.'),
    ], 'Ciclo delle verifiche · Istruzioni')
    finisci(wb, file)


# =====================================================================
# 12. Pacchetto kickoff
# =====================================================================

KO_DOC = [
    'Bilancio con nota integrativa (e relazione sulla gestione, se presente)',
    'Delibera dell\'organo amministrativo di approvazione del progetto di bilancio e convocazione dell\'assemblea',
    'Bilancio di verifica',
    'Scritture di chiusura dell\'esercizio precedente e di apertura dell\'esercizio in revisione',
    'Schede contabili dell\'esercizio oggetto di revisione',
    'Schede contabili dell\'esercizio successivo',
    'Registri IVA dell\'esercizio successivo',
    'Libro dei cespiti',
    'Centrale dei rischi al 31 dicembre',
    'DURC',
    'Certificato dei carichi pendenti dell\'Agenzia delle entrate',
    'Estratto di ruolo dell\'Agenzia delle entrate-Riscossione',
    'Prospetto del TFR',
    'Autoliquidazione INAIL',
    'Piani di ammortamento dei mutui',
    'Attestazione sulle parti correlate',
    'Quadrature con schede contabili ed estratti conto dei clienti e fornitori che non hanno risposto alle circolarizzazioni',
    'Rinuncia ai termini da parte dei soci (se concordata)',
    'Copia delle fatture e note di credito da ricevere',
    'Copia delle fatture e note di credito da emettere',
    'Documenti a supporto dei ratei e risconti attivi e passivi',
    'Prospetto delle imposte differite e anticipate',
    'Prospetto delle imposte IRES e IRAP (brogliaccio quadrato con la contabilità generale)',
]
KO_MIL = [
    'Import del bilancio ordinario',
    'Verifica dei requisiti per il bilancio abbreviato o ordinario',
    'Determinazione della significatività (materialità) di bilancio',
    'Pianificazione delle attività sul bilancio',
    'Verifica dei saldi di apertura',
    'Nota integrativa: tabelle',
    'Nota integrativa: principi contabili',
    'Nota integrativa: compensi del revisore e del collegio sindacale',
    'Nota integrativa: compensi degli amministratori',
    'Nota integrativa: parti correlate',
    'Nota integrativa: continuità aziendale',
    'Verifica dei presupposti per l\'approvazione del bilancio entro 180 giorni',
    'Integrazione delle richieste per le verifiche (casi particolari)',
    'Verifica dei cespiti (totali in bilancio, ammortamenti, fatture) con verbale',
    'Riepilogo della verifica di magazzino con verbale',
    'Circolarizzazione clienti: risposte, fatture e note di credito emesse, cut-off e aging',
    'Circolarizzazione fornitori: risposte, fatture e note di credito ricevute e cut-off',
    'Circolarizzazione banche',
    'Circolarizzazione consulenti',
    'Verifica dei fondi per rischi e oneri',
    'Verifica del TFR',
    'Verifica dei crediti e debiti tributari',
    'Invio della lettera alla direzione con gli errori rilevati in bilancio',
]
KO_RIGHE_DOC, KO_RIGHE_MIL = 30, 30
STATI_DOC_KO = ['Richiesto', 'Ricevuto', 'Sollecitato', 'Non applicabile']
STATI_MIL = ['Da fare', 'In corso', 'Completata', 'Non applicabile']


def kickoff_foglio(wb, nome, es):
    ws, U = carta(wb, nome, [5, 52, 12, 14, 12, 16, 30],
                  'Pacchetto kickoff', 'Avvio delle verifiche sul bilancio · Set documentale di base e milestone iniziali', es)
    ident(ws, 5, [
        ('Società', 'Esempio S.p.A.' if es else None, None, 1, 2, 3, 4),
        ('Esercizio', 2025 if es else None, INT, 1, 2, 3, 4),
        ('Responsabile dell\'incarico', 'L. Bianchi' if es else None, None, 1, 2, 3, 4),
    ], [
        ('Data prevista di approvazione', D(2027, 4, 28) if es else None, DATA, 5, 6, 7, 7),
        ('Data di fine delle verifiche', D(2027, 4, 10) if es else None, DATA, 5, 6, 7, 7),
        ('Situazione aggiornata al (vuoto = oggi)', D(2027, 2, 10) if es else None, DATA, 5, 6, 7, 7),
    ], U)
    OGGI = 'IF($G$7="",TODAY(),$G$7)'
    ws['C6'].alignment = Alignment(horizontal='left', vertical='center')
    r1 = 15
    r1f = r1 + KO_RIGHE_DOC - 1
    r2 = r1f + 4
    r2f = r2 + KO_RIGHE_MIL - 1
    kpi(ws, 9, [
        (1, 2, 'Documenti ricevuti (sui documenti applicabili)',
         '=COUNTIF($D$%d:$D$%d,"Ricevuto")&" su "&(COUNTA($B$%d:$B$%d)-COUNTIF($D$%d:$D$%d,"Non applicabile"))'
         % (r1, r1f, r1, r1f, r1, r1f), None),
        (3, 4, 'Milestone completate', '=IF(COUNTA($B$%d:$B$%d)-COUNTIF($D$%d:$D$%d,"Non applicabile")=0,"",'
         'COUNTIF($D$%d:$D$%d,"Completata")/(COUNTA($B$%d:$B$%d)-COUNTIF($D$%d:$D$%d,"Non applicabile")))'
         % (r2, r2f, r2, r2f, r2, r2f, r2, r2f, r2, r2f), PERC),
        (5, 5, 'Milestone scadute e non completate',
         '=SUMPRODUCT(($C$%d:$C$%d<>"")*($C$%d:$C$%d<%s)*($D$%d:$D$%d<>"Completata")*($D$%d:$D$%d<>"Non applicabile"))'
         % (r2, r2f, r2, r2f, OGGI, r2, r2f, r2, r2f), NUM0),
        (6, 7, 'Esito', '=IF(COUNTA($D$%d:$D$%d)+COUNTA($D$%d:$D$%d)=0,"in attesa dei dati",IF(E10>0,"da verificare: "&E10&IF(E10=1,'
                        '" milestone scaduta"," milestone scadute"),IF(C10=1,"ok: milestone completate","in corso")))' % (r1, r1f, r2, r2f), None),
    ])
    ws['A10'].font = font(11, True, NAVY)
    esito_box(ws, 'F10')
    esiti(ws, 'F10', warn=('in corso',))
    legenda(ws, 12, 1, U)
    sezione(ws, r1 - 2, 1, U, '1. Set documentale di base')
    cols1 = [dict(t='N.', tipo='n'), dict(t='Documento', k='v', wrap=True), dict(t='Richiesto il', k='d1', fmt=DATA, al='center'),
             dict(t='Stato', k='st', al='center'), dict(t='Ricevuto il', k='d2', fmt=DATA, al='center'),
             dict(t='Assegnato a', k='chi'), dict(t='Note', k='note', wrap=True)]
    intestazione_tabella(ws, r1 - 1, cols1, altezza=28)
    dati1 = []
    for i, v in enumerate(KO_DOC):
        d = dict(v=v)
        if es:
            d.update(d1=D(2027, 2, 2), chi='M. Rossi')
            d['st'] = 'Ricevuto' if i < 14 else ('Non applicabile' if i in (17,) else ('Sollecitato' if i in (15, 16) else 'Richiesto'))
            if d['st'] == 'Ricevuto':
                d['d2'] = D(2027, 2, 9)
            if i == 17:
                d['note'] = 'assemblea convocata nei termini ordinari'
        dati1.append(d)
    righe_tabella(ws, r1, KO_RIGHE_DOC, cols1, dati1)
    for r in range(r1, r1f + 1):
        ws.row_dimensions[r].height = max(ws.row_dimensions[r].height or 16, 16)
    lista(ws, STATI_DOC_KO, 'D%d:D%d' % (r1, r1f), 'Stato')
    esiti(ws, 'D%d:D%d' % (r1, r1f), ok=('Ricevuto',), warn=('Sollecitato', 'Richiesto'))
    sezione(ws, r2 - 2, 1, U, '2. Milestone iniziali')
    cols2 = [dict(t='N.', tipo='n'), dict(t='Attività', k='v', wrap=True), dict(t='Scadenza', k='d1', fmt=DATA, al='center'),
             dict(t='Stato', k='st', al='center'), dict(t='Completata il', k='d2', fmt=DATA, al='center'),
             dict(t='Assegnato a', k='chi'), dict(t='Note', k='note', wrap=True)]
    intestazione_tabella(ws, r2 - 1, cols2, altezza=28)
    dati2 = []
    for i, v in enumerate(KO_MIL):
        d = dict(v=v)
        if es:
            d.update(d1=D(2027, 2, 13) if i < 5 else D(2027, 4, 3), chi='M. Rossi' if i % 2 else 'G. Verdi')
            d['st'] = 'Completata' if i < 5 else ('In corso' if i < 14 else 'Da fare')
            if i == 11:
                d['st'] = 'Non applicabile'
            if i == 5:
                d.update(d1=D(2027, 2, 6), note='in attesa delle conferme del cliente')
            if d['st'] == 'Completata':
                d['d2'] = D(2027, 2, 12)
        dati2.append(d)
    righe_tabella(ws, r2, KO_RIGHE_MIL, cols2, dati2)
    lista(ws, STATI_MIL, 'D%d:D%d' % (r2, r2f), 'Stato')
    esiti(ws, 'D%d:D%d' % (r2, r2f), ok=('Completata',), warn=('In corso',), ko=('Da fare',))
    stampa(ws, 'A1:G%d' % r2f, verticale=True, piede='Pacchetto kickoff')
    ws.row_breaks.append(Break(id=r2 - 3))
    if es:
        for r in list(range(r1 + len(KO_DOC), r1f + 1)) + list(range(r2 + len(KO_MIL), r2f + 1)):
            ws.row_dimensions[r].hidden = True


def kickoff(file):
    wb = nuovo()
    proprieta(wb, 'Pacchetto kickoff', 'Avvio delle verifiche sul bilancio')
    kickoff_foglio(wb, 'Kickoff', None)
    kickoff_foglio(wb, 'Esempio', True)
    istruzioni(wb, 'Istruzioni · Pacchetto kickoff', 'Avvio delle verifiche sul bilancio · controlli di qualità', [
        ('h', 'A che cosa serve'),
        ('p', 'Il pacchetto serve ad avviare subito le verifiche sul bilancio, soprattutto per chi ha meno esperienza. Il set '
              'documentale raccoglie i documenti che servono quasi sempre e sono subito disponibili in azienda; le milestone '
              'sono le attività che vanno quasi sempre svolte, con scadenza e persona assegnata.'),
        ('p', 'Si usa nella scheda «Controlli di qualità» di Strumenti di revisione (blocco «Kickoff») e nella '
              'pianificazione.'),
        ('h', 'Come si compila'),
        ('l', ['Indicare società, esercizio, responsabile dell\'incarico, data prevista di approvazione del bilancio e data '
               'entro cui chiudere le verifiche.',
               'Nel set documentale indicare per ogni documento la data della richiesta, lo stato (Richiesto, Ricevuto, '
               'Sollecitato, Non applicabile), la data di ricezione e chi lo segue. Le righe vuote in fondo servono per '
               'documenti particolari.',
               'Nelle milestone indicare scadenza, persona assegnata e stato (Da fare, In corso, Completata, Non '
               'applicabile). Le scadenze si fissano a ritroso dalla data di fine delle verifiche.',
               'Il riquadro in alto conta i documenti ricevuti, la percentuale di milestone completate e quelle scadute e '
               'non ancora completate alla data della situazione indicata in alto (se vuota, alla data di oggi).'], 'num'),
        ('nota', 'Il vecchio file aveva caselle di spunta senza data né stato, due voci con la lettera «e)» e alcuni refusi '
                 '(«amministratico», «requisisti»): ora ogni riga ha stato, date e persona assegnata.'),
        ('h', 'Legenda dei colori'),
        ('legenda', None),
        ('h', 'Il foglio «Esempio»'),
        ('p', 'Il foglio «Esempio» mostra un incarico a inizio febbraio: quattordici documenti ricevuti, due sollecitati, le '
              'prime cinque milestone completate e le altre in corso o da fare.'),
    ], 'Pacchetto kickoff · Istruzioni')
    finisci(wb, file)


FILE = {
    'allegato-elenco-clienti.xlsx': lambda f: elenco(f, 'clienti'),
    'allegato-elenco-fornitori.xlsx': lambda f: elenco(f, 'fornitori'),
    'xls-per-il-campionamento-pec-di-clienti-e-fornitori.xlsx': pec,
    'test-segnali-di-crisi-ex-art-3-c-4-ccii.xlsx': segnali_crisi,
    'test-overall-del-fondo-ammortamento.xlsx': test_overall,
    'test-di-ricalcolo-delle-quote-di-ammortamento.xlsx': test_ricalcolo,
    'test-incrementi-e-decrementi.xlsx': test_incrementi,
    'bilancio-standard-comparato.xlsx': bilancio,
    'esempio-di-aging-dei-crediti-e-dei-debiti.xlsx': aging,
    'check-controlli-documenti-ricevuti-per-la-sottoscrizione.xlsx': dichiarazioni,
    'ciclo-delle-verifiche-periodiche-area-4.xlsx': ciclo,
    'pacchetto-kickoff.xlsx': kickoff,
}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REPO, 'area-riservata', 'strumenti-revisione', 'allegati')
    scelti = sys.argv[2:] or list(FILE)
    os.makedirs(out, exist_ok=True)
    for nome in scelti:
        FILE[nome](os.path.join(out, nome))
        print('scritto', nome)
