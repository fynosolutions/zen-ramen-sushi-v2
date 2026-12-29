// 一条命令验收官网(2026-12-28):npm run verify    步骤和怎么看结果见 .claude/skills/verify/SKILL.md
// 退出码:0 = 全过 · 1 = 有新问题(先当成这次改动弄坏的) · 3 = 只剩 known.json 里登记过、等人定的老问题(也不算过,但不是这次弄的) · 2 = 没跑起来
// 登记表 known.json 和价格正本放一起(主仓 restaurant/zen-024-verify,不进本公开仓)。只有毛或店里定了「先放着」才往里加,不许为了变绿自己加。
import {spawn} from 'child_process'; import net from 'net'; import fs from 'fs'; import os from 'os'; import path from 'path';
const DIR = process.env.ZEN_POS_DIR || path.join(os.homedir(),'Desktop/CC-Max-2026/restaurant/zen-024-verify');
const now = new Date(), two = n => String(n).padStart(2,'0'), stamp = `${two(now.getMonth()+1)}-${two(now.getDate())}`;
const EV = process.env.EVIDENCE || path.join(os.homedir(),`Desktop/01_餐厅客户/024_Zen/10_官网/${stamp}-官网验收/${two(now.getHours())}${two(now.getMinutes())}`);
const known = fs.existsSync(path.join(DIR,'known.json')) ? JSON.parse(fs.readFileSync(path.join(DIR,'known.json'),'utf8')).items : [];
const t0 = Date.now(), log = [];
const run = (name,cmd,env={}) => new Promise(res => { const s = Date.now(), c = spawn('sh',['-c',cmd],{env:{...process.env,NEXT_TELEMETRY_DISABLED:'1',NODE_NO_WARNINGS:'1',...env},stdio:['ignore','pipe','pipe']}); let o = ''; c.stdout.on('data',d=>o+=d); c.stderr.on('data',d=>o+=d);
  const kill = setTimeout(()=>{ o += '\n - 超过 4 分钟没跑完'; c.kill(); },240000);
  c.on('close',code => { clearTimeout(kill); log.push(`===== ${name} exit=${code}\n${o}`); res({name,code,o,s:Math.round((Date.now()-s)/1000)}); }); });

// 旧检查用固定端口;端口上要是别的会话的服务器,会对着别人的版本检查
for (const port of [3001,3078]) if (await new Promise(r=>{ const s = net.connect(port,'127.0.0.1',()=>{s.destroy();r(true);}); s.on('error',()=>r(false)); })) { console.log(`没跑:端口 ${port} 被占着(lsof -nP -iTCP:${port} -sTCP:LISTEN 看是谁),别的会话在用就等它`); process.exit(2); }
const build = await run('构建','npm run build',{NEXT_PUBLIC_SITE_INDEXABLE:'true'});
if (build.code) { console.log(build.o.slice(-1500)+'\n没跑:网站构建不出来'); process.exit(2); }
const res = [build, ...await Promise.all([
  run('价格对收银','node seo/check-prices.mjs'),
  run('走一遍+破图+溢出+外链','node seo/check-walk.mjs',{EVIDENCE:EV}),
  run('按钮文字与去向','node seo/check-links.mjs'),
  // 「responsive routes」那条不在这里跑:它遇到第一个溢出就停,后面的页全被挡住;同样的宽度由 check-walk 逐页列出来
  run('交互测试','npx playwright test --grep-invert "responsive routes"'),
  run('SEO 四道','npm run seo'), run('类型检查','npm run typecheck'), run('手机符号和按钮色','npm run device-safe'), run('菜品图对菜','node seo/check-menu-photos.mjs data'),
])];
// 把每个检查的问题拆成一条一条;拆不出来就整段算一条
const issues = []; for (const r of res) if (r.code) { const l = r.o.split('\n').filter(x=>/^ - /.test(x)).map(x=>x.slice(3).trim()); const many = /FAIL x\d+: (.+)/.exec(r.o); issues.push(...(l.length?l:many?many[1].split(' | ').map(x=>r.name+' | '+x):[r.name+' | '+(r.o.trim().split('\n').filter(Boolean).slice(-3).join(' / ')||'退出码 '+r.code)])); }
// 打包文件名每次构建都会变,比较前去掉
const key = s => s.replace(/_next\/static\/[^)\s]+/g,'_next/…'); const K = new Set(known.map(k=>key(k.issue))), fresh = issues.filter(i=>!K.has(key(i))), old = issues.filter(i=>K.has(key(i))), I = new Set(issues.map(key)), gone = known.filter(k=>!I.has(key(k.issue)));
fs.mkdirSync(EV,{recursive:true}); fs.writeFileSync(path.join(EV,'完整输出.txt'),log.join('\n\n'));
for (const r of res) console.log(`${r.code?'✗':'✓'} ${r.name}(${r.s}s)${(r.o.match(/^  .*(正本|官网读到|看了|链接 |本店|Google|没核实).*$/gm)||[]).map(x=>'\n   '+x.trim()).join('')}`);
if (fresh.length) console.log(`\n新问题 ${fresh.length} 个:\n - ${fresh.join('\n - ')}`);
if (old.length) console.log(`\n登记过、等人定的 ${old.length} 个(明细 known.json):${Object.entries(old.reduce((a,i)=>{const w=known.find(k=>key(k.issue)===key(i)).wait;a[w]=(a[w]||0)+1;return a;},{})).map(([w,n])=>`${w} ${n}`).join(' · ')}`);
if (gone.length) console.log(`\n已经不再出现、可以从 known.json 删掉的 ${gone.length} 个:\n - ${gone.map(k=>k.issue).join('\n - ')}`);
const code = fresh.length ? 1 : old.length ? 3 : 0;
console.log(`\n${['VERIFY PASS','VERIFY FAIL:有新问题','','VERIFY 没有新问题;还有登记过的老问题等人定'][code]} · 用时 ${Math.round((Date.now()-t0)/1000)} 秒 · 截图录屏 ${EV}`); process.exit(code);
