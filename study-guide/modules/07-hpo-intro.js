(function () {
  'use strict';

  /* ---------- small helpers (module-private) ---------- */
  const T = (x, y, s, a) => SG.svg('text', Object.assign({ x, y, 'font-size': 12, fill: 'var(--ink)' }, a || {}), s);
  const L = (x1, y1, x2, y2, a) => SG.svg('line', Object.assign({ x1, y1, x2, y2, stroke: 'var(--grid)' }, a || {}));
  const R = (x, y, w, h, a) => SG.svg('rect', Object.assign({ x, y, width: Math.max(0, w), height: Math.max(0, h) }, a || {}));
  const C = (cx, cy, r, a) => SG.svg('circle', Object.assign({ cx, cy, r }, a || {}));
  const pick = (o) => o[SG.lens()] || o.plain;
  const sci = (v) => { if (v === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(v))); return Math.abs(e) >= 3 ? (v / Math.pow(10, e)).toFixed(0) + 'e' + (e < 0 ? '-' : '+') + String(Math.abs(e)).padStart(2, '0') : SG.fmt(v); };
  const info = (el) => { const d = SG.h('div', { class: 'note', style: { marginTop: '6px' } }); el.appendChild(d); return d; };

  /* ============ VIZ 1: grid vs random search, one important HP ============ */
  function vizGridRandom(el) {
    let n = 16, seed = 7;
    const xStar = 0.41;
    // loss surface: x (important) matters a lot, y (unimportant) barely
    const f = (x, y) => 0.6 - 0.45 * Math.exp(-((x - xStar) ** 2) / (2 * 0.035 ** 2)) + 0.04 * (y - 0.5) ** 2;
    const lab = () => pick({ plain: ['HP 1 (important)', 'HP 2 (unimportant)'], food: ['oven temp (matters!)', 'rack height (barely)'], football: ['blitz rate (matters!)', 'jersey color (barely)'], moto: ['shock preload (matters!)', 'mirror angle (barely)'] });
    let fg;
    const out = info(el);
    function points() {
      const k = Math.max(1, Math.floor(Math.sqrt(n)));
      const grid = [];
      for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) grid.push([k === 1 ? 0.5 : i / (k - 1), k === 1 ? 0.5 : j / (k - 1)]);
      const r = SG.rng(seed), rand = [];
      for (let i = 0; i < n; i++) rand.push([r(), r()]);
      return { grid, rand, k };
    }
    function panel(svg, x0, y0, w, h, pts, title, col) {
      const sx = SG.scale([0, 1], [x0, x0 + w]), sy = SG.scale([0, 1], [y0 + h, y0]);
      const cells = 30;
      for (let i = 0; i < cells; i++) {
        const xv = (i + 0.5) / cells, v = f(xv, 0.5);
        svg.appendChild(R(sx(i / cells), y0, w / cells + 0.5, h, { fill: 'var(--c3)', opacity: (0.6 - v) / 0.45 * 0.55 + 0.03 }));
      }
      svg.appendChild(R(x0, y0, w, h, { fill: 'none', stroke: 'var(--muted)' }));
      svg.appendChild(T(x0, y0 - 6, title, { 'font-weight': 'bold' }));
      // marginal strip below: projections onto the important axis
      const stripY = y0 + h + 14;
      svg.appendChild(L(x0, stripY, x0 + w, stripY, { stroke: 'var(--muted)' }));
      // marginal curve
      let d = '';
      for (let i = 0; i <= 100; i++) { const xv = i / 100; d += (i ? 'L' : 'M') + sx(xv) + ',' + (stripY + 30 - (0.6 - f(xv, 0.5)) / 0.45 * 26); }
      svg.appendChild(SG.svg('path', { d, fill: 'none', stroke: 'var(--c3)', 'stroke-width': 1.5 }));
      let best = null;
      pts.forEach(p => {
        const v = f(p[0], p[1]);
        if (!best || v < best.v) best = { p, v };
        svg.appendChild(C(sx(p[0]), sy(p[1]), 4, { fill: col, stroke: 'var(--bg)' }));
        svg.appendChild(L(sx(p[0]), stripY - 5, sx(p[0]), stripY + 5, { stroke: col, 'stroke-width': 2 }));
      });
      svg.appendChild(C(sx(best.p[0]), sy(best.p[1]), 8, { fill: 'none', stroke: 'var(--bad)', 'stroke-width': 2 }));
      svg.appendChild(L(sx(xStar), y0, sx(xStar), y0 + h, { stroke: 'var(--good)', 'stroke-dasharray': '4 3' }));
      const distinct = new Set(pts.map(p => p[0].toFixed(6))).size;
      return { best: best.v, distinct };
    }
    fg = SG.fig(el, (svg, W, H) => {
      const { grid, rand, k } = points();
      const narrow = W < 520, pad = 14;
      const pw = narrow ? W - 2 * pad : (W - 3 * pad) / 2, ph = narrow ? (H - 150) / 2 : H - 90;
      const l = lab();
      const a = panel(svg, pad, 22, pw, ph, grid, 'Grid search (' + k + '×' + k + ' = ' + grid.length + ' evals)', 'var(--c1)');
      const bx = narrow ? pad : 2 * pad + pw, by = narrow ? 22 + ph + 72 : 22;
      const b = panel(svg, bx, by, pw, ph, rand, 'Random search (' + rand.length + ' evals)', 'var(--c2)');
      svg.appendChild(T(pad, H - 6, (narrow ? '' : 'x-axis: ') + l[0] + ' · y-axis: ' + l[1], { 'font-size': 12, fill: 'var(--muted)' }));
      out.innerHTML = '<b>Grid</b>: ' + a.distinct + ' distinct values of the important HP, best loss ' + SG.fmt(a.best) +
        ' &nbsp;|&nbsp; <b>Random</b>: ' + b.distinct + ' distinct values, best loss ' + SG.fmt(b.best) +
        '. True optimum 0.15 at the dashed line. The tick strip under each panel is the projection onto the important axis — the grid "wastes" ' +
        (grid.length - a.distinct) + ' evaluations re-testing the same ' + a.distinct + ' values of HP 1 with different (irrelevant) HP 2 values.';
    }, { height: 380 });
    el.appendChild(SG.controls(
      SG.slider({ label: 'Budget (evals)', min: 4, max: 64, step: 1, value: n, onInput: v => { n = v; fg.redraw(); } }),
      SG.button('New random seed', () => { seed = (seed * 31 + 7) % 9973; fg.redraw(); })
    ));
    const un = SG.onLens(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ============ VIZ 2: nested resampling step-through ============ */
  function vizNested(el) {
    let K = 3, J = 4, nev = 20, step = 0;
    const out = info(el);
    const steps = () => { const s = []; for (let i = 0; i < K; i++) { for (let j = 0; j < J; j++) s.push({ i, j, kind: 'inner' }); s.push({ i, kind: 'refit' }); s.push({ i, kind: 'outer' }); } s.push({ kind: 'done' }); return s; };
    const names = () => pick({
      plain: { inner: 'inner validation fold', outer: 'outer test fold', tr: 'training data' },
      food: { inner: 'test-kitchen tasting', outer: 'blind guest tasting', tr: 'practice batches' },
      football: { inner: 'scrimmage film', outer: 'regular-season games', tr: 'practice reps' },
      moto: { inner: 'practice session', outer: 'race', tr: 'practice laps' }
    });
    const fg = SG.fig(el, (svg, W, H) => {
      const S = steps(); step = Math.min(step, S.length - 1);
      const st = S[step], nm = names();
      const pad = 12, bw = W - 2 * pad, N = K * J * 2;
      const unit = bw / N;
      // outer row
      svg.appendChild(T(pad, 16, 'Outer resampling (' + K + '-fold CV): estimates performance', { 'font-weight': 'bold' }));
      const oi = st.kind === 'done' ? -1 : st.i;
      for (let f = 0; f < K; f++) {
        const isTest = f === oi;
        svg.appendChild(R(pad + f * (bw / K), 24, bw / K - 2, 26, { fill: isTest ? 'var(--bg)' : 'var(--c1)', stroke: isTest ? 'var(--c4)' : 'none', 'stroke-width': 2, opacity: oi < 0 ? 0.35 : (isTest && st.kind !== 'outer' ? 0.6 : 1) }));
        svg.appendChild(T(pad + f * (bw / K) + 6, 42, (isTest ? 'TEST ' : 'train ') + (W < 520 ? '' : 'fold ' + (f + 1)), { fill: isTest ? 'var(--ink)' : 'var(--bg)' }));
      }
      if (oi >= 0) {
        // inner rows: outer-train data split into J folds
        svg.appendChild(T(pad, 74, 'Inner resampling (' + J + '-fold CV) on the outer TRAIN part only → selects ϑ*', { 'font-weight': 'bold' }));
        const trainW = bw;
        for (let j = 0; j < J; j++) {
          const y = 84 + j * 22;
          for (let g = 0; g < J; g++) {
            const isVal = g === j;
            const active = st.kind === 'inner' && st.j === j;
            svg.appendChild(R(pad + g * (trainW / J), y, trainW / J - 2, 16, { fill: isVal ? 'var(--c5)' : 'var(--c2)', opacity: active ? 1 : (st.kind === 'inner' && st.j < j ? 0.15 : 0.45) }));
          }
          if (st.kind === 'inner' && st.j === j) svg.appendChild(T(pad + 2, y + 13, '▶', { fill: 'var(--bg)' }));
        }
        const yb = 84 + J * 22 + 10;
        const msg = st.kind === 'inner'
          ? 'Outer iter ' + (st.i + 1) + ', inner fold ' + (st.j + 1) + ': every one of the ' + nev + ' candidate configurations ϑ is trained on the light-blue inner-train part and scored on the ' + nm.inner + ' (orange). The outer TEST fold is never touched.'
          : st.kind === 'refit'
            ? 'Outer iter ' + (st.i + 1) + ': average the ' + J + ' inner scores per ϑ → pick ϑ* (best mean). Refit the learner with ϑ* on the WHOLE outer-train part (' + nm.tr + ').'
            : 'Outer iter ' + (st.i + 1) + ': the model with ϑ* predicts the outer TEST fold (' + nm.outer + '). This score is unbiased — that data played no role in choosing ϑ*.';
        const fo = SG.svg('foreignObject', { x: pad, y: yb, width: bw, height: H - yb - 4 });
        fo.appendChild(SG.h('div', { style: { fontSize: '13px', color: 'var(--ink)' } }, msg));
        svg.appendChild(fo);
      } else {
        const fo = SG.svg('foreignObject', { x: pad, y: 70, width: bw, height: H - 74 });
        fo.appendChild(SG.h('div', { style: { fontSize: '13px', color: 'var(--ink)' } }, 'Done: the ' + K + ' outer test scores are aggregated → the estimate of the TUNED learner\'s performance (what benchmark() reports for an AutoTuner). Note that each outer fold may have picked a different ϑ*!'));
        svg.appendChild(fo);
      }
      const fits = K * (nev * J + 1);
      out.innerHTML = 'Step ' + (step + 1) + ' / ' + S.length + '. Cost: outer folds × (n_evals × inner folds + 1 refit) = ' + K + ' × (' + nev + ' × ' + J + ' + 1) = <b>' + fits + '</b> model fits.';
    }, { height: 300 });
    el.appendChild(SG.controls(
      SG.button('◀ Back', () => { step = Math.max(0, step - 1); fg.redraw(); }, { kind: 'ghost' }),
      SG.button('Next step ▶', () => { step = Math.min(steps().length - 1, step + 1); fg.redraw(); }, { kind: 'primary' }),
      SG.button('Reset', () => { step = 0; fg.redraw(); }, { kind: 'ghost' }),
      SG.slider({ label: 'Outer folds', min: 2, max: 5, value: K, onInput: v => { K = v; step = 0; fg.redraw(); } }),
      SG.slider({ label: 'Inner folds', min: 2, max: 5, value: J, onInput: v => { J = v; step = 0; fg.redraw(); } }),
      SG.slider({ label: 'n_evals', min: 5, max: 100, step: 5, value: nev, onInput: v => { nev = v; fg.redraw(); } })
    ));
    const un = SG.onLens(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ============ VIZ 3: search-space builder (linear vs log) ============ */
  function vizSpace(el) {
    let type = 'p_dbl', loE = -5, hiE = 5, log = true, mode = 'random', res = 5, name = 'cost';
    const code = SG.h('pre', { class: 'code', style: { whiteSpace: 'pre-wrap', fontSize: '12px' } });
    const out = info(el);
    function sample() {
      const lo = Math.pow(10, loE), hi = Math.pow(10, hiE);
      const a = log ? Math.log(lo) : lo, b = log ? Math.log(hi) : hi;
      let u = [];
      if (mode === 'random') { const r = SG.rng(11); for (let i = 0; i < 80; i++) u.push(a + r() * (b - a)); }
      else for (let i = 0; i < res; i++) u.push(res === 1 ? a : a + i * (b - a) / (res - 1));
      let v = u.map(x => log ? Math.exp(x) : x);
      if (type === 'p_int') v = v.map(x => Math.round(x));
      return { v, lo, hi };
    }
    const fg = SG.fig(el, (svg, W, H) => {
      const { v, lo, hi } = sample();
      const pad = 20, w = W - 2 * pad;
      const sLin = SG.scale([lo, hi], [pad, pad + w]);
      const lLo = Math.log10(Math.max(lo, 1e-12)), lHi = Math.log10(hi);
      const sLog = SG.scale([lLo, lHi], [pad, pad + w]);
      const rows = [{ y: 60, t: 'Linear axis (what the learner receives, untransformed view)', s: x => sLin(x) }, { y: 150, t: 'log10 axis (orders of magnitude)', s: x => sLog(Math.log10(Math.max(x, 1e-12))) }];
      rows.forEach((rw, ri) => {
        svg.appendChild(T(pad, rw.y - 30, rw.t, { 'font-weight': 'bold' }));
        svg.appendChild(L(pad, rw.y, pad + w, rw.y, { stroke: 'var(--muted)' }));
        const ticks = ri === 0 ? [lo, (lo + hi) / 2, hi] : (() => { const t = []; for (let e = Math.ceil(lLo); e <= lHi; e += (lHi - lLo > 6 ? 2 : 1)) t.push(Math.pow(10, e)); return t; })();
        ticks.forEach(t => { const x = rw.s(t); svg.appendChild(L(x, rw.y - 4, x, rw.y + 4, { stroke: 'var(--muted)' })); if (W >= 520 || ri === 1) svg.appendChild(T(x - 14, rw.y + 18, sci(t), { 'font-size': 12, fill: 'var(--muted)' })); });
        const jr = SG.rng(3);
        v.forEach(x => svg.appendChild(C(rw.s(x), rw.y - 8 - jr() * 14, 3, { fill: log ? 'var(--c2)' : 'var(--c1)', opacity: 0.75 })));
      });
      const mid = Math.sqrt(lo * hi);
      const below1 = v.filter(x => x < 1).length;
      const belowMid = v.filter(x => x < (lo + hi) / 2).length;
      svg.appendChild(T(pad, H - 10, 'Points: ' + v.length + ' · below the arithmetic midpoint ' + sci((lo + hi) / 2) + ': ' + belowMid + ' · below 1: ' + below1, { fill: 'var(--muted)' }));
      out.innerHTML = log
        ? 'With <code>logscale = TRUE</code> the tuner searches uniformly in log(' + name + ') ∈ [' + SG.fmt(Math.log(lo), 2) + ', ' + SG.fmt(Math.log(hi), 2) + '] and back-transforms with exp(). Every order of magnitude gets the same share of the points (geometric midpoint ' + sci(mid) + ').'
        : 'On a regular scale almost all points land in the top order of magnitude: values like 0.001 vs 0.01 vs 0.1 are practically never tried. That is why the slide says "0.1 vs 1 might have a similar effect to 1 vs 10 → use a logarithmic scale".';
      const lo_s = sci(lo), hi_s = sci(hi), lg = log ? ', logscale = TRUE' : '';
      code.textContent =
        '# (a) explicit search space with paradox::ps()\nsearch_space = ps(\n  ' + name + ' = ' + type + '(lower = ' + lo_s + ', upper = ' + hi_s + lg + ')\n)\n\n' +
        '# (b) same thing via to_tune() directly in the learner\nlearner$param_set$values$' + name + ' = to_tune(' + lo_s + ', ' + hi_s + lg + ')\n' +
        (log ? '\n# (c) equivalent manual trafo (tuner sees log-values)\nsearch_space = ps(\n  ' + name + ' = p_dbl(lower = log(' + lo_s + '), upper = log(' + hi_s + '),\n    trafo = function(x) ' + (type === 'p_int' ? 'as.integer(round(exp(x)))' : 'exp(x)') + ')\n)\n' : '') +
        (mode === 'grid' ? '\ngenerate_design_grid(search_space, ' + res + 'L)   # ' + res + ' equidistant values (before trafo)\n' : '\ngenerate_design_random(search_space, 80L)\n');
    }, { height: 230 });
    el.appendChild(SG.controls(
      SG.select({ label: 'Constructor', value: type, options: [{ value: 'p_dbl', label: 'p_dbl (double)' }, { value: 'p_int', label: 'p_int (integer)' }], onChange: v => { type = v; name = v === 'p_int' ? 'minsplit' : 'cost'; if (v === 'p_int') { loE = Math.max(loE, 0); } fg.redraw(); } }),
      SG.slider({ label: 'lower = 10^', min: -5, max: 1, value: loE, onInput: v => { loE = type === 'p_int' ? Math.max(0, v) : v; fg.redraw(); } }),
      SG.slider({ label: 'upper = 10^', min: 2, max: 5, value: hiE, onInput: v => { hiE = v; fg.redraw(); } }),
      SG.select({ label: 'Scale', value: 'log', options: [{ value: 'log', label: 'logscale = TRUE' }, { value: 'lin', label: 'regular (linear)' }], onChange: v => { log = v === 'log'; fg.redraw(); } }),
      SG.select({ label: 'Design', value: mode, options: [{ value: 'random', label: 'random (80 pts)' }, { value: 'grid', label: 'grid' }], onChange: v => { mode = v; fg.redraw(); } }),
      SG.slider({ label: 'grid resolution', min: 2, max: 11, value: res, onInput: v => { res = v; fg.redraw(); } })
    ));
    el.appendChild(code);
    return () => fg.destroy();
  }

  /* ============ VIZ 4: simulated annealing on a 1D multimodal function ============ */
  function vizSA(el) {
    const f = x => 0.05 * x * x - 1.5 * Math.cos(2 * x) + 0.3 * Math.sin(5 * x) + 2;
    let T0 = 3, alpha = 0.95, st, timer = null;
    const reset = () => { st = { x: 8.5, T: T0, it: 0, hist: [], best: 8.5, last: null, r: SG.rng(42) }; st.hist.push({ x: st.x, T: st.T, acc: true }); };
    reset();
    const out = info(el);
    function step() {
      const r = st.r, sigma = 0.4 + 2.5 * st.T / Math.max(T0, 1e-9);
      let xn = st.x + sigma * SG.randn(r); xn = Math.max(-10, Math.min(10, xn));
      const d = f(xn) - f(st.x);
      const p = d <= 0 ? 1 : Math.exp(-d / Math.max(st.T, 1e-9));
      const u = r(), acc = u < p;
      st.last = { from: st.x, to: xn, d, p, u, acc, T: st.T };
      if (acc) st.x = xn;
      if (f(st.x) < f(st.best)) st.best = st.x;
      st.T *= alpha; st.it++;
      st.hist.push({ x: st.x, T: st.T, acc });
      if (st.hist.length > 400) st.hist.shift();
    }
    const fg = SG.fig(el, (svg, W, H) => {
      const pad = 30, h1 = H * 0.62, w = W - pad - 10;
      const sx = SG.scale([-10, 10], [pad, pad + w]), sy = SG.scale([0, 8.5], [h1, 14]);
      let d = '';
      for (let i = 0; i <= 300; i++) { const x = -10 + 20 * i / 300; d += (i ? 'L' : 'M') + sx(x) + ',' + sy(f(x)); }
      svg.appendChild(L(pad, h1, pad + w, h1, { stroke: 'var(--muted)' }));
      svg.appendChild(SG.svg('path', { d, fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2 }));
      svg.appendChild(T(pad, 12, pick({ plain: 'objective c(ϑ) (lower = better)', food: 'bitterness of the cake vs. oven setting', football: 'points allowed vs. scheme setting', moto: 'lap-time loss vs. suspension setting' }), { fill: 'var(--muted)' }));
      st.hist.slice(-25).forEach((hh, i, arr) => svg.appendChild(C(sx(hh.x), sy(f(hh.x)), 3, { fill: 'var(--c2)', opacity: 0.15 + 0.6 * i / arr.length })));
      if (st.last) {
        svg.appendChild(C(sx(st.last.to), sy(f(st.last.to)), 6, { fill: 'none', stroke: st.last.acc ? 'var(--good)' : 'var(--bad)', 'stroke-width': 2 }));
      }
      svg.appendChild(C(sx(st.x), sy(f(st.x)), 7, { fill: 'var(--c4)', stroke: 'var(--bg)' }));
      svg.appendChild(C(sx(st.best), sy(f(st.best)), 10, { fill: 'none', stroke: 'var(--good)', 'stroke-dasharray': '3 2' }));
      // temperature schedule
      const y2 = h1 + 22, h2 = H - y2 - 18;
      svg.appendChild(T(pad, y2 - 6, 'Temperature T over iterations (T ← ' + alpha + '·T)' /* 2dp exception: α up to 0.995 (see slider) */, { fill: 'var(--muted)' }));
      const n = Math.max(60, st.hist.length);
      const tx = SG.scale([0, n], [pad, pad + w]), ty = SG.scale([0, T0], [y2 + h2, y2]);
      let pd = '';
      st.hist.forEach((hh, i) => { pd += (i ? 'L' : 'M') + tx(i) + ',' + ty(hh.T); });
      svg.appendChild(R(pad, y2, w, h2, { fill: 'none', stroke: 'var(--grid)' }));
      svg.appendChild(SG.svg('path', { d: pd, fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2 }));
      st.hist.forEach((hh, i) => { if (!hh.acc) svg.appendChild(L(tx(i), y2 + h2, tx(i), y2 + h2 - 5, { stroke: 'var(--bad)' })); });
      const ls = st.last;
      // 2dp exception: T, Δ, p and u in SA shrink towards 0 → SG.sig keeps 2 significant digits
      out.innerHTML = 'Iteration ' + st.it + ', T = ' + SG.sig(st.T) + ', current c = ' + SG.fmt(f(st.x)) + ', best so far = ' + SG.fmt(f(st.best)) + ' (global min ≈ 0.55 at x ≈ 0).' +
        (ls ? '<br>Last proposal: Δ = c(new) − c(old) = ' + SG.sig(ls.d) + (ls.d <= 0 ? ' ≤ 0 → always accept.' : ' > 0 → accept with p = exp(−Δ/T) = exp(−' + SG.sig(ls.d) + '/' + SG.sig(ls.T) + ') = <b>' + SG.sig(ls.p) + '</b>; drew u = ' + SG.sig(ls.u) + ' → ' + (ls.acc ? '<span style="color:var(--good)">accepted (uphill move!)</span>' : '<span style="color:var(--bad)">rejected</span>') + '.') : '') +
        '<br>Hot = exploration (uphill moves often accepted, big jumps); cold = exploitation (almost only downhill). Red ticks = rejected proposals.';
    }, { height: 340 });
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    el.appendChild(SG.controls(
      SG.button('Step', () => { step(); fg.redraw(); }, { kind: 'primary' }),
      SG.button('Run / pause', () => { if (timer) stop(); else timer = setInterval(() => { step(); fg.redraw(); if (st.T < 1e-3) stop(); }, 60); }),
      SG.button('Reset', () => { stop(); reset(); fg.redraw(); }, { kind: 'ghost' }),
      SG.slider({ label: 'Start temp T₀', min: 0.1, max: 6, step: 0.1, value: T0, onInput: v => { T0 = v; stop(); reset(); fg.redraw(); } }),
      SG.slider({ label: 'Cooling α', min: 0.8, max: 0.995, step: 0.005, value: alpha, format: v => String(+v.toFixed(3)) /* 2dp exception: α = 0.995 would round to 1 (= no cooling) at 2 dp */, onInput: v => { alpha = v; stop(); reset(); fg.redraw(); } })
    ));
    return () => { stop(); fg.destroy(); };
  }

  /* ============ VIZ 5: optimistic bias / winner's curse ============ */
  function vizWinner(el) {
    let n = 50, sd = 0.03, seed = 5;
    const out = info(el);
    function sim(nc, s, r) {
      const tr = [], est = [];
      for (let i = 0; i < nc; i++) { const t = 0.30 + 0.012 * SG.randn(r); tr.push(t); est.push(t + s * SG.randn(r)); }
      let w = 0; for (let i = 1; i < nc; i++) if (est[i] < est[w]) w = i;
      return { tr, est, w };
    }
    const fg = SG.fig(el, (svg, W, H) => {
      const r = SG.rng(seed), S = sim(n, sd, r);
      // average optimism over 300 replications
      const r2 = SG.rng(seed + 1000); let gap = 0, regret = 0;
      for (let k = 0; k < 300; k++) { const s2 = sim(n, sd, r2); gap += s2.tr[s2.w] - s2.est[s2.w]; regret += s2.tr[s2.w] - Math.min.apply(null, s2.tr); }
      gap /= 300; regret /= 300;
      const pad = 44, w = W - pad - 14, h = H - 60;
      const lo = 0.18, hi = 0.42;
      const sx = SG.scale([lo, hi], [pad, pad + w]), sy = SG.scale([lo, hi], [h + 10, 10]);
      svg.appendChild(R(pad, 10, w, h, { fill: 'none', stroke: 'var(--grid)' }));
      svg.appendChild(L(sx(lo), sy(lo), sx(hi), sy(hi), { stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
      [0.2, 0.3, 0.4].forEach(t => { svg.appendChild(T(sx(t) - 10, h + 26, t.toFixed(1), { fill: 'var(--muted)' })); svg.appendChild(T(4, sy(t) + 4, t.toFixed(1), { fill: 'var(--muted)' })); });
      svg.appendChild(T(pad, H - 8, 'x: true CE of configuration (unseen data) · y: tuning (inner) estimate', { fill: 'var(--muted)' }));
      const clamp = v => Math.max(lo, Math.min(hi, v));
      S.tr.forEach((t, i) => { if (i !== S.w) svg.appendChild(C(sx(clamp(t)), sy(clamp(S.est[i])), 3.5, { fill: 'var(--c1)', opacity: 0.6 })); });
      const tw = S.tr[S.w], ew = S.est[S.w];
      svg.appendChild(L(sx(clamp(tw)), sy(clamp(ew)), sx(clamp(tw)), sy(clamp(tw)), { stroke: 'var(--bad)', 'stroke-width': 2 }));
      svg.appendChild(C(sx(clamp(tw)), sy(clamp(ew)), 7, { fill: 'var(--bad)' }));
      svg.appendChild(C(sx(clamp(tw)), sy(clamp(tw)), 5, { fill: 'none', stroke: 'var(--bad)', 'stroke-width': 2 }));
      const small = v => Math.abs(v) >= 0.01 ? SG.fmt(v) : SG.sig(v); // 2dp exception: averages below 0.01 keep 2 significant digits instead of collapsing to 0
      out.innerHTML = 'Winner (red): tuning estimate <b>' + SG.fmt(ew) + '</b>, true CE <b>' + SG.fmt(tw) + '</b> → optimism ' + SG.fmt(tw - ew) +
        '. Averaged over 300 repetitions: optimism ≈ <b>' + small(gap) + '</b>, and the winner is on average ' + small(regret) + ' worse than the truly best config. ' +
        pick({ plain: 'More configs or noisier estimates → bigger winner\'s curse. Only fresh (outer) data gives an honest number.', food: 'The batch that "won" the test-kitchen tasting partly won by luck — guests will rate it lower.', football: 'The preseason star partly got lucky — expect him to regress in the regular season.', moto: 'The setup that topped one practice session partly got lucky (cool track, a tow) — expect slower laps in the race.' });
    }, { height: 340 });
    el.appendChild(SG.controls(
      SG.slider({ label: '# configs tried', min: 1, max: 300, value: n, onInput: v => { n = v; fg.redraw(); } }),
      SG.slider({ label: 'noise of estimate (sd)', min: 0, max: 0.06, step: 0.005, value: sd, format: v => SG.sig(v) /* exception: small sd (0.005) keeps 2 significant digits */, onInput: v => { sd = v; fg.redraw(); } }),
      SG.button('Re-draw', () => { seed++; fg.redraw(); })
    ));
    const un = SG.onLens(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ============ VIZ 6: compare search behaviour of four tuners ============ */
  function vizCompare(el) {
    let budget = 60, seed = 3;
    // surrogate of the rpart landscape: small cp good, minsplit mildly matters
    const f = (cp, ms) => 0.29 + 0.9 * cp * (1 - 0.3 * cp) + 0.004 * (ms - 3) * (ms - 3) / 9 + (cp > 0.2 ? 0.2 : 0);
    function runAll() {
      const res = {};
      const k = Math.max(1, Math.floor(Math.sqrt(budget)));
      const g = []; for (let i = 0; i < k; i++) for (let j = 0; j < Math.min(k, 10); j++) g.push([0.001 + i * (0.499 / Math.max(1, k - 1)), Math.round(1 + j * 9 / Math.max(1, Math.min(k, 10) - 1))]);
      res.grid = g.slice(0, budget);
      let r = SG.rng(seed); res.rand = []; for (let i = 0; i < budget; i++) res.rand.push([0.001 + r() * 0.499, 1 + r() * 9]);
      // simulated annealing
      r = SG.rng(seed + 1); let x = [0.001 + r() * 0.499, 1 + r() * 9], Tt = 0.05; res.sa = [x.slice()];
      while (res.sa.length < budget) {
        const y = [Math.min(0.5, Math.max(0.001, x[0] + 0.15 * SG.randn(r))), Math.min(10, Math.max(1, x[1] + 2.5 * SG.randn(r)))];
        res.sa.push(y); const d = f(y[0], y[1]) - f(x[0], x[1]);
        if (d <= 0 || r() < Math.exp(-d / Tt)) x = y; Tt *= 0.95;
      }
      // simple (mu+lambda)-ES with adaptive step (stand-in for CMA-ES behaviour)
      r = SG.rng(seed + 2); let m = [0.3, 5], s = [0.12, 2.5]; res.es = [];
      while (res.es.length < budget) {
        const kids = []; for (let i = 0; i < 6 && res.es.length < budget; i++) { const c = [Math.min(0.5, Math.max(0.001, m[0] + s[0] * SG.randn(r))), Math.min(10, Math.max(1, m[1] + s[1] * SG.randn(r)))]; kids.push(c); res.es.push(c); }
        kids.push(m); kids.sort((a, b) => f(a[0], a[1]) - f(b[0], b[1]));
        const top = kids.slice(0, 3); m = [top.reduce((a, c) => a + c[0], 0) / 3, top.reduce((a, c) => a + c[1], 0) / 3];
        s = [Math.max(0.005, 0.5 * s[0] + 0.5 * Math.abs(top[0][0] - top[2][0]) * 1.2), Math.max(0.3, 0.5 * s[1] + 0.5 * Math.abs(top[0][1] - top[2][1]) * 1.2)];
      }
      return res;
    }
    const out = info(el);
    const fg = SG.fig(el, (svg, W, H) => {
      const res = runAll();
      const names = [['grid', 'Grid Search'], ['rand', 'Random Search'], ['sa', 'GenSA (sim. annealing)'], ['es', 'ES (CMA-ES-like)']];
      const pad = 10, pw = (W - 3 * pad) / 2, ph = (H - 3 * pad - 24) / 2;
      const bests = [];
      names.forEach((nm, i) => {
        const x0 = pad + (i % 2) * (pw + pad), y0 = 18 + pad + Math.floor(i / 2) * (ph + pad);
        const sx = SG.scale([0, 0.5], [x0, x0 + pw]), sy = SG.scale([1, 10], [y0 + ph, y0]);
        svg.appendChild(R(x0, y0, pw, ph, { fill: 'none', stroke: 'var(--grid)' }));
        svg.appendChild(T(x0 + 4, y0 - 4, nm[1], { 'font-weight': 'bold' }));
        let b = 1;
        res[nm[0]].forEach(p => { const v = f(p[0], p[1]); b = Math.min(b, v); const q = Math.min(1, (v - 0.29) / 0.45); svg.appendChild(C(sx(p[0]), sy(p[1]), 3.2, { fill: q < 0.15 ? 'var(--c1)' : q < 0.4 ? 'var(--c3)' : 'var(--c5)', opacity: 0.8 })); });
        bests.push(nm[1] + ': ' + SG.fmt(b));
      });
      svg.appendChild(T(pad, 14, 'x: cp ∈ [0.001, 0.5] · y: minsplit ∈ [1, 10] · dark = low CE', { fill: 'var(--muted)' }));
      out.innerHTML = 'Best surrogate CE with ' + budget + ' evals — ' + bests.join(' · ') + '. Grid: regular lattice; random: uniform scatter; GenSA: random but drifts towards small cp; ES/CMA-ES: concentrates around the promising region.';
    }, { height: 400 });
    el.appendChild(SG.controls(
      SG.slider({ label: 'Budget (n_evals)', min: 9, max: 250, value: budget, onInput: v => { budget = v; fg.redraw(); } }),
      SG.button('New seed', () => { seed++; fg.redraw(); })
    ));
    return () => fg.destroy();
  }

  /* ===================== v3 helpers: D3 guard, scene kit fallback ===================== */
  const hasD3 = () => !!(window.d3 && window.d3.select && window.d3.scaleLinear && window.d3.axisBottom);
  const FB_WORDS = {
    plain: { item: 'observation', items: 'observations', learner: 'learner', judge: 'judge', good: 'positive', bad: 'negative', container: 'group', measure: 'metric', target: 'target', feature: 'feature' },
    food: { item: 'dish', items: 'dishes', learner: 'chef', judge: 'critic', good: 'fresh', bad: 'spoiled', container: 'plate', measure: 'score card', target: 'signature dish', feature: 'ingredient' },
    football: { item: 'player', items: 'players', learner: 'coach', judge: 'referee', good: 'touchdown', bad: 'fumble', container: 'huddle', measure: 'scoreboard', target: 'trophy', feature: 'stat' },
    moto: { item: 'bike', items: 'bikes', learner: 'mechanic', judge: 'inspector', good: 'passed', bad: 'failed', container: 'garage', measure: 'lap timer', target: 'chequered flag', feature: 'part' }
  };
  const world = () => (SG.scene && typeof SG.scene.world === 'function' ? SG.scene.world() : SG.lens()) || 'plain';
  const words = () => { let w = null; try { w = SG.scene && SG.scene.words ? SG.scene.words(world()) : null; } catch (e) { w = null; } return Object.assign({}, FB_WORDS[world()] || FB_WORDS.plain, w || {}); };
  const onWorld = (cb) => (SG.scene && typeof SG.scene.onWorld === 'function' ? SG.scene.onWorld(cb) : SG.onLens(cb));
  /** role(): SG.scene.role if available, else a neutral glyph (so the visual works before/without scenes.js) */
  function role(parent, r, o) {
    if (SG.scene && typeof SG.scene.role === 'function') { try { return SG.scene.role(parent, r, o); } catch (e) { /* fall through */ } }
    const s = o.size || 24;
    const g = SG.svg('g', { transform: 'translate(' + o.x + ',' + o.y + ')' });
    const col = o.state === 'good' ? 'var(--good)' : o.state === 'bad' ? 'var(--bad)' : o.state === 'highlight' ? 'var(--accent)' : (o.cls ? SG.color(o.cls) : 'var(--muted)');
    if (r === 'container') g.appendChild(R(-s / 2, -s / 2, s, s, { rx: 5, fill: 'none', stroke: col, 'stroke-width': 2 }));
    else if (r === 'learner' || r === 'judge') { g.appendChild(C(0, -s * 0.22, s * 0.2, { fill: col })); g.appendChild(R(-s * 0.25, 0, s * 0.5, s * 0.42, { rx: 4, fill: col })); }
    else if (r === 'measure') { g.appendChild(R(-s * 0.18, -s / 2, s * 0.36, s, { rx: 4, fill: 'none', stroke: col, 'stroke-width': 2 })); g.appendChild(R(-s * 0.1, 0, s * 0.2, s * 0.42, { fill: col })); }
    else g.appendChild(C(0, 0, s * 0.32, { fill: col, stroke: 'var(--bg)' }));
    if (o.label) g.appendChild(T(0, s / 2 + 12, o.label, { 'text-anchor': 'middle', 'font-size': 12 }));
    parent.appendChild(g);
    return g;
  }
  /** plain-SVG linear axis (fallback when D3 is missing) */
  function axisFallback(svg, sc, orient, at, ticks, fmtT) {
    const [a, b] = [sc.dom ? sc.dom[0] : 0, sc.dom ? sc.dom[1] : 1];
    for (let i = 0; i <= ticks; i++) {
      const v = a + (b - a) * i / ticks, p = sc(v);
      if (orient === 'x') { svg.appendChild(L(p, at, p, at + 4, { stroke: 'var(--muted)' })); svg.appendChild(T(p, at + 16, fmtT(v), { 'text-anchor': 'middle', fill: 'var(--muted)' })); }
      else { svg.appendChild(L(at - 4, p, at, p, { stroke: 'var(--muted)' })); svg.appendChild(T(at - 6, p + 4, fmtT(v), { 'text-anchor': 'end', fill: 'var(--muted)' })); }
    }
  }
  const lin = (dom, ran) => { const f = SG.scale(dom, ran); f.dom = dom; return f; };
  function d3Axis(svg, scale, orient, at, ticks, fmtT) {
    const d3 = window.d3;
    const ax = (orient === 'x' ? d3.axisBottom(scale) : d3.axisLeft(scale)).ticks(ticks).tickFormat(fmtT);
    const g = d3.select(svg).append('g').attr('transform', orient === 'x' ? 'translate(0,' + at + ')' : 'translate(' + at + ',0)').call(ax);
    g.selectAll('text').attr('fill', 'var(--muted)').attr('font-size', 12);
    g.selectAll('line,path').attr('stroke', 'var(--muted)');
  }

  /* surrogate rpart landscape on (cp, minsplit), log10(cp) in [-3, log10(0.5)] */
  const surrogateCE = (cp, ms) => { const u = (Math.log10(cp) + 3) / (Math.log10(0.5) + 3); return 0.282 + 0.07 * u * u + 0.004 * Math.abs(ms - 3) * (1 - u); };

  /* ============ NEW CHART A: tuning archive (config index vs score, best-so-far) ============ */
  function vizArchive(el) {
    let tuner = 'random_search', nev = 49, seed = 11;
    const out = info(el);
    function run() {
      const r = SG.rng(seed), arch = [];
      const lo = Math.log10(0.001), hi = Math.log10(0.5);
      if (tuner === 'grid_search') {
        const pts = [];
        for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) pts.push([Math.pow(10, lo + (hi - lo) * i / 6) , 1 + Math.round(9 * j / 6)]);
        // mlr3 evaluates the grid in random order
        for (let i = pts.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [pts[i], pts[k]] = [pts[k], pts[i]]; }
        pts.slice(0, Math.min(nev, 49)).forEach(p => arch.push(p));
      } else {
        for (let i = 0; i < nev; i++) arch.push([0.001 + r() * (0.5 - 0.001), 1 + Math.floor(r() * 10)]);
      }
      let best = Infinity;
      return arch.map((p, i) => { const y = surrogateCE(p[0], p[1]) + 0.012 * SG.randn(r); best = Math.min(best, y); return { i: i + 1, cp: p[0], ms: p[1], y, best }; });
    }
    const fg = SG.fig(el, (svg, W, H) => {
      const A = run(), narrow = W < 520;
      const pl = narrow ? 40 : 52, pr = 12, pt = 24, pb = 40;
      const n = Math.max(2, A.length);
      const ymin = Math.min(...A.map(a => a.y)) - 0.01, ymax = Math.max(...A.map(a => a.y)) + 0.01;
      const yTicks = Math.max(1, Math.min(5, Math.floor((ymax - ymin) / 0.01 + 1e-9)));
      const lab = pick({ plain: 'classif.ce (tuning score)', food: 'off-ness of the batch (lower = tastier)', football: 'yards allowed per play (scaled)', moto: 'lap-time gap to the record (scaled)' });
      svg.appendChild(T(pl, 14, lab + ' · ' + (tuner === 'grid_search' ? 'grid (res. 7, ' + A.length + ' of 49 points)' : 'random search (' + A.length + ' evals)'), { 'font-weight': 'bold' }));
      let sx, sy;
      if (hasD3()) {
        const d3 = window.d3;
        sx = d3.scaleLinear().domain([1, n]).range([pl, W - pr]);
        sy = d3.scaleLinear().domain([ymin, ymax]).range([H - pb, pt]);
        d3Axis(svg, sx, 'x', H - pb, narrow ? 4 : 8, d3.format('d'));
        d3Axis(svg, sy, 'y', pl, yTicks, v => SG.fmt(v)); // 2-dp ticks; tick count keeps steps >= 0.01 so labels stay distinct
        const sel = d3.select(svg);
        sel.append('g').selectAll('circle').data(A).join('circle')
          .attr('cx', d => sx(d.i)).attr('cy', d => sy(d.y)).attr('r', narrow ? 3 : 4)
          .attr('fill', d => d.y === d.best ? 'var(--c2)' : 'var(--c1)').attr('opacity', 0.8)
          .append('title').text(d => 'eval ' + d.i + ': cp=' + SG.sig(d.cp) /* 2dp exception: cp spans 0.001–0.5 */ + ', minsplit=' + d.ms + ', ce=' + SG.fmt(d.y));
        sel.append('path').datum(A).attr('fill', 'none').attr('stroke', 'var(--good)').attr('stroke-width', 2.5)
          .attr('d', d3.line().x(d => sx(d.i)).y(d => sy(d.best)).curve(d3.curveStepAfter));
      } else {
        sx = lin([1, n], [pl, W - pr]); sy = lin([ymin, ymax], [H - pb, pt]);
        svg.appendChild(L(pl, H - pb, W - pr, H - pb, { stroke: 'var(--muted)' })); svg.appendChild(L(pl, pt, pl, H - pb, { stroke: 'var(--muted)' }));
        axisFallback(svg, sx, 'x', H - pb, narrow ? 4 : 8, v => String(Math.round(v)));
        axisFallback(svg, sy, 'y', pl, yTicks, v => SG.fmt(v));
        A.forEach(d => svg.appendChild(C(sx(d.i), sy(d.y), narrow ? 3 : 4, { fill: d.y === d.best ? 'var(--c2)' : 'var(--c1)', opacity: 0.8 })));
        let dd = '';
        A.forEach((d, k) => { dd += (k ? 'H' + sx(d.i) + 'V' + sy(d.best) : 'M' + sx(d.i) + ',' + sy(d.best)); });
        svg.appendChild(SG.svg('path', { d: dd, fill: 'none', stroke: 'var(--good)', 'stroke-width': 2.5 }));
      }
      svg.appendChild(T((pl + W - pr) / 2, H - 6, narrow ? 'evaluation #' : 'evaluation # (row of $archive)', { 'text-anchor': 'middle', fill: 'var(--muted)' }));
      const b = A.reduce((m, a) => (a.y < m.y ? a : m), A[0]);
      out.innerHTML = 'Every dot is one row of <code>instance$archive</code>; the green staircase is the best-so-far curve. Its last value is <code>instance$result_y</code> = <b>' + SG.fmt(b.y) +
        '</b> at cp = ' + SG.sig(b.cp) + ', minsplit = ' + b.ms + ' (eval #' + b.i + '). ' +
        (tuner === 'grid_search' && nev > 49 ? 'Grid exhausted after 49 points although n_evals = ' + nev + '. ' : '') +
        'Note: this best value was <em>selected</em> as the minimum of noisy scores — it is optimistic.';
    }, { height: 320, label: 'tuning archive scatter with best-so-far line' });
    el.appendChild(SG.controls(
      SG.select({ label: 'Tuner', value: tuner, options: [{ value: 'random_search', label: 'tnr("random_search")' }, { value: 'grid_search', label: 'tnr("grid_search", resolution = 7)' }], onChange: v => { tuner = v; fg.redraw(); } }),
      SG.slider({ label: 'n_evals', min: 5, max: 100, step: 1, value: nev, onInput: v => { nev = v; fg.redraw(); } }),
      SG.button('New seed', () => { seed = (seed * 17 + 3) % 9973; SG.sfx && SG.sfx.play('click'); fg.redraw(); }, { kind: 'ghost' })
    ));
    const un = SG.onLens(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ============ NEW CHART B: linear vs log-scale sampling histogram (per decade) ============ */
  function vizLogHist(el) {
    let N = 200, seed = 5, show = 'both';
    const out = info(el);
    const LO = -5, HI = 5;
    function sample() {
      const r = SG.rng(seed), lin_ = new Array(HI - LO).fill(0), log_ = new Array(HI - LO).fill(0);
      for (let i = 0; i < N; i++) {
        const vLin = Math.pow(10, LO) + r() * (Math.pow(10, HI) - Math.pow(10, LO));
        const vLog = Math.exp(Math.log(Math.pow(10, LO)) + r() * (Math.log(Math.pow(10, HI)) - Math.log(Math.pow(10, LO))));
        lin_[Math.min(HI - LO - 1, Math.max(0, Math.floor(Math.log10(vLin)) - LO))]++;
        log_[Math.min(HI - LO - 1, Math.max(0, Math.floor(Math.log10(vLog)) - LO))]++;
      }
      return { lin_, log_ };
    }
    const fg = SG.fig(el, (svg, W, H) => {
      const { lin_, log_ } = sample(), narrow = W < 520;
      const pl = narrow ? 34 : 46, pr = 10, pt = 26, pb = 44, nb = HI - LO;
      const series = [];
      if (show !== 'log') series.push({ k: 'linear', d: lin_, c: 'var(--c1)' });
      if (show !== 'linear') series.push({ k: 'logscale = TRUE', d: log_, c: 'var(--c2)' });
      const ymax = Math.max(1, ...series.flatMap(s => s.d));
      const name = pick({ plain: 'cost', food: 'salt (g)', football: 'film hours', moto: 'damping force' });
      svg.appendChild(T(pl, 14, 'Where ' + N + ' sampled values of ' + name + ' ∈ [1e-5, 1e5] land, per decade', { 'font-weight': 'bold' }));
      const bandW = (W - pl - pr) / nb, bw = Math.max(2, (bandW - 6) / series.length);
      const sy = hasD3() ? window.d3.scaleLinear().domain([0, ymax]).nice().range([H - pb, pt]) : lin([0, ymax], [H - pb, pt]);
      if (hasD3()) d3Axis(svg, sy, 'y', pl, 4, window.d3.format('d')); else { svg.appendChild(L(pl, pt, pl, H - pb, { stroke: 'var(--muted)' })); axisFallback(svg, sy, 'y', pl, 4, v => String(Math.round(v))); }
      svg.appendChild(L(pl, H - pb, W - pr, H - pb, { stroke: 'var(--muted)' }));
      const bars = [];
      for (let b = 0; b < nb; b++) {
        series.forEach((s, si) => bars.push({ x: pl + b * bandW + 3 + si * bw, v: s.d[b], c: s.c, k: s.k, b }));
        const e = LO + b;
        if (!narrow || b % 2 === 0) svg.appendChild(T(pl + b * bandW + bandW / 2, H - pb + 15, narrow ? '1e' + e : '1e' + e + '–1e' + (e + 1), { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': narrow ? 11 : 12 }));
      }
      if (hasD3()) {
        window.d3.select(svg).append('g').selectAll('rect').data(bars).join('rect')
          .attr('x', d => d.x).attr('width', bw - 1).attr('y', d => sy(d.v)).attr('height', d => Math.max(0, (H - pb) - sy(d.v))).attr('fill', d => d.c)
          .append('title').text(d => d.k + ': ' + d.v + ' values in decade 1e' + (LO + d.b));
      } else bars.forEach(d => svg.appendChild(R(d.x, sy(d.v), bw - 1, (H - pb) - sy(d.v), { fill: d.c })));
      // legend
      let lx = pl;
      series.forEach(s => { svg.appendChild(R(lx, H - 16, 10, 10, { fill: s.c })); svg.appendChild(T(lx + 14, H - 7, s.k)); lx += 14 + s.k.length * 7 + 18; });
      const topLin = lin_[nb - 1] / N, topLog = log_[nb - 1] / N;
      out.innerHTML = 'Linear sampling: <b>' + Math.round(topLin * 100) + '%</b> of the values fall in the top decade 1e4–1e5 (theory: 90%); the six decades below 1e1 get ' + lin_.slice(0, 6).reduce((a, b) => a + b, 0) + ' values. ' +
        'Log scale: about ' + Math.round(topLog * 100) + '% per decade (theory: 10% each). That is what <code>p_dbl(1e-5, 1e5, logscale = TRUE)</code> or <code>trafo = function(x) 10^x</code> buys you.';
    }, { height: 300, label: 'histogram of sampled values per decade, linear vs log scale' });
    el.appendChild(SG.controls(
      SG.select({ label: 'Show', value: show, options: [{ value: 'both', label: 'both' }, { value: 'linear', label: 'linear only' }, { value: 'log', label: 'log only' }], onChange: v => { show = v; fg.redraw(); } }),
      SG.slider({ label: 'Samples', min: 50, max: 1000, step: 50, value: N, onInput: v => { N = v; fg.redraw(); } }),
      SG.button('Resample', () => { seed = (seed * 29 + 1) % 9973; SG.sfx && SG.sfx.play('click'); fg.redraw(); }, { kind: 'ghost' })
    ));
    const un = SG.onLens(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ============ NEW CHART C: nested-resampling cost calculator (bar chart) ============ */
  function vizCost(el) {
    let Ko = 10, Ki = 1, nev = 100;
    const out = info(el);
    let sliders;
    const fg = SG.fig(el, (svg, W, H) => {
      const narrow = W < 520;
      const rows = [
        { k: narrow ? 'one config, CV' : 'one fixed config, outer CV', v: Ko, c: 'var(--c3)', f: Ko + '' },
        { k: narrow ? 'naive tuning' : 'naive tuning on the outer folds', v: nev * Ko, c: 'var(--c4)', f: nev + ' × ' + Ko },
        { k: narrow ? 'nested' : 'nested resampling (AutoTuner)', v: Ko * (nev * Ki + 1), c: 'var(--c2)', f: Ko + ' × (' + nev + ' × ' + Ki + ' + 1)' }
      ];
      const pl = narrow ? 8 : 200, pr = narrow ? 8 : 70, top = 28, rowH = (H - top - 20) / rows.length;
      const vmax = Math.max(...rows.map(r => r.v));
      const sx = hasD3() ? window.d3.scaleLinear().domain([0, vmax]).range([pl, W - pr]) : lin([0, vmax], [pl, W - pr]);
      svg.appendChild(T(8, 16, 'Model fits needed (each = one training run)', { 'font-weight': 'bold' }));
      rows.forEach((r, i) => {
        const y = top + i * rowH, bh = narrow ? rowH * 0.38 : rowH * 0.55, by = narrow ? y + rowH * 0.45 : y + (rowH - bh) / 2;
        svg.appendChild(T(narrow ? pl : pl - 8, narrow ? y + rowH * 0.38 : by + bh / 2 + 4, r.k, { 'text-anchor': narrow ? 'start' : 'end' }));
        svg.appendChild(R(pl, by, sx(r.v) - pl, bh, { fill: r.c, rx: 3 }));
        const tx = sx(r.v) + 6, inside = tx > W - (narrow ? 90 : 60);
        svg.appendChild(T(inside ? sx(r.v) - 6 : tx, by + bh / 2 + 4, r.v.toLocaleString('en-US') + (narrow ? '' : '  = ' + r.f), { 'text-anchor': inside ? 'end' : 'start', fill: inside ? 'var(--bg)' : 'var(--ink)', 'font-weight': 'bold' }));
      });
      out.innerHTML = 'Nested cost = K<sub>outer</sub> × (n_evals × K<sub>inner</sub> + 1) = ' + Ko + ' × (' + nev + ' × ' + Ki + ' + 1) = <b>' + (Ko * (nev * Ki + 1)).toLocaleString('en-US') +
        '</b> fits' + (Ki === 1 ? ' (inner holdout = 1 fit per configuration)' : '') + ' — ' + SG.fmt(Ko * (nev * Ki + 1) / (nev * Ko), 2) + '× the naive tuning run, which is cheaper only because it is optimistically biased.';
    }, { height: 230, label: 'bar chart of model fits' });
    const mk = () => SG.controls(
      SG.slider({ label: 'K outer', min: 2, max: 10, value: Ko, onInput: v => { Ko = v; fg.redraw(); } }),
      SG.slider({ label: 'K inner (1 = holdout)', min: 1, max: 10, value: Ki, onInput: v => { Ki = v; fg.redraw(); } }),
      SG.slider({ label: 'n_evals', min: 10, max: 250, step: 10, value: nev, onInput: v => { nev = v; fg.redraw(); } }),
      SG.button('Slide 5/3/50', () => { Ko = 5; Ki = 3; nev = 50; rebuild(); }, { kind: 'ghost' }),
      SG.button('Tutorial 10/holdout/100', () => { Ko = 10; Ki = 1; nev = 100; rebuild(); }, { kind: 'ghost' })
    );
    function rebuild() { const nw = mk(); el.replaceChild(nw, sliders); sliders = nw; SG.sfx && SG.sfx.play('click'); fg.redraw(); }
    sliders = mk(); el.appendChild(sliders);
    return () => fg.destroy();
  }

  /* ============ LENS VISUAL 1: grid vs random on a settings board with a measure gauge ============ */
  function sceneGridRandom(el) {
    let mode = 'grid', n = 16, seed = 3;
    const xStar = 0.62;
    const f = (x, y) => 0.6 - 0.45 * Math.exp(-((x - xStar) ** 2) / (2 * 0.05 ** 2)) + 0.04 * (y - 0.5) ** 2;
    const out = info(el);
    const axes = () => pick({ plain: ['important HP →', 'unimportant HP →'], food: ['oven temperature (matters!) →', 'rack height (barely) →'], football: ['blitz rate (matters!) →', 'jersey color (barely) →'], moto: ['shock preload, clicks (matters!) →', 'mirror angle (barely) →'] });
    const fg = SG.fig(el, (svg, W, H) => {
      const wd = words(), narrow = W < 520, ax = axes();
      const gw = narrow ? 52 : 90, pad = 12;
      const bx = pad + 14, by = 24, bw = W - gw - bx - pad - 6, bh = H - by - 34;
      const sx = SG.scale([0, 1], [bx, bx + bw]), sy = SG.scale([0, 1], [by + bh, by]);
      // shaded loss bands (important axis only)
      const cells = 24;
      for (let i = 0; i < cells; i++) { const v = f((i + 0.5) / cells, 0.5); svg.appendChild(R(sx(i / cells), by, bw / cells + 0.5, bh, { fill: 'var(--good)', opacity: (0.6 - v) / 0.45 * 0.35 + 0.02 })); }
      svg.appendChild(R(bx, by, bw, bh, { fill: 'none', stroke: 'var(--muted)', rx: 4 }));
      svg.appendChild(T(bx, by - 8, (mode === 'grid' ? 'Grid search' : 'Random search') + ' · ' + n + ' ' + wd.items + ' = ' + n + ' configurations', { 'font-weight': 'bold' }));
      svg.appendChild(T(bx + bw / 2, H - 8, ax[0], { 'text-anchor': 'middle', fill: 'var(--muted)' }));
      const yl = T(bx - 6, by + bh / 2, ax[1], { 'text-anchor': 'middle', fill: 'var(--muted)', transform: 'rotate(-90 ' + (bx - 6) + ' ' + (by + bh / 2) + ')' });
      svg.appendChild(yl);
      // configurations
      const pts = [];
      if (mode === 'grid') { const k = Math.round(Math.sqrt(n)); for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) pts.push([(i + 0.5) / k, (j + 0.5) / k]); }
      else { const r = SG.rng(seed); for (let i = 0; i < n; i++) pts.push([0.04 + 0.92 * r(), 0.04 + 0.92 * r()]); }
      const size = Math.max(14, Math.min(28, bw / (Math.sqrt(n) * 2.2)));
      let best = null;
      pts.forEach(p => { const v = f(p[0], p[1]); if (!best || v < best.v) best = { p, v }; });
      pts.forEach(p => {
        const v = f(p[0], p[1]);
        role(svg, 'item', { x: sx(p[0]), y: sy(p[1]), size, state: p === best.p ? 'highlight' : (v < 0.3 ? 'good' : 'neutral') });
        svg.appendChild(L(sx(p[0]), by + bh - 3, sx(p[0]), by + bh + 3, { stroke: 'var(--c1)', 'stroke-width': 2 }));
      });
      svg.appendChild(L(sx(xStar), by, sx(xStar), by + bh, { stroke: 'var(--good)', 'stroke-dasharray': '4 3' }));
      // measure gauge
      const gx = W - pad - gw / 2, gTop = by + 30, gH = bh - 70;
      role(svg, 'measure', { x: gx, y: by + 8, size: narrow ? 26 : 32 });
      svg.appendChild(R(gx - 9, gTop, 18, gH, { rx: 6, fill: 'var(--panel)', stroke: 'var(--muted)' }));
      const q = Math.max(0, Math.min(1, (0.6 - best.v) / 0.45));
      svg.appendChild(R(gx - 7, gTop + gH * (1 - q), 14, gH * q, { rx: 5, fill: q > 0.8 ? 'var(--good)' : q > 0.4 ? 'var(--c4)' : 'var(--bad)' }));
      svg.appendChild(T(gx, gTop + gH + 16, 'best ' + SG.fmt(best.v), { 'text-anchor': 'middle', 'font-size': narrow ? 11 : 12 }));
      if (!narrow) svg.appendChild(T(gx, gTop + gH + 30, wd.measure, { 'text-anchor': 'middle', fill: 'var(--muted)' }));
      const distinct = new Set(pts.map(p => p[0].toFixed(5))).size;
      out.innerHTML = 'Each ' + wd.item + ' on the board is one configuration ϑ (one practice run). The ' + wd.measure + ' shows the best loss found: <b>' + SG.fmt(best.v) +
        '</b> (optimum 0.15 on the dashed line). Distinct values tried on the axis that matters: <b>' + distinct + '</b> — ' +
        (mode === 'grid' ? 'the grid re-tests the same ' + distinct + ' columns with irrelevant values of the other setting.' : 'random search tries a new value with almost every ' + wd.item + '.');
    }, { height: 360, label: 'settings board: grid vs random search' });
    el.appendChild(SG.controls(
      SG.button('Grid', () => { mode = 'grid'; SG.sfx && SG.sfx.play('toggle'); fg.redraw(); }, { kind: 'primary' }),
      SG.button('Random', () => { mode = 'random'; SG.sfx && SG.sfx.play('toggle'); fg.redraw(); }),
      SG.button('New random draw', () => { seed = (seed * 13 + 5) % 9973; mode = 'random'; fg.redraw(); }, { kind: 'ghost' }),
      SG.select({ label: 'Budget', value: '16', options: [{ value: '9', label: '9 (3×3)' }, { value: '16', label: '16 (4×4)' }, { value: '25', label: '25 (5×5)' }], onChange: v => { n = +v; fg.redraw(); } })
    ));
    const un = onWorld(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ============ LENS VISUAL 2: nested resampling as containers inside containers ============ */
  function sceneNested(el) {
    let K = 3, J = 3, active = 0;
    const out = info(el);
    const fg = SG.fig(el, (svg, W, H) => {
      const wd = words(), narrow = W < 520, pad = 8;
      const top = 26, ow = (W - pad * (K + 1)) / K, oh = H - top - 30;
      svg.appendChild(T(pad, 16, 'Outer loop (' + K + ' folds) judges · inner loop (' + J + ' folds) only chooses ϑ', { 'font-weight': 'bold', 'font-size': narrow ? 11 : 12 }));
      for (let i = 0; i < K; i++) {
        const x0 = pad + i * (ow + pad), isA = i === active;
        svg.appendChild(R(x0, top, ow, oh, { rx: 8, fill: isA ? 'var(--panel)' : 'none', stroke: isA ? 'var(--accent)' : 'var(--grid)', 'stroke-width': isA ? 2.5 : 1.5 }));
        svg.appendChild(T(x0 + 6, top + 15, (narrow ? 'outer ' : 'outer fold ') + (i + 1), { 'font-weight': 'bold' }));
        // inner practice area (outer-train)
        const ix = x0 + 6, iy = top + 24, iw = ow - 12, ih = oh * 0.5;
        svg.appendChild(R(ix, iy, iw, ih, { rx: 6, fill: 'none', stroke: 'var(--c2)', 'stroke-dasharray': '5 3' }));
        svg.appendChild(T(ix + 4, iy + 13, narrow ? 'inner' : 'inner: choose ϑ', { fill: 'var(--muted)', 'font-size': 11 }));
        const cw = (iw - 8) / J, cs = Math.max(12, Math.min(30, cw * 0.7, ih * 0.38));
        for (let j = 0; j < J; j++) {
          const cx = ix + 4 + cw * (j + 0.5), cy = iy + ih * 0.5;
          role(svg, 'container', { x: cx, y: cy, size: cs, state: 'neutral', cls: 2 });
          role(svg, 'item', { x: cx, y: cy, size: cs * 0.55, state: 'neutral', cls: 2 });
        }
        role(svg, 'learner', { x: ix + iw / 2, y: iy + ih - Math.min(16, ih * 0.16), size: Math.max(14, Math.min(26, ih * 0.3)), state: isA ? 'highlight' : 'neutral' });
        // outer test container + judge (only here!)
        const ty = iy + ih + 10, th = oh - ih - 40;
        svg.appendChild(R(ix, ty, iw, th, { rx: 6, fill: 'none', stroke: 'var(--c4)', 'stroke-width': 2 }));
        svg.appendChild(T(ix + 4, ty + 13, narrow ? 'test' : 'outer TEST (locked)', { fill: 'var(--muted)', 'font-size': 11 }));
        const ts = Math.max(14, Math.min(30, th * 0.5, iw * 0.3));
        role(svg, 'container', { x: ix + iw * 0.3, y: ty + th * 0.58, size: ts, cls: 4, state: isA ? 'highlight' : 'neutral' });
        role(svg, 'judge', { x: ix + iw * 0.75, y: ty + th * 0.58, size: ts * 1.1, state: isA ? 'good' : 'neutral' });
      }
      svg.appendChild(T(pad, H - 8, narrow ? 'average of the ' + K + ' outer scores = estimate' : 'The ' + wd.judge + ' scores only the outer test ' + wd.container + 's; their average = the honest estimate of the tuned learner.', { fill: 'var(--muted)', 'font-size': narrow ? 11 : 12 }));
      out.innerHTML = '<b>Outer fold ' + (active + 1) + '</b>: the ' + wd.learner + ' tunes inside the dashed area only (' + J + ' inner ' + wd.container + 's = practice rounds for every candidate ϑ), refits ϑ* on the whole outer-train part, and only then the ' + wd.judge +
        ' opens the locked test ' + wd.container + '. No ' + wd.judge + ' ever stands inside the inner loop — inner scores are for <em>choosing</em>, outer scores for <em>reporting</em>.';
    }, { height: 360, label: 'nested resampling containers' });
    el.appendChild(SG.controls(
      SG.button('Next outer fold ▶', () => { active = (active + 1) % K; SG.sfx && SG.sfx.play('next'); fg.redraw(); }, { kind: 'primary' }),
      SG.slider({ label: 'Outer folds', min: 2, max: 5, value: K, onInput: v => { K = v; active = Math.min(active, K - 1); fg.redraw(); } }),
      SG.slider({ label: 'Inner folds', min: 2, max: 5, value: J, onInput: v => { J = v; fg.redraw(); } })
    ));
    const un = onWorld(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ============ LENS VISUAL 3: the AutoTuner = a learner carrying its own tuning loop ============ */
  function sceneAutoTuner(el) {
    const NE = 6;
    let step = 0; // 0..NE evaluations, NE+1 = refit, NE+2 = outer judge
    const r0 = SG.rng(21), scores = Array.from({ length: NE }, () => 0.27 + 0.08 * r0());
    const out = info(el);
    const fg = SG.fig(el, (svg, W, H) => {
      const wd = words(), narrow = W < 520, pad = 10;
      const boxW = narrow ? W - 2 * pad : W * 0.68, boxH = narrow ? H * 0.66 : H - 40;
      const bx = pad, by = 26;
      svg.appendChild(T(pad, 16, 'auto_tuner(): a ' + wd.learner + ' that carries its own tuning loop', { 'font-weight': 'bold', 'font-size': narrow ? 11 : 12 }));
      svg.appendChild(R(bx, by, boxW, boxH, { rx: 14, fill: 'var(--panel)', stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      svg.appendChild(T(bx + 10, by + 16, 'AutoTuner · $train() = inner loop', { fill: 'var(--muted)', 'font-size': 11 }));
      // loop: learner -> items (inner resampling) -> measure -> tuner proposes
      const cx = bx + boxW * 0.36, cy = by + boxH * 0.55, rad = Math.min(boxW * 0.26, boxH * 0.32);
      svg.appendChild(C(cx, cy, rad, { fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
      const sz = Math.max(18, Math.min(36, rad * 0.55));
      const inLoop = step < NE;
      role(svg, 'learner', { x: cx, y: cy - rad, size: sz, state: inLoop ? 'highlight' : 'neutral', label: narrow ? null : 'train ϑ' });
      role(svg, 'item', { x: cx + rad, y: cy, size: sz * 0.8, cls: 2, label: narrow ? null : 'inner folds' });
      role(svg, 'measure', { x: cx, y: cy + rad, size: sz, state: inLoop && step > 0 ? 'highlight' : 'neutral' });
      svg.appendChild(T(cx - rad - 4, cy + 4, 'tuner', { 'text-anchor': 'end', fill: 'var(--c2)', 'font-weight': 'bold' }));
      svg.appendChild(T(cx - rad - 4, cy + 18, 'proposes ϑ', { 'text-anchor': 'end', fill: 'var(--muted)', 'font-size': 11 }));
      // mini archive inside the box
      const ax = bx + boxW * 0.72, aw = boxW * 0.24, ay = by + 30, ah = boxH - 50, rowH = ah / NE;
      const shown = Math.min(step, NE);
      let bestI = -1;
      for (let i = 0; i < shown; i++) if (bestI < 0 || scores[i] < scores[bestI]) bestI = i;
      for (let i = 0; i < NE; i++) {
        const w = i < shown ? aw * (scores[i] - 0.25) / 0.12 : 0;
        svg.appendChild(R(ax, ay + i * rowH + 2, aw, rowH - 4, { fill: 'none', stroke: 'var(--grid)', rx: 3 }));
        if (i < shown) svg.appendChild(R(ax, ay + i * rowH + 2, w, rowH - 4, { rx: 3, fill: i === bestI ? 'var(--good)' : 'var(--c1)' }));
        if (!narrow || i < shown) svg.appendChild(T(ax - 4, ay + i * rowH + rowH / 2 + 4, 'ϑ' + (i + 1), { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' }));
      }
      // outside: outer judge
      const ox = narrow ? W / 2 : bx + boxW + (W - bx - boxW) / 2, oy = narrow ? by + boxH + (H - by - boxH) / 2 : by + boxH / 2;
      const js = narrow ? 30 : 46;
      role(svg, 'judge', { x: ox - (narrow ? 40 : 0), y: oy - (narrow ? 0 : 30), size: js, state: step >= NE + 2 ? 'good' : 'neutral' });
      role(svg, 'container', { x: ox + (narrow ? 20 : 0), y: oy + (narrow ? 0 : 30), size: js * 0.8, cls: 4, state: step >= NE + 2 ? 'highlight' : 'neutral' });
      svg.appendChild(T(narrow ? ox + 50 : ox, narrow ? oy + 4 : oy + 80, narrow ? 'outer' : 'resample()/benchmark()', { 'text-anchor': narrow ? 'start' : 'middle', fill: 'var(--muted)', 'font-size': 11 }));
      const msg = step === 0 ? 'Press "Step". The AutoTuner is handed outer-train data by resample()/benchmark() — it looks like any ' + wd.learner + ' from outside.'
        : step <= NE ? 'Inner evaluation ' + step + '/' + NE + ': the tuner proposes ϑ' + step + ', the ' + wd.learner + ' trains on the inner folds, the ' + wd.measure + ' reads ' + SG.fmt(scores[step - 1]) + '. Best so far: ϑ' + (bestI + 1) + '.'
          : step === NE + 1 ? 'Terminator reached: ϑ' + (bestI + 1) + ' wins the inner loop and is <b>refit on ALL the training data</b> it was given — that refit model is what $predict() uses.'
            : 'Outside the box the ' + wd.judge + ' (outer resampling) scores the AutoTuner on the outer test ' + wd.container + ' it never saw. That outer score is the honest one (vehicle: 0.3 vs. naive 0.28).';
      out.innerHTML = msg;
    }, { height: 340, label: 'AutoTuner with internal tuning loop' });
    el.appendChild(SG.controls(
      SG.button('Step ▶', () => { step = Math.min(NE + 2, step + 1); SG.sfx && SG.sfx.play('next'); fg.redraw(); }, { kind: 'primary' }),
      SG.button('Reset', () => { step = 0; fg.redraw(); }, { kind: 'ghost' })
    ));
    const un = onWorld(() => fg.redraw());
    return () => { un(); fg.destroy(); };
  }

  /* ===================== v7 QUIZ FIGURES (static pictures for quiz questions / checks) =====================
     Each qf*(el, SG) draws a static SVG sized to el's width (max 640 px), redraws on resize/lens change and
     returns a cleanup. Labels never reveal the answer. */
  function qfig(el, draw, opts) {
    const H = (opts && opts.height) || 300;
    const s = SG.svg('svg', { role: 'img', 'aria-label': (opts && opts.label) || 'quiz figure', style: 'display:block;width:100%;max-width:640px;height:' + H + 'px' });
    el.appendChild(s);
    let lastW = -1;
    const redraw = (force) => {
      const W = Math.round(Math.max(280, Math.min(640, s.clientWidth || el.clientWidth || 640)));
      if (!force && W === lastW) return;
      lastW = W;
      while (s.firstChild) s.removeChild(s.firstChild);
      s.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      draw(s, W, H);
    };
    redraw(true);
    const safe = (force) => { try { redraw(force); } catch (e) { console.error('[07 quiz figure]', e); } };
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => safe(false)); ro.observe(el); }
    const un = onWorld(() => safe(true));
    return () => { un(); if (ro) ro.disconnect(); if (s.parentNode) s.parentNode.removeChild(s); };
  }
  const hpAxes = () => pick({ plain: ['important HP', 'unimportant HP'], food: ['oven temp (matters)', 'rack height (barely)'], football: ['blitz rate (matters)', 'jersey color (barely)'], moto: ['shock preload (matters)', 'mirror angle (barely)'] });

  /* Q-FIG 1: two search patterns with the same budget (A = random, B = 4×4 grid) */
  function qfGridRandom(el) {
    const xStar = 0.58;
    const f = (x) => 0.6 - 0.45 * Math.exp(-((x - xStar) ** 2) / (2 * 0.05 ** 2));
    const r = SG.rng(19), rand = [];
    for (let i = 0; i < 16; i++) rand.push([0.03 + 0.94 * r(), 0.03 + 0.94 * r()]);
    const grid = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) grid.push([i / 3, j / 3]);
    return qfig(el, (svg, W, H) => {
      const narrow = W < 520, ax = hpAxes(), pad = 12, gap = narrow ? 14 : 26;
      const pw = (W - 2 * pad - gap) / 2, ph = H - 78, y0 = 26;
      [['A', rand, 'var(--c2)'], ['B', grid, 'var(--c1)']].forEach((p, k) => {
        const x0 = pad + k * (pw + gap);
        const sx = SG.scale([0, 1], [x0 + 8, x0 + pw - 8]), sy = SG.scale([0, 1], [y0 + ph - 8, y0 + 8]);
        const cells = 24;
        for (let i = 0; i < cells; i++) svg.appendChild(R(x0 + i * pw / cells, y0, pw / cells + 0.5, ph, { fill: 'var(--c3)', opacity: (0.6 - f((i + 0.5) / cells)) / 0.45 * 0.45 + 0.03 }));
        svg.appendChild(R(x0, y0, pw, ph, { fill: 'none', stroke: 'var(--muted)', rx: 4 }));
        svg.appendChild(T(x0, y0 - 8, 'Panel ' + p[0] + ' · 16 configurations', { 'font-weight': 'bold', 'font-size': narrow ? 12 : 13 }));
        const stripY = y0 + ph + 12;
        svg.appendChild(L(x0, stripY, x0 + pw, stripY, { stroke: 'var(--muted)' }));
        p[1].forEach(q => {
          svg.appendChild(C(sx(q[0]), sy(q[1]), narrow ? 3.5 : 4.5, { fill: p[2], stroke: 'var(--bg)' }));
          svg.appendChild(L(sx(q[0]), stripY - 5, sx(q[0]), stripY + 5, { stroke: p[2], 'stroke-width': 2 }));
        });
      });
      svg.appendChild(T(pad, H - 22, 'x: ' + ax[0] + ' · y: ' + ax[1], { fill: 'var(--muted)', 'font-size': 12 }));
      svg.appendChild(T(pad, H - 6, narrow ? 'shading: darker = lower loss · ticks: x-projection' : 'shading: darker = lower loss (depends on x only) · tick strip: projection onto x', { fill: 'var(--muted)', 'font-size': 12 }));
    }, { height: 300, label: 'two panels of 16 configurations each' });
  }

  /* Q-FIG 2: archive scatter cp (log axis) vs classif.ce with four labelled rows */
  function qfArchive(el) {
    const r = SG.rng(23), bg = [];
    for (let i = 0; i < 26; i++) {
      const cp = Math.pow(10, -3 + r() * (Math.log10(0.5) + 3)), ms = 1 + Math.floor(r() * 10);
      bg.push([cp, Math.max(0.3, surrogateCE(cp, ms) + 0.03 + 0.015 * SG.randn(r))]);
    }
    const lab = [['A', 0.25, 0.38], ['B', 0.0015, 0.31], ['C', 0.0047, 0.28], ['D', 0.05, 0.33]];
    return qfig(el, (svg, W, H) => {
      const narrow = W < 520, pl = narrow ? 40 : 50, pr = 14, pt = 18, pb = 40;
      const lo = -3, hi = Math.log10(0.5), ylo = 0.26, yhi = 0.42;
      const sx = SG.scale([lo, hi], [pl, W - pr]), sy = SG.scale([ylo, yhi], [H - pb, pt]);
      svg.appendChild(R(pl, pt, W - pr - pl, H - pb - pt, { fill: 'none', stroke: 'var(--grid)' }));
      [0.28, 0.32, 0.36, 0.4].forEach(v => { svg.appendChild(L(pl, sy(v), W - pr, sy(v))); svg.appendChild(T(pl - 6, sy(v) + 4, SG.fmt(v), { 'text-anchor': 'end', fill: 'var(--muted)' })); });
      [0.001, 0.01, 0.1].forEach(v => { const x = sx(Math.log10(v)); svg.appendChild(L(x, H - pb, x, H - pb + 4, { stroke: 'var(--muted)' })); svg.appendChild(T(x, H - pb + 16, String(v) /* cp tick values (2dp exception: cp spans 0.001–0.5) */, { 'text-anchor': 'middle', fill: 'var(--muted)' })); });
      bg.forEach(p => svg.appendChild(C(sx(Math.log10(p[0])), sy(Math.min(yhi, p[1])), 3.5, { fill: 'var(--c1)', opacity: 0.55 })));
      lab.forEach(p => {
        const x = sx(Math.log10(p[1])), y = sy(p[2]);
        svg.appendChild(C(x, y, 6, { fill: 'var(--c4)', stroke: 'var(--bg)', 'stroke-width': 1.5 }));
        svg.appendChild(T(x + 9, y - 6, p[0], { 'font-weight': 'bold', 'font-size': 13 }));
      });
      svg.appendChild(T((pl + W - pr) / 2, H - 6, narrow ? 'cp (log axis)' : 'cp (log axis) · y: classif.ce of each archive row', { 'text-anchor': 'middle', fill: 'var(--muted)' }));
    }, { height: 290, label: 'scatter of archive rows: cp versus classification error' });
  }

  /* Q-FIG 3: nested resampling diagram with neutral loop names */
  function qfNested(el) {
    return qfig(el, (svg, W, H) => {
      const narrow = W < 520, pad = 10, K = 5, J = 3, wd = words();
      const bw = W - 2 * pad, fw = bw / K;
      svg.appendChild(T(pad, 16, 'Loop ① · all data, ' + K + ' folds (iteration 2 shown)', { 'font-weight': 'bold', 'font-size': narrow ? 12 : 13 }));
      for (let k = 0; k < K; k++) {
        const test = k === 1;
        svg.appendChild(R(pad + k * fw + 1, 26, fw - 2, 30, { rx: 4, fill: test ? 'var(--panel)' : 'var(--c1)', stroke: test ? 'var(--c4)' : 'none', 'stroke-width': 2, opacity: test ? 1 : 0.85 }));
        svg.appendChild(T(pad + k * fw + fw / 2, 46, test ? 'test' : 'train', { 'text-anchor': 'middle', fill: test ? 'var(--ink)' : 'var(--bg)', 'font-size': 12 }));
      }
      role(svg, 'judge', { x: pad + 1.5 * fw, y: 84, size: narrow ? 26 : 32, state: 'neutral' });
      // bracket from training part to loop 2
      const iy = 118;
      svg.appendChild(SG.svg('path', { d: 'M' + (pad + 2) + ',60 L' + (pad + 2) + ',' + (iy - 6) + ' M' + (W - pad - 2) + ',60 L' + (W - pad - 2) + ',' + (iy - 6), stroke: 'var(--c2)', 'stroke-dasharray': '4 3', fill: 'none' }));
      svg.appendChild(T(pad + (narrow ? 8 : 2 * fw + 6), iy - 10, narrow ? 'Loop ② · train part, ' + J + ' folds' : 'Loop ② · only the 4 train folds of ①, split into ' + J + ' folds', { 'font-weight': 'bold', 'font-size': narrow ? 12 : 13 }));
      const rowH = 24, ix = pad + (narrow ? 0 : 30), iw = W - pad - ix;
      for (let j = 0; j < J; j++) {
        for (let g = 0; g < J; g++) {
          const val = g === j;
          svg.appendChild(R(ix + g * iw / J + 1, iy + j * (rowH + 4), iw / J - 2, rowH, { rx: 3, fill: val ? 'var(--c5)' : 'var(--c2)', opacity: 0.8 }));
          if (!narrow || val) svg.appendChild(T(ix + g * iw / J + iw / J / 2, iy + j * (rowH + 4) + 16, val ? 'validate' : 'fit', { 'text-anchor': 'middle', fill: 'var(--bg)', 'font-size': 12 }));
        }
      }
      const ly = iy + J * (rowH + 4) + 8;
      role(svg, 'learner', { x: pad + 24, y: ly + 30, size: narrow ? 28 : 34, state: 'highlight' });
      const cands = narrow ? 4 : 6;
      for (let c = 0; c < cands; c++) svg.appendChild(T(pad + 60 + c * (narrow ? 44 : 52), ly + 30, 'ϑ' + (c + 1), { fill: 'var(--muted)', 'font-size': 13 }));
      svg.appendChild(T(pad + 60, ly + 50, narrow ? 'every candidate ϑ runs all ' + J + ' rows' : 'every candidate ϑ is fitted/validated on all ' + J + ' rows by the ' + wd.learner, { fill: 'var(--muted)', 'font-size': 12 }));
    }, { height: 300, label: 'two nested resampling loops' });
  }

  /* Q-FIG 4: simulated-annealing acceptance probability exp(-Δ/T) for three temperatures */
  function qfSAAccept(el) {
    // A = T 0.5, B = T 2, C = T 0.2 (letters deliberately not in temperature order)
    const curves = [['A', 0.5, 'var(--c1)'], ['B', 2, 'var(--c2)'], ['C', 0.2, 'var(--c4)']];
    return qfig(el, (svg, W, H) => {
      const narrow = W < 520, pl = 40, pr = 16, pt = 16, pb = 38, dmax = 2;
      const sx = SG.scale([0, dmax], [pl, W - pr]), sy = SG.scale([0, 1], [H - pb, pt]);
      svg.appendChild(R(pl, pt, W - pr - pl, H - pb - pt, { fill: 'none', stroke: 'var(--grid)' }));
      [0, 0.25, 0.5, 0.75, 1].forEach(v => { svg.appendChild(L(pl, sy(v), W - pr, sy(v))); svg.appendChild(T(pl - 6, sy(v) + 4, SG.fmt(v), { 'text-anchor': 'end', fill: 'var(--muted)' })); });
      (narrow ? [0, 1, 2] : [0, 0.5, 1, 1.5, 2]).forEach(v => svg.appendChild(T(sx(v), H - pb + 16, SG.fmt(v), { 'text-anchor': 'middle', fill: 'var(--muted)' })));
      curves.forEach(c => {
        let d = '';
        for (let i = 0; i <= 80; i++) { const x = dmax * i / 80; d += (i ? 'L' : 'M') + sx(x).toFixed(1) + ',' + sy(Math.exp(-x / c[1])).toFixed(1); }
        svg.appendChild(SG.svg('path', { d, fill: 'none', stroke: c[2], 'stroke-width': 2.5 }));
        const lx = c[1] === 0.2 ? 0.35 : 1.2, ly = Math.exp(-lx / c[1]);
        svg.appendChild(C(sx(lx), sy(ly), 4, { fill: c[2] }));
        svg.appendChild(T(sx(lx) + 7, sy(ly) - 7, c[0], { 'font-weight': 'bold', 'font-size': 14, fill: c[2] }));
      });
      svg.appendChild(T((pl + W - pr) / 2, H - 6, narrow ? 'Δ = c(new) − c(old) > 0' : 'Δ = c(new) − c(old) (how much worse the proposal is) · y: acceptance probability', { 'text-anchor': 'middle', fill: 'var(--muted)' }));
    }, { height: 280, label: 'three acceptance-probability curves' });
  }

  /* Q-FIG 5: 40 sampled cost values on a log10 axis + per-decade counts */
  function qfLogSamples(el) {
    const r = SG.rng(31), vals = [];
    for (let i = 0; i < 40; i++) vals.push(Math.exp(Math.log(1e-5) + r() * (Math.log(1e5) - Math.log(1e-5))));
    const counts = new Array(10).fill(0);
    vals.forEach(v => { counts[Math.min(9, Math.max(0, Math.floor(Math.log10(v)) + 5))]++; });
    return qfig(el, (svg, W, H) => {
      const narrow = W < 520, pl = 26, pr = 16;
      const sx = SG.scale([-5, 5], [pl, W - pr]);
      svg.appendChild(T(pl, 16, '40 sampled values of cost ∈ [1e-5, 1e5], drawn on a log10 axis', { 'font-weight': 'bold', 'font-size': narrow ? 12 : 13 }));
      const ay = 70;
      svg.appendChild(L(pl, ay, W - pr, ay, { stroke: 'var(--muted)' }));
      for (let e = -5; e <= 5; e++) { const x = sx(e); svg.appendChild(L(x, ay - 4, x, ay + 4, { stroke: 'var(--muted)' })); if (!narrow || e % 2 !== 0) svg.appendChild(T(x, ay + 18, sci(Math.pow(10, e)), { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 11 })); }
      const jr = SG.rng(5);
      vals.forEach(v => svg.appendChild(C(sx(Math.log10(v)), ay - 10 - jr() * 22, 3.5, { fill: 'var(--c2)', opacity: 0.8 })));
      // per-decade bars
      const by = 110, bh = H - by - 40, cmax = Math.max(...counts), bw = (W - pl - pr) / 10;
      svg.appendChild(T(pl, by - 4, 'values per decade', { fill: 'var(--muted)', 'font-size': 12 }));
      counts.forEach((c, i) => {
        const h = bh * c / Math.max(cmax, 1);
        svg.appendChild(R(pl + i * bw + 3, by + 14 + bh - h, bw - 6, h, { fill: 'var(--c3)', rx: 2 }));
        svg.appendChild(T(pl + i * bw + bw / 2, by + 10 + bh - h, String(c), { 'text-anchor': 'middle', 'font-size': 12 }));
      });
      svg.appendChild(L(pl, by + 14 + bh, W - pr, by + 14 + bh, { stroke: 'var(--muted)' }));
      svg.appendChild(T(pl, H - 6, narrow ? 'bars: 1e-5–1e-4 … 1e4–1e5' : 'bars from left to right: decades 1e-5–1e-4, …, 1e4–1e5', { fill: 'var(--muted)', 'font-size': 12 }));
    }, { height: 280, label: 'sampled values on a logarithmic axis' });
  }

  /* ================================ MODULE ================================ */
  SG.registerModule({
    id: 'hpo-intro',
    order: 7,
    title: 'Hyperparameter Optimization & Tuning in mlr3',
    short: 'HPO & Tuning',
    lecture: 'MDA_08 (HPO Intro) · Tutorial 07',
    summary: 'HPO picks a learner\'s pre-training settings by optimizing resampled performance; nested resampling gives the honest estimate.',
    goals: [
      'Separate hyperparameters from model parameters; state HPO as argmin c(ϑ) over Λ.',
      'Build search spaces: $param_set, ps(), p_*(), to_tune(), trafo, logscale, depends.',
      'Run tuning with ti() + tnr() + trm(); read $result and $archive.',
      'Explain the optimistic tuning bias; fix it with nested resampling/auto_tuner().',
      'Compare grid, random, GenSA, CMA-ES; build tutorial 07 pipelines and AutoTuners.'
    ],
    bigIdea: {
      plain: 'Pick the learner\'s settings by scoring configurations with resampling, then judge the whole tuning procedure only on data it never saw.',
      food: 'Oven temperature and baking time are set before baking; test-bake to choose them, but only guests who never tasted the test batches judge honestly.',
      football: 'Tempo and blitz rate are fixed before kickoff; preseason picks them, but only regular-season games unused for choosing grade the scheme honestly.',
      moto: 'Preload, gearing and ECU map are fixed in the pit; practice picks the setup, but only the race shows how fast it really is.'
    },
    sections: [
      {
        id: 'bench-recap',
        title: 'Reminder: benchmarking ML algorithms',
        tldr: 'Default hyperparameters are rarely optimal (default rpart lost clearly to SVM on vehicle), which motivates hyperparameter optimization.',
        check: { type: 'tf', q: 'When benchmarking learners, the resampling should be instantiated so all learners are evaluated on the same folds.', answer: true, explain: 'Instantiating fixes the splits, so differences come from the learners and not from different data splits.' },
        html: `<p>Benchmark recap on the <b>vehicle</b> data (task: <code>TaskClassif$new(id = "vehicle", df.veh, target = "Class")</code>).</p>
<p>A decision tree (<code>classif.rpart</code>) vs. an SVM (<code>classif.svm</code>), both with <b>default</b> settings, compared with 5-fold CV via <code>benchmark_grid()</code> + <code>benchmark()</code>.</p>
<table><tr><th>learner</th><th>classif.ce (5-fold CV)</th></tr><tr><td>classif.rpart</td><td>0.34</td></tr><tr><td>classif.svm</td><td>0.23</td></tr></table>
<p>The SVM clearly wins. The slide's question: <em>"Is it possible to configure the tree such that it will be more competitive?"</em> — exactly what hyperparameter optimization answers.</p>
<div class="note">Instantiating the resampling (<code>rsmp.cv$instantiate(task)</code>) fixes the folds, so every learner is evaluated on identical splits — a fair comparison.</div>
<div class="note">🏰 <b>Dresden aside:</b> Tuning by hand is like the Waldschlößchenbrücke: it gets done eventually, it takes years, and someone always complains about the result.</div>`,
        food: `<p>Both cakes were baked at the <b>default oven settings printed on the box</b>, and the pastry chef's cake (SVM) won. Before binning the home-style tree recipe, try tuning its oven.</p>`,
        football: `<p>Both playbooks (tree vs. SVM) ran their <b>default scheme settings</b> on the same 5 sets of game film, and the SVM won. Before cutting the tree, ask whether its tempo and blitz rate were simply set badly.</p>`,
        moto: `<p>A naked roadster (rpart) and a sport bike (SVM) ran <b>showroom factory settings</b> over the same 5 practice sessions, and the sport bike lapped quicker. Before selling the roadster, set it up properly: that is what HPO does.</p>`,
        keyPoints: ['Default rpart CE 0.34 vs. SVM 0.23 on vehicle (5-fold CV).', 'Instantiate the resampling so all learners share the same folds.'],
        code: [{ caption: 'Benchmark recap (slides 3–5)', src: `library(mlr3verse)
library(tidyverse)

df.veh = read_csv("vehicles.csv") %>%
  mutate_if(is.character, as.factor)
task = TaskClassif$new(id = "vehicle", df.veh, target = "Class")

lrn.rpart = lrn("classif.rpart")
lrn.svm = lrn("classif.svm")
learners = list(lrn.rpart, lrn.svm)

rsmp.cv = rsmp("cv", folds = 5L)
rsmp.cv$instantiate(task = task)

design = benchmark_grid(tasks = task, learners = learners, resamplings = rsmp.cv)
bmr = benchmark(design = design)
bmr$aggregate()      # rpart 0.3356840, svm 0.2316812
autoplot(bmr) + theme_bw()` }]
      },
      {
        id: 'hpo-def',
        title: 'What is hyperparameter optimization?',
        tldr: 'HPO treats a configuration\'s resampled performance as an expensive, noisy black-box function and searches Λ for the best ϑ.',
        check: { type: 'mc', q: 'What objective does HPO optimize?', options: ['Training error of the final model', 'The learned weights directly', 'The resampled (estimated) performance of a configuration', 'The runtime of the learner'], answer: 2, explain: 'Training error would favour overfitting; HPO evaluates each configuration by resampling.' },
        html: `<ul><li><b>Hyperparameters</b>: settings of the learning algorithm fixed <em>before</em> training, <em>not</em> learned from the data (rpart's <code>cp</code>, <code>minsplit</code>, <code>maxdepth</code>; SVM's <code>cost</code>, <code>gamma</code>, <code>kernel</code>).</li>
<li><b>Model parameters</b>: what training estimates from the data (a tree's split variables and thresholds, an SVM's support vectors/weights).</li></ul>
<ul><li>The performance of ML algorithms often depends strongly on their hyperparameter configuration.</li>
<li>Choosing the "ideal" configuration is a complex optimization problem itself.</li>
<li>HPO is a <b>black-box optimization problem</b>: current configuration ϑ → ML algorithm (black box) → model quality f(ϑ) → tuner proposes a new ϑ → …</li></ul>
<div class="formula" data-label="The HPO problem" data-tex="\\vartheta^{*} \\in \\underset{\\vartheta \\in \\Lambda}{\\arg\\min}\\; c(\\vartheta)">ϑ* ∈ argmin<sub>ϑ ∈ Λ</sub> c(ϑ)</div>
<div class="formula" data-label="Resampled objective (e.g. mean CE over K CV folds)" data-tex="c(\\vartheta) = \\frac{1}{K}\\sum_{k=1}^{K} \\mathrm{CE}\\big(\\hat f_{\\vartheta}^{(k)},\\, D_{\\text{test}}^{(k)}\\big),\\quad \\hat f_{\\vartheta}^{(k)} \\text{ trained on } D_{\\text{train}}^{(k)}">c(ϑ) = (1/K) Σ<sub>k</sub> CE(model trained with ϑ on D<sub>train</sub><sup>(k)</sup>, D<sub>test</sub><sup>(k)</sup>) — the resampled generalization error, not the training error</div>
<p>Notation:</p>
<ul><li><b>Configuration</b> ϑ: one concrete setting of all tuned hyperparameters (MDA_08 writes ϑ; the next lecture MDA_09 writes λ ∈ Λ for the same thing).</li>
<li><b>Search space</b> Λ: the set of all allowed configurations (product of the individual domains, possibly with dependencies).</li>
<li><b>Objective</b>: <em>not</em> training error but a resampled performance estimate — otherwise you would just pick the most overfitting setting.</li></ul>
<p>"Black box" means: no gradient, no formula — we can only <em>evaluate</em> c(ϑ). Each evaluation is expensive (a full resampling!) and noisy (depends on the split).</p>
<p>mlr3 provides the tuning approaches in the package <b>mlr3tuning</b> (optimizers come from <b>bbotk</b>, search spaces from <b>paradox</b>).</p>
<div class="trap">Exam trap: "hyperparameters are learned during training" — false. They are set before training; the <em>tuner</em> chooses them by repeatedly training + evaluating.</div>`,
        food: `<p><b>Hyperparameters = oven temperature and baking time</b>, set before baking; <b>model parameters = what the dough "learns"</b> in the oven (rise, crumb). ϑ = one card "180 °C, 35 min", Λ = every card the oven allows, c(ϑ) = average tasting score over test batches, and no formula turns a dial into tastiness (black box).</p>`,
        football: `<p><b>Hyperparameters = scheme settings fixed before the game</b> (tempo, blitz rate); <b>model parameters = what players learn on the field</b> (reads, timing). ϑ = one game plan, Λ = every legal plan, c(ϑ) = average yards allowed over several scrimmages, and no formula links blitz rate to points (black box).</p>`,
        moto: `<p><b>Hyperparameters = the setup fixed in the pit</b> (preload, sprocket, ECU map); <b>model parameters = what adapts while riding</b> (braking markers, fuel trims). ϑ = one setup sheet, Λ = every possible setup, c(ϑ) = average lap-time gap over several sessions; where it breaks: a rider feels <em>why</em> a setup is slow, the tuner only sees the number.</p>`,
        keyPoints: ['Hyperparameters set before training (cp, cost); model parameters learned (splits, weights).', 'Objective is resampled error, not training error (that would reward overfitting).', 'Packages: mlr3tuning, with optimizers from bbotk and search spaces from paradox.']
      },
      {
        id: 'approaches',
        title: 'HPO approaches in mlr3tuning',
        tldr: 'mlr3tuning offers baseline, stochastic and model-based/racing tuners, all sharing the loop propose → evaluate → update → terminate.',
        check: { type: 'mc', q: 'Which pair are the baseline tuners?', options: ['Grid search and random search', 'CMA-ES and GenSA', 'irace and Hyperband'], answer: 0, explain: 'Grid and random search are baselines; GenSA and CMA-ES are stochastic; irace and Hyperband are racing/multifidelity methods.' },
        html: `<p>The lecture's selection of HPO strategies implemented in mlr3tuning (and ecosystem):</p>
<table><tr><th>family</th><th>methods</th><th>tnr() key</th></tr>
<tr><td>baseline</td><td>Grid Search, Random Search [Bergstra &amp; Bengio 2012]</td><td><code>"grid_search"</code>, <code>"random_search"</code></td></tr>
<tr><td>stochastic</td><td>(Generalized) Simulated Annealing [Tsallis &amp; Stariolo], CMA-ES [Hansen] (a sophisticated evolution strategy)</td><td><code>"gensa"</code>, <code>"cmaes"</code></td></tr>
<tr><td>model-based / racing</td><td>iterated F-race (irace) [López-Ibáñez et al.], Hyperband [Li et al.]</td><td><code>"irace"</code>, <code>"hyperband"</code> (next lecture)</td></tr></table>
<p>All of them follow the same loop: propose configuration(s) → evaluate via resampling → update → stop when the terminator says so. They differ only in <em>how</em> they propose the next ϑ.</p>`,
        food: `<p>Four ways to find the best oven setting: every dial step (grid), random spins (random), wandering but pickier over time (annealing), or breeding settings from the best batches (CMA-ES). Racing (irace, Hyperband) stops baking clearly losing batches early.</p>`,
        football: `<p>Four ways to find the best scheme: every blitz rate in fixed steps (grid), random game plans (random), drifting but more conservative as camp goes on (annealing), or evolving plans from the best ones (CMA-ES). Racing/Hyperband cuts bad plans after a few series, like roster cuts.</p>`,
        moto: `<p>Four crew chiefs: one tries every preload click × sprocket (grid), one draws random setup sheets (random), one tries wild setups early and gets pickier as the day cools (annealing), one evolves variations around the best setup (CMA-ES). Racing/Hyperband stops timing a setup after two slow laps.</p>`,
        keyPoints: ['Baseline: grid, random. Stochastic: GenSA, CMA-ES. Model-based/racing: irace, Hyperband.', 'Tuners differ only in how they propose the next ϑ.']
      },
      {
        id: 'param-set',
        title: 'A learner\'s hyperparameters: $param_set',
        tldr: '$param_set lists each hyperparameter with class, bounds, levels and default; infinite bounds must be restricted before tuning.',
        check: { type: 'tf', q: 'rpart\'s minsplit can be tuned directly over its default range [1, ∞).', answer: false, explain: 'Infinite bounds cannot be searched; you must restrict them (e.g. 1 to 10) in the search space.' },
        html: `<p>The search space starts from the learner: every learner documents its configurable hyperparameters in <code>$param_set</code> (a <code>ParamSet</code> from <b>paradox</b>).</p>
<p>Columns: <code>id</code>, <code>class</code> (ParamDbl / ParamInt / ParamFct / ParamLgl / ParamUty), <code>lower</code>, <code>upper</code>, <code>levels</code>, <code>nlevels</code>, <code>is_bounded</code>, <code>special_vals</code>, <code>default</code>, <code>storage_type</code>, <code>tags</code>.</p>
<table><tr><th>id (rpart)</th><th>class</th><th>lower</th><th>upper</th><th>bounded</th></tr>
<tr><td>cp</td><td>ParamDbl</td><td>0</td><td>1</td><td>TRUE</td></tr>
<tr><td>keep_model</td><td>ParamLgl</td><td>NA</td><td>NA</td><td>TRUE</td></tr>
<tr><td>maxcompete</td><td>ParamInt</td><td>0</td><td>Inf</td><td>FALSE</td></tr>
<tr><td>maxdepth</td><td>ParamInt</td><td>1</td><td>30</td><td>TRUE</td></tr>
<tr><td>maxsurrogate</td><td>ParamInt</td><td>0</td><td>Inf</td><td>FALSE</td></tr>
<tr><td>minbucket</td><td>ParamInt</td><td>1</td><td>Inf</td><td>FALSE (no default)</td></tr>
<tr><td>minsplit</td><td>ParamInt</td><td>1</td><td>Inf</td><td>FALSE</td></tr>
<tr><td>surrogatestyle</td><td>ParamInt</td><td>0</td><td>1</td><td>TRUE</td></tr>
<tr><td>usesurrogate</td><td>ParamInt</td><td>0</td><td>2</td><td>TRUE</td></tr>
<tr><td>xval</td><td>ParamInt</td><td>0</td><td>Inf</td><td>FALSE</td></tr></table>
<p>For the SVM (<code>classif.svm</code>, 16 parameters) you find e.g. <code>cost</code> (ParamDbl, 0..Inf), <code>gamma</code> (ParamDbl, 0..Inf), <code>degree</code> (ParamInt, 1..Inf), <code>kernel</code> (ParamFct, 4 levels), <code>type</code> (ParamFct, 2 levels), <code>class.weights</code>/<code>scale</code> (ParamUty).</p>
<div class="note">Unbounded parameters (upper = Inf) cannot be searched directly — you must give finite bounds in the search space. Tutorial hint: "look up your learner's <code>$param_set</code> to find its exact parameter names" — inside a GraphLearner they get the PipeOp prefix, e.g. <code>regr.svm.cost</code>.</div>`,
        food: `<p><code>$param_set</code> is the <b>oven's control-panel manual</b>: every dial, its type (knob = ParamDbl, step switch = ParamInt, mode selector = ParamFct, on/off = ParamLgl), its range and factory setting. Dials that go "to infinity" on paper still need a range you will actually test.</p>`,
        football: `<p><code>$param_set</code> is the <b>scheme settings sheet</b> in the coordinator's binder: each setting's name, allowed range and default. Its type is a rate (blitz % = ParamDbl), a count (receivers = ParamInt), a category (4-3/3-4/nickel = ParamFct) or a yes/no (no-huddle = ParamLgl).</p>`,
        moto: `<p><code>$param_set</code> is the <b>setup page of the service manual</b>: every adjuster, its type (tyre pressure = ParamDbl, rebound clicks = ParamInt, ECU map A/B/C = ParamFct, quickshifter on/off = ParamLgl), its range and factory default. Adjusters listed as "0 to ∞" still need a range you will actually test.</p>`,
        keyPoints: ['Classes: ParamDbl, ParamInt, ParamFct, ParamLgl, ParamUty.', 'rpart: cp ∈ [0,1], maxdepth ∈ [1,30], minsplit ∈ [1,∞).', 'In a GraphLearner ids get the PipeOp prefix, e.g. regr.svm.cost.'],
        code: [{ caption: 'Inspect the hyperparameters', src: `lrn.rpart$param_set$data %>% as_tibble
lrn.svm = lrn("classif.svm")
lrn.svm$param_set %>% as_tibble
lrn.rpart$param_set$default$cp     # default value of cp` }]
      },
      {
        id: 'search-space',
        title: 'Defining the search space: ps() and parameter constructors',
        tldr: 'ps() builds a search space from p_dbl, p_int, p_fct, p_lgl and p_uty, usually for only a subset of the hyperparameters.',
        check: { type: 'mc', q: 'Which constructor defines a categorical hyperparameter such as an SVM kernel?', options: ['p_dbl', 'p_int', 'p_fct', 'p_lgl'], answer: 2, explain: 'p_fct takes levels for factor (categorical) hyperparameters.' },
        html: `<p>Usually only a <b>limited subset</b> of all hyperparameters is optimized. The relevant parameter set is built with <code>ps()</code> from <b>paradox</b> — <code>ps(...)</code> is a shortcut for <code>ParamSet$new(...)</code>.</p>
<p>paradox provides <b>five constructors</b> (domain objects):</p>
<ul><li><code>p_dbl</code> — double/numeric</li><li><code>p_int</code> — integer</li><li><code>p_fct</code> — categorical (factor)</li><li><code>p_lgl</code> — logical (TRUE/FALSE)</li><li><code>p_uty</code> — untyped (none of the above)</li></ul>
<p>Most common arguments (most only valid for some constructors):</p>
<ul><li><code>lower</code>, <code>upper</code> (p_dbl, p_int): bounds of the feasible search space</li>
<li><code>levels</code> (p_fct): feasible categories</li>
<li><code>trafo</code>, <code>depends</code> (any): transformations and dependencies</li>
<li>(also <code>logscale</code> for p_dbl/p_int, see <code>?p_int</code> for more)</li></ul>
<p>In the tuning search space the bounds are always finite, and printing it shows <code>default = &lt;NoDefault&gt;</code> — the search space describes what to <em>try</em>, not what the learner uses by default.</p>`,
        food: `<p><code>ps()</code> is the <b>test-kitchen plan</b>: oven temp 150–220 °C (p_dbl), bake time 20–45 whole minutes (p_int), mode bake/fan (p_fct), steam on/off (p_lgl). Every dial not on the plan stays at factory setting.</p>`,
        football: `<p><code>ps()</code> is the <b>preseason experiment sheet</b>: blitz rate 10–50% (p_dbl), 1–4 deep safeties (p_int), base formation 4-3/3-4 (p_fct), no-huddle yes/no (p_lgl). Everything not on the sheet stays at the default scheme.</p>`,
        moto: `<p><code>ps()</code> is the <b>practice-day test plan</b> on the pit board: tyre pressure 1.9–2.4 bar (p_dbl), rebound 5–15 clicks (p_int), map A or B (p_fct), traction control on/off (p_lgl). Every adjuster not on the plan stays at factory setting.</p>`,
        keyPoints: ['ps() is a shortcut for ParamSet$new() (package paradox).', 'Arguments: lower/upper (numeric), levels (factor), trafo/depends (any).', 'Bounds are finite; printed default = &lt;NoDefault&gt; (what to try, not use).'],
        code: [{ caption: 'Search space for rpart (slide 9)', src: `search_space = ps(
  cp       = p_dbl(lower = 0.001, upper = 0.5),
  minsplit = p_int(lower = 1, upper = 10)
)
search_space %>% as_tibble` }]
      },
      {
        id: 'custom-space',
        title: 'Customizing the search space: scale, trafo, logscale, depends, to_tune()',
        tldr: 'Search spaces can be log-scaled (trafo, logscale = TRUE), conditional (depends), or marked inside the learner with to_tune().',
        check: { type: 'mc', code: 'search_space_trafo = ps(\n  C = p_dbl(lower = -1, upper = 1, trafo = function(x) 10^x)\n)\ngenerate_design_grid(search_space_trafo, 3L)$transpose()', q: 'With p_dbl(-1, 1, trafo = function(x) 10^x), which values does the learner actually receive?', options: ['−1 to 1', '0.1 to 10', '1 to 10', '0 to 1'], answer: 1, explain: 'The tuner searches −1..1 and the trafo maps it to 10^−1..10^1 = 0.1..10.' },
        html: `<p><b>Regular scale by default.</b> A grid-like approach splits numeric parameters into equidistant values; factor levels stay untouched:</p>
<div class="formula" data-label="Regular scale, resolution 3" data-tex="C \\in \\{0.10,\\ 5.05,\\ 10.00\\} \\times \\{\\texttt{polydot}, \\texttt{rbfdot}\\} \\;\\Rightarrow\\; 3 \\cdot 2 = 6 \\text{ rows}">C = p_dbl(0.1, 10), kernel = p_fct(c("polydot","rbfdot")), resolution 3 → C ∈ {0.10, 5.05, 10.00} × 2 kernels = 6 rows</div>
<p><b>Log scale via trafo.</b> Often 0.1 vs 1 has a similar effect as 1 vs 10 → search on a log scale: <code>C = p_dbl(lower = -1, upper = 1, trafo = function(x) 10^x)</code>.</p>
<ul><li>The design grid then shows <b>−1, 0, 1</b> — the values <em>before</em> the transformation.</li>
<li><code>generate_design_grid(...)$transpose()</code> reveals the values actually used: <b>0.1, 1, 10</b>.</li></ul>
<div class="formula" data-label="Log transformation via trafo" data-tex="C = 10^{x},\\quad x \\in [-1, 1] \\;\\Rightarrow\\; x \\in \\{-1, 0, 1\\} \\mapsto C \\in \\{0.1,\\ 1,\\ 10\\}">C = 10^x, x ∈ [−1, 1]: grid x ∈ {−1, 0, 1} ↦ C ∈ {0.1, 1, 10}</div>
<p><b>Compact log transform:</b> <code>p_dbl(lower = 1e-5, upper = 1e5, logscale = TRUE)</code> — the tuner searches uniformly on [log(1e-5), log(1e5)] and applies exp() automatically (tutorial 07, Ex. 2d: "a compact way to apply the log-transformation … not using a transformation").</p>
<div class="formula" data-label="logscale = TRUE" data-tex="x \\sim \\mathcal{U}\\big[\\log(10^{-5}),\\, \\log(10^{5})\\big],\\qquad \\text{cost} = e^{x} \\in [10^{-5}, 10^{5}]">x ~ U[log(1e-5), log(1e5)], cost = exp(x)</div>
<p><b>Dependencies.</b> Some parameters only exist if another has a certain value, e.g. SVM <code>degree</code> only for the polynomial kernel: <code>degree = p_int(1, 3, depends = (kernel == "polydot"))</code>.</p>
<p>For other configurations the parameter is set to <b>NA</b>. With resolution 3: 3 C-values × (3 poly degrees + 1 rbf) = <b>12 rows</b>.</p>
<div class="formula" data-label="Grid rows with a dependency" data-tex="\\underbrace{3}_{C} \\times \\big(\\underbrace{3}_{\\text{polydot: degree } 1,2,3} + \\underbrace{1}_{\\text{rbfdot: degree NA}}\\big) = 12">3 C-values × (3 polydot degrees + 1 rbfdot row) = 12</div>
<p>Dependencies are shown in a learner's param set (column <code>parents</code>).</p>
<p><b>to_tune() instead of ps().</b> Mark parameters directly inside the learner:</p>
<ul><li><code>lrn.svm$param_set$values$kernel = "polynomial"</code>; <code>lrn.svm$param_set$values$degree = to_tune(lower = 1, upper = 3)</code></li>
<li>Then <code>lrn.svm$param_set$search_space()</code> builds the search space automatically (here: degree ∈ {1,2,3}).</li>
<li>Other forms: <code>to_tune(1e-5, 1e5, logscale = TRUE)</code>, <code>to_tune(c("a","b"))</code>, <code>to_tune(p_dbl(...))</code>.</li></ul>
<p><b>Trafo for integer/non-numeric params</b>: <code>minsplit = p_dbl(1, 10, trafo = function(x) as.integer(round(x)))</code> lets purely numeric tuners (GenSA, CMA-ES) handle an integer parameter.</p>
<div class="trap">Exam trap: the grid printed by <code>generate_design_grid()</code> for a trafo'd space shows the <b>untransformed</b> values (−1, 0, 1), not 0.1, 1, 10.</div>`,
        food: `<p><b>Log scale:</b> for salt, 0.1 g → 1 g changes the dish as much as 1 g → 10 g, so test 0.1, 1, 10 g (the trafo is the conversion chart "setting −1 → 0.1 g"). <b>Dependency:</b> "proofing time" only exists for a yeast dough; for a sponge cake it is NA.</p>`,
        football: `<p><b>Log scale:</b> for hours of film study per opponent, 0.1 → 1 matters as much as 1 → 10, so test evenly in orders of magnitude. <b>Dependency:</b> "number of blitzing linebackers" only exists if the call is a blitz (otherwise NA), and <code>to_tune()</code> = scribbling "test this" next to a playbook setting.</p>`,
        moto: `<p><b>Log scale:</b> for a traction-control slip threshold, 0.1% → 1% feels like 1% → 10%, so the <b>trafo</b> is the table "dial −1 → 0.1%". <b>depends:</b> "sprocket teeth" only exists on a chain-drive bike, otherwise NA (like <code>degree</code> only for polydot), and <code>to_tune()</code> = a chalk mark "test this one".</p>`,
        keyPoints: ['trafo = function(x) 10^x: search −1..1, learner gets 0.1..10.', 'generate_design_grid() shows pre-trafo values (−1, 0, 1); $transpose() shows used ones.', 'depends = (kernel == "polydot") → NA otherwise; grid 3×(3+1) = 12 rows.'],
        code: [{ caption: 'Slides 12–18', src: `search_space_reg = ps(
  C = p_dbl(lower = 0.1, upper = 10),
  kernel = p_fct(levels = c("polydot", "rbfdot"))
)
generate_design_grid(search_space_reg, 3L)        # C: 0.10, 5.05, 10.00

search_space_trafo = ps(
  C = p_dbl(lower = -1, upper = 1, trafo = function(x) 10^x),
  kernel = p_fct(levels = c("polydot", "rbfdot"))
)
generate_design_grid(search_space_trafo, 3L)      # C: -1, 0, 1 (before trafo)
bind_rows(generate_design_grid(search_space_trafo, 3L)$transpose())  # 0.1, 1, 10

search_space_3pars = ps(
  C = p_dbl(-1, 1, trafo = function(x) 10^x),
  kernel = p_fct(c("polydot", "rbfdot")),
  degree = p_int(1, 3, depends = (kernel == "polydot"))
)
bind_rows(generate_design_grid(search_space_3pars, 3)$transpose())  # 12 rows, degree NA for rbfdot

lrn.svm = lrn("classif.svm")
lrn.svm$param_set$values$kernel = "polynomial"
lrn.svm$param_set$values$degree = to_tune(lower = 1, upper = 3)
lrn.svm$param_set$search_space() %>% as_tibble
generate_design_grid(lrn.svm$param_set$search_space(), 3)   # degree 1, 2, 3` }],
        viz: [{ title: 'Search-space builder: linear vs. log scale', caption: 'Pick constructor, bounds and scale; see where points land on a linear vs. log axis.', mount: vizSpace }, { title: 'Linear vs. log-scale sampling: where do the values land?', caption: 'Linear sampling crams ~90% into the top decade; logscale = TRUE gives ~10% per decade.', mount: vizLogHist }]
      },
      {
        id: 'terminators',
        title: 'Terminators: when to stop tuning',
        tldr: 'Terminators decide when tuning stops, e.g. after a number of evaluations, a run time, a performance target or stagnation.',
        check: { type: 'tf', code: 'search_space = ps(cp = p_dbl(0.001, 0.5), minsplit = p_int(1, 10))\ninstance = ti(task, lrn("classif.rpart"), rsmp("cv", folds = 5L), msr("classif.ce"),\n  search_space = search_space, terminator = trm("evals", n_evals = 1000))\ntnr("grid_search", resolution = 7L)$optimize(instance)', q: 'Grid search with trm("evals", n_evals = 1000) on a 49-point grid evaluates 1000 configurations.', answer: false, explain: 'Grid search stops once the grid is exhausted, even if the terminator would allow more evaluations.' },
        html: `<p><code>trm()</code> (from <b>bbotk</b>) constructs the termination criterion:</p>
<table><tr><th>call</th><th>stops …</th></tr>
<tr><td><code>trm("evals", n_evals = 10)</code></td><td>after a fixed number of evaluations (configurations)</td></tr>
<tr><td><code>trm("run_time", secs = 20)</code></td><td>after a fixed duration in seconds</td></tr>
<tr><td><code>trm("perf_reached", level = 0.3)</code></td><td>once a specified performance level is reached</td></tr>
<tr><td><code>trm("stagnation", iters = 10, threshold = 0)</code></td><td>if no improvement by <code>threshold</code> over the last <code>iters</code> iterations</td></tr>
<tr><td><code>trm("clock_time", stop_time = as.POSIXct("2030-01-01 00:00:00"))</code></td><td>at a given date/time</td></tr>
<tr><td><code>trm("none")</code></td><td>never — only if the number of HPO experiments is fixed anyway (e.g. a full grid)</td></tr>
<tr><td><code>trm("combo", list(trm1, trm2, ...))</code></td><td>combination of several criteria</td></tr></table>
<div class="note">Grid search may finish <em>before</em> the terminator triggers: with resolution 7 on (cp, minsplit) there are only 49 grid points, so <code>n_evals = 50</code> stops after 49 evaluations.</div>`,
        food: `<p>Terminators decide when the test kitchen closes: after 50 batches (evals), after 2 hours (run_time), at a 9/10 score (perf_reached), after 10 batches without improvement (stagnation) or at 6 pm sharp (clock_time). "none" means you planned exactly 12 batches anyway.</p>`,
        football: `<p>Terminators decide when preseason experimentation ends: after 50 series (evals), after two weeks (run_time), once the defense allows under 3.5 yards per play (perf_reached), after 10 fruitless tweaks (stagnation) or at the roster-cut deadline (clock_time). "combo" = whichever comes first.</p>`,
        moto: `<p>Terminators decide when practice ends: after 50 timed runs (evals), when the 45-minute session ends (run_time), once a lap beats 1:42 (perf_reached), after 10 fruitless changes (stagnation) or at track closing 18:00 (clock_time). "none" = the plan has exactly 12 setups; "combo" = whichever comes first.</p>`,
        keyPoints: ['Keys: evals, run_time, perf_reached, stagnation, clock_time, none, combo.', 'trm("none") only when the tuner fixes the number of evaluations.', 'Grid search ends when the grid is exhausted, even if n_evals is larger.']
      },
      {
        id: 'tuning-instance',
        title: 'Tuning instance and tuner: ti(), tnr(), $optimize()',
        tldr: 'Build a tuning instance with ti(), run a tuner via tnr()$optimize(), and read the best configuration from $result.',
        check: { type: 'mc', q: 'Which field of the tuning instance holds all evaluated configurations with their scores?', options: ['$result_y', '$archive', '$result_learner_param_vals', '$search_space'], answer: 1, explain: '$archive stores every evaluation; $result and $result_y only report the best one.' },
        html: `<p>All details of a tuning problem are combined in a <b>tuning instance</b>: <code>ti(task, learner, resampling, measure, search_space, terminator)</code>.</p>
<p>Older syntax: <code>TuningInstanceSingleCrit$new(...)</code>; the printed class is <code>TuningInstanceBatchSingleCrit</code>. Printing shows the state ("Not optimized"), objective, search space and terminator.</p>
<p>The <b>tuner</b> specifies the optimization method: <code>tuner = tnr("grid_search", resolution = 7L)</code>, then <code>tuner$optimize(instance)</code>. <code>resolution</code> (grid only) is the number of equidistant values per parameter.</p>
<p>Slide result: 2 parameters × resolution 7 → 7 × 7 = 49 configurations, each evaluated with 5-fold CV (5 resampling iterations per configuration → 245 model fits). Best: <b>cp = 0.001, minsplit = 2, classif.ce = 0.28</b>.</p>
<div class="formula" data-label="Grid size and cost (slide 23)" data-tex="\\underbrace{7}_{\\text{cp}} \\times \\underbrace{7}_{\\text{minsplit}} = 49 \\text{ configs},\\qquad 49 \\times 5 \\text{ folds} = 245 \\text{ model fits}">7 × 7 = 49 configurations; 49 × 5 folds = 245 model fits</div>
<ul><li><code>instance$result_learner_param_vals</code> — best configuration as the learner will receive it (incl. fixed values such as <code>xval = 0</code>)</li>
<li><code>instance$result_y</code> — its estimated performance (0.28)</li>
<li><code>instance$result</code> — data.table with best ϑ, <code>learner_param_vals</code>, <code>x_domain</code> (values after trafo) and the score</li>
<li><code>instance$archive</code> — every evaluated configuration with score, runtime, warnings/errors (<code>as.data.table(instance$archive)</code>)</li></ul>
<p>The shortcut <code>tune(tuner = , task = , learner = , resampling = , measure = , search_space = , terminator = )</code> builds the instance and optimizes in one call.</p>
<div class="trap">Exam trap: <code>resolution</code> belongs to the <em>tuner</em> (<code>tnr("grid_search", resolution = …)</code>), <code>n_evals</code> belongs to the <em>terminator</em> (<code>trm("evals", n_evals = …)</code>).</div>`,
        food: `<p>The tuning instance is the <b>test-kitchen order</b>: dish (task), recipe (learner), tastings per setting (resampling), score card (measure), dials to try (search space), closing time (terminator). The tuner is the head chef's strategy for the next setting; <code>$archive</code> = the notebook of every batch, <code>$result</code> = the winning card.</p>`,
        football: `<p>The tuning instance is the <b>preseason plan</b>: opponent pool (task), playbook (learner), scrimmages per scheme (resampling), grading rubric (measure), settings to try (search space), end of camp (terminator). The tuner is the coordinator's method for picking the next scheme; <code>$archive</code> = the film log, <code>$result</code> = the best-graded scheme.</p>`,
        moto: `<p><code>ti()</code> is the <b>test-day work order</b>: track (task), bike (learner), sessions per setup (resampling), lap timer (measure), adjusters (search space), stop rule (terminator). <code>tnr()</code> = the crew chief's method, <code>$optimize()</code> = go ride, <code>$archive</code> = the timing sheet, <code>$result_y</code> = the best setup's average lap.</p>`,
        keyPoints: ['ti(task, learner, resampling, measure, search_space, terminator).', '$result_learner_param_vals = best ϑ; $result_y = its score; $archive = all evals.', 'tune() builds the instance and optimizes in one call.'],
        viz: [{ title: 'The tuning archive: every evaluation and the best-so-far curve', caption: 'Each dot is one archive row; the green staircase is the running best, ending at $result_y.', mount: vizArchive }],
        code: [{ caption: 'Tuning instance + grid search (slides 21–24)', src: `max.evals = trm("evals", n_evals = 50)
lrn.rpart.tuned = lrn("classif.rpart", id = "tuned classif.rpart")

instance = ti(
  task = task,
  learner = lrn.rpart.tuned,
  resampling = rsmp.cv,
  measure = msr("classif.ce"),
  search_space = search_space,
  terminator = max.evals
)
instance                       # State: Not optimized

tuner = tnr("grid_search", resolution = 7L)
tuner$optimize(instance)       # finished after 49 evaluations

instance$result_learner_param_vals   # xval 0, cp 0.001, minsplit 2
instance$result_y                    # classif.ce 0.2848381
as.data.table(instance$archive)      # all evaluated configurations` }]
      },
      {
        id: 'bench-tuned',
        title: 'Benchmarking the tuned model — and why it is too optimistic',
        tldr: 'The best tuning score is optimistically biased because the configuration was selected on the same data used to evaluate it.',
        check: { type: 'mc', q: 'The optimistic bias of the tuning score grows when', options: ['Fewer configurations are tried', 'The data set gets larger', 'More configurations are tried and estimates are noisier'], answer: 2, explain: 'Picking the best of many noisy estimates rewards lucky noise (winner\'s curse).' },
        html: `<p>The found configuration can be assigned to a learner and benchmarked: <code>lrn.rpart.tuned$param_set$values = instance$result_learner_param_vals</code>.</p>
<table><tr><th>learner</th><th>classif.ce</th></tr><tr><td>classif.rpart (default)</td><td>0.34</td></tr><tr><td>classif.svm</td><td>0.23</td></tr><tr><td>tuned classif.rpart</td><td>0.28</td></tr></table>
<p>The tuned learner will often reach better (or at least similar) performance than the default.</p>
<p><b>But</b> the slide warns: <em>the tuned model will likely be too optimistic (remember overfitting) as we used the same data for tuning and testing.</em></p>
<p>Note that the benchmark value 0.28 is identical to <code>instance$result_y</code> — the same 5 folds were used to pick ϑ and to report the score.</p>
<p><b>Why biased?</b> Among many configurations, the one with the best <em>estimated</em> score wins partly because its estimate happened to be lucky on these particular folds (winner's curse / selection bias).</p>
<ul><li>Its expected score on new data is worse.</li>
<li>The more configurations you try and the noisier the estimate, the larger the bias.</li></ul>`,
        food: `<p>You picked the best of 49 test batches, then judged it with <b>the same tasters on the same plates</b> that chose it. Part of its win was luck (a warmer plate), so restaurant guests will rate it lower.</p>`,
        football: `<p>The <b>preseason star who regresses</b>: the camp player with the best stats is partly just the luckiest. Grade him (or a scheme) on the very film used to pick him and you will overrate him.</p>`,
        moto: `<p><b>Winner's curse = the setup that topped practice partly by luck</b> (cooler track, a tow, a fresh tyre). Quote that time as race pace, judged on the same timing sheet that chose it, and Sunday will disappoint.</p>`,
        keyPoints: ['Assign: learner$param_set$values = instance$result_learner_param_vals.', 'Benchmark 0.28 equals $result_y: the same 5 folds chose and scored ϑ.', 'Bias (winner\'s curse) grows with more configurations and noisier estimates.'],
        code: [{ caption: 'Slides 25–27', src: `lrn.rpart.tuned$param_set$values = instance$result_learner_param_vals

design2 = benchmark_grid(
  tasks = task,
  learners = list(lrn.rpart, lrn.svm, lrn.rpart.tuned),
  resamplings = rsmp.cv
)
bmr2 = benchmark(design = design2)
bmr2$aggregate()     # tuned rpart 0.2848381 (too optimistic!)
autoplot(bmr2) + theme_bw()` }],
        viz: [{ title: 'Winner\'s curse: best tuning score vs. true performance', caption: 'x = true error, y = noisy estimate; add configs or noise and watch the winner\'s optimism grow.', mount: vizWinner }]
      },
      {
        id: 'nested',
        title: 'Nested resampling (inner vs. outer loop)',
        tldr: 'Nested resampling tunes in an inner loop on outer-training data and scores the tuned learner on untouched outer test sets.',
        check: { type: 'mc', q: 'What is the outer loop of nested resampling for?', options: ['Estimating the performance of the tuned learner', 'Selecting the best configuration', 'Choosing the terminator', 'Imputing missing values'], answer: 0, explain: 'The inner loop selects ϑ*; the outer loop evaluates the whole tuning procedure on data it never saw.' },
        html: `<p>ML models are assessed with resampling. To avoid overfitting, <b>tuning itself must be part of the training procedure</b>, i.e. performed once per fold/iteration of the resampling.</p>
<p>To evaluate each configuration considered during HPO, we need a resampling <em>within</em> the current training set. Result: two nested loops = <b>nested resampling</b> [Bischl et al. 2012].</p>
<ul><li><b>Outer resampling loop</b> — <em>model evaluation</em>: estimates the performance of the <em>tuned learner</em> (the whole tuning procedure).</li>
<li><b>Inner resampling loop</b> — <em>model selection</em>: runs inside the training part of each outer fold and finds the best configuration for that fold's training data. This configuration is refit on the full outer-train set and used in the outer loop.</li></ul>
<p>Slide figure legend: dark = training set outer resampling, white = test set outer resampling; hatched = training set inner resampling, grey bar = test set inner resampling.</p>
<p>The outer test set is <b>never</b> seen by the inner loop.</p>
<div class="formula" data-label="Cost of nested resampling (+1 = refit of ϑ* per outer fold)" data-tex="\\#\\text{fits} \\approx K_{\\text{outer}} \\cdot \\big(n_{\\text{evals}} \\cdot K_{\\text{inner}} + 1\\big) \\qquad \\text{e.g. } 5 \\cdot (50 \\cdot 3 + 1) = 755">#model fits ≈ K<sub>outer</sub> × (n_evals × K<sub>inner</sub> + 1) &nbsp; e.g. 5 × (50 × 3 + 1) = 755</div>
<div class="trap">Exam trap: the inner score (tuning result) is used for <em>choosing</em> ϑ; only the outer score may be reported as performance estimate. Different outer folds can choose different ϑ* — that's fine: we evaluate the <em>procedure</em>, not one fixed configuration.</div>`,
        food: `<p><b>Inner loop = test-kitchen tastings</b> that pick the oven setting; <b>outer loop = a blind tasting by guests who never tasted any test batch</b>. Each round holds back a different group of guests, and their average rating grades the whole tuning-and-baking process.</p>`,
        football: `<p><b>Inner loop = scrimmages for choosing the scheme</b>; <b>outer loop = grading it only on regular-season games never used for choosing</b>. The season average grades the <em>staff's process</em>, even if they picked a different scheme each season.</p>`,
        moto: `<p><b>Inner loop = practice sessions to choose the setup</b>; <b>outer loop = judging the refit winner only on the race</b>. Averaging over weekends grades the crew's procedure even if the setup differed, though unlike disjoint CV folds, practice and race share one track.</p>`,
        keyPoints: ['Inner = model selection; outer = model evaluation (report only this score).', 'The best inner ϑ* is refit on the whole outer-train set.', 'Cost ≈ K_outer × (n_evals × K_inner + 1) fits, e.g. 755.'],
        viz: [{ title: 'Step through nested resampling', caption: 'Step through: inner folds choose ϑ; the outer test fold is touched only at the end.', mount: vizNested }, { title: 'Lens view: practice inside, judge only outside', caption: 'Practice happens inside outer-train; the judge sees only the locked outer test set.', mount: sceneNested }]
      },
      {
        id: 'autotuner',
        title: 'AutoTuner: a learner that tunes itself',
        tldr: 'An AutoTuner is a learner that tunes itself on its training data; inside resample() or benchmark() it gives nested resampling.',
        check: { type: 'tf', q: 'The resampling passed to auto_tuner() defines the outer loop.', answer: false, explain: 'auto_tuner()\'s resampling is the inner loop; resample()/benchmark() supply the outer loop.' },
        html: `<p>An <b>AutoTuner</b> is a mixture of learner and tuner: once constructed it can be used <b>like a learner</b>, and it tunes its own hyperparameters to the data at hand.</p>
<p>Whenever <code>$train()</code> is called it automatically performs (inner) resampling, then refits the best configuration on all training data.</p>
<p>Construct with <code>auto_tuner(learner, resampling, measure, search_space, terminator, tuner)</code> (or <code>AutoTuner$new(...)</code> as in the tutorial). The <code>resampling</code> passed here is the <b>inner</b> resampling. Putting the AutoTuner into <code>resample()</code> or <code>benchmark()</code> supplies the <b>outer</b> loop → nested resampling for free.</p>
<table><tr><th>learner</th><th>classif.ce</th></tr><tr><td>classif.rpart</td><td>0.34</td></tr><tr><td>classif.svm</td><td>0.23</td></tr><tr><td>tuned classif.rpart (biased)</td><td>0.28</td></tr><tr><td>auto rpart.tuned (nested)</td><td>0.3</td></tr></table>
<p>The AutoTuner's 0.3 is worse than 0.28 — but <b>more realistic</b>. The difference (≈ 0.02) is the optimism of the naive approach.</p>`,
        food: `<p>The AutoTuner is a <b>self-adjusting smart oven</b>: given new dough it test-bakes internally, picks its own settings, then bakes the real batch. The guest judges grade the whole smart oven, internal test-bakes included, like any other oven.</p>`,
        football: `<p>The AutoTuner is a <b>coordinator who re-tunes his scheme every season</b>: give him a roster and he runs his own scrimmages, settles on a scheme and plays it. The front office (outer resampling) grades him like any coordinator, on games he never used for tuning.</p>`,
        moto: `<p>The AutoTuner is a <b>semi-active suspension</b> that runs its own test loop on a new road (inner resampling + tuner) and then rides. The inspector (outer <code>resample()</code>) grades the whole system, though unlike real suspension it tunes once per <code>$train()</code> and then stays fixed.</p>`,
        keyPoints: ['$train() runs inner tuning, then refits the best ϑ on all training data.', 'The resampling argument of auto_tuner() is the INNER loop.', 'vehicle: AutoTuner 0.3 vs. naive tuned 0.28 — worse but realistic.'],
        viz: [{ title: 'Lens view: the AutoTuner carries its own tuning loop', caption: 'Step through one $train(): propose ϑ, score on inner folds, refit the best.', mount: sceneAutoTuner }],
        code: [{ caption: 'AutoTuner (slides 30–33)', src: `rsmp.cv3 = rsmp("cv", folds = 3L)     # inner resampling

auto.rpart = auto_tuner(
  learner = lrn("classif.rpart", id = "auto rpart"),
  resampling = rsmp.cv3,
  measure = msr("classif.ce"),
  search_space = search_space,
  terminator = max.evals,
  tuner = tuner
)
auto.rpart        # <AutoTuner> ... Search Space: cp, minsplit

design3 = benchmark_grid(
  tasks = task,
  learners = list(lrn.rpart, lrn.svm, lrn.rpart.tuned, auto.rpart),
  resamplings = rsmp.cv              # outer resampling
)
bmr3 = benchmark(design = design3)
bmr3$aggregate()   # auto rpart.tuned 0.3049078
autoplot(bmr3) + theme_bw()` }]
      },
      {
        id: 'robustness',
        title: 'Robustness of a learner\'s parametrization',
        tldr: 'Comparing the best configuration per outer fold shows whether a parametrization is stable (cp = 0.001) or unstable (minsplit varies).',
        check: { type: 'mc', q: 'Which function shows the selected configuration ϑ* of each outer fold?', options: ['rr$aggregate()', 'tnr("grid_search")', 'as_learner()', 'extract_inner_tuning_results(rr)'], answer: 3, explain: 'extract_inner_tuning_results(rr) lists the inner tuning results per outer fold (requires store_models = TRUE).' },
        html: `<p>Investigate the <b>stability</b> of the learned hyperparameters: how sensitive is the chosen configuration to the fold's training data?</p>
<ul><li>R must be told to <b>store the models</b> during resampling/benchmarking: <code>resample(task, auto.rpart, rsmp.cv, store_models = TRUE)</code>.</li>
<li>Then <code>extract_inner_tuning_results(rr)</code> lists the chosen ϑ* and inner score per outer iteration.</li></ul>
<table><tr><th>iteration</th><th>cp</th><th>minsplit</th><th>inner classif.ce</th></tr>
<tr><td>1</td><td>0.001</td><td>4</td><td>0.31</td></tr><tr><td>2</td><td>0.001</td><td>4</td><td>0.29</td></tr><tr><td>3</td><td>0.001</td><td>10</td><td>0.32</td></tr><tr><td>4</td><td>0.001</td><td>4</td><td>0.31</td></tr><tr><td>5</td><td>0.001</td><td>6</td><td>0.29</td></tr></table>
<p>Interpretation (slide): <b>cp = 0.001 appears to be a reliable choice</b>, while the "ideal" <b>minsplit remains unclear</b> (4, 10, 6) — performance is probably flat in minsplit.</p>
<p>Also available: <code>extract_inner_tuning_archives(rr)</code> for all inner evaluations.</p>`,
        food: `<p>Five independent test kitchens all picked <b>the same oven temperature</b> (cp), so that choice is robust, while their rack heights (minsplit) differed, so rack height hardly matters. You only see this if each kitchen keeps its notebook (<code>store_models = TRUE</code>).</p>`,
        football: `<p>Across five seasons the coordinator always chose the <b>same blitz rate</b> (cp), so it is robust, while his number of deep safeties (minsplit) jumped around. You only know this if you keep the film (<code>store_models = TRUE</code>).</p>`,
        moto: `<p>Over five weekends the crew always chose <b>the same preload</b> (cp = 0.001), a robust setting, while the sprocket jumped around (minsplit 4, 10, 6). You only learn this if you keep every setup sheet (<code>store_models = TRUE</code>) and read them back (<code>extract_inner_tuning_results()</code>).</p>`,
        keyPoints: ['Needs resample(..., store_models = TRUE).', 'extract_inner_tuning_results(rr) lists ϑ* and inner score per outer fold.', 'extract_inner_tuning_archives(rr) shows all inner evaluations.'],
        code: [{ caption: 'Slides 34–35', src: `rsmp.cv3 = rsmp("cv", folds = 3L)
rsmp.cv  = rsmp("cv", folds = 5L)
auto.rpart = auto_tuner(
  learner = lrn("classif.rpart", id = "auto rpart"),
  resampling = rsmp.cv3, measure = msr("classif.ce"),
  search_space = search_space, terminator = max.evals, tuner = tuner
)
rr = resample(task, auto.rpart, rsmp.cv, store_models = TRUE)
extract_inner_tuning_results(rr)` }]
      },
      {
        id: 'grid-search',
        title: 'Grid search',
        tldr: 'Grid search evaluates every combination of r values per parameter, so the r^d configurations explode with the dimension.',
        check: { type: 'mc', q: 'Resolution 10 for 3 numeric hyperparameters gives how many configurations?', options: ['30', '100', '1000', '13'], answer: 2, explain: 'r^d = 10^3 = 1000: the curse of dimensionality.' },
        html: `<ul><li><b>Exhaustive</b> combination of all possible configurations.</li>
<li>For infinite search spaces (numeric parameters) the number of values is set via <code>resolution</code>.</li>
<li>For few parameters with few values each, the <b>most accurate</b> option.</li>
<li>In most cases <b>impracticable</b> due to the <b>curse of dimensionality</b>: resolution r and d parameters → r<sup>d</sup> configurations.</li>
<li>Likely wastes budget (evaluations, CPU time) exploring non-promising regions.</li>
<li><b>Easy to parallelize</b> — grid points are independent.</li></ul>
<p>Slide example: <code>tnr("grid_search", resolution = 15L)</code> with <code>n_evals = 250</code>.</p>
<ul><li>cp gets 15 values, but minsplit ∈ {1,…,10} has only 10 distinct integers → 15 × 10 = <b>150</b> evaluations, then the grid is exhausted ("Finished optimizing after 150 evaluation(s)").</li>
<li>Best: cp = 0.001, minsplit = 2, CE = 0.3.</li></ul>
<div class="formula" data-label="Grid size (r = resolution, m_j = #distinct values of parameter j)" data-tex="\\#\\text{configs} = \\prod_{j=1}^{d} \\min(r, m_j) \\;\\le\\; r^{d}">#configs = Π<sub>j</sub> min(resolution, #distinct values of parameter j) ≤ r<sup>d</sup></div>
<div class="formula" data-label="Slide example and the curse of dimensionality" data-tex="\\underbrace{15}_{\\text{cp}} \\times \\underbrace{\\min(15, 10)}_{\\text{minsplit} \\in \\{1,\\dots,10\\}} = 150, \\qquad 5^{10} \\approx 9.8 \\text{ million}">15 × min(15, 10) = 150; 10 params at resolution 5 → 5<sup>10</sup> ≈ 9.8 million</div>`,
        food: `<p><b>Grid search = every oven temperature in 10° steps</b> times every bake time in 5-minute steps. Fine with two dials, but with ten you would bake for years, many of them obviously burnt combinations.</p>`,
        football: `<p><b>Grid search = every blitz rate in fixed steps</b> times every tempo. Thorough with two settings, but add more and preseason lasts decades, though independent scrimmages can run on several fields at once (parallel).</p>`,
        moto: `<p><b>Grid search = every preload click × every rear sprocket</b>, and ten adjusters at 5 settings means 5<sup>10</sup> ≈ 9.8 million sessions. Sprockets come in whole teeth, so asking for 15 settings when 10 exist still gives 10 (15 × 10 = 150).</p>`,
        keyPoints: ['Most accurate for few parameters; wastes budget on bad regions otherwise.', 'Easy to parallelize: grid points are independent.', 'Resolution 15, minsplit has only 10 integers → 15 × 10 = 150 evals.'],
        viz: [{ title: 'Lens view: grid vs. random on the settings board', caption: 'Grid repeats few values of the setting that matters; random tries many new ones.', mount: sceneGridRandom }],
        code: [{ caption: 'Slides 37–40', src: `tuner_grid = tnr("grid_search", resolution = 15L)
instance_grid = ti(
  task = task,
  learner = lrn.rpart.tuned,
  resampling = rsmp.cv,
  measure = msr("classif.ce"),
  search_space = search_space,
  terminator = trm("evals", n_evals = 250)
)
tuner_grid$optimize(instance_grid)    # finished after 150 evaluations
instance_grid$result_learner_param_vals   # cp 0.001, minsplit 2
instance_grid$result_y                    # 0.2955378` }]
      },
      {
        id: 'random-search',
        title: 'Random search',
        tldr: 'Random search samples configurations uniformly; it is a baseline that beats grid search when only a few hyperparameters matter.',
        check: { type: 'tf', figure: qfGridRandom, figureCaption: 'Same budget of 16 evaluations: Panel A random search, Panel B a 4 × 4 grid. Ticks under each panel = values of the x-axis hyperparameter.', q: 'With the same budget, random search tries more distinct values of each single hyperparameter than grid search.', answer: true, explain: 'With k² evaluations a grid uses only k values per parameter, random search up to k² distinct values.' },
        html: `<ul><li>Completely random search procedure [Bergstra &amp; Bengio 2012] exploring the entire search space.</li>
<li>Serves as a <b>baseline</b>.</li>
<li>Easy to use — needs only little information about the search space.</li>
<li>Weakness: all areas are equally likely, so a large part of the budget is wasted on non-promising regions.</li>
<li><b>Extremely easy to parallelize</b> (independent random points).</li></ul>
<p>Slide example (250 evals): best cp = 0.0047, minsplit = 4, CE = 0.29 — a cp value off the grid lattice.</p>
<p>Slightly better than grid search's 0.3, but note: random used 250 evals, the grid only 150.</p>
<p><b>Why random often beats grid</b> (Bergstra &amp; Bengio): if only a few hyperparameters really matter ("low effective dimensionality"), a k×k grid tries only k distinct values of the important one, while k² random points try k² distinct values. Same budget, much better coverage of the dimension that matters.</p>
<div class="formula" data-label="Distinct values of the important HP, same budget k²" data-tex="\\text{grid } k \\times k:\\; k \\text{ values} \\qquad \\text{random: } k^{2} \\text{ values (almost surely)}">grid k×k: k distinct values · random: k² distinct values</div>`,
        food: `<p><b>Random search = random combos</b> of oven temp and bake time. If only temperature matters, a 16-batch grid tests just 4 temperatures, while 16 random batches test 16.</p>`,
        football: `<p><b>Random search = random game plans</b>. If blitz rate matters and jersey color does not, a 4×4 grid tests 4 blitz rates while 16 random plans test 16, with the same number of snaps.</p>`,
        moto: `<p><b>Random search = random setup sheets.</b> If preload matters and mirror angle does not, a 4×4 grid times only 4 preloads while 16 random setups time 16, for the same track time.</p>`,
        keyPoints: ['Needs little knowledge of Λ; trivially parallel; wastes budget on bad regions.', 'Same budget k²: grid tries k values per HP, random k².', 'Slide: CE 0.29 with 250 evals vs. grid 0.3 with 150.'],
        code: [{ caption: 'Slides 41–43', src: `tuner_random = tnr("random_search")
instance_random = ti(
  task = task, learner = lrn.rpart.tuned, resampling = rsmp.cv,
  measure = msr("classif.ce"), search_space = search_space,
  terminator = trm("evals", n_evals = 250)
)
tuner_random$optimize(instance_random)
instance_random$result_learner_param_vals   # cp 0.004690362, minsplit 4
instance_random$result_y                    # 0.2932196` }],
        viz: [{ title: 'Grid vs. random search when only one hyperparameter matters', caption: 'Same budget: compare how many distinct values of the important HP each method tries.', mount: vizGridRandom }]
      },
      {
        id: 'gensa',
        title: 'Simulated annealing (GenSA)',
        tldr: 'Simulated annealing accepts worse configurations with probability exp(−Δ/T), exploring while hot and exploiting as the temperature cools.',
        check: { type: 'mc', q: 'What does a high temperature T mean in GenSA?', options: ['Only better configurations are accepted', 'Worse configurations are often accepted (exploration)', 'The search stops', 'Only integer parameters are tuned'], answer: 1, explain: 'exp(−Δ/T) is large when T is high, so worse moves are frequently accepted.' },
        html: `<p><b>(Generalized) simulated annealing</b> [Tsallis &amp; Stariolo 1996] is a stochastic optimization heuristic adapting the annealing concept from thermodynamics: the movement of particles depends on the temperature.</p>
<ul><li><b>Heating</b>: particles move faster/further → <b>exploration</b>.</li>
<li><b>Cooling</b>: particles move slower/shorter → <b>exploitation</b>.</li>
<li>Gradually decreases the temperature (movement shrinks over time).</li>
<li>Popular for combinatorial optimization; useful for a rough approximation of the (global) optimum, but less efficient at exploiting local structure.</li></ul>
<div class="formula" data-label="Metropolis acceptance rule (T = temperature) — standard SA rule, not on the slides" data-tex="\\Delta = c(\\vartheta_{\\text{new}}) - c(\\vartheta_{\\text{old}}),\\qquad P(\\text{accept}) = \\begin{cases} 1 & \\Delta \\le 0 \\\\ e^{-\\Delta / T} & \\Delta > 0 \\end{cases}">Metropolis acceptance: Δ = c(ϑ<sub>new</sub>) − c(ϑ<sub>old</sub>); accept if Δ ≤ 0, else with probability p = exp(−Δ / T)</div>
<div class="formula" data-label="Worked example: same Δ, hot vs. cold (own numbers)" data-tex="\\Delta = 0.5:\\quad e^{-0.5/1} \\approx 0.61 \\;(T = 1),\\qquad e^{-0.5/0.1} = e^{-5} \\approx 0.0067 \\;(T = 0.1)">Δ = 0.5: exp(−0.5/1) ≈ 0.61 at T = 1, exp(−0.5/0.1) ≈ 0.0067 at T = 0.1</div>
<p>Accepting some worse moves lets SA escape local optima; as T → 0 it becomes greedy.</p>
<p><b>mlr3 detail:</b> although SA is popular in combinatorial optimization, <code>tnr("gensa")</code> in mlr3tuning <b>requires numeric parameters</b> — use a trafo, e.g. <code>minsplit = p_dbl(1, 10, trafo = function(x) as.integer(round(x)))</code>.</p>
<p>Slide result (250 evals): cp = 0.0069, minsplit = 6.49 → 6, CE = 0.31.</p>`,
        food: `<p>Annealing is a cook who in the morning (hot) happily keeps a slightly worse oven setting, but by evening (cold) only accepts improvements. p = exp(−Δ/T) makes a slightly worse batch likely accepted early and almost never late.</p>`,
        football: `<p>Early in camp (hot) the coordinator keeps experimental schemes even if they look a bit worse, but near the season (cold) only clear gains survive. p = exp(−Δ/T): giving up 0.2 yards/play is tolerated in week one, almost never in the last preseason game.</p>`,
        moto: `<p>Friday morning (hot) the crew chief keeps a setup 0.3 s slower because it may open a better direction, but by Saturday afternoon (cold) only faster ones stay. p = exp(−Δ/T) with Δ = lap-time loss, and since mlr3's GenSA only has continuous dials, sprocket teeth need a trafo <code>as.integer(round(x))</code>.</p>`,
        keyPoints: ['Good rough global approximation, weaker at exploiting local structure.', 'mlr3 GenSA needs numeric params: minsplit via trafo as.integer(round(x)).', 'Δ = 0.5: p ≈ 0.61 (T = 1) vs. 0.0067 (T = 0.1).'],
        code: [{ caption: 'Slides 44–47', src: `tuner_gensa = tnr("gensa")
search_space_extra = ps(
  cp = p_dbl(lower = 0.001, upper = 0.5),
  minsplit = p_dbl(lower = 1, upper = 10,
                   trafo = function(x) as.integer(round(x)))
)
instance_gensa = TuningInstanceSingleCrit$new(
  task = task, learner = lrn.rpart.tuned, resampling = rsmp.cv,
  measure = msr("classif.ce"), search_space = search_space_extra,
  terminator = trm("evals", n_evals = 250)
)
tuner_gensa$optimize(instance_gensa)
instance_gensa$result_learner_param_vals   # cp 0.006859834, minsplit 6
instance_gensa$result_y                    # 0.3061469` }],
        viz: [{ title: 'Simulated annealing with temperature schedule', caption: 'Step SA and read Δ, T and exp(−Δ/T); compare a low vs. high starting temperature.', mount: vizSA }]
      },
      {
        id: 'cmaes',
        title: 'CMA-ES',
        tldr: 'CMA-ES samples from a multivariate Gaussian whose covariance Σ adapts to the landscape, making it strong for continuous parameters.',
        check: { type: 'mc', q: 'What does CMA-ES adapt in every iteration?', options: ['The grid resolution', 'The covariance matrix Σ of its search distribution', 'The resampling strategy', 'The temperature'], answer: 1, explain: 'The Gaussian N(μ, Σ) is adapted to the landscape, focusing the search on promising directions.' },
        html: `<p><b>CMA-ES</b> (covariance matrix adaptation evolution strategy) [Hansen 2006] is one of the most powerful (evolutionary) algorithms in <b>continuous</b> black-box optimization.</p>
<ul><li>Basically a <b>(μ + λ)-ES</b> whose population evolves by a sophisticated mutation procedure.</li>
<li>Mutation uses a multivariate Gaussian <b>N(μ, Σ)</b>; the covariance matrix Σ <b>adapts itself</b> in each iteration of the evolutionary loop to the problem landscape (learns step sizes and correlated directions).</li></ul>
<div class="formula" data-label="CMA-ES offspring sampling" data-tex="\\vartheta^{(1)}, \\dots, \\vartheta^{(\\lambda)} \\sim \\mathcal{N}(\\mu, \\Sigma),\\qquad \\Sigma \\text{ adapted every iteration}">ϑ<sup>(1)</sup>, …, ϑ<sup>(λ)</sup> ~ N(μ, Σ), Σ adapted every iteration</div>
<p>Like GenSA it needs numeric parameters (use <code>search_space_extra</code>). Slide result (250 evals): cp = 0.0015, minsplit = 1.67 → 2, <b>CE = 0.27</b> — the best of all four tuners on the slides.</p>
<p>Tutorial 07 uses CMA-ES to tune SVM <code>cost</code> and <code>gamma</code> on log scale (continuous → ideal for CMA-ES).</p>
<div class="note">Here μ is the parent population size / mean of the Gaussian, λ the number of offspring — not to be confused with the configuration ϑ.</div>`,
        food: `<p>CMA-ES is a test kitchen that bakes variations around its best recipe, keeps the best ones, and <b>learns the shape of improvement</b>. It discovers that "hotter AND shorter together helps" (correlation in Σ) and grows or shrinks its experiments accordingly.</p>`,
        football: `<p>CMA-ES is a staff that runs several scheme variations each week, keeps the best, and learns <b>which adjustments go together</b>. "More blitz only works with more press coverage" is a correlated direction in Σ, and the experiments narrow as it closes in.</p>`,
        moto: `<p>CMA-ES is a test rider who runs variations around the best setup, keeps the fastest, and <b>learns which adjustments go together</b>. "Stiffer rear only helps with shorter gearing" is a correlation in Σ, and changes narrow as lap times converge.</p>`,
        keyPoints: ['tnr("cmaes"): a (μ+λ)-ES; needs numeric params like GenSA.', 'Slide best of all four tuners: cp 0.0015, minsplit 2, CE 0.27.', 'Tutorial 07: tunes SVM cost and gamma on log scale.'],
        code: [{ caption: 'Slides 48–50', src: `tuner_cmaes = tnr("cmaes")
instance_cmaes = ti(
  task = task, learner = lrn.rpart.tuned, resampling = rsmp.cv,
  measure = msr("classif.ce"), search_space = search_space_extra,
  terminator = trm("evals", n_evals = 250)
)
tuner_cmaes$optimize(instance_cmaes)
instance_cmaes$result_learner_param_vals   # cp 0.001528819, minsplit 2
instance_cmaes$result_y                    # 0.274229` }]
      },
      {
        id: 'compare',
        title: 'Comparing the search behaviour of the configurators',
        tldr: 'Grid forms a lattice, random search scatters uniformly, GenSA drifts, and CMA-ES concentrates on the promising region.',
        check: { type: 'mc', q: 'Which configurator concentrated its evaluations on the promising region and reached the best tuning score?', options: ['Grid search', 'Random search', 'GenSA', 'CMA-ES'], answer: 3, explain: 'CMA-ES focused on the small-cp region and achieved the best tuning score (0.27).' },
        html: `<p>The slide plots every evaluated (cp, minsplit) point of the four tuners, coloured by classif.ce:</p>
<ul><li><b>Grid Search</b>: exhaustive search across a grid-like design.</li>
<li><b>Random Search</b>: fully random exploration of the search space.</li>
<li><b>GenSA</b>: random, but with a tendency towards smaller cp-values.</li>
<li><b>CMA-ES</b>: efficient movement towards the promising region of the search space.</li></ul>
<table><tr><th>tuner</th><th>evals</th><th>best cp</th><th>best minsplit</th><th>CE</th></tr>
<tr><td>grid (res. 15)</td><td>150</td><td>0.001</td><td>2</td><td>0.3</td></tr>
<tr><td>random</td><td>250</td><td>0.0047</td><td>4</td><td>0.29</td></tr>
<tr><td>GenSA</td><td>250</td><td>0.0069</td><td>6</td><td>0.31</td></tr>
<tr><td>CMA-ES</td><td>250</td><td>0.0015</td><td>2</td><td>0.27</td></tr></table>
<div class="note">These are still inner/tuning scores on the same 5 folds → optimistic, and differences of ~0.01–0.02 are within noise. The pattern (small cp is good) is the robust message.</div>`,
        food: `<p>Four test kitchens with the same flour budget: a neat checkerboard, random darts, a wanderer drifting to low temperatures, and one crowding around the sweet spot. Every score still comes from the same test tastings, so it is optimistic and a 0.01 gap is one taster's mood.</p>`,
        football: `<p>Four coordinators with the same number of series: a fixed chart, plans from a hat, a drift toward low blitz rates, and one zeroing in on the winning region. All are graded on preseason film, so the scores are optimistic and gaps of a few hundredths are noise.</p>`,
        moto: `<p>Four crews with the same track time: fixed clicks (grid), random sheets (random), a drift toward softer damping (GenSA), and quick homing on the fast window (CMA-ES). All are practice times on the same sessions, so they are optimistic and a tenth is noise.</p>`,
        keyPoints: ['Best CE: CMA-ES 0.27, random 0.29, grid 0.3, GenSA 0.31.', 'Robust message: small cp is good; 0.01–0.02 gaps are noise.', 'Still inner scores on the same 5 folds → optimistic.'],
        viz: [{ title: 'Four tuners on an rpart-like landscape', caption: 'Compare where grid, random, annealing and a simple (μ+λ)-ES spend their budget.', mount: vizCompare }]
      },
      {
        id: 'wrapup',
        title: 'Wrap-up',
        tldr: 'HPO is black-box optimization with many configurators in mlr3tuning, and nested resampling is needed to avoid overly optimistic estimates.',
        check: { type: 'tf', q: 'Nested resampling protects against the optimistic bias of reporting the tuning score itself.', answer: true, explain: 'The outer loop evaluates the tuned learner on data not used for tuning.' },
        html: `<ul><li>HPO is a <b>black-box optimization procedure</b> for finding a good configuration of an ML algorithm.</li>
<li>mlr3 (mlr3tuning) provides various <b>configurators</b> (grid, random, GenSA, CMA-ES, irace, Hyperband, …).</li>
<li>Use <b>nested resampling</b> to avoid overfitting (AutoTuner inside resample/benchmark).</li>
<li>Search spaces of hyperparameter "landscapes" can be challenging: <b>mixed parameter types</b>, <b>hierarchical dependencies</b>, etc.</li></ul>
<p>Recipe: <code>lrn()</code> → <code>ps()</code>/<code>to_tune()</code> → <code>tnr()</code> + <code>trm()</code> → <code>ti()</code>/<code>tune()</code> for a one-off configuration, or <code>auto_tuner()</code> + <code>benchmark()</code> for an honest comparison.</p>`,
        food: `<p>Set the dials before baking, test-bake to choose them, and let only guests who never tasted the test batches judge, or buy the smart oven that test-bakes itself. Menu card: dials = <code>ps()</code>, test batches = <code>ti()</code> + <code>tnr()</code>, closing time = <code>trm()</code>, smart oven = <code>auto_tuner()</code>.</p>`,
        football: `<p>Fix the scheme before kickoff, choose it in preseason, and judge it only on regular-season games, or hire a coordinator who re-tunes every season. Playbook: settings sheet = <code>ps()</code>, camp plan = <code>ti()</code>, method = <code>tnr()</code>, deadline = <code>trm()</code>, self-tuning coordinator = <code>auto_tuner()</code>.</p>`,
        moto: `<p>Set the bike up in the pit (hyperparameters), choose the setup in practice (inner loop), and judge it only on the race (outer loop). Or fit semi-active suspension that runs its own practice loop (AutoTuner) and let the inspector judge the whole system.</p>`,
        keyPoints: ['Hard landscapes: mixed parameter types and hierarchical dependencies.', 'One-off: ti()/tune(); honest comparison: auto_tuner() + benchmark().']
      },
      {
        id: 'tut-ex1',
        title: 'Tutorial 07 · Exercise 1: pipelines on penguins',
        tldr: 'Learners that cannot handle NAs or factors need preprocessing (imputation, encoding) in a pipeline, turned into a GraphLearner with as_learner().',
        check: { type: 'mc', q: 'Which PipeOp makes factor features usable for an SVM?', options: ['po("imputemedian")', 'po("encode")', 'po("subsample")', 'po("imputemode")'], answer: 1, explain: 'svm cannot handle factors, so po("encode") one-hot encodes them; the impute PipeOps handle NAs.' },
        html: `<p><b>(a)</b> <code>tsk("penguins")</code>: 344 × 8, target <code>species</code>.</p>
<ul><li>Multiclass: Adelie 44%, Gentoo 36%, Chinstrap 20% → somewhat imbalanced.</li>
<li>7 features — int: body_mass, flipper_length, year; dbl: bill_depth, bill_length; fct: island, sex.</li>
<li>Contains <b>missing values</b> (2 NAs in the numeric measurements, 11 in sex).</li></ul>
<p><b>(b)</b> rpart with 10-fold CV (seed <code>0xC0FFEE</code>, instantiated) → CE <b>0.055</b>.</p>
<p><b>(c)</b> ranger works, but <code>classif.kknn</code> fails: <em>"Task 'penguins' has missing values … but learner 'classif.kknn' does not support this"</em>.</p>
<p><b>(d)</b> Impute with <b>mlr3pipelines</b>: <code>po("imputemedian")</code> (or imputemean) for numerics, <code>po("imputemode")</code> (most frequent value) for factors, chained with <code>%>>%</code>, wrapped with <code>as_learner()</code> into a <b>GraphLearner</b> → CE <b>0.012</b>.</p>
<p><b>(e)</b> <code>classif.svm</code> fails on <b>factor</b> features → add <code>po("encode")</code> (one-hot encoding: one 0/1 column per factor level) → CE <b>0.0087</b>.</p>
<p><b>(f)</b> Benchmark with <code>rsmp("repeated_cv")</code> (10 folds × 10 repetitions = 100 iterations), seed 100:</p>
<ul><li>rpart 0.054, ranger 0.015, kknn-graph 0.012, svm-graph <b>0.0096</b>, featureless 0.56.</li>
<li>kNN and SVM best; all clearly beat the featureless baseline.</li></ul>
<div class="note">Preprocessing inside a GraphLearner is re-fit within each resampling iteration (medians from training folds only) — no leakage.</div>`,
        food: `<p>The pipeline is a <b>prep station</b> for picky recipes (kknn, SVM): it fills missing amounts with the usual amount (median/mode) and grinds whole spices (factors) into powder (one-hot). GraphLearner = prep station + cook, sold as one kitchen.</p>`,
        football: `<p>The pipeline is the <b>film-room staff</b> for coordinators (kknn, SVM) who cannot read incomplete or non-numeric reports: it fills gaps with typical values and turns "island = Biscoe" into yes/no boxes (one-hot). GraphLearner = staff + coordinator graded as one unit; featureless = always call the most common play.</p>`,
        moto: `<p>The pipeline is a <b>prep stand</b> for bikes (kknn, SVM) that will not start with a missing or name-only part: it fills missing readings (imputemedian/imputemode) and turns "tyre brand = Pirelli" into yes/no boxes (one-hot). GraphLearner = prep stand + bike inspected as one machine; featureless = every bike laps the average time.</p>`,
        keyPoints: ['kknn: po("imputemedian") %>>% po("imputemode"); svm also needs po("encode").', 'repeated_cv (10×10): SVM graph 0.0096 best, featureless 0.56.', 'Preprocessing is refit inside each resampling fold, so no leakage.'],
        code: [{ caption: 'Exercise 1 solution', src: `task <- tsk("penguins")
task
task$data() %>% head
task$data() %>% summary
task %>% autoplot

# (b)
learner_rpart <- lrn("classif.rpart")
resampling <- rsmp("cv")
set.seed(0xC0FFEE)
resampling$instantiate(task)
rr <- resample(task, learner_rpart, resampling)
rr$aggregate()            # classif.ce 0.05504202

# (c)
learner_ranger <- lrn("classif.ranger")
resample(task, learner_ranger, resampling)
learner_kknn <- lrn("classif.kknn")
resample(task, learner_kknn, resampling)   # Error: missing values not supported

# (d)
graph_kknn <-
  po("imputemedian") %>>%
  po("imputemode") %>>%
  lrn("classif.kknn")
learner_kknn_gr <- as_learner(graph_kknn)
rr_kknn <- resample(task, learner_kknn_gr, resampling)
rr_kknn$aggregate()       # 0.01159664

# (e)
learner_svm <- lrn("classif.svm")
resample(task, learner_svm, resampling)    # Error: unsupported feature type factor
graph_svm <-
  po("imputemedian") %>>%
  po("imputemode") %>>%
  po("encode") %>>%
  lrn("classif.svm")
learner_svm_gr <- as_learner(graph_svm)
rr_svm <- resample(task, learner_svm_gr, resampling)
rr_svm$aggregate()        # 0.008655462

# (f)
learners <- list(learner_rpart, learner_ranger, learner_kknn_gr,
                 learner_svm_gr, lrn("classif.featureless"))
resampling <- rsmp("repeated_cv")
set.seed(100)
benchmark_design <- benchmark_grid(task, learners, resampling)
bmr <- benchmark(benchmark_design)
bmr$aggregate()
bmr %>% autoplot` }]
      },
      {
        id: 'tut-ex2',
        title: 'Tutorial 07 · Exercise 2: AutoTuners for an SVM on moneyball',
        tldr: 'Wrapping a robustified SVM graph in AutoTuners with different tuners and benchmarking them compares the tuners with nested resampling.',
        check: { type: 'mc', q: 'Which definition searches cost between 1e-5 and 1e5 on a log scale?', options: ['p_int(1e-5, 1e5)', 'p_dbl(-5, 5)', 'p_dbl(1e-5, 1e5, logscale = TRUE)', 'p_fct(c(1e-5, 1e5))'], answer: 2, explain: 'logscale = TRUE searches log(cost) uniformly and back-transforms; p_dbl(-5, 5) without a trafo would pass −5..5 directly.' },
        html: `<p><b>(a)</b> <code>tsk("moneyball")</code>: regression, 1232 × 15, target <code>rs</code> (runs scored), 14 features (6 fct, 5 dbl, 3 int). Missing values: <code>oobp</code>, <code>oslg</code> 812 each; <code>rankplayoffs</code>, <code>rankseason</code> 988 each.</p>
<p><b>(b)</b> <code>lrn("regr.svm", type = "nu-regression", kernel = "radial")</code> + <code>ppl("robustify", task = task, learner = l_svm)</code> → GraphLearner with id <code>"g.svm"</code>.</p>
<p>robustify chain: removeconstants → imputehist + missind → imputeoor → fixfactors → imputesample → encode → removeconstants.</p>
<p><b>(c)</b> 10-fold CV (seed 123), default measure <code>regr.mse</code>: g.svm <b>896.1</b>, regr.rpart 1342.3, regr.featureless 8382.3.</p>
<p><b>(d)</b> AutoTuner: tune <code>cost</code> and <code>gamma</code> in [10<sup>−5</sup>, 10<sup>5</sup>] on log scale.</p>
<ul><li>Inside the GraphLearner the parameter names carry the PipeOp prefix: <code>regr.svm.cost</code>, <code>regr.svm.gamma</code>.</li>
<li>Compact log transform: <code>logscale = TRUE</code>.</li>
<li>Inner resampling <code>rsmp("holdout")</code>, measure <code>msr("regr.rmse")</code>, tuner <code>tnr("cmaes")</code>, terminator <code>trm("evals", n_evals = 100)</code>.</li></ul>
<p><b>(e)</b> Same AutoTuner with <code>tnr("random_search")</code>.</p>
<p><b>(f)</b> Add both AutoTuners to the benchmark → nested resampling (outer 10-fold CV, inner holdout). Expensive: 10 outer folds × 100 evals × 1 holdout per AutoTuner (≈ 1000 SVM fits + 10 refits each).</p>
<div class="formula" data-label="Tutorial 07 Ex. 2f cost per AutoTuner" data-tex="10 \\cdot (100 \\cdot 1 + 1) = 1010 \\text{ fits}">10 × (100 × 1 + 1) = 1010 fits</div>
<p>Recommend the learner with the best <em>outer</em> score; run it yourself and consider parallelization (e.g. <code>future::plan("multisession")</code>).</p>
<div class="trap">The search space uses <code>regr.svm.cost</code>, not <code>cost</code> — a GraphLearner prefixes parameter ids with the PipeOp id.</div>`,
        food: `<p>A smart-oven duel: a CMA-ES oven and a random dial-spinner each get 100 internal test bakes judged by one taste test (holdout). The restaurant then judges both on 10 rounds of fresh guests (outer CV).</p>`,
        football: `<p>Two self-tuning coordinators, one evolving schemes (CMA-ES) and one drawing random plans, each get 100 series graded on one held-out scrimmage (holdout). The front office compares them with the plain playbooks over 10 seasons (outer CV).</p>`,
        moto: `<p>Two self-adjusting suspensions, one evolving (CMA-ES) and one random, each get 100 internal runs judged on one held-out run by RMSE, with cost and gamma searched on log scale. The inspector compares both with the plain bikes over 10 weekends (outer CV).</p>`,
        keyPoints: ['moneyball: regression, target rs, many NAs → ppl("robustify").', 'Search regr.svm.cost/gamma with p_dbl(1e-5, 1e5, logscale = TRUE).', 'Inner holdout, regr.rmse, 100 evals: tnr("cmaes") vs. tnr("random_search").'],
        viz: [{ title: 'Nested-resampling cost calculator', caption: 'Count fits for one configuration, naive tuning and nested resampling; try presets 755 and 1010.', mount: vizCost }],
        code: [{ caption: 'Exercise 2 solution', src: `task <- tsk("moneyball")
task
task$missings()
task %>% autoplot
task$data() %>% head

# (b)
l_svm <- lrn("regr.svm", type = "nu-regression", kernel = "radial")
svm_graph <- ppl("robustify", task = task, learner = l_svm) %>>% l_svm
svm_graph %>% plot
svm_graph_learner <- as_learner(svm_graph)
svm_graph_learner$id <- "g.svm"

# (c)
learners <- list(svm_graph_learner, lrn("regr.rpart"), lrn("regr.featureless"))
resampling <- rsmp("cv")
set.seed(123L)
resampling$instantiate(task)
design <- benchmark_grid(task, learners, resampling)
bmr <- benchmark(design)
bmr$aggregate()      # regr.mse: g.svm 896.1, rpart 1342.3, featureless 8382.3
bmr %>% autoplot

# (d)
search_space <- ps(
  regr.svm.cost  = p_dbl(lower = 1e-5, upper = 1e5, logscale = TRUE),
  regr.svm.gamma = p_dbl(lower = 1e-5, upper = 1e5, logscale = TRUE)
)
i.resampling <- rsmp("holdout")
tuner_cmaes <- tnr("cmaes")
terminator <- trm("evals", n_evals = 100)
measure <- msr("regr.rmse")
at_cmaes <- AutoTuner$new(
  learner = svm_graph_learner,
  resampling = i.resampling,
  measure = measure,
  terminator = terminator,
  tuner = tuner_cmaes,
  search_space = search_space
)
at_cmaes$id <- "svm.cmaes_tuner"

# (e)
tuner_rand <- tnr("random_search")
at_random_search <- AutoTuner$new(
  learner = svm_graph_learner,
  resampling = i.resampling,
  measure = measure,
  terminator = terminator,
  tuner = tuner_rand,
  search_space = search_space
)
at_random_search$id <- "svm.random_search_tuner"

# (f)  -- slow! nested resampling: outer 10-fold CV x inner holdout x 100 evals
at_learners <- c(learners, at_random_search, at_cmaes)
# bmr <- benchmark(benchmark_grid(task, at_learners, resampling))
# bmr$aggregate()
# bmr %>% autoplot` }]
      }
    ],
    pitfalls: [
      'Exam trap: reporting instance$result_y (or benchmarking the tuned learner on the same folds) as the generalization error — it is optimistically biased because the same data chose ϑ.',
      'Exam trap: the resampling argument of auto_tuner() is the INNER loop; the outer loop comes from resample()/benchmark().',
      'Exam trap: generate_design_grid() on a trafo\'d space prints the values BEFORE the trafo (−1, 0, 1), not 0.1, 1, 10.',
      'Exam trap: resolution is an argument of tnr("grid_search"), n_evals of trm("evals"). Grid search stops when the grid is exhausted (49 < 50; 150 < 250).',
      'Exam trap: GenSA and CMA-ES in mlr3tuning need numeric parameters — integer/factor params need a p_dbl + trafo.',
      'Exam trap: hyperparameters are NOT learned from the data by training — model parameters are.',
      'Pitfall: inside a GraphLearner the hyperparameter ids are prefixed (regr.svm.cost), so ps(cost = …) would fail.',
      'Pitfall: tuning on a linear scale over [1e-5, 1e5] puts almost all points in the top decade — use logscale = TRUE or trafo.',
      'Pitfall: forgetting store_models = TRUE makes extract_inner_tuning_results() impossible.',
      'Pitfall: different outer folds of nested resampling may select different ϑ* — that is expected; nested CV evaluates the tuning procedure.'
    ],
    flashcards: [
      { q: 'Hyperparameter vs. model parameter?', a: 'Hyperparameter: set before training, controls the learning algorithm (cp, minsplit, cost, gamma). Model parameter: learned from data during training (splits, weights).' },
      { q: 'Why is HPO a black-box problem?', a: 'We can only evaluate c(ϑ) (train + resample), no gradient/closed form; evaluations are expensive and noisy.' },
      { q: 'What is the objective c(ϑ) in HPO?', a: 'The resampled performance (e.g. mean CE over CV folds) of the learner configured with ϑ.' },
      { q: 'What does ps() do?', a: 'Builds a ParamSet (search space) from paradox; shortcut for ParamSet$new().' },
      { q: 'The five paradox constructors?', a: 'p_dbl, p_int, p_fct, p_lgl, p_uty.' },
      { q: 'Main constructor arguments?', a: 'lower/upper (p_dbl, p_int), levels (p_fct), trafo and depends (any); also logscale.' },
      { q: 'How to search C on 0.1…10 log-scale with a trafo?', a: '<code>C = p_dbl(lower = -1, upper = 1, trafo = function(x) 10^x)</code>' },
      { q: 'Compact log transform?', a: '<code>p_dbl(lower = 1e-5, upper = 1e5, logscale = TRUE)</code>' },
      { q: 'How to declare that degree only exists for the polynomial kernel?', a: '<code>degree = p_int(1, 3, depends = (kernel == "polydot"))</code>; otherwise NA.' },
      { q: 'What does to_tune() do?', a: 'Marks a hyperparameter inside the learner\'s param_set for tuning; $param_set$search_space() builds the search space.' },
      { q: 'Name six terminators.', a: 'evals (n_evals), run_time (secs), perf_reached (level), stagnation (iters, threshold), clock_time (stop_time), none; combine with combo.' },
      { q: 'Components of ti()?', a: 'task, learner, resampling, measure, search_space, terminator.' },
      { q: 'How do you get the best configuration and its score?', a: '<code>instance$result_learner_param_vals</code> and <code>instance$result_y</code> (also $result, $archive).' },
      { q: 'What does resolution mean?', a: 'Grid search only: number of equidistant values per (numeric) parameter.' },
      { q: 'Why is benchmarking a tuned learner on the tuning folds biased?', a: 'The same data selected ϑ and evaluated it → selection bias / overfitting to the folds (winner\'s curse); too optimistic.' },
      { q: 'Nested resampling — outer loop?', a: 'Model evaluation: estimates performance of the tuned learner on data never used for tuning.' },
      { q: 'Nested resampling — inner loop?', a: 'Model selection: within each outer training set, resampling to find the best configuration.' },
      { q: 'What is an AutoTuner?', a: 'A learner that tunes itself: $train() runs inner resampling + tuner, then refits best ϑ on all training data. Use in resample/benchmark for nested resampling.' },
      { q: 'vehicle results: tuned rpart vs AutoTuner?', a: 'Naively tuned 0.28 (optimistic) vs AutoTuner 0.3 (realistic); default rpart 0.34, SVM 0.23.' },
      { q: 'How to check robustness of tuned HPs?', a: '<code>resample(..., store_models = TRUE)</code> then <code>extract_inner_tuning_results(rr)</code>.' },
      { q: 'Grid search pros/cons?', a: 'Exhaustive, most accurate for few params, trivially parallel; curse of dimensionality (r^d), wastes budget.' },
      { q: 'Random search pros/cons?', a: 'Baseline, little info needed, extremely parallel; wastes budget on bad regions. Better than grid when few HPs matter.' },
      { q: 'Simulated annealing idea?', a: 'Temperature-controlled: hot = exploration, cold = exploitation; accept worse moves with exp(−Δ/T); T decreases.' },
      { q: 'CMA-ES idea?', a: '(μ+λ)-ES; mutation from N(μ, Σ) with self-adapting covariance matrix Σ; strong for continuous problems.' },
      { q: 'Which HPO families are in mlr3tuning (lecture)?', a: 'Baseline: grid, random. Stochastic: GenSA, CMA-ES. Model-based: irace, Hyperband.' },
      { q: 'Tutorial 07: which PipeOps fix NAs and factors?', a: 'po("imputemedian") / po("imputemean"), po("imputemode"), po("encode") (one-hot); wrap with as_learner().' },
      { q: 'Tutorial 07: names of SVM params in the robustify GraphLearner?', a: 'regr.svm.cost and regr.svm.gamma.' },
      { q: 'Cost of nested resampling?', a: '≈ K_outer × (n_evals × K_inner + 1) model fits.' }
    ],
    quiz: [
      { type: 'mc', q: 'Which of these is a hyperparameter of rpart?', options: ['The split variable at the root', 'cp', 'The predicted class in a leaf', 'The threshold of the first split'], answer: 1, explain: 'cp (complexity parameter) is set before training; splits, thresholds and leaf predictions are model parameters learned from data.', lens: { food: 'Oven temperature, not how the dough rises.', football: 'A scheme setting, not what players learn on the field.' , moto: 'Preload set in the pit, not the braking marker the rider finds on track.' } },
      { type: 'tf', q: 'HPO is a black-box optimization problem because we usually have no closed-form expression or gradient of the performance as a function of the configuration.', answer: true, explain: 'We can only evaluate c(ϑ) by training and resampling.' },
      { type: 'mc', q: 'What is optimized in HPO?', options: ['Training error', 'A resampled performance estimate of the configured learner', 'The number of features', 'The model parameters directly'], answer: 1, explain: 'The objective is the resampled (e.g. CV) performance; training error would favour overfitting settings.' },
      { type: 'multi', q: 'Select ALL valid paradox parameter constructors.', options: ['p_dbl', 'p_int', 'p_chr', 'p_fct', 'p_lgl', 'p_uty'], answer: [0, 1, 3, 4, 5], explain: 'The five constructors are p_dbl, p_int, p_fct, p_lgl, p_uty. p_chr does not exist.' },
      { type: 'mc', q: '<code>ps(C = p_dbl(0.1, 10))</code> with <code>generate_design_grid(…, 3L)</code> yields which C values?', options: ['0.1, 1, 10', '0.1, 5.05, 10', '-1, 0, 1', '0.1, 3.4, 6.7'], answer: 1, explain: 'Regular scale: equidistant → 0.1, (0.1+10)/2 = 5.05, 10.' },
      { type: 'mc', q: '<code>C = p_dbl(-1, 1, trafo = function(x) 10^x)</code>: what does generate_design_grid(…, 3L) print for C?', options: ['0.1, 1, 10', '-1, 0, 1', '0.1, 5.05, 10', '10, 1, 0.1'], answer: 1, explain: 'The design shows values before the transformation; $transpose() reveals 0.1, 1, 10.', lens: { food: 'The test card shows the dial position, not the grams.', football: 'The sheet lists the code number, not the actual rate.', moto: 'The setup sheet lists the dial position, not the value it converts to.' } },
      { type: 'num', q: 'Search space: C = p_dbl(-1,1, trafo 10^x), kernel = p_fct(c("polydot","rbfdot")), degree = p_int(1,3, depends = kernel=="polydot"). How many rows does generate_design_grid(…, 3) have?', answer: 12, tolerance: 0, explain: '3 C-values × (3 polydot degrees + 1 rbfdot row with degree NA) = 3 × 4 = 12.' },
      { type: 'num', q: 'Grid search with resolution 7 on cp = p_dbl(0.001, 0.5) and minsplit = p_int(1, 10), terminator n_evals = 50. After how many evaluations does it stop?', answer: 49, tolerance: 0, explain: '7 × 7 = 49 grid points < 50, so the grid is exhausted after 49 evaluations.', lens: { food: '7 oven temperatures × 7 bake times — then the test kitchen has nothing left to bake.', football: '7 blitz rates × 7 tempos — the chart is used up before the 50th series.', moto: '7 preload clicks × 7 sprockets — can the plan run out before the session limit does?' } },
      { type: 'num', q: 'Grid search with resolution 15 on cp = p_dbl(0.001, 0.5) and minsplit = p_int(1, 10), n_evals = 250. How many evaluations are performed?', answer: 150, tolerance: 0, explain: 'cp gets 15 values, but minsplit has only 10 distinct integers → 15 × 10 = 150 < 250.' },
      { type: 'num', q: 'Simulated annealing: a proposal is worse by Δ = 0.5, temperature T = 1. Acceptance probability exp(−Δ/T)? (2 decimals)', answer: 0.61, tolerance: 0.01, explain: 'exp(−0.5/1) = e^(−0.5) ≈ 0.61.', lens: { food: 'Morning cook: a slightly worse batch is still often kept.', football: 'First week of camp: experimental schemes get a fair chance.', moto: 'Friday morning: a 0.5 s slower setup is still worth a look.' } },
      { type: 'num', q: 'Same Δ = 0.5, but the system has cooled to T = 0.1. Acceptance probability? (2 significant digits)', answer: 0.0067, tolerance: 0.0002, /* 2dp exception: 0.0067 would round to 0.01 */ explain: 'exp(−0.5/0.1) = e^(−5) ≈ 0.0067 — cold SA almost never accepts worse moves.' },
      { type: 'num', q: 'Nested resampling: outer 5-fold CV, inner 3-fold CV, 50 configurations per tuning. How many model fits in total (incl. one refit per outer fold)?', answer: 755, tolerance: 0, explain: '5 × (50 × 3 + 1) = 5 × 151 = 755.', lens: { food: 'Every guest dinner: each candidate recipe gets every test tasting, then one final bake of the winner.', football: 'Every season: each candidate scheme plays every scrimmage, then one final install of the winner.', moto: 'Every race weekend: each candidate setup runs every practice session, then the winner is set up once more on the race bike.' } },
      { type: 'num', q: 'Grid search, 6 hyperparameters, resolution 10 each. How many configurations?', answer: 1000000, tolerance: 0, explain: '10^6 = 1,000,000 — the curse of dimensionality.' },
      { type: 'mc', q: 'In <code>auto_tuner(learner, resampling = rsmp("cv", folds = 3), …)</code>, the 3-fold CV is …', options: ['the outer loop', 'the inner loop', 'used only for the final refit', 'ignored when used in benchmark()'], answer: 1, explain: 'The AutoTuner\'s resampling is the inner loop for selecting ϑ; resample()/benchmark() provide the outer loop.', lens: { food: 'The smart oven\'s own internal test bakes.', football: 'The coordinator\'s private scrimmages.', moto: 'The semi-active suspension\'s internal test runs, not the inspector\'s ride.' } },
      { type: 'tf', q: 'On the vehicle data, the naively tuned rpart (0.28) is a realistic estimate, while the AutoTuner (0.3) is too pessimistic.', answer: false, explain: 'Reverse: the naive one used the same folds for tuning and testing → optimistic; the AutoTuner (nested) is more realistic.', lens: { food: 'Judged by the same tasters who picked the recipe.', football: 'Graded on the same film used to pick the scheme.', moto: 'The lucky practice lap quoted as race pace.' } },
      { type: 'mc', q: 'Which statement about nested resampling is correct?', options: ['The outer test fold is used to choose ϑ', 'The inner loop runs on the whole data set', 'The inner loop runs only on the outer training part; the outer test fold evaluates the chosen configuration', 'Every outer fold must choose the same ϑ*'], answer: 2, explain: 'Inner = model selection inside outer-train; outer test = untouched evaluation. ϑ* may differ across folds.', lens: { food: 'Guests in the blind tasting never ate test batches.', football: 'Regular-season games never used for choosing the scheme.' , moto: 'The race never influenced the setup chosen in practice.' } },
      { type: 'multi', q: 'Select ALL valid terminators.', options: ['trm("evals", n_evals = 10)', 'trm("run_time", secs = 20)', 'trm("perf_reached", level = 0.3)', 'trm("resolution", n = 7)', 'trm("stagnation", iters = 10, threshold = 0)', 'trm("none")'], answer: [0, 1, 2, 4, 5], explain: 'resolution is a grid-search tuner argument, not a terminator. Also: clock_time, combo.' },
      { type: 'mc', q: 'Which tuner on the slides concentrated its evaluations efficiently around the promising region?', options: ['Grid search', 'Random search', 'GenSA', 'CMA-ES'], answer: 3, explain: 'CMA-ES moved efficiently towards the promising region (best CE 0.27). GenSA was random with a tendency towards small cp.' },
      { type: 'mc', q: 'Why must minsplit be redefined as p_dbl(1, 10, trafo = function(x) as.integer(round(x))) for GenSA?', options: ['GenSA cannot handle bounds', 'mlr3\'s GenSA implementation requires numeric parameters', 'rpart requires doubles', 'To apply a log scale'], answer: 1, explain: 'The slide: GenSA in mlr3tuning requires numeric parameters; the trafo converts back to integer.' },
      { type: 'tf', q: 'Random search can outperform grid search with the same budget when only a few hyperparameters strongly influence performance.', answer: true, explain: 'A k×k grid tests only k values of the important parameter; k² random points test k² distinct values (Bergstra & Bengio).', lens: { food: 'If only oven temperature matters, 16 random batches test 16 temperatures.', football: 'If only blitz rate matters, 16 random plans test 16 blitz rates.', moto: 'If only preload matters, 16 random setups try 16 preloads; a 4×4 grid only 4.' } },
      { type: 'mc', q: 'What is required to inspect the inner tuning results after resample()?', options: ['store_backends = TRUE', 'store_models = TRUE', 'instantiate the resampling', 'trm("none")'], answer: 1, explain: 'resample(task, auto.rpart, rsmp.cv, store_models = TRUE), then extract_inner_tuning_results(rr).' },
      { type: 'mc', q: 'extract_inner_tuning_results on vehicle gave cp = 0.001 in all folds and minsplit = 4, 4, 10, 4, 6. Conclusion?', options: ['Both choices are robust', 'cp is a reliable choice; ideal minsplit remains unclear', 'minsplit is reliable, cp unclear', 'Tuning failed'], answer: 1, explain: 'Exactly the slide\'s interpretation.' },
      { type: 'order', q: 'Put the steps of a manual tuning run in order.', items: ['Define the search space with ps() (or to_tune())', 'Choose a terminator with trm()', 'Build the tuning instance with ti()', 'Run tnr(...)$optimize(instance)', 'Read instance$result_learner_param_vals and assign them to the learner'], explain: 'Search space + terminator feed the instance; the tuner optimizes it; then the result is assigned.' },
      { type: 'order', q: 'Order one outer iteration of nested resampling.', items: ['Split data into outer train and outer test', 'Run inner resampling on outer train for each candidate ϑ', 'Select ϑ* with the best mean inner score', 'Refit learner with ϑ* on the whole outer train', 'Evaluate on the outer test fold'], explain: 'Outer test is only touched in the last step.' },
      { type: 'mc', q: 'Tutorial 07 Ex. 2: why does the search space use regr.svm.cost instead of cost?', options: ['Typo in the solution', 'Inside a GraphLearner parameter ids are prefixed with the PipeOp id', 'SVM regression renames cost', 'logscale requires prefixes'], answer: 1, explain: 'GraphLearner param ids are <pipeop_id>.<param>, here regr.svm.cost.' },
      { type: 'multi', q: 'Tutorial 07 Ex. 1: which preprocessing steps were needed for classif.svm on penguins?', options: ['po("imputemedian")', 'po("imputemode")', 'po("encode")', 'po("scale") is mandatory', 'po("pca")'], answer: [0, 1, 2], explain: 'SVM cannot handle NAs (impute) or factors (one-hot encode).' },
      { type: 'mc', q: 'Simulated annealing at high temperature mainly does …', options: ['exploitation', 'exploration', 'gradient descent', 'grid enumeration'], answer: 1, explain: 'Heating: particles move faster/further → exploration; cooling → exploitation.' },
      { type: 'tf', q: 'CMA-ES adapts the covariance matrix Σ of its Gaussian mutation distribution in each iteration.', answer: true, explain: 'That is the "covariance matrix adaptation" — it learns the landscape\'s scaling and correlations.' },
      { type: 'mc', q: 'What does <code>trm("none")</code> imply?', options: ['Tuning never starts', 'No termination criterion — only sensible if the number of HPO experiments is fixed (e.g. full grid)', 'Stops after one evaluation', 'Stops on stagnation'], answer: 1, explain: 'Slide: should only be used if the number of HPO experiments is fixed.', lens: { food: 'No closing time — fine only if exactly 12 batches are planned.', football: 'No deadline — fine only if the chart has a fixed number of plays.', moto: 'No chequered flag — fine only if the plan has a fixed number of setups.' } },
      /* ---------- v7 visual questions: R code, figures, slide recreations ---------- */
      {
        type: 'num',
        code: `search_space = ps(
  cp       = p_dbl(lower = 0.001, upper = 0.5),
  minsplit = p_int(lower = 1, upper = 10)
)
instance = ti(
  task = task, learner = lrn("classif.rpart"),
  resampling = rsmp("cv", folds = 5L), measure = msr("classif.ce"),
  search_space = search_space,
  terminator = trm("evals", n_evals = 100)
)
tnr("grid_search", resolution = 12L)$optimize(instance)`,
        q: 'How many configurations does this tuning run evaluate before it stops? (count)',
        answer: 100, tolerance: 0,
        explain: 'The grid has 12 cp values × min(12, 10) = 10 distinct minsplit integers = <b>120</b> points. That is more than n_evals = 100, so this time the <em>terminator</em> stops the run after 100 evaluations (the grid is evaluated in random order, so 20 random grid points are never tried). Compare the slide: resolution 7 → 49 points < 50 (grid exhausted first); resolution 15 → 150 points < 250. Each evaluation is itself a 5-fold CV, i.e. 500 model fits.',
        lens: { food: '120 planned test bakes, but the kitchen closes after 100 — the last 20 cards stay in the box.', football: '120 plays on the call sheet, but the clock allows only 100 snaps.', moto: '120 setups on the plan sheet, but the session ends after 100 runs.' }
      },
      {
        type: 'mc',
        code: `search_space = ps(
  gamma = p_dbl(lower = -2, upper = 2, trafo = function(x) 2^x)
)
generate_design_grid(search_space, 5L)`,
        output: `<Design> with 5 rows:
   gamma
1:    -2
2:    -1
3:     0
4:     1
5:     2`,
        q: 'Which gamma values does the learner actually receive when these 5 design points are evaluated?',
        options: ['-2, -1, 0, 1, 2', '0.01, 0.1, 1, 10, 100', '0.25, 0.5, 1, 2, 4', '0.14, 0.37, 1, 2.72, 7.39'],
        answer: 2,
        explain: 'The design prints values <em>before</em> the transformation (as on the slide with 10^x). The trafo 2^x maps −2, −1, 0, 1, 2 to 0.25, 0.5, 1, 2, 4 — that is what the learner gets (reveal it with <code>$transpose()</code>). 0.01…100 would be 10^x, 0.14…7.39 would be exp(x).'
      },
      {
        type: 'mc',
        code: `learner = lrn("classif.rpart",
  cp       = to_tune(1e-3, 0.5, logscale = TRUE),
  minsplit = to_tune(1, 10)
)
learner$param_set$search_space()`,
        output: `<ParamSet(2)>
         id    class     lower      upper nlevels
     <char>   <char>     <num>      <num>   <num>
1:       cp ParamDbl -6.907755 -0.6931472     Inf
2: minsplit ParamInt  1.000000 10.0000000      10
Trafo is set.`,
        q: 'Why does the search space show negative bounds (≈ −6.91 and −0.69) for cp? (Print-out shortened: real paradox output also lists default/levels columns.)',
        options: ['to_tune() rejects cp values below 1 and flips their sign', 'rpart stores cp internally as a negative penalty', 'The bounds are log10(cp), and the learner receives 10^x', 'With logscale = TRUE the tuner searches log(cp) uniformly between log(0.001) and log(0.5); the trafo exp() converts back before rpart sees cp'],
        answer: 3,
        explain: 'logscale = TRUE uses the natural log: log(0.001) ≈ −6.91 and log(0.5) ≈ −0.69. The tuner works on that scale, and the automatically added trafo exp() (hence "Trafo is set.") turns every sample back into a cp in [0.001, 0.5]. to_tune() inside lrn() is the short form of passing ps(cp = p_dbl(1e-3, 0.5, logscale = TRUE), minsplit = p_int(1, 10)) to ti().'
      },
      {
        type: 'num',
        code: `search_space = ps(cp = p_dbl(0.001, 0.5), minsplit = p_int(1, 10))

auto.rpart = auto_tuner(
  learner      = lrn("classif.rpart", id = "auto rpart"),
  resampling   = rsmp("cv", folds = 3L),
  measure      = msr("classif.ce"),
  search_space = search_space,
  terminator   = trm("evals", n_evals = 50),
  tuner        = tnr("grid_search", resolution = 7L)
)
rr = resample(task, auto.rpart, rsmp("cv", folds = 5L), store_models = TRUE)`,
        q: 'How many times is rpart trained in total by <code>resample()</code> here (all inner fits plus one refit per outer fold)? (count)',
        answer: 740, tolerance: 0,
        explain: 'Trap: the grid has only 7 × 7 = 49 points (< n_evals = 50), so each tuning run evaluates 49 configurations. Per outer fold: 49 configurations × 3 inner folds + 1 refit of ϑ* on the whole outer-train part = 148. Five outer folds: 5 × 148 = <b>740</b> fits.',
        lens: { food: 'Five guest dinners; before each, 49 recipes × 3 test tastings plus one final bake of the winner.', football: 'Five games; before each, 49 schemes × 3 scrimmages plus one final install of the winner.', moto: 'Five races; before each, 49 setups × 3 practice sessions plus one final build of the winning setup.' }
      },
      {
        type: 'mc',
        code: `tnr("grid_search", resolution = 7L)$optimize(instance)
as.data.table(instance$archive)[, .(cp, minsplit, classif.ce)]`,
        output: `          cp minsplit classif.ce
       <num>    <int>      <num>
1: 0.2505000        7  0.3912574
2: 0.0010000        2  0.2848381
3: 0.0841667        4  0.3357310
4: 0.0010000        8  0.2967742
5: 0.1673333        1  0.3912574
6: 0.0841667       10  0.3357310`,
        q: 'Suppose these six rows were the whole archive. What do <code>instance$result_y</code> and <code>instance$result_learner_param_vals</code> report?',
        options: ['classif.ce ≈ 0.28 with cp = 0.001, minsplit = 2 (row 2)', 'classif.ce ≈ 0.39 with cp ≈ 0.25, minsplit = 7 (row 1, the first evaluation)', 'classif.ce ≈ 0.3 with cp = 0.001, minsplit = 8 (row 4, the latest cp = 0.001 row)', 'The mean classif.ce of all six rows (≈ 0.34) with the averaged hyperparameters'],
        answer: 0,
        explain: 'classif.ce is minimized, so the result is the archive row with the lowest score: row 2 (cp = 0.001, minsplit = 2, ce 0.2848381 — exactly the slide\'s grid-search result). <code>$archive</code> logs every evaluation; <code>$result…</code> only reports the best one (result_learner_param_vals additionally lists the fixed xval = 0). Remember: this selected minimum is optimistic.'
      },
      {
        type: 'multi',
        figure: qfGridRandom,
        figureCaption: 'Same budget (16 evaluations) and same loss landscape; only the x-axis hyperparameter really matters.',
        q: 'Select ALL statements that match the picture.',
        options: ['Panel A was produced by tnr("random_search")', 'Panel B corresponds to tnr("grid_search", resolution = 4)', 'Panel B tests 16 distinct values of the important x-axis hyperparameter', 'Panel A tests 16 distinct values of the important x-axis hyperparameter', 'Re-running Panel B\'s tuner with another seed would move its points'],
        answer: [0, 1, 3],
        explain: 'A is an irregular uniform scatter (random search): its 16 ticks on the strip are 16 different x-values. B is a 4 × 4 lattice (grid search, resolution 4): only 4 distinct x-values, each re-tested with 4 irrelevant y-values. A grid is deterministic — another seed only changes the evaluation order, not the points. This is the Bergstra &amp; Bengio argument for random search when few hyperparameters matter.',
        lens: { food: 'Panel B bakes 4 oven temperatures four times each at different rack heights; Panel A tries 16 temperatures.', football: 'Panel B scouts only 4 blitz rates (each with 4 jersey colors); Panel A tests 16 blitz rates.', moto: 'Panel B tries 4 preload settings with 4 mirror angles each; Panel A tries 16 preloads.' }
      },
      {
        type: 'mc',
        figure: qfArchive,
        figureCaption: 'Each dot is one row of instance$archive (rpart on the vehicle task, measure classif.ce). Four rows are labelled.',
        q: 'Which labelled configuration does <code>instance$result_learner_param_vals</code> return?',
        options: ['A (cp = 0.25, minsplit = 7)', 'B (cp = 0.0015, minsplit = 2)', 'C (cp = 0.0047, minsplit = 4)', 'D (cp = 0.05, minsplit = 9)'],
        answer: 2,
        explain: 'classif.ce is to be minimized, so the result is the lowest dot in the whole archive: C (ce ≈ 0.28). Being far left (small cp) is a good sign on this task, but B is higher (≈ 0.31), so "smallest cp" is not the rule — the lowest measured score is. The best-looking point is also the most optimistic one (winner\'s curse).'
      },
      {
        type: 'mc',
        figure: qfNested,
        figureCaption: 'Two nested resampling loops, one iteration of the upper loop shown.',
        q: 'Which part of the diagram selects the hyperparameter configuration ϑ* that is then refit and evaluated?',
        options: ['Loop ①: ϑ* is the configuration with the best score on the grey test fold', 'Both loops vote and the average ϑ is used', 'Neither: ϑ* is the configuration with the lowest training error on all data', 'Loop ②: it resamples only the training part of the current ① iteration and picks the ϑ with the best mean validation score'],
        answer: 3,
        explain: 'Loop ② is the <b>inner</b> loop (inside the outer-train part): every candidate ϑ is fitted/validated on all inner folds and ϑ* is the best mean. ϑ* is refit on the whole outer-train part, and only then does Loop ① (the <b>outer</b> loop) score it on its test fold. If the outer test fold chose ϑ*, the reported score would be optimistic again. In mlr3: the AutoTuner\'s resampling = ②, resample()/benchmark() = ①.',
        lens: { food: 'Test-kitchen tastings choose the recipe; the blind guest tasting only grades it.', football: 'Scrimmages pick the scheme; regular-season games only grade it.', moto: 'Practice sessions pick the setup; the race only times it.' }
      },
      {
        type: 'mc',
        figure: qfSAAccept,
        figureCaption: 'Simulated annealing: probability of accepting a worse proposal, exp(−Δ/T), for three temperatures T ∈ {0.2, 0.5, 2}.',
        q: 'Which curve belongs to the hottest temperature, T = 2?',
        options: ['Curve A', 'Curve B', 'Curve C', 'None — T does not change the acceptance probability'],
        answer: 1,
        explain: 'A larger T makes −Δ/T closer to 0, so exp(−Δ/T) stays high: the flattest, highest curve is the hottest one (B). At Δ = 1: T = 2 → e^(−0.5) ≈ 0.61, T = 0.5 → e^(−2) ≈ 0.14, T = 0.2 → e^(−5) ≈ 0.0067 (2 significant digits). Hot = exploration (worse moves often accepted), cold = exploitation; GenSA lowers T over time.',
        lens: { food: 'A relaxed morning chef still keeps a slightly worse batch; by dinner service only improvements make it.', football: 'Early in camp the coach lets a worse scheme get reps; by the playoffs only proven improvements are called.', moto: 'On Friday practice a slower setup still gets laps; on race day only faster changes survive.' }
      },
      {
        type: 'tf',
        figure: qfLogSamples,
        figureCaption: 'Where 40 sampled values of cost landed (top) and how many fell into each order of magnitude (bottom).',
        q: 'These 40 values were sampled by random search from <code>p_dbl(1e-5, 1e5)</code> on the regular (linear) scale.',
        answer: false,
        explain: 'On a linear scale about 90% of the values would fall into the top decade 1e4–1e5 (that decade is 90% of the interval length), and values below 1 would practically never appear. Here every decade gets roughly the same share (≈ 10%), which is the signature of <code>p_dbl(1e-5, 1e5, logscale = TRUE)</code> (or a trafo like 10^x on [−5, 5]), as in Tutorial 07 Ex. 2(d).'
      },
      {
        type: 'mc',
        slide: {
          ref: 'MDA_08 p. 32',
          title: 'AutoTuner (3/4): benchmark on the vehicle task',
          html: '<p>The performance of the AutoTuner is likely more realistic.</p>' +
            '<p><code>bmr3 = benchmark(benchmark_grid(task, list(lrn.rpart, lrn.svm, lrn.rpart.tuned, auto.rpart), rsmp.cv))</code></p>' +
            '<table><thead><tr><th>learner_id</th><th>iters</th><th>classif.ce</th></tr></thead><tbody>' +
            '<tr><td>classif.rpart</td><td>5</td><td>0.34</td></tr>' +
            '<tr><td>classif.svm</td><td>5</td><td>0.23</td></tr>' +
            '<tr><td>tuned classif.rpart</td><td>5</td><td>0.28</td></tr>' +
            '<tr><td>auto rpart.tuned</td><td>5</td><td>0.3</td></tr></tbody></table>' +
            '<ul><li><i>tuned classif.rpart</i>: ϑ* = instance$result_learner_param_vals, found by tuning on the same 5 CV folds, then benchmarked on them.</li>' +
            '<li><i>auto rpart.tuned</i>: AutoTuner with inner 3-fold CV, grid resolution 7, n_evals = 50.</li></ul>'
        },
        q: 'Which number should you report as the expected error of a tuned decision tree on new vehicle data, and why?',
        options: ['0.28 — tuning found the best configuration, so its score is the true error', '0.3 — the AutoTuner tunes inside each outer training set (nested resampling), so the outer test folds never influenced the choice of ϑ', '0.23 — the SVM\'s score is the best achievable for any tuned learner', '0.34 — only untuned defaults give an honest estimate'],
        answer: 1,
        explain: 'The 0.28 learner had its configuration chosen on the very folds it is then tested on ("same data for tuning and testing" — slide p. 26), so it is optimistically biased. The AutoTuner repeats tuning inside every outer fold, so 0.3 is the realistic (nested) estimate. It is still better than the default rpart (0.34) but behind the SVM (0.23).',
        lens: { food: 'Don\'t quote the rating from the tasters who picked the recipe; quote the blind guests.', football: 'Don\'t grade the scheme on the film you used to design it; grade it on new games.', moto: 'Don\'t quote the lucky qualifying lap from the session you set the bike up in; quote the race pace.' }
      },
      {
        type: 'multi',
        slide: {
          ref: 'Tutorial 07',
          title: 'Exercise 2 (d): AutoTuner for the SVM on tsk("moneyball")',
          html: '<p>Define an AutoTuner with the SVM learner (the <code>ppl("robustify")</code> GraphLearner from (b)), optimizing its <b>cost</b> and <b>gamma</b> parameters.</p>' +
            '<ul><li>Both parameters in the range 10<sup>−5</sup> to 10<sup>5</sup> with a log-transformation.</li>' +
            '<li>Inner resampling: <b>holdout</b>.</li><li>Measure: <b>root mean squared error</b>.</li>' +
            '<li>Tuner: <b>CMA-ES</b>; terminate after <b>100 evaluations</b>.</li></ul>' +
            '<p>Hint: look up the learner\'s <code>$param_set</code> for the exact parameter names. Is there a compact way to apply the log-transformation while defining the parameters, without a trafo?</p>'
        },
        q: 'Select ALL building blocks that the solution of this exercise uses.',
        options: ['rsmp("holdout") as the AutoTuner\'s resampling', 'rsmp("cv", folds = 3) as the AutoTuner\'s resampling', 'msr("regr.rmse")', 'msr("regr.mse") (the default measure of the benchmark in (c))', 'tnr("cmaes") with trm("evals", n_evals = 100)', 'tnr("grid_search", resolution = 100)', 'regr.svm.cost = p_dbl(1e-5, 1e5, logscale = TRUE) and the same for regr.svm.gamma'],
        answer: [0, 2, 4, 6],
        explain: 'Solution: <code>search_space = ps(regr.svm.cost = p_dbl(1e-5, 1e5, logscale = TRUE), regr.svm.gamma = p_dbl(1e-5, 1e5, logscale = TRUE))</code>, <code>rsmp("holdout")</code>, <code>msr("regr.rmse")</code>, <code>tnr("cmaes")</code>, <code>trm("evals", n_evals = 100)</code>, passed to <code>AutoTuner$new(…)</code>. logscale = TRUE is the compact log-transformation; the <code>regr.svm.</code> prefix is needed because the SVM sits inside a GraphLearner. regr.mse was only the default of the plain benchmark.'
      }
    ],
    glossary: [
      { term: 'Hyperparameter', def: 'Setting of the learning algorithm fixed before training (e.g. cp, minsplit, cost, gamma).' },
      { term: 'Model parameter', def: 'Quantity estimated from data during training (e.g. tree splits, SVM weights).' },
      { term: 'Configuration ϑ', def: 'One concrete assignment of values to all tuned hyperparameters (often written λ).' },
      { term: 'Search space Λ', def: 'Set of allowed configurations; built with ps() or to_tune() (paradox ParamSet).' },
      { term: 'HPO', def: 'Hyperparameter optimization: black-box minimization of the resampled error c(ϑ) over Λ.' },
      { term: 'ParamSet / ps()', def: 'paradox object describing parameters; ps(...) = ParamSet$new(...).' },
      { term: 'trafo', def: 'Function applied to a sampled value before it is passed to the learner (e.g. 10^x).' },
      { term: 'logscale', def: 'Argument of p_dbl/p_int: search uniformly on log scale, exp() back-transform.' },
      { term: 'depends', def: 'Declares that a parameter only exists for certain values of another (NA otherwise).' },
      { term: 'to_tune()', def: 'Marks a hyperparameter value in a learner as "to be tuned" with given range.' },
      { term: 'Terminator (trm)', def: 'Stopping criterion of the tuning run (evals, run_time, perf_reached, stagnation, clock_time, none, combo).' },
      { term: 'Tuner (tnr)', def: 'Optimization method: grid_search, random_search, gensa, cmaes, irace, hyperband …' },
      { term: 'Tuning instance (ti)', def: 'Object bundling task, learner, resampling, measure, search space, terminator; stores archive and result.' },
      { term: 'Archive', def: 'Log of all evaluated configurations with scores ($archive).' },
      { term: 'Nested resampling', def: 'Outer resampling for performance estimation, inner resampling (within outer-train) for tuning.' },
      { term: 'AutoTuner', def: 'Learner that tunes itself on its training data (inner resampling) and refits the best configuration.' },
      { term: 'Optimistic bias / winner\'s curse', def: 'The best tuning score overestimates true performance because selection favours lucky estimates.' },
      { term: 'Grid search', def: 'Exhaustive evaluation of a lattice of configurations with given resolution.' },
      { term: 'Random search', def: 'Uniformly random configurations; baseline, easily parallelized.' },
      { term: 'Simulated annealing (GenSA)', def: 'Stochastic search accepting worse moves with prob. exp(−Δ/T) while temperature T decreases.' },
      { term: 'CMA-ES', def: 'Evolution strategy with self-adapting multivariate Gaussian mutation N(μ, Σ).' },
      { term: 'GraphLearner', def: 'mlr3pipelines graph (e.g. imputation %>>% learner) wrapped via as_learner() into a learner.' }
    ]
  });
})();
