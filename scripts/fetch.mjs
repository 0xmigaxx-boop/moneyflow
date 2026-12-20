// 抓取一手数据 → data/series.json  (node >=18)
// 单位：全部换算成 亿美元 (1e8 USD)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const UA = {'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36'};
const SINCE = '2024-01-01';
const out = { generated: new Date().toISOString(), series: {}, notes: [] };
const log = (...a)=>console.log('[fetch]',...a);
async function getText(url, ms=45000){ const c=new AbortController(); const t=setTimeout(()=>c.abort(),ms);
  try{ const r=await fetch(url,{headers:UA,signal:c.signal}); if(!r.ok) throw new Error('HTTP '+r.status); return await r.text(); } finally{ clearTimeout(t);} }
const readCSV = f => fs.existsSync(f) ? fs.readFileSync(f,'utf8').trim().split(/\r?\n/).slice(1).filter(l=>l && !l.startsWith('#')).map(l=>{const [date,v]=l.split(',');return {date:date.trim(), value:+v};}) : [];
const writeCSV = (f, rows, hdr) => fs.writeFileSync(f, hdr+'\n'+rows.map(r=>`${r.date},${r.value}`).join('\n')+'\n');
const dedupeSort = rows => Object.values(Object.fromEntries(rows.map(r=>[r.date,r]))).sort((a,b)=>a.date<b.date?-1:1);

// 1. TGA 财政部一般账户 (日度, 百万美元) — 美国财政部 Fiscal Data API, 公共领域
async function tga(){
  const url=`https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance?filter=account_type:eq:Treasury%20General%20Account%20(TGA)%20Closing%20Balance,record_date:gte:${SINCE}&sort=record_date&page[size]=10000&fields=record_date,open_today_bal`;
  const j=JSON.parse(await getText(url));
  out.series.tga={ name_zh:'财政部一般账户 TGA', name_en:'Treasury General Account', unit:'亿美元', freq:'daily',
    source:'U.S. Treasury Fiscal Data (DTS)', url:'https://fiscaldata.treasury.gov/datasets/daily-treasury-statement/',
    data:j.data.map(r=>({date:r.record_date, value:+(r.open_today_bal/100).toFixed(2)})) };
  log('tga', out.series.tga.data.length, 'rows, last', out.series.tga.data.at(-1));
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
// 4. 美联储总资产 (周度, 周三, 百万美元) — H.4.1 当期页解析 + 本地累积 CSV (+ FRED 备援, 国内网络常连不上)
async function fed(){
  const f=path.join(ROOT,'data/fed_assets.csv'); let rows=readCSV(f);
  try{ const html=await getText('https://www.federalreserve.gov/releases/h41/current/h41.htm');
    const m=html.match(/Total assets[\s\S]{0,1500}?([0-9]{1,3}(?:,[0-9]{3})+)/); const d=html.match(/Wednesday<[^>]*>\s*<[^>]*>?\s*([A-Z][a-z]{2} \d{1,2}, \d{4})/) || html.match(/([A-Z][a-z]{2} \d{1,2}, \d{4})/);
    if(m&&d){ const date=new Date(d[1]+' UTC').toISOString().slice(0,10); const value=+( +m[1].replace(/,/g,'')/100).toFixed(2); rows.push({date,value}); log('fed h41 current', date, value); }
  }catch(e){ out.notes.push('H.4.1 当期页抓取失败: '+e.message); }
  try{ const csv=await getText('https://fred.stlouisfed.org/graph/fredgraph.csv?id=WALCL',15000);
    if(csv.startsWith('observation_date')||csv.startsWith('DATE')){ for(const l of csv.trim().split('\n').slice(1)){ const [d,v]=l.split(','); if(d>=SINCE && v!=='.') rows.push({date:d,value:+(v/100).toFixed(2)}); } log('fed FRED backfill ok'); }
  }catch(e){ out.notes.push('FRED 不可达(国内网络正常现象)，美联储总资产只累积每周当期值'); }
  rows=dedupeSort(rows); writeCSV(f,rows,'date,value_yi_usd');
  out.series.fed={ name_zh:'美联储总资产', name_en:'Fed total assets', unit:'亿美元', freq:'weekly(Wed)',
    source:'Federal Reserve H.4.1', url:'https://www.federalreserve.gov/releases/h41/', data:rows };
}
// 5. 比特币现货 ETF 日净流入 (百万美元) — Farside 禁止抓取(Cloudflare 403)，手工 CSV: data/manual/etf_flows.csv
async function etf(){
  const rows=readCSV(path.join(ROOT,'data/manual/etf_flows.csv')).map(r=>({date:r.date, value:+(r.value/100).toFixed(3)}));
  out.series.etf={ name_zh:'比特币现货 ETF 净流入', name_en:'US spot Bitcoin ETF net flow', unit:'亿美元/日', freq:'daily(manual)',
    source:'Farside Investors (手工录入)', url:'https://farside.co.uk/btc/', data:dedupeSort(rows) };
  log('etf manual', rows.length,'rows');
}
// 6. 黄金 ETF 持仓 (吨) — 手工 CSV: data/manual/gold_etf.csv (世界黄金协会条款限制商用抓取，只手工记录公开数字并注明出处)
async function gold(){
  const rows=readCSV(path.join(ROOT,'data/manual/gold_etf.csv'));
  out.series.gold={ name_zh:'全球黄金 ETF 持仓', name_en:'Global gold ETF holdings', unit:'吨', freq:'weekly(manual)',
    source:'World Gold Council (手工录入)', url:'https://www.gold.org/goldhub/data/gold-etfs-holdings-and-flows', data:dedupeSort(rows) };
}
for (const fn of [tga,rrp,stable,fed,etf,gold]) { try{ await fn(); }catch(e){ out.notes.push(fn.name+' 失败: '+e.message); console.error(fn.name,e.message);} }
// 净流动性 = 美联储总资产 − TGA − RRP，按周三对齐
const byDate = s => Object.fromEntries((out.series[s]?.data||[]).map(r=>[r.date,r.value]));
const T=byDate('tga'), R=byDate('rrp'); const nl=[];
const lastOnOrBefore=(m,d)=>{ let k=Object.keys(m).filter(x=>x<=d).sort().at(-1); return k? m[k] : undefined; };
for(const r of (out.series.fed?.data||[])){ const t=lastOnOrBefore(T,r.date), p=lastOnOrBefore(R,r.date); if(t!==undefined&&p!==undefined) nl.push({date:r.date, value:+(r.value-t-p).toFixed(2), fed:r.value, tga:t, rrp:p}); }
out.series.netliq={ name_zh:'简化净流动性 = 总资产 − TGA − RRP', name_en:'Net liquidity proxy', unit:'亿美元', freq:'weekly(Wed)', source:'计算值', url:'', data:nl };
fs.writeFileSync(path.join(ROOT,'data/series.json'), JSON.stringify(out,null,1));
log('written data/series.json; notes:', out.notes);
