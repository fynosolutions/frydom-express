// 按钮和链接:每页每个链接的文字和去向要一致;外部网址只认下面这几个;每个外部网址用真浏览器打开,看是不是这家店。
// 站内链接有没有那一页、锚点对不对,由 npm test 查。用法: node scripts/verify-site/check-links.mjs(先 npm run build)
import fs from 'node:fs'; import {load} from 'cheerio'; import {chromium} from '@playwright/test'; import {done,truth} from './serve.mjs';
const data = JSON.parse(fs.readFileSync('src/data/site.json','utf8')), fail = [], warn = [];
// 第二份事实:故意不从 src/ 读,那边改错这里会红
const CHOWBUS = 'https://pos.chowbus.com/online-ordering/store/Frydom-Express-Brooklyn/23427', UBER = 'https://www.ubereats.com/store/frydom-express-fried-chicken-%E9%A3%9E%E4%B9%90%E7%82%B8%E9%B8%A1-781-61st-street/OLdZQvsVXzWCMBpsf9uctg', MAP = 'https://www.google.com/maps/search/?api=1&query=781%2061st%20St%2C%20Brooklyn%2C%20NY%2011220', TEL = 'tel:+19298050718', MAIL = 'mailto:info@frydomexpress.com';
const R = l => data.locales[l].routes;
// [文字, 应该去哪];从上往下,第一条对上的算
const RULES = [[/^Order direct/i,()=>CHOWBUS],[/^Uber Eats/i,()=>UBER],[/^(Get directions|Open in Google Maps|门店导航|在谷歌地图打开)/,()=>MAP],[/929-805-0718|^call |^致电/i,()=>TEL],[/^info@/,()=>MAIL],
  [/Instagram/,()=>/^https:\/\/www\.instagram\.com\/reel\/[\w-]+\/$/],[/group quote$|团餐询价$/,l=>R(l)['staff-offer']+'#group-quote'],[/^切换到本页中文版/,(l,k)=>R('zh')[k]],[/^View this page in English/,(l,k)=>R('en')[k]],
  [/PDF/,(l,k)=>k==='menu'?'/assets/menu-1015/menu-1015.pdf':`/assets/posters/${k==='staff-offer'?'staff-offer-combined':k}.pdf#page=1`],
  [/^(Menu|Explore the menu|Take a look at the menu|菜单|查看菜单|看看吃什么|先看看菜单)$/,l=>R(l).menu],[/^(Offers|新品与优惠)$/,l=>R(l).offers],[/^(Locations?|Location details|门店|查看门店详情)$/,l=>R(l).locations],[/^(Home|Frydom Express home|首页|Frydom Express 首页)$/,l=>R(l).home],
  [/^(Become a Partner|加盟合作)$/,l=>R(l).partner],[/^(Partner Support|总部支持)$/i,(l,k)=>new RegExp('^('+R(l).partner.replace('.','\\.')+')?#partner-support$')],[/^(Privacy Policy|隐私政策)$/,()=>/\/privacy-policy\.html$/],[/^(Terms of Service|服务条款)$/,l=>R(l).terms],
  [/Leg Quarter|脆皮手枪腿/,l=>R(l)['leg-quarter']],[/Chicken Bucket|炸鸡桶/,l=>R(l)['chicken-bucket']],[/Work ID|工作证件/,l=>R(l)['staff-offer']],
  [/^(Find your chicken fix|Meet the fried chicken|挑一份炸鸡|看看招牌炸鸡)$/,l=>R(l).menu+'#original-recipe-fried-chicken'],[/wing flavor|鸡翅口味/,l=>R(l).menu+'#wings'],[/Meet the burgers|看看汉堡/,l=>R(l).menu+'#burgers-wraps'],
  [/^(Flavored Wings|风味鸡翅)$/,()=>'#wings'],[/^(Boneless Chicken|无骨鸡块)$/,()=>'#boneless-nuggets'],[/^(À La Carte|单点)$/,()=>'#burgers-wraps'],[/^(Combos|套餐)$/,()=>'#combos'],[/^(Drinks|饮料)$/,()=>'#drinks'],[/^(Sides|小食)$/,()=>'#sides-drinks'],[/Signature & Value|特色与超值/,()=>'#special-combos']];
// 同一个坏按钮常常每页都有,合成一条报
const bad = new Map(), miss = (u,m) => bad.set(m,[...(bad.get(m)||[]),u]);
const ext = new Map(); let n = 0, ruled = 0;
for (const {lang,kind,path:u} of data.routes) { const q = load(fs.readFileSync('dist'+(u.endsWith('/')?u+'index.html':u),'utf8'));
  for (const e of q('a').toArray()) { const a = q(e), href = a.attr('href'), t = (a.attr('aria-label')||a.text()).replace(/\s+/g,' ').trim(); n++;
    if (!href) { fail.push(`按钮 | ${u}「${t.slice(0,40)}」没有去向`); continue; } if (!t && !a.find('img[alt]').length) fail.push(`按钮 | ${u} 有个没文字的链接 → ${href}`);
    const rule = RULES.find(([re])=>re.test(t)); if (rule) { ruled++; const want = rule[1](lang,kind); if (want instanceof RegExp ? !want.test(href) : want!==href) { miss(u,`「${t.slice(0,40)}」去了 ${href},应该去 ${want}`); if (/^https?:/.test(href)) ext.set(href,`${u}「${t.slice(0,40)}」`); continue; } }
    if (/^https?:/.test(href)) { if (![CHOWBUS,UBER,MAP].includes(href) && !/^https:\/\/www\.instagram\.com\/reel\//.test(href) && !/^http:\/\/frydomexpress\.com\/$/.test(href)) miss(u,`「${t.slice(0,40)}」去了不认识的网址 ${href}`); ext.set(href,`${u}「${t.slice(0,40)}」`); }
    else if (/^(tel|mailto):/.test(href) && ![TEL,MAIL].includes(href)) miss(u,`「${t.slice(0,40)}」拨号或邮箱不对:${href}`); }
  const f = q('#group-quote-form'); if (kind==='staff-offer' && (!f.attr('data-email') || !f.attr('action')?.startsWith('mailto:'+f.attr('data-email')+'?'))) fail.push(`按钮 | ${u} 团餐询价表没有收件邮箱`); }
for (const [m,us] of bad) fail.push(`按钮 | ${us[0]}${us.length>1?` 等 ${us.length} 处`:''} ${m}`);
if (n<700 || ruled<600) fail.push(`按钮 | 只读到 ${n} 个链接、对了 ${ruled} 个去向,少于平时,这次不算查过`);
// 外部网址真的打开。Uber Eats 每次都挡机器人,直接交给 truth 去看(连营业时间里停没停单一起看);别的临时被挡也换它再看一次。两条路都不通才记「没核实」
const b = await chromium.launch(), UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'; let good = 0; const again = [], seen = [], told = async pages => { if (!pages.length) return; const t = await truth({pages}); good += t.ok.length; seen.push(...t.ok); fail.push(...t.fail); warn.push(...t.unread.map(x=>'没核实:'+x)); }, uber = told(ext.has(UBER)?[['Uber Eats',UBER,'frydom','781 61st']]:[]);
const isIt = u => u===MAP ? /781 61st St/i : /frydom/i, name = u => new URL(u).hostname.replace('www.','');
await Promise.all([...ext].filter(([u])=>u!==UBER).map(async ([u,at]) => { const c = await b.newContext({userAgent:UA,locale:'en-US'}), p = await c.newPage();
  try { const r = await p.goto(u,{waitUntil:'domcontentloaded',timeout:25000}), look = () => p.evaluate(()=>document.title+' '+document.body.innerText.slice(0,3000)+' '+[...document.querySelectorAll('meta[content]')].map(m=>m.content).join(' ')).catch(()=>'');
    let t = ''; for (let i=0;i<20;i++) { t = await look(); if (isIt(u).test(t) || /isn't available|security check|not found/i.test(t)) break; await p.waitForTimeout(500); }
    if (/isn't available|not found/i.test(t.slice(0,300)) || r.status()===404 || r.status()>=500) fail.push(`外链 | ${at} 打开是坏的(${r.status()}):${u}`);
    else if (isIt(u).test(t)) good++; else if ([401,403,429].includes(r.status()) || /security check|captcha|log in/i.test(t)) { if (u===CHOWBUS) again.push(['Chowbus 点单页',u,'frydom','781 61st']); else warn.push(`没核实:${name(u)} 要登录或挡机器人`); } else fail.push(`外链 | ${at} 打开不是本店(${r.status()}「${t.slice(0,60)}」):${u}`);
  } catch(e) { fail.push(`外链 | ${at} 打不开(${e.message.split('\n')[0].slice(0,80)}):${u}`); } await c.close(); }));
await b.close(); await uber; await told(again); for (const x of seen) console.log(`  ${x}`); console.log(`  链接 ${n} 个,文字和去向对了 ${ruled} 个;外部网址 ${ext.size} 个,打开核实 ${good} 个`); for (const w of new Set(warn)) console.log(`  提醒:${w}`);
done('LINKS',fail);
