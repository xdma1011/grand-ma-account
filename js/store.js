/* التخزين: على الجهاز فورًا، وبعدها على السحابة لحاله (مشفّر برمز الاسترجاع، فـSupabase ما بيشوف غير نص مخربط). */
(function () {
  'use strict';
  const DB = 'teta:db', CODE = 'teta:code', SAFE = 'teta:safe';
  const API = 'https://ygeyqhjrjvstczrbbzrx.supabase.co/rest/v1/inventory_sync', KEY = 'sb_publishable_f33Cf2VzJM_aXNIppG_APQ_0csM9L12';
  const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', subs = [];
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const emit = () => subs.forEach(f => f());
  const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ABC[b % 32]).join('');
  function load() {
    const raw = get(DB);
    try { return Core.clean(JSON.parse(raw)); } catch (e) { if (raw) try { localStorage.setItem(DB + ':broken', raw); } catch (x) { /* ممتلئ */ } return Core.clean({}); }
  }
  let db = load(), code = get(CODE) || '', keys = null, busy = null, timer = 0, state = code ? 'wait' : 'off', wait = 0;
  const write = next => { localStorage.setItem(DB, JSON.stringify(next)); db = next; };

  // تعديل واحد أو أكثر سوا. لو الجهاز ما قدر يحفظ بيرمي خطأ والشاشة بتحكي، وما بيتغيّر إشي
  function commit(ch) {
    const next = { items: [...db.items], pays: [...db.pays], set: db.set };
    ch.forEach(([k, r]) => {
      if (k === 'set') { next.set = { ...db.set, ...r, u: Math.max(Date.now(), db.set.u + 1) }; return; }
      const i = next[k].findIndex(x => x.id === r.id), old = next[k][i], rec = { ...r, u: Math.max(Date.now(), old ? old.u + 1 : 0) };
      if (!rec.c) rec.c = rec.u;
      if (i < 0) next[k].push(rec); else next[k][i] = rec;
    });
    write(Core.clean(next));
    if (!code) { code = random(16); localStorage.setItem(CODE, code); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); }
    state = 'wait'; emit(); later(150);
  }

  /* ───── السحابة ───── */
  const te = new TextEncoder(), b64 = b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function derive(c) {
    const raw = await crypto.subtle.importKey('raw', te.encode(c), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode('teta-account-v1'), iterations: 250000 }, raw, 384));
    return { row: 'teta_' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
  }
  async function seal(k, o) { const iv = crypto.getRandomValues(new Uint8Array(12)); return { v: 1, iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, te.encode(JSON.stringify(o)))) }; }
  const open = async (k, p) => Core.clean(JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(p.iv) }, k.key, un64(p.ct)))));
  async function call(method, qs, body) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try {
      const r = await fetch(API + qs, { method, signal: stop.signal, cache: 'no-store', headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body && JSON.stringify(body) });
      if (r.status === 409) return [];
      if (!r.ok) throw new Error('cloud ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  const read = async k => (await call('GET', `?branch_id=eq.${k.row}&select=payload,updated_at`))[0] || null;
  async function round() {
    const c = code;
    if (!keys) keys = await derive(c);
    for (let n = 0; n < 5; n++) {
      const row = await read(keys);
      if (row) {
        const cloud = await open(keys, row.payload), m = Core.merge(db, cloud);
        if (!Core.same(m, db)) { write(m); emit(); }
        if (Core.same(m, cloud)) return;
      }
      const body = { payload: await seal(keys, db), updated_at: new Date().toISOString() };
      // الكتابة بتمشي بس إذا ما حدا غيره كتب بهاللحظة، وإلا بنقرا وبندمج من جديد
      const done = row ? await call('PATCH', `?branch_id=eq.${keys.row}&updated_at=eq.${encodeURIComponent(row.updated_at)}`, body) : await call('POST', '', { branch_id: keys.row, history: [], ...body });
      if (done.length) { if (Core.same(db, await open(keys, body.payload))) return; n = Math.min(n, 1); }
    }
    throw new Error('cloud busy');
  }
  function run() {
    if (!code) return Promise.resolve(false);
    if (busy) return busy;
    clearTimeout(timer);
    busy = round().then(() => { state = 'ok'; wait = 0; return true; }, e => { console.warn('sync', e.message); state = navigator.onLine ? 'error' : 'offline'; wait = Math.min(60000, wait ? wait * 2 : 4000); later(wait); return false; })
      .finally(() => { busy = null; emit(); });
    return busy;
  }
  function later(ms) { clearTimeout(timer); timer = setTimeout(() => busy ? later(300) : run(), ms); }
  addEventListener('online', () => run());
  document.addEventListener('visibilitychange', () => { if (!document.hidden || state !== 'ok') run(); });
  setInterval(() => { if (!document.hidden) run(); }, 60000);
  addEventListener('storage', e => { if (e.key === DB) { db = load(); emit(); } if (e.key === CODE) { code = get(CODE) || ''; keys = null; run(); } }); // تبويب ثاني

  const tidy = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
  window.Store = {
    get db() { return db; }, get state() { return state; }, get code() { return code.replace(/(.{4})(?=.)/g, '$1-'); }, get safe() { return !!code && get(SAFE) === code; },
    commit, run, id: () => random(12), on: f => subs.push(f),
    markSafe() { localStorage.setItem(SAFE, code); emit(); },
    validCode: c => new RegExp(`^[${ABC}]{16}$`).test(tidy(c)),
    // استرجاع: بيفتح الحساب المحفوظ، وأي إشي مسجّل على هالجهاز بينضاف له. 'ok' | 'missing' | 'fail'
    async join(c) {
      c = tidy(c);
      if (busy) await busy;
      try {
        const k = await derive(c), row = await read(k);
        if (!row) return 'missing';
        await open(k, row.payload);
        code = c; keys = k; localStorage.setItem(CODE, c); localStorage.setItem(SAFE, c);
      } catch (e) { console.warn('join', e.message); return 'fail'; }
      return await run() ? 'ok' : 'fail';
    }
  };
})();
