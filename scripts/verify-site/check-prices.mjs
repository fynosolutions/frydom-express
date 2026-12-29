// 菜单价格 vs 收银系统(Chowbus)正本:打开构建好的中英文菜单页,读客人看到的价,逐个规格和收银现读的价比。
// 店内收银菜单必须全对;线上点单菜单里有的菜也必须一致(客人点 Order direct 看到的就是它)。读不到正本 = 红,不用旧价顶。
// 用法: node scripts/verify-site/check-prices.mjs   (CTA_BASE=网址 测线上;FRYDOM_POS_DIR=放读价脚本的文件夹,默认在主仓,不进本公开仓)
import {spawnSync} from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {chromium} from '@playwright/test'; import {site,done} from './serve.mjs';
const DIR = process.env.FRYDOM_POS_DIR || path.join(os.homedir(),'Desktop/CC-Max-2026/restaurant/frydom-001-verify');
const fail = [], note = [], usd = c => c==null ? '无' : '$'+(c/100).toFixed(2), cents = s => { const m = /\$\s*(\d+(?:\.\d{1,2})?)/.exec(s||''); return m ? Math.round(+m[1]*100) : null; };

const r = spawnSync('python3',[path.join(DIR,'read_chowbus.py')],{encoding:'utf8',timeout:60000,maxBuffer:64e6});
if (r.status!==0) done('PRICES',[`正本 | 读不到 Chowbus(${(r.stderr||'').trim().split('\n').pop()||r.error?.message||'找不到读取脚本'}),价格没查`]);
const pos = JSON.parse(r.stdout); console.log(`  正本:Chowbus 现读 ${pos.readAt.slice(0,16)}Z,店内收银 ${pos.pos.length} 条、线上点单 ${pos.online.length} 条`);
// 赠品、节日活动、测试分类不是正常售价
const SKIP = ['Complimentary Items','Holiday Special','New Test','Open Item'], real = l => l.filter(i=>!SKIP.includes(i.cat) && +i.price>0);

// 官网菜品编号 → 收银菜名(口味鸡翅、无骨鸡块按规律推,其余逐条写)。店里在 Chowbus 改了名就改这里
const NAME = {'original-recipe-fried-chicken':'original recipe fried chicken','golden-chicken-combo':'golden chicken combo','korean-fried-chicken-combo':'korean fried chicken combo','chicken-burger-fried-chicken-combo':'crispy chicken burger + fried chicken','chicken-burger-lemon-tea-combo':'crispy chicken burger + lemon tea',
  'angus-beef-cheeseburger':'angus beef cheeseburger','crispy-chicken-burger':'crispy chicken burger','crispy-fish-fillet-burger':'crispy fish fillet burger','chicken-wrap':'chicken wrap','fried-wings-6-pcs':'chicken wing(6 pics)',
  'angus-beef-cheeseburger-combo':'angus beef cheeseburger combo','crispy-chicken-burger-combo':'crispy chicken burger combo','crispy-fish-fillet-burger-combo':'crispy fish fillet burger combo','chicken-wrap-combo':'chicken wrap combo','wings-combo':'chicken wings combo',
  'sweet-plum-wings':'plum chicken wings','sweet-plum-boneless-chicken':'plum boneless chicken pieces','popcorn-chicken':'popcorn chicken','colonel-chicken-nuggets':'colonels chicken nuggets','french-fries':'french fries','buttercorn':'butter corn',
  'cola':['cola','diet cola'],'sprite':'sprite','orange-soda':'orange soda','bottled-water':'mineral water'};
const names = id => [NAME[id] ?? id.replace(/-boneless-chicken$/,'-boneless').replace(/-/g,' ')].flat();
// 官网规格 → 收银价:基础价 + 「pc」选项加价(small / large / 6 pc)。收银没有这个规格就返回 null
function priceOf(item,variant) {
  if (!item.options.length) return Math.round(item.price*100);
  const n = /^(\d+)-pcs$/.exec(variant)?.[1], o = item.options.find(([k]) => n ? k===`${n} pc` : k.includes(variant)); return o ? Math.round((+item.price + +o[1])*100) : null;
}
const find = (list,name) => { const l = list.filter(i=>i.name===name); return l.length ? l : null; };

const {base,stop} = await site(), b = await chromium.launch(); let compared = 0; const used = new Set();
const PAGES = JSON.parse(fs.readFileSync('src/data/site.json','utf8')).routes;
try {
  const open = async u => { const p = await b.newPage(); await p.route(/^https?:\/\/(?!127\.0\.0\.1|frydomexpressny)/,x=>x.abort()); await p.goto(base+u,{waitUntil:'domcontentloaded'}); return p; };
  const text = p => p.evaluate(()=>{ document.querySelectorAll('script,style').forEach(e=>e.remove()); return document.body.textContent+' '+document.title+' '+[...document.querySelectorAll('meta[name=description],meta[property="og:description"]')].map(m=>m.content).join(' '); });
  await Promise.all(PAGES.map(async ({path:u,kind,lang}) => { const p = await open(u);
    if (kind==='menu') {
      const rows = await p.locator('article[data-item-id]').evaluateAll(l=>l.map(e=>({id:e.dataset.itemId,name:e.querySelector('h3').textContent.trim(),prices:[...e.querySelectorAll('[data-variant]')].map(v=>[v.dataset.variant,v.textContent])})));
      for (const x of rows) { if (!x.prices.length) fail.push(`价格 | ${u}「${x.name}」没写价`);
        for (const n of names(x.id)) { used.add(n); const inPos = find(real(pos.pos),n), inWeb = find(real(pos.online),n);
          if (!inPos) { fail.push(`价格 | ${u}「${x.name}」在店内收银里找不到(${n}):下架了,还是改名了?改名就改 check-prices.mjs 的 NAME`); continue; }
          for (const [v,t] of x.prices) { const web = cents(t); for (const [where,l] of [['店内收银',inPos],['线上点单',inWeb||[]]]) for (const i of l) { const want = priceOf(i,v); compared++; if (web!==want) fail.push(`价格 | ${u}「${x.name}」${v} | 官网 ${usd(web)} → ${where} ${usd(want)}`); } } } }
    } else {
      // 其他页正文、标题、简介里的价:手枪腿和大炸鸡桶必须等于收银价;整数门槛(满 $10/$50/$100、$20 盲盒)收银里没有,只认这几个
      const leg = Math.round(+(find(real(pos.pos),'crispy chicken leg quarter')?.[0].price ?? NaN)*100), bucket = Math.round(+(find(real(pos.pos),'chicken bucket (l)')?.[0].price ?? NaN)*100);
      if (!leg||!bucket) fail.push('价格 | 收银里找不到手枪腿或大炸鸡桶,活动价没法比'); used.add('crispy chicken leg quarter').add('chicken bucket (l)');
      const got = new Set(((await text(p)).match(/\$\s?\d+(?:\.\d{1,2})?/g)||[]).map(cents)), need = {'home':[leg,bucket],'offers':[leg,bucket],'leg-quarter':[leg],'chicken-bucket':[bucket]}[kind]||[], extra = {'home':[2000],'offers':[2000,1000],'chicken-bucket':[2000],'staff-offer':[1000,5000,10000]}[kind]||[];
      for (const c of got) if (![...need,...extra].includes(c)) fail.push(`价格 | ${u} 写了 ${usd(c)},和收银对不上(手枪腿 ${usd(leg)}、大炸鸡桶 ${usd(bucket)})`);
      for (const c of need) { compared++; if (!got.has(c)) fail.push(`价格 | ${u} 没有写收银现价 ${usd(c)}`); }
    }
    await p.close(); }));
} finally { await b.close(); stop(); }
if (compared<190) fail.push(`价格 | 只比到 ${compared} 次(平时约 200),页面结构可能变了,这次不算查过`);
const missing = [...new Map(real(pos.pos).filter(i=>!used.has(i.name)).map(i=>[i.name,`${i.zh} ${usd(Math.round(i.price*100))}`])).values()];
if (missing.length) note.push(`收银在卖、官网菜单没有:${missing.join('、')}`);
console.log(`  官网价和收银比了 ${compared} 次`); for (const n of note) console.log(`  提醒:${n}`);
done('PRICES',fail);
