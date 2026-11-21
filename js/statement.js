// ============================================================
//  statement.js — reads bank statement text (CSV, pasted text, PDF text, OCR text) into rows,
//  and matches the rows with what the app expects. Pure logic, no DOM. Nothing here changes data.
//  row = { date:'YYYY-MM-DD', debit, credit, balance, text }
// ============================================================
import { normDigits, parseNum } from './util.js';

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const p2 = n => String(n).padStart(2, '0');
const iso = (y, m, d) => { y = +y; if (y < 100) y += 2000; m = +m; d = +d; return y >= 2000 && y < 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${p2(m)}-${p2(d)}` : null; };
const DATE_RE = /(\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b)|(\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b)|(\b\d{1,2}[ -](?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[ ,-]+\d{2,4}\b)/i;
export function findDate(s) {
  const m = DATE_RE.exec(normDigits(s)); if (!m) return null;
  const t = m[0];
  if (m[1]) { const [y, mo, d] = t.split(/[-/.]/); return iso(y, mo, d); }
  if (m[2]) { const [d, mo, y] = t.split(/[-/.]/); return iso(y, mo, d); }
  const [d, mo, y] = t.split(/[ ,-]+/); return iso(y, MON[mo.slice(0, 3).toLowerCase()], d);
}
const stripDate = s => normDigits(s).replace(DATE_RE, ' ');
const NUM_RE = /(?<![\w/#-])\(?-?\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?\)?(?:\s?(?:Dr|Cr)\b)?(?![\w/-])|(?<![\w/#-])\d+\.\d{1,2}(?![\w/-])/gi;
const amounts = s => (stripDate(s).match(NUM_RE) || []).map(x => x.trim()).filter(x => /[.,]/.test(x) || x.length >= 4).map(x => parseNum(x.replace(/[()]/g, '').replace(/\s?(dr|cr)$/i, ''))).filter(n => Number.isFinite(n));
const isDr = s => /\b(dr|debit|withdraw\w*|paid|payment|charge|fee|duty|tax|transfer\s*to|fund\s*trf\.?\s*\(?dr|to\s*a\/c)\b/i.test(s);
const isCr = s => /\b(cr|credit|deposit\w*|interest|profit|received|refund|transfer\s*from|fund\s*trf\.?\s*\(?cr|from\s*a\/c)\b/i.test(s);

/** CSV / tab / pipe table with a header line → rows. */
function parseTable(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()); if (lines.length < 2) return [];
  const sep = [',', '\t', '|', ';'].map(c => [c, lines.slice(0, 5).reduce((n, l) => n + l.split(c).length - 1, 0)]).sort((a, b) => b[1] - a[1])[0];
  if (!sep[1]) return [];
  const split = l => { const o = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep[0] && !q) { o.push(cur.trim()); cur = ''; } else cur += ch; } o.push(cur.trim()); return o; };
  let hi = lines.findIndex(l => /date/i.test(l) && /(balance|debit|credit|withdraw|deposit|amount)/i.test(l)); if (hi < 0) return [];
  const H = split(lines[hi]).map(h => h.toLowerCase()), col = re => H.findIndex(h => re.test(h));
  const cD = col(/date/), cDr = col(/debit|withdraw|dr\b/), cCr = col(/credit|deposit|cr\b/), cB = col(/balance/), cA = col(/^amount/), cT = col(/particular|descr|narrat|detail|remark|reference/);
  const out = [];
  for (const l of lines.slice(hi + 1)) {
    const c = split(l), d = findDate(c[cD] ?? l); if (!d) continue;
    const n = i => (i >= 0 && c[i] !== undefined && c[i] !== '' ? parseNum(c[i].replace(/\s?(dr|cr)$/i, '')) : NaN);
    let debit = n(cDr), credit = n(cCr); const bal = n(cB), amt = n(cA), text = cT >= 0 ? c[cT] : c.join(' ');
    if (!(debit > 0) && !(credit > 0) && Number.isFinite(amt)) { if (amt < 0 || isDr(text)) debit = Math.abs(amt); else credit = Math.abs(amt); }
    if (!(debit > 0) && !(credit > 0)) continue;
    out.push({ date: d, debit: debit > 0 ? debit : 0, credit: credit > 0 ? credit : 0, balance: Number.isFinite(bal) ? bal : null, text: (text || '').replace(/\s+/g, ' ').trim() });
  }
  return out;
}

/** Bank-app style blocks: "Date : …", "Amount : …", "Type : …", "Narration : …" */
function parseBlocks(text) {
  const out = []; let cur = null; const flush = () => { if (cur && cur.date && cur.amt > 0) out.push({ date: cur.date, debit: cur.dr ? cur.amt : 0, credit: cur.dr ? 0 : cur.amt, balance: cur.bal ?? null, text: cur.text.trim() }); cur = null; };
  for (const raw of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z][A-Za-z ./()]{1,28}?)\s*[:：]\s*(.*)$/.exec(raw); if (!m) { if (cur && raw.trim()) cur.text += ' ' + raw.trim(); continue; }
    const k = m[1].toLowerCase(), v = m[2];
    if (/date/.test(k) && findDate(v)) { if (cur && cur.date) flush(); cur = cur || { text: '' }; cur.date = findDate(v); continue; }
    if (!cur) continue;
    if (/balance/.test(k)) cur.bal = parseNum(v.replace(/\s?(dr|cr)$/i, ''));
    else if (/debit|withdraw/.test(k) && parseNum(v) > 0) { cur.amt = parseNum(v); cur.dr = true; }
    else if (/credit|deposit/.test(k) && parseNum(v) > 0) { cur.amt = parseNum(v); cur.dr = false; }
    else if (/amount/.test(k)) { cur.amt = Math.abs(parseNum(v)); if (/-/.test(v)) cur.dr = true; }
    else if (/type|dr\/cr|nature/.test(k)) { if (/\bdr|debit|withdraw/i.test(v)) cur.dr = true; else if (/\bcr|credit|deposit/i.test(v)) cur.dr = false; cur.text += ' ' + v; }
    else cur.text += ' ' + v;
  }
  flush(); return out;
}

/** Free lines (PDF / OCR): date … particulars … amount [balance] */
function parseLines(text) {
  const out = []; let prev = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\s+/g, ' ').trim(); if (!line) continue;
    const d = findDate(line), nums = amounts(line);
    if (d && nums.length) {
      const bal = nums.length >= 2 ? nums[nums.length - 1] : null, amt = nums.length >= 2 ? nums[nums.length - 2] : nums[0];
      if (!(amt > 0)) continue;
      const text = stripDate(line).replace(NUM_RE, ' ').replace(/\s+/g, ' ').trim();
      const dr = isDr(line) && !isCr(line) ? true : isCr(line) && !isDr(line) ? false : null;
      const row = { date: d, debit: dr === true ? amt : 0, credit: dr === false ? amt : 0, balance: bal, text, _amb: dr === null ? amt : 0 };
      out.push(row); prev = row;
    } else if (prev && !d && !nums.length) prev.text = (prev.text + ' ' + line).trim();   // wrapped particulars
  }
  return out;
}

/** Decide the unclear debit/credit rows from how the running balance moved. */
function fixDirection(rows) {
  const dated = rows.map((r, i) => ({ r, i }));
  const withBal = rows.filter(r => r.balance != null).length >= 2;
  if (withBal) {
    // is the list oldest→newest or newest→oldest? try both and keep the one that explains more rows
    const score = list => { let ok = 0; for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; if (a.balance == null || b.balance == null) continue; const dlt = Math.round((b.balance - a.balance) * 100) / 100, amt = b.debit || b.credit || b._amb; if (Math.abs(Math.abs(dlt) - amt) < 0.51) ok++; } return ok; };
    const fw = score(rows), bw = score([...rows].reverse());
    const list = bw > fw ? [...rows].reverse() : rows;
    for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; if (!b._amb || a.balance == null || b.balance == null) continue; const dlt = b.balance - a.balance; if (Math.abs(Math.abs(dlt) - b._amb) < 0.51) { if (dlt < 0) b.debit = b._amb; else b.credit = b._amb; b._amb = 0; } }
  }
  for (const r of rows) if (r._amb) { r.debit = 0; r.credit = r._amb; r.guess = true; r._amb = 0; }   // still unclear: flagged as a guess
  for (const r of rows) delete r._amb;
  void dated; return rows;
}

export function parseStatement(text) {
  const t = String(text || '').replace(/ /g, ' ');
  let rows = parseTable(t);
  if (!rows.length) rows = parseBlocks(t);
  if (!rows.length) rows = fixDirection(parseLines(t));
  const seen = new Set(); rows = rows.filter(r => { const k = [r.date, r.debit, r.credit, r.balance, r.text].join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  return rows;
}

/** Account-number-like tokens inside particulars, e.g. "TO A/C # 5005-0000123" */
export const accTokens = s => (normDigits(s).match(/\d[\d-]{5,}\d/g) || []).map(x => x.replace(/-/g, ''));

/** Compare with the app. events = wallet events (all, incl. cleared) with cleared map; others = [{id,accNo,name}] linked accounts.
 *  Returns { items:[{row, state, ev?, acc?, note}], missing:[ev], balance:{bank,app,diff} } */
export function matchStatement(rows, wallet, events, others, today, expectedBal) {
  const cl = wallet.cleared || {}, used = new Set(), items = [];
  const day = d => Date.parse(d + 'T00:00:00Z') / 864e5;
  const evs = (events || []).slice();
  for (const row of rows) {
    const amt = row.debit || row.credit, sign = row.debit ? -1 : 1;
    let best = null;
    for (const e of evs) {
      if (used.has(e.key) || Math.sign(e.amt) !== sign || Math.abs(Math.abs(e.amt) - amt) > 0.5) continue;
      const gap = Math.abs(day(e.date) - day(row.date)); if (gap > 6) continue;
      if (!best || gap < best.gap) best = { e, gap };
    }
    const toks = accTokens(row.text), acc = others.find(o => o.accNo && toks.some(t => t.endsWith(String(o.accNo).replace(/\D/g, '').slice(-7)) && String(o.accNo).replace(/\D/g, '').length >= 5));
    if (best) { used.add(best.e.key); items.push({ row, ev: best.e, acc, state: cl[best.e.key] === 'ok' ? 'done' : cl[best.e.key] === 'skip' ? 'skipped' : 'match' }); }
    else if (/tax|excise|duty|vat|charge|fee/i.test(row.text) && row.debit) items.push({ row, state: 'fee' });
    else items.push({ row, acc, state: 'unmatched' });
  }
  const lo = rows.length ? rows.map(r => r.date).sort()[0] : null, hi = rows.length ? rows.map(r => r.date).sort().slice(-1)[0] : null;
  const missing = lo ? evs.filter(e => !used.has(e.key) && !cl[e.key] && e.date >= lo && e.date <= hi && e.date <= today) : [];
  const withBal = rows.filter(r => r.balance != null).sort((a, b) => a.date.localeCompare(b.date)), last = withBal.length ? withBal[withBal.length - 1] : null;
  const balance = last ? { bank: last.balance, date: last.date, app: expectedBal, diff: Math.round((last.balance - expectedBal) * 100) / 100 } : null;
  return { items, missing, balance };
}

/** A paper / PDF / photo receipt of an FDR, DPS, MIS or certificate → the fields the add form needs. Only suggestions. */
export function parseReceipt(text, banks = []) {
  const t = normDigits(String(text || '')).replace(/ /g, ' '), low = t.toLowerCase(), out = {};
  const dates = []; for (const l of t.split(/\r?\n/)) { const re = new RegExp(DATE_RE.source, 'gi'); let m; while ((m = re.exec(l))) { const d = findDate(m[0]); if (d) dates.push(d); } }
  const uniq = [...new Set(dates)].sort(); if (uniq.length) out.start = uniq[0]; if (uniq.length > 1) out.maturity = uniq[uniq.length - 1];
  const rate = /(\d{1,2}(?:\.\d{1,3})?)\s*%/.exec(t) || /rate[^\d\n]{0,25}(\d{1,2}(?:\.\d{1,3})?)/i.exec(t); if (rate && +rate[1] > 0 && +rate[1] < 40) out.rate = rate[1];
  const nums = (t.replace(DATE_RE, ' ').match(/\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d{4,9}(?:\.\d{1,2})?/g) || []).map(x => ({ x, n: parseNum(x) })).filter(o => o.n >= 500);
  const lab = /(amount|principal|deposit|taka|tk\.?|৳|installment|instalment)[^\d\n]{0,18}(\d[\d,]*(?:\.\d{1,2})?)/i.exec(t);
  if (lab && parseNum(lab[2]) >= 100) out.principal = String(parseNum(lab[2])); else if (nums.length) out.principal = String(nums.map(o => o.n).sort((a, b) => b - a)[0]);
  const acc = /(?:a\/c|account|fdr|dps|receipt|certificate)[^\d\n]{0,14}(\d[\d-]{5,22}\d)/i.exec(t) || /\b(\d{10,18})\b/.exec(t); if (acc) out.accNo = acc[1];
  const bk = banks.find(b => b && low.includes(String(b).split(/[ /]/)[0].toLowerCase()) && low.includes(String(b).toLowerCase().replace(/\s*bank.*$/, '').trim() || '~'));
  if (bk) out.bank = bk;
  const term = /(\d+(?:\.\d+)?)\s*(year|yr|month|mo|day)/i.exec(t);
  if (term) { const v = +term[1], u = term[2].toLowerCase(); out.term = u.startsWith('y') ? { y: v } : u.startsWith('m') ? { m: v } : { d: v }; }
  else if (out.start && out.maturity) { const m = Math.round((Date.parse(out.maturity) - Date.parse(out.start)) / 2629800000); if (m > 0) out.term = m % 12 === 0 ? { y: m / 12 } : { m }; }
  out.type = /\bdps\b|deposit pension|monthly installment|instalment/i.test(t) ? 'dps' : /\bmis\b|monthly income|monthly benefit/i.test(t) ? 'mis' : /sanchay|savings certificate|সঞ্চয়পত্র/i.test(t) ? 'sanchaya' : 'fdr';
  return out;
}
