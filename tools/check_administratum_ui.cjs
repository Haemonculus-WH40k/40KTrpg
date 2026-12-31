// Use a local checkout for all page requests. Run with Node, Playwright and Chrome.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname,'..');
const base = 'https://archive.invalid/40KTrpg/';
const tools = ['npc','hive','ship','relic','astro','seal','machine','petition','casefile','death'];

async function exercise(browser, offline) {
  const ctx = await browser.newContext({viewport:{width:1280,height:850}});
  const page = await ctx.newPage();
  const errors=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',async route=>{
    const url=route.request().url();
    if (url.startsWith('file:')) return route.continue();
    if (!url.startsWith(base)) {errors.push(url);return route.abort();}
    const f=path.resolve(root,decodeURIComponent(new URL(url).pathname.slice('/40KTrpg/'.length)));
    assert(f.startsWith(root+path.sep));
    await route.fulfill({path:f});
  });
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.lastClipboard=text;}}});
  });
  const home=offline?pathToFileURL(path.join(root,'index.html')).href:base+'index.html';
  const open=async tool=>{
    await page.goto(home);
    assert.equal(await page.locator('a[href="administratum/index.html"]').count(),2);
    await page.locator('.studio').click();
    assert.equal(await page.locator('#offices a').count(),11);
    await page.locator('[data-id="'+tool+'"]').click();
  };
  const checkWidth=async width=>{
    await page.setViewportSize({width,height:822});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    assert(overflow<=1,'overflow '+overflow+' at '+width+' on '+page.url());
  };
  await open('dispatch');
  assert.equal(await page.locator('h1').textContent(),'帝国文书局');
  await page.locator('#body').fill('旧稿不能被新内容覆盖。');
  await page.locator('nav a[href*="administratum"]').click();
  await checkWidth(320);
  const startUrl=page.url();
  if(!offline) {
    for(const id of tools) {
      await page.goto(startUrl);
      await page.locator('[data-id="'+id+'"]').click();
      await page.locator('#output .headline').waitFor();
      assert(!/undefined|\[object Object\]|NaN/.test(await page.locator('#output').innerText()),id);
      const hero=page.locator('#output .headline');
      const before=await page.locator('#output').textContent();
      const name=await hero.textContent();
      await hero.locator('button').click();
      await page.locator('#generate').click();
      assert.equal(await hero.textContent(),name,'locking '+id);
      await page.locator('#undo').click();
      assert.equal(await page.locator('#output').textContent(),before,'undo '+id);
      await page.locator('#unlock').click();
      assert.equal(await page.locator('#output [aria-pressed=true]').count(),0);
      for(const width of [320,390,768,860,1280]) await checkWidth(width);
      await page.locator('#copy').click();
      const copied=await page.evaluate(()=>window.lastClipboard);
      assert(copied.includes(await hero.locator('dd').textContent()),id);
      for(const secret of await page.locator('#output details dd').allTextContents()) {
        assert(!copied.includes(secret),'private detail in public copy: '+id);
      }
    }
    await open('astro');
    await page.locator('[name=message]').fill('紧急发报，原地等待。\n切勿离舰。');
    await page.locator('[name=intensity]').selectOption('清晰');
    await page.locator('#generate').click();
    assert((await page.locator('#output > dl').textContent()).includes('紧急发报，原地等待。\n切勿离舰。'));
    await page.locator('[name=intensity]').selectOption('亚空间风暴');
    await page.locator('[name=noise]').selectOption('讯号脱落');
    await page.locator('#generate').click();
    assert((await page.locator('#output > dl').textContent()).includes('▓'));
    await open('seal');
    await page.locator('[name=oath]').fill('信仰如钢永不折断'.repeat(3));
    await page.locator('#generate').click();
    assert(await page.locator('#preview').evaluate(c=>{
      const g=c.getContext('2d');
      return c.width===960 && c.height>1000 && g.getImageData(0,0,1,1).data[3]===0 && g.getImageData(480,300,1,1).data[3]===255;
    }));
    const downloaded=page.waitForEvent('download');
    await page.locator('#png').click();
    const file=await downloaded;
    assert.match(file.suggestedFilename(),/\.png$/);
    assert.equal(await file.failure(),null);
    await open('casefile');
    await page.locator('[name=subject]').fill('<img src=x onerror=alert(1)>');
    await page.locator('#generate').click();
    assert.equal(await page.locator('#output img').count(),0);
    assert((await page.locator('#output').textContent()).includes('<img src=x'));
  }
  await open('npc');
  await page.locator('[name=name]').fill('莱昂·维尔');
  await page.locator('[name=world]').selectOption('巢都世界');
  await page.locator('#generate').click();
  const old=await page.locator('#output').textContent();
  assert(old.includes('巢都世界') && old.includes('莱昂·维尔'));
  const secrets=await page.locator('#output details dd').allTextContents();
  assert(secrets.length>=2);
  await page.locator('#keep').click();
  assert.equal(await page.locator('#total').textContent(),'1');
  await page.locator('[name=secrets]').selectOption('关闭');
  await page.locator('#generate').click();
  assert.equal(await page.locator('#output details').count(),0);
  await page.locator('#records').click();
  await page.locator('#files a').click();
  assert.equal(await page.locator('#output').textContent(),old);
  await page.locator('#copy').click();
  const publicText=await page.evaluate(()=>window.lastClipboard);
  await page.locator('#send').click();
  await page.waitForURL('**/dispatch/index.html?from=administratum');
  assert.equal(await page.locator('#body').inputValue(),publicText);
  assert.equal(await page.locator('#doc-subject').inputValue(),'帝国户籍摘录');
  assert.equal(await page.locator('#dispatchSave').isEnabled(),true);
  for(const line of secrets) assert(!publicText.includes(line));
  await page.locator('#transferNote a').click();
  assert.equal(await page.locator('#body').inputValue(),'旧稿不能被新内容覆盖。');
  await page.goto(startUrl);
  await page.locator('#records').click();
  page.once('dialog',d=>d.accept());
  await page.locator('#files button').click();
  assert.equal(await page.locator('#total').textContent(),'0');
  assert.deepEqual(errors,[]);
  await ctx.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    await exercise(browser,false);
    await exercise(browser,true);
    console.log('Administratum: catalogue, all generators, mobile, locks, privacy, PNG, archive and dispatch (site + file) passed.');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
