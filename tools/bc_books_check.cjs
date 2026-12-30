// node tools/bc_books_check.cjs, after bc_books.py; requires playwright and Chrome.
const { chromium } = require('playwright');
const { pathToFileURL } = require('url');
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..');
const web = process.argv.includes('--web');
const book = web ? path.resolve(__dirname, '..', 'blackcrusade', 'content') : path.join(root, '黑色远征', '黑色远征整合v6.3源工程');
const tmp = path.join(root, 'tmp', 'bcbooks');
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
          const elements = document.querySelectorAll('html, body, h1,h2,h3,h4,p,a,table,tr,td,th,caption,div,img,button,summary');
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
            window.look('破碎的锁链');
            const gm = () => Array.from(document.querySelectorAll('#result a')).filter(a=>a.textContent.includes('破碎的锁链 ·')).length;
            const before=gm();document.getElementById('gm').checked = true;window.look('破碎的锁链');
            const after=gm();window.look('恶名');
            return [before,after,document.querySelectorAll('#result a').length];
          });
          if(result[0]!==0||!result[1]||!result[2])problems.push([width,'search',result]);
        }
        if (['index.html','search.html','c6243.html','c5918.html','c0341.html','c1557.html','c5968.html','s004.html','s184.html','errata.html'].includes(url)) {
          await page.screenshot({path:path.join(tmp,(web?'web-':'')+width+'-'+path.basename(url)+'.png')});
        }
      }
      await page.close();
    }
    fs.writeFileSync(path.join(tmp,web?'viewport-web.json':'viewport.json'),JSON.stringify({checks,problems},null,2));
    console.log('Pages x widths',checks.length, 'elements',checks.reduce((a,b)=>a+b[2],0), 'issues',problems.length,JSON.stringify(problems).slice(0,1200));
    if(problems.length)process.exitCode=1;
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
