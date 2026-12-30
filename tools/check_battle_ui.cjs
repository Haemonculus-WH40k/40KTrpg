// Run with Node, Playwright and Chrome. All archive requests use the working tree.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const root = path.resolve(__dirname, '..');
const base = 'https://archive.invalid/40KTrpg/';

// Exercise the actual file pickers and storage, including DH's standalone build.
async function checkD100(page,goto) {
  const card=require('./d100_fixture.cjs');
  for(const system of ['DH','DW','RT','OW','BC']){
    const file={name:system+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(card(system)))};
    const dh=system==='DH',dw=system==='DW',rt=system==='RT',ow=system==='OW';
    const button=name=>page.getByRole('button',{name,exact:true}).first().click();
    const undo=dh?'button[onclick="undo()"]':dw||rt?'#undo':ow?'[data-o=undo]':'[data-bc=undo]';
    // Start each scenario with the training opponents in the private test context.
    await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();});
    if(dh){
      await goto('forthefalsegod.html');
      await button('试用示例战斗');
      await page.setInputFiles('#sheets',file);
      await page.waitForSelector('#pop[open]');
      await button('加入战斗');
    }else if(dw||rt){
      await goto('battle/?system='+(dw?'deathwatch':'roguetrader'));
      await page.setInputFiles('#cardFile',file);
      await page.waitForSelector('#unit[open]');
      await page.locator('#edit').evaluate(f=>f.requestSubmit());
      await page.waitForSelector('#unit:not([open])',{state:'attached'});
    }else{
      await goto('battle/'+(ow?'onlywar':'blackcrusade')+'.html');
      await button('导入角色');
      await page.setInputFiles('dialog input[name=file]',file);
      await button('导入');
      await page.waitForSelector('dialog[open]',{state:'hidden'});
    }
    await page.reload();
    const read=()=>page.evaluate(()=>{
      const snapshots=Object.values(localStorage).map(s=>{try{return JSON.parse(s);}catch{return null;}});
      const actor=snapshots.flatMap(s=>s?.units||[]).find(u=>u.name==='试射员');
      const guns=actor.weapons.filter(w=>(w.weapon||w.name).includes('试验枪'));
      return {left:actor.ammoStock[0].left,slot:actor.weapons.indexOf(guns[0]),
        guns:guns.map(w=>[w.weapon||w.name,w.grade??w.quality,w.ammo,!!w.jammed])};
    });
    const pre=await read();
    assert.equal(pre.left,6,system);
    assert.deepEqual(pre.guns,[['左手 · 试验枪',2,3,false],['右手 · 试验枪',0,4,false]],system);
    const weapon=()=>page.selectOption(dw||rt?'#weapon':'select[name=weapon]',String(pre.slot));
    if(dh){
      await page.evaluate(slot=>{
        chooseAttacker(state.units.findIndex(u=>u.name==='试射员'));
        tableWeapon(slot);
        openTurn('reload');
      },pre.slot);
      await page.click('#actForm .primary');
    }else if(dw){
      await weapon();
      await page.locator('#dwUtility summary').first().click();
      await page.selectOption('#utility','reload');
      await page.click('#doUtility');
    }else if(rt){
      await weapon();
      await page.locator('#utility summary').first().click();
      await page.selectOption('#utilityMode','reload');
      await page.locator('#other').evaluate(f=>f.requestSubmit());
    }else{
      await weapon();
      await page.click(ow?'[data-o=reload]':'[data-bc=reload]');
    }
    const loaded=structuredClone(pre);
    loaded.guns[0][2]=9;
    loaded.left=0;
    assert.deepEqual(await read(),loaded,system+' shared reserve');
    await page.click(undo);
    assert.deepEqual(await read(),pre,system+' undo reload');
    // A 99 misses. The best-quality gun spends one round without jamming.
    if(dh){
      await page.locator('.targetDeck .troop').first().click();
      await page.fill('#qDie','99');
      await page.click('#qRoll');
      await button('确认结算');
    }else if(dw||rt){
      await weapon();
      await page.fill(rt?'#toHit':'#attackRoll','99');
      await page.click(rt?'#roll':'#fire');
      await page.click('#apply');
    }else{
      await weapon();
      await page.fill('input[name=roll]','99');
      await button('掷骰并结算');
    }
    const fired=structuredClone(pre);
    fired.guns[0][2]=2;
    assert.deepEqual(await read(),fired,system+' spend only the selected magazine');
    await page.click(undo);
    assert.deepEqual(await read(),pre,system+' undo shot');
  }
}

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (!url.href.startsWith(base)) return route.abort();
    const local = decodeURIComponent(url.pathname.slice('/40KTrpg/'.length));
    const file = path.resolve(root, local + (url.pathname.endsWith('/') ? 'index.html' : ''));
    assert.ok(file.startsWith(root + path.sep));
    await route.fulfill({ path: file });
  });
  const resize = async width => {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), page.url()+' at '+width);
  };
  const goto = url => page.goto(base + url);
  const click = name => page.getByRole('button', { name, exact: true }).click();
  await goto('');
  assert.equal(await page.textContent('h1'), '战锤40,000跑团档案馆');
  for (const width of [1366, 741, 390, 320]) {
    await resize(width);
    assert.ok(await page.locator('h1').evaluate(el => el.offsetHeight < 1.5 * parseFloat(getComputedStyle(el).lineHeight)));
  }

  const generator=page.locator('#generator[download]');
  const zip=await generator.getAttribute('href');
  const match=/^downloads\/战锤40K人物卡生成器-Win64-D100-(\d+\.\d+\.\d+)\.zip$/.exec(zip);
  assert.ok(match,zip);
  const fileInfo=await require('node:fs/promises').stat(path.join(root,zip));
  assert.ok(fileInfo.isFile() && fileInfo.size>0);
  const version='D100 v'+match[1];
  const size='ZIP '+Number((fileInfo.size/1024**2).toFixed(1))+' MiB';
  const title=await generator.getAttribute('title');
  assert.ok(title.includes(version+' ·') && title.includes(size),title);
  assert.match(await generator.innerText(),/伟大的lichzeta/);
  await page.click('#resources');
  const offline=page.locator('#offline[open] a[download][href$=".zip"]');
  assert.equal(await offline.getAttribute('href'),zip);
  assert.match(await offline.innerText(),/伟大的lichzeta/);
  assert.ok((await offline.innerText()).split('\n')[0].endsWith(version));
  assert.ok((await page.innerText('#offline')).includes(size));
  assert.ok(await page.locator('#offline .scroll').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await page.keyboard.press('Escape');
  await resize(1366);
  assert.equal(await page.locator('.shelves article').count(),5);
  await page.fill('#phrase','战友');
  await page.press('#phrase','Enter');
  await click('唯有战争');
  await page.waitForSelector('#results a[href^="onlywar/"]');
  const results=await page.locator('#results a').evaluateAll(rows=>rows.map(row=>decodeURIComponent(row.href)));
  assert.ok(results.length>0 && results.every(url=>url.includes('/onlywar/') && !/pages\/b0[34]_/.test(url)));
  await page.locator('#results a').first().click();
  await page.waitForURL(/onlywar\/index\.html\?doc=/);
  await page.waitForFunction(()=>document.querySelector('iframe')?.contentWindow?.CSS?.highlights?.get('archive')?.size>0);
  await goto('tables/index.html?system=onlywar&id=vehicle-25&value=5');
  assert.equal(await page.innerText('#detail .selected td:first-child'),'5');
  await goto('tables/index.html?system=onlywar&id=powers');
  await page.waitForSelector('#detail tbody a');
  assert.equal(await page.locator('#detail tbody a').count(),35);
  await page.fill('#q','炼狱');
  assert.match(await page.innerText('#detail .selected'),/INFERNO/);
  await resize(320);
  assert.ok(await page.locator('#detail .scroll').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await goto('battle/index.html?system=onlywar&mode=vehicle');
  await page.waitForURL(/onlywar\.html\?system=onlywar&mode=vehicle/);
  await page.waitForSelector('#owVehicle:not([hidden])');
  await resize(1366);
  await goto('');
  await page.fill('#phrase','堕落');
  await page.press('#phrase','Enter');
  await click('黑色远征');
  await page.waitForSelector('#results a[href^="blackcrusade/"]');
  await page.locator('#results a').first().click();
  await page.waitForURL(/blackcrusade\/index\.html\?doc=/);
  await page.waitForFunction(()=>document.querySelector('iframe')?.contentWindow?.CSS?.highlights?.get('archive')?.size>0);
  await goto('tables/index.html?system=blackcrusade&id=phenomena&value=75');
  await page.waitForSelector('#detail .selected');
  assert.match(await page.innerText('#detail .selected'),/亚空间事故/);
  await goto('tables/index.html?system=blackcrusade&id=powers');
  await page.waitForSelector('#detail tbody a');
  assert.equal(await page.locator('#detail tbody a').count(),109);
  await page.fill('#q','以太蠕虫');
  assert.match(await page.innerText('#detail .selected'),/20米/);
  await resize(320);
  assert.ok(await page.locator('#detail .scroll').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await goto('tables/index.html?system=blackcrusade&id=npc');
  await page.waitForSelector('#detail tbody a');
  assert.equal(await page.locator('#detail tbody a').count(),36);
  await resize(320);
  await resize(1366);
  await goto('battle/index.html?system=blackcrusade&mode=chaos');
  await page.waitForSelector('[data-k=cp]');
  await page.fill('[data-k=cp]','30');
  await page.click('[data-c=adjust]');
  assert.match(await page.innerText('.bcLast'),/幕间待处理赠礼/);
  await goto('battle/blackcrusade.html?mode=gifts');
  await page.fill('[data-k=one]','00');
  await page.fill('[data-k=two]','01');
  await page.click('[data-c=draw]');
  assert.match(await page.innerText('#bcChosen'),/混沌缠绕/);
  await page.click('[data-c=take]');
  assert.match(await page.innerText('.bcLast'),/30 堕落.*混沌缠绕/);
  await goto('battle/blackcrusade.html?mode=powers');
  await page.fill('[data-k=query]','厄运之刃');
  await page.click('[data-use]');
  assert.equal(await page.inputValue('[data-k=mod]'),'-10');
  for(const [key,n] of Object.entries({pr:3,roll:11,phen:75,peril:'00'}))await page.fill('[data-k='+key+']',String(n));
  await page.click('[data-c=psy]');
  assert.match(await page.innerText('.bcLast'),/厄运之刃.*湮灭/);
  await resize(320);
  await goto('battle/blackcrusade.html?mode=requisition');
  await page.fill('[data-k=goods]','备用弹匣');
  await page.fill('[data-k=acqRoll]','01');
  await page.click('[data-c=acquire]');
  assert.match(await page.innerText('.bcLast'),/备用弹匣.*取得/);
  await resize(1366);
  await goto('battle/blackcrusade.html?mode=compact');
  await page.fill('[data-k=primary]','夺取星舰');
  await page.fill('[data-k=objectives]','星图\n船员\n封锁\n舰桥');
  await page.check('[data-k=god0]');
  await page.click('[data-c=convene]');
  await page.reload();
  await resize(320);
  for(let i=0;i<4;i++)await page.click('[data-c=goal'+i+']');
  await page.fill('[data-k=personalDie]','2');
  await page.click('[data-c=personal]');
  await page.fill('[data-k=infDie0]','3');
  await page.fill('[data-k=cpDie0]','1');
  await page.check('[data-k=verdict]');
  await page.click('[data-c=win]');
  assert.match(await page.innerText('.bcLast'),/夺取星舰.*成功.*恶名 \+6/);
  await resize(1366);
  await goto('battle/blackcrusade.html?mode=initiative');
  await page.fill('input[name=corruption]','60');
  await page.selectOption('select[name=cpSource]','failure');
  await page.click('[data-bc=saveStatus]');
  await page.getByText('1 项待处理赠礼 ›',{exact:true}).click();
  assert.equal(await page.inputValue('[data-k=giftSource]'),'failure');
  await goto('forthefalsegod.html');
  await click('试用示例战斗');
  await page.click('.targetDeck .troop');
  await page.fill('#qDie','37');
  await click('灵能速查');
  const rows = page.locator('#desk-powerMatches tr');
  assert.equal(await rows.count(),82);
  await page.fill('#desk-powerQuery','Fire Bolt');
  assert.equal(await rows.count(),1);
  await page.click('#desk-powerMatches .powerStar');
  await page.click('#desk-powerClear');
  await page.click('#desk-powerOnly');
  assert.equal(await rows.getAttribute('data-power'),'fireBolt');
  await click('灵能现象表');
  await page.click('[data-ref="powers"]');
  await page.click('#powerOnly');
  assert.equal(await page.locator('#powerMatches tr').count(),1);
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('[id]')].every(el => document.getElementById(el.id) === el)));
  await page.keyboard.press('Escape');
  await page.goBack();
  assert.equal(await page.inputValue('#qDie'),'37');
  await resize(320);
  await page.click('#menu');
  await click('灵能速查');
  assert.equal(await rows.count(),1);
  await click('返回攻击结算');
  assert.equal(await page.inputValue('#qDie'),'37');
  await goto('forthefalsegod.html?view=powers');
  await page.click('#desk-powerOnly');
  assert.equal(await rows.count(),1);
  await goto('forthefalsegod.html?ref=powers');
  assert.equal(await page.locator('#codex[open] #powerMatches tr').count(),82);

  for (const system of ['deathwatch','roguetrader','roguetrader&mode=void']) {
    const naval = system.includes('void');
    await resize(1366);
    await goto('battle/?system='+system);
    await page.waitForSelector('#stage');
    const left = await page.locator('aside').boundingBox();
    assert.ok(left.x + left.width <= (await page.locator('#combat').boundingBox()).x);
    if (system === 'roguetrader') {
      await page.evaluate(() => {
        const bot = { ...structuredClone(state.units[1]), name:'第三人', id:state.nextId++ };
        state.units.push(bot);
        render();
      });
    }
    await resize(390);
    const list = page.locator('#rtMiniOrder button');
    assert.equal(await list.count(),await page.locator('#roster .unit').count());
    if (!naval) {
      const dw = system === 'deathwatch';
      const target = dw ? '6' : '3';
      await page.selectOption('#target',target);
      await page.fill('#tb','8');
      await page.fill('#cover','4');
      await page.selectOption('#weapon','1');
      await page.selectOption('#weapon','0');
      for (const [key,value] of [['target',target],['tb','8'],['cover','4']]) {
        assert.equal(await page.inputValue('#'+key),value,key);
      }
      await page.fill(dw ? '#attackRoll' : '#toHit','15');
      await page.click(dw ? '#fire' : '#roll');
    } else {
      await page.click('#execute');
      await page.evaluate(() => { active().lock=10; render(); });
      await page.selectOption('#locked','0');
      await page.selectOption('#aimAt0','');
      assert.ok(await page.isDisabled('#fireNow'));
      await page.selectOption('#aimAt0','2');
      await page.fill('#fireRoll0','24');
      await page.fill('#fireRoll1','36');
      await page.click('#fireNow');
      await page.fill('#damage0_0','0 6');
      assert.ok(await page.isDisabled('#commitFire'));
      await page.fill('#damage0_0','6 6');
      assert.ok(await page.isEnabled('#commitFire'));
    }
    const pending = naval ? '#pending' : '#apply';
    await list.first().click();
    assert.ok(await page.isVisible(pending));
    let warning='';
    page.once('dialog', async d => { warning = d.message(); await d.dismiss(); });
    await list.last().click();
    assert.match(warning,/预览/);
    assert.ok(await page.isVisible(pending));
    page.once('dialog', d => d.accept());
    await list.last().click();
    assert.equal(await list.last().getAttribute('aria-pressed'),'true');
    assert.ok(!await page.isVisible(pending));
    await resize(320);
    await page.click('#rtMenu');
    await page.click('[data-view="powers"]');
    await page.waitForSelector('#powerSearch');
  }
  // Exercise the actual commit and undo path separately from cancelling a preview.
  for (const system of ['deathwatch','roguetrader','roguetrader&mode=void']) {
    const naval=system.includes('void'),dw=system==='deathwatch';
    await resize(1366);
    await goto('battle/?system='+system);
    await page.waitForSelector('#stage');
    // The previous navigation test leaves the last unit selected in this browser context.
    await page.evaluate(()=>{state=demos();render();});
    if (naval) {
      await page.click('#execute');
      await page.selectOption('#aimAt0','2');
      await page.fill('#fireRoll0','11');
      await page.click('#fireNow');
      await page.fill('#damage0_0','9 9');
    } else {
      await page.fill(dw?'#attackRoll':'#toHit','13');
      await page.click(dw?'#fire':'#roll');
      const dice=page.locator(dw?'form:has(#apply) input[id^="hit"]':'form:has(#apply) input[id^="dice"]');
      await dice.first().waitFor();
      for(const field of await dice.all()) {
        const values=(await field.inputValue()).trim().split(/\s+/);
        await field.fill(values.map(()=>'9').join(' '));
      }
    }
    const snapshot=()=>page.evaluate(()=>({
      spent:active().used, attacked:active().attacked, fired:active().fired,
      ammo:active().weapons?.[0].ammo,
      units:state.units.map(u=>({hp:u.hp,crew:u.crew,morale:u.morale}))
    }));
    const before=await snapshot();
    await page.click(naval?'#commitFire':'#apply');
    const after=await snapshot();
    assert.ok(after.units.some((u,i)=>u.hp<before.units[i].hp),system+' damage');
    if (naval) {
      assert.equal(after.fired,true);
      assert.ok(after.units[1].crew<before.units[1].crew && after.units[1].morale<before.units[1].morale);
    } else {
      assert.equal(after.attacked,true);
      assert.equal(after.ammo,before.ammo-1);
      assert.ok(after.spent>before.spent);
    }
    await page.click('#undo');
    assert.deepEqual(await snapshot(),before,system+' undo');
  }
  await checkD100(page,goto);
  await page.unroute('**/*');
  // A local copy in /40KTrpg/ keeps the portal links. A downloaded file stands alone.
  const fs = require('node:fs/promises');
  const dir = await fs.mkdtemp(path.join(require('node:os').tmpdir(),'datapad-'));
  const file = path.join(dir,'forthefalsegod.html');
  await fs.copyFile(path.join(root,'forthefalsegod.html'),file);
  try {
    await page.goto(pathToFileURL(file).href+'?view=powers');
    assert.equal(await rows.count(),82);
    assert.equal(await page.locator('.portalLinks').count(),0);
  } finally {
    await fs.unlink(file);
    await fs.rmdir(dir);
  }
  assert.deepEqual(errors,[]);
}
(async () => {
  const browser = await chromium.launch({ channel:'chrome', headless:true });
  try { await check(browser); console.log('Archive, DH, DW, RT, OW, BC and void combat passed.'); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
