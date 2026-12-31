// Run with Node, Playwright and Chrome. Both origins use this checkout only.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '..');
const site = 'https://archive.invalid/40KTrpg/';
const body = '第七码头值夜官亲启。\n封存[[夜航名册]]，钟响后方可离岗。';
const saved = '愿末班船上的灯火永不熄灭';
const oath = '桥上尚有一人便不撤岗';
const latin = 'Pontem servabo.';

async function localPage(context, errors) {
  await context.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith('file:')) return route.continue();
    if (!url.startsWith(site)) {
      errors.push(url);
      return route.abort();
    }
    const name = new URL(url).pathname.slice(new URL(site).pathname.length);
    const file = path.resolve(root, decodeURIComponent(name));
    assert(file.startsWith(root + path.sep));
    return route.fulfill({path:file});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => {
    // Inspect the actual ClipboardItem without writing to the host clipboard.
    Object.defineProperty(navigator, 'clipboard', {value:{
      async write(items) { window.copiedPNG = await items[0].getType('image/png'); }
    }});
    window.printRuns = [];
    const put = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      window.printRuns.push(text);
      return put.call(this, text, ...args);
    };
  });
  return page;
}

async function checkWidth(page) {
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({width, height:820});
    const overflow = await page.evaluate(() => {
      const dialog = document.querySelector('#sealPicker[open]');
      return Math.max(document.documentElement.scrollWidth - innerWidth,
        dialog ? dialog.scrollWidth - dialog.clientWidth : 0);
    });
    assert(overflow <= 1, 'overflow of ' + overflow + 'px at ' + width + 'px');
  }
}

// Exercise actual pointer capture and transformed hit targets. Derive the
// direction from the current geometry so this also works on a rotated layer.
async function drag(page, action) {
  const target = page.locator('#sealTargets .seal-target.selected');
  const handle = action === 'move' ? target : target.locator('.seal-' + action);
  await handle.evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  const center = async locator => {
    const b = await locator.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const [x, y] = await center(handle);
  const [cx, cy] = await center(action === 'move' ? page.locator('#proof') : target);
  let dx = x - cx, dy = y - cy;
  if (action === 'move') [dx, dy] = [dx > 0 ? -61 : 61, dy > 0 ? -48 : 48];
  if (action === 'resize') [dx, dy] = [dx * .24, dy * .24];
  if (action === 'rotate') [dx, dy] = [-dy * .35, dx * .35];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, {steps:6});
  await page.mouse.up();
}

// Decode both real exports and compare all pixels. Keep the reference in the
// browser, so only counts and dimensions need to cross the Playwright bridge.
async function checkExports(page) {
  const reference = await page.locator('#proof').evaluateHandle(canvas =>
    canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height));
  const differences = async source => page.evaluate(async ({ref, source}) => {
    let canvas = typeof source === 'string' && source.startsWith('#') && document.querySelector(source);
    if (!canvas) {
      const blob = source === 'copy' ? window.copiedPNG : source.files[0];
      const signature = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
      if (signature.join() !== '137,80,78,71,13,10,26,10') throw Error('Expected a PNG');
      const image = await createImageBitmap(blob);
      canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d').drawImage(image, 0, 0);
      image.close();
    }
    if (canvas.width !== ref.width || canvas.height !== ref.height) throw Error('Incorrect image size');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const a = new Uint32Array(ref.data.buffer), b = new Uint32Array(data.buffer);
    let changed = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) changed++;
    return changed;
  }, {ref:reference, source});

  await page.locator('#enlarge').click();
  assert.equal(await differences('#largeDispatch'), 0, 'enlarged preview differs from proof');
  await page.locator('#close').click();
  await page.locator('#docCopy').click();
  await page.waitForFunction(() => window.copiedPNG instanceof Blob);
  assert.equal(await differences('copy'), 0, 'clipboard differs from proof');
  const download = page.waitForEvent('download', {timeout:30000});
  await page.locator('#dispatchSave').click();
  const png = await download;
  assert.match(png.suggestedFilename(), /\.png$/);
  assert.equal(await png.failure(), null);
  const input = await page.evaluateHandle(() => {
    const el = document.createElement('input');
    el.type = 'file';
    el.hidden = true;
    document.body.append(el);
    return el;
  });
  await input.setInputFiles(await png.path());
  assert.equal(await differences(input), 0, 'download differs from proof');
  await input.evaluate(el => el.remove());
  await input.dispose();

  // Identical exports would still pass if all three canvases omitted the seal.
  await page.locator('#removeSeal').click();
  await page.locator('#dispatchSave:enabled').waitFor();
  assert.equal(await page.locator('#sealTargets .seal-target').count(), 0);
  assert(await differences('#proof') > 1000, 'removing the seal did not change the image');
  await page.locator('#undoSeals').click();
  await page.locator('#dispatchSave:enabled').waitFor();
  assert.equal(await differences('#proof'), 0, 'undo did not restore the sealed image');
  await reference.dispose();
}

async function exercise(browser, file) {
  const context = await browser.newContext({
    viewport:{width:1280, height:900}, offline:true, serviceWorkers:'block'
  });
  const errors = [];
  const page = await localPage(context, errors);
  const base = file ? pathToFileURL(root + path.sep).href : site;
  const dispatch = base + 'dispatch/index.html';
  const openTool = id => page.goto(base + 'administratum/index.html?tool=' + id);
  const q = selector => page.locator(selector);
  const draft = (incoming = false) => page.evaluate(incoming => JSON.parse(incoming
    ? sessionStorage.getItem('40ktrpg.dispatch.handout.v1')
    : localStorage.getItem('40ktrpg.dispatch.v1')), incoming);
  const layer = async () => (await draft()).seals[0];
  const ready = () => q('#dispatchSave:enabled').waitFor();
  const targets = q('#proofStage #sealTargets .seal-target');
  const picker = q('#sealPicker');
  const preset = async (style, index) => {
    await q('#sealPickerPresetTab').click();
    const [verse] = await q('#sealPickerVerse').selectOption({index});
    await picker.locator('[data-style="' + style + '"]').click();
    await picker.waitFor({state:'hidden'});
    await ready();
    return verse;
  };

  await page.goto(dispatch);
  await q('#body').fill(body);
  await q('#doc-wax').selectOption('none');
  await q('#doc-paper').selectOption('ivory');
  await ready();
  const original = await draft();
  await openTool('seal');
  await q('[name=oath]').fill(saved);
  await q('#generate').click();
  await q('#sealChoices [data-style="尖拱圣龛"]').click();
  await q('#keep').click();
  await q('[name=oath]').fill(oath);
  await q('[name=latin]').fill(latin);
  await q('#generate').click();
  await q('#sealChoices [data-style="交叉战剑"]').click();
  assert.equal(await q('#output [data-id=oath] dd').textContent(), oath);
  await q('#attachSeal').click();
  await page.waitForURL(url => url.pathname.endsWith('/dispatch/index.html'));
  await ready();
  assert.equal(await q('#body').inputValue(), body);
  assert.deepEqual((await draft()).design, original.design);
  assert.equal(await draft(true), null);
  const attached = await draft();
  assert.equal(attached.seals.length, 1);
  assert.equal(attached.seals[0].mark.style, '交叉战剑');
  assert.equal(attached.seals[0].mark.oath, oath);
  assert.equal(attached.seals[0].mark.latin, latin);
  assert.equal(await page.evaluate(() => sessionStorage.getItem('40ktrpg.dispatch.pendingSeal.v1')), null);
  await page.reload();
  await ready();
  assert.deepEqual(await draft(), attached, 'refresh reapplied the attachment');
  assert.equal(await targets.count(), 1);
  const printed = await page.evaluate(() => window.printRuns.join(''));
  assert(printed.includes(oath) && printed.includes(latin), 'missing custom inscription');
  assert(!printed.includes('夜航名册'), 'unredacted text in artwork');

  await targets.first().click();
  await q('#centerSeal').click();
  const centered = await layer();
  assert.equal(centered.x, 50);
  assert.equal(centered.y, 50);
  await targets.first().press('Shift+ArrowRight');
  assert.equal((await layer()).x, 51, 'keyboard nudge');
  await q('#resetSeal').click();
  assert.deepEqual(await draft(), attached, 'reset changed the inscription or document');
  for (const [field, key] of [['sealX','x'], ['sealY','y'], ['sealSize','size'], ['sealAngle','angle']]) {
    const control = q('#' + field);
    const before = (await layer())[key];
    await control.press('ArrowDown');
    await control.press('Tab');
    await ready();
    assert.notEqual((await layer())[key], before, field + ' did not update the draft');
  }
  for (const [action, keys] of [['move',['x','y']], ['resize',['size']], ['rotate',['angle']]]) {
    const before = await layer();
    await drag(page, action);
    await ready();
    const after = await layer();
    for (const key of keys) {
      assert(Number.isFinite(after[key]), key);
      assert.notEqual(after[key], before[key], action + ' did not change ' + key);
    }
    for (const key of ['x','y','size','angle'].filter(k => !keys.includes(k)))
      assert.equal(after[key], before[key], action + ' unexpectedly changed ' + key);
  }
  const local = await draft();
  await q('#finishSeal').click();
  await q('.seal-target.selected').waitFor({state:'hidden'});
  assert(!await q('#sealTools').isVisible());
  await targets.first().click();
  await checkExports(page);
  assert.deepEqual(await draft(), local);
  await page.reload();
  await ready();
  assert.deepEqual(await draft(), local, 'transformed seal changed after refresh');

  // Use the normal handout path as well. Its layers belong to the current tab.
  await openTool('npc');
  await q('[name=name]').fill('马库斯·灰桥');
  await q('#generate').click();
  await q('#send').click();
  await page.waitForURL('**/dispatch/index.html?from=administratum');
  await ready();
  const handout = await q('#body').inputValue();
  assert(handout.includes('马库斯·灰桥'));
  assert.equal(await targets.count(), 0);
  await q('#addSeal').click();
  await q('#sealPickerSavedTab').click();
  await checkWidth(page);
  await picker.locator('[data-saved]').click();
  await ready();
  const first = (await draft(true)).seals[0];
  assert.equal(first.mark.oath, saved);
  assert.equal(first.mark.style, '尖拱圣龛');
  await q('#addSeal').click();
  await q('#sealPickerPresetTab').click();
  await checkWidth(page);
  const quickVerse = await preset('黑羽双翼', 5);
  assert.equal(await targets.count(), 2);
  const second = (await draft(true)).seals[1];
  assert.equal(second.mark.style, '黑羽双翼');
  assert.equal(second.mark.oath, quickVerse);
  await q('#replaceSeal').click();
  const replacement = await preset('日冕圣环', 9);
  await checkWidth(page);
  const incoming = await draft(true);
  assert.equal(incoming.body, handout);
  assert.equal(incoming.seals.length, 2);
  assert.deepEqual(incoming.seals[0], first);
  assert.equal(incoming.seals[1].mark.style, '日冕圣环');
  assert.equal(incoming.seals[1].mark.oath, replacement);
  for (const key of ['x','y','size','angle']) assert.equal(incoming.seals[1][key], second[key]);
  await q('#activeSeal').selectOption({index:0});
  await q('#frontSeal').click();
  await ready();
  assert.deepEqual((await draft(true)).seals, [...incoming.seals].reverse());
  await q('#undoSeals').click();
  await ready();
  assert.deepEqual(await draft(true), incoming);
  await q('#activeSeal').selectOption({index:0});
  await q('#removeSeal').click();
  await ready();
  assert.deepEqual((await draft(true)).seals, [incoming.seals[1]]);
  await q('#undoSeals').click();
  await ready();
  assert.deepEqual(await draft(true), incoming);
  await page.reload();
  await ready();
  assert.equal(await targets.count(), 2);
  assert.equal(await q('#body').inputValue(), handout);
  assert.deepEqual(await draft(), local, 'handout overwrote the regular draft');

  // A seal made from the handout's picker must go back to that same handout.
  await q('#addSeal').click();
  await q('#sealPickerMake').click();
  const third = '凡过此门皆须通报姓名';
  await q('[name=oath]').fill(third);
  await q('#generate').click();
  await q('#attachSeal').click();
  await page.waitForURL(url => url.pathname.endsWith('/dispatch/index.html'));
  await ready();
  const returned = await draft(true);
  assert.equal(await q('#body').inputValue(), handout);
  assert.deepEqual(returned.seals.slice(0, 2), incoming.seals);
  assert.equal(returned.seals.length, 3);
  assert.equal(returned.seals[2].mark.oath, third);
  await page.reload();
  await ready();
  assert.equal(await targets.count(), 3);
  assert.deepEqual(await draft(), local, 'returning seal overwrote the regular draft');
  await q('#transferNote a').click();
  await page.waitForURL(dispatch);
  await ready();
  assert.equal(await q('#body').inputValue(), body);
  assert.equal(await targets.count(), 1);
  assert.deepEqual(await draft(true), returned);
  assert.deepEqual(errors, []);
  await context.close();
  console.log((file ? 'file://' : 'Local site') + ' dispatch seals passed.');
}

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    await exercise(browser, false);
    await exercise(browser, true);
    console.log('Dispatch seals: transfer, layers, handles, undo, PNG, clipboard and mobile (site + file) passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
