// 抓取一手数据 → data/series.json  (node >=18)
// 单位：全部换算成 亿美元 (1e8 USD)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { makeSources } from './sources.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UA = {'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36'};
const SINCE = '2017-01-01';   // 历史相似周需要跨越至少两轮周期
const out = { generated: new Date().toISOString(), series: {}, notes: [] };
const log = (...a)=>console.log('[fetch]',...a);
async function getText(url, ms=45000){ const c=new AbortController(); const t=setTimeout(()=>c.abort(),ms);
  try{ const r=await fetch(url,{headers:UA,signal:c.signal}); if(!r.ok) throw new Error('HTTP '+r.status); return await r.text(); } finally{ clearTimeout(t);} }
const readCSV = f => fs.existsSync(f) ? fs.readFileSync(f,'utf8').trim().split(/\r?\n/).slice(1).filter(l=>l && !l.startsWith('#')).map(l=>{const [date,v]=l.split(',');return {date:date.trim(), value:+v};}) : [];
const writeCSV = (f, rows, hdr) => fs.writeFileSync(f, hdr+'\n'+rows.map(r=>`${r.date},${r.value}`).join('\n')+'\n');
const dedupeSort = rows => Object.values(Object.fromEntries(rows.map(r=>[r.date,r]))).sort((a,b)=>a.date<b.date?-1:1);
// 本地 .env (不入库) → 环境变量; 云端用 GitHub Secrets
try{ for(const l of fs.readFileSync(path.join(ROOT,'.env'),'utf8').split('\n')){ const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if(m && !process.env[m[1]]) process.env[m[1]]=m[2].replace(/^["']|["']$/g,''); } }catch{}
const SRC = makeSources({ out, getText, SINCE, UA, log, ROOT, readCSV, writeCSV, dedupeSort });

// 1. TGA 财政部一般账户 (日度, 百万美元) — 美国财政部 Fiscal Data API, 公共领域
async function tga(){
  // 账户名随年代变化: ≤2021-09 "Federal Reserve Account" (取 close_today_bal), 2021-10~2022-04-15 "Treasury General Account (TGA)" (close_today_bal), 之后 "...(TGA) Closing Balance" (open_today_bal 字段即为收盘余额)
  const base='https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance?sort=record_date&page[size]=10000&fields=record_date,account_type,open_today_bal,close_today_bal&filter=record_date:gte:'+SINCE+',account_type:eq:';
  const rows=[];
  for(const [name,field] of [['Federal Reserve Account','close_today_bal'],['Treasury General Account (TGA)','close_today_bal'],['Treasury General Account (TGA) Closing Balance','open_today_bal']]){
    const j=JSON.parse(await getText(base+encodeURIComponent(name))); for(const r of j.data){ const v=+r[field]; if(isFinite(v)&&v>0) rows.push({date:r.record_date, value:+(v/100).toFixed(2)}); } }
  out.series.tga={ name_zh:'财政部一般账户 TGA', name_en:'Treasury General Account', unit:'亿美元', freq:'daily',
    source:'U.S. Treasury Fiscal Data (DTS)', url:'https://fiscaldata.treasury.gov/datasets/daily-treasury-statement/', data:dedupeSort(rows) };
  log('tga', out.series.tga.data.length, 'rows, first', out.series.tga.data[0], 'last', out.series.tga.data.at(-1));
}
// 2. 隔夜逆回购 ON RRP (日度, 美元) — 纽约联储 Markets API
async function rrp(){
  const url=`https://markets.newyorkfed.org/api/rp/reverserepo/propositions/search.json?startDate=${SINCE}`;
  const j=JSON.parse(await getText(url));
  const rows=j.repo.operations.filter(o=>o.operationType==='Reverse Repo').map(o=>({date:o.operationDate, value:+(o.totalAmtAccepted/1e8).toFixed(2)}));
  out.series.rrp={ name_zh:'隔夜逆回购 ON RRP', name_en:'Overnight Reverse Repo', unit:'亿美元', freq:'daily',
    source:'Federal Reserve Bank of New York', url:'https://www.newyorkfed.org/markets/desk-operations/reverse-repo', data:dedupeSort(rows) };
  log('rrp', rows.length, 'rows, last', out.series.rrp.data.at(-1));
}
// 3. 稳定币总供应 (日度, 美元) — DefiLlama 开放 API
async function stable(){
  const j=JSON.parse(await getText('https://stablecoins.llama.fi/stablecoincharts/all'));
  const rows=j.map(x=>({date:new Date(x.date*1000).toISOString().slice(0,10), value:+(x.totalCirculatingUSD.peggedUSD/1e8).toFixed(2)})).filter(r=>r.date>=SINCE);
  out.series.stable={ name_zh:'美元稳定币总供应', name_en:'USD stablecoin supply', unit:'亿美元', freq:'daily',
    source:'DefiLlama', url:'https://defillama.com/stablecoins', data:dedupeSort(rows) };
  log('stable', rows.length, 'rows, last', rows.at(-1));
}
// 4. 美联储总资产 (周度, 周三, 百万美元) — 每小时解析 H.4.1 当期页; 有缺周时下载美联储官方整包 (FRB_h41_xml.zip, 序列 RESPPA_N.WW) 一次性回填
function parseH41(html){
  const m=html.match(/Total assets[\s\S]{0,1500}?([0-9]{1,3}(?:,[0-9]{3})+)/); if(!m) return null;
  // 页面里同时出现发布日(周四)和数据日(周三), 取第一个是周三的日期
  const dates=[...html.matchAll(/([A-Z][a-z]{2} \d{1,2}, \d{4})/g)].map(x=>new Date(x[1]+' UTC')).filter(d=>!isNaN(d));
  const wed=dates.find(d=>d.getUTCDay()===3); if(!wed) return null;
  return { date:wed.toISOString().slice(0,10), value:+( +m[1].replace(/,/g,'')/100).toFixed(2) };
}
async function fedBackfillFromZip(){ return SRC.frbSeries(await SRC.getH41(),'RESPPA_N.WW').filter(r=>r.value>0).map(r=>({date:r.date, value:SRC.musd(r.value)})); }
async function fed(){
  const f=path.join(ROOT,'data/fed_assets.csv'); let rows=readCSV(f);
  try{ const r=parseH41(await getText('https://www.federalreserve.gov/releases/h41/current/h41.htm'));
    if(r){ rows.push(r); log('fed h41 current', r.date, r.value); }
  }catch(e){ out.notes.push('H.4.1 当期页抓取失败: '+e.message); }
  // 缺周检测: 自 SINCE 起每个周三 (最近一周允许尚未发布)
  const have=new Set(rows.map(r=>r.date)); const miss=[]; const cutoff=new Date(Date.now()-8*864e5);
  for(let d=new Date(SINCE+'T00:00:00Z'); d<cutoff; d.setUTCDate(d.getUTCDate()+1)){ if(d.getUTCDay()===3 && !have.has(d.toISOString().slice(0,10))) miss.push(d.toISOString().slice(0,10)); }
  if(miss.length){ try{ const z=await fedBackfillFromZip(); rows.push(...z); log('fed zip backfill', z.length, 'rows for', miss.length, 'missing weeks'); }
    catch(e){ out.notes.push('H.4.1 整包回填失败: '+e.message); } }
  rows=dedupeSort(rows); writeCSV(f,rows,'date,value_yi_usd');
  out.series.fed={ name_zh:'美联储总资产', name_en:'Fed total assets', unit:'亿美元', freq:'weekly(Wed)',
    source:'Federal Reserve H.4.1', url:'https://www.federalreserve.gov/releases/h41/', data:rows };
}
// 5. 比特币现货 ETF 日净流入 (百万美元) — Farside 禁止抓取(Cloudflare 403)，手工 CSV: data/manual/etf_flows.csv
async function etf(){
  const api=await SRC.etfApi(); const man=readCSV(path.join(ROOT,'data/manual/etf_flows.csv'));
  const rows=dedupeSort(api.concat(man)).map(r=>({date:r.date, value:+(r.value/100).toFixed(3)}));   // 手工同日覆盖 API
  const auto=api.length>0;
  out.series.etf={ name_zh:'比特币现货 ETF 净流入', name_en:'US spot Bitcoin ETF net flow', unit:'亿美元/日', freq: auto? 'daily' : 'daily(manual)',
    source: auto? (process.env.SOSOVALUE_API_KEY? 'SoSoValue API' : 'CoinGlass API')+' · Farside 手工核对' : 'Farside Investors (手工录入)', url: auto? 'https://sosovalue.com/assets/etf/us-btc-spot' : 'https://farside.co.uk/btc/', data:rows };
  log('etf', rows.length, 'rows (api', api.length, ', manual', man.length, ')');
}
// 6. 黄金 ETF 持仓 (吨) — 自动: SPDR GLD 官方历史数据 (api.spdrgoldshares.com, xlsx, 日度) ; 手工: data/manual/gold_etf.csv (世界黄金协会全球口径, 条款限制抓取)
async function gld(){
  const os=await import('node:os'); const {execFileSync}=await import('node:child_process');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gld-')); const x=path.join(tmp,'gld.xlsx');
  const c=new AbortController(); const t=setTimeout(()=>c.abort(),90000);
  try{ const r=await fetch('https://api.spdrgoldshares.com/api/v1/historical-archive?product=gld&exchange=NYSE&lang=en',{headers:{...UA,Referer:'https://www.spdrgoldshares.com/'},signal:c.signal}); if(!r.ok) throw new Error('HTTP '+r.status);
    fs.writeFileSync(x, Buffer.from(await r.arrayBuffer())); } finally{ clearTimeout(t); }
  const unz=n=>execFileSync('unzip',['-p',x,n],{maxBuffer:256*1024*1024}).toString('utf8');
  const strs=[...unz('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>m[1].replace(/<[^>]+>/g,''));
  const sheet=unz('xl/worksheets/sheet2.xml'); const rows=[]; let cols=null;
  const MON={Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
  for(const r of sheet.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)){
    const cells={}; for(const m of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*)>([\s\S]*?)<\/c>/g)){ const v=m[3].match(/<v>(.*?)<\/v>/); let val=v?v[1]:''; if(/t="s"/.test(m[2])) val=strs[+val]; cells[m[1]]=val; }
    if(!cols){ cols={}; for(const [k,v] of Object.entries(cells)){ if(v==='Date') cols.date=k; if(v==='Tonnes of Gold') cols.t=k; if(v==='Ounces of Gold per Share') cols.oz=k; if(/^NAV\/Share/.test(v)) cols.nav=k; } if(!cols.date||!cols.t) cols=null; continue; }
    const dm=(cells[cols.date]||'').match(/^(\d{1,2})-([A-Z][a-z]{2})-(\d{4})$/); const v=+cells[cols.t]; if(!dm||!(v>0)) continue;
    const date=`${dm[3]}-${MON[dm[2]]}-${dm[1].padStart(2,'0')}`; const oz=+cells[cols.oz], nav=+cells[cols.nav]; const px=(oz>0&&nav>0)? +(nav/oz).toFixed(2) : null; if(date>=SINCE) rows.push({date,value:+v.toFixed(2),px});
  }
  fs.rmSync(tmp,{recursive:true,force:true}); if(!rows.length) throw new Error('no rows parsed'); return dedupeSort(rows);
}
async function gold(){
  try{ const rows=await gld(); log('gold GLD', rows.length, 'rows, last', rows.at(-1));
    out.series.gold={ name_zh:'SPDR GLD 黄金持仓', name_en:'SPDR Gold Shares holdings', unit:'吨', freq:'daily',
      source:'SPDR Gold Shares (State Street / World Gold Trust Services) 历史数据', url:'https://www.spdrgoldshares.com/usa/historical-data/', data:rows.map(({date,value})=>({date,value})) };
    out.series.gold_px={ name_zh:'金价 (由 GLD 净值 ÷ 每股含金量推算)', name_en:'Gold price implied by GLD NAV', unit:'美元/盎司', freq:'daily',
      source:'SPDR Gold Shares 历史数据 (NAV/Share ÷ Ounces per Share, 10:30 纽约时间)', url:'https://www.spdrgoldshares.com/usa/historical-data/', data:rows.filter(r=>r.px).map(r=>({date:r.date, value:r.px})) };
  }catch(e){ out.notes.push('GLD 历史数据抓取失败: '+e.message); }
  const wgc=dedupeSort(readCSV(path.join(ROOT,'data/manual/gold_etf.csv')));
  if(wgc.length) out.series.gold_wgc={ name_zh:'全球黄金 ETF 持仓', name_en:'Global gold ETF holdings', unit:'吨', freq:'weekly(manual)',
    source:'World Gold Council (手工录入)', url:'https://www.gold.org/goldhub/data/gold-etfs-holdings-and-flows', data:wgc };
}
for (const fn of [tga,rrp,stable,fed,etf,gold,SRC.reserves,SRC.rates,SRC.srf,SRC.yields,SRC.dollar,SRC.cot,SRC.coinmetrics,SRC.cnGold,SRC.pm,SRC.fng,SRC.defi,SRC.equities,SRC.deribit]) { try{ await fn(); }catch(e){ out.notes.push(fn.name+' 失败: '+e.message); console.error(fn.name,e.message);} }
// 净流动性 = 美联储总资产 − TGA − RRP，按周三对齐
const byDate = s => Object.fromEntries((out.series[s]?.data||[]).map(r=>[r.date,r.value]));
const T=byDate('tga'), R=byDate('rrp'); const nl=[];
const lastOnOrBefore=(m,d)=>{ let k=Object.keys(m).filter(x=>x<=d).sort().at(-1); return k? m[k] : undefined; };
for(const r of (out.series.fed?.data||[])){ const t=lastOnOrBefore(T,r.date), p=lastOnOrBefore(R,r.date); if(t!==undefined&&p!==undefined) nl.push({date:r.date, value:+(r.value-t-p).toFixed(2), fed:r.value, tga:t, rrp:p}); }
out.series.netliq={ name_zh:'简化净流动性 = 总资产 − TGA − RRP', name_en:'Net liquidity proxy', unit:'亿美元', freq:'weekly(Wed)', source:'计算值', url:'', data:nl };
// 市场定价的利率路径 = 2 年期美债 − 联邦基金有效利率 (bp); 负值 = 市场在定价降息
const EF=byDate('effr'); const re=[]; for(const r of (out.series.ust2y?.data||[])){ const e=lastOnOrBefore(EF,r.date); if(e!==undefined) re.push({date:r.date, value:Math.round((r.value-e)*100), y2:r.value, effr:e}); }
out.series.rate_exp={ name_zh:'2 年期美债 − 联邦基金利率', name_en:'2y yield minus EFFR', unit:'bp', freq:'daily', source:'计算值 (美国财政部 · 纽约联储)', url:'', data:re };
fs.writeFileSync(path.join(ROOT,'data/series.json'), JSON.stringify(out,null,1));
log('written data/series.json; notes:', out.notes);
