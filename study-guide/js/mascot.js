/* mascot.js — "Clippy", the study-guide helper: an original character, a colour-coated wire clip wearing a round face badge,
   standing on stubby feet on a sheet of paper,
   with lens costumes (plain: lab goggles · food: chef's toque + neckerchief · football: helmet + face mask + eye black ·
   moto: open-face helmet with goggles, leather collar and a tiny wrench). Plays SG.sfx cues on react/click when available.
   Attaches SG.mascot = {mount, say, mood, react, hide, show, muted, tips}. See CONTRACT.md "Mascot API".
   Self-contained: injects its own scoped CSS once (<style id="sg-mascot-css">). All methods no-op before mount. */
(function () {
  'use strict';
  const SG = window.SG = window.SG || {};
  const NS = 'http://www.w3.org/2000/svg';
  const KEY = 'sg.mascot';
  const NAME = 'Clippy';
  const MOODS = ['idle', 'happy', 'thinking', 'cheer', 'oops', 'wave', 'point'];
  const LENSES = ['plain', 'food', 'football', 'moto'];

  // ---- voice: one line set per lens ----
  const LINES = {
    plain: {
      praise: ['Nailed it!', 'Spot on!', 'Correct. Nice reasoning!', 'Yes, that\'s the one.', 'Exactly right!'],
      wrong: ['Close. Check the explanation.', 'Not quite. Read the why below.', 'Good try. Mistakes help you learn.', 'Almost! Have another look at the figure.'],
      perfect: ['Perfect score!', 'Flawless run, every answer right!'],
      greet: ['Hi, I\'m Clippy! Tap me for study tips.', 'Hey there! Ready to learn something?'],
      finish: ['Module done! Nice work.'],
      tips: [
        'Seems you\'re rereading. Want to try <b>recalling it from memory</b> first? That\'s what makes it stick.',
        'Spotted you on ROC curves. Want a hint? <b>Predict</b> how the curve moves before you drag the threshold.',
        '<b>Spacing:</b> three short sessions over a week beat one long cram.',
        '<b>Interleaving:</b> mix problem types. Telling them apart is half the skill.',
        '<b>Explain it to a friend</b> (or a rubber duck). Wherever you stall is a gap.',
        'Got one wrong? Good. Errors you fix are remembered better than easy wins.',
        '<b>Dual coding:</b> pair each idea with a quick sketch, like a plot or a tiny tree.',
        'Quiz yourself on yesterday\'s module before starting today\'s.',
        'Write a one-line summary of each section in your own words.',
        'Sleep is when memories consolidate. Don\'t trade it for an extra hour.'
      ]
    },
    food: {
      praise: ['Chef\'s kiss! Correct!', 'Taste-test passed!', 'Seasoned to perfection!', 'Cooked just right!'],
      wrong: ['Burnt it. Check the recipe below.', 'A pinch off. Taste the explanation.', 'Back to the prep station. Read the why below.'],
      perfect: ['Michelin-star score!', 'Every dish perfect!'],
      greet: ['Bonjour! Chef Clippy here. Tap me for kitchen tips.', 'Aprons on! Let\'s cook up some stats.'],
      finish: ['Module plated! Service done.'],
      tips: [
        'Seems you\'re cooking up a decision tree… split on the ingredient that sorts the dishes best.',
        '<b>Taste-test that answer!</b> Guess first, then check. Retrieval beats rereading the cookbook.',
        '<b>Spacing</b> is like marinating: short sessions over several days beat one long soak.',
        '<b>Mise en place:</b> recall the key formulas from memory before you start a problem.',
        'Mix the menu: <b>interleave</b> problem types like courses.',
        'Explain the recipe to a friend. Wherever you stall is a missing step.',
        'Overfitting is memorising one diner\'s order. Cook for the whole room.',
        'Burnt a dish? Fixing mistakes is how chefs (and memories) get better.'
      ]
    },
    football: {
      praise: ['Touchdown!', 'First down. Keep driving!', 'Great read of the defense!', 'Right on the numbers!'],
      wrong: ['Flag on the play. Review the explanation.', 'Incomplete pass. Run that play again!', 'Fumble, but you can recover. Read the why below.'],
      perfect: ['Perfect drive. Touchdown!', 'Undefeated season!'],
      greet: ['Coach Clippy on the sideline. Tap me for plays!', 'Huddle up! Let\'s run some drills.'],
      finish: ['Final whistle. Module done!'],
      tips: [
        'Seems you\'re studying the playbook… quiz yourself before checking the answer.',
        '<b>Run that play again!</b> Retrieval practice beats rereading the playbook.',
        '<b>Spacing:</b> spread your reps across the week instead of one marathon practice.',
        'Mix your drills: <b>interleave</b> problem types like a real game.',
        '<b>Watch the film:</b> review every wrong answer and why it was wrong.',
        'Explain the play to a teammate. Wherever you stall is a gap.',
        'Precision vs recall: blitz every down and you sack more QBs, but you get burned more too.',
        'Rest days matter. Sleep is when the reps sink in.'
      ]
    }
  };

  LINES.moto = {
    praise: ['Clean lap!', 'Perfect racing line!', 'Smooth shift. Correct!', 'Personal best!'],
    wrong: ['Lowside. Check the explanation.', 'Missed the apex. Read the why below.', 'Back to the pits. Tune it and try again.'],
    perfect: ['Pole position! Flawless lap.', 'Chequered flag. Perfect score!'],
    greet: ['Helmet on! Mechanic Clippy here. Tap me for tips.', 'Engine warm. Let\'s ride through some stats.'],
    finish: ['Chequered flag. Module done!'],
    tips: [
      'Seems you\'re tuning the engine… change one setting at a time and watch the lap time.',
      '<b>Shift up: next step!</b> But first recall the last one from memory.',
      '<b>Spacing:</b> short rides across the week beat one marathon trip.',
      'Mix the track: <b>interleave</b> problem types the way a circuit mixes corners.',
      '<b>Review the onboard footage:</b> go back over every wrong answer.',
      'Explain the setup to a fellow rider. Wherever you stall is a gap.',
      'Overfitting is a bike tuned for one track only. Test it on a new circuit.',
      'Rest days count. Sleep is when the laps sink in.'
    ]
  };

  const CSS = `
.sg-mascot{--sgm-size:72px;--sgm-accent:var(--accent,#e0115f);--sgm-line:#1a1a1a;position:fixed;z-index:900;
  right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + var(--sg-bottom-bar,0px) + env(safe-area-inset-bottom,0px));
  width:var(--sgm-size);height:var(--sgm-size);pointer-events:none;font:inherit}
@media (max-width:600px){.sg-mascot{--sgm-size:56px;right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(10px + var(--sg-bottom-bar,0px) + env(safe-area-inset-bottom,0px))}}
.sg-mascot[hidden]{display:none}
.sg-mascot .sgm-dot{pointer-events:auto;position:absolute;inset:0;width:100%;height:100%;min-width:44px;min-height:44px;padding:0;margin:0;border:0;
  background:none;cursor:pointer;border-radius:12px;-webkit-tap-highlight-color:transparent}
.sg-mascot .sgm-dot:focus-visible,.sg-mascot .sgm-min:focus-visible,.sg-mascot .sgm-bubble button:focus-visible{outline:3px solid var(--sgm-accent);outline-offset:2px}
.sg-mascot svg.sgm-svg{width:100%;height:100%;overflow:visible;display:block}
.sg-mascot .sgm-min{pointer-events:auto;position:absolute;left:-30px;top:-14px;width:44px;height:44px;padding:0;border:0;background:none;cursor:pointer;border-radius:50%}
.sg-mascot .sgm-min::before{content:"";position:absolute;left:12px;top:12px;width:20px;height:20px;border-radius:50%;background:#fff;
  border:1.5px solid #1a1a1a;box-sizing:border-box;opacity:.9}
.sg-mascot .sgm-min::after{content:"";position:absolute;left:17px;top:21px;width:10px;height:2px;background:#1a1a1a;border-radius:1px}
.sg-mascot .sgm-min:hover::before{opacity:1}
/* retro tooltip bubble: explicit colours so it reads in light AND dark themes */
.sg-mascot .sgm-bubble{pointer-events:auto;position:absolute;right:0;bottom:calc(100% + 12px);box-sizing:border-box;
  width:max-content;max-width:min(260px,calc(100vw - 24px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)));
  padding:10px 14px;border-radius:10px;background:#fffbd1;color:#111;border:1.5px solid #111;
  box-shadow:3px 4px 0 rgba(0,0,0,.25);font-size:14px;line-height:1.4;text-align:left;cursor:pointer;color-scheme:light;
  opacity:0;transform:translateY(6px) scale(.96);transform-origin:90% 100%;transition:opacity .18s ease,transform .18s ease;visibility:hidden}
.sg-mascot .sgm-bubble::after{content:"";position:absolute;right:calc(var(--sgm-size)/2 - 7px);bottom:-8px;width:12px;height:12px;background:#fffbd1;
  border-right:1.5px solid #111;border-bottom:1.5px solid #111;transform:rotate(45deg)}
.sg-mascot .sgm-bubble>.sgm-txt{max-height:min(40vh,240px);overflow:auto}
.sg-mascot .sgm-bubble.on{opacity:1;transform:none;visibility:visible}
.sg-mascot .sgm-bubble b,.sg-mascot .sgm-bubble strong{color:#111;font-weight:700}
.sg-mascot .sgm-bubble a{color:#0b4fb3}
.sg-mascot .sgm-btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.sg-mascot .sgm-btns:empty{display:none}
.sg-mascot .sgm-btns button{min-height:32px;padding:2px 12px;font:inherit;font-size:13px;color:#111;background:#fff;border:1.5px solid #111;border-radius:6px;cursor:pointer}
.sg-mascot .sgm-btns button:hover{background:#f1ecb8}
.sg-mascot .sgm-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* SVG parts */
.sg-mascot .sgm-ln{fill:none;stroke:var(--sgm-line);stroke-linecap:round;stroke-linejoin:round}
.sg-mascot .sgm-lnf{fill:var(--sgm-line)}
.sg-mascot .sgm-white{fill:#fff;stroke:var(--sgm-line);stroke-width:1.8}
.sg-mascot .sgm-fig,.sg-mascot .sgm-spin,.sg-mascot .sgm-tail,.sg-mascot .sgm-brows{transform-box:view-box}
.sg-mascot .sgm-fig{transform-origin:47px 92px;transition:transform .3s ease}
.sg-mascot .sgm-spin{transform-origin:52px 50px}
.sg-mascot .sgm-tail{transform-origin:72px 40px}
.sg-mascot .sgm-eyes,.sg-mascot .sgm-costume{transform-box:fill-box;transform-origin:center}
.sg-mascot .sgm-pupils,.sg-mascot .sgm-brows{transition:transform .2s ease}
.sg-mascot .sgm-think{opacity:0;transition:opacity .2s}
.sg-mascot .sgm-costume{display:none}
.sg-mascot .sgm-sweat{display:none}
.sg-mascot.skin-ddr .sgm-sweat{display:inline}
.sg-mascot.skin-ddr .sgm-fig{filter:drop-shadow(0 0 2.5px rgba(34,229,255,.85)) drop-shadow(0 0 6px rgba(255,61,165,.45))}
.sg-mascot.skin-gdr .sgm-paper path:first-child{fill:#f3e6c4}
.sg-mascot.lens-plain .sgm-c-plain,.sg-mascot.lens-food .sgm-c-food,.sg-mascot.lens-football .sgm-c-football,.sg-mascot.lens-moto .sgm-c-moto{display:inline}
/* static poses (apply with or without motion) */
.sg-mascot.m-happy .sgm-brows,.sg-mascot.m-cheer .sgm-brows{transform:translateY(-2px)}
.sg-mascot.m-thinking .sgm-pupils{transform:translate(1.5px,-2.5px)}
.sg-mascot.m-thinking .sgm-think{opacity:1}
.sg-mascot.m-oops .sgm-pupils{transform:translate(0,1.5px)}
.sg-mascot.m-oops .sgm-fig{transform:rotate(4deg)}
.sg-mascot.m-wave .sgm-fig{transform:rotate(6deg)}
.sg-mascot.m-wave .sgm-tail{transform:rotate(-25deg)}
.sg-mascot.m-point .sgm-fig{transform:rotate(-12deg)}
.sg-mascot.m-point .sgm-pupils{transform:translate(-2px,-1.5px)}
.sg-mascot.is-min{--sgm-size:44px}
.sg-mascot.is-min .sgm-min,.sg-mascot.is-min .sgm-bubble,.sg-mascot.is-min .sgm-think,.sg-mascot.is-min .sgm-paper,.sg-mascot.is-min .sgm-shadow{display:none}
.sg-mascot.is-min .sgm-dot{background:#fffbd1;box-shadow:0 2px 10px rgba(0,0,0,.25);border:1.5px solid #111;border-radius:50%;padding:3px;box-sizing:border-box}
.sg-mascot .sgm-confetti{position:absolute;left:50%;top:35%;width:0;height:0;overflow:visible;pointer-events:none}
.sg-mascot .sgm-confetti svg{position:absolute;left:-5px;top:-5px;width:10px;height:10px;overflow:visible}
/* motion (only when the user allows it) */
@media (prefers-reduced-motion:no-preference){
  .sg-mascot.m-idle .sgm-fig{animation:sgm-sway 4.4s ease-in-out infinite}
  .sg-mascot .sgm-eyes{animation:sgm-blink 5.2s infinite}
  .sg-mascot.m-idle .sgm-brows{animation:sgm-brow 9s ease-in-out infinite}
  .sg-mascot.m-thinking .sgm-brows{animation:sgm-brow 2.4s ease-in-out infinite}
  .sg-mascot.m-happy .sgm-fig{animation:sgm-bounce .5s ease-out 2}
  .sg-mascot.m-cheer .sgm-fig{animation:sgm-jump .7s cubic-bezier(.3,.7,.4,1) 2}
  .sg-mascot.m-oops .sgm-fig{animation:sgm-wobble .6s ease-in-out 1}
  .sg-mascot.m-wave .sgm-tail{animation:sgm-wiggle .32s ease-in-out 6 alternate}
  .sg-mascot.m-point .sgm-fig{animation:sgm-lean .7s ease-in-out 2 alternate}
  .sg-mascot.m-thinking .sgm-think circle{animation:sgm-dots 1.2s ease-in-out infinite}
  .sg-mascot.m-thinking .sgm-think circle:nth-child(2){animation-delay:.2s}
  .sg-mascot.m-thinking .sgm-think circle:nth-child(3){animation-delay:.4s}
  .sg-mascot.m-idle.f-tap .sgm-fig{animation:sgm-tap 1.1s ease-in-out 1}
  .sg-mascot.m-idle.f-loop .sgm-spin{animation:sgm-loop 1.1s cubic-bezier(.45,0,.3,1) 1}
  .sg-mascot .sgm-costume.pop{animation:sgm-pop-in .45s cubic-bezier(.3,1.6,.5,1) 1}
  .sg-mascot .sgm-confetti svg{animation:sgm-burst .9s cubic-bezier(.2,.7,.3,1) forwards}
}
@keyframes sgm-sway{0%,100%{transform:rotate(-2.5deg)}50%{transform:rotate(2.5deg)}}
@keyframes sgm-blink{0%,93%,100%{transform:scaleY(1)}95.5%{transform:scaleY(.1)}}
@keyframes sgm-brow{0%,58%,72%,100%{transform:translateY(0)}62%,68%{transform:translateY(-2.5px)}}
@keyframes sgm-bounce{0%,100%{transform:translateY(0)}40%{transform:translateY(-9px)}70%{transform:translateY(0) scale(1.04,.96)}}
@keyframes sgm-jump{0%,100%{transform:translateY(0)}15%{transform:translateY(2px) scale(1.05,.93)}50%{transform:translateY(-18px) scale(.97,1.04)}85%{transform:translateY(0) scale(1.04,.96)}}
@keyframes sgm-wobble{0%,100%{transform:rotate(4deg)}20%{transform:rotate(-7deg)}40%{transform:rotate(7deg)}60%{transform:rotate(-4deg)}80%{transform:rotate(3deg)}}
@keyframes sgm-wiggle{from{transform:rotate(-10deg)}to{transform:rotate(-38deg)}}
@keyframes sgm-lean{from{transform:rotate(-8deg)}to{transform:rotate(-15deg)}}
@keyframes sgm-tap{0%,100%{transform:rotate(0)}25%,65%{transform:rotate(-5deg) translateY(1px)}45%,85%{transform:rotate(-2deg) translateY(-2px)}}
@keyframes sgm-loop{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
@keyframes sgm-dots{0%,100%{opacity:.3}50%{opacity:1}}
@keyframes sgm-pop-in{0%{transform:scale(.2) translateY(-6px);opacity:0}100%{transform:none;opacity:1}}
@keyframes sgm-burst{0%{transform:translate(0,0) scale(.3);opacity:1}70%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(1);opacity:0}}
@media (prefers-reduced-motion:reduce){.sg-mascot *,.sg-mascot{animation:none!important;transition:none!important}}
@media print{.sg-mascot{display:none!important}}
`;

  const MOUTH = {
    idle: 'M48.5 28.5 Q52 31 55.5 28.5',
    happy: 'M47.5 27.5 Q52 33.5 56.5 27.5 Z',
    cheer: 'M47 27 Q52 35 57 27 Z',
    thinking: 'M49.5 29.5 Q52 28.7 54.5 29.3',
    oops: 'M48 30 Q50 28 52 29.8 Q54 31.6 56 29.5',
    wave: 'M48 28 Q52 32 56 28',
    point: 'M48.5 28.5 Q52 31 55.5 28.5'
  };
  const BROWS = {
    def: 'M43.5 15.5 Q47 14 50.5 15.5 M53.5 15.5 Q57 14 60.5 15.5',
    oops: 'M43.5 14.8 L50 16.8 M60.5 14.8 L54 16.8',
    thinking: 'M43.5 15.8 Q47 14.8 50.5 15.8 M53.5 14.2 Q57 12.4 60.5 14.2'
  };
  // colour-coated wire per lens (static gradients; userSpaceOnUse so straight segments render)
  const WIRE = {
    plain: ['#8fdcd5', '#1f8a8a', '#5cc2ba', '#135e5e'],
    food: ['#ffd39c', '#e07a1f', '#f7b067', '#97480b'],
    football: ['#a6e3a9', '#2f7d3a', '#78c47c', '#1d5224'],
    moto: ['#eef1f4', '#6b7280', '#c3c9d1', '#2f343b'],
    // skins override the lens tint: GDR = 70s orange/brown enamel, DDR = neon arcade wire
    gdr: ['#ffcf8a', '#d9731c', '#b8662a', '#6b3a17'],
    ddr: ['#ff9ad1', '#ff3da5', '#22e5ff', '#b794ff'],
    // Minimal: neutral graphite wire
    min: ['#d4d7dd', '#5b616b', '#a3a8b1', '#2b2f36']
  };
  const SKINS = ['gdr', 'ddr', 'min'];

  // ---- state ----
  let root = null, dotBtn = null, minBtn = null, bubble = null, bubbleText = null, bubbleBtns = null, live = null;
  let mouth = null, brows = null, wirePaths = [], costumes = {};
  let minimised = false, hiddenFlag = false, currentMood = 'idle', lens = 'plain', unsubLens = null, skin = '', skinBound = false;
  let moodTimer = 0, hideTimer = 0, typeTimer = 0, fidgetTimer = 0, speaking = false;
  const tipIdx = { plain: -1, food: -1, football: -1, moto: -1 };
  const queue = [];

  function loadState() { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); minimised = !!(s && s.min); } catch (e) { minimised = false; } }
  function saveState() { try { localStorage.setItem(KEY, JSON.stringify({ min: minimised })); } catch (e) {} }
  function reduced() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function lines() { return LINES[lens] || LINES.plain; }
  function normLens(l) { return LENSES.indexOf(l) >= 0 ? l : 'plain'; }
  function s(tag, attrs, kids) {
    const el = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (kids) kids.forEach(k => k && el.appendChild(k));
    return el;
  }

  function injectCSS() {
    if (document.getElementById('sg-mascot-css')) return;
    const st = document.createElement('style'); st.id = 'sg-mascot-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function grad(id, c) {
    return s('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 28, y1: 0, x2: 76, y2: 20 }, [
      s('stop', { offset: '0', 'stop-color': c[0] }), s('stop', { offset: '.35', 'stop-color': c[1] }),
      s('stop', { offset: '.6', 'stop-color': c[2] }), s('stop', { offset: '1', 'stop-color': c[3] })
    ]);
  }

  // Wire geometry (viewBox 0 0 100 100). Face sits inside the big top loop; the wire clips onto the paper.
  const WIRE_D = 'M44 60 L44 42 A8 8 0 0 1 60 42 L60 80 A14 14 0 0 1 32 80 L32 28 A20 20 0 0 1 72 28 L72 40';
  const TAIL_D = 'M72 40 L72 64';

  function wire(d) {
    const g = s('g', {});
    g.appendChild(s('path', { class: 'sgm-ln', d, 'stroke-width': '6.4' }));                 // dark edge
    const p = s('path', { d, fill: 'none', 'stroke-width': '3.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', stroke: 'url(#sgm-wire-plain)' });
    wirePaths.push(p); g.appendChild(p);                                                      // metallic body
    g.appendChild(s('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': '1', opacity: '.7', 'stroke-linecap': 'round', transform: 'translate(-.7 -.7)' })); // light edge
    return g;
  }

  function buildCostumes() {
    costumes.plain = s('g', { class: 'sgm-costume sgm-c-plain' }, [ // lab goggles
      s('path', { class: 'sgm-ln', d: 'M36 21 L42 21 M62 21 L68 21', 'stroke-width': '2.6', style: 'stroke:#3a6ea5' }),
      s('circle', { cx: 47, cy: 21, r: 5.2, class: 'sgm-ln', 'stroke-width': '2', style: 'fill:#bfe3ff;fill-opacity:.35' }),
      s('circle', { cx: 57, cy: 21, r: 5.2, class: 'sgm-ln', 'stroke-width': '2', style: 'fill:#bfe3ff;fill-opacity:.35' }),
      s('path', { d: 'M44 18.6 Q45.4 17.2 47.4 17.4', fill: 'none', stroke: '#fff', 'stroke-width': '1.1', 'stroke-linecap': 'round' })
    ]);
    costumes.food = s('g', { class: 'sgm-costume sgm-c-food' }, [ // chef's toque + neckerchief
      s('circle', { cx: 44, cy: 1.5, r: 6.5, class: 'sgm-white' }),
      s('circle', { cx: 60, cy: 1.5, r: 6.5, class: 'sgm-white' }),
      s('circle', { cx: 52, cy: -2.5, r: 7.5, class: 'sgm-white' }),
      s('rect', { x: 41, y: 1.5, width: 22, height: 8.5, rx: 1.5, class: 'sgm-white' }),
      s('path', { class: 'sgm-ln', d: 'M47 3 L47 9 M52 3 L52 9 M57 3 L57 9', 'stroke-width': '.9', opacity: '.35' }),
      s('path', { d: 'M30 46 L62 46 L46 58 Z', fill: '#d9480f', class: 'sgm-ln', 'stroke-width': '1.8', style: 'fill:#d9480f' }),
      s('circle', { cx: 40, cy: 49, r: 1.1, fill: '#fff' }), s('circle', { cx: 50, cy: 49, r: 1.1, fill: '#fff' }), s('circle', { cx: 45, cy: 53, r: 1.1, fill: '#fff' }),
      s('circle', { cx: 61, cy: 46, r: 2.4, fill: '#d9480f', class: 'sgm-ln', 'stroke-width': '1.5', style: 'fill:#d9480f' })
    ]);
    costumes.football = s('g', { class: 'sgm-costume sgm-c-football' }, [ // helmet shell, stripe, face mask, eye black
      s('path', { class: 'sgm-ln', d: 'M27.5 31 A24.5 24.5 0 0 1 76.5 31', 'stroke-width': '12', 'stroke-linecap': 'butt' }),
      s('path', { d: 'M27.5 31 A24.5 24.5 0 0 1 76.5 31', fill: 'none', 'stroke-width': '9', style: 'stroke:var(--sgm-accent)' }),
      s('path', { d: 'M52 6.5 L52 2', fill: 'none', stroke: '#fff', 'stroke-width': '2.4' }),
      s('path', { d: 'M33 15 A22 22 0 0 1 42 9', fill: 'none', stroke: '#fff', 'stroke-width': '1.4', opacity: '.6', 'stroke-linecap': 'round' }),
      s('circle', { cx: 28.5, cy: 31, r: 2.2, class: 'sgm-lnf' }),
      s('path', { class: 'sgm-ln', d: 'M29 31 Q34 37 40 35.5 L64 35.5 Q70 37 75 31 M38 31.5 L38 37 M46 33 L46 36 M58 33 L58 36 M66 31.5 L66 37', 'stroke-width': '1.8', style: 'stroke:#9aa3ad' }),
      s('rect', { x: 43.8, y: 25.4, width: 6.4, height: 1.6, rx: .8, class: 'sgm-lnf' }),
      s('rect', { x: 53.8, y: 25.4, width: 6.4, height: 1.6, rx: .8, class: 'sgm-lnf' })
    ]);
    costumes.moto = s('g', { class: 'sgm-costume sgm-c-moto' }, [ // leather collar, open-face helmet + goggles, tiny wrench
      s('path', { d: 'M36 37.5 L50 40 L42 50 Z M68 37.5 L54 40 L62 50 Z', class: 'sgm-ln', 'stroke-width': '1.6', style: 'fill:#5a3420' }),
      s('path', { d: 'M40 41 L44.5 46 M64 41 L59.5 46', stroke: '#c98b5a', 'stroke-width': '.9', fill: 'none', 'stroke-dasharray': '1.4 1.2' }),
      s('path', { class: 'sgm-ln', d: 'M30 30 A22 22 0 0 1 74 30', 'stroke-width': '11', 'stroke-linecap': 'butt' }),
      s('path', { d: 'M30 30 A22 22 0 0 1 74 30', fill: 'none', 'stroke-width': '8', stroke: '#c9ced6' }),
      s('path', { d: 'M34 20 A19 19 0 0 1 46 10', fill: 'none', stroke: '#fff', 'stroke-width': '1.6', opacity: '.75', 'stroke-linecap': 'round' }),
      s('path', { class: 'sgm-ln', d: 'M38 12 L66 12', 'stroke-width': '2.2', style: 'stroke:#3b3f46' }),
      s('circle', { cx: 46, cy: 10.5, r: 3.8, class: 'sgm-ln', 'stroke-width': '1.8', style: 'fill:#ffb347' }),
      s('circle', { cx: 58, cy: 10.5, r: 3.8, class: 'sgm-ln', 'stroke-width': '1.8', style: 'fill:#ffb347' }),
      s('circle', { cx: 44.8, cy: 9.3, r: 1, fill: '#fff' }), s('circle', { cx: 56.8, cy: 9.3, r: 1, fill: '#fff' }),
      s('g', { transform: 'rotate(40 82 62)' }, [
        s('rect', { x: 80.8, y: 55, width: 2.6, height: 11, rx: 1.2, class: 'sgm-ln', 'stroke-width': '1.2', style: 'fill:#c9ced6' }),
        s('path', { d: 'M79 55 A4 4 0 1 1 85.2 55 L83.4 55 L83.4 52.6 L80.8 52.6 L80.8 55 Z', class: 'sgm-ln', 'stroke-width': '1.2', style: 'fill:#c9ced6' })
      ])
    ]);
    return s('g', {}, [costumes.food, costumes.football, costumes.moto, costumes.plain]);
  }

  function buildSvg() {
    wirePaths = []; costumes = {};
    mouth = s('path', { class: 'sgm-ln', d: MOUTH.idle, 'stroke-width': '1.8' });
    brows = s('path', { class: 'sgm-ln sgm-brows', d: BROWS.def, 'stroke-width': '2.2' });
    // round face badge clipped into the top loop (Clippy's signature look)
    const badge = s('g', { class: 'sgm-badge' }, [
      s('circle', { cx: 52, cy: 22, r: 13.5, class: 'sgm-white', 'stroke-width': '2.2' }),
      s('path', { d: 'M41 26 A12 12 0 0 0 63 26', fill: 'none', stroke: '#000', 'stroke-width': '2.2', opacity: '.07' })
    ]);
    const eyes = s('g', { class: 'sgm-eyes' }, [
      s('ellipse', { class: 'sgm-lnf', cx: 47.4, cy: 21.4, rx: 2.5, ry: 3.1 }), s('circle', { cx: 48.2, cy: 20.2, r: .9, fill: '#fff' }),
      s('ellipse', { class: 'sgm-lnf', cx: 56.6, cy: 21.4, rx: 2.5, ry: 3.1 }), s('circle', { cx: 57.4, cy: 20.2, r: .9, fill: '#fff' })
    ]);
    eyes.setAttribute('class', 'sgm-eyes sgm-pupils');
    const costumeGroup = buildCostumes();
    // the neckerchief should sit behind the face but over the wire; helmet/goggles/toque over everything: keep order simple.
    return s('svg', { class: 'sgm-svg', viewBox: '0 0 100 100', 'aria-hidden': 'true', focusable: 'false' }, [
      s('defs', {}, ['plain', 'food', 'football', 'moto', 'gdr', 'ddr', 'min'].map(k => grad('sgm-wire-' + k, WIRE[k]))),
      s('ellipse', { class: 'sgm-shadow', cx: 50, cy: 97, rx: 34, ry: 2.6, fill: '#000', opacity: '.12' }),
      s('g', { class: 'sgm-paper' }, [
        s('path', { d: 'M16 96 L84 96 L78 76 L22 76 Z', class: 'sgm-white', 'stroke-width': '1.8' }),
        s('path', { class: 'sgm-ln', d: 'M27 81 L58 81 M26 86 L66 86 M24.5 91 L52 91', 'stroke-width': '1.2', opacity: '.3' })
      ]),
      s('g', { class: 'sgm-fig' }, [
        s('g', { class: 'sgm-spin' }, [
          s('ellipse', { class: 'sgm-lnf', cx: 37, cy: 94.5, rx: 5, ry: 2.4 }),
          s('ellipse', { class: 'sgm-lnf', cx: 56, cy: 94.5, rx: 5, ry: 2.4 }),
          wire(WIRE_D),
          s('g', { class: 'sgm-tail' }, [wire(TAIL_D)]),
          s('g', { class: 'sgm-sweat' }, [
            s('rect', { x: 26.5, y: 52, width: 11, height: 8, rx: 2.6, class: 'sgm-ln', 'stroke-width': '1.6', style: 'fill:#ff3da5' }),
            s('path', { d: 'M27.5 56 H36.5', stroke: '#22e5ff', 'stroke-width': '1.8', fill: 'none' })
          ]),
          badge, eyes, brows, mouth,
          costumeGroup
        ])
      ]),
      s('g', { class: 'sgm-think' }, [
        s('circle', { cx: 80, cy: 18, r: 2, class: 'sgm-lnf' }),
        s('circle', { cx: 87, cy: 12, r: 2.5, class: 'sgm-lnf' }),
        s('circle', { cx: 95, cy: 5, r: 3, class: 'sgm-lnf' })
      ])
    ]);
  }

  function applyLens(l, animate) {
    lens = normLens(l);
    if (!root) return;
    LENSES.forEach(x => root.classList.remove('lens-' + x));
    root.classList.add('lens-' + lens);
    paintWire();
    const c = costumes[lens];
    if (c && animate && !reduced()) { c.classList.remove('pop'); void root.offsetWidth; c.classList.add('pop'); setTimeout(() => c.classList.remove('pop'), 600); }
  }

  function paintWire() {
    const k = SKINS.indexOf(skin) >= 0 ? skin : lens;
    wirePaths.forEach(p => p.setAttribute('stroke', 'url(#sgm-wire-' + k + ')'));
  }
  function readSkin() {
    try { if (typeof SG.skin === 'function') return SG.skin(); } catch (e) {}
    try { return document.documentElement.getAttribute('data-skin') || ''; } catch (e) { return ''; }
  }
  function applySkin(k) {
    skin = SKINS.indexOf(k) >= 0 ? k : '';
    if (!root) return;
    SKINS.forEach(x => root.classList.remove('skin-' + x));
    if (skin) root.classList.add('skin-' + skin);
    paintWire();
  }
  function onSkinEvent(e) { applySkin((e && e.detail && e.detail.skin) || readSkin()); }

  function applyMin() {
    if (!root) return;
    root.classList.toggle('is-min', minimised);
    dotBtn.setAttribute('aria-label', minimised ? 'Show ' + NAME + ', your study helper' : NAME + ', your study helper: tap for a study tip');
    dotBtn.setAttribute('aria-expanded', String(!minimised));
    if (minimised) { clearSpeech(); queue.length = 0; setMood('idle'); }
  }

  function subscribeLens() {
    if (unsubLens) { try { unsubLens(); } catch (e) {} unsubLens = null; }
    if (typeof SG.onLens === 'function') { try { unsubLens = SG.onLens(l => applyLens(l, true)); } catch (e) { unsubLens = null; } }
  }

  function mount(parentEl) {
    if (typeof document === 'undefined') return api;
    const parent = parentEl && parentEl.appendChild ? parentEl : document.body;
    if (root) { // re-mount: move and re-subscribe
      if (root.parentNode !== parent) parent.appendChild(root);
      subscribeLens();
      try { applyLens(typeof SG.lens === 'function' ? SG.lens() : lens, false); } catch (e) {}
      applySkin(readSkin());
      return api;
    }
    injectCSS(); loadState();
    root = document.createElement('div');
    root.className = 'sg-mascot m-idle';
    live = document.createElement('div'); live.className = 'sgm-sr'; live.setAttribute('aria-live', 'polite'); live.setAttribute('role', 'status');
    bubble = document.createElement('div'); bubble.className = 'sgm-bubble';
    bubbleText = document.createElement('div'); bubbleText.className = 'sgm-txt'; bubbleText.setAttribute('aria-hidden', 'true');
    bubbleBtns = document.createElement('div'); bubbleBtns.className = 'sgm-btns';
    bubble.append(bubbleText, bubbleBtns);
    bubble.addEventListener('click', (e) => { if (e.target && e.target.closest && e.target.closest('.sgm-btns')) return; nextMessage(); });
    dotBtn = document.createElement('button'); dotBtn.type = 'button'; dotBtn.className = 'sgm-dot';
    dotBtn.appendChild(buildSvg());
    dotBtn.addEventListener('click', onDotClick);
    minBtn = document.createElement('button'); minBtn.type = 'button'; minBtn.className = 'sgm-min';
    minBtn.setAttribute('aria-label', 'Minimise ' + NAME); minBtn.title = 'Minimise';
    minBtn.addEventListener('click', (e) => { e.stopPropagation(); minimised = true; saveState(); applyMin(); try { dotBtn.focus(); } catch (er) {} });
    root.append(bubble, live, minBtn, dotBtn);
    parent.appendChild(root);
    try { applyLens(typeof SG.lens === 'function' ? SG.lens() : 'plain', false); } catch (e) { applyLens('plain', false); }
    subscribeLens();
    applySkin(readSkin());
    if (!skinBound) { document.addEventListener('sg:skin', onSkinEvent); skinBound = true; }
    setMood('idle');
    applyMin();
    if (hiddenFlag) root.hidden = true;
    scheduleFidget();
    return api;
  }

  function sfx(name) { try { if (SG.sfx && typeof SG.sfx.play === 'function') SG.sfx.play(name); } catch (e) {} }

  function onDotClick() {
    sfx('click');
    if (minimised) { minimised = false; saveState(); applyMin(); say(pick(lines().greet), { mood: 'wave' }); return; }
    const t = lines().tips, i = tipIdx[lens];
    tipIdx[lens] = i < 0 ? Math.floor(Math.random() * t.length) : (i + 1 + Math.floor(Math.random() * (t.length - 1))) % t.length;
    queue.length = 0; clearSpeech();
    say(t[tipIdx[lens]], { mood: 'point', duration: 9000 });
  }

  // ---- idle fidgets (tap on the paper / loop-de-loop) ----
  function scheduleFidget() {
    clearTimeout(fidgetTimer);
    fidgetTimer = setTimeout(() => {
      if (root && currentMood === 'idle' && !minimised && !hiddenFlag && !reduced()) {
        const cls = Math.random() < 0.65 ? 'f-tap' : 'f-loop';
        root.classList.add(cls);
        setTimeout(() => root && root.classList.remove(cls), 1200);
      }
      scheduleFidget();
    }, 14000 + Math.random() * 12000);
  }

  // ---- moods ----
  function setMood(m) {
    if (!root) return;
    if (MOODS.indexOf(m) < 0) m = 'idle';
    clearTimeout(moodTimer);
    MOODS.forEach(x => root.classList.remove('m-' + x));
    root.classList.remove('f-tap', 'f-loop');
    void root.offsetWidth; // restart CSS animations when re-applying the same mood
    root.classList.add('m-' + m);
    currentMood = m;
    mouth.setAttribute('d', MOUTH[m] || MOUTH.idle);
    mouth.style.fill = (m === 'happy' || m === 'cheer') ? 'var(--sgm-line)' : 'none';
    brows.setAttribute('d', BROWS[m] || BROWS.def);
    if (m === 'cheer') confetti();
    if (m !== 'idle' && m !== 'thinking') moodTimer = setTimeout(() => { if (!speaking) setMood('idle'); else moodTimer = setTimeout(() => setMood('idle'), 1500); }, m === 'cheer' ? 2600 : 2200);
  }
  function mood(m) { if (!root) return api; setMood(m); return api; }

  function confetti() {
    if (!root || reduced() || minimised) return;
    const box = document.createElement('div'); box.className = 'sgm-confetti';
    const cols = ['#e0115f', '#1f77b4', '#2ca02c', '#ff9f1c', '#9467bd', '#17becf'];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4, d = 40 + Math.random() * 30;
      const fill = `fill:var(--c${(i % 6) + 1},${cols[i % 6]})`;
      const el = s('svg', { viewBox: '0 0 10 10' }, [
        i % 3 === 0 ? s('rect', { x: 2, y: 2, width: 6, height: 6, rx: 1, style: fill }) : s('circle', { cx: 5, cy: 5, r: 3 + (i % 2), style: fill })
      ]);
      el.style.setProperty('--dx', (Math.cos(a) * d).toFixed(1) + 'px');
      el.style.setProperty('--dy', (Math.sin(a) * d - 18).toFixed(1) + 'px');
      el.style.animationDelay = (Math.random() * 0.08).toFixed(2) + 's';
      box.appendChild(el);
    }
    root.appendChild(box);
    setTimeout(() => box.remove(), 1200);
  }

  // ---- speech ----
  function clearSpeech() {
    clearTimeout(hideTimer); clearTimeout(typeTimer); speaking = false;
    if (bubble) bubble.classList.remove('on');
  }
  function nextMessage() {
    clearSpeech();
    if (queue.length) setTimeout(playNext, 120);
  }
  function playNext() {
    if (!root || speaking || !queue.length) return;
    if (minimised || hiddenFlag) { queue.length = 0; return; }
    const msg = queue.shift();
    speaking = true;
    if (msg.mood) setMood(msg.mood);
    bubble.style.width = ''; bubbleText.style.minHeight = '';
    bubbleText.innerHTML = msg.html;
    bubbleBtns.textContent = '';
    (msg.buttons || []).slice(0, 3).forEach(b => {
      if (!b || !b.label) return;
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = String(b.label);
      btn.addEventListener('click', (e) => { e.stopPropagation(); try { b.onClick && b.onClick(); } catch (er) { console.error(er); } nextMessage(); });
      bubbleBtns.appendChild(btn);
    });
    live.textContent = '';
    live.textContent = bubbleText.textContent;
    bubble.classList.add('on');
    const plain = bubbleText.textContent || '';
    const base = msg.duration > 0 ? msg.duration : Math.min(11000, 4200 + plain.length * 45);
    let dur = bubbleBtns.childNodes.length ? Math.max(base, 12000) : base;
    // lesson pages stay calm: no lingering bubble, every message fades within a few seconds
    try { if (!bubbleBtns.childNodes.length && document.querySelector('.module.lesson')) dur = Math.min(dur, 5000); } catch (e) {}
    const done = () => { hideTimer = setTimeout(() => { clearSpeech(); if (queue.length) setTimeout(playNext, 250); }, dur); };
    if (reduced()) { done(); return; }
    // lock the bubble to the size of the full message first, so the box never shows a half-height
    // frame that looks like clipped text while the typewriter runs (and doesn't reflow every tick)
    try { const bw = bubble.offsetWidth, th = bubbleText.offsetHeight; if (bw) bubble.style.width = bw + 'px'; if (th) bubbleText.style.minHeight = th + 'px'; } catch (e) {}
    // typewriter: blank text nodes then reveal char-by-char
    const nodes = []; const w = document.createTreeWalker(bubbleText, 4 /* SHOW_TEXT */);
    let t; while ((t = w.nextNode())) { nodes.push({ n: t, full: t.nodeValue }); t.nodeValue = ''; }
    let ni = 0, ci = 0; const step = Math.max(8, Math.min(28, 1200 / Math.max(1, plain.length)));
    const tick = () => {
      if (!speaking) return;
      let k = 2;
      while (k-- > 0 && ni < nodes.length) {
        const cur = nodes[ni]; ci++; cur.n.nodeValue = cur.full.slice(0, ci);
        if (ci >= cur.full.length) { ni++; ci = 0; }
      }
      if (ni < nodes.length) typeTimer = setTimeout(tick, step); else done();
    };
    tick();
  }
  /** say(htmlOrText, {mood, duration, buttons:[{label, onClick}]}) */
  function say(text, opts) {
    if (!root || text == null) return api;
    opts = opts || {};
    if (minimised || hiddenFlag) { if (opts.mood) setMood(opts.mood); return api; }
    queue.push({ html: String(text), mood: opts.mood, duration: +opts.duration || 0, buttons: Array.isArray(opts.buttons) ? opts.buttons : null });
    if (queue.length > 4) queue.splice(0, queue.length - 4);
    playNext();
    return api;
  }

  function react(ev) {
    if (!root) return api;
    const L = lines();
    if (ev === 'correct' || ev === 'wrong' || ev === 'perfect') sfx(ev);
    switch (ev) {
      case 'correct': return say(pick(L.praise), { mood: 'happy', duration: 2600 });
      case 'wrong': return say(pick(L.wrong), { mood: 'oops', duration: 4200 });
      case 'perfect': return say(pick(L.perfect), { mood: 'cheer', duration: 4000 });
      case 'start': return say(pick(L.greet), { mood: 'wave' });
      case 'finish': return say(pick(L.finish), { mood: 'cheer', duration: 4000 });
      default: return api;
    }
  }

  function hide() { hiddenFlag = true; if (root) { root.hidden = true; clearSpeech(); queue.length = 0; } return api; }
  function show() { hiddenFlag = false; if (root) root.hidden = false; return api; }
  function muted() { if (!root) loadState(); return minimised; }

  // ---- Dresden flavour: mixed into every lens ----
  const DRESDEN = {
    praise: ['Exzellent! Certified Exzellenzuniversität answer.', 'Correct, and faster than the Waldschlößchenbrücke debate.', 'Right! That one\'s Exzellenzstrategie material.'],
    wrong: ['Even the Elbe floods sometimes. Read the why below.', 'Wrong, but at least it didn\'t cost a UNESCO title.', 'The Frauenkirche was rebuilt from rubble. Your answer can be too.'],
    perfect: ['Exzellenzuniversität-grade! Somewhere the rector sheds a tear.', 'Flawless. You\'ve earned a slice of Stollen.'],
    tips: [
      'Studying in the SLUB? Get there before 9 or forget about a seat.',
      'Fun fact: the Blaues Wunder bridge is green. Labels can lie, so always check your data.',
      'Stuck? Walk along the Elbwiesen and explain it out loud. The ducks are excellent listeners.',
      'Finish this module, then reward yourself with a Glühwein at the Striezelmarkt. Running since 1434, so it\'s well tested.'
    ]
  };
  Object.keys(LINES).forEach(k => Object.keys(DRESDEN).forEach(t => { if (Array.isArray(LINES[k][t])) LINES[k][t] = LINES[k][t].concat(DRESDEN[t]); }));

  const api = { mount, say, mood, react, hide, show, muted, name: NAME, lines: LINES };
  // `tips` stays a live getter for the current lens (kept for API compatibility)
  Object.defineProperty(api, 'tips', { enumerable: true, get() { return lines().tips; } });
  SG.mascot = api;
})();
