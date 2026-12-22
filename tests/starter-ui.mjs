// Run from a generated app after npm run build and npm install --no-save playwright-core.
// Set CHROMIUM to a local Chromium executable. No network or running dev server required.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, extname } from 'node:path';

const { chromium } = createRequire(resolve('package.json'))('playwright-core');
const chromiumPath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch(chromiumPath ? { executablePath: chromiumPath } : {});
const errors = [];

// `start` stops the clock and leaves a runtime call unanswered. Without `frames` no animation frame ever comes.
async function pageFor(platform, width, height, touch, start) {
  const colorScheme = start?.dark ? 'dark' : 'light';
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(4000);
  await page.route('**/*', async route => {
    const { origin, pathname } = new URL(route.request().url());
    const file = pathname === '/' ? '/index.html' : pathname;
    if (origin !== 'http://localhost' || !/^\/(index.html|assets\/[\w.-]+)$/.test(file)) return route.abort();
    await route.fulfill({
      body: await readFile('dist' + file),
      contentType: { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' }[extname(file)],
    });
  });
  if (start) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  if (platform) await page.addInitScript(({ os, start }) => {
    if (start && !start.frames) window.requestAnimationFrame = () => 0;
    const callbacks = [];
    window.isTauri = true;
    window.calls = [];
    window.listeners = new Map();
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: event => window.listeners.delete(event) };
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: 'main' } },
      transformCallback: handler => callbacks.push(handler) - 1,
      async invoke(cmd, args) {
        window.calls.push(cmd);
        if (cmd === 'app_ready') window.dark = args.dark;
        switch (cmd) {
          case 'platform_name':
            if (start) await new Promise(() => {});
            return os;
          case 'app_ready': return;
          case 'plugin:app|version': return '0.1.0';
          case 'plugin:app|tauri_version': return '2.13.0';
          case 'plugin:event|listen':
            if (args.target.label !== 'main') throw new Error('Unscoped listener');
            window.listeners.set(args.event, callbacks[args.handler]);
            if (os === 'ios') await new Promise(resolve => window.resumeSetup.push(resolve));
            return args.handler;
          case 'plugin:event|unlisten': return;
          case 'plugin:window-state|save_window_state':
            if (window.denial === null) return;
            if (window.denial !== undefined) throw window.denial;
            throw new Error('window-state.save_window_state not allowed. Permissions associated with this command: window-state:allow-save-window-state');
          case 'plugin:opener|open_url':
            if (args.url !== 'https://tauri.app/') throw new Error('Unexpected URL');
            return;
          default: throw new Error(cmd);
        }
      },
    };
    window.resumeSetup = [];
  }, { os: platform, start });
  await page.goto('http://localhost/');
  await page.getByText(start ? 'Connecting…' : platform ? 'Connected' : 'Browser preview', { exact: true }).waitFor();
  return page;
}

try {
  // The page shows its hidden window once, and says its theme: after two frames, or by a timer where a hidden
  // WebView draws none.
  for (const { frames, dark, steps } of [
    { frames: true, dark: true, steps: [[16, 0], [16, 1], [1000, 1]] },
    { frames: false, dark: false, steps: [[200, 0], [50, 1], [1000, 1]] },
  ]) {
    const page = await pageFor('linux', 900, 640, false, { frames, dark });
    for (const [ms, reveals] of steps) {
      await page.clock.runFor(ms);
      assert.equal(await page.evaluate(() => calls.filter(c => c === 'app_ready').length), reveals, `frames ${frames}, ${ms} ms later`);
    }
    assert.equal(await page.evaluate(() => window.dark), dark);
    await page.close();
  }

  const desktop = await pageFor('linux', 900, 640, false);
  assert.equal(await desktop.locator('#tauri').textContent(), '2.13.0');
  await desktop.waitForFunction(() => calls.includes('app_ready'));
  await desktop.locator('#denied').click();
  assert.match(await desktop.locator('#out').textContent(), /Access blocked as expected/);
  for (const [denial, expected] of [
    ['Command plugin:window-state|save_window_state not allowed by ACL', /Access blocked as expected/],
    ['window-state.save_window_state explicitly denied on origin Local', /Access blocked as expected/],
    ['window-state.save_window_state not allowed. Plugin not found', /check inconclusive/],
    ['Command plugin:window-state|restore_state not allowed by ACL', /check inconclusive/],
    ['IPC unavailable', /check inconclusive/],
    [null, /Unexpected access/],
  ]) {
    await desktop.evaluate(message => { window.denial = message; }, denial);
    await desktop.locator('#denied').click();
    assert.match(await desktop.locator('#out').textContent(), expected);
  }
  await desktop.locator('#open').click();
  assert.match(await desktop.locator('#out').textContent(), /system browser/);
  assert.equal(await desktop.evaluate(() => calls.filter(c => c.includes('open_url')).length), 1);
  await desktop.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await desktop.getByText('Dark', { exact: true }).waitFor();
  if (process.env.SHOTS) await desktop.screenshot({path: process.env.SHOTS + '/desktop.png'});
  await desktop.locator('#events').press('Enter');
  await desktop.evaluate(() => {
    for (let i = 0; i < 80; i++) listeners.get('tauri://focus')();
  });
  assert.equal(await desktop.locator('#log li').count(), 50);
  await desktop.locator('#filter').fill('zzzz');
  await desktop.getByText('No matching events').waitFor();
  await desktop.locator('#clear').click();
  await desktop.getByText('No events yet').waitFor();
  await desktop.keyboard.press('Escape');
  await desktop.locator('#summary').waitFor();
  await desktop.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));
  assert.equal(await desktop.evaluate(() => listeners.size), 0);

  const mobile = await pageFor('android', 390, 844, true);
  await mobile.evaluate(() => {
    for (const [side, n] of Object.entries({top: 37, left: 13, right: 15, bottom: 21}))
      document.documentElement.style.setProperty('--safe-' + side, n + 'px');
  });
  assert.equal(await mobile.locator('#denied').isVisible(), false);
  if (process.env.SHOTS) await mobile.screenshot({path: process.env.SHOTS + '/mobile.png'});
  for (const [width, height] of [[390,844],[844,390],[320,568],[568,250],[768,1024]]) {
    await mobile.setViewportSize({width, height});
    const layout = await mobile.evaluate(() => {
      const nav = document.querySelector('nav').getBoundingClientRect();
      const main = document.querySelector('main');
      return {
        safe: nav.bottom <= innerHeight - 21 && nav.left >= 13 && nav.right <= innerWidth - 15 && main.getBoundingClientRect().top >= 37,
        overflow: main.scrollWidth > main.clientWidth || document.body.scrollWidth > innerWidth,
        target: Array.from(document.querySelectorAll('nav button, #open')).every(el => el.offsetHeight >= 48),
      };
    });
    assert.deepEqual(layout, { safe: true, overflow: false, target: true }, 'Layout ' + width + '×' + height);
  }
  await mobile.locator('#events').tap();
  await mobile.evaluate(() => listeners.get('tauri://resumed')());
  await mobile.getByText('App resumed').waitFor();
  await mobile.goBack();
  await mobile.locator('#summary').waitFor();

  // The text scaling preference can change while the WebView stays at phone width.
  await mobile.setViewportSize({width: 320, height: 568});
  await mobile.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const sizes = await mobile.evaluate(() => ['main', 'nav', 'body'].map(selector => {
    const node = document.querySelector(selector);
    return node.scrollWidth - node.clientWidth;
  }));
  assert.deepEqual(sizes, [0, 0, 0], 'No horizontal clipping at 200%');
  await mobile.locator('#events').tap();
  await mobile.evaluate(() => {
    window.returns = 0;
    const back = history.back.bind(history);
    history.back = () => { window.returns++; back(); };
    document.querySelector('#overview').click();
    document.querySelector('#overview').click();
  });
  await mobile.locator('#summary').waitFor();
  assert.equal(await mobile.evaluate(() => window.returns), 1);

  const ios = await pageFor('ios', 390, 844, true);
  await ios.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
    for (const resolve of resumeSetup) resolve();
  });
  assert.equal(await ios.evaluate(() => calls.filter(c => c.endsWith('|unlisten')).length), 2);
  const preview = await pageFor(null, 375, 640, true);
  await preview.locator('#events').tap();
  await preview.locator('#overview').tap();
  await preview.locator('#summary').waitFor();
  assert.deepEqual(errors, []);
  console.log('Passed desktop, touch, safe areas, Back, event lifecycle and browser preview');
} finally {
  await browser.close();
}
