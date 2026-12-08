const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const base='http://127.0.0.1:8765';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
 const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1,colorScheme:'light'});
 await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>window.mmMagazine&&document.querySelector('#mm-mag-home-count')?.textContent.includes('contributions'),{},{timeout:40000});
 await page.waitForFunction(()=>typeof articlesDB!=='undefined'&&Object.keys(articlesDB).length>0,{},{timeout:40000});
 await page.evaluate(()=>document.fonts.ready);
 await page.locator('#home-magazine-section').scrollIntoViewIfNeeded();
 await page.waitForTimeout(800);
 fs.mkdirSync('magazine-previews',{recursive:true});
 await page.locator('#home-magazine-section').screenshot({path:'magazine-previews/01-home.png',animations:'disabled',timeout:20000});
 await page.locator('#home-magazine-section button').click();
 await page.locator('#mm-mag-spread .mm-mag-cover').waitFor();
 await page.locator('#mm-mag-stage').screenshot({path:'magazine-previews/02-cover.png',animations:'disabled'});
 await page.locator('#mm-mag-next').click();
 await page.waitForTimeout(450);
 await page.locator('.mm-mag-reader').screenshot({path:'magazine-previews/03-contents.png',animations:'disabled'});
 await page.locator('.mm-mag-toc-link').first().click();
 await page.waitForTimeout(500);
 await page.locator('.mm-mag-reader').screenshot({path:'magazine-previews/04-spread.png',animations:'disabled'});
 await page.goto(base+'/magazine-studio.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!document.getElementById('apply').disabled&&document.querySelectorAll('.entry').length>1,{},{timeout:40000});
 await page.waitForTimeout(600);
 await page.screenshot({path:'magazine-previews/05-studio.png',animations:'disabled'});
 console.log('Captured branch previews using actual published Contentful articles.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
