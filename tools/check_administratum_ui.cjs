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
  page.setDefaultTimeout(12000);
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
    window.printRuns=[];
    const put=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      if(this.canvas.id==='proof')window.printRuns.push(text);
      return put.call(this,text,...args);
    };
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.lastClipboard=text;}}});
  });
  const home=offline?pathToFileURL(path.join(root,'index.html')).href:base+'index.html';
  const open=async tool=>{
    await page.goto(home);
    assert.equal(await page.locator('a[href="administratum/index.html"]').count(),2);
    await page.locator('.studio').click();
    await page.waitForLoadState('load');
    assert.equal(await page.locator('#offices a').count(),11);
    await page.locator('[data-id="'+tool+'"]').click();
    await page.waitForLoadState('load');
  };
  const checkWidth=async width=>{
    await page.setViewportSize({width,height:822});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    assert(overflow<=1,'overflow '+overflow+' at '+width+' on '+page.url());
  };
  await open('dispatch');
  assert.equal(await page.locator('h1').textContent(),'帝国文书局');
  if(!offline){
    assert.equal(await page.locator('#doc-layout option').count(),6);
    assert.equal(await page.locator('#doc-paper option').count(),9);
    await page.locator('#morePresets').click();
    assert.equal(await page.locator('#presets button:visible').count(),21);
    await page.locator('#presets [data-dispatch="12"]').click();
    assert.equal(await page.locator('#doc-layout').inputValue(),'signal');
    await page.waitForFunction(()=>document.querySelector('#proof').width>document.querySelector('#proof').height);
  }
  await page.locator('#body').fill('旧稿不能被新内容覆盖。');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('40ktrpg.dispatch.v1'))?.body),'旧稿不能被新内容覆盖。');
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
      await page.evaluate(()=>{window.printRuns=[]});
      await page.locator('#compose').click();
      assert(await page.locator('#proof').isVisible(),id);
      const print=await page.evaluate(()=>window.printRuns.join(''));
      const docTitle=await page.locator('#pressTitle').textContent();
      assert(print.includes(docTitle),id);
      for(const secret of await page.locator('#output details dd').allTextContents()) {
        assert(!copied.includes(secret),'private detail in public copy: '+id);
        assert(!print.replace(/\s/g,'').includes(secret.replace(/\s/g,'')),'private detail in PNG: '+id);
      }
      if(id==='seal'){
        const latin=await page.locator('[data-id=latin] dd').textContent();
        assert(print.includes(latin.slice(0,12)));
      }
      await page.locator('#exitPress').click();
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
    assert.equal(await page.locator('[name=verse] option').count(),49);
    await page.locator('[name=theme]').selectOption('殉道');
    assert.equal(await page.locator('[name=verse] option').count(),7);
    await page.locator('[name=verse]').selectOption({index:1});
    const verse=await page.locator('[name=verse]').inputValue();
    for(const format of ['中拉对照','拉丁碑铭','中文竖排']){
      await page.locator('[name=format]').selectOption(format);
      await page.locator('#generate').click();
      assert.equal(await page.locator('#output [data-id=oath] dd').textContent(),verse);
      assert.match(await page.locator('#output [data-id=latin] dd').textContent(),/Altare/);
    }
    await page.locator('#undo').click();
    assert.equal(await page.locator('[name=format]').inputValue(),'拉丁碑铭');
    assert.equal(await page.locator('[name=verse]').inputValue(),verse);
    await page.locator('#controls [type=reset]').click();
    assert.equal(await page.locator('[name=verse] option').count(),49);
    const designs=page.locator('#sealChoices button');
    assert.equal(await designs.count(),12);
    const unchanged=await page.locator('#output [data-id=oath] dd').textContent();
    for(const design of await designs.all()){
      await design.click();
      assert.equal(await design.getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#output [data-id=oath] dd').textContent(),unchanged);
    }
    await page.locator('#output [data-field=wax]').click();
    await page.locator('[data-style="黑羽双翼"]').click();
    assert.equal(await page.locator('#output [data-id=wax] dd').textContent(),'琥珀');
    assert.equal(await page.locator('#output [data-id=arms] dd').textContent(),'翼骷髅');
    await page.locator('#matchSeal').uncheck();
    await page.locator('[data-style="日冕圣环"]').click();
    assert.equal(await page.locator('#output [data-id=arms] dd').textContent(),'翼骷髅');
    await page.locator('#undo').click();
    assert.equal(await page.locator('[name=style]').inputValue(),'黑羽双翼');
    await page.locator('.seal-art').click();
    await page.locator('#zoomedSeal').click();
    assert(await page.locator('#zoomedSeal.full').isVisible());
    await page.locator('#closeSeal').click();
    await page.locator('#controls [type=reset]').click();
    await page.locator('[name=oath]').fill('信仰如钢永不折断'.repeat(3));
    await page.locator('#generate').click();
    assert(await page.locator('#preview').evaluate(c=>{
      const g=c.getContext('2d');
      return c.width===960 && c.height>1000 && g.getImageData(0,0,1,1).data[3]===0 && g.getImageData(480,300,1,1).data[3]===255;
    }));
    const downloaded=page.waitForEvent('download',{timeout:30000});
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
  await page.locator('#output .headline').waitFor();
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
  await page.waitForURL('**/dispatch/index.html',{waitUntil:'load'});
  assert.equal(await page.locator('#body').inputValue(),'旧稿不能被新内容覆盖。');
  if(!offline) {
    await open('seal');
    await page.locator('[name=oath]').fill('自拟的中文誓词');
    await page.locator('[name=latin]').fill('Memoriam tuam servabo.');
    await page.locator('#generate').click();
    await page.locator('[data-style="尖拱圣龛"]').click();
    await page.locator('button[data-field=oath]').click();
    await page.locator('[name=latin]').fill('Aliud');
    await page.locator('#generate').click();
    assert.equal(await page.locator('[data-id=latin] dd').textContent(),'Memoriam tuam servabo.');
    await page.locator('#keep').click();
    await open('casefile');
    await page.locator('[name=subject]').fill('这行不该打印');
    await page.locator('#generate').click();
    await page.locator('#printTop').click();
    const pixels=page.locator('#pixels');
    const gallery=page.locator('#editions button');
    assert.equal(await gallery.count(),8);
    assert.equal(await page.locator('#stock option').count(),10);
    await page.locator('#dieChoice').selectOption('chalice');
    for(let n=0;n<8;n++){
      await page.evaluate(()=>{window.printRuns=[]});
      await gallery.nth(n).click();
      assert.equal(await gallery.nth(n).getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#printError').textContent(),'');
      assert(await page.evaluate(()=>window.printRuns.includes('这行不该打印')));
    }
    await page.locator('[data-edition="gazette"]').click();
    for(const width of [320,390,768,1280]){
      await checkWidth(width);
      assert(await page.locator('#press').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    await page.locator('#editPage summary').click();
    await page.locator('#edit-subject').fill('采石场笛声');
    await page.locator('#edit-note').fill('请核对车号。');
    await page.locator('#stock').selectOption('ash');
    await page.locator('#insignia').selectOption({index:1});
    assert((await page.locator('#insignia option:checked').textContent()).includes('尖拱圣龛'));
    assert.equal(await page.locator('#stampPattern option').count(),13);
    await page.locator('#stampPattern').selectOption('齿轮机魂');
    assert.equal(await page.locator('#printError').textContent(),'');
    await page.locator('#enclosures summary').click();
    await page.locator('#available input').first().check();
    await page.locator('#available input').last().check();
    assert.match(await pixels.textContent(),/^3 份/);
    await page.locator('#ordered button').filter({hasText:'上移'}).click();
    assert((await page.locator('#ordered>div').first().textContent()).includes('莱昂'));
    await page.evaluate(()=>{window.printRuns=[]});
    await page.locator('#ordered button').filter({hasText:'移除'}).last().click();
    const runs=await page.evaluate(()=>window.printRuns.join(''));
    for(const word of ['采石场笛声','请核对车号。','自拟的中文誓词','Memoriam tuam','莱昂·维尔'])assert(runs.includes(word),word);
    for(const word of [...secrets,'这行不该打印'])assert(!runs.includes(word.slice(0,14)));
    assert.match(await pixels.textContent(),/^2 份/);
    const downloaded=page.waitForEvent('download',{timeout:30000});
    await page.locator('#download').click();
    const image=await downloaded;
    assert.match(image.suggestedFilename(),/合卷-\d+\.png$/);
    assert.equal(await image.failure(),null);
    const small=page.waitForEvent('download',{timeout:30000});
    await page.locator('#jpeg').click();
    const jpeg=await small;
    assert.match(jpeg.suggestedFilename(),/\.jpg$/);
    assert.equal(await jpeg.failure(),null);
    const fs=require('node:fs');
    assert(fs.statSync(await jpeg.path()).size<fs.statSync(await image.path()).size);
    await page.locator('#exitPress').click();
    assert.equal(await page.locator('[name=subject]').inputValue(),'这行不该打印');
    await page.locator('#records').click();
    page.once('dialog',d=>d.accept());
    await page.locator('#files button').first().click();
    await page.locator('#close').click();
  }else{
    await open('npc');
    await page.locator('#compose').click();
    assert(await page.locator('#proof').isVisible());
    await page.locator('#exitPress').click();
  }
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
