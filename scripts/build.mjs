// data/series.json + 周报/当期.md → site/index.html; 周报/归档/*.md → site/issues/*.html （纯静态，内联 SVG，无外部依赖）
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(ROOT,'data/series.json'),'utf8'));
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
function render(md, S, asOf, archiveHtml){
const title = (md.match(/^# (.+)$/m)||[,'资金流周报'])[1];
const sec = name => { const m = md.match(new RegExp(`## ${name}\\n([\\s\\S]*?)(?=\\n## |$)`)); return m? m[1].trim() : ''; };
const fmt = (v,d=0) => v==null||isNaN(v) ? '—' : v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const signed = (v,d=0) => v==null||isNaN(v) ? '—' : (v>0?'+':'')+fmt(v,d);
const last = a => a[a.length-1];
const since = (arr, days) => { const cut = new Date(new Date(asOf).getTime()-days*864e5).toISOString().slice(0,10); return arr.filter(r=>r.date>=cut); };

// ---------- SVG line chart (single series, one axis, hover crosshair) ----------
let cid=0;
function lineChart(rows, {unit='', d=0, id, W=720}={}){
  if(!rows||rows.length<6) return `<div class="empty">数据累积中，满 6 期后出图 · accumulating (${rows?rows.length:0}/6)</div>`;
  id = id||('c'+(++cid)); const H=240,m={t:16,r:72,b:28,l:8}; const iw=W-m.l-m.r, ih=H-m.t-m.b;
  const xs=rows.map(r=>new Date(r.date).getTime()), ys=rows.map(r=>r.value);
  const x0=Math.min(...xs), x1=Math.max(...xs); let y0=Math.min(...ys), y1=Math.max(...ys); if(y0===y1){y0-=1;y1+=1;} const pad=(y1-y0)*0.08; const nonneg=Math.min(...ys)>=0; y0-=pad; y1+=pad; if(nonneg&&y0<0) y0=0;
  const X=t=>m.l+(t-x0)/(x1-x0)*iw, Y=v=>m.t+(1-(v-y0)/(y1-y0))*ih;
  const ticks=4, yt=[...Array(ticks+1)].map((_,i)=>y0+(y1-y0)*i/ticks);
  const months=[]; for(let dt=new Date(x0); dt.getTime()<=x1; dt.setMonth(dt.getMonth()+1)){ const t=new Date(dt.getFullYear(),dt.getMonth(),1).getTime(); if(t>=x0) months.push(t); }
  const step = months.length>8 ? Math.ceil(months.length/8) : 1;
  const path = rows.map((r,i)=>(i?'L':'M')+X(xs[i]).toFixed(1)+' '+Y(r.value).toFixed(1)).join(' ');
  const lp=last(rows);
  return `<figure class="chart" data-id="${id}">
<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="line chart">
${yt.map(v=>`<line class="grid" x1="${m.l}" x2="${m.l+iw}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="ax" x="${m.l+iw+6}" y="${(Y(v)+4).toFixed(1)}">${fmt(v,d)}</text>`).join('')}
${months.filter((_,i)=>i%step===0).map(t=>`<text class="ax" text-anchor="middle" x="${X(t).toFixed(1)}" y="${H-8}">${new Date(t).getFullYear().toString().slice(2)}/${String(new Date(t).getMonth()+1).padStart(2,'0')}</text>`).join('')}
<path class="line" d="${path}"/>
<circle class="dot" cx="${X(lp.date?new Date(lp.date).getTime():0).toFixed(1)}" cy="${Y(lp.value).toFixed(1)}" r="4"/>
<g class="hover" style="display:none"><line class="xh" y1="${m.t}" y2="${m.t+ih}"/><circle class="hdot" r="5"/></g>
</svg><div class="tip" style="display:none"></div>
<script type="application/json">${JSON.stringify({x:xs,y:ys,dates:rows.map(r=>r.date),m,W,H,x0,x1,y0,y1,unit,d})}</script>
</figure>`;
}
// ---------- SVG diverging bar chart (daily ETF flows) ----------
function barChart(rows,{d=1,id}={}){
  if(!rows||!rows.length) return `<div class="empty">待录入 · manual CSV</div>`;
  id=id||('c'+(++cid)); const W=720,H=220,m={t:16,r:72,b:28,l:8}; const iw=W-m.l-m.r, ih=H-m.t-m.b;
  const ys=rows.map(r=>r.value); const amax=Math.max(1e-9,...ys.map(Math.abs)); const y0=-amax*1.1,y1=amax*1.1;
  const Y=v=>m.t+(1-(v-y0)/(y1-y0))*ih; const slot=Math.min(44, iw/rows.length); const bw=Math.max(2,slot-2);
  return `<figure class="chart bar" data-id="${id}"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="bar chart">
<line class="grid" x1="${m.l}" x2="${m.l+iw}" y1="${Y(0)}" y2="${Y(0)}"/>
${[y1*0.9,0,y0*0.9].map(v=>`<text class="ax" x="${m.l+iw+6}" y="${(Y(v)+4).toFixed(1)}">${signed(v,d)}</text>`).join('')}
${rows.map((r,i)=>{const x=m.l+i*slot+1; const y=Y(Math.max(0,r.value)); const h=Math.abs(Y(r.value)-Y(0)); return `<rect class="${r.value>=0?'pos':'neg'}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1,h).toFixed(1)}" rx="2"><title>${r.date}  ${signed(r.value,d)}</title></rect>`;}).join('')}
${rows.filter((_,i)=>i%Math.ceil(rows.length/8)===0).map((r,i,a)=>`<text class="ax" text-anchor="middle" x="${(m.l+rows.indexOf(r)*slot+bw/2).toFixed(1)}" y="${H-8}">${r.date.slice(5)}</text>`).join('')}
</svg></figure>`;
}
// ---------- weekly table rows ----------
const fedRows=S.fed?.data||[], nl=S.netliq?.data||[];
const RESV=Object.fromEntries((S.reserves?.data||[]).map(r=>[r.date,r.value])); const enrich=w=>w&&{...w,res:RESV[w.date]};
const w1=enrich(last(nl)), w0=enrich(nl[nl.length-2]);
const liqTable = w1 ? `<table><thead><tr><th>指标 <span class="en">Indicator</span></th><th>${w0?.date||'—'}</th><th>${w1.date}</th><th>一周变化 <span class="en">Δ</span></th></tr></thead><tbody>
${[['美联储总资产','Fed total assets','fed'],['财政部账户 TGA','Treasury General Account','tga'],['隔夜逆回购 RRP','ON RRP','rrp'],['银行准备金余额','Reserve balances','res'],['简化净流动性','Net liquidity proxy','value']].map(([zh,en,k])=>{const a=w0?.[k], b=w1[k]; const dlt=(a!=null)?b-a:null; const cls=k==='value'?' class="key"':''; return `<tr${cls}><td>${zh} <span class="en">${en}</span></td><td class="num">${fmt(a,2)}</td><td class="num">${fmt(b,2)}</td><td class="num ${dlt>0?'up':dlt<0?'down':''}">${signed(dlt,2)}</td></tr>`;}).join('')}
</tbody></table><p class="note">单位：亿美元。周三对周三。来源：美联储 H.4.1、美国财政部 DTS、纽约联储。</p>` : '<div class="empty">本周数据待抓取</div>';
// ETF weekly sums (Mon-Sun ISO week)
const etf=S.etf?.data||[]; const wk=r=>{const dt=new Date(r.date+'T00:00:00Z'); const day=(dt.getUTCDay()+6)%7; dt.setUTCDate(dt.getUTCDate()-day); return dt.toISOString().slice(0,10);};
const weeks={}; for(const r of etf){ (weeks[wk(r)] ??= []).push(r); } const wkeys=Object.keys(weeks).sort(); const wl=wkeys.at(-1), wp=wkeys.at(-2);
const sum=a=>a? a.reduce((s,r)=>s+r.value,0):null;
const etfTable = wl ? `<table><thead><tr><th>日期 <span class="en">Date</span></th><th>净流入 <span class="en">Net flow</span></th></tr></thead><tbody>
${weeks[wl].map(r=>`<tr><td>${r.date}</td><td class="num ${r.value>0?'up':r.value<0?'down':''}">${signed(r.value,2)}</td></tr>`).join('')}
<tr class="key"><td>本周合计 <span class="en">This week</span></td><td class="num ${sum(weeks[wl])>0?'up':'down'}">${signed(sum(weeks[wl]),2)}</td></tr>
<tr><td>上周合计 <span class="en">Last week</span></td><td class="num">${signed(sum(weeks[wp]),2)}</td></tr></tbody></table><p class="note">单位：亿美元。来源：Farside Investors，日度加总，手工录入。</p>` : '<div class="empty">待录入</div>';
const st=S.stable?.data||[]; const st1=last(st), st7=st[st.length-8];
const stLine = st1 ? `<p class="kpi"><b>${fmt(st1.value,0)}</b> 亿美元 <span class="en">USD stablecoin supply</span> · 一周 ${signed(st1.value-(st7?.value),0)} · ${st1.date}</p>` : '';
const gd=S.gold?.data||[]; const g1=last(gd), g7=gd[gd.length-6];
const gLine = g1 ? `<p class="kpi"><b>${fmt(g1.value,1)}</b> 吨 <span class="en">GLD tonnes</span> · 五个交易日 ${signed(g1.value-(g7?.value),1)} · ${g1.date}</p>` : '';
const tg=S.tga?.data||[], rp=S.rrp?.data||[];
// ---------- 新增指标 KPI ----------
const g=k=>S[k]?.data||[]; const kv=(k)=>last(g(k)); const back=(k,n)=>{const a=g(k); return a[a.length-1-n];};
const chgN=(k,n)=>{const a=kv(k),b=back(k,n); return (a&&b)? a.value-b.value : null;};
const kpi=(label,val,unit,sub,en)=>`<p class="kpi"><b>${val}</b> ${unit} <span class="en">${en||''}</span>${sub?` · ${sub}`:''}</p>`;
const sp=kv('repo_spread'), srf1=kv('srf'); const srfMax=Math.max(0,...since(g('srf'),30).map(r=>r.value));
const spLine = sp? kpi('', signed(sp.value,0), 'bp', `SOFR ${sp.sofr}% − IORB ${sp.iorb}% · ${sp.date}${srf1?` · SRF 近 30 日最高用量 ${fmt(srfMax,0)} 亿`:''}`, 'SOFR − IORB') : '';
const r10=kv('real10y'), y2=kv('rate_exp'), dx=kv('usd'), rsv=kv('reserves');
const realLine = r10? kpi('', fmt(r10.value,2), '%', `一个月 ${signed(chgN('real10y',21),2)} 个百分点 · ${r10.date}`, '10y real yield') : '';
const expLine  = y2? kpi('', signed(y2.value,0), 'bp', `2 年期 ${y2.y2}% − 联邦基金 ${y2.effr}% · 负值 = 市场在定价降息 · ${y2.date}`, '2y − EFFR') : '';
const usdLine  = dx? kpi('', fmt(dx.value,2), '', `一个月 ${signed(chgN('usd',21),2)} · ${dx.date}`, 'broad dollar index') : '';
const resLine  = rsv? kpi('', fmt(rsv.value,0), '亿美元', `四周 ${signed(chgN('reserves',4),0)} · ${rsv.date}`, 'reserve balances') : '';
const bp=kv('btc_px'), mv=kv('mvrv'), cb=kv('cot_btc'), cg=kv('cot_gold'), gp=kv('gold_px'), cng=kv('cn_gold');
const btcLine = bp? kpi('', fmt(bp.value,0), '美元', `一周 ${signed(chgN('btc_px',7)/ (back('btc_px',7)?.value||1)*100,1)}% · ${bp.date}`, 'BTC price') : '';
const mvLine  = mv? kpi('', fmt(mv.value,2), '', `${mv.value<1?'低于 1：市场整体持仓亏损（历史上接近底部区域）':mv.value>3?'高于 3：历史上接近顶部区域':'1–3：中间区域'} · ${mv.date}`, 'MVRV') : '';
const cbLine  = cb? kpi('', signed(cb.value,0), '张', `未平仓 ${fmt(cb.oi,0)} 张 · 一周 ${signed(chgN('cot_btc',1),0)} · 持仓日 ${cb.date}`, 'CME BTC non-commercial net') : '';
const cgLine  = cg? kpi('', signed(cg.value,0), '张', `未平仓 ${fmt(cg.oi,0)} 张 · 一周 ${signed(chgN('cot_gold',1),0)} · 持仓日 ${cg.date}`, 'COMEX gold non-commercial net') : '';
const gpLine  = gp? kpi('', fmt(gp.value,0), '美元/盎司', `一周 ${signed(chgN('gold_px',5)/(back('gold_px',5)?.value||1)*100,1)}% · ${gp.date}`, 'gold (GLD-implied)') : '';
const cnLine  = cng? kpi('', fmt(cng.value,0), '吨', `上月 ${signed(chgN('cn_gold',1),1)} 吨 · ${cng.date}`, 'China official gold') : '';
// ---------- 四盏灯 (规则写死, 不靠感觉) ----------
const lights=[]; {
  const d4=chgN('reserves',4) ?? chgN('netliq',4); let st='中性', why=d4!=null?`${S.reserves?.data?.length>4?'准备金':'净流动性'}四周 ${signed(d4,0)} 亿`:'数据不足';
  if(d4!=null) st= d4>=500?'宽松':d4<=-500?'收紧':'中性'; if(sp && sp.value>=10){ st='收紧'; why+=`；SOFR−IORB ${signed(sp.value,0)}bp`; }
  lights.push({zh:'美元流动性',en:'USD liquidity',st,why,rule:'准备金四周变化 ≥ +500 亿为宽松、≤ −500 亿为收紧；SOFR−IORB ≥ 10bp 直接判收紧'});
  const ew=wl? sum(weeks[wl]) : null; const s4=chgN('stable',28); let b='中性', bw=[];
  if(ew!=null) bw.push(`ETF 本周 ${signed(ew,1)} 亿`); if(s4!=null) bw.push(`稳定币四周 ${signed(s4,0)} 亿`);
  if(ew!=null&&s4!=null) b= (ew>0&&s4>0)?'流入':(ew<=0&&s4<=0)?'流出':'中性'; else if(ew!=null) b= ew>0?'流入':'流出';
  lights.push({zh:'比特币资金',en:'Bitcoin flows',st:b,why:bw.join('；')||'数据不足',rule:'ETF 本周净流入与稳定币四周变化同为正为流入、同为非正为流出，否则中性'});
  const sp4=s4!=null&&back('stable',28)? s4/back('stable',28).value*100 : null; const sst= sp4==null?'中性': sp4>=1?'扩张': sp4<=-1?'收缩':'中性';
  lights.push({zh:'稳定币',en:'Stablecoins',st:sst,why:sp4!=null?`四周 ${signed(sp4,1)}%（${signed(s4,0)} 亿）`:'数据不足',rule:'总供应四周变化 ≥ +1% 扩张、≤ −1% 收缩'});
  const gd20=chgN('gold',20); const gst= gd20==null?'中性': gd20>=5?'流入': gd20<=-5?'流出':'中性';
  lights.push({zh:'黄金 ETF',en:'Gold ETF',st:gst,why:gd20!=null?`GLD 20 个交易日 ${signed(gd20,1)} 吨`:'数据不足',rule:'GLD 持仓 20 个交易日变化 ≥ +5 吨流入、≤ −5 吨流出'});
}
const cls=st=>({宽松:'g',流入:'g',扩张:'g',收紧:'r',流出:'r',收缩:'r'})[st]||'y';
const lightsHtml=`<div class="lights">${lights.map(l=>`<div class="light"><span class="en">${l.en}</span><b>${l.zh}</b><span class="pill ${cls(l.st)}">${l.st}</span><div class="why">${esc(l.why)}</div><div class="rule">规则：${esc(l.rule)}</div></div>`).join('')}</div>`;
const concl=sec('结论'); const conclHtml = concl? `<p class="lead">${esc(concl)}</p>` : '';
const calRows=sec('日历').split('\n').filter(l=>l.trim().startsWith('-')).map(l=>l.replace(/^-\s*/,'').split('|').map(x=>x.trim())).filter(r=>r[0]&&!/^（/.test(r[0]));
const calHtml = calRows.length? `<section class="card"><h3>下周日历 <span class="en">Week ahead</span></h3><table><tbody>${calRows.map(([d,e,w])=>`<tr><td style="white-space:nowrap;width:120px">${esc(d)}</td><td style="text-align:left">${esc(e||'')}${w?` <span class="en">— ${esc(w)}</span>`:''}</td></tr>`).join('')}</tbody></table></section>` : '';
const condRows = sec('条件').split('\n').filter(l=>l.trim().startsWith('-')).map(l=>l.replace(/^-\s*/,'').split('|').map(s=>s.trim()));
const html = `<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>资金流周报 ${esc(title)}</title>
<style>
:root{--bg:#f9f9f7;--surface:#fcfcfb;--ink:#0b0b0b;--ink2:#52514e;--muted:#898781;--grid:#e1e0d9;--axis:#c3c2b7;--s1:#2a78d6;--s2:#eb6834;--up:#006300;--down:#b42318;--border:#e1e0d9}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0d0d0d;--surface:#1a1a19;--ink:#fff;--ink2:#c3c2b7;--muted:#898781;--grid:#2c2c2a;--axis:#383835;--s1:#3987e5;--s2:#d95926;--up:#0ca30c;--down:#e66767;--border:#2c2c2a}}
:root[data-theme=dark]{--bg:#0d0d0d;--surface:#1a1a19;--ink:#fff;--ink2:#c3c2b7;--muted:#898781;--grid:#2c2c2a;--axis:#383835;--s1:#3987e5;--s2:#d95926;--up:#0ca30c;--down:#e66767;--border:#2c2c2a}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 -apple-system,"PingFang SC","Helvetica Neue",Arial,sans-serif}
main{max-width:960px;margin:0 auto;padding:32px 16px 64px}
h1{font-size:28px;margin:0 0 4px}h1 .en{display:block;font-size:14px;color:var(--muted);font-weight:400}
h2{font-size:20px;margin:40px 0 12px;padding-top:16px;border-top:1px solid var(--border)}h2 .en{font-size:13px;color:var(--muted);font-weight:400;margin-left:8px}
h3{font-size:15px;margin:20px 0 6px;color:var(--ink2)}
.en{color:var(--muted);font-size:.85em}
section.card{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:16px 18px;margin:12px 0}
table{width:100%;border-collapse:collapse;font-size:15px}th{text-align:left;color:var(--muted);font-weight:500;border-bottom:1px solid var(--border);padding:6px 4px}td{padding:7px 4px;border-bottom:1px solid var(--grid)}
td.num,th:nth-child(n+2){text-align:right;font-variant-numeric:tabular-nums}tr.key td{font-weight:600}.up{color:var(--up)}.down{color:var(--down)}
.note{font-size:13px;color:var(--muted);margin:8px 0 0}.empty{color:var(--muted);font-size:14px;padding:24px;text-align:center;border:1px dashed var(--border);border-radius:8px}
.kpi{font-size:15px;color:var(--ink2);margin:4px 0 8px}.kpi b{font-size:22px;color:var(--ink)}
figure.chart{margin:8px 0 0;position:relative}.grid{stroke:var(--grid);stroke-width:1}.ax{fill:var(--muted);font-size:11px}.line{fill:none;stroke:var(--s1);stroke-width:2;stroke-linejoin:round}.dot{fill:var(--s1);stroke:var(--surface);stroke-width:2}
rect.pos{fill:var(--s1)}rect.neg{fill:var(--s2)}.xh{stroke:var(--axis);stroke-width:1}.hdot{fill:var(--s1);stroke:var(--surface);stroke-width:2}
.tip{position:absolute;pointer-events:none;background:var(--ink);color:var(--bg);font-size:12px;padding:4px 8px;border-radius:6px;white-space:nowrap;transform:translate(-50%,-130%)}
.judge{font-size:17px;line-height:1.75}.judge p{margin:0 0 10px}
.lead{font-size:19px;line-height:1.6;margin:16px 0 8px;font-weight:600}
.lights{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}@media(min-width:720px){.lights{grid-template-columns:repeat(4,1fr)}}
.light{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 12px}.light b{display:block;font-size:16px;margin:2px 0 6px}.light .why{font-size:13px;color:var(--ink2);margin-top:6px}.light .rule{font-size:11px;color:var(--muted);margin-top:4px;line-height:1.4}
.pill{display:inline-flex;align-items:center;gap:6px;font-weight:700;font-size:15px}.pill::before{content:"";width:10px;height:10px;border-radius:50%;background:currentColor}.g{color:var(--up)}.r{color:var(--down)}.y{color:#9a6b00}@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .y{color:#e0a82e}}
.grid2{display:grid;grid-template-columns:1fr;gap:12px;margin:12px 0}@media(min-width:900px){.grid2{grid-template-columns:1fr 1fr}}.grid2 section.card{margin:0}
.score{font-size:15px;color:var(--ink2)}.score b{font-size:20px;color:var(--ink)}
footer{margin-top:48px;font-size:13px;color:var(--muted)}footer a{color:var(--muted)}
</style></head><body><main>
<h1>资金流周报 <span style="font-weight:400;color:var(--ink2);font-size:20px">${esc(title)}</span><span class="en">Money Flow Weekly · 每周一页 · 四条资金链 · 一个可被证伪的判断</span></h1>
<p class="note">生成 ${D.generated.slice(0,16).replace('T',' ')} UTC · 数据全部来自一手来源，页脚有出处</p>
${conclHtml}${lightsHtml}${calHtml}

<h2>01 美元流动性<span class="en">USD liquidity</span></h2>
<section class="card">${liqTable}</section>
<section class="card"><h3>财政部账户 TGA · 近 12 个月 <span class="en">daily, 亿美元</span></h3>${lineChart(since(tg,365),{d:0})}</section>
<section class="card"><h3>隔夜逆回购 RRP · 近 12 个月 <span class="en">daily, 亿美元</span></h3>${lineChart(since(rp,365),{d:0})}</section>
<section class="card"><h3>简化净流动性 · 周度 <span class="en">weekly, 亿美元</span></h3>${lineChart(nl.map(r=>({date:r.date,value:r.value})),{d:0})}</section>
<div class="grid2">
<section class="card"><h3>银行准备金余额 <span class="en">weekly, 亿美元</span></h3>${resLine}${lineChart(g('reserves'),{d:0,W:480})}<p class="note">银行体系里真正能动用的钱。准备金比"净流动性代理"更直接；2019 年 9 月回购危机前就是它先告急。</p></section>
<section class="card"><h3>回购压力 SOFR − IORB · 近 12 个月 <span class="en">daily, bp</span></h3>${spLine}${lineChart(since(g('repo_spread'),365),{d:0,W:480,unit:'bp'})}<p class="note">隔夜回购利率高过准备金利率，说明银行间抵押借钱比把钱放美联储还贵，是流动性偏紧的早期信号。</p></section>
<section class="card"><h3>市场定价的利率路径 · 近 12 个月 <span class="en">2y − EFFR, bp</span></h3>${expLine}${lineChart(since(g('rate_exp'),365),{d:0,W:480,unit:'bp'})}<p class="note">用 2 年期美债替代需授权的 CME FedWatch：低于 0 越多，市场押注的降息越多。</p></section>
<section class="card"><h3>10 年期实际利率 · 近 12 个月 <span class="en">TIPS, %</span></h3>${realLine}${lineChart(since(g('real10y'),365),{d:2,W:480,unit:'%'})}<p class="note">黄金的对手盘：实际利率越高，持有不生息的黄金机会成本越高。</p></section>
<section class="card"><h3>美元指数（美联储广义） · 近 12 个月 <span class="en">daily</span></h3>${usdLine}${lineChart(since(g('usd'),365),{d:1,W:480})}<p class="note">美联储 H.10 贸易加权指数，公共领域；走势与 ICE 美元指数一致但权重更全。</p></section>
</div>

<h2>02 比特币资金<span class="en">Bitcoin flows</span></h2>
<section class="card"><h3>美国现货 ETF 日净流入 <span class="en">daily, 亿美元</span></h3>${etfTable}${barChart(since(etf,70),{d:2})}</section>
<section class="card"><h3>美元稳定币总供应 · 近 12 个月 <span class="en">daily, 亿美元</span></h3>${stLine}${lineChart(since(st,365),{d:0})}</section>
<div class="grid2">
<section class="card"><h3>比特币价格 · 近 12 个月 <span class="en">daily, USD</span></h3>${btcLine}${lineChart(since(g('btc_px'),365),{d:0,W:480,unit:'美元'})}</section>
<section class="card"><h3>MVRV 估值冷热 · 近 12 个月 <span class="en">market cap ÷ realized cap</span></h3>${mvLine}${lineChart(since(g('mvrv'),365),{d:2,W:480})}<p class="note">市值除以所有币最后一次移动时的总成本。低于 1 = 平均持币者亏损。</p></section>
<section class="card"><h3>CME 比特币期货 非商业净头寸 <span class="en">weekly, contracts</span></h3>${cbLine}${lineChart(g('cot_btc'),{d:0,W:480,unit:'张'})}<p class="note">CFTC 持仓报告：对冲基金等投机盘的净多单。每张 5 BTC。</p></section>
</div>

<h2>03 黄金<span class="en">Gold</span></h2>
<section class="card"><h3>SPDR GLD 黄金持仓 · 近 12 个月 <span class="en">daily, 吨</span></h3>${gLine}${lineChart(since(gd,365),{d:0})}<p class="note">GLD 是全球最大的黄金 ETF，持仓变化是最快能看到的黄金 ETF 资金信号；全球口径（世界黄金协会，月度）${S.gold_wgc?.data?.length? '见下' : '待手工录入'}。央行购金为月度数据且滞后约两个月，放在长期数据库，不每周更新。</p></section>
${S.gold_wgc?.data?.length? `<section class="card"><h3>全球黄金 ETF 持仓 <span class="en">manual, 吨</span></h3>${lineChart(S.gold_wgc.data,{d:0})}</section>` : ''}
<div class="grid2">
<section class="card"><h3>金价（由 GLD 净值推算） · 近 12 个月 <span class="en">USD/oz</span></h3>${gpLine}${lineChart(since(g('gold_px'),365),{d:0,W:480,unit:'美元'})}<p class="note">LBMA 金价需 ICE 授权，这里用 GLD 每股净值 ÷ 每股含金量反推，误差在千分之一以内。</p></section>
<section class="card"><h3>COMEX 黄金期货 非商业净头寸 <span class="en">weekly, contracts</span></h3>${cgLine}${lineChart(g('cot_gold'),{d:0,W:480,unit:'张'})}<p class="note">投机盘净多单。每张 100 盎司。净多创新高时上涨拥挤，回落时往往是机构在减仓。</p></section>
${S.cn_gold?.data?.length? `<section class="card"><h3>中国官方黄金储备 <span class="en">monthly, 吨</span></h3>${cnLine}${lineChart(g('cn_gold'),{d:0,W:480,unit:'吨'})}<p class="note">外管局月度公布，手工录入。</p></section>` : ''}
</div>

<h2>04 本周判断<span class="en">This week's call</span></h2>
<section class="card judge">${sec('判断').split(/\n\n+/).map(p=>`<p>${esc(p)}</p>`).join('')}</section>
<section class="card"><h3>什么情况下我会改判断 <span class="en">What would change my mind</span></h3>
<table><thead><tr><th>观察条件 <span class="en">Condition</span></th><th style="text-align:left">对判断的影响 <span class="en">Effect</span></th></tr></thead><tbody>${condRows.map(([c,e])=>`<tr><td>${esc(c)}</td><td style="text-align:left">${esc(e||'')}</td></tr>`).join('')}</tbody></table></section>
<section class="card"><h3>上期复盘 <span class="en">Review of last call</span></h3>${sec('复盘').split('\n').filter(l=>l.trim()).map(l=>`<p style="margin:4px 0">${esc(l.replace(/^-\s*/,''))}</p>`).join('')}</section>
${SCORE}
${sec('备注') ? `<section class="card"><h3>备注 <span class="en">Notes</span></h3>${sec('备注').split('\n').filter(Boolean).map(l=>`<p class="note" style="margin:4px 0">${esc(l.replace(/^-\s*/,''))}</p>`).join('')}</section>`:''}

${archiveHtml}
<footer><b>数据来源 Sources</b><br>${Object.values(S).filter(s=>s.url).map(s=>`${s.name_zh} <span class="en">${s.name_en}</span> — <a href="${s.url}">${s.source}</a>`).join('<br>')}<br>
净流动性 = 美联储总资产 − TGA − 隔夜逆回购（计算值）。本页为研究记录，不构成投资建议。</footer>
</main>
<script>
document.querySelectorAll('figure.chart:not(.bar)').forEach(f=>{const c=JSON.parse(f.querySelector('script').textContent);const svg=f.querySelector('svg'),tip=f.querySelector('.tip'),hv=f.querySelector('.hover'),xh=f.querySelector('.xh'),hd=f.querySelector('.hdot');
const iw=c.W-c.m.l-c.m.r,ih=c.H-c.m.t-c.m.b;const X=t=>c.m.l+(t-c.x0)/(c.x1-c.x0)*iw,Y=v=>c.m.t+(1-(v-c.y0)/(c.y1-c.y0))*ih;
svg.addEventListener('mousemove',e=>{const r=svg.getBoundingClientRect();const px=(e.clientX-r.left)/r.width*c.W;const t=c.x0+(px-c.m.l)/iw*(c.x1-c.x0);let i=0,b=1e99;c.x.forEach((x,k)=>{const d=Math.abs(x-t);if(d<b){b=d;i=k;}});
const x=X(c.x[i]),y=Y(c.y[i]);hv.style.display='';xh.setAttribute('x1',x);xh.setAttribute('x2',x);hd.setAttribute('cx',x);hd.setAttribute('cy',y);
tip.style.display='';tip.style.left=(x/c.W*100)+'%';tip.style.top=(y/c.H*r.height)+'px';tip.textContent=c.dates[i]+'  '+c.y[i].toLocaleString('en-US',{maximumFractionDigits:c.d})+' '+c.unit;});
svg.addEventListener('mouseleave',()=>{hv.style.display='none';tip.style.display='none';});});
</script></body></html>`;
return html; }

// ---------- 驱动: 当期 → index.html; 周报/归档/YYYY-MM-DD.md → issues/YYYY-MM-DD.html (数据按当期日期截断, 保留当时的样子) ----------
const ALL = D.series;
// 判断记分板: 所有期的「复盘」里带 【对】【错】【未触发】 的条目
let SCORE=''; { const files=[path.join(ROOT,'周报/当期.md')]; const ad=path.join(ROOT,'周报/归档'); if(fs.existsSync(ad)) for(const f of fs.readdirSync(ad)) if(f.endsWith('.md')) files.push(path.join(ad,f));
  let ok=0,bad=0,na=0; for(const f of files){ const t=fs.readFileSync(f,'utf8'); const m=t.match(/## 复盘\n([\s\S]*?)(?=\n## |$)/); if(!m) continue; ok+=(m[1].match(/【对】/g)||[]).length; bad+=(m[1].match(/【错】/g)||[]).length; na+=(m[1].match(/【未触发】/g)||[]).length; }
  const n=ok+bad; if(n+na>0) SCORE=`<section class="card"><h3>判断记分板 <span class="en">Track record</span></h3><p class="score"><b>${n?Math.round(ok/n*100):0}%</b> 命中率 · 对 ${ok} · 错 ${bad} · 未触发 ${na} <span class="en">across ${files.length} issues</span></p><p class="note">统计口径：每期「复盘」里逐条标注【对】【错】【未触发】，脚本自动累计，从第一期开始，不删不改。</p></section>`; }
const cutSeries = (upto) => Object.fromEntries(Object.entries(ALL).map(([k,v])=>[k,{...v,data:v.data.filter(r=>r.date<=upto)}]));
const issueDate = md => (md.match(/^# (\d{4}-\d{2}-\d{2})/m)||[])[1];
const archDir=path.join(ROOT,'周报/归档'); const arch=fs.existsSync(archDir)? fs.readdirSync(archDir).filter(f=>/^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().reverse() : [];
const cur = fs.readFileSync(path.join(ROOT,'周报/当期.md'),'utf8'); const curDate = issueDate(cur) || new Date().toISOString().slice(0,10);
const archiveList = (rel) => arch.length ? `<section class="card"><h3>往期 <span class="en">Past issues</span></h3>${arch.map(f=>{const d=f.slice(0,10); const t=(fs.readFileSync(path.join(archDir,f),'utf8').match(/^# (.+)$/m)||[,d])[1]; return `<p style="margin:4px 0"><a href="${rel}issues/${d}.html">${esc(t)}</a></p>`;}).join('')}<p class="note"><a href="${rel}index.html">最新一期 Latest</a></p></section>` : '';
fs.mkdirSync(path.join(ROOT,'site/issues'),{recursive:true});
const html = render(cur, ALL, Date.now(), archiveList(''));
fs.writeFileSync(path.join(ROOT,'site/index.html'), html); console.log('[build] site/index.html', (html.length/1024).toFixed(0)+'KB', '(当期', curDate+')');
for(const f of arch){ const d=f.slice(0,10); const md=fs.readFileSync(path.join(archDir,f),'utf8'); const upto=new Date(new Date(d).getTime()+2*864e5).toISOString().slice(0,10);
  const h=render(md, cutSeries(upto), new Date(d).getTime(), archiveList('../')); fs.writeFileSync(path.join(ROOT,'site/issues',d+'.html'), h); console.log('[build] site/issues/'+d+'.html'); }
