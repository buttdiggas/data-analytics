/* scenes.js — SG.scene: shared illustrated scene kit (kitchen / gridiron / motorcycle workshop / plain).
   Loaded right after sg-base.js. API (see CONTRACT.md "v3 additions"):
     SG.scene.world()                       -> 'food'|'football'|'moto'|'plain'
     SG.scene.role(parent, role, opts)      -> appended SVG <g>, centred at (x,y), size ≈ px height
         roles : item learner judge container measure target feature background
         states: good bad neutral highlight
         opts  : {x, y, size, state, world, label, cls, w, h, value}
                 background: (x,y) = TOP-LEFT of the band (default 0,0), w × h (default svg width × size).
                 container with w & h: draws a w×h region (tray / end zone / pit box / group) centred at (x,y).
                 measure: needle/thermometer level from opts.value (0..1) or parsed from opts.label.
     SG.scene.words(world)                  -> noun map
     SG.scene.onWorld(cb)                   -> unsubscribe; cb(world) on lens change
     SG.scene.icon(world)                   -> small inline SVG string
   Art: 100-unit symbols (centred at 0,0, ground at y≈46) defined once per <svg> root in a lazy <defs>,
   stamped with <use>. Never throws: unknown role/world -> neutral glyph. */
(function () {
  'use strict';
  if (!window.SG) return;
  const SG = window.SG;
  const NS = 'http://www.w3.org/2000/svg';
  const XL = 'http://www.w3.org/1999/xlink';
  const WORLDS = ['plain', 'food', 'football', 'moto'];
  const ROLES = ['item', 'learner', 'judge', 'container', 'measure', 'target', 'feature', 'background'];
  const STATES = ['good', 'bad', 'neutral', 'highlight'];

  /* ---------- fixed material colours (read on light and dark) ---------- */
  const TOM = '#e5483b', CRUST = '#c98a4b', LEATHER = '#7a4a26', CHROME = '#b9c1ca', ASPH = '#3a3f47',
    TURF = '#3f8f4a', SKIN = '#e0a67c', SKIN2 = '#b97a52', DARK = '#2a2d34', GOLD = '#e3b341', PAPER = '#fbf7ee',
    WOOD = '#c39463', YEL = '#f5c400', SH = 'rgba(0,0,0,.2)', HL = 'rgba(255,255,255,.55)', OUT = 'rgba(0,0,0,.28)';
  const SC = d => `var(--sc,${d})`;
  const gshadow = (rx = 30) => `<ellipse cx="0" cy="46" rx="${rx}" ry="4.5" fill="rgba(0,0,0,.16)"/>`;
  const ball = (x, y, r = 0, s = 1) => `<g transform="translate(${x},${y}) rotate(${r}) scale(${s})"><ellipse rx="9" ry="5.6" fill="${LEATHER}"/><path d="M-6,-3 Q0,-5 6,-3" stroke="${HL}" stroke-width="1.4" fill="none"/><path d="M-4,0 H4 M-2,-1.7 V1.7 M0,-1.7 V1.7 M2,-1.7 V1.7" stroke="#fff" stroke-width="1"/></g>`;
  const check = (x, y, s = 1, c = '#fff') => `<path transform="translate(${x},${y}) scale(${s})" d="M-4,0 L-1,3.5 L5,-4" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const cross = (x, y, s = 1, c = '#fff') => `<path transform="translate(${x},${y}) scale(${s})" d="M-3.6,-3.6 L3.6,3.6 M3.6,-3.6 L-3.6,3.6" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`;

  /* ---------- person builder ---------- */
  function person(p) {
    const top = p.top, skin = p.skin || SKIN, st = p.stroke ? ` stroke="${p.stroke}" stroke-width="1.2"` : '';
    const rightArm = p.arm != null ? p.arm : `<rect x="20" y="-14" width="8" height="27" rx="4" fill="${p.sleeve || top}"${st}/><circle cx="24" cy="14" r="4.2" fill="${skin}"/>`;
    return gshadow(22) + (p.back || '') +
      `<rect x="-12" y="14" width="10" height="29" rx="4" fill="${p.legs}"/><rect x="2" y="14" width="10" height="29" rx="4" fill="${p.legs}"/>` +
      `<rect x="2" y="14" width="4" height="29" fill="${SH}"/>` +
      `<ellipse cx="-7" cy="43.5" rx="7.5" ry="3.2" fill="${DARK}"/><ellipse cx="8" cy="43.5" rx="7.5" ry="3.2" fill="${DARK}"/>` +
      (p.leftArm != null ? p.leftArm : `<rect x="-28" y="-14" width="8" height="27" rx="4" fill="${p.sleeve || top}"${st}/><circle cx="-24" cy="14" r="4.2" fill="${skin}"/>`) +
      `<path d="M-20,-6 Q-20,-18 -8,-19 L8,-19 Q20,-18 20,-6 L18,19 L-18,19 Z" fill="${top}"${st}/>` +
      `<path d="M7,-19 Q20,-18 20,-6 L18,19 L9,19 Z" fill="${SH}"/>` +
      `<path d="M-16,-6 Q-16,-14 -8,-15.5" stroke="${HL}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
      (p.extra || '') +
      `<rect x="-4" y="-22" width="8" height="5" fill="${skin}"/>` +
      `<circle cx="0" cy="-30" r="12" fill="${skin}"/><path d="M4,-41.3 A12,12 0 0 1 4,-18.7 A14,14 0 0 0 4,-41.3Z" fill="${SH}" opacity=".6"/>` +
      `<circle cx="-4" cy="-31" r="1.6" fill="${DARK}"/><circle cx="4.5" cy="-31" r="1.6" fill="${DARK}"/>` +
      `<path d="M-4,-25 Q0.5,-22 5,-25" stroke="${DARK}" stroke-width="1.4" fill="none" stroke-linecap="round"/>` +
      (p.face || '') + (p.hat || '') + rightArm + (p.front || '');
  }
  const bentArm = (col, st = '') => `<path d="M23,-12 L29,3 L17,7" stroke="${col}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"${st}/>`;
  const clipboard = (marks) => `<g transform="translate(10,-8) rotate(-6)"><rect width="18" height="24" rx="2.5" fill="${LEATHER}"/><rect x="2" y="3" width="14" height="19" rx="1" fill="${PAPER}"/><rect x="5.5" y="-1.5" width="7" height="4" rx="1" fill="${CHROME}"/>${marks}</g><circle cx="15" cy="7" r="4.2" fill="${SKIN}"/>`;

  /* ---------- symbol library (inner SVG strings, 100-unit box) ---------- */
  const SYM = {
    /* ===== shared overlays ===== */
    'ring': `<circle r="57" fill="none" stroke="var(--accent)" stroke-width="10" opacity=".18"/><circle r="54" fill="none" stroke="var(--accent)" stroke-width="3.5"/>`,
    'b-good': `<circle r="10" fill="var(--good)" stroke="var(--panel,#fff)" stroke-width="2.5"/>${check(0, 0)}`,
    'b-bad': `<circle r="10" fill="var(--bad)" stroke="var(--panel,#fff)" stroke-width="2.5"/>${cross(0, 0)}`,
    'steam': `<path d="M0,0 C-6,-6 6,-10 0,-16 C-6,-22 4,-26 0,-30" stroke="var(--muted)" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".75"/>`,
    'fly': `<ellipse cx="-2.5" cy="-3" rx="3" ry="2" fill="rgba(255,255,255,.75)" stroke="${OUT}" stroke-width=".6"/><ellipse cx="2.5" cy="-3" rx="3" ry="2" fill="rgba(255,255,255,.75)" stroke="${OUT}" stroke-width=".6"/><ellipse rx="3.2" ry="2.4" fill="#1f2024"/>`,
    'stink': `<path d="M0,0 C-4,-5 4,-9 0,-14 C-4,-19 4,-22 0,-27" stroke="#7d8c3a" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-dasharray="5 3"/>`,
    'spark': `<path d="M0,-7 Q1,-1 7,0 Q1,1 0,7 Q-1,1 -7,0 Q-1,-1 0,-7Z" fill="#ffd54a" stroke="#c99400" stroke-width=".8"/>`,
    'smoke': `<circle r="9" fill="#8a8f98" opacity=".55"/><circle cx="7" cy="-5" r="7" fill="#a4a9b1" opacity=".55"/><circle cx="-6" cy="-6" r="6" fill="#70757e" opacity=".45"/>`,
    'failtag': `<g transform="rotate(12)"><path d="M-15,-8 H11 L16,0 L11,8 H-15 Z" fill="var(--bad)"/><circle cx="9" cy="0" r="1.8" fill="#fff"/><text x="-2" y="3.4" font-size="9.5" font-weight="800" text-anchor="middle" style="fill:#fff;stroke:none;font-family:system-ui,sans-serif">FAIL</text></g>`,
    'passbadge': `<path d="M0,-12 L10.4,-6 L10.4,6 L0,12 L-10.4,6 L-10.4,-6 Z" fill="var(--good)" stroke="var(--panel,#fff)" stroke-width="2.2"/>${check(0, 0, 1.1)}`,
    'spokes': `<path d="M0,-9 V9 M-9,0 H9 M-6.4,-6.4 L6.4,6.4 M6.4,-6.4 L-6.4,6.4" stroke="${CHROME}" stroke-width="1.6"/><circle r="3" fill="${CHROME}"/>`,

    /* ===== FOOD ===== */
    'food-item': gshadow(44) +
      `<ellipse cx="0" cy="32" rx="46" ry="13" fill="#f4f1ea" stroke="${SC('var(--c2)')}" stroke-width="3.2"/><ellipse cx="0" cy="31" rx="33" ry="8.5" fill="#e4ded1"/>` +
      `<path d="M-30,31 C-31,-8 31,-8 30,31 Z" fill="var(--dish,${CRUST})"/>` +
      `<path d="M9,-1 C24,5 30,16 30,31 L13,31 C16,18 15,8 9,-1Z" fill="${SH}"/>` +
      `<path d="M-26,15 C-18,2 18,2 26,15 C16,11 -16,11 -26,15Z" fill="var(--sauce,${TOM})"/>` +
      `<path d="M-23,20 C-21,8 -11,1 -1,0" stroke="${HL}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<circle cx="-12" cy="9" r="3.4" fill="var(--sauce,${TOM})" stroke="${OUT}" stroke-width=".6"/><circle cx="13" cy="10" r="3" fill="var(--sauce,${TOM})" stroke="${OUT}" stroke-width=".6"/>` +
      `<ellipse cx="2" cy="3" rx="7.5" ry="3.6" transform="rotate(-28 2 3)" fill="var(--leaf,#4f9a3a)"/><path d="M-4,6 L8,0" stroke="rgba(255,255,255,.4)" stroke-width="1"/>`,
    'food-learner': person({
      top: '#f7f5f0', stroke: OUT, legs: '#3b3f4a',
      extra: `<path d="M-7,-19 L7,-19 L0,-10 Z" fill="${SC('var(--c2)')}"/><circle cx="-5" cy="-4" r="1.6" fill="#9aa"/><circle cx="5" cy="-4" r="1.6" fill="#9aa"/><circle cx="-5" cy="5" r="1.6" fill="#9aa"/><circle cx="5" cy="5" r="1.6" fill="#9aa"/>`,
      hat: `<circle cx="-8" cy="-52" r="8" fill="#fff" stroke="${OUT}"/><circle cx="8" cy="-52" r="8" fill="#fff" stroke="${OUT}"/><circle cx="0" cy="-56" r="9.5" fill="#fff" stroke="${OUT}"/><rect x="-11" y="-49" width="22" height="9" rx="2" fill="#fff" stroke="${OUT}"/><path d="M-9,-45 H9" stroke="rgba(0,0,0,.08)" stroke-width="3"/>`,
      front: `<path d="M27,16 L33,-16" stroke="${WOOD}" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="33.5" cy="-20" rx="4" ry="6" fill="${WOOD}" transform="rotate(10 33.5 -20)"/>`,
    }),
    'food-judge': person({
      top: '#3b3f58', legs: '#2b2e40',
      extra: `<path d="M-7,-19 L0,-5 L7,-19 Z" fill="#fff"/><path d="M-5,-17 L0,-14 L5,-17 L5,-11 L0,-14 L-5,-11Z" fill="${SC('var(--c4)')}"/><path d="M-8,-19 L-3,-2 M8,-19 L3,-2" stroke="rgba(255,255,255,.25)" stroke-width="1.5"/>`,
      face: `<circle cx="4.5" cy="-31" r="4.6" fill="rgba(255,255,255,.35)" stroke="${GOLD}" stroke-width="1.7"/><path d="M8.5,-29 Q12,-20 8,-14" stroke="${GOLD}" stroke-width=".9" fill="none"/><path d="M-7,-36 L-1,-35" stroke="${DARK}" stroke-width="1.4" stroke-linecap="round"/><path d="M2,-38 Q5,-40 8,-38" stroke="${DARK}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`,
      hat: `<ellipse cx="-2" cy="-41" rx="14" ry="5" fill="#25262c"/><circle cx="-2" cy="-46" r="1.8" fill="#25262c"/>`,
      arm: bentArm('#3b3f58'),
      front: `<g transform="translate(9,-10) rotate(-8)"><rect width="20" height="25" rx="2" fill="${PAPER}" stroke="${OUT}"/><rect width="20" height="6" rx="2" fill="${SC('var(--c4)')}"/><path d="M4,11 H16 M4,15 H16 M4,19 H12" stroke="#9aa0ad" stroke-width="1.4"/></g><circle cx="15" cy="7" r="4.2" fill="${SKIN}"/>`,
    }),
    'food-container': gshadow(42) +
      `<rect x="-50" y="-6" width="12" height="6" rx="3" fill="${DARK}"/><rect x="38" y="-6" width="12" height="6" rx="3" fill="${DARK}"/>` +
      `<path d="M-40,-10 H40 V34 Q40,44 30,44 H-30 Q-40,44 -40,34 Z" fill="${CHROME}"/>` +
      `<path d="M14,-10 H40 V34 Q40,44 30,44 H14 Z" fill="${SH}"/><rect x="-40" y="8" width="80" height="7" fill="${SC('var(--c2)')}"/>` +
      `<path d="M-34,-4 V30" stroke="${HL}" stroke-width="3" stroke-linecap="round"/>` +
      `<ellipse cx="0" cy="-10" rx="42" ry="7" fill="#d6dce2"/><ellipse cx="0" cy="-11" rx="34" ry="4.5" fill="#a3acb6"/><path d="M-6,-17 h12 v-4 h-12z" fill="${DARK}"/>`,
    'food-measure-therm': `<rect x="-46" y="-40" width="10" height="68" rx="5" fill="#fff" stroke="${OUT}" stroke-width="1.4"/><circle cx="-41" cy="34" r="9" fill="${TOM}" stroke="${OUT}" stroke-width="1.2"/><path d="M-43,-34 V20" stroke="${HL}" stroke-width="1.5"/>` +
      `<g fill="${OUT}"><rect x="-36" y="-30" width="4" height="1.4"/><rect x="-36" y="-16" width="4" height="1.4"/><rect x="-36" y="-2" width="4" height="1.4"/><rect x="-36" y="12" width="4" height="1.4"/></g>`,
    'food-measure-card': gshadow(36) + `<g transform="rotate(-3)"><rect x="-26" y="-42" width="66" height="80" rx="5" fill="${PAPER}" stroke="${OUT}" stroke-width="1.2"/><rect x="-26" y="-42" width="66" height="16" rx="5" fill="${SC('var(--c2)')}"/><rect x="-26" y="-30" width="66" height="4" fill="${SC('var(--c2)')}"/>` +
      `<text x="7" y="-30.5" font-size="10" font-weight="800" text-anchor="middle" letter-spacing="1" style="fill:#fff;stroke:none;font-family:system-ui,sans-serif">SCORE</text><path d="M-18,28 H32" stroke="#d3cbbb" stroke-width="1.5"/></g>`,
    'food-target': gshadow(44) +
      `<ellipse cx="0" cy="34" rx="46" ry="11" fill="#f4f1ea" stroke="${SC(GOLD)}" stroke-width="3"/>` +
      `<path d="M-36,32 C-36,-12 36,-12 36,32 Z" fill="${CHROME}"/><path d="M10,-7 C28,0 36,14 36,32 L18,32 C20,18 18,6 10,-7Z" fill="${SH}"/>` +
      `<path d="M-28,22 C-28,6 -18,-3 -6,-6" stroke="${HL}" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="-38" y="29" width="76" height="5" rx="2.5" fill="#9aa3ad"/>` +
      `<circle cx="0" cy="-12" r="4.5" fill="#9aa3ad"/>` +
      `<path transform="translate(0,-33)" d="M0,-13 L3.8,-4.2 L13,-4 L5.8,2 L8.2,11 L0,5.8 L-8.2,11 L-5.8,2 L-13,-4 L-3.8,-4.2Z" fill="#ffd54a" stroke="#c99400" stroke-width="1.2" stroke-linejoin="round"/>`,
    'food-tomato': gshadow(26) + `<circle cx="0" cy="12" r="30" fill="${TOM}"/><path d="M14,-14 A30,30 0 0 1 14,38 A34,34 0 0 0 14,-14Z" fill="${SH}"/><path d="M-20,6 A22,22 0 0 1 -8,-10" stroke="${HL}" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      `<path d="M0,-16 L5,-24 L4,-15 L13,-19 L6,-11 L-6,-11 L-13,-19 L-4,-15 L-5,-24Z" fill="#3f8a35"/><path d="M0,-18 V-28" stroke="#3f8a35" stroke-width="3" stroke-linecap="round"/>`,
    'food-cheese': gshadow(36) + `<path d="M-38,38 L-38,4 L38,-18 L38,38 Z" fill="#f6c945"/><path d="M-38,4 L38,-18 L38,-8 L-38,14Z" fill="#ffe08a"/><path d="M20,-12 L38,-18 L38,38 L20,38Z" fill="${SH}"/>` +
      `<circle cx="-18" cy="26" r="5" fill="#d9a522"/><circle cx="6" cy="16" r="6.5" fill="#d9a522"/><circle cx="24" cy="30" r="4" fill="#d9a522"/><circle cx="-26" cy="8" r="2.6" fill="#d9a522"/>`,
    'food-basil': gshadow(24) + `<path d="M0,40 C-4,20 -2,0 2,-10" stroke="#2f6e2a" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M0,10 C-30,8 -36,-20 -30,-30 C-12,-26 -2,-12 0,10Z" fill="#4f9a3a"/><path d="M2,-4 C30,-6 34,-32 26,-42 C10,-36 0,-24 2,-4Z" fill="#5fb045"/><path d="M0,26 C24,28 32,8 30,0 C12,2 2,12 0,26Z" fill="#3f8a35"/>` +
      `<path d="M0,10 C-12,-2 -22,-18 -30,-30 M2,-4 C12,-16 20,-30 26,-42 M0,26 C12,16 22,8 30,0" stroke="rgba(255,255,255,.4)" stroke-width="1.4" fill="none"/>`,
    'food-pepper': gshadow(26) + `<path d="M-4,-24 C-30,-30 -34,0 -26,24 C-20,42 -6,44 0,34 C6,44 20,42 26,24 C34,0 30,-30 4,-24 Z" fill="#3a9a3a"/>` +
      `<path d="M10,-24 C30,-26 32,4 26,24 C20,40 10,42 6,34 C14,10 14,-10 10,-24Z" fill="${SH}"/><path d="M-20,-8 C-22,4 -20,14 -16,22" stroke="${HL}" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
      `<path d="M0,-24 C0,-32 4,-38 10,-40" stroke="#2f6e2a" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    'food-mushroom': gshadow(30) + `<path d="M-10,6 L-12,38 Q0,44 12,38 L10,6 Z" fill="#efe4cf"/><path d="M4,6 L10,6 L12,38 Q8,41 4,41Z" fill="${SH}"/>` +
      `<path d="M-40,10 C-40,-30 40,-30 40,10 Q0,18 -40,10Z" fill="#a0603a"/><path d="M12,-18 C30,-12 40,-4 40,10 Q30,13 18,14 C20,2 18,-8 12,-18Z" fill="${SH}"/>` +
      `<circle cx="-16" cy="-8" r="4" fill="#f3e6d3"/><circle cx="4" cy="-14" r="3" fill="#f3e6d3"/><circle cx="20" cy="-2" r="3.5" fill="#f3e6d3"/><path d="M-30,-2 C-28,-12 -20,-18 -12,-20" stroke="${HL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    'food-egg': gshadow(36) + `<path d="M-36,10 C-44,-10 -24,-22 -8,-20 C6,-32 34,-24 34,-6 C46,6 36,30 14,30 C0,40 -30,36 -32,24 C-42,20 -40,14 -36,10Z" fill="#fbfaf5" stroke="${OUT}" stroke-width="1.2"/>` +
      `<circle cx="0" cy="4" r="13" fill="#f5a623"/><path d="M6,-7 A13,13 0 0 1 6,15 A15,15 0 0 0 6,-7Z" fill="${SH}"/><circle cx="-4" cy="0" r="3.5" fill="rgba(255,255,255,.6)"/>`,

    /* ===== FOOTBALL ===== */
    'fb-body': gshadow(24) +
      `<rect x="-13" y="14" width="11" height="27" rx="4" fill="#d9d4c7"/><rect x="2" y="14" width="11" height="27" rx="4" fill="#d9d4c7"/><rect x="2" y="14" width="4" height="27" fill="${SH}"/>` +
      `<rect x="-13" y="30" width="11" height="5" fill="${SC('var(--c1)')}"/><rect x="2" y="30" width="11" height="5" fill="${SC('var(--c1)')}"/>` +
      `<ellipse cx="-7" cy="42.5" rx="8" ry="3.4" fill="${DARK}"/><ellipse cx="8" cy="42.5" rx="8" ry="3.4" fill="${DARK}"/>` +
      `<path d="M-26,-6 Q-26,-19 -13,-20 L13,-20 Q26,-19 26,-6 L20,18 L-20,18 Z" fill="${SC('var(--c1)')}"/><path d="M10,-20 Q26,-19 26,-6 L20,18 L12,18 Z" fill="${SH}"/>` +
      `<path d="M-22,-6 Q-22,-15 -13,-16.5" stroke="${HL}" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M-26,-4 H26" stroke="rgba(255,255,255,.55)" stroke-width="2"/>`,
    'fb-helmet': `<rect x="-4" y="-22" width="8" height="5" fill="${SKIN2}"/><circle cx="0" cy="-32" r="14.5" fill="${SC('var(--c1)')}"/><path d="M7,-45 A14.5,14.5 0 0 1 7,-19 A16,16 0 0 0 7,-45Z" fill="${SH}"/>` +
      `<path d="M-13,-36 C-10,-46 2,-49 10,-43" stroke="#fff" stroke-width="3.2" fill="none" opacity=".85"/><ellipse cx="9" cy="-30" rx="5" ry="6" fill="${SKIN2}"/><circle cx="10" cy="-31" r="1.3" fill="${DARK}"/>` +
      `<path d="M10,-35 H20 M11,-27.5 H20 M19.5,-37 V-24" stroke="#dfe3e8" stroke-width="2.4" stroke-linecap="round"/><circle cx="-3" cy="-31" r="2.6" fill="rgba(0,0,0,.3)"/>`,
    'fb-arms-neutral': `<rect x="-33" y="-13" width="9" height="27" rx="4.5" fill="${SC('var(--c1)')}"/><circle cx="-28.5" cy="15" r="4.6" fill="${SKIN2}"/><rect x="24" y="-13" width="9" height="27" rx="4.5" fill="${SC('var(--c1)')}"/><circle cx="28.5" cy="15" r="4.6" fill="${SKIN2}"/>`,
    'fb-arms-good': `<rect x="-36" y="-46" width="9" height="32" rx="4.5" transform="rotate(-14 -31 -14)" fill="${SC('var(--c1)')}"/><circle cx="-37" cy="-48" r="4.6" fill="${SKIN2}"/>` +
      `<rect x="27" y="-46" width="9" height="32" rx="4.5" transform="rotate(14 31 -14)" fill="${SC('var(--c1)')}"/><circle cx="37" cy="-48" r="4.6" fill="${SKIN2}"/>` + ball(40, -56, -40, 1.05),
    'fb-arms-bad': `<rect x="-40" y="-24" width="9" height="27" rx="4.5" transform="rotate(50 -28 -10)" fill="${SC('var(--c1)')}"/><circle cx="-44" cy="-20" r="4.6" fill="${SKIN2}"/>` +
      `<rect x="27" y="-22" width="9" height="27" rx="4.5" transform="rotate(-60 28 -10)" fill="${SC('var(--c1)')}"/><circle cx="44" cy="-22" r="4.6" fill="${SKIN2}"/>`,
    'fb-fumble': ball(0, 0, 35, 1.1) + `<path d="M-14,-2 H-24 M-12,-7 H-20 M-12,4 H-20" stroke="var(--muted)" stroke-width="1.8" stroke-linecap="round"/>`,
    'football-learner': person({
      top: SC('var(--c1)'), legs: '#c9b48a',
      extra: `<path d="M-6,-19 L0,-12 L6,-19" stroke="#fff" stroke-width="2" fill="none"/>`,
      hat: `<path d="M-12.5,-33 C-12.5,-46 12.5,-46 12.5,-33 Z" fill="${SC('var(--c1)')}"/><path d="M9,-34 L22,-32 L9,-30Z" fill="${SC('var(--c1)')}"/><path d="M-12.5,-33 C-12.5,-46 12.5,-46 12.5,-33" stroke="${DARK}" stroke-width="2.4" fill="none"/>` +
        `<rect x="-15.5" y="-36" width="6" height="10" rx="2.5" fill="${DARK}"/><path d="M-12,-27 Q-9,-21 -2,-22" stroke="${DARK}" stroke-width="1.6" fill="none"/><circle cx="-2" cy="-22" r="1.6" fill="${DARK}"/>`,
      arm: bentArm(SC('var(--c1)')),
      front: clipboard(`<path d="M5,8 l3,3 m0,-3 l-3,3" stroke="var(--bad)" stroke-width="1.3"/><circle cx="12" cy="9.5" r="1.8" fill="none" stroke="#0b62c4" stroke-width="1.2"/><path d="M6.5,14 Q9,19 12,16" stroke="${DARK}" stroke-width="1" fill="none"/>`),
    }),
    'football-judge': person({
      top: '#f4f4f4', stroke: OUT, legs: '#1f1f1f', sleeve: '#f4f4f4',
      extra: `<g fill="#1f1f1f"><rect x="-15" y="-18" width="4" height="37"/><rect x="-6" y="-19" width="4" height="38"/><rect x="3" y="-19" width="4" height="38"/><rect x="12" y="-18" width="4" height="37"/></g><path d="M-4,-18 Q0,-8 6,-4" stroke="${DARK}" stroke-width=".9" fill="none"/><circle cx="6" cy="-4" r="1.8" fill="${CHROME}"/>`,
      hat: `<path d="M-12.5,-33 C-12.5,-46 12.5,-46 12.5,-33 Z" fill="#fafafa" stroke="${OUT}"/><path d="M9,-34 L21,-32 L9,-30Z" fill="#1f1f1f"/>`,
      arm: `<rect x="20" y="-40" width="8" height="28" rx="4" fill="#f4f4f4" stroke="${OUT}" stroke-width="1.2" transform="rotate(12 24 -14)"/><circle cx="29" cy="-41" r="4.2" fill="${SKIN}"/>` +
        `<path d="M30,-44 C38,-54 44,-46 50,-56 L46,-40 C40,-32 36,-40 31,-38Z" fill="${YEL}"/><circle cx="34" cy="-42" r="2" fill="#bfa000"/>`,
    }),
    'football-container': gshadow(46) +
      `<path d="M-48,0 H48 L44,40 H-44 Z" fill="${TURF}"/><path d="M-48,0 H48 L47,10 H-47Z" fill="rgba(255,255,255,.12)"/><path d="M-46,22 H46 L44,40 H-44Z" fill="${SC('var(--c1)')}" opacity=".85"/>` +
      `<path d="M-48,0 H48" stroke="#fff" stroke-width="2.5"/><path d="M-36,14 L-30,22 M-14,14 L-8,22 M8,14 L14,22 M30,14 L36,22" stroke="rgba(255,255,255,.5)" stroke-width="2"/>` +
      `<path d="M0,12 V-12 M-20,-12 H20 M-20,-12 V-44 M20,-12 V-44" stroke="${YEL}" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M1.5,12 V-10" stroke="${SH}" stroke-width="1.5"/>`,
    'football-measure': gshadow(30) + `<rect x="-3" y="20" width="6" height="26" fill="#555b66"/><rect x="-48" y="-36" width="96" height="60" rx="6" fill="#23272f"/><rect x="-48" y="-36" width="96" height="13" rx="6" fill="${SC('var(--c1)')}"/><rect x="-48" y="-27" width="96" height="4" fill="${SC('var(--c1)')}"/>` +
      `<rect x="-40" y="-18" width="80" height="34" rx="3" fill="#111317"/><g fill="#ffb020"><circle cx="-38" cy="-29.5" r="2"/><circle cx="-30" cy="-29.5" r="2"/><circle cx="30" cy="-29.5" r="2"/><circle cx="38" cy="-29.5" r="2"/></g><path d="M-44,-14 V20" stroke="rgba(255,255,255,.18)" stroke-width="2"/>`,
    'football-target': gshadow(26) + `<path d="M-26,46 H26 L22,30 H-22 Z" fill="#3a3f47"/><rect x="-18" y="32" width="36" height="5" fill="${SC(GOLD)}" opacity=".9"/>` +
      `<path d="M-6,30 L-3,-4 H3 L6,30 Z" fill="${GOLD}"/><path d="M1,30 L2,-4 H3 L6,30Z" fill="${SH}"/>` +
      `<g transform="translate(0,-22) rotate(-35)"><ellipse rx="22" ry="13" fill="${GOLD}"/><path d="M5,-12 A22,13 0 0 1 5,12 A18,12 0 0 0 5,-12Z" fill="${SH}"/><path d="M-14,-6 Q-6,-11 4,-10" stroke="${HL}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-8,0 H8 M-4,-3 V3 M0,-3 V3 M4,-3 V3" stroke="#a37a16" stroke-width="1.6"/></g>`,
    'football-feature': gshadow(28) + `<rect x="-30" y="-42" width="60" height="84" rx="7" fill="${PAPER}" stroke="${OUT}" stroke-width="1.2"/><rect x="-30" y="-42" width="60" height="26" rx="7" fill="${SC('var(--c1)')}"/><rect x="-30" y="-22" width="60" height="6" fill="${SC('var(--c1)')}"/>` +
      `<g transform="translate(-12,-28) scale(.42)"><circle r="14.5" fill="#fff" opacity=".9"/><path d="M8,-4 H18 M8,4 H18 M17,-6 V6" stroke="#fff" stroke-width="3" opacity=".9"/></g><path d="M-22,30 H22 M-22,36 H10" stroke="#cfc7b6" stroke-width="2"/>`,

    /* ===== MOTO ===== */
    'moto-item': gshadow(46) +
      `<path d="M-4,24 L-40,18" stroke="${CHROME}" stroke-width="5" stroke-linecap="round"/><path d="M-40,18 l-6,-1" stroke="#555b66" stroke-width="5" stroke-linecap="round"/>` +
      `<circle cx="-30" cy="28" r="16" fill="#25282e"/><circle cx="-30" cy="28" r="10" fill="none" stroke="${CHROME}" stroke-width="2.6"/>` +
      `<circle cx="32" cy="28" r="16" fill="#25282e"/><circle cx="32" cy="28" r="10" fill="none" stroke="${CHROME}" stroke-width="2.6"/>` +
      `<path d="M-38,10 Q-30,6 -20,10" stroke="${SC('var(--c2)')}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M-30,28 L-8,6 L16,6 M-8,6 L4,26" stroke="#4a4f57" stroke-width="4.5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>` +
      `<rect x="-10" y="8" width="22" height="17" rx="3.5" fill="#6b7280"/><path d="M-6,12 H8 M-6,16 H8 M-6,20 H8" stroke="#9aa3ad" stroke-width="1.6"/>` +
      `<path d="M22,-10 L32,28" stroke="${CHROME}" stroke-width="4.5" stroke-linecap="round"/><path d="M26,10 Q36,4 44,12" stroke="${SC('var(--c2)')}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M-32,-1 Q-22,-9 -8,-4 L-8,3 L-32,3 Z" fill="${LEATHER}"/><path d="M-30,-2 Q-22,-7 -12,-5" stroke="${HL}" stroke-width="1.6" fill="none"/>` +
      `<path d="M-9,-5 Q2,-17 22,-9 L19,4 L-5,4 Z" fill="${SC('var(--c2)')}"/><path d="M8,-13 Q18,-12 22,-9 L19,4 L9,4 Z" fill="${SH}"/><path d="M-4,-6 Q4,-13 14,-12" stroke="${HL}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
      `<path d="M16,-17 L23,-13 L28,-18" stroke="${DARK}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="27" cy="-7" r="5" fill="#ffe08a" stroke="${CHROME}" stroke-width="1.6"/>`,
    'moto-learner': person({
      top: SC('var(--c1)'), legs: SC('var(--c1)'),
      extra: `<rect x="-10" y="-14" width="20" height="16" rx="2" fill="rgba(0,0,0,.14)"/><path d="M-10,-19 V-12 M10,-19 V-12" stroke="rgba(0,0,0,.25)" stroke-width="2"/><circle cx="-7" cy="-10" r="1.4" fill="${CHROME}"/><circle cx="7" cy="-10" r="1.4" fill="${CHROME}"/><rect x="-5" y="-8" width="5" height="7" rx="1" fill="rgba(255,255,255,.3)"/>`,
      face: `<ellipse cx="-6" cy="-25" rx="3" ry="1.6" fill="#555" opacity=".4"/>`,
      hat: `<path d="M-12.5,-33 C-12.5,-46 12.5,-46 12.5,-33 Z" fill="${DARK}"/><path d="M9,-34 L21,-32 L9,-30Z" fill="${DARK}"/>`,
      arm: `<rect x="20" y="-14" width="8" height="27" rx="4" fill="${SC('var(--c1)')}"/><circle cx="24" cy="14" r="4.2" fill="${SKIN}"/>` +
        `<path d="M24,14 L38,-10" stroke="${CHROME}" stroke-width="4.5" stroke-linecap="round"/><circle cx="39.5" cy="-12.5" r="6" fill="${CHROME}"/><rect x="37" y="-21" width="5" height="9" fill="var(--panel,#fff)" transform="rotate(30 39.5 -12.5)"/><path d="M27,8 L35,-6" stroke="${HL}" stroke-width="1.4"/>`,
    }),
    'moto-judge': person({
      top: '#8d96a3', legs: '#3b3f4a',
      extra: `<path d="M-6,-19 L0,-8 L6,-19" fill="#fff"/><path d="M-9,-10 L-3.8,-7 L-3.8,-1 L-9,2 L-14.2,-1 L-14.2,-7 Z" fill="#f2a900" stroke="#fff" stroke-width="1"/>${check(-9, -4, .55)}`,
      face: `<rect x="-8" y="-34" width="6.5" height="5" rx="1.5" fill="none" stroke="${DARK}" stroke-width="1.2"/><rect x="1.5" y="-34" width="6.5" height="5" rx="1.5" fill="none" stroke="${DARK}" stroke-width="1.2"/><path d="M-1.5,-32 H1.5" stroke="${DARK}" stroke-width="1.2"/>`,
      hat: `<path d="M-12.5,-34 C-12.5,-46 12.5,-46 12.5,-34 Z" fill="#2f3542"/><rect x="-13" y="-36" width="26" height="4" fill="#f2a900"/><path d="M9,-34 L21,-32 L9,-30Z" fill="#2f3542"/>`,
      arm: bentArm('#8d96a3'),
      front: clipboard(`${check(7, 9, .5, '#13795b')}${check(7, 15, .5, '#13795b')}<path d="M10,9 H15 M10,15 H15" stroke="#9aa0ad" stroke-width="1.2"/>`),
    }),
    'moto-container': gshadow(48) +
      `<rect x="-42" y="-14" width="84" height="58" fill="#d7d2c8"/><path d="M14,-14 H42 V44 H14Z" fill="${SH}" opacity=".5"/>` +
      `<path d="M-50,-12 L0,-44 L50,-12 Z" fill="${ASPH}" stroke="${ASPH}" stroke-width="3" stroke-linejoin="round"/><path d="M-40,-14 L0,-38" stroke="rgba(255,255,255,.25)" stroke-width="2"/>` +
      `<rect x="-26" y="-24" width="52" height="11" rx="2" fill="${SC('var(--c2)')}"/><path d="M-6,-18.5 H6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="-7" cy="-18.5" r="2.6" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="7" cy="-18.5" r="2.6" fill="none" stroke="#fff" stroke-width="1.6"/>` +
      `<rect x="-30" y="0" width="60" height="44" fill="#8d96a0"/><path d="M-30,7 H30 M-30,14 H30 M-30,21 H30 M-30,28 H30 M-30,35 H30" stroke="rgba(0,0,0,.18)" stroke-width="1.6"/><rect x="-6" y="38" width="12" height="3" rx="1.5" fill="${DARK}"/>`,
    'moto-gauge': gshadow(34) + `<circle r="42" fill="#25282e" stroke="${CHROME}" stroke-width="4"/><circle r="36" fill="#1a1c20"/>` +
      `<path d="M25.4,-25.4 A36,36 0 0 1 34.8,-9.3" stroke="var(--bad)" stroke-width="5" fill="none"/>` +
      `<g stroke="#e8ecf0" stroke-width="2" stroke-linecap="round">` +
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = (-210 + i * 30) * Math.PI / 180; return `<line x1="${(Math.cos(a) * 29).toFixed(1)}" y1="${(Math.sin(a) * 29).toFixed(1)}" x2="${(Math.cos(a) * 35).toFixed(1)}" y2="${(Math.sin(a) * 35).toFixed(1)}"/>`; }).join('') +
      `</g><path d="M-30,-22 A37,37 0 0 1 10,-38" stroke="rgba(255,255,255,.22)" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    'moto-target': gshadow(20) + `<path d="M-30,46 V-44" stroke="${CHROME}" stroke-width="4" stroke-linecap="round"/><circle cx="-30" cy="-46" r="4" fill="${GOLD}"/>`,
    'moto-flag': (() => { let s = ''; for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) s += `<rect x="${-28 + c * 10}" y="${-44 + r * 9}" width="10" height="9" fill="${(r + c) % 2 ? '#1d1f24' : '#f7f7f7'}"/>`; return s + `<rect x="-28" y="-44" width="60" height="36" fill="none" stroke="${OUT}" stroke-width="1"/>`; })(),
    'moto-piston': gshadow(24) + `<path d="M-4,10 L-8,36 M4,10 L8,36" stroke="#6b7280" stroke-width="6" stroke-linecap="round"/><circle cx="0" cy="38" r="9" fill="none" stroke="#6b7280" stroke-width="5"/>` +
      `<path d="M-24,-30 H24 V10 Q0,18 -24,10 Z" fill="${CHROME}"/><path d="M10,-30 H24 V10 Q18,13 10,14Z" fill="${SH}"/><path d="M-24,-22 H24 M-24,-16 H24" stroke="#7b848f" stroke-width="2.2"/><circle cx="0" cy="0" r="5" fill="#8b949e"/><path d="M-19,-10 V6" stroke="${HL}" stroke-width="3" stroke-linecap="round"/>`,
    'moto-tyre': gshadow(30) + `<circle r="38" fill="#25282e"/>` + [...Array(16)].map((_, i) => `<rect x="-3" y="-40" width="6" height="7" rx="1.5" fill="#3d424b" transform="rotate(${i * 22.5})"/>`).join('') +
      `<circle r="24" fill="${CHROME}"/><circle r="19" fill="#8b949e"/><circle r="6" fill="${CHROME}"/><path d="M-22,-10 A24,24 0 0 1 -8,-22" stroke="${HL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    'moto-chain': gshadow(40) + [...Array(5)].map((_, i) => `<g transform="translate(${-36 + i * 18},${(i % 2 ? -4 : 4)}) rotate(${i % 2 ? 12 : -12})"><rect x="-12" y="-7" width="24" height="14" rx="7" fill="none" stroke="#6b7280" stroke-width="4.5"/><circle cx="-6" cy="0" r="2.6" fill="${CHROME}"/><circle cx="6" cy="0" r="2.6" fill="${CHROME}"/></g>`).join(''),
    'moto-plug': gshadow(14) + `<rect x="-2" y="34" width="4" height="8" fill="#6b7280"/><path d="M2,42 H7 V38" stroke="#6b7280" stroke-width="2" fill="none"/><rect x="-7" y="16" width="14" height="18" fill="#8b949e"/><path d="M-7,20 H7 M-7,24 H7 M-7,28 H7" stroke="#6b7280" stroke-width="1.4"/>` +
      `<path d="M-11,6 H11 L13,16 H-13 Z" fill="${CHROME}"/><path d="M-9,-40 H9 L10,6 H-10 Z" fill="#f4f1ea" stroke="${OUT}"/><path d="M3,-40 H9 L10,6 H4Z" fill="${SH}" opacity=".6"/><rect x="-5" y="-50" width="10" height="11" rx="2" fill="#8b949e"/><path d="M-5,-30 V0" stroke="${HL}" stroke-width="2.4"/>`,

    /* ===== PLAIN ===== */
    'plain-item': `<circle r="30" fill="${SC('var(--c1)')}"/><path d="M-20,-10 A22,22 0 0 1 -6,-23" stroke="${HL}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    'plain-learner': `<rect x="-38" y="-30" width="76" height="60" rx="12" fill="${SC('var(--c6)')}"/><circle cx="-14" cy="-2" r="10" fill="none" stroke="#fff" stroke-width="4"/><circle cx="14" cy="-2" r="10" fill="none" stroke="#fff" stroke-width="4"/><path d="M-4,-2 H4" stroke="#fff" stroke-width="4"/><path d="M-30,-22 H10" stroke="${HL}" stroke-width="3" stroke-linecap="round"/>`,
    'plain-judge': `<rect x="-38" y="-30" width="76" height="60" rx="12" fill="${SC('var(--c4)')}"/><path d="M0,-18 V18 M-14,18 H14 M-22,-12 H22" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M-22,-12 L-30,6 H-14 Z M22,-12 L14,6 H30 Z" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>`,
    'plain-container': `<rect x="-46" y="-34" width="92" height="68" rx="14" fill="var(--panel-2,#f6f6f6)" stroke="${SC('var(--muted)')}" stroke-width="3" stroke-dasharray="8 6"/>`,
    'plain-measure': `<rect x="-46" y="-18" width="92" height="36" rx="10" fill="var(--panel-2,#eee)" stroke="var(--grid,#ccc)" stroke-width="2"/>`,
    'plain-target': `<circle r="40" fill="${SC('var(--accent)')}"/><circle r="29" fill="var(--panel,#fff)"/><circle r="18" fill="${SC('var(--accent)')}"/><circle r="7" fill="var(--panel,#fff)"/>`,
    'plain-feature': `<rect x="-40" y="-20" width="80" height="40" rx="10" fill="${SC('var(--c3)')}"/><circle cx="-26" cy="0" r="5" fill="var(--panel,#fff)"/>`,
    'plain-unknown': `<circle r="26" fill="var(--muted)" opacity=".35"/><circle r="26" fill="none" stroke="var(--muted)" stroke-width="3"/>`,
  };

  /* ---------- CSS (once) ---------- */
  function ensureCss() {
    if (typeof document === 'undefined' || document.getElementById('sg-scene-css')) return;
    const st = document.createElement('style'); st.id = 'sg-scene-css';
    st.textContent = `
.sgs text{font-family:var(--font-label,var(--font-text,system-ui,sans-serif));}
.sgs use,.sgs-bg{overflow:visible}
@media (prefers-reduced-motion: no-preference){
 .sgs-steam{animation:sgsSteam 2.8s ease-in-out infinite}
 .sgs-fly{animation:sgsBuzz 1.1s ease-in-out infinite}
 .sgs-spin{transform-box:fill-box;transform-origin:center;animation:sgsSpin 1.4s linear infinite}
 .sgs-wave{transform-box:fill-box;transform-origin:left center;animation:sgsWave 1.9s ease-in-out infinite}
 .sgs-glow{animation:sgsGlow 2.2s ease-in-out infinite}
 .sgs-puff{animation:sgsPuff 2.4s ease-out infinite}
 .sgs-twinkle{transform-box:fill-box;transform-origin:center;animation:sgsTw 1.8s ease-in-out infinite}
}
@keyframes sgsSteam{0%{transform:translateY(5px);opacity:0}40%{opacity:.9}100%{transform:translateY(-8px);opacity:0}}
@keyframes sgsBuzz{0%,100%{transform:translate(0,0)}25%{transform:translate(3px,-2px)}50%{transform:translate(-2px,2px)}75%{transform:translate(2px,3px)}}
@keyframes sgsSpin{to{transform:rotate(360deg)}}
@keyframes sgsWave{0%,100%{transform:skewY(0deg) scaleX(1)}50%{transform:skewY(-7deg) scaleX(.94)}}
@keyframes sgsGlow{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes sgsPuff{0%{transform:translate(0,0);opacity:.9}100%{transform:translate(-6px,-8px);opacity:.2}}
@keyframes sgsTw{0%,100%{transform:scale(1)}50%{transform:scale(.6)}}`;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- defs management ---------- */
  let rootSeq = 0;
  function findRoot(parent) {
    if (!parent || !parent.namespaceURI) return null;
    if (parent.namespaceURI !== NS) return null;
    if (parent.ownerSVGElement) return parent.ownerSVGElement;
    let n = parent;
    while (n && n.namespaceURI === NS) { if (n.tagName && n.tagName.toLowerCase() === 'svg' && (!n.parentNode || n.parentNode.namespaceURI !== NS)) return n; n = n.parentNode; }
    return parent.tagName && parent.tagName.toLowerCase() === 'svg' ? parent : null;
  }
  function ctxFor(parent) {
    const root = findRoot(parent);
    if (!root) return { root: null, defs: null, pre: '' };
    if (!root.__sgsId) root.__sgsId = ++rootSeq;
    let defs = root.__sgsDefs;
    if (!defs || defs.parentNode !== root) {
      defs = document.createElementNS(NS, 'defs'); defs.setAttribute('class', 'sgs-defs');
      root.insertBefore(defs, root.firstChild); root.__sgsDefs = defs; defs.__have = new Set();
    }
    return { root, defs, pre: 'sgs' + root.__sgsId + '-' };
  }
  function mk(tag, attrs) { const e = document.createElementNS(NS, tag); if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, String(attrs[k])); return e; }
  /** stamp a library symbol into `into`; returns the node (a <use>, or an inline <g> if no svg root) */
  function stamp(ctx, into, name, attrs) {
    const src = SYM[name] != null ? name : 'plain-unknown';
    let node;
    if (ctx.defs) {
      const id = ctx.pre + src;
      if (!ctx.defs.__have.has(src)) {
        const s = mk('symbol', { id, style: 'overflow:visible' });
        s.innerHTML = SYM[src];
        ctx.defs.appendChild(s); ctx.defs.__have.add(src);
      }
      node = mk('use', attrs); node.setAttribute('href', '#' + id);
      try { node.setAttributeNS(XL, 'xlink:href', '#' + id); } catch (e) {}
    } else {
      node = mk('g', attrs); node.innerHTML = SYM[src];
    }
    into.appendChild(node); return node;
  }
  function wrap(into, transform, cls, style) { const g = mk('g', { transform, class: cls, style }); into.appendChild(g); return g; }
  function text(into, str, x, y, fs, fill, extra) {
    // site CSS styles `svg text` (fill/stroke/font) -> use inline style, which wins over stylesheet rules
    const ex = Object.assign({}, extra || {});
    const css = [`fill:${fill}`, `stroke:${ex.stroke || 'none'}`, `stroke-width:${ex['stroke-width'] || 0}px`, 'paint-order:stroke', 'stroke-linejoin:round'];
    if (ex['font-family']) css.push(`font-family:${ex['font-family']}`);
    else css.push('font-family:var(--font-label,var(--font-text,system-ui,sans-serif))');
    delete ex.stroke; delete ex['stroke-width']; delete ex['font-family']; delete ex['paint-order'];
    const t = mk('text', Object.assign({ x, y, 'font-size': fs, 'text-anchor': 'middle', 'font-weight': 700, style: css.join(';') }, ex));
    t.textContent = String(str); into.appendChild(t); return t;
  }

  /* ---------- helpers ---------- */
  const normWorld = w => (WORLDS.indexOf(w) >= 0 ? w : 'plain');
  function curWorld() { let l = 'plain'; try { l = SG.lens ? SG.lens() : 'plain'; } catch (e) {} return normWorld(l); }
  function clsNum(c) { const n = parseInt(c, 10); return Number.isFinite(n) && n > 0 ? ((n - 1) % 6) + 1 : 0; }
  function frac(o) {
    if (typeof o.value === 'number' && Number.isFinite(o.value)) return Math.max(0, Math.min(1, o.value));
    if (o.label == null) return 0.5;
    const s = String(o.label), n = parseFloat(s.replace(/[^0-9.\-]/g, ''));
    if (!Number.isFinite(n)) return 0.5;
    let f = s.indexOf('%') >= 0 ? n / 100 : n <= 1 ? n : n <= 10 ? n / 10 : n <= 100 ? n / 100 : n / Math.pow(10, Math.ceil(Math.log10(n)));
    return Math.max(0, Math.min(1, f));
  }
  const short = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const FOOD_FEAT = ['tomato', 'cheese', 'basil', 'pepper', 'mushroom', 'egg'];
  const MOTO_FEAT = ['piston', 'tyre', 'chain', 'plug'];
  function pick(list, cls, alias) {
    if (typeof cls === 'string') { const k = cls.toLowerCase().replace(/[\s_-]/g, ''); if (alias && alias[k]) return alias[k]; if (list.indexOf(k) >= 0) return k; }
    const n = clsNum(cls); return list[n ? (n - 1) % list.length : 0];
  }

  /* ---------- per-world drawers: (art, o, state, ctx, outer, size) ---------- */
  const D = {
    food: {
      item(a, o, s, c) {
        if (s === 'good') [-14, 0, 14].forEach((dx, i) => { const w = wrap(a, `translate(${dx},-6)`); stamp(c, w, 'steam', { class: 'sgs-steam', style: `animation-delay:${i * 0.7}s` }); });
        stamp(c, a, 'food-item');
        if (s === 'bad') {
          [-12, 12].forEach((dx, i) => { const w = wrap(a, `translate(${dx},-6)`); stamp(c, w, 'stink', { class: 'sgs-steam', style: `animation-delay:${i * 0.9}s` }); });
          [[-30, -26], [24, -36], [36, -10]].forEach(([fx, fy], i) => { const w = wrap(a, `translate(${fx},${fy})`); stamp(c, w, 'fly', { class: 'sgs-fly', style: `animation-delay:${i * 0.3}s` }); });
        }
        return 'below';
      },
      learner(a, o, s, c) { stamp(c, a, 'food-learner'); return 'below'; },
      judge(a, o, s, c) { stamp(c, a, 'food-judge'); return 'below'; },
      container(a, o, s, c) { stamp(c, a, 'food-container'); return 'below'; },
      measure(a, o, s, c) {
        const f = frac(o);
        stamp(c, a, 'food-measure-card'); stamp(c, a, 'food-measure-therm');
        const top = -34 + (1 - f) * 54;
        a.appendChild(mk('rect', { x: -43, y: top.toFixed(1), width: 4, height: (28 - top).toFixed(1), rx: 2, fill: TOM }));
        if (o.label != null) text(a, short(o.label, 5), 7, 14, String(o.label).length > 3 ? 18 : 28, '#2a2d34', { transform: 'rotate(-3)' });
        return 'none';
      },
      target(a, o, s, c) { stamp(c, a, 'food-target'); const w = wrap(a, 'translate(-22,-38)'); stamp(c, w, 'spark', { class: 'sgs-twinkle' }); const w2 = wrap(a, 'translate(24,-28) scale(.7)'); stamp(c, w2, 'spark', { class: 'sgs-twinkle', style: 'animation-delay:.6s' }); return 'below'; },
      feature(a, o, s, c) { stamp(c, a, 'food-' + pick(FOOD_FEAT, o.cls, { chili: 'pepper', paprika: 'pepper', herb: 'basil', herbs: 'basil' })); return 'below'; },
    },
    football: {
      item(a, o, s, c) {
        const g = s === 'bad' ? wrap(a, 'rotate(10 0 40)') : a;
        stamp(c, g, 'fb-body');
        stamp(c, g, s === 'good' ? 'fb-arms-good' : s === 'bad' ? 'fb-arms-bad' : 'fb-arms-neutral');
        stamp(c, g, 'fb-helmet');
        if (o.label != null && o.label !== '') text(g, short(o.label, 3), 0, 10, String(o.label).length > 2 ? 13 : 18, '#fff', { stroke: 'rgba(0,0,0,.35)', 'stroke-width': 2, 'paint-order': 'stroke' });
        if (s === 'bad') { const w = wrap(a, 'translate(36,20)'); stamp(c, w, 'fb-fumble'); text(a, '!', 30, -40, 20, 'var(--bad)', { 'font-weight': 900 }); }
        if (s === 'good') { const w = wrap(a, 'translate(-40,-22) scale(.8)'); stamp(c, w, 'spark', { class: 'sgs-twinkle' }); }
        return 'none';
      },
      learner(a, o, s, c) { stamp(c, a, 'football-learner'); return 'below'; },
      judge(a, o, s, c) { stamp(c, a, 'football-judge'); return 'below'; },
      container(a, o, s, c) { stamp(c, a, 'football-container'); return 'below'; },
      measure(a, o, s, c) { stamp(c, a, 'football-measure'); text(a, o.label != null ? short(o.label, 6) : '00', 0, 9, String(o.label || '').length > 4 ? 16 : 24, '#ffb020', { 'font-family': 'var(--font-mono,ui-monospace,monospace)' }); return 'none'; },
      target(a, o, s, c) { stamp(c, a, 'football-target'); const w = wrap(a, 'translate(22,-40) scale(.7)'); stamp(c, w, 'spark', { class: 'sgs-twinkle' }); return 'below'; },
      feature(a, o, s, c) { stamp(c, a, 'football-feature'); text(a, o.label != null ? short(o.label, 4) : '#', 0, 17, String(o.label || '').length > 2 ? 18 : 28, '#2a2d34'); return 'none'; },
    },
    moto: {
      item(a, o, s, c) {
        if (s === 'bad') [[-50, 10, 0], [-58, -2, .5], [-64, -16, 1]].forEach(([x, y, d], i) => { const w = wrap(a, `translate(${x},${y}) scale(${0.7 + i * 0.25})`); stamp(c, w, 'smoke', { class: 'sgs-puff', style: `animation-delay:${d}s` }); });
        stamp(c, a, 'moto-item');
        [-30, 32].forEach(x => { const w = wrap(a, `translate(${x},28)`); stamp(c, w, 'spokes', { class: s === 'highlight' ? 'sgs-spin' : null }); });
        if (s === 'good') { const w = wrap(a, 'translate(30,-34)'); stamp(c, w, 'passbadge'); [[-26, -26, 0], [-2, -36, .5], [46, -12, 1]].forEach(([x, y, d]) => { const w2 = wrap(a, `translate(${x},${y}) scale(.7)`); stamp(c, w2, 'spark', { class: 'sgs-twinkle', style: `animation-delay:${d}s` }); }); }
        if (s === 'bad') { const w = wrap(a, 'translate(30,-34)'); stamp(c, w, 'failtag'); }
        return 'below';
      },
      learner(a, o, s, c) { stamp(c, a, 'moto-learner'); return 'below'; },
      judge(a, o, s, c) { stamp(c, a, 'moto-judge'); return 'below'; },
      container(a, o, s, c) { stamp(c, a, 'moto-container'); return 'below'; },
      measure(a, o, s, c) {
        stamp(c, a, 'moto-gauge');
        const ang = -120 + frac(o) * 240;
        const n = wrap(a, `rotate(${ang.toFixed(1)})`);
        n.appendChild(mk('path', { d: 'M-2.6,6 L0,-32 L2.6,6 Z', fill: '#ff5a3c' }));
        a.appendChild(mk('circle', { r: 5, fill: CHROME }));
        if (o.label != null) text(a, short(o.label, 6), 0, 25, String(o.label).length > 4 ? 10 : 13, '#fff', { 'font-family': 'var(--font-mono,ui-monospace,monospace)' });
        return 'none';
      },
      target(a, o, s, c) { stamp(c, a, 'moto-target'); const w = wrap(a, 'translate(0,0)'); stamp(c, w, 'moto-flag', { class: 'sgs-wave' }); return 'below'; },
      feature(a, o, s, c) { stamp(c, a, 'moto-' + pick(MOTO_FEAT, o.cls, { sparkplug: 'plug', spark: 'plug', tire: 'tyre', wheel: 'tyre' })); return 'below'; },
    },
    plain: {
      item(a, o, s, c) {
        stamp(c, a, 'plain-item');
        if (s === 'good' || s === 'bad') { const m = mk('g'); m.innerHTML = s === 'good' ? check(0, 0, 2.2) : cross(0, 0, 2.2); a.appendChild(m); }
        else if (o.label != null && String(o.label).length <= 3) { text(a, o.label, 0, 9, 26, '#fff'); return 'none'; }
        return 'below';
      },
      learner(a, o, s, c) { stamp(c, a, 'plain-learner'); return 'below'; },
      judge(a, o, s, c) { stamp(c, a, 'plain-judge'); return 'below'; },
      container(a, o, s, c) { stamp(c, a, 'plain-container'); return 'below'; },
      measure(a, o, s, c) {
        stamp(c, a, 'plain-measure'); const f = frac(o);
        a.appendChild(mk('rect', { x: -42, y: -14, width: (84 * f).toFixed(1), height: 28, rx: 7, fill: 'var(--sc,var(--accent))' }));
        if (o.label != null) text(a, short(o.label, 7), 0, 7, 18, 'var(--ink)', { stroke: 'var(--panel,#fff)', 'stroke-width': 4, 'paint-order': 'stroke' });
        return 'none';
      },
      target(a, o, s, c) { stamp(c, a, 'plain-target'); return 'below'; },
      feature(a, o, s, c) { stamp(c, a, 'plain-feature'); if (o.label != null) { text(a, short(o.label, 5), 6, 7, 18, '#fff'); return 'none'; } return 'below'; },
      unknown(a, o, s, c) { stamp(c, a, 'plain-unknown'); return 'below'; },
    },
  };

  /* ---------- background bands & container regions (drawn directly, sized) ---------- */
  function rootWidth(ctx) {
    const r = ctx.root; if (!r) return 600;
    const vb = r.getAttribute && r.getAttribute('viewBox'); if (vb) { const p = vb.split(/[\s,]+/).map(Number); if (p[2] > 0) return p[2]; }
    return r.clientWidth || +r.getAttribute('width') || 600;
  }
  function drawBackground(g, world, o, ctx) {
    const x = +o.x || 0, y = +o.y || 0, w = +o.w > 0 ? +o.w : rootWidth(ctx), h = +o.h > 0 ? +o.h : (+o.size > 0 ? +o.size : 60);
    g.setAttribute('pointer-events', 'none'); g.setAttribute('class', g.getAttribute('class') + ' sgs-bg');
    const R = (a) => g.appendChild(mk('rect', a)), L = (a) => g.appendChild(mk('line', a));
    if (world === 'food') {
      const wall = h * 0.62, t = Math.max(12, Math.min(28, wall / 2));
      R({ x, y, width: w, height: wall, fill: 'var(--panel-2,#f6f3ee)' });
      for (let yy = y + t; yy < y + wall; yy += t) L({ x1: x, x2: x + w, y1: yy, y2: yy, stroke: 'var(--grid,#ddd)', 'stroke-width': 1.5 });
      let row = 0; for (let yy = y; yy < y + wall; yy += t, row++) for (let xx = x + (row % 2 ? t / 2 : 0); xx < x + w; xx += t) L({ x1: xx, x2: xx, y1: yy, y2: Math.min(yy + t, y + wall), stroke: 'var(--grid,#ddd)', 'stroke-width': 1.5 });
      R({ x, y: y + wall, width: w, height: h - wall, fill: WOOD });
      R({ x, y: y + wall, width: w, height: Math.min(4, (h - wall) / 3), fill: 'rgba(255,255,255,.35)' });
      R({ x, y: y + h - Math.min(6, (h - wall) / 3), width: w, height: Math.min(6, (h - wall) / 3), fill: 'rgba(0,0,0,.18)' });
      for (let i = 0; i < 4; i++) { const yy = y + wall + (h - wall) * (0.3 + i * 0.15); g.appendChild(mk('path', { d: `M${x} ${yy.toFixed(1)} Q${x + w * 0.3} ${(yy - 2).toFixed(1)} ${x + w * 0.55} ${yy.toFixed(1)} T${x + w} ${yy.toFixed(1)}`, stroke: 'rgba(90,50,20,.18)', fill: 'none', 'stroke-width': 1.2 })); }
    } else if (world === 'football') {
      R({ x, y, width: w, height: h, fill: TURF });
      const n = 10, step = w / n;
      for (let i = 0; i < n; i += 2) R({ x: x + i * step, y, width: step, height: h, fill: 'rgba(0,0,0,.07)' });
      for (let i = 1; i < n; i++) L({ x1: x + i * step, x2: x + i * step, y1: y, y2: y + h, stroke: 'rgba(255,255,255,.85)', 'stroke-width': 2 });
      for (let i = 0; i < n; i++) for (let k = 1; k < 5; k++) { const xx = x + i * step + k * step / 5; [0.33, 0.67].forEach(f => L({ x1: xx, x2: xx, y1: y + h * f - 3, y2: y + h * f + 3, stroke: 'rgba(255,255,255,.7)', 'stroke-width': 1.5 })); }
      if (h >= 50 && w >= 360) for (let i = 1; i < n; i++) { const yd = (i <= 5 ? i : n - i) * 10; text(g, yd, x + i * step, y + h - 6, 11, 'rgba(255,255,255,.8)', { 'font-weight': 800 }); }
      L({ x1: x, x2: x + w, y1: y + 1, y2: y + 1, stroke: '#fff', 'stroke-width': 2 }); L({ x1: x, x2: x + w, y1: y + h - 1, y2: y + h - 1, stroke: '#fff', 'stroke-width': 2 });
    } else if (world === 'moto') {
      R({ x, y, width: w, height: h, fill: ASPH });
      const kh = Math.max(3, Math.min(7, h * 0.12));
      for (let xx = x, i = 0; xx < x + w; xx += 16, i++) { R({ x: xx, y, width: Math.min(16, x + w - xx), height: kh, fill: i % 2 ? '#f4f4f4' : '#d83a2e' }); R({ x: xx, y: y + h - kh, width: Math.min(16, x + w - xx), height: kh, fill: i % 2 ? '#d83a2e' : '#f4f4f4' }); }
      L({ x1: x, x2: x + w, y1: y + h / 2, y2: y + h / 2, stroke: '#f5f0dc', 'stroke-width': Math.max(2, Math.min(4, h * 0.05)), 'stroke-dasharray': '18 14' });
      R({ x, y: y + kh, width: w, height: Math.max(2, h * 0.08), fill: 'rgba(255,255,255,.06)' });
    } else {
      R({ x, y, width: w, height: h, fill: 'var(--panel-2,#f6f6f6)' });
      for (let xx = x + 24; xx < x + w; xx += 24) L({ x1: xx, x2: xx, y1: y, y2: y + h, stroke: 'var(--grid,#ddd)', 'stroke-width': 1 });
      for (let yy = y + 24; yy < y + h; yy += 24) L({ x1: x, x2: x + w, y1: yy, y2: yy, stroke: 'var(--grid,#ddd)', 'stroke-width': 1 });
    }
  }
  function drawRegion(g, world, o) {
    const w = +o.w, h = +o.h, x0 = -w / 2, y0 = -h / 2, r = Math.min(14, w / 8, h / 8);
    const R = (a) => g.appendChild(mk('rect', a));
    let ink = 'var(--ink)';
    if (world === 'food') {
      R({ x: x0, y: y0 + 3, width: w, height: h, rx: r, fill: 'rgba(0,0,0,.14)' });
      R({ x: x0, y: y0, width: w, height: h, rx: r, fill: WOOD });
      for (let i = 1; i < 5; i++) { const yy = y0 + h * i / 5; g.appendChild(mk('path', { d: `M${x0 + 6} ${yy} Q${x0 + w * 0.4} ${yy - 3} ${x0 + w - 6} ${yy}`, stroke: 'rgba(90,50,20,.18)', fill: 'none', 'stroke-width': 1.3 })); }
      R({ x: x0 + 3, y: y0 + 3, width: w - 6, height: h - 6, rx: Math.max(0, r - 3), fill: 'none', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1.5 });
      if (o.cls) R({ x: x0, y: y0, width: w, height: h, rx: r, fill: 'none', stroke: 'var(--sc)', 'stroke-width': 3 });
      ink = '#3b2412';
    } else if (world === 'football') {
      R({ x: x0, y: y0, width: w, height: h, fill: TURF });
      R({ x: x0, y: y0, width: w, height: h, fill: 'var(--sc,var(--c1))', opacity: 0.28 });
      for (let xx = x0 - h; xx < x0 + w; xx += 18) g.appendChild(mk('line', { x1: Math.max(x0, xx), y1: xx < x0 ? y0 + (x0 - xx) : y0, x2: Math.min(x0 + w, xx + h), y2: xx + h > x0 + w ? y0 + (x0 + w - xx) : y0 + h, stroke: 'rgba(255,255,255,.12)', 'stroke-width': 5 }));
      R({ x: x0, y: y0, width: w, height: h, fill: 'none', stroke: '#fff', 'stroke-width': 3 });
      ink = '#fff';
    } else if (world === 'moto') {
      R({ x: x0, y: y0, width: w, height: h, rx: 4, fill: ASPH });
      R({ x: x0 + 2, y: y0 + 2, width: w - 4, height: h - 4, rx: 3, fill: 'none', stroke: '#1d1f24', 'stroke-width': 4 });
      R({ x: x0 + 2, y: y0 + 2, width: w - 4, height: h - 4, rx: 3, fill: 'none', stroke: '#f2c200', 'stroke-width': 4, 'stroke-dasharray': '10 8' });
      if (o.cls) R({ x: x0 + 8, y: y0 + 8, width: w - 16, height: h - 16, rx: 2, fill: 'none', stroke: 'var(--sc)', 'stroke-width': 2, opacity: 0.8 });
      ink = '#fff';
    } else {
      R({ x: x0, y: y0, width: w, height: h, rx: r, fill: 'var(--panel-2,#f6f6f6)', stroke: 'var(--sc,var(--muted))', 'stroke-width': 2, 'stroke-dasharray': '7 5' });
    }
    if (o.label != null && o.label !== '') {
      const t = text(g, o.label, x0 + 10, y0 + 17, 13, ink, { 'text-anchor': 'start' });
      if (world === 'football' || world === 'moto') t.setAttribute('letter-spacing', '1');
    }
  }

  /* ---------- public API ---------- */
  function role(parent, roleName, opts) {
    const o = opts || {};
    let g = null;
    try {
      ensureCss();
      const w = o.world ? normWorld(o.world) : curWorld();
      const r = ROLES.indexOf(roleName) >= 0 ? roleName : 'unknown';
      const s = STATES.indexOf(o.state) >= 0 ? o.state : 'neutral';
      const size = +o.size > 0 ? +o.size : 48;
      const x = Number.isFinite(+o.x) ? +o.x : 0, y = Number.isFinite(+o.y) ? +o.y : 0;
      // parent may be an HTML element: create a little svg for it
      let host = parent;
      if (host && host.namespaceURI !== NS && host.appendChild) {
        const pad = size * 0.2, box = r === 'background' ? null : size + pad * 2;
        const sv = mk('svg', box ? { width: box, height: box, viewBox: `${-box / 2} ${-box / 2} ${box} ${box}`, class: 'sgs-host', style: 'overflow:visible' } : { width: +o.w || 600, height: +o.h || size, class: 'sgs-host' });
        host.appendChild(sv); host = sv;
      }
      const ctx = ctxFor(host);
      const n = clsNum(o.cls);
      const style = [];
      if (n) style.push(`--sc:var(--c${n})`);
      if (s === 'bad' && w === 'food') style.push('--dish:#8f8a5c;--sauce:#6f7a45;--leaf:#6b6b4a');
      if (s === 'good' && w === 'plain' && !n && r === 'item') style.push('--sc:var(--good)');
      if (s === 'bad' && w === 'plain' && !n && r === 'item') style.push('--sc:var(--bad)');
      g = mk('g', { class: `sgs sgs-${w} sgs-${r} sgs-${s}` + (n ? ' sgs-c' + n : ''), 'data-role': r, 'data-state': s, style: style.join(';') || null });
      if (r === 'background') { drawBackground(g, w, o, ctx); if (host) host.appendChild(g); return g; }
      g.setAttribute('transform', `translate(${x},${y})`);
      if (r === 'container' && +o.w > 0 && +o.h > 0) {
        drawRegion(g, w, o);
        if (s === 'highlight') g.insertBefore(mk('rect', { x: -o.w / 2 - 5, y: -o.h / 2 - 5, width: +o.w + 10, height: +o.h + 10, rx: 16, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 3, class: 'sgs-glow' }), g.firstChild);
        if (host) host.appendChild(g); return g;
      }
      const k = size / 100;
      const art = mk('g', { transform: `scale(${+k.toFixed(4)})` }); g.appendChild(art);
      if (s === 'highlight') { const rw = wrap(art, null, 'sgs-glow'); stamp(ctx, rw, 'ring'); }
      const drawer = (D[w] && D[w][r]) || D.plain[r] || D.plain.unknown;
      const lab = drawer(art, o, s, ctx, g, size);
      // generic state badge for roles without their own state art
      if ((s === 'good' || s === 'bad') && r !== 'item') { const b = wrap(art, 'translate(34,-40)'); stamp(ctx, b, s === 'good' ? 'b-good' : 'b-bad'); }
      if (lab === 'below' && o.label != null && o.label !== '') {
        const fs = Math.max(10, Math.min(13, size * 0.22));
        text(g, short(o.label, 18), 0, size * 0.5 + fs + 1, fs, 'var(--ink)', { 'font-weight': 600, stroke: 'var(--panel,#fff)', 'stroke-width': 3, 'paint-order': 'stroke' });
      }
      if (host) host.appendChild(g);
      return g;
    } catch (e) {
      try { console.warn('[SG.scene] role failed', roleName, e); } catch (_) {}
      try {
        const fb = mk('g', { class: 'sgs sgs-fallback', transform: `translate(${+o.x || 0},${+o.y || 0})` });
        fb.appendChild(mk('circle', { r: Math.max(4, (+o.size || 48) * 0.3), fill: 'var(--muted)', opacity: 0.5 }));
        if (parent && parent.appendChild) parent.appendChild(fb);
        return fb;
      } catch (_) { return g; }
    }
  }

  const WORDS = {
    food: { item: 'dish', items: 'dishes', learner: 'chef', judge: 'critic', good: 'fresh', bad: 'spoiled', container: 'plate', measure: 'score card', target: 'signature dish', feature: 'ingredient' },
    football: { item: 'player', items: 'players', learner: 'coach', judge: 'referee', good: 'touchdown', bad: 'fumble', container: 'huddle', measure: 'scoreboard', target: 'trophy', feature: 'stat' },
    moto: { item: 'bike', items: 'bikes', learner: 'mechanic', judge: 'inspector', good: 'passed', bad: 'failed', container: 'garage', measure: 'lap timer', target: 'chequered flag', feature: 'part' },
    plain: { item: 'observation', items: 'observations', learner: 'learner', judge: 'measure', good: 'positive', bad: 'negative', container: 'group', measure: 'metric', target: 'target', feature: 'feature' },
  };
  function words(w) { return Object.assign({}, WORDS[normWorld(w == null ? curWorld() : w)]); }
  function onWorld(cb) {
    if (typeof cb !== 'function' || !SG.onLens) return function () {};
    return SG.onLens(l => cb(normWorld(l)));
  }
  const ICONS = {
    food: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M8 5c-1-1.5 1-2.5 0-4M12 5c-1-1.5 1-2.5 0-4M16 5c-1-1.5 1-2.5 0-4" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/><rect x="1" y="9" width="3.5" height="2.2" rx="1" fill="#2a2d34"/><rect x="19.5" y="9" width="3.5" height="2.2" rx="1" fill="#2a2d34"/><path d="M4 8h16v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#b9c1ca"/><rect x="4" y="12" width="16" height="2.2" fill="#e5483b"/><rect x="3" y="7" width="18" height="2" rx="1" fill="#8b949e"/></svg>',
    football: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><g transform="rotate(-35 12 12)"><ellipse cx="12" cy="12" rx="10.5" ry="6.5" fill="#7a4a26"/><path d="M3.5 9.5h1.5M3.5 14.5h1.5M19 9.5h1.5M19 14.5h1.5" stroke="#fff" stroke-width="1.2"/><path d="M8 12h8M9.5 10.3v3.4M12 10.3v3.4M14.5 10.3v3.4" stroke="#fff" stroke-width="1.2"/></g></svg>',
    moto: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><circle cx="5" cy="16" r="4" fill="none" stroke="#2a2d34" stroke-width="2.2"/><circle cx="19" cy="16" r="4" fill="none" stroke="#2a2d34" stroke-width="2.2"/><path d="M5 16l4-6h6l4 6M15 10l2-3h2" stroke="#6b7280" stroke-width="1.8" fill="none" stroke-linejoin="round"/><path d="M8.5 9.5c2-3 6-3 7.5-1l-1 2h-6z" fill="#d55e00"/><path d="M4 9.5c1.5-1 3-1 4.5 0" stroke="#7a4a26" stroke-width="2" stroke-linecap="round"/></svg>',
    plain: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="currentColor"/></svg>',
  };
  function icon(w) { return ICONS[normWorld(w == null ? curWorld() : w)]; }

  SG.scene = { world: curWorld, role, words, onWorld, icon, roles: ROLES.slice(), states: STATES.slice(), worlds: WORLDS.slice() };
})();
