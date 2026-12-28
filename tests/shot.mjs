// node tests/shot.mjs <L|P|S|W> <what> ...   pictures into /tmp/s: home, home.full, or a distance such as 120, air, end. WHO=bunny picks the bunny. Serve the folder on port 8130 first.
import { createRequire } from 'module'; const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const [, , V, ...what] = process.argv, [w, h] = { L: [1180, 820], P: [820, 1180], S: [390, 780], W: [844, 390] }[V], who = process.env.WHO || 'fox'; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.on('pageerror', e => console.log('ERR', e.stack)); p.on('console', m => /error/.test(m.type()) && console.log(m.text().slice(0, 1500)));
await p.addInitScript(([who, full]) => { localStorage.setItem('lantern-valley', JSON.stringify({ who, taught: true, ...(full ? { rows: 3, gifts: ['star', 'owl', 'sled', 'bell'] } : {}) })); }, [who, what.includes('home.full')]);
await p.goto('http://localhost:8130/'); await p.waitForFunction(() => window.valley, null, { timeout: 60000 }); await p.evaluate(() => valley.setManual(true)); await p.waitForTimeout(1300);
for (const s of what) {
  if (s.startsWith('home')) await p.evaluate(() => { valley.step(33, 90); valley.draw(); }); else {
    if (!(await p.evaluate(() => !!valley.run))) { await p.evaluate(() => valley.ski()); await p.waitForFunction(() => valley.run); await p.waitForTimeout(1500); }
    await p.evaluate(s => { const r = valley.run; let n = 0; while (n++ < 9000 && (s === 'air' ? !(r.megaAir && r.airT > 1.7) : s === 'end' ? r.state !== 'done' : s === 'intro' ? r.t < .7 : r.s < +s)) valley.step(33); if (s === 'end') valley.step(33, 45); valley.step(16); valley.draw(); }, s); }
  await p.waitForTimeout(200); await p.screenshot({ path: `/tmp/s/${V}-${who}-${s}.png` }); }
console.log(JSON.stringify(await p.evaluate(() => ({ ...valley.info(), log: valley.run?.log, has: valley.run && [...valley.run.has], t: valley.run?.t })))); await b.close();
