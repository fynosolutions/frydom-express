import {test,expect} from '@playwright/test';
test('gallery videos load only near view, play silently in view and close accessibly',async({page})=>{
 const requested=new Set();page.on('request',r=>{if(r.url().includes('.mp4'))requested.add(r.url());});
 await page.addInitScript(()=>{try{sessionStorage.setItem('frydom-popup-seen','1')}catch{}});
 await page.goto('/en/');await page.waitForLoadState('load');
 expect(requested.size).toBe(0);
 await page.locator('.gallery-board').scrollIntoViewIfNeeded();
 const videos=page.locator('.gallery-film video');await expect(videos).toHaveCount(6);
 await expect(page.locator('.home-offers-band')).toHaveCount(0);
 await expect.poll(()=>videos.evaluateAll(items=>{
  const shown=items.filter(v=>{const r=v.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;});
  return shown.length>0&&shown.every(v=>!v.paused&&v.currentTime>0&&v.muted&&v.volume===0&&v.loop);
 }),{timeout:20000}).toBe(true);
 const expand=page.locator('[data-gallery-expand]').first();await expand.click();
 await expect(page.locator('.gallery-dialog')).toBeVisible();
 expect(await page.locator('.gallery-dialog video').evaluate(v=>v.muted&&v.volume===0)).toBe(true);
 await page.keyboard.press('Escape');await expect(page.locator('.gallery-dialog')).not.toBeVisible();await expect(expand).toBeFocused();
 await expect.poll(()=>page.locator('.gallery-dialog video').evaluate(v=>v.paused)).toBe(true);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
});
