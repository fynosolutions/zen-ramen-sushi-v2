// 菜单价格 vs 收银系统(Toast)正本(2026-12-28):打开构建好的 /menu/ 和 /zrm-menu/,读客人看到的价格,逐道和 Toast 比。
// 现金价 = 店里收银菜单「… (POS)」;刷卡价 = 网上点餐菜单「… (Toast Online)」。正本每次现读(约 7 秒);读不到就用 7 天内的上次快照并写明日期,再旧就红。
// 用法: node seo/check-prices.mjs   (CTA_BASE=网址 测线上;ZEN_POS_DIR=放正本的文件夹,默认主仓 restaurant/zen-024-verify,不进本公开仓)
import {spawn,spawnSync} from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import {chromium} from 'playwright';
const DIR = process.env.ZEN_POS_DIR || path.join(os.homedir(),'Desktop/CC-Max-2026/restaurant/zen-024-verify'), SNAP = path.join(DIR,'toast-prices.json');
const fail = [], usd = c => c==null ? '无' : '$'+(c/100).toFixed(2);

// ── 正本 ──
const r = spawnSync('node',[path.join(DIR,'read_toast.mjs')],{encoding:'utf8',timeout:60000});
const pos = fs.existsSync(SNAP) ? JSON.parse(fs.readFileSync(SNAP,'utf8')) : null; const age = pos ? (Date.now()-new Date(pos.readAt))/864e5 : Infinity;
if (r.status===0) console.log(`  正本:Toast 现读,${pos.items.length} 道菜`);
else { console.log(`  ⚠️ 正本没能现读(${(r.stderr||'').trim().split('\n')[0]||r.error?.message||'找不到读取脚本'}),改用 ${pos?pos.readAt.slice(0,16)+'Z 的快照':'……没有快照'}`);
  if (age>7) { console.log(`PRICES FAIL x1:\n - 正本 | 读不到 Toast,也没有 7 天内的快照`); process.exit(1); } }

// ── 官网栏目 → Toast 栏目(菜名在 Toast 里分散在几个栏目,所以给候选) ──
const F = 'Full Menu', L = 'Lunch Menu', ROLLS = ['Sushi Rolls','Special Roll','Chef Special Rolls'], SIDE = ['Hot Soup & Side'];
const DRINKS = {sake:['Sake'],beer:['Beer'],wine:['Wine'],cocktails:['Cocktail'],'chu-hi':['Chu-Hi'],'bubble-tea':['Bubble Tea'],'japanese-drinks':['Japanese Drinks'],'soft-drinks':['Soft Drink'],'soft-drink':['Soft Drink']};
const FULL = {appetizers:['Appetizer'],'appetizers-from-sushi-bar':['Appetizer From Sushi Bar'],'appetizer-from-sushi-bar':['Appetizer From Sushi Bar'],'hot-soup':SIDE,sides:SIDE,
  'sushi-rolls':ROLLS,'special-roll':ROLLS,'special-rolls':ROLLS,'chef-special-rolls':ROLLS,'sushi-entree':['Sushi Entrée'],'sushi-or-sashimi-la-carte':['Sushi or Sashimi a La Carte'],'sushi-or-sashimi-a-la-carte':['Sushi or Sashimi a La Carte'],
  'roll-combo':['Roll Combo'],'bento-box':['Bento Box'],'rice-dishes':['Rice Dishes'],dessert:['Dessert'],'ramen-noodles':['Ramen Noodles'],...DRINKS};
const LUNCH = {'sushi-bar':['Lunch Sushi Bar'],'lunch-sushi-bar':['Lunch Sushi Bar'],'rice-dishes':['Lunch Rice Dishes'],'lunch-rice-dishes':['Lunch Rice Dishes'],'bento-box':['Lunch Bento Box-to Go'],'lunch-bento-box':['Lunch Bento Box-to Go'],'lunch-roll':['Lunch Rolls'],'lunch-rolls':['Lunch Rolls']};
// 菜名统一写法:去掉件数、Roll/Lunch/Bento 这类栏目词、标点
const norm = s => { s = s.toLowerCase().replace(/[’']/g,'').replace(/&/g,' and ').replace(/\bpcs?\b|\(?\d+ ?pcs?\)?|\b750ml\b/g,' ').replace(/^(lunch )?[a-i]\. /,'').replace(/\b(rolls?|lunch|bento|box|reg|mild|tempura(?=\) roll)|crunch|soup$)\b/g,' ').replace(/[^a-z0-9]+/g,' ').trim(); return ALIAS[s] ?? s; };
// 写法不同但确认是同一道(左=官网或 Toast 的写法,右=统一名)。新增一行前先看两边的描述和价格栏目
const ALIAS = {'cucumbers salad':'cucumber salad','vegetables harumaki':'vegetable harumaki','steam bun':'steamed bun','karaage with sesame seed':'karaage','golden crispy corn spicy':'golden crispy corn','aac':'aac','spicy cali':'spicy california','spicy yellow tail':'spicy yellowtail','yellow tail scallion':'yellowtail scallion','yellow tail jalapeno':'yellowtail jalapeno','tuan':'tuna','tuna cucumbe rroll':'tuna cucumber','tuna and cucumber':'tuna cucumber','sweet potato tempura':'sweet potato','spicy gril no rice':'spicy grill','spicy grill no rice':'spicy grill',
  'chefs inspriration sashimi':'chefs inspiration sashimi','sushi and sashmi omakase':'sushi and sashimi omakase','spanish mackwrel':'spanish mackerel','yellow tail':'yellowtail','bluefin tuna':'tuna','sashmi':'sashimi','sushi and sashmi combo':'sushi and sashimi combo',
  'spicy beef ramen':'beef ramen spicy','spicy seafood ramen':'seafood ramen spicy','spicy shoyu ramen no meat':'shoyu ramen no meat spicy','spicy tomato seafood ramen':'tomato seafood ramen spicy','spicy tonkotsu':'tonkotsu spicy','spicy tonkotsu shoyu':'tonkotsu shoyu spicy','spicy vegetable ramen':'vegetable ramen spicy','vegetables ramen':'vegetable ramen','curry undo noodle':'curry udon noodle','curry udon':'curry udon noodle','grill chicken yuzu ramen':'grilled chicken yuzu ramen',
  'homemade spicy paste':'home made spicy paste','charodonny':'chardonnay','pinot girgio':'pinot grigio','long island ice tea':'long island iced tea','tokyo ice tea':'tokyo iced tea','san pellergrino':'san pellegrino','hana lychee sake':'hana lychee','lychee apple rose flavored beverage':'lychee apple rose tea','shine muscat and green grape tea':'shine muscat and green apple tea',
  'creamy soda':'melon creamy soda','creamy soda melon':'melon creamy soda','creamy soda mango':'mango creamy soda','ramune melon':'ramune','ramune orange':'ramune','ramune original':'ramune','ramune peach':'ramune','ramune strawberry':'ramune','unsweetened tea':'unsweetened green tea','unsweetened tea green tea':'unsweetened green tea','unsweetened tea jasmine':'unsweetened jasmine','soda tea':'coke',
  'calpico soft drink':'calpico','calpico lychee':'calpico','calpico mango':'calpico','calpico white peach':'calpico','hot sake small':'hot sake',
  'japanese curry deep fried':'japanese curry','poke katsu':'pork katsu','2':'two','3':'three','2 rolls':'two','sushi su':'sushi',
  'tuna su':'tuna sushi','tuna sa':'tuna sashimi','salmon su':'salmon sushi','salmon sa':'salmon sashimi','eel su':'eel sushi','eel sa':'eel sashimi','white tuna su':'white tuna sushi','white tuna sa':'white tuna sashimi','yellowtail su':'yellowtail sushi','yellowtail sa':'yellowtail sashimi','yellow tail sushi':'yellowtail sushi','yellow tail sashimi':'yellowtail sashimi'};
// 一个官网条目对应 Toast 里两道(价格必须都对上)
const BOTH = {'shrimp or salmon teriyaki':['shrimp teriyaki','salmon teriyaki']};
// 带图菜单的午市寿司只写一个价,对应 Toast 的寿司版
const PM_SUSHI = new Set(['eel','salmon','tuna','white tuna','yellowtail']);
// Toast 收银菜单里没有、或只作为加料/带尺寸存在,所以没有正本可比的(2026-12-28 逐条对过)。这里只能放「真的没有」的菜;Toast 有而对不上名字的加到 ALIAS
const NO_POS = {section:['ramen-topping','extra-topping'],name:['tom yum','ika yaki','aloe','bud light','umakara migaki hashiwari','umakara migaki hachiwari','itteki nyuukon','kubota','kiku masamune silver','suigei drunken whale','tengumai 50','born junsui','nihonsakari sakari yuzu','hot sake large','shrimp tomyum rice noodle','seafood tomyum rice noodle','green tea tempura ice cream','mochi ice cream','2 scoops ice cream']};

const idx = new Map(); for (const i of pos.items) { const k = [i.menu,i.cat,norm(i.name)].join('|'); if (!idx.has(k)) idx.set(k,i); }
const find = (menu,cats,n) => { for (const c of cats) { const i = idx.get([menu,c,n].join('|')); if (i) return i; } return null; };

// ── 官网:读渲染出来的页面 ──
const PORT = 3500+(process.pid%400), BASE = process.env.CTA_BASE || `http://127.0.0.1:${PORT}`;
const srv = process.env.CTA_BASE ? {kill(){}} : spawn('node',['scripts/serve.mjs'],{env:{...process.env,PORT:String(PORT)},stdio:'ignore'});
for (let i=0;i<40;i++){ try{ if((await fetch(BASE+'/')).ok) break; }catch{} await new Promise(r=>setTimeout(r,250)); }
const b = await chromium.launch(); let rows = [], loose = [];
try {
  const p = await b.newPage(); const cents = s => { const m = /\$(\d+(?:\.\d{1,2})?)/.exec(s||''); return m ? Math.round(+m[1]*100) : null; };
  await p.goto(BASE+'/menu/',{waitUntil:'networkidle'});
  rows = await p.evaluate(()=>[...document.querySelectorAll('.food-section')].flatMap(s=>{ const [panel,sec] = s.id.split('--'); const grab = (el,name,box) => ({page:'/menu/',panel,sec,name:el.querySelector(name).textContent.trim(),hh:/Happy Hour selection/.test(el.textContent),prices:[...el.querySelectorAll(box+'>span')].map(x=>[x.textContent,(x.querySelector('small')?.textContent||'').toUpperCase()])});
    return [...[...s.querySelectorAll('.featured-dishes.solo .featured-dish')].map(e=>grab(e,'figcaption strong','.featured-prices')),...[...s.querySelectorAll('.food-item')].map(e=>grab(e,'h3','.food-prices'))]; }));
  await p.goto(BASE+'/zrm-menu/?menu=dinner-menu',{waitUntil:'networkidle'});
  rows.push(...await p.evaluate(()=>[...document.querySelectorAll('.pm-section')].flatMap(s=>{ const [panel,sec] = s.id.replace(/^pm-/,'').split('--'); if (panel==='catering') return []; return [...s.querySelectorAll('.pm-items>li')].map(e=>({page:'/zrm-menu/',panel,sec,name:e.querySelector('strong').textContent.trim(),hh:panel==='happy-hour',prices:[...e.querySelectorAll('.pm-prices>span')].map(x=>[x.querySelector('b').textContent,(x.querySelector('small')?.textContent||'').toUpperCase()])})); })));
  for (const x of rows) { x.cash = cents(x.prices.find(q=>/CASH|LISTED/.test(q[1]))?.[0] ?? x.prices[0]?.[0]); x.card = cents(x.prices.find(q=>/CARD/.test(q[1]))?.[0]); }
  // 其他页面正文里写的价格,必须是菜单页上真有的价(防止文案里写了旧价)
  const real = new Set(rows.flatMap(x=>[x.cash,x.card]));
  for (const u of ['/','/lunch-specials/','/happy-hour/','/location/','/about/','/near-penn-station/','/near-madison-square-garden/']) { await p.goto(BASE+u,{waitUntil:'networkidle'}); const t = await p.evaluate(()=>document.body.innerText+' '+document.title+' '+[...document.querySelectorAll('meta[name=description],meta[property="og:description"]')].map(m=>m.content).join(' ')); for (const m of new Set(t.match(/\$\d+\.\d{2}/g)||[])) if (!real.has(cents(m))) loose.push(`价格 | ${u} 正文写了 ${m},菜单上没有这个价`); }
} finally { await b.close(); srv.kill(); }
fail.push(...loose);

let compared = 0, noPos = 0; const hh = new Map();
for (const x of rows) {
  const n = norm(x.name.replace(/ — /,' ')), at = `${x.page} ${x.panel} ${x.sec}「${x.name}」`;
  const isHH = x.panel==='happy-hour' && (x.hh || ['appetizers','sushi-rolls'].includes(x.sec));
  if (isHH) { hh.set(at,1); if (x.cash!==649||x.card!==675) fail.push(`价格 | ${at} | 官网 ${usd(x.cash)} / ${usd(x.card)} | Happy Hour 全场写的是 $6.49 / $6.75`); continue; }   // Toast 收银菜单里没有单独的 Happy Hour 菜单,只能对官网自己写的统一价
  if (x.cash==null && x.card==null) { noPos++; continue; }   // 官网自己就没写价(写的是选项)
  if (NO_POS.section.includes(x.sec) || NO_POS.name.includes(n)) { noPos++; continue; }
  const lunch = x.panel==='lunch' && LUNCH[x.sec]; const menu = lunch ? L : F, cats = lunch || FULL[x.sec] || [];
  let names = BOTH[n] || [n]; if (x.page==='/zrm-menu/' && lunch && x.sec==='lunch-sushi-bar' && PM_SUSHI.has(n)) names = [n+' sushi']; if (lunch && x.sec==='lunch-rolls') names = ['two'];
  for (const nm of names) { const t = find(menu,cats,nm);
    if (!t) { fail.push(`价格 | ${at} 在 Toast 里找不到同名的菜(${nm});是改名了就补 ALIAS,是 Toast 真没有才放 NO_POS`); continue; }
    compared++; const cashBad = t.cash!=null && x.cash!==t.cash, cardBad = t.card!=null && x.card!=null && x.card!==t.card;
    if (cashBad||cardBad) fail.push(`价格 | ${at} | 官网 ${usd(x.cash)} / ${usd(x.card)} | 收银 ${usd(t.cash)} / ${usd(t.card)}(${t.name})`); }
}
if (compared<400) fail.push(`价格 | 只比到 ${compared} 条(平时 450 以上),页面结构可能变了,这次不算查过`);
console.log(`  官网读到 ${rows.length} 条:和 Toast 比了 ${compared} 条,Happy Hour 统一价 ${hh.size} 条,Toast 里没有正本 ${noPos} 条`);
console.log(fail.length ? `PRICES FAIL x${fail.length}:\n - ${fail.join('\n - ')}` : 'PRICES PASS'); process.exit(fail.length?1:0);
