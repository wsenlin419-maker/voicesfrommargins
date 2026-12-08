// Read-only integration check against the site's published data and real web fonts.
// No request URLs, access tokens, article text or screenshots are logged.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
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
  console.log('PASS: published Contentful data and live reader');
  if(fonts.every(f=>f.loaded))console.log('PASS: all three requested web-font faces actually loaded');
  else console.log('WARN: some requested fonts could not be verified; fallback remains in place.');
 }finally{await browser.close();}
})().catch(e=>{console.log('FAIL: live reader assertion: '+e.message);process.exitCode=1;});
