/* two devices' badge records: higher tier wins, earliest dates and the larger counters are kept */
export function mergeBadges(a = {}, b = {}) {
  const e = {};
  for (const id of new Set([...Object.keys(a.earned || {}), ...Object.keys(b.earned || {})])) {
    const x = a.earned?.[id], y = b.earned?.[id];
    e[id] = !x ? y : !y ? x : { t: Math.max(x.t, y.t), at: { ...(y.at || {}), ...(x.at || {}) } };
    if (x && y) for (const k of Object.keys(e[id].at)) { const p = x.at?.[k], q = y.at?.[k]; if (p && q) e[id].at[k] = p < q ? p : q; }
  }
  return { ...b, ...a, earned: e, day: { ...(a.day || {}), ...(b.day || {}) }, months: Math.max(a.months || 0, b.months || 0), start: [a.start, b.start].filter(Boolean).sort()[0], pend: a.pend || b.pend || {}, show: a.show || b.show };
}
