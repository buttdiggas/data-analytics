// Usage: node tools/validate.js [modules/NN-x.js ...]   (no args = all modules)
// Loads sg-base.js in a fake browser sandbox, runs module files, checks the CONTRACT schema.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '..');
const files = process.argv.slice(2).length ? process.argv.slice(2).map(f => path.resolve(f))
  : fs.readdirSync(path.join(root, 'modules')).filter(f => f.endsWith('.js')).sort().map(f => path.join(root, 'modules', f));

function fakeEl() { return new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : fakeEl(), apply: () => fakeEl(), set: () => true }); }
const sandbox = { console, Math, JSON, Number, String, Array, Object, Date, Set, Map, Promise, setTimeout, clearTimeout,
  localStorage: { getItem: () => null, setItem() {} }, requestAnimationFrame: () => 0, Node: function () {}, ResizeObserver: undefined };
sandbox.window = sandbox; sandbox.document = fakeEl();
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root, 'js/sg-base.js'), 'utf8'), sandbox);

let errors = 0, warns = 0;
const err = (f, m) => { errors++; console.log(`  ERROR [${f}] ${m}`); };
const warn = (f, m) => { warns++; console.log(`  warn  [${f}] ${m}`); };
const str = v => typeof v === 'string' && v.trim().length > 0;
const QT = ['mc', 'multi', 'tf', 'num', 'order'];
const VISUAL_TARGET = 8;
/** v7 visual fields (code/output/figure/figureCaption/slide) on a quiz question or section check; returns true if visual */
function checkVisual(name, w, x) {
  let vis = false;
  if (x.code !== undefined) { if (!str(x.code)) err(name, `${w}: code must be a non-empty string (R source)`); else vis = true; }
  if (x.codeCaption !== undefined && typeof x.codeCaption !== 'string') err(name, `${w}: codeCaption must be a string`);
  if (x.output !== undefined && !str(x.output)) err(name, `${w}: output must be a non-empty string (console text)`);
  if (x.output !== undefined && x.code === undefined) warn(name, `${w}: output without code`);
  if (x.figure !== undefined) { if (typeof x.figure !== 'function') err(name, `${w}: figure must be a function (el, SG) => cleanup?`); else vis = true; }
  if (x.figureCaption !== undefined && !str(x.figureCaption)) err(name, `${w}: figureCaption must be a non-empty string`);
  if (x.figureCaption !== undefined && x.figure === undefined) warn(name, `${w}: figureCaption without figure`);
  if (x.slide !== undefined) {
    const s = x.slide;
    if (!s || typeof s !== 'object' || Array.isArray(s) || !str(s.title) || !str(s.html)) err(name, `${w}: slide must be { ref, title, html } with title + html strings`);
    else { vis = true; if (s.ref !== undefined && !str(s.ref)) err(name, `${w}: slide.ref must be a string like 'MDA_03 p. 12'`); if (s.ref === undefined) warn(name, `${w}: slide has no ref (shown as "Recreated from <ref>")`); }
  }
  return vis;
}

for (const file of files) {
  const name = path.basename(file);
  const before = sandbox.SG.modules.length;
  try { vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: name }); }
  catch (e) { err(name, 'throws on load: ' + e.message); continue; }
  const m = sandbox.SG.modules.find((x, i) => !sandbox.SG.modules.slice(0, before).includes(x));
  if (!m) { if (/^\d+b-/.test(name)) { console.log('augment file ' + name + ' (extends an existing module)'); continue; } err(name, 'did not call SG.registerModule'); continue; }
  for (const k of ['id', 'title', 'summary']) if (!str(m[k])) err(name, `missing ${k}`);
  if (typeof m.order !== 'number') err(name, 'order must be a number');
  if (!Array.isArray(m.sections) || !m.sections.length) err(name, 'sections[] required');
  let nviz = 0;
  (m.sections || []).forEach((s, i) => {
    const w = `section ${i} (${s.id})`;
    if (!str(s.id) || !str(s.title) || !str(s.html)) err(name, `${w}: id/title/html required`);
    if (!m.isExam) { if (!str(s.food)) warn(name, `${w}: no food analogy`); if (!str(s.football)) warn(name, `${w}: no football analogy`); if (!str(s.moto)) warn(name, `${w}: no motorcycle analogy`); }
    (s.viz || []).forEach((v, j) => { nviz++; if (!str(v.title) || typeof v.mount !== 'function') err(name, `${w} viz ${j}: title + mount() required`); });
    (s.code || []).forEach((c, j) => { if (!str(c.src)) err(name, `${w} code ${j}: src required`); });
    if (s.check && typeof s.check === 'object') checkVisual(name, `${w} check`, s.check);
  });
  const q = m.quiz || [];
  let nvis = 0;
  q.forEach((x, i) => {
    const w = `quiz ${i}`;
    if (!QT.includes(x.type)) return err(name, `${w}: bad type ${x.type}`);
    if (checkVisual(name, w, x)) nvis++;
    if (!str(x.q) || !str(x.explain)) err(name, `${w}: q + explain required`);
    if (x.type === 'mc' && !(Array.isArray(x.options) && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length)) err(name, `${w}: mc needs options + valid answer index`);
    if (x.type === 'multi' && !(Array.isArray(x.options) && Array.isArray(x.answer) && x.answer.length && x.answer.every(a => Number.isInteger(a) && a < x.options.length))) err(name, `${w}: multi needs options + answer[]`);
    if (x.type === 'tf' && typeof x.answer !== 'boolean') err(name, `${w}: tf answer must be boolean`);
    if (x.type === 'num' && !(typeof x.answer === 'number' && typeof x.tolerance === 'number')) err(name, `${w}: num needs answer + tolerance`);
    if (x.type === 'order' && !(Array.isArray(x.items) && x.items.length >= 3)) err(name, `${w}: order needs items[] (>=3, correct order)`);
  });
  const fc = m.flashcards || [];
  fc.forEach((c, i) => { if (!str(c.q) || !str(c.a)) err(name, `flashcard ${i}: q + a required`); });
  (m.glossary || []).forEach((g, i) => { if (!str(g.term) || !str(g.def)) err(name, `glossary ${i}: term + def required`); });
  if (!m.isExam) {
    if (q.length < 15) warn(name, `only ${q.length} quiz questions (aim 20+)`);
    if (fc.length < 15) warn(name, `only ${fc.length} flashcards (aim 20+)`);
    if (nviz < 3) warn(name, `only ${nviz} visualizations (aim 3+)`);
  }
  if (nvis < VISUAL_TARGET) warn(name, `only ${nvis} visual quiz questions with code/figure/slide (aim ${VISUAL_TARGET}+)`);
  console.log(`OK-ish ${name}: id=${m.id} sections=${(m.sections || []).length} viz=${nviz} quiz=${q.length} visual=${nvis} cards=${fc.length} glossary=${(m.glossary || []).length}`);
}
console.log(`\n${errors} errors, ${warns} warnings`);
process.exit(errors ? 1 : 0);
