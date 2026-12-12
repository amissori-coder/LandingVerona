#!/usr/bin/env node
// Fotografa copertina.html e salva la copertina del profilo LinkedIn.
//
// Uso:  node scripts/linkedin/genera-copertina.cjs            (le due immagini)
//       node scripts/linkedin/genera-copertina.cjs --prova    (anche la prova
//             con la foto del profilo sovrapposta, per controllare gli ingombri)
//
// Escono, accanto a questo file:
//   copertina-linkedin-revilaw.png      1584 x 396, la misura chiesta da LinkedIn
//   copertina-linkedin-revilaw@2x.png   3168 x 792, la stessa a densità doppia
//
// Richiede Playwright (lo stesso usato da scripts/anteprime).
'use strict';

const path = require('path');
const { pathToFileURL } = require('url');

const QUI = __dirname;
const PAGINA = pathToFileURL(path.join(QUI, 'copertina.html')).href;
const NOME = 'copertina-linkedin-revilaw';
const LARGHEZZA = 1584, ALTEZZA = 396;

function caricaPlaywright() {
    try { return require('playwright'); } catch (_) { /* proviamo globale */ }
    const { execSync } = require('child_process');
    const globale = execSync('npm root -g').toString().trim();
    return require(path.join(globale, 'playwright'));
}

async function fotografa(browser, densita, file, prova) {
    const pagina = await browser.newPage({ viewport: { width: LARGHEZZA, height: ALTEZZA }, deviceScaleFactor: densita });
    await pagina.goto(PAGINA, { waitUntil: 'networkidle' });
    await pagina.evaluate(() => document.fonts.ready);
    if (prova) {
        // Gli ingombri di LinkedIn: la foto del profilo sul telefono (grande) e
        // sul computer (piccola), e la matita che vede solo il titolare.
        await pagina.evaluate(() => {
            const c = document.getElementById('copertina');
            c.style.overflow = 'visible';
            const cerchio = (x, y, d, colore, testo) => {
                const e = document.createElement('div');
                e.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${d}px;height:${d}px;border-radius:50%;` +
                    `background:${colore};box-sizing:border-box;border:6px solid #fff;display:flex;align-items:center;justify-content:center;` +
                    'font:600 15px Montserrat,Arial,sans-serif;color:#164068;text-align:center';
                e.textContent = testo;
                c.appendChild(e);
            };
            cerchio(60, 214, 390, 'rgba(236,240,245,.96)', 'foto del profilo (telefono)');
            cerchio(48, 178, 301, 'rgba(210,220,232,.96)', 'foto del profilo (computer)');
            cerchio(1389, 91, 120, 'rgba(200,208,218,.9)', 'matita');
        });
    }
    await pagina.screenshot({ path: file, clip: { x: 0, y: 0, width: LARGHEZZA, height: ALTEZZA } });
    await pagina.close();
    console.log('scritto', path.relative(process.cwd(), file));
}

(async () => {
    const { chromium } = caricaPlaywright();
    const browser = await chromium.launch();
    try {
        await fotografa(browser, 1, path.join(QUI, `${NOME}.png`));
        await fotografa(browser, 2, path.join(QUI, `${NOME}@2x.png`));
        if (process.argv.includes('--prova')) {
            await fotografa(browser, 1, path.join(QUI, `${NOME}-prova.png`), true);
        }
    } finally {
        await browser.close();
    }
})().catch((e) => { console.error(e); process.exit(1); });
