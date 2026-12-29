import{test,expect}from'@playwright/test';

for (const [prefix, width] of [['/en', 1440], ['', 390]]) {
 test(`chicken popup fades and scales in once per visit at ${width}px`, async ({page}) => {
  await page.setViewportSize({width,height:900});
  await page.addInitScript(()=>{
   document.addEventListener('animationstart', event => {
    if (event.target.matches('.chicken-popup') && !event.pseudoElement) {
     const effect = event.target.getAnimations().find(a => a.animationName === event.animationName)?.effect;
     if (effect) window.__popupFrames = effect.getKeyframes();
    }
   });
   new MutationObserver(records=>{
    for(const record of records){
     if(record.target.id==='home-intro' && record.target.hidden)window.__introEnd ??= performance.now();
     if(record.target.matches('.chicken-popup[open]'))window.__popupStart ??= performance.now();
    }
   }).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden','open']});
  });
  await page.goto(prefix+'/', {waitUntil:'domcontentloaded'});
  const popup=page.locator('.chicken-popup');
  await expect(popup).toBeVisible({timeout:10000});
  // Six seconds after the page has loaded and the intro has cleared.
  const firstDelay = await page.evaluate(()=>window.__popupStart-window.__introEnd);
  expect(firstDelay).toBeGreaterThanOrEqual(5980);
  expect(firstDelay).toBeLessThan(7500);
  await expect(page.locator('#home-intro')).toBeHidden();
  await expect(popup.locator('.popup-close')).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>window.__popupFrames?.[0]?.opacity)).toBe('0');
  const frames=await page.evaluate(()=>window.__popupFrames);
  expect(frames[0].transform).toBe('scale(0.45)');
  expect(frames.at(-1).opacity).toBe('1');
  expect(frames.at(-1).transform).toBe('scale(1)');
  await popup.locator('[data-rotation]').click();
  await expect(popup.locator('video')).toHaveCount(0);
  const poster=popup.locator('.popup-poster:not([inert])'),order=['leg-quarter','chicken-bucket','staff-offer'];
  for(const [i,offer] of order.entries()){
   await expect(poster).toHaveAttribute('href',prefix+'/'+offer+'.html');
   await expect(popup.locator('.popup-controls span')).toHaveText((i+1)+' / 3');
   await poster.locator('img').evaluate(img=>img.decode());
   await popup.locator('[data-next]').click();
  }
  await expect(popup.locator('.popup-controls span')).toHaveText('1 / 3');
  if(prefix){
   await page.keyboard.press('Escape');
   await expect(popup).toBeHidden();
  }else{
   await poster.click();
   await expect(page).toHaveURL(/\/leg-quarter\.html$/);
   await expect(page.locator('.chicken-popup')).toHaveCount(0);
  }
  // Only once per visit: it must stay away when the visitor comes back to the home page.
  if(prefix) await page.reload({waitUntil:'load'});
  else await page.goto('/en/',{waitUntil:'load'});
  await expect(page.locator('#home-intro')).toBeHidden();
  await page.waitForTimeout(7000);
  await expect(popup).toBeHidden();
 });
}

test('popup advances every four and a half seconds through the three posters', async ({page}) => {
 await page.goto('/en/');
 const popup = page.locator('.chicken-popup');
 const count = popup.locator('.popup-controls span');
 await expect(popup).toBeVisible({timeout:10000});
 await popup.locator('[data-rotation]').click();
 await page.clock.install();
 await page.clock.fastForward(9000);
 await expect(count).toHaveText('1 / 3');
 await popup.locator('[data-rotation]').click();
 for(const next of ['2 / 3','3 / 3','1 / 3']){
  const previous = await count.textContent();
  await page.clock.fastForward(4000);
  await expect(count).toHaveText(previous);
  await page.clock.fastForward(500);
  await expect(count).toHaveText(next);
 }
});

for (const [prefix,width] of [['/en',1440],['',390]]) {
 test(`food captions align and slide up together at ${width}px`, async ({page}) => {
  await page.setViewportSize({width,height:900});
  await page.goto(prefix+'/');
  await page.locator('.popup-close').click();
  await page.evaluate(()=>document.fonts.ready);
  const captions=page.locator('.taste-caption');
  for(const caption of await captions.all()){
   await caption.scrollIntoViewIfNeeded();
   await expect(caption).toHaveAttribute('data-text-effect','lines');
   await expect(caption).toHaveAttribute('data-motion','revealed');
  }
  const metrics=await captions.evaluateAll(elements=>elements.map(el=>{
   const child=el.firstElementChild;
   return {top:child.getBoundingClientRect().top,size:getComputedStyle(child).fontSize};
  }));
  expect(metrics).toHaveLength(3);
  for(const {top,size} of metrics){
   expect(Math.abs(top-metrics[0].top)).toBeLessThan(1);
   expect(size).toBe(width===1440?'24px':'16px');
  }
 });
}

test('homepage intro shows the brand-colored pixel reveal and dismisses within 1200ms',async({page})=>{
 await page.addInitScript(()=>{
  window.__introChanges=[];
  new MutationObserver(records=>{for(const r of records)if(r.target.id==='home-intro'&&r.attributeName==='hidden')window.__introChanges.push({hidden:r.target.hidden,time:performance.now()});}).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']});
 });
 await page.goto('/en/',{waitUntil:'domcontentloaded'});
 const intro=page.locator('#home-intro');await expect(intro).toBeVisible();await expect(intro.locator('.intro-loading')).toContainText('LOADING');
 expect(await intro.evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgb(182, 74, 22)');
 await expect.poll(()=>intro.getAttribute('data-pixel-step')).not.toBeNull();
 await expect(intro).toBeHidden({timeout:1600});
 const changes=await page.evaluate(()=>window.__introChanges);const start=changes.find(c=>!c.hidden);const end=changes.find(c=>c.hidden);expect(start).toBeTruthy();expect(end).toBeTruthy();expect(end.time-start.time).toBeLessThan(1250);
 await expect(page.locator('html')).not.toHaveAttribute('data-intro-active');
});

test('homepage intro can be skipped with button or Escape and replays on refresh',async({page})=>{
 await page.goto('/en/',{waitUntil:'domcontentloaded'});await page.locator('.intro-skip').click();await expect(page.locator('#home-intro')).toBeHidden();
 await page.reload({waitUntil:'domcontentloaded'});await expect(page.locator('#home-intro')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#home-intro')).toBeHidden();
 await page.goto('/en/menu.html');await expect(page.locator('#home-intro')).toHaveCount(0);
});

test('intro bypasses reduced motion and remains absent without JavaScript',async({browser})=>{
 for(const opts of[{reducedMotion:'reduce'},{javaScriptEnabled:false}]){
  const context=await browser.newContext(opts);const page=await context.newPage();try{await page.goto((process.env.FRYDOM_TEST_URL||'http://127.0.0.1:4321')+'/');await expect(page.locator('#home-intro')).toBeHidden();await expect(page.locator('h1')).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-intro-active');}finally{await context.close();}
 }
});

test('missing intro artwork and blocked application module cannot trap the page',async({page})=>{
 await page.route('**/_astro/*.js',r=>r.abort());await page.route('**/angus-beef-cheeseburger-combo.webp',r=>r.abort());
 await page.goto('/en/',{waitUntil:'domcontentloaded'});await expect(page.locator('#home-intro')).toBeHidden({timeout:1600});await expect(page.locator('h1')).toBeVisible();await expect(page.locator('html')).not.toHaveAttribute('data-intro-active');
});
