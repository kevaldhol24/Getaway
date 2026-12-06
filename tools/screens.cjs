// Headless look at the game (dev tool): node tools/screens.cjs [url] [outDir]. Needs a running server.
const puppeteer = require('puppeteer-core');
(async () => {
  const url = process.argv[2] || 'http://127.0.0.1:4180/';
  const out = process.argv[3] || '/tmp/getaway';
  require('fs').mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  const [w, h] = (process.env.SIZE || '1280x720').split('x').map(Number);
  await p.setViewport({ width: w, height: h, hasTouch: !!process.env.TOUCH, isMobile: !!process.env.TOUCH });
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  p.on('console', (m) => m.type() === 'error' && console.log('console error:', m.text()));
  await p.goto(url + '?stats', { waitUntil: 'load' });
  await new Promise((r) => setTimeout(r, 1500));
  await p.screenshot({ path: `${out}/0-start.png` });
  if (process.env.PROFILE) await p.evaluate((v) => { localStorage.setItem('getaway.profile', v); }, process.env.PROFILE), await p.reload({ waitUntil: 'load' }), await new Promise((r) => setTimeout(r, 1200)), await p.screenshot({ path: `${out}/0-garage-profile.png` });
  await p.click('#btn-drive');
  const shots = (process.env.SHOTS || '4,10,20').split(',').map(Number);
  let t = 0;
  for (const s of shots) {
    // Weave left and right while waiting; pick the first card whenever cards show.
    while (t < s) {
      const key = Math.floor(t / 1.5) % 3 === 0 ? 'KeyA' : Math.floor(t / 1.5) % 3 === 1 ? 'KeyD' : null;
      if (key) await p.keyboard.down(key);
      await new Promise((r) => setTimeout(r, 500));
      if (key) await p.keyboard.up(key);
      if (await p.$eval('#busted', (e) => !e.classList.contains('hidden'))) {
        await p.screenshot({ path: `${out}/busted-${t}.png` });
        await p.click('#btn-garage');
        await new Promise((r) => setTimeout(r, 500));
        await p.screenshot({ path: `${out}/garage-after-${t}.png` });
        await p.click('#btn-drive');
      }
      if (await p.$eval('#crate', (e) => !e.classList.contains('hidden'))) {
        await p.screenshot({ path: `${out}/cards-${t}.png` });
        await p.keyboard.press('Digit1');
      }
      t += 0.5;
    }
    await p.screenshot({ path: `${out}/play-${s}.png` });
  }
  await b.close();
})();
