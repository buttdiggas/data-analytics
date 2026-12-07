/* fixture-module.js — test-only modules exercising every contract field and quiz type. NOT loaded by index.html. */
(function () {
  const quiz = [
    { type: 'mc', q: 'Which impurity is used by <code>classif.rpart</code> by default?', options: ['Entropy', 'Gini', 'MSE', 'Deviance'], answer: 1, explain: 'rpart uses Gini for classification.', lens: { food: 'Mixed salad bowl = impure.', football: 'A huddle with both teams = impure.' } },
    { type: 'multi', q: 'Select ALL resampling strategies.', options: ['cv', 'holdout', 'ranger', 'bootstrap'], answer: [0, 1, 3], explain: 'ranger is a learner.' },
    { type: 'tf', q: 'Accuracy = 1 − classification error.', answer: true, explain: 'By definition.' },
    { type: 'num', q: 'Gini of (0.5, 0.5)? (2 decimals)', answer: 0.5, tolerance: 0.01, explain: '1 − 0.25 − 0.25 = 0.5' },
    { type: 'order', q: 'Order the mlr3 workflow.', items: ['tsk()', 'lrn()', '$train()', '$predict()'], explain: 'Task, learner, train, predict.' }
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
      { id: 'second', title: 'Second section', html: '<p>Only html.</p>', food: '<p>Food 2</p>', football: '<p>Football 2</p>', keyPoints: ['k'] },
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
