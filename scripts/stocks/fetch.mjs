// 个股自动数据：Yahoo（无 key：两年日线 OHLCV）+ Alpha Vantage（免费 key：公司概览、内部人交易，价格兜底）+ Finnhub（可选 key：文件列表、财报日、新闻、指标）。无 key 时保留手工 JSON 与上次数据。
// 输出 data/stocks/<T>.json  { px:[{date,close,volume}], finnhub:{insiders,filings,earnings,news}, generated }
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
try{ for(const l of fs.readFileSync(path.join(ROOT,'.env'),'utf8').split('\n')){ const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if(m && !process.env[m[1]]) process.env[m[1]]=m[2].replace(/^["']|["']$/g,''); } }catch{}
const UA={'User-Agent':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36'};
const log=(...a)=>console.log('[stocks]',...a);
async function getJSON(url, headers={}, ms=30000){ const c=new AbortController(); const t=setTimeout(()=>c.abort(),ms); try{ const r=await fetch(url,{headers:{...UA,...headers},signal:c.signal}); if(!r.ok) throw new Error('HTTP '+r.status); return await r.json(); } finally{ clearTimeout(t); } }
const tickers = fs.readdirSync(path.join(ROOT,'股票')).filter(f=>f.endsWith('.json')).map(f=>f.replace('.json',''));
fs.mkdirSync(path.join(ROOT,'data/stocks'),{recursive:true});
const FH=process.env.FINNHUB_API_KEY;
for(const t of tickers){
  const f=path.join(ROOT,'data/stocks',t+'.json'); const prev=fs.existsSync(f)? JSON.parse(fs.readFileSync(f,'utf8')) : {};
  const out={ ticker:t, generated:new Date().toISOString(), px:prev.px||[], finnhub:prev.finnhub||null, notes:[] };
  // 价格首选 Yahoo 图表接口（无 key，两年日线 OHLCV，可画 K 线）；失败则保留上次数据，再由 Alpha Vantage 补收盘价
  try{ await new Promise(r=>setTimeout(r,1500)); const j=await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(t)}?range=2y&interval=1d`,{'User-Agent':'Mozilla/5.0'}); /* Yahoo 对完整浏览器 UA 返回 429，短 UA 正常 */ const r=j.chart.result[0]; const q=r.indicators.quote[0];
    const rows=r.timestamp.map((ts,i)=>({date:new Date(ts*1000).toISOString().slice(0,10), open:q.open[i], high:q.high[i], low:q.low[i], close:q.close[i], volume:q.volume[i]||0})).filter(x=>x.close>0&&x.open>0&&x.high>0&&x.low>0);
    if(rows.length>=5){ const m=new Map((prev.px||[]).map(r=>[r.date,r])); for(const x of rows) m.set(x.date,x); out.px=[...m.values()].sort((a,b)=>a.date<b.date?-1:1); out.px_source='Yahoo Finance'; out.px_ok=true; log(t,'px yahoo',rows.length,'rows, total',out.px.length,'last',out.px.at(-1)); }
  }catch(e){ out.notes.push('Yahoo 价格失败: '+e.message); log(t,'yahoo failed',e.message); }
  // 价格与基本面：Alpha Vantage（免费 key，每日 25 次），每 20 小时抓一次；无 key 时保留上次数据
  const AV=process.env.ALPHAVANTAGE_API_KEY; const fresh = prev.av_at && (Date.now()-new Date(prev.av_at).getTime()) < 20*3600e3;
  // 免费档限制：outputsize=full 为付费参数，只取最近 100 个交易日（compact），与已有数据按日期合并累积；每次调用间隔 13 秒避开每分钟限速
  if(AV && !fresh){ const av=async fn=>{ await new Promise(r=>setTimeout(r,13000)); const j=await getJSON(`https://www.alphavantage.co/query?function=${fn}&symbol=${t}&apikey=${AV}&outputsize=compact`); if(j.Note||j.Information) throw new Error((j.Note||j.Information).slice(0,80)); return j; };
    if(!out.px_ok) try{ const j=await av('TIME_SERIES_DAILY'); const ts=j['Time Series (Daily)']||{};
      const m=new Map((prev.px||[]).map(r=>[r.date,r])); for(const [d,v] of Object.entries(ts)) m.set(d,{date:d, open:+v['1. open'], high:+v['2. high'], low:+v['3. low'], close:+v['4. close'], volume:+v['5. volume']||0});
      const px=[...m.values()].sort((a,b)=>a.date<b.date?-1:1);
      if(Object.keys(ts).length){ out.px=px; out.px_source='Alpha Vantage'; out.av_ok=true; log(t,'px alphavantage',Object.keys(ts).length,'new, total',px.length,'last',px.at(-1)); } }catch(e){ out.notes.push('Alpha Vantage 价格失败: '+e.message); log(t,'av px failed',e.message); }
    try{ out.overview=await av('OVERVIEW'); }catch(e){ out.notes.push('Alpha Vantage 概览失败: '+e.message); }
    try{ const j=await av('INSIDER_TRANSACTIONS'); out.av_insiders=(j.data||[]).slice(0,200); log(t,'av insiders',out.av_insiders.length); }catch(e){ out.notes.push('Alpha Vantage 内部人失败: '+e.message); }
    // 成功则 20 小时后再抓；失败则 2 小时后重试（不把每日 25 次额度烧在持续失败上）
    out.av_at=out.av_ok? new Date().toISOString() : new Date(Date.now()-18*3600e3).toISOString();
  } else { if(prev.overview) out.overview=prev.overview; if(prev.av_insiders) out.av_insiders=prev.av_insiders; if(prev.av_at) out.av_at=prev.av_at; if(!AV) out.notes.push('未设置 ALPHAVANTAGE_API_KEY：价格与自动内部人数据待配置'); }
  if(FH){ const fh={}; const base='https://finnhub.io/api/v1'; const h={'X-Finnhub-Token':FH};
    const from=new Date(Date.now()-400*864e5).toISOString().slice(0,10), to=new Date().toISOString().slice(0,10);
    for(const [k,u] of [['insiders',`${base}/stock/insider-transactions?symbol=${t}&from=${from}&to=${to}`],['filings',`${base}/stock/filings?symbol=${t}&from=${from}&to=${to}`],['earnings',`${base}/calendar/earnings?symbol=${t}&from=${to}&to=${new Date(Date.now()+200*864e5).toISOString().slice(0,10)}`],['news',`${base}/company-news?symbol=${t}&from=${new Date(Date.now()-30*864e5).toISOString().slice(0,10)}&to=${to}`],['profile',`${base}/stock/profile2?symbol=${t}`],['metrics',`${base}/stock/metric?symbol=${t}&metric=all`]]){
      try{ fh[k]=await getJSON(u,h); await new Promise(r=>setTimeout(r,1100)); }catch(e){ out.notes.push(`Finnhub ${k} 失败: `+e.message); } }
    out.finnhub=fh; log(t,'finnhub', Object.keys(fh).map(k=>k+':'+(Array.isArray(fh[k])?fh[k].length:(fh[k]?.data?.length??(fh[k]?'ok':'-')))).join(' '));
  } else out.notes.push('未设置 FINNHUB_API_KEY：内部人交易、文件、财报日、新闻为手工录入');
  fs.writeFileSync(f, JSON.stringify(out));
}
