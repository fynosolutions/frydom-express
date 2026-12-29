import {test,expect} from '@playwright/test';

for(const prefix of ['', '/en'])test(`customer actions and confirmed hours ${prefix||'zh'}`,async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(prefix+'/');
 await page.locator('.popup-close').click();
 const bar=page.locator('.mobile-customer-actions');
 await bar.locator('summary').click();
 await expect(bar.getByRole('link',{name:'Order direct (pickup)'})).toBeVisible();
 await expect(bar.getByRole('link',{name:'Uber Eats'})).toBeVisible();
 await expect(bar.getByRole('link')).toHaveCount(3);
 await bar.getByRole('link',{name:'Uber Eats'}).focus();await page.keyboard.press('Escape');
 await expect(bar.locator('summary')).toBeFocused();
 await expect(bar.locator('details')).not.toHaveAttribute('open','');
 await page.locator('#mobile-navigation summary').click();await expect(bar).toBeHidden();
 await page.keyboard.press('Escape');await expect(bar).toBeVisible();
 await page.goto(prefix+'/stores.html');
 await expect(page.locator('.location-detail')).toContainText(prefix?'Sun–Thu 11 AM–9 PM · Fri–Sat 11 AM–10 PM':'周日至周四 11:00–21:00 · 周五、周六 11:00–22:00');
 await expect(page.locator('.location-detail a[href="tel:+19298050718"]')).toBeVisible();
 await expect(page.locator('.location-detail a[href*="google.com/maps"]')).toHaveAttribute('href',/781%2061st%20St/);
 await expect(page.locator('.partner-banner')).toHaveCount(0);
 await page.goto(prefix+'/staff-offer.html');
 await expect(page.locator('.campaign-copy')).toContainText('$10');
 await expect(page.locator('.campaign-copy')).toContainText('$50');
 await expect(page.locator('.campaign-copy')).toContainText('$100');
 const posters=await page.locator('.poster-page img').all();
 for(const [index,poster] of posters.entries()){
   if(index>0)await page.locator('[data-next]').click();
   await poster.scrollIntoViewIfNeeded();
   await expect.poll(()=>poster.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
 }
});
