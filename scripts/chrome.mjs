// 站点骨架（两种语言、三类页面共用）：左侧竖排导航（桌面）/ 顶部横排（手机）、右上角 中文|EN 切换、章节滚动定位。
// 命名以英文为准，中文取最接近的词：Weekly 周报 · Stocks 个股档案 · Liquidity 流动性 · Bitcoin 比特币 · Gold 黄金 · US equities 美股 · Prediction markets 预测市场 · On-chain 链上 · Verdict 结论
export const NAV = {
  weekly: { en: 'Weekly', zh: '周报' }, stocks: { en: 'Stocks', zh: '个股档案' },
};
export const CHROME_CSS = `
.shell{max-width:1440px;margin:0 auto;display:grid;grid-template-columns:236px minmax(0,1fr);align-items:start}
aside.side{position:sticky;top:0;height:100vh;overflow-y:auto;padding:26px 18px 24px 22px;border-right:1px solid var(--border);display:flex;flex-direction:column;gap:20px;background:var(--bg)}
.brand{font-weight:800;letter-spacing:.01em;font-size:17px;line-height:1.25;text-decoration:none;color:var(--ink);display:block}.brand small{display:block;font-weight:500;color:var(--muted);font-size:12px;margin-top:3px;letter-spacing:.02em}
.tabs{display:flex;flex-direction:column;gap:4px}.tab{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:10px;font-weight:700;font-size:14px;color:var(--ink2);text-decoration:none;border:1px solid transparent}.tab:hover{color:var(--ink);background:var(--surface)}.tab.active{background:var(--surface);border-color:var(--border);color:var(--ink)}
.tab .ico{width:18px;height:18px;border-radius:5px;background:var(--ink);opacity:.9;flex:none}.tab.stocks .ico{background:var(--s1)}
.secs{display:flex;flex-direction:column;gap:1px;margin:-8px 0 0 18px;padding-left:10px;border-left:1px solid var(--border)}
.secs a{font-size:13px;color:var(--muted);padding:6px 10px;text-decoration:none;border-radius:8px;display:flex;gap:8px;align-items:baseline}.secs a .no{font-size:10.5px;letter-spacing:.1em;font-weight:600;opacity:.7;min-width:18px}.secs a:hover{color:var(--ink)}.secs a.on{color:var(--ink);font-weight:700;background:var(--surface)}
.side-foot{margin-top:auto;font-size:11.5px;color:var(--muted);line-height:1.5}
.topbar{position:sticky;top:0;z-index:6;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 28px;background:color-mix(in srgb,var(--bg) 86%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid var(--border)}
.crumb{font-size:13px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.crumb b{color:var(--ink)}
.lang{display:inline-flex;align-items:center;border:1.5px solid var(--ink);border-radius:999px;padding:2px;background:var(--surface);flex:none}
.lang a{padding:4px 13px;border-radius:999px;font-size:13px;font-weight:800;letter-spacing:.02em;color:var(--ink);text-decoration:none;line-height:1.3}.lang a.on{background:var(--ink);color:var(--bg)}
.content{min-width:0}.content main{max-width:1000px;margin:0 auto;padding:0 28px 80px}
.mobile-only{display:none}
@media(max-width:1023px){
  .shell{display:block}
  aside.side{position:sticky;top:0;z-index:6;height:auto;overflow:visible;flex-direction:row;align-items:center;flex-wrap:wrap;gap:8px 14px;padding:10px 16px;border-right:0;border-bottom:1px solid var(--border);background:color-mix(in srgb,var(--bg) 90%,transparent);backdrop-filter:blur(10px)}
  .brand{font-size:15px}.brand small{display:none}
  .tabs{flex-direction:row;gap:4px}.tab{padding:5px 10px;font-size:13px}.tab .ico{display:none}
  .secs{flex-direction:row;flex-wrap:nowrap;overflow-x:auto;width:100%;order:9;margin:0;padding:2px 0 0;border:0;scrollbar-width:none;-webkit-overflow-scrolling:touch}.secs::-webkit-scrollbar{display:none}.secs a{white-space:nowrap;padding:4px 9px;font-size:12.5px}.secs a .no{display:none}
  .side-foot{display:none}
  .topbar{display:none}
  .mobile-only{display:inline-flex;margin-left:auto}
  .content main{padding:0 16px 64px}
}`;
// 侧栏 + 顶栏。sections: [{id,no,label}]；tabs: {weeklyHref, stocksHref, active:'weekly'|'stocks'}；lang: {L, otherHref}
export function chromeHtml({ L, sections = [], tabs, crumb = '', lang }) {
  const en = L === 'en'; const T = k => NAV[k][en ? 'en' : 'zh'];
  const switcher = extra => `<div class="lang ${extra}" role="group" aria-label="Language"><a href="${en ? lang.otherHref : '#'}" class="${en ? '' : 'on'}" ${en ? `onclick="try{localStorage.setItem('lang','zh')}catch(e){}"` : 'onclick="return false"'}>中文</a><a href="${en ? '#' : lang.otherHref}" class="${en ? 'on' : ''}" ${en ? 'onclick="return false"' : `onclick="try{localStorage.setItem('lang','en')}catch(e){}"`}>EN</a></div>`;
  const secs = sections.length ? `<nav class="secs" aria-label="Sections">${sections.map(s => `<a href="${s.href || '#' + s.id}"${s.id ? ` data-sec="${s.id}"` : ''}>${s.no ? `<span class="no">${s.no}</span>` : ''}${s.label}</a>`).join('')}</nav>` : '';
  const aside = `<aside class="side"><a class="brand" href="${tabs.weeklyHref}">${en ? 'Money Flow Weekly' : '资金流周报'}<small>${en ? '资金流周报' : 'Money Flow Weekly'}</small></a>
<nav class="tabs" aria-label="Pages"><a class="tab weekly ${tabs.active === 'weekly' ? 'active' : ''}" href="${tabs.weeklyHref}"><span class="ico"></span>${T('weekly')}</a><a class="tab stocks ${tabs.active === 'stocks' ? 'active' : ''}" href="${tabs.stocksHref}"><span class="ico"></span>${T('stocks')}</a></nav>
${secs}${switcher('mobile-only')}
<div class="side-foot">${en ? 'Primary sources only · refreshed hourly · not investment advice' : '一手来源 · 每小时更新 · 不构成投资建议'}</div></aside>`;
  const topbar = `<div class="topbar"><div class="crumb">${crumb}</div>${switcher('')}</div>`;
  return { aside, topbar };
}
// 首次访问按浏览器语言分流；之后记住选择
export const langScript = otherHref => `<script>(function(){try{var p=localStorage.getItem('lang');var L=document.documentElement.lang;var want=p||(((navigator.language||'').toLowerCase().indexOf('zh')===0)?'zh':'en');if(want!==L){location.replace(${JSON.stringify(otherHref)}+location.hash);}}catch(e){}})();</script>`;
// 章节滚动定位高亮
export const spyScript = `<script>(function(){var as=[].slice.call(document.querySelectorAll('.secs a[data-sec]'));if(!as.length||!('IntersectionObserver' in window))return;var map={};as.forEach(function(a){map[a.getAttribute('data-sec')]=a});var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){as.forEach(function(a){a.classList.remove('on')});var a=map[e.target.id];if(a){a.classList.add('on');if(a.scrollIntoView&&window.innerWidth<1024)a.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});}}})},{rootMargin:'-15% 0px -75% 0px'});Object.keys(map).forEach(function(id){var el=document.getElementById(id);if(el)io.observe(el)});})();</script>`;
