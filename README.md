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
| 隔夜逆回购 RRP | 纽约联储 Markets API | 自动 | 公开 API |
| 美联储总资产 | 美联储 H.4.1 当期页 + 官方整包 FRB_h41_xml.zip 回填 | 自动，累积到 `data/fed_assets.csv` | 公共领域 |
| 稳定币供应 | DefiLlama 开放 API | 自动 | 开放数据 |
| 比特币 ETF 净流入 | Farside Investors | 手工录入 | Farside 用 Cloudflare 禁抓取，手工抄公开数字并注明出处 |
| 黄金 ETF 持仓 (GLD) | SPDR Gold Shares 官方历史数据 (api.spdrgoldshares.com) | 自动, 日度 | 文件免责声明写明“未经书面同意不得转载或再分发”；我们只展示每日吨数并注明出处。开始收费前要写邮件给 State Street / World Gold Trust Services 确认 |
| 全球黄金 ETF 持仓 | 世界黄金协会 | 手工录入(可选) | WGC 条款限制商业抓取和再发布，只手工记录并注明出处 |

美联储总资产历史由 H.4.1 每周历史页（周四发布）自动回填，缺哪周补哪周，每次最多 60 页（环境变量 MAX_BACKFILL 可调）。FRED 国内外都常超时，已不依赖。

## 文件
- `scripts/fetch.mjs` 抓数据 → `data/series.json`
- `scripts/build.mjs` 生成页面 → `site/index.html`（纯静态、内联 SVG、无外部依赖、自带深色模式）
- `周报/当期.md` 本期判断（你唯一每周要写的东西）
- `data/manual/` 手工 CSV

## 已验证
2026-12-20 首次运行：12-16 当周净流动性 58,154.09 亿美元，与 Codex 用 FRED 独立计算的结果一致。
