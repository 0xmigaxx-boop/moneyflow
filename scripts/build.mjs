// data/series.json + 周报/当期.md → site/index.html (中文) 与 site/en/index.html (English); 周报/归档/*.md → issues/*.html （纯静态，内联 SVG，无外部依赖）
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { findAnalogs, cyclePosition } from './analog.mjs'; import { makeI18n } from './i18n.mjs'; import { CHROME_CSS, chromeHtml, langScript as mkLangScript, spyScript } from './chrome.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(ROOT,'data/series.json'),'utf8'));
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
function render(md, S, asOf, archiveHtml, ANALOG, {L='zh', rel='', selfPath='index.html', authoredFallback=false, CYCLE=null, OPT=null}={}){
const {t,bi,F,fYi,sYi,uYi,scYi,sEtf,uEtf,scEtf,pmLabel,srcName,amtYi,amtEtf,punct}=makeI18n(L); const SEP=L==='en'?'; ':'；'; const sub=en=>L==='en'?'':`<span class="en">${en}</span>`;
const title = (md.match(/^# (.+)$/m)||[,t('资金流周报')])[1];
const sec = name => { const m = md.match(new RegExp(`## ${name}\\n([\\s\\S]*?)(?=\\n## |$)`)); return m? m[1].trim() : ''; };
const fmt = (v,d=0) => v==null||isNaN(v) ? '—' : v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const signed = (v,d=0) => v==null||isNaN(v) ? '—' : (v>0?'+':'')+fmt(v,d);
const last = a => a[a.length-1];
const since = (arr, days) => { const cut = new Date(new Date(asOf).getTime()-days*864e5).toISOString().slice(0,10); return arr.filter(r=>r.date>=cut); };

// ---------- SVG line chart (single series, one axis, hover crosshair) ----------
let cid=0;
function lineChart(rows, {unit='', d=0, id, W=720}={}){
  if(!rows||rows.length<6) return `<div class="empty">${t('数据累积中，满 6 期后出图')} (${rows?rows.length:0}/6)</div>`;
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
  if(!rows||!rows.length) return `<div class="empty">${t('待录入 · manual CSV')}</div>`;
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
// ---------- weekly table rows ----------
const fedRows=S.fed?.data||[], nl=S.netliq?.data||[];
const RESV=Object.fromEntries((S.reserves?.data||[]).map(r=>[r.date,r.value])); const enrich=w=>w&&{...w,res:RESV[w.date]};
const w1=enrich(last(nl)), w0=enrich(nl[nl.length-2]);
const liqTable = w1 ? `<table><thead><tr><th>${bi('指标','Indicator')}</th><th>${w0?.date||'—'}</th><th>${w1.date}</th><th>${bi('一周变化','Δ')}</th></tr></thead><tbody>
${[['美联储总资产','Fed total assets','fed'],['财政部账户 TGA','Treasury General Account','tga'],['隔夜逆回购 RRP','ON RRP','rrp'],['银行准备金余额','Reserve balances','res'],['简化净流动性','Net liquidity proxy','value']].map(([zh,en,k])=>{const a=w0?.[k], b=w1[k]; const dlt=(a!=null)?b-a:null; const cls=k==='value'?' class="key"':''; return `<tr${cls}><td>${bi(zh,en)}</td><td class="num">${fYi(a,2)}</td><td class="num">${fYi(b,2)}</td><td class="num ${dlt>0?'up':dlt<0?'down':''}">${sYi(dlt,2)}</td></tr>`;}).join('')}
</tbody></table><p class="note">${t('单位：亿美元。周三对周三。来源：美联储 H.4.1、美国财政部 DTS、纽约联储。')}</p>` : `<div class="empty">${t('本周数据待抓取')}</div>`;
// ETF weekly sums (Mon-Sun ISO week)
const etf=S.etf?.data||[]; const wk=r=>{const dt=new Date(r.date+'T00:00:00Z'); const day=(dt.getUTCDay()+6)%7; dt.setUTCDate(dt.getUTCDate()-day); return dt.toISOString().slice(0,10);};
const weeks={}; for(const r of etf){ (weeks[wk(r)] ??= []).push(r); } const wkeys=Object.keys(weeks).sort(); const wl=wkeys.at(-1), wp=wkeys.at(-2);
const sum=a=>a? a.reduce((s,r)=>s+r.value,0):null;
const etfTable = wl ? `<table><thead><tr><th>${bi('日期','Date')}</th><th>${bi('净流入','Net flow')}</th></tr></thead><tbody>
${weeks[wl].map(r=>`<tr><td>${r.date}</td><td class="num ${r.value>0?'up':r.value<0?'down':''}">${sEtf(r.value)}</td></tr>`).join('')}
<tr class="key"><td>${bi('本周合计','This week')}</td><td class="num ${sum(weeks[wl])>0?'up':'down'}">${sEtf(sum(weeks[wl]))}</td></tr>
<tr><td>${bi('上周合计','Last week')}</td><td class="num">${sEtf(sum(weeks[wp]))}</td></tr></tbody></table><p class="note">${t('单位：亿美元。来源：Farside Investors，日度加总，手工录入。')}</p>` : `<div class="empty">${t('待录入')}</div>`;
const st=S.stable?.data||[]; const st1=last(st), st7=st[st.length-8];
const stLine = st1 ? `<p class="kpi"><b>${fYi(st1.value,0)}</b> ${uYi} <span class="en">${t('USD stablecoin supply')}</span> · ${t('一周')} ${amtYi(st1.value-(st7?.value),0)} · ${st1.date}</p>` : '';
const gd=S.gold?.data||[]; const g1=last(gd), g7=gd[gd.length-6];
const gLine = g1 ? `<p class="kpi"><b>${fmt(g1.value,1)}</b> ${t('吨')} <span class="en">${t('GLD tonnes')}</span> · ${t('五个交易日')} ${signed(g1.value-(g7?.value),1)} · ${g1.date}</p>` : '';
const tg=S.tga?.data||[], rp=S.rrp?.data||[];
// ---------- KPI lines ----------
const g=k=>S[k]?.data||[]; const kv=(k)=>last(g(k)); const back=(k,n)=>{const a=g(k); return a[a.length-1-n];};
const chgN=(k,n)=>{const a=kv(k),b=back(k,n); return (a&&b)? a.value-b.value : null;};
const kpi=(label,val,unit,sub,en)=>`<p class="kpi"><b>${val}</b> ${unit} <span class="en">${en||''}</span>${sub?` · ${sub}`:''}</p>`;
const sp=kv('repo_spread'), srf1=kv('srf'); const srfMax=Math.max(0,...since(g('srf'),30).map(r=>r.value));
const spLine = sp? kpi('', signed(sp.value,0), 'bp', `SOFR ${sp.sofr}% − IORB ${sp.iorb}% · ${sp.date}${srf1?` · ${t('SRF 近 30 日最高用量')} ${fYi(srfMax,0)} ${uYi}`:''}`, 'SOFR − IORB') : '';
const r10=kv('real10y'), y2=kv('rate_exp'), dx=kv('usd'), rsv=kv('reserves');
const realLine = r10? kpi('', fmt(r10.value,2), '%', `${t('一个月')} ${signed(chgN('real10y',21),2)} ${t('个百分点')} · ${r10.date}`, t('10y real yield')) : '';
const expLine  = y2? kpi('', signed(y2.value,0), 'bp', `${t('2 年期')} ${y2.y2}% − ${t('联邦基金')} ${y2.effr}% · ${t('负值 = 市场在定价降息')} · ${y2.date}`, '2y − EFFR') : '';
const usdLine  = dx? kpi('', fmt(dx.value,2), '', `${t('一个月')} ${signed(chgN('usd',21),2)} · ${dx.date}`, t('broad dollar index')) : '';
const resLine  = rsv? kpi('', fYi(rsv.value,0), uYi, `${t('四周')} ${amtYi(chgN('reserves',4),0)} · ${rsv.date}`, t('reserve balances')) : '';
const bp=kv('btc_px'), mv=kv('mvrv'), cb=kv('cot_btc'), cg=kv('cot_gold'), gp=kv('gold_px'), cng=kv('cn_gold');
const btcLine = bp? kpi('', fmt(bp.value,0), t('美元'), `${t('一周')} ${signed(chgN('btc_px',7)/ (back('btc_px',7)?.value||1)*100,1)}% · ${bp.date}`, t('BTC price')) : '';
const mvLine  = mv? kpi('', fmt(mv.value,2), '', `${t(mv.value<1?'低于 1：市场整体持仓亏损（历史上接近底部区域）':mv.value>3?'高于 3：历史上接近顶部区域':'1–3：中间区域')} · ${mv.date}`, 'MVRV') : '';
const cbLine  = cb? kpi('', signed(cb.value,0), t('张'), `${t('未平仓')} ${fmt(cb.oi,0)} ${t('张')} · ${t('一周')} ${signed(chgN('cot_btc',1),0)} · ${t('持仓日')} ${cb.date}`, t('CME BTC non-commercial net')) : '';
const cgLine  = cg? kpi('', signed(cg.value,0), t('张'), `${t('未平仓')} ${fmt(cg.oi,0)} ${t('张')} · ${t('一周')} ${signed(chgN('cot_gold',1),0)} · ${t('持仓日')} ${cg.date}`, t('COMEX gold non-commercial net')) : '';
const gpLine  = gp? kpi('', fmt(gp.value,0), t('美元/盎司'), `${t('一周')} ${signed(chgN('gold_px',5)/(back('gold_px',5)?.value||1)*100,1)}% · ${gp.date}`, t('gold (GLD-implied)')) : '';
const cnLine  = cng? kpi('', fmt(cng.value,0), t('吨'), `${t('上月')} ${signed(chgN('cn_gold',1),1)} ${t('吨')} · ${cng.date}`, t('China official gold')) : '';
// ---------- US equities (levels only, no macro story) ----------
const EQ=(()=>{ const spx=g('spx'), ndx=g('ndx'), vix=g('vix'); if(!spx.length&&!ndx.length) return null;
  const row=(k,label)=>{ const a=g(k); if(!a.length) return null; const l=last(a); const w=a[a.length-6]; const y0=a.filter(r=>r.date<l.date.slice(0,4)).at(-1); const yr=since(a,365); const hi=Math.max(...yr.map(r=>r.value)); const ma=a.slice(-200); const m200=ma.reduce((x,r)=>x+r.value,0)/ma.length;
    return {label, last:l.value, date:l.date, w:w? (l.value/w.value-1)*100:null, ytd:y0? (l.value/y0.value-1)*100:null, hi:(l.value/hi-1)*100, ma:(l.value/m200-1)*100}; };
  const rows=[row('spx','S&P 500'),row('ndx','Nasdaq 100')].filter(Boolean); const v=last(vix), v5=vix[vix.length-6];
  // BTC 与纳指 100 的 90 日滚动相关（日收益率）
  let corr=[]; if(ndx.length&&g('btc_px').length){ const B=new Map(g('btc_px').map(r=>[r.date,r.value])); const pairs=[]; let pn=null,pb=null; for(const r of ndx){ const b=B.get(r.date); if(b==null) continue; if(pn!=null) pairs.push({date:r.date, x:r.value/pn-1, y:b/pb-1}); pn=r.value; pb=b; }
    for(let i=89;i<pairs.length;i+=5){ const w=pairs.slice(i-89,i+1); const mx=w.reduce((s,p)=>s+p.x,0)/w.length, my=w.reduce((s,p)=>s+p.y,0)/w.length; let sxy=0,sxx=0,syy=0; for(const p of w){ sxy+=(p.x-mx)*(p.y-my); sxx+=(p.x-mx)**2; syy+=(p.y-my)**2; } corr.push({date:pairs[i].date, value:+(sxy/Math.sqrt(sxx*syy)).toFixed(2)}); } }
  return {rows, vix:v, vixChg:v&&v5? v.value-v5.value:null, corr}; })();
const pc=(v,d=1)=>v==null?'—':`<span class="${v>0?'up':v<0?'down':''}">${signed(v,d)}%</span>`;
const eqTable = EQ? `<table><thead><tr><th>${t('指数')}</th><th>${t('最新')}</th><th>${t('一周')}</th><th>${t('今年以来')}</th><th>${t('距 52 周高点')}</th><th>${t('较 200 日均线')}</th></tr></thead><tbody>
${EQ.rows.map(r=>`<tr><td>${r.label}</td><td class="num">${fmt(r.last,0)}</td><td class="num">${pc(r.w)}</td><td class="num">${pc(r.ytd)}</td><td class="num">${pc(r.hi)}</td><td class="num">${pc(r.ma)}</td></tr>`).join('')}
${EQ.vix?`<tr><td>VIX</td><td class="num">${fmt(EQ.vix.value,1)}</td><td class="num">${EQ.vixChg==null?'—':`<span class="${EQ.vixChg>0?'down':EQ.vixChg<0?'up':''}">${signed(EQ.vixChg,1)}</span>`}</td><td class="num" colspan="3" style="color:var(--muted);font-weight:400">${t(EQ.vix.value<15?'低波动区间（历史上 15 以下为平静）':EQ.vix.value<25?'正常区间（15–25）':EQ.vix.value<35?'偏紧张（25–35）':'恐慌区间（35 以上）')}</td></tr>`:''}
</tbody></table><p class="note">${t('只放数字，不讲宏观故事：资金面的解读在 01、03、04。一周 = 五个交易日；52 周高点按收盘价。来源：')}${[S.spx,S.vix].filter(Boolean).map(x=>`<a href="${x.url}">${srcName(x.source)}</a>`).join(' · ')}</p>` : `<div class="empty">${t('美股数据待抓取')}</div>`;
const corrLast = EQ?.corr?.length? last(EQ.corr) : null;
const corrLine = corrLast? kpi('', fmt(corrLast.value,2), '', `${t(corrLast.value>=0.6?'高度同步：比特币近 90 天像一只科技股':corrLast.value>=0.3?'中度相关':corrLast.value>=0?'弱相关：各走各的':'负相关')} · ${corrLast.date}`, t('BTC–Nasdaq 100 90 日相关')) : '';
const vixLine = EQ?.vix? kpi('', fmt(EQ.vix.value,1), '', `${t('一周')} ${signed(EQ.vixChg,1)} · ${EQ.vix.date}`, 'VIX') : '';
// ---------- options (Deribit) ----------
const OP=OPT; const optHtmlFn = ()=> OP&&OP.expiries?.length? (()=>{ const pick=OP.expiries[0]; const W=480,H=300,m={t:24,r:12,b:44,l:8}; const iw=W-m.l-m.r, ih=H-m.t-m.b; const ks=pick.strikes; const maxOI=Math.max(1,...ks.map(s=>Math.max(s.c,s.p))); const slot=iw/ks.length; const bw=Math.max(2,slot*0.72); const mid=m.t+ih/2; const SC=v=>v/maxOI*(ih/2-6);
    const xk=k=>{ const i=ks.findIndex(s=>s.k===k); return i<0?null:m.l+i*slot+slot/2; }; const xspot=(()=>{ const i=ks.findIndex(s=>s.k>=pick.underlying); if(i<=0) return null; const a=ks[i-1],b=ks[i]; return m.l+(i-1)*slot+slot/2+(pick.underlying-a.k)/(b.k-a.k)*slot; })();
    const lab=ks.filter((_,i)=>i%Math.ceil(ks.length/7)===0); const FS='font-size:12px';
    const chart=`<figure class="chart bar oi"><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="open interest by strike">
<line class="grid" x1="${m.l}" x2="${m.l+iw}" y1="${mid}" y2="${mid}"/>
${ks.map((s,i)=>{const x=m.l+i*slot+(slot-bw)/2; return `<rect class="pos" x="${x.toFixed(1)}" y="${(mid-SC(s.c)).toFixed(1)}" width="${bw.toFixed(1)}" height="${SC(s.c).toFixed(1)}" rx="1.5"><title>$${fmt(s.k)} call OI ${fmt(s.c,0)}</title></rect><rect class="neg" x="${x.toFixed(1)}" y="${mid}" width="${bw.toFixed(1)}" height="${SC(s.p).toFixed(1)}" rx="1.5"><title>$${fmt(s.k)} put OI ${fmt(s.p,0)}</title></rect>`;}).join('')}
${xspot!=null?`<line class="xh" x1="${xspot.toFixed(1)}" x2="${xspot.toFixed(1)}" y1="${m.t-6}" y2="${m.t+ih}" stroke-dasharray="3 3"/><text class="ax" style="${FS};font-weight:700;fill:var(--ink)" text-anchor="${xspot>W*0.6?'end':'start'}" x="${(xspot+(xspot>W*0.6?-5:5)).toFixed(1)}" y="${m.t-10}">${t('现价')} $${fmt(pick.underlying,0)}</text>`:''}
${xk(pick.maxPain)!=null?`<line class="xh" x1="${xk(pick.maxPain).toFixed(1)}" x2="${xk(pick.maxPain).toFixed(1)}" y1="${m.t}" y2="${m.t+ih+4}" style="stroke:var(--s2)"/><text class="ax" text-anchor="${xk(pick.maxPain)>W*0.6?'end':'start'}" x="${(xk(pick.maxPain)+(xk(pick.maxPain)>W*0.6?-4:4)).toFixed(1)}" y="${m.t+ih+16}" style="${FS};fill:var(--s2);font-weight:700">${t('最大痛点')} $${fmt(pick.maxPain,0)}</text>`:''}
${lab.map(s=>`<text class="ax" style="${FS}" text-anchor="middle" x="${xk(s.k).toFixed(1)}" y="${H-6}">${s.k>=1000?(s.k/1000)+'k':s.k}</text>`).join('')}
<text class="ax" style="${FS};fill:var(--s1);font-weight:700" x="${m.l}" y="${(mid-ih/2+2)}">▲ ${t('看涨 OI')}</text><text class="ax" style="${FS};fill:var(--s2);font-weight:700" x="${m.l}" y="${(mid+ih/2-2).toFixed(1)}">▼ ${t('看跌 OI')}</text></svg></figure>`;
    const extab=`<table><thead><tr><th>${t('到期')}</th><th>${t('看涨 OI')}</th><th>${t('看跌 OI')}</th><th>${t('看跌/看涨')}</th><th>${t('最大痛点')}</th><th>${t('平值隐波')}</th><th>${t('10% 价外偏斜')}</th></tr></thead><tbody>${OP.expiries.map(e=>`<tr${e===pick?' class="key"':''}><td style="white-space:nowrap">${e.date}</td><td class="num">${fmt(e.callOI,0)}</td><td class="num">${fmt(e.putOI,0)}</td><td class="num">${e.pc==null?'—':e.pc.toFixed(2)}</td><td class="num">$${fmt(e.maxPain,0)}</td><td class="num">${e.atmIV==null?'—':e.atmIV.toFixed(0)+'%'}</td><td class="num">${e.skew==null?'—':(e.skew>0?'+':'')+e.skew.toFixed(1)+'pp'}</td></tr>`).join('')}</tbody></table>`;
    // 概率梯子：期权隐含"到期价高于 K"，与 Polymarket 的"本月触及 / 跌到"并排（事件不同：触及比收在上面容易）
    const pmBtc=pmBy('btc').flatMap(it=>it.rows.map(r=>({...r, lvl:+(r.label.match(/\$([\d,]+)/)||[])[1]?.replace(/,/g,''), up:/触及/.test(r.label), end:it.end})));
    const levels=ks.filter(s=>s.k>=pick.underlying*0.8&&s.k<=pick.underlying*1.25&&s.pa!=null&&(s.k%5000===0||s.k%2500===0)).slice(0,9);
    const ladder=`<table><thead><tr><th>${t('价位')}</th><th>${t('期权：到期收在上方')} <span class="en">${pick.date}</span></th><th>${t('期权：到期收在下方')}</th><th>Polymarket <span class="en">${pmBtc[0]?.end||''}</span></th></tr></thead><tbody>${levels.map(s=>{ const pmr=pmBtc.find(r=>r.lvl===s.k); return `<tr${s.k===pick.maxPain?' class="key"':''}><td>$${fmt(s.k,0)}${s.k===pick.maxPain?` <span class="en">${t('最大痛点')}</span>`:''}</td><td class="num">${Math.round(s.pa*100)}%</td><td class="num">${Math.round((1-s.pa)*100)}%</td><td class="num">${pmr? `${Math.round(pmr.prob*100)}% <span class="en">${t(pmr.up?'本月触及':'本月跌到')}</span>`:'—'}</td></tr>`;}).join('')}</tbody></table>`;
    const dv=g('dvol'); const dvl=last(dv); const dvLine=dvl? kpi('', fmt(dvl.value,0), '%', `${t('一周')} ${signed(chgN('dvol',7),0)} ${t('个百分点')} · ${dvl.date}`, t('DVOL 30 天隐含波动率')) : '';
    return `<section class="card"><h3>${bi('比特币期权：仓位压在哪里','Deribit, open interest by strike')}</h3>
<p class="kpi"><b>${fmt(OP.totalOI,0)}</b> BTC ${t('未平仓合计')} <span class="en">≈ ${L==='en'?'$'+fmt(OP.notional_yi/10,1)+'bn':fmt(OP.notional_yi,0)+' 亿美元'}</span> · ${t('现价')} $${fmt(OP.spot,0)} · ${OP.asof.slice(0,16).replace('T',' ')} UTC</p>
<div class="grid2"><div><h3 style="margin-top:6px">${t('到期')} ${pick.date} · ${t('按行权价的未平仓')}</h3>${chart}<p class="note">${t('柱子越高，到期日在那个价位的赌注越多。最大痛点是让期权买方合计亏最多的到期价，常被当作到期前的"引力"位，不是预测。')}</p></div>
<div><h3 style="margin-top:6px">${t('三个主要到期日')}</h3>${extab}<p class="note">${t('看跌/看涨 > 1 表示对冲下跌的仓位多。10% 价外偏斜 = 低 10% 的看跌隐波减高 10% 的看涨隐波，正值越大，市场为下跌保护付的溢价越高。')}</p></div></div>
<h3 style="margin-top:14px">${t('价位概率：期权 vs 预测市场')}</h3>${ladder}<p class="note">${t('期权一列由相邻行权价的看涨价差反推（数字期权复制），是"到期那天收在上方"的概率；Polymarket 是"月内任意时点触及"，触及比收在上方容易，所以两列不该相等，但方向应一致。')}</p>
${dvLine?`<div style="margin-top:14px"><h3>${bi('隐含波动率 DVOL · 近 12 个月','Deribit 30-day implied volatility, %')}</h3>${dvLine}${lineChart(since(dv,365),{d:0,unit:'%'})}<p class="note">${t('期权价格里含的未来 30 天年化波动。高 = 保险贵，常见于急跌后；低 = 市场松懈。')}</p></div>`:''}
<p class="note src">${t('来源：')}<a href="${OP.url}">Deribit</a> — ${t('公开行情接口，每小时取一次；Deribit 约占全球比特币期权未平仓的四分之三，CME 不在内。')}</p></section>`; })() : '';
// ---------- four lights (hard rules, not vibes) ----------
const lights=[]; {
  const d4=chgN('reserves',4) ?? chgN('netliq',4); let st='中性', why=d4!=null?`${t(S.reserves?.data?.length>4?'准备金':'净流动性')}${L==='en'?', ':''}${t('四周')} ${amtYi(d4,0)}`:t('数据不足');
  if(d4!=null) st= d4>=500?'宽松':d4<=-500?'收紧':'中性'; if(sp && sp.value>=10){ st='收紧'; why+=`${SEP}SOFR−IORB ${signed(sp.value,0)}bp`; }
  lights.push({zh:'美元流动性',en:'USD liquidity',st,why,rule:t('准备金四周变化 ≥ +500 亿为宽松、≤ −500 亿为收紧；SOFR−IORB ≥ 10bp 直接判收紧')});
  const ew=wl? sum(weeks[wl]) : null; const s4=chgN('stable',28); let b='中性', bw=[];
  if(ew!=null) bw.push(`${t('ETF 本周')} ${amtEtf(ew)}`); if(s4!=null) bw.push(`${t('稳定币四周')} ${amtYi(s4,0)}`);
  if(ew!=null&&s4!=null) b= (ew>0&&s4>0)?'流入':(ew<=0&&s4<=0)?'流出':'中性'; else if(ew!=null) b= ew>0?'流入':'流出';
  lights.push({zh:'比特币资金',en:'Bitcoin flows',st:b,why:bw.join(SEP)||t('数据不足'),rule:t('ETF 本周净流入与稳定币四周变化同为正为流入、同为非正为流出，否则中性')});
  const sp4=s4!=null&&back('stable',28)? s4/back('stable',28).value*100 : null; const sst= sp4==null?'中性': sp4>=1?'扩张': sp4<=-1?'收缩':'中性';
  lights.push({zh:'稳定币',en:'Stablecoins',st:sst,why:sp4!=null?`${t('四周')} ${signed(sp4,1)}%（${amtYi(s4,0)}）`:t('数据不足'),rule:t('总供应四周变化 ≥ +1% 扩张、≤ −1% 收缩')});
  const gd20=chgN('gold',20); const gst= gd20==null?'中性': gd20>=5?'流入': gd20<=-5?'流出':'中性';
  lights.push({zh:'黄金 ETF',en:'Gold ETF',st:gst,why:gd20!=null?`${t('GLD 20 个交易日')} ${signed(gd20,1)} ${t('吨')}`:t('数据不足'),rule:t('GLD 持仓 20 个交易日变化 ≥ +5 吨流入、≤ −5 吨流出')});
}
const cls=st=>({宽松:'g',流入:'g',扩张:'g',收紧:'r',流出:'r',收缩:'r'})[st]||'y';
const lightsHtml=`<div class="lights">${lights.map(l=>`<div class="light">${sub(l.en)}<b>${L==='en'?l.en:l.zh}</b><span class="pill ${cls(l.st)}">${t(l.st)}</span><div class="why">${esc(l.why)}</div><div class="rule">${t('规则：')}${esc(l.rule)}</div></div>`).join('')}</div>`;
const concl=sec('结论'); const conclHtml = concl? `<p class="lead">${esc(concl)}</p>` : '';
const calRows=sec('日历').split('\n').filter(l=>l.trim().startsWith('-')).map(l=>l.replace(/^-\s*/,'').split('|').map(x=>x.trim())).filter(r=>r[0]&&!/^[（(]/.test(r[0]));
const calHtml = calRows.length? `<section class="card"><h3>${bi('下周日历','Week ahead')}</h3><table><tbody>${calRows.map(([d,e,w])=>`<tr><td style="white-space:nowrap;width:120px">${esc(d)}</td><td style="text-align:left">${esc(e||'')}${w?` <span class="en">— ${esc(w)}</span>`:''}</td></tr>`).join('')}</tbody></table></section>` : '';
const condRows = sec('条件').split('\n').filter(l=>l.trim().startsWith('-')).map(l=>l.replace(/^-\s*/,'').split('|').map(s=>s.trim()));
const authoredNote = authoredFallback? `<p class="note" style="margin:6px 0 0">${t('本期作者评论暂只有中文；英文版待补。')}</p>` : '';

// ---------- prediction markets / sentiment / web3 / analogs ----------
const pct1=v=>v==null?'—':Math.round(v*100)+'%'; const dpp=(a,b)=>(a==null||b==null)?'':` <span class="en ${a-b>0.005?'up':a-b<-0.005?'down':''}">${a-b>=0?'+':''}${Math.round((a-b)*100)}pp</span>`;
const PM=D.pm?.items||[]; const pmBy=g=>PM.filter(i=>i.group===g);
// 每张预测市场卡片底部：来源 → 原始市场链接（哪个市场、什么问题、何时结算）
const srcLine=its=>{ const L2=its.filter(Boolean); if(!L2.length) return ''; return `<p class="note src">${t('来源：')}${L2.map(it=>`<a href="${it.url}" rel="noopener">${it.source}</a> — ${esc(it.title)}${it.end?` (${t('结算')} ${it.end})`:''}`).join(' · ')}${L==='en'?' · prices are the latest trade or midpoint on the venue':' · 概率 = 该市场最新成交价或中间价'}</p>`; };
const pmFed=(()=>{ const po=pmBy('fed').find(i=>i.source==='Polymarket'), ka=pmBy('fed').find(i=>i.source==='Kalshi'); if(!po&&!ka) return ''; const labels=[...new Set([...(po?.rows||[]),...(ka?.rows||[])].map(r=>r.label))];
  return `<section class="card"><h3>${bi('下次 FOMC 决议概率', `${esc(po?.title||ka?.title||'')} · ${po?.end||ka?.end||''}`)}</h3><table><thead><tr><th>${t('结果')}</th><th>Polymarket</th><th>Kalshi</th></tr></thead><tbody>${labels.map(l=>{const a=po?.rows.find(r=>r.label===l), b=ka?.rows.find(r=>r.label===l); return `<tr><td>${esc(pmLabel(l))}</td><td class="num">${pct1(a?.prob)}${dpp(a?.prob,a?.prev)}</td><td class="num">${pct1(b?.prob)}${dpp(b?.prob,b?.prev)}</td></tr>`;}).join('')}</tbody></table><p class="note">${t('两个市场独立定价，差距大说明有人在算错。百分点变化为七天前快照对比。')}</p>${srcLine([po,ka])}</section>`; })();
const pmSimple=(g,title,note)=>{ const its=pmBy(g); if(!its.length) return ''; return `<section class="card"><h3>${bi(title, `${esc(its[0].title)}${its[0].end?' · '+its[0].end:''}`)}</h3><table><tbody>${its.flatMap(it=>it.rows.map(r=>`<tr><td>${esc(pmLabel(r.label))} <span class="en">${it.source}</span></td><td class="num">${pct1(r.prob)}${dpp(r.prob,r.prev)}</td></tr>`)).join('')}</tbody></table>${note?`<p class="note">${t(note)}</p>`:''}${srcLine(its)}</section>`; };
const pmHtml = PM.length? `<div class="grid2">${pmFed}${pmSimple('btc','比特币本月价位概率','以现价为中心上下各取三档。"触及"是月内任意时点碰到。')}${pmSimple('gold','黄金月底前价位概率','')}${pmSimple('macro','衰退概率','Kalshi 为"下一次衰退从哪个季度开始"，Polymarket 为"到年底前是否衰退"。')}</div>` : `<div class="empty">${t('预测市场数据待抓取')}</div>`;
const fg=kv('fng'); const fgLine = fg? kpi('', fmt(fg.value,0), '/100', `${t(fg.value<=25?'极度恐惧':fg.value<=45?'恐惧':fg.value<=55?'中性':fg.value<=75?'贪婪':'极度贪婪')} · ${t('一周')} ${signed(chgN('fng',7),0)} · ${fg.date}`, 'Crypto Fear & Greed') : '';
const tv=kv('tvl'); const tvLine = tv? kpi('', fYi(tv.value,0), uYi, `${t('四周')} ${amtYi(chgN('tvl',28),0)} · ${tv.date}`, 'DeFi TVL') : '';
const mix=D.stable_mix; const mixHtml = mix? `<section class="card"><h3>${bi('稳定币结构','who issues the dollars on-chain')}</h3><table><thead><tr><th>${t('发行方')}</th><th>${t('规模（亿美元）')}</th><th>${t('份额')}</th></tr></thead><tbody>${mix.top.map(tk=>`<tr><td>${esc(tk.sym)}</td><td class="num">${fYi(tk.yi,0)}</td><td class="num">${tk.share}%</td></tr>`).join('')}</tbody></table><p class="note">${t('合计')} ${L==='en'?'$'+fYi(mix.total_yi,0)+'bn':fYi(mix.total_yi,0)+' 亿美元'}${t('。USDT 份额上升通常对应离岸与新兴市场需求，USDC 对应美国合规资金。')}</p></section>` : '';
const AN=ANALOG; const fpct=v=>v==null?'—':`<span class="${v>0?'up':v<0?'down':''}">${signed(v,1)}%</span>`;
const AN_FEAT_GROUPS = t('钱（准备金、净流动性、稳定币、美元、黄金 ETF 的四周变化）、估值（MVRV、比特币距前高）、利率（实际利率变化、2 年期减联邦基金）、动量（比特币、黄金、标普 500 的四周涨跌）、情绪（恐惧贪婪）');
const analogHtml = AN? `<section class="card analog"><h3>${bi('历史相似周','when did the money map look like this?')}</h3>
<p class="kpi">${t('最像本周')}${L==='en'?` (${AN.now})`:`（${AN.now}）`}${t('的五周：')}${AN.analogs.map(a=>a.date.slice(0,7)).join(L==='en'?', ':'、')} <span class="en">${t('closest of')} ${AN.sample} ${t('weeks since 2018')}</span></p>
<p class="note" style="margin:0 0 10px">${t('怎么读：相似度 100 = 那一周的')} ${AN.nFeat} ${t('个数字和本周完全一样，80 以上算很像。这些数字分五类：')}${AN_FEAT_GROUPS}${t('。不是只看涨跌幅，也看钱在往哪走、周期走到哪。')}</p>
<table><thead><tr><th>${t('相似周')}</th><th>${t('相似度')}</th><th>${t('当时距前高')}</th><th>MVRV</th><th>${t('比特币 +4 周')}</th><th>${t('比特币 +12 周')}</th><th>${t('黄金 +4 周')}</th><th>${t('黄金 +12 周')}</th></tr></thead><tbody>
${AN.analogs.map(a=>`<tr><td>${a.date}</td><td class="num">${(1/(1+a.dist)*100).toFixed(0)}</td><td class="num">${a.dd}%</td><td class="num">${a.mvrv.toFixed(2)}</td><td class="num">${fpct(a.btc4)}</td><td class="num">${fpct(a.btc12)}</td><td class="num">${fpct(a.gold4)}</td><td class="num">${fpct(a.gold12)}</td></tr>`).join('')}
<tr class="key"><td>${t('本周')}</td><td class="num">100</td><td class="num">${AN.dd}%</td><td class="num">${AN.mvrv.toFixed(2)}</td><td colspan="4" class="num" style="font-weight:500;color:var(--muted)">${t('中位数 / 上涨次数 ↓')}</td></tr>
<tr class="key"><td colspan="4"></td><td class="num">${fpct(AN.median.btc4)} · ${AN.hit.btc4}/5</td><td class="num">${fpct(AN.median.btc12)} · ${AN.hit.btc12}/5</td><td class="num">${fpct(AN.median.gold4)} · ${AN.hit.gold4}/5</td><td class="num">${fpct(AN.median.gold12)} · ${AN.hit.gold12}/5</td></tr></tbody></table>
<details><summary class="note">${t('本周的')} ${AN.nFeat} ${t('个特征（括号内为相对 2018 年以来的标准分）')}</summary><p class="note">${AN.features.map(f=>`${t(f.name)} ${f.value}（${f.z>0?'+':''}${f.z}）`).join(' · ')}</p></details>
<p class="note">${t('方法：每周把这些特征标准化，按欧氏距离找最近的周，剔除最近 8 周和相邻 6 周的重复。不是预测，是"上次长这样时后来发生了什么"。样本只有一个周期半，当参考，不当信号。')}</p></section>` : '';
// 周期位置：本轮距前高多深、多久，对照前两轮顶到底
const CY=CYCLE; const cycleHtml = CY? `<section class="card"><h3>${bi('比特币周期位置','where this drawdown sits against the last two cycles')}</h3>
<p class="kpi"><b>${CY.dd}%</b> ${t('距前高')} <span class="en">${t('from the')} ${CY.ath.date} ${t('high of')} $${fmt(CY.ath.value,0)}</span> · ${t('已')} ${CY.sinceAth} ${t('天')} · ${t('本轮最低')} $${fmt(CY.lowSince.value,0)}（${CY.lowSince.dd}%，${CY.lowSince.date}）</p>
<table><thead><tr><th>${t('周期')}</th><th>${t('顶')}</th><th>${t('底')}</th><th>${t('跌幅')}</th><th>${t('顶到底天数')}</th><th>${t('同为第')} ${CY.sinceAth} ${t('天时')}</th></tr></thead><tbody>
${CY.cycles.map(c=>`<tr><td>${c.top.date.slice(0,4)}→${c.bottom.date.slice(0,4)}</td><td class="num">$${fmt(c.top.value,0)}<br><span class="en">${c.top.date}</span></td><td class="num">$${fmt(c.bottom.value,0)}<br><span class="en">${c.bottom.date}</span></td><td class="num">${c.dd}%</td><td class="num">${c.days}</td><td class="num">${c.ddAtSameDay==null?'—':c.ddAtSameDay+'%'}</td></tr>`).join('')}
<tr class="key"><td>${t('本轮')}</td><td class="num">$${fmt(CY.ath.value,0)}<br><span class="en">${CY.ath.date}</span></td><td class="num">${t('至今最低')} $${fmt(CY.lowSince.value,0)}<br><span class="en">${CY.lowSince.date}</span></td><td class="num">${CY.lowSince.dd}%</td><td class="num">${CY.lowSince.days}${t('（至今）')}</td><td class="num">${CY.dd}%</td></tr></tbody></table>
<p class="note">${t('前两轮都在顶后约一年见底，跌 77%–84%。本轮已过 14 个月、跌得更浅。只有两轮完整样本，是地图不是预测；上面"历史相似周"里的"距前高"一列就是把这个位置算进了相似度。')}</p></section>` : '';
const chip=c=>({trad:`<span class="chip trad">${t('传统')}</span>`,modern:`<span class="chip modern">${t('现代')}</span>`,alt:`<span class="chip alt">${t('另类')}</span>`,web3:'<span class="chip web3">Web3</span>'})[c];
const SITE=process.env.SITE_URL||'https://0xmigaxx-boop.github.io/moneyflow/';
const STOCKS_CARD=(()=>{ const dir=path.join(ROOT,'股票'); if(!fs.existsSync(dir)) return ''; const ts=fs.readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json','')).sort(); if(!ts.length) return '';
  const items=ts.map(tk=>{ const J=JSON.parse(fs.readFileSync(path.join(dir,tk+'.json'),'utf8')); const ev=(J.events||[]).filter(e=>e.date>=new Date().toISOString().slice(0,10)).sort((a,b)=>a.date<b.date?-1:1)[0];
    return `<a href="${rel}stocks/${tk.toLowerCase()}/index.html" style="display:block;padding:10px 12px;border:1px solid var(--border);border-radius:10px;text-decoration:none;color:var(--ink)"><b>${esc(L==='en'?(J.name_short_en||J.name):J.name_zh)}</b> <span class="en">${tk}</span>${ev?`<div class="note" style="margin:2px 0 0">${ev.date} ${esc(L==='en'? F(ev,'what').replace(/^(.{0,56})(\s.*)?$/s,'$1') : F(ev,'what').slice(0,40))}</div>`:''}</a>`; }).join('');
  return `<section class="card"><h3>${bi('个股档案','解禁、内部人交易、催化剂 · 一手来源')}</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px">${items}</div></section>`; })();
const langHref = L==='en' ? `${rel}../${selfPath}` : `${rel}en/${selfPath}`;
const langScript = mkLangScript(langHref);
const SECTIONS=[{id:'liq',no:'01',label:t('流动性')},{id:'us',no:'02',label:t('美股')},{id:'btc',no:'03',label:t('比特币')},{id:'gold',no:'04',label:t('黄金')},{id:'alt',no:'05',label:t('预测市场')},{id:'web3',no:'06',label:t('链上')},{id:'call',no:'07',label:t('结论')}];
const CH=chromeHtml({L, sections:SECTIONS, tabs:{weeklyHref:`${rel}index.html`, stocksHref:`${rel}stocks/index.html`, active:'weekly'}, crumb:`<b>${t('周报')}</b> · ${esc(title)}`, lang:{L, otherHref:langHref}});
const html = `<!doctype html><html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t('资金流周报')} · ${esc(title)}</title><meta name="description" content="${esc(concl||t('每周一页：美元流动性、比特币资金、黄金、预测市场与链上数据，加一个可被证伪的判断。'))}">${langScript}
<style>
:root{--bg:#f6f5f1;--surface:#fffefb;--ink:#141412;--ink2:#4d4b45;--muted:#8a877e;--grid:#e4e2da;--axis:#c9c6ba;--s1:#2a78d6;--s2:#eb6834;--up:#1a7a2e;--down:#b42318;--border:#e4e2da;--accent:#141412;--chip-trad:#e9eef5;--chip-trad-ink:#2d4a6b;--chip-modern:#e6f0fb;--chip-modern-ink:#1b4f8f;--chip-alt:#fdeee6;--chip-alt-ink:#9a3b12;--chip-web3:#efe9fb;--chip-web3-ink:#4f2d8f}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0e0e0d;--surface:#19191780;--ink:#f3f2ee;--ink2:#c3c2b7;--muted:#8a877e;--grid:#2a2a27;--axis:#3a3a36;--s1:#3987e5;--s2:#d95926;--up:#3fbf5a;--down:#ef7b6f;--border:#2a2a27;--accent:#f3f2ee;--chip-trad:#1d2733;--chip-trad-ink:#9db7d6;--chip-modern:#152538;--chip-modern-ink:#8ab8f0;--chip-alt:#33211a;--chip-alt-ink:#f0a080;--chip-web3:#271f38;--chip-web3-ink:#c3a6f2}}
:root[data-theme=dark]{--bg:#0e0e0d;--surface:#191917;--ink:#f3f2ee;--ink2:#c3c2b7;--muted:#8a877e;--grid:#2a2a27;--axis:#3a3a36;--s1:#3987e5;--s2:#d95926;--up:#3fbf5a;--down:#ef7b6f;--border:#2a2a27;--accent:#f3f2ee}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.65 -apple-system,"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Helvetica Neue",Arial,sans-serif;font-variant-numeric:tabular-nums}
${CHROME_CSS}
.hero{padding:36px 0 8px}.hero h1{font-size:34px;line-height:1.2;margin:0 0 6px;letter-spacing:-.01em}.hero h1 .issue{font-weight:400;color:var(--ink2);font-size:22px;margin-left:10px}
.hero .sub{color:var(--muted);font-size:13px;margin:0}
h2{font-size:22px;margin:56px 0 14px;display:flex;align-items:baseline;gap:10px;letter-spacing:-.01em}h2 .no{font-size:12px;color:var(--muted);font-weight:600;letter-spacing:.12em}h2 .en{font-size:13px;color:var(--muted);font-weight:400}
h3{font-size:14px;margin:0 0 8px;color:var(--ink);font-weight:700}h3 .en{font-weight:400}
.en{color:var(--muted);font-size:.86em}
section.card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px 20px;margin:12px 0}
table{width:100%;border-collapse:collapse;font-size:14.5px}th{text-align:left;color:var(--muted);font-weight:500;border-bottom:1px solid var(--border);padding:6px 4px;font-size:12.5px}td{padding:7px 4px;border-bottom:1px solid var(--grid)}tr:last-child td{border-bottom:0}
td.num,th:nth-child(n+2){text-align:right}tr.key td{font-weight:700}.up{color:var(--up)}.down{color:var(--down)}
.note{font-size:12.5px;color:var(--muted);margin:8px 0 0;line-height:1.55}.empty{color:var(--muted);font-size:13px;padding:22px;text-align:center;border:1px dashed var(--border);border-radius:10px}
.kpi{font-size:14px;color:var(--ink2);margin:2px 0 6px}.kpi b{font-size:24px;color:var(--ink);letter-spacing:-.01em;margin-right:2px}
figure.chart{margin:6px 0 0;position:relative}.grid{stroke:var(--grid);stroke-width:1}.ax{fill:var(--muted);font-size:11px}.line{fill:none;stroke:var(--s1);stroke-width:2;stroke-linejoin:round}.dot{fill:var(--s1);stroke:var(--surface);stroke-width:2}
rect.pos{fill:var(--s1)}rect.neg{fill:var(--s2)}.xh{stroke:var(--axis);stroke-width:1}.hdot{fill:var(--s1);stroke:var(--surface);stroke-width:2}
.tip{position:absolute;pointer-events:none;background:var(--ink);color:var(--bg);font-size:12px;padding:4px 8px;border-radius:6px;white-space:nowrap;transform:translate(-50%,-130%)}
.lead{font-size:21px;line-height:1.55;margin:18px 0 10px;font-weight:700;letter-spacing:-.01em;max-width:860px}
.lights{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}@media(min-width:720px){.lights{grid-template-columns:repeat(4,1fr)}}
.light{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px 16px}.light b{display:block;font-size:15px;margin:2px 0 8px}.light .why{font-size:13px;color:var(--ink2);margin-top:8px}.light .rule{font-size:11px;color:var(--muted);margin-top:6px;line-height:1.45}
.pill{display:inline-flex;align-items:center;gap:7px;font-weight:800;font-size:17px;letter-spacing:.02em}.pill::before{content:"";width:11px;height:11px;border-radius:50%;background:currentColor;box-shadow:0 0 0 3px color-mix(in srgb,currentColor 18%,transparent)}.g{color:var(--up)}.r{color:var(--down)}.y{color:#9a6b00}@media (prefers-color-scheme:dark){:root:not([data-theme=light]) .y{color:#e0a82e}}
.grid2{display:grid;grid-template-columns:1fr;gap:12px;margin:12px 0}@media(min-width:900px){.grid2{grid-template-columns:1fr 1fr}}.grid2 section.card{margin:0}
.score{font-size:15px;color:var(--ink2)}.score b{font-size:22px;color:var(--ink)}
.chip{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.08em;padding:2px 8px;border-radius:999px;vertical-align:middle;margin-left:6px}.chip.trad{background:var(--chip-trad);color:var(--chip-trad-ink)}.chip.modern{background:var(--chip-modern);color:var(--chip-modern-ink)}.chip.alt{background:var(--chip-alt);color:var(--chip-alt-ink)}.chip.web3{background:var(--chip-web3);color:var(--chip-web3-ink)}
.legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12.5px;color:var(--muted);margin:8px 0 0}.legend .chip{margin-left:0}
.judge{font-size:17px;line-height:1.8}.judge p{margin:0 0 10px}
details summary{cursor:pointer}
footer{margin-top:56px;font-size:12.5px;color:var(--muted);line-height:1.7;border-top:1px solid var(--border);padding-top:18px}footer a{color:var(--muted)}
h2{scroll-margin-top:64px}.note.src a{color:var(--ink2);font-weight:600}
@media(max-width:640px){section.card{overflow-x:auto}}
figure.oi rect.pos{fill:var(--s1)}figure.oi rect.neg{fill:var(--s2)}
</style></head><body><div class="shell">${CH.aside}<div class="content">${CH.topbar}
<main>
<div class="hero"><h1>${esc(title.split(' · ')[0])}<span class="issue">${esc(title.split(' · ').slice(1).join(' · '))}</span></h1>
<p class="sub">${t('每周一页 · 传统、现代、另类、Web3 四类数据 · 一个可被证伪的判断 · 生成')} ${D.generated.slice(0,16).replace('T',' ')} UTC</p></div>
${conclHtml}${authoredNote}${lightsHtml}${calHtml}${analogHtml}${cycleHtml}${STOCKS_CARD}

<h2 id="liq"><span class="no">01</span>${t('美元流动性')}${chip('trad')}${sub('USD liquidity')}</h2>
<section class="card">${liqTable}</section>
<div class="grid2">
<section class="card"><h3>${bi('财政部账户 TGA · 近 12 个月','daily, '+uYi)}</h3>${lineChart(scYi(since(tg,365)),{d:0,W:480,unit:uYi})}</section>
<section class="card"><h3>${bi('隔夜逆回购 RRP · 近 12 个月','daily, '+uYi)}</h3>${lineChart(scYi(since(rp,365)),{d:0,W:480,unit:uYi})}</section>
</div>
<section class="card"><h3>${bi('简化净流动性 · 周度 · 近 3 年','weekly, '+uYi)}</h3>${lineChart(scYi(since(nl,1100)),{d:0,unit:uYi})}</section>
<div class="grid2">
<section class="card"><h3>${bi('银行准备金余额 · 近 3 年','weekly, '+uYi)}</h3>${resLine}${lineChart(scYi(since(g('reserves'),1100)),{d:0,W:480,unit:uYi})}<p class="note">${t('银行体系里真正能动用的钱。准备金比"净流动性代理"更直接；2019 年 9 月回购危机前就是它先告急。')}</p></section>
<section class="card"><h3>${bi('回购压力 SOFR − IORB · 近 12 个月','daily, bp')}</h3>${spLine}${lineChart(since(g('repo_spread'),365),{d:0,W:480,unit:'bp'})}<p class="note">${t('隔夜回购利率高过准备金利率，说明银行间抵押借钱比把钱放美联储还贵，是流动性偏紧的早期信号。')}</p></section>
<section class="card"><h3>${bi('市场定价的利率路径 · 近 12 个月','2y − EFFR, bp')}</h3>${expLine}${lineChart(since(g('rate_exp'),365),{d:0,W:480,unit:'bp'})}<p class="note">${t('用 2 年期美债替代需授权的 CME FedWatch：低于 0 越多，市场押注的降息越多。')}</p></section>
<section class="card"><h3>${bi('10 年期实际利率 · 近 12 个月','TIPS, %')}</h3>${realLine}${lineChart(since(g('real10y'),365),{d:2,W:480,unit:'%'})}<p class="note">${t('黄金的对手盘：实际利率越高，持有不生息的黄金机会成本越高。')}</p></section>
<section class="card"><h3>${bi('美元指数（美联储广义） · 近 12 个月','daily')}</h3>${usdLine}${lineChart(since(g('usd'),365),{d:1,W:480})}<p class="note">${t('美联储 H.10 贸易加权指数，公共领域；走势与 ICE 美元指数一致但权重更全。')}</p></section>
</div>

<h2 id="us"><span class="no">02</span>${t('美股')}${chip('modern')}${sub('US equities')}</h2>
<section class="card">${eqTable}</section>
${EQ? `<div class="grid2">
<section class="card"><h3>${bi('标普 500 · 近 12 个月','daily close')}</h3>${lineChart(since(g('spx'),365),{d:0,W:480})}</section>
<section class="card"><h3>${bi('纳斯达克 100 · 近 12 个月','daily close')}</h3>${lineChart(since(g('ndx'),365),{d:0,W:480})}</section>
<section class="card"><h3>${bi('VIX 波动率 · 近 12 个月','daily close')}</h3>${vixLine}${lineChart(since(g('vix'),365),{d:1,W:480})}<p class="note">${t('标普 500 期权价格里含的未来 30 天预期波动。急跌时飙升，是美股的"保险价格"。')}</p></section>
<section class="card"><h3>${bi('比特币与纳指 100 的 90 日相关 · 近 3 年','rolling correlation of daily returns')}</h3>${corrLine}${lineChart(since(EQ.corr,1100),{d:2,W:480})}<p class="note">${t('接近 1 = 比特币跟着科技股走，宏观流动性主导；接近 0 = 走自己的行情。这个数长期在 0 和 0.7 之间来回。')}</p></section>
</div>`:''}

<h2 id="btc"><span class="no">03</span>${t('比特币资金')}${chip('modern')}${sub('Bitcoin flows')}</h2>
<section class="card"><h3>${bi('美国现货 ETF 日净流入','daily, '+uEtf)}</h3>${etfTable}${barChart(scEtf(since(etf,70)),{d:L==='en'?0:2})}</section>
${optHtmlFn()}
<div class="grid2">
<section class="card"><h3>${bi('比特币价格 · 近 12 个月','daily, USD')}</h3>${btcLine}${lineChart(since(g('btc_px'),365),{d:0,W:480,unit:t('美元')})}</section>
<section class="card"><h3>${bi('MVRV 估值冷热 · 近 12 个月','market cap ÷ realized cap')}</h3>${mvLine}${lineChart(since(g('mvrv'),365),{d:2,W:480})}<p class="note">${t('市值除以所有币最后一次移动时的总成本。低于 1 = 平均持币者亏损。')}</p></section>
<section class="card"><h3>${bi('CME 比特币期货 非商业净头寸 · 近 3 年','weekly, contracts')}</h3>${cbLine}${lineChart(since(g('cot_btc'),1100),{d:0,W:480,unit:t('张')})}<p class="note">${t('CFTC 持仓报告：对冲基金等投机盘的净多单。每张 5 BTC。')}</p></section>
<section class="card"><h3>${bi('加密恐惧与贪婪指数 · 近 12 个月','0 = 极度恐惧')}</h3>${fgLine}${lineChart(since(g('fng'),365),{d:0,W:480})}<p class="note">${t('综合波动、成交、社交热度、主导率的情绪合成指标。极端值比中间值有用。')}</p></section>
</div>

<h2 id="gold"><span class="no">04</span>${t('黄金')}${chip('trad')}${sub('Gold')}</h2>
<div class="grid2">
<section class="card"><h3>${bi('SPDR GLD 黄金持仓 · 近 12 个月','daily, '+t('吨'))}</h3>${gLine}${lineChart(since(gd,365),{d:0,W:480,unit:t('吨')})}<p class="note">${t('GLD 是全球最大的黄金 ETF，持仓变化是最快能看到的黄金 ETF 资金信号。')}</p></section>
<section class="card"><h3>${bi('金价（由 GLD 净值推算） · 近 12 个月','USD/oz')}</h3>${gpLine}${lineChart(since(g('gold_px'),365),{d:0,W:480,unit:t('美元')})}<p class="note">${t('LBMA 金价需 ICE 授权，这里用 GLD 每股净值 ÷ 每股含金量反推，误差在千分之一以内。')}</p></section>
<section class="card"><h3>${bi('COMEX 黄金期货 非商业净头寸 · 近 3 年','weekly, contracts')}</h3>${cgLine}${lineChart(since(g('cot_gold'),1100),{d:0,W:480,unit:t('张')})}<p class="note">${t('投机盘净多单。每张 100 盎司。净多创新高时上涨拥挤，回落时往往是机构在减仓。')}</p></section>
${S.cn_gold?.data?.length? `<section class="card"><h3>${bi('中国官方黄金储备','monthly, '+t('吨'))}</h3>${cnLine}${lineChart(g('cn_gold'),{d:0,W:480,unit:t('吨')})}<p class="note">${t('外管局月度公布，手工录入。')}</p></section>` : `<section class="card"><h3>${bi('全球黄金 ETF 与央行购金','monthly')}</h3>${S.gold_wgc?.data?.length? lineChart(S.gold_wgc.data,{d:0,W:480}) : `<div class="empty">${t('央行购金与全球 ETF 为月度数据，滞后约两个月，放在长期数据库，不每周更新。')}</div>`}</section>`}
</div>

<h2 id="alt"><span class="no">05</span>${t('预测市场')}${chip('alt')}${sub('What the betting markets price')}</h2>
${pmHtml}

<h2 id="web3"><span class="no">06</span>${t('链上美元')}${chip('web3')}${sub('On-chain dollars')}</h2>
<section class="card"><h3>${bi('美元稳定币总供应 · 近 12 个月','daily, '+uYi)}</h3>${stLine}${lineChart(scYi(since(st,365)),{d:0,unit:uYi})}<p class="note">${t('链上美元的总量。扩张说明有新钱进场，收缩说明资金在离开加密体系。')}</p></section>
<div class="grid2">
${mixHtml}
<section class="card"><h3>${bi('DeFi 总锁仓 TVL · 近 12 个月','daily, '+uYi)}</h3>${tvLine}${lineChart(scYi(since(g('tvl'),365)),{d:0,W:480,unit:uYi})}<p class="note">${t('锁在链上协议里的资产总值，含价格效应，看方向不看绝对值。')}</p></section>
</div>

<h2 id="call"><span class="no">07</span>${t('本周结论')}${sub("This week's verdict")}</h2>
<section class="card judge">${sec('判断').split(/\n\n+/).map(p=>`<p>${esc(p)}</p>`).join('')}</section>
<section class="card"><h3>${bi('什么情况下我会改判断','What would change my mind')}</h3>
<table><thead><tr><th>${bi('观察条件','Condition')}</th><th style="text-align:left">${bi('对判断的影响','Effect')}</th></tr></thead><tbody>${condRows.map(([c,e])=>`<tr><td>${esc(c)}</td><td style="text-align:left">${esc(e||'')}</td></tr>`).join('')}</tbody></table></section>
<section class="card"><h3>${bi('上期复盘','Review of last call')}</h3>${sec('复盘').split('\n').filter(l=>l.trim()).map(l=>`<p style="margin:4px 0">${esc(l.replace(/^-\s*/,''))}</p>`).join('')}</section>
${SCORE[L]}
${sec('备注') ? `<section class="card"><h3>${bi('备注','Notes')}</h3>${sec('备注').split('\n').filter(Boolean).map(l=>`<p class="note" style="margin:4px 0">${esc(l.replace(/^-\s*/,''))}</p>`).join('')}</section>`:''}
${archiveHtml}
<footer><div class="legend">${chip('trad')} ${t('美联储、财政部、美债、CFTC')} &nbsp; ${chip('modern')} ${t('ETF、Coin Metrics、美元指数')} &nbsp; ${chip('alt')} ${t('预测市场、情绪')} &nbsp; ${chip('web3')} ${t('稳定币、DeFi、链上估值')}</div><br>
<b>${t('数据来源 Sources')}</b><br>${Object.values(S).filter(s=>s.url).map(s=>`${L==='en'?s.name_en:`${s.name_zh} <span class="en">${s.name_en}</span>`} — <a href="${s.url}">${srcName(s.source)}</a>`).join('<br>')}<br>${t('预测市场')} — <a href="https://polymarket.com">Polymarket</a> · <a href="https://kalshi.com">Kalshi</a>${OP?`<br>${t('比特币期权')} — <a href="${OP.url}">Deribit</a>`:''}<br>
${t('净流动性 = 美联储总资产 − TGA − 隔夜逆回购（计算值）。本页为研究记录，不构成投资建议。')}</footer>
</main></div></div>
${spyScript}
<script>
document.querySelectorAll('figure.chart:not(.bar)').forEach(f=>{const c=JSON.parse(f.querySelector('script').textContent);const svg=f.querySelector('svg'),tip=f.querySelector('.tip'),hv=f.querySelector('.hover'),xh=f.querySelector('.xh'),hd=f.querySelector('.hdot');
const iw=c.W-c.m.l-c.m.r,ih=c.H-c.m.t-c.m.b;const X=t=>c.m.l+(t-c.x0)/(c.x1-c.x0)*iw,Y=v=>c.m.t+(1-(v-c.y0)/(c.y1-c.y0))*ih;
svg.addEventListener('mousemove',e=>{const r=svg.getBoundingClientRect();const px=(e.clientX-r.left)/r.width*c.W;const t=c.x0+(px-c.m.l)/iw*(c.x1-c.x0);let i=0,b=1e99;c.x.forEach((x,k)=>{const d=Math.abs(x-t);if(d<b){b=d;i=k;}});
const x=X(c.x[i]),y=Y(c.y[i]);hv.style.display='';xh.setAttribute('x1',x);xh.setAttribute('x2',x);hd.setAttribute('cx',x);hd.setAttribute('cy',y);
tip.style.display='';tip.style.left=(x/c.W*100)+'%';tip.style.top=(y/c.H*r.height)+'px';tip.textContent=c.dates[i]+'  '+c.y[i].toLocaleString('en-US',{maximumFractionDigits:c.d})+' '+c.unit;});
svg.addEventListener('mouseleave',()=>{hv.style.display='none';tip.style.display='none';});});
</script></body></html>`;
return punct(html); }

// ---------- driver: 当期 → index.html (zh) and en/index.html; 周报/归档/YYYY-MM-DD.md → issues/ (data truncated to that date) ----------
const ALL = D.series;
// Track record: every issue's 复盘 / Review entries tagged 【对】【错】【未触发】 (or [hit] [miss] [n/a] in English files)
const SCORE={zh:'',en:''}; { const files=[path.join(ROOT,'周报/当期.md')]; const ad=path.join(ROOT,'周报/归档'); if(fs.existsSync(ad)) for(const f of fs.readdirSync(ad)) if(/^\d{4}-\d{2}-\d{2}\.md$/.test(f)) files.push(path.join(ad,f));
  let ok=0,bad=0,na=0; for(const f of files){ const txt=fs.readFileSync(f,'utf8'); const m=txt.match(/## 复盘\n([\s\S]*?)(?=\n## |$)/); if(!m) continue; ok+=(m[1].match(/【对】/g)||[]).length; bad+=(m[1].match(/【错】/g)||[]).length; na+=(m[1].match(/【未触发】/g)||[]).length; }
  const n=ok+bad; if(n+na>0){ SCORE.zh=`<section class="card"><h3>判断记分板 <span class="en">Track record</span></h3><p class="score"><b>${n?Math.round(ok/n*100):0}%</b> 命中率 · 对 ${ok} · 错 ${bad} · 未触发 ${na} <span class="en">across ${files.length} issues</span></p><p class="note">统计口径：每期「复盘」里逐条标注【对】【错】【未触发】，脚本自动累计，从第一期开始，不删不改。</p></section>`;
    SCORE.en=`<section class="card"><h3>Track record</h3><p class="score"><b>${n?Math.round(ok/n*100):0}%</b> hit rate · ${ok} right · ${bad} wrong · ${na} not triggered <span class="en">across ${files.length} issues</span></p><p class="note">How it is counted: every issue's review tags each prior condition as right, wrong or not triggered; the script totals them from issue 001 onward. Nothing is deleted or edited.</p></section>`; } }
const cutSeries = (upto) => Object.fromEntries(Object.entries(ALL).map(([k,v])=>[k,{...v,data:v.data.filter(r=>r.date<=upto)}]));
const issueDate = md => (md.match(/^# (\d{4}-\d{2}-\d{2})/m)||[])[1];
const archDir=path.join(ROOT,'周报/归档'); const arch=fs.existsSync(archDir)? fs.readdirSync(archDir).filter(f=>/^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().reverse() : [];
const readIssue=(zhPath, L)=>{ const zh=fs.readFileSync(zhPath,'utf8'); if(L!=='en') return {md:zh, fallback:false}; const enPath=zhPath.replace(/\.md$/,'.en.md'); if(fs.existsSync(enPath)) return {md:normalizeEn(fs.readFileSync(enPath,'utf8'), zh), fallback:false}; return {md:zh, fallback:true}; };
// English issue files may use English headings; map them onto the Chinese section names the renderer looks for. Title line is shared with the Chinese file when missing.
const normalizeEn=(en, zh)=>{ const map={'Conclusion':'结论','Summary':'结论','One line':'结论','Call':'判断','Verdict':'判断','Conditions':'条件','Calendar':'日历','Review':'复盘','Notes':'备注'}; let s=en; for(const [e,z] of Object.entries(map)) s=s.replace(new RegExp(`^## ${e}\\b.*$`,'m'),`## ${z}`); if(!/^# /m.test(s)) s=(zh.match(/^# .+$/m)||[''])[0]+'\n\n'+s; return s; };
const cur = fs.readFileSync(path.join(ROOT,'周报/当期.md'),'utf8'); const curDate = issueDate(cur) || new Date().toISOString().slice(0,10);
const archiveList = (rel, L) => arch.length ? `<section class="card"><h3>${L==='en'?'Past issues':'往期 <span class="en">Past issues</span>'}</h3>${arch.map(f=>{const d=f.slice(0,10); const tt=(fs.readFileSync(path.join(archDir,f),'utf8').match(/^# (.+)$/m)||[,d])[1]; return `<p style="margin:4px 0"><a href="${rel}issues/${d}.html">${esc(tt)}</a></p>`;}).join('')}<p class="note"><a href="${rel}index.html">${L==='en'?'Latest issue':'最新一期 Latest'}</a></p></section>` : '';
for(const L of ['zh','en']){
  const base = L==='en'? path.join(ROOT,'site/en') : path.join(ROOT,'site'); fs.mkdirSync(path.join(base,'issues'),{recursive:true});
  const {md,fallback}=readIssue(path.join(ROOT,'周报/当期.md'), L);
  const html = render(md, ALL, Date.now(), archiveList('', L), findAnalogs(ALL), {L, rel:'', selfPath:'index.html', authoredFallback:fallback, CYCLE:cyclePosition(ALL), OPT:D.options||null});
  fs.writeFileSync(path.join(base,'index.html'), html); console.log('[build]', path.relative(ROOT,path.join(base,'index.html')), (html.length/1024).toFixed(0)+'KB', '(当期', curDate+')');
  for(const f of arch){ const d=f.slice(0,10); const {md:amd,fallback:af}=readIssue(path.join(archDir,f), L); const upto=new Date(new Date(d).getTime()+2*864e5).toISOString().slice(0,10);
    const h=render(amd, cutSeries(upto), new Date(d).getTime(), archiveList('../', L), findAnalogs(cutSeries(upto)), {L, rel:'../', selfPath:`issues/${d}.html`, authoredFallback:af, CYCLE:cyclePosition(cutSeries(upto)), OPT:null}); fs.writeFileSync(path.join(base,'issues',d+'.html'), h); console.log('[build]', path.relative(ROOT,path.join(base,'issues',d+'.html'))); }
}
