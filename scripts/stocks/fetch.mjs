// 个股自动数据：价格（Yahoo 图表接口，非官方，仅作展示；收费前换授权源）+ Finnhub（有 key 时：内部人交易、文件列表、财报日、新闻）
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
  let got=false;
  for(const host of ['query1','query2']){ if(got) break; try{ const j=await getJSON(`https://${host}.finance.yahoo.com/v8/finance/chart/${t}?range=2y&interval=1d`);
      const r=j.chart.result[0]; const q=r.indicators.quote[0]; const px=[];
      r.timestamp.forEach((ts,i)=>{ if(q.close[i]!=null) px.push({date:new Date(ts*1000).toISOString().slice(0,10), close:+q.close[i].toFixed(2), volume:q.volume[i]||0}); });
      if(px.length){ out.px=px; out.px_source='Yahoo Finance'; got=true; } out.meta={ currency:r.meta.currency, exchange:r.meta.fullExchangeName, last:r.meta.regularMarketPrice };
      log(t,'px yahoo',px.length,'rows, last',px.at(-1));
    }catch(e){ log(t,'yahoo',host,'failed',e.message); await new Promise(r=>setTimeout(r,4000)); } }
  if(!got){ try{ const from=new Date(Date.now()-730*864e5).toISOString().slice(0,10); const j=await getJSON(`https://api.nasdaq.com/api/quote/${t}/historical?assetclass=stocks&fromdate=${from}&limit=9999`,{'Accept':'application/json, text/plain, */*','Origin':'https://www.nasdaq.com','Referer':'https://www.nasdaq.com/'});
      const rows=(j.data?.tradesTable?.rows||[]).map(r=>{const [m,d,y]=r.date.split('/'); return {date:`${y}-${m}-${d}`, close:+r.close.replace(/[$,]/g,''), volume:+String(r.volume).replace(/,/g,'')||0};}).filter(r=>r.close>0).sort((a,b)=>a.date<b.date?-1:1);
      if(rows.length){ out.px=rows; out.px_source='Nasdaq.com'; got=true; log(t,'px nasdaq',rows.length,'rows, last',rows.at(-1)); }
    }catch(e){ log(t,'nasdaq failed',e.message); } }
  if(!got){ out.notes.push('价格抓取失败（保留上次数据 '+(out.px.length)+' 行）'); }
  if(FH){ const fh={}; const base='https://finnhub.io/api/v1'; const h={'X-Finnhub-Token':FH};
    const from=new Date(Date.now()-400*864e5).toISOString().slice(0,10), to=new Date().toISOString().slice(0,10);
    for(const [k,u] of [['insiders',`${base}/stock/insider-transactions?symbol=${t}&from=${from}&to=${to}`],['filings',`${base}/stock/filings?symbol=${t}&from=${from}&to=${to}`],['earnings',`${base}/calendar/earnings?symbol=${t}&from=${to}&to=${new Date(Date.now()+200*864e5).toISOString().slice(0,10)}`],['news',`${base}/company-news?symbol=${t}&from=${new Date(Date.now()-30*864e5).toISOString().slice(0,10)}&to=${to}`],['profile',`${base}/stock/profile2?symbol=${t}`],['metrics',`${base}/stock/metric?symbol=${t}&metric=all`]]){
      try{ fh[k]=await getJSON(u,h); await new Promise(r=>setTimeout(r,1100)); }catch(e){ out.notes.push(`Finnhub ${k} 失败: `+e.message); } }
    out.finnhub=fh; log(t,'finnhub', Object.keys(fh).map(k=>k+':'+(Array.isArray(fh[k])?fh[k].length:(fh[k]?.data?.length??(fh[k]?'ok':'-')))).join(' '));
  } else out.notes.push('未设置 FINNHUB_API_KEY：内部人交易、文件、财报日、新闻为手工录入');
  fs.writeFileSync(f, JSON.stringify(out));
}
