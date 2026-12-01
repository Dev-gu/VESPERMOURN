'use strict';
const C = require('./lib/core');
(async () => {
  const cfg = C.loadConfig();
  const { page } = await C.openGame({}, cfg);
  await page.evaluate(() => { Game.begin('campaign', 'sexton', 1, true, 5150); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { Run.completeWave(Run.current); });
  await page.waitForTimeout(900);
  const shop = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('game:run'));
    return { screen: __game.state().screen, shop: raw && raw.data.shop && raw.data.shop.offers.length, wave: raw && raw.data.wave };
  });
  console.log('SHOP SAVE', JSON.stringify(shop));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(900);
  const cont = await page.evaluate(() => Game.continueRun());
  await page.waitForTimeout(900);
  const resumed = await page.evaluate(() => ({ screen: __game.state().screen, shop: !!(Run.current && Run.current.shop), pending: !!(Run.current && Run.current.pendingShop) }));
  console.log('SHOP RESUME', cont, JSON.stringify(resumed));
  await page.evaluate(() => { Run.current.shopOpen = false; Run.finishShop(Run.current); });
  await page.waitForTimeout(500);
  const next = await page.evaluate(() => ({ screen: __game.state().screen, wave: Run.current.wave, shop: Run.current.pendingShop }));
  console.log('SHOP CLOSE', JSON.stringify(next));
  await C.closeAll();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
