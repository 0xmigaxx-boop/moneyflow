// 第二批数据源：准备金、回购压力、利率、美元指数、CFTC 持仓、BTC 价格/MVRV、ETF 流入 API、中国黄金储备(手工)
// 由 fetch.mjs 调用。全部一手公开源；需要 key 的只有 ETF 流入 (SoSoValue / CoinGlass)，没有 key 就回退手工 CSV。
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';

export function makeSources(ctx){
  const { out, getText, SINCE, UA, log, ROOT, readCSV, writeCSV, dedupeSort } = ctx;
  const musd = v => +(v/100).toFixed(2);           // 百万美元 → 亿美元
  const usd  = v => +(v/1e8).toFixed(2);           // 美元 → 亿美元

  // ---- 通用: 下载 zip, 解出一个成员为字符串 ----
  async function zipMember(url, member, ms=180000){
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'z-')); const zp=path.join(tmp,'a.zip');
    const c=new AbortController(); const t=setTimeout(()=>c.abort(),ms);
    try{ const r=await fetch(url,{headers:UA,signal:c.signal}); if(!r.ok) throw new Error('HTTP '+r.status); fs.writeFileSync(zp, Buffer.from(await r.arrayBuffer())); } finally{ clearTimeout(t); }
    try{ return execFileSync('unzip',['-p',zp,member],{maxBuffer:1024*1024*1024}).toString('utf8'); } finally{ fs.rmSync(tmp,{recursive:true,force:true}); }
  }
  // 美联储 DDP XML 里取一个序列 (OBS_VALUE/TIME_PERIOD), 过滤缺失标记
  function frbSeries(xml, name){
    const i=xml.indexOf(`SERIES_NAME="${name}"`); if(i<0) throw new Error(name+' not found'); const blk=xml.slice(i, xml.indexOf('</kf:Series>',i));
    const rows=[]; for(const o of blk.matchAll(/<frb:Obs [^>]*?OBS_VALUE="([^"]+)"[^>]*?TIME_PERIOD="(\d{4}-\d{2}-\d{2})"/g)){ const v=+o[1]; if(o[2]>=SINCE && isFinite(v) && v>-9000) rows.push({date:o[2], value:v}); }
    return dedupeSort(rows);
  }
  let h41xml=null; const getH41 = async()=> h41xml ?? (h41xml=await zipMember('https://www.federalreserve.gov/releases/h41/data/FRB_h41_xml.zip','H41_data.xml'));

  // 7. 银行准备金余额 (周三, 百万美元) — H.4.1 序列 RESH4R_N.WW, 每周四随整包更新; 累积 data/fed_reserves.csv
  async function reserves(){
    const f=path.join(ROOT,'data/fed_reserves.csv'); let rows=readCSV(f);
    const stale = !rows.length || (Date.now()-new Date(rows.at(-1).date).getTime()) > 8*864e5 || rows[0].date > new Date(new Date(SINCE).getTime()+14*864e5).toISOString().slice(0,10);
    if(stale){ try{ rows=rows.concat(frbSeries(await getH41(),'RESH4R_N.WW').map(r=>({date:r.date, value:musd(r.value)}))); log('reserves from H.4.1 zip'); }
      catch(e){ out.notes.push('准备金整包抓取失败: '+e.message); } }
    rows=dedupeSort(rows); if(rows.length) writeCSV(f,rows,'date,value_yi_usd');
    out.series.reserves={ name_zh:'银行准备金余额', name_en:'Reserve balances at the Fed', unit:'亿美元', freq:'weekly(Wed)',
      source:'Federal Reserve H.4.1 (RESH4R_N.WW)', url:'https://www.federalreserve.gov/releases/h41/', data:rows };
    log('reserves', rows.length, 'rows, last', rows.at(-1));
  }

  // 8. 回购压力: SOFR − IORB (bp) + 联邦基金目标区间; 常备回购工具 SRF 用量
  //    IORB 历史 = 目标区间上限 − 0.10 (2021-07 起的设定规则), 与美联储 PRATES.json 当前公布值核对
  async function rates(){
    const sofr=JSON.parse(await getText(`https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=${SINCE}`)).refRates;
    const effr=JSON.parse(await getText(`https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=${SINCE}`)).refRates;
    const E=Object.fromEntries(effr.map(r=>[r.effectiveDate,r]));
    const rows=sofr.map(r=>{ const e=E[r.effectiveDate]; if(!e||e.targetRateTo==null) return null; const iorb=+(e.targetRateTo-0.10).toFixed(2);
      return {date:r.effectiveDate, value:Math.round((r.percentRate-iorb)*100), sofr:r.percentRate, iorb, effr:e.percentRate}; }).filter(Boolean);
    try{ const j=JSON.parse(await getText('https://www.federalreserve.gov/monetarypolicy/prates/PRATES.json',20000)); const cur=dedupeSort(rows).at(-1);
      if(cur && Math.abs(cur.iorb-(+j.Value))>0.001) out.notes.push(`IORB 推算 ${cur.iorb} 与美联储公布 ${j.Value} 不一致，请检查规则`); }catch{}
    out.series.repo_spread={ name_zh:'SOFR − IORB 利差', name_en:'SOFR minus IORB', unit:'bp', freq:'daily',
      source:'纽约联储 SOFR/EFFR · 美联储 IORB', url:'https://www.newyorkfed.org/markets/reference-rates/sofr', data:dedupeSort(rows) };
    out.series.effr={ name_zh:'联邦基金有效利率', name_en:'Effective fed funds rate', unit:'%', freq:'daily',
      source:'Federal Reserve Bank of New York', url:'https://www.newyorkfed.org/markets/reference-rates/effr',
      data:dedupeSort(effr.map(r=>({date:r.effectiveDate, value:r.percentRate, lo:r.targetRateFrom, hi:r.targetRateTo}))) };
    log('rates', rows.length, 'rows, last', out.series.repo_spread.data.at(-1));
  }
  async function srf(){
    const j=JSON.parse(await getText(`https://markets.newyorkfed.org/api/rp/results/search.json?startDate=${SINCE}&operationTypes=Repo`));
    const by={}; for(const o of (j.repo?.operations||[])){ if(o.operationType!=='Repo') continue; by[o.operationDate]=(by[o.operationDate]||0)+(o.totalAmtAccepted||0); }
    const rows=dedupeSort(Object.entries(by).map(([date,v])=>({date, value:usd(v)})));
    out.series.srf={ name_zh:'美联储回购操作用量（2021-07 起为 SRF）', name_en:'Fed repo operations take-up (SRF since Jul 2021)', unit:'亿美元', freq:'daily',
      source:'Federal Reserve Bank of New York', url:'https://www.newyorkfed.org/markets/domestic-market-operations/monetary-policy-implementation/repo-reverse-repo-agreements', data:rows };
    log('srf', rows.length, 'rows, last', rows.at(-1));
  }

  // 9. 美债收益率 (2Y/10Y 名义, 10Y 实际) — 美国财政部每日收益率曲线 XML, 公共领域
  async function yields(){
    const years=[]; for(let y=+SINCE.slice(0,4); y<=new Date().getUTCFullYear(); y++) years.push(y);
    const parse=(xml,fields)=>{ const rows=[]; for(const m of xml.matchAll(/<m:properties>([\s\S]*?)<\/m:properties>/g)){
      const g=f=>{ const x=m[1].match(new RegExp(`<d:${f}[^>]*>([^<]*)<`)); return x? x[1] : null; }; const d=(g('NEW_DATE')||'').slice(0,10); if(!d||d<SINCE) continue;
      const r={date:d}; for(const f of fields){ const v=g(f); r[f]=(v===null||v==='')? null : +v; } rows.push(r); } return rows; };
    const nom=[], real=[]; const base='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=';
    for(const y of years){ nom.push(...parse(await getText(`${base}daily_treasury_yield_curve&field_tdr_date_value=${y}`),['BC_2YEAR','BC_10YEAR']));
      real.push(...parse(await getText(`${base}daily_treasury_real_yield_curve&field_tdr_date_value=${y}`),['TC_10YEAR'])); }
    const mk=(rows,f)=>dedupeSort(rows.filter(r=>r[f]!=null).map(r=>({date:r.date, value:r[f]})));
    const src={ source:'U.S. Treasury 每日收益率曲线', url:'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve' };
    out.series.ust2y ={ name_zh:'2 年期美债收益率', name_en:'2-year Treasury yield', unit:'%', freq:'daily', ...src, data:mk(nom,'BC_2YEAR') };
    out.series.ust10y={ name_zh:'10 年期美债收益率', name_en:'10-year Treasury yield', unit:'%', freq:'daily', ...src, data:mk(nom,'BC_10YEAR') };
    out.series.real10y={ name_zh:'10 年期实际利率 (TIPS)', name_en:'10-year real yield', unit:'%', freq:'daily', ...src, url:src.url.replace('daily_treasury_yield_curve','daily_treasury_real_yield_curve'), data:mk(real,'TC_10YEAR') };
    log('yields', out.series.ust2y.data.length, 'rows, last 2y', out.series.ust2y.data.at(-1), 'real10y', out.series.real10y.data.at(-1));
  }

  // 10. 美元指数 — 美联储 H.10 名义广义美元指数 (JRXWTFB_N.B, 日度), 公共领域; 替代需授权的 ICE DXY
  async function dollar(){
    const xml=await zipMember('https://www.federalreserve.gov/releases/h10/data/FRB_H10_xml.zip','H10_data.xml');
    const rows=frbSeries(xml,'JRXWTFB_N.B').filter(r=>r.value>0).map(r=>({date:r.date, value:+r.value.toFixed(2)}));
    out.series.usd={ name_zh:'美元指数 (美联储广义)', name_en:'Nominal broad dollar index', unit:'', freq:'daily',
      source:'Federal Reserve H.10', url:'https://www.federalreserve.gov/releases/h10/summary/', data:rows };
    log('dollar', rows.length, 'rows, last', rows.at(-1));
  }

  // 11. CFTC 持仓报告 (每周二持仓, 周五公布) — 黄金 COMEX / 比特币 CME 非商业净头寸 (张); 公共领域
  //     历史: cftc.gov 年度 zip (annual.txt); 最新一周: dea/newcot/deafut.txt; 累积 data/cot.csv
  async function cot(){
    const f=path.join(ROOT,'data/cot.csv'); const MK={'GOLD - COMMODITY EXCHANGE INC.':'gold','BITCOIN - CHICAGO MERCANTILE EXCHANGE':'btc'};
    const parse=txt=>{ const rows=[]; for(const line of txt.split(/\r?\n/)){ const m=line.match(/^"([^"]+)",\d+,(\d{4}-\d{2}-\d{2}),[^,]*,[^,]*,[^,]*,[^,]*,\s*(\d+),\s*(\d+),\s*(\d+)/); if(!m||!MK[m[1]]) continue;
      rows.push({date:m[2], market:MK[m[1]], net:+m[4]-+m[5], oi:+m[3]}); } return rows; };
    let rows=fs.existsSync(f)? fs.readFileSync(f,'utf8').trim().split(/\r?\n/).slice(1).filter(Boolean).map(l=>{const [date,market,net,oi]=l.split(','); return {date,market,net:+net,oi:+oi};}) : [];
    const have=new Set(rows.map(r=>r.date.slice(0,4))); const y1=+SINCE.slice(0,4), y2=new Date().getUTCFullYear();
    for(let y=y1;y<=y2;y++){ if(have.has(String(y)) && y<y2) continue; if(have.has(String(y)) && y===y2 && rows.some(r=>r.date.slice(0,4)===String(y) && (Date.now()-new Date(r.date))<10*864e5)) continue;
      try{ rows.push(...parse(await zipMember(`https://www.cftc.gov/files/dea/history/deacot${y}.zip`,'annual.txt'))); log('cot year zip', y); }catch(e){ out.notes.push(`CFTC ${y} 年度文件失败: `+e.message); } }
    try{ rows.push(...parse(await getText('https://www.cftc.gov/dea/newcot/deafut.txt'))); }catch(e){ out.notes.push('CFTC 最新周文件失败: '+e.message); }
    const key=r=>r.date+'|'+r.market; rows=Object.values(Object.fromEntries(rows.map(r=>[key(r),r]))).filter(r=>r.date>=SINCE).sort((a,b)=>a.date<b.date?-1:1);
    fs.writeFileSync(f,'date,market,net,oi\n'+rows.map(r=>`${r.date},${r.market},${r.net},${r.oi}`).join('\n')+'\n');
    const mk=(m,zh,en)=>({ name_zh:zh, name_en:en, unit:'张(净多)', freq:'weekly(Tue)', source:'CFTC Commitments of Traders (Legacy, futures only)', url:'https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm',
      data:rows.filter(r=>r.market===m).map(r=>({date:r.date, value:r.net, oi:r.oi})) });
    out.series.cot_gold=mk('gold','COMEX 黄金 非商业净头寸','Gold futures: non-commercial net');
    out.series.cot_btc =mk('btc','CME 比特币 非商业净头寸','CME Bitcoin futures: non-commercial net');
    log('cot', out.series.cot_gold.data.length, 'gold wks, last', out.series.cot_gold.data.at(-1), '| btc last', out.series.cot_btc.data.at(-1));
  }

  // 12. 比特币价格 + MVRV — Coin Metrics 社区版 API (免费, 需署名)
  async function coinmetrics(){
    let url=`https://community-api.coinmetrics.io/v4/timeseries/asset-metrics?assets=btc&metrics=PriceUSD,CapMVRVCur&frequency=1d&start_time=${SINCE}&page_size=10000`; const data=[];
    for(let i=0;i<5&&url;i++){ const j=JSON.parse(await getText(url)); data.push(...(j.data||[])); url=j.next_page_url||null; }
    const d=data.map(r=>({date:r.time.slice(0,10), px:+r.PriceUSD, mvrv:+r.CapMVRVCur})).filter(r=>r.px>0);
    const src={ source:'Coin Metrics Community Data', url:'https://coinmetrics.io/community-network-data/' };
    out.series.btc_px={ name_zh:'比特币价格', name_en:'Bitcoin price', unit:'美元', freq:'daily', ...src, data:d.map(r=>({date:r.date, value:+r.px.toFixed(0)})) };
    out.series.mvrv  ={ name_zh:'MVRV (市值/已实现市值)', name_en:'MVRV ratio', unit:'', freq:'daily', ...src, data:d.filter(r=>r.mvrv>0).map(r=>({date:r.date, value:+r.mvrv.toFixed(3)})) };
    log('coinmetrics', d.length, 'rows, last', d.at(-1));
  }

  // 13. 比特币现货 ETF 净流入 — 有 key 走 API (SoSoValue 优先, 其次 CoinGlass), 累积 data/etf_api.csv (百万美元); 手工 CSV 同日覆盖 API
  function pickRows(arr){
    const rows=[]; for(const o of arr||[]){ if(!o||typeof o!=='object') continue;
      let d=o.date??o.day??o.time??o.timestamp??o.ts??o.dateTime; if(typeof d==='string' && /^\d+$/.test(d)) d=+d;
      if(typeof d==='number') d=new Date(d<1e12? d*1000 : d).toISOString().slice(0,10); else if(typeof d==='string' && /^\d{4}-\d{2}-\d{2}/.test(d)) d=d.slice(0,10); else d=null;
      const k=Object.keys(o).find(k=>/^(totalNetInflow|total_net_inflow|flow_usd|flowUsd|netFlow|net_flow|totalNetFlow|dailyNetInflow|netInflow)$/i.test(k));
      if(!d||!k||o[k]==null||o[k]==='') continue; rows.push({date:d, value:+(+o[k]/1e6).toFixed(1)}); }
    return rows;
  }
  async function etfApi(){
    const f=path.join(ROOT,'data/etf_api.csv'); let rows=readCSV(f); let got=null;
    const soso=process.env.SOSOVALUE_API_KEY, cg=process.env.COINGLASS_API_KEY;
    if(soso){ try{ const r=await fetch('https://openapi.sosovalue.com/openapi/v2/etf/historicalInflowChart',{method:'POST',headers:{...UA,'x-soso-api-key':soso,'Content-Type':'application/json'},body:JSON.stringify({type:'us-btc-spot'})});
        const j=await r.json(); const arr=Array.isArray(j.data)? j.data : (j.data?.list||j.data?.data||[]); got=pickRows(arr); if(!got.length) out.notes.push('SoSoValue 返回未识别: '+JSON.stringify(j).slice(0,300)); else log('etf api SoSoValue', got.length,'rows'); }
      catch(e){ out.notes.push('SoSoValue 失败: '+e.message); } }
    if(!got?.length && cg){ try{ const r=await fetch('https://open-api-v4.coinglass.com/api/etf/bitcoin/flow-history',{headers:{...UA,'CG-API-KEY':cg,accept:'application/json'}});
        const j=await r.json(); got=pickRows(Array.isArray(j.data)? j.data : []); if(!got.length) out.notes.push('CoinGlass 返回未识别: '+JSON.stringify(j).slice(0,300)); else log('etf api CoinGlass', got.length,'rows'); }
      catch(e){ out.notes.push('CoinGlass 失败: '+e.message); } }
    if(got?.length){ rows=dedupeSort(rows.concat(got)); writeCSV(f,rows,'date,net_flow_musd'); }
    return rows; // 百万美元
  }

  // 14. 中国官方黄金储备 (月度, 吨) — 手工 CSV data/manual/cn_gold_reserves.csv (外管局每月 7 日前后公布, 单位万盎司; 1 万盎司 = 0.311035 吨)
  async function cnGold(){
    const rows=dedupeSort(readCSV(path.join(ROOT,'data/manual/cn_gold_reserves.csv')));
    if(rows.length) out.series.cn_gold={ name_zh:'中国官方黄金储备', name_en:'China official gold reserves', unit:'吨', freq:'monthly(manual)',
      source:'国家外汇管理局 官方储备资产 (手工录入)', url:'https://www.safe.gov.cn/safe/tjsj1/index.html', data:rows };
    log('cn gold manual', rows.length, 'rows');
  }


  // 15. 预测市场 — Polymarket (Gamma API) + Kalshi (公开行情), 无需 key。每次运行存快照到 data/pm_snapshots.csv 以便看概率一周变化
  async function pm(){
    const f=path.join(ROOT,'data/pm_snapshots.csv'); const today=new Date().toISOString().slice(0,10);
    let snaps=fs.existsSync(f)? fs.readFileSync(f,'utf8').trim().split(/\r?\n/).slice(1).filter(Boolean).map(l=>{const [date,key,prob]=l.split(','); return {date,key,prob:+prob};}) : [];
    const items=[]; // {group, source, title, end, rows:[{label,prob,key}]}
    const gj=async u=>JSON.parse(await getText(u,30000));
    const price=m=>{ try{ const o=JSON.parse(m.outcomePrices||'[]'); return o.length? +o[0] : null; }catch{ return null; } };
    const dedupeLvl=ms=>Object.values(ms.reduce((a,m)=>{ const k=m.dir+m.lvl; if(!a[k]||(m.vol||0)>(a[k].vol||0)) a[k]=m; return a; },{}));
    const monthEvent=async(prefix, q)=>{ const j=await gj('https://gamma-api.polymarket.com/public-search?q='+encodeURIComponent(q)+'&limit_per_type=20&events_status=active');
      const evs=(j.events||[]).filter(e=>e.slug&&e.slug.startsWith(prefix)&&e.endDate&&new Date(e.endDate)>Date.now()).sort((a,b)=>a.endDate<b.endDate?-1:1); return evs[0]||null; };
    try{ // Fed 下次决议
      const e=await monthEvent('fed-decision-in-','fed decision'); if(e){ const full=(await gj('https://gamma-api.polymarket.com/events?slug='+e.slug))[0]||e;
        const order=[['decrease interest rates by 50','降 50bp 以上'],['decrease interest rates by 25','降 25bp'],['no change','不变'],['increase interest rates by 25','加 25bp'],['increase interest rates by 50','加 50bp 以上']];
        const rows=order.map(([k,label])=>{ const m=(full.markets||[]).find(m=>(m.question||'').toLowerCase().includes(k)); return m? {label, prob:price(m), key:'poly_fed_'+label} : null; }).filter(Boolean);
        items.push({group:'fed', source:'Polymarket', title:full.title, end:(full.endDate||'').slice(0,10), url:'https://polymarket.com/event/'+full.slug, rows}); } }catch(e){ out.notes.push('Polymarket Fed 失败: '+e.message); }
    try{ // BTC 本月价位: 取 "what-price-will-bitcoin-hit-in-<month>" 里离现价最近的上下各 3 档
      const e=await monthEvent('what-price-will-bitcoin-hit-in-','what price will bitcoin hit'); const px=out.series.btc_px?.data?.at(-1)?.value;
      if(e){ const full=(await gj('https://gamma-api.polymarket.com/events?slug='+e.slug))[0]||e; const ms=[];
        for(const m of full.markets||[]){ const q=m.question||''; const mm=q.match(/(reach|dip to) \$([\d,]+)/i); if(!mm) continue; const lvl=+mm[2].replace(/,/g,''); const pr=price(m); if(pr==null) continue; ms.push({dir:mm[1].toLowerCase()==='reach'?'up':'down', lvl, prob:pr, vol:+(m.volume||0)}); }
        const live=dedupeLvl(ms).filter(m=>m.prob>0.02&&m.prob<0.98);
        const ups=live.filter(m=>m.dir==='up'&&(!px||m.lvl>px)).sort((a,b)=>a.lvl-b.lvl).slice(0,3), dns=live.filter(m=>m.dir==='down'&&(!px||m.lvl<px)).sort((a,b)=>b.lvl-a.lvl).slice(0,3);
        const rows=[...ups.reverse().map(m=>({label:`本月触及 $${m.lvl.toLocaleString()}`, prob:m.prob, key:'poly_btc_up_'+m.lvl})), ...dns.map(m=>({label:`本月跌到 $${m.lvl.toLocaleString()}`, prob:m.prob, key:'poly_btc_dn_'+m.lvl}))];
        items.push({group:'btc', source:'Polymarket', title:full.title, end:(full.endDate||'').slice(0,10), url:'https://polymarket.com/event/'+full.slug, rows}); } }catch(e){ out.notes.push('Polymarket BTC 失败: '+e.message); }
    try{ // 黄金
      const e=await monthEvent('what-will-gold-gc-hit-by-end-of-','what will gold hit'); const gpx=out.series.gold_px?.data?.at(-1)?.value;
      if(e){ const full=(await gj('https://gamma-api.polymarket.com/events?slug='+e.slug))[0]||e; const ms=[];
        for(const m of full.markets||[]){ const q=m.question||''; const mm=q.match(/(hit \(HIGH\)|dip to \(LOW\)) \$([\d,]+)/i); if(!mm) continue; const lvl=+mm[2].replace(/,/g,''); const pr=price(m); if(pr==null) continue; ms.push({dir:/HIGH/.test(mm[1])?'up':'down', lvl, prob:pr, vol:+(m.volume||0)}); }
        const live=dedupeLvl(ms).filter(m=>m.prob>0.02&&m.prob<0.98);
        const ups=live.filter(m=>m.dir==='up'&&(!gpx||m.lvl>gpx)).sort((a,b)=>a.lvl-b.lvl).slice(0,2), dns=live.filter(m=>m.dir==='down'&&(!gpx||m.lvl<gpx)).sort((a,b)=>b.lvl-a.lvl).slice(0,2);
        const rows=[...ups.reverse().map(m=>({label:`月底前触及 $${m.lvl.toLocaleString()}`, prob:m.prob, key:'poly_gold_up_'+m.lvl})), ...dns.map(m=>({label:`月底前跌到 $${m.lvl.toLocaleString()}`, prob:m.prob, key:'poly_gold_dn_'+m.lvl}))];
        if(rows.length) items.push({group:'gold', source:'Polymarket', title:full.title, end:(full.endDate||'').slice(0,10), url:'https://polymarket.com/event/'+full.slug, rows}); } }catch(e){ out.notes.push('Polymarket Gold 失败: '+e.message); }
    try{ // 衰退
      const j=await gj('https://gamma-api.polymarket.com/public-search?q=us%20recession&limit_per_type=20&events_status=active'); const rows=[];
      for(const e of (j.events||[]).filter(e=>/^us-recession-by-end-of-\d{4}/.test(e.slug||'')).sort((a,b)=>a.slug<b.slug?-1:1).slice(0,2)){ const m=(e.markets||[])[0]; const pr=m? price(m):null; if(pr!=null) rows.push({label:'美国衰退（到 '+(e.title.match(/\d{4}/)||[''])[0]+' 年底）', prob:pr, key:'poly_'+e.slug.slice(0,26)}); }
      if(rows.length) items.push({group:'macro', source:'Polymarket', title:'US recession', end:'', url:'https://polymarket.com/markets/economy', rows}); }catch(e){ out.notes.push('Polymarket 衰退失败: '+e.message); }
    try{ // Kalshi: 下次 Fed 决议 (与 Polymarket 对照) + 下一次衰退开始季度
      const kj=async u=>{ const r=await fetch(u,{headers:{...UA,accept:'application/json'}}); if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); };
      const j=await kj('https://api.elections.kalshi.com/trade-api/v2/events?series_ticker=KXFEDDECISION&status=open&limit=10&with_nested_markets=true');
      const ev=(j.events||[]).filter(e=>e.strike_date).sort((a,b)=>a.strike_date<b.strike_date?-1:1)[0];
      if(ev){ const lab={C26:'降 50bp 以上',C25:'降 25bp',H0:'不变',H25:'加 25bp',H26:'加 50bp 以上'}; const rows=[];
        for(const k of ['C26','C25','H0','H25','H26']){ const m=(ev.markets||[]).find(m=>m.ticker.endsWith('-'+k)); if(!m) continue; const bid=+m.yes_bid_dollars, ask=+m.yes_ask_dollars; const pr=(bid&&ask)? (bid+ask)/2 : +m.last_price_dollars; rows.push({label:lab[k], prob:+pr.toFixed(3), key:'kalshi_fed_'+lab[k]}); }
        items.push({group:'fed', source:'Kalshi', title:ev.title, end:(ev.strike_date||'').slice(0,10), url:'https://kalshi.com/markets/kxfeddecision', rows}); }
      const r=await kj('https://api.elections.kalshi.com/trade-api/v2/events?series_ticker=KXNBERRECESSQ&status=open&limit=2&with_nested_markets=true'); const re=(r.events||[])[0];
      if(re){ const nowQ=(d=>d.getUTCFullYear()*4+Math.floor(d.getUTCMonth()/3))(new Date()); const qOf=t=>{const m=(t||'').match(/Q([1-4])\s*(\d{4})/); return m? +m[2]*4+(+m[1]-1) : null;};
        const rows=(re.markets||[]).filter(m=>{const q=qOf(m.yes_sub_title||m.subtitle); return q!=null && q>=nowQ;}).filter(m=>+m.yes_ask_dollars>0.03||+m.last_price_dollars>0.03).map(m=>{const bid=+m.yes_bid_dollars, ask=+m.yes_ask_dollars; return {label:m.yes_sub_title||m.subtitle, prob:+(((bid&&ask)?(bid+ask)/2:+m.last_price_dollars)).toFixed(3), key:'kalshi_rec_'+m.ticker.split('-').slice(1).join('')};}).filter(x=>x.prob>0.03).slice(0,6);
        if(rows.length) items.push({group:'macro', source:'Kalshi', title:re.title, end:'', url:'https://kalshi.com/markets/kxnberrecessq', rows}); }
    }catch(e){ out.notes.push('Kalshi 失败: '+e.message); }
    // 快照: 今天的覆盖, 并给每行附上 7 天前的概率
    snaps=snaps.filter(x=>x.date!==today); for(const it of items) for(const r of it.rows) if(r.prob!=null) snaps.push({date:today, key:r.key, prob:r.prob});
    fs.writeFileSync(f,'date,key,prob\n'+snaps.map(x=>`${x.date},${x.key},${x.prob}`).join('\n')+'\n');
    const ago=new Date(Date.now()-7*864e5).toISOString().slice(0,10);
    for(const it of items) for(const r of it.rows){ const prev=snaps.filter(x=>x.key===r.key&&x.date<=ago).sort((a,b)=>a.date<b.date?1:-1)[0]; r.prev=prev? prev.prob : null; }
    out.pm={ generated:today, items, source:'Polymarket Gamma API · Kalshi Trade API', url:'https://polymarket.com' };
    log('pm', items.map(i=>i.source+':'+i.group+'('+i.rows.length+')').join(' '));
  }
  // 16. 加密恐惧贪婪指数 — alternative.me, 免费
  async function fng(){
    const j=JSON.parse(await getText('https://api.alternative.me/fng/?limit=0&format=json'));
    const rows=dedupeSort(j.data.map(r=>({date:new Date(+r.timestamp*1000).toISOString().slice(0,10), value:+r.value})).filter(r=>r.date>=SINCE));
    out.series.fng={ name_zh:'加密恐惧与贪婪指数', name_en:'Crypto Fear & Greed', unit:'', freq:'daily', source:'alternative.me', url:'https://alternative.me/crypto/fear-and-greed-index/', data:rows };
    log('fng', rows.length, 'rows, last', rows.at(-1));
  }
  // 17. DeFi 总锁仓 + 稳定币结构 (USDT/USDC 份额) — DefiLlama
  async function defi(){
    const j=JSON.parse(await getText('https://api.llama.fi/v2/historicalChainTvl'));
    const rows=dedupeSort(j.map(r=>({date:new Date(r.date*1000).toISOString().slice(0,10), value:+(r.tvl/1e8).toFixed(2)})).filter(r=>r.date>=SINCE && r.value>0));
    out.series.tvl={ name_zh:'DeFi 总锁仓 TVL', name_en:'DeFi total value locked', unit:'亿美元', freq:'daily', source:'DefiLlama', url:'https://defillama.com/', data:rows };
    try{ const s=JSON.parse(await getText('https://stablecoins.llama.fi/stablecoins?includePrices=false')); const usd=s.peggedAssets.filter(a=>a.pegType==='peggedUSD').map(a=>({sym:a.symbol, circ:a.circulating?.peggedUSD||0})).sort((a,b)=>b.circ-a.circ);
      const tot=usd.reduce((x,a)=>x+a.circ,0); out.stable_mix={ total_yi:+(tot/1e8).toFixed(0), top:usd.slice(0,5).map(a=>({sym:a.sym, yi:+(a.circ/1e8).toFixed(0), share:+(a.circ/tot*100).toFixed(1)})) }; }catch(e){ out.notes.push('稳定币结构失败: '+e.message); }
    log('defi tvl', rows.length, 'rows, last', rows.at(-1), '| mix', out.stable_mix?.top?.slice(0,2));
  }
  return { reserves, rates, srf, yields, dollar, cot, coinmetrics, etfApi, cnGold, pm, fng, defi, getH41, frbSeries, musd };
}
