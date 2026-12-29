// 像客人一样走一遍(2026-12-28):①每页 × 4 种屏幕:破图、横向溢出、404 ②手机和电脑各走一趟主要路径并截图、录屏:首页→菜单→点单→订位→地址电话营业时间 ③外部按钮真的点到店家那一页。
// 用法: node seo/check-walk.mjs   (CTA_BASE=网址 测线上;EVIDENCE=目录 存截图和录屏,不给就只查不存)
import {spawn} from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import {chromium, webkit, devices} from 'playwright';
import {site} from '../content/site.ts';
// 第二份事实:故意不从 content/site.ts 读,改错那边这里会红。店里真改了营业时间/电话,两边一起改
const FACT = {phone:'(646) 870-7509', tel:'tel:+16468707509', address:/150 W 36th St[\s\S]{0,12}New York, NY 10018/, hours:[['Monday – Wednesday','11:30 AM – 11:00 PM'],['Thursday – Friday','11:30 AM – 12:00 AM'],['Saturday','12:00 PM – 12:00 AM'],['Sunday','12:00 PM – 11:00 PM']]};
const PORT = 3900+(process.pid%90), BASE = process.env.CTA_BASE || `http://127.0.0.1:${PORT}`, EV = process.env.EVIDENCE; if (EV) fs.mkdirSync(EV,{recursive:true});
const srv = process.env.CTA_BASE ? {kill(){}} : spawn('node',['scripts/serve.mjs'],{env:{...process.env,PORT:String(PORT)},stdio:'ignore'});
for (let i=0;i<40;i++){ try{ if((await fetch(BASE+'/')).ok) break; }catch{} await new Promise(r=>setTimeout(r,250)); }
const fail = [], warn = [], ok = (c,m) => { if(!c) fail.push(m); };
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const small = {...devices['Pixel 5'],viewport:{width:360,height:740},screen:{width:360,height:740}};
const cr = await chromium.launch(), wk = await webkit.launch();
// 跳过开场动画;挡住统计和广告代码,免得检查时的点击被记成真客人(测线上时尤其要紧)
const ctxOf = async (b,opt) => { const c = await b.newContext(opt); await c.addInitScript(()=>{try{sessionStorage.setItem('zen-intro-v2','1');localStorage.setItem('zen-cat-hint-v1','1')}catch{}}); await c.route(/googletagmanager|google-analytics|doubleclick|googleadservices|bzrcdn\.openai|clarity\.ms/, r=>r.abort()); return c; };

// ── ① 每页 × 4 种屏幕 ──
const all = [...fs.readFileSync('public/sitemap.xml','utf8').matchAll(/<loc>https:\/\/zenramensushiny\.com([^<]+)/g)].map(m=>m[1]);
const posts = all.filter(u=>/^\/20\d\d\//.test(u)), PAGES = [...all.filter(u=>!/^\/20\d\d\//.test(u)),'/zrm-menu/?menu=dinner-menu','/zrm-menu/?menu=lunch-menu',posts[0],posts[posts.length>>1],posts.at(-1)];
const SCREENS = [['iPhone 390',wk,devices['iPhone 13']],['安卓 360',cr,small],['平板 768',cr,{viewport:{width:768,height:1024}}],['电脑 1440',cr,{viewport:{width:1440,height:900}}]];
let visited = 0, imgs = 0;
const sweep = async ([name,eng,opt]) => { const c = await ctxOf(eng,{...opt,reducedMotion:'reduce'}), q = [...PAGES];
  await Promise.all(Array.from({length:3}, async () => { const p = await c.newPage(); let at = ''; p.on('response',r=>{ if(r.status()>=400 && r.url().startsWith(BASE)) fail.push(`页面 | ${at} ${name} 有文件 ${r.status()}: ${r.url().replace(BASE,'')}`); });
    for (let u; (u = q.shift());) { at = u; const r = await p.goto(BASE+u,{waitUntil:'load'}); ok(r.status()===200,`页面 | ${u} 打开是 ${r.status()}`); await p.waitForTimeout(150);
      // 懒加载的图也要真的下载一次
      const st = await p.evaluate(async () => { const im = [...document.querySelectorAll('img')].filter(i=>!i.closest('[hidden]')); for (const i of im) i.loading = 'eager'; await Promise.all(im.map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,8000)})));
        const vw = Math.min(innerWidth, screen.width||innerWidth), over = []; /* 手机模式下页面一超宽 innerWidth 会跟着变大,所以拿屏幕本身的宽度比 */
        if (document.documentElement.scrollWidth > vw+1) for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (r.width && r.right > vw+1 && !e.closest('[hidden]')) { let a = e, skip = false; for (; a && a!==document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.position==='fixed' || (a!==e && s.overflowX!=='visible')) { skip = true; break; } } if (!skip) { over.push((e.textContent||e.tagName).trim().slice(0,24)); break; } } }
        return {n:im.length, broken:im.filter(i=>i.complete&&!i.naturalWidth||!i.complete).map(i=>(i.currentSrc||i.src).split('/').pop()), sw:document.documentElement.scrollWidth, vw, over}; });
      visited++; imgs += st.n; for (const b of st.broken) fail.push(`破图 | ${u} ${name}: ${b}`); ok(st.sw<=st.vw+1,`溢出 | ${u} ${name}:页面宽 ${st.sw},屏幕只有 ${st.vw}(超出的是「${st.over[0]||'?'}」)`); }
    await p.close(); })); await c.close(); };

// ── ② 走一趟 ──
const walk = async ([tag,eng,opt]) => { const c = await ctxOf(eng,{...opt,...(EV?{recordVideo:{dir:path.join(EV,'_v'),size:opt.viewport}}:{})}), p = await c.newPage(), phone = tag==='手机'; let k = 0;
  const shot = async (n,pg=p) => { if (EV) await pg.screenshot({path:path.join(EV,`${tag}-${++k}-${n}.png`)}); }, step = async (n,f) => { try { await f(); } catch(e) { fail.push(`走查 | ${tag}「${n}」走不下去: ${e.message.split('\n')[0]}`); } };
  // 点一下会新开标签的按钮,看新标签停在哪
  const out = async (loc,want,n) => { const [t] = await Promise.all([c.waitForEvent('page',{timeout:25000}),loc.click()]); await t.waitForLoadState('domcontentloaded',{timeout:25000}).catch(()=>{}); await t.waitForFunction(re=>new RegExp(re,'i').test(document.title),want.source,{timeout:12000}).catch(()=>{}); const title = await t.title().catch(()=>''); await shot(n,t); ok(want.test(title),`走查 | ${tag}「${n}」点过去不是店家页面:标题「${title}」 ${t.url().slice(0,90)}`); await t.close(); };
  await step('首页',async()=>{ await p.goto(BASE+'/',{waitUntil:'load'}); await p.locator('h1').waitFor(); await p.waitForFunction(()=>document.querySelector('.open-status')?.dataset.state!=='pending',null,{timeout:4000}); await p.waitForTimeout(700); await shot('首页'); });
  await step('进菜单',async()=>{ if (phone) await p.locator('.nav-toggle').click(); await p.locator('#primary-navigation a[href="/menu/"]').first().click(); await p.waitForURL('**/menu/**'); await p.waitForTimeout(600); await shot('菜单-晚餐');
    for (const [t,id] of [['Lunch','panel-lunch'],['Happy Hour','panel-happy-hour'],['Dinner','panel-dinner']]) { await p.getByRole('tab',{name:t}).click(); ok(await p.locator('#'+id).isVisible(),`走查 | ${tag} 点「${t}」没换到那份菜单`); if (t==='Lunch') { await p.locator('#lunch--bento-box').scrollIntoViewIfNeeded(); await p.waitForTimeout(700); await shot('菜单-午市便当'); } } });
  await step('点单',async()=>{ await p.goto(BASE+'/',{waitUntil:'load'}); if (phone) await p.locator('.nav-toggle').click(); await p.getByRole('button',{name:/ORDER ONLINE/}).first().click(); await p.locator('#delivery-links').waitFor(); await p.waitForTimeout(300); await shot('点单下拉'); await out(p.locator('#delivery-links a',{hasText:'ORDER DIRECT'}),/Zen Ramen & Sushi.*Toast/,'点单到Toast'); });
  await step('订位',async()=>{ await p.goto(BASE+'/',{waitUntil:'load'}); const r = phone ? p.locator('.mobile-actionbar a[data-cta]').last() : p.locator('[data-cta="hero-reserve"]'); await out(r,/Zen Ramen & Sushi/,'订位到Resy'); });
  await step('地址电话营业时间',async()=>{ await p.goto(BASE+'/location/',{waitUntil:'load'}); const card = p.locator('.location-info').first(); await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await shot('地址电话营业时间');
    const t = (await card.innerText()).replace(/\u00a0/g,' '); ok(FACT.address.test(t),`走查 | ${tag} 地址不对:${t.slice(0,80)}`); ok(t.includes(FACT.phone),`走查 | ${tag} 电话不是 ${FACT.phone}`); ok(await card.locator('a.phone').getAttribute('href')===FACT.tel,`走查 | ${tag} 电话按钮拨的号不对`);
    const rows = await card.locator('.hours>div').evaluateAll(d=>d.map(x=>[...x.children].map(s=>s.textContent.trim()))); ok(JSON.stringify(rows)===JSON.stringify(FACT.hours),`走查 | ${tag} 营业时间和记录不一致:${JSON.stringify(rows)}`); });
  const v = p.video(); await c.close(); if (EV && v) await v.saveAs(path.join(EV,`${tag}-录屏.webm`)); };

// ── ③ 其余外部按钮:真浏览器打开,标题要是这家店。Yelp 每次都挡、Uber Eats 要看停没停单,这两个直接交给 truth;别的临时被挡也换它再看一次,两条路都不通才记「没核实」 ──
// 挡机器人的页面和 Google 一周营业时间:交给主仓的 site_truth.py 去看(先走数据接口,不通再开 Orca 浏览器)。只读,只在这台 Mac 上有;没跑起来就整批记「没核实」
const truth = q => new Promise(res => { let o = ''; const c = spawn('python3',[process.env.SITE_TRUTH||path.join(os.homedir(),'Desktop/CC-Max-2026/tools/site_truth.py')],{stdio:['pipe','pipe','ignore']}), k = setTimeout(()=>c.kill(),150000); c.on('error',()=>{}); c.stdin.on('error',()=>{}); c.stdout.on('data',d=>o+=d);
  c.on('close',()=>{ clearTimeout(k); try { res(JSON.parse(o)); } catch { res({ok:[],note:[],fail:[],unread:[...(q.pages||[]).map(p=>p[0]),...(q.google||[]).map(g=>g.name+' Google 一周营业时间')].map(n=>n+'(site_truth.py 没跑起来)')}); } }); c.stdin.end(JSON.stringify(q)); });
const EXT = [['Google 地图',site.reviews],['导航',site.directions],['DoorDash',site.delivery[2].href],['Grubhub',site.delivery[3].href],['Instagram','https://www.instagram.com/zenramen_sushi/']]; let extOk = 0; const again = [], seen = [], row = (n,u) => [n,u,'zen ramen','150 W\\.? 36th'];
const told = async q => { const t = await truth(q); extOk += t.ok.length; seen.push(...t.ok,...t.note); fail.push(...t.fail); warn.push(...t.unread.map(x=>'没核实:'+x)); };
// 营业时间和 Google 商家页对,一周七天逐天比
const H = ([,t]) => t.replace(/:00/g,'').replace(' – ','–'), W = FACT.hours.map(H), outside = () => told({pages:[row('Uber Eats',site.delivery[1].href),row('Yelp',site.yelp)],google:[{name:'Zen',q:'Zen Ramen & Sushi',ll:'40.7519,-73.9888',addr:'150 W 36th',hours:[W[0],W[0],W[0],W[1],W[1],W[2],W[3]]}]});
const ext = async ([n,u]) => { const c = await cr.newContext({userAgent:UA}), p = await c.newPage(); try { const r = await p.goto(u,{waitUntil:'domcontentloaded',timeout:25000}); await p.waitForFunction(()=>/zen ramen/i.test(document.title),null,{timeout:8000}).catch(()=>{}); const s = r.status(), t = await p.title(); if (/zen ramen/i.test(t) && s<400) extOk++; else if ([401,403,429].includes(s)) (['DoorDash','Grubhub'].includes(n) ? again.push(row(n,u)) : warn.push(`没核实:${n} 挡机器人(${s})`)); else fail.push(`外链 | ${n} 打开不是本店(${s}「${t}」):${u}`); } catch(e) { fail.push(`外链 | ${n} 打不开:${e.message.split('\n')[0]}`); } await c.close(); };
try { await Promise.all([...SCREENS.map(sweep),walk(['手机',wk,devices['iPhone 13']]),walk(['电脑',cr,{viewport:{width:1440,height:900},userAgent:UA}]),...EXT.map(ext),outside()]); if (again.length) await told({pages:again}); }
catch(e) { fail.push('走查 | 脚本中断:'+e.message.split('\n')[0]); } finally { await cr.close(); await wk.close(); srv.kill(); if (EV) fs.rmSync(path.join(EV,'_v'),{recursive:true,force:true}); }
ok(visited===PAGES.length*4,`页面 | 只看了 ${visited} 次,应该是 ${PAGES.length*4} 次`);
console.log(`  看了 ${PAGES.length} 页 × 4 种屏幕、图 ${imgs} 张次;手机和电脑各走一趟;外部按钮核实 ${extOk+2} 个${warn.length?' · ⚠️ '+warn.join(' · '):''}${seen.map(x=>'\n  '+x).join('')}`);
console.log(fail.length ? `WALK FAIL x${fail.length}:\n - ${[...new Set(fail)].join('\n - ')}` : 'WALK PASS'); process.exit(fail.length?1:0);
