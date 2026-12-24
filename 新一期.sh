#!/bin/zsh
# 每周开新一期：把当期归档到 周报/归档/日期.md，生成新的 当期.md 模板（期号+1，日期=今天，上期条件带入复盘）
cd "$(dirname "$0")"
cur=周报/当期.md
old_date=$(grep -m1 -oE '^# [0-9]{4}-[0-9]{2}-[0-9]{2}' $cur | cut -c3-)
old_no=$(grep -m1 -oE 'Issue [0-9]+' $cur | grep -oE '[0-9]+')
[ -z "$old_date" ] && { echo "当期.md 标题需为 '# YYYY-MM-DD · Issue NNN'"; exit 1; }
cp $cur 周报/归档/$old_date.md
[ -f 周报/当期.en.md ] && cp 周报/当期.en.md 周报/归档/$old_date.en.md
new_no=$(printf '%03d' $((10#$old_no + 1)))
today=$(date +%F)
old_cond=$(awk '/^## 条件/{f=1;next} /^## /{f=0} f' $cur | sed '/^$/d')
old_judge=$(awk '/^## 判断/{f=1;next} /^## /{f=0} f' $cur | sed '/^$/d')
cat > $cur <<MD
# $today · Issue $new_no

## 结论
（一句话，放在页首。）

## 判断
（两到四句：这周资金面发生了什么、你怎么解读、哪一点最重要。）

## 条件
- （观察条件） | （对判断的影响）
- （观察条件） | （对判断的影响）

## 日历
- （月-日 星期） | （事件） | （为什么要看）

## 复盘
上期（$old_date）判断：$old_judge
上期条件（逐条在行尾标 【对】【错】【未触发】，脚本会自动统计命中率）：
$old_cond

## 备注
- 
MD
cat > 周报/当期.en.md <<MD
## Summary
(One sentence, shown at the top. Write it in English from the facts; do not translate the Chinese.)

## Verdict
(Two to four sentences: what happened to the money picture this week, how you read it, what matters most.)

## Conditions
- (condition) | (effect on the call)
- (condition) | (effect on the call)

## Calendar
- (Day MM-DD) | (event) | (why it matters)

## Review
Last issue ($old_date): see the Chinese file for the original call; tag each prior condition right / wrong / not triggered.

## Notes
- 
MD
node scripts/fetch.mjs >/dev/null 2>&1; node scripts/brief.mjs 2>&1 | tail -1
echo "已归档 周报/归档/$old_date.md，新建 Issue $new_no（$today）。先读 周报/草稿/ 里今天的数据包（可直接贴给 AI 要草稿），编辑 $cur 和 周报/当期.en.md（英文另写一稿，不翻译）后：git add -A && git commit -m \"Issue $new_no\" && git push"
