// Tests actual index.html and studio with deterministic CMS fixtures.
// External scripts are stubbed; this is a functional integration test, not visual QA.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base='http://127.0.0.1:8765';
const loc=(en,zh=en)=>({'en-US':en,'zh-CN':zh});
const articles=[
 {fields:{slug:loc('magazine-fixture-research'),category:loc('Research'),title:loc('Fixture research','测试研究'),author:loc('Fixture author'),publishDate:loc('2026-12-01'),tag:loc('Research'),excerpt:loc('Research summary'),body:loc('Research text. '.repeat(140),'中文研究。'.repeat(80)),coverUrl:loc('https://example.com/fixture.jpg')}},
 {fields:{slug:loc('magazine-fixture-field'),category:loc('Field Notes'),title:loc('Fixture field note','测试田野'),author:loc('Fixture author'),publishDate:loc('2026-12-02'),tag:loc('Field Notes'),excerpt:loc('Field summary'),body:loc('Field text.'),coverUrl:loc('https://example.com/fixture.jpg')}}
];
async function test(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
   const context=await browser.newContext({viewport});
   await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin===base)return route.continue();
    if(u.hostname==='cdn.contentful.com'){
      const type=u.searchParams.get('content_type');
      const items=type==='article'?articles:type==='magazineSettings'?[{fields:{configuration:{title:'Integration Review',includeVoices:false}}}]:[];
      return route.fulfill({contentType:'application/json',body:JSON.stringify({items}),headers:{'access-control-allow-origin':'*'}});
    }
    if(route.request().resourceType()==='script'){
      let body='';if(u.hostname==='cdn.tailwindcss.com')body='window.tailwind={};';
      if(u.pathname.includes('lucide'))body='window.lucide={createIcons(){}};';
      if(u.pathname.includes('marked'))body='window.marked={parse(s){return "<p>"+String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;")+"</p>";}};';
      if(u.pathname.includes('echarts'))body='window.echarts={registerMap(){},init(){return {setOption(){},resize(){}};}};';
      return route.fulfill({contentType:'application/javascript',body});
    }
    return route.abort();
   });
   const p=await context.newPage();
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(base+'/',{waitUntil:'load'});
   await p.waitForFunction(()=>document.querySelector('#mm-mag-home-count')?.textContent.includes('2 contributions')&&document.querySelector('#mm-mag-home-title')?.textContent==='Integration Review');
   assert.equal(await p.locator('[data-target="view-data"]').count(),0);
   assert.equal(await p.locator('#view-data').count(),1);
   await p.locator('#home-magazine-section button').evaluate(el=>el.click());
   await p.waitForFunction(()=>document.querySelector('#view-magazine.active #mm-mag-spread .mm-mag-cover'));
   assert.equal(await p.locator('#mm-mag-home-subtitle,#mm-mag-subtitle').count(),0,'Redundant publication subtitle removed');
   assert.ok(!(await p.locator('#view-magazine .page-header').textContent()).includes('Magazine / Living Edition'),'Redundant page eyebrow removed');
   const sharedHeader=await p.evaluate(()=>{
     const describe=id=>{const header=document.querySelector(id+' .page-header'),title=header.querySelector('h2'),s=getComputedStyle(header),h=getComputedStyle(title);return {background:s.backgroundImage,border:s.borderBottom,margin:s.marginBottom,padding:s.paddingTop,font:h.fontFamily,weight:h.fontWeight,size:h.fontSize,line:h.lineHeight};};
     const magazine=document.querySelector('#home-magazine-section'),maps=document.querySelector('#map-section');
     return {magazine:describe('#view-magazine'),voices:describe('#view-voices'),magazineBeforeMaps:!!(magazine.compareDocumentPosition(maps)&Node.DOCUMENT_POSITION_FOLLOWING)};
   });
   assert.deepEqual(sharedHeader.magazine,sharedHeader.voices,'Magazine inherits Voices Archive header styling');
   assert.ok(sharedHeader.magazineBeforeMaps,'Home magazine precedes both maps');
   for(const selector of ['#home-magazine-section','#view-magazine','#mm-mag-stage']){
     assert.equal(await p.locator(selector).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)','White public magazine background: '+selector);
   }
   assert.equal(await p.locator('#mm-mag-title').textContent(),'Integration Review');
   const cover=await p.locator('#mm-mag-spread .mm-mag-cover').evaluate(el=>({ratio:el.offsetWidth/el.offsetHeight,bg:getComputedStyle(el).backgroundColor,masthead:el.querySelector('.mm-mag-cover-masthead')?.textContent,image:!!el.querySelector('.mm-mag-cover-art')}));
   assert.ok(Math.abs(cover.ratio-420/594)<.005,'A-series paper ratio');
   assert.equal(cover.masthead,'Integration Review','Cover masthead');
   assert.equal(cover.image,true,'Full bleed cover image');
   await p.locator('#mm-mag-next').click();
   assert.equal(await p.locator('#mm-mag-spread > .mm-mag-page').count(),viewport.width<=700?1:2);
   assert.ok(await p.locator('.mm-mag-contents-page .mm-mag-toc-group').count()>=2,'Numbered category groups');
   assert.ok(await p.locator('.mm-mag-contents-image').count()===1,'Contents banner');
   await p.locator('.mm-mag-toc-link').first().click();
   const layout=await p.locator('#mm-mag-spread .mm-mag-feature-page').first().evaluate(el=>({bg:getComputedStyle(el).backgroundColor,columns:el.querySelectorAll('.mm-mag-feature-column').length,photo:!!el.querySelector('.mm-mag-feature-grid.has-photo .mm-mag-feature-image'),headline:el.querySelector('.mm-mag-feature-title')?.getAttribute('aria-label')}));
   assert.deepEqual(layout,{bg:'rgb(255, 255, 255)',columns:3,photo:true,headline:'Fixture field note'},'Reference visual structure');
   const type=await p.locator('#mm-mag-spread .mm-mag-feature-page').first().evaluate(el=>{
     const style=selector=>{const s=getComputedStyle(el.querySelector(selector));return [s.fontFamily.split(',')[0].replace(/["']/g,'').trim(),s.fontWeight];};
     return {title:style('.mm-mag-feature-title'),subtitle:style('.mm-mag-feature-kicker'),body:style('.mm-mag-feature-column')};
   });
   assert.deepEqual(type,{title:['Gupter','700'],subtitle:['Inter','700'],body:['Gupter','400']},'User-specified typography');
   await p.locator('#mm-mag-thumbnails').click();
   assert.ok(await p.locator('.mm-mag-page-tile').count()>2,'Page thumbnails');
   await p.locator('#mm-mag-search-toggle').click();
   await p.locator('#mm-mag-search').fill('Field text');
   assert.ok(await p.locator('.mm-mag-page-tile').count()>0,'Search published pages');
   await p.locator('.mm-mag-page-tile').first().click();
   await p.locator('#mm-mag-panel-close').click();
   await p.locator('#mm-mag-zoom-in').click();
   assert.equal(await p.locator('#mm-mag-zoom-reset').textContent(),'125%');
   await p.locator('#mm-mag-zoom-reset').click();
   await p.locator('#mm-mag-page-jump').fill('1');
   await p.locator('#mm-mag-page-jump').press('Tab');
   assert.equal(await p.locator('#mm-mag-spread .mm-mag-cover').count(),1,'Page jump');
   await p.locator('#mm-mag-reading-toggle').click();
   assert.match(await p.locator('#mm-mag-reading').textContent(),/Fixture research/);
   assert.match(await p.locator('#mm-mag-reading').textContent(),/Fixture field note/);
   await p.evaluate(()=>window.toggleLang());
   await p.waitForFunction(()=>document.querySelector('#mm-mag-reading')?.textContent.includes('Fixture research'));
   assert.equal(await p.locator('#mm-mag-contents').textContent(),'Contents');
   assert.equal(await p.locator('#home-magazine-section button span').textContent(),'Read the Magazine');
   assert.equal(await p.locator('[data-target="view-magazine"]').textContent(),'MAGAZINE');
   assert.ok(!(await p.locator('#mm-mag-reading').textContent()).includes('测试研究'),'No Chinese locale fallback');
   await p.evaluate(()=>window.toggleLang());
   const otherViews=['view-home','view-research','view-writing','view-field','view-voices','view-blog','view-downloads','view-about'];
   for(const id of otherViews){
    await p.locator('[data-target="'+id+'"]').evaluate(el=>el.click());
    assert.equal(await p.locator('#'+id+'.active').count(),1,'Existing view '+id);
   }
   await p.goto(base+'/magazine-studio.html',{waitUntil:'load'});
   await p.waitForFunction(()=>!document.getElementById('apply').disabled&&document.querySelector('#entries')?.textContent.includes('Fixture research')&&document.querySelector('#entries')?.textContent.includes('Fixture field note'));
   assert.equal(await p.locator('#subtitle-zh,#editor-zh').count(),0,'English-only editor');
   assert.match(await p.locator('#source-status').textContent(),/Published source: Contentful/);
   await p.locator('#artwork').selectOption('https://example.com/fixture.jpg');
   await p.locator('#pick-cover').click();
   assert.equal(await p.locator('#cover').inputValue(),'https://example.com/fixture.jpg');
   await p.locator('#title').fill('Edited integration title');
   const frame=p.frameLocator('#preview');
   await frame.locator('#mm-mag-title').filter({hasText:'Edited integration title'}).waitFor({state:'attached'});
   await frame.locator('#mm-mag-spread .mm-mag-cover-masthead').filter({hasText:'Edited integration title'}).waitFor();
   assert.ok(await p.locator('.page-card').count()>1,'Page navigator');
   await p.locator('#preview-page').selectOption('2');
   await frame.locator('#mm-mag-spread .mm-mag-contents-page').waitFor();
   await p.locator('#preview-zoom').selectOption('1.25');
   assert.equal(await frame.locator('#mm-mag-zoom-reset').textContent(),'125%');
   await p.locator('#apply').click();
   await frame.locator('#mm-mag-title').filter({hasText:'Edited integration title'}).waitFor({state:'attached'});
   await frame.locator('#mm-mag-spread .mm-mag-cover-masthead').filter({hasText:'Edited integration title'}).waitFor();
   await p.locator('#save-local').click();
   assert.match(await p.locator('#status').textContent(),/saved in this browser/);
   await p.locator('#title').fill('Unsaved title');
   await p.locator('#restore-local').click();
   assert.equal(await p.locator('#title').inputValue(),'Edited integration title');
   assert.deepEqual(errors,[],'Uncaught page errors');
   console.log('PASS: full-site navigation, CMS fixture and studio ('+viewport.width+'px)');
   await context.close();
  }
 } finally {await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
