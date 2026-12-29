// 验收共用:起本地服务器(随机空端口,不会撞上别的会话的),或用 CTA_BASE=网址 测线上
import {spawn} from 'node:child_process'; import net from 'node:net';
export const freePort = () => new Promise(r => { const s = net.createServer().listen(0,'127.0.0.1',() => { const {port} = s.address(); s.close(() => r(port)); }); });
export async function site() {
  if (process.env.CTA_BASE) return {base:process.env.CTA_BASE.replace(/\/$/,''), stop(){}};
  const port = await freePort(), srv = spawn('node',['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:'ignore'}), base = `http://127.0.0.1:${port}`;
  for (let i=0;i<40;i++) { try { if ((await fetch(base+'/en/')).ok) return {base,stop:()=>srv.kill()}; } catch {} await new Promise(r=>setTimeout(r,150)); }
  srv.kill(); throw new Error('本地服务器没起来');
}
// 每条问题一行「 - 」,verify-site.mjs 按行收
export function done(name,fail) { const u = [...new Set(fail)]; console.log(u.length ? `${name} FAIL x${u.length}:\n - ${u.map(s=>s.replace(/\s+/g,' ')).join('\n - ')}` : `${name} PASS`); process.exit(u.length?1:0); }
