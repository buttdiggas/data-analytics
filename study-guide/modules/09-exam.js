/* 09-exam.js — cross-cutting EXAM PREP module (synthesis of MDA_00 … MDA_09 + tutorials 00–08) */
(function () {
  'use strict';

  /* ---------- tiny SVG helpers (local to this IIFE) ---------- */
  function T(S, s, x, y, str, o) {
    o = o || {};
    s.appendChild(S.svg('text', {
      x, y, 'font-size': o.size || 13, fill: o.fill || 'var(--ink)', 'text-anchor': o.anchor || 'start',
      'font-weight': o.weight || null, 'dominant-baseline': o.base || null
    }, str));
  }
  function R(S, s, x, y, w, h, o) {
    o = o || {};
    const r = S.svg('rect', { x, y, width: Math.max(0, w), height: Math.max(0, h), rx: o.rx == null ? 4 : o.rx,
      fill: o.fill || 'var(--panel)', stroke: o.stroke || 'none', 'stroke-width': o.sw || 1, style: o.cursor ? { cursor: 'pointer' } : null });
    if (o.onclick) r.addEventListener('click', o.onclick);
    s.appendChild(r); return r;
  }
  function L(S, s, x1, y1, x2, y2, o) {
    o = o || {};
    s.appendChild(S.svg('line', { x1, y1, x2, y2, stroke: o.stroke || 'var(--muted)', 'stroke-width': o.sw || 1.5, 'stroke-dasharray': o.dash || null }));
  }
  function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const lensTxt = (o) => { const l = SG.lens(); return l === 'football' ? o.football : l === 'moto' ? (o.moto || o.food) : l === 'plain' ? o.plain : o.food; };

  /* =========================================================
     VIZ 1 — exam time planner (logistics)
     ========================================================= */
  function vizTimePlanner(el, S) {
    let tasks = 6, review = 10, read = 5;
    const out = S.h('div', { class: 'note' });
    const f = S.fig(el, (s, W, H) => {
      const pad = 16, x0 = pad, x1 = W - pad, total = 90;
      const sc = S.scale([0, total], [x0, x1]);
      T(S, s, x0, 22, W < 520 ? '90-min written exam' : '90-minute written exam — your time budget', { weight: 600 });
      const work = total - read - review, per = work / tasks;
      const y = 50, h = 46;
      R(S, s, sc(0), y, sc(read) - sc(0), h, { fill: 'var(--c3)', rx: 2 });
      for (let i = 0; i < tasks; i++) {
        const a = read + i * per, b = a + per;
        R(S, s, sc(a) + 1, y, sc(b) - sc(a) - 2, h, { fill: i % 2 ? 'var(--c1)' : 'var(--c2)', rx: 2 });
        if (sc(b) - sc(a) > 26) T(S, s, (sc(a) + sc(b)) / 2, y + h / 2 + 4, 'T' + (i + 1), { anchor: 'middle', size: 12, fill: 'var(--bg)' });
      }
      R(S, s, sc(total - review), y, sc(total) - sc(total - review), h, { fill: 'var(--c4)', rx: 2 });
      for (let m = 0; m <= 90; m += (W < 520 ? 30 : 15)) { L(S, s, sc(m), y + h + 4, sc(m), y + h + 10); T(S, s, sc(m), y + h + 24, m + "'", { anchor: 'middle', size: 12, fill: 'var(--muted)' }); }
      const ly = y + h + 48;
      [['read-through', 'var(--c3)'], ['tasks', 'var(--c1)'], ['final check', 'var(--c4)']].forEach((p, i) => {
        const lx = x0 + i * (W < 520 ? 105 : 150); R(S, s, lx, ly - 10, 12, 12, { fill: p[1], rx: 2 }); T(S, s, lx + 17, ly, p[0], { size: 12 });
      });
      T(S, s, x0, ly + 30, '≈ ' + S.fmt(per, 1) + ' min per task  ·  ' + (W < 520 ? '' : 'if a task is worth more points, give it proportionally more time'), { size: 12, fill: 'var(--muted)' });
      out.innerHTML = '<b>Plan:</b> ' + read + ' min reading all tasks (spot the calculations you can bank quickly), ' + tasks + ' tasks × ' + S.fmt(per, 1) +
        ' min, ' + review + ' min to re-check numbers (fractions, which class is "positive", which formula denominator). ' +
        (per < 9 ? '<b>Tight!</b> Write formulas first, plug numbers second — partial credit lives in the formula.' : 'Comfortable pace — still write the formula before the numbers.');
    }, { height: 190, label: 'exam time budget' });
    el.appendChild(S.controls(
      S.slider({ label: 'tasks on the sheet', min: 3, max: 12, value: tasks, onInput: v => { tasks = v; f.redraw(); } }),
      S.slider({ label: 'read-through (min)', min: 0, max: 10, value: read, onInput: v => { read = v; f.redraw(); } }),
      S.slider({ label: 'final check (min)', min: 0, max: 20, value: review, onInput: v => { review = v; f.redraw(); } })
    ));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* =========================================================
     VIZ 2 — pipeline map
     ========================================================= */
  const STAGES = [
    { id: 'data', label: 'Data', lec: 'MDA_02 · R tutorial · Tut 00', call: 'df = read_csv("vehicles.csv") |> mutate_if(is.character, as.factor)',
      formula: 'Z = (Y X<sub>1</sub> … X<sub>p</sub>) — n rows, p features + target', q: '"Garbage in, garbage out": which of data / model / result quality dominates?',
      food: 'The pantry: raw ingredients. Rotten tomatoes ruin any recipe.', football: 'Game film and combine stats. Bad film = bad scouting, no matter the scout.', moto: 'The workshop logbook: every past bike’s telemetry and service record. Corrupt sensor logs = bad diagnosis, however skilled the mechanic.' },
    { id: 'task', label: 'Task', lec: 'MDA_02 · MDA_05', call: 'tsk("sonar")  |  TaskClassif$new(id = "vehicle", df.veh, target = "Class")  |  as_task_regr(mtcars, target = "mpg")',
      formula: 'f : X<sup>p</sup> → Y; Y = {C<sub>1</sub>,…,C<sub>G</sub>} ⇒ classification, Y ⊆ ℝ ⇒ regression', q: 'Which object stores the data + the target name (+ positive class)?',
      food: 'The order ticket: which dish (target) from which ingredients (features).', football: 'The scouting question: "predict W/L" (classification) or "predict rushing yards" (regression).', moto: 'The job card: "pass/fail inspection?" (classification) or "predict lap time" (regression) from the bike’s specs (features).' },
    { id: 'learner', label: 'Learner + HPs', lec: 'MDA_02–05 · MDA_08', call: 'lrn("classif.rpart", cp = 0.01, predict_type = "prob")',
      formula: 'learner = algorithm + hyperparameters (data-independent)', q: 'Name two hyperparameters of rpart and of kknn. Parameter vs hyperparameter?',
      food: 'The recipe + oven settings chosen before cooking (temperature = hyperparameter).', football: 'The scheme + the coach\'s pre-game settings (tempo, personnel) = hyperparameters.', moto: 'The mechanic’s method + the settings fixed before the session (fuel map, gearing preset) = hyperparameters.' },
    { id: 'train', label: 'Train → Model', lec: 'MDA_05', call: 'learner$train(task, row_ids = train_set); learner$model',
      formula: 'R<sub>emp</sub>(θ) = 1/n Σ L(y<sub>i</sub>, ŷ<sub>i</sub>) → minimised over the model parameters θ', q: 'Why is the apparent (resubstitution) error too optimistic? (1-NN has 0 training error!)',
      food: 'Actually cooking: the cook learns how much salt (parameters) from tasting.', football: 'Film study: the system learns tendencies (parameters) from tape.', moto: 'The setup session: the ECU learns its trims (parameters) from the dyno runs.' },
    { id: 'predict', label: 'Predict', lec: 'MDA_05 · MDA_03', call: 'pred = learner$predict(task, row_ids = test_set)  |  learner$predict_newdata(newdata)',
      formula: 'ŷ = f̂(x); label = positive if p̂(x) ≥ θ', q: 'Lower θ ⇒ what happens to TPR and FPR?',
      food: 'Serving the dish to a new guest.', football: 'Calling the play against a new opponent.', moto: 'Diagnosing a bike that just rolled into the garage.' },
    { id: 'measure', label: 'Measure', lec: 'MDA_03 · MDA_05', call: 'pred$score(msr("classif.ce"))  |  pred$score(msrs(c("classif.acc", "classif.auc")))',
      formula: 'ce, acc, TPR, FPR, TNR, precision, F1, AUC · MSE, RMSE, MAE, R²', q: 'From a confusion matrix: compute precision, recall, F1.',
      food: 'The critic\'s scorecard (lower error = better).', football: 'The stat sheet: completion %, yards, turnovers.', moto: 'The lap timer / inspector’s checklist: seconds lost, faults found.' },
    { id: 'resample', label: 'Resampling', lec: 'MDA_06', call: 'rr = resample(task, learner, rsmp("cv", folds = 5)); rr$score(); rr$aggregate()',
      formula: 'bootstrap in-bag share 1 − (1 − 1/n)<sup>n</sup> → 1 − e<sup>−1</sup> ≈ 0.63', q: '10×10 repeated CV, n = 100: how often is each obs. trained on / tested on?',
      food: 'Several blind taste tests, each with portions the cook never tasted while cooking.', football: 'Several scrimmages vs. opponents the system never studied.', moto: 'Test rides on bikes that were NOT on the dyno during setup.' },
    { id: 'benchmark', label: 'Benchmark', lec: 'MDA_06', call: 'bmr = benchmark(benchmark_grid(tasks, learners, resamplings)); bmr$aggregate(); autoplot(bmr)',
      formula: '#iterations = Σ over (task × learner) of resampling iterations', q: 'Why always include a featureless baseline?',
      food: 'A cook-off: every recipe judged on the same blind tastings.', football: 'The combine: every prospect runs the same drills.', moto: 'A shootout: every bike rides the same track sessions.' },
    { id: 'tune', label: 'Tuning (inner)', lec: 'MDA_07 · MDA_08 · MDA_09', call: 'instance = ti(task, learner, resampling, measure, search_space, terminator); tnr("random_search")$optimize(instance)',
      formula: 'λ* = argmin<sub>λ∈Λ</sub> 1/k Σ L(A<sub>λ</sub>, D<sub>train</sub><sup>(i)</sup>, D<sub>valid</sub><sup>(i)</sup>)', q: 'Why is instance$result_y optimistically biased?',
      food: 'Test batches with different oven settings — judged by the same tasters each time.', football: 'Coordinators tweaking the call sheet in practice.', moto: 'Dyno sessions trying different fuel maps, judged by the same test rides each time.' },
    { id: 'nested', label: 'Nested (outer)', lec: 'MDA_08', call: 'at = auto_tuner(tuner = tnr("grid_search", resolution = 7), learner, resampling = rsmp("cv", folds = 3), measure, terminator, search_space)\nrr = resample(task, at, rsmp("cv", folds = 5), store_models = TRUE); extract_inner_tuning_results(rr)',
      formula: '#fits = outer folds × (evals × inner folds + 1)', q: 'Which loop picks λ, which loop reports the performance?',
      food: 'An independent judge panel that never saw the test batches.', football: 'Practice decides the plan (inner); the real games on Sunday grade it (outer).', moto: 'The dyno picks the map (inner); race day on a new track grades it (outer).' },
    { id: 'final', label: 'Final model', lec: 'MDA_06 · MDA_08', call: 'at$train(task)   # tune + fit once on ALL data, then predict_newdata()',
      formula: 'resampling models are discarded → one final fit on all data', q: 'You have 5 fold models. Which one do you deploy?',
      food: 'The signature dish served to the public, cooked with everything you learned.', football: 'The regular-season playbook, built with all the film you have.', moto: 'The race bike built once with every log you have.' }
  ];

  function vizPipeline(el, S) {
    let sel = 'tune';
    const panel = S.h('div', { class: 'note' });
    const f = S.fig(el, (s, W, H) => {
      const cols = W < 520 ? 2 : W < 820 ? 3 : 4;
      const rows = Math.ceil(STAGES.length / cols);
      const pad = 10, cw = (W - 2 * pad) / cols, rh = (H - 2 * pad) / rows;
      const pos = STAGES.map((st, i) => {
        const r = Math.floor(i / cols); let c = i % cols; if (r % 2 === 1) c = cols - 1 - c; // serpentine
        return { x: pad + c * cw + 6, y: pad + r * rh + 8, w: cw - 12, h: rh - 22 };
      });
      // arrows
      for (let i = 0; i < pos.length - 1; i++) {
        const a = pos[i], b = pos[i + 1];
        const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
        L(S, s, ax, ay, bx, by, { stroke: 'var(--grid)', sw: 3 });
      }
      // nesting brackets: tune inside nested
      STAGES.forEach((st, i) => {
        const p = pos[i], active = st.id === sel;
        const fill = st.id === 'tune' || st.id === 'nested' ? 'var(--c5)' : st.id === 'resample' || st.id === 'benchmark' ? 'var(--c2)' : st.id === 'final' ? 'var(--good)' : 'var(--c1)';
        R(S, s, p.x, p.y, p.w, p.h, { fill: active ? 'var(--accent)' : 'var(--panel)', stroke: fill, sw: active ? 3 : 2, rx: 8, cursor: true, onclick: () => { sel = st.id; f.redraw(); } });
        T(S, s, p.x + 8, p.y + 18, (i + 1) + '.', { size: 12, fill: active ? 'var(--bg)' : 'var(--muted)' });
        T(S, s, p.x + p.w / 2, p.y + p.h / 2 + 5, W < 520 && st.label.length > 14 ? st.label.split(' ')[0] : st.label, { anchor: 'middle', weight: 600, fill: active ? 'var(--bg)' : 'var(--ink)' });
        // invisible click overlay on text
        const ov = S.svg('rect', { x: p.x, y: p.y, width: p.w, height: p.h, fill: 'transparent', style: { cursor: 'pointer' } });
        ov.addEventListener('click', () => { sel = st.id; f.redraw(); }); s.appendChild(ov);
      });
      const st = STAGES.find(x => x.id === sel);
      panel.innerHTML = '<b>' + st.label + '</b> — <em>' + st.lec + '</em><br><b>Key mlr3 call:</b> <code>' + S.esc(st.call) + '</code><br><b>Key formula:</b> ' + st.formula +
        '<br><b>Typical exam question:</b> ' + st.q + '<br><b>Analogy:</b> ' + (SG.lens() === 'football' ? st.football : SG.lens() === 'moto' ? st.moto : SG.lens() === 'plain' ? 'Stage ' + (STAGES.indexOf(st) + 1) + ' of 11 in the pipeline.' : st.food) +
        (st.id === 'tune' || st.id === 'nested' ? '<br><em>Colour code: purple = the HPO / nested-resampling layer (lectures 07–09); green outline = performance assessment (06).</em>' : '');
    }, { height: 300, label: 'ML pipeline map' });
    el.appendChild(S.controls(
      S.button('◀ previous stage', () => { const i = STAGES.findIndex(x => x.id === sel); sel = STAGES[(i + STAGES.length - 1) % STAGES.length].id; f.redraw(); }, { kind: 'ghost' }),
      S.button('next stage ▶', () => { const i = STAGES.findIndex(x => x.id === sel); sel = STAGES[(i + 1) % STAGES.length].id; f.redraw(); }, { kind: 'primary' })
    ));
    el.appendChild(panel);
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* =========================================================
     VIZ 3 — formula flash
     ========================================================= */
  const FLASH = [
    { n: 'Precision', pre: 'prec = TP / (TP + ', ans: 'FP', post: ')', d: ['FN', 'TN', 'TP'] },
    { n: 'Recall / TPR', pre: 'tpr = TP / (TP + ', ans: 'FN', post: ')', d: ['FP', 'TN', 'FP + FN'] },
    { n: 'Specificity / TNR', pre: 'tnr = TN / (TN + ', ans: 'FP', post: ')', d: ['FN', 'TP', 'TP + FN'] },
    { n: 'False positive rate', pre: 'fpr = FP / (', ans: 'TN + FP', post: ') = 1 − tnr', d: ['TP + FP', 'TP + FN', 'FP + FN'] },
    { n: 'F1 score', pre: 'F1 = 2·TP / (2·TP + ', ans: 'FP + FN', post: ')', d: ['FP + TN', 'TN', 'FN + TN'] },
    { n: 'Accuracy', pre: 'acc = (TP + TN) / ', ans: '(TP + FP + FN + TN)', post: '', d: ['(TP + FP)', '(TN + FP)', '(TP + FN)'] },
    { n: 'R²', pre: 'R² = 1 − ', ans: 'SSRes / SSTot', post: '', d: ['SSReg / SSRes', 'SSTot / SSRes', 'MSE / SSTot'] },
    { n: 'Adjusted R²', pre: 'R²adj = 1 − (1 − R²) · (n − 1) / ', ans: '(n − p − 1)', post: '', d: ['(n − p)', '(n + p − 1)', '(p − 1)'] },
    { n: 'MSE', pre: 'MSE = ', ans: '1/n', post: ' · SSRes', d: ['1/(n−1)', 'n', '1/p'] },
    { n: 'RMSE', pre: 'RMSE = ', ans: '√MSE', post: '', d: ['MSE²', 'MAE²', '√MAE'] },
    { n: 'Gini impurity', pre: 'i(t) = 1 − Σₖ ', ans: 'p̂ₜ(Cₖ)²', post: '', d: ['log₂ p̂ₜ(Cₖ)', 'max p̂ₜ(Cₖ)', 'p̂ₜ(Cₖ)'] },
    { n: 'Entropy', pre: 'i(t) = −Σₖ p̂ₜ(Cₖ) · ', ans: 'log₂ p̂ₜ(Cₖ)', post: '', d: ['(1 − p̂ₜ(Cₖ))', 'p̂ₜ(Cₖ)²', 'ln(1 − p̂ₜ(Cₖ))'] },
    { n: 'Misclassification impurity', pre: 'i(t) = 1 − ', ans: 'maxₖ p̂ₜ(Cₖ)', post: '', d: ['minₖ p̂ₜ(Cₖ)', 'Σₖ p̂ₜ(Cₖ)²', 'meanₖ p̂ₜ(Cₖ)'] },
    { n: 'Impurity decrease', pre: 'Δi(s,t) = i(t) − ', ans: '|t_L|/|t|', post: '·i(t_L) − |t_R|/|t|·i(t_R)', d: ['1/2', '|t|/|t_L|', '|t_R|/|t|'] },
    { n: 'Bootstrap in-bag share', pre: 'P(obs. drawn ≥ once) = 1 − ', ans: '(1 − 1/n)ⁿ', post: ' → 0.63', d: ['(1/n)ⁿ', '1/n', 'e⁻ⁿ'] },
    { n: '(1+1)-ES', pre: 'x_{k+1} = x_k + z_k,  z_k ~ ', ans: 'N(0, Σ)', post: '', d: ['U(0, 1)', 'Bernoulli(0.5)', 'N(x_k, 1/n)'] },
    { n: 'Fitness-proportional selection', pre: 'P(x selected) = f(x) / ', ans: 'Σ_y f(y)', post: '', d: ['max_y f(y)', 'μ', 'λ'] },
    { n: 'Expected Improvement', pre: 'EI(x) = E[ max( ', ans: 'f_min − f̂(x)', post: ', 0 ) ]', d: ['f̂(x) − f_min', 'f_max − f̂(x)', 'σ(x)'] },
    { n: 'Successive Halving budget', pre: 'total budget = ( ⌊log_η R⌋ + 1 ) · ', ans: 'R', post: '', d: ['R²', 'η', 'η·R²'] },
    { n: 'Hyperband budget', pre: 'total budget = ( ⌊log_η R⌋ + 1 )', ans: '²', post: ' · R', d: ['³', '¹ (same as SH)', '·η'] },
    { n: 'kNN class probability', pre: 'p̂_Cg(x) = ', ans: '1/k', post: ' · Σ_{x̃∈N_k(x)} 1(f(x̃) = C_g)', d: ['1/n', 'k', '1/(k−1)'] },
    { n: 'MAE', pre: 'MAE = 1/n Σ ', ans: '|yᵢ − ŷᵢ|', post: '', d: ['(yᵢ − ŷᵢ)²', '(ŷᵢ − ȳ)²', '|yᵢ − ȳ|'] }
  ];
  /* KaTeX versions of the FLASH items (same order of distractors as FLASH[i].d); used when window.katex exists */
  const FLASH_TEX = {
    'Precision': ['\\mathrm{prec} = \\dfrac{TP}{TP + ', 'FP', '}', ['FN', 'TN', 'TP']],
    'Recall / TPR': ['\\mathrm{tpr} = \\dfrac{TP}{TP + ', 'FN', '}', ['FP', 'TN', 'FP + FN']],
    'Specificity / TNR': ['\\mathrm{tnr} = \\dfrac{TN}{TN + ', 'FP', '}', ['FN', 'TP', 'TP + FN']],
    'False positive rate': ['\\mathrm{fpr} = \\dfrac{FP}{', 'TN + FP', '} = 1 - \\mathrm{tnr}', ['TP + FP', 'TP + FN', 'FP + FN']],
    'F1 score': ['F_1 = \\dfrac{2\\,TP}{2\\,TP + ', 'FP + FN', '}', ['FP + TN', 'TN', 'FN + TN']],
    'Accuracy': ['\\mathrm{acc} = \\dfrac{TP + TN}{', 'TP + FP + FN + TN', '}', ['TP + FP', 'TN + FP', 'TP + FN']],
    'R²': ['R^2 = 1 - ', '\\dfrac{SS_{Res}}{SS_{Tot}}', '', ['\\dfrac{SS_{Reg}}{SS_{Res}}', '\\dfrac{SS_{Tot}}{SS_{Res}}', '\\dfrac{\\mathrm{MSE}}{SS_{Tot}}']],
    'Adjusted R²': ['R^2_{adj} = 1 - (1 - R^2)\\,\\dfrac{n - 1}{', 'n - p - 1', '}', ['n - p', 'n + p - 1', 'p - 1']],
    'MSE': ['\\mathrm{MSE} = ', '\\tfrac{1}{n}', '\\cdot SS_{Res}', ['\\tfrac{1}{n-1}', 'n', '\\tfrac{1}{p}']],
    'RMSE': ['\\mathrm{RMSE} = ', '\\sqrt{\\mathrm{MSE}}', '', ['\\mathrm{MSE}^2', '\\mathrm{MAE}^2', '\\sqrt{\\mathrm{MAE}}']],
    'Gini impurity': ['i(t) = 1 - \\sum_k ', '\\hat p_t(C_k)^2', '', ['\\log_2 \\hat p_t(C_k)', '\\max \\hat p_t(C_k)', '\\hat p_t(C_k)']],
    'Entropy': ['i(t) = -\\sum_k \\hat p_t(C_k) \\cdot ', '\\log_2 \\hat p_t(C_k)', '', ['(1 - \\hat p_t(C_k))', '\\hat p_t(C_k)^2', '\\ln(1 - \\hat p_t(C_k))']],
    'Misclassification impurity': ['i(t) = 1 - ', '\\max_k \\hat p_t(C_k)', '', ['\\min_k \\hat p_t(C_k)', '\\sum_k \\hat p_t(C_k)^2', '\\operatorname{mean}_k \\hat p_t(C_k)']],
    'Impurity decrease': ['\\Delta i(s,t) = i(t) - ', '\\tfrac{|t_L|}{|t|}', '\\, i(t_L) - \\tfrac{|t_R|}{|t|}\\, i(t_R)', ['\\tfrac{1}{2}', '\\tfrac{|t|}{|t_L|}', '\\tfrac{|t_R|}{|t|}']],
    'Bootstrap in-bag share': ['P(\\text{drawn} \\ge 1\\times) = 1 - ', '\\left(1 - \\tfrac{1}{n}\\right)^n', '\\to 0.63', ['\\left(\\tfrac{1}{n}\\right)^n', '\\tfrac{1}{n}', 'e^{-n}']],
    '(1+1)-ES': ['x_{k+1} = x_k + z_k,\\quad z_k \\sim ', '\\mathcal{N}(0, \\Sigma)', '', ['U(0, 1)', '\\mathrm{Bernoulli}(0.5)', '\\mathcal{N}(x_k, 1/n)']],
    'Fitness-proportional selection': ['P(x \\text{ selected}) = \\dfrac{f(x)}{', '\\sum_y f(y)', '}', ['\\max_y f(y)', '\\mu', '\\lambda']],
    'Expected Improvement': ['\\mathrm{EI}(x) = \\mathbb{E}\\left[\\max\\left(', 'f_{min} - \\hat f(x)', ',\\ 0\\right)\\right]', ['\\hat f(x) - f_{min}', 'f_{max} - \\hat f(x)', '\\sigma(x)']],
    'Successive Halving budget': ['B = \\left(\\lfloor \\log_\\eta R \\rfloor + 1\\right) \\cdot ', 'R', '', ['R^2', '\\eta', '\\eta R^2']],
    'Hyperband budget': ['B = \\left(\\lfloor \\log_\\eta R \\rfloor + 1\\right)^{', '2', '} \\cdot R', ['3', '1', '\\eta']],
    'kNN class probability': ['\\hat p_{C_g}(x) = ', '\\tfrac{1}{k}', '\\sum_{\\tilde x \\in N_k(x)} \\mathbb{1}(f(\\tilde x) = C_g)', ['\\tfrac{1}{n}', 'k', '\\tfrac{1}{k-1}']],
    'MAE': ['\\mathrm{MAE} = \\tfrac{1}{n}\\sum_i ', '\\lvert y_i - \\hat y_i \\rvert', '', ['(y_i - \\hat y_i)^2', '(\\hat y_i - \\bar y)^2', '\\lvert y_i - \\bar y \\rvert']]
  };
  /** render TeX to an HTML string with KaTeX, or null when KaTeX is unavailable / fails */
  function texHTML(tex, display) {
    const kx = window.katex;
    if (!kx || typeof kx.renderToString !== 'function') return null;
    try { return kx.renderToString(tex, { throwOnError: false, displayMode: !!display, strict: 'ignore' }); } catch (e) { return null; }
  }
  function vizFormulaFlash(el, S) {
    const r = S.rng(909); let idx = 0, score = 0, seen = 0, answered = false;
    const order = shuffle(FLASH.map((_, i) => i), r);
    const box = S.h('div', { class: 'note' }); const fb = S.h('div', {}); const opts = S.h('div', { class: 'sg-controls' });
    const head = S.h('div', {});
    // KaTeX view of the formula with the blank (or the revealed answer) boxed; falls back to the plain-text version
    function formulaHTML(it, fill, ok) {
      const tx = FLASH_TEX[it.n];
      const k = tx && texHTML(tx[0] + '{\\boxed{' + (fill == null ? '\\;?\\;' : tx[1]) + '}}' + tx[2], true);
      if (k) return '<div class="formula is-tex" style="' + (fill == null ? '' : 'outline:2px solid var(--' + (ok ? 'good' : 'bad') + ');outline-offset:2px') + '">' + k + '</div>';
      return '<div class="formula">' + S.esc(it.pre) + (fill == null ? '<span style="border-bottom:2px solid var(--accent);padding:0 1.2em">?</span>'
        : '<b style="color:var(--' + (ok ? 'good' : 'bad') + ')">' + S.esc(it.ans) + '</b>') + S.esc(it.post) + '</div>';
    }
    function optLabel(it, o) {
      const tx = FLASH_TEX[it.n]; if (!tx) return null;
      const all = [it.ans].concat(it.d), i = all.indexOf(o); if (i < 0) return null;
      return texHTML(i === 0 ? tx[1] : tx[3][i - 1], false);
    }
    function render() {
      const it = FLASH[order[idx % order.length]]; answered = false;
      head.innerHTML = '<b>' + it.n + '</b> · score ' + score + '/' + seen;
      box.innerHTML = formulaHTML(it, null);
      fb.innerHTML = '';
      while (opts.firstChild) opts.removeChild(opts.firstChild);
      shuffle([it.ans].concat(it.d), r).forEach(o => {
        const b = S.button(o, () => {
          if (answered) return; answered = true; seen++;
          const ok = o === it.ans; if (ok) score++;
          SG.sfx && SG.sfx.play(ok ? 'correct' : 'wrong');
          box.innerHTML = formulaHTML(it, o, ok);
          fb.innerHTML = (ok ? '✔ Correct.' : '✘ You picked <code>' + S.esc(o) + '</code>.') + ' Score ' + score + '/' + seen + '.';
          head.innerHTML = '<b>' + it.n + '</b> · score ' + score + '/' + seen;
        }, { kind: 'ghost' });
        const lab = optLabel(it, o); if (lab) { b.innerHTML = lab; b.setAttribute('aria-label', o); }
        opts.appendChild(b);
      });
    }
    el.appendChild(head); el.appendChild(box); el.appendChild(opts); el.appendChild(fb);
    el.appendChild(S.controls(S.button('next formula ▶', () => { idx++; render(); }, { kind: 'primary' })));
    render();
  }

  /* =========================================================
     VIZ 4 — confusion-matrix calculator
     ========================================================= */
  function vizConfusion(el, S) {
    let TP = 4, FP = 0, FN = 2, TN = 4; // Tutorial 02, Ex. 1 (spam)
    const out = S.h('div', { class: 'note' });
    const f = S.fig(el, (s, W, H) => {
      const n = TP + FP + FN + TN, d = (a, b) => b === 0 ? NaN : a / b;
      const prec = d(TP, TP + FP), rec = d(TP, TP + FN), tnr = d(TN, TN + FP), fpr = d(FP, TN + FP), acc = d(TP + TN, n), f1 = d(2 * TP, 2 * TP + FP + FN);
      const ms = [['acc', acc], ['ce', 1 - acc], ['TPR/recall', rec], ['TNR/spec', tnr], ['FPR', fpr], ['precision', prec], ['F1', f1]];
      // matrix
      const mx = 12, my = 30, cs = Math.min(70, (W < 520 ? W - 30 : 240) / 3);
      T(S, s, mx + cs * 1.5, 16, 'true class', { anchor: 'middle', size: 12, fill: 'var(--muted)' });
      T(S, s, mx + cs, my + 14, 'pos', { anchor: 'middle', size: 12 }); T(S, s, mx + cs * 2, my + 14, 'neg', { anchor: 'middle', size: 12 });
      const cells = [['TP', TP, 'var(--good)'], ['FP', FP, 'var(--bad)'], ['FN', FN, 'var(--bad)'], ['TN', TN, 'var(--good)']];
      cells.forEach((c, i) => {
        const cx = mx + cs * (0.5 + (i % 2)), cy = my + 22 + cs * Math.floor(i / 2);
        R(S, s, cx, cy, cs - 4, cs - 4, { fill: c[2], rx: 6 });
        T(S, s, cx + (cs - 4) / 2, cy + (cs - 4) / 2 - 4, c[0], { anchor: 'middle', size: 12, fill: 'var(--bg)' });
        T(S, s, cx + (cs - 4) / 2, cy + (cs - 4) / 2 + 14, String(c[1]), { anchor: 'middle', size: 14, weight: 700, fill: 'var(--bg)' });
      });
      T(S, s, mx, my + 22 + cs * 0.5, 'ŷ=+', { size: 12 }); T(S, s, mx, my + 22 + cs * 1.5, 'ŷ=−', { size: 12 });
      // bars
      const bx0 = W < 520 ? 12 : mx + cs * 2.8 + 20, by0 = W < 520 ? my + 30 + cs * 2 : 20, bw = W - bx0 - 50, bh = Math.min(24, ((W < 520 ? H - by0 : H - 30) - 10) / ms.length - 4);
      const sc = S.scale([0, 1], [bx0 + 80, bx0 + 80 + Math.max(40, bw - 80)]);
      ms.forEach((m, i) => {
        const y = by0 + i * (bh + 4);
        T(S, s, bx0, y + bh * 0.7, m[0], { size: 12 });
        R(S, s, sc(0), y, sc(1) - sc(0), bh, { fill: 'var(--grid)', rx: 2 });
        if (Number.isFinite(m[1])) R(S, s, sc(0), y, sc(m[1]) - sc(0), bh, { fill: S.color(i + 1), rx: 2 });
        T(S, s, sc(1) + 6, y + bh * 0.7, Number.isFinite(m[1]) ? S.fmt(m[1]) : 'n/a', { size: 12 });
      });
      out.innerHTML = '<b>Worked:</b> precision = ' + TP + '/(' + TP + '+' + FP + ') = ' + S.fmt(prec) + ' · recall = ' + TP + '/(' + TP + '+' + FN + ') = ' + S.fmt(rec) +
        ' · F1 = 2·' + TP + '/(2·' + TP + '+' + FP + '+' + FN + ') = ' + S.fmt(f1) + ' · FPR = ' + FP + '/(' + TN + '+' + FP + ') = ' + S.fmt(fpr) +
        ' · acc = (' + TP + '+' + TN + ')/' + n + ' = ' + S.fmt(acc) + '. <em>Defaults = Tutorial 02 Ex. 1 (spam = positive).</em>';
    }, { height: 340, label: 'confusion matrix calculator' });
    const mk = (lab, get, set) => S.slider({ label: lab, min: 0, max: 60, value: get(), onInput: v => { set(v); f.redraw(); } });
    el.appendChild(S.controls(mk('TP', () => TP, v => TP = v), mk('FP', () => FP, v => FP = v), mk('FN', () => FN, v => FN = v), mk('TN', () => TN, v => TN = v)));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* =========================================================
     VIZ 5 — impurity split calculator (Gini / entropy / misclassification)
     ========================================================= */
  function vizImpurity(el, S) {
    let lp = 0, ln = 2, rp = 3, rn = 0; // fruit example, size = small split (MDA_04)
    const out = S.h('div', { class: 'note' });
    const gini = (a, b) => { const n = a + b; if (!n) return 0; const p = a / n, q = b / n; return 1 - p * p - q * q; };
    const ent = (a, b) => { const n = a + b; if (!n) return 0; return [a, b].reduce((s, c) => c ? s - (c / n) * Math.log2(c / n) : s, 0); };
    const mis = (a, b) => { const n = a + b; if (!n) return 0; return 1 - Math.max(a, b) / n; };
    const f = S.fig(el, (s, W, H) => {
      const P = lp + rp, N = ln + rn, n = P + N;
      const rows = [['Gini', gini], ['entropy', ent], ['misclass.', mis]];
      const pad = 12, sc = S.scale([0, 1], [pad + 90, W - pad - 60]);
      T(S, s, pad, 18, 'parent ' + P + '+/' + N + '−  →  left ' + lp + '+/' + ln + '−  |  right ' + rp + '+/' + rn + '−', { size: 12, weight: 600 });
      rows.forEach((r, i) => {
        const y = 40 + i * 70, ip = r[1](P, N), il = r[1](lp, ln), ir = r[1](rp, rn);
        const dec = ip - ((lp + ln) / (n || 1)) * il - ((rp + rn) / (n || 1)) * ir;
        T(S, s, pad, y + 14, r[0], { size: 13, weight: 600 });
        [['i(t)', ip, 'var(--c1)'], ['Δi', dec, 'var(--good)']].forEach((b, j) => {
          const yy = y + j * 24; R(S, s, sc(0), yy, sc(1) - sc(0), 18, { fill: 'var(--grid)', rx: 2 });
          R(S, s, sc(0), yy, Math.max(0, sc(Math.max(0, b[1])) - sc(0)), 18, { fill: b[2], rx: 2 });
          T(S, s, sc(0) - 6, yy + 13, b[0], { anchor: 'end', size: 12 });
          T(S, s, sc(1) + 6, yy + 13, S.fmt(b[1]), { size: 12 });
        });
      });
      const g = rows[0][1];
      out.innerHTML = '<b>Gini worked:</b> i(t) = 1 − (' + P + '/' + n + ')² − (' + N + '/' + n + ')² = ' + S.fmt(g(P, N)) +
        '; Δi = ' + S.fmt(g(P, N)) + ' − ' + (lp + ln) + '/' + n + '·' + S.fmt(g(lp, ln)) + ' − ' + (rp + rn) + '/' + n + '·' + S.fmt(g(rp, rn)) +
        ' = ' + /* 2dp exception: small Δi (e.g. 0.013) keeps 2 significant digits */ S.sig(g(P, N) - (lp + ln) / (n || 1) * g(lp, ln) - (rp + rn) / (n || 1) * g(rp, rn)) +
        '. <em>Defaults = MDA_04 fruit example, split "size = small" (Δi = 0.48). Try left 1+/1−, right 2+/1− for "color = green" (Δi ≈ 0.013).</em>'; // 2dp exception: Δi ≈ 0.013 keeps 2 significant digits (0.01 would hide it)
    }, { height: 250, label: 'impurity calculator' });
    const mk = (lab, get, set) => S.slider({ label: lab, min: 0, max: 10, value: get(), onInput: v => { set(v); f.redraw(); } });
    el.appendChild(S.controls(mk('left +', () => lp, v => lp = v), mk('left −', () => ln, v => ln = v), mk('right +', () => rp, v => rp = v), mk('right −', () => rn, v => rn = v)));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* =========================================================
     VIZ 6 — "what does it return?" mlr3 drill
     ========================================================= */
  const RET = [
    ['tsk("sonar")', 'Task (TaskClassif)'], ['lrn("classif.rpart")', 'Learner'], ['msr("classif.ce")', 'Measure'], ['rsmp("cv", folds = 5)', 'Resampling (not yet instantiated)'],
    ['learner$train(task)', 'the Learner itself (model now stored in $model)'], ['learner$predict(task)', 'Prediction (PredictionClassif / PredictionRegr)'],
    ['prediction$score(msr("classif.acc"))', 'named numeric (the score)'], ['resample(task, learner, resampling)', 'ResampleResult'],
    ['rr$score()', 'data.table: one row per iteration'], ['rr$aggregate()', 'named numeric (aggregated, default mean)'],
    ['benchmark_grid(tasks, learners, resamplings)', 'design data.table (cross-join)'], ['benchmark(design)', 'BenchmarkResult'],
    ['ti(task, learner, resampling, measure, search_space, terminator)', 'TuningInstance (…BatchSingleCrit)'], ['tnr("random_search")', 'Tuner'],
    ['trm("evals", n_evals = 50)', 'Terminator'], ['auto_tuner(tuner, learner, resampling, measure, terminator, search_space)', 'AutoTuner (behaves like a Learner)'],
    ['ps(cp = p_dbl(0.001, 0.5))', 'ParamSet (search space)'], ['po("imputemedian") %>>% lrn("classif.kknn")', 'Graph'],
    ['as_learner(graph)', 'GraphLearner'], ['tuner$optimize(instance)', 'data.table with best configuration (also stored in instance$result)'],
    ['extract_inner_tuning_results(rr)', 'data.table: best config per outer fold'], ['partition(task, ratio = 0.8)', 'list with $train and $test row ids']
  ];
  function vizReturns(el, S) {
    const r = S.rng(2027); let i = 0, score = 0, seen = 0; const order = shuffle(RET.map((_, k) => k), r);
    const q = S.h('div', { class: 'formula' }), opts = S.h('div', { class: 'sg-controls' }), fb = S.h('div', {});
    function render() {
      const it = RET[order[i % order.length]]; let done = false;
      q.innerHTML = '<code>' + S.esc(it[0]) + '</code>  →  returns … ?';
      fb.innerHTML = 'Score ' + score + '/' + seen;
      while (opts.firstChild) opts.removeChild(opts.firstChild);
      const others = shuffle(RET.filter(x => x[1] !== it[1]).map(x => x[1]), r).filter((v, k, a) => a.indexOf(v) === k).slice(0, 3);
      shuffle([it[1]].concat(others), r).forEach(o => opts.appendChild(S.button(o, () => {
        if (done) return; done = true; seen++; if (o === it[1]) score++;
        fb.innerHTML = (o === it[1] ? '✔ ' : '✘ Correct answer: <b>' + S.esc(it[1]) + '</b>. ') + 'Score ' + score + '/' + seen;
      }, { kind: 'ghost' })));
    }
    el.appendChild(q); el.appendChild(opts); el.appendChild(fb);
    el.appendChild(S.controls(S.button('next call ▶', () => { i++; render(); }, { kind: 'primary' })));
    render();
  }

  /* =========================================================
     VIZ 7 — resampling numbers (train size, fits, test uses)
     ========================================================= */
  function vizResampling(el, S) {
    let n = 100, metric = 'fits';
    const methods = n => [
      { k: 'holdout 4/5', train: 0.8 * n, uniq: 0.8 * n, fits: 1, test: 0.2 },
      { k: '10-fold CV', train: 0.9 * n, uniq: 0.9 * n, fits: 10, test: 1 },
      { k: 'LOO', train: n - 1, uniq: n - 1, fits: n, test: 1 },
      { k: '10×10 rep. CV', train: 0.9 * n, uniq: 0.9 * n, fits: 100, test: 10 },
      { k: 'bootstrap B=100', train: n, uniq: n * (1 - Math.pow(1 - 1 / n, n)), fits: 100, test: 100 * Math.pow(1 - 1 / n, n) },
      { k: 'subsampl. B=100, 4/5', train: 0.8 * n, uniq: 0.8 * n, fits: 100, test: 100 * 0.2 }
    ];
    const out = S.h('div', { class: 'note' });
    const lab = { fits: 'number of model fits', uniq: 'unique obs. per training set', test: 'avg. times each obs. is in a test set' };
    const f = S.fig(el, (s, W, H) => {
      const ms = methods(n), vals = ms.map(m => m[metric]), mx = Math.max(...vals) || 1;
      const pad = 10, lw = W < 520 ? 110 : 150, sc = S.scale([0, mx], [pad + lw, W - pad - 50]);
      T(S, s, pad, 16, lab[metric] + ' (n = ' + n + ')', { size: 13, weight: 600 });
      const bh = (H - 40) / ms.length - 6;
      ms.forEach((m, i) => {
        const y = 30 + i * (bh + 6);
        T(S, s, pad, y + bh * 0.65, m.k, { size: 12 });
        R(S, s, sc(0), y, sc(m[metric]) - sc(0), bh, { fill: S.color(i + 1), rx: 3 });
        T(S, s, sc(m[metric]) + 5, y + bh * 0.65, S.fmt(m[metric], 1), { size: 12 });
      });
      out.innerHTML = 'Tutorial 05&06 Ex. 1 (n = 100): 10×10 CV → each obs. trained on 90×, tested 10×, training sets of 90. LOO → trained 99×, tested once, 99 per set. ' +
        'Bootstrap ×100 → each set has n = ' + n + ' draws but only ≈ ' + S.fmt(n * (1 - Math.pow(1 - 1 / n, n)), 1) + ' unique obs.; each obs. is out-of-bag in ≈ ' + S.fmt(100 * Math.pow(1 - 1 / n, n), 1) + ' of 100 iterations.';
    }, { height: 260, label: 'resampling comparison' });
    el.appendChild(S.controls(
      S.slider({ label: 'n observations', min: 10, max: 1000, step: 10, value: n, onInput: v => { n = v; f.redraw(); } }),
      S.select({ label: 'show', value: metric, options: [{ value: 'fits', label: 'model fits' }, { value: 'uniq', label: 'unique train obs.' }, { value: 'test', label: 'test uses per obs.' }], onChange: v => { metric = v; f.redraw(); } })
    ));
    el.appendChild(out);
    return () => f.destroy();
  }

  /* =========================================================
     VIZ 8 — decision helper
     ========================================================= */
  function vizDecision(el, S) {
    const st = { what: 'hpo', fid: 'no', real: 'yes', cost: 'expensive', n: 'small', dup: 'ok', inst: 'no' };
    const out = S.h('div', { class: 'note' });
    const ctrl = S.h('div', {});
    function rec() {
      if (st.what === 'hpo') {
        let r, why;
        if (st.fid === 'yes') { r = 'BOHB (Hyperband for multi-fidelity + BO for sampling) — or plain Hyperband: <code>tnr("hyperband", eta = 3)</code> with a budget-tagged parameter'; why = 'slide "Recommendations": if multiple fidelities can be used → BOHB.'; }
        else if (st.inst === 'yes') { r = 'irace: <code>tnr("irace")</code> — racing with Friedman tests over instances (= resampling folds)'; why = 'irace stops statistically worse configurations early; needs a notion of problem instance.'; }
        else if (st.real === 'yes') { r = st.cost === 'expensive' ? 'Bayesian optimization with a Gaussian-process surrogate (mlr3mbo), acquisition = EI' : 'CMA-ES: <code>tnr("cmaes")</code> (cheap evaluations, hundreds+)'; why = 'all parameters real-valued → ' + (st.cost === 'expensive' ? 'expensive: BO with GPs.' : 'cheap: CMA-ES.'); }
        else { r = 'SMAC (BO with a random-forest surrogate) or TPE; random search as baseline'; why = 'complex, mixed/conditional search spaces are poorly represented by GPs → random-forest surrogate.'; }
        out.innerHTML = '<b>Recommendation:</b> ' + r + '<br><em>Why:</em> ' + why + '<br>Always compare against <b>random search</b> (preferred over grid search) as a baseline, and evaluate the tuned learner with <b>nested resampling</b> (<code>auto_tuner</code> inside <code>resample</code>/<code>benchmark</code>).';
      } else {
        let r, why;
        if (st.n === 'large') { r = 'holdout (e.g. <code>rsmp("holdout", ratio = 4/5)</code>) or 5/10-fold CV'; why = 'with large n one split is already statistically meaningful and cheap.'; }
        else if (st.cost === 'expensive') { r = '5- or 10-fold CV: <code>rsmp("cv", folds = 10)</code>'; why = 'small data rules out holdout; LOO (n fits) and many bootstrap repeats are too costly.'; }
        else if (st.dup === 'problem') { r = 'repeated CV <code>rsmp("repeated_cv", repeats = 10, folds = 10)</code> or subsampling'; why = 'bootstrap in-bag samples contain duplicates — some learners cannot deal with them (e.g. kNN: a duplicate is its own neighbour).'; }
        else { r = 'repeated CV, or bootstrap <code>rsmp("bootstrap", repeats = 200)</code>'; why = 'small data + cheap fits → many repetitions reduce variance; bootstrap is the most flexible to scale up/down (but OOB estimate tends to be pessimistic).'; }
        out.innerHTML = '<b>Recommendation:</b> ' + r + '<br><em>Why:</em> ' + why + '<br>Small data → don\'t use holdout, CV with few folds, or subsampling with a small ratio (slide "Best Practices").';
      }
    }
    function build() {
      while (ctrl.firstChild) ctrl.removeChild(ctrl.firstChild);
      const sel = (label, key, opts) => S.select({ label, value: st[key], options: opts.map(o => ({ value: o[0], label: o[1] })), onChange: v => { st[key] = v; if (key === 'what') build(); rec(); } });
      const parts = [sel('I need to choose…', 'what', [['hpo', 'an HPO method'], ['rs', 'a resampling strategy']])];
      if (st.what === 'hpo') {
        parts.push(sel('budget/fidelity parameter available?', 'fid', [['no', 'no'], ['yes', 'yes (epochs, #trees, data fraction)']]));
        parts.push(sel('statistical racing over instances wanted?', 'inst', [['no', 'no'], ['yes', 'yes']]));
        parts.push(sel('all hyperparameters real-valued?', 'real', [['yes', 'yes'], ['no', 'no (integer/categorical/conditional)']]));
        parts.push(sel('one evaluation is…', 'cost', [['expensive', 'expensive'], ['cheap', 'cheap']]));
      } else {
        parts.push(sel('data set size', 'n', [['small', 'small'], ['large', 'large']]));
        parts.push(sel('one model fit is…', 'cost', [['expensive', 'expensive'], ['cheap', 'cheap']]));
        parts.push(sel('learner and duplicate rows', 'dup', [['ok', 'fine'], ['problem', 'problematic']]));
      }
      ctrl.appendChild(S.controls(...parts));
    }
    el.appendChild(ctrl); el.appendChild(out); build(); rec();
  }

  /* =========================================================
     VIZ 9 — spot the difference (A vs B)
     ========================================================= */
  const SPOT = [
    ['parameter', 'hyperparameter', 'The splits of a decision tree / weights of a network', 0], ['parameter', 'hyperparameter', 'minsplit, cp, k of kNN — set before training', 1],
    ['learner', 'model', 'lrn("classif.kknn") before $train() — $model is NULL', 0], ['learner', 'model', 'An instantiation fitted to the data; needed to predict', 1],
    ['inner resampling', 'outer resampling', 'Chooses the hyperparameter configuration (inside each training fold)', 0], ['inner resampling', 'outer resampling', 'Estimates the generalisation error of the tuned learner', 1],
    ['TPR (recall)', 'precision', 'Of all truly positive observations, which share did we detect?', 0], ['TPR (recall)', 'precision', 'Of all observations predicted positive, which share is truly positive?', 1],
    ['FPR', 'FNR', 'False alarms among the truly negative: FP/(TN+FP)', 0], ['FPR', 'FNR', 'Missed positives among the truly positive: FN/(TP+FN)', 1],
    ['(μ+λ)-selection', '(μ,λ)-selection', 'Survivors chosen from parents AND offspring — elitism possible', 0], ['(μ+λ)-selection', '(μ,λ)-selection', 'All parents die; needs λ ≥ μ; enables random walks', 1],
    ['crossover / recombination', 'mutation', 'Variation operator with A > 1 parents', 0], ['crossover / recombination', 'mutation', 'Variation with A = 1 — small random change, drives exploration', 1],
    ['Gini', 'entropy', 'Used by CART: 1 − Σ p̂²', 0], ['Gini', 'entropy', 'Used by C4.5: −Σ p̂ log₂ p̂; max 1 for a 50/50 binary node', 1],
    ['grid search', 'random search', 'Exhaustive; resolution per parameter; curse of dimensionality', 0], ['grid search', 'random search', 'Covers each parameter more densely when few parameters matter', 1],
    ['holdout', 'subsampling', 'One single train/test split', 0], ['holdout', 'subsampling', 'B repeated holdouts drawn without replacement', 1],
    ['overfitting', 'underfitting', 'kNN with k = 1: perfect on training data, worse on new data', 0], ['overfitting', 'underfitting', 'kNN with huge k: practically a majority vote', 1],
    ['resample()', 'benchmark()', 'One learner, one task, one resampling → ResampleResult', 0], ['resample()', 'benchmark()', 'Many learners × tasks via a design grid → BenchmarkResult', 1],
    ['bootstrap', 'subsampling', 'Draw n with replacement; ~63.2 % unique in-bag; out-of-bag = test', 0], ['bootstrap', 'subsampling', 'Draw a fraction (e.g. 4/5) without replacement', 1],
    ['Successive Halving', 'Hyperband', 'One run: keep best 1/η, multiply budget by η', 0], ['Successive Halving', 'Hyperband', 'Several brackets of SH with fewer stages and constant budget per bracket', 1],
    ['BO (GP surrogate)', 'SMAC', 'Classical BO for real-valued spaces', 0], ['BO (GP surrogate)', 'SMAC', 'Random-forest surrogate for complex/categorical spaces', 1],
    ['exploration', 'exploitation', 'Mutation / random search: evaluate configurations far from previous ones', 0], ['exploration', 'exploitation', 'Selection: refine around good configurations', 1]
  ];
  function vizSpot(el, S) {
    const r = S.rng(77); let order = shuffle(SPOT.map((_, i) => i), r), i = 0, score = 0, seen = 0;
    const q = S.h('div', { class: 'note' }), btns = S.h('div', { class: 'sg-controls' }), fb = S.h('div', {});
    function render() {
      const it = SPOT[order[i % order.length]]; let done = false;
      q.innerHTML = '<b>Which one is described?</b><br>“' + it[2] + '”';
      fb.innerHTML = 'Score ' + score + '/' + seen;
      while (btns.firstChild) btns.removeChild(btns.firstChild);
      [it[0], it[1]].forEach((lab, k) => btns.appendChild(S.button(lab, () => {
        if (done) return; done = true; seen++; const ok = k === it[3]; if (ok) score++;
        fb.innerHTML = (ok ? '✔ Right — ' : '✘ No — it is <b>' + S.esc(it[it[3]]) + '</b>. ') + 'Score ' + score + '/' + seen;
      }, { kind: 'ghost' })));
    }
    el.appendChild(q); el.appendChild(btns); el.appendChild(fb);
    el.appendChild(S.controls(S.button('next ▶', () => { i++; render(); }, { kind: 'primary' })));
    render();
  }

  /* =========================================================
     VIZ 10 — Tutorial 05&06 Ex. 3: bitstring EA step
     ========================================================= */
  function vizBitEA(el, S) {
    const fit = x => x[0] + x[2] + x[0] * x[1] + x[2] * x[3] + x[4] * x[5] - 3 * x[0] * x[1] * x[2];
    let pop = [[1, 0, 1, 1, 0, 0], [0, 0, 0, 1, 1, 0], [1, 1, 1, 1, 1, 1], [0, 0, 1, 1, 1, 1]];
    let offs = null, seed = 5;
    const out = S.h('div', { class: 'note' });
    const f = S.fig(el, (s, W, H) => {
      const fs = pop.map(fit), sum = fs.reduce((a, b) => a + Math.max(0, b), 0);
      const cell = Math.min(30, (W - 200) / 6 / 1.2), x0 = 12;
      T(S, s, x0, 16, 'population (click bits to flip) · f(x) · P(parent)', { size: 12, weight: 600 });
      pop.forEach((ind, i) => {
        const y = 28 + i * (cell + 8);
        ind.forEach((b, j) => {
          const rx = x0 + j * (cell + 3);
          R(S, s, rx, y, cell, cell, { fill: b ? 'var(--c1)' : 'var(--panel)', stroke: 'var(--muted)', cursor: true, onclick: () => { pop[i][j] = 1 - pop[i][j]; offs = null; f.redraw(); } });
          T(S, s, rx + cell / 2, y + cell / 2 + 5, String(b), { anchor: 'middle', size: 13, fill: b ? 'var(--bg)' : 'var(--ink)' });
          const ov = S.svg('rect', { x: rx, y, width: cell, height: cell, fill: 'transparent', style: { cursor: 'pointer' } });
          ov.addEventListener('click', () => { pop[i][j] = 1 - pop[i][j]; offs = null; f.redraw(); }); s.appendChild(ov);
        });
        const fx = x0 + 6 * (cell + 3) + 10;
        T(S, s, fx, y + cell / 2 + 5, 'f=' + fs[i], { size: 13 });
        const pw = Math.max(30, W - fx - 110), p = sum ? Math.max(0, fs[i]) / sum : 0;
        R(S, s, fx + 44, y + 6, pw, cell - 12, { fill: 'var(--grid)', rx: 2 }); R(S, s, fx + 44, y + 6, pw * p, cell - 12, { fill: 'var(--c2)', rx: 2 });
        T(S, s, fx + 50 + pw, y + cell / 2 + 5, S.fmt(p * 100, 1) + '%', { size: 12 });
      });
      if (offs) {
        const y0 = 28 + 4 * (cell + 8) + 14;
        T(S, s, x0, y0, 'offspring after 1-point crossover (ind 1 × ind 3, after bit 3) + 1 bit flip:', { size: 12, weight: 600 });
        offs.forEach((o, i) => {
          const y = y0 + 10 + i * (cell + 6);
          o.x.forEach((b, j) => { R(S, s, x0 + j * (cell + 3), y, cell, cell, { fill: j === o.flip ? 'var(--accent)' : b ? 'var(--c3)' : 'var(--panel)', stroke: 'var(--muted)' }); T(S, s, x0 + j * (cell + 3) + cell / 2, y + cell / 2 + 5, String(b), { anchor: 'middle', size: 13 }); });
          T(S, s, x0 + 6 * (cell + 3) + 10, y + cell / 2 + 5, 'f=' + fit(o.x), { size: 13 });
        });
      }
    }, { height: 330, label: 'bitstring EA step' });
    function step() {
      const r = S.rng(seed++);
      const a = pop[0], b = pop[2];
      const c1 = a.slice(0, 3).concat(b.slice(3)), c2 = b.slice(0, 3).concat(a.slice(3));
      offs = [c1, c2].map(c => { const j = Math.floor(r() * 6); const x = c.slice(); x[j] = 1 - x[j]; return { x, flip: j }; });
      const all = pop.map((x, i) => ({ x, f: fit(x), lab: 'ind ' + (i + 1) })).concat(offs.map((o, i) => ({ x: o.x, f: fit(o.x), lab: 'offspring ' + (i + 1) })));
      const surv = all.slice().sort((p, q) => q.f - p.f).slice(0, 4);
      out.innerHTML = '<b>(4+2)-selection</b> keeps the 4 best of all 6: ' + surv.map(z => z.lab + ' (f=' + z.f + ')').join(', ') + '. Ties are broken arbitrarily. ' +
        '<em>Solution sheet (flip x6 in OS1, x5 in OS2): OS1 = 101110 (f=3), OS2 = 111110 (f=1) → next population: ind 1, 3, 4 + OS1.</em>';
      f.redraw();
    }
    el.appendChild(S.controls(S.button('do one (4+2) generation', step, { kind: 'primary' }), S.button('reset to tutorial population', () => { pop = [[1, 0, 1, 1, 0, 0], [0, 0, 0, 1, 1, 0], [1, 1, 1, 1, 1, 1], [0, 0, 1, 1, 1, 1]]; offs = null; out.innerHTML = ''; f.redraw(); }, { kind: 'ghost' })));
    el.appendChild(out);
    out.innerHTML = 'f(x) = x₁ + x₃ + x₁x₂ + x₃x₄ + x₅x₆ − 3x₁x₂x₃ (maximise). Fitness sum = 8 → P = 3/8, 0/8, 2/8, 3/8.';
    return () => f.destroy();
  }

  /* =========================================================
     QUIZ FIGURES (v7 visual quiz questions) — figure(el, SG) mounts; each returns its cleanup.
     Labels never name the correct option.
     ========================================================= */
  const qWords = (S) => (S.scene && S.scene.words ? S.scene.words() : { good: 'positive', bad: 'negative', items: 'observations', item: 'observation' });
  function qfig(el, S, height, label, draw) {
    const wrap = S.h('div', { style: { maxWidth: '640px' } });
    el.appendChild(wrap);
    const f = S.fig(wrap, draw, { height, label });
    const un = S.scene && S.scene.onWorld ? S.scene.onWorld(() => f.redraw()) : S.onLens(() => f.redraw());
    return () => { un(); f.destroy(); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
  }
  function qAxes(S, s, x0, y0, x1, y1, ticks, narrow) {
    L(S, s, x0, y1, x1, y1, { stroke: 'var(--ink)', sw: 1 }); L(S, s, x0, y0, x0, y1, { stroke: 'var(--ink)', sw: 1 });
    ticks.forEach(t => {
      if (narrow && t !== 0 && t !== 0.5 && t !== 1) return;
      const x = x0 + t * (x1 - x0), y = y1 - t * (y1 - y0);
      L(S, s, x, y0, x, y1, { stroke: 'var(--grid)', sw: 1 }); L(S, s, x0, y, x1, y, { stroke: 'var(--grid)', sw: 1 });
      T(S, s, x, y1 + 16, S.fmt(t), { anchor: 'middle', size: 12, fill: 'var(--muted)' });
      T(S, s, x0 - 6, y + 4, S.fmt(t), { anchor: 'end', size: 12, fill: 'var(--muted)' });
    });
  }

  /* Q-FIG 1 — ROC step curve of a scorer on 4 positives / 4 negatives */
  const ROC_PTS = [[0, 0], [0, 0.5], [0.25, 0.5], [0.25, 0.75], [0.5, 0.75], [0.5, 1], [1, 1]];
  function qfigROC(el, S) {
    return qfig(el, S, 300, 'ROC curve with marked threshold points', (s, W, H) => {
      const w = qWords(S), narrow = W < 420;
      const side = Math.min(W - 70, H - 70), x0 = narrow ? 44 : 56, y0 = 26, x1 = x0 + side, y1 = y0 + side;
      T(S, s, x0, 16, (narrow ? 'positive = ' : 'ROC curve · positive class = ') + w.good, { size: 12, fill: 'var(--muted)' });
      qAxes(S, s, x0, y0, x1, y1, [0, 0.25, 0.5, 0.75, 1], narrow);
      L(S, s, x0, y1, x1, y0, { dash: '5 4', sw: 1 });
      const X = v => x0 + v * side, Y = v => y1 - v * side;
      s.appendChild(S.svg('path', { d: ROC_PTS.map((p, i) => (i ? 'L' : 'M') + X(p[0]) + ',' + Y(p[1])).join(' '), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 3 }));
      ROC_PTS.forEach(p => s.appendChild(S.svg('circle', { cx: X(p[0]), cy: Y(p[1]), r: 4.5, fill: 'var(--c1)', stroke: 'var(--bg)', 'stroke-width': 1.5 })));
      T(S, s, (x0 + x1) / 2, y1 + 34, 'FPR', { anchor: 'middle', size: 13 });
      T(S, s, x1 + 10, y0 + 10, 'TPR', { size: 13 });
    });
  }

  /* Q-FIG 2 — confusion matrix in the slide layout (rows = predicted, columns = true) */
  const QCM = { TP: 18, FP: 6, FN: 12, TN: 64 };
  function qfigCM(el, S) {
    return qfig(el, S, 270, 'confusion matrix with counts', (s, W, H) => {
      const w = qWords(S), narrow = W < 440;
      const lab = narrow ? 70 : 120, cw = Math.min(150, (W - lab - 20) / 2), ch = 72, x0 = lab, y0 = narrow ? 72 : 84;
      T(S, s, x0 + cw, 16, 'true class', { anchor: 'middle', weight: 600 });
      [[w.good, 'good'], [w.bad, 'bad']].forEach((c, j) => {
        const cx = x0 + j * cw + cw / 2;
        if (!narrow && S.scene && S.scene.role) { try { S.scene.role(s, 'item', { x: cx - 40, y: 52, size: 30, state: c[1] }); } catch (e) { /* decorative only */ } }
        T(S, s, cx + (narrow ? 0 : 6), narrow ? 48 : 60, c[0], { anchor: 'middle', size: 13 });
      });
      T(S, s, 8, y0 - 10, 'predicted', { size: 12, fill: 'var(--muted)', weight: 600 });
      [w.good, w.bad].forEach((r, i) => T(S, s, x0 - 8, y0 + i * ch + ch / 2 + 5, narrow && r.length > 8 ? r.slice(0, 7) + '.' : r, { anchor: 'end', size: 13 }));
      const cells = [[QCM.TP, QCM.FP], [QCM.FN, QCM.TN]], max = 64;
      cells.forEach((row, i) => row.forEach((v, j) => {
        R(S, s, x0 + j * cw + 2, y0 + i * ch + 2, cw - 4, ch - 4, { fill: i === j ? 'var(--c1)' : 'var(--c4)', rx: 6 });
        R(S, s, x0 + j * cw + 2, y0 + i * ch + 2, cw - 4, ch - 4, { fill: 'var(--bg)', rx: 6 }).setAttribute('fill-opacity', String(1 - 0.25 - 0.55 * v / max));
        T(S, s, x0 + j * cw + cw / 2, y0 + i * ch + ch / 2 + 7, String(v), { anchor: 'middle', size: 20, weight: 700 });
      }));
      T(S, s, x0, y0 + 2 * ch + 22, 'n = ' + (QCM.TP + QCM.FP + QCM.FN + QCM.TN) + ' ' + w.items, { size: 12, fill: 'var(--muted)' });
    });
  }

  /* Q-FIG 3 — a fitted classification tree with leaf counts */
  function qfigTree(el, S) {
    return qfig(el, S, 290, 'classification tree with leaf counts', (s, W, H) => {
      const w = qWords(S), narrow = W < 460;
      const bw = narrow ? 96 : 130, bh = 40;
      const node = (cx, cy, txt, sub, leaf) => {
        R(S, s, cx - bw / 2, cy - bh / 2, bw, bh, { fill: leaf ? 'var(--panel)' : 'var(--bg)', stroke: leaf ? 'var(--c2)' : 'var(--ink)', sw: leaf ? 2 : 1.5, rx: leaf ? 10 : 4 });
        T(S, s, cx, cy + (sub ? -3 : 5), txt, { anchor: 'middle', size: 13, weight: 600 });
        if (sub) T(S, s, cx, cy + 13, sub, { anchor: 'middle', size: 12, fill: 'var(--muted)' });
      };
      const edge = (ax, ay, bx, by, t) => { L(S, s, ax, ay + bh / 2, bx, by - bh / 2, { stroke: 'var(--muted)', sw: 1.5 }); T(S, s, (ax + bx) / 2 + (bx < ax ? -8 : 8), (ay + by) / 2 + 4, t, { anchor: bx < ax ? 'end' : 'start', size: 12, fill: 'var(--muted)' }); };
      T(S, s, 8, 16, '● = ' + w.good + '   ○ = ' + w.bad, { size: 12, fill: 'var(--muted)' });
      const cx = W / 2, r1 = 56, r2 = 146, r3 = 236;
      const lx = Math.max(bw / 2 + 6, W * 0.3), rx = Math.min(W - bw / 2 - 6, W * 0.78), llx = Math.max(bw / 2 + 4, lx - (narrow ? 58 : 90)), lrx = lx + (narrow ? 58 : 90);
      edge(cx, r1, lx, r2, 'yes'); edge(cx, r1, rx, r2, 'no'); edge(lx, r2, llx, r3, 'yes'); edge(lx, r2, lrx, r3, 'no');
      node(cx, r1, 'x₁ < 4 ?', null, false);
      node(lx, r2, 'x₂ < 6 ?', null, false);
      node(rx, r2, 'leaf 3', '4 ● · 22 ○', true);
      node(llx, r3, 'leaf 1', '20 ● · 2 ○', true);
      node(lrx, r3, 'leaf 2', '3 ● · 9 ○', true);
    });
  }

  /* Q-FIG 4 — resampling design: rows = iterations, columns = observations (real fold assignment) */
  function qCVDesign() {
    const r = SG.rng(20261208), rows = [];
    for (let rep = 0; rep < 2; rep++) {
      const idx = shuffle(Array.from({ length: 12 }, (_, i) => i), r);
      for (let f = 0; f < 3; f++) { const test = new Set(idx.slice(f * 4, f * 4 + 4)); rows.push(Array.from({ length: 12 }, (_, i) => test.has(i))); }
    }
    return rows;
  }
  function qfigCV(el, S) {
    const rows = qCVDesign();
    return qfig(el, S, 300, 'resampling design grid', (s, W, H) => {
      const narrow = W < 460, lab = narrow ? 34 : 70, top = 34, cw = (W - lab - 12) / 12, ch = 30;
      T(S, s, lab, 16, narrow ? 'columns = observations 1–12' : 'columns = observations 1–12 · rows = resampling iterations', { size: 12, fill: 'var(--muted)' });
      rows.forEach((row, i) => {
        T(S, s, lab - 6, top + i * ch + ch / 2 + 5, (narrow ? '' : 'iter ') + (i + 1), { anchor: 'end', size: 12 });
        row.forEach((test, j) => R(S, s, lab + j * cw + 1, top + i * ch + 2, cw - 2, ch - 4, { fill: test ? 'var(--c4)' : 'var(--c1)', rx: 3 }));
      });
      const ly = top + rows.length * ch + 24;
      R(S, s, lab, ly - 11, 14, 14, { fill: 'var(--c1)', rx: 3 }); T(S, s, lab + 20, ly, 'train', { size: 12 });
      R(S, s, lab + 80, ly - 11, 14, 14, { fill: 'var(--c4)', rx: 3 }); T(S, s, lab + 100, ly, 'test', { size: 12 });
    });
  }

  /* Q-FIG 5 — recombination on bitstrings: two parents, two offspring (origin hidden) */
  const XO_P1 = [1, 1, 0, 1, 0, 0, 1, 0], XO_P2 = XO_P1.map(b => 1 - b), XO_FROM = [1, 2, 1, 1, 2, 1, 2, 2];
  const XO_O1 = XO_FROM.map((p, i) => (p === 1 ? XO_P1 : XO_P2)[i]), XO_O2 = XO_FROM.map((p, i) => (p === 1 ? XO_P2 : XO_P1)[i]);
  function qfigXover(el, S) {
    return qfig(el, S, 260, 'parent and offspring bitstrings', (s, W, H) => {
      const narrow = W < 460, lab = narrow ? 70 : 110, cell = Math.min(40, (W - lab - 16) / 8 - 4);
      const rowsD = [['parent 1', XO_P1, 'var(--c1)'], ['parent 2', XO_P2, 'var(--c3)'], null, ['offspring 1', XO_O1, null], ['offspring 2', XO_O2, null]];
      let y = 16;
      rowsD.forEach(rw => {
        if (!rw) { L(S, s, lab, y + 4, lab + 8 * (cell + 4), y + 4, { dash: '4 4', sw: 1 }); y += 14; return; }
        T(S, s, lab - 10, y + cell / 2 + 5, narrow ? rw[0].replace('parent ', 'P').replace('offspring ', 'O') : rw[0], { anchor: 'end', size: 13, weight: 600 });
        rw[1].forEach((b, j) => {
          R(S, s, lab + j * (cell + 4), y, cell, cell, { fill: rw[2] || 'var(--panel)', stroke: 'var(--muted)', rx: 4 });
          if (rw[2]) R(S, s, lab + j * (cell + 4), y, cell, cell, { fill: 'var(--bg)', rx: 4 }).setAttribute('fill-opacity', '0.55');
          T(S, s, lab + j * (cell + 4) + cell / 2, y + cell / 2 + 5, String(b), { anchor: 'middle', size: 14, weight: 600 });
        });
        y += cell + 10;
      });
      if (!narrow) for (let j = 0; j < 8; j++) T(S, s, lab + j * (cell + 4) + cell / 2, y + 8, 'bit ' + (j + 1), { anchor: 'middle', size: 12, fill: 'var(--muted)' });
    });
  }

  /* Q-FIG 6 — Bayesian optimisation: GP surrogate (real posterior) with ±2σ band, candidates A, B, C */
  const BO_X = [0.05, 0.3, 0.5, 0.62, 0.95], BO_Y = [0.7, 0.42, 0.55, 0.38, 0.75], BO_C = [['A', 0.66], ['B', 0.4], ['C', 0.8]];
  function qGP(X, Y, l, sf, sn) {
    const n = X.length, m = Y.reduce((a, b) => a + b, 0) / n;
    const k = (a, b) => sf * sf * Math.exp(-((a - b) ** 2) / (2 * l * l));
    const A = X.map((a, i) => X.map((b, j) => k(a, b) + (i === j ? sn : 0))), inv = X.map((_, i) => X.map((_, j) => (i === j ? 1 : 0)));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [inv[c], inv[p]] = [inv[p], inv[c]];
      const d = A[c][c]; for (let j = 0; j < n; j++) { A[c][j] /= d; inv[c][j] /= d; }
      for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; for (let j = 0; j < n; j++) { A[r][j] -= f * A[c][j]; inv[r][j] -= f * inv[c][j]; } }
    }
    const alpha = inv.map(row => row.reduce((acc, v, j) => acc + v * (Y[j] - m), 0));
    return x => {
      const ks = X.map(a => k(a, x));
      const mu = m + ks.reduce((acc, v, i) => acc + v * alpha[i], 0);
      const v = sf * sf - ks.reduce((acc, ki, i) => acc + ki * inv[i].reduce((t, wv, j) => t + wv * ks[j], 0), 0);
      return [mu, Math.sqrt(Math.max(v, 1e-12))];
    };
  }
  function qfigBO(el, S) {
    const gp = qGP(BO_X, BO_Y, 0.12, 0.2, 1e-6), fmin = Math.min(...BO_Y);
    return qfig(el, S, 320, 'surrogate model with uncertainty band', (s, W, H) => {
      const narrow = W < 460, x0 = narrow ? 40 : 52, x1 = W - 14, y0 = 26, y1 = H - 44;
      const X = S.scale([0, 1], [x0, x1]), Y = S.scale([0.1, 1], [y1, y0]);
      L(S, s, x0, y1, x1, y1, { stroke: 'var(--ink)', sw: 1 }); L(S, s, x0, y0, x0, y1, { stroke: 'var(--ink)', sw: 1 });
      [0.2, 0.4, 0.6, 0.8, 1].forEach(t => { L(S, s, x0, Y(t), x1, Y(t), { stroke: 'var(--grid)', sw: 1 }); T(S, s, x0 - 6, Y(t) + 4, S.fmt(t), { anchor: 'end', size: 12, fill: 'var(--muted)' }); });
      const xs = Array.from({ length: 121 }, (_, i) => i / 120), ps = xs.map(x => gp(x));
      const clampY = v => Y(Math.max(0.1, Math.min(1, v)));
      const up = xs.map((x, i) => X(x) + ',' + clampY(ps[i][0] + 2 * ps[i][1])), lo = xs.map((x, i) => X(x) + ',' + clampY(ps[i][0] - 2 * ps[i][1])).reverse();
      s.appendChild(S.svg('path', { d: 'M' + up.join(' L') + ' L' + lo.join(' L') + ' Z', fill: 'var(--c2)', 'fill-opacity': 0.22, stroke: 'none' }));
      s.appendChild(S.svg('path', { d: 'M' + xs.map((x, i) => X(x) + ',' + clampY(ps[i][0])).join(' L'), fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2.5 }));
      L(S, s, x0, Y(fmin), x1, Y(fmin), { stroke: 'var(--good)', dash: '6 4', sw: 1.5 });
      T(S, s, x1 - 4, Y(fmin) + 16, 'f_min (best so far)', { anchor: 'end', size: 12, fill: 'var(--good)' });
      BO_C.forEach(c => { L(S, s, X(c[1]), y0, X(c[1]), y1, { stroke: 'var(--c4)', dash: '3 3', sw: 1.5 }); T(S, s, X(c[1]), y0 - 8, c[0], { anchor: 'middle', size: 14, weight: 700, fill: 'var(--c4)' }); });
      BO_X.forEach((x, i) => s.appendChild(S.svg('circle', { cx: X(x), cy: Y(BO_Y[i]), r: 5, fill: 'var(--ink)', stroke: 'var(--bg)', 'stroke-width': 1.5 })));
      T(S, s, (x0 + x1) / 2, H - 12, narrow ? 'hyperparameter λ' : 'hyperparameter λ (dots = evaluated configurations)', { anchor: 'middle', size: 12, fill: 'var(--muted)' });
    });
  }

  /* =========================================================
     MODULE
     ========================================================= */
  SG.registerModule({
    id: 'exam',
    order: 9,
    isExam: true,
    title: 'Exam Prep: The Whole Course',
    short: 'Exam Prep',
    lecture: 'MDA_00–MDA_09 · Tutorials 00–08 · mlr3 cheat sheet',
    summary: 'The whole course condensed for the 90-minute written exam: pipeline, formulas, mlr3 calls, comparisons, confusions and tutorial recaps.',
    goals: [
      'Write and apply every formula from memory, as in tutorials 00–08.',
      'Trace the pipeline stage by stage, with its lecture and mlr3 call.',
      'Read mlr3 code: know what each sugar function returns.',
      'Choose and justify resampling, HPO method and learner for a scenario.',
      'Separate look-alikes: parameter vs hyperparameter, inner vs outer, recall vs precision.'
    ],
    bigIdea: {
      plain: 'One pipeline: task, learner + hyperparameters, resampling for honest estimates, benchmarks, and tuning as black-box optimisation inside an inner loop, keeping the outer loop honest.',
      food: 'Order ticket (task), recipe + oven settings (learner + HPs), blind tastings (resampling), cook-off (benchmark), test batches (HPO), and an outside critic (nested resampling).',
      football: 'An NFL front office: scouting question (task), scheme + pre-game settings (learner + HPs), scrimmages (resampling), combine (benchmark), practice-week tweaks (tuning), Sunday games (nested resampling).',
      moto: 'A race workshop: job card (task), method + settings (learner + HPs), test rides (resampling), shootout (benchmark), dyno sessions (HPO), an untested track (nested resampling).'
    },
    sections: [
      /* ---------------- 1 ---------------- */
      {
        id: 'logistics',
        title: 'Exam logistics & strategy',
        tldr: 'A 90-minute written exam tests applying the ML pipeline; bonus points only count once you have passed.',
        check: { type: 'tf', q: 'Bonus points can lift a failing exam score to a pass.', answer: false, explain: 'Bonus points are added only after you have passed the exam; they cannot rescue a fail.' },
        html: `<p><b>What we know from the organisation slides (MDA_00):</b></p>
<ul>
<li>Final grade = <b>written examination, 90 minutes</b>. Exact date not fixed in the slides ("usually mid-February to early March").</li>
<li>Registration is via <b>Selma</b> (dates come from your examination office); course materials and online quizzes live on <b>OPAL</b>.</li>
<li><b>Bonus points</b> can be earned during the semester (online quizzes on OPAL); they are <b>added to your exam score only once you have passed the exam</b> — they cannot rescue a fail.</li>
<li>Individual performance is graded — "no chance of hiding behind group work, ChatGPT, etc." The scoring system details were announced during the semester; check OPAL.</li>
<li>Course goal stated by the lecturer: <em>"correctly apply the ML pipeline when given a new data set / project"</em>. Expect questions that make you <b>apply</b> the pipeline, not just define words:
<ul><li>compute metrics</li><li>read/write mlr3 code</li><li>choose a resampling or tuning strategy</li><li>run one step of an algorithm by hand</li></ul></li>
<li>Requirements: basic statistics; recommended: R (data preprocessing, visualisation), general data-analysis concepts.</li>
</ul>
<p><b>What the wrap-up slides say is important</b> (the lecturer's own summary, lecture by lecture):</p>
<table>
<tr><th>Lecture</th><th>Wrap-up says…</th></tr>
<tr><td>MDA_02 ML foundations</td><td>ML is powerful but you must know its limitations; many workflows fit one schematic pipeline.</td></tr>
<tr><td>MDA_03 classification / regression</td><td>What is the task (labels vs probabilities, binary vs multi-class, regression)? Typical performance measures; weight of different classes; robustness.</td></tr>
<tr><td>MDA_04 trees</td><td>Interpretable model, greedy construction, axis-parallel partitioning, type & quality depend on the impurity criterion, stopping criteria, pruning against overfitting.</td></tr>
<tr><td>MDA_05 mlr3</td><td>Construct a task, create a learner, adjust hyperparameters and prediction type, train, predict on known and unknown data, assess performance.</td></tr>
<tr><td>MDA_06 performance assessment</td><td>Over- vs underfitting, concept of resampling, overview of strategies; resampling and benchmarking with mlr3, investigating results.</td></tr>
<tr><td>MDA_07 evolutionary optimisation</td><td>EAs = versatile stochastic black-box optimisers, Darwinian, population-based, exploration (variation) vs exploitation (selection), <b>elitism only for (μ+λ)</b>.</td></tr>
<tr><td>MDA_08 HPO intro</td><td>HPO is black-box optimisation; mlr3 offers many configurators; <b>use nested resampling to avoid overfitting</b>; search spaces can be hard (mixed types, hierarchical dependencies).</td></tr>
<tr><td>MDA_09 HPO methods</td><td>Random search often better than grid search; BO efficient for expensive evaluations; SMAC for complex spaces; SH & Hyperband for fast exploration (multifidelity); irace uses statistical tests for early termination.</td></tr>
</table>
<p><b>Strategy for a 90-minute written exam:</b></p>
<ul>
<li>Read every task first (≈5 min).</li>
<li>Bank the mechanical calculations first (confusion matrix, Gini, R², bootstrap, hyperband budget) — they are fast, safe points.</li>
<li>Always <b>write the formula before plugging in numbers</b>: the formula alone usually earns partial credit and protects you from denominator mix-ups.</li>
<li>Code questions: name the object each line returns.</li>
<li>"Explain/compare" questions: answer with the contrast pair + a one-line reason (e.g. "outer loop estimates performance, inner loop selects hyperparameters; otherwise the estimate is optimistically biased").</li>
</ul>
<div class="trap">Before computing any classification metric: write down <b>which class is positive</b> and put the matrix in the slide's layout (rows = predicted, columns = true). Half the lost points in metric questions come from a transposed matrix.</div>
<div class="note">🏰 <b>Dresden aside:</b> Exzellenzuniversität or not, the exam still lasts 90 minutes. Plan them.</div>`,
        food: `<p>The exam is a <b>90-minute dinner service</b>: read the whole order list first, then send quick dishes (formula calculations) out before the slow braise (code, long explanations). Bonus points are the <b>dessert</b> — they only count once the main course passed.</p>`,
        moto: `<p>The exam is a <b>90-minute endurance race</b>: a <b>sighting lap</b> first (read every task), then bank the fast straights (formula calculations) before the technical chicanes (code, compare questions). Bonus points are <b>fastest-lap points</b> — they only count if you are classified at the finish (passed).</p>`,
        football: `<p>You are the QB managing a <b>90-minute game clock</b>: pre-snap read of all tasks, easy completions (calculation questions) first, long developing plays (code, compare questions) after. Bonus points are a two-point conversion — they only matter once you scored the touchdown (passed).</p>`,
        keyPoints: ['Register via Selma; materials and bonus quizzes live on OPAL.', 'Expect application questions: compute metrics, read code, pick strategies.', 'Write the formula first, then the numbers; state the positive class.'],
        viz: [{ title: 'Plan your 90 minutes', caption: 'Drag the sliders to budget read-through, tasks and a final check.', mount: vizTimePlanner }]
      },

      /* ---------------- 2 ---------------- */
      {
        id: 'pipeline',
        title: 'The whole ML pipeline on one page',
        tldr: 'Resampling and tuning estimate and select; the final model is trained once on the full data.',
        check: { type: 'mc', q: 'In nested resampling, what does the inner loop do?', options: ['Estimate the final performance', 'Select the hyperparameters', 'Train the deployed model', 'Compute the confusion matrix'], answer: 1, explain: 'Inner loop = tuning (selection); outer loop = performance estimation of the tuned learner.' },
        html: `<p>MDA_02 introduced the schematic pipeline that every later lecture fills in: <b>Data → Task → Learner (+ hyperparameters) → Train → Model → Predict → Performance measure</b>, wrapped in an <b>evaluation cycle</b> of <b>Resample</b> and <b>Tune</b>. The table below says which lecture owns which box.</p>
<table>
<tr><th>Stage</th><th>Lecture</th><th>mlr3</th><th>Must-know idea</th></tr>
<tr><td>Data / Task</td><td>02, 05</td><td><code>tsk()</code>, <code>TaskClassif$new()</code>, <code>as_task_regr()</code></td><td>Target type defines classification (Y = {C<sub>1</sub>,…,C<sub>G</sub>}) vs regression (Y ⊆ ℝ); positive class for binary measures.</td></tr>
<tr><td>Learner</td><td>02–05</td><td><code>lrn("classif.rpart", cp = 0.01)</code></td><td>Learner = data-independent algorithm + hyperparameters; model = learner fitted to data (parameters).</td></tr>
<tr><td>Train / Predict</td><td>05</td><td><code>$train()</code>, <code>$predict()</code>, <code>$predict_newdata()</code>, <code>$predict_type = "prob"</code></td><td>Empirical risk minimisation on training data; changing the learner requires re-training.</td></tr>
<tr><td>Measure</td><td>03</td><td><code>msr()</code>, <code>$score()</code></td><td>Confusion matrix metrics, ROC/AUC; SS decomposition, R², MSE, RMSE, MAE.</td></tr>
<tr><td>Resampling</td><td>06</td><td><code>rsmp()</code>, <code>resample()</code>, <code>$aggregate()</code></td><td>Apparent error is too optimistic → estimate generalisation error on unseen test data.</td></tr>
<tr><td>Benchmark</td><td>06</td><td><code>benchmark_grid()</code>, <code>benchmark()</code></td><td>Same splits for all learners; include a featureless baseline.</td></tr>
<tr><td>Optimisation</td><td>07</td><td>(CMA-ES → <code>tnr("cmaes")</code>)</td><td>Black-box optimisation; evolutionary loop; exploration vs exploitation.</td></tr>
<tr><td>Tuning (inner)</td><td>08, 09</td><td><code>ps()</code>, <code>to_tune()</code>, <code>trm()</code>, <code>ti()</code>, <code>tnr()</code></td><td>HPO = black-box optimisation of resampled performance over Λ.</td></tr>
<tr><td>Nested (outer)</td><td>08</td><td><code>auto_tuner()</code> inside <code>resample()</code>/<code>benchmark()</code></td><td>Tuning must be part of training → otherwise optimistic bias.</td></tr>
<tr><td>Final model</td><td>06, 08</td><td><code>at$train(task)</code></td><td>Resampling models are discarded; one final fit on all data.</td></tr>
</table>
<div class="note"><b>Best practices from MDA_02 (six points):</b>
<ol>
<li>high-quality data ("garbage in, garbage out")</li>
<li>right performance measure</li>
<li>suitable learner(s) — simple or complex problem? linear separable? explanation or prediction? don't crack a nut with a sledgehammer</li>
<li>configure hyperparameters (tuning)</li>
<li>meaningful features (feature selection, part of the tuning loop)</li>
<li>assess plausibility — which features are used, are predictions feasible, communicate with domain experts, visualise</li>
</ol></div>
<div class="trap">Classic exam statement to evaluate: "I tuned on the whole data set with 5-fold CV and report the best CV error as my performance estimate." → Wrong: that number is optimistically biased (MDA_08: "the tuned model will likely be too optimistic … as we used the same data for tuning and testing"). Fix: nested resampling.</div>`,
        food: `<p>One kitchen cast: <b>order ticket</b> = task, <b>recipe + oven settings</b> = learner + hyperparameters, <b>the cook's learned know-how</b> = model parameters, <b>critic's scorecard</b> = measure. <b>Blind tastings</b> = resampling, <b>cook-off</b> = benchmark, <b>test batches</b> = tuning (inner loop), the <b>outside critic who never saw them</b> = outer loop, the <b>signature dish</b> = final model.</p>`,
        moto: `<p>One workshop cast: <b>job card</b> = task, <b>method + pre-session settings</b> = learner + hyperparameters, <b>trims the ECU learns on the dyno</b> = model parameters, <b>lap timer</b> = measure. <b>Test rides on unseen bikes</b> = resampling, <b>shootout</b> = benchmark, <b>dyno sessions</b> = tuning (inner loop), <b>race day on an untested track</b> = outer loop.</p>`,
        football: `<p>One front-office cast: <b>scouting question</b> = task, <b>scheme + pre-game settings</b> = learner + hyperparameters, <b>tendencies learned from tape</b> = model parameters, <b>stat sheet</b> = measure. <b>Scrimmages vs unseen opponents</b> = resampling, <b>combine</b> = benchmark, <b>practice-week call-sheet tweaks</b> = tuning, <b>Sunday games</b> = outer loop, <b>regular-season playbook</b> = final model.</p>`,
        keyPoints: ['Pipeline: task → learner (+HPs) → train → predict → measure.', 'Inner loop tunes; outer loop estimates the tuned learner\'s performance.', 'AutoTuner tunes, then fits on all data; fold models are discarded.'],
        code: [{ caption: 'The entire course in ~15 lines (vehicle task from MDA_05/06/08)', src: 'library(mlr3verse)\ntask = TaskClassif$new(id = "vehicle", df.veh, target = "Class")\nsearch_space = ps(cp = p_dbl(lower = 0.001, upper = 0.5),\n                  minsplit = p_int(lower = 1, upper = 10))\nat = auto_tuner(tuner = tnr("grid_search", resolution = 7L),\n                learner = lrn("classif.rpart", id = "auto rpart"),\n                resampling = rsmp("cv", folds = 3L),       # inner loop\n                measure = msr("classif.ce"),\n                search_space = search_space,\n                terminator = trm("evals", n_evals = 50))\ndesign = benchmark_grid(tasks = task,\n                        learners = list(lrn("classif.featureless"), lrn("classif.svm"), at),\n                        resamplings = rsmp("cv", folds = 5L))  # outer loop\nbmr = benchmark(design)\nbmr$aggregate()            # honest estimates\nautoplot(bmr)\nat$train(task)             # final model on ALL data' }],
        viz: [{ title: 'Pipeline map — click a stage', caption: 'Click a stage for its lecture, mlr3 call, formula and typical exam question.', mount: vizPipeline }]
      },

      /* ---------------- 3 ---------------- */
      {
        id: 'formulas',
        title: 'Formula sheet (every formula of the course)',
        tldr: 'Know what each formula conditions on: precision on the prediction (row), TPR/TNR/FPR on the truth (column).',
        check: { type: 'mc', q: 'Which measure does not use the true negatives (TN) at all?', options: ['Accuracy', 'TNR', 'FPR', 'F1'], answer: 3, explain: 'F1 = 2TP/(2TP+FP+FN); accuracy, TNR and FPR = FP/(FP+TN) all involve TN.' },
        html: `<p>Every formula of the course, grouped by lecture. Each card is one formula: <b>say its name out loud, cover it, write it down</b>, then compare. Exam habit: write the formula first, then the numbers.</p>
<p><b>Groups:</b> A classification measures · B kNN &amp; distances · C regression &amp; loss · D trees · E resampling · F evolutionary optimisation · G hyperparameter optimisation.</p>
<h4 class="fs-head">A · Classification measures — MDA_03 (Tutorial 02)</h4>
<p>Confusion matrix layout on the slides: rows = predicted class ŷ, columns = true class y.</p>
<table><tr><th></th><th>true positive</th><th>true negative</th></tr><tr><td>predicted positive</td><td>TP</td><td>FP</td></tr><tr><td>predicted negative</td><td>FN</td><td>TN</td></tr></table>
<div class="formula" data-label="Mean classification error (mlr3: classif.ce)" data-tex="\\mathrm{mce}(y,\\hat y) = \\frac{1}{n}\\sum_{i} \\mathbb{1}(y_i \\neq \\hat y_i) = \\frac{FP + FN}{TP + FP + FN + TN}">mce(y, ŷ) = 1/n · Σ<sub>i</sub> 1(y<sub>i</sub> ≠ ŷ<sub>i</sub>) = (FP + FN) / (TP + FP + FN + TN)</div>
<div class="formula" data-label="Accuracy (mlr3: classif.acc)" data-tex="\\mathrm{acc} = 1 - \\mathrm{mce} = \\frac{TP + TN}{TP + FP + FN + TN}">acc = 1 − mce = (TP + TN) / (TP + FP + FN + TN)</div>
<p>1(·) is the indicator (1 if the condition holds). Neither ce nor acc distinguishes FP from FN → unsuitable for imbalanced data (majority-class baseline!).</p>
<div class="formula" data-label="True positive rate = recall = sensitivity (column-wise)" data-tex="\\mathrm{tpr} = \\mathrm{rec} = \\mathrm{sens} = \\frac{TP}{TP + FN}">tpr = rec = sens = TP / (TP + FN)</div>
<div class="formula" data-label="True negative rate = specificity (column-wise)" data-tex="\\mathrm{tnr} = \\mathrm{spec} = \\frac{TN}{TN + FP}">tnr = spec = TN / (TN + FP)</div>
<div class="formula" data-label="False positive rate (column-wise)" data-tex="\\mathrm{fpr} = \\frac{FP}{TN + FP} = 1 - \\mathrm{tnr}">fpr = FP / (TN + FP) = 1 − tnr</div>
<div class="formula" data-label="False negative rate (follows directly; not a named slide measure)" data-tex="\\mathrm{fnr} = \\frac{FN}{TP + FN} = 1 - \\mathrm{tpr}">fnr = FN / (TP + FN) = 1 − tpr</div>
<p>Rates conditioned on the <b>true</b> class (column-wise). fnr is not on the slides as a named measure but follows directly.</p>
<div class="formula" data-label="Precision = positive predictive value (row-wise)" data-tex="\\mathrm{prec} = \\mathrm{ppv} = \\frac{TP}{TP + FP}">prec = ppv = TP / (TP + FP)</div>
<div class="formula" data-label="F1 score — harmonic mean, ignores TN" data-tex="F_1 = \\frac{2 \\cdot \\mathrm{prec} \\cdot \\mathrm{rec}}{\\mathrm{prec} + \\mathrm{rec}} = \\frac{2\\,TP}{2\\,TP + FP + FN}">F1 = 2 · prec · rec / (prec + rec) = 2·TP / (2·TP + FP + FN)</div>
<p>Precision conditions on the <b>predicted</b> class (row-wise). F1 = harmonic mean of precision and recall, ignores TN, popular for imbalanced data.</p>
<div class="formula" data-label="ROC curve & AUC" data-tex="\\text{ROC} = \\{(\\mathrm{fpr}(\\theta),\\ \\mathrm{tpr}(\\theta)) : \\theta \\in [0,1]\\},\\quad \\hat y = \\text{pos} \\iff \\hat p_{\\text{True}}(x) \\ge \\theta">ROC curve: points (fpr(θ), tpr(θ)) for thresholds θ ∈ [0,1], predict positive if p̂<sub>True</sub>(x) ≥ θ</div>
<p>AUC ∈ [0,1]; diagonal = random baseline (AUC 0.5); top-left corner = ideal classifier.</p>
<h4 class="fs-head">B · kNN & distances — MDA_03 (Tutorial 01)</h4>
<div class="formula" data-label="kNN prediction (majority vote)" data-tex="\\hat f(x) = \\arg\\max_{C_g} \\sum_{\\tilde x \\in N_k(x)} \\mathbb{1}(f(\\tilde x) = C_g)">kNN: f̂(x) = argmax<sub>C<sub>g</sub></sub> Σ<sub>x̃∈N<sub>k</sub>(x)</sub> 1(f(x̃) = C<sub>g</sub>)</div>
<div class="formula" data-label="kNN class probability" data-tex="\\hat p_{C_g}(x) = \\frac{1}{k} \\sum_{\\tilde x \\in N_k(x)} \\mathbb{1}(f(\\tilde x) = C_g)">p̂<sub>C<sub>g</sub></sub>(x) = 1/k · Σ<sub>x̃∈N<sub>k</sub>(x)</sub> 1(f(x̃) = C<sub>g</sub>)</div>
<div class="formula" data-label="Euclidean distance (L2)" data-tex="\\lVert x - y \\rVert_2 = \\sqrt{\\textstyle\\sum_i (x_i - y_i)^2}">Euclidean ‖x − y‖<sub>2</sub> = √(Σ(x<sub>i</sub> − y<sub>i</sub>)²)</div>
<div class="formula" data-label="Manhattan distance (L1)" data-tex="\\lVert x - y \\rVert_1 = \\sum_i \\lvert x_i - y_i \\rvert">Manhattan ‖x − y‖<sub>1</sub> = Σ|x<sub>i</sub> − y<sub>i</sub>|</div>
<p>(The slide writes both with an extra constant 1/n normalisation; a constant factor never changes which neighbours are nearest. Tutorial 01's <code>dist()</code> is <code>(p - q)**2 %>% sum %>% sqrt</code>.)</p>
<div class="formula" data-label="Kernel trick example: feature map ℝ² → ℝ³" data-tex="\\varphi(x_1, x_2) = \\left(x_1^2,\\ \\sqrt{2}\\,x_1 x_2,\\ x_2^2\\right)">φ(x<sub>1</sub>, x<sub>2</sub>) = (x<sub>1</sub>², √2·x<sub>1</sub>x<sub>2</sub>, x<sub>2</sub>²)</div>
<h4 class="fs-head">C · Regression & loss — MDA_02 / MDA_03 (Tutorial 02)</h4>
<div class="formula" data-label="L2 loss" data-tex="L(y, \\hat y) = (y - \\hat y)^2">L2 loss L(y, ŷ) = (y − ŷ)²</div>
<div class="formula" data-label="Empirical risk (minimised during training)" data-tex="\\mathcal{R}(\\theta) = \\frac{1}{n}\\sum_{i=1}^{n} L(y_i, \\hat y_i),\\quad \\hat y_i = \\hat f(x_{i1}, \\ldots, x_{ip})">empirical risk R(θ) = 1/n · Σ L(y<sub>i</sub>, ŷ<sub>i</sub>), ŷ<sub>i</sub> = f̂(x<sub>i1</sub>,…,x<sub>ip</sub>)</div>
<div class="formula" data-label="Sums of squares" data-tex="SS_{Tot} = \\sum_i (y_i - \\bar y)^2,\\quad SS_{Reg} = \\sum_i (\\hat y_i - \\bar y)^2,\\quad SS_{Res} = \\sum_i (y_i - \\hat y_i)^2">SSTot = Σ(y<sub>i</sub> − ȳ)² · SSReg = Σ(ŷ<sub>i</sub> − ȳ)² · SSRes = Σ(y<sub>i</sub> − ŷ<sub>i</sub>)²</div>
<div class="formula" data-label="SS decomposition (least-squares linear model with intercept)" data-tex="SS_{Tot} = SS_{Reg} + SS_{Res}">SSTot = SSReg + SSRes</div>
<p>SSTot is independent of the model (baseline: always predict ȳ). The decomposition holds for a least-squares linear model with intercept — Tutorial 02 Ex. 3 verified <code>SST - (SSR + SSE)</code> ≈ −2.7·10⁻¹² on the <code>trees</code> data.</p>
<div class="formula" data-label="Coefficient of determination" data-tex="R^2 = 1 - \\frac{SS_{Res}}{SS_{Tot}}">R² = 1 − SSRes / SSTot</div>
<div class="formula" data-label="Adjusted R² (n observations, p features)" data-tex="R^2_{adj} = 1 - (1 - R^2)\\,\\frac{n - 1}{n - p - 1} = 1 - \\frac{SS_{Res}/(n - p - 1)}{SS_{Tot}/(n - 1)}">R²<sub>adj</sub> = 1 − (1 − R²)·(n − 1)/(n − p − 1) = 1 − [SSRes/(n − p − 1)] / [SSTot/(n − 1)]</div>
<p>R² can be negative (worse than predicting the mean); R² never decreases when features are added → adjusted R² preferred.</p>
<div class="formula" data-label="Mean squared error" data-tex="\\mathrm{MSE} = \\frac{1}{n}\\sum_{i=1}^{n} (y_i - \\hat y_i)^2 = \\frac{SS_{Res}}{n}">MSE = 1/n · Σ(y<sub>i</sub> − ŷ<sub>i</sub>)² = SSRes / n</div>
<div class="formula" data-label="Root mean squared error (same unit as y)" data-tex="\\mathrm{RMSE} = \\sqrt{\\mathrm{MSE}}">RMSE = √MSE</div>
<div class="formula" data-label="Mean absolute error (L1, less weight on large residuals)" data-tex="\\mathrm{MAE} = \\frac{1}{n}\\sum_{i=1}^{n} \\lvert y_i - \\hat y_i \\rvert">MAE = 1/n · Σ|y<sub>i</sub> − ŷ<sub>i</sub>|</div>
<h4 class="fs-head">D · Decision trees — MDA_04 (Tutorial 03&amp;04)</h4>
<div class="formula" data-label="Class share in node t" data-tex="\\hat p_t(C_k) = \\frac{1}{|t|}\\sum_{x_i \\in t} \\mathbb{1}(y_i = C_k)">p̂<sub>t</sub>(C<sub>k</sub>) = 1/|t| · Σ<sub>x<sub>i</sub>∈t</sub> 1(y<sub>i</sub> = C<sub>k</sub>)</div>
<div class="formula" data-label="Gini impurity (CART)" data-tex="i(t) = \\sum_k \\hat p_t(C_k)\\,(1 - \\hat p_t(C_k)) = 1 - \\sum_k \\hat p_t(C_k)^2">Gini (CART): i(t) = Σ<sub>k</sub> p̂<sub>t</sub>(C<sub>k</sub>)(1 − p̂<sub>t</sub>(C<sub>k</sub>)) = 1 − Σ<sub>k</sub> p̂<sub>t</sub>(C<sub>k</sub>)²</div>
<div class="formula" data-label="Entropy (C4.5)" data-tex="i(t) = -\\sum_k \\hat p_t(C_k)\\,\\log_2 \\hat p_t(C_k)">Entropy (C4.5): i(t) = −Σ<sub>k</sub> p̂<sub>t</sub>(C<sub>k</sub>) log<sub>2</sub> p̂<sub>t</sub>(C<sub>k</sub>)</div>
<div class="formula" data-label="Misclassification impurity" data-tex="i(t) = 1 - \\max_k \\hat p_t(C_k)">Misclassification: i(t) = 1 − max<sub>k</sub> p̂<sub>t</sub>(C<sub>k</sub>)</div>
<p>Binary maxima at p = 0.5: Gini 0.5, entropy 1, misclassification 0.5. All are 0 for a pure node.</p>
<div class="formula" data-label="Impurity decrease of split s — pick the largest" data-tex="\\Delta i(s, t) = i(t) - \\frac{|t_L|}{|t|}\\,i(t_L) - \\frac{|t_R|}{|t|}\\,i(t_R)">Δi(s, t) = i(t) − |t<sub>L</sub>|/|t| · i(t<sub>L</sub>) − |t<sub>R</sub>|/|t| · i(t<sub>R</sub>) → choose the (feature, split point) with the largest decrease</div>
<div class="formula" data-label="Regression split criterion (Tut 03&amp;04)" data-tex="SSR = \\sum_{i:\\, x_i \\in R_1} (y_i - \\hat y_{R_1})^2 + \\sum_{i:\\, x_i \\in R_2} (y_i - \\hat y_{R_2})^2">SSR = Σ<sub>i: x<sub>i</sub>∈R<sub>1</sub></sub>(y<sub>i</sub> − ŷ<sub>R<sub>1</sub></sub>)² + Σ<sub>i: x<sub>i</sub>∈R<sub>2</sub></sub>(y<sub>i</sub> − ŷ<sub>R<sub>2</sub></sub>)²</div>
<p>ŷ<sub>R</sub> = mean of y in region R; candidate split points = midpoints of sorted unique values.</p>
<h4 class="fs-head">E · Resampling — MDA_06 (Tutorial 05&amp;06)</h4>
<div class="formula" data-label="Loss on test fold i" data-tex="L^{(i)}(y_{test}, \\hat y_{test}) = \\frac{1}{m}\\sum_{j=1}^{m} L(y_{j,test}, \\hat y_{j,test}),\\quad m = |Z^{(i)}_{test}|">fold loss L<sup>(i)</sup>(y<sub>test</sub>, ŷ<sub>test</sub>) = 1/m · Σ L(y<sub>j,test</sub>, ŷ<sub>j,test</sub>), m = |Z<sub>test</sub><sup>(i)</sup>|</div>
<div class="formula" data-label="Aggregated performance (usually the mean)" data-tex="\\text{perf} = \\rho\\left(L^{(1)}, \\ldots, L^{(k)}\\right)">performance = ρ(L<sup>(1)</sup>,…,L<sup>(k)</sup>), usually the mean</div>
<div class="formula" data-label="Bootstrap: chance an observation is in-bag (out-of-bag ≈ 0.37)" data-tex="P(\\text{obs. in training set}) = 1 - \\left(1 - \\tfrac{1}{n}\\right)^{n} \\xrightarrow{n\\to\\infty} 1 - e^{-1} \\approx 0.63">bootstrap: P(obs. in training set) = 1 − (1 − 1/n)<sup>n</sup> → 1 − e<sup>−1</sup> ≈ 0.63 · out-of-bag ≈ 0.37</div>
<div class="formula" data-label="k-fold CV training size (each obs. tested once, trained on k−1 times per repetition)" data-tex="n_{train} = n \\cdot \\frac{k-1}{k},\\qquad \\text{LOO: } k = n \\Rightarrow n \\text{ fits on } n-1 \\text{ obs.}">k-fold CV: training size n·(k−1)/k, each obs. tested once and trained on k−1 times per repetition · LOO: k = n, n fits on n−1 obs.</div>
<h4 class="fs-head">F · Evolutionary optimisation — MDA_07 (Tutorial 05&amp;06)</h4>
<div class="formula" data-label="Optimisation problem" data-tex="x_{opt} = \\arg\\min_{x \\in \\mathbb{R}^d} f(x)">x<sub>opt</sub> = argmin<sub>x∈ℝ<sup>d</sup></sub> f(x)</div>
<div class="formula" data-label="(1+1)-ES step — offspring replaces parent only if better" data-tex="x_{k+1} = x_k + z_k,\\quad z_k \\sim \\mathcal{N}(0, \\Sigma)">(1+1)-ES: x<sub>k+1</sub> = x<sub>k</sub> + z<sub>k</sub>, z<sub>k</sub> ~ N(0, Σ) (offspring replaces parent only if it is better)</div>
<div class="formula" data-label="Fitness-proportional (roulette) selection" data-tex="P(x) = \\frac{f(x)}{\\sum_{y \\in P} f(y)}">fitness-proportional selection: P(x) = f(x) / Σ<sub>y∈P</sub> f(y)</div>
<p>Tournament selection: λ times pick k individuals with replacement, take the best.</p>
<div class="formula" data-label="Intermediate / weighted recombination" data-tex="x = \\frac{1}{\\rho}\\sum_{i=1}^{\\rho} p_i \\qquad x = \\sum_i w_i\\, p_i,\\ \\ \\sum_i w_i = 1">intermediate recombination x = 1/ρ · Σ<sub>i=1</sub><sup>ρ</sup> p<sub>i</sub> · weighted x = Σ w<sub>i</sub> p<sub>i</sub>, Σ w<sub>i</sub> = 1</div>
<div class="formula" data-label="Gaussian mutation" data-tex="x'_i = x_i + z_i,\\quad z_i \\sim \\mathcal{N}(0, \\sigma)">Gaussian mutation x′<sub>i</sub> = x<sub>i</sub> + z<sub>i</sub>, z<sub>i</sub> ~ N(0, σ)</div>
<div class="formula" data-label="Survivor selection: plus (elitist) vs comma (requires λ ≥ μ)" data-tex="(\\mu + \\lambda):\\ \\mu \\text{ best of } P \\cup P' \\qquad (\\mu, \\lambda):\\ \\mu \\text{ best of } P' \\text{ only},\\ \\lambda \\ge \\mu">(μ + λ): μ best of P ∪ P′ (elitist) · (μ, λ): μ best of P′ only, requires λ ≥ μ</div>
<div class="note"><b>1/5 success rule</b> (Rechenberg; classic step-size control for the (1+1)-ES — <em>not on the MDA_07 slides, background only</em>): if more than 1/5 of mutations are successful, increase σ; if fewer, decrease σ. The slides instead stress "scalability: the strength of mutation must be adjustable" and CMA-ES' self-adapting covariance matrix.</div>
<h4 class="fs-head">G · Hyperparameter optimisation — MDA_08 / MDA_09 (Tutorials 07, 08)</h4>
<div class="formula" data-label="HPO problem: best configuration by resampled loss" data-tex="\\lambda^{*} \\in \\arg\\min_{\\lambda \\in \\Lambda} \\frac{1}{k}\\sum_{i=1}^{k} L\\left(A_{\\lambda}, D^{(i)}_{train}, D^{(i)}_{valid}\\right)">λ* ∈ argmin<sub>λ∈Λ</sub> 1/k · Σ<sub>i=1</sub><sup>k</sup> L(A<sub>λ</sub>, D<sub>train</sub><sup>(i)</sup>, D<sub>valid</sub><sup>(i)</sup>)</div>
<p>A = algorithm, Λ = hyperparameter space, A<sub>λ</sub> = A configured with λ, (D<sub>train</sub><sup>(i)</sup>, D<sub>valid</sub><sup>(i)</sup>) = i-th split of k.</p>
<div class="formula" data-label="Grid size (numeric → resolution, integer → min(resolution, #integers), factor → #levels)" data-tex="|\\text{grid}| = \\prod_{j} \\#\\text{values}_j \\qquad \\text{e.g. } 7 \\cdot 7 = 49,\\ \\ 15 \\cdot 10 = 150">grid size = Π over parameters of (#values)</div>
<p>Examples: resolution 7, cp × minsplit → 7·7 = 49; resolution 15 with minsplit ∈ {1..10} → 15·10 = 150.</p>
<div class="formula" data-label="Log-scale trafo: C = p_dbl(−1, 1, trafo = function(x) 10^x)" data-tex="C = 10^{x},\\ x \\in [-1, 1] \\ \\Rightarrow\\ C \\in [0.1,\\ 10]">trafo: C = p_dbl(−1, 1, trafo = function(x) 10^x) → C ∈ [0.1, 10] on a log scale</div>
<p>Equivalent: <code>p_dbl(1e-1, 10, logscale = TRUE)</code>.</p>
<div class="formula" data-label="Expected Improvement (BO acquisition function)" data-tex="\\mathrm{EI}(x) = \\mathbb{E}\\left[\\max\\left(f_{min} - \\hat f(x),\\ 0\\right)\\right]">EI(x) = E[ max(f<sub>min</sub> − f̂(x), 0) ]</div>
<p>f<sub>min</sub> = best observed value, f̂(x) = surrogate's (random) prediction.</p>
<div class="formula" data-label="Successive halving: stage i" data-tex="n_i = \\frac{n_0}{\\eta^{i}}\\ \\text{configurations},\\qquad r_i = r_0 \\cdot \\eta^{i}\\ \\text{budget each}">SH stage i: n<sub>i</sub> = n<sub>0</sub> / η<sup>i</sup> configurations, budget r<sub>i</sub> = r<sub>0</sub> · η<sup>i</sup></div>
<div class="formula" data-label="Total budget: successive halving" data-tex="B_{SH} = \\left(\\lfloor \\log_{\\eta} R \\rfloor + 1\\right) \\cdot R">total budget SH = (⌊log<sub>η</sub> R⌋ + 1) · R</div>
<div class="formula" data-label="Total budget: Hyperband" data-tex="B_{HB} = \\left(\\lfloor \\log_{\\eta} R \\rfloor + 1\\right)^{2} \\cdot R">Hyperband = (⌊log<sub>η</sub> R⌋ + 1)² · R</div>
<p>η = budget factor (2 = halving, 3 = recommended default), R = max budget relative to the minimum budget 1.</p>
<p>Slide example η = 2, R = 8: brackets (budget, n) = {(1,8),(2,4),(4,2),(8,1)}, {(2,6),(4,3),(8,1)}, {(4,4),(8,2)}, {(8,4)} — each bracket uses 32 = (3+1)·8 units, total 4·32 = 128.</p>
<div class="formula" data-label="Nested resampling cost" data-tex="\\#\\text{fits} = \\text{outer folds} \\times \\left(\\text{evals} \\times \\text{inner folds} + 1\\right)">#fits = outer folds × (evals × inner folds + 1)</div>`,
        food: `<p>Your <b>recipe card box</b>: precision = "of all plates I <em>sent out</em> as vegan, how many really were" (row, predicted); recall = "of all vegan orders that <em>came in</em>, how many got a vegan plate" (column, truth). Gini/entropy = how <b>mixed a bowl</b> is (only peas = 0), and Hyperband = sip many sauces briefly, keep the best third, simmer those 3× longer.</p>`,
        moto: `<p>The <b>torque-spec page</b> at a TÜV line where "positive" = <b>unsafe bike</b>: recall = share of unsafe bikes the inspector failed (column, truth); precision = share of <em>failed</em> bikes that were unsafe (row, prediction). Gini/entropy = how <b>mixed a parts bin</b> is (only M8 bolts = 0), and successive halving = <b>qualifying</b>: the slowest are knocked out, survivors ride longer.</p>`,
        football: `<p>The <b>analytics department's stat glossary</b>: recall = "of all real blitzes, how many did the QB read pre-snap"; precision = "of all the times he <em>called</em> blitz, how often was it one"; FPR = false alarms among non-blitz snaps. Successive halving = rookie camp (many invitees get few reps, the bottom is cut weekly, survivors get more), and Hyperband runs several such camps.</p>`,
        keyPoints: ['F1 = 2TP/(2TP+FP+FN) ignores TN; R² = 1 − SSRes/SSTot.', 'Gini = 1 − Σp²; entropy = −Σ p log₂ p.', 'Bootstrap ≈ 0.63 in-bag; SH budget (⌊log_η R⌋+1)·R, Hyperband (⌊log_η R⌋+1)²·R.'],
        viz: [
          { title: 'Confusion-matrix calculator', caption: 'Set TP/FP/FN/TN and watch every metric update (starts at the Tutorial 02 spam example).', mount: vizConfusion },
          { title: 'Formula flash — fill the blank', caption: 'One part of a course formula is hidden; pick the missing piece.', mount: vizFormulaFlash },
          { title: 'Impurity-decrease calculator', caption: 'Set class counts per child; compare Gini, entropy, misclassification and impurity decrease.', mount: vizImpurity }
        ]
      },

      /* ---------------- 4 ---------------- */
      {
        id: 'mlr3-cheats',
        title: 'mlr3 function cheat sheet',
        tldr: 'mlr3 uses sugar functions (tsk, lrn, msr, rsmp, tnr, po…); ResampleResult and BenchmarkResult share $score() and $aggregate().',
        check: { type: 'mc', q: 'How do you turn a graph built with %>>% into something you can resample like a learner?', options: ['as_learner(graph)', 'tsk(graph)', 'rsmp(graph)', 'graph$aggregate()'], answer: 0, explain: 'as_learner() wraps the graph into a GraphLearner usable in resample() and benchmark().' },
        html: `<table>
<tr><th>Function / field</th><th>Returns</th><th>Typical arguments</th><th>Lecture</th></tr>
<tr><td><code>tsk(key)</code>, <code>tsks(keys)</code></td><td>Task(s) from <code>mlr_tasks</code></td><td>"sonar", "german_credit", "penguins", "moneyball", "bike_sharing", "mtcars"</td><td>05, Tut 05–08</td></tr>
<tr><td><code>TaskClassif$new()</code> / <code>TaskRegr$new()</code>, <code>as_task_classif()</code> / <code>as_task_regr()</code></td><td>TaskClassif / TaskRegr</td><td><code>id</code>, backend (data), <code>target</code>; <code>task$positive = "…"</code></td><td>05, Tut 03&04</td></tr>
<tr><td><code>lrn(key, ...)</code>, <code>lrns(keys, ...)</code></td><td>Learner(s)</td><td>"classif.rpart", "regr.lm", "classif.kknn", "classif.svm", "classif.ranger", "classif.featureless"; hyperparameters, <code>predict_type = "prob"</code>, <code>id</code></td><td>05</td></tr>
<tr><td><code>learner$param_set</code>, <code>$param_set$values = list(k = 5)</code></td><td>ParamSet / sets values</td><td>assigning a list <b>overwrites all</b> previously set values; <code>$values$k = 5</code> sets one</td><td>05, 08</td></tr>
<tr><td><code>learner$train(task, row_ids)</code></td><td>learner (model in <code>$model</code>)</td><td>task, optional row ids</td><td>05</td></tr>
<tr><td><code>learner$predict(task, row_ids)</code> / <code>$predict_newdata(df)</code></td><td>Prediction (truth, response, prob.*)</td><td>new data without target → truth = NA</td><td>05</td></tr>
<tr><td><code>msr(key)</code>, <code>msrs(keys)</code></td><td>Measure(s)</td><td>"classif.ce", "classif.acc", "classif.bacc", "classif.auc" (needs prob, twoclass), "regr.mse", "regr.rmse"</td><td>05</td></tr>
<tr><td><code>prediction$score(measures)</code></td><td>named numeric</td><td>default classif.ce / regr.mse</td><td>05</td></tr>
<tr><td><code>as.data.table(pred)</code>, <code>pred$confusion</code></td><td>data.table / table</td><td>— </td><td>05</td></tr>
<tr><td><code>partition(task, ratio)</code></td><td>list(<code>$train</code>, <code>$test</code>) row ids</td><td>ratio = 0.67 default (mlr3 helper; slides/cheat sheet do it with <code>sample()</code>/<code>setdiff()</code>)</td><td>cheat sheet</td></tr>
<tr><td><code>rsmp(key, ...)</code></td><td>Resampling (not instantiated)</td><td>"holdout" (ratio), "cv" (folds), "loo", "repeated_cv" (folds, repeats), "bootstrap" (repeats, ratio), "subsampling" (repeats, ratio), "custom"</td><td>06</td></tr>
<tr><td><code>resampling$instantiate(task)</code></td><td>fixes the split (<code>$instance</code>)</td><td>use <code>set.seed()</code> first; ensures identical splits for all learners</td><td>06, Tut 07</td></tr>
<tr><td><code>resample(task, learner, resampling, store_models)</code></td><td>ResampleResult</td><td><code>store_models = TRUE</code> to inspect inner tuning</td><td>06</td></tr>
<tr><td><code>rr$score()</code> / <code>rr$aggregate()</code></td><td>data.table per iteration / aggregated numeric</td><td>measures</td><td>06</td></tr>
<tr><td><code>benchmark_grid(tasks, learners, resamplings)</code></td><td>design data.table (cross-join)</td><td>—</td><td>06</td></tr>
<tr><td><code>benchmark(design)</code></td><td>BenchmarkResult</td><td><code>$aggregate(msrs(...))</code>, <code>$score()</code>, <code>$filter(task_id = …)</code>, <code>autoplot(bmr)</code>, <code>autoplot(bmr, type = "roc")</code></td><td>06</td></tr>
<tr><td><code>ps(...)</code> with <code>p_dbl</code>, <code>p_int</code>, <code>p_fct</code>, <code>p_lgl</code>, <code>p_uty</code></td><td>ParamSet (search space)</td><td><code>lower</code>, <code>upper</code>, <code>levels</code>, <code>trafo</code>, <code>depends</code>, <code>logscale</code>, <code>tags = "budget"</code></td><td>08, Tut 07/08</td></tr>
<tr><td><code>to_tune(lower, upper)</code></td><td>TuneToken (marks a learner HP for tuning)</td><td><code>lrn$param_set$values$degree = to_tune(1, 3)</code>; read back via <code>$param_set$search_space()</code></td><td>08</td></tr>
<tr><td><code>generate_design_grid(ps, resolution)</code></td><td>Design (grid points, before trafo)</td><td><code>$transpose()</code> shows transformed values</td><td>08</td></tr>
<tr><td><code>trm(key, ...)</code></td><td>Terminator</td><td>"evals" (n_evals), "run_time" (secs), "perf_reached" (level), "stagnation" (iters, threshold), "clock_time" (stop_time), "none", "combo"</td><td>08</td></tr>
<tr><td><code>ti(task, learner, resampling, measure, search_space, terminator)</code></td><td>TuningInstance(BatchSingleCrit)</td><td>after optimising: <code>$result_learner_param_vals</code>, <code>$result_y</code>, <code>$archive</code></td><td>08</td></tr>
<tr><td><code>tnr(key, ...)</code></td><td>Tuner</td><td>"grid_search" (resolution), "random_search", "gensa", "cmaes", "irace", "hyperband" (eta), "mbo"</td><td>08, 09</td></tr>
<tr><td><code>tuner$optimize(instance)</code></td><td>best configuration (data.table), stored in the instance</td><td>—</td><td>08</td></tr>
<tr><td><code>tune(tuner, task, learner, resampling, measures, term_evals, …)</code></td><td>TuningInstance (shortcut = ti + optimize)</td><td>mlr3tuning convenience; not on the slides</td><td>mlr3tuning</td></tr>
<tr><td><code>auto_tuner(tuner, learner, resampling, measure, terminator, search_space)</code> / <code>AutoTuner$new()</code></td><td>AutoTuner (a Learner that tunes itself)</td><td>resampling = <b>inner</b> loop</td><td>08, Tut 07/08</td></tr>
<tr><td><code>extract_inner_tuning_results(rr)</code></td><td>data.table: best config per outer iteration</td><td>needs <code>store_models = TRUE</code></td><td>08</td></tr>
<tr><td><code>po(key)</code></td><td>PipeOp</td><td>"imputemedian", "imputemean", "imputemode", "encode", "subsample" (frac), "scale"</td><td>Tut 07/08</td></tr>
<tr><td><code>%>>%</code></td><td>Graph</td><td>chains PipeOps / learners</td><td>Tut 07</td></tr>
<tr><td><code>ppl(key, ...)</code></td><td>Graph (pre-built pipeline)</td><td><code>ppl("robustify", task = task, learner = l)</code></td><td>Tut 07/08</td></tr>
<tr><td><code>as_learner(graph)</code></td><td>GraphLearner (usable like any learner; HPs prefixed, e.g. <code>regr.svm.cost</code>)</td><td>—</td><td>Tut 07</td></tr>
</table>
<div class="trap">mlr3 uses R6: methods mutate the object in place (<code>learner$train(task)</code> changes <code>learner</code>), and the <code>$</code> syntax replaces S3 <code>predict(model, newdata)</code>. Classic code-reading trap: <code>rsmp("holdout")</code> printed shows "Instantiated: FALSE" — only <code>$instantiate(task)</code> assigns rows.</div>`,
        food: `<p>The <b>kitchen's station map</b>: <code>tsk()</code> = order ticket, <code>lrn()</code> = recipe card, <code>$train()</code> cooks, <code>$predict()</code> plates, <code>msr()</code> = critic's scorecard, <code>rsmp()</code>/<code>resample()</code> plan and run the tastings, <code>benchmark()</code> is the cook-off. <code>ps()</code>/<code>to_tune()</code> mark the oven knobs, <code>trm()</code> is the timer, <code>tnr()</code> the knob-trying strategy, <code>auto_tuner()</code> a self-adjusting oven; <code>po()</code>/<code>%>>%</code> are prep stations before the stove.</p>`,
        moto: `<p>The <b>tool wall of the race workshop</b>: <code>tsk()</code> = job card, <code>lrn()</code> = mechanic's method, <code>$train()</code> = dyno setup session, <code>msr()</code> = the gauge you read, <code>rsmp()</code> = test-ride schedule, <code>benchmark()</code> = shootout. <code>ps()</code>/<code>to_tune()</code> = adjusters that may turn, <code>trm()</code> = dyno-time budget, <code>tnr()</code> = search strategy, <code>auto_tuner()</code> = self-mapping ECU — but unlike workshop tools, every mlr3 call <b>returns an object</b> you must know.</p>`,
        football: `<p>The <b>front-office org chart</b>: <code>tsk()</code> = scouting assignment, <code>lrn()</code> = scheme, <code>$train()</code> = training camp, <code>$predict()</code> = game day, <code>msr()</code> = the stat you grade on, <code>rsmp()</code> = scrimmage schedule, <code>benchmark()</code> = combine. <code>ps()</code> = adjustable settings, <code>trm()</code> = play clock for tuning, <code>tnr()</code> = how the coordinator searches the call sheet, <code>auto_tuner()</code> = a self-tuning coordinator, <code>po()</code> %>>% learner = conditioning staff before the scheme runs.</p>`,
        keyPoints: ['resample() → ResampleResult; benchmark() → BenchmarkResult; plurals tsks/lrns/msrs exist.', 'ti() + tnr()$optimize() tunes on fixed data; auto_tuner() in resample() = nested.', 'Build graphs with %>>%, then as_learner() to use them like a learner.'],
        code: [{ caption: 'Tutorial 07 — pipelines for kNN/SVM on penguins (NAs + factors)', src: 'task = tsk("penguins")\nresampling = rsmp("cv"); set.seed(0xC0FFEE); resampling$instantiate(task)\ngraph_svm = po("imputemedian") %>>% po("imputemode") %>>% po("encode") %>>% lrn("classif.svm")\nlearner_svm_gr = as_learner(graph_svm)\nrr_svm = resample(task, learner_svm_gr, resampling)\nrr_svm$aggregate()' }],
        viz: [{ title: 'What does it return?', caption: 'Pick the object each random mlr3 call returns.', mount: vizReturns }]
      },

      /* ---------------- 5 ---------------- */
      {
        id: 'compare',
        title: 'Comparison tables: resampling, HPO methods, learners',
        tldr: 'Match method to situation: no holdout on small data, HPO by search space and budget, preprocessing per learner.',
        check: { type: 'tf', q: 'kNN needs scaled features, whereas decision trees do not.', answer: true, explain: 'kNN uses distances, so feature scale matters; tree splits are invariant to scaling.' },
        html: `<p><b>Resampling strategies (MDA_06).</b></p>
<table>
<tr><th>Method</th><th>mlr3</th><th>Splits / fits</th><th>Train size</th><th>Bias of estimate</th><th>Variance</th><th>Cost</th><th>Notes</th></tr>
<tr><td>Holdout</td><td><code>rsmp("holdout", ratio = 4/5)</code></td><td>1</td><td>50–90 % of n</td><td>pessimistic if train part small</td><td>high (depends on the one split)</td><td>lowest</td><td>needs a large data set</td></tr>
<tr><td>k-fold CV</td><td><code>rsmp("cv", folds = 5)</code></td><td>k</td><td>(k−1)/k · n</td><td>slightly pessimistic</td><td>medium</td><td>k fits</td><td>each obs. tested exactly once; k = 5 or 10 common, 7 for daily, 12 for monthly data</td></tr>
<tr><td>LOO</td><td><code>rsmp("loo")</code></td><td>n</td><td>n − 1</td><td>almost unbiased</td><td>high-ish, deterministic</td><td>n fits (expensive)</td><td>deterministic given the data</td></tr>
<tr><td>Repeated CV</td><td><code>rsmp("repeated_cv", repeats = 5, folds = 10)</code></td><td>r·k</td><td>(k−1)/k · n</td><td>like CV</td><td>lower than CV</td><td>r·k fits</td><td>different fold assignments per repetition</td></tr>
<tr><td>Bootstrap (e0)</td><td><code>rsmp("bootstrap", repeats = 200)</code></td><td>B (200–1000)</td><td>n draws, ≈ 63.2 % unique</td><td>pessimistic (OOB)</td><td>low</td><td>B fits</td><td>duplicates: some learners can't handle them / overemphasised</td></tr>
<tr><td>Subsampling</td><td><code>rsmp("subsampling", repeats = 200, ratio = 4/5)</code></td><td>B (100–1000)</td><td>ratio · n, no duplicates</td><td>pessimistic if ratio small</td><td>low</td><td>B fits</td><td>= repeated holdout (without replacement)</td></tr>
</table>
<p><b>HPO methods (MDA_07–09).</b></p>
<table>
<tr><th>Method</th><th>mlr3</th><th>Type</th><th>Model-based?</th><th>Multi-fidelity?</th><th>Parallel?</th><th>Categorical / conditional?</th><th>Remember</th></tr>
<tr><td>Grid search</td><td><code>tnr("grid_search", resolution = 7)</code></td><td>baseline</td><td>no</td><td>no</td><td>easy</td><td>yes (all levels)</td><td>curse of dimensionality; wastes budget</td></tr>
<tr><td>Random search</td><td><code>tnr("random_search")</code></td><td>baseline</td><td>no</td><td>no</td><td>trivially</td><td>yes, easily</td><td>pure exploration; usually preferred over grid</td></tr>
<tr><td>Simulated annealing (GenSA)</td><td><code>tnr("gensa")</code></td><td>stochastic</td><td>no</td><td>no</td><td>no (sequential)</td><td>numeric only in mlr3 → trafo</td><td>temperature: hot = explore, cool = exploit</td></tr>
<tr><td>CMA-ES</td><td><code>tnr("cmaes")</code></td><td>stochastic (evolution strategy)</td><td>no (adapts covariance)</td><td>no</td><td>population-wise</td><td>numeric only → trafo</td><td>best for real-valued, cheap evaluations (hundreds+)</td></tr>
<tr><td>EA (general)</td><td>(miesmuschel)</td><td>stochastic, population</td><td>no</td><td>no</td><td>population-wise</td><td>adaptable to diverse spaces</td><td>selection = exploitation, variation = exploration</td></tr>
<tr><td>Bayesian optimisation</td><td>mlr3mbo, <code>tnr("mbo")</code></td><td>model-based (SMBO)</td><td>yes: GP surrogate + acquisition (EI)</td><td>no</td><td>inherently sequential</td><td>poorly with GP</td><td>for expensive evaluations</td></tr>
<tr><td>SMAC</td><td>—</td><td>model-based</td><td>yes: random-forest surrogate</td><td>no</td><td>sequential</td><td>yes</td><td>complex/conditional spaces</td></tr>
<tr><td>Successive Halving</td><td>(mlr3hyperband)</td><td>multi-fidelity</td><td>no</td><td>yes</td><td>within a stage</td><td>yes (random sampling)</td><td>keep best 1/η, budget × η</td></tr>
<tr><td>Hyperband</td><td><code>tnr("hyperband", eta = 3)</code></td><td>multi-fidelity</td><td>no (BOHB = + BO)</td><td>yes</td><td>within brackets</td><td>yes</td><td>several SH brackets, constant budget/bracket</td></tr>
<tr><td>irace</td><td><code>tnr("irace")</code></td><td>racing + EDA ("model-based" in MDA_08 list)</td><td>sampling model (EDA)</td><td>yes (instances = folds)</td><td>within a race</td><td>yes</td><td>Friedman test stops bad configs; race budget not known in advance</td></tr>
</table>
<p><b>Learners met in the course.</b></p>
<table>
<tr><th>Learner</th><th>mlr3 key</th><th>Interpretability</th><th>Feature scaling needed?</th><th>Key hyperparameters</th><th>Remarks</th></tr>
<tr><td>Featureless</td><td><code>classif/regr.featureless</code></td><td>trivial</td><td>no</td><td>method (mode / mean …)</td><td>baseline: majority class or mean</td></tr>
<tr><td>kNN</td><td><code>classif.kknn</code></td><td>local, no global model</td><td><b>yes</b> (distance-based)</td><td>k (default 7), distance, kernel, scale</td><td>small k overfit, large k underfit; memory-intensive; no NAs</td></tr>
<tr><td>Decision tree (CART)</td><td><code>classif/regr.rpart</code></td><td><b>high</b></td><td>no (monotone transformations don't matter)</td><td>cp, minsplit, minbucket, maxdepth</td><td>axis-parallel splits; handles numeric, categorical, NAs; prone to overfit → pruning</td></tr>
<tr><td>Linear regression</td><td><code>regr.lm</code></td><td>high (coefficients)</td><td>no (for prediction)</td><td>—</td><td>L2 loss, R², SS decomposition</td></tr>
<tr><td>Logistic regression</td><td><code>classif.log_reg</code></td><td>high</td><td>no</td><td>—</td><td>class probabilities, then threshold</td></tr>
<tr><td>SVM</td><td><code>classif.svm</code>, <code>regr.svm</code></td><td>low</td><td>yes</td><td>cost, gamma, kernel, degree (only polynomial kernel)</td><td>kernel trick; needs numeric features → <code>po("encode")</code></td></tr>
<tr><td>Random forest</td><td><code>classif.ranger</code>, <code>classif.randomForest</code></td><td>low</td><td>no</td><td>num.trees / ntree, mtry, replace</td><td>bagging of trees; ranger handled the NAs in Tut 07</td></tr>
<tr><td>Gradient boosting</td><td><code>regr.xgboost</code></td><td>low</td><td>no</td><td>eta, nrounds, max_depth</td><td>boosting of trees (Tut 08 BO example)</td></tr>
</table>
<div class="note">Other learners only <em>listed</em> in MDA_02/04: naive Bayes, discriminant analysis (LDA/QDA/RDA), perceptrons/neural networks, bagging & boosting. Multi-class from binary: one-vs-one (majority vote over pairwise classifiers) and one-vs-all (pick the most likely class).</div>`,
        food: `<p><b>Resampling</b> = tasting formats: one big tasting (holdout), k rotating panels (CV), n spoonfuls with replacement (bootstrap); <b>learners</b> = recipes, e.g. copy the nearest past dish (kNN, same units!) or a yes/no flow-chart (tree). <b>HPO</b> = finding oven settings: every knob combination (grid), random twists (random search), a chef's mental taste model picking the next try (BO), quick sips with only the best simmered longer (SH/Hyperband).</p>`,
        moto: `<p><b>Resampling</b> = test-ride formats: one road test (holdout), k riders on k stretches (CV), n corners drawn with replacement (bootstrap); <b>learners</b> = the k most similar bikes (kNN, comparable scales!) or a fault-finding chart (tree). <b>HPO</b> = fuel-map search: dyno every combination (grid), random settings (random search), a lap-time <b>simulator</b> picking the next dyno run (BO with EI), qualifying cutting slow setups (SH/Hyperband).</p>`,
        football: `<p><b>Resampling</b> = scrimmage formats: one preseason game (holdout), a k-week rotation against the scout team (CV), re-drawn opponents with repeats (bootstrap); <b>learners</b> = the k most similar past players (kNN, comparable scales!) or a yes/no decision chart (tree). <b>HPO</b> = searching the call sheet: chart every combination (grid), random game plans (random search), an analytics model predicting the best untested play (BO with EI), rookie-camp cuts with growing reps (SH/Hyperband).</p>`,
        keyPoints: ['Bootstrap ≈ 63.2 % unique obs. per training set; duplicates can hurt.', 'HPO: random > grid; CMA-ES cheap real-valued; GP-BO expensive; SMAC complex; Hyperband/BOHB with fidelities.', 'kNN: scaling, no NAs; trees: no scaling, handle NAs; SVM: encoded numeric features.'],
        viz: [
          { title: '"Which method would you choose?" decision helper', caption: 'Answer the scenario questions; the helper applies the MDA_06/MDA_09 recommendations.', mount: vizDecision },
          { title: 'Resampling by the numbers', caption: 'Pick n and a metric: fits, unique training observations and tests per observation.', mount: vizResampling }
        ]
      },

      /* ---------------- 6 ---------------- */
      {
        id: 'confusions',
        title: 'Classic confusions: A vs B',
        tldr: 'Keep the classic pairs apart: parameters vs hyperparameters, inner vs outer loop, precision vs recall, bootstrap vs subsampling.',
        check: { type: 'mc', q: 'Recall (TPR) conditions on', options: ['The predicted class (row)', 'The true class (column)', 'Both row and column'], answer: 1, explain: 'Recall = TP / all truly positive cases; precision conditions on the predicted positives.' },
        html: `<table>
<tr><th>A</th><th>B</th><th>The difference in one line</th></tr>
<tr><td>parameter</td><td>hyperparameter</td><td>Parameters are <b>learned from data</b> during training (tree splits, NN weights, regression coefficients); hyperparameters <b>influence the learning process</b> and are set before (minsplit, cp, k, cost) — tuned by HPO.</td></tr>
<tr><td>learner</td><td>model</td><td>Learner = data-independent "abstract hull" (algorithm + HP settings); model = learner instantiated on data (in <code>$model</code> after <code>$train()</code>).</td></tr>
<tr><td>training</td><td>resampling / benchmark</td><td>Training fits one model; resampling repeatedly trains & tests to <b>estimate the generalisation error</b> (fold models are discarded); benchmarking runs resampling for several learners (× tasks) on identical splits.</td></tr>
<tr><td>inner resampling</td><td>outer resampling</td><td>Inner: within each outer training set, evaluates HP configurations to <b>select</b> one. Outer: evaluates the whole tuned learner on untouched test data → honest estimate.</td></tr>
<tr><td>apparent (resubstitution) error</td><td>generalisation error</td><td>Loss on the training data (too optimistic; 1-NN = 0) vs. expected loss on new data.</td></tr>
<tr><td>TPR (recall, sensitivity)</td><td>precision (PPV)</td><td>TP/(TP+FN) — share of true positives detected; TP/(TP+FP) — share of positive predictions that are correct.</td></tr>
<tr><td>FPR</td><td>FNR</td><td>FP/(TN+FP) = 1 − specificity ("false alarm"); FN/(TP+FN) = 1 − recall ("miss").</td></tr>
<tr><td>accuracy</td><td>balanced accuracy</td><td>Overall share correct (fooled by imbalance: featureless gets 0.70 on german_credit) vs. mean of per-class recalls (featureless = 0.5).</td></tr>
<tr><td>R²</td><td>adjusted R²</td><td>R² never decreases when features are added; adjusted R² penalises p.</td></tr>
<tr><td>MSE</td><td>MAE</td><td>L2 (squares, punishes large residuals) vs L1 (absolute, robust); RMSE brings MSE back to the target's unit.</td></tr>
<tr><td>(μ+λ)</td><td>(μ,λ)</td><td>Survivors from parents ∪ offspring (elitism) vs. offspring only (λ ≥ μ, parents die, random walks possible).</td></tr>
<tr><td>crossover (recombination)</td><td>mutation</td><td>A &gt; 1 parents combine genomes (1-point, N-point, uniform, intermediate) vs A = 1 small random change (bit flip, inversion, Gaussian) → exploration.</td></tr>
<tr><td>parent selection</td><td>survivor selection</td><td>Usually stochastic (fitness-proportional, tournament) vs usually deterministic (best μ by fitness/age).</td></tr>
<tr><td>genotype</td><td>phenotype</td><td>Encoding the EA operates on (bitstring → GA, real vector → ES, tree → GP) vs. solution in the problem context.</td></tr>
<tr><td>Gini</td><td>entropy</td><td>1 − Σp² (CART, max 0.5 binary) vs −Σ p log₂ p (C4.5, max 1 binary). Both 0 for pure nodes; usually pick similar splits.</td></tr>
<tr><td>grid search</td><td>random search</td><td>Exhaustive on a resolution grid (curse of dimensionality, few values per parameter) vs uniform sampling (denser per-parameter coverage, easy to extend/parallelise).</td></tr>
<tr><td>holdout</td><td>subsampling</td><td>One split vs B repeated holdout splits without replacement.</td></tr>
<tr><td>bootstrap</td><td>subsampling</td><td>With replacement, n draws (duplicates, 63.2 % unique) vs without replacement, fixed ratio.</td></tr>
<tr><td>SH</td><td>Hyperband</td><td>One halving schedule vs several brackets (each one SH stage fewer, same budget) to hedge against misleading early performance.</td></tr>
<tr><td>BO</td><td>SMAC</td><td>GP surrogate (real-valued) vs random-forest surrogate (mixed/conditional).</td></tr>
<tr><td>exploration</td><td>exploitation</td><td>Trying novel configurations (mutation, random search) vs refining good ones (selection).</td></tr>
<tr><td>overfitting</td><td>underfitting</td><td>Model learns training data "by heart", incl. noise (small k, deep tree) vs. too simple, misses structure (huge k ≈ majority vote).</td></tr>
<tr><td><code>rsmp()</code></td><td><code>$instantiate()</code></td><td>Resampling description (task-independent) vs. instance with concrete row ids.</td></tr>
<tr><td><code>ti()</code> + <code>$optimize()</code></td><td><code>auto_tuner()</code></td><td>Tunes once on given data (result optimistic if re-evaluated on the same data) vs. a learner that tunes itself whenever trained (nested when resampled).</td></tr>
</table>`,
        food: `<p><b>Parameter vs hyperparameter</b> = salt the cook learns by tasting vs oven temperature set beforehand; <b>learner vs model</b> = recipe card vs today's dish. <b>Inner vs outer</b> = test batches picking the oven setting vs the critic grading the menu, and <b>recall vs precision</b> = share of allergy guests served a safe plate vs share of "safe" plates that were.</p>`,
        moto: `<p><b>Parameter vs hyperparameter</b> = fuel trims the ECU learns vs gearing fixed beforehand; <b>learner vs model</b> = setup method vs today's set-up bike. <b>Inner vs outer</b> = dyno sessions picking the map vs race day grading it, and <b>recall vs precision</b> = share of unsafe bikes the inspector failed vs share of failed bikes that were unsafe.</p>`,
        football: `<p><b>Parameter vs hyperparameter</b> = film-learned tendencies vs pre-set tempo; <b>learner vs model</b> = playbook template vs this week's game plan. <b>Inner vs outer</b> = practice reps choosing the plan vs the Sunday game grading it, and <b>recall vs precision</b> = share of real blitzes the QB identified vs share of his blitz calls that were real.</p>`,
        keyPoints: ['Parameters are learned; hyperparameters are set beforehand or tuned.', 'Inner loop selects, outer evaluates; precision = row, recall = column.', 'Elitism only for (μ+λ); bootstrap = with replacement, subsampling = without.'],
        viz: [{ title: 'Spot the difference', caption: 'Decide which side of the pair each statement fits.', mount: vizSpot }]
      },

      /* ---------------- 7 ---------------- */
      {
        id: 'tutorials',
        title: 'Tutorial recap 00–08',
        tldr: 'Know each tutorial\'s key result, e.g. 10×10 CV on n = 100: each observation trained 90×, tested 10×.',
        check: { type: 'mc', q: 'Spam example: precision 1 and recall 0.67 (= 2/3). What is F1?', options: ['0.67', '0.8', '0.83', '1'], answer: 1, explain: 'F1 = 2·P·R/(P+R) = 2·1·(2/3)/(5/3) = 0.8.' },
        html: `<p><b>Tutorial 00 — Introduction (R, dplyr, ggplot2; mpg data).</b></p>
<ul>
<li>Filter Audi cars; engine size &gt; 3 with hwy ≥ 25.</li>
<li>Top-10 hwy via <code>arrange(desc(hwy)) %>% slice_head(n = 10)</code>.</li>
<li>New variable <code>mutate(avg_mpg = (cty + hwy) / 2)</code>.</li>
<li>Per-group means with <code>group_by(manufacturer) %>% summarise(avg_hwy = mean(hwy))</code>.</li>
<li>R tutorial slides: data types, vectors/lists/data frames, functions, readr import/export, dplyr verbs, wide ↔ long reshaping, ggplot2 grammar (data + aes + geom layers, facets, themes).</li>
<li><em>Takeaway:</em> the pipe + verbs pattern underlies every later data step.</li>
</ul>
<p><b>Tutorial 01 — kNN from scratch (iris) + ggplot (nycflights13).</b></p>
<ul>
<li>4:1 random train/test split with <code>sample()</code>/<code>setdiff()</code> and <code>set.seed()</code>.</li>
<li>Euclidean <code>dist()</code>; distances of a test point to all training points; <code>topn()</code> for the k nearest.</li>
<li>Majority vote via <code>table() %>% sort(decreasing = TRUE)</code>; contingency table of truth vs prediction.</li>
<li><em>Takeaway:</em> kNN has no training phase — prediction = distance computation + vote; evaluate on held-out data.</li>
</ul>
<p><b>Tutorial 02 — Metrics.</b></p>
<ul>
<li>Spam (positive) example: TP = 4, FP = 0, FN = 2, TN = 4 → acc 0.8, precision 1, recall 2/3, F1 0.8 (equal to acc by coincidence).</li>
<li>Flight-delay probabilities with thresholds 0.1/0.3/0.5/0.6/0.8 → ROC points (fpr, tpr) = (5/6,1), (4/6,1), (2/6,1), (0,5/6), (0,2/6): lower θ raises both TPR and FPR.</li>
<li><code>lm(Volume ~ Girth + Height, data = trees)</code>: SST = SSR + SSE, R² = 0.95, adj. R² = 0.94.</li>
<li><em>Takeaway:</em> metric choice depends on error costs; threshold moves you along the ROC curve.</li>
</ul>
<p><b>Tutorial 03&04 — Trees by hand + rpart + mlr3 (mtcars, target mpg).</b></p>
<ul>
<li>Implement by hand: <code>partition()</code>, <code>loss_part()</code> (sum of squared residuals around region means), <code>all_splits()</code> (midpoints of sorted unique values), <code>all_losses()</code>, <code>get_first_split()</code>.</li>
<li><code>tree(mpg ~ ., mtcars)</code>: <code>*</code> marks terminal nodes; not all features are used.</li>
<li>mlr3: <code>TaskRegr$new("mtcars_mpg", mtcars, "mpg")</code>, <code>lrn("regr.rpart")</code>, RMSE on training data; compare with <code>regr.featureless</code> (predicts the mean) → tree is better.</li>
<li><em>Takeaway:</em> greedy split search; different implementations (tree vs rpart) differ via defaults like minsplit/minbucket; always compare to a baseline.</li>
</ul>
<p><b>Tutorial 05&06 — Resampling + benchmark + EA by hand.</b></p>
<ul>
<li>Counting table (n = 100):
<ul><li>10×10 CV: each obs. 90× in training, 10× in test, sets of 90</li><li>LOO: 99×/1×/99</li><li>bootstrap ×100: ≈ 63 training sets, ≈ 37 test uses, 100 draws ≈ 63 unique</li></ul></li>
<li>Benchmark rpart, ranger, kknn, featureless on german_credit with 100 bootstrap repeats; acc vs bacc (featureless: acc 0.7 but bacc 0.5!).</li>
<li>EA by hand: f(x) = x₁ + x₃ + x₁x₂ + x₃x₄ + x₅x₆ − 3x₁x₂x₃
<ul><li>population 101100 (3), 000110 (0), 111111 (2), 001111 (3)</li><li>fitness-proportional P = 3/8, 0, 2/8, 3/8</li><li>1-point crossover of ind 1 & 3 after bit 3 → 101111 and 111100</li><li>mutate; (4+2) selection</li></ul></li>
<li><em>Takeaway:</em> balanced accuracy exposes the majority-class baseline; (μ+λ) keeps the best.</li>
</ul>
<p><b>Tutorial 07 — Pipelines + AutoTuner (penguins, moneyball).</b></p>
<ul>
<li>rpart & ranger cope with NAs, kknn fails → <code>po("imputemedian") %>>% po("imputemode") %>>% lrn("classif.kknn")</code> wrapped with <code>as_learner()</code>.</li>
<li>SVM needs <code>po("encode")</code> (one-hot) too.</li>
<li>Repeated CV benchmark: SVM/kNN best, all far better than featureless (ce 0.56).</li>
<li>Moneyball: <code>ppl("robustify", task, learner) %>>% l_svm</code>.</li>
<li>AutoTuner tuning <code>regr.svm.cost</code> and <code>regr.svm.gamma</code> in [1e-5, 1e5] with <code>logscale = TRUE</code>; inner holdout, RMSE, CMA-ES vs random search, 100 evals.</li>
<li><em>Takeaway:</em> preprocessing belongs inside the learner (graph) so it is re-fit in every resampling fold; GraphLearner HPs get prefixed ids.</li>
</ul>
<p><b>Tutorial 08 — Hyperband & BO (bike_sharing).</b></p>
<ul>
<li>Hyperband: robustify pipeline + <code>po("subsample")</code> whose <code>frac</code> is the <b>budget</b> parameter (tag it <code>"budget"</code>); tune minsplit, cp and frac with <code>tnr("hyperband", eta = 3)</code>, RMSE, holdout.</li>
<li>BO with mlr3mbo: four building blocks = <b>surrogate</b> (e.g. regr.ranger), <b>acquisition function</b> (e.g. EI), <b>acquisition optimiser</b>, <b>loop function</b> (e.g. bayesopt_ego).</li>
<li>BO exercise: tune xgboost eta (log 1e-4…1), nrounds (1–10), max_depth (1–20), 20 evals; benchmark vs random search, untuned xgboost, featureless with 3-fold CV.</li>
<li><em>Takeaway:</em> multi-fidelity needs an explicit budget parameter; BO = surrogate + acquisition.</li>
</ul>
<div class="trap">Tutorial-based exam favourites: the 10×10 CV / LOO / bootstrap counting table; the EA by hand (fitness, selection probability, crossover, (μ+λ)); computing F1 from a 2×2 table; explaining why featureless has acc 0.70 but bacc 0.50.</div>`,
        food: `<p>The tutorials are the <b>practical shifts</b> after each theory class. Knife skills (dplyr/ggplot), copying the 3 most similar past dishes (kNN), grading plates (metrics), a yes/no recipe flow-chart (trees), tasting panels and a recipe-evolution contest (resampling, EA), then prep stations, a self-adjusting oven, quick-sip pre-tastings and a predictive palate (pipelines, AutoTuner, Hyperband, BO).</p>`,
        moto: `<p>The tutorials are the <b>apprentice's workshop shifts</b>. Learning the tool wall (R, dplyr, ggplot), diagnosing by the 3 most similar bikes (kNN), reading the checklist and lap timer (metrics, SS, R²), a fault-finding flow-chart (trees, mlr3), test-ride schedules and evolving a setup (resampling, EA), then a prep bench, a self-mapping ECU, qualifying knock-outs and a lap-time simulator (pipelines, AutoTuner, Hyperband, BO).</p>`,
        football: `<p>The tutorials are the <b>practice weeks</b> after each lecture. Conditioning (R basics), comparing a prospect with his 3 most similar past players (kNN), grading film (metrics), a 4th-down decision chart (trees, mlr3), scrimmage formats and a depth-chart evolution drill (resampling, EA), then strength staff before the scheme, a self-tuning coordinator, rookie-camp cuts and an analytics model suggesting the next play (pipelines, AutoTuner, Hyperband, BO).</p>`,
        keyPoints: ['T02 spam: acc 0.8, prec 1, rec 0.67, F1 0.8.', 'T05&06: LOO → 99×/1×; bootstrap ×100 → ≈63 training / ≈37 test uses.', 'T07: impute + encode inside a GraphLearner; T08: Hyperband needs a budget parameter.'],
        code: [
          { caption: 'Tutorial 05&06 Ex. 2 — benchmark with probabilities, acc & bacc', src: 'task = tsk("german_credit")\nlearners = lrns(c("classif.rpart", "classif.ranger", "classif.kknn", "classif.featureless"),\n                predict_type = "prob")\nresampling = rsmp("bootstrap", repeats = 100)\nbmr = benchmark(benchmark_grid(task, learners, resampling))\nbmr$aggregate(msrs(list("classif.acc", "classif.bacc")))\nautoplot(bmr, measure = msr("classif.bacc"))' },
          { caption: 'Tutorial 07 Ex. 2 — AutoTuner with CMA-ES (inner holdout, log-scale search space)', src: 'search_space = ps(\n  regr.svm.cost  = p_dbl(lower = 1e-5, upper = 1e5, logscale = TRUE),\n  regr.svm.gamma = p_dbl(lower = 1e-5, upper = 1e5, logscale = TRUE))\nat_cmaes = AutoTuner$new(learner = svm_graph_learner, resampling = rsmp("holdout"),\n                         measure = msr("regr.rmse"), terminator = trm("evals", n_evals = 100),\n                         tuner = tnr("cmaes"), search_space = search_space)' },
          { caption: 'Tutorial 08 Ex. 1 — Hyperband with a subsample budget (sketch)', src: 'graph = po("subsample") %>>% ppl("robustify", task = task, learner = lrn("regr.rpart")) %>>% lrn("regr.rpart")\nglrn = as_learner(graph)\nsearch_space = ps(\n  regr.rpart.minsplit = p_int(2, 64, logscale = TRUE),\n  regr.rpart.cp       = p_dbl(1e-4, 1e-1, logscale = TRUE),\n  subsample.frac      = p_dbl(3^-3, 1, tags = "budget"))   # R = 27, s_max = 3 for eta = 3\ninstance = ti(task, glrn, rsmp("holdout"), msr("regr.rmse"), terminator = trm("none"), search_space = search_space)\ntnr("hyperband", eta = 3)$optimize(instance)\ninstance$result' }
        ],
        viz: [{ title: 'Tutorial 05&06 Ex. 3 — run the bitstring EA', caption: 'Click bits to update fitness, then run crossover, mutation and (4+2)-selection.', mount: vizBitEA }]
      }
    ],

    pitfalls: [
      'Exam trap: reporting the tuning instance\'s best resampled score (instance$result_y) as the performance estimate — it is optimistically biased because the same data selected and evaluated the configuration. Use nested resampling (auto_tuner inside resample/benchmark).',
      'Exam trap: computing precision with FN or recall with FP. Precision = TP/(TP+FP) conditions on predictions; recall = TP/(TP+FN) conditions on the truth. Fix the positive class and the matrix layout first.',
      'Exam trap: trusting accuracy on imbalanced data. A featureless learner reaches the majority-class share (70 % in the 70/20/10 example; 0.70 on german_credit) — look at balanced accuracy, F1, TPR/TNR.',
      'Exam trap: thinking resampling produces the final model. Fold models are only for estimating the generalisation error; train one final model on all data.',
      'Exam trap: forgetting to weight children in the impurity decrease (|t_L|/|t|, |t_R|/|t|), or computing Gini as 1 − Σp instead of 1 − Σp².',
      'Exam trap: "bootstrap training sets contain 63.2 % of the data" — they contain n draws (with duplicates) of which ≈ 63.2 % are unique; ≈ 36.8 % are out-of-bag test data.',
      'Exam trap: claiming (μ,λ)-selection is elitist. Only (μ+λ) can keep the best-so-far; (μ,λ) discards all parents and requires λ ≥ μ.',
      'Exam trap: grid search size — integer parameters cannot have more distinct values than integers in their range (resolution 15 × minsplit ∈ 1..10 → 150 evaluations, not 225).',
      'Exam trap: changing $predict_type (or any hyperparameter) and predicting without re-training — the learner must be re-trained; and classif.auc needs predict_type = "prob" (two-class).',
      'Exam trap: R² cannot be negative / always increases is a good thing. R² < 0 means worse than predicting the mean; adding features never lowers R², hence adjusted R².',
      'Exam trap: GenSA and CMA-ES in mlr3tuning need numeric parameters — integers/factors must be mapped with a trafo (e.g. minsplit = p_dbl(1, 10, trafo = function(x) as.integer(round(x)))).',
      'Exam trap: Hyperband total budget is (⌊log_η R⌋+1)²·R, SH is (⌊log_η R⌋+1)·R — don\'t mix them; and Hyperband needs a budget (fidelity) parameter.',
      'Exam trap: forgetting that preprocessing (imputation, encoding) must be inside the resampling (GraphLearner) — otherwise information from test folds leaks into training.'
    ],

    flashcards: [
      { q: 'Length and format of the exam?', a: 'Written exam, <b>90 minutes</b>. Bonus points from the semester are added only after passing.' },
      { q: 'Define supervised ML (lecture wording).', a: 'Computer-aided, automated learning of models that represent relationships between features X<sub>1</sub>,…,X<sub>p</sub> and an associated target Y.' },
      { q: 'Classification vs regression — what decides?', a: 'The space Y of the target: categorical {C<sub>1</sub>,…,C<sub>G</sub>} → classification; numeric Y ⊆ ℝ → regression.' },
      { q: 'Prediction vs explanation as learning intention?', a: 'Prediction: accurate predictions on new data, model may be complex. Explanation: reveal structural relationship features ↔ target for the given data. Often a mixture.' },
      { q: 'Learner vs model?', a: 'Learner: data-independent construct (algorithm + hyperparameters). Model: learner instantiated on data with learned parameters.' },
      { q: 'Empirical risk?', a: 'R(θ) = 1/n Σ L(y<sub>i</sub>, ŷ<sub>i</sub>) — aggregated loss on the training data, minimised during training.' },
      { q: 'mce and acc from the confusion matrix?', a: 'mce = (FP+FN)/(TP+FP+FN+TN); acc = (TP+TN)/(TP+FP+FN+TN) = 1 − mce.' },
      { q: 'TPR, TNR, FPR?', a: 'TPR = TP/(TP+FN); TNR = TN/(TN+FP); FPR = FP/(TN+FP) = 1 − TNR.' },
      { q: 'Precision and F1?', a: 'prec = TP/(TP+FP); F1 = 2·prec·rec/(prec+rec) = 2TP/(2TP+FP+FN).' },
      { q: 'What is a point on the ROC curve?', a: 'The (FPR, TPR) pair for one threshold θ. Top-left = ideal, diagonal = random; crossing curves → no model superior.' },
      { q: 'kNN: small k vs large k?', a: 'Small k: learns training data by heart (overfitting). Large k: extreme generalisation ≈ majority vote (underfitting).' },
      { q: 'Why must features be scaled for kNN?', a: 'Distances (Euclidean/Manhattan) are dominated by the feature with the largest range otherwise.' },
      { q: 'SSTot, SSReg, SSRes?', a: 'Σ(y−ȳ)², Σ(ŷ−ȳ)², Σ(y−ŷ)²; SSTot = SSReg + SSRes (OLS with intercept).' },
      { q: 'R² and adjusted R²?', a: 'R² = 1 − SSRes/SSTot; R²adj = 1 − (1−R²)(n−1)/(n−p−1).' },
      { q: 'MSE vs RMSE vs MAE?', a: 'MSE = SSRes/n (L2); RMSE = √MSE (target units); MAE = mean |residual| (L1, less weight on large residuals).' },
      { q: 'Gini, entropy, misclassification impurity?', a: '1 − Σp²; −Σ p log₂ p; 1 − max p.' },
      { q: 'Impurity decrease?', a: 'Δi(s,t) = i(t) − |t_L|/|t|·i(t_L) − |t_R|/|t|·i(t_R); choose the largest.' },
      { q: 'Tree stopping criteria?', a: 'Pure node, max depth, node size below threshold, impurity decrease below threshold, χ²-test.' },
      { q: 'Pruning?', a: 'Grow the full tree, then cut weakest branches; raises training error but should generalise better; pick best size/performance trade-off.' },
      { q: 'Tree pros & cons?', a: 'Pros: interpretable, flexible input (numeric, categorical, missing), internal feature selection, efficient. Cons: axis-parallel splits only, leaf = majority/mean (extreme aggregation), overfitting.' },
      { q: 'How do you get class probabilities in mlr3?', a: 'Set <code>learner$predict_type = "prob"</code> (or in lrn()), then re-train and predict.' },
      { q: 'resample() result accessors?', a: '<code>rr$score()</code> per iteration; <code>rr$aggregate()</code> aggregated (mean).' },
      { q: 'Holdout drawbacks?', a: 'Needs large data; sensitive to the one split; too little training or test data.' },
      { q: 'k-fold CV in one sentence?', a: 'Split data into k blocks; each block is test data exactly once, the other k−1 blocks train.' },
      { q: 'Bootstrap in-bag probability?', a: '1 − (1 − 1/n)ⁿ → 1 − e⁻¹ ≈ 0.63; out-of-bag ≈ 0.37 used for testing.' },
      { q: 'Subsampling?', a: 'B repeated holdouts drawn without replacement with a fixed ratio (e.g. 4/5).' },
      { q: 'Nested resampling — the two loops?', a: 'Outer: estimate performance of the tuned learner. Inner: inside each outer training set, select the best hyperparameter configuration.' },
      { q: 'AutoTuner?', a: 'A learner that tunes itself (inner resampling) whenever trained; resample it to get nested resampling.' },
      { q: 'Terminators in mlr3?', a: 'trm("evals"), "run_time", "perf_reached", "stagnation", "clock_time", "none", "combo".' },
      { q: 'Five paradox parameter constructors?', a: 'p_dbl, p_int, p_fct, p_lgl, p_uty.' },
      { q: 'What do trafo and depends do?', a: 'trafo transforms sampled values (e.g. 10^x for log scale); depends activates a parameter only for certain values of another (degree only if kernel = polydot).' },
      { q: 'EA building blocks (7)?', a: 'Representation, fitness function, population, selection (parent, survivor), variation (recombination, mutation), initialisation, termination.' },
      { q: 'Mutation prerequisites?', a: 'Reachability, lack of drift, scalability (adjustable strength).' },
      { q: 'GA vs ES vs GP?', a: 'Bitstrings vs real-valued vectors vs tree structures as genotype.' },
      { q: 'Exploration vs exploitation in EAs?', a: 'Variation (esp. mutation) = exploration/diversity; selection = exploitation, reduces diversity.' },
      { q: 'CMA-ES?', a: 'A (μ+λ)-type evolution strategy whose Gaussian mutation N(μ, Σ) adapts its covariance matrix Σ to the landscape; strong for continuous black-box problems.' },
      { q: 'Why is random search usually better than grid search?', a: 'Grid suffers from the curse of dimensionality, tests few values per parameter; random covers each parameter more densely (esp. few important parameters), easy to extend & parallelise.' },
      { q: 'Bayesian optimisation loop?', a: 'Fit surrogate (with uncertainty) on evaluated configs → optimise acquisition function (EI) → evaluate proposed config → repeat until budget is used.' },
      { q: 'Expected Improvement?', a: 'EI(x) = E[max(f_min − f̂(x), 0)]; automatic exploration/exploitation trade-off.' },
      { q: 'Successive Halving?', a: 'Start all configs on a small budget; keep the best 1/η, multiply budget by η; repeat. Total budget (⌊log_η R⌋+1)·R.' },
      { q: 'Hyperband?', a: 'Several SH brackets, each with one stage fewer (longer initial training), same budget per bracket; total (⌊log_η R⌋+1)²·R. BOHB = HB + BO.' },
      { q: 'irace?', a: 'Iterated racing: evaluate configs on instances (HPO: resampling folds), Friedman test stops significantly worse ones; EDA samples new configs from the winners.' },
      { q: 'HPO recommendations (MDA_09)?', a: 'Multi-fidelity → BOHB; all real-valued: expensive → BO with GP, cheap → CMA-ES; complex/conditional → SMAC (or TPE).' },
      { q: 'Featureless learner?', a: 'Ignores features; predicts majority class (classif) or mean (regr). Baseline every model must beat.' }
    ],

    quiz: [
      /* ---- R / data (3) ---- */
      { type: 'mc', q: '[R] Which dplyr pipeline returns the 10 cars of <code>mpg</code> with the highest highway fuel economy (Tutorial 00)?', options: ['mpg %>% arrange(hwy) %>% slice_head(n = 10)', 'mpg %>% arrange(desc(hwy)) %>% slice_head(n = 10)', 'mpg %>% filter(hwy == max(hwy))', 'mpg %>% group_by(hwy) %>% summarise(n = 10)'], answer: 1, explain: '<code>arrange(desc(hwy))</code> sorts in decreasing order, <code>slice_head(n = 10)</code> takes the first 10 rows. Plain <code>arrange(hwy)</code> would give the 10 worst.' },
      { type: 'mc', q: '[R] <code>mpg %>% group_by(manufacturer) %>% summarise(avg_hwy = mean(hwy))</code> returns…', options: ['the original rows with a new column avg_hwy', 'one row per manufacturer with its mean hwy', 'a single number', 'a ggplot object'], answer: 1, explain: '<code>summarise</code> collapses each group to one row; <code>mutate</code> would keep all rows.' },
      { type: 'tf', q: '[R] In ggplot2, <code>aes()</code> maps variables of the data to visual properties (x, y, colour, size), while geoms (e.g. <code>geom_point()</code>) decide how observations are drawn.', answer: true, explain: 'Grammar of graphics: data + aesthetic mappings + geometric layers (+ facets, themes).' },
      /* ---- ML basics (4) ---- */
      { type: 'mc', q: '[ML basics] Which statement about learner vs model is correct?', options: ['A learner is fitted to data; a model is data-independent.', 'A learner is a data-independent construct (algorithm + hyperparameters); a model is the learner instantiated on data with learned parameters.', 'Learner and model are synonyms in mlr3.', 'A model contains hyperparameters but no parameters.'], answer: 1, explain: 'MDA_02/05: learner = abstract hull; model = trained learner (stored in <code>$model</code>) with parameters such as split points or weights.', lens: { food: 'Recipe card vs. the dish cooked today.', football: 'Playbook template vs. this week\'s installed game plan.', moto: 'The setup method in the workshop manual vs. this particular bike after today\'s setup.' } },
      { type: 'multi', q: '[ML basics] Select ALL hyperparameters (not parameters).', options: ['k of kNN', 'the split points of a fitted tree', 'cp and minsplit of rpart', 'regression coefficients of lm', 'cost and gamma of an SVM'], answer: [0, 2, 4], explain: 'Hyperparameters influence the learning process and are set before training; split points and coefficients are learned from the data (parameters).', lens: { food: 'Oven temperature (set before) vs. the salt the cook learns by tasting.', football: 'Tempo and personnel set by the coach vs. tendencies learned from film.', moto: 'Gearing the crew chief fixes before the session vs. fuel trims the ECU learns on the dyno.' } },
      { type: 'mc', q: '[ML basics] "Predicting the traffic volume at a street segment" is…', options: ['binary classification', 'multi-class classification', 'regression', 'unsupervised learning'], answer: 2, explain: 'Traffic volume is numeric (Y ⊆ ℝ) → regression (listed as a regression example in MDA_02).' },
      { type: 'order', q: '[ML basics] Order the best practices of MDA_02.', items: ['ensure high-quality data', 'select the right performance measure', 'decide on suitable learner(s)', 'configure the learner\'s hyperparameters', 'focus on meaningful features', 'assess plausibility and quality of the model'], explain: 'MDA_02 Best Practices 1–6: data quality → measure → learner → hyperparameters → features → plausibility/communication.' },
      /* ---- Classification metrics (8) ---- */
      { type: 'num', q: '[Classif] TP = 40, FP = 10, FN = 20, TN = 130. Compute the F1 score (2 decimals).', answer: 0.73, tolerance: 0.005, explain: 'prec = 40/50 = 0.8; rec = 40/60 = 0.67; F1 = 2·0.8·0.67/(0.8+0.67) ≈ 0.73. Shortcut: 2TP/(2TP+FP+FN) = 80/110 ≈ 0.73.', lens: { food: 'F1 balances \'vegan plates sent out that were vegan\' and \'vegan orders that got a vegan plate\'; the correctly served meat plates (TN) don\'t count.', football: 'F1 balances blitz calls that were real and real blitzes that were called; quiet snaps correctly ignored (TN) don\'t count.', moto: 'F1 balances \'failed bikes that were really unsafe\' and \'unsafe bikes that got failed\'; safe bikes waved through (TN) don\'t count.' } },
      { type: 'num', q: '[Classif] Same matrix (TP = 40, FP = 10, FN = 20, TN = 130): compute the false positive rate (2 decimals).', answer: 0.07, tolerance: 0.005, explain: 'FPR = FP/(TN+FP) = 10/140 ≈ 0.07 = 1 − specificity (130/140 ≈ 0.93).' },
      { type: 'num', q: '[Classif] Same matrix: compute the accuracy.', answer: 0.85, tolerance: 0.005, explain: 'acc = (TP+TN)/n = (40+130)/200 = 0.85; mce = 0.15.' },
      { type: 'mc', q: '[Classif] Tutorial 02: spam is positive, TP = 4, FP = 0, FN = 2, TN = 4. Which is TRUE?', options: ['precision = 2/3, recall = 1', 'precision = 1, recall = 2/3', 'accuracy = 0.6', 'F1 = 1'], answer: 1, explain: 'prec = 4/(4+0) = 1 (no valid mail flagged as spam); rec = 4/(4+2) = 2/3; acc = 0.8; F1 = 0.8.' },
      { type: 'num', q: '[Classif] Classes: 70 % orange, 20 % green, 10 % violet. What accuracy does always predicting the majority class achieve?', answer: 0.7, tolerance: 0.005, explain: 'Baseline accuracy = share of the majority class = 0.70 (MDA_03 "Baseline" slide). This is what classif.featureless achieves.' },
      { type: 'num', q: '[Classif] A 5-NN classifier: among the 5 nearest neighbours, 3 are class A and 2 are class B. What is p̂<sub>A</sub>(x)?', answer: 0.6, tolerance: 0.005, explain: 'p̂<sub>C<sub>g</sub></sub>(x) = 1/k Σ 1(f(x̃) = C<sub>g</sub>) = 3/5 = 0.6; the predicted label is A (majority).' },
      { type: 'mc', q: '[Classif] Lowering the classification threshold θ (predict positive if p̂ ≥ θ) generally…', options: ['lowers TPR and FPR', 'raises TPR and FPR', 'raises TPR, lowers FPR', 'leaves the confusion matrix unchanged'], answer: 1, explain: 'More observations are predicted positive → more TP and more FP (Tutorial 02 Ex. 2: θ = 0.3 gives TPR 1, FPR 4/6; θ = 0.8 gives TPR 2/6, FPR 0).', lens: { food: 'A nervous allergy checker who flags more plates catches more real allergens (TPR up) but also flags more safe plates (FPR up).', football: 'A QB who calls \'blitz\' on less evidence reads more real blitzes but also checks out of more good plays.', moto: 'An inspector who fails bikes on less evidence catches more unsafe bikes (TPR up) but also fails more safe ones (FPR up).' } },
      { type: 'multi', q: '[Classif] Select ALL true statements about ROC/AUC (MDA_03).', options: ['ROC curves are only available for binary classification', 'Each point is a (FPR, TPR) pair for one threshold', 'The diagonal corresponds to random assignment', 'If two ROC curves cross, the one with larger AUC is superior everywhere', 'The ideal point is the top-left corner'], answer: [0, 1, 2, 4], explain: 'Crossing curves: "none of them is superior to the other one". Large AUC = robust w.r.t. threshold choice.' },
      /* ---- Regression (4) ---- */
      { type: 'num', q: '[Regression] Residuals y − ŷ are 1, −2, 3, 0. Compute the MSE.', answer: 3.5, tolerance: 0.005, explain: 'MSE = (1 + 4 + 9 + 0)/4 = 14/4 = 3.5. RMSE = √3.5 ≈ 1.87; MAE = (1+2+3+0)/4 = 1.5.' },
      { type: 'num', q: '[Regression] SSRes = 20 and SSTot = 80. Compute R².', answer: 0.75, tolerance: 0.005, explain: 'R² = 1 − SSRes/SSTot = 1 − 20/80 = 0.75. (SSReg = 60 for OLS with intercept.)', lens: { food: 'SSTot = how far each dish\'s rating is from the average rating; SSRes = how far it is from your recipe\'s forecast.', football: 'SSTot = spread of yards around the league-average gain; SSRes = spread around your model\'s predicted gain.', moto: 'SSTot = spread of lap times around the average lap; SSRes = spread around your setup model\'s predicted lap.' } },
      { type: 'num', q: '[Regression] R² = 0.75 with n = 21 observations and p = 2 features. Compute the adjusted R² (2 decimals).', answer: 0.72, tolerance: 0.005, explain: 'R²adj = 1 − (1 − 0.75)·(21 − 1)/(21 − 2 − 1) = 1 − 0.25·20/18 = 1 − 0.28 ≈ 0.72.' },
      { type: 'mc', q: '[Regression] A model has R² = −0.2 on test data. Interpretation?', options: ['Impossible — R² is always in [0, 1]', 'The model is worse than always predicting the mean', 'The model explains 20 % of variance inversely', 'The target must be negative'], answer: 1, explain: 'MDA_03: "in extreme cases this metric can be negative → the model is worse than predicting the mean value" (SSRes > SSTot).' },
      /* ---- Trees (6) ---- */
      { type: 'num', q: '[Trees] A node contains 5 obs. of class A, 3 of class B and 2 of class C. Compute its Gini impurity.', answer: 0.62, tolerance: 0.005, explain: 'p = 0.5, 0.3, 0.2 → Gini = 1 − (0.25 + 0.09 + 0.04) = 0.62.', lens: { food: 'A bowl with 5 peas, 3 carrots, 2 corn: Gini = 1 − (0.5² + 0.3² + 0.2²).', football: 'A position group of 5 WR, 3 TE, 2 RB: how mixed is it? 1 − Σ share².', moto: 'A parts bin with 5 M8, 3 M6 and 2 M10 bolts: 1 − Σ share² tells how mixed it is.' } },
      { type: 'num', q: '[Trees] Parent: 6 positives, 4 negatives (Gini 0.48). Split → left: 4+/1−, right: 2+/3−. Compute the Gini impurity decrease.', answer: 0.08, tolerance: 0.005, explain: 'i(L) = 1 − 0.8² − 0.2² = 0.32; i(R) = 1 − 0.4² − 0.6² = 0.48; Δi = 0.48 − 5/10·0.32 − 5/10·0.48 = 0.48 − 0.16 − 0.24 = 0.08.' },
      { type: 'num', q: '[Trees] Entropy (log₂) of a binary node with class proportions 0.25 / 0.75 (2 decimals).', answer: 0.81, tolerance: 0.005, explain: '−(0.25·log₂0.25 + 0.75·log₂0.75) = −(0.25·(−2) + 0.75·(−0.42)) ≈ 0.5 + 0.31 = 0.81.' },
      { type: 'mc', q: '[Trees] MDA_04 fruit example (root Gini 0.48). Why is "size = small" chosen over "color = green"?', options: ['It has the smaller impurity decrease', 'It yields two pure children → impurity decrease 0.48 (vs ≈ 0.013)', 'Categorical features are always split last', 'Gini prefers the feature listed second'], answer: 1, explain: 'size = small: children {F,F} and {T,T,T} → Gini 0 each → Δi = 0.48. color = green: Δi = 0.48 − 2/5·0.5 − 3/5·0.44 ≈ 0.013. Largest decrease wins.' }, // 2dp exception: Δi ≈ 0.013 keeps 2 significant digits
      { type: 'multi', q: '[Trees] Select ALL disadvantages of decision trees named in MDA_04.', options: ['only axis-parallel splits', 'cannot handle categorical features', 'leaves predict the majority class / mean (extreme aggregation)', 'need feature scaling', 'prone to overfitting without stopping/pruning'], answer: [0, 2, 4], explain: 'Trees handle numeric, categorical and missing values and are invariant to monotone transformations — no scaling needed. Overfitting is handled by stopping criteria and pruning.' },
      { type: 'tf', q: '[Trees] Pruning lowers the training (apparent) error of a tree.', answer: false, explain: 'Pruning <b>increases</b> the apparent error on the training data but should generalise better to unseen data.' },
      /* ---- mlr3 (7) ---- */
      { type: 'mc', q: '[mlr3] What is wrong?<br><code>lrn.rpart$train(task)<br>lrn.rpart$predict_type = "prob"<br>pred = lrn.rpart$predict(task)</code>', options: ['Nothing — probabilities are returned', 'The learner must be re-trained after changing predict_type (slide: "changes to the learner require to re-train the model")', 'predict_type must be "probability"', '$predict needs newdata'], answer: 1, explain: 'MDA_05: set predict_type when constructing the learner or re-train after changing it.' },
      { type: 'mc', q: '[mlr3] <code>rr = resample(task, lrn("classif.rpart"), rsmp("cv", folds = 3))</code>. What do <code>rr$score()</code> and <code>rr$aggregate()</code> return?', options: ['both a single number', 'a data.table with one row per fold / the aggregated (mean) performance', 'the trained models / their predictions', 'a BenchmarkResult / a Task'], answer: 1, explain: 'MDA_06: score() lists classif.ce per iteration (0.28, 0.27, 0.32), aggregate() their mean.' },
      { type: 'mc', q: '[mlr3] <code>pred$score(msr("classif.auc"))</code> returns NaN / errors for an rpart learner with default settings on a two-class task. Why?', options: ['AUC is only for regression', 'AUC needs predict_type = "prob" (probabilities), default is "response"', 'rpart cannot do binary classification', 'msr() needs msrs()'], answer: 1, explain: 'mlr_measures table: classif.auc has predict_type prob and task property twoclass.' },
      { type: 'num', q: '[mlr3] benchmark_grid with 2 tasks, 3 learners and rsmp("bootstrap", repeats = 50). How many resampling iterations (rows) does the BenchmarkResult have?', answer: 300, tolerance: 0, explain: '2 · 3 = 6 resample runs × 50 iterations = 300 rows ("BenchmarkResult of 300 rows with 6 resampling runs", MDA_06).' },
      { type: 'mc', q: '[mlr3] <code>lrn.knn$param_set$values = list(k = 5)</code> — side effect?', options: ['Only k changes', 'All previously set hyperparameter values are overwritten by the new list', 'It creates a second learner', 'It starts tuning k'], answer: 1, explain: 'Cheat sheet: assigning a named list to $values overwrites all previously set parameters; use <code>$values$k = 5</code> to update a single one.' },
      { type: 'mc', q: '[mlr3] kknn fails on tsk("penguins"). The Tutorial 07 fix:', options: ['use rsmp("loo")', 'po("imputemedian") %>>% po("imputemode") %>>% lrn("classif.kknn"), then as_learner()', 'set k = 1', 'msr("classif.bacc")'], answer: 1, explain: 'penguins has NAs; numeric → median imputation, factors → mode imputation; wrap the Graph as GraphLearner. SVM additionally needs po("encode").' },
      { type: 'tf', q: '[mlr3] <code>rsmp("holdout", ratio = 4/5)</code> immediately assigns the observations to training and test sets.', answer: false, explain: 'rsmp() only describes the strategy ("Instantiated: FALSE"); <code>$instantiate(task)</code> creates the concrete split.' },
      /* ---- Resampling (7) ---- */
      { type: 'num', q: '[Resampling] Bootstrap with n = 10: probability that a given observation appears at least once in the training sample (2 decimals).', answer: 0.65, tolerance: 0.005, explain: '1 − (1 − 1/10)¹⁰ = 1 − 0.9¹⁰ = 1 − 0.35 ≈ 0.65 (→ 0.63 as n → ∞).', lens: { food: 'Ladle n spoonfuls from a pot of n with replacement — chance a given piece is ladled at least once.', football: 'Draw n scrimmage opponents with repeats from n teams — chance a given team is faced at least once.', moto: 'Pick n parts from a bin of n with replacement — chance a given part is picked at least once.' } },
      { type: 'num', q: '[Resampling] Bootstrap with n = 5: probability that a given observation is out-of-bag (never drawn) (2 decimals).', answer: 0.33, tolerance: 0.005, explain: '(1 − 1/5)⁵ = 0.8⁵ ≈ 0.33.' },
      { type: 'num', q: '[Resampling] n = 100, 10-fold CV with 10 repetitions: how many times is each observation used for training in total?', answer: 90, tolerance: 0, explain: 'Per repetition 9 of 10 folds contain it in training → 9 × 10 = 90; tested 10 times; training sets of 90 obs. (Tutorial 05&06).' },
      { type: 'mc', q: '[Resampling] Which strategy is deterministic for a given data set?', options: ['holdout', 'bootstrap', 'leave-one-out CV', 'subsampling'], answer: 2, explain: 'LOO: every observation is its own block — no randomness, but n fits.' },
      { type: 'multi', q: '[Resampling] Small data set. Which choices do the slides advise AGAINST?', options: ['holdout', 'CV with few folds', 'subsampling with a small ratio', 'repeated CV'], answer: [0, 1, 2], explain: 'MDA_06 best practices: small data → don\'t use holdout, CV with few folds or subsampling with small ratio.' },
      { type: 'mc', q: '[Resampling] Why can the bootstrap be problematic for kNN?', options: ['kNN needs factors', 'In-bag samples contain duplicates; some learners are incapable of dealing with duplicates / overemphasise them', 'bootstrap never tests', 'kNN cannot be resampled'], answer: 1, explain: 'MDA_06 remarks on bootstrap: duplicates; OOB estimate can be too pessimistic.' },
      { type: 'tf', q: '[Resampling] After 5-fold CV you should deploy the fold model with the lowest test error.', answer: false, explain: 'Resampling only estimates the generalisation error; train one final model on the complete data set ("Training vs. Resampling" slide).', lens: { food: 'The tasting batches were only for judging; the signature dish is cooked fresh with all ingredients.', football: 'Scrimmage game plans were for grading; the season playbook is built from all the film.', moto: 'Test-ride bikes were only for judging the method; the race bike is set up once with every log you have.' } },
      /* ---- EA (6) ---- */
      { type: 'num', q: '[EA] Fitness values of a population (maximisation): 3, 0, 2, 3. Fitness-proportional selection probability of the first individual?', answer: 0.38, tolerance: 0.005, explain: 'P = f(x)/Σf = 3/8 ≈ 0.38 (Tutorial 05&06 Ex. 3).' },
      { type: 'mc', q: '[EA] Intermediate recombination of parents p₁ = (1, 4) and p₂ = (3, 2) gives…', options: ['(1, 2)', '(2, 3)', '(4, 6)', '(3, 4)'], answer: 1, explain: 'x = 1/ρ Σ p<sub>i</sub> = ((1+3)/2, (4+2)/2) = (2, 3).' },
      { type: 'mc', q: '[EA] 1-point crossover after bit 3 of 101100 and 111111 yields…', options: ['101111 and 111100', '101100 and 111111', '111100 and 101100', '100111 and 111000'], answer: 0, explain: 'Offspring 1 = first 3 bits of parent 1 + last 3 of parent 2 = 101|111; offspring 2 = 111|100.' },
      { type: 'mc', q: '[EA] Which selection scheme enables elitism?', options: ['(μ, λ)', '(μ + λ)', 'fitness-proportional parent selection', 'tournament selection'], answer: 1, explain: 'MDA_07 wrap-up: "elitism is only possible for (μ+λ)-strategies" — best individuals of parents ∪ offspring survive.', lens: { food: '(μ+λ): the best old recipes can stay on the menu next to new ones.', football: '(μ+λ): veterans and rookies compete for the same depth-chart spots, so the best veteran can never be cut by a worse rookie.', moto: '(μ+λ): last season\'s best bike stays in the team unless a prototype beats it.' } },
      { type: 'multi', q: '[EA] Select ALL prerequisites for mutation operators (MDA_07).', options: ['reachability', 'lack of drift', 'scalability', 'determinism', 'elitism'], answer: [0, 1, 2], explain: 'Every point reachable, all directions equally likely, adjustable strength.' },
      { type: 'tf', q: '[EA] Because EAs are stochastic, assessing an EA\'s performance requires multiple runs.', answer: true, explain: 'MDA_07 "Intrinsic stochastic nature": results depend on the starting point / initial population (e.g., 1 000 CMA-ES runs on Rastrigin).' },
      /* ---- HPO (11) ---- */
      { type: 'num', q: '[HPO] tnr("grid_search", resolution = 15) on cp ∈ [0.001, 0.5] (p_dbl) and minsplit ∈ {1,…,10} (p_int), terminator 250 evals. How many evaluations are performed?', answer: 150, tolerance: 0, explain: 'cp gets 15 values, minsplit only has 10 distinct integers → 15 · 10 = 150 < 250 (MDA_08: "Finished optimizing after 150 evaluation(s)").' }, // 2dp exception: cp lower bound 0.001 is an R/mlr3 hyperparameter value
      { type: 'num', q: '[HPO] Grid search with resolution 7 on two numeric parameters (cp, minsplit ∈ 1..10). Number of configurations?', answer: 49, tolerance: 0, explain: '7 · 7 = 49 (minsplit has 10 ≥ 7 integers) — matches "Finished optimizing after 49 evaluation(s)".' },
      { type: 'num', q: '[HPO] Nested resampling: outer 5-fold CV, AutoTuner with inner 3-fold CV and trm("evals", n_evals = 50). How many models are fitted in total (incl. the refit of the best config per outer fold)?', answer: 755, tolerance: 0, explain: 'Per outer fold: 50 configs × 3 inner fits = 150, plus 1 refit on the whole outer training set = 151; × 5 outer folds = 755.', lens: { food: 'Each outer critic round: 50 test batches × 3 tastings, plus one final cook with the winning setting.', football: 'Each outer game: 50 call sheets × 3 practice scrimmages, plus one final install of the winning plan.', moto: 'Each race day: 50 maps × 3 dyno runs, plus one final setup with the winning map.' } },
      { type: 'num', q: '[HPO] Successive Halving with η = 3 and R = 27 (minimum budget 1). Total budget used?', answer: 108, tolerance: 0, explain: '(⌊log₃ 27⌋ + 1) · R = (3 + 1) · 27 = 108. Check: 27 configs × 1 + 9 × 3 + 3 × 9 + 1 × 27 = 27 + 27 + 27 + 27.', lens: { food: 'Taste 27 sauces for 1 minute, keep the best third for 3 minutes, and so on — each round costs about the same total time.', football: 'Rookie camp: 27 invitees get 1 rep, the top third get 3 reps … each round costs the same practice time.', moto: 'Qualifying: 27 setups get 1 lap, the fastest third get 3 laps … each knock-out round uses about the same track time.' } },
      { type: 'num', q: '[HPO] Hyperband with η = 2 and R = 8. Total budget?', answer: 128, tolerance: 0, explain: '(⌊log₂ 8⌋ + 1)² · 8 = 4² · 8 = 128 — four brackets of 32 each (slide table: (1,8),(2,4),(4,2),(8,1) | (2,6),(4,3),(8,1) | (4,4),(8,2) | (8,4)).' },
      { type: 'mc', q: '[HPO] What is wrong with this evaluation?<br><code>tnr("random_search")$optimize(instance)  # instance uses rsmp.cv on task<br>lrn.tuned$param_set$values = instance$result_learner_param_vals<br>benchmark(benchmark_grid(task, lrn.tuned, rsmp.cv))</code>', options: ['random_search needs a resolution', 'Tuning and evaluation used the same data/splits → optimistically biased estimate; use an AutoTuner inside resampling (nested)', 'result_learner_param_vals does not exist', 'benchmark needs ≥ 2 learners'], answer: 1, explain: 'MDA_08: "the tuned model will likely be too optimistic … as we used the same data for tuning and testing" (0.28 tuned vs 0.30 AutoTuner).', lens: { food: 'Picking the best of many test batches using the same tasters, then quoting those tasters\' score, flatters the recipe.', football: 'Grading the call sheet on the same scrimmages used to pick it flatters the plan.', moto: 'Reporting the dyno number of the map you picked on that same dyno flatters the setup — the race on a new track tells the truth.' } },
      { type: 'mc', q: '[HPO] <code>C = p_dbl(lower = -1, upper = 1, trafo = function(x) 10^x)</code>, grid resolution 3. Which C values are evaluated?', options: ['−1, 0, 1', '0.1, 1, 10', '0.1, 5.05, 10', '1, 10, 100'], answer: 1, explain: 'The design grid is −1, 0, 1 on the search scale; after trafo 10^x the learner sees 0.1, 1, 10 (log scale).' },
      { type: 'mc', q: '[HPO] <code>degree = p_int(1, 3, depends = (kernel == "polydot"))</code> with kernel ∈ {polydot, rbfdot}. In the grid, rbfdot rows have degree…', options: ['1', '3', 'NA', 'a random value'], answer: 2, explain: 'Inactive dependent parameters are set to NA (MDA_08: 12-row design with degree NA for rbfdot).' },
      { type: 'multi', q: '[HPO] Select ALL correct statements about Bayesian optimisation (MDA_09).', options: ['It builds a surrogate model with an uncertainty estimate', 'It optimises an acquisition function such as EI to propose the next configuration', 'It is designed for very cheap evaluations with millions of samples', 'Classical BO uses a Gaussian process surrogate', 'SMAC replaces the GP with a random forest'], answer: [0, 1, 3, 4], explain: 'BO targets expensive evaluations (hours to weeks) where only few evaluations are affordable.' },
      { type: 'mc', q: '[HPO] Per the MDA_09 recommendations: all hyperparameters real-valued, evaluations cheap (hundreds+ affordable), no fidelity parameter. Choose…', options: ['BO with Gaussian processes', 'CMA-ES', 'SMAC', 'grid search'], answer: 1, explain: 'Multi-fidelity → BOHB; else real-valued: expensive → BO with GP, cheap → CMA-ES; complex/conditional → SMAC/TPE.' },
      { type: 'mc', q: '[HPO] irace — which statement is correct?', options: ['It discards the worst half at fixed budget points like SH', 'It uses rank-based (Friedman) statistical tests to stop significantly worse configurations and needs a notion of problem instance (in HPO: a resampling fold)', 'Its race budget is known in advance like Hyperband brackets', 'It requires a Gaussian process'], answer: 1, explain: 'MDA_09: racing + EDA sampling; budget of one race not known in advance.' },
      { type: 'tf', q: '[HPO] Simulated annealing (tnr("gensa")) in mlr3tuning can directly tune a p_int parameter like minsplit.', answer: false, explain: 'The mlr3tuning implementation requires numeric parameters — use p_dbl with trafo = function(x) as.integer(round(x)).' },
      { type: 'order', q: '[HPO] Order the steps of one Bayesian-optimisation iteration.', items: ['fit the surrogate model on all evaluated configurations', 'optimise the acquisition function (e.g. EI) on the surrogate', 'evaluate the proposed configuration on the true (expensive) objective', 'add the result to the archive and repeat until the budget is depleted'], explain: 'MDA_09: surrogate → acquisition → evaluate → repeat.' },
      { type: 'order', q: '[HPO] Order the mlr3 steps for tuning with a tuning instance (MDA_08).', items: ['define the search space with ps(...) / to_tune()', 'define the terminator with trm(...)', 'construct the tuning instance with ti(task, learner, resampling, measure, search_space, terminator)', 'choose a tuner with tnr(...) and call $optimize(instance)', 'read instance$result_learner_param_vals and instance$result_y'], explain: 'Search space + terminator → instance → tuner$optimize → results.' },
      /* ---- v7 visual questions: R code, figures, slide recreations ---- */
      { type: 'mc', q: '[R] What does the last line return?', code: 'library(dplyr)\nplays <- data.frame(\n  team = c("KC", "BUF", "KC", "PHI", "BUF"),\n  yds  = c(12, 5, NA, 8, 9)\n)\nplays %>% group_by(team) %>% summarise(avg = mean(yds))', options: ['5 rows, one per play, with a new column avg', '3 rows: BUF 7, KC NA, PHI 8', '3 rows: BUF 7, KC 12, PHI 8', 'An error, because yds contains NA'], answer: 1, explain: '<code>summarise()</code> collapses each group to one row: 3 teams, sorted alphabetically. <code>mean()</code> returns NA as soon as one value is NA, so KC gets NA. <code>mean(yds, na.rm = TRUE)</code> would give KC 12. BUF = (5 + 9)/2 = 7. No error is thrown.', lens: { food: 'Average tasting score per cook: one missing score card makes that cook\'s average unknown until you tell R to skip it (na.rm = TRUE).', football: 'Yards per team: one KC play with no recorded yardage makes the KC average NA until you drop it with na.rm = TRUE.', moto: 'Average lap time per rider: one lap with a dead timer (NA) makes that rider\'s average NA unless na.rm = TRUE.' } },
      { type: 'mc', q: '[mlr3] Which line stops with an error?', code: 'task = tsk("penguins")                                # line 1 (344 rows)\nlearner = lrn("classif.rpart", predict_type = "prob")  # line 2\nids = sample(task$nrow, 250)                          # line 3\npred = learner$predict(task, row_ids = setdiff(seq_len(task$nrow), ids))  # line 4\nlearner$train(task, row_ids = ids)                    # line 5\npred$score(msr("classif.acc"))                        # line 6', options: ['line 2: rpart cannot return probabilities', 'line 3: sample() needs a vector, not a single number', 'line 4: the learner has not been trained yet', 'line 6: classif.acc needs predict_type = "prob"'], answer: 2, explain: 'Order matters: <code>$predict()</code> needs the fitted model in <code>learner$model</code>, so line 4 errors because the learner is not trained yet. Swap lines 4 and 5. rpart supports "prob", <code>sample(344, 250)</code> draws 250 row ids from 1…344, and classif.acc only needs response predictions.' },
      { type: 'num', q: '[Resampling] Suppose <code>rr$score()</code> for 4-fold CV on sonar prints the output below (illustrative: no seed is set, so a real run gives other folds). What does <code>rr$aggregate()</code> return? (2 decimals)', code: 'rr = resample(tsk("sonar"), lrn("classif.rpart"), rsmp("cv", folds = 4))\nrr$score(msr("classif.ce"))', output: '   task_id    learner_id resampling_id iteration classif.ce\n    <char>        <char>        <char>     <int>      <num>\n1:   sonar classif.rpart            cv         1  0.2500000\n2:   sonar classif.rpart            cv         2  0.3076923\n3:   sonar classif.rpart            cv         3  0.1923077\n4:   sonar classif.rpart            cv         4  0.2884615\nHidden columns: task, learner, resampling, prediction_test', answer: 0.26, tolerance: 0.005, explain: '<code>$aggregate()</code> averages the per-fold scores: (0.25 + 0.31 + 0.19 + 0.29)/4 = 1.04/4 ≈ 0.26. Each fold has 52 of the 208 rows, so this is also 54/208. <code>$score()</code> gives one row per iteration; <code>$aggregate()</code> gives one number per measure.' },
      { type: 'num', q: '[Resampling] What does the last line print?', code: 'task = tsk("iris")                 # 150 observations\nr = rsmp("holdout", ratio = 0.8)\nr$is_instantiated\nr$instantiate(task)\nr$iters\nlength(r$test_set(1))', answer: 30, tolerance: 0, explain: 'Holdout puts ratio = 0.8 of the 150 rows into training (120) and the rest into the test set: 150 − 120 = 30. <code>r$iters</code> is 1 because there is a single split. <code>r$is_instantiated</code> is FALSE before <code>$instantiate()</code>, because <code>rsmp()</code> only describes the strategy.' },
      { type: 'num', q: '[HPO] How many times is an rpart model trained during <code>$optimize()</code>?', code: 'search_space = ps(\n  cp       = p_dbl(lower = 0.001, upper = 0.1),\n  minsplit = p_int(lower = 2, upper = 4)\n)\ninstance = ti(\n  task = tsk("sonar"), learner = lrn("classif.rpart"),\n  resampling = rsmp("cv", folds = 3), measure = msr("classif.ce"),\n  search_space = search_space, terminator = trm("evals", n_evals = 100)\n)\ntnr("grid_search", resolution = 5)$optimize(instance)', answer: 45, tolerance: 0, explain: 'Grid: cp gets 5 values, but minsplit has only 3 distinct integers (2, 3, 4), so the grid has 5 · 3 = 15 configurations. That is below 100, so the terminator never stops the search. Each configuration is evaluated with 3-fold CV: 15 · 3 = 45 fits. A tuning instance does not refit a final model; an AutoTuner would add that refit.', lens: { food: '15 oven settings × 3 blind tastings each = 45 test batches.', football: '15 call sheets, each graded in 3 scrimmages = 45 scrimmages.', moto: '15 fuel maps × 3 dyno runs each = 45 runs.' } },
      { type: 'mc', q: '[HPO] Which call lists the cp value selected in each of the 5 outer iterations?', code: 'at = auto_tuner(\n  tuner = tnr("random_search"),\n  learner = lrn("classif.rpart", cp = to_tune(0.001, 0.1)),\n  resampling = rsmp("cv", folds = 3),\n  measure = msr("classif.ce"),\n  terminator = trm("evals", n_evals = 20)\n)\nrr = resample(tsk("sonar"), at, rsmp("cv", folds = 5), store_models = TRUE)', options: ['rr$aggregate()', 'at$tuning_result', 'rr$score()', 'extract_inner_tuning_results(rr)'], answer: 3, explain: '<code>extract_inner_tuning_results(rr)</code> returns one row per outer iteration with the chosen cp and its inner CV estimate. It needs <code>store_models = TRUE</code> (MDA_08). <code>rr$score()</code> and <code>rr$aggregate()</code> report the outer test performance only. <code>at$tuning_result</code> stays empty because <code>resample()</code> trains clones of <code>at</code>, not <code>at</code> itself.' },
      { type: 'num', q: '[Classif] The ROC curve of a scorer is the step curve through the marked points. Compute its AUC (2 decimals).', figure: qfigROC, figureCaption: 'Each dot is one threshold. Dashed line: random classifier.', answer: 0.81, tolerance: 0.005, explain: 'Add up the rectangles under the steps. FPR 0–0.25 at TPR 0.5 gives 1/8; FPR 0.25–0.5 at TPR 0.75 gives 3/16; FPR 0.5–1 at TPR 1 gives 1/2. AUC = 2/16 + 3/16 + 8/16 = 13/16 ≈ 0.81, well above the 0.5 of the diagonal. As a check, with 4 positives and 4 negatives this is the share of the 16 (positive, negative) pairs ranked correctly: 13/16.', lens: { food: 'Each step is one strictness setting of the allergy checker. AUC = how often a truly allergenic plate scores higher than a safe one.', football: 'Each step is one blitz-read threshold. AUC = how often a real blitz gets a higher read score than a fake one.', moto: 'Each step is one inspection strictness. AUC = how often an unsafe bike scores riskier than a safe one.' } },
      { type: 'num', q: '[Classif] Rows = predicted, columns = true; the first class is the positive one. Compute the specificity (TNR, 2 decimals).', figure: qfigCM, figureCaption: 'Confusion matrix in the slide layout.', answer: 0.91, tolerance: 0.005, explain: 'TNR = TN/(TN + FP) = 64/(64 + 6) = 64/70 ≈ 0.91. TN and FP both sit in the right-hand column (truly negative). For comparison, TPR = 18/(18 + 12) = 0.6 and precision = 18/(18 + 6) = 0.75.' },
      { type: 'mc', q: '[Trees] What does this tree predict for a new observation with x₁ = 2.5 and x₂ = 7.1?', figure: qfigTree, figureCaption: 'A fitted classification tree; leaves show the training counts per class.', options: ['○, with p̂(●) = 0.25', '●, with p̂(●) = 0.91', '○, with p̂(●) = 0.15', '●, because the root holds more ● overall'], answer: 0, explain: 'x₁ = 2.5 < 4, so go left (yes). x₂ = 7.1 is not < 6, so go right (no), into leaf 2 with 3 ● and 9 ○. A leaf predicts its majority class (○) with class share p̂(●) = 3/12 = 0.25. The value 0.91 = 20/22 belongs to leaf 1 and 0.15 = 4/26 to leaf 3. The root holds 27 ● and 33 ○, but only the leaf you land in matters.', lens: { food: 'Follow the recipe card\'s yes/no questions down to one shelf, then serve what most dishes on that shelf were.', football: 'Follow the scouting flowchart (yes/no reads) to one bucket of past players, then predict what most of them became.', moto: 'Follow the diagnostic flowchart to one bin of past bikes, then predict the majority verdict of that bin.' } },
      { type: 'mc', q: '[Resampling] Which mlr3 call produces this resampling design? Each observation is in a test set exactly once in iterations 1–3 and exactly once in iterations 4–6.', figure: qfigCV, figureCaption: '12 observations, 6 resampling iterations.', options: ['rsmp("cv", folds = 6)', 'rsmp("bootstrap", repeats = 6)', 'rsmp("subsampling", repeats = 6, ratio = 2/3)', 'rsmp("repeated_cv", repeats = 2, folds = 3)'], answer: 3, explain: 'Test sets of 4 = 12/3 mean 3 folds. The partition is drawn again with a new shuffle in iterations 4–6, so there are 2 repetitions: 2 · 3 = 6 iterations. 6-fold CV would have test sets of 2 and test each observation only once. The bootstrap draws with replacement, so its out-of-bag test sets vary in size. Subsampling draws each split independently, so it cannot guarantee a partition.', lens: { food: 'Twice over, the tasting panel splits the 12 dishes into 3 tables; every dish gets judged once per round.', football: 'Two preseasons; each time the 12 prospects are split into 3 scrimmage groups and every one is graded once.', moto: 'Two test weekends; each splits the 12 bikes into 3 sessions and every bike is timed once per weekend.' } },
      { type: 'mc', q: '[EA] Which recombination operator from MDA_07 can produce exactly these two offspring from parents 1 and 2?', figure: qfigXover, figureCaption: 'Bitstring parents (top) and their two offspring (bottom).', options: ['1-point crossover', '2-point crossover', 'uniform crossover', 'intermediate recombination'], answer: 2, explain: 'Parent 2 is the complement of parent 1, so every offspring bit shows which parent it came from. Offspring 1 takes its bits from P1, P2, P1, P1, P2, P1, P2, P2: the origin switches 5 times, which needs more than 1 or 2 cut points. Uniform crossover picks the parent at random for each bit, and the second offspring is the complement of the first, as on the MDA_07 crossover slide. Intermediate recombination averages real-valued vectors, so it does not apply to bitstrings.', lens: { food: 'Two recipes written as 8 yes/no choices; each new dish takes every single choice from a randomly picked parent recipe.', football: 'Two playbooks as 8 yes/no calls; the rookie playbook copies each call from a randomly chosen veteran playbook, not one contiguous block.', moto: 'Two setups as 8 on/off options; the new build takes each option from a randomly chosen parent bike.' } },
      { type: 'multi', q: '[HPO] Bayesian optimisation (minimisation). The line is the GP surrogate mean, the band is ±2σ, dots are evaluated configurations and A, B, C are candidates. Select ALL true statements.', figure: qfigBO, figureCaption: 'Gaussian-process surrogate after 5 evaluations. The dashed line marks the best value found so far.', options: ['At evaluated configurations the band pinches to the dots: the surrogate is (almost) certain there.', 'Among A, B and C, the surrogate mean is lowest at A.', 'B has the largest uncertainty of the three candidates.', 'EI(C) = 0, because the surrogate mean at C lies above f_min.', 'Minimising the surrogate mean (pure exploitation) would choose A over B and C.'], answer: [0, 1, 4], explain: 'A noise-free GP passes through the data, so σ ≈ 0 at the dots. μ(A) ≈ 0.36 < μ(B) ≈ 0.52 < μ(C) ≈ 0.56, so pure exploitation picks A. σ is largest at C (≈ 0.16, far from any dot), not at B (≈ 0.08). EI(x) = E[max(f_min − f̂(x), 0)] is positive wherever σ > 0, because part of the predictive distribution lies below f_min. That is how EI balances exploitation (low mean) against exploration (high σ).', lens: { food: 'Dots = oven settings already tasted. A = next to the best batch (safe bet); C = an untried region where the critic could be surprised either way.', football: 'Dots = game plans already tested. A = a small tweak of the best plan; C = an untested scheme with a wide range of outcomes.', moto: 'Dots = fuel maps already run on the dyno. A = a tweak of the best map; C = an unexplored map with big uncertainty.' } },
      { type: 'num', q: '[Classif] Exam task on the recreated tutorial table: use threshold θ = 0.6 (predict "late" if prob ≥ θ; late is the positive class). Compute the F1 score (2 decimals).', slide: { ref: 'Tutorial 02, Ex. 2', title: 'Late flights: true class and predicted probability', html: '<p>Binary classifier: will a flight arrive <b>late</b>? (actual = 1 is the positive class)</p><table><tr><th>flight</th><th>actual</th><th>prob</th><th>flight</th><th>actual</th><th>prob</th></tr><tr><td>1</td><td>1</td><td>0.92</td><td>7</td><td>1</td><td>0.80</td></tr><tr><td>2</td><td>0</td><td>0.45</td><td>8</td><td>0</td><td>0.42</td></tr><tr><td>3</td><td>1</td><td>0.78</td><td>9</td><td>1</td><td>0.55</td></tr><tr><td>4</td><td>1</td><td>0.68</td><td>10</td><td>0</td><td>0.28</td></tr><tr><td>5</td><td>0</td><td>0.57</td><td>11</td><td>1</td><td>0.68</td></tr><tr><td>6</td><td>0</td><td>0.55</td><td>12</td><td>0</td><td>0.08</td></tr></table><div class="formula" data-tex="\\hat y = 1 \\iff \\mathrm{prob} \\ge \\theta">ŷ = 1 if prob ≥ θ</div>' }, answer: 0.91, tolerance: 0.005, explain: 'At θ = 0.6, flights 1, 3, 4, 7 and 11 are predicted late, and all of them are truly late: TP = 5, FP = 0. Flight 9 (late, prob 0.55) is missed: FN = 1, and TN = 6. F1 = 2·5/(2·5 + 0 + 1) = 10/11 ≈ 0.91 (precision 1, recall 5/6 ≈ 0.83). This is the tutorial\'s ROC point FPR 0, TPR 5/6.', lens: { food: 'Raising the bar to 0.6 means the kitchen only flags dishes it is fairly sure are late. No false alarms, but one late order slips through.', football: 'A stricter 0.6 read: every flagged blitz is real, but one real blitz goes unread.', moto: 'A stricter 0.6 inspection: every failed bike really is faulty, but one faulty bike passes.' } },
      { type: 'multi', q: '[mlr3] Exam task on the recreated slide: select ALL conclusions the table supports.', slide: { ref: 'MDA_06 p. 36', title: 'Aggregating the Benchmark Results', html: '<p><code>&gt; bmr$aggregate()</code> (bootstrap, 50 iterations per row; values rounded)</p><table><tr><th>nr</th><th>task_id</th><th>learner_id</th><th>iters</th><th>classif.ce</th></tr><tr><td>1</td><td>vehicle</td><td>classif.rpart</td><td>50</td><td>0.33</td></tr><tr><td>2</td><td>vehicle</td><td>classif.ranger</td><td>50</td><td>0.25</td></tr><tr><td>3</td><td>vehicle</td><td>classif.kknn</td><td>50</td><td>0.30</td></tr><tr><td>4</td><td>sonar</td><td>classif.rpart</td><td>50</td><td>0.29</td></tr><tr><td>5</td><td>sonar</td><td>classif.ranger</td><td>50</td><td>0.20</td></tr><tr><td>6</td><td>sonar</td><td>classif.kknn</td><td>50</td><td>0.15</td></tr></table>' }, options: ['On vehicle, classif.ranger has the lowest mean classification error.', 'On sonar, classif.kknn reaches a mean accuracy of about 0.85.', 'classif.rpart is the best learner on at least one task.', 'Each classif.ce value is the mean over 50 bootstrap iterations.', 'ranger beats kknn on both tasks.'], answer: [0, 1, 3], explain: 'The lowest ce wins per task: ranger on vehicle (0.25), kknn on sonar (0.15), so accuracy = 1 − 0.15 = 0.85. rpart is worst on both tasks. Each row aggregates 50 bootstrap iterations: 6 rows × 50 = 300 iterations in total. The best learner differs by task, so ranger does not win everywhere. Also check the spread with <code>autoplot(bmr)</code> before calling a winner.' },
      { type: 'tf', q: '[HPO] Exam task on the recreated slide: the mean of the classif.ce column (≈ 0.30) is the nested-resampling estimate of the AutoTuner\'s generalisation error.', slide: { ref: 'MDA_08 p. 35', title: 'Extracting the Inner Tuning Results', html: '<p><code>rr = resample(task, auto.rpart, rsmp.cv, store_models = TRUE)</code>: outer 5-fold CV; the AutoTuner tunes cp and minsplit with an inner 3-fold CV.</p><p><code>&gt; extract_inner_tuning_results(rr)</code> (values rounded)</p><table><tr><th>iteration</th><th>cp</th><th>minsplit</th><th>classif.ce</th></tr><tr><td>1</td><td>0.001</td><td>4</td><td>0.31</td></tr><tr><td>2</td><td>0.001</td><td>4</td><td>0.29</td></tr><tr><td>3</td><td>0.001</td><td>10</td><td>0.32</td></tr><tr><td>4</td><td>0.001</td><td>4</td><td>0.31</td></tr><tr><td>5</td><td>0.001</td><td>6</td><td>0.29</td></tr></table>' }, answer: false, explain: 'These are the <b>inner</b> 3-fold CV estimates of the winning configuration in each outer iteration, i.e. the values tuning minimised. They are optimistically biased. The honest estimate is <code>rr$aggregate()</code>, computed on the 5 outer test folds that tuning never saw. The slide uses this table for stability instead: cp = 0.001 is chosen every time, while minsplit varies (4, 4, 10, 4, 6), so its ideal value stays unclear.', lens: { food: 'These are the scores of each round\'s winning recipe from its own test tastings. Only the outside critic\'s scores (outer folds) are an honest review.', football: 'These are practice grades of the plan each staff picked. Only the Sunday games (outer folds) show how good the plans really are.', moto: 'These are the dyno numbers of the map each crew picked. Only the race on an unseen track (outer folds) is the honest lap time.' } } // 2dp exception: cp = 0.001 is an R/mlr3 hyperparameter value
    ],

    glossary: [
      { term: 'Supervised learning', def: 'Learning a mapping f: X<sup>p</sup> → Y from data where the target Y is observed.' },
      { term: 'Task', def: 'Object defining what to model: data + target (+ positive class). mlr3: tsk(), TaskClassif$new(), as_task_regr().' },
      { term: 'Learner', def: 'Data-independent description of an ML algorithm with its hyperparameters; lrn().' },
      { term: 'Model', def: 'A learner trained on data; contains learned parameters ($model).' },
      { term: 'Hyperparameter', def: 'Setting that influences the learning process, set before training (k, cp, minsplit, cost); optimised by HPO.' },
      { term: 'Loss function', def: 'L(y, ŷ): deviation between true and predicted target (e.g. squared error).' },
      { term: 'Empirical risk', def: '1/n Σ L(y<sub>i</sub>, ŷ<sub>i</sub>): average loss on the training data; minimised during training.' },
      { term: 'Confusion matrix', def: '2×2 (or G×G) frequency table of predicted vs true classes: TP, FP, FN, TN.' },
      { term: 'Precision', def: 'TP/(TP+FP): share of positive predictions that are correct (PPV).' },
      { term: 'Recall / TPR / sensitivity', def: 'TP/(TP+FN): share of true positives detected.' },
      { term: 'Specificity / TNR', def: 'TN/(TN+FP); FPR = 1 − TNR.' },
      { term: 'ROC curve / AUC', def: 'Curve of (FPR, TPR) over thresholds; AUC = area under it, 0.5 = random.' },
      { term: 'R²', def: '1 − SSRes/SSTot: share of variance explained; adjusted version penalises the number of features.' },
      { term: 'Gini impurity', def: '1 − Σ p̂<sub>k</sub>² — CART split criterion; 0 for a pure node.' },
      { term: 'Entropy', def: '−Σ p̂<sub>k</sub> log₂ p̂<sub>k</sub> — C4.5 split criterion.' },
      { term: 'Pruning', def: 'Cutting weak branches of a fully grown tree to reduce overfitting.' },
      { term: 'Overfitting', def: 'Model adapts to training data incl. noise; low training error, poor generalisation.' },
      { term: 'Apparent (resubstitution) error', def: 'Error measured on the data used for training; too optimistic.' },
      { term: 'Generalisation error', def: 'Expected error on new, unseen data; estimated by resampling.' },
      { term: 'Resampling', def: 'Repeated splitting into disjoint training/test sets to estimate the generalisation error (holdout, CV, LOO, bootstrap, subsampling).' },
      { term: 'Out-of-bag (OOB)', def: 'Observations not drawn into a bootstrap sample (≈ 36.8 %); used as test set.' },
      { term: 'Benchmark', def: 'Comparing several learners on one or more tasks with identical resampling; benchmark_grid() + benchmark().' },
      { term: 'Featureless learner', def: 'Baseline ignoring features: majority class / mean.' },
      { term: 'Black-box optimisation', def: 'Optimising f without knowledge of its structure/gradient, only via evaluations.' },
      { term: 'Evolutionary algorithm', def: 'Stochastic, population-based meta-heuristic: selection, recombination, mutation over generations.' },
      { term: 'Elitism', def: 'The best individual always survives; only possible with (μ+λ)-selection.' },
      { term: 'CMA-ES', def: 'Evolution strategy adapting the covariance matrix of its Gaussian mutation; strong on continuous problems.' },
      { term: 'Search space', def: 'Set of tunable hyperparameters with ranges/levels, trafos and dependencies: ps(p_dbl, p_int, p_fct, p_lgl, p_uty).' },
      { term: 'Terminator', def: 'Stopping criterion for tuning: trm("evals"), "run_time", "perf_reached", "stagnation", …' },
      { term: 'Nested resampling', def: 'Inner resampling selects hyperparameters inside each outer training set; outer resampling estimates performance.' },
      { term: 'AutoTuner', def: 'Learner wrapper that tunes itself with inner resampling whenever trained.' },
      { term: 'Bayesian optimisation', def: 'Sequential model-based optimisation: surrogate (GP / RF) + acquisition function (EI).' },
      { term: 'Multi-fidelity optimisation', def: 'Evaluating configurations on cheaper budgets (fewer epochs, trees, data) to discard bad ones early: SH, Hyperband, irace.' },
      { term: 'Graph / GraphLearner', def: 'mlr3pipelines: PipeOps chained with %>>%; as_learner() makes it a learner.' }
    ]
  });
})();
