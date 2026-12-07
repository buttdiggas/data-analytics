(function () {
  'use strict';

  /* ---------- small helpers (module-private) ---------- */
  const FNS = {
    sphere: { label: 'Sphere (unimodal)', f: (x, y) => x * x + y * y },
    rastrigin: { label: 'Rastrigin (highly multimodal)', f: (x, y) => 20 + x * x - 10 * Math.cos(2 * Math.PI * x) + y * y - 10 * Math.cos(2 * Math.PI * y) },
    himmelblau: { label: 'Himmelblau (4 global optima)', f: (x, y) => (x * x + y - 11) ** 2 + (x + y * y - 7) ** 2 }
  };
  const LO = -5, HI = 5;
  const clip = (v, a, b) => Math.max(a, Math.min(b, v));
  const exF = x => x * Math.cos(2 * x) + 4; // lecture example, maximise on [-4,4]

  /** one full (1+1)-ES run (minimisation), returns final f */
  function runES(fn, seed, sigma0, iters, rule, start) {
    const r = SG.rng(seed);
    let x = start ? start.slice() : [LO + r() * (HI - LO), LO + r() * (HI - LO)];
    let fx = fn(x[0], x[1]), s = sigma0, win = 0, cnt = 0;
    for (let k = 0; k < iters; k++) {
      const y = [clip(x[0] + s * SG.randn(r), LO, HI), clip(x[1] + s * SG.randn(r), LO, HI)];
      const fy = fn(y[0], y[1]);
      const ok = fy <= fx;
      if (ok) { x = y; fx = fy; win++; }
      cnt++;
      if (rule && cnt === 10) { const ps = win / 10; if (ps > 0.2) s /= 0.85; else if (ps < 0.2) s *= 0.85; win = 0; cnt = 0; }
    }
    return fx;
  }

  function txt(x, y, s, o = {}) {
    return SG.svg('text', Object.assign({ x, y, 'font-size': 12, fill: 'var(--ink)' }, o), s);
  }

  function lensWord(food, football, plain, moto) { const l = SG.lens(); return l === 'food' ? food : l === 'football' ? football : l === 'moto' && moto ? moto : plain; }

  /* ======================= VIZ 1: (1+1)-ES on 2D landscape ======================= */
  function vizES(el) {
    const st = { fn: 'rastrigin', sigma0: 0.6, rule: false, seed: 3 };
    let r, x, fx, sigma, path, hist, last, win, cnt, k, timer = null, succTotal;
    const grids = {};
    function grid(name) {
      if (grids[name]) return grids[name];
      const N = 46, vals = [], fn = FNS[name].f; let mn = Infinity, mx = -Infinity;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const v = Math.log(1 + fn(LO + (i + 0.5) / N * (HI - LO), LO + (j + 0.5) / N * (HI - LO)));
        vals.push(v); mn = Math.min(mn, v); mx = Math.max(mx, v);
      }
      return (grids[name] = { N, vals, mn, mx });
    }
    function reset() {
      r = SG.rng(st.seed * 7919 + 11);
      x = [-4 + r() * 1.5, 3 + r() * 1.5];
      fx = FNS[st.fn].f(x[0], x[1]); sigma = st.sigma0;
      path = [x.slice()]; hist = [fx]; last = null; win = 0; cnt = 0; k = 0; succTotal = 0;
    }
    function step() {
      const fn = FNS[st.fn].f;
      const y = [clip(x[0] + sigma * SG.randn(r), LO, HI), clip(x[1] + sigma * SG.randn(r), LO, HI)];
      const fy = fn(y[0], y[1]); const ok = fy <= fx; k++;
      if (ok) { x = y; fx = fy; path.push(y.slice()); win++; succTotal++; }
      last = { y, ok }; hist.push(fx); cnt++;
      if (st.rule && cnt === 10) { const ps = win / 10; if (ps > 0.2) sigma /= 0.85; else if (ps < 0.2) sigma *= 0.85; win = 0; cnt = 0; }
    }
    reset();
    let ov = null, sc = null, chart = null;
    const info = SG.h('div', { class: 'note' });
    function drawOverlay() {
      if (!ov || !sc) return;
      while (ov.firstChild) ov.removeChild(ov.firstChild);
      const { sx, sy } = sc;
      const pts = path.map(p => sx(p[0]) + ',' + sy(p[1])).join(' ');
      ov.appendChild(SG.svg('polyline', { points: pts, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5 }));
      path.forEach((p, i) => ov.appendChild(SG.svg('circle', { cx: sx(p[0]), cy: sy(p[1]), r: i === path.length - 1 ? 6 : 3, fill: i === path.length - 1 ? 'var(--accent)' : 'var(--c3)', stroke: 'var(--ink)', 'stroke-width': 0.7 })));
      if (last && !last.ok) {
        const a = sx(last.y[0]), b = sy(last.y[1]);
        ov.appendChild(SG.svg('path', { d: `M${a - 5},${b - 5}L${a + 5},${b + 5}M${a - 5},${b + 5}L${a + 5},${b - 5}`, stroke: 'var(--bad)', 'stroke-width': 2.5 }));
      }
      // sigma circle around current
      const rad = Math.abs(sx(LO + sigma) - sx(LO));
      ov.appendChild(SG.svg('circle', { cx: sx(x[0]), cy: sy(x[1]), r: rad, fill: 'none', stroke: 'var(--accent)', 'stroke-dasharray': '4 3' }));
      info.innerHTML = `k = <b>${k}</b> · parent x<sub>k</sub> = (${SG.fmt(x[0], 2)}, ${SG.fmt(x[1], 2)}) · f(x<sub>k</sub>) = <b>${SG.fmt(fx)}</b> · σ = ${SG.fmt(sigma)} · success rate = ${k ? SG.fmt(100 * succTotal / k, 0) : 0}%` +
        (last ? (last.ok ? ' · last offspring <b style="color:var(--good)">accepted</b>' : ' · last offspring <b style="color:var(--bad)">rejected (✕)</b>') : '');
      if (chart) chart.redraw();
    }
    const map = SG.fig(el, (s, W, H) => {
      const side = Math.min(W - 20, H - 10), ox = (W - side) / 2, oy = 5;
      const sx = SG.scale([LO, HI], [ox, ox + side]), sy = SG.scale([LO, HI], [oy + side, oy]);
      sc = { sx, sy };
      const g = grid(st.fn), cw = side / g.N;
      for (let i = 0; i < g.N; i++) for (let j = 0; j < g.N; j++) {
        const t = (g.vals[i * g.N + j] - g.mn) / (g.mx - g.mn || 1);
        s.appendChild(SG.svg('rect', { x: ox + i * cw, y: oy + side - (j + 1) * cw, width: cw + 0.6, height: cw + 0.6, fill: 'var(--c1)', 'fill-opacity': SG.fmt(0.08 + 0.85 * t) }));
      }
      s.appendChild(SG.svg('rect', { x: ox, y: oy, width: side, height: side, fill: 'none', stroke: 'var(--grid)' }));
      if (W >= 520) { s.appendChild(txt(ox + 4, oy + side - 6, 'light = low f (good, minimising)', { 'font-size': 12 })); }
      ov = SG.svg('g'); s.appendChild(ov); drawOverlay();
    }, { height: 340, label: '(1+1)-ES path on a 2D landscape' });
    chart = SG.fig(el, (s, W, H) => {
      const m = { l: 44, r: 10, t: 10, b: 24 };
      const n = Math.max(hist.length, 20), mx = Math.max(...hist) || 1;
      const X = SG.scale([0, n - 1], [m.l, W - m.r]), Y = SG.scale([0, mx], [H - m.b, m.t]);
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: 'var(--grid)' }));
      s.appendChild(SG.svg('line', { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, stroke: 'var(--grid)' }));
      s.appendChild(txt(4, m.t + 10, SG.fmt(mx, 1)));
      s.appendChild(txt(4, H - m.b, '0'));
      s.appendChild(txt(m.l, H - 6, W < 520 ? 'iteration k' : 'iteration k  →  f(x_k) of the current parent (never increases: elitist)'));
      s.appendChild(SG.svg('polyline', { points: hist.map((v, i) => X(i) + ',' + Y(v)).join(' '), fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2 }));
    }, { height: 150, label: 'fitness over iterations' });
    const playBtn = SG.button('▶ Play', () => {
      if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; return; }
      playBtn.textContent = '❚❚ Pause';
      timer = setInterval(() => { step(); drawOverlay(); if (k >= 400) { clearInterval(timer); timer = null; playBtn.textContent = '▶ Play'; } }, 60);
    }, { kind: 'primary' });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'Landscape', value: st.fn, options: Object.keys(FNS).map(k2 => ({ value: k2, label: FNS[k2].label })), onChange: v => { st.fn = v; reset(); map.redraw(); } }),
      SG.slider({ label: 'σ (start)', min: 0.05, max: 2.5, step: 0.05, value: st.sigma0, format: v => v.toFixed(2), onInput: v => { st.sigma0 = v; sigma = v; drawOverlay(); } }),
      SG.select({ label: '1/5 success rule', value: 'off', options: [{ value: 'off', label: 'off (fixed σ)' }, { value: 'on', label: 'on (adapt σ every 10 its)' }], onChange: v => { st.rule = v === 'on'; } }),
      SG.button('Step', () => { step(); drawOverlay(); }),
      SG.button('+10', () => { for (let i = 0; i < 10; i++) step(); drawOverlay(); }),
      playBtn,
      SG.button('Reset (new start)', () => { st.seed++; reset(); drawOverlay(); }, { kind: 'ghost' })
    ));
    return () => { if (timer) clearInterval(timer); map.destroy(); chart.destroy(); };
  }

  /* ======================= VIZ 2: full evolutionary loop (lecture example) ======================= */
  function vizLoop(el) {
    const st = { mu: 20, lambda: 1, sigma: 1, plus: true, seed: 5 };
    let r, pop, parents, offs, gen, prev;
    function init() {
      r = SG.rng(st.seed * 131 + 7);
      pop = Array.from({ length: st.mu }, () => { const x = -4 + 8 * r(); return { x, f: exF(x) }; });
      parents = []; offs = []; prev = []; gen = 0;
    }
    function fpSelect() { // fitness-proportional (all f > 0 on [-4,4])
      const tot = pop.reduce((a, b) => a + b.f, 0); let u = r() * tot;
      for (const p of pop) { u -= p.f; if (u <= 0) return p; } return pop[pop.length - 1];
    }
    function nextGen() {
      if (!st.plus && st.lambda < st.mu) return;
      prev = pop.slice(); parents = []; offs = [];
      for (let i = 0; i < st.lambda; i++) {
        const p1 = fpSelect(), p2 = fpSelect(); parents.push(p1, p2);
        let x = 0.5 * p1.x + 0.5 * p2.x;            // arithmetic recombination, alpha = 0.5
        x = clip(x + st.sigma * SG.randn(r), -4, 4); // Gaussian mutation N(0, sigma)
        offs.push({ x, f: exF(x), off: true });      // evaluation
      }
      const cand = st.plus ? pop.concat(offs) : offs.slice();
      cand.sort((a, b) => b.f - a.f);
      pop = cand.slice(0, st.mu); gen++;
    }
    init();
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const m = { l: 34, r: 10, t: 12, b: 30 };
      const X = SG.scale([-4, 4], [m.l, W - m.r]), Y = SG.scale([0, 8], [H - m.b, m.t]);
      for (let v = 0; v <= 8; v += 2) { s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: 'var(--grid)' })); s.appendChild(txt(6, Y(v) + 4, String(v))); }
      if (W >= 520) for (let v = -4; v <= 4; v += 2) s.appendChild(txt(X(v) - 5, H - 12, String(v)));
      let d = ''; for (let i = 0; i <= 200; i++) { const xx = -4 + 8 * i / 200; d += (i ? 'L' : 'M') + X(xx) + ',' + Y(exF(xx)); }
      s.appendChild(SG.svg('path', { d, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.5, 'stroke-dasharray': '5 3' }));
      s.appendChild(txt(m.l + 4, m.t + 12, lensWord('taste score f(x) = x·cos(2x)+4  (maximise)', 'avg yards f(x) = x·cos(2x)+4  (maximise)', 'f(x) = x·cos(2x)+4  (maximise)', 'setup score f(x) = x·cos(2x)+4  (maximise)')));
      prev.forEach(p => s.appendChild(SG.svg('circle', { cx: X(p.x), cy: Y(p.f), r: 7, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1 })));
      parents.forEach(p => s.appendChild(SG.svg('circle', { cx: X(p.x), cy: Y(p.f), r: 9, fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2 })));
      pop.forEach(p => s.appendChild(SG.svg('circle', { cx: X(p.x), cy: Y(p.f), r: 5, fill: 'var(--c1)', 'fill-opacity': 0.8 })));
      offs.forEach(o => {
        const a = X(o.x), b = Y(o.f), surv = pop.includes(o);
        s.appendChild(SG.svg('path', { d: `M${a},${b - 8}L${a + 7},${b + 5}L${a - 7},${b + 5}Z`, fill: surv ? 'var(--c2)' : 'none', stroke: 'var(--c2)', 'stroke-width': 2 }));
      });
      const lg = [['var(--muted)', 'old population'], ['var(--c3)', 'selected parents'], ['var(--c2)', 'offspring (▲ filled = survived)'], ['var(--c1)', 'survivors = new P']];
      let lx = m.l + 4; const ly = H - (W < 520 ? 2 : 2);
      if (W >= 520) lg.forEach(([c, l]) => { s.appendChild(SG.svg('circle', { cx: lx + 5, cy: ly - 4, r: 5, fill: c })); s.appendChild(txt(lx + 13, ly, l)); lx += 14 + l.length * 6.4; });
    }, { height: 330, label: 'evolutionary loop on x cos(2x)+4' });
    function upd() {
      const best = pop.reduce((a, b) => (b.f > a.f ? b : a));
      const mean = pop.reduce((a, b) => a + b.f, 0) / pop.length;
      const nSurv = offs.filter(o => pop.includes(o)).length;
      info.innerHTML = (!st.plus && st.lambda < st.mu) ? '<b>(μ,λ) needs λ ≥ μ</b> — otherwise you cannot pick μ survivors from only λ offspring. Raise λ or switch to (μ+λ).' :
        `generation g = <b>${gen}</b> · best f = <b>${SG.fmt(best.f)}</b> at x = ${SG.fmt(best.x, 2)} · mean f = ${SG.fmt(mean)} · offspring that survived: ${nSurv}/${offs.length} · strategy ${st.plus ? '(μ+λ): survivors from P ∪ P′ (elitist)' : '(μ,λ): survivors only from P′ (parents die)'}`;
      F.redraw();
    }
    upd();
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.slider({ label: 'μ', min: 2, max: 30, value: st.mu, onInput: v => { st.mu = Math.max(2, Math.round(v)); init(); upd(); } }),
      SG.slider({ label: 'λ', min: 1, max: 60, value: st.lambda, onInput: v => { st.lambda = Math.max(1, Math.round(v)); upd(); } }),
      SG.slider({ label: 'σ (mutation)', min: 0.05, max: 2, step: 0.05, value: st.sigma, format: v => v.toFixed(2), onInput: v => { st.sigma = v; } }),
      SG.select({ label: 'Survivor sel.', value: 'plus', options: [{ value: 'plus', label: '(μ+λ)' }, { value: 'comma', label: '(μ,λ)' }], onChange: v => { st.plus = v === 'plus'; upd(); } }),
      SG.button('Next generation', () => { nextGen(); upd(); }, { kind: 'primary' }),
      SG.button('+50 gens', () => { for (let i = 0; i < 50; i++) nextGen(); upd(); }),
      SG.button('Re-initialise', () => { st.seed++; init(); upd(); }, { kind: 'ghost' })
    ));
    const un = SG.onLens(() => F.redraw());
    return () => { un(); F.destroy(); };
  }

  /* ======================= VIZ 3: bitstring crossover & mutation ======================= */
  function vizBits(el) {
    const tutF = b => b[0] + b[2] + b[0] * b[1] + b[2] * b[3] + b[4] * b[5] - 3 * b[0] * b[1] * b[2];
    const presets = {
      onemax: { n: 9, A: [0, 0, 0, 0, 1, 0, 0, 0, 0], B: [1, 1, 0, 1, 0, 0, 0, 0, 1], cut: 4, fit: b => b.reduce((a, c) => a + c, 0), name: 'OneMax f(x)=Σx_i' },
      tutorial: { n: 6, A: [1, 0, 1, 1, 0, 0], B: [1, 1, 1, 1, 1, 1], cut: 3, fit: tutF, name: 'Tutorial f = x1+x3+x1x2+x3x4+x5x6−3x1x2x3' }
    };
    const st = { preset: 'onemax', mode: 'one', p: 0.1, seed: 1 };
    let P, A, B, cut, mask, C1, C2, flipped1, flipped2, r = SG.rng(99), pSl = null;
    function load() { P = presets[st.preset]; A = P.A.slice(); B = P.B.slice(); cut = P.cut; mask = A.map((_, i) => (i % 2 ? 1 : 0)); st.p = 1 / P.n; if (pSl) { pSl.querySelector('input').value = st.p; pSl.querySelector('output').textContent = st.p.toFixed(2); } cross(); }
    function cross() {
      if (st.mode === 'one') { C1 = A.map((v, i) => (i < cut ? v : B[i])); C2 = B.map((v, i) => (i < cut ? v : A[i])); }
      else { C1 = A.map((v, i) => (mask[i] ? B[i] : v)); C2 = A.map((v, i) => (mask[i] ? v : B[i])); }
      flipped1 = C1.map(() => false); flipped2 = C2.map(() => false);
    }
    function mutate() {
      flipped1 = C1.map(() => r() < st.p); flipped2 = C2.map(() => r() < st.p);
      C1 = C1.map((v, i) => (flipped1[i] ? 1 - v : v)); C2 = C2.map((v, i) => (flipped2[i] ? 1 - v : v));
    }
    load();
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const n = P.n, lab = W < 520 ? 60 : 110, cell = Math.min(38, (W - lab - 70) / n), x0 = lab;
      const rows = [['parent 1', A, 'A', null], ['parent 2', B, 'B', null], [W < 520 ? 'mask' : (st.mode === 'one' ? 'cut point' : 'uniform mask'), null, 'M', null], ['offspring 1', C1, 'C1', flipped1], ['offspring 2', C2, 'C2', flipped2]];
      rows.forEach(([name, bits, key, fl], ri) => {
        const y = 12 + ri * (cell + 14);
        s.appendChild(txt(4, y + cell * 0.65, name));
        if (key === 'M') {
          if (st.mode === 'one') {
            for (let i = 1; i < n; i++) {
              const gx = x0 + i * cell; const on = i === cut;
              s.appendChild(SG.svg('rect', { x: gx - 6, y, width: 12, height: cell, fill: on ? 'var(--accent)' : 'var(--grid)', 'fill-opacity': on ? 1 : 0.5, style: 'cursor:pointer', onclick: () => { cut = i; cross(); upd(); } }));
            }
          } else {
            mask.forEach((m, i) => {
              s.appendChild(SG.svg('rect', { x: x0 + i * cell + 2, y, width: cell - 4, height: cell, fill: m ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': 0.5, style: 'cursor:pointer', onclick: () => { mask[i] = 1 - mask[i]; cross(); upd(); } }));
              s.appendChild(txt(x0 + i * cell + cell / 2 - 4, y + cell * 0.65, m ? 'B' : 'A', { 'pointer-events': 'none' }));
            });
          }
          return;
        }
        bits.forEach((b, i) => {
          let src = key === 'A' ? 1 : key === 'B' ? 2 : 0;
          if (key === 'C1') src = st.mode === 'one' ? (i < cut ? 1 : 2) : (mask[i] ? 2 : 1);
          if (key === 'C2') src = st.mode === 'one' ? (i < cut ? 2 : 1) : (mask[i] ? 1 : 2);
          const click = (key === 'A' || key === 'B') ? () => { (key === 'A' ? A : B)[i] = 1 - b; cross(); upd(); } : null;
          s.appendChild(SG.svg('rect', { x: x0 + i * cell + 2, y, width: cell - 4, height: cell, fill: src === 1 ? 'var(--c1)' : 'var(--c2)', 'fill-opacity': 0.35, stroke: fl && fl[i] ? 'var(--bad)' : 'var(--grid)', 'stroke-width': fl && fl[i] ? 3 : 1, style: click ? 'cursor:pointer' : null, onclick: click }));
          s.appendChild(txt(x0 + i * cell + cell / 2 - 4, y + cell * 0.65, String(b), { 'font-size': 14, 'pointer-events': 'none', 'font-weight': fl && fl[i] ? 'bold' : null }));
        });
        s.appendChild(txt(x0 + n * cell + 8, y + cell * 0.65, 'f=' + P.fit(bits), { 'font-weight': 'bold' }));
      });
    }, { height: 280, label: 'bitstring crossover and mutation' });
    function upd() {
      info.innerHTML = `Fitness: <b>${P.name}</b> (maximise). ${st.mode === 'one' ? `1-point crossover after position ${cut}: offspring 1 = parent 1[1..${cut}] + parent 2[${cut + 1}..${P.n}], offspring 2 the other way round.` : 'Uniform crossover: the mask picks, for every gene, which parent offspring 1 inherits from; offspring 2 is the complement.'} Bit-flip mutation: each bit flips independently with p = ${SG.fmt(st.p)} → expected ${SG.fmt(st.p * P.n, 2)} flips per offspring, P(no flip) = (1−p)<sup>n</sup> = ${SG.sig(Math.pow(1 - st.p, P.n))}. Red-framed bits were flipped. Click parent bits to edit them.`; // 2dp exception: P(no flip) can be tiny (e.g. 0.0016) -> 2 significant digits
      F.redraw();
    }
    pSl = SG.slider({ label: 'mutation p', min: 0, max: 0.5, step: 0.01, value: 0.1, format: v => v.toFixed(2), onInput: v => { st.p = v; upd(); } });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'Problem', value: 'onemax', options: [{ value: 'onemax', label: 'OneMax, n=9 (slide parents)' }, { value: 'tutorial', label: 'Tutorial Ex. 3, n=6' }], onChange: v => { st.preset = v; load(); upd(); } }),
      SG.select({ label: 'Crossover', value: 'one', options: [{ value: 'one', label: '1-point (click a gap)' }, { value: 'uni', label: 'uniform (click mask)' }], onChange: v => { st.mode = v; cross(); upd(); } }),
      SG.button('Random mask/cut', () => { if (st.mode === 'one') cut = 1 + Math.floor(r() * (P.n - 1)); else mask = mask.map(() => (r() < 0.5 ? 1 : 0)); cross(); upd(); }),
      pSl,
      SG.button('Mutate offspring', () => { mutate(); upd(); }, { kind: 'primary' }),
      SG.button('Undo mutation', () => { cross(); upd(); }, { kind: 'ghost' })
    ));
    load(); upd();
    return () => F.destroy();
  }

  /* ======================= VIZ 4: roulette vs tournament ======================= */
  function vizSelect(el) {
    const sets = { tutorial: [3, 0, 2, 3], skew: [10, 1, 1, 1, 1, 1], flat: [101, 100, 100, 100, 100, 99], mixed: [8, 6, 5, 3, 2, 1] };
    const st = { set: 'tutorial', k: 2 };
    let emp = null;
    function probs(fs) {
      const tot = fs.reduce((a, b) => a + b, 0), n = fs.length;
      const rou = fs.map(f => (tot ? f / tot : 1 / n));
      // tournament with replacement: P(best of k has rank-group) = (b/n)^k - ((a-1)/n)^k, split among ties
      const order = fs.map((f, i) => ({ f, i })).sort((a, b) => a.f - b.f);
      const tour = new Array(n).fill(0); let pos = 0;
      while (pos < n) {
        let end = pos; while (end + 1 < n && order[end + 1].f === order[pos].f) end++;
        const pr = Math.pow((end + 1) / n, st.k) - Math.pow(pos / n, st.k), cnt = end - pos + 1;
        for (let j = pos; j <= end; j++) tour[order[j].i] = pr / cnt;
        pos = end + 1;
      }
      return { rou, tour };
    }
    function simulate() {
      const fs = sets[st.set], n = fs.length, r = SG.rng(Date.now() % 100000), N = 1000, tot = fs.reduce((a, b) => a + b, 0);
      const cr = new Array(n).fill(0), ct = new Array(n).fill(0);
      for (let t = 0; t < N; t++) {
        let u = r() * tot, j = 0; for (; j < n - 1; j++) { u -= fs[j]; if (u < 0) break; } cr[j]++;
        let best = -1; for (let q = 0; q < st.k; q++) { const c = Math.floor(r() * n); if (best < 0 || fs[c] > fs[best] || (fs[c] === fs[best] && r() < 0.5)) best = c; } ct[best]++;
      }
      emp = { rou: cr.map(c => c / N), tour: ct.map(c => c / N) };
    }
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const fs = sets[st.set], n = fs.length, { rou, tour } = probs(fs);
      const m = { l: 40, r: 10, t: 26, b: 40 };
      const gw = (W - m.l - m.r) / n, Y = SG.scale([0, 1], [H - m.b, m.t]);
      [0, 0.25, 0.5, 0.75, 1].forEach(v => { s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: 'var(--grid)' })); s.appendChild(txt(4, Y(v) + 4, SG.fmt(v * 100, 0) + '%')); });
      fs.forEach((f, i) => {
        const bx = m.l + i * gw, bw = gw * 0.36;
        s.appendChild(SG.svg('rect', { x: bx + gw * 0.12, y: Y(rou[i]), width: bw, height: Y(0) - Y(rou[i]), fill: 'var(--c1)' }));
        s.appendChild(SG.svg('rect', { x: bx + gw * 0.5, y: Y(tour[i]), width: bw, height: Y(0) - Y(tour[i]), fill: 'var(--c4)' }));
        if (W >= 520) { s.appendChild(txt(bx + gw * 0.12, Y(rou[i]) - 3, SG.fmt(rou[i] * 100, 1))); s.appendChild(txt(bx + gw * 0.5, Y(tour[i]) - 3, SG.fmt(tour[i] * 100, 1))); }
        if (emp) {
          s.appendChild(SG.svg('circle', { cx: bx + gw * 0.12 + bw / 2, cy: Y(emp.rou[i]), r: 4, fill: 'var(--ink)' }));
          s.appendChild(SG.svg('circle', { cx: bx + gw * 0.5 + bw / 2, cy: Y(emp.tour[i]), r: 4, fill: 'var(--ink)' }));
        }
        s.appendChild(txt(bx + gw * 0.2, H - m.b + 16, (W < 520 ? '' : 'ind ') + (i + 1)));
        s.appendChild(txt(bx + gw * 0.2, H - m.b + 32, 'f=' + f));
      });
      s.appendChild(SG.svg('rect', { x: m.l, y: 6, width: 12, height: 12, fill: 'var(--c1)' })); s.appendChild(txt(m.l + 16, 16, 'fitness-proportional (roulette)'));
      if (W >= 520) {
        s.appendChild(SG.svg('rect', { x: m.l + 220, y: 6, width: 12, height: 12, fill: 'var(--c4)' }));
        s.appendChild(txt(m.l + 236, 16, 'tournament, k = ' + st.k + '   (● = 1000 simulated draws)'));
      }
    }, { height: 300, label: 'selection probabilities' });
    function upd() {
      const fs = sets[st.set], { rou, tour } = probs(fs);
      const iB = fs.indexOf(Math.max(...fs)), iW = fs.indexOf(Math.min(...fs));
      info.innerHTML = `Roulette: P(x) = f(x) / Σ f(y). Tournament (k = ${st.k}, with replacement): an individual with rank r (1 = worst … n = best, distinct fitness) wins with probability (r/n)<sup>k</sup> − ((r−1)/n)<sup>k</sup>. Best individual: roulette ${SG.fmt(100 * rou[iB], 1)}% vs tournament ${SG.fmt(100 * tour[iB], 1)}%; worst: ${SG.fmt(100 * rou[iW], 1)}% vs ${SG.fmt(100 * tour[iW], 1)}%. ` +
        (st.set === 'flat' ? '<b>Notice:</b> fitness values 99…101 are almost equal, so roulette is nearly uniform (tiny selection pressure, the "later stages" problem), while the tournament only looks at ranks.' : st.set === 'skew' ? '<b>Notice:</b> one super-individual grabs half the roulette wheel — the risk of premature convergence.' : '');
      F.redraw();
    }
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'Population', value: 'tutorial', options: [{ value: 'tutorial', label: 'Tutorial Ex. 3 (3,0,2,3)' }, { value: 'skew', label: 'One super-individual' }, { value: 'flat', label: 'Nearly equal fitness (late run)' }, { value: 'mixed', label: 'Mixed' }], onChange: v => { st.set = v; emp = null; upd(); } }),
      SG.slider({ label: 'tournament k', min: 1, max: 8, value: st.k, onInput: v => { st.k = v; emp = null; upd(); } }),
      SG.button('Simulate 1000 selections', () => { simulate(); upd(); }, { kind: 'primary' })
    ));
    upd();
    return () => F.destroy();
  }

  /* ======================= VIZ 5: stochasticity — 20 runs ======================= */
  function vizRuns(el) {
    const st = { fn: 'rastrigin', iters: 200, sA: 0.3, sB: 1.5, fixed: true, off: 0 };
    let res = null;
    function run() {
      const fn = FNS[st.fn].f, start = st.fixed ? [-4, 5] : null;
      const go = sg => Array.from({ length: 20 }, (_, i) => runES(fn, 1000 + i * 37 + st.off, sg, st.iters, false, start));
      res = { A: go(st.sA), B: go(st.sB) };
    }
    const q = (a, p) => { const s = a.slice().sort((x, y) => x - y), h = (s.length - 1) * p, lo = Math.floor(h); return s[lo] + (s[Math.ceil(h)] - s[lo]) * (h - lo); };
    run();
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const m = { l: 44, r: 10, t: 14, b: 34 };
      const all = res.A.concat(res.B), mx = Math.max(...all, 1e-3) * 1.05;
      const Y = SG.scale([0, mx], [H - m.b, m.t]);
      for (let i = 0; i <= 4; i++) { const v = mx * i / 4; s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: 'var(--grid)' })); s.appendChild(txt(2, Y(v) + 4, SG.fmt(v, v < 10 ? 1 : 0))); }
      [['A', st.sA, 'var(--c1)'], ['B', st.sB, 'var(--c2)']].forEach(([key, sg, col], gi) => {
        const arr = res[key], cx = m.l + (W - m.l - m.r) * (gi === 0 ? 0.28 : 0.72), bw = Math.min(90, (W - m.l) * 0.18);
        const q1 = q(arr, 0.25), md = q(arr, 0.5), q3 = q(arr, 0.75);
        s.appendChild(SG.svg('rect', { x: cx - bw / 2, y: Y(q3), width: bw, height: Math.max(1, Y(q1) - Y(q3)), fill: col, 'fill-opacity': 0.2, stroke: col }));
        s.appendChild(SG.svg('line', { x1: cx - bw / 2, x2: cx + bw / 2, y1: Y(md), y2: Y(md), stroke: 'var(--ink)', 'stroke-width': 3 }));
        const rr = SG.rng(gi + 3);
        arr.forEach(v => s.appendChild(SG.svg('circle', { cx: cx + bw * 0.9 + (rr() - 0.5) * bw * 0.5, cy: Y(v), r: 4, fill: col, 'fill-opacity': 0.8 })));
        s.appendChild(txt(cx - bw / 2, H - 12, `σ = ${sg} · median ${SG.fmt(md, 2)}`));
      });
    }, { height: 300, label: 'final fitness of 20 runs' });
    function upd() {
      run();
      const best = a => Math.min(...a), worst = a => Math.max(...a);
      info.innerHTML = `20 independent (1+1)-ES runs per configuration on <b>${FNS[st.fn].label}</b> (minimise), budget ${st.iters} iterations, ${st.fixed ? 'identical start (−4, 5) — only the random seed differs' : 'random start points'}. Config A: best ${SG.fmt(best(res.A))}, worst ${SG.fmt(worst(res.A))}. Config B: best ${SG.fmt(best(res.B))}, worst ${SG.fmt(worst(res.B))}. One single run could have told you either story — compare <b>distributions / medians</b>, not single values.`;
      F.redraw();
    }
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'Landscape', value: st.fn, options: Object.keys(FNS).map(k => ({ value: k, label: FNS[k].label })), onChange: v => { st.fn = v; upd(); } }),
      SG.slider({ label: 'σ config A', min: 0.05, max: 3, step: 0.05, value: st.sA, format: v => v.toFixed(2), onInput: v => { st.sA = v; upd(); } }),
      SG.slider({ label: 'σ config B', min: 0.05, max: 3, step: 0.05, value: st.sB, format: v => v.toFixed(2), onInput: v => { st.sB = v; upd(); } }),
      SG.slider({ label: 'budget', min: 20, max: 1000, step: 20, value: st.iters, onInput: v => { st.iters = v; upd(); } }),
      SG.select({ label: 'Start', value: 'fixed', options: [{ value: 'fixed', label: 'fixed (−4,5)' }, { value: 'rand', label: 'random' }], onChange: v => { st.fixed = v === 'fixed'; upd(); } }),
      SG.button('New 20 seeds', () => { st.off += 1000; upd(); }, { kind: 'primary' })
    ));
    run(); upd();
    return () => F.destroy();
  }

  /* ======================= VIZ 6: Gaussian mutation clouds ======================= */
  function vizGauss(el) {
    const st = { s1: 1, s2: 1, rho: 0, n: 300 };
    const F = SG.fig(el, (s, W, H) => {
      const side = Math.min(W - 20, H - 10), ox = (W - side) / 2;
      const S = SG.scale([-4, 4], [ox, ox + side]), T = SG.scale([-4, 4], [5 + side, 5]);
      s.appendChild(SG.svg('rect', { x: ox, y: 5, width: side, height: side, fill: 'none', stroke: 'var(--grid)' }));
      s.appendChild(SG.svg('line', { x1: S(0), x2: S(0), y1: 5, y2: 5 + side, stroke: 'var(--grid)' }));
      s.appendChild(SG.svg('line', { x1: ox, x2: ox + side, y1: T(0), y2: T(0), stroke: 'var(--grid)' }));
      const r = SG.rng(17);
      for (let i = 0; i < st.n; i++) {
        const a = SG.randn(r), b = SG.randn(r);
        const z1 = st.s1 * a, z2 = st.s2 * (st.rho * a + Math.sqrt(1 - st.rho * st.rho) * b);
        s.appendChild(SG.svg('circle', { cx: S(z1), cy: T(z2), r: 2, fill: 'var(--c1)', 'fill-opacity': 0.6 }));
      }
      s.appendChild(SG.svg('circle', { cx: S(0), cy: T(0), r: 5, fill: 'var(--bad)' }));
      s.appendChild(txt(ox + 4, 20, st.rho !== 0 ? 'full Σ (correlated)' : st.s1 === st.s2 ? 'diagonal Σ, equal variances' : 'diagonal Σ, different variances'));
    }, { height: 280, label: 'Gaussian mutation samples' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'σ₁', min: 0.1, max: 2, step: 0.1, value: 1, format: v => v.toFixed(1), onInput: v => { st.s1 = v; F.redraw(); } }),
      SG.slider({ label: 'σ₂', min: 0.1, max: 2, step: 0.1, value: 1, format: v => v.toFixed(1), onInput: v => { st.s2 = v; F.redraw(); } }),
      SG.slider({ label: 'correlation ρ', min: -0.95, max: 0.95, step: 0.05, value: 0, format: v => v.toFixed(2), onInput: v => { st.rho = v; F.redraw(); } })
    ));
    return () => F.destroy();
  }

  /* ======================= v3: population EA engine (real algorithm, minimisation) ======================= */
  const OPT = { sphere: [[0, 0]], rastrigin: [[0, 0]], himmelblau: [[3, 2], [-2.805, 3.131], [-3.779, -3.283], [3.584, -1.848]] };
  const quant = (a, p) => { const s = a.slice().sort((x, y) => x - y), h = (s.length - 1) * p, lo = Math.floor(h); return s[lo] + (s[Math.ceil(h)] - s[lo]) * (h - lo); };
  /** (μ+λ)/(μ,λ)-EA: binary tournament parent selection, intermediate recombination (α = 0.5), Gaussian mutation N(0, σ²I). */
  function runPop(fn, o) {
    const r = SG.rng(o.seed), mu = o.mu, lam = o.plus ? o.lambda : Math.max(o.lambda, o.mu);
    const mk = (x, y) => { x = clip(x, LO, HI); y = clip(y, LO, HI); return [x, y, fn(x, y)]; };
    let pop = Array.from({ length: mu }, () => mk(LO + r() * (HI - LO), LO + r() * (HI - LO)));
    const tour = () => { const a = pop[Math.floor(r() * pop.length)], b = pop[Math.floor(r() * pop.length)]; return a[2] <= b[2] ? a : b; };
    const hist = [];
    const rec = () => {
      let best = Infinity, cx = 0, cy = 0;
      pop.forEach(p => { best = Math.min(best, p[2]); cx += p[0]; cy += p[1]; });
      cx /= pop.length; cy /= pop.length;
      const div = pop.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cy), 0) / pop.length;
      hist.push({ pop: pop.map(p => p.slice()), best, div, evals: mu + (hist.length) * lam });
    };
    rec();
    for (let g = 0; g < o.gens; g++) {
      const off = [];
      for (let i = 0; i < lam; i++) {
        const p1 = tour(), p2 = tour();
        off.push(mk(0.5 * p1[0] + 0.5 * p2[0] + o.sigma * SG.randn(r), 0.5 * p1[1] + 0.5 * p2[1] + o.sigma * SG.randn(r)));
      }
      const cand = o.plus ? pop.concat(off) : off;
      cand.sort((a, b) => a[2] - b[2]); pop = cand.slice(0, mu); rec();
    }
    return hist;
  }
  function axisLabel(s, x, y, t, o) { s.appendChild(txt(x, y, t, Object.assign({ fill: 'var(--muted)' }, o || {}))); }
  /** path string for a polyline; uses d3.line when available */
  function linePath(pts, X, Y) {
    if (window.d3 && d3.line) return d3.line().x(p => X(p[0])).y(p => Y(p[1])).curve(d3.curveMonotoneX)(pts);
    return pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]) + ',' + Y(p[1])).join('');
  }
  /** band between lo/hi: pts = [x, lo, hi] */
  function bandPath(pts, X, Y) {
    if (window.d3 && d3.area) return d3.area().x(p => X(p[0])).y0(p => Y(p[1])).y1(p => Y(p[2])).curve(d3.curveMonotoneX)(pts);
    return pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]) + ',' + Y(p[2])).join('') + pts.slice().reverse().map(p => 'L' + X(p[0]) + ',' + Y(p[1])).join('') + 'Z';
  }
  function lensNoun() { return { food: 'recipes', football: 'plays', moto: 'setups', plain: 'individuals' }[SG.lens()] || 'individuals'; }

  /* ======================= VIZ 7: population cloud on a contour landscape (D3 contours) ======================= */
  function vizContour(el) {
    const st = { fn: 'himmelblau', mu: 10, lambda: 20, sigma: 0.4, plus: true, seed: 2, g: 0 };
    const G = 30; let hist, timer = null;
    const cache = {};
    function field(name) {
      if (cache[name]) return cache[name];
      const N = 64, vals = new Array(N * N), fn = FNS[name].f;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) vals[j * N + i] = Math.log(1 + fn(LO + (i + 0.5) / N * (HI - LO), HI - (j + 0.5) / N * (HI - LO)));
      let mn = Infinity, mx = -Infinity; vals.forEach(v => { mn = Math.min(mn, v); mx = Math.max(mx, v); });
      return (cache[name] = { N, vals, mn, mx });
    }
    function recompute() { hist = runPop(FNS[st.fn].f, { mu: st.mu, lambda: st.lambda, plus: st.plus, sigma: st.sigma, seed: st.seed * 97 + 3, gens: G }); }
    recompute();
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const side = Math.min(W - 20, H - 10), ox = (W - side) / 2, oy = 5;
      const sx = SG.scale([LO, HI], [ox, ox + side]), sy = SG.scale([LO, HI], [oy + side, oy]);
      const fd = field(st.fn);
      s.appendChild(SG.svg('rect', { x: ox, y: oy, width: side, height: side, fill: 'var(--panel)' }));
      if (window.d3 && d3.contours && d3.geoPath && d3.geoIdentity) {
        const th = d3.range(1, 13).map(i => fd.mn + (fd.mx - fd.mn) * i / 13);
        const cs = d3.contours().size([fd.N, fd.N]).thresholds(th)(fd.vals);
        const path = d3.geoPath(d3.geoIdentity().scale(side / fd.N).translate([ox, oy]));
        cs.forEach(c => s.appendChild(SG.svg('path', { d: path(c), fill: 'var(--c1)', 'fill-opacity': 0.075, stroke: 'var(--c1)', 'stroke-opacity': 0.35, 'stroke-width': 0.7 })));
      } else {
        const cw = side / fd.N;
        for (let j = 0; j < fd.N; j++) for (let i = 0; i < fd.N; i += 1) {
          const t = (fd.vals[j * fd.N + i] - fd.mn) / (fd.mx - fd.mn || 1);
          s.appendChild(SG.svg('rect', { x: ox + i * cw, y: oy + j * cw, width: cw + 0.5, height: cw + 0.5, fill: 'var(--c1)', 'fill-opacity': SG.fmt(0.05 + 0.8 * t) }));
        }
      }
      s.appendChild(SG.svg('rect', { x: ox, y: oy, width: side, height: side, fill: 'none', stroke: 'var(--grid)' }));
      OPT[st.fn].forEach(([a, b]) => { const X = sx(a), Y = sy(b); s.appendChild(SG.svg('path', { d: `M${X - 6},${Y}L${X + 6},${Y}M${X},${Y - 6}L${X},${Y + 6}`, stroke: 'var(--good)', 'stroke-width': 2.5 })); });
      const cur = hist[st.g], prev = st.g > 0 ? hist[st.g - 1] : null;
      if (prev) prev.pop.forEach(p => s.appendChild(SG.svg('circle', { cx: sx(p[0]), cy: sy(p[1]), r: 4, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1 })));
      let best = cur.pop[0];
      cur.pop.forEach(p => { if (p[2] < best[2]) best = p; s.appendChild(SG.svg('circle', { cx: sx(p[0]), cy: sy(p[1]), r: 5, fill: 'var(--c2)', 'fill-opacity': 0.85, stroke: 'var(--ink)', 'stroke-width': 0.7 })); });
      s.appendChild(SG.svg('circle', { cx: sx(best[0]), cy: sy(best[1]), r: 8, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      s.appendChild(txt(ox + 6, oy + 16, 'g = ' + st.g, { 'font-weight': 'bold' }));
      if (W >= 520) axisLabel(s, ox + 6, oy + side - 8, 'contours = f (inner rings = low f = good) · + = global optima');
    }, { height: 360, label: 'population on a contour landscape' });
    const gSl = SG.slider({ label: 'generation g', min: 0, max: G, value: 0, onInput: v => { st.g = v; upd(); } });
    function setG(v) { st.g = v; const i = gSl.querySelector('input'), o = gSl.querySelector('output'); if (i) i.value = v; if (o) o.textContent = String(v); upd(); }
    function upd() {
      const h = hist[st.g];
      info.innerHTML = `Generation <b>${st.g}</b> of a real ${st.plus ? '(μ+λ)' : '(μ,λ)'}-EA (μ = ${st.mu}, λ = ${st.lambda}, binary tournament, intermediate recombination α = 0.5, Gaussian mutation σ = ${SG.fmt(st.sigma, 2)}). Filled dots = the ${st.mu} current ${lensNoun()}, hollow = previous generation, ring = best. Best f = <b>${SG.fmt(h.best)}</b>, spread (mean distance to centre) = ${SG.fmt(h.div, 2)}. The cloud starts uniform (initialisation) and is pulled into a basin by selection.`;
      F.redraw();
    }
    const playBtn = SG.button('▶ Play generations', () => {
      if (timer) { clearInterval(timer); timer = null; playBtn.textContent = '▶ Play generations'; return; }
      if (st.g >= G) setG(0);
      playBtn.textContent = '❚❚ Pause';
      timer = setInterval(() => { if (st.g >= G) { clearInterval(timer); timer = null; playBtn.textContent = '▶ Play generations'; return; } setG(st.g + 1); }, 350);
    }, { kind: 'primary' });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'Landscape', value: st.fn, options: Object.keys(FNS).map(k => ({ value: k, label: FNS[k].label })), onChange: v => { st.fn = v; recompute(); upd(); } }),
      gSl, playBtn,
      SG.select({ label: 'Survivors', value: 'plus', options: [{ value: 'plus', label: '(μ+λ)' }, { value: 'comma', label: '(μ,λ)' }], onChange: v => { st.plus = v === 'plus'; recompute(); upd(); } }),
      SG.slider({ label: 'σ', min: 0.05, max: 1.5, step: 0.05, value: st.sigma, format: v => v.toFixed(2), onInput: v => { st.sigma = v; recompute(); upd(); } }),
      SG.button('New seed', () => { st.seed++; recompute(); setG(0); }, { kind: 'ghost' })
    ));
    upd();
    const un = SG.onLens(upd);
    return () => { if (timer) clearInterval(timer); un(); F.destroy(); };
  }

  /* ======================= VIZ 8: convergence median ± IQR over many runs ======================= */
  function vizConverge(el) {
    const st = { fn: 'rastrigin', plus: true, sigma: 0.2, off: 0 };
    const B = 1000, R = 25;
    const CFG = [{ mu: 2, lambda: 3, col: 'var(--c4)' }, { mu: 20, lambda: 25, col: 'var(--c1)' }];
    let res;
    function compute() {
      res = CFG.map((c, ci) => {
        const gens = Math.floor((B - c.mu) / c.lambda);
        const runs = Array.from({ length: R }, (_, i) => runPop(FNS[st.fn].f, { mu: c.mu, lambda: c.lambda, plus: st.plus, sigma: st.sigma, seed: 500 + i * 31 + ci * 7 + st.off, gens }));
        const pts = [];
        for (let g = 0; g <= gens; g += Math.max(1, Math.floor(gens / 60))) {
          const v = runs.map(h => h[g].best);
          pts.push([runs[0][g].evals, quant(v, 0.25), quant(v, 0.5), quant(v, 0.75)]);
        }
        return { c, pts, final: runs.map(h => h[h.length - 1].best) };
      });
    }
    compute();
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const m = { l: 44, r: 12, t: 26, b: 34 };
      const mx = Math.max(1, ...res.map(r => Math.max(...r.pts.map(p => p[3])))) * 1.05;
      const X = SG.scale([0, B], [m.l, W - m.r]), Y = SG.scale([0, mx], [H - m.b, m.t]);
      if (window.d3 && d3.axisBottom && d3.select && d3.scaleLinear) {
        const xs = d3.scaleLinear().domain([0, B]).range([m.l, W - m.r]), ys = d3.scaleLinear().domain([0, mx]).range([H - m.b, m.t]);
        const sel = d3.select(s);
        sel.append('g').attr('transform', `translate(0,${H - m.b})`).style('color', 'var(--muted)').call(d3.axisBottom(xs).ticks(W < 520 ? 3 : 6));
        sel.append('g').attr('transform', `translate(${m.l},0)`).style('color', 'var(--muted)').call(d3.axisLeft(ys).ticks(4));
        sel.append('g').selectAll('line').data(ys.ticks(4)).join('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', d => ys(d)).attr('y2', d => ys(d)).attr('stroke', 'var(--grid)').attr('stroke-opacity', 0.6);
      } else {
        for (let i = 0; i <= 4; i++) { const v = mx * i / 4; s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: 'var(--grid)' })); s.appendChild(txt(4, Y(v) + 4, SG.fmt(v, 0))); }
      }
      res.forEach(r => {
        s.appendChild(SG.svg('path', { d: bandPath(r.pts.map(p => [p[0], p[1], p[3]]), X, Y), fill: r.c.col, 'fill-opacity': 0.2, stroke: 'none' }));
        s.appendChild(SG.svg('path', { d: linePath(r.pts.map(p => [p[0], p[2]]), X, Y), fill: 'none', stroke: r.c.col, 'stroke-width': 2.5 }));
      });
      let lx = m.l + 4;
      res.forEach(r => { s.appendChild(SG.svg('rect', { x: lx, y: 6, width: 12, height: 12, fill: r.c.col })); const t = `μ=${r.c.mu}, λ=${r.c.lambda}`; s.appendChild(txt(lx + 16, 16, t)); lx += 30 + t.length * 6.5; });
      if (W >= 520) s.appendChild(txt(lx, 16, 'line = median, band = 25–75 % of ' + R + ' runs', { fill: 'var(--muted)' }));
      axisLabel(s, W - m.r - (W < 520 ? 110 : 190), H - 4, W < 520 ? 'function evaluations' : 'function evaluations (budget)');
    }, { height: 320, label: 'convergence over many runs' });
    function upd() {
      const md = res.map(r => SG.fmt(quant(r.final, 0.5), 2));
      info.innerHTML = `${R} independent runs per configuration of our simple ${st.plus ? '(μ+λ)' : '(μ,λ)'}-EA on <b>${FNS[st.fn].label}</b> (minimise), same budget of ${B} evaluations, so the large population runs fewer generations. Median final best f: μ=2/λ=3 → <b>${md[0]}</b>, μ=20/λ=25 → <b>${md[1]}</b>. ${+md[1] < +md[0] ? 'Here the larger population wins — the same message as the slide\'s CMA-ES boxplots (there: (2,3) bad, (50,200) best).' : 'With this σ the tiny population is not worse — configuration effects depend on the other settings (try σ = 0.2).'} Population size is a parameter worth configuring, and you only see its effect by looking at <b>many runs</b>. ${st.plus ? '' : 'With (μ,λ) the curves can rise again: no elitism.'}`;
      F.redraw();
    }
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'Landscape', value: st.fn, options: Object.keys(FNS).map(k => ({ value: k, label: FNS[k].label })), onChange: v => { st.fn = v; compute(); upd(); } }),
      SG.select({ label: 'Survivors', value: 'plus', options: [{ value: 'plus', label: '(μ+λ)' }, { value: 'comma', label: '(μ,λ)' }], onChange: v => { st.plus = v === 'plus'; compute(); upd(); } }),
      SG.slider({ label: 'σ', min: 0.05, max: 1.5, step: 0.05, value: st.sigma, format: v => v.toFixed(2), onInput: v => { st.sigma = v; compute(); upd(); } }),
      SG.button('New seeds', () => { st.off += 1000; compute(); upd(); }, { kind: 'primary' })
    ));
    upd();
    return () => F.destroy();
  }

  /* ======================= VIZ 9: diversity over generations, (μ+λ) vs (μ,λ) ======================= */
  function vizDiversity(el) {
    const st = { fn: 'rastrigin', sigma: 0.5, mu: 10, lambda: 30, off: 0 };
    const G = 60, R = 20;
    let res;
    function compute() {
      res = [true, false].map(plus => {
        const runs = Array.from({ length: R }, (_, i) => runPop(FNS[st.fn].f, { mu: st.mu, lambda: st.lambda, plus, sigma: st.sigma, seed: 900 + i * 17 + st.off, gens: G }));
        return { plus, div: runs[0].map((_, g) => quant(runs.map(h => h[g].div), 0.5)), best: runs[0].map((_, g) => quant(runs.map(h => h[g].best), 0.5)) };
      });
    }
    compute();
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const m = { l: 44, r: 12, t: 24, b: 26 }, gap = 30, ph = (H - m.t - m.b - gap) / 2;
      const X = SG.scale([0, G], [m.l, W - m.r]);
      const panels = [['div', W < 520 ? 'diversity' : 'diversity (mean distance to population centre)', m.t], ['best', W < 520 ? 'best f in P' : 'best f in current population (minimise)', m.t + ph + gap]];
      panels.forEach(([key, title, top]) => {
        const mx = Math.max(1e-3, ...res.map(r => Math.max(...r[key]))) * 1.08;
        const Y = SG.scale([0, mx], [top + ph, top]);
        [0, 0.5, 1].forEach(t => { s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: Y(mx * t), y2: Y(mx * t), stroke: 'var(--grid)' })); s.appendChild(txt(4, Y(mx * t) + 4, SG.fmt(mx * t, 1))); });
        s.appendChild(txt(m.l + 4, top - 6, title, { 'font-weight': 'bold' }));
        res.forEach(r => s.appendChild(SG.svg('path', { d: linePath(r[key].map((v, g) => [g, v]), X, Y), fill: 'none', stroke: r.plus ? 'var(--c1)' : 'var(--c2)', 'stroke-width': 2.5, 'stroke-dasharray': r.plus ? null : '6 3' })));
      });
      const lx = W - m.r - (W < 520 ? 150 : 190);
      [['var(--c1)', '(μ+λ) elitist', null], ['var(--c2)', '(μ,λ) comma', '6 3']].forEach(([c, t, da], i) => {
        s.appendChild(SG.svg('line', { x1: lx + i * (W < 520 ? 78 : 100), x2: lx + i * (W < 520 ? 78 : 100) + 16, y1: 8, y2: 8, stroke: c, 'stroke-width': 3, 'stroke-dasharray': da }));
        s.appendChild(txt(lx + i * (W < 520 ? 78 : 100) + 20, 12, W < 520 ? t.split(' ')[0] : t));
      });
      axisLabel(s, m.l, H - 6, W < 520 ? 'generation g →' : 'generation g →   (median of ' + R + ' runs)');
    }, { height: 340, label: 'diversity over generations' });
    function upd() {
      const p = res[0], c = res[1];
      info.innerHTML = `μ = ${st.mu}, λ = ${st.lambda}, σ = ${SG.fmt(st.sigma, 2)} on <b>${FNS[st.fn].label}</b>. After ${G} generations the median diversity is <b>${SG.fmt(p.div[G], 2)}</b> for (μ+λ) vs <b>${SG.fmt(c.div[G], 2)}</b> for (μ,λ). Elitist (μ+λ) keeps old winners, so the cloud collapses onto them (strong exploitation, best f never rises); (μ,λ) throws all parents away every generation, so the cloud keeps "breathing" around σ (more exploration, best f can go up — random walk).`;
      F.redraw();
    }
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'Landscape', value: st.fn, options: Object.keys(FNS).map(k => ({ value: k, label: FNS[k].label })), onChange: v => { st.fn = v; compute(); upd(); } }),
      SG.slider({ label: 'σ', min: 0.05, max: 1.5, step: 0.05, value: st.sigma, format: v => v.toFixed(2), onInput: v => { st.sigma = v; compute(); upd(); } }),
      SG.slider({ label: 'λ (≥ μ = 10)', min: 10, max: 60, step: 5, value: st.lambda, onInput: v => { st.lambda = v; compute(); upd(); } }),
      SG.button('New seeds', () => { st.off += 1000; compute(); upd(); }, { kind: 'primary' })
    ));
    upd();
    return () => F.destroy();
  }

  /* ======================= v3 lens scenes (SG.scene, with plain fallback) ======================= */
  const CAST = {
    food: { item: 'recipe', items: 'recipes', judge: 'taste panel', feat: 'ingredient', book: 'menu' },
    football: { item: 'play', items: 'plays', judge: 'film grader', feat: 'assignment', book: 'playbook' },
    moto: { item: 'setup', items: 'setups', judge: 'lap timer', feat: 'setting', book: 'setup book' },
    plain: { item: 'individual', items: 'individuals', judge: 'fitness f', feat: 'gene', book: 'population' }
  };
  const world = () => (SG.scene && SG.scene.world ? SG.scene.world() : SG.lens());
  const cast = () => CAST[world()] || CAST.plain;
  const onWorld = cb => (SG.scene && SG.scene.onWorld ? SG.scene.onWorld(cb) : SG.onLens(cb));
  function role(parent, r, o) {
    if (SG.scene && SG.scene.role) { try { const g = SG.scene.role(parent, r, o); if (g) return g; } catch (e) { /* fall through to plain glyph */ } }
    const s = o.size || 30, col = o.state === 'good' ? 'var(--good)' : o.state === 'bad' ? 'var(--bad)' : o.state === 'highlight' ? 'var(--accent)' : (o.cls ? SG.color(o.cls) : 'var(--muted)');
    const g = SG.svg('g', { transform: `translate(${o.x},${o.y})` });
    if (r === 'background') g.appendChild(SG.svg('rect', { x: 0, y: 0, width: o.w || 600, height: o.h || 40, fill: 'var(--grid)', 'fill-opacity': 0.25 }));   // (x,y) = top-left, like SG.scene
    else if (r === 'feature') g.appendChild(SG.svg('rect', { x: -s / 2, y: -s / 2, width: s, height: s, rx: 4, fill: col, 'fill-opacity': 0.45, stroke: 'var(--ink)', 'stroke-width': 0.8 }));
    else if (r === 'judge') g.appendChild(SG.svg('path', { d: `M0,${-s / 2}L${s / 2},0L0,${s / 2}L${-s / 2},0Z`, fill: col, 'fill-opacity': 0.5, stroke: 'var(--ink)' }));
    else g.appendChild(SG.svg('circle', { r: s / 2, fill: col, 'fill-opacity': 0.45, stroke: 'var(--ink)', 'stroke-width': 0.8 }));
    parent.appendChild(g); return g;
  }
  const TUT_F = b => b[0] + b[2] + b[0] * b[1] + b[2] * b[3] + b[4] * b[5] - 3 * b[0] * b[1] * b[2];
  const bits = s => s.split('').map(Number);

  /* SCENE 1: one generation as a (4+2) judging round (Tutorial Ex. 3 numbers) */
  function sceneLoop(el) {
    const POP = [['Ind 1', '101100'], ['Ind 2', '000110'], ['Ind 3', '111111'], ['Ind 4', '001111'], ['OS 1', '101110'], ['OS 2', '111110']].map(([n, b]) => ({ n, b, f: TUT_F(bits(b)) }));
    let stage = 0;
    const STAGES = 4;
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const c = cast(), small = W < 520;
      role(s, 'background', { x: 0, y: H - 44, w: W, h: 44 });   // background: (x,y) = TOP-LEFT of the band
      const shown = stage === 0 ? 4 : 6, slot = W / 6, sz = Math.min(54, slot * 0.7), y = H * 0.55;
      const ranked = POP.slice().map((p, i) => ({ p, i })).sort((a, b) => b.p.f - a.p.f || a.i - b.i), keep = new Set(ranked.slice(0, 4).map(o => o.i));
      if (stage >= 2) { role(s, 'judge', { x: W / 2, y: 30, size: 40, state: 'neutral' }); s.appendChild(txt(W / 2 + 26, 34, small ? c.judge : 'judge: ' + c.judge + ' scores everyone')); }
      for (let i = 0; i < shown; i++) {
        const p = POP[i], cx = slot * (i + 0.5), isOff = i >= 4;
        let state = isOff ? 'highlight' : 'neutral';
        if (stage >= 3) state = keep.has(i) ? 'good' : 'bad';
        const g = role(s, 'item', { x: cx, y, size: sz, state, cls: isOff ? 2 : 1 });
        if (stage >= 3 && !keep.has(i) && g) g.setAttribute('opacity', '0.4');
        s.appendChild(txt(cx, y + sz / 2 + 16, p.n, { 'text-anchor': 'middle', 'font-weight': isOff ? 'bold' : null }));
        if (!small) s.appendChild(txt(cx, y + sz / 2 + 31, p.b, { 'text-anchor': 'middle', 'font-family': 'monospace', fill: 'var(--muted)' }));
        if (stage >= 2) s.appendChild(txt(cx, y - sz / 2 - 8, 'f=' + p.f, { 'text-anchor': 'middle', 'font-weight': 'bold', 'font-size': 14 }));
        if (stage >= 3) s.appendChild(txt(cx, y - sz / 2 - 24, keep.has(i) ? '✓ stays' : '✕ dropped', { 'text-anchor': 'middle', fill: keep.has(i) ? 'var(--good)' : 'var(--bad)' }));
      }
      if (stage >= 1) s.appendChild(SG.svg('line', { x1: slot * 4, x2: slot * 4, y1: y - sz, y2: y + sz, stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
    }, { height: 250, label: 'one generation as a judging round' });
    function upd() {
      const c = cast();
      const msg = [
        `<b>P<sub>μ</sub></b>: the current ${c.book} holds μ = 4 ${c.items} (Tutorial Ex. 3 bitstrings).`,
        `Variation adds λ = 2 new ${c.items} (<b>P<sub>λ</sub></b>, highlighted): crossover of Ind 1 × Ind 3, then one bit flip each.`,
        `Evaluation: the ${c.judge} gives every ${c.item} its fitness f(x) = x<sub>1</sub>+x<sub>3</sub>+x<sub>1</sub>x<sub>2</sub>+x<sub>3</sub>x<sub>4</sub>+x<sub>5</sub>x<sub>6</sub>−3x<sub>1</sub>x<sub>2</sub>x<sub>3</sub> → 3, 0, 2, 3 | 3, 1.`,
        `(4+2) survivor selection: the best μ = 4 of P<sub>μ</sub> ∪ P<sub>λ</sub> stay (Ind 1, Ind 3, Ind 4, OS 1); Ind 2 (f=0) and OS 2 (f=1) are dropped. Old and new compete — that is why it is elitist.`
      ];
      info.innerHTML = `Step ${stage + 1}/${STAGES}: ` + msg[stage];
      F.redraw();
    }
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.button('Next step', () => { stage = (stage + 1) % STAGES; SG.sfx && SG.sfx.play('next'); upd(); }, { kind: 'primary' }),
      SG.button('Restart', () => { stage = 0; upd(); }, { kind: 'ghost' })
    ));
    upd();
    const un = onWorld(upd);
    return () => { un(); F.destroy(); };
  }

  /* SCENE 2: crossover — two items' features combine into children */
  function sceneCross(el) {
    const A = bits('101100'), B = bits('111111');
    let cut = 3;
    const info = SG.h('div', { class: 'note' });
    const F = SG.fig(el, (s, W, H) => {
      const c = cast(), small = W < 520;
      const lab = small ? 58 : 96, cell = Math.min(46, (W - lab - 60) / 6), fs = cell * 0.78;
      const C1 = A.map((v, i) => (i < cut ? v : B[i])), C2 = B.map((v, i) => (i < cut ? v : A[i]));
      const rows = [['parent A', A, i => 1], ['parent B', B, i => 2], ['child 1', C1, i => (i < cut ? 1 : 2)], ['child 2', C2, i => (i < cut ? 2 : 1)]];
      rows.forEach(([name, bs, src], ri) => {
        const y = 34 + ri * (cell + 18) + (ri >= 2 ? 14 : 0);
        role(s, 'item', { x: 18 + (small ? 4 : 10), y, size: Math.min(34, cell), state: ri >= 2 ? 'highlight' : 'neutral', cls: ri < 2 ? ri + 1 : null });
        if (!small) s.appendChild(txt(44, y + 4, name));
        bs.forEach((b, i) => {
          const x = lab + i * cell + cell / 2;
          const g = role(s, 'feature', { x, y, size: fs, state: 'neutral', cls: src(i) });
          if (g && !b) g.setAttribute('opacity', '0.35');
          s.appendChild(txt(x, y + 5, String(b), { 'text-anchor': 'middle', 'font-weight': 'bold', 'font-size': 14, 'pointer-events': 'none' }));
        });
        s.appendChild(txt(lab + 6 * cell + 8, y + 5, 'f=' + TUT_F(bs), { 'font-weight': 'bold' }));
      });
      const xc = lab + cut * cell, yTop = 34 - cell / 2 - 4, yBot = 34 + (cell + 18) + cell / 2 + 4;
      s.appendChild(SG.svg('line', { x1: xc, x2: xc, y1: yTop, y2: yBot, stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-dasharray': '6 3' }));
      s.appendChild(txt(xc + 4, yTop + 2, small ? '✂' : '✂ cut', { fill: 'var(--accent)' }));
      if (!small) s.appendChild(txt(lab, H - 6, `colour = which parent each ${c.feat} came from`, { fill: 'var(--muted)' }));
    }, { height: 300, label: 'crossover of two individuals' });
    function upd() {
      const c = cast();
      info.innerHTML = `1-point crossover of two ${c.items} (Tutorial Ex. 3: Ind 1 = 101100, Ind 3 = 111111). Child 1 takes ${c.feat}s 1–${cut} from parent A and ${c.feat}s ${cut + 1}–6 from parent B; child 2 the other way round.` + (cut === 3 ? ' Cut after 3 = the tutorial answer: <b>101|111</b> and <b>111|100</b>.' : '') + ' Note how child 1 (f=4) beats both parents here — usually recombination gives children no better than their parents.';
      F.redraw();
    }
    el.appendChild(info);
    el.appendChild(SG.controls(SG.slider({ label: 'cut after position', min: 1, max: 5, value: cut, onInput: v => { cut = v; upd(); } })));
    upd();
    const un = onWorld(upd);
    return () => { un(); F.destroy(); };
  }

  /* SCENE 3: mutation — one feature swapped, the judge re-scores */
  function sceneMut(el) {
    const base = bits('101111');
    let mut = base.slice(), flipped = -1;
    const r = SG.rng(6);
    const info = SG.h('div', { class: 'note' });
    function flip(i) { mut = base.slice(); mut[i] = 1 - mut[i]; flipped = i; SG.sfx && SG.sfx.play('click'); upd(); }
    const F = SG.fig(el, (s, W, H) => {
      const small = W < 520, lab = small ? 48 : 90, cell = Math.min(48, (W - lab - 80) / 6), fs = cell * 0.78;
      const f0 = TUT_F(base), f1 = TUT_F(mut);
      [['before', base, 60], ['after', mut, 150]].forEach(([name, bs, y], ri) => {
        role(s, 'item', { x: 22, y, size: Math.min(36, cell), state: ri === 0 ? 'neutral' : flipped < 0 ? 'neutral' : f1 >= f0 ? 'good' : 'bad' });
        if (!small) s.appendChild(txt(44, y + 4, name));
        bs.forEach((b, i) => {
          const x = lab + i * cell + cell / 2, hot = ri === 1 && i === flipped;
          const g = role(s, 'feature', { x, y, size: fs, state: hot ? 'highlight' : 'neutral', cls: 1 });
          if (g) { if (!b && !hot) g.setAttribute('opacity', '0.35'); g.style.cursor = 'pointer'; g.addEventListener('click', () => flip(i)); }
          s.appendChild(txt(x, y + 5, String(b), { 'text-anchor': 'middle', 'font-weight': 'bold', 'font-size': 14, 'pointer-events': 'none' }));
          if (ri === 0 && !small) s.appendChild(txt(x, y - fs / 2 - 6, 'x' + (i + 1), { 'text-anchor': 'middle', fill: 'var(--muted)' }));
        });
        s.appendChild(txt(lab + 6 * cell + 30, y + 5, 'f=' + TUT_F(bs), { 'font-weight': 'bold', 'font-size': 14 }));
      });
      role(s, 'judge', { x: lab + 6 * cell + 40, y: 105, size: 34, state: flipped < 0 ? 'neutral' : f1 >= f0 ? 'good' : 'bad' });
      if (flipped >= 0) {
        const x = lab + flipped * cell + cell / 2;
        s.appendChild(SG.svg('path', { d: `M${x},${60 + fs / 2 + 4}L${x},${150 - fs / 2 - 6}`, stroke: 'var(--accent)', 'stroke-width': 2.5, 'marker-end': null }));
        s.appendChild(SG.svg('path', { d: `M${x - 5},${150 - fs / 2 - 12}L${x},${150 - fs / 2 - 4}L${x + 5},${150 - fs / 2 - 12}`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      }
      s.appendChild(txt(8, H - 8, small ? 'tap a box to flip it' : 'click any box to flip that bit, or use the random button', { fill: 'var(--muted)' }));
    }, { height: 220, label: 'bit-flip mutation of one individual' });
    function upd() {
      const c = cast(), f0 = TUT_F(base), f1 = TUT_F(mut);
      info.innerHTML = flipped < 0 ? `Start: one ${c.item} 101111 with f = ${f0} (an optimum of the tutorial function). Mutation changes exactly one ${c.feat} (bit mutation, k = 1).` :
        `Flipped ${c.feat} x<sub>${flipped + 1}</sub>: ${base.join('')} → <b>${mut.join('')}</b>, f ${f0} → <b>${f1}</b> (${f1 > f0 ? 'better' : f1 === f0 ? 'equal' : 'worse'}). ` + (flipped === 5 ? 'This is exactly the official tutorial mutation of OS1 (x<sub>6</sub> flipped → f = 3). ' : '') + `Most small mutations of a good ${c.item} are neutral or worse — selection decides whether it survives.`;
      F.redraw();
    }
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.button('Random bit flip', () => flip(Math.floor(r() * 6)), { kind: 'primary' }),
      SG.button('Reset', () => { mut = base.slice(); flipped = -1; upd(); }, { kind: 'ghost' })
    ));
    upd();
    const un = onWorld(upd);
    return () => { un(); F.destroy(); };
  }

  /* ======================= module ======================= */
  SG.registerModule({
    id: 'evolutionary',
    order: 6,
    title: 'Evolutionary Optimization',
    short: 'Evolution',
    lecture: 'MDA_07 · Tutorial 05&06 (Ex. 3)',
    summary: 'How to optimise a black box (e.g. an ML pipeline\'s hyperparameters) without gradients: evolutionary algorithms keep a population of candidate solutions, create offspring by recombination and mutation, and let selection keep the fittest — repeated until a budget runs out.',
    goals: [
      'Explain black-box optimisation, x_opt = arg min f(x), and why landscapes can be hard (multimodal, rugged, noisy, discontinuous, dynamic).',
      'Run a (1+1)-ES by hand: x_{k+1} = x_k + z_k, z_k ~ N(0, σ), accept if not worse.',
      'Draw the evolutionary loop and write its pseudocode with μ parents and λ offspring.',
      'Name and explain all 7 building blocks: representation, fitness, population, selection, variation, initialisation, termination.',
      'Compute fitness-proportional and tournament selection probabilities; contrast (μ+λ) and (μ,λ) survivor selection.',
      'Apply 1-point/N-point/uniform crossover, intermediate/weighted recombination, bit/inversion and Gaussian mutation.',
      'Solve Tutorial 05&06 Exercise 3 (fitness, selection probabilities, crossover, mutation, (4+2) selection) by hand.',
      'Argue why EAs need repeated runs, why tuning μ/λ matters, and why to beware of the "EC bestiary".'
    ],
    bigIdea: {
      plain: 'When you cannot see inside f, imitate evolution: vary the good solutions randomly, keep the best ones, repeat — exploration through variation, exploitation through selection.',
      food: 'A test kitchen that improves its menu by tweaking and cross-breeding its best recipes every week and dropping whatever the taste panel scores lowest.',
      football: 'A coaching staff that evolves the playbook through preseason: tweak routes, combine formations of good plays, keep what gains yards, cut the rest.',
      moto: 'A race team that evolves its bike setup over a season: tweak a setting, combine parts of two fast setups, keep the fastest, bin the rest, until the tyre budget runs out.'
    },
    sections: [
      {
        id: 'black-box',
        title: 'Black-box optimization (why this matters for ML)',
        tldr: 'In ML, tuning is black-box optimization: we only observe the performance output for inputs like hyperparameters, and each evaluation is expensive.',
        check: { type: 'tf', q: 'In hyperparameter tuning we can usually use the gradient of the CV error with respect to the hyperparameters.', answer: false, explain: 'The performance function is a black box: we only get input → output evaluations, no gradient or structure.' },
        html: `<p>Many ML algorithms are very sensitive to <b>"external" parameters</b>: the configuration of their <b>hyperparameters</b> (λ) and the choice of <b>input features</b> (S). The chosen setting can severely affect performance. Very often we lack detailed information about the underlying optimisation problem — no formula, no gradient — so we must optimise a <b>black box</b>:</p>
<div class="formula" data-label="The black-box problem" data-tex="(\\lambda, S) \\;\\longrightarrow\\; \\boxed{\\text{black box: train + evaluate ML algorithm}} \\;\\longrightarrow\\; f(\\lambda, S) = \\text{performance}">hyperparameter configuration λ and/or feature subset S &nbsp;→&nbsp; [ black box: train + evaluate ML algorithm ] &nbsp;→&nbsp; model quality / performance f(λ, S)</div>
<p>We can only <em>query</em> the box: put in a configuration, get out a number (e.g. CV error). Each query can be expensive (one full resampling!). The course places this in chapter 5 "Improving supervised ML models": (evolutionary) optimisation → hyperparameter optimisation → feature selection.</p>
<div class="note">In Tutorial Ex. 3 we "know" f only to have a solvable exercise — in applied optimisation, f is more likely to be a black-box function.</div>
<div class="note">🏰 <b>Dresden aside:</b> The rebuilt Frauenkirche mixes original blackened stones with new ones. Recombination, Saxon style.</div>`,
        food: `<p>The black box is the <b>taste panel</b>: hand in a recipe (oven temperature, salt = hyperparameters; which ingredients = feature subset) and get back only a <b>score</b>. No formula says "add 2 g salt for +0.3 points", and every tasting costs a full cook (expensive evaluation).</p>`,
        football: `<p>The black box is <b>the game itself</b>: the coordinator submits a play design (formation, routes = hyperparameters; personnel package = feature subset) and sees only the <b>yards gained</b>. Nobody hands him the derivative of yards with respect to route depth, and each test costs a practice rep or a real down.</p>`,
        moto: `<p>The black box is the <b>track + lap timer</b>: roll out a setup (preload, rebound clicks, gearing = hyperparameters λ; which parts are fitted = feature subset S) and get back only the <b>lap time</b>. No "−0.02 s per click" (no gradient), and every reading costs laps and tyres (expensive evaluation). Where it breaks: a rider can <em>feel</em> why a bike is slow; a black box gives only the number.</p>`,
        keyPoints: ['Black box: only input → output evaluations, no structure/gradient known.', 'In ML: input = hyperparameters λ and/or feature subset S, output = performance f(λ,S).', 'Evaluations are expensive (each one is e.g. a full resampling).']
      },
      {
        id: 'goal-challenges',
        title: 'General goal & challenges of optimization',
        tldr: 'Optimization seeks x_opt = arg min f(x), made hard by non-linearity, noise, black boxes, multimodality and high dimension.',
        check: { type: 'mc', q: 'What does it mean that an objective function is multimodal?', options: ['It has several input types', 'It has many local optima', 'It is noisy', 'It changes over time'], answer: 1, explain: 'Multimodality means many local optima, so an optimizer can get stuck in one that is not global.' },
        html: `<p>General goal: optimise an arbitrary function f with (unknown) structure, i.e. find</p>
<div class="formula" data-label="General goal of optimisation" data-tex="x_{\\text{opt}} = \\arg\\min_{x \\in \\mathbb{R}^d} f(x) \\qquad\\qquad \\max_x f(x) = -\\min_x \\big(-f(x)\\big)">x<sub>opt</sub> = arg min<sub>x ∈ ℝ<sup>d</sup></sub> f(x)</div>
<p>(Maximisation is the same: max f = −min(−f). In the tutorial exercise and the lecture example we <em>maximise</em> fitness.)</p>
<p><b>Challenges</b> — optimisation problems can be:</p>
<ul><li><b>discontinuous</b> (jumps, plateaus — no useful gradient),</li><li><b>highly non-linear</b> (many local optima = <b>multimodal</b>, rugged),</li><li>a <b>black box</b> (no formula),</li><li><b>uncertain</b>, i.e. with <b>noise</b> (same x, different f(x) — e.g. CV error with a different split),</li><li><b>dynamic</b>, i.e. they change over time.</li></ul>
<p>Additional difficulties you will see on benchmark pictures:</p>
<ul><li><b>plateaus</b> (flat regions, no direction information),</li><li><b>needle-in-a-haystack</b> optima,</li><li><b>deceptive</b> global structure,</li><li><b>high dimension d</b> (the search space grows exponentially — curse of dimensionality).</li></ul>`,
        food: `<p>Every recipe is a point on the <b>taste landscape</b>, its height the panel score. <em>Multimodal</em>: a "pretty good lasagna" is a local optimum, every small tweak tastes worse. <em>Noise</em>: same dish, 7 on Monday and 8 on Friday; <em>dynamic</em>: tastes change with the season; <em>discontinuous</em>: one more egg and the dough collapses.</p>`,
        football: `<p>The "yardage landscape" of play designs. <em>Multimodal</em>: a scheme that works but cannot be tweaked into something better is a local optimum. <em>Noise</em>: the identical play gains 12 yards, then −2; <em>dynamic</em>: opponents watch film and adjust; <em>discontinuous</em>: move a receiver one yard and it is an illegal formation.</p>`,
        moto: `<p>Goal: the setup with <b>minimum lap time</b>, literally arg min. <em>Multimodal</em>: a setup where every single click is slower is a local optimum, though a different geometry would be quicker. <em>Noise</em>: same setup, 1:42.3 then 1:42.9; <em>dynamic</em>: tyres wear and the track rubbers in; <em>discontinuous</em>: one sprocket tooth more forces an extra gear change; <em>high d</em>: dozens of adjusters.</p>`,
        keyPoints: ['x_opt = arg min_{x∈ℝ^d} f(x)', 'Challenges: discontinuous, highly non-linear, black-box, noisy (uncertain), dynamic.', 'Multimodality = many local optima; high d = curse of dimensionality.']
      },
      {
        id: 'benchmarks',
        title: 'Impressions of benchmark functions & parametrisation',
        tldr: 'Benchmark functions with known optima let us compare optimizers, and their parametrization changes how hard the same function is.',
        check: { type: 'mc', q: 'Why are benchmark functions used?', options: ['Their optimum is known, so optimizers can be compared', 'They are cheap ML models', 'They never have local optima', 'They replace the fitness function in practice'], answer: 0, explain: 'Because the true optimum is known, we can measure how close each optimizer gets.' },
        html: `<p>The slides show 3D plots of classical <b>benchmark functions</b> (test problems whose optimum is known, used to compare optimisers):</p>
<ul><li>a smooth bowl (sphere-like, unimodal — easy),</li><li>plateaus with a narrow spike (deceptive: the big plateau attracts you, the true peak is a needle),</li><li>a <b>Rastrigin-like</b> egg-crate (a global bowl covered with a regular grid of local optima),</li><li>a multi-peaked surface with several basins (Himmelblau-like),</li><li>very rugged, noisy-looking surfaces.</li></ul>
<p><b>Parametrisation</b>: the <em>same</em> function family can be made easy or hard by its parameters (amplitude/frequency of the ripples, dimension d, rotation, scaling). E.g. Rastrigin — set the cosine amplitude A = 10 to 0 and it becomes the sphere:</p>
<div class="formula" data-label="Rastrigin function (parametrised by A and d)" data-tex="f(x) = A\\,d + \\sum_{i=1}^{d}\\Big[x_i^2 - A\\cos(2\\pi x_i)\\Big], \\qquad A = 10">f(x) = 10d + Σ<sub>i</sub>[x<sub>i</sub>² − 10 cos(2π x<sub>i</sub>)]</div>
<p>Try the three landscapes in the (1+1)-ES widget: on the sphere every "downhill" step helps; on Rastrigin a small σ gets stuck in the nearest local optimum.</p>`,
        food: `<p>Benchmarks are <b>cooking-school exams with a known perfect answer</b>: "the perfect omelette" (smooth bowl, one obvious best), "the soufflé" (plateau of mediocrity with one narrow spike), "regional curry" (many locally good variants). Parametrisation = the same exam made harder: more ingredients (higher d), stricter tasters (sharper ripples).</p>`,
        football: `<p>Benchmarks are <b>scrimmages against a known scout team</b>, where coaches know what the best call would be — so they can grade how good the play-calling process is. Parametrisation = the same scout defense made harder: more disguised coverages (ripples), more personnel options (dimension).</p>`,
        moto: `<p>Benchmarks = <b>a test circuit whose lap record is known</b>, so you can grade a setup-finding <em>process</em>. Smooth bowl = every improvement points the same way; Rastrigin = many "good enough" setups in a regular pattern; needle = one magic setup on a mediocre plateau. Parametrisation = the same circuit made harder: more adjusters (higher d), bumpier tarmac (sharper ripples).</p>`,
        keyPoints: ['Benchmark functions: known optimum, used to compare optimisers.', 'Shapes: unimodal bowl, plateaus/needles, Rastrigin-like regular multimodality, rugged/noisy.', 'Parametrisation (dimension, amplitude, …) changes difficulty of the same function.']
      },
      {
        id: 'opt-types',
        title: 'Optimization approaches (and problem types)',
        tldr: 'Exhaustive search is infeasible and convex or gradient methods need structure, so black boxes call for model-based or evolutionary optimization.',
        check: { type: 'mc', q: 'Which approaches can handle a black-box function without gradients?', options: ['Gradient descent', 'Convex optimization', 'Model-based and evolutionary optimization', 'Exhaustive search in high dimensions'], answer: 2, explain: 'Gradient-based and convex methods need structure the black box does not reveal; exhaustive search suffers the curse of dimensionality.' },
        html: `<p>The slide "Optimization Types" lists <b>approaches</b>:</p>
<table><tr><th>approach</th><th>comment on slide</th></tr>
<tr><td>exhaustive search (brute force)</td><td>practically infeasible (curse of dimensionality)</td></tr>
<tr><td>random search</td><td>serves as a baseline, but is not very sufficient as it ignores all information</td></tr>
<tr><td>convex optimisation</td><td>requires a convex problem landscape</td></tr>
<tr><td>gradient-based optimisation</td><td>requires knowledge about the problem's gradient</td></tr>
<tr><td>model-based optimisation</td><td>(surrogate model of f — see HPO chapter)</td></tr>
<tr><td>evolutionary optimisation</td><td>this chapter</td></tr></table>
<p>Orthogonal <b>problem types</b> you should be able to name:</p>
<ul><li><b>single- vs multi-objective</b> (one f vs several conflicting f<sub>1</sub>, f<sub>2</sub>, e.g. accuracy vs model size),</li><li><b>continuous vs discrete/combinatorial</b> (x ∈ ℝ<sup>d</sup> vs bitstrings {0,1}<sup>d</sup>, e.g. feature selection),</li><li><b>mixed</b> (HPO: numeric + categorical),</li><li><b>unconstrained vs constrained</b> (box constraints like x ∈ [−4,4], or g(x) ≤ 0),</li><li><b>static vs dynamic</b>,</li><li><b>deterministic vs noisy</b>.</li></ul>
<div class="trap">Random search ignores all information from previous evaluations — it is a <em>baseline</em>, not a smart method. Gradient methods are excluded in the black-box setting because the gradient is unknown.</div>`,
        food: `<p>Brute force = cooking <em>every</em> spice combination (curse of dimensionality); random search = recipe cards from a hat, a baseline that never learns. Gradient-based = knowing the score change per gram of salt (we don't). Evolutionary = keep the best dishes and tweak/cross them; multi-objective = taste <em>and</em> cost per plate.</p>`,
        football: `<p>Brute force = testing every possible play (impossible); random search = calling random plays, a baseline that ignores the film. Gradient-based = knowing how many yards one extra yard of route depth buys (no coach does). Evolutionary = keep the plays that work and modify/combine them; multi-objective = yards <em>and</em> low turnover risk.</p>`,
        moto: `<p>Brute force = every click on every adjuster (curse of dimensionality); random search = a random setup sheet each session, a baseline that never learns. Convex = assuming one smooth sweet spot; gradient-based = knowing the hundredths each click buys (nobody does). Evolutionary = keep the fastest setups and tweak/combine them; multi-objective = lap time <em>and</em> tyre wear; mixed = pressure in bar plus tyre compound.</p>`,
        keyPoints: ['Exhaustive search: infeasible (curse of dimensionality).', 'Random search: baseline, ignores information.', 'Convex needs convexity; gradient-based needs gradients.', 'Model-based and evolutionary optimisation work on black boxes.']
      },
      {
        id: 'ea-intro',
        title: 'Evolutionary optimization & the analogy to evolution',
        tldr: 'EAs are stochastic, population-based meta-heuristics that mimic evolution: variation creates new solutions and selection lets better ones survive.',
        check: { type: 'tf', q: 'EAs are deterministic: the same start always yields the same result.', answer: false, explain: 'EAs are stochastic meta-heuristics; mutation and selection involve randomness, so results depend on the seed.' },
        html: `<p><b>Evolutionary algorithms (EA)</b> are a family of <b>robust and universally applicable</b> optimisation methods; their flexibility enables usage in the <b>black-box</b> setting. EAs are</p>
<ul><li><b>stochastic</b> (randomised),</li><li><b>population-based</b> (many candidates at once),</li><li><b>meta-heuristics</b> (problem-independent search strategies).</li></ul>
<p>Taxonomy on the slide: AI ⊃ Evolutionary Computation ⊃ {Evolutionary Algorithms, Swarm Intelligence, Artificial Immune Systems}; ML is a neighbouring field of AI.</p>
<p>Darwin (1859): growth with reproduction, inheritance, variability, a struggle for life → <b>natural selection</b>, extinction of less-improved forms.</p>
<p><b>Where is the analogy?</b></p>
<table><tr><th>evolution</th><th>optimisation</th></tr>
<tr><td>individual</td><td>a solution x<sub>k</sub></td></tr>
<tr><td>fitness</td><td>objective value f(x<sub>k</sub>)</td></tr>
<tr><td>parent / offspring</td><td>the "older" x<sub>k</sub> / the "younger" x<sub>k+1</sub></td></tr>
<tr><td>mutation</td><td>a random (usually small) change of an individual</td></tr>
<tr><td>selection</td><td>better individual(s) "survive"</td></tr></table>`,
        food: `<p>The <b>test-kitchen</b> cast: individual = a <b>recipe</b>; fitness = the <b>taste-panel score</b>; population = the <b>menu</b>; parent/offspring = this week's recipe / next week's variant; mutation = <b>tweak one spice amount</b>; crossover = <b>combine two recipes</b>; selection = <b>keep the best dishes</b>; termination = the ingredient budget runs out.</p>`,
        football: `<p>The <b>NFL preseason</b> cast: individual = a <b>play design</b>; fitness = <b>average yards gained</b>; population = the <b>playbook</b>; parent/offspring = an existing play / its new variant; mutation = <b>change one receiver's route</b>; crossover = <b>formation of play A + routes of play B</b>; selection = <b>keep the plays that work</b>; termination = preseason ends.</p>`,
        moto: `<p>The <b>race-team</b> cast: individual = a <b>bike setup</b>; fitness = <b>lap time</b> (lower = fitter, we minimise); population = the <b>setup book</b>; parent/offspring = a tested setup / its new variant; mutation = <b>tweak one setting</b>; crossover = <b>gearing of A + suspension of B</b>; selection = <b>keep the fastest</b>; termination = track-day budget spent. Where it breaks: mechanics reason about causes, an EA only reads the stopwatch.</p>`,
        keyPoints: ['EAs: stochastic, population-based meta-heuristics; robust, black-box-capable.', 'Individual = solution, fitness = f(x), mutation = small random change, selection = better survive.', 'Part of Evolutionary Computation (with Swarm Intelligence, Artificial Immune Systems).']
      },
      {
        id: 'one-plus-one',
        title: '(1+1)-Evolution Strategy',
        tldr: 'The (1+1)-ES mutates one parent with Gaussian noise, keeps the better of parent and offspring; the step size σ trades exploration against precision.',
        check: { type: 'mc', q: 'In the (1+1)-ES, when does the mutated offspring replace the parent?', options: ['Always', 'Only if it is at least as good as the parent', 'With probability 1/2'], answer: 1, explain: 'Plus-selection: parent and offspring compete and the better one is kept, so the best-so-far fitness can never get worse (elitist).' },
        html: `<p><b>Evolution Strategy (ES)</b>: method for optimising <b>real-valued</b> problems, proposed in 1968 (1960s, TU Berlin) by <b>Ingo Rechenberg and Hans-Paul Schwefel</b>; the <b>(1+1)-ES</b> is the most simple version of an EA. Basic idea:</p>
<div class="formula" data-label="(1+1)-ES update" data-tex="x_{k+1} = x_k + z_k, \\quad z_k \\sim \\mathcal{N}(0, \\Sigma), \\quad x_{k+1}, x_k, z_k \\in \\mathbb{R}^n, \\quad k = 1, 2, \\dots, k_{\\max}">x<sub>k+1</sub> = x<sub>k</sub> + z<sub>k</sub>, &nbsp; z<sub>k</sub> ~ N(0, Σ), &nbsp; x<sub>k+1</sub>, x<sub>k</sub>, z<sub>k</sub> ∈ ℝ<sup>n</sup>, &nbsp; k = 1, 2, …, k<sub>max</sub></div>
<p>The (k+1)-th step generates a solution by a <b>random mutation</b> z<sub>k</sub> of the previous solution. "(1+1)" = <b>1 parent, 1 offspring</b>, and the "+" means the next parent is the better of parent <em>and</em> offspring:</p>
<ol><li>Mutate: y = x<sub>k</sub> + σ·N(0, I).</li><li>Evaluate f(y).</li><li>Select: if f(y) ≤ f(x<sub>k</sub>) then x<sub>k+1</sub> = y else x<sub>k+1</sub> = x<sub>k</sub> (minimisation).</li></ol>
<div class="formula" data-label="Plus-selection in the (1+1)-ES (minimisation)" data-tex="x_{k+1} = \\begin{cases} y = x_k + \\sigma\\, z, \\; z \\sim \\mathcal{N}(0, I) & \\text{if } f(y) \\le f(x_k) \\\\ x_k & \\text{otherwise} \\end{cases}">x<sub>k+1</sub> = y if f(y) ≤ f(x<sub>k</sub>), else x<sub>k</sub></div>
<p><b>Step size σ</b> controls exploration: too small → tiny progress and stuck in the nearest local optimum; too large → most offspring land far away and are rejected.</p>
<p><b>Rechenberg's 1/5 success rule</b> (classic add-on; extra, not on the slides): measure the success rate p<sub>s</sub> over the last iterations.</p>
<ul><li>p<sub>s</sub> &gt; 1/5: increase σ (σ ← σ/c),</li><li>p<sub>s</sub> &lt; 1/5: decrease σ (σ ← σ·c),</li><li>c ≈ 0.82–0.85.</li></ul>
<div class="formula" data-label="1/5 success rule (classic add-on — extra, not on the slides)" data-tex="\\sigma \\leftarrow \\begin{cases} \\sigma / c & \\text{if } p_s > 1/5 \\\\ \\sigma \\cdot c & \\text{if } p_s < 1/5 \\end{cases}, \\qquad c \\approx 0.82\\text{--}0.85">σ ← σ/c if p<sub>s</sub> &gt; 1/5; σ ← σ·c if p<sub>s</sub> &lt; 1/5</div>
<div class="note">The ES widget: red ✕ = rejected offspring, dots = accepted parents, dashed circle radius = σ.</div>`,
        food: `<p>One chef, one recipe: each day he cooks <b>one variant with a random tweak</b> (σ = how bold), and if the panel likes it at least as much, it replaces the house recipe. Tiny tweaks = stuck on a "pretty good lasagna"; huge tweaks = mostly inedible. 1/5 rule (extra, not on the slides): more than 1 in 5 tweaks win → be bolder; fewer → be more careful.</p>`,
        football: `<p>One play, one variant per practice: the coordinator nudges the route depths by a random amount (σ = how radical). If the variant averages at least as many yards, it replaces the old version on the call sheet. 1/5 rule (extra, not on the slides): more than 20% of tweaks win → bolder changes; fewer → smaller ones.</p>`,
        moto: `<p>One mechanic, one bike: each session he tests <b>one copy with every setting randomly nudged</b> (σ = how many clicks he dares); if it laps at least as fast, it becomes the base setup (plus-selection: never slower). Tiny nudges = stuck on a local optimum; huge nudges = mostly unrideable. 1/5 rule (extra, not on the slides): more than 1 in 5 nudges faster → be bolder; fewer → smaller nudges.</p>`,
        keyPoints: ['x_{k+1} = x_k + z_k, z_k ~ N(0, Σ); 1 parent, 1 offspring, keep the better (elitist).', 'Proposed 1968 by Rechenberg & Schwefel; simplest EA; real-valued.', 'σ = step size: exploration vs precision trade-off.', 'Extra (not on the slides): 1/5 success rule — p_s > 1/5 → enlarge σ, p_s < 1/5 → shrink σ.'],
        code: [{ caption: '(1+1)-ES in base R (minimisation) — what the widget runs', src: 'f = function(x) 20 + sum(x^2 - 10 * cos(2 * pi * x))   # Rastrigin\nset.seed(1)\nx = c(-4, 4); fx = f(x); sigma = 0.5\nfor (k in 1:200) {\n  y = x + rnorm(length(x), mean = 0, sd = sigma)   # mutation\n  fy = f(y)                                          # evaluation\n  if (fy <= fx) { x = y; fx = fy }                   # (1+1)-selection\n}\nc(x, fx)' }],
        viz: [{ title: '(1+1)-ES on a 2D landscape', caption: 'Step or play: small σ gets stuck on Rastrigin; the 1/5 rule (extra, not on the slides) adapts σ; the fitness curve never rises (elitist).', mount: el => vizES(el) }]
      },
      {
        id: 'landscapes',
        title: 'Optimization landscapes I & II',
        tldr: 'Traits plus fitness form a landscape; the population is a moving cloud pushed uphill by selection, with drift helping escape local optima.',
        check: { type: 'tf', q: 'In the landscape picture, random variation (genetic drift) can help a population escape a local optimum.', answer: true, explain: 'Selection pushes the cloud uphill to the nearest peak; random variation can move individuals off it towards other peaks.' },
        html: `<p><b>Part I</b>: visualise a population with <b>n traits</b> in an <b>(n+1)-dimensional "landscape"</b>; the (n+1)-th dimension is the <b>fitness</b>. Each individual (phenotype) is represented by a <b>single point</b> in the landscape.</p>
<p><b>Part II</b>: the <b>population is a cloud of points</b> that moves through the landscape as it evolves. <b>Natural selection</b> propels the population to higher fitness. <b>Genetic drift</b>: random variation in the distribution of traits — can help to <b>escape from valleys or local optima</b>.</p>
<div class="note">Heat map in the ES widget = a 2D view of the 3D landscape (n = 2 traits + fitness as colour). The evolutionary loop widget shows a 1D landscape (n = 1, fitness on the y-axis) with the population as a cloud of points climbing the peaks.</div>`,
        food: `<p>Chili and garlic amounts span the floor, the panel score is the height. The menu is a cloud of dishes that moves uphill each week. A "pretty good lasagna" sits on a small hill: only drift (random bold variations) lets a dish cross the valley to the bigger hill.</p>`,
        football: `<p>Traits = route depth and formation width; height = average yards. The playbook is a cloud of plays; preseason selection pushes it toward high-yard regions. A scheme stuck on a local hill works but can't evolve further — only random experimentation (drift) gets you across the valley to a better scheme.</p>`,
        moto: `<p>Front preload and rear rebound span the map; <b>lap time is the height</b>, so a valley = fast (we minimise). The team's setups are a cloud that selection pulls downhill each weekend. A setup in a small dip is a local optimum: only a bold change (drift) gets it over the ridge into a deeper valley.</p>`,
        keyPoints: ['n traits + 1 fitness dimension = landscape; individual = point.', 'Population = moving cloud; selection pushes uphill.', 'Genetic drift (random variation) helps escape local optima.'],
        viz: [{ title: 'Population cloud on a contour landscape', caption: 'A real (μ+λ)-EA: play the generations and watch the uniform cloud get pulled into a basin; try Himmelblau seeds, small σ on Rastrigin, and (μ,λ).', mount: el => vizContour(el) }]
      },
      {
        id: 'loop',
        title: 'The evolutionary loop & its pseudocode',
        tldr: 'Each generation selects parents, recombines, mutates, evaluates offspring and selects survivors, until a termination criterion holds.',
        check: { type: 'mc', q: 'Which step comes directly after recombination in the evolutionary loop?', options: ['Mutation', 'Survivor selection', 'Parent selection', 'Termination test'], answer: 0, explain: 'Order: parent selection → recombination → mutation → evaluation → survivor selection → termination test.' },
        html: `<p>The cycle (slide figure): <b>Initialize &amp; evaluate population</b> → <b>parent selection</b> → parents → <b>recombination</b> → offspring → <b>mutation</b> → mutated offspring → <b>evaluation</b> → <b>survivor selection</b> → new population → <b>termination testing</b> (→ solution, or loop again).</p>
<div class="formula" style="text-align:left;white-space:pre;font-family:monospace">1  Start
2  Initialize individuals x_i for population P_μ
3  Evaluate individuals x_i from P_μ
4  Repeat
5      P_λ = {}
6      For i = 0 To λ
7          Select ρ parents from P_μ
8          Apply recombination to generate x′_i
9          Mutate x′_i
10         Evaluate x′_i → f(x′_i)
11         Add x′_i to P_λ
12     End for
13     Select μ individuals from P_λ to be P_μ for the next iteration
14 Until termination criterion satisfied;
15 End</div>
<p>Notation: <b>μ</b> = number of parents / population size, <b>λ</b> = number of offspring per generation, <b>ρ</b> = number of parents per recombination.</p>
<p>The slides write the populations as <b>P<sub>μ</sub></b> (the μ parents; called P in this guide) and <b>P<sub>λ</sub></b> (the λ offspring; called P′ here).</p>
<p>Line 13 as written on the slide selects from P<sub>λ</sub> only, i.e. the (μ,λ) variant; for (μ+λ) select from P<sub>μ</sub> ∪ P<sub>λ</sub>.</p>`,
        food: `<p>The weekly test-kitchen cycle: start with a menu of μ recipes and taste them → pick recipes to combine (parent selection) → cook λ new variants by combining and tweaking them → let the panel taste them → decide which μ dishes form next week's menu (survivor selection) → stop if the ingredient budget is spent.</p>`,
        football: `<p>Each preseason week: the playbook (μ plays) → coordinators pick plays to borrow from → draw up λ new plays (combine + tweak) → run them in practice and chart yards → set the playbook for next week (survivor selection) → stop when the preseason ends.</p>`,
        moto: `<p>The race-weekend cycle: μ timed setups in the book → choose which to borrow from (parent selection) → build λ new ones by combining (recombination) and nudging (mutation) → timed lap (evaluation) → keep μ for next weekend (survivor selection) → stop when the track days are gone (termination).</p>`,
        keyPoints: ['Order: init+evaluate → parent selection → recombination → mutation → evaluation → survivor selection → termination test.', 'μ = population size, λ = offspring per generation, ρ = parents per recombination.', 'Line 13 (slide): select μ from P_λ (comma); plus variant: from P_μ ∪ P_λ.'],
        viz: [{ title: 'A full evolutionary loop: the lecture example', caption: 'Lecture example (μ = 20, λ = 1, (μ+λ)): press "+50 gens" and the cloud converges near x ≈ 3.2; (μ,λ) can lose the best.', mount: el => vizLoop(el) }, { title: 'One generation as a judging round (lens scene)', caption: 'Step through Tutorial Ex. 3 in your lens world: population, two offspring, judge scores, then (4+2) selection keeps the best four.', mount: el => sceneLoop(el) }]
      },
      {
        id: 'building-blocks',
        title: 'Building blocks of EAs: exploration vs exploitation',
        tldr: 'Variation (mutation, recombination) drives exploration by creating diversity; selection drives exploitation by favouring quality.',
        check: { type: 'mc', q: 'Which EA component mainly drives exploitation?', options: ['Mutation', 'Selection', 'Initialization', 'Random restarts'], answer: 1, explain: 'Selection reduces diversity and raises quality (exploitation); variation creates diversity (exploration).' },
        html: `<p>The seven building blocks (Eiben &amp; Smith):</p>
<ol><li><b>Representation</b></li><li><b>Fitness function</b></li><li><b>Population</b></li><li><b>Selection operators</b>: (a) parent selection, (b) survivor selection</li><li><b>Variation operators</b>: (a) recombination, (b) mutation</li><li><b>Initialization</b></li><li><b>Termination criteria</b></li></ol>
<p><b>Exploration</b>: mutation establishes and maintains <b>diversity</b> and facilitates innovation.<br><b>Exploitation</b>: selection operators <b>reduce diversity</b> and pull the population towards higher quality.</p>
<div class="trap">Variation = exploration, selection = exploitation. Not the other way round.</div>`,
        food: `<p>Exploration = the creative cooks inventing variations (more diversity on the menu). Exploitation = the head chef crossing weak dishes off the menu (less diversity, higher average quality). Too much exploration: chaos menu; too much exploitation: twenty versions of the same lasagna.</p>`,
        football: `<p>Exploration = trick plays and new route concepts in practice (diversity). Exploitation = the head coach trimming the call sheet to what reliably gains yards. All exploitation = a predictable offense the defense reads; all exploration = no identity.</p>`,
        moto: `<p>Exploration = the test rider trying odd settings (more diversity in the setup book). Exploitation = the crew chief binning every slower setup (less diversity, faster average). All exploration: the bike is never sorted; all exploitation: ten near-identical setups and no idea whether another geometry is quicker.</p>`,
        keyPoints: ['7 building blocks: representation, fitness, population, selection (parent/survivor), variation (recombination/mutation), initialisation, termination.', 'Mutation/variation → exploration (diversity).', 'Selection → exploitation (reduces diversity, raises quality).']
      },
      {
        id: 'representation',
        title: '(1) Representation: genotype vs phenotype',
        tldr: 'The phenotype is the solution in the problem context and the genotype its encoding; variation operators act on the genotype.',
        check: { type: 'tf', q: 'Mutation and recombination operate directly on the phenotype.', answer: false, explain: 'Variation acts on the genotype (the encoding), e.g. a bitstring or real vector.' },
        html: `<p>Two levels of existence:</p><ul><li><b>phenotype</b>: possible solutions in the original problem context,</li><li><b>genotype</b>: encoding of the phenotype in the context of an EA.</li></ul>
<p>Variation operators can operate <b>only on the genotype</b>. The genotype used to be the main factor to distinguish EAs:</p>
<table><tr><th>genotype</th><th>EA family</th></tr><tr><td>bitstrings</td><td>Genetic Algorithms (GA)</td></tr><tr><td>real-valued vectors</td><td>Evolution Strategies (ES)</td></tr><tr><td>tree structures</td><td>Genetic Programming (GP)</td></tr></table>
<p>Example: feature selection — phenotype "use features age, income, duration", genotype the bitstring 1 0 1 1 0 0 (1 = feature included).</p>`,
        food: `<p>Phenotype = the dish on the plate. Genotype = the written <b>recipe card</b>: grams per ingredient (real vector), a yes/no ingredient checklist (bitstring), or the nested step structure of the method (tree). Cooks only ever edit the card, never the plate.</p>`,
        football: `<p>Phenotype = the play as it unfolds on the field. Genotype = the <b>play diagram</b>: yes/no checkboxes such as motion or play-action (bitstring), route depths in yards (real vector), or the QB's read-progression decision tree (tree). Coaches modify the diagram, not the live play.</p>`,
        moto: `<p>Phenotype = how the bike behaves on track. Genotype = the <b>setup sheet</b>: numbers such as preload mm and clicks (real vector → ES), yes/no options such as quickshifter on (bitstring → GA), or an ECU rule tree like "if gear ≤ 2 and throttle &gt; 80 % then cut torque" (tree → GP). The mechanic edits the sheet, never the lap.</p>`,
        keyPoints: ['Phenotype = solution in problem context; genotype = its encoding.', 'Variation acts on the genotype only.', 'Bitstrings → GA, real vectors → ES, trees → GP.']
      },
      {
        id: 'fitness',
        title: '(2) Fitness function',
        tldr: 'The fitness function maps each phenotype to a single real number so solutions can be compared and selected.',
        check: { type: 'mc', q: 'When an EA tunes an ML model, a natural fitness is', options: ['The number of hyperparameters', 'The population size', 'The genotype length', 'The cross-validated error of the configuration'], answer: 3, explain: 'Fitness must score how good a solution is, e.g. the CV error of a configuration.' },
        html: `<p>The fitness function</p><ul><li>represents the <b>optimisation target</b>,</li><li>is derived from particular areas such as <b>simulations</b> in engineering (or, in ML, a resampled performance measure),</li><li>maps each phenotype to a <b>fitness value — a single real-valued number</b>,</li><li>enables <b>comparison</b> between solutions → the basis for selection.</li></ul>`,
        food: `<p>The taste-panel <b>score</b>: taste, look and texture boiled down to one number per dish, so dishes can be ranked and selected. In ML the "panel" is the resampled performance measure: one CV error per configuration. Where it breaks: a real panel can tell you <em>why</em> a dish failed; a fitness value never does.</p>`,
        football: `<p>The <b>average yards gained</b>: one number per play design, so the staff can rank plays. You might combine yards, success rate and turnovers, but selection needs one comparable value, like Monday's film-grading score that sorts the depth chart of plays.</p>`,
        moto: `<p>The <b>lap timer</b>: one number per setup, so setups can be ranked. Feel, stability and tyre life must be boiled down into that single comparable value (or combined into one score) — otherwise the crew chief cannot say which setup "wins". Here lower = fitter (minimisation).</p>`,
        keyPoints: ['Fitness: phenotype → single real number.', 'Enables comparison → basis for selection.', 'In ML: e.g. CV error of a configuration.']
      },
      {
        id: 'population',
        title: '(3) Population',
        tldr: 'A generation starts with μ individuals, creates λ offspring, and ends with μ + λ candidates for survivor selection.',
        check: { type: 'mc', q: 'With μ = 10 and λ = 5, how many candidates are there before survivor selection?', options: ['5', '10', '15', '50'], answer: 2, explain: 'Parents plus offspring: P ∪ P′ has μ + λ = 15 individuals.' },
        html: `<p>Population P</p><ul><li>forms the current set of candidate solutions/individuals,</li><li>can contain <b>multiple copies</b> of the same individual,</li><li>comprises <b>μ individuals at the start</b> of each generation (P),</li><li>comprises <b>λ new individuals</b> created during each generation by variation (recombination, mutation) (P′),</li><li>consists of <b>μ + λ individuals at the end</b> of each generation (P ∪ P′), before survivor selection.</li></ul>
<div class="formula" data-label="Population size through one generation" data-tex="|P_\\mu| = \\mu \\;\\xrightarrow{\\text{variation}}\\; |P_\\mu \\cup P_\\lambda| = \\mu + \\lambda \\;\\xrightarrow{\\text{survivor selection}}\\; \\mu">μ → μ + λ → μ</div>
<div class="note">Tutorial Ex. 3: μ = 4, λ = 2 → 6 candidates before (4+2) selection.</div>`,
        food: `<p>The menu has μ dishes at the start of the week; the cooks add λ new variants during the week (so the tasting table holds μ+λ plates on Friday); then the menu is trimmed back to μ. Two identical dishes on the menu are allowed.</p>`,
        football: `<p>The playbook has μ plays at the start of the week; coaches install λ new plays in practice (μ+λ on the call sheet during evaluation), then cut back to μ for the next week. Duplicates (two nearly identical plays) are allowed.</p>`,
        moto: `<p>The setup book holds μ setups at the start of the weekend; the crew builds λ new ones in practice, so on Sunday morning μ+λ sheets are on the board; then the book is trimmed back to μ. Two identical setup sheets in the book are allowed.</p>`,
        keyPoints: ['Start of generation: μ individuals (P).', 'λ offspring created (P′).', 'End: μ+λ candidates (P ∪ P′); duplicates allowed.']
      },
      {
        id: 'parent-selection',
        title: '(4) Selection & (4a) parent selection: roulette vs tournament',
        tldr: 'Parent selection is usually stochastic: roulette selects proportional to fitness, tournament takes the best of k random picks using only ranks.',
        check: { type: 'mc', q: 'Why does tournament selection still prefer the best individual when all fitness values are nearly equal?', options: ['It only uses ranks, not fitness ratios', 'It always selects the worst individual', 'It uses gradients', 'It removes duplicates'], answer: 0, explain: 'Roulette probabilities f(x)/Σf(y) become almost uniform, but a tournament compares ranks, so the best still wins.' },
        html: `<p>Selection takes place at the level of the <b>population</b> → selection operators can be used for <b>any EA, independent of the representation</b>. Parent selection is usually <b>stochastic</b>; survivor selection is often <b>deterministic</b>. The strength of selection (ratio between size of parent population and current population) is called <b>selection pressure</b>.</p>
<p><b>Fitness-proportional selection</b> (roulette wheel): probability that x is selected for mating</p>
<div class="formula" data-label="Fitness-proportional (roulette-wheel) selection" data-tex="P(x) = \\frac{f(x)}{\\sum_{y \\in P} f(y)}">P(x) = f(x) / Σ<sub>y∈P</sub> f(y)</div>
<p>Risks: <b>premature convergence</b> (a super-individual dominates early) and <b>small selection pressure at later stages</b> (when all fitness values are similar the wheel becomes almost uniform). It requires non-negative fitness to be maximised.</p>
<p><b>Tournament selection</b>: perform the following two steps μ times:</p>
<ol><li>pick <b>k individuals randomly with replacement</b>,</li><li>select the <b>best one</b> (from these k) based on fitness.</li></ol>
<p>Only ranks matter; k tunes the pressure (k = 1: random; large k: almost always the best). With distinct fitness, the individual of rank r (1 = worst, n = best) wins with probability</p>
<div class="formula" data-label="Tournament selection (k draws with replacement) — derived, not on the slides" data-tex="P(\\text{rank } r \\text{ wins}) = \\left(\\frac{r}{n}\\right)^{k} - \\left(\\frac{r-1}{n}\\right)^{k}, \\qquad P(\\text{best wins}) = 1 - \\left(\\frac{n-1}{n}\\right)^{k}">(r/n)<sup>k</sup> − ((r−1)/n)<sup>k</sup></div>
<div class="formula" data-label="Tutorial Ex. 3(b) worked" data-tex="\\textstyle\\sum f = 3+0+2+3 = 8 \\;\\Rightarrow\\; P = \\frac{3}{8},\\ \\frac{0}{8},\\ \\frac{2}{8},\\ \\frac{3}{8} = 37.5\\%,\\ 0\\%,\\ 25\\%,\\ 37.5\\%">3/8, 0/8, 2/8, 3/8</div>
<div class="note">Tutorial Ex. 3(b): fitness 3, 0, 2, 3 (sum 8) → 3/8 = 37.5%, 0/8 = 0%, 2/8 = 25%, 3/8 = 37.5%.</div>`,
        food: `<p>Roulette = each recipe gets a wheel slice proportional to its panel score: a 9.5-rated dish swamps the wheel (premature convergence), while scores of 7.9–8.1 make it nearly fair (low pressure). Tournament = draw k recipe cards at random (with replacement) and take the best: only "better than" matters, not by how much.</p>`,
        football: `<p>Roulette = plays get practice reps proportional to their average yards: one big-play design hogs the reps (premature convergence), while plays all averaging ~5 yards share them almost evenly. Tournament = draw k plays from a hat and run the best, a mini position battle where only ranking counts; bigger k = higher selection pressure.</p>`,
        moto: `<p>Roulette = track time in proportion to fitness (lap times must first become a non-negative "higher is better" score, since roulette maximises): one freak-fast setup hogs the sessions (premature convergence), while setups within a tenth share them almost evenly (low pressure). Tournament = draw k sheets at random (with replacement), the fastest goes out: only "faster than" counts.</p>`,
        keyPoints: ['Selection is representation-independent; parent selection usually stochastic.', 'Roulette: P(x) = f(x)/Σf(y); risks premature convergence & low pressure later.', 'Tournament: k random picks with replacement, best wins; repeat μ times; uses ranks only.', 'Selection pressure: how strongly better individuals are preferred.'],
        viz: [{ title: 'Roulette wheel vs tournament (k slider)', caption: 'Bars = exact selection probabilities, dots = 1000 simulated draws; try "nearly equal fitness" and raise k to raise selection pressure.', mount: el => vizSelect(el) }]
      },
      {
        id: 'survivor-selection',
        title: '(4b) Survivor selection: (μ+λ) vs (μ,λ)',
        tldr: '(μ+λ) keeps the best of parents and offspring (elitist); (μ,λ) keeps only offspring, needs λ ≥ μ and can lose the best solution.',
        check: { type: 'tf', q: 'With (μ,λ) survivor selection, the best fitness can get worse from one generation to the next.', answer: true, explain: 'Parents always die in (μ,λ), so a good parent is lost if no offspring is as good: no elitism.' },
        html: `<p>Population size at the start of each generation is fixed at μ → how to select μ individuals out of P ∪ P′? Survivor selection is typically <b>deterministic</b>, based on</p><ul><li><b>fitness</b>, e.g. best μ individuals,</li><li><b>age</b>, e.g. the best and most recent μ individuals.</li></ul>
<table><tr><th></th><th>(μ+λ)-selection</th><th>(μ,λ)-selection</th></tr>
<tr><td>choose best μ out of</td><td>P ∪ P′ (parents + offspring)</td><td>only P′ (offspring)</td></tr>
<tr><td>requirement</td><td>—</td><td>λ ≥ μ</td></tr>
<tr><td>consequence</td><td>enables <b>elitism</b> (best never lost, best-so-far monotone)</td><td>entire parent population is killed → enables <b>random walks</b> (can leave local optima, best can get worse)</td></tr></table>
<div class="formula" data-label="Survivor selection" data-tex="(\\mu+\\lambda):\\; P_\\mu^{(g+1)} = \\operatorname{best}_\\mu\\big(P_\\mu \\cup P_\\lambda\\big) \\qquad (\\mu,\\lambda):\\; P_\\mu^{(g+1)} = \\operatorname{best}_\\mu\\big(P_\\lambda\\big), \\;\\; \\lambda \\ge \\mu">(μ+λ): best μ of P ∪ P′ &nbsp;|&nbsp; (μ,λ): best μ of P′, λ ≥ μ</div>
<div class="trap">"Elitism is only possible for (μ+λ)-strategies" (wrap-up slide). (1+1)-ES is a plus strategy, hence elitist.</div>
<div class="note">Tutorial Ex. 3(e): (4+2) selection from 6 candidates with fitness 3, 0, 2, 3, 3, 1 → keep Ind 1, Ind 3, Ind 4, Offspring 1.</div>`,
        food: `<p>(μ+λ): classic dishes compete with the new variants for menu spots, so a great old dish is never lost (elitism). (μ,λ): the menu is chosen <em>only</em> from the new variants (needs λ ≥ μ) and even the best old dish is retired: it may get worse, but can wander out of the "pretty good lasagna" rut.</p>`,
        football: `<p>(μ+λ) = <b>veterans compete with rookies for roster spots</b>: the best stay regardless of age (elitism). (μ,λ) = a <b>whole new roster each year</b>: every veteran is cut, so you need at least as many rookies as spots (λ ≥ μ); the team can get worse, but never stays stuck in an old scheme.</p>`,
        moto: `<p>(μ+λ) = <b>old and new setups compete</b> for the μ slots: the fastest setup ever found is never thrown away (elitism). (μ,λ) = <b>only new setups</b> are eligible, even the lap-record sheet is binned, so you need λ ≥ μ; the book can get slower, but cannot stay stuck on an un-improvable setup.</p>`,
        keyPoints: ['(μ+λ): best μ of parents ∪ offspring → elitism.', '(μ,λ): best μ of offspring only, needs λ ≥ μ → parents die, random walk possible.', 'Survivor selection usually deterministic (fitness or age based).'],
        viz: [{ title: 'Diversity over generations: (μ+λ) vs (μ,λ)', caption: 'Median of 20 runs: elitist (μ+λ) collapses diversity (top) and never gets worse (bottom); (μ,λ) keeps diversity but its best value can rise again.', mount: el => vizDiversity(el) }]
      },
      {
        id: 'recombination',
        title: '(5) Variation & (5a) recombination / crossover',
        tldr: 'Recombination combines several parents (1-point, N-point, uniform, intermediate) while mutation changes one; operators depend on the representation.',
        check: { type: 'mc', q: '1-point crossover of 110011 and 001100 with the cut after bit 4 gives', options: ['110000 and 001111', '111111 and 000000', '110011 and 001100', '001111 and 001100'], answer: 0, explain: 'The tails after the cut are swapped: 1100|00 and 0011|11.' },
        html: `<p>Variation operators generate new candidate solutions. Two types depending on the number A of involved individuals: <b>A = 1: mutation</b>, <b>A &gt; 1: recombination</b>.</p>
<p>Variation takes place at the level of an <b>individual</b> → operators are explicitly designed for certain EA types → <b>dependent on the representation</b> (contrast: selection is independent).</p>
<p><b>Recombination</b> combines the genomes of the parents; parents are chosen stochastically (parent selection); <b>most offspring have fitness no better than their parents</b>.</p>
<p><b>On bitstrings (crossover)</b></p><ul><li><b>1-point crossover</b>: choose one cut point; offspring 1 = head of parent 1 + tail of parent 2, offspring 2 = head of parent 2 + tail of parent 1. Slide: 0000|10000 and 1101|00001 → 0000|00001 and 1101|10000.</li>
<li><b>N-point crossover</b> works analogously with N split points.</li>
<li><b>Uniform crossover</b>: for each gene choose randomly (e.g. uniformly) the parent to originate from; the <b>second offspring is the complement</b> of the first.</li></ul>
<p><b>On real-valued vectors</b></p>
<div class="formula" data-label="Intermediate recombination (mean of ρ parents)" data-tex="x' = \\frac{1}{\\rho}\\sum_{i=1}^{\\rho} p_i">intermediate: x′ = (1/ρ) Σ<sub>i=1..ρ</sub> p<sub>i</sub></div>
<div class="formula" data-label="Weighted recombination (weights α_i)" data-tex="x' = \\sum_{i=1}^{\\rho} \\alpha_i\\, p_i, \\qquad \\sum_{i=1}^{\\rho} \\alpha_i = 1 \\qquad (\\text{lecture: } x' = 0.5\\,p_1 + 0.5\\,p_2)">weighted: x′ = Σ<sub>i=1..ρ</sub> α<sub>i</sub>·p<sub>i</sub> with Σ α<sub>i</sub> = 1</div>
<p>Intermediate = arithmetic mean of (a subset of) ρ parents; weighted = linear combination with weights α<sub>i</sub> (each parent p<sub>i</sub> has its own weight).</p>
<p>The lecture example uses arithmetic recombination of 2 parents with α = 0.5: x′ = 0.5·p<sub>1</sub> + 0.5·p<sub>2</sub>.</p>
<details><summary>More detail</summary><p>Discrete/dominant recombination for real vectors = take each coordinate from a randomly chosen parent, the real-valued analogue of uniform crossover.</p></details>
<div class="note">Tutorial Ex. 3(c): 101|100 × 111|111 (cut after 3 variables) → 101|111 and 111|100.</div>`,
        food: `<p>Crossover = <b>combine two recipes</b>. 1-point: starter and sauce from A, main and dessert from B (twin dish vice versa); uniform: a coin flip per ingredient line; intermediate: average the amounts (4 g and 2 g chili → 3 g). Most combinations are no better than either parent, which is normal.</p>`,
        football: `<p>Crossover = <b>formation of play A with routes of play B</b> (1-point: first half of the diagram from A, rest from B). Uniform: a coin flip per player's assignment; intermediate: average route depths (12-yard and 8-yard dig → 10 yards). Most hybrid plays are no better than the originals, so you still need selection.</p>`,
        moto: `<p>Crossover = <b>gearing from setup A + suspension from setup B</b>. 1-point: sheet lines 1–3 from A, the rest from B (twin vice versa); uniform: a coin flip per line; intermediate: average the numbers (2.1 and 2.3 bar → 2.2 bar); weighted: 70 % of A + 30 % of B. Most hybrids are no faster than either parent, so selection is still needed.</p>`,
        keyPoints: ['A = 1 → mutation, A > 1 → recombination; variation depends on representation.', '1-point: swap tails after the cut; N-point analogous.', 'Uniform: per gene random parent; 2nd offspring = complement.', 'Intermediate: mean of ρ parents; weighted: Σα_i p_i with Σα_i = 1.'],
        viz: [{ title: 'Bitstring crossover & mutation playground', caption: 'Click a gap (1-point) or mask cells (uniform), then mutate with bit-flip probability p (default 1/n); colours show each parent; "Tutorial Ex. 3" replays the exercise.', mount: el => vizBits(el) }, { title: 'Crossover: two parents → two children (lens scene)', caption: 'Each box is one feature (ingredient, assignment, setting): move the cut to see which head and tail each child inherits.', mount: el => sceneCross(el) }]
      },
      {
        id: 'mutation',
        title: '(5b) Mutation: bitstrings & real-valued vectors',
        tldr: 'Mutation provides exploration: flip bits (e.g. p = 1/n per bit) for bitstrings, or add Gaussian noise z ~ N(0, Σ) for real vectors.',
        check: { type: 'mc', q: 'Which choice of Σ produces a rotated (tilted) ellipse of mutations?', options: ['Equal variances', 'Different variances, no correlation', 'Correlated variances'], answer: 2, explain: 'Equal variances give a circle and different ones an axis-parallel ellipse; only correlations rotate it.' },
        html: `<p>Mutation generates <b>small, random variations</b> and is responsible for <b>exploration</b>. Common prerequisites:</p>
<ul><li><b>Reachability</b>: every point of the search space must be reachable from every other point through a sequence of mutations.</li><li><b>Lack of drift</b>: all directions in the search space are equally likely.</li><li><b>Scalability</b>: the strength of mutation must be adjustable.</li></ul>
<p><b>On bitstrings</b>:</p><ul><li><b>Bit mutation</b>: choose randomly k genes and flip each of them (Tutorial: flip one random bit).</li><li>Very common variant: flip <em>each</em> bit independently with probability p = 1/n → on average 1 flip, P(no flip) = (1 − 1/n)<sup>n</sup> ≈ 1/e ≈ 0.37.</li><li><b>Inversion mutation</b>: choose randomly two positions and <b>reverse the order</b> between them (e.g. 1 0 [1 1 0] 0 → 1 0 [0 1 1] 0).</li></ul>
<div class="formula" data-label="Bit-flip mutation with p = 1/n (common variant — the slides flip k randomly chosen genes)" data-tex="P(\\text{bit } i \\text{ flips}) = p = \\tfrac{1}{n}, \\quad \\mathbb{E}[\\#\\text{flips}] = n p = 1, \\quad P(\\text{no flip}) = \\left(1 - \\tfrac{1}{n}\\right)^{n} \\approx e^{-1} \\approx 0.37">p = 1/n · E[#flips] = 1 · P(no flip) = (1 − 1/n)<sup>n</sup> ≈ 0.37</div>
<p><b>On real-valued vectors — Gaussian mutation</b>:</p>
<div class="formula" data-label="Gaussian mutation" data-tex="x_i^{*} = x_i + z_i \\quad\\text{with}\\quad z_i \\sim \\mathcal{N}(0, \\Sigma)">x<sub>i</sub>* = x<sub>i</sub> + z<sub>i</sub> &nbsp; with &nbsp; z<sub>i</sub> ~ N(0, Σ)</div>
<p>Three cases on the slide:</p>
<ul><li>diagonal Σ with <b>equal</b> variances (round cloud),</li><li>diagonal Σ with <b>different</b> variances (axis-parallel ellipse),</li><li>full Σ with <b>correlated</b> variances (rotated ellipse aligned with the landscape — the idea behind CMA-ES).</li></ul>
<div class="formula" data-label="Σ: equal · different · correlated variances" data-tex="\\Sigma = \\begin{pmatrix} \\sigma^2 & 0 \\\\ 0 & \\sigma^2 \\end{pmatrix} \\quad \\begin{pmatrix} \\sigma_1^2 & 0 \\\\ 0 & \\sigma_2^2 \\end{pmatrix} \\quad \\begin{pmatrix} \\sigma_1^2 & \\sigma_{12} \\\\ \\sigma_{12} & \\sigma_2^2 \\end{pmatrix}">Σ = σ²I (circle) · diag(σ₁², σ₂²) (axis-parallel ellipse) · full Σ (rotated ellipse)</div>`,
        food: `<p>Mutation = <b>tweak one spice amount</b> (Gaussian: usually small, occasionally bigger). Reachability: any recipe is reachable by a sequence of tweaks; no drift: tweaks do not always add salt; scalability: bold or subtle is adjustable. Bit-flip = toggle an ingredient on/off; inversion = reverse the order of a few cooking steps.</p>`,
        football: `<p>Mutation = <b>change one receiver's route</b> (Gaussian: a slightly deeper or shallower break). Reachability: any play is reachable through a series of changes; no drift: changes do not always push routes deeper; scalability: the coordinator sets how radical. Bit-flip = toggle pre-snap motion; inversion = reverse a stretch of the QB's read progression.</p>`,
        moto: `<p>Mutation = <b>tweak one setting</b>, such as two clicks more rebound (Gaussian: usually small, occasionally bigger). Reachability: any setup is reachable by a sequence of tweaks; no drift: tweaks do not always go stiffer; scalability: σ = clicks per tweak. Bit-flip = toggle traction control; inversion = reverse a block of checklist steps; correlated Σ = changing front and rear preload <em>together</em> (pitch balance).</p>`,
        keyPoints: ['Mutation = exploration; needs reachability, lack of drift, scalability.', 'Bitstrings: bit mutation (flip k genes / p = 1/n per bit), inversion mutation.', 'Real vectors: x* = x + z, z ~ N(0, Σ): equal, different or correlated variances.'],
        viz: [{ title: 'Gaussian mutation clouds: shape of Σ', caption: 'Samples z ~ N(0, Σ) around the parent (red): equal σ → circle, different σ → axis-parallel ellipse, correlation ρ ≠ 0 → rotated ellipse.', mount: el => vizGauss(el) }, { title: 'Mutation: one feature swapped (lens scene)', caption: 'Bit mutation with k = 1 on the tutorial optimum 101111. Flip any feature and the judge re-scores: most single changes to a good individual make it worse.', mount: el => sceneMut(el) }]
      },
      {
        id: 'init-termination',
        title: '(6) Initialization & (7) termination criteria',
        tldr: 'Populations are typically initialised uniformly at random, and the standard stop is a maximum number of function evaluations.',
        check: { type: 'mc', q: 'What is the standard termination criterion of an EA?', options: ['Reaching μ offspring', 'A maximum number of function evaluations', 'The first improvement', 'A mutation rate of zero'], answer: 1, explain: 'Usually a budget of function evaluations; alternatives include target fitness, low diversity or stagnation.' },
        html: `<p><b>Initialization</b> of the very first population P at generation g = 0:</p><ul><li>typically sampled <b>uniformly over the search space</b>,</li><li>can be generated from <b>existing solutions</b>,</li><li>can be generated from <b>other heuristics</b> or experimental design techniques.</li></ul>
<p><b>Termination criteria</b> ensure that an EA terminates in finite time. Possible (not disjoint) criteria:</p><ul><li><b>maximum number of function evaluations</b> reached (standard),</li><li>reached a <b>target fitness</b> value,</li><li>very small <b>diversity</b> between candidate solutions,</li><li><b>insignificant or no improvement</b> in several consecutive generations (stagnation).</li></ul>
<div class="formula" data-label="Termination criteria (not disjoint)" data-tex="\\text{stop if}\\;\\; \\#\\text{evals} \\ge B \\;\\;\\lor\\;\\; f_{\\text{best}} \\text{ reaches } f_{\\text{target}} \\;\\;\\lor\\;\\; \\text{diversity}(P) < \\varepsilon \\;\\;\\lor\\;\\; \\text{no improvement for } G \\text{ generations}">stop if #evals ≥ budget OR target fitness reached OR diversity tiny OR stagnation</div>`,
        food: `<p>Initial menu: random dishes, or last season's favourites, or dishes suggested by a cookbook. Stop when: the ingredient budget is used up (max evaluations), a dish scores 10/10 (target), all menu items have become nearly identical (no diversity), or several weeks without any improvement.</p>`,
        football: `<p>Initial playbook: random designs, last season's plays, or plays copied from another team's film. Stop when: preseason ends / practice reps run out (budget), a play averages the target yardage, all plays look the same (no diversity), or several weeks of no improvement.</p>`,
        moto: `<p>Initial setup book: random settings across each adjuster's range (uniform), last season's base setups (existing solutions), or the manufacturer's baseline (other heuristics). Stop when: track days are used up (max evaluations, the standard), a target lap time is hit, all setups are nearly identical (no diversity), or several weekends bring no faster lap (stagnation).</p>`,
        keyPoints: ['Init: uniform random (typical), existing solutions, or other heuristics/designs.', 'Standard termination: max number of function evaluations.', 'Others: target fitness, low diversity, stagnation.']
      },
      {
        id: 'example',
        title: 'Worked example from the lecture',
        tldr: 'An EA with μ = 20, fitness-proportional parent selection, arithmetic crossover, Gaussian mutation and (20+1)-selection finds the global maximum near x ≈ 3.2.',
        check: { type: 'tf', q: 'In (20+1)-selection the single offspring survives only if it is better than the worst of the 20 current individuals.', answer: true, explain: 'The best 20 of the 21 candidates survive, so the offspring replaces the worst individual only if it beats it.' },
        html: `<div class="formula" data-label="Lecture example objective (maximise)" data-tex="\\max_{x \\in [-4,\\,4]} f(x) = x\\cos(2x) + 4">f(x) = x·cos(2x) + 4, x ∈ [−4, 4]</div>
<ol><li><b>Initialization</b>: draw μ = 20 individuals uniformly at random from [−4, 4]; fitness f(x<sub>j</sub>) = x<sub>j</sub>·cos(2·x<sub>j</sub>) + 4 (maximised).</li>
<li><b>Parent selection</b>: fitness-proportional selection of <b>two parents</b>, used to generate λ = 1 offspring.</li>
<li><b>Recombination</b>: arithmetic recombination of the two parents with α = 0.5 (midpoint).</li>
<li><b>Mutation</b>: Gaussian mutation, add a random number from N(0, 1).</li>
<li><b>Survivor selection</b>: (μ+λ) = (20+1)-selection: keep the best 20 of 21.</li>
<li>Repeat: after g = 50, 100, 200 generations the population concentrates on the global maximum near x ≈ 3.2 (f ≈ 7).</li></ol>
<p>Run exactly this setting in the evolutionary-loop widget (section "The evolutionary loop").</p>
<p><b>Application areas</b>: ES to design a two-phase <b>nozzle</b> (Schwefel 1968), GA to design an <b>antenna for NASA</b> (ST5 mission), GP to simulate how <b>coatings</b> behave on a car body, and many more.</p>`,
        food: `<p>20 random dishes on the first menu; each week the panel's favourites (roulette) are blended 50:50 into one new dish, then seasoned with one random tweak; the worst of the 21 dishes is dropped. After 200 weeks the whole menu clusters around the best dish.</p>`,
        football: `<p>20 random plays; each week two plays are chosen with probability proportional to their yards, blended halfway, then one random route change; the worst of 21 plays is cut. After 200 weeks the playbook is built around the best concept.</p>`,
        moto: `<p>Twenty random settings x ∈ [−4, 4], each with a "setup score" f(x) = x·cos(2x)+4 (maximised). Each session two setups are drawn with probability proportional to their score, averaged (α = 0.5), then nudged by N(0, 1); the worst of the 21 sheets is binned. After 200 sessions the book clusters near x ≈ 3.2.</p>`,
        keyPoints: ['μ = 20 uniform on [−4,4], f(x) = x·cos(2x)+4.', 'FP parent selection (2 parents), arithmetic recombination α = 0.5, Gaussian mutation N(0,1), λ = 1.', '(20+1)-selection; converges to global max near x ≈ 3.2.']
      },
      {
        id: 'stochasticity',
        title: 'Beware of the EC bestiary & intrinsic stochastic nature',
        tldr: 'Be sceptical of metaphor-driven "novel" algorithms, and because EAs are stochastic, compare many runs rather than single results.',
        check: { type: 'mc', q: 'How should you compare two EAs on a problem?', options: ['One run each, compare the best values', 'Compare the novelty of their metaphors', 'Use one shared seed and a single run', 'Many runs each, compare distributions (e.g. boxplots)'], answer: 3, explain: 'Results depend on the seed, so single runs are misleading; compare distributions or medians.' },
        html: `<p><b>EC Bestiary</b> (fcampelo.github.io/EC-Bestiary): a collection of highly "questionable" biologically inspired algorithms.</p>
<ul><li>Many have <b>zero novelty</b>;</li><li>a biological metaphor (wolves, bats, cuckoos…) is used to label "new" algorithms;</li><li>authors are partly uninformed about the history of the field and/or the biological background.</li></ul>
<p>→ Judge an algorithm by its operators and benchmark results, not by its metaphor.</p>
<p><b>Intrinsic stochastic nature</b>: EAs are <b>stochastic</b> search methods, so</p><ul><li>assessing performance of an EA requires <b>multiple runs</b>,</li><li>the result depends on the <b>starting point / initial population</b> (and the seed).</li></ul>
<p>Slide: CMA-ES on Rastrigin, 1,000 runs per starting point: from (−4, 5) most runs reach ≈ 0 but some outliers end at 25–40; from (1, 1) the spread is different. Report <b>distributions (boxplots), medians, success rates</b> — never a single run.</p>`,
        food: `<p>Bestiary: a "new" cooking method called "migrating salmon braising" that is just ordinary braising with a fancy name. Stochasticity: the same recipe-evolution process run by 20 different test kitchens ends with 20 different menus — to judge the <em>process</em> you compare all 20 (median score), not the luckiest one.</p>`,
        football: `<p>Bestiary: a "revolutionary" offense named after an animal that is just the old West Coast offense renamed. Stochasticity: one preseason is one random sample — injuries, bounces. To judge a coaching process you need many seasons' worth of results (the distribution), not one lucky playoff run.</p>`,
        moto: `<p>Bestiary: a "revolutionary" setup method named after a cheetah that is just "change one thing, keep it if faster". Stochasticity: one season is one random sample (weather, crashes, a lucky tow). Judge a <em>setup process</em> by the spread of final lap times over many runs (boxplots, medians), not by the one lucky team.</p>`,
        keyPoints: ['EC bestiary: metaphor-driven "new" algorithms with zero novelty — be sceptical.', 'EAs are stochastic → multiple runs required; result depends on start point/seed.', 'Compare distributions/medians (boxplots), not single runs.'],
        viz: [{ title: 'Run the ES 20 times: the spread of final fitness', caption: 'Each dot is one full (1+1)-ES run with its own seed: same algorithm and start, very different results on Rastrigin; compare the two σ settings.', mount: el => vizRuns(el) }]
      },
      {
        id: 'configuration',
        title: 'Algorithm configuration',
        tldr: 'EA parameters such as (μ,λ) strongly affect performance, so configuring (tuning) the algorithm itself pays off.',
        check: { type: 'tf', q: 'For CMA-ES on Rastrigin, (μ,λ) = (2,3) performed best.', answer: false, explain: '(2,3) was bad; (50,200) performed best, showing how much configuration matters.' },
        html: `<p>An EA's performance can typically be <b>improved substantially by tuning its parameters</b> (μ, λ, σ, operator choices, …).</p>
<p>Slide figure: performance of EA 1–4 across the "scale of all problems": a <b>generalist</b> (EA 1) is mediocre everywhere; tuned/specialised EAs (EA 3, EA 4) are excellent around a specific problem P but poor elsewhere (no free lunch flavour).</p>
<p>Slide data: 1,000 CMA-ES runs on Rastrigin from the identical start (−4, 5) with different (μ, λ):</p>
<ul><li><b>[20, 25]</b>: mostly ≈ 0 with some outliers,</li><li><b>[2, 3]</b>: very bad (median ≈ 34),</li><li><b>[50, 200]</b>: essentially always ≈ 0.</li></ul>
<p>→ Larger populations help on highly multimodal landscapes. The parameters of the optimiser are themselves hyperparameters, which leads to the next chapter (HPO).</p>`,
        food: `<p>The test kitchen itself has settings: how many dishes on the menu (μ), how many new variants per week (λ), how bold the tweaks are (σ). A kitchen with a 2-dish menu gets stuck on its lasagna; a 50-dish menu with 200 weekly variants finds the best dish reliably — but costs more ingredients.</p>`,
        football: `<p>The preseason process has its own knobs: playbook size μ, new plays per week λ, how radical the changes are σ. A 2-play playbook gets stuck in one scheme; a big one with many installs finds the best scheme, at the cost of more practice reps. A process tuned to one opponent can fail against others.</p>`,
        moto: `<p>The setup-finding process has its own knobs: setups in the book (μ), new setups per weekend (λ), clicks per tweak (σ). A 2-setup book gets trapped on one geometry; a 50-setup book with 200 trial setups finds the fast one reliably, but costs far more tyres. A process tuned for one circuit can be poor on another (specialist vs generalist).</p>`,
        keyPoints: ['Tuning EA parameters can improve performance substantially.', 'Specialised (tuned) EAs excel on their problem, generalists are mediocre everywhere.', 'CMA-ES on Rastrigin: (μ,λ) = (2,3) bad, (20,25) good with outliers, (50,200) best.'],
        viz: [{ title: 'Convergence over 25 runs: median ± quartiles', caption: 'Best fitness vs. function evaluations for μ=2, λ=3 and μ=20, λ=25 at the same budget; the band is the 25–75 % range of 25 runs.', mount: el => vizConverge(el) }]
      },
      {
        id: 'tutorial',
        title: 'Tutorial 05&06, Exercise 3 (fully worked)',
        tldr: 'Exercise 3 traces one generation by hand: fitness-proportional selection, 1-point crossover, bit mutation and (4+2) survivor selection.',
        check: { type: 'mc', q: 'With fitness values 3, 0, 2, 3, what is the fitness-proportional selection probability of individual 3?', options: ['25 %', '37.5 %', '0 %', '50 %'], answer: 0, explain: 'P = f/Σf = 2/8 = 25 %.' },
        html: `<p>Bitstring x ∈ {0,1}<sup>6</sup>, fitness to be <b>maximised</b>: <b>f(x) = x<sub>1</sub> + x<sub>3</sub> + x<sub>1</sub>x<sub>2</sub> + x<sub>3</sub>x<sub>4</sub> + x<sub>5</sub>x<sub>6</sub> − 3x<sub>1</sub>x<sub>2</sub>x<sub>3</sub></b>; μ = 4, λ = 2.</p>
<div class="formula" data-label="Tutorial Ex. 3 fitness (maximise)" data-tex="f(x) = x_1 + x_3 + x_1 x_2 + x_3 x_4 + x_5 x_6 - 3\\,x_1 x_2 x_3, \\qquad x \\in \\{0,1\\}^6">f(x) = x<sub>1</sub> + x<sub>3</sub> + x<sub>1</sub>x<sub>2</sub> + x<sub>3</sub>x<sub>4</sub> + x<sub>5</sub>x<sub>6</sub> − 3x<sub>1</sub>x<sub>2</sub>x<sub>3</sub></div>
<p><b>(a) Fitness of the population</b></p>
<table><tr><th>Ind</th><th>x1..x6</th><th>terms</th><th>f(x)</th></tr>
<tr><td>1</td><td>101100</td><td>1+1+0+1+0−0</td><td><b>3</b></td></tr>
<tr><td>2</td><td>000110</td><td>0+0+0+0+0−0</td><td><b>0</b></td></tr>
<tr><td>3</td><td>111111</td><td>1+1+1+1+1−3</td><td><b>2</b></td></tr>
<tr><td>4</td><td>001111</td><td>0+1+0+1+1−0</td><td><b>3</b></td></tr></table>
<p><b>(b) Fitness-proportional selection</b>: Σf = 8 → 3/8 = 37.5%, 0/8 = 0%, 2/8 = 25%, 3/8 = 37.5%.</p>
<p><b>(c) 1-point crossover</b> of Ind 1 and Ind 3 after the first three variables: 101|100 × 111|111 → <b>Offspring 1 = 101|111</b>, <b>Offspring 2 = 111|100</b>.</p>
<p><b>(d) Bit mutation</b> (one random bit each; the choice is arbitrary): in the official solution OS1 101111 → 10111<b>0</b> (x<sub>6</sub> flipped) and OS2 111100 → 1111<b>1</b>0 (x<sub>5</sub> flipped).</p>
<p><b>(e)</b> f(OS1 = 101110) = 1+1+0+1+0−0 = <b>3</b>; f(OS2 = 111110) = 1+1+1+1+0−3 = <b>1</b>. (4+2)-selection picks the best 4 of {3, 0, 2, 3, 3, 1}: <b>Ind 1, Ind 3, Ind 4, Offspring 1</b> (Ind 2 with f = 0 and OS2 with f = 1 are removed).</p>
<div class="trap">The −3x<sub>1</sub>x<sub>2</sub>x<sub>3</sub> term punishes 111 at the start: the all-ones string is <em>not</em> optimal (f = 2). An optimum is e.g. 101111 → f = 1+1+0+1+1 = 4. With different random mutations in (d) your result may differ — that is fine.</div>
<p>The resampling exercises (1, 2) of this tutorial are covered in the resampling module.</p>`,
        food: `<p>Six yes/no ingredient choices; the panel formula rewards some pairs (x<sub>5</sub>x<sub>6</sub> = "garlic + butter") but punishes the triple x<sub>1</sub>x<sub>2</sub>x<sub>3</sub> (three strong spices together overpower the dish). Crossover = starter choices of recipe 1 with the rest of recipe 3; mutation = toggle one ingredient; (4+2) = the 4 best of old menu + 2 new dishes stay.</p>`,
        football: `<p>Six on/off play features (motion, play-action, …). Some combinations synergise (x<sub>5</sub>x<sub>6</sub>), but stacking x<sub>1</sub>, x<sub>2</sub>, x<sub>3</sub> together confuses your own line (−3). Crossover = pre-snap package of play 1 + post-snap of play 3; mutation = toggle one feature; (4+2) = veterans and the two new plays compete for 4 spots.</p>`,
        moto: `<p>Six on/off options (quickshifter, traction control, …): x<sub>5</sub>x<sub>6</sub> work together, but x<sub>1</sub>, x<sub>2</sub>, x<sub>3</sub> all at once make the bike nervous (−3). Crossover = options 1–3 from sheet 1 + options 4–6 from sheet 3; mutation = toggle one option; (4+2) = 4 old and 2 new setups compete for 4 places. Note: this score is maximised (unlike a lap time).</p>`,
        keyPoints: ['Fitness: 3, 0, 2, 3 → FP probabilities 37.5%, 0%, 25%, 37.5%.', 'Crossover after bit 3: 101|111 and 111|100.', 'After mutation: OS1 = 101110 (f=3), OS2 = 111110 (f=1).', '(4+2): keep Ind 1, 3, 4 and OS1.'],
        code: [{ caption: 'Checking Exercise 3 in R', src: 'f = function(x) x[1] + x[3] + x[1]*x[2] + x[3]*x[4] + x[5]*x[6] - 3*x[1]*x[2]*x[3]\npop = rbind(c(1,0,1,1,0,0), c(0,0,0,1,1,0), c(1,1,1,1,1,1), c(0,0,1,1,1,1))\nfit = apply(pop, 1, f)          # 3 0 2 3\nfit / sum(fit)                  # 0.375 0.000 0.250 0.375\n# 1-point crossover after 3 variables\nos1 = c(pop[1, 1:3], pop[3, 4:6])   # 1 0 1 1 1 1\nos2 = c(pop[3, 1:3], pop[1, 4:6])   # 1 1 1 1 0 0\n# bit mutation (one bit each, as in the solution)\nos1[6] = 1 - os1[6]; os2[5] = 1 - os2[5]\nall = rbind(pop, os1, os2); fall = apply(all, 1, f)   # 3 0 2 3 3 1\nall[order(fall, decreasing = TRUE)[1:4], ]            # (4+2)-selection' }]
      },
      {
        id: 'wrap-up',
        title: 'Wrap-up',
        tldr: 'EAs are stochastic, population-based black-box optimizers in which variation explores and selection exploits.',
        check: { type: 'mc', q: 'Which survivor selection scheme is elitist?', options: ['(μ,λ)', '(μ+λ)', 'Neither', 'Both'], answer: 1, explain: 'Only (μ+λ) lets parents compete with offspring, so the best solution is never lost.' },
        html: `<p>Evolutionary algorithms</p><ul><li>are a class of versatile <b>stochastic black-box optimisers</b>,</li><li>adapt the Darwinian concept of evolution ("survival of the fittest"),</li><li>are <b>population-based</b>,</li><li>incorporate mechanisms for <b>exploration (variation)</b> and <b>exploitation (selection)</b>,</li><li><b>elitism is only possible for (μ+λ)-strategies</b>.</li></ul>
<p>Reference: Eiben &amp; Smith, <em>Introduction to Evolutionary Computing</em> (2015); Hansen, <em>The CMA Evolution Strategy</em> (2006).</p>`,
        food: `<p>The test kitchen in one line: a menu of recipes, improved week by week by tweaking and crossing the best ones (exploration) and dropping the worst (exploitation) — keep the classics only if old dishes compete with new ones (μ+λ).</p>`,
        football: `<p>Preseason in one line: a playbook evolved by modifying and combining plays (exploration) and cutting what fails (exploitation) — the proven plays are only guaranteed to survive if veterans compete with rookies (μ+λ).</p>`,
        moto: `<p>The race team in one line: a setup book improved weekend by weekend by tweaking and combining the fastest setups (exploration) and binning the slow ones (exploitation) — the lap-record setup is only guaranteed to survive if old setups compete with new ones (μ+λ).</p>`,
        keyPoints: ['Stochastic, population-based black-box optimisers.', 'Variation = exploration, selection = exploitation.', 'Elitism only with (μ+λ).']
      }
    ],
    pitfalls: [
      'Exam trap: mixing up exploration and exploitation — variation (mutation) explores and keeps diversity; selection exploits and reduces diversity.',
      'Exam trap: (μ,λ) requires λ ≥ μ and is NOT elitist; only (μ+λ) guarantees the best individual survives.',
      'Exam trap: selection is independent of the representation, variation operators depend on it (bitstring crossover makes no sense for trees).',
      'Exam trap: in uniform crossover the second offspring is the COMPLEMENT of the first — not a new independent random choice.',
      'Exam trap: fitness-proportional selection probabilities use the sum over the WHOLE population (Tutorial: divide by 8), and a fitness of 0 means probability 0.',
      'Exam trap: roulette risks premature convergence early and too little selection pressure late (similar fitness values) — tournament selection depends on ranks only.',
      'Exam trap: tournament picks k individuals WITH replacement and is repeated μ times.',
      'Exam trap: one EA run proves nothing — EAs are stochastic; use multiple runs and compare medians/distributions.',
      'Exam trap: random search is a baseline that ignores information; exhaustive search is infeasible due to the curse of dimensionality.',
      'Exam trap: in Ex. 3 the all-ones string is not best because of −3x1x2x3; always evaluate every term.'
    ],
    flashcards: [
      { q: 'What is black-box optimisation?', a: 'Optimising f when only input→output evaluations are available (no formula/gradient), e.g. hyperparameters/features → model performance.' },
      { q: 'General goal of optimisation (formula)?', a: 'x<sub>opt</sub> = arg min<sub>x∈ℝ<sup>d</sup></sub> f(x)' },
      { q: 'Five challenges of optimisation problems (slide)?', a: 'Discontinuous, highly non-linear, black-box, uncertain (noise), dynamic (change over time).' },
      { q: 'Optimisation approaches on the "Optimization Types" slide?', a: 'Exhaustive search, random search, convex, gradient-based, model-based, evolutionary optimisation.' },
      { q: 'Three properties of EAs?', a: 'Stochastic, population-based, meta-heuristics (robust, universally applicable, black-box capable).' },
      { q: '(1+1)-ES update rule?', a: 'x<sub>k+1</sub> = x<sub>k</sub> + z<sub>k</sub>, z<sub>k</sub> ~ N(0, Σ); keep offspring only if not worse. Proposed 1968 by Rechenberg & Schwefel.' },
      { q: '1/5 success rule? (extra — not on the slides)', a: 'If more than 1/5 of mutations are successful increase σ; if fewer, decrease σ. Classic step-size control for the (1+1)-ES (Rechenberg); background only.' },
      { q: 'Analogy: individual, fitness, parent/offspring, mutation, selection?', a: 'Solution x<sub>k</sub>; f(x<sub>k</sub>); older x<sub>k</sub> / younger x<sub>k+1</sub>; random small change; better ones survive.' },
      { q: 'Optimisation landscape (Part I)?', a: 'n traits + fitness as (n+1)-th dimension; each individual (phenotype) is a point.' },
      { q: 'Genetic drift?', a: 'Random variation in the distribution of traits; helps escape valleys/local optima.' },
      { q: 'Order of the evolutionary loop?', a: 'Init & evaluate → parent selection → recombination → mutation → evaluation → survivor selection → termination test.' },
      { q: 'μ, λ, ρ?', a: 'μ = population/parent size, λ = offspring per generation, ρ = parents per recombination.' },
      { q: 'Seven building blocks of EAs?', a: 'Representation, fitness function, population, selection (parent, survivor), variation (recombination, mutation), initialisation, termination criteria.' },
      { q: 'Exploration vs exploitation in EAs?', a: 'Exploration: mutation/variation creates & maintains diversity. Exploitation: selection reduces diversity, pulls towards quality.' },
      { q: 'Genotype vs phenotype?', a: 'Phenotype = solution in problem context; genotype = its EA encoding. Variation works on genotype.' },
      { q: 'GA / ES / GP representations?', a: 'GA: bitstrings; ES: real-valued vectors; GP: trees.' },
      { q: 'Population sizes during a generation?', a: 'μ at start, λ new ones created, μ+λ at end (before survivor selection).' },
      { q: 'Fitness-proportional selection probability and risks?', a: 'f(x)/Σ<sub>y</sub>f(y); premature convergence, small selection pressure in later stages.' },
      { q: 'Tournament selection?', a: 'μ times: pick k individuals randomly with replacement, select the best of them.' },
      { q: 'Selection pressure?', a: 'Strength of selection — ratio between parent population size and current population size; how strongly better ones are favoured.' },
      { q: '(μ+λ) vs (μ,λ)?', a: '(μ+λ): best μ of P ∪ P′ → elitism. (μ,λ): best μ of P′ only (λ ≥ μ) → parents killed, random walks.' },
      { q: 'Mutation vs recombination by number A of individuals?', a: 'A = 1: mutation; A > 1: recombination.' },
      { q: '1-point vs uniform crossover?', a: '1-point: swap tails after one cut. Uniform: each gene from a random parent; 2nd child = complement.' },
      { q: 'Intermediate vs weighted recombination?', a: 'x′ = (1/ρ)Σp<sub>i</sub>  vs  x′ = Σα<sub>i</sub>p<sub>i</sub> with Σα<sub>i</sub> = 1.' },
      { q: 'Three prerequisites for mutation?', a: 'Reachability, lack of drift, scalability.' },
      { q: 'Bit mutation vs inversion mutation?', a: 'Bit: flip k randomly chosen genes. Inversion: reverse the order between two random positions.' },
      { q: 'Gaussian mutation and the three Σ cases?', a: 'x* = x + z, z ~ N(0,Σ): diagonal equal variances, diagonal different variances, full Σ (correlated).' },
      { q: 'Initialisation options?', a: 'Uniform sampling over the search space (typical), from existing solutions, from other heuristics / experimental design.' },
      { q: 'Termination criteria?', a: 'Max function evaluations (standard), target fitness, low diversity, no/insignificant improvement over several generations.' },
      { q: 'What is the EC bestiary?', a: 'Collection of questionable metaphor-based "new" algorithms with often zero novelty.' },
      { q: 'Why multiple runs of an EA?', a: 'EAs are stochastic; results depend on seed and start point/initial population → compare distributions.' },
      { q: 'Tutorial Ex. 3: fitness of 101100, 000110, 111111, 001111?', a: '3, 0, 2, 3 (sum 8 → 37.5%, 0%, 25%, 37.5%).' }
    ],
    quiz: [
      { type: 'mc', q: 'Which statement describes the (1+1)-ES?', options: ['Two parents are recombined each step', 'One parent creates one mutated offspring; the better of both is kept', 'One parent creates one offspring which always replaces the parent', 'A population of 11 individuals'], answer: 1, explain: 'x<sub>k+1</sub> = x<sub>k</sub> + z<sub>k</sub>, 1 parent + 1 offspring, plus-selection keeps the better (elitist).', lens: { food: 'One house recipe vs one tweaked variant — keep the tastier.', football: 'Old play vs one tweaked version — keep the one with more yards.', moto: 'Current base setup vs one copy with every setting nudged — keep whichever laps faster (never the slower one).' } },
      { type: 'tf', q: 'Elitism is possible with (μ,λ)-selection.', answer: false, explain: 'In (μ,λ) the whole parent population is killed; only (μ+λ) can guarantee the best survives (wrap-up slide).', lens: {"food":"If every old dish is retired each week, can you guarantee your best dish stays on the menu?","football":"Whole new roster every year — can you keep your best veteran?","moto":"If you bin every old setup sheet each weekend, is the lap-record setup guaranteed to still be in the book?"} },
      { type: 'num', q: 'Tutorial Ex. 3: f(x) = x1+x3+x1x2+x3x4+x5x6−3x1x2x3. Compute f(111111).', answer: 2, tolerance: 0, explain: '1+1+1+1+1−3 = 2.' },
      { type: 'num', q: 'Population fitness 3, 0, 2, 3. Probability (in %) that the third individual (f=2) is selected by fitness-proportional selection?', answer: 25, tolerance: 0.1, explain: '2 / (3+0+2+3) = 2/8 = 25%.' },
      { type: 'num', q: 'Compute f(111110) for the tutorial fitness function.', answer: 1, tolerance: 0, explain: 'x1+x3 = 2, x1x2 = 1, x3x4 = 1, x5x6 = 0, −3·1 = −3 → 1.' },
      { type: 'num', q: 'Tournament selection with k = 2 (with replacement) in a population of n = 4 with distinct fitness. Probability that the best individual wins one tournament? (decimal, 2 decimals)', answer: 0.44, tolerance: 0.005, explain: '1 − P(best not drawn twice) = 1 − (3/4)² = 1 − 9/16 = 7/16 ≈ 0.44.', lens: {"food":"Draw two recipe cards (with replacement); the best recipe loses only if it is drawn in neither pick.","football":"Two plays pulled from the hat; the best play misses out only if neither pull is it.","moto":"Two setup sheets drawn at random; the fastest setup goes out unless both draws miss it."} },
      { type: 'num', q: 'Bit-flip mutation with p = 1/n on n = 10 bits: probability that NO bit is flipped? (2 decimals)', answer: 0.35, tolerance: 0.005, explain: '(1 − 0.1)<sup>10</sup> = 0.9<sup>10</sup> ≈ 0.35 (≈ 1/e ≈ 0.37 for large n).', lens: {"food":"Ten ingredient switches, each toggled with 10 % chance — how likely is the recipe untouched?","football":"Ten on/off play features, each toggled with 10 % chance — chance the play is unchanged?","moto":"Ten on/off options on the bike, each toggled with 10 % chance — chance the mechanic touches nothing?"} },
      { type: 'num', q: 'Intermediate recombination of ρ = 3 parents 2, 5, 8 (1-dimensional). Offspring value?', answer: 5, tolerance: 0, explain: '(2+5+8)/3 = 5.' },
      { type: 'num', q: 'Weighted recombination with α = (0.2, 0.8) of parents p1 = 10, p2 = 0. Offspring?', answer: 2, tolerance: 0, explain: '0.2·10 + 0.8·0 = 2; weights sum to 1.', lens: {"food":"Chili: 20 % of recipe A's 10 g plus 80 % of recipe B's 0 g.","football":"Route depth: 20 % of play A's 10 yards plus 80 % of play B's 0.","moto":"Preload: 20 % of setup A's 10 mm plus 80 % of setup B's 0 mm."} },
      { type: 'mc', q: '1-point crossover after position 3 of 101100 and 111111 gives…', options: ['101111 and 111100', '101100 and 111111', '111100 and 101100', '100111 and 111011'], answer: 0, explain: 'Heads 101 / 111 keep, tails 111 / 100 swapped → 101|111 and 111|100 (Tutorial 3c).', lens: {"food":"Starters of recipe 1 + mains of recipe 2, and the twin the other way round.","football":"Pre-snap package of play 1 + post-snap of play 2, and vice versa.","moto":"Front end (settings 1–3) from bike A + rear end from bike B — and the twin the other way."} },
      { type: 'mc', q: 'Uniform crossover: offspring 1 = 010000000 from parents 000010000 and 110100001 (slide; offspring 2 = 100110001). The second offspring is…', options: ['the complement choice: takes each gene from the other parent', 'another independent uniform draw', 'identical to offspring 1', 'parent 2 unchanged'], answer: 0, explain: 'The second offspring is the complement of the first: wherever child 1 took parent A, child 2 takes parent B.' },
      { type: 'multi', q: 'Select ALL prerequisites for mutation operators named on the slides.', options: ['Reachability', 'Lack of drift', 'Scalability', 'Convexity', 'Differentiability'], answer: [0, 1, 2], explain: 'Reachability, lack of drift, scalability. Convexity/differentiability are what EAs do NOT need.' },
      { type: 'multi', q: 'Select ALL termination criteria from the lecture.', options: ['Maximum number of function evaluations', 'Target fitness reached', 'Very small diversity', 'No improvement over several generations', 'Gradient norm equals zero'], answer: [0, 1, 2, 3], explain: 'The four listed criteria (not disjoint); gradients are not available in black-box settings.' },
      { type: 'order', q: 'Put the evolutionary loop in order.', items: ['Initialize & evaluate population', 'Parent selection', 'Recombination', 'Mutation', 'Evaluation of offspring', 'Survivor selection', 'Termination test'], explain: 'Exactly the cycle on the slide "Evolutionary Loop".' },
      { type: 'mc', q: 'Which representation belongs to Genetic Programming?', options: ['Bitstrings', 'Real-valued vectors', 'Tree structures', 'Permutations only'], answer: 2, explain: 'GA: bitstrings; ES: real vectors; GP: trees.' },
      { type: 'tf', q: 'Selection operators depend on the representation of the individuals.', answer: false, explain: 'Selection works on the population level using fitness only → independent of representation. Variation operators depend on it.', lens: {"food":"Does the taste panel care whether the recipe card is written in grams or cups?","football":"Does the yardage chart care how the play diagram is drawn?","moto":"Does the lap timer care whether the setup sheet is written in clicks or millimetres?"} },
      { type: 'mc', q: 'Which component is mainly responsible for exploration?', options: ['Survivor selection', 'Parent selection', 'Mutation', 'Termination criterion'], answer: 2, explain: 'Mutation establishes and maintains diversity → exploration; selection → exploitation.', lens: {"food":"Which step puts never-tasted dishes on the table?","football":"Which step puts brand-new plays into practice?","moto":"Which step puts never-tried setups on track?"} },
      { type: 'mc', q: 'Risk of fitness-proportional selection in LATER stages of a run?', options: ['Too much selection pressure', 'Small selection pressure because fitness values are similar', 'It cannot handle bitstrings', 'It always selects the worst'], answer: 1, explain: 'When all f(x) are similar, f(x)/Σf(y) is nearly uniform; early on the risk is premature convergence.', lens: {"food":"All dishes score 7.9–8.1 — how different are their roulette slices?","football":"All plays average about 5 yards — how are the reps shared?","moto":"Late season all setups lap within 0.1 s — what happens to the roulette slices?"} },
      { type: 'tf', q: '(μ,λ)-selection requires λ ≥ μ.', answer: true, explain: 'Survivors come only from the λ offspring, so you need at least μ of them.', lens: {"food":"If only new dishes may fill the menu, how many new dishes do you need at least?","football":"If only rookies make the roster, how many rookies do you need for μ spots?","moto":"If only new setup sheets may fill the μ slots in the book, how many new sheets must you build?"} },
      { type: 'mc', q: 'Tutorial Ex. 3(e): with fitness 3, 0, 2, 3 (Ind 1–4), OS1 = 3 and OS2 = 1, which individuals form the next population under (4+2)?', options: ['Ind 1, Ind 3, Ind 4, OS1', 'Ind 1, Ind 4, OS1, OS2', 'OS1, OS2 and two random', 'Ind 1–4 unchanged'], answer: 0, explain: 'Best 4 of {3,0,2,3,3,1}: the three 3s and the 2 → Ind 1, Ind 4, OS1, Ind 3.' },
      { type: 'mc', q: 'Why is random search only a baseline?', options: ['It is too slow to implement', 'It ignores all information from previous evaluations', 'It needs gradients', 'It only works on convex problems'], answer: 1, explain: 'Slide: random search serves as a baseline but ignores all information.' },
      { type: 'tf', q: 'A single run of an EA is sufficient to assess its performance as long as the budget is large.', answer: false, explain: 'EAs are stochastic; results depend on seed and start → multiple runs (e.g. 1,000 CMA-ES runs on the slide).' },
      { type: 'mc', q: 'Gaussian mutation with a full (non-diagonal) covariance matrix Σ produces…', options: ['a round cloud', 'an axis-parallel ellipse', 'a rotated ellipse (correlated variances)', 'only bit flips'], answer: 2, explain: 'Equal diagonal → circle, different diagonal → axis-parallel ellipse, full Σ → correlated/rotated.' },
      { type: 'mc', q: 'In the lecture example, which recombination is used?', options: ['Uniform crossover', 'Arithmetic recombination with α = 0.5', '1-point crossover', 'Inversion'], answer: 1, explain: 'Two FP-selected parents → their midpoint, then N(0,1) mutation, (20+1)-selection.' },
      { type: 'mc', q: 'Results of CMA-ES on Rastrigin with (μ,λ) = (2,3), (20,25), (50,200) from the same start: which was worst?', options: ['(2,3)', '(20,25)', '(50,200)', 'all equal'], answer: 0, explain: 'Small populations get trapped on highly multimodal Rastrigin (median ≈ 34); (50,200) is near 0 → tuning matters.' },
      { type: 'multi', q: 'Select ALL properties of EAs according to the lecture.', options: ['stochastic', 'population-based', 'meta-heuristic', 'require gradients', 'deterministic'], answer: [0, 1, 2], explain: 'EAs are stochastic, population-based meta-heuristics usable on black boxes.' },
      { type: 'mc', q: 'What does inversion mutation do?', options: ['Flips all bits', 'Reverses the order between two random positions', 'Swaps the two parents', 'Adds Gaussian noise'], answer: 1, explain: 'Choose two positions, reverse the substring between them.' },
      { type: 'tf', q: 'Most offspring created by recombination have fitness no better than their parents.', answer: true, explain: 'Stated on the recombination slide — that is why selection is needed.' }
    ],
    glossary: [
      { term: 'Black-box optimisation', def: 'Optimising f using only function evaluations, without knowledge of its structure or gradient.' },
      { term: 'Evolutionary algorithm (EA)', def: 'Stochastic, population-based meta-heuristic inspired by natural evolution.' },
      { term: '(1+1)-ES', def: 'Simplest evolution strategy: one parent, one Gaussian-mutated offspring, keep the better.' },
      { term: 'Step size σ', def: 'Standard deviation of Gaussian mutation; controls exploration strength.' },
      { term: '1/5 success rule', def: 'Increase σ if more than 1/5 of mutations succeed, decrease otherwise. Extra background, not on the slides.' },
      { term: 'Fitness', def: 'Single real-valued number measuring quality of an individual (objective value).' },
      { term: 'Genotype / phenotype', def: 'Encoding of a solution in the EA / the solution in the original problem context.' },
      { term: 'Population (μ, λ)', def: 'Set of individuals; μ parents at start, λ offspring per generation.' },
      { term: 'Selection pressure', def: 'Strength of preference for fitter individuals.' },
      { term: 'Fitness-proportional (roulette) selection', def: 'Select x with probability f(x)/Σf(y).' },
      { term: 'Tournament selection', def: 'Pick k individuals at random with replacement; the best becomes a parent.' },
      { term: '(μ+λ)-selection', def: 'Best μ out of parents and offspring; elitist.' },
      { term: '(μ,λ)-selection', def: 'Best μ out of offspring only (λ ≥ μ); parents die; allows random walks.' },
      { term: 'Elitism', def: 'Guarantee that the best individual found so far is never lost.' },
      { term: 'Crossover', def: 'Recombination on bitstrings: 1-point, N-point or uniform.' },
      { term: 'Intermediate recombination', def: 'Offspring = arithmetic mean of ρ parents.' },
      { term: 'Gaussian mutation', def: 'x* = x + z, z ~ N(0, Σ).' },
      { term: 'Bit / inversion mutation', def: 'Flip k random bits / reverse the segment between two random positions.' },
      { term: 'Exploration / exploitation', def: 'Searching new regions (variation) / refining good regions (selection).' },
      { term: 'Genetic drift', def: 'Random change in the trait distribution; can help escape local optima.' },
      { term: 'Multimodal', def: 'Landscape with several local optima.' },
      { term: 'EC bestiary', def: 'Collection of metaphor-based "novel" algorithms of questionable novelty.' }
    ]
  });
})();
