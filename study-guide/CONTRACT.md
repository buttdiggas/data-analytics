# Study Guide — Module Contract (read fully before writing)

Course: **Methods in Data Analytics** (TU Dresden, Prof. Kerschke, WS 2026/27). R + mlr3, supervised ML, trees,
resampling, evolutionary optimization, hyperparameter optimization. Goal of the guide: the student learns ALL
materials "by heart" — every concept, formula, mlr3 function, and exam trap — with explanations in plain terms
plus two analogy lenses: **food/cooking** and **American football (NFL-style; NOT soccer)**.

Source texts (pdftotext of the PDFs) live in:
a local scratch folder (`txt/`); the PDFs themselves are not part of this repo.
(original PDFs in `.../scratchpad/src1` (tutorials) and `.../scratchpad/src2` (lectures). Read the PDF pages with
the Read tool if a figure matters and the text is unclear.)

Site root: `study-guide/`
- `index.html` loads, in order: `css/styles.css`, `js/sg-base.js`, every `modules/*.js`, then `js/app.js`.
- Static files, NO build step, NO external network libs required for modules. Plain ES2020, no `import`/`export`.

## Your file
Exactly one file `modules/NN-id.js` (you are told NN and id). It must contain ONLY a call:

```js
SG.registerModule({ ... });
```
Wrap helper functions inside an IIFE if you need them: `(function(){ const helper=...; SG.registerModule({...}); })();`
Never define globals. Never touch other files.

## Module object schema
```js
{
  id: 'trees',                 // given to you
  order: 4,                    // given to you (NN)
  title: 'Decision Trees',
  short: 'Trees',              // ≤14 chars, for nav
  lecture: 'MDA_04 · Tutorial 03&04',   // sources covered
  summary: 'One–two sentence plain summary.',
  goals: ['After this you can …', ...],   // 4–8 learning goals
  bigIdea: { plain: '…', food: '…', football: '…' },   // one-sentence "elevator pitch" per lens (plain text)
  sections: [ {
      id: 'gini',                 // unique within module, [a-z0-9-]
      title: 'Gini impurity',
      html: '<p>Plain, precise explanation…</p>',  // trusted HTML. Use <p>,<ul>,<ol>,<b>,<em>,<code>,<table>,
                                   // <div class="formula">…</div> for formulas (HTML + Unicode: Σ, ŷ, x<sub>i</sub>, ²),
                                   // <div class="note">…</div> for slide remarks, <div class="trap">…</div> for exam traps.
      food: '<p>…cooking analogy…</p>',       // trusted HTML, same concept fully mapped onto food/kitchen/restaurant
      football: '<p>…American football analogy…</p>',  // trusted HTML, mapped onto AMERICAN football (NFL/college): draft & combine scouting, playbook, play-calling, downs & yards, QB reads, film study, coordinators, depth chart, standings. NEVER soccer terms (no goals-as-in-soccer/offside/pitch/penalty kicks)
      keyPoints: ['memorize-this bullet', ...],   // 2–6 crisp bullets
      code: [ { caption: 'Creating a task', src: 'library(mlr3)\ntask = as_task_classif(...)' } ],  // optional, R code
      viz:  [ { title: 'Drag k and watch the boundary', caption: 'What to notice…',
                mount(el, SG) { /* build into el; return optional cleanup fn */ } } ]  // optional
  } ],
  pitfalls: ['Exam trap: … (why)', ...],          // 4–10
  flashcards: [ { q: 'Front', a: 'Back (may contain simple HTML)' } ],   // 20–35
  quiz: [ /* 20–30 questions, mix of types, ≥3 of them "calculate" questions where the topic allows */
    { type:'mc',    q:'…', options:['a','b','c','d'], answer:2, explain:'why', lens:{food:'…',football:'…'} /*optional hint*/ },
    { type:'multi', q:'Select ALL that apply…', options:[…], answer:[0,2], explain:'…' },
    { type:'tf',    q:'…', answer:true, explain:'…' },
    { type:'num',   q:'Compute … (round to 2 decimals)', answer:0.48, tolerance:0.01, explain:'worked solution' },
    { type:'order', q:'Put the steps in order', items:['first','second','third','fourth'], explain:'…' }  // items in CORRECT order; app shuffles
  ],
  glossary: [ { term:'Gini impurity', def:'…' } ]   // 8–25 terms
}
```
Quiz/flashcard strings are trusted HTML too (keep them simple). Every quiz needs a real `explain`.

## Base API you may use (window.SG, from js/sg-base.js — read that file, it's short)
`SG.h(tag, attrs, ...kids)`, `SG.svg(tag, attrs, ...kids)`, `SG.fig(parent, draw(svg,W,H), {height})` (responsive
SVG; redraws on resize — draw must clear-and-rebuild from W,H), `SG.slider({label,min,max,step,value,format,onInput})`,
`SG.button(label,fn,{kind})`, `SG.select({label,options,value,onChange})`, `SG.controls(...els)`,
`SG.rng(seed)`, `SG.randn(r)`, `SG.scale([d0,d1],[r0,r1])`, `SG.fmt(x,d)`, `SG.color(1..6)`, `SG.esc(s)`,
`SG.lens()` → `'food'|'football'|'plain'`, `SG.onLens(cb)` → unsubscribe.

## Visualizations (the heart of the guide — make them genuinely interactive and instructive)
- Build with SG.fig + SVG. Size from W,H; never hardcode width. Must work at 360px wide (when W<520 drop ticks/shorten labels).
- Colours ONLY via CSS vars: `var(--c1)`…`var(--c6)` (categorical), `var(--ink)`, `var(--muted)`, `var(--grid)`,
  `var(--bg)`, `var(--panel)`, `var(--good)`, `var(--bad)`, `var(--accent)`. Text in SVG: `font-size` 12–14, fill `var(--ink)`.
- Controls (sliders/buttons/selects) go in `SG.controls(...)` appended to `el` below/above the figure.
- Optionally react to the lens: e.g. label axes "spiciness" vs "pace" via `SG.lens()` + `SG.onLens` (unsubscribe in cleanup).
- Deterministic data via `SG.rng(seed)`. Implement real algorithms (kNN, Gini split search, CV fold assignment,
  (1+1)-ES, successive halving…) in small JS so the picture is TRUE, not decorative.
- Return a cleanup function if you used `onLens`, timers, or animation frames.
- Aim: 4–7 visualizations per module, each tied to a section. Also good: step-through animations with a "Next step" button,
  "predict-then-reveal" widgets, calculators that show the worked formula with the user's numbers.

## Analogy rules
- Every section gets BOTH a food and a football analogy; they must map the concept precisely (name what corresponds to
  what: e.g. "features = ingredients, target = dish rating, learner = recipe-learning apprentice"). Keep a consistent
  cast across your module (e.g. a restaurant kitchen; an NFL front office & coaching staff). Say where the analogy breaks if it does.
- Content must be faithful to the slides/tutorial solutions — use the lecturer's notation, terminology, and mlr3 syntax
  (e.g. `tsk()`, `lrn()`, `rsmp()`, `msr()`, `$train()`, `$predict()`, `resample()`, `benchmark()`, `ti()`, `tnr()`,
  `auto_tuner()`, `to_tune()`, `po()`, `%>>%`). Include tutorial tasks & solution code as worked examples.
- Cover EVERYTHING in your sources (every slide topic), not just highlights. Depth of an expert tutor.

## Done criteria
Run `node study-guide/tools/validate.js <your file>` → 0 errors and
no "only N" warnings. Also `node --check <your file>`. Then reply with a ≤10-line summary (sections, #viz, #quiz, #cards).

## v2 additions (lesson mode — learning-science redesign)
Per section, two NEW optional fields (added later to every section; app falls back gracefully if missing):
```js
tldr: 'One plain sentence (≤ 25 words) — the single idea to remember.',
check: { type:'mc'|'tf', q:'…', options:[…] /*mc only*/, answer: 1 | true, explain:'…' }  // ONE retrieval question on THIS section
```
The app renders each section as a lesson step: tldr → keyPoints → viz → analogy (lens) → check; the long `html` goes behind "Explain more".

## Mascot API (js/mascot.js, loaded right after sg-base.js) — app.js may call, must guard with `SG.mascot &&`
`SG.mascot.mount(parentEl)` (once), `SG.mascot.say(htmlOrText, {mood, duration})`, `SG.mascot.mood(m)` with m ∈ 'idle'|'happy'|'thinking'|'cheer'|'oops'|'wave'|'point',
`SG.mascot.react('correct'|'wrong'|'perfect'|'start'|'finish')`, `SG.mascot.hide()`, `SG.mascot.show()`, `SG.mascot.muted()` (user can minimise it; persisted).

## v3 additions (user feedback round: motorcycle lens, visuals, formulas, sound)
Libraries (loaded by index.html from cdnjs BEFORE modules; ALWAYS guard — the page must work if a library fails to load):
- `window.d3` — D3 v7 (https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js). Use for richer charts inside SG.fig draw callbacks: `if (window.d3) {...} else {/* plain SVG fallback */}`.
- `window.katex` — KaTeX 0.16.9 (+ its CSS). Formulas are written as
  `<div class="formula" data-tex="\mathrm{TPR} = \frac{TP}{TP + FN}">TPR = TP / (TP + FN)</div>`
  The app renders every `.formula[data-tex]` (and inline `<span class="tex" data-tex="…"></span>`) with KaTeX after mounting a section; the inner HTML is the fallback. IMPORTANT: inside single-quoted JS strings every LaTeX backslash must be doubled (`\frac`) — check by rendering. Add a short `data-label="True positive rate"` (optional) shown as the formula card's caption.
- `window.Tone` — Tone.js 14.8.49, used ONLY via `SG.sfx` (below).

Fourth lens `'moto'` (motorcycles): SG.lens() ∈ 'plain'|'food'|'football'|'moto'.
- Every section gets `moto: '<p>…motorcycle analogy…</p>'` (riders, bikes, engines, tuning, workshop, MOT/TÜV-style inspection, track days, lap times, tyre wear, gearing, fuel mapping, racing lines). Also `bigIdea.moto`, and optional `lens.moto` hints on quiz questions.
- Analogies must map concepts precisely (same rules as food/football) and say where they break.

`SG.scene` — shared illustrated scene kit (js/scenes.js) so concept visuals redraw in the current lens's world:
- `SG.scene.world()` → 'food'|'football'|'moto'|'plain' (= SG.lens()).
- `SG.scene.role(parent, role, {x, y, size, state, world, label})` → appends and returns an SVG `<g>` illustration centred at (x,y), `size` ≈ px height. `world` defaults to current lens.
  roles: 'item' (one observation: dish | player | motorcycle), 'learner' (chef | coach | mechanic), 'judge' (critic | referee | inspector), 'container' (plate/pot | huddle/end zone | garage/pit box), 'measure' (thermometer/score card | scoreboard/yard marker | speedometer/lap timer), 'target' (star dish | trophy | chequered flag), 'feature' (ingredient | jersey number/stat card | engine part), 'background' (kitchen counter | field with yard lines | road/track — draws a full-width band; opts {w,h}).
  `state`: 'good' | 'bad' | 'neutral' | 'highlight' (e.g. fresh vs spoiled dish, touchdown vs fumble, passed vs failed inspection) and `opts.cls` (class index 1..6 to tint with var(--cN)).
  In 'plain' world roles draw clean neutral glyphs (dots, boxes).
- `SG.scene.words(world)` → noun map for labels: {item:'dish', items:'dishes', learner:'chef', judge:'critic', good:'fresh', bad:'spoiled', container:'plate', measure:'score card', target:'signature dish', feature:'ingredient'} (football: player/players/coach/referee/touchdown/fumble/huddle/scoreboard/trophy/stat; moto: bike/bikes/mechanic/inspector/passed/failed/garage/lap timer/chequered flag/part; plain: observation/observations/learner/measure/positive/negative/group/metric/target/feature).
- `SG.scene.onWorld(cb)` → unsubscribe (fires on lens change).
Lens visuals: a viz whose `mount` draws with SG.scene roles and redraws on `SG.scene.onWorld` (return the unsubscribe in cleanup) so the SAME concept appears as kitchen / gridiron / workshop.

`SG.sfx` (js/sfx.js; guard with `SG.sfx &&`): `SG.sfx.play(name)` with name ∈ 'click','toggle','correct','wrong','perfect','next','flip','open','hum','spark','type'; `SG.sfx.muted()`, `SG.sfx.setMuted(bool)`. Skin-themed internally. Viz may call `SG.sfx && SG.sfx.play('click')` sparingly on meaningful interactions (step, reveal), never on slider input events.

### Number formatting (v3, "round to two decimal places")
Every number shown to the user (viz readouts, slider value labels, axis ticks, tooltips, captions, quiz text/explanations, flashcards, feedback) shows **at most 2 decimal places**.
- `SG.fmt(x, d = 2)` — the default formatter: rounds to ≤ d decimals (never pass d > 2), strips trailing zeros (`0.5`, `0.25`, integers stay `3`), no `-0`. One convention site-wide: trailing zeros stripped. In d3 use `.tickFormat(SG.fmt)` (or `d3.format('.2~f')`), never `.3f`/`.4f`.
- `SG.sig(x, s = 2)` — the ONLY exception path, for values whose 2-dp rounding would destroy the meaning (tiny information gains like 0.0134, p-values, small probabilities, cp, learning rates, small sds): `|x| >= 0.1` behaves like `SG.fmt(x)`, smaller magnitudes keep 2 significant digits (`0.013`, `0.0016`). Mark such sites with a short comment.
- Not affected: R code and R console output (js/rlab.js and R output transcripts imitate R's own printing), hyperparameter values written in R/mlr3 code (e.g. `cp = 0.001`), seeds and ids.
- Quiz numeric answers: displayed correct answers use 2 dp; tolerances must accept a 2-dp answer; options must stay distinct after rounding.

## v7 visual quiz questions (code, console output, figures, slide recreations)
Any quiz question (all five types) and any section `check` may carry these OPTIONAL fields. The app renders them as a
media block ABOVE the question text (order: slide → figure → code → output), then the question, then the options.
On the Practice page at ≥ 1100 px the media sits left and the options right; on phones everything stacks and code /
console output scroll horizontally inside their own box. Practice has a "With visuals" filter; the mock exam simply
includes visual questions. Target: **≥ 8 visual questions per module** (`validate.js` warns below that).
```js
{ type: 'mc', q: 'What does the last line print?', options: [...], answer: 1, explain: '…',
  code: 'task = tsk("penguins")\nsplit = partition(task, ratio = 0.8)\nlength(split$test)',  // R source, plain TEXT (escaped, highlighted); line numbers when > 3 lines
  codeCaption: 'R',                 // optional label in the code header (default 'R')
  output: '[1] 69',                 // optional R console output shown under the code (plain text, monospace)
  figure(el, SG) { /* exactly like a section viz mount: build into el, return optional cleanup */ },
  figureCaption: 'Accuracy per fold of a 4-fold CV.',   // short; also the figure's screen-reader label
  slide: { ref: 'MDA_03 p. 12', title: 'Gini impurity', html: '<ul><li>…</li></ul><div class="formula" data-tex="\\mathrm{G} = 1 - \\sum_k p_k^2">G = 1 − Σ p_k²</div>' }
}
```
- **code / output**: strings, not HTML (write `<`, `&` literally; use `\n` for new lines). Answer-relevant output (e.g. "what does
  this print?") belongs in the options, NOT in `output`. A "Copy" button is always there; "Open in R Lab" (inline R Lab prefilled
  with the code, nothing checked) unlocks once the question is answered (mock exam: after submitting), so running the code never
  gives the answer away. mlr3 code needs the R Lab's "Real R (webR)" engine; base R / dplyr / ggplot2 run in the Quick engine.
- **figure(el, SG)**: same signature and API as `viz[].mount` — `SG.fig`, `SG.svg`, `SG.lens()`, `SG.scene`, `window.d3` (guard
  it: `if (window.d3) … else` plain-SVG fallback), CSS colour vars, ≤ 2 dp numbers. Return a cleanup if you used `onLens`, timers
  or animation frames. The app mounts it once the question is on the page, **remounts it on every lens change and after an
  undo**, and calls the cleanup when the question leaves the page — so a figure may just read `SG.lens()` / `SG.scene.world()`
  at mount time. It shows exactly what you draw: **never draw or label the answer** (no highlighted correct bar, no value that
  is the answer). Keep it compact (`SG.fig(el, draw, { height: 180–260 })`), and legible at 360 px.
  Accessibility: the figure box gets `role="img"` + `aria-label` = `figureCaption`; if your figure has controls or its own
  labelled `role="img"` element it becomes `role="group"` instead; set `el.setAttribute('aria-label', …)` yourself to override.
- **slide**: `{ ref, title, html }` — a recreation of a lecture slide on a clean 16:9 card (we cannot ship the PDFs) with the
  footer "Recreated from <ref>". `ref` = deck + page as in the sources (`'MDA_05 p. 14'`, `'Tutorial 03 p. 2'`). `title` and `html`
  are trusted HTML: short lists, `<table>`, inline `<svg viewBox=…>` (colours via CSS vars), `.formula[data-tex]` and
  `<span class="tex" data-tex>` (rendered with KaTeX; double every backslash). Keep it to what fits one slide (≈ 3–6 bullets).
  Recreate faithfully; don't add content the slide doesn't have, and don't put the answer on the slide unless the question is
  "read this slide".
- Section `check`s (mc / tf only) accept the same fields — keep them light (a few lines of code or one small figure).
- Everything else is unchanged: strikes/undo, scoring, Leitner progress, keyboard navigation.
- Validator: `code`/`output`/`figureCaption` must be non-empty strings, `figure` a function, `slide` an object with `title` + `html`
  (warning if `ref` is missing). Demo questions: `tools/fixture-module.js` (open `tools/test.html#quiz`, tick "With visuals").
