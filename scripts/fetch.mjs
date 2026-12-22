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
// 4. 美联储总资产 (周度, 周三, 百万美元) — 每小时解析 H.4.1 当期页; 有缺周时下载美联储官方整包 (FRB_h41_xml.zip, 序列 RESPPA_N.WW) 一次性回填
function parseH41(html){
  const m=html.match(/Total assets[\s\S]{0,1500}?([0-9]{1,3}(?:,[0-9]{3})+)/); if(!m) return null;
  // 页面里同时出现发布日(周四)和数据日(周三), 取第一个是周三的日期
  const dates=[...html.matchAll(/([A-Z][a-z]{2} \d{1,2}, \d{4})/g)].map(x=>new Date(x[1]+' UTC')).filter(d=>!isNaN(d));
  const wed=dates.find(d=>d.getUTCDay()===3); if(!wed) return null;
  return { date:wed.toISOString().slice(0,10), value:+( +m[1].replace(/,/g,'')/100).toFixed(2) };
}
async function fedBackfillFromZip(){
  const os=await import('node:os'); const {execFileSync}=await import('node:child_process');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'h41-')); const zip=path.join(tmp,'h41.zip');
  const c=new AbortController(); const t=setTimeout(()=>c.abort(),180000);
  try{ const r=await fetch('https://www.federalreserve.gov/releases/h41/data/FRB_h41_xml.zip',{headers:UA,signal:c.signal}); if(!r.ok) throw new Error('HTTP '+r.status);
    fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer())); } finally{ clearTimeout(t); }
  const xml=execFileSync('unzip',['-p',zip,'H41_data.xml'],{maxBuffer:1024*1024*1024}).toString('utf8');
  const i=xml.indexOf('SERIES_NAME="RESPPA_N.WW"'); if(i<0) throw new Error('RESPPA_N.WW not found'); const blk=xml.slice(i, xml.indexOf('</kf:Series>',i));
  const rows=[]; for(const o of blk.matchAll(/<frb:Obs [^>]*?OBS_VALUE="([^"]+)"[^>]*?TIME_PERIOD="(\d{4}-\d{2}-\d{2})"/g)){ if(o[2]>=SINCE && /^\d+(\.\d+)?$/.test(o[1]) && +o[1]>0) rows.push({date:o[2], value:+(o[1]/100).toFixed(2)}); }
  fs.rmSync(tmp,{recursive:true,force:true}); return rows;
}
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
