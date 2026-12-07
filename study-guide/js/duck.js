/* duck.js — a small mallard drake from the Elbwiesen (Dresden) who waddles along the bottom-left edge on some pages.
   Rubber-duck debugging, but a real duck: click/tap (or Enter/Space) for a hop, a "Quack!" bubble and (if SG.sfx exists
   and is not muted) a tiny synthesized quack. Double-click or the small ✕ shoos it away for this tab session.
   Shown on: home, glossary, flashcards, progress, and about every third module page (deterministic by module id).
   Never on the quiz / mock exam and never while an alert dialog (e.g. the Linux warning) is open.
   Self-contained: original inline SVG, injects its own scoped CSS (<style id="sg-duck-css">), no globals. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const SG = window.SG = window.SG || {};
  const KEY = 'sg.duck';
  const NS = 'http://www.w3.org/2000/svg';

  const LINES = [
    'Explain it to me. I\'m an excellent listener.',
    'Quack. Did you check your test set?',
    'Greetings from the Elbwiesen!',
    'Say it out loud. Wherever you stall, that\'s the bug.',
    'Quack! Never tune on the test data.',
    'I\'ve watched a lot of students by the Elbe. You\'re doing fine.',
    'Is that overfitting, or are you just happy to see me?',
    'Cross-validate first, quack later.',
    'Bread is bad for ducks. Rereading is bad for exams. Quiz yourself!',
    'Gini, entropy… I just split the pond into bread and no bread.',
    'Quack. That\'s duck for "set your seed".',
    'The view of the Altstadt is lovely from here. So is your progress.',
    'Rubber ducks are overrated. I actually listen.',
    'Did you resample, or did you just get lucky?'
  ];

  /* ---------------- which pages ---------------- */
  function route() {
    let raw = 'home';
    try { raw = decodeURIComponent(String(location.hash || '').replace(/^#/, '')) || 'home'; } catch (e) { raw = 'home'; }
    if (raw.startsWith('m-')) { const rest = raw.slice(2); const i = rest.indexOf('--'); return { name: 'module', mod: i < 0 ? rest : rest.slice(0, i) }; }
    if (raw.startsWith('cards')) return { name: 'cards' };
    if (raw === 'exam' || raw === 'mock' || raw === 'practice') return { name: 'quiz' };
    if (['home', 'quiz', 'glossary', 'progress'].includes(raw)) return { name: raw };
    return { name: 'home' };
  }
  function hash(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  function pageWantsDuck() {
    const r = route();
    if (r.name === 'module') return hash(r.mod) % 3 === 0;
    return r.name === 'home' || r.name === 'glossary' || r.name === 'cards' || r.name === 'progress';
  }
  function dialogOpen() {
    const els = document.querySelectorAll('[role=alertdialog]');
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      if (el.hidden) continue;
      try { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue; } catch (e) {}
      return true;
    }
    return false;
  }
  // 'sg.duck.off' (localStorage) = turned off in Settings, persists; 'sg.duck' (sessionStorage) = shooed for this tab
  function turnedOff() { try { return localStorage.getItem(KEY + '.off') === '1'; } catch (e) { return false; } }
  function shooed() { if (turnedOff()) return true; try { return sessionStorage.getItem(KEY) === 'off'; } catch (e) { return false; } }
  const mq = q => { try { return window.matchMedia ? window.matchMedia(q) : null; } catch (e) { return null; } };
  const rm = mq('(prefers-reduced-motion: reduce)');
  const reduced = () => !!(rm && rm.matches);

  /* ---------------- CSS ---------------- */
  const CSS = `
.sg-duck{--dk-w:80px;position:fixed;left:0;bottom:calc(10px + var(--sg-bottom-bar,0px) + env(safe-area-inset-bottom,0px));z-index:55;width:var(--dk-w);
  height:calc(var(--dk-w)*0.84);pointer-events:none;transform:translate3d(-120px,0,0);will-change:transform;contain:layout style}
.sg-duck[hidden]{display:none}
@media (max-width:480px){.sg-duck{--dk-w:52px;bottom:calc(8px + var(--sg-bottom-bar,0px) + env(safe-area-inset-bottom,0px))}}
.sg-duck .dk-btn{pointer-events:auto;display:block;width:100%;height:100%;padding:0;margin:0;border:0;background:none;cursor:pointer;
  border-radius:40%;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.sg-duck .dk-btn:focus-visible{outline:2px solid var(--accent,#e0115f);outline-offset:3px}
.sg-duck svg{display:block;width:100%;height:100%;overflow:visible}
.sg-duck .dk-flip{transform-box:view-box;transform-origin:50px 50px;transition:transform .18s ease}
.sg-duck.left .dk-flip{transform:scaleX(-1)}
.sg-duck .dk-all,.sg-duck .dk-body,.sg-duck .dk-head,.sg-duck .dk-tail,.sg-duck .dk-leg,.sg-duck .dk-lid{transform-box:view-box}
.sg-duck .dk-all{transform-origin:50px 82px}
.sg-duck .dk-body{transform-origin:50px 78px}
.sg-duck .dk-head{transform-origin:78px 35px}
.sg-duck .dk-tail{transform-origin:14px 50px}
.sg-duck .dk-leg-a{transform-origin:47px 72px}
.sg-duck .dk-leg-b{transform-origin:57px 72px}
.sg-duck .dk-lid{transform-origin:83px 20.6px;transform:scaleY(0)}
.sg-duck .dk-line{stroke:#2b2420;stroke-opacity:.55;stroke-width:.8;stroke-linejoin:round}
.sg-duck .dk-x{pointer-events:auto;position:absolute;left:-6px;top:-10px;width:24px;height:24px;padding:0;border:0;background:none;cursor:pointer;
  opacity:0;transition:opacity .15s}
.sg-duck .dk-x::before{content:"\\2715";display:block;width:16px;height:16px;margin:4px;border-radius:50%;box-sizing:border-box;
  font:700 9px/14px system-ui,sans-serif;text-align:center;color:#111;background:#fff;border:1.2px solid #111}
.sg-duck:hover .dk-x,.sg-duck:focus-within .dk-x{opacity:.9}
@media (hover:none){.sg-duck .dk-x{opacity:.55}}
.sg-duck .dk-x:focus-visible{opacity:1;outline:2px solid var(--accent,#e0115f);outline-offset:1px;border-radius:50%}
.sg-duck .dk-bubble{position:absolute;left:4px;bottom:calc(100% + 10px);box-sizing:border-box;width:max-content;
  max-width:min(230px,calc(100vw - 24px));padding:8px 12px;border-radius:10px;background:#fffbd1;color:#111;border:1.5px solid #111;
  box-shadow:3px 4px 0 rgba(0,0,0,.25);font-size:14px;line-height:1.35;text-align:left;color-scheme:light;pointer-events:none;
  opacity:0;visibility:hidden;transform:translateY(6px) scale(.96);transform-origin:10% 100%;transition:opacity .18s,transform .18s,visibility 0s .18s}
.sg-duck .dk-bubble.on{opacity:1;visibility:visible;transform:none;transition:opacity .18s,transform .18s}
.sg-duck .dk-bubble::after{content:"";position:absolute;left:calc(var(--dk-w)*0.42);bottom:-7px;width:11px;height:11px;background:#fffbd1;
  border-right:1.5px solid #111;border-bottom:1.5px solid #111;transform:rotate(45deg)}
.sg-duck .dk-bubble b{font-weight:700}
.sg-duck .dk-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
:root[data-skin=gdr] .sg-duck svg{filter:saturate(.78) sepia(.12)}
:root[data-skin=ddr] .sg-duck svg{filter:drop-shadow(0 0 1.5px rgba(34,229,255,.9)) drop-shadow(0 0 5px rgba(255,61,165,.45))}
:root[data-skin=ddr][data-theme=light] .sg-duck svg{filter:drop-shadow(0 0 1px rgba(0,140,170,.8))}
@media (prefers-reduced-motion:no-preference){
  .sg-duck.walking .dk-body{animation:dk-waddle .44s ease-in-out infinite}
  .sg-duck.walking .dk-leg-a{animation:dk-paddle .44s ease-in-out infinite}
  .sg-duck.walking .dk-leg-b{animation:dk-paddle .44s ease-in-out -.22s infinite}
  .sg-duck.walking .dk-head{animation:dk-nod .44s ease-in-out infinite}
  .sg-duck.walking .dk-tail{animation:dk-wag .44s ease-in-out infinite}
  .sg-duck.bob .dk-head{animation:dk-bob .9s ease-in-out 2}
  .sg-duck.wiggle .dk-tail{animation:dk-wag .16s ease-in-out 6}
  .sg-duck.wiggle .dk-body{animation:dk-shimmy .16s ease-in-out 6}
  .sg-duck.preen .dk-head{animation:dk-preen 1.8s ease-in-out}
  .sg-duck.hop .dk-all{animation:dk-hop .5s cubic-bezier(.3,.7,.4,1)}
  .sg-duck.blink .dk-lid{animation:dk-blink .22s ease-in-out}
}
@media (prefers-reduced-motion:reduce){.sg-duck,.sg-duck *{animation:none!important;transition:none!important}}
@keyframes dk-waddle{0%,100%{transform:rotate(-4deg) translateY(0)}25%{transform:rotate(0) translateY(-1.6px)}50%{transform:rotate(4deg) translateY(0)}75%{transform:rotate(0) translateY(-1.6px)}}
@keyframes dk-paddle{0%,100%{transform:rotate(-22deg)}50%{transform:rotate(20deg) translateY(-1.5px)}}
@keyframes dk-nod{0%,100%{transform:translateX(0)}50%{transform:translateX(1.5px) rotate(3deg)}}
@keyframes dk-wag{0%,100%{transform:rotate(0)}25%{transform:rotate(-9deg)}75%{transform:rotate(9deg)}}
@keyframes dk-shimmy{0%,100%{transform:rotate(0)}25%{transform:rotate(-1.5deg)}75%{transform:rotate(1.5deg)}}
@keyframes dk-bob{0%,100%{transform:none}30%{transform:translate(1px,2.5px) rotate(16deg)}55%{transform:translate(-.5px,-1px) rotate(-4deg)}}
@keyframes dk-preen{0%,100%{transform:none}20%,75%{transform:translate(1px,2px) rotate(40deg)}32%,58%{transform:translate(1px,1.5px) rotate(33deg)}45%{transform:translate(1px,2.2px) rotate(42deg)}}
@keyframes dk-hop{0%,100%{transform:none}15%{transform:scale(1.06,.9)}45%{transform:translateY(-16px) scale(.97,1.04)}75%{transform:translateY(0) scale(1.05,.93)}}
@keyframes dk-blink{0%,100%{transform:scaleY(0)}45%,60%{transform:scaleY(1)}}
@media print{.sg-duck{display:none!important}}
`;

  /* ---------------- the duck (original drawing, faces right; viewBox 0 0 100 84) ---------------- */
  const SVG = `
<svg viewBox="0 0 100 84" aria-hidden="true" focusable="false" xmlns="${NS}">
<defs>
  <radialGradient id="sgdk-head" cx=".62" cy=".32" r=".8"><stop offset="0" stop-color="#3fc070"/><stop offset=".45" stop-color="#14713d"/><stop offset=".8" stop-color="#0c4a35"/><stop offset="1" stop-color="#1d2f5c"/></radialGradient>
  <linearGradient id="sgdk-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6d8d8"/><stop offset="1" stop-color="#a5a9ab"/></linearGradient>
  <radialGradient id="sgdk-chest" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#9a4f28"/><stop offset="1" stop-color="#5a2a14"/></radialGradient>
  <linearGradient id="sgdk-wing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f8172"/><stop offset="1" stop-color="#6e6155"/></linearGradient>
  <clipPath id="sgdk-clip"><path d="M10 45 C18 40 34 38 52 39 C64 39.5 74 41 81 46 C88 51 89 61 84 67 C78 74 66 76 52 76 C36 76 22 72 15 63 C11 57 9 50 10 45 Z"/></clipPath>
</defs>
<ellipse cx="51" cy="81.6" rx="27" ry="2.4" fill="#000" opacity=".16"/>
<g class="dk-flip"><g class="dk-all">
  <g class="dk-leg dk-leg-a"><path d="M47 72 L47.5 80" stroke="#e0701a" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M45.5 79.4 C49 78.7 53 78.9 56 80.5 L56.1 81.8 C53 82.3 49 82.3 45.6 81.9 Z" fill="#f28c28" class="dk-line"/></g>
  <g class="dk-leg dk-leg-b"><path d="M57 72 L57.5 80" stroke="#c9601a" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M55.5 79.4 C59 78.7 63 78.9 66 80.5 L66.1 81.8 C63 82.3 59 82.3 55.6 81.9 Z" fill="#e07a20" class="dk-line"/></g>
  <g class="dk-body">
    <g class="dk-tail">
      <path d="M13 44 L3 41.5 L6 45.5 L2 48.5 L6.5 49 L4 52 L13 51 Z" fill="#ecebe6" class="dk-line"/>
      <path d="M15 44 C11.5 38 16.5 34 19 37.7" stroke="#15151a" stroke-width="1.9" stroke-linecap="round" fill="none"/>
      <path d="M17 44 C15.5 39 20 37 21.1 40" stroke="#15151a" stroke-width="1.5" stroke-linecap="round" fill="none"/>
    </g>
    <path d="M69 47 C68 41 69 36 71 31 L85 31 C84 36 84 41 86.5 48 Z" fill="#14713d"/>
    <path d="M69.3 40.2 C69 43 68.4 45.8 67.6 48.5 L87.5 50 C85.6 46.5 85 43.2 84.9 39.8 Z" fill="url(#sgdk-chest)"/>
    <g clip-path="url(#sgdk-clip)">
      <rect x="0" y="30" width="100" height="50" fill="url(#sgdk-body)"/>
      <path d="M24 68 C36 71.5 52 72.5 70 70" stroke="#8d9194" stroke-width=".7" fill="none" opacity=".7"/>
      <path d="M20 63 C34 66.5 52 67.5 72 65" stroke="#c3c6c7" stroke-width=".6" fill="none" opacity=".8"/>
      <ellipse cx="12" cy="56" rx="8" ry="11" fill="#1b1b21"/>
      <ellipse cx="83" cy="56" rx="14.5" ry="19" fill="url(#sgdk-chest)"/>
    </g>
    <path d="M10 45 C18 40 34 38 52 39 C64 39.5 74 41 81 46 C88 51 89 61 84 67 C78 74 66 76 52 76 C36 76 22 72 15 63 C11 57 9 50 10 45 Z" fill="none" class="dk-line"/>
    <path d="M67 45.5 C69 49.5 66.5 54 58 57.2 C46 61.2 30 60.4 18 53.5 C14.5 51.5 12.5 49.5 11 47.5 C20 46 30 43 40 42 C50 41 60 42 67 45.5 Z" fill="url(#sgdk-wing)" class="dk-line"/>
    <path d="M27 55.8 C20 53.6 15 50.6 11 47.5 C16 47.2 22 47.6 29 49 Z" fill="#4a4038"/>
    <path d="M31 55.4 C37 57.2 43 57.6 49 56.8 L48.2 59.2 C42.4 60 36.6 59.6 31.6 58.2 Z" fill="#2e4ed8"/>
    <path d="M30.8 55.1 C37 56.9 43 57.3 49.2 56.5 M31.8 58.6 C36.8 60 42.6 60.3 48.1 59.6" stroke="#fff" stroke-width=".7" fill="none"/>
    <path d="M26 49 C38 46 50 45.5 63 47.5 M33 52.8 C42 51.4 52 51.2 61 52.4" stroke="#5f5348" stroke-width=".6" fill="none" opacity=".7"/>
    <path d="M69.4 40.4 C73.6 42.6 80.2 42.6 84.8 40" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <g class="dk-head">
      <path d="M70 37 C64.5 33 64 24 68.5 19 C72.5 14.5 80 13.5 85 16 C89.5 18.3 92 23 91.5 27.5 C91 31.5 88.5 34.5 85.5 36.5 C81 38.8 74 39 70 37 Z" fill="url(#sgdk-head)" class="dk-line"/>
      <path d="M74.5 19.6 C78 17.6 82 17.6 85 19.2" stroke="#6fe09a" stroke-width="1.1" stroke-linecap="round" fill="none" opacity=".55"/>
      <path d="M89.5 24 C94.5 23.2 99 25 100.5 28.4 C101 30 99.8 31.4 97.4 31.6 C94 31.8 91 31.2 89 30.4 Z" fill="#e8b42c" class="dk-line"/>
      <path d="M89.8 28.2 C93.5 28.8 97 29.2 100.4 29.2" stroke="#a87b18" stroke-width=".6" fill="none"/>
      <ellipse cx="99.2" cy="29.5" rx="1.3" ry="1.1" fill="#3a3324"/>
      <ellipse cx="93.6" cy="26.2" rx="1" ry=".45" fill="#8c6512"/>
      <circle cx="83" cy="23.5" r="2.5" fill="#17110c"/>
      <circle cx="83.9" cy="22.6" r=".9" fill="#fff"/>
      <circle cx="82.3" cy="24.4" r=".35" fill="#fff" opacity=".7"/>
      <ellipse class="dk-lid" cx="83" cy="23.5" rx="2.9" ry="2.9" fill="#1a7a44"/>
    </g>
  </g>
</g></g>
</svg>`;

  /* ---------------- quack (WebAudio, only after a gesture, only if SG.sfx exists and is not muted) ---------------- */
  let ac = null;
  function quackSound() {
    try {
      if (!(SG.sfx && typeof SG.sfx.muted === 'function') || SG.sfx.muted()) return;
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!ac) ac = new AC();
      if (ac.state === 'suspended' && ac.resume) ac.resume();
      const t0 = ac.currentTime + 0.01;
      const out = ac.createGain(); out.gain.value = 0.22; out.connect(ac.destination);
      [0, 0.2].forEach((off, k) => {
        const t = t0 + off, d = k ? 0.17 : 0.2;
        const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(k ? 330 : 360, t); o.frequency.linearRampToValueAtTime(k ? 380 : 420, t + 0.04); o.frequency.exponentialRampToValueAtTime(k ? 250 : 270, t + d);
        f.type = 'bandpass'; f.Q.value = 3.5; f.frequency.setValueAtTime(1300, t); f.frequency.linearRampToValueAtTime(900, t + d);
        f2.type = 'lowpass'; f2.frequency.value = 3000;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.015); g.gain.setValueAtTime(1, t + d * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(f); f.connect(f2); f2.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.02);
      });
    } catch (e) { /* never throw */ }
  }

  /* ---------------- DOM + behaviour ---------------- */
  let root = null, btn = null, bubble = null, sr = null;
  let x = -120, present = false, busy = false, walkT = null, idleT = null, blinkT = null, bubbleT = null, strollT = null, fxT = null;
  const W = () => (root ? root.getBoundingClientRect().width : 80) || 80;
  function idleX() {
    let v = 18;
    try { // DDR skin draws a monstera at the bottom-left on very wide screens: stand beside it
      if (document.documentElement.dataset.skin === 'ddr' && window.innerWidth >= 1500) v = 150;
    } catch (e) {}
    return v;
  }
  function place() { if (root) root.style.transform = 'translate3d(' + Math.round(x) + 'px,0,0)'; }
  function face(left) { if (root) root.classList.toggle('left', !!left); }

  function build() {
    if (root) return;
    if (!document.getElementById('sg-duck-css')) {
      const st = document.createElement('style'); st.id = 'sg-duck-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    root = document.createElement('div');
    root.className = 'sg-duck';
    root.hidden = true;
    btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'dk-btn';
    btn.setAttribute('aria-label', 'Duck');
    btn.title = 'Quack! (double-click to shoo)';
    btn.innerHTML = SVG;
    const x_ = document.createElement('button');
    x_.type = 'button'; x_.className = 'dk-x';
    x_.setAttribute('aria-label', 'Shoo the duck away');
    x_.title = 'Shoo';
    bubble = document.createElement('div'); bubble.className = 'dk-bubble'; bubble.setAttribute('aria-hidden', 'true');
    sr = document.createElement('div'); sr.className = 'dk-sr'; sr.setAttribute('role', 'status'); sr.setAttribute('aria-live', 'polite');
    root.append(bubble, btn, x_, sr);
    btn.addEventListener('click', quack);
    btn.addEventListener('dblclick', e => { e.preventDefault(); shoo(); });
    btn.addEventListener('keydown', e => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); shoo(); } });
    x_.addEventListener('click', e => { e.stopPropagation(); shoo(); });
    document.body.appendChild(root);
  }

  function fx(cls, ms) {
    if (!root || reduced()) return;
    root.classList.remove(cls); void root.offsetWidth; root.classList.add(cls);
    setTimeout(() => root && root.classList.remove(cls), ms);
  }
  function say(text, ms) {
    if (!bubble) return;
    bubble.textContent = text; bubble.classList.add('on');
    sr.textContent = ''; setTimeout(() => { if (sr) sr.textContent = 'Duck: ' + text; }, 30);
    clearTimeout(bubbleT); bubbleT = setTimeout(() => bubble && bubble.classList.remove('on'), ms || 3800);
  }
  let lastLine = -1;
  function quack() {
    if (!present) return;
    let i; do { i = Math.floor(Math.random() * LINES.length); } while (i === lastLine && LINES.length > 1);
    lastLine = i;
    say('Quack! ' + LINES[i]);
    fx('hop', 520);
    quackSound();
  }

  function walkTo(tx, cb, speed) {
    clearTimeout(walkT);
    const dist = Math.abs(tx - x);
    if (reduced() || dist < 1) { x = tx; root.style.transition = 'none'; place(); if (cb) cb(); return; }
    face(tx < x);
    const dur = dist / (speed || 46);
    root.classList.add('walking');
    root.style.transition = 'transform ' + dur.toFixed(2) + 's linear';
    x = tx; place();
    walkT = setTimeout(() => { if (!root) return; root.classList.remove('walking'); root.style.transition = 'none'; if (cb) cb(); }, dur * 1000 + 30);
  }

  function stopIdle() { clearTimeout(idleT); clearTimeout(blinkT); clearTimeout(strollT); idleT = blinkT = strollT = null; }
  function startIdle() {
    stopIdle();
    if (!present || reduced()) return;
    face(false);
    const blink = () => { blinkT = setTimeout(() => { if (!document.hidden) fx('blink', 260); blink(); }, 2600 + Math.random() * 3800); };
    blink();
    const tick = () => {
      idleT = setTimeout(() => {
        if (present && !busy && !document.hidden && !root.classList.contains('walking')) {
          const r = Math.random();
          if (r < 0.38) fx('bob', 1850);
          else if (r < 0.62) fx('wiggle', 1000);
          else if (r < 0.80) fx('preen', 1850);
          else if (r < 0.90) { face(true); setTimeout(() => present && !root.classList.contains('walking') && face(false), 1400); }
          else stroll();
        }
        tick();
      }, 3200 + Math.random() * 3600);
    };
    tick();
  }
  function stroll() {
    if (busy || reduced()) return;
    busy = true;
    const home = idleX(), maxOut = Math.max(0, Math.min(90, window.innerWidth - W() - 120 - home));
    const out = home + 20 + Math.random() * Math.max(10, maxOut - 20);
    walkTo(out, () => setTimeout(() => { fx('bob', 1850); setTimeout(() => walkTo(home, () => { busy = false; face(false); }), 1500); }, 300));
  }

  function enter() {
    if (present) return;
    build();
    present = true; busy = true;
    root.hidden = false;
    root.style.transition = 'none';
    if (reduced()) { x = idleX(); place(); face(false); busy = false; return; }
    // enter from just off-screen at a brisk waddle (~1s), so it isn't caught half off the left edge for long
    x = -W() - 4; face(false); place();
    void root.offsetWidth;
    walkTo(idleX(), () => { busy = false; fx('wiggle', 1000); startIdle(); }, 90);
  }
  function leave(walkOff) {
    if (!present || !root) return;
    present = false; stopIdle(); clearTimeout(walkT); clearTimeout(bubbleT);
    bubble.classList.remove('on');
    if (walkOff && !reduced()) {
      busy = true;
      walkTo(-W() - 40, () => { busy = false; if (!present) root.hidden = true; }, 110);
    } else {
      root.classList.remove('walking'); root.hidden = true; busy = false;
    }
  }
  function shoo() {
    try { sessionStorage.setItem(KEY, 'off'); } catch (e) {}
    if (!present) return;
    const focused = root.contains(document.activeElement);
    say('Fine. Off to the Elbwiesen. Quack!', 1600);
    present = false; stopIdle();
    if (focused) { try { const m = document.getElementById('main') || document.body; if (m.focus) m.focus({ preventScroll: true }); } catch (e) {} }
    setTimeout(() => { present = true; leave(true); }, reduced() ? 1200 : 500);
  }

  function update() {
    const want = !shooed() && pageWantsDuck() && !dialogOpen() && !!document.body;
    if (want) enter(); else leave(false);
  }

  function init() {
    window.addEventListener('hashchange', update);
    document.addEventListener('sg:duck', update);   // Settings: duck on/off
    try { new MutationObserver(update).observe(document.body, { childList: true, attributes: true, attributeFilter: ['hidden', 'style'], subtree: false }); } catch (e) {}
    // app.js's confirm box lives deeper; recheck cheaply on clicks that might open/close it
    document.addEventListener('click', () => setTimeout(update, 0), true);
    window.addEventListener('resize', () => { if (present && !busy && root) { x = idleX(); root.style.transition = 'none'; place(); } });
    if (rm && rm.addEventListener) rm.addEventListener('change', () => { if (present) { leave(false); update(); } });
    setTimeout(update, 600); // let the page (and any warning overlay) settle first
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
