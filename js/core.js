/* الحساب والنص: دوال صافية بلا شاشة ولا تخزين. المبالغ بالفلس (أعداد صحيحة) عشان المجموع يطلع مضبوط. */
(function (root) {
  'use strict';
  const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
  const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, MONTH = /^\d{4}-(0[1-9]|1[0-2])$/, ID = /^[\w-]{4,40}$/;
  const MAX = 100000000; // 100 ألف دينار: أكبر من هيك أكيد غلطة كتابة
  const latin = s => String(s == null ? '' : s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫،]/g, m => m === '٫' ? '.' : ',');

  // «50» أو «12.5» أو «12,5» أو «20+30.250» → فلس. غلط = null
  function parseAmount(txt) {
    const parts = latin(txt).replace(/\s/g, '').replace(/,(?=\d{3}(\D|$))(?=.*\.)/g, '').replace(/,/g, '.').split('+');
    let sum = 0;
    for (const p of parts) { if (!/^(\d+(\.\d{0,3})?|\.\d{1,3})$/.test(p)) return null; sum += Math.round(parseFloat(p) * 1000); }
    return sum > 0 && sum <= MAX ? sum : null;
  }
  const fmt = f => { const s = f % 1000 ? (f / 1000).toFixed(3) : String(f / 1000), [i, d] = s.split('.'); return i.replace(/\B(?=(\d{3})+$)/g, ',') + (d ? '.' + d : ''); };
  const pad = n => String(n).padStart(2, '0');
  const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const monthOf = at => at.slice(0, 7);
  const monthName = m => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
  const dm = at => `${+at.slice(8)}/${+at.slice(5, 7)}`;
  const sum = l => l.reduce((t, x) => t + x.amt, 0);
  const live = l => l.filter(x => !x.d);
  const newest = (a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : b.c - a.c;

  // الشهور اللي لسا ما تحاسبتوا عليها، من الأحدث. المشترى بيطلع منها بس لما ينحط بحساب مسكّر (sid)
  function openMonths(db) {
    const paid = new Set(live(db.pays).map(p => p.id)), m = new Map();
    live(db.items).filter(x => !paid.has(x.sid)).sort(newest).forEach(x => { const k = monthOf(x.at); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m].sort((a, b) => a[0] < b[0] ? 1 : -1).map(([month, items]) => ({ month, items, total: sum(items) }));
  }
  function closed(db) {
    return live(db.pays).sort((a, b) => b.c - a.c).map(p => { const items = live(db.items).filter(x => x.sid === p.id).sort(newest); return { ...p, items, total: sum(items) }; });
  }

  /* المصاري: cash = اللي معي لحظة الكتابة + المصروف وقتها، فكل مشترى بعدها بينطرح لحاله. hers = اللي أعطتني ياه جدتي بالأصل.
     لجدتي = حصتها − المشتريات، والباقي إلي. المصروف = الحسابات المفتوحة بس: لما أعمامي يحاسبوني المصاري بترجع. */
  function wallet(set, spent) {
    if (!set.cash) return null;
    const over = Math.max(0, spent - set.hers);
    return { now: set.cash - spent, hers: Math.max(0, set.hers - spent), mine: set.cash - set.hers - over, over, spent };
  }

  const fold = s => latin(s).toLowerCase().replace(/[\u064B-\u065F\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
  // اقتراحات من اللي انكتب قبل: اللي بيبلّش بالكلمة أول، وبعدها الأكثر تكرارًا والأحدث
  function suggest(db, txt, max = 6) {
    const q = fold(txt), m = new Map();
    live(db.items).forEach(x => { const k = fold(x.what), o = m.get(k); if (!k) return; if (!o) m.set(k, { what: x.what, n: 1, c: x.c }); else { o.n++; if (x.c > o.c) { o.c = x.c; o.what = x.what; } } });
    return [...m].filter(([k]) => k !== q && q.split(' ').every(w => k.includes(w)))
      .map(([k, o]) => ({ ...o, s: q && k.startsWith(q) ? 0 : 1 })).sort((a, b) => a.s - b.s || b.n - a.n || b.c - a.c).slice(0, max).map(o => o.what);
  }

  function message(title, months) {
    const L = '\u200E', out = [`*${title}*`];
    months.forEach(m => {
      out.push('', `*${monthName(m.month)}*`);
      [...m.items].reverse().forEach(x => out.push(`• ${L}${dm(x.at)}${L} ${x.what}: ${L}${fmt(x.amt)}${L}`));
      if (months.length > 1) out.push(`مجموع الشهر: ${L}${fmt(m.total)}${L} دينار`);
    });
    const n = months.reduce((t, m) => t + m.items.length, 0);
    out.push('', `*المجموع النهائي: ${L}${fmt(sum(months.map(m => ({ amt: m.total }))))}${L} دينار*`, `عدد المشتريات: ${n}`);
    return out.join('\n');
  }
  // 079… / +962 / 00962 → 96279…
  function phone(txt) {
    let d = latin(txt).replace(/[^\d+]/g, '');
    if (d.startsWith('+')) d = d.slice(1); else if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '962' + d.slice(1); else if (/^7\d{8}$/.test(d)) d = '962' + d;
    return /^\d{10,15}$/.test(d) ? d : null;
  }

  // أي بيانات جاية من الجهاز أو السحابة أو ملف بتمر من هون
  const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0, money = v => Number.isInteger(v) && v > 0 && v <= MAX ? v : 0;
  function clean(o) {
    o = o && typeof o === 'object' ? o : {};
    const list = (l, f) => { const seen = new Set(); return (Array.isArray(l) ? l : []).map(x => x && ID.test(x.id) && !seen.has(x.id) ? (seen.add(x.id), x.d ? { id: x.id, u: num(x.u), d: 1 } : f(x)) : null).filter(Boolean); };
    const s = o.set || {};
    const out = {
      items: list(o.items, x => DATE.test(x.at) && Number.isInteger(x.amt) && x.amt > 0 && x.amt <= MAX && str(x.what, 120).trim() ? { id: x.id, u: num(x.u), c: num(x.c), at: x.at, amt: x.amt, what: str(x.what, 120).trim(), sid: ID.test(x.sid) ? x.sid : '' } : null),
      pays: list(o.pays, x => ({ id: x.id, u: num(x.u), c: num(x.c), month: MONTH.test(x.month) ? x.month : '' })),
      set: { u: num(s.u), phone: phone(str(s.phone, 20)) || '', cash: money(s.cash), hers: money(s.hers), n: 1 }
    };
    // كتابة قديمة (بلا n): الرقم كان المصاري اللي بالجيبة وقتها، بس انحسب كأنه قبل المشتريات. بنرجّعله المصروف لحد وقتها
    if (out.set.cash && !s.n) out.set.cash += sum(openMonths(out).flatMap(m => m.items).filter(x => x.c <= out.set.u));
    return out;
  }
  // دمج جهازين: لكل سجل الأحدث بيفوز. نفس الوقت = ترتيب ثابت عشان الجهازين يطلعوا متطابقين
  function merge(a, b) {
    const pick = (x, y) => x.u !== y.u ? (x.u > y.u ? x : y) : JSON.stringify(x) >= JSON.stringify(y) ? x : y;
    const join = k => { const m = new Map(); [...a[k], ...b[k]].forEach(x => m.set(x.id, m.has(x.id) ? pick(m.get(x.id), x) : x)); return [...m.values()].sort((x, y) => x.id < y.id ? -1 : 1); };
    return { items: join('items'), pays: join('pays'), set: pick(a.set, b.set) };
  }
  const same = (a, b) => { const e = { items: [], pays: [], set: { u: -1 } }; return JSON.stringify(merge(a, e)) === JSON.stringify(merge(b, e)); };

  root.Core = { digits: t => latin(t).trim(), DATE, parseAmount, fmt, today, monthOf, monthName, dm, sum, live, openMonths, closed, wallet, suggest, message, phone, clean, merge, same };
  if (typeof module !== 'undefined') module.exports = root.Core;
})(typeof window !== 'undefined' ? window : globalThis);
