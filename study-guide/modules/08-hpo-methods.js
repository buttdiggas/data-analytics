/* Module 08 — Advanced HPO: Bayesian optimization, multifidelity (SH / Hyperband) and irace.
   Sources: MDA_09-HPO_Methods (lecture), Tutorial 08 (HPO II; no official solutions -> suggested solutions). */
(function () {
  'use strict';

  /* ---------------- small numeric helpers (all local) ---------------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function erf(x) { // Abramowitz-Stegun 7.1.26
    const s = x < 0 ? -1 : 1; x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return s * y;
  }
  const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
  const phi = z => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

  /* Gaussian process with RBF kernel k(x,x') = exp(-(x-x')^2 / (2 l^2)) on standardized y. */
  function gpFit(X, Y, ell) {
    const n = X.length, m = Y.reduce((a, b) => a + b, 0) / n;
    let sd = Math.sqrt(Y.reduce((a, b) => a + (b - m) * (b - m), 0) / Math.max(1, n - 1)); if (!(sd > 1e-9)) sd = 1;
    const y = Y.map(v => (v - m) / sd);
    const k = (a, b) => Math.exp(-((a - b) * (a - b)) / (2 * ell * ell));
    const K = X.map((a, i) => X.map((b, j) => k(a, b) + (i === j ? 1e-6 : 0)));
    const L = K.map(r => r.map(() => 0));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
      let s = K[i][j]; for (let p = 0; p < j; p++) s -= L[i][p] * L[j][p];
      L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j];
    }
    const fwd = b => { const z = []; for (let i = 0; i < n; i++) { let s = b[i]; for (let p = 0; p < i; p++) s -= L[i][p] * z[p]; z.push(s / L[i][i]); } return z; };
    const bwd = b => { const z = new Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let p = i + 1; p < n; p++) s -= L[p][i] * z[p]; z[i] = s / L[i][i]; } return z; };
    const alpha = bwd(fwd(y));
    return function predict(x) {
      const ks = X.map(a => k(a, x));
      const mu = ks.reduce((a, v, i) => a + v * alpha[i], 0);
      const v = fwd(ks);
      const vr = Math.max(1 - v.reduce((a, b) => a + b * b, 0), 1e-12);
      return { mu: mu * sd + m, sd: Math.sqrt(vr) * sd };
    };
  }
  const objective = x => 0.55 * Math.sin(11 * x) + 0.3 * Math.cos(23 * x + 0.5) + 2.2 * (x - 0.55) * (x - 0.55);
  const GRID = Array.from({ length: 241 }, (_, i) => i / 240);

  function acquisition(pred, fmin, kind, kappa) {
    return pred.map(p => {
      if (kind === 'lcb') return -(p.mu - kappa * p.sd); // maximize -LCB  <=> minimize LCB
      const z = (fmin - p.mu) / p.sd;
      return (fmin - p.mu) * Phi(z) + p.sd * phi(z);
    });
  }
  function argmax(a) { let b = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; }

  /* common axes helper */
  function frame(s, x0, x1, y0, y1, opts) {
    s.appendChild(SG.svg('line', { x1: x0, x2: x1, y1: y1, y2: y1, stroke: 'var(--grid)' }));
    s.appendChild(SG.svg('line', { x1: x0, x2: x0, y1: y0, y2: y1, stroke: 'var(--grid)' }));
    if (opts && opts.title) s.appendChild(SG.svg('text', { x: x0 + 4, y: y0 + 13, 'font-size': 12, fill: 'var(--muted)' }, opts.title));
  }
  const txt = (s, x, y, t, a) => s.appendChild(SG.svg('text', Object.assign({ x, y, 'font-size': 12, fill: 'var(--ink)' }, a || {}), t));
  const lensWord = (food, foot, plain) => { const l = SG.lens(); return l === 'food' ? food : l === 'football' ? foot : plain; };

  /* ---------------- VIZ 1: Bayesian optimization loop ---------------- */
  function mountBO(el) {
    let X = [0.08, 0.47, 0.92], Y = X.map(objective);
    let kind = 'ei', kappa = 2, showTrue = true, iter = 0;
    const info = SG.h('div', { class: 'note' });
    let last = null;
    const compute = () => {
      const pr = gpFit(X, Y, 0.09); const pred = GRID.map(pr);
      const fmin = Math.min(...Y); const a = acquisition(pred, fmin, kind, kappa); const bi = argmax(a);
      return { pred, a, bi, fmin };
    };
    const f = SG.fig(el, (s, W, H) => {
      const st = compute(); last = st;
      const m = { l: W < 520 ? 10 : 36, r: 10, t: 8 }; const H1 = H * 0.64, H2top = H1 + 22, Hb = H - 20;
      const xs = SG.scale([0, 1], [m.l, W - m.r]);
      const allY = GRID.map(objective).concat(st.pred.map(p => p.mu + 2 * p.sd), st.pred.map(p => p.mu - 2 * p.sd));
      const ys = SG.scale([Math.min(...allY), Math.max(...allY)], [H1, m.t + 4]);
      frame(s, m.l, W - m.r, m.t, H1, { title: lensWord('dish score (loss, lower = better)', 'defense yards allowed model (lower = better)', 'loss  f(λ)') });
      const band = st.pred.map((p, i) => `${xs(GRID[i])},${ys(p.mu + 2 * p.sd)}`).concat(st.pred.slice().reverse().map((p, i) => `${xs(GRID[GRID.length - 1 - i])},${ys(p.mu - 2 * p.sd)}`));
      s.appendChild(SG.svg('polygon', { points: band.join(' '), fill: 'var(--c1)', 'fill-opacity': 0.22, stroke: 'none' }));
      s.appendChild(SG.svg('polyline', { points: st.pred.map((p, i) => `${xs(GRID[i])},${ys(p.mu)}`).join(' '), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2 }));
      if (showTrue) s.appendChild(SG.svg('polyline', { points: GRID.map(x => `${xs(x)},${ys(objective(x))}`).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-dasharray': '4 3', 'stroke-width': 1.2 }));
      if (kind === 'lcb') s.appendChild(SG.svg('polyline', { points: st.pred.map((p, i) => `${xs(GRID[i])},${ys(p.mu - kappa * p.sd)}`).join(' '), fill: 'none', stroke: 'var(--c3)', 'stroke-dasharray': '2 2' }));
      const xn = GRID[st.bi];
      s.appendChild(SG.svg('line', { x1: xs(xn), x2: xs(xn), y1: m.t, y2: Hb, stroke: 'var(--accent)', 'stroke-dasharray': '3 3' }));
      X.forEach((x, i) => s.appendChild(SG.svg('circle', { cx: xs(x), cy: ys(Y[i]), r: i >= 3 && i === X.length - 1 ? 5.5 : 4.5, fill: i >= 3 && i === X.length - 1 ? 'var(--bad)' : 'var(--ink)' })));
      // acquisition panel
      const amin = Math.min(...st.a), amax = Math.max(...st.a);
      const ya = SG.scale([amin, amax === amin ? amin + 1 : amax], [Hb, H2top]);
      frame(s, m.l, W - m.r, H2top - 4, Hb, { title: kind === 'ei' ? 'acquisition: EI(λ)  (maximize)' : 'acquisition: −LCB(λ) = −(μ − κσ)  (maximize)' });
      const ap = st.a.map((v, i) => `${xs(GRID[i])},${ya(v)}`);
      s.appendChild(SG.svg('polygon', { points: [`${xs(0)},${Hb}`].concat(ap, [`${xs(1)},${Hb}`]).join(' '), fill: 'var(--c2)', 'fill-opacity': 0.35, stroke: 'var(--c2)' }));
      txt(s, xs(xn) - 5, ya(st.a[st.bi]) + 4, '×', { 'font-size': 14, fill: 'var(--bad)' });
      txt(s, m.l + 4, H - 4, W < 520 ? '0' : 'λ = 0', { fill: 'var(--muted)' });
      txt(s, W - m.r - 30, H - 4, W < 520 ? '1' : 'λ = 1', { fill: 'var(--muted)' });
      const best = X[Y.indexOf(st.fmin)];
      // 2dp exception: GP σ shrink towards 0 near evaluated points → SG.sig keeps 2 significant digits
      info.innerHTML = `<b>Iteration ${iter}</b> · ${X.length} evaluations · best so far f<sub>min</sub> = ${SG.fmt(st.fmin)} at λ = ${SG.fmt(best)} · next proposal λ* = <b>${SG.fmt(xn)}</b> (μ = ${SG.fmt(st.pred[st.bi].mu)}, σ = ${SG.sig(st.pred[st.bi].sd)}). True global minimum of the hidden function ≈ ${SG.fmt(Math.min(...GRID.map(objective)))}.`;
    }, { height: 380, label: 'Bayesian optimization with a Gaussian process surrogate' });
    const kap = SG.slider({ label: 'κ (LCB only)', min: 0, max: 5, step: 0.1, value: kappa, format: v => v.toFixed(1), onInput: v => { kappa = v; f.redraw(); } });
    el.appendChild(SG.controls(
      SG.select({ label: 'Acquisition', value: 'ei', options: [{ value: 'ei', label: 'Expected Improvement' }, { value: 'lcb', label: 'Lower Confidence Bound' }], onChange: v => { kind = v; f.redraw(); } }),
      kap,
      SG.button('Next evaluation', () => { if (!last) return; const x = GRID[last.bi]; X = X.concat([x]); Y = Y.concat([objective(x)]); iter++; f.redraw(); }, { kind: 'primary' }),
      SG.button('Toggle true f', () => { showTrue = !showTrue; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Reset', () => { X = [0.08, 0.47, 0.92]; Y = X.map(objective); iter = 0; f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------------- VIZ 5: exploration vs exploitation ---------------- */
  function mountExplore(el) {
    const X = [0.04, 0.12, 0.2, 0.28, 0.36], Y = X.map(objective);
    let kappa = 0;
    const info = SG.h('div', { class: 'note' });
    const pr = gpFit(X, Y, 0.09); const pred = GRID.map(pr);
    const f = SG.fig(el, (s, W, H) => {
      const m = { l: W < 520 ? 8 : 30, r: 10, t: 10, b: 24 };
      const xs = SG.scale([0, 1], [m.l, W - m.r]);
      const lc = pred.map(p => p.mu - kappa * p.sd);
      const allY = pred.map(p => p.mu + 2 * p.sd).concat(lc, pred.map(p => p.mu - 2 * p.sd));
      const ys = SG.scale([Math.min(...allY), Math.max(...allY)], [H - m.b, m.t]);
      frame(s, m.l, W - m.r, m.t, H - m.b, { title: 'surrogate μ ± 2σ and LCB = μ − κσ' });
      const band = pred.map((p, i) => `${xs(GRID[i])},${ys(p.mu + 2 * p.sd)}`).concat(pred.slice().reverse().map((p, i) => `${xs(GRID[GRID.length - 1 - i])},${ys(p.mu - 2 * p.sd)}`));
      s.appendChild(SG.svg('polygon', { points: band.join(' '), fill: 'var(--c1)', 'fill-opacity': 0.2 }));
      s.appendChild(SG.svg('polyline', { points: pred.map((p, i) => `${xs(GRID[i])},${ys(p.mu)}`).join(' '), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2 }));
      s.appendChild(SG.svg('polyline', { points: lc.map((v, i) => `${xs(GRID[i])},${ys(v)}`).join(' '), fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2, 'stroke-dasharray': '5 3' }));
      X.forEach((x, i) => s.appendChild(SG.svg('circle', { cx: xs(x), cy: ys(Y[i]), r: 4.5, fill: 'var(--ink)' })));
      let bi = 0; lc.forEach((v, i) => { if (v < lc[bi]) bi = i; });
      const xn = GRID[bi];
      s.appendChild(SG.svg('line', { x1: xs(xn), x2: xs(xn), y1: m.t, y2: H - m.b, stroke: 'var(--accent)', 'stroke-width': 2 }));
      s.appendChild(SG.svg('circle', { cx: xs(xn), cy: ys(lc[bi]), r: 6, fill: 'var(--accent)' }));
      txt(s, clamp(xs(xn) + 6, 0, W - 120), m.t + 28, 'next sample', { fill: 'var(--accent)' });
      const mode = xn <= 0.4 ? 'EXPLOITATION — it stays near the best evaluated points (low mean wins).' : 'EXPLORATION — it jumps into the unexplored region where σ is large.';
      // 2dp exception: GP σ shrink towards 0 near evaluated points → SG.sig keeps 2 significant digits
      info.innerHTML = `κ = ${kappa.toFixed(1)} → next λ = <b>${SG.fmt(xn)}</b> (μ = ${SG.fmt(pred[bi].mu)}, σ = ${SG.sig(pred[bi].sd)}): <b>${mode}</b> ` +
        `${lensWord('Chef: κ = how much he values tasting an untried spice region vs. refining the best dish.', 'OC: κ = how much he values probing an untested part of the defense vs. re-running the proven play.', '')}`;
    }, { height: 300, label: 'exploration versus exploitation' });
    el.appendChild(SG.controls(SG.slider({ label: 'κ exploration weight', min: 0, max: 5, step: 0.1, value: 0, format: v => v.toFixed(1), onInput: v => { kappa = v; f.redraw(); } })));
    el.appendChild(info);
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------------- VIZ 6: grid vs random search ---------------- */
  function mountGridRandom(el) {
    let nPts = 9, seed = 3;
    const g = x1 => Math.exp(-Math.pow((x1 - 0.71) / 0.07, 2)); // only x1 matters
    const info = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const side = Math.round(Math.sqrt(nPts));
      const grid = []; for (let i = 0; i < side; i++) for (let j = 0; j < side; j++) grid.push([(i + 0.5) / side, (j + 0.5) / side]);
      const r = SG.rng(seed); const rnd = Array.from({ length: side * side }, () => [r(), r()]);
      const narrow = W < 520; const pw = narrow ? W - 20 : (W - 40) / 2;
      const ph = narrow ? (H - 30) / 2 : H - 20;
      const panels = [['Grid search', grid, 'var(--c1)'], ['Random search', rnd, 'var(--c2)']];
      const res = [];
      panels.forEach(([name, pts, col], k) => {
        const ox = narrow ? 10 : 10 + k * (pw + 20), oy = narrow ? 5 + k * (ph + 20) : 5;
        const sq = Math.min(pw, ph) * 0.72; const curveH = Math.min(pw, ph) * 0.2;
        const xs = SG.scale([0, 1], [ox, ox + sq]), yv = SG.scale([0, 1], [oy + 16 + sq, oy + 16]);
        txt(s, ox, oy + 12, name, { 'font-weight': 600 });
        s.appendChild(SG.svg('rect', { x: ox, y: oy + 16, width: sq, height: sq, fill: 'none', stroke: 'var(--grid)' }));
        // important direction shading
        s.appendChild(SG.svg('rect', { x: xs(0.64), y: oy + 16, width: xs(0.78) - xs(0.64), height: sq, fill: 'var(--good)', 'fill-opacity': 0.12 }));
        pts.forEach(p => s.appendChild(SG.svg('circle', { cx: xs(p[0]), cy: yv(p[1]), r: 4, fill: col })));
        const cy0 = oy + 16 + sq + 6 + curveH;
        s.appendChild(SG.svg('polyline', { points: GRID.map(x => `${xs(x)},${cy0 - g(x) * curveH}`).join(' '), fill: 'none', stroke: 'var(--muted)' }));
        pts.forEach(p => s.appendChild(SG.svg('line', { x1: xs(p[0]), x2: xs(p[0]), y1: cy0, y2: cy0 - g(p[0]) * curveH, stroke: col, 'stroke-width': 2 })));
        if (!narrow) { txt(s, ox + sq + 6, oy + 16 + sq / 2, 'x₂ (unimportant)', { fill: 'var(--muted)', 'font-size': 12 }); txt(s, ox + sq + 6, cy0, 'x₁ (important)', { fill: 'var(--muted)' }); }
        const distinct = new Set(pts.map(p => p[0].toFixed(4))).size;
        res.push({ name, distinct, best: Math.max(...pts.map(p => g(p[0]))) });
      });
      info.innerHTML = res.map(o => `<b>${o.name}</b>: ${o.distinct} distinct values of the important x₁, best score found = ${SG.fmt(o.best)}`).join('<br>') +
        '<br>Same budget, but random search tests many more distinct values of the parameter that actually matters.';
    }, { height: 330, label: 'grid versus random search' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'evaluations', min: 2, max: 6, step: 1, value: 3, format: v => `${v * v} (${v}×${v} grid)`, onInput: v => { nPts = v * v; f.redraw(); } }),
      SG.button('New random sample', () => { seed++; f.redraw(); })
    ));
    el.appendChild(info);
    return () => f.destroy();
  }

  /* ---------------- VIZ 2: successive halving ---------------- */
  function mountSH(el) {
    let n = 27, eta = 3, step = 0, seed = 11, reveal = false;
    const info = SG.h('div');
    function plan() {
      let k = 0; while (Math.pow(eta, k + 1) <= n) k++;
      const r = SG.rng(seed);
      const cfg = Array.from({ length: n }, (_, i) => ({ i, a: 0.05 + 0.45 * r(), c: 1 + 9 * r(), noise: [0, 1, 2, 3, 4, 5].map(() => 0.015 * SG.randn(r)) }));
      const loss = (c, b, st) => c.a + (1 - c.a) * Math.exp(-c.c * b * 3) + (st >= 0 ? c.noise[st % 6] : 0);
      const stages = []; let alive = cfg.map(c => c.i), ni = n;
      for (let i = 0; i <= k; i++) {
        const b = Math.pow(eta, i - k);
        const scores = alive.map(id => ({ id, l: loss(cfg[id], b, i) })).sort((p, q) => p.l - q.l);
        const keep = i < k ? Math.max(1, Math.floor(ni / eta)) : scores.length;
        stages.push({ b, n: alive.length, scores, survivors: scores.slice(0, keep).map(o => o.id) });
        alive = scores.slice(0, keep).map(o => o.id); ni = alive.length;
      }
      return { k, cfg, stages, loss };
    }
    const f = SG.fig(el, (s, W, H) => {
      const P = plan(); step = Math.min(step, P.k);
      const m = { l: W < 520 ? 10 : 40, r: 12, t: 16, b: 26 };
      const b0 = P.stages[0].b;
      const xs = SG.scale([Math.log(b0), 0], [m.l + 10, W - m.r - 6]);
      const ys = SG.scale([0, 1.05], [H - m.b, m.t]);
      frame(s, m.l, W - m.r, m.t, H - m.b, { title: lensWord('tasting score (loss)', 'drill grade (loss, lower = better)', 'validation loss') });
      P.stages.forEach((st, i) => {
        const x = xs(Math.log(st.b));
        s.appendChild(SG.svg('line', { x1: x, x2: x, y1: m.t, y2: H - m.b, stroke: i <= step ? 'var(--muted)' : 'var(--grid)', 'stroke-dasharray': '2 3' }));
        if (!(W < 520 && i % 2 && P.k > 3)) txt(s, x - 14, H - 8, (st.b * 100 < 10 ? (st.b * 100).toFixed(1) : Math.round(st.b * 100)) + '%', { fill: 'var(--muted)' });
      });
      // each config: polyline across the stages where it was evaluated (up to current step)
      P.cfg.forEach(c => {
        const pts = []; let elimAt = -1;
        for (let i = 0; i <= step; i++) {
          const st = P.stages[i]; const sc = st.scores.find(o => o.id === c.i); if (!sc) break;
          pts.push([xs(Math.log(st.b)), ys(sc.l)]);
          if (i < step && !st.survivors.includes(c.i)) { elimAt = i; break; }
        }
        if (!pts.length) return;
        const alive = elimAt < 0;
        const col = alive ? SG.color(c.i % 6 + 1) : 'var(--muted)';
        if (pts.length > 1) s.appendChild(SG.svg('polyline', { points: pts.map(p => p.join(',')).join(' '), fill: 'none', stroke: col, 'stroke-width': alive ? 2 : 1, 'stroke-opacity': alive ? 1 : 0.45 }));
        const lp = pts[pts.length - 1];
        s.appendChild(SG.svg('circle', { cx: lp[0], cy: lp[1], r: alive ? 4 : 2.5, fill: col, 'fill-opacity': alive ? 1 : 0.5 }));
        if (reveal && !alive) {
          const full = ys(P.loss(c, 1, -1));
          s.appendChild(SG.svg('circle', { cx: xs(0), cy: full, r: 3, fill: 'none', stroke: 'var(--bad)' }));
        }
      });
      if (reveal) txt(s, W - m.r - (W < 520 ? 110 : 230), m.t + 12, W < 520 ? '○ = cut configs’ true loss' : '○ = what the cut configs would score at 100%', { fill: 'var(--bad)' });
      const unit = lensWord('spoonfuls', 'reps', 'budget units');
      const rows = P.stages.map((st, i) => `<tr${i === step ? ' style="font-weight:700"' : ''}><td>${i + 1}</td><td>${SG.fmt(st.b * 100, 2)}% of R</td><td>${st.n}</td><td>${SG.fmt(st.n * st.b, 2)} R</td><td>${i < P.k ? st.survivors.length + ' survive (⌊' + st.n + '/' + eta + '⌋)' : 'winner = best of ' + st.n}</td></tr>`).join('');
      const tot = P.stages.reduce((a, st) => a + st.n * st.b, 0);
      const bestTrue = P.cfg.map(c => P.loss(c, 1, -1)); const trueBest = bestTrue.indexOf(Math.min(...bestTrue));
      const win = P.stages[P.k].scores[0].id;
      info.innerHTML = `<table><tr><th>stage</th><th>budget / config</th><th>#configs n<sub>i</sub></th><th>used n<sub>i</sub>·r<sub>i</sub></th><th>result</th></tr>${rows}</table>` +
        `<p>Total budget used ≈ <b>${SG.fmt(tot, 2)}·R</b> (full-budget units; ${unit} per config grow ×η each stage). Formula for n = η<sup>k</sup>: (⌊log<sub>η</sub> R⌋ + 1)·R = ${P.k + 1}·R` +
        `${Math.pow(eta, P.k) === n ? '' : ' (n is not a power of η here, so it is only approximate)'}. ` +
        `Showing stage ${step + 1} of ${P.k + 1}.${step === P.k ? ` SH winner: config #${win}; truly best at full budget: config #${trueBest}${win === trueBest ? ' ✔' : ' — a slow starter was cut early (SH weakness → Hyperband)'}.` : ''}</p>`;
    }, { height: 330, label: 'successive halving learning curves' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'n configs', min: 8, max: 81, step: 1, value: n, onInput: v => { n = v; step = 0; f.redraw(); } }),
      SG.slider({ label: 'η', min: 2, max: 4, step: 1, value: eta, onInput: v => { eta = v; step = 0; f.redraw(); } }),
      SG.button('Next round', () => { step++; f.redraw(); }, { kind: 'primary' }),
      SG.button('Restart', () => { step = 0; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Reveal full-budget truth', () => { reveal = !reveal; f.redraw(); }, { kind: 'ghost' }),
      SG.button('New configs', () => { seed += 7; step = 0; f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------------- VIZ 3: hyperband bracket calculator ---------------- */
  function hyperband(R, eta) {
    let smax = 0; while (Math.pow(eta, smax + 1) <= R + 1e-9) smax++;
    const br = [];
    for (let s = smax; s >= 0; s--) {
      const n = Math.ceil((smax + 1) / (s + 1) * Math.pow(eta, s));
      const r = R * Math.pow(eta, -s);
      const rounds = [];
      for (let i = 0; i <= s; i++) rounds.push({ n: Math.floor(n * Math.pow(eta, -i)), r: r * Math.pow(eta, i) });
      br.push({ s, n, r, rounds, budget: rounds.reduce((a, o) => a + o.n * o.r, 0) });
    }
    return { smax, br };
  }
  function mountHB(el) {
    let R = 8, eta = 2;
    const out = SG.h('div');
    const f = SG.fig(el, (s, W, H) => {
      const hb = hyperband(R, eta);
      // models per budget level (across brackets)
      const lv = new Map(); hb.br.forEach(b => b.rounds.forEach(o => { const key = SG.fmt(o.r); lv.set(key, (lv.get(key) || 0) + o.n); }));
      const keys = [...lv.keys()].sort((a, b) => +a - +b);
      const m = { l: W < 520 ? 10 : 40, r: 10, t: 20, b: 26 };
      const bw = (W - m.l - m.r) / keys.length; const mx = Math.max(...lv.values());
      const ys = SG.scale([0, mx], [H - m.b, m.t]);
      frame(s, m.l, W - m.r, m.t, H - m.b, { title: 'models trained per budget level (all brackets summed)' });
      keys.forEach((k, i) => {
        const x = m.l + i * bw + bw * 0.15, v = lv.get(k);
        s.appendChild(SG.svg('rect', { x, y: ys(v), width: bw * 0.7, height: H - m.b - ys(v), fill: 'var(--c4)' }));
        txt(s, x + bw * 0.35 - 8, ys(v) - 4, String(v));
        txt(s, x + bw * 0.35 - 12, H - 8, 'r=' + k, { fill: 'var(--muted)', 'font-size': W < 520 ? 11 : 12 });
      });
      const tables = hb.br.map(b => `<div style="display:inline-block;vertical-align:top;margin:0 12px 10px 0"><b>bracket s = ${b.s}</b><br>` +
        `<small>n = ⌈${hb.smax + 1}/${b.s + 1}·${eta}<sup>${b.s}</sup>⌉ = ${b.n}, r = ${R}·${eta}<sup>−${b.s}</sup> = ${SG.fmt(b.r)}</small>` +
        `<table><tr><th>stage</th><th>budget r<sub>i</sub></th><th>n<sub>i</sub></th></tr>` +
        b.rounds.map((o, i) => `<tr><td>${i + 1}</td><td>${SG.fmt(o.r)}</td><td>${o.n}</td></tr>`).join('') +
        `</table><small>bracket budget Σ n<sub>i</sub>r<sub>i</sub> = ${SG.fmt(b.budget, 2)}</small></div>`).join('');
      const tot = hb.br.reduce((a, b) => a + b.budget, 0);
      out.innerHTML = `<div class="formula" data-label="Hyperband with your R and η" data-tex="s_{\\max} = \\lfloor \\log_{${eta}} ${R} \\rfloor = ${hb.smax}">s<sub>max</sub> = ⌊log<sub>${eta}</sub> ${R}⌋ = ${hb.smax}</div><div class="formula">s<sub>max</sub> = ⌊log<sub>η</sub> R⌋ = ⌊log<sub>${eta}</sub> ${R}⌋ = ${hb.smax}; &nbsp; n = ⌈(s<sub>max</sub>+1)/(s+1) · η<sup>s</sup>⌉; &nbsp; r = R·η<sup>−s</sup>; &nbsp; stage i: n<sub>i</sub> = ⌊n·η<sup>−i</sup>⌋, r<sub>i</sub> = r·η<sup>i</sup></div>` +
        tables + `<p>Total HB budget = <b>${SG.fmt(tot, 2)}</b> vs. slide formula (⌊log<sub>η</sub>R⌋+1)²·R = ${(hb.smax + 1) * (hb.smax + 1)}·${R} = <b>${(hb.smax + 1) * (hb.smax + 1) * R}</b> (approximation; exact when R is a power of η). Each bracket costs ≈ (s<sub>max</sub>+1)·R = ${(hb.smax + 1) * R}.</p>`;
      renderTex(out);
    }, { height: 220, label: 'hyperband models per budget level' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'R (max budget / min budget)', min: 1, max: 81, step: 1, value: R, onInput: v => { R = v; f.redraw(); } }),
      SG.slider({ label: 'η', min: 2, max: 5, step: 1, value: eta, onInput: v => { eta = v; f.redraw(); } }),
      SG.button('Slide example (η=2, R=8)', () => { R = 8; eta = 2; f.redraw(); }, { kind: 'ghost' }),
      SG.button('η=3, R=27', () => { R = 27; eta = 3; f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* ---------------- VIZ 4: irace race ---------------- */
  const QALPHA = [0, 0, 1.960, 2.343, 2.569, 2.728, 2.850, 2.949, 3.031, 3.102, 3.164]; // Nemenyi q_0.05 by k
  const CHI2 = [0, 3.841, 5.991, 7.815, 9.488, 11.070, 12.592, 14.067, 15.507, 16.919]; // chi^2_{0.95} by df
  function mountIrace(el) {
    const NC = 8, NI = 10, FIRST = 5;
    let r, iterNo, confs, inst, step, elites, sdHist, nextId, log;
    const quality = x => 4 * (x - 0.68) * (x - 0.68);
    function newRace(parents) {
      const sd = 0.25 * Math.pow(0.6, iterNo - 1);
      confs = (parents || []).map(p => ({ id: p.id, x: p.x, alive: true, costs: [], elite: true }));
      while (confs.length < NC) {
        let x;
        if (!parents) x = r();
        else { const w = parents.length > 1 && r() < 1 / 3 ? parents[1] : parents[0]; x = clamp(w.x + sd * SG.randn(r), 0, 1); }
        confs.push({ id: nextId++, x, alive: true, costs: [], elite: false });
      }
      inst = Array.from({ length: NI }, () => ({ d: 0.6 * r() }));
      step = 0; sdHist = sd; log = [];
    }
    function reset() { r = SG.rng(2024); iterNo = 1; nextId = 1; elites = null; newRace(null); }
    function ranksOf() { // mean ranks among alive configs over seen instances
      const al = confs.filter(c => c.alive); const sums = new Map(al.map(c => [c.id, 0]));
      for (let j = 0; j < step; j++) {
        const sorted = al.slice().sort((a, b) => a.costs[j] - b.costs[j]);
        sorted.forEach((c, k) => sums.set(c.id, sums.get(c.id) + k + 1));
      }
      return { al, mean: new Map([...sums].map(([id, s]) => [id, s / Math.max(1, step)])) };
    }
    function advance() {
      if (step >= NI || confs.filter(c => c.alive).length <= 1) return;
      const j = step;
      confs.forEach(c => { if (c.alive) c.costs[j] = quality(c.x) + inst[j].d + 0.18 * SG.randn(r); });
      step++;
      if (step >= FIRST) {
        const { al, mean } = ranksOf(); const k = al.length, nI = step;
        if (k >= 2) {
          const T = 12 * nI / (k * (k + 1)) * al.reduce((a, c) => a + Math.pow(mean.get(c.id) - (k + 1) / 2, 2), 0);
          const crit = CHI2[Math.min(k - 1, 9)];
          if (T > crit) {
            const CD = QALPHA[Math.min(k, 10)] * Math.sqrt(k * (k + 1) / (6 * nI));
            const best = Math.min(...al.map(c => mean.get(c.id)));
            const out = al.filter(c => mean.get(c.id) - best > CD);
            out.forEach(c => { c.alive = false; c.elimAt = step; });
            log.push(`after I${step}: Friedman T = ${SG.fmt(T, 2)} > χ²<sub>${k - 1}</sub> = ${SG.fmt(crit)} → significant; CD = ${SG.fmt(CD, 2)}; eliminated ${out.length ? out.map(c => '#' + c.id).join(', ') : 'none'}`);
          } else log.push(`after I${step}: Friedman T = ${SG.fmt(T, 2)} ≤ ${SG.fmt(crit)} → no significant difference, nobody cut`);
        }
      }
    }
    function nextIteration() {
      const { al, mean } = ranksOf();
      const sorted = al.slice().sort((a, b) => mean.get(a.id) - mean.get(b.id));
      elites = sorted.slice(0, 2).map(c => ({ id: c.id, x: c.x }));
      iterNo++; newRace(elites);
    }
    reset();
    const info = SG.h('div');
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520;
      const m = { l: 34, t: 22 }; const Hm = H * 0.66;
      const cw = (W - m.l - 10) / NC, rh = (Hm - m.t) / NI; const rad = Math.max(4, Math.min(cw, rh) * 0.36);
      txt(s, 4, 14, `Race ${iterNo}: configs → columns, instances (${lensWord('judges/plates', 'drills', 'CV folds')}) ↓ rows`, { fill: 'var(--muted)' });
      const { mean } = ranksOf();
      confs.forEach((c, k) => {
        const x = m.l + k * cw + cw / 2;
        txt(s, x - 8, m.t + 2, '#' + c.id, { 'font-size': 12, 'font-weight': c.elite ? 700 : 400, fill: c.alive ? 'var(--ink)' : 'var(--muted)' });
        for (let j = 0; j < step; j++) {
          if (c.costs[j] === undefined) continue;
          const y = m.t + 8 + j * rh + rh / 2;
          s.appendChild(SG.svg('circle', { cx: x, cy: y, r: rad, fill: SG.color(c.id % 6 + 1), 'fill-opacity': c.alive ? 0.9 : 0.3 }));
        }
        if (!c.alive) { const y = m.t + 8 + (c.elimAt - 1) * rh + rh / 2; txt(s, x - 5, y + rh, '✕', { fill: 'var(--bad)', 'font-size': 14 }); }
        else if (step) txt(s, x - 12, Hm + 4, narrow ? SG.fmt(mean.get(c.id), 1) : 'R̄=' + SG.fmt(mean.get(c.id), 1), { 'font-size': 12 });
      });
      for (let j = 0; j < NI; j++) if (!narrow || j % 2 === 0) txt(s, 2, m.t + 8 + j * rh + rh / 2 + 4, 'I' + (j + 1), { fill: j < step ? 'var(--ink)' : 'var(--grid)' });
      // sampling model panel
      const py = H - 18, ph = H - Hm - 40; const xs = SG.scale([0, 1], [m.l, W - 10]);
      frame(s, m.l, W - 10, py - ph, py, { title: 'parameter λ ∈ [0,1] (best near 0.68): configs, elites ★, sampling model of this race' });
      if (elites) elites.forEach((e, i) => {
        const w = i === 0 ? 2 / 3 : 1 / 3; const sd = sdHist;
        s.appendChild(SG.svg('polyline', { points: GRID.map(x => `${xs(x)},${py - w * Math.exp(-0.5 * Math.pow((x - e.x) / sd, 2)) * ph * 0.9}`).join(' '), fill: 'none', stroke: i === 0 ? 'var(--c1)' : 'var(--c2)', 'stroke-width': 2 }));
      });
      confs.forEach(c => {
        if (c.elite) txt(s, xs(c.x) - 6, py - 2, '★', { fill: 'var(--accent)', 'font-size': 14 });
        else s.appendChild(SG.svg('circle', { cx: xs(c.x), cy: py - 4, r: 3.5, fill: SG.color(c.id % 6 + 1), 'fill-opacity': c.alive ? 1 : 0.3 }));
      });
      const alive = confs.filter(c => c.alive).length;
      const done = step >= NI || alive <= 1;
      // 2dp exception: sampling sd shrink towards 0 near evaluated points → SG.sig keeps 2 significant digits
      info.innerHTML = `<p>Instances evaluated: ${step}/${NI} · alive: ${alive}/${NC} · first test after I${FIRST}. ${elites ? `Sampling sd this race = ${SG.sig(sdHist)} (shrinks each iteration).` : 'Race 1: configurations sampled uniformly.'} ${done ? '<b>Race over → press “Next iteration”.</b>' : ''}</p>` +
        (log.length ? '<small>' + log.slice(-4).join('<br>') + '</small>' : '');
    }, { height: 420, label: 'irace race matrix' });
    el.appendChild(SG.controls(
      SG.button('Next instance', () => { advance(); f.redraw(); }, { kind: 'primary' }),
      SG.button('Finish race', () => { for (let i = 0; i < NI; i++) advance(); f.redraw(); }, { kind: 'ghost' }),
      SG.button('Next iteration (sample around elites)', () => { for (let i = 0; i < NI; i++) advance(); nextIteration(); f.redraw(); }),
      SG.button('Reset', () => { reset(); f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ================= v3 additions: D3 charts + lens scenes ================= */
  const D3 = () => (typeof window !== 'undefined' && window.d3 && window.d3.select) ? window.d3 : null;
  /* path string from [[x,y],...] — d3.line when D3 is present, plain M/L otherwise */
  function pathOf(pts, smooth) {
    const d3 = D3();
    if (d3) return (smooth ? d3.line().curve(d3.curveMonotoneX) : d3.line())(pts) || '';
    return pts.length ? 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') : '';
  }
  function stepPath(pts) { // horizontal-then-vertical step line
    const d3 = D3();
    if (d3) return d3.line().curve(d3.curveStepAfter)(pts) || '';
    let d = ''; pts.forEach((p, i) => { d += i ? `H${p[0].toFixed(1)}V${p[1].toFixed(1)}` : `M${p[0].toFixed(1)},${p[1].toFixed(1)}`; }); return d;
  }
  /* render any data-tex inside a viz-built element (the app only renders section HTML) */
  function renderTex(root) {
    if (!window.katex) return;
    root.querySelectorAll('[data-tex]').forEach(n => { try { window.katex.render(n.getAttribute('data-tex'), n, { displayMode: n.classList.contains('formula'), throwOnError: false }); } catch (e) { /* keep fallback */ } });
  }
  const noScene = el => { el.appendChild(SG.h('p', { class: 'note' }, 'The illustrated scene kit is not loaded — switch lens or reload to see this picture.')); };
  const W3 = () => (SG.scene && SG.scene.words) ? SG.scene.words(SG.scene.world()) : { item: 'observation', items: 'observations', learner: 'learner', judge: 'measure', good: 'positive', bad: 'negative', measure: 'metric' };

  /* ---------------- NEW CHART A: Hyperband bracket budget heatmap ---------------- */
  function mountHBHeat(el) {
    let R = 8, eta = 2, metric = 'budget';
    const info = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const hb = hyperband(R, eta), S = hb.smax, narrow = W < 520;
      const m = { l: narrow ? 40 : 70, r: narrow ? 44 : 70, t: 34, b: 10 };
      const cells = [];
      hb.br.forEach((b, row) => b.rounds.forEach((o, i) => {
        const col = S - b.s + i; // align by budget level: last stage always at r = R
        const v = metric === 'budget' ? o.n * o.r : metric === 'n' ? o.n : o.r;
        cells.push({ row, col, s: b.s, i, n: o.n, r: o.r, v });
      }));
      const mx = Math.max(...cells.map(c => c.v), 1);
      const cw = (W - m.l - m.r) / (S + 1), rh = (H - m.t - m.b) / hb.br.length;
      const op = v => 0.12 + 0.83 * Math.sqrt(v / mx);
      const label = c => metric === 'budget' ? (narrow ? SG.fmt(c.n * c.r, 1) : `${c.n}×${SG.fmt(c.r, 2)}=${SG.fmt(c.n * c.r, 2)}`) : metric === 'n' ? `n=${c.n}` : `r=${SG.fmt(c.r, 2)}`;
      txt(s, 4, 14, narrow ? 'rows: brackets s · cols: budget level' : 'rows = brackets s (most aggressive on top) · columns = budget level r (stages run left → right)', { fill: 'var(--muted)' });
      for (let j = 0; j <= S; j++) {
        const rv = R * Math.pow(eta, j - S);
        txt(s, m.l + j * cw + cw / 2, m.t - 6, 'r=' + SG.fmt(rv, 2), { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 12 });
      }
      hb.br.forEach((b, row) => {
        txt(s, 4, m.t + row * rh + rh / 2 + 4, 's=' + b.s, { 'font-weight': 600 });
        txt(s, W - m.r + 4, m.t + row * rh + rh / 2 + 4, narrow ? SG.fmt(b.budget, 1) : 'Σ ' + SG.fmt(b.budget, 2), { fill: 'var(--muted)' });
      });
      const d3 = D3();
      if (d3) {
        const g = d3.select(s).append('g');
        const sel = g.selectAll('g.cell').data(cells).join('g').attr('class', 'cell')
          .attr('transform', c => `translate(${m.l + c.col * cw},${m.t + c.row * rh})`);
        sel.append('rect').attr('x', 2).attr('y', 2).attr('rx', 6).attr('width', Math.max(2, cw - 4)).attr('height', Math.max(2, rh - 4))
          .attr('fill', 'var(--c4)').attr('fill-opacity', c => op(c.v)).attr('stroke', 'var(--grid)');
        sel.append('text').attr('x', cw / 2).attr('y', rh / 2 + 4).attr('text-anchor', 'middle').attr('font-size', 12).attr('fill', 'var(--ink)').text(label);
        sel.append('title').text(c => `bracket s=${c.s}, stage ${c.i + 1}: n_i=${c.n} configs × r_i=${SG.fmt(c.r)} = ${SG.fmt(c.n * c.r)}`);
      } else {
        cells.forEach(c => {
          const x = m.l + c.col * cw, y = m.t + c.row * rh;
          s.appendChild(SG.svg('rect', { x: x + 2, y: y + 2, rx: 6, width: Math.max(2, cw - 4), height: Math.max(2, rh - 4), fill: 'var(--c4)', 'fill-opacity': op(c.v), stroke: 'var(--grid)' }));
          txt(s, x + cw / 2, y + rh / 2 + 4, label(c), { 'text-anchor': 'middle' });
        });
      }
      const tot = hb.br.reduce((a, b) => a + b.budget, 0);
      info.innerHTML = `Brightness = ${metric === 'budget' ? 'budget spent in the cell, n<sub>i</sub>·r<sub>i</sub>' : metric === 'n' ? 'number of configurations n<sub>i</sub>' : 'budget per configuration r<sub>i</sub>'}. ` +
        `η = ${eta}, R = ${R} → s<sub>max</sub> = ${S}, ${S + 1} brackets. Row sums (right) ≈ (s<sub>max</sub>+1)·R = ${(S + 1) * R} each; total = ${SG.fmt(tot, 2)} vs. slide formula (s<sub>max</sub>+1)²·R = ${(S + 1) * (S + 1) * R}. ` +
        `Read a <b>row</b> = one successive-halving run; read a <b>column</b> = everything trained at that budget level (roughly the same across levels).`;
    }, { height: 260, label: 'hyperband brackets by budget level heatmap' });
    el.appendChild(SG.controls(
      SG.select({ label: 'Colour by', value: 'budget', options: [{ value: 'budget', label: 'budget n_i·r_i' }, { value: 'n', label: '# configs n_i' }, { value: 'r', label: 'budget per config r_i' }], onChange: v => { metric = v; f.redraw(); } }),
      SG.button('η=2, R=8 (slide)', () => { R = 8; eta = 2; f.redraw(); }, { kind: 'ghost' }),
      SG.button('η=3, R=27 (Tutorial 08)', () => { R = 27; eta = 3; f.redraw(); }, { kind: 'ghost' }),
      SG.button('η=3, R=81', () => { R = 81; eta = 3; f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    return () => f.destroy();
  }

  /* ---------------- NEW CHART B: EI vs. LCB side by side ---------------- */
  function mountAcqCompare(el) {
    const X = [0.1, 0.3, 0.45, 0.8], Y = X.map(objective);
    const pred = GRID.map(gpFit(X, Y, 0.09)); const fmin = Math.min(...Y);
    let kappa = 2;
    const info = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520;
      const m = { l: narrow ? 8 : 40, r: 10, t: 18, b: 22 }, Hs = H * 0.48;
      const d3 = D3();
      const xs = d3 ? d3.scaleLinear().domain([0, 1]).range([m.l, W - m.r]) : SG.scale([0, 1], [m.l, W - m.r]);
      const lo = Math.min(...pred.map(p => p.mu - 2 * p.sd)), hi = Math.max(...pred.map(p => p.mu + 2 * p.sd));
      const ys = SG.scale([lo, hi], [Hs, m.t]);
      frame(s, m.l, W - m.r, m.t, Hs, { title: 'surrogate μ(λ) ± 2σ(λ) with 4 evaluated configs' });
      const band = GRID.map((x, i) => [xs(x), ys(pred[i].mu + 2 * pred[i].sd)]).concat(GRID.slice().reverse().map((x, i) => { const p = pred[GRID.length - 1 - i]; return [xs(x), ys(p.mu - 2 * p.sd)]; }));
      s.appendChild(SG.svg('path', { d: pathOf(band) + 'Z', fill: 'var(--c1)', 'fill-opacity': 0.18 }));
      s.appendChild(SG.svg('path', { d: pathOf(GRID.map((x, i) => [xs(x), ys(pred[i].mu)]), true), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2 }));
      s.appendChild(SG.svg('path', { d: pathOf(GRID.map((x, i) => [xs(x), ys(pred[i].mu - kappa * pred[i].sd)]), true), fill: 'none', stroke: 'var(--c3)', 'stroke-width': 1.6, 'stroke-dasharray': '5 3' }));
      X.forEach((x, i) => s.appendChild(SG.svg('circle', { cx: xs(x), cy: ys(Y[i]), r: 4.5, fill: 'var(--ink)' })));
      // lower panel: both acquisitions normalised to [0,1] (higher = more attractive)
      const ei = acquisition(pred, fmin, 'ei', kappa), lcb = acquisition(pred, fmin, 'lcb', kappa);
      const norm = a => { const mn = Math.min(...a), mxv = Math.max(...a); return a.map(v => (v - mn) / ((mxv - mn) || 1)); };
      const eN = norm(ei), lN = norm(lcb), ie = argmax(ei), il = argmax(lcb);
      const top = Hs + 26, bot = H - m.b, ya = SG.scale([0, 1], [bot, top]);
      frame(s, m.l, W - m.r, top - 6, bot, { title: narrow ? 'EI vs −LCB (scaled)' : 'acquisition (each scaled to 0–1, higher = evaluate next): EI vs. −LCB' });
      s.appendChild(SG.svg('path', { d: pathOf([[xs(0), bot]].concat(GRID.map((x, i) => [xs(x), ya(eN[i])]), [[xs(1), bot]])) + 'Z', fill: 'var(--c2)', 'fill-opacity': 0.25, stroke: 'none' }));
      s.appendChild(SG.svg('path', { d: pathOf(GRID.map((x, i) => [xs(x), ya(eN[i])])), fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2 }));
      s.appendChild(SG.svg('path', { d: pathOf(GRID.map((x, i) => [xs(x), ya(lN[i])])), fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2, 'stroke-dasharray': '5 3' }));
      [[ie, 'var(--c2)', 'EI'], [il, 'var(--c3)', 'LCB']].forEach(([i, c, nm], k) => {
        s.appendChild(SG.svg('line', { x1: xs(GRID[i]), x2: xs(GRID[i]), y1: m.t, y2: bot, stroke: c, 'stroke-width': 1.5, 'stroke-dasharray': '2 3' }));
        s.appendChild(SG.svg('circle', { cx: xs(GRID[i]), cy: ya(1), r: 5, fill: c }));
        txt(s, clamp(xs(GRID[i]) + 6, 0, W - 70), top + 30 + k * 15, nm + ' pick', { fill: c, 'font-weight': 600 });
      });
      if (d3 && !narrow) { const g = d3.select(s).append('g').attr('transform', `translate(0,${bot})`); g.call(d3.axisBottom(xs).ticks(5)); g.selectAll('text').attr('fill', 'var(--muted)'); g.selectAll('line,path').attr('stroke', 'var(--grid)'); }
      const pe = pred[ie], pl = pred[il];
      info.innerHTML = `Solid = EI (no tuning knob), dashed = −LCB with κ = ${kappa.toFixed(1)}. ` +
        // 2dp exception: GP σ shrink towards 0 near evaluated points → SG.sig keeps 2 significant digits
        `EI picks λ = <b>${SG.fmt(GRID[ie])}</b> (μ = ${SG.fmt(pe.mu)}, σ = ${SG.sig(pe.sd)}); LCB picks λ = <b>${SG.fmt(GRID[il])}</b> (μ = ${SG.fmt(pl.mu)}, σ = ${SG.sig(pl.sd)}). ` +
        (Math.abs(GRID[ie] - GRID[il]) < 0.02 ? 'They agree here.' : 'They disagree: change κ and see LCB move between exploiting (κ small → near the best dot) and exploring (κ large → the widest band).') +
        ` f<sub>min</sub> = ${SG.fmt(fmin)}.`;
    }, { height: 360, label: 'expected improvement versus lower confidence bound' });
    el.appendChild(SG.controls(SG.slider({ label: 'κ for LCB', min: 0, max: 5, step: 0.1, value: kappa, format: v => v.toFixed(1), onInput: v => { kappa = v; f.redraw(); } })));
    el.appendChild(info);
    return () => f.destroy();
  }

  /* ---------------- NEW CHART C: anytime performance random vs BO vs Hyperband ---------------- */
  const FSTAR = Math.min(...GRID.map(objective));
  const lowFid = (x, b, r) => objective(x) + (1 - b) * 0.45 * Math.sin(9 * x + 2) + 0.03 * SG.randn(r);
  function simRandom(r, B) {
    const ev = []; let best = Infinity, bx = null;
    for (let t = 1; t <= B; t++) { const x = r(); const yv = objective(x) + 0.02 * SG.randn(r); if (yv < best) { best = yv; bx = x; } ev.push([t, objective(bx) - FSTAR]); }
    return ev;
  }
  function simBO(r, B) {
    const X = [], Y = [], ev = []; let best = Infinity, bx = null;
    for (let t = 1; t <= B; t++) {
      let x;
      if (t <= 4) x = r();
      else { const pr = gpFit(X, Y, 0.09); const pred = GRID.map(pr); x = GRID[argmax(acquisition(pred, Math.min(...Y), 'ei', 0))]; }
      const yv = objective(x) + 0.02 * SG.randn(r); X.push(x); Y.push(yv);
      if (yv < best) { best = yv; bx = x; } ev.push([t, objective(bx) - FSTAR]);
    }
    return ev;
  }
  function simHB(r, B) {
    const R = 9, eta = 3, hb = hyperband(R, eta); const ev = []; let spent = 0, best = Infinity, bx = null, k = 0;
    while (spent < B) {
      const br = hb.br[k++ % hb.br.length];
      let pool = Array.from({ length: br.n }, () => r());
      br.rounds.forEach((o, i) => {
        const bfrac = o.r / R;
        const sc = pool.map(x => ({ x, y: bfrac >= 1 ? objective(x) + 0.02 * SG.randn(r) : lowFid(x, bfrac, r) })).sort((a, b) => a.y - b.y);
        spent += pool.length * bfrac;
        if (bfrac >= 1) sc.forEach(o2 => { if (o2.y < best) { best = o2.y; bx = o2.x; } });
        if (bx !== null) ev.push([Math.min(spent, B), objective(bx) - FSTAR]);
        const keep = i + 1 < br.rounds.length ? br.rounds[i + 1].n : sc.length;
        pool = sc.slice(0, Math.max(1, keep)).map(o2 => o2.x);
      });
    }
    return ev;
  }
  function mountAnytime(el) {
    let seed = 5, runs = 8; const B = 30; let cache = null;
    const info = SG.h('div', { class: 'note' });
    const algos = [{ id: 'rs', name: 'random search', fn: simRandom, c: 'var(--c3)' }, { id: 'bo', name: 'BO (GP + EI)', fn: simBO, c: 'var(--c1)' }, { id: 'hb', name: 'Hyperband (η=3, R=9)', fn: simHB, c: 'var(--c2)' }];
    const tgrid = Array.from({ length: B * 4 + 1 }, (_, i) => i / 4);
    function simulate() {
      return algos.map(a => {
        const curves = []; for (let k = 0; k < runs; k++) curves.push(a.fn(SG.rng(seed * 100 + k * 7 + a.id.length), B));
        const mean = tgrid.map(t => { const vals = curves.map(ev => { let v = null; for (const e of ev) { if (e[0] <= t + 1e-9) v = e[1]; else break; } return v; }); return vals.every(v => v !== null) ? vals.reduce((p, q) => p + q, 0) / vals.length : null; });
        return Object.assign({}, a, { mean });
      });
    }
    const f = SG.fig(el, (s, W, H) => {
      if (!cache) cache = simulate();
      const narrow = W < 520, m = { l: narrow ? 34 : 52, r: 12, t: 16, b: narrow ? 34 : 40 };
      const ymax = Math.max(...cache.flatMap(a => a.mean.filter(v => v !== null)), 0.05);
      const d3 = D3();
      const xs = d3 ? d3.scaleLinear().domain([0, B]).range([m.l, W - m.r]) : SG.scale([0, B], [m.l, W - m.r]);
      const ys = d3 ? d3.scaleLinear().domain([0, ymax * 1.05]).range([H - m.b, m.t]) : SG.scale([0, ymax * 1.05], [H - m.b, m.t]);
      if (d3) {
        const gx = d3.select(s).append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(xs).ticks(narrow ? 4 : 6));
        const gy = d3.select(s).append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(ys).ticks(narrow ? 3 : 5).tickFormat(v => SG.fmt(v)));
        [gx, gy].forEach(g => { g.selectAll('text').attr('fill', 'var(--muted)').attr('font-size', 12); g.selectAll('line,path').attr('stroke', 'var(--grid)'); });
      } else frame(s, m.l, W - m.r, m.t, H - m.b);
      txt(s, (m.l + W - m.r) / 2, H - 4, narrow ? 'budget (full evals)' : 'budget spent (in full-evaluation units)', { 'text-anchor': 'middle', fill: 'var(--muted)' });
      if (!narrow) txt(s, m.l + 6, m.t + 4, 'regret of incumbent = f(best so far) − f* (lower = better)', { fill: 'var(--muted)' });
      cache.forEach((a, k) => {
        const pts = []; a.mean.forEach((v, i) => { if (v !== null) pts.push([xs(tgrid[i]), ys(v)]); });
        if (pts.length) s.appendChild(SG.svg('path', { d: stepPath(pts), fill: 'none', stroke: a.c, 'stroke-width': 2.4, 'stroke-dasharray': k === 0 ? '6 3' : null }));
        const lx = narrow ? m.l + 6 : W - m.r - 190, ly = m.t + 22 + k * 17;
        s.appendChild(SG.svg('line', { x1: lx, x2: lx + 18, y1: ly - 4, y2: ly - 4, stroke: a.c, 'stroke-width': 3 }));
        txt(s, lx + 24, ly, a.name);
      });
      const at = t => cache.map(a => { const i = Math.round(t * 4); const v = a.mean[i]; return `${a.name}: ${v === null ? '—' : SG.fmt(v)}`; }).join(' · ');
      info.innerHTML = `Mean over ${runs} simulated runs on the 1-D toy loss used above (true optimum f* = ${SG.fmt(FSTAR)}). ` +
        `Low-fidelity evaluations (budget b = r/R) are biased by (1−b)·0.45·sin(9λ+2) + noise, so they are informative but imperfect. ` +
        `At budget 10 → ${at(10)}. At budget 30 → ${at(30)}. ` +
        `Typical pattern: BO wins on cheap-to-model smooth losses once its 4-point initial design is done; Hyperband gets a usable incumbent early because most of its evaluations are cheap; random search improves slowest. Your exam answer is still the slide recommendation list — this is one toy problem.`;
    }, { height: 320, label: 'anytime performance of random search, BO and Hyperband' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'runs averaged', min: 1, max: 16, step: 1, value: runs, onInput: v => { runs = v; cache = null; f.redraw(); } }),
      SG.button('New seeds', () => { seed++; cache = null; f.redraw(); SG.sfx && SG.sfx.play('click'); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    return () => f.destroy();
  }

  /* ---------------- LENS SCENE 1: successive halving as qualifying rounds ---------------- */
  function mountLensSH(el) {
    if (!SG.scene) { noScene(el); return; }
    const eta = 3, N = 9, K = 2; // stages 0..2: 9 → 3 → 1, budget 1 → 3 → 9
    let step = 0;
    const r = SG.rng(808); const q = Array.from({ length: N }, () => r());
    const noise = [0, 1, 2].map(j => Array.from({ length: N }, () => (0.32 / (j + 1)) * SG.randn(r)));
    const stages = []; let alive = q.map((_, i) => i);
    for (let j = 0; j <= K; j++) {
      const sc = alive.map(i => ({ i, l: q[i] + noise[j][i] })).sort((a, b) => a.l - b.l);
      const keep = j < K ? Math.max(1, Math.floor(alive.length / eta)) : 1;
      stages.push({ budget: Math.pow(eta, j), sc, keep: sc.slice(0, keep).map(o => o.i) });
      alive = stages[j].keep;
    }
    const info = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const w = W3(), narrow = W < 520, gx = narrow ? 44 : 84;
      const rh = (H - 24) / (K + 1);
      txt(s, 4, 14, narrow ? `${w.items}: top 1/η advance` : `Successive halving, η = ${eta}: every round only the best third of the ${w.items} advance — and get ${eta}× the budget`, { fill: 'var(--muted)' });
      for (let j = 0; j <= K; j++) {
        if (j > step) break;
        const st = stages[j], y = 24 + j * rh + rh / 2;
        const gs = Math.min(rh * 0.5, 26 + j * 12);
        SG.scene.role(s, 'measure', { x: gx / 2, y, size: gs, state: 'neutral', label: '×' + st.budget, value: st.budget / Math.pow(eta, K) });
        const cw = (W - gx - 8) / N; const sz = Math.max(16, Math.min(rh * 0.62, cw * 0.86));
        const decided = step > j || (j === K && step >= K);
        st.sc.forEach((o, k) => {
          const x = gx + k * cw + cw / 2; const kept = st.keep.includes(o.i);
          const state = !decided ? 'neutral' : (j === K && kept ? 'highlight' : kept ? 'good' : 'bad');
          const g = SG.scene.role(s, 'item', { x, y, size: sz, state, cls: o.i % 6 + 1, label: narrow ? null : '#' + (o.i + 1) });
          if (g && decided && !kept) g.setAttribute('opacity', '0.35');
        });
        if (decided && j < K) txt(s, W - 8, y - rh / 2 + 14, `${st.keep.length} of ${st.sc.length} advance`, { 'text-anchor': 'end', fill: 'var(--good)', 'font-size': 12 });
      }
      const st = stages[Math.min(step, K)];
      info.innerHTML = step === 0 ? `Round 1: all ${N} ${w.items} get the smallest budget (1 unit each = ${N} units in total). Press <b>Next round</b> — the ${SG.esc(w.judge)} keeps the top ⌊${N}/${eta}⌋ = 3.` :
        step < K ? `Round ${step + 1}: ${st.sc.length} survivors, each with budget ${st.budget} (total ${st.sc.length * st.budget} units — the same as round 1). Greyed ${SG.esc(w.items)} were cut: they never get more budget.` :
          `Final: one survivor (★ highlighted) got the full budget R = ${Math.pow(eta, K)}. Total ≈ (⌊log<sub>3</sub> 9⌋ + 1)·R = 3·9 = 27 units. Truly best by hidden quality: #${q.indexOf(Math.min(...q)) + 1}; SH winner: #${stages[K].keep[0] + 1}${q.indexOf(Math.min(...q)) === stages[K].keep[0] ? ' ✔' : ' — noisy short rounds cut the real best (why Hyperband hedges)'}.`;
    }, { height: 340, label: 'successive halving as rounds of items' });
    el.appendChild(SG.controls(
      SG.button('Next round', () => { if (step < K) { step++; f.redraw(); SG.sfx && SG.sfx.play('next'); } }, { kind: 'primary' }),
      SG.button('Restart', () => { step = 0; f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------------- LENS SCENE 2: BO — learner places the next item where predicted gain is highest ---------------- */
  function mountLensBO(el) {
    if (!SG.scene) { noScene(el); return; }
    const X0 = [0.15, 0.5, 0.9];
    let X = X0.slice(), Y = X.map(objective);
    const info = SG.h('div', { class: 'note' });
    let next = null;
    const f = SG.fig(el, (s, W, H) => {
      const w = W3(), narrow = W < 520;
      const pred = GRID.map(gpFit(X, Y, 0.09)); const fmin = Math.min(...Y);
      const ei = acquisition(pred, fmin, 'ei', 0); const bi = argmax(ei); next = GRID[bi];
      const xs = SG.scale([0, 1], [24, W - 24]);
      const bandY = H * 0.74, bandH = H * 0.26;
      SG.scene.role(s, 'background', { x: 0, y: bandY - bandH / 2, w: W, h: bandH }); // (x,y) = top-left of the band
      // predicted gain (EI) as a hill above the band
      const top = 40, gb = bandY - bandH / 2 - 6, mx = Math.max(...ei) || 1;
      const ya = v => gb - (v / mx) * (gb - top - 30);
      s.appendChild(SG.svg('path', { d: pathOf([[xs(0), gb]].concat(GRID.map((x, i) => [xs(x), ya(ei[i])]), [[xs(1), gb]])) + 'Z', fill: 'var(--accent)', 'fill-opacity': 0.18, stroke: 'var(--accent)', 'stroke-width': 1.5 }));
      txt(s, 6, 16, narrow ? 'hill = expected gain (EI)' : `hill = expected improvement EI(λ) predicted by the ${w.learner}'s model · ${w.items} on the band = already evaluated`, { fill: 'var(--muted)' });
      const sorted = Y.slice().sort((a, b) => a - b), cut = sorted[Math.floor((sorted.length - 1) / 2)];
      const isz = Math.min(bandH * 0.7, 44);
      X.forEach((x, i) => {
        const state = Y[i] === fmin ? 'highlight' : Y[i] <= cut ? 'good' : 'bad';
        SG.scene.role(s, 'item', { x: xs(x), y: bandY, size: isz, state, label: narrow ? null : SG.fmt(Y[i], 2) });
      });
      const lx = xs(next);
      s.appendChild(SG.svg('line', { x1: lx, x2: lx, y1: ya(ei[bi]) + 34, y2: bandY - isz / 2, stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      SG.scene.role(s, 'learner', { x: clamp(lx, 30, W - 30), y: Math.max(top + 10, ya(ei[bi]) + 6), size: Math.min(56, H * 0.17), state: 'highlight', label: narrow ? null : 'next: λ=' + SG.fmt(next, 2) });
      info.innerHTML = `${X.length} ${SG.esc(w.items)} evaluated; best loss so far f<sub>min</sub> = ${SG.fmt(fmin)}. The ${SG.esc(w.learner)} does not wander at random: the model says the largest expected gain is at λ = <b>${SG.fmt(next)}</b> ` +
        // 2dp exception: EI and GP σ shrink towards 0 near evaluated points → SG.sig keeps 2 significant digits
        `(EI = ${SG.sig(ei[bi])}, μ = ${SG.fmt(pred[bi].mu)}, σ = ${SG.sig(pred[bi].sd)}) — ${pred[bi].sd > 0.15 ? 'an exploring move into an uncertain gap' : 'an exploiting move next to a good result'}. Press <b>Evaluate there</b>: the hill collapses at that spot (σ → 0) and moves elsewhere.`;
    }, { height: 330, label: 'Bayesian optimization in the current lens world' });
    el.appendChild(SG.controls(
      SG.button('Evaluate there', () => { if (next === null) return; X = X.concat([next]); Y = Y.concat([objective(next)]); f.redraw(); SG.sfx && SG.sfx.play('spark'); }, { kind: 'primary' }),
      SG.button('Reset', () => { X = X0.slice(); Y = X.map(objective); f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------------- LENS SCENE 3: irace as a race across instances ---------------- */
  function mountLensIrace(el) {
    if (!SG.scene) { noScene(el); return; }
    const NC = 6, NI = 8, FIRST = 3;
    let confs, step, msg;
    function reset() {
      const r = SG.rng(4242); const qual = [0.1, 0.7, 0.25, 0.95, 0.4, 0.8];
      const inst = Array.from({ length: NI }, () => 0.5 * r());
      confs = qual.map((q, i) => ({ i, alive: true, elimAt: null, costs: inst.map(d => q + d + 0.3 * SG.randn(r)) }));
      step = 0; msg = 'Race not started.';
    }
    function meanRanks(al, n) {
      const sums = al.map(() => 0);
      for (let j = 0; j < n; j++) al.map((c, k) => [k, c.costs[j]]).sort((a, b) => a[1] - b[1]).forEach(([k], rk) => { sums[k] += rk + 1; });
      return sums.map(v => v / Math.max(1, n));
    }
    function advance() {
      const al = confs.filter(c => c.alive);
      if (step >= NI || al.length <= 1) return;
      step++;
      if (step < FIRST) { msg = `Instance ${step} done — too early to test (first test after ${FIRST}).`; return; }
      const k = al.length, mr = meanRanks(al, step);
      const T = 12 * step / (k * (k + 1)) * mr.reduce((a, v) => a + Math.pow(v - (k + 1) / 2, 2), 0);
      const crit = CHI2[Math.min(k - 1, 9)];
      if (T > crit) {
        const CD = QALPHA[Math.min(k, 10)] * Math.sqrt(k * (k + 1) / (6 * step)); const best = Math.min(...mr);
        const out = al.filter((c, j) => mr[j] - best > CD); out.forEach(c => { c.alive = false; c.elimAt = step; });
        msg = `After instance ${step}: Friedman T = ${SG.fmt(T, 2)} > χ²<sub>${k - 1}</sub> = ${SG.fmt(crit)} → eliminated ${out.length ? out.map(c => '#' + (c.i + 1)).join(', ') : 'none (no one beyond CD = ' + SG.fmt(CD, 2) + ')'}.`;
      } else msg = `After instance ${step}: Friedman T = ${SG.fmt(T, 2)} ≤ ${SG.fmt(crit)} → not significantly different, everyone keeps racing.`;
    }
    reset();
    const info = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const w = W3(), narrow = W < 520;
      const lx = narrow ? 34 : 70, top = 34;
      const cw = (W - lx - 8) / NC, rh = (H - top - 8) / NI, sz = Math.max(12, Math.min(cw * 0.7, rh * 0.85));
      txt(s, 4, 14, narrow ? `columns: ${w.items} · rows: instances` : `columns = candidate ${w.items} (configs) · rows = instances (${SG.esc(w.judge)}s; in HPO: CV folds)`, { fill: 'var(--muted)' });
      const done = step >= NI || confs.filter(c => c.alive).length <= 1;
      for (let j = 0; j < NI; j++) {
        const y = top + j * rh + rh / 2;
        if (!narrow || j % 2 === 0) SG.scene.role(s, 'judge', { x: lx / 2, y, size: Math.min(rh * 0.9, 30), state: 'neutral', label: null });
        if (j >= step) s.appendChild(SG.svg('rect', { x: lx, y: y - rh / 2, width: W - lx - 8, height: rh, fill: 'var(--panel)', 'fill-opacity': 0.5 }));
      }
      confs.forEach((c, k) => {
        const x = lx + k * cw + cw / 2;
        txt(s, x, top - 6, '#' + (c.i + 1), { 'text-anchor': 'middle', 'font-weight': 600, fill: c.alive ? 'var(--ink)' : 'var(--muted)' });
        for (let j = 0; j < step; j++) {
          if (c.elimAt !== null && j >= c.elimAt) break;
          const y = top + j * rh + rh / 2; const last = c.elimAt !== null && j === c.elimAt - 1;
          const state = last ? 'bad' : (done && c.alive) ? 'highlight' : c.alive ? 'good' : 'neutral';
          const g = SG.scene.role(s, 'item', { x, y, size: sz, state, cls: c.i % 6 + 1 });
          if (g && !c.alive && !last) g.setAttribute('opacity', '0.45');
        }
        if (c.elimAt !== null) txt(s, x, top + c.elimAt * rh + rh / 2 + 4, '✕', { 'text-anchor': 'middle', fill: 'var(--bad)', 'font-size': 14 });
      });
      const alive = confs.filter(c => c.alive);
      info.innerHTML = `${msg} Alive: ${alive.length}/${NC}. ${done ? `<b>Race over — elites: ${alive.map(c => '#' + (c.i + 1)).join(', ')}</b>; the next race samples new ${SG.esc(w.items)} around them (EDA).` : ''}`;
    }, { height: 360, label: 'irace race of items across instances' });
    el.appendChild(SG.controls(
      SG.button('Next instance', () => { advance(); f.redraw(); SG.sfx && SG.sfx.play('next'); }, { kind: 'primary' }),
      SG.button('Finish race', () => { for (let i = 0; i < NI; i++) advance(); f.redraw(); }, { kind: 'ghost' }),
      SG.button('Reset', () => { reset(); f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ================= quiz figures (figure(el, SG) on quiz questions / checks) ================= */
  const lw4 = (food, foot, moto, plain) => { const l = SG.lens(); return l === 'food' ? food : l === 'football' ? foot : l === 'moto' ? moto : plain; };
  function quizFig(el, draw, height, label) {
    const f = SG.fig(el, draw, { height, label });
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }
  /* shared toy surrogate for the EI / LCB picture questions: 4 evaluations, GP with RBF length 0.09 */
  const QS_X = [0.1, 0.2, 0.3, 0.9], QS_Y = [0.6, 0.2, 0.5, 0.7];
  let qsPred = null;
  const qsModel = () => qsPred || (qsPred = gpFit(QS_X, QS_Y, 0.09));
  function figSurrogate(el, cands) { // cands: [[letter, lambda], ...]; no acquisition drawn (that would give the answer away)
    return quizFig(el, (s, W, H) => {
      const pr = qsModel(), pred = GRID.map(pr), fmin = Math.min(...QS_Y), narrow = W < 520;
      const m = { l: narrow ? 10 : 34, r: 10, t: 22, b: 30 };
      const xs = SG.scale([0, 1], [m.l, W - m.r]);
      const lo = Math.min(...pred.map(p => p.mu - 2 * p.sd)), hi = Math.max(...pred.map(p => p.mu + 2 * p.sd));
      const ys = SG.scale([lo - 0.05, hi + 0.05], [H - m.b, m.t]);
      frame(s, m.l, W - m.r, m.t, H - m.b);
      txt(s, m.l + 4, 14, lw4('taste loss of a recipe setting (lower = better)', 'yards allowed by a scheme setting (lower = better)', 'lap-time loss of a setup (lower = better)', 'loss f(λ) (lower = better)'), { fill: 'var(--muted)' });
      const band = GRID.map((x, i) => [xs(x), ys(pred[i].mu + 2 * pred[i].sd)]).concat(GRID.slice().reverse().map((x, i) => { const p = pred[GRID.length - 1 - i]; return [xs(x), ys(p.mu - 2 * p.sd)]; }));
      s.appendChild(SG.svg('path', { d: pathOf(band) + 'Z', fill: 'var(--c1)', 'fill-opacity': 0.2, stroke: 'none' }));
      s.appendChild(SG.svg('path', { d: pathOf(GRID.map((x, i) => [xs(x), ys(pred[i].mu)]), true), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2 }));
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: ys(fmin), y2: ys(fmin), stroke: 'var(--good)', 'stroke-dasharray': '6 4', 'stroke-width': 1.4 }));
      txt(s, W - m.r - 4, ys(fmin) - 5, 'f_min', { 'text-anchor': 'end', fill: 'var(--good)' });
      QS_X.forEach((x, i) => s.appendChild(SG.svg('circle', { cx: xs(x), cy: ys(QS_Y[i]), r: 4.5, fill: 'var(--ink)' })));
      cands.forEach(([lab, x]) => {
        s.appendChild(SG.svg('line', { x1: xs(x), x2: xs(x), y1: m.t, y2: H - m.b, stroke: 'var(--accent)', 'stroke-dasharray': '2 3' }));
        s.appendChild(SG.svg('circle', { cx: xs(x), cy: H - m.b + 13, r: 9, fill: 'var(--panel)', stroke: 'var(--accent)', 'stroke-width': 1.5 }));
        txt(s, xs(x), H - m.b + 17, lab, { 'text-anchor': 'middle', 'font-weight': 700 });
      });
      if (!narrow) txt(s, W - m.r - 4, m.t + 14, '● evaluated · line = μ(λ) · band = μ ± 2σ', { 'text-anchor': 'end', fill: 'var(--muted)' });
      else txt(s, W - m.r - 4, m.t + 14, 'band = μ ± 2σ', { 'text-anchor': 'end', fill: 'var(--muted)' });
    }, 300, 'Gaussian-process surrogate with candidate configurations');
  }
  function figHBTable(el) { // all Hyperband brackets for eta = 3, R = 9 as slide-style tables (no totals shown)
    return quizFig(el, (s, W, H) => {
      const hb = hyperband(9, 3), narrow = W < 520, gap = narrow ? 8 : 16;
      const tw = (W - gap * (hb.br.length + 1)) / hb.br.length, rh = 26, top = 30;
      txt(s, 4, 14, narrow ? 'Hyperband, η = 3, R = 9' : `Hyperband, η = 3, R = 9 (budgets in units of the minimum budget) · ${lw4('portions', 'reps', 'laps', 'budget units')}`, { fill: 'var(--muted)' });
      const heads = narrow ? ['i', 'r', 'n'] : ['stage', 'budget', 'n'];
      hb.br.forEach((b, k) => {
        const x0 = gap + k * (tw + gap), cw = tw / 3;
        txt(s, x0 + tw / 2, top + 6, 'bracket s = ' + b.s, { 'text-anchor': 'middle', 'font-weight': 700 });
        heads.forEach((hd, j) => txt(s, x0 + cw * j + cw / 2, top + 30, hd, { 'text-anchor': 'middle', 'font-weight': 600 }));
        s.appendChild(SG.svg('line', { x1: x0, x2: x0 + tw, y1: top + 37, y2: top + 37, stroke: 'var(--ink)' }));
        b.rounds.forEach((o, i) => {
          const y = top + 37 + (i + 1) * rh;
          if (i % 2 === 0) s.appendChild(SG.svg('rect', { x: x0, y: y - rh + 2, width: tw, height: rh - 2, fill: 'var(--grid)', 'fill-opacity': 0.35 }));
          [i + 1, SG.fmt(o.r), o.n].forEach((v, j) => txt(s, x0 + cw * j + cw / 2, y - 8, String(v), { 'text-anchor': 'middle' }));
        });
      });
    }, 180, 'Hyperband bracket tables for eta 3 and R 9');
  }
  /* irace race matrix in the style of the slide illustration (MDA_09 p. 24): last dot = last instance a config was run on */
  const QI_RUNS = [6, 6, 5, 3, 4, 3, 3, 4];
  function figIraceRace(el) {
    return quizFig(el, (s, W, H) => {
      const narrow = W < 520, lx = narrow ? 30 : 44, top = 40, NI = 6;
      const cw = (W - lx - 10) / QI_RUNS.length, rh = (H - top - 10) / NI, rad = Math.max(5, Math.min(cw, rh) * 0.34);
      const cols = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', 'var(--accent)', 'var(--ink)'];
      txt(s, 4, 14, narrow ? 'one race: configs × instances' : `One race: configurations (columns) × instances (rows; in HPO: ${lw4('tasting panels = CV folds', 'drills = CV folds', 'tracks = CV folds', 'CV folds')})`, { fill: 'var(--muted)' });
      s.appendChild(SG.svg('rect', { x: lx - 6, y: top - 6, width: W - lx - 4, height: H - top, rx: 10, fill: 'var(--panel)', stroke: 'var(--grid)' }));
      for (let j = 0; j < NI; j++) txt(s, 4, top + j * rh + rh / 2 + 4, 'I' + (j + 1), { 'font-style': 'italic' });
      QI_RUNS.forEach((n, k) => {
        const x = lx + k * cw + cw / 2;
        txt(s, x, top - 12, '#' + (k + 1), { 'text-anchor': 'middle', 'font-weight': 600 });
        for (let j = 0; j < n; j++) s.appendChild(SG.svg('circle', { cx: x, cy: top + j * rh + rh / 2, r: rad, fill: cols[k], stroke: 'var(--bg)', 'stroke-width': 1 }));
      });
    }, 280, 'irace race matrix of configurations and instances');
  }
  /* CMA-ES: three candidate sampling ellipses on the same rotated valley */
  function figCmaEllipses(el) {
    return quizFig(el, (s, W, H) => {
      const narrow = W < 520, gap = narrow ? 6 : 14, pw = (W - gap * 4) / 3, ph = H - 34, ang = -35;
      const r = SG.rng(77), pts = Array.from({ length: 14 }, () => [SG.randn(r), SG.randn(r)]);
      [['A', 1, 1, 0], ['B', 1.6, 0.62, 0], ['C', 1.75, 0.35, ang]].forEach(([lab, a, b, rot], k) => {
        const x0 = gap + k * (pw + gap), cx = x0 + pw / 2, cy = 30 + ph / 2, sc = Math.min(pw, ph) / 6;
        s.appendChild(SG.svg('rect', { x: x0, y: 24, width: pw, height: ph, rx: 8, fill: 'none', stroke: 'var(--grid)' }));
        txt(s, x0 + 8, 18, lab, { 'font-weight': 700 });
        [0.6, 1.2, 1.8, 2.4].forEach(lv => s.appendChild(SG.svg('ellipse', { cx, cy, rx: lv * sc * 1.25, ry: lv * sc * 0.3, transform: `rotate(${ang} ${cx} ${cy})`, fill: 'none', stroke: 'var(--muted)', 'stroke-opacity': 0.55 })));
        s.appendChild(SG.svg('text', { x: cx, y: cy + 4, 'font-size': 12, 'text-anchor': 'middle', fill: 'var(--good)' }, '★'));
        // current mean m: on the valley axis, away from the optimum
        const t = -1.4 * sc, rad = ang * Math.PI / 180, mx = cx + t * Math.cos(rad), my = cy + t * Math.sin(rad);
        const rr = rot * Math.PI / 180;
        pts.forEach(([u, v]) => {
          const px = u * a * sc * 0.55, py = v * b * sc * 0.55;
          s.appendChild(SG.svg('circle', { cx: mx + px * Math.cos(rr) - py * Math.sin(rr), cy: my + px * Math.sin(rr) + py * Math.cos(rr), r: 2.2, fill: 'var(--c2)', 'fill-opacity': 0.8 }));
        });
        s.appendChild(SG.svg('ellipse', { cx: mx, cy: my, rx: a * sc * 1.1, ry: b * sc * 1.1, transform: `rotate(${rot} ${mx} ${my})`, fill: 'var(--c2)', 'fill-opacity': 0.12, stroke: 'var(--c2)', 'stroke-width': 2 }));
        s.appendChild(SG.svg('circle', { cx: mx, cy: my, r: 3, fill: 'var(--ink)' }));
      });
      if (!narrow) txt(s, W - gap, H - 4, 'grey = contour lines of the loss, ★ = optimum, blue = mutation distribution + samples', { 'text-anchor': 'end', fill: 'var(--muted)' });
    }, 230, 'three candidate mutation distributions on a rotated valley');
  }
  /* critical-difference style rank picture (toy benchmark, made-up numbers) */
  const QCD = [['BOHB', 'BOHB', 1.85], ['BO (GP)', 'GP-BO', 2.25], ['irace', 'irace', 2.6], ['random search', 'RS', 3.75], ['grid search', 'grid', 4.55]];
  function figCD(el) {
    return quizFig(el, (s, W, H) => {
      const narrow = W < 520, m = { l: 24, r: 24 }, ay = 70;
      const xs = SG.scale([1, 5], [m.l, W - m.r]);
      txt(s, 4, 14, narrow ? 'mean ranks, N = 20 tasks' : `Mean rank over N = 20 ${lw4('menus', 'opponents', 'tracks', 'data sets')} (1 = best), Friedman test significant`, { fill: 'var(--muted)' });
      s.appendChild(SG.svg('line', { x1: xs(1), x2: xs(5), y1: ay, y2: ay, stroke: 'var(--ink)', 'stroke-width': 1.5 }));
      for (let k = 1; k <= 5; k++) { s.appendChild(SG.svg('line', { x1: xs(k), x2: xs(k), y1: ay - 6, y2: ay, stroke: 'var(--ink)' })); txt(s, xs(k), ay - 10, String(k), { 'text-anchor': 'middle' }); }
      const cd = 1.36; // q_0.05(k = 5) · sqrt(k(k+1)/(6N)) = 2.728 · 0.5
      s.appendChild(SG.svg('line', { x1: xs(1), x2: xs(1 + cd), y1: 34, y2: 34, stroke: 'var(--bad)', 'stroke-width': 3 }));
      [xs(1), xs(1 + cd)].forEach(x => s.appendChild(SG.svg('line', { x1: x, x2: x, y1: 28, y2: 40, stroke: 'var(--bad)', 'stroke-width': 2 })));
      txt(s, xs(1 + cd) + 6, 38, 'CD = 1.36', { fill: 'var(--bad)' });
      QCD.forEach(([long, short, rk], i) => {
        const x = xs(rk), y = ay + 28 + i * ((H - ay - 50) / QCD.length);
        s.appendChild(SG.svg('circle', { cx: x, cy: ay, r: 4, fill: SG.color(i + 1) }));
        s.appendChild(SG.svg('polyline', { points: `${x},${ay} ${x},${y} ${i < 3 ? x + 10 : x - 10},${y}`, fill: 'none', stroke: SG.color(i + 1), 'stroke-width': 1.5 }));
        txt(s, i < 3 ? x + 14 : x - 14, y + 4, `${narrow ? short : long} (${SG.fmt(rk)})`, { 'text-anchor': i < 3 ? 'start' : 'end' });
      });
    }, 240, 'critical difference diagram of five tuners');
  }

  /* ======================= MODULE ======================= */
  SG.registerModule({
    id: 'hpo-methods',
    order: 8,
    title: 'Advanced HPO: BO, Hyperband & irace',
    short: 'HPO methods',
    lecture: 'MDA_09 · Tutorial 08',
    summary: 'Beyond grid and random search: Bayesian optimization, SMAC, successive halving, Hyperband, BOHB and irace, plus running them in mlr3.',
    goals: [
      'State the HPO problem formally; explain why random beats grid search.',
      'Explain the BO loop, compute EI and LCB, and justify SMAC’s forest.',
      'Run successive halving and Hyperband by hand: brackets and budgets.',
      'Explain irace: racing, Friedman test, elites and its HPO limits.',
      'Pick an HPO method and write its mlr3 code (Tutorial 08).'
    ],
    bigIdea: {
      plain: 'When evaluations are expensive, model the loss to pick the next configuration (BO), or try many configurations cheaply and promote the best (SH, Hyperband, irace).',
      food: 'A head chef picks the next recipe from a taste model (BO), or gives many recipes a spoonful and promotes the best (SH, Hyperband, irace).',
      football: 'A coordinator picks the next play from his film model (BO), or gives 90 camp players a few reps, cutting each round (SH, Hyperband, irace).',
      moto: 'A crew chief picks the next setup from a lap-time model (BO), or gives many setups short runs and advances the fastest (SH, Hyperband, irace).'
    },
    sections: [
      {
        id: 'hpo-definition',
        title: 'Motivation & formal definition of HPO',
        tldr: 'HPO searches for the hyperparameters that minimise the resampled validation loss, using expensive and noisy black-box evaluations.',
        check: { type: 'tf', q: 'Hyperparameters are learned from the training data, just like model parameters.', answer: false, explain: 'Parameters are learned; hyperparameters steer learning and are set before training (and tuned by HPO).' },
        html: `<p>All ML algorithms have <b>hyperparameters</b>.</p>
<ul><li><em>Parameters</em> are learned from the data (e.g. the splits of a decision tree).</li>
<li><em>Hyperparameters</em> influence the learning process itself (e.g. the minimum split size <code>minsplit</code> of a tree).</li></ul>
<p>Authors provide reasonable <b>defaults</b> — good overall, but not optimal on any given problem. <b>Hyperparameter optimization (HPO)</b> = finding a good configuration for the problem at hand.</p>
<div class="formula" data-label="HPO problem (minimise the resampled validation loss)" data-tex="\\lambda^{*} \\in \\operatorname*{arg\\,min}_{\\lambda \\in \\Lambda} \\; \\frac{1}{k} \\sum_{i=1}^{k} L\\left(A_{\\lambda},\\, D_{\\mathrm{train}}^{(i)},\\, D_{\\mathrm{valid}}^{(i)}\\right)">λ* ∈ arg min<sub>λ ∈ Λ</sub> &nbsp; (1/k) Σ<sub>i=1</sub><sup>k</sup> L(A<sub>λ</sub>, D<sub>train</sub><sup>(i)</sup>, D<sub>valid</sub><sup>(i)</sup>)</div>
<ul><li><b>A</b>: ML algorithm to configure; <b>Λ</b>: its hyperparameter space; <b>A<sub>λ</sub></b>: A configured with λ ∈ Λ.</li>
<li><b>D<sub>train</sub><sup>(i)</sup>, D<sub>valid</sub><sup>(i)</sup></b>: i-th train/validation split (e.g. cross-validation), <b>k</b> repetitions.</li>
<li><b>L</b>: loss of interest; L(A<sub>λ</sub>, D<sub>train</sub><sup>(i)</sup>, D<sub>valid</sub><sup>(i)</sup>) = loss of A<sub>λ</sub> trained on D<sub>train</sub><sup>(i)</sup> and evaluated on D<sub>valid</sub><sup>(i)</sup>.</li></ul>
<p>The objective is a <b>black box</b>: no gradient, noisy (depends on the split) and each evaluation means k full model fits — often minutes to weeks.</p>
<p>(The slides follow the HPO chapter of the AutoML book by Feurer &amp; Hutter.)</p>`,
        food: '<p>HPO is finding the <b>kitchen settings</b> λ (oven temperature) with the best <b>average rating over k tasting panels</b>, while the apprentice (algorithm A) learns the dish itself (parameters). The cookbook default is fine on average, not perfect for <em>your</em> oven.</p>',
        football: '<p>HPO is picking the pre-season <b>scheme settings</b> (tempo, blitz rate = hyperparameters) with the lowest average <b>yards allowed (loss L)</b> over k preseason games, while the playbook learned from film is the parameters. The league-default scheme is okay, not optimal against <em>your</em> division.</p>',
        moto: '<p>HPO is finding the <b>setup sheet</b> λ* (preload, gearing, fuel map = hyperparameters) with the lowest <b>average lap time (loss L)</b> over k noisy, expensive test sessions, while rider and ECU learn braking points and fuel trims (parameters). Where it breaks: a real rider is not re-trained from scratch per setup.</p>',
        keyPoints: ['Parameters are learned from data; hyperparameters steer learning and are set beforehand.', 'λ* = arg min over Λ of the mean loss over k train/validation splits.', 'Defaults are good overall but rarely optimal for a specific task.'],
        code: [{ caption: 'The HPO problem as an mlr3 tuning instance (from Module 7 — recap)', src: `library(mlr3verse)
task    = tsk("sonar")
learner = lrn("classif.rpart", minsplit = to_tune(2, 64), cp = to_tune(1e-4, 1e-1, logscale = TRUE))
instance = ti(task = task, learner = learner,
              resampling = rsmp("cv", folds = 3),   # the k train/valid splits
              measures   = msr("classif.ce"),       # the loss L
              terminator = trm("evals", n_evals = 50))` }]
      },
      {
        id: 'baselines',
        title: 'Baselines: grid search vs. random search',
        tldr: 'Grid search suffers the curse of dimensionality, while random search covers each parameter densely and wins when few parameters matter.',
        check: { type: 'mc', q: 'Why does random search beat grid search under low effective dimensionality?', options: ['It uses gradients', 'It tries more distinct values of the important parameters', 'It needs fewer evaluations per value', 'It is deterministic'], answer: 1, explain: 'A grid repeats the same few values per parameter; random search gives every evaluation a new value of the parameter that matters.' },
        html: `<p><b>Why baselines?</b> Quick access to a simple prototype, and a yardstick: how much better are fancy HPO methods than naive ones?</p>
<ul><li><b>Grid search</b>: choose a number of values per parameter and evaluate <em>all combinations</em>.</li>
<li><b>Random search</b>: sample each parameter uniformly at random.</li>
<li><b>Variable scaling</b> (e.g. log-transformation) impacts the performance of <em>both</em> methods (e.g. cp ∈ [10<sup>−4</sup>, 10<sup>−1</sup>] should be sampled on a log scale).</li></ul>
<p><b>Grid search suffers from the curse of dimensionality</b>: only few values can be tested per parameter; the number of samples explodes exponentially (m values for d parameters → m<sup>d</sup> evaluations); the design cannot be expanded easily.</p>
<div class="formula" data-label="Grid size: m values for each of d parameters" data-tex="\\#\\,\\text{evaluations}_{\\text{grid}} = m^{d}">#evaluations (grid) = m<sup>d</sup></div>
<p><b>Random search covers each parameter more densely</b> — especially noticeable with <em>few important and many unimportant parameters</em> (every random point has a new value of the important one, while a 3×3 grid only ever tries 3). It is trivial to parallelize and to extend.</p>
<div class="note">Slide verdict: usually, random search is to be preferred over grid search.</div>`,
        food: '<p>Grid search over oven temperature {160, 180, 200} × salt {low, mid, high} cooks 9 dishes but tastes only 3 temperatures, and salt barely matters. Random search tastes 9 different temperatures with the same 9 dishes, while a 4th setting would blow the grid up to 3<sup>4</sup> = 81.</p>',
        football: '<p>Grid search scripts every combination of 3 snap counts × 3 formations: 9 plays, but only 3 snap counts tested, although snap count is what fools the defense. Random scripting tests 9 different snap counts in the same 9 reps, and extra scheme dimensions do not multiply the work.</p>',
        moto: '<p>Grid search over 3 rear sprockets × 3 preload settings takes 9 runs but times only 3 gearings, and preload barely matters here. Random search times 9 different gearings in the same 9 runs; a 4th knob would make the grid 3<sup>4</sup> = 81 runs.</p>',
        keyPoints: ['Grid needs m^d evaluations and cannot be extended easily.', 'Random search is trivial to parallelize and to extend.', 'Log-scaling (as for cp) matters for both baselines.'],
        code: [{ caption: 'Baselines in mlr3tuning', src: `tnr("grid_search", resolution = 5)   # 5 values per parameter -> 5^d points
tnr("random_search", batch_size = 10)` }],
        viz: [{ title: 'Grid vs. random search when only one parameter matters', caption: 'Count the distinct values of the important x₁ each method tries (green band = high score).', mount: el => mountGridRandom(el) }]
      },
      {
        id: 'explore-exploit',
        title: 'Exploration vs. exploitation',
        tldr: 'Exploration tries new, different configurations; exploitation refines around good ones; good optimizers balance both.',
        check: { type: 'mc', q: 'In the LCB acquisition, what does κ = 0 mean?', options: ['Pure exploitation', 'Pure exploration', 'Random search', 'Grid search'], answer: 0, explain: 'With κ = 0 only the predicted mean counts (exploit); a large κ weights uncertainty (explore).' },
        html: `<p>Every HPO method must balance:</p>
<ul><li><b>Exploration</b>: evaluate novel configurations (very) different from previous ones — find new promising regions.</li>
<li><b>Exploitation</b>: try to improve existing configurations by evaluating similar ones — refine what already works.</li></ul>
<p><b>Random search is limited to exploration</b>: it is fundamentally exploratory and never uses learned knowledge. That is why it is often <em>integrated into other methods</em> to improve their exploration (e.g. interleaved random points in SMAC, random sampling in Hyperband, the random initial design of BO).</p>
<p>In BO the balance is explicit in the acquisition function, e.g. the lower confidence bound (minimised):</p>
<div class="formula" data-label="Lower confidence bound (minimise) — extra, not on the slides" data-tex="\\mathrm{LCB}(\\lambda) = \\mu(\\lambda) - \\kappa\\,\\sigma(\\lambda)">LCB(λ) = μ(λ) − κ·σ(λ)</div>
<p>κ = 0 → pure exploitation (go where the predicted loss μ is lowest), large κ → exploration (go where the uncertainty σ is largest).</p>`,
        food: '<p><b>Exploitation</b> is tweaking the best-rated dish (a pinch more salt); <b>exploration</b> is trying a spice region nobody has tasted. Only tweaking gets stuck at a local favourite; only experimenting (random search) never builds on what the tasters liked.</p>',
        football: '<p><b>Exploitation</b> is running variations of the play that already gained 8 yards; <b>exploration</b> is calling a play this defense has never seen. Only exploiting gets stuck at a local optimum; only exploring (random play-calling) ignores the film.</p>',
        moto: '<p><b>Exploitation</b> is clicking the fastest setup’s rebound damping one notch at a time; <b>exploration</b> is bolting on a radically different gearing nobody has tried. In LCB, κ is how much the crew chief values the unknown: κ = 0 sticks to the timing sheet, large κ tests the untried.</p>',
        keyPoints: ['Random search = pure exploration; it never uses learned knowledge.', 'Random points are often mixed into other methods to boost exploration.', 'LCB κ: 0 → pure exploitation, large κ → exploration.'],
        viz: [{ title: 'Slide κ: where does the next sample go?', caption: 'Raise κ from 0: the next sample jumps from beside the best point to the uncertain right side.', mount: el => mountExplore(el) },
          { title: 'EI vs. LCB: same surrogate, two acquisition functions', caption: 'Same GP fit, two acquisitions rescaled to 0–1: EI has no knob, LCB’s pick moves with κ.', mount: el => mountAcqCompare(el) }]
      },
      {
        id: 'search-spaces',
        title: 'HPO search spaces',
        tldr: 'HPO search spaces mix real, integer, logical and categorical parameters with dependencies, which grids and GP-based BO handle poorly.',
        check: { type: 'tf', q: 'Conditional (dependent) hyperparameters are easy for GP-based Bayesian optimization.', answer: false, explain: 'GP-based BO and grids struggle with mixed and conditional spaces; random search copes easily.' },
        html: `<p>HPO search spaces can be very complex:</p>
<ul><li><b>Data types</b>: real-valued (e.g. <code>cost</code> of <code>"classif.svm"</code>), integer (<code>minsplit</code> of <code>"classif.rpart"</code>), binary (<code>replace</code> of <code>"classif.ranger"</code>), categorical (<code>kernel</code> of <code>"classif.svm"</code>).</li>
<li><b>Dependencies</b> (conditional parameters): e.g. the svm's <code>degree</code> is only active if <code>kernel == "polynomial"</code>.</li></ul>
<p><b>Random search handles this complexity easily</b> (just sample each active parameter); other baseline designs (grid) as well as more sophisticated methods (e.g. a Gaussian process, which needs real-valued inputs and a distance) are <b>harder to adapt</b>.</p>`,
        food: '<p>Kitchen settings come in types: oven temperature (real), eggs (integer), lid on/off (binary), method {bake, fry, steam} (categorical). Steam pressure only matters if method = steam, so tuning it for a fried dish is meaningless.</p>',
        football: '<p>Scheme settings come in types: blitz rate (real), receivers on the route (integer), no-huddle yes/no (binary), base defense {4-3, 3-4, nickel} (categorical). Conditional: linebackers dropping in the 3-4 zone blitz only exist if base defense = 3-4.</p>',
        moto: '<p>The setup sheet mixes types: tyre pressure (real), sprocket teeth (integer), quickshifter on/off (binary), compound {soft, medium, hard, wet} (categorical). The rain traction-control level only matters with the “rain” fuel map, and a GP needs a distance: how far is “soft” from “wet”?</p>',
        keyPoints: ['Example: svm <code>degree</code> is active only if <code>kernel == "polynomial"</code>.', 'Random search simply samples each active parameter.', 'A GP needs real-valued inputs and a distance between values.'],
        code: [{ caption: 'Mixed and conditional search space with paradox::ps()', src: `library(paradox)
search_space = ps(
  cost   = p_dbl(1e-4, 1e4, logscale = TRUE),
  kernel = p_fct(c("linear", "polynomial", "radial")),
  degree = p_int(2, 5, depends = kernel == "polynomial")
)` }]
      },
      {
        id: 'evolutionary',
        title: 'Evolutionary algorithms for HPO',
        tldr: 'Evolutionary algorithms such as CMA-ES are strong for real-valued spaces with cheap evaluations and adapt well to mixed spaces.',
        check: { type: 'mc', q: 'When is CMA-ES a good choice?', options: ['Only categorical parameters', 'Very few, expensive evaluations', 'Real-valued parameters and cheap evaluations', 'Only when fidelities exist'], answer: 2, explain: 'CMA-ES needs many evaluations, so it suits cheap, real-valued problems.' },
        html: `<p>You already know evolutionary algorithms (EAs) from the optimization chapter. For HPO:</p>
<ul><li><b>CMA-ES</b> is very competitive in <b>real-valued spaces with cheap evaluations</b> (hundreds+ evaluations affordable).</li>
<li>EAs can generally be <b>adapted well to diverse search spaces</b> (mutation/recombination operators for integer, categorical, … parameters).</li></ul>
<p>In mlr3tuning: <code>tnr("cmaes")</code> (real-valued parameters only).</p>`,
        food: '<p>An EA kitchen cooks a <b>population</b> of recipe variants, keeps the best-rated, then mutates and recombines them into the next generation. Great when test dishes are cheap (a quick sauce), wasteful when each is a 12-hour roast.</p>',
        football: '<p>An EA runs many scheme variants through cheap scrimmage periods, keeping the best, tweaking them (mutation) and mixing concepts (recombination) each generation. It works when reps are cheap; when each evaluation is a full game, BO is more sample-efficient.</p>',
        moto: '<p>An EA test day runs a <b>fleet of bikes</b>: keep the fastest setups, tweak a few clicks (mutation), swap suspension and gearing between bikes (recombination), repeat. CMA-ES shines with cheap simulator laps; for full race weekends use a sample-efficient crew chief (BO).</p>',
        keyPoints: ['mlr3tuning: tnr("cmaes"), real-valued parameters only.', 'Needs hundreds+ evaluations, so a poor fit for expensive models.'],
        code: [{ caption: 'CMA-ES tuner', src: `tnr("cmaes")   # requires numeric (real-valued) search space` }]
      },
      {
        id: 'bayesian-optimization',
        title: 'Bayesian optimization (SMBO): surrogate + acquisition',
        tldr: 'Bayesian optimization fits a surrogate with uncertainty and picks the next configuration by maximizing an acquisition function such as EI.',
        check: { type: 'mc', q: 'What is the role of the acquisition function in BO?', options: ['Fit the surrogate to the archive', 'Choose the next configuration, trading off exploration and exploitation', 'Estimate final generalization error', 'Decide the resampling'], answer: 1, explain: 'The acquisition (e.g. EI) uses surrogate mean and uncertainty to decide where to evaluate next.' },
        html: `<p><b>Motivation:</b> a single evaluation can be very expensive (hours to weeks) → you can only afford a few, and each should be as effective as possible.</p>
<p><b>Bayesian Optimization (BO)</b> a.k.a. <b>Sequential Model-Based Optimization (SMBO)</b>:</p>
<ol><li>Fit a fast-to-evaluate <b>surrogate model</b> of the performance function on the already evaluated configurations — <b>with an uncertainty estimate</b> (mean μ(λ) and standard deviation σ(λ)).</li>
<li>Optimize a criterion on the surrogate, the <b>acquisition function</b>, to find the next promising configuration.</li>
<li><b>Evaluate</b> that configuration (the expensive step), add it to the archive, refit — <b>repeat until the budget is depleted</b>.</li></ol>
<p>It starts from an <b>initial design</b> (e.g. random or LHS points). Optimizing the acquisition function is cheap because it only queries the surrogate.</p>
<div class="formula" data-label="Expected Improvement (maximise); the slide writes the configuration as x" data-tex="\\mathrm{EI}(x) = \\mathbb{E}\\left[\\max\\left(f_{\\min} - \\hat{f}(x),\\; 0\\right)\\right]">Expected Improvement: EI(x) = E[ max(f<sub>min</sub> − f̂(x), 0) ]</div>
<p>f<sub>min</sub> = best loss observed so far; f̂(λ) ~ N(μ(λ), σ²(λ)) = surrogate prediction. With a Gaussian prediction it has the closed form</p>
<div class="formula" data-label="EI in closed form for a Gaussian prediction N(μ, σ²); Φ = normal CDF, φ = normal density — extra, not on the slides" data-tex="\\mathrm{EI}(\\lambda) = \\big(f_{\\min} - \\mu(\\lambda)\\big)\\,\\Phi(z) + \\sigma(\\lambda)\\,\\varphi(z), \\qquad z = \\frac{f_{\\min} - \\mu(\\lambda)}{\\sigma(\\lambda)}">EI(λ) = (f<sub>min</sub> − μ)·Φ(z) + σ·φ(z), &nbsp; z = (f<sub>min</sub> − μ)/σ</div>
<p>EI is the most prominent acquisition function: good empirical performance and theoretical properties, and an <b>automatic trade-off</b>:</p>
<ul><li>exploration: large σ raises the σφ term;</li>
<li>exploitation: low μ raises the first term.</li></ul>
<p>Alternative: the lower confidence bound (minimize), with explicit exploration weight κ:</p>
<div class="formula" data-label="Lower confidence bound (minimise); κ = exploration weight — extra, not on the slides" data-tex="\\mathrm{LCB}(\\lambda) = \\mu(\\lambda) - \\kappa\\,\\sigma(\\lambda)">LCB(λ) = μ(λ) − κσ(λ)</div>
<p><b>Real-valued problems ("classical" BO):</b> surrogate = <b>Gaussian process</b> (a.k.a. <b>Kriging</b>) — in a nutshell, a probability distribution over regression models; its posterior gives μ and σ, which shrink to the observed values (σ ≈ 0) at evaluated points and widen in between.</p>
<div class="note">Illustration slide (iterations 2–4): black dots = observations, solid line = posterior mean, blue band = posterior uncertainty, dashed = true objective, orange = acquisition function; its maximum (×) is the next evaluation, which then becomes a new observation and the band collapses there.</div>`,
        food: '<p>The head chef keeps a <b>taste model</b> (surrogate) that predicts each untried variant’s rating (μ) and his uncertainty (σ). He cooks only the variant with the highest <b>EI</b>, updates the model and repeats until the budget is gone.</p>',
        football: '<p>The <b>offensive coordinator</b> models the defense from film (surrogate), predicting each play’s expected yards (μ) and uncertainty (σ). He calls the play with the highest <b>expected improvement</b>, and the costly snap’s film updates the model.</p>',
        moto: '<p>The <b>crew chief</b> keeps a <b>lap-time model</b> (surrogate) that predicts each untested setup’s lap time (μ) and uncertainty (σ). He sends the rider out on the highest-EI setup and updates the model; real lap times are noisy, so σ never fully collapses.</p>',
        keyPoints: ['EI(λ) = E[max(f_min − f̂(λ), 0)]: automatic exploration/exploitation trade-off.', 'Classical BO: Gaussian process (Kriging) surrogate for real-valued spaces.', 'Use when evaluations are expensive and few; start from an initial design.'],
        viz: [{ title: 'Bayesian optimization on a 1D function (real GP + EI / LCB)', caption: 'Press “Next evaluation” and compare EI with LCB at κ = 0 (greedy) and κ = 4 (exploratory); band = μ ± 2σ.', mount: el => mountBO(el) },
          { title: 'Lens picture: the next try goes where the predicted gain is highest', caption: 'The hill is the expected improvement: evaluate at its peak and watch it collapse.', mount: el => mountLensBO(el) }]
      },
      {
        id: 'smac',
        title: 'SMAC: random forests as surrogate',
        tldr: 'SMAC is Bayesian optimization with a random forest surrogate, so it handles categorical, integer and conditional parameters naturally.',
        check: { type: 'mc', q: 'Where does SMAC get its uncertainty estimate σ?', options: ['From the variance across the trees', 'From a Gaussian process kernel', 'From the temperature', 'From the grid resolution'], answer: 0, explain: 'The random forest\'s trees give different predictions; their variance serves as σ.' },
        html: `<p><b>Problem:</b> most HPO problems are <em>not</em> real-valued (integers, categoricals, conditional parameters). There are ways to transform them into real-valued problems, but the complex HPO search spaces are not well represented that way (a GP needs a meaningful distance between "radial" and "polynomial").</p>
<p><b>Other solution: change the surrogate model</b> → <b>random forest</b> as surrogate = <b>Sequential Model-based Algorithm Configurator (SMAC)</b> [Hutter, Hoos &amp; Leyton-Brown 2011].</p>
<ul><li>Trees split natively on categorical and integer parameters and handle inactive (conditional) parameters.</li>
<li>Uncertainty σ(λ) comes from the spread of the individual trees’ predictions.</li>
<li>Rest of the loop (acquisition function e.g. EI, evaluate, refit) is the same as BO.</li></ul>
<p>In Tutorial 08 the same idea is used in mlr3mbo: <code>srlrn(lrn("regr.ranger"))</code> as surrogate.</p>`,
        food: '<p>SMAC’s chef replaces the GP taste model with a <b>panel of many tasters (random forest)</b>, each with simple yes/no rules. Their average gives μ, their disagreement gives σ, and no “distance” between bake and steam is needed.</p>',
        football: '<p>SMAC swaps the OC’s smooth defensive model for a <b>room of scouts (random forest)</b>, each with if-then rules about formations and personnel. Their average predicted yards = μ, their disagreement = σ, and categorical calls like Cover 2 versus Cover 3 are no problem.</p>',
        moto: '<p>SMAC swaps the GP crew chief for a <b>room of veteran mechanics (random forest)</b>, each with if-then rules like “soft tyre and track &gt; 40 °C → +0.4 s”. Their average lap time = μ, their disagreement = σ, and the EI → run → update loop stays the same.</p>',
        keyPoints: ['σ = spread (variance) of the individual trees’ predictions.', 'Rest of the loop (EI, evaluate, refit) is the same as BO.', 'Recommended for complex/conditional spaces (alongside TPE).'],
        code: [{ caption: 'SMAC-like surrogate in mlr3mbo', src: `library(mlr3mbo)
surrogate = srlrn(lrn("regr.ranger", predict_type = "se", keep.inbag = TRUE))` }]
      },
      {
        id: 'multifidelity',
        title: 'Multifidelity optimization',
        tldr: 'Multifidelity methods evaluate many configurations cheaply (few epochs, a data fraction) and stop bad ones early.',
        check: { type: 'tf', q: 'Multifidelity optimization assumes that performance at a low budget correlates with performance at the full budget.', answer: true, explain: 'Otherwise stopping configurations early on a small budget would throw away good ones.' },
        html: `<p>A full evaluation of a configuration can be very expensive — but many algorithms can be evaluated with <b>varying budgets (fidelities)</b>:</p>
<ul><li>number of training cycles (epochs, boosting rounds) or number of decision trees,</li>
<li>a reduced number of evaluated resampling folds,</li>
<li>a reduced training data set (subsampling — used in Tutorial 08 via <code>po("subsample")</code>).</li></ul>
<div class="note"><b>Core idea:</b> evaluating more configurations with lower budgets speeds up HPO by terminating bad configurations early; thus it allows better optimization with a limited overall budget.</div>
<p>Slide illustration (horse training, mlr3 book): instead of fully training 4 horses, train 8 for a short time, then keep training only the promising ones — <b>with the same resources, twice as many “horses” can be evaluated!</b></p>
<p>Implicit assumption: low-fidelity performance is <b>informative</b> about (correlated with) high-fidelity performance.</p>`,
        food: '<p>Instead of cooking 4 full banquet plates, give <b>8 recipes a cheap spoonful tasting</b> and only plate the promising ones. Same ingredient budget, twice as many recipes, but only if the spoonful predicts the full plate.</p>',
        football: '<p>Instead of giving 4 rookies full preseason games, give <b>8 rookies a handful of practice reps</b> and promote only the promising ones. Same total snaps, twice as many players, assuming practice reps predict game performance.</p>',
        moto: '<p>Instead of running 4 setups for full race distance, give <b>8 setups a 3-lap run</b> and send only the promising ones out for long runs. Where it breaks: tyre wear, since quick for 3 laps may cook the rear tyre over 20.</p>',
        keyPoints: ['Fidelities: epochs, #trees, #folds, data fraction (<code>po("subsample")</code>).', 'Same resources: train 8 “horses” briefly instead of 4 fully.', 'Assumes low-budget performance correlates with full-budget performance.'],
      },
      {
        id: 'successive-halving',
        title: 'Successive halving (SH)',
        tldr: 'Successive halving keeps the best 1/η of configurations at each stage and multiplies their budget by η.',
        check: { type: 'mc', q: 'Successive halving starts 27 configurations with η = 3. How many advance after the first stage?', options: ['3', '13', '9', '1'], answer: 2, explain: 'The top 1/η = 1/3 survive: 27 / 3 = 9, each with η times more budget.' },
        html: `<p><b>Given:</b> one learner with a "budget" parameter, a set of initial configurations, a final budget R.</p>
<ol><li>Start <b>all configurations with a small fraction</b> of the budget.</li>
<li><b>Discard the half</b> with the worst performance, <b>double the budget</b> for the rest.</li>
<li>Repeat until the final budget is reached.</li></ol>
<p>Illustration slide: 8 configs at 12.5% budget → 4 at 25% → 2 at 50% → 1 at 100%.</p>
<p><b>Parameters</b>:</p>
<ul><li><b>η: budget factor</b> — after each stage the budget is <em>multiplied</em> by η and the number of active configurations <em>divided</em> by η (keep the top 1/η). Conventional halving: η = 2; more effective default: <b>η = 3</b>.</li>
<li><b>R: final (maximum) budget</b>, relative to the minimum budget (assumed to be 1).</li></ul>
<div class="formula" data-label="SH stage i: configs and budget per config (min budget 1)" data-tex="n_i = n_0\\,\\eta^{-i}, \\qquad r_i = \\eta^{\\,i}, \\qquad i = 0,\\dots,k,\\quad k = \\lfloor \\log_{\\eta} R \\rfloor">stage i (i = 0…k, k = ⌊log<sub>η</sub> R⌋): &nbsp; n<sub>i</sub> = n<sub>0</sub>·η<sup>−i</sup>, &nbsp; r<sub>i</sub> = η<sup>i</sup> (min budget 1)</div>
<div class="formula" data-label="SH total used budget (re-training, one config at max budget)" data-tex="\\text{budget}_{\\mathrm{SH}} = \\left(\\lfloor \\log_{\\eta} R \\rfloor + 1\\right) \\cdot R">total used budget: (⌊log<sub>η</sub> R⌋ + 1) · R</div>
<p>Each stage costs ≈ R (n<sub>i</sub>·r<sub>i</sub> = η<sup>k−i</sup>·η<sup>i</sup> = R when n<sub>0</sub> = R), and there are ⌊log<sub>η</sub> R⌋+1 stages. The formula <b>assumes re-training</b> when the budget increases (no warm start), and that <b>one configuration is evaluated for the maximum budget</b>.</p>
<div class="trap">SH’s weakness: its result strongly depends on how well the <em>initial short training</em> captures final performance — a slow starter can be cut in round 1 (see “Reveal full-budget truth” in the widget).</div>`,
        food: '<p>Successive halving is a <b>tasting tournament</b>: 27 recipes get a spoonful, the best third (η = 3) a small bowl, the best 3 a full plate. Danger: a stew that needs long simmering tastes bland as a spoonful and is thrown out too early.</p>',
        football: '<p>Successive halving is <b>training-camp cuts</b>: everyone gets a few reps, and only the top third (η = 3) earn more reps each round. Danger: a raw rookie who would develop late gets cut after day one.</p>',
        moto: '<p>Successive halving is <b>qualifying</b>: 27 setups get a short session, the fastest third (η = 3) get 3× the laps, the fastest 3 get 9×, and every round costs the same 27 laps. Danger: a setup that needs heat in the tyres is slow on one lap and gets knocked out in Q1.</p>',
        keyPoints: ['η = 2 is classic halving; η = 3 is the recommended default.', 'Total budget (⌊log_η R⌋+1)·R, assuming re-training and one config at R.', 'Weakness: slow starters get cut if early performance misleads.'],
        viz: [{ title: 'Successive halving with simulated learning curves', caption: 'Press “Next round”: the top ⌊n/η⌋ survive with η× budget; crossing curves are slow starters.', mount: el => mountSH(el) },
          { title: 'Lens picture: qualifying rounds — only the top 1/η advance', caption: '9 items, η = 3, budgets ×1, ×3, ×9: every round costs the same total.', mount: el => mountLensSH(el) }]
      },
      {
        id: 'hyperband',
        title: 'Hyperband (HB) and its brackets',
        tldr: 'Hyperband runs several successive-halving brackets that trade off the number of configurations against their starting budget.',
        check: { type: 'mc', q: 'Bracket s = 0 of Hyperband corresponds to', options: ['The most aggressive successive halving', 'Random search at full budget', 'Bayesian optimization', 'Grid search'], answer: 1, explain: 'With s = 0 there is a single stage: few configurations, all evaluated at the maximal budget R.' },
        html: `<p>Despite a given minimum budget, SH’s performance strongly depends on how well the initial training phase captures final performance. <b>Hyperband</b> [Li et al. 2017] alleviates this by running <b>multiple brackets</b>:</p>
<ul><li>each bracket is a run of SH, but with <b>one stage fewer</b> (longer initial training phase) than the previous one;</li>
<li>the <b>budget used per bracket is kept constant</b>;</li>
<li>like SH, HB relies on the <b>sampling technique</b> for the initial parameter values (random search by default).</li></ul>
<div class="formula" data-label="Number of brackets − 1 (bracket formulas from the Hyperband paper; the slides show only the figure)" data-tex="s_{\\max} = \\lfloor \\log_{\\eta} R \\rfloor">s<sub>max</sub> = ⌊log<sub>η</sub> R⌋</div>
<div class="formula" data-label="Bracket s = s_max, …, 0: initial configs n and initial budget r" data-tex="n = \\left\\lceil \\frac{s_{\\max} + 1}{s + 1}\\, \\eta^{s} \\right\\rceil, \\qquad r = R\\,\\eta^{-s}">n = ⌈(s<sub>max</sub>+1)/(s+1) · η<sup>s</sup>⌉, &nbsp; r = R·η<sup>−s</sup></div>
<div class="formula" data-label="Inside a bracket (one SH run), stage i = 0, …, s" data-tex="n_i = \\left\\lfloor n\\, \\eta^{-i} \\right\\rfloor, \\qquad r_i = r\\, \\eta^{\\,i}">n<sub>i</sub> = ⌊n·η<sup>−i</sup>⌋, r<sub>i</sub> = r·η<sup>i</sup></div>
<p>Slide table (η = 2, R = 8, s<sub>max</sub> = 3):</p>
<table><tr><th>bracket</th><th>stage: budget / n</th></tr>
<tr><td>s = 3</td><td>1/8 → 2/4 → 4/2 → 8/1</td></tr>
<tr><td>s = 2</td><td>2/6 → 4/3 → 8/1</td></tr>
<tr><td>s = 1</td><td>4/4 → 8/2</td></tr>
<tr><td>s = 0</td><td>8/4 (= plain random search at full budget)</td></tr></table>
<p>Check: s = 2 → n = ⌈4/3·4⌉ = ⌈5.33⌉ = 6, r = 8/4 = 2. Every bracket costs 32 = (s<sub>max</sub>+1)·R; total 4·32 = 128 = (3+1)²·8.</p>`,
        food: '<p>Hyperband runs <b>several tasting tournaments with different starting portions</b>, from 8 recipes on a spoonful to 4 full plates with no cuts. Each uses the same food, so slow-simmering stews are still caught by the patient tournaments.</p>',
        football: '<p>Hyperband runs <b>several camp cut schedules with different initial reps</b>, from 8 players on 1 rep to 4 players on a full workload with no cuts. Each uses the same total reps, so late bloomers get a fair shot in the patient schedules.</p>',
        moto: '<p>Hyperband runs <b>several qualifying formats with different starting session lengths</b>: with η = 2, R = 8, from 8 setups on 1 lap to 4 setups on the full 8 laps (= random search). Every format costs 32 laps, so setups needing warm-up laps still get a fair shot.</p>',
        keyPoints: ['s_max = ⌊log_η R⌋; n = ⌈(s_max+1)/(s+1)·η^s⌉; r = R·η^−s.', 'Each bracket: one stage fewer, same budget; s = 0 is random search.', 'η=2, R=8: (n, r) = (8,1), (6,2), (4,4), (4,8).'],
        viz: [{ title: 'Hyperband bracket calculator', caption: 'Choose R and η to see every bracket’s stages; note the roughly equal models per budget level.', mount: el => mountHB(el) },
          { title: 'Bracket heatmap: brackets × budget levels', caption: 'Cells show n_i × r_i; equal row sums mean a constant budget per bracket.', mount: el => mountHBHeat(el) }]
      },
      {
        id: 'hyperband-properties',
        title: 'Properties of Hyperband & BOHB',
        tldr: 'Hyperband is exploration-heavy because it samples configurations randomly; BOHB replaces this with BO-guided sampling.',
        check: { type: 'mc', q: 'What does BOHB add to Hyperband?', options: ['More brackets', 'Gradient information', 'A grid over the budget', 'Model-based (BO) sampling of new configurations'], answer: 3, explain: 'BOHB keeps Hyperband\'s multifidelity schedule but samples configurations with Bayesian optimization instead of randomly.', lens: { food: 'The taste model chooses which recipes enter the tournaments.', football: 'The scouting model picks which players get invited to camp.', moto: 'The crew chief’s lap-time model picks which setups enter qualifying.' } },
        html: `<ul><li>Performs very well where adaptive allocation works well (strong focus on <b>exploration</b> — many random configs).</li>
<li>Increasing budget per configuration in later brackets <b>covers situations where longer runs are necessary</b>.</li>
<li><b>Approximately the same number of models trained on each budget</b> (η = 2, R = 8: 8 models at budget 1, 10 at 2, 9 at 4, 8 at 8).</li>
<li><b>Total used budget</b> = number of brackets × budget per bracket:<div class="formula" data-label="Hyperband total used budget" data-tex="\\text{budget}_{\\mathrm{HB}} = \\left(\\lfloor \\log_{\\eta} R \\rfloor + 1\\right)^{2} \\cdot R">(⌊log<sub>η</sub> R⌋ + 1)² · R</div></li>
<li>State of the art: <b>BOHB</b> [Falkner et al. 2018] combines BO and HB — HB enables multifidelity optimization, <b>BO guides the sampling</b> of new configurations (in later brackets) instead of pure random sampling.</li></ul>
<div class="trap">HB itself does not learn where good configurations are — the sampling is random. "Learning" the sampling distribution is what BOHB adds.</div>`,
        food: '<p>Hyperband’s tournaments never learn which <em>kind</em> of recipe wins, because every new recipe is drawn at random. <b>BOHB</b> lets the taste model (BO) pick which recipes enter later tournaments; the food bill stays (s<sub>max</sub>+1)²·R.</p>',
        football: '<p>Plain Hyperband invites random tryout players to every camp schedule. <b>BOHB</b> lets the scouting model (BO) pick whom to invite to later camps, based on who did well so far.</p>',
        moto: '<p>Hyperband enters setups into each qualifying format <b>at random</b>, so it never learns which <em>kind</em> of setup is fast. <b>BOHB</b> lets the crew chief’s lap-time model (BO) choose setups for later formats; the track-time bill stays (s<sub>max</sub>+1)²·R.</p>',
        keyPoints: ['Total budget: (⌊log_η R⌋+1)²·R.', 'About the same number of models trained on each budget level.', 'BOHB (Falkner et al. 2018) is recommended when fidelities exist.'],
        viz: [{ title: 'Anytime performance: random search vs. BO vs. Hyperband', caption: 'Toy problem: best-so-far regret against budget spent for random search, BO and Hyperband.', mount: el => mountAnytime(el) }]
      },
      {
        id: 'irace',
        title: 'Iterated racing (irace)',
        tldr: 'irace races configurations over instances, drops significantly worse ones via a Friedman test, and samples new configurations around the elites.',
        check: { type: 'tf', q: 'In this code, irace treats one resampling iteration (one of the 5 CV folds) as a problem instance.', code: `instance = ti(task = tsk("sonar"),
  learner = lrn("classif.rpart", cp = to_tune(1e-4, 1e-1, logscale = TRUE)),
  resampling = rsmp("cv", folds = 5), measures = msr("classif.ce"),
  terminator = trm("evals", n_evals = 200))
tnr("irace")$optimize(instance)`, answer: true, explain: 'Configurations are evaluated instance by instance, i.e. fold by fold, and losers are dropped early.' },
        html: `<p><b>irace</b> [López-Ibáñez et al. 2016] is another advanced tool for (multifidelity) algorithm configuration; it uses <b>statistical tests</b> to identify and stop bad configurations.</p>
<p><b>Racing</b> (one race):</p>
<ul><li>Sequentially evaluate <b>problem instances</b> (in randomized order) for each configuration.</li>
<li>After each instance (except the first few): <b>rank-based statistical test (Friedman test)</b>.</li>
<li><b>Significantly worse</b> configurations are stopped.</li>
<li>The race ends after a pre-defined number of instances.</li>
<li>Outcome: set of best configurations that cannot be distinguished statistically (<b>elites</b>).</li></ul>
<p><b>Iterated racing</b>: we are not finished after one race!</p>
<ul><li>New configurations and instances are sampled for the next race.</li>
<li>irace implements an <b>Estimation of Distribution Algorithm (EDA)</b> that adapts the sampling to the previous race’s winners: distributions centred on elites (normal for numeric, discrete probabilities for categorical) that get narrower over time.</li>
<li>Termination when the budget runs out.</li></ul>
<p>Friedman test: rank the k alive configs on each of n instances; R̄<sub>j</sub> = mean rank of config j. Under H<sub>0</sub> (all configs equal):</p>
<div class="formula" data-label="Friedman statistic (rank-based), compared with χ² with k−1 df — extra; the slides only name the test" data-tex="T = \\frac{12\\,n}{k(k+1)} \\sum_{j=1}^{k} \\left(\\bar{R}_j - \\frac{k+1}{2}\\right)^{2} \\;\\sim\\; \\chi^{2}_{k-1}">T = 12n / (k(k+1)) · Σ<sub>j</sub> (R̄<sub>j</sub> − (k+1)/2)² &nbsp;~&nbsp; χ²<sub>k−1</sub></div>
<p><b>Illustration slide</b>: matrix of configurations (coloured dots) × instances I<sub>1</sub>…I<sub>6</sub> — columns stop when a config is eliminated; survivors (blue, green) become elites, and new configurations are sampled from distributions centred at them (normal curves / bar charts in the figure), then the next race starts.</p>
<p><b>irace for HPO</b>:</p>
<ul><li>Its statistical tests are <b>more powerful</b> than terminating the current worst runs at pre-defined points (as SH does).</li>
<li>But irace requires the notion of a <b>problem instance</b>: in HPO, instance = <b>a single resampling iteration</b> (e.g. one CV fold). Other notions of "budget" (epochs, data fraction) cannot be applied easily.</li>
<li>The <b>budget of one race is not known in advance</b> (in contrast to Hyperband’s brackets) — it depends on when the tests eliminate.</li></ul>
<details><summary>More detail: how the widget simplifies irace</summary><p>Real irace uses Friedman + Conover post-hoc pairwise tests. The widget (1 parameter, 8 configs, 10 instances) uses Friedman (χ², α = 0.05) + the Nemenyi critical difference CD = q<sub>α</sub>·√(k(k+1)/(6n)): configs whose mean rank R̄ exceeds the best by more than CD are cut.</p><p>“Next iteration” keeps 2 elites (★) and samples 6 new configs from normals centred at them (shrinking sd).</p></details>`,
        food: '<p>irace is a <b>cooking competition</b>: every recipe cooks for judge 1, judge 2, … (instances), and recipes statistically worse by rank (Friedman test) are sent home. Next season, new contestants cook variations of the finalists’ recipes (EDA sampling around elites).</p>',
        football: '<p>irace is a <b>tryout race</b>: every player runs drill after drill (instances), and anyone statistically worse by per-drill ranks (Friedman test) is cut. Survivors are the elites, next year’s scouts look for similar profiles, and nobody knows in advance how many drills a tryout takes.</p>',
        moto: '<p>irace is <b>heats across different tracks</b> (instances): setups statistically slower by finishing ranks (Friedman test) are eliminated, and next season’s bikes are variations of the survivors. In HPO a “track” = one CV fold; “number of laps” cannot easily serve as an instance.</p>',
        keyPoints: ['HPO instance = one resampling iteration (one CV fold).', 'Rank tests are more powerful than SH’s fixed cut points.', 'Race budget is unknown in advance, unlike Hyperband brackets.'],
        code: [{ caption: 'irace in mlr3tuning', src: `tuner = tnr("irace")   # instances = resampling iterations of the tuning instance
# typically used with a terminator on the number of evaluations, e.g. trm("evals", n_evals = 200)` }],
        viz: [{ title: 'An irace race, instance by instance', caption: 'After instance 5 a Friedman test cuts significantly worse configs (✕), simplified with a Nemenyi critical difference.', mount: el => mountIrace(el) },
          { title: 'Lens picture: a race of items across instances', caption: '6 candidates race over 8 instances; from instance 3 a Friedman test knocks out worse ones (✕).', mount: el => mountLensIrace(el) }]
      },
      {
        id: 'recommendations',
        title: 'Recommendations, mlr3 packages & wrap-up',
        tldr: 'Choose the optimizer by problem: BOHB with fidelities, GP-BO for expensive real-valued, CMA-ES for cheap real-valued, SMAC/TPE for conditional spaces.',
        check: { type: 'mc', q: 'Mixed, conditional search space and no fidelity parameter: what is recommended?', options: ['Grid search', 'SMAC or TPE', 'CMA-ES', 'GP-based BO'], answer: 1, explain: 'Random-forest (SMAC) or TPE surrogates handle categorical and conditional parameters well.' },
        html: `<p><b>Recommendations for HPO in practice</b> (Feurer &amp; Hutter):</p>
<ol><li>If <b>multiple fidelities</b> can be used → <b>BOHB</b>.</li>
<li>Else, if <b>all parameters are real-valued</b>: expensive evaluations → <b>BO with Gaussian processes</b>; cheap evaluations (more than hundreds) → <b>CMA-ES</b>.</li>
<li>Else, for <b>complex and conditional</b> search spaces → <b>SMAC</b> or TPE (not discussed).</li></ol>
<p><b>HPO in mlr3:</b></p>
<table><tr><th>package</th><th>provides</th></tr>
<tr><td><code>mlr3tuning</code></td><td>CMA-ES, irace and baselines (grid/random search), among others</td></tr>
<tr><td><code>mlr3hyperband</code></td><td>Hyperband (and successive halving)</td></tr>
<tr><td><code>mlr3mbo</code></td><td>Bayesian optimization</td></tr>
<tr><td><code>mlr3tuningspaces</code></td><td>common HPO search spaces for mlr3 learners</td></tr></table>
<p><b>Wrap-up:</b></p>
<ul><li>Baselines: random search is often more suitable than grid search.</li>
<li>BO is an efficient optimizer for expensive evaluations; SMAC is effective for complex search spaces.</li>
<li>Multifidelity: SH &amp; HB allow fast exploration of the search space; irace relies on statistical tests for early termination.</li></ul>`,
        food: '<p>Picking the kitchen strategy: if spoonful tastings are informative, run tasting tournaments guided by a taste model (BOHB). Otherwise use a careful taste model for expensive roasts (GP-BO), evolve cheap sauces (CMA-ES), or ask rule-based tasters for categorical recipes (SMAC).</p>',
        football: '<p>Choosing the front-office process: if practice reps predict game performance, run model-guided camp cut schedules (BOHB). Otherwise use model-based play testing for costly games (GP-BO), evolve variants in cheap scrimmages (CMA-ES), or use the rule-based scout room for conditional playbooks (SMAC).</p>',
        moto: '<p>Picking the test programme: if short runs are informative, run model-guided qualifying formats (BOHB). Otherwise use a GP crew chief for expensive test days (GP-BO), an evolving fleet for cheap simulator laps (CMA-ES), or the rule-based mechanics for categorical choices (SMAC).</p>',
        keyPoints: ['mlr3tuning: CMA-ES, irace, grid/random; mlr3hyperband: SH and Hyperband.', 'mlr3mbo: BO; mlr3tuningspaces: common search spaces for learners.', '“Cheap” for CMA-ES means hundreds+ evaluations are affordable.']
      },
      {
        id: 'tutorial-ex1',
        title: 'Tutorial 08 · Exercise 1: Hyperband on bike_sharing',
        tldr: 'Hyperband needs a budget hyperparameter, here the subsample fraction tagged "budget", and scores are only comparable at the same budget.',
        check: { type: 'tf', q: 'In the Hyperband archive below (illustrative numbers), the RMSE at frac = 1/27 can be directly compared with the RMSE at frac = 1.', code: `library(data.table)
as.data.table(instance$archive)[, .(subsample.frac, regr.rmse)]`, output: `   subsample.frac regr.rmse
1:     0.03703704 151.88231
2:     0.11111111 118.40217
3:     0.33333333  83.12764
4:     1.00000000  52.30871`, answer: false, explain: 'Models trained on less data usually score worse; only compare scores obtained at the same budget.' },
        html: `<p><b>Task:</b> tune <code>regr.rpart</code> inside a preprocessing pipeline on <code>tsk("bike_sharing")</code> with Hyperband, using the data fraction of <code>po("subsample")</code> as the budget.</p>
<ol type="a"><li><b>Familiarize</b>: regression task, target <code>count</code> (rentals per hour), ~17 000 rows; features include a <code>date</code> stored as <em>character</em>, plus factors/logicals/numerics (season, holiday, hour, weather, temperature, humidity, …).</li>
<li><b>Train rpart directly</b>: fails — <code>regr.rpart</code> does not support <code>character</code> features (error about unsupported feature types).</li>
<li><b>Robustify</b>: <code>ppl("robustify", task, learner)</code> builds a pipeline that converts characters to factors, imputes missing values, collapses/encodes factors etc. — exactly what the given learner needs.</li>
<li><b>Budget</b>: prepend <code>po("subsample")</code>; its <code>frac</code> (fraction of rows used) is the fidelity. Combine <code>subsample %&gt;&gt;% robustify %&gt;&gt;% learner</code> and wrap with <code>as_learner()</code>.</li>
<li><b>Search space</b>: <code>minsplit</code>, <code>cp</code> and <code>subsample.frac</code> with <code>tags = "budget"</code>. With η = 3 choose frac ∈ [3<sup>−3</sup>, 1] → R = 27, s<sub>max</sub> = 3.</li>
<li><b>Optimize</b> with <code>tnr("hyperband", eta = 3)</code>, measure RMSE, holdout resampling.</li>
<li><b>Extract &amp; interpret</b>: <code>instance$result</code>; the archive columns <code>bracket</code>/<code>stage</code> show where each config was evaluated.</li></ol>
<div class="note">Suggested solution, not official (no official solutions were published for Tutorial 08).</div>
<p><b>Interpretation hints:</b></p>
<ul><li>RMSE is in "bikes per hour".</li>
<li>Low <code>cp</code> + small <code>minsplit</code> → deep tree (bike demand depends on hour × working day × weather interactions).</li>
<li>Only compare RMSEs obtained at the <em>same</em> budget: a config scored on 1/27 of the data is not comparable to one on all data.</li>
<li>Check that the reported best was evaluated at <code>subsample.frac = 1</code>.</li></ul>`,
        food: '<p>The chef (rpart) refuses character dates, so a <b>prep station</b> (robustify) converts ingredients first. The subsample portion is the tasting budget: 1/27 of the ingredients first, then the best third get 1/9, 1/3 and the full plate (η = 3).</p>',
        football: '<p>The rookie QB (rpart) can’t read raw scouting notes (character dates), so the <b>quality-control staff</b> (robustify) turns them into usable charts. <code>subsample.frac</code> is the film budget: 1/27 of the film first, the top third 1/9, up to full film (η = 3).</p>',
        moto: '<p>The mechanic (rpart) refuses parts in the wrong format (a character date), so the <b>prep bench</b> (robustify) converts them first. <code>subsample.frac</code> is how much track each setup is timed on, from 1/27 up to a full lap (η = 3), and only times over the same distance compare.</p>',
        keyPoints: ['rpart cannot handle character features → <code>ppl("robustify", ...)</code> first.', '<code>po("subsample") %&gt;&gt;% robust %&gt;&gt;% learner</code>, wrapped with <code>as_learner()</code>.', '<code>tnr("hyperband", eta = 3)</code>; frac ∈ [1/27, 1] → R = 27.'],
        code: [{ caption: 'Exercise 1 — suggested solution, not official', src: `library(mlr3verse)       # mlr3, mlr3pipelines, mlr3tuning, paradox, ...
library(mlr3hyperband)

# (a) familiarize
task = tsk("bike_sharing")
task                      # regression, target "count"
task$feature_types        # note: "date" is a character feature
task$missings()

# (b) plain rpart
lrn_rpart = lrn("regr.rpart")
try(lrn_rpart$train(task))   # Error: unsupported feature type 'character'

# (c) robust pipeline for rpart
robust = ppl("robustify", task = task, learner = lrn_rpart)

# (d) subsample operator as budget + robustify + learner -> GraphLearner
graph = po("subsample") %>>% robust %>>% lrn_rpart
glrn  = as_learner(graph)
glrn$param_set$ids()      # e.g. "subsample.frac", "regr.rpart.minsplit", "regr.rpart.cp"

# (e) search space; frac is the budget (R = 1 / 3^-3 = 27, s_max = 3 for eta = 3)
search_space = ps(
  subsample.frac      = p_dbl(lower = 3^-3, upper = 1, tags = "budget"),
  regr.rpart.minsplit = p_int(lower = 2, upper = 64, logscale = TRUE),
  regr.rpart.cp       = p_dbl(lower = 1e-4, upper = 1e-1, logscale = TRUE)
)

# (f) hyperband with eta = 3, RMSE, holdout
instance = ti(
  task = task, learner = glrn,
  resampling = rsmp("holdout"),
  measures = msr("regr.rmse"),
  terminator = trm("none"),           # hyperband stops after its brackets
  search_space = search_space
)
tuner = tnr("hyperband", eta = 3, repetitions = 1)
tuner$optimize(instance)

# (g) best configuration and the bracket/stage structure
instance$result                       # best minsplit, cp (and frac) + RMSE
instance$result_learner_param_vals
library(data.table)
as.data.table(instance$archive)[, .(bracket, stage, subsample.frac,
                                    regr.rpart.minsplit, regr.rpart.cp, regr.rmse)]` }]
      },
      {
        id: 'tutorial-ex2',
        title: 'Tutorial 08 · Exercise 2: Bayesian optimization with mlr3mbo',
        tldr: 'BO in mlr3mbo is built from four blocks: loop function, surrogate, acquisition function and acquisition optimizer.',
        check: { type: 'mc', q: 'Which of these is NOT one of the four mlr3mbo building blocks?', options: ['Loop function', 'Surrogate', 'Successive-halving bracket', 'Acquisition optimizer'], answer: 2, explain: 'The four blocks are loop function, surrogate, acquisition function and acquisition optimizer; brackets belong to Hyperband.' },
        html: `<p><b>(a) The four building blocks</b> of a BO tuner in mlr3mbo:</p>
<ol><li><b>Loop function</b> — the sequential strategy, e.g. <code>bayesopt_ego</code> (efficient global optimization: initial design, then fit surrogate → optimize acquisition → evaluate one point per iteration).</li>
<li><b>Surrogate</b> — regression model of the objective with uncertainty: <code>srlrn(lrn("regr.km"))</code> (Gaussian process) or <code>srlrn(lrn("regr.ranger"))</code> (random forest, SMAC-like).</li>
<li><b>Acquisition function</b> — <code>acqf("ei")</code> (expected improvement), <code>acqf("cb", lambda = …)</code> (confidence bound), …</li>
<li><b>Acquisition function optimizer</b> — <code>acqo(optimizer, terminator)</code>, e.g. random search or DIRECT on the cheap surrogate.</li></ol>
<p>(Plus an initial design, which the loop function creates by default.)</p>
<p><b>(b)</b> Bayesian AutoTuner for <code>regr.xgboost</code>: eta on log-scale [10<sup>−4</sup>, 1], nrounds 1–10, max_depth 1–20, robustify pipeline, holdout inner resampling, RMSE, 20 evaluations, ranger surrogate, EI.</p>
<p><b>(c)</b> Benchmark BO-tuned xgboost vs. random-search-tuned xgboost vs. untuned xgboost vs. featureless with 3-fold CV (outer) → nested resampling for the tuned learners.</p>
<div class="note">Suggested solution, not official. Expected pattern: both tuned xgboosts ≪ featureless; with only nrounds ≤ 10, eta matters a lot (tiny eta → under-fitted), so tuning clearly beats a poorly set default; BO is typically at least as good as random search with the same 20 evaluations. Exact numbers vary with seeds/versions.</div>`,
        food: '<p>The chef’s four blocks are the <b>loop</b> (cook, update, choose), the <b>taste model</b> (surrogate), the <b>choice rule</b> (EI) and how he searches his notebook for the best variant (acquisition optimizer). The benchmark is a blind tasting against a random-trying chef, the cookbook default and “always serve the average dish” (featureless).</p>',
        football: '<p>The OC’s four blocks are the <b>game-plan cycle</b> (loop function), his <b>defensive model</b> (surrogate), the <b>play-selection rule</b> (EI) and how he scans the playbook for the best call (acquisition optimizer). The benchmark is the standings: against a random play-caller, the default scheme and a team always running the average play (featureless).</p>',
        moto: '<p>The crew chief’s four blocks are the <b>test-day routine</b> (loop function), the <b>lap-time model</b> (surrogate), the <b>next-setup rule</b> (EI) and how he scans the setup sheet for the best option (acquisition optimizer). The benchmark is the championship table: against a random-setup crew, the factory setup and a bike always posting the average lap (featureless).</p>',
        keyPoints: ['tnr("mbo", loop_function = bayesopt_ego, surrogate = srlrn(...), acq_function = acqf("ei"), acq_optimizer = acqo(...)).', 'auto_tuner() + benchmark() = nested resampling.', 'Compare against random search, defaults and a featureless baseline.'],
        code: [{ caption: 'Exercise 2 (b) — suggested solution, not official', src: `library(mlr3verse)
library(mlr3mbo)
library(mlr3learners)
task = tsk("bike_sharing")

lrn_xgb = lrn("regr.xgboost",
  eta       = to_tune(1e-4, 1, logscale = TRUE),
  nrounds   = to_tune(1, 10),
  max_depth = to_tune(1, 20))
glrn_xgb = as_learner(ppl("robustify", task = task, learner = lrn_xgb) %>>% lrn_xgb)
glrn_xgb$id = "xgb_bo"

tuner_bo = tnr("mbo",
  loop_function = bayesopt_ego,
  surrogate     = srlrn(lrn("regr.ranger", predict_type = "se", keep.inbag = TRUE)),
  acq_function  = acqf("ei"),
  acq_optimizer = acqo(opt("random_search", batch_size = 100),
                       terminator = trm("evals", n_evals = 1000)))

at_bo = auto_tuner(
  tuner      = tuner_bo,
  learner    = glrn_xgb,
  resampling = rsmp("holdout"),
  measure    = msr("regr.rmse"),
  terminator = trm("evals", n_evals = 20))` },
          { caption: 'Exercise 2 (c) — benchmark (suggested solution, not official)', src: `# random-search tuned xgboost (same search space and budget)
glrn_rs = glrn_xgb$clone(deep = TRUE); glrn_rs$id = "xgb_rs"
at_rs = auto_tuner(tuner = tnr("random_search"), learner = glrn_rs,
                   resampling = rsmp("holdout"), measure = msr("regr.rmse"),
                   terminator = trm("evals", n_evals = 20))

# untuned xgboost (defaults; nrounds set explicitly to the same upper limit)
lrn_plain = lrn("regr.xgboost", nrounds = 10)
glrn_untuned = as_learner(ppl("robustify", task = task, learner = lrn_plain) %>>% lrn_plain)
glrn_untuned$id = "xgb_untuned"

design = benchmark_grid(
  tasks       = task,
  learners    = list(at_bo, at_rs, glrn_untuned, lrn("regr.featureless")),
  resamplings = rsmp("cv", folds = 3))
bmr = benchmark(design)
bmr$aggregate(msr("regr.rmse"))
autoplot(bmr, measure = msr("regr.rmse"))` }]
      }
    ],
    pitfalls: [
      'Exam trap: "Grid search is better because it is systematic." — No: with few important and many unimportant parameters, random search covers each parameter more densely; grid search suffers from the curse of dimensionality and cannot be extended easily.',
      'Exam trap: random search is pure exploration — it does not use anything learned from previous evaluations.',
      'Exam trap: EI is maximized (expected improvement), LCB = μ − κσ is minimized for a minimization problem. Mixing up the direction picks the worst point.',
      'Exam trap: the surrogate must provide an uncertainty estimate (σ). A plain regression model without σ cannot drive EI or LCB.',
      'Exam trap: SMAC differs from classical BO by the surrogate (random forest instead of Gaussian process), not by the loop.',
      'Exam trap: in SH the budget is multiplied by η and the number of configs divided by η — η = 3 keeps the top third, not the top half.',
      'Exam trap: SH total budget is (⌊log_η R⌋+1)·R, Hyperband total is (⌊log_η R⌋+1)²·R — the square comes from the s_max+1 brackets.',
      'Exam trap: in the HB formula n = ⌈(s_max+1)/(s+1)·η^s⌉ uses the ceiling and r = R·η^−s; bracket s = 0 is random search at full budget.',
      'Exam trap: irace needs problem instances — in HPO an instance is one resampling iteration (CV fold); epochs or data fractions cannot easily serve as irace budget, and the budget of a race is not known in advance.',
      'Exam trap: in mlr3hyperband the budget parameter must be tagged "budget" in the search space; comparing losses evaluated at different budgets is apples vs. oranges.'
    ],
    flashcards: [
      { q: 'Formal definition of HPO?', a: 'λ* ∈ arg min<sub>λ∈Λ</sub> (1/k) Σ<sub>i=1</sub><sup>k</sup> L(A<sub>λ</sub>, D<sub>train</sub><sup>(i)</sup>, D<sub>valid</sub><sup>(i)</sup>)' },
      { q: 'Parameter vs. hyperparameter?', a: 'Parameters are learned from the data (tree splits); hyperparameters influence the learning process and are set beforehand (minsplit).' },
      { q: 'Two reasons for baseline HPO methods?', a: 'Quick simple prototype; reference to measure how much better advanced HPO methods are.' },
      { q: 'Why does grid search scale badly?', a: 'Curse of dimensionality: m values for d parameters = m<sup>d</sup> evaluations; few values per parameter; hard to extend.' },
      { q: 'Why is random search often better than grid search?', a: 'Covers each parameter more densely (especially with few important parameters), trivial to parallelize and extend.' },
      { q: 'Exploration vs. exploitation?', a: 'Exploration: evaluate novel, very different configs. Exploitation: improve existing good configs by evaluating similar ones.' },
      { q: 'Four parameter types in HPO search spaces (with examples)?', a: 'Real (svm cost), integer (rpart minsplit), binary (ranger replace), categorical (svm kernel).' },
      { q: 'Example of a dependent (conditional) hyperparameter?', a: 'svm <code>degree</code> only active if <code>kernel == "polynomial"</code>.' },
      { q: 'When is CMA-ES recommended?', a: 'All parameters real-valued and evaluations are cheap (more than hundreds affordable).' },
      { q: 'The three steps of the BO / SMBO loop?', a: '1) fit surrogate with uncertainty on evaluated configs, 2) optimize acquisition function → next config, 3) evaluate it; repeat until budget depleted.' },
      { q: 'Definition of Expected Improvement?', a: 'EI(λ) = E[max(f<sub>min</sub> − f̂(λ), 0)]; closed form (f<sub>min</sub>−μ)Φ(z) + σφ(z), z = (f<sub>min</sub>−μ)/σ.' },
      { q: 'Why is EI popular?', a: 'Good empirical performance, theoretical properties, automatic exploration/exploitation trade-off.' },
      { q: 'Lower confidence bound?', a: 'LCB(λ) = μ(λ) − κσ(λ), minimized; κ controls exploration (κ = 0 pure exploitation).' },
      { q: 'Surrogate of classical BO?', a: 'Gaussian process (Kriging) — a probability distribution over regression models; gives mean and variance.' },
      { q: 'What is SMAC?', a: 'Sequential Model-based Algorithm Configurator: BO with a random forest surrogate; handles categorical/conditional spaces.' },
      { q: 'Three kinds of fidelity/budget in multifidelity HPO?', a: 'Training cycles / #trees; number of resampling folds; size of the training data (subsampling).' },
      { q: 'Core idea of multifidelity optimization?', a: 'Evaluate more configs with lower budgets and terminate bad ones early → better optimization with limited total budget.' },
      { q: 'Successive halving procedure?', a: 'Start all configs with a small budget, discard the worst half (1−1/η), double (×η) the budget, repeat until final budget R.' },
      { q: 'SH parameters and defaults?', a: 'η budget factor (2 conventional, 3 more effective default); R final budget relative to min budget 1.' },
      { q: 'Total budget of SH?', a: '(⌊log<sub>η</sub> R⌋ + 1)·R — assuming re-training and one config at maximum budget.' },
      { q: 'Why Hyperband instead of SH?', a: 'SH depends on how well short initial training predicts final performance; HB hedges with multiple brackets of different starting budgets.' },
      { q: 'Hyperband bracket formulas?', a: 's<sub>max</sub> = ⌊log<sub>η</sub>R⌋; n = ⌈(s<sub>max</sub>+1)/(s+1)·η<sup>s</sup>⌉; r = R·η<sup>−s</sup>; stage i: n<sub>i</sub> = ⌊nη<sup>−i</sup>⌋, r<sub>i</sub> = rη<sup>i</sup>.' },
      { q: 'HB brackets for η = 2, R = 8?', a: 's=3: 8,4,2,1 at budgets 1,2,4,8; s=2: 6,3,1 at 2,4,8; s=1: 4,2 at 4,8; s=0: 4 at 8.' },
      { q: 'Total budget of Hyperband?', a: '(⌊log<sub>η</sub> R⌋ + 1)²·R.' },
      { q: 'What is BOHB?', a: 'BO + Hyperband: HB provides multifidelity, BO guides sampling of new configs in later brackets. Recommended when fidelities exist.' },
      { q: 'How does a race in irace work?', a: 'Evaluate configs instance by instance (random order); after the first few, Friedman rank test; stop significantly worse configs; end after a fixed number of instances; survivors = elites.' },
      { q: 'What makes irace "iterated"?', a: 'After each race, new configs are sampled by an EDA around the elites (and new instances); repeat until budget runs out.' },
      { q: 'Problem instance in irace for HPO?', a: 'A single resampling iteration, e.g. one CV fold.' },
      { q: 'irace vs. Hyperband: two differences?', a: 'irace uses statistical tests (more powerful than fixed cut points) but needs instances; race budget unknown in advance, HB bracket budgets are fixed.' },
      { q: 'Which mlr3 package for which method?', a: 'mlr3tuning: CMA-ES, irace, grid/random; mlr3hyperband: Hyperband; mlr3mbo: BO; mlr3tuningspaces: search spaces.' },
      { q: 'Four building blocks of mlr3mbo?', a: 'Loop function (bayesopt_ego), surrogate (srlrn(...)), acquisition function (acqf("ei")), acquisition optimizer (acqo(...)).' },
      { q: 'How to declare the budget for mlr3hyperband?', a: 'Give the fidelity parameter (e.g. subsample.frac) <code>tags = "budget"</code> in the search space.' }
    ],
    quiz: [
      { type: 'mc', q: 'In the formal HPO definition, what does k denote?', options: ['Number of hyperparameters', 'Number of train/validation splits (resampling repetitions)', 'Number of configurations evaluated', 'Budget factor'], answer: 1, explain: 'The objective averages the loss over k train/validation splits, e.g. k CV folds.' },
      { type: 'tf', q: 'Random search balances exploration and exploitation by learning from previous evaluations.', answer: false, explain: 'Random search is purely exploratory; it does not use learned knowledge.' },
      { type: 'num', q: 'Grid search with 5 values for each of 4 hyperparameters needs how many evaluations?', answer: 625, tolerance: 0, explain: '5⁴ = 625 — the curse of dimensionality.' },
      { type: 'multi', q: 'Select ALL advantages of random search over grid search mentioned on the slides.', options: ['Covers each parameter more densely', 'Trivial to parallelize', 'Easy to extend with more samples', 'Uses a surrogate model', 'Guaranteed to find the optimum'], answer: [0, 1, 2], explain: 'Density per parameter, parallelization and extensibility. No surrogate, no guarantee.', lens: { food: 'Nine random oven temperatures beat three temperatures × three useless salt levels.', football: 'Nine different snap counts beat 3 snap counts × 3 irrelevant formations.', moto: 'Nine different gearings timed beat 3 gearings × 3 preload settings that barely matter.' } },
      { type: 'mc', q: 'Which statement about the svm parameter degree is correct?', options: ['It is categorical', 'It is only active if kernel == "polynomial"', 'It is binary', 'It is the budget parameter'], answer: 1, explain: 'A dependent (conditional) hyperparameter.' },
      { type: 'order', q: 'Order the steps of one Bayesian optimization iteration.', items: ['Fit the surrogate model on all evaluated configurations', 'Optimize the acquisition function on the surrogate', 'Evaluate the proposed configuration (expensive)', 'Add the result to the archive and check the budget'], explain: 'Surrogate → acquisition → evaluate → update/repeat until budget depleted.' },
      { type: 'mc', q: 'What must the surrogate in BO provide besides a prediction?', options: ['Gradients', 'An uncertainty estimate', 'Feature importance', 'A closed-form optimum'], answer: 1, explain: 'Acquisition functions such as EI or LCB need σ(λ).' },
      { type: 'num', q: 'Surrogate predicts μ = 1.0 and σ = 0.5 at λ, best observed f_min = 1.0. Compute EI(λ) (round to 2 decimals).', answer: 0.2, tolerance: 0.005, explain: 'z = 0 → EI = (f_min−μ)Φ(0) + σφ(0) = 0 + 0.5·0.4 ≈ 0.2.', lens: { food: 'The taste model says this recipe is exactly as good as your best on average, but it could surprise you — that uncertainty alone is worth σφ(0).', football: 'Projected yards equal your best play so far; the upside comes only from the uncertainty.', moto: 'Predicted lap time equals your best lap; the expected gain comes purely from how unsure the crew chief is.' } },
      { type: 'num', q: 'LCB with μ = 0.40, σ = 0.15, κ = 2. Compute LCB (round to 2 decimals).', answer: 0.1, tolerance: 0.005, explain: 'LCB = μ − κσ = 0.40 − 0.30 = 0.10.', lens: { food: 'Optimistic rating = predicted score minus two "unsure" margins.', football: 'Optimistic projection = expected yards allowed minus two standard deviations of doubt.', moto: 'Optimistic lap time = predicted lap minus κ times the uncertainty.' } },
      { type: 'mc', q: 'Point A: μ = 0.3, σ = 0.01. Point B: μ = 0.5, σ = 0.3. With LCB and κ = 2, which is chosen (minimize LCB)?', options: ['A (LCB 0.28)', 'B (LCB −0.10)', 'Both equal', 'Neither'], answer: 1, explain: 'A: 0.3−0.02 = 0.28; B: 0.5−0.6 = −0.10 → B, an exploration step.', lens: { food: 'The untested spice region could be much better.', football: 'The untested formation has the biggest upside.', moto: 'The untested gearing might be a second a lap faster — its wide σ makes it worth a run.' } },
      { type: 'tf', q: 'EI automatically trades off exploration and exploitation.', answer: true, explain: 'High σ and low μ both increase EI.' },
      { type: 'mc', q: 'What distinguishes SMAC from classical BO?', options: ['It uses no acquisition function', 'It uses a random forest surrogate instead of a Gaussian process', 'It uses statistical racing', 'It only works for real-valued spaces'], answer: 1, explain: 'SMAC changes the surrogate, which handles categorical/conditional parameters.' },
      { type: 'multi', q: 'Select ALL valid budget/fidelity choices for multifidelity HPO.', options: ['Number of boosting rounds / trees', 'Number of resampling folds', 'Fraction of training data', 'The random seed', 'The loss function'], answer: [0, 1, 2], explain: 'Slides: training cycles/trees, fewer folds, reduced training data.' },
      { type: 'mc', q: 'Successive halving with η = 3: after a stage with 27 configs, how many continue and with what budget?', options: ['13, budget ×2', '9, budget ×3', '3, budget ×9', '9, budget ×2'], answer: 1, explain: 'Keep ⌊27/3⌋ = 9, multiply budget by η = 3.', lens: { food: '27 recipes tasted; only the best third get a 3× bigger portion.', football: '27 players in camp; the top third earn 3× the reps.', moto: 'Qualifying: 27 bikes in Q1, the fastest third go to a session 3× longer.' } },
      { type: 'num', q: 'SH with η = 3 and R = 27 (min budget 1): total used budget?', answer: 108, tolerance: 0, explain: '(⌊log₃27⌋+1)·27 = 4·27 = 108.', lens: { food: 'Each tasting round uses the same total food (27 spoonfuls); count the rounds.', football: 'Each cut round uses 27 total reps; how many rounds until one player gets 27?', moto: 'Every qualifying session uses 27 laps in total; count the sessions until one bike runs the full 27 laps.' } },
      { type: 'num', q: 'Hyperband with η = 3, R = 27: total budget by the slide formula?', answer: 432, tolerance: 0, explain: '(⌊log₃27⌋+1)²·27 = 16·27 = 432.', lens: { food: 'Every tournament costs as much as one full successive-halving run; count the tournaments.', football: 'Every cut schedule costs as much as one full successive-halving run; count the schedules.', moto: 'Every qualifying format costs as much as one full successive-halving run; count the formats.' } },
      { type: 'num', q: 'Hyperband, η = 3, R = 27, bracket s = 2: initial number of configurations n?', answer: 12, tolerance: 0, explain: 's_max = 3; n = ⌈4/3 · 3²⌉ = ⌈12⌉ = 12, r = 27·3⁻² = 3.' },
      { type: 'num', q: 'Hyperband, η = 2, R = 8, bracket s = 2: initial number of configurations?', answer: 6, tolerance: 0, explain: 'n = ⌈4/3·4⌉ = ⌈5.33⌉ = 6 at budget r = 2 (slide table).' },
      { type: 'tf', q: 'In Hyperband each bracket uses about the same budget.', answer: true, explain: 'Budget per bracket is kept constant (≈ (s_max+1)·R).' },
      { type: 'mc', q: 'Hyperband bracket s = 0 corresponds to…', options: ['SH with the most stages', 'Random search with all configs at full budget', 'Bayesian optimization', 'A single config'], answer: 1, explain: 'n = s_max+1 configs at r = R, no elimination.', lens: { food: 'The tournament with no spoonful rounds: just cook a few full plates.', football: 'The schedule with no cuts: a few players get a full workload.', moto: 'The format with no knockouts: a few bikes run the full race distance straight away.' } },
      { type: 'mc', q: 'What does BOHB add to Hyperband?', options: ['Statistical tests', 'BO-guided sampling of new configurations', 'Grid search', 'More brackets'], answer: 1, explain: 'HB gives multifidelity; BO replaces random sampling of configs.' },
      { type: 'mc', q: 'Which statistical test does irace use after each instance?', options: ['t-test on means', 'Friedman (rank-based) test', 'Kolmogorov–Smirnov', 'χ² independence test on counts'], answer: 1, explain: 'Rank-based Friedman test, with post-hoc comparisons.', lens: { food: 'Judges rank the dishes on every plate; compare average ranks.', football: 'Rank players drill by drill and compare average ranks.', moto: 'Compare finishing positions across tracks, not raw lap times.' } },
      { type: 'multi', q: 'Select ALL true statements about irace for HPO.', options: ['A problem instance is a single resampling iteration', 'The budget of a race is known in advance', 'New configurations are sampled around elites (EDA)', 'Its tests are more powerful than cutting the worst at fixed points'], answer: [0, 2, 3], explain: 'The race budget is NOT known in advance (unlike HB brackets).', lens: { food: 'You cannot know in advance how many judges a recipe will face before it is eliminated.', football: 'A tryout lasts as long as the cuts need — not a fixed number of drills.', moto: 'Each track = one CV fold; the series length depends on when setups get knocked out.' } },
      { type: 'order', q: 'Order the irace process.', items: ['Sample initial configurations', 'Race them over instances with Friedman tests, eliminating worse ones', 'Keep the surviving elites', 'Update the sampling model around the elites and sample new configurations', 'Repeat until the budget runs out'], explain: 'Iterated racing = race, elites, EDA update, repeat.' },
      { type: 'mc', q: 'All parameters are real-valued and evaluations take hours. Recommended method?', options: ['CMA-ES', 'BO with Gaussian processes', 'Grid search', 'irace'], answer: 1, explain: 'Expensive + real-valued → GP-BO; cheap → CMA-ES.', lens: { food: 'A 12-hour roast: think hard with a taste model before cooking.', football: 'Each evaluation is a full game: be sample-efficient with a model.', moto: 'Each run is a full test day: let the crew chief’s smooth lap-time model pick.' } },
      { type: 'mc', q: 'Which package provides Hyperband for mlr3?', options: ['mlr3tuning', 'mlr3hyperband', 'mlr3mbo', 'mlr3tuningspaces'], answer: 1, explain: 'mlr3hyperband; BO is mlr3mbo; irace/CMA-ES in mlr3tuning.' },
      { type: 'mc', q: 'Tutorial 08: why does lrn("regr.rpart")$train(tsk("bike_sharing")) fail?', options: ['The target is a factor', 'The task has a character feature (date) that rpart does not support', 'rpart needs scaled features', 'The task has no rows'], answer: 1, explain: 'Character features are unsupported → ppl("robustify") converts them.' },
      { type: 'mc', q: 'How is the budget parameter declared for tnr("hyperband")?', options: ['budget = TRUE in lrn()', 'tags = "budget" in the search space parameter', 'trm("budget")', 'rsmp("budget")'], answer: 1, explain: 'e.g. subsample.frac = p_dbl(3^-3, 1, tags = "budget").' },
      { type: 'multi', q: 'Select ALL building blocks of a BO tuner in mlr3mbo.', options: ['Loop function (bayesopt_ego)', 'Surrogate (srlrn)', 'Acquisition function (acqf)', 'Acquisition optimizer (acqo)', 'Bracket table'], answer: [0, 1, 2, 3], explain: 'Brackets belong to Hyperband.' },
      /* ---- visual questions: figures, R code, slide recreations ---- */
      { type: 'mc', q: 'The figure shows a GP surrogate after 4 evaluations (dots): mean μ(λ), band μ ± 2σ, and the best loss so far f<sub>min</sub>. Which candidate A–D does <b>Expected Improvement</b> propose next?',
        figure: (el) => figSurrogate(el, [['A', 0.35], ['B', 0.2], ['C', 0.85], ['D', 0.6]]),
        figureCaption: 'EI(λ) = E[max(f_min − f̂(λ), 0)]: only the part of the prediction below f_min counts.',
        options: ['A: between two evaluated points', 'B: the best evaluated point itself', 'C: next to the right-most evaluation', 'D: in the middle of the wide gap'], answer: 3,
        explain: 'EI rewards probability mass <em>below</em> f<sub>min</sub> = 0.2. B is already evaluated (σ ≈ 0, μ = f<sub>min</sub>), so EI ≈ 0. A (μ ≈ 0.64, σ ≈ 0.09) and C (μ ≈ 0.67, σ ≈ 0.11) are far above f<sub>min</sub> with narrow bands. D has μ ≈ 0.5 but σ ≈ 0.22, so its band reaches below f<sub>min</sub>: EI ≈ 0.0079, the largest (tiny value shown with 2 significant digits). EI explores here, although D’s mean is worse than B’s.',
        lens: { food: 'Re-cooking your best dish cannot surprise you; the untasted spice region can.', football: 'Re-running the proven play gains nothing new; the untested look might break a big gain.', moto: 'Re-running the best setup just repeats a known lap time; the untested gearing has upside.' } },
      { type: 'mc', q: 'Same surrogate as before, now with the lower confidence bound LCB(λ) = μ(λ) − κσ(λ) (minimised; extra, not on the slides). The band edges are μ ± 2σ. Which candidates are picked with κ = 0 and with κ = 2?',
        figure: (el) => figSurrogate(el, [['A', 0.85], ['B', 0.2], ['C', 0.45], ['D', 0.6]]),
        figureCaption: 'Tip: with κ = 2 the LCB is exactly the lower edge of the shaded band.',
        options: ['κ = 0 → B, κ = 2 → B', 'κ = 0 → C, κ = 2 → D', 'κ = 0 → B, κ = 2 → D', 'κ = 0 → D, κ = 2 → B'], answer: 2,
        explain: 'κ = 0: LCB = μ, so the lowest mean wins → B (μ = 0.2, the incumbent itself): pure exploitation, which here wastes an evaluation on a known point. κ = 2: LCB = lower band edge → B 0.2, C ≈ 0.16, A ≈ 0.45, D ≈ 0.07 → D, an exploration step into the gap.',
        lens: { food: 'κ is how much the chef values a possible surprise: κ = 0 re-cooks the favourite dish.', football: 'κ = 0 the OC just re-calls his best play; κ = 2 he values the upside of an untested look.', moto: 'κ = 0 the crew chief resends the best setup; κ = 2 he tests the gearing with the widest uncertainty.' } },
      { type: 'num', q: 'The figure lists every Hyperband bracket for η = 3 and R = 9 (as in the slide table: stage, budget r<sub>i</sub>, number of configs n<sub>i</sub>). Add up the budget actually used, Σ n<sub>i</sub>·r<sub>i</sub> over all brackets and stages.',
        figure: (el) => figHBTable(el),
        figureCaption: 'Each row of a table is one stage of a successive-halving run.',
        answer: 78, tolerance: 0,
        explain: 's = 2: 9·1 + 3·3 + 1·9 = 27. s = 1: 5·3 + 1·9 = 24. s = 0: 3·9 = 27. Total = 27 + 24 + 27 = 78. The slide formula (⌊log<sub>3</sub> 9⌋ + 1)²·9 = 81 is only an approximation: in bracket s = 1, n = ⌈3/2·3⌉ = 5 and ⌊5/3⌋ = 1, so the rounding makes it a bit cheaper. It is exact when every n is a power of η.',
        lens: { food: 'Count the spoonfuls: portions × recipes in every tasting round.', football: 'Count total reps: players × reps per player in every cut round.', moto: 'Count laps: bikes × laps per bike in every session.' } },
      { type: 'multi', q: 'The figure recreates one irace race (MDA_09 p. 24): a column’s last dot is the last instance that configuration was run on. Select ALL configurations that were stopped by the statistical test right after instance I<sub>4</sub>.',
        figure: (el) => figIraceRace(el),
        figureCaption: 'Rows = instances in (randomised) order, columns = configurations.',
        options: ['#3', '#5', '#4', '#8', '#2', '#7'], answer: [1, 3],
        explain: '#5 and #8 have their last dot at I<sub>4</sub>. #4, #6, #7 were already cut after I<sub>3</sub>, #3 after I<sub>5</sub>. #1 and #2 survive all 6 instances; they are the elites, and the next race samples new configurations around them (EDA). No test is run after the first few instances, which is why every config has at least 3 dots.' },
      { type: 'mc', q: 'CMA-ES optimises a real-valued loss whose contour lines (grey) form a rotated, narrow valley. Panels A–C show three possible mutation distributions around the current mean. Which one does CMA-ES <em>adapt towards</em> over the generations?',
        figure: (el) => figCmaEllipses(el),
        figureCaption: 'Compare the shape of each ellipse with the shape of the contour lines (cf. MDA_07: Gaussian mutation with equal, different or correlated variances).',
        options: ['C: rotated ellipse along the valley (full covariance matrix, correlated variances)', 'A: a circle (equal variances); only its size changes', 'B: an axis-parallel ellipse (different variances, no correlation)', 'None: CMA-ES keeps the initial distribution fixed'], answer: 0,
        explain: 'CMA-ES = Covariance Matrix Adaptation evolution strategy: it learns a full covariance matrix (MDA_07’s “correlated variances” case), so the samples stretch and rotate along the valley where good steps lie. A circle wastes most samples across the steep direction, and an axis-parallel ellipse cannot capture the rotation. (How the matrix is updated is extra, not on the slides.) For HPO it is recommended for real-valued spaces with cheap evaluations.' },
      { type: 'multi', q: 'Toy benchmark (made-up numbers): five tuners ranked on N = 20 tasks; the Friedman test is significant. The figure shows the mean ranks and the Nemenyi critical difference CD = 1.36 (CD diagrams are extra, not on the slides). Select ALL tuners that are significantly worse than the best-ranked one.',
        figure: (el) => figCD(el),
        figureCaption: 'Two methods differ significantly if their mean ranks differ by more than CD.',
        options: ['BO (GP)', 'irace', 'random search', 'grid search'], answer: [2, 3],
        explain: 'Best = BOHB with mean rank 1.85; the threshold is 1.85 + 1.36 = 3.21. Random search (3.75) and grid search (4.55) lie beyond it; BO (2.25) and irace (2.6) do not, so they cannot be distinguished from BOHB. CD = q<sub>0.05</sub>·√(k(k+1)/(6N)) = 2.728·√(30/120) = 2.728·0.5 ≈ 1.36. irace uses the same idea inside a race: rank-based Friedman test, then drop the significantly worse configurations.',
        lens: { food: 'Compare average placings across 20 menus, not raw scores.', football: 'Like power rankings averaged over 20 weeks: only gaps bigger than the CD are real.', moto: 'Average finishing positions over 20 tracks: only gaps bigger than the CD count.' } },
      { type: 'num', q: 'Tutorial-08-style code. Using the slide formula (⌊log<sub>η</sub> R⌋ + 1)²·R, how much total budget (in units of nrounds = 1) does one Hyperband run use?',
        code: `library(mlr3hyperband)
search_space = ps(
  nrounds   = p_int(lower = 1, upper = 16, tags = "budget"),
  eta       = p_dbl(lower = 1e-4, upper = 1, logscale = TRUE),
  max_depth = p_int(lower = 1, upper = 20)
)
tuner = tnr("hyperband", eta = 2, repetitions = 1)`,
        answer: 400, tolerance: 0,
        explain: 'The budget parameter is the one tagged "budget": nrounds ∈ [1, 16] → R = 16/1 = 16. The Hyperband η is the <code>eta = 2</code> passed to <code>tnr()</code>, not xgboost’s learning rate <code>eta</code> in the search space (a naming trap). s<sub>max</sub> = ⌊log<sub>2</sub> 16⌋ = 4 → 5 brackets → (4 + 1)²·16 = 25·16 = 400. Exact here, because R is a power of η.',
        lens: { food: '5 tasting tournaments, each costing 5 × 16 spoonfuls.', football: '5 camp schedules, each worth 5 × 16 reps.', moto: '5 qualifying formats, each costing 5 × 16 laps.' } },
      { type: 'mc', q: 'Which HPO method from the lecture does this tuner implement?',
        code: `library(mlr3mbo)
tuner = tnr("mbo",
  loop_function = bayesopt_ego,
  surrogate     = srlrn(lrn("regr.ranger", predict_type = "se", keep.inbag = TRUE)),
  acq_function  = acqf("ei"),
  acq_optimizer = acqo(opt("random_search", batch_size = 100),
                       terminator = trm("evals", n_evals = 1000)))`,
        options: ['Classical BO with a Gaussian process (Kriging) surrogate', 'SMAC-style BO: random-forest surrogate + expected improvement', 'Hyperband with random sampling', 'Iterated racing (irace)'], answer: 1,
        explain: 'tnr("mbo") is Bayesian optimization; the surrogate <code>regr.ranger</code> is a random forest (σ from the spread of the trees, hence predict_type = "se"), which is the SMAC idea. Classical BO would use <code>srlrn(lrn("regr.km"))</code>. The random search inside acqo() only optimizes the cheap acquisition function; it is not the tuner.' },
      { type: 'tf', q: 'This code can be tuned by tnr("cmaes") as it stands.',
        code: `learner = lrn("classif.svm", type = "C-classification",
  cost   = to_tune(1e-4, 1e4, logscale = TRUE),
  kernel = to_tune(c("linear", "polynomial", "radial")))
instance = ti(task = tsk("sonar"), learner = learner,
  resampling = rsmp("cv", folds = 3), measures = msr("classif.ce"),
  terminator = trm("evals", n_evals = 200))
tnr("cmaes")$optimize(instance)`,
        answer: false,
        explain: 'tnr("cmaes") needs a purely real-valued search space; <code>kernel</code> is categorical. Fix the kernel (e.g. tune only cost and gamma, as in Tutorial 07) or use a tuner that handles categorical parameters: random search, irace or SMAC-style mbo. Slide recommendation: CMA-ES only if all parameters are real-valued and evaluations are cheap.' },
      { type: 'mc', q: 'Tutorial 08, Exercise 1 (g). Suppose the output shows this best configuration (illustrative numbers). Which <code>cp</code> did the final rpart actually use?',
        code: `search_space = ps(
  subsample.frac = p_dbl(lower = 3^-3, upper = 1, tags = "budget"),
  regr.rpart.cp  = p_dbl(lower = 1e-4, upper = 1e-1, logscale = TRUE)
)
# ... tnr("hyperband", eta = 3)$optimize(instance) ...
instance$result[, .(subsample.frac, regr.rpart.cp, regr.rmse)]`,
        output: `   subsample.frac regr.rpart.cp regr.rmse
1:              1     -8.517193  52.30871`,
        options: ['−8.52: rpart accepts negative cp', '10<sup>−8.52</sup>, because logscale uses log10', 'exp(−8.52) ≈ 0.0002', 'cp was not tuned, so the default 0.01'], answer: 2,
        explain: 'With <code>logscale = TRUE</code> the tuner searches log(cp) with the natural log; the result table shows the search-space (log) value. The learner received exp(−8.517193) ≈ 0.0002 (cp is a hyperparameter value, so 4 decimals are fine). Use <code>instance$result_learner_param_vals</code> (or the x_domain column) to see transformed values. Also check subsample.frac = 1: the reported best was evaluated at the full budget.' },
      { type: 'num', q: 'Using the recreated slide table (η = 2, R = 8), how many models are trained with <b>budget 4</b>, summed over all brackets?',
        slide: { ref: 'MDA_09 p. 20', title: 'Hyperband Brackets',
          html: '<table><tr><th colspan="3">s = 3</th><th colspan="3">s = 2</th><th colspan="3">s = 1</th><th colspan="3">s = 0</th></tr>' +
            '<tr><th>stage</th><th>budget</th><th>n</th><th>stage</th><th>budget</th><th>n</th><th>stage</th><th>budget</th><th>n</th><th>stage</th><th>budget</th><th>n</th></tr>' +
            '<tr><td>1</td><td>1</td><td>8</td><td>1</td><td>2</td><td>6</td><td>1</td><td>4</td><td>4</td><td>1</td><td>8</td><td>4</td></tr>' +
            '<tr><td>2</td><td>2</td><td>4</td><td>2</td><td>4</td><td>3</td><td>2</td><td>8</td><td>2</td><td></td><td></td><td></td></tr>' +
            '<tr><td>3</td><td>4</td><td>2</td><td>3</td><td>8</td><td>1</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>' +
            '<tr><td>4</td><td>8</td><td>1</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr></table>' +
            '<p><small>Figure: HB brackets with η = 2 and R = 8 (mlr3 book).</small></p>' },
        answer: 9, tolerance: 0,
        explain: 'Budget 4 appears in s = 3 (stage 3: n = 2), s = 2 (stage 2: n = 3) and s = 1 (stage 1: n = 4) → 2 + 3 + 4 = 9. For the other levels: budget 1 → 8, budget 2 → 4 + 6 = 10, budget 8 → 1 + 1 + 2 + 4 = 8. That is the slide property “approximately the same number of models trained on each budget”.',
        lens: { food: 'Count every recipe that got a 4-spoon portion, in any tournament.', football: 'Count every player who got exactly 4 reps, in any camp schedule.', moto: 'Count every bike that ran a 4-lap session, in any qualifying format.' } },
      { type: 'multi', q: 'The recreated slide hides the two assumptions behind the total-budget formula. Select ALL assumptions the lecture states for (⌊log<sub>η</sub> R⌋ + 1)·R.',
        slide: { ref: 'MDA_09 p. 18', title: 'Parameters of Successive Halving',
          html: '<ul><li><b>η: budget factor</b>: after each stage the budget is multiplied by η and the number of active configurations divided by η<ul><li>conventional halving: η = 2</li><li>more effective default setting: η = 3</li></ul></li>' +
            '<li><b>R</b>: final (maximum) budget, relative to the minimum budget, which is assumed to be 1</li>' +
            '<li>total used budget:<div class="formula" data-tex="\\left(\\lfloor \\log_{\\eta} R \\rfloor + 1\\right) \\cdot R">(⌊log<sub>η</sub> R⌋ + 1) · R</div><ul><li>assumes … (hidden)</li><li>here, … (hidden)</li></ul></li></ul>' },
        options: ['Re-training is necessary when the budget is increased (no warm start)', 'Every configuration is evaluated at the maximum budget R', 'One configuration is evaluated for the maximum budget', 'The configurations are sampled by Bayesian optimization', 'η must equal 2'],
        answer: [0, 2],
        explain: 'Slide: the formula “assumes re-training is necessary when budget is increased” and “here, one configuration is evaluated for the maximum budget”. Then each of the ⌊log<sub>η</sub> R⌋ + 1 stages costs ≈ n<sub>i</sub>·r<sub>i</sub> = R. If every config ran at R it would just be random search at full budget. SH samples configurations randomly, and η = 3 is the recommended default.' }
    ],
    glossary: [
      { term: 'Hyperparameter optimization (HPO)', def: 'Finding λ ∈ Λ minimizing the average validation loss over k resampling splits.' },
      { term: 'Grid search', def: 'Evaluate all combinations of a few values per parameter; suffers from the curse of dimensionality.' },
      { term: 'Random search', def: 'Sample each parameter uniformly at random; pure exploration, easy to parallelize/extend.' },
      { term: 'Exploration / exploitation', def: 'Trying novel distant configurations vs. refining near good ones.' },
      { term: 'Conditional hyperparameter', def: 'Parameter that is only active for certain values of another (svm degree if kernel = polynomial).' },
      { term: 'CMA-ES', def: 'Evolution strategy; strong for real-valued spaces with cheap evaluations.' },
      { term: 'Bayesian optimization (SMBO)', def: 'Sequential model-based optimization: surrogate with uncertainty + acquisition function choose the next evaluation.' },
      { term: 'Surrogate model', def: 'Cheap model of the loss surface fitted to evaluated configs, giving μ(λ) and σ(λ).' },
      { term: 'Acquisition function', def: 'Criterion on the surrogate (EI, LCB) whose optimum is the next configuration to evaluate.' },
      { term: 'Expected improvement (EI)', def: 'E[max(f_min − f̂(λ), 0)]; most prominent acquisition function.' },
      { term: 'Lower confidence bound (LCB)', def: 'μ(λ) − κσ(λ), minimized; κ weights exploration.' },
      { term: 'Gaussian process (Kriging)', def: 'Probability distribution over regression functions; classical BO surrogate for real-valued spaces.' },
      { term: 'SMAC', def: 'Sequential Model-based Algorithm Configurator: BO with a random forest surrogate.' },
      { term: 'Fidelity / budget', def: 'Cheaper approximation of a full evaluation: epochs, #trees, #folds, data fraction.' },
      { term: 'Successive halving (SH)', def: 'Run many configs on small budget, keep top 1/η, multiply budget by η until R.' },
      { term: 'η (budget factor)', def: 'Factor by which budget grows and configs shrink per stage; 2 classic, 3 default.' },
      { term: 'R', def: 'Maximum budget relative to the minimum budget (= 1).' },
      { term: 'Hyperband (HB)', def: 'Runs s_max+1 SH brackets with different starting budgets; total (⌊log_η R⌋+1)²·R.' },
      { term: 'Bracket', def: 'One SH run inside Hyperband, indexed by s; n = ⌈(s_max+1)/(s+1)·η^s⌉, r = R·η^−s.' },
      { term: 'BOHB', def: 'Hyperband with BO-guided sampling of new configurations.' },
      { term: 'irace', def: 'Iterated racing: Friedman-test races over instances + EDA sampling around elites.' },
      { term: 'Friedman test', def: 'Rank-based test whether k configurations perform equally across instances.' },
      { term: 'Elite configuration', def: 'Survivor of a race that cannot be statistically distinguished from the best.' },
      { term: 'EDA', def: 'Estimation of Distribution Algorithm: adapts a sampling distribution towards good solutions.' }
    ]
  });
})();
