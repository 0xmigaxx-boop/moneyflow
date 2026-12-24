// 双语词典与单位换算。中文是键，英文是按英文读者习惯另写的，不是逐句翻译。
// 用法：const {t,bi,F,...}=makeI18n('en');  t('中文键') → 英文；缺词条时回退中文（页面不会坏，只是没翻）。
export const EN = {
  // ---- 品牌与导航 ----
  '资金流周报': 'Money Flow Weekly',
  '个股档案': 'Stock files',
  '流动性': 'Liquidity', '比特币': 'Bitcoin', '黄金': 'Gold', '预测市场': 'Prediction markets', '链上': 'On-chain', '判断': 'The call',
  '宏观周报': 'Macro weekly',
  '每周一页 · 传统、现代、另类、Web3 四类数据 · 一个可被证伪的判断 · 生成': 'One page a week · traditional, modern, alternative and Web3 data · one call that can be proven wrong · built',
  '每周一页：美元流动性、比特币资金、黄金、预测市场与链上数据，加一个可被证伪的判断。': 'One page a week: dollar liquidity, Bitcoin flows, gold, prediction markets and on-chain data, plus one call that can be proven wrong.',
  '本期作者评论暂只有中文；英文版待补。': "The author's commentary for this issue is in Chinese only so far. English to follow.",
  // ---- 单位与小词 ----
  '吨': 't', '张': 'contracts', '美元': 'USD', '美元/盎司': 'USD/oz', '亿美元': '$bn',
  '一周': '1w', '四周': '4w', '一个月': '1m', '上月': 'last month', '五个交易日': '5 sessions', '个百分点': 'pp',
  '未平仓': 'OI', '持仓日': 'as of', '2 年期': '2y', '联邦基金': 'fed funds', '负值 = 市场在定价降息': 'below zero = cuts priced in',
  'SRF 近 30 日最高用量': 'SRF peak use, 30d', 'ETF 本周': 'ETF this week', '稳定币四周': 'stablecoins 4w', 'GLD 20 个交易日': 'GLD 20 sessions',
  '准备金': 'Reserves', '净流动性': 'net liquidity', '数据不足': 'not enough data', '规则：': 'Rule: ',
  '合计': 'Total', '净流动性 一周': 'Net liquidity, 1w', '金价': 'Gold', '历史相似周 ': 'Analog weeks', '最像本周': 'Closest to this week', '的五周：': ', five weeks: ', 'closest of': 'closest of', 'weeks since 2018': 'weeks since 2018',
  '10y real yield': '10y real yield', 'broad dollar index': 'broad dollar index', 'reserve balances': 'reserve balances', 'BTC price': 'BTC price',
  'CME BTC non-commercial net': 'CME BTC non-commercial net', 'COMEX gold non-commercial net': 'COMEX gold non-commercial net', 'gold (GLD-implied)': 'gold (GLD-implied)', 'China official gold': 'China official gold',
  'USD stablecoin supply': 'USD stablecoin supply', 'GLD tonnes': 'GLD tonnes',
  // ---- 四盏灯 ----
  '中性': 'Neutral', '宽松': 'Easing', '收紧': 'Tightening', '流入': 'Inflow', '流出': 'Outflow', '扩张': 'Expanding', '收缩': 'Shrinking',
  '准备金四周变化 ≥ +500 亿为宽松、≤ −500 亿为收紧；SOFR−IORB ≥ 10bp 直接判收紧': 'Reserves up ≥ $50bn over 4 weeks = easing, down ≥ $50bn = tightening; SOFR − IORB ≥ 10bp overrides to tightening',
  'ETF 本周净流入与稳定币四周变化同为正为流入、同为非正为流出，否则中性': 'Inflow when this week\'s ETF flow and the 4-week stablecoin change are both positive; outflow when both are zero or negative; otherwise neutral',
  '总供应四周变化 ≥ +1% 扩张、≤ −1% 收缩': 'Total supply up ≥ 1% over 4 weeks = expanding, down ≥ 1% = shrinking',
  'GLD 持仓 20 个交易日变化 ≥ +5 吨流入、≤ −5 吨流出': 'GLD holdings up ≥ 5 t over 20 sessions = inflow, down ≥ 5 t = outflow',
  // ---- 表格与卡片 ----
  '指标': 'Indicator', '一周变化': 'Weekly change', '日期': 'Date', '净流入': 'Net flow', '本周合计': 'This week', '上周合计': 'Last week',
  '单位：亿美元。周三对周三。来源：美联储 H.4.1、美国财政部 DTS、纽约联储。': 'In $bn, Wednesday to Wednesday. Sources: Fed H.4.1, Treasury Daily Statement, New York Fed.',
  '单位：亿美元。来源：Farside Investors，日度加总，手工录入。': 'In $m. Source: Farside Investors, daily totals, entered by hand.',
  '本周数据待抓取': 'Waiting for this week\'s data', '待录入': 'Not entered yet', '待录入 · manual CSV': 'Not entered yet · manual CSV', '数据累积中，满 6 期后出图': 'Accumulating; chart appears after 6 points',
  '下周日历': 'Week ahead', '观察条件': 'Condition', '对判断的影响': 'Effect on the call', '什么情况下我会改判断': 'What would change my mind', '上期复盘': 'Review of last call', '备注': 'Notes',
  '本周判断': "This week's call", '美元流动性': 'USD liquidity', '比特币资金': 'Bitcoin flows', '链上美元': 'On-chain dollars',
  '传统': 'Traditional', '现代': 'Modern', '另类': 'Alternative',
  '美联储、财政部、美债、CFTC': 'Fed, Treasury, Treasuries, CFTC', 'ETF、Coin Metrics、美元指数': 'ETFs, Coin Metrics, dollar index', '预测市场、情绪': 'prediction markets, sentiment', '稳定币、DeFi、链上估值': 'stablecoins, DeFi, on-chain valuation',
  '数据来源 Sources': 'Sources', '净流动性 = 美联储总资产 − TGA − 隔夜逆回购（计算值）。本页为研究记录，不构成投资建议。': 'Net liquidity = Fed total assets − TGA − ON RRP (computed). This page is a research log, not investment advice.',
  // ---- 01 流动性 ----
  '财政部账户 TGA · 近 12 个月': 'Treasury General Account · 12 months', '隔夜逆回购 RRP · 近 12 个月': 'Overnight reverse repo · 12 months',
  '简化净流动性 · 周度 · 近 3 年': 'Net liquidity proxy · weekly · 3 years', '银行准备金余额 · 近 3 年': 'Bank reserve balances · 3 years',
  '银行体系里真正能动用的钱。准备金比"净流动性代理"更直接；2019 年 9 月回购危机前就是它先告急。': 'The money banks can actually use. Reserves are a more direct read than the net-liquidity proxy; they were the first thing to flash before the September 2019 repo squeeze.',
  '回购压力 SOFR − IORB · 近 12 个月': 'Repo pressure, SOFR − IORB · 12 months',
  '隔夜回购利率高过准备金利率，说明银行间抵押借钱比把钱放美联储还贵，是流动性偏紧的早期信号。': 'When overnight repo trades above the rate the Fed pays on reserves, borrowing against collateral costs more than parking cash at the Fed. That is an early sign of tight liquidity.',
  '市场定价的利率路径 · 近 12 个月': 'Rate path priced by the market · 12 months',
  '用 2 年期美债替代需授权的 CME FedWatch：低于 0 越多，市场押注的降息越多。': 'The 2-year Treasury stands in for CME FedWatch, which needs a licence. The further below zero, the more cuts the market is betting on.',
  '10 年期实际利率 · 近 12 个月': '10-year real yield · 12 months',
  '黄金的对手盘：实际利率越高，持有不生息的黄金机会成本越高。': 'Gold\'s opponent: the higher the real yield, the more it costs to hold an asset that pays nothing.',
  '美元指数（美联储广义） · 近 12 个月': 'Dollar index (Fed broad) · 12 months',
  '美联储 H.10 贸易加权指数，公共领域；走势与 ICE 美元指数一致但权重更全。': 'The Fed\'s trade-weighted H.10 index, public domain. It tracks the ICE dollar index but with broader weights.',
  // ---- 02 比特币 ----
  '美国现货 ETF 日净流入': 'US spot ETF daily net flow', '比特币价格 · 近 12 个月': 'Bitcoin price · 12 months', 'MVRV 估值冷热 · 近 12 个月': 'MVRV, hot or cold · 12 months',
  '市值除以所有币最后一次移动时的总成本。低于 1 = 平均持币者亏损。': 'Market cap divided by what every coin cost when it last moved. Below 1 means the average holder is under water.',
  '低于 1：市场整体持仓亏损（历史上接近底部区域）': 'Below 1: holders under water on average (historically near bottoms)', '高于 3：历史上接近顶部区域': 'Above 3: historically near tops', '1–3：中间区域': '1–3: middle of the range',
  'CME 比特币期货 非商业净头寸 · 近 3 年': 'CME Bitcoin futures, non-commercial net · 3 years',
  'CFTC 持仓报告：对冲基金等投机盘的净多单。每张 5 BTC。': 'CFTC Commitments of Traders: net longs held by hedge funds and other speculators. One contract is 5 BTC.',
  '加密恐惧与贪婪指数 · 近 12 个月': 'Crypto Fear & Greed · 12 months', '综合波动、成交、社交热度、主导率的情绪合成指标。极端值比中间值有用。': 'A sentiment composite of volatility, volume, social buzz and dominance. The extremes are more useful than the middle.',
  '极度恐惧': 'Extreme fear', '恐惧': 'Fear', '贪婪': 'Greed', '极度贪婪': 'Extreme greed',
  // ---- 03 黄金 ----
  'SPDR GLD 黄金持仓 · 近 12 个月': 'SPDR GLD gold holdings · 12 months', 'GLD 是全球最大的黄金 ETF，持仓变化是最快能看到的黄金 ETF 资金信号。': 'GLD is the largest gold ETF in the world. Its holdings are the fastest visible read on gold ETF flows.',
  '金价（由 GLD 净值推算） · 近 12 个月': 'Gold price (implied from GLD NAV) · 12 months', 'LBMA 金价需 ICE 授权，这里用 GLD 每股净值 ÷ 每股含金量反推，误差在千分之一以内。': 'The LBMA price needs an ICE licence, so this divides GLD\'s NAV per share by its gold per share. The error is under 0.1%.',
  'COMEX 黄金期货 非商业净头寸 · 近 3 年': 'COMEX gold futures, non-commercial net · 3 years', '投机盘净多单。每张 100 盎司。净多创新高时上涨拥挤，回落时往往是机构在减仓。': 'Speculators\' net longs, 100 oz per contract. Record net longs mean a crowded trade; a drop usually means funds are cutting.',
  '中国官方黄金储备': 'China official gold reserves', '外管局月度公布，手工录入。': 'Published monthly by SAFE, entered by hand.', '全球黄金 ETF 与央行购金': 'Global gold ETFs and central-bank buying',
  '央行购金与全球 ETF 为月度数据，滞后约两个月，放在长期数据库，不每周更新。': 'Central-bank purchases and global ETF data are monthly and about two months late. They live in the long-run database, not the weekly page.',
  // ---- 04 预测市场 ----
  '下次 FOMC 决议概率': 'Next FOMC decision, odds', '结果': 'Outcome', '两个市场独立定价，差距大说明有人在算错。百分点变化为七天前快照对比。': 'Two markets price independently; a wide gap means someone is wrong. Point changes are against the snapshot seven days ago.',
  '比特币本月价位概率': 'Bitcoin price levels this month', '以现价为中心上下各取三档。"触及"是月内任意时点碰到。': 'Three levels above and below the current price. "Touch" means at any point during the month.',
  '黄金月底前价位概率': 'Gold price levels by month end', '衰退概率': 'Recession odds', 'Kalshi 为"下一次衰退从哪个季度开始"，Polymarket 为"到年底前是否衰退"。': 'Kalshi asks which quarter the next recession starts; Polymarket asks whether there is one by year end.',
  '预测市场数据待抓取': 'Waiting for prediction-market data',
  // ---- 05 链上 ----
  '美元稳定币总供应 · 近 12 个月': 'USD stablecoin supply · 12 months', '链上美元的总量。扩张说明有新钱进场，收缩说明资金在离开加密体系。': 'All the dollars on-chain. Growth means new money is arriving; shrinkage means money is leaving crypto.',
  '稳定币结构': 'Who issues the dollars on-chain', '发行方': 'Issuer', '规模（亿美元）': 'Size ($bn)', '份额': 'Share', '。USDT 份额上升通常对应离岸与新兴市场需求，USDC 对应美国合规资金。': '. A rising USDT share usually means offshore and emerging-market demand; USDC tracks regulated US money.',
  'DeFi 总锁仓 TVL · 近 12 个月': 'DeFi total value locked · 12 months', '锁在链上协议里的资产总值，含价格效应，看方向不看绝对值。': 'Assets locked in on-chain protocols. It includes price effects, so read the direction, not the level.',
  // ---- 相似周 ----
  '历史相似周': 'Weeks that looked like this one', '相似周': 'Analog week', '相似度': 'Similarity', '比特币 +4 周': 'BTC +4w', '比特币 +12 周': 'BTC +12w', '黄金 +4 周': 'Gold +4w', '黄金 +12 周': 'Gold +12w', '中位数 / 上涨次数': 'Median / times up',
  '本周的 11 个特征（括号内为相对 2018 年以来的标准分）': 'This week\'s 11 features (z-score since 2018 in brackets)',
  '方法：每周把准备金、净流动性、稳定币、MVRV、实际利率、利率预期、美元、黄金 ETF、比特币与金价动量、恐惧贪婪共 11 个特征标准化，按欧氏距离找最近的周，剔除最近 8 周和相邻 6 周的重复。不是预测，是"上次长这样时后来发生了什么"。样本只有一个周期半，当参考，不当信号。': 'Method: each week, 11 features (reserves, net liquidity, stablecoins, MVRV, real yields, rate expectations, the dollar, gold ETF holdings, Bitcoin and gold momentum, fear & greed) are standardised and the nearest weeks by Euclidean distance are picked, skipping the last 8 weeks and any two within 6 weeks of each other. Not a forecast, just "what happened the last time it looked like this". The sample is a cycle and a half: a reference, not a signal.',
  '准备金 4 周变化 %': 'Reserves 4w %', '净流动性 4 周变化 %': 'Net liquidity 4w %', '稳定币 4 周变化 %': 'Stablecoins 4w %', 'MVRV': 'MVRV', '实际利率 4 周变化 pp': 'Real yield 4w pp', '2y−EFFR bp': '2y−EFFR bp', '美元指数 4 周变化 %': 'Dollar 4w %', 'GLD 持仓 4 周变化 %': 'GLD holdings 4w %', '比特币 4 周涨跌 %': 'BTC 4w %', '金价 4 周涨跌 %': 'Gold 4w %', '恐惧贪婪': 'Fear & greed',
  // ---- 个股页 ----
  '解禁、内部人交易、催化剂 · 一手来源': 'Lock-ups, insider trades, catalysts · primary sources only',
  '解禁、内部人交易与催化剂': 'Lock-ups, insider trades and catalysts',
  '投资一家公司之前该知道的：接下来 90 天有什么、有多少股票可能被卖出、谁在卖、原始文件在哪。全部一手来源。': 'What to know before you buy a company: what happens in the next 90 days, how many shares could hit the market, who is selling, and where the original documents are. Primary sources only.',
  '研究记录，不构成投资建议。': 'A research log, not investment advice.',
  '股份供应、解禁时间表、内部人交易、SEC 文件与未来事件，全部注明一手来源。': 'share supply, lock-up schedule, insider trades, SEC filings and upcoming events, every item with its primary source.',
  '股份供应': 'Supply', '内部人': 'Insiders', '事件': 'Events', '文件': 'Filings', '研究': 'Thesis',
  '事实更新': 'facts updated', '价格更新': 'price as of',
  '最新收盘': 'Last close', '日': 'day', '较发行价': 'vs IPO price', '发行价': 'IPO price', '市值 / 完全稀释': 'Market cap / fully diluted', '完全稀释': 'fully diluted', '股本': 'shares out', '股': 'shares',
  '未来 90 天最多可解锁': 'Max unlockable, next 90 days', '占总股本': 'of shares out', '约': '≈', '个日均成交量': 'days of avg volume',
  '股价与事件 · 近两年': 'Price and events · two years', 'daily close · 标记可悬停': 'daily close · hover the markers',
  '价格来自': 'Price from', '（待配置 Alpha Vantage key）': '(Alpha Vantage key not set)', '，日线收盘，仅作展示；事件标记来自下方 SEC 文件。': ', daily closes, for display only; event markers come from the SEC filings below.',
  '价格数据待配置：在仓库 Secrets 里加 ALPHAVANTAGE_API_KEY 后自动出图。': 'Price chart pending: add ALPHAVANTAGE_API_KEY to the repository secrets and it draws itself.',
  '内部人卖出': 'insider sale', '内部人买入': 'insider buy', '解禁节点': 'lock-up release', 'IPO 首日': 'IPO day', '灰柱 = 成交量': 'grey bars = volume', '买入': 'buy',
  '股份供应与解禁': 'Share supply and lock-ups', 'IPO 与股本': 'IPO and share count', '发行价 / 首日': 'IPO price / first trade', '首日收': 'day-1 close', '公司新发 / 老股': 'New shares / selling holders', '含超额': 'incl. greenshoe', '，已全额行使': ', fully exercised',
  '募资总额': 'Gross proceeds', '同步私募': 'Concurrent private placement', 'A 类（估）': 'Class A (est.)', 'N 类（估）': 'Class N (est.)', 'A 类 / B 类': 'Class A / Class B', '总股本（估）': 'Total shares (est.)', '完全稀释（估）': 'Fully diluted (est.)',
  '期权 / RSU 在外': 'Options / RSUs outstanding', '行权价': 'strike', '可转债可转 N 类': 'Convertible notes → Class N', '控制权：': 'Control: ',
  '锁定协议：谁、锁多久、何时早释放': 'Lock-up: who, how long, early releases', '持有人类别': 'Holder group', '基础到期': 'Base expiry', '早释放': 'Early release', '原文': 'source',
  '解禁时间表': 'Unlock schedule', '上限口径（"最多可转让"），不等于实际卖出': 'upper bound ("may be sold"), not actual sales', '节点': 'Event', '最多股数': 'Max shares', '状态': 'Status', '来源': 'Source',
  '预计': 'Estimated', '已披露': 'Disclosed', '已发生': 'Done', '公司指引': 'Company guidance', '未来': 'Upcoming', '确定': 'Confirmed',
  '内部人：实际交易': 'Insiders: actual trades', '交易日': 'Trade date', '人': 'Who', '类型': 'Type', '股数': 'Shares', '价格': 'Price', '交易后持有': 'Held after', '处置': 'Disposed', '取得': 'Acquired', '申报': 'filed',
  '类型代码：S 公开卖出 · P 公开买入 · M 行权 · F 代扣税（不是卖给市场）· A 授予 · G 赠与 · J 其他 · 144 为拟出售申报（不是已卖出）。这几类不能相加当"抛压"。': 'Codes: S open-market sale · P open-market buy · M option exercise · F shares withheld for tax (not sold to the market) · A grant · G gift · J other · 144 is a notice of intent to sell (not a sale). Do not add these up and call it selling pressure.',
  '10 月以来 Form 144 申报': 'Form 144 notices since October:', '份。': '.',
  '接下来会发生什么': 'What happens next', '"预计"的日期按历史节奏推算，以公司公告为准。财报后两个交易日是多数锁定协议的触发点。': '"Estimated" dates are inferred from past cadence; the company\'s announcements rule. The second trading day after earnings is the trigger in most lock-up agreements.',
  'SEC 文件与财务': 'SEC filings and financials', '关键文件': 'Key filings', '全部文件：': 'All filings: ', 'EDGAR 公司页': 'EDGAR company page', '内部人页': 'insider page', '财务': 'Financials', '期间': 'Period', '收入': 'Revenue', '净利润': 'Net income',
  '最近一季收入结构：': 'Latest quarter revenue mix: ', '现金：': 'Cash: ', '财务数据待抓取': 'Financials pending', '来源：': 'Source: ', '见链接': 'link',
  '研究与判断': 'Thesis and conditions', '三个争议': 'Three debates', '待写': 'To be written', '来源清单': 'Source list', '相关视频与研究': 'Related videos and research',
  '本页为研究记录，不构成投资建议。事实部分以 SEC EDGAR 一手文件为准，估算口径已逐项标注；"最多可解锁"是协议上限，不等于实际卖出。生成': 'A research log, not investment advice. Facts come from primary SEC EDGAR filings; every estimate is labelled. "Max unlockable" is the contractual ceiling, not actual selling. Built',
  '对照工具：': 'Compare with: ', '媒体引用招股书：2026 年前九个月收入': 'Press citations of the prospectus: revenue for the first nine months of 2026', '净亏损': 'net loss', '10 月底收入运行率': 'run-rate at end of October', '最新': 'Last', '下一个节点：': 'Next: ',
};
// 内部人类型与状态是公式化短语，按片段换
const INS_PHRASES=[['代扣税（非卖出）','tax withholding (not a sale)'],['代扣税','tax withholding'],['IPO 售股','IPO selling shareholder'],['拟出售','notice of intent to sell'],['同一计划','same plan'],['基金实物分配取得','received via in-kind fund distribution'],['拟出售申报','notice of intent to sell'],['信托部分','trust portion'],['卖出','sale'],['买入','buy'],['行权','exercise'],['授予','grant'],['赠与','gift'],['订立','adopted'],['，','; '],['（','('],['）',')']];
// 预测市场行标签（sources.mjs 生成的中文模板）
const PM_RULES=[[/^不变$/,'No change'],[/^加 (\d+)bp 以上$/,'+$1bp or more'],[/^降 (\d+)bp 以上$/,'−$1bp or more'],[/^加 (\d+)bp$/,'+$1bp'],[/^降 (\d+)bp$/,'−$1bp'],
  [/^本月触及 (\$[\d,]+)$/,'Touches $1 this month'],[/^本月跌到 (\$[\d,]+)$/,'Falls to $1 this month'],[/^月底前触及 (\$[\d,]+)$/,'Touches $1 by month end'],[/^月底前跌到 (\$[\d,]+)$/,'Falls to $1 by month end'],
  [/^美国衰退（到 (\d{4}) 年底）$/,'US recession by end of $1'],[/^(\d{4})Q(\d) 开始$/,'Starts $1 Q$2']];
const SOURCE_EN={'Farside Investors (手工录入)':'Farside Investors (entered by hand)','SPDR Gold Shares (State Street / World Gold Trust Services) 历史数据':'SPDR Gold Shares historical archive (State Street / World Gold Trust Services)','SPDR Gold Shares 历史数据 (NAV/Share ÷ Ounces per Share, 10:30 纽约时间)':'SPDR Gold Shares historical archive (NAV per share ÷ ounces per share, 10:30 New York)','纽约联储 SOFR/EFFR · 美联储 IORB':'New York Fed SOFR/EFFR · Federal Reserve IORB','U.S. Treasury 每日收益率曲线':'U.S. Treasury daily yield curve'};
export function makeI18n(L='zh'){
  const en = L==='en';
  const fmt=(v,d=0)=>v==null||isNaN(v)?'—':(+v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
  const signed=(v,d=0)=>v==null||isNaN(v)?'—':(v>0?'+':'')+fmt(v,d);
  const t = s => en ? (EN[s] ?? s) : s;
  // 双语标签：中文版 "中文 <span class=en>英文</span>"，英文版只留英文（优先词典里的正式英文，其次给定的副标）
  const bi = (zh, sub) => en ? (EN[zh] ?? sub ?? zh) : (sub ? `${zh} <span class="en">${sub}</span>` : zh);
  // 结构化数据里的字段：英文版优先取 key_en
  const F = (o, k) => (en && o && o[k+'_en'] != null) ? o[k+'_en'] : (o ? o[k] : undefined);
  // 亿美元 ↔ $bn
  const uYi = en ? '$bn' : '亿美元';
  const fYi = (v,d=0) => en ? fmt(v==null?v:v/10, d) : fmt(v,d);
  const sYi = (v,d=0) => en ? signed(v==null?v:v/10, d) : signed(v,d);
  const scYi = rows => en ? rows.map(r=>({...r, value:r.value/10})) : rows;
  // ETF 日流：亿美元 ↔ $m
  const uEtf = en ? '$m' : '亿美元';
  const sEtf = v => en ? signed(v==null?v:v*100, 0) : signed(v,2);
  const scEtf = rows => en ? rows.map(r=>({...r, value:r.value*100})) : rows;
  // 金额（个股财务）：中文 "14.5 亿"，英文 "$1.45bn" / "$207m"
  const money = v => v==null ? '—' : en ? (Math.abs(v)>=1e9 ? '$'+(v/1e9).toFixed(2)+'bn' : Math.abs(v)>=1e6 ? '$'+(v/1e6).toFixed(0)+'m' : '$'+fmt(v)) : (v/1e8).toFixed(Math.abs(v)>=1e10?0:1)+' 亿';
  const insType = s => { if(!en) return s; let x=String(s||''); x=x.replace(/（10b5-1，(\d{4}-\d{2}-\d{2}) 订立）/g,' (10b5-1 plan adopted $1)').replace(/（10b5-1）/g,' (10b5-1)'); x=INS_PHRASES.reduce((y,[a,b])=>y.split(a).join(b), x); return x.replace(/\s*\(/g,' (').trim(); };
  // 行文里的金额：中文 "−820 亿美元"，英文 "−$82bn" / "−$902m"
  const amtYi = (v,d=0) => v==null||isNaN(v) ? '—' : en ? (v<0?'−':'+')+'$'+fmt(Math.abs(v)/10,d)+'bn' : signed(v,d)+' 亿美元';
  const amtEtf = v => v==null||isNaN(v) ? '—' : en ? (v<0?'−':'+')+'$'+fmt(Math.abs(v)*100,0)+'m' : signed(v,2)+' 亿';
  // 英文页最后一遍：把残留的全角标点换成英文标点
  const punct = html => !en ? html : html.replace(/（/g,' (').replace(/）/g,')').replace(/；/g,'; ').replace(/，/g,', ').replace(/：/g,': ').replace(/、/g,', ').replace(/。/g,'. ').replace(/ {2,}\(/g,' (').replace(/\( /g,'(').replace(/\(\s*\)/g,'');
  const status = s => t(s);
  const pmLabel = s => !en ? s : (PM_RULES.reduce((x,[re,rep])=>x===s&&re.test(s)? s.replace(re,rep) : x, s));
  const srcName = s => en ? (SOURCE_EN[s] ?? s) : s;
  return { L, en, t, bi, F, uYi, fYi, sYi, scYi, uEtf, sEtf, scEtf, money, insType, status, pmLabel, srcName, amtYi, amtEtf, punct, fmt, signed };
}
