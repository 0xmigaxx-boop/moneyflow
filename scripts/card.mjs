// 分享卡：从 data/series.json + 周报/当期.md 生成 site/card.html（1080×1350，小红书/X 可直接发），再由 Chrome 截图成 site/card.png
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'; import { findAnalogs } from './analog.mjs'; import { makeI18n } from './i18n.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const D = JSON.parse(fs.readFileSync(path.join(ROOT,'data/series.json'),'utf8')); const S=D.series;
const mdZh = fs.readFileSync(path.join(ROOT,'周报/当期.md'),'utf8'); const enPath=path.join(ROOT,'周报/当期.en.md'); const mdEn = fs.existsSync(enPath)? fs.readFileSync(enPath,'utf8') : '';
const title=(mdZh.match(/^# (.+)$/m)||[,'资金流周报'])[1];
const secOf=(md,n)=>{const m=md.match(new RegExp(`## ${n}\\n([\\s\\S]*?)(?=\\n## |$)`)); return m?m[1].trim():'';};
for(const L of ['zh','en']){ const {t,fYi,sYi,uYi,sEtf,uEtf,en}=makeI18n(L); const concl=(L==='en'? (secOf(mdEn,'Summary')||secOf(mdEn,'Conclusion')) : secOf(mdZh,'结论')).replace(/^[（(].*[）)]$/,'').trim();
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const g=k=>S[k]?.data||[]; const last=a=>a[a.length-1]; const back=(k,n)=>{const a=g(k);return a[a.length-1-n];};
const fmt=(v,d=0)=>v==null||isNaN(v)?'—':(+v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}); const sg=(v,d=0)=>v==null||isNaN(v)?'—':(v>0?'+':'')+fmt(v,d);
const chg=(k,n)=>{const a=last(g(k)),b=back(k,n); return a&&b? a.value-b.value:null;};
// 四盏灯（与 build.mjs 同规则）
const sp=last(g('repo_spread')); const d4=chg('reserves',4); let l1=d4==null?'中性':d4>=500?'宽松':d4<=-500?'收紧':'中性'; if(sp&&sp.value>=10) l1='收紧';
const etf=g('etf'); const wk=etf.slice(-5); const ew=wk.length? wk.reduce((s,r)=>s+r.value,0):null; const s4=chg('stable',28);
const l2=(ew!=null&&s4!=null)? ((ew>0&&s4>0)?'流入':(ew<=0&&s4<=0)?'流出':'中性') : '中性';
const sp4=s4!=null&&back('stable',28)? s4/back('stable',28).value*100:null; const l3=sp4==null?'中性':sp4>=1?'扩张':sp4<=-1?'收缩':'中性';
const gd20=chg('gold',20); const l4=gd20==null?'中性':gd20>=5?'流入':gd20<=-5?'流出':'中性';
const cls=st=>({宽松:'g',流入:'g',扩张:'g',收紧:'r',流出:'r',收缩:'r'})[st]||'y';
const lights=[[t('美元流动性'),t(l1),d4!=null?`${t('准备金')} ${t('四周')} ${sYi(d4,0)} ${uYi}`:''],[t('比特币资金'),t(l2),ew!=null?`${t('ETF 本周')} ${sEtf(ew)} ${uEtf}`:''],[t('稳定币'),t(l3),sp4!=null?`${t('四周')} ${sg(sp4,1)}%`:''],[t('黄金 ETF'),t(l4),gd20!=null?`${t('GLD 20 个交易日')} ${sg(gd20,1)} ${t('吨')}`:'']];
const nl=last(g('netliq')), nl0=back('netliq',1); const bp=last(g('btc_px')); const gp=last(g('gold_px')); const fg=last(g('fng'));
const nums=[[t('净流动性 一周'), nl&&nl0? sYi(nl.value-nl0.value,0)+' '+uYi:'—'], [t('比特币'), bp? '$'+fmt(bp.value,0):'—'], [t('金价'), gp? '$'+fmt(gp.value,0):'—'], [t('恐惧贪婪'), fg? fmt(fg.value,0):'—']];
const an=findAnalogs(S); const anHtml=an? `<div class="an"><div class="k">${t('历史相似周')}</div><div class="v">${an.analogs.map(a=>a.date.slice(0,7)).join(' · ')}</div><div class="w">${en?`12 weeks after those weeks: Bitcoin median ${sg(an.median.btc12,1)}% (${an.hit.btc12}/5 up) · gold median ${sg(an.median.gold12,1)}% (${an.hit.gold12}/5 up)`:`那几周之后 12 周：比特币中位 ${sg(an.median.btc12,1)}%（${an.hit.btc12}/5 上涨）· 黄金中位 ${sg(an.median.gold12,1)}%（${an.hit.gold12}/5 上涨）`}</div></div>` : '';
const SITE=process.env.SITE_URL||'0xmigaxx-boop.github.io/moneyflow';
const html=`<!doctype html><html lang="${L}"><head><meta charset="utf-8"><title>card</title><style>
body{margin:0;width:1080px;height:1350px;background:#f6f5f1;color:#141412;font:30px/1.5 -apple-system,"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC",sans-serif;font-variant-numeric:tabular-nums;overflow:hidden}
.wrap{padding:72px 72px 60px;height:1350px;box-sizing:border-box;display:flex;flex-direction:column}
.brand{font-weight:800;font-size:40px;letter-spacing:.02em}.brand small{font-weight:500;color:#8a877e;font-size:22px;margin-left:14px}
.issue{color:#4d4b45;font-size:26px;margin-top:4px}
.lead{font-size:46px;line-height:1.35;font-weight:800;margin:44px 0 40px;letter-spacing:-.01em}
.lights{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.light{background:#fffefb;border:2px solid #e4e2da;border-radius:22px;padding:26px 30px}.light .n{font-size:24px;color:#4d4b45}.light .s{font-size:40px;font-weight:800;display:flex;align-items:center;gap:14px;margin:6px 0}.light .s::before{content:"";width:20px;height:20px;border-radius:50%;background:currentColor;box-shadow:0 0 0 6px rgba(0,0,0,.06)}.light .w{font-size:22px;color:#8a877e}
.g{color:#1a7a2e}.r{color:#b42318}.y{color:#9a6b00}
.nums{display:grid;grid-template-columns:repeat(4,1fr);gap:18px;margin-top:34px}.num{background:#141412;color:#f6f5f1;border-radius:22px;padding:22px 24px}.num .k{font-size:20px;color:#b8b5aa}.num .v{font-size:36px;font-weight:800;margin-top:4px;letter-spacing:-.01em}
.an{margin-top:34px;background:#fffefb;border:2px solid #e4e2da;border-radius:22px;padding:24px 30px}.an .k{font-size:22px;color:#8a877e}.an .v{font-size:30px;font-weight:800;margin:4px 0}.an .w{font-size:22px;color:#4d4b45}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;color:#8a877e;font-size:22px}.foot b{color:#141412;font-size:26px}
</style></head><body><div class="wrap">
<div class="brand">${t('资金流周报')}<small>${en?'资金流周报':'Money Flow Weekly'}</small></div><div class="issue">${esc(title)} · ${en?'traditional / modern / alternative / Web3 data':'传统 / 现代 / 另类 / Web3 四类数据'}</div>
<div class="lead">${esc(concl||(en?'One page a week, four lights, one call that can be proven wrong.':'每周一页，四盏灯，一个可被证伪的判断。'))}</div>
<div class="lights">${lights.map(([n,s,w])=>`<div class="light"><div class="n">${n}</div><div class="s ${cls(s)}">${s}</div><div class="w">${esc(w)}</div></div>`).join('')}</div>
<div class="nums">${nums.map(([k,v])=>`<div class="num"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('')}</div>
${anHtml}
<div class="foot"><div><b>${esc(SITE)}${en?'/en':''}</b><br>${en?'Primary sources only · refreshed hourly':'数据全部来自一手来源 · 每小时自动更新'}</div><div>${D.generated.slice(0,10)}</div></div>
</div></body></html>`;
const outDir=en? path.join(ROOT,'site/en') : path.join(ROOT,'site'); fs.mkdirSync(outDir,{recursive:true}); fs.writeFileSync(path.join(outDir,'card.html'), html);
const chrome=['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium-browser','/usr/bin/chromium'].find(p=>fs.existsSync(p));
if(chrome){ try{ execFileSync(chrome,['--headless=new','--disable-gpu','--hide-scrollbars','--no-sandbox','--window-size=1080,1350','--screenshot='+path.join(outDir,'card.png'),'file://'+path.join(outDir,'card.html')],{stdio:'ignore',timeout:60000}); console.log('[card]', path.relative(ROOT,path.join(outDir,'card.png'))); }catch(e){ console.error('[card] screenshot failed:', e.message); } }
else console.log('[card] card.html (no chrome found for png)');
}
