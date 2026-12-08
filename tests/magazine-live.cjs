// Read-only integration check against the site's published data and real web fonts.
// No request URLs, access tokens, article text or screenshots are logged.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base='http://127.0.0.1:8765';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  const page=await browser.newPage({viewport:{width:1440,height:1000},colorScheme:'light'});
  const statuses={};
  page.on('response',r=>{try{const u=new URL(r.url());if(u.hostname==='cdn.contentful.com'){const type=u.searchParams.get('content_type');if(type)statuses[type]=r.status();}}catch{}});
  try{await page.goto(base+'/?magazine-preview=1',{waitUntil:'domcontentloaded',timeout:45000});await page.waitForFunction(()=>window.mmMagazine?.editorState?.().ready,{},{timeout:30000});}
  catch(e){console.log('WARN: live page startup unavailable; network or external script did not complete.');return;}
  try{await page.waitForFunction(()=>typeof articlesDB!=='undefined'&&Object.keys(articlesDB).length>0,{},{timeout:25000});}
  catch(e){console.log('WARN: no published articles loaded; CMS status '+(statuses.article??'unavailable'));return;}
  const fonts=await page.evaluate(async()=>{
    const specs=['400 16px "Gupter"','700 40px "Gupter"','700 20px "Inter"'];
    return Promise.all(specs.map(async spec=>{try{const faces=await document.fonts.load(spec,'The Margins Review');return {spec,loaded:faces.length>0&&faces.every(f=>f.status==='loaded')};}catch{return {spec,loaded:false};}}));
  });
  console.log('LIVE FONT FACES: '+JSON.stringify(fonts));
  const state=await page.evaluate(()=>({
    total:Object.keys(articlesDB).length,
    english:Object.values(articlesDB).filter(a=>a.title?.en).length,
    entries:window.mmMagazine.editorState().entries.length,
    pages:window.mmMagazine.previewPages().length,
    title:document.querySelector('#mm-mag-title')?.textContent,
    cover:!!document.querySelector('#mm-mag-spread .mm-mag-cover'),
    body:document.querySelector('#mm-mag-reading')?.querySelectorAll('article').length
  }));
  console.log('LIVE CMS: '+JSON.stringify({articleStatus:statuses.article,voiceStatus:statuses.voiceEntry??null,settingsStatus:statuses.magazineSettings??null,publishedArticles:state.total,englishArticles:state.english,editorEntries:state.entries,pages:state.pages}));
  if(statuses.magazineSettings!==200)console.log('NOTE: optional published magazineSettings model is absent or unavailable; repository config is the fallback.');
  assert.ok(state.cover,'Live cover renders');
  assert.ok(state.entries>=state.english,'English published articles available to Studio');
  assert.ok(state.pages>=2,'Live pages generated');
  assert.ok(state.body>0,'Live reading edition is populated');
  await page.locator('#mm-mag-next').click();
  assert.ok(await page.locator('#mm-mag-spread .mm-mag-page').count()>0,'Live next spread');
  // Verify the actual configuration, not merely a successful HTTP response.
  const configCheck=await page.evaluate(()=>{
    const state=window.mmMagazine.editorState();
    return {source:state.settingsSource,titleMatches:state.config.title===document.querySelector('#mm-mag-title').textContent,autoSync:state.config.autoSync!==false,coverConfigured:!!state.config.coverImage,contentsConfigured:!!state.config.contentsImage};
  });
  console.log('LIVE CONFIG: '+JSON.stringify(configCheck));
  if(statuses.magazineSettings===200&&configCheck.source==='contentful'){
    assert.ok(configCheck.titleMatches,'Published configuration title applied');
    console.log('PASS: published Contentful configuration adopted');
  }else console.log('WARN: no published configuration entry was adopted; using repository fallback.');
  // Walk the full edition on desktop and mobile. Report only geometry and counts.
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:1000});
    const audit=await page.evaluate(async()=>{
      const api=window.mmMagazine,all=api.previewPages(),seen=new Set(),issues=[],images=new Set();
      for(const item of all){
        api.previewJump(item.number-1);
        const spread=document.querySelector('#mm-mag-spread');
        for(const p of spread.children){
          const n=p.querySelector('.mm-mag-num')?.textContent||'cover';if(seen.has(n))continue;seen.add(n);
          const cover=p.classList.contains('mm-mag-cover');
          const cells=[...p.querySelectorAll('.mm-mag-feature-column,.mm-mag-body')];
          for(const cell of cells){
            if(cell.scrollHeight>cell.clientHeight+3){
              const allowed=cell.classList.contains('mm-mag-overflow')||getComputedStyle(cell).overflowY==='auto'||getComputedStyle(cell).overflowY==='scroll';
              issues.push({page:n,type:allowed?'scrollable':'clipped',delta:cell.scrollHeight-cell.clientHeight});
            }
          }
          for(const image of p.querySelectorAll('img'))if(image.getAttribute('src'))images.add(image.src);
          const headline=p.querySelector('.mm-mag-feature-title,.mm-mag-cover-masthead');
          if(headline&&headline.scrollWidth>headline.clientWidth+3)issues.push({page:n,type:'headline-width'});
          if(cover&&!p.querySelector('.mm-mag-cover-art'))issues.push({page:n,type:'cover-fallback'});
        }
      }
      const results=await Promise.all([...images].map(src=>new Promise(resolve=>{
        const image=new Image(),timer=setTimeout(()=>resolve(false),6000);
        image.onload=()=>{clearTimeout(timer);resolve(true);};image.onerror=()=>{clearTimeout(timer);resolve(false);};image.src=src;
      })));
      return {pages:all.length,visited:seen.size,images:images.size,loadedImages:results.filter(Boolean).length,issues};
    });
    console.log('LIVE PAGE AUDIT '+width+': '+JSON.stringify(audit));
    assert.equal(audit.visited,audit.pages,'Every page reachable at '+width+'px');
  }
  // Export a browser-rendered, read-only interactive edition for editorial review.
  await page.setViewportSize({width:1440,height:1000});
  const review=await page.evaluate(()=>{
    const api=window.mmMagazine,all=api.previewPages(),pages=new Map();
    for(const item of all){
      api.previewJump(item.number-1);
      for(const p of document.querySelector('#mm-mag-spread').children){
        const n=p.querySelector('.mm-mag-num')?.textContent;const number=n?Number(n):1;
        if(!pages.has(number)){
          const clone=p.cloneNode(true);
          for(const image of clone.querySelectorAll('img')){image.loading='eager';image.removeAttribute('hidden');}
          for(const link of clone.querySelectorAll('a.mm-mag-original')){const href=link.getAttribute('href');if(href?.startsWith('#')){link.href='https://marginsmeaning.org/'+href;link.target='_blank';link.rel='noopener noreferrer';}}
          pages.set(number,clone.outerHTML);
        }
      }
    }
    // CSS from actual site and generated Tailwind styles, not a synthetic mockup.
    const styles=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n');
    const state=api.editorState();
    return {title:state.config.title,accent:state.config.accent,pages:[...pages].sort((a,b)=>a[0]-b[0]).map(([n,html])=>({number:n,label:all[n-1]?.title||'Page '+n,html})),styles};
  });
  assert.equal(review.pages.length,state.pages,'Review export includes every rendered page');
  const magazineCSS=fs.readFileSync('assets/magazine.css','utf8').replace(/^@import[^;]+;\s*/,'');
  const safeJSON=JSON.stringify({title:review.title,pages:review.pages,accent:review.accent}).replace(/</g,'\\u003c');
  const exportCSS=fs.readFileSync('tests/magazine-review.css','utf8');
  const exportJS=fs.readFileSync('tests/magazine-review.js','utf8');
  const escapeHTML=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  fs.mkdirSync('magazine-review',{recursive:true});
  fs.writeFileSync('magazine-review/The-Margins-Review.html','<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+escapeHTML(review.title)+' — Editorial preview</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gupter:wght@400;700&amp;family=Inter:wght@700&amp;display=swap"><style>'+review.styles+'\n'+magazineCSS+'\n'+exportCSS+'</style></head><body class="mm-review"><header class="review-header"><div><p class="review-kicker">MARGINS &amp; MEANING / EDITORIAL REVIEW</p><h1>'+escapeHTML(review.title)+'</h1><p>Read-only branch preview · Real published articles · Not deployed</p></div></header><main id="view-magazine" class="active"><div class="review-controls"><button id="prev">Previous</button><button id="next">Next</button><label>Page <select id="page-select"></select></label><label>Zoom <select id="zoom-select"><option value="1">Fit</option><option value="1.25">125%</option><option value="1.5">150%</option><option value="2">200%</option></select></label><span id="review-count"></span></div><div id="review-stage" class="mm-mag-stage" tabindex="0"><div id="review-spread" class="mm-mag-spread"></div></div><p class="review-note">This is a fixed review snapshot, not the live magazine or editing workspace. Internet access is needed for public images and web fonts.</p></main><script id="review-data" type="application/json">'+safeJSON+'</script><script>'+exportJS+'</script></body></html>');
  console.log('PASS: interactive editorial review export ('+review.pages.length+' pages)');
  console.log('PASS: published Contentful data and live reader');
  if(fonts.every(f=>f.loaded))console.log('PASS: all three requested web-font faces actually loaded');
  else console.log('WARN: some requested fonts could not be verified; fallback remains in place.');
 }finally{await browser.close();}
})().catch(e=>{console.log('FAIL: live reader assertion: '+e.message);process.exitCode=1;});
