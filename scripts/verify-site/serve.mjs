// 验收共用:起本地服务器(随机空端口,不会撞上别的会话的),或用 CTA_BASE=网址 测线上
import {spawn} from 'node:child_process'; import net from 'node:net'; import os from 'node:os'; import path from 'node:path';
export const freePort = () => new Promise(r => { const s = net.createServer().listen(0,'127.0.0.1',() => { const {port} = s.address(); s.close(() => r(port)); }); });
export async function site() {
  if (process.env.CTA_BASE) return {base:process.env.CTA_BASE.replace(/\/$/,''), stop(){}};
  const port = await freePort(), srv = spawn('node',['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:'ignore'}), base = `http://127.0.0.1:${port}`;
  for (let i=0;i<40;i++) { try { if ((await fetch(base+'/en/')).ok) return {base,stop:()=>srv.kill()}; } catch {} await new Promise(r=>setTimeout(r,150)); }
  srv.kill(); throw new Error('本地服务器没起来');
}
// 挡机器人的页面和 Google 一周营业时间:交给主仓的 site_truth.py 去看(先走数据接口,不通再开 Orca 浏览器)。只读,只在这台 Mac 上有;没跑起来就整批记「没核实」
export const truth = q => new Promise(res => { let o = ''; const c = spawn('python3',[process.env.SITE_TRUTH||path.join(os.homedir(),'Desktop/CC-Max-2026/tools/site_truth.py')],{stdio:['pipe','pipe','ignore']}), k = setTimeout(()=>c.kill(),150000); c.on('error',()=>{}); c.stdin.on('error',()=>{}); c.stdout.on('data',d=>o+=d);
  c.on('close',()=>{ clearTimeout(k); try { res(JSON.parse(o)); } catch { res({ok:[],note:[],fail:[],unread:[...(q.pages||[]).map(p=>p[0]),...(q.google||[]).map(g=>g.name+' Google 一周营业时间')].map(n=>n+'(site_truth.py 没跑起来)')}); } }); c.stdin.end(JSON.stringify(q)); });
// 每条问题一行「 - 」,verify-site.mjs 按行收
export function done(name,fail) { const u = [...new Set(fail)]; console.log(u.length ? `${name} FAIL x${u.length}:\n - ${u.map(s=>s.replace(/\s+/g,' ')).join('\n - ')}` : `${name} PASS`); process.exit(u.length?1:0); }
