'use strict';
// Optional integration suite. Requires Playwright and an installed Chrome.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio']});
  try{
    const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url());});
    await page.goto(pathToFileURL(path.resolve(__dirname,'../wallpaper/index.html')).href);
    await page.waitForSelector('body[data-loaded]');
    await page.waitForFunction(()=>elapsed>.1&&sound.duration===3);
    await page.keyboard.press('f');
    await page.mouse.move(730,120);
    await page.waitForFunction(()=>pilot.follow&&pilot.x>.12&&pilot.y<-.1);
    await page.keyboard.press('Space');
    await page.waitForFunction(()=>sound.currentTime>0&&viewAt(elapsed).folded===1);
    await page.keyboard.press('p');
    const t=await page.evaluate(()=>elapsed);
    await page.waitForTimeout(300);
    assert.equal(t,await page.evaluate(()=>elapsed));
    assert(await page.evaluate(()=>sound.paused));
    await page.keyboard.press('p');
    await page.waitForFunction(()=>!sound.paused);
    await page.keyboard.press('m');
    assert(await page.evaluate(()=>pilot.muted&&sound.paused));
    await page.waitForFunction(()=>elapsed-pilot.started>5.2);
    assert.equal(0,await page.evaluate(()=>viewAt(elapsed).folded));
    for(const [width,height] of [[540,960],[900,900],[1920,1080],[2560,1080]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(w=>canvas.width===w,width);
      assert.equal(0,await page.evaluate(()=>gl.getError()));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS offline WebGL, keyboard, mouse, audio, pause/resume, recovery and four viewport sizes');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
