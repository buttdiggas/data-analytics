/* 05-performance.js — Performance Assessment & Resampling (MDA_06 + Tutorial 05&06, Ex. 1–2) */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- helpers (module-private) */
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const range = n => Array.from({ length: n }, (_, i) => i);
  const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / Math.max(1, a.length - 1)); };
  function quantile(a, p) { const s = a.slice().sort((x, y) => x - y); const h = (s.length - 1) * p; const lo = Math.floor(h); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (h - lo); }

  /** Real resampling instantiation (mirrors mlr3 logic). Returns [{train:[idx with duplicates], test:[idx], label}] */
  function instantiate(strat, n, p, r) {
    const idx = range(n), out = [];
    const cv = (k, rep) => {
      const perm = shuffle(idx.slice(), r), fold = new Array(n);
      perm.forEach((o, j) => { fold[o] = j % k; });
      for (let f = 0; f < k; f++) out.push({ train: idx.filter(i => fold[i] !== f), test: idx.filter(i => fold[i] === f), label: rep != null ? `r${rep + 1}f${f + 1}` : `fold ${f + 1}` });
    };
    if (strat === 'holdout') {
      const perm = shuffle(idx.slice(), r), ntr = Math.round(p.ratio * n);
      out.push({ train: perm.slice(0, ntr).sort((a, b) => a - b), test: perm.slice(ntr).sort((a, b) => a - b), label: 'iter 1' });
    } else if (strat === 'cv') cv(Math.min(p.k, n));
    else if (strat === 'loo') idx.forEach(i => out.push({ train: idx.filter(j => j !== i), test: [i], label: `iter ${i + 1}` }));
    else if (strat === 'repeated_cv') for (let rep = 0; rep < p.repeats; rep++) cv(Math.min(p.k, n), rep);
    else if (strat === 'bootstrap') for (let b = 0; b < p.repeats; b++) {
      const tr = range(n).map(() => Math.floor(r() * n)).sort((a, c) => a - c); const s = new Set(tr);
      out.push({ train: tr, test: idx.filter(i => !s.has(i)), label: `iter ${b + 1}` });
    } else if (strat === 'subsampling') for (let b = 0; b < p.repeats; b++) {
      const perm = shuffle(idx.slice(), r), ntr = Math.round(p.ratio * n);
      out.push({ train: perm.slice(0, ntr).sort((a, c) => a - c), test: perm.slice(ntr).sort((a, c) => a - c), label: `iter ${b + 1}` });
    }
    return out;
  }

  /* ---- tiny learners: kNN classifier, CART (rpart-like), featureless ---- */
  function knnPredict(X, y, trainIdx, testIdx, k) {
    return testIdx.map(t => {
      const d = trainIdx.map(i => [(X[i][0] - X[t][0]) ** 2 + (X[i][1] - X[t][1]) ** 2, y[i]]).sort((a, b) => a[0] - b[0]);
      let v = 0; const kk = Math.min(k, d.length); for (let j = 0; j < kk; j++) v += d[j][1];
      return v * 2 > kk ? 1 : (v * 2 < kk ? 0 : d[0][1]);
    });
  }
  function knnPoint(X, y, trainIdx, pt, k) {
    const d = trainIdx.map(i => [(X[i][0] - pt[0]) ** 2 + (X[i][1] - pt[1]) ** 2, y[i]]).sort((a, b) => a[0] - b[0]);
    let v = 0; for (let j = 0; j < k; j++) v += d[j][1]; return v * 2 > k ? 1 : 0;
  }
  function majority(y, idx) { let c = 0; idx.forEach(i => { c += y[i]; }); return c * 2 > idx.length ? 1 : 0; }
  function fitTree(X, y, idx, depth) {
    const n = idx.length; let c1 = 0; idx.forEach(i => { c1 += y[i]; });
    const pred = c1 * 2 > n ? 1 : 0;
    if (depth >= 5 || n < 20 || c1 === 0 || c1 === n) return { pred };
    const gini = (a, m) => m ? 1 - (a / m) ** 2 - (1 - a / m) ** 2 : 0;
    const parent = gini(c1, n);
    let best = null;
    for (let f = 0; f < 2; f++) {
      const s = idx.slice().sort((a, b) => X[a][f] - X[b][f]); let l1 = 0;
      for (let j = 0; j < n - 1; j++) {
        l1 += y[s[j]]; const nl = j + 1, nr = n - nl;
        if (nl < 7 || nr < 7 || X[s[j]][f] === X[s[j + 1]][f]) continue;
        const g = (nl * gini(l1, nl) + nr * gini(c1 - l1, nr)) / n;
        if (!best || g < best.g) best = { g, f, thr: (X[s[j]][f] + X[s[j + 1]][f]) / 2 };
      }
    }
    if (!best || parent - best.g < 0.01 * parent) return { pred };
    const L = idx.filter(i => X[i][best.f] <= best.thr), R = idx.filter(i => X[i][best.f] > best.thr);
    return { f: best.f, thr: best.thr, l: fitTree(X, y, L, depth + 1), r: fitTree(X, y, R, depth + 1) };
  }
  function treePred(t, x) { while (t.l) t = x[t.f] <= t.thr ? t.l : t.r; return t.pred; }

  function measure(name, truth, pred) {
    let wrong = 0; truth.forEach((t, i) => { if (t !== pred[i]) wrong++; });
    const ce = wrong / truth.length;
    if (name === 'ce') return ce;
    if (name === 'acc') return 1 - ce;
    const rec = [0, 1].map(c => { let n = 0, ok = 0; truth.forEach((t, i) => { if (t === c) { n++; if (pred[i] === c) ok++; } }); return n ? ok / n : null; }).filter(v => v != null);
    return mean(rec);
  }

  /* ---- polynomial least squares with Legendre basis (well conditioned on [-1,1]) ---- */
  function legendre(t, d) { const P = [1, t]; for (let k = 1; k < d; k++) P.push(((2 * k + 1) * t * P[k] - k * P[k - 1]) / (k + 1)); return P.slice(0, d + 1); }
  function solve(A, b) {
    const n = b.length, M = A.map((row, i) => row.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r2 = c + 1; r2 < n; r2++) if (Math.abs(M[r2][c]) > Math.abs(M[p][c])) p = r2;
      [M[c], M[p]] = [M[p], M[c]];
      const piv = M[c][c] || 1e-12;
      for (let r2 = c + 1; r2 < n; r2++) { const f = M[r2][c] / piv; for (let k = c; k <= n; k++) M[r2][k] -= f * M[c][k]; }
    }
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let k = i + 1; k < n; k++) s -= M[i][k] * x[k]; x[i] = s / (M[i][i] || 1e-12); }
    return x;
  }
  function polyFit(xs, ys, d) {
    const Phi = xs.map(x => legendre(2 * x - 1, d)), m = d + 1;
    const A = range(m).map(i => range(m).map(j => Phi.reduce((s, row) => s + row[i] * row[j], 0) + (i === j ? 1e-9 : 0)));
    const b = range(m).map(i => Phi.reduce((s, row, k) => s + row[i] * ys[k], 0));
    const beta = solve(A, b);
    return x => legendre(2 * x - 1, d).reduce((s, v, i) => s + v * beta[i], 0);
  }

  function txt(s, x, y, t, o = {}) { s.appendChild(SG.svg('text', Object.assign({ x, y, 'font-size': 12, fill: 'var(--ink)' }, o), t)); }
  function line(s, x1, y1, x2, y2, o = {}) { s.appendChild(SG.svg('line', Object.assign({ x1, y1, x2, y2, stroke: 'var(--grid)' }, o))); }

  /* ================================================================ VIZ 1: resampling visualiser */
  function vizResampling(el) {
    const n = 20; let strat = 'cv', k = 5, repeats = 5, ratio = 0.8, seed = 7;
    const info = SG.h('div', { class: 'note' });
    let inst = [];
    const recompute = () => { inst = instantiate(strat, n, { k, repeats, ratio }, SG.rng(seed)); };
    recompute();
    const F = SG.fig(el, (s, W, H) => {
      const rows = inst.length, narrow = W < 520;
      const left = narrow ? 38 : 64, right = narrow ? 44 : 92, top = 22, bottom = 34;
      const cw = (W - left - right) / n, ch = Math.max(3, Math.min(22, (H - top - bottom) / rows));
      for (let j = 0; j < n; j++) if (!narrow || j % 2 === 0) txt(s, left + (j + 0.5) * cw, 15, String(j + 1), { 'text-anchor': 'middle', 'font-size': narrow ? 10 : 11, fill: 'var(--muted)' });
      const testCount = new Array(n).fill(0);
      inst.forEach((it, r) => {
        const y = top + r * ch, cnt = new Array(n).fill(0);
        it.train.forEach(i => cnt[i]++); it.test.forEach(i => testCount[i]++);
        if (ch >= 9) txt(s, left - 4, y + ch * 0.72, narrow ? String(r + 1) : it.label, { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
        for (let j = 0; j < n; j++) {
          const isTest = it.test.includes(j);
          s.appendChild(SG.svg('rect', { x: left + j * cw + 0.5, y: y + 0.5, width: Math.max(1, cw - 1), height: Math.max(1, ch - 1), rx: 2,
            fill: isTest ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': isTest ? 0.9 : Math.min(1, 0.35 + 0.25 * cnt[j]) }));
          if (!isTest && cnt[j] > 1 && ch >= 11 && cw >= 11) txt(s, left + (j + 0.5) * cw, y + ch * 0.72, '×' + cnt[j], { 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--bg)' });
        }
        if (ch >= 9) txt(s, W - right + 4, y + ch * 0.72, narrow ? `${new Set(it.train).size}/${it.test.length}` : `uniq ${new Set(it.train).size} | test ${it.test.length}`, { 'font-size': 11, fill: 'var(--muted)' });
      });
      const yb = top + rows * ch + 14;
      txt(s, left - 4, yb + 4, narrow ? '#t' : '#test', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
      testCount.forEach((c, j) => txt(s, left + (j + 0.5) * cw, yb + 4, String(c), { 'text-anchor': 'middle', 'font-size': 11, fill: c === 0 ? 'var(--bad)' : 'var(--ink)' }));
      // info
      const avgTr = mean(inst.map(i => i.train.length)), avgU = mean(inst.map(i => new Set(i.train).size)), avgTe = mean(inst.map(i => i.test.length));
      const never = testCount.filter(c => c === 0).length;
      info.innerHTML = `<b>${inst.length}</b> iterations · avg training size <b>${SG.fmt(avgTr, 1)}</b> (unique: <b>${SG.fmt(avgU, 1)}</b>) · avg test size <b>${SG.fmt(avgTe, 1)}</b> · each observation tested on average <b>${SG.fmt(mean(testCount), 2)}</b>× · never tested: <b>${never}</b>` +
        (strat === 'bootstrap' ? ` · unique in-bag share ${SG.fmt(avgU / n * 100, 1)}% (theory 1−(1−1/20)<sup>20</sup> = 64.2%)` : '');
    }, { height: 440, label: 'resampling grid' });
    const ctl = SG.controls(
      SG.select({ label: 'Strategy', value: strat, options: [
        { value: 'holdout', label: 'rsmp("holdout")' }, { value: 'cv', label: 'rsmp("cv")' }, { value: 'loo', label: 'rsmp("loo")' },
        { value: 'repeated_cv', label: 'rsmp("repeated_cv")' }, { value: 'bootstrap', label: 'rsmp("bootstrap")' }, { value: 'subsampling', label: 'rsmp("subsampling")' }],
        onChange: v => { strat = v; recompute(); F.redraw(); } }),
      SG.slider({ label: 'folds k', min: 2, max: 20, value: k, onInput: v => { k = v; recompute(); F.redraw(); } }),
      SG.slider({ label: 'repeats', min: 1, max: 10, value: repeats, onInput: v => { repeats = v; recompute(); F.redraw(); } }),
      SG.slider({ label: 'ratio', min: 0.5, max: 0.95, step: 0.05, value: ratio, format: v => SG.fmt(v, 2), onInput: v => { ratio = v; recompute(); F.redraw(); } }),
      SG.button('Reshuffle (new seed)', () => { seed++; recompute(); F.redraw(); }, { kind: 'primary' })
    );
    el.appendChild(ctl); el.appendChild(info);
    el.appendChild(SG.h('p', { class: 'note', html: 'Blue-ish (c1) = training (in-bag), darker = drawn more often (×2, ×3 for bootstrap duplicates). Orange-ish (c2) = test (out-of-bag). <em>folds k</em> applies to cv/repeated_cv, <em>repeats</em> to repeated_cv/bootstrap/subsampling, <em>ratio</em> to holdout/subsampling.' }));
    return () => F.destroy();
  }

  /* ================================================================ VIZ 2: bootstrap probability */
  function vizBootProb(el) {
    let n = 10, seed = 3;
    const info = SG.h('div', { class: 'formula' });
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 36 : 50, R = 14, T = 14, B1 = H * 0.62;
      const NMAX = 100, x = SG.scale([1, NMAX], [L, W - R]), y = SG.scale([0, 1], [B1, T]);
      [0, 0.25, 0.5, 0.75, 1].forEach(v => { line(s, L, y(v), W - R, y(v)); txt(s, L - 4, y(v) + 4, String(v), { 'text-anchor': 'end', fill: 'var(--muted)', 'font-size': 11 }); });
      [1, 20, 40, 60, 80, 100].forEach(v => txt(s, x(v), B1 + 14, String(v), { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 11 }));
      line(s, L, y(Math.exp(-1)), W - R, y(Math.exp(-1)), { stroke: 'var(--c2)', 'stroke-dasharray': '5 4' });
      line(s, L, y(1 - Math.exp(-1)), W - R, y(1 - Math.exp(-1)), { stroke: 'var(--c1)', 'stroke-dasharray': '5 4' });
      txt(s, W - R - 2, y(Math.exp(-1)) - 4, '1/e ≈ 0.37 (OOB)', { 'text-anchor': 'end', fill: 'var(--c2)' });
      txt(s, W - R - 2, y(1 - Math.exp(-1)) + 14, '1 − 1/e ≈ 0.63 (in-bag)', { 'text-anchor': 'end', fill: 'var(--c1)' });
      let p1 = '', p2 = '';
      for (let m = 1; m <= NMAX; m++) { const q = Math.pow(1 - 1 / m, m); p1 += (m === 1 ? 'M' : 'L') + x(m) + ',' + y(q); p2 += (m === 1 ? 'M' : 'L') + x(m) + ',' + y(1 - q); }
      s.appendChild(SG.svg('path', { d: p1, fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2 }));
      s.appendChild(SG.svg('path', { d: p2, fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2 }));
      const q = Math.pow(1 - 1 / n, n);
      s.appendChild(SG.svg('circle', { cx: x(n), cy: y(q), r: 5, fill: 'var(--c2)' }));
      s.appendChild(SG.svg('circle', { cx: x(n), cy: y(1 - q), r: 5, fill: 'var(--c1)' }));
      txt(s, L, B1 + 28, 'n (data set size)', { fill: 'var(--muted)' });
      // one real bootstrap draw of size n
      const r = SG.rng(seed * 101 + n), cnt = new Array(n).fill(0);
      for (let i = 0; i < n; i++) cnt[Math.floor(r() * n)]++;
      const top2 = B1 + 40, cw = (W - L - R) / n, ch = Math.min(26, H - top2 - 6);
      cnt.forEach((c, j) => {
        s.appendChild(SG.svg('rect', { x: L + j * cw + 0.5, y: top2, width: Math.max(1, cw - 1), height: ch, rx: 2, fill: c ? 'var(--c1)' : 'var(--c2)', 'fill-opacity': c ? Math.min(1, 0.35 + 0.25 * c) : 0.9 }));
        if (cw >= 12) txt(s, L + (j + 0.5) * cw, top2 + ch * 0.68, c ? String(c) : '0', { 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--bg)' });
      });
      const oob = cnt.filter(c => c === 0).length;
      // Monte Carlo check
      const r2 = SG.rng(999 + n); let tot = 0; const B = 2000;
      for (let b = 0; b < B; b++) { const seen = new Uint8Array(n); for (let i = 0; i < n; i++) seen[Math.floor(r2() * n)] = 1; let z = 0; for (let i = 0; i < n; i++) if (!seen[i]) z++; tot += z / n; }
      info.innerHTML = `P(obs. i never drawn) = (1 − 1/n)<sup>n</sup> = (1 − 1/${n})<sup>${n}</sup> = <b>${SG.fmt(q)}</b> &nbsp;⇒&nbsp; P(in-bag) = 1 − ${SG.fmt(q)} = <b>${SG.fmt(1 - q)}</b><br>` +
        `Limit n→∞: 1/e ≈ 0.37, 1 − 1/e ≈ 0.63 · Monte-Carlo (2000 bootstrap samples): OOB share = <b>${SG.fmt(tot / B)}</b><br>` +
        `This one drawn sample (bottom strip): ${n - oob} unique in-bag, <b>${oob}</b> OOB (${SG.fmt(oob / n * 100, 1)}%).`;
    }, { height: 360, label: 'bootstrap probability' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'n', min: 1, max: 100, value: n, onInput: v => { n = v; F.redraw(); } }),
      SG.button('Draw another sample', () => { seed++; F.redraw(); })
    ));
    el.appendChild(info);
    return () => F.destroy();
  }

  /* ================================================================ VIZ 3: under/overfitting */
  function vizOverfit(el) {
    let deg = 3, seed = 11;
    const f = x => Math.sin(2 * Math.PI * x);
    let data;
    const gen = () => {
      const r = SG.rng(seed);
      const tr = range(15).map(() => { const x = r(); return [x, f(x) + 0.3 * SG.randn(r)]; });
      const te = range(300).map(() => { const x = r(); return [x, f(x) + 0.3 * SG.randn(r)]; });
      const curves = range(13).map(d => polyFit(tr.map(p => p[0]), tr.map(p => p[1]), d));
      const mse = (g, set) => mean(set.map(p => (p[1] - g(p[0])) ** 2));
      data = { tr, te, curves, trainE: curves.map(g => mse(g, tr)), testE: curves.map(g => mse(g, te)) };
    };
    gen();
    const comment = SG.h('div', { class: 'note' });
    const say = () => {
      const l = SG.lens(), te = data.testE, best = te.indexOf(Math.min(...te));
      const zone = deg < best ? 'under' : deg > best ? 'over' : 'sweet';
      const T = {
        plain: { under: 'Underfitting: too simple — both training and test error are high.', sweet: 'Sweet spot: test error is (near) minimal for this data.', over: 'Overfitting: training error keeps dropping, test error rises — the model memorises the noise.' },
        food: { under: 'Underfitting: the apprentice only knows "add salt" — every guest is lukewarm, even the ones in class.', sweet: 'Sweet spot: the recipe pleases new guests about as well as possible.', over: 'Overfitting: the apprentice memorised exactly what this one class of tasters liked — new guests hate it.' },
        football: { under: 'Underfitting: a playbook of one run play — it fails in practice AND on Sunday.', sweet: 'Sweet spot: the game plan generalises to opponents it has not seen on film.', over: 'Overfitting: a game plan tuned to beat exactly the scout team — it falls apart against every real opponent.' },
        moto: { under: 'Underfitting: one flat fuel map for every rpm — the bike runs rough on the dyno AND on the road.', sweet: 'Sweet spot: the engine map runs clean on tracks it was never tuned on.', over: 'Overfitting: a map tuned to one track on one cold morning — perfect there, it stutters and pings everywhere else.' }
      }[l] || { under: 'Underfitting: too simple — both training and test error are high.', sweet: 'Sweet spot: test error is (near) minimal for this data.', over: 'Overfitting: training error keeps dropping, test error rises.' };
      comment.innerHTML = `<b>degree ${deg}</b>: training MSE ${SG.fmt(data.trainE[deg])}, test MSE ${SG.fmt(data.testE[deg])} (best test degree: ${best}). ${T[zone]}`;
    };
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520;
      const pw = narrow ? W : W / 2, ph = narrow ? H / 2 : H;
      // panel 1: fit
      const L = 34, x1 = SG.scale([0, 1], [L, pw - 10]), y1 = SG.scale([-2.2, 2.2], [ph - 24, 12]);
      line(s, L, y1(0), pw - 10, y1(0));
      txt(s, L, ph - 6, 'x (15 training points)', { fill: 'var(--muted)', 'font-size': 11 });
      data.te.forEach(p => s.appendChild(SG.svg('circle', { cx: x1(p[0]), cy: y1(p[1]), r: 1.6, fill: 'var(--c2)', 'fill-opacity': 0.35 })));
      let pt = '', pf = '';
      for (let i = 0; i <= 200; i++) { const x = i / 200; pt += (i ? 'L' : 'M') + x1(x) + ',' + y1(f(x)); pf += (i ? 'L' : 'M') + x1(x) + ',' + y1(Math.max(-2.2, Math.min(2.2, data.curves[deg](x)))); }
      s.appendChild(SG.svg('path', { d: pt, fill: 'none', stroke: 'var(--muted)', 'stroke-dasharray': '4 4' }));
      s.appendChild(SG.svg('path', { d: pf, fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2.5 }));
      data.tr.forEach(p => s.appendChild(SG.svg('circle', { cx: x1(p[0]), cy: y1(p[1]), r: 4, fill: 'var(--c1)', stroke: 'var(--bg)' })));
      // panel 2: error curves (log scale)
      const ox = narrow ? 0 : pw, oy = narrow ? ph : 0, L2 = ox + 44;
      const lg = v => Math.log10(Math.max(v, 1e-4));
      const all = data.trainE.concat(data.testE).map(lg);
      const x2 = SG.scale([0, 12], [L2, ox + pw - 10]), y2 = SG.scale([Math.min(...all) - 0.1, Math.min(Math.max(...all), 2) + 0.1], [oy + ph - 28, oy + 14]);
      [-3, -2, -1, 0, 1, 2].forEach(e => { const yy = y2(e); if (yy > oy + 10 && yy < oy + ph - 26) { line(s, L2, yy, ox + pw - 10, yy); txt(s, L2 - 4, yy + 4, '1e' + e, { 'text-anchor': 'end', 'font-size': 10, fill: 'var(--muted)' }); } });
      range(13).forEach(d => { if (!narrow || d % 2 === 0) txt(s, x2(d), oy + ph - 14, String(d), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }); });
      txt(s, L2, oy + ph - 1, 'polynomial degree (model complexity →)', { 'font-size': 11, fill: 'var(--muted)' });
      s.appendChild(SG.svg('rect', { x: x2(deg) - 6, y: oy + 10, width: 12, height: ph - 38, fill: 'var(--accent)', 'fill-opacity': 0.15 }));
      [[data.trainE, 'var(--c1)', 'train'], [data.testE, 'var(--c2)', 'test']].forEach(([E, c, lab], k) => {
        let d = ''; E.forEach((v, i) => { const yy = Math.max(oy + 10, y2(Math.min(lg(v), 2.1))); d += (i ? 'L' : 'M') + x2(i) + ',' + yy; });
        s.appendChild(SG.svg('path', { d, fill: 'none', stroke: c, 'stroke-width': 2 }));
        E.forEach((v, i) => s.appendChild(SG.svg('circle', { cx: x2(i), cy: Math.max(oy + 10, y2(Math.min(lg(v), 2.1))), r: 3, fill: c })));
        // legend: bottom-left corner is always empty (errors are high at low degree; train error only falls to the right)
        const ly = oy + ph - 58 + 18 * k;
        s.appendChild(SG.svg('line', { x1: L2 + 8, y1: ly - 4, x2: L2 + 26, y2: ly - 4, stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }));
        txt(s, L2 + 32, ly, lab + ' MSE', { fill: 'var(--ink)', 'font-size': 12, 'text-anchor': 'start' });
      });
    }, { height: 380, label: 'under- vs overfitting' });
    say();
    const un = SG.onLens(say);
    el.appendChild(SG.controls(
      SG.slider({ label: 'degree', min: 0, max: 12, value: deg, onInput: v => { deg = v; say(); F.redraw(); } }),
      SG.button('New data set', () => { seed += 7; gen(); say(); F.redraw(); })
    ));
    el.appendChild(comment);
    return () => { un(); F.destroy(); };
  }

  /* ================================================================ VIZ 4: holdout variance vs 10-fold CV */
  function vizHoldoutVar(el) {
    let n = 80, ratio = 2 / 3, seed = 5;
    const info = SG.h('div', { class: 'note' });
    let res;
    const compute = () => {
      const r = SG.rng(seed);
      const gen = m => range(m).map(() => { const c = r() < 0.5 ? 1 : 0; return { x: [SG.randn(r) + 1.1 * c, SG.randn(r) + 1.1 * c], y: c }; });
      const D = gen(n), X = D.map(d => d.x), Y = D.map(d => d.y);
      const T = gen(1500);
      const all = range(n);
      const trueErr = mean(T.map(t => (knnPoint(X, Y, all, t.x, 5) !== t.y ? 1 : 0)));
      const hold = [], cv = [];
      for (let b = 0; b < 50; b++) {
        const it = instantiate('holdout', n, { ratio }, r)[0];
        hold.push(measure('ce', it.test.map(i => Y[i]), knnPredict(X, Y, it.train, it.test, 5)));
        const folds = instantiate('cv', n, { k: 10 }, r);
        cv.push(mean(folds.map(f => measure('ce', f.test.map(i => Y[i]), knnPredict(X, Y, f.train, f.test, 5)))));
      }
      res = { hold, cv, trueErr };
    };
    compute();
    const F = SG.fig(el, (s, W, H) => {
      const L = W < 520 ? 70 : 120, R = 16, x = SG.scale([0, 0.6], [L, W - R]);
      [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].forEach(v => { line(s, x(v), 10, x(v), H - 26); txt(s, x(v), H - 10, String(v), { 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 11 }); });
      line(s, x(res.trueErr), 10, x(res.trueErr), H - 26, { stroke: 'var(--good)', 'stroke-width': 2, 'stroke-dasharray': '6 3' });
      txt(s, x(res.trueErr) + 4, 22, `"true" error ≈ ${SG.fmt(res.trueErr)}`, { fill: 'var(--good)' });
      const rowsDef = [[res.hold, `holdout ${SG.fmt(ratio * 100, 0)}/${SG.fmt(100 - ratio * 100, 0)}`, 'var(--c2)'], [res.cv, '10-fold CV', 'var(--c1)']];
      const rr = SG.rng(77);
      rowsDef.forEach(([v, lab, c], k) => {
        const yc = 40 + (k + 0.5) * (H - 80) / 2, bh = Math.min(50, (H - 80) / 4);
        txt(s, L - 8, yc + 4, W < 520 ? (k ? '10-CV' : 'holdout') : lab, { 'text-anchor': 'end' });
        const q1 = quantile(v, 0.25), q2 = quantile(v, 0.5), q3 = quantile(v, 0.75);
        s.appendChild(SG.svg('rect', { x: x(q1), y: yc - bh / 2, width: Math.max(1, x(q3) - x(q1)), height: bh, fill: c, 'fill-opacity': 0.18, stroke: c }));
        line(s, x(q2), yc - bh / 2, x(q2), yc + bh / 2, { stroke: c, 'stroke-width': 2.5 });
        line(s, x(Math.min(...v)), yc, x(q1), yc, { stroke: c }); line(s, x(q3), yc, x(Math.max(...v)), yc, { stroke: c });
        v.forEach(e => s.appendChild(SG.svg('circle', { cx: x(e), cy: yc + (rr() - 0.5) * bh * 1.6, r: 3, fill: c, 'fill-opacity': 0.75 })));
      });
      txt(s, L, H - 26 + 0, '', {});
      info.innerHTML = `kNN (k = 5) on n = ${n} simulated 2-class observations, measure = classification error. 50 holdout estimates: mean ${SG.fmt(mean(res.hold))}, <b>SD ${SG.fmt(sd(res.hold))}</b>, range ${SG.fmt(Math.min(...res.hold), 2)}–${SG.fmt(Math.max(...res.hold), 2)}. 50 replications of 10-fold CV: mean ${SG.fmt(mean(res.cv))}, <b>SD ${SG.fmt(sd(res.cv))}</b>. "True" error = model trained on all n, evaluated on 1500 fresh points.`;
    }, { height: 280, label: 'holdout variance' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'n', min: 40, max: 200, step: 20, value: n, onInput: v => { n = v; compute(); F.redraw(); } }),
      SG.slider({ label: 'holdout ratio', min: 0.5, max: 0.9, step: 0.05, value: ratio, format: v => SG.fmt(v, 2), onInput: v => { ratio = v; compute(); F.redraw(); } }),
      SG.button('New data set', () => { seed += 3; compute(); F.redraw(); })
    ));
    el.appendChild(info);
    return () => F.destroy();
  }

  /* ================================================================ VIZ 5: benchmark boxplot */
  function vizBenchmark(el) {
    let strat = 'cv', k = 10, meas = 'ce', seed = 21;
    const table = SG.h('div');
    let res;
    const compute = () => {
      const r = SG.rng(seed), n = 200;
      const X = [], Y = [];
      for (let i = 0; i < n; i++) { const a = r() * 2 - 1, b = r() * 2 - 1; let c = a * a + b * b < 0.45 ? 1 : 0; if (r() < 0.08) c = 1 - c; X.push([a, b]); Y.push(c); }
      const inst = instantiate(strat, n, { k, repeats: 30, ratio: 0.8 }, r);
      const learners = {
        'classif.featureless': (tr, te) => { const m = majority(Y, tr); return te.map(() => m); },
        'classif.rpart': (tr, te) => { const t = fitTree(X, Y, tr, 0); return te.map(i => treePred(t, X[i])); },
        'classif.kknn': (tr, te) => knnPredict(X, Y, tr, te, 7)
      };
      res = Object.entries(learners).map(([id, fn]) => ({ id, scores: inst.map(it => measure(meas, it.test.map(i => Y[i]), fn(it.train, it.test))) }));
      res.iters = inst.length; res.prev = mean(Y);
    };
    compute();
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = 46, R = 10, T = 14, B = 34;
      const vals = res.flatMap(l => l.scores), lo = Math.max(0, Math.min(...vals) - 0.03), hi = Math.min(1, Math.max(...vals) + 0.03);
      const y = SG.scale([lo, hi], [H - B, T]);
      for (let v = Math.ceil(lo * 20) / 20; v <= hi; v += 0.05) { line(s, L, y(v), W - R, y(v)); txt(s, L - 4, y(v) + 4, SG.fmt(v, 2), { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' }); }
      const bw = (W - L - R) / 3, rr = SG.rng(5);
      res.forEach((l, i) => {
        const cx = L + (i + 0.5) * bw, c = SG.color(i + 1), v = l.scores, w = Math.min(70, bw * 0.45);
        const q1 = quantile(v, 0.25), q2 = quantile(v, 0.5), q3 = quantile(v, 0.75), iqr = q3 - q1;
        const wl = Math.min(...v.filter(e => e >= q1 - 1.5 * iqr)), wh = Math.max(...v.filter(e => e <= q3 + 1.5 * iqr));
        line(s, cx, y(wl), cx, y(q1), { stroke: c }); line(s, cx, y(q3), cx, y(wh), { stroke: c });
        s.appendChild(SG.svg('rect', { x: cx - w / 2, y: y(q3), width: w, height: Math.max(1, y(q1) - y(q3)), fill: c, 'fill-opacity': 0.2, stroke: c }));
        line(s, cx - w / 2, y(q2), cx + w / 2, y(q2), { stroke: c, 'stroke-width': 2.5 });
        v.forEach(e => s.appendChild(SG.svg('circle', { cx: cx + (rr() - 0.5) * w * 1.2, cy: y(e), r: 2.5, fill: c, 'fill-opacity': 0.6 })));
        const m = mean(v), my = y(m);
        s.appendChild(SG.svg('path', { d: `M${cx},${my - 6}L${cx + 6},${my}L${cx},${my + 6}L${cx - 6},${my}Z`, fill: 'var(--ink)' }));
        txt(s, cx, H - 16, narrow ? l.id.replace('classif.', '') : l.id, { 'text-anchor': 'middle', 'font-size': narrow ? 11 : 12 });
      });
      txt(s, L, H - 2, '◆ = aggregate (mean over iterations) — like bmr$aggregate()', { 'font-size': 11, fill: 'var(--muted)' });
      table.innerHTML = `<table><thead><tr><th>learner_id</th><th>resampling_id</th><th>iters</th><th>classif.${meas}</th><th>SD</th></tr></thead><tbody>` +
        res.map(l => `<tr><td>${l.id}</td><td>${strat}</td><td>${res.iters}</td><td>${SG.fmt(mean(l.scores))}</td><td>${SG.fmt(sd(l.scores))}</td></tr>`).join('') +
        `</tbody></table><p class="note">Simulated "circle" task (n = 200, ${SG.fmt(res.prev * 100, 0)}% positive class, 8% label noise). Learners are real JS re-implementations: featureless = majority class of the training set; rpart-like CART (Gini, maxdepth 5, minsplit 20, minbucket 7); kNN with k = 7 as a stand-in for kknn. Same instantiated folds for all learners (fair comparison). Numbers are illustrative, not mlr3 output.</p>`;
    }, { height: 330, label: 'benchmark boxplot' });
    el.appendChild(SG.controls(
      SG.select({ label: 'Resampling', value: strat, options: [{ value: 'cv', label: 'cv (k folds)' }, { value: 'bootstrap', label: 'bootstrap (30)' }, { value: 'subsampling', label: 'subsampling (30, 4/5)' }], onChange: v => { strat = v; compute(); F.redraw(); } }),
      SG.slider({ label: 'folds k', min: 3, max: 10, value: k, onInput: v => { k = v; compute(); F.redraw(); } }),
      SG.select({ label: 'Measure', value: meas, options: [{ value: 'ce', label: 'classif.ce' }, { value: 'acc', label: 'classif.acc' }, { value: 'bacc', label: 'classif.bacc' }], onChange: v => { meas = v; compute(); F.redraw(); } }),
      SG.button('Reshuffle', () => { seed += 5; compute(); F.redraw(); })
    ));
    el.appendChild(table);
    return () => F.destroy();
  }

  /* ================================================================ v3 chart helpers (D3 if loaded, plain-SVG fallback) */
  const d3ok = () => (typeof window !== 'undefined' && window.d3 && typeof window.d3.scaleLinear === 'function') ? window.d3 : null;
  function niceStep(raw) { const p = Math.pow(10, Math.floor(Math.log10(raw || 1))), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; }
  function lin(dom, ran) {
    const d3 = d3ok(); if (d3) return d3.scaleLinear().domain(dom).range(ran);
    const f = SG.scale(dom, ran);
    f.ticks = cnt => { const lo = Math.min(dom[0], dom[1]), hi = Math.max(dom[0], dom[1]), st = niceStep((hi - lo) / (cnt || 5)), out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + st * 1e-6; v += st) out.push(+v.toFixed(10)); return out; };
    return f;
  }
  function curve(pts) { const d3 = d3ok(); if (d3 && d3.line) return d3.line().curve(d3.curveMonotoneX)(pts); return pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(''); }
  function gridY(s, y, x0, x1, cnt, f) { y.ticks(cnt).forEach(v => { line(s, x0, y(v), x1, y(v)); txt(s, x0 - 5, y(v) + 4, f ? f(v) : SG.fmt(v, 2), { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' }); }); }
  function diamond(s, cx, cy, fill) { s.appendChild(SG.svg('path', { d: `M${cx},${cy - 6}L${cx + 6},${cy}L${cx},${cy + 6}L${cx - 6},${cy}Z`, fill })); }
  function twoClass(r, m) { const X = [], Y = []; for (let i = 0; i < m; i++) { const c = r() < 0.5 ? 1 : 0; X.push([SG.randn(r) + 1.1 * c, SG.randn(r) + 1.1 * c]); Y.push(c); } return { X, Y }; }
  /** 'circle' task: class 1 inside x1² + x2² < 0.45, 8 % label noise (same generator as the benchmark viz) */
  function circleData(r, m) { const X = [], Y = []; for (let i = 0; i < m; i++) { const a = r() * 2 - 1, b = r() * 2 - 1; let c = a * a + b * b < 0.45 ? 1 : 0; if (r() < 0.08) c = 1 - c; X.push([a, b]); Y.push(c); } return { X, Y }; }
  /** kNN vote for one point keeping only the k best distances (fast path for large test sets) */
  function knnFast(X, y, n, pt, k) {
    const bd = [], bc = [];
    for (let i = 0; i < n; i++) {
      const d = (X[i][0] - pt[0]) ** 2 + (X[i][1] - pt[1]) ** 2;
      if (bd.length < k) { bd.push(d); bc.push(y[i]); } else if (d < bd[k - 1]) { bd[k - 1] = d; bc[k - 1] = y[i]; } else continue;
      for (let j = bd.length - 1; j > 0 && bd[j - 1] > bd[j]; j--) { [bd[j - 1], bd[j]] = [bd[j], bd[j - 1]]; [bc[j - 1], bc[j]] = [bc[j], bc[j - 1]]; }
    }
    let v = 0; bc.forEach(c => { v += c; }); return v * 2 > bc.length ? 1 : 0;
  }
  function knnErr(D, T, k) { let w = 0; T.X.forEach((x, j) => { if (knnFast(D.X, D.Y, D.Y.length, x, k) !== T.Y[j]) w++; }); return w / T.Y.length; }

  /* ================================================================ VIZ 6 (v3): bias & variance of the CV estimate vs k */
  function vizFoldK(el) {
    const n = 40, R = 30, ks = [2, 3, 5, 10, 20, 40]; let seed = 13, res;
    const info = SG.h('div', { class: 'note' });
    const compute = () => {
      const r = SG.rng(seed), diffs = ks.map(() => []), trues = [];
      for (let d = 0; d < R; d++) {
        const D = circleData(r, n), te = knnErr(D, circleData(r, 1500), 5); trues.push(te);
        ks.forEach((k, ki) => {
          const folds = instantiate(k >= n ? 'loo' : 'cv', n, { k }, r);
          const est = mean(folds.map(f => measure('ce', f.test.map(i => D.Y[i]), knnPredict(D.X, D.Y, f.train, f.test, 5))));
          diffs[ki].push(est - te);
        });
      }
      res = { diffs, trueMean: mean(trues) };
    };
    compute();
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 42 : 56, Rm = 10, T = 26, B = 42;
      const m = Math.max(0.05, ...res.diffs.flat().map(Math.abs)) * 1.05;
      const y = lin([-m, m], [H - B, T]), bw = (W - L - Rm) / ks.length;
      gridY(s, y, L, W - Rm, narrow ? 4 : 6, v => (v > 0 ? '+' : '') + SG.fmt(v, 2));
      line(s, L, y(0), W - Rm, y(0), { stroke: 'var(--good)', 'stroke-width': 2, 'stroke-dasharray': '6 3' });
      txt(s, W - Rm - 2, T - 8, narrow ? 'dashed: unbiased' : 'dashed green line: estimate = true error (unbiased)', { 'text-anchor': 'end', fill: 'var(--good)', 'font-size': 11 });
      txt(s, L, T - 8, narrow ? 'CV est. − true' : 'CV estimate − true error', { fill: 'var(--muted)', 'font-size': 11 });
      const jr = SG.rng(3), means = [];
      ks.forEach((k, i) => {
        const cx = L + (i + 0.5) * bw, v = res.diffs[i], mu = mean(v), sdv = sd(v);
        v.forEach(e => s.appendChild(SG.svg('circle', { cx: cx + (jr() - 0.5) * Math.min(30, bw * 0.55), cy: y(e), r: 2.6, fill: 'var(--c1)', 'fill-opacity': 0.45 })));
        line(s, cx, y(mu - sdv), cx, y(mu + sdv), { stroke: 'var(--c2)', 'stroke-width': 3, 'stroke-linecap': 'round' });
        [mu - sdv, mu + sdv].forEach(t => line(s, cx - 7, y(t), cx + 7, y(t), { stroke: 'var(--c2)', 'stroke-width': 2 }));
        means.push([cx, y(mu)]);
        txt(s, cx, H - B + 16, k >= n ? 'LOO' : 'k=' + k, { 'text-anchor': 'middle', 'font-size': narrow ? 11 : 12 });
        txt(s, cx, H - B + 31, k + ' fits', { 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' });
      });
      s.appendChild(SG.svg('path', { d: curve(means), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
      means.forEach(([cx, cy]) => diamond(s, cx, cy, 'var(--ink)'));
      const rows = ks.map((k, i) => `<tr><td>${k >= n ? 'LOO (k = n = 40)' : 'k = ' + k}</td><td>${SG.fmt((k - 1) / k * n, 1)}</td><td>${(mean(res.diffs[i]) >= 0 ? '+' : '') + (Math.abs(mean(res.diffs[i])) >= 0.01 ? SG.fmt(mean(res.diffs[i])) : SG.sig(mean(res.diffs[i])))}</td><td>${SG.fmt(sd(res.diffs[i]))}</td></tr>`).join(''); // 2dp exception: bias column uses SG.sig — near-zero biases (+0.0014) would all read 0 at 2 dp
      info.innerHTML = `<table><thead><tr><th>folds</th><th>train size (k−1)/k·n</th><th>bias (◆)</th><th>SD (┃)</th></tr></thead><tbody>${rows}</tbody></table>` +
        `Simulation: ${R} data sets of n = ${n} (2-class "circle" task, 8 % label noise), learner 5-NN, measure classif.ce. "True" error = 5-NN trained on all ${n} rows, scored on 1 500 fresh points (mean ${SG.fmt(res.trueMean)}). Each dot = one CV estimate minus that data set's true error. Small k trains on far fewer rows than n ⇒ <b>pessimistic</b> (dots above the line); larger k pulls the bias toward 0 but costs k model fits.`;
    }, { height: 340, label: 'bias and variance of CV estimate vs number of folds' });
    el.appendChild(SG.controls(SG.button('New simulation (30 new data sets)', () => { seed += 11; compute(); F.redraw(); SG.sfx && SG.sfx.play('click'); }, { kind: 'primary' })));
    el.appendChild(info);
    return () => F.destroy();
  }

  /* ================================================================ VIZ 7 (v3): learning curve + where each strategy trains */
  function vizLearningCurve(el) {
    let N = 60, seed = 8, data;
    const sizes = [10, 15, 20, 30, 40, 60, 80, 100, 120, 160, 200, 240], REPS = 30;
    const info = SG.h('div', { class: 'note' });
    const compute = () => {
      const r = SG.rng(seed), T = circleData(r, 500);
      data = sizes.map(m => { const tr = [], te = []; for (let b = 0; b < REPS; b++) { const D = circleData(r, m); tr.push(mean(D.X.map((x, j) => (knnFast(D.X, D.Y, m, x, 5) !== D.Y[j] ? 1 : 0)))); te.push(knnErr(D, T, 5)); } return { m, tr: mean(tr), te: mean(te) }; });
    };
    const errAt = m => { for (let i = 1; i < data.length; i++) if (m <= data[i].m) { const a = data[i - 1], b = data[i], t = (m - a.m) / (b.m - a.m); return a.te + t * (b.te - a.te); } return data[data.length - 1].te; };
    compute();
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 40 : 52, Rm = 12, T = 18, B = 70;
      const hi = Math.max(...data.map(d => Math.max(d.te, d.tr))) + 0.03;
      const x = lin([0, 240], [L, W - Rm]), y = lin([0, hi], [H - B, T]);
      gridY(s, y, L, W - Rm, 5, v => SG.fmt(v, 2));
      x.ticks(narrow ? 4 : 8).forEach(v => txt(s, x(v), H - B + 15, String(v), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }));
      txt(s, W - Rm, H - B + 30, narrow ? 'training-set size' : 'training-set size (rows the model learns from)', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
      [['tr', 'var(--c1)', 'training (apparent) error'], ['te', 'var(--c2)', 'test (generalization) error']].forEach(([key, c, lab], k) => {
        s.appendChild(SG.svg('path', { d: curve(data.map(d => [x(d.m), y(d[key])])), fill: 'none', stroke: c, 'stroke-width': 2.5 }));
        data.forEach(d => s.appendChild(SG.svg('circle', { cx: x(d.m), cy: y(d[key]), r: 3, fill: c })));
        s.appendChild(SG.svg('line', { x1: W - Rm - (narrow ? 150 : 210), y1: T + 6 + 16 * k, x2: W - Rm - (narrow ? 134 : 194), y2: T + 6 + 16 * k, stroke: c, 'stroke-width': 3 }));
        txt(s, W - Rm - (narrow ? 130 : 190), T + 10 + 16 * k, narrow ? (k ? 'test error' : 'training error') : lab, { 'font-size': 11 });
      });
      const marks = [['holdout 2/3', 'HO', 2 / 3 * N], ['5-fold CV', '5CV', 0.8 * N], ['10-fold CV', '10CV', 0.9 * N], ['final model (all n)', 'final', N]];
      marks.forEach(([lab, short, m], i) => {
        const c = SG.color(i + 3), ey = errAt(m);
        line(s, x(m), y(0), x(m), y(ey), { stroke: c, 'stroke-width': 2, 'stroke-dasharray': '4 3' });
        s.appendChild(SG.svg('circle', { cx: x(m), cy: y(ey), r: 5.5, fill: c, stroke: 'var(--bg)', 'stroke-width': 1.5 }));
        txt(s, x(m), H - B + 44 + (i % 2) * 13, narrow ? short : lab, { 'text-anchor': i === 3 ? 'start' : 'middle', 'font-size': 11, fill: c });
      });
      const fin = errAt(N);
      info.innerHTML = `Data set size n = <b>${N}</b>. Expected test error of 5-NN when trained on: holdout 2/3 (${Math.round(2 / 3 * N)} rows) <b>${SG.fmt(errAt(2 / 3 * N))}</b> · 5-fold CV (${Math.round(0.8 * N)}) <b>${SG.fmt(errAt(0.8 * N))}</b> · 10-fold CV (${Math.round(0.9 * N)}) <b>${SG.fmt(errAt(0.9 * N))}</b> · LOO (${N - 1}) ≈ final model (${N}) <b>${SG.fmt(fin)}</b>. ` +
        `The gap to the final model is the <b>pessimistic bias</b> of the estimate ("the training set should not be much smaller than the original data set"). Curves: mean of ${REPS} simulated data sets per size ("circle" task, 8 % label noise), test error on 500 fresh points.`;
    }, { height: 340, label: 'learning curve' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'data set size n', min: 30, max: 240, step: 10, value: N, onInput: v => { N = v; F.redraw(); } }),
      SG.button('New simulation', () => { seed += 5; compute(); F.redraw(); })
    ));
    el.appendChild(info);
    return () => F.destroy();
  }

  /* ================================================================ VIZ 8 (v3): spread of per-fold scores ($score) vs $aggregate */
  function vizFoldScores(el) {
    const n = 150, D = twoClass(SG.rng(99), n), tq = { 3: 4.303, 5: 2.776, 10: 2.262 }, hist = [];
    let k = 5, seed = 31, scores = [];
    const table = SG.h('div');
    const compute = () => {
      const folds = instantiate('cv', n, { k }, SG.rng(seed));
      scores = folds.map(f => measure('ce', f.test.map(i => D.Y[i]), knnPredict(D.X, D.Y, f.train, f.test, 5)));
      hist.push({ k, agg: mean(scores) }); if (hist.length > 40) hist.shift();
    };
    compute();
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 40 : 52, HW = narrow ? 56 : 90, Rm = 8, T = 20, B = 34;
      const right = W - Rm - HW - 10, y = lin([0, 0.6], [H - B, T]);
      gridY(s, y, L, W - Rm, 6, v => SG.fmt(v, 1));
      const mu = mean(scores), sdv = sd(scores), half = tq[k] * sdv / Math.sqrt(k);
      s.appendChild(SG.svg('rect', { x: L, y: y(Math.min(0.6, mu + sdv)), width: right - L, height: Math.max(1, y(Math.max(0, mu - sdv)) - y(Math.min(0.6, mu + sdv))), fill: 'var(--c1)', 'fill-opacity': 0.12 }));
      s.appendChild(SG.svg('rect', { x: L, y: y(Math.min(0.6, mu + half)), width: right - L, height: Math.max(1, y(Math.max(0, mu - half)) - y(Math.min(0.6, mu + half))), fill: 'var(--c2)', 'fill-opacity': 0.22 }));
      line(s, L, y(mu), right, y(mu), { stroke: 'var(--ink)', 'stroke-width': 2.5 });
      txt(s, right - 2, y(mu) - 6, narrow ? 'mean' : '$aggregate() = mean', { 'text-anchor': 'end', 'font-size': 11 });
      const bw = (right - L) / k;
      scores.forEach((v, i) => {
        const cx = L + (i + 0.5) * bw;
        line(s, cx, y(mu), cx, y(v), { stroke: 'var(--c1)', 'stroke-width': 1.5 });
        s.appendChild(SG.svg('circle', { cx, cy: y(v), r: 6, fill: 'var(--c1)', stroke: 'var(--bg)', 'stroke-width': 1.5 }));
        if (!narrow || k <= 5 || i % 2 === 0) txt(s, cx, H - B + 16, (narrow ? '' : 'fold ') + (i + 1), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' });
      });
      // history strip of aggregates
      const hx = W - Rm - HW;
      s.appendChild(SG.svg('rect', { x: hx, y: T, width: HW, height: H - B - T, rx: 6, fill: 'var(--panel)', stroke: 'var(--grid)' }));
      txt(s, hx + HW / 2, T - 6, narrow ? 'agg. history' : 'history of $aggregate()', { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' });
      const jr = SG.rng(4);
      hist.forEach((h0, i) => s.appendChild(SG.svg('circle', { cx: hx + 8 + jr() * (HW - 16), cy: y(h0.agg), r: i === hist.length - 1 ? 5 : 3, fill: SG.color({ 3: 4, 5: 3, 10: 5 }[h0.k]), 'fill-opacity': i === hist.length - 1 ? 1 : 0.6 })));
      txt(s, L, H - 4, narrow ? 'band: ±1 SD / CI' : 'light band: mean ± 1 SD of fold scores · darker band: naive 95 % t-interval of the mean', { 'font-size': 11, fill: 'var(--muted)' });
      table.innerHTML = `<table><thead><tr><th>iteration</th>${scores.map((_, i) => `<th>${i + 1}</th>`).join('')}<th>$aggregate()</th></tr></thead><tbody><tr><td>classif.ce</td>${scores.map(v => `<td>${SG.fmt(v)}</td>`).join('')}<td><b>${SG.fmt(mu)}</b></td></tr></tbody></table>` +
        `<p class="note">5-NN on a simulated 2-class data set (n = ${n}), rsmp("cv", folds = ${k}). Fold SD = ${SG.fmt(sdv)}; naive 95 % interval mean ± t<sub>${k - 1}</sub>·SD/√k = [${SG.fmt(Math.max(0, mu - half))}, ${SG.fmt(mu + half)}]. Caution: the folds share training rows, so they are not independent — this interval is only a rough indication (not a slide formula). The right strip collects the aggregate of every reshuffle (colour = k): it moves too, which is why repeated CV averages over several fold assignments.</p>`;
    }, { height: 320, label: 'per-fold scores and aggregate' });
    el.appendChild(SG.controls(
      SG.select({ label: 'folds k', value: String(k), options: [{ value: '3', label: 'cv, folds = 3' }, { value: '5', label: 'cv, folds = 5' }, { value: '10', label: 'cv, folds = 10' }], onChange: v => { k = +v; compute(); F.redraw(); } }),
      SG.button('Reshuffle folds (new instance)', () => { seed += 1; compute(); F.redraw(); SG.sfx && SG.sfx.play('click'); }, { kind: 'primary' })
    ));
    el.appendChild(table);
    return () => F.destroy();
  }

  /* ================================================================ v3 lens visuals (SG.scene; minimal fallback if scenes.js is missing) */
  function kit() {
    if (SG.scene) return SG.scene;
    const Wd = { item: 'observation', items: 'observations', learner: 'learner', judge: 'judge', good: 'correct', bad: 'wrong', container: 'group', measure: 'metric', target: 'target', feature: 'feature' };
    return {
      world: () => 'plain', words: () => Wd, onWorld: cb => SG.onLens(cb),
      role(parent, role, o = {}) {
        const g = SG.svg('g', { transform: `translate(${o.x || 0},${o.y || 0})` }), z = o.size || 24;
        const fill = o.state === 'good' ? 'var(--good)' : o.state === 'bad' ? 'var(--bad)' : o.state === 'highlight' ? 'var(--accent)' : o.cls ? SG.color(o.cls) : 'var(--muted)';
        if (role === 'learner' || role === 'judge') g.appendChild(SG.svg('rect', { x: -z / 3, y: -z / 2, width: z * 2 / 3, height: z, rx: z / 3, fill: role === 'judge' ? 'var(--c2)' : 'var(--c1)' }));
        else g.appendChild(SG.svg('circle', { r: z * 0.4, fill, stroke: 'var(--bg)', 'stroke-width': 1.5 }));
        if (o.label) g.appendChild(SG.svg('text', { y: z * 0.5 + 12, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--ink)' }, o.label));
        parent.appendChild(g); return g;
      }
    };
  }
  function zone(s, x, y, w, h, c, title) {
    s.appendChild(SG.svg('rect', { x, y, width: Math.max(10, w), height: Math.max(10, h), rx: 12, fill: 'var(--panel)', stroke: c, 'stroke-width': 2, 'stroke-dasharray': '7 4' }));
    if (title) txt(s, x + 10, y + 16, title, { 'font-size': 12, fill: c, 'font-weight': 600 });
  }

  /* LENS 1: k-fold CV as rotating rounds (practice container ↔ test container, judged) */
  function vizSceneCV(el) {
    const SC = kit(), K = 4, PER = 3, N = K * PER;
    const perm = shuffle(range(N), SG.rng(5)), fold = new Array(N);
    perm.forEach((o, j) => { fold[o] = j % K; });
    const vr = SG.rng(17), verdict = range(N).map(() => vr() < 0.7);
    let round = 0; const seen = new Set([0]);
    const note = SG.h('div', { class: 'note' });
    const err = f => range(N).filter(i => fold[i] === f && !verdict[i]).length / PER;
    const F = SG.fig(el, (s, W, H) => {
      const w = SC.words(SC.world()), narrow = W < 520, split = Math.round(W * 0.6), top = 64, zH = H - top - 74;
      SC.role(s, 'learner', { x: 30, y: 30, size: 44 });
      txt(s, 58, 26, narrow ? `practice (train)` : `practice: the ${w.learner} trains on ${K - 1} groups`, { 'font-size': 12 });
      txt(s, 58, 42, narrow ? `${K - 1} groups` : `(${(K - 1) * PER} ${w.items})`, { 'font-size': 11, fill: 'var(--muted)' });
      SC.role(s, 'judge', { x: split + 30, y: 30, size: 44 });
      txt(s, split + 58, 26, narrow ? 'test' : `test: the ${w.judge} scores`, { 'font-size': 12 });
      txt(s, split + 58, 42, `group ${round + 1}`, { 'font-size': 11, fill: SG.color(round + 1) });
      zone(s, 8, top, split - 16, zH, 'var(--c1)', '');
      zone(s, split + 4, top, W - split - 12, zH, 'var(--c2)', '');
      const prac = range(N).filter(i => fold[i] !== round), test = range(N).filter(i => fold[i] === round);
      const cols = narrow ? 3 : 5, rows = Math.ceil(prac.length / cols), zw = split - 16;
      const sz = Math.max(18, Math.min(46, zw / cols * 0.8, zH / rows * 0.75));
      prac.forEach((i, j) => SC.role(s, 'item', { x: 8 + (j % cols + 0.5) * zw / cols, y: top + (Math.floor(j / cols) + 0.5) * zH / rows, size: sz, state: 'neutral', cls: fold[i] + 1 }));
      const tz = Math.max(18, Math.min(46, zH / PER * 0.75, (W - split - 12) * 0.6));
      test.forEach((i, j) => {
        const cx = split + 4 + (W - split - 12) / 2, cy = top + (j + 0.5) * zH / PER;
        SC.role(s, 'item', { x: cx, y: cy, size: tz, state: verdict[i] ? 'good' : 'bad', cls: fold[i] + 1 });
        txt(s, cx + tz * 0.55, cy + 4, verdict[i] ? '✓' : '✗', { 'font-size': 14, fill: verdict[i] ? 'var(--good)' : 'var(--bad)', 'font-weight': 700 });
      });
      // round score strip L^(1..K)
      const sy = H - 52, bw = (W - 16 - (narrow ? 70 : 150)) / K;
      range(K).forEach(f => {
        const x0 = 8 + f * bw, on = seen.has(f), cur = f === round;
        s.appendChild(SG.svg('rect', { x: x0 + 2, y: sy, width: bw - 4, height: 40, rx: 8, fill: on ? SG.color(f + 1) : 'var(--panel)', 'fill-opacity': on ? (cur ? 0.35 : 0.18) : 1, stroke: cur ? 'var(--ink)' : 'var(--grid)', 'stroke-width': cur ? 2 : 1 }));
        txt(s, x0 + bw / 2, sy + 16, `L(${f + 1})`, { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' });
        txt(s, x0 + bw / 2, sy + 33, on ? SG.fmt(err(f), 2) : '?', { 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600 });
      });
      const done = [...seen], avg = mean(done.map(err));
      txt(s, W - 10, sy + 16, narrow ? 'mean' : `mean of ${done.length} round${done.length > 1 ? 's' : ''}`, { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
      txt(s, W - 10, sy + 34, SG.fmt(avg), { 'text-anchor': 'end', 'font-size': 14, 'font-weight': 700, fill: seen.size === K ? 'var(--good)' : 'var(--ink)' });
      note.innerHTML = `Round <b>${round + 1}/${K}</b>: the ${w.learner} practises on groups ${range(K).filter(f => f !== round).map(f => f + 1).join(', ')} (${(K - 1) * PER} ${w.items}); the ${w.judge} scores group ${round + 1} — ${test.filter(i => !verdict[i]).length} of ${PER} ${w.bad} ⇒ L<sup>(${round + 1})</sup> = ${SG.fmt(err(round), 2)}. ` +
        (seen.size === K ? `<b>All ${K} rounds done: every ${w.item} was tested exactly once and practised on ${K - 1} times. CV estimate = (1/${K}) Σ L<sup>(i)</sup> = ${SG.fmt(avg)}.</b>` : `Press "Next round" — the test group rotates; colours show the fixed group membership.`);
    }, { height: 380, label: 'k-fold cross-validation rounds' });
    el.appendChild(SG.controls(
      SG.button('Next round ▶', () => { round = (round + 1) % K; seen.add(round); F.redraw(); SG.sfx && SG.sfx.play('next'); }, { kind: 'primary' }),
      SG.button('Reset', () => { round = 0; seen.clear(); seen.add(0); F.redraw(); })
    ));
    el.appendChild(note);
    const un = SC.onWorld(() => F.redraw());
    return () => { un(); F.destroy(); };
  }

  /* LENS 2: bootstrap = drawing with replacement; duplicates stacked, OOB set aside */
  function vizSceneBoot(el) {
    const SC = kit(), n = 8; let seed = 1, bag = [], draws = 0, oobSum = 0;
    const note = SG.h('div', { class: 'note' });
    const draw = () => { const r = SG.rng(seed * 7919 + 3); bag = range(n).map(() => Math.floor(r() * n)); draws++; oobSum += range(n).filter(i => !bag.includes(i)).length / n; };
    draw();
    const F = SG.fig(el, (s, W, H) => {
      const w = SC.words(SC.world()), narrow = W < 520, cw = (W - 24) / n, sz = Math.max(16, Math.min(40, cw * 0.78));
      const cnt = range(n).map(i => bag.filter(b => b === i).length);
      txt(s, 12, 16, narrow ? `the ${n} original ${w.items}` : `the ${n} original ${w.items} (each drawn with prob. 1/${n} per draw, put back after every draw)`, { 'font-size': 12, fill: 'var(--muted)' });
      range(n).forEach(i => { SC.role(s, 'item', { x: 12 + (i + 0.5) * cw, y: 22 + sz / 2, size: sz * 0.8, state: 'neutral', cls: (i % 6) + 1 }); txt(s, 12 + (i + 0.5) * cw, 30 + sz + 6, '#' + (i + 1), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }); });
      const bTop = 54 + sz, bH = Math.max(90, H - bTop - sz - 64);
      zone(s, 6, bTop, W - 12, bH, 'var(--c1)', narrow ? `in-bag: ${n} draws` : `in-bag = training set: ${n} draws WITH replacement (duplicates stacked)`);
      const step = Math.min(sz * 0.55, (bH - sz - 24) / 3);
      range(n).forEach(i => { for (let j = 0; j < cnt[i]; j++) SC.role(s, 'item', { x: 12 + (i + 0.5) * cw, y: bTop + bH - sz / 2 - 6 - j * step, size: sz, state: 'neutral', cls: (i % 6) + 1 }); if (cnt[i] > 1) txt(s, 12 + (i + 0.5) * cw, bTop + 34, '×' + cnt[i], { 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700 }); });
      const oTop = bTop + bH + 8, oH = H - oTop - 4;
      zone(s, 6, oTop, W - 12, oH, 'var(--c2)', narrow ? 'OOB = test' : `out-of-bag (never drawn) = test set, scored by the ${w.judge}`);
      range(n).forEach(i => { if (!cnt[i]) SC.role(s, 'item', { x: 12 + (i + 0.5) * cw, y: oTop + oH / 2 + 8, size: Math.min(sz, oH - 22), state: 'highlight', cls: (i % 6) + 1 }); });
      const oob = cnt.filter(c => c === 0).length, theo = Math.pow(1 - 1 / n, n);
      note.innerHTML = `Draw #${draws}: ${n} rows in-bag, but only <b>${n - oob}</b> unique ${w.items}; <b>${oob}</b> ${w.items} (${SG.fmt(oob / n * 100, 1)} %) are out-of-bag. ` +
        `Average OOB share over your ${draws} draw${draws > 1 ? 's' : ''}: <b>${SG.fmt(oobSum / draws * 100, 1)} %</b> — theory (1 − 1/${n})<sup>${n}</sup> = ${SG.fmt(theo * 100, 1)} %, and → 1/e ≈ 36.8 % for large n.`;
    }, { height: 360, label: 'bootstrap drawing with replacement' });
    el.appendChild(SG.controls(
      SG.button('Draw a new bootstrap sample', () => { seed++; draw(); F.redraw(); SG.sfx && SG.sfx.play('flip'); }, { kind: 'primary' }),
      SG.button('Draw 50 more', () => { for (let b = 0; b < 50; b++) { seed++; draw(); } F.redraw(); })
    ));
    el.appendChild(note);
    const un = SC.onWorld(() => F.redraw());
    return () => { un(); F.destroy(); };
  }

  /* LENS 3: overfitting = memoriser (1-NN) aces practice items, fails new ones */
  function vizSceneOverfit(el) {
    const SC = kit(), M = 10; let mode = 'memo', seed = 2, D;
    const note = SG.h('div', { class: 'note' });
    const r0 = SG.rng(123);
    const pts = (r, m) => range(m).map(() => { const x = r(); let c = x > 0.5 ? 1 : 0; if (r() < 0.2) c = 1 - c; return { x, c }; }).sort((a, b) => a.x - b.x);
    const knn1d = (tr, x, k) => { const d = tr.map(t => [Math.abs(t.x - x), t.c]).sort((a, b) => a[0] - b[0]); let v = 0; for (let j = 0; j < k; j++) v += d[j][1]; return v * 2 > k ? 1 : 0; };
    const kOf = m => (m === 'memo' ? 1 : 5);
    // averages over 300 simulated data sets (honest numbers for the caption)
    const avg = { memo: [0, 0], gen: [0, 0] };
    for (let b = 0; b < 300; b++) { const tr = pts(r0, M), te = pts(r0, 60); ['memo', 'gen'].forEach(m => { avg[m][0] += mean(tr.map(p => (knn1d(tr, p.x, kOf(m)) === p.c ? 1 : 0))) / 300; avg[m][1] += mean(te.map(p => (knn1d(tr, p.x, kOf(m)) === p.c ? 1 : 0))) / 300; }); }
    const gen = () => { const r = SG.rng(seed * 101 + 7); D = { tr: pts(r, M), te: pts(r, M) }; };
    gen();
    const F = SG.fig(el, (s, W, H) => {
      const w = SC.words(SC.world()), narrow = W < 520, L = narrow ? 58 : 120, cw = (W - L - 8) / M, sz = Math.max(16, Math.min(40, cw * 0.8));
      const k = kOf(mode), rowY = [H * 0.3, H * 0.72];
      SC.role(s, 'learner', { x: L / 2, y: H * 0.5, size: narrow ? 40 : 56, state: mode === 'memo' ? 'bad' : 'good' });
      txt(s, L / 2, H * 0.5 + (narrow ? 36 : 46), mode === 'memo' ? (narrow ? '1-NN' : 'memoriser (1-NN)') : (narrow ? '5-NN' : 'generaliser (5-NN)'), { 'text-anchor': 'middle', 'font-size': 11 });
      [[D.tr, true, `practice ${w.items} (seen in training)`], [D.te, false, `new ${w.items} (never seen)`]].forEach(([set, isTr, lab], row) => {
        const y0 = rowY[row]; let ok = 0;
        zone(s, L - 4, y0 - sz / 2 - 26, W - L, sz + 40, row ? 'var(--c2)' : 'var(--c1)', '');
        set.forEach((p, j) => { const good = knn1d(D.tr, p.x, k) === p.c; if (good) ok++; SC.role(s, 'item', { x: L + (j + 0.5) * cw, y: y0 + 4, size: sz, state: good ? 'good' : 'bad', cls: p.c + 1 }); });
        txt(s, L + 6, y0 - sz / 2 - 10, (narrow ? (row ? 'new' : 'practice') : lab) + `: ${ok}/${M} ${w.good}`, { 'font-size': 12, 'font-weight': 600, fill: ok >= 8 ? 'var(--good)' : ok <= 6 ? 'var(--bad)' : 'var(--ink)' });
      });
      const a = avg[mode];
      note.innerHTML = `${mode === 'memo' ? `The memoriser (1-NN) simply looks up the stored ${w.item}: on practice ${w.items} it is <b>always</b> right (apparent error 0) — that score is worthless.` : `The generaliser (5-NN) asks 5 similar ${w.items}: it gets a few practice ${w.items} "wrong" (it refuses to memorise label noise) but holds up better on new ones.`} ` +
        `Average over 300 simulated data sets (10 practice ${w.items}, 20 % label noise): practice accuracy <b>${SG.fmt(a[0] * 100, 0)} %</b>, new-${w.item} accuracy <b>${SG.fmt(a[1] * 100, 0)} %</b>. Only the second number estimates the generalization error.`;
    }, { height: 330, label: 'memorising vs generalising' });
    el.appendChild(SG.controls(
      SG.select({ label: 'Learner', value: mode, options: [{ value: 'memo', label: 'memoriser (1-NN)' }, { value: 'gen', label: 'generaliser (5-NN)' }], onChange: v => { mode = v; F.redraw(); SG.sfx && SG.sfx.play('toggle'); } }),
      SG.button('New practice + new items', () => { seed++; gen(); F.redraw(); })
    ));
    el.appendChild(note);
    const un = SC.onWorld(() => F.redraw());
    return () => { un(); F.destroy(); };
  }

  /* ================================================================ v4 quiz figures (figure(el, SG) on quiz questions / checks) */
  // Fixed, deterministic instances so the drawn picture always matches the stored answer.
  const Q_CV4 = instantiate('cv', 12, { k: 4 }, SG.rng(41));
  const Q_SUB = instantiate('subsampling', 12, { repeats: 4, ratio: 2 / 3 }, SG.rng(23));
  const Q_HO3 = [1, 2, 3].map(sd => instantiate('holdout', 12, { ratio: 2 / 3 }, SG.rng(sd * 17))[0]);
  const Q_CV5 = instantiate('cv', 10, { k: 5 }, SG.rng(9));
  const Q_BOOT = [3, 7, 1, 7, 10, 4, 3, 9, 1, 6];   // one bootstrap sample of n = 10 → OOB = #2, #5, #8

  /** Generic split grid: columns = observations, rows = iterations; no strategy name is shown. */
  function qSplits(el, inst, n, o = {}) {
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, rows = inst.length, left = narrow ? 30 : 64, right = 10, top = 24, bottom = 34;
      const cw = (W - left - right) / n, ch = Math.max(8, Math.min(30, (H - top - bottom) / rows));
      for (let j = 0; j < n; j++) txt(s, left + (j + 0.5) * cw, 15, String(j + 1), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' });
      inst.forEach((it, r) => {
        const y = top + r * ch, cnt = new Array(n).fill(0);
        it.train.forEach(i => { cnt[i]++; });
        txt(s, left - 5, y + ch * 0.65, narrow ? String(r + 1) : (o.rowLabel || 'iter') + ' ' + (r + 1), { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
        for (let j = 0; j < n; j++) {
          const isTest = it.test.includes(j);
          s.appendChild(SG.svg('rect', { x: left + j * cw + 1, y: y + 1, width: Math.max(1, cw - 2), height: Math.max(1, ch - 2), rx: 3,
            fill: isTest ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': isTest ? 0.9 : 0.45 }));
          if (cnt[j] > 1 && cw >= 14) txt(s, left + (j + 0.5) * cw, y + ch * 0.68, '×' + cnt[j], { 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--ink)' });
        }
      });
      const ly = top + rows * ch + 16;
      [['var(--c1)', 0.45, 'training rows'], ['var(--c2)', 0.9, 'test rows']].forEach(([c, op, lab], k) => {
        const lx = left + k * (narrow ? 110 : 140);
        s.appendChild(SG.svg('rect', { x: lx, y: ly - 10, width: 14, height: 12, rx: 3, fill: c, 'fill-opacity': op }));
        txt(s, lx + 20, ly, lab, { 'font-size': 12 });
      });
    }, { height: o.height || 230, label: o.label || 'train/test splits per iteration' });
    return () => F.destroy();
  }

  /** One bootstrap sample drawn in order (lens items on top, drawn numbers below). Does not mark OOB items. */
  function qBoot(el) {
    const SC = kit(), n = 10;
    const F = SG.fig(el, (s, W, H) => {
      const w = SC.words(SC.world()), narrow = W < 520, cw = (W - 16) / n, sz = Math.max(16, Math.min(38, cw * 0.75));
      txt(s, 8, 15, narrow ? `the ${n} original ${w.items}` : `the ${n} original ${w.items} of the data set`, { 'font-size': 12, fill: 'var(--muted)' });
      range(n).forEach(i => {
        const cx = 8 + (i + 0.5) * cw;
        SC.role(s, 'item', { x: cx, y: 24 + sz / 2, size: sz * 0.85, state: 'neutral', cls: (i % 6) + 1 });
        txt(s, cx, 24 + sz + 12, '#' + (i + 1), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' });
      });
      const y0 = 24 + sz + 38;
      txt(s, 8, y0, narrow ? '10 draws, with replacement:' : 'one bootstrap sample: 10 draws with replacement, in drawing order', { 'font-size': 12 });
      Q_BOOT.forEach((v, j) => {
        const cx = 8 + (j + 0.5) * cw, c = SG.color(((v - 1) % 6) + 1);
        s.appendChild(SG.svg('rect', { x: cx - cw * 0.4, y: y0 + 10, width: cw * 0.8, height: 28, rx: 8, fill: c, 'fill-opacity': 0.25, stroke: c }));
        txt(s, cx, y0 + 29, '#' + v, { 'text-anchor': 'middle', 'font-size': narrow ? 11 : 13, 'font-weight': 600 });
        if (!narrow) txt(s, cx, y0 + 54, 'draw ' + (j + 1), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' });
      });
    }, { height: 220, label: 'one bootstrap sample' });
    const un = SC.onWorld(() => F.redraw());
    return () => { un(); F.destroy(); };
  }

  /** Learning curve with two marked training sizes (A = 40 rows, B = 54 rows) and the final model (60 rows). */
  function qLearn(el) {
    const err = m => 0.12 + 4.5 / (m + 5);
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 40 : 52, R = 14, T = 16, B = 40;
      const x = lin([0, 62], [L, W - R]), y = lin([0.15, 0.5], [H - B, T]);
      gridY(s, y, L, W - R, 5, v => SG.fmt(v, 2));
      [0, 10, 20, 30, 40, 50, 60].forEach(v => { if (!narrow || v % 20 === 0) txt(s, x(v), H - B + 15, String(v), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }); });
      txt(s, W - R, H - 6, narrow ? 'training rows' : 'number of training rows the model learns from', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
      txt(s, W - R, T + 10, 'expected test error', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
      const pts = []; for (let m = 8; m <= 60; m += 1) pts.push([x(m), y(err(m))]);
      s.appendChild(SG.svg('path', { d: curve(pts), fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2.5 }));
      line(s, L, y(err(60)), W - R, y(err(60)), { stroke: 'var(--good)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
      txt(s, x(60) - 4, y(err(60)) + 16, narrow ? 'all 60' : 'final model (all 60 rows)', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--good)' });
      [['A', 40, 3], ['B', 54, 4]].forEach(([lab, m, c]) => {
        line(s, x(m), y(0.15), x(m), y(err(m)), { stroke: SG.color(c), 'stroke-width': 2, 'stroke-dasharray': '4 3' });
        s.appendChild(SG.svg('circle', { cx: x(m), cy: y(err(m)), r: 6, fill: SG.color(c), stroke: 'var(--bg)', 'stroke-width': 1.5 }));
        txt(s, x(m), y(err(m)) - 12, lab, { 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: SG.color(c) });
      });
    }, { height: 280, label: 'learning curve with two marked training sizes' });
    return () => F.destroy();
  }

  /** Boxplots of 10 per-fold classif.ce values for three anonymous learners. */
  const Q_BOX = {
    'learner A': [0.24, 0.31, 0.36, 0.28, 0.22, 0.39, 0.33, 0.27, 0.3, 0.35],
    'learner B': [0.2, 0.23, 0.18, 0.25, 0.21, 0.27, 0.19, 0.22, 0.24, 0.17],
    'learner C': [0.26, 0.27, 0.25, 0.26, 0.28, 0.27, 0.26, 0.25, 0.27, 0.26]
  };
  function qBox(el) {
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = 46, R = 10, T = 14, B = 30;
      const y = lin([0.15, 0.42], [H - B, T]), names = Object.keys(Q_BOX), bw = (W - L - R) / names.length, jr = SG.rng(5);
      gridY(s, y, L, W - R, 5, v => SG.fmt(v, 2));
      txt(s, L + 4, T + 2, narrow ? 'classif.ce per fold' : 'classif.ce per fold (10-fold CV, identical folds)', { 'font-size': 11, fill: 'var(--muted)' });
      names.forEach((nm, i) => {
        const v = Q_BOX[nm], cx = L + (i + 0.5) * bw, c = SG.color(i + 1), w = Math.min(70, bw * 0.45);
        const q1 = quantile(v, 0.25), q2 = quantile(v, 0.5), q3 = quantile(v, 0.75);
        line(s, cx, y(Math.min(...v)), cx, y(q1), { stroke: c }); line(s, cx, y(q3), cx, y(Math.max(...v)), { stroke: c });
        s.appendChild(SG.svg('rect', { x: cx - w / 2, y: y(q3), width: w, height: Math.max(1, y(q1) - y(q3)), fill: c, 'fill-opacity': 0.2, stroke: c }));
        line(s, cx - w / 2, y(q2), cx + w / 2, y(q2), { stroke: c, 'stroke-width': 2.5 });
        v.forEach(e => s.appendChild(SG.svg('circle', { cx: cx + (jr() - 0.5) * w * 1.1, cy: y(e), r: 2.8, fill: c, 'fill-opacity': 0.7 })));
        txt(s, cx, H - 10, nm, { 'text-anchor': 'middle', 'font-size': 12 });
      });
    }, { height: 280, label: 'boxplots of per-fold scores of three learners' });
    return () => F.destroy();
  }

  /** Train/test error vs kNN's k (15 → 1, i.e. complexity grows to the right) with markers 1–3; no zone labels. */
  function qOverfit(el) {
    const tr = k => 0.3 * Math.pow((k - 1) / 14, 1.3);
    const te = k => { const c = 15 - k; return 0.2 + (c < 11 ? 0.0012 : 0.012) * (c - 11) * (c - 11); };
    const F = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 40 : 50, R = 12, T = 16, B = 40;
      const x = lin([15, 1], [L, W - R]), y = lin([0, 0.4], [H - B, T]);
      gridY(s, y, L, W - R, 4, v => SG.fmt(v, 2));
      [15, 13, 11, 9, 7, 5, 3, 1].forEach(k => { if (!narrow || k % 4 === 3 || k === 1) txt(s, x(k), H - B + 15, String(k), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }); });
      txt(s, W - R, H - 6, narrow ? 'k of kNN (15 → 1)' : 'k of kNN (from 15 down to 1)', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--muted)' });
      [['test data', te, 'var(--c2)'], ['training data', tr, 'var(--c1)']].forEach(([lab, f, c], i) => {
        const pts = []; for (let k = 15; k >= 1; k -= 0.25) pts.push([x(k), y(f(k))]);
        s.appendChild(SG.svg('path', { d: curve(pts), fill: 'none', stroke: c, 'stroke-width': 2.5 }));
        s.appendChild(SG.svg('line', { x1: L + 10, y1: H - B - 36 + 16 * i, x2: L + 28, y2: H - B - 36 + 16 * i, stroke: c, 'stroke-width': 3 }));
        txt(s, L + 34, H - B - 32 + 16 * i, lab, { 'font-size': 11 });
      });
      [[13, '1'], [4, '2'], [1, '3']].forEach(([k, lab]) => {
        line(s, x(k), T + 36, x(k), H - B, { stroke: 'var(--ink)', 'stroke-dasharray': '3 4' });
        s.appendChild(SG.svg('circle', { cx: x(k) - (k === 1 ? 12 : 0), cy: T + 44, r: 10, fill: 'var(--panel)', stroke: 'var(--ink)' }));
        txt(s, x(k) - (k === 1 ? 12 : 0), T + 48, lab, { 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700 });
      });
    }, { height: 280, label: 'training and test error versus k of kNN' });
    return () => F.destroy();
  }

  /* ================================================================ MODULE */
  SG.registerModule({
    id: 'performance',
    order: 5,
    title: 'Performance Assessment & Resampling',
    short: 'Resampling',
    lecture: 'MDA_06 · Tutorial 05&06 (Ex. 1–2)',
    summary: 'Training error lies, so estimate generalization error by resampling (holdout, CV, LOO, bootstrap, subsampling) and benchmark learners fairly in mlr3.',
    goals: [
      'Explain why apparent error is optimistic and what generalization error is.',
      'Read under- vs overfitting from a train/test error curve.',
      'Compare holdout, k-fold CV, LOO, repeated CV, bootstrap, subsampling: sizes, counts, pros/cons.',
      'Derive the 63.2 % bootstrap rule from (1 − 1/n)ⁿ → 1/e.',
      'Run resample()/benchmark() with a featureless baseline; refit final model on all data.'
    ],
    bigIdea: {
      plain: 'Never grade a model on its training data: repeatedly hide part, train on the rest, test on the hidden part, and average.',
      food: 'No apprentice grades their own dish: guests who did not watch the cooking taste it in rotation, and the average verdict counts.',
      football: 'Judge a QB on games he was not coached on, not practice completion %: rotate film and test games, then average.',
      moto: 'Never judge an engine map on the dyno run it was tuned on: rotate tuning and timing track days, then average the misses.'
    },
    sections: [
      {
        id: 'surrogate',
        title: 'Surrogate models for real-world problems',
        tldr: 'A surrogate is a cheap approximation of an expensive real problem, so validate its reliability and accuracy systematically.',
        check: { type: 'tf', q: 'Because a surrogate model is cheap to query, its optimum can be trusted as the optimum of the real problem.', answer: false, explain: 'A surrogate only approximates the real problem: it can be biased, uncertain or point to an incorrect optimum. That is why it must be validated.' },
        html: `<p>Real-world problems are often <b>very complex</b> and <b>expensive to evaluate</b> (a crash simulation, a field experiment, a traffic-flow simulation). So we fit a <b>surrogate</b> (= <b>meta-model</b>), e.g. a classification or regression model, that is cheap to query.</p>
<p>But a surrogate can only <b>approximate</b> the original problem. Possible side effects:</p>
<ul><li><b>bias</b> (systematically wrong predictions),</li><li><b>large confidence intervals</b> (uncertain predictions),</li><li>an <b>incorrect optimum</b> (if we optimise on the surrogate, we may optimise the wrong thing).</li></ul>
<p>Therefore: <b>validate the model's reliability and accuracy systematically</b>.</p>
<p>Reference on the slide: Bischl, Mersmann, Trautmann &amp; Weihs (2012), <em>Resampling Methods for Meta-Model Validation with Recommendations for Evolutionary Computation</em>, Evolutionary Computation 20(2).</p>
<div class="note">🏰 <b>Dresden aside:</b> Testing on your training data is like letting the Exzellenzuniversität grade its own application. Use a held-out test set.</div>`,
        food: `<p>Real problem = Saturday's full dining room; <b>surrogate</b> = the apprentice's cheap <b>recipe card</b> predicting guest ratings. It can be biased (always too salty), uncertain, or name the wrong "best dish", so the school validates the card first.</p>`,
        football: `<p>Real problem = only 17 expensive <b>Sunday games</b>; <b>surrogate</b> = the analytics model predicting yards per play call. It can be biased (overrates deep shots), uncertain, or pick the wrong "optimal" 4th-down call, so the front office validates it before game day.</p>`,
        moto: `<p>Real problem = a costly <b>race weekend</b>; <b>surrogate</b> = the workshop's <b>dyno model</b> predicting lap times. It can be <b>biased</b> (reads 5 hp high), <b>uncertain</b> (±1 s) or crown an <b>incorrect optimum</b>, so check it against real laps.</p>`,
        keyPoints: ['Surrogate = meta-model, e.g. a classification or regression model.', 'Side effects: bias, large confidence intervals, incorrect optimum.']
      },
      {
        id: 'error-rates',
        title: 'True error rate vs. empirical error rate',
        tldr: 'The true error rate is unknown; the empirical error rate estimates it and converges to it as n → ∞.',
        check: { type: 'mc', q: 'What happens to the empirical error rate as the number of observations n → ∞?', options: ['It converges to the true error rate', 'It converges to 0', 'It always exceeds the true error rate', 'It becomes meaningless'], answer: 0, explain: 'The empirical error rate (1/n) Σ error(obs i) is an estimate of the true error rate and converges to it for n → ∞.' },
        html: `<p>We actually want a model's <b>true error rate</b> — its error on the whole (infinite) population. It is <b>usually unknown</b>. Ideally the training data perfectly represents the underlying distribution of all data.</p>
<p>The <b>empirical error rate</b> is the average error per observation on the data we have:</p>
<div class="formula" data-label="Empirical error rate" data-tex="\\text{empirical error rate} = \\frac{1}{n}\\sum_{i=1}^{n} \\text{error}(\\text{observation } i)">empirical error rate = (1/n) · Σ<sub>i=1</sub><sup>n</sup> error(observation i)</div>
<p>For large data sets (<b>n → ∞</b>) we assume: <b>empirical error rate → true error rate</b>.</p>
<div class="formula" data-label="Large-sample assumption" data-tex="\\text{empirical error rate} \\;\\xrightarrow{\\;n \\to \\infty\\;}\\; \\text{true error rate}">empirical error rate → true error rate (n → ∞)</div>
<p> The central question: <em>how can we estimate a model's error in a reasonable way?</em></p>`,
        food: `<p><b>True error rate</b> = how much every possible guest, ever, would dislike the dish (unknowable); <b>empirical error rate</b> = the complaint share among guests actually served. Two complaints from three guests say little; 200 from 1 000 say a lot (n → ∞).</p>`,
        football: `<p><b>True error rate</b> = a QB's interception rate over infinitely many games; <b>empirical error rate</b> = INTs per attempt in the games actually played. Over a long career (n → ∞) it converges to the true rate; after one game it is noise.</p>`,
        moto: `<p><b>True error rate</b> = the map's lap-time miss over every lap ever ridden (unknowable); <b>empirical error rate</b> = the average miss over the laps in your data logger. Ten laps are noisy; thousands across a season (n → ∞) settle on the true value.</p>`,
        keyPoints: ['Empirical error rate = (1/n) Σ error(obs i).', 'Ideal: training data perfectly represents the underlying distribution.']
      },
      {
        id: 'notation',
        title: 'Notation & fitness function vs. surrogate model',
        tldr: 'f is the true, unknown fitness function; the surrogate f̂ approximates it, and a loss L(y_i, ŷ_i) measures the miss.',
        check: { type: 'mc', q: 'In this notation, what is f̂?', options: ['The true (unknown) fitness function', 'The surrogate model approximating f', 'The loss function', 'The test set'], answer: 1, explain: 'f is the unknown true function; f̂ is the fitted surrogate that approximates it.' },
        html: `<p>Data set <b>Z</b> with n rows: target column Y and p features X:</p>
<div class="formula" data-label="Data set Z and one observation z_i" data-tex="Z = \\begin{pmatrix} Y_1 & X_{11} & \\cdots & X_{1p} \\\\ \\vdots & \\vdots & \\ddots & \\vdots \\\\ Y_n & X_{n1} & \\cdots & X_{np} \\end{pmatrix}, \\qquad z_i = (y_i, x_{i1}, \\dots, x_{ip})">Z = ( Y<sub>1</sub> X<sub>11</sub> … X<sub>1p</sub> ; … ; Y<sub>n</sub> X<sub>n1</sub> … X<sub>np</sub> ), &nbsp; one observation (row): z<sub>i</sub> = (y<sub>i</sub>, x<sub>i1</sub>, …, x<sub>ip</sub>)</div>
<p>We assume an underlying (true, unknown) <b>fitness function</b> f : 𝒳 → 𝒴 with f(x<sub>i1</sub>, …, x<sub>ip</sub>) = y<sub>i</sub>. The <b>surrogate model f̂</b> tries to approximate f. Its accuracy is assessed via a <b>loss function</b>:</p>
<div class="formula" data-label="Fitness function (true, unknown)" data-tex="f: \\mathcal{X} \\to \\mathcal{Y}, \\qquad f(x_{i1}, \\dots, x_{ip}) = y_i">f : 𝒳 → 𝒴, f(x<sub>i1</sub>, …, x<sub>ip</sub>) = y<sub>i</sub></div>
<div class="formula" data-label="Loss of the surrogate's prediction" data-tex="L(y_i, \\hat{y}_i) \\quad \\text{with} \\quad \\hat{y}_i := \\hat{f}(x_{i1}, \\dots, x_{ip})">L(y<sub>i</sub>, ŷ<sub>i</sub>) &nbsp;with&nbsp; ŷ<sub>i</sub> := f̂(x<sub>i1</sub>, …, x<sub>ip</sub>)</div>
<p>Common loss for regression — the <b>mean squared error</b>:</p>
<div class="formula" data-label="Mean squared error (MSE)" data-tex="\\mathrm{mse}(y, \\hat{y}) := \\frac{1}{n} \\sum_{i=1}^{n} \\left(y_i - \\hat{y}_i\\right)^2">mse(y, ŷ) := (1/n) · Σ<sub>i=1</sub><sup>n</sup> (y<sub>i</sub> − ŷ<sub>i</sub>)²</div>
<p>Resampling notation (next sections): training set <b>Z<sub>train</sub><sup>(i)</sup></b> (in the figure: D<sup>(i)</sup><sub>Train</sub>) and test set <b>Z<sub>test</sub><sup>(i)</sup> = Z \\ Z<sub>train</sub><sup>(i)</sup></b> (D<sup>(i)</sup><sub>Test</sub>) of fold i; the trained model of fold i is f̂<sup>(i)</sup>, its loss L<sup>(i)</sup>.</p>
<div class="formula" data-label="Test set = complement of the training set" data-tex="Z_{\\text{test}}^{(i)} = Z \\setminus Z_{\\text{train}}^{(i)}">Z<sub>test</sub><sup>(i)</sup> = Z \\ Z<sub>train</sub><sup>(i)</sup></div>
<div class="note">Example: y = (3, 5, 2), ŷ = (2, 5, 4) ⇒ mse = (1² + 0² + 2²)/3 = 5/3 ≈ 1.67.</div>`,
        food: `<p>Z = the exam logbook (row z<sub>i</sub> = one guest's rating y<sub>i</sub> and ingredient amounts), <b>f</b> = the guests' hidden true taste, <b>f̂</b> = the apprentice's recipe card predicting ŷ. <b>Loss</b> = the miss; MSE squares it, so a 3-star miss hurts 9× as much as a 1-star miss.</p>`,
        football: `<p>Z = the play-by-play log (row = one play: yards y<sub>i</sub> plus down, distance, formation), <b>f</b> = the unknowable true "football physics", <b>f̂</b> = the analytics model's prediction ŷ. <b>MSE</b> punishes a 20-yard miss 400× as hard as a 1-yard miss.</p>`,
        moto: `<p>Z = the <b>data-logger export</b> (row z<sub>i</sub> = one lap: time y<sub>i</sub> plus settings like ignition advance and fuel trim), <b>f</b> = the real physics, <b>f̂</b> = the tuner's model predicting ŷ. <b>MSE</b> squares the miss: 2 seconds off counts <b>4×</b> as much as 1 second.</p>`,
        keyPoints: ['z_i = (y_i, x_i1, …, x_ip) is one row of Z.', 'Regression loss: mse = (1/n) Σ (y_i − ŷ_i)².', 'Z_test^(i) = Z \\ Z_train^(i) (complement).']
      },
      {
        id: 'apparent-error',
        title: 'Why training error is optimistic (apparent error)',
        tldr: 'Training and assessing on the same data (apparent error) is too optimistic; measure generalization error on unseen data.',
        check: { type: 'tf', q: '1-NN reaches 0 training error, which shows that the apparent error is a good estimate of generalization error.', answer: false, explain: '1-NN memorises the training data, so its 0 apparent error is purely optimistic. Generalization error must be measured on data not used for training.' },
        html: `<p>Models learn the structure of their data set <b>as well as possible</b> ⇒ danger of <b>overfitting</b> (adapting too well to the given data).</p>
<p><b>Apparent error</b> (= <b>resubstitution error</b>): the loss measured when the <b>same data set is used for training and assessing</b> a model. It is <b>usually too optimistic</b>.</p>
<p>Example: <b>kNN with k = 1</b> always predicts the training data perfectly (every point is its own nearest neighbour) ⇒ training error 0.</p>
<div class="formula" data-label="Apparent (resubstitution) error — f̂ trained on the same Z" data-tex="\\text{apparent error} = \\frac{1}{n} \\sum_{i=1}^{n} L\\big(y_i, \\hat{f}_Z(x_i)\\big), \\qquad \\hat{f}_Z \\text{ fitted on the same } Z">apparent error = (1/n) Σ L(y<sub>i</sub>, f̂<sub>Z</sub>(x<sub>i</sub>)), f̂<sub>Z</sub> fitted on the same Z</div>
<p>We need the <b>generalization error</b>: the performance on data that has <b>not</b> been used for training.</p>
<p>Written as a formula (standard definition — the slide states it in words): the expected loss on a new observation, estimated by the average loss on m unseen test observations:</p>
<div class="formula" data-label="Generalization error and its test-set estimate" data-tex="\\mathrm{GE}(\\hat{f}) = \\mathbb{E}_{(x,y)}\\Big[L\\big(y, \\hat{f}(x)\\big)\\Big] \\;\\approx\\; \\frac{1}{m} \\sum_{j=1}^{m} L\\big(y_j^{\\text{test}}, \\hat{f}(x_j^{\\text{test}})\\big)">GE(f̂) = E[L(y, f̂(x))] ≈ (1/m) Σ<sub>j</sub> L(y<sub>j</sub><sup>test</sup>, f̂(x<sub>j</sub><sup>test</sup>))</div>
<p>Two options to get test data:</p>
<ol><li>if possible, use a <b>second data set as test data</b>;</li><li>otherwise perform <b>resampling</b>: repeatedly split the given data into <b>disjoint</b> training and test sets.</li></ol>
<div class="trap">"1-NN has 0 % training error, so it is the best model" — wrong. Resubstitution error says nothing about generalization.</div>`,
        food: `<p>Training error = <b>the apprentice tasting their own dish</b>: of course they love it. A 1-NN apprentice re-serves each guest's remembered plate (perfect score, zero insight); the <b>generalization error</b> comes from guests who were not in the kitchen.</p>`,
        football: `<p>Training error = <b>judging a QB by his practice completion %</b> against a scout team running plays he saw all week. 1-NN is the QB who memorised every rep (100 % in practice); <b>generalization error</b> = his grade on Sunday against a defense he did not script.</p>`,
        moto: `<p>Training error = <b>judging the engine map on the dyno run it was tuned on</b>. A 1-NN "map" just replays the recorded curve (zero error there, no clue elsewhere); <b>generalization error</b> = the miss on a track it was never tuned on.</p>`,
        keyPoints: ['Apparent error = resubstitution error.', 'Example: 1-NN always reaches 0 training error.', 'Test data: a second data set, or resampling (disjoint splits).'],
        viz: [{ title: 'Lens visual: the memoriser vs the generaliser', caption: 'The memoriser (1-NN) has apparent error 0 but stumbles on new items; the generaliser (5-NN) is steadier.', mount: el => vizSceneOverfit(el) }]
      },
      {
        id: 'under-over',
        title: 'Under- vs. overfitting',
        tldr: 'Training error keeps falling with model complexity while test error is U-shaped, so choose complexity by estimated test error.',
        check: { type: 'mc', q: 'Which quantity should you use to choose model complexity?', options: ['Training error, because it decreases monotonically', 'The number of model parameters', 'The estimated test (generalization) error', 'Whatever gives 0 training error'], answer: 2, explain: 'Training error always falls with complexity; the U-shaped test error reveals under- and overfitting.' },
        html: `<p>The slide plots <b>prediction error (MSE)</b> of <b>kNN</b> against <b>model complexity (k of k-NN)</b>, with k decreasing from 15 to 1 on the x-axis (small k = more complex model).</p>
<ul><li><b>Train</b> error falls steadily as complexity grows (to ≈ 0 at k = 1).</li>
<li><b>Test</b> error first falls, reaches a minimum (shaded: k ≈ 3 on the slide), then <b>rises again</b>.</li>
<li>Left of the minimum: <b>underfitting</b> (model too simple, high error everywhere). Right of it: <b>overfitting</b> (model fits the noise of the training data; gap between train and test grows).</li></ul>
<p>The widget below does the same with polynomial regression: real least-squares fits of degree 0–12 to 15 noisy points of sin(2πx), evaluated on 300 fresh test points.</p>
<div class="trap">For kNN, complexity <em>increases</em> as k <em>decreases</em> — the slide's axis runs 15 → 0. Large k = underfitting, k = 1 = overfitting.</div>`,
        food: `<p><b>Underfitting</b> = an apprentice whose only rule is "add salt" (bland for everyone); <b>overfitting</b> = <b>a chef who memorised one critic's preferences</b> (10/10 from that critic, frowns from new guests). The sweet spot is a recipe that pleases tasters the chef never met.</p>`,
        football: `<p><b>Underfitting</b> = a playbook with one run play up the middle; <b>overfitting</b> = <b>a game plan tuned to beat exactly one opponent</b> that falls apart against everyone else. The sweet spot wins against teams not on this week's film.</p>`,
        moto: `<p><b>Underfitting</b> = <b>one flat fuel map for every rpm</b>; <b>overfitting</b> = <b>a map tuned to one track on one cold morning</b> that pings everywhere else, because it learned that morning's noise. Model complexity = the number of map cells the tuner may adjust.</p>`,
        keyPoints: ['Left of the test minimum: underfitting; right: overfitting (train–test gap grows).', 'kNN: small k = complex; k = 1 → training error 0.'],
        viz: [{ title: 'Polynomial degree slider: training vs test error', caption: 'Training MSE only falls as the degree grows, while test MSE (log scale) is U-shaped.', mount: el => vizOverfit(el) }]
      },
      {
        id: 'holdout',
        title: 'Holdout',
        tldr: 'Holdout uses one random train/test split: simple, but its estimate has high variance and needs a large data set.',
        check: { type: 'mc', q: 'What is the main weakness of a single holdout split?', figure: el => qSplits(el, Q_HO3, 12, { rowLabel: 'run', height: 190, label: 'three holdout runs' }), figureCaption: 'Three separate runs of rsmp("holdout", ratio = 2/3) on the same 12 observations.', options: ['It can only be used for regression', 'It always trains on 100 % of the data', 'It requires fitting k models', 'Its estimate depends heavily on the random split'], answer: 3, explain: 'With only one split, the estimate varies strongly with which observations land in the test set, so its variance is high.' },
        html: `<p><b>Holdout</b>: split the data set <b>exactly once</b> into two parts:</p>
<ul><li><b>training data</b> for training ("fitting") the model,</li><li><b>test data</b> to evaluate/assess the model's quality (the "holdout").</li></ul>
<p>Observations are distributed <b>randomly</b>; usually <b>50–90 %</b> of the data is used for training, the rest for testing.</p>
<p>The quality of the generalization-error estimate depends on the <b>size and homogeneity</b> of the two sets.</p>
<p><b>Major drawback: requires a large data set</b> — enough to build an adequate model (training) <em>and</em> to measure statistically valid performance (testing).</p>
<div class="formula" data-label="Holdout split sizes · mlr3: rsmp(&quot;holdout&quot;, ratio = 4/5)" data-tex="|Z_{\\text{train}}| = \\text{ratio} \\cdot n, \\qquad |Z_{\\text{test}}| = (1 - \\text{ratio}) \\cdot n, \\qquad \\text{ratio} \\in [0.5,\\, 0.9]">rsmp("holdout", ratio = 4/5): train = ratio · n, test = (1 − ratio) · n</div>
<p><b>Thoughts on holdout</b> (slide 12):</p>
<ul><li>train and test on disjoint data ⇒ <b>reduces the risk of overfitting</b> (in the assessment);</li>
<li>holdout is <b>sensitive to the data split</b> — a different random split gives a different estimate (high <b>variance</b> of the estimate);</li>
<li>which part for training/testing?
<ul><li>training data should <b>resemble any data the model might encounter in future</b>;</li>
<li><b>too much</b> training data ⇒ almost <b>nothing remains for testing</b> (noisy estimate);</li>
<li>too little ⇒ the model is worse than the final one (<b>pessimistic bias</b>);</li></ul></li>
<li>very effective alternative: <b>resampling</b>.</li></ul>`,
        food: `<p>Holdout = <b>one guest panel tastes</b>: the apprentice practises on 80 % of the guests while one fixed table of the other 20 % grades. If that table is all chili-lovers the grade is a fluke (high variance), and a bigger table leaves fewer guests to learn from.</p>`,
        football: `<p>Holdout = <b>one preseason game</b>: study film from most games, judge the QB on a single held-out game. A soft defense makes him an All-Pro, the league's best pass rush a backup (high variance), and holding out more games leaves less film.</p>`,
        moto: `<p>Holdout = <b>one test track</b>: build the map from 80 % of the logged sessions and time it once on the other 20 %. Tailwind that day and it looks brilliant, drizzle and it looks awful: <b>high variance</b>.</p>`,
        keyPoints: ['Train on 50–90 %: rsmp("holdout", ratio = 4/5).', 'Too much training data → noisy test; too little → pessimistic bias.', 'Training data should resemble data the model will meet in future.'],
        viz: [{ title: 'Holdout variance: 50 random holdout splits vs 50 × 10-fold CV', caption: 'Holdout estimates spread far wider than 10-fold CV ones, and more so as the ratio rises.', mount: el => vizHoldoutVar(el) }]
      },
      {
        id: 'resampling-concept',
        title: 'Basic concept of resampling',
        tldr: 'Resampling repeatedly trains on one part, tests on the disjoint rest, and aggregates the per-iteration losses, usually by mean.',
        check: { type: 'tf', q: 'Within one resampling iteration, the training and test sets may share observations.', answer: false, explain: 'The test set is the complement of the training set, Z_test^(i) = Z \\ Z_train^(i), so they are disjoint.' },
        html: `<ol><li>Draw k training data sets Z<sub>train</sub><sup>(1)</sup>, …, Z<sub>train</sub><sup>(k)</sup> from Z.</li>
<li>The corresponding test set follows straightforwardly: <b>Z<sub>test</sub><sup>(i)</sup> = Z \\ Z<sub>train</sub><sup>(i)</sup></b>.</li>
<li>For iterations ("folds") i = 1, …, k:
<ul><li>train a model f̂<sub>tr</sub> on the training data Z<sub>tr</sub> of the current fold,</li>
<li>predict ŷ<sub>test</sub> for the fold's test data Z<sub>test</sub> with that model,</li>
<li>compute the (averaged) loss between predicted and true values:</li></ul></li></ol>
<div class="formula" data-label="Test error of fold i (averaged loss)" data-tex="L^{(i)}\\big(y_{\\text{test}}, \\hat{y}_{\\text{test}}\\big) := \\frac{1}{m} \\sum_{j=1}^{m} L\\big(y_{j,\\text{test}}, \\hat{y}_{j,\\text{test}}\\big), \\qquad m := \\big|Z_{\\text{test}}^{(i)}\\big|">L<sup>(i)</sup>(y<sub>test</sub>, ŷ<sub>test</sub>) := (1/m) · Σ<sub>j=1</sub><sup>m</sup> L(y<sub>j,test</sub>, ŷ<sub>j,test</sub>) &nbsp; with m := |Z<sub>test</sub><sup>(i)</sup>|</div>
<p>4. Compute the desired performance measure by <b>aggregating</b> the loss values of the k folds — <b>often just the arithmetic mean</b>:</p>
<div class="formula" data-label="Aggregate = resampling performance" data-tex="\\text{Resampling performance} = \\rho\\big(L^{(1)}, L^{(2)}, \\dots, L^{(k)}\\big), \\quad \\text{e.g. } \\rho = \\frac{1}{k} \\sum_{i=1}^{k} L^{(i)}">Resampling performance = ρ( L<sup>(1)</sup>, L<sup>(2)</sup>, …, L<sup>(k)</sup> ), e.g. (1/k) Σ<sub>i</sub> L<sup>(i)</sup></div>
<p>The slide's figure stacks it bottom-up: original data set → resampling iterations (D<sup>(i)</sup><sub>Train</sub>, D<sup>(i)</sup><sub>Test</sub>) → trained model per fold f̂<sup>(i)</sup> → loss per fold L<sup>(i)</sup> → aggregated resampling performance.</p>
<p><b>Remarks on resampling</b> (slide 15):</p>
<ul><li>helps to assess model quality when the data set is <b>too small for simple holdout</b>;</li>
<li>the training set should <b>not be much smaller</b> than the original data set (else we train with much less information than the final model);</li>
<li>quality of the resampling error depends on: <b>selection</b> of training and test data, <b>size</b> of training and test sets (relative to the original), <b>number of folds</b> (train-test splits), <b>similarity</b> of training, test and original data.</li></ul>`,
        food: `<p>Resampling = <b>several tasting rounds</b>: in each, some guests watch the apprentice cook (training) and the others taste blind (test). Each round's average complaint score is L<sup>(i)</sup>, and the exam grade ρ is the mean over rounds.</p>`,
        football: `<p>Resampling = <b>several film/test cycles</b>: study some games (training), grade the QB on the others (test), record the grade L<sup>(i)</sup>. The season evaluation is the mean of the cycle grades; a cycle's test games are never in its film.</p>`,
        moto: `<p>Resampling = <b>several tune-then-time rounds</b>: in round i the mechanic tunes on some laps (Z<sub>train</sub><sup>(i)</sup>) and the inspector times the rest, noting the miss L<sup>(i)</sup>. The verdict ρ is the mean over rounds.</p>`,
        keyPoints: ['Z_test^(i) = Z \\ Z_train^(i).', 'Training sets should not be much smaller than n.', 'Quality depends on selection, set sizes, number of folds, similarity.'],
        viz: [{ title: 'Resampling visualiser (n = 20 observations)', caption: 'Switch strategies and count how often each observation is tested (CV exactly once, bootstrap OOB ≈ 36 %).', mount: el => vizResampling(el) },
          { title: 'Learning curve: why the training set should not be much smaller than n', caption: 'The fewer rows a strategy trains on (further left), the more pessimistic its error estimate.', mount: el => vizLearningCurve(el) }]
      },
      {
        id: 'kfold',
        title: 'k-fold cross-validation & the number of folds',
        tldr: 'k-fold CV: k random blocks, each the test set exactly once while the other k − 1 train.',
        check: { type: 'mc', q: 'In 5-fold CV, how often is each observation in a test set?', figure: el => qSplits(el, Q_CV5, 10, { label: 'five-fold CV on 10 observations' }), figureCaption: 'rsmp("cv", folds = 5) instantiated on 10 observations.', options: ['Exactly once', 'Exactly 4 times', 'It depends on the random draw', 'Exactly 5 times'], answer: 0, explain: 'Each of the 5 blocks is the test set exactly once, so each observation is tested once (and trained on 4 times).' },
        html: `<ul><li>Split data <b>randomly</b> into <b>k blocks</b> of (roughly) equal size.</li>
<li>Create <b>k training-test splits</b> (called <b>folds</b>).</li>
<li>Each of the k blocks acts as <b>test data exactly once</b>; the remaining <b>k − 1</b> blocks are the training data of that fold.</li>
<li>k blocks ⇒ k test data sets ⇒ k folds.</li></ul>
<div class="formula" data-label="Fold sizes · mlr3: rsmp(&quot;cv&quot;, folds = 5)" data-tex="\\big|Z_{\\text{train}}^{(i)}\\big| \\approx \\frac{k-1}{k}\\, n, \\qquad \\big|Z_{\\text{test}}^{(i)}\\big| \\approx \\frac{n}{k}">rsmp("cv", folds = 5): training ≈ (k−1)/k · n, test ≈ n/k</div>
<p>Each observation is used <b>k − 1 times for training</b> and <b>once for testing</b>. The CV estimate is the <b>average of the k fold losses</b>:</p>
<div class="formula" data-label="k-fold CV estimate = fold average" data-tex="\\widehat{\\mathrm{GE}}_{\\text{CV}} = \\frac{1}{k} \\sum_{i=1}^{k} L^{(i)}\\big(y_{\\text{test}}^{(i)}, \\hat{f}^{(i)}(x_{\\text{test}}^{(i)})\\big)">CV estimate = (1/k) Σ<sub>i=1</sub><sup>k</sup> L<sup>(i)</sup></div>
<p><b>Remarks on the number of folds</b>: most common choices are <b>k = 5</b>, <b>k = 10</b> and <b>k = n</b> (= "LOO"). The ideal k depends on the <b>structure of the data</b>, e.g. <b>daily data: k = 7</b> (one block per weekday), <b>monthly data: k = 12</b>.</p>
<div class="note">Larger k ⇒ training sets closer to n (less pessimistic) but more model fits (more compute) and fold test sets get tiny.</div>`,
        food: `<p>k-fold CV = <b>every guest table tastes in rotation</b>: with 5 tables, table 1 tastes blind while tables 2–5 train the apprentice, then the next table takes its turn. After 5 rounds every guest judged exactly once and helped train 4 times.</p>`,
        football: `<p>k-fold CV = <b>rotating which games are film and which are the test</b>: split the season into 5 blocks, each the test exactly once while the other 4 are film. With k = 17 (LOO) you hold out one game at a time.</p>`,
        moto: `<p>k-fold CV = <b>rotating tuning and test tracks</b>: tune on 4 tracks, time on the fifth, and rotate until every track was the test exactly once. The CV verdict is the mean of the 5 misses (real CV blocks are random, though, not one track each).</p>`,
        keyPoints: ['rsmp("cv", folds = 5); estimate = mean of the k fold losses.', 'Common k: 5, 10, n (LOO); daily data 7, monthly 12.', 'Larger k: less pessimistic, but more fits and tiny test folds.'],
        viz: [
          { title: 'Lens visual: k-fold CV as rotating rounds', caption: 'The test group rotates through all 4 groups; the CV estimate is the mean of the four losses L(i).', mount: el => vizSceneCV(el) },
          { title: 'Bias and variance of the CV estimate vs number of folds', caption: 'As k grows the bias (diamonds) shrinks toward 0, while the cost rises to k model fits.', mount: el => vizFoldK(el) }
        ]
      },
      {
        id: 'cv-variants',
        title: 'Special CV variants: LOO and repeated CV',
        tldr: 'LOO is CV with k = n (deterministic); repeated CV reruns k-fold with new fold assignments and aggregates everything.',
        check: { type: 'mc', q: 'How many train/test iterations does rsmp("repeated_cv", repeats = 5, folds = 10) produce?', code: 'r = rsmp("repeated_cv", repeats = 5, folds = 10)\nr$iters      # number of train/test iterations', options: ['10', '15', '50', '5'], answer: 2, explain: 'Each of the 5 repetitions runs a full 10-fold CV, so 5 × 10 = 50 iterations.' },
        html: `<p><b>Leave-one-out (LOO) CV</b></p>
<ul><li>every observation is a block of its own (k = n);</li><li>given a data set, LOO is <b>deterministic</b> (no randomness in the split);</li><li><b>computationally expensive</b>: fitting <b>n models</b> on <b>n − 1</b> observations each.</li></ul>
<div class="formula" data-label="LOO = CV with k = n · mlr3: rsmp(&quot;loo&quot;)" data-tex="k = n: \\qquad \\big|Z_{\\text{train}}^{(i)}\\big| = n - 1, \\quad \\big|Z_{\\text{test}}^{(i)}\\big| = 1, \\quad n \\text{ model fits}">rsmp("loo"): k = n, train n − 1, test 1, n fits</div>
<p><b>Repeated CV</b></p>
<ul><li>repeat k-fold CV multiple times, with <b>different data-to-fold assignments</b> in the different replications;</li><li><b>aggregate across replications (and folds)</b>.</li></ul>
<div class="formula" data-label="Repeated CV iterations · mlr3: rsmp(&quot;repeated_cv&quot;, repeats = 5, folds = 10)" data-tex="\\#\\text{iterations} = \\text{repeats} \\times \\text{folds} = 5 \\times 10 = 50">rsmp("repeated_cv", repeats = 5, folds = 10) &nbsp;⇒ 5 × 10 = 50 iterations</div>
<p>Tutorial 05&amp;06, Ex. 1 (n = 100):</p>
<table><tr><th>strategy</th><th>times used for training (per obs.)</th><th>times tested</th><th>training-set size</th></tr>
<tr><td>10-fold CV, 10 reps</td><td>9 per rep × 10 = <b>90</b></td><td><b>10</b></td><td>(1 − 1/10)·100 = <b>90</b></td></tr>
<tr><td>LOO</td><td><b>99</b></td><td><b>1</b></td><td>(1 − 1/100)·100 = <b>99</b></td></tr>
<tr><td>bootstrap, 100 reps</td><td>≈ 1 per rep on average (incl. duplicates); in ≈ <b>63</b> training sets</td><td>≈ <b>37</b></td><td><b>100</b> incl. duplicates ≈ <b>63</b> unique</td></tr></table>
<p><b>Pros/cons from the solution (Ex. 1b):</b></p>
<ul><li><em>Repeated CV</em>: trains and tests multiple times on each instance, but may leave some potential training data untapped compared to LOO.</li>
<li><em>LOO</em>: exploits the training data as much as possible per iteration, but is inflexible regarding the number of iterations (unproblematic for small data) and tests each instance only once — bad with several "special" instances or a <b>stochastic learner</b>.</li>
<li><em>Bootstrap</em>: the most flexible to scale up/down, but duplicates may be problematic for some learners and it usually <b>underestimates</b> the performance of the final model.</li></ul>
<div class="note">Stratified CV (keeping class proportions equal in every fold) is not on the slides; in mlr3 it is done via the task's <code>stratum</code> column role, not via a separate rsmp key.</div>`,
        food: `<p><b>LOO</b> = every guest gets a private blind tasting while all others trained the apprentice: n cooking sessions, but no luck in the seating. <b>Repeated CV</b> = rerun the table rotation 5 times with reshuffled seating and average everything, so one bad seating plan cannot decide the grade.</p>`,
        football: `<p><b>LOO</b> = grade the QB on each game after preparing with the film of all others — 17 evaluations, fully determined by the schedule. <b>Repeated CV</b> = redo the 5-block rotation with reshuffled blocks and average across replications and blocks, so no lucky block of soft defenses carries the grade.</p>`,
        moto: `<p><b>LOO</b> = <b>every lap is the test lap once</b>: tune on the other n − 1 and time that one, n times — deterministic but costly. <b>Repeated CV</b> = <b>reshuffle the laps into 10 blocks</b>, rerun the rotation 5 times and average all 50 verdicts.</p>`,
        keyPoints: ['LOO: n fits on n − 1 obs each; rsmp("loo").', 'rsmp("repeated_cv", repeats = 5, folds = 10) → 50 iterations.', 'n = 100, 10×10 CV: each obs trained 90×, tested 10×.']
      },
      {
        id: 'bootstrap',
        title: 'Bootstrap sampling (e0-bootstrap) & the 63.2 % rule',
        tldr: 'Bootstrap draws n observations with replacement: ≈ 63.2 % unique ones train (in-bag), the ≈ 36.8 % out-of-bag test.',
        check: { type: 'mc', q: 'For large n, the probability that an observation is never drawn into a bootstrap sample is about', options: ['0.63', '0.5', '0.37', '0.1'], answer: 2, explain: '(1 − 1/n)^n → 1/e ≈ 0.37; these out-of-bag observations are the test set.' },
        html: `<ul><li>Also known as <b>e0-bootstrap</b>.</li><li>Create <b>B</b> training-test splits.</li>
<li>Each split: draw <b>randomly with replacement n observations</b> from the original data (size n).</li>
<li>Drawn observations = training data of that fold (<b>in-bag</b>); non-drawn observations = test data (<b>out-of-bag, OOB</b>).</li></ul>
<div class="formula" data-label="Bootstrap sample · mlr3: rsmp(&quot;bootstrap&quot;, repeats = 200)" data-tex="\\big|Z_{\\text{train}}^{(b)}\\big| = n \\;(\\text{with duplicates}), \\qquad Z_{\\text{test}}^{(b)} = Z \\setminus Z_{\\text{train}}^{(b)} \\;(\\text{OOB}), \\qquad b = 1, \\dots, B">rsmp("bootstrap", repeats = 200): n draws with replacement; OOB = rest</div>
<p><b>Derivation.</b> In one draw, a fixed observation i is <em>not</em> picked with probability 1 − 1/n. The n draws are independent, so</p>
<div class="formula" data-label="Out-of-bag probability" data-tex="P(i \\text{ never drawn}) = \\left(1 - \\frac{1}{n}\\right)^{n} \\;\\xrightarrow{\\;n \\to \\infty\\;}\\; e^{-1} \\approx 0.37">P(i never drawn) = (1 − 1/n)<sup>n</sup> &nbsp;→&nbsp; e<sup>−1</sup> ≈ 0.37</div>
<div class="formula" data-label="Why: the exponential limit with x = −1" data-tex="\\left(1 + \\frac{x}{n}\\right)^{n} \\xrightarrow{\\;n \\to \\infty\\;} e^{x}, \\qquad x = -1">(1 + x/n)<sup>n</sup> → e<sup>x</sup> with x = −1</div>
<div class="formula" data-label="In-bag probability — the 63.2 % rule" data-tex="P(i \\text{ in-bag at least once}) = 1 - \\left(1 - \\frac{1}{n}\\right)^{n} \\;\\xrightarrow{\\;n \\to \\infty\\;}\\; 1 - \\frac{1}{e} \\approx 0.63">P(i in-bag at least once) = 1 − (1 − 1/n)<sup>n</sup> &nbsp;→&nbsp; 1 − e<sup>−1</sup> ≈ 0.63</div>
<p>So asymptotically <b>≈ 63.2 %</b> of the original observations end up (at least once) in a fold's training set and <b>≈ 36.8 %</b> are OOB. Already for n = 10: 0.9<sup>10</sup> ≈ 0.35; n = 100: ≈ 0.37.</p>
<div class="trap">The in-bag sample has n rows, not 0.63·n — it contains duplicates. "63.2 %" refers to <em>unique</em> observations.</div>`,
        food: `<p>Bootstrap = <b>drawing tasters with replacement</b>: draw n names from the hat of n regulars, putting each back. Frau Müller may be drawn three times while about 37 % are never drawn, and those undrawn regulars are the blind test panel (OOB).</p>`,
        football: `<p>Bootstrap = <b>resampling games with replacement</b>: build a 17-game "season" by drawing from the 17 real games, putting each back. Week 3 may appear twice and about 6 of 17 games (≈ 37 %) never appear; the QB is graded on those undrawn (OOB) games.</p>`,
        moto: `<p>Bootstrap = <b>resampling laps with replacement</b>: pull n lap numbers from a helmet, putting each slip back, B = 200 times. Lap 7 may be pulled three times while about <b>36.8 % are never pulled</b>, and those <b>OOB laps</b> are the test.</p>`,
        keyPoints: ['P(never drawn) = (1 − 1/n)^n → 1/e ≈ 0.37.', 'In-bag has n rows incl. duplicates; also called e0-bootstrap.', 'rsmp("bootstrap", repeats = 200).'],
        viz: [{ title: 'Bootstrap probability: (1 − 1/n)ⁿ → 1/e', caption: 'The OOB probability climbs from 0 (n = 1) through 0.25 (n = 2) and quickly settles at ≈ 0.37.', mount: el => vizBootProb(el) },
          { title: 'Lens visual: drawing with replacement — stacks and leftovers', caption: 'Duplicates stack in-bag; never-drawn items form the OOB test set, on average (7/8)⁸ ≈ 34.4 % (→ 36.8 % for large n).', mount: el => vizSceneBoot(el) }]
      },
      {
        id: 'bootstrap-remarks',
        title: 'Remarks on bootstrap & subsampling',
        tldr: 'Bootstrap samples with replacement (duplicates, possibly pessimistic OOB estimate); subsampling samples without replacement, like a repeated holdout.',
        check: { type: 'tf', q: 'Subsampling draws its training observations without replacement.', answer: true, explain: 'Subsampling is the bootstrap idea combined with a holdout split: it draws e.g. 4/5 of the data without replacement, so there are no duplicates.' },
        html: `<p><b>Remarks on bootstrap</b> (slide 20):</p>
<ul><li>common choices for <b>B: 200 to 1 000</b>;</li>
<li>the in-bag sample (almost certainly) <b>contains duplicates</b>: a few learners are <b>incapable of dealing with duplicates</b>, and duplicates <b>overemphasize</b> the importance of the duplicated observations;</li>
<li>the OOB estimate can be <b>too pessimistic ("underfitting")</b> — the model only saw ≈ 63.2 % distinct observations.</li></ul>
<p><b>Subsampling</b> (slide 21) — combines the concepts of bootstrap and holdout:</p>
<ul><li>create <b>B</b> training-test splits;</li><li>each split: draw randomly <b>without replacement</b> a <b>predefined fraction</b> of the data → training set; items not drawn → test set;</li>
<li>common split ratios: <b>4/5</b> and <b>9/10</b>; common numbers of subsamples: <b>100 to 1 000</b>.</li></ul>
<div class="formula" data-label="Subsampling split · mlr3: rsmp(&quot;subsampling&quot;, repeats = 200, ratio = 4/5)" data-tex="\\big|Z_{\\text{train}}^{(b)}\\big| = \\text{ratio} \\cdot n \\;(\\text{no duplicates}), \\qquad \\text{ratio} \\in \\{\\tfrac{4}{5}, \\tfrac{9}{10}\\}, \\qquad B = 100 \\dots 1000">rsmp("subsampling", repeats = 200, ratio = 4/5): train = ratio · n without replacement</div>
<div class="note">Subsampling = repeated holdout. Unlike CV, an observation can be tested many times or never; unlike bootstrap, there are no duplicates.</div>`,
        food: `<p>If Frau Müller is drawn three times, the apprentice over-learns her love of garlic, and some kitchen tools (learners) break when the same order arrives twice. <b>Subsampling</b> = invite a random 80 % of the regulars <em>without</em> repeats and let the other 20 % taste, 200 times.</p>`,
        football: `<p>Duplicated games in a bootstrap season make the staff over-prepare for one opponent, and the OOB grade is harsh because the QB studied only ≈ 63 % of distinct games. <b>Subsampling</b> = 200 times, pick a random 80 % of the games as film (no repeats) and test on the other 20 %.</p>`,
        moto: `<p>A tailwind lap pulled three times <b>over-tunes the map to it</b>, some tuning software rejects <b>duplicate rows</b>, and the OOB verdict is <b>harsh</b> since each map saw only ≈ 63 % of distinct laps. <b>Subsampling</b> = tune on a random 80 % drawn <em>without</em> replacement, time the other 20 %, repeat 200 times.</p>`,
        keyPoints: ['Bootstrap B = 200 … 1 000; some learners cannot handle duplicates.', 'Subsampling: ratio 4/5 or 9/10, B = 100 … 1 000.', 'rsmp("subsampling", repeats = 200, ratio = 4/5).']
      },
      {
        id: 'best-practices',
        title: 'Best practices & pitfalls; training vs. resampling',
        tldr: 'Resampling only assesses performance; tuning and feature selection belong inside it, and the final model is trained on all data.',
        check: { type: 'mc', q: 'After resampling a learner, which model do you finally use?', options: ['The model from the best fold', 'The model from the last iteration', 'An average of the fold models', 'A model retrained on all data'], answer: 3, explain: 'Resampling is only for performance assessment; the final model is trained on the complete data set.' },
        html: `<p><b>Best practices and pitfalls</b> (slide 22):</p>
<ul><li>the <b>stochasticity</b> of resampling performances is <b>not a disadvantage</b> — the given data set is itself just a sample of the "whole" data;</li>
<li>be <b>precise</b> when describing the model assessment (strategy, folds, repetitions, ratio, measure);</li>
<li>always include <b>all modeling steps</b> already in the resampling (incl. <b>tuning, feature selection</b>, …) ⇒ <b>nested resampling</b>;</li>
<li><b>small data set</b> ⇒ don't use holdout, CV with few folds, or subsampling with a small ratio;</li>
<li>bootstrap vs. subsampling: repeated observations (bootstrap) can be problematic.</li></ul>
<p><b>Training vs. resampling</b> (slide 23) — "We trained multiple models — which of them is the right one?"</p>
<ul><li>resampling is <b>only needed to assess</b> a model's generalization error;</li>
<li>we usually <b>won't use</b> the models from the different iterations/folds/replications for future predictions;</li>
<li>train <b>one final model on the complete data set</b> (use as much information as possible).</li></ul>`,
        food: `<p>If the apprentice also picks the spice level (tuning), that must happen inside every tasting round — else the test guests' opinions leak into the recipe. Afterwards the school does not serve "round-3's dish": the final dish is cooked using everything learned from <b>all</b> guests.</p>`,
        football: `<p>If the coordinator tweaks the playbook (tuning/feature selection) using the test games, the grade is contaminated — tweaking belongs inside each film/test cycle (nested). Afterwards you don't take the "cycle-3 game plan" to the playoffs; you build the final plan from <b>all</b> the film.</p>`,
        moto: `<p>Picking the ignition advance (a hyperparameter) by peeking at test-track times contaminates the verdict, so choose it <b>inside every round</b> (nested resampling). Afterwards you don't flash "round-3's map": you <b>tune one final map on all logged laps</b>.</p>`,
        keyPoints: ['Resampling variance is natural: the data set itself is a sample.', 'Small data: avoid holdout, few-fold CV, small-ratio subsampling.', 'Report the strategy precisely: folds, repetitions, ratio, measure.']
      },
      {
        id: 'mlr3-resampling',
        title: 'Applied resampling with mlr3',
        tldr: 'In mlr3, rsmp() describes a strategy, $instantiate() fixes the splits, and resample() returns a ResampleResult with $aggregate() and $score().',
        check: { type: 'mc', q: 'Which ResampleResult method gives the performance of each single iteration?', options: ['$aggregate()', '$score()', '$instantiate()', '$predict()'], answer: 1, explain: '$score() returns one row per resampling iteration; $aggregate() combines them into one overall value.' },
        html: `<p>Remember the ML pipeline: learner (+ hyperparameters) → task → train/tune → predict → performance measure; <b>resample</b> sits in the evaluation cycle.</p>
<p><b>Resampling description vs. resampling instance:</b></p>
<ul><li><code>rsmp(...)</code> <b>conceptually defines</b> the strategy, independent of the actual task/data (<code>Instantiated: FALSE</code>).</li>
<li><code>rsmp(...)$instantiate(task)</code> <b>instantiates</b> it: observations are actually distributed to the training and test sets. Inspect via <code>$instance</code>:
<ul><li>holdout: lists <code>$train</code> / <code>$test</code> row ids;</li>
<li>repeated CV: a table <code>row_id, rep, fold</code> — for the vehicle task, 846 rows × 5 reps = 4 230 rows.</li></ul></li>
<li>Instantiating once and reusing it gives <b>identical splits</b> for several learners (fair comparison).</li></ul>
<p><b>resample(task, learner, resampling)</b> performs the actual resampling and returns a <code>ResampleResult</code>:</p>
<ul><li><code>res$aggregate()</code> — aggregated performance (default measure for classification: <code>classif.ce</code>, mean over iterations);</li>
<li><code>res$score()</code> — performance <b>per fold/iteration</b>;</li>
<li>pass measures, e.g. <code>res$aggregate(msr("classif.acc"))</code>.</li></ul>
<div class="formula" data-label="$aggregate() = mean of the $score() rows (default)" data-tex="\\texttt{res\\$aggregate()} = \\frac{1}{k} \\sum_{i=1}^{k} \\texttt{res\\$score()}_i, \\qquad \\text{e.g. } \\frac{0.28 + 0.27 + 0.32}{3} = 0.29">res$aggregate() = (1/k) Σ res$score()<sub>i</sub>, e.g. (0.28 + 0.27 + 0.32)/3 = 0.29</div>
<div class="note">On the slides, <code>res$score()</code> shows ≈ 0.28, 0.27, 0.32 (mean ≈ 0.29) while <code>res$aggregate()</code> shows ≈ 0.33 — those were two different runs; for the same ResampleResult, aggregate = mean of the per-fold scores. Likewise the slide prints <code>Instantiated: FALSE</code> even for <code>rinst</code> (copy-paste slip): after <code>$instantiate(task)</code> a resampling is instantiated (TRUE).</div>`,
        food: `<p><code>rsmp("cv", folds = 3)</code> = the <b>exam regulation</b> ("three tasting rounds") written before any guest list exists, and <code>$instantiate(task)</code> = the <b>actual seating plan</b>. <code>resample()</code> runs the exam: <code>$score()</code> is each round's grade sheet, <code>$aggregate()</code> the final grade.</p>`,
        football: `<p><code>rsmp()</code> = the <b>evaluation policy</b> ("3-block rotation"), and <code>$instantiate(task)</code> fixes <b>which games land in which block</b>. <code>resample()</code> runs the cycles: <code>$score()</code> = grade per cycle, <code>$aggregate()</code> = season grade.</p>`,
        moto: `<p><code>rsmp("cv", folds = 3)</code> = the <b>test protocol</b> ("three rotating track days", <code>Instantiated: FALSE</code>), and <code>$instantiate(task)</code> = the <b>actual calendar</b>. <code>resample()</code> runs the rounds: <code>$score()</code> = <b>time sheet per round</b>, <code>$aggregate()</code> = their mean.</p>`,
        keyPoints: ['Reuse one instance across learners → identical splits, fair comparison.', 'Default classification measure: classif.ce; $aggregate() = mean of $score().', 'Other measures: res$aggregate(msr("classif.acc")).'],
        viz: [{ title: '$score() vs $aggregate(): how much do the fold scores scatter?', caption: 'Dots are res$score() rows, the line is res$aggregate(), and reshuffling moves even the aggregate (hence repeated CV).', mount: el => vizFoldScores(el) }],
        code: [
          { caption: 'Description vs. instance', src: 'rdesc = rsmp("holdout", ratio = 4/5)\nrdesc                      # <ResamplingHoldout> * Iterations: 1 * Instantiated: FALSE\nrinst = rsmp("holdout", ratio = 4/5)$instantiate(task)\nrinst$instance             # $train: row ids ...  $test: row ids ...\n\nrinst = rsmp("repeated_cv", repeats = 5, folds = 10)$instantiate(task)\nrinst$instance             # data.table: row_id, rep, fold' },
          { caption: 'All resampling strategies from the slides', src: 'rsmp("holdout", ratio = 4/5)\nrsmp("cv", folds = 5)\nrsmp("loo")\nrsmp("repeated_cv", repeats = 5, folds = 10)\nrsmp("bootstrap", repeats = 200)\nrsmp("subsampling", repeats = 200, ratio = 4/5)' },
          { caption: 'resample(), aggregate and per-fold scores', src: 'lrn.rpart = lrn("classif.rpart")\nrdesc = rsmp("cv", folds = 3L)\nres = resample(task = task, learner = lrn.rpart, resampling = rdesc)\nres                      # <ResampleResult> with 3 resampling iterations\nres$aggregate()          # classif.ce  (mean over folds)\nres$score()              # one row per iteration with classif.ce\nres$aggregate(msrs(c("classif.acc", "classif.bacc")))' }
        ]
      },
      {
        id: 'benchmark',
        title: 'Benchmarking: benchmark_grid(), benchmark(), autoplot()',
        tldr: 'benchmark_grid() crosses tasks, learners and resamplings on identical splits; always compare against a featureless baseline.',
        check: { type: 'mc', q: 'A featureless classifier on a binary task with a 70 % majority class has which balanced accuracy?', options: ['0.7', '0.5', '0.3', '1.0'], answer: 1, explain: 'It always predicts the majority class: recall 1 for that class and 0 for the other, which averages to 0.5 (its accuracy would be 0.7).' },
        html: `<p>Often we want to compare <b>multiple learners</b> across one or more <b>tasks</b>. Without help this means lots of copy-paste code; <code>benchmark</code> <b>simplifies</b> the code, <b>improves readability</b> and <b>reduces typos / copy-paste errors</b>.</p>
<ol><li><b>Prepare</b>:
<ul><li>tasks, e.g. <code>TaskClassif$new(id = "vehicle", df.veh, target = "Class")</code>, <code>tsk("sonar")</code>;</li>
<li>a list of learners: <code>lrn("classif.rpart", predict_type = "prob")</code>, a random forest, <code>lrn("classif.kknn", predict_type = "prob", k = 5L)</code>;</li>
<li>the random forest: the slide's code says <code>classif.randomForest</code> with <code>ntree = 100L</code>, its printed output <code>classif.ranger</code>;</li>
<li>a resampling: <code>rsmp("bootstrap", repeats = 50L)</code>.</li></ul></li>
<li><b>Design</b>: <code>benchmark_grid(tasks, learners, resamplings)</code> builds the <b>full cross product</b> — 2 tasks × 3 learners = 6 rows. The grid instantiates the resampling <b>per task</b>, so all learners on one task see <b>identical splits</b>.</li>
<li><b>Execute</b>: <code>bmr = benchmark(design)</code> → <code>BenchmarkResult</code> of 6 × 50 = <b>300 rows</b> (resampling iterations) from 6 resample runs.</li>
<li><b>Aggregate</b>: <code>bmr$aggregate()</code> → one row per task × learner (slides: sonar — ranger 0.2, kknn 0.15, rpart 0.29; vehicle — ranger 0.25, kknn 0.3, rpart 0.33).</li>
<li><b>Visualise</b>: <code>autoplot(bmr)</code> → <b>boxplots</b> of the per-iteration performance per learner and task; <code>autoplot(bmr$filter(task_id = "sonar"), type = "roc")</code> → ROC curves (needs <code>predict_type = "prob"</code>).</li></ol>
<p><b>Featureless baseline</b> (tutorial): <code>lrn("classif.featureless")</code> ignores all features and predicts the most frequent class (or the class distribution).</p>
<p>Any real learner should beat it; on german_credit (70 % "good") it reaches acc ≈ 0.70 but <b>balanced accuracy = 0.5</b> exactly.</p>
<div class="formula" data-label="Featureless baseline (binary task, majority = positive class)" data-tex="\\mathrm{bacc} = \\frac{1}{2}\\big(\\mathrm{TPR} + \\mathrm{TNR}\\big) = \\frac{1}{2}(1 + 0) = 0.5, \\qquad \\mathrm{acc} = \\text{majority share} \\approx 0.70">bacc = (TPR + TNR)/2 = (1 + 0)/2 = 0.5; acc = majority share ≈ 0.70</div>`,
        food: `<p>Benchmark = a <b>cook-off on identical tasting panels</b>: every apprentice (learner) cooks for the same seating plans, across several menus (tasks). The <b>featureless baseline</b> always serves the most-ordered dish, and a chef who can't beat it learned nothing.</p>`,
        football: `<p>Benchmark = <b>comparing coordinators on the same schedule</b>: every coordinator (learner) gets the identical film/test split, across several seasons (tasks). <b>Featureless baseline</b> = <b>always calling the most common play</b>: right as often as that play fits, but zero skill on the minority situation (balanced accuracy 0.5).</p>`,
        moto: `<p>Benchmark = <b>comparing tuners on identical track days</b>: every mechanic (learner) gets the same tuning and test laps across several bikes (tasks), so a better verdict means a better tuner, not better weather. <b>Featureless baseline</b> = always predicting the average lap time; <code>autoplot(bmr)</code> puts all tuners' boxplots side by side.</p>`,
        keyPoints: ['design = benchmark_grid(...); bmr = benchmark(design); bmr$aggregate(); autoplot(bmr).', 'Featureless: acc = majority share, bacc = 0.5.', 'ROC curves via autoplot(..., type = "roc") need predict_type = "prob".'],
        code: [
          { caption: 'Slides: preparing, designing, executing a benchmark', src: 'task1 = TaskClassif$new(id = "vehicle", df.veh, target = "Class")\ntask2 = tsk("sonar")          ## already available in mlr3\nlearners = list(\n  lrn("classif.rpart", predict_type = "prob"),\n  lrn("classif.randomForest", predict_type = "prob", ntree = 100L),\n  lrn("classif.kknn", predict_type = "prob", k = 5L)\n)\nrsmp.boot = rsmp("bootstrap", repeats = 50L)\n\ndesign = benchmark_grid(\n  tasks = list(task1, task2),\n  learners = learners,\n  resamplings = rsmp.boot\n)\nbmr = benchmark(design)       # <BenchmarkResult> of 300 rows with 6 resampling runs\nbmr$aggregate()\n\nautoplot(bmr) +\n  theme_bw() +\n  ylab("Classification Error") +\n  theme(axis.text.x = element_text(angle = 45, hjust = 1, size = 12))\nautoplot(bmr$filter(task_id = "sonar"), type = "roc") + theme_bw()' }
        ],
        viz: [{ title: 'Benchmark boxplot: featureless vs rpart vs kNN on identical folds', caption: 'Read the boxes like autoplot(bmr); under classif.bacc the featureless learner collapses to exactly 0.5.', mount: el => vizBenchmark(el) }]
      },
      {
        id: 'tutorial',
        title: 'Tutorial 05&06: worked exercises (Ex. 1–2)',
        tldr: 'On n = 100, 10×10 CV trains each observation 90× and tests it 10×; LOO: 99× and once.',
        check: { type: 'mc', q: 'With LOO on n = 100, how often is each observation used for training?', options: ['100', '1', '63', '99'], answer: 3, explain: 'There are 100 iterations; each observation is the test case once and in the training set of the other 99.' },
        html: `<p><b>Exercise 1</b> (n = 100) — see the table in "Special CV variants". Key reasoning:</p>
<ul><li><b>10×10 CV</b>: per repetition, each instance is in 9 of 10 training sets ⇒ 9 × 10 = <b>90</b> trainings; tested once per repetition ⇒ <b>10</b> tests; training size (1 − 1/10)·100 = <b>90</b>.</li>
<li><b>LOO</b>: 100 folds ⇒ <b>99</b> trainings, <b>1</b> test; training size 99.</li>
<li><b>100× bootstrap</b>:
<ul><li>each instance is drawn ≈ 1× per repetition on average (n draws, n instances);</li>
<li>contained at least once in ≈ 63.2 % of training sets ⇒ ≈ <b>63</b> training sets, tested ≈ <b>37</b> times;</li>
<li>each training set has 100 rows incl. duplicates ≈ 63 unique — both views valid.</li></ul></li></ul>
<div class="formula" data-label="10×10 CV counts per observation (n = 100)" data-tex="\\#\\text{train} = (k-1)\\cdot \\text{reps} = 9 \\cdot 10 = 90, \\quad \\#\\text{test} = \\text{reps} = 10, \\quad \\big|Z_{\\text{train}}\\big| = \\left(1 - \\tfrac{1}{10}\\right)\\cdot 100 = 90">#train = 9 · 10 = 90, #test = 10, |Z<sub>train</sub>| = (1 − 1/10) · 100 = 90</div>
<p><b>Exercise 2</b> — benchmark on <code>german_credit</code> (1 000 credit applicants, target credit_risk good/bad, ≈ 70 % good):</p>
<table><tr><th>learner</th><th>classif.acc</th><th>classif.bacc</th></tr>
<tr><td>classif.rpart</td><td>0.71</td><td>0.63</td></tr><tr><td>classif.ranger</td><td><b>0.76</b></td><td><b>0.66</b></td></tr>
<tr><td>classif.kknn</td><td>0.7</td><td>0.61</td></tr><tr><td>classif.featureless</td><td>0.7</td><td>0.5</td></tr></table>
<p><b>Interpretation:</b></p>
<ul><li>ranger is best on both measures;</li>
<li>in accuracy, kknn and rpart barely beat (or tie with) the featureless baseline — the classes are imbalanced, so always predicting "good" already gives ≈ 70 %;</li>
<li>balanced accuracy (mean of per-class recalls) exposes this: featureless = 0.5, and the real learners' advantage becomes visible.</li></ul>
<p>Lesson: <b>always include a baseline and use a measure that suits imbalanced data</b>.</p>`,
        food: `<p>Exercise 2 as a cook-off: 70 % of the regulars order the schnitzel, so the "always schnitzel" cook (featureless) satisfies 70 % — nearly as many as the real apprentices. Scoring <em>each guest group equally</em> (balanced accuracy) shows he never satisfies the vegetarians: 0.5.</p>`,
        football: `<p>Exercise 2 on the field: if 70 % of 3rd-and-short snaps call for a QB sneak, "always sneak" (featureless) is right 70 % of the time. Balanced accuracy — judging run <em>and</em> pass situations equally — shows he has zero read on passing downs (0.5).</p>`,
        moto: `<p>Exercise 2 at the TÜV station: 70 % of bikes are roadworthy, so an inspector who <b>stamps "pass" on every bike</b> (featureless) is right 70 % of the time. Balanced accuracy weights safe and unsafe bikes equally: (1 + 0)/2 = <b>0.5</b>, so he never catches a bad bike.</p>`,
        keyPoints: ['100 bootstraps: ≈ 63 training sets, ≈ 37 tests per instance.', 'german_credit: ranger best; featureless acc ≈ 0.70, bacc = 0.5.', 'Lesson: always add a baseline; use bacc on imbalanced data.'],
        code: [{ caption: 'Tutorial 05&06, Ex. 2 — solution code', src: 'library(mlr3verse)\n# (a)\ntask <- tsk("german_credit")\ntask                       # 1000 obs, target credit_risk (good/bad)\n# (b)\nlearners <- lrns(\n  c("classif.rpart", "classif.ranger", "classif.kknn", "classif.featureless"),\n  predict_type = "prob"\n)\n# alternatively\nlearners <- list(\n  lrn("classif.rpart", predict_type = "prob"),\n  lrn("classif.ranger", predict_type = "prob"),\n  lrn("classif.kknn", predict_type = "prob"),\n  lrn("classif.featureless", predict_type = "prob")\n)\n# (c)\nresampling <- rsmp("bootstrap", repeats = 100)\n# (d)\ndesign <- benchmark_grid(task, learners, resampling)\nbmr <- benchmark(design)\n# (e)\nbmr$aggregate(msrs(list("classif.acc", "classif.bacc")))\nbmr %>% autoplot(measure = msr("classif.acc"))\nbmr %>% autoplot(measure = msr("classif.bacc"))' }]
      }
    ],
    pitfalls: [
      'Exam trap: reporting training (apparent/resubstitution) error as model quality — it is optimistic; 1-NN has 0 training error.',
      'Exam trap: "63.2 % of the bootstrap training set" — the in-bag sample has n rows; 63.2 % are the UNIQUE original observations, 36.8 % are OOB.',
      'Exam trap: kNN complexity axis — smaller k means MORE complex; k = 1 overfits, large k underfits.',
      'Exam trap: holdout on a small data set — the estimate depends strongly on the single split (high variance) and wastes data.',
      'Exam trap: LOO is deterministic for a given data set (no random split) — but expensive (n fits).',
      'Exam trap: using one of the fold models as the final model — resampling only assesses; train the final model on the complete data.',
      'Exam trap: tuning or feature selection outside the resampling loop leaks test information — it must be inside (nested resampling).',
      'Exam trap: rsmp() alone has not split anything (Instantiated: FALSE) — splitting happens at $instantiate(task) or inside resample()/benchmark().',
      'Exam trap: comparing learners on different random splits — benchmark_grid instantiates per task so all learners share identical splits.',
      'Exam trap: accuracy on imbalanced data — the featureless baseline already reaches the majority share; check balanced accuracy (featureless = 0.5).'
    ],
    flashcards: [
      { q: 'What is a surrogate (meta-)model and what side effects can it have?', a: 'A cheap model (classification/regression) approximating an expensive real-world problem. Side effects: bias, large confidence intervals, incorrect optimum.' },
      { q: 'True vs. empirical error rate?', a: 'True: error on the whole population, usually unknown. Empirical: (1/n) Σ error(obs i) on the data at hand; → true error as n → ∞.' },
      { q: 'Notation: z<sub>i</sub>?', a: 'One row of data set Z: z<sub>i</sub> = (y<sub>i</sub>, x<sub>i1</sub>, …, x<sub>ip</sub>).' },
      { q: 'Fitness function vs. surrogate model?', a: 'f: 𝒳 → 𝒴 is the true unknown function with f(x<sub>i</sub>) = y<sub>i</sub>; the surrogate f̂ approximates it, ŷ<sub>i</sub> = f̂(x<sub>i</sub>), judged by a loss L(y<sub>i</sub>, ŷ<sub>i</sub>).' },
      { q: 'Formula of the MSE?', a: 'mse(y, ŷ) = (1/n) Σ<sub>i=1</sub><sup>n</sup> (y<sub>i</sub> − ŷ<sub>i</sub>)²' },
      { q: 'Apparent error / resubstitution error?', a: 'Loss measured on the same data used for training — usually too optimistic (e.g. 1-NN: always perfect).' },
      { q: 'Generalization error?', a: 'The model\'s performance on data not used for training; estimated with a separate test set or resampling.' },
      { q: 'Under- vs overfitting on the train/test error curve?', a: 'Training error falls with complexity; test error is U-shaped. Left of the minimum = underfitting, right = overfitting (gap between train and test grows).' },
      { q: 'Holdout: definition, typical ratio, mlr3 call?', a: 'Split once randomly into train/test; 50–90 % training; rsmp("holdout", ratio = 4/5).' },
      { q: 'Main problems of holdout?', a: 'Sensitive to the split (high variance), needs a large data set; trade-off: more training data → less test data.' },
      { q: 'Basic resampling loop?', a: 'For each fold i: train f̂ on Z<sub>train</sub><sup>(i)</sup>, predict Z<sub>test</sub><sup>(i)</sup> = Z \\ Z<sub>train</sub><sup>(i)</sup>, compute averaged loss L<sup>(i)</sup>; aggregate the L<sup>(i)</sup> (usually mean).' },
      { q: 'What does the quality of a resampling error depend on?', a: 'Selection of train/test data, their sizes relative to the original data, the number of folds, and similarity of training, test and original data.' },
      { q: 'k-fold CV in one sentence + mlr3?', a: 'Split randomly into k equal blocks; each block is test exactly once, the other k − 1 train. rsmp("cv", folds = 5).' },
      { q: 'Common choices for k, and data-driven ones?', a: 'k = 5, 10, n (LOO). Daily data k = 7, monthly data k = 12.' },
      { q: 'LOO properties?', a: 'k = n, each observation its own block; deterministic; n models on n − 1 observations each (expensive). rsmp("loo").' },
      { q: 'Repeated CV?', a: 'k-fold CV repeated with different fold assignments; aggregate over replications and folds. rsmp("repeated_cv", repeats = 5, folds = 10) = 50 iterations.' },
      { q: 'Bootstrap (e0): how are train and test formed?', a: 'Draw n observations with replacement → in-bag training set; never-drawn observations → out-of-bag test set. rsmp("bootstrap", repeats = 200).' },
      { q: 'Derive the 63.2 %.', a: 'P(obs not drawn in one draw) = 1 − 1/n; in n draws: (1 − 1/n)<sup>n</sup> → e<sup>−1</sup> ≈ 0.37. So P(in-bag) = 1 − (1 − 1/n)<sup>n</sup> → 1 − e<sup>−1</sup> ≈ 0.63.' },
      { q: 'Remarks on bootstrap?', a: 'B typically 200–1 000; duplicates (some learners can\'t handle them, overemphasis); OOB estimate can be too pessimistic.' },
      { q: 'Subsampling?', a: 'B splits drawn without replacement with a fixed fraction (4/5 or 9/10) as training, rest test; B = 100–1 000. rsmp("subsampling", repeats = 200, ratio = 4/5).' },
      { q: 'Which model do you use after resampling?', a: 'None of the fold models — train one final model on the complete data set.' },
      { q: 'Resampling description vs. instance?', a: 'rsmp(...) defines the strategy independent of data; rsmp(...)$instantiate(task) assigns concrete row ids to train/test ($instance).' },
      { q: '$aggregate() vs $score()?', a: '$aggregate(): overall performance (mean over iterations); $score(): performance per iteration/fold.' },
      { q: 'Benchmark workflow in mlr3?', a: 'design = benchmark_grid(tasks, learners, resamplings); bmr = benchmark(design); bmr$aggregate(); autoplot(bmr).' },
      { q: 'What does the featureless learner do and why use it?', a: 'Ignores features, predicts the majority class (regr: mean). Baseline: a learner that cannot beat it has learned nothing useful.' },
      { q: 'Small data set — which strategies to avoid?', a: 'Holdout, CV with few folds, subsampling with a small ratio.' },
      { q: 'n = 100, 10-fold CV × 10 reps: times trained / tested / train size?', a: '90 / 10 / 90.' }
    ],
    quiz: [
      { type: 'mc', q: 'The apparent (resubstitution) error is…', options: ['the error on an independent test set', 'the loss when training and assessing on the same data — usually too optimistic', 'the OOB error of the bootstrap', 'the true error rate'], answer: 1, explain: 'Same data for training and assessing ⇒ optimistic; e.g. 1-NN predicts training data perfectly.', lens: { food: 'Tasting your own dish.', football: 'Practice completion %.', moto: 'Judging the engine map on the dyno run it was tuned on.' } },
      { type: 'num', q: 'Bootstrap with n = 10: probability that a fixed observation is out-of-bag? (2 decimals)', answer: 0.35, tolerance: 0.005, explain: '(1 − 1/10)<sup>10</sup> = 0.9<sup>10</sup> ≈ 0.35.', lens: { food: 'Draw 10 tasters from 10 regulars, names back in the hat: chance a given regular is never drawn.', football: 'Build a 10-game season by drawing from 10 games with replacement: chance Week 3 never appears.', moto: 'Pull 10 lap slips from a helmet with 10 laps, slip back each time: chance lap 7 is never pulled (an OOB lap).' } },
      { type: 'num', q: 'Asymptotic share of unique original observations in a bootstrap training set (as a decimal, 2 decimals)?', answer: 0.63, tolerance: 0.005, explain: '1 − (1 − 1/n)<sup>n</sup> → 1 − e<sup>−1</sup> ≈ 0.63.' },
      { type: 'num', q: 'n = 100, 10-fold CV with 10 repetitions: how many times is each instance used for training?', answer: 90, tolerance: 0, explain: '9 of 10 folds per repetition × 10 repetitions = 90 (Tutorial 05&06, Ex. 1).', lens: { food: '10 tables, 10 re-seatings: a guest sits in the cooking class at 9 of 10 tables-rounds per seating.', football: 'Each game is film in 9 of 10 cycles, and the rotation is rerun 10 times.', moto: 'Each lap helps tune 9 of the 10 rotation rounds — and the whole rotation runs 10 times.' } },
      { type: 'num', q: 'n = 100, 100 bootstrap repetitions: approximately how many times is each instance in the test (OOB) set?', answer: 37, tolerance: 1, explain: 'P(OOB) ≈ 0.37 ⇒ 100 × 0.37 ≈ 37 (and ≈ 63 times in a training set).' },
      { type: 'num', q: 'rsmp("repeated_cv", repeats = 5, folds = 10) on a task with 846 rows. How many rows does $instance have?', answer: 4230, tolerance: 0, explain: 'Every row gets a fold in each of the 5 repetitions: 846 × 5 = 4 230 (as on the slide).' },
      { type: 'num', q: 'benchmark_grid with 2 tasks, 3 learners and rsmp("bootstrap", repeats = 50). How many resampling iterations (rows) does the BenchmarkResult have?', answer: 300, tolerance: 0, explain: '2 × 3 = 6 resample runs × 50 iterations = 300 rows.' },
      { type: 'num', q: 'res$score() gives classif.ce = 0.28, 0.27, 0.32 for 3 folds. What does res$aggregate() return for the same result? (2 decimals)', answer: 0.29, tolerance: 0.005, explain: 'Default aggregation = arithmetic mean: (0.28 + 0.27 + 0.32)/3 = 0.29.' },
      { type: 'num', q: 'Regression: y = (3, 5, 2), ŷ = (2, 5, 4). Compute the MSE (2 decimals).', answer: 1.67, tolerance: 0.01, explain: '((3−2)² + (5−5)² + (2−4)²)/3 = (1 + 0 + 4)/3 = 1.67.' },
      { type: 'num', q: '5-fold CV on n = 200: size of each training set?', answer: 160, tolerance: 0, explain: '(k−1)/k · n = 4/5 · 200 = 160 (test 40).' },
      { type: 'tf', q: 'Leave-one-out CV is deterministic for a given data set.', answer: true, explain: 'Every observation is its own block; there is no random assignment.' },
      { type: 'tf', q: 'A bootstrap training set contains about 0.63·n rows.', answer: false, explain: 'It has exactly n rows (drawn with replacement); about 63.2 % of the ORIGINAL observations are among them (unique), the rest are duplicates.', lens: { food: 'Mrs. Müller drawn three times still fills three seats.', football: 'A bootstrap season still has 17 games — some are repeats.', moto: 'n slips pulled = n laps in the tuning log; the repeats are copies.' } },
      { type: 'tf', q: 'After 10-fold CV you should deploy the model of the best fold.', answer: false, explain: 'Resampling only assesses; train one final model on the complete data set.', lens: { food: 'You do not serve the round-3 dish — you cook with everything you learned.', football: 'You do not take the cycle-3 game plan to the playoffs.', moto: 'You do not flash the round-3 map — you tune one final map on all logged laps.' } },
      { type: 'tf', q: 'The stochasticity of resampling estimates is a fundamental disadvantage of resampling.', answer: false, explain: 'Slide 22: it is not a disadvantage — the data set itself is just a sample of the whole data.' },
      { type: 'tf', q: 'rsmp("cv", folds = 5) immediately assigns rows of your data to folds.', answer: false, explain: 'It is only a description (Instantiated: FALSE); $instantiate(task) (or resample()/benchmark()) assigns rows.' },
      { type: 'mc', q: 'In the slide\'s under/overfitting plot (MSE vs k of kNN, k from 15 to 1), what happens to the test error as k decreases to 1?', options: ['It decreases monotonically', 'It first decreases, then increases again', 'It stays constant', 'It increases monotonically'], answer: 1, explain: 'U-shape: underfitting at large k, minimum around k ≈ 3, overfitting at k = 1 — while training error keeps falling.', lens: { food: 'A chef who memorised one critic pleases nobody else.', football: 'A game plan tuned to one opponent wins practice, loses Sundays.', moto: 'A map tuned to one track on one cold morning stutters everywhere else.' } },
      { type: 'mc', q: 'Which data-driven choice of k does the lecture suggest for monthly data?', options: ['k = 5', 'k = 7', 'k = 10', 'k = 12'], answer: 3, explain: 'Daily data k = 7, monthly data k = 12.' },
      { type: 'mc', q: 'Subsampling differs from bootstrap in that…', options: ['it draws without replacement a fixed fraction', 'it uses every observation as test exactly once', 'it is deterministic', 'it draws n observations with replacement'], answer: 0, explain: 'Subsampling = repeated holdout: without replacement, ratio e.g. 4/5 or 9/10.', lens: { food: 'Invite a random 80 % of regulars — nobody twice.', football: 'Pick 80 % of the games as film, no repeats.', moto: 'Pick 80 % of the lap slips and keep them out of the helmet — no duplicates.' } },
      { type: 'mc', q: 'Which typical number of bootstrap repetitions B is stated on the slides?', options: ['5–10', '20–50', '200–1 000', '10 000+'], answer: 2, explain: 'Remarks on bootstrap: common choices B between 200 and 1 000.' },
      { type: 'mc', q: 'On german_credit, classif.featureless reaches classif.bacc = 0.5. Why?', options: ['It predicts randomly', 'It always predicts the majority class: recall 1 for that class, 0 for the other, mean = 0.5', 'Because of bootstrap duplicates', 'Because of a bug'], answer: 1, explain: 'Balanced accuracy = mean of per-class recalls = (1 + 0)/2 = 0.5.', lens: { food: 'The "always schnitzel" cook never pleases the vegetarians.', football: 'Always calling the most common play.', moto: 'The inspector who stamps "pass" on every bike never catches an unsafe one.' } },
      { type: 'multi', q: 'Select ALL statements about holdout that are on the slides.', options: ['Usually 50–90 % of the data used for training', 'Requires a large data set', 'Sensitive to the data split', 'Every observation is tested exactly once', 'rsmp("holdout", ratio = 4/5)'], answer: [0, 1, 2, 4], explain: 'Testing each observation exactly once is k-fold CV, not holdout.' },
      { type: 'multi', q: 'Select ALL remarks on bootstrap from the slides.', options: ['In-bag sample almost certainly contains duplicates', 'Some learners cannot deal with duplicates', 'OOB estimate can be too pessimistic', 'Bootstrap is deterministic', 'Duplicates overemphasize the duplicated observations'], answer: [0, 1, 2, 4], explain: 'Bootstrap is random, not deterministic (LOO is deterministic).' },
      { type: 'multi', q: 'For a SMALL data set, which strategies should you avoid according to the slides?', options: ['Holdout', 'CV with few folds', 'Subsampling with a small ratio', 'Repeated CV with many folds'], answer: [0, 1, 2], explain: 'Small data ⇒ don\'t use holdout, CV with few folds, or subsampling with a small ratio.' },
      { type: 'multi', q: 'Which steps must be included inside the resampling according to best practices?', options: ['Hyperparameter tuning', 'Feature selection', 'Training of the final deployment model', 'All other modeling steps'], answer: [0, 1, 3], explain: 'All modeling steps (incl. tuning, feature selection) belong inside → nested resampling. The final model is trained afterwards on all data.' },
      { type: 'order', q: 'Order the steps of one resampling run.', items: ['Draw training set Z_train^(i) from Z', 'Set Z_test^(i) = Z \\ Z_train^(i)', 'Train f̂ on Z_train^(i)', 'Predict ŷ_test for Z_test^(i)', 'Compute averaged loss L^(i)', 'Aggregate L^(1..k), e.g. mean'], explain: 'This is the "Basic concept of resampling" slide.' },
      { type: 'order', q: 'Order the mlr3 benchmark workflow.', items: ['Define tasks, learners and resampling (tsk/lrn/rsmp)', 'design = benchmark_grid(tasks, learners, resamplings)', 'bmr = benchmark(design)', 'bmr$aggregate()', 'autoplot(bmr)'], explain: 'Prepare → design → execute → aggregate → visualise.' },
      { type: 'mc', q: 'Why does benchmark_grid() make learner comparisons fair?', options: ['It tunes all learners', 'It instantiates the resampling per task, so all learners use identical train/test splits', 'It uses LOO', 'It removes the featureless learner'], answer: 1, explain: 'Same splits ⇒ differences are due to the learners, not to lucky splits.', lens: { food: 'Cook-off on identical tasting panels.', football: 'Coordinators compared on the same schedule.', moto: 'Tuners compared on identical track days, same laps, same weather.' } },
      { type: 'mc', q: 'LOO-CV on n = 100 — compared with 10×10 repeated CV (Tutorial Ex. 1b), which is a disadvantage of LOO?', options: ['Uses too little training data', 'Each instance is tested only once — risky with special instances or stochastic learners', 'Duplicates in the training set', 'It is random'], answer: 1, explain: 'LOO exploits training data maximally but tests each instance once and is inflexible in the number of iterations.' },

      /* ---- v4 visual questions: figures, R code, slide recreations ---- */
      { type: 'mc', q: 'The figure shows every train/test split a resampling strategy produced on a data set with 12 observations (columns = observations, rows = iterations). Which strategy, with which setting, is it?',
        figure: el => qSplits(el, Q_CV4, 12, { label: 'resampling splits, picture 1' }), figureCaption: 'Read the rows: which observations are tested, how often, and how many iterations are there?',
        options: ['Subsampling with 4 repeats, ratio 3/4', 'Holdout with ratio 3/4', '4-fold CV', '3-fold CV'], answer: 2,
        explain: '4 iterations, each testing 3 of the 12 observations, and <b>every observation is tested exactly once</b> (trained on in the other 3 iterations) — the signature of k-fold CV with k = 4 (training size 3/4 · 12 = 9). Subsampling would give overlapping test sets and leave some rows untested; holdout has a single iteration; 3-fold CV would show 3 rows with 4 test observations each.',
        lens: { food: 'Count the tasting rounds, then check how often each regular is tasted by the critic.', football: 'Count the film/test cycles, then check how often each game is the test game.', moto: 'Count the track days, then check how often each lap is timed for the verdict.' } },
      { type: 'mc', q: 'Same kind of picture, again 12 observations and 4 iterations. Which strategy produced these splits?',
        figure: el => qSplits(el, Q_SUB, 12, { label: 'resampling splits, picture 2' }), figureCaption: 'Columns = observations, rows = iterations.',
        options: ['3-fold CV', 'Bootstrap with 4 repeats', 'Holdout with ratio 2/3', 'Subsampling with 4 repeats, ratio 2/3'], answer: 3,
        explain: 'Every row trains on 8 <b>distinct</b> observations (no duplicates ⇒ not bootstrap) and tests the other 4. But the test sets <b>overlap</b>: observations 2 and 11 are tested 3 times, observations 5, 7 and 10 never ⇒ not CV. Several independent random splits without replacement at a fixed ratio = <b>subsampling</b> (bootstrap idea + holdout). A single holdout would be just one row.' },
      { type: 'num', q: 'One bootstrap iteration on a data set with 10 observations: the figure lists the 10 drawn observation numbers in drawing order. How many observations are <b>out-of-bag</b> (OOB) in this iteration?',
        figure: el => qBoot(el), figureCaption: 'Drawing with replacement: an observation can be drawn several times.',
        answer: 3, tolerance: 0,
        explain: 'Drawn (unique): #1, #3, #4, #6, #7, #9, #10 = 7 in-bag observations (#1, #3 and #7 twice each). Never drawn: <b>#2, #5, #8 ⇒ 3 OOB</b> = this iteration\'s test set. The training set still has 10 rows (incl. duplicates). For comparison, theory expects (1 − 1/10)<sup>10</sup> · 10 ≈ 3.49 OOB observations.',
        lens: { food: 'Ten names pulled from a hat of 10 regulars, name back in each time: who never got a seat at the cooking class?', football: 'A 10-game bootstrap "season" drawn from 10 games: which games never made the film package?', moto: 'Ten lap slips pulled from a helmet of 10, slip back each time: which laps never got used for tuning?' } },
      { type: 'mc', q: 'The curve shows a learner\'s expected test error vs. the number of training rows, for a data set of n = 60. Marker A = training size of a holdout with ratio 2/3, marker B = training size of 10-fold CV. Which statement is correct?',
        figure: el => qLearn(el), figureCaption: 'Learning curve; the dashed horizontal line is the error of the final model trained on all 60 rows.',
        options: ['A\'s estimate is more pessimistic than B\'s: A trains on 40 rows, B on 54, both fewer than the final model\'s 60', 'Both estimates are optimistic, because both points lie above the final model\'s line', 'B is more pessimistic than A, because 10-fold CV fits 10 models', 'Neither is biased; the two strategies only differ in variance'], answer: 0,
        explain: 'Resampling estimates the error of a model trained on <em>fewer</em> rows than the final model. Holdout 2/3 → 40 rows, 10-fold CV → 9/10 · 60 = 54 rows. On a falling learning curve, fewer rows = higher error ⇒ both are <b>pessimistic</b> (higher than the final model\'s error), A more so. Hence the slide rule "the training set should not be much smaller than the original data set". The number of fits affects cost and variance, not this bias.' },
      { type: 'multi', q: 'The boxplots show per-fold classification error (classif.ce, lower is better) of three learners on identical 10-fold CV splits. Select ALL correct readings.',
        figure: el => qBox(el), figureCaption: 'Like autoplot(bmr): one box per learner, dots = single iterations.',
        options: ['Learner B has the lowest median error', 'Learner C is the most stable across folds (smallest spread)', 'Learner A wins, because its box sits highest', 'Learner C must be the best learner because it is the most stable', 'Each dot is one resampling iteration, i.e. one row of $score()'], answer: [0, 1, 4],
        explain: 'For classif.ce, <b>lower is better</b>: B\'s median ≈ 0.22 beats C (≈ 0.26) and A (≈ 0.3). C has by far the smallest spread (0.25–0.28), so it is the most <em>stable</em>, but stable ≠ best: B is better in almost every fold. A is worst and also the most variable. Each dot is one iteration\'s score (one row of <code>$score()</code>); the aggregate is their mean.',
        lens: { food: 'Three apprentices, ten tasting rounds each: B gets the fewest complaints; C is the most consistent, but consistently mediocre.', football: 'Three coordinators graded over 10 games on turnovers per drive: B lowest on average; C has the steadiest film but not the best.', moto: 'Three tuners, ten track days, scored by missed shifts: B misses least; C is the most repeatable, but repeatably slower.' } },
      { type: 'mc', q: 'The plot mirrors the lecture\'s under-/overfitting slide: kNN error on training and test data as k shrinks from 15 to 1. At which marker is the model clearly <b>overfitting</b>?',
        figure: el => qOverfit(el), figureCaption: 'Model complexity grows to the right (smaller k = more flexible kNN).',
        options: ['Marker 1 (k = 13)', 'Marker 3 (k = 1)', 'Marker 2 (k = 4)', 'None: test error does not depend on k'], answer: 1,
        explain: 'At k = 1 the training error is 0 (1-NN memorises every training point) while the test error has risen again: a large train–test gap = <b>overfitting</b>. Marker 1 (k = 13) is the underfitting side (both errors high); marker 2 (k = 4) sits near the minimum of the U-shaped test error, the sweet spot.' },
      { type: 'mc', q: 'Suppose the per-fold scores of a 4-fold CV on <code>tsk("sonar")</code> (208 rows) come out as shown below (illustrative output: no seed is set, so your folds differ). What does <code>res$aggregate()</code> return for this ResampleResult?',
        code: 'task = tsk("sonar")\nres = resample(task, lrn("classif.rpart"), rsmp("cv", folds = 4))\nres$score()[, .(iteration, classif.ce)]',
        output: '   iteration classif.ce\n       <int>      <num>\n1:         1  0.2115385\n2:         2  0.2500000\n3:         3  0.1730769\n4:         4  0.2884615',
        options: ['classif.ce ≈ 0.29', 'classif.ce ≈ 0.92', 'classif.ce ≈ 0.23', 'classif.ce ≈ 0.17'], answer: 2,
        explain: '<code>$aggregate()</code> combines the <code>$score()</code> rows into ONE number per measure, by default the mean over iterations: (0.21 + 0.25 + 0.17 + 0.29)/4 = 0.92/4 = <b>0.23</b> (R prints <code>classif.ce 0.2307692</code>). 0.92 is the sum, 0.17/0.29 are the best/worst fold. Each fold tests 208/4 = 52 rows, so the scores are 11/52, 13/52, 9/52, 15/52.' },
      { type: 'mc', q: 'Tutorial 05&06, Ex. 2 setup (print-out abbreviated; its exact layout depends on the mlr3 version). How many rows does <code>bmr$aggregate()</code> return?',
        code: 'task = tsk("german_credit")\nlearners = lrns(c("classif.rpart", "classif.ranger",\n                  "classif.kknn", "classif.featureless"), predict_type = "prob")\ndesign = benchmark_grid(task, learners, rsmp("bootstrap", repeats = 100))\nbmr = benchmark(design)\nbmr',
        output: '<BenchmarkResult> of 400 rows with 4 resampling runs\n nr       task_id          learner_id resampling_id iters warnings errors\n  1 german_credit       classif.rpart     bootstrap   100        0      0\n  2 german_credit      classif.ranger     bootstrap   100        0      0\n  3 german_credit        classif.kknn     bootstrap   100        0      0\n  4 german_credit classif.featureless     bootstrap   100        0      0',
        options: ['400', '4', '1', '100'], answer: 1,
        explain: '<code>$aggregate()</code> gives <b>one row per resample run</b> (task × learner): 1 task × 4 learners = <b>4</b> rows, each holding the mean over its 100 bootstrap iterations (tutorial: ranger acc ≈ 0.76, featureless bacc = 0.5). The "400 rows" are the single iterations (4 × 100) — those are what <code>bmr$score()</code> lists.',
        lens: { food: 'Four cooks × 100 tasting panels = 400 score sheets, but the final ranking board has 4 lines.', football: '4 coordinators × 100 graded cycles = 400 grade rows; the season standings still have 4 lines.', moto: '4 tuners × 100 track days = 400 time sheets; the championship table has 4 lines.' } },
      { type: 'multi', q: 'A bootstrap resampling is instantiated on a task with 10 rows (row ids 1–10). Suppose <code>r$train_set(1)</code> prints the (illustrative, random) ids below. Select ALL row ids in <code>r$test_set(1)</code>.',
        code: 'r = rsmp("bootstrap", repeats = 3)\nr$instantiate(task)      # task has 10 rows\nr$train_set(1)',
        output: ' [1] 1 2 2 4 5 5 5 8 9 9',
        options: ['3', '5', '6', '7', '9', '10'], answer: [0, 2, 3, 5],
        explain: 'The bootstrap training (in-bag) set has n = 10 entries incl. duplicates (2 twice, 5 three times, 9 twice) but only 6 unique rows: 1, 2, 4, 5, 8, 9. The test set is the <b>out-of-bag</b> rows that were never drawn: <b>3, 6, 7, 10</b> (4 of 10 = 0.4, close to the theoretical 0.35). 5 and 9 are duplicated in training, not tested.' },
      { type: 'num', q: 'Use the formula on this slide for a tiny data set with n = 5: what is the probability that a given observation ends up (at least once) in a bootstrap training set? (2 decimals)',
        slide: { ref: 'MDA_06 p. 19', title: 'Bootstrap Sampling', html: '<ul><li>also known as <b>e0-bootstrap</b></li><li>create B samples of training–test splits</li><li>each split: draw randomly <b>with replacement n</b> observations from the original data set (of size n)</li><li>drawn observations = training data of the fold (<b>in-bag</b>)</li><li>non-drawn observations are used for testing (<b>out-of-bag</b>, OOB)</li><li>asymptotically, 63.2 % of the original observations end up (at least once) in a fold\'s training set:</li></ul><div class="formula" data-tex="1 - \\left(1 - \\frac{1}{n}\\right)^{n} \\;\\longrightarrow\\; 1 - e^{-1} \\approx 63.2\\,\\%">1 − (1 − 1/n)<sup>n</sup> → 1 − e<sup>−1</sup> ≈ 63.2 %</div><p><code>&gt; rsmp("bootstrap", repeats = 200)</code></p>' },
        answer: 0.67, tolerance: 0.005,
        explain: 'P(not drawn in one draw) = 1 − 1/5 = 0.8; in 5 independent draws: 0.8<sup>5</sup> ≈ 0.33. So P(in-bag) = 1 − 0.33 = <b>0.67</b>. For small n the value is a bit above the limit 1 − e<sup>−1</sup> ≈ 0.63; it falls toward it as n grows.',
        lens: { food: '5 regulars, 5 draws from the hat with names put back: chance a given regular cooks in class at least once.', football: '5 games, 5 draws with replacement: chance Week 2 makes the film package at least once.', moto: '5 laps, 5 slips pulled with replacement: chance lap 3 is used for tuning at least once.' } },
      { type: 'num', q: 'A colleague runs the call from this slide on a data set with n = 250 rows. How many rows are in the <b>test</b> set of each iteration?',
        slide: { ref: 'MDA_06 p. 21', title: 'Subsampling', html: '<ul><li>combines the concepts of <b>bootstrap</b> and <b>holdout</b></li><li>create B samples of training–test splits</li><li>each split: draw randomly <b>without replacement</b> a predefined fraction of the original data set → training set of the fold</li><li>items that were not drawn → corresponding test set</li><li>common split ratios: 4/5 and 9/10</li><li>common numbers of subsamples: 100 to 1 000</li></ul><p><code>&gt; rsmp("subsampling", repeats = 200, ratio = 4/5)</code></p>' },
        answer: 50, tolerance: 0,
        explain: 'ratio = 4/5 ⇒ 4/5 · 250 = 200 distinct training rows (no duplicates, drawn without replacement), the remaining 250 − 200 = <b>50</b> rows are the test set. This is repeated 200 times with fresh random splits, so test sets can overlap between iterations.' },
      { type: 'tf', q: 'True or false: the bullet "Usually underestimates performance of final model" means the bootstrap (OOB) estimate tends to be <em>pessimistic</em>, i.e. the estimated error is typically higher than the error the final model (trained on all n rows) will really have.',
        slide: { ref: 'Tutorial 05&06, Ex. 1(b) solution', title: 'Advantages and disadvantages of the resampling strategies (n = 100)', html: '<table><tr><th>strategy</th><th>remarks</th></tr><tr><td>Repeated CV</td><td>+ trains and tests multiple times on each instance<br>− may leave some potential training data untapped compared to LOO-CV</td></tr><tr><td>LOO-CV</td><td>+ exploits the training data as much as possible each iteration<br>− inflexible regarding the number of iterations<br>− tests each instance only once (bad with "special" instances or a stochastic learner)</td></tr><tr><td>Bootstrap</td><td>+ most flexible for scaling the assessment up / down<br>− duplicates may be problematic for some learners<br>− usually underestimates performance of the final model</td></tr></table>' },
        answer: true,
        explain: 'True. Each bootstrap model learns from only ≈ 63.2 % unique observations, so it is weaker than the final model trained on all data: its OOB error is too high, i.e. performance is <b>under</b>estimated. MDA_06 p. 20 says the same: "OOB sample can be too pessimistic (underfitting)".' }
    ],
    glossary: [
      { term: 'Surrogate / meta-model', def: 'Cheap model (f̂) approximating an expensive real-world problem (f).' },
      { term: 'Fitness function f', def: 'The true, unknown mapping 𝒳 → 𝒴 with f(x_i) = y_i.' },
      { term: 'Loss function L(y, ŷ)', def: 'Measures how far a prediction is from the truth; e.g. squared error for MSE.' },
      { term: 'True error rate', def: 'Error on the whole population; usually unknown.' },
      { term: 'Empirical error rate', def: '(1/n) Σ error(observation i) on the available data.' },
      { term: 'Apparent / resubstitution error', def: 'Loss when the same data is used for training and assessing; optimistic.' },
      { term: 'Generalization error', def: 'Performance on data not used for training.' },
      { term: 'Overfitting', def: 'Model adapts too well to the training data (noise); low train, high test error.' },
      { term: 'Underfitting', def: 'Model too simple; high error on training and test data.' },
      { term: 'Holdout', def: 'Single random train/test split (rsmp("holdout", ratio)).' },
      { term: 'Resampling', def: 'Repeatedly splitting data into disjoint train/test sets and aggregating the test losses.' },
      { term: 'Fold', def: 'One train-test split / iteration of a resampling strategy.' },
      { term: 'k-fold CV', def: 'k blocks, each the test set exactly once (rsmp("cv", folds = k)).' },
      { term: 'LOO', def: 'Leave-one-out CV: k = n; deterministic; n fits (rsmp("loo")).' },
      { term: 'Repeated CV', def: 'k-fold CV repeated with new fold assignments (rsmp("repeated_cv", repeats, folds)).' },
      { term: 'Bootstrap (e0)', def: 'Draw n with replacement → in-bag train; rest OOB test (rsmp("bootstrap", repeats)).' },
      { term: 'Out-of-bag (OOB)', def: 'Observations not drawn in a bootstrap sample; ≈ 36.8 % asymptotically.' },
      { term: 'Subsampling', def: 'Repeated holdout without replacement with a fixed ratio (rsmp("subsampling", repeats, ratio)).' },
      { term: 'Nested resampling', def: 'Running tuning/feature selection inside each outer resampling iteration.' },
      { term: 'Resampling instance', def: 'Concrete assignment of row ids to train/test sets via $instantiate(task).' },
      { term: 'ResampleResult', def: 'Output of resample(); $aggregate(), $score().' },
      { term: 'BenchmarkResult', def: 'Output of benchmark(design); $aggregate(), autoplot().' },
      { term: 'Featureless learner', def: 'Baseline ignoring all features; predicts majority class / mean.' },
      { term: 'Balanced accuracy', def: 'Mean of per-class recalls; 0.5 for a majority-class predictor in binary tasks.' }
    ]
  });
})();
