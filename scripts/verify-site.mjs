// 一条命令验收官网:npm run verify    步骤和怎么看结果见 .claude/skills/verify/SKILL.md
// 退出码:0 = 全过 · 1 = 有新问题(先当成这次改动弄坏的) · 3 = 只剩 known.json 里登记过、等人定的老问题(也不算过) · 2 = 没跑起来
// 登记表 known.json 和读价脚本放一起(主仓 restaurant/frydom-001-verify,不进本公开仓)。只有毛或店里定了「先放着」才往里加,不许为了变绿自己加。
import {spawn} from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {freePort} from './verify-site/serve.mjs';
const DIR = process.env.FRYDOM_POS_DIR || path.join(os.homedir(),'Desktop/CC-Max-2026/restaurant/frydom-001-verify');
const now = new Date(), two = n => String(n).padStart(2,'0'), EV = process.env.EVIDENCE || path.join(os.homedir(),`Desktop/01_餐厅客户/001_Frydom/10_官网/${two(now.getMonth()+1)}-${two(now.getDate())}-官网验收/${two(now.getHours())}${two(now.getMinutes())}`);
const known = fs.existsSync(path.join(DIR,'known.json')) ? JSON.parse(fs.readFileSync(path.join(DIR,'known.json'),'utf8')).items : [];
const t0 = Date.now(), log = [];
const run = (name,cmd,env={}) => new Promise(res => { const s = Date.now(), c = spawn('sh',['-c','exec '+cmd],{env:{...process.env,NODE_NO_WARNINGS:'1',...env},stdio:['ignore','pipe','pipe']}); let o = '', err = ''; c.stdout.on('data',d=>o+=d); c.stderr.on('data',d=>err+=d);
  const kill = setTimeout(()=>{ err += '\n超过 3 分钟没跑完'; c.kill(); },180000);
  c.on('close',code=>{ clearTimeout(kill); res({name,code,o,err,s:Math.round((Date.now()-s)/1000)}); }); });

const build = await run('构建','npm run build');
if (build.code!==0) { console.log((build.o+build.err).slice(-1500)+'\n没跑:网站构建不出来'); process.exit(2); }
// npm test 每跑一次都会改写 docs/qa 里进了仓的报告;先记下原样,跑完放回去,免得验收把仓弄脏
const QA = 'docs/qa', before = new Map(fs.readdirSync(QA).filter(f=>/^(static-verification\.json|extracted-.*\.txt)$/.test(f)).map(f=>[f,fs.readFileSync(path.join(QA,f))]));
const port = await freePort(), tmp = fs.mkdtempSync(path.join(os.tmpdir(),'frydom-verify-'));
const [prices,links,walk,stat,pw] = await Promise.all([
  run('价格对收银','node scripts/verify-site/check-prices.mjs'), run('按钮和链接','node scripts/verify-site/check-links.mjs'), run('走一遍+破图+溢出','node scripts/verify-site/check-walk.mjs',{EVIDENCE:EV}),
  run('原有静态检查','node scripts/verify.mjs'),
  run('原有交互测试',`npx playwright test --workers=6 --reporter=json --output=${tmp}`,{PORT:String(port),FRYDOM_TEST_URL:`http://127.0.0.1:${port}`})]);
for (const [f,b] of before) fs.writeFileSync(path.join(QA,f),b);

// 每个检查的问题拆成一条一条;退出码不是 0 却拆不出来,就整段算一条,不许漏掉
const issues = [], add = (r,l) => { if (r.code!==0 || l.length) issues.push(...(l.length ? l : [`${r.name} | 没跑完:${(r.err||r.o).trim().split('\n').slice(-2).join(' / ').slice(0,300)||'退出码 '+r.code}`])); };
for (const r of [prices,links,walk]) add(r,r.o.split('\n').filter(x=>/^ - /.test(x)).map(x=>x.slice(3).trim()));
const parse = r => { try { return JSON.parse(r.o.slice(r.o.indexOf('{'))); } catch { r.code ||= 1; return null; } };
const sj = parse(stat); add(stat,(sj?.failures||[]).map(f=>`原有静态检查 | ${f.name}:${String(f.error).split('\n')[0].slice(0,160)}`)); if (!(sj?.checks>=126)) issues.push(`原有静态检查 | 只跑了 ${sj?.checks||0} 项,平时 126 项`);
const pj = parse(pw), tests = [], dig = s => { (s.specs||[]).forEach(x=>tests.push(x)); (s.suites||[]).forEach(dig); }; (pj?.suites||[]).forEach(dig);
// 测试名 + 停在第几行 + 报错第一句:登记过的测试换了个毛病,也会当新问题报
const strip = s => s.replace(/\u001b\[[0-9;]*m/g,'');
add(pw,tests.filter(t=>!t.ok).map(t=>{ const e = t.tests[0].results.at(-1)?.error||{}; return `原有交互测试 | ${t.file}「${t.title}」第 ${e.location?.line??'?'} 行:${strip(e.message||'没有报错文字').split('\n')[0].slice(0,120)}`; }).concat((pj?.errors||[]).map(e=>`原有交互测试 | ${strip(e.message).split('\n')[0]}`))); if (tests.length<152) issues.push(`原有交互测试 | 只跑了 ${tests.length} 条,平时 152 条`);
fs.rmSync(tmp,{recursive:true,force:true});

const all = [...new Set(issues)], K = new Map(known.map(k=>[k.issue,k])), fresh = all.filter(i=>!K.has(i)), old = all.filter(i=>K.has(i)), gone = known.filter(k=>!all.includes(k.issue));
const lines = [`✓ 构建(${build.s}s)`]; for (const r of [prices,links,walk,stat,pw]) lines.push(`${r.code?'✗':'✓'} ${r.name}(${r.s}s)${(r===pw?[`  ${tests.length} 条,过了 ${tests.filter(t=>t.ok).length} 条`]:r===stat?[`  ${sj?.checks||0} 项,过了 ${sj?.passed||0} 项`]:r.o.match(/^  .+$/gm)||[]).map(x=>'\n   '+x.trim()).join('')}`);
if (fresh.length) lines.push(`\n新问题 ${fresh.length} 个:\n - ${fresh.join('\n - ')}`);
if (old.length) lines.push(`\n登记过、等人定的 ${old.length} 个(明细 known.json):${Object.entries(old.reduce((a,i)=>{ const w = K.get(i).wait; a[w] = (a[w]||0)+1; return a; },{})).map(([w,n])=>`${w} ${n}`).join(' · ')}`);
if (gone.length) lines.push(`\n已经不再出现、可以从 known.json 删掉的 ${gone.length} 个:\n - ${gone.map(k=>k.issue).join('\n - ')}`);
const code = fresh.length ? 1 : old.length ? 3 : 0; lines.push(`\n${['VERIFY PASS','VERIFY FAIL:有新问题','','VERIFY 没有新问题;还有登记过的老问题等人定'][code]} · 用时 ${Math.round((Date.now()-t0)/1000)} 秒 · 截图录屏 ${EV}`);
fs.mkdirSync(EV,{recursive:true}); fs.writeFileSync(path.join(EV,'完整输出.txt'),lines.join('\n')+'\n\n退出码 '+code+'\n\n全部问题:\n'+all.map(i=>` - ${K.has(i)?'(登记过)':'(新)'} ${i}`).join('\n')+'\n'); console.log(lines.join('\n')); process.exit(code);
