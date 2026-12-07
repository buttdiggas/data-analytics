/* app.js — the study-guide shell. Runs after sg-base.js and every modules/*.js registered into SG.modules.
   Routes (plain hash names): #home, #m-<id>, #m-<id>--<section>, #quiz, #cards, #cards-<id>, #glossary, #progress */
(function () {
  'use strict';
  const SG = window.SG;
  if (!SG) { document.body.textContent = 'sg-base.js failed to load.'; return; }
  const h = SG.h, svg = SG.svg;
  const DAY = 864e5;
  const INTERVALS = [0, 1, 3, 7, 14];
  const MASTERED_BOX = 4;
  const arr = x => (Array.isArray(x) ? x : []);
  const mods = () => SG.modules.filter(m => m && m.id);
  const modById = id => mods().find(m => m.id === id);
  const html = (tag, cls, s) => h(tag, { class: cls, html: s == null ? '' : String(s) });
  const stripTags = s => String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

  /* ---------------- storage (always guarded; in-memory fallback) ---------------- */
  const KEY = 'sg.progress.v1';
  const blank = () => ({ v: 1, read: {}, quiz: {}, wrong: {}, cards: {}, last: null, both: false });
  let store = blank();
  try { const raw = localStorage.getItem(KEY); if (raw) store = Object.assign(blank(), JSON.parse(raw) || {}); } catch (e) { store = blank(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage unavailable: keep in memory */ } }
  function sanitizeStore() { ['read', 'quiz', 'wrong', 'cards'].forEach(k => { if (!store[k] || typeof store[k] !== 'object' || Array.isArray(store[k])) store[k] = {}; }); }
  sanitizeStore();

  /* ---------------- progress helpers ---------------- */
  function isRead(mid, sid) { return !!(store.read[mid] && store.read[mid][sid]); }
  const readListeners = [];   // (mid, sid, v) => void — the section sidebar listens here
  function setRead(mid, sid, v) { store.read[mid] = store.read[mid] || {}; if (v) store.read[mid][sid] = Date.now(); else delete store.read[mid][sid]; save(); readListeners.slice().forEach(f => { try { f(mid, sid, v); } catch (e) { console.warn('[app] read listener', e); } }); }
  function secStats(m) { const secs = arr(m.sections); const n = secs.filter(s => s && isRead(m.id, s.id)).length; return { n, total: secs.length, frac: secs.length ? n / secs.length : 0 }; }
  function quizStats(m) { const q = store.quiz[m.id]; return q ? q : null; }
  function cardState(id) { return store.cards[id] || null; }
  function cardStats(m) {
    const now = Date.now(); let due = 0, fresh = 0, mastered = 0; const cards = arr(m.flashcards);
    cards.forEach((c, i) => { const st = cardState(m.id + ':' + i); if (!st) fresh++; else { if (st.due <= now) due++; if (st.box >= MASTERED_BOX) mastered++; } });
    return { due, fresh, mastered, total: cards.length };
  }
  function recordQuestion(qid, ok) { const w = store.wrong[qid] || { n: 0, seen: 0 }; w.seen = (w.seen || 0) + 1; if (!ok) { w.n = (w.n || 0) + 1; w.lastWrong = Date.now(); } w.ok = ok; store.wrong[qid] = w; save(); }
  function recordScore(mid, pct) { const q = store.quiz[mid] || { best: 0, last: 0, attempts: 0 }; q.last = pct; q.best = Math.max(q.best || 0, pct); q.attempts = (q.attempts || 0) + 1; q.ts = Date.now(); store.quiz[mid] = q; save(); }

  /* ---------------- view lifecycle ---------------- */
  let cleanups = [];
  function onCleanup(fn) { if (typeof fn === 'function') cleanups.push(fn); }
  function runCleanups() { const c = cleanups; cleanups = []; c.forEach(fn => { try { fn(); } catch (e) { console.error('[app] cleanup failed', e); } }); }
  const view = { name: null, mod: null };

  /* ---------------- shell ---------------- */
  const root = document.documentElement;
  /* motion: every animation is gated by the .js-motion class, so content is fully visible if JS or motion is off */
  const mq = q => { try { return window.matchMedia && window.matchMedia(q); } catch (e) { return null; } };
  const reduceMq = mq('(prefers-reduced-motion: reduce)');
  const motion = () => !(reduceMq && reduceMq.matches);
  const applyMotion = () => root.classList.toggle('js-motion', motion());
  applyMotion();
  try { if (reduceMq && reduceMq.addEventListener) reduceMq.addEventListener('change', applyMotion); } catch (e) {}
  document.addEventListener('visibilitychange', () => root.classList.toggle('is-hidden', document.hidden));
  const raf = fn => (window.requestAnimationFrame ? window.requestAnimationFrame(fn) : setTimeout(fn, 16));
  const restartAnim = (el, cls) => { if (!el || !motion()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  /* day streak (separate key so progress import/reset does not touch it) */
  const streak = (() => {
    const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    let days = [];
    try { days = JSON.parse(localStorage.getItem('sg.days') || '[]'); if (!Array.isArray(days)) days = []; } catch (e) { days = []; }
    const today = dayKey(new Date());
    if (!days.includes(today)) { days.push(today); days = days.slice(-400); try { localStorage.setItem('sg.days', JSON.stringify(days)); } catch (e) {} }
    const set = new Set(days); let n = 0; const d = new Date();
    while (set.has(dayKey(d)) && n < 1000) { n++; d.setDate(d.getDate() - 1); }
    return { current: n, total: set.size };
  })();
  function ring(frac, size, label, cls) {
    const r = size / 2 - 4, f = Math.max(0, Math.min(1, frac || 0));
    const fg = svg('circle', { cx: size / 2, cy: size / 2, r, class: 'ring-fg', pathLength: '100', 'stroke-dasharray': '100 100', 'stroke-dashoffset': motion() ? '100' : String(100 - f * 100), transform: `rotate(-90 ${size / 2} ${size / 2})` });
    const s = svg('svg', { class: 'ring ' + (cls || ''), viewBox: `0 0 ${size} ${size}`, width: size, height: size, 'aria-hidden': 'true' },
      svg('circle', { cx: size / 2, cy: size / 2, r, class: 'ring-bg' }), fg,
      label != null ? svg('text', { x: size / 2, y: size / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'ring-txt' }, label) : null);
    s._set = (v, txt) => { fg.setAttribute('stroke-dashoffset', String(100 - Math.max(0, Math.min(1, v)) * 100)); if (txt != null) { const t = s.querySelector('text'); if (t) t.textContent = txt; } };
    if (motion()) raf(() => raf(() => s._set(f)));
    return s;
  }
  function burst(host, cls) {
    if (!motion() || !host) return;
    const b = h('span', { class: 'burst ' + (cls || ''), 'aria-hidden': 'true' });
    for (let i = 0; i < 8; i++) { const p = h('i'); p.style.setProperty('--a', (i * 45) + 'deg'); b.appendChild(p); }
    host.appendChild(b); setTimeout(() => b.remove(), 800);
  }
  function confetti() {
    if (!motion()) return;
    let c, ctx;
    try { c = h('canvas', { class: 'confetti', 'aria-hidden': 'true' }); ctx = c.getContext && c.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) return;
    const W = c.width = window.innerWidth || 800, H = c.height = window.innerHeight || 600;
    document.body.appendChild(c);
    const cols = ['#e0115f', '#0b62c4', '#13795b', '#f0d040', '#ff9f45', '#ffffff'];
    const ps = Array.from({ length: 90 }, () => ({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .35, vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 3, r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3, w: 5 + Math.random() * 5, col: cols[Math.floor(Math.random() * cols.length)] }));
    const t0 = performance.now();
    const step = t => {
      const k = (t - t0) / 1400; ctx.clearRect(0, 0, W, H);
      if (k >= 1) { c.remove(); return; }
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      ps.forEach(p => { p.vy += .32; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); ctx.restore(); });
      raf(step);
    };
    raf(step);
  }
  /* ---------- skins: GDR (East German 70s) / DDR (dance arcade) / MIN (quiet minimal). index.html sets data-skin before paint ---------- */
  const SKINS = ['gdr', 'ddr', 'min'];
  let skin = root.getAttribute('data-skin');
  try { const v = localStorage.getItem('sg.skin'); if (SKINS.includes(v)) skin = v; } catch (e) {}
  if (!SKINS.includes(skin)) skin = 'gdr';
  root.setAttribute('data-skin', skin);
  const skinListeners = [];
  function setSkin(v) {
    if (!SKINS.includes(v) || v === skin) return;
    skin = v; root.setAttribute('data-skin', v);
    try { localStorage.setItem('sg.skin', v); } catch (e) {}
    sfx('toggle');
    skinListeners.forEach(f => { try { f(v); } catch (e) { console.warn('[app] skin listener', e); } });
    try { document.dispatchEvent(new CustomEvent('sg:skin', { detail: { skin: v } })); } catch (e) {}
  }
  SG.skin = () => skin;
  const SKIN_LABEL = { gdr: 'Ostalgie', ddr: 'Arcade', min: 'Minimal' };
  const SKIN_SUB = { gdr: 'East German retro: Robotron beige, Plattenbau, houseplants', ddr: 'Dance Dance Revolution: arrows, neon steps, combos', min: 'Clean and quiet: white page, near-black text, one accent' };
  /* light / dark: 'auto' follows the system (no data-theme attribute); index.html applies a stored choice before paint */
  let theme = 'auto';
  try { const t = localStorage.getItem('sg.theme'); if (t === 'light' || t === 'dark') theme = t; } catch (e) {}
  const applyTheme = () => { if (theme === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', theme); };
  applyTheme();

  /* ---------- classic-Mac window chrome ---------- */
  function winBar(title, extra, tag) {
    return h(tag || 'div', { class: 'win-bar' }, h('span', { class: 'win-close', 'aria-hidden': 'true' }), h('span', { class: 'win-title' }, title), extra || null);
  }

  /* ---------- small line icons (replace emoji that render poorly) ---------- */
  function icon(kind) {
    const a = { class: 'ico ico-' + kind, viewBox: '0 0 24 24', width: 20, height: 20, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
    if (kind === 'plain') return svg('svg', a, svg('rect', { x: 5, y: 3.5, width: 14, height: 17, rx: 2 }), svg('path', { d: 'M8.5 8h7M8.5 12h7M8.5 16h4.5' }));
    if (kind === 'moto') return svg('svg', a, svg('circle', { cx: 5.5, cy: 16, r: 3.5 }), svg('circle', { cx: 18.5, cy: 16, r: 3.5 }), svg('path', { d: 'M5.5 16l4-6h5l4 6M9.5 10l-1.5-3h-2M14.5 10l1-3h2.5M11 13.5h3.5' }));
    if (kind === 'sound-on') return svg('svg', a, svg('path', { d: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z' }), svg('path', { d: 'M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11' }));
    if (kind === 'sound-off') return svg('svg', a, svg('path', { d: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z' }), svg('path', { d: 'M16 9.5l5 5M21 9.5l-5 5' }));
    if (kind === 'food') return svg('svg', a, svg('path', { d: 'M4 11h16v2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z' }), svg('path', { d: 'M2 11h20' }), svg('path', { d: 'M9 7c0-1.2 1-1.2 1-2.4M13 7c0-1.2 1-1.2 1-2.4' }));
    if (kind === 'football') return svg('svg', a, svg('ellipse', { cx: 12, cy: 12, rx: 9.5, ry: 5.6, transform: 'rotate(-35 12 12)' }), svg('path', { d: 'M9.4 14.6l5.2-5.2M10.6 10.6l1 1M12.4 12.4l1 1M11.5 9.7l1 1M9.7 11.5l1 1' }));
    // navigation + header tools
    if (kind === 'learn') return svg('svg', a, svg('path', { d: 'M3.5 6l5.5-2.2 6 2.2 5.5-2.2v14.2L15 20.2 9 18l-5.5 2.2z' }), svg('path', { d: 'M9 3.8V18M15 6v14.2' }));
    if (kind === 'practice') return svg('svg', a, svg('circle', { cx: 12, cy: 12, r: 8.5 }), svg('circle', { cx: 12, cy: 12, r: 4.5 }), svg('circle', { cx: 12, cy: 12, r: 1, fill: 'currentColor' }));
    if (kind === 'review') return svg('svg', a, svg('rect', { x: 3, y: 7, width: 13, height: 13.5, rx: 2 }), svg('path', { d: 'M7.5 7V5.5a2 2 0 0 1 2-2H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3' }));
    if (kind === 'progress') return svg('svg', a, svg('path', { d: 'M3.5 20.5h17M7 16.5v-4M12 16.5V7M17 16.5v-7' }));
    if (kind === 'search') return svg('svg', a, svg('circle', { cx: 10.5, cy: 10.5, r: 6.5 }), svg('path', { d: 'M15.5 15.5l5 5' }));
    if (kind === 'gear') return svg('svg', a, svg('circle', { cx: 12, cy: 12, r: 3 }), svg('path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' }));
    if (kind === 'list') return svg('svg', a, svg('path', { d: 'M9 6.5h11M9 12h11M9 17.5h11' }), svg('circle', { cx: 4.5, cy: 6.5, r: 1 }), svg('circle', { cx: 4.5, cy: 12, r: 1 }), svg('circle', { cx: 4.5, cy: 17.5, r: 1 }));
    return svg('svg', a);
  }

  /* ---------- houseplants (GDR skin decoration; hidden by CSS in other skins) ---------- */
  function plant(kind, size) {
    const S = size || 64;
    const g = (cls, ...k) => svg('g', { class: cls }, ...k);
    const pot = svg('path', { class: 'pl-pot', d: 'M18 46h28l-3 16H21z' });
    const rim = svg('rect', { class: 'pl-rim', x: 16, y: 43, width: 32, height: 5, rx: 1.5 });
    let leaves;
    if (kind === 'spider') {
      leaves = g('pl-leaves',
        g('leaf l1', svg('path', { class: 'pl-blade', d: 'M32 44 C28 30 20 22 8 20' }), svg('path', { class: 'pl-blade', d: 'M32 44 C26 34 16 32 6 36' })),
        g('leaf l2', svg('path', { class: 'pl-blade', d: 'M32 44 C34 28 40 18 52 14' }), svg('path', { class: 'pl-blade', d: 'M32 44 C38 34 48 32 58 38' })),
        g('leaf l3', svg('path', { class: 'pl-blade', d: 'M32 44 C31 30 32 18 30 8' }), svg('path', { class: 'pl-blade', d: 'M32 44 C30 34 24 28 18 12' }), svg('path', { class: 'pl-blade', d: 'M32 44 C35 34 40 28 44 10' })),
        g('leaf l4', svg('path', { class: 'pl-runner', d: 'M44 45 C54 46 58 52 60 60' }), svg('path', { class: 'pl-blade', d: 'M60 60 l-4 -4 M60 60 l4 -5 M60 60 l0 -6' })));
    } else if (kind === 'cactus') {
      leaves = g('pl-leaves',
        g('leaf l1', svg('rect', { class: 'pl-cactus', x: 26, y: 14, width: 12, height: 32, rx: 6 }), svg('path', { class: 'pl-rib', d: 'M32 17v26' })),
        g('leaf l2', svg('path', { class: 'pl-cactus', d: 'M26 32h-4a4 4 0 0 1-4-4v-6a3 3 0 0 1 6 0v4h2z' }), svg('path', { class: 'pl-cactus', d: 'M38 26h4v-4a3 3 0 0 1 6 0v6a4 4 0 0 1-4 4h-6z' })),
        svg('circle', { class: 'pl-flower', cx: 32, cy: 13, r: 3 }));
    } else if (kind === 'rubber') {
      const lf = (x, y, r, cls) => g('leaf ' + cls, svg('ellipse', { class: 'pl-dark', cx: x, cy: y, rx: 5.5, ry: 10, transform: `rotate(${r} ${x} ${y})` }), svg('path', { class: 'pl-vein', d: `M${x} ${y - 8}v16`, transform: `rotate(${r} ${x} ${y})` }));
      leaves = g('pl-leaves', svg('path', { class: 'pl-stem', d: 'M32 45V8' }), lf(24, 34, -50, 'l1'), lf(40, 28, 50, 'l2'), lf(25, 20, -40, 'l3'), lf(39, 14, 40, 'l4'), lf(32, 8, 0, 'l1'));
    } else { // monstera
      const lf = (x, y, r, cls) => g('leaf ' + cls, svg('path', { class: 'pl-big', d: `M${x} ${y}c-10-2-14 8-10 14 3 4 8 5 10 4 2 1 7 0 10-4 4-6 0-16-10-14z`, transform: `rotate(${r} ${x} ${y + 8})` }),
        svg('path', { class: 'pl-slit', d: `M${x - 7} ${y + 6}l4 1M${x - 8} ${y + 11}l5 0M${x + 7} ${y + 6}l-4 1M${x + 8} ${y + 11}l-5 0M${x} ${y + 2}v14`, transform: `rotate(${r} ${x} ${y + 8})` }));
      leaves = g('pl-leaves', svg('path', { class: 'pl-stem', d: 'M32 45C30 36 22 30 18 26M32 45C34 34 42 26 46 22M32 45V14' }), lf(17, 18, -30, 'l1'), lf(47, 14, 30, 'l2'), lf(32, 4, 0, 'l3'));
    }
    return svg('svg', { class: 'plant plant-' + kind, viewBox: '0 0 64 64', width: S, height: S, 'aria-hidden': 'true', focusable: 'false' }, leaves, pot, rim);
  }
  const PLANTS = ['monstera', 'spider', 'cactus', 'rubber'];
  function sill(kinds) { return h('div', { class: 'sill skin-deco', 'aria-hidden': 'true' }, h('div', { class: 'sill-plants' }, kinds.map((k, i) => plant(k, i % 2 ? 72 : 88))), h('div', { class: 'sill-ledge' })); }
  function deco(kind, cls) { return h('div', { class: 'skin-deco ' + (cls || ''), 'aria-hidden': 'true' }, plant(kind, 48)); }

  /* mascot guide (js/mascot.js, optional): every call is guarded so a missing or broken mascot never breaks the app */
  function mascot(fn) { try { if (SG.mascot) fn(SG.mascot); } catch (e) { console.warn('[app] mascot call failed', e); } }
  function sfx(name) { try { if (SG.sfx && SG.sfx.play) SG.sfx.play(name); } catch (e) { console.warn('[app] sfx failed', e); } }
  const TIPS = {
    home: 'Follow the route. The pulsing stop is your next one.',
    module: 'Read the one-liner, play with the figure, then try the quick check.',
    quiz: 'Mixing topics beats cramming one. Missed questions can come back later.',
    cards: 'Answer out loud before you flip. Be honest with the rating.',
    glossary: 'Type a few letters to filter. Terms link back to their stop.',
    progress: 'Small daily sessions add up. Keep the streak going.'
  };
  let tourRunning = false, lastTipRoute = null;
  function routeTip(name) {
    if (tourRunning || name === lastTipRoute) return; lastTipRoute = name;
    if (name === 'module') return; // lesson pages: renderModule gives a one-time hint per module instead
    const t = TIPS[name]; if (t) mascot(M => M.say(t, { mood: name === 'module' ? 'point' : 'idle', duration: 5000 }));
  }
  function welcomeTour() {
    let seen = false; try { seen = !!localStorage.getItem('sg.welcomed'); } catch (e) { seen = true; }
    if (seen || !SG.mascot) return;
    try { localStorage.setItem('sg.welcomed', '1'); } catch (e) {}
    tourRunning = true;
    const msgs = [['Hi! I will guide you. Choose how I explain things on the map page, or any time under Settings (the gear).', 'wave'],
      ['Each stop is short steps: one idea, a figure, then a quick check.', 'point'],
      ['Flashcards bring ideas back right before you forget them.', 'happy']];
    msgs.forEach(([t, mood], i) => setTimeout(() => { mascot(M => M.say(t, { mood, duration: 4800 })); if (i === msgs.length - 1) setTimeout(() => { tourRunning = false; }, 4800); }, 600 + i * 5200));
  }
  function applyLensAttr() { root.setAttribute('data-lens', SG.lens()); if (store.both) root.setAttribute('data-both', ''); else root.removeAttribute('data-both'); }
  applyLensAttr();

  /* primary nav: four destinations. Old routes (#quiz, #exam, #cards, #glossary, #m-…) map onto them via NAV_OF. */
  const NAV = [['home', 'Learn', 'learn'], ['quiz', 'Practice', 'practice'], ['cards', 'Review', 'review'], ['progress', 'Progress', 'progress']];
  const NAV_OF = { home: 'home', module: 'home', quiz: 'quiz', cards: 'cards', glossary: 'cards', progress: 'progress' };
  /* analogy lens: a radio group at the top of Settings (icon + name; arrows move + select, roving tabindex).
     The header no longer carries a lens control; lesson steps have an in-context switcher. */
  const LENS_WORD = { plain: 'Plain', food: 'Food', football: 'Football', moto: 'Moto' };
  const LENS_SUB = { plain: 'Straight explanations', food: 'Kitchen & cooking', football: 'American football', moto: 'Motorcycles & workshop' };
  const lensBtns = Object.keys(LENS_WORD).map(l => h('button', { type: 'button', role: 'radio', class: 'lens-btn lens-radio', 'data-l': l, 'aria-checked': String(SG.lens() === l), tabindex: SG.lens() === l ? '0' : '-1' },
    h('span', { class: 'lens-ico', 'aria-hidden': 'true' }, icon(l)), h('span', { class: 'lens-name' }, LENS_WORD[l])));
  const lensPick = h('div', { class: 'lens-pick', role: 'radiogroup', 'aria-label': 'Analogies' }, lensBtns);
  lensBtns.forEach((b, i) => {
    b.addEventListener('click', () => setLensKeepScroll(b.dataset.l));
    b.addEventListener('keydown', e => {
      const k = e.key, d = k === 'ArrowDown' || k === 'ArrowRight' ? 1 : k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const n = lensBtns[(i + d + lensBtns.length) % lensBtns.length]; setLensKeepScroll(n.dataset.l); focusQuiet(n);
    });
  });
  function drawLens() {
    const l = SG.lens();
    lensBtns.forEach(b => { const on = b.dataset.l === l; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  }
  drawLens();
  const isMac = (() => { try { return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || ''); } catch (e) { return false; } })();
  const searchBtn = h('button', { type: 'button', class: 'icon-btn search-btn', 'aria-label': 'Search', title: 'Search (' + (isMac ? '⌘K' : 'Ctrl+K') + ' or /)', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-keyshortcuts': (isMac ? 'Meta+K' : 'Control+K') + ' Slash' },
    icon('search'), h('span', { class: 'search-lab' }, 'Search'), h('kbd', { class: 'kbd-hint', 'aria-hidden': 'true' }, isMac ? '⌘K' : 'Ctrl K'));
  const gearBtn = h('button', { type: 'button', class: 'icon-btn gear-btn', 'aria-label': 'Settings', title: 'Settings', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'sg-settings' }, icon('gear'));
  // module pages below 1100px: opens the section sheet (sectionNav wires it up; hidden elsewhere)
  const secBtn = h('button', { type: 'button', class: 'icon-btn sec-btn', 'aria-label': 'Sections of this module', title: 'Sections', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'sec-sheet', hidden: true },
    icon('list'), h('span', { class: 'sec-btn-lab' }, 'Sections'), h('span', { class: 'lens-caret', 'aria-hidden': 'true' }));
  const navLinks = [];
  const mkNav = (cls, label, withIcons) => h('nav', { class: cls, 'aria-label': label }, NAV.map(([r, text, ico]) => {
    const a = h('a', { href: '#' + r, 'data-r': r }, withIcons ? h('span', { class: 'tab-ico', 'aria-hidden': 'true' }, icon(ico)) : null, h('span', { class: 'nav-lab' }, text));
    navLinks.push(a); return a;
  }));
  /* ---------- small accessible building blocks for the settings / sheets ---------- */
  function segmented(label, opts, cur, onPick) {
    const btns = opts.map(([v, t]) => h('button', { type: 'button', class: 'seg-btn', 'data-v': v, 'aria-pressed': String(v === cur) }, t));
    btns.forEach(b => b.addEventListener('click', () => onPick(b.dataset.v)));
    const el = h('div', { class: 'seg', role: 'group', 'aria-label': label }, btns);
    el._set = v => btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    return el;
  }
  function switchRow(text, checked, onChange, cls) {
    const box = h('input', { type: 'checkbox', role: 'switch' }); box.checked = !!checked;
    box.addEventListener('change', () => onChange(box.checked));
    const lab = h('label', { class: 'switch' + (cls ? ' ' + cls : '') }, box, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', null, text));
    lab._box = box; return lab;
  }
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function focusables(box) { return [...box.querySelectorAll(FOCUSABLE)].filter(el => !el.closest('[hidden]') && (el.offsetParent !== null || el === document.activeElement)); }
  /** keep Tab inside an open dialog/sheet */
  function trapTab(box, e) {
    if (e.key !== 'Tab') return;
    const f = focusables(box); if (!f.length) return;
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || !box.contains(a))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !box.contains(a))) { e.preventDefault(); first.focus(); }
  }
  const focusQuiet = el => { if (!el || !el.focus) return; try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } };
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };

  /* ---------- Ostalgie ambience: occasional "lack of power" dips (GDR skin only).
     Each dip lasts ≤ 600 ms with at most 2 dimming pulses ≥ 380 ms apart (well under 3 flashes/s), dims ≤ 8 %,
     happens every 8–25 s, and is off under reduced motion, in other skins, in hidden tabs, or via the setting. ---------- */
  let flickerOn = lsGet('sg.flicker') !== '0';
  const dimEl = h('div', { class: 'power-dim', 'aria-hidden': 'true' }), buzzEl = h('div', { class: 'lamp-buzz', 'aria-hidden': 'true' });
  let flickT = null;
  const flickerAllowed = () => flickerOn && skin === 'gdr' && motion() && !document.hidden;
  function scheduleFlicker() { clearTimeout(flickT); if (flickerOn) flickT = setTimeout(doFlicker, 8000 + Math.random() * 17000); }
  function doFlicker() {
    if (flickerAllowed()) {
      dimEl.classList.remove('dip1', 'dip2'); void dimEl.offsetWidth; dimEl.classList.add(Math.random() < 0.4 ? 'dip2' : 'dip1');
      if (Math.random() < 0.35) { buzzEl.classList.remove('buzz'); void buzzEl.offsetWidth; buzzEl.classList.add('buzz'); }
      sfx('hum');
    }
    scheduleFlicker();
  }
  scheduleFlicker();

  /* ---------- settings: one ⚙ button opens a popover (a bottom sheet on phones) ---------- */
  let mascotOff = lsGet('sg.mascot.off') === '1';
  const duckIsOff = () => lsGet('sg.duck.off') === '1';
  const soundOn = () => { try { return !!(SG.sfx && SG.sfx.muted && !SG.sfx.muted()); } catch (e) { return false; } };
  const setLook = segmented('Look', SKINS.map(k => [k, SKIN_LABEL[k]]), skin, v => setSkin(v));
  skinListeners.push(v => setLook._set(v));
  const setTheme = segmented('Light or dark', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], theme, v => {
    if (v === theme) return; theme = v; lsSet('sg.theme', v === 'auto' ? null : v); applyTheme(); setTheme._set(v); sfx('toggle');
  });
  let vol0 = 1; try { if (SG.sfx && SG.sfx.volume) vol0 = +SG.sfx.volume(); } catch (e) {}
  const volIn = h('input', { type: 'range', class: 'vol', id: 'set-vol', min: 0, max: 100, step: 5, value: Math.round(vol0 * 100) });
  const volOut = h('output', { for: 'set-vol', class: 'vol-out' }, Math.round(vol0 * 100) + '%');
  const soundSw = switchRow('Sound effects', soundOn(), on => { try { if (SG.sfx && SG.sfx.setMuted) SG.sfx.setMuted(!on); } catch (e) {} volIn.disabled = !on; if (on) sfx('click'); });
  volIn.disabled = !soundOn();
  volIn.addEventListener('input', () => { try { if (SG.sfx && SG.sfx.volume) SG.sfx.volume(+volIn.value / 100); } catch (e) {} volOut.textContent = volIn.value + '%'; });
  volIn.addEventListener('change', () => sfx('click'));
  const flickSw = switchRow('Power flicker (Ostalgie look)', flickerOn, on => {
    flickerOn = on; lsSet('sg.flicker', on ? '1' : '0'); if (!on) dimEl.classList.remove('dip1', 'dip2'); scheduleFlicker();
  }, 'gdr-only');
  const mascotName = (SG.mascot && SG.mascot.name) || 'the helper';
  const mascotSw = switchRow('Study helper (' + mascotName + ')', !mascotOff, on => { mascotOff = !on; lsSet('sg.mascot.off', on ? null : '1'); mascot(M => (on ? M.show() : M.hide())); });
  const duckSw = switchRow('Duck on the Elbwiesen', !duckIsOff(), on => {
    lsSet('sg.duck.off', on ? null : '1');
    if (on) { try { sessionStorage.removeItem('sg.duck'); } catch (e) {} }
    try { document.dispatchEvent(new CustomEvent('sg:duck', { detail: { on } })); } catch (e) {}
  });
  const resetBtn = h('button', { type: 'button', class: 'sg-btn ghost' }, 'Reset progress…');
  const resetBox = h('div', { class: 'confirm', role: 'alertdialog', 'aria-labelledby': 'set-cf-h', hidden: true },
    h('p', { id: 'set-cf-h' }, h('b', null, 'Erase all progress?'), ' Sections read, quiz scores, missed-question history and flashcard boxes will be gone. Export on the Progress page first if unsure.'),
    h('div', { class: 'sg-controls' },
      h('button', { type: 'button', class: 'sg-btn danger', onclick: () => { resetBox.hidden = true; closeSettings(true); resetProgress(); } }, 'Yes, erase everything'),
      h('button', { type: 'button', class: 'sg-btn', onclick: () => { resetBox.hidden = true; resetBtn.focus(); } }, 'Cancel')));
  resetBtn.addEventListener('click', () => { resetBox.hidden = false; const b = resetBox.querySelector('button'); if (b) b.focus(); });
  const setSec = (title, ...kids) => h('section', { class: 'set-sec' }, h('h3', { class: 'set-h' }, title), kids);
  const setClose = h('button', { type: 'button', class: 'icon-btn set-close', 'aria-label': 'Close settings' }, h('span', { 'aria-hidden': 'true' }, '✕'));
  const setPanel = h('div', { class: 'settings', id: 'sg-settings', role: 'dialog', 'aria-labelledby': 'set-title', hidden: true },
    h('div', { class: 'set-head' }, h('h2', { class: 'set-title', id: 'set-title' }, 'Settings'), setClose),
    h('div', { class: 'set-body' },
      setSec('Look', setLook, setTheme),
      setSec('Analogies', lensPick),
      SG.sfx ? setSec('Sound', soundSw, h('div', { class: 'vol-row' }, h('label', { for: 'set-vol', class: 'muted' }, 'Volume'), volIn, volOut)) : null,
      setSec('Extras', flickSw, SG.mascot ? mascotSw : null, duckSw),
      setSec('Progress', h('p', { class: 'muted set-note' }, 'Saved in this browser only.'), resetBtn, resetBox)));
  const setBackdrop = h('div', { class: 'sheet-backdrop set-backdrop', hidden: true, 'aria-hidden': 'true' });
  function openSettings() {
    if (!setPanel.hidden) return;
    closePalette(false);
    // refresh switches that other parts of the page can change
    soundSw._box.checked = soundOn(); volIn.disabled = !soundOn();
    duckSw._box.checked = !duckIsOff() && (() => { try { return sessionStorage.getItem('sg.duck') !== 'off'; } catch (e) { return true; } })();
    try { setPanel.style.setProperty('--set-top', Math.round(bar.getBoundingClientRect().bottom + 6) + 'px'); } catch (e) {}
    setPanel.hidden = false; setBackdrop.hidden = false; gearBtn.setAttribute('aria-expanded', 'true');
    sfx('open');
    focusQuiet(setPanel.querySelector('.lens-radio[aria-checked=true]') || setPanel.querySelector('.seg-btn[aria-pressed=true]') || setClose);
  }
  function closeSettings(refocus) {
    if (setPanel.hidden) return;
    setPanel.hidden = true; setBackdrop.hidden = true; resetBox.hidden = true; gearBtn.setAttribute('aria-expanded', 'false');
    if (refocus) focusQuiet(gearBtn);
  }
  gearBtn.addEventListener('click', () => { if (setPanel.hidden) openSettings(); else closeSettings(true); });
  setClose.addEventListener('click', () => closeSettings(true));
  setPanel.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSettings(true); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation();   // not the lesson's step keys / flashcards
    else trapTab(setPanel, e);
  });
  document.addEventListener('pointerdown', e => { if (!setPanel.hidden && !setPanel.contains(e.target) && !gearBtn.contains(e.target)) closeSettings(false); });

  const readProg = h('div', { class: 'read-prog', 'aria-hidden': 'true' }, h('span'));
  const bar = h('header', { class: 'bar' },
    h('div', { class: 'bar-fx', 'aria-hidden': 'true' }), readProg,
    h('a', { class: 'brand', href: '#home', 'aria-label': 'Data Analytics Study Guide: course map' }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }), h('span', { class: 'brand-long', 'aria-hidden': 'true' }, 'Data Analytics '), h('span', { class: 'brand-short', 'aria-hidden': 'true' }, 'Study Guide')),
    mkNav('nav-wide', 'Main', false),
    h('div', { class: 'bar-tools' }, secBtn, searchBtn, gearBtn));
  const main = h('main', { id: 'main', tabindex: '-1' });
  const appEl = document.getElementById('app') || document.body.appendChild(h('div', { id: 'app' }));
  appEl.textContent = '';
  const tabbar = mkNav('tabbar', 'Main', true);
  appEl.append(bar, main, h('footer', { class: 'foot' }, sill(['spider', 'cactus', 'monstera']), h('p', null, 'Methods in Data Analytics · study guide. Progress is saved in this browser only.')), tabbar);
  document.body.append(dimEl, buzzEl, setBackdrop, setPanel);
  const skip = document.querySelector('.skip');
  if (skip) skip.addEventListener('click', e => { e.preventDefault(); main.focus(); });

  /* lens switching: analogy panels are toggled with CSS, so nothing is remounted. Keep the reader's anchor in place. */
  function anchorEl() {
    const cands = main.querySelectorAll('section, .q, .gl-item, .station-card');
    for (const el of cands) { const r = el.getBoundingClientRect(); if (r.bottom > 80) return el; }
    return null;
  }
  function keepScroll(change) {
    const a = anchorEl(); const before = a ? a.getBoundingClientRect().top : 0;
    change();
    if (a) { const after = a.getBoundingClientRect().top; if (after !== before) try { window.scrollBy(0, after - before); } catch (e) {} }
  }
  function setLensKeepScroll(l) { if (l !== SG.lens()) sfx('toggle'); keepScroll(() => SG.setLens(l)); }
  SG.onLens(() => { applyLensAttr(); drawLens(); });

  /* ---------------- small UI helpers ---------------- */
  function bar3(label, frac, text, cls) {
    const pct = Math.max(0, Math.min(1, frac || 0)) * 100;
    return h('div', { class: 'meter ' + (cls || '') },
      h('span', { class: 'meter-lab' }, label),
      h('span', { class: 'meter-track', role: 'img', 'aria-label': label + ': ' + text }, h('span', { class: 'meter-fill', style: { width: pct.toFixed(1) + '%' } })),
      h('span', { class: 'meter-val' }, text));
  }
  function errorBox(msg, err) { return h('div', { class: 'err-box', role: 'status' }, h('b', null, 'Something went wrong here. '), msg, err ? h('code', null, ' ' + (err.message || String(err))) : null); }
  function wrapTables(el) { el.querySelectorAll('table').forEach(t => { if (t.parentElement && t.parentElement.classList.contains('table-wrap')) return; const w = h('div', { class: 'table-wrap' }); t.parentNode.insertBefore(w, t); w.appendChild(t); }); return el; }
  function copyButton(getText, label) {
    label = label || 'Copy';
    const b = h('button', { type: 'button', class: 'sg-btn ghost copy-btn' }, label);
    let tm = null;
    b.addEventListener('click', () => {
      const done = (t, ok) => { clearTimeout(tm); b.textContent = t; b.classList.toggle('copied', !!ok); restartAnim(b, 'morph'); tm = setTimeout(() => { b.textContent = label; b.classList.remove('copied'); restartAnim(b, 'morph'); }, 1600); };
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) { done('Copy blocked: select manually'); return; }
        navigator.clipboard.writeText(getText()).then(() => done('Copied ✓', true), () => done('Copy blocked: select manually'));
      } catch (e) { done('Copy blocked: select manually'); }
    });
    return b;
  }
  /* ---------- formula cards: KaTeX when available, the authored HTML stays as fallback ---------- */
  let formulaIO = null;
  function enhanceFormulas(rootEl, opt) {
    if (!rootEl || !rootEl.querySelectorAll) return rootEl;
    const bare = !!(opt && opt.bare);   // bare: KaTeX only, no formula card / Copy LaTeX (slide recreations)
    const kx = window.katex && typeof window.katex.render === 'function' ? window.katex : null;
    rootEl.querySelectorAll('.formula, .tex[data-tex]').forEach(el => {
      if (el.dataset.fx) return; el.dataset.fx = '1';
      const tex = el.getAttribute('data-tex');
      const display = el.classList.contains('formula');
      if (tex && kx) {
        const fallback = el.innerHTML;
        try { kx.render(tex, el, { throwOnError: true, displayMode: display, output: 'htmlAndMathml', strict: 'ignore' }); el.classList.add('is-tex'); }
        catch (e) { el.innerHTML = fallback; console.warn('[app] KaTeX could not render', tex, e); }
      }
      if (!display || bare || el.closest('.formula-card, .qv-slide')) return;
      const inInteractive = !!el.closest('button, label, a, summary');
      const card = h('div', { class: 'formula-card' });
      el.parentNode.insertBefore(card, el);
      const label = el.getAttribute('data-label');
      const head = (label || (tex && !inInteractive)) ? h('div', { class: 'formula-head' }, label ? h('span', { class: 'formula-label' }, label) : h('span'), tex && !inInteractive ? copyButton(() => tex, 'Copy LaTeX') : null) : null;
      if (head) card.appendChild(head);
      card.appendChild(el);
      if (motion() && typeof IntersectionObserver !== 'undefined') {
        if (!formulaIO) formulaIO = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) { en.target.classList.add('lit'); formulaIO.unobserve(en.target); } }), { rootMargin: '0px 0px -12% 0px' });
        formulaIO.observe(card);
      }
    });
    return rootEl;
  }

  /* tiny R highlighter: escapes everything, wraps tokens in spans */
  const R_KW = /^(?:function|if|else|for|while|repeat|in|next|break|return|TRUE|FALSE|NULL|NA|NA_integer_|NA_real_|NA_character_|Inf|NaN|T|F)$/;
  const R_TOK = /(#[^\n]*)|("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')|(`[^`\n]*`)|(\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?L?\b|\.\d+\b)|(%[^%\n\s]*%|\|>|<<-|<-|->>|->|~)|(\$[A-Za-z_.][\w.]*)|([A-Za-z_.][\w.]*)(?=\s*\()|([A-Za-z_.][\w.]*)/g;
  function highlightR(src) {
    let out = '', last = 0, m;
    R_TOK.lastIndex = 0;
    while ((m = R_TOK.exec(src))) {
      out += SG.esc(src.slice(last, m.index)); last = R_TOK.lastIndex;
      const t = SG.esc(m[0]);
      let cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'v' : m[4] ? 'n' : m[5] ? 'o' : m[6] ? 'm' : m[7] ? (R_KW.test(m[7]) ? 'k' : 'f') : (R_KW.test(m[8]) ? 'k' : '');
      out += cls ? '<span class="tk-' + cls + '">' + t + '</span>' : t;
      if (m[0] === '') R_TOK.lastIndex++;
    }
    return out + SG.esc(src.slice(last));
  }
  function shuffle(a) { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
  function pctText(x) { return x == null ? '—' : Math.round(x) + '%'; }
  function setTitle(t) { document.title = (t ? t + ' · ' : '') + 'Data Analytics Study Guide'; }

  /* ================= QUIZ ENGINE ================= */
  let qCounter = 0;
  function answerText(q) {
    const opts = arr(q.options);
    switch (q.type) {
      case 'mc': return opts[q.answer] != null ? opts[q.answer] : String(q.answer);
      case 'multi': return arr(q.answer).map(i => opts[i]).filter(x => x != null).join(' · ') || 'none';
      case 'tf': return q.answer ? 'True' : 'False';
      case 'num': return SG.esc(String(q.answer)) + (q.tolerance ? ' (± ' + SG.esc(String(q.tolerance)) + ')' : '');
      case 'order': return '<ol>' + arr(q.items).map(s => '<li>' + s + '</li>').join('') + '</ol>';
      default: return '';
    }
  }
  /** strikePool(n, {holdAll}) — the "undo a wrong answer" budget of one quiz run.
     Questions register themselves; a wrong answer stays pending (not recorded) while strikes are left.
     settle(except) commits every pending answer (the user moved on). holdAll: checking a question does
     not settle the others (mock-exam review). */
  const STRIKES = 3;
  function strikePool(n, opt) {
    n = n == null ? STRIKES : n;
    let left = n;
    const meters = [], qs = new Set();
    const label = () => left + (left === 1 ? ' strike' : ' strikes') + ' left';
    const drawMeter = m => {
      m.textContent = '';
      for (let i = 0; i < n; i++) m.appendChild(h('span', { class: 'strike' + (i < left ? '' : ' used'), 'aria-hidden': 'true' }, '✕'));
      m.setAttribute('aria-label', label() + ' (undo a wrong answer)'); m.title = label();
      m.classList.toggle('empty', left === 0);
    };
    const pool = {
      total: n, holdAll: !!(opt && opt.holdAll), left: () => left, label,
      add(q) { qs.add(q); },
      settle(except) { qs.forEach(q => { if (q !== except) q.commit(); }); },
      use() {
        if (left <= 0) return false;
        left--; meters.forEach(drawMeter);
        if (left === 0) pool.settle();
        return true;
      },
      meter(cls) { const m = h('span', { class: 'strikes' + (cls ? ' ' + cls : ''), role: 'img' }); drawMeter(m); meters.push(m); return m; }
    };
    return pool;
  }
  const UNDO_LINES = ['Rewind! Take another look.', 'Strike used. Read it once more, then go again.', 'Second chance. Slow down on this one.'];

  /* ---------- visual quiz media (v7): slide recreation, figure mount, R code + console output ----------
     Optional on any quiz question and on section `check`s (see CONTRACT.md "v7 visual quiz questions").
     quizMedia(q, {mode, qid}) -> null | {el, lab, start(), remount(), answered(bool), destroy()} */
  const hasVisual = q => !!(q && ((typeof q.code === 'string' && q.code.trim()) || typeof q.figure === 'function' || (q.slide && typeof q.slide === 'object')));
  function quizMedia(q, o) {
    if (!hasVisual(q)) return null;
    const wrap = h('div', { class: 'qv-media' });
    let alive = true;
    // 1. slide recreation (16:9 card; KaTeX rendered bare, without formula cards)
    if (q.slide && typeof q.slide === 'object') {
      const s = q.slide;
      const body = h('div', { class: 'qv-slide-body', html: String(s.html || '') });
      enhanceFormulas(body, { bare: true });
      wrap.appendChild(h('figure', { class: 'qv-slide', role: 'group', 'aria-label': 'Slide recreation: ' + stripTags(s.title || '') + (s.ref ? ' (' + stripTags(s.ref) + ')' : '') },
        h('div', { class: 'qv-slide-frame' },
          h('div', { class: 'qv-slide-bar', html: String(s.title || '') }),
          body,
          h('figcaption', { class: 'qv-slide-foot' }, s.ref ? 'Recreated from ' + String(s.ref) : 'Slide recreation'))));
    }
    // 2. figure: mounted exactly like a section viz, mount(el, SG) -> optional cleanup
    let fig = null;
    if (typeof q.figure === 'function') {
      const capHtml = q.figureCaption ? String(q.figureCaption) : '';
      const capText = stripTags(capHtml);
      const mountEl = h('div', { class: 'qv-fig-mount' });
      wrap.appendChild(h('figure', { class: 'qv-fig' }, mountEl, capHtml ? html('figcaption', 'qv-fig-cap', capHtml) : null));
      let cleanup = null, tok = 0;
      const unmount = () => { const c = cleanup; cleanup = null; if (c) { try { c(); } catch (e) { console.error('[app] quiz figure cleanup failed', e); } } };
      const a11y = () => {
        if (mountEl.hasAttribute('aria-label')) return;   // the figure labelled itself
        const interactive = mountEl.querySelector('input, button, select, textarea, a[href], [tabindex]:not([tabindex="-1"])');
        const ownImg = [...mountEl.querySelectorAll('[role=img][aria-label]')].some(n => n.getAttribute('aria-label') !== 'interactive figure');
        mountEl.setAttribute('role', interactive || ownImg ? 'group' : 'img');
        mountEl.setAttribute('aria-label', capText || 'Figure for this question');
      };
      const mountNow = () => {
        if (!alive) return;
        unmount();
        mountEl.textContent = ''; mountEl.removeAttribute('role'); mountEl.removeAttribute('aria-label');
        stats.figMounted++;
        try {
          SG._current = (o.qid || 'quiz') + '/figure';
          const c = q.figure(mountEl, SG);
          cleanup = typeof c === 'function' ? c : (c && typeof c.destroy === 'function') ? () => c.destroy() : null;
        } catch (e) {
          stats.figErrors++;
          console.error('[quiz figure] ' + (o.qid || '') + ' failed:', e);
          mountEl.textContent = '';
          mountEl.appendChild(errorBox('This figure could not be drawn.', e));
        } finally { SG._current = null; }
        a11y();
      };
      // mount once the question is in the document (sizes are known), at most once per frame
      const schedule = () => {
        if (!alive) return;
        const my = ++tok; let tries = 0;
        const tick = () => { if (!alive || my !== tok) return; if (mountEl.isConnected || ++tries > 120) mountNow(); else raf(tick); };
        raf(tick);
      };
      // lens change: remount after the figure's own listeners ran; a question that left the page is destroyed
      const offLens = SG.onLens(() => setTimeout(() => { if (!alive) return; if (!wrap.isConnected) { api.destroy(); return; } schedule(); }, 0));
      fig = { schedule, destroy() { tok++; unmount(); offLens(); } };
    }
    // 3. R code (highlighted, line numbers when > 3 lines) + 4. console output
    let lab = null, labBtn = null, labHost = null, labOpen = null;
    const closeLab = () => {
      if (labOpen) { try { if (labOpen.destroy) labOpen.destroy(); } catch (e) { console.warn('[app] R Lab destroy failed', e); } }
      labOpen = null;
      if (labHost) { labHost.textContent = ''; labHost.hidden = true; }
      if (labBtn) { labBtn.textContent = 'Open in R Lab'; labBtn.setAttribute('aria-expanded', 'false'); }
    };
    if (typeof q.code === 'string' && q.code.trim()) {
      const src = q.code.replace(/^\n+|\s+$/g, '');
      const n = src.split('\n').length;
      const tools = h('span', { class: 'qv-code-tools' });
      const scroller = h('div', { class: 'qv-code-scroll', tabindex: '0', role: 'region', 'aria-label': 'R code, ' + n + (n === 1 ? ' line' : ' lines') },
        n > 3 ? h('pre', { class: 'qv-gut', 'aria-hidden': 'true' }, Array.from({ length: n }, (_, i) => i + 1).join('\n')) : null,
        h('pre', { class: 'qv-pre' }, h('code', { class: 'lang-r', html: highlightR(src) })));
      wrap.appendChild(h('div', { class: 'code qv-code' + (n > 3 ? ' has-gut' : '') }, h('div', { class: 'code-head' }, h('span', { class: 'code-cap' }, q.codeCaption ? String(q.codeCaption) : 'R'), tools), scroller));
      if (SG.rlab && typeof SG.rlab.mount === 'function') {
        // available once the question is answered, so running the code cannot give the answer away
        labBtn = h('button', { type: 'button', class: 'sg-btn ghost qv-lab-btn', disabled: true, 'aria-expanded': 'false', title: 'Answer first, then run and tweak this code in the R Lab' }, 'Open in R Lab');
        labHost = h('div', { class: 'qv-lab', hidden: true });
        labBtn.addEventListener('click', () => {
          if (labOpen) { closeLab(); return; }
          labHost.hidden = false; labBtn.textContent = 'Close R Lab'; labBtn.setAttribute('aria-expanded', 'true'); sfx('open');
          try {
            labOpen = SG.rlab.mount(labHost, { freePlay: false, compact: true, exercises: [{ id: '__free', title: 'Code from this question', hints: [], solution: '',
              prompt: '<p>The code from the question, loaded into the R Lab. Run it (Ctrl+Enter), change it, break it. Nothing is checked here.</p>', starter: src + '\n' }] }) || {};
          } catch (e) { console.warn('[app] R Lab could not start', e); labHost.appendChild(errorBox('The R Lab could not start. Use Copy instead.', e)); }
        });
        tools.appendChild(labBtn);
        lab = labHost;
      }
      tools.appendChild(copyButton(() => src));
    }
    if (typeof q.output === 'string' && q.output.trim()) {
      wrap.appendChild(h('div', { class: 'qv-out' }, h('div', { class: 'qv-out-head', 'aria-hidden': 'true' }, 'Console'),
        h('pre', { class: 'qv-out-pre', tabindex: '0', role: 'region', 'aria-label': 'R console output' }, q.output.replace(/^\n+|\s+$/g, ''))));
    }
    const api = {
      el: wrap, lab,
      start() { if (fig) fig.schedule(); },
      remount() { if (fig) fig.schedule(); },
      answered(on) { if (labBtn) { labBtn.disabled = !on; labBtn.title = on ? 'Run and tweak this code in the R Lab' : 'Answer first, then run and tweak this code in the R Lab'; if (!on) closeLab(); } },
      destroy() { if (!alive) return; alive = false; if (fig) fig.destroy(); closeLab(); }
    };
    return api;
  }

  /** makeQuestion(q, qid, {mode:'practice'|'exam', num, modTitle, strikes, onChecked(ok), onCommit(ok), onChange()})
     onChecked fires when the user checks (feedback shown); onCommit when the answer becomes final (recorded). */
  function makeQuestion(q, qid, o) {
    o = o || {};
    const id = 'q' + (++qCounter);
    const el = h('div', { class: 'q win', id: 'qq-' + id, 'data-qid': qid });
    const type = q.type;
    const head = h('div', { class: 'q-head win-bar' }, h('span', { class: 'win-close', 'aria-hidden': 'true' }), h('span', { class: 'q-num win-title' }, o.label ? o.label : (o.num ? 'Question ' + o.num : 'Question') + (o.modTitle ? ' · ' + o.modTitle : '')),
      h('span', { class: 'q-type win-extra' }, { mc: 'Pick one', multi: 'Select all that apply', tf: 'True or false', num: 'Calculate', order: 'Put in order' }[type] || ''));
    const text = html('div', 'q-text', q.q);
    const body = h('div', { class: 'q-body' });
    const fb = h('div', { class: 'q-fb', 'aria-live': 'polite' });
    const media = quizMedia(q, { mode: o.mode, qid });
    let getVal, grade, lock, answered, unlock = () => {}, focusFirst = () => {};
    const qtag = h('fieldset', { class: 'q-set' }, h('legend', { class: 'vh' }, stripTags(q.q).slice(0, 120)));
    if (type === 'mc' || type === 'tf' || type === 'multi') {
      const opts = type === 'tf' ? ['True', 'False'] : arr(q.options);
      const inputs = opts.map((opt, i) => {
        const inp = h('input', { type: type === 'multi' ? 'checkbox' : 'radio', name: id, value: String(i), id: id + '-' + i });
        qtag.appendChild(h('label', { class: 'opt', for: id + '-' + i }, inp, h('span', { class: 'opt-text', html: String(opt) })));
        return inp;
      });
      body.appendChild(qtag);
      getVal = () => inputs.map((x, i) => (x.checked ? i : -1)).filter(i => i >= 0);
      answered = () => getVal().length > 0;
      grade = () => {
        const v = getVal();
        if (type === 'mc') return v.length === 1 && v[0] === q.answer;
        if (type === 'tf') return v.length === 1 && (v[0] === 0) === !!q.answer;
        const want = arr(q.answer).slice().sort().join(',');
        return v.slice().sort().join(',') === want;
      };
      lock = () => {
        inputs.forEach((x, i) => {
          x.disabled = true; const lab = x.parentElement;
          const correct = type === 'tf' ? ((i === 0) === !!q.answer) : type === 'mc' ? i === q.answer : arr(q.answer).includes(i);
          if (correct) lab.classList.add('is-right'); else if (x.checked) lab.classList.add('is-wrong');
        });
      };
      unlock = () => inputs.forEach(x => { x.disabled = false; x.checked = false; x.parentElement.classList.remove('is-right', 'is-wrong'); });
      focusFirst = () => { if (inputs[0]) inputs[0].focus(); };
    } else if (type === 'num') {
      const inp = h('input', { type: 'text', inputmode: 'decimal', class: 'num-in', id: id + '-n', autocomplete: 'off' });
      qtag.appendChild(h('label', { class: 'num-lab', for: id + '-n' }, h('span', null, 'Your answer'), inp));
      body.appendChild(qtag);
      const parse = () => { const s = inp.value.trim().replace(/\s/g, '').replace(',', '.'); return s === '' ? NaN : Number(s); };
      getVal = parse; answered = () => Number.isFinite(parse());
      grade = () => { const v = parse(); const ans = Number(q.answer); const tol = q.tolerance != null ? Number(q.tolerance) : Math.max(1e-9, Math.abs(ans) * 0.005); return Number.isFinite(v) && Math.abs(v - ans) <= tol + 1e-12; };
      lock = () => { inp.disabled = true; inp.classList.add(grade() ? 'is-right' : 'is-wrong'); };
      unlock = () => { inp.disabled = false; inp.classList.remove('is-right', 'is-wrong'); };
      focusFirst = () => { inp.focus(); try { inp.select(); } catch (e) {} };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && checkBtn) { e.preventDefault(); checkBtn.click(); } });
    } else if (type === 'order') {
      const items = arr(q.items);
      let order = shuffle(items.map((_, i) => i));
      if (order.length > 1 && order.every((v, i) => v === i)) { [order[0], order[1]] = [order[1], order[0]]; }
      const list = h('ol', { class: 'order-list' });
      let locked = false;
      const draw = focusInfo => {
        list.textContent = '';
        order.forEach((ix, pos) => {
          const up = h('button', { type: 'button', class: 'ord-btn', 'aria-label': 'Move up: ' + stripTags(items[ix]), disabled: pos === 0 || locked }, '↑');
          const dn = h('button', { type: 'button', class: 'ord-btn', 'aria-label': 'Move down: ' + stripTags(items[ix]), disabled: pos === order.length - 1 || locked }, '↓');
          up.addEventListener('click', () => move(pos, -1, 'up')); dn.addEventListener('click', () => move(pos, 1, 'dn'));
          const li = h('li', { class: 'ord-item' }, h('span', { class: 'ord-text', html: String(items[ix]) }), h('span', { class: 'ord-ctl' }, up, dn));
          if (locked) li.classList.add(ix === pos ? 'is-right' : 'is-wrong');
          list.appendChild(li);
          if (focusInfo && focusInfo.pos === pos) { const b = focusInfo.dir === 'up' ? (pos === 0 ? dn : up) : (pos === order.length - 1 ? up : dn); setTimeout(() => b.focus(), 0); }
        });
      };
      const move = (pos, d, dir) => { const t = pos + d; if (t < 0 || t >= order.length) return; [order[pos], order[t]] = [order[t], order[pos]]; touched = true; draw({ pos: t, dir }); };
      let touched = false;
      draw(); body.appendChild(list);
      getVal = () => order.slice(); answered = () => true;
      grade = () => order.every((v, i) => v === i);
      lock = () => { locked = true; draw(); };
      unlock = () => { locked = false; draw(); };
      focusFirst = () => { const b = list.querySelector('.ord-btn:not([disabled])'); if (b) b.focus(); };
      el._orderMove = move; el._orderTouched = () => touched;
    } else {
      body.appendChild(h('p', { class: 'muted' }, 'Unknown question type: ' + String(type)));
      getVal = () => null; answered = () => false; grade = () => false; lock = () => {};
    }
    let result = null;
    function showFeedback(ok) {
      fb.textContent = '';
      fb.className = 'q-fb ' + (ok ? 'good' : 'bad');
      fb.append(h('p', { class: 'fb-verdict' }, h('span', { class: 'fb-ico', 'aria-hidden': 'true' }, ok ? '✓' : '✕'), ok ? 'Correct.' : 'Not quite.'));
      if (!ok) fb.append(h('div', { class: 'fb-answer' }, h('b', null, 'Answer: '), h('span', { html: answerText(q) })));
      if (q.explain) fb.append(html('div', 'fb-explain', q.explain));
      const lens = q.lens || {};
      if (lens.food) fb.append(h('div', { class: 'fb-lens lz lz-food' }, h('b', null, 'Kitchen hint: '), h('span', { html: lens.food })));
      if (lens.football) fb.append(h('div', { class: 'fb-lens lz lz-football' }, h('b', null, 'Gridiron hint: '), h('span', { html: lens.football })));
      if (lens.moto) fb.append(h('div', { class: 'fb-lens lz lz-moto' }, h('b', null, 'Workshop hint: '), h('span', { html: lens.moto })));
      enhanceFormulas(fb);
    }
    /* strikes: a wrong answer stays pending (unrecorded) while the run has strikes left; commit() makes it final */
    const pool = o.strikes || null;
    let committed = false, undoRow = null;
    const changed = () => { if (o.onChange) o.onChange(api); };
    function commit() {
      if (result === null || committed) return;
      committed = true;
      if (undoRow) { undoRow.remove(); undoRow = null; }
      recordQuestion(qid, result);
      if (o.onCommit) o.onCommit(result);
      changed();
    }
    function showUndo() {
      const btn = h('button', { type: 'button', class: 'sg-btn undo-btn' }, h('span', { class: 'undo-ico', 'aria-hidden': 'true' }, '↶'), 'Undo (uses 1 strike)');
      btn.addEventListener('click', undo);
      undoRow = h('div', { class: 'q-undo' }, btn, pool.meter('strikes-sm'), h('span', { class: 'undo-note muted' }, 'Take it back and answer again. It will not count.'));
      fb.appendChild(undoRow);
    }
    function undo() {
      if (result !== false || committed || !pool || pool.left() <= 0) return;
      result = null;
      if (!pool.use()) return;
      if (undoRow) { undoRow.remove(); undoRow = null; }
      unlock(); fb.textContent = ''; fb.className = 'q-fb';
      if (media) { media.answered(false); media.remount(); }
      el.classList.remove('done', 'ok', 'ko', 'shake', 'pop');
      addCheck();
      sfx('flip'); restartAnim(el, 'rewind');
      mascot(M => M.say(UNDO_LINES[Math.floor(Math.random() * UNDO_LINES.length)], { mood: 'thinking', duration: 2600 }));
      changed();
      setTimeout(focusFirst, 0);
    }
    /** finalize(silent, noUndo): grade + lock + feedback. noUndo = the user moved on, so the answer is final now. */
    function finalize(silent, noUndo) {
      if (result !== null) { if (noUndo) commit(); return result; }
      if (!silent && pool && !pool.holdAll) pool.settle(api);
      result = !!grade(); lock(); showFeedback(result); el.classList.add('done', result ? 'ok' : 'ko');
      if (media) media.answered(true);
      if (checkBtn) { checkBtn.remove(); checkBtn = null; }
      actions.textContent = '';
      if (!silent) {
        restartAnim(el, result ? 'pop' : 'shake'); sfx(result ? 'correct' : 'wrong');
        if (result) { const v = fb.querySelector('.fb-verdict'); if (v) burst(v); }
      }
      if (result || noUndo || !pool) commit();
      else if (pool.left() > 0) showUndo();
      else { fb.appendChild(h('p', { class: 'q-undo-none muted' }, pool.meter('strikes-sm'), ' No strikes left, so this answer counts.')); commit(); }
      if (!silent && o.onChecked) o.onChecked(result);
      changed();
      return result;
    }
    let checkBtn = null;
    const actions = h('div', { class: 'q-actions' });
    function addCheck() {
      checkBtn = h('button', { type: 'button', class: 'sg-btn primary' }, 'Check');
      const hint = h('span', { class: 'q-hint muted', 'aria-live': 'polite' });
      checkBtn.addEventListener('click', () => { if (!answered()) { hint.textContent = type === 'num' ? 'Type a number first (comma or dot both work).' : 'Choose an answer first.'; return; } hint.textContent = ''; finalize(false); });
      actions.textContent = '';
      actions.append(checkBtn, hint);
    }
    if (o.mode !== 'exam') addCheck();
    if (media) {
      el.classList.add('qv-has-media');
      el.append(head, h('div', { class: 'win-body' }, media.el, h('div', { class: 'qv-side' }, text, body, actions), media.lab, fb));
      media.start();
      onCleanup(media.destroy);
    } else el.append(head, h('div', { class: 'win-body' }, text, body, actions, fb));
    const api = { el, q, qid, finalize, commit, undo, destroy() { if (media) media.destroy(); }, answered: () => answered(), get result() { return result; }, get committed() { return committed; }, get pending() { return result === false && !committed; } };
    if (pool) pool.add(api);
    return api;
  }

  /** quizList(container, items[{q,qid,mod}], {mode, showMod, onSubmit(), onFinish(results, pct)})
     Each call is one quiz run with its own 3 strikes. Practice: a pending wrong answer becomes final when the
     user checks another question, finishes, or leaves. Exam: Submit opens a review where strikes can undo wrong
     answers; the score is recorded (onFinish) once every answer is final or the user locks it in.
     Returns {finish, settle, questions}. */
  function quizList(container, items, o) {
    const exam = o.mode === 'exam';
    const pool = strikePool(STRIKES, { holdAll: exam });
    const status = h('p', { class: 'quiz-status muted', 'aria-live': 'polite' });
    const statusRow = h('div', { class: 'quiz-statusrow' }, status, h('span', { class: 'strikes-wrap' }, h('span', { class: 'strikes-lab muted', 'aria-hidden': 'true' }, 'Strikes'), pool.meter()));
    const summary = h('div', { class: 'quiz-summary' });
    const list = h('div', { class: 'q-list' });
    let submitted = false, finished = false, firstDraw = true, busy = false;
    const qs = items.map((it, i) => {
      try {
        return makeQuestion(it.q, it.qid, { mode: o.mode, num: i + 1, strikes: pool, modTitle: o.showMod ? (it.mod.short || it.mod.title) : '', onChange: () => changed() });
      } catch (e) { console.error('[app] question render failed', it.qid, e); return null; }
    });
    const live = qs.map((qq, i) => ({ qq, it: items[i] })).filter(x => x.qq);
    live.forEach(x => list.appendChild(x.qq.el));
    enhanceFormulas(list);
    const upd = () => {
      if (exam && !submitted) { status.textContent = live.filter(x => x.qq.answered()).length + ' of ' + live.length + ' answered'; return; }
      const done = live.filter(x => x.qq.result !== null), right = done.filter(x => x.qq.result === true).length;
      const open = live.length - done.length, pend = live.filter(x => x.qq.pending).length;
      status.textContent = exam
        ? (finished ? 'Submitted · ' + right + ' of ' + live.length + ' correct' : 'Review · ' + right + ' of ' + live.length + ' correct' + (open ? ' · ' + open + ' to re-answer' : '') + (pend ? ' · ' + pend + ' can be undone' : ''))
        : done.length + ' of ' + live.length + ' checked · ' + right + ' correct';
    };
    upd();
    if (exam) list.addEventListener('change', upd);
    const finishBtn = h('button', { type: 'button', class: 'sg-btn primary' }, exam ? 'Submit exam' : 'Finish & score');
    const lockBtn = h('button', { type: 'button', class: 'sg-btn primary lock-btn' }, 'Lock in final score');
    const resultsNow = () => live.map(x => ({ item: x.it, ok: x.qq.result === true, el: x.qq.el }));
    function drawSummary() {
      const results = resultsNow();
      const ok = results.filter(r => r.ok).length;
      const pct = results.length ? (ok / results.length) * 100 : 0;
      summary.textContent = '';
      const final = Math.round(pct);
      const big = h('span', { class: 'score-big' }, final + '%');
      summary.append(h('div', { class: 'score-line' }, ring(pct / 100, 76, null, 'score-ring' + (final === 100 && finished ? ' perfect' : '')), h('div', { class: 'score-txt' }, big, h('span', null, ok + ' of ' + results.length + ' correct' + (finished ? '' : ' so far')))));
      if (!finished) {
        const pend = live.filter(x => x.qq.pending).length, open = live.filter(x => x.qq.result === null).length;
        summary.append(h('div', { class: 'review-note' }, pool.meter(),
          h('p', null, h('b', null, 'Not final yet. '), 'You have ' + pool.label() + '. ' + (pend ? 'Use "Undo" on a wrong answer below to answer it again; it will not count. ' : '') + (open ? open + (open === 1 ? ' question is' : ' questions are') + ' waiting for a new answer. ' : '') + 'Lock in when you are done.'),
          lockBtn));
      }
      if (firstDraw && motion() && final > 0) {
        const t0 = Date.now(); big.textContent = '0%';
        const tick = () => { const k = Math.min(1, (Date.now() - t0) / 900); big.textContent = Math.round(final * (1 - Math.pow(1 - k, 3))) + '%'; if (k < 1) raf(tick); };
        raf(tick);
      }
      firstDraw = false;
      enhanceFormulas(summary);
      const byMod = new Map();
      results.forEach(r => { const k = r.item.mod.id; const e = byMod.get(k) || { mod: r.item.mod, ok: 0, n: 0 }; e.n++; if (r.ok) e.ok++; byMod.set(k, e); });
      if (byMod.size > 1) summary.append(h('h3', null, 'By module'), h('div', { class: 'meters' }, [...byMod.values()].map(e => bar3(e.mod.short || e.mod.title, e.ok / e.n, e.ok + '/' + e.n))));
      const missed = results.filter(r => !r.ok);
      if (missed.length) {
        summary.append(h('h3', null, finished ? 'Review what you missed' : 'Not right (yet)'));
        summary.append(h('ol', { class: 'missed' }, missed.map(r => h('li', null,
          h('div', { class: 'missed-q', html: r.item.q.q }),
          h('div', { class: 'missed-a' }, h('b', null, 'Answer: '), h('span', { html: answerText(r.item.q) })),
          r.item.q.explain ? html('div', 'missed-x muted', r.item.q.explain) : null,
          h('a', { href: '#' + r.el.id, class: 'jump', onclick: e => { e.preventDefault(); r.el.scrollIntoView({ block: 'start' }); } }, 'Jump to question')))));
      } else summary.append(h('p', null, 'Clean sheet. Every question right.'));
      summary.hidden = false;
      return { results, pct };
    }
    /** every answer is final: record the score once */
    function complete() {
      if (finished) return; finished = true;
      live.forEach(x => x.qq.finalize(true, true));
      const { results, pct } = drawSummary();
      upd();
      if (Math.round(pct) === 100 && results.length >= 3) { setTimeout(confetti, 250); sfx('perfect'); }
      if (o.onFinish) o.onFinish(results, pct);
    }
    function changed() {
      if (busy) return;
      upd();
      if (!submitted || finished) return;
      // exam review: auto-lock when nothing is left to undo or re-answer
      if (live.every(x => x.qq.committed)) complete();
      else drawSummary();
    }
    function finish() {
      if (submitted) return; submitted = true;
      finishBtn.remove();
      if (o.onSubmit) o.onSubmit();
      if (exam) {
        busy = true; live.forEach(x => x.qq.finalize(true, false)); busy = false;
        if (live.every(x => x.qq.committed)) complete();
        else { drawSummary(); upd(); }
      } else complete();
      try { summary.scrollIntoView({ block: 'start' }); } catch (e) {}
    }
    /** the user moved on (left the page or started another run): make every answer final */
    function settle() { if (submitted) complete(); else pool.settle(); }
    finishBtn.addEventListener('click', finish);
    lockBtn.addEventListener('click', () => { complete(); try { summary.scrollIntoView({ block: 'start' }); } catch (e) {} });
    summary.hidden = true;
    container.append(statusRow, summary, list, h('div', { class: 'quiz-foot' }, finishBtn));
    onCleanup(settle);
    /** the run is being replaced on the same page: release figure mounts / R Labs */
    function destroy() { live.forEach(x => x.qq.destroy()); }
    return { finish, settle, destroy, questions: live.map(x => x.qq), strikes: pool };
  }
  function moduleItems(m) { return arr(m.quiz).map((q, i) => (q && q.type ? { q, qid: m.id + ':q' + i, mod: m } : null)).filter(Boolean); }

  /* ================= HOME ================= */
  function journey(container, list, animate) {
    const w = container.clientWidth || 900;
    const narrow = w < 760;
    const N = list.length;
    let W, H, pts = [];
    if (!N) return h('p', { class: 'muted' }, 'No modules loaded yet.');
    if (!narrow) {
      const per = Math.min(5, N), rows = Math.ceil(N / per), rowH = 170;
      W = 1000; H = rows * rowH + 10;
      list.forEach((m, i) => { const r = Math.floor(i / per); let c = i % per; if (r % 2) c = per - 1 - c; pts.push({ x: per === 1 ? W / 2 : 100 + c * (W - 200) / (per - 1), y: 62 + r * rowH, m }); });
    } else {
      const step = 86; W = 360; H = N * step + 16;
      list.forEach((m, i) => pts.push({ x: i % 2 ? 76 : 44, y: 42 + i * step, m }));
    }
    let d = 'M' + pts[0].x + ' ' + pts[0].y;
    for (let i = 1; i < N; i++) {
      const a = pts[i - 1], b = pts[i];
      if (narrow) d += ` C${a.x} ${a.y + 43} ${b.x} ${b.y - 43} ${b.x} ${b.y}`;
      else if (a.y === b.y) d += ` L${b.x} ${b.y}`;
      else { const dir = a.x > W / 2 ? 1 : -1, k = 110; d += ` C${a.x + dir * k} ${a.y} ${b.x + dir * k} ${b.y} ${b.x} ${b.y}`; }
    }
    const here = store.last && store.last.mod;
    const firstOpen = list.find(m => { const st = secStats(m); return !st.total || st.n < st.total; });
    const nextId = here && modById(here) ? here : firstOpen ? firstOpen.id : null;
    const s = svg('svg', { class: 'journey' + (narrow ? ' narrow' : '') + (animate ? ' animate' : ''), viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Course map: ' + list.map(m => m.title).join(', then ') });
    s.appendChild(svg('path', { d, class: 'road' }));
    s.appendChild(svg('path', { d, class: 'route', pathLength: '1' }));
    pts.forEach((p, i) => {
      const m = p.m, st = secStats(m), qs = quizStats(m), cs = cardStats(m);
      const isHere = m.id === here, done = st.total && st.n === st.total;
      const label = (m.short || m.title || m.id).slice(0, 18);
      const sub = st.n + '/' + st.total + ' read' + (qs ? ' · quiz ' + Math.round(qs.best) + '%' : '');
      const a = svg('a', { href: '#m-' + m.id, 'data-m': m.id, class: 'station' + (isHere ? ' here' : '') + (done ? ' done' : '') + (m.id === nextId ? ' next' : ''), 'aria-label': `${m.title}: ${st.n} of ${st.total} sections read${qs ? ', quiz best ' + Math.round(qs.best) + '%' : ''}, ${cs.mastered} of ${cs.total} cards mastered` });
      const r = narrow ? 17 : 24;
      a.style.setProperty('--i', String(i));
      a._pt = { x: p.x / W, y: p.y / H, r };
      if (m.id === nextId) a.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 6, class: 'st-pulse' }));
      a.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 8, class: 'st-halo' }));
      a.appendChild(svg('circle', { cx: p.x, cy: p.y, r, class: 'st-dot' }));
      a.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 4, class: 'st-ring-bg' }));
      a.appendChild(svg('circle', { cx: p.x, cy: p.y, r: r + 4, class: 'st-ring', pathLength: '100', 'stroke-dasharray': (st.frac * 100).toFixed(1) + ' 100', transform: `rotate(-90 ${p.x} ${p.y})` }));
      if (done) a.appendChild(svg('path', { d: `M${p.x - r * 0.4} ${p.y} l${r * 0.3} ${r * 0.3} l${r * 0.55} ${-r * 0.6}`, class: 'st-check' }));
      else if (m.isExam) a.appendChild(svg('path', { d: `M${p.x - r * 0.3} ${p.y + r * 0.45} v${-r * 0.95} h${r * 0.7} l${-r * 0.15} ${r * 0.22} l${r * 0.15} ${r * 0.22} h${-r * 0.7}`, class: 'st-flag' }));
      if (narrow) {
        a.appendChild(svg('text', { x: 120, y: p.y - 3, class: 'st-label' }, label));
        a.appendChild(svg('text', { x: 120, y: p.y + 16, class: 'st-sub' }, (isHere ? 'here · ' : '') + sub));
      } else {
        a.appendChild(svg('text', { x: p.x, y: p.y + r + 30, 'text-anchor': 'middle', class: 'st-label' }, label));
        a.appendChild(svg('text', { x: p.x, y: p.y + r + 52, 'text-anchor': 'middle', class: 'st-sub' }, (isHere ? 'you are here · ' : '') + sub));
      }
      a.appendChild(svg('title', null, m.title));
      s.appendChild(a);
    });
    return s;
  }
  function renderHome() {
    setTitle('');
    const list = mods();
    const wrap = h('div', { class: 'home' });
    const mapBox = h('div', { class: 'map-box' });
    const intro = h('div', { class: 'home-intro' },
      h('h1', null, 'Your route through the course'),
      h('p', { class: 'lede' }, (list.length === 10 ? 'Ten' : String(list.length)) + ' stops from your first line of R to the exam. Short steps, one idea at a time.'));
    const mapPanel = h('section', { class: 'panel win map-panel', 'aria-label': 'Course map' }, winBar('Course map'), h('div', { class: 'win-body' }, intro, sill(['monstera', 'spider', 'rubber', 'cactus']), mapBox));
    let lastNarrow = null;
    const drawMap = animate => {
      const narrow = (mapBox.clientWidth || 900) < 760; if (narrow === lastNarrow && !animate) return; lastNarrow = narrow;
      mapBox.textContent = '';
      const j = journey(mapBox, list, animate); mapBox.appendChild(j);
      if (narrow || !j.querySelectorAll) return;
      // hover / focus preview card
      const peek = h('div', { class: 'map-peek', 'aria-hidden': 'true' });
      mapBox.appendChild(peek);
      const showPeek = a => {
        const m = modById(a.getAttribute('data-m')); if (!m || !a._pt) return;
        const st = secStats(m), qs = quizStats(m), cs = cardStats(m);
        peek.textContent = '';
        peek.append(h('p', { class: 'pk-lec' }, m.lecture || ''), h('p', { class: 'pk-title' }, m.title || m.id),
          m.summary ? h('p', { class: 'pk-sum' }, (s => (s.length > 150 ? s.slice(0, 148) + '…' : s))(stripTags(m.summary))) : null,
          h('p', { class: 'pk-stats' }, st.n + '/' + st.total + ' read · quiz ' + pctText(qs ? qs.best : null) + ' · ' + cs.mastered + '/' + cs.total + ' cards'));
        const bw = mapBox.clientWidth || 900, jw = j.clientWidth || bw, jh = j.getBoundingClientRect().height || jw * 0.4;
        const pw = Math.min(280, bw - 16);
        let x = a._pt.x * jw - pw / 2; x = Math.max(4, Math.min(bw - pw - 4, x));
        const y = a._pt.y * jh;
        const below = y < jh / 2;
        peek.style.width = pw + 'px';
        peek.classList.toggle('below', below);
        const ph = peek.offsetHeight || 120;
        peek.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(below ? y + (a._pt.r + 58) * jw / 1000 : y - (a._pt.r + 14) * jw / 1000 - ph) + 'px)';
        peek.classList.add('on');
      };
      const hide = () => peek.classList.remove('on');
      j.querySelectorAll('.station').forEach(a => {
        a.addEventListener('pointerenter', () => showPeek(a)); a.addEventListener('pointerleave', hide);
        a.addEventListener('focus', () => showPeek(a)); a.addEventListener('blur', hide);
      });
    };
    // side panels
    let dueAll = 0, newAll = 0;
    list.forEach(m => { const c = cardStats(m); dueAll += c.due; newAll += c.fresh; });
    const last = store.last && modById(store.last.mod) ? store.last : null;
    const firstMod = list[0];
    const review = h('section', { class: 'panel win review' }, winBar('Review'), h('div', { class: 'win-body' },
      h('h2', null, "Today's review"),
      h('p', { class: 'big-count' }, h('span', { class: 'num' }, String(dueAll)), h('span', null, dueAll === 1 ? ' card due' : ' cards due')),
      streak.current > 1 ? h('p', { class: 'streak' }, h('b', null, 'Day ' + streak.current), ' of your study streak') : null,
      h('p', { class: 'muted' }, newAll + ' new cards waiting.'),
      h('a', { class: 'sg-btn primary', href: '#cards' }, dueAll ? 'Review due cards' : 'Study new cards')));
    const cont = h('section', { class: 'panel win continue' }, winBar('Continue'), h('div', { class: 'win-body' },
      h('h2', null, last ? 'Continue where you left off' : 'Start here'),
      last ? h('p', null, h('a', { class: 'cont-link', href: '#' + last.hash }, last.label || 'Back to your last stop'))
        : firstMod ? h('p', null, h('a', { class: 'cont-link', href: '#m-' + firstMod.id }, firstMod.title)) : h('p', { class: 'muted' }, 'No modules loaded.'),
      h('p', { class: 'muted' }, 'Or try a ', h('a', { href: '#quiz' }, 'mixed quiz'), '.')));
    let picked = false; try { picked = !!localStorage.getItem('sg.skinPicked'); } catch (e) { picked = true; }
    let lookCard = null;
    if (!picked) {
      const tile = k => {
        const b = h('button', { type: 'button', class: 'look-tile look-' + k, 'aria-pressed': String(skin === k), onclick: () => { setSkin(k); } },
          h('span', { class: 'look-swatch', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), k === 'gdr' ? plant('spider', 40) : k === 'ddr' ? h('b', { class: 'look-arrows' }, '◀ ▼ ▲ ▶') : h('b', { class: 'look-min' }, 'Aa')),
          h('span', { class: 'look-name' }, SKIN_LABEL[k]),
          h('span', { class: 'look-sub' }, SKIN_SUB[k]));
        return b;
      };
      const tiles = SKINS.map(tile);
      const off = v => tiles.forEach((t, i) => t.setAttribute('aria-pressed', String(SKINS[i] === v)));
      skinListeners.push(off); onCleanup(() => { const i = skinListeners.indexOf(off); if (i >= 0) skinListeners.splice(i, 1); });
      lookCard = h('section', { class: 'panel win look-card', 'aria-label': 'Pick your look' }, winBar('Pick your look'), h('div', { class: 'win-body' },
        h('p', { class: 'look-h' }, 'Three looks. Switch any time in Settings (the gear in the top bar).'),
        h('div', { class: 'look-tiles' }, tiles),
        h('button', { type: 'button', class: 'sg-btn primary', onclick: () => { try { localStorage.setItem('sg.skinPicked', '1'); } catch (e) {} if (lookCard) lookCard.remove(); } }, 'Keep this look')));
    }
    const cards = h('div', { class: 'stations' }, list.map(m => {
      try {
        const st = secStats(m), qs = quizStats(m), cs = cardStats(m);
        return h('article', { class: 'station-card' + (store.last && store.last.mod === m.id ? ' here' : '') },
          h('h3', null, h('a', { href: '#m-' + m.id }, m.title || m.id)),
          m.lecture ? h('p', { class: 'lecture' }, m.lecture) : null,
          m.summary ? h('p', { class: 'summary' }, firstSentence(m.summary)) : null,
          h('div', { class: 'meters' }, bar3('Read', st.frac, st.n + '/' + st.total), bar3('Quiz best', qs ? qs.best / 100 : 0, pctText(qs ? qs.best : null)), bar3('Cards', cs.total ? cs.mastered / cs.total : 0, cs.mastered + '/' + cs.total)));
      } catch (e) { console.error('[app] station card failed', m.id, e); return errorBox('Could not draw ' + m.id + '.', e); }
    }));
    // the one obvious next action, right under the header
    const lastMod = last ? modById(last.mod) : null;
    const lastSec = lastMod ? arr(lastMod.sections).find(s => s && s.id && last.hash === 'm-' + lastMod.id + '--' + s.id) : null;
    const ctaMod = lastMod || firstMod;
    const cta = ctaMod ? h('a', { class: 'sg-btn primary continue-cta', href: '#' + (lastMod ? last.hash : 'm-' + ctaMod.id) },
      h('span', { class: 'cta-k' }, lastMod ? 'Continue:' : 'Start:'),
      h('span', { class: 'cta-t' }, h('span', { class: 'cta-mod' }, ctaMod.title || ctaMod.id), lastSec ? h('span', { class: 'cta-sec' }, ' › ' + (lastSec.title || lastSec.id)) : null),
      h('span', { class: 'cta-arrow', 'aria-hidden': 'true' }, '→')) : null;
    if (cta) wrap.appendChild(h('div', { class: 'continue-row' }, cta));
    // one-time lens picker for people who never chose one (afterwards: Settings, or the switcher on each step)
    if (lsGet('sg.lens') == null && lsGet('sg.lens.asked') == null) {
      let lensCard = null;
      const done = () => { lsSet('sg.lens.asked', '1'); if (lensCard) { const f = lensCard.contains(document.activeElement); lensCard.remove(); lensCard = null; if (f) focusQuiet(cta || main); } };
      const tiles = Object.keys(LENS_WORD).map(l => h('button', { type: 'button', class: 'lens-tile', 'data-l': l, onclick: () => { setLensKeepScroll(l); done(); } },
        h('span', { class: 'lens-tile-ico', 'aria-hidden': 'true' }, icon(l)), h('span', { class: 'lens-tile-name' }, LENS_WORD[l]), h('span', { class: 'lens-tile-sub' }, LENS_SUB[l])));
      lensCard = h('section', { class: 'panel lens-ask', 'aria-labelledby': 'lens-ask-h' },
        h('div', { class: 'lens-ask-head' }, h('h2', { id: 'lens-ask-h' }, 'How should we explain things?'),
          h('button', { type: 'button', class: 'sg-btn ghost lens-ask-x', onclick: done }, 'Not now')),
        h('p', { class: 'muted' }, 'Every idea comes with an analogy. Pick the world that clicks for you. You can change it any time in Settings.'),
        h('div', { class: 'lens-tiles' }, tiles));
      wrap.appendChild(lensCard);
    }
    wrap.append(h('div', { class: 'home-top' }, mapPanel, h('div', { class: 'home-side' }, lookCard, review, cont)), h('h2', { class: 'stops-h' }, 'All stops'), cards);
    main.appendChild(wrap);
    drawMap(motion());
    if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(() => drawMap(false)); ro.observe(mapBox); onCleanup(() => ro.disconnect()); }
  }

  /* ================= MODULE PAGE (lesson mode) =================
     Learning-science layout: chunked steps, one idea first (tldr), signalling (key points), dual coding (viz),
     analogies on demand, retrieval practice (quick check), the long text behind "Explain more". */
  function lensBlock(obj, cls) {
    // one paragraph per lens; a lens without its own text falls back to the plain version (then food)
    obj = obj || {};
    const fb = obj.plain || obj.food || obj.football || obj.moto || '';
    return h('div', { class: cls }, ['plain', 'food', 'football', 'moto'].map(l => (obj[l] || fb) ? h('p', { class: 'lz lz-' + l, html: String(obj[l] || fb) }) : null));
  }
  function firstSentence(src) {
    const t = stripTags(src); if (!t) return '';
    const mm = t.match(/^(.{20,240}?[.!?])(\s|$)/);
    return mm ? mm[1] : (t.length > 200 ? t.slice(0, 197).replace(/\s+\S*$/, '') + '…' : t);
  }
  /* analogy (calm v6): only the reader's current lens, as a soft callout collapsed to its first sentence.
     The callout header is also the in-context lens switcher ("Food ▾" → Plain / Food / Football / Moto, global + persisted);
     in the plain lens a quiet "Explain with an analogy ▾" link opens the same menu. "Other versions" peeks without switching. */
  let anCounter = 0;
  const LENS_NAME = { food: 'Kitchen', football: 'Gridiron', moto: 'Workshop' };
  const LENS_MENU = [['plain', 'Plain'], ['food', 'Food'], ['football', 'Football'], ['moto', 'Moto']];
  let openLensMenu = null; // only one callout menu open at a time
  function lensMenu(trigger, anchor, onPicked) {
    const id = 'lm-' + (++anCounter);
    const items = LENS_MENU.map(([l, name]) => h('button', { type: 'button', role: 'menuitemradio', class: 'lm-item', 'data-l': l, 'aria-checked': String(SG.lens() === l), tabindex: '-1' },
      h('span', { class: 'lm-ico', 'aria-hidden': 'true' }, icon(l)), h('span', null, name), h('span', { class: 'lm-check', 'aria-hidden': 'true' }, SG.lens() === l ? '✓' : '')));
    const menu = h('div', { class: 'lm-menu', role: 'menu', id, 'aria-label': 'Analogy lens', hidden: true }, items);
    trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', id);
    const onDown = e => { if (!menu.contains(e.target) && !trigger.contains(e.target)) close(false); };
    function close(refocus) {
      if (menu.hidden) return;
      menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', onDown, true);
      if (openLensMenu === close) openLensMenu = null;
      if (refocus) try { trigger.focus({ preventScroll: true }); } catch (e) {}
    }
    function open(focusIdx) {
      if (openLensMenu && openLensMenu !== close) openLensMenu(false);
      menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); openLensMenu = close;
      document.addEventListener('pointerdown', onDown, true);
      const k = focusIdx != null ? focusIdx : Math.max(0, LENS_MENU.findIndex(x => x[0] === SG.lens()));
      try { items[(k + items.length) % items.length].focus({ preventScroll: true }); } catch (e) {}
    }
    trigger.addEventListener('click', () => (menu.hidden ? open() : close(true)));
    trigger.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(e.key === 'ArrowUp' ? items.length - 1 : null); } });
    menu.addEventListener('keydown', e => {
      const k = items.indexOf(document.activeElement);
      const mv = d => { e.preventDefault(); try { items[(k + d + items.length) % items.length].focus(); } catch (er) {} };
      if (e.key === 'ArrowDown') mv(1); else if (e.key === 'ArrowUp') mv(-1);
      else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); } else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (e.key === 'Tab') close(false);
    });
    items.forEach(b => b.addEventListener('click', () => {
      const l = b.dataset.l; close(false);
      // apply globally (SG.setLens persists it); keep this callout where it is on screen
      const before = anchor.getBoundingClientRect().top;
      if (l !== SG.lens()) { sfx('toggle'); SG.setLens(l); }
      const after = anchor.getBoundingClientRect().top;
      if (after !== before) try { window.scrollBy(0, after - before); } catch (e) {}
      if (onPicked) onPicked();
    }));
    onCleanup(() => close(false));
    return h('span', { class: 'lm-wrap' }, trigger, menu);
  }
  /* leadSentence: the first real sentence of an HTML snippet, or '' when the text should be shown whole.
     Splits on . ! ? (plus closing quotes/brackets) only when followed by whitespace and an uppercase letter, digit,
     or opening quote/bracket; works on tag-free text (so never inside tags); skips abbreviations and initials. */
  const ABBR = new Set(['e.g', 'eg', 'i.e', 'ie', 'vs', 'ex', 'mr', 'mrs', 'ms', 'dr', 'prof', 'fig', 'figs', 'approx', 'ca', 'cf', 'etc', 'no', 'nr', 'eq', 'eqs', 'resp', 'incl', 'al', 'st', 'sec', 'ch', 'p', 'pp', 'vol', 'z.b', 'bzw', 'ggf', 'inc', 'ltd', 'min', 'max', 'avg', 'est', 'u.s', 'jr', 'sr']);
  function leadSentence(src) {
    const t = stripTags(src).replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
    const re = /[.!?]["'’”)\]]*(?=\s+["'‘“(\[]?[A-Z0-9ÄÖÜ])/g;
    let mm;
    while ((mm = re.exec(t))) {
      if (t[mm.index] === '.') {
        const tok = (t.slice(0, mm.index).match(/(\S+)$/) || ['', ''])[1].replace(/^["'‘“(\[]+/, '').toLowerCase();
        if (ABBR.has(tok) || ABBR.has(tok.replace(/\.$/, '')) || /^[a-z]$/i.test(tok) || /^([a-z]\.)+[a-z]$/i.test(tok)) continue;
      }
      const lead = t.slice(0, mm.index + mm[0].length).trim();
      return lead.length < 25 || lead.length >= t.length - 1 ? '' : lead;
    }
    return '';
  }
  function analogyCallout(sec) {
    const kinds = ['food', 'football', 'moto'].filter(k => sec[k]);
    if (!kinds.length) return null;
    const wrap = h('div', { class: 'an-calm' });
    let showOthers = root.hasAttribute('data-both'), refocus = false;
    const picked = () => { refocus = true; };
    const callout = (k, primary) => {
      const id = 'an-' + (++anCounter);
      const body = String(sec[k]);
      const lead = leadSentence(body);
      const full = wrapTables(h('div', { class: 'an-full', id, html: body }));
      const name = (LENS_MENU.find(x => x[0] === k) || [k, k])[1];
      const head = primary
        ? lensMenu(h('button', { type: 'button', class: 'an-switch', 'aria-label': 'Analogy: ' + name + '. Change lens' }, h('span', { class: 'an-ico', 'aria-hidden': 'true' }, icon(k)), h('span', null, name), h('span', { class: 'an-caret', 'aria-hidden': 'true' }, '▾')), wrap, picked)
        : h('p', { class: 'an-tag' }, h('span', { class: 'an-ico', 'aria-hidden': 'true' }, icon(k)), LENS_NAME[k] + ' version');
      const box = h('div', { class: 'an-callout ' + k, role: 'note', 'aria-label': name + ' analogy' }, h('div', { class: 'an-head' }, head), h('div', { class: 'an-main' }));
      const main = box.lastChild;
      if (!lead || stripTags(body).length <= lead.length + 2) { main.appendChild(full); return box; }
      const more = h('button', { type: 'button', class: 'an-more', 'aria-expanded': 'false', 'aria-controls': id }, 'more');
      const less = h('button', { type: 'button', class: 'an-more', 'aria-expanded': 'true', 'aria-controls': id }, 'less');
      const short = h('p', { class: 'an-short' }, lead + ' ', more);
      full.hidden = true; full.appendChild(h('p', { class: 'an-less-row' }, less));
      more.addEventListener('click', () => { short.hidden = true; full.hidden = false; restartAnim(full, 'lens-in'); try { less.focus({ preventScroll: true }); } catch (e) {} });
      less.addEventListener('click', () => { full.hidden = true; short.hidden = false; try { more.focus({ preventScroll: true }); } catch (e) {} });
      main.append(short, full);
      return box;
    };
    const sync = () => {
      wrap.textContent = '';
      const l = SG.lens();
      if (!kinds.includes(l)) {
        // plain lens (or no text for this lens): one quiet line that opens the same menu
        wrap.appendChild(h('div', { class: 'an-ask' }, lensMenu(h('button', { type: 'button', class: 'an-ask-btn' }, 'Explain with an analogy', h('span', { class: 'an-caret', 'aria-hidden': 'true' }, ' ▾')), wrap, picked)));
      } else {
        wrap.appendChild(callout(l, true));
        const others = kinds.filter(k => k !== l);
        if (others.length) {
          const box = h('div', { class: 'an-others', hidden: !showOthers }, others.map(k => callout(k, false)));
          const label = () => (showOthers ? 'Hide other versions' : 'Other versions (' + others.map(k => LENS_NAME[k]).join(', ') + ')');
          const link = h('button', { type: 'button', class: 'an-other-link', 'aria-expanded': String(showOthers) }, label());
          link.addEventListener('click', () => { showOthers = !showOthers; box.hidden = !showOthers; link.setAttribute('aria-expanded', String(showOthers)); link.textContent = label(); if (showOthers) restartAnim(box, 'lens-in'); });
          wrap.append(link, box);
        }
        enhanceFormulas(wrap);
      }
      if (refocus) { refocus = false; const t = wrap.querySelector('.an-switch, .an-ask-btn'); if (t) try { t.focus({ preventScroll: true }); } catch (e) {} }
    };
    sync();
    return { el: wrap, sync };
  }
  function mountViz(holder, v, m, sec) {
    const fig = h('figure', { class: 'viz win' });
    fig.appendChild(winBar(v.title || 'Figure', null, 'figcaption'));
    fig.lastChild.classList.add('viz-title');
    const box = h('div', { class: 'viz-mount' });
    const wb = h('div', { class: 'win-body' }, box);
    fig.appendChild(wb);
    if (v.caption) wb.appendChild(html('p', 'viz-cap', v.caption));
    holder.appendChild(fig);
    stats.vizMounted++;
    try {
      if (typeof v.mount !== 'function') throw new Error('viz has no mount()');
      SG._current = m.id + '/' + sec.id + '/' + (v.title || 'viz');
      const c = v.mount(box, SG);
      if (typeof c === 'function') onCleanup(c);
      else if (c && typeof c.destroy === 'function') onCleanup(() => c.destroy());
    } catch (e) {
      stats.vizErrors++;
      console.error('[viz] ' + m.id + '/' + sec.id + ' "' + (v.title || '') + '" failed:', e);
      box.textContent = '';
      box.appendChild(errorBox('This visualization could not start. The text above still covers the idea.', e));
    } finally { SG._current = null; }
  }
  const stats = { vizMounted: 0, vizErrors: 0, figMounted: 0, figErrors: 0 };
  const phoneMq = mq('(max-width: 640px)');
  const focusDefault = () => (store.focus == null ? !!(phoneMq && phoneMq.matches) : !!store.focus);

  /* ================= SECTION SIDEBAR / SHEET =================
     sectionNav(m, page): wraps the rendered module page in a two-column layout with a sticky section list (≥1100px)
     and drives the header "Sections" button + sheet below that. Decoupled from the lesson body: it reads the
     rendered section.step[data-s] elements, follows the current step itself (scrollspy in list mode, the .cur
     class in focus mode), hears ✓ changes through setRead, and jumps via the normal #m-<id>--<section> routes
     (scrollToSection / view.goSection handle focus mode). */
  function sectionNav(m, page) {
    const secs = arr(m.sections).filter(s => s && s.id);
    if (!page || !page.parentNode || !secs.length) return;
    const lists = [];
    const mkList = () => {
      const links = secs.map((s, i) => h('a', { href: '#m-' + m.id + '--' + s.id, class: 'sec-link' + (isRead(m.id, s.id) ? ' read' : ''), 'data-s': s.id },
        h('span', { class: 'sec-tick', 'aria-hidden': 'true' }, isRead(m.id, s.id) ? '✓' : String(i + 1)),
        h('span', { class: 'sec-name' }, s.title || s.id), h('span', { class: 'vh sec-state' }, isRead(m.id, s.id) ? ' (done)' : '')));
      links.push(h('a', { href: '#m-' + m.id + '--x-quiz', class: 'sec-link sec-end', 'data-s': 'x-end' }, h('span', { class: 'sec-tick', 'aria-hidden': 'true' }, '★'), h('span', { class: 'sec-name' }, 'Practice: quiz, traps, terms'), h('span', { class: 'vh sec-state' })));
      lists.push(links);
      return h('ol', { class: 'sec-list' }, links.map(a => h('li', null, a)));
    };
    const progTxt = () => { const st = secStats(m); return st.n + ' of ' + st.total + ' done'; };
    const sideProg = h('p', { class: 'sec-prog muted' }, progTxt());
    const side = h('nav', { class: 'sec-side', 'aria-label': 'Sections of ' + (m.title || m.id) }, h('p', { class: 'sec-side-h' }, m.short || m.title || m.id), sideProg, mkList());
    const layout = h('div', { class: 'mod-layout' });
    page.parentNode.insertBefore(layout, page);
    layout.append(side, page);

    // the sheet (phones / tablets), opened from the header button
    const sheetProg = h('p', { class: 'sec-prog muted' }, progTxt());
    const sheetClose = h('button', { type: 'button', class: 'icon-btn set-close', 'aria-label': 'Close sections' }, h('span', { 'aria-hidden': 'true' }, '✕'));
    const sheet = h('div', { class: 'sec-sheet', id: 'sec-sheet', role: 'dialog', 'aria-labelledby': 'sec-sheet-h', hidden: true },
      h('div', { class: 'set-head' }, h('h2', { class: 'set-title', id: 'sec-sheet-h' }, m.short || m.title || m.id), sheetClose), sheetProg, mkList());
    const backdrop = h('div', { class: 'sheet-backdrop', hidden: true, 'aria-hidden': 'true' });
    document.body.append(backdrop, sheet);
    const open = () => {
      if (!sheet.hidden) return;
      closeSettings(false);
      try { sheet.style.setProperty('--set-top', Math.round(bar.getBoundingClientRect().bottom + 6) + 'px'); } catch (e) {}
      sheet.hidden = false; backdrop.hidden = false; secBtn.setAttribute('aria-expanded', 'true'); sfx('open');
      const c = sheet.querySelector('.sec-link.cur') || sheet.querySelector('.sec-link');
      focusQuiet(c);
      try { const ol = sheet.querySelector('.sec-list'); if (c && ol && ol.scrollHeight > ol.clientHeight) ol.scrollTop = c.offsetTop - ol.clientHeight / 2; } catch (e) {}
    };
    const close = refocus => { if (sheet.hidden) return; sheet.hidden = true; backdrop.hidden = true; secBtn.setAttribute('aria-expanded', 'false'); if (refocus) focusQuiet(secBtn); };
    const onBtn = () => (sheet.hidden ? open() : close(true));
    secBtn.hidden = false; secBtn.addEventListener('click', onBtn); root.classList.add('has-secnav');
    sheetClose.addEventListener('click', () => close(true));
    sheet.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); const l = [...sheet.querySelectorAll('.sec-link')], i = l.indexOf(document.activeElement); focusQuiet(l[Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopPropagation();   // not the lesson's step keys
      else trapTab(sheet, e);
    });
    sheet.addEventListener('click', e => { if (e.target.closest && e.target.closest('.sec-link')) close(false); });
    const onDown = e => { if (!sheet.hidden && !sheet.contains(e.target) && !secBtn.contains(e.target)) close(false); };
    document.addEventListener('pointerdown', onDown);

    // ✓ marks
    const onRead = (mid, sid, v) => {
      if (mid !== m.id) return;
      const i = secs.findIndex(s => s.id === sid); if (i < 0) return;
      lists.forEach(l => { const a = l[i]; a.classList.toggle('read', v); a.querySelector('.sec-tick').textContent = v ? '✓' : String(i + 1); a.querySelector('.sec-state').textContent = v ? ' (done)' : ''; });
      sideProg.textContent = sheetProg.textContent = progTxt();
    };
    readListeners.push(onRead);

    // current step
    const ids = secs.map(s => s.id).concat('x-end');
    let curId = null;
    const mark = id => {
      if (!id || id === curId) return; curId = id;
      const i = ids.indexOf(id);
      lists.forEach(l => l.forEach((a, j) => { a.classList.toggle('cur', j === i); if (j === i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }));
      const a = lists[0][i];
      // keep the current item visible inside the sticky sidebar without scrolling the page
      if (a && side.scrollHeight > side.clientHeight) { try { const t = a.offsetTop; if (t < side.scrollTop + 40 || t > side.scrollTop + side.clientHeight - 60) side.scrollTop = t - side.clientHeight / 2; } catch (e) {} }
    };
    const stepEls = () => [...page.querySelectorAll('section.step[data-s]')];
    const focusMode = () => page.classList.contains('focus');
    const fromCur = () => { const c = page.querySelector('section.step.cur[data-s]'); if (c) mark(c.dataset.s); };
    let mo = null, io = null;
    try { mo = new MutationObserver(() => { if (focusMode()) fromCur(); }); mo.observe(page, { subtree: true, attributes: true, attributeFilter: ['class'] }); } catch (e) {}
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(ents => { if (focusMode()) return; ents.forEach(en => { if (en.isIntersecting && en.target.dataset.s) mark(en.target.dataset.s); }); }, { rootMargin: '-30% 0px -60% 0px' });
      stepEls().forEach(s => io.observe(s));
    }
    if (focusMode()) fromCur(); else mark(ids[0]);

    onCleanup(() => {
      if (mo) mo.disconnect(); if (io) io.disconnect();
      const k = readListeners.indexOf(onRead); if (k >= 0) readListeners.splice(k, 1);
      document.removeEventListener('pointerdown', onDown);
      secBtn.removeEventListener('click', onBtn); secBtn.hidden = true; secBtn.setAttribute('aria-expanded', 'false'); root.classList.remove('has-secnav');
      sheet.remove(); backdrop.remove();
    });
  }

  function renderModule(m, secId) {
    setTitle(m.title);
    const list = mods(), idx = list.indexOf(m);
    const secs = arr(m.sections).filter(s => s && s.id);
    const focusOn = focusDefault();
    const page = h('article', { class: 'module lesson' + (focusOn ? ' focus' : '') });
    const sid = s => 'sec-' + m.id + '-' + s;
    // quick checks on this page share one run of strikes; a pending wrong answer is final once the user moves on
    const checkPool = strikePool(STRIKES);
    onCleanup(() => checkPool.settle());

    /* ---- intro (calm v6): title, one line, one primary action; everything else behind "About this module".
       Jumping between steps is the section sidebar's job; the body only shows a slim "3 / 17" progress bar. ---- */
    const goals = arr(m.goals);
    const focusBox = h('input', { type: 'checkbox', role: 'switch', 'aria-label': 'Focus mode: one step at a time' }); focusBox.checked = focusOn;
    const firstOpen = () => secs.findIndex(s => !isRead(m.id, s.id));
    const startBtn = h('button', { type: 'button', class: 'sg-btn primary mod-start' });
    const setStartLabel = () => { const k = firstOpen(); startBtn.textContent = !secStats(m).n ? 'Start →' : k < 0 ? 'Practice →' : 'Continue · step ' + (k + 1) + ' →'; };
    setStartLabel();
    startBtn.addEventListener('click', () => { const k = firstOpen(); go(k < 0 ? steps.length - 1 : k, true); });
    const hasBig = m.bigIdea && (m.bigIdea.plain || m.bigIdea.food || m.bigIdea.football || m.bigIdea.moto);
    const about = h('details', { class: 'mod-about' }, h('summary', null, 'About this module'),
      h('div', { class: 'mod-about-body' },
        hasBig ? h('div', { class: 'big-idea' }, h('p', { class: 'bi-label' }, 'Big idea'), lensBlock(m.bigIdea, 'bi-text')) : null,
        goals.length ? h('div', { class: 'goals' }, h('p', { class: 'goals-h' }, 'You will be able to'), h('ul', null, goals.map(g => h('li', { html: String(g) })))) : null,
        h('p', { class: 'mod-meta' }, h('span', null, '≈ ' + Math.max(3, secs.length * 3) + ' min'), h('span', { 'aria-hidden': 'true' }, '·'), h('span', null, secs.length + ' steps'), h('span', { 'aria-hidden': 'true' }, '·'),
          h('a', { href: '#cards-' + m.id }, arr(m.flashcards).length ? arr(m.flashcards).length + ' flashcards' : 'Flashcards'))));
    about.addEventListener('toggle', () => { if (about.open) sfx('open'); });
    const intro = h('header', { class: 'mod-intro calm' },
      m.lecture ? h('p', { class: 'lecture' }, m.lecture) : null,
      h('h1', null, m.title || m.id),
      m.summary ? h('p', { class: 'lede' }, firstSentence(m.summary)) : null,
      h('div', { class: 'mod-cta' }, startBtn), about);
    const progFill = h('span', { class: 'lp-fill' });
    const progTxt = h('span', { class: 'lp-txt' });
    const prog = h('div', { class: 'lesson-prog' },
      h('div', { class: 'lp-track', 'aria-hidden': 'true' }, progFill), progTxt,
      h('label', { class: 'switch lp-focus', title: 'Focus mode: one step at a time' }, focusBox, h('span', { class: 'switch-ui', 'aria-hidden': 'true' }), h('span', { 'aria-hidden': 'true' }, 'Focus')));
    const markCur = i => {
      const n = secs.length, end = i >= n;
      progTxt.textContent = end ? 'Practice' : (i + 1) + ' / ' + n;
      progTxt.setAttribute('aria-label', end ? 'Practice' : 'Step ' + (i + 1) + ' of ' + n);
      progFill.style.transform = 'scaleX(' + (n ? Math.min(1, (end ? n : i + 1) / n) : 1).toFixed(4) + ')';
    };
    page.append(intro, prog);
    // Clippy: one short hint on the first visit of each module, nothing persistent
    let tipT = 0;
    { let seen = true; try { seen = !!localStorage.getItem('sg.tip.m.' + m.id); if (!seen) localStorage.setItem('sg.tip.m.' + m.id, '1'); } catch (e) {} if (!seen && !tourRunning) tipT = setTimeout(() => mascot(M => M.say(TIPS.module, { mood: 'point', duration: 4000 })), 1200); }
    onCleanup(() => clearTimeout(tipT));

    /* ---- steps ---- */
    const steps = [];
    const chipSyncs = [];
    const words = t => stripTags(t).toLowerCase().match(/[a-z0-9äöüß]{3,}/g) || [];
    // a key point "restates" the tl;dr when most of its words already appear there
    const restates = (kp, tl) => { const a = words(kp); if (!a.length) return true; const b = new Set(words(tl)); return a.filter(w => b.has(w)).length / a.length >= 0.6; };
    secs.forEach((s, si) => {
      const sec = h('section', { class: 'step', id: sid(s.id), 'aria-labelledby': 'h-' + m.id + '-' + s.id, 'data-s': s.id });
      try {
        sec.appendChild(h('p', { class: 'step-num' }, 'Step ' + (si + 1) + ' of ' + secs.length));
        sec.appendChild(h('h2', { id: 'h-' + m.id + '-' + s.id }, s.title || s.id));
        const tl = s.tldr ? String(s.tldr) : SG.esc(firstSentence(s.html));
        if (tl) sec.appendChild(h('p', { class: 'tldr', html: tl }));
        // key points: drop the ones that only restate the tl;dr, show at most 3, the rest go under "Explain more"
        const kps = arr(s.keyPoints).filter(k => k && !restates(k, tl));
        if (kps.length) sec.appendChild(h('ul', { class: 'kp' }, kps.slice(0, 3).map(k => h('li', { html: String(k) }))));
        arr(s.viz).forEach(v => { if (v) mountViz(sec, v, m, s); });
        const an = analogyCallout(s);
        if (an) { sec.appendChild(an.el); chipSyncs.push(an.sync); }
        // done state: "Next" marks the step done; a quiet note lets the reader take it back
        const undoDone = h('button', { type: 'button', class: 'sd-undo', 'aria-label': 'Mark step ' + (si + 1) + ' as not done' }, 'Mark as not done');
        const doneNote = h('span', { class: 'step-done', hidden: !isRead(m.id, s.id) }, h('span', { class: 'sd-tick', 'aria-hidden': 'true' }, '✓'), h('span', null, 'Done'), undoDone);
        const setDone = (v, fx) => {
          const was = secStats(m).n === secs.length;
          if (isRead(m.id, s.id) !== v) setRead(m.id, s.id, v);
          doneNote.hidden = !v; setStartLabel();
          if (v && fx) { restartAnim(doneNote, 'pop'); burst(doneNote, 'good'); }
          if (v && !was && secStats(m).n === secs.length) mascot(M => M.react('finish'));
        };
        undoDone.addEventListener('click', () => { setDone(false); try { next.focus(); } catch (e) {} });
        // retrieval check
        const c = s.check;
        if (c && (c.type === 'mc' || c.type === 'tf') && c.q != null) {
          const qq = makeQuestion(c, m.id + ':c:' + s.id, { mode: 'practice', label: 'Quick check', strikes: checkPool, onChecked: ok => { setDone(true, ok); mascot(M => M.react(ok ? 'correct' : 'wrong')); } });
          qq.el.classList.add('check');
          sec.appendChild(qq.el);
        }
        // the long explanation, on demand
        const more = h('details', { class: 'more' }, h('summary', null, h('span', null, 'Explain more'), h('span', { class: 'more-hint muted' }, kps.length > 3 || arr(s.code).length ? 'full notes, code' : 'full notes')));
        const moreBody = h('div', { class: 'more-body' });
        if (s.html) moreBody.appendChild(wrapTables(html('div', 'prose', s.html)));
        if (kps.length > 3) moreBody.appendChild(h('div', { class: 'keypoints' }, h('p', { class: 'kp-label' }, 'Also remember'), h('ul', null, kps.slice(3).map(k => h('li', { html: String(k) })))));
        arr(s.code).forEach(cd => {
          if (!cd) return; const src = String(cd.src || '');
          moreBody.appendChild(h('div', { class: 'code' }, h('div', { class: 'code-head' }, h('span', { class: 'code-cap' }, cd.caption || 'R'), copyButton(() => src)), h('pre', null, h('code', { class: 'lang-r', html: highlightR(src) }))));
        });
        if (moreBody.childNodes.length) { more.appendChild(moreBody); sec.appendChild(more); more.addEventListener('toggle', () => { if (more.open) sfx('open'); }); }
        const back = h('button', { type: 'button', class: 'sg-btn ghost step-back', disabled: si === 0 }, '← Back');
        const next = h('button', { type: 'button', class: 'sg-btn primary step-next' }, si === secs.length - 1 ? 'Practice →' : 'Next →');
        back.addEventListener('click', () => go(si - 1, true)); next.addEventListener('click', () => { setDone(true, false); go(si + 1, true); });
        sec.appendChild(h('div', { class: 'step-foot calm' }, doneNote, h('span', { class: 'step-pager' }, back, next)));
        if (si % 3 === 2) sec.appendChild(deco(PLANTS[(si / 3 | 0) % PLANTS.length], 'step-plant'));
      } catch (e) { console.error('[module] ' + m.id + '/' + s.id + ' render failed', e); sec.appendChild(errorBox('This step could not be drawn.', e)); }
      page.appendChild(sec); steps.push(sec);
    });

    /* ---- practice: traps / terms / test yourself as tabs ---- */
    const tabs = [];
    const items = moduleItems(m);
    if (items.length) {
      const qs = h('div', { class: 'quiz-sec', id: sid('x-quiz') });
      const best = quizStats(m);
      qs.appendChild(h('p', { class: 'muted' }, items.length + ' questions. Check each as you go, then Finish to save your score.' + (best ? ' Best so far: ' + Math.round(best.best) + '%.' : '')));
      if (m.isExam) qs.appendChild(h('p', null, h('a', { class: 'sg-btn primary', href: '#quiz', onclick: () => { pendingExam = m.id; } }, 'Take it as a timed mock exam (90 min)')));
      const holder = h('div'); qs.appendChild(holder);
      quizList(holder, items, { mode: 'practice', onFinish: (r, pct) => { recordScore(m.id, pct); mascot(M => M.react(Math.round(pct) === 100 ? 'perfect' : 'finish')); } });
      qs.appendChild(h('p', null, h('a', { href: '#cards-' + m.id }, 'Drill the ' + arr(m.flashcards).length + ' flashcards for this stop')));
      tabs.push(['x-quiz', 'Test yourself', qs]);
    }
    if (arr(m.pitfalls).length) tabs.push(['x-traps', 'Exam traps', h('div', { id: sid('x-traps') }, h('ul', { class: 'trap-list' }, arr(m.pitfalls).map(p => h('li', { html: String(p) }))))]);
    if (arr(m.glossary).length) tabs.push(['x-terms', 'Terms', h('div', { id: sid('x-terms') }, h('dl', { class: 'gl-dl' }, arr(m.glossary).filter(Boolean).map(g => [h('dt', { html: String(g.term) }), h('dd', { html: String(g.def || '') })])))]);
    const endStep = h('section', { class: 'step end-step', id: sid('x-end'), 'aria-labelledby': 'h-' + m.id + '-x-end', 'data-s': 'x-end' });
    endStep.appendChild(h('p', { class: 'step-num' }, 'Practice'));
    endStep.appendChild(h('h2', { id: 'h-' + m.id + '-x-end' }, 'Lock it in'));
    let selectTab = () => {};
    if (tabs.length) {
      const tl = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Practice' });
      const btns = tabs.map(([id, label, panel], i) => {
        panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', 'tab-' + m.id + '-' + id); panel.classList.add('tab-panel'); panel.tabIndex = -1;
        const b = h('button', { type: 'button', role: 'tab', id: 'tab-' + m.id + '-' + id, 'aria-controls': panel.id, class: 'tab' }, label);
        b.addEventListener('click', () => selectTab(id, true));
        b.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; selectTab(tabs[j][0], true); btns[j].focus(); } });
        tl.appendChild(b); return b;
      });
      selectTab = (id, anim) => tabs.forEach(([tid, , panel], i) => { const on = tid === id; btns[i].setAttribute('aria-selected', String(on)); btns[i].tabIndex = on ? 0 : -1; panel.hidden = !on; if (on && anim) restartAnim(panel, 'lens-in'); });
      endStep.appendChild(tl);
      tabs.forEach(t => endStep.appendChild(t[2]));
      selectTab(tabs[0][0]);
    }
    const prev = list[idx - 1], nextMod = list[idx + 1];
    const endBack = h('button', { type: 'button', class: 'sg-btn ghost step-back' }, '← Back');
    endBack.addEventListener('click', () => go(steps.length - 1, true));
    endStep.appendChild(h('div', { class: 'step-foot end-foot' }, h('span', { class: 'step-pager' }, endBack)));
    endStep.appendChild(h('nav', { class: 'pager', 'aria-label': 'Previous and next stop' },
      prev ? h('a', { class: 'pg prev', href: '#m-' + prev.id }, h('span', { class: 'muted' }, 'Previous stop'), h('span', null, prev.title)) : h('span'),
      nextMod ? h('a', { class: 'pg next', href: '#m-' + nextMod.id }, h('span', { class: 'muted' }, 'Next stop'), h('span', null, nextMod.title)) : h('a', { class: 'pg next', href: '#progress' }, h('span', { class: 'muted' }, 'Finished the route'), h('span', null, 'See your progress'))));
    page.appendChild(endStep); steps.push(endStep);
    main.appendChild(page);
    try { sectionNav(m, page); } catch (e) { console.error('[app] section sidebar failed', e); }
    enhanceFormulas(page);

    /* ---- step navigation (focus mode) + scrollspy (list mode) ---- */
    let cur = 0;
    function go(i, user) {
      i = Math.max(0, Math.min(steps.length - 1, i));
      if (!page.classList.contains('focus')) { try { steps[i].scrollIntoView({ block: 'start', behavior: motion() && user ? 'smooth' : 'auto' }); } catch (e) {} markCur(i); return; }
      cur = i;
      steps.forEach((el, j) => el.classList.toggle('cur', j === i));
      page.classList.toggle('past-intro', i > 0);
      markCur(i);
      if (user) {
        checkPool.settle();
        sfx('next');
        restartAnim(steps[i], 'step-in');
        // bring the step title (not the module header) into view; scroll-margin keeps it below the sticky bars
        try { steps[i].scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (e) {}
        const hd = steps[i].querySelector('h2'); if (hd) { hd.setAttribute('tabindex', '-1'); try { hd.focus({ preventScroll: true }); } catch (e) {} }
        const s = secs[i];
        try { history.replaceState(null, '', '#m-' + m.id + (s ? '--' + s.id : '--x-quiz')); } catch (e) {}
        rememberLast({ mod: m.id, sec: s ? s.id : null });
      }
    }
    const indexOfSec = id => { if (!id) return -1; if (/^x-/.test(id)) return steps.length - 1; return secs.findIndex(s => s.id === id); };
    view.goSection = id => {
      const i = indexOfSec(id); if (i < 0) return false;
      if (/^x-(quiz|traps|terms)$/.test(id)) selectTab(id);
      if (page.classList.contains('focus')) { go(i, false); try { if (i > 0) steps[i].scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0); } catch (e) {} const hd = steps[i].querySelector('h2'); if (hd) { hd.setAttribute('tabindex', '-1'); try { hd.focus({ preventScroll: true }); } catch (e) {} } return true; }
      return false;
    };
    onCleanup(() => { view.goSection = null; });
    focusBox.addEventListener('change', () => {
      const on = focusBox.checked; store.focus = on; save();
      // keep the reader on the step they were looking at
      let vis = cur;
      if (on) { const k = steps.findIndex(el => el.getBoundingClientRect().bottom > 120); vis = k < 0 ? 0 : k; }
      page.classList.toggle('focus', on); if (!on) page.classList.remove('past-intro');
      if (on) go(vis, true); else { steps.forEach(el => el.classList.remove('cur')); try { steps[vis].scrollIntoView({ block: 'start' }); } catch (e) {} }
    });
    const onKey = e => {
      if (!page.classList.contains('focus') || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target, tag = t && t.tagName;
      if (e.defaultPrevented || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (t && t.isContentEditable)) return;
      if (t && t.closest && t.closest('.bar, .nav-narrow, .viz, .q, [role=tablist], [role=radiogroup], [role=group], [role=listbox], [role=slider], fieldset, label, .sg-mascot')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1, true); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1, true); }
    };
    document.addEventListener('keydown', onKey);
    onCleanup(() => document.removeEventListener('keydown', onKey));
    onCleanup(SG.onLens(() => chipSyncs.forEach(f => f())));
    go(0, false);

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(ents => {
        if (page.classList.contains('focus')) return;
        ents.forEach(en => { if (en.isIntersecting) { const i = steps.indexOf(en.target); if (i >= 0) { cur = i; markCur(i); } } });
      }, { rootMargin: '-30% 0px -60% 0px' });
      steps.forEach(s => io.observe(s));
      onCleanup(() => io.disconnect());
      if (motion()) {
        steps.forEach(t => t.classList.add('reveal'));
        const rio = new IntersectionObserver(ents => ents.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); rio.unobserve(en.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
        steps.forEach(t => rio.observe(t));
        onCleanup(() => rio.disconnect());
      }
    }
    // reading progress in the header
    let progQueued = false;
    const updProg = () => {
      progQueued = false;
      let k;
      if (page.classList.contains('focus')) k = steps.length > 1 ? cur / (steps.length - 1) : 1;
      else { const r = page.getBoundingClientRect(); const vh = window.innerHeight || 800; k = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - vh))); }
      readProg.firstChild.style.transform = 'scaleX(' + k.toFixed(4) + ')';
    };
    const onScroll = () => { if (!progQueued) { progQueued = true; raf(updProg); } };
    bar.classList.add('reading'); updProg();
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll); page.addEventListener('click', onScroll);
    onCleanup(() => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); bar.classList.remove('reading'); });
    scrollToSection(m, secId);
  }
  function scrollToSection(m, secId) {
    if (!secId) { if (view.goSection && view.goSection(arr(m.sections)[0] && arr(m.sections)[0].id)) return; try { window.scrollTo(0, 0); } catch (e) {} return; }
    if (view.goSection && view.goSection(secId)) return;
    if (/^x-(quiz|traps|terms)$/.test(secId)) { const el = document.getElementById('sec-' + m.id + '-x-end'); if (el) { try { el.scrollIntoView({ block: 'start' }); } catch (e) {} } return; }
    const el = document.getElementById('sec-' + m.id + '-' + secId);
    if (el) { try { el.scrollIntoView({ block: 'start' }); } catch (e) {} const hd = el.querySelector('h2'); if (hd) { hd.setAttribute('tabindex', '-1'); try { hd.focus({ preventScroll: true }); } catch (e) {} } }
  }

  /* ================= QUIZ PAGE ================= */
  let pendingExam = null;
  /** subnav(label, [[route, text]], current) — a small segmented switch of links between sibling pages */
  function subnav(label, items, cur) {
    return h('nav', { class: 'seg seg-nav', 'aria-label': label }, items.map(([r, t]) => h('a', { href: '#' + r, class: 'seg-btn', 'aria-current': r === cur ? 'page' : null }, t)));
  }
  function renderQuiz(tab) {
    const examTab = tab === 'exam';
    setTitle(examTab ? 'Mock exam' : 'Quiz');
    const list = mods().filter(m => arr(m.quiz).length);
    const page = h('div', { class: 'quiz-page' + (examTab ? ' tab-exam' : ' tab-quiz') });
    page.appendChild(h('div', { class: 'page-head' }, h('h1', null, 'Practice'), subnav('Practice mode', [['quiz', 'Quiz'], ['exam', 'Mock exam']], examTab ? 'exam' : 'quiz')));
    if (!list.length) { page.appendChild(h('p', { class: 'muted' }, 'No quiz questions loaded yet.')); main.appendChild(page); return; }
    const checks = list.map(m => { const c = h('input', { type: 'checkbox', value: m.id }); c.checked = !m.isExam; return { m, c }; });
    const countSel = h('select', { id: 'qb-count' }, ['10', '20', '40', 'all'].map(v => h('option', { value: v }, v === 'all' ? 'All' : v)));
    countSel.value = '20';
    const missedOnly = h('input', { type: 'checkbox', id: 'qb-missed' });
    const visualOnly = h('input', { type: 'checkbox', id: 'qb-visual' });
    const nVisual = list.reduce((s, m) => s + (m.isExam ? 0 : arr(m.quiz).filter(hasVisual).length), 0);
    const msg = h('p', { class: 'muted', 'aria-live': 'polite' });
    const runBox = h('div', { class: 'run' });
    let run = null;   // current quiz run; settled (answers made final) before a new one replaces it
    const builder = h('section', { class: 'panel builder' },
      h('h2', null, 'Mixed practice'),
      h('fieldset', { class: 'mod-picks' }, h('legend', null, 'Modules'), h('div', { class: 'pick-row' },
        h('button', { type: 'button', class: 'sg-btn ghost', onclick: () => checks.forEach(x => { x.c.checked = true; }) }, 'All'),
        h('button', { type: 'button', class: 'sg-btn ghost', onclick: () => checks.forEach(x => { x.c.checked = false; }) }, 'None')),
        h('div', { class: 'picks' }, checks.map(({ m, c }) => h('label', { class: 'pick' }, c, h('span', null, m.short || m.title, h('small', { class: 'muted' }, ' ' + arr(m.quiz).length)))))),
      h('div', { class: 'qb-row' },
        h('label', { class: 'sg-select', for: 'qb-count' }, h('span', { class: 'sg-lab' }, 'Questions'), countSel),
        h('label', { class: 'pick', for: 'qb-missed' }, missedOnly, h('span', null, 'Only questions I missed before')),
        h('label', { class: 'pick qv-chip', for: 'qb-visual' }, visualOnly, h('span', null, 'With visuals', h('small', { class: 'muted' }, ' ' + nVisual)))),
      h('div', { class: 'qb-row' }, h('button', { type: 'button', class: 'sg-btn primary', onclick: start }, 'Start quiz'), msg));
    page.appendChild(builder);
    builder.hidden = examTab;
    const exams = mods().filter(m => m.isExam && arr(m.quiz).length);
    if (examTab && !exams.length) page.appendChild(h('p', { class: 'muted' }, 'No mock exam is loaded yet.'));
    if (exams.length) page.appendChild(h('section', { class: 'panel exam-panel', hidden: !examTab }, h('h2', null, 'Mock exam'),
      h('p', null, '90 minutes on the clock, no feedback until you submit. Then a full review with your score.'),
      h('div', { class: 'pick-row' }, exams.map(m => h('button', { type: 'button', class: 'sg-btn primary', onclick: () => startExam(m) }, 'Start mock exam: ' + (m.short || m.title) + ' (' + arr(m.quiz).length + ' questions)')))));
    page.appendChild(runBox);
    main.appendChild(page);
    function start() {
      const chosen = checks.filter(x => x.c.checked).map(x => x.m);
      let pool = []; chosen.forEach(m => { pool = pool.concat(moduleItems(m)); });
      if (missedOnly.checked) pool = pool.filter(it => store.wrong[it.qid] && store.wrong[it.qid].n > 0);
      if (visualOnly.checked) pool = pool.filter(it => hasVisual(it.q));
      if (!pool.length) { msg.textContent = !chosen.length ? 'Pick at least one module.' : missedOnly.checked ? 'No missed questions' + (visualOnly.checked ? ' with visuals' : '') + ' in those modules yet. Nice.' : 'No questions with visuals in those modules yet.'; return; }
      msg.textContent = '';
      pool = shuffle(pool); const n = countSel.value === 'all' ? pool.length : Math.min(pool.length, +countSel.value); pool = pool.slice(0, n);
      if (run) { run.settle(); run.destroy(); }
      runBox.textContent = '';
      runBox.appendChild(h('h2', { tabindex: '-1', class: 'run-h' }, 'Mixed quiz · ' + pool.length + ' questions'));
      run = quizList(runBox, pool, { mode: 'practice', showMod: true, onFinish: results => {
        const by = {}; results.forEach(r => { const k = r.item.mod.id; (by[k] = by[k] || { ok: 0, n: 0 }); by[k].n++; if (r.ok) by[k].ok++; });
        Object.keys(by).forEach(k => { if (by[k].n >= 5) recordScore(k, by[k].ok / by[k].n * 100); });
      } });
      const hd = runBox.querySelector('.run-h'); try { hd.focus(); hd.scrollIntoView({ block: 'start' }); } catch (e) {}
    }
    function startExam(m) {
      if (run) { run.settle(); run.destroy(); }
      runBox.textContent = '';
      builder.hidden = true; page.querySelectorAll('.exam-panel').forEach(p => { p.hidden = true; });
      const items = moduleItems(m);
      let left = 90 * 60; const clock = h('span', { class: 'clock', role: 'timer', 'aria-live': 'off' }, '90:00');
      const tbar = h('div', { class: 'exam-bar' }, h('span', null, 'Mock exam · ' + (m.short || m.title)), clock);
      runBox.append(tbar);
      const ql = run = quizList(runBox, items, { mode: 'exam', showMod: false, onSubmit: () => { clearInterval(t); clock.textContent = 'Submitted'; }, onFinish: (r, pct) => { clearInterval(t); clock.textContent = 'Submitted'; recordScore(m.id, pct); runBox.appendChild(h('p', null, h('button', { type: 'button', class: 'sg-btn', onclick: () => { renderRoute(true); } }, 'Back to Practice'))); } });
      const tick = () => { left--; const mm = Math.max(0, Math.floor(left / 60)), ss = Math.max(0, left % 60); clock.textContent = String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'); if (left <= 300) clock.classList.add('low'); if (left <= 0) { clearInterval(t); ql.finish(); } };
      const t = setInterval(tick, 1000);
      onCleanup(() => clearInterval(t));
      try { window.scrollTo(0, 0); } catch (e) {}
    }
    if (pendingExam) { const m = modById(pendingExam); pendingExam = null; if (m) startExam(m); }
    page._start = start; page._startExam = startExam;
  }

  /* ================= FLASHCARDS ================= */
  function allCards(filter) {
    const out = [];
    mods().forEach(m => { if (filter && filter !== 'all' && m.id !== filter) return; arr(m.flashcards).forEach((c, i) => { if (c) out.push({ id: m.id + ':' + i, c, m }); }); });
    return out;
  }
  function rateCard(id, r) {
    const st = store.cards[id] || { box: 0 };
    const b = st.box || 1;
    const box = r === 1 ? 1 : r === 2 ? b : r === 3 ? Math.min(5, b + 1) : Math.min(5, b + 2);
    store.cards[id] = { box, due: Date.now() + INTERVALS[box - 1] * DAY, reviews: (st.reviews || 0) + 1 };
    save(); return box;
  }
  function renderCards(filter) {
    setTitle('Flashcards');
    filter = filter && modById(filter) ? filter : 'all';
    const page = h('div', { class: 'cards-page' });
    page.appendChild(h('div', { class: 'page-head' }, h('h1', null, 'Flashcards'), subnav('Review', [['cards', 'Flashcards'], ['glossary', 'Glossary']], 'cards')));
    const sel = SG.select({ label: 'Deck', value: filter, options: [{ value: 'all', label: 'All modules' }].concat(mods().filter(m => arr(m.flashcards).length).map(m => ({ value: m.id, label: m.title }))), onChange: v => { location.hash = v === 'all' ? '#cards' : '#cards-' + v; } });
    const counts = h('p', { class: 'card-counts', 'aria-live': 'polite' });
    page.appendChild(h('div', { class: 'sg-controls cards-tools' }, sel, counts));
    const boxEls = [0, 1, 2, 3, 4, 5].map(b => {
      const fill = h('span', { class: 'lb-fill' }), num = h('span', { class: 'lb-num' }, '0');
      return { b, fill, num, el: h('div', { class: 'lb' + (b === 0 ? ' lb-new' : '') + (b >= MASTERED_BOX ? ' lb-m' : '') }, h('span', { class: 'lb-stack' }, fill), num, h('span', { class: 'lb-lab' }, b === 0 ? 'New' : 'Box ' + b)) };
    });
    const leitner = h('div', { class: 'leitner', role: 'img', 'aria-label': 'Cards per Leitner box' }, boxEls.map(x => x.el));
    page.appendChild(leitner);
    const stage = h('div', { class: 'card-stage' });
    page.appendChild(stage);
    const kb = k => h('kbd', null, k);
    page.appendChild(h('p', { class: 'muted keys-help' }, 'Keys: ', kb('Space'), ' or ', kb('Enter'), ' flips the card. ', kb('1'), ' Again · ', kb('2'), ' Hard · ', kb('3'), ' Good · ', kb('4'), ' Easy. Again sends a card back to box 1; Good moves it up one box; Easy jumps two. Mastered means box 4 or 5.'));
    main.appendChild(page);
    const cards = allCards(filter);
    const updCounts = () => { const now = Date.now(); let due = 0, fresh = 0, mastered = 0; cards.forEach(x => { const st = cardState(x.id); if (!st) fresh++; else { if (st.due <= now) due++; if (st.box >= MASTERED_BOX) mastered++; } }); counts.textContent = 'Due ' + due + ' · New ' + fresh + ' · Mastered ' + mastered + ' of ' + cards.length;
      const per = [0, 0, 0, 0, 0, 0]; cards.forEach(x => { const st = cardState(x.id); per[st ? Math.max(1, Math.min(5, st.box || 1)) : 0]++; });
      const mx = Math.max(1, ...per);
      boxEls.forEach(x => { x.num.textContent = String(per[x.b]); x.fill.style.transform = 'scaleY(' + (per[x.b] ? Math.max(0.06, per[x.b] / mx) : 0).toFixed(3) + ')'; });
      leitner.setAttribute('aria-label', 'Cards per box: new ' + per[0] + ', ' + [1, 2, 3, 4, 5].map(b => 'box ' + b + ' ' + per[b]).join(', '));
      return { due, fresh }; };
    const build = all => {
      const now = Date.now();
      if (all) return shuffle(cards.slice());
      const due = cards.filter(x => { const st = cardState(x.id); return st && st.due <= now; }).sort((a, b) => cardState(a.id).due - cardState(b.id).due);
      const fresh = cards.filter(x => !cardState(x.id)).slice(0, 20);
      return due.concat(fresh);
    };
    let queue = build(false), cur = null, flipped = false;
    const front = h('div', { class: 'face front' }), back = h('div', { class: 'face back', 'aria-live': 'polite' });
    const cardBtn = h('button', { type: 'button', class: 'flash', 'aria-label': 'Flashcard. Press to flip.' }, front, back);
    const meta = h('span', { class: 'card-meta win-title' });
    const rateRow = h('div', { class: 'rate-row', hidden: true }, [['Again', 1], ['Hard', 2], ['Good', 3], ['Easy', 4]].map(([t, r]) => h('button', { type: 'button', class: 'sg-btn rate r' + r, 'data-r': r, onclick: () => rate(r) }, h('kbd', null, String(r)), ' ' + t)));
    const flip = () => { if (!cur) return; sfx('flip'); flipped = !flipped; cardBtn.classList.toggle('flipped', flipped); rateRow.hidden = !flipped; back.setAttribute('aria-hidden', String(!flipped)); front.setAttribute('aria-hidden', String(flipped)); };
    cardBtn.addEventListener('click', flip);
    function show() {
      updCounts();
      stage.textContent = '';
      cur = queue.shift() || null; flipped = false; cardBtn.classList.remove('flipped'); rateRow.hidden = true;
      if (!cur) {
        stage.append(h('div', { class: 'panel done-box' }, deco('cactus', 'empty-plant'), h('h2', null, cards.length ? 'All caught up' : 'No cards in this deck yet'),
          cards.length ? h('p', null, 'Nothing due right now. Come back tomorrow, or run through the whole deck anyway.') : null,
          cards.length ? h('button', { type: 'button', class: 'sg-btn primary', onclick: () => { queue = build(true); show(); } }, 'Practice all ' + cards.length + ' cards') : null));
        return;
      }
      const st = cardState(cur.id);
      front.innerHTML = String(cur.c.q || ''); back.innerHTML = String(cur.c.a || '');
      enhanceFormulas(front); enhanceFormulas(back);
      front.setAttribute('aria-hidden', 'false'); back.setAttribute('aria-hidden', 'true');
      meta.textContent = (cur.m.short || cur.m.title) + ' · ' + (st ? 'box ' + st.box : 'new card') + ' · ' + (queue.length) + ' more in this session';
      stage.append(h('div', { class: 'win flash-win' }, h('div', { class: 'win-bar' }, h('span', { class: 'win-close', 'aria-hidden': 'true' }), meta), cardBtn), rateRow);
      restartAnim(cardBtn, 'enter');
    }
    function rate(r) {
      if (!cur || !flipped) return;
      let ghost = null;
      if (motion()) { try { ghost = cardBtn.cloneNode(true); ghost.className = 'flash flipped ghost ' + (r === 1 ? 'g-back' : 'g-fwd'); ghost.setAttribute('aria-hidden', 'true'); ghost.tabIndex = -1; ghost.removeAttribute('aria-label'); ghost.style.top = cardBtn.offsetTop + 'px'; } catch (e) { ghost = null; } }
      const box = rateCard(cur.id, r); if (INTERVALS[box - 1] === 0) queue.push(cur); show();
      if (ghost) { stage.appendChild(ghost); setTimeout(() => ghost.remove(), 450); }
      try { cardBtn.focus({ preventScroll: true }); } catch (e) {}
    }
    const onKey = e => {
      const t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === ' ' || e.key === 'Enter') && !(tag === 'BUTTON' || tag === 'A')) { e.preventDefault(); flip(); }
      else if (/^[1-4]$/.test(e.key) && flipped) { e.preventDefault(); rate(+e.key); }
    };
    document.addEventListener('keydown', onKey);
    onCleanup(() => document.removeEventListener('keydown', onKey));
    show();
    page._rate = rate; page._flip = flip;
  }

  /* ================= GLOSSARY ================= */
  function renderGlossary() {
    setTitle('Glossary');
    const terms = [];
    mods().forEach(m => arr(m.glossary).forEach(g => { if (g && g.term) terms.push({ term: String(g.term), plain: stripTags(g.term), def: String(g.def || ''), m }); }));
    terms.sort((a, b) => a.plain.localeCompare(b.plain, 'en', { sensitivity: 'base' }));
    const page = h('div', { class: 'gl-page' });
    const q = h('input', { type: 'search', id: 'gl-q', class: 'gl-search', placeholder: 'Filter terms…', autocomplete: 'off' });
    const az = h('nav', { class: 'az', 'aria-label': 'Jump to letter' });
    const out = h('div', { class: 'gl-out' });
    const count = h('p', { class: 'muted', 'aria-live': 'polite' });
    page.append(h('div', { class: 'page-head' }, h('h1', null, 'Glossary'), subnav('Review', [['cards', 'Flashcards'], ['glossary', 'Glossary']], 'glossary')), h('label', { class: 'gl-lab', for: 'gl-q' }, h('span', null, 'Search ' + terms.length + ' terms'), q), count, az, out);
    main.appendChild(page);
    const draw = () => {
      const needle = q.value.trim().toLowerCase();
      const hits = needle ? terms.filter(t => t.plain.toLowerCase().includes(needle) || stripTags(t.def).toLowerCase().includes(needle)) : terms;
      count.textContent = hits.length + ' of ' + terms.length + ' terms';
      const groups = new Map();
      hits.forEach(t => { let L = t.plain.charAt(0).toUpperCase(); if (!/[A-Z]/.test(L)) L = '#'; if (!groups.has(L)) groups.set(L, []); groups.get(L).push(t); });
      out.textContent = ''; az.textContent = '';
      [...groups.keys()].forEach(L => {
        az.appendChild(h('a', { href: '#glossary', onclick: e => { e.preventDefault(); const g = document.getElementById('gl-' + (L === '#' ? 'num' : L)); if (g) g.scrollIntoView({ block: 'start' }); } }, L));
        out.appendChild(h('section', { class: 'gl-group', id: 'gl-' + (L === '#' ? 'num' : L) }, h('h2', null, L),
          h('dl', null, groups.get(L).map(t => h('div', { class: 'gl-item' }, h('dt', null, h('span', { html: t.term }), ' ', h('a', { class: 'gl-mod', href: '#m-' + t.m.id + '--x-terms' }, t.m.short || t.m.title)), h('dd', { html: t.def }))))));
      });
      if (!hits.length) out.appendChild(h('p', { class: 'muted' }, 'No term matches “', needle, '”.'));
      enhanceFormulas(out);
    };
    q.addEventListener('input', draw);
    draw();
  }

  /* ================= PROGRESS ================= */
  function renderProgress() {
    setTitle('Progress');
    const page = h('div', { class: 'prog-page' });
    page.appendChild(h('h1', null, 'Progress'));
    const list = mods();
    const tbl = h('div', { class: 'prog-rows' });
    let tr = 0, tt = 0, cm = 0, ct = 0;
    list.forEach(m => {
      const st = secStats(m), qs = quizStats(m), cs = cardStats(m); tr += st.n; tt += st.total; cm += cs.mastered; ct += cs.total;
      const overall = ((st.frac) + (qs ? qs.best / 100 : 0) + (cs.total ? cs.mastered / cs.total : 0)) / 3;
      tbl.appendChild(h('div', { class: 'prog-row panel' }, h('div', { class: 'prog-head' }, ring(overall, 52, Math.round(overall * 100) + '%', 'prog-ring'), h('h2', null, h('a', { href: '#m-' + m.id }, m.title || m.id))),
        h('div', { class: 'meters' }, bar3('Sections read', st.frac, st.n + '/' + st.total), bar3('Quiz best', qs ? qs.best / 100 : 0, pctText(qs ? qs.best : null) + (qs ? ' · last ' + Math.round(qs.last) + '%' : '')), bar3('Cards mastered', cs.total ? cs.mastered / cs.total : 0, cs.mastered + '/' + cs.total))));
    });
    const allFrac = tt ? tr / tt : 0;
    page.appendChild(h('div', { class: 'prog-stats' },
      h('div', { class: 'stat panel' }, ring(allFrac, 64, Math.round(allFrac * 100) + '%', 'mod-ring'), h('div', null, h('p', { class: 'stat-num' }, tr + '/' + tt), h('p', { class: 'muted' }, 'sections read'))),
      h('div', { class: 'stat panel' }, ring(ct ? cm / ct : 0, 64, Math.round((ct ? cm / ct : 0) * 100) + '%', 'mod-ring'), h('div', null, h('p', { class: 'stat-num' }, cm + '/' + ct), h('p', { class: 'muted' }, 'cards mastered'))),
      h('div', { class: 'stat panel' }, h('p', { class: 'stat-big' }, String(streak.current)), h('div', null, h('p', { class: 'stat-num' }, streak.current === 1 ? 'day streak' : 'days in a row'), h('p', { class: 'muted' }, streak.total + ' study ' + (streak.total === 1 ? 'day' : 'days') + ' in total')))));
    page.appendChild(h('section', { class: 'panel prog-total' }, h('div', { class: 'meters' }, bar3('All sections', tt ? tr / tt : 0, tr + '/' + tt), bar3('All cards mastered', ct ? cm / ct : 0, cm + '/' + ct))));
    page.appendChild(tbl);
    // export / import
    const ta = h('textarea', { id: 'pg-json', class: 'json', rows: 6, spellcheck: 'false' });
    const ioMsg = h('p', { class: 'muted', 'aria-live': 'polite' });
    page.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Back up or move your progress'),
      h('p', { class: 'muted' }, 'Export puts your progress as text in the box; copy it somewhere safe. To restore, paste that text into the box and press Import.'),
      h('label', { for: 'pg-json', class: 'vh' }, 'Progress JSON'), ta,
      h('div', { class: 'sg-controls' },
        h('button', { type: 'button', class: 'sg-btn', onclick: () => { ta.value = JSON.stringify(store); ioMsg.textContent = 'Exported. Copy the text above.'; } }, 'Export'),
        copyButton(() => ta.value || JSON.stringify(store)),
        h('button', { type: 'button', class: 'sg-btn primary', onclick: () => {
          try { const d = JSON.parse(ta.value); if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('not an object'); store = Object.assign(blank(), d); sanitizeStore(); save(); applyLensAttr(); ioMsg.textContent = 'Imported.'; setTimeout(() => renderRoute(true), 600); } catch (e) { ioMsg.textContent = 'That text is not valid progress data (' + e.message + ').'; }
        } }, 'Import')), ioMsg));
    // reset with in-page confirm
    const confirmBox = h('div', { class: 'confirm', role: 'alertdialog', 'aria-labelledby': 'cf-h', hidden: true },
      h('p', { id: 'cf-h' }, h('b', null, 'Erase all progress?'), ' Sections read, quiz scores, missed-question history and flashcard boxes will be gone. Export first if unsure.'),
      h('div', { class: 'sg-controls' },
        h('button', { type: 'button', class: 'sg-btn danger', onclick: resetProgress }, 'Yes, erase everything'),
        h('button', { type: 'button', class: 'sg-btn', onclick: () => { confirmBox.hidden = true; resetBtn.focus(); } }, 'Cancel')));
    const resetBtn = h('button', { type: 'button', class: 'sg-btn ghost', onclick: () => { confirmBox.hidden = false; confirmBox.querySelector('button').focus(); } }, 'Reset progress…');
    page.appendChild(h('section', { class: 'panel' }, h('h2', null, 'Start over'), resetBtn, confirmBox));
    main.appendChild(page);
  }

  /* ================= SEARCH ================= */
  let index = null;
  function buildIndex() {
    index = [];
    mods().forEach(m => {
      index.push({ kind: 'Module', title: m.title || m.id, text: stripTags(m.summary), href: '#m-' + m.id });
      arr(m.sections).forEach(s => { if (s && s.id) index.push({ kind: 'Section', title: s.title || s.id, sub: m.short || m.title, text: stripTags(s.html), href: '#m-' + m.id + '--' + s.id }); });
      arr(m.glossary).forEach(g => { if (g && g.term) index.push({ kind: 'Term', title: stripTags(g.term), sub: m.short || m.title, text: stripTags(g.def), href: '#m-' + m.id + '--x-terms' }); });
      arr(m.flashcards).forEach(c => { if (c) index.push({ kind: 'Card', title: stripTags(c.q), sub: m.short || m.title, text: stripTags(c.a), href: '#cards-' + m.id }); });
      // labelled formula cards (parsed inertly from the section HTML)
      arr(m.sections).forEach(s => {
        if (!s || !s.id || !s.html || String(s.html).indexOf('data-label') < 0) return;
        try {
          const tpl = document.createElement('template'); tpl.innerHTML = String(s.html); const seen = new Set();
          tpl.content.querySelectorAll('.formula[data-label]').forEach(f => {
            const lab = (f.getAttribute('data-label') || '').trim(); if (!lab || seen.has(lab)) return; seen.add(lab);
            index.push({ kind: 'Formula', title: lab, sub: (m.short || m.title) + ' › ' + (s.title || s.id), text: stripTags(f.innerHTML) + ' ' + (f.getAttribute('data-tex') || ''), href: '#m-' + m.id + '--' + s.id });
          });
        } catch (e) {}
      });
    });
    PAGES.forEach(([t, href]) => index.push({ kind: 'Page', title: t, text: '', href }));
  }
  function resetProgress() { store = blank(); save(); applyLensAttr(); renderRoute(true); }
  function searchIndex(qv) {
    if (!index) buildIndex();
    const words = qv.split(/\s+/).filter(Boolean);
    const scored = [];
    index.forEach(e => {
      const t = e.title.toLowerCase(), x = (e.text || '').toLowerCase();
      if (!words.every(w => t.includes(w) || x.includes(w))) return;
      let sc = words.every(w => t.includes(w)) ? 10 : 1; if (t.startsWith(qv)) sc += 5; if (e.kind === 'Module' || e.kind === 'Page') sc += 3; if (e.kind === 'Section' || e.kind === 'Term' || e.kind === 'Formula') sc += 2;
      scored.push({ e, sc });
    });
    return scored.sort((a, b) => b.sc - a.sc).map(x => x.e);
  }

  /* ---------- command palette: 🔍 button, Ctrl/⌘+K or "/" — modal, keyboard-navigable, focus trapped & restored ---------- */
  const PAGES = [['Learn: course map', '#home'], ['Practice: mixed quiz', '#quiz'], ['Practice: mock exam', '#exam'], ['Review: flashcards', '#cards'], ['Review: glossary', '#glossary'], ['Progress', '#progress']];
  const cmdInput = h('input', { type: 'text', class: 'cmdk-input', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'cmdk-list', 'aria-autocomplete': 'list', 'aria-label': 'Search the study guide', placeholder: 'Search modules, sections, terms, formulas…', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'go' });
  const cmdList = h('ul', { class: 'cmdk-list', id: 'cmdk-list', role: 'listbox', 'aria-label': 'Results' });
  const cmdCount = h('p', { class: 'cmdk-count', 'aria-live': 'polite' });
  const cmdEsc = h('button', { type: 'button', class: 'cmdk-esc', 'aria-label': 'Close search' }, 'Esc');
  const kbh = k => h('kbd', null, k);
  const cmdDialog = h('div', { class: 'cmdk-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Search' },
    h('div', { class: 'cmdk-head' }, h('span', { class: 'cmdk-ico', 'aria-hidden': 'true' }, icon('search')), cmdInput, cmdEsc),
    cmdCount, cmdList,
    h('p', { class: 'cmdk-foot', 'aria-hidden': 'true' }, kbh('↑'), kbh('↓'), ' move ', kbh('Enter'), ' open ', kbh('Esc'), ' close'));
  const cmdk = h('div', { class: 'cmdk', hidden: true }, h('div', { class: 'cmdk-backdrop', 'aria-hidden': 'true' }), cmdDialog);
  document.body.appendChild(cmdk);
  let cmdItems = [], cmdActive = -1, cmdPrevFocus = null, cmdT = null;
  function cmdMark(i) {
    if (!cmdItems.length) { cmdActive = -1; cmdInput.removeAttribute('aria-activedescendant'); return; }
    cmdActive = (i + cmdItems.length) % cmdItems.length;
    cmdItems.forEach((li, j) => li.setAttribute('aria-selected', String(j === cmdActive)));
    const li = cmdItems[cmdActive]; cmdInput.setAttribute('aria-activedescendant', li.id);
    try { const t = li.offsetTop, b = t + li.offsetHeight; if (t < cmdList.scrollTop) cmdList.scrollTop = t; else if (b > cmdList.scrollTop + cmdList.clientHeight) cmdList.scrollTop = b - cmdList.clientHeight; } catch (e) {}
  }
  function cmdGo(href) {
    closePalette(false);
    if (!href) return;
    if (location.hash === href) renderRoute(false, href); else location.hash = href;
  }
  function cmdRender() {
    const raw = cmdInput.value.trim(), qv = raw.toLowerCase();
    let hits, total;
    if (qv.length < 2) {
      const last = store.last && modById(store.last.mod) ? store.last : null;
      hits = (last ? [{ kind: 'Continue', title: last.label || 'Back to your last stop', href: '#' + last.hash }] : []).concat(PAGES.map(([t, href]) => ({ kind: 'Page', title: t, href })));
      total = -1;
    } else { const all = searchIndex(qv); total = all.length; hits = all.slice(0, 40); }
    cmdList.textContent = '';
    cmdItems = hits.map((e, i) => {
      const li = h('li', { class: 'cmdk-opt', role: 'option', id: 'cmdk-o' + i, 'aria-selected': 'false', 'data-href': e.href },
        h('span', { class: 'sr-kind' }, e.kind), h('span', { class: 'sr-title' }, e.title.length > 110 ? e.title.slice(0, 110) + '…' : e.title), e.sub ? h('span', { class: 'sr-sub' }, e.sub) : null);
      li.addEventListener('click', () => cmdGo(e.href));
      li.addEventListener('pointermove', () => { if (cmdActive !== i) cmdMark(i); });
      cmdList.appendChild(li); return li;
    });
    cmdCount.textContent = total < 0 ? 'Jump to' : total ? total + (total === 1 ? ' result' : ' results') + (total > 40 ? ' (top 40 shown)' : '') : 'No results for “' + raw + '”';
    cmdList.scrollTop = 0;
    cmdMark(0);
  }
  function openPalette() {
    if (!cmdk.hidden) { focusQuiet(cmdInput); return; }
    closeSettings(false);
    cmdPrevFocus = document.activeElement;
    cmdk.hidden = false; root.classList.add('cmdk-open'); searchBtn.setAttribute('aria-expanded', 'true');
    cmdRender();
    focusQuiet(cmdInput); try { cmdInput.select(); } catch (e) {}
  }
  function closePalette(refocus) {
    if (cmdk.hidden) return;
    cmdk.hidden = true; root.classList.remove('cmdk-open'); searchBtn.setAttribute('aria-expanded', 'false');
    if (refocus) focusQuiet(cmdPrevFocus && document.contains(cmdPrevFocus) && cmdPrevFocus !== document.body ? cmdPrevFocus : searchBtn);
    cmdPrevFocus = null;
  }
  searchBtn.addEventListener('click', openPalette);
  cmdEsc.addEventListener('click', () => closePalette(true));
  cmdk.firstChild.addEventListener('click', () => closePalette(true));
  cmdInput.addEventListener('input', () => { clearTimeout(cmdT); cmdT = setTimeout(cmdRender, 80); });
  cmdDialog.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(true); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); if (cmdT) { clearTimeout(cmdT); cmdT = null; cmdRender(); } cmdMark(cmdActive + (k === 'ArrowDown' ? 1 : -1)); }
    else if (k === 'Enter' && e.target === cmdInput) { e.preventDefault(); if (cmdT) { clearTimeout(cmdT); cmdT = null; cmdRender(); } const li = cmdItems[cmdActive]; if (li) cmdGo(li.dataset.href); }
    else if (k === 'Tab') trapTab(cmdDialog, e);
  });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (cmdk.hidden) openPalette(); else closePalette(true); return; }
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && cmdk.hidden) {
      const t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      e.preventDefault(); openPalette();
    }
  });

  /* ================= ROUTER ================= */
  function parse(hash) {
    let raw = 'home';
    try { raw = decodeURIComponent(String(hash != null ? hash : (location.hash || '')).replace(/^#/, '')) || 'home'; } catch (e) { raw = 'home'; }
    if (raw.startsWith('m-')) { const rest = raw.slice(2); const i = rest.indexOf('--'); return { name: 'module', mod: i < 0 ? rest : rest.slice(0, i), sec: i < 0 ? null : rest.slice(i + 2) }; }
    if (raw.startsWith('cards-')) return { name: 'cards', filter: raw.slice(6) };
    if (raw === 'exam' || raw === 'mock' || raw === 'practice') return { name: 'quiz', tab: raw === 'practice' ? 'quiz' : 'exam' };
    if (raw === 'learn' || raw === 'map') return { name: 'home' };
    if (raw === 'review' || raw === 'flashcards') return { name: 'cards' };
    if (['home', 'quiz', 'cards', 'glossary', 'progress'].includes(raw)) return { name: raw, tab: raw };
    return { name: 'home' };
  }
  function renderRoute(force, hash) {
    const r = parse(hash);
    if (!force && r.name === 'module' && view.name === 'module' && view.mod === r.mod && modById(r.mod)) { scrollToSection(modById(r.mod), r.sec); rememberLast(r); return; }
    runCleanups();
    if (formulaIO) { formulaIO.disconnect(); formulaIO = null; }
    main.textContent = '';
    view.name = r.name; view.mod = r.mod || null;
    navLinks.forEach(a => { if (a.dataset.r === NAV_OF[r.name]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    closePalette(false); closeSettings(false);
    try {
      if (r.name === 'module') {
        const m = modById(r.mod);
        if (!m) { setTitle('Not found'); main.appendChild(h('div', { class: 'panel' }, h('h1', null, 'That stop is not here'), h('p', null, 'The module “', r.mod, '” is not loaded. ', h('a', { href: '#home' }, 'Back to the map'), '.'))); }
        else { renderModule(m, r.sec); rememberLast(r); }
      } else if (r.name === 'quiz') renderQuiz(r.tab);
      else if (r.name === 'cards') renderCards(r.filter);
      else if (r.name === 'glossary') renderGlossary();
      else if (r.name === 'progress') renderProgress();
      else renderHome();
    } catch (e) {
      console.error('[app] route ' + r.name + (r.mod ? ' ' + r.mod : '') + ' failed', e);
      main.appendChild(errorBox('This page could not be drawn.', e));
    }
    if (r.name !== 'module' || !r.sec) { try { window.scrollTo(0, 0); } catch (e) {} }
    if (!usingVT) restartAnim(main, 'view-in');
    routeTip(r.name);
  }
  let usingVT = false;
  function routeWithTransition(ev) {
    // use the event's own URL: when several hash changes queue up, each one renders its own route
    let hash; try { if (ev && ev.newURL) hash = new URL(ev.newURL).hash; } catch (e) { hash = undefined; }
    const r = parse(hash);
    const sameModule = r.name === 'module' && view.name === 'module' && view.mod === r.mod;
    if (!sameModule && motion() && typeof document.startViewTransition === 'function') {
      usingVT = true;
      try { const t = document.startViewTransition(() => { try { renderRoute(false, hash); } finally { usingVT = false; } }); if (t && t.finished) t.finished.catch(() => {}); if (t && t.ready) t.ready.catch(() => {}); }
      catch (e) { usingVT = false; renderRoute(false, hash); }
    } else renderRoute(false, hash);
  }
  function rememberLast(r) {
    const m = modById(r.mod); if (!m) return;
    const s = r.sec ? arr(m.sections).find(x => x && x.id === r.sec) : null;
    store.last = { mod: m.id, hash: 'm-' + m.id + (s ? '--' + s.id : ''), label: m.title + (s ? ' · ' + (s.title || s.id) : ''), ts: Date.now() };
    save();
  }
  window.addEventListener('hashchange', routeWithTransition);
  mascot(M => { M.mount(document.body); if (mascotOff) M.hide(); });
  if (!mascotOff) welcomeTour();
  renderRoute(true);

  // test hook (read-only info + route helper; not part of the module contract)
  SG.app = { stats, route: renderRoute, store: () => store, rateCard, hasVisual };
})();
