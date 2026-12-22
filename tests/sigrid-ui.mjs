// Run from a generated --ui sigrid app with its Vite dev server on port 1420.
// Sigrid brings playwright-core. CHROMIUM can point to a local Chromium executable.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const fromApp = createRequire(resolve('package.json'));
const { chromium } = fromApp('playwright-core');
const { THEME_PRESET_IDS, FRAME_PRESETS } = await import(pathToFileURL(resolve('node_modules/@acaprino/sigrid/dist/index.js')));
const chromiumPath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const browser = await chromium.launch(chromiumPath ? { executablePath: chromiumPath } : {});
const origin = process.env.VITE_ORIGIN || 'http://127.0.0.1:1420/';
const failures = [];
let passed = 0;

async function open(platform, width, height) {
  const mobile = platform === 'android' || platform === 'ios';
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce',
    userAgent: { android: 'Mozilla/5.0 (Linux; Android 16)', ios: 'Mozilla/5.0 (iPhone)', linux: 'Mozilla/5.0 (X11; Linux)' }[platform],
  });
  page.on('pageerror', e => failures.push(e.message));
  page.setDefaultTimeout(15_000); // four pages load at once, often on a busy machine
  if (platform) await page.addInitScript(() => {
    window.isTauri = true;
    let next = 0;
    window.channels = new Map();
    window.calls = [];
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } },
      transformCallback: () => ++next,
      async invoke(cmd, args) {
        window.calls.push({ cmd, theme: args?.theme, background: args?.background });
        if (cmd === 'plugin:app|register_listener') window.channels.set(args.handler.id, args.handler);
        if (cmd === 'plugin:app|remove_listener') window.channels.delete(args.channelId);
        if (cmd === 'plugin:event|listen') return ++next;
        if (cmd === 'plugin:window|is_fullscreen' || cmd === 'plugin:window|is_maximized') return false;
        if (cmd === 'plugin:window|is_focused') return true;
        window.backHandler = Array.from(window.channels.values()).at(-1);
      },
    };
  });
  return page;
}

async function fits(page) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => {
    const main = document.querySelector('main');
    const shell = document.querySelector('[data-slot="app-shell"]');
    return Math.max(document.documentElement.scrollWidth - innerWidth, main.scrollWidth - main.clientWidth,
      shell.getBoundingClientRect().bottom - innerHeight);
  });
  assert.ok(overflow <= 1, `overflow ${overflow}px`);
}

async function exercise(platform, frames) {
  const mobile = platform === 'android';
  const page = await open(platform, ...(mobile ? [375, 750] : [1240, 800]));
  const activate = locator => mobile ? locator.tap() : locator.click();
  try {
    for (const theme of THEME_PRESET_IDS) {
      for (const frame of frames) {
        const name = [theme, frame.id, platform].join('/');
        try {
          await page.goto(`${origin}?theme=${theme}&frame=${frame.id}`);
          await page.getByRole('textbox').fill(name);
          assert.equal(await page.locator('html').getAttribute('data-platform'), platform);
          assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
          assert.equal(await page.locator('[data-slot="app-shell"]').count(), 1);
          await fits(page);
          if (!mobile && frame.nav === 'drawer') await activate(page.getByRole('button', { name: /open.*(side|nav|view|menu)/i }).first());
          if (!mobile && frame.nav === 'switcher') await activate(page.getByRole('button', { name: 'Focus', exact: true }));
          const settings = page.locator('button:visible, [role=tab]:visible, [role=menuitem]:visible').filter({ hasText: /^Settings$/ })
            .or(page.getByRole('button', { name: 'Settings', exact: true })).first();
          await activate(settings);
          await page.getByRole('main', { name: 'Settings' }).waitFor();
          await page.emulateMedia({ colorScheme: 'dark' });
          await page.locator('html[data-scheme=dark]').waitFor();
          await fits(page);
          await page.goBack();
          await page.getByRole('textbox').waitFor();
          assert.equal(await page.getByRole('textbox').inputValue(), name);
          await page.emulateMedia({ colorScheme: 'light' });
          await page.locator('html[data-scheme=light]').waitFor();
          passed++;
        } catch (error) {
          failures.push([name, error.message.slice(0, 270)]);
          if (failures.length < 3) console.error(name, (await page.locator('body').ariaSnapshot()).slice(0, 600));
        }
      }
    }
  } finally { await page.close(); }
}

// Send a continuous touch stream to the page background, away from form controls.
async function swipeChecks(page) {
  const session = await page.context().newCDPSession(page);
  const surface = await page.locator('[data-slot=theme-shell-swipe]').boundingBox();
  assert.ok(surface);
  const touch = (type, x, y) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: x == null ? [] : [{ x, y, id: 1 }],
  });
  const start = surface.x + surface.width * 0.8;
  const y = surface.y + surface.height * 0.75;
  const move = async (dx, dy, end) => {
    await touch('touchStart', start, y);
    for (let n = 1; n <= 6; n++) await touch('touchMove', start + dx * n / 6, y + dy * n / 6);
    // Release a stationary finger. Chromium can consume the next activation to cancel a fling.
    await page.waitForTimeout(150);
    await touch(end);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  };
  try {
    await move(-180, 0, 'touchCancel');
    assert.equal(new URL(page.url()).hash, '');
    await move(-15, -90, 'touchEnd');
    assert.equal(new URL(page.url()).hash, '');
    await move(-185, 0, 'touchEnd');
    await page.getByRole('main', { name: 'Settings' }).waitFor();
    await page.goBack();
    await page.getByRole('main', { name: 'Focus' }).waitFor();
  } finally { await session.detach(); }
}

async function nativeChecks() {
  const page = await open('android', 360, 720);
  const back = canGoBack => page.evaluate(value => window.backHandler.onmessage({ canGoBack: value }), canGoBack);
  await page.goto(origin);
  await page.waitForFunction(() => window.backHandler && calls.some(c => c.cmd === 'plugin:sigrid|set_system_bars'));
  await page.waitForFunction(() => calls.some(c => c.cmd === 'plugin:sigrid|app_ready'));
  await swipeChecks(page);
  assert.equal(await page.evaluate(() => calls.filter(c => c.cmd === 'plugin:sigrid|app_ready').length), 1);
  assert.ok(!await page.evaluate(() => calls.some(c => ['app_ready', 'set_system_bars'].includes(c.cmd))));
  assert.equal(await page.evaluate(() => channels.size), 1);
  await page.getByRole('textbox').fill('Review the release');
  await page.getByRole('button', { name: 'Add to list' }).tap();
  const task = page.getByRole('checkbox', { name: 'Review the release' });
  await page.locator('[data-slot=checkbox-control]').tap();
  assert.ok(await task.isChecked());
  await page.getByRole('button', { name: 'Commands' }).tap();
  await page.getByRole('dialog').waitFor();
  await back(false);
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(await page.getByText('Press back again to exit.').count(), 0);
  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByRole('main', { name: 'Settings' }).waitFor();
  await page.getByRole('button', { name: 'Focus' }).tap();
  await page.getByRole('textbox').waitFor();
  await page.getByRole('button', { name: 'Settings' }).tap();
  await page.getByRole('main', { name: 'Settings' }).waitFor();
  await back(true);
  await page.getByRole('textbox').waitFor();
  assert.ok(await task.isChecked());
  assert.ok(await page.evaluate(() => calls.some(c => c.cmd.startsWith('plugin:haptics|'))));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForFunction(() => calls.some(c => c.cmd === 'plugin:sigrid|set_system_bars' && c.theme === 'dark' && /^#[0-9a-f]{6}$/i.test(c.background)));
  await back(false);
  await page.getByText('Press back again to exit.').first().waitFor();
  assert.ok(!await page.evaluate(() => calls.some(c => c.cmd === 'plugin:app|exit')));
  await back(false);
  await page.waitForFunction(() => calls.some(c => c.cmd === 'plugin:app|exit'));
  console.log('Android IPC', await page.evaluate(() => Array.from(new Set(calls.map(c => c.cmd)))));
  await page.close();

  const desktop = await open('linux', 1280, 800);
  await desktop.goto(origin);
  await desktop.getByRole('textbox').fill('keep this');
  await desktop.setViewportSize({ width: 340, height: 610 });
  await desktop.locator('[data-slot="app-shell-bottom"]').waitFor();
  assert.equal(await desktop.getByRole('textbox').inputValue(), 'keep this');
  await desktop.keyboard.press('Control+=');
  await desktop.waitForFunction(() => calls.some(c => c.cmd.includes('zoom')));
  assert.ok(await desktop.evaluate(() => calls.some(c => c.cmd === 'plugin:window|set_theme') && !window.backHandler));
  await desktop.waitForFunction(() => calls.some(c => c.cmd === 'plugin:sigrid|app_ready'));
  assert.ok(await desktop.evaluate(() => calls.some(c => c.cmd === 'plugin:window|is_fullscreen')));
  // The hidden window holds the ground of the page: lib.rs repeats the colours the page computes.
  const colours = readFileSync('src-tauri/src/lib.rs', 'utf8').matchAll(/window::Color\(0x(\w\w), 0x(\w\w), 0x(\w\w), 0xff\)/g);
  const [dark, light] = Array.from(colours, ([, ...rgb]) => `rgb(${rgb.map(part => parseInt(part, 16)).join(', ')})`);
  for (const [colorScheme, ground] of Object.entries({ dark, light })) {
    await desktop.emulateMedia({ colorScheme });
    await desktop.locator(`html[data-scheme=${colorScheme}]`).waitFor();
    assert.equal(await desktop.evaluate(() => getComputedStyle(document.body).backgroundColor), ground, colorScheme);
  }
  await desktop.close();

  for (const platform of ['ios', undefined]) {
    const tab = await open(platform, 390, 844);
    await tab.goto(origin + '?theme=unknown&frame=unknown#settings');
    await tab.getByRole('main', { name: 'Settings' }).waitFor();
    assert.equal(await tab.locator('html').getAttribute('data-platform'), platform || null);
    if (platform === 'ios') {
      await tab.waitForFunction(() => calls.some(c => c.cmd === 'plugin:sigrid|set_system_bars') && calls.some(c => c.cmd === 'plugin:sigrid|app_ready'));
      assert.ok(!await tab.evaluate(() => Boolean(window.backHandler)));
    } else {
      assert.ok(!await tab.evaluate(() => window.backHandler || window.calls?.some(c => c.cmd === 'plugin:sigrid|set_system_bars')));
    }
    await tab.evaluate(() => {
      for (const [edge, size] of Object.entries({top: 37, left: 13, right: 15, bottom: 21}))
        document.documentElement.style.setProperty('--safe-' + edge, size + 'px');
    });
    const insets = await tab.evaluate(() => {
      const shell = getComputedStyle(document.querySelector('[data-slot=app-shell]'));
      const bottom = getComputedStyle(document.querySelector('[data-slot=app-shell-bottom]'));
      return [shell.paddingTop, shell.paddingLeft, shell.paddingRight, shell.paddingBottom, bottom.paddingBottom];
    });
    assert.deepEqual(insets, ['37px', '13px', '15px', '0px', '21px']);
    await fits(tab);
    await tab.close();
  }
}

try {
  // On the first load Vite transforms every module, which can take longer than a check allows.
  const first = await browser.newPage();
  await first.goto(origin, { timeout: 60_000 });
  await first.close();
  const frames = Object.values(FRAME_PRESETS);
  await Promise.all(['linux', 'android'].flatMap(os => [exercise(os, frames.slice(0, 4)), exercise(os, frames.slice(4))]));
  console.log(`${passed} theme/frame/viewport combinations passed`);
  assert.deepEqual(failures, []);
  await nativeChecks();
  assert.deepEqual(failures, []);
  console.log('Mock host and browser checks passed');
} finally { await browser.close(); }
