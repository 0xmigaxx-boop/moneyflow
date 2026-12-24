// 历史相似周：把每周资金面压成一组标准化特征，找出与本周最像的历史周，并统计之后 4/12 周比特币与黄金的表现。
// 不是预测，是“上次长这样的时候，后来发生了什么”。所有特征来自 data/series.json，规则公开。
export function findAnalogs(S, { asOf = null, k = 5, gapWeeks = 8 } = {}) {
  const idx = s => { const m = new Map(); for (const r of (S[s]?.data || [])) m.set(r.date, r.value); return m; };
  const sortedKeys = m => [...m.keys()].sort();
  const mk = s => { const m = idx(s); const ks = sortedKeys(m); return { m, ks }; };
  const at = ({ m, ks }, d) => { // 最后一个 <= d 的值
    let lo = 0, hi = ks.length - 1, ans = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (ks[mid] <= d) { ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans < 0 ? undefined : m.get(ks[ans]);
  };
  const shift = (d, days) => new Date(new Date(d + 'T00:00:00Z').getTime() + days * 864e5).toISOString().slice(0, 10);
  const pct = (a, b) => (a != null && b != null && b !== 0) ? (a / b - 1) * 100 : null;

  const T = { res: mk('reserves'), nl: mk('netliq'), st: mk('stable'), mv: mk('mvrv'), ry: mk('real10y'), re: mk('rate_exp'), usd: mk('usd'), gld: mk('gold'),
    cg: mk('cot_gold'), cb: mk('cot_btc'), btc: mk('btc_px'), gpx: mk('gold_px'), fng: mk('fng'), spx: mk('spx') };
  // 比特币距历史最高价的回撤（周期位置）：按日期滚动最高价
  const DD = (() => { const m = new Map(); let hi = 0; for (const r of (S.btc_px?.data || [])) { hi = Math.max(hi, r.value); m.set(r.date, (r.value / hi - 1) * 100); } const ks = sortedKeys(m); return { m, ks }; })();
  // 特征定义：名称、取值函数（以周三日期 d 为基准）
  const FEATS = [
    ['准备金 4 周变化 %', d => pct(at(T.res, d), at(T.res, shift(d, -28)))],
    ['净流动性 4 周变化 %', d => pct(at(T.nl, d), at(T.nl, shift(d, -28)))],
    ['稳定币 4 周变化 %', d => pct(at(T.st, d), at(T.st, shift(d, -28)))],
    ['MVRV', d => at(T.mv, d)],
    ['实际利率 4 周变化 pp', d => { const a = at(T.ry, d), b = at(T.ry, shift(d, -28)); return (a != null && b != null) ? a - b : null; }],
    ['2y−EFFR bp', d => at(T.re, d)],
    ['美元指数 4 周变化 %', d => pct(at(T.usd, d), at(T.usd, shift(d, -28)))],
    ['GLD 持仓 4 周变化 %', d => pct(at(T.gld, d), at(T.gld, shift(d, -28)))],
    ['比特币 4 周涨跌 %', d => pct(at(T.btc, d), at(T.btc, shift(d, -28)))],
    ['金价 4 周涨跌 %', d => pct(at(T.gpx, d), at(T.gpx, shift(d, -28)))],
    ['恐惧贪婪', d => at(T.fng, d)],
    ['比特币距前高 %', d => at(DD, d)],
    ...(T.spx.ks.length ? [['标普 500 4 周涨跌 %', d => pct(at(T.spx, d), at(T.spx, shift(d, -28)))]] : []),
  ];
  // 样本：所有有净流动性的周三
  const weeks = (S.netliq?.data || []).map(r => r.date).filter(d => !asOf || d <= asOf);
  if (weeks.length < 60) return null;
  const now = weeks[weeks.length - 1];
  const rows = weeks.map(d => ({ date: d, f: FEATS.map(([, fn]) => fn(d)) })).filter(r => r.f.every(v => v != null && isFinite(v)));
  if (rows.length < 60) return null;
  const cur = rows.find(r => r.date === now); if (!cur) return null;
  // z-score
  const n = FEATS.length, mean = Array(n).fill(0), sd = Array(n).fill(0);
  for (const r of rows) r.f.forEach((v, i) => mean[i] += v / rows.length);
  for (const r of rows) r.f.forEach((v, i) => sd[i] += (v - mean[i]) ** 2 / rows.length);
  sd.forEach((v, i) => sd[i] = Math.sqrt(v) || 1);
  const z = r => r.f.map((v, i) => (v - mean[i]) / sd[i]);
  const zc = z(cur);
  const cutoff = shift(now, -gapWeeks * 7);
  const cands = rows.filter(r => r.date <= cutoff).map(r => { const zr = z(r); const dist = Math.sqrt(zr.reduce((s, v, i) => s + (v - zc[i]) ** 2, 0) / n); return { ...r, dist }; }).sort((a, b) => a.dist - b.dist);
  // 去重：相邻 6 周内只取最近的那个
  const picked = []; for (const c of cands) { if (picked.some(p => Math.abs(new Date(p.date) - new Date(c.date)) < 42 * 864e5)) continue; picked.push(c); if (picked.length >= k) break; }
  const fwd = (T_, d, days) => pct(at(T_, shift(d, days)), at(T_, d));
  const analogs = picked.map(p => ({ date: p.date, dist: +p.dist.toFixed(2), features: p.f.map(v => +v.toFixed(2)), dd: +(at(DD, p.date) ?? 0).toFixed(0), mvrv: +(at(T.mv, p.date) ?? 0).toFixed(2),
    btc4: fwd(T.btc, p.date, 28), btc12: fwd(T.btc, p.date, 84), gold4: fwd(T.gpx, p.date, 28), gold12: fwd(T.gpx, p.date, 84) }));
  const med = a => { const v = a.filter(x => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
  return { now, features: FEATS.map(([name], i) => ({ name, value: +cur.f[i].toFixed(2), z: +zc[i].toFixed(2) })), analogs, sample: rows.length, nFeat: FEATS.length, dd: +(at(DD, now) ?? 0).toFixed(0), mvrv: +(at(T.mv, now) ?? 0).toFixed(2),
    median: { btc4: med(analogs.map(a => a.btc4)), btc12: med(analogs.map(a => a.btc12)), gold4: med(analogs.map(a => a.gold4)), gold12: med(analogs.map(a => a.gold12)) },
    hit: { btc4: analogs.filter(a => a.btc4 > 0).length, btc12: analogs.filter(a => a.btc12 > 0).length, gold4: analogs.filter(a => a.gold4 > 0).length, gold12: analogs.filter(a => a.gold12 > 0).length } };
}

// 周期位置：本轮距最高价的回撤与天数，对照前两轮（顶→底）。窗口按已知周期写死；只有两轮完整周期，是地图不是预测。
export function cyclePosition(S) {
  const px = S.btc_px?.data || []; if (px.length < 500) return null;
  const seg = (a, z) => px.filter(r => r.date >= a && r.date <= z); const mx = s => s.reduce((m, r) => r.value > m.value ? r : m, s[0]); const mn = s => s.reduce((m, r) => r.value < m.value ? r : m, s[0]);
  const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5); const plus = (d, n) => new Date(new Date(d).getTime() + n * 864e5).toISOString().slice(0, 10);
  const ath = mx(px); const now = px[px.length - 1]; const sinceAth = days(ath.date, now.date); const lowSince = mn(px.filter(r => r.date >= ath.date));
  const atDay = (top, n) => { const d = plus(top, n); const r = px.filter(x => x.date <= d).at(-1); return r ? +((r.value / px.find(x => x.date === top).value - 1) * 100).toFixed(0) : null; };
  const cycles = [['2017-01-01', '2018-06-30'], ['2021-01-01', '2021-12-31']].map(([a, z]) => { const top = mx(seg(a, z)); const bottom = mn(seg(top.date, plus(top.date, 730))); return { top, bottom, dd: +((bottom.value / top.value - 1) * 100).toFixed(0), days: days(top.date, bottom.date), ddAtSameDay: atDay(top.date, sinceAth) }; }).filter(c => c.top.date !== ath.date);
  return { ath, now, dd: +((now.value / ath.value - 1) * 100).toFixed(0), sinceAth, lowSince: { ...lowSince, dd: +((lowSince.value / ath.value - 1) * 100).toFixed(0), days: days(ath.date, lowSince.date) }, cycles };
}
