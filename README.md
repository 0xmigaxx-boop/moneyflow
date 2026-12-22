# 资金流周报 · Money Flow Weekly

每周一页：美元流动性、比特币资金、黄金，加一个可被证伪的判断和上期复盘。

## 每周流程（约 1 小时写作，其余自动）
网站 https://0xmigaxx-boop.github.io/moneyflow/ 由 GitHub Actions 每小时自动抓数据、重建、发布，本地不用开着。你每周只做三件事：
1. 终端进入本目录，`./新一期.sh`：上一期自动归档到 `周报/归档/日期.md`（成为网站上的往期页面，数据保留当时的样子），并生成新的 `当期.md` 模板，上期的判断和条件已带进「复盘」。
2. 手工补 ETF 流入：`data/manual/etf_flows.csv`，打开 https://farside.co.uk/btc/ 抄上周 5 个交易日的 Total 列（百万美元）。（可选）`data/manual/gold_etf.csv` 抄世界黄金协会全球持仓。
3. 写 `当期.md` 的「判断」「条件」「复盘」，本地想预览就 `./更新.sh`，然后发布：
   ```
   git add -A && git commit -m "Issue 002" && git push
   ```
   一分钟内网站更新。想立刻刷新数据：`gh workflow run update-and-deploy`；看运行记录：`gh run list --limit 3`。

## 数据来源与授权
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
| 稳定币供应 | DefiLlama 开放 API | 自动 | 开放数据 |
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
