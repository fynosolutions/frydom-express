// 像客人一样走一遍:①每页 × 4 种屏幕:破图、横向溢出、坏文件 ②手机和电脑各走一趟并截图录屏:首页→弹窗→菜单→点单→团餐询价→地址电话营业时间→中文页
// 不下单、不发询价、不填手机号。用法: node scripts/verify-site/check-walk.mjs   (CTA_BASE=网址 测线上;EVIDENCE=目录 存截图录屏,不给就只查不存)
import fs from 'node:fs'; import path from 'node:path'; import {chromium,webkit,devices} from '@playwright/test'; import {site,done,truth} from './serve.mjs';
// 第二份事实:故意不从 src/ 读,那边改错这里会红。店里真改了时间或电话,两边一起改
const FACT = {phone:'929-805-0718', tel:'tel:+19298050718', address:/781 61st St[\s\S]{0,20}Brooklyn, NY 11220/, hours:{en:'Sun–Thu 11 AM–9 PM · Fri–Sat 11 AM–10 PM', zh:'周日至周四 11:00–21:00 · 周五、周六 11:00–22:00'},
  ld:[[['Sunday','Monday','Tuesday','Wednesday','Thursday'],'11:00','21:00'],[['Friday','Saturday'],'11:00','22:00']]};
const EV = process.env.EVIDENCE, fail = [], warn = [], ok = (c,m) => { if (!c) fail.push(m); }; if (EV) fs.mkdirSync(EV,{recursive:true});
const routes = JSON.parse(fs.readFileSync('src/data/site.json','utf8')).routes, {base:BASE,stop} = await site();
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const cr = await chromium.launch(), wk = await webkit.launch();
// 挡住统计代码,免得检查时的点击被记成真客人(测线上时尤其要紧)
const ctxOf = async (b,opt,popup) => { const c = await b.newContext(opt); if (!popup) await c.addInitScript(()=>{ try { sessionStorage.setItem('frydom-popup-seen','1'); } catch {} }); await c.route(/googletagmanager|google-analytics|clarity\.ms|connect\.facebook/,r=>r.abort()); c.setDefaultTimeout(10000); c.setDefaultNavigationTimeout(20000); return c; };

// ── ① ──
const SCREENS = [['iPhone 390',wk,devices['iPhone 13']],['安卓 360',cr,{...devices['Pixel 5'],viewport:{width:360,height:740},screen:{width:360,height:740}}],['平板 768',cr,{viewport:{width:768,height:1024}}],['电脑 1440',cr,{viewport:{width:1440,height:900}}]];
let visited = 0, imgs = 0;
const sweep = async ([name,eng,opt]) => { const c = await ctxOf(eng,{...opt,reducedMotion:'reduce'}), q = routes.map(r=>r.path); await c.route(/google\.com\/maps/,r=>r.abort());
  await Promise.all(Array.from({length:3},async () => { const p = await c.newPage(); let at = ''; p.on('response',r=>{ if (r.status()>=400 && r.url().startsWith(BASE)) fail.push(`页面 | ${at} 有文件 ${r.status()}:${r.url().replace(BASE,'')}`); }); p.on('pageerror',e=>fail.push(`页面 | ${at} ${name} 网页报错:${e.message.slice(0,80)}`));
    for (let u; (u = q.shift());) { at = u; const r = await p.goto(BASE+u,{waitUntil:'load'}); ok(r.status()===200,`页面 | ${u} 打开是 ${r.status()}`);
      const st = await p.evaluate(async () => { await document.fonts.ready; /* 懒加载的图也真的下载一次 */ const im = [...document.querySelectorAll('img')]; for (const i of im) i.loading = 'eager'; await Promise.all(im.map(i=>i.complete?0:new Promise(r=>{ i.onload = i.onerror = r; setTimeout(r,8000); })));
        /* 页面一超宽,手机模式的 innerWidth 会跟着变大,所以拿屏幕本身的宽度比 */ const vw = Math.min(innerWidth,screen.width||innerWidth); let who = '';
        if (document.documentElement.scrollWidth>vw+1) for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (!r.width || r.right<=vw+1) continue; let a = e, skip = false; for (; a && a!==document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.position==='fixed' || (a!==e && s.overflowX!=='visible')) { skip = true; break; } } if (!skip) { who = (e.textContent.trim()||e.className||e.tagName).slice(0,24); break; } }
        return {n:im.length,broken:im.filter(i=>!i.complete||!i.naturalWidth).map(i=>(i.currentSrc||i.src).split('/').pop()),sw:document.documentElement.scrollWidth,vw,who}; });
      visited++; imgs += st.n; for (const x of st.broken) fail.push(`破图 | ${u}:${x}`); ok(st.sw<=st.vw+1,`溢出 | ${u} ${name}:页面宽 ${st.sw},屏幕只有 ${st.vw}(超出的是「${st.who||'?'}」)`); }
    await p.close(); })); await c.close(); };

// ── ② ──
const walk = async ([tag,eng,opt]) => { const c = await ctxOf(eng,{...opt,...(EV?{recordVideo:{dir:path.join(EV,'_v'),size:opt.viewport}}:{})},true), p = await c.newPage(), phone = tag==='手机'; let k = 0;
  const shot = async (n,pg=p) => { if (EV) await pg.screenshot({path:path.join(EV,`${tag}-${++k}-${n}.png`)}).catch(()=>{}); }, step = async (n,f) => { try { await f(); } catch(e) { fail.push(`走查 | ${tag}「${n}」走不下去:${e.message.split('\n')[0]}`); await shot(n+'-卡住'); } };
  const nav = async kind => { if (phone) await p.locator('#mobile-navigation summary').click(); await p.locator(`${phone?'#mobile-navigation nav':'.desktop-nav'} a[href="/en/${kind}.html"]`).click(); await p.waitForURL('**/en/'+kind+'.html'); await p.waitForTimeout(2500); /* 等换页波浪放完再拍 */ };
  const facts = async (lang,where,sel) => { const t = (await p.locator(sel).first().innerText()).replace(/\u00a0/g,' '), flat = t.replace(/\s+/g,' '); ok(FACT.address.test(t),`走查 | ${tag} ${where} 地址不对`); ok(flat.toLowerCase().includes(FACT.hours[lang].toLowerCase()),`走查 | ${tag} ${where} 营业时间不是「${FACT.hours[lang]}」`); return flat; };
  await step('首页和弹窗',async () => { await p.goto(BASE+'/en/',{waitUntil:'load'}); await p.locator('#home-intro').waitFor({state:'hidden',timeout:6000}); await p.waitForTimeout(1800); await shot('首页');
    const pop = p.locator('.chicken-popup'); await pop.waitFor({state:'visible',timeout:12000}); await p.waitForTimeout(900); await shot('弹窗'); await pop.locator('.popup-close').click(); await pop.waitFor({state:'hidden',timeout:3000}); });
  /* 每一步都从首页重新开始,一步坏了不连累后面 */ const home = async () => { await p.goto(BASE+'/en/',{waitUntil:'load'}); await p.locator('#home-intro').waitFor({state:'hidden',timeout:6000}); };
  await step('菜单',async () => { await home(); await nav('menu'); await shot('菜单'); await p.locator('a[href="#wings"]').first().click(); await p.waitForTimeout(1500); ok(await p.locator('#wings h2').isVisible(),`走查 | ${tag} 点「Flavored Wings」没到鸡翅那一栏`); await shot('菜单-鸡翅'); });
  await step('点单',async () => { await home(); await p.waitForTimeout(1200); const box = p.locator(phone?'.mobile-customer-actions .order-picker':'.desktop-nav .order-picker'); await box.locator('summary').click(); const a = box.locator('a',{hasText:'Order direct'}); await a.waitFor(); ok(await box.locator('a',{hasText:'Uber Eats'}).isVisible(),`走查 | ${tag} 点单框里没有 Uber Eats`); await p.waitForTimeout(300); await shot('点单框');
    const [t] = await Promise.all([c.waitForEvent('page',{timeout:20000}),a.click()]); await t.waitForLoadState('domcontentloaded',{timeout:20000}).catch(()=>{}); await t.waitForFunction(()=>/Frydom Express/i.test(document.title),null,{timeout:12000}).catch(()=>{}); await t.waitForTimeout(1500); const title = await t.title().catch(()=>''); await shot('点单到Chowbus',t); ok(/Frydom Express.*781 61st/i.test(title),`走查 | ${tag} 点单没到本店 Chowbus 页:标题「${title}」 ${t.url().slice(0,90)}`); await t.close(); });
  await step('团餐询价',async () => { await home(); await p.locator('[data-cta="home-group-quote"]').click(); await p.waitForURL('**/en/staff-offer.html#group-quote'); const f = p.locator('#group-quote-form'); await p.waitForTimeout(2000); await f.scrollIntoViewIfNeeded(); await p.waitForTimeout(700); await shot('团餐询价表');
    /* 只验必填会拦空表,不填、不发 */ ok(await f.evaluate(e=>!e.checkValidity() && [...e.querySelectorAll('[required]')].map(i=>i.name).join()==='name,phone,date,people'),`走查 | ${tag} 团餐询价表的必填项变了(姓名、电话、日期、人数)`); });
  await step('地址电话营业时间',async () => { await home(); await nav('stores'); const card = p.locator('.location-detail').first(); await card.locator('address').scrollIntoViewIfNeeded(); await p.waitForTimeout(900); await shot('地址电话营业时间'); await facts('en','门店页','.location-detail'); await facts('en','页脚','.footer-contact');
    ok((await card.innerText()).includes(FACT.phone),`走查 | ${tag} 门店页电话不是 ${FACT.phone}`); ok(await card.locator(`a[href="${FACT.tel}"]`).first().isVisible(),`走查 | ${tag} 门店页电话按钮拨的号不对`);
    const ld = await p.evaluate(()=>JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].find(n=>n['@type']==='Restaurant')); ok(JSON.stringify(ld.openingHoursSpecification.map(h=>[h.dayOfWeek,h.opens,h.closes]))===JSON.stringify(FACT.ld) && ld.telephone.replace(/\D/g,'')===FACT.tel.replace(/\D/g,'') && ld.address.streetAddress==='781 61st St',`走查 | 给 Google 看的店铺资料(时间、电话、地址)和记录不一致`); });
  await step('中文页',async () => { await p.goto(BASE+'/en/stores.html',{waitUntil:'load'}); await p.locator('.language-link').click(); await p.waitForURL(BASE+'/stores.html'); await p.waitForTimeout(700); ok(await p.locator('html').getAttribute('lang')==='zh-Hans',`走查 | ${tag} 点「中文」没换成中文`); await facts('zh','中文门店页','.location-detail'); await facts('zh','中文页脚','.footer-contact'); await p.goto(BASE+'/',{waitUntil:'load'}); await p.locator('#home-intro').waitFor({state:'hidden',timeout:6000}); await p.waitForTimeout(1800); ok((await p.locator('.poster-hours').innerText()).includes(FACT.hours.zh),`走查 | ${tag} 中文首页营业时间不对`); await shot('中文首页'); });
  const v = p.video(); await c.close(); if (EV && v) await v.saveAs(path.join(EV,`${tag}-录屏.webm`)); };

// ── ③ 营业时间和 Google 商家页对,一周七天逐天比 ──
const seen = [], week = async () => { const wk = '11 AM–9 PM', we = '11 AM–10 PM', t = await truth({google:[{name:'Frydom',q:'Frydom Express 781 61st St Brooklyn',ll:'40.6362,-74.0110',addr:'781 61st',hours:[wk,wk,wk,wk,we,we,wk]}]}); fail.push(...t.fail); seen.push(...t.ok,...t.note); warn.push(...t.unread.map(x=>'没核实:'+x)); };
try { await Promise.all([week(),...SCREENS.map(sweep),walk(['手机',wk,devices['iPhone 13']]),walk(['电脑',cr,{viewport:{width:1440,height:900},userAgent:UA}])]); }
catch(e) { fail.push('走查 | 脚本中断:'+e.message.split('\n')[0]); } finally { await cr.close(); await wk.close(); stop(); if (EV) fs.rmSync(path.join(EV,'_v'),{recursive:true,force:true}); }
ok(visited===routes.length*4,`页面 | 只看了 ${visited} 次,应该是 ${routes.length*4} 次`);
console.log(`  看了 ${routes.length} 页 × 4 种屏幕、图 ${imgs} 张次;手机和电脑各走一趟`); for (const x of seen) console.log(`  ${x}`); for (const w of warn) console.log(`  提醒:${w}`);
done('WALK',fail);
