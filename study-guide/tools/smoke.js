#!/usr/bin/env node
/* smoke.js — headless smoke test of the study-guide shell + modules in jsdom.
   Usage: node tools/smoke.js [path/to/page.html]      (default: ../index.html relative to this file)
   Env:   JSDOM=<path to jsdom package>  (default: resolve 'jsdom' normally; npm i jsdom)   WIDTH=<px> (default 1000)  VERBOSE=1 */
'use strict';
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const jsdom = require(process.env.JSDOM || 'jsdom');
const { JSDOM, VirtualConsole } = jsdom;

const page = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const WIDTH = +(process.env.WIDTH || 1000);
const VERBOSE = !!process.env.VERBOSE;
const sleep = ms => new Promise(r => setTimeout(r, ms));

const problems = [];   // {where, what}
const missing = [];    // resources that failed to load
let where = 'load';

function originOf(args) {
  for (const a of args) {
    const st = a && a.stack ? String(a.stack) : '';
    const m = st.match(/(modules[\\/][^:)\s]+|fixture-module\.js|sg-base\.js|app\.js):(\d+)/);
    if (m) return m[1].replace(/\\/g, '/') + ':' + m[2];
  }
  return '';
}
const fmtArgs = args => args.map(a => (a && a.message ? a.message : typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch (e) { return String(a); } })())).join(' ').slice(0, 400);

const vc = new VirtualConsole();
vc.on('error', (...args) => problems.push({ where, what: 'console.error: ' + fmtArgs(args), origin: originOf(args) }));
vc.on('warn', (...args) => { if (VERBOSE) console.log('  [warn]', where, fmtArgs(args)); });
let cssErrors = 0;
vc.on('jsdomError', e => {
  const msg = String(e && e.message || e);
  const type = e && e.type;
  if (type === 'resource-loading' || /Could not load (script|link)/i.test(msg)) { missing.push(String(e.url || msg)); return; }
  if (type === 'css-parsing') { cssErrors++; if (VERBOSE) console.log('  [css]', msg); return; }
  if (type === 'not-implemented' || /Not implemented/.test(msg)) { if (VERBOSE) console.log('  [not-implemented]', msg); return; }
  const cause = e && (e.cause || e.detail) || null;
  problems.push({ where, what: 'exception: ' + msg + (cause && cause.message && cause.message !== msg ? ' — ' + cause.message : ''), origin: originOf([cause, e]) });
});

// Only local files load; network requests (web fonts) get an empty response.
const resources = jsdom.requestInterceptor
  ? { interceptors: [jsdom.requestInterceptor(req => (req.url.startsWith('file:') ? undefined : new Response('', { headers: { 'Content-Type': 'text/css' } })))] }
  : 'usable';

function stubs(window) {
  const W = WIDTH, H = 340;
  const proto = window.Element.prototype;
  Object.defineProperty(proto, 'clientWidth', { configurable: true, get() { return W; } });
  Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return H; } });
  Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return W; } });
  Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { return H; } });
  proto.getBoundingClientRect = function () { return { x: 0, y: 0, top: 0, left: 0, right: W, bottom: H, width: W, height: H, toJSON() {} }; };
  proto.scrollIntoView = function () {};
  window.scrollTo = () => {}; window.scrollBy = () => {};
  if (window.SVGElement) {
    window.SVGElement.prototype.getBBox = function () { return { x: 0, y: 0, width: 40, height: 14 }; };
    window.SVGElement.prototype.getTotalLength = function () { return 100; };
    window.SVGElement.prototype.getPointAtLength = function () { return { x: 0, y: 0 }; };
    window.SVGElement.prototype.getComputedTextLength = function () { return 40; };
  }
  window.ResizeObserver = class { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} };
  window.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  let rafId = 0;
  window.requestAnimationFrame = cb => { const id = ++rafId; setTimeout(() => cb(Date.now()), 5); return id; };
  window.cancelAnimationFrame = () => {};
  window.matchMedia = q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.resolve() } });
  window.alert = window.confirm = window.prompt = () => { problems.push({ where, what: 'blocked dialog API called (alert/confirm/prompt)' }); };
}

async function main() {
  if (!fs.existsSync(page)) { console.error('No such page:', page); process.exit(2); }
  console.log('Smoke test:', page, '(width ' + WIDTH + ')');
  const dom = await JSDOM.fromFile(page, { runScripts: 'dangerously', resources, pretendToBeVisual: false, virtualConsole: vc, beforeParse: stubs, url: pathToFileURL(page).href });
  const { window } = dom;
  await new Promise(r => { if (window.document.readyState === 'complete') r(); else window.addEventListener('load', r); });
  await sleep(60);
  const { document } = window;
  const SG = window.SG;
  if (!SG) { console.error('FAIL: window.SG missing'); process.exit(1); }
  if (!SG.app) problems.push({ where: 'load', what: 'app.js did not initialise (SG.app missing)' });
  const go = async (hash, ms = 25) => { where = '#' + hash; window.location.hash = '#' + hash; await sleep(ms); };
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const check = (cond, msg) => { if (!cond) problems.push({ where, what: 'check failed: ' + msg }); return !!cond; };

  const mods = SG.modules.slice();
  let sectionCount = 0;
  const perModule = [];

  // ---- home
  await go('home');
  check($('svg.journey'), 'journey map svg rendered');
  check($$('svg.journey .station').length === mods.length, 'one station per module (' + $$('svg.journey .station').length + '/' + mods.length + ')');
  check($('.review'), "today's review panel");
  // ---- shell: 4-destination nav, bottom tab bar, Continue CTA, one-time lens picker
  check($$('.bar .nav-wide a').length === 4, 'header nav has 4 destinations');
  check($$('.tabbar a').length === 4, 'bottom tab bar has 4 destinations');
  check($('.continue-cta'), 'home Continue/Start button');
  check($('.lens-ask .lens-tile'), 'one-time lens picker on home (no sg.lens yet)');
  check($$('.bar-tools > *').length + $$('.bar .nav-wide a').length <= 8, 'header stays compact');
  // ---- settings popover: open, Esc closes and restores focus to the gear
  { const g = $('.gear-btn'); if (check(g, 'settings button')) { g.click(); check(!$('#sg-settings').hidden && g.getAttribute('aria-expanded') === 'true', 'settings open');
    check($$('#sg-settings .lens-btn[data-l]').length === 4, 'lens options in settings'); check($$('#sg-settings .seg-btn[data-v]').length >= 6, 'look + theme options');
    $('#sg-settings').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); check($('#sg-settings').hidden && document.activeElement === g, 'settings Esc closes + refocuses'); } }
  // ---- skins: all three apply and persist
  { const g = $('.gear-btn'); g.click(); for (const k of ['min', 'ddr', 'gdr']) { const b = $('#sg-settings .seg-btn[data-v="' + k + '"]'); if (b) b.click(); check(document.documentElement.getAttribute('data-skin') === k && SG.skin() === k, 'skin ' + k); } g.click(); }

  // ---- each module + section deep link
  for (const m of mods) {
    const before = problems.length, vb = SG.app ? SG.app.stats.vizMounted : 0, eb = SG.app ? SG.app.stats.vizErrors : 0;
    await go('m-' + m.id, 60);
    check($('main h1'), 'module heading for ' + m.id);
    check($$('.sec-side .sec-link').length === (m.sections || []).filter(s => s && s.id).length + 1, 'section sidebar lists every section of ' + m.id);
    check($('.sec-btn') && !$('.sec-btn').hidden && $('#sec-sheet'), 'Sections button + sheet on ' + m.id);
    const secs = Array.isArray(m.sections) ? m.sections.filter(s => s && s.id) : [];
    sectionCount += secs.length;
    for (const s of secs) {
      await go('m-' + m.id + '--' + s.id, 8);
      check(document.getElementById('sec-' + m.id + '-' + s.id), 'section element ' + m.id + '/' + s.id);
    }
    await sleep(40); // let rAF-driven figure draws run while attribution is still this module
    perModule.push({ id: m.id, sections: secs.length, viz: (SG.app ? SG.app.stats.vizMounted : 0) - vb, vizErr: (SG.app ? SG.app.stats.vizErrors : 0) - eb, problems: problems.length - before });
  }

  // ---- lens switching must not remount viz
  const lensTarget = mods.find(m => Array.isArray(m.sections) && m.sections.some(s => s && Array.isArray(s.viz) && s.viz.length));
  if (lensTarget) {
    await go('m-' + lensTarget.id, 60);
    const firstMount = $('.viz-mount'); const firstChild = firstMount && firstMount.firstElementChild;
    for (const l of ['plain', 'football', 'food', 'moto']) { const b = $('#sg-settings .lens-btn[data-l="' + l + '"]'); check(b, 'lens option ' + l); if (b) b.click(); check(document.documentElement.getAttribute('data-lens') === l, 'lens attr ' + l); }
    await sleep(20);
    check($('.viz-mount') === firstMount && firstMount.firstElementChild === firstChild, 'viz not remounted after lens change');
  }

  // ---- answer one question of each type (first module that has that type)
  const typeResults = {};
  for (const type of ['mc', 'multi', 'tf', 'num', 'order']) {
    const m = mods.find(mm => Array.isArray(mm.quiz) && mm.quiz.some(q => q && q.type === type));
    if (!m) { typeResults[type] = 'no question of this type'; continue; }
    await go('home', 5); await go('m-' + m.id, 40);
    const qi = m.quiz.findIndex(q => q && q.type === type), q = m.quiz[qi];
    const el = document.querySelector('.quiz-sec .q[data-qid="' + m.id + ':q' + qi + '"]');
    if (!check(el, 'question element ' + m.id + ':q' + qi)) { typeResults[type] = 'not rendered'; continue; }
    try {
      if (type === 'mc' || type === 'tf') { const idx = type === 'tf' ? (q.answer ? 0 : 1) : q.answer; el.querySelectorAll('input')[idx].checked = true; }
      else if (type === 'multi') { q.answer.forEach(i => { el.querySelectorAll('input')[i].checked = true; }); }
      else if (type === 'num') { el.querySelector('input').value = String(q.answer).replace('.', ','); }
      else if (type === 'order') {
        const strip = s => String(s).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        const want = q.items.map(strip);
        for (let target = 0; target < want.length; target++) {
          let guard = 50;
          while (guard-- > 0) {
            const texts = [...el.querySelectorAll('.ord-text')].map(n => n.textContent.replace(/\s+/g, ' ').trim());
            const pos = texts.findIndex((t, i) => i >= target && t === want[target]);
            if (pos <= target) break;
            el.querySelectorAll('.ord-item')[pos].querySelector('.ord-btn').click();
          }
        }
      }
      const btn = [...el.querySelectorAll('button')].find(b => b.textContent === 'Check');
      btn.click();
      typeResults[type] = el.classList.contains('ok') ? 'ok' : el.classList.contains('ko') ? 'graded WRONG (answer key or engine bug) in ' + m.id + ':q' + qi : 'no feedback';
      check(el.querySelector('.q-fb') && el.querySelector('.q-fb').textContent.length > 0, type + ' feedback shown');
      if (type === 'mc') { const fin = [...document.querySelectorAll('.quiz-sec button')].find(b => /Finish/.test(b.textContent)); if (fin) { fin.click(); check($('.quiz-summary:not([hidden])'), 'module quiz summary'); check(SG.app.store().quiz[m.id], 'module score stored'); } }
    } catch (e) { typeResults[type] = 'error: ' + e.message; problems.push({ where, what: 'answering ' + type + ': ' + e.message }); }
  }

  // ---- mixed quiz
  await go('quiz', 30);
  const startBtn = $$('.builder button').find(b => /Start quiz/.test(b.textContent));
  if (check(startBtn, 'quiz builder start button')) { startBtn.click(); await sleep(10); check($$('.run .q').length > 0, 'mixed quiz has questions'); const fin = $$('.run button').find(b => /Finish/.test(b.textContent)); if (fin) { fin.click(); check($('.run .quiz-summary:not([hidden])'), 'mixed quiz summary'); } }
  // missed-only filter
  await go('home', 5); await go('quiz', 20);
  { const mo = $('#qb-missed'); if (mo) { mo.checked = true; const sb = $$('.builder button').find(b => /Start quiz/.test(b.textContent)); sb.click(); await sleep(10); } }
  // ---- mock exam (Practice › Mock exam tab; old #quiz still resolves)
  await go('exam', 30);
  check($('.seg-nav a[aria-current=page][href="#exam"]') && $('.builder').hidden && !$('.exam-panel').hidden, 'Practice: Mock exam tab');
  check($('.nav-wide a[aria-current=page]') && $('.nav-wide a[aria-current=page]').dataset.r === 'quiz', 'Practice nav active on #exam');
  const examBtn = $$('.exam-panel button')[0];
  let examResult = 'no exam module';
  if (examBtn) {
    examBtn.click(); await sleep(20);
    check($('.clock'), 'exam countdown'); check(!$('.run .q button') || !$$('.run .q button').some(b => b.textContent === 'Check'), 'no Check buttons in exam mode');
    const sub = $$('.run button').find(b => /Submit/.test(b.textContent));
    if (check(sub, 'submit button')) { sub.click(); examResult = $('.run .quiz-summary:not([hidden]) .score-big') ? 'submitted, score ' + $('.run .score-big').textContent : 'no summary'; }
  }

  // ---- flashcards
  await go('cards', 30);
  let cardResult = 'no cards';
  if ($('.flash')) {
    const before = $('.card-counts').textContent;
    $('.flash').click();
    document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: '3', bubbles: true }));
    await sleep(5);
    cardResult = before + '  ->  ' + $('.card-counts').textContent;
    check(Object.keys(SG.app.store().cards).length > 0, 'card rating stored');
  }
  if (mods[0]) { await go('cards-' + mods[0].id, 20); check($('.cards-page'), 'filtered deck page'); }

  // ---- glossary
  await go('glossary', 30);
  const gq = $('#gl-q'); let glossCount = $$('.gl-item').length;
  if (gq) { gq.value = 'a'; gq.dispatchEvent(new window.Event('input')); }

  // ---- progress (export / import / reset)
  await go('progress', 30);
  check($$('.prog-row').length === mods.length, 'progress row per module');
  { const ex = $$('.prog-page button').find(b => b.textContent === 'Export'); if (ex) { ex.click(); check($('#pg-json').value.startsWith('{'), 'export JSON'); } }
  { const rb = $$('.prog-page button').find(b => /Reset/.test(b.textContent)); if (rb) { rb.click(); check(!$('.confirm').hidden, 'confirm dialog shown'); $$('.confirm button')[0].click(); await sleep(10); check(Object.keys(SG.app.store().quiz).length === 0, 'progress reset'); } }

  // ---- glossary reachable from Review
  await go('cards', 10); check($('.seg-nav a[href="#glossary"]'), 'Review links to the glossary');
  // ---- command palette: button, Ctrl+K, typing, formulas, Enter navigates, Esc restores focus
  await go('home', 10);
  let searchHits = 0, formulaHits = 0;
  { const sb = $('.search-btn');
    if (check(sb, 'search button')) {
      sb.focus(); sb.click(); const inp = $('.cmdk-input');
      check(!$('.cmdk').hidden && document.activeElement === inp, 'palette open + input focused');
      check($$('.cmdk-opt').length >= 6, 'palette shows pages when empty');
      inp.value = 'the'; inp.dispatchEvent(new window.Event('input')); await sleep(200); searchHits = $$('.cmdk-opt').length;
      inp.value = 'rate'; inp.dispatchEvent(new window.Event('input')); await sleep(150); formulaHits = $$('.cmdk-opt .sr-kind').filter(k => k.textContent === 'Formula').length;
      inp.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      check($('.cmdk-opt[aria-selected=true]') && inp.getAttribute('aria-activedescendant'), 'arrow keys move the active result');
      inp.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      check($('.cmdk').hidden && document.activeElement === sb, 'Esc closes palette + restores focus');
      document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
      check(!$('.cmdk').hidden, 'Ctrl+K opens palette');
      inp.value = 'gini'; inp.dispatchEvent(new window.Event('input')); await sleep(150);
      const want = $('.cmdk-opt[aria-selected=true]'); const href = want && want.dataset.href;
      inp.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await sleep(60);
      check($('.cmdk').hidden && href && window.location.hash === href, 'Enter navigates to the active result');
    } }

  // ---- copy button
  await go('m-' + (mods.find(m => Array.isArray(m.sections) && m.sections.some(s => s && Array.isArray(s.code) && s.code.length)) || mods[0] || { id: 'x' }).id, 30);
  { const cb = $('.copy-btn'); if (cb) { cb.click(); await sleep(5); check(/Copied/.test(cb.textContent), 'copy button reports Copied'); } }

  await sleep(50);
  where = 'end';
  // ---- report
  const st = SG.app ? SG.app.stats : { vizMounted: 0, vizErrors: 0 };
  console.log('\nModules: ' + mods.length + '   Sections: ' + sectionCount + '   Viz mounted: ' + st.vizMounted + '   Viz mount errors: ' + st.vizErrors);
  console.log('Glossary terms: ' + glossCount + '   Search hits for "the": ' + searchHits + '   Formula hits for "rate": ' + formulaHits);
  console.log('Per module:'); perModule.forEach(p => console.log('  ' + p.id.padEnd(24) + ' sections ' + String(p.sections).padStart(2) + '  viz ' + String(p.viz).padStart(2) + '  vizErr ' + p.vizErr + '  problems ' + p.problems));
  console.log('Quiz types:'); Object.entries(typeResults).forEach(([k, v]) => console.log('  ' + k.padEnd(6) + v));
  console.log('Mock exam: ' + examResult);
  console.log('Flashcards: ' + cardResult);
  if (cssErrors) console.log('CSS parse warnings from jsdom (ignored): ' + cssErrors);
  if (missing.length) { console.log('Missing resources (' + missing.length + '):'); missing.forEach(x => console.log('  ' + x)); }
  const real = problems.filter(p => !/intentional fixture failure/.test(p.what));
  const expected = problems.length - real.length;
  if (expected) console.log('Expected (fixture) errors: ' + expected);
  if (real.length) {
    console.log('\nPROBLEMS (' + real.length + '):');
    real.forEach(p => console.log('  [' + p.where + ']' + (p.origin ? ' (' + p.origin + ')' : '') + ' ' + p.what));
  } else console.log('\nOK: no console errors or exceptions.');
  window.close();
  process.exit(real.length ? 1 : 0);
}
main().catch(e => { console.error('smoke.js crashed:', e); process.exit(2); });
