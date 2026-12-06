# -*- coding: utf-8 -*-
"""Mattoni comuni per le carte di lavoro Excel in formato Revilaw: logo e titolo in
testata con filetto oro, celle da compilare gialle con testo blu, celle calcolate
grigie, esiti colorati, riquadri di sintesi, foglio «Istruzioni» con testo
giustificato, impaginazione A4 con piede di pagina. Lo usa carte_magazzino.py."""
import math, os
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.drawing.image import Image as XLImage
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.properties import PageSetupProperties

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
LOGO = os.path.join(REPO, 'assets', 'logo-revilaw.png')

NAVY, NAVY2, GOLD, GOLDD = '0A2844', '164068', 'C9A227', '9A7B14'
GREY, GREY2, SLATE = '64748B', '475569', 'CBD5E1'
F_INPUT, C_INPUT = 'FFF7D6', '1D4ED8'      # da compilare: giallo chiaro, testo blu
F_CALC = 'EEF2F7'                          # calcolato: grigio azzurro, testo nero
F_OK, C_OK = 'E3F4E8', '1E6B34'
F_KO, C_KO = 'FDE4E2', 'B42318'
F_WARN, C_WARN = 'FFF1DB', '8A5300'
F_TOT = 'F6EFD8'

ARIAL = 'Arial'
SOTTILE = Side(style='thin', color=SLATE)
BORDO = Border(left=SOTTILE, right=SOTTILE, top=SOTTILE, bottom=SOTTILE)

EURO = '#,##0.00 "€";[Red]-#,##0.00 "€";"-"'
EURO0 = '#,##0 "€";[Red]-#,##0 "€";"-"'
NUM = '#,##0.00;[Red]-#,##0.00;"-"'
NUM0 = '#,##0;[Red]-#,##0;"-"'
UNIT = '#,##0.00###;[Red]-#,##0.00###;"-"'
PERC = '0.0%;[Red]-0.0%;"-"'
DATA = 'DD/MM/YYYY'
INT = '0'


def font(size=10, bold=False, color='000000', italic=False):
    return Font(name=ARIAL, size=size, bold=bold, color=color, italic=italic)


def fill(c):
    return PatternFill('solid', start_color=c, end_color=c)


def larghezze(ws, w):
    for i, x in enumerate(w, 1):
        ws.column_dimensions[L(i)].width = x


def larghezza_tot(ws, c1, c2):
    return sum(ws.column_dimensions[L(c)].width or 8.43 for c in range(c1, c2 + 1))


def altezza_testo(testo, larg, size=10):
    """Stima dell'altezza (punti) di un testo a capo in una cella larga «larg» caratteri."""
    cpl = max(10, larg * (1.3 if size <= 9 else 1.18) - 2)
    righe = 0
    for par in str(testo).split('\n'):
        righe += max(1, math.ceil(len(par) / cpl))
    return righe * (size * 1.32) + 5


def unisci(ws, r, c1, c2, r2=None):
    r2 = r2 or r
    if c2 > c1 or r2 > r:
        ws.merge_cells(start_row=r, start_column=c1, end_row=r2, end_column=c2)


def cella(ws, r, c, v=None, f=None, fmt=None, bg=None, al=None, bordo=False):
    x = ws.cell(row=r, column=c)
    if v is not None:
        x.value = v
    x.font = f or font()
    if fmt:
        x.number_format = fmt
    if bg:
        x.fill = fill(bg)
    if al:
        x.alignment = al
    if bordo:
        x.border = BORDO
    return x


def stile_area(ws, r, c1, c2, bg=None, bordo=True, f=None, al=None, fmt=None, r2=None):
    for rr in range(r, (r2 or r) + 1):
        for c in range(c1, c2 + 1):
            x = ws.cell(row=rr, column=c)
            if bg:
                x.fill = fill(bg)
            if bordo:
                x.border = BORDO
            if f:
                x.font = f
            if al:
                x.alignment = al
            if fmt:
                x.number_format = fmt


def testata(ws, ultima, titolo, sottotitolo):
    """Logo a sinistra, titolo e sottotitolo a destra, filetto oro."""
    ws.row_dimensions[1].height = 40
    ws.row_dimensions[2].height = 16
    ws.row_dimensions[3].height = 4
    unisci(ws, 1, 1, ultima)
    cella(ws, 1, 1, titolo, font(15, True, NAVY), al=Alignment(horizontal='right', vertical='center'))
    unisci(ws, 2, 1, ultima)
    cella(ws, 2, 1, sottotitolo, font(9, False, GREY), al=Alignment(horizontal='right', vertical='center'))
    for c in range(1, ultima + 1):
        ws.cell(row=3, column=c).fill = fill(GOLD)
    img = XLImage(LOGO)
    img.height = 50
    img.width = round(50 * 371 / 115)
    ws.add_image(img, 'A1')


def sezione(ws, r, c1, c2, testo, altezza=20):
    """Titolo di sezione: blu, grassetto, filetto oro sotto."""
    unisci(ws, r, c1, c2)
    cella(ws, r, c1, testo, font(11, True, NAVY), al=Alignment(vertical='bottom'))
    for c in range(c1, c2 + 1):
        ws.cell(row=r, column=c).border = Border(bottom=Side(style='medium', color=GOLD))
    ws.row_dimensions[r].height = altezza


def paragrafo(ws, r, c1, c2, testo, size=10, bold=False, color='000000', bg=None, italic=False, bordo=False, minimo=15):
    unisci(ws, r, c1, c2)
    cella(ws, r, c1, testo, font(size, bold, color, italic),
          al=Alignment(horizontal='justify', vertical='top', wrap_text=True))
    if bg or bordo:
        stile_area(ws, r, c1, c2, bg=bg, bordo=bordo)
    larg = larghezza_tot(ws, c1, c2)
    ws.row_dimensions[r].height = max(minimo, altezza_testo(testo if not str(testo).startswith('=') else 'x' * 160, larg, size))


def etichetta_valore(ws, r, c1, c2, etichetta, v1, v2, valore=None, tipo='in', fmt=None, al_val='left'):
    """Etichetta (c1..c2) e casella (v1..v2): «in» da compilare, «calc» calcolata."""
    unisci(ws, r, c1, c2)
    cella(ws, r, c1, etichetta, font(9, True, GREY2), al=Alignment(vertical='center', wrap_text=True))
    unisci(ws, r, v1, v2)
    bg = F_INPUT if tipo == 'in' else F_CALC
    col = C_INPUT if tipo == 'in' else '000000'
    stile_area(ws, r, v1, v2, bg=bg)
    cella(ws, r, v1, valore, font(10, tipo != 'in', col), fmt=fmt, bg=bg,
          al=Alignment(horizontal=al_val, vertical='center', wrap_text=True), bordo=True)
    ws.row_dimensions[r].height = max(18, altezza_testo(etichetta, larghezza_tot(ws, c1, c2), 9))


def lista(ws, voci, rng, titolo='Scegliere dall\'elenco'):
    dv = DataValidation(type='list', formula1='"' + ','.join(voci) + '"', allow_blank=True)
    dv.errorTitle = 'Valore non previsto'
    dv.error = 'Scegliere una delle voci dell\'elenco.'
    dv.promptTitle = titolo
    dv.prompt = ', '.join(voci)
    dv.showErrorMessage = True
    dv.showInputMessage = False
    ws.add_data_validation(dv)
    dv.add(rng)
    return dv


def intestazione_tabella(ws, r, colonne, altezza=42, c0=1):
    for i, col in enumerate(colonne):
        c = c0 + i
        cella(ws, r, c, col['t'], font(9, True, 'FFFFFF'), bg=NAVY,
              al=Alignment(horizontal='center', vertical='center', wrap_text=True), bordo=True)
    ws.row_dimensions[r].height = altezza


def righe_tabella(ws, r0, n, colonne, dati=None, c0=1, numera=True):
    """n righe: le colonne «in» gialle, le «calc» con la formula (funzione della riga)."""
    dati = dati or []
    for k in range(n):
        r = r0 + k
        riga = dati[k] if k < len(dati) else {}
        for i, col in enumerate(colonne):
            c = c0 + i
            tipo = col.get('tipo', 'in')
            al = Alignment(horizontal=col.get('al', 'left' if tipo == 'in' and not col.get('fmt') else 'right'),
                           vertical='center', wrap_text=col.get('wrap', False))
            if tipo == 'n':
                cella(ws, r, c, k + 1 if numera else None, font(9, False, GREY), fmt=INT, bg=F_CALC,
                      al=Alignment(horizontal='center', vertical='center'), bordo=True)
            elif tipo == 'calc':
                cella(ws, r, c, col['f'](r), font(9), fmt=col.get('fmt'), bg=F_CALC, al=al, bordo=True)
            else:
                v = riga.get(col['k']) if col.get('k') else None
                cella(ws, r, c, v, font(9, False, C_INPUT), fmt=col.get('fmt'), bg=F_INPUT, al=al, bordo=True)
        h = 16
        for i, col in enumerate(colonne):
            v = riga.get(col.get('k')) if col.get('k') else None
            if col.get('wrap') and isinstance(v, str):
                h = max(h, altezza_testo(v, ws.column_dimensions[L(c0 + i)].width or 8.43, 9))
        ws.row_dimensions[r].height = h


def esiti(ws, rng, ok=('ok',), ko=(), warn=()):
    """Colori degli esiti: verde per ok, rosso per da verificare, arancio per gli avvisi."""
    primo = rng.split(':')[0].replace('$', '')
    for voce in ok:
        ws.conditional_formatting.add(rng, FormulaRule(formula=['LEFT(%s,%d)="%s"' % (primo, len(voce), voce)],
                                                       fill=fill(F_OK), font=Font(name=ARIAL, color=C_OK, bold=True)))
    for voce in warn:
        ws.conditional_formatting.add(rng, FormulaRule(formula=['LEFT(%s,%d)="%s"' % (primo, len(voce), voce)],
                                                       fill=fill(F_WARN), font=Font(name=ARIAL, color=C_WARN, bold=True)))
    for voce in ko:
        ws.conditional_formatting.add(rng, FormulaRule(formula=['LEFT(%s,%d)="%s"' % (primo, len(voce), voce)],
                                                       fill=fill(F_KO), font=Font(name=ARIAL, color=C_KO, bold=True)))


def diverso_da_zero(ws, rng, soglia=0.005):
    primo = rng.split(':')[0].replace('$', '')
    ws.conditional_formatting.add(rng, FormulaRule(
        formula=['AND(ISNUMBER(%s),ABS(%s)>%s)' % (primo, primo, soglia)],
        font=Font(name=ARIAL, color=C_KO, bold=True)))


def kpi(ws, r, caselle):
    """Riquadri di sintesi: [(c1, c2, etichetta, formula, formato)] su due righe."""
    ws.row_dimensions[r].height = 28
    ws.row_dimensions[r + 1].height = 22
    for c1, c2, et, f, fmt in caselle:
        unisci(ws, r, c1, c2)
        cella(ws, r, c1, et, font(8, True, GREY2), bg=F_CALC,
              al=Alignment(horizontal='center', vertical='center', wrap_text=True))
        unisci(ws, r + 1, c1, c2)
        cella(ws, r + 1, c1, f, font(11, True, NAVY), fmt=fmt, bg=F_CALC,
              al=Alignment(horizontal='center', vertical='center'))
        for rr in (r, r + 1):
            for c in range(c1, c2 + 1):
                x = ws.cell(row=rr, column=c)
                x.fill = fill(F_CALC)
                x.border = Border(left=SOTTILE if c == c1 else None, right=SOTTILE if c == c2 else None,
                                  top=Side(style='medium', color=GOLD) if rr == r else None,
                                  bottom=SOTTILE if rr == r + 1 else None)


def legenda(ws, r, c1, c2):
    """Riga di legenda dei colori."""
    unisci(ws, r, c1, c2)
    x = cella(ws, r, c1, 'Legenda: celle gialle con testo blu = da compilare · celle grigie = calcolate in automatico, '
              'non modificare · esito verde = ok, rosso = da verificare.', font(8, False, GREY, italic=True),
              al=Alignment(vertical='center'))
    ws.row_dimensions[r].height = 14
    return x


def stampa(ws, area, verticale=False, titoli=None, piede=''):
    ws.print_area = area
    ws.page_setup.orientation = 'portrait' if verticale else 'landscape'
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.print_options.horizontalCentered = True
    ws.page_margins.left = ws.page_margins.right = 0.4
    ws.page_margins.top = 0.5
    ws.page_margins.bottom = 0.6
    if titoli:
        ws.print_title_rows = titoli
    ws.oddFooter.left.text = 'Revilaw S.p.A. · ' + piede
    ws.oddFooter.left.size = 8
    ws.oddFooter.left.font = 'Arial'
    ws.oddFooter.right.text = 'Pagina &P di &N'
    ws.oddFooter.right.size = 8
    ws.oddFooter.right.font = 'Arial'
    ws.sheet_view.showGridLines = False


def data_testo(rif):
    """Una data come testo gg/mm/aaaa senza TEXT(), che dipende dalla lingua di Excel."""
    return 'RIGHT("0"&DAY({0}),2)&"/"&RIGHT("0"&MONTH({0}),2)&"/"&YEAR({0})'.format(rif)


# ---------- foglio «Istruzioni» ----------

def istruzioni(wb, titolo, sottotitolo, blocchi, piede):
    """blocchi: lista di (tipo, contenuto): ('h', titolo), ('p', testo), ('l', [voci]),
    ('tab', [intestazioni], [[righe]], [larghezze relative]), ('legenda', None)."""
    ws = wb.create_sheet('Istruzioni', 0)
    larghezze(ws, [4, 22, 22, 22, 22, 4])
    U = 5  # ultima colonna utile del testo
    testata(ws, 6, titolo, sottotitolo)
    r = 5
    for b in blocchi:
        tipo = b[0]
        if tipo == 'h':
            r += 1
            sezione(ws, r, 2, U, b[1])
            r += 1
        elif tipo == 'p':
            paragrafo(ws, r, 2, U, b[1])
            r += 1
        elif tipo == 'nota':
            paragrafo(ws, r, 2, U, b[1], size=9, color=C_WARN, bg=F_WARN, bordo=True)
            r += 1
        elif tipo == 'l':
            for i, voce in enumerate(b[1], 1):
                cella(ws, r, 2, None)
                unisci(ws, r, 2, U)
                testo = ('%d. ' % i if b[2:] and b[2] == 'num' else '• ') + voce
                cella(ws, r, 2, testo, font(10), al=Alignment(horizontal='justify', vertical='top', wrap_text=True, indent=1))
                ws.row_dimensions[r].height = altezza_testo(testo, larghezza_tot(ws, 2, U) - 3)
                r += 1
        elif tipo == 'tab':
            teste, righe = b[1], b[2]
            spans = b[3] if len(b) > 3 else None  # colonne occupate da ciascuna voce
            spans = spans or [1] * len(teste)
            c = 2
            pos = []
            for s in spans:
                pos.append((c, c + s - 1))
                c += s
            for (c1, c2), t in zip(pos, teste):
                unisci(ws, r, c1, c2)
                stile_area(ws, r, c1, c2, bg=NAVY)
                cella(ws, r, c1, t, font(9, True, 'FFFFFF'), bg=NAVY,
                      al=Alignment(horizontal='left', vertical='center', wrap_text=True, indent=1), bordo=True)
            ws.row_dimensions[r].height = 18
            r += 1
            for riga in righe:
                h = 15
                for (c1, c2), v in zip(pos, riga):
                    unisci(ws, r, c1, c2)
                    stile_area(ws, r, c1, c2)
                    bg = None
                    col = '000000'
                    if v == 'Da compilare':
                        bg, col = F_INPUT, C_INPUT
                    elif v == 'Automatica':
                        bg = F_CALC
                    cella(ws, r, c1, v, font(9, c1 == 2, col), bg=bg,
                          al=Alignment(horizontal='justify' if c2 > c1 else 'left', vertical='top', wrap_text=True, indent=1), bordo=True)
                    if bg:
                        stile_area(ws, r, c1, c2, bg=bg)
                    h = max(h, altezza_testo(v, larghezza_tot(ws, c1, c2) - 2, 9))
                ws.row_dimensions[r].height = h
                r += 1
        elif tipo == 'legenda':
            for testo, bg, col in [('Da compilare: celle gialle con testo blu.', F_INPUT, C_INPUT),
                                   ('Calcolata in automatico: celle grigie, non vanno modificate.', F_CALC, '000000'),
                                   ('Esito positivo: verde.', F_OK, C_OK),
                                   ('Da verificare o da segnalare: rosso (arancio per gli avvisi).', F_KO, C_KO)]:
                cella(ws, r, 2, 'Esempio', font(9, True, col), bg=bg,
                      al=Alignment(horizontal='center', vertical='center'), bordo=True)
                unisci(ws, r, 3, U)
                cella(ws, r, 3, testo, font(10), al=Alignment(vertical='center', indent=1))
                ws.row_dimensions[r].height = 17
                r += 1
        elif tipo == 'spazio':
            ws.row_dimensions[r].height = 6
            r += 1
    stampa(ws, 'A1:F%d' % (r + 1), verticale=True, piede=piede)
    ws.sheet_view.zoomScale = 100
    return ws
