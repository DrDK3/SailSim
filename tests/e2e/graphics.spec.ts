import { expect, test, type Page } from '@playwright/test';

/** CI runners draw the scene in software, several times slower (playwright.config.ts). */
const CI_SLOW = process.env.CI ? 2 : 1;

/**
 * The graphics round: the Settings panel (presets kept across a reload, the sound's mute), the
 * scenic camera, and the chase camera's zoom. Visual settings never change the simulation.
 */
async function ready(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?nowelcome');
  await expect(page.getByTestId('stw')).toBeVisible();
  await page.waitForFunction(() => window.__squib!.controller.getState().dart.status !== 'loading', null, { timeout: 60_000 });
  return errors;
}

test('graphics and sound: presets apply and are kept, sound mutes with U, the physics is untouched', async ({ page }) => {
  test.setTimeout(180_000 * CI_SLOW);
  const errors = await ready(page);
  const before = await page.evaluate(() => window.__squib!.input());
  // The canvas's pixels per CSS pixel: the resolution the preset draws at.
  const scale = () => page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    return c.width / c.clientWidth;
  });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('menuitemcheckbox', { name: /^All settings/ }).click();
  const panel = page.getByTestId('settings-panel');
  await expect(panel).toBeVisible();
  // A software renderer starts on Low (the lowest preset: Performance, then Smooth after the juniors round).
  await expect(panel.getByRole('radio', { name: 'Low', exact: true })).toHaveAttribute('aria-checked', 'true');
  const s0 = await scale();
  await panel.getByRole('radio', { name: 'Ultra', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__squib!.controller.getState().graphics?.preset)).toBe('ultra');
  // Ultra draws at full resolution, Low at three quarters. The canvas is resized at the start of the next drawn frame
  // (so it is never shown empty), and the first frame on Ultra compiles new shaders: slow on a software renderer.
  await expect.poll(scale, { timeout: 60_000 * CI_SLOW }).toBeGreaterThan(s0);
  // Scenery and shadows need a reload: the panel says so.
  await expect(panel).toContainText('take effect when the page is reloaded');
  // A single option makes it a custom mix.
  await panel.getByLabel(/Spray from the bow/).uncheck();
  await expect.poll(() => page.evaluate(() => window.__squib!.controller.getState().graphics?.preset)).toBe('custom');
  // Kept in the browser.
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('squib.graphics.v1') ?? 'null'));
  expect(stored.spray).toBe(false);
  expect(stored.water).toBe('high');
  await panel.getByRole('button', { name: 'Close' }).click();
  // Sound: U toggles the mute, and the setting is kept.
  const muted = () => page.evaluate(() => window.__squib!.controller.getState().audio.muted);
  const m0 = await muted();
  await page.keyboard.press('u');
  await expect.poll(muted).toBe(!m0);
  await page.keyboard.press('u');
  await expect.poll(muted).toBe(m0);
  // The controls are as they were: visual settings do not touch the simulation.
  expect(await page.evaluate(() => window.__squib!.input())).toEqual(before);
  expect(errors).toEqual([]);
});

test('cameras: the scenic view circles the boat low and well off; the wheel zooms the chase view', async ({ page }) => {
  test.setTimeout(180_000 * CI_SLOW);
  const errors = await ready(page);
  const camera = page.getByRole('combobox', { name: 'Camera' });
  const pose = () => page.evaluate(() => window.__squib!.controller.cameraInfo()!);
  const boat = () => page.evaluate(() => {
    const s = window.__squib!.snapshot() as { e: number; n: number };
    return [s.e, -s.n] as const;
  });
  const dist = async () => {
    const p = (await pose()).position;
    const [x, z] = await boat();
    return Math.hypot(p[0] - x, p[2] - z);
  };
  // Chase: the wheel moves the camera out.
  const d0 = await dist();
  const canvas = page.locator('canvas').first();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 300);
  await expect.poll(dist, { timeout: 20_000 * CI_SLOW }).toBeGreaterThan(d0 + 4);
  // Scenic: far off and low.
  await camera.selectOption('scenic');
  await expect.poll(async () => (await pose()).position[1], { timeout: 20_000 * CI_SLOW }).toBeLessThan(12);
  await expect.poll(dist, { timeout: 20_000 * CI_SLOW }).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('a resolution change is drawn in the same frame as the resize, so the screen never shows an empty canvas', async ({ page }) => {
  test.setTimeout(120_000 * CI_SLOW);
  const errors = await ready(page);
  // Owner, 18 Nov 2026: the screen blinked every 10–20 s. Dynamic resolution resized the canvas just after a frame
  // was drawn; a resized canvas is empty until drawn again, so an empty frame was shown at every step.
  await page.evaluate(() => {
    type R = { setSize: (...a: unknown[]) => unknown; render: (...a: unknown[]) => unknown };
    const view = (window.__squib!.controller as unknown as { view: { renderer: R } }).view;
    const log: string[] = [];
    (window as unknown as { __frameLog: string[] }).__frameLog = log;
    const r = view.renderer;
    const setSize = r.setSize.bind(r);
    const render = r.render.bind(r);
    r.setSize = (...a: unknown[]) => (log.push('size'), setSize(...a));
    r.render = (...a: unknown[]) => (log.push('draw'), render(...a));
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) =>
      raf((t) => {
        log.push('frame');
        try {
          cb(t);
        } finally {
          log.push('end');
        }
      });
  });
  // Dynamic resolution off (so it does not step by itself here), then two steps as it would take them.
  const width = () => page.evaluate(() => document.querySelector('canvas')!.width);
  await page.evaluate(() => window.__squib!.controller.setAutoLowerGraphics(false));
  await expect.poll(() => page.evaluate(() => (window as unknown as { __frameLog: string[] }).__frameLog.filter((x) => x === 'end').length), { timeout: 60_000 * CI_SLOW }).toBeGreaterThan(2);
  for (const f of [0.7, 1]) {
    // The step and the read in one synchronous call: no frame can run in between (in separate calls one may, and then
    // the canvas has rightly been resized and drawn already).
    const [w0, wNow] = await page.evaluate((f) => {
      const c = document.querySelector('canvas')!;
      const before = c.width;
      (window.__squib!.controller as unknown as { view: { setDynamicScale(f: number): void } }).view.setDynamicScale(f);
      return [before, c.width];
    }, f);
    // Between frames the canvas keeps its size (and what it shows) …
    expect(wNow).toBe(w0);
    // … and the next frame resizes it and draws it.
    await expect.poll(width, { timeout: 60_000 * CI_SLOW }).not.toBe(w0);
  }
  const log = await page.evaluate(() => (window as unknown as { __frameLog: string[] }).__frameLog);
  // Every resize happens inside a frame, and a draw follows it before that frame ends.
  let inFrame = false;
  let pendingResize = false;
  for (const x of log) {
    if (x === 'frame') inFrame = true;
    if (x === 'size') {
      expect(inFrame, `a resize between frames: ${log.join(' ')}`).toBe(true);
      pendingResize = true;
    }
    if (x === 'draw') pendingResize = false;
    if (x === 'end') {
      expect(pendingResize, `a frame ended resized but not drawn: ${log.join(' ')}`).toBe(false);
      inFrame = false;
    }
  }
  expect(log.filter((x) => x === 'size').length).toBeGreaterThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('optimisation (graphics tranche 4): what the hills hide is not drawn, the ground streams, Low halves the larger textures', async ({ page }) => {
  test.setTimeout(180_000 * CI_SLOW);
  const errors = await ready(page);
  await expect.poll(() => page.evaluate(() => window.__squib!.controller.getState().dart.status), { timeout: 60_000 * CI_SLOW }).toBe('loaded');
  type Dart = {
    textureSaving?: { textures: number; savedBytes: number };
    occlusion: { counts: { groups: number; hidden: number; cells: number } };
    terrainStream: { counts: { chunks: number; built: number } };
  };
  const read = () =>
    page.evaluate(() => {
      const d = (window.__squib!.controller as unknown as { view: { dart: Dart } }).view.dart;
      return { saving: d.textureSaving, occ: d.occlusion.counts, stream: d.terrainStream.counts };
    });
  // A software renderer draws the lowest scenery detail: the scenery's textures over 512 pixels are drawn at 512.
  const start = await read();
  expect(start.saving?.textures).toBeGreaterThan(0);
  expect(start.saving?.savedBytes).toBeGreaterThan(1e6);
  // The ground's finest grids are built near the camera only.
  expect(start.stream.built).toBeGreaterThan(0);
  expect(start.stream.built).toBeLessThan(start.stream.chunks / 2);
  expect(start.occ.groups).toBeGreaterThan(500);
  // From Start Bay, 4 m up, looking at the harbour mouth: the hills hide most of the towns and the river.
  await page.evaluate(() => {
    const c = window.__squib!.controller as unknown as { view: { freeCamera(p: number[], t: number[]): void } };
    c.view.freeCamera([1200, 4, 3500], [1134, 8, 3116]);
  });
  await expect.poll(async () => (await read()).occ.hidden, { timeout: 60_000 * CI_SLOW }).toBeGreaterThan(start.occ.groups * 0.4);
  // Back in the harbour, over the town: the near scenery is all drawn again.
  await page.evaluate(() => {
    const c = window.__squib!.controller as unknown as { view: { freeCamera(p: number[], t: number[]): void } };
    c.view.freeCamera([-150, 60, 200], [-300, 0, -100]);
  });
  await expect.poll(async () => (await read()).occ.hidden, { timeout: 60_000 * CI_SLOW }).toBeLessThan(start.occ.groups * 0.4);
  expect(errors).toEqual([]);
});

test('landmarks (graphics tranche 5): the Ferry Boat Inn, the Anchorstone Café and Dart Haven are drawn, each listed with its sources', async ({ page }) => {
  test.setTimeout(180_000 * CI_SLOW);
  const errors = await ready(page);
  await expect.poll(() => page.evaluate(() => window.__squib!.controller.getState().dart.status), { timeout: 60_000 * CI_SLOW }).toBe('loaded');
  const found = await page.evaluate(() => {
    const d = (window.__squib!.controller as unknown as { view: { dart: { fixed: { getObjectByName(n: string): unknown } } } }).view.dart;
    return ['anchorstone-cafe', 'anchorstone-sign', 'ferry-boat-inn-sign', 'darthaven-yard'].filter((n) => d.fixed.getObjectByName(n));
  });
  expect(found).toEqual(['anchorstone-cafe', 'anchorstone-sign', 'ferry-boat-inn-sign', 'darthaven-yard']);
  // The Layers panel lists the eleven, what each is built from and what it is not, and credits the photographs.
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('menuitemcheckbox', { name: /Layers and sources/ }).click();
  const notes = page.getByTestId('landmark-notes');
  await expect(notes.locator('tbody tr')).toHaveCount(11);
  for (const name of ['Dartmouth Castle', 'Ferry Boat Inn', 'Anchorstone Café', 'Greenway House']) await expect(notes).toContainText(name);
  await expect(notes).toContainText('there is no OSM outline for the café at Dittisham');
  await expect(page.getByRole('dialog', { name: 'Map layers and sources' })).toContainText('Geograph Britain and Ireland, CC BY-SA 2.0');
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});
