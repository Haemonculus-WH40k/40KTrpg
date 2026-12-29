// Optional browser regression. Run with Playwright and Chrome or Chromium installed.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const base=pathToFileURL(path.resolve(__dirname,'../battle/onlywar.html')).href;
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.OW_BROWSER||'chrome'});
 try {
  const page=await browser.newPage({viewport:{width:1366,height:820}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const click=x=>page.locator('[data-ov="'+x+'"]').first().click();
  const field=x=>page.locator('[data-v="'+x+'"]');
  const sel=(x,n)=>field(x).selectOption(String(n));
  const fill=(x,n)=>field(x).fill(String(n));
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('40ktrpg.ow.vehicles.v1')));
  const overflow=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.owv-content,.owv-dialog[open],.owv-scroll,.owv-grid')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className)),[]);
  await page.goto(base+'?mode=vehicle');
  await page.waitForSelector('#owVehicle .owv-layout');
  await page.locator('.owv-seed summary').click();
  await fill('roll',23);await fill('damageDice','8 8 8');await click('resolve');
  assert.equal((await state()).vehicles[1].si,17);
  assert.equal((await state()).vehicles[0].weapons[0].ammo,11);
  await click('undo');assert.equal((await state()).vehicles[1].si,35);
  await click('tab/move');await click('resolve');
  assert.equal((await state()).vehicles[0].moved,12);
  await click('next');assert.equal((await state()).focus,2);
  await click('next');assert.equal((await state()).round,2);
  assert.equal((await state()).vehicles[0].prev,-10);
  await click('edit/crew');
  const driver=await page.evaluate(()=>OWDesk.units()[0]);
  if(driver){
   await sel('actor/1',0);
   assert.equal(await field('crew.1.name').inputValue(),driver.name);
   assert.equal(+await field('crew.1.op').inputValue(),driver.operate??driver.ag);
  }
  await field('crew.1.gunner').check();
  await click('save');
  await click('add');await sel('preset','custom');
  await fill('name','试验车 <b>42</b>');await fill('max',48);await click('pane/weapons');
  await fill('weapons.0.damage','2d10+11');await fill('weapons.0.rof.2',4);
  await click('save');
  assert.equal((await state()).vehicles[2].si,48);
  assert.equal(await page.locator('.owv-title h2').textContent(),'试验车 <b>42</b>');
  assert.equal(await page.locator('.owv-title h2 b').count(),0);
  await click('tab/hit');await fill('raw',74);await click('resolve');
  assert.equal((await state()).vehicles[2].crit,6);
  await page.locator('.owv-result details summary').click();
  assert.match(await page.locator('.owv-result a').getAttribute('href'),/vehicle-28&value=6/);
  await click('tab/repair');await sel('job','crit');await fill('roll',12);await click('resolve');
  assert.equal((await state()).vehicles[2].crit,5);
  await click('up');await click('down');
  await click('remove');assert.equal((await state()).vehicles.length,2);
  await click('undo');
  await page.locator('#owSidebar a[href="?mode=attack"]').click();
  await page.waitForSelector('#owPersonal:not([hidden])');
  await page.locator('#owSidebar a[href="?mode=vehicle"]').click();
  await page.waitForSelector('.owv-layout');assert.equal((await state()).vehicles.length,3);
  await click('focus/1');
  await click('tab/move');await sel('move','full');await click('resolve');
  await click('tab/attack');await field('helper').check();await fill('roll',23);await click('resolve');
  assert((await state()).vehicles[0].crew[1].usedHelper);
  await click('init');
  for(const width of [1440,1024,910,768,390,320]){
   await page.setViewportSize({width,height:800});
   for(const tab of ['attack','move','crew','hit','repair']){
    await click('tab/'+tab);
    await overflow();
   }
   await click('add');await sel('preset','bane');
   for(const pane of ['body','crew','weapons','state']){
    await click('pane/'+pane);await overflow();
   }
   await click('cancel');
  }
  await click('remove');await click('remove');await click('remove');
  assert.equal((await state()).vehicles.length,0);
  await click('undo');assert.equal((await state()).vehicles.length,1);
  await click('next');
  assert.deepEqual(errors,[]);
  console.log('OW vehicle UI passed · 6 viewports, live crew copy, personal/vehicle switching, initiative, combat, repair, undo');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
