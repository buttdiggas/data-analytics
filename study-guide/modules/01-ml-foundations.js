/* 01-ml-foundations.js — MDA_02 General Concepts of ML, Part 1 + Tutorial 01 */
(function () {
  'use strict';

  /* ---------- small shared helpers (module-private) ---------- */
  function niceTicks(d0, d1, n) {
    const span = d1 - d0; if (!(span > 0)) return [d0];
    const raw = span / (n || 5), p = Math.pow(10, Math.floor(Math.log10(raw)));
    const m = raw / p, step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
    const out = []; for (let v = Math.ceil(d0 / step) * step; v <= d1 + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }
  /* draws grid + axes into s, returns scales */
  function frame(SG, s, W, H, xd, yd, o) {
    o = o || {};
    const small = W < 520;
    const m = { l: small ? 34 : 50, r: o.r || 12, t: o.t || 14, b: small ? 34 : 40 };
    const x = SG.scale(xd, [m.l, W - m.r]), y = SG.scale(yd, [H - m.b, m.t]);
    const g = SG.svg('g', {});
    niceTicks(xd[0], xd[1], small ? 3 : 6).forEach(t => {
      g.appendChild(SG.svg('line', { x1: x(t), x2: x(t), y1: m.t, y2: H - m.b, stroke: 'var(--grid)' }));
      g.appendChild(SG.svg('text', { x: x(t), y: H - m.b + 15, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }, SG.fmt(t, 2)));
    });
    niceTicks(yd[0], yd[1], small ? 3 : 5).forEach(t => {
      g.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), stroke: 'var(--grid)' }));
      g.appendChild(SG.svg('text', { x: m.l - 5, y: y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }, SG.fmt(t, 2)));
    });
    if (o.xl) g.appendChild(SG.svg('text', { x: (m.l + W - m.r) / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, o.xl));
    if (o.yl) g.appendChild(SG.svg('text', { x: 12, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)', transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` }, o.yl));
    s.appendChild(g);
    return { x, y, m };
  }
  let clipCounter = 0;
  function clip(SG, s, x0, y0, w, h) {
    const id = 'mlf-clip-' + (++clipCounter);
    s.appendChild(SG.svg('defs', {}, SG.svg('clipPath', { id }, SG.svg('rect', { x: x0, y: y0, width: w, height: h }))));
    return `url(#${id})`;
  }
  function infoBox(SG) {
    return SG.h('div', { style: { padding: '10px 12px', margin: '8px 0', border: '1px solid var(--grid)', borderRadius: '8px', background: 'var(--panel)', color: 'var(--ink)', fontSize: '14px', lineHeight: '1.45' } });
  }
  function lensPick(SG, obj) { const l = SG.lens(); return obj[l] || obj.plain; }

  /* Least squares (MGS-QR) for polynomial / linear fits */
  function lsq(A, y) {
    const n = A.length, p = A[0].length, Q = [], R = Array.from({ length: p }, () => new Array(p).fill(0));
    for (let j = 0; j < p; j++) {
      let v = A.map(r => r[j]);
      for (let i = 0; i < j; i++) { const qi = Q[i]; let d = 0; for (let k = 0; k < n; k++) d += qi[k] * v[k]; R[i][j] = d; v = v.map((vk, k) => vk - d * qi[k]); }
      let nr = Math.sqrt(v.reduce((a, b) => a + b * b, 0)); if (nr < 1e-12) nr = 1e-12;
      R[j][j] = nr; Q.push(v.map(vk => vk / nr));
    }
    const qty = Q.map(q => q.reduce((a, qk, k) => a + qk * y[k], 0)), c = new Array(p).fill(0);
    for (let i = p - 1; i >= 0; i--) { let sm = qty[i]; for (let j = i + 1; j < p; j++) sm -= R[i][j] * c[j]; c[i] = sm / R[i][i]; }
    return c;
  }
  function fitL2(pts) { const c = lsq(pts.map(p => [1, p.x]), pts.map(p => p.y)); return { a: c[0], b: c[1] }; }
  /* exact L1 (least absolute deviation) line: an optimum passes through 2 data points -> brute force over pairs */
  function fitL1(pts) {
    let best = null;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].x - pts[i].x; if (Math.abs(dx) < 1e-9) continue;
      const b = (pts[j].y - pts[i].y) / dx, a = pts[i].y - b * pts[i].x;
      const r = pts.reduce((s, p) => s + Math.abs(p.y - a - b * p.x), 0);
      if (!best || r < best.r - 1e-12) best = { a, b, r };
    }
    return best;
  }
  const mse = (pts, f) => pts.reduce((s, p) => s + (p.y - f(p.x)) ** 2, 0) / pts.length;
  const mae = (pts, f) => pts.reduce((s, p) => s + Math.abs(p.y - f(p.x)), 0) / pts.length;

  /* ================= VISUALIZATIONS ================= */

  /* 1) Interactive ML pipeline */
  const STAGES = [
    { k: 'data', label: 'Data', sub: 'training data',
      plain: '<b>Training data</b> Z = (Y X<sub>1</sub> … X<sub>p</sub>): n observations (rows), p features + the target. Before it becomes a task it is usually <em>preprocessed</em> (cleaning, encoding, scaling). Garbage in → garbage out.',
      food: 'The kitchen\'s <b>order book</b>: every past order with its ingredients/prep (features) and the guest rating (target). Rotten produce here spoils everything later.',
      football: 'The <b>film & stat archive</b>: every past play/prospect with down & distance or combine numbers (features) and what actually happened (target).',
      moto: 'The race team\'s <b>telemetry log</b>: every logged lap/bike with setup & condition data (features: tyre pressure, gearing, mileage, pad thickness) and the outcome (target: lap time, or passed/failed inspection). A mis-calibrated sensor here poisons every later step.',
      code: 'df = iris   # a data.frame' },
    { k: 'task', label: 'Task', sub: 'classif. / regr.',
      plain: 'The <b>task</b> defines <em>what</em> is modelled: feature data <u>and</u> target variable. The type of 𝒴 decides: categorical → classification task, numeric → regression task.',
      food: 'The <b>order ticket from the head chef</b>: “learn to predict whether a dish succeeds (yes/no)” or “predict the star rating” — which columns are ingredients, which column is the verdict.',
      football: 'The <b>assignment from the GM</b>: “predict first down yes/no” (classification) or “predict yards gained” (regression), with which stats count as inputs.',
      moto: 'The <b>spec sheet from the team boss</b>: “predict whether a bike passes TÜV inspection” (classification) or “predict the lap time in seconds” (regression) — which logged columns are inputs and which is the outcome.',
      code: 'task = tsk("iris")                     # built-in classification task\ntask = as_task_classif(df, target = "Species")' },
    { k: 'learner', label: 'Learner', sub: 'algorithm + hyperpars',
      plain: 'The <b>learner</b> encapsulates the algorithm (kNN, tree, linear regression…) plus its <b>hyperparameters</b> (e.g. k). It is data-independent — a recipe for learning, not yet learned.',
      food: 'The <b>apprentice chef with a learning method</b> (“copy the most similar past dishes”), plus settings you fix before he starts, like “look at 5 similar orders” (hyperparameter).',
      football: 'A <b>scout with a scouting method</b> (“compare to the most similar past prospects”) and settings fixed in advance, e.g. how many comps to look at.',
      moto: 'The <b>mechanic with a tuning method</b> (“set it up like the most similar bikes we ran before”) plus settings fixed before he starts, e.g. how many past bikes to compare (hyperparameter).',
      code: 'learner = lrn("classif.kknn", k = 5)  # hyperparameter k set here' },
    { k: 'train', label: 'Train', sub: 'fit on train data',
      plain: '<b>Training</b> = running the learner on the training part of the task. It searches the model parameters θ ∈ Θ that minimise the empirical risk R(θ) on the training data.',
      food: 'The apprentice <b>studies the order book</b> and adjusts his recipe until his guesses match past ratings as well as possible.',
      football: 'The scout <b>studies film</b> of past seasons and calibrates his grades until they match what really happened.',
      moto: 'The mechanic <b>works through the telemetry log on the dyno</b>, adjusting his setup rules until predicted lap times match the logged ones as closely as possible.',
      code: 'learner$train(task, row_ids = train_idx)' },
    { k: 'model', label: 'Model', sub: 'f̂ with fitted θ',
      plain: 'The <b>model</b> f̂ is the learner <em>instantiated on data</em>: parameters that are optimal for this data. Learner ≠ model!',
      food: 'The finished <b>recipe card</b>: concrete rules learned from <em>this</em> restaurant\'s orders.',
      football: 'The finished <b>scouting report / grading sheet</b> calibrated on this league\'s history.',
      moto: 'The finished <b>setup sheet</b> for this team\'s bikes: concrete numbers learned from <em>these</em> logs (the parameters).',
      code: 'learner$model   # the fitted model lives inside the learner after $train()' },
    { k: 'predict', label: 'Predict', sub: 'ŷ on test data',
      plain: '<b>Predict</b> on (preprocessed) <b>test data</b> the model has never seen: ŷ := f̂(x<sub>1</sub>, …, x<sub>p</sub>).',
      food: 'Use the recipe card on <b>tonight\'s new orders</b> and guess each guest\'s rating before they taste.',
      football: 'Apply the report to <b>this year\'s draft class</b> — players nobody has seen in the NFL yet.',
      moto: 'Use the setup sheet on <b>next weekend\'s track day</b> — a circuit and laps not in the log — and predict each lap time before the bikes go out.',
      code: 'pred = learner$predict(task, row_ids = test_idx)' },
    { k: 'eval', label: 'Evaluate', sub: 'performance measure',
      plain: 'Compare y with ŷ via a <b>performance measure</b> (loss). Inside the <b>evaluation cycle</b> one <em>resamples</em> and <em>tunes</em> hyperparameters, then goes back to the learner.',
      food: 'The <b>critic\'s scoring rule</b> grades the guesses against real ratings; bad grade → change settings and retrain (evaluation cycle).',
      football: 'The <b>GM grades the scout</b> against actual rookie production; poor grade → tweak the method, re-study film (evaluation cycle).',
      moto: 'The <b>lap timer</b> compares predicted and actual times; a bad score → change settings, re-run the dyno (evaluation cycle).',
      code: 'pred$score(msr("classif.acc"))\npred$confusion' }
  ];
  function vizPipeline(el, SG) {
    let sel = 0;
    const box = infoBox(SG);
    const render = () => {
      const st = STAGES[sel];
      box.innerHTML = `<b>${sel + 1}. ${st.label}</b> — ${st.plain}<br><span style="color:var(--muted)">${SG.lens() === 'plain' ? '' : ({ food: 'Kitchen: ', football: 'Front office: ', moto: 'Workshop: ' }[SG.lens()] || '') + (st[SG.lens()] || '')}</span><pre style="margin:6px 0 0;white-space:pre-wrap;font-size:13px">${SG.esc(st.code)}</pre>`;
    };
    const f = SG.fig(el, (s, W, H) => {
      const n = STAGES.length, perRow = W >= 640 ? n : 4, rows = Math.ceil(n / perRow);
      const gap = W < 520 ? 14 : 22, bw = (W - 20 - gap * (perRow - 1)) / perRow, bh = 54;
      const rowY = r => 26 + r * (bh + 60);
      s.appendChild(SG.svg('defs', {}, SG.svg('marker', { id: 'mlf-arr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, SG.svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--muted)' }))));
      const pos = STAGES.map((_, i) => { const r = Math.floor(i / perRow); let c = i % perRow; if (r % 2 === 1) c = perRow - 1 - c; return { x: 10 + c * (bw + gap), y: rowY(r), r }; });
      for (let i = 0; i < n - 1; i++) {
        const a = pos[i], b = pos[i + 1];
        let d;
        if (a.r === b.r) { const dir = b.x > a.x ? 1 : -1; const x1 = dir > 0 ? a.x + bw : a.x, x2 = dir > 0 ? b.x : b.x + bw; d = `M${x1},${a.y + bh / 2} L${x2},${b.y + bh / 2}`; }
        else d = `M${a.x + bw / 2},${a.y + bh} L${b.x + bw / 2},${b.y}`;
        s.appendChild(SG.svg('path', { d, stroke: 'var(--muted)', 'stroke-width': 1.6, fill: 'none', 'marker-end': 'url(#mlf-arr)' }));
      }
      /* evaluation cycle loop: evaluate -> learner (dashed) */
      const e = pos[n - 1], l = pos[2], yb = rowY(rows - 1) + bh + 22;
      s.appendChild(SG.svg('path', { d: `M${e.x + bw / 2},${e.y + bh} L${e.x + bw / 2},${yb} L${l.x + bw / 2 + (l.r === e.r ? 0 : 0)},${yb} L${l.x + bw / 2},${l.y + bh}`, stroke: 'var(--accent)', 'stroke-dasharray': '5 4', 'stroke-width': 1.6, fill: 'none', 'marker-end': 'url(#mlf-arr)' }));
      s.appendChild(SG.svg('text', { x: (e.x + l.x + bw) / 2, y: yb + 15, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, W < 520 ? 'evaluation cycle' : 'evaluation cycle: resample + tune hyperparameters'));
      STAGES.forEach((st, i) => {
        const p = pos[i], on = i === sel;
        const g = SG.svg('g', { style: 'cursor:pointer', tabindex: 0, onclick: () => { sel = i; render(); f.redraw(); }, onkeydown: ev => { if (ev.key === 'Enter') { sel = i; render(); f.redraw(); } } });
        g.appendChild(SG.svg('rect', { x: p.x, y: p.y, width: bw, height: bh, rx: 8, fill: on ? 'var(--accent)' : 'var(--panel)', 'fill-opacity': on ? 0.3 : 1, stroke: on ? 'var(--accent)' : 'var(--grid)', 'stroke-width': on ? 2.5 : 1.2 }));
        g.appendChild(SG.svg('text', { x: p.x + bw / 2, y: p.y + 23, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: 'var(--ink)' }, `${i + 1}. ${st.label}`));
        if (bw > 70) g.appendChild(SG.svg('text', { x: p.x + bw / 2, y: p.y + 41, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }, st.sub));
        s.appendChild(g);
      });
    }, { height: 250, label: 'Clickable ML pipeline' });
    el.appendChild(box); render();
    el.appendChild(SG.controls(SG.button('◀ Prev', () => { sel = (sel + STAGES.length - 1) % STAGES.length; render(); f.redraw(); }, { kind: 'ghost' }), SG.button('Next stage ▶', () => { sel = (sel + 1) % STAGES.length; render(); f.redraw(); }, { kind: 'primary' })));
    const un = SG.onLens(render);
    return () => { un(); f.destroy(); };
  }

  /* 2) Notation explorer (data matrix Z) */
  const IRIS5 = [[5.1, 3.5, 1.4, 0.2, 'setosa'], [7.0, 3.2, 4.7, 1.4, 'versicolor'], [6.3, 3.3, 6.0, 2.5, 'virginica'], [4.9, 3.0, 1.4, 0.2, 'setosa'], [6.4, 3.2, 4.5, 1.5, 'versicolor']];
  function vizNotation(el, SG) {
    let selc = { type: 'cell', i: 0, j: 1 };
    const box = infoBox(SG);
    const names = ['Species', 'Sepal.Length', 'Sepal.Width', 'Petal.Length', 'Petal.Width'];
    const render = () => {
      let t;
      if (selc.type === 'row') { const r = IRIS5[selc.i]; t = `<b>Observation i = ${selc.i + 1}</b> (a row): target y<sub>${selc.i + 1}</sub> = <code>${r[4]}</code>, feature values (x<sub>${selc.i + 1},1</sub>, …, x<sub>${selc.i + 1},4</sub>) = (${r.slice(0, 4).join(', ')}). The data set has n = 150 such rows.`; }
      else if (selc.type === 'col' && selc.j === 0) t = '<b>Target variable Y ∈ 𝒴</b> (response / outcome). Here 𝒴 = {setosa, versicolor, virginica} → G = 3 classes → <b>classification</b>.';
      else if (selc.type === 'col') t = `<b>Feature vector X<sub>${selc.j}</sub> ∈ 𝒳<sup>n</sup></b> (a column, “${names[selc.j]}”): n = 150 values of one input variable. X = (X<sub>1</sub>, …, X<sub>p</sub>) ∈ 𝒳<sup>n×p</sup> with p = 4; numeric by default (𝒳 ⊆ ℝ).`;
      else if (selc.j === 0) t = `<b>Y<sub>${selc.i + 1}</sub> = ${IRIS5[selc.i][4]}</b>: the observed target of observation ${selc.i + 1}.`;
      else t = `<b>X<sub>${selc.i + 1}${selc.j}</sub> = ${IRIS5[selc.i][selc.j - 1]}</b>: value of feature j = ${selc.j} (${names[selc.j]}) for observation i = ${selc.i + 1}. First index = row (observation), second = column (feature).`;
      const extra = { plain: '', food: '<br><span style="color:var(--muted)">Kitchen: row = one past order, feature column = one ingredient/prep variable, Y column = the guest\'s verdict.</span>', football: '<br><span style="color:var(--muted)">Front office: row = one prospect/play, feature column = one combine stat (e.g. 40-yd time), Y column = the outcome (first down? rookie yards?).</span>', moto: '<br><span style="color:var(--muted)">Workshop: row = one bike / logged lap, feature column = one measurement (tyre pressure, mileage, pad thickness), Y column = the outcome (lap time? passed inspection?).</span>' };
      box.innerHTML = t + lensPick(SG, extra);
    };
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520, cols = 5, lw = small ? 30 : 44, cw = (W - lw - 10) / cols, rh = 32, top = 8;
      const hdr = small ? ['Y', 'X₁', 'X₂', 'X₃', 'X₄'] : ['Y (Species)', 'X₁ Sepal.L', 'X₂ Sepal.W', 'X₃ Petal.L', 'X₄ Petal.W'];
      const isSel = (i, j) => (selc.type === 'cell' && selc.i === i && selc.j === j) || (selc.type === 'row' && selc.i === i) || (selc.type === 'col' && selc.j === j);
      hdr.forEach((h, j) => {
        const on = selc.type === 'col' && selc.j === j;
        const g = SG.svg('g', { style: 'cursor:pointer', onclick: () => { selc = { type: 'col', j }; render(); f.redraw(); } });
        g.appendChild(SG.svg('rect', { x: lw + j * cw, y: top, width: cw - 2, height: rh, rx: 4, fill: j === 0 ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': on ? 0.55 : 0.22 }));
        g.appendChild(SG.svg('text', { x: lw + j * cw + cw / 2, y: top + 20, 'text-anchor': 'middle', 'font-size': small ? 12 : 13, 'font-weight': 700, fill: 'var(--ink)' }, h));
        s.appendChild(g);
      });
      IRIS5.forEach((r, i) => {
        const yy = top + (i + 1) * (rh + 2);
        const gl = SG.svg('g', { style: 'cursor:pointer', onclick: () => { selc = { type: 'row', i }; render(); f.redraw(); } });
        gl.appendChild(SG.svg('rect', { x: 2, y: yy, width: lw - 6, height: rh, rx: 4, fill: 'var(--c3)', 'fill-opacity': selc.type === 'row' && selc.i === i ? 0.55 : 0.2 }));
        gl.appendChild(SG.svg('text', { x: lw / 2 - 1, y: yy + 20, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, 'i=' + (i + 1)));
        s.appendChild(gl);
        const vals = [r[4], r[0], r[1], r[2], r[3]];
        vals.forEach((v, j) => {
          const on = isSel(i, j);
          const g = SG.svg('g', { style: 'cursor:pointer', onclick: () => { selc = { type: 'cell', i, j }; render(); f.redraw(); } });
          g.appendChild(SG.svg('rect', { x: lw + j * cw, y: yy, width: cw - 2, height: rh, rx: 4, fill: on ? 'var(--accent)' : 'var(--panel)', 'fill-opacity': on ? 0.35 : 1, stroke: 'var(--grid)' }));
          g.appendChild(SG.svg('text', { x: lw + j * cw + cw / 2, y: yy + 20, 'text-anchor': 'middle', 'font-size': small ? 12 : 13, fill: 'var(--ink)' }, small && j === 0 ? String(v).slice(0, 4) : String(v)));
          s.appendChild(g);
        });
      });
      s.appendChild(SG.svg('text', { x: lw, y: top + 6 * (rh + 2) + 18, 'font-size': 12, fill: 'var(--muted)' }, '⋮  (n = 150 rows, p = 4 features) — click a header, a row label or a cell'));
    }, { height: 250, label: 'Data matrix notation explorer' });
    el.appendChild(box); render();
    const un = SG.onLens(render);
    return () => { un(); f.destroy(); };
  }

  /* 3) Classification vs regression on the same 2D cloud */
  function vizClassReg(el, SG) {
    const r = SG.rng(7), pts = [];
    for (let i = 0; i < 60; i++) { const x1 = 1 + 8 * r(); const x2 = 1.2 + 0.7 * x1 + 1.3 * SG.randn(r); const cls = (x2 + 0.45 * x1 + 0.8 * SG.randn(r)) > 7 ? 1 : 0; pts.push({ x1, x2, cls }); }
    /* logistic regression on (x1,x2), gradient descent on standardized features */
    const mu = [0, 1].map(k => pts.reduce((s, p) => s + (k ? p.x2 : p.x1), 0) / pts.length);
    const sd = [0, 1].map(k => Math.sqrt(pts.reduce((s, p) => s + ((k ? p.x2 : p.x1) - mu[k]) ** 2, 0) / pts.length));
    let w = [0, 0, 0];
    for (let it = 0; it < 4000; it++) {
      const gr = [0, 0, 0];
      pts.forEach(p => { const z1 = (p.x1 - mu[0]) / sd[0], z2 = (p.x2 - mu[1]) / sd[1]; const pr = 1 / (1 + Math.exp(-(w[0] + w[1] * z1 + w[2] * z2))); const e = pr - p.cls; gr[0] += e; gr[1] += e * z1; gr[2] += e * z2; });
      w = w.map((wi, k) => wi - 0.1 * gr[k] / pts.length);
    }
    const acc = pts.filter(p => ((w[0] + w[1] * (p.x1 - mu[0]) / sd[0] + w[2] * (p.x2 - mu[1]) / sd[1]) > 0 ? 1 : 0) === p.cls).length / pts.length;
    const lin = fitL2(pts.map(p => ({ x: p.x1, y: p.x2 })));
    const lin_mse = mse(pts.map(p => ({ x: p.x1, y: p.x2 })), x => lin.a + lin.b * x);
    let mode = 'classif';
    const LAB = {
      plain: { x1: 'x₁ (feature)', x2c: 'x₂ (feature)', x2r: 'y (numeric target)', c0: 'class C₁', c1: 'class C₂' },
      food: { x1: 'spice level (feature)', x2c: 'cooking time (feature)', x2r: 'guest rating (target)', c0: 'dish failed', c1: 'dish succeeded' },
      football: { x1: '40-yd dash rank (feature)', x2c: 'vertical jump (feature)', x2r: 'rookie yards (target)', c0: 'bust', c1: 'starter' },
      moto: { x1: 'mileage, 10k km (feature)', x2c: 'brake-pad wear (feature)', x2r: 'lap time loss, s (target)', c0: 'passed inspection', c1: 'failed inspection' }
    };
    const txt = SG.h('div', { style: { fontSize: '14px', color: 'var(--ink)', margin: '6px 0' } });
    const f = SG.fig(el, (s, W, H) => {
      const L = lensPick(SG, LAB);
      const fr = frame(SG, s, W, H, [0, 10], [0, 12], { xl: L.x1, yl: mode === 'classif' ? L.x2c : L.x2r });
      const { x, y, m } = fr;
      const cp = clip(SG, s, m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      if (mode === 'classif') {
        /* boundary: w0 + w1 z1 + w2 z2 = 0 -> x2 as function of x1 */
        const bx = x1 => mu[1] + sd[1] * (-(w[0] + w[1] * (x1 - mu[0]) / sd[0]) / w[2]);
        const poly = [[0, bx(0)], [10, bx(10)]];
        const above = `M${x(0)},${y(bx(0))} L${x(10)},${y(bx(10))} L${x(10)},${y(12)} L${x(0)},${y(12)} Z`;
        const below = `M${x(0)},${y(bx(0))} L${x(10)},${y(bx(10))} L${x(10)},${y(0)} L${x(0)},${y(0)} Z`;
        const upIs1 = w[2] > 0;
        s.appendChild(SG.svg('path', { d: above, fill: upIs1 ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': 0.12, 'clip-path': cp }));
        s.appendChild(SG.svg('path', { d: below, fill: upIs1 ? 'var(--c1)' : 'var(--c2)', 'fill-opacity': 0.12, 'clip-path': cp }));
        s.appendChild(SG.svg('line', { x1: x(poly[0][0]), y1: y(poly[0][1]), x2: x(poly[1][0]), y2: y(poly[1][1]), stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '6 4', 'clip-path': cp }));
        pts.forEach(p => s.appendChild(SG.svg(p.cls ? 'rect' : 'circle', p.cls ? { x: x(p.x1) - 4.5, y: y(p.x2) - 4.5, width: 9, height: 9, fill: 'var(--c2)', stroke: 'var(--bg)' } : { cx: x(p.x1), cy: y(p.x2), r: 5, fill: 'var(--c1)', stroke: 'var(--bg)' })));
        txt.innerHTML = `<b>Classification</b>: 𝒴 = {${L.c0}, ${L.c1}} (G = 2). Both axes are <em>features</em>; the colour/shape is the target. The learned model (logistic regression) is a <b>decision boundary</b> (dashed). Training accuracy = ${SG.fmt(acc * 100, 1)}%.`;
      } else {
        s.appendChild(SG.svg('line', { x1: x(0), y1: y(lin.a), x2: x(10), y2: y(lin.a + 10 * lin.b), stroke: 'var(--c4)', 'stroke-width': 2.5, 'clip-path': cp }));
        pts.forEach(p => {
          s.appendChild(SG.svg('line', { x1: x(p.x1), x2: x(p.x1), y1: y(p.x2), y2: y(lin.a + lin.b * p.x1), stroke: 'var(--muted)', 'stroke-opacity': 0.6 }));
          s.appendChild(SG.svg('circle', { cx: x(p.x1), cy: y(p.x2), r: 4.5, fill: 'var(--c3)', stroke: 'var(--bg)' }));
        });
        txt.innerHTML = `<b>Regression</b>: 𝒴 ⊆ ℝ. The vertical axis now IS the numeric target; the learned model is a <b>fitted line</b> ŷ = ${SG.fmt(lin.a, 2)} + ${SG.fmt(lin.b, 2)}·x₁ (grey = residuals y − ŷ). Training MSE = ${SG.fmt(lin_mse, 2)}.`;
      }
    }, { height: 320, label: 'classification vs regression' });
    el.appendChild(txt);
    const btns = [];
    const setMode = mo => { mode = mo; btns.forEach(b => b.classList.toggle('primary', b.dataset.m === mo)); f.redraw(); };
    const b1 = SG.button('Classification view', () => setMode('classif'), { kind: 'primary' }); b1.dataset.m = 'classif';
    const b2 = SG.button('Regression view', () => setMode('regr'), { kind: 'ghost' }); b2.dataset.m = 'regr';
    btns.push(b1, b2);
    el.appendChild(SG.controls(b1, b2));
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* iris-like sepal vs petal length data (simulated, seeded) */
  function irisLike() {
    const r = window.SG.rng(11), pts = [];
    for (let i = 0; i < 20; i++) { const x = 5.0 + 0.35 * window.SG.randn(r); pts.push({ x, y: 1.46 + 0.12 * (x - 5) + 0.17 * window.SG.randn(r) }); }
    for (let i = 0; i < 20; i++) { const x = 5.94 + 0.5 * window.SG.randn(r); pts.push({ x, y: 4.26 + 0.7 * (x - 5.94) + 0.35 * window.SG.randn(r) }); }
    for (let i = 0; i < 20; i++) { const x = 6.6 + 0.6 * window.SG.randn(r); pts.push({ x, y: 5.55 + 0.75 * (x - 6.6) + 0.35 * window.SG.randn(r) }); }
    return pts;
  }

  /* 4) Empirical risk explorer (slide 26) */
  function vizRisk(el, SG) {
    const pts = irisLike(), ols = fitL2(pts);
    let a = -1.6, b = 0.71, showRes = true;
    const out = infoBox(SG);
    const f = SG.fig(el, (s, W, H) => {
      const L = lensPick(SG, { plain: ['Sepal length [feature x]', 'Petal length [target]'], food: ['dough weight [feature x]', 'baking time [target]'], football: ['prospect weight [feature x]', 'rookie tackles [target]'], moto: ['engine size, 100 cc [feature x]', 'fuel use, l/100 km [target]'] });
      const { x, y, m } = frame(SG, s, W, H, [4, 8.2], [0, 8], { xl: L[0], yl: L[1] });
      const cp = clip(SG, s, m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      const fx = t => a + b * t;
      if (showRes) pts.forEach(p => s.appendChild(SG.svg('line', { x1: x(p.x), x2: x(p.x), y1: y(p.y), y2: y(fx(p.x)), stroke: 'var(--bad)', 'stroke-opacity': 0.45, 'clip-path': cp })));
      s.appendChild(SG.svg('line', { x1: x(4), y1: y(fx(4)), x2: x(8.2), y2: y(fx(8.2)), stroke: 'var(--c1)', 'stroke-width': 2.5, 'clip-path': cp }));
      pts.forEach(p => s.appendChild(SG.svg('circle', { cx: x(p.x), cy: y(p.y), r: 3.8, fill: 'var(--panel)', stroke: 'var(--ink)' })));
      const R2 = mse(pts, fx), R1 = mae(pts, fx), best = mse(pts, t => ols.a + ols.b * t);
      out.innerHTML = `f<sub>θ</sub>(x) = θ<sub>0</sub> + θ<sub>1</sub>x = ${SG.fmt(a, 2)} + ${SG.fmt(b, 2)}·x &nbsp;→&nbsp; <b>R(θ) = (1/n) Σ (y<sub>i</sub> − ŷ<sub>i</sub>)² = ${SG.fmt(R2)}</b> (squared loss), with absolute loss R(θ) = ${SG.fmt(R1)}. Lowest possible squared-loss risk here: ${SG.fmt(best)} at θ = (${SG.fmt(ols.a, 2)}, ${SG.fmt(ols.b, 2)}).`;
    }, { height: 320, label: 'Empirical risk explorer' });
    el.appendChild(out);
    const sa = SG.slider({ label: 'θ₀ (intercept)', min: -12, max: 6, step: 0.1, value: a, format: v => SG.fmt(v, 1), onInput: v => { a = v; f.redraw(); } });
    const sb = SG.slider({ label: 'θ₁ (slope)', min: -1, max: 4, step: 0.02, value: b, format: v => SG.fmt(v, 2), onInput: v => { b = v; f.redraw(); } });
    const setAB = (na, nb) => { a = na; b = nb; sa.querySelector('input').value = na; sa.querySelector('output').textContent = SG.fmt(na, 1); sb.querySelector('input').value = nb; sb.querySelector('output').textContent = SG.fmt(nb, 2); f.redraw(); };
    el.appendChild(SG.controls(sa, sb,
      SG.button('Red-like θ', () => setAB(-7.5, 2.5), { kind: 'ghost' }),
      SG.button('Blue-like θ', () => setAB(-1.6, 0.71), { kind: 'ghost' }),
      SG.button('Risk minimiser', () => setAB(+ols.a.toFixed(2), +ols.b.toFixed(2)), { kind: 'primary' }),
      SG.button('Toggle residuals', () => { showRes = !showRes; f.redraw(); }, { kind: 'ghost' })));
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* 5) L2 vs L1 fit with draggable outlier */
  function vizL1L2(el, SG) {
    const r = SG.rng(3), base = [];
    for (let i = 0; i < 12; i++) { const xx = 0.5 + i * 0.8; base.push({ x: xx, y: 1 + 0.6 * xx + 0.35 * SG.randn(r) }); }
    const out = { x: 7.3, y: 1.0 };
    let show = { l2: true, l1: true }, sc = null, dragging = false;
    const info = infoBox(SG);
    const f = SG.fig(el, (s, W, H) => {
      const L = lensPick(SG, { plain: ['x (feature)', 'y (target)'], food: ['prep minutes', 'guest rating'], football: ['carries', 'yards gained'], moto: ['laps on tyre', 'lap-time loss (tenths)'] });
      const fr = frame(SG, s, W, H, [0, 10], [-2, 12], { xl: L[0], yl: L[1] }); sc = fr;
      const { x, y, m } = fr; const cp = clip(SG, s, m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      const all = base.concat([out]); const l2 = fitL2(all), l1 = fitL1(all), cl = fitL2(base);
      s.appendChild(SG.svg('line', { x1: x(0), y1: y(cl.a), x2: x(10), y2: y(cl.a + 10 * cl.b), stroke: 'var(--muted)', 'stroke-dasharray': '2 4', 'stroke-width': 1.5, 'clip-path': cp }));
      if (show.l2) s.appendChild(SG.svg('line', { x1: x(0), y1: y(l2.a), x2: x(10), y2: y(l2.a + 10 * l2.b), stroke: 'var(--c1)', 'stroke-width': 3, 'clip-path': cp }));
      if (show.l1) s.appendChild(SG.svg('line', { x1: x(0), y1: y(l1.a), x2: x(10), y2: y(l1.a + 10 * l1.b), stroke: 'var(--c2)', 'stroke-width': 3, 'stroke-dasharray': '8 5', 'clip-path': cp }));
      base.forEach(p => s.appendChild(SG.svg('circle', { cx: x(p.x), cy: y(p.y), r: 4.5, fill: 'var(--ink)' })));
      s.appendChild(SG.svg('circle', { cx: x(out.x), cy: y(out.y), r: 9, fill: 'var(--bad)', stroke: 'var(--bg)', 'stroke-width': 2, style: 'cursor:grab', 'data-out': 1 }));
      s.appendChild(SG.svg('text', { x: x(out.x) + 12, y: y(out.y) + 4, 'font-size': 12, fill: 'var(--ink)' }, 'drag me'));
      const lx = m.l + 8; let ly = m.t + 14;
      [['L2 / MSE fit', 'var(--c1)', ''], ['L1 / MAE fit', 'var(--c2)', '8 5'], ['fit without outlier', 'var(--muted)', '2 4']].forEach(([t, c, d]) => {
        s.appendChild(SG.svg('line', { x1: lx, x2: lx + 24, y1: ly - 4, y2: ly - 4, stroke: c, 'stroke-width': 3, 'stroke-dasharray': d }));
        s.appendChild(SG.svg('text', { x: lx + 30, y: ly, 'font-size': 12, fill: 'var(--ink)' }, t)); ly += 17;
      });
      info.innerHTML = `Outlier at (${SG.fmt(out.x, 1)}, ${SG.fmt(out.y, 1)}). <b style="color:var(--c1)">L2</b> (minimises Σ(y−ŷ)²): ŷ = ${SG.fmt(l2.a, 2)} + ${SG.fmt(l2.b, 2)}x. <b style="color:var(--c2)">L1</b> (minimises Σ|y−ŷ|): ŷ = ${SG.fmt(l1.a, 2)} + ${SG.fmt(l1.b, 2)}x. Clean-data line: slope ${SG.fmt(cl.b, 2)}. Squaring makes one big residual dominate → the L2 line gets dragged; L1 barely moves. <em>Same data, same learner (a line), different loss → different model.</em>`;
    }, { height: 330, label: 'L1 versus L2 line fit with movable outlier' });
    const svgEl = f.svg;
    const toData = ev => { const rc = svgEl.getBoundingClientRect(); return { x: sc.x.invert(ev.clientX - rc.left), y: sc.y.invert(ev.clientY - rc.top) }; };
    const down = ev => { if (ev.target && ev.target.getAttribute && ev.target.getAttribute('data-out')) { dragging = true; ev.preventDefault(); } };
    const move = ev => { if (!dragging || !sc) return; const p = toData(ev); out.x = Math.max(0.2, Math.min(9.8, p.x)); out.y = Math.max(-1.8, Math.min(11.8, p.y)); f.redraw(); };
    const up = () => { dragging = false; };
    svgEl.addEventListener('pointerdown', down); svgEl.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    svgEl.style.touchAction = 'none';
    el.appendChild(info);
    const sy = SG.slider({ label: 'outlier y', min: -1.5, max: 11.5, step: 0.1, value: out.y, format: v => SG.fmt(v, 1), onInput: v => { out.y = v; f.redraw(); } });
    el.appendChild(SG.controls(sy,
      SG.button('Toggle L2', () => { show.l2 = !show.l2; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Toggle L1', () => { show.l1 = !show.l1; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Extreme outlier', () => { out.x = 9.5; out.y = -1.5; f.redraw(); }, { kind: 'ghost' })));
    const un = SG.onLens(() => f.redraw());
    return () => { un(); window.removeEventListener('pointerup', up); f.destroy(); };
  }

  /* 6) Model complexity: polynomial degree under/overfit */
  /* shared data for the complexity viz and its quiz figure: 12 train / 40 test points, polynomial fits of degree 0..11 */
  function complexityData(SG) {
    const r = SG.rng(21), g = t => Math.sin(2.2 * t) + 0.3 * t;
    const train = [], test = [];
    for (let i = 0; i < 12; i++) { const t = -1 + 2 * (i + 0.15 + 0.7 * r()) / 12; train.push({ x: t, y: g(t) + 0.28 * SG.randn(r) }); }
    for (let i = 0; i < 40; i++) { const t = -1 + 2 * r(); test.push({ x: t, y: g(t) + 0.28 * SG.randn(r) }); }
    const fits = []; for (let d = 0; d <= 11; d++) fits.push(lsq(train.map(p => Array.from({ length: d + 1 }, (_, k) => p.x ** k)), train.map(p => p.y)));
    const ev = (c, t) => c.reduce((s, ck, k) => s + ck * t ** k, 0);
    const errs = fits.map(c => ({ tr: mse(train, t => ev(c, t)), te: mse(test, t => ev(c, t)) }));
    return { g, train, test, fits, ev, errs };
  }
  function vizComplexity(el, SG) {
    const { g, train, test, fits, ev, errs } = complexityData(SG);
    let deg = 1, showTest = false;
    const info = infoBox(SG);
    const f = SG.fig(el, (s, W, H) => {
      const L = lensPick(SG, { plain: ['x', 'y'], food: ['oven temperature (scaled)', 'rating'], football: ['snap count (scaled)', 'yards'], moto: ['throttle opening (scaled)', 'power gain'] });
      const small = W < 560, mainW = small ? W : W * 0.64;
      const fr = frame(SG, s, mainW, H, [-1.05, 1.05], [-2.2, 2.2], { xl: L[0], yl: L[1] });
      const { x, y, m } = fr; const cp = clip(SG, s, m.l, m.t, mainW - m.l - m.r, H - m.t - m.b);
      const c = fits[deg]; let d = '';
      for (let i = 0; i <= 300; i++) { const t = -1.05 + 2.1 * i / 300; d += (i ? 'L' : 'M') + x(t) + ',' + y(Math.max(-50, Math.min(50, ev(c, t)))); }
      let dt = ''; for (let i = 0; i <= 100; i++) { const t = -1.05 + 2.1 * i / 100; dt += (i ? 'L' : 'M') + x(t) + ',' + y(g(t)); }
      s.appendChild(SG.svg('path', { d: dt, stroke: 'var(--muted)', 'stroke-dasharray': '3 4', fill: 'none', 'clip-path': cp }));
      s.appendChild(SG.svg('path', { d, stroke: 'var(--c1)', 'stroke-width': 2.5, fill: 'none', 'clip-path': cp }));
      if (showTest) test.forEach(p => s.appendChild(SG.svg('circle', { cx: x(p.x), cy: y(p.y), r: 3.5, fill: 'none', stroke: 'var(--c2)', 'stroke-width': 1.5 })));
      train.forEach(p => s.appendChild(SG.svg('circle', { cx: x(p.x), cy: y(p.y), r: 5, fill: 'var(--ink)' })));
      if (!small) {
        /* error-vs-degree mini chart */
        const x0 = mainW + 10, w2 = W - x0 - 8;
        const sx = SG.scale([0, 11], [x0 + 34, x0 + w2]), lg = v => Math.log10(Math.max(1e-4, v)), sy = SG.scale([-3.2, 1], [H - 40, 20]);
        s.appendChild(SG.svg('text', { x: x0 + 34, y: 12, 'font-size': 12, fill: 'var(--ink)' }, 'MSE (log) vs degree'));
        [-3, -2, -1, 0, 1].forEach(t => { s.appendChild(SG.svg('line', { x1: x0 + 34, x2: x0 + w2, y1: sy(t), y2: sy(t), stroke: 'var(--grid)' })); s.appendChild(SG.svg('text', { x: x0 + 30, y: sy(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }, '1e' + t)); });
        const pl = k => errs.map((e, i) => (i ? 'L' : 'M') + sx(i) + ',' + sy(Math.min(1, lg(e[k])))).join('');
        s.appendChild(SG.svg('path', { d: pl('tr'), stroke: 'var(--ink)', 'stroke-width': 2, fill: 'none' }));
        s.appendChild(SG.svg('path', { d: pl('te'), stroke: 'var(--c2)', 'stroke-width': 2, fill: 'none', 'stroke-dasharray': '6 3' }));
        s.appendChild(SG.svg('line', { x1: sx(deg), x2: sx(deg), y1: 20, y2: H - 40, stroke: 'var(--accent)', 'stroke-width': 2 }));
        s.appendChild(SG.svg('text', { x: x0 + 34, y: H - 22, 'font-size': 12, fill: 'var(--ink)' }, 'solid = train, dashed = test'));
        s.appendChild(SG.svg('text', { x: x0 + 34, y: H - 6, 'font-size': 12, fill: 'var(--muted)' }, 'degree 0 … 11'));
      }
      const e = errs[deg], verdict = deg <= 1 ? 'UNDERFIT — too simple, misses the curve (high train AND test error)' : deg <= 5 ? 'good balance — captures the pattern, not the noise' : deg <= 8 ? 'starting to OVERFIT — wiggles to chase noise' : 'OVERFIT — near-interpolates the 12 training points; test error explodes';
      info.innerHTML = `Degree <b>${deg}</b> polynomial (${deg + 1} parameters θ, fitted by least squares). Training MSE = <b>${/* 2dp exception: near-zero training MSE of high degrees keeps 2 significant digits */ e.tr >= 0.01 ? SG.fmt(e.tr) : e.tr < 0.0005 ? '≈ 0' : SG.sig(e.tr)}</b>, test MSE (40 unseen points) = <b>${SG.fmt(e.te)}</b>. ${verdict}. The degree is a <em>hyperparameter</em>: training error alone always rewards more complexity.`;
    }, { height: 320, label: 'Polynomial degree under- vs overfitting' });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.slider({ label: 'polynomial degree', min: 0, max: 11, step: 1, value: deg, onInput: v => { deg = v; f.redraw(); } }),
      SG.button('Show / hide test points', () => { showTest = !showTest; f.redraw(); }, { kind: 'ghost' })));
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* 7) kNN classifier (Tutorial 01) */
  function vizKnn(el, SG) {
    const r = SG.rng(5), train = [];
    const spec = [['setosa', 1.46, 0.17, 0.25, 0.1], ['versicolor', 4.26, 0.47, 1.33, 0.2], ['virginica', 5.55, 0.55, 2.03, 0.27]];
    spec.forEach(([nm, ml, sl, mw, sw], c) => { for (let i = 0; i < 40; i++) { const pl = ml + sl * SG.randn(r); train.push({ x: pl, y: Math.max(0.1, mw + sw * SG.randn(r) + 0.15 * (pl - ml) * (c ? 1 : 0)), c }); } });
    let q = { x: 4.9, y: 1.6 }, k = 3, regions = false, sc = null;
    const info = infoBox(SG);
    const knn = (pt, kk) => {
      const d = train.map((p, i) => ({ i, d: Math.sqrt((p.x - pt.x) ** 2 + (p.y - pt.y) ** 2) })).sort((a, b) => a.d - b.d).slice(0, kk);
      const votes = [0, 0, 0]; d.forEach(o => votes[train[o.i].c]++);
      const mx = Math.max(...votes); const win = votes.indexOf(mx); /* ties -> first level, like sort(table) keeps order */
      return { nn: d, votes, win };
    };
    const f = SG.fig(el, (s, W, H) => {
      const fr = frame(SG, s, W, H, [0.5, 7.2], [-0.2, 3], { xl: 'Petal.Length (feature)', yl: 'Petal.Width (feature)' }); sc = fr;
      const { x, y, m } = fr;
      if (regions) {
        const nx = W < 520 ? 30 : 55, ny = 26, dx = 6.7 / nx, dy = 3.2 / ny;
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const cx = 0.5 + (i + 0.5) * dx, cy = -0.2 + (j + 0.5) * dy; const w = knn({ x: cx, y: cy }, k).win;
          s.appendChild(SG.svg('rect', { x: x(cx - dx / 2), y: y(cy + dy / 2), width: x(dx) - x(0) + 0.5, height: y(0) - y(dy) + 0.5, fill: SG.color(w + 1), 'fill-opacity': 0.13 }));
        }
      }
      const res = knn(q, k);
      res.nn.forEach(o => { const p = train[o.i]; s.appendChild(SG.svg('line', { x1: x(q.x), y1: y(q.y), x2: x(p.x), y2: y(p.y), stroke: 'var(--ink)', 'stroke-opacity': 0.5 })); });
      train.forEach(p => s.appendChild(SG.svg('circle', { cx: x(p.x), cy: y(p.y), r: 4, fill: SG.color(p.c + 1), 'fill-opacity': 0.85 })));
      res.nn.forEach(o => { const p = train[o.i]; s.appendChild(SG.svg('circle', { cx: x(p.x), cy: y(p.y), r: 7, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5 })); });
      s.appendChild(SG.svg('path', { d: `M${x(q.x) - 8},${y(q.y)} L${x(q.x) + 8},${y(q.y)} M${x(q.x)},${y(q.y) - 8} L${x(q.x)},${y(q.y) + 8}`, stroke: 'var(--ink)', 'stroke-width': 3 }));
      let lx = W - (W < 520 ? 96 : 120), ly = m.t + 14;
      spec.forEach((sp, c) => { s.appendChild(SG.svg('circle', { cx: lx, cy: ly - 4, r: 5, fill: SG.color(c + 1) })); s.appendChild(SG.svg('text', { x: lx + 9, y: ly, 'font-size': 12, fill: 'var(--ink)' }, sp[0])); ly += 17; });
      info.innerHTML = `Query point x = (Petal.Length ${SG.fmt(q.x, 2)}, Petal.Width ${SG.fmt(q.y, 2)}). The ${k} nearest training points (Euclidean distance √Σ(p<sub>j</sub>−q<sub>j</sub>)²): ${res.nn.map(o => spec[train[o.i].c][0] + ' (d=' + SG.fmt(o.d, 2) + ')').slice(0, 7).join(', ')}${k > 7 ? ', …' : ''}. Votes: setosa ${res.votes[0]}, versicolor ${res.votes[1]}, virginica ${res.votes[2]} → <b>prediction: ${spec[res.win][0]}</b> (majority vote). Click anywhere to move the query.`;
    }, { height: 330, label: 'k nearest neighbour classifier' });
    f.svg.addEventListener('click', ev => { if (!sc) return; const rc = f.svg.getBoundingClientRect(); q = { x: sc.x.invert(ev.clientX - rc.left), y: sc.y.invert(ev.clientY - rc.top) }; f.redraw(); });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.slider({ label: 'k (neighbours)', min: 1, max: 25, step: 1, value: k, onInput: v => { k = v; f.redraw(); } }),
      SG.button('Toggle decision regions', () => { regions = !regions; f.redraw(); }, { kind: 'ghost' })));
    return () => f.destroy();
  }

  /* ================= v3: NEW CHARTS ================= */
  const rafFn = cb => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(cb) : setTimeout(cb, 16));
  const cafFn = id => { if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id); clearTimeout(id); };
  /* path string through points — D3 line generator when available, plain SVG path otherwise */
  function linePath(ptsXY) {
    if (window.d3 && typeof window.d3.line === 'function') { const p = window.d3.line()(ptsXY); if (p) return p; }
    return ptsXY.map((p, i) => (i ? 'L' : 'M') + p[0] + ',' + p[1]).join('');
  }

  /* 8) Loss-function shapes: L2 vs L1 vs 0-1 with a draggable residual */
  const LOSS_XL = { plain: 'residual  y − ŷ', food: 'rating miss y − ŷ (stars)', football: 'yardage miss y − ŷ (yards)', moto: 'lap-time miss y − ŷ (seconds)' };
  function vizLossShapes(el, SG) {
    let res = 1.5, sc = null, dragging = false;
    const show = { l2: true, l1: true, l01: true };
    const info = infoBox(SG);
    const XL = LOSS_XL;
    const f = SG.fig(el, (s, W, H) => {
      const fr = frame(SG, s, W, H, [-3, 3], [0, 5], { xl: lensPick(SG, XL), yl: 'loss L(y, ŷ)' }); sc = fr;
      const { x, y, m } = fr; const cp = clip(SG, s, m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      const grid = []; for (let i = 0; i <= 120; i++) grid.push(-3 + 6 * i / 120);
      if (show.l2) s.appendChild(SG.svg('path', { d: linePath(grid.map(t => [x(t), y(Math.min(5.5, t * t))])), stroke: 'var(--c1)', 'stroke-width': 3, fill: 'none', 'clip-path': cp }));
      if (show.l1) s.appendChild(SG.svg('path', { d: linePath(grid.map(t => [x(t), y(Math.abs(t))])), stroke: 'var(--c2)', 'stroke-width': 3, 'stroke-dasharray': '8 5', fill: 'none', 'clip-path': cp }));
      if (show.l01) {
        s.appendChild(SG.svg('line', { x1: x(-3), x2: x(-0.04), y1: y(1), y2: y(1), stroke: 'var(--c3)', 'stroke-width': 3 }));
        s.appendChild(SG.svg('line', { x1: x(0.04), x2: x(3), y1: y(1), y2: y(1), stroke: 'var(--c3)', 'stroke-width': 3 }));
        s.appendChild(SG.svg('circle', { cx: x(0), cy: y(1), r: 4, fill: 'var(--bg)', stroke: 'var(--c3)', 'stroke-width': 2 }));
        s.appendChild(SG.svg('circle', { cx: x(0), cy: y(0), r: 4, fill: 'var(--c3)' }));
      }
      /* the residual marker + loss read-offs */
      const l2 = res * res, l1 = Math.abs(res), l01 = Math.abs(res) > 1e-9 ? 1 : 0;
      s.appendChild(SG.svg('line', { x1: x(res), x2: x(res), y1: y(0), y2: m.t, stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '3 3' }));
      [[l2, 'var(--c1)', show.l2], [l1, 'var(--c2)', show.l1], [l01, 'var(--c3)', show.l01]].forEach(([v, c, on]) => { if (on && v <= 5) s.appendChild(SG.svg('circle', { cx: x(res), cy: y(v), r: 6, fill: c, stroke: 'var(--bg)', 'stroke-width': 2 })); });
      s.appendChild(SG.svg('circle', { cx: x(res), cy: y(0), r: 10, fill: 'var(--accent)', stroke: 'var(--bg)', 'stroke-width': 2, style: 'cursor:ew-resize', 'data-res': 1 }));
      const lx = m.l + 8; let ly = m.t + 14;
      [['squared (L2)', 'var(--c1)', ''], ['absolute (L1)', 'var(--c2)', '8 5'], ['0-1 loss', 'var(--c3)', '']].forEach(([t, c, d]) => {
        s.appendChild(SG.svg('line', { x1: lx, x2: lx + 24, y1: ly - 4, y2: ly - 4, stroke: c, 'stroke-width': 3, 'stroke-dasharray': d }));
        s.appendChild(SG.svg('text', { x: lx + 30, y: ly, 'font-size': 12, fill: 'var(--ink)' }, t)); ly += 17;
      });
      const who = l2 > l1 ? 'Squared loss punishes this miss MORE than absolute loss (|r| > 1): big misses dominate the risk.' : l2 < l1 ? 'Squared loss punishes this small miss LESS than absolute loss (|r| < 1): small errors barely count under L2.' : 'At |r| = 1 (or 0) squared and absolute loss agree.';
      info.innerHTML = `Residual r = y − ŷ = <b>${SG.fmt(res, 2)}</b> → <span style="color:var(--c1)">L2 = r² = <b>${SG.fmt(l2, 2)}</b></span>, <span style="color:var(--c2)">L1 = |r| = <b>${SG.fmt(l1, 2)}</b></span>, <span style="color:var(--c3)">0-1 = 𝟙(y ≠ ŷ) = <b>${l01}</b></span>. ${who} The 0-1 loss (classification) only asks “wrong or right?” — it ignores <em>how</em> wrong.`;
    }, { height: 300, label: 'Loss function shapes with draggable residual' });
    const svgEl = f.svg;
    const move = ev => { if (!dragging || !sc) return; const rc = svgEl.getBoundingClientRect(); res = Math.max(-3, Math.min(3, sc.x.invert(ev.clientX - rc.left))); if (Math.abs(res) < 0.05) res = 0; sl.querySelector('input').value = res; sl.querySelector('output').textContent = SG.fmt(res, 2); f.redraw(); };
    const down = ev => { if (ev.target && ev.target.getAttribute && ev.target.getAttribute('data-res')) { dragging = true; ev.preventDefault(); } };
    const up = () => { dragging = false; };
    svgEl.addEventListener('pointerdown', down); svgEl.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    svgEl.style.touchAction = 'none';
    el.appendChild(info);
    const sl = SG.slider({ label: 'residual y − ŷ', min: -3, max: 3, step: 0.05, value: res, format: v => SG.fmt(v, 2), onInput: v => { res = v; f.redraw(); } });
    el.appendChild(SG.controls(sl,
      SG.button('Toggle L2', () => { show.l2 = !show.l2; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Toggle L1', () => { show.l1 = !show.l1; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Toggle 0-1', () => { show.l01 = !show.l01; f.redraw(); }, { kind: 'ghost' })));
    const un = SG.onLens(() => f.redraw());
    return () => { un(); window.removeEventListener('pointerup', up); f.destroy(); };
  }

  /* 9) Learner zoo: same data, five learners, five decision boundaries */
  function makeZooData(kind, seed, n) {
    const r = window.SG.rng(seed), pts = [];
    for (let i = 0; i < n; i++) {
      const a = 10 * r(), b = 10 * r(); let c;
      if (kind === 'linear') c = (b + 0.6 * a + 1.3 * window.SG.randn(r)) > 8 ? 1 : 0;
      else c = ((a - 5) ** 2 + (b - 5) ** 2 + 4 * window.SG.randn(r)) < 9 ? 1 : 0;
      pts.push({ a, b, c });
    }
    return pts;
  }
  function trainZoo(kind, pts) {
    if (kind === 'major') { const n1 = pts.filter(p => p.c).length; const maj = n1 * 2 > pts.length ? 1 : 0; return () => maj; }
    if (kind === 'logreg') {
      const mu = [5, 5], sd = [2.9, 2.9]; let w = [0, 0, 0];
      for (let it = 0; it < 1500; it++) {
        const g = [0, 0, 0];
        pts.forEach(p => { const z1 = (p.a - mu[0]) / sd[0], z2 = (p.b - mu[1]) / sd[1]; const e = 1 / (1 + Math.exp(-(w[0] + w[1] * z1 + w[2] * z2))) - p.c; g[0] += e; g[1] += e * z1; g[2] += e * z2; });
        w = w.map((wi, k) => wi - 0.3 * g[k] / pts.length);
      }
      return (a, b) => (w[0] + w[1] * (a - mu[0]) / sd[0] + w[2] * (b - mu[1]) / sd[1]) > 0 ? 1 : 0;
    }
    if (kind === 'knn1' || kind === 'knn15') {
      const k = kind === 'knn1' ? 1 : 15;
      return (a, b) => { const d = pts.map(p => [(p.a - a) ** 2 + (p.b - b) ** 2, p.c]).sort((u, v) => u[0] - v[0]).slice(0, k); const v1 = d.filter(o => o[1]).length; return v1 * 2 > k ? 1 : 0; };
    }
    /* depth-3 CART-style tree: exhaustive Gini split search on both features */
    const gini = arr => { if (!arr.length) return 0; const p = arr.filter(o => o.c).length / arr.length; return 2 * p * (1 - p); };
    const grow = (arr, depth) => {
      const p1 = arr.filter(o => o.c).length; const leaf = { leaf: p1 * 2 > arr.length ? 1 : 0 };
      if (depth === 0 || arr.length < 6 || p1 === 0 || p1 === arr.length) return leaf;
      let best = null;
      ['a', 'b'].forEach(ft => { const vs = arr.map(o => o[ft]).sort((u, v) => u - v); for (let i = 1; i < vs.length; i++) { const t = (vs[i - 1] + vs[i]) / 2; const L = arr.filter(o => o[ft] <= t), R = arr.filter(o => o[ft] > t); if (!L.length || !R.length) continue; const imp = (L.length * gini(L) + R.length * gini(R)) / arr.length; if (!best || imp < best.imp) best = { ft, t, imp, L, R }; } });
      if (!best || best.imp >= gini(arr) - 1e-12) return leaf;
      return { ft: best.ft, t: best.t, l: grow(best.L, depth - 1), r: grow(best.R, depth - 1) };
    };
    const tree = grow(pts, 3);
    const pred = (nd, o) => nd.leaf !== undefined ? nd.leaf : pred(o[nd.ft] <= nd.t ? nd.l : nd.r, o);
    return (a, b) => pred(tree, { a, b });
  }
  const ZOO = [
    { k: 'major', label: 'Majority vote (featureless)', short: 'majority' },
    { k: 'logreg', label: 'Logistic regression (linear)', short: 'log. reg.' },
    { k: 'knn1', label: 'kNN, k = 1', short: 'kNN k=1' },
    { k: 'knn15', label: 'kNN, k = 15', short: 'kNN k=15' },
    { k: 'tree', label: 'Decision tree (depth 3)', short: 'tree' }
  ];
  const ZOO_LAB = {
    plain: ['x₁', 'x₂', 'class 1', 'class 0'],
    food: ['spice level', 'cooking time', 'dish succeeded', 'dish failed'],
    football: ['40-yd dash (scaled)', 'vertical jump (scaled)', 'starter', 'bust'],
    moto: ['brake-pad wear', 'tyre-tread wear', 'passes inspection', 'fails inspection']
  };
  function vizLearnerZoo(el, SG) {
    let data = 'circle', learner = 'logreg', cache = {};
    const info = infoBox(SG);
    const LAB = ZOO_LAB;
    const get = () => {
      const key = data;
      if (!cache[key]) { const train = makeZooData(data, data === 'linear' ? 31 : 41, 120), test = makeZooData(data, data === 'linear' ? 77 : 99, 200); cache[key] = { train, test, models: {} }; }
      const c = cache[key];
      if (!c.models[learner]) {
        const fm = trainZoo(learner, c.train);
        const acc = set => set.filter(p => fm(p.a, p.b) === p.c).length / set.length;
        c.models[learner] = { fm, tr: acc(c.train), te: acc(c.test) };
      }
      return { train: c.train, test: c.test, mod: c.models[learner] };
    };
    const f = SG.fig(el, (s, W, H) => {
      const L = lensPick(SG, LAB), { train, mod } = get();
      const small = W < 520;
      const sqW = Math.min(W, H * 1.35);
      const ox = (W - sqW) / 2;
      const fr = frame(SG, s, sqW, H, [0, 10], [0, 10], { xl: L[0] + ' (feature)', yl: L[1] + ' (feature)' });
      s.lastChild.setAttribute('transform', `translate(${ox},0)`);
      const g = SG.svg('g', { transform: `translate(${ox},0)` }); s.appendChild(g);
      const { x, y } = fr;
      const nx = small ? 26 : 44, ny = small ? 24 : 34, dx = 10 / nx, dy = 10 / ny;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const cx = (i + 0.5) * dx, cy = (j + 0.5) * dy, c = mod.fm(cx, cy);
        g.appendChild(SG.svg('rect', { x: x(i * dx), y: y((j + 1) * dy), width: x(dx) - x(0) + 0.6, height: y(0) - y(dy) + 0.6, fill: c ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': 0.16 }));
      }
      train.forEach(p => g.appendChild(p.c ? SG.svg('rect', { x: x(p.a) - 4, y: y(p.b) - 4, width: 8, height: 8, fill: 'var(--c2)', stroke: 'var(--bg)' }) : SG.svg('circle', { cx: x(p.a), cy: y(p.b), r: 4.2, fill: 'var(--c1)', stroke: 'var(--bg)' })));
      const meta = ZOO.find(z => z.k === learner);
      info.innerHTML = `<b>${meta.label}</b> on the <b>${data}</b> data: training accuracy <b>${SG.fmt(mod.tr * 100, 1)}%</b>, accuracy on 200 unseen test points <b>${SG.fmt(mod.te * 100, 1)}%</b>. Squares = ${L[2]}, circles = ${L[3]}; shading = the model's prediction everywhere. ` +
        (learner === 'major' ? 'The featureless baseline ignores the features: one colour everywhere. Every real learner must beat it.' :
         learner === 'knn1' ? 'k = 1 memorises the training set (100% training accuracy) — the jagged islands are noise being learned.' :
         learner === 'logreg' ? (data === 'circle' ? 'A straight boundary cannot enclose a round region — wrong hypothesis space for this data.' : 'A straight boundary fits linearly separable data with very few parameters.') :
         learner === 'tree' ? 'Axis-parallel splits (Gini) carve the plane into rectangles.' : 'k = 15 averages many neighbours → smoother boundary, less noise-chasing.') +
        ' <em>No learner wins on every data set — switch the data and compare.</em>';
    }, { height: 330, label: 'Decision boundaries of five learners' });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.select({ label: 'learner', value: learner, options: ZOO.map(z => ({ value: z.k, label: z.label })), onChange: v => { learner = v; f.redraw(); } }),
      SG.select({ label: 'data', value: data, options: [{ value: 'circle', label: 'round region (non-linear)' }, { value: 'linear', label: 'diagonal border (linear)' }], onChange: v => { data = v; f.redraw(); } })));
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* 10) Train/test split animation (Tutorial 01: 150 → 120 / 30) */
  function vizSplit(el, SG) {
    const N = 150, NT = 30;
    const species = Array.from({ length: N }, (_, i) => Math.floor(i / 50));
    let seed = 10, testSet = new Set(), t = 1, raf = 0;
    const doSplit = sd => { const r = SG.rng(sd * 7919 + 3); const idx = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; } testSet = new Set(idx.slice(0, NT)); };
    doSplit(seed);
    const info = infoBox(SG);
    const NAMES = ['setosa', 'versicolor', 'virginica'];
    const WORDS = { plain: ['training data (learner may study)', 'test data (sealed)'], food: ['practice orders (apprentice studies)', 'sealed orders (critic tests)'], football: ['film the scout may study', 'sealed draft class (graded later)'], moto: ['logged laps the engineer may study', 'sealed track-day laps (graded later)'] };
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520, Wd = lensPick(SG, WORDS);
      const leftW = W * (small ? 0.62 : 0.66), gap = 14;
      const colsL = small ? 12 : 15, rL = Math.min(7, (leftW - 20) / colsL / 2.4), stepL = (leftW - 20) / colsL;
      const colsR = small ? 5 : 6, stepR = (W - leftW - gap - 10) / colsR;
      s.appendChild(SG.svg('rect', { x: 4, y: 24, width: leftW - 8, height: H - 30, rx: 10, fill: 'var(--panel)', stroke: 'var(--grid)' }));
      s.appendChild(SG.svg('rect', { x: leftW + gap - 4, y: 24, width: W - leftW - gap, height: H - 30, rx: 10, fill: 'var(--panel)', stroke: 'var(--accent)', 'stroke-dasharray': '6 4' }));
      s.appendChild(SG.svg('text', { x: 10, y: 16, 'font-size': 12, fill: 'var(--ink)', 'font-weight': 700 }, (small ? 'train' : Wd[0]) + ' · ' + (N - NT)));
      s.appendChild(SG.svg('text', { x: leftW + gap, y: 16, 'font-size': 12, fill: 'var(--ink)', 'font-weight': 700 }, (small ? 'test' : Wd[1]) + ' · ' + NT));
      let li = 0, ri = 0; const ease = u => u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2, e = ease(Math.max(0, Math.min(1, t)));
      for (let i = 0; i < N; i++) {
        const home = { x: 14 + (i % colsL) * stepL + stepL / 2, y: 40 + Math.floor(i / colsL) * stepL };
        let dest;
        if (testSet.has(i)) { dest = { x: leftW + gap + 4 + (ri % colsR) * stepR + stepR / 2, y: 46 + Math.floor(ri / colsR) * Math.min(stepR, (H - 60) / 6) }; ri++; }
        else { dest = { x: 14 + (li % colsL) * stepL + stepL / 2, y: 40 + Math.floor(li / colsL) * stepL }; li++; }
        const px = home.x + (dest.x - home.x) * e, py = home.y + (dest.y - home.y) * e;
        s.appendChild(SG.svg('circle', { cx: px, cy: py, r: rL, fill: SG.color(species[i] + 1), stroke: testSet.has(i) && e > 0.99 ? 'var(--ink)' : 'none', 'stroke-width': 1.2 }));
      }
      const cnt = [0, 1, 2].map(c => [...testSet].filter(i => species[i] === c).length);
      info.innerHTML = `<code>set.seed(${seed}L); test_idx = sample(1:150, 30); train_idx = setdiff(1:150, test_idx)</code><br>Test set per species: ${NAMES.map((nm, c) => `<span style="color:${SG.color(c + 1)}">●</span> ${nm} ${cnt[c]}`).join(', ')} (a plain random split is <em>not</em> stratified — the class mix varies with the seed). Training rows: <b>${N - NT}</b> = 4/5 · 150. The test rows never enter <code>knn()</code> as neighbours; they are only used to grade predictions.`;
    }, { height: 300, label: 'Random 4 to 1 train test split' });
    const animate = () => { cafFn(raf); t = 0; const t0 = Date.now(); const step = () => { t = Math.min(1, (Date.now() - t0) / 900); f.redraw(); if (t < 1) raf = rafFn(step); }; raf = rafFn(step); };
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.button('New seed & split ▶', () => { seed += 1; doSplit(seed); SG.sfx && SG.sfx.play('click'); animate(); }, { kind: 'primary' }),
      SG.button('Replay split', () => animate(), { kind: 'ghost' }),
      SG.button('Back to seed 10', () => { seed = 10; doSplit(seed); animate(); }, { kind: 'ghost' })));
    const un = SG.onLens(() => f.redraw());
    return () => { un(); cafFn(raf); f.destroy(); };
  }

  /* ================= v3: LENS SCENES (same concept in three worlds) ================= */
  const PLAIN_WORDS = { item: 'observation', items: 'observations', learner: 'learner', judge: 'measure', good: 'positive', bad: 'negative', container: 'group', measure: 'metric', target: 'target', feature: 'feature' };
  function sceneWords(SG) { try { return (SG.scene && SG.scene.words(SG.scene.world())) || PLAIN_WORDS; } catch (e) { return PLAIN_WORDS; } }
  /* draw a role via the scene kit, or a neutral glyph if the kit is missing */
  function sRole(SG, parent, role, o) {
    if (SG.scene && SG.scene.role) { try { return SG.scene.role(parent, role, o); } catch (e) { console.error(e); } }
    const g = SG.svg('g', { transform: `translate(${o.x},${o.y})` });
    const sz = o.size || 30, fill = o.state === 'good' ? 'var(--good)' : o.state === 'bad' ? 'var(--bad)' : o.cls ? SG.color(o.cls) : 'var(--muted)';
    if (role === 'learner' || role === 'judge') g.appendChild(SG.svg('rect', { x: -sz / 2, y: -sz / 2, width: sz, height: sz, rx: 6, fill: 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': o.state === 'highlight' ? 3 : 1.5 }));
    else g.appendChild(SG.svg('circle', { r: sz / 2.4, fill, 'fill-opacity': 0.8, stroke: o.state === 'highlight' ? 'var(--accent)' : 'var(--ink)', 'stroke-width': o.state === 'highlight' ? 3 : 1 }));
    if (o.label) g.appendChild(SG.svg('text', { y: sz / 2 + 13, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, o.label));
    parent.appendChild(g); return g;
  }
  function sOnWorld(SG, cb) { return SG.scene && SG.scene.onWorld ? SG.scene.onWorld(cb) : SG.onLens(cb); }
  const T = (SG, s, x, y, txt, o) => s.appendChild(SG.svg('text', Object.assign({ x, y, 'text-anchor': 'middle', 'font-size': 13, fill: 'var(--ink)' }, o || {}), txt));
  const arrow = (SG, s, x1, y1, x2, y2, dash) => {
    s.appendChild(SG.svg('line', { x1, y1, x2, y2, stroke: 'var(--muted)', 'stroke-width': 2, 'stroke-dasharray': dash || '' }));
    const a = Math.atan2(y2 - y1, x2 - x1), L = 8;
    s.appendChild(SG.svg('path', { d: `M${x2},${y2} L${x2 - L * Math.cos(a - 0.45)},${y2 - L * Math.sin(a - 0.45)} L${x2 - L * Math.cos(a + 0.45)},${y2 - L * Math.sin(a + 0.45)} Z`, fill: 'var(--muted)' }));
  };

  /* S1) Supervised vs unsupervised: learner studies labelled items, then predicts a new one */
  function vizSceneSupervised(el, SG) {
    let mode = 'sup', revealed = false;
    const info = infoBox(SG);
    const LAB = [['good', 1], ['bad', 2], ['good', 1], ['good', 1], ['bad', 2], ['bad', 2]];
    const f = SG.fig(el, (s, W, H) => {
      const w = sceneWords(SG), small = W < 520, sz = small ? 34 : 48;
      if (SG.scene && SG.scene.role) sRole(SG, s, 'background', { x: 0, y: H - 40, w: W, h: 40 });
      const colX = small ? [W * 0.16, W * 0.34] : [W * 0.1, W * 0.24], rowY = [H * 0.2, H * 0.45, H * 0.7];
      LAB.forEach(([st, cls], i) => {
        const xx = colX[i % 2], yy = rowY[Math.floor(i / 2)];
        if (mode === 'sup') sRole(SG, s, 'item', { x: xx, y: yy, size: sz, state: st, label: small ? '' : (st === 'good' ? w.good : w.bad) });
        else sRole(SG, s, 'item', { x: xx, y: yy, size: sz, state: 'neutral', cls: cls });
      });
      T(SG, s, (colX[0] + colX[1]) / 2, 16, mode === 'sup' ? (small ? 'labelled' : `${w.items} WITH verdict (y)`) : (small ? 'no labels' : `${w.items} WITHOUT verdict`), { 'font-weight': 700, 'font-size': 12 });
      const lx = W * 0.55;
      arrow(SG, s, colX[1] + sz * 0.7, H * 0.45, lx - sz * 0.9, H * 0.45);
      sRole(SG, s, 'learner', { x: lx, y: H * 0.42, size: sz * 1.5, state: 'highlight', label: small ? '' : w.learner });
      T(SG, s, lx, 16, small ? 'train' : 'learn f̂ from examples', { 'font-weight': 700, 'font-size': 12 });
      const nx = W * 0.86;
      arrow(SG, s, lx + sz * 0.9, H * 0.45, nx - sz * 0.75, H * 0.45);
      if (mode === 'sup') {
        sRole(SG, s, 'item', { x: nx, y: H * 0.45, size: sz * 1.15, state: revealed ? 'good' : 'highlight', label: revealed ? 'ŷ = ' + w.good : 'new ' + w.item + ' ?' });
        T(SG, s, nx, 16, small ? 'predict' : 'unseen → predict ŷ', { 'font-weight': 700, 'font-size': 12 });
        info.innerHTML = `<b>Supervised learning</b>: every training ${w.item} comes with its verdict y (${w.good} / ${w.bad}). The ${w.learner} learns a mapping f̂ from features to verdict, then predicts ŷ = f̂(x) for a <em>new</em> ${w.item} whose verdict nobody knows yet. ${revealed ? 'Predicted: <b>' + w.good + '</b> — later compared with the real outcome by the performance measure.' : 'Press <b>Predict</b>.'}`;
      } else {
        sRole(SG, s, 'container', { x: nx, y: H * 0.3, size: sz, cls: 1, label: small ? 'group A' : w.container + ' A' });
        sRole(SG, s, 'container', { x: nx, y: H * 0.66, size: sz, cls: 2, label: small ? 'group B' : w.container + ' B' });
        T(SG, s, nx, 16, small ? 'cluster' : 'groups, no verdict', { 'font-weight': 700, 'font-size': 12 });
        info.innerHTML = `<b>Unsupervised learning</b>: the ${w.items} carry <em>no</em> target Y. The ${w.learner} can only discover structure (e.g. cluster analysis: put similar ${w.items} into the same ${w.container}). There is nothing to predict and no y to grade against — not the topic of this course.`;
      }
    }, { height: 280, label: 'Supervised learning scene' });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.button('Predict', () => { mode = 'sup'; revealed = true; SG.sfx && SG.sfx.play('spark'); f.redraw(); }, { kind: 'primary' }),
      SG.button('Supervised', () => { mode = 'sup'; revealed = false; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Unsupervised', () => { mode = 'unsup'; f.redraw(); }, { kind: 'ghost' })));
    const un = sOnWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* S2) Classification (judge assigns a state) vs regression (measure reads a number) */
  function vizSceneClassReg(el, SG) {
    let pick = 0;
    const info = infoBox(SG);
    const CASES = [
      { st: 'good', val: 8.7 }, { st: 'bad', val: 3.1 }, { st: 'good', val: 6.4 }
    ];
    const UNIT = { plain: '', food: '/10 rating', football: ' yards', moto: ' s lap' };
    const VAL = { plain: v => SG.fmt(v, 1), food: v => SG.fmt(v, 1), football: v => SG.fmt(v * 3, 0), moto: v => SG.fmt(110 - v * 2.5, 1) };
    const f = SG.fig(el, (s, W, H) => {
      const w = sceneWords(SG), small = W < 520, sz = small ? 40 : 56, c = CASES[pick], world = (SG.scene && SG.scene.world()) || SG.lens();
      const unit = UNIT[world] || '', vfn = VAL[world] || VAL.plain;
      const half = W / 2;
      s.appendChild(SG.svg('line', { x1: half, x2: half, y1: 8, y2: H - 8, stroke: 'var(--grid)', 'stroke-width': 2 }));
      T(SG, s, half / 2, 18, 'CLASSIFICATION', { 'font-weight': 700, 'font-size': 12 });
      T(SG, s, half * 1.5, 18, 'REGRESSION', { 'font-weight': 700, 'font-size': 12 });
      /* left: item -> judge -> state */
      sRole(SG, s, 'item', { x: half * 0.22, y: H * 0.45, size: sz, state: 'neutral', label: small ? '' : w.item });
      arrow(SG, s, half * 0.22 + sz * 0.6, H * 0.45, half * 0.5 - sz * 0.6, H * 0.45);
      sRole(SG, s, 'judge', { x: half * 0.5, y: H * 0.45, size: sz, label: small ? '' : w.judge });
      arrow(SG, s, half * 0.5 + sz * 0.6, H * 0.45, half * 0.8 - sz * 0.5, H * 0.45);
      sRole(SG, s, 'item', { x: half * 0.8, y: H * 0.45, size: sz, state: c.st, label: c.st === 'good' ? w.good : w.bad });
      T(SG, s, half / 2, H - 14, small ? '𝒴 = {C₁, C₂}' : `𝒴 = {${w.good}, ${w.bad}} → a category`, { 'font-size': 12 });
      /* right: item -> measure -> number */
      sRole(SG, s, 'item', { x: half + half * 0.22, y: H * 0.45, size: sz, state: 'neutral', label: small ? '' : w.item });
      arrow(SG, s, half + half * 0.22 + sz * 0.6, H * 0.45, half + half * 0.55 - sz * 0.6, H * 0.45);
      sRole(SG, s, 'measure', { x: half + half * 0.55, y: H * 0.45, size: sz, label: small ? '' : w.measure });
      T(SG, s, half + half * 0.84, H * 0.47, vfn(c.val) + (small ? '' : unit), { 'font-size': small ? 14 : 18, 'font-weight': 700 });
      T(SG, s, half * 1.5, H - 14, small ? '𝒴 ⊆ ℝ' : '𝒴 ⊆ ℝ → a number on a scale', { 'font-size': 12 });
      info.innerHTML = `Same ${w.item}, same features — two different <b>questions</b>. Left: the ${w.judge} puts it into a category (${w.good} vs ${w.bad}) → <b>classification</b>, loss = 0-1 (right/wrong). Right: the ${w.measure} reads a value on a continuous scale (${vfn(c.val)}${unit}) → <b>regression</b>, loss = squared or absolute miss. The <b>target space 𝒴</b> decides, not the ${w.item}.`;
    }, { height: 240, label: 'Classification versus regression scene' });
    el.appendChild(info);
    el.appendChild(SG.controls(SG.button('Next ' + 'example ▶', () => { pick = (pick + 1) % CASES.length; SG.sfx && SG.sfx.play('click'); f.redraw(); }, { kind: 'primary' })));
    const un = sOnWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* S3) The ML pipeline as kitchen → service / practice → game day / workshop → track day */
  const PIPE_WORLD = {
    plain: [['Training data', 'rows with y'], ['Task', 'what to predict'], ['Learner', 'algorithm + hyperpars'], ['Train', 'minimise R(θ)'], ['Model f̂', 'fitted θ'], ['Predict', 'ŷ on test data'], ['Evaluate', 'measure y vs ŷ']],
    food: [['Order book', 'past orders + ratings'], ['Order ticket', '“predict the rating”'], ['Apprentice', 'method + settings'], ['Prep shifts', 'match past ratings'], ['Recipe card', 'learned grams & minutes'], ['Dinner service', 'tonight\'s new orders'], ['Critic', 'scores the guesses']],
    football: [['Film archive', 'past plays + results'], ['GM assignment', '“predict 1st down?”'], ['Coach', 'scheme + settings'], ['Practice week', 'calibrate on film'], ['Playbook', 'learned reads'], ['Game day', 'unseen opponent'], ['Film review', 'grade the calls']],
    moto: [['Telemetry log', 'past laps + lap times'], ['Spec sheet', '“predict lap time”'], ['Mechanic', 'method + settings'], ['Dyno sessions', 'fit to logged laps'], ['Setup sheet', 'learned settings θ'], ['Track day', 'new circuit, new laps'], ['Lap timer', 'predicted vs actual']]
  };
  const PIPE_ROLE = [['container', 'neutral'], ['target', 'neutral'], ['learner', 'neutral'], ['learner', 'highlight'], ['feature', 'good'], ['item', 'neutral'], ['judge', 'neutral']];
  function vizScenePipeline(el, SG) {
    let step = 0;
    const info = infoBox(SG);
    const f = SG.fig(el, (s, W, H) => {
      const world = (SG.scene && SG.scene.world()) || SG.lens(), P = PIPE_WORLD[world] || PIPE_WORLD.plain, small = W < 520;
      const n = P.length, perRow = small ? 4 : 7, rows = Math.ceil(n / perRow), cw = (W - 10) / perRow, rh = (H - 10) / rows, sz = Math.min(small ? 38 : 50, cw * 0.55);
      const pos = P.map((_, i) => { const r = Math.floor(i / perRow), c = i % perRow; return { x: 5 + c * cw + cw / 2, y: 5 + r * rh + rh * 0.42, r }; });
      for (let i = 0; i < n - 1; i++) { const a = pos[i], b = pos[i + 1]; if (a.r === b.r) arrow(SG, s, a.x + sz * 0.55, a.y, b.x - sz * 0.6, b.y, i + 1 > step ? '4 4' : ''); else arrow(SG, s, a.x, a.y + sz * 0.6 + 28, b.x + cw * 0.3, b.y - sz * 0.7, i + 1 > step ? '4 4' : ''); }
      P.forEach((p, i) => {
        const [role, st] = PIPE_ROLE[i], on = i === step, done = i < step;
        if (on) s.appendChild(SG.svg('rect', { x: pos[i].x - cw / 2 + 3, y: pos[i].y - sz * 0.75, width: cw - 6, height: sz * 1.5 + 34, rx: 10, fill: 'var(--accent)', 'fill-opacity': 0.14, stroke: 'var(--accent)' }));
        const g = sRole(SG, s, role, { x: pos[i].x, y: pos[i].y, size: sz, state: on ? 'highlight' : (i === 4 && done ? 'good' : st), cls: i + 1 });
        if (g && g.setAttribute) { g.setAttribute('opacity', done || on ? 1 : 0.45); g.style && (g.style.cursor = 'pointer'); g.addEventListener && g.addEventListener('click', () => { step = i; f.redraw(); }); }
        T(SG, s, pos[i].x, pos[i].y + sz * 0.6 + 16, p[0], { 'font-size': 12, 'font-weight': on ? 700 : 400 });
        if (!small) T(SG, s, pos[i].x, pos[i].y + sz * 0.6 + 31, p[1], { 'font-size': 11, fill: 'var(--muted)' });
      });
      const plain = PIPE_WORLD.plain[step];
      info.innerHTML = `<b>Step ${step + 1}/${n}: ${P[step][0]}</b> = <b>${plain[0]}</b> (${plain[1]}). ` + [
        'Rows of Z = (Y X₁ … Xₚ) with known outcomes; preprocessed before anything else.',
        'Defines WHAT is modelled: which column is the target, which are features; classification or regression.',
        'Data-independent: algorithm + hyperparameters fixed before training (e.g. k in kNN).',
        'Risk minimisation on the training data only: choose θ ∈ Θ with the lowest average loss.',
        'The learner instantiated on this data — learner ≠ model.',
        'Test data, preprocessed the same way, never seen in training: ŷ = f̂(x).',
        'Performance measure compares y with ŷ; the evaluation cycle (resample + tune) loops back to the learner.'][step];
    }, { height: 250, label: 'ML pipeline scene' });
    el.appendChild(info);
    el.appendChild(SG.controls(
      SG.button('◀ Back', () => { step = (step + 6) % 7; f.redraw(); }, { kind: 'ghost' }),
      SG.button('Next step ▶', () => { step = (step + 1) % 7; SG.sfx && SG.sfx.play('next'); f.redraw(); }, { kind: 'primary' })));
    const un = sOnWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ================= v4: QUIZ FIGURES (read-the-plot questions; labels never give the answer away) ================= */
  function quizFig(el, SG, draw, o) {
    const f = SG.fig(el, draw, { height: o.height || 300, label: o.label });
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }
  const legendRow = (SG, s, x, y, shape, fill, txt) => {
    s.appendChild(shape === 'sq' ? SG.svg('rect', { x: x - 4.5, y: y - 8.5, width: 9, height: 9, fill }) : shape === 'tri' ? SG.svg('path', { d: `M${x},${y - 9} L${x + 5},${y} L${x - 5},${y} Z`, fill }) : SG.svg('circle', { cx: x, cy: y - 4, r: 4.5, fill }));
    s.appendChild(SG.svg('text', { x: x + 9, y, 'font-size': 12, fill: 'var(--ink)' }, txt));
  };

  /* Q1) decision regions of an (unnamed) learner: kNN with k = 1 on the round-region zoo data */
  let qZoo = null;
  function figMysteryBoundary(el, SG) {
    if (!qZoo) { const train = makeZooData('circle', 41, 120); qZoo = { train, fm: trainZoo('knn1', train) }; }
    return quizFig(el, SG, (s, W, H) => {
      const L = lensPick(SG, ZOO_LAB), small = W < 520, sqW = Math.min(W, H * 1.35), ox = (W - sqW) / 2;
      const g = SG.svg('g', { transform: `translate(${ox},0)` }); s.appendChild(g);
      const { x, y } = frame(SG, g, sqW, H, [0, 10], [0, 10], { xl: L[0] + ' (feature)', yl: L[1] + ' (feature)', t: 28 });
      const nx = small ? 26 : 44, ny = small ? 24 : 34, dx = 10 / nx, dy = 10 / ny;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const c = qZoo.fm((i + 0.5) * dx, (j + 0.5) * dy);
        g.appendChild(SG.svg('rect', { x: x(i * dx), y: y((j + 1) * dy), width: x(dx) - x(0) + 0.6, height: y(0) - y(dy) + 0.6, fill: c ? 'var(--c2)' : 'var(--c1)', 'fill-opacity': 0.16 }));
      }
      qZoo.train.forEach(p => g.appendChild(p.c ? SG.svg('rect', { x: x(p.a) - 4, y: y(p.b) - 4, width: 8, height: 8, fill: 'var(--c2)', stroke: 'var(--bg)' }) : SG.svg('circle', { cx: x(p.a), cy: y(p.b), r: 4.2, fill: 'var(--c1)', stroke: 'var(--bg)' })));
      const lx0 = ox + (small ? 40 : 54); legendRow(SG, s, lx0, 16, 'sq', 'var(--c2)', L[2]); legendRow(SG, s, lx0 + (small ? 120 : 150), 16, 'ci', 'var(--c1)', L[3]);
    }, { height: 300, label: 'Decision regions of an unnamed learner on training data' });
  }

  /* Q2) two panels: A = two features + class shapes + boundary, B = one feature vs numeric target + fitted line */
  let qCR = null;
  function figPanelsAB(el, SG) {
    if (!qCR) {
      const r = SG.rng(13), A = [], B = [];
      for (let i = 0; i < 40; i++) { const a = 0.4 + 9.2 * r(), b = 0.4 + 9.2 * r(); A.push({ a, b, c: (b + 0.8 * a + 0.9 * SG.randn(r)) > 9 ? 1 : 0 }); }
      for (let i = 0; i < 25; i++) { const xx = 0.4 + 9.2 * r(); B.push({ x: xx, y: 1 + 0.7 * xx + 0.8 * SG.randn(r) }); }
      qCR = { A, B, fit: fitL2(B) };
    }
    return quizFig(el, SG, (s, W, H) => {
      const pw = (W - 12) / 2;
      const gA = SG.svg('g', {}), gB = SG.svg('g', { transform: `translate(${pw + 12},0)` }); s.appendChild(gA); s.appendChild(gB);
      const fa = frame(SG, gA, pw, H, [0, 10], [0, 10], { xl: 'x₁', yl: 'x₂', t: 26 });
      qCR.A.forEach(p => gA.appendChild(p.c ? SG.svg('rect', { x: fa.x(p.a) - 4, y: fa.y(p.b) - 4, width: 8, height: 8, fill: 'var(--c2)', stroke: 'var(--bg)' }) : SG.svg('circle', { cx: fa.x(p.a), cy: fa.y(p.b), r: 4.2, fill: 'var(--c1)', stroke: 'var(--bg)' })));
      gA.appendChild(SG.svg('line', { x1: fa.x(0), y1: fa.y(9), x2: fa.x(10), y2: fa.y(1), stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
      const fb = frame(SG, gB, pw, H, [0, 10], [-2, 12], { xl: 'x₁', yl: 'y', t: 26 });
      const lf = t => qCR.fit.a + qCR.fit.b * t;
      qCR.B.forEach(p => gB.appendChild(SG.svg('line', { x1: fb.x(p.x), x2: fb.x(p.x), y1: fb.y(p.y), y2: fb.y(lf(p.x)), stroke: 'var(--muted)', 'stroke-opacity': 0.7 })));
      gB.appendChild(SG.svg('line', { x1: fb.x(0), y1: fb.y(lf(0)), x2: fb.x(10), y2: fb.y(lf(10)), stroke: 'var(--c4)', 'stroke-width': 2.5 }));
      qCR.B.forEach(p => gB.appendChild(SG.svg('circle', { cx: fb.x(p.x), cy: fb.y(p.y), r: 4, fill: 'var(--c3)', stroke: 'var(--bg)' })));
      gA.appendChild(SG.svg('text', { x: pw / 2, y: 16, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: 'var(--ink)' }, 'Panel A'));
      gB.appendChild(SG.svg('text', { x: pw / 2, y: 16, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: 'var(--ink)' }, 'Panel B'));
    }, { height: 290, label: 'Two panels A and B with learned models' });
  }

  /* Q3) three loss curves, numbered only: 1 = absolute, 2 = 0-1, 3 = squared */
  function figLossCurves(el, SG) {
    return quizFig(el, SG, (s, W, H) => {
      const { x, y, m } = frame(SG, s, W, H, [-3, 3], [0, 5], { xl: lensPick(SG, LOSS_XL), yl: 'loss' });
      const cp = clip(SG, s, m.l, m.t, W - m.l - m.r, H - m.t - m.b);
      const grid = []; for (let i = 0; i <= 120; i++) grid.push(-3 + 6 * i / 120);
      s.appendChild(SG.svg('path', { d: linePath(grid.map(t => [x(t), y(Math.abs(t))])), stroke: 'var(--c1)', 'stroke-width': 3, fill: 'none', 'clip-path': cp }));
      s.appendChild(SG.svg('line', { x1: x(-3), x2: x(-0.05), y1: y(1), y2: y(1), stroke: 'var(--c2)', 'stroke-width': 3, 'stroke-dasharray': '7 4' }));
      s.appendChild(SG.svg('line', { x1: x(0.05), x2: x(3), y1: y(1), y2: y(1), stroke: 'var(--c2)', 'stroke-width': 3, 'stroke-dasharray': '7 4' }));
      s.appendChild(SG.svg('circle', { cx: x(0), cy: y(1), r: 4, fill: 'var(--bg)', stroke: 'var(--c2)', 'stroke-width': 2 }));
      s.appendChild(SG.svg('circle', { cx: x(0), cy: y(0), r: 4, fill: 'var(--c2)' }));
      s.appendChild(SG.svg('path', { d: linePath(grid.map(t => [x(t), y(Math.min(5.5, t * t))])), stroke: 'var(--c3)', 'stroke-width': 3, 'stroke-dasharray': '2 3', fill: 'none', 'clip-path': cp }));
      const tag = (t, v, lbl, c) => { s.appendChild(SG.svg('circle', { cx: x(t), cy: y(v), r: 10, fill: 'var(--panel)', stroke: c, 'stroke-width': 2 })); s.appendChild(SG.svg('text', { x: x(t), y: y(v) + 4.5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: 'var(--ink)' }, lbl)); };
      tag(-2.5, 2.5, '1', 'var(--c1)'); tag(-2.2, 1, '2', 'var(--c2)'); tag(1.9, 3.61, '3', 'var(--c3)');
    }, { height: 280, label: 'Three numbered loss curves over the residual' });
  }

  /* Q4) two error curves vs polynomial degree (log scale), named only A and B */
  function figErrorCurves(el, SG) {
    const { errs } = complexityData(SG);
    const lg = v => Math.max(-3, Math.min(3.4, Math.log10(Math.max(1e-9, v))));
    return quizFig(el, SG, (s, W, H) => {
      const { x, y } = frame(SG, s, W, H, [0, 11], [-3, 3.5], { xl: 'polynomial degree (model complexity)', yl: 'log₁₀(MSE)' });
      [['tr', 'var(--ink)', '', 'A'], ['te', 'var(--c2)', '7 4', 'B']].forEach(([k, c, d, lbl]) => {
        const xy = errs.map((e, i) => [x(i), y(lg(e[k]))]);
        s.appendChild(SG.svg('path', { d: linePath(xy), stroke: c, 'stroke-width': 2.5, 'stroke-dasharray': d, fill: 'none' }));
        xy.forEach(p => s.appendChild(k === 'tr' ? SG.svg('circle', { cx: p[0], cy: p[1], r: 3.5, fill: c }) : SG.svg('rect', { x: p[0] - 3.5, y: p[1] - 3.5, width: 7, height: 7, fill: c })));
        const p0 = xy[10];
        s.appendChild(SG.svg('text', { x: p0[0], y: p0[1] + (k === 'tr' ? 20 : -10), 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: c }, 'curve ' + lbl));
      });
    }, { height: 290, label: 'Two error curves A and B versus polynomial degree' });
  }

  /* Q5) kNN vote: hand-placed points, query ✚, dashed circle = neighbourhood of the 5 nearest */
  const KNN_Q = { q: { x: 5, y: 5 }, pts: [
    [5.5, 5.3, 0], [4.2, 5.4, 1], [5.2, 4.0, 1], [4.1, 4.4, 1], [6.2, 5.6, 0],
    [6.6, 6.4, 0], [7, 7, 0], [7.5, 6, 0], [8, 8, 0], [6.8, 8.2, 0], [8.6, 6.8, 0],
    [2, 2, 1], [3, 3, 1], [2.5, 4, 1], [3.5, 1.5, 1], [1.4, 3.2, 1],
    [1.5, 8, 2], [2.5, 8.5, 2], [3, 7, 2], [1, 6.5, 2], [2, 9.2, 2], [3.6, 9, 2]] };
  function knnVote(k) {
    const d = KNN_Q.pts.map(p => ({ p, d: Math.hypot(p[0] - KNN_Q.q.x, p[1] - KNN_Q.q.y) })).sort((a, b) => a.d - b.d).slice(0, k);
    const votes = [0, 0, 0]; d.forEach(o => votes[o.p[2]]++);
    return { nn: d, votes, radius: d[d.length - 1].d };
  }
  function figKnnVote(el, SG) {
    const SH = ['ci', 'sq', 'tri'], NM = ['class A', 'class B', 'class C'];
    return quizFig(el, SG, (s, W, H) => {
      const small = W < 520, sqW = Math.min(W, H * 1.3), ox = (W - sqW) / 2;
      const g = SG.svg('g', { transform: `translate(${ox},0)` }); s.appendChild(g);
      const { x, y } = frame(SG, g, sqW, H, [0, 10], [0, 10], { xl: 'x₁ (feature)', yl: 'x₂ (feature)', t: 28 });
      const res = knnVote(5), rx = x(KNN_Q.q.x + res.radius) - x(KNN_Q.q.x), ry = y(KNN_Q.q.y) - y(KNN_Q.q.y + res.radius);
      g.appendChild(SG.svg('ellipse', { cx: x(KNN_Q.q.x), cy: y(KNN_Q.q.y), rx: rx + 7, ry: ry + 7, fill: 'var(--accent)', 'fill-opacity': 0.07, stroke: 'var(--accent)', 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }));
      g.appendChild(SG.svg('text', { x: x(KNN_Q.q.x) + rx + 10, y: y(KNN_Q.q.y) - ry, 'font-size': 12, fill: 'var(--ink)' }, 'k = 5'));
      KNN_Q.pts.forEach(p => { const cx = x(p[0]), cy = y(p[1]), c = SG.color(p[2] + 1); g.appendChild(p[2] === 1 ? SG.svg('rect', { x: cx - 5, y: cy - 5, width: 10, height: 10, fill: c, stroke: 'var(--bg)' }) : p[2] === 2 ? SG.svg('path', { d: `M${cx},${cy - 6.5} L${cx + 6},${cy + 4.5} L${cx - 6},${cy + 4.5} Z`, fill: c, stroke: 'var(--bg)' }) : SG.svg('circle', { cx, cy, r: 5.2, fill: c, stroke: 'var(--bg)' })); });
      const qx = x(KNN_Q.q.x), qy = y(KNN_Q.q.y);
      g.appendChild(SG.svg('path', { d: `M${qx - 8},${qy} L${qx + 8},${qy} M${qx},${qy - 8} L${qx},${qy + 8}`, stroke: 'var(--ink)', 'stroke-width': 3 }));
      NM.forEach((nm, c) => legendRow(SG, s, ox + (small ? 40 : 54) + c * (small ? 92 : 100), 16, SH[c], SG.color(c + 1), nm));
    }, { height: 300, label: 'k nearest neighbour vote for a query point' });
  }

  /* ================= MODULE ================= */
  SG.registerModule({
    id: 'ml-foundations',
    order: 1,
    title: 'Supervised ML: The Big Picture',
    short: 'ML Basics',
    lecture: 'MDA_02 General Concepts Part 1 · Tutorial 01',
    summary: "Supervised ML basics: notation, classification vs regression, the ML pipeline, loss and risk, best practices, and hand-made kNN.",
    goals: [
      "Define ML within AI; tell classification from regression via 𝒴.",
      "Read the lecture notation: Z, X, Y, f, f̂, ŷ, L, R(θ).",
      "Explain the pipeline: learner vs model, hyperparameter vs parameter.",
      "Explain empirical risk, L2 vs L1, and the six best practices.",
      "Implement kNN by hand in R; read its contingency table."
    ],
    bigIdea: {
      plain: "Supervised ML learns f̂ from features X to target Y by minimising the average loss, then judges the model on unseen data.",
      food: "An apprentice chef learns the recipe card that best matches past ratings in the order book, then is tested on tonight's orders.",
      football: "A rookie scout builds the grading sheet that best matches past outcomes on film, then is judged on the next draft class.",
      moto: "A data engineer fits the setup sheet that best predicts logged lap times, then is judged on next weekend's track day."
    },
    sections: [
      {
        id: 'examples',
        title: 'Practical examples of machine learning',
        tldr: "ML is everywhere in daily life, and it learns whatever is in its data, including biases.",
        check: { type: 'mc', q: "Why did the translation from Hungarian produce \"She washes the dishes… He builds…\"?", options: ["The model reproduced gender stereotypes from its training data","The gender-neutral pronoun cannot be translated at all","The programmers hard-coded gender rules","Hungarian grammar requires gendered pronouns"], answer: 0, explain: "A model learns the patterns in its training data, good and bad. The gender-neutral \"Ő\" was filled in with stereotypes learned from data." },
        html: `<p>The lecture opens with ML you meet daily:</p>
<ul><li><b>Google search autocomplete</b> (“what happens if I google google”) and <b>voice assistants</b> (“Hey Siri”).</li>
<li><b>Recommender systems</b>: Netflix “Because you watched <em>A Bug's Life</em> … you'll love <em>The Human Centipede</em>” — a deliberately funny example of a learned but nonsensical recommendation.</li>
<li><b>Machine translation</b>: Hungarian has a gender-neutral pronoun (“Ő”). In English the system produced “<em>She</em> is beautiful… <em>He</em> is clever… <em>She</em> washes the dishes… <em>He</em> builds…”: it reproduces <b>gender stereotypes from its training data</b> (later versions changed the output).</li>
<li><b>Game playing</b>: Google DeepMind's AlphaGo vs. Lee Sedol (Go).</li>
<li><b>Large language models</b>: ChatGPT, Gemini, Claude.</li>
<li><b>Visionary example of AI</b>: the fully self-driving car where the “driver” reads a magazine.</li></ul>
<div class="note">“Predict without prejudices” only holds <em>if trained with proper data</em>.</div>`,
        food: `<p>A recommender is the waiter's “guests who ordered the lasagna also loved the tiramisu”. The biased translator is an apprentice who only ever saw men at the grill and now <em>assumes</em> every grill cook is a man.</p>`,
        football: `<p>A recommender is the play sheet's “teams that ran this formation also liked the screen pass”. The biased translator is a scout whose film only showed one body type at QB, so he downgrades every prospect who looks different.</p>`,
        moto: `<p>A recommender is the dealer's “riders who bought this exhaust also bought a fuel-mapping module”. The biased translator is a mechanic whose logbook only showed loud sport bikes failing, so he flags <em>every</em> loud bike, even a legal tourer.</p>`,
        keyPoints: ["Lecture examples: autocomplete, Siri, Netflix, translation, AlphaGo, LLMs, self-driving cars.","Hungarian gender-neutral “Ő” became “she washes… he builds”: stereotypes from data."]
      },
      {
        id: 'what-is-ml',
        title: 'What is machine learning (not)?',
        tldr: "ML automatically learns models linking features X₁…Xₚ to a (potentially) associated target Y; supervised learning has Y.",
        check: { type: 'mc', q: "Which nesting of the buzzwords matches the lecture?", options: ["ML ⊃ AI ⊃ deep learning","Deep learning ⊃ ML ⊃ AI","AI ⊃ ML ⊃ supervised learning (incl. deep learning)","AI and ML are disjoint fields"], answer: 2, explain: "AI is the broadest field; ML is part of AI, and deep learning is listed under supervised learning." },
        html: `<div class="note"><b>Machine Learning</b>: method for computer-aided, automated learning of models that represent relationships between features X<sub>1</sub>, …, X<sub>p</sub> and a <em>potentially</em> associated target variable Y.</div>
<div class="formula" data-tex="\\underbrace{X_1, \\dots, X_p}_{\\text{features}} \\;\\xrightarrow{\\ \\text{learn } \\hat f\\ }\\; \\underbrace{Y}_{\\text{target (if present)}}" data-label="What ML learns">features X₁ … Xₚ → (learn f̂) → target Y (if present)</div>
<ul><li>AI, ML and Deep Learning (DL) are common “buzzwords”.</li>
<li><b>AI</b> is the broadest: robotics, ML, computer vision, optimization, computational intelligence, game playing research, etc.</li>
<li><b>ML</b> combines <b>unsupervised learning</b> (no target: cluster analysis, dimensionality reduction), <b>supervised learning</b> (target Y given — <em>incl. deep learning</em>) and <b>reinforcement learning</b>.</li>
<li>In many cases people should simply say <b>machine / statistical learning</b> instead of the buzzwords.</li></ul>
<p>“Potentially associated” target: in supervised learning there is a Y; in unsupervised learning there is none. This course is about <b>supervised</b> learning.</p>
<div class="trap">Deep learning is listed under <em>supervised</em> learning on the slide (it is a family of supervised models such as neural nets), and ML ⊂ AI — not the other way round.</div>`,
        food: `<p>AI is the whole restaurant; ML is the kitchen learning from experience. <b>Supervised</b> = every past dish comes with its guest rating; <b>unsupervised</b> = only grouping dishes; <b>reinforcement</b> = live experiments with tips as feedback.</p>`,
        football: `<p>AI is the franchise's whole tech stack; ML is the part that learns from data. <b>Supervised</b> = film of each play <em>with</em> its result; <b>unsupervised</b> = clustering routes without labels; <b>reinforcement</b> = a play-caller learning by trial and error.</p>`,
        moto: `<p>AI is the whole race operation; ML is the team learning from telemetry. <b>Supervised</b> = each logged lap comes <em>with</em> its lap time Y; <b>unsupervised</b> = grouping riding styles from sensor traces; <b>reinforcement</b> = learning a circuit from lap-timer feedback.</p>`,
        keyPoints: ["AI ⊃ ML ⊃ {unsupervised, supervised (incl. deep learning), reinforcement}.","Unsupervised: no target (clustering, dimensionality reduction); this course is supervised.","Prefer “machine/statistical learning” over the buzzwords."],
        viz: [{ title: 'Same idea in three worlds: learning from labelled examples', caption: "Supervised items carry a verdict to predict; unsupervised items have none, only groups.", mount: vizSceneSupervised }]
      },
      {
        id: 'advantages',
        title: 'Advantages of supervised learning',
        tldr: "Supervised learning is fast, tireless and handles unseen data; precision and fairness hold only with proper training data.",
        check: { type: 'tf', q: "According to the lecture, a supervised model predicts without prejudice regardless of the data it was trained on.", answer: false, explain: "\"Predict without prejudices\" and \"higher precision\" carry the condition \"if trained with proper data\"." },
        html: `<ul><li><b>faster</b> than humans — e.g. sorting letters by handwritten zip codes;</li>
<li><b>higher precision</b> than humans (<em>if trained with proper data</em>);</li>
<li>predict <b>without prejudices</b> (<em>if trained with proper data</em>) — e.g. credit-worthiness scoring, judging (minor) trials (recently initiated in Estonia), pre-processing application documents;</li>
<li>able to handle <b>previously unseen data</b> (extrapolation);</li>
<li>algorithms <b>don't get tired</b> or need to work in shifts;</li>
<li>can <b>relieve and/or support domain experts</b>.</li></ul>
<div class="trap">Two of the advantages carry the condition “if trained with proper data”. The translation example shows what happens otherwise.</div>`,
        food: `<p>A learned recipe card sorts 200 tickets a minute at 3 a.m. without favouritism, copes with new combinations and frees the head chef. All of it holds only if the order book it learned from was honest.</p>`,
        football: `<p>A model grades all ~300 combine invitees overnight, has no soft spot for the coach's alma mater and projects barely filmed prospects. All of it holds only if the historical data is not itself biased.</p>`,
        moto: `<p>An inspection model checks 500 brake-disc photos an hour, spots hairline cracks and treats a scruffy bike like a shiny one. Precision and fairness hold only if the training photos were properly labelled and unbiased.</p>`,
        keyPoints: ["It also relieves and/or supports domain experts.","Examples: zip-code sorting (speed); credit scoring, minor trials in Estonia (no prejudice)."]
      },
      {
        id: 'notation',
        title: 'Notation: data, features, target, model',
        tldr: "Data Z holds n rows: target Y plus p features; we learn f̂ approximating f and predict ŷ = f̂(x).",
        check: { type: 'mc', q: "In the notation, what does X_ij denote?", options: ["Feature i of observation j","Feature j of observation i","The prediction for observation i","The j-th class of target i"], answer: 1, explain: "i indexes rows (observations), j indexes columns (features). A feature vector X_j has length n." },
        html: `<p>Given rectangular (training) data</p>
<div class="formula" data-tex="Z = (Y \\;\\; X_1 \\;\\; \\cdots \\;\\; X_p) = \\begin{pmatrix} Y_1 &amp; X_{11} &amp; \\cdots &amp; X_{1p} \\\\ \\vdots &amp; \\vdots &amp; \\ddots &amp; \\vdots \\\\ Y_n &amp; X_{n1} &amp; \\cdots &amp; X_{np} \\end{pmatrix}" data-label="Training data Z: n rows, target + p features">Z = (Y X<sub>1</sub> … X<sub>p</sub>) = ( Y<sub>1</sub> X<sub>11</sub> … X<sub>1p</sub> ; ⋮ ; Y<sub>n</sub> X<sub>n1</sub> … X<sub>np</sub> )</div>
<div class="formula" data-tex="X = (X_1, \\dots, X_p) \\in \\mathcal{X}^{n \\times p}, \\qquad X_j \\in \\mathcal{X}^{n}, \\qquad \\mathcal{X} \\subseteq \\mathbb{R}, \\qquad Y \\in \\mathcal{Y}" data-label="Feature matrix, feature vectors, target">X = (X<sub>1</sub>, …, X<sub>p</sub>) ∈ 𝒳<sup>n×p</sup>, X<sub>j</sub> ∈ 𝒳<sup>n</sup>, 𝒳 ⊆ ℝ, Y ∈ 𝒴</div>
<ul><li><b>n</b> = number of observations (rows), <b>p</b> = number of features (columns of X).</li>
<li>X = (X<sub>1</sub>, …, X<sub>p</sub>) ∈ 𝒳<sup>n×p</sup> = collection of p n-dimensional <b>feature</b> (= <b>input</b>) vectors X<sub>j</sub> ∈ 𝒳<sup>n</sup>.</li>
<li>By default features are numerical: 𝒳 ⊆ ℝ.</li>
<li><b>Target</b> variable(s) Y ∈ 𝒴, a.k.a. <b>response</b> or <b>outcome</b>.</li>
<li>An <b>observation</b> i is a row: (y<sub>i</sub>, x<sub>i1</sub>, …, x<sub>ip</sub>). X<sub>ij</sub> = feature j of observation i.</li></ul>
<div class="formula" data-tex="f : \\mathcal{X}^{p} \\to \\mathcal{Y} \\quad \\text{such that} \\quad f(x_1, \\dots, x_p) = y" data-label="Goal: find a model (= mapping) f">Goal: find a <b>model</b> (= mapping) f : 𝒳<sup>p</sup> → 𝒴 such that f(x<sub>1</sub>, …, x<sub>p</sub>) = y</div>
<div class="formula" data-tex="\\hat{y} := \\hat{f}(x_1, \\dots, x_p), \\qquad \\hat{f} = f_{\\theta}, \\;\\; \\theta \\in \\Theta" data-label="Prediction from the learned model">ŷ := f̂(x<sub>1</sub>, …, x<sub>p</sub>), f̂ = f<sub>θ</sub>, θ ∈ Θ</div>
<p><b>f</b> is the true (unknown) relationship; <b>f̂</b> (f-hat) is the <em>estimated</em> model we learn; its predictions are <b>ŷ := f̂(x<sub>1</sub>, …, x<sub>p</sub>)</b>.</p>
<p>A parametrised model is written f<sub>θ</sub> with parameters θ ∈ Θ.</p>
<p>The set of all models a learner can produce, {f<sub>θ</sub> : θ ∈ Θ}, is often called the <b>hypothesis space</b> (general ML term — the slides express it via θ ∈ Θ).</p>
<div class="trap">Index order: X<sub>ij</sub> → i = row/observation, j = column/feature. A feature vector X<sub>j</sub> has length <b>n</b> (it lives in 𝒳<sup>n</sup>), not p.</div>`,
        food: `<p>Z is the <b>order book</b>: row = one past order, column = one ingredient (feature), plus the guest-rating column Y. f = guests' true taste (unknown), f̂ = the apprentice's <b>recipe card</b> with numbers θ, ŷ = its predicted rating.</p>`,
        football: `<p>Z is the <b>draft database</b>: row = one prospect, column = one combine stat, plus the outcome Y (rookie-season yards). f = the true law of success (unknown), f̂ = the scout's <b>grading sheet</b> with weights θ, ŷ = projected yards.</p>`,
        moto: `<p>Z is the <b>telemetry log</b>: row = one logged lap i, column = one measurement X<sub>j</sub> such as tyre pressure, plus the lap time Y. f = the true physics (unknown), f̂ = the engineer's <b>setup sheet</b> with numbers θ, ŷ = its predicted lap time.</p>`,
        keyPoints: ["Xᵢⱼ = feature j of observation i; Xⱼ ∈ 𝒳ⁿ has length n.","Default 𝒳 ⊆ ℝ; the target Y is also called response or outcome.","Parametrised model f̂ = f_θ with parameters θ ∈ Θ."],
        viz: [{ title: 'Click your way through the data matrix Z', caption: "Click a column header, row label or cell to see its name in lecture notation.", mount: vizNotation }]
      },
      {
        id: 'classif-regr',
        title: 'Classification vs. regression',
        tldr: "The target space 𝒴 decides the task: categorical classes → classification, numeric 𝒴 ⊆ ℝ → regression.",
        check: { type: 'mc', q: "Recognising handwritten digits 0–9 in MNIST is which task type?", options: ["Regression, because the labels are numbers","Unsupervised learning","Regression with G = 10","Classification, because the digits are categories"], answer: 3, explain: "Numbers used as codes are still categories (G = 10 classes). The target, not how it looks, decides the task." },
        html: `<p><b>The space 𝒴 of the target variable defines the type of the supervised learning task.</b></p>
<div class="formula" data-tex="\\text{classification: } \\mathcal{Y} = \\{C_1, \\dots, C_G\\},\\; |\\mathcal{Y}| = G \\qquad\\quad \\text{regression: } \\mathcal{Y} \\subseteq \\mathbb{R}" data-label="The target space decides the task">classification: 𝒴 = {C<sub>1</sub>, …, C<sub>G</sub>}, |𝒴| = G   ·   regression: 𝒴 ⊆ ℝ</div>
<table><tr><th></th><th>Classification</th><th>Regression</th></tr>
<tr><td>target</td><td>qualitative / categorical: 𝒴 = {C<sub>1</sub>, …, C<sub>G</sub>}, |𝒴| = G classes</td><td>quantitative / numerical: 𝒴 ⊆ ℝ</td></tr>
<tr><td>slide example</td><td><b>MNIST</b>: classify handwritten digits from 28 × 28 grey-scale images (G = 10)</td><td><b>income</b> depending on <em>years of education</em> and <em>seniority</em> (a fitted surface, from James et al.)</td></tr>
<tr><td>more examples</td><td>covid-19 test (positive/negative), spam filter, credit-worthiness, result of a sports match (win/tie/loss), failure of a component (predictive maintenance)</td><td>mileage of electric cars, traffic volume at a street segment, expected waiting time (e.g. until an e-scooter is charged), climate change / emissions, energy produced by wind parks</td></tr>
<tr><td>model looks like</td><td>decision boundary between classes</td><td>a fitted line / surface</td></tr></table>
<div class="trap">It is the <b>target</b> that decides, not the features. Numbers used as codes (e.g. zip code, digit label 0–9 in MNIST) are still <em>categories</em> → classification. Also: “win / tie / loss” is classification with G = 3.</div>`,
        food: `<p><b>Classification</b> asks “will this dish succeed, yes/no?”, <b>regression</b> asks “what rating from 0.0–10.0?”. Same ingredients, different question, different task.</p>`,
        football: `<p><b>Classification</b> asks “first down, yes/no?” or “win/tie/loss?”, <b>regression</b> asks “how many yards?”. Same features either way: the type of outcome decides the task.</p>`,
        moto: `<p><b>Classification</b> asks “does the bike pass TÜV, passed/failed?” (G = 2), <b>regression</b> asks “what lap time, in seconds?” (𝒴 ⊆ ℝ). A race number like “#46” is a code, so predicting it would be classification.</p>`,
        keyPoints: ["MNIST digits (G = 10) = classification; income ~ education + seniority = regression.","Numeric codes (zip code, digit labels) are still categories → classification.","“Win / tie / loss” is classification with G = 3."],
        viz: [{ title: 'Same concept in three worlds: a category or a number?', caption: "A judge names a category (classification); an instrument reads a number (regression).", mount: vizSceneClassReg },{ title: 'Same points, two tasks', caption: "Colour as target gives a boundary; the vertical axis as target gives a line.", mount: vizClassReg }]
      },
      {
        id: 'intention',
        title: 'Learning intention: prediction vs. explanation',
        tldr: "Prediction aims at accuracy on unseen data; explanation at understanding the X–Y structure; usually you want both.",
        check: { type: 'mc', q: "A black-box ensemble predicts very well but is hard to interpret. Which intention does it serve best?", options: ["Explanation","Neither","Prediction","Both equally"], answer: 2, explain: "For prediction, complexity is fine as long as predictions on new data are accurate. Explanation favours small trees or linear models." },
        html: `<ol><li><b>Prediction</b> — primary goal: find a model that makes <b>accurate predictions on new / unseen observations</b>.
<ul><li>Models can be very complex as long as their predictions are good.</li>
<li>Examples: weather forecast, stock prices, mileage of electric cars, amount of produced wind energy.</li></ul></li>
<li><b>Explanation</b> — primary goal: <b>reveal the structural relationship</b> between features and target (for the given data set).
<ul><li>Predictions for future data are not of major importance.</li>
<li>Examples: toxicity of a mushroom, churn prediction, credit-worthiness of a customer, traffic volume at a street segment.</li></ul></li></ol>
<div class="note">Oftentimes one is interested in a <b>mixture of both</b> types.</div>
<div class="trap">The intention influences the choice of learner (Best Practice 3: “focus on explanation or prediction?”): a black-box ensemble may predict best but explain little; a small tree or linear model explains well.</div>`,
        food: `<p>For <b>prediction</b> the restaurant only cares that the card forecasts tonight's ratings, even if it is a 40-page secret formula. For <b>explanation</b> the owner wants to know <em>why</em> guests love the dish (“it's the browned butter”) to train new chefs.</p>`,
        football: `<p>For <b>prediction</b> the analytics staff wants the best projection of rookie yards, black box or not. For <b>explanation</b> the head coach wants to know <em>which</em> combine drills matter (“3-cone time predicts slot WR success”).</p>`,
        moto: `<p>For <b>prediction</b> the race engineer wants the best lap-time forecast, even from a black box over 200 telemetry channels. For <b>explanation</b> the chief mechanic wants a short rule naming <em>which</em> setting matters (“rear ride height, not gearing”).</p>`,
        keyPoints: ["Prediction may use very complex models: weather, stock prices, wind energy.","Explanation: mushroom toxicity, churn, credit-worthiness; future predictions matter less.","The intention steers the learner choice (best practice 3)."]
      },
      {
        id: 'pipeline',
        title: 'The schematic ML pipeline',
        tldr: "Task + learner + measure train a model on preprocessed training data; test data is preprocessed alike, predicted, evaluated.",
        check: { type: 'tf', q: "In the schematic pipeline, test data is preprocessed the same way as training data but is never used to train the model.", answer: true, explain: "Preprocessing appears twice for this reason; test data only goes into the already-trained model." },
        html: `<p>The lecture's schematic overview (and the Wrap-Up: “many ML workflows can be described by means of a (simple) schematic pipeline”):</p>
<ul><li><b>Training Data</b> → <em>preprocess data</em> → <b>Task</b> (classif. / regr.)</li>
<li><b>Learner</b> (with <em>set hyperparameters</em>) + Task + <b>Performance Measure</b> → <b>Train Model</b></li>
<li><b>Test Data</b> → <em>preprocess data</em> → into the trained model → <b>Predictions</b></li>
<li><b>Evaluation Cycle</b>: <b>Resample</b> ↔ <b>Tune Model</b>, looping around “Train Model”.</li></ul>
<ul><li><b>Task</b>: defines <em>what</em> should be modelled within the pipeline; comprises feature data <u>and</u> target variable.</li>
<li><b>Learner</b>: encapsulates the actual supervised learning algorithm that trains the model on training data; also allows specifying its (default) hyperparameters.</li></ul>
<div class="trap">Test data must be preprocessed the <b>same way</b> as training data, but it is never used to train. Preprocessing appears twice in the diagram for exactly this reason.</div>`,
        food: `<p>The cleaned order book plus the head chef's question form the task; the apprentice, his settings and the critic's rule practise into a recipe card. Tonight's orders, cleaned the same way, are predicted and graded, then settings change and tastings repeat (evaluation cycle).</p>`,
        football: `<p>The cleaned film archive plus the GM's question form the task; scout, method settings and grading rule turn film study into a grading sheet. The sheet projects the new draft class and is graded against rookie seasons, then tweaked and re-studied (evaluation cycle).</p>`,
        moto: `<p>The filtered telemetry log plus the boss's spec form the task; the mechanic, his preset knobs and the lap timer's rule produce a setup sheet on the dyno. Track-day laps, filtered the same way, are predicted, then sessions and knob-turning repeat (resample + tune).</p>`,
        keyPoints: ["Task = feature data + target variable: defines what is modelled.","Learner = the algorithm plus its (default) hyperparameters.","Evaluation cycle: resample ↔ tune model, looping around “Train Model”."],
        code: [{ caption: 'The pipeline in mlr3 syntax (preview — mlr3 details follow in later chapters)', src: 'library(mlr3)\nlibrary(mlr3learners)\ntask    = tsk("iris")                       # Task (classification)\nlearner = lrn("classif.kknn", k = 5)        # Learner + hyperparameter\nsplit   = partition(task, ratio = 0.8)      # training / test data\nlearner$train(task, row_ids = split$train)  # Train Model\npred    = learner$predict(task, row_ids = split$test)  # Predictions\npred$score(msr("classif.acc"))              # Performance Measure' }],
        viz: [{ title: 'Click each stage of the ML pipeline', caption: "Click a box for its stage, analogy and mlr3 line; the dashed loop is the evaluation cycle.", mount: vizPipeline },
          { title: 'Same pipeline in three worlds: kitchen → service, practice → game day, workshop → track day', caption: "Step through the seven stages, redrawn in your lens's world.", mount: vizScenePipeline }]
      },
      {
        id: 'learner-model',
        title: 'Learner vs. model, hyperparameters vs. parameters',
        tldr: "A learner is the data-independent algorithm plus hyperparameters; a model is the learner fitted to data, with learned parameters.",
        check: { type: 'mc', q: "Which of these is a model parameter rather than a hyperparameter?", options: ["Slope of a fitted regression line","k in kNN","Maximum depth of a tree","Polynomial degree"], answer: 0, explain: "Hyperparameters are set before training; parameters such as intercept and slope are found by training." },
        html: `<ul><li><b>Learner</b> = a <b>data-independent</b> general construct defining <em>which</em> ML algorithm (and which hyperparameters) will be used.</li>
<li><b>Model</b> = an <b>instantiation of the learner to the data</b>, with model parameters that are optimal for the given data.</li></ul>
<ul><li><b>Hyperparameters</b> are set <em>before</em> training (e.g. k in kNN, max. depth of a tree, polynomial degree) — the learner comes with defaults.</li>
<li><b>Model parameters</b> θ are <em>found by</em> training (e.g. intercept & slope of a regression line, split points of a tree).</li></ul>
<div class="trap">kNN is a special case: its “model” is essentially the stored training data; k is a hyperparameter, not something learned from data by risk minimisation.</div>`,
        food: `<p>The learner is the apprentice and his learning method, the same in every restaurant; settings his boss fixes beforehand (“compare 5 similar orders”) are hyperparameters. The model is his <b>recipe card for this restaurant</b>, with grams and minutes (parameters) learned from its order book.</p>`,
        football: `<p>The learner is the scouting method (“find the 5 most similar past prospects”), usable by any team, and the 5 is a hyperparameter. The model is the <b>grading sheet</b> calibrated on <em>your</em> team's history; its weights are the parameters.</p>`,
        moto: `<p>The learner is the mechanic and his tuning method, the same for any team; “compare the 5 most similar bikes” is a hyperparameter fixed beforehand. The model is <b>this bike's setup sheet</b>, with fuel-map values and gear ratios (parameters θ) from <em>its</em> dyno runs.</p>`,
        keyPoints: ["Hyperparameter examples: k in kNN, max. depth of a tree, polynomial degree.","Parameter examples: intercept & slope of a regression line, tree split points.","kNN special case: its “model” is essentially the stored training data."]
      },
      {
        id: 'choosing-learner',
        title: 'Choosing a learner & common learners',
        tldr: "No learner is universally best; choose by problem complexity, available resources and desired model quality.",
        check: { type: 'tf', q: "The lecture names one learning algorithm that is superior for all problems.", answer: false, explain: "There is no perfect, superior algorithm. The choice depends on complexity, resources and desired quality." },
        html: `<ul><li>There is <b>no perfect (and thus superior) learning algorithm</b>.</li>
<li>The choice depends on <b>problem complexity</b>, <b>available resources</b> (time, money, hardware, …) and <b>desired model quality</b> (accuracy / correctness, deviation from ground truth, …).</li>
<li>Details: courses <em>Data Driven Statistics</em> / <em>Applied Multivariate Statistics</em> (Prof. Okhrin), books by James et al. (ISLR) and Hastie et al. (ESL).</li></ul>
<p><b>Common learners</b>:</p>
<ul><li>very simple decision rules (e.g. majority vote — the “featureless” baseline)</li><li>logistic / linear regression</li><li>nearest neighbor classification</li><li>naïve Bayes</li><li>discriminant analysis (LDA, QDA, RDA, …)</li><li>support vector machines</li><li>perceptrons, neural networks and deep learning</li><li>tree-based approaches (trees, random forests, …)</li><li>bagging and boosting</li><li>etc.</li></ul>`,
        food: `<p>No single cooking method wins for every dish: sous-vide is perfect for steak and useless for salad. The majority-vote learner always serves the most-ordered dish, a baseline any real method must beat.</p>`,
        football: `<p>No single scheme wins every game: a run-heavy offense fits one roster, the Air Raid another. The majority-vote baseline always predicts the most frequent outcome (say, “no first down”), and every scout must beat it.</p>`,
        moto: `<p>No tool fits every job: a torque wrench suits cylinder-head bolts, not brake bleeding. The choice depends on complexity (scooter vs MotoGP prototype), resources (an afternoon vs a dyno week) and desired quality (pass inspection vs win).</p>`,
        keyPoints: ["Common: majority vote, log./lin. regression, kNN, naïve Bayes, LDA/QDA/RDA, SVM…","…plus perceptrons/NN/deep learning, trees/random forests, bagging/boosting.","Majority vote (“featureless”) is the baseline every learner must beat."],
        viz: [{ title: 'Learner zoo: same data, five learners, five boundaries', caption: "Logistic regression wins on the diagonal data but loses on the round region: no learner is best everywhere.", mount: vizLearnerZoo }]
      },
      {
        id: 'measure',
        title: 'Performance measure & loss function',
        tldr: "Performance depends on y, ŷ and the chosen loss; classification and regression use different losses (0-1/ce vs. MSE/MAE).",
        check: { type: 'mc', q: "Which loss/measure pair belongs to a classification task?", options: ["Squared loss → MSE","Absolute loss → MAE","Squared loss → R²","0-1 loss → misclassification error"], answer: 3, explain: "Classification uses the 0-1 loss 𝟙(y ≠ ŷ), giving ce (accuracy = 1 − ce). MSE and MAE are regression measures." },
        html: `<p>Performance depends on the observed <b>y</b>, the predictions <b>ŷ := f̂(x<sub>1</sub>, …, x<sub>p</sub>)</b> and the chosen <b>loss function</b>.</p>
<p>Instead of the “goodness” of a model (positive view), people usually look at the <b>loss function L(y<sub>i</sub>, ŷ<sub>i</sub>)</b> between true and predicted values.</p>
<table><tr><th>Task</th><th>typical loss / measure</th><th>mlr3</th></tr>
<tr><td>regression</td><td>squared loss (y−ŷ)² → MSE; absolute loss |y−ŷ| → MAE</td><td><code>msr("regr.mse")</code>, <code>msr("regr.mae")</code></td></tr>
<tr><td>classification</td><td>0-1 loss 𝟙(y ≠ ŷ) → misclassification error (ce); accuracy = 1 − ce</td><td><code>msr("classif.ce")</code>, <code>msr("classif.acc")</code></td></tr></table>
<div class="formula" data-tex="L_2(y, \\hat{y}) = (y - \\hat{y})^2 \\quad\\Rightarrow\\quad \\mathrm{MSE} = \\frac{1}{n}\\sum_{i=1}^{n} (y_i - \\hat{y}_i)^2" data-label="Squared (L2) loss → MSE (regression)">L<sub>2</sub>(y, ŷ) = (y − ŷ)² → MSE = (1/n) Σ (y<sub>i</sub> − ŷ<sub>i</sub>)²</div>
<div class="formula" data-tex="L_1(y, \\hat{y}) = |y - \\hat{y}| \\quad\\Rightarrow\\quad \\mathrm{MAE} = \\frac{1}{n}\\sum_{i=1}^{n} |y_i - \\hat{y}_i|" data-label="Absolute (L1) loss → MAE (regression)">L<sub>1</sub>(y, ŷ) = |y − ŷ| → MAE = (1/n) Σ |y<sub>i</sub> − ŷ<sub>i</sub>|</div>
<div class="formula" data-tex="L_{0\\text{-}1}(y, \\hat{y}) = \\mathbf{1}(y \\neq \\hat{y}) \\quad\\Rightarrow\\quad \\mathrm{ce} = \\frac{1}{n}\\sum_{i=1}^{n} \\mathbf{1}(y_i \\neq \\hat{y}_i), \\qquad \\mathrm{acc} = 1 - \\mathrm{ce}" data-label="0-1 loss → classification error and accuracy">L<sub>0-1</sub>(y, ŷ) = 𝟙(y ≠ ŷ) → ce = (1/n) Σ 𝟙(y<sub>i</sub> ≠ ŷ<sub>i</sub>), acc = 1 − ce</div>
<p>A complete list of all measures in mlr3: <code>https://mlr3measures.mlr-org.com/reference/index.html</code> (in R: <code>mlr_measures</code>).</p>`,
        food: `<p>The <b>critic's scoring rule</b>: one critic deducts points in proportion to the miss (absolute loss), a harsher one squares it so one wild guess ruins the night (squared loss). For a yes/no dish the critic just counts wrong calls (0-1 loss).</p>`,
        football: `<p>The <b>GM grades the scout</b> by the miss in yards (absolute) or the squared miss, which punishes big busts hard. For “starter yes/no” calls he counts the share of wrong calls (0-1 loss).</p>`,
        moto: `<p>The <b>lap timer</b> scores a 1.5 s miss as 1.5 under absolute loss but 2.25 under squared loss, where a 5 s crash lap costs 25. For passed/failed inspection only right-or-wrong counts (0-1 loss).</p>`,
        keyPoints: ["mlr3: msr(\"regr.mse\"), msr(\"regr.mae\"), msr(\"classif.ce\"), msr(\"classif.acc\").","Accuracy = 1 − ce; mlr_measures lists all measures."],
        code: [{ caption: 'Measures in mlr3', src: 'library(mlr3)\nmlr_measures                 # list all measures\nmsr("classif.acc")          # accuracy\nmsr("classif.ce")           # classification error\nmsr("regr.mse")             # mean squared error\nmsr("regr.mae")             # mean absolute error' }],
        viz: [{ title: 'Loss-function shapes: drag the residual', caption: "Beyond |r| = 1 squared loss punishes far harder than absolute loss; 0-1 loss only knows right or wrong.", mount: vizLossShapes }]
      },
      {
        id: 'risk',
        title: 'Empirical risk & risk minimisation',
        tldr: "Training means choosing parameters θ that minimise the empirical risk, the average loss over the training data.",
        check: { type: 'mc', q: "Three candidate lines have empirical risks 7.50, 3.02 and 0.74. Which does risk minimisation prefer?", options: ["The one with risk 7.50","The one with risk 0.74","The one with risk 3.02","They are equivalent"], answer: 1, explain: "Risk minimisation picks the parametrisation θ with the lowest average loss on the training data." },
        html: `<ul><li>The <b>loss</b> quantifies the deviation between true and predicted target.</li>
<li>The <b>empirical risk</b> is the aggregation of all losses across the (training) data:</li></ul>
<div class="formula" data-tex="R(\\theta) = \\frac{1}{n} \\sum_{i=1}^{n} L(y_i, \\hat{y}_i) \\qquad \\text{with} \\qquad \\hat{y}_i := f_{\\theta}(x_{i1}, \\dots, x_{ip})" data-label="Empirical risk (average loss on the training data)">R(θ) = (1/n) · Σ<sub>i=1</sub><sup>n</sup> L(y<sub>i</sub>, ŷ<sub>i</sub>)   with   ŷ<sub>i</sub> := f<sub>θ</sub>(x<sub>i1</sub>, …, x<sub>ip</sub>)</div>
<div class="formula" data-tex="\\hat{\\theta} = \\arg\\min_{\\theta \\in \\Theta} R(\\theta)" data-label="Risk minimisation = training">θ̂ = argmin<sub>θ ∈ Θ</sub> R(θ)</div>
<p>Training looks for the best parametrization of the learner (<b>risk minimization</b>): the model parameters <b>θ ∈ Θ</b> with the <b>lowest risk (on the training data)</b>. <b>The choice of the loss function affects the model's parametrization.</b></p>
<div class="note">Slide figure (iris, feature = Sepal Length, target = Petal Length): three candidate lines θ with empirical risks R(θ) = 7.50 (red, far too high), 3.02 (blue, too flat) and <b>0.74</b> (green, through the cloud) — the green θ is preferred because its risk is lowest.</div>`,
        food: `<p>θ is the numbers on the recipe card and R(θ) the critic's average penalty over the whole order book; training adjusts the card until that average is lowest. Change the critic's rule (squared vs absolute) and a different card wins.</p>`,
        football: `<p>Each version θ of the grading sheet gets an average miss R(θ) over all past prospects; training adjusts the weights until it is minimal. If the GM punishes big busts quadratically, the optimal sheet changes.</p>`,
        moto: `<p>Each candidate setup sheet θ gets the lap timer's average penalty R(θ) over all logged laps; training turns the knobs θ₀, θ₁ until it is lowest. Under squared penalties one crash lap drags the best sheet towards itself.</p>`,
        keyPoints: ["θ̂ = argmin over θ ∈ Θ of R(θ), with ŷᵢ = f_θ(xᵢ).","The choice of loss changes the fitted parameters (L2 vs L1)."],
        viz: [
          { title: 'Turn the knobs θ₀, θ₁ and watch R(θ)', caption: "Try the red-like and blue-like lines, then find the risk minimiser (simulated iris-like data).", mount: vizRisk },
          { title: 'How the loss changes the model: L2 (MSE) vs L1 (MAE)', caption: "Drag the red outlier: the L2 (MSE) line moves much further than the L1 (MAE) line.", mount: vizL1L2 }
        ]
      },
      {
        id: 'best-practices',
        title: 'Best practices 1–5: data, measure, learner, hyperparameters, features',
        tldr: "Use quality data, the right measure, a suitable learner, tuned hyperparameters and informative non-redundant features.",
        check: { type: 'mc', q: "Meaningful data combined with a garbage model gives…", options: ["A garbage result","A meaningful result","A perfect model","Better data quality"], answer: 0, explain: "Only meaningful data plus a perfect model gives a meaningful result; any garbage in the chain gives a garbage result." },
        html: `<p><b>1. Ensure high-quality data — “garbage in, garbage out”</b></p>
<table><tr><th>Data quality</th><th>Model quality</th><th>Quality of results</th></tr>
<tr><td>Garbage data</td><td>Garbage model</td><td>Garbage result</td></tr>
<tr><td>Garbage data</td><td>Perfect model</td><td>Garbage result</td></tr>
<tr><td>Meaningful data</td><td>Garbage model</td><td>Garbage result</td></tr>
<tr><td>Meaningful data</td><td>Perfect model</td><td><b>Meaningful result</b></td></tr></table>
<p><b>2. Select the right performance measure</b> (it shapes the model — see previous section).</p>
<p><b>3. Decide on suitable learner(s)</b> — avoid “<em>cracking a nut with a sledgehammer</em>”:</p>
<ul><li>simple or complex problem?</li><li>linearly or non-linearly separable?</li><li>are the features (in-)dependent?</li><li>focus on explanation or prediction?</li></ul>
<p><b>4. Configure the learner's hyperparameters</b>: some models work well in their default setup; others are highly sensitive to finding the right setup → <b>hyperparameter optimization / tuning</b> (the “Tune Model” box of the evaluation cycle).</p>
<p><b>5. Focus on meaningful (informative and non-redundant) features</b> → <b>feature selection</b> (included in the tuning part of the loop).</p>
<div class="trap">Only <em>meaningful data + perfect model</em> gives a meaningful result — a perfect model cannot rescue garbage data.</div>`,
        food: `<p>1: rotten tomatoes ruin any recipe; 2: fix the critic's scoring rule first; 3: no blast chiller to cool one espresso (sledgehammer/nut). 4: oven settings are hyperparameters (soufflés need tuning); 5: drop pointless or duplicate ingredients (salt in grams <em>and</em> teaspoons).</p>`,
        football: `<p>1: mis-tagged film makes scouting worthless; 2: the GM must say how scouts are graded; 3: no 500-feature neural net for extra-point success (sledgehammer/nut). 4: tune settings such as the number of comps; 5: keep the 3-cone, drop duplicates (40 time in seconds <em>and</em> tenths).</p>`,
        moto: `<p>1: a transponder dropping laps makes any setup sheet garbage; 2: pick the measure first; 3: no wind tunnel for a scooter (sledgehammer/nut). 4: a race bike needs fuel-map tuning, others run on defaults; 5: keep tyre temperature, drop paint colour and duplicates (km/h <em>and</em> mph).</p>`,
        keyPoints: ["Learner questions: simple/complex, linearly separable, (in-)dependent features, explanation or prediction?","Tuning and feature selection both sit in the evaluation cycle."],
        viz: [{ title: 'Model complexity: from underfit to overfit', caption: "Training error only falls with degree; test error falls then explodes, so tuning needs resampling.", mount: vizComplexity }]
      },
      {
        id: 'plausibility',
        title: 'Best practice 6 & wrap-up',
        tldr: "Check whether the model's features, decisions and predictions are plausible; talk to domain experts and visualise results.",
        check: { type: 'tf', q: "A regression model predicting a negative waiting time is acceptable as long as its MSE is low.", answer: false, explain: "Best practice 6 asks whether predicted values are feasible. A negative waiting time is implausible whatever the MSE." },
        html: `<p><b>6. Assess plausibility and quality of the model</b></p>
<ul><li>which features are used by the model?</li><li>are the model's decisions (if accessible) reasonable?</li><li>are the predicted values feasible?</li><li>what is the impact of certain features?</li><li>how do the features interact?</li><li>communicate the model to a domain expert</li><li><b>visualize (!)</b> results</li></ul>
<p><b>Wrap-up</b>: (supervised) machine learning can be a powerful tool, but one must know how to use it and what its limitations are; many ML workflows can be described by means of a (simple) schematic pipeline.</p>
<div class="trap">“Feasible predictions”: e.g. a regression model predicting a negative waiting time or a petal length of −1 cm is implausible even if its MSE looks fine.</div>`,
        food: `<p>Before the card goes on the wall, check it relies on salt and cooking time rather than the waiter's name, and never predicts a 12/10 rating. Then let the head chef (domain expert) read it and plot predictions against real ratings.</p>`,
        football: `<p>Before the board reaches the draft room, check the model doesn't rank a kicker first for his 40 time or project 3,000 rookie rushing yards. Then walk the coordinators (domain experts) through it and visualise it.</p>`,
        moto: `<p>Before the setup sheet goes on the race bike, check it uses tyre temperature, not helmet colour, and never predicts a −3 s lap however low the MSE. Then show it to the rider (domain expert) and plot predicted vs actual lap times.</p>`,
        keyPoints: ["Ask: features used, reasonable decisions, feasible predictions, feature impact, interactions?","Infeasible example: a negative waiting time, even with a low MSE.","Wrap-up: ML is powerful but has limits; pipelines describe most workflows."]
      },
      {
        id: 'tutorial-knn',
        title: 'Tutorial 01 · Exercise 1: kNN by hand on iris',
        tldr: "kNN by hand: compute Euclidean distances to training rows, take the k nearest, predict their majority class.",
        check: { type: 'mc', q: "How does kNN predict the class of a new flower (✚ in the figure)?", figure: figKnnVote, figureCaption: 'Dashed ring = the 5 nearest training points to the new observation ✚.', options: ["Class of the single farthest training point","Mean of all training targets","Majority class among its k nearest training points","Class with the largest feature values"], answer: 2, explain: "After computing distances to all training rows, the k nearest neighbours vote and the most frequent class wins." },
        html: `<p>Implement the <b>k-nearest-neighbor</b> classifier on R's <code>iris</code> data (150 flowers, 4 numeric features, target <code>Species</code> with 3 classes).</p>
<ol><li><b>(a)</b> <code>df &lt;- iris</code>; visualise (ggplot of Sepal proportion = Sepal.Length/Sepal.Width vs Petal proportion = Petal.Length/Petal.Width, coloured by Species): setosa separates clearly (high petal proportion), versicolor/virginica overlap a bit.</li>
<li><b>(b)</b> random 4:1 split → 120 training, 30 test rows; separate features (columns 1–4) from target (column 5) into <code>X_train, y_train, X_test, y_test</code>. <code>set.seed(10L)</code> makes it reproducible; <code>sample()</code> + <code>setdiff()</code>.</li>
<li><b>(c)</b> Euclidean distance:
<div class="formula" data-tex="\\operatorname{dist}(p, q) = \\sqrt{\\sum_{j=1}^{p} (p_j - q_j)^2}" data-label="Euclidean distance between two observations">dist(p, q) = √( Σ<sub>j</sub> (p<sub>j</sub> − q<sub>j</sub>)² )</div></li>
<li><b>(d)</b> distance of the first test observation to all 120 training rows (loop or <code>apply(X_train, 1, dist, q = X_test[1,])</code>).</li>
<li><b>(e)</b> 3 nearest neighbours via <code>kit::topn(v_dist, n = 3, decreasing = FALSE)</code> → all three <em>virginica</em>.</li>
<li><b>(f)</b> prediction = most frequent class among neighbours (<code>table()</code> + <code>sort()</code>) → virginica = truth (<code>TRUE</code>).</li>
<li><b>(g)</b> wrap into <code>knn(X, X_train, y_train, k)</code>; <b>(h)</b> <code>apply</code> it to all test rows with k = 5.</li>
<li><b>(i)</b> contingency table <code>table(sol, y_test)</code>; <b>(j)</b> interpret.</li></ol>
<table><tr><th>pred \\ truth</th><th>setosa</th><th>versicolor</th><th>virginica</th></tr>
<tr><td>setosa</td><td>9</td><td>0</td><td>0</td></tr><tr><td>versicolor</td><td>0</td><td>7</td><td>1</td></tr><tr><td>virginica</td><td>0</td><td>0</td><td>13</td></tr></table>
<div class="formula" data-tex="\\hat{y} = \\text{majority class among } y_{(1)}, \\dots, y_{(k)} \\qquad \\mathrm{acc} = \\frac{9 + 7 + 13}{30} = \\frac{29}{30} \\approx 0.97" data-label="kNN prediction and the Tutorial 01 accuracy">ŷ = majority class among the k nearest neighbours; acc = (9 + 7 + 13)/30 = 29/30 ≈ 0.97</div>
<p><b>(j)</b> Accuracy = (9 + 7 + 13) / 30 = 29/30 ≈ <b>0.97</b> (error 1/30 ≈ 0.03).</p>
<p>Rows = predictions, columns = truth: the single error is in row <em>versicolor</em>, column <em>virginica</em> — a <b>virginica</b> flower predicted as <b>versicolor</b>.</p>
<ul><li>setosa: perfect (9/9).</li>
<li>versicolor: every true one found (7/7), but only 7 of the 8 “versicolor” predictions are right.</li>
<li>virginica: 13 of the 14 true ones found (13/14); all 13 “virginica” predictions are right.</li></ul>
<p>The official solution text words this loosely as “perfect classification for the setosa and virginica classes … confusing one versicolor sample with virginica” — in an exam, state the direction from the table: truth virginica, predicted versicolor.</p>
<div class="trap">Read a contingency table carefully: in <code>table(sol, y_test)</code> the <b>rows are predictions</b> and the <b>columns the truth</b>. Off-diagonal cells are errors; the diagonal sum / n is the accuracy.</div>`,
        food: `<p>kNN is the apprentice who finds the <b>k most similar past orders</b> (Euclidean distance on ingredient amounts) and predicts the verdict most of them got. He never writes a recipe card, he just keeps the whole book (“lazy” learner).</p>`,
        football: `<p>kNN is the scout who projects a prospect from his <b>k closest comps</b> by combine numbers: “his 5 closest comps were all starters → starter”. Study 120 past players, get graded blind on 30 others; the contingency table is the GM's report card.</p>`,
        moto: `<p>kNN is the mechanic who looks up the <b>k most similar logbook bikes</b> and says “4 of my 5 closest matches failed → this one fails”. It breaks with unscaled features (km dwarfs mm); iris avoids this because all four features are in cm.</p>`,
        keyPoints: ["Split 150 → 120 train / 30 test (4:1) with set.seed(10L).","k nearest via kit::topn(); the full test run uses k = 5.","Accuracy = diagonal / n = 29/30 ≈ 0.97; table rows = predictions."],
        code: [
          { caption: '(a)+(b) data, plot, 4:1 split', src: 'library(tidyverse)\ndf <- iris\nggplot(data = df) +\n  geom_point(aes(x = Sepal.Length/Sepal.Width,\n                 y = Petal.Length/Petal.Width,\n                 color = Species)) +\n  labs(title = "Iris Data", x = "Sepal Proportion", y = "Petal Proportion") +\n  theme(plot.title = element_text(hjust = 0.5))\n\nset.seed(10L)\ntest_idx  = sample(1:150, 30)\ntrain_idx = setdiff(1:150, test_idx)\nX_test  = df[test_idx, -5]\ny_test  = df[test_idx, 5]\nX_train = df[train_idx, -5]\ny_train = df[train_idx, 5]' },
          { caption: '(c)–(f) distance, neighbours, prediction for the first test flower', src: 'dist = function(p, q) {\n  (p - q)**2 %>% sum %>% sqrt\n}\n\nv_dist = apply(X_train, 1, dist, q = X_test[1,])   # or a for loop over 1:120\n\nlibrary(kit)\nnn = topn(v_dist, n = 3, decreasing = FALSE)\nnn_spec = y_train[nn]          # virginica virginica virginica\n\nsort_tab = table(nn_spec) %>% sort(decreasing = TRUE)\nprediction = names(sort_tab[1])\nprediction == y_test[1]        # TRUE' },
          { caption: '(g)–(i) full knn() function, all test data, contingency table', src: 'knn = function(X, X_train, y_train, k) {\n  v_dist   = apply(X_train, 1, dist, q = X)\n  nn       = topn(v_dist, n = k, decreasing = FALSE)\n  nn_spec  = y_train[nn]\n  sort_tab = table(nn_spec) %>% sort(decreasing = TRUE)\n  names(sort_tab[1])\n}\n\nsol = apply(X = X_test, MARGIN = 1, FUN = knn,\n            X_train = X_train, y_train = y_train, k = 5)\n\ntable(sol, y_test)\n#             y_test\n# sol          setosa versicolor virginica\n#   setosa          9          0         0\n#   versicolor      0          7         1\n#   virginica       0          0        13' }
        ],
        viz: [{ title: 'Animated 4:1 split: 150 flowers → 120 train / 30 test', caption: "Press “New seed & split”: a random split is not stratified, so the test class mix varies.", mount: vizSplit },
          { title: 'Your own kNN classifier on iris-like petal data', caption: "Click to place a flower and let its k nearest neighbours vote; compare jagged k = 1 with large k.", mount: vizKnn }]
      },
      {
        id: 'tutorial-ggplot',
        title: 'Tutorial 01 · Exercise 2: ggplot with nycflights13',
        tldr: "Use geom_boxplot for distributions and geom_col for pre-computed means; drop missing delays before averaging.",
        check: { type: 'mc', q: "You computed mean arrival delay per carrier (code above) and want bars of exactly those heights. Which geom fills the blank?", code: 'delay <- flights %>%\n  drop_na(carrier, arr_delay) %>%\n  group_by(carrier) %>%\n  summarise(mean_delay = mean(arr_delay)) %>%\n  ungroup()\n\nggplot(delay, aes(x = carrier, y = mean_delay)) +\n  ____', options: ["geom_bar()","geom_col()","geom_boxplot()","geom_point()"], answer: 1, explain: "geom_bar() counts rows; geom_col() uses pre-computed heights." },
        html: `<ol><li><b>(a)</b> install/load <code>nycflights13</code>, inspect <code>flights</code> (<code>help(flights)</code>, <code>head()</code>, <code>summary()</code>) — all flights departing NYC in 2013; <code>arr_delay</code> = arrival delay in minutes (negative = early), <code>carrier</code> = two-letter airline code.</li>
<li><b>(b)</b> boxplot of <code>arr_delay</code> per carrier: <code>ggplot(flights, aes(x = carrier, y = arr_delay)) + geom_boxplot()</code>. Delays are heavily right-skewed: boxes sit near 0, with extreme outliers up to ~1000+ minutes.</li>
<li><b>(c)</b> mean arrival delay per carrier with dplyr, then <code>geom_col()</code>: <code>drop_na(carrier, arr_delay) %&gt;% group_by(carrier) %&gt;% summarise(mean_delay = mean(arr_delay)) %&gt;% ungroup()</code>. Means range from about −10 to 20+ minutes; some carriers (e.g. AS, HA) are early on average.</li></ol>
<div class="trap"><code>geom_bar()</code> counts rows; for pre-computed heights use <code>geom_col()</code>. Missing <code>arr_delay</code> (cancelled flights) must be dropped, otherwise <code>mean()</code> returns <code>NA</code>.</div>`,
        food: `<p>Like auditing ticket times per line cook: the boxplot shows each cook's spread of delays, the bar chart each cook's average. Burnt orders that never left the kitchen (NA) are removed before averaging.</p>`,
        football: `<p>Like charting penalty yards per game by team: the boxplot shows each team's spread and blowout outliers. The bar chart (<code>geom_col</code>) compares pre-computed season averages after dropping games without data (NA).</p>`,
        moto: `<p>Like auditing pit-stop times per mechanic: the boxplot shows each mechanic's typical stop and rare disaster stops. The bar chart of pre-computed averages needs <code>geom_col()</code>, with retired bikes that never pitted (NA) dropped first.</p>`,
        keyPoints: ["Pipe: drop_na → group_by(carrier) → summarise(mean) → ungroup.","Delays are right-skewed: boxes near 0, outliers up to ~1000+ minutes.","Carrier means range about −10 to 20+ minutes; AS, HA early on average."],
        code: [{ caption: 'Exercise 2 solution', src: 'library(tidyverse)\n# install.packages("nycflights13")\nlibrary(nycflights13)\nhelp(flights)\nflights %>% head()\nflights %>% summary()\n\nggplot(flights, aes(x = carrier, y = arr_delay)) +\n  geom_boxplot()\n\ndelay <- flights %>%\n  drop_na(carrier, arr_delay) %>%\n  group_by(carrier) %>%\n  summarise(mean_delay = mean(arr_delay)) %>%\n  ungroup()\n\nggplot(delay, aes(x = carrier, y = mean_delay)) +\n  geom_col()' }]
      }
    ],
    pitfalls: [
      'Exam trap: the type of task is decided by the TARGET space 𝒴, not by the features. Categories coded as numbers (digits 0–9, zip codes) → still classification.',
      'Exam trap: learner ≠ model. The learner is data-independent (algorithm + hyperparameters); the model is the learner fitted to data with optimal parameters.',
      'Exam trap: hyperparameters (k, degree, depth) are set before/around training and tuned in the evaluation cycle; parameters θ are found by risk minimisation on training data.',
      'Exam trap: the empirical risk is minimised on TRAINING data — low training risk does not imply good predictions on unseen data (overfitting).',
      'Exam trap: changing the loss (MSE → MAE) changes the fitted model even with identical data and learner; squared loss is much more sensitive to outliers.',
      'Exam trap: X_ij — i indexes the observation (row), j the feature (column); a feature vector X_j ∈ 𝒳ⁿ has n entries.',
      'Exam trap: in table(sol, y_test) rows are the predictions and columns the truth; accuracy = diagonal sum / n (29/30 in Tutorial 01).',
      'Exam trap: deep learning sits inside supervised learning on the slide; ML ⊂ AI (not the reverse). Unsupervised learning has no target.',
      'Exam trap: “perfect model + garbage data = garbage result” — only meaningful data AND a good model give meaningful results.',
      'Exam trap: there is no universally best learner; the choice depends on complexity, resources and desired quality.'
    ],
    flashcards: [
      { q: 'Lecture definition of machine learning', a: 'Method for computer-aided, automated learning of models that represent relationships between features X₁,…,Xₚ and a potentially associated target variable Y.' },
      { q: 'What three branches does ML combine?', a: 'Unsupervised learning (clustering, dimensionality reduction), supervised learning (incl. deep learning) and reinforcement learning.' },
      { q: 'Relationship AI / ML / DL?', a: 'AI ⊃ ML (AI also includes robotics, computer vision, optimisation, game playing…); DL is a part of (supervised) ML.' },
      { q: 'Six advantages of supervised learning', a: 'Faster than humans; higher precision*; no prejudices*; handles unseen data; never tired/no shifts; supports domain experts. (*if trained with proper data)' },
      { q: 'What does the translation example (Hungarian “Ő”) show?', a: 'Models learn biases (gender stereotypes) present in their training data.' },
      { q: 'What is Z?', a: 'The rectangular (training) data Z = (Y X₁ … Xₚ) with n rows (observations): target plus p features.' },
      { q: 'X ∈ ? and Xⱼ ∈ ?', a: 'X = (X₁,…,Xₚ) ∈ 𝒳ⁿˣᵖ; each feature vector Xⱼ ∈ 𝒳ⁿ. By default 𝒳 ⊆ ℝ.' },
      { q: 'Three synonyms for the target variable', a: 'Target, response, outcome (Y ∈ 𝒴).' },
      { q: 'Goal of supervised learning in notation', a: 'Find a model (mapping) f: 𝒳ᵖ → 𝒴 such that f(x₁,…,xₚ) = y.' },
      { q: 'f vs f̂ vs ŷ', a: 'f = true unknown relationship; f̂ = estimated/learned model; ŷ := f̂(x₁,…,xₚ) = prediction.' },
      { q: 'What determines classification vs regression?', a: 'The space 𝒴 of the target: categorical 𝒴 = {C₁,…,C_G} → classification; numerical 𝒴 ⊆ ℝ → regression.' },
      { q: 'Slide examples: MNIST and income', a: 'MNIST: classify handwritten digits from 28×28 grey-scale images (classification). Income ~ years of education + seniority (regression).' },
      { q: 'Two learning intentions', a: 'Prediction (accurate on unseen data; complex models fine) and explanation (reveal structure between features and target); often a mixture.' },
      { q: 'Blocks of the schematic ML pipeline', a: 'Learner (set hyperparameters), Training Data → preprocess → Task, Performance Measure, Train Model, Test Data → preprocess → Predictions, Evaluation Cycle (Tune Model + Resample).' },
      { q: 'What is a task?', a: 'Defines what should be modelled within the pipeline; comprises feature data AND target variable (classif. or regr.).' },
      { q: 'Learner vs model', a: 'Learner: data-independent construct defining algorithm + hyperparameters. Model: instantiation of the learner on data, with parameters optimal for that data.' },
      { q: 'Choice of learner depends on…', a: 'Problem complexity, available resources (time, money, hardware), desired model quality. There is no perfect learner.' },
      { q: 'Name 6+ common learners', a: 'Majority vote, logistic/linear regression, kNN, naïve Bayes, LDA/QDA/RDA, SVM, perceptrons/NN/deep learning, trees/random forests, bagging & boosting.' },
      { q: 'A model\'s performance depends on (3 things)', a: 'Observed targets y, predictions ŷ := f̂(x), and the chosen loss function.' },
      { q: 'Empirical risk formula', a: 'R(θ) = (1/n) Σᵢ L(yᵢ, ŷᵢ) with ŷᵢ := f_θ(xᵢ₁,…,xᵢₚ).' },
      { q: 'Risk minimisation', a: 'Training = finding θ ∈ Θ with lowest empirical risk on the training data.' },
      { q: 'Why does the measure affect the model?', a: 'Because training minimises the risk built from the loss; a different loss (e.g. squared vs absolute) has a different minimiser θ.' },
      { q: 'Slide 26 risks', a: 'Iris, Sepal Length → Petal Length: three lines with R(θ) = 7.50, 3.02 and 0.74; the 0.74 line is best.' },
      { q: 'Best practices 1–6', a: '1 high-quality data; 2 right performance measure; 3 suitable learner; 4 configure hyperparameters (tuning); 5 meaningful features (feature selection); 6 assess plausibility & quality.' },
      { q: 'Garbage in, garbage out table', a: 'Only meaningful data + perfect model → meaningful result; any garbage (data or model) → garbage result.' },
      { q: 'Best practice 6 checklist', a: 'Which features used? Decisions reasonable? Predictions feasible? Feature impact? Interactions? Communicate to domain expert; visualise!' },
      { q: 'Euclidean distance in R (Tutorial 01)', a: '<code>dist = function(p,q) (p - q)**2 %>% sum %>% sqrt</code>' },
      { q: 'kNN prediction rule', a: 'Find the k training observations with smallest distance to x; predict the majority class among them.' },
      { q: 'Tutorial 01 split', a: 'set.seed(10L); test_idx = sample(1:150, 30); train_idx = setdiff(1:150, test_idx) → 120 train / 30 test (4:1).' },
      { q: 'Tutorial 01 kNN result (k = 5)', a: 'Table diag 9, 7, 13; one virginica predicted as versicolor; accuracy 29/30 ≈ 0.97.' }
    ],
    quiz: [
      { type: 'mc', q: 'Which property decides whether a supervised task is classification or regression?', options: ['The number of features p', 'The space 𝒴 of the target variable', 'Whether the features are numeric', 'The number of observations n'], answer: 1, explain: 'Slide: “The space 𝒴 of the target variable defines the type of the supervised learning task.”', lens: { food: 'Is the critic\'s verdict a yes/no or a score?', football: 'First down yes/no vs yards gained.', moto: 'Passed/failed inspection vs lap time in seconds.' } },
      { type: 'multi', q: 'Select ALL classification problems.', options: ['Covid-19 test positive/negative', 'Mileage of electric cars', 'Sports match result win/tie/loss', 'Energy produced by wind parks', 'Predictive maintenance: component fails or not', 'MNIST handwritten digits'], answer: [0, 2, 4, 5], explain: 'Categorical targets: covid test, match result (G = 3), failure yes/no, digit classes 0–9. Mileage and wind energy are numeric → regression.' },
      { type: 'multi', q: 'Select ALL regression problems from the slides.', options: ['Traffic volume at a street segment', 'Spam filter', 'Expected waiting time until an e-scooter is charged', 'Credit-worthiness of a customer', 'Income from years of education and seniority'], answer: [0, 2, 4], explain: 'Numeric targets → regression. Spam and credit-worthiness are categorical classifications.' },
      { type: 'tf', q: 'According to the slides, deep learning is part of supervised learning, which is part of ML, which is part of AI.', answer: true, explain: 'ML combines unsupervised, supervised (incl. deep learning) and reinforcement learning; AI includes ML among robotics, vision, etc.' },
      { type: 'mc', q: 'In X ∈ 𝒳ⁿˣᵖ, what is X<sub>ij</sub>?', options: ['Feature i of observation j', 'Value of feature j for observation i', 'Target of observation i', 'Distance between i and j'], answer: 1, explain: 'Rows i = observations, columns j = features. Z = (Y X₁ … Xₚ) with entries X_i1 … X_ip in row i.', lens: { food: 'Row = one past order, column = one ingredient.', football: 'Row = one prospect, column = one combine drill.', moto: 'Row = one bike in the log, column = one measurement (e.g. tyre pressure).' } },
      { type: 'mc', q: 'A feature vector Xⱼ lives in…', options: ['𝒳ᵖ', '𝒳ⁿ', '𝒴', '𝒳ⁿˣᵖ'], answer: 1, explain: 'Each column has one entry per observation → n-dimensional: Xⱼ ∈ 𝒳ⁿ. The full matrix is in 𝒳ⁿˣᵖ.' },
      { type: 'mc', q: 'What is ŷ?', options: ['The true target', 'The prediction f̂(x₁,…,xₚ)', 'The empirical risk', 'The mean of y'], answer: 1, explain: 'ŷ := f̂(x₁,…,xₚ) is the model\'s prediction for an observation.' },
      { type: 'tf', q: 'A learner is fitted to data, whereas a model is a data-independent definition of an algorithm.', answer: false, explain: 'Reversed. Learner = data-independent (algorithm + hyperparameters); model = learner instantiated to data with optimal parameters.', lens: { food: 'The apprentice exists before he sees your order book; the recipe card does not.', football: 'The scouting method is the same for every team; the calibrated grading sheet is yours.', moto: 'The mechanic works for any team; the setup sheet belongs to one bike.' } },
      { type: 'mc', q: 'Which learning intention focuses on revealing the structural relationship between features and target for the given data set?', options: ['Prediction', 'Explanation', 'Reinforcement', 'Tuning'], answer: 1, explain: 'Explanation: understanding structure (e.g. toxicity of a mushroom, churn); predictions for future data are secondary.' },
      { type: 'order', q: 'Put the core pipeline steps in order.', items: ['Preprocess training data and define the task', 'Choose a learner and set hyperparameters', 'Train the model on training data', 'Predict on (preprocessed) test data', 'Score predictions with the performance measure'], explain: 'Data → task → learner → train → model → predict → evaluate; tuning/resampling loops around training.', lens: { food: 'Order book → order ticket → apprentice → prep shifts → dinner service → critic.', football: 'Film archive → GM assignment → coach → practice week → game day → film review.', moto: 'Telemetry log → spec sheet → mechanic → dyno sessions → track day → lap timer.' } },
      { type: 'multi', q: 'Select ALL blocks that appear in the lecture\'s schematic ML pipeline.', options: ['Learner', 'Performance Measure', 'Evaluation Cycle (Tune + Resample)', 'Test Data', 'Reward signal', 'Task (Classif. / Regr.)'], answer: [0, 1, 2, 3, 5], explain: 'Reward signals belong to reinforcement learning, not this supervised pipeline.' },
      { type: 'mc', q: 'Which statement about choosing a learner matches the lecture?', options: ['Neural networks are always best', 'There is no perfect (superior) learning algorithm', 'Simplest learner always wins', 'Choose by number of hyperparameters'], answer: 1, explain: 'Choice depends on problem complexity, resources and desired model quality.' },
      { type: 'mc', q: 'Empirical risk R(θ) is…', options: ['the maximum loss', '(1/n) Σ L(yᵢ, ŷᵢ) over the training data', 'the loss on one test observation', 'the number of misclassified classes'], answer: 1, explain: 'Aggregation (average) of all losses across the training data, with ŷᵢ = f_θ(xᵢ).' },
      { type: 'tf', q: 'For identical data and the same learner (straight line), minimising MSE and minimising MAE always give the same line.', answer: false, explain: 'The choice of loss affects the parametrization. With outliers the MSE line is pulled much more strongly (see the L1/L2 viz).', lens: { food: 'A critic who squares misses hates one disaster plate far more than one who just adds them.', football: 'A GM who squares misses fears one huge bust more than many small misses.', moto: 'Squared penalties make one crash lap dominate the season score.' } },
      { type: 'num', q: 'True y = (2, 4, 6), predictions ŷ = (3, 4, 4). Compute the empirical risk under squared loss (MSE). Round to 2 decimals.', answer: 1.67, tolerance: 0.01, explain: 'Losses (2−3)² = 1, 0, (6−4)² = 4 → (1 + 0 + 4)/3 = 1.67.', lens: { food: 'Three dishes, rating misses −1, 0, +2: square each, then average.', football: 'Three plays, yardage misses −1, 0, +2: square each, then average.', moto: 'Three laps, timing misses −1 s, 0 s, +2 s: square each, then average.' } },
      { type: 'num', q: 'Same data (y = 2, 4, 6; ŷ = 3, 4, 4): compute the MAE.', answer: 1, tolerance: 0.01, explain: '|−1| + 0 + |2| = 3 → 3/3 = 1.' },
      { type: 'num', q: 'A constant model ŷ = c is fitted to y = (1, 2, 3, 10) by minimising MSE. What is c?', answer: 4, tolerance: 0.01, explain: 'Squared loss is minimised by the mean: (1+2+3+10)/4 = 4. (Under absolute loss any median value in [2, 3] is optimal — the loss changes the model, and the outlier 10 pulls the mean.)', lens: { food: 'One guest\'s outlier score (10) pulls the average up under squared loss.', football: 'One 10-yard outlier run drags the mean yards per carry up.', moto: 'One outlier lap value (10) drags the mean up; the median ignores it.' } },
      { type: 'num', q: 'Euclidean distance between iris rows p = (5.1, 3.5, 1.4, 0.2) and q = (4.9, 3.0, 1.4, 0.2)? Round to 2 decimals.', answer: 0.54, tolerance: 0.01, explain: '√(0.2² + 0.5² + 0 + 0) = √(0.04 + 0.25) = √0.29 ≈ 0.54.', lens: { food: 'How far apart two recipes are: square each ingredient difference, add, take the root.', football: 'How similar two prospects are: square each combine-stat difference, add, take the root.', moto: 'How similar two bikes are: square each measurement difference, add, take the root.' } },
      { type: 'num', q: 'Tutorial 01 contingency table (k = 5): diagonal 9, 7, 13 and one error among 30 test flowers. Accuracy? (round to 2 decimals)', answer: 0.97, tolerance: 0.01, explain: '(9 + 7 + 13)/30 = 29/30 ≈ 0.97.' },
      { type: 'num', q: 'iris has 150 observations. With a 4:1 train/test split, how many training observations?', answer: 120, tolerance: 0, explain: '4/5 · 150 = 120 train, 30 test (sample(1:150, 30) for test).' },
      { type: 'mc', q: 'In <code>table(sol, y_test)</code> the 1 is in row “versicolor”, column “virginica”. What happened?', options: ['A versicolor flower predicted as virginica', 'A virginica flower predicted as versicolor', 'A setosa misclassified', 'Nothing — it is a diagonal entry'], answer: 1, explain: 'First argument (sol, predictions) → rows; second (y_test, truth) → columns. Truth virginica, predicted versicolor.' },
      { type: 'mc', q: 'What does <code>kit::topn(v_dist, n = 3, decreasing = FALSE)</code> return?', options: ['The 3 largest distances', 'The indices of the 3 smallest distances', 'The 3 nearest species names', 'A sorted vector'], answer: 1, explain: 'topn returns positions; decreasing = FALSE → smallest distances = nearest neighbours; y_train[nn] then gives their species.' },
      { type: 'tf', q: 'A perfect model trained on garbage data yields a meaningful result.', answer: false, explain: 'Best practice 1: garbage data + perfect model → garbage result.', lens: { food: 'Rotten tomatoes ruin even a Michelin recipe.', football: 'Mis-tagged film ruins even the best scout.', moto: 'A faulty lap-timer transponder ruins even the best setup engineer.' } },
      { type: 'multi', q: 'Select ALL items of best practice 6 (assess plausibility and quality).', options: ['Which features are used by the model?', 'Are predicted values feasible?', 'How do the features interact?', 'Always use the most complex learner', 'Communicate the model to a domain expert', 'Visualize results'], answer: [0, 1, 2, 4, 5], explain: 'All except “most complex learner” — that contradicts best practice 3 (no sledgehammer for a nut).' },
      { type: 'mc', q: 'Raising a polynomial\'s degree from 3 to 11 on 12 training points typically…', options: ['raises training error, lowers test error', 'lowers training error towards 0, raises test error (overfit)', 'changes nothing', 'turns the task into classification'], answer: 1, explain: 'More flexible models reduce training risk (degree 11 interpolates 12 points) but generalise worse → why hyperparameters are tuned with resampling.', lens: { food: 'A recipe card with a rule for every single past order fails on tonight\'s guests.', football: 'A playbook built around last season\'s exact opponents fails against new ones.', moto: 'A setup tuned to every bump of one circuit is slow on the next one.' } },
      { type: 'mc', q: 'Feature selection belongs to which part of the pipeline according to best practice 5?', options: ['Data collection only', 'The tuning part of the evaluation loop', 'The performance measure', 'Prediction step'], answer: 1, explain: 'Slide: “feature selection (included in tuning part of the loop)”.' },
      { type: 'tf', q: 'In the explanation intention, models may be arbitrarily complex as long as predictions are good.', answer: false, explain: 'That describes the prediction intention. Explanation needs interpretable structure.' },
      /* ---- v4: visual questions (figures, R code, slide recreations) ---- */
      { type: 'mc', q: 'The shading shows what a trained model predicts everywhere in feature space; the markers are its training data. Which learner most likely produced these decision regions?',
        figure: figMysteryBoundary, figureCaption: 'Squares and circles = the two classes of the training data; shading = predicted class.',
        options: ['Logistic regression', 'Decision tree of depth 3', 'kNN with k = 1', 'Majority vote (featureless learner)'], answer: 2,
        explain: 'Small islands of colour around single training points, a jagged border and every training point sitting in its own colour (100% training accuracy) are the signature of <b>kNN with k = 1</b>: each location takes the class of its single nearest neighbour, so noise is memorised. Logistic regression would give one straight border, a depth-3 tree at most 8 axis-parallel rectangles, the majority vote one colour everywhere.',
        lens: { food: 'An apprentice who copies the single most similar past order, quirks included.', football: 'A scout who projects every prospect from his one closest comp, even if that comp was a fluke.', moto: 'A mechanic who copies the setup of the single most similar logbook bike, faults and all.' } },
      { type: 'mc', q: 'Both panels show a supervised learning problem and its learned model. Which reading is correct?',
        figure: figPanelsAB, figureCaption: 'Panel A: marker shape/colour shows the observed target. Panel B: grey segments connect each point to the line.',
        options: ['A is classification (both axes are features, the target is the marker shape, the dashed line is a decision boundary); B is regression (the vertical axis is the numeric target, the line is ŷ = f̂(x₁))', 'Both are classification: each has a line that separates points', 'A is regression (the dashed line is a fitted trend), B is classification (two groups above and below the line)', 'Both are regression, because all axes are numeric'], answer: 0,
        explain: 'The task type is decided by the target space 𝒴. In A the target is a category (two marker shapes), both axes are features and the learned model is a <b>decision boundary</b> → classification. In B the vertical axis <em>is</em> the target y ∈ ℝ, the model is a fitted line and the grey segments are residuals y − ŷ → regression. Numeric axes alone say nothing about the task type.',
        lens: { food: 'A: dishes plotted by spice and cooking time, marked “succeeded/failed”. B: the guest rating itself is the height.', football: 'A: prospects by 40-yard dash and vertical, marked “starter/bust”. B: rookie yards are the height.', moto: 'A: bikes by pad wear and tread wear, marked “passed/failed”. B: lap time is the height.' } },
      { type: 'mc', q: 'The figure plots three loss functions L(y, ŷ) against the residual y − ŷ. Which curve is the squared (L2) loss?',
        figure: figLossCurves, figureCaption: 'Curves are numbered only. The open circle at residual 0 means the curve jumps there.',
        options: ['Curve 2', 'Curve 3', 'Curve 1', 'None of them: squared loss is a straight line'], answer: 1,
        explain: 'Curve 3 is the parabola r²: below the V-shaped absolute loss (curve 1, |r|) for |r| < 1, equal at |r| = 1, and far above it for |r| > 1, which is why squared loss is so sensitive to outliers. Curve 2 is the 0-1 loss of classification: 0 if right, 1 if wrong, whatever the size of the miss.' },
      { type: 'mc', q: 'For one data set, polynomials of degree 0 to 11 were fitted to 12 training points. Curves A and B show two error measurements of these fits. Which reading is correct?',
        figure: figErrorCurves, figureCaption: 'Vertical axis on a log scale: −1 means MSE 0.1, 1 means MSE 10.',
        options: ['A is the test error and B the training error; high degrees underfit', 'A is the training error (it only ever falls as the degree grows); B is the error on unseen test data, lowest at a medium degree and exploding at high degrees (overfitting)', 'A and B are both training errors, for two different losses', 'B is the training error; it grows because high-degree polynomials cannot pass through the points'], answer: 1,
        explain: 'Training (empirical) risk can only fall when the hypothesis space grows. Degree 11 has 12 parameters and interpolates the 12 points, so A drops to about 0. The test error B is U-shaped: degrees 0 to 2 underfit, degree 4 is best (test MSE about 0.09), degrees 9 to 11 chase noise and their test MSE explodes (above 30). The degree is a hyperparameter; training error alone cannot choose it.',
        lens: { food: 'A recipe card with one rule per past order scores perfectly on the order book (A) and fails on tonight\'s guests (B).', football: 'A playbook tailored to every snap of last season looks perfect on film (A) and fails against a new opponent (B).', moto: 'A setup tuned to every bump of one circuit is perfect on the logged laps (A) and slow on the next track (B).' } },
      { type: 'mc', q: 'kNN classifies the query ✚ using Euclidean distance and k = 5 (the dashed ring contains its 5 nearest neighbours). What is the prediction?',
        figure: figKnnVote, figureCaption: 'Three classes: circles (A), squares (B), triangles (C).',
        options: ['Class A, because the single closest point is a circle', 'Class C', 'A tie, so kNN cannot predict', 'Class B, by majority vote of the 5 neighbours'], answer: 3,
        explain: 'Inside the ring are 2 circles (A) and 3 squares (B), so the majority vote gives <b>class B</b>. The nearest point (distance ≈ 0.58) is a circle, so k = 1 would predict A: k is a hyperparameter that changes the prediction. Class C has no point among the 5 nearest.',
        lens: { food: 'Five most similar past orders: three were “spoiled”, two “fresh” → predict spoiled.', football: 'Five closest comps: three busts, two starters → project bust, even though the very closest comp started.', moto: 'Five most similar logbook bikes: three failed, two passed → predict fail.' } },
      { type: 'mc', q: 'What does the last line print?',
        code: 'library(mlr3)\ntask = tsk("iris")\nc(task$nrow, length(task$feature_names))',
        options: ['[1] 150   5', '[1]   4 150', '[1] 120   4', '[1] 150   4'], answer: 3,
        explain: 'The built-in iris task has 150 rows (observations). <code>$feature_names</code> lists only the 4 features (Sepal/Petal Length/Width); the target <code>Species</code> is stored separately in <code>$target_names</code>. So the result is n = 150, p = 4. (<code>task$ncol</code> would be 5, because it counts the target too.)' },
      { type: 'mc', q: 'This script stops with an error. Which line contains the mistake?',
        code: 'library(mlr3)\ntask    = tsk("iris")                         # line 1\nlearner = lrn("regr.rpart")                   # line 2\nsplit   = partition(task, ratio = 0.8)        # line 3\nlearner$train(task, row_ids = split$train)    # line 4\npred    = learner$predict(task, row_ids = split$test)  # line 5',
        options: ['Line 1: tsk("iris") is not a built-in task', 'Line 2: a regression learner is used on a classification task', 'Line 3: partition() needs ratio = 4', 'Line 5: $predict() needs the test data as a data.frame'], answer: 1,
        explain: 'iris has a categorical target (Species), so <code>tsk("iris")</code> is a <b>classification</b> task. Learner keys start with the task type: <code>lrn("classif.rpart")</code> fits it, <code>lrn("regr.rpart")</code> does not. The error appears when <code>$train()</code> runs (line 4), but the mistake is the learner choice in line 2. <code>partition(task, ratio = 0.8)</code> returns row ids for an 80/20 split (120/30 for iris), and <code>$predict(task, row_ids = …)</code> is valid.',
        lens: { food: 'Ordering a star-rating chef for a yes/no “will it sell?” ticket.', football: 'Asking the yardage analyst to call first down yes/no.', moto: 'Handing a pass/fail inspection to the lap-time engineer.' } },
      { type: 'num', q: 'Suppose the last line prints the output shown. What is the test accuracy (classif.acc)? Round to 2 decimals.',
        code: 'library(mlr3)\nlibrary(mlr3learners)\nset.seed(10L)\ntask    = tsk("iris")\nlearner = lrn("classif.kknn", k = 5)\nsplit   = partition(task, ratio = 0.8)   # 120 train / 30 test rows\nlearner$train(task, row_ids = split$train)\npred = learner$predict(task, row_ids = split$test)\npred$score(msr("classif.ce"))',
        output: 'classif.ce \n0.03333333 ',
        answer: 0.97, tolerance: 0.01,
        explain: '<code>classif.ce</code> is the classification error = share of wrong predictions, here 1/30. Accuracy = 1 − ce = 1 − 0.03 = <b>0.97</b> (29 of 30 test flowers right), the same as the hand-made kNN in Tutorial 01. In mlr3, <code>pred$score(msr("classif.acc"))</code> would print it directly.' },
      { type: 'tf', q: 'The console prints <code>NULL</code> because the learner is not yet trained: k = 5 is a hyperparameter stored in the learner, while the model (with its parameters) only exists after <code>$train()</code>.',
        code: 'library(mlr3learners)\nlearner = lrn("classif.kknn", k = 5)\nlearner$model',
        output: 'NULL',
        answer: true,
        explain: 'Learner ≠ model. The learner is the data-independent construct (algorithm + hyperparameters such as k). The fitted model is stored in <code>learner$model</code>, which is <code>NULL</code> before training (MDA_05) and filled after <code>learner$train(task)</code>.',
        lens: { food: 'A hired apprentice with his rule “compare 5 similar orders” has not written a recipe card yet.', football: 'A scout with his method has no grading sheet before he watches any film.', moto: 'A mechanic with his method has no setup sheet before the first dyno session.' } },
      { type: 'num', q: 'What number does the last line print? (Tutorial 01 distance function.)',
        code: 'library(tidyverse)\ndist = function(p, q) {\n  (p - q)**2 %>% sum %>% sqrt\n}\ndist(c(1, 2), c(4, 6))',
        answer: 5, tolerance: 0.01,
        explain: 'Differences (1 − 4, 2 − 6) = (−3, −4); squared (9, 16); sum 25; square root <b>5</b>. R prints <code>[1] 5</code>. This is the Euclidean distance that kNN uses to find the nearest training rows.' },
      { type: 'num', q: 'Use the empirical risk from the slide with the <b>absolute loss</b> L(y, ŷ) = |y − ŷ|. Training targets y = (3, 5, 8), predictions ŷ = (4, 5, 5). Compute R(θ) (round to 2 decimals).',
        slide: { ref: 'MDA_02 p. 25', title: 'How the Performance Measure Affects the Model',
          html: '<ul><li>loss quantifies the deviation between true and predicted target</li><li>empirical risk = aggregation of all losses across the (training) data:</li></ul><div class="formula" data-tex="\\mathcal{R}(\\theta) = \\frac{1}{n}\\sum_{i=1}^{n} L(y_i, \\hat{y}_i) \\quad\\text{with}\\quad \\hat{y}_i := f_\\theta(x_{i1}, \\dots, x_{ip})">R(θ) = (1/n) Σ L(yᵢ, ŷᵢ) with ŷᵢ := f<sub>θ</sub>(xᵢ₁, …, xᵢₚ)</div><ul><li>training = looking for the best parametrization of the learner → <b>risk minimization</b>: the model parameters θ with the lowest risk (on the training data)</li><li>the choice of the loss function affects the model\'s parametrization</li></ul>' },
        answer: 1.33, tolerance: 0.01,
        explain: 'Losses |3 − 4| = 1, |5 − 5| = 0, |8 − 5| = 3. Sum 4, n = 3 → R(θ) = 4/3 ≈ <b>1.33</b>. With squared loss it would be (1 + 0 + 9)/3 = 3.33: the large miss counts much more, which is why the loss changes which θ is optimal.',
        lens: { food: 'Average how far each guessed rating was off: 1, 0 and 3 stars.', football: 'Average yardage miss over three plays: 1, 0 and 3 yards.', moto: 'Average lap-time miss over three laps: 1, 0 and 3 seconds.' } },
      { type: 'multi', q: 'Based on this slide, select ALL correct statements.',
        slide: { ref: 'MDA_02 p. 21', title: 'ML Building Blocks: Learner',
          html: '<ul><li>a learner encapsulates the actual supervised learning model: the algorithm that trains the (classification / regression) model on training data</li><li>it also lets you specify its (default) hyperparameters</li><li><b>learner vs. model</b><ul><li>learner: a (data-independent) general construct defining which ML algorithm (and hyperparameters) will be used</li><li>model: an instantiation of the learner on the data, with model parameters that are optimal for that data</li></ul></li></ul>' },
        options: ['The learner exists before any data is seen: it fixes the algorithm and its hyperparameters', 'The model is the learner fitted to data, with the parameters that are optimal for that data', 'The learner already contains the optimal model parameters before training', 'In mlr3, lrn("classif.rpart") creates a learner, and after $train() the fitted model is stored in its $model field', 'Two models trained from the same learner on different data sets always have identical parameters'],
        answer: [0, 1, 3],
        explain: 'Learner = recipe for learning (data-independent, carries the hyperparameters); model = what training produces on a specific data set (data-dependent parameters, e.g. tree splits or regression coefficients). So different training data give different models from the same learner, and the learner holds no fitted parameters before <code>$train()</code>.' }
    ],
    glossary: [
      { term: 'Machine learning', def: 'Computer-aided, automated learning of models relating features X₁…Xₚ to a potentially associated target Y.' },
      { term: 'Supervised learning', def: 'Learning with an observed target Y for each training observation (classification or regression).' },
      { term: 'Unsupervised learning', def: 'Learning without target, e.g. cluster analysis, dimensionality reduction.' },
      { term: 'Feature (input)', def: 'An input variable Xⱼ ∈ 𝒳ⁿ; columns of X ∈ 𝒳ⁿˣᵖ.' },
      { term: 'Target (response, outcome)', def: 'The variable Y ∈ 𝒴 to be predicted.' },
      { term: 'Observation', def: 'One row of Z: (yᵢ, xᵢ₁, …, xᵢₚ).' },
      { term: 'Model f / f̂', def: 'Mapping f: 𝒳ᵖ → 𝒴; f̂ is the learned estimate.' },
      { term: 'Prediction ŷ', def: 'ŷ := f̂(x₁,…,xₚ).' },
      { term: 'Hypothesis space', def: 'Set of candidate models {f_θ : θ ∈ Θ} a learner can produce.' },
      { term: 'Classification', def: 'Task with categorical target 𝒴 = {C₁,…,C_G}.' },
      { term: 'Regression', def: 'Task with numerical target 𝒴 ⊆ ℝ.' },
      { term: 'Task', def: 'Defines what is modelled: feature data plus target variable (classif./regr.).' },
      { term: 'Learner', def: 'Data-independent construct: ML algorithm + (default) hyperparameters.' },
      { term: 'Hyperparameter', def: 'Setting of the learner fixed before training (e.g. k in kNN); tuned in the evaluation cycle.' },
      { term: 'Model parameters θ', def: 'Values found by training (risk minimisation), θ ∈ Θ.' },
      { term: 'Loss function L(y, ŷ)', def: 'Quantifies deviation between true and predicted target (e.g. squared, absolute, 0-1).' },
      { term: 'Empirical risk R(θ)', def: '(1/n) Σ L(yᵢ, ŷᵢ) over the training data.' },
      { term: 'Risk minimisation', def: 'Choosing θ ∈ Θ with the lowest empirical risk on the training data.' },
      { term: 'Evaluation cycle', def: 'Loop of resampling and tuning around model training.' },
      { term: 'k-nearest neighbours (kNN)', def: 'Predicts the majority class among the k training points closest (e.g. Euclidean) to x.' },
      { term: 'Contingency table', def: 'Cross-table of predicted vs true classes; diagonal = correct predictions.' },
      { term: 'Overfitting', def: 'Model fits training noise: low training error, high error on unseen data.' }
    ]
  });
})();
