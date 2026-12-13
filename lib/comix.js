import {chromium} from 'playwright-core';
import {describePage} from './images.js';

const origin='https://comix.li';
const titlePath=/^\/title\/[a-z0-9]+-[a-z0-9-]+$/;
const readerPath=/^\/title\/[a-z0-9]+-[a-z0-9-]+\/\d+-chapter-[a-z0-9.-]+$/;
export function validateInput(raw, chapter, reader=false) {
  const u=new URL(raw);
  if(u.origin!==origin || u.username || u.password || !(reader?readerPath:titlePath).test(u.pathname) || !/^\d{1,5}(?:\.\d{1,3})?$/.test(chapter)) throw new Error('Enter a Comix title URL and a numeric chapter.');
  return origin+u.pathname;
}
async function withPage(work) {
  let options={channel:'chrome'};
  if(process.platform==='linux' && !process.env.CHROME_PATH){
    const {default:binary}=await import('@sparticuz/chromium');
    options={args:binary.args,executablePath:await binary.executablePath()};
  } else if(process.env.CHROME_PATH) options={executablePath:process.env.CHROME_PATH};
  const browser=await chromium.launch(options);
  try {
    const context=await browser.newContext({serviceWorkers:'block'});
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      const trustedImage=route.request().resourceType()==='image' && /^[a-z0-9]+\.[a-z0-9-]+\.site$/.test(url.hostname);
      if(url.protocol==='https:' && !url.port && (url.hostname==='comix.li' || trustedImage)) return route.continue();
      return route.abort();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(18000);
    return await work(page);
  } finally {await browser.close();}
}
export async function discover(raw,chapter){
  const title=validateInput(raw,chapter);
  return withPage(async page=>{
    await page.goto(title,{waitUntil:'domcontentloaded'});
    const search=page.locator('input[placeholder^="Search chapter"]');
    const readerButton=page.locator('button[aria-label="Chapter list"]');
    if(!await search.count()){
      await readerButton.last().click({force:true});
      await page.locator('input[aria-label="Search chapter"]').waitFor();
    }
    const searchField=search.count()?search:page.locator('input[aria-label="Search chapter"]');
    await searchField.fill(chapter);
    await page.waitForFunction(n=>Array.from(document.querySelectorAll('.mchap-row__ch')).some(e=>e.textContent.trim()==='Ch.'+n),chapter);
    const rows=page.locator('.mchap-row');
    const collected=new Map();
    let complete=false;
    for(let batch=0;batch<50;batch++){
    const releases=await rows.evaluateAll((list,n)=>list.filter(r=>r.querySelector('.mchap-row__ch')?.textContent.trim()==='Ch.'+n).map(r=>{
      const group=r.querySelector('.mchap-row__group');
      const link=r.querySelector('.mchap-row__primary');
      return {name:group?.textContent.trim()||'Unknown group',official:group?!!group.querySelector('[aria-label="Official"]'):null,url:link.href,id:link.pathname.split('/').pop().split('-')[0]};
    }),chapter);
    for(const release of releases) collected.set(release.id,release);
    const footer=await page.locator('.mchap-foot__hint').innerText();
    if(/Showing\s+1\s+to\s+\d+\s+of\s+\d+\s+items?/i.test(footer) && !await page.locator('.mchap-foot button[aria-label="Next page"]').isEnabled()){
      complete=true;break;
    }
    const next=page.locator('.mchap-foot button[aria-label="Next page"]');
    if(!await next.count() || !await next.isEnabled()) break;
    const first=await rows.first().locator('.mchap-row__primary').getAttribute('href');
    await next.click();
    await page.waitForFunction(previous=>document.querySelector('.mchap-row__primary')?.getAttribute('href')!==previous,first);
    await rows.first().waitFor();
    }
    return {title:await page.title(),chapter,releases:[...collected.values()],complete};
  });
}
export async function measure(raw,chapter,expanded=false){
  const url=validateInput(raw,chapter,true);
  return withPage(async page=>{

    await page.goto(url,{waitUntil:'domcontentloaded'});
    const pages=page.locator('.rpage-page');
    await pages.first().waitFor({state:'attached'});
    const shapes=await pages.evaluateAll(nodes=>nodes.map(n=>{
      const [w,h]=n.style.aspectRatio.split('/').map(Number);
      return h/w;
    }));
    if(!shapes.length || shapes.some(h=>!Number.isFinite(h)||h<=0)) throw new Error('Page geometry unavailable.');
    const total=shapes.reduce((a,b)=>a+b,0);
    const images=page.locator('.rpage-page img');
    const samples=[], failures=[], seen=new Set();
    const fractions=expanded?[.03,.08,.14,.20,.27,.34,.41,.48,.55,.62,.69,.76,.83,.90,.97]:[.04,.22,.40,.58,.76,.96];
    for(const fraction of fractions){
      let end=0;
      const idx=shapes.findIndex(h=>(end+=h)>=total*fraction);
      const target=pages.nth(idx);
      try{
        await target.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
        const image=page.locator('.rpage-page').nth(idx).locator('img');
        await image.waitFor({state:'attached'});
        await image.evaluate(img=>img.scrollIntoView({block:'center',behavior:'instant'}));
        await image.evaluate(img=>img.decode());
        const meta=await image.evaluate(img=>({width:img.naturalWidth,height:img.naturalHeight}));
        const bytes=await image.evaluate(img=>new Promise((resolve,reject)=>{
          const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
          const context=canvas.getContext('2d');context.drawImage(img,0,0);
          canvas.toBlob(blob=>blob?blob.arrayBuffer().then(resolve,reject):reject(new Error('Canvas export blocked.')),'image/png');
        })).then(buffer=>Buffer.from(buffer));
        const sample=await describePage(bytes,idx+1,fraction);
        sample.region=Math.round(fraction*100)/100;
        if(!seen.has(idx)){samples.push(sample);seen.add(idx);}
      }catch(e){failures.push({page:idx+1,reason:e.message.split('\n')[0]});}
    }
    return {pageCount:shapes.length,samples,failures};
  });
}
