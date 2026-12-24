# 资金流周报 · Money Flow Weekly

每周一页：美元流动性、比特币资金、黄金，加一个可被证伪的判断和上期复盘。

## 每周流程（约 1 小时写作，其余自动）
网站 https://0xmigaxx-boop.github.io/moneyflow/ 由 GitHub Actions 每小时自动抓数据、重建、发布，本地不用开着。每周一 8:30（北京时间）另有一个任务生成 AI 草稿包到 `周报/草稿/`。你每周只做三件事：
1. 终端进入本目录，`./新一期.sh`：上一期归档到 `周报/归档/日期.md`（变成网站上的往期页，数据保留当时的样子），生成新的 `当期.md` 模板（上期判断和条件已带进「复盘」），并生成今天的数据包 `周报/草稿/日期.md`。
2. 看数据包。没配 Claude key 就整段贴给 Codex/ChatGPT 要草稿；配了 key 草稿已在文件末尾。再手工补 ETF 流入 `data/manual/etf_flows.csv`（没配 ETF API key 的话）。
3. 写 `当期.md` 的「结论」「判断」「条件」「日历」「复盘」（复盘每条行尾标 【对】【错】【未触发】），本地预览 `./更新.sh`，然后发布：
   ```
   git add -A && git commit -m "Issue 002" && git push
   ```
   一分钟内网站更新，`site/card.png` 是可直接发小红书 / X 的分享卡（1080×1350）。立刻刷新数据：`gh workflow run update-and-deploy`；看运行记录：`gh run list --limit 3`。

## 个股档案（stocks/）
每只股票两份文件：`股票/<代码>.json` 是经核对的事实（IPO、股本、锁定协议、解禁时间表、内部人交易、文件、事件、财务，每条带来源），`股票/<代码>.md` 是研究与判断（一句话、三个争议、条件、来源清单、视频）。`scripts/stocks/fetch.mjs` 用 Yahoo Finance 图表接口（无需 key）抓两年日线开高低收与成交量，画周 K 与日 K；用 Alpha Vantage（`ALPHAVANTAGE_API_KEY`）抓概览、内部人交易（价格兜底），用 Finnhub（可选）抓文件、财报日、新闻，`scripts/stocks/build.mjs` 生成 `site/stocks/<代码>/`。
SEC EDGAR 屏蔽了云端服务器和国内网络，所以 EDGAR 原文由会话里的美国通道读取后手工录入 JSON；自动增量靠 Finnhub。新增一只股票：复制 ANT.json / ANT.md 改内容即可。

## 双语（中文 / English）

- 导航：桌面端左侧竖排（周报 / 个股档案 两个页签，下面是本页章节，点击直接滚动、滚动时高亮），手机端收成顶部横条。右上角「中文 | EN」分段开关，选择记在浏览器里；第一次访问按浏览器语言自动跳转（非中文浏览器默认看英文版）。骨架代码在 `scripts/chrome.mjs`。
- 命名以英文为准，中文取最接近的词：Weekly 周报 · Stocks 个股档案 · Liquidity 流动性 · Bitcoin 比特币 · Gold 黄金 · US equities 美股 · Prediction markets 预测市场 · On-chain 链上 · Verdict 结论。
- 中文页在根目录，英文页在 `/en/` 下，目录结构镜像（`/en/index.html`、`/en/stocks/coin/`、`/en/card.png`）。
- 三层文字分开处理：
  1. 页面骨架（标题、表头、说明）走 `scripts/i18n.mjs` 词典，中文是键，英文按英文读者习惯另写；单位自动换算（亿美元→$bn，ETF 日流→$m，吨→t，张→contracts）。
  2. 作者判断：`周报/当期.md`（中文）与 `周报/当期.en.md`（英文，段落名 Summary / Verdict / Conditions / Calendar / Review / Notes；旧名 Conclusion / Call 仍可用）。两种语言各写一稿，**不互译**；英文文件缺失时英文页回退中文并标注。个股同理：`股票/<T>.md` 与 `股票/<T>.en.md`（One line / Three debates / Conditions / Sources / Videos and research）。
  3. 数据文件里的描述：`股票/<T>.json` 的字段加 `_en` 后缀（`desc_en`、`what_en`、`who_en`、`note_en`、`control_en`、`tags_en` 等），缺失时回退中文。内部人类型与状态等公式化短语由脚本自动换。
- 检查英文页是否还有漏网中文：`grep -o '[一-龥]' site/en/index.html | wc -l`。

## 页面结构
页首：一句话结论 → 四盏灯（规则写死）→ 下周日历 → 历史相似周 → 比特币周期位置 → 个股档案入口。然后六个数据板块：01 流动性、02 **美股**（标普 500 / 纳斯达克 100 / VIX 只放数字、比特币与纳指 90 日相关；放在前面是因为它是宏观之外的另一个参照面）、03 比特币（ETF 日流、**Deribit 期权**：按行权价的未平仓、最大痛点、三个主要到期日、期权隐含价位概率 vs Polymarket、DVOL）、04 黄金、05 预测市场（每张卡底部有来源与原市场链接）、06 链上。最后 07 结论：判断、条件、复盘、记分板、往期。

## 历史相似周怎么算
每个周三把 13 个特征标准化，分五类：钱（准备金 / 净流动性 / 稳定币 / 美元 / GLD 四周变化）、估值（MVRV、比特币距前高 %）、利率（实际利率四周变化、2y−EFFR）、动量（比特币、金价、标普 500 四周涨跌）、情绪（恐惧贪婪），从 2018 年起按欧氏距离找最近的 5 周（剔除最近 8 周和相邻 6 周），列出每周当时的"距前高"与 MVRV，以及之后 4/12 周比特币与金价涨跌。页面上有一段"怎么读"。"比特币周期位置"卡片把本轮回撤 / 天数与 2017→2018、2021→2022 两轮顶到底对照。代码在 `scripts/analog.mjs`（`findAnalogs`、`cyclePosition`），只做参考，不做信号。

## 三个可选的 key（都用 `gh secret set 名字` 设置，key 不进代码）
| key | 作用 | 怎么拿 |
|---|---|---|
| `SOSOVALUE_API_KEY` 或 `COINGLASS_API_KEY` | 比特币 ETF 日流入自动化，替代手抄 Farside | sosovalue.com 开发者页 / coinglass.com/pricing 免费档 |
| `ANTHROPIC_API_KEY` | 周一自动生成 AI 草稿段落（否则只生成数据包） | console.anthropic.com，每周一次约几美分 |
| `ALPHAVANTAGE_API_KEY` | 个股页：日线价格、公司概览、内部人交易自动更新（每 20 小时一次） | alphavantage.co/support/#api-key，免费，30 秒 |
| `FINNHUB_API_KEY`（可选） | 个股页：文件列表、财报日、新闻 | finnhub.io/register，免费 |
本地预览可把同名变量写进 `.env`（已被 .gitignore 排除）。网站地址换成自己域名后，在仓库 Settings → Variables 加 `SITE_URL`，分享卡会用它。

## 数据来源与授权
- 美股：FRED 公开 CSV（SP500 / NASDAQ100，标普授权的 10 年窗口），不可达时回退 Yahoo Finance 图表接口；VIX 用 Cboe 官方历史 CSV。
- 比特币期权：Deribit 公开接口（`get_book_summary_by_currency`、DVOL `get_volatility_index_data`），无需 key；约占全球 BTC 期权未平仓四分之三，CME 不在内。期权隐含概率 = 相邻行权价 call 美元价差 ÷ 行权价间距。
| 数据 | 来源 | 方式 | 授权 |
|---|---|---|---|
| 财政部账户 TGA | 美国财政部 Fiscal Data API | 自动 | 美国政府公共领域 |
| 隔夜逆回购 RRP、常备回购 SRF、SOFR、EFFR | 纽约联储 Markets API | 自动 | 公开 API |
| 美联储总资产、银行准备金 | 美联储 H.4.1 当期页 + 官方整包 FRB_h41_xml.zip | 自动，累积到 `data/fed_assets.csv`、`data/fed_reserves.csv` | 公共领域 |
| IORB 准备金利率 | 规则推算 = 目标区间上限 − 0.10，并与美联储 PRATES.json 当前值核对 | 自动 | 公共领域 |
| 美债 2Y/10Y、10Y 实际利率 | 美国财政部每日收益率曲线 XML | 自动 | 公共领域 |
| 美元指数 | 美联储 H.10 名义广义美元指数 | 自动 | 公共领域（替代需授权的 ICE DXY） |
| CFTC 持仓（COMEX 黄金、CME 比特币） | cftc.gov 年度文件 + 最新周文件 | 自动，累积到 `data/cot.csv` | 公共领域 |
| 比特币价格、MVRV | Coin Metrics Community API | 自动 | 免费，需署名（页脚已署） |
| 稳定币供应、结构、DeFi TVL | DefiLlama 开放 API | 自动 | 开放数据 |
| 预测市场 | Polymarket Gamma API、Kalshi Trade API（公开行情） | 自动，快照累积到 `data/pm_snapshots.csv` | 公开只读接口；展示概率并注明来源 |
| 加密恐惧贪婪 | alternative.me | 自动 | 免费，注明来源 |
| 比特币 ETF 日流入 | SoSoValue 或 CoinGlass API（需 key）；无 key 时 Farside 手工 | 自动 / 手工 `data/manual/etf_flows.csv` | 各自 API 条款；Farside 禁止抓取 |
| 黄金 ETF 持仓 (GLD)、推算金价 | SPDR Gold Shares 官方历史数据 (api.spdrgoldshares.com) | 自动, 日度 | 文件免责声明写明"未经书面同意不得转载或再分发"；只展示每日吨数并注明出处。开始收费前要写邮件给 State Street / World Gold Trust Services 确认 |
| 全球黄金 ETF 持仓 | 世界黄金协会 | 手工录入(可选) | WGC 条款限制商业抓取和再发布 |
| 中国官方黄金储备 | 国家外汇管理局 | 手工录入(可选) `data/manual/cn_gold_reserves.csv`，万盎司 × 0.311035 = 吨 | 公开数据 |

## ETF 流入 API key 怎么配
1. 注册 SoSoValue（https://sosovalue.com → 开发者/API）或 CoinGlass（https://www.coinglass.com/pricing 免费档），拿到 key。
2. 云端：在本目录终端运行 `gh secret set SOSOVALUE_API_KEY`（或 `COINGLASS_API_KEY`），按提示粘贴 key，回车。key 只存在 GitHub Secrets 里，不进代码。
3. 本地预览（可选）：在本目录建 `.env` 文件，一行 `SOSOVALUE_API_KEY=你的key`。`.env` 已被 .gitignore 排除。
4. 下一次自动运行就会生效；页面上 ETF 卡片的来源会从 "Farside 手工录入" 变成 "SoSoValue API"。如果脚本认不出返回格式，页面生成记录（Actions 日志里 notes）会打印前 300 个字符，发给我即可。

## 四盏灯规则（写死在 scripts/build.mjs 里）
- 美元流动性：准备金四周变化 ≥ +500 亿宽松、≤ −500 亿收紧；SOFR−IORB ≥ 10bp 直接判收紧。
- 比特币资金：ETF 本周净流入与稳定币四周变化同为正 = 流入，同为非正 = 流出，否则中性。
- 稳定币：总供应四周变化 ≥ +1% 扩张、≤ −1% 收缩。
- 黄金 ETF：GLD 持仓 20 个交易日变化 ≥ +5 吨流入、≤ −5 吨流出。
想改阈值就改脚本里那几行，并在当期「备注」里写明改了什么。

## 文件
- `scripts/fetch.mjs` 抓数据 → `data/series.json`
- `scripts/build.mjs` 生成页面 → `site/index.html`（纯静态、内联 SVG、无外部依赖、自带深色模式）
- `周报/当期.md` 本期判断（你唯一每周要写的东西）
- `data/manual/` 手工 CSV

## 已验证
2026-12-20 首次运行：12-16 当周净流动性 58,154.09 亿美元，与 Codex 用 FRED 独立计算的结果一致。
