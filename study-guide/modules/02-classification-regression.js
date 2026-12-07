/* Module 02 — kNN, ROC & Regression Metrics (MDA_03 General Concepts Part 2 · Tutorial 02) */
(function () {
  'use strict';

  /* ---------- shared helpers (module-private) ---------- */
  const narrow = W => W < 520;
  function txt(SG, x, y, s, a) {
    const o = Object.assign({ x, y, 'font-size': 12, fill: 'var(--ink)' }, a || {});
    if (a && a.fill && !o.style) o.style = 'fill:' + a.fill;   // beat stylesheet text fills for coloured legends
    return SG.svg('text', o, s);
  }
  function lensNames(SG) {
    const l = SG.lens();
    if (l === 'food') return { pos: 'spoiled', neg: 'fresh', score: 'spoilage score', x1: 'sourness', x2: 'off-smell', A: 'fresh', B: 'spoiled', resp: 'portion weight (g)', feat: 'cook time' };
    if (l === 'football') return { pos: 'starter', neg: 'bust', score: 'draft grade', x1: 'speed score', x2: 'college production', A: 'bust', B: 'starter', resp: 'rushing yards', feat: 'carries' };
    if (l === 'moto') return { pos: 'unsafe', neg: 'safe', score: 'risk score', x1: 'brake-pad wear', x2: 'tyre wear', A: 'safe', B: 'unsafe', resp: 'lap time (s)', feat: 'laps on these tyres' };
    return { pos: 'positive', neg: 'negative', score: 'score p̂(x)', x1: 'x₁', x2: 'x₂', A: 'class A', B: 'class B', resp: 'target y', feat: 'feature x' };
  }
  function axes(SG, s, sx, sy, W, x0, x1, y0, y1, opts) {
    const g = SG.svg('g', {});
    g.appendChild(SG.svg('line', { x1: sx(x0), y1: sy(y0), x2: sx(x1), y2: sy(y0), stroke: 'var(--muted)' }));
    g.appendChild(SG.svg('line', { x1: sx(x0), y1: sy(y0), x2: sx(x0), y2: sy(y1), stroke: 'var(--muted)' }));
    if (!narrow(W) && opts && opts.ticks) {
      opts.ticks.x.forEach(t => g.appendChild(txt(SG, sx(t), sy(y0) + 14, String(t), { 'text-anchor': 'middle', fill: 'var(--muted)' })));
      opts.ticks.y.forEach(t => g.appendChild(txt(SG, sx(x0) - 5, sy(t) + 4, String(t), { 'text-anchor': 'end', fill: 'var(--muted)' })));
    }
    s.appendChild(g);
  }
  // AUC via Mann-Whitney (ties count 1/2)
  function aucOf(data) {
    const P = data.filter(d => d.y === 1), N = data.filter(d => d.y === 0);
    let s = 0;
    P.forEach(p => N.forEach(n => { s += p.p > n.p ? 1 : p.p === n.p ? 0.5 : 0; }));
    return s / (P.length * N.length);
  }
  function rocPoints(data) {
    const ts = [Infinity].concat(Array.from(new Set(data.map(d => d.p))).sort((a, b) => b - a));
    const P = data.filter(d => d.y === 1).length, N = data.length - P;
    return ts.map(t => {
      let tp = 0, fp = 0;
      data.forEach(d => { if (d.p >= t) { if (d.y === 1) tp++; else fp++; } });
      return { t, tpr: tp / P, fpr: fp / N };
    });
  }
  function cm(data, t) {
    let TP = 0, FP = 0, FN = 0, TN = 0;
    data.forEach(d => { const pr = d.p >= t; if (pr && d.y === 1) TP++; else if (pr) FP++; else if (d.y === 1) FN++; else TN++; });
    return { TP, FP, FN, TN };
  }
  const div0 = (a, b) => (b === 0 ? NaN : a / b);
  const FLIGHTS = [[1, .92], [0, .45], [1, .78], [1, .68], [0, .57], [0, .55], [1, .80], [0, .42], [1, .55], [0, .28], [1, .68], [0, .08]].map((a, i) => ({ y: a[0], p: a[1], id: i + 1 }));

  /* ---------- VIZ 1: kNN decision boundary ---------- */
  function mountKNN(el, SG) {
    const r = SG.rng(7);
    const pts = [];
    const blob = (cx, cy, sd, n, c) => { for (let i = 0; i < n; i++) pts.push({ x: Math.max(0.2, Math.min(9.8, cx + sd * SG.randn(r))), y: Math.max(0.2, Math.min(9.8, cy + sd * SG.randn(r))), c }); };
    blob(3, 3, 1.1, 18, 0); blob(7, 7, 1.1, 18, 0); blob(3, 7.2, 1.1, 18, 1); blob(7.2, 3, 1.0, 18, 1);
    pts.push({ x: 5, y: 5.2, c: 1 }, { x: 2.5, y: 6.3, c: 0 }, { x: 7.8, y: 3.6, c: 0 }, { x: 6.6, y: 7.5, c: 1 });
    let k = 5, metric = 'euclid', scaleMode = 'equal', q = { x: 5.2, y: 4.2 };
    const fy = () => (scaleMode === 'equal' ? 1 : 10);
    const dist = (a, b) => { const dx = a.x - b.x, dy = (a.y - b.y) * fy(); return metric === 'euclid' ? Math.sqrt((dx * dx + dy * dy) / 2) : (Math.abs(dx) + Math.abs(dy)) / 2; };
    function knn(p) {
      const d = pts.map(t => ({ t, d: dist(p, t) })).sort((a, b) => a.d - b.d).slice(0, k);
      const votes = [0, 0]; d.forEach(o => votes[o.t.c]++);
      let cls = votes[1] > votes[0] ? 1 : votes[0] > votes[1] ? 0 : d[0].t.c; // tie -> nearest neighbour's class
      return { nb: d, votes, cls, tie: votes[0] === votes[1] };
    }
    const info = SG.h('div', { class: 'note' });
    let geom = null;
    const f = SG.fig(el, (s, W, H) => {
      const L = lensNames(SG);
      const m = { l: narrow(W) ? 22 : 34, r: 8, t: 10, b: narrow(W) ? 22 : 30 };
      const sx = SG.scale([0, 10], [m.l, W - m.r]), sy = SG.scale([0, 10], [H - m.b, m.t]);
      geom = { sx, sy };
      const nx = Math.max(20, Math.round((W - m.l - m.r) / 11)), ny = Math.max(16, Math.round((H - m.t - m.b) / 11));
      const cw = (W - m.l - m.r) / nx, ch = (H - m.t - m.b) / ny;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const p = { x: sx.invert(m.l + (i + 0.5) * cw), y: sy.invert(m.t + (j + 0.5) * ch) };
        const res = knn(p);
        s.appendChild(SG.svg('rect', { x: m.l + i * cw, y: m.t + j * ch, width: cw + 0.5, height: ch + 0.5, fill: res.cls ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': 0.16 }));
      }
      axes(SG, s, sx, sy, W, 0, 10, 0, 10, { ticks: { x: [0, 5, 10], y: [0, 5, 10] } });
      s.appendChild(txt(SG, (m.l + W) / 2, H - 4, L.x1 + (narrow(W) ? '' : ' (feature 1)'), { 'text-anchor': 'middle' }));
      s.appendChild(txt(SG, 12, (H - m.b) / 2, L.x2, { transform: `rotate(-90 12 ${(H - m.b) / 2})`, 'text-anchor': 'middle' }));
      const res = knn(q);
      res.nb.forEach(o => s.appendChild(SG.svg('line', { x1: sx(q.x), y1: sy(q.y), x2: sx(o.t.x), y2: sy(o.t.y), stroke: 'var(--ink)', 'stroke-opacity': 0.5, 'stroke-dasharray': '3 2' })));
      pts.forEach(p => {
        const isNb = res.nb.some(o => o.t === p);
        if (p.c === 0) s.appendChild(SG.svg('circle', { cx: sx(p.x), cy: sy(p.y), r: isNb ? 6 : 4, fill: 'var(--c1)', stroke: isNb ? 'var(--ink)' : 'none', 'stroke-width': 2 }));
        else s.appendChild(SG.svg('rect', { x: sx(p.x) - (isNb ? 5.5 : 4), y: sy(p.y) - (isNb ? 5.5 : 4), width: isNb ? 11 : 8, height: isNb ? 11 : 8, fill: 'var(--c2)', stroke: isNb ? 'var(--ink)' : 'none', 'stroke-width': 2 }));
      });
      s.appendChild(SG.svg('path', { d: `M${sx(q.x) - 8},${sy(q.y)}h16M${sx(q.x)},${sy(q.y) - 8}v16`, stroke: 'var(--ink)', 'stroke-width': 3 }));
      s.appendChild(SG.svg('circle', { cx: sx(q.x), cy: sy(q.y), r: 9, fill: 'none', stroke: res.cls ? 'var(--c2)' : 'var(--c1)', 'stroke-width': 3 }));
      info.innerHTML = `<b>Query point</b> (${SG.fmt(q.x, 1)}, ${SG.fmt(q.y, 1)}) · k = ${k}: votes <b>${res.votes[0]} × ${L.A}</b> (circles) vs <b>${res.votes[1]} × ${L.B}</b> (squares) → predicted <b>${res.cls ? L.B : L.A}</b>` +
        `${res.tie ? ' <em>(tie! broken by the single nearest neighbour)</em>' : ''}; p̂(${L.B}) = ${res.votes[1]}/${k} = ${SG.fmt(res.votes[1] / k, 2)}.` +
        (scaleMode !== 'equal' ? ' <b>Feature 2 is in ×10 units</b> → it dominates the distance, the boundary turns into horizontal bands.' : '');
    }, { height: 360, label: 'kNN decision boundary' });
    f.svg.style.cursor = 'crosshair';
    f.svg.addEventListener('click', e => {
      if (!geom) return; const rc = f.svg.getBoundingClientRect();
      q = { x: Math.max(0, Math.min(10, geom.sx.invert(e.clientX - rc.left))), y: Math.max(0, Math.min(10, geom.sy.invert(e.clientY - rc.top))) };
      f.redraw();
    });
    el.appendChild(SG.controls(
      SG.slider({ label: 'k (neighbours)', min: 1, max: 25, value: k, onInput: v => { k = v; f.redraw(); } }),
      SG.select({ label: 'distance', value: metric, options: [{ value: 'euclid', label: 'Euclidean (L2)' }, { value: 'manh', label: 'Manhattan (L1)' }], onChange: v => { metric = v; f.redraw(); } }),
      SG.select({ label: 'feature scaling', value: scaleMode, options: [{ value: 'equal', label: 'scaled (equal units)' }, { value: 'x10', label: 'NOT scaled: feature 2 ×10' }], onChange: v => { scaleMode = v; f.redraw(); } })
    ));
    el.appendChild(info);
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------- VIZ 2: threshold → confusion matrix → ROC ---------- */
  function mountROC(el, SG) {
    const r = SG.rng(21);
    const sim = [];
    for (let i = 0; i < 40; i++) sim.push({ y: 1, p: Math.max(0.01, Math.min(0.99, 0.64 + 0.16 * SG.randn(r))) });
    for (let i = 0; i < 40; i++) sim.push({ y: 0, p: Math.max(0.01, Math.min(0.99, 0.38 + 0.16 * SG.randn(r))) });
    sim.forEach(d => { d.p = Math.round(d.p * 100) / 100; d.j = r(); });
    FLIGHTS.forEach(d => { d.j = ((d.id * 37) % 11) / 11; });
    let data = sim, t = 0.5;
    const out = SG.h('div', {});
    const f1 = SG.fig(el, (s, W, H) => {
      const L = lensNames(SG);
      const m = { l: narrow(W) ? 54 : 70, r: 10, t: 8, b: 26 };
      const sx = SG.scale([0, 1], [m.l, W - m.r]);
      const rowY = { 1: m.t + (H - m.t - m.b) * 0.27, 0: m.t + (H - m.t - m.b) * 0.75 };
      s.appendChild(SG.svg('rect', { x: sx(t), y: m.t, width: Math.max(0, sx(1) - sx(t)), height: H - m.t - m.b, fill: 'var(--accent)', 'fill-opacity': 0.1 }));
      s.appendChild(SG.svg('line', { x1: sx(0), x2: sx(1), y1: H - m.b, y2: H - m.b, stroke: 'var(--muted)' }));
      [0, 0.25, 0.5, 0.75, 1].forEach(v => s.appendChild(txt(SG, sx(v), H - m.b + 14, String(v), { 'text-anchor': 'middle', fill: 'var(--muted)' })));
      s.appendChild(txt(SG, 4, rowY[1] + 4, 'true ' + L.pos));
      s.appendChild(txt(SG, 4, rowY[0] + 4, 'true ' + L.neg));
      const band = (H - m.t - m.b) * 0.18;
      data.forEach(d => {
        const cx = sx(d.p), cy = rowY[d.y] + (d.j - 0.5) * band * 1.6, predPos = d.p >= t;
        const correct = predPos === (d.y === 1);
        s.appendChild(SG.svg(d.y ? 'rect' : 'circle', d.y ? { x: cx - 4, y: cy - 4, width: 8, height: 8, fill: 'var(--c2)', stroke: correct ? 'none' : 'var(--bad)', 'stroke-width': 2 } : { cx, cy, r: 4, fill: 'var(--c1)', stroke: correct ? 'none' : 'var(--bad)', 'stroke-width': 2 }));
      });
      s.appendChild(SG.svg('line', { x1: sx(t), x2: sx(t), y1: m.t, y2: H - m.b, stroke: 'var(--ink)', 'stroke-width': 2 }));
      s.appendChild(txt(SG, Math.min(sx(t) + 4, W - 120), m.t + 12, `θ = ${SG.fmt(t, 2)} → predict ${L.pos}`, { 'font-weight': 'bold' }));
    }, { height: 200, label: 'score distributions with threshold' });
    const f2 = SG.fig(el, (s, W, H) => {
      const side = Math.min(W - 60, H - 40), m = { l: (W - side) / 2, t: 10 };
      const sx = SG.scale([0, 1], [m.l, m.l + side]), sy = SG.scale([0, 1], [m.t + side, m.t]);
      const roc = rocPoints(data);
      const area = 'M' + roc.map(p => `${sx(p.fpr)},${sy(p.tpr)}`).join('L') + `L${sx(1)},${sy(0)}L${sx(0)},${sy(0)}Z`;
      s.appendChild(SG.svg('path', { d: area, fill: 'var(--c3)', 'fill-opacity': 0.15 }));
      s.appendChild(SG.svg('rect', { x: sx(0), y: sy(1), width: side, height: side, fill: 'none', stroke: 'var(--grid)' }));
      s.appendChild(SG.svg('line', { x1: sx(0), y1: sy(0), x2: sx(1), y2: sy(1), stroke: 'var(--muted)', 'stroke-dasharray': '5 4' }));
      s.appendChild(SG.svg('path', { d: 'M' + roc.map(p => `${sx(p.fpr)},${sy(p.tpr)}`).join('L'), fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2.5 }));
      const c = cm(data, t), P = c.TP + c.FN, N = c.FP + c.TN;
      s.appendChild(SG.svg('circle', { cx: sx(c.FP / N), cy: sy(c.TP / P), r: 7, fill: 'var(--accent)', stroke: 'var(--ink)', 'stroke-width': 2 }));
      s.appendChild(txt(SG, sx(0.5), m.t + side + 24, 'FPR (1 − specificity)', { 'text-anchor': 'middle' }));
      s.appendChild(txt(SG, sx(0) - 8, sy(0.5), 'TPR', { 'text-anchor': 'end' }));
      s.appendChild(txt(SG, sx(0.55), sy(0.2), 'AUC = ' + SG.fmt(aucOf(data), 3), { 'font-weight': 'bold' }));
      s.appendChild(txt(SG, sx(0.02), sy(0.97), 'ideal (0,1)', { fill: 'var(--muted)' }));
      s.appendChild(SG.svg('circle', { cx: sx(0), cy: sy(1), r: 4, fill: 'var(--good)' }));
    }, { height: 300, label: 'ROC curve' });
    function upd() {
      const L = lensNames(SG), c = cm(data, t);
      const tpr = div0(c.TP, c.TP + c.FN), fpr = div0(c.FP, c.FP + c.TN), prec = div0(c.TP, c.TP + c.FP), acc = (c.TP + c.TN) / data.length, f1v = div0(2 * c.TP, 2 * c.TP + c.FP + c.FN);
      out.innerHTML = `<table><tr><th></th><th>true ${L.pos}</th><th>true ${L.neg}</th></tr>` +
        `<tr><th>pred. ${L.pos}</th><td><b>TP = ${c.TP}</b></td><td>FP = ${c.FP}</td></tr>` +
        `<tr><th>pred. ${L.neg}</th><td>FN = ${c.FN}</td><td><b>TN = ${c.TN}</b></td></tr></table>` +
        `<p>TPR (recall) = ${c.TP}/${c.TP + c.FN} = <b>${SG.fmt(tpr, 3)}</b> · FPR = ${c.FP}/${c.FP + c.TN} = <b>${SG.fmt(fpr, 3)}</b> · TNR = <b>${SG.fmt(1 - fpr, 3)}</b> · precision = ${c.TP}/${c.TP + c.FP} = <b>${Number.isFinite(prec) ? SG.fmt(prec, 3) : "undefined (0/0)"}</b> · accuracy = <b>${SG.fmt(acc, 3)}</b> · F1 = <b>${SG.fmt(f1v, 3)}</b>. Red outlines = misclassified. Rule: predict ${L.pos} if p̂ ≥ θ.</p>`;
      f1.redraw(); f2.redraw();
    }
    el.appendChild(SG.controls(
      SG.slider({ label: 'threshold θ', min: 0, max: 1, step: 0.01, value: t, format: v => v.toFixed(2), onInput: v => { t = v; upd(); } }),
      SG.select({ label: 'data', value: 'sim', options: [{ value: 'sim', label: 'simulated (40 + 40)' }, { value: 'fl', label: 'Tutorial 02 flights (12)' }], onChange: v => { data = v === 'sim' ? sim : FLIGHTS; upd(); } })
    ));
    el.appendChild(out);
    upd();
    const un = SG.onLens(upd);
    return () => { un(); f1.destroy(); f2.destroy(); };
  }

  /* ---------- VIZ 3: SSTot / SSReg / SSRes squares ---------- */
  function mountSS(el, SG) {
    const xs = [0.6, 1.4, 2.1, 2.9, 3.6, 4.4, 5.1, 5.9, 6.6, 7.4];
    const r = SG.rng(3);
    const ys = xs.map(x => +(-4 + 0.8 * x + 1.1 * SG.randn(r)).toFixed(2));
    const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
    const b1 = sxy / sxx, b0 = my - b1 * mx;
    let slope = 0.3, icpt = -2.5, show = { tot: false, reg: false, res: true };
    const out = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const L = lensNames(SG);
      const xr = [0, 8], yr = [-9, 3.5];
      const m = { l: 30, r: 10, t: 10, b: 24 };
      const u = Math.min((W - m.l - m.r) / (xr[1] - xr[0]), (H - m.t - m.b) / (yr[1] - yr[0]));
      const ox = m.l + ((W - m.l - m.r) - u * (xr[1] - xr[0])) / 2;
      const sx = x => ox + (x - xr[0]) * u, sy = y => m.t + (yr[1] - y) * u;
      s.appendChild(SG.svg('line', { x1: sx(0), x2: sx(8), y1: sy(yr[0]), y2: sy(yr[0]), stroke: 'var(--muted)' }));
      s.appendChild(SG.svg('line', { x1: sx(0), x2: sx(0), y1: sy(yr[0]), y2: sy(yr[1]), stroke: 'var(--muted)' }));
      s.appendChild(txt(SG, sx(4), sy(yr[0]) + 16, L.feat, { 'text-anchor': 'middle' }));
      const yh = xs.map(x => icpt + slope * x);
      const sq = (x, ya, yb, col) => {
        const side = Math.abs(ya - yb); if (side < 1e-9) return;
        const left = x + side > 8 ? x - side : x;
        s.appendChild(SG.svg('rect', { x: sx(left), y: sy(Math.max(ya, yb)), width: side * u, height: side * u, fill: col, 'fill-opacity': 0.18, stroke: col }));
      };
      xs.forEach((x, i) => {
        if (show.tot) sq(x, ys[i], my, 'var(--c4)');
        if (show.reg) sq(x, yh[i], my, 'var(--c3)');
        if (show.res) sq(x, ys[i], yh[i], 'var(--c5)');
      });
      s.appendChild(SG.svg('line', { x1: sx(0), x2: sx(8), y1: sy(my), y2: sy(my), stroke: 'var(--muted)', 'stroke-dasharray': '6 4' }));
      s.appendChild(txt(SG, sx(8) - 2, sy(my) - 4, 'ȳ (mean)', { 'text-anchor': 'end', fill: 'var(--muted)' }));
      s.appendChild(SG.svg('line', { x1: sx(0), x2: sx(8), y1: sy(icpt), y2: sy(icpt + slope * 8), stroke: 'var(--c1)', 'stroke-width': 2.5 }));
      xs.forEach((x, i) => {
        s.appendChild(SG.svg('line', { x1: sx(x), x2: sx(x), y1: sy(ys[i]), y2: sy(yh[i]), stroke: 'var(--c5)', 'stroke-width': 1.5 }));
        s.appendChild(SG.svg('circle', { cx: sx(x), cy: sy(ys[i]), r: 4.5, fill: 'var(--ink)' }));
        s.appendChild(SG.svg('circle', { cx: sx(x), cy: sy(yh[i]), r: 3, fill: 'var(--c1)' }));
      });
      let tot = 0, reg = 0, res = 0;
      xs.forEach((x, i) => { tot += (ys[i] - my) ** 2; reg += (yh[i] - my) ** 2; res += (ys[i] - yh[i]) ** 2; });
      const r2 = 1 - res / tot;
      out.innerHTML = `ŷ = ${SG.fmt(icpt, 2)} + ${SG.fmt(slope, 2)}·x · <span style="color:var(--c4)">■ SSTot = ${SG.fmt(tot, 2)}</span> · <span style="color:var(--c3)">■ SSReg = ${SG.fmt(reg, 2)}</span> · <span style="color:var(--c5)">■ SSRes = ${SG.fmt(res, 2)}</span><br>` +
        `<b>R² = 1 − SSRes/SSTot = 1 − ${SG.fmt(res, 2)}/${SG.fmt(tot, 2)} = ${SG.fmt(r2, 3)}</b>${r2 < 0 ? ' <b style="color:var(--bad)">(negative: worse than always predicting ȳ!)</b>' : ''} · SSReg + SSRes = ${SG.fmt(reg + res, 2)} ` +
        (Math.abs(reg + res - tot) < 0.01 ? '= SSTot ✔ (least-squares fit)' : '≠ SSTot (the decomposition only holds for the least-squares line with intercept)') +
        ` · MSE = ${SG.fmt(res / n, 3)}, RMSE = ${SG.fmt(Math.sqrt(res / n), 3)}. Least squares: ŷ = ${SG.fmt(b0, 2)} + ${SG.fmt(b1, 2)}·x.`;
    }, { height: 360, label: 'sums of squares as real squares' });
    const sl1 = SG.slider({ label: 'slope β₁', min: -1, max: 2, step: 0.01, value: slope, format: v => v.toFixed(2), onInput: v => { slope = v; f.redraw(); } });
    const sl0 = SG.slider({ label: 'intercept β₀', min: -7, max: 2, step: 0.01, value: icpt, format: v => v.toFixed(2), onInput: v => { icpt = v; f.redraw(); } });
    const setSl = (lab, v) => { const inp = lab.querySelector('input'); inp.value = v; inp.dispatchEvent(new Event('input')); };
    const tog = (key, label) => SG.button(label, e => { show[key] = !show[key]; e.currentTarget.classList.toggle('primary', show[key]); f.redraw(); }, { kind: show[key] ? 'primary' : 'ghost' });
    el.appendChild(SG.controls(sl1, sl0,
      tog('tot', 'SSTot squares'), tog('reg', 'SSReg squares'), tog('res', 'SSRes squares'),
      SG.button('Fit least squares', () => { setSl(sl1, b1.toFixed(2)); setSl(sl0, b0.toFixed(2)); slope = +b1.toFixed(2); icpt = +b0.toFixed(2); f.redraw(); }, { kind: 'primary' }),
      SG.button('Predict the mean (flat line)', () => { setSl(sl1, 0); setSl(sl0, my.toFixed(2)); slope = 0; icpt = +my.toFixed(2); f.redraw(); })
    ));
    el.appendChild(out);
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  // rows: [tex, value string, plain fallback] → one formula card, KaTeX-rendered if available
  function texRows(SG, rows) {
    const K = window.katex;
    return '<div class="formula">' + rows.map(([tex, v, plain]) => {
      if (K) { try { return K.renderToString(tex + ' = \\mathbf{' + (/^[-0-9.]+$/.test(v) ? v : '\\text{' + v + '}') + '}', { throwOnError: false }); } catch (e) { /* fall through */ } }
      return plain + ' = <b>' + v + '</b>';
    }).join('<br>') + '</div>';
  }

  /* ---------- VIZ 4: metrics calculator ---------- */
  function mountCalc(el, SG) {
    const vals = { TP: 4, FP: 0, FN: 2, TN: 4 };
    const inputs = {};
    const out = SG.h('div', {});
    const row = SG.h('div', { class: 'sg-controls' });
    ['TP', 'FP', 'FN', 'TN'].forEach(k => {
      const inp = SG.h('input', { type: 'number', min: 0, step: 1, value: vals[k], style: { width: '5em' } });
      inp.addEventListener('input', () => { vals[k] = Math.max(0, Math.round(+inp.value || 0)); calc(); });
      inputs[k] = inp;
      row.appendChild(SG.h('label', { class: 'sg-select' }, SG.h('span', { class: 'sg-lab' }, k), inp));
    });
    const preset = (o) => () => { Object.assign(vals, o); Object.keys(o).forEach(k => { inputs[k].value = o[k]; }); calc(); };
    el.appendChild(row);
    el.appendChild(SG.controls(
      SG.button('Tutorial Ex. 1 (spam)', preset({ TP: 4, FP: 0, FN: 2, TN: 4 })),
      SG.button('Flights θ = 0.5', preset({ TP: 6, FP: 2, FN: 0, TN: 4 })),
      SG.button('Imbalanced: always predict negative', preset({ TP: 0, FP: 0, FN: 10, TN: 990 }))
    ));
    el.appendChild(out);
    function calc() {
      const { TP, FP, FN, TN } = vals, n = TP + FP + FN + TN, f = x => Number.isFinite(x) ? SG.fmt(x, 4) : 'undefined (0/0)';
      const L = lensNames(SG);
      const prec = div0(TP, TP + FP), rec = div0(TP, TP + FN);
      out.innerHTML = `<table><tr><th></th><th>true pos. (${L.pos})</th><th>true neg. (${L.neg})</th></tr><tr><th>pred. pos.</th><td>TP = ${TP}</td><td>FP = ${FP}</td></tr><tr><th>pred. neg.</th><td>FN = ${FN}</td><td>TN = ${TN}</td></tr></table>` +
        texRows(SG, [
          ['\\mathrm{acc} = \\frac{TP+TN}{TP+FP+FN+TN} = \\frac{' + TP + '+' + TN + '}{' + n + '}', f(div0(TP + TN, n)), `acc = (TP+TN)/(TP+FP+FN+TN) = (${TP}+${TN})/${n}`],
          ['\\mathrm{mce} = \\frac{FP+FN}{TP+FP+FN+TN} = \\frac{' + FP + '+' + FN + '}{' + n + '}', f(div0(FP + FN, n)), `mce = (FP+FN)/n = (${FP}+${FN})/${n}`],
          ['\\mathrm{tpr} = \\mathrm{rec} = \\frac{TP}{TP+FN} = \\frac{' + TP + '}{' + (TP + FN) + '}', f(rec), `tpr = rec = sens = TP/(TP+FN) = ${TP}/${TP + FN}`],
          ['\\mathrm{tnr} = \\mathrm{spec} = \\frac{TN}{TN+FP} = \\frac{' + TN + '}{' + (TN + FP) + '}', f(div0(TN, TN + FP)), `tnr = spec = TN/(TN+FP) = ${TN}/${TN + FP}`],
          ['\\mathrm{fpr} = \\frac{FP}{TN+FP} = \\frac{' + FP + '}{' + (TN + FP) + '}', f(div0(FP, TN + FP)), `fpr = FP/(TN+FP) = 1 − tnr = ${FP}/${TN + FP}`],
          ['\\mathrm{prec} = \\frac{TP}{TP+FP} = \\frac{' + TP + '}{' + (TP + FP) + '}', f(prec), `prec = ppv = TP/(TP+FP) = ${TP}/${TP + FP}`],
          ['F_1 = \\frac{2\\,TP}{2\\,TP+FP+FN} = \\frac{' + (2 * TP) + '}{' + (2 * TP + FP + FN) + '}', f(div0(2 * TP, 2 * TP + FP + FN)), `F1 = 2·TP/(2·TP+FP+FN) = ${2 * TP}/${2 * TP + FP + FN}`]
        ]) +
        (TP === 0 && TN > 50 * (FN + 1) ? '<div class="trap">High accuracy, zero recall: accuracy ignores the type of error and is not suitable for imbalanced data.</div>' : '');
    }
    calc();
    const un = SG.onLens(calc);
    return un;
  }

  /* ---------- VIZ 5: kernel trick 1D → (x, x²) ---------- */
  function mountKernel(el, SG) {
    const r = SG.rng(11);
    const pts = [];
    for (let i = 0; i < 14; i++) pts.push({ x: (r() * 2 - 1) * 1.1, c: 0 });
    for (let i = 0; i < 16; i++) { const s = r() < 0.5 ? -1 : 1; pts.push({ x: s * (1.6 + r() * 1.3), c: 1 }); }
    let lifted = false, cut = 1.8;
    const out = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const m = { l: 30, r: 10, t: 12, b: 30 };
      const sx = SG.scale([-3, 3], [m.l, W - m.r]);
      if (!lifted) {
        const y0 = H / 2;
        s.appendChild(SG.svg('line', { x1: sx(-3), x2: sx(3), y1: y0, y2: y0, stroke: 'var(--muted)' }));
        [-3, -2, -1, 0, 1, 2, 3].forEach(v => s.appendChild(txt(SG, sx(v), y0 + 22, String(v), { 'text-anchor': 'middle', fill: 'var(--muted)' })));
        pts.forEach(p => s.appendChild(SG.svg('circle', { cx: sx(p.x), cy: y0, r: 6, fill: p.c ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': 0.85 })));
        s.appendChild(txt(SG, m.l, m.t + 12, 'Original 1-D space: inner class (blue) surrounded on BOTH sides → no single threshold separates them.'.slice(0, narrow(W) ? 52 : 200)));
        s.appendChild(txt(SG, sx(0), H - 6, 'x', { 'text-anchor': 'middle' }));
        out.innerHTML = 'Any single cut-point x = c misclassifies one whole side. Press <b>Apply Φ</b> to lift the data.';
      } else {
        const sy = SG.scale([0, 9], [H - m.b, m.t]);
        axes(SG, s, sx, sy, W, -3, 3, 0, 9, { ticks: { x: [-3, -2, -1, 0, 1, 2, 3], y: [0, 3, 6, 9] } });
        s.appendChild(SG.svg('path', { d: 'M' + Array.from({ length: 61 }, (_, i) => { const x = -3 + i * 0.1; return `${sx(x)},${sy(x * x)}`; }).join('L'), fill: 'none', stroke: 'var(--grid)', 'stroke-width': 2 }));
        s.appendChild(SG.svg('rect', { x: sx(-Math.sqrt(cut)), y: sy(9), width: sx(Math.sqrt(cut)) - sx(-Math.sqrt(cut)), height: sy(0) - sy(9), fill: 'var(--c1)', 'fill-opacity': 0.08 }));
        s.appendChild(SG.svg('line', { x1: sx(-3), x2: sx(3), y1: sy(cut), y2: sy(cut), stroke: 'var(--accent)', 'stroke-width': 2.5 }));
        s.appendChild(txt(SG, sx(3) - 4, sy(cut) - 6, `x² = ${SG.fmt(cut, 2)}`, { 'text-anchor': 'end', 'font-weight': 'bold' }));
        let err = 0;
        pts.forEach(p => { const pred = p.x * p.x > cut ? 1 : 0; if (pred !== p.c) err++; s.appendChild(SG.svg('circle', { cx: sx(p.x), cy: sy(p.x * p.x), r: 6, fill: p.c ? 'var(--c2)' : 'var(--c1)', stroke: pred !== p.c ? 'var(--bad)' : 'none', 'stroke-width': 2.5 })); });
        s.appendChild(txt(SG, sx(0), H - 6, 'x  (vertical axis: x²)', { 'text-anchor': 'middle' }));
        out.innerHTML = `In (x, x²)-space a straight line x² = ${SG.fmt(cut, 2)} separates the classes (${err} errors). Mapped back to the original line this is the <b>interval</b> −${SG.fmt(Math.sqrt(cut), 2)} &lt; x &lt; ${SG.fmt(Math.sqrt(cut), 2)} (shaded): a linear rule upstairs = a non-linear rule downstairs.`;
      }
    }, { height: 280, label: 'kernel trick lift' });
    el.appendChild(SG.controls(
      SG.button('Apply Φ: x → (x, x²) / undo', () => { lifted = !lifted; f.redraw(); }, { kind: 'primary' }),
      SG.slider({ label: 'separating line x² = c', min: 0.2, max: 6, step: 0.05, value: cut, format: v => v.toFixed(2), onInput: v => { cut = v; f.redraw(); } })
    ));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* ---------- VIZ 6: MSE vs MAE with an outlier ---------- */
  function mountLoss(el, SG) {
    const base = [0.8, -1.1, 0.4, -0.6, 1.2, -0.3, 0.5, -0.9, 0.2];
    let outl = 1;
    const out = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const res = base.concat([outl]), n = res.length;
      const m = { l: 40, r: 10, t: 14, b: 26 };
      const maxSq = Math.max(...res.map(e => e * e), 4);
      const bw = (W - m.l - m.r) / n;
      const sy = SG.scale([0, maxSq], [H - m.b, m.t]);
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: sy(0), y2: sy(0), stroke: 'var(--muted)' }));
      res.forEach((e, i) => {
        const x = m.l + i * bw;
        s.appendChild(SG.svg('rect', { x: x + bw * 0.12, y: sy(e * e), width: bw * 0.36, height: sy(0) - sy(e * e), fill: 'var(--c5)' }));
        s.appendChild(SG.svg('rect', { x: x + bw * 0.52, y: sy(Math.abs(e)), width: bw * 0.36, height: sy(0) - sy(Math.abs(e)), fill: 'var(--c3)' }));
        if (!narrow(W)) s.appendChild(txt(SG, x + bw / 2, H - 8, i === n - 1 ? 'outlier' : 'r' + (i + 1), { 'text-anchor': 'middle', fill: 'var(--muted)' }));
      });
      s.appendChild(txt(SG, m.l + 4, m.t + 4, '■ squared residual (L2)', { fill: 'var(--c5)' }));
      s.appendChild(txt(SG, m.l + 4, m.t + 20, '■ absolute residual (L1)', { fill: 'var(--c3)' }));
      const mse = res.reduce((a, e) => a + e * e, 0) / n, mae = res.reduce((a, e) => a + Math.abs(e), 0) / n;
      out.innerHTML = `n = ${n} residuals y<sub>i</sub> − ŷ<sub>i</sub>, outlier = ${SG.fmt(outl, 1)} → <b>MSE = ${SG.fmt(mse, 3)}</b>, <b>RMSE = √MSE = ${SG.fmt(Math.sqrt(mse), 3)}</b>, <b>MAE = ${SG.fmt(mae, 3)}</b>. ` +
        `The outlier's share of the total: ${SG.fmt(100 * outl * outl / (mse * n), 0)}% of SSRes but only ${SG.fmt(100 * Math.abs(outl) / (mae * n), 0)}% of Σ|r|.`;
    }, { height: 240, label: 'squared vs absolute residuals' });
    el.appendChild(SG.controls(SG.slider({ label: 'size of one residual (outlier)', min: 0, max: 8, step: 0.1, value: outl, format: v => v.toFixed(1), onInput: v => { outl = v; f.redraw(); } })));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* ================= v3: scene-kit helpers (guarded) ================= */
  const worldOf = SG => (SG.scene && SG.scene.world ? SG.scene.world() : SG.lens());
  const onWorld = (SG, cb) => (SG.scene && SG.scene.onWorld ? SG.scene.onWorld(cb) : SG.onLens(cb));
  // positive class drawn as 'bad' (spoiled / unsafe) in food & moto, 'good' (future starter) in football & plain
  const posState = w => (w === 'food' || w === 'moto' ? 'bad' : 'good');
  const negState = w => (w === 'food' || w === 'moto' ? 'good' : 'bad');
  function sprite(SG, parent, role, o) {
    if (SG.scene && SG.scene.role) { try { const g = SG.scene.role(parent, role, o); if (g) return g; } catch (e) { /* fall back */ } }
    const col = o.state === 'bad' ? 'var(--bad)' : o.state === 'good' ? 'var(--good)' : o.state === 'highlight' ? 'var(--accent)' : 'var(--muted)';
    const g = SG.svg('g', { transform: `translate(${o.x},${o.y})` });
    g.appendChild(SG.svg('circle', { r: (o.size || 20) / 2.6, fill: col, 'fill-opacity': 0.85, stroke: 'var(--ink)', 'stroke-width': 1 }));
    parent.appendChild(g); return g;
  }
  const CAST = {
    food: { judge: 'critic', items: 'dishes', TP: 'spoiled · binned', FP: 'fresh · binned (waste)', FN: 'spoiled · SERVED', TN: 'fresh · served' },
    football: { judge: 'scout', items: 'prospects', TP: 'starter · drafted', FP: 'bust · drafted (wasted pick)', FN: 'starter · passed on', TN: 'bust · passed on' },
    moto: { judge: 'inspector', items: 'bikes', TP: 'unsafe · failed', FP: 'safe · failed (angry owner)', FN: 'unsafe · PASSED', TN: 'safe · passed' },
    plain: { judge: 'classifier', items: 'observations', TP: 'pos. · pred. pos.', FP: 'neg. · pred. pos.', FN: 'pos. · pred. neg.', TN: 'neg. · pred. neg.' }
  };
  const castOf = SG => CAST[worldOf(SG)] || CAST.plain;

  /* ---------- LENS VIZ A: confusion matrix as four bins of items ---------- */
  function mountCMScene(el, SG) {
    const POS = [0.93, 0.85, 0.77, 0.70, 0.62, 0.55, 0.44, 0.31], NEG = [0.66, 0.58, 0.49, 0.41, 0.36, 0.30, 0.24, 0.19, 0.15, 0.11, 0.07, 0.04];
    const items = POS.map((p, i) => ({ y: 1, p, id: 'p' + i })).concat(NEG.map((p, i) => ({ y: 0, p, id: 'n' + i })));
    let t = 0.5;
    const out = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const w = worldOf(SG), C = castOf(SG), L = lensNames(SG), nar = narrow(W);
      const stripH = Math.round(H * 0.26), m = 8;
      // score strip
      const sx = SG.scale([0, 1], [m + (nar ? 36 : 70), W - m - 10]);
      s.appendChild(SG.svg('rect', { x: sx(t), y: 2, width: Math.max(0, sx(1) - sx(t)), height: stripH - 6, fill: 'var(--accent)', 'fill-opacity': 0.1 }));
      s.appendChild(txt(SG, m, stripH * 0.32, nar ? 'pos' : 'true ' + L.pos, { 'font-size': 12 }));
      s.appendChild(txt(SG, m, stripH * 0.78, nar ? 'neg' : 'true ' + L.neg, { 'font-size': 12 }));
      items.forEach(d => sprite(SG, s, 'item', { x: sx(d.p), y: d.y ? stripH * 0.28 : stripH * 0.72, size: nar ? 13 : 17, state: d.y ? posState(w) : negState(w), world: w }));
      s.appendChild(SG.svg('line', { x1: sx(t), x2: sx(t), y1: 2, y2: stripH - 4, stroke: 'var(--ink)', 'stroke-width': 2 }));
      s.appendChild(txt(SG, Math.min(sx(t) + 4, W - 70), 13, 'θ = ' + SG.fmt(t, 2), { 'font-weight': 'bold' }));
      // 2x2 bins: rows = predicted, columns = true (slide layout)
      const top = stripH + 6, lw = nar ? 18 : 26, bw = (W - 2 * m - lw) / 2, bh = (H - top - 24) / 2;
      s.appendChild(txt(SG, m + lw + bw / 2, top + 10, 'true ' + L.pos, { 'text-anchor': 'middle', fill: 'var(--muted)' }));
      s.appendChild(txt(SG, m + lw + 1.5 * bw, top + 10, 'true ' + L.neg, { 'text-anchor': 'middle', fill: 'var(--muted)' }));
      const by = top + 16;
      [['pred. ' + (nar ? 'pos' : L.pos), 0], ['pred. ' + (nar ? 'neg' : L.neg), 1]].forEach(([lab, r]) => {
        const cy = by + r * bh + bh / 2;
        s.appendChild(txt(SG, m + 12, cy, lab, { transform: `rotate(-90 ${m + 12} ${cy})`, 'text-anchor': 'middle', fill: 'var(--muted)' }));
      });
      const bins = { TP: [], FP: [], FN: [], TN: [] };
      items.forEach(d => { const pr = d.p >= t; bins[pr ? (d.y ? 'TP' : 'FP') : (d.y ? 'FN' : 'TN')].push(d); });
      [['TP', 0, 0, true], ['FP', 0, 1, false], ['FN', 1, 0, false], ['TN', 1, 1, true]].forEach(([k, r, c, ok]) => {
        const x0 = m + lw + c * bw + 3, y0 = by + r * bh + 3, ww = bw - 6, hh = bh - 6;
        s.appendChild(SG.svg('rect', { x: x0, y: y0, width: ww, height: hh, rx: 10, fill: ok ? 'var(--good)' : 'var(--bad)', 'fill-opacity': 0.08, stroke: ok ? 'var(--good)' : 'var(--bad)', 'stroke-width': 1.5 }));
        s.appendChild(txt(SG, x0 + 8, y0 + 16, `${k} = ${bins[k].length}` + (nar ? '' : ' · ' + C[k]), { 'font-weight': 'bold', 'font-size': nar ? 12 : 13 }));
        const sz = Math.max(12, Math.min(30, ww / 6.5, (hh - 24) / 3.2)), gap = sz * 1.15, cols = Math.max(1, Math.floor((ww - 10) / gap));
        bins[k].forEach((d, i) => sprite(SG, s, 'item', { x: x0 + 8 + gap / 2 + (i % cols) * gap, y: y0 + 26 + gap / 2 + Math.floor(i / cols) * gap, size: sz, state: d.y ? posState(w) : negState(w), world: w }));
      });
      const c = { TP: bins.TP.length, FP: bins.FP.length, FN: bins.FN.length, TN: bins.TN.length };
      out.innerHTML = `The ${C.judge} flags every one of the 20 ${C.items} with risk score ≥ θ as <b>${L.pos}</b>. ` +
        `TPR = ${c.TP}/${c.TP + c.FN} = <b>${SG.fmt(c.TP / (c.TP + c.FN), 3)}</b> · FPR = ${c.FP}/${c.FP + c.TN} = <b>${SG.fmt(c.FP / (c.FP + c.TN), 3)}</b> · precision = ${c.TP}/${c.TP + c.FP} = <b>${c.TP + c.FP ? SG.fmt(c.TP / (c.TP + c.FP), 3) : 'undefined'}</b> · acc = <b>${SG.fmt((c.TP + c.TN) / 20, 2)}</b>. ` +
        `Slide θ down: ${C.items} migrate from the bottom row (pred. ${L.neg}) to the top row — FN shrinks, FP grows.`;
    }, { height: 380, label: 'confusion matrix drawn as bins of items' });
    el.appendChild(SG.controls(SG.slider({ label: 'threshold θ', min: 0, max: 1, step: 0.01, value: t, format: v => v.toFixed(2), onInput: v => { t = v; f.redraw(); } })));
    el.appendChild(out);
    const un = onWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------- LENS VIZ B: kNN — find the k most similar items ---------- */
  function mountKNNScene(el, SG) {
    const train = [[6.5, 7, 1], [7.5, 6, 1], [8, 8.2, 1], [5.8, 5.7, 1], [7.1, 4.4, 1], [4.6, 6.8, 1], [8.7, 6.6, 1],
      [2, 2.5, 0], [3, 4, 0], [2.5, 6.2, 0], [4, 2, 0], [5.1, 3.4, 0], [3.7, 5.2, 0], [1.4, 4.4, 0], [6.2, 2.1, 0]].map(a => ({ x: a[0], y: a[1], c: a[2] }));
    let k = 5, q = { x: 5, y: 5 }, geom = null;
    const out = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const w = worldOf(SG), L = lensNames(SG), C = castOf(SG), nar = narrow(W);
      const m = { l: nar ? 22 : 34, r: 10, t: 10, b: nar ? 22 : 28 };
      const sx = SG.scale([0, 10], [m.l, W - m.r]), sy = SG.scale([0, 10], [H - m.b, m.t]);
      geom = { sx, sy };
      axes(SG, s, sx, sy, W, 0, 10, 0, 10, {});
      s.appendChild(txt(SG, (m.l + W) / 2, H - 5, L.x1, { 'text-anchor': 'middle' }));
      s.appendChild(txt(SG, 12, (H - m.b) / 2, L.x2, { transform: `rotate(-90 12 ${(H - m.b) / 2})`, 'text-anchor': 'middle' }));
      const nb = train.map(p => ({ p, d: Math.hypot(p.x - q.x, p.y - q.y) })).sort((a, b) => a.d - b.d).slice(0, k);
      const rad = nb[nb.length - 1].d, ux = sx(1) - sx(0), uy = sy(0) - sy(1);
      s.appendChild(SG.svg('ellipse', { cx: sx(q.x), cy: sy(q.y), rx: rad * ux + 14, ry: rad * uy + 14, fill: 'var(--accent)', 'fill-opacity': 0.08, stroke: 'var(--accent)', 'stroke-dasharray': '6 4', 'stroke-width': 2 }));
      nb.forEach(o => s.appendChild(SG.svg('line', { x1: sx(q.x), y1: sy(q.y), x2: sx(o.p.x), y2: sy(o.p.y), stroke: 'var(--ink)', 'stroke-opacity': 0.55, 'stroke-dasharray': '3 3' })));
      const sz = nar ? 22 : 30;
      train.forEach(p => {
        const isNb = nb.some(o => o.p === p);
        if (isNb) s.appendChild(SG.svg('circle', { cx: sx(p.x), cy: sy(p.y), r: sz * 0.62, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2 }));
        const g = sprite(SG, s, 'item', { x: sx(p.x), y: sy(p.y), size: sz, state: p.c ? posState(w) : negState(w), world: w });
        if (g && !isNb) g.setAttribute('opacity', '0.55');
      });
      const votes = [0, 0]; nb.forEach(o => votes[o.p.c]++);
      const cls = votes[1] > votes[0] ? 1 : votes[0] > votes[1] ? 0 : nb[0].p.c;
      sprite(SG, s, 'item', { x: sx(q.x), y: sy(q.y), size: sz * 1.25, state: 'highlight', world: w });
      s.appendChild(txt(SG, sx(q.x), sy(q.y) - sz * 0.8, '?', { 'text-anchor': 'middle', 'font-weight': 'bold', 'font-size': 14 }));
      out.innerHTML = `New ${C.items.replace(/s$/, '')} (highlighted): the ${C.judge} looks up the <b>k = ${k}</b> most similar ${C.items} in the archive (ringed): <b>${votes[1]} × ${L.pos}</b>, <b>${votes[0]} × ${L.neg}</b> → verdict <b>${cls ? L.pos : L.neg}</b>${votes[0] === votes[1] ? ' (tie → nearest one decides)' : ''}, p̂(${L.pos}) = ${votes[1]}/${k} = ${SG.fmt(votes[1] / k, 2)}. Click to move the newcomer.`;
    }, { height: 360, label: 'k nearest neighbours drawn as items' });
    f.svg.style.cursor = 'crosshair';
    f.svg.addEventListener('click', e => {
      if (!geom) return; const rc = f.svg.getBoundingClientRect();
      q = { x: Math.max(0, Math.min(10, geom.sx.invert(e.clientX - rc.left))), y: Math.max(0, Math.min(10, geom.sy.invert(e.clientY - rc.top))) };
      SG.sfx && SG.sfx.play('click'); f.redraw();
    });
    el.appendChild(SG.controls(SG.slider({ label: 'k (neighbours)', min: 1, max: 15, value: k, onInput: v => { k = v; f.redraw(); } })));
    el.appendChild(out);
    const un = onWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------- LENS VIZ C: residuals as arrows from prediction to truth ---------- */
  function mountResidScene(el, SG) {
    const xs = [1, 2, 3, 4, 5, 6, 7, 8], ys = [2.1, 3.6, 3.1, 5.2, 4.6, 6.9, 6.2, 8.1];
    const n = xs.length, mx = 4.5, my = ys.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
    const b1 = sxy / sxx, b0 = my - b1 * mx;
    let model = 'fit';
    const out = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const w = worldOf(SG), L = lensNames(SG), nar = narrow(W);
      const m = { l: nar ? 24 : 40, r: 12, t: 12, b: nar ? 30 : 36 };
      const sx = SG.scale([0.3, 8.7], [m.l, W - m.r]), sy = SG.scale([0, 10], [H - m.b, m.t]);
      if (SG.scene && SG.scene.role && w !== 'plain') sprite(SG, s, 'background', { x: 0, y: H - m.b + 1, w: W, h: 26, world: w });   // background: (x,y) = TOP-LEFT of the band
      axes(SG, s, sx, sy, W, 0.3, 8.7, 0, 10, { ticks: { x: [], y: [0, 5, 10] } });
      s.appendChild(txt(SG, (m.l + W) / 2, H - 4, L.feat, { 'text-anchor': 'middle' }));
      s.appendChild(txt(SG, 12, (H - m.b) / 2, L.resp, { transform: `rotate(-90 12 ${(H - m.b) / 2})`, 'text-anchor': 'middle' }));
      const pred = x => (model === 'fit' ? b0 + b1 * x : model === 'mean' ? my : 8 - 0.5 * x);
      s.appendChild(SG.svg('line', { x1: sx(0.3), x2: sx(8.7), y1: sy(pred(0.3)), y2: sy(pred(8.7)), stroke: 'var(--c1)', 'stroke-width': 2.5 }));
      const defs = SG.svg('defs', {}, SG.svg('marker', { id: 'sg02arrow', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, SG.svg('path', { d: 'M0,0L10,5L0,10z', fill: 'var(--c5)' })));
      s.appendChild(defs);
      let ss = 0, sa = 0;
      const sz = nar ? 20 : 26;
      xs.forEach((x, i) => {
        const yh = pred(x), r = ys[i] - yh; ss += r * r; sa += Math.abs(r);
        sprite(SG, s, 'measure', { x: sx(x), y: sy(yh), size: nar ? 12 : 16, state: 'neutral', world: w });
        if (Math.abs(sy(ys[i]) - sy(yh)) > 8) s.appendChild(SG.svg('line', { x1: sx(x), y1: sy(yh), x2: sx(x), y2: sy(ys[i]) + (r > 0 ? sz * 0.45 : -sz * 0.45), stroke: 'var(--c5)', 'stroke-width': 2.5, 'marker-end': 'url(#sg02arrow)' }));
        sprite(SG, s, 'item', { x: sx(x), y: sy(ys[i]), size: sz, state: Math.abs(r) < 0.8 ? 'good' : 'bad', world: w });
        if (!nar) s.appendChild(txt(SG, sx(x) + sz * 0.5, (sy(ys[i]) + sy(yh)) / 2 + 4, (r >= 0 ? '+' : '') + SG.fmt(r, 1), { fill: 'var(--c5)', 'font-size': 12 }));
      });
      out.innerHTML = `Each ${castOf(SG).items.replace(/s$/, '')} sits at its <b>true</b> ${L.resp}; the small marker on the line is the <b>predicted</b> value ŷ; the arrow is the <b>residual</b> y − ŷ. ` +
        `SSRes = Σ(arrow length)² = <b>${SG.fmt(ss, 2)}</b> · MSE = <b>${SG.fmt(ss / n, 3)}</b> · RMSE = <b>${SG.fmt(Math.sqrt(ss / n), 3)}</b> · MAE = <b>${SG.fmt(sa / n, 3)}</b>` +
        (model === 'mean' ? ' — predicting ȳ for everyone: SSRes = SSTot, R² = 0.' : model === 'bad' ? ' — a wrong-way line: SSRes &gt; SSTot, so R² &lt; 0.' : ' — least squares: the smallest possible SSRes for a line.');
    }, { height: 360, label: 'residuals as arrows' });
    el.appendChild(SG.controls(SG.select({ label: 'model', value: model, options: [{ value: 'fit', label: 'least-squares line' }, { value: 'mean', label: 'always predict the mean ȳ' }, { value: 'bad', label: 'a bad line (wrong slope)' }], onChange: v => { model = v; SG.sfx && SG.sfx.play('toggle'); f.redraw(); } })));
    el.appendChild(out);
    const un = onWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ---------- CHART D: ROC vs precision–recall, balanced vs imbalanced ---------- */
  function mountPRROC(el, SG) {
    const r = SG.rng(5);
    const mk = (nP, nN) => { const d = []; for (let i = 0; i < nP; i++) d.push({ y: 1, p: Math.max(0.001, Math.min(0.999, 0.64 + 0.15 * SG.randn(r))) }); for (let i = 0; i < nN; i++) d.push({ y: 0, p: Math.max(0.001, Math.min(0.999, 0.40 + 0.15 * SG.randn(r))) }); return d; };
    const sets = { bal: mk(100, 100), imb: null };
    sets.imb = sets.bal.filter(d => d.y === 1).slice(0, 20).concat(sets.bal.filter(d => d.y === 0)).concat(mk(0, 100));
    let which = 'bal', t = 0.5;
    const out = SG.h('div', { class: 'note' });
    const curves = data => {
      const ts = Array.from(new Set(data.map(d => d.p))).sort((a, b) => b - a);
      const P = data.filter(d => d.y).length, N = data.length - P;
      const pts = ts.map(th => { const c = cm(data, th); return { th, tpr: c.TP / P, fpr: c.FP / N, prec: c.TP / (c.TP + c.FP) }; });
      return { pts, prev: P / data.length };
    };
    const f = SG.fig(el, (s, W, H) => {
      const data = sets[which], { pts, prev } = curves(data), nar = narrow(W), gap = nar ? 14 : 34;
      const side = Math.min((W - gap - 2 * (nar ? 26 : 40)) / 2, H - 50), ml = nar ? 26 : 40;
      const panels = [{ x0: ml, title: 'ROC', xs: 'fpr', ys: 'tpr', xl: 'FPR', yl: 'TPR' }, { x0: ml * 2 + side + gap - ml + (nar ? 8 : 0), title: 'Precision–recall', xs: 'tpr', ys: 'prec', xl: 'recall', yl: 'precision' }];
      const c = cm(data, t), P = c.TP + c.FN, N = c.FP + c.TN, cur = { tpr: c.TP / P, fpr: c.FP / N, prec: c.TP + c.FP ? c.TP / (c.TP + c.FP) : 1 };
      panels.forEach((pn, k) => {
        const g = SG.svg('g', {}); s.appendChild(g);
        const top = 20;
        let X, Y;
        if (window.d3) { X = window.d3.scaleLinear().domain([0, 1]).range([pn.x0, pn.x0 + side]); Y = window.d3.scaleLinear().domain([0, 1]).range([top + side, top]); }
        else { X = SG.scale([0, 1], [pn.x0, pn.x0 + side]); Y = SG.scale([0, 1], [top + side, top]); }
        g.appendChild(SG.svg('rect', { x: X(0), y: Y(1), width: side, height: side, fill: 'none', stroke: 'var(--grid)' }));
        g.appendChild(txt(SG, X(0), 13, pn.title, { 'font-weight': 'bold' }));
        if (k === 0) g.appendChild(SG.svg('line', { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: 'var(--muted)', 'stroke-dasharray': '5 4' }));
        else { g.appendChild(SG.svg('line', { x1: X(0), y1: Y(prev), x2: X(1), y2: Y(prev), stroke: 'var(--muted)', 'stroke-dasharray': '5 4' })); if (!nar) g.appendChild(txt(SG, X(1) - 2, Y(prev) - 4, 'random = ' + SG.fmt(prev, 2), { 'text-anchor': 'end', fill: 'var(--muted)' })); }
        const seq = (k === 0 ? [{ fpr: 0, tpr: 0 }] : []).concat(pts).concat(k === 0 ? [{ fpr: 1, tpr: 1 }] : []);
        let d;
        if (window.d3) d = window.d3.line().x(p => X(p[pn.xs])).y(p => Y(p[pn.ys]))(seq);
        else d = 'M' + seq.map(p => `${X(p[pn.xs])},${Y(p[pn.ys])}`).join('L');
        g.appendChild(SG.svg('path', { d, fill: 'none', stroke: k ? 'var(--c4)' : 'var(--c3)', 'stroke-width': 2.5 }));
        if (window.d3 && !nar) {
          const ax = window.d3.select(g).append('g').attr('transform', `translate(0,${top + side})`).call(window.d3.axisBottom(X).ticks(4));
          ax.selectAll('text').attr('fill', 'var(--muted)'); ax.selectAll('line,path').attr('stroke', 'var(--muted)');
          const ay = window.d3.select(g).append('g').attr('transform', `translate(${pn.x0},0)`).call(window.d3.axisLeft(Y).ticks(4));
          ay.selectAll('text').attr('fill', 'var(--muted)'); ay.selectAll('line,path').attr('stroke', 'var(--muted)');
        }
        g.appendChild(txt(SG, X(0.5), top + side + (nar ? 14 : 30), pn.xl, { 'text-anchor': 'middle' }));
        g.appendChild(SG.svg('circle', { cx: X(cur[pn.xs]), cy: Y(cur[pn.ys]), r: 6, fill: 'var(--accent)', stroke: 'var(--ink)', 'stroke-width': 2 }));
        if (!nar) g.appendChild(txt(SG, X(0.04), Y(0.06), pn.yl + ' ↑', { fill: 'var(--muted)' }));
      });
      out.innerHTML = `${which === 'bal' ? '100 positives vs 100 negatives' : '20 positives vs 200 negatives (same score distributions!)'} · θ = ${SG.fmt(t, 2)}: TPR = recall = <b>${SG.fmt(cur.tpr, 2)}</b>, FPR = <b>${SG.fmt(cur.fpr, 2)}</b>, precision = <b>${SG.fmt(cur.prec, 2)}</b>, AUC = ${SG.fmt(aucOf(data), 3)}. ` +
        'Switch to imbalanced: the ROC curve and AUC barely move (TPR and FPR are each computed within one true class), but precision collapses because the many negatives produce many FPs. <em>The PR curve is a complement beyond the slides; the formulas (precision, recall) are the lecture\'s.</em>';
    }, { height: 300, label: 'ROC curve and precision-recall curve side by side' });
    el.appendChild(SG.controls(
      SG.slider({ label: 'threshold θ', min: 0.05, max: 0.95, step: 0.01, value: t, format: v => v.toFixed(2), onInput: v => { t = v; f.redraw(); } }),
      SG.select({ label: 'class balance', value: which, options: [{ value: 'bal', label: 'balanced 1 : 1' }, { value: 'imb', label: 'imbalanced 1 : 10' }], onChange: v => { which = v; f.redraw(); } })
    ));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* ---------- CHART E: k vs training / test error for kNN ---------- */
  function mountKCurve(el, SG) {
    const gen = (seed, nPer) => {
      const r = SG.rng(seed), pts = [];
      const blob = (cx, cy, sd, c) => { for (let i = 0; i < nPer; i++) pts.push({ x: cx + sd * SG.randn(r), y: cy + sd * SG.randn(r), c: r() < 0.1 ? 1 - c : c }); };
      blob(3, 3, 1.3, 0); blob(7, 7, 1.3, 0); blob(3, 7.2, 1.3, 1); blob(7.2, 3, 1.2, 1);
      return pts;
    };
    const train = gen(7, 25), test = gen(99, 60), KMAX = 61;
    const err = (set, k) => {
      let e = 0;
      set.forEach(p => {
        const nb = train.map(t => ({ t, d: Math.hypot(p.x - t.x, p.y - t.y) })).sort((a, b) => a.d - b.d).slice(0, k);
        const v = [0, 0]; nb.forEach(o => v[o.t.c]++);
        const cls = v[1] > v[0] ? 1 : v[0] > v[1] ? 0 : nb[0].t.c;
        if (cls !== p.c) e++;
      });
      return e / set.length;
    };
    const curve = []; for (let k = 1; k <= KMAX; k += 2) curve.push({ k, tr: err(train, k), te: err(test, k) });
    const best = curve.reduce((a, b) => (b.te < a.te ? b : a));
    let kSel = 1;
    const out = SG.h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const nar = narrow(W), m = { l: nar ? 30 : 46, r: 12, t: 22, b: nar ? 26 : 36 };
      const ymax = Math.max(0.6, ...curve.map(c => c.te)) ;
      let X, Y;
      if (window.d3) { X = window.d3.scaleLinear().domain([1, KMAX]).range([m.l, W - m.r]); Y = window.d3.scaleLinear().domain([0, ymax]).range([H - m.b, m.t]); }
      else { X = SG.scale([1, KMAX], [m.l, W - m.r]); Y = SG.scale([0, ymax], [H - m.b, m.t]); }
      s.appendChild(SG.svg('rect', { x: m.l, y: m.t, width: Math.max(0, X(7) - m.l), height: H - m.t - m.b, fill: 'var(--bad)', 'fill-opacity': 0.06 }));
      s.appendChild(SG.svg('rect', { x: X(41), y: m.t, width: Math.max(0, W - m.r - X(41)), height: H - m.t - m.b, fill: 'var(--c4)', 'fill-opacity': 0.06 }));
      s.appendChild(txt(SG, m.l + 4, m.t - 6, nar ? '← overfit' : '← small k: overfitting', { fill: 'var(--bad)' }));
      s.appendChild(txt(SG, W - m.r - 4, m.t - 6, nar ? 'underfit →' : 'large k: underfitting →', { fill: 'var(--c4)', 'text-anchor': 'end' }));
      if (window.d3) {
        const g = window.d3.select(s);
        const ax = g.append('g').attr('transform', `translate(0,${H - m.b})`).call(window.d3.axisBottom(X).ticks(nar ? 4 : 8));
        const ay = g.append('g').attr('transform', `translate(${m.l},0)`).call(window.d3.axisLeft(Y).ticks(5).tickFormat(window.d3.format('.0%')));
        [ax, ay].forEach(a => { a.selectAll('text').attr('fill', 'var(--muted)'); a.selectAll('line,path').attr('stroke', 'var(--muted)'); });
        const line = key => window.d3.line().x(c => X(c.k)).y(c => Y(c[key])).curve(window.d3.curveMonotoneX)(curve);
        s.appendChild(SG.svg('path', { d: line('tr'), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2.5 }));
        s.appendChild(SG.svg('path', { d: line('te'), fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2.5 }));
      } else {
        axes(SG, s, X, Y, W, 1, KMAX, 0, ymax, {});
        ['tr', 'te'].forEach((key, i) => s.appendChild(SG.svg('path', { d: 'M' + curve.map(c => `${X(c.k)},${Y(c[key])}`).join('L'), fill: 'none', stroke: i ? 'var(--c2)' : 'var(--c1)', 'stroke-width': 2.5 })));
      }
      const cur = curve.find(c => c.k === kSel) || curve[0];
      s.appendChild(SG.svg('line', { x1: X(kSel), x2: X(kSel), y1: m.t, y2: H - m.b, stroke: 'var(--ink)', 'stroke-dasharray': '4 3' }));
      s.appendChild(SG.svg('circle', { cx: X(kSel), cy: Y(cur.tr), r: 5, fill: 'var(--c1)', stroke: 'var(--ink)' }));
      s.appendChild(SG.svg('circle', { cx: X(kSel), cy: Y(cur.te), r: 5, fill: 'var(--c2)', stroke: 'var(--ink)' }));
      s.appendChild(SG.svg('circle', { cx: X(best.k), cy: Y(best.te), r: 8, fill: 'none', stroke: 'var(--good)', 'stroke-width': 2.5 }));
      s.appendChild(txt(SG, m.l + 8, m.t + 14, '■ training error', { fill: 'var(--c1)' }));
      s.appendChild(txt(SG, m.l + 8, m.t + 30, '■ test error', { fill: 'var(--c2)' }));
      s.appendChild(txt(SG, (m.l + W) / 2, H - 3, 'k (number of neighbours)', { 'text-anchor': 'middle' }));
      out.innerHTML = `k = ${kSel}: training error <b>${SG.fmt(100 * cur.tr, 1)}%</b>, test error <b>${SG.fmt(100 * cur.te, 1)}%</b>. ` +
        (kSel === 1 ? 'k = 1: every training point is its own nearest neighbour → training error 0 ("learned by heart"), yet the test error is high. ' : '') +
        `Lowest test error at k = ${best.k} (green ring). Real kNN on 100 training / 240 test points with 10% label noise.`;
    }, { height: 300, label: 'training and test error against k' });
    el.appendChild(SG.controls(SG.slider({ label: 'k (odd)', min: 1, max: KMAX, step: 2, value: kSel, onInput: v => { kSel = v; f.redraw(); } })));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* ---------- CHART F: R² as "share of the variance bar" (Tutorial 02 trees) ---------- */
  function mountR2Bar(el, SG) {
    const SST = 8106.1, n = 31;
    const models = [
      { name: 'always predict ȳ', short: 'mean', p: 0, res: 8106.1 },
      { name: 'Volume ~ Girth', short: '~ Girth', p: 1, res: 524.3, extra: 'Extra illustration, not course material: the Girth-only model is not fitted in Tutorial 02; its SSRes = 524.3 (R² ≈ 0.935) comes from lm(Volume ~ Girth) on R’s trees data.' },
      { name: 'Volume ~ Girth + Height', short: '~ G + H', p: 2, res: 421.9 },
      { name: 'a bad (non-LS) model', short: 'bad', p: 2, res: 9500, bad: true, extra: 'Extra illustration, not course material: SSRes = 9500 is a made-up number to show a negative R².' }
    ];
    const out = SG.h('div', { class: 'note' });
    let sel = 2;
    const f = SG.fig(el, (s, W, H) => {
      const nar = narrow(W), m = { l: nar ? 62 : 170, r: nar ? 52 : 120, t: 24, b: 30 };
      let X;
      const xmax = 9800;
      if (window.d3) X = window.d3.scaleLinear().domain([0, xmax]).range([m.l, W - m.r]); else X = SG.scale([0, xmax], [m.l, W - m.r]);
      const bh = (H - m.t - m.b) / models.length;
      s.appendChild(txt(SG, m.l, 14, '■ SSReg (explained)', { fill: 'var(--c3)' })); s.appendChild(txt(SG, m.l + (nar ? 120 : 150), 14, '■ SSRes (unexplained)', { fill: 'var(--c5)' }));
      models.forEach((md, i) => {
        const y = m.t + i * bh + bh * 0.18, h = bh * 0.64, reg = md.bad ? 0 : SST - md.res, r2 = 1 - md.res / SST, r2a = 1 - (1 - r2) * (n - 1) / (n - md.p - 1);
        const g = SG.svg('g', { style: 'cursor:pointer', onclick: () => { sel = i; SG.sfx && SG.sfx.play('click'); f.redraw(); } });
        if (i === sel) g.appendChild(SG.svg('rect', { x: 2, y: y - bh * 0.12, width: W - 4, height: h + bh * 0.24, rx: 6, fill: 'var(--accent)', 'fill-opacity': 0.08 }));
        g.appendChild(txt(SG, m.l - 6, y + h / 2 + 4, nar ? md.short : md.name, { 'text-anchor': 'end' }));
        if (reg > 0) g.appendChild(SG.svg('rect', { x: X(0), y, width: X(reg) - X(0), height: h, fill: 'var(--c3)', 'fill-opacity': 0.85 }));
        g.appendChild(SG.svg('rect', { x: X(reg), y, width: X(reg + md.res) - X(reg), height: h, fill: 'var(--c5)', 'fill-opacity': 0.85 }));
        g.appendChild(txt(SG, Math.min(X(reg + md.res), X(SST)) + 6 + (md.res > SST ? X(md.res) - X(SST) : 0), y + h / 2 + 4, 'R² = ' + SG.fmt(r2, nar ? 2 : 3), { 'font-weight': 'bold', fill: r2 < 0 ? 'var(--bad)' : 'var(--ink)' }));
        s.appendChild(g);
      });
      s.appendChild(SG.svg('line', { x1: X(SST), x2: X(SST), y1: m.t - 4, y2: H - m.b + 4, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '5 3' }));
      s.appendChild(txt(SG, X(SST), H - m.b + 18, 'SSTot = 8106.1', { 'text-anchor': 'middle', 'font-weight': 'bold' }));
      const md = models[sel], r2 = 1 - md.res / SST, r2a = 1 - (1 - r2) * (n - 1) / (n - md.p - 1);
      out.innerHTML = `<b>${md.name}</b> (n = 31 trees, p = ${md.p}): R² = 1 − SSRes/SSTot = 1 − ${md.res}/${SST} = <b>${SG.fmt(r2, 4)}</b>` +
        (md.p ? ` · R²<sub>adj</sub> = 1 − (1 − R²)·(n − 1)/(n − p − 1) = <b>${SG.fmt(r2a, 4)}</b>` : '') +
        (md.bad ? ' — SSRes is longer than the whole SSTot bar: the model is worse than predicting the mean, R² &lt; 0 (and SSTot = SSReg + SSRes no longer holds).' : md.p === 0 ? ' — the mean explains nothing: the whole bar is unexplained.' : ' — the SSReg part is the explained share of the variance. Adding Height raises R² from 0.935 to 0.948.') +
        (md.extra ? ' <em>' + md.extra + '</em>' : '') + ' Click a bar.';
    }, { height: 260, label: 'R squared as share of the total sum of squares' });
    el.appendChild(out);
    return () => f.destroy();
  }

  /* ======================= MODULE ======================= */
  SG.registerModule({
    id: 'classification-regression',
    order: 2,
    title: 'kNN, ROC & Regression Metrics',
    short: 'kNN · ROC · R²',
    lecture: 'MDA_03 General Concepts II · Tutorial 02',
    summary: 'How classifiers carve feature space (multi-class strategies, decision boundaries, k-nearest neighbours, the kernel trick), how to score them (confusion matrix, accuracy, TPR/FPR/precision/F1, ROC & AUC), and how to score regression models (SSTot/SSReg/SSRes, R², adjusted R², MSE, RMSE, MAE).',
    goals: [
      'Explain binary vs. multi-class classification and the one-vs-one / one-vs-all strategies.',
      'Run kNN by hand: distances (Euclidean/Manhattan), neighbourhood, majority vote, class probabilities; explain the effect of k and of feature scaling.',
      'Explain the kernel trick as "map into a higher-dimensional space, separate there, use the result back home".',
      'Build a confusion matrix and compute mce, accuracy, TPR/recall/sensitivity, TNR/specificity, FPR, precision and F1 from it.',
      'Construct an ROC curve from thresholds, read AUC, and know the remarks (ideal point, diagonal baseline, crossing curves).',
      'Define SSTot, SSReg, SSRes and compute R², adjusted R², MSE, RMSE and MAE; know when R² becomes negative.',
      'Solve every Tutorial 02 exercise (spam confusion matrix, flight thresholds/ROC, trees regression) by hand and in R.'
    ],
    bigIdea: {
      plain: 'A classifier maps features to labels (often via probabilities plus a threshold), judged by confusion matrix and ROC curve; a regression model is judged by how much of SSTot stays unexplained (SSRes).',
      food: 'A taster calls dishes spoiled or fresh by comparing them with similar remembered dishes; his pickiness (threshold) trades binned good food (FP) against served spoiled food (FN); weight guesses are graded by their misses.',
      football: 'NFL scouts grade prospects by player comps; moving the draft-grade cut-off trades wasted picks (FP) against passed-on stars (FN) — the ROC curve — and rushing-yard projections are graded by their residuals.',
      moto: 'An inspector passes or fails bikes by comparing them with similar bikes in the service log; her strictness (threshold) trades failed safe bikes (FP) against passed dangerous ones (FN); lap-time predictions are graded by residuals.'
    },
    sections: [
      {
        id: 'classification-tasks',
        title: 'Classification tasks: labels vs. probabilities',
        tldr: "Classifiers predict either labels or class probabilities; probabilities are more informative but need a threshold to become labels.",
        check: { type: 'mc', q: "What do you need to turn predicted class probabilities into class labels?", options: ["A threshold θ","A distance metric","A second training set","The sum of squares"], answer: 0, explain: "Binary case: predict positive if p̂(x) ≥ θ. Probabilities are more informative, but labels require a threshold." },
        html: `<p>A <b>classification task</b> means learning a model <code>f : 𝒳<sup>p</sup> → {C<sub>1</sub>, …, C<sub>G</sub>}</code> that assigns each input x = (x<sub>1</sub>, …, x<sub>p</sub>) to one of G classes, i.e. the target space is 𝒴 = {C<sub>1</sub>, …, C<sub>G</sub>}.</p>
<ul><li><b>Binary classification:</b> 𝒴 = {0, 1} or 𝒴 = {−1, +1}.</li><li><b>Multi-class classification:</b> 𝒴 = {C<sub>1</sub>, …, C<sub>G</sub>} with G ≥ 3.</li></ul>
<p>Instead of predicting the discrete label one can fit a model to the <b>class probabilities</b></p>
<div class="formula" data-label="Class probability" data-tex="p_{C_g}(x_1,\\dots,x_p) = p_{C_g}(\\mathbf{x}) \\in [0,1], \\quad C_g \\in \\{C_1,\\dots,C_G\\}">p<sub>C<sub>g</sub></sub>(x<sub>1</sub>, …, x<sub>p</sub>) = p<sub>C<sub>g</sub></sub>(x) ∈ [0, 1], &nbsp; C<sub>g</sub> ∈ {C<sub>1</sub>, …, C<sub>G</sub>}</div>
<ul><li>Predicting class probabilities can be seen as a <b>regression problem</b> whose real-valued outcomes are converted to the interval [0, 1].</li>
<li>Probabilities give <b>more informative feedback</b> (to the algorithms) than labels, because a label prediction is simply either right or wrong.</li>
<li>They <b>require thresholds</b> to convert probabilities into labels (binary: predict positive if p̂(x) ≥ θ).</li>
<li>They quantify the <b>certainty</b> of a classification and can be used to <b>illustrate decision boundaries</b>.</li></ul>
<p>In mlr3 this is the learner's <code>predict_type</code>: <code>"response"</code> (labels) or <code>"prob"</code> (probabilities).</p>`,
        food: `<p>A <b>food-safety taster</b>: each dish is an observation, its sourness, off-smell and age are the <b>features</b>, "spoiled / fresh" is the binary <b>class</b> (four grades would be multi-class). "I'm 80% sure it's spoiled" is a <b>class probability</b>; the house rule "bin it at ≥ 50%" is the <b>threshold</b>.</p>`,
        football: `<p>An <b>NFL scouting department</b>: each prospect is an observation, combine and college numbers are <b>features</b>, "future starter: yes/no" is the binary <b>class</b> (projecting the draft round is multi-class). "70% chance he starts" is a <b>class probability</b>; the GM's rule "only draft grades ≥ 0.6" is the <b>threshold</b>.</p>`,
        moto: `<p><b>Inge, a TÜV-style inspector</b>: each bike is an observation, pad wear, tread depth and mileage are <b>features</b>, "<b>unsafe → fail</b> / safe → pass" is the binary <b>class</b> (positive = unsafe). "82% chance the brakes are unsafe" is a <b>class probability</b>; "fail if risk ≥ 0.5" is the <b>threshold θ</b>. Where it breaks: a real TÜV has fixed legal limits, Inge <em>learns</em> her rule.</p>`,
        keyPoints: ['f : 𝒳<sup>p</sup> → {C<sub>1</sub>,…,C<sub>G</sub>}; binary: {0,1} or {−1,+1}; multi-class: G ≥ 3.', 'Probabilities p<sub>C<sub>g</sub></sub>(x) ∈ [0,1] = a regression problem mapped to [0,1].', 'Probabilities are more informative, quantify certainty, show decision boundaries — but need a threshold to become labels.'],
        code: [{ caption: 'Labels vs. probabilities in mlr3', src: 'library(mlr3)\nlibrary(mlr3learners)\ntask = tsk("sonar")                       # binary task\nlearner = lrn("classif.kknn", k = 5, predict_type = "prob")\nlearner$train(task)\np = learner$predict(task)\nhead(p$prob)          # class probabilities\np$set_threshold(0.3)  # convert probabilities into labels with another threshold\np$response' }]
      },
      {
        id: 'multiclass',
        title: 'Multi-class classification: one-vs-one and one-vs-all',
        tldr: "Binary classifiers handle G classes via one-vs-one (pairwise majority vote) or one-vs-all (one per class, pick the most likely).",
        check: { type: 'mc', q: "How many binary classifiers does one-vs-one need for G = 4 classes?", options: ["4","8","6","16"], answer: 2, explain: "One-vs-one trains one classifier per pair: G(G−1)/2 = 4·3/2 = 6." },
        html: `<p>Many classifiers were initially designed for <b>binary</b> problems. They can still do multi-class classification by combining <b>several binary classifiers</b>:</p>
<ul><li><b>One-against-one (1-vs-1):</b> train one classifier for <em>every pair</em> of classes (G·(G−1)/2 of them) and take the <b>majority vote</b> of all pair-wise classifiers. Slide example (3 classes): the new point is classified 1× as green, 0× as blue, 2× as violet → majority vote: <b>violet</b>.</li>
<li><b>One-against-all (1-vs-all, one-vs-rest):</b> train one classifier per class (G of them: "this class vs. all the others") and choose the <b>most likely</b> class. Slide example: the new point could be green or violet (two classifiers claim it); it is more likely <b>violet</b> because it lies <b>farther away from the corresponding separating line</b> (more confident).</li></ul>
<div class="note">With 1-vs-all several classifiers can claim the same point (or none) — that's why a confidence/score ("most likely") is needed to break the conflict.</div>`,
        food: `<p>Three categories (fresh / borderline / spoiled). <b>1-vs-1:</b> three specialist tasters each compare just two categories; the dish goes to the category that wins most duels. <b>1-vs-all:</b> one taster per category asks "mine or anything else?"; if two claim the dish, the surest one (dish farthest on his side of the line) wins.</p>`,
        football: `<p>Three tiers (Day 1 / Day 2 / Day 3), so 3·2/2 = 3 matchups. <b>1-vs-1:</b> three head-to-head comparisons; the tier that wins most matchups is the projection. <b>1-vs-all:</b> each tier's area scout asks "is he one of mine?"; if two scouts claim him, the higher confidence grade gets him.</p>`,
        moto: `<p>Three verdicts: pass / minor defects / dangerous. <b>1-vs-1:</b> G(G−1)/2 = 3 specialist checks, each deciding between two verdicts; the bike gets the verdict that wins most duels. <b>1-vs-all:</b> one inspector per verdict asks "one of <em>mine</em>?"; if two claim it, the surest one (bike farthest on her side of the line) gets it.</p>`,
        keyPoints: ['1-vs-1: all pairwise classifiers, G(G−1)/2 of them, majority vote.', '1-vs-all: one classifier per class vs. the rest, pick the most likely class (farthest from its separating line).'],
      },
      {
        id: 'decision-boundaries',
        title: 'Visualizing decision boundaries',
        tldr: "A decision boundary is where the predicted class changes; its shape is a fingerprint of the learner.",
        check: { type: 'mc', q: "Which learner produces axis-parallel, rectangular decision regions?", options: ["Linear SVM","Decision tree","RBF-kernel SVM","kNN with large k"], answer: 1, explain: "Trees split on one feature at a time, giving step-like, axis-parallel boundaries. Linear SVMs give straight lines, RBF SVMs smooth curves." },
        html: `<p>A <b>decision boundary</b> is where the predicted class changes in feature space. Plotting the predicted class (or probability) on a fine grid over two features shows how a learner carves up the space. The slides compare four learners on <code>iris</code> (Petal Length vs. Sepal Width, classes setosa/versicolor/virginica):</p>
<ul><li><b>Decision tree:</b> axis-parallel, rectangular regions (step-like boundaries).</li>
<li><b>Random forest:</b> many trees averaged → still axis-parallel but more fragmented/fine-grained regions.</li>
<li><b>SVM (RBF kernel):</b> smooth, curved boundaries.</li>
<li><b>SVM (linear):</b> straight lines.</li></ul>
<p>Class probabilities make the picture richer: shading by probability shows where the model is uncertain (near the boundary).</p>
<div class="note">Same data, different learners → different boundaries. The shape of the boundary is a fingerprint of the learner's assumptions.</div>`,
        food: `<p>Map every (sourness, off-smell) point to the taster's verdict: the boundary is where it flips from fresh to spoiled. A rule-book taster (tree: "sourness &gt; 5 and smell &gt; 3") draws rectangles; a seasoned intuitive taster (RBF SVM) draws a smooth curve.</p>`,
        football: `<p>Plot prospects by 40-yard-dash speed against college production: the boundary is where the grade flips from "bust" to "starter". A checklist GM ("under 4.5 AND 1,000 yards") draws rectangles like a tree; a film-junkie scout draws a smooth curve like an RBF SVM.</p>`,
        moto: `<p>Plot bikes by brake-pad wear and tyre wear: the <b>decision boundary</b> is where PASS flips to FAIL. A checklist inspector ("pads &lt; 2 mm OR tread &lt; 1.6 mm → fail") draws <b>rectangles</b> like a tree; one who weighs both together draws a <b>smooth curve</b> like an RBF SVM; "fail below a pads + tread line" is a <b>linear</b> SVM.</p>`,
        keyPoints: ['Decision boundary = where the predicted class changes.', 'Trees/forests: axis-parallel boxes; linear SVM: straight lines; RBF SVM: smooth curves; kNN: jagged for small k.'],
      },
      {
        id: 'knn',
        title: 'k-Nearest Neighbour (kNN) classifier',
        tldr: "kNN predicts the majority class among the k nearest training points; class probabilities are neighbour proportions.",
        check: { type: 'mc', q: "With k = 5, three neighbours are class A and two are class B. What is p̂_A(x)?", options: ["0.4","0.5","1","0.6"], answer: 3, explain: "p̂_Cg(x) = (1/k)·#neighbours of class Cg = 3/5 = 0.6, and the predicted label is A." },
        html: `<p><b>Extremely simple idea:</b> for each (test) point x = (x<sub>1</sub>, …, x<sub>p</sub>) we want a prediction for, compute its neighbourhood <b>N<sub>k</sub>(x)</b> of the <b>k nearest neighbours</b> in the training data. The new observation <b>inherits the majority class</b> of its neighbourhood:</p>
<div class="formula" data-label="kNN prediction = majority vote" data-tex="\\hat f(\\mathbf{x}) = \\arg\\max_{C_g \\in \\{C_1,\\dots,C_G\\}} \\sum_{\\tilde{\\mathbf{x}} \\in N_k(\\mathbf{x})} \\mathbb{1}\\big(f(\\tilde{\\mathbf{x}}) = C_g\\big)">f̂(x) = arg max<sub>C<sub>g</sub></sub> Σ<sub>x̃ ∈ N<sub>k</sub>(x)</sub> 𝟙(f(x̃) = C<sub>g</sub>)</div>
<p>Similarly, the <b>class probabilities</b> are the ratios of neighbours belonging to each class:</p>
<div class="formula" data-label="kNN class probability = share of neighbours" data-tex="\\hat p_{C_g}(\\mathbf{x}) = \\frac{1}{k} \\sum_{\\tilde{\\mathbf{x}} \\in N_k(\\mathbf{x})} \\mathbb{1}\\big(f(\\tilde{\\mathbf{x}}) = C_g\\big)">p̂<sub>C<sub>g</sub></sub>(x) = (1/k) · Σ<sub>x̃ ∈ N<sub>k</sub>(x)</sub> 𝟙(f(x̃) = C<sub>g</sub>)</div>
<p>"Nearest" requires a <b>distance metric</b>. The slides give (note their 1/n normalisation over the n features):</p>
<div class="formula" data-label="Euclidean distance (L2, slide version with 1/n)" data-tex="\\lVert \\mathbf{x} - \\mathbf{y} \\rVert_2 = \\sqrt{\\frac{1}{n} \\sum_{i=1}^{n} (x_i - y_i)^2}">‖x − y‖<sub>2</sub> = √( (1/n) Σ<sub>i=1</sub><sup>n</sup> (x<sub>i</sub> − y<sub>i</sub>)² )</div><div class="formula" data-label="Manhattan distance (L1, slide version with 1/n)" data-tex="\\lVert \\mathbf{x} - \\mathbf{y} \\rVert_1 = \\frac{1}{n} \\sum_{i=1}^{n} \\lvert x_i - y_i \\rvert">‖x − y‖<sub>1</sub> = (1/n) Σ<sub>i=1</sub><sup>n</sup> |x<sub>i</sub> − y<sub>i</sub>|</div>
<p><b>Ties:</b> with two classes and an even k a 2:2 or 3:3 vote can happen. Common fixes: use an odd k (binary), break the tie at random, or by the closest neighbour (used in the widget).</p>
<p>mlr3's <code>lrn("classif.kknn")</code> additionally weights neighbours by distance by default (<code>kernel = "optimal"</code>); <code>kernel = "rectangular"</code> gives the plain unweighted vote from the slide.</p>
<p><b>Lazy learner:</b> there is no real training — "training" just stores the data; all the work happens at prediction time.</p>
<div class="note">Try it: click anywhere to place the query point, move k, switch the metric, and turn feature scaling off.</div>`,
        food: `<p><b>"This dish tastes like the 5 most similar dishes I know"</b>: remembered dishes with known outcome = <b>training data</b>, similarity in sourness/smell/age = <b>distance</b>, 5 = <b>k</b>; 3 of 5 spoiled → bin it, confidence 3/5 = 0.6. He keeps no rule book, only memories (lazy learner). Age in minutes would swamp a 1–10 sourness scale → <b>scale</b> features.</p>`,
        football: `<p><b>Player comps</b>: past draft classes with known careers = <b>training data</b>, similarity in 40 time, weight, production = <b>distance</b>, 5 comps = <b>k</b>; 3 of 5 became starters → "starter" with probability 3/5 = 0.6. Unscaled, weight (≈ 220 lbs) drowns out 40 time (≈ 4.5 s). Where it breaks: a prospect unlike anyone has "nearest" comps that aren't near.</p>`,
        moto: `<p><b>"Compare with the 5 most similar bikes in the service log"</b>: logged bikes with known outcome = <b>training data</b>, similarity in pad wear and mileage = <b>distance</b>, 5 = <b>k</b>; 3 of 5 unsafe → fail, confidence 3/5 = 0.6 (she keeps only the log: lazy learner). Unscaled mileage (≈ 30 000 km) swamps pad wear (≈ 3 mm) → standardise. Where it breaks: a brand-new model has no real look-alikes.</p>`,
        keyPoints: ['f̂(x) = majority class among the k nearest neighbours N<sub>k</sub>(x).', 'p̂<sub>C<sub>g</sub></sub>(x) = (1/k)·#neighbours of class C<sub>g</sub>.', 'Needs a distance (Euclidean L2 / Manhattan L1) and scaled features.', 'Ties: odd k for binary, random or nearest-neighbour tie-break.'],
        code: [{ caption: 'kNN in mlr3 (kknn package)', src: 'library(mlr3)\nlibrary(mlr3learners)\ntask = tsk("iris")\nlearner = lrn("classif.kknn", k = 5)   # kernel = "rectangular" -> unweighted majority vote\nsplit = partition(task, ratio = 0.7)\nlearner$train(task, row_ids = split$train)\npred = learner$predict(task, row_ids = split$test)\npred$score(msr("classif.acc"))' }],
        viz: [{ title: 'kNN decision boundary — move k, click to place a query point', caption: 'k = 1 overfits (islands around noise points), k = 25 smooths towards the majority; without scaling, feature 2 dominates and the boundary becomes horizontal bands.', mount: mountKNN },
          { title: 'Lens view: find the k most similar items', caption: 'Raise k and watch the verdict flip; click to move the newcomer, judged by its k ringed look-alikes.', mount: mountKNNScene }]
      },
      {
        id: 'knn-remarks',
        title: 'Effect of k and remarks on kNN',
        tldr: "Small k overfits, large k underfits; metric and feature scaling shape the neighbourhood, and kNN must store all training data.",
        check: { type: 'mc', q: "What happens with k = 1 in kNN?", options: ["Every point gets the overall majority class","The boundary becomes a straight line","The training data is learned by heart (overfitting)","Feature scaling stops mattering"], answer: 2, explain: "k = 1 reproduces every training label, giving jagged boundaries and islands around noise. Very large k underfits." },
        html: `<p>The slides show <code>kknn</code> on iris with k = 1, 3, 5, 15. The neighbourhood depends on:</p>
<ul><li><b>Number of neighbours k</b>
  <ul><li><b>too small</b> → learning the training data "by heart" (<b>overfitting</b>): k = 1 reproduces every training label, jagged boundary, islands around noisy points;</li>
  <li><b>too large</b> → extreme generalization (<b>underfitting</b> / majority vote): with k = n every point gets the overall majority class.</li></ul></li>
<li><b>The metric</b> used for defining (the shape of) the neighbourhood: Euclidean ball (circle) vs. Manhattan "diamond".</li>
<li><b>Scaling of the different features</b>: features with large numerical ranges dominate the distance → standardise/normalise first.</li></ul>
<p>Practical drawbacks:</p>
<ul><li><b>Memory-intensive</b> — the entire training data must be stored.</li>
<li><b>Computationally expensive</b> for large data sets — the k nearest neighbours must be computed per observation to predict.</li></ul>`,
        food: `<p>k = 1: he trusts only the single most similar dish — one weird yoghurt condemns every similar dish (overfitting). k = all dishes: he always says "most dishes are fresh" (majority vote, underfitting). He must remember every dish (memory-intensive), and searching a huge archive for the 5 most similar is slow.</p>`,
        football: `<p>k = 1: one comp only ("he looks like that guy who busted") — noisy. k = 200: every prospect gets the league-wide base rate — useless. The database must keep every past prospect (memory), and pulling comps for 300 prospects against 20 years of drafts is expensive.</p>`,
        moto: `<p>k = 1: one freak bike with a cracked disc makes every similar bike fail (overfitting). k = whole log: she just says "most bikes pass" (majority vote, underfitting). The whole log must be kept (memory-intensive), and finding the 5 most similar among 50 000 entries per inspection is slow (computationally expensive).</p>`,
        viz: [{ title: 'Training vs. test error as k grows', caption: 'Real kNN, computed live: at k = 1 training error is 0 but test error high; huge k drifts to the majority vote; green ring = sweet spot.', mount: mountKCurve }],
        keyPoints: ['Small k → overfitting ("by heart"); large k → underfitting (majority vote).', 'Neighbourhood shape depends on metric; feature scaling is essential.', 'kNN stores all training data (memory) and is slow to predict on large data.'],
      },
      {
        id: 'kernel-trick',
        title: 'The kernel trick',
        tldr: "The kernel trick maps data into a higher-dimensional space where a linear separation equals a non-linear boundary in the original space.",
        check: { type: 'tf', q: "With the kernel trick, a linear separation in the higher-dimensional space can correspond to a circular boundary in the original space.", answer: true, explain: "On the slide, a plane separating the lifted ring from the inner cluster maps back to a circle in (x₁, x₂)." },
        html: `<p>Some classifiers (e.g. <b>kNN and SVMs</b>) use the so-called <b>kernel trick</b>:</p>
<ol><li><b>map</b> the problem into a higher-dimensional space, e.g.
<div class="formula" data-label="Feature map of the kernel trick" data-tex="\\Phi : \\mathbb{R}^2 \\to \\mathbb{R}^3, \\quad \\Phi(x_1, x_2) := \\big(x_1^2,\\ \\sqrt{2}\\, x_1 x_2,\\ x_2^2\\big)">Φ : ℝ² → ℝ³ &nbsp; with &nbsp; Φ(x<sub>1</sub>, x<sub>2</sub>) := (x<sub>1</sub>², √2 · x<sub>1</sub> · x<sub>2</sub>, x<sub>2</sub>²)</div></li>
<li><b>classify</b> the transformed (higher-dimensional) problem;</li>
<li><b>use the outcome</b> of that classification for the original problem.</li></ol>
<p>Slide picture: an inner (blue) cluster surrounded by a ring (green) — no straight line separates them in (x<sub>1</sub>, x<sub>2</sub>). After Φ the ring lies far from the origin in (x<sub>1</sub>², x<sub>2</sub>²) and a <b>plane</b> separates the two classes; mapped back, that plane is the <b>circle</b> drawn in the original plot.</p>
<p>Widget (1-D version): an inner class in the middle of a line cannot be separated by any single cut-point. With Φ(x) = (x, x²) a horizontal line x² = c separates them — the interval |x| &lt; √c back in 1-D.</p>
<div class="note">The "trick" part (beyond the slide): kernels compute inner products ⟨Φ(x), Φ(y)⟩ directly from x and y (here (x·y)²) without ever building the high-dimensional vectors.</div>`,
        food: `<p>Spoiled dishes are both too sour AND too bland, so no single cut on the sourness axis works. Add the derived property "(distance from ideal sourness)²": spoiled dishes are all high on it and one simple cut separates them. Not a fancier taster — a better-chosen extra sense.</p>`,
        football: `<p>Linemen both much too light AND much too heavy bust, so no single weight cut-off works. Add the feature "(weight − ideal)²": busts are all high on it and one straight cut separates them. That's Φ: a straight line in the lifted space is a "sweet-spot window" on the original board.</p>`,
        moto: `<p>Tyre pressure <b>too low AND too high</b> is dangerous, so no single cut-off works. Add "(pressure − recommended)²": every unsafe bike is high on it and one straight cut separates them. That's Φ: back on the gauge the cut is a <b>green window</b> (an interval), like the slide's plane upstairs = circle downstairs.</p>`,
        keyPoints: ['Kernel trick: map into a higher-dimensional space, classify there, use the result in the original space.', 'Slide map: Φ(x₁,x₂) = (x₁², √2·x₁x₂, x₂²), ℝ² → ℝ³.', 'Linear separation upstairs = non-linear (e.g. circular) boundary downstairs. Used by kNN and SVMs.'],
        viz: [{ title: 'Kernel trick: lift 1-D data with Φ(x) = (x, x²)', caption: 'No single cut-point works on the line; lift, then slide the line to zero errors — the shaded band is the non-linear rule back in 1-D.', mount: mountKernel }]
      },
      {
        id: 'mce-accuracy',
        title: 'All-purpose metrics: mce, accuracy, and the baseline',
        tldr: "mce is the share of wrong predictions, accuracy = 1 − mce, and a model must beat the majority-class baseline.",
        check: { type: 'mc', q: "Data: 20% green, 10% violet, 70% orange. What accuracy does always predicting orange achieve?", options: ["70%","10%","33%","90%"], answer: 0, explain: "The majority-class proportion (70%) is the naive baseline accuracy a useful model has to beat." },
        html: `<p><b>Misclassification error (mce)</b>:</p>
<div class="formula" data-label="Misclassification error" data-tex="\\mathrm{mce}: \\{C_1,\\dots,C_G\\}^n \\times \\{C_1,\\dots,C_G\\}^n \\to [0,1], \\qquad \\mathrm{mce}(y, \\hat y) := \\frac{1}{n} \\sum_{i=1}^{n} \\mathbb{1}(y_i \\neq \\hat y_i)">mce(y, ŷ) := (1/n) Σ<sub>i=1</sub><sup>n</sup> 𝟙(y<sub>i</sub> ≠ ŷ<sub>i</sub>) ∈ [0, 1]</div>
<p>where 𝟙(y<sub>i</sub> ≠ ŷ<sub>i</sub>) is 1 if y<sub>i</sub> ≠ ŷ<sub>i</sub> and 0 otherwise. <b>Accuracy</b> complements it:</p>
<div class="formula" data-label="Accuracy" data-tex="\\mathrm{acc}(y, \\hat y) := 1 - \\mathrm{mce}(y, \\hat y)">acc(y, ŷ) := 1 − mce(y, ŷ)</div>
<p><b>Baseline:</b> data with 20% green, 10% violet, 70% orange observations. <b>Always predicting the majority class (orange) gives 70% accuracy</b> — the proportion of the majority class is a (strong) <b>naive baseline</b>. A model must beat it to be useful.</p>
<ul><li>Learning from <b>imbalanced data</b> can be much more difficult for an algorithm.</li>
<li>Typical counter-measures: <b>over-/undersampling</b>, <b>tuning class thresholds</b>.</li></ul>
<p>mlr3: <code>msr("classif.ce")</code> (mce), <code>msr("classif.acc")</code>.</p>`,
        food: `<p>mce = share of dishes the taster got wrong; accuracy = share he got right. If 70% of dishes are fresh anyway, a lazy taster who always says "fresh" scores 70% accuracy without tasting — the baseline he has to beat.</p>`,
        football: `<p>If 70% of drafted players never become starters, a scout who stamps "bust" on everyone is "70% accurate" and never finds a star. That majority-class baseline is the bar a scouting model must clear; the rare class (future starters) is what you're hunting.</p>`,
        moto: `<p>mce = share of bikes she got wrong; accuracy = share she got right. If 70% of bikes are safe anyway, stamping PASS on everything scores 70% — the majority-class <b>baseline</b> to beat. Imbalance fixes: show her more unsafe bikes (oversampling) or make her stricter (tune the threshold).</p>`,
        keyPoints: ['mce = (1/n)·Σ 𝟙(y<sub>i</sub> ≠ ŷ<sub>i</sub>); acc = 1 − mce.', 'Majority-class proportion = naive baseline (70% example).', 'Imbalanced data: over-/undersampling, tuning class thresholds.']
      },
      {
        id: 'confusion-matrix',
        title: 'Confusion matrix and its rates (TPR, TNR, FPR, precision, F1)',
        tldr: "The confusion matrix splits errors into FP and FN; rates like recall, specificity and precision expose what accuracy hides.",
        check: { type: 'mc', q: "Which formula gives recall (sensitivity, tpr)?", options: ["TP/(TP+FP)","TN/(TN+FP)","FP/(TN+FP)","TP/(TP+FN)"], answer: 3, explain: "Recall is the share of truly positive observations detected: TP/(TP+FN). TP/(TP+FP) is precision." },
        html: `<p>Binary case: only a <b>positive</b> and a <b>negative</b> class. Predicting pos./neg. depends on a <b>threshold θ ∈ [0, 1]</b>. The frequency table of (true, predicted) pairs is the <b>confusion matrix</b> (rows = predicted class ŷ, columns = true class y, as on the slides):</p>
<table><tr><th></th><th>True: Positive</th><th>True: Negative</th></tr><tr><th>Pred.: Positive</th><td>True Positive (TP)</td><td>False Positive (FP)</td></tr><tr><th>Pred.: Negative</th><td>False Negative (FN)</td><td>True Negative (TN)</td></tr></table>
<div class="formula" data-label="mce — ratio of all misclassified" data-tex="\\mathrm{mce} := \\frac{FP + FN}{TP + FP + FN + TN}">mce := (FP + FN)/(TP + FP + FN + TN)</div><div class="formula" data-label="Accuracy — ratio of all correctly classified" data-tex="\\mathrm{acc} := \\frac{TP + TN}{TP + FP + FN + TN}">acc := (TP + TN)/(TP + FP + FN + TN)</div>
<p>mce and acc <b>neglect the type</b> of correct classification (TP vs TN) and of misclassification (FN vs FP) → <b>not suitable for imbalanced data</b>.</p>
<div class="formula" data-label="True positive rate = recall = sensitivity (÷ TRUE positives)" data-tex="\\mathrm{tpr} = \\mathrm{rec} = \\mathrm{sens} := \\frac{TP}{TP + FN} \\in [0,1]">tpr = rec = sens := TP/(TP + FN) ∈ [0,1]</div>
<p>Rate of detecting positives among all truly positive observations. Example: ratio of spam mails that are actually detected as such.</p>
<div class="formula" data-label="True negative rate = specificity = selectivity" data-tex="\\mathrm{tnr} = \\mathrm{spec} := \\frac{TN}{TN + FP} \\in [0,1]">tnr = spec := TN/(TN + FP) ∈ [0,1]</div>
<p>Rate of detecting negatives among all truly negative observations. Example: rate of a "negative" Covid-19 test if one is not infected. It complements the <b>false positive rate</b> ("probability of false alarm"):</p>
<div class="formula" data-label="False positive rate — probability of false alarm" data-tex="\\mathrm{fpr} := \\frac{FP}{TN + FP} = 1 - \\mathrm{tnr}">fpr := FP/(TN + FP) = 1 − tnr</div>
<div class="formula" data-label="Precision = positive predictive value (÷ PREDICTED positives)" data-tex="\\mathrm{prec} = \\mathrm{ppv} := \\frac{TP}{TP + FP} \\in [0,1]">prec = ppv := TP/(TP + FP) ∈ [0,1]</div>
<p>Ratio of truly positive observations among all observations <em>predicted</em> positive.</p>
<div class="formula" data-label="F1 — harmonic mean of precision and recall (no TN!)" data-tex="F_1 := 2 \\cdot \\frac{\\mathrm{prec} \\cdot \\mathrm{rec}}{\\mathrm{prec} + \\mathrm{rec}} = \\frac{2\\,TP}{2\\,TP + FP + FN} \\in [0,1]">F1 := 2·(prec·rec)/(prec + rec) = 2·TP/(2·TP + FP + FN)</div>
<p>F1 is the <b>harmonic mean</b> of precision and recall, <b>ignores the TNs</b>, and is frequently used with <b>imbalanced data</b>.</p>
<div class="trap">Denominators: recall/tpr divides by the <b>true</b> positives (column TP+FN); precision divides by the <b>predicted</b> positives (row TP+FP); fpr divides by the true negatives (TN+FP).</div>`,
        food: `<p>Positive = <b>spoiled</b>. TP: spoiled dish binned; <b>FP: good food thrown away</b>; <b>FN: spoiled food served</b> (the dangerous error); TN: fresh dish served. Recall = share of spoiled dishes caught; specificity = share of fresh dishes let through (FPR = fresh ones wrongly binned); precision = how often "spoiled" is right; F1 ignores the many correctly served dishes (TN).</p>`,
        football: `<p>Positive = <b>future starter</b> (we draft him). TP: drafted a real starter; <b>FP: wasted pick</b> on a bust; <b>FN: passed on a star</b>; TN: correctly passed on a bust. Recall = share of real starters we grabbed; precision = hit rate of our picks; FPR = share of busts we wasted picks on; F1 ignores the hundreds of busts correctly passed on (TN).</p>`,
        moto: `<p>Positive = <b>unsafe</b> (fail). TP: unsafe bike failed; <b>FP: safe bike failed</b> (angry owner); <b>FN: dangerous bike passed</b> (the error that ends in a crash); TN: safe bike passed. Recall = share of unsafe bikes caught; specificity = share of safe bikes passed (FPR = safe ones failed); precision = how often FAIL is right; F1 ignores the mass of correctly passed bikes (TN).</p>`,
        keyPoints: ["Rows = predicted, columns = true (slide layout).","tpr = rec = sens = TP/(TP+FN); tnr = spec = TN/(TN+FP); fpr = 1 − tnr.","prec = TP/(TP+FP); F1 = 2·prec·rec/(prec+rec), ignores TN.","acc/mce neglect error type → unsuitable for imbalanced data."],
        code: [{ caption: 'Measures in mlr3', src: 'pred$confusion\npred$score(msrs(c("classif.acc", "classif.ce", "classif.tpr", "classif.tnr",\n                  "classif.fpr", "classif.precision", "classif.recall",\n                  "classif.fbeta")))   # fbeta with beta = 1 is F1' }],
        viz: [{ title: 'Metrics calculator — enter TP, FP, FN, TN', caption: 'Every formula is filled in with your numbers. Try the imbalanced preset: 99% accuracy, 0 recall.', mount: mountCalc },
          { title: 'Lens view: the confusion matrix as four bins', caption: 'Drag θ: each of twenty items lands in TP, FP, FN or TN; green bins = correct, red bins = the two kinds of error.', mount: mountCMScene }]
      },
      {
        id: 'roc',
        title: 'Thresholds, ROC curve and AUC',
        tldr: "The ROC curve plots tpr against fpr over all thresholds; AUC summarises it, with 0.5 = random and 1 = perfect.",
        check: { type: 'mc', q: "Where on the ROC plot is the ideal classifier?", options: ["Bottom-left (0,0)","Top-left (0,1)","On the diagonal","Top-right (1,1)"], answer: 1, explain: "Top-left means fpr = 0 (no FPs) and tpr = 1 (no FNs). The diagonal is the random baseline." },
        html: `<p>FP, TP, FN and TN depend on a <b>threshold parameter θ</b> (predict "true" if p̂<sub>C<sub>True</sub></sub>(x) ≥ θ). This creates a <b>trade-off between specificity and sensitivity</b>.</p>
<p>The <b>receiver operating characteristics (ROC) curve</b> shows it: x-axis = False Positive Rate (1 − specificity), y-axis = True Positive Rate (sensitivity).</p>
<div class="formula" data-label="One ROC point per threshold θ" data-tex="\\text{ROC point}(\\theta) = \\big(\\mathrm{fpr}(\\theta),\\ \\mathrm{tpr}(\\theta)\\big), \\qquad \\hat y = \\text{pos} \\iff \\hat p_{C_{True}}(\\mathbf{x}) \\ge \\theta">ROC point(θ) = (fpr(θ), tpr(θ)); predict positive iff p̂(x) ≥ θ</div><p>The <b>area under the curve (AUC) ∈ [0, 1]</b> quantifies the area covered by the ROC curve (slide example: AUC = 0.924).</p>
<p>Equivalent reading: AUC = probability that a random positive gets a higher score than a random negative.</p>
<p><b>Remarks on the ROC curve</b> (slide 22):</p>
<ul><li>ROC curves are only available for <b>binary</b> classification.</li>
<li>The underlying confusion matrix depends on θ ∈ [0, 1]: predictions are made via p̂<sub>C<sub>True</sub></sub>(x) ≥ θ.</li>
<li>Each point of the ROC curve is the <b>(fpr, tpr)-pair for one particular threshold θ</b>.</li>
<li><b>Ideal point</b> (= best classifier) is the <b>top-left corner</b>: tpr = 1 (no FNs) and fpr = 0 (no FPs).</li>
<li>The <b>diagonal</b> (randomly assign x% to the positive class) acts as <b>baseline</b> (AUC = 0.5).</li>
<li>Models with a <b>large AUC</b> are quite <b>robust regarding the choice of the threshold</b>.</li>
<li>If ROC curves of different models <b>cross</b> each other, <b>none is superior</b> to the other.</li></ul>
<p>Lowering θ moves the point <b>up and to the right</b> (more predicted positives: tpr and fpr both increase); θ = 0 gives (1,1), θ above all scores gives (0,0).</p>`,
        food: `<p>The threshold is <b>how picky</b> the taster is: low θ ("bin at the faintest doubt") catches nearly every spoiled dish (high TPR) but wastes good food (high FPR); high θ wastes little but serves some spoiled dishes. The ROC curve is his whole menu of pickiness settings; AUC = chance he rates a random spoiled dish as more suspicious than a random fresh one.</p>`,
        football: `<p>Move the <b>draft-grade cut-off</b>: a low one lands almost all future starters (high TPR) but burns picks on busts (high FPR); a high one wastes few picks but passes on stars. The ROC curve traces <b>share of busts drafted (FPR, x) against share of starters landed (TPR, y)</b>; AUC = probability the board ranks a random starter above a random bust. Crossing curves: neither model dominates.</p>`,
        moto: `<p>The threshold is <b>how strict the inspector is</b>: low θ ("fail at the slightest doubt") catches almost every unsafe bike (high TPR) but fails many safe ones (high FPR); high θ lets dangerous bikes roll out. The ROC curve is her whole range of strictness settings; AUC = chance she rates a random unsafe bike riskier than a random safe one. Crossing curves: neither inspector dominates.</p>`,
        keyPoints: ['ROC: x = fpr (1 − spec), y = tpr (sens); one point per threshold θ.', 'Ideal = top-left (0,1); diagonal = random baseline; AUC ∈ [0,1], 0.5 = random.', 'Large AUC → robust to threshold choice; crossing curves → no model superior.', 'Only for binary classification. Lower θ → both tpr and fpr go up.'],
        code: [{ caption: 'ROC & AUC in mlr3', src: 'learner = lrn("classif.rpart", predict_type = "prob")\nlearner$train(task, split$train)\npred = learner$predict(task, split$test)\npred$score(msr("classif.auc"))\nlibrary(mlr3viz)\nautoplot(pred, type = "roc")   # needs package precrec' }],
        viz: [{ title: 'Drag the threshold: confusion matrix, rates and the point on the ROC curve', caption: 'Drag θ: scores right of it (squares truly positive, circles truly negative) are predicted positive; the dot is your ROC point. Tutorial 02 flights reproduce Exercise 2.', mount: mountROC },
          { title: 'ROC vs. precision–recall, balanced vs. imbalanced', caption: 'Same classifier and scores: with 10× more negatives the ROC curve is unchanged but precision drops — why F1/precision matter for imbalanced data.', mount: mountPRROC }]
      },
      {
        id: 'design-decisions',
        title: "A user's design decisions in classification",
        tldr: "Before training, decide labels vs. probabilities and which measure fits your error costs and class importance.",
        check: { type: 'tf', q: "Choosing between precision and recall means deciding whether you care about a ratio w.r.t. the predicted class or the true class.", answer: true, explain: "Precision is relative to the predicted class, recall to the true class; this is one of the user's design decisions." },
        html: `<p>Before training anything, decide:</p>
<ul><li><b>Classification type:</b> class label (= response) vs. class probability; multilabel classification (not part of this course); cost-sensitive classification (not part of this course).</li>
<li><b>Performance measure:</b>
  <ul><li>Should all (mis)classifications be treated equally? (FP vs FN costs)</li>
  <li>Are we interested in a ratio w.r.t. the <b>predicted</b> class (precision) or the <b>true</b> class (recall, specificity)?</li>
  <li>Are all classes equally important, or which <b>threshold</b> should be used?</li></ul></li>
<li><b>Further issues:</b> stability / robustness of predictions; interpretability of the classifier.</li></ul>`,
        food: `<p>Kitchen policy meeting: verdict or confidence score? Serving a spoiled dish (FN, food poisoning) is worse than binning a fresh one (FP, waste), so we care about recall of "spoiled" and set a low threshold. Also: is the taster consistent day to day (stability), and can he explain himself to the health inspector (interpretability)?</p>`,
        football: `<p>Front-office meeting: hard yes/no grades or probabilities, and is a wasted 1st-round pick (FP) as bad as missing a star (FN)? Judge scouts by hit rate on picks (precision, relative to predicted) or by real starters found (recall, relative to truth)? Also: is the board stable year to year, and can the GM explain it to the owner?</p>`,
        moto: `<p>Workshop policy: PASS/FAIL sticker or risk score? Passing a bike with failing brakes (FN) is worse than failing a fine one (FP), so we want recall of "unsafe" and a low threshold. Judge her by "is a failed bike really unsafe" (precision, relative to predicted) or "unsafe bikes caught" (recall, relative to truth) — plus consistency (stability) and explainable FAILs (interpretability).</p>`,
        keyPoints: ['Decide: labels vs. probabilities.', 'Decide the measure: equal costs? ratio w.r.t. predicted (precision) or true class (recall)? class importance/threshold?', 'Also: stability/robustness and interpretability.']
      },
      {
        id: 'regression-loss',
        title: 'Regression and the squared error (L2 loss)',
        tldr: "Regression minimises a loss; the common L2 loss squares each residual, punishing big misses disproportionately.",
        check: { type: 'mc', q: "A residual of 3 has which L2 loss?", options: ["9","3","6","√3"], answer: 0, explain: "L2 loss = (y − ŷ)² = 3² = 9, the area of a square with side 3." },
        html: `<p>Regression: learn a model <code>f : 𝒳<sup>p</sup> → ℝ</code> that <b>minimizes the loss</b> between observed targets y<sub>i</sub> and predictions ŷ<sub>i</sub>. One of the most common losses is the <b>L2-loss</b>, also known as <b>squared error</b>:</p>
<div class="formula" data-label="L2-loss / squared error" data-tex="L(y, \\hat y) = (y - \\hat y)^2 \\in \\mathbb{R}_{\\ge 0}">L(y, ŷ) = (y − ŷ)² ∈ ℝ<sub>≥0</sub></div>
<p><b>Visualising squared errors</b> (slides 26–27): each residual y<sub>i</sub> − ŷ<sub>i</sub> is the vertical gap between the true point and the prediction; its squared error is the <b>area of a square</b> with that gap as side length.</p>
<p>Slide numbers: 1.96, 5.71, 0.57, 3.27 in the first fit; 0.69, 1.15, 1.21, 0.57 in the better fit — smaller squares = better model. Squaring makes all errors positive and punishes big misses disproportionately.</p>
<p>Literature: Montgomery, Peck & Vining (2012), <em>Introduction to Linear Regression Analysis</em>; Auer & Rottmann (2015), <em>Statistik und Ökonometrie für Wirtschaftswissenschaftler</em>.</p>`,
        food: `<p>The kitchen now predicts a number: the <b>portion weight</b> a recipe yields (chef = regression model, scale on the pass = truth y). Each miss (actual − predicted grams) is a residual; squared, a 40 g miss costs 16× as much as a 10 g miss.</p>`,
        football: `<p>Regression = <b>projecting rushing yards</b> for a running back. The <b>residual</b> is actual − projected yards. Squared error treats a 300-yard miss as 9× worse than a 100-yard miss, not 3×.</p>`,
        moto: `<p>Now the workshop predicts a <b>number</b>: a bike's <b>lap time</b> after tuning. The <b>residual</b> = actual − predicted lap time. Squared error: 2 s off costs 4, 4 s off costs 16 — a doubled miss is punished 4×, not 2×; picture each residual as the side of a square whose area is the squared error.</p>`,
        viz: [{ title: 'Lens view: residuals as arrows', caption: 'Item = true value, marker on the line = prediction, arrow = residual y − ŷ; switch models and watch SSRes, MSE and MAE.', mount: mountResidScene }],
        keyPoints: ['Regression: f : 𝒳<sup>p</sup> → ℝ minimizing a loss.', 'L2-loss / squared error: L(y, ŷ) = (y − ŷ)² ≥ 0.', 'Squared error = area of the square on the residual.']
      },
      {
        id: 'sums-of-squares',
        title: 'Sums of squares: SSTot, SSReg, SSRes',
        tldr: "SSTot = total variation, SSReg = explained, SSRes = unexplained; for least squares with intercept, SSTot = SSReg + SSRes.",
        check: { type: 'mc', q: "Which sum of squares does not depend on the model's predictions?", options: ["SSReg","SSRes","SSTot","None of them"], answer: 2, explain: "SSTot = Σ(yᵢ − ȳ)² only uses true targets and their mean. It is the baseline the model is compared against." },
        html: `<div class="formula" data-label="Total Sum of Squares — total variation" data-tex="SS_{Tot} = \\sum_{i=1}^{n} (y_i - \\bar y)^2">SSTot = Σ<sub>i=1</sub><sup>n</sup> (y<sub>i</sub> − ȳ)²</div>
<ul><li>Deviation of the true targets y<sub>i</sub> from their arithmetic mean ȳ.</li><li>Amount of variation within the data — proportional to the variance of y<sub>1</sub>,…,y<sub>n</sub>.</li><li>Provides a <b>baseline</b>: a regression model should be better than constantly predicting the mean.</li><li>SSTot is <b>independent of the predicted values</b> (the two SSTot pictures on slide 29 are identical: 12.58, 6.56, 2.44, 3.82, 3.05, 22.56).</li></ul>
<div class="formula" data-label="Sum of Squares due to Regression — explained" data-tex="SS_{Reg} = \\sum_{i=1}^{n} (\\hat y_i - \\bar y)^2">SSReg = Σ<sub>i=1</sub><sup>n</sup> (ŷ<sub>i</sub> − ȳ)²</div>
<ul><li>Deviation of the predictions ŷ<sub>i</sub> from the mean ȳ.</li><li>Amount of variation that is <b>explained</b> by the model; a model should explain the data's variation as well as possible, i.e. SSReg → SSTot.</li></ul>
<div class="formula" data-label="Residual Sum of Squares — unexplained" data-tex="SS_{Res} = \\sum_{i=1}^{n} (y_i - \\hat y_i)^2">SSRes = Σ<sub>i=1</sub><sup>n</sup> (y<sub>i</sub> − ŷ<sub>i</sub>)²</div>
<ul><li>Deviation between true y<sub>i</sub> and predicted ŷ<sub>i</sub>.</li><li>Alternative view on explained variation: "avoid making errors"; good models minimize it, i.e. SSRes → 0.</li></ul>
<div class="formula" data-label="Decomposition (holds for a least-squares fit with intercept)" data-tex="SS_{Tot} = SS_{Reg} + SS_{Res}">SSTot = SSReg + SSRes</div><p>For the <b>least-squares linear model with intercept</b>: <b>SSTot = SSReg + SSRes</b> (Tutorial 02, Ex. 3 checks this numerically: SST − (SSR + SSE) ≈ −2.7·10⁻¹² ≈ 0).</p>
<p>The tutorial uses the alternative names SST (= SSTot), SSR (= SSReg) and SSE (error sum of squares = SSRes).</p>
<div class="trap">Name clash: in the tutorial "SSR" means regression sum of squares, but many textbooks use SSR for the <em>residual</em> sum. Stick to the lecture's SSTot/SSReg/SSRes and always write down the formula.</div>`,
        food: `<p><b>SSTot</b> = total plate-to-plate variation in portion weight around the average plate; always predicting "average plate" leaves all of it unexplained. <b>SSReg</b> = how far the cook's predictions move away from the average plate (explained); <b>SSRes</b> = Σ (actual − predicted plate)², what remains.</p>`,
        football: `<p><b>SSTot</b> = total spread of rushing yards around the league-average back; projecting "league average" for everyone explains nothing. <b>SSReg</b> = the spread your projections create by differentiating backs (carries, O-line grade); <b>SSRes</b> = Σ (actual − projected)², the misses the analytics staff gets grilled about.</p>`,
        moto: `<p><b>SSTot</b> = total spread of lap times around the average — it needs only the stopwatch, not the model. <b>SSReg</b> = spread the predictions create by telling bikes apart (power, tyres, rider), the explained part; <b>SSRes</b> = Σ (actual − predicted lap)², the unexplained part. Least-squares line with intercept: SSTot = SSReg + SSRes.</p>`,
        keyPoints: ['SSTot = Σ(y<sub>i</sub> − ȳ)² — total variation, baseline, independent of the model.', 'SSReg = Σ(ŷ<sub>i</sub> − ȳ)² — explained variation; want SSReg → SSTot.', 'SSRes = Σ(y<sub>i</sub> − ŷ<sub>i</sub>)² — unexplained/errors; want SSRes → 0.', 'Least squares with intercept: SSTot = SSReg + SSRes.'],
        viz: [{ title: 'Draw the sums of squares as real squares', caption: 'Tilt the line: "Fit least squares" gives minimal SSRes and SSReg + SSRes = SSTot, "Predict the mean" gives R² = 0, a bad line makes R² negative.', mount: mountSS }]
      },
      {
        id: 'r2',
        title: 'Coefficient of determination R² and adjusted R²',
        tldr: "R² = 1 − SSRes/SSTot is the share of explained variation; prefer adjusted R², since R² never drops when features are added.",
        check: { type: 'tf', q: "R² can be negative.", answer: true, explain: "If SSRes > SSTot, the model is worse than predicting the mean, so R² < 0." },
        html: `<div class="formula" data-label="Coefficient of determination" data-tex="R^2 = 1 - \\frac{SS_{Res}}{SS_{Tot}}">R² = 1 − SSRes/SSTot</div>
<ul><li>Ratio of variation that is <b>explained</b> by the regression model.</li><li>Values close to <b>1</b> are preferable.</li><li>In extreme cases R² can be <b>negative</b> → the model is <b>worse than predicting the mean</b> value (SSRes &gt; SSTot).</li><li>As R² is basically a ratio, it is mostly <b>independent of the variable's scaling</b>.</li></ul>
<div class="formula" data-label="Adjusted R² (n observations, p features)" data-tex="R^2_{adj} = 1 - (1 - R^2)\\,\\frac{n - 1}{n - p - 1} = 1 - \\frac{SS_{Res}/(n - p - 1)}{SS_{Tot}/(n - 1)}">R²<sub>adj</sub> = 1 − (1 − R²) · (n − 1)/(n − p − 1)</div>
<ul><li>R² <b>increases</b> (never decreases) when additional features are added to the model — even useless ones.</li><li>The adjusted version counteracts this; n observations, p features.</li><li>R²<sub>adj</sub> <b>is to be preferred over R²</b>.</li></ul>
<p>Tutorial 02: <code>lm(Volume ~ Girth + Height, data = trees)</code> gives Multiple R² = 0.948 and Adjusted R² = 0.9442 (n = 31, p = 2) → Girth and Height together explain 94.8% of the variance in tree volume.</p>`,
        food: `<p>R² = share of plate-to-plate variation in portion weight the prediction explains (0.9 → 90% "understood"); negative R² = worse than always saying "average plate". Adding "colour of the chef's apron" still nudges R² up; R²<sub>adj</sub> charges a fee per added ingredient so useless ones don't look helpful.</p>`,
        football: `<p>R² = share of the variance in rushing yards your projection explains. Adding "jersey number" never lowers R². R²<sub>adj</sub> penalises each extra feature (p) relative to sample size (n), like a salary-cap hit per roster spot: only features that pay for themselves raise it.</p>`,
        moto: `<p>R² = share of lap-time variation the prediction explains (0.95 → 95% captured); negative R² = worse than saying "average lap" for every bike. Adding "colour of the fairing" never lowers R². <b>R²<sub>adj</sub></b> charges a weight penalty per extra part (p) relative to the number of bikes (n): only parts that genuinely help raise it.</p>`,
        viz: [{ title: 'R² as the explained share of SSTot (Tutorial 02 trees)', caption: 'Click a model to split SSTot = 8106.1 into SSReg and SSRes; the Girth-only bar and the bad model are extra illustrations, not course material.', mount: mountR2Bar }],
        keyPoints: ["R² = 1 − SSRes/SSTot; close to 1 good; negative = worse than the mean.","R² is mostly scale-independent.","R²<sub>adj</sub> = 1 − (1 − R²)(n − 1)/(n − p − 1); preferred, since R² grows with every feature."]
      },
      {
        id: 'mse-mae',
        title: 'MSE, RMSE and MAE',
        tldr: "MSE averages squared residuals (RMSE puts it in y's unit); MAE averages absolute residuals and is less outlier-sensitive.",
        check: { type: 'mc', q: "Which measure puts the least emphasis on large residuals (outliers)?", options: ["MSE","MAE","RMSE","SSRes"], answer: 1, explain: "MAE uses the L1 (absolute) loss, so large residuals are not squared. MSE, RMSE and SSRes are based on L2." },
        html: `<p>The sums above grow with the number of observations n. Instead of SSRes one usually looks at the <b>mean</b> of the squared residuals:</p>
<div class="formula" data-label="Mean squared error (L2)" data-tex="\\mathrm{MSE} = \\frac{1}{n} \\sum_{i=1}^{n} (y_i - \\hat y_i)^2 = \\frac{1}{n}\\, SS_{Res}">MSE = (1/n) Σ (y<sub>i</sub> − ŷ<sub>i</sub>)² = SSRes/n</div>
<p>For better interpretability use the <b>root mean squared error</b>, which is on the <b>same scale as the target</b>:</p>
<div class="formula" data-label="Root mean squared error — same unit as y" data-tex="\\mathrm{RMSE} = \\sqrt{\\mathrm{MSE}}">RMSE = √MSE</div>
<p>The MSE is based on the <b>L2-loss</b> (= Euclidean distance) of the residuals y<sub>i</sub> − ŷ<sub>i</sub>. In contrast, the <b>MAE</b> relies on the <b>L1-loss</b> (= absolute value / Manhattan distance):</p>
<div class="formula" data-label="Mean absolute error (L1)" data-tex="\\mathrm{MAE} = \\frac{1}{n} \\sum_{i=1}^{n} \\lvert y_i - \\hat y_i \\rvert">MAE = (1/n) Σ |y<sub>i</sub> − ŷ<sub>i</sub>|</div>
<p>The MAE puts <b>less emphasis on large deviations</b> / residuals (outliers) than the MSE.</p>
<p>mlr3: <code>msr("regr.mse")</code>, <code>msr("regr.rmse")</code>, <code>msr("regr.mae")</code>, <code>msr("regr.rsq")</code>.</p>`,
        food: `<p>MSE = average squared miss on portion weight, in g² (hard to picture); RMSE brings it back to grams ("typically about 12 g off"); MAE = average absolute miss in grams. One plate 200 g off (dropped ladle) blows up the MSE but moves the MAE only moderately.</p>`,
        football: `<p>MSE of rushing-yard projections is in yards² — meaningless to a coach; RMSE is in yards ("typically ~150 yards off over a season"); MAE is the average miss in yards. One back hurt in week 2 (off by 900 yards) dominates MSE/RMSE but counts only linearly in MAE.</p>`,
        moto: `<p>MSE of lap-time predictions is in s² (meaningless on the pit wall); <b>RMSE</b> is back in seconds ("typically ~0.8 s off"); <b>MAE</b> = average absolute miss in seconds. One bike that crashed on lap 1 (off by 40 s) dominates MSE/RMSE but counts only linearly in MAE — pick MAE if such outliers shouldn't steer the tuning.</p>`,
        keyPoints: ['MSE = SSRes/n (L2); RMSE = √MSE, same unit as y.', 'MAE = (1/n)Σ|y<sub>i</sub> − ŷ<sub>i</sub>| (L1), less sensitive to large residuals.'],
        code: [{ caption: 'Regression measures in mlr3', src: 'task = tsk("mtcars")\nlearner = lrn("regr.lm")\nlearner$train(task)\npred = learner$predict(task)\npred$score(msrs(c("regr.mse", "regr.rmse", "regr.mae", "regr.rsq")))' }],
        viz: [{ title: 'MSE vs. MAE: drag one residual into an outlier', caption: 'Grow the outlier: the squared bar (L2) explodes, the absolute bar (L1) grows linearly — see how much of SSRes the single outlier owns.', mount: mountLoss }]
      },
      {
        id: 'regression-comments',
        title: 'Comments on regression & wrap-up',
        tldr: "Regression also underlies classification probabilities; before modelling, define the task and how success is measured.",
        check: { type: 'tf', q: "Regression is irrelevant for classification problems.", answer: false, explain: "Predicting class probabilities is a regression into [0, 1], so regression matters for many classification problems." },
        html: `<p><b>Some comments on regression:</b></p>
<ul><li>Regression is important for many <b>classification (!)</b> problems — predicting class probabilities is a regression into [0, 1].</li>
<li>Usually <b>fewer design decisions</b> than in classification: prediction vs. explainability; performance measure.</li>
<li>You might need to <b>transform features and/or the target</b> variable to improve the model fit (e.g. log-transform a skewed target).</li></ul>
<p><b>Wrap-up</b> — before modelling ask:</p>
<ul><li><b>What is the actual task?</b> Classification (probabilities vs. labels; binary vs. multi-class) or regression?</li>
<li><b>How to measure success/failure?</b> Typical performance measures in supervised ML; weight/importance of different classes; robustness of learned models.</li></ul>
<p>The three wrap-up pictures summarise the module: kNN decision boundary (k = 5), ROC curve (AUC = 0.924), and residual squares.</p>`,
        food: `<p>Before the taster starts: is the job "label spoiled/fresh" or "estimate the portion weight", verdicts or confidence levels, and which mistake hurts more? For the weights, maybe work on the log scale if a few banquet platters are huge.</p>`,
        football: `<p>Before building the draft model: a yes/no starter call (classification) or a yards projection (regression), probabilities or hard grades? How much worse is a wasted 1st-rounder than a missed 7th-round star, and is the model stable across draft classes?</p>`,
        moto: `<p>Before modelling: is the job "PASS/FAIL" (classification) or "predict the lap time" (regression), sticker or risk score, and which mistake hurts more? Her risk score <em>is</em> a regression into [0,1]. For lap times, maybe transform the target (log, or km/h instead of seconds) if a few very slow outliers distort the fit.</p>`,
        keyPoints: ['Regression matters for classification (probabilities).', 'Fewer design decisions: prediction vs. explainability, measure; maybe transform features/target.', 'Wrap-up: define the task, then the success measure (class weights, robustness).']
      },
      {
        id: 'tutorial',
        title: 'Tutorial 02 — worked solutions',
        tldr: "Compute metrics from a confusion matrix, ROC points from thresholds, and R²/adjusted R² from a fitted lm.",
        check: { type: 'mc', q: "Spam example: TP = 4, FP = 0, FN = 2, TN = 4. What is the recall?", options: ["1","0.8","0.5","2/3"], answer: 3, explain: "Recall = TP/(TP+FN) = 4/6 = 2/3. Precision is 4/4 = 1, accuracy 0.8." },
        html: `<h4>Exercise 1 — spam classifier (positive = spam)</h4>
<p>10 mails, classification vs. ground truth: (spam,spam), (valid,valid), (valid,<b>spam</b>), (valid,valid), (valid,valid), (spam,spam), (spam,spam), (valid,valid), (spam,spam), (valid,<b>spam</b>).</p>
<table><tr><th></th><th>True: spam</th><th>True: valid</th></tr><tr><th>Pred.: spam</th><td>4</td><td>0</td></tr><tr><th>Pred.: valid</th><td>2</td><td>4</td></tr></table>
<p>TP = 4, FP = 0, TN = 4, FN = 2.</p>
<div class="formula" data-label="Exercise 1 worked out" data-tex="\\mathrm{acc} = \\tfrac{4+4}{4+0+4+2} = 0.8 \\quad \\mathrm{prec} = \\tfrac{4}{4+0} = 1 \\quad \\mathrm{rec} = \\tfrac{4}{4+2} = \\tfrac{2}{3} \\quad F_1 = 2 \\cdot \\tfrac{1 \\cdot 2/3}{1 + 2/3} = 2 \\cdot \\tfrac{2}{3} \\cdot \\tfrac{3}{5} = 0.8">acc = (4+4)/(4+0+4+2) = 0.8 · prec = 4/(4+0) = 1 · rec = 4/(4+2) = 2/3 · F1 = 2·(1·2/3)/(1+2/3) = 0.8</div>
<p><b>Conclusions:</b></p>
<ul><li>Perfect precision — every mail predicted as spam really is spam (important, since flagging a valid email as spam is a really bad outcome).</li>
<li>Recall is mediocre: only 2/3 of spam mails are detected.</li>
<li>Accuracy and F1 indicate okay overall performance; that both equal 0.8 is a <b>coincidence</b>.</li></ul>
<h4>Exercise 2 — late flights (positive = late), 12 flights</h4>
<p>Scores of the 6 late flights: 0.92, 0.78, 0.68, 0.80, 0.55, 0.68; of the 6 on-time flights: 0.45, 0.57, 0.55, 0.42, 0.28, 0.08. Rule: pred = 1 if prob ≥ θ.</p>
<p>(a/b) θ = 0.5: predicted late = flights 1,3,4,5,6,7,9,11 → TP = 6, FP = 2 (flights 5, 6), FN = 0, TN = 4.</p>
<table><tr><th>θ</th><th>TP</th><th>FP</th><th>FN</th><th>TN</th><th>tpr</th><th>fpr</th></tr>
<tr><td>0.1</td><td>6</td><td>5</td><td>0</td><td>1</td><td>1</td><td>5/6</td></tr>
<tr><td>0.3</td><td>6</td><td>4</td><td>0</td><td>2</td><td>1</td><td>4/6</td></tr>
<tr><td>0.5</td><td>6</td><td>2</td><td>0</td><td>4</td><td>1</td><td>2/6</td></tr>
<tr><td>0.6</td><td>5</td><td>0</td><td>1</td><td>6</td><td>5/6</td><td>0</td></tr>
<tr><td>0.8</td><td>2</td><td>0</td><td>4</td><td>6</td><td>2/6</td><td>0</td></tr></table>
<p>(d) Plot (fpr, tpr) for these thresholds, connect them (plus (0,0) and (1,1)) and add the dashed diagonal. <b>Interpretation:</b></p>
<ul><li>The classifier is better than a random baseline (curve above the diagonal).</li>
<li>A lower threshold generally increases both TPR and FPR because more flights are predicted late.</li>
<li>The optimal threshold is the point closest to the top-left corner — here θ = 0.6 (tpr = 5/6, fpr = 0).</li></ul>
<h4>Exercise 3 — trees: Volume ~ Girth + Height</h4>
<p>Fitted model: Volumê = −57.9877 + 4.7082·Girth + 0.3393·Height (all significant: Girth p &lt; 2e-16, Height p = 0.0145). Residual standard error 3.882 on 28 df; Multiple R² = 0.948, Adjusted R² = 0.9442; F = 255 on 2 and 28 df.</p>
<p>(b) SST = Σ(y − ȳ)² ≈ 8106.1, SSR = Σ(ŷ − ȳ)² ≈ 7684.2, SSE = Σ(y − ŷ)² ≈ 421.9; check SST − (SSR + SSE) ≈ 0. Then:</p><div class="formula" data-label="Exercise 3 worked out (n = 31, p = 2)" data-tex="R^2 = 1 - \\frac{421.9}{8106.1} \\approx 0.948, \\qquad R^2_{adj} = 1 - (1 - 0.948)\\cdot\\frac{31 - 1}{31 - 2 - 1} \\approx 0.944">R² = 1 − 421.9/8106.1 ≈ 0.948; R²adj ≈ 0.944</div>
<p>(c) Plot Volume vs. Girth coloured by Height with a fitted line.</p>
<p>(d) The linear model performs well: Girth and Height are both significant and together explain 94.8% of the variance in volume; the fitted line closely follows the points.</p>`,
        food: `<p>Exercise 1: the taster never bins a fresh dish (precision 1) but lets 1 in 3 spoiled dishes through (recall 2/3) — the worse error in a kitchen, so lower his threshold. Exercise 2 is the threshold dial: at 0.6 he catches 5 of 6 spoiled dishes without binning any fresh one.</p>`,
        football: `<p>Exercise 1: every player the scouts called a starter became one (precision 1, no wasted picks), but they passed on a third of the eventual starters (recall 2/3). Exercise 2: at cut-off 0.6 you land 5 of 6 starters with zero wasted picks. Exercise 3: projecting a back's yards from two stats with 94.8% of the variation explained.</p>`,
        moto: `<p>Exercise 1: the inspector never fails a safe bike (precision 1) but passes 1 in 3 unsafe bikes (recall 2/3) — the dangerous error, so make her stricter. Exercise 2: at θ = 0.6 she catches 5 of 6 unsafe bikes without failing a safe one. Exercise 3: predicting a number (like a lap time) from two measurements with 94.8% of the variation explained.</p>`,
        keyPoints: ['Ex1: TP 4, FP 0, FN 2, TN 4 → acc 0.8, prec 1, rec 2/3, F1 0.8.', 'Ex2: θ = 0.5 → TP 6, FP 2, FN 0, TN 4; ROC points (5/6,1), (4/6,1), (2/6,1), (0,5/6), (0,2/6).', 'Ex3: R² = 0.948, R²<sub>adj</sub> = 0.9442; SST = SSR + SSE.'],
        code: [
          { caption: 'Exercise 1', src: 'classification = c("spam", "valid", "valid", "valid", "valid",\n                   "spam", "spam", "valid", "spam", "valid")\nground_truth = c("spam", "valid", "spam", "valid", "valid",\n                 "spam", "spam", "valid", "spam", "spam")\nconv_mat = table(classification, ground_truth)\ntp = conv_mat[1,1]; fp = conv_mat[1,2]\nfn = conv_mat[2,1]; tn = conv_mat[2,2]\nacc  = (tp + tn)/sum(conv_mat)   # 0.8\nprec = tp/(tp + fp)              # 1\nrec  = tp/(tp + fn)              # 0.6666667\nF1   = 2 * (prec * rec)/(prec + rec)   # 0.8' },
          { caption: 'Exercise 2', src: 'library(tidyverse)\nflights <- data.frame(\n  flight = 1:12,\n  actual = c(1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0),\n  prob = c(0.92, 0.45, 0.78, 0.68, 0.57, 0.55,\n           0.80, 0.42, 0.55, 0.28, 0.68, 0.08))\npred_flights <- flights %>% mutate(pred = ifelse(prob >= 0.5, 1, 0))\ntable(factor(pred_flights$pred, levels = c(1, 0)),\n      factor(pred_flights$actual, levels = c(1, 0)))\nthre_pred_flights <- flights %>%\n  mutate(thre1 = ifelse(prob >= 0.1, 1, 0), thre3 = ifelse(prob >= 0.3, 1, 0),\n         thre5 = ifelse(prob >= 0.5, 1, 0), thre6 = ifelse(prob >= 0.6, 1, 0),\n         thre8 = ifelse(prob >= 0.8, 1, 0))\nroc_points <- tibble(threshold = c(0.1, 0.3, 0.5, 0.6, 0.8),\n                     fpr = c(5/6, 4/6, 2/6, 0, 0),\n                     tpr = c(1, 1, 1, 5/6, 2/6))\nroc_points %>% arrange(desc(threshold)) %>%\n  ggplot(aes(x = fpr, y = tpr)) + geom_point(size = 3) + geom_line() +\n  geom_abline(slope = 1, intercept = 0, linetype = "dashed") +\n  scale_x_continuous(limits = c(0, 1)) + scale_y_continuous(limits = c(0, 1)) +\n  theme_minimal()' },
          { caption: 'Exercise 3', src: 'data(trees)\ndf2 <- trees\nmodel <- lm(Volume ~ Girth + Height, data = df2)\nsummary(model)   # R^2 = 0.948, adj. R^2 = 0.9442\ny <- df2$Volume; y_hat <- predict(model); y_mean <- mean(y)\nSST <- sum((y - y_mean)^2)\nSSR <- sum((y_hat - y_mean)^2)\nSSE <- sum((y - y_hat)^2)\nSST - (SSR + SSE)   # -2.7e-12, i.e. 0\nggplot(df2, aes(x = Girth, y = Volume)) +\n  geom_point(aes(color = Height), size = 2) +\n  geom_smooth(method = "lm", se = FALSE) +\n  scale_color_gradient(low = "lightyellow", high = "orange")' }
        ]
      }
    ],
    pitfalls: [
      'Exam trap: precision and recall share the numerator TP but NOT the denominator — precision divides by predicted positives (TP+FP), recall by true positives (TP+FN).',
      'Exam trap: fpr = FP/(TN+FP) = 1 − specificity, NOT 1 − precision and NOT FP/(TP+FP).',
      'Exam trap: high accuracy on imbalanced data can be meaningless — always compare to the majority-class baseline (70% in the slide example).',
      'Exam trap: lowering the threshold increases BOTH tpr and fpr (moves up-right on the ROC curve); it does not trade one up and the other down.',
      'Exam trap: crossing ROC curves mean neither model is superior; AUC alone hides where they cross.',
      'Exam trap: ROC curves exist only for binary classification.',
      'Exam trap: kNN with k = 1 is overfitting (training error 0), very large k is underfitting (majority vote) — not the other way round.',
      'Exam trap: kNN without feature scaling lets the feature with the largest range dominate the distance.',
      'Exam trap: R² can be negative (model worse than the mean); R² never decreases when features are added → use adjusted R².',
      'Exam trap: SSTot does not depend on the model; SSTot = SSReg + SSRes only holds for least squares with intercept. Tutorial "SSR" = regression SS, "SSE" = residual SS.'
    ],
    flashcards: [
      { q: 'Binary vs. multi-class target space?', a: 'Binary: 𝒴 = {0,1} or {−1,+1}. Multi-class: 𝒴 = {C<sub>1</sub>,…,C<sub>G</sub>} with G ≥ 3.' },
      { q: 'Why predict class probabilities instead of labels?', a: 'More informative feedback (labels are just right/wrong), quantify certainty, illustrate decision boundaries; but need a threshold to become labels. It is a regression mapped to [0,1].' },
      { q: 'One-against-one?', a: 'Train a binary classifier for every pair of classes (G(G−1)/2) and take the majority vote.' },
      { q: 'One-against-all?', a: 'One classifier per class vs. the rest; choose the most likely class (e.g. farthest from its separating line).' },
      { q: 'kNN prediction formula', a: 'f̂(x) = argmax<sub>C<sub>g</sub></sub> Σ<sub>x̃∈N<sub>k</sub>(x)</sub> 𝟙(f(x̃) = C<sub>g</sub>) — majority class of the k nearest neighbours.' },
      { q: 'kNN class probability', a: 'p̂<sub>C<sub>g</sub></sub>(x) = (1/k) Σ<sub>x̃∈N<sub>k</sub>(x)</sub> 𝟙(f(x̃) = C<sub>g</sub>) — share of neighbours in class C<sub>g</sub>.' },
      { q: 'Slide definitions of Euclidean and Manhattan distance', a: '‖x−y‖<sub>2</sub> = √((1/n)Σ(x<sub>i</sub>−y<sub>i</sub>)²); ‖x−y‖<sub>1</sub> = (1/n)Σ|x<sub>i</sub>−y<sub>i</sub>|.' },
      { q: 'Effect of k in kNN', a: 'Too small → learns training data by heart (overfitting); too large → extreme generalization (underfitting / majority vote).' },
      { q: 'What does the kNN neighbourhood depend on?', a: 'Number of neighbours k, the distance metric (shape of neighbourhood), and the scaling of the features.' },
      { q: 'Two practical drawbacks of kNN', a: 'Memory-intensive (stores all training data); computationally expensive for large data (k nearest neighbours per observation).' },
      { q: 'Kernel trick (3 steps)', a: 'Map into a higher-dimensional space (e.g. Φ(x<sub>1</sub>,x<sub>2</sub>) = (x<sub>1</sub>², √2x<sub>1</sub>x<sub>2</sub>, x<sub>2</sub>²)), classify there, use the outcome for the original problem. Used by kNN and SVMs.' },
      { q: 'mce and accuracy', a: 'mce = (1/n)Σ𝟙(y<sub>i</sub>≠ŷ<sub>i</sub>) = (FP+FN)/(TP+FP+FN+TN); acc = 1 − mce = (TP+TN)/(TP+FP+FN+TN).' },
      { q: 'Majority-class baseline', a: 'Always predict the most frequent class; accuracy = its proportion (70% in the 20/10/70 example).' },
      { q: 'Counter-measures for imbalanced data', a: 'Over-/undersampling, tuning class thresholds.' },
      { q: 'Confusion matrix layout (slides)', a: 'Rows = predicted class (Positive: TP, FP; Negative: FN, TN), columns = true class.' },
      { q: 'TPR synonyms and formula', a: 'Recall = sensitivity: TP/(TP+FN). Share of true positives detected.' },
      { q: 'TNR synonyms and formula', a: 'Specificity = selectivity: TN/(TN+FP).' },
      { q: 'FPR formula', a: 'FP/(TN+FP) = 1 − tnr; "probability of false alarm".' },
      { q: 'Precision', a: 'Positive predictive value: TP/(TP+FP) — share of truly positive among predicted positive.' },
      { q: 'F1 score', a: '2·prec·rec/(prec+rec) = 2TP/(2TP+FP+FN). Harmonic mean, ignores TN, used for imbalanced data.' },
      { q: 'ROC curve axes', a: 'x: false positive rate (1 − specificity); y: true positive rate (sensitivity). One point per threshold θ.' },
      { q: 'Remarks on ROC (list)', a: 'Binary only; depends on θ; each point = (fpr,tpr) for one θ; ideal point top-left; diagonal = random baseline; large AUC = robust to threshold; crossing curves → none superior.' },
      { q: 'AUC', a: 'Area under the ROC curve ∈ [0,1]; 0.5 = random; = P(random positive scored above random negative).' },
      { q: "A user's design decisions in classification", a: 'Type (label vs. probability; multilabel & cost-sensitive not in course); measure (equal treatment of errors? ratio w.r.t. predicted or true class? class importance/threshold?); stability, interpretability.' },
      { q: 'L2-loss', a: 'L(y,ŷ) = (y − ŷ)² ≥ 0 (squared error).' },
      { q: 'SSTot, SSReg, SSRes', a: 'Σ(y<sub>i</sub>−ȳ)², Σ(ŷ<sub>i</sub>−ȳ)², Σ(y<sub>i</sub>−ŷ<sub>i</sub>)². Total, explained, residual variation.' },
      { q: 'R² and when is it negative?', a: 'R² = 1 − SSRes/SSTot; negative if SSRes > SSTot, i.e. worse than predicting the mean.' },
      { q: 'Adjusted R²', a: '1 − (1−R²)(n−1)/(n−p−1) = 1 − [SSRes/(n−p−1)]/[SSTot/(n−1)]; preferred because R² rises with every added feature.' },
      { q: 'MSE, RMSE, MAE', a: 'MSE = SSRes/n (L2); RMSE = √MSE (target scale); MAE = (1/n)Σ|y<sub>i</sub>−ŷ<sub>i</sub>| (L1, less emphasis on large residuals).' },
      { q: 'Comments on regression', a: 'Important for classification too; fewer design decisions (prediction vs. explainability, measure); may need to transform features/target.' }
    ],
    quiz: [
      { type: 'num', q: 'Tutorial Ex. 1 (spam = positive): TP = 4, FP = 0, FN = 2, TN = 4. Compute the <b>accuracy</b>.', answer: 0.8, tolerance: 0.005, explain: 'acc = (TP+TN)/(TP+FP+FN+TN) = (4+4)/10 = 0.8.', lens: { food: 'Correct verdicts of both kinds (spoiled binned + fresh served) out of all dishes.', football: 'Right calls of both kinds (starters drafted + busts passed on) out of the whole draft board.', moto: 'Right verdicts of both kinds (unsafe failed + safe passed) out of all bikes inspected.' } },
      { type: 'num', q: 'Same spam classifier: compute the <b>recall</b> (round to 2 decimals).', answer: 0.67, tolerance: 0.01, explain: 'rec = TP/(TP+FN) = 4/(4+2) = 2/3 ≈ 0.67 — only 2/3 of spam is caught.', lens: { food: 'Of the 6 truly spoiled dishes, how many did he catch?', football: 'Of the 6 real starters in the class, how many did you draft?', moto: 'Of the 6 truly unsafe bikes, how many did she fail?' } },
      { type: 'num', q: 'Same spam classifier: compute the <b>F1 score</b>.', answer: 0.8, tolerance: 0.005, explain: 'prec = 4/4 = 1, rec = 2/3. F1 = 2·(1·2/3)/(1+2/3) = (4/3)/(5/3) = 0.8. Equivalently 2TP/(2TP+FP+FN) = 8/10. Equal to accuracy only by coincidence.' },
      { type: 'mc', q: 'For the spam classifier (precision 1, recall 2/3), which conclusion is correct?', options: ['It flags many valid mails as spam', 'Every mail predicted as spam really is spam, but a third of spam slips through', 'Accuracy and F1 are always equal', 'It is worse than random'], answer: 1, explain: 'Precision 1 → no FP (no valid mail lost to the spam folder — the really bad outcome). Recall 2/3 → FN exist. acc = F1 = 0.8 is a coincidence.' },
      { type: 'num', q: 'Flights (Tutorial Ex. 2), threshold θ = 0.5 (pred late if prob ≥ 0.5). Compute the <b>FPR</b> (round to 2 decimals).', answer: 0.33, tolerance: 0.01, explain: 'On-time flights scores: 0.45, 0.57, 0.55, 0.42, 0.28, 0.08. At θ = 0.5 the 0.57 and 0.55 ones are predicted late → FP = 2, TN = 4, FPR = 2/6 ≈ 0.33.', lens: { food: 'Share of FRESH dishes wrongly binned.', football: 'Share of busts you wasted a pick on.', moto: 'Share of SAFE bikes wrongly failed — divide by all truly safe bikes, not by all bikes.' } },
      { type: 'num', q: 'Flights, θ = 0.6: compute the <b>TPR</b> (round to 2 decimals).', answer: 0.83, tolerance: 0.01, explain: 'Late flights: 0.92, 0.78, 0.68, 0.80, 0.55, 0.68. Five are ≥ 0.6, flight 9 (0.55) is not → TPR = 5/6 ≈ 0.83 (with FPR = 0).' },
      { type: 'num', q: 'Flights, θ = 0.5: compute the <b>precision</b>.', answer: 0.75, tolerance: 0.005, explain: 'TP = 6, FP = 2 → precision = 6/8 = 0.75.', lens: { food: 'When he says "spoiled", how often is he right?', football: 'Hit rate of your picks.', moto: 'Of all bikes she failed, how many were really unsafe?' } },
      { type: 'num', q: 'Flights: compute the exact <b>AUC</b> of the full ROC curve (all thresholds) using AUC = P(score of random late flight &gt; score of random on-time flight), ties count ½. Round to 2 decimals.', answer: 0.96, tolerance: 0.01, explain: '36 (late, on-time) pairs. Late scores 0.92, 0.80, 0.78, 0.68, 0.68 beat all 6 on-time scores (30 pairs). Late 0.55 beats 0.45, 0.42, 0.28, 0.08 (4), ties 0.55 (½), loses to 0.57 → 4.5. AUC = 34.5/36 ≈ 0.958. (Using only the 5 tutorial thresholds, trapezoids give ≈ 0.97 — the coarser curve.)' },
      { type: 'mc', q: 'In the flights ROC, which threshold is closest to the ideal point?', options: ['0.1', '0.3', '0.5', '0.6'], answer: 3, explain: 'θ = 0.6 gives (fpr, tpr) = (0, 5/6) — nearest to the top-left corner (0, 1). θ = 0.5 gives (1/3, 1).', lens: { food: 'The pickiness setting that catches most spoiled dishes while binning no fresh one.', football: 'The cut-off that lands most starters with zero wasted picks.', moto: 'The strictness that fails 5 of 6 unsafe bikes and no safe one.' } },
      { type: 'tf', q: 'Lowering the classification threshold generally increases both TPR and FPR.', answer: true, explain: 'More observations are predicted positive, so more true positives AND more false positives: the ROC point moves up and right.', lens: { food: 'A pickier taster bins more dishes — both spoiled AND fresh ones.', football: 'Lower the draft-grade bar: more starters AND more busts get drafted.', moto: 'A stricter inspector fails more bikes — unsafe AND safe ones.' } },
      { type: 'num', q: 'Specificity: TN = 90, FP = 10. Compute the specificity.', answer: 0.9, tolerance: 0.005, explain: 'spec = tnr = TN/(TN+FP) = 90/100 = 0.9; fpr = 1 − 0.9 = 0.1.' },
      { type: 'num', q: 'Classes: 20% green, 10% violet, 70% orange. Accuracy of the naive majority-class baseline?', answer: 0.7, tolerance: 0.005, explain: 'Always predicting orange is correct for 70% of observations → acc = 0.7. Any model must beat this.', lens: { food: 'A lazy taster calling every dish "fresh".', football: 'A scout stamping every prospect "bust".', moto: 'An inspector stamping PASS on every bike without looking.' } },
      { type: 'num', q: 'kNN with k = 5: three neighbours are "spoiled", two are "fresh". What is p̂<sub>spoiled</sub>(x)?', answer: 0.6, tolerance: 0.005, explain: 'p̂ = (1/k)·Σ𝟙(f(x̃) = spoiled) = 3/5 = 0.6; the majority vote predicts "spoiled".', lens: { food: 'It tastes like 3 of the 5 most similar dishes, which were spoiled.', football: '3 of his 5 player comps became starters.', moto: '3 of the 5 most similar bikes in the service log turned out unsafe.' } },
      { type: 'num', q: 'Using the slide definition ‖x − y‖<sub>2</sub> = √((1/n)Σ(x<sub>i</sub> − y<sub>i</sub>)²), compute the distance between x = (1, 2) and y = (4, 6) (n = 2 features). Round to 2 decimals.', answer: 3.54, tolerance: 0.01, explain: 'Differences 3 and 4 → squares 9 + 16 = 25; (1/2)·25 = 12.5; √12.5 ≈ 3.54. (Without the 1/n factor it would be the familiar 5.)' },
      { type: 'mc', q: 'kNN with k = 1 typically …', options: ['underfits (predicts the majority class)', 'overfits (learns the training data by heart)', 'is independent of feature scaling', 'needs no stored training data'], answer: 1, explain: 'Each training point is its own nearest neighbour → training error 0, jagged boundary: overfitting. Large k → underfitting/majority vote.', lens: { food: 'Trusting a single remembered dish — one weird batch decides everything.', football: 'One comp only — noise decides.', moto: 'One look-alike in the service log decides — a single freak bike sets the verdict.' } },
      { type: 'multi', q: 'Select ALL true statements about kNN.', options: ['It is memory-intensive because it stores the entire training data', 'Feature scaling affects the neighbourhood', 'The choice of distance metric changes the shape of the neighbourhood', 'Prediction is cheap even for very large data sets'], answer: [0, 1, 2], explain: 'Slides: neighbourhood depends on k, metric and scaling; memory-intensive; computationally expensive for large data since k nearest neighbours must be found per observation.' },
      { type: 'mc', q: 'What is the kernel trick?', options: ['Averaging many trees', 'Mapping the problem into a higher-dimensional space, classifying there, and using the result for the original problem', 'Removing features with low variance', 'Choosing k by cross-validation'], answer: 1, explain: 'E.g. Φ(x<sub>1</sub>,x<sub>2</sub>) = (x<sub>1</sub>², √2x<sub>1</sub>x<sub>2</sub>, x<sub>2</sub>²): a ring vs. inner cluster becomes linearly separable in ℝ³. Used by kNN and SVMs.' },
      { type: 'mc', q: 'One-against-one with G = 4 classes trains how many binary classifiers?', options: ['3', '4', '6', '12'], answer: 2, explain: 'One per pair: G(G−1)/2 = 4·3/2 = 6; prediction by majority vote. One-against-all would need 4.' },
      { type: 'multi', q: 'Select ALL correct remarks on ROC curves.', options: ['Only available for binary classification', 'Ideal point is the top-left corner (tpr = 1, fpr = 0)', 'If curves of two models cross, none of them is superior', 'The diagonal represents the perfect classifier'], answer: [0, 1, 2], explain: 'The diagonal is the random baseline (randomly assign x% to the positive class), not perfection.' },
      { type: 'tf', q: 'F1 takes the number of true negatives into account.', answer: false, explain: 'F1 = 2TP/(2TP+FP+FN) — TN does not appear. That is why it is popular for imbalanced data.' },
      { type: 'mc', q: 'fpr equals …', options: ['1 − precision', '1 − tnr', 'FP/(TP+FP)', '1 − recall'], answer: 1, explain: 'fpr = FP/(TN+FP) = 1 − TN/(TN+FP) = 1 − specificity (tnr).' },
      { type: 'num', q: 'Trees regression: SSRes ≈ 421.92, SSTot ≈ 8106.08. Compute R² (3 decimals).', answer: 0.948, tolerance: 0.002, explain: 'R² = 1 − 421.92/8106.08 = 1 − 0.052 = 0.948 → 94.8% of the variance in Volume explained.', lens: { food: 'Share of plate-to-plate variation the recipe model explains.', football: 'Share of the variation in yards your projection explains.', moto: 'Share of the lap-time spread your prediction explains.' } },
      { type: 'num', q: 'Trees regression: R² = 0.948, n = 31 trees, p = 2 features. Compute the adjusted R² (3 decimals).', answer: 0.944, tolerance: 0.002, explain: 'R²<sub>adj</sub> = 1 − (1 − 0.948)·(31 − 1)/(31 − 2 − 1) = 1 − 0.052·30/28 = 1 − 0.0557 ≈ 0.944 (summary(): 0.9442).' },
      { type: 'num', q: 'Residuals y<sub>i</sub> − ŷ<sub>i</sub> = 1, −2, 3, 0. Compute the RMSE (2 decimals).', answer: 1.87, tolerance: 0.01, explain: 'MSE = (1 + 4 + 9 + 0)/4 = 3.5; RMSE = √3.5 ≈ 1.87. (MAE = (1+2+3+0)/4 = 1.5.)', lens: { food: 'Grams off per plate; square, average, root → back in grams.', football: 'Yards off per back; RMSE is back in yards.', moto: 'Seconds off per predicted lap; RMSE is back in seconds.' } },
      { type: 'tf', q: 'R² can be negative.', answer: true, explain: 'If SSRes &gt; SSTot, R² = 1 − SSRes/SSTot &lt; 0: the model is worse than always predicting the mean.' },
      { type: 'mc', q: 'Which measure puts the LEAST emphasis on large residuals?', options: ['MSE', 'RMSE', 'MAE', 'SSRes'], answer: 2, explain: 'MAE uses the L1-loss |y − ŷ|; MSE/RMSE/SSRes square residuals (L2) and thus amplify large ones.', lens: { food: 'One dropped-ladle plate shouldn\'t dominate the score.', football: 'One injured back shouldn\'t dominate the grade.', moto: 'One bike that crashed on lap 1 shouldn\'t dominate the error.' } },
      { type: 'mc', q: 'SSReg measures …', options: ['Σ(y<sub>i</sub> − ȳ)², total variation', 'Σ(ŷ<sub>i</sub> − ȳ)², variation explained by the model', 'Σ(y<sub>i</sub> − ŷ<sub>i</sub>)², residual variation', 'Σ|y<sub>i</sub> − ŷ<sub>i</sub>|'], answer: 1, explain: 'SSReg = deviation of predictions from the mean = explained variation; a good model has SSReg → SSTot.' },
      { type: 'tf', q: 'SSTot depends on the fitted regression model.', answer: false, explain: 'SSTot = Σ(y<sub>i</sub> − ȳ)² only uses the true targets — the two SSTot plots on slide 29 are identical.' },
      { type: 'order', q: 'Put the kNN prediction steps in order.', items: ['Scale the features', 'Compute the distance from x to every training point', 'Select the k nearest neighbours N<sub>k</sub>(x)', 'Count the classes in N<sub>k</sub>(x) (probabilities = shares)', 'Predict the majority class'], explain: 'Scaling first so no feature dominates; then distances, neighbourhood, vote counts, arg max.' },
      { type: 'order', q: 'Order the steps of constructing an ROC curve (Tutorial Ex. 2).', items: ['Predict class probabilities', 'Choose a threshold θ and convert probabilities to labels (≥ θ → positive)', 'Build the confusion matrix', 'Compute (fpr, tpr) and plot the point', 'Repeat for other thresholds and connect the points'], explain: 'Each threshold gives one confusion matrix and one (fpr, tpr) pair; connecting them yields the ROC curve.' }
    ],
    glossary: [
      { term: 'Binary / multi-class classification', def: 'Target space with 2 classes ({0,1} or {−1,+1}) vs. G ≥ 3 classes.' },
      { term: 'Class probability', def: 'p<sub>C<sub>g</sub></sub>(x) ∈ [0,1]; converted to labels via a threshold.' },
      { term: 'One-against-one', def: 'Pairwise binary classifiers combined by majority vote.' },
      { term: 'One-against-all', def: 'One classifier per class vs. the rest; pick the most likely class.' },
      { term: 'Decision boundary', def: 'Where the predicted class changes in feature space.' },
      { term: 'k-nearest neighbours (kNN)', def: 'Predict the majority class of the k closest training points; probabilities = class shares among them.' },
      { term: 'Neighbourhood N<sub>k</sub>(x)', def: 'The k training observations closest to x under the chosen metric.' },
      { term: 'Euclidean / Manhattan distance', def: 'L2: √((1/n)Σ(x<sub>i</sub>−y<sub>i</sub>)²); L1: (1/n)Σ|x<sub>i</sub>−y<sub>i</sub>| (slide versions).' },
      { term: 'Kernel trick', def: 'Map to a higher-dimensional space, classify there, transfer the result back (kNN, SVMs).' },
      { term: 'Misclassification error (mce)', def: 'Share of wrongly classified observations; acc = 1 − mce.' },
      { term: 'Confusion matrix', def: 'Table of predicted vs. true classes: TP, FP, FN, TN.' },
      { term: 'TPR / recall / sensitivity', def: 'TP/(TP+FN).' },
      { term: 'TNR / specificity', def: 'TN/(TN+FP).' },
      { term: 'FPR', def: 'FP/(TN+FP) = 1 − tnr; probability of false alarm.' },
      { term: 'Precision / PPV', def: 'TP/(TP+FP).' },
      { term: 'F1 score', def: 'Harmonic mean of precision and recall = 2TP/(2TP+FP+FN).' },
      { term: 'ROC curve', def: '(fpr, tpr) pairs for all thresholds θ; binary only.' },
      { term: 'AUC', def: 'Area under the ROC curve ∈ [0,1]; 0.5 = random.' },
      { term: 'Threshold θ', def: 'Cut-off on the predicted probability: positive if p̂(x) ≥ θ.' },
      { term: 'L2-loss', def: 'Squared error (y − ŷ)².' },
      { term: 'SSTot / SSReg / SSRes', def: 'Σ(y−ȳ)², Σ(ŷ−ȳ)², Σ(y−ŷ)²: total, explained, residual variation.' },
      { term: 'R² / adjusted R²', def: '1 − SSRes/SSTot; adjusted: 1 − (1−R²)(n−1)/(n−p−1).' },
      { term: 'MSE / RMSE / MAE', def: 'SSRes/n; √MSE; (1/n)Σ|y−ŷ|.' }
    ]
  });
})();
