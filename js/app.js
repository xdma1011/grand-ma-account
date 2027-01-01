(function () {
  'use strict';
  const { fmt, monthName, dm, openMonths, closed } = Core;
  const UPDATED = '2027-01-01 13:38'; // آخر تعديل على الكود (توقيت عمّان). غيّره مع كل نشر
  const $ = (s, r = document) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n = f => `<bdi dir="ltr" class="n">${fmt(f)}</bdi>`, jd = f => `${n(f)} <small>دينار</small>`;
  const PASS = '123'; // بس عشان ما ينكبس التصفير بالغلط
  const copyBtn = f => f ? `<button type="button" class="cp" data-act="num" data-v="${f}" aria-label="انسخ المجموع ${fmt(f)}" title="انسخ المجموع"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M15 9V5.5A2.5 2.5 0 0 0 12.5 3h-7A2.5 2.5 0 0 0 3 5.5v7A2.5 2.5 0 0 0 5.5 15H9"/></svg></button>` : '';
  const WEEK = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const shift = k => { const d = new Date(); d.setDate(d.getDate() - k); return Core.today(d); };
  const dayName = at => at === shift(0) ? 'اليوم' : at === shift(1) ? 'مبارح' : `${WEEK[new Date(at + 'T12:00').getDay()]} ${dm(at)}`;
  const dlg = $('#dlg'), amt = $('#amt'), what = $('#what'), at = $('#at');
  let day = '0', acts = {};

  let tt = 0;
  function toast(txt, label, fn) {
    const t = $('#toast'); t.innerHTML = `<span>${esc(txt)}</span>${label ? `<button type="button">${label}</button>` : ''}`; 
    if (t.matches(':popover-open')) t.hidePopover();
    t.showPopover(); // فوق أي نافذة مفتوحة
    const off = () => { if (t.matches(':popover-open')) t.hidePopover(); };
    if (label) $('button', t).onclick = () => { off(); fn(); };
    clearTimeout(tt); tt = setTimeout(off, label ? 7000 : 3000);
  }
  function save(ch) { try { Store.commit(ch); return true; } catch (e) { console.error(e); toast('ما انحفظ! ذاكرة الجهاز ممتلئة أو التصفح خاص'); return false; } }
  function sheet(html, on) { dlg.innerHTML = html; acts = on || {}; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  const close = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });

  /* ───── الشاشة ───── */
  const STATE = { ok: ['✓ محفوظ بالسحابة', 'ok'], wait: ['عم يحفظ…', ''], offline: ['محفوظ على التلفون', 'warn'], error: ['السحابة مش رادّة', 'warn'], off: ['', ''] };
  const rows = (items, lock) => items.map((x, i) => `${!i || items[i - 1].at !== x.at ? `<h4>${dayName(x.at)}</h4>` : ''}<${lock ? 'div' : 'button type="button" data-act="edit"'} class="row" data-id="${x.id}"><span>${esc(x.what)}</span>${n(x.amt)}</${lock ? 'div' : 'button'}>`).join('');
  function draw() {
    const open = openMonths(Store.db), old = closed(Store.db), total = Core.sum(open.map(m => ({ amt: m.total }))), [txt, cls] = STATE[Store.state];
    $('#cloud').textContent = txt || 'الإعدادات'; $('#cloud').className = 'cloud ' + cls;
    $('#due').innerHTML = `<span>${open.length === 1 ? 'مجموع ' + monthName(open[0].month) : 'المجموع اللي ما تحاسبتوا عليه'}</span><div class="sum"><strong>${jd(total)}</strong>${copyBtn(total)}</div>${open.length > 1 ? `<p>${open.map(m => `${monthName(m.month)} ${n(m.total)}`).join(' · ')}</p>` : ''}`;
    $('#wal').innerHTML = walletCard(total);
    const empty = !open.length && !old.length;
    $('#list').innerHTML = (Store.code && !Store.safe ? `<section class="card keep"><b>احفظ رمز الاسترجاع</b><p>لو ضاع التلفون أو انمسح المتصفح، هالرمز بيرجّع كل حسابك.</p><div class="btns"><button type="button" class="main" data-act="keep-wa">ابعته لواتسابي</button><button type="button" data-act="keep-copy">انسخه</button></div></section>` : '')
      + (empty ? `<section class="none"><p>ما في مشتريات لسا. اكتب أول وحدة فوق.</p><button type="button" class="link" data-act="join">مسجّل من قبل؟ رجّع حسابك بالرمز</button></section>` : '')
      + open.map(m => `<section class="card month"><header><h2>${monthName(m.month)}</h2><span class="sum"><strong>${jd(m.total)}</strong>${copyBtn(m.total)}</span></header>${rows(m.items)}<div class="btns"><button type="button" class="wa" data-act="wa" data-m="${m.month}">ابعت واتساب</button><button type="button" data-act="settle" data-m="${m.month}">حاسبوني، صفّر</button></div></section>`).join('')
      + (old.length ? `<details class="card old"${$('.old') && $('.old').open ? ' open' : ''}><summary>حسابات مسكّرة <span class="n">${old.length}</span></summary>${old.map(p => `<button type="button" class="row" data-act="paid" data-id="${p.id}"><span>${p.month ? monthName(p.month) : 'حساب'}<small>تحاسبتوا ${dm(Core.today(new Date(p.c)))}</small></span>${n(p.total)}</button>`).join('')}</details>` : '')
      + `<p class="foot">آخر تحديث للبرنامج: <bdi dir="ltr">${UPDATED}</bdi></p>`;
    hints();
  }
  const signed = f => f < 0 ? `<bdi dir="ltr" class="n neg">−${fmt(-f)}</bdi>` : n(f);
  function walletCard(spent) {
    const set = Store.db.set, w = Core.wallet(set, spent);
    if (!w) return '<button type="button" class="card walnew" data-act="wallet"><b>كم معك مصاري هلق؟</b><span>اكتب كم معك وكم أعطتك جدتك، وبتعرف كم لكل واحد.</span></button>';
    return `<div class="card wal"><div class="two"><div><small>باقي لجدتي</small><strong>${n(w.hers)}</strong><small>${n(set.hers)} ناقص ${n(spent)}</small></div><div><small>باقي إلي</small><strong>${signed(w.mine)}</strong><small>من ${signed(w.now)} معي هلق</small></div></div>`
      + (w.over ? `<p class="over">مصاري جدتك خلصت، ودفعت ${n(w.over)} من جيبك.</p>` : w.mine < 0 ? `<p class="over">اللي معك أقل من مصاري جدتك بـ${n(-w.mine)}.</p>` : '')
      + '<button type="button" class="link" data-act="wallet">عدّيت مصاريي، بدي أعدّل</button></div>';
  }
  function walletSheet() {
    const s = Store.db.set, spent = Core.sum(openMonths(Store.db).map(m => ({ amt: m.total }))), val = f => f ? fmt(f).replace(/,/g, '') : '0';
    const amount = id => { const t = Core.digits($(id).value); return /^0+([.]0*)?$/.test(t) ? 0 : Core.parseAmount(t); };
    const read = () => { const now = amount('#wC'), hers = amount('#wH'); return now == null || hers == null || !(now + spent) ? null : { cash: now + spent, hers }; };
    const live = () => { const r = read(), w = r && Core.wallet(r, spent); $('#wO').innerHTML = w ? `لجدتك ${n(r.hers)} ناقص ${n(spent)} = <b>${n(w.hers)}</b><br>إلك ${n(w.now)} ناقص ${n(w.hers)} = <b>${signed(w.mine)}</b>` : 'اكتب الرقمين.'; return r; };
    sheet(`<h3>المصاري</h3><label><span>كم معك هلق؟ (عدّ كل اللي بجيبتك)</span><input id="wC" inputmode="decimal" dir="ltr" placeholder="254" value="${s.cash ? val(Math.max(0, s.cash - spent)) : ''}"></label><label><span>كم أعطتك جدتك بالأصل؟</span><input id="wH" inputmode="decimal" dir="ltr" placeholder="250" value="${s.cash ? val(s.hers) : ''}"></label><p id="wO" class="wout" role="status"></p><p>أي مشترى بتسجّله بعدها بينطرح لحاله.</p><div class="btns"><button type="button" class="main" data-act="ok">حفظ</button>${s.cash ? '<button type="button" class="bad" data-act="clear">امسحهم</button>' : ''}<button type="button" data-act="x">إلغاء</button></div>`, {
      ok() { const r = live(); if (!r) { toast('اكتب الرقمين'); return; } if (save([['set', r]])) { close(); toast('انحفظ'); } },
      clear() { const was = { cash: s.cash, hers: s.hers }; if (save([['set', { cash: 0, hers: 0 }]])) { close(); toast('انمسحوا', 'رجّعهم', () => save([['set', was]])); } }
    });
    ['#wC', '#wH'].forEach(q => $(q).addEventListener('input', live)); live();
  }
  function hints() { $('#sug').innerHTML = Core.suggest(Store.db, what.value).map(s => `<button type="button" data-act="pick">${esc(s)}</button>`).join(''); }
  function setDay(v) { day = v; document.querySelectorAll('#seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); at.hidden = v !== 'x'; at.max = shift(0); if (v === 'x' && !at.value) at.value = shift(2); }
  const chosen = () => day === 'x' ? at.value : shift(+day);

  function checkEntry(a, w, d) {
    const v = Core.parseAmount(a);
    if (!v) { toast(a.trim() ? 'المبلغ مش واضح. اكتب رقم متل 50 أو 12.5' : 'اكتب المبلغ'); return null; }
    if (!w.trim()) { toast('اكتب شو اشتريت'); return null; }
    if (!Core.DATE.test(d) || d > shift(0)) { toast('اختار تاريخ صح'); return null; }
    return { amt: v, what: w.trim().replace(/\s+/g, ' '), at: d };
  }
  $('#add').addEventListener('submit', e => {
    e.preventDefault();
    if (document.activeElement === amt && amt.value.trim() && !what.value.trim()) { what.focus(); return; } // «التالي» بالكيبورد
    const x = checkEntry(amt.value, what.value, chosen());
    if (!x) { (Core.parseAmount(amt.value) ? what : amt).focus(); return; }
    const id = Store.id();
    if (!save([['items', { id, sid: '', ...x }]])) return;
    amt.value = what.value = ''; at.value = ''; setDay('0'); hints(); amt.focus();
    toast(`انحفظ: ${fmt(x.amt)} دينار، ${x.what}`, 'تراجع', () => remove(id));
  });
  what.addEventListener('input', hints);
  function remove(id) { const x = Store.db.items.find(i => i.id === id); if (x && !x.d && save([['items', { id, d: 1 }]])) toast('انحذف', 'رجّعه', () => { const { d, ...r } = x; save([['items', r]]); }); }

  function edit(id) {
    const x = Store.db.items.find(i => i.id === id); if (!x || x.d) return;
    sheet(`<h3>تعديل المشترى</h3><label><span>المبلغ</span><input id="eA" inputmode="decimal" dir="ltr" value="${fmt(x.amt).replace(/,/g, '')}"></label><label><span>شو اشتريت ومن وين؟</span><input id="eW" maxlength="120" value="${esc(x.what)}"></label><label><span>التاريخ</span><input id="eD" type="date" max="${shift(0)}" value="${x.at}"></label><div class="btns"><button type="button" class="main" data-act="ok">حفظ</button><button type="button" class="bad" data-act="del">حذف</button><button type="button" data-act="x">إلغاء</button></div>`, {
      ok() { const v = checkEntry($('#eA').value, $('#eW').value, $('#eD').value); if (v && save([['items', { ...x, ...v }]])) { close(); toast('انحفظ التعديل'); } },
      del() { close(); remove(id); }
    });
  }
  function settle(month) {
    const m = openMonths(Store.db).find(o => o.month === month); if (!m) return;
    sheet(`<h3>استلمت ${jd(m.total)}؟</h3><p>حساب ${monthName(month)} بيتسكّر وبيصير صفر. ما بينمسح إشي: بتلاقيه تحت بـ«حسابات مسكّرة»، وبتقدر ترجّعه.</p><label><span>كلمة السر</span><input id="sK" type="password" inputmode="numeric" autocomplete="off" dir="ltr" maxlength="10"></label><div class="btns"><button type="button" class="main" data-act="ok">آه، صفّر الحساب</button><button type="button" data-act="x">لسا</button></div>`, {
      ok() { if (Core.digits($('#sK').value) !== PASS) { toast('كلمة السر غلط'); $('#sK').value = ''; $('#sK').focus(); return; } const id = Store.id(); if (save([['pays', { id, month }], ...m.items.map(x => ['items', { ...x, sid: id }])])) { close(); toast(`تسكّر حساب ${monthName(month)}`, 'تراجع', () => reopen(id)); } }
    });
    $('#sK').focus();
    $('#sK').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); acts.ok(); } });
  }
  function reopen(id) { const p = closed(Store.db).find(o => o.id === id); if (p && save([['pays', { id, d: 1 }], ...p.items.map(x => ['items', { ...x, sid: '' }])])) toast('رجع الحساب مفتوح'); }
  function paid(id) {
    const p = closed(Store.db).find(o => o.id === id); if (!p) return;
    sheet(`<h3>${p.month ? monthName(p.month) : 'حساب'} <small>مسكّر</small></h3><div class="sum big"><strong>${jd(p.total)}</strong>${copyBtn(p.total)}</div><div class="roll">${rows(p.items, true)}</div><div class="btns"><button type="button" class="wa" data-act="wa">ابعت واتساب</button><button type="button" data-act="back">رجّعه مفتوح</button><button type="button" data-act="x">إغلاق</button></div>`, {
      wa() { send(Core.message('حساب جدتي', [{ month: p.month, items: p.items, total: p.total }])); }, back() { close(); reopen(id); }
    });
  }

  /* ───── واتساب: لرقمي، أو من فهرس التلفون، أو بتختار المحادثة من واتساب نفسه ───── */
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = document.createElement('textarea'); a.value = t; (dlg.open ? dlg : document.body).append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } }
  // رسالة طويلة (شهر فيه مشتريات كثير) ما بتوسع بالرابط: بننسخها وبنفتح المحادثة عشان يلصقها
  async function go(num, text) {
    const q = encodeURIComponent(text), long = q.length > 6000;
    if (long) { const ok = await copy(text); toast(ok ? 'الرسالة طويلة فانتسخت. الصقها بالمحادثة' : 'الرسالة طويلة وما زبط النسخ. انسخها بإيدك'); if (!ok) return false; }
    window.open(`https://wa.me/${num}${long ? '' : '?text=' + q}`, '_blank', 'noopener');
    return true;
  }
  function send(text, done) {
    const mine = Store.db.set.phone, local = p => p.startsWith('962') ? '0' + p.slice(3) : '+' + p, pick = 'contacts' in navigator && 'ContactsManager' in window;
    let other = false;
    sheet(`<h3>إرسال واتساب</h3><textarea id="wT" rows="9" aria-label="الرسالة">${esc(text)}</textarea><label><span id="wL">${mine ? 'لرقمي' : 'رقمك (بينحفظ لأول مرة)'}</span><input id="wN" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" placeholder="07XXXXXXXX" value="${mine ? local(mine) : ''}"></label><div class="btns"><button type="button" class="wa" data-act="ok">إرسال</button>${pick ? '<button type="button" data-act="book">من الفهرس</button>' : ''}<button type="button" data-act="chat">اختار من واتساب</button><button type="button" data-act="copy">نسخ</button><button type="button" data-act="x">إلغاء</button></div>`, {
      async ok() {
        const p = Core.phone($('#wN').value); if (!p) { toast('الرقم مش صحيح. مثال: 0791234567'); $('#wN').focus(); return; }
        if (!mine && !other) save([['set', { phone: p }]]);
        if (await go(p, $('#wT').value)) { close(); if (done) done(); }
      },
      async book() { try { const r = await navigator.contacts.select(['name', 'tel'], { multiple: false }), c = r && r[0]; if (c && c.tel && c.tel[0]) { other = true; $('#wN').value = c.tel[0]; $('#wL').textContent = `إلى ${(c.name && c.name[0]) || 'رقم من الفهرس'}`; } } catch (e) { toast('ما قدرت أفتح الفهرس'); } },
      async chat() { if (await go('', $('#wT').value)) { close(); if (done) done(); } },
      async copy() { toast(await copy($('#wT').value) ? 'انتسخت الرسالة' : 'ما زبط النسخ'); }
    });
  }

  /* ───── رمز الاسترجاع والإعدادات ───── */
  const link = () => location.href.split(/[?#]/)[0] + '#r=' + Store.code;
  const keepText = () => `*رمز استرجاع حساب جدتي*\n${Store.code}\n\nأو افتح هالرابط من أي تلفون:\n${link()}\n\nلا تبعته لحدا، اللي معه الرمز بيشوف الحساب وبيعدّل عليه.`;
  function settings() {
    const s = { ok: 'كل المشتريات محفوظة على السحابة.', wait: 'عم يحفظ على السحابة…', offline: 'ما في نت. كل إشي محفوظ على التلفون، وبيطلع للسحابة لحاله أول ما يرجع النت.', error: 'محفوظ على التلفون، بس السحابة مش رادّة. عم يجرّب لحاله.', off: 'لسا ما في مشتريات.' }[Store.state];
    const p = Store.db.set.phone;
    sheet(`<h3>الإعدادات</h3><p>${s}</p>${Store.code ? `<div class="btns"><button type="button" data-act="sync">احفظ هلق</button></div><h4>رمز الاسترجاع</h4><p class="code" dir="ltr">${Store.code}</p><div class="btns"><button type="button" class="wa" data-act="keep-wa">ابعته لواتسابي</button><button type="button" data-act="keep-copy">انسخه</button></div>` : ''}<h4>رقمي على واتساب</h4><label><input id="sP" type="tel" inputmode="tel" dir="ltr" placeholder="07XXXXXXXX" aria-label="رقمي على واتساب" value="${p ? (p.startsWith('962') ? '0' + p.slice(3) : '+' + p) : ''}"></label><div class="btns"><button type="button" data-act="phone">احفظ الرقم</button><button type="button" data-act="join">افتح حساب برمز</button><button type="button" data-act="x">إغلاق</button></div>`, {
      async sync() { toast(await Store.run() ? 'محفوظ بالسحابة' : 'ما وصل للسحابة، بيجرّب لحاله'); if (dlg.open && $('.code')) settings(); },
      phone() { const v = Core.phone($('#sP').value); if (!v) return toast('الرقم مش صحيح. مثال: 0791234567'); if (save([['set', { phone: v }]])) { close(); toast('انحفظ الرقم'); } }
    });
  }
  function join(preset = '') {
    sheet(`<h3>${preset ? 'فتح حساب محفوظ' : 'رجّع حسابك'}</h3><p>${Core.live(Store.db.items).length ? 'المشتريات اللي على هالجهاز بتنضاف للحساب، ما بيضيع إشي.' : 'اكتب رمز الاسترجاع (16 حرف ورقم).'}</p><label><input id="jC" dir="ltr" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="رمز الاسترجاع" placeholder="XXXX-XXXX-XXXX-XXXX" value="${esc(preset)}"></label><div class="btns"><button type="button" class="main" data-act="ok">افتح</button><button type="button" data-act="x">إلغاء</button></div>`, {
      async ok(b) {
        const c = $('#jC').value; if (!Store.validCode(c)) return toast('الرمز ناقص أو فيه غلط');
        b.disabled = true; b.textContent = 'عم يفتح…';
        const r = await Store.join(c);
        if (r === 'ok') { close(); toast('رجع حسابك'); } else { b.disabled = false; b.textContent = 'افتح'; toast(r === 'missing' ? 'ما في حساب بهالرمز. تأكد منه' : 'ما قدرت أوصل للسحابة. جرّب كمان شوي'); }
      }
    });
  }

  const ACT = {
    num: async b => { const v = fmt(+b.dataset.v).replace(/,/g, ''); toast(await copy(v) ? `انتسخ: ${v}` : 'ما زبط النسخ'); },
    day: b => { setDay(b.dataset.v); if (day === 'x') try { at.showPicker(); } catch (e) { at.focus(); } },
    pick: b => { what.value = b.textContent; hints(); if (!Core.parseAmount(amt.value)) amt.focus(); },
    edit: b => edit(b.dataset.id), settle: b => settle(b.dataset.m), paid: b => paid(b.dataset.id), cloud: settings, wallet: walletSheet, join: () => join(), x: close,
    wa: b => { const m = openMonths(Store.db).find(o => o.month === b.dataset.m); if (m) send(Core.message('حساب جدتي', [m])); },
    'keep-wa': () => send(keepText(), () => Store.markSafe()), 'keep-copy': async () => { if (await copy(keepText())) { Store.markSafe(); toast('انتسخ. الصقه بمكان آمن'); } else toast('ما زبط النسخ'); }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, f = (dlg.contains(b) && acts[a]) || ACT[a]; if (f) f(b); });

  let last = shift(0);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && last !== shift(0)) { last = shift(0); draw(); } });
  // فات من صفحة «تطبيقاتي»: بنعرضله كبسة الرجوع إلها
  try { document.getElementById('hubBtn').hidden = sessionStorage.getItem('hub') !== '1'; } catch (e) { /* بدونها */ }
  Store.on(draw); setDay('0'); draw(); Store.run();
  const r = /^#r=([A-Za-z0-9-]{16,19})$/.exec(location.hash);
  if (r) { history.replaceState(null, '', location.pathname); if (Store.validCode(r[1]) && Store.code !== r[1]) join(r[1]); }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
})();
