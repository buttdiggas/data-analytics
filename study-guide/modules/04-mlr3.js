/* Module 04 — mlr3: ML Toolbox in R  (MDA_05 Intro to mlr3 · mlr3 cheat sheet · Tutorial 03&04 Ex. 3) */
(function () {
  'use strict';

  /* ---------- small shared helpers (module-private) ---------- */
  let uid = 0;
  const nextId = p => 'mlr3' + p + (++uid);
  const T = (SG, attrs, txt) => SG.svg('text', Object.assign({ fill: 'var(--ink)', 'font-size': 12 }, attrs), txt);
  const preStyle = { background: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--grid)', borderRadius: '6px', padding: '8px 10px', fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '13px', whiteSpace: 'pre-wrap', margin: '6px 0', overflowX: 'auto' };
  function arrowMarker(SG, s, color) {
    const id = nextId('arr');
    s.appendChild(SG.svg('defs', {}, SG.svg('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
      SG.svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: color || 'var(--muted)' }))));
    return 'url(#' + id + ')';
  }
  // line between two rectangles' borders (centres cx,cy, half sizes hw,hh)
  function edge(a, b) {
    const dx = b.cx - a.cx, dy = b.cy - a.cy;
    const ta = Math.min(a.hw / Math.abs(dx || 1e-9), a.hh / Math.abs(dy || 1e-9));
    const tb = Math.min(b.hw / Math.abs(dx || 1e-9), b.hh / Math.abs(dy || 1e-9));
    return { x1: a.cx + dx * ta, y1: a.cy + dy * ta, x2: b.cx - dx * tb, y2: b.cy - dy * tb };
  }

  /* =========================================================================
     VIZ 1 — interactive mlr3 object map
     ========================================================================= */
  const OBJS = [
    { id: 'task', name: 'Task', cls: 'TaskClassif / TaskRegr', fx: 0.17, fy: 0.45,
      make: 'tsk("sonar") · as_task_classif(df, target = "Class") · as_task_regr(df, target = "mpg") · TaskClassif$new(id, backend, target)',
      fields: '$id, $task_type, $target_names, $feature_names, $nrow, $ncol, $class_names, $positive, $col_roles, $row_ids',
      methods: '$data(rows, cols), $head(), $truth(), $select(cols), $filter(rows), $cbind(), $rbind(), $rename(from, to)',
      stores: 'The data (the <em>backend</em>, a data.table) plus metadata: which column is the target, which columns are features, the task type, class levels and the positive class.',
      code: 'task = as_task_classif(df.veh, target = "Class", id = "vehicle")\ntask$target_names     # "Class"\ntask$feature_names    # 18 features\ntask$nrow             # 846\nhead(task$data())',
      food: 'The <b>order ticket</b>: ingredient list (features) + the dish to cook (target).',
      football: 'The <b>game-film database</b> plus the question on the whiteboard: "what do we predict?" (target).',
      moto: 'The <b>telemetry logbook</b> (sensor columns = features) plus the column the team wants predicted: lap time or pass/fail at scrutineering (target).' },
    { id: 'learner', name: 'Learner', cls: 'LearnerClassifRpart …', fx: 0.5, fy: 0.15,
      make: 'lrn("classif.rpart") · lrn("classif.kknn", k = 5) · lrn("regr.lm")',
      fields: '$id, $param_set, $predict_type, $model, $packages, $predict_types, $feature_types, $properties',
      methods: '$train(task, row_ids), $predict(task, row_ids), $predict_newdata(newdata), $clone()',
      stores: 'The algorithm description + hyperparameter <b>settings</b> ($param_set) + — only after $train() — the fitted model in <code>$model</code> (NULL before training).',
      code: 'learner = lrn("classif.kknn")\nlearner$param_set$values = list(k = 5)\nlearner$predict_type = "prob"\nlearner$model          # NULL until trained\nlearner$train(task)\nlearner$model          # now filled',
      food: 'The <b>chef</b> with adjustable settings (oven temperature = hyperparameter); <code>$model</code> = the chef\'s notebook after practice.',
      football: 'A <b>coordinator</b> with adjustable scheme settings; <code>$model</code> = the game plan installed after camp.',
      moto: 'A <b>tuner</b> with adjustable settings (<code>$param_set</code> = ECU map targets, gearing); <code>$model</code> = the ECU map saved after the dyno sessions.' },
    { id: 'prediction', name: 'Prediction', cls: 'PredictionClassif / Regr', fx: 0.83, fy: 0.45,
      make: 'returned by learner$predict(...) or learner$predict_newdata(...)',
      fields: '$row_ids, $truth, $response, $prob (only if predict_type = "prob"), $confusion',
      methods: '$score(measures), $set_threshold(t), as.data.table(prediction)',
      stores: 'One row per predicted observation: row_ids, truth (NA for new data), response, and optionally prob.&lt;class&gt; columns.',
      code: 'prediction = learner$predict(task, row_ids = splits$test)\nas.data.table(prediction)\nprediction$response\nprediction$prob\nprediction$confusion',
      food: 'The <b>plates sent out</b>: what was ordered (truth) next to what was served (response).',
      football: 'The <b>game-day call sheet</b> vs what the opponent actually ran.',
      moto: 'The <b>lap sheet</b> after race day: the predicted result next to the official result (truth).' },
    { id: 'measure', name: 'Measure', cls: 'MeasureClassif / Regr', fx: 0.83, fy: 0.82,
      make: 'msr("classif.ce") · msrs(c("classif.ce", "classif.acc")) · msr("regr.rmse")',
      fields: '$id, $task_type, $predict_type, $minimize, $range, $packages',
      methods: 'used via prediction$score(measure) (also rr$aggregate(), bmr$aggregate())',
      stores: 'How to compare truth and response (e.g. classification error, AUC, RMSE) and whether lower is better.',
      code: 'prediction$score(msr("classif.ce"))\nprediction$score(msrs(c("classif.ce", "classif.acc")))\nas.data.table(mlr_measures)',
      food: 'The <b>critic\'s score card</b>.',
      football: 'The <b>stat the GM grades by</b> (e.g. error rate of predicted play calls).',
      moto: 'The <b>stopwatch / scrutineer</b>: compares predicted with official results and writes one number.' },
    { id: 'resampling', name: 'Resampling', cls: 'ResamplingHoldout / CV …', fx: 0.17, fy: 0.82,
      make: 'rsmp("holdout", ratio = 0.8) · rsmp("cv", folds = 3) · partition(task, ratio = 0.67) (quick split helper)',
      fields: '$id, $param_set, $iters, $is_instantiated',
      methods: '$instantiate(task), $train_set(i), $test_set(i) — used by resample(task, learner, resampling)',
      stores: 'The rule for splitting row_ids into train and test sets (and, once instantiated, the concrete index sets).',
      code: 'splits = partition(task, ratio = 0.8)   # list(train = ..., test = ...)\nresampling = rsmp("cv", folds = 3L)\nresampling$instantiate(task)\nrr = resample(task, learner, resampling)\nrr$aggregate(msr("classif.ce"))',
      food: 'Deciding which <b>tickets are practice</b> and which are kept for the <b>blind tasting</b>.',
      football: 'Splitting film into <b>install reps</b> and <b>scrimmage tape</b> the staff has not studied.',
      moto: 'Deciding which logged runs go on the <b>dyno</b> (train) and which laps stay sealed for <b>race day</b> (test).' }
  ];
  const LINKS = [
    { a: 'task', b: 'learner', lab: '$train(task)' },
    { a: 'learner', b: 'prediction', lab: '$predict(task)' },
    { a: 'measure', b: 'prediction', lab: '$score(msr)' },
    { a: 'resampling', b: 'task', lab: 'row_ids' }
  ];
  function mountObjectMap(el, SG) {
    let sel = 'learner';
    const detail = SG.h('div', { style: { border: '1px solid var(--grid)', borderRadius: '8px', padding: '8px 12px', marginTop: '6px', background: 'var(--bg)', color: 'var(--ink)' } });
    const f = SG.fig(el, (s, W, H) => {
      const mk = arrowMarker(SG, s);
      const bw = Math.min(160, W * 0.29), bh = W < 520 ? 40 : 50;
      const box = o => ({ cx: o.fx * W, cy: o.fy * H, hw: bw / 2, hh: bh / 2 });
      LINKS.forEach(l => {
        const A = box(OBJS.find(o => o.id === l.a)), B = box(OBJS.find(o => o.id === l.b));
        const e = edge(A, B);
        s.appendChild(SG.svg('line', Object.assign({ stroke: 'var(--muted)', 'stroke-width': 1.6, 'marker-end': mk }, e)));
        const mx = (e.x1 + e.x2) / 2, my = (e.y1 + e.y2) / 2;
        s.appendChild(T(SG, { x: mx, y: my - 5, 'text-anchor': 'middle', 'font-family': 'monospace', fill: 'var(--accent)' }, l.lab));
      });
      OBJS.forEach((o, i) => {
        const b = box(o);
        const g = SG.svg('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': o.name });
        g.appendChild(SG.svg('rect', { x: b.cx - b.hw, y: b.cy - b.hh, width: bw, height: bh, rx: 8, fill: 'var(--panel)', stroke: sel === o.id ? 'var(--accent)' : SG.color(i + 1), 'stroke-width': sel === o.id ? 3.5 : 2 }));
        g.appendChild(T(SG, { x: b.cx, y: W < 520 ? b.cy + 5 : b.cy - 3, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700 }, o.name));
        if (W >= 520) g.appendChild(T(SG, { x: b.cx, y: b.cy + 15, 'text-anchor': 'middle', fill: 'var(--muted)' }, o.cls));
        const pick = () => { sel = o.id; f.redraw(); render(); };
        g.addEventListener('click', pick);
        g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') pick(); });
        s.appendChild(g);
      });
      s.appendChild(T(SG, { x: W / 2, y: H - 6, 'text-anchor': 'middle', fill: 'var(--muted)' }, 'all are R6 objects — click a box'));
    }, { height: 300, label: 'mlr3 object map' });
    el.appendChild(detail);
    function render() {
      const o = OBJS.find(x => x.id === sel);
      const lens = SG.lens();
      detail.innerHTML = '';
      detail.appendChild(SG.h('div', { html: `<b>${o.name}</b> <span style="color:var(--muted)">(${o.cls})</span><br><b>Create:</b> <code>${SG.esc(o.make)}</code><br><b>Key fields:</b> <code>${o.fields}</code><br><b>Methods:</b> <code>${o.methods}</code><br><b>What is stored:</b> ${o.stores}` }));
      detail.appendChild(SG.h('pre', { style: preStyle }, o.code));
      if (lens !== 'plain' && o[lens]) detail.appendChild(SG.h('div', { html: (LENS_TAG[lens] || '') + (o[lens] || '') }));
    }
    render();
    const un = SG.onLens(render);
    return () => { un(); f.destroy(); };
  }

  /* =========================================================================
     VIZ 2 — train / predict animation (real rpart-style stump, Gini)
     ========================================================================= */
  function stump(rows) {
    const xs = [...new Set(rows.map(r => r.x))].sort((a, b) => a - b);
    const gini = sub => { if (!sub.length) return 0; const p = sub.filter(r => r.y === 'van').length / sub.length; return 1 - p * p - (1 - p) * (1 - p); };
    let best = null;
    for (let i = 0; i < xs.length - 1; i++) {
      const s = (xs[i] + xs[i + 1]) / 2;
      const L = rows.filter(r => r.x < s), R = rows.filter(r => r.x >= s);
      const imp = (L.length * gini(L) + R.length * gini(R)) / rows.length;
      if (!best || imp < best.imp - 1e-12) best = { s, imp, pL: L.filter(r => r.y === 'van').length / L.length, pR: R.filter(r => r.y === 'van').length / R.length, nL: L.length, nR: R.length };
    }
    return best;
  }
  function mountTrainPredict(el, SG) {
    const r0 = SG.rng(3);
    const data = [];
    for (let i = 0; i < 12; i++) {
      const y = i % 2 === 0 ? 'van' : 'saab';
      const x = Math.round((y === 'van' ? 46 : 39) + 4 * SG.randn(r0));
      data.push({ id: i + 1, x, y });
    }
    let step = 0, seed = 1, split = null, model = null, pred = null;
    const CODE = [
      'task = as_task_classif(df, target = "Class")',
      'learner = lrn("classif.rpart", predict_type = "prob"); learner$model  # NULL',
      'splits = partition(task, ratio = 0.67)',
      'learner$train(task, row_ids = splits$train)',
      'prediction = learner$predict(task, row_ids = splits$test)',
      'prediction$score(msr("classif.ce"))'
    ];
    const codeBox = SG.h('pre', { style: preStyle });
    function doSplit() {
      const r = SG.rng(seed * 97 + 5), train = new Set();
      ['van', 'saab'].forEach(c => {                      // toy split kept balanced per class
        const ids = data.filter(d => d.y === c).map(d => d.id);
        for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
        ids.slice(0, 4).forEach(id => train.add(id));
      });
      split = { train, test: data.filter(d => !train.has(d.id)).map(d => d.id) };
    }
    function compute() {
      split = step >= 2 ? (doSplit(), split) : null;
      model = step >= 3 ? stump(data.filter(d => split.train.has(d.id))) : null;
      pred = step >= 4 ? split.test.map(id => { const d = data[id - 1]; const p = d.x < model.s ? model.pL : model.pR; return { id, truth: d.y, p, resp: p > 0.5 ? 'van' : 'saab' }; }) : null;
    }
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520;
      const mk = arrowMarker(SG, s, 'var(--accent)');
      const c1 = W * 0.35, c2a = W * 0.38, c2b = W * 0.62, c3 = W * 0.65;
      const top = 34, rh = (H - top - 30) / 12;
      // Task table
      s.appendChild(T(SG, { x: 4, y: 14, 'font-weight': 700 }, narrow ? 'Task' : 'Task (12 rows)'));
      const hx = [6, c1 * 0.38, c1 * 0.7];
      ['id', narrow ? 'ELONG' : 'ELONGAT.', 'Class'].forEach((t, i) => s.appendChild(T(SG, { x: hx[i], y: top - 6, fill: 'var(--muted)' }, t)));
      data.forEach((d, i) => {
        const y = top + i * rh;
        const role = split ? (split.train.has(d.id) ? 1 : 2) : 0;
        s.appendChild(SG.svg('rect', { x: 2, y, width: c1 - 4, height: rh - 2, rx: 3, fill: role ? SG.color(role) : 'var(--panel)', 'fill-opacity': role ? 0.28 : 1, stroke: 'var(--grid)' }));
        [d.id, d.x, d.y].forEach((t, k) => s.appendChild(T(SG, { x: hx[k], y: y + rh * 0.68 }, String(t))));
      });
      if (split) {
        s.appendChild(SG.svg('rect', { x: 4, y: H - 20, width: 12, height: 12, fill: SG.color(1), 'fill-opacity': 0.5 }));
        s.appendChild(T(SG, { x: 20, y: H - 10 }, 'train'));
        s.appendChild(SG.svg('rect', { x: 62, y: H - 20, width: 12, height: 12, fill: SG.color(2), 'fill-opacity': 0.5 }));
        s.appendChild(T(SG, { x: 78, y: H - 10 }, 'test'));
      }
      // Learner box
      if (step >= 1) {
        const bx = c2a, bw = c2b - c2a, by = H * 0.25, bh = H * 0.45;
        s.appendChild(SG.svg('rect', { x: bx, y: by, width: bw, height: bh, rx: 8, fill: 'var(--panel)', stroke: model ? 'var(--good)' : 'var(--muted)', 'stroke-width': 2 }));
        s.appendChild(T(SG, { x: bx + bw / 2, y: by - 6, 'text-anchor': 'middle', 'font-weight': 700 }, narrow ? 'rpart' : 'classif.rpart'));
        s.appendChild(T(SG, { x: bx + 6, y: by + 18, fill: 'var(--muted)' }, '$model:'));
        const lines = model ? [`x<${SG.fmt(model.s, 1)}:`, `saab? p.van=${SG.fmt(model.pL, 2)}`, `x≥${SG.fmt(model.s, 1)}:`, `p.van=${SG.fmt(model.pR, 2)}`] : ['NULL', '(untrained)'];
        if (model && !narrow) { lines[1] = `→ ${model.pL > 0.5 ? 'van' : 'saab'}  p.van=${SG.fmt(model.pL, 2)}`; lines[3] = `→ ${model.pR > 0.5 ? 'van' : 'saab'}  p.van=${SG.fmt(model.pR, 2)}`; }
        if (model && narrow) { lines[1] = `p.van ${SG.fmt(model.pL, 2)}`; lines[3] = `p.van ${SG.fmt(model.pR, 2)}`; }
        lines.forEach((t, i) => s.appendChild(T(SG, { x: bx + 6, y: by + 38 + i * 18, 'font-family': 'monospace', fill: model ? 'var(--ink)' : 'var(--bad)' }, t)));
        if (model) s.appendChild(SG.svg('line', { x1: c1, y1: by + bh / 2, x2: bx - 2, y2: by + bh / 2, stroke: 'var(--accent)', 'stroke-width': 2, 'marker-end': mk }));
        if (model) s.appendChild(T(SG, { x: (c1 + bx) / 2, y: by + bh / 2 - 6, 'text-anchor': 'middle', fill: 'var(--accent)' }, narrow ? '' : 'train'));
      }
      // Prediction table
      if (pred) {
        const bx = c2b;
        s.appendChild(SG.svg('line', { x1: bx + 2, y1: H * 0.47, x2: c3 + 4, y2: H * 0.47, stroke: 'var(--accent)', 'stroke-width': 2, 'marker-end': mk }));
        s.appendChild(T(SG, { x: c3 + 6, y: 14, 'font-weight': 700 }, 'Prediction'));
        const w3 = W - c3 - 6, px = [c3 + 6, c3 + w3 * 0.2, c3 + w3 * 0.5, c3 + w3 * 0.8];
        (narrow ? ['id', 'truth', 'resp', 'p.van'] : ['row_ids', 'truth', 'response', 'prob.van']).forEach((t, i) => s.appendChild(T(SG, { x: px[i], y: top - 6, fill: 'var(--muted)' }, t)));
        pred.forEach((p, i) => {
          const y = top + 4 + i * rh * 1.4;
          const wrong = p.resp !== p.truth;
          s.appendChild(SG.svg('rect', { x: c3 + 2, y, width: w3, height: rh * 1.3, rx: 3, fill: wrong ? 'var(--bad)' : 'var(--good)', 'fill-opacity': 0.18 }));
          [p.id, p.truth, p.resp, SG.fmt(p.p, 2)].forEach((t, k) => s.appendChild(T(SG, { x: px[k], y: y + rh * 0.85 }, String(t))));
        });
        if (step >= 5) {
          const err = pred.filter(p => p.resp !== p.truth).length;
          s.appendChild(T(SG, { x: c3 + 6, y: top + 4 + 4 * rh * 1.4 + 24, 'font-weight': 700 }, `classif.ce = ${err}/${pred.length} = ${SG.fmt(err / pred.length)}`));
          s.appendChild(T(SG, { x: c3 + 6, y: top + 4 + 4 * rh * 1.4 + 44, fill: 'var(--muted)' }, narrow ? 'test rows only' : 'scored on unseen test rows'));
        }
      }
    }, { height: 380, label: 'train and predict animation' });
    function renderCode() {
      codeBox.innerHTML = CODE.map((c, i) => `<span style="${i === step ? 'background:var(--accent);color:var(--bg);' : i > step ? 'opacity:.4;' : ''}">${SG.esc(c)}</span>`).join('\n');
    }
    const go = d => { step = Math.max(0, Math.min(5, step + d)); compute(); f.redraw(); renderCode(); };
    el.appendChild(codeBox);
    el.appendChild(SG.controls(
      SG.button('◀ Back', () => go(-1), { kind: 'ghost' }),
      SG.button('Next step ▶', () => go(1), { kind: 'primary' }),
      SG.button('New partition (seed)', () => { seed++; compute(); f.redraw(); }),
      SG.button('Reset', () => { step = 0; seed = 1; compute(); f.redraw(); renderCode(); }, { kind: 'ghost' })
    ));
    compute(); renderCode();
    return () => f.destroy();
  }

  /* =========================================================================
     VIZ 3 — code builder (simulated R session with dependency checks)
     ========================================================================= */
  const BLINES = [
    { id: 'task', src: 'task = tsk("sonar")', needs: [], def: 'task', stage: 0 },
    { id: 'lrn', src: 'learner = lrn("classif.rpart", predict_type = "prob")', needs: [], def: 'learner', stage: 1 },
    { id: 'hp', src: 'learner$param_set$values$cp = 0.05', needs: ['learner'], stage: 1 },
    { id: 'split', src: 'splits = partition(task, ratio = 0.8)', needs: ['task'], def: 'splits', stage: 2 },
    { id: 'train', src: 'learner$train(task, row_ids = splits$train)', needs: ['learner', 'task', 'splits'], stage: 3 },
    { id: 'pred', src: 'prediction = learner$predict(task, row_ids = splits$test)', needs: ['learner', 'task', 'splits'], def: 'prediction', stage: 4 },
    { id: 'score', src: 'prediction$score(msr("classif.ce"))', needs: ['prediction'], stage: 5 }
  ];
  const STAGES = ['tsk', 'lrn', 'partition', '$train', '$predict', '$score'];
  function mountBuilder(el, SG) {
    let pool = [], built = [], status = STAGES.map(() => 0), shuf = 1;
    const shuffle = () => { const r = SG.rng(shuf * 31 + 2); pool = BLINES.map(b => b.id); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } built = []; status = STAGES.map(() => 0); };
    const f = SG.fig(el, (s, W, H) => {
      const n = STAGES.length, gap = 6, bw = (W - gap * (n + 1)) / n;
      STAGES.forEach((t, i) => {
        const x = gap + i * (bw + gap);
        s.appendChild(SG.svg('rect', { x, y: 8, width: bw, height: H - 16, rx: 6, fill: status[i] === 1 ? 'var(--good)' : status[i] === -1 ? 'var(--bad)' : 'var(--panel)', 'fill-opacity': status[i] ? 0.35 : 1, stroke: 'var(--grid)' }));
        s.appendChild(T(SG, { x: x + bw / 2, y: H / 2 + 4, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': W < 520 ? 11 : 13 }, t));
      });
    }, { height: 56, label: 'pipeline stages' });
    const poolBox = SG.h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0' } });
    const builtBox = SG.h('ol', { style: { minHeight: '40px', border: '1px dashed var(--grid)', borderRadius: '6px', padding: '6px 6px 6px 30px', margin: '6px 0', fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '13px' } });
    const out = SG.h('pre', { style: preStyle }, '# click the lines in the order you would run them, then "Run / check"');
    const chip = (b, onClick) => SG.h('button', { type: 'button', onclick: onClick, style: { fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '12.5px', padding: '4px 8px', border: '1px solid var(--grid)', borderRadius: '6px', background: 'var(--panel)', color: 'var(--ink)', cursor: 'pointer', textAlign: 'left' } }, b.src);
    function render() {
      poolBox.innerHTML = ''; builtBox.innerHTML = '';
      pool.forEach(id => { const b = BLINES.find(x => x.id === id); poolBox.appendChild(chip(b, () => { pool = pool.filter(p => p !== id); built.push(id); render(); })); });
      if (!pool.length) poolBox.appendChild(SG.h('span', { style: { color: 'var(--muted)' } }, 'all lines placed — run it!'));
      built.forEach(id => { const b = BLINES.find(x => x.id === id); const li = SG.h('li', { style: { cursor: 'pointer', margin: '2px 0' }, title: 'click to remove' }, b.src); li.addEventListener('click', () => { built = built.filter(p => p !== id); pool.push(id); render(); }); builtBox.appendChild(li); });
      f.redraw();
    }
    function run() {
      status = STAGES.map(() => 0);
      const env = new Set(); let trained = false, hpSet = false, stale = false; const log = [];
      if (built.length < BLINES.length) { out.textContent = `# Place all ${BLINES.length} lines first (${BLINES.length - built.length} left).`; f.redraw(); return; }
      for (const id of built) {
        const b = BLINES.find(x => x.id === id);
        log.push('> ' + b.src);
        const miss = b.needs.find(n => !env.has(n));
        if (miss) { log.push(`Error: object '${miss}' not found`); status[b.stage] = -1; out.textContent = log.join('\n') + '\n# Fix: create ' + miss + ' before this line.'; f.redraw(); return; }
        if (id === 'pred' && !trained) { log.push("Error: Cannot predict, Learner 'classif.rpart' has not been trained yet"); status[4] = -1; out.textContent = log.join('\n'); f.redraw(); return; }
        if (id === 'hp') { hpSet = true; if (trained) stale = true; }
        if (id === 'train') { trained = true; log.push('# $model filled (rpart tree, cp = ' + (hpSet ? '0.05' : '0.01 default') + ')'); }
        if (id === 'split') log.push('# list(train = 166 row ids, test = 42 row ids)');
        if (id === 'score') log.push('classif.ce\n 0.2142857');
        if (b.def) env.add(b.def);
        status[b.stage] = 1;
      }
      if (stale) log.push('\n# Runs without error, BUT cp was changed AFTER $train(): the stored model still uses the old setting.\n# Changes to the learner require re-training. Move the $param_set line before $train().');
      else log.push('\n# Correct! Valid workflow. (tsk() and lrn() lines are independent - either may come first.)');
      out.textContent = log.join('\n'); f.redraw();
    }
    el.appendChild(SG.h('div', { style: { fontSize: '13px', color: 'var(--muted)' } }, 'Available lines:'));
    el.appendChild(poolBox);
    el.appendChild(SG.h('div', { style: { fontSize: '13px', color: 'var(--muted)' } }, 'Your script (click a line to send it back):'));
    el.appendChild(builtBox);
    el.appendChild(SG.controls(SG.button('Run / check', run, { kind: 'primary' }), SG.button('Shuffle & reset', () => { shuf++; shuffle(); out.textContent = '# new shuffle'; render(); }, { kind: 'ghost' })));
    el.appendChild(out);
    shuffle(); render();
    return () => f.destroy();
  }

  /* =========================================================================
     VIZ 4 — prediction threshold widget ($set_threshold)
     ========================================================================= */
  function mountThreshold(el, SG) {
    const r = SG.rng(11), pts = [];
    for (let i = 0; i < 24; i++) {
      const truth = i < 9 ? 'pos' : 'neg';
      let p = (truth === 'pos' ? 0.66 : 0.3) + 0.2 * SG.randn(r);
      p = Math.round(Math.min(0.98, Math.max(0.02, p)) * 100) / 100;
      pts.push({ id: i + 1, truth, p, j: r() });
    }
    let t = 0.5;
    const codeLine = SG.h('pre', { style: preStyle });
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = 50, R = W - 16;
      const x = SG.scale([0, 1], [L, R]);
      const laneY = { pos: 40, neg: 110 };
      s.appendChild(T(SG, { x: 4, y: laneY.pos + 4, fill: 'var(--muted)' }, narrow ? 'pos' : 'truth pos'));
      s.appendChild(T(SG, { x: 4, y: laneY.neg + 4, fill: 'var(--muted)' }, narrow ? 'neg' : 'truth neg'));
      s.appendChild(SG.svg('line', { x1: L, x2: R, y1: 150, y2: 150, stroke: 'var(--grid)' }));
      [0, 0.25, 0.5, 0.75, 1].forEach(v => { if (narrow && (v === 0.25 || v === 0.75)) return; s.appendChild(T(SG, { x: x(v), y: 166, 'text-anchor': 'middle', fill: 'var(--muted)' }, String(v))); });
      s.appendChild(T(SG, { x: (L + R) / 2, y: 182, 'text-anchor': 'middle', fill: 'var(--muted)' }, 'prob.pos'));
      s.appendChild(SG.svg('rect', { x: x(t), y: 14, width: R - x(t), height: 136, fill: SG.color(1), 'fill-opacity': 0.08 }));
      s.appendChild(SG.svg('line', { x1: x(t), x2: x(t), y1: 10, y2: 152, stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      s.appendChild(T(SG, { x: x(t) + 4, y: 12, fill: 'var(--accent)' }, 't = ' + SG.fmt(t, 2)));
      let tp = 0, fp = 0, fn = 0, tn = 0;
      pts.forEach(p => {
        const resp = p.p > t ? 'pos' : 'neg', wrong = resp !== p.truth;
        if (resp === 'pos' && p.truth === 'pos') tp++; else if (resp === 'pos') fp++; else if (p.truth === 'pos') fn++; else tn++;
        s.appendChild(SG.svg('circle', { cx: x(p.p), cy: laneY[p.truth] + (p.j - 0.5) * 34, r: 6, fill: resp === 'pos' ? SG.color(1) : SG.color(2), stroke: wrong ? 'var(--bad)' : 'var(--bg)', 'stroke-width': wrong ? 3 : 1 }));
      });
      // confusion matrix (mlr3 layout: rows = response, cols = truth)
      const cx0 = L, cy0 = 210, cw = narrow ? 52 : 70, ch = 34;
      s.appendChild(T(SG, { x: cx0 + cw * 1.5 + 30, y: cy0 - 8, 'text-anchor': 'middle', 'font-weight': 700 }, 'truth'));
      s.appendChild(T(SG, { x: 4, y: cy0 + ch * 1.6, 'font-weight': 700 }, narrow ? 'resp' : 'response'));
      ['pos', 'neg'].forEach((lab, j) => s.appendChild(T(SG, { x: cx0 + 30 + cw * (j + 0.5), y: cy0 + 8, 'text-anchor': 'middle', fill: 'var(--muted)' }, lab)));
      const cells = [[tp, fp], [fn, tn]];
      ['pos', 'neg'].forEach((lab, i) => {
        s.appendChild(T(SG, { x: cx0 + 24, y: cy0 + 16 + ch * (i + 0.5) + 5, 'text-anchor': 'end', fill: 'var(--muted)' }, lab));
        [0, 1].forEach(j => {
          const ok = i === j;
          s.appendChild(SG.svg('rect', { x: cx0 + 30 + cw * j, y: cy0 + 16 + ch * i, width: cw - 2, height: ch - 2, fill: ok ? 'var(--good)' : 'var(--bad)', 'fill-opacity': 0.25, stroke: 'var(--grid)' }));
          s.appendChild(T(SG, { x: cx0 + 30 + cw * (j + 0.5), y: cy0 + 16 + ch * (i + 0.5) + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700 }, String(cells[i][j])));
        });
      });
      const n = pts.length, mx = cx0 + 30 + cw * 2 + (narrow ? 14 : 30);
      const rows = [`classif.ce  = ${fp + fn}/${n} = ${SG.fmt((fp + fn) / n)}`, `classif.acc = ${SG.fmt((tp + tn) / n)}`, `TPR = ${tp}/${tp + fn} = ${SG.fmt(tp / (tp + fn), 2)}`, `FPR = ${fp}/${fp + tn} = ${SG.fmt(fp / (fp + tn), 2)}`];
      rows.forEach((txt, i) => s.appendChild(T(SG, { x: mx, y: cy0 + 22 + i * 20, 'font-family': 'monospace', 'font-size': narrow ? 11 : 13 }, txt)));
      codeLine.textContent = `prediction$set_threshold(${SG.fmt(t, 2)})   # response = "pos" if prob.pos > ${SG.fmt(t, 2)}\nprediction$confusion\nprediction$score(msrs(c("classif.ce", "classif.tpr", "classif.fpr")))`;
    }, { height: 300, label: 'threshold widget' });
    el.appendChild(SG.controls(SG.slider({ label: 'threshold t', min: 0.05, max: 0.95, step: 0.01, value: 0.5, format: v => v.toFixed(2), onInput: v => { t = v; f.redraw(); } })));
    el.appendChild(codeLine);
    return () => f.destroy();
  }

  /* =========================================================================
     VIZ 5 — reference semantics (l2 = l1 shares, l1$clone() copies)
     ========================================================================= */
  function mountReference(el, SG) {
    let objs, vars, log, next;
    const reset = () => { objs = [{ id: 'A', k: 7, trained: false }]; vars = { l1: 'A' }; log = ['l1 = lrn("classif.kknn")   # k = 7']; next = 66; };
    reset();
    const logBox = SG.h('pre', { style: preStyle });
    const cap = SG.h('div', { style: { fontSize: '13px', color: 'var(--muted)', margin: '4px 0' } });
    const f = SG.fig(el, (s, W, H) => {
      const mk = arrowMarker(SG, s, 'var(--accent)');
      const names = ['l1', 'l2', 'l3'];
      const tagX = 10, tagW = 44, objX = W * (W < 520 ? 0.36 : 0.42), objW = Math.min(230, W - objX - 10);
      const ty = i => 40 + i * 80;
      const oy = {}; objs.forEach((o, i) => { oy[o.id] = 30 + i * 90; });
      objs.forEach(o => {
        const y = oy[o.id];
        s.appendChild(SG.svg('rect', { x: objX, y, width: objW, height: 70, rx: 8, fill: 'var(--panel)', stroke: o.trained ? 'var(--good)' : 'var(--grid)', 'stroke-width': 2 }));
        s.appendChild(T(SG, { x: objX + 8, y: y + 18, 'font-weight': 700 }, (W < 520 ? 'KKNN' : 'LearnerClassifKKNN') + ' <' + o.id + '>'));
        s.appendChild(T(SG, { x: objX + 8, y: y + 38, 'font-family': 'monospace' }, 'k = ' + o.k));
        s.appendChild(T(SG, { x: objX + 8, y: y + 58, 'font-family': 'monospace', fill: o.trained ? 'var(--good)' : 'var(--muted)' }, '$model: ' + (o.trained ? 'trained' : 'NULL')));
      });
      names.forEach((n, i) => {
        if (!vars[n]) return;
        const y = ty(i);
        s.appendChild(SG.svg('rect', { x: tagX, y: y - 14, width: tagW, height: 26, rx: 13, fill: SG.color(i + 1), 'fill-opacity': 0.3, stroke: SG.color(i + 1) }));
        s.appendChild(T(SG, { x: tagX + tagW / 2, y: y + 4, 'text-anchor': 'middle', 'font-weight': 700, 'font-family': 'monospace' }, n));
        s.appendChild(SG.svg('line', { x1: tagX + tagW, y1: y, x2: objX - 3, y2: oy[vars[n]] + 35 + (i - 1) * 8, stroke: SG.color(i + 1), 'stroke-width': 2, 'marker-end': mk }));
      });
      const shared = vars.l2 && vars.l2 === vars.l1;
      s.appendChild(T(SG, { x: 10, y: H - 10, fill: shared ? 'var(--bad)' : 'var(--muted)' }, shared ? 'l1 and l2 point to the SAME object' : 'each name → its own object'));
    }, { height: 300, label: 'reference semantics boxes and arrows' });
    function render() {
      logBox.textContent = log.join('\n');
      const lens = SG.lens();
      cap.innerHTML = lens === 'food' ? '<b>Kitchen:</b> <code>l2 = l1</code> = two cooks reading the <em>same</em> recipe card pinned at the pass; <code>$clone(deep = TRUE)</code> = a photocopy that can be scribbled on independently.'
        : lens === 'football' ? '<b>NFL:</b> <code>l2 = l1</code> = two coaches sharing <em>one</em> playbook binder (one edits, both see it); <code>$clone(deep = TRUE)</code> = photocopying the playbook.'
          : lens === 'moto' ? '<b>Garage:</b> <code>l2 = l1</code> = two mechanics sharing <em>one</em> toolbox (one takes a socket out, it is gone for both); <code>$clone(deep = TRUE)</code> = buying a second, fully stocked toolbox.'
          : '<code>=</code> copies the <em>reference</em> (pointer) to an R6 object; <code>$clone(deep = TRUE)</code> creates a new, independent object.';
      f.redraw();
    }
    const o = id => objs.find(x => x.id === id);
    const act = (needs, fn) => () => { if (needs && !vars[needs]) { log.push(`Error: object '${needs}' not found`); render(); return; } fn(); render(); };
    const setK = (v, k) => act(v, () => { o(vars[v]).k = k; log.push(`${v}$param_set$values$k = ${k}`); log.push(`#  l1 k=${o(vars.l1).k}` + (vars.l2 ? `, l2 k=${o(vars.l2).k}` : '') + (vars.l3 ? `, l3 k=${o(vars.l3).k}` : '')); });
    el.appendChild(cap);
    el.appendChild(SG.controls(
      SG.button('l2 = l1', act(null, () => { vars.l2 = vars.l1; log.push('l2 = l1                    # no copy! same object'); })),
      SG.button('l3 = l1$clone(deep = TRUE)', act(null, () => { if (objs.length >= 2 && vars.l3) { log.push('# l3 already cloned'); return; } const c = { id: String.fromCharCode(next++), k: o(vars.l1).k, trained: o(vars.l1).trained }; objs.push(c); vars.l3 = c.id; log.push('l3 = l1$clone(deep = TRUE) # independent copy'); })),
      SG.button('l1$…$k = 3', setK('l1', 3)),
      SG.button('l2$…$k = 9', setK('l2', 9)),
      SG.button('l3$…$k = 11', setK('l3', 11)),
      SG.button('l1$train(task)', act(null, () => { o(vars.l1).trained = true; log.push('l1$train(task)             # modifies the object in place, returns invisibly'); })),
      SG.button('Reset', () => { reset(); render(); }, { kind: 'ghost' })
    ));
    el.appendChild(logBox);
    render();
    const un = SG.onLens(render);
    return () => { un(); f.destroy(); };
  }

  /* =========================================================================
     VIZ 6 — confusion matrix explorer for the lecture's vehicle example
     ========================================================================= */
  function mountConfusion(el, SG) {
    const cls = ['bus', 'opel', 'saab', 'van'];
    const M = [[206, 3, 1, 8], [11, 166, 23, 12], [23, 112, 62, 20], [0, 3, 6, 190]]; // rows truth, cols response (lecture slide 30)
    let hi = null;
    const info = SG.h('div', { style: { fontSize: '13.5px', margin: '6px 0', color: 'var(--ink)' } });
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 50 : 70, top = 40;
      const cw = Math.min(90, (W - L - 10) / 4), ch = Math.min(52, (H - top - 20) / 4);
      const max = 206;
      s.appendChild(T(SG, { x: L + cw * 2, y: 14, 'text-anchor': 'middle', 'font-weight': 700 }, 'response (predicted)'));
      s.appendChild(T(SG, { x: 2, y: top - 6, 'font-weight': 700 }, 'truth'));
      cls.forEach((c, j) => s.appendChild(T(SG, { x: L + cw * (j + 0.5), y: top - 6, 'text-anchor': 'middle', fill: 'var(--muted)' }, c)));
      cls.forEach((c, i) => {
        s.appendChild(T(SG, { x: L - 6, y: top + ch * (i + 0.5) + 4, 'text-anchor': 'end', fill: 'var(--muted)' }, c));
        cls.forEach((_, j) => {
          const v = M[i][j], diag = i === j, on = hi && hi[0] === i && hi[1] === j;
          const g = SG.svg('g', { style: 'cursor:pointer' });
          g.appendChild(SG.svg('rect', { x: L + cw * j, y: top + ch * i, width: cw - 3, height: ch - 3, rx: 4, fill: diag ? 'var(--good)' : 'var(--bad)', 'fill-opacity': 0.08 + 0.75 * Math.sqrt(v / max), stroke: on ? 'var(--accent)' : 'var(--grid)', 'stroke-width': on ? 3 : 1 }));
          g.appendChild(T(SG, { x: L + cw * (j + 0.5), y: top + ch * (i + 0.5) + 4, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700 }, String(v)));
          g.addEventListener('click', () => { hi = [i, j]; f.redraw(); explain(); });
          s.appendChild(g);
        });
      });
    }, { height: 260, label: 'vehicle confusion matrix' });
    function explain() {
      const total = 846, corr = 206 + 166 + 62 + 190;
      let t = `Correct = diagonal = 206+166+62+190 = <b>${corr}</b>; classif.acc = ${corr}/${total} ≈ <b>0.74</b>; classif.ce = ${total - corr}/${total} ≈ <b>0.26</b> (matches the slide).`;
      if (hi) {
        const [i, j] = hi, rowSum = M[i].reduce((a, b) => a + b, 0);
        t = `<b>${M[i][j]}</b> vehicles that truly are <b>${cls[i]}</b> were predicted as <b>${cls[j]}</b> (${SG.fmt(100 * M[i][j] / rowSum, 1)} % of the ${rowSum} true ${cls[i]}s). ` + (i === j ? 'Diagonal → correct.' : 'Off-diagonal → error.') + '<br>' + t;
      }
      info.innerHTML = t + '<br><span style="color:var(--muted)">Pattern to notice: saab is mostly predicted as opel (112 of 217) — both are similar-looking sedans.</span>';
    }
    el.appendChild(info); explain();
    return () => f.destroy();
  }

  /* =========================================================================
     v3 helpers — scene kit (with plain fallback), lens words, D3 guards
     ========================================================================= */
  const PLAIN_WORDS = { item: 'observation', items: 'observations', learner: 'learner', judge: 'judge', good: 'positive', bad: 'negative', container: 'group', measure: 'metric', target: 'target', feature: 'feature' };
  function words(SG) {
    if (!SG.scene || !SG.scene.words) return PLAIN_WORDS;
    try { return Object.assign({}, PLAIN_WORDS, SG.scene.words(SG.scene.world())); } catch (e) { return PLAIN_WORDS; }
  }
  // SG.scene.role with a neutral-glyph fallback when the scene kit is missing or throws
  function role(SG, parent, r, o) {
    if (SG.scene && SG.scene.role) {
      try { const g = SG.scene.role(parent, r, o); if (g) return g; } catch (e) { console.warn('[mlr3] scene role failed', r, e); }
    }
    const s = o.size || 30;
    const col = o.cls ? SG.color(o.cls) : ({ good: 'var(--good)', bad: 'var(--bad)', highlight: 'var(--accent)' }[o.state] || 'var(--muted)');
    const g = SG.svg('g', { transform: `translate(${o.x},${o.y})` });
    if (r === 'background') g.appendChild(SG.svg('rect', { x: 0, y: 0, width: o.w || 300, height: o.h || 40, fill: 'var(--panel)', stroke: 'var(--grid)' }));   // (x,y) = top-left, like SG.scene
    else if (r === 'container' && o.w && o.h) g.appendChild(SG.svg('rect', { x: -o.w / 2, y: -o.h / 2, width: o.w, height: o.h, rx: 10, fill: 'var(--panel)', stroke: col, 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
    else if (r === 'container') g.appendChild(SG.svg('rect', { x: -s * 0.75, y: -s / 2, width: s * 1.5, height: s, rx: 6, fill: 'var(--panel)', stroke: col, 'stroke-width': 2 }));
    else if (r === 'item') g.appendChild(SG.svg('circle', { r: s / 2.6, fill: col, 'fill-opacity': 0.85, stroke: 'var(--bg)' }));
    else if (r === 'measure') g.appendChild(SG.svg('rect', { x: -s / 3, y: -s / 2.2, width: s / 1.5, height: s / 1.1, rx: 4, fill: 'var(--panel)', stroke: col, 'stroke-width': 2 }));
    else g.appendChild(SG.svg('circle', { r: s / 2.2, fill: 'var(--panel)', stroke: col, 'stroke-width': 2.5 }));
    parent.appendChild(g);
    return g;
  }
  const onWorld = (SG, cb) => (SG.scene && SG.scene.onWorld ? SG.scene.onWorld(cb) : SG.onLens(cb));
  const D3 = () => (typeof window !== 'undefined' && window.d3 && window.d3.scaleLinear ? window.d3 : null);
  const lin = (SG, dom, ran) => { const d3 = D3(); return d3 ? d3.scaleLinear().domain(dom).range(ran) : SG.scale(dom, ran); };
  function xAxis(SG, s, x, y, ticks, fmtF) {
    const d3 = D3();
    if (d3 && x.ticks) {
      const g = SG.svg('g', { transform: `translate(0,${y})` }); s.appendChild(g);
      d3.select(g).call(d3.axisBottom(x).tickValues(ticks).tickFormat(fmtF).tickSizeOuter(0));
      g.setAttribute('font-size', 12); g.setAttribute('color', 'var(--muted)');
      return;
    }
    const r = [x(ticks[0]), x(ticks[ticks.length - 1])];
    s.appendChild(SG.svg('line', { x1: r[0], x2: r[1], y1: y, y2: y, stroke: 'var(--muted)' }));
    ticks.forEach(v => {
      s.appendChild(SG.svg('line', { x1: x(v), x2: x(v), y1: y, y2: y + 5, stroke: 'var(--muted)' }));
      s.appendChild(T(SG, { x: x(v), y: y + 18, 'text-anchor': 'middle', fill: 'var(--muted)' }, fmtF(v)));
    });
  }
  const LENS_TAG = { food: 'Kitchen: ', football: 'NFL: ', moto: 'Garage: ' };
  const lensLine = (SG, o) => { const l = SG.lens(); return o && o[l] ? '<b>' + LENS_TAG[l] + '</b>' + o[l] : ''; };

  /* shared binary prediction (positive class "pos") used by the histogram + measures charts */
  function binaryProbs(SG) {
    const r = SG.rng(2024), pts = [];
    for (let i = 0; i < 200; i++) {
      const truth = i < 80 ? 'pos' : 'neg';
      const lin1 = (truth === 'pos' ? 1.1 : -1.1) + 1.3 * SG.randn(r);
      pts.push({ truth, p: Math.round(1000 / (1 + Math.exp(-lin1))) / 1000 });
    }
    return pts;
  }
  function confusionAt(pts, t) {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    pts.forEach(q => { const pos = q.p > t; if (pos && q.truth === 'pos') tp++; else if (pos) fp++; else if (q.truth === 'pos') fn++; else tn++; });
    return { tp, fp, fn, tn, n: pts.length };
  }

  /* =========================================================================
     VIZ 7 (D3) — learner object lifecycle timeline
     ========================================================================= */
  const LIFE = [
    { short: 'lrn()', code: 'l = lrn("classif.rpart")', hp: 'defaults', pt: 'response', model: 'NULL', pred: '—',
      note: 'The learner exists before any data is seen: hyperparameters at their defaults, <code>$model</code> is <code>NULL</code>.',
      lens: { moto: 'tuner hired, laptop open, no map saved yet.', food: 'chef hired, notebook still blank.', football: 'coordinator signed, no game plan installed.' } },
    { short: 'set cp', code: 'l$param_set$values$cp = 0.05', hp: 'cp = 0.05', pt: 'response', model: 'NULL', pred: '—',
      note: 'Setting a hyperparameter changes the learner object <b>in place</b>; still no model.',
      lens: { moto: 'the ECU target settings are dialled in before the dyno.', food: 'oven knob set before practice.', football: 'scheme setting chosen before camp.' } },
    { short: '$train', code: 'l$train(task, row_ids = splits$train)', hp: 'cp = 0.05', pt: 'response', model: 'tree (fit)', pred: '—',
      note: '<code>$train()</code> fills <code>l$model</code> in place (returns the learner invisibly) — learned on the TRAIN rows only.',
      lens: { moto: 'dyno sessions done — the ECU map is saved.', food: 'practice done — notebook filled.', football: 'camp done — game plan installed.' } },
    { short: '$predict', code: 'p = l$predict(task, row_ids = splits$test)', hp: 'cp = 0.05', pt: 'response', model: 'tree (fit)', pred: 'p: response',
      note: '<code>$predict()</code> returns a NEW <code>Prediction</code> object <code>p</code> (truth + response). The model is unchanged.',
      lens: { moto: 'race day: the saved map runs on a new track.', food: 'service: dishes for the blind tasting.', football: 'game day: calls against the scrimmage tape.' } },
    { short: 'prob', code: 'l$predict_type = "prob"', hp: 'cp = 0.05', pt: 'prob', model: 'old fit: re-train!', pred: 'p: response',
      note: 'Changing the learner after training: the lecture says <b>re-train</b>. Note <code>p</code> is a separate object — it keeps its old columns.',
      lens: { moto: 'switched the dash to show confidence — book another dyno run.', food: 'new serving style — practise again.', football: 'new call-sheet format — re-install the plan.' } },
    { short: '$train', code: 'l$train(task, row_ids = splits$train)', hp: 'cp = 0.05', pt: 'prob', model: 'tree (re-fit)', pred: 'p: response',
      note: 'Re-training overwrites <code>l$model</code> with a fit that matches the current settings.',
      lens: { moto: 'fresh dyno run, map overwritten.', food: 'second practice round, notebook rewritten.', football: 'second camp, plan re-installed.' } },
    { short: '$predict', code: 'p2 = l$predict(task, row_ids = splits$test)', hp: 'cp = 0.05', pt: 'prob', model: 'tree (re-fit)', pred: 'p2: + prob.*',
      note: '<code>p2</code> now carries <code>prob.&lt;class&gt;</code> columns, ready for <code>$set_threshold()</code> and AUC.',
      lens: { moto: 'race day again — lap sheet now shows the mechanic\'s confidence.', food: 'dishes served with the chef\'s confidence.', football: 'calls come with percentages.' } }
  ];
  function mountLifecycle(el, SG) {
    let cur = 0, timer = null;
    const lanes = [{ key: 'hp', lab: '$param_set', c: 1 }, { key: 'pt', lab: '$predict_type', c: 3 }, { key: 'model', lab: '$model', c: 2 }, { key: 'pred', lab: 'Prediction obj.', c: 4 }];
    const code = SG.h('pre', { style: preStyle });
    const info = SG.h('div', { style: { fontSize: '13.5px', margin: '4px 0', color: 'var(--ink)' } });
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 92 : 124, R = W - 10, top = 34, lh = (H - top - 12) / lanes.length;
      const x = lin(SG, [0, LIFE.length], [L, R]), sw = (R - L) / LIFE.length;
      const d3 = D3();
      LIFE.forEach((st, i) => {
        s.appendChild(SG.svg('rect', { x: x(i) + 1, y: 4, width: sw - 2, height: 20, rx: 4, fill: i === cur ? 'var(--accent)' : 'var(--panel)', 'fill-opacity': i === cur ? 0.25 : 1, stroke: 'var(--grid)' }));
        s.appendChild(T(SG, { x: x(i + 0.5), y: 18, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': narrow ? 11 : 12, fill: i <= cur ? 'var(--ink)' : 'var(--muted)' }, narrow ? String(i + 1) : st.short));
      });
      lanes.forEach((ln, li) => {
        const y = top + li * lh, bh = Math.min(30, lh - 10);
        s.appendChild(T(SG, { x: 4, y: y + bh / 2 + 9, 'font-family': 'monospace', 'font-size': narrow ? 11 : 12, fill: 'var(--muted)' }, ln.lab));
        s.appendChild(SG.svg('line', { x1: L, x2: R, y1: y + bh / 2 + 5, y2: y + bh / 2 + 5, stroke: 'var(--grid)', 'stroke-dasharray': '2 4' }));
        let a = 0;
        for (let i = 1; i <= cur + 1; i++) {
          if (i === cur + 1 || LIFE[i][ln.key] !== LIFE[a][ln.key]) {
            const v = LIFE[a][ln.key], empty = v === 'NULL' || v === '—', bad = /re-train/.test(v), fresh = i === cur + 1 && a === cur && cur > 0;
            const w = x(i) - x(a) - 3;
            const rect = SG.svg('rect', { x: x(a) + 1.5, y: y + 5, width: w, height: bh, rx: 5, fill: empty ? 'none' : bad ? 'var(--bad)' : SG.color(ln.c), 'fill-opacity': empty ? 0 : 0.3, stroke: empty ? 'var(--muted)' : bad ? 'var(--bad)' : SG.color(ln.c), 'stroke-width': 1.5, 'stroke-dasharray': empty ? '4 3' : null });
            s.appendChild(rect);
            if (fresh && d3) d3.select(rect).attr('width', 0).transition().duration(450).attr('width', w);
            const lab = narrow && v.length * 6.4 > w ? v.slice(0, Math.max(3, Math.floor(w / 6.6))) : v;
            s.appendChild(T(SG, { x: x(a) + 7, y: y + 5 + bh / 2 + 4, 'font-family': 'monospace', 'font-size': narrow ? 11 : 12, fill: bad ? 'var(--bad)' : 'var(--ink)' }, lab));
            a = i;
          }
        }
      });
      s.appendChild(SG.svg('line', { x1: x(cur + 1), x2: x(cur + 1), y1: 26, y2: H - 4, stroke: 'var(--accent)', 'stroke-width': 2 }));
    }, { height: 230, label: 'learner lifecycle timeline' });
    function render() {
      const st = LIFE[cur];
      code.textContent = LIFE.slice(0, cur + 1).map((x, i) => (i === cur ? x.code + '   # <- now' : x.code)).join('\n');
      info.innerHTML = `<b>Step ${cur + 1}/${LIFE.length}.</b> ${st.note} ${lensLine(SG, st.lens) ? '<br>' + lensLine(SG, st.lens) : ''}`;
      f.redraw();
    }
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const go = d => { cur = Math.max(0, Math.min(LIFE.length - 1, cur + d)); render(); };
    el.appendChild(SG.controls(
      SG.button('◀ Back', () => { stop(); go(-1); }, { kind: 'ghost' }),
      SG.button('Next step ▶', () => { stop(); go(1); SG.sfx && SG.sfx.play('next'); }, { kind: 'primary' }),
      SG.button('Play', () => { stop(); cur = 0; render(); timer = setInterval(() => { if (cur >= LIFE.length - 1) return stop(); go(1); }, 1300); }),
      SG.button('Reset', () => { stop(); cur = 0; render(); }, { kind: 'ghost' })
    ));
    el.appendChild(info); el.appendChild(code);
    render();
    const un = SG.onLens(render);
    return () => { stop(); un(); f.destroy(); };
  }

  /* =========================================================================
     VIZ 8 (D3) — predicted-probability histogram per true class + threshold
     ========================================================================= */
  function mountProbHist(el, SG) {
    const pts = binaryProbs(SG);
    let t = 0.5;
    const out = SG.h('div', { style: { fontSize: '13.5px', margin: '4px 0', color: 'var(--ink)' } });
    const NB = 20;
    function bins(cls) {
      const d3 = D3(), vals = pts.filter(q => q.truth === cls).map(q => q.p);
      if (d3 && d3.bin) return d3.bin().domain([0, 1]).thresholds(d3.range(1, NB).map(i => i / NB))(vals).map(b => ({ x0: b.x0, x1: b.x1, n: b.length }));
      const b = Array.from({ length: NB }, (_, i) => ({ x0: i / NB, x1: (i + 1) / NB, n: 0 }));
      vals.forEach(v => { b[Math.min(NB - 1, Math.floor(v * NB))].n++; });
      return b;
    }
    const B = { pos: bins('pos'), neg: bins('neg') };
    const maxN = Math.max(...B.pos.map(b => b.n), ...B.neg.map(b => b.n));
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 30 : 44, R = W - 12, mid = H / 2 - 4, half = mid - 26;
      const x = lin(SG, [0, 1], [L, R]), y = lin(SG, [0, maxN], [0, half]);
      const w = words(SG);
      s.appendChild(SG.svg('rect', { x: x(t), y: 8, width: R - x(t), height: H - 46, fill: 'var(--accent)', 'fill-opacity': 0.06 }));
      ['pos', 'neg'].forEach(cls => {
        B[cls].forEach(b => {
          const h = y(b.n), predPos = (b.x0 + b.x1) / 2 > t;
          s.appendChild(SG.svg('rect', { x: x(b.x0) + 0.5, width: Math.max(0, x(b.x1) - x(b.x0) - 1), y: cls === 'pos' ? mid - h : mid, height: h, fill: SG.color(cls === 'pos' ? 1 : 2), 'fill-opacity': predPos ? 0.85 : 0.35 }));
        });
      });
      s.appendChild(T(SG, { x: L + 2, y: 20, 'font-weight': 700, fill: SG.color(1) }, narrow ? 'truth = pos ↑' : `truth = pos — 80 ${w.items} ↑`));
      s.appendChild(T(SG, { x: L + 2, y: H - 46, 'font-weight': 700, fill: SG.color(2) }, narrow ? 'truth = neg ↓' : `truth = neg — 120 ${w.items} ↓`));
      xAxis(SG, s, x, mid, narrow ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1], v => String(v));
      s.appendChild(T(SG, { x: (L + R) / 2, y: H - 8, 'text-anchor': 'middle', fill: 'var(--muted)' }, 'predicted prob.pos  →  response = "pos" if prob.pos > t'));
      s.appendChild(SG.svg('line', { x1: x(t), x2: x(t), y1: 6, y2: H - 34, stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      s.appendChild(T(SG, { x: Math.min(x(t) + 4, R - 52), y: 34, fill: 'var(--accent)', 'font-weight': 700 }, 't = ' + SG.fmt(t, 2)));
      const c = confusionAt(pts, t);
      const q = (tx, ty, anchor, lab) => s.appendChild(T(SG, { x: tx, y: ty, 'text-anchor': anchor, 'font-size': 13, 'font-weight': 700 }, lab));
      q(x(t) - 6, mid - half + 30, 'end', 'FN ' + c.fn); q(x(t) + 6, mid - half + 48, 'start', 'TP ' + c.tp);
      q(x(t) - 6, mid + half - 14, 'end', 'TN ' + c.tn); q(x(t) + 6, mid + half - 14, 'start', 'FP ' + c.fp);
    }, { height: 300, label: 'histogram of predicted probabilities per true class with threshold' });
    function render() {
      const c = confusionAt(pts, t), tpr = c.tp / (c.tp + c.fn), fpr = c.fp / (c.fp + c.tn);
      out.innerHTML = `TPR = TP/(TP+FN) = ${c.tp}/${c.tp + c.fn} = <b>${SG.fmt(tpr)}</b> · FPR = FP/(FP+TN) = ${c.fp}/${c.fp + c.tn} = <b>${SG.fmt(fpr)}</b> · ce = ${c.fp + c.fn}/200 = <b>${SG.fmt((c.fp + c.fn) / 200)}</b><br><span style="color:var(--muted)">Each histogram row is one true class. Moving t never changes the bars (the model is fixed) — it only moves the cut, trading FN for FP.</span>`;
      f.redraw();
    }
    el.appendChild(SG.controls(SG.slider({ label: 'threshold t', min: 0.05, max: 0.95, step: 0.01, value: 0.5, format: v => v.toFixed(2), onInput: v => { t = v; render(); } })));
    el.appendChild(out);
    render();
    const un = onWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* =========================================================================
     VIZ 9 (D3) — measures comparison for ONE prediction
     ========================================================================= */
  function measuresAt(c) {
    const tpr = c.tp / (c.tp + c.fn), tnr = c.tn / (c.tn + c.fp), ppv = c.tp + c.fp ? c.tp / (c.tp + c.fp) : NaN;
    const f1 = ppv + tpr > 0 ? 2 * ppv * tpr / (ppv + tpr) : NaN;
    return [
      { key: 'classif.ce', v: (c.fp + c.fn) / c.n, min: true, f: `(FP+FN)/n = (${c.fp}+${c.fn})/${c.n}` },
      { key: 'classif.acc', v: (c.tp + c.tn) / c.n, f: `(TP+TN)/n = (${c.tp}+${c.tn})/${c.n}` },
      { key: 'classif.bacc', v: (tpr + tnr) / 2, f: '(TPR + TNR)/2' },
      { key: 'classif.tpr', v: tpr, f: `TP/(TP+FN) = ${c.tp}/${c.tp + c.fn}` },
      { key: 'classif.tnr', v: tnr, f: `TN/(TN+FP) = ${c.tn}/${c.tn + c.fp}` },
      { key: 'classif.fpr', v: 1 - tnr, min: true, f: `FP/(FP+TN) = ${c.fp}/${c.fp + c.tn}` },
      { key: 'classif.precision', v: ppv, f: `TP/(TP+FP) = ${c.tp}/${c.tp + c.fp}` },
      { key: 'classif.fbeta', v: f1, f: '2·precision·TPR/(precision+TPR)  (β = 1 → F1)' }
    ];
  }
  function mountMeasures(el, SG) {
    const pts = binaryProbs(SG);
    let t = 0.5, sel = 0;
    const ref = measuresAt(confusionAt(pts, 0.5));
    const out = SG.h('div', { style: { fontSize: '13.5px', margin: '4px 0', color: 'var(--ink)' } });
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, L = narrow ? 70 : 130, R = W - (narrow ? 40 : 60), top = 10;
      const M = measuresAt(confusionAt(pts, t));
      const d3 = D3();
      const band = d3 ? d3.scaleBand().domain(M.map(m => m.key)).range([top, H - 30]).padding(0.22) : null;
      const bh = band ? band.bandwidth() : (H - 30 - top) / M.length * 0.78;
      const yOf = (m, i) => (band ? band(m.key) : top + i * (H - 30 - top) / M.length);
      const x = lin(SG, [0, 1], [L, R]);
      [0.25, 0.5, 0.75, 1].forEach(v => s.appendChild(SG.svg('line', { x1: x(v), x2: x(v), y1: top, y2: H - 30, stroke: 'var(--grid)' })));
      M.forEach((m, i) => {
        const y = yOf(m, i), v = Number.isFinite(m.v) ? m.v : 0;
        const g = SG.svg('g', { style: 'cursor:pointer' });
        g.appendChild(SG.svg('rect', { x: 0, y, width: W, height: bh, fill: i === sel ? 'var(--accent)' : 'transparent', 'fill-opacity': 0.08 }));
        g.appendChild(T(SG, { x: L - 6, y: y + bh / 2 + 4, 'text-anchor': 'end', 'font-family': 'monospace', 'font-size': narrow ? 11 : 12 }, narrow ? m.key.replace('classif.', '') : m.key));
        g.appendChild(SG.svg('rect', { x: L, y, width: Math.max(0, x(v) - L), height: bh, rx: 3, fill: m.min ? 'var(--bad)' : SG.color(i % 2 ? 3 : 1), 'fill-opacity': 0.75 }));
        const rv = ref[i].v;
        if (Number.isFinite(rv)) g.appendChild(SG.svg('line', { x1: x(rv), x2: x(rv), y1: y - 2, y2: y + bh + 2, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '3 2' }));
        g.appendChild(T(SG, { x: x(v) + 4, y: y + bh / 2 + 4, 'font-size': 12, 'font-weight': 700 }, (Number.isFinite(m.v) ? SG.fmt(m.v) : 'NaN') + (m.min ? ' ↓' : ' ↑')));
        g.addEventListener('click', () => { sel = i; render(); SG.sfx && SG.sfx.play('click'); });
        s.appendChild(g);
      });
      xAxis(SG, s, x, H - 30, [0, 0.5, 1], v => String(v));
    }, { height: 320, label: 'bar chart of measures for one prediction' });
    function render() {
      const M = measuresAt(confusionAt(pts, t)), m = M[sel];
      out.innerHTML = `<code>prediction$score(msr("${m.key}"))</code> = ${m.f} = <b>${Number.isFinite(m.v) ? SG.fmt(m.v) : 'NaN'}</b> ${m.min ? '(lower is better ↓)' : '(higher is better ↑)'}<br><span style="color:var(--muted)">Same 200 test rows, same model — only the threshold moves. Dashed ticks = values at t = 0.5. ce and acc always sum to 1; TPR rises while TNR falls as t drops.</span>`;
      f.redraw();
    }
    el.appendChild(SG.controls(SG.slider({ label: 'threshold t', min: 0.05, max: 0.95, step: 0.01, value: 0.5, format: v => v.toFixed(2), onInput: v => { t = v; render(); } })));
    el.appendChild(out);
    render();
    return () => f.destroy();
  }

  /* =========================================================================
     SCENE 1 — the mlr3 workflow as a lens scene strip
     ========================================================================= */
  function mountWorkflowScene(el, SG) {
    let stage = 0, timer = null;
    const N = 5;
    const info = SG.h('div', { style: { fontSize: '13.5px', margin: '4px 0', color: 'var(--ink)' } });
    // 6 training items (class 1/2) and 3 new items with the model's predictions (one wrong)
    const train = [1, 2, 1, 1, 2, 2], fresh = [{ truth: 1, pred: 1 }, { truth: 2, pred: 2 }, { truth: 2, pred: 1 }];
    const f = SG.fig(el, (s, W, H) => {
      const narrow = W < 520, w = words(SG), sz = Math.max(18, Math.min(44, W / 11));
      const colX = i => W * (0.1 + 0.2 * i), cy = H * 0.42;
      role(SG, s, 'background', { x: 0, y: H - 62, w: W, h: 32 });
      const mk = arrowMarker(SG, s, 'var(--muted)');
      for (let i = 0; i < N - 1; i++) s.appendChild(SG.svg('line', { x1: colX(i) + sz * 0.9, x2: colX(i + 1) - sz * 0.9, y1: cy, y2: cy, stroke: i < stage ? 'var(--accent)' : 'var(--grid)', 'stroke-width': 2, 'marker-end': mk }));
      const layer = i => { const g = SG.svg('g', { opacity: i <= stage ? 1 : 0.22 }); s.appendChild(g); return g; };
      // 0 Task: items + target
      let g = layer(0);
      train.forEach((c, k) => role(SG, g, 'item', { x: colX(0) + ((k % 2) - 0.5) * sz * 0.8, y: cy + (Math.floor(k / 2) - 1) * sz * 0.62, size: sz * 0.55, cls: c, state: c === 1 ? 'good' : 'bad' }));
      // 1 Learner studies the items ($train)
      g = layer(1);
      role(SG, g, 'learner', { x: colX(1), y: cy, size: sz * 1.25, state: stage === 1 ? 'highlight' : 'neutral' });
      role(SG, g, 'feature', { x: colX(1) + sz * 0.6, y: cy - sz * 0.6, size: sz * 0.45 });
      // 2 Model stored in the learner
      g = layer(2);
      role(SG, g, 'container', { x: colX(2), y: cy, size: sz * 1.1, state: stage >= 2 ? 'good' : 'neutral' });
      g.appendChild(T(SG, { x: colX(2), y: cy + 4, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-weight': 700, 'font-size': narrow ? 11 : 13 }, '$model'));
      // 3 Predict new items
      g = layer(3);
      fresh.forEach((q, k) => {
        const yy = cy + (k - 1) * sz * 0.72;
        role(SG, g, 'item', { x: colX(3), y: yy, size: sz * 0.6, cls: stage >= 3 ? q.pred : null, state: stage >= 3 ? (q.pred === 1 ? 'good' : 'bad') : 'neutral' });
        if (stage < 3) g.appendChild(T(SG, { x: colX(3) + sz * 0.4, y: yy + 4, 'font-weight': 700 }, '?'));
      });
      // 4 Judge + measure
      g = layer(4);
      role(SG, g, 'judge', { x: colX(4) - sz * 0.25, y: cy, size: sz * 1.2 });
      role(SG, g, 'measure', { x: colX(4) + sz * 0.55, y: cy - sz * 0.35, size: sz * 0.6 });
      if (stage >= 4) {
        fresh.forEach((q, k) => g.appendChild(T(SG, { x: colX(3) - sz * 0.55, y: cy + (k - 1) * sz * 0.72 + 4, 'text-anchor': 'end', 'font-weight': 700, fill: q.pred === q.truth ? 'var(--good)' : 'var(--bad)' }, q.pred === q.truth ? '✓' : '✗')));
        g.appendChild(T(SG, { x: colX(4), y: cy + sz * 0.95, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-weight': 700 }, 'ce = 1/3'));
      }
      const caps = narrow ? ['tsk()', 'lrn()', '$train', '$predict', '$score'] : ['tsk(): ' + w.items, 'lrn(): ' + w.learner, '$train() → $model', '$predict(): new', '$score(msr())'];
      caps.forEach((c, i) => s.appendChild(T(SG, { x: colX(i), y: 18, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': narrow ? 11 : 12, fill: i === stage ? 'var(--accent)' : 'var(--muted)', 'font-weight': i === stage ? 700 : 400 }, c)));
    }, { height: 240, label: 'mlr3 workflow scene' });
    function render() {
      const w = words(SG);
      const txt = [
        `<b>Task</b> (<code>tsk("…")</code>): a table of ${w.items}, each with features and a known target (colour = class). The task stores data + target, nothing is learned yet.`,
        `<b>Learner</b> (<code>lrn("classif.rpart")</code>): the ${w.learner} with adjustable settings (<code>$param_set</code>). <code>$train(task, row_ids)</code> lets it study the training ${w.items}.`,
        `<b>Model</b>: what was learned is stored <em>inside</em> the learner as <code>learner$model</code> (NULL before training).`,
        `<b>Prediction</b> (<code>$predict(task, row_ids = test)</code>): the model labels ${w.items} it has never seen; the result is a <code>Prediction</code> object (truth + response).`,
        `<b>Measure</b> (<code>prediction$score(msr("classif.ce"))</code>): the ${w.judge} compares response with truth — 1 of 3 wrong → ce = 1/3.`
      ];
      info.innerHTML = `<b>Stage ${stage + 1}/5.</b> ` + txt[stage];
      f.redraw();
    }
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    el.appendChild(SG.controls(
      SG.button('Next stage ▶', () => { stop(); stage = (stage + 1) % N; render(); SG.sfx && SG.sfx.play('next'); }, { kind: 'primary' }),
      SG.button('Play', () => { stop(); stage = 0; render(); timer = setInterval(() => { if (stage >= N - 1) return stop(); stage++; render(); }, 1400); }),
      SG.button('Reset', () => { stop(); stage = 0; render(); }, { kind: 'ghost' })
    ));
    el.appendChild(info);
    render();
    const un = onWorld(SG, render);
    return () => { stop(); un(); f.destroy(); };
  }

  /* =========================================================================
     SCENE 2 — partition(): row_ids move into train / test containers
     ========================================================================= */
  function mountPartitionScene(el, SG) {
    const n = 12, cls = [1, 1, 2, 1, 2, 2, 1, 1, 2, 1, 2, 2];   // class of each row (6 vs 6)
    let ratio = 0.67, seed = 3, split = null, from = null, to = null, p = 1, raf = 0;
    const out = SG.h('pre', { style: preStyle });
    const geom = (W, H) => {
      const sz = Math.max(18, Math.min(36, (W - 20) / n * 0.9)), top = 44;
      const home = i => ({ x: 10 + (W - 20) * (i + 0.5) / n, y: top });
      const zones = { train: { x0: 10, x1: W * 0.6, y0: 112, y1: H - 26 }, test: { x0: W * 0.64, x1: W - 10, y0: 112, y1: H - 26 } };
      const slot = (zone, k, m) => {
        const z = zones[zone], cols = Math.max(1, Math.ceil(m / 2)), cw = (z.x1 - z.x0) / cols;
        return { x: z.x0 + cw * (k % cols + 0.5), y: z.y0 + 34 + Math.floor(k / cols) * (sz + 16) };
      };
      return { sz, home, zones, slot };
    };
    const posOf = (G, i, sp) => {
      if (!sp) return G.home(i);
      const zt = sp.train.indexOf(i + 1);
      return zt >= 0 ? G.slot('train', zt, sp.train.length) : G.slot('test', sp.test.indexOf(i + 1), sp.test.length);
    };
    let lastG = null;
    const f = SG.fig(el, (s, W, H) => {
      const G = geom(W, H), w = words(SG), narrow = W < 520; lastG = G;
      s.appendChild(T(SG, { x: 10, y: 16, fill: 'var(--muted)' }, narrow ? 'task$row_ids (unchanged)' : `task$row_ids — ${n} ${w.items} (the task itself is never modified)`));
      for (let i = 0; i < n; i++) { const h0 = G.home(i); s.appendChild(SG.svg('circle', { cx: h0.x, cy: h0.y, r: G.sz / 2.4, fill: 'none', stroke: 'var(--grid)', 'stroke-dasharray': '3 3' })); }
      ['train', 'test'].forEach(z => {
        const Z = G.zones[z];
        role(SG, s, 'container', { x: (Z.x0 + Z.x1) / 2, y: (Z.y0 + Z.y1) / 2, w: Z.x1 - Z.x0, h: Z.y1 - Z.y0, size: Z.y1 - Z.y0, state: z === 'train' ? 'good' : 'highlight' });
        const m = split ? split[z].length : 0;
        const c1 = split ? split[z].filter(id => cls[id - 1] === 1).length : 0;
        s.appendChild(T(SG, { x: Z.x0 + 10, y: Z.y0 + 18, 'font-weight': 700, 'font-family': 'monospace' }, `splits$${z}` + (split ? ` (${m}${narrow ? '' : `: ${c1}×A, ${m - c1}×B`})` : '')));
      });
      for (let i = 0; i < n; i++) {
        const a = posOf(G, i, from), b = posOf(G, i, to), e = p < 1 ? (1 - Math.cos(Math.PI * p)) / 2 : 1;
        const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
        role(SG, s, 'item', { x, y, size: G.sz, cls: cls[i], state: cls[i] === 1 ? 'good' : 'bad' });
        s.appendChild(T(SG, { x, y: y + G.sz / 2 + 12, 'text-anchor': 'middle', 'font-size': 11, 'font-family': 'monospace', fill: 'var(--muted)' }, String(i + 1)));
      }
    }, { height: 300, label: 'partition scene: row ids into train and test' });
    function doSplit() {
      const r = SG.rng(seed++), ids = Array.from({ length: n }, (_, i) => i + 1);
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
      const nt = Math.round(ratio * n);
      const next = { train: ids.slice(0, nt).sort((a, b) => a - b), test: ids.slice(nt).sort((a, b) => a - b) };
      from = split; to = next; split = next; p = 0;
      cancelAnimationFrame(raf);
      const t0 = performance.now();
      const tick = now => { p = Math.min(1, (now - t0) / 700); f.redraw(); if (p < 1) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
      const c1 = next.train.filter(id => cls[id - 1] === 1).length;
      out.textContent = `splits = partition(task, ratio = ${ratio})\nsplits$train  # ${next.train.join(' ')}\nsplits$test   # ${next.test.join(' ')}\n# train class mix: ${c1} A / ${nt - c1} B  — a plain random split, no stratification by default\nlearner$train(task, row_ids = splits$train)`;
      SG.sfx && SG.sfx.play('click');
    }
    el.appendChild(SG.controls(
      SG.select({ label: 'ratio', value: '0.67', options: [{ value: '0.5', label: '0.5' }, { value: '0.67', label: '0.67 (default)' }, { value: '0.8', label: '0.8' }], onChange: v => { ratio = +v; } }),
      SG.button('partition(task, ratio)', doSplit, { kind: 'primary' }),
      SG.button('Reset', () => { cancelAnimationFrame(raf); split = from = to = null; p = 1; out.textContent = '# task$row_ids = 1:12 — nothing split yet'; f.redraw(); }, { kind: 'ghost' })
    ));
    out.textContent = '# task$row_ids = 1:12 — nothing split yet';
    el.appendChild(out);
    const un = onWorld(SG, () => f.redraw());
    return () => { cancelAnimationFrame(raf); un(); f.destroy(); };
  }

  /* =========================================================================
     SCENE 3 — reference semantics: one shared container vs a deep clone
     ========================================================================= */
  function mountShareScene(el, SG) {
    let mode = 'share', k1 = 7, k2 = 7, log = [];
    const info = SG.h('div', { style: { fontSize: '13.5px', margin: '4px 0', color: 'var(--ink)' } });
    const logBox = SG.h('pre', { style: preStyle });
    const f = SG.fig(el, (s, W, H) => {
      const w = words(SG), sz = Math.max(36, Math.min(64, W / 8)), lx = W * 0.16, ox = W * 0.68;
      const mk = arrowMarker(SG, s, 'var(--accent)');
      const ly = [H * 0.3, H * 0.74];
      const oy = mode === 'share' ? [H * 0.52, H * 0.52] : ly;
      ['l1', 'l2'].forEach((nm, i) => {
        role(SG, s, 'learner', { x: lx, y: ly[i], size: sz, cls: i + 1 });
        s.appendChild(T(SG, { x: lx, y: ly[i] + sz / 2 + 14, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-weight': 700 }, nm));
        s.appendChild(SG.svg('line', { x1: lx + sz * 0.6, y1: ly[i], x2: ox - sz * 0.95, y2: oy[i] + (mode === 'share' ? (i - 0.5) * 14 : 0), stroke: SG.color(i + 1), 'stroke-width': 2.5, 'marker-end': mk }));
      });
      const boxes = mode === 'share' ? [{ y: oy[0], k: k1, lab: 'object <A>' }] : [{ y: oy[0], k: k1, lab: 'object <A>' }, { y: oy[1], k: k2, lab: 'clone <B>' }];
      boxes.forEach(b => {
        role(SG, s, 'container', { x: ox, y: b.y, size: sz * 1.1, state: mode === 'share' ? 'highlight' : 'neutral' });
        s.appendChild(T(SG, { x: ox + sz * 0.95, y: b.y - 4, 'font-family': 'monospace', 'font-weight': 700 }, 'k = ' + b.k));
        s.appendChild(T(SG, { x: ox + sz * 0.95, y: b.y + 13, 'font-size': 11, fill: 'var(--muted)' }, b.lab));
      });
      s.appendChild(T(SG, { x: W / 2, y: 16, 'text-anchor': 'middle', 'font-weight': 700, fill: mode === 'share' ? 'var(--bad)' : 'var(--good)' }, mode === 'share' ? (W < 520 ? 'l2 = l1: ONE shared object' : `l2 = l1: two ${w.learner} names, ONE shared object`) : (W < 520 ? 'deep clone: two objects' : 'l2 = l1$clone(deep = TRUE): two independent objects')));
    }, { height: 260, label: 'reference semantics scene' });
    function render() {
      const lensTxt = { moto: 'two mechanics sharing <b>one toolbox</b> — if one takes out the 10 mm socket, it is gone for both. <code>$clone(deep = TRUE)</code> = buying a <b>second, fully stocked toolbox</b>.',
        food: 'two cooks reading <b>one recipe card</b> — one scribble changes it for both. Deep clone = a photocopy.',
        football: 'two coaches sharing <b>one playbook binder</b>. Deep clone = photocopying the binder.' }[SG.lens()];
      info.innerHTML = (lensTxt ? lensLine(SG, { [SG.lens()]: lensTxt }) : '<code>=</code> copies the reference; <code>$clone(deep = TRUE)</code> copies the object (incl. nested <code>$param_set</code>).');
      logBox.textContent = ['l1 = lrn("classif.kknn")   # k = 7'].concat(log).join('\n');
      f.redraw();
    }
    el.appendChild(SG.controls(
      SG.button('l2 = l1', () => { mode = 'share'; k2 = k1; log.push('l2 = l1                    # same object'); render(); }),
      SG.button('l2 = l1$clone(deep = TRUE)', () => { mode = 'clone'; k2 = k1; log.push('l2 = l1$clone(deep = TRUE) # second object'); render(); }),
      SG.button('l2$param_set$values$k = 3', () => { if (mode === 'share') k1 = k2 = 3; else k2 = 3; log.push(`l2$param_set$values$k = 3  # now l1 k = ${k1}, l2 k = ${mode === 'share' ? k1 : k2}`); render(); SG.sfx && SG.sfx.play('click'); }, { kind: 'primary' }),
      SG.button('Reset', () => { mode = 'share'; k1 = k2 = 7; log = []; render(); }, { kind: 'ghost' })
    ));
    el.appendChild(info); el.appendChild(logBox);
    render();
    const un = onWorld(SG, render);
    return () => { un(); f.destroy(); };
  }

  /* =========================================================================
     QUIZ FIGURES — static pictures for quiz questions (must not reveal answers)
     ========================================================================= */
  function quizFig(el, SG, height, label, draw) {
    const wrap = SG.h('div', { style: { maxWidth: '640px' } });
    el.appendChild(wrap);
    const f = SG.fig(wrap, draw, { height, label });
    const un = onWorld(SG, () => f.redraw());
    return () => { un(); f.destroy(); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
  }
  // Q: prediction table with prob.pos bars, current t = 0.5 and new t = 0.3 → how many responses flip?
  const QF_ROWS = [[12, 'pos', 0.92], [27, 'neg', 0.71], [31, 'pos', 0.55], [45, 'pos', 0.46], [58, 'neg', 0.38], [63, 'pos', 0.33], [77, 'neg', 0.27], [90, 'neg', 0.08]];
  function qfigThresholdRows(el, SG) {
    return quizFig(el, SG, 300, 'prediction table with probability bars and two thresholds', (s, W, H) => {
      const narrow = W < 520, top = 40, rh = (H - top - 34) / QF_ROWS.length;
      const cId = 6, cTr = narrow ? 36 : 70, cP = narrow ? 76 : 130, L = narrow ? 108 : 190, R = W - (narrow ? 44 : 96), cRe = R + (narrow ? 8 : 16);
      const x = lin(SG, [0, 1], [L, R]);
      [['row_ids', 'id', cId], ['truth', 'truth', cTr], ['prob.pos', 'prob', cP], [narrow ? 'resp' : 'response', 'resp', cRe]].forEach(c => s.appendChild(T(SG, { x: c[2], y: top - 22, fill: 'var(--muted)', 'font-family': 'monospace' }, narrow ? c[1] : c[0])));
      if (!narrow) s.appendChild(T(SG, { x: cRe, y: top - 8, fill: 'var(--muted)', 'font-size': 11 }, '(at t = 0.5)'));
      QF_ROWS.forEach((r, i) => {
        const y = top + i * rh, bh = Math.max(8, rh - 8);
        s.appendChild(SG.svg('rect', { x: 2, y: y + 1, width: W - 4, height: rh - 2, fill: i % 2 ? 'var(--panel)' : 'none' }));
        s.appendChild(T(SG, { x: cId, y: y + rh / 2 + 4, 'font-family': 'monospace' }, String(r[0])));
        s.appendChild(T(SG, { x: cTr, y: y + rh / 2 + 4, 'font-family': 'monospace', fill: SG.color(r[1] === 'pos' ? 1 : 2), 'font-weight': 700 }, r[1]));
        s.appendChild(SG.svg('rect', { x: L, y: y + (rh - bh) / 2, width: Math.max(0, x(r[2]) - L), height: bh, rx: 3, fill: SG.color(r[1] === 'pos' ? 1 : 2), 'fill-opacity': 0.55 }));
        s.appendChild(T(SG, { x: cP, y: y + rh / 2 + 4, 'font-family': 'monospace' }, SG.fmt(r[2])));
        s.appendChild(T(SG, { x: cRe, y: y + rh / 2 + 4, 'font-family': 'monospace' }, r[2] > 0.5 ? 'pos' : 'neg'));
      });
      const yb = top + QF_ROWS.length * rh;
      s.appendChild(SG.svg('line', { x1: x(0.5), x2: x(0.5), y1: top - 4, y2: yb + 2, stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      s.appendChild(SG.svg('line', { x1: x(0.3), x2: x(0.3), y1: top - 4, y2: yb + 2, stroke: 'var(--bad)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
      s.appendChild(T(SG, { x: x(0.5), y: yb + 16, 'text-anchor': 'middle', fill: 'var(--accent)', 'font-weight': 700 }, narrow ? 't 0.5' : 'now: t = 0.5'));
      s.appendChild(T(SG, { x: x(0.3), y: yb + 30, 'text-anchor': 'middle', fill: 'var(--bad)', 'font-weight': 700 }, narrow ? 'new 0.3' : 'new: t = 0.3'));
      [0, 1].forEach(v => s.appendChild(T(SG, { x: x(v), y: yb + 16, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 11 }, String(v))));
    });
  }
  // Q: mirrored histogram of prob.pos per true class with t = 0.5 → read off FP + FN → classif.ce
  const QF_HIST = { pos: [0, 1, 1, 2, 2, 3, 4, 5, 6, 6], neg: [7, 6, 5, 4, 3, 2, 1, 1, 1, 0] };
  function qfigProbHist(el, SG) {
    return quizFig(el, SG, 320, 'histogram of predicted prob.pos for each true class with threshold 0.5', (s, W, H) => {
      const narrow = W < 520, L = narrow ? 34 : 64, R = W - 12, top = 26, half = (H - top - 52) / 2, mid = top + half;
      const x = lin(SG, [0, 1], [L, R]), y = lin(SG, [0, 7], [0, half]);
      const w = words(SG);
      s.appendChild(SG.svg('rect', { x: x(0.5), y: top - 6, width: R - x(0.5), height: 2 * half + 12, fill: 'var(--accent)', 'fill-opacity': 0.06 }));
      ['pos', 'neg'].forEach((cls, ci) => {
        QF_HIST[cls].forEach((n, b) => {
          if (!n) return;
          const h = y(n), x0 = x(b / 10) + 1, bw = Math.max(1, x((b + 1) / 10) - x(b / 10) - 2);
          s.appendChild(SG.svg('rect', { x: x0, width: bw, y: cls === 'pos' ? mid - h : mid, height: h, fill: SG.color(ci + 1), 'fill-opacity': 0.7 }));
          s.appendChild(T(SG, { x: x0 + bw / 2, y: cls === 'pos' ? mid - h - 4 : mid + h + 13, 'text-anchor': 'middle', 'font-size': narrow ? 11 : 12, 'font-weight': 700 }, String(n)));
        });
        s.appendChild(T(SG, { x: 4, y: cls === 'pos' ? mid - half / 2 : mid + half / 2 + 4, fill: SG.color(ci + 1), 'font-weight': 700, 'font-size': narrow ? 11 : 12 }, narrow ? cls : 'truth ' + cls));
      });
      s.appendChild(SG.svg('line', { x1: L, x2: R, y1: mid, y2: mid, stroke: 'var(--muted)' }));
      const ya = mid + half + 18;
      s.appendChild(SG.svg('line', { x1: L, x2: R, y1: ya, y2: ya, stroke: 'var(--grid)' }));
      (narrow ? [0, 0.5, 1] : [0, 0.2, 0.4, 0.6, 0.8, 1]).forEach(v => {
        s.appendChild(SG.svg('line', { x1: x(v), x2: x(v), y1: ya, y2: ya + 4, stroke: 'var(--muted)' }));
        s.appendChild(T(SG, { x: x(v), y: ya + 16, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': 11 }, SG.fmt(v)));
      });
      s.appendChild(T(SG, { x: (L + R) / 2, y: H - 4, 'text-anchor': 'middle', fill: 'var(--muted)', 'font-size': narrow ? 11 : 12 }, narrow ? 'prob.pos (bins of 0.1)' : `predicted prob.pos per ${w.item} (bins of width 0.1)`));
      s.appendChild(SG.svg('line', { x1: x(0.5), x2: x(0.5), y1: top - 8, y2: ya, stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      s.appendChild(T(SG, { x: x(0.5) + 4, y: top - 10 + 12, fill: 'var(--accent)', 'font-weight': 700 }, 't = 0.5'));
    });
  }
  // Q: workflow diagram with one missing step (step 4 = ?)
  const QF_FLOW = [
    { w: 'task = tsk("sonar")', n: 'tsk("sonar")', r: 'container' },
    { w: 'lrn("classif.rpart")', n: 'lrn(...)', r: 'learner' },
    { w: 'splits = partition(task)', n: 'partition()', r: 'split' },
    { w: '?', n: '?', r: 'gap' },
    { w: '$predict(task, splits$test)', n: '$predict()', r: 'item' },
    { w: '$score(msr("classif.ce"))', n: '$score()', r: 'measure' }
  ];
  function qfigWorkflowGap(el, SG) {
    return quizFig(el, SG, 320, 'mlr3 workflow with one missing step', (s, W, H) => {
      const narrow = W < 520, mk = arrowMarker(SG, s), gx = narrow ? 10 : 22, bw = (W - 8 - 2 * gx) / 3, bh = (H - 50) / 2;
      const box = i => ({ x: 4 + (i % 3) * (bw + gx), y: 8 + Math.floor(i / 3) * (bh + 34), cx: 4 + (i % 3) * (bw + gx) + bw / 2 });
      QF_FLOW.forEach((st, i) => {
        const b = box(i), gap = st.r === 'gap';
        s.appendChild(SG.svg('rect', { x: b.x, y: b.y, width: bw, height: bh, rx: 10, fill: gap ? 'none' : 'var(--panel)', stroke: gap ? 'var(--accent)' : 'var(--grid)', 'stroke-width': gap ? 2.5 : 1.5, 'stroke-dasharray': gap ? '7 5' : null }));
        s.appendChild(T(SG, { x: b.x + 8, y: b.y + 18, fill: 'var(--muted)', 'font-weight': 700 }, String(i + 1)));
        const iy = b.y + bh * 0.42, sz = Math.min(52, bh * 0.45);
        if (gap) s.appendChild(T(SG, { x: b.cx, y: iy + 14, 'text-anchor': 'middle', 'font-size': 40, 'font-weight': 700, fill: 'var(--accent)' }, '?'));
        else if (st.r === 'split') {
          role(SG, s, 'item', { x: b.cx - sz * 0.45, y: iy, size: sz * 0.8, cls: 1 });
          role(SG, s, 'item', { x: b.cx + sz * 0.45, y: iy, size: sz * 0.8, cls: 2 });
        } else role(SG, s, st.r, { x: b.cx, y: iy, size: sz, state: st.r === 'item' ? 'highlight' : 'neutral' });
        if (!gap) s.appendChild(T(SG, { x: b.cx, y: b.y + bh - 10, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': narrow ? 11 : 12 }, narrow ? st.n : st.w));
      });
      [0, 1, 3, 4].forEach(i => { const a = box(i), b = box(i + 1); s.appendChild(SG.svg('line', { x1: a.x + bw + 1, x2: b.x - 2, y1: a.y + bh / 2, y2: b.y + bh / 2, stroke: 'var(--muted)', 'stroke-width': 1.6, 'marker-end': mk })); });
      const a = box(2), b = box(3), my = a.y + bh + 17;
      s.appendChild(SG.svg('path', { d: `M${a.cx},${a.y + bh + 1} L${a.cx},${my} L${b.cx},${my} L${b.cx},${b.y - 2}`, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.6, 'marker-end': mk }));
    });
  }
  // Q: memory picture — names l1, l2, l3 pointing at R6 objects → which code produced it?
  function qfigReferences(el, SG) {
    return quizFig(el, SG, 280, 'three variable names pointing to learner objects', (s, W, H) => {
      const narrow = W < 520, mk = arrowMarker(SG, s, 'var(--accent)');
      const nx = narrow ? 8 : 30, nw = narrow ? 44 : 64, nh = 34, ox = W * (narrow ? 0.5 : 0.55), ow = W - ox - 8, oh = (H - 60) / 2;
      const names = [['l1', 0.2], ['l2', 0.5], ['l3', 0.8]].map(([n, f]) => ({ n, cy: 20 + f * (H - 40) }));
      const objs = [{ lab: 'object #1', cy: 14 + oh / 2 }, { lab: 'object #2', cy: H - 14 - oh / 2 }];
      const target = { l1: 0, l2: 0, l3: 1 };
      s.appendChild(T(SG, { x: nx, y: 14, fill: 'var(--muted)' }, 'names'));
      s.appendChild(T(SG, { x: ox, y: 10, fill: 'var(--muted)' }, narrow ? 'R6 objects' : 'R6 learner objects in memory'));
      objs.forEach((o, i) => {
        const y0 = o.cy - oh / 2 + 6;
        s.appendChild(SG.svg('rect', { x: ox, y: y0, width: ow, height: oh - 6, rx: 10, fill: 'var(--panel)', stroke: SG.color(i + 3), 'stroke-width': 2 }));
        role(SG, s, 'learner', { x: ox + Math.min(40, ow * 0.2), y: o.cy + 2, size: Math.min(54, oh * 0.62), cls: i + 3 });
        const tx = ox + Math.min(80, ow * 0.4);
        s.appendChild(T(SG, { x: tx, y: o.cy - 6, 'font-weight': 700 }, o.lab));
        s.appendChild(T(SG, { x: tx, y: o.cy + 12, 'font-family': 'monospace', 'font-size': narrow ? 11 : 12 }, narrow ? 'k = 7' : 'classif.kknn, k = 7'));
      });
      names.forEach(nm => {
        s.appendChild(SG.svg('rect', { x: nx, y: nm.cy - nh / 2, width: nw, height: nh, rx: 6, fill: 'var(--bg)', stroke: 'var(--ink)', 'stroke-width': 1.5 }));
        s.appendChild(T(SG, { x: nx + nw / 2, y: nm.cy + 5, 'text-anchor': 'middle', 'font-family': 'monospace', 'font-size': 14, 'font-weight': 700 }, nm.n));
        const o = objs[target[nm.n]];
        s.appendChild(SG.svg('line', { x1: nx + nw + 2, y1: nm.cy, x2: ox - 3, y2: o.cy + (nm.n === 'l2' ? 8 : 0), stroke: 'var(--accent)', 'stroke-width': 2, 'marker-end': mk }));
      });
    });
  }

  /* =========================================================================
     MODULE
     ========================================================================= */
  SG.registerModule({
    id: 'mlr3',
    order: 4,
    title: 'mlr3: ML Toolbox in R',
    short: 'mlr3',
    lecture: 'MDA_05 Intro to mlr3 · mlr3 cheat sheet · Tutorial 03&04 (Ex. 3)',
    summary: 'mlr3 gives R one unified R6 interface: Task, Learner, $train(), $predict(), $score() with a Measure.',
    goals: [
      'Explain why mlr3 exists and name its key components.',
      'Use R6 $-methods, reference semantics, $clone() and sugar functions.',
      'Create tasks and learners; set hyperparameters and predict_type.',
      'Distinguish learner from model; train, predict, threshold and score.',
      'Reproduce the canonical workflow and the mtcars rpart-vs-featureless tutorial.'
    ],
    bigIdea: {
      plain: 'mlr3 wraps every algorithm in the same objects (Task, Learner, Prediction, Measure), so train/predict/score code never changes when you swap algorithms.',
      food: 'mlr3 is a kitchen system: any chef (Learner) takes the same ticket (Task), practises ($train), cooks ($predict) and gets one score card (Measure).',
      football: 'mlr3 is a front-office standard: any coordinator (Learner) studies the same film (Task) in camp ($train), calls plays ($predict), gets graded (Measure).',
      moto: 'mlr3 is a garage standard: any tuner (Learner) reads the same logbook (Task), saves an ECU map ($train), races ($predict), gets timed (Measure).'
    },
    sections: [
      /* ---------------------------------------------------------------- */
      {
        id: 'status-quo',
        title: 'Machine learning in R: the status quo',
        tldr: "R's many ML packages share a fit/predict idea but differ in syntax, so comparing methods is painful.",
        check: { type: 'mc', q: "Which is a drawback of the R package zoo named in the lecture?", options: ["Inconsistent syntax across packages","No package can make predictions","R cannot fit trees","All packages are written in C"], answer: 0, explain: "Packages use different interfaces, argument names and predict() outputs, so comparing methods needs copy-paste glue code." },
        html: `<p>R has <b>hundreds of packages</b> that implement ML algorithms. Most use a roughly similar two-step syntax:</p>
<div class="formula">model = fit(target ~ ., data = train.data)<br>predictions = predict(model, newdata = test.data)</div>
<p>…but the lecture lists four <b>drawbacks</b> of this zoo of implementations:</p>
<ol><li><b>Not all follow a consistent syntax</b> (formula vs. x/y matrix interfaces, different argument names, different output formats of <code>predict()</code>).</li>
<li><b>Hyperparameter information is often poorly documented</b> or even hidden within the code.</li>
<li><b>Large differences in quality and extent</b> of accompanying functionality (resampling, tuning, visualisation…).</li>
<li><b>Comparing several approaches means lots of copy-paste</b> — each package needs its own glue code.</li></ol>`,
        food: `<p>R's ML packages are chefs from different schools: one wants tickets in French, another hides oven settings in a diary. Comparing two of them means rewriting every order: same goal, incompatible interfaces.</p>`,
        football: `<p>Every coordinator uses his own play-call terminology and film format. Comparing two means re-cutting the film each time: same goal (predict), incompatible interfaces.</p>`,
        moto: `<p>Each package is a tuner with his own plugs and menus (inconsistent syntax) and locked ECU maps (hidden hyperparameters). Comparing two means re-wiring the logger every time (copy-paste).</p>`,
        keyPoints: ["Typical: model = fit(target ~ ., data); predict(model, newdata)", "Also: hidden hyperparameters, uneven extras, copy-paste glue code"]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'savior',
        title: 'mlr3 as a savior & further benefits',
        tldr: "mlr3 offers one unified interface to over 100 supervised learners.",
        check: { type: 'tf', q: "mlr3 provides a unified interface to more than 100 supervised learning techniques.", answer: true, explain: "That unified access is mlr3's main selling point; it also allows integrating your own measures and learners." },
        html: `<p><b>mlr3</b> (“Machine Learning in R”, version 3) is the lecturer's answer:</p>
<ul><li>an <b>interface to (almost) all ML implementations in R</b>;</li>
<li><b>unified, user-friendly access to &gt; 100 supervised learning techniques</b>;</li>
<li>a <b>cheat sheet</b> (on OPAL), an experienced developer team, lots of online material (<code>mlr3.mlr-org.com</code>) and the <b>mlr3 book</b>.</li></ul>
<p><b>Further benefits of mlr</b>:</p>
<ul><li>you can <b>integrate your own measures and learners</b>;</li>
<li>several accompanying <b>visualisation</b> techniques (package <code>mlr3viz</code>, <code>autoplot()</code>);</li>
<li>the predecessor <code>mlr</code> was used by related packages: <b>iml</b> (interpretable ML), <b>mlrMBO</b> (model-based optimisation), <b>OpenML</b> (<code>openml</code>) — and they are expected to support mlr3 (overlapping developers).</li></ul>`,
        food: `<p>mlr3 is the <b>kitchen management system</b> every chef plugs into: one ticket format, one oven control, one score card. You can still hire your own chef (custom learner) or add a criterion (custom measure); unlike a real system, mlr3 also does the cooking.</p>`,
        football: `<p>mlr3 is the <b>league-wide terminology and film system</b>: every coordinator (100+ algorithms) reads the same film and is graded on the same stat sheet. Teams can still add their own coaches or grading stats, with standard charts from analytics (mlr3viz).</p>`,
        moto: `<p>mlr3 is <b>one diagnostic plug for 100+ tuners</b>: same cable, same map format, same lap-timer printout. You can bring your own tuner or timing rule, and <code>mlr3viz</code> / <code>autoplot()</code> are the pit-wall screens.</p>`,
        keyPoints: ["Integrate your own measures and learners", "Visualisations via mlr3viz / autoplot()", "Predecessor mlr used by iml, mlrMBO, OpenML"]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'components',
        title: 'Key components & the ML pipeline',
        tldr: "Core flow: Task → Learner$train → Learner$predict → Prediction$score, extended by resampling, benchmarking and tuning.",
        check: { type: 'mc', q: "What does benchmarking compare in mlr3?", options: ["One learner on one task only","Hyperparameter values only","≥ 1 learners across ≥ 1 tasks","Two dictionaries"], answer: 2, explain: "A benchmark evaluates one or more learners on one or more tasks (benchmark_grid() + benchmark())." },
        html: `<p>The <b>key components</b> of ML in mlr(3):</p>
<table><tr><th>Component</th><th>Meaning</th><th>mlr3 object / call</th></tr>
<tr><td><b>task</b></td><td>classification, regression, clustering, …</td><td><code>Task</code>, <code>tsk()</code>, <code>as_task_classif()</code></td></tr>
<tr><td><b>learner</b></td><td>conceptual description of the ML algorithm</td><td><code>Learner</code>, <code>lrn()</code></td></tr>
<tr><td><b>train</b></td><td>train the supervised model based on the task</td><td><code>learner$train(task)</code></td></tr>
<tr><td><b>predict</b></td><td>use the model to predict (on new data)</td><td><code>learner$predict()</code> → <code>Prediction</code></td></tr>
<tr><td><b>performance &amp; resampling</b></td><td>assess a model's quality</td><td><code>msr()</code>, <code>$score()</code>, <code>rsmp()</code>, <code>resample()</code></td></tr>
<tr><td><b>benchmarking</b></td><td>compare ≥ 1 learner(s) across ≥ 1 task(s)</td><td><code>benchmark_grid()</code>, <code>benchmark()</code></td></tr>
<tr><td><b>tuning</b></td><td>optimise the learner's hyperparameters</td><td><code>mlr3tuning</code></td></tr>
<tr><td><b>feature selection</b></td><td>look for a “better” subset of features</td><td><code>mlr3filters</code>, <code>mlr3fselect</code></td></tr></table>
<p><b>The ML pipeline</b> (slide 9):</p>
<ol><li>Task (classif./regr.)</li><li>split into training and test data</li><li>(preprocess)</li><li>set hyperparameters of the Learner</li><li><b>train model</b> on training data</li><li><b>predict</b> on test data</li><li>compare predictions with a <b>performance measure</b></li></ol>
<p>Tuning and resampling wrap around this as the <em>evaluation cycle</em>.</p>`,
        food: `<p><b>Task</b> = order ticket, <b>Learner</b> = chef with settings, <b>train</b> = practising, <b>predict</b> = cooking for new guests, <b>Measure</b> = critic's score card. <b>Resampling</b> = practice vs blind-tasting tickets, <b>benchmark</b> = cook-off of several chefs on several menus, <b>tuning</b> = best oven temperature, <b>feature selection</b> = dropping useless ingredients.</p>`,
        football: `<p><b>Task</b> = game film + what to predict, <b>Learner</b> = coordinator with scheme settings, <b>train</b> = training camp, <b>predict</b> = game day vs a new opponent, <b>Measure</b> = the GM's grading stat. <b>Resampling</b> = install film vs scrimmage tape, <b>benchmark</b> = several coordinators across several opponents, <b>tuning</b> = adjusting scheme settings, <b>feature selection</b> = which film tags matter.</p>`,
        moto: `<p><b>Task</b> = telemetry logbook + target, <b>Learner</b> = tuner with settings, <b>train</b> = dyno sessions (<b>model</b> = saved ECU map), <b>predict</b> = race day on a new track, <b>Measure</b> = stopwatch. <b>Resampling</b> = dyno runs vs sealed race laps, <b>benchmark</b> = shoot-out of tuners across tracks, <b>tuning</b> = best map settings, <b>feature selection</b> = which sensors are worth logging.</p>`,
        keyPoints: ["Benchmark = ≥ 1 learners × ≥ 1 tasks", "Pipeline: split → (preprocess) → set hyperparameters → train → predict → measure", "Tuning: mlr3tuning; feature selection: mlr3filters, mlr3fselect"],
        viz: [{ title: 'Scene: the mlr3 workflow in your lens', caption: 'Step through Task → train → model → predict → score.', mount: mountWorkflowScene },
          { title: 'mlr3 object map — click an object', caption: 'Click an R6 object to see how to create it and its fields/methods.', mount: mountObjectMap }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'version3',
        title: 'Version 3: R6, $-methods, reference semantics, mlr3verse',
        tldr: "mlr3 uses R6 objects: methods are called with $ and modify objects in place, so copying needs $clone().",
        check: { type: 'mc', q: "After l2 = l1 (two R6 learners), you call l2$train(task). What happens to l1?", code: 'l1 = lrn("classif.rpart")\nl2 = l1\nl2$train(task)\nl1$model     # ?', options: ["Nothing, l1 is an independent copy","l1 is trained too, it is the same object","l1 throws an error","l1 is reset to defaults"], answer: 1, explain: "R6 has reference semantics: l2 = l1 points to the same object. Use l1$clone(deep = TRUE) for an independent copy." },
        html: `<p>Remarks on version 3 compared to its predecessor <code>mlr</code>:</p>
<ul><li><b>Better structure</b>: numerous <b>separate packages</b> (the <em>mlr3verse</em>), enabling <b>workflow pipelines</b> (<code>mlr3pipelines</code>).</li>
<li><b>Switched from S3 to R6</b>: object-oriented, i.e. <b>data and methods are part of the same object</b>; enables <b>inheritance</b> (e.g. <code>LearnerClassifRpart</code> inherits from <code>LearnerClassif</code> ← <code>Learner</code>).</li>
<li><b>Focus on efficiency</b>, e.g. usage of <code>data.table</code>.</li></ul>
<p><b>R6 consequences you must know:</b></p>
<ul><li>Fields and methods are accessed with <code>$</code>: <code>task$nrow</code> (field), <code>learner$train(task)</code> (method call — note the parentheses).</li>
<li>Methods usually <b>modify the object in place</b>: <code>learner$train(task)</code> does not return a new learner — it fills <code>learner$model</code>. No <code>learner = learner$train(task)</code> needed.</li>
<li><b>Reference semantics</b>: <code>l2 = l1</code> does <b>not</b> copy — both names point to the same object; changing <code>l2</code> changes <code>l1</code>.
<ul><li><code>l2 = l1$clone(deep = TRUE)</code> gives an independent copy.</li>
<li>A plain <code>$clone()</code> is shallow: nested R6 objects such as the <code>$param_set</code> would still be shared.</li>
<li>Same for tasks: <code>task$filter(rows)</code> / <code>task$select(cols)</code> mutate the task itself.</li></ul></li></ul>
<p><b>The mlr3verse</b> (slide 8, meta-package <code>mlr3verse</code>):</p>
<ul><li>core <code>mlr3</code>: tasks, learners, train-test-eval, resample, benchmark;</li>
<li>learners: <code>mlr3learners</code>, <code>mlr3extralearners</code>, <code>mlr3torch</code>;</li>
<li>data: <code>mlr3db</code>, <code>mlr3oml</code>, <code>mlr3data</code>;</li>
<li>tuning: <code>mlr3tuning</code>, <code>mlr3hyperband</code>, <code>mlr3mbo</code>, <code>paradox</code> (parameter sets), <code>bbotk</code>, <code>miesmuschel</code>, <code>mlr3tuningspaces</code>;</li>
<li>feature selection: <code>mlr3filters</code>, <code>mlr3fselect</code>;</li>
<li><code>mlr3pipelines</code>; <code>mlr3measures</code>; <code>mlr3viz</code>;</li>
<li>special tasks: <code>mlr3spatiotempcv</code>, <code>mlr3cluster</code>, <code>mlr3proba</code>, <code>mlr3fairness</code>, …</li></ul>`,
        food: `<p><b>R6</b> is a chef carrying knife roll (data) and techniques (methods): <code>chef$cook()</code>. <code>l2 = l1</code> is two cooks reading <b>one recipe card</b>, so a scribble changes it for both; <code>$clone(deep = TRUE)</code> is a photocopy.</p>`,
        football: `<p><b>R6</b> is a coordinator who owns his playbook <em>and</em> his way of calling plays: <code>oc$call_play()</code>. <code>l2 = l1</code> is two coaches sharing <b>one playbook binder</b>, while <code>l1$clone(deep = TRUE)</code> photocopies it for the scout team.</p>`,
        moto: `<p><b>R6</b> is a mechanic carrying toolbox (data) <em>and</em> skills (methods), working in place: <code>$train()</code> re-maps the bike on the stand. <code>l2 = l1</code> is two mechanics sharing <b>one toolbox</b>; <code>$clone(deep = TRUE)</code> is a second stocked box, while a shallow <code>$clone()</code> still shares the drawers (<code>$param_set</code>).</p>`,
        keyPoints: ["Switched from S3 to R6: data + methods in one object, inheritance", "l2 = l1 shares one object; independent copy: l1$clone(deep = TRUE)", "Efficiency via data.table; modular mlr3verse packages enable pipelines"],
        code: [{ caption: 'Reference semantics in R6', src: 'l1 = lrn("classif.kknn")\nl2 = l1                    # NOT a copy\nl2$param_set$values$k = 3\nl1$param_set$values$k      # 3 ! (same object)\n\nl3 = l1$clone(deep = TRUE) # independent (deep) copy\nl3$param_set$values$k = 11\nl1$param_set$values$k      # still 3' }],
        viz: [{ title: 'Scene: one shared object vs a deep clone', caption: 'After l2 = l1 both names show one object; after a clone, only the copy changes.', mount: mountShareScene },
          { title: 'Reference semantics: share vs clone', caption: 'Change k via l2 and watch l1 follow, while the clone l3 stays independent.', mount: mountReference }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'dictionaries',
        title: 'Dictionaries & sugar functions',
        tldr: "Dictionaries store tasks, learners, measures and resamplings; sugar functions tsk(), lrn(), msr(), rsmp() fetch them.",
        check: { type: 'mc', q: "Which sugar function retrieves a learner from mlr_learners?", options: ["tsk()","msr()","rsmp()","lrn()"], answer: 3, explain: "lrn() accesses mlr_learners, e.g. lrn(\"classif.rpart\", cp = 0.1) also sets hyperparameters." },
        html: `<p>mlr3 keeps its building blocks in <b>dictionaries</b> = key-value stores of mlr objects:</p>
<table><tr><th>Dictionary</th><th>contains</th><th>sugar function</th></tr>
<tr><td><code>mlr_tasks</code></td><td>ML example tasks</td><td><code>tsk(.key)</code>, <code>tsks()</code></td></tr>
<tr><td><code>mlr_task_generators</code></td><td>example generators</td><td><code>tgen()</code></td></tr>
<tr><td><code>mlr_learners</code></td><td>ML algorithms</td><td><code>lrn(.key, ...)</code>, <code>lrns()</code></td></tr>
<tr><td><code>mlr_measures</code></td><td>performance measures</td><td><code>msr(.key)</code>, <code>msrs()</code></td></tr>
<tr><td><code>mlr_resamplings</code></td><td>resampling strategies</td><td><code>rsmp(.key, ...)</code>, <code>rsmps()</code></td></tr></table>
<p>Dictionaries are <b>extended by loading extension packages</b>: <code>library(mlr3learners)</code> adds e.g. <code>classif.kknn</code>, <code>classif.svm</code>, <code>classif.ranger</code> to <code>mlr_learners</code>.</p>
<p>Dictionary methods: <code>$keys(pattern = NULL)</code> (all keys matching a pattern), <code>$get(key, ...)</code> (construct object, passing “...”), <code>$mget(keys, ...)</code>, and <code>as.data.table(Dictionary)</code> (list objects with metadata).</p>
<p><b>Sugar functions</b> retrieve objects from dictionaries, set hyperparameters and assign fields <b>in one go</b>: <code>lrn("classif.rpart", cp = 0.1)</code> ≡ <code>mlr_learners$get("classif.rpart")</code> then setting <code>cp</code>. Plural versions (<code>tsks</code>, <code>lrns</code>, <code>msrs</code>, <code>rsmps</code>) return lists.</p>
<p>Example tasks in <code>mlr_tasks</code> (cheat sheet): twoclass <code>german_credit, pima, sonar, spam</code>; multiclass <code>iris, wine, zoo</code>; regression <code>mtcars, california_housing</code>.</p>`,
        food: `<p>Dictionaries are the restaurant's binders of chefs (<code>mlr_learners</code>), practice tickets (<code>mlr_tasks</code>), score cards (<code>mlr_measures</code>) and tasting protocols (<code>mlr_resamplings</code>). <code>lrn("classif.rpart", cp = 0.1)</code> means “send me the tree-chef, oven preset to 0.1”.</p>`,
        football: `<p>Dictionaries are the <b>league's catalogue of coaches and schemes</b>. <code>lrn("classif.kknn", k = 5)</code> hires the nearest-neighbour coordinator with k = 5, and loading <code>mlr3learners</code> expands the free-agent pool.</p>`,
        moto: `<p>Dictionaries are the <b>parts catalogue</b>: tuning modules, sample logbooks, timing gear and test protocols. <code>lrn("classif.rpart", cp = 0.1)</code> orders a part pre-set to 0.1, delivered but not yet fitted to any bike.</p>`,
        keyPoints: ["Sugar sets hyperparameters in one go: lrn(\"classif.rpart\", cp = 0.1)", "Plurals tsks()/lrns()/msrs()/rsmps() return lists; tgen() for task generators", "library(mlr3learners) adds learners to mlr_learners"],
        code: [{ caption: 'Browsing dictionaries', src: 'library(mlr3verse)\nmlr_learners$keys("^classif")      # all classification learners\nas.data.table(mlr_tasks)           # tasks with metadata\ntask = tsk("sonar")                # = mlr_tasks$get("sonar")\nlearner = lrn("classif.rpart", cp = 0.1)\nmeasure = msr("classif.ce")\nresampling = rsmp("cv", folds = 3)' }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'dataset',
        title: 'Example data set: vehicle type detection',
        tldr: "The running example classifies 846 vehicle silhouettes (18 numeric features) into four roughly balanced classes.",
        check: { type: 'mc', q: "What kind of task is the vehicle data set?", options: ["Binary classification","Regression","Multiclass classification with 4 classes","Clustering"], answer: 2, explain: "The target Class has bus, van, saab and opel, roughly balanced, so the task is multiclass." },
        html: `<p>The lecture's running example (OpenML data set 54, <code>vehicles.csv</code>):</p>
<ul><li><b>Classification of four vehicle types</b>: bus, van, saab and opel.</li>
<li><b>Features</b>: 18 numeric measures based on <b>silhouettes of 2D images</b> (taken from different angles), e.g. COMPACTNESS, CIRCULARITY, ELONGATEDNESS, MAX.LENGTH_ASPECT_RATIO, SCALED_VARIANCE_MINOR, …</li>
<li><b>Target</b>: vehicle type, column <code>"Class"</code>.</li>
<li>846 rows × 19 columns; classes are roughly balanced: bus 26 %, saab 26 %, opel 25 %, van 24 % → task property <b>multiclass</b>.</li></ul>
<p>Before creating the task, character columns are converted to factors: <code>read_csv("vehicles.csv") |&gt; mutate_if(is.character, as.factor)</code>.</p>`,
        food: `<p>846 <b>order tickets</b>, each with 18 silhouette measurements (ingredients) and the dish to identify (bus/van/saab/opel). Saab and opel look very similar, so expect them to be confused.</p>`,
        football: `<p>846 <b>film clips</b> of formations, each tagged with 18 measurements and one of four play families. Two families (saab, opel) are near-identical looks, so the defense confuses them most.</p>`,
        moto: `<p>A <b>border inspector</b> sorts 846 silhouette photos into bus, van, saab or opel using 18 outline measurements. Bus and van are unmistakable, but saab and opel are similar saloons and get confused.</p>`,
        keyPoints: ["Classes: bus, van, saab, opel → task property multiclass", "Target column \"Class\"; OpenML data set 54 (vehicles.csv)"]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'task',
        title: 'Building block: Task',
        tldr: "A Task bundles data, target and metadata (id, positive class): TaskClassif for classification, TaskRegr for regression.",
        check: { type: 'tf', q: "When creating an mlr3 task, you must specify the target variable.", answer: true, explain: "The task defines what to model: data plus target (e.g. TaskClassif$new(id, backend, target))." },
        html: `<p>A <b>task</b> defines <b>what should be modelled</b> within the pipeline:</p>
<ul><li>an R object (R6) storing the training (or test) <b>data</b> + metadata;</li>
<li>when creating it, the <b>target variable has to be specified</b>;</li>
<li><b>different task creators</b> per learning type: classification (<code>TaskClassif</code>), regression (<code>TaskRegr</code>), clustering, …;</li>
<li>for classification you may declare the <b>“positive” class</b> — required by some measures (confusion-matrix based ones, F1 score, AUC…), only meaningful for two-class tasks.</li></ul>
<p><b>Creating a task.</b> Lecture syntax: <code>Task*$new</code> with * = <code>Classif</code> or <code>Regr</code>, needing the data, the target name (<code>target</code>) and ideally an <code>id</code>:</p>
<div class="formula">task = TaskClassif$new(id = "vehicle", df.veh, target = "Class")</div>
<p>Cheat-sheet (modern) equivalents: <code>as_task_classif(backend, target = "Class", id = "vehicle")</code>, <code>as_task_regr(backend, target = "mpg")</code>; example tasks via <code>tsk("sonar")</code>.</p>
<p><b>What is stored?</b> Printing the task shows: <code>&lt;TaskClassif&gt; (846 x 19)</code>, Target: Class, Target classes with %, Properties: multiclass, Features (18): dbl (18) …</p>
<p><b>Useful fields/methods</b>: <code>$target_names</code>, <code>$feature_names</code>, <code>$nrow</code>, <code>$ncol</code>, <code>$class_names</code>, <code>$data(rows, cols)</code> (returns a data.table), <code>$head()</code>, <code>$truth()</code>, <code>$positive = "&lt;class&gt;"</code>.</p>
<p><b>Column roles</b> (<code>task$col_roles$&lt;role&gt; = "&lt;column&gt;"</code>): <code>feature</code>, <code>target</code>, <code>name</code> (labels for plots), <code>group</code> (block resampling), <code>stratum</code> (stratification), <code>weights_learner</code>, <code>weights_measure</code>.</p>
<p><b>Data operations</b> (modify the task in place!): <code>$select(cols)</code> (subset features), <code>$filter(rows)</code> (subset row ids), <code>$cbind(data)</code>/<code>$rbind(data)</code>, <code>$rename(from, to)</code>.</p>`,
        food: `<p>The Task is the <b>order ticket</b>: ingredient list (18 features) plus the dish that must come out (target <code>Class</code>). The positive class is the dish the critic specifically counts, and <code>$select()</code> crosses ingredients off <em>this</em> ticket instead of printing a new one.</p>`,
        football: `<p>The Task is <b>the game-film database + the question</b> on the whiteboard (“which play family is coming?” = target). The positive class is the outcome the GM tracks (“blitz”), and <code>$filter(rows)</code> cuts clips from <em>this</em> reel itself.</p>`,
        moto: `<p>The Task is the <b>telemetry logbook</b>: rows = runs, sensor columns = features, plus the column to predict (target). Pass/fail uses <code>TaskClassif</code>, lap time <code>TaskRegr</code>, and <code>$filter(rows)</code> tears pages out of <em>this</em> logbook.</p>`,
        keyPoints: ["TaskClassif$new(id, backend, target) ≡ as_task_classif(backend, target, id)", "Fields: $target_names, $feature_names, $nrow, $ncol, $data(), $positive", "$select/$filter modify the task in place"],
        code: [
          { caption: 'Lecture: creating the vehicle task', src: 'library(tidyverse)\nlibrary(mlr3verse)\n\ndf.veh = read_csv("vehicles.csv") |>\n  mutate_if(is.character, as.factor)\ntask = TaskClassif$new(id = "vehicle", df.veh, target = "Class")\n# modern equivalent:\ntask = as_task_classif(df.veh, target = "Class", id = "vehicle")\ntask\n#> <TaskClassif> (846 x 19)\n#> * Target: Class\n#> * Target classes: bus (26%), saab (26%), opel (25%), van (24%)\n#> * Properties: multiclass\n#> * Features (18):\n#>   - dbl (18): CIRCULARITY, COMPACTNESS, ...' },
          { caption: 'Inspecting a task & setting the positive class', src: 'task$target_names    # "Class"\ntask$feature_names   # 18 names\ntask$nrow            # 846\ntask$data(rows = 1:3, cols = c("Class", "COMPACTNESS"))\n\npima = tsk("pima")         # twoclass\npima$positive = "pos"      # needed for TPR, F1, AUC ...\n# or: as_task_classif(df, target = "diabetes", positive = "pos")' }
        ]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'learner',
        title: 'Building block: Learner (mlr3learners vs mlr3extralearners)',
        tldr: "A Learner is the abstract hull of a model plus its hyperparameter space, created with lrn().",
        check: { type: 'mc', q: "Where do you find a cherry-picked set of popular learners like kknn, ranger and xgboost?", options: ["mlr3learners","mlr3extralearners","mlr3viz","mlr3tuning"], answer: 0, explain: "mlr3learners holds one implementation per popular method; everything else is in mlr3extralearners." },
        html: `<p>The <b>learner</b> is an <b>“abstract hull” of the model</b>:</p>
<ul><li>by default, algorithms are configured according to their <b>underlying R implementation</b> (with some exceptions);</li>
<li>it also contains information about the <b>space of its (tunable) hyperparameters</b>;</li>
<li>learners live either in <code>mlr3learners</code> or in <code>mlr3extralearners</code> (searchable table: <code>mlr3extralearners.mlr-org.com/articles/learners/list_learners.html</code> — columns Name, Class, ID, mlr3 package, packages, properties, feature types, predict types).</li></ul>
<ul><li><b>mlr3learners</b> = a <b>“cherry-picked” list</b> with <b>one implementation per popular method</b>: linear &amp; logistic regression, k-nearest neighbours, SVMs, gradient boosting, random forests, …</li>
<li><b>All other learners</b> are in <b>mlr3extralearners</b>, which must be installed <b>from GitHub</b>: <code>remotes::install_github("mlr-org/mlr3extralearners")</code>.</li>
<li>Basic learners like <code>classif.rpart</code>, <code>regr.rpart</code>, <code>classif.featureless</code> ship with core <code>mlr3</code>.</li></ul>
<p><b>Creating a learner</b>: unified syntax <code>lrn("*.name")</code>, * = <code>classif</code> or <code>regr</code>; <b>name = the algorithm's function name within the interfaced R package</b> (e.g. <code>kknn</code> from package kknn, <code>svm</code> from e1071, <code>rpart</code>).</p>
<p><b>What's stored?</b> Printing <code>lrn("classif.kknn")</code>:</p>
<div class="formula">&lt;LearnerClassifKKNN&gt; (classif.kknn): k-Nearest-Neighbor<br>* Model: -<br>* Parameters: k=7<br>* Packages: mlr3, mlr3learners, and kknn<br>* Predict Types: [response] and prob<br>* Feature Types: logical, integer, numeric, factor, and ordered<br>* Properties: multiclass and twoclass</div>
<p><code>Model: -</code> → not trained yet. <code>[response]</code> in brackets = the currently active predict type.</p>`,
        food: `<p>The learner is a <b>chef</b> from the catalogue: one cooking method, adjustable settings and an empty notebook (<code>Model: -</code>). <b>mlr3learners</b> is the core brigade with one star chef per cuisine; <b>mlr3extralearners</b> is the outside agency (GitHub).</p>`,
        football: `<p>The learner is a <b>coordinator</b> from the league catalogue: a scheme, adjustable settings (hyperparameters), and no game plan installed before camp (<code>Model: -</code>). <b>mlr3learners</b> is the core staff, <b>mlr3extralearners</b> the free-agent pool (GitHub install).</p>`,
        moto: `<p>The learner is a <b>tuner from the parts catalogue</b>: one method, adjustable settings and readable sensor types, with nothing flashed yet (<code>Model: -</code>). <b>mlr3learners</b> are factory-supported kits; <b>mlr3extralearners</b> are aftermarket kits from GitHub.</p>`,
        keyPoints: ["lrn(\"classif.name\") / lrn(\"regr.name\"); name = function name in interfaced package", "mlr3learners: cherry-picked core, one per popular method (kknn, svm, ranger…)", "mlr3extralearners: everything else, installed from GitHub"],
        code: [{ caption: 'Lecture: creating learners', src: 'library(mlr3learners)\n\nlrn.lm    = lrn("regr.lm")\nlrn.rpart = lrn("classif.rpart")\nlrn.svm   = lrn("classif.svm")\nlrn.knn   = lrn("classif.kknn")\n\n# extra learners (not on CRAN):\n# remotes::install_github("mlr-org/mlr3extralearners")' }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'hyperparameters',
        title: 'Hyperparameters: $param_set',
        tldr: "Hyperparameters live in $param_set; assigning a whole list to $values overwrites all set values, $values$k updates one.",
        check: { type: 'mc', q: "lrn.knn$param_set$values = list(k = 5) does what?", options: ["Adds k = 5 and keeps other set values","Trains the model with k = 5","Changes the default of k permanently in the package","Overwrites all previously set values with just k = 5"], answer: 3, explain: "Assigning a list replaces all set values. Use $values$k = 5 to change only k." },
        html: `<p>Information on a learner's hyperparameters is in <code>$param_set</code> (a <code>paradox</code> ParamSet); <code>$param_set$data</code> lists them as a table:</p>
<table><tr><th>id</th><th>class</th><th>lower</th><th>upper</th><th>levels</th><th>storage</th></tr>
<tr><td>k</td><td>ParamInt</td><td>1</td><td>Inf</td><td></td><td>integer</td></tr>
<tr><td>distance</td><td>ParamDbl</td><td>0</td><td>Inf</td><td></td><td>numeric</td></tr>
<tr><td>kernel</td><td>ParamFct</td><td>NA</td><td>NA</td><td>10 levels</td><td>character</td></tr>
<tr><td>scale</td><td>ParamLgl</td><td>NA</td><td>NA</td><td>TRUE/FALSE</td><td>logical</td></tr>
<tr><td>ykernel</td><td>ParamUty</td><td>NA</td><td>NA</td><td></td><td>list</td></tr>
<tr><td>store_model</td><td>ParamLgl</td><td>NA</td><td>NA</td><td>TRUE/FALSE</td><td>logical</td></tr></table>
<p>Parameter classes: <b>ParamInt</b> (integer), <b>ParamDbl</b> (real), <b>ParamFct</b> (categorical, levels), <b>ParamLgl</b> (logical), <b>ParamUty</b> (untyped, anything). Bounds = allowed range — mlr3 checks values against them.</p>
<p><b>Setting values</b>:</p>
<ul><li><code>lrn.knn$param_set$values = list(k = 5)</code> — assigns a named list; <b>overwrites all previously set parameters</b> (cheat sheet!).</li>
<li><code>lrn.knn$param_set$values$k = 5</code> — updates a <b>single</b> hyperparameter.</li>
<li><code>lrn("classif.kknn", k = 5)</code> — set at construction via sugar.</li>
<li><code>lrn.knn$param_set$get_values()</code> — shows current values (<code>$k [1] 5</code>); the print now says <code>Parameters: k=5</code>.</li></ul>
<div class="note">Hyperparameters = set by <em>you</em> before training (k in kNN, cp/maxdepth/minsplit in rpart). Parameters = learned <em>by the model</em> during training (split points, weights).</div>`,
        food: `<p><code>$param_set</code> is the <b>control panel on the chef's station</b>: each knob has a type (integer dial, real dial, selector, on/off switch) and a min/max range. <code>values = list(k = 5)</code> resets the whole panel and sets only k; <code>values$k = 5</code> turns one knob.</p>`,
        football: `<p><code>$param_set</code> is the coordinator's <b>scheme settings sheet</b>: integer, real, categorical and yes/no settings. <code>values = list(k = 5)</code> replaces the whole sheet with one line; <code>values$k = 5</code> changes only that line.</p>`,
        moto: `<p><code>$param_set</code> is the <b>ECU settings sheet</b>: sprocket teeth (<code>ParamInt</code>), ignition advance (<code>ParamDbl</code>), riding mode (<code>ParamFct</code>), traction control on/off (<code>ParamLgl</code>), each with bounds. <code>values = list(k = 5)</code> flashes a fresh base map with everything else back to stock; <code>values$k = 5</code> tweaks one cell.</p>`,
        keyPoints: ["$param_set$data: id, class (ParamInt/Dbl/Fct/Lgl/Uty), lower, upper, levels", "Set at construction: lrn(\"classif.kknn\", k = 5); check via $get_values()", "Hyperparameters (set by user) ≠ model parameters (learned)"],
        code: [{ caption: 'Lecture: inspecting and setting kNN hyperparameters', src: 'lrn.knn$param_set$data |> as_tibble()\n#   id          class    lower upper ...\n# 1 k           ParamInt     1   Inf\n# 2 distance    ParamDbl     0   Inf\n# 3 kernel      ParamFct    NA    NA\n# 4 scale       ParamLgl    NA    NA\n# 5 ykernel     ParamUty    NA    NA\n# 6 store_model ParamLgl    NA    NA\n\nlrn.knn$param_set$values = list(k = 5)\nlrn.knn$param_set$get_values()\n#> $k\n#> [1] 5\nlrn.knn          # * Parameters: k=5\n\nlrn.rpart = lrn("classif.rpart")\nlrn.rpart$param_set$values$cp = 0.05   # change one value only' }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'model-vs-learner',
        title: 'Model ≠ Learner',
        tldr: "The learner is the abstract algorithm with hyperparameters; the model is what it learns from training data.",
        check: { type: 'mc', q: "What is learner$model before $train() is called?", options: ["The default model","NULL","A copy of the task","The hyperparameter list"], answer: 1, explain: "The model only exists after training; before that, learner$model is NULL." },
        html: `<table><tr><th>Learner</th><th>(Classification / regression) model</th></tr>
<tr><td>abstract concept of the actual model</td><td>trained learner based on actual data</td></tr>
<tr><td>allows the user to set <b>hyperparameter(s)</b></td><td>automatically learns its own <b>(internal) parameters</b>, e.g. the splits of a decision tree or a neural network's weights</td></tr>
<tr><td>exists before any data are seen</td><td>has learned a <b>mapping</b> (relationship) from the <b>training (!)</b> data's features to the target</td></tr>
<tr><td></td><td>needed for making actual predictions (on test data)</td></tr></table>
<p>In mlr3 the model lives <b>inside</b> the learner object: <code>learner$model</code> is <code>NULL</code> before training and holds the fitted object (e.g. an <code>rpart</code> tree) afterwards.</p>`,
        food: `<p>The learner is the chef's job description plus station settings; the model is the <b>chef's notes</b> after practising (“if ELONGATEDNESS &lt; 41.5 and …, it's a bus”). Two restaurants (tasks) give two different notebooks.</p>`,
        football: `<p>The learner is the coordinator and his scheme settings before camp; the model is the <b>game plan installed</b> from <em>this</em> opponent's tape. New opponent's film (new task) means a new game plan.</p>`,
        moto: `<p>The learner is the tuner plus his settings sheet; the model is the <b>ECU map saved after dyno sessions on THIS bike</b>. Different bike, different map: you race on the map, not on the tuner.</p>`,
        viz: [{ title: 'Learner lifecycle: what changes at each call?', caption: 'Step through which object each call changes (dashed = NULL).', mount: mountLifecycle }],
        keyPoints: ["Model holds learned internal parameters (tree splits, network weights)", "learner$model is NULL before $train()"]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'train',
        title: 'Building block: Train ($train, $model, row_ids)',
        tldr: "learner$train(task, row_ids) fits the model in place and stores it in learner$model.",
        check: { type: 'tf', q: "learner$train(task) returns a new trained learner and leaves the original unchanged.", answer: false, explain: "It modifies the learner in place and fills learner$model." },
        html: `<p>Train with the learner's <code>$train()</code> method; it <b>only requires the task</b> (and the learner). The model is stored in the learner's <code>$model</code> element, which is <b>empty (NULL) before training</b>:</p>
<div class="formula">lrn.rpart$model &nbsp;→ NULL<br>lrn.rpart$train(task = task)<br>lrn.rpart$model &nbsp;→ n= 846, node), split, n, loss, yval, (yprob) …</div>
<p>To train only on part of the data, pass <b>row ids</b>: <code>learner$train(task, row_ids = train_set)</code>. Two ways to create the split:</p>
<ul><li>cheat sheet: <code>train_set = sample(task$nrow, 0.8 * task$nrow)</code>; <code>test_set = setdiff(seq_len(task$nrow), train_set)</code>;</li>
<li><code>splits = partition(task, ratio = 0.67)</code> → <code>splits$train</code>, <code>splits$test</code>: a plain random split, default ratio 0.67.</li>
<li>Stratification: since mlr3 0.21 (incl. 1.x) <code>partition(task, ratio = 0.67)</code> has no <code>stratify</code> argument and stratifies only if the task has a <code>stratum</code> column role (e.g. <code>task$set_col_roles("Class", add_to = "stratum")</code>). Up to mlr3 0.20 the signature was <code>partition(task, ratio = 0.67, stratify = TRUE)</code>, i.e. it stratified by the target by default. Check <code>?partition</code> for your version.</li></ul>
<div class="formula" data-label="partition(): split sizes" data-tex="|\\text{train}| \\approx \\text{ratio}\\cdot n = 0.67 \\cdot 846 \\approx 567, \\qquad |\\text{test}| = n - |\\text{train}|">|train| ≈ ratio · n = 0.67 · 846 ≈ 567, |test| = n − |train|</div>
<div class="formula" data-label="rpart node loss (misclassified if predicting the majority class)" data-tex="\\text{loss} = n_{\\text{node}} - n_{\\text{majority}} = 846 - 218 = 628">loss = n_node − n_majority = 846 − 218 = 628</div>
<p><b>Reading the trained rpart model</b> (vehicle data):</p>
<ul><li><code>1) root 846 628 bus (0.258 0.251 0.257 0.235)</code> = node 1 has 846 obs, <b>loss = 628 misclassified</b> if predicting the majority class bus (846 − 218 buses), followed by class probabilities (bus, opel, saab, van).</li>
<li><code>2) ELONGATEDNESS&lt; 41.5 382 234 saab …</code> = left child.</li>
<li><code>*</code> marks a <b>terminal node</b> (leaf).</li>
<li>Child numbering: node <i>n</i> has children 2<i>n</i> and 2<i>n</i>+1.</li></ul>`,
        food: `<p><code>$train()</code> is the chef <b>practising</b> on the training tickets: the notebook (<code>$model</code>) is blank before and filled after. <code>row_ids</code> picks the practice tickets; the rest wait for the blind tasting.</p>`,
        football: `<p><code>$train()</code> is <b>training camp</b>: the game-plan folder (<code>$model</code>) is empty before and installed after. <code>row_ids = splits$train</code> is the film the staff may study; scrimmage tape stays locked away so the grade is honest.</p>`,
        moto: `<p><code>$train()</code> is the <b>dyno session</b>: no map before (<code>$model</code> = <code>NULL</code>), the map sits in the ECU after. <code>row_ids = splits$train</code> are the runs put on the dyno; <code>partition()</code> only draws run numbers and doesn't touch the logbook.</p>`,
        keyPoints: ["partition(task, ratio = 0.67) returns list(train, test) row ids", "mlr3 ≥ 0.21: no stratify argument; stratifies only via a stratum column role (≤ 0.20: stratify = TRUE by default)", "rpart print: node), split, n, loss, yval, (yprob); * = leaf"],
        code: [{ caption: 'Lecture + cheat sheet: training', src: 'lrn.rpart = lrn("classif.rpart")\nlrn.rpart$model          # NULL\nlrn.rpart$train(task = task)\nlrn.rpart$model\n#> n= 846\n#> 1) root 846 628 bus (0.2577 0.2506 0.2565 0.2352)\n#>   2) ELONGATEDNESS< 41.5 382 234 saab (...)\n#>     4) MAX.LENGTH_ASPECT_RATIO< 7.5 107 21 bus (...) *\n#>   ...\n\n# train on a subset only\ntrain_set = sample(task$nrow, 0.8 * task$nrow)\ntest_set  = setdiff(seq_len(task$nrow), train_set)\nlrn.rpart$train(task, row_ids = train_set)' }],
        viz: [{ title: 'Scene: partition() sends row_ids into train and test', caption: 'Re-run partition(): an unstratified random draw, so the class mix fluctuates.', mount: mountPartitionScene },
          { title: 'Train & predict, step by step', caption: 'A depth-1 Gini split is fit on TRAIN rows only, then predicts TEST rows.', mount: mountTrainPredict }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'predict',
        title: 'Building block: Predict (known vs unknown targets)',
        tldr: "$predict(task) gives predictions with known truth; $predict_newdata(df) predicts unknown data, so truth is NA.",
        check: { type: 'mc', q: "Why can't you score predictions from $predict_newdata() on data without the target?", code: 'pred = lrn.rpart$predict_newdata(newdata = df.veh[, -ncol(df.veh)])\npred', options: ["The truth column is NA","The model is not trained","Hyperparameters are reset","It only returns probabilities"], answer: 0, explain: "Without true target values, no performance measure can be computed." },
        html: `<p>At this stage <b>all parameters and hyperparameters of the model are fixed</b>. The model is applied to (usually unknown) test data to predict the target from the features:</p>
<ul><li>classification: predict <b>class labels</b> or <b>class probabilities</b>;</li><li>regression: predict a <b>numeric</b> target.</li></ul>
<p>Two ways:</p>
<ul><li><b>on a task</b>: <code>pred.task = lrn.rpart$predict(task)</code> (optionally <code>row_ids = test_set</code>) — the task contains the true target → the Prediction has a filled <code>truth</code> column;</li>
<li><b>on new data</b>: <code>pred = lrn.rpart$predict_newdata(newdata = df.veh[, -ncol(df.veh)])</code> — a data.frame without the target → <code>truth</code> is <code>&lt;NA&gt;</code>.</li></ul>
<div class="formula">&lt;PredictionClassif&gt; for 846 observations:<br>row_ids truth response<br>1 van van<br>3 saab opel &nbsp;← an error</div>
<p>Without the truth column you can still use the predictions — but you <b>cannot compute performance</b> on them.</p>`,
        food: `<p><code>$predict(task)</code> is cooking for guests whose order you can check against the ticket (truth known). <code>$predict_newdata()</code> serves <b>brand-new guests</b> with no reference ticket (truth = NA), and the recipe stays frozen.</p>`,
        football: `<p><code>$predict(task, row_ids = test)</code> is a <b>scrimmage</b> against tape where the staff knows the play actually run. <code>$predict_newdata()</code> is <b>game day vs a new opponent</b>: nobody hands you the answers (truth = NA).</p>`,
        moto: `<p><code>$predict(task, row_ids = test)</code> is <b>qualifying with official timing</b>, so predictions can be checked. <code>$predict_newdata()</code> is <b>race day on a new track</b>: no official result yet (truth = NA), so nothing can be timed.</p>`,
        keyPoints: ["Pass row_ids = test_set to predict only the test rows", "All (hyper)parameters are fixed when predicting", "No truth → no performance measure possible"],
        code: [{ caption: 'Lecture: predicting', src: 'pred.task = lrn.rpart$predict(task)\npred.task\n#> <PredictionClassif> for 846 observations:\n#>  row_ids truth response\n#>        1   van      van\n#>        3  saab     opel\n\npred = lrn.rpart$predict_newdata(newdata = df.veh[, -ncol(df.veh)])\npred\n#>  row_ids truth response\n#>        1  <NA>      van' }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'probabilities',
        title: 'Class probabilities & thresholds',
        tldr: "Set predict_type = \"prob\" (then re-train) for class probabilities; $set_threshold() changes labels without re-training.",
        check: { type: 'tf', q: "After changing a learner's predict_type to \"prob\", you have to re-train before predicting.", answer: true, explain: "Changes to the learner require re-training. Changing the threshold on a Prediction does not." },
        html: `<p>To get class probabilities the <b>predict type</b> must be <code>"prob"</code> — ideally declared when constructing the learner: <code>lrn("classif.rpart", predict_type = "prob")</code>. Default is <code>"response"</code> (class labels only).</p>
<div class="formula">lrn.rpart$predict_type &nbsp;→ "response"<br>lrn.rpart$predict_type = "prob"<br>lrn.rpart$train(task = task) &nbsp;# re-train!</div>
<p>The lecture stresses: <b>changes to the learner require re-training the model</b>.</p>
<p>Afterwards predictions contain extra columns <code>prob.bus prob.opel prob.saab prob.van</code>, e.g. row 3: truth saab, response opel, prob.opel ≈ 0.58, prob.saab ≈ 0.42 (= the leaf's class proportions — node 10 of the tree).</p>
<p>For regression, <code>predict_type = "se"</code> extracts standard errors (if supported). The learner print lists supported types: <code>Predict Types: [response] and prob</code>.</p>
<div class="formula" data-label="Probabilities sum to 1 (rpart: leaf class proportions)" data-tex="\\sum_{k=1}^{g} \\hat{\\pi}_k(\\mathbf{x}) = 1, \\qquad \\hat{\\pi}_k(\\mathbf{x}) = \\frac{n_{k,\\text{leaf}}}{n_{\\text{leaf}}} \\quad \\text{e.g. } 0.58 + 0.42 = 1">Σₖ π̂ₖ(x) = 1, π̂ₖ(x) = n_k,leaf / n_leaf (e.g. 0.58 + 0.42 = 1)</div>
<div class="formula" data-label="Threshold rule ($set_threshold(t), binary)" data-tex="\\hat{y} = \\begin{cases} \\text{positive} & \\text{if } \\hat{\\pi}_{\\text{pos}}(\\mathbf{x}) > t \\\\ \\text{negative} & \\text{otherwise} \\end{cases} \\qquad (t = 0.5 \\text{ by default})">ŷ = positive if π̂_pos(x) &gt; t, else negative (t = 0.5 by default)</div>
<p><b>Thresholds</b> (binary):</p>
<ul><li>response = positive class if prob.positive exceeds the threshold (default 0.5; an exact tie is broken randomly);</li>
<li><code>prediction$set_threshold(0.3)</code> changes the responses (and thus confusion matrix and measures) <em>without</em> re-training;</li>
<li>lower threshold → more positives → higher TPR but higher FPR.</li></ul>`,
        food: `<p><code>"response"</code>: the chef names the dish; <code>"prob"</code>: “58 % opel, 42 % saab”. The <b>threshold</b> is how sure the chef must be before declaring “contains nuts”: a lower bar flags more dishes, with more false alarms.</p>`,
        football: `<p><code>"response"</code> is the call “run!”; <code>"prob"</code> is “72 % run, 28 % pass”. The <b>threshold</b> is how confident the coordinator must be before calling the run blitz: at 0.3 he stops more runs (higher TPR) but gets burned by more play-action (higher FPR).</p>`,
        moto: `<p><code>"response"</code> says “this bike will fail”; <code>"prob"</code> says “72 % fail, 28 % pass”, and switching the format needs another dyno run (re-train). The <b>threshold</b> is how sure the inspector must be before pulling a bike: at 0.3 more failures are caught (higher TPR) but more good bikes go home (higher FPR), with no new dyno run.</p>`,
        keyPoints: ["Default \"response\"; regression also offers \"se\" (standard errors)", "Columns prob.<class> sum to 1 (rpart: leaf class proportions)", "Lower threshold → more positives: higher TPR, higher FPR"],
        code: [{ caption: 'Lecture: class probabilities', src: 'lrn.rpart$predict_type          # "response"\nlrn.rpart$predict_type = "prob"\nlrn.rpart$train(task = task)    # re-train the model\npred.task = lrn.rpart$predict(task)\npred.task\n#>  row_ids truth response   prob.bus  prob.opel  prob.saab  prob.van\n#>        1   van      van 0.04310345 0.01724138 0.02586207 0.9137931\n#>        3  saab     opel 0.00000000 0.57727273 0.42272727 0.0000000' }],
        viz: [{ title: 'Histogram: prob.pos per true class + threshold', caption: 'Drag t: the bars never move, only the cut, trading FN for FP.', mount: mountProbHist },
          { title: 'Threshold widget: $set_threshold()', caption: 'Drag t and watch the confusion matrix and error rates change without re-training.', mount: mountThreshold }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'results',
        title: 'Accessing prediction results & the confusion matrix',
        tldr: "as.data.table(pred) or pred fields expose predictions; the confusion matrix shows which classes get mixed up.",
        check: { type: 'mc', q: "In a confusion matrix, what do the diagonal entries count?", options: ["Misclassified observations","Class probabilities","Correctly classified observations","Missing predictions"], answer: 2, explain: "Diagonal = correct predictions (624 of 846 here); off-diagonal entries show which classes get confused." },
        html: `<p>Use <code>as.data.table(pred)</code> to get the actual predictions as a plain table (<code>row_ids, truth, response, prob.*</code>), removing the extra object information. Fields: <code>pred$truth</code>, <code>pred$response</code>, <code>pred$prob</code> (matrix, one column per class), <code>pred$row_ids</code>, <code>pred$confusion</code>.</p>
<p>A <b>confusion matrix</b> is a frequency table of all pairs (true, predicted). It gives a quick systematic overview, e.g. “class A is often predicted as class B”. Lecture code:</p>
<div class="formula">pred.task |&gt; as.data.table() |&gt; select(truth, response) |&gt; table()</div>
<table><tr><th>truth \\ response</th><th>bus</th><th>opel</th><th>saab</th><th>van</th></tr>
<tr><td>bus</td><td><b>206</b></td><td>3</td><td>1</td><td>8</td></tr>
<tr><td>opel</td><td>11</td><td><b>166</b></td><td>23</td><td>12</td></tr>
<tr><td>saab</td><td>23</td><td>112</td><td><b>62</b></td><td>20</td></tr>
<tr><td>van</td><td>0</td><td>3</td><td>6</td><td><b>190</b></td></tr></table>
<p>Diagonal = correct (624 of 846). Saab is most often confused with opel (112!).</p>
<div class="formula" data-label="Accuracy straight from the confusion matrix C" data-tex="\\mathrm{acc} = \\frac{\\operatorname{tr}(C)}{n} = \\frac{\\sum_k C_{kk}}{\\sum_{k,l} C_{kl}} = \\frac{206 + 166 + 62 + 190}{846} = \\frac{624}{846} \\approx 0.74">acc = trace(C)/n = (206+166+62+190)/846 = 624/846 ≈ 0.74</div>
<div class="trap">Orientation: the lecture's <code>table(truth, response)</code> has truth in rows. <code>pred$confusion</code> in mlr3 prints <b>response in rows, truth in columns</b>. Always read the dimnames.</div>`,
        food: `<p><code>as.data.table(pred)</code> is the <b>plain list of plates</b>: ticket number, ordered, served, the chef's confidence. The confusion matrix is the critic's tally “ordered X, got Y”: 112 guests who ordered saab got opel.</p>`,
        football: `<p><code>as.data.table(pred)</code> is the <b>call sheet log</b>: play number, what the offense ran (truth), what we called (response), our confidence. The confusion matrix is the film-room tally “they ran X, we called Y”: 112 saab plays were read as opel.</p>`,
        moto: `<p><code>as.data.table(pred)</code> is the <b>lap sheet</b>: bike number, official result (truth), predicted result (response), confidence (prob.*). The confusion matrix is the scrutineer's tally “was X, called Y”, and <code>pred$confusion</code> lists the called result in rows.</p>`,
        keyPoints: ["Fields: pred$truth, $response, $prob, $row_ids, $confusion", "Diagonal = correct: 624 of 846; saab predicted as opel 112 times", "pred$confusion: rows = response; lecture table(): rows = truth"],
        code: [{ caption: 'Accessing results', src: 'as.data.table(pred.task)\npred.task$response[1:5]\nhead(pred.task$prob)\npred.task$confusion\n\n# lecture version (truth in rows)\npred.task |>\n  as.data.table() |>\n  select(truth, response) |>\n  table()' }],
        viz: [{ title: 'Read the lecture\'s confusion matrix', caption: 'Click any cell to see what that count means.', mount: mountConfusion }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'performance',
        title: 'Building block: Performance ($score, msr, mlr_measures)',
        tldr: "prediction$score(msr(...)) computes measures like classif.ce and classif.acc; it needs the true target values.",
        check: { type: 'mc', q: "222 of 846 vehicles are misclassified. What is classif.ce?", options: ["0.74","0.26","222","0.5"], answer: 1, explain: "ce = wrong / n = 222/846 ≈ 0.26; acc = 1 − ce ≈ 0.74." },
        html: `<p><b>Performance measures</b> assess the model's quality by quantifying the differences between predicted and true target values:</p>
<div class="formula">pred.task$score(msr("classif.ce")) &nbsp;→ classif.ce 0.2624113<br>pred.task$score(msrs(c("classif.ce", "classif.acc"))) &nbsp;→ 0.2624113 &nbsp;0.7375887</div>
<div class="formula" data-label="Classification error (classif.ce)" data-tex="\\mathrm{ce} = \\frac{1}{n}\\sum_{i=1}^{n} \\mathbb{I}\\left[\\,y^{(i)} \\neq \\hat{y}^{(i)}\\right] = \\frac{222}{846} \\approx 0.26">ce = (1/n) Σ I[y⁽ⁱ⁾ ≠ ŷ⁽ⁱ⁾] = 222/846 ≈ 0.26</div>
<div class="formula" data-label="Accuracy (classif.acc)" data-tex="\\mathrm{acc} = \\frac{1}{n}\\sum_{i=1}^{n} \\mathbb{I}\\left[\\,y^{(i)} = \\hat{y}^{(i)}\\right] = 1 - \\mathrm{ce} = \\frac{624}{846} \\approx 0.74">acc = 1 − ce = 624/846 ≈ 0.74</div>
<div class="formula" data-label="Binary rates (positive class declared)" data-tex="\\mathrm{TPR} = \\frac{TP}{TP + FN}, \\qquad \\mathrm{FPR} = \\frac{FP}{FP + TN}, \\qquad \\mathrm{precision} = \\frac{TP}{TP + FP}, \\qquad F_1 = \\frac{2\\,\\mathrm{precision}\\cdot\\mathrm{TPR}}{\\mathrm{precision} + \\mathrm{TPR}}">TPR = TP/(TP+FN), FPR = FP/(FP+TN), precision = TP/(TP+FP), F1 = 2·prec·TPR/(prec+TPR)</div>
<p>Without an argument, <code>$score()</code> uses the default measure (<code>classif.ce</code> for classification, <code>regr.mse</code> for regression).</p>
<p><b>Performance can only be measured if true target values are known</b> (not on <code>predict_newdata()</code> output without truth).</p>
<p><b>Which measures exist?</b> <code>mlr_measures |&gt; as.data.table()</code> lists key, task_type, packages, predict_type, task_properties:</p>
<table><tr><th>key</th><th>predict_type</th><th>task_properties</th></tr>
<tr><td>classif.acc</td><td>response</td><td></td></tr><tr><td>classif.auc</td><td>prob</td><td>twoclass</td></tr>
<tr><td>classif.bacc</td><td>response</td><td></td></tr><tr><td>classif.bbrier</td><td>prob</td><td>twoclass</td></tr>
<tr><td>classif.ce</td><td>response</td><td></td></tr><tr><td>classif.costs</td><td>response</td><td></td></tr>
<tr><td>classif.dor</td><td>response</td><td>twoclass</td></tr><tr><td>classif.fbeta</td><td>response</td><td>twoclass</td></tr></table>
<p>So e.g. <b>AUC needs predict_type "prob" and a two-class task</b>. Regression: <code>regr.rmse</code>, <code>regr.mse</code>, <code>regr.mae</code>, …</p>
<div class="note">Scoring on the same rows you trained on (as the lecture does with <code>$predict(task)</code>) gives the <b>training error</b> — optimistic. Honest estimates need a held-out test set or resampling (next lectures).</div>`,
        food: `<p>The Measure is the <b>critic's score card</b>: share of wrong plates (ce) or right plates (acc). Only plates with a known ticket can be scored, and grading the practised dishes gives a flattering score.</p>`,
        football: `<p>The Measure is <b>the stat the GM grades the coordinator by</b>: missed-call rate (ce), hit rate (acc), or RMSE for yards. Stats need the real outcome on tape, and grading on plays studied in camp pads the stats.</p>`,
        moto: `<p>The Measure is the <b>stopwatch</b>: ce = share of bikes misjudged, acc = share judged right, RMSE = typical lap-time miss. No official result means nothing to time, and timing the map on its own tuning runs gives a flattering lap.</p>`,
        viz: [{ title: 'One prediction, many measures', caption: 'Eight measures score one prediction; click a bar for its formula.', mount: mountMeasures }],
        keyPoints: ["ce = wrong / n = 222/846 ≈ 0.26; acc = 1 − ce", "Several at once: msrs(c(...)); default classif.ce / regr.mse", "auc needs predict_type \"prob\" + twoclass; training-row scores are optimistic"],
        code: [{ caption: 'Lecture: scoring and listing measures', src: 'pred.task$score(msr("classif.ce"))\n#> classif.ce\n#>  0.2624113\npred.task$score(msrs(c("classif.ce", "classif.acc")))\n#>  classif.ce classif.acc\n#>   0.2624113   0.7375887\n\nmlr_measures |>\n  as.data.table() |>\n  head(8L)' }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'workflow',
        title: 'The canonical workflow (+ resample & benchmark preview)',
        tldr: "The canonical mlr3 workflow is tsk → lrn → partition → $train → $predict → $score.",
        check: { type: 'tf', q: "Creating the task and creating the learner can happen in either order.", answer: true, explain: "Steps 1 and 2 are independent; training, predicting and scoring have a strict order after that." },
        html: `<p>Put together (cheat-sheet example on <code>tsk("sonar")</code>):</p>
<ol><li><code>tsk()</code> / <code>as_task_classif()</code> — the task</li><li><code>lrn()</code> — the learner (+ hyperparameters, predict_type)</li><li><code>partition()</code> / <code>sample()</code> — train/test row ids</li><li><code>$train(task, row_ids = train)</code></li><li><code>$predict(task, row_ids = test)</code></li><li><code>$score(msr(...))</code></li></ol>
<p>Steps 1 and 2 are independent (either order), but everything else has a strict dependency order — and any change to the learner after step 4 requires re-training.</p>
<p><b>Preview from the cheat sheet</b> (covered in depth in later modules):</p>
<ul><li><b>Resampling</b>: <code>rsmp("holdout", ratio)</code>, <code>rsmp("cv", folds)</code>, <code>rsmp("repeated_cv", folds, repeats)</code>, <code>rsmp("subsampling", repeats, ratio)</code>, <code>rsmp("bootstrap", repeats, ratio)</code>, <code>rsmp("custom")</code> + <code>$instantiate(task, train = list(...), test = list(...))</code>.</li>
<li><code>rr = resample(task, learner, resampling)</code> → ResampleResult; <code>rr$score()</code> (per iteration), <code>rr$aggregate()</code> (mean), <code>rr$filter(iters)</code>.</li>
<li><code>design = benchmark_grid(tasks, learners, resamplings)</code>; <code>bmr = benchmark(design)</code>; <code>bmr$aggregate()</code>, <code>bmr$score()</code>, <code>bmr$filter()</code>, <code>bmr$combine()</code>.</li>
<li><code>mlr3viz::autoplot(object)</code>; error handling via <code>learner$encapsulate("evaluate", fallback = lrn("classif.featureless"))</code>; parallelisation via <code>future::plan()</code>; logging via <code>lgr</code>.</li></ul>`,
        food: `<p>Kitchen routine: ticket (tsk) → chef (lrn) → practice vs blind-tasting tickets (partition) → practise (train) → cook the tasting dishes (predict) → critic scores (score). A changed oven setting means practising again.</p>`,
        football: `<p>Week routine: film + question (tsk) → coordinator (lrn) → install vs scrimmage tape (partition) → camp (train) → scrimmage calls (predict) → GM's grade (score). A <b>benchmark</b> is several coordinators on several opponents under the same scrimmage protocol.</p>`,
        moto: `<p>Pit routine: logbook (<code>tsk</code>) → tuner (<code>lrn</code>) → dyno vs race runs (<code>partition</code>) → dyno (<code>$train</code>) → race (<code>$predict</code>) → stopwatch (<code>$score</code>). <code>resample()</code> is several dyno/race rounds with rotating laps; <code>benchmark()</code> is a shoot-out of tuners across tracks.</p>`,
        keyPoints: ["tsk and lrn are independent; after that the order is strict", "Changing the learner after $train() requires re-training", "Preview: resample(task, learner, rsmp(\"cv\", folds = 3)); benchmark(benchmark_grid(...))"],
        code: [
          { caption: 'Cheat sheet: train & predict example', src: 'task = tsk("sonar")\nlearner = lrn("classif.rpart")\ntrain_set = sample(task$nrow, 0.8 * task$nrow)\ntest_set = setdiff(seq_len(task$nrow), train_set)\nlearner$train(task, row_ids = train_set)\nprediction = learner$predict(task, row_ids = test_set)\nprediction$score()\n#> classif.ce\n#> 0.2619048' },
          { caption: 'Cheat sheet: resample & benchmark preview', src: 'library(mlr3learners)\ntask = tsk("pima")\nlearner = lrn("classif.rpart", predict_type = "prob")\nmeasure = msr("classif.ce")\nresampling = rsmp("cv", folds = 3L)\nresampling$instantiate(task)\nrr = resample(task, learner, resampling)\nrr$aggregate(measure)          # 0.2239583\n\nlearners = lrns(c("classif.rpart", "classif.ranger"))\ntasks = tsks(c("sonar", "spam"))\ndesign = benchmark_grid(tasks, learners, rsmp("cv", folds = 3L))\nbmr = benchmark(design)\nbmr$aggregate()' }
        ],
        viz: [{ title: 'Code builder: assemble and run the workflow', caption: 'Assemble the shuffled lines into a script and press Run.', mount: mountBuilder }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'tutorial',
        title: 'Tutorial 03&04, Exercise 3: rpart vs featureless on mtcars',
        tldr: "An rpart regression tree on mtcars beats the featureless baseline (training RMSE 3.02 vs 5.93).",
        check: { type: 'mc', q: "What does the featureless regression learner predict?", options: ["The median of all features","A random value","Zero","The training mean of the target"], answer: 3, explain: "Featureless is a baseline that predicts the training mean of mpg; rpart must beat its RMSE." },
        html: `<p><b>Task</b>: train and evaluate a regression tree on <code>mtcars</code> predicting <code>mpg</code>.</p>
<p><b>(a)</b> Create the task — <code>?TaskRegr</code>: <code>TaskRegr$new()</code> takes an ID, the backend (data frame) and the target name: <code>task_mtcars = TaskRegr$new("mtcars_mpg", mtcars, "mpg")</code>.</p>
<p><b>(b)</b> <code>regr.rpart</code> is the regression counterpart of <code>classif.rpart</code>: <code>learner_rpart = lrn("regr.rpart"); learner_rpart$train(task_mtcars)</code>.</p>
<p><b>(c)</b> Extract the tree via <code>learner_rpart$model</code>:</p>
<ul><li>root 32 obs (deviance 1126.05, mean 20.09);</li>
<li><code>cyl&gt;=5</code> (21 obs, 16.65) splits into <code>hp&gt;=192.5</code> (7, 13.41*) and <code>hp&lt;192.5</code> (14, 18.26*);</li>
<li><code>cyl&lt;5</code> (11, 26.66*).</li></ul>
<p>This differs from the <code>tree</code> package tree of Exercise 2 (first split <code>wt &lt; 2.26</code>, 5 leaves): <b>different implementations use different default settings</b>, leading to different trees, e.g.:</p>
<ul><li><code>minsplit</code>: min. obs to attempt a split (rpart default 20);</li>
<li><code>minbucket</code>: min. obs in a leaf.</li></ul>
<div class="formula" data-label="Root mean squared error (regr.rmse)" data-tex="\\mathrm{RMSE} = \\sqrt{\\frac{1}{n}\\sum_{i=1}^{n}\\left(y^{(i)} - \\hat{y}^{(i)}\\right)^2} \\qquad \\text{rpart: } 3.02, \\;\\; \\text{featureless: } 5.93">RMSE = √((1/n) Σ (y⁽ⁱ⁾ − ŷ⁽ⁱ⁾)²) — rpart 3.02, featureless 5.93</div>
<div class="formula" data-label="Featureless regression baseline" data-tex="\\hat{y}_{\\text{featureless}} = \\bar{y} = \\frac{1}{n}\\sum_{i=1}^{n} y^{(i)} = 20.09 \\;\\Rightarrow\\; \\mathrm{RMSE} = \\sqrt{\\tfrac{1}{n}\\textstyle\\sum (y^{(i)} - \\bar{y})^2} = \\text{population SD of mpg}">ŷ = ȳ = 20.09 for every car ⇒ RMSE = population SD of mpg</div>
<p><b>(d)</b> Training RMSE: <code>msr("regr.rmse")</code>; <code>pred_rpart$score(measure_rmse)</code> → <b>3.02</b>.</p>
<p><b>(e)</b> The <b>featureless learner</b> ignores all features and predicts a statistic of the target — for regression by default the <b>mean of the training target</b> (≈ 20.09 for every car).</p>
<p>Its RMSE is <b>≈ 5.93</b> — higher than the tree's, so the tree captures real patterns in the features. (Note: its RMSE equals the population SD of mpg.)</p>
<p>Featureless = a <b>very simple baseline</b> to check that sophisticated methods learn something reasonable, or to test complex pipelines with a trivial learner.</p>`,
        food: `<p>The <b>featureless chef</b> ignores every ingredient and always serves the house average (mean mpg), so any real chef (rpart) must beat that score: 3.02 vs 5.93. Tree-chefs from different schools (tree vs rpart) with different minimum-portion rules (minsplit/minbucket) write different notebooks.</p>`,
        football: `<p>The <b>featureless coordinator</b> ignores the film and predicts the league-average gain (mean mpg) on every play. The film-studying coordinator (rpart) must beat that grade (RMSE 3.02 vs 5.93), or film study adds nothing.</p>`,
        moto: `<p>The <b>featureless tuner</b> ignores every sensor and predicts the fleet-average 20.09 mpg; the rpart tuner checks cylinders (cyl ≥ 5), then horsepower (hp ≥ 192.5), and misses by 3.02 instead of 5.93. <em>Where it breaks:</em> both are training errors, measured on the cars used for mapping.</p>`,
        keyPoints: ["TaskRegr$new(\"mtcars_mpg\", mtcars, \"mpg\"); lrn(\"regr.rpart\")", "Splits cyl>=5, then hp>=192.5; tree package differs (minsplit, minbucket defaults)", "Featureless predicts the training mean (20.09); its RMSE = population SD"],
        code: [{ caption: 'Tutorial 03&04 Ex. 3 — full solution', src: 'library(mlr3)\n\n# (a) task\ntask_mtcars <- TaskRegr$new("mtcars_mpg", mtcars, "mpg")\n\n# (b) learner + training\nlearner_rpart <- lrn("regr.rpart")\nlearner_rpart$train(task_mtcars)\n\n# (c) extract and plot the tree\ntree_mtcars <- learner_rpart$model\ntree_mtcars\n#> 1) root 32 1126.04700 20.09062\n#>   2) cyl>=5 21 198.47240 16.64762\n#>     4) hp>=192.5 7 28.82857 13.41429 *\n#>     5) hp< 192.5 14 59.87214 18.26429 *\n#>   3) cyl< 5 11 203.38550 26.66364 *\n# plot(tree_mtcars); text(tree_mtcars, pretty = 0)\n\n# (d) training RMSE\nmeasure_rmse <- msr("regr.rmse")\npred_rpart <- learner_rpart$predict(task_mtcars)\npred_rpart$score(measure_rmse)\n#> regr.rmse\n#>  3.021207\n\n# (e) featureless baseline\nlearner_featureless <- lrn("regr.featureless")\nlearner_featureless$train(task_mtcars)\npred_featureless <- learner_featureless$predict(task_mtcars)\npred_featureless        # response = 20.09062 for all 32 rows\npred_featureless$score(measure_rmse)\n#> regr.rmse\n#>   5.93203' }]
      },
      /* ---------------------------------------------------------------- */
      {
        id: 'wrap-up',
        title: 'Wrap-up',
        tldr: "You can now build a task, configure a learner, train, predict and score performance in mlr3.",
        check: { type: 'mc', q: "Which method predicts on data whose target is unknown?", options: ["$predict()","$score()","$predict_newdata()","$train()"], answer: 2, explain: "$predict_newdata() takes a data.frame without the target; $predict() uses a task with known truth." },
        html: `<p>First steps in machine learning with mlr3 — you can now:</p>
<ol><li><b>construct a task</b> (<code>TaskClassif$new</code> / <code>as_task_classif</code> / <code>tsk</code>);</li>
<li><b>create a learner</b>, adjust its hyperparameters (<code>$param_set$values</code>) and change its prediction type (<code>$predict_type = "prob"</code>);</li>
<li><b>train a model</b>, i.e. instantiate a learner based on a task (<code>$train</code> → <code>$model</code>);</li>
<li><b>make predictions</b> on known (<code>$predict</code>) and unknown (<code>$predict_newdata</code>) data;</li>
<li><b>assess the model's performance</b> (<code>$score(msr(...))</code>).</li></ol>`,
        food: `<p>The full service: ticket = <code>tsk()</code>, chef + oven settings = <code>lrn()</code> + <code>$param_set</code>, practice = <code>$train()</code> (notebook = <code>$model</code>), blind tasting = <code>$predict()</code>, brand-new guests = <code>$predict_newdata()</code>, critic = <code>$score(msr())</code>.</p>`,
        football: `<p>The full week: film + question = <code>tsk()</code>, coordinator + scheme settings = <code>lrn()</code> + <code>$param_set</code>, camp = <code>$train()</code> (game plan = <code>$model</code>), scrimmage = <code>$predict()</code>, new opponent = <code>$predict_newdata()</code>, GM's grade = <code>$score(msr())</code>.</p>`,
        moto: `<p>Logbook = task, tuner + ECU sheet = learner (<code>$param_set</code>, <code>predict_type</code>), dyno = <code>$train</code> (saved map in <code>$model</code>), known tracks = <code>$predict</code>, new tracks = <code>$predict_newdata</code>, stopwatch = <code>$score(msr())</code>.</p>`,
        keyPoints: []
      }
    ],

    pitfalls: [
      'Exam trap: $param_set$values = list(k = 5) OVERWRITES all previously set hyperparameters; use $param_set$values$k = 5 to change only one.',
      'Exam trap: l2 = l1 does NOT copy an R6 learner/task — both names refer to the same object. Use l1$clone(deep = TRUE).',
      'Exam trap: learner$train(task) modifies the learner in place; the fitted model is in learner$model (NULL before training), not in the return value.',
      'Exam trap: Changing predict_type or hyperparameters after training requires re-training the model (lecture).',
      'Exam trap: predict_newdata() on data without the target gives truth = NA — you cannot $score() such a prediction.',
      'Exam trap: Scoring $predict(task) on the same rows used for training gives the (optimistic) training error, not generalisation performance.',
      'Exam trap: classif.auc needs predict_type = "prob" AND a two-class task (mlr_measures: predict_type prob, task_properties twoclass).',
      'Exam trap: Learner ≠ model. Hyperparameters (set by you) ≠ parameters (split points, weights learned by the model).',
      'Exam trap: mlr3extralearners is not on CRAN — install via remotes::install_github("mlr-org/mlr3extralearners"); mlr3learners only has one cherry-picked implementation per popular method.',
      'Exam trap: Confusion-matrix orientation — lecture table(truth, response) has truth in rows; mlr3 pred$confusion has response in rows, truth in columns.'
    ],

    flashcards: [
      { q: 'Four drawbacks of ML in R before mlr3?', a: 'Inconsistent syntax; hyperparameters poorly documented / hidden; large quality differences in accompanying functionality; comparing methods needs lots of copy-paste.' },
      { q: 'Key components of ML in mlr3?', a: 'task, learner, train, predict, performance & resampling, benchmarking, tuning, feature selection.' },
      { q: 'What changed from mlr to mlr3 (3 points)?', a: 'Better structure (many separate packages → pipelines); S3 → R6 (object-oriented, data + methods in one object, inheritance); focus on efficiency (data.table).' },
      { q: 'What does reference semantics mean for <code>l2 = l1</code>?', a: 'No copy: l1 and l2 point to the same R6 object; modifying via one is visible via the other. Use <code>l1$clone(deep = TRUE)</code> for an independent copy.' },
      { q: 'Name the mlr3 dictionaries.', a: '<code>mlr_tasks</code>, <code>mlr_task_generators</code>, <code>mlr_learners</code>, <code>mlr_measures</code>, <code>mlr_resamplings</code>.' },
      { q: 'Sugar functions and their dictionaries?', a: '<code>tsk()</code> → mlr_tasks, <code>lrn()</code> → mlr_learners, <code>msr()</code> → mlr_measures, <code>rsmp()</code> → mlr_resamplings (plurals tsks/lrns/msrs/rsmps).' },
      { q: 'Lecture syntax to create the vehicle task?', a: '<code>TaskClassif$new(id = "vehicle", df.veh, target = "Class")</code>' },
      { q: 'Modern task constructors?', a: '<code>as_task_classif(backend, target)</code>, <code>as_task_regr(backend, target)</code>; example tasks via <code>tsk("sonar")</code>.' },
      { q: 'Why declare a positive class?', a: 'Required by some measures for binary tasks (confusion-matrix based ones like TPR/F1, AUC). <code>task$positive = "pos"</code>.' },
      { q: 'Vehicle data set facts?', a: '846 obs × 19 cols; 18 numeric silhouette features; target Class with 4 classes bus, van, saab, opel (multiclass, ~balanced).' },
      { q: 'What is a learner (lecture definition)?', a: 'An "abstract hull" of the model: algorithm configured per its R implementation + info on the space of tunable hyperparameters.' },
      { q: 'mlr3learners vs mlr3extralearners?', a: 'mlr3learners: cherry-picked, one implementation per popular method (lm, logreg, kNN, SVM, boosting, RF). mlr3extralearners: all others, installed from GitHub.' },
      { q: 'Learner key syntax?', a: '<code>lrn("classif.name")</code> or <code>lrn("regr.name")</code>; name = function name in the interfaced R package (e.g. kknn, rpart, svm).' },
      { q: 'Where are hyperparameter descriptions?', a: '<code>learner$param_set</code> / <code>$param_set$data</code> (id, class ParamInt/Dbl/Fct/Lgl/Uty, lower, upper, levels, default…).' },
      { q: 'Default k of classif.kknn (lecture print)?', a: 'k = 7.' },
      { q: 'Difference: <code>$values = list(k = 5)</code> vs <code>$values$k = 5</code>?', a: 'The list assignment replaces ALL set values; <code>$values$k</code> updates only k.' },
      { q: 'Learner vs model?', a: 'Learner: abstract, holds hyperparameters. Model: trained on actual data, learned internal parameters (splits, weights), mapping from training features to target; needed for predictions.' },
      { q: 'What is <code>learner$model</code> before training?', a: '<code>NULL</code>' },
      { q: 'How to train only on some rows?', a: '<code>learner$train(task, row_ids = splits$train)</code> with e.g. <code>splits = partition(task, ratio = 0.8)</code>.' },
      { q: '<code>$predict()</code> vs <code>$predict_newdata()</code>?', a: '<code>$predict(task, row_ids)</code> predicts on a task (truth known); <code>$predict_newdata(newdata)</code> on a data.frame — truth = NA if the target is absent.' },
      { q: 'How to get class probabilities?', a: 'Set <code>predict_type = "prob"</code> (ideally at construction: <code>lrn("classif.rpart", predict_type = "prob")</code>), then (re-)train.' },
      { q: 'How to extract the plain prediction table?', a: '<code>as.data.table(pred)</code> → row_ids, truth, response, prob.* columns.' },
      { q: 'What does a confusion matrix show?', a: 'Frequencies of all (true, predicted) pairs; diagonal = correct; reveals patterns like "class A often predicted as B" (saab → opel: 112).' },
      { q: 'Compute performance in mlr3?', a: '<code>pred$score(msr("classif.ce"))</code>; several: <code>pred$score(msrs(c("classif.ce","classif.acc")))</code>.' },
      { q: 'Requirement for measuring performance?', a: 'True target values must be known.' },
      { q: 'How to list all available measures?', a: '<code>as.data.table(mlr_measures)</code> (key, task_type, packages, predict_type, task_properties).' },
      { q: 'What does <code>prediction$set_threshold(0.3)</code> do?', a: 'Re-derives responses from stored probabilities: positive if prob &gt; 0.3 — more positives, no re-training.' },
      { q: 'What does the featureless learner predict (regression)?', a: 'The mean of the target in the training data, for every observation — a simple baseline.' },
      { q: 'Tutorial Ex. 3: training RMSE of regr.rpart vs regr.featureless on mtcars?', a: '≈ 3.02 vs ≈ 5.93 → the tree learns real structure.' },
      { q: 'Why does the rpart tree differ from the tree-package tree on mtcars?', a: 'Different implementations, different defaults (e.g. minsplit, minbucket) → different structures.' }
    ],

    quiz: [
      { type: 'mc', q: 'Which is NOT one of the lecture\'s drawbacks of ML in R before mlr3?', options: ['Inconsistent syntax across packages', 'Hyperparameters poorly documented or hidden', 'R cannot fit random forests', 'Comparing approaches requires lots of copy-paste'], answer: 2, explain: 'R has plenty of algorithms (hundreds of packages). The problems are inconsistency, documentation, quality differences and copy-paste.' },
      { type: 'multi', q: 'Select ALL properties of mlr3 version 3 compared to mlr.', options: ['Switched from S3 to R6', 'Uses data.table for efficiency', 'Split into numerous separate packages', 'Uses copy-on-modify semantics for learners'], answer: [0, 1, 2], explain: 'R6 objects have reference semantics, not copy-on-modify. The other three are on the "Remarks on Version 3" slide.' },
      { type: 'tf', q: 'After <code>l2 = l1</code> and <code>l2$param_set$values$k = 3</code>, <code>l1$param_set$values$k</code> is also 3.', answer: true, explain: 'R6 reference semantics: both names point to the same object. Use <code>$clone(deep = TRUE)</code> for a copy.', lens: { food: 'Two cooks, one recipe card.', football: 'Two coaches, one playbook binder.', moto: 'Two mechanics — but how many toolboxes?' } },
      { type: 'mc', q: 'Which sugar function retrieves a performance measure from its dictionary?', options: ['lrn()', 'msr()', 'tsk()', 'rsmp()'], answer: 1, explain: '<code>msr()</code> → mlr_measures. lrn → learners, tsk → tasks, rsmp → resamplings.', lens: { food: 'Which binder holds the critic\'s score cards?', football: 'Pick the GM\'s grading stat from the catalogue.', moto: 'Order the stopwatch from the parts catalogue.' } },
      { type: 'mc', q: 'What does <code>lrn("classif.rpart", cp = 0.1)</code> do?', options: ['Trains rpart with cp = 0.1', 'Retrieves the rpart learner from mlr_learners and sets hyperparameter cp = 0.1 in one go', 'Creates a task called classif.rpart', 'Tunes cp starting at 0.1'], answer: 1, explain: 'Sugar functions retrieve from the dictionary and set hyperparameters/fields at once. No training happens.', lens: { food: 'Hiring a chef with the oven preset — no cooking yet.', football: 'Signing a coordinator with a scheme setting — no camp yet.', moto: 'Ordering a part number pre-set to 0.1 — not a dyno run.' } },
      { type: 'mc', q: 'Lecture syntax for creating the vehicle classification task?', options: ['TaskClassif$new(id = "vehicle", df.veh, target = "Class")', 'lrn("classif.vehicle")', 'TaskRegr$new("vehicle", df.veh, "Class")', 'as_task(df.veh)'], answer: 0, explain: '<code>Task*$new</code> with * = Classif; data + target (+ id). TaskRegr would be for a numeric target.' },
      { type: 'num', q: 'The vehicle task has classes bus 26%, saab 26%, opel 25%, van 24% of 846 rows. From the lecture\'s confusion matrix, the bus row is 206, 3, 1, 8. How many buses are there?', answer: 218, tolerance: 0, explain: '206 + 3 + 1 + 8 = 218 (= 25.8 % of 846). Also the rpart root loss 628 = 846 − 218.' },
      { type: 'tf', q: 'The positive class of a classification task is required by some measures such as F1 or the confusion-matrix based rates.', answer: true, explain: 'Lecture: "in case of classification, the positive class can also be declared — required by some measures (confusion matrix, F1 score, etc.)".' },
      { type: 'mc', q: 'Where are mlr3 learners for the most popular methods (one implementation each) found?', options: ['mlr3extralearners', 'mlr3learners', 'mlr3measures', 'paradox'], answer: 1, explain: 'mlr3learners is the cherry-picked list; everything else is in mlr3extralearners (GitHub).' },
      { type: 'tf', q: 'mlr3extralearners is installed with <code>install.packages("mlr3extralearners")</code> from CRAN as stated in the lecture.', answer: false, explain: 'Lecture: install from GitHub via <code>remotes::install_github("mlr-org/mlr3extralearners")</code>.' },
      { type: 'mc', q: 'In <code>lrn("classif.kknn")</code>, what does "kknn" refer to?', options: ['A user-chosen nickname', 'The function name of the algorithm within the interfaced R package', 'The hyperparameter k', 'The task id'], answer: 1, explain: '"name corresponds to the algorithm\'s function name within the interfaced (!) R-package".' },
      { type: 'mc', q: 'A learner has k = 5 and kernel = "triangular" set. You run <code>learner$param_set$values = list(k = 7)</code>. What happens to kernel?', options: ['Stays "triangular"', 'Is reset (no longer set; default applies)', 'Error', 'Becomes 7'], answer: 1, explain: 'Assigning a list to <code>$values</code> overwrites all previously set parameters. Use <code>$values$k = 7</code> to change only k.', lens: { food: 'Resetting the whole control panel, then turning one knob.', football: 'Replacing the whole settings sheet with one line.', moto: 'Flashing a whole new base map is not the same as editing one cell of the old one.' } },
      { type: 'mc', q: 'Which parameter class does k of classif.kknn have?', options: ['ParamDbl', 'ParamFct', 'ParamInt', 'ParamLgl'], answer: 2, explain: '$param_set$data: k is ParamInt with lower 1, upper Inf.' },
      { type: 'multi', q: 'Select ALL statements that describe the MODEL (not the learner).', options: ['Trained on actual data', 'Lets the user set hyperparameters', 'Has learned internal parameters such as tree splits', 'Needed for making predictions'], answer: [0, 2, 3], explain: 'Setting hyperparameters is a learner property; the model is the trained mapping with learned parameters.', lens: { food: 'The chef\'s filled notebook, not the chef.', football: 'The installed game plan, not the coordinator.', moto: 'The saved ECU map, not the tuner.' } },
      { type: 'mc', q: 'What does <code>lrn.rpart$model</code> return before training?', options: ['An empty tree', 'NULL', 'An error', 'The default hyperparameters'], answer: 1, explain: 'Slide 22: <code>lrn.rpart$model</code> → NULL; it is filled by $train().', lens: { food: 'No practice, blank notebook.', football: 'No camp, no game plan.', moto: 'No dyno run, no saved map.' } },
      { type: 'order', q: 'Put the canonical mlr3 workflow in order.', items: ['task = tsk("sonar")', 'learner = lrn("classif.rpart")', 'splits = partition(task)', 'learner$train(task, row_ids = splits$train)', 'prediction = learner$predict(task, row_ids = splits$test)', 'prediction$score(msr("classif.ce"))'], explain: 'Task → learner → split → train → predict → score. (tsk and lrn could be swapped in real code.)', lens: { food: 'Ticket, chef, piles, practice, cook, critic.', football: 'Film, coordinator, split tape, camp, scrimmage, grade.', moto: 'Logbook, tuner, split runs, dyno, race, stopwatch.' } },
      { type: 'mc', q: 'You call <code>learner$predict_newdata(newdata = df[, -ncol(df)])</code>. What is in the truth column?', options: ['The true classes', 'NA', 'The predicted classes', 'Probabilities'], answer: 1, explain: 'The target is not supplied, so truth is &lt;NA&gt; (slide 26).', lens: { food: 'Brand-new guests have no reference ticket.', football: 'Game day: nobody hands you the answers.', moto: 'Race day on a new track: no official result yet.' } },
      { type: 'tf', q: 'You can compute classif.ce on a prediction whose truth column is entirely NA.', answer: false, explain: 'Performance can only be measured if true target values are known.' },
      { type: 'mc', q: 'After <code>lrn.rpart$predict_type = "prob"</code> on an already trained learner, the lecture says you should…', options: ['Do nothing', 'Re-train the model', 'Re-create the task', 'Call $set_threshold()'], answer: 1, explain: '"Note that changes to the learner require to re-train the model."' },
      { type: 'num', q: 'Lecture confusion matrix diagonal: 206, 166, 62, 190 out of 846 observations. Compute classif.ce (round to 2 decimals).', answer: 0.26, tolerance: 0.005, explain: 'Correct = 624, wrong = 222; ce = 222/846 ≈ 0.26 (slide 31 shows R’s unrounded value).' },
      { type: 'num', q: 'Same matrix: compute classif.acc (round to 2 decimals).', answer: 0.74, tolerance: 0.005, explain: 'acc = 624/846 ≈ 0.74 = 1 − ce.' },
      { type: 'num', q: 'Saab row of the confusion matrix: 23, 112, 62, 20 (bus, opel, saab, van). What fraction of true saabs is predicted as opel? (round to 2 decimals)', answer: 0.52, tolerance: 0.01, explain: 'Row sum 217; 112/217 ≈ 0.52 → saab is more often predicted as opel than correctly.' },
      { type: 'num', q: 'Binary test set, prob.pos of 6 observations: 0.9 (pos), 0.6 (neg), 0.45 (pos), 0.3 (neg), 0.2 (pos), 0.1 (neg). After <code>set_threshold(0.4)</code>, how many are misclassified?', answer: 2, tolerance: 0, explain: 'Predicted pos: 0.9 ✓, 0.6 ✗ (neg), 0.45 ✓. Predicted neg: 0.3 ✓, 0.2 ✗ (pos), 0.1 ✓ → 2 errors (ce = 2/6).', lens: { food: 'Flag the dish as containing nuts only if the chef is more than 40 % sure.', football: 'Call the blitz only above 40 % confidence.', moto: 'Pull a bike from the grid only if fail-prob exceeds 0.4.' } },
      { type: 'mc', q: 'Which measure requires predict_type "prob" and a two-class task?', options: ['classif.ce', 'classif.acc', 'classif.auc', 'classif.bacc'], answer: 2, explain: 'mlr_measures: classif.auc has predict_type prob and task_properties twoclass.' },
      { type: 'mc', q: 'How do you get the plain predictions (row_ids, truth, response, prob.*) as a table?', options: ['pred$table()', 'as.data.table(pred)', 'pred$model', 'summary(pred)'], answer: 1, explain: 'as.data.table removes the extra object information (slide 29).' },
      { type: 'num', q: 'Tutorial Ex. 3: training RMSE of regr.rpart is ≈ 3.02 and of regr.featureless ≈ 5.93. By what factor is the featureless error larger? (2 decimals)', answer: 1.96, tolerance: 0.01, explain: '5.93 / 3.02 ≈ 1.96 — the tree roughly halves the error of the "always predict the mean" baseline.' },
      { type: 'mc', q: 'What does <code>lrn("regr.featureless")</code> predict by default?', options: ['The median of each feature', 'The mean of the target in the training data', 'Zero', 'A random training target'], answer: 1, explain: 'Featureless learners predict a statistic of the target; for regression the mean by default (20.09 for mpg).', lens: { food: 'The chef who always serves the house average.', football: 'Always predicting the league-average gain.', moto: 'The tuner who ignores every sensor and quotes the fleet-average.' } },
      { type: 'mc', q: 'Why does <code>lrn("regr.rpart")</code> grow a different mtcars tree than <code>tree::tree()</code>?', options: ['mlr3 shuffles the data', 'Different implementations use different defaults (e.g. minsplit, minbucket)', 'rpart uses classification', 'tree() ignores cyl'], answer: 1, explain: 'Tutorial solution: different default settings such as minsplit/minbucket lead to different structures.' },
      { type: 'tf', q: 'In mlr3, <code>learner$train(task)</code> returns the trained model, which you must assign: <code>model = learner$train(task)</code>.', answer: false, explain: 'R6 methods modify the learner in place; the model is stored in <code>learner$model</code>.' },
      { type: 'multi', q: 'Select ALL valid ways to set k = 5 for a kNN learner.', options: ['lrn("classif.kknn", k = 5)', 'learner$param_set$values$k = 5', 'learner$param_set$values = list(k = 5)', 'learner$k(5)'], answer: [0, 1, 2], explain: 'All three first options work (the list version overwrites other settings). There is no $k() method.' },
      /* ---- visual / code / slide questions (v4) ---- */
      { type: 'tf', q: 'After running this code, <code>task$nrow</code> still prints <code>[1] 32</code>, because only <code>task2</code> was filtered.',
        code: 'task = tsk("mtcars")      # 32 rows\ntask2 = task\ntask2$filter(1:10)\ntask$nrow',
        answer: false,
        explain: 'Tasks are R6 objects too. <code>task2 = task</code> copies only the reference, so <code>$filter()</code> shrinks the one shared task in place: <code>task$nrow</code> prints <code>[1] 10</code>. For an independent copy use <code>task2 = task$clone(deep = TRUE)</code>.',
        lens: { food: 'Two names on one cutting board: whoever trims it trims it for both.', football: 'Two coaches, one film reel: cut it in the booth and it is cut for everyone.', moto: 'Two mechanics, one logbook: tear out pages and both lose them.' } },
      { type: 'mc', q: 'What does the last line print?',
        code: 'l1 = lrn("classif.rpart", cp = 0.1)\nl2 = l1$clone(deep = TRUE)\nl3 = l1\nl3$param_set$values$cp = 0.05\nl2$param_set$values$cp',
        options: ['[1] 0.05', 'NULL', '[1] 0.1', 'Error: l2 is locked'], answer: 2,
        explain: '<code>l2</code> was cloned <em>before</em> the change, so it is an independent object that keeps cp = 0.1. <code>l3 = l1</code> is only a second name for <code>l1</code>, so <code>l1</code> now has cp = 0.05 while <code>l2</code> does not.',
        lens: { food: 'The photocopied recipe card does not see later scribbles on the original.', football: 'The photocopied playbook keeps the old call; the shared binder gets the edit.', moto: 'The second toolbox keeps its 0.1 setting; the shared one was changed.' } },
      { type: 'num', q: 'Cheat-sheet split by hand. How many row ids end up in <code>test_set</code>?',
        code: 'task = tsk("sonar")     # task$nrow is 208\ntrain_set = sample(task$nrow, 0.75 * task$nrow)\ntest_set  = setdiff(seq_len(task$nrow), train_set)\nlength(test_set)',
        answer: 52, tolerance: 0,
        explain: '<code>sample(208, 156)</code> draws 0.75 · 208 = 156 distinct row ids for training. <code>setdiff()</code> keeps the other 208 − 156 = 52 ids. Which ids land in each set is random; the sizes are fixed. Like <code>partition()</code> in current mlr3 (≥ 0.21, task without a stratum column role), this is a plain random split with no stratification.' },
      { type: 'mc', q: 'You run these lines one after another. Which line stops with an error?',
        code: 'task = tsk("sonar")                   # line 1\nlearner = lrn("classif.rpart")        # line 2\nlearner$model                         # line 3\npred = learner$predict(task)          # line 4\nlearner$train(task)                   # line 5',
        options: ['Line 3: an untrained learner has no $model field', 'Line 4: you cannot predict with a learner that has not been trained', 'Line 5: $train() needs row_ids', 'None: mlr3 trains automatically when you predict'], answer: 1,
        explain: 'Line 3 simply prints <code>NULL</code>, the empty model slot before training. Line 4 fails because there is no model yet: mlr3 stops with an error that the learner has not been trained. <code>row_ids</code> is optional in <code>$train()</code>, and mlr3 never trains silently. Swap lines 4 and 5 to fix it.' },
      { type: 'num', q: 'Positive class is <code>"M"</code>. After the printed table you run <code>pred$set_threshold(0.7)</code> and then <code>pred$score(msr("classif.ce"))</code>. Which value is printed? (2 decimals)',
        code: 'pred = learner$predict(task, row_ids = c(3, 17, 105, 150, 201))\nas.data.table(pred)',
        output: '   row_ids  truth response prob.M prob.R\n     <int> <fctr>   <fctr>  <num>  <num>\n1:       3      R        M   0.62   0.38\n2:      17      R        R   0.20   0.80\n3:     105      M        M   0.91   0.09\n4:     150      M        M   0.66   0.34\n5:     201      M        M   0.68   0.32',
        answer: 0.4, tolerance: 0.01,
        explain: 'With t = 0.7 the response is M only if prob.M &gt; 0.7. Row 3 (0.62) becomes R, which is now correct. Rows 150 (0.66) and 201 (0.68) become R, but both are truly M, so they are now wrong. Rows 17 and 105 are unchanged and correct. That gives 2 errors out of 5, so ce = 0.4 (at t = 0.5 it was 1/5 = 0.2). No re-training is needed.',
        lens: { food: 'Raising the bar for "contains nuts" to 70 % sure clears one false alarm but misses two real nut dishes.', football: 'Requiring 70 % confidence before calling the blitz: one fewer bad blitz, two missed ones.', moto: 'The inspector pulls a bike only above 0.7 fail-probability: one good bike saved, two faulty ones let through.' } },
      { type: 'mc', q: 'Vehicle data: 846 rows, 18 numeric features plus the target <code>Class</code>. The code below prints <code>[1] 846</code>. What does <code>task$ncol</code> print next?',
        code: 'task = as_task_classif(df.veh, target = "Class", id = "vehicle")\ntask$nrow',
        output: '[1] 846',
        options: ['[1] 18', '[1] 846', '[1] 20', '[1] 19'], answer: 3,
        explain: '<code>$ncol</code> counts the target column plus all feature columns: 18 + 1 = 19. <code>length(task$feature_names)</code> would give 18, and <code>$nrow</code> counts observations (846).' },
      { type: 'num', q: 'The figure shows the current prediction (<code>t = 0.5</code>, solid line). After <code>prediction$set_threshold(0.3)</code> (dashed line), how many of the 8 responses change?',
        figure: qfigThresholdRows, figureCaption: 'Eight test rows: truth, predicted prob.pos (bar) and the response at the current threshold.',
        answer: 3, tolerance: 0,
        explain: 'A response flips when 0.3 &lt; prob.pos ≤ 0.5. That holds for rows 45 (0.46), 58 (0.38) and 63 (0.33), which all switch from neg to pos, so 3 responses change. Rows 45 and 63 become correct and row 58 becomes a false positive, so ce goes from 3/8 ≈ 0.38 to 2/8 = 0.25. The model and probabilities stay unchanged, so no re-training is needed.',
        lens: { food: 'Lowering the "contains nuts" bar to 30 % flags three more dishes.', football: 'Dropping the blitz bar to 30 % turns three more snaps into blitz calls.', moto: 'At 0.3 the inspector pulls three more bikes from the grid.' } },
      { type: 'num', q: 'Read the histogram: 60 test observations (30 per true class), response = pos if prob.pos &gt; 0.5. No probability lies exactly on a bin edge. Compute <code>classif.ce</code> (round to 2 decimals).',
        figure: qfigProbHist, figureCaption: 'Counts of predicted prob.pos per true class (pos up, neg down); the line marks t = 0.5.',
        answer: 0.18, tolerance: 0.01,
        explain: 'False positives are neg bars right of 0.5: 2 + 1 + 1 + 1 + 0 = 5. False negatives are pos bars left of 0.5: 0 + 1 + 1 + 2 + 2 = 6. ce = (FP + FN)/n = 11/60 ≈ 0.18, so acc ≈ 0.82.',
        lens: { food: 'Spoiled dishes the critic passed plus fresh ones he binned, divided by all 60 plates.', football: 'Count the blown calls on both sides of the line, then divide by 60 snaps.', moto: 'Faulty bikes passed plus good bikes failed, divided by 60 inspections.' } },
      { type: 'mc', q: 'Which call belongs in the empty step 4 of this workflow?',
        figure: qfigWorkflowGap, figureCaption: 'The canonical train/test workflow with one step missing.',
        options: ['learner$train(task, row_ids = splits$test)', 'prediction$set_threshold(0.5)', 'learner$clone(deep = TRUE)', 'learner$train(task, row_ids = splits$train)'], answer: 3,
        explain: 'Between splitting and predicting, the learner must be trained, and only on the <b>train</b> rows. Training on <code>splits$test</code> would leak the test data and make the score in step 6 optimistic. A threshold needs a Prediction object, which does not exist yet, and cloning does not train anything.',
        lens: { food: 'Practise on the practice tickets, never on the blind-tasting ones.', football: 'Camp uses install reps; the scrimmage tape stays locked.', moto: 'Dyno runs come from the training laps; race-day laps stay sealed.' } },
      { type: 'mc', q: 'Which code produces exactly this picture of names and objects?',
        figure: qfigReferences, figureCaption: 'Arrows show which R6 object each name refers to.',
        options: ['l1 = lrn("classif.kknn", k = 7)\nl2 = l1$clone(deep = TRUE)\nl3 = l1', 'l1 = lrn("classif.kknn", k = 7)\nl2 = l1\nl3 = l2', 'l1 = lrn("classif.kknn", k = 7)\nl2 = l1\nl3 = l1$clone(deep = TRUE)', 'l1 = lrn("classif.kknn", k = 7)\nl2 = l1$clone(deep = TRUE)\nl3 = l2$clone(deep = TRUE)'].map(o => '<code>' + o.replace(/\n/g, '; ') + '</code>'), answer: 2,
        explain: 'l1 and l2 point to the <em>same</em> object, so l2 was made with <code>l2 = l1</code>. l3 points to a second object with the same settings, which is what <code>$clone(deep = TRUE)</code> creates. The first option would swap the roles of l2 and l3, the second gives one object, and the last gives three objects.',
        lens: { food: 'Two cooks share one recipe card; the third got a photocopy.', football: 'Two coaches share the binder; the third has a photocopy.', moto: 'Two mechanics share a toolbox; the third bought his own.' } },
      { type: 'multi', q: 'Based on this slide (and the next one), select ALL correct statements.',
        slide: { ref: 'MDA_05 p. 27–28', title: 'Predicting Class Probabilities',
          html: '<ul><li>class probabilities need to be declared when constructing the learner (!)</li><li>set <code>$predict_type</code> to <code>"prob"</code></li></ul><pre><code>&gt; lrn.rpart$predict_type\n[1] "response"\n&gt; lrn.rpart$predict_type = "prob"\n&gt; lrn.rpart$predict_type\n[1] "prob"</code></pre><ul><li>note that changes to the learner require re-training the model</li></ul><pre><code>&gt; lrn.rpart$train(task = task)\n&gt; pred.task = lrn.rpart$predict(task)\n row_ids truth response   prob.bus  prob.opel  prob.saab  prob.van\n       3  saab     opel 0.00000000 0.57727273 0.42272727 0.0000000</code></pre>' },
        options: ['The default predict_type of lrn("classif.rpart") is "response"', 'After switching to "prob", the lecture re-trains with lrn.rpart$train(task = task)', 'predict_type is set on the Prediction object, not on the learner', 'The new predictions contain one prob.&lt;class&gt; column per class'], answer: [0, 1, 3],
        explain: 'The slide prints <code>"response"</code> as the default, then sets <code>"prob"</code> on the <b>learner</b> and re-trains. The following predictions get columns prob.bus, prob.opel, prob.saab and prob.van, which sum to 1 per row (e.g. 0.58 + 0.42 for row 3). The threshold, by contrast, is changed on the Prediction with <code>$set_threshold()</code>.' },
      { type: 'mc', q: 'Tutorial Ex. 3 compares a tree with the featureless baseline. What is the main caveat about the RMSE values 3.02 and 5.93?',
        slide: { ref: 'Tutorial 03&04, Ex. 3', title: 'mlr3 on mtcars: rpart vs featureless',
          html: '<ol type="a"><li>task: <code>task_mtcars &lt;- TaskRegr$new("mtcars_mpg", mtcars, "mpg")</code></li><li>learner: <code>learner_rpart &lt;- lrn("regr.rpart")</code>; <code>learner_rpart$train(task_mtcars)</code></li><li>tree: <code>learner_rpart$model</code> (root 32 obs, splits on cyl and hp)</li><li>evaluate <b>on the training data</b>:<pre><code>pred_rpart &lt;- learner_rpart$predict(task_mtcars)\npred_rpart$score(msr("regr.rmse"))\n#> regr.rmse\n#> 3.021207</code></pre></li><li><code>lrn("regr.featureless")</code> predicts the training mean of mpg (20.09):<pre><code>#> regr.rmse\n#> 5.93203</code></pre></li></ol><div class="formula" data-label="Root mean squared error" data-tex="\\mathrm{RMSE} = \\sqrt{\\frac{1}{n}\\sum_{i=1}^{n}\\left(y^{(i)} - \\hat{y}^{(i)}\\right)^2}">RMSE = √( (1/n) Σ (y⁽ⁱ⁾ − ŷ⁽ⁱ⁾)² )</div>' },
        options: ['RMSE is not a valid measure for regression tasks in mlr3', 'Both learners are scored on the same rows they were trained on, so 3.02 is an optimistic training error, not a test error', 'The featureless learner should have been trained on fewer rows', 'TaskRegr$new() treats mpg as a feature, so the tree cheats'], answer: 1,
        explain: 'Exercise (d) asks explicitly for performance <em>on the training data</em>: <code>$predict(task_mtcars)</code> predicts the same 32 cars used in <code>$train()</code>. That training error is optimistically biased. An honest estimate needs a train/test split (<code>partition()</code>, <code>row_ids</code>) or resampling (MDA_06). The comparison still shows the tree captures patterns, because its error is about half the baseline\'s.' }
    ],

    glossary: [
      { term: 'mlr3', def: 'R package (+ mlr3verse ecosystem) providing a unified, R6-based interface to ML algorithms, evaluation, tuning and benchmarking.' },
      { term: 'R6', def: 'Object system in R with encapsulated fields + methods ($ access), inheritance and reference semantics.' },
      { term: 'Reference semantics', def: 'Assigning an R6 object copies only a reference; both names modify the same object. $clone(deep = TRUE) makes an independent copy.' },
      { term: 'Dictionary', def: 'Key-value store of mlr3 objects: mlr_tasks, mlr_learners, mlr_measures, mlr_resamplings, mlr_task_generators.' },
      { term: 'Sugar function', def: 'Short constructor retrieving an object from a dictionary and setting parameters at once: tsk(), lrn(), msr(), rsmp().' },
      { term: 'Task', def: 'Object holding the data and metadata (target, features, task type, positive class): TaskClassif, TaskRegr.' },
      { term: 'Target', def: 'The variable to predict (e.g. Class, mpg); must be specified when creating a task.' },
      { term: 'Positive class', def: 'For binary classification: the class treated as "positive" by measures like TPR, F1, AUC.' },
      { term: 'Learner', def: '"Abstract hull" of a model: algorithm + hyperparameter settings; after $train() holds the model in $model.' },
      { term: 'Model', def: 'A learner trained on data, with learned internal parameters (splits, weights) mapping features to target.' },
      { term: 'Hyperparameter', def: 'Setting chosen before training (k, cp, minsplit), stored in $param_set$values.' },
      { term: 'param_set', def: 'paradox ParamSet describing a learner\'s hyperparameters (type, bounds, levels, defaults) and their values.' },
      { term: 'predict_type', def: '"response" (labels/values) or "prob" (class probabilities); "se" for regression standard errors.' },
      { term: 'Prediction', def: 'Object returned by $predict(): row_ids, truth, response, optional prob.*; methods $score(), $set_threshold(), field $confusion.' },
      { term: 'Measure', def: 'Performance metric object, e.g. msr("classif.ce"), msr("regr.rmse"); applied via $score().' },
      { term: 'classif.ce', def: 'Classification error = share of misclassified observations = 1 − accuracy.' },
      { term: 'Confusion matrix', def: 'Frequency table of (true, predicted) class pairs; diagonal = correct predictions.' },
      { term: 'row_ids', def: 'Identifiers of task rows used to train/predict on subsets: $train(task, row_ids).' },
      { term: 'partition()', def: 'Helper creating a train/test split of a task\'s row ids (default ratio 0.67). mlr3 ≥ 0.21: stratified only if the task has a stratum column role; up to 0.20 it had stratify = TRUE by default.' },
      { term: 'Featureless learner', def: 'Baseline learner ignoring features; regression: predicts the training mean of the target.' },
      { term: 'mlr3learners / mlr3extralearners', def: 'Core cherry-picked learners (CRAN) vs. all additional learners (GitHub).' },
      { term: 'Threshold', def: 'Cut-off on the positive class probability turning probabilities into responses; prediction$set_threshold().' }
    ]
  });
})();
