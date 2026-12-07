/* fixture-module.js — test-only modules exercising every contract field and quiz type. NOT loaded by index.html. */
(function () {
  const quiz = [
    { type: 'mc', q: 'Which impurity is used by <code>classif.rpart</code> by default?', options: ['Entropy', 'Gini', 'MSE', 'Deviance'], answer: 1, explain: 'rpart uses Gini for classification.', lens: { food: 'Mixed salad bowl = impure.', football: 'A huddle with both teams = impure.' } },
    { type: 'multi', q: 'Select ALL resampling strategies.', options: ['cv', 'holdout', 'ranger', 'bootstrap'], answer: [0, 1, 3], explain: 'ranger is a learner.' },
    { type: 'tf', q: 'Accuracy = 1 − classification error.', answer: true, explain: 'By definition.' },
    { type: 'num', q: 'Gini of (0.5, 0.5)? (2 decimals)', answer: 0.5, tolerance: 0.01, explain: '1 − 0.25 − 0.25 = 0.5' },
    { type: 'order', q: 'Order the mlr3 workflow.', items: ['tsk()', 'lrn()', '$train()', '$predict()'], explain: 'Task, learner, train, predict.' },
    // ---- v7 visual quiz demos (code + output, figure, slide) ----
    { type: 'mc', q: 'What does the last line print?',
      code: 'library(mlr3)\ntask = tsk("penguins")\nsplit = partition(task, ratio = 0.8)\n# 344 rows in total\nlength(split$test)  # <- this line',
      output: '[1] 69',
      options: ['275', '69', '344', '0.8'], answer: 1, explain: '20 % of 344 rows go to the test set: 344 × 0.2 ≈ 69 (partition rounds per class).' },
    { type: 'num', q: 'The figure shows the per-fold accuracy of a 4-fold CV. What does <code>rr$aggregate()</code> report? (2 decimals)',
      figure(el, SG) {
        const acc = [0.9, 0.8, 0.85, 0.75];
        const lab = { food: 'tasting round', football: 'game', moto: 'lap', plain: 'fold' };
        const f = SG.fig(el, (s, W, H) => {
          const m = { l: 40, r: 10, t: 14, b: 28 }, iw = W - m.l - m.r, ih = H - m.t - m.b, word = lab[SG.lens()] || 'fold';
          if (window.d3) {
            const d3 = window.d3, g = d3.select(s).append('g').attr('transform', `translate(${m.l},${m.t})`);
            const x = d3.scaleBand().domain(acc.map((_, i) => word + ' ' + (i + 1))).range([0, iw]).padding(0.3), y = d3.scaleLinear().domain([0, 1]).range([ih, 0]);
            g.append('g').attr('transform', `translate(0,${ih})`).call(d3.axisBottom(x)).attr('font-size', 12);
            g.append('g').call(d3.axisLeft(y).ticks(5).tickFormat(SG.fmt)).attr('font-size', 12);
            g.selectAll('rect').data(acc).join('rect').attr('x', (_, i) => x(word + ' ' + (i + 1))).attr('width', x.bandwidth()).attr('y', d => y(d)).attr('height', d => ih - y(d)).attr('fill', SG.color(1));
          } else {
            const bw = iw / acc.length;
            acc.forEach((a, i) => {
              s.appendChild(SG.svg('rect', { x: m.l + i * bw + bw * 0.15, y: m.t + ih * (1 - a), width: bw * 0.7, height: ih * a, fill: SG.color(1) }));
              s.appendChild(SG.svg('text', { x: m.l + i * bw + bw / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, word + ' ' + (i + 1)));
            });
          }
        }, { height: 200 });
        el.dataset.lensAtMount = SG.lens();
        return () => f.destroy();
      },
      figureCaption: 'Accuracy per fold of a 4-fold cross-validation (bars).',
      answer: 0.83, tolerance: 0.01, explain: 'Mean of the fold scores: (0.9 + 0.8 + 0.85 + 0.75) / 4 = 0.825 ≈ 0.83.' },
    { type: 'tf', q: 'On this slide, a model with TP = 40 and FN = 10 has a TPR of 0.8.',
      slide: { ref: 'MDA_05 p. 14', title: 'True positive rate (sensitivity)',
        html: '<ul><li>share of actual positives that are predicted positive</li><li>also called <em>recall</em></li></ul><div class="formula" data-tex="\\mathrm{TPR} = \\frac{TP}{TP + FN}">TPR = TP / (TP + FN)</div>' +
          '<svg viewBox="0 0 200 40" width="200" height="40" aria-hidden="true"><rect x="0" y="8" width="160" height="24" fill="var(--c2)"/><rect x="160" y="8" width="40" height="24" fill="var(--c4)"/></svg>' },
      answer: true, explain: '40 / (40 + 10) = 0.8.' }
  ];
  SG.registerModule({
    id: 'fixture', order: 0, title: 'Fixture Module', short: 'Fixture', lecture: 'TEST_00 · Tutorial 0',
    summary: 'A module that exercises <b>every</b> field.',
    goals: ['Render every field', 'Exercise all quiz types', 'Mount working and failing viz'],
    bigIdea: { plain: 'Plain big idea.', food: 'Food big idea.', football: 'Football big idea.' },
    sections: [
      { id: 'basics', title: 'Basics', html: '<p>Hello <b>world</b>.</p><div class="formula">Gini = 1 − Σ p<sub>k</sub>²</div><div class="note">Slide remark.</div><div class="trap">Trap!</div><table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></table>',
        food: '<p>Ingredients = features.</p>', football: '<p>Combine stats = features.</p>',
        keyPoints: ['Point one', 'Point <code>two</code>'],
        code: [{ caption: 'Task', src: 'library(mlr3)\ntask = tsk("iris")' }],
        viz: [
          { title: 'Working viz', caption: 'Drag the slider.', mount(el, SG) {
              let k = 3; const f = SG.fig(el, (s, W, H) => { s.appendChild(SG.svg('circle', { cx: W / 2, cy: H / 2, r: k * 10, fill: SG.color(1) })); s.appendChild(SG.svg('text', { x: 10, y: 20 }, 'k = ' + k)); }, { height: 200 });
              el.appendChild(SG.controls(SG.slider({ label: 'k', min: 1, max: 9, value: k, onInput: v => { k = v; f.redraw(); } }), SG.button('Reset', () => { k = 3; f.redraw(); }, { kind: 'primary' }), SG.select({ label: 'Mode', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], value: 'a' })));
              const off = SG.onLens(() => f.redraw());
              return () => { off(); f.destroy(); };
            } },
          { title: 'Broken viz', caption: 'Should show an error box.', mount() { throw new Error('intentional fixture failure'); } }
        ] },
      { id: 'second', title: 'Second section', html: '<p>Only html.</p>', food: '<p>Food 2</p>', football: '<p>Football 2</p>', keyPoints: ['k'],
        check: { type: 'mc', q: 'Which learner does this code build?', code: 'learner = lrn("classif.rpart", cp = 0.01)\nlearner$id', output: '[1] "classif.rpart"', options: ['A decision tree', 'k-NN', 'A random forest'], answer: 0, explain: 'rpart = recursive partitioning, a CART tree.' } },
      { id: 'sparse', title: 'Sparse section (missing optional fields)', html: '<p>No analogies, no arrays.</p>' }
    ],
    pitfalls: ['Exam trap: confusing Gini and entropy.', 'Exam trap: forgetting to set a seed.'],
    flashcards: [{ q: 'What is Gini?', a: '1 − Σ p²' }, { q: 'What does <code>rsmp("cv")</code> make?', a: 'A cross-validation resampling.' }, { q: 'Card three', a: 'Back three' }],
    quiz,
    glossary: [{ term: 'Gini impurity', def: 'Probability of mislabelling.' }, { term: 'Accuracy', def: 'Share correct.' }, { term: '0-1 loss', def: 'Starts with a digit.' }]
  });
  SG.registerModule({
    id: 'fixture-exam', order: 9, title: 'Fixture Mock Exam', short: 'Exam', lecture: 'Exam', isExam: true,
    summary: 'Exam fixture.', goals: ['Pass'], bigIdea: { plain: 'p', food: 'f', football: 'fb' },
    sections: [{ id: 'how', title: 'How the exam works', html: '<p>90 minutes.</p>', food: '<p>f</p>', football: '<p>fb</p>', keyPoints: ['x'] }],
    pitfalls: ['p'], flashcards: [{ q: 'q', a: 'a' }], quiz: quiz.slice(), glossary: [{ term: 'Exam', def: 'Test.' }]
  });
  // a malformed module the app must survive
  SG.registerModule({ id: 'fixture-broken', order: 5, title: 'Broken (missing arrays)', sections: null, quiz: 'nope' });
})();
