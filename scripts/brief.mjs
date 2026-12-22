// AI 周报草稿包：把本周所有数据、四盏灯、预测市场、历史相似周、上期判断打包成一份 Markdown。
// 没有 ANTHROPIC_API_KEY 时只生成数据包（可直接贴给任何 AI）；有 key 时再调用 Claude 生成草稿段落，标明"AI 草稿"。
// 用法：node scripts/brief.mjs  → 周报/草稿/YYYY-MM-DD.md
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { findAnalogs } from './analog.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try{ for(const l of fs.readFileSync(path.join(ROOT,'.env'),'utf8').split('\n')){ const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if(m && !process.env[m[1]]) process.env[m[1]]=m[2].replace(/^["']|["']$/g,''); } }catch{}
const D = JSON.parse(fs.readFileSync(path.join(ROOT,'data/series.json'),'utf8')); const S = D.series;
const cur = fs.readFileSync(path.join(ROOT,'周报/当期.md'),'utf8');
const sec = (md,name) => { const m = md.match(new RegExp(`## ${name}\\n([\\s\\S]*?)(?=\\n## |$)`)); return m? m[1].trim() : ''; };
const g=k=>S[k]?.data||[]; const last=a=>a[a.length-1]; const back=(k,n)=>{const a=g(k); return a[a.length-1-n];};
const fmt=(v,d=0)=>v==null||isNaN(v)?'—':(+v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const sg=(v,d=0)=>v==null||isNaN(v)?'—':(v>0?'+':'')+fmt(v,d);
const row=(label,k,d=0,n7=7,n28=28,unit='')=>{ const a=last(g(k)); if(!a) return null; const b=back(k,n7), c=back(k,n28); return `| ${label} | ${fmt(a.value,d)}${unit} | ${b?sg(a.value-b.value,d):'—'} | ${c?sg(a.value-c.value,d):'—'} | ${a.date} |`; };
const lines=[];
const today=new Date().toISOString().slice(0,10);
lines.push(`# 资金流周报 · 数据包 ${today}`,'',
'> 用法：把本文件整段贴给 AI（Claude / Codex / ChatGPT），让它按文末"任务"写草稿；或设置 ANTHROPIC_API_KEY 后由脚本自动生成。草稿只是起点，判断必须由作者改写。','',
'## 一、本周数据（最新值 · 一周变化 · 四周变化）','','| 指标 | 最新 | 1 周 | 4 周 | 日期 |','|---|---|---|---|---|');
for(const r of [row('美联储总资产（亿美元）','fed',0,1,4), row('银行准备金（亿美元）','reserves',0,1,4), row('TGA（亿美元）','tga',0,5,20), row('ON RRP（亿美元）','rrp',0,5,20), row('净流动性代理（亿美元）','netliq',0,1,4),
  row('SOFR−IORB（bp）','repo_spread',0,5,20), row('2y−EFFR（bp）','rate_exp',0,5,20), row('10y 实际利率（%）','real10y',2,5,20), row('美元指数（广义）','usd',2,5,20),
  row('比特币价格（美元）','btc_px',0,7,28), row('MVRV','mvrv',2,7,28), row('CME BTC 非商业净头寸（张）','cot_btc',0,1,4), row('恐惧贪婪','fng',0,7,28),
  row('稳定币总供应（亿美元）','stable',0,7,28), row('DeFi TVL（亿美元）','tvl',0,7,28),
  row('GLD 持仓（吨）','gold',1,5,20), row('金价 GLD 推算（美元/盎司）','gold_px',0,5,20), row('COMEX 黄金非商业净头寸（张）','cot_gold',0,1,4)]) if(r) lines.push(r);
const etf=g('etf'); if(etf.length){ const wk=etf.slice(-5); lines.push('', `比特币现货 ETF 最近 5 个交易日净流入（亿美元）：${wk.map(r=>`${r.date.slice(5)} ${sg(r.value,2)}`).join('，')}；合计 ${sg(wk.reduce((s,r)=>s+r.value,0),2)}`); }
if(D.stable_mix) lines.push('', `稳定币结构：${D.stable_mix.top.map(t=>`${t.sym} ${t.share}%`).join('，')}（合计 ${fmt(D.stable_mix.total_yi)} 亿美元）`);
// 预测市场
if(D.pm?.items?.length){ lines.push('', '## 二、预测市场（概率 · 七天变化）',''); for(const it of D.pm.items){ lines.push(`**${it.source} · ${it.title}${it.end?' · '+it.end:''}**`); for(const r of it.rows) lines.push(`- ${r.label}：${Math.round(r.prob*100)}%${r.prev!=null?`（七天前 ${Math.round(r.prev*100)}%）`:''}`); lines.push(''); } }
// 相似周
const an=findAnalogs(S); if(an){ lines.push('## 三、历史相似周（不是预测）','', `本周特征：${an.features.map(f=>`${f.name} ${f.value}（z ${f.z>0?'+':''}${f.z}）`).join('；')}`,'', '| 相似周 | 距离 | BTC +4w | BTC +12w | 金 +4w | 金 +12w |','|---|---|---|---|---|---|');
  for(const a of an.analogs) lines.push(`| ${a.date} | ${a.dist} | ${sg(a.btc4,1)}% | ${sg(a.btc12,1)}% | ${sg(a.gold4,1)}% | ${sg(a.gold12,1)}% |`);
  lines.push(`| 中位数 | | ${sg(an.median.btc4,1)}% | ${sg(an.median.btc12,1)}% | ${sg(an.median.gold4,1)}% | ${sg(an.median.gold12,1)}% |`,''); }
// 上期
lines.push('## 四、上期判断与条件','', '上期结论：'+(sec(cur,'结论')||'（无）'), '', '上期判断：', sec(cur,'判断')||'（无）', '', '上期条件：', sec(cur,'条件')||'（无）', '', '上期日历：', sec(cur,'日历')||'（无）','');
lines.push('## 五、任务（给 AI 的指令）','',
'你是一位克制的宏观与加密资金面研究员，读者是中文个人投资者。只用上面的数据，不要编造任何未给出的数字。请输出：',
'1. **本周变化**（150 字内）：哪三个数字最重要，为什么。',
'2. **历史类比**（120 字内）：相似周告诉我们什么、不告诉我们什么。',
'3. **三个反方观点**：如果作者的上期判断是错的，最可能错在哪里。每条一句话。',
'4. **三条可证伪的观察条件**：格式"条件 | 触发后对判断的影响"，要有具体数字阈值。',
'5. **一句话结论草稿**：不超过 30 字。',
'语气平实，不用感叹号，不给投资建议。标明这是 AI 草稿。','');
const pack=lines.join('\n');
const outDir=path.join(ROOT,'周报/草稿'); fs.mkdirSync(outDir,{recursive:true}); const outFile=path.join(outDir, today+'.md');
let draft='';
const key=process.env.ANTHROPIC_API_KEY;
if(key){ try{
  const r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'},
    body:JSON.stringify({model:process.env.BRIEF_MODEL||'claude-sonnet-5-5', max_tokens:1500, messages:[{role:'user',content:pack}]})});
  const j=await r.json(); if(!r.ok) throw new Error(JSON.stringify(j).slice(0,300)); draft=(j.content||[]).map(c=>c.text||'').join('\n');
  console.log('[brief] AI 草稿已生成', j.usage); }catch(e){ console.error('[brief] AI 调用失败:', e.message); draft='（AI 调用失败：'+e.message+'）'; } }
fs.writeFileSync(outFile, pack + (draft? '\n\n---\n\n## AI 草稿（自动生成，需作者改写）\n\n'+draft+'\n' : '\n\n---\n\n（未设置 ANTHROPIC_API_KEY：把本文件贴给任何 AI 即可得到草稿）\n'));
console.log('[brief] written', path.relative(ROOT,outFile), key?'(with AI draft)':'(data pack only)');
