// node tools/ow_books_check.cjs, after ow_books.py; requires playwright and Chrome.
const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..');
const book = path.join(root, '唯有战争', '唯有战争整合v6.3源工程');
const tmp = path.join(root, 'tmp', 'owbooks');
const urls = JSON.parse(fs.readFileSync(path.join(tmp, 'manifest.json'))).filter(p=>p.endsWith('.html'));
(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const checks = [], problems = [];
    for(const width of [320,760,1200]) {
      const page = await browser.newPage({viewport:{width,height:760}});
      page.on('pageerror', e=>problems.push([width,'script',e.message]));
      for(const url of urls) {
        await page.goto(pathToFileURL(path.join(book,url)).href);
        const issues = await page.evaluate(() => {
          const out = [];
          const elements = document.querySelectorAll('html, body, h1,h2,h3,p,a,table,tr,td,th,caption,div,img,button,summary');
          for (const e of elements) {
            if (!e.getClientRects().length) continue;
            const r=e.getBoundingClientRect();
            if (r.left < -1 || r.right > innerWidth+1 || (e.clientWidth && e.scrollWidth>e.clientWidth+2))
              out.push([e.tagName,Math.round(r.width),e.scrollWidth,e.innerText.slice(0,40)]);
            if (e.tagName==='IMG' && !e.naturalWidth) out.push(['missing image',e.src]);
          }
          return [out,elements.length];
        });
        checks.push([width,url,issues[1]]);
        if(issues[0].length) problems.push([width,url,issues[0]]);
        if(url==='search.html'){
          const result=await page.evaluate(()=>{
            window.look('绿皮兽人');
            const gm = () => Array.from(document.querySelectorAll('#result a')).filter(a=>a.href.includes('pages/b04_')).length;
            const before=gm();document.getElementById('gm').checked = true;window.look('绿皮兽人');
            const after=gm();window.look('齐射');
            return [before,after,document.querySelectorAll('#result a').length];
          });
          if(result[0]!==0||!result[1]||!result[2])problems.push([width,'search',result]);
        }
        if (['index.html','search.html','pages/b01_1982.html','pages/b01_3432.html','pages/b01_2624.html','pages/b01_1159.html','pages/b01_1840.html','pages/b02_0861.html','pages/b04_0047.html','errata.html'].includes(url)) {
          await page.screenshot({path:path.join(tmp,width+'-'+path.basename(url)+'.png')});
        }
      }
      await page.close();
    }
    fs.writeFileSync(path.join(tmp,'viewport.json'),JSON.stringify({checks,problems},null,2));
    console.log('Pages x widths',checks.length, 'elements',checks.reduce((a,b)=>a+b[2],0), 'issues',problems.length,JSON.stringify(problems).slice(0,1200));
    if(problems.length)process.exitCode=1;
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
