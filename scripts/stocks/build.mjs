// 个股页：股票/<T>.json（结构化事实，手工核对）+ 股票/<T>.md 与 <T>.en.md（研究与判断，两种语言各写一稿）+ data/stocks/<T>.json（自动：价格、Alpha Vantage、Finnhub）
// → site/stocks/<t>/index.html（中文）与 site/en/stocks/<t>/index.html（English），以及两套 stocks/index.html
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { makeI18n } from '../i18n.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
const fmt=(v,d=0)=>v==null||isNaN(v)?'—':(+v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const big=v=>v==null?'—': Math.abs(v)>=1e9? (v/1e9).toFixed(2)+' B' : Math.abs(v)>=1e6? (v/1e6).toFixed(1)+' M' : fmt(v);
const lines=s=>s.split('\n').map(l=>l.trim()).filter(l=>l.startsWith('-')).map(l=>l.replace(/^-\s*/,''));
const linkify=s=>esc(s).replace(/(https?:\/\/[^\s)]+)/g,'<a href="$1">$1</a>');
const SITE=process.env.SITE_URL||'https://0xmigaxx-boop.github.io/moneyflow/';
const tickers=fs.readdirSync(path.join(ROOT,'股票')).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json','')).sort();
// 研究文件的段落名：中文文件用中文标题，英文文件用英文标题，两套各自独立
const SEC={zh:{one:'一句话',debates:'三个争议',conds:'条件',srcs:'来源清单',vids:'视频与研究'}, en:{one:'One line',debates:'Three debates',conds:'Conditions',srcs:'Sources',vids:'Videos and research'}};
const sec=(md,n)=>{const m=md.match(new RegExp(`## ${n}[^\\n]*\\n([\\s\\S]*?)(?=\\n## |$)`)); return m?m[1].trim():'';};
const isPlaceholder=s=>/^[（(]/.test(s);

const CSS=`<style>
:root{--bg:#f6f5f1;--surface:#fffefb;--ink:#141412;--ink2:#4d4b45;--muted:#8a877e;--grid:#e4e2da;--axis:#c9c6ba;--s1:#2a78d6;--s2:#eb6834;--up:#1a7a2e;--down:#b42318;--border:#e4e2da;--chip:#e9eef5;--chip-ink:#2d4a6b;--warn:#9a6b00}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0e0e0d;--surface:#191917;--ink:#f3f2ee;--ink2:#c3c2b7;--muted:#8a877e;--grid:#2a2a27;--axis:#3a3a36;--s1:#3987e5;--s2:#d95926;--up:#3fbf5a;--down:#ef7b6f;--border:#2a2a27;--chip:#1d2733;--chip-ink:#9db7d6;--warn:#e0a82e}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.65 -apple-system,"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Helvetica Neue",Arial,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1040px;margin:0 auto;padding:0 20px 80px}
header.top{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--border)}header.top .in{max-width:1040px;margin:0 auto;padding:10px 20px;display:flex;align-items:center;gap:18px;flex-wrap:wrap}
.brand{font-weight:800;font-size:17px;text-decoration:none;color:var(--ink)}.brand small{font-weight:500;color:var(--muted);margin-left:8px;font-size:12px}nav a{color:var(--ink2);text-decoration:none;font-size:13px;margin-right:14px;white-space:nowrap}
.hero{padding:36px 0 8px}.hero h1{font-size:34px;margin:0;letter-spacing:-.01em}.hero h1 .t{color:var(--muted);font-weight:500;font-size:20px;margin-left:10px}.hero .sub{color:var(--muted);font-size:13px;margin:6px 0 0}
.tag{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.06em;padding:2px 8px;border-radius:999px;background:var(--chip);color:var(--chip-ink);margin-right:6px;vertical-align:middle}
.kpis{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin:16px 0}@media(min-width:720px){.kpis{grid-template-columns:repeat(4,1fr)}}.kpi{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:12px 14px}.kpi .k{font-size:12px;color:var(--muted)}.kpi .v{font-size:22px;font-weight:800;letter-spacing:-.01em;margin-top:2px}.kpi .s{font-size:12px;color:var(--ink2)}
h2{font-size:21px;margin:48px 0 12px;display:flex;align-items:baseline;gap:10px}h2 .no{font-size:12px;color:var(--muted);font-weight:600;letter-spacing:.12em}h2 .en{font-size:13px;color:var(--muted);font-weight:400}
h3{font-size:14px;margin:0 0 8px;font-weight:700}
section.card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;margin:12px 0}
table{width:100%;border-collapse:collapse;font-size:14px}th{text-align:left;color:var(--muted);font-weight:500;border-bottom:1px solid var(--border);padding:6px 4px;font-size:12.5px}td{padding:7px 4px;border-bottom:1px solid var(--grid);vertical-align:top}tr:last-child td{border-bottom:0}td.num,th.num{text-align:right;white-space:nowrap}.up{color:var(--up)}.down{color:var(--down)}.warn{color:var(--warn)}
.note{font-size:12.5px;color:var(--muted);margin:8px 0 0;line-height:1.55}.note a,td a{color:var(--muted)}
.lead{font-size:20px;line-height:1.55;font-weight:700;margin:14px 0}
.grid2{display:grid;grid-template-columns:1fr;gap:12px;margin:12px 0}@media(min-width:900px){.grid2{grid-template-columns:1fr 1fr}}.grid2 section.card{margin:0}
.badge{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid var(--border);color:var(--ink2);white-space:nowrap}.badge.est{color:var(--warn);border-color:var(--warn)}.badge.done{color:var(--muted)}
figure.chart{margin:6px 0 0;position:relative}.grid{stroke:var(--grid)}.ax{fill:var(--muted);font-size:11px}.line{fill:none;stroke:var(--s1);stroke-width:2}.vol{fill:var(--grid)}.mk{cursor:pointer}.mk.sell{fill:var(--down)}.mk.buy{fill:var(--up)}.mk.lock{fill:var(--s2)}.mk.ipo{fill:var(--ink)}
.legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--muted);margin-top:6px}.legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:middle}
.tl{list-style:none;padding:0;margin:0}.tl li{display:grid;grid-template-columns:110px 1fr;gap:12px;padding:8px 0;border-bottom:1px solid var(--grid)}.tl li:last-child{border:0}.tl .d{color:var(--ink2);font-weight:600;white-space:nowrap}.tl .w{font-size:12.5px;color:var(--muted)}
footer{margin-top:56px;font-size:12.5px;color:var(--muted);line-height:1.7;border-top:1px solid var(--border);padding-top:18px}footer a{color:var(--muted)}
.list a{color:var(--ink);text-decoration:none}.list a:hover{text-decoration:underline}
nav a.lang{margin-left:auto;margin-right:0;border:1px solid var(--border);border-radius:999px;padding:2px 10px;font-weight:700;color:var(--ink)}
</style>`;

function priceChart(px, markers, I){
  const {t}=I;
  if(!px||px.length<10) return `<div class="note">${t('价格数据待配置：在仓库 Secrets 里加 ALPHAVANTAGE_API_KEY 后自动出图。')}</div>`;
  const W=960,H=300,m={t:16,r:60,b:28,l:8}; const iw=W-m.l-m.r, ih=H-m.t-m.b-40;
  const xs=px.map(r=>new Date(r.date).getTime()), ys=px.map(r=>r.close); const x0=xs[0], x1=xs.at(-1); let y0=Math.min(...ys), y1=Math.max(...ys); const pad=(y1-y0)*0.08; y0-=pad; y1+=pad;
  const X=tt=>m.l+(tt-x0)/(x1-x0)*iw, Y=v=>m.t+(1-(v-y0)/(y1-y0))*ih; const vmax=Math.max(...px.map(r=>r.volume||0))||1; const VY=v=>H-m.b-(v/vmax)*36;
  const pth=px.map((r,i)=>(i?'L':'M')+X(xs[i]).toFixed(1)+' '+Y(r.close).toFixed(1)).join(' ');
  const yt=[...Array(5)].map((_,i)=>y0+(y1-y0)*i/4);
  const months=[]; for(let d=new Date(x0); d.getTime()<=x1; d.setMonth(d.getMonth()+1)){ const tt=new Date(d.getFullYear(),d.getMonth(),1).getTime(); if(tt>=x0) months.push(tt);} const step=months.length>10?Math.ceil(months.length/10):1;
  const bw=Math.max(1, iw/px.length-0.5);
  const mk=markers.filter(k=>{const tt=new Date(k.date).getTime(); return tt>=x0&&tt<=x1;}).map(k=>{ const tt=new Date(k.date).getTime(); let i=0,b=1e99; xs.forEach((x,j)=>{const d=Math.abs(x-tt); if(d<b){b=d;i=j;}}); return `<circle class="mk ${k.cls}" cx="${X(tt).toFixed(1)}" cy="${(Y(ys[i])-10).toFixed(1)}" r="5"><title>${esc(k.date+'  '+k.label)}</title></circle>`; }).join('');
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="price chart">
${yt.map(v=>`<line class="grid" x1="${m.l}" x2="${m.l+iw}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="ax" x="${m.l+iw+6}" y="${(Y(v)+4).toFixed(1)}">${fmt(v,v<10?2:0)}</text>`).join('')}
${px.map((r,i)=>`<rect class="vol" x="${(X(xs[i])-bw/2).toFixed(1)}" y="${VY(r.volume||0).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-m.b-VY(r.volume||0)).toFixed(1)}"/>`).join('')}
${months.filter((_,i)=>i%step===0).map(tt=>`<text class="ax" text-anchor="middle" x="${X(tt).toFixed(1)}" y="${H-8}">${String(new Date(tt).getFullYear()).slice(2)}/${String(new Date(tt).getMonth()+1).padStart(2,'0')}</text>`).join('')}
<path class="line" d="${pth}"/>${mk}</svg>
<div class="legend"><span><i style="background:var(--down)"></i>${t('内部人卖出')}</span><span><i style="background:var(--up)"></i>${t('内部人买入')}</span><span><i style="background:var(--s2)"></i>${t('解禁节点')}</span><span><i style="background:var(--ink)"></i>IPO</span><span>${t('灰柱 = 成交量')}</span></div></figure>`;
}

function render(tk, L){
  const I=makeI18n(L); const {t,bi,F,money,insType,status,en,punct}=I; const sub=x=>en?'':`<span class="en">${x}</span>`;
  const J=JSON.parse(fs.readFileSync(path.join(ROOT,'股票',tk+'.json'),'utf8'));
  const mdZh=fs.existsSync(path.join(ROOT,'股票',tk+'.md'))? fs.readFileSync(path.join(ROOT,'股票',tk+'.md'),'utf8') : '';
  const mdEn=fs.existsSync(path.join(ROOT,'股票',tk+'.en.md'))? fs.readFileSync(path.join(ROOT,'股票',tk+'.en.md'),'utf8') : '';
  const md = en ? (mdEn||mdZh) : mdZh; const N = (en && mdEn) ? SEC.en : SEC.zh; const thesisFallback = en && !mdEn && !!mdZh;
  const A=fs.existsSync(path.join(ROOT,'data/stocks',tk+'.json'))? JSON.parse(fs.readFileSync(path.join(ROOT,'data/stocks',tk+'.json'),'utf8')) : {px:[]};
  const px=A.px||[]; const last=px.at(-1), prev=px.at(-2);
  const ipoPx=J.ipo?.price; const chg=(a,b)=>a&&b? (a/b-1)*100 : null;
  const today=new Date().toISOString().slice(0,10);
  const totalSh=J.shares?.total_common_est || ((J.shares?.class_a||0)+(J.shares?.class_b||0)) || J.shares?.class_a_post_ipo_est || null;
  const mcap=last&&totalSh? last.close*totalSh : null; const fdv=last&&J.shares?.fully_diluted_est? last.close*J.shares.fully_diluted_est : null;
  const avgVol=px.length>30? px.slice(-30).reduce((s,r)=>s+(r.volume||0),0)/30 : null;
  const upcomingLock=(J.lockup?.schedule||[]).filter(s=>s.date>=today);
  const next90=upcomingLock.filter(s=>s.date<=new Date(Date.now()+90*864e5).toISOString().slice(0,10)).reduce((s,x)=>s+(x.shares_max||0),0);
  const name = en ? J.name : J.name_zh; const sh=t('股');
  const kpis=[
    [t('最新收盘'), last? '$'+fmt(last.close,2) : '—', last? `${last.date} · ${t('日')} ${chg(last.close,prev?.close)>=0?'+':''}${fmt(chg(last.close,prev?.close),2)}%` : ''],
    [t('较发行价'), last&&ipoPx? (chg(last.close,ipoPx)>=0?'+':'')+fmt(chg(last.close,ipoPx),1)+'%' : '—', ipoPx? `${t('发行价')} $${ipoPx} · ${J.ipo.first_trade||''}` : ''],
    [t('市值 / 完全稀释'), mcap? '$'+big(mcap) : '—', fdv? `${t('完全稀释')} $${big(fdv)}` : (totalSh? `${t('股本')} ${big(totalSh)} ${sh}` : '')],
    [t('未来 90 天最多可解锁'), next90? big(next90)+' '+sh : (J.lockup?.schedule?.length? '0' : '—'), (next90&&totalSh)? `${t('占总股本')} ${fmt(next90/totalSh*100,1)}%${avgVol?` · ${t('约')} ${fmt(next90/avgVol,0)} ${t('个日均成交量')}`:''}` : esc(F(J.lockup,'source')||'')],
  ];
  const markers=[ ...(J.insiders||[]).filter(i=>/^S|^144/.test(i.type)).map(i=>({date:i.date, cls:'sell', label:`${F(i,'who')} ${insType(i.type)} ${fmt(i.shares)} ${sh}`})), ...(J.insiders||[]).filter(i=>/^P/.test(i.type)).map(i=>({date:i.date, cls:'buy', label:`${F(i,'who')} ${t('买入')} ${fmt(i.shares)} ${sh}`})), ...(J.lockup?.schedule||[]).map(s=>({date:s.date, cls:'lock', label:F(s,'label')})), ...(J.ipo?.first_trade? [{date:J.ipo.first_trade, cls:'ipo', label:t('IPO 首日')}] : []) ];
  const events=[...(J.events||[])].sort((a,b)=>a.date<b.date?-1:1);
  const fhIns=A.finnhub?.insiders?.data||[]; const avIns=(A.av_insiders||[]).filter(i=>!(J.insiders||[]).some(m=>m.date===i.transaction_date&&Math.round(+i.shares)===m.shares));
  const lockRows=(J.lockup?.schedule||[]).map(s=>`<tr><td>${s.date}</td><td>${esc(F(s,'label'))}</td><td class="num">${s.shares_max? big(s.shares_max):'—'}</td><td class="num">${(s.shares_max&&totalSh)? fmt(s.shares_max/totalSh*100,1)+'%':'—'}</td><td><span class="badge ${s.status==='已发生'?'done':s.est?'est':''}">${s.est?t('预计'):status(s.status)}</span></td></tr>`).join('');
  const cohortRows=(J.lockup?.cohorts||[]).map(c=>`<tr><td>${esc(F(c,'name'))}</td><td>${esc(F(c,'base'))}</td><td>${esc(F(c,'early'))}</td></tr>`).join('');
  const insRows=(J.insiders||[]).slice().sort((a,b)=>a.date<b.date?1:-1).map(i=>`<tr><td>${i.date}</td><td>${esc(F(i,'who'))}</td><td class="${/^S|144/.test(i.type)?'down':/^P/.test(i.type)?'up':''}">${esc(insType(i.type))}</td><td class="num">${fmt(i.shares)}</td><td class="num">${i.price!=null?'$'+fmt(i.price,2):'—'}</td><td class="num">${i.after!=null?fmt(i.after):'—'}</td><td><a href="${i.src}">${t('原文')}</a>${F(i,'note')?`<div class="note" style="margin:2px 0 0">${esc(F(i,'note'))}</div>`:''}</td></tr>`).join('');
  const fhRows=fhIns.slice(0,40).map(i=>`<tr><td>${i.transactionDate}</td><td>${esc(i.name)}</td><td class="${i.transactionCode==='S'?'down':i.transactionCode==='P'?'up':''}">${i.transactionCode}</td><td class="num">${fmt(Math.abs(i.change))}</td><td class="num">${i.transactionPrice?'$'+fmt(i.transactionPrice,2):'—'}</td><td class="num">${fmt(i.share)}</td><td>Finnhub · ${t('申报')} ${i.filingDate}</td></tr>`).join('');
  const filRows=(J.filings||[]).map(f=>`<tr><td style="white-space:nowrap">${f.date}</td><td><b>${esc(f.form)}</b></td><td>${esc(F(f,'desc'))}</td><td><a href="${f.url}">EDGAR</a></td></tr>`).join('');
  const fin=J.financials||{}; const mixKeys=en&&fin.revenue_mix_2026q3_en? fin.revenue_mix_2026q3_en : fin.revenue_mix_2026q3;
  const finTable = fin.revenue? `<table><thead><tr><th>${t('期间')}</th><th class="num">${t('收入')}</th><th class="num">${t('净利润')}</th></tr></thead><tbody>${fin.revenue.map(r=>{const n=(fin.net_income||[]).find(x=>x.period===r.period); return `<tr><td>${r.period}</td><td class="num">${money(r.usd)}</td><td class="num ${n?(n.usd<0?'down':'up'):''}">${n? money(n.usd):'—'}</td></tr>`;}).join('')}</tbody></table>${mixKeys?`<p class="note">${t('最近一季收入结构：')}${Object.entries(mixKeys).map(([k,v])=>`${k} ${money(v)}`).join(en?', ':'，')}${en?'.':'。'}</p>`:''}${fin.cash?`<p class="note">${t('现金：')}${fin.cash.map(c=>`${c.period} ${money(c.usd)}`).join(en?'; ':'；')}${en?'. ':'。'}${esc(F(fin,'debt_note')||'')}</p>`:''}${F(fin,'note')?`<p class="note">${esc(F(fin,'note'))}</p>`:''}` : `<p class="note">${esc(F(fin,'note')||t('财务数据待抓取'))}${fin.revenue_9m_2026_usd?`<br>${t('媒体引用招股书：2026 年前九个月收入')} ${money(fin.revenue_9m_2026_usd)}（${esc(F(fin,'revenue_growth')||'')}），${t('净亏损')} ${money(Math.abs(fin.net_loss_9m_2026_usd))}；${t('10 月底收入运行率')} ${money(fin.run_rate_oct_2026_usd)}。${esc(F(fin,'ownership')||'')} <a href="${fin.source}">${t('来源')}</a>`:''}</p>`;
  const one=sec(md,N.one), contro=lines(sec(md,N.debates)), conds=lines(sec(md,N.conds)).map(l=>l.split('|').map(s=>s.trim())), srcs=lines(sec(md,N.srcs)), vids=lines(sec(md,N.vids));
  const ipo=J.ipo||{};
  const up = en ? '../../../' : '../../'; // to site root
  const langHref = en ? `${up}stocks/${tk.toLowerCase()}/index.html` : `${up}en/stocks/${tk.toLowerCase()}/index.html`;
  const langLink = `<a class="lang" href="${langHref}" onclick="try{localStorage.setItem('lang','${en?'zh':'en'}')}catch(e){}">${en?'中文':'EN'}</a>`;
  const langScript = `<script>(function(){try{var p=localStorage.getItem('lang');var L=document.documentElement.lang;var want=p||(((navigator.language||'').toLowerCase().indexOf('zh')===0)?'zh':'en');if(want!==L){location.replace(${JSON.stringify(langHref)}+location.hash);}}catch(e){}})();</script>`;
  const brand = `<a class="brand" href="../../index.html">${t('资金流周报')}<small>${en?'资金流周报':'Money Flow Weekly'}</small></a>`;
  return punct(`<!doctype html><html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)} ${tk} · ${t('解禁、内部人交易与催化剂')}</title><meta name="description" content="${esc(J.name)} (${tk}) ${t('股份供应、解禁时间表、内部人交易、SEC 文件与未来事件，全部注明一手来源。')}">${langScript}${CSS}</head><body>
<header class="top"><div class="in">${brand}<nav><a href="../index.html">${t('个股档案')}</a><a href="#supply">${t('股份供应')}</a><a href="#insiders">${t('内部人')}</a><a href="#events">${t('事件')}</a><a href="#filings">${t('文件')}</a><a href="#thesis">${t('研究')}</a>${langLink}</nav></div></header>
<main>
<div class="hero"><h1>${esc(name)}<span class="t">${tk} · ${esc(J.exchange)}</span></h1><p class="sub">${(F(J,'tags')||[]).map(x=>`<span class="tag">${esc(x)}</span>`).join('')} ${esc(F(J,'sector'))} · CIK ${J.cik} · ${t('事实更新')} ${J.updated} · ${t('价格更新')} ${last?.date||'—'}</p></div>
${one && !isPlaceholder(one)? `<p class="lead">${esc(one)}</p>` : `<p class="lead" style="color:var(--muted)">${esc(one.replace(/^[（(]|[）)]$/g,''))}</p>`}
${thesisFallback? `<p class="note">${t('本期作者评论暂只有中文；英文版待补。')}</p>`:''}
<div class="kpis">${kpis.map(([k,v,s])=>`<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('')}</div>
<section class="card"><h3>${t('股价与事件 · 近两年')} <span class="note" style="display:inline">${t('daily close · 标记可悬停')}</span></h3>${priceChart(px,markers,I)}<p class="note">${t('价格来自')} ${esc(A.px_source||t('（待配置 Alpha Vantage key）'))}${t('，日线收盘，仅作展示；事件标记来自下方 SEC 文件。')}</p></section>

<h2 id="supply"><span class="no">01</span>${t('股份供应与解禁')}${sub('Share supply &amp; lock-ups')}</h2>
<div class="grid2">
<section class="card"><h3>${t('IPO 与股本')}</h3><table><tbody>
${ipo.price?`<tr><td>${t('发行价 / 首日')}</td><td class="num">$${ipo.price} · ${ipo.first_trade||''}${ipo.day1_close?` · ${t('首日收')} $${ipo.day1_close}`:''}</td></tr>`:''}
${ipo.shares_company?`<tr><td>${t('公司新发 / 老股')}</td><td class="num">${big(ipo.shares_company)} / ${big(ipo.shares_selling||0)}${en?'':' 股'}${ipo.greenshoe?`（${t('含超额')} ${big(ipo.greenshoe)}${ipo.greenshoe_exercised?t('，已全额行使'):''}）`:''}</td></tr>`:''}
${ipo.gross_proceeds_usd?`<tr><td>${t('募资总额')}</td><td class="num">$${big(ipo.gross_proceeds_usd)}</td></tr>`:''}
${ipo.private_placement?`<tr><td>${t('同步私募')}</td><td class="num">${big(ipo.private_placement.shares)} ${esc(F(ipo.private_placement,'class'))} · $${big(ipo.private_placement.usd)}<div class="note">${ipo.private_placement.buyers.join(en?', ':'、')} · ${esc(F(ipo.private_placement,'lockup'))}</div></td></tr>`:''}
${J.shares?.class_a_post_ipo_est?`<tr><td>${t('A 类（估）')}</td><td class="num">${big(J.shares.class_a_post_ipo_est)}</td></tr>`:''}${J.shares?.class_n_est?`<tr><td>${t('N 类（估）')}</td><td class="num">${big(J.shares.class_n_est)}</td></tr>`:''}${J.shares?.class_a?`<tr><td>${t('A 类 / B 类')}</td><td class="num">${big(J.shares.class_a)} / ${big(J.shares.class_b)}<div class="note">${esc(F(J.shares,'as_of')||'')}</div></td></tr>`:''}
${totalSh?`<tr><td>${t('总股本（估）')}</td><td class="num">${big(totalSh)}</td></tr>`:''}${J.shares?.fully_diluted_est?`<tr><td>${t('完全稀释（估）')}</td><td class="num">${big(J.shares.fully_diluted_est)}</td></tr>`:''}
${J.shares?.options_outstanding?`<tr><td>${t('期权 / RSU 在外')}</td><td class="num">${big(J.shares.options_outstanding)}（${t('行权价')} $${J.shares.options_waep}） / ${J.shares.rsu_outstanding?big(J.shares.rsu_outstanding):'—'}</td></tr>`:''}
${J.shares?.notes_convertible_class_n?`<tr><td>${t('可转债可转 N 类')}</td><td class="num">${big(J.shares.notes_convertible_class_n)}</td></tr>`:''}
</tbody></table>${F(J.shares,'note')?`<p class="note">${esc(F(J.shares,'note'))}</p>`:''}<p class="note">${t('控制权：')}${esc(F(J,'control')||'')}</p></section>
<section class="card"><h3>${t('锁定协议：谁、锁多久、何时早释放')}</h3>${cohortRows? `<table><thead><tr><th>${t('持有人类别')}</th><th>${t('基础到期')}</th><th>${t('早释放')}</th></tr></thead><tbody>${cohortRows}</tbody></table>` : ''}<p class="note">${esc(F(J.lockup,'source')||'')}${J.lockup?.source_url?` <a href="${J.lockup.source_url}">${t('原文')}</a>`:''}${F(J.lockup,'schedule_note')&&!lockRows?`<br>${esc(F(J.lockup,'schedule_note'))}`:''}</p></section>
</div>
${lockRows? `<section class="card"><h3>${t('解禁时间表')} <span class="note" style="display:inline">${t('上限口径（"最多可转让"），不等于实际卖出')}</span></h3><table><thead><tr><th>${t('日期')}</th><th>${t('节点')}</th><th class="num">${t('最多股数')}</th><th class="num">${t('占总股本')}</th><th>${t('状态')}</th></tr></thead><tbody>${lockRows}</tbody></table><p class="note">${esc(F(J.lockup,'schedule_note')||'')} <a href="${J.lockup.schedule_source||'#'}">${t('来源')}</a></p></section>` : ''}

<h2 id="insiders"><span class="no">02</span>${t('内部人：实际交易')}<span class="en">Form 4 / Form 144</span></h2>
<section class="card"><table><thead><tr><th>${t('交易日')}</th><th>${t('人')}</th><th>${t('类型')}</th><th class="num">${t('股数')}</th><th class="num">${t('价格')}</th><th class="num">${t('交易后持有')}</th><th>${t('来源')}</th></tr></thead><tbody>${insRows}${avIns.slice(0,40).map(i=>`<tr><td>${i.transaction_date}</td><td>${esc(i.executive)}<div class="note" style="margin:0">${esc(i.executive_title||'')}</div></td><td class="${i.acquisition_or_disposal==='D'?'down':'up'}">${i.acquisition_or_disposal==='D'?t('处置'):t('取得')}</td><td class="num">${fmt(+i.shares)}</td><td class="num">${+i.share_price?'$'+fmt(+i.share_price,2):'—'}</td><td class="num">—</td><td>Alpha Vantage</td></tr>`).join('')}${fhRows}</tbody></table>
<p class="note">${t('类型代码：S 公开卖出 · P 公开买入 · M 行权 · F 代扣税（不是卖给市场）· A 授予 · G 赠与 · J 其他 · 144 为拟出售申报（不是已卖出）。这几类不能相加当"抛压"。')}${J.form144_count_since_oct?` ${t('10 月以来 Form 144 申报')} ${J.form144_count_since_oct} ${t('份。')}`:''}${F(J,'insiders_note')?` ${esc(F(J,'insiders_note'))}`:''}</p></section>

<h2 id="events"><span class="no">03</span>${t('接下来会发生什么')}${sub('Catalyst calendar')}</h2>
<section class="card"><ul class="tl">${events.map(e=>`<li><span class="d">${e.date}</span><span><b>${esc(F(e,'what'))}</b> <span class="badge ${e.status==='预计'?'est':''}">${esc(status(e.status))}</span>${F(e,'why')?`<div class="w">${esc(F(e,'why'))}</div>`:''}</span></li>`).join('')}</ul><p class="note">${t('"预计"的日期按历史节奏推算，以公司公告为准。财报后两个交易日是多数锁定协议的触发点。')}</p></section>

<h2 id="filings"><span class="no">04</span>${t('SEC 文件与财务')}${sub('Filings &amp; fundamentals')}</h2>
<div class="grid2">
<section class="card"><h3>${t('关键文件')}</h3><table><tbody>${filRows}</tbody></table><p class="note">${t('全部文件：')}<a href="https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${J.cik}&owner=include&count=100">${t('EDGAR 公司页')}</a> · <a href="https://www.sec.gov/cgi-bin/own-disp?action=getissuer&CIK=${J.cik}">${t('内部人页')}</a></p></section>
<section class="card"><h3>${t('财务')}</h3>${finTable}${fin.source?`<p class="note">${t('来源：')}<a href="${fin.source}">${fin.source.includes('sec.gov')?'SEC XBRL':t('见链接')}</a></p>`:''}</section>
</div>

<h2 id="thesis"><span class="no">05</span>${t('研究与判断')}${sub('Thesis, conditions, sources')}</h2>
<div class="grid2">
<section class="card"><h3>${t('三个争议')}</h3>${contro.length?`<ol style="margin:0;padding-left:20px">${contro.map(c=>`<li style="margin:6px 0">${esc(c)}</li>`).join('')}</ol>`:`<p class="note">${t('待写')}</p>`}</section>
<section class="card"><h3>${t('什么情况下我会改判断')}</h3><table><tbody>${conds.map(([c,e])=>`<tr><td>${esc(c)}</td><td style="color:var(--ink2)">${esc(e||'')}</td></tr>`).join('')}</tbody></table></section>
</div>
<section class="card"><h3>${t('来源清单')}</h3><ul style="margin:0;padding-left:20px">${srcs.map(s=>`<li class="note" style="margin:3px 0">${linkify(s)}</li>`).join('')}</ul></section>
${vids.filter(v=>!isPlaceholder(v)).length?`<section class="card"><h3>${t('相关视频与研究')}</h3><ul style="margin:0;padding-left:20px">${vids.filter(v=>!isPlaceholder(v)).map(v=>`<li>${linkify(v)}</li>`).join('')}</ul></section>`:''}
<footer>${t('本页为研究记录，不构成投资建议。事实部分以 SEC EDGAR 一手文件为准，估算口径已逐项标注；"最多可解锁"是协议上限，不等于实际卖出。生成')} ${new Date().toISOString().slice(0,16).replace('T',' ')} UTC · <a href="${SITE}${en?'en/':''}">${t('资金流周报')}</a>${(F(J,'competitors_watch')||[]).length?` · ${t('对照工具：')}${F(J,'competitors_watch').map(esc).join(en?', ':'，')}`:''}</footer>
</main></body></html>`);
}

for(const L of ['zh','en']){
  const I=makeI18n(L); const {t,en}=I; const base = en ? path.join(ROOT,'site/en/stocks') : path.join(ROOT,'site/stocks'); fs.mkdirSync(base,{recursive:true});
  const cards=[];
  for(const tk of tickers){ const dir=path.join(base,tk.toLowerCase()); fs.mkdirSync(dir,{recursive:true}); fs.writeFileSync(path.join(dir,'index.html'), render(tk,L));
    const J=JSON.parse(fs.readFileSync(path.join(ROOT,'股票',tk+'.json'),'utf8')); const A=fs.existsSync(path.join(ROOT,'data/stocks',tk+'.json'))? JSON.parse(fs.readFileSync(path.join(ROOT,'data/stocks',tk+'.json'),'utf8')):{px:[]}; const last=(A.px||[]).at(-1);
    const nextEv=(J.events||[]).filter(e=>e.date>=new Date().toISOString().slice(0,10)).sort((a,b)=>a.date<b.date?-1:1)[0];
    cards.push(`<section class="card list"><h3><a href="${tk.toLowerCase()}/index.html">${esc(en?J.name:J.name_zh)} <span style="color:var(--muted);font-weight:500">${tk}</span></a></h3><p style="margin:4px 0;color:var(--ink2)">${(I.F(J,'tags')||[]).map(x=>`<span class="tag">${esc(x)}</span>`).join('')}</p><p style="margin:6px 0 0">${last?`${t('最新')} $${fmt(last.close,2)}（${last.date}）`:''}${J.ipo?.price&&last?` · ${t('较发行价')} ${((last.close/J.ipo.price-1)*100).toFixed(0)}%`:''}</p>${nextEv?`<p class="note">${t('下一个节点：')}${nextEv.date} ${esc(I.F(nextEv,'what'))}</p>`:''}</section>`);
    console.log('[stocks]', path.relative(ROOT,path.join(dir,'index.html'))); }
  const langHref = en ? '../../stocks/index.html' : '../en/stocks/index.html';
  const langLink = `<a class="lang" href="${langHref}" onclick="try{localStorage.setItem('lang','${en?'zh':'en'}')}catch(e){}">${en?'中文':'EN'}</a>`;
  const langScript = `<script>(function(){try{var p=localStorage.getItem('lang');var L=document.documentElement.lang;var want=p||(((navigator.language||'').toLowerCase().indexOf('zh')===0)?'zh':'en');if(want!==L){location.replace(${JSON.stringify(langHref)});}}catch(e){}})();</script>`;
  fs.writeFileSync(path.join(base,'index.html'), `<!doctype html><html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t('个股档案')} · ${t('解禁、内部人交易与催化剂')}</title>${langScript}${CSS}</head><body>
<header class="top"><div class="in"><a class="brand" href="../index.html">${t('资金流周报')}<small>${en?'资金流周报':'Money Flow Weekly'}</small></a><nav><a href="../index.html">${t('宏观周报')}</a>${langLink}</nav></div></header><main>
<div class="hero"><h1>${t('个股档案')}${en?'':'<span class="t">Stocks</span>'}</h1><p class="sub">${t('投资一家公司之前该知道的：接下来 90 天有什么、有多少股票可能被卖出、谁在卖、原始文件在哪。全部一手来源。')}</p></div>
<div class="grid2">${cards.join('')}</div>
<footer>${t('研究记录，不构成投资建议。')}</footer></main></body></html>`);
  console.log('[stocks]', path.relative(ROOT,path.join(base,'index.html')));
}
