/**
 * Prueba de humo en navegador: menú, clic con efecto, Duelo, Colección y partida.
 * Uso: node tools/smoke-test.cjs [url]   (por defecto el servidor de desarrollo)
 * Guarda capturas en ./shots/. Requiere Playwright con Chromium.
 */
const { chromium } = require('playwright');
const fs = require('fs');
fs.mkdirSync('shots', { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 400, height: 760 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(process.argv[2] || 'http://localhost:5173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.menu-frame .m-play');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'shots/menu.png' });
  // Clic en el banner (cambia de arena) y captura del efecto.
  const b = await (await page.$('.m-banner')).boundingBox();
  await page.mouse.click(b.x + b.width * 0.3, b.y + b.height * 0.5);
  await page.waitForTimeout(120);
  await page.screenshot({ path: 'shots/menu-click.png' });
  await page.click('[aria-label^="Duelo"]');
  await page.waitForSelector('#start');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/menu-duelo.png' });
  await page.click('.m-modal .btn-ghost');
  await page.click('[aria-label="Colección"]');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'shots/menu-coleccion.png' });
  await page.click('[aria-label="Inicio"]');
  await page.waitForTimeout(300);
  await page.click('.m-play');
  await page.waitForSelector('#card-0', { timeout: 10000 });
  await page.waitForTimeout(1500);
  const ok = await page.evaluate(() => !!window.velaria.game.session);
  console.log('battle started:', ok);
  await page.screenshot({ path: 'shots/battle-hand.png' });
  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
