#!/bin/zsh
# 每周一跑：抓数据 → 生成页面 → 打开
cd "$(dirname "$0")"
node scripts/fetch.mjs && node scripts/build.mjs && open site/index.html
