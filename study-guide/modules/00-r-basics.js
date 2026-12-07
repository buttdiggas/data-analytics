(function () {
  'use strict';

  /* ---------- Embedded SAMPLE of ggplot2::mpg (26 of the 234 rows; illustrative subset) ---------- */
  const MPG_COLS = ['manufacturer', 'model', 'displ', 'year', 'cyl', 'class', 'cty', 'hwy'];
  const MPG = [
    ['audi', 'a4', 1.8, 1999, 4, 'compact', 18, 29],
    ['audi', 'a4', 2.0, 2008, 4, 'compact', 20, 31],
    ['audi', 'a4', 2.8, 1999, 6, 'compact', 16, 26],
    ['audi', 'a4', 3.1, 2008, 6, 'compact', 18, 27],
    ['audi', 'a6 quattro', 4.2, 2008, 8, 'midsize', 16, 23],
    ['chevrolet', 'c1500 suburban 2wd', 5.3, 2008, 8, 'suv', 14, 20],
    ['chevrolet', 'corvette', 6.2, 2008, 8, '2seater', 16, 26],
    ['chevrolet', 'malibu', 3.5, 2008, 6, 'midsize', 18, 29],
    ['dodge', 'caravan 2wd', 3.3, 2008, 6, 'minivan', 17, 24],
    ['dodge', 'dakota pickup 4wd', 4.7, 2008, 8, 'pickup', 14, 19],
    ['dodge', 'ram 1500 pickup 4wd', 5.7, 2008, 8, 'pickup', 13, 17],
    ['ford', 'explorer 4wd', 4.0, 1999, 6, 'suv', 14, 17],
    ['ford', 'mustang', 4.6, 2008, 8, 'subcompact', 15, 23],
    ['honda', 'civic', 1.6, 1999, 4, 'subcompact', 28, 33],
    ['honda', 'civic', 1.8, 2008, 4, 'subcompact', 25, 36],
    ['hyundai', 'sonata', 2.4, 2008, 4, 'midsize', 21, 31],
    ['jeep', 'grand cherokee 4wd', 3.0, 2008, 6, 'suv', 17, 22],
    ['nissan', 'altima', 2.5, 2008, 4, 'midsize', 23, 31],
    ['pontiac', 'grand prix', 3.8, 2008, 6, 'midsize', 18, 28],
    ['subaru', 'impreza awd', 2.5, 2008, 4, 'compact', 20, 27],
    ['toyota', 'corolla', 1.8, 2008, 4, 'compact', 28, 37],
    ['toyota', 'camry', 3.5, 2008, 6, 'midsize', 19, 28],
    ['toyota', '4runner 4wd', 4.0, 2008, 6, 'suv', 16, 20],
    ['volkswagen', 'jetta', 1.9, 1999, 4, 'compact', 33, 44],
    ['volkswagen', 'new beetle', 1.9, 1999, 4, 'subcompact', 35, 44],
    ['volkswagen', 'passat', 3.6, 2008, 6, 'midsize', 17, 26]
  ].map(r => Object.fromEntries(MPG_COLS.map((c, i) => [c, r[i]])));
  const NUMERIC = new Set(['displ', 'year', 'cyl', 'cty', 'hwy', 'avg_mpg', 'avg_hwy', 'n_cars', 'avg_cty', 'n', 'value']);

  /* ---------- small helpers ---------- */
  const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const uniq = a => Array.from(new Set(a));
  const sortLv = a => uniq(a).sort((x, y) => (typeof x === 'number' && typeof y === 'number') ? x - y : String(x).localeCompare(String(y)));
  function quant(sorted, p) { const n = sorted.length; if (!n) return NaN; const hh = (n - 1) * p, lo = Math.floor(hh), hi = Math.ceil(hh); return sorted[lo] + (hh - lo) * (sorted[hi] - sorted[lo]); }
  function cellFmt(v) { return typeof v === 'number' ? (Number.isInteger(v) ? String(v) : SG.fmt(v, 2)) : String(v); }

  /** HTML table: o.hlRows (Set of row idx), o.hlCols (Set of col names), o.dimRows, o.groupCol (colour rows by group), o.maxH */
  function tbl(SG, cols, rows, o = {}) {
    const { h } = SG;
    const lv = o.groupCol ? sortLv(rows.map(r => r[o.groupCol])) : null;
    const thS = { textAlign: 'left', padding: '3px 6px', borderBottom: '2px solid var(--grid)', color: 'var(--ink)', position: 'sticky', top: '0', background: 'var(--panel)', whiteSpace: 'nowrap' };
    const head = h('tr', null, h('th', { style: Object.assign({}, thS, { color: 'var(--muted)' }) }, ''),
      cols.map(c => h('th', { style: Object.assign({}, thS, o.hlCols && o.hlCols.has(c) ? { boxShadow: 'inset 0 -3px 0 var(--accent)' } : {}) },
        c, h('div', { style: { fontSize: '11px', color: 'var(--muted)', fontWeight: 'normal' } }, NUMERIC.has(c) ? '<dbl>' : '<chr>'))));
    const body = rows.map((r, i) => {
      const dim = o.dimRows && o.dimRows.has(i);
      const rowHl = o.hlRows && o.hlRows.has(i);
      const gi = lv ? lv.indexOf(r[o.groupCol]) + 1 : 0;
      return h('tr', { style: { opacity: dim ? '0.35' : '1' } },
        h('td', { style: { padding: '2px 6px', color: 'var(--muted)', borderLeft: gi ? '5px solid ' + SG.color(gi) : 'none' } }, String(i + 1)),
        cols.map(c => {
          const hl = rowHl && (!o.hlCols || o.hlCols.has(c));
          return h('td', { style: { padding: '2px 6px', borderBottom: '1px solid var(--grid)', whiteSpace: 'nowrap', color: 'var(--ink)', fontWeight: hl ? '700' : 'normal', boxShadow: hl ? 'inset 0 0 0 2px var(--accent)' : 'none', textAlign: NUMERIC.has(c) ? 'right' : 'left' } }, cellFmt(r[c]));
        }));
    });
    return h('div', { style: { overflow: 'auto', maxHeight: (o.maxH || 340) + 'px', margin: '6px 0', border: '1px solid var(--grid)', borderRadius: '6px' } },
      h('table', { style: { borderCollapse: 'collapse', fontSize: '13px', width: '100%', fontFamily: 'ui-monospace, Menlo, Consolas, monospace' } }, h('thead', null, head), h('tbody', null, body)));
  }
  function pre(SG, text) { return SG.h('pre', { style: { background: 'var(--panel)', color: 'var(--ink)', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--grid)', fontSize: '13px', overflowX: 'auto', margin: '6px 0', whiteSpace: 'pre-wrap' } }, text); }

  /* ---------- mini dplyr engine (on JS arrays of row objects) ---------- */
  // state: {cols, rows, groups}
  const V = {
    filter: (pred) => s => ({ cols: s.cols, rows: s.rows.filter(pred), groups: s.groups }),
    select: (cols) => s => ({ cols: cols.slice(), rows: s.rows.map(r => Object.fromEntries(cols.map(c => [c, r[c]]))), groups: s.groups }),
    mutate: (name, fn) => s => ({ cols: s.cols.includes(name) ? s.cols : s.cols.concat([name]), rows: s.rows.map(r => Object.assign({}, r, { [name]: fn(r) })), groups: s.groups }),
    arrange: (col, desc) => s => ({ cols: s.cols, rows: s.rows.slice().sort((a, b) => { const x = a[col], y = b[col]; const c = typeof x === 'number' ? x - y : String(x).localeCompare(String(y)); return desc ? -c : c; }), groups: s.groups }),
    slice_head: (n) => s => ({ cols: s.cols, rows: s.rows.slice(0, n), groups: s.groups }),
    group_by: (col) => s => ({ cols: s.cols, rows: s.rows.slice().sort((a, b) => String(a[col]).localeCompare(String(b[col]))), groups: col }),
    summarise: (specs) => s => {
      const g = s.groups; const keys = g ? sortLv(s.rows.map(r => r[g])) : [null];
      const rows = keys.map(k => { const sub = g ? s.rows.filter(r => r[g] === k) : s.rows; const o = g ? { [g]: k } : {}; specs.forEach(([nm, f]) => { o[nm] = f(sub); }); return o; });
      return { cols: (g ? [g] : []).concat(specs.map(x => x[0])), rows, groups: null };
    }
  };
  const RECIPES = {
    b: { label: 'Tut 00 (b): all Audi cars', steps: [['filter(manufacturer == "audi")', V.filter(r => r.manufacturer === 'audi')]] },
    c: { label: 'Tut 00 (c): displ > 3 and hwy >= 25', steps: [['filter(displ > 3, hwy >= 25)', V.filter(r => r.displ > 3 && r.hwy >= 25)]] },
    d: { label: 'Tut 00 (d): top hwy (here n = 5)', steps: [['arrange(desc(hwy))', V.arrange('hwy', true)], ['slice_head(n = 5)', V.slice_head(5)]] },
    e: { label: 'Tut 00 (e): avg_mpg + select', steps: [['mutate(avg_mpg = (cty + hwy) / 2)', V.mutate('avg_mpg', r => (r.cty + r.hwy) / 2)], ['select(manufacturer, model, cty, hwy, avg_mpg)', V.select(['manufacturer', 'model', 'cty', 'hwy', 'avg_mpg'])]] },
    f: { label: 'Tut 00 (f): avg hwy per manufacturer', steps: [['group_by(manufacturer)', V.group_by('manufacturer')], ['summarise(avg_hwy = mean(hwy))', V.summarise([['avg_hwy', a => mean(a.map(r => r.hwy))]])], ['arrange(desc(avg_hwy))', V.arrange('avg_hwy', true)]] },
    g: { label: 'Tut 00 (g): n and avg cty per class', steps: [['group_by(class)', V.group_by('class')], ['summarise(n_cars = n(), avg_cty = mean(cty))', V.summarise([['n_cars', a => a.length], ['avg_cty', a => mean(a.map(r => r.cty))]])]] },
    all: { label: 'Full chain: all five verbs', steps: [
      ['filter(year == 2008)', V.filter(r => r.year === 2008)],
      ['select(manufacturer, class, cty, hwy)', V.select(['manufacturer', 'class', 'cty', 'hwy'])],
      ['mutate(avg_mpg = (cty + hwy) / 2)', V.mutate('avg_mpg', r => (r.cty + r.hwy) / 2)],
      ['group_by(class)', V.group_by('class')],
      ['summarise(n = n(), avg_mpg = mean(avg_mpg))', V.summarise([['n', a => a.length], ['avg_mpg', a => mean(a.map(r => r.avg_mpg))]])],
      ['arrange(desc(avg_mpg))', V.arrange('avg_mpg', true)]] }
  };

  /* ================= VISUALIZATIONS ================= */

  // 1. Coercion ladder
  function vizCoercion(el, SG) {
    const EX = {
      a: { code: 'c(TRUE, FALSE, 1, 2)', items: [['TRUE', 0], ['FALSE', 0], ['1', 2], ['2', 2]], res: 2, out: '[1] 1 0 1 2' },
      b: { code: 'c("Hello World", 2, 3)', items: [['"Hello World"', 3], ['2', 2], ['3', 2]], res: 3, out: '[1] "Hello World" "2" "3"' },
      c: { code: 'c(1L, 2.5)', items: [['1L', 1], ['2.5', 2]], res: 2, out: '[1] 1.0 2.5' },
      d: { code: 'c(TRUE, "a")', items: [['TRUE', 0], ['"a"', 3]], res: 3, out: '[1] "TRUE" "a"' },
      e: { code: 'c(5L, 6L, TRUE)', items: [['5L', 1], ['6L', 1], ['TRUE', 0]], res: 1, out: '[1] 5 6 1' }
    };
    const TYPES = ['logical', 'integer', 'numeric', 'character'];
    let cur = 'a';
    const f = SG.fig(el, (s, W, H) => {
      const ex = EX[cur]; const small = W < 520;
      const lx = 16, lw = small ? 92 : 120, stepH = (H - 60) / 4;
      s.appendChild(SG.svg('text', { x: lx, y: 18, 'font-size': 13, fill: 'var(--muted)' }, 'more general ↑'));
      TYPES.forEach((t, i) => {
        const y = H - 30 - (i + 1) * stepH + 8;
        const on = i === ex.res;
        s.appendChild(SG.svg('rect', { x: lx, y, width: lw, height: stepH - 8, rx: 6, fill: on ? SG.color(i + 1) : 'var(--panel)', stroke: SG.color(i + 1), 'stroke-width': 2, opacity: on ? 0.9 : 1 }));
        s.appendChild(SG.svg('text', { x: lx + lw / 2, y: y + (stepH - 8) / 2 + 5, 'text-anchor': 'middle', 'font-size': 13, fill: on ? 'var(--bg)' : 'var(--ink)', 'font-weight': on ? 700 : 400 }, t));
      });
      const x0 = lx + lw + 30, cw = Math.min(110, (W - x0 - 10) / ex.items.length - 8);
      s.appendChild(SG.svg('text', { x: x0, y: 18, 'font-size': 13, fill: 'var(--ink)' }, ex.code));
      ex.items.forEach(([lab, ti], k) => {
        const x = x0 + k * (cw + 8), yIn = H - 30 - (ti + 1) * stepH + 8 + (stepH - 8) / 2 - 14;
        const yOut = H - 30 - (ex.res + 1) * stepH + 8 + (stepH - 8) / 2 - 14;
        s.appendChild(SG.svg('rect', { x, y: yIn, width: cw, height: 28, rx: 5, fill: 'none', stroke: SG.color(ti + 1), 'stroke-width': 2, 'stroke-dasharray': ti === ex.res ? 'none' : '4 3' }));
        s.appendChild(SG.svg('text', { x: x + cw / 2, y: yIn + 18, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, lab));
        if (ti !== ex.res) {
          s.appendChild(SG.svg('line', { x1: x + cw / 2, y1: yIn, x2: x + cw / 2, y2: yOut + 30, stroke: 'var(--accent)', 'stroke-width': 2, 'marker-end': 'url(#arr0)' }));
        }
      });
      const defs = SG.svg('defs', null, SG.svg('marker', { id: 'arr0', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, SG.svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'var(--accent)' })));
      s.appendChild(defs);
      s.appendChild(SG.svg('text', { x: x0, y: H - 8, 'font-size': 13, fill: 'var(--ink)', 'font-family': 'monospace' }, '#> ' + ex.out));
    }, { height: 300, label: 'coercion ladder' });
    el.appendChild(SG.controls(SG.select({ label: 'Vector', value: cur, options: Object.keys(EX).map(k => ({ value: k, label: EX[k].code })), onChange: v => { cur = v; f.redraw(); } })));
    return () => f.destroy();
  }

  // 2. Vector / matrix indexing playground
  function vizIndexing(el, SG) {
    const v = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    const EX = {
      'v[4]': { kind: 'v', sel: [3] }, 'v[2:4]': { kind: 'v', sel: [1, 2, 3] }, 'v[v <= 50]': { kind: 'v', sel: [0, 1, 2, 3, 4], mask: true },
      'v[c(1, 4, 9)]': { kind: 'v', sel: [0, 3, 8] }, 'v[-1]': { kind: 'v', sel: [1, 2, 3, 4, 5, 6, 7, 8, 9] }, 'v[v > 30 & v < 80]': { kind: 'v', sel: [3, 4, 5, 6], mask: true },
      'm[1, ]': { kind: 'm', sel: [0, 2, 4, 6, 8] }, 'm[, 3]': { kind: 'm', sel: [4, 5] }, 'm[1, 3]': { kind: 'm', sel: [4] }, 'm[2, c(1, 5)]': { kind: 'm', sel: [1, 9] }
    };
    let cur = 'v[v <= 50]';
    const f = SG.fig(el, (s, W, H) => {
      const ex = EX[cur]; const small = W < 520;
      const sel = new Set(ex.sel);
      s.appendChild(SG.svg('text', { x: 10, y: 20, 'font-size': 13, fill: 'var(--muted)' }, ex.kind === 'v' ? 'v <- seq(10, 100, by = 10)' : 'm <- matrix(v, nrow = 2, ncol = 5)   # filled column by column'));
      if (ex.kind === 'v') {
        const cw = Math.min(60, (W - 20) / 10), y = 60;
        v.forEach((x, i) => {
          const on = sel.has(i), X = 10 + i * cw;
          s.appendChild(SG.svg('rect', { x: X + 1, y, width: cw - 2, height: 40, rx: 4, fill: on ? 'var(--accent)' : 'var(--panel)', stroke: 'var(--grid)' }));
          s.appendChild(SG.svg('text', { x: X + cw / 2, y: y + 25, 'text-anchor': 'middle', 'font-size': small ? 12 : 14, fill: on ? 'var(--bg)' : 'var(--ink)', 'font-weight': on ? 700 : 400 }, String(x)));
          s.appendChild(SG.svg('text', { x: X + cw / 2, y: y - 6, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }, '[' + (i + 1) + ']'));
          if (ex.mask) s.appendChild(SG.svg('text', { x: X + cw / 2, y: y + 60, 'text-anchor': 'middle', 'font-size': small ? 10 : 12, fill: on ? 'var(--good)' : 'var(--bad)' }, on ? 'TRUE' : 'FALSE'));
        });
        if (ex.mask) s.appendChild(SG.svg('text', { x: 10, y: y + 82, 'font-size': 12, fill: 'var(--muted)' }, 'logical mask: keep positions with TRUE'));
      } else {
        const cw = Math.min(70, (W - 60) / 5), x0 = 50, y0 = 60;
        for (let c = 0; c < 5; c++) s.appendChild(SG.svg('text', { x: x0 + c * cw + cw / 2, y: y0 - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }, '[,' + (c + 1) + ']'));
        for (let r = 0; r < 2; r++) {
          s.appendChild(SG.svg('text', { x: x0 - 6, y: y0 + r * 44 + 26, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }, '[' + (r + 1) + ',]'));
          for (let c = 0; c < 5; c++) {
            const k = c * 2 + r, on = sel.has(k);
            s.appendChild(SG.svg('rect', { x: x0 + c * cw + 1, y: y0 + r * 44, width: cw - 2, height: 40, rx: 4, fill: on ? 'var(--accent)' : 'var(--panel)', stroke: 'var(--grid)' }));
            s.appendChild(SG.svg('text', { x: x0 + c * cw + cw / 2, y: y0 + r * 44 + 25, 'text-anchor': 'middle', 'font-size': 14, fill: on ? 'var(--bg)' : 'var(--ink)', 'font-weight': on ? 700 : 400 }, String(v[k])));
          }
        }
        s.appendChild(SG.svg('text', { x: 10, y: y0 + 110, 'font-size': 12, fill: 'var(--muted)' }, 'm[row, col]: empty index = "all of them"'));
      }
      const out = ex.sel.map(i => v[i]).join(' ');
      s.appendChild(SG.svg('text', { x: 10, y: H - 40, 'font-size': 14, fill: 'var(--ink)', 'font-family': 'monospace' }, '> ' + cur));
      s.appendChild(SG.svg('text', { x: 10, y: H - 16, 'font-size': 14, fill: 'var(--ink)', 'font-family': 'monospace' }, '#> [1] ' + out));
    }, { height: 250, label: 'indexing playground' });
    el.appendChild(SG.controls(SG.select({ label: 'Expression', value: cur, options: Object.keys(EX).map(k => ({ value: k, label: k })), onChange: x => { cur = x; f.redraw(); } })));
    return () => f.destroy();
  }

  // 3. Data-frame indexing on mpg sample
  function vizDfIndex(el, SG) {
    const df = MPG.slice(0, 12);
    const EX = {
      'df[3, ]': { rows: [2], cols: null, out: 'one row, all columns' },
      'df[, "hwy"]  (same as df$hwy)': { rows: 'all', cols: ['hwy'], out: 'a vector of 12 numbers' },
      'df[[2]]  (2nd column = model)': { rows: 'all', cols: ['model'], out: 'a character vector' },
      'df[3, 1]': { rows: [2], cols: ['manufacturer'], out: '"audi"' },
      'df[1:3, 2:3]': { rows: [0, 1, 2], cols: ['model', 'displ'], out: 'a 3 x 2 data frame' },
      'df[df$hwy > 25, c("model", "hwy")]': { rows: 'hwy', cols: ['model', 'hwy'], out: 'rows where the logical mask is TRUE, 2 columns' },
      'df[df$manufacturer == "dodge", ]': { rows: 'dodge', cols: null, out: 'all dodge rows' }
    };
    let cur = 'df[df$hwy > 25, c("model", "hwy")]';
    const holder = SG.h('div');
    function render() {
      const ex = EX[cur];
      let rows = ex.rows;
      if (rows === 'all') rows = df.map((_, i) => i);
      else if (rows === 'hwy') rows = df.map((r, i) => r.hwy > 25 ? i : -1).filter(i => i >= 0);
      else if (rows === 'dodge') rows = df.map((r, i) => r.manufacturer === 'dodge' ? i : -1).filter(i => i >= 0);
      const hr = new Set(rows);
      holder.innerHTML = '';
      holder.appendChild(pre(SG, 'df <- mpg_sample[1:12, ]   # first 12 rows of the embedded sample\n> ' + cur + '\n# result: ' + ex.out + ' (' + rows.length + ' row(s) x ' + (ex.cols ? ex.cols.length : 8) + ' col(s))'));
      if (ex.rows === 'hwy') holder.appendChild(pre(SG, 'df$hwy > 25  ->  ' + df.map(r => r.hwy > 25 ? 'T' : 'F').join(' ')));
      holder.appendChild(tbl(SG, MPG_COLS, df, { hlRows: hr, hlCols: ex.cols ? new Set(ex.cols) : null, dimRows: new Set(df.map((_, i) => i).filter(i => !hr.has(i))) }));
    }
    el.appendChild(SG.controls(SG.select({ label: 'Expression', value: cur, options: Object.keys(EX).map(k => ({ value: k, label: k })), onChange: x => { cur = x; render(); } })));
    el.appendChild(holder); render();
  }

  // 4. dplyr pipeline machine
  function vizPipeline(el, SG) {
    let rec = 'all', step = 0;
    const LENS = {
      plain: { filter: 'keep rows', select: 'keep columns', mutate: 'add column', arrange: 'sort rows', slice_head: 'take first n', group_by: 'tag groups', summarise: 'collapse groups' },
      food: { filter: 'only ripe ones', select: 'only these labels', mutate: 'new cost/portion col', arrange: 'line up by freshness', slice_head: 'take top n jars', group_by: 'sort onto shelves', summarise: 'one line per shelf' },
      football: { filter: 'only WRs', select: 'only these stat cols', mutate: 'yards per catch', arrange: 'rank by yards', slice_head: 'top n of depth chart', group_by: 'split by team', summarise: 'team averages' }
    };
    const strip = SG.fig(el, (s, W, H) => {
      const steps = RECIPES[rec].steps, n = steps.length + 1, bw = (W - 20) / n, small = W < 520;
      const L = LENS[SG.lens()] || LENS.plain;
      s.appendChild(SG.svg('line', { x1: 10, y1: 40, x2: W - 10, y2: 40, stroke: 'var(--grid)', 'stroke-width': 6, 'stroke-dasharray': '10 6' }));
      for (let i = 0; i < n; i++) {
        const x = 10 + i * bw + bw / 2, done = i <= step, verb = i === 0 ? 'mpg' : steps[i - 1][0].split('(')[0];
        s.appendChild(SG.svg('circle', { cx: x, cy: 40, r: small ? 12 : 16, fill: i === step ? 'var(--accent)' : done ? 'var(--good)' : 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': 1 }));
        s.appendChild(SG.svg('text', { x, y: 45, 'text-anchor': 'middle', 'font-size': 12, fill: done ? 'var(--bg)' : 'var(--ink)' }, String(i)));
        s.appendChild(SG.svg('text', { x, y: 74, 'text-anchor': 'middle', 'font-size': small ? 10 : 12, fill: 'var(--ink)', 'font-weight': i === step ? 700 : 400 }, small ? verb.slice(0, 8) : verb));
        if (i > 0 && !small) s.appendChild(SG.svg('text', { x, y: 92, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, L[verb] || ''));
      }
      const lensTxt = { food: 'pantry sheet riding the kitchen conveyor (%>%)', football: 'a drive: each verb is the next play (%>%)', plain: 'each %>% hands the table to the next verb' }[SG.lens()] || '';
      s.appendChild(SG.svg('text', { x: 10, y: 14, 'font-size': 12, fill: 'var(--muted)' }, lensTxt));
    }, { height: 104, label: 'pipeline stations' });
    const holder = SG.h('div');
    function state() { let s = { cols: MPG_COLS.slice(), rows: MPG.slice(), groups: null }; RECIPES[rec].steps.slice(0, step).forEach(st => { s = st[1](s); }); return s; }
    function render() {
      strip.redraw();
      const steps = RECIPES[rec].steps, s = state();
      const lines = ['mpg_sample %>%'].concat(steps.map((st, i) => '  ' + st[0] + (i < steps.length - 1 ? ' %>%' : '') + (i === step - 1 ? '    <-- just ran' : '')));
      holder.innerHTML = '';
      holder.appendChild(pre(SG, lines.join('\n')));
      holder.appendChild(SG.h('div', { style: { fontSize: '13px', color: 'var(--muted)' } },
        '# A tibble: ' + s.rows.length + ' x ' + s.cols.length + (s.groups ? '   # Groups: ' + s.groups + ' [' + uniq(s.rows.map(r => r[s.groups])).length + ']  (rows colour-coded by group; data unchanged!)' : '') + '   — SAMPLE of 26 mpg rows, not the full 234'));
      holder.appendChild(tbl(SG, s.cols, s.rows, { groupCol: s.groups }));
    }
    el.appendChild(SG.controls(
      SG.select({ label: 'Pipeline', value: rec, options: Object.keys(RECIPES).map(k => ({ value: k, label: RECIPES[k].label })), onChange: v => { rec = v; step = 0; render(); } }),
      SG.button('◀ Back', () => { if (step > 0) { step--; render(); } }, { kind: 'ghost' }),
      SG.button('Next step ▶', () => { if (step < RECIPES[rec].steps.length) { step++; render(); } }, { kind: 'primary' }),
      SG.button('Run all', () => { step = RECIPES[rec].steps.length; render(); }, { kind: 'ghost' })));
    el.appendChild(holder); render();
    const un = SG.onLens(() => strip.redraw());
    return () => { un(); strip.destroy(); };
  }

  // 5. group_by + summarise visual
  function vizGroup(el, SG) {
    let g = 'class', v = 'hwy', fn = 'mean', collapsed = false;
    const FN = { mean: a => mean(a), median: a => { const s = a.slice().sort((x, y) => x - y); return quant(s, 0.5); }, min: a => Math.min(...a), max: a => Math.max(...a), 'n()': a => a.length };
    const out = SG.h('div');
    const f = SG.fig(el, (s, W, H) => {
      const lv = sortLv(MPG.map(r => r[g])), small = W < 520;
      const m = { l: 40, r: 10, t: 20, b: 50 }, bw = (W - m.l - m.r) / lv.length;
      const isN = fn === 'n()';
      const vals = MPG.map(r => r[v]);
      const ymax = isN ? Math.max(...lv.map(k => MPG.filter(r => r[g] === k).length)) + 1 : Math.max(...vals) + 2;
      const ymin = isN ? 0 : Math.min(...vals) - 2;
      const y = SG.scale([ymin, ymax], [H - m.b, m.t]);
      for (let t = Math.ceil(ymin / 5) * 5; t <= ymax; t += (isN ? 1 : 5)) {
        s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), stroke: 'var(--grid)' }));
        s.appendChild(SG.svg('text', { x: m.l - 4, y: y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }, String(t)));
      }
      const r = SG.rng(7);
      lv.forEach((k, i) => {
        const cx = m.l + i * bw + bw / 2, sub = MPG.filter(rr => rr[g] === k), col = SG.color(i + 1);
        const stat = FN[fn](sub.map(rr => rr[v]));
        if (!collapsed) {
          sub.forEach((rr, j) => { const yy = isN ? y(j + 0.5) : y(rr[v]); s.appendChild(SG.svg('circle', { cx: cx + (r() - 0.5) * bw * 0.5, cy: yy, r: 4, fill: col, opacity: 0.8 })); });
          if (!isN) s.appendChild(SG.svg('line', { x1: cx - bw * 0.35, x2: cx + bw * 0.35, y1: y(stat), y2: y(stat), stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
        } else {
          if (isN) s.appendChild(SG.svg('rect', { x: cx - bw * 0.3, y: y(stat), width: bw * 0.6, height: y(0) - y(stat), fill: col }));
          else s.appendChild(SG.svg('circle', { cx, cy: y(stat), r: 9, fill: col, stroke: 'var(--ink)' }));
          s.appendChild(SG.svg('text', { x: cx, y: y(stat) - 13, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, SG.fmt(stat, 1)));
        }
        const lab = small ? String(k).slice(0, 4) : String(k).slice(0, 10);
        s.appendChild(SG.svg('text', { x: cx, y: H - m.b + 16, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, lab));
      });
      s.appendChild(SG.svg('text', { x: 6, y: 13, 'font-size': 12, fill: 'var(--muted)' }, isN ? 'rows per group' : v + (collapsed ? ' → ' + fn + ' per group' : ' (dots = rows, dashed = ' + fn + ')')));
      s.appendChild(SG.svg('text', { x: W / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }, collapsed ? 'after summarise(): one row per group' : 'after group_by(): rows only tagged — still ' + MPG.length + ' rows'));
      // tibble text
      const nm = isN ? 'n' : fn + '_' + v;
      const lines = ['mpg_sample %>%', '  group_by(' + g + ') %>%', '  summarise(' + nm + ' = ' + (isN ? 'n()' : fn + '(' + v + ')') + ') %>%', '  ungroup()', '#> # A tibble: ' + lv.length + ' x 2'];
      lv.forEach(k => lines.push('#> ' + String(k).padEnd(12) + ' ' + SG.fmt(FN[fn](MPG.filter(rr => rr[g] === k).map(rr => rr[v])), 2)));
      out.innerHTML = ''; out.appendChild(pre(SG, lines.join('\n')));
    }, { height: 320, label: 'group_by summarise' });
    let btn;
    el.appendChild(SG.controls(
      SG.select({ label: 'group_by', value: g, options: ['class', 'cyl', 'year', 'manufacturer'].map(x => ({ value: x, label: x })), onChange: x => { g = x; f.redraw(); } }),
      SG.select({ label: 'variable', value: v, options: ['hwy', 'cty', 'displ'].map(x => ({ value: x, label: x })), onChange: x => { v = x; f.redraw(); } }),
      SG.select({ label: 'summary fn', value: fn, options: Object.keys(FN).map(x => ({ value: x, label: x })), onChange: x => { fn = x; f.redraw(); } }),
      btn = SG.button('summarise() ▶', () => { collapsed = !collapsed; btn.textContent = collapsed ? '◀ back to rows' : 'summarise() ▶'; f.redraw(); }, { kind: 'primary' })));
    el.appendChild(out);
    return () => f.destroy();
  }

  // 6. pivot_longer / pivot_wider
  function vizPivot(el, SG) {
    const wide = [[1, 'M', 7.9, 12.3, 10.7], [2, 'F', 6.3, 10.6, 11.1], [3, 'F', 9.5, 13.1, 13.8], [4, 'M', 11.5, 13.4, 12.9]];
    const conds = ['control', 'cond1', 'cond2'];
    let long = false;
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520;
      const cols = long ? ['subject', 'sex', 'condition', 'measurement'] : ['subject', 'sex', 'control', 'cond1', 'cond2'];
      const rows = long ? wide.flatMap(r => conds.map((c, j) => [r[0], r[1], c, r[2 + j], j])) : wide.map(r => r.concat([-1]));
      const cw = Math.min(110, (W - 20) / cols.length), rh = Math.min(20, (H - 50) / (rows.length + 1));
      s.appendChild(SG.svg('text', { x: 10, y: 14, 'font-size': 12, fill: 'var(--muted)' }, long ? 'new_long: 12 x 4 (one row per subject × condition)' : 'old_wide: 4 x 5 (conditions spread over columns)'));
      cols.forEach((c, i) => {
        const ci = conds.indexOf(c);
        s.appendChild(SG.svg('rect', { x: 10 + i * cw, y: 22, width: cw - 2, height: rh, fill: ci >= 0 ? SG.color(ci + 1) : 'var(--panel)', opacity: ci >= 0 ? 0.85 : 1, stroke: 'var(--grid)' }));
        s.appendChild(SG.svg('text', { x: 10 + i * cw + 4, y: 22 + rh - 5, 'font-size': small ? 10 : 12, fill: ci >= 0 ? 'var(--bg)' : 'var(--ink)', 'font-weight': 700 }, c));
      });
      rows.forEach((r, k) => {
        const yy = 22 + (k + 1) * rh;
        cols.forEach((c, i) => {
          let ci = -1;
          if (!long && i >= 2) ci = i - 2;
          if (long && i >= 2) ci = r[4];
          s.appendChild(SG.svg('rect', { x: 10 + i * cw, y: yy, width: cw - 2, height: rh - 1, fill: ci >= 0 ? SG.color(ci + 1) : 'var(--panel)', opacity: ci >= 0 ? 0.3 : 1 }));
          s.appendChild(SG.svg('text', { x: 10 + i * cw + 4, y: yy + rh - 6, 'font-size': small ? 10 : 12, fill: 'var(--ink)' }, String(r[i])));
        });
      });
    }, { height: 300, label: 'pivot' });
    const code = pre(SG, '');
    const setCode = () => { code.textContent = long ? 'new_long <- old_wide %>%\n  pivot_longer(control:cond2, names_to = "condition", values_to = "measurement")' : 'new_wide <- new_long %>%\n  pivot_wider(names_from = "condition", values_from = "measurement")'; };
    let b;
    el.appendChild(SG.controls(b = SG.button('pivot_longer() ▶', () => { long = !long; b.textContent = long ? '◀ pivot_wider()' : 'pivot_longer() ▶'; setCode(); f.redraw(); }, { kind: 'primary' })));
    el.appendChild(code); setCode();
    return () => f.destroy();
  }

  // 7. ggplot grammar-of-graphics builder
  function vizGG(el, SG) {
    const st = { x: 'displ', y: 'hwy', col: 'class', geom: 'point', pos: 'stack', facet: 'none' };
    const CAT = new Set(['class', 'manufacturer', 'cyl', 'year']);
    const msg = SG.h('div', { style: { fontSize: '13px', color: 'var(--muted)', margin: '4px 0' } });
    const code = pre(SG, '');
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520;
      const geom = st.geom, xCat = CAT.has(st.x) || geom === 'bar';
      let note = '';
      const panels = st.facet === 'none' ? [null] : sortLv(MPG.map(r => r[st.facet]));
      const colLv = st.col === 'none' ? [null] : sortLv(MPG.map(r => r[st.col]));
      const colOf = r => st.col === 'none' ? 'var(--c1)' : SG.color(colLv.indexOf(r[st.col]) + 1);
      const legendW = st.col === 'none' || small ? 0 : 92;
      const m = { l: 44, r: 8 + legendW, t: 22, b: 44 };
      const pw = (W - m.l - m.r) / panels.length;
      const usesY = geom === 'point' || geom === 'jitter' || geom === 'boxplot';
      if ((geom === 'boxplot') && !xCat) note = 'geom_boxplot() wants a categorical x — pick class/cyl/year/manufacturer.';
      if ((geom === 'histogram') && xCat) note = 'geom_histogram() needs a continuous x (for a categorical x use geom_bar()).';
      if ((geom === 'bar' || geom === 'histogram') && st.y) note = note || 'geom_bar()/geom_histogram() compute y = count themselves (stat), the y aesthetic is dropped.';
      // compute y-domain
      let ymin = 0, ymax = 1, xLv = xCat ? sortLv(MPG.map(r => r[st.x])) : null;
      const xs = MPG.map(r => r[st.x]);
      const xmin = xCat ? 0 : Math.min(...xs), xmax = xCat ? 1 : Math.max(...xs);
      const bins = 8, bwid = (xmax - xmin) / bins || 1;
      const binOf = x => Math.min(bins - 1, Math.floor((x - xmin) / bwid));
      function counts(rows) { // returns [{key, segs:[{lv,n}]}]
        const keys = geom === 'bar' ? xLv : Array.from({ length: bins }, (_, i) => i);
        return keys.map(k => ({ k, segs: colLv.map(cl => ({ cl, n: rows.filter(r => (geom === 'bar' ? r[st.x] === k : binOf(r[st.x]) === k) && (cl === null || r[st.col] === cl)).length })) }));
      }
      if (usesY) { const ys = MPG.map(r => r[st.y]); ymin = Math.min(...ys); ymax = Math.max(...ys); const pad = (ymax - ymin) * 0.08; ymin -= pad; ymax += pad; }
      else if ((geom === 'bar' && xCat) || (geom === 'histogram' && !xCat)) {
        ymax = st.pos === 'fill' ? 1 : Math.max(...panels.flatMap(p => counts(MPG.filter(r => p === null || r[st.facet] === p)).map(c => st.pos === 'dodge' ? Math.max(...c.segs.map(z => z.n)) : c.segs.reduce((a, z) => a + z.n, 0)))) + 1;
      }
      const y = SG.scale([ymin, ymax], [H - m.b, m.t]);
      const nt = 5;
      for (let i = 0; i <= nt; i++) {
        const t = ymin + (ymax - ymin) * i / nt;
        s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(t), y2: y(t), stroke: 'var(--grid)' }));
        s.appendChild(SG.svg('text', { x: m.l - 4, y: y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }, SG.fmt(t, ymax <= 1.01 ? 2 : 0)));
      }
      s.appendChild(SG.svg('text', { x: 12, y: (H - m.b + m.t) / 2, 'font-size': 12, fill: 'var(--ink)', transform: `rotate(-90 12 ${(H - m.b + m.t) / 2})`, 'text-anchor': 'middle' }, usesY ? st.y : (st.pos === 'fill' ? 'proportion' : 'count')));
      s.appendChild(SG.svg('text', { x: m.l + (W - m.l - m.r) / 2, y: H - 4, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, st.x));
      const rng = SG.rng(3);
      panels.forEach((p, pi) => {
        const px0 = m.l + pi * pw + 4, px1 = m.l + (pi + 1) * pw - 4;
        const rows = MPG.filter(r => p === null || r[st.facet] === p);
        if (p !== null) { s.appendChild(SG.svg('rect', { x: px0, y: 2, width: px1 - px0, height: 16, fill: 'var(--panel)', stroke: 'var(--grid)' })); s.appendChild(SG.svg('text', { x: (px0 + px1) / 2, y: 14, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, String(p))); }
        s.appendChild(SG.svg('rect', { x: px0, y: m.t, width: px1 - px0, height: H - m.b - m.t, fill: 'none', stroke: 'var(--grid)' }));
        if (note && (note.startsWith('geom_box') || note.startsWith('geom_hist'))) return;
        const bandW = xCat ? (px1 - px0) / xLv.length : 0;
        const xc = xCat ? (k => px0 + (xLv.indexOf(k) + 0.5) * bandW) : SG.scale([xmin - (xmax - xmin) * 0.05, xmax + (xmax - xmin) * 0.05], [px0, px1]);
        if (xCat) xLv.forEach(k => { const lab = String(k); s.appendChild(SG.svg('text', { x: xc(k), y: H - m.b + 14, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, (small || panels.length > 1 || xLv.length > 7) ? lab.slice(0, 3) : lab)); });
        else for (let i = 0; i <= 4; i++) { const t = xmin + (xmax - xmin) * i / 4; if (small && i % 2) continue; s.appendChild(SG.svg('text', { x: xc(t), y: H - m.b + 14, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, SG.fmt(t, 1))); }
        if (geom === 'point' || geom === 'jitter') {
          rows.forEach(r => {
            const jx = geom === 'jitter' ? (rng() - 0.5) * (xCat ? bandW * 0.6 : (px1 - px0) * 0.03) : 0;
            const jy = geom === 'jitter' ? (rng() - 0.5) * (ymax - ymin) * 0.03 : 0;
            s.appendChild(SG.svg('circle', { cx: xc(r[st.x]) + jx, cy: y(r[st.y] + jy), r: 4.5, fill: colOf(r), opacity: 0.85, stroke: 'var(--bg)' }));
          });
        } else if (geom === 'boxplot') {
          const groups = st.col === 'none' || st.col === st.x ? [null] : colLv;
          xLv.forEach(k => {
            groups.forEach((cl, gi) => {
              const sub = rows.filter(r => r[st.x] === k && (cl === null || r[st.col] === cl)).map(r => r[st.y]).sort((a, b) => a - b);
              if (!sub.length) return;
              const w = bandW * 0.7 / groups.length, cx = xc(k) - bandW * 0.35 + w * (gi + 0.5);
              const q1 = quant(sub, 0.25), q2 = quant(sub, 0.5), q3 = quant(sub, 0.75), iqr = q3 - q1;
              const lo = Math.min(...sub.filter(v => v >= q1 - 1.5 * iqr)), hi = Math.max(...sub.filter(v => v <= q3 + 1.5 * iqr));
              const fill = cl === null ? (st.col === st.x ? SG.color(colLv.indexOf(k) + 1) : 'var(--panel)') : SG.color(gi + 1);
              s.appendChild(SG.svg('line', { x1: cx, x2: cx, y1: y(lo), y2: y(hi), stroke: 'var(--ink)' }));
              s.appendChild(SG.svg('rect', { x: cx - w * 0.4, y: y(q3), width: w * 0.8, height: Math.max(1, y(q1) - y(q3)), fill, 'fill-opacity': 0.6, stroke: 'var(--ink)' }));
              s.appendChild(SG.svg('line', { x1: cx - w * 0.4, x2: cx + w * 0.4, y1: y(q2), y2: y(q2), stroke: 'var(--ink)', 'stroke-width': 2.5 }));
              sub.filter(v => v < lo || v > hi).forEach(v => s.appendChild(SG.svg('circle', { cx, cy: y(v), r: 3, fill: 'var(--ink)' })));
            });
          });
        } else {
          const cs = counts(rows);
          cs.forEach(c => {
            const tot = c.segs.reduce((a, z) => a + z.n, 0) || 1;
            let x0, w;
            if (geom === 'bar') { w = bandW * 0.8; x0 = xc(c.k) - w / 2; } else { const sc = xc; x0 = sc(xmin + c.k * bwid); w = sc(xmin + (c.k + 1) * bwid) - x0 - 1; }
            let acc = 0;
            c.segs.forEach((z, si) => {
              if (!z.n) return;
              const fill = z.cl === null ? 'var(--c1)' : SG.color(si + 1);
              if (st.pos === 'dodge') { const ww = w / c.segs.length; s.appendChild(SG.svg('rect', { x: x0 + si * ww, y: y(z.n), width: Math.max(1, ww - 1), height: y(0) - y(z.n), fill })); }
              else { const v0 = st.pos === 'fill' ? acc / tot : acc, v1 = st.pos === 'fill' ? (acc + z.n) / tot : acc + z.n; s.appendChild(SG.svg('rect', { x: x0, y: y(v1), width: w, height: y(v0) - y(v1), fill, stroke: 'var(--bg)' })); acc += z.n; }
            });
          });
        }
      });
      if (legendW) {
        s.appendChild(SG.svg('text', { x: W - legendW + 4, y: m.t + 10, 'font-size': 12, fill: 'var(--ink)', 'font-weight': 700 }, st.col));
        colLv.forEach((cl, i) => { s.appendChild(SG.svg('rect', { x: W - legendW + 4, y: m.t + 18 + i * 17, width: 11, height: 11, fill: SG.color(i + 1) })); s.appendChild(SG.svg('text', { x: W - legendW + 20, y: m.t + 28 + i * 17, 'font-size': 12, fill: 'var(--ink)' }, String(cl).slice(0, 10))); });
      }
      const aes = ['x = ' + st.x].concat(usesY ? ['y = ' + st.y] : []).concat(st.col === 'none' ? [] : [((geom === 'point' || geom === 'jitter') ? 'colour' : 'fill') + ' = ' + st.col]);
      const gcall = geom === 'bar' || geom === 'histogram' ? 'geom_' + geom + '(' + (st.pos !== 'stack' ? 'position = "' + st.pos + '"' : '') + ')' : 'geom_' + geom + '()';
      code.textContent = 'ggplot(data = mpg, mapping = aes(' + aes.join(', ') + ')) +\n  ' + gcall + (st.facet !== 'none' ? ' +\n  facet_wrap(~ ' + st.facet + ')' : '') + '\n# drawn from the 26-row SAMPLE' + (st.col === 'cyl' || st.col === 'year' ? '\n# (in real R use factor(' + st.col + ') to get discrete colours)' : '');
      msg.textContent = note || 'Layers: data → aes() mapping → geom → (facets). Change one control = change one grammar component.';
    }, { height: 340, label: 'ggplot builder' });
    const sel = (label, key, opts) => SG.select({ label, value: st[key], options: opts.map(o => ({ value: o, label: o })), onChange: v => { st[key] = v; f.redraw(); } });
    el.appendChild(SG.controls(sel('x', 'x', ['displ', 'cty', 'hwy', 'class', 'cyl', 'year', 'manufacturer']), sel('y', 'y', ['hwy', 'cty', 'displ']),
      sel('colour / fill', 'col', ['none', 'class', 'cyl', 'year']), sel('geom', 'geom', ['point', 'jitter', 'boxplot', 'bar', 'histogram']),
      sel('bar position', 'pos', ['stack', 'dodge', 'fill']), sel('facet_wrap', 'facet', ['none', 'year', 'cyl'])));
    el.appendChild(msg); el.appendChild(code);
    return () => f.destroy();
  }

  // 8. Tut 00 full-data results (from the official solution output)
  function vizTutResults(el, SG) {
    const F = [['honda', 32.6], ['volkswagen', 29.2], ['hyundai', 26.9], ['audi', 26.4], ['pontiac', 26.4], ['subaru', 25.6], ['toyota', 24.9], ['nissan', 24.6], ['chevrolet', 21.9], ['ford', 19.4], ['mercury', 18], ['dodge', 17.9], ['jeep', 17.6], ['lincoln', 17], ['land rover', 16.5]];
    const G = [['2seater', 5, 15.4], ['compact', 47, 20.1], ['midsize', 41, 18.8], ['minivan', 11, 15.8], ['pickup', 33, 13], ['subcompact', 35, 20.4], ['suv', 62, 13.5]];
    let which = 'f', revealed = false;
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520;
      const data = which === 'f' ? F.map(d => [d[0], d[1]]) : which === 'gn' ? G.map(d => [d[0], d[1]]) : G.map(d => [d[0], d[2]]);
      const lab = which === 'f' ? 'avg_hwy (desc)' : which === 'gn' ? 'n_cars' : 'avg_cty';
      const m = { l: small ? 80 : 100, r: 40, t: 24, b: 10 }, rh = (H - m.t - m.b) / data.length;
      const x = SG.scale([0, Math.max(...data.map(d => d[1])) * 1.05], [m.l, W - m.r]);
      s.appendChild(SG.svg('text', { x: 6, y: 15, 'font-size': 12, fill: 'var(--muted)' }, 'FULL mpg (234 rows), values from the official solution — ' + lab));
      data.forEach((d, i) => {
        const yy = m.t + i * rh;
        s.appendChild(SG.svg('text', { x: m.l - 6, y: yy + rh * 0.7, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--ink)' }, d[0]));
        if (!revealed) { s.appendChild(SG.svg('text', { x: m.l + 6, y: yy + rh * 0.7, 'font-size': 12, fill: 'var(--muted)' }, '?')); return; }
        s.appendChild(SG.svg('rect', { x: m.l, y: yy + 2, width: x(d[1]) - m.l, height: rh - 4, fill: SG.color(which === 'f' ? 1 : 2), rx: 2 }));
        s.appendChild(SG.svg('text', { x: x(d[1]) + 4, y: yy + rh * 0.7, 'font-size': 12, fill: 'var(--ink)' }, String(d[1])));
      });
    }, { height: 360, label: 'tutorial results' });
    let b;
    el.appendChild(SG.controls(
      SG.select({ label: 'Result', value: which, options: [{ value: 'f', label: '(f) avg_hwy by manufacturer' }, { value: 'gn', label: '(g) n_cars by class' }, { value: 'gc', label: '(g) avg_cty by class' }], onChange: v => { which = v; revealed = false; b.textContent = 'Reveal'; f.redraw(); } }),
      b = SG.button('Reveal', () => { revealed = !revealed; b.textContent = revealed ? 'Hide' : 'Reveal'; f.redraw(); }, { kind: 'primary' })));
    return () => f.destroy();
  }

  /* ================= v3: NEW CHARTS + LENS VISUALS ================= */
  const sfx = (SG, n) => { if (SG.sfx && !SG.sfx.muted()) SG.sfx.play(n); };
  function sceneMissing(el, SG, txt) { el.appendChild(SG.h('div', { class: 'note' }, 'Illustrated scene kit not loaded. ' + txt)); }
  function fadeIn(node) { if (window.d3 && node) { try { window.d3.select(node).attr('opacity', 0).transition().duration(350).attr('opacity', 1); } catch (e) { /* plain SVG already drawn */ } } }

  // N1. Vector recycling, element by element
  function vizRecycle(el, SG) {
    const X = [1, 2, 3, 4, 5, 6];
    const YS = { '100': [100], 'c(10, 20)': [10, 20], 'c(10, 20, 30)': [10, 20, 30], 'c(10, 20, 30, 40)': [10, 20, 30, 40] };
    let yk = 'c(10, 20)', k = 0, timer = null;
    const out = SG.h('div');
    const f = SG.fig(el, (s, W, H) => {
      const Y = YS[yk], n = X.length, m = Y.length, small = W < 520;
      const lx = small ? 34 : 70, cw = Math.min(70, (W - lx - 10) / n), ch = 36;
      const rowsY = [34, 104, 184];
      const labs = small ? ['x', 'y', 'x+y'] : ['x = 1:6', 'y = ' + (m === 1 ? '100' : 'y'), 'x + y'];
      labs.forEach((t, r) => s.appendChild(SG.svg('text', { x: lx - 6, y: rowsY[r] + 23, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--ink)' }, t)));
      for (let i = 0; i < n; i++) {
        const x0 = lx + i * cw, yi = i % m, orig = i < m, on = i < k, cur = i === k - 1;
        s.appendChild(SG.svg('text', { x: x0 + cw / 2, y: rowsY[0] - 6, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, '[' + (i + 1) + ']'));
        s.appendChild(SG.svg('rect', { x: x0 + 2, y: rowsY[0], width: cw - 4, height: ch, rx: 5, fill: cur ? 'var(--accent)' : 'var(--panel)', stroke: 'var(--c1)', 'stroke-width': 2 }));
        s.appendChild(SG.svg('text', { x: x0 + cw / 2, y: rowsY[0] + 23, 'text-anchor': 'middle', 'font-size': 14, fill: cur ? 'var(--bg)' : 'var(--ink)' }, String(X[i])));
        s.appendChild(SG.svg('rect', { x: x0 + 2, y: rowsY[1], width: cw - 4, height: ch, rx: 5, fill: cur ? 'var(--accent)' : 'var(--panel)', stroke: 'var(--c2)', 'stroke-width': 2, 'stroke-dasharray': orig ? 'none' : '5 3', opacity: orig ? 1 : 0.75 }));
        s.appendChild(SG.svg('text', { x: x0 + cw / 2, y: rowsY[1] + 23, 'text-anchor': 'middle', 'font-size': 14, fill: cur ? 'var(--bg)' : 'var(--ink)' }, String(Y[yi])));
        s.appendChild(SG.svg('text', { x: x0 + cw / 2, y: rowsY[1] + ch + 13, 'text-anchor': 'middle', 'font-size': 10, fill: orig ? 'var(--muted)' : 'var(--c2)' }, orig ? 'y[' + (yi + 1) + ']' : '↻ y[' + (yi + 1) + ']'));
        if (on) {
          const r = SG.svg('rect', { x: x0 + 2, y: rowsY[2], width: cw - 4, height: ch, rx: 5, fill: 'var(--c3)', opacity: 0.9 });
          const t = SG.svg('text', { x: x0 + cw / 2, y: rowsY[2] + 23, 'text-anchor': 'middle', 'font-size': 14, fill: 'var(--bg)', 'font-weight': 700 }, String(X[i] + Y[yi]));
          s.appendChild(r); s.appendChild(t);
          if (cur) { fadeIn(r); fadeIn(t); s.appendChild(SG.svg('path', { d: 'M' + (x0 + cw / 2) + ',' + (rowsY[1] + ch + 16) + ' L' + (x0 + cw / 2) + ',' + (rowsY[2] - 2), stroke: 'var(--accent)', 'stroke-width': 2 })); }
        } else s.appendChild(SG.svg('rect', { x: x0 + 2, y: rowsY[2], width: cw - 4, height: ch, rx: 5, fill: 'none', stroke: 'var(--grid)', 'stroke-dasharray': '3 3' }));
      }
      const warn = n % m !== 0;
      s.appendChild(SG.svg('text', { x: 10, y: H - 12, 'font-size': 12, fill: warn ? 'var(--bad)' : 'var(--muted)' },
        warn ? (small ? '6 is not a multiple of ' + m + ' → warning' : 'length 6 is not a multiple of ' + m + ' → result still has length 6, but R warns') : (small ? 'y recycled ' + (n / m) + '×' : 'y is recycled ' + (n / m) + '× to length max(6, ' + m + ') = 6')));
      const lines = ['x <- 1:6', 'x + ' + yk, '#> [1] ' + X.map((v, i) => v + Y[i % m]).join(' ')];
      if (warn) lines.push('#> Warning message: longer object length is not a multiple of shorter object length');
      out.innerHTML = ''; out.appendChild(pre(SG, lines.join('\n')));
    }, { height: 260, label: 'vector recycling' });
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    el.appendChild(SG.controls(
      SG.select({ label: 'y', value: yk, options: Object.keys(YS).map(v => ({ value: v, label: v })), onChange: v => { stop(); yk = v; k = 0; f.redraw(); } }),
      SG.button('Next element ▶', () => { stop(); if (k < 6) { k++; sfx(SG, 'click'); f.redraw(); } }, { kind: 'primary' }),
      SG.button('Play', () => { stop(); k = 0; f.redraw(); timer = setInterval(() => { if (k >= 6) { stop(); return; } k++; f.redraw(); }, 550); }, { kind: 'ghost' }),
      SG.button('Reset', () => { stop(); k = 0; f.redraw(); }, { kind: 'ghost' })));
    el.appendChild(out);
    return () => { stop(); f.destroy(); };
  }

  // N2. Factor = integer codes + a levels table
  function vizFactor(el, SG) {
    const x = ['low', 'high', 'medium', 'low', 'high', 'low'];
    const MODES = {
      plain: { label: 'factor(x)', call: 'factor(x)', lv: ['high', 'low', 'medium'], ord: false },
      lv: { label: 'factor(x, levels = c("low", "medium", "high"))', call: 'factor(x, levels = c("low", "medium", "high"))', lv: ['low', 'medium', 'high'], ord: false },
      ord: { label: '… levels = …, ordered = TRUE', call: 'factor(x, levels = c("low", "medium", "high"), ordered = TRUE)', lv: ['low', 'medium', 'high'], ord: true }
    };
    let mode = 'plain';
    const out = SG.h('div');
    const f = SG.fig(el, (s, W, H) => {
      const M = MODES[mode], small = W < 520, n = x.length;
      const cw = Math.min(90, (W - 20) / n), x0 = (W - cw * n) / 2;
      const yTop = 28, yLv = 130, yCode = 222;
      const codes = x.map(v => M.lv.indexOf(v) + 1);
      s.appendChild(SG.svg('text', { x: 10, y: 14, 'font-size': 12, fill: 'var(--muted)' }, small ? 'what you see: the labels' : 'what you see: x (character labels)'));
      const lw = Math.min(120, (W - 20) / 3 - 10), lx0 = (W - (lw + 10) * 3 + 10) / 2;
      const lvX = j => lx0 + j * (lw + 10) + lw / 2;
      x.forEach((v, i) => {
        const cx = x0 + i * cw + cw / 2, j = M.lv.indexOf(v);
        s.appendChild(SG.svg('path', { d: 'M' + cx + ',' + (yTop + 30) + ' C' + cx + ',' + (yLv - 30) + ' ' + lvX(j) + ',' + (yTop + 60) + ' ' + lvX(j) + ',' + (yLv - 2), fill: 'none', stroke: SG.color(j + 1), 'stroke-width': 1.5, opacity: 0.7 }));
        s.appendChild(SG.svg('path', { d: 'M' + lvX(j) + ',' + (yLv + 46) + ' C' + lvX(j) + ',' + (yCode - 20) + ' ' + cx + ',' + (yLv + 60) + ' ' + cx + ',' + (yCode - 2), fill: 'none', stroke: SG.color(j + 1), 'stroke-width': 1.5, opacity: 0.7 }));
        s.appendChild(SG.svg('rect', { x: cx - cw / 2 + 3, y: yTop, width: cw - 6, height: 28, rx: 5, fill: 'var(--panel)', stroke: SG.color(j + 1), 'stroke-width': 2 }));
        s.appendChild(SG.svg('text', { x: cx, y: yTop + 19, 'text-anchor': 'middle', 'font-size': small ? 10 : 13, fill: 'var(--ink)' }, small ? v.slice(0, 3) : '"' + v + '"'));
        s.appendChild(SG.svg('rect', { x: cx - cw / 2 + 3, y: yCode, width: cw - 6, height: 28, rx: 5, fill: SG.color(j + 1), opacity: 0.9 }));
        s.appendChild(SG.svg('text', { x: cx, y: yCode + 19, 'text-anchor': 'middle', 'font-size': 14, fill: 'var(--bg)', 'font-weight': 700 }, String(codes[i])));
      });
      M.lv.forEach((l, j) => {
        s.appendChild(SG.svg('rect', { x: lvX(j) - lw / 2, y: yLv, width: lw, height: 44, rx: 8, fill: SG.color(j + 1), 'fill-opacity': 0.18, stroke: SG.color(j + 1), 'stroke-width': 2 }));
        s.appendChild(SG.svg('text', { x: lvX(j), y: yLv + 18, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--muted)' }, 'level ' + (j + 1)));
        s.appendChild(SG.svg('text', { x: lvX(j), y: yLv + 36, 'text-anchor': 'middle', 'font-size': 13, fill: 'var(--ink)', 'font-weight': 700 }, l));
        if (M.ord && j < 2) s.appendChild(SG.svg('text', { x: lvX(j) + lw / 2 + 5, y: yLv + 28, 'text-anchor': 'middle', 'font-size': 14, fill: 'var(--accent)', 'font-weight': 700 }, '<'));
      });
      s.appendChild(SG.svg('text', { x: 10, y: yLv - 8, 'font-size': 12, fill: 'var(--muted)' }, M.ord ? 'levels (ordered)' : (mode === 'plain' ? (small ? 'levels: sorted A→Z' : 'levels: sorted alphabetically by default') : 'levels: in the order you gave')));
      s.appendChild(SG.svg('text', { x: 10, y: H - 6, 'font-size': 12, fill: 'var(--muted)' }, small ? 'stored: integer codes' : 'what R stores: integer codes into the levels table  (as.integer(f))'));
      const pad = w => w.padEnd(6);
      out.innerHTML = '';
      out.appendChild(pre(SG, 'x <- c("low", "high", "medium", "low", "high", "low")\nf <- ' + M.call + '\nf\n#> [1] ' + x.map(pad).join(' ') + '\n#> Levels: ' + M.lv.join(M.ord ? ' < ' : ' ') + '\nas.integer(f)\n#> [1] ' + codes.join(' ')));
    }, { height: 270, label: 'factor levels and integer codes' });
    el.appendChild(SG.controls(SG.select({ label: 'Create the factor', value: mode, options: Object.keys(MODES).map(k => ({ value: k, label: MODES[k].label })), onChange: v => { mode = v; sfx(SG, 'toggle'); f.redraw(); } })));
    el.appendChild(out);
    return () => f.destroy();
  }

  // N3. ggplot layer stack, exploded view
  function vizLayers(el, SG) {
    const LAYERS = [
      { name: 'data', desc: 'mpg_sample (rows)', code: 'ggplot(data = mpg_sample' },
      { name: 'aes()', desc: 'x = displ, y = hwy, colour = class', code: ', mapping = aes(x = displ, y = hwy, colour = class))' },
      { name: 'geom_point()', desc: 'one point per row', code: ' +\n  geom_point()' },
      { name: 'facet_wrap(~ year)', desc: 'one panel per year', code: ' +\n  facet_wrap(~ year)' },
      { name: 'theme_bw()', desc: 'non-data look only', code: ' +\n  theme_bw()' }
    ];
    let n = 3, ex = 0.8;
    const code = pre(SG, '');
    const clsLv = sortLv(MPG.map(r => r.class));
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520;
      const pw = Math.min(W * (small ? 0.45 : 0.5), 340), ph = pw * 0.6, sk = 0.55, sq = 0.42;
      const gap = 10 + ex * 48, ox = 10, baseY = H - 18 - ph * sq;
      const facet = n >= 4;
      const xs = SG.scale([1.4, 6.4], [12, pw - 8]), ys = SG.scale([15, 46], [ph - 10, 16]);
      for (let k = 0; k < n; k++) {
        const oy = baseY - k * gap;
        const g = SG.svg('g', { transform: 'translate(' + ox + ',' + oy + ') matrix(1,0,' + sk + ',' + sq + ',0,0)' });
        const newest = k === n - 1;
        g.appendChild(SG.svg('rect', { x: 0, y: 0, width: pw, height: ph, fill: k === 0 ? 'var(--panel)' : 'var(--bg)', 'fill-opacity': k === 0 ? 0.95 : 0.12, stroke: newest ? 'var(--accent)' : 'var(--grid)', 'stroke-width': newest ? 3 : 1.5 }));
        if (k === 0) { for (let r = 1; r < 6; r++) g.appendChild(SG.svg('line', { x1: 0, x2: pw, y1: r * ph / 6, y2: r * ph / 6, stroke: 'var(--grid)' })); for (let c = 1; c < 4; c++) g.appendChild(SG.svg('line', { x1: c * pw / 4, x2: c * pw / 4, y1: 0, y2: ph, stroke: 'var(--grid)' })); }
        if (k === 1) { g.appendChild(SG.svg('path', { d: 'M8,' + (ph - 6) + ' L' + (pw - 6) + ',' + (ph - 6) + ' M8,' + (ph - 6) + ' L8,6', stroke: 'var(--ink)', 'stroke-width': 2.5, fill: 'none' })); clsLv.forEach((c, i) => g.appendChild(SG.svg('rect', { x: pw - 14 - i * 12, y: 6, width: 9, height: 9, fill: SG.color(i + 1) }))); }
        if (k === 2) MPG.forEach(r => {
          let px = xs(r.displ);
          if (facet) px = (r.year === 1999 ? 0 : pw / 2) + 6 + (px - 12) / (pw - 20) * (pw / 2 - 14);
          g.appendChild(SG.svg('circle', { cx: px, cy: ys(r.hwy), r: 3.2, fill: SG.color(clsLv.indexOf(r.class) + 1) }));
        });
        if (k === 3) { g.appendChild(SG.svg('line', { x1: pw / 2, x2: pw / 2, y1: 0, y2: ph, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '6 4' })); [0, 1].forEach(j => g.appendChild(SG.svg('rect', { x: j * pw / 2 + 4, y: 2, width: pw / 2 - 8, height: 10, fill: 'var(--c' + (j + 4) + ')', opacity: 0.6 }))); }
        if (k === 4) { for (let r = 1; r < 5; r++) g.appendChild(SG.svg('line', { x1: 0, x2: pw, y1: r * ph / 5, y2: r * ph / 5, stroke: 'var(--muted)', 'stroke-dasharray': '2 4' })); g.appendChild(SG.svg('rect', { x: 1, y: 1, width: pw - 2, height: ph - 2, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2.5 })); }
        s.appendChild(g);
        if (newest) fadeIn(g);
        const lx = ox + pw + ph * sk + 8, ly = oy + ph * sq / 2 + 4;
        if (ex > 0.15 || newest) {
          s.appendChild(SG.svg('text', { x: lx, y: ly, 'font-size': small ? 11 : 13, fill: newest ? 'var(--accent)' : 'var(--ink)', 'font-weight': 700 }, (k + 1) + '. ' + (small ? LAYERS[k].name.replace('_wrap(~ year)', '').replace('()', '') : LAYERS[k].name)));
          if (!small) s.appendChild(SG.svg('text', { x: lx, y: ly + 15, 'font-size': 11, fill: 'var(--muted)' }, LAYERS[k].desc));
        }
      }
      s.appendChild(SG.svg('text', { x: 10, y: 14, 'font-size': 12, fill: 'var(--muted)' }, n < 3 ? 'no geom yet → R draws an empty panel' : (ex < 0.15 ? 'collapsed: the finished plot' : 'exploded: each + adds one layer on top')));
      code.textContent = LAYERS.slice(0, n).map(l => l.code).join('') + (n === 1 ? ')' : '') + (n < 3 ? '\n# no geom layer yet: only an empty panel is drawn' : '');
    }, { height: 380, label: 'ggplot layer stack' });
    el.appendChild(SG.controls(
      SG.button('◀ Remove layer', () => { if (n > 1) { n--; sfx(SG, 'click'); f.redraw(); } }, { kind: 'ghost' }),
      SG.button('Add layer + ▶', () => { if (n < LAYERS.length) { n++; sfx(SG, 'click'); f.redraw(); } }, { kind: 'primary' }),
      SG.slider({ label: 'Explode', min: 0, max: 100, step: 5, value: 80, format: v => v + '%', onInput: v => { ex = v / 100; f.redraw(); } })));
    el.appendChild(code);
    return () => f.destroy();
  }

  // L1. Lens visual: data frame = shelf / roster / bike register; filter() keeps TRUE rows
  function vizShelfFilter(el, SG) {
    if (!SG.scene) { sceneMissing(el, SG, 'Idea: each row of the data frame is one item on a shelf; filter() keeps the rows whose condition is TRUE and drops the others.'); return; }
    const rows = [0, 2, 4, 6, 10, 13, 20, 23].map(i => MPG[i]);
    const CONDS = { 'hwy >= 25': r => r.hwy >= 25, 'displ > 3': r => r.displ > 3, 'displ > 3, hwy >= 25': r => r.displ > 3 && r.hwy >= 25, 'cyl == 4 | cyl == 8': r => r.cyl === 4 || r.cyl === 8 };
    let cond = 'displ > 3, hwy >= 25', applied = false;
    const info = SG.h('div', { style: { fontSize: '13px', color: 'var(--ink)', margin: '4px 0' } });
    const f = SG.fig(el, (s, W, H) => {
      const world = SG.scene.world(), wd = SG.scene.words(world), small = W < 520;
      const per = small ? 4 : 8, nRow = Math.ceil(rows.length / per);
      const cw = (W - 20) / per, rh = (H - 30) / nRow, size = Math.min(cw * 0.62, rh * 0.48, 62);
      s.appendChild(SG.svg('text', { x: 10, y: 16, 'font-size': 13, fill: 'var(--ink)' }, (small ? 'shelf of ' : 'data frame = a shelf of ') + rows.length + ' ' + wd.items + ' · 1 row = 1 ' + wd.item));
      let kept = 0;
      rows.forEach((r, i) => {
        const cx = 10 + (i % per) * cw + cw / 2, ry = 28 + Math.floor(i / per) * rh, pass = CONDS[cond](r);
        if (pass) kept++;
        const state = !applied ? 'neutral' : (pass ? 'good' : 'bad');
        const g = SG.scene.role(s, 'item', { x: cx, y: ry + size / 2 + 6, size, state, world, cls: r.cyl / 2 });
        if (applied && !pass && g) g.setAttribute('opacity', '0.35');
        s.appendChild(SG.svg('rect', { x: cx - cw / 2 + 3, y: ry + size + 10, width: cw - 6, height: 4, rx: 2, fill: 'var(--muted)', opacity: 0.6 }));
        s.appendChild(SG.svg('text', { x: cx, y: ry + size + 28, 'text-anchor': 'middle', 'font-size': 11, fill: applied ? (pass ? 'var(--good)' : 'var(--bad)') : 'var(--ink)', 'font-weight': applied && pass ? 700 : 400 }, (i + 1) + ': ' + r.displ + 'L ' + r.hwy));
        if (applied) s.appendChild(SG.svg('text', { x: cx, y: ry + size + 42, 'text-anchor': 'middle', 'font-size': 10, fill: pass ? 'var(--good)' : 'var(--bad)' }, pass ? 'TRUE' : 'FALSE'));
      });
      info.textContent = 'mpg_sample %>% filter(' + cond + ')  →  ' + (applied ? kept + ' of ' + rows.length + ' rows kept (' + wd.good + '), ' + (rows.length - kept) + ' dropped (' + wd.bad + ')' : 'press "Run filter()"') + '.  Label = row: displ (L) hwy (mpg).';
    }, { height: 290, label: 'data frame rows as illustrated items' });
    let b;
    el.appendChild(SG.controls(
      SG.select({ label: 'Condition', value: cond, options: Object.keys(CONDS).map(k => ({ value: k, label: k })), onChange: v => { cond = v; f.redraw(); } }),
      b = SG.button('Run filter() ▶', () => { applied = !applied; b.textContent = applied ? '◀ Undo' : 'Run filter() ▶'; sfx(SG, applied ? 'correct' : 'click'); f.redraw(); }, { kind: 'primary' })));
    el.appendChild(info);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  // L2. Lens visual: group_by puts items into containers, summarise collapses each container to one row
  function vizGroupBins(el, SG) {
    if (!SG.scene) { sceneMissing(el, SG, 'Idea: group_by() only sorts rows into groups; summarise() replaces each group by ONE summary row.'); return; }
    const rows = [0, 4, 5, 19, 7, 11, 20, 17, 22].map(i => MPG[i]);
    const G = ['compact', 'midsize', 'suv'];
    let stage = 0;
    const out = SG.h('div');
    const f = SG.fig(el, (s, W, H) => {
      const world = SG.scene.world(), wd = SG.scene.words(world), small = W < 520;
      const title = ['ungrouped: 9 rows = 9 ' + wd.items, 'group_by(class): still 9 rows, in 3 ' + wd.container + 's', 'summarise(): 1 row per ' + wd.container];
      s.appendChild(SG.svg('text', { x: 10, y: 16, 'font-size': 13, fill: 'var(--ink)', 'font-weight': 700 }, title[stage]));
      if (stage === 0) {
        const per = small ? 5 : 9, cw = (W - 20) / per, size = Math.min(cw * 0.6, 56);
        rows.forEach((r, i) => {
          const ci = G.indexOf(r.class) + 1, cx = 10 + (i % per) * cw + cw / 2, cy = 40 + size / 2 + Math.floor(i / per) * (size + 46);
          SG.scene.role(s, 'item', { x: cx, y: cy, size, state: 'neutral', world, cls: ci });
          s.appendChild(SG.svg('text', { x: cx, y: cy + size / 2 + 14, 'text-anchor': 'middle', 'font-size': 11, fill: SG.color(ci) }, (small ? r.class.slice(0, 4) : r.class) + ' ' + r.hwy));
        });
      } else {
        const colW = (W - 20) / 3;
        G.forEach((gname, j) => {
          const cx = 10 + j * colW + colW / 2, sub = rows.filter(r => r.class === gname), avg = mean(sub.map(r => r.hwy));
          if (stage === 1) {
            const size = Math.min(colW / 3.6, 44);
            SG.scene.role(s, 'container', { x: cx, y: H - 62, size: Math.min(colW * 0.6, 64), state: 'neutral', world, cls: j + 1 });
            sub.forEach((r, k) => {
              const ix = cx + (k - 1) * size * 1.1;
              SG.scene.role(s, 'item', { x: ix, y: 64, size, state: 'neutral', world, cls: j + 1 });
              s.appendChild(SG.svg('text', { x: ix, y: 64 + size / 2 + 13, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--ink)' }, String(r.hwy)));
            });
            s.appendChild(SG.svg('text', { x: cx, y: H - 10, 'text-anchor': 'middle', 'font-size': 12, fill: SG.color(j + 1), 'font-weight': 700 }, gname));
          } else {
            SG.scene.role(s, 'container', { x: cx, y: 90, size: Math.min(colW * 0.7, 84), state: 'highlight', world, cls: j + 1 });
            s.appendChild(SG.svg('text', { x: cx, y: 168, 'text-anchor': 'middle', 'font-size': 13, fill: SG.color(j + 1), 'font-weight': 700 }, gname));
            s.appendChild(SG.svg('text', { x: cx, y: 188, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, 'n = ' + sub.length));
            s.appendChild(SG.svg('text', { x: cx, y: 206, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, (small ? 'avg ' : 'avg_hwy = ') + SG.fmt(avg, 2)));
          }
        });
      }
      let code = 'mpg_9 %>%   # 9 rows of the sample';
      if (stage >= 1) code += '\n  group_by(class)' + (stage >= 2 ? ' %>%' : '');
      if (stage >= 2) code += '\n  summarise(n = n(), avg_hwy = mean(hwy)) %>%\n  ungroup()';
      const tib = stage === 0 ? '#> # A tibble: 9 x 8' : stage === 1 ? '#> # A tibble: 9 x 8\n#> # Groups:   class [3]     <- values unchanged, rows only tagged' : '#> # A tibble: 3 x 3\n' + G.map(gn => { const a = rows.filter(r => r.class === gn).map(r => r.hwy); return '#> ' + gn.padEnd(8) + ' ' + a.length + '  ' + SG.fmt(mean(a), 2); }).join('\n');
      out.innerHTML = ''; out.appendChild(pre(SG, code + '\n' + tib));
    }, { height: 250, label: 'group_by and summarise as containers' });
    el.appendChild(SG.controls(
      SG.button('◀ Back', () => { if (stage > 0) { stage--; f.redraw(); } }, { kind: 'ghost' }),
      SG.button('Next verb ▶', () => { if (stage < 2) { stage++; sfx(SG, stage === 2 ? 'spark' : 'click'); f.redraw(); } }, { kind: 'primary' })));
    el.appendChild(out);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  // L3. Lens visual: a pipe chain arrange(desc(hwy)) %>% slice_head(n = k)
  function vizTopK(el, SG) {
    if (!SG.scene) { sceneMissing(el, SG, 'Idea: x %>% arrange(desc(hwy)) %>% slice_head(n = k) sorts the rows, then keeps the first k.'); return; }
    const rows = [11, 0, 23, 9, 15, 20, 6].map(i => MPG[i]);
    let step = 0, k = 3;
    const out = SG.h('div');
    const f = SG.fig(el, (s, W, H) => {
      const world = SG.scene.world(), wd = SG.scene.words(world), small = W < 520;
      const data = step >= 1 ? rows.slice().sort((a, b) => b.hwy - a.hwy) : rows.slice();
      const n = data.length, lx = small ? 8 : 70, cw = (W - lx - 8) / n, size = Math.min(cw * 0.7, 52);
      const yItem = 62, yBase = H - 34, y = SG.scale([0, 45], [yBase, yItem + size / 2 + 16]);
      if (!small) { SG.scene.role(s, 'measure', { x: 34, y: yBase - 40, size: 46, world, state: 'neutral' }); s.appendChild(SG.svg('text', { x: 34, y: yBase - 6, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, 'hwy')); }
      s.appendChild(SG.svg('text', { x: 10, y: 16, 'font-size': 13, fill: 'var(--ink)', 'font-weight': 700 }, [(small ? 'step 0: data order' : 'step 0: ' + wd.items + ' in data order'), 'step 1: arrange(desc(hwy))' + (small ? '' : ' — best first'), 'step 2: slice_head(n = ' + k + ')' + (small ? '' : ' — keep the top ' + k)][step]));
      data.forEach((r, i) => {
        const cx = lx + i * cw + cw / 2, top = step === 2 && i < k, drop = step === 2 && i >= k;
        const g = SG.scene.role(s, 'item', { x: cx, y: yItem, size, world, state: top ? 'good' : drop ? 'bad' : 'neutral' });
        if (drop && g) g.setAttribute('opacity', '0.3');
        if (step === 2 && i === 0) SG.scene.role(s, 'target', { x: cx, y: yItem - size / 2 - 8, size: size * 0.45, world, state: 'highlight' });
        s.appendChild(SG.svg('rect', { x: cx - cw * 0.28, y: y(r.hwy), width: cw * 0.56, height: yBase - y(r.hwy), rx: 3, fill: top ? 'var(--good)' : 'var(--c1)', opacity: drop ? 0.25 : 0.85 }));
        s.appendChild(SG.svg('text', { x: cx, y: y(r.hwy) - 4, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, String(r.hwy)));
        s.appendChild(SG.svg('text', { x: cx, y: yBase + 15, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, small ? r.model.slice(0, 5) : r.model.slice(0, 10)));
        s.appendChild(SG.svg('text', { x: cx, y: yBase + 28, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' }, '[' + (i + 1) + ']'));
      });
      s.appendChild(SG.svg('line', { x1: lx, x2: W - 8, y1: yBase, y2: yBase, stroke: 'var(--grid)', 'stroke-width': 2 }));
      const lines = ['mpg_7 %>%' + (step === 0 ? '               # the table enters the pipe' : ''), '  arrange(desc(hwy)) %>%' + (step === 1 ? '   <-- output of this line ...' : ''), '  slice_head(n = ' + k + ')' + (step === 1 ? '        <-- ... is the 1st argument here' : step === 2 ? '        <-- just ran' : '')];
      out.innerHTML = ''; out.appendChild(pre(SG, lines.join('\n') + '\n# same as: slice_head(arrange(mpg_7, desc(hwy)), n = ' + k + ')'));
    }, { height: 280, label: 'pipe chain arrange then slice_head' });
    el.appendChild(SG.controls(
      SG.button('◀ Back', () => { if (step > 0) { step--; f.redraw(); } }, { kind: 'ghost' }),
      SG.button('Next %>% ▶', () => { if (step < 2) { step++; sfx(SG, step === 2 ? 'correct' : 'click'); f.redraw(); } }, { kind: 'primary' }),
      SG.slider({ label: 'n', min: 1, max: 5, step: 1, value: k, onInput: v => { k = v; f.redraw(); } })));
    el.appendChild(out);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ================= v4: QUIZ FIGURES (read-the-plot questions; plain SVG, no answer in labels) ================= */
  const Q4 = ['compact', 'midsize', 'subcompact', 'suv'];   // the 4 classes of the sample that have BOTH years
  const MPG4 = MPG.filter(r => Q4.includes(r.class));
  // y grid + tick labels + axis titles, ggplot-style
  function qFrame(s, SG, W, H, o) {
    const m = o.m;
    o.yTicks.forEach(t => {
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: o.y(t), y2: o.y(t), stroke: 'var(--grid)' }));
      s.appendChild(SG.svg('text', { x: m.l - 5, y: o.y(t) + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--muted)' }, SG.fmt(t, 2)));
    });
    const cy = (m.t + H - m.b) / 2;
    s.appendChild(SG.svg('text', { x: 12, y: cy, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)', transform: 'rotate(-90 12 ' + cy + ')' }, o.yLab));
    s.appendChild(SG.svg('text', { x: m.l + (W - m.l - m.r) / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, o.xLab));
  }
  function qLegend(s, SG, x, y, title, levels, shape) {
    s.appendChild(SG.svg('text', { x, y, 'font-size': 12, fill: 'var(--ink)', 'font-weight': 700 }, title));
    levels.forEach((lv, i) => {
      const yy = y + 10 + i * 17;
      s.appendChild(shape === 'point' ? SG.svg('circle', { cx: x + 6, cy: yy + 5, r: 4.5, fill: SG.color(i + 1) }) : SG.svg('rect', { x, y: yy, width: 11, height: 11, fill: SG.color(i + 1) }));
      s.appendChild(SG.svg('text', { x: x + 16, y: yy + 10, 'font-size': 12, fill: 'var(--ink)' }, String(lv).slice(0, 10)));
    });
  }
  // Q-F1 / Q-F3: displ vs hwy scatter, optional colour = class, optional facet_wrap(~ year)
  function qScatter(el, SG, o) {
    const clsLv = sortLv(MPG.map(r => r.class));
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520, legW = o.colour ? (small ? 84 : 100) : 0;
      const m = { l: 44, r: 8 + legW, t: o.facet ? 26 : 12, b: 40 };
      const panels = o.facet ? sortLv(MPG.map(r => r[o.facet])) : [null];
      const pw = (W - m.l - m.r) / panels.length;
      const y = SG.scale([14, 46], [H - m.b, m.t]);
      qFrame(s, SG, W, H, { m, xLab: 'displ', yLab: 'hwy', y, yTicks: [20, 30, 40] });
      panels.forEach((p, pi) => {
        const x0 = m.l + pi * pw + (pi ? 4 : 0), x1 = m.l + (pi + 1) * pw - (pi < panels.length - 1 ? 4 : 0);
        const x = SG.scale([1.3, 6.5], [x0 + 6, x1 - 6]);
        s.appendChild(SG.svg('rect', { x: x0, y: m.t, width: x1 - x0, height: H - m.b - m.t, fill: 'none', stroke: 'var(--grid)' }));
        if (p !== null) {
          s.appendChild(SG.svg('rect', { x: x0, y: m.t - 18, width: x1 - x0, height: 17, fill: 'var(--panel)', stroke: 'var(--grid)' }));
          s.appendChild(SG.svg('text', { x: (x0 + x1) / 2, y: m.t - 5, 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink)' }, String(p)));
        }
        ((small && panels.length > 1) ? [2, 4, 6] : [2, 3, 4, 5, 6]).forEach(t => s.appendChild(SG.svg('text', { x: x(t), y: H - m.b + 15, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, String(t))));
        MPG.filter(r => p === null || r[o.facet] === p).forEach(r => s.appendChild(SG.svg('circle', { cx: x(r.displ), cy: y(r.hwy), r: small ? 3.5 : 4.5, fill: o.colour ? SG.color(clsLv.indexOf(r.class) + 1) : 'var(--ink)', opacity: 0.85 })));
      });
      if (o.colour) qLegend(s, SG, W - legW + 2, m.t + 8, 'class', clsLv, 'point');
    }, { height: 300, label: 'scatter plot for a quiz question' });
    return () => f.destroy();
  }
  // Q-F2 (and the ggplot-geoms quick check): bar chart of class, fill = factor(year), position = pos
  function qBars(el, SG, pos) {
    const yrs = [1999, 2008];
    const cnt = Q4.map(c => yrs.map(yr => MPG4.filter(r => r.class === c && r.year === yr).length));
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520, legW = small ? 84 : 104;
      const m = { l: 44, r: 8 + legW, t: 12, b: 40 };
      const yMax = pos === 'fill' ? 1 : pos === 'dodge' ? Math.max(...cnt.flat()) + 1 : Math.max(...cnt.map(a => a[0] + a[1])) + 1;
      const y = SG.scale([0, yMax], [H - m.b, m.t]);
      const ticks = pos === 'fill' ? [0, 0.25, 0.5, 0.75, 1] : Array.from({ length: Math.floor(yMax / 2) + 1 }, (_, i) => i * 2);
      qFrame(s, SG, W, H, { m, xLab: 'class', yLab: 'count', y, yTicks: ticks });
      const band = (W - m.l - m.r) / Q4.length;
      Q4.forEach((c, i) => {
        const cx = m.l + (i + 0.5) * band, bw = band * 0.9, tot = cnt[i][0] + cnt[i][1];
        let acc = 0;
        // ggplot stacks the LAST level at the bottom; draw 2008 first (bottom), then 1999 on top
        [1, 0].forEach(j => {
          const n = cnt[i][j];
          if (pos === 'dodge') s.appendChild(SG.svg('rect', { x: cx - bw / 2 + j * bw / 2, y: y(n), width: bw / 2, height: y(0) - y(n), fill: SG.color(j + 1) }));
          else {
            const v0 = pos === 'fill' ? acc / tot : acc, v1 = pos === 'fill' ? (acc + n) / tot : acc + n;
            s.appendChild(SG.svg('rect', { x: cx - bw / 2, y: y(v1), width: bw, height: y(v0) - y(v1), fill: SG.color(j + 1), stroke: 'var(--bg)' }));
            acc += n;
          }
        });
        s.appendChild(SG.svg('text', { x: cx, y: H - m.b + 15, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, small ? c.slice(0, 5) : c));
      });
      qLegend(s, SG, W - legW + 2, m.t + 8, 'factor(year)', yrs, 'bar');
    }, { height: 290, label: 'bar chart for a quiz question' });
    return () => f.destroy();
  }
  // Q-F4: boxplot of hwy by class (ggplot rules: box = IQR (type-7 quantiles), whiskers to 1.5 IQR, dots = outliers)
  function qBox(el, SG) {
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520, m = { l: 44, r: 10, t: 12, b: 40 };
      const y = SG.scale([14, 46], [H - m.b, m.t]);
      qFrame(s, SG, W, H, { m, xLab: 'class', yLab: 'hwy', y, yTicks: [20, 30, 40] });
      const band = (W - m.l - m.r) / Q4.length;
      Q4.forEach((c, i) => {
        const v = MPG4.filter(r => r.class === c).map(r => r.hwy).sort((a, b) => a - b);
        const cx = m.l + (i + 0.5) * band, w = band * 0.6;
        const q1 = quant(v, 0.25), q2 = quant(v, 0.5), q3 = quant(v, 0.75), iqr = q3 - q1;
        const lo = Math.min(...v.filter(t => t >= q1 - 1.5 * iqr)), hi = Math.max(...v.filter(t => t <= q3 + 1.5 * iqr));
        s.appendChild(SG.svg('line', { x1: cx, x2: cx, y1: y(lo), y2: y(hi), stroke: 'var(--ink)' }));
        s.appendChild(SG.svg('rect', { x: cx - w / 2, y: y(q3), width: w, height: Math.max(1, y(q1) - y(q3)), fill: 'var(--panel)', stroke: 'var(--ink)' }));
        s.appendChild(SG.svg('line', { x1: cx - w / 2, x2: cx + w / 2, y1: y(q2), y2: y(q2), stroke: 'var(--ink)', 'stroke-width': 2.5 }));
        v.filter(t => t < lo || t > hi).forEach(t => s.appendChild(SG.svg('circle', { cx, cy: y(t), r: 3, fill: 'var(--ink)' })));
        s.appendChild(SG.svg('text', { x: cx, y: H - m.b + 15, 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--muted)' }, small ? c.slice(0, 5) : c));
      });
    }, { height: 290, label: 'box plot for a quiz question' });
    return () => f.destroy();
  }
  // Q-F5: lens scene — 8 rows before/after an unknown filter(); kept rows solid, dropped rows faded
  function qShelf(el, SG) {
    const rows = [0, 2, 4, 6, 10, 13, 20, 23].map(i => MPG[i]);
    const keep = r => r.hwy >= 26;   // the hidden condition (answer of the question)
    const f = SG.fig(el, (s, W, H) => {
      const small = W < 520, world = SG.scene ? SG.scene.world() : 'plain';
      const wd = SG.scene ? SG.scene.words(world) : { items: 'rows', good: 'kept', bad: 'dropped' };
      const per = small ? 4 : 8, nRow = Math.ceil(rows.length / per);
      const cw = (W - 20) / per, rh = (H - 26) / nRow, size = Math.min(cw * 0.6, rh * 0.42, 58);
      s.appendChild(SG.svg('text', { x: 10, y: 16, 'font-size': 12, fill: 'var(--muted)' }, small ? 'solid = kept, faded = dropped' : rows.length + ' ' + wd.items + ' in · solid = kept (' + wd.good + '), faded = dropped (' + wd.bad + ')'));
      rows.forEach((r, i) => {
        const pass = keep(r), cx = 10 + (i % per) * cw + cw / 2, ry = 26 + Math.floor(i / per) * rh, cy = ry + size / 2 + 4;
        let g = null;
        if (SG.scene) g = SG.scene.role(s, 'item', { x: cx, y: cy, size, state: pass ? 'good' : 'bad', world, cls: r.cyl / 2 });
        else { g = SG.svg('circle', { cx, cy, r: size / 3, fill: pass ? 'var(--good)' : 'var(--bad)' }); s.appendChild(g); }
        if (!pass && g) g.setAttribute('opacity', '0.35');
        const col = pass ? 'var(--ink)' : 'var(--muted)';
        s.appendChild(SG.svg('text', { x: cx, y: ry + size + 20, 'text-anchor': 'middle', 'font-size': 11, fill: col }, 'displ ' + cellFmt(r.displ)));
        s.appendChild(SG.svg('text', { x: cx, y: ry + size + 34, 'text-anchor': 'middle', 'font-size': 11, fill: col, 'font-weight': pass ? 700 : 400 }, 'hwy ' + r.hwy));
        s.appendChild(SG.svg('text', { x: cx, y: ry + size + 48, 'text-anchor': 'middle', 'font-size': 10, fill: pass ? 'var(--good)' : 'var(--bad)' }, pass ? 'kept' : 'dropped'));
      });
    }, { height: 300, label: 'rows kept and dropped by a filter' });
    const un = SG.scene ? SG.scene.onWorld(() => f.redraw()) : () => {};
    return () => { un(); f.destroy(); };
  }

  /* ================= MODULE ================= */
  SG.registerModule({
    id: 'r-basics',
    order: 0,
    title: 'R & Tidyverse Essentials',
    short: 'R basics',
    lecture: 'R Tutorial Parts 1–3 · Tutorial 00',
    summary: "R toolkit for the semester: data types, indexing, functions, packages, dplyr pipes, tidyr pivots, ggplot2, and Tutorial 00.",
    goals: [
      "Predict vector coercion and check types with class().",
      "Index vectors, matrices, lists and data frames (1-based, masks, $, [[ ]]).",
      "Transform data with dplyr verbs, %>%, group_by + summarise, and tidyr pivots.",
      "Build ggplot2 plots: data + aes + geoms, facets, themes.",
      "Write functions and loops; solve every Tutorial 00 mpg exercise."
    ],
    bigIdea: {
      plain: "R stores data as vectors and data frames; tidyverse verbs chained by %>% transform them, and ggplot2 plots them by stacking layers with +.",
      food: "The data frame is the pantry sheet; dplyr verbs are conveyor-belt stations linked by %>%; ggplot2 plates the dish layer by layer with +.",
      moto: "The data frame is the workshop's bike register; dplyr verbs are service-lane stations linked by %>%; ggplot2 bolts the telemetry chart together with +.",
      football: "The data frame is the roster/stats sheet; dplyr verbs are plays of a drive chained by %>%; ggplot2 builds the film-room chart layer by layer."
    },
    sections: [
      {
        id: 'what-is-r',
        title: 'What R is, why R, and RStudio',
        tldr: "R is a free, open-source, package-extensible language for statistics; RStudio is its recommended IDE.",
        check: {"type": "tf", "q": "RStudio is a separate programming language that replaces R.", "answer": false, "explain": "RStudio is an IDE (editor, console, help, plots) that runs R underneath; you install R first, then RStudio."},
        html: `<p><b>R</b> is a programming language for statistical calculations and data analysis. It is <b>free, open-source software</b>: no restrictive licenses or fees, it can be extended with your own <b>packages</b>, and it has simple interfaces to programs written in other languages (Python, C++, Java).</p>
<p><b>Why R?</b> It is one of the preferred languages for data analysis and machine learning, with a healthy ecosystem of packages extending <em>Base R</em> (visualization, exploratory data analysis, ML …).</p>
<ul><li>A programming language is far more flexible than e.g. MS Excel.</li><li>Per the slides, R is better for <em>interactive</em> analysis than Python.</li><li>R and Python are currently the most widely used data-science languages, each with strengths and weaknesses.</li></ul>
<p><b>Installation:</b> R from <code>r-project.org</code>; then <b>RStudio</b> (free, open-source IDE for R by Posit: syntax highlighting, code completion, integrated help pages). Strongly recommended; alternatives are VS Code or Jupyter Notebook.</p>
<div class="note">Course organisation: one tutorial after each lecture (sometimes one tutorial covers two lectures). Exercises are provided for preparation, there is <b>no submission</b>; solutions are discussed in the tutorial, questions are welcome in the forum.</div>
<div class="note">🏰 <b>Dresden aside:</b> R is free and open, unlike a seat in the SLUB after 9 a.m.</div>`,
        food: "<p>R is the <b>kitchen</b> and packages are free specialised appliances (ggplot2 = the pasta machine). RStudio is the organised <b>workstation</b>: recipe book (help), labelled drawers (highlighting) and a sous-chef finishing your sentences (completion).</p>",
        football: "<p>R is the <b>team facility</b> and packages are free specialist coaches (ggplot2 = the quarterbacks coach). RStudio is the <b>coaches' booth</b>, with film, playbook and help pages in one place.</p>",
        moto: "<p>R is the <b>workshop</b> and packages are free <b>specialist tools</b> (ggplot2 = the dyno printing performance charts). RStudio is the organised <b>workbench</b>; where it breaks: real tools cost money and wear out, packages don't.</p>",
        keyPoints: ["RStudio adds syntax highlighting, code completion and integrated help.", "More flexible than Excel; per the slides, better than Python for interactive analysis.", "Install R first (r-project.org), then RStudio; alternatives: VS Code, Jupyter."]
      },
      {
        id: 'r-lab',
        title: 'R Lab: practise in an RStudio-style console',
        tldr: "Practise in a simulated RStudio: run code with Ctrl+Enter and get feedback on your results, not your code.",
        check: {"type": "mc", "q": "How does the R Lab decide whether your exercise answer is correct?", "options": ["It compares your code text with the official solution", "It compares the result your code produces (rows, columns, values, plot layers)", "It only checks that your code runs without an error", "It counts how many lines you wrote"], "answer": 1, "explain": "Validation is result-based: any correct pipeline (e.g. different column order or helper choice) passes; a wrong result gets specific feedback such as \"18 rows ✓ but column hwy is missing\"."},
        html: `<p>Reading code is not the same as writing it. The <b>R Lab</b> below is a practice console laid out like <b>RStudio</b>:</p>
<ul><li><b>Source</b> editor (top left) and <b>Console</b> (bottom left);</li><li><b>Environment</b> with your variables (top right) and <b>Plots / Viewer / Help</b> (bottom right).</li></ul>
<p>Pick an exercise (all of Tutorial 00 (a)–(g) plus R-basics drills) and write code. <b>Ctrl+Enter</b> (Cmd+Enter on Mac) runs the current line or the whole pipe chain around the cursor; <b>Run all</b> runs the script.</p>
<p>Every run is <b>checked automatically</b>: the lab compares your <em>result</em> (rows, columns, values, plot layers) with the official solution, so any correct way of writing it passes. Solved exercises get a ✓ (saved in your browser).</p>
<p>Habits that work exactly like real RStudio:</p>
<ul><li><code>?mpg</code> opens the help page, <code>View(mpg)</code> the data viewer;</li><li><code>glimpse(mpg)</code> shows every column and type;</li><li>Ctrl+Shift+M types <code>%&gt;%</code>; the console has its own input line with ↑ history.</li></ul>
<div class="note"><b>Limits:</b> this is a <b>simulated subset of R</b> written in JavaScript, so it runs in any browser without installing anything.<ul><li>Covers the course basics: vectors, factors, lists, data frames/tibbles, functions, if/for/while, dplyr verbs with <code>%&gt;%</code>/<code>|&gt;</code>, tidyr pivots, common ggplot2 geoms, facets, labs and themes, datasets <code>mpg</code> and <code>mtcars</code>.</li><li>Anything else answers with "could not find function … (not supported in this practice console)".</li><li>Printing and plots imitate R closely but not pixel-perfectly.</li></ul>For real work and mlr3 later in the course, use <b>RStudio</b> on your computer or <b>posit.cloud</b> in the browser.</div>`,
        food: "<p>The R Lab is a <b>test kitchen</b> where the head chef <b>tastes the dish, not the recipe card</b>. Source = prep board, Ctrl+Enter = one step onto the stove (Console), Environment = fridge; it stocks only course ingredients.</p>",
        football: "<p>The R Lab is the <b>practice squad running reps</b>, graded on the <b>result of the rep</b>, not the exact route. Script = the play, Ctrl+Enter = one rep, Console = its film; the full playbook is RStudio / posit.cloud.</p>",
        moto: "<p>The R Lab is a <b>training bay</b> where the inspector checks the <b>finished bike</b>, not which spanner you used. Source = work order, Ctrl+Enter = one job, Environment = parts tray; it stocks only course parts.</p>",
        keyPoints: ["Run all runs the whole script; Ctrl+Shift+M types %>%.", "Feedback is specific, e.g. \"18 rows ✓ but column hwy is missing\".", "Simulated subset of R — use RStudio or posit.cloud for real work."],
        viz: [{
          title: 'R Lab',
          caption: "Pick an exercise, write code in the Source pane and press Ctrl+Enter for feedback.",
          mount(el, SG) { if (!SG.rlab) { el.textContent = 'R Lab failed to load.'; return; } return SG.rlab.mount(el, { freePlay: true }); }
        }]
      },
      {
        id: 'arith-assign',
        title: 'Calculator, logical operators and assignment',
        tldr: "Assign with <- (don't mix with =), compare with ==, and every result prints as a vector starting at [1].",
        check: {"type": "mc", "q": "After <code>a &lt;- 1 + 2; b &lt;- 3 * 4</code>, what does <code>b/a</code> print?", "options": ["[1] 4", "[1] 0.25", "[1] 12", "Error: object not found"], "answer": 0, "explain": "a = 3 and b = 12, so b/a = 4, printed as the length-1 vector <code>[1] 4</code>."},
        html: `<p>The console works like a calculator: <code>1+2</code> → <code>[1] 3</code>, <code>3*4</code> → 12, <code>2 ** 4</code> (or <code>2^4</code>) → 16. Comparisons return logicals: <code>pi &gt; 3</code> → <code>TRUE</code>; <code>(pi &gt; 3) &amp;&amp; (5 == 4)</code> → <code>FALSE</code>.</p>
<p><code>==</code> tests equality, <code>&amp;&amp;</code>/<code>||</code> combine <em>single</em> logicals, while the vectorised <code>&amp;</code>/<code>|</code> work element-wise (used inside indexing and <code>filter()</code>).</p>
<p>The <b>assignment operator</b> <code>&lt;-</code> (or <code>=</code>) stores a result in a variable: <code>a &lt;- 1 + 2; b &lt;- 3 * 4; b/a</code> → 4. <b>Try not to mix <code>&lt;-</code> and <code>=</code></b> for readability. The <code>[1]</code> in the output is the index of the first element shown — every result is a vector.</p>
<p>Comments start with <code>#</code>. Help pages: <code>?mpg</code> or <code>help(mpg)</code>.</p>
<div class="formula" data-tex="\\frac{b}{a} = \\frac{3 \\cdot 4}{1 + 2} = 4" data-label="b/a from the slides">b/a = (3·4)/(1+2) = 4</div>
<div class="formula" data-tex="(\\pi \\gt 3) \\;\\land\\; (5 = 4) = \\texttt{TRUE} \\land \\texttt{FALSE} = \\texttt{FALSE}" data-label="&amp;&amp; combines two single logicals">(π &gt; 3) ∧ (5 = 4) = FALSE</div>`,
        food: "<p>Assignment is <b>labelling a jar</b>: <code>sauce &lt;- tomatoes + garlic</code> stores the mix under the name \"sauce\". <code>==</code> is only a taste test (\"same as…?\"), so confusing it with <code>&lt;-</code> is tasting instead of pouring.</p>",
        football: "<p>Assignment is <b>putting a play on the wristband</b>: <code>red_zone &lt;- \"slant\"</code> stores the call under a name. <code>==</code> is the replay official asking \"is the call equal to what happened?\", a TRUE/FALSE question, not an action.</p>",
        moto: "<p>Assignment is <b>labelling a parts bin</b>: <code>torque &lt;- 45 * 2</code> puts 90 into the bin <em>torque</em>. <code>==</code> is the inspector's TRUE/FALSE question that changes nothing; <code>&amp;&amp;</code> checks one bike, vectorised <code>&amp;</code> every bike in the row.</p>",
        keyPoints: ["<code>2^4</code> and <code>2 ** 4</code> both give 16; <code>#</code> starts a comment.", "<code>&amp;&amp;</code>/<code>||</code> combine single logicals; <code>&amp;</code>/<code>|</code> work element-wise.", "Help pages: <code>?mpg</code> or <code>help(mpg)</code>."],
        code: [{ caption: 'Slides: R as a calculator', src: '1+2        #> [1] 3\n3*4        #> [1] 12\n2 ** 4     #> [1] 16   (or 2^4)\npi > 3     #> [1] TRUE\n(pi > 3) && (5 == 4)   #> [1] FALSE\n\na <- 1 + 2\nb <- 3 * 4\nb/a        #> [1] 4' }]
      },
      {
        id: 'data-types',
        title: 'Data types, class() and factors',
        tldr: "Every value has a type; c() coerces a mixed vector to its most general type.",
        check: {"type": "mc", "q": "What does <code>c(TRUE, FALSE, 1, 2)</code> return?", "options": ["[1] TRUE FALSE TRUE TRUE", "[1] 1 0 1 2", "[1] \"TRUE\" \"FALSE\" \"1\" \"2\"", "Error: mixed types"], "answer": 1, "explain": "Numeric is more general than logical, so TRUE → 1 and FALSE → 0 (coercion ladder logical < integer < numeric < character)."},
        html: `<p>Every result and variable has a data type. The four most important:</p>
<table><tr><th>Type</th><th>Example</th><th>Description</th></tr>
<tr><td>logical</td><td><code>TRUE</code>, <code>FALSE</code></td><td>Boolean values</td></tr>
<tr><td>numeric</td><td><code>3.141592</code></td><td>Floating-point numbers (shown as <code>&lt;dbl&gt;</code> in tibbles)</td></tr>
<tr><td>integer</td><td><code>56</code> (literally <code>56L</code>)</td><td>Whole numbers (<code>&lt;int&gt;</code>)</td></tr>
<tr><td>character</td><td><code>"Hello"</code>, <code>'World'</code></td><td>Strings (<code>&lt;chr&gt;</code>)</td></tr></table>
<p>Others: <b>complex</b> (complex numbers) and <b>factor</b>, the representation of <b>categorical data</b>: a fixed set of <em>levels</em> (e.g. <code>factor(c("low","high","low"))</code> has levels <code>high, low</code>).</p>
<ul><li>Ordered factors (<code>&lt;ord&gt;</code>, e.g. <code>cut</code> in <code>diamonds</code>) also know an ordering.</li><li>ggplot2 uses factors to make discrete colours/axes (<code>factor(cyl)</code>); later classification targets in mlr3 are factors.</li><li>The <code>forcats</code> package works with factors.</li></ul>
<p>Check the type with <code>class()</code>: <code>class("Hello")</code> → <code>"character"</code>.</p>
<p><b>Coercion:</b> a vector holds <em>one</em> type only, so <code>c()</code> converts everything to the <b>most general</b> type: logical → integer → numeric → character. <code>c(TRUE, FALSE, 1, 2)</code> → <code>1 0 1 2</code>; <code>c("Hello World", 2, 3)</code> → all strings.</p>
<div class="formula" data-tex="\\text{logical} \\;\\prec\\; \\text{integer} \\;\\prec\\; \\text{numeric} \\;\\prec\\; \\text{character}" data-label="Coercion order: c() converts to the most general type present">logical ≺ integer ≺ numeric ≺ character</div>
<div class="formula" data-tex="\\text{code}(x_i) = j \\iff x_i = \\text{levels}_j, \\qquad j \\in \\{1, \\dots, k\\}" data-label="A factor stores integer codes into its k levels">code(x_i) = j ⇔ x_i = levels_j</div>`,
        food: "<p>Types are <b>container kinds</b>: tick box (logical), egg count (integer), kilos of flour (numeric), label text (character), and a factor is a fixed menu of categories. One handwritten label in a box of weights turns the whole box into labels (coercion).</p>",
        football: "<p>Roster columns have types: IR flag (logical), jersey number (integer), 40-yard time (numeric), name (character), and positions QB/RB/WR as a factor. One name typed into the yardage column turns it all into text, so you cannot sum the yards (coercion).</p>",
        moto: "<p>A <b>bike spec sheet</b> has types: ABS flag (logical), cylinders <code>2L</code> (integer), lap time (numeric), model (character), and class as a factor storing codes 1…k. One 'n/a' in the lap-time column turns it into text; where it breaks: levels sort alphabetically unless you give <code>levels =</code>.</p>",
        keyPoints: ["Types: logical, integer (56L), numeric (double), character; also complex, factor.", "Ladder: logical < integer < numeric < character; check with class().", "factor = categorical data with levels; default levels are alphabetical."],
        code: [{ caption: 'Types and coercion', src: 'class("Hello")           #> [1] "character"\nclass(3.14); class(56L); class(TRUE)\nc(TRUE, FALSE, 1, 2)     #> [1] 1 0 1 2\nc("Hello World", 2, 3)   #> [1] "Hello World" "2" "3"\nf <- factor(c("low", "high", "low"))\nlevels(f)                #> [1] "high" "low"' }],
        viz: [{ title: 'Coercion ladder: which type wins?', caption: "Pick a vector: dashed chips are pulled up to the most general type.", mount: vizCoercion },
          { title: 'Factor = labels on top, integer codes underneath', caption: "Switch how the factor is built: labels stay, levels and integer codes change.", mount: vizFactor }]
      },
      {
        id: 'vectors',
        title: 'Vectors: c(), sequences and indexing',
        tldr: "Everything is a vector: build with c(), :, seq(), rep(); index from 1 by position, negative index or mask.",
        check: {"type": "mc", "q": "What does the last line return?", "code": "v <- seq(10, 100, by = 10)\nv[4]", "options": ["30", "4", "50", "40"], "answer": 3, "explain": "R indexes from 1: v = 10, 20, 30, 40, … so the 4th element is 40."},
        html: `<p>In essence <b>all R variables are vectors</b> (a single number is a vector of length 1). Combine values with <code>c()</code> (<em>combine</em>): <code>c(1, 1, 2, 3, 5, 8)</code>.</p>
<p>Generators: <code>1:6</code> (integer sequence), <code>seq(0, 2, by = 0.5)</code> → <code>0.0 0.5 1.0 1.5 2.0</code>, <code>rep(1:3, times = 2)</code> → <code>1 2 3 1 2 3</code>, <code>rep(1:3, each = 2)</code> → <code>1 1 2 2 3 3</code>.</p>
<p><b>Indexing</b> with numeric or logical vectors, for <code>v &lt;- seq(10, 100, by = 10)</code>:</p>
<ul><li><code>v[4]</code> → 40;</li><li><code>v[v &lt;= 50]</code> → 10 20 30 40 50 (logical mask);</li><li><code>v[c(1, 4, 9)]</code> → 10 40 90;</li><li>negative indices drop: <code>v[-1]</code>.</li></ul>
<p><b>In R vectors are indexed starting with 1!</b></p>
<p>Arithmetic is <b>vectorised</b>: <code>3^(0:29)</code> computes 30 powers at once (Quick Exercise Q1).</p>
<p><b>Recycling</b> (standard R behaviour, behind every <code>v * 2</code>): in element-wise arithmetic the shorter vector is repeated until it matches the longer one; R warns if the longer length is not a multiple of the shorter. A single number is just a length-1 vector that gets recycled.</p>
<div class="formula" data-tex="\\texttt{length(seq(from, to, by))} = \\left\\lfloor \\frac{\\text{to} - \\text{from}}{\\text{by}} \\right\\rfloor + 1 = \\left\\lfloor \\frac{2 - 0}{0.5} \\right\\rfloor + 1 = 5" data-label="Length of seq(0, 2, by = 0.5)">length = floor((to − from)/by) + 1 = 5</div>
<div class="formula" data-tex="v[v \\le 50] = (v_i)_{\\,i \\,:\\, v_i \\le 50} = (10, 20, 30, 40, 50)" data-label="Logical indexing keeps the positions where the mask is TRUE">v[v ≤ 50] = (10, 20, 30, 40, 50)</div>
<div class="formula" data-tex="(x + y)_i = x_i + y_{((i-1) \\bmod m) + 1}, \\qquad i = 1, \\dots, \\max(n, m)" data-label="Recycling: y (length m) repeats along x (length n)">(x+y)_i = x_i + y_((i−1) mod m + 1)</div>`,
        food: "<p>A vector is a <b>row of identical jars on one shelf</b>, numbered from 1 (no jar 0). <code>v[v &lt;= 50]</code> asks each jar \"50 g or less?\" and keeps the yes-jars, while <code>v[c(1,4,9)]</code> fetches jars by number.</p>",
        football: "<p>A vector is a <b>single stat column</b>: yards on each play of a drive, counted from play 1 (no play 0). <code>v[v &gt;= 10]</code> keeps only the explosive plays, and <code>v[-1]</code> drops the opening play.</p>",
        moto: "<p>A vector is <b>one column of the service log</b>: tyre pressures of the bikes in bays 1, 2, 3 … (no bay 0). <code>v[v &lt;= 50]</code> keeps the bikes whose check is TRUE, and recycling is a 10, 20 torque pattern repeated around six bolts (R warns if it doesn't fit evenly).</p>",
        keyPoints: ["rep(): times repeats the whole set, each repeats every element.", "Arithmetic is vectorised: 3^(0:29) gives 30 powers at once.", "Recycling: the shorter vector repeats; R warns if lengths aren't multiples."],
        code: [{ caption: 'Slides: vectors', src: 'c(1, 1, 2, 3, 5, 8)\n1:6                  #> [1] 1 2 3 4 5 6\nseq(0, 2, by = 0.5)  #> [1] 0.0 0.5 1.0 1.5 2.0\nrep(1:3, times = 2)  #> [1] 1 2 3 1 2 3\nrep(1:3, each = 2)   #> [1] 1 1 2 2 3 3\nv <- seq(10, 100, by = 10)\nv[4]                 #> [1] 40\nv[v <= 50]           #> [1] 10 20 30 40 50\nv[c(1, 4, 9)]        #> [1] 10 40 90' }],
        viz: [{ title: 'Indexing playground (vectors & matrices)', caption: "Choose an expression and see which cells are picked, including column-wise matrix filling.", mount: vizIndexing },
          { title: 'Recycling, element by element', caption: "Step through x + y; try c(10, 20, 30, 40) to see R warn.", mount: vizRecycle }]
      },
      {
        id: 'matrices-lists',
        title: 'Matrices and lists',
        tldr: "A matrix is a single-type grid indexed m[row, col]; a list holds anything, extracted with $ or [[ ]].",
        check: {"type": "tf", "q": "For a list <code>l</code>, <code>l[2]</code> and <code>l[[2]]</code> return the same thing.", "answer": false, "explain": "<code>l[2]</code> returns a sub-list containing the element; <code>l[[2]]</code> (or <code>l$name</code>) returns the element itself."},
        html: `<p><b>Matrices</b> are created from a vector with <code>matrix()</code>; internally a matrix is just a vector with dimensions, so <b>all values must have the same type</b>. Values fill <b>column by column</b>: <code>m &lt;- matrix(v, nrow = 2, ncol = 5)</code> gives row 1 = 10 30 50 70 90, row 2 = 20 40 60 80 100.</p>
<p>Index as <code>m[row, col]</code>: <code>m[1,]</code> = first row, <code>m[,3]</code> = third column (50 60), <code>m[1,3]</code> = 50. Leaving an index empty means "all".</p>
<p><b>Lists</b> can hold <em>any</em> collection of R objects, even of different types and lengths: <code>l &lt;- list(coin = c("Heads","Tails"), dice = 1:6)</code>. Select elements with <code>$</code> (<code>l$coin</code>) or with <b>two</b> square brackets <code>[[index]]</code> (<code>l[[2]]</code> → 1 2 3 4 5 6). Single brackets <code>l[2]</code> return a <em>sub-list</em>, not the element itself.</p>
<div class="formula" data-tex="m[i, j] = v_{(j-1)\\cdot \\text{nrow} + i} \\quad\\Rightarrow\\quad m[1, 3] = v_{(3-1)\\cdot 2 + 1} = v_5 = 50" data-label="Column-major filling of matrix(v, nrow = 2)">m[i, j] = v[(j−1)·nrow + i]; m[1,3] = v[5] = 50</div>`,
        food: "<p>A matrix is an <b>egg carton</b> (same kind in every slot, filled column by column), a list a <b>picnic basket</b> holding anything. <code>basket[[1]]</code> takes the bread out; <code>basket[1]</code> hands you a smaller basket containing it.</p>",
        football: "<p>A matrix is the <b>weekly practice grid</b> (position groups × days, all in minutes); a list is a <b>player's file</b> with mixed contents. <code>file[[2]]</code> pulls the actual combine numbers; <code>file[2]</code> hands you a folder that still contains them.</p>",
        moto: "<p>A matrix is a <b>socket organiser tray</b> (same kind per slot, filled column by column); a list is the <b>bike's service folder</b> with mixed contents. <code>folder[[2]]</code> hands you the mileages; <code>folder[2]</code> a thinner folder still containing them.</p>",
        keyPoints: ["matrix() fills column by column: m[1,3] = v[5].", "Empty index means all: m[1,] is row 1, m[,3] column 3.", "l[2] returns a sub-list; l[[2]] returns the element itself."],
        code: [{ caption: 'Slides: matrices and lists', src: 'm <- matrix(v, nrow = 2, ncol = 5)\nm[1,]    #> [1] 10 30 50 70 90\nm[,3]    #> [1] 50 60\nm[1,3]   #> [1] 50\n\nl <- list(coin = c("Heads", "Tails"), dice = 1:6)\nl$coin   #> [1] "Heads" "Tails"\nl$dice   #> [1] 1 2 3 4 5 6\nl[[2]]   #> [1] 1 2 3 4 5 6' }]
      },
      {
        id: 'data-frames',
        title: 'Data frames and tibbles',
        tldr: "A data frame is a list of equal-length columns, one row per observation; a tibble is its tidyverse version.",
        check: {"type": "mc", "q": "Which expression returns all rows of <code>df</code> where <code>group</code> is \"A\", with all columns?", "options": ["df[, df$group == \"A\"]", "df$group == \"A\"", "df[df$group == \"A\", ]", "df[[df$group == \"A\"]]"], "answer": 2, "explain": "Rows go before the comma, columns after; an empty column index means \"all columns\". Forgetting the comma is the classic trap."},
        html: `<p><b>Data frames</b> are lists whose features (columns) have <b>identical length</b>: one column per feature, <b>different columns can have different types</b>, and each <b>observation is one row</b>. They can be addressed like a list <em>or</em> like a matrix:</p>
<ul><li><code>df$model</code>, <code>df[[1]]</code>, <code>df[,1]</code> → the first column as a vector;</li><li><code>df[3,1]</code> → "Mini" (row 3, column 1);</li><li><code>df[df$group == "A", ]</code> → all rows where the logical condition holds, all columns.</li></ul>
<p>Useful inspection functions: <code>head()</code>, <code>str()</code>, <code>summary()</code>, <code>dim()</code>, <code>nrow()</code>.</p>
<p><b>Tibbles</b> (package <code>tibble</code>) are the tidyverse's data frame: in most use cases they act like <code>data.frame</code>; convert via <code>as_tibble()</code> / <code>as.data.frame()</code>. Benefits:</p>
<ul><li>nicer printing with the <b>data type per column</b> (<code>&lt;chr&gt;</code>, <code>&lt;int&gt;</code>, <code>&lt;dbl&gt;</code>) and only the first 10 rows;</li><li>allows <b>non-syntactic names</b> such as <code>":-D"</code> or <code>"1000"</code>;</li><li><b>does not change variable names</b> (base R would add an "X" in front of names not starting with a letter).</li></ul>`,
        food: "<p>A data frame is the <b>pantry inventory sheet</b>: one row per item, one column per property, all columns equally long. A tibble is the same sheet printed neatly, with the type under each header.</p>",
        football: "<p>A data frame is the <b>roster/stats sheet</b>: each row a player, each column a stat, and every player has every column. <code>roster[roster$pos == \"WR\", c(\"name\",\"yds\")]</code> = wide receivers only, name and yards.</p>",
        moto: "<p>A data frame is the <b>bike register</b>: one row per bike, one column per property (text, number, TRUE/FALSE, factor), all equally long. Where it breaks: an unknown value is not an empty box but <code>NA</code>.</p>",
        keyPoints: ["Index like a list (df$x, df[[1]]) or a matrix (df[rows, cols]).", "df[df$group == \"A\", ]: rows before the comma, columns after.", "Tibbles print column types, keep names unchanged, allow non-syntactic names."],
        code: [{ caption: 'Slides: data frame', src: 'df <- data.frame(\n  model = c("SUV", "Sedan", "Mini"),\n  range = c(500, 600, 300),\n  climate.control = c(TRUE, TRUE, FALSE)\n)\ndf$model   #> [1] "SUV" "Sedan" "Mini"\ndf[[1]]    #> same\ndf[,1]     #> same\ndf[3,1]    #> [1] "Mini"\nas_tibble(df)   # tibble version' }],
        viz: [{ title: 'Data-frame indexing on the mpg sample', caption: "Highlighted cells are selected; the mask df$hwy > 25 shows T/F per row.", mount: vizDfIndex },
          { title: 'Same idea in three worlds: a data frame as a shelf', caption: "Each illustration is one row: run filter() to keep the TRUE rows, in any lens.", mount: vizShelfFilter }]
      },
      {
        id: 'functions-control',
        title: 'Functions, control flow & Quick Exercises',
        tldr: "Define functions with function(x) {…}, which return the last expression, and steer code with if/else, while and for.",
        check: {"type": "tf", "q": "If an R function has no <code>return()</code>, it returns the value of the last evaluated expression.", "answer": true, "explain": "Exactly as the slides say: \"If no return is specified … the result of the last calculation is returned.\""},
        html: `<p><b>Functions</b> package reusable code and structure your script. Built-ins you already know: <code>c()</code>, <code>seq()</code>, <code>rep()</code>, <code>matrix()</code>, <code>list()</code>, <code>data.frame()</code>; plus probability distributions/statistical tests and <code>summary()</code>, <code>sum()</code>, <code>dim()</code>, <code>str()</code> …</p>
<p>Define your own with <code>function(args) { … }</code>. <b>If no <code>return()</code> is given, the result of the last evaluated expression is returned.</b></p>
<p><b>Control flow:</b></p>
<ul><li><code>if (cond) {…} else if (cond) {…} else {…}</code>;</li><li><code>while (cond) {…}</code> repeats until the condition is FALSE;</li><li><code>for (variable in sequence) {…}</code> iterates over a sequence;</li><li>vectorised alternative inside data: <code>ifelse(test, yes, no)</code>.</li></ul>
<p><b>Quick Exercise Q1:</b> sequence 1, 3, 9, 27, … with 30 elements → <code>sol &lt;- 3^(0:29)</code>; <code>sol[30]</code> = 6.863038e+13; <code>format(sol[30], scientific = FALSE)</code> = "68630377364883".</p>
<p><b>Quick Exercise Q2:</b> build a data frame with <code>id = 1:5</code>, <code>group = c(rep("A",3), rep("B",2))</code>, <code>score = seq(10, 50, by = 10)</code> and extract the group-A rows with <code>df[df$group == "A", ]</code>.</p>
<div class="formula" data-tex="a_k = 3^{\\,k-1},\\; k = 1, \\dots, 30 \\quad\\Rightarrow\\quad a_{30} = 3^{29} = 68\\,630\\,377\\,364\\,883 \\approx 6.86 \\times 10^{13}" data-label="Quick Exercise Q1: 3^(0:29)">a_30 = 3^29 ≈ 6.86·10^13</div>
<div class="formula" data-tex="\\texttt{sum\\_of\\_squares}(x) = \\sum_{i=1}^{n} x_i^2, \\qquad (3, 4) \\mapsto 9 + 16 = 25" data-label="Own function from the slides">sum_of_squares(x) = Σ x_i²; (3,4) → 25</div>`,
        food: "<p>A function is a <b>recipe card</b>: ingredients go in, and the last step is what gets served even if nobody writes \"serve\". <code>if/else</code> = \"if too thick, add water\", <code>while</code> = \"stir until it thickens\", <code>for</code> = \"garnish each plate on the pass\".</p>",
        football: "<p>A function is a <b>play in the playbook</b>: give it personnel (arguments) and its last action is the result. <code>if/else</code> is the QB's read, <code>while</code> the hurry-up until the clock stops, <code>for</code> a drill run for each player on the depth chart.</p>",
        moto: "<p>A function is a <b>service procedure card</b>: inputs go in, and the last step's outcome is handed back even without 'return'. <code>if/else</code> = lean the mixture if the plug is sooty, <code>while</code> = bleed until no bubbles, <code>for</code> = check chain tension on each bike.</p>",
        keyPoints: ["ifelse(test, yes, no) is the vectorised if for data columns.", "Q1: sol <- 3^(0:29); sol[30] ≈ 6.86e13.", "Q2: df[df$group == \"A\", ] (note the comma!)."],
        code: [
          { caption: 'Own function', src: 'sum_of_squares <- function(x) {\n  return(sum(x ** 2))\n}\nsum_of_squares(c(3, 4))   #> [1] 25' },
          { caption: 'Control flow skeletons', src: 'if (condition) {\n  # Do something\n} else if (condition) {\n  # Do something else\n} else {\n  # Do something else\n}\nwhile (condition) {\n  # Do something until condition == FALSE\n}\nfor (variable in sequence) {\n  # Do something with variable\n}' },
          { caption: 'Quick Exercises Q1 + Q2 (solutions)', src: '# Q1\nsol <- 3^(0:29)\nsol[30]                              #> [1] 6.863038e+13\nformat(sol[30], scientific = FALSE)  #> [1] "68630377364883"\n# Q2\ndf <- data.frame(\n  id = 1:5,\n  group = c(rep("A", 3), rep("B", 2)),\n  score = seq(10, 50, by = 10)\n)\ndf[df$group == "A", ]\n#>   id group score\n#> 1  1     A    10\n#> 2  2     A    20\n#> 3  3     A    30' }
        ]
      },
      {
        id: 'packages-tidyverse',
        title: 'Packages, the tidyverse, readr and tibble',
        tldr: "Install a package once with install.packages(), load it every session with library(); tidyverse bundles the core packages.",
        check: {"type": "mc", "q": "How often do you run <code>install.packages()</code> vs <code>library()</code>?", "options": ["Both in every session", "library() once, install.packages() every session", "Both only once per computer", "install.packages() once per computer, library() in every session"], "answer": 3, "explain": "Installing downloads the package to disk (once); loading attaches it to the current R session (every time you restart R)."},
        html: `<p><b>Packages</b> extend base R (datasets, ML methods, visualization…).</p>
<ul><li>Install once with <code>install.packages("ggplot2")</code> (from <b>CRAN</b>, the Comprehensive R Archive Network).</li><li>Load each session with <code>library(ggplot2)</code> (or <code>require()</code>).</li><li><code>::</code> calls a function from an <em>installed</em> package without loading it, e.g. <code>ggplot2::ggplot()</code>; this also avoids accidentally calling a same-named function from another package.</li></ul>
<p><b>tidyverse</b> = a bundle of packages: <b>dplyr</b> (data manipulation), <b>forcats</b> (factors), <b>ggplot2</b> (visualization), <b>purrr</b> (functional programming), <b>readr</b> (import rectangular text data), <b>stringr</b> (strings), <b>tibble</b> (better data frames), <b>tidyr</b> (tidy & reshape). <code>library(tidyverse)</code> loads them all.</p>
<p><b>readr – import:</b> base R <code>read.table()</code>, <code>read.csv()</code>, <code>read.delim()</code> → data.frame; readr <code>read_table()</code>, <code>read_csv()</code>, <code>read_delim()</code> → <b>tibble</b>, often <b>2–10× faster</b>, with a progress bar for large files.</p>
<p><b>Export:</b> base <code>write.table()</code>, <code>write.csv()</code>, <code>saveRDS()</code>; readr <code>write_csv()</code>, <code>write_delim()</code>, <code>write_rds()</code> — always encodes strings in <b>UTF-8</b> and dates/date-times in <b>ISO 8601</b>, so files are more likely read back correctly.</p>`,
        food: "<p><code>install.packages()</code> is <b>buying</b> an appliance once; <code>library()</code> is <b>plugging it in</b> for each service. <code>ggplot2::ggplot()</code> borrows one blender by brand name without setting it up, and readr is the delivery dock unpacking CSV crates onto a tibble.</p>",
        football: "<p><code>install.packages()</code> is <b>signing</b> a specialist coach once; <code>library()</code> is <b>activating</b> him for each game. <code>pkg::fun()</code> calls a coach by team + name so you don't get the other \"Coach Smith\".</p>",
        moto: "<p><code>install.packages()</code> is <b>buying</b> a tool for the workshop shelf once; <code>library()</code> puts it on <b>today's bench</b> every session. <code>pkg::fun()</code> asks for one tool by brand + name, so you get the right torque wrench.</p>",
        keyPoints: ["pkg::fun() calls an installed package without loading; avoids name clashes.", "Core: dplyr, forcats, ggplot2, purrr, readr, stringr, tibble, tidyr.", "read_csv() → tibble, often 2–10× faster than read.csv()."],
        code: [{ caption: 'Packages & import/export', src: 'install.packages("ggplot2")   # at least once\nlibrary(ggplot2)              # every session\nggplot2::ggplot()             # without library()\n\nlibrary(tidyverse)\ndat <- read_csv("data.csv")   # tibble\nwrite_csv(dat, "out.csv")\nas.data.frame(dat); as_tibble(dat)' }]
      },
      {
        id: 'pipe',
        title: 'The pipe %>% and ungroup()',
        tldr: "x %>% f(y) means f(x, y): each step's output becomes the next step's first argument.",
        check: {"type": "mc", "q": "<code>x %&gt;% f(y)</code> is equivalent to…", "options": ["f(y, x)", "y(f(x))", "f(x, y)", "f(x) + y"], "answer": 2, "explain": "The left-hand side becomes the FIRST argument of the function on the right."},
        html: `<p>The <b>pipe operator</b> <code>%>%</code> improves the reading flow of sequential operations: <b>the output of the i-th command is automatically used as the (first) input of the next command</b>.</p>
<p>So <code>x %>% f(y)</code> means <code>f(x, y)</code>; you read the code top to bottom like a recipe. (Base R ≥ 4.1 also has the native pipe <code>|&gt;</code>.)</p>
<p><b>Important (slides): if <code>group_by()</code> is used you must use <code>ungroup()</code> afterwards</b> — otherwise the grouping silently sticks to the result and affects later verbs.</p>
<p>Example data <code>mtcars</code>: 1974 Motor Trend magazine, 11 design/performance attributes of 32 cars (1973–74 models).</p>
<div class="formula" data-tex="x \\;\\texttt{\\%>\\%}\\; f(y) \\;\\equiv\\; f(x, y), \\qquad x \\;\\texttt{\\%>\\%}\\; f() \\;\\texttt{\\%>\\%}\\; g() \\;\\equiv\\; g(f(x))" data-label="The pipe: left side becomes the FIRST argument">x %&gt;% f(y) ≡ f(x, y); x %&gt;% f() %&gt;% g() ≡ g(f(x))</div>`,
        food: "<p>The pipe is a <b>kitchen conveyor belt</b>: each station's tray rolls straight into the next, with no need to name intermediate trays. <code>group_by()</code> adds coloured dividers to the belt; <code>ungroup()</code> removes them before the next order.</p>",
        football: "<p>The pipe is a <b>drive</b>: the ball spot after one play is automatically the start of the next, so you never re-spot it manually. <code>group_by()</code> splits the film by team; <code>ungroup()</code> resets the film room before the next meeting.</p>",
        moto: "<p>The pipe is the <b>service lane</b>: the bike leaving the wash bay rolls straight into inspection, then tuning, with no parking in between. <code>group_by()</code> = lanes by brand; <code>ungroup()</code> removes the lane dividers before the next job.</p>",
        viz: [{ title: 'Same idea in three worlds: a pipe chain', caption: "Press Next %>%: each line's output feeds the next line; switch the lens for dishes, players or bikes.", mount: vizTopK }],
        keyPoints: ["Pipelines read top to bottom; base R ≥ 4.1 also has |>.", "After group_by(), finish with ungroup() so grouping doesn't stick."],
        code: [{ caption: 'Slides: full pipe example on mtcars', src: 'mtcars %>%\n  as_tibble() %>%\n  filter(vs == 0) %>%\n  group_by(am) %>%\n  summarize(\n    no.of.cars = n(),\n    avg.hp = mean(hp),\n    min.wt = min(wt)) %>%\n  ungroup()\n#> # A tibble: 2 x 4\n#>      am no.of.cars avg.hp min.wt\n#> 1     0         12   194.   3.44\n#> 2     1          6   181.   2.14' }]
      },
      {
        id: 'dplyr-verbs',
        title: 'dplyr verbs: filter, select, mutate, arrange, slice_*',
        tldr: "Each dplyr verb does one job: filter rows, select columns, mutate adds columns, arrange sorts, slice_* picks rows.",
        check: {"type": "tf", "q": "<code>filter(displ &gt; 3, hwy &gt;= 25)</code> keeps rows that meet EITHER condition.", "answer": false, "explain": "Comma-separated conditions in filter() are combined with AND (25 rows in mpg). Use <code>|</code> for OR."},
        html: `<p><b>dplyr</b> is a <em>grammar of data manipulation</em> — a consistent set of verbs:</p>
<ul><li><code>filter()</code> keeps <b>rows</b> (observations) meeting conditions; several comma-separated conditions are combined with AND: <code>filter(carb == 4, cyl &gt; 4)</code>. Use <code>|</code> for OR, <code>%in%</code> for set membership.</li>
<li><code>select()</code> keeps <b>columns</b> (variables): <code>select(c(mpg, cyl, hp, vs, am))</code> or <code>select(mpg, cyl)</code>.</li>
<li><code>mutate()</code> adds new variables; new columns may use columns created <em>just before</em> in the same call; works on grouped data too. Example: <code>gas.per.100km = (100 * 3.78541 / 1.60934) / mpg</code> then <code>hp.cond = ifelse(gas.per.100km &lt; 11, hp, -hp)</code>.</li>
<li><code>arrange()</code> sorts ascending; <code>arrange(desc(x))</code> descending.</li>
<li><code>slice_head(n = 10)</code> takes the first n rows (also <code>slice_tail</code>, <code>slice_max(x, n=)</code>, <code>slice_min</code>, <code>slice_sample</code>).</li>
<li><code>group_by()</code> + <code>summarise()</code>: see next section. Scoped variants <code>*_at</code>, <code>*_if</code>, <code>*_all</code> apply mutate/summarise to specific or all variables.</li></ul>
<div class="trap"><code>filter</code> = rows, <code>select</code> = columns. Don\'t swap them. And <code>filter(x = 3)</code> is an error — comparison needs <code>==</code>.</div>
<div class="formula" data-tex="\\texttt{filter}(c_1, c_2) = \\{\\, \\text{rows } r : c_1(r) \\land c_2(r) \\,\\}" data-label="Comma inside filter() = AND">filter(c1, c2) keeps rows where c1 AND c2</div>
<div class="formula" data-tex="\\text{gas.per.100km} = \\frac{100 \\cdot 3.78541 / 1.60934}{\\text{mpg}} \\approx \\frac{235.2}{21} \\approx 11.2" data-label="mutate() example: litres per 100 km from miles per gallon">gas.per.100km = (100·3.78541/1.60934)/mpg ≈ 11.2 for mpg = 21</div>`,
        food: "<p>On the conveyor, <b>filter</b> keeps only ripe tomatoes (rows), <b>select</b> folds the sheet to a few columns, and <b>mutate</b> adds \"cost per portion\". <b>arrange(desc(...))</b> lines items up from most expensive, and <b>slice_head(n = 3)</b> takes the top three for tonight's special.</p>",
        football: "<p>On a drive, <b>filter(pos == \"WR\")</b> keeps only wide receivers, <b>select</b> keeps the receiving columns, and <b>mutate(ypc = yds / rec)</b> adds yards per catch. <b>arrange(desc(yds))</b> then <b>slice_head(n = 5)</b> gives the Pro Bowl shortlist.</p>",
        moto: "<p>In the service lane, <b>filter(cyl == 2)</b> keeps only the twins, <b>select</b> keeps a few columns, and <b>mutate</b> adds power-to-weight. <b>arrange(desc(top_speed))</b> puts the fastest first and <b>slice_head(n = 3)</b> takes three; where it breaks, no bike actually moves.</p>",
        keyPoints: ["Comma in filter() = AND; use | for OR, %in% for sets.", "mutate may reuse columns just created; ifelse() gives conditional values.", "Top-k: arrange(desc(x)) %>% slice_head(n = k)."],
        code: [{ caption: 'Slides: filter / select / mutate on mtcars', src: 'mtcars %>% as_tibble() %>%\n  filter(carb == 4, cyl > 4)          # 10 rows\n\nmtcars %>% as_tibble() %>%\n  select(c(mpg, cyl, hp, vs, am))      # 32 x 5\n\nmtcars %>% as_tibble() %>%\n  mutate(\n    gas.per.100km = (100 * 3.78541 / 1.60934) / mpg,\n    hp.cond = ifelse(gas.per.100km < 11, hp, -hp)\n  ) %>%\n  filter(hp == 110) %>%\n  select(mpg, gas.per.100km, hp, hp.cond)\n#>     mpg gas.per.100km    hp hp.cond\n#> 1  21            11.2   110    -110\n#> 2  21            11.2   110    -110\n#> 3  21.4          11.0   110     110' }],
        viz: [{ title: 'dplyr pipeline machine (mpg sample)', caption: "Press \"Next step\" to see the table after each verb (26-row sample, so counts differ from full mpg).", mount: vizPipeline },
          { title: 'Try it yourself: R Lab (Tutorial 00 e)', caption: "Real dplyr on the full 234-row mpg: mutate a column, then select five.", mount(el, SG) { if (!SG.rlab) { el.textContent = 'R Lab failed to load.'; return; } return SG.rlab.mount(el, { exercises: ['t00e'], freePlay: false }); } }]
      },
      {
        id: 'summarise-group',
        title: 'summarise() and group_by()',
        tldr: "summarise() collapses data to one row, or one row per group after group_by(), which alone only tags rows.",
        check: {"type": "mc", "q": "How many rows does this pipeline return (full mpg data)?", "code": "mpg %>%\n  group_by(class) %>%\n  summarise(n = n())", "options": ["7 (one per class)", "234", "1", "11"], "answer": 0, "explain": "summarise() returns one row per group; mpg has 7 classes (2seater, compact, midsize, minivan, pickup, subcompact, suv)."},
        html: `<p><code>summarise()</code> (or <code>summarize()</code>) builds a user-specified aggregation: one row for the whole data, or <b>one row per group</b> if preceded by <code>group_by()</code>. Helper functions:</p>
<ul><li><code>n()</code>, <code>n_distinct()</code>: number of (distinct) observations</li><li><code>mean()</code>, <code>median()</code>: location</li><li><code>sd()</code>, <code>IQR()</code>, <code>mad()</code>: spread</li><li><code>first()</code>, <code>last()</code>, <code>nth()</code>: first, last, n-th element</li><li><code>any()</code>, <code>all()</code>: logical aggregation</li><li>also <code>min()</code>, <code>max()</code>, <code>sum()</code></li></ul>
<p>Whole data: <code>mtcars %>% summarize(no.of.cars = n(), avg.hp = mean(hp), min.wt = min(wt))</code> → 1 row: 32, 147, 1.51. By group <code>group_by(cyl)</code> → 3 rows: cyl 4 → 11 cars, avg.hp 82.6; cyl 6 → 7, 122; cyl 8 → 14, 209.</p>
<p><code>group_by()</code> alone does <b>not change the values</b> — it only marks groups (tibble prints <code># Groups: cyl [3]</code>). Then end with <code>ungroup()</code>.</p>
<div class="formula" data-tex="\\bar{x}_g = \\frac{1}{n_g} \\sum_{i \\in g} x_i, \\qquad \\#\\text{rows after summarise} = \\#\\text{groups}" data-label="summarise(mean()) after group_by(): one row per group">mean per group = (1/n_g) Σ x_i; rows out = number of groups</div>`,
        food: "<p><b>group_by(shelf)</b> sorts the pantry sheet onto shelves without cooking anything; items just get a shelf tag. <b>summarise(avg_price = mean(price), n = n())</b> then writes one line per shelf, turning a 40-line inventory into a 4-line report.</p>",
        football: "<p><b>group_by(team)</b> splits the league-wide WR sheet by team, and <b>summarise(avg_yds = mean(yds), n = n())</b> gives one standings-style line per team. Without group_by, summarise gives a single league-wide line.</p>",
        moto: "<p><b>group_by(brand)</b> parks the bikes in one <b>garage per brand</b> without changing them; each just gets a tag. <b>summarise(n = n(), avg_hwy = mean(hwy))</b> writes ONE whiteboard line per garage (without group_by: one line for the whole workshop).</p>",
        keyPoints: ["Helpers: n(), n_distinct(), mean, median, sd, IQR, mad, first/last/nth, any/all.", "Rows out = number of groups (mpg by class → 7)."],
        code: [{ caption: 'Slides: summarise whole vs grouped', src: 'mtcars %>% as_tibble %>%\n  summarize(no.of.cars = n(), avg.hp = mean(hp), min.wt = min(wt))\n#> 1         32   147.   1.51\n\nmtcars %>% as_tibble() %>%\n  group_by(cyl) %>%\n  summarize(no.of.cars = n(), avg.hp = mean(hp), min.wt = min(wt)) %>%\n  ungroup()\n#>     cyl no.of.cars avg.hp min.wt\n#> 1     4         11   82.6   1.51\n#> 2     6          7  122.    2.62\n#> 3     8         14  209.    3.17' }],
        viz: [{ title: 'group_by → summarise, visually', caption: "Press summarise() to collapse each group of dots to one output row.", mount: vizGroup },
          { title: 'Same idea in three worlds: group_by → summarise', caption: "Step 1 sorts 9 rows into containers; step 2 replaces each with one summary row.", mount: vizGroupBins }]
      },
      {
        id: 'tidy-pivot',
        title: 'Tidy data and pivoting with tidyr',
        tldr: "Tidy data: each variable a column, each observation a row, each value a cell.",
        check: {"type": "mc", "q": "A 4-row wide table has 3 measurement columns (control, cond1, cond2). After <code>pivot_longer()</code> on those 3, how many rows?", "options": ["4", "7", "15", "12"], "answer": 3, "explain": "Rows × pivoted columns = 4 × 3 = 12 (each old cell becomes its own row)."},
        html: `<p>A <b>tidy</b> data set satisfies three properties (Wickham &amp; Grolemund, <em>R for Data Science</em>): <b>1.</b> each variable is a separate column, <b>2.</b> each observation is a separate row, <b>3.</b> each value has its own cell.</p>
<p>Data can come in the wrong shape: a <b>wide</b> table (too many variables whose information belongs in one — e.g. columns control/cond1/cond2) or a <b>long</b> table (one variable whose information should be spread across several).</p>
<ul><li><code>pivot_longer(control:cond2, names_to = "condition", values_to = "measurement")</code>: wide → long (4×5 → 12×4).</li><li><code>pivot_wider(names_from = "condition", values_from = "measurement")</code>: long → wide (back to 4×5).</li></ul>
<p>Rows after <code>pivot_longer</code> = (rows) × (number of pivoted columns) = 4 × 3 = 12.</p>
<div class="formula" data-tex="n_{\\text{long}} = n_{\\text{wide}} \\times k = 4 \\times 3 = 12, \\qquad p_{\\text{long}} = (5 - 3) + 2 = 4" data-label="pivot_longer on k = 3 columns: rows and columns afterwards">rows = 4 × 3 = 12; cols = (5 − 3) + 2 = 4</div>`,
        food: "<p>A tasting sheet with a column per dish is <b>wide</b>; one row per <b>(taster, dish)</b> pair with \"dish\" and \"score\" columns is <b>long</b> (tidy). <code>pivot_longer</code> unstacks the dish columns into rows and <code>pivot_wider</code> rebuilds the sheet.</p>",
        football: "<p>A season sheet with week1–week3 yard columns is <b>wide</b>; a game log with one row per <b>(player, week)</b> is <b>long</b> (tidy). <code>pivot_longer</code> turns the week columns into rows and <code>pivot_wider</code> folds the log back.</p>",
        moto: "<p>A <b>dyno sheet</b> with run1–run3 horsepower columns is <b>wide</b>; one row per <b>(bike, run)</b> is <b>long</b> (tidy). <code>pivot_longer</code> gives 4 bikes × 3 runs = 12 rows, and <code>pivot_wider</code> folds them back.</p>",
        keyPoints: ["pivot_longer: wide → long (names_to, values_to).", "pivot_wider: long → wide (names_from, values_from).", "Long rows = wide rows × pivoted columns (4 × 3 = 12)."],
        code: [{ caption: 'Slides: pivoting', src: 'old_wide <- read_table("\nsubject sex control cond1 cond2\n1 M 7.9 12.3 10.7\n2 F 6.3 10.6 11.1\n3 F 9.5 13.1 13.8\n4 M 11.5 13.4 12.9\n")\nnew_long <- old_wide %>%\n  pivot_longer(control:cond2, names_to = "condition", values_to = "measurement")\n#> # A tibble: 12 x 4\nnew_wide <- new_long %>%\n  pivot_wider(names_from = "condition", values_from = "measurement")\n#> # A tibble: 4 x 5' }],
        viz: [{ title: 'Wide ⇄ long', caption: "Each colour is one condition: a column when wide, a value in \"condition\" when long.", mount: vizPivot }]
      },
      {
        id: 'ggplot-grammar',
        title: 'ggplot2: the grammar of graphics',
        tldr: "A ggplot is data + aesthetic mappings (aes) + at least one geom layer, combined with +.",
        check: {"type": "tf", "q": "<code>ggplot(mpg, aes(displ, hwy))</code> on its own (no geom) already draws the scatter points.", "answer": false, "explain": "Without a layer you only get an empty panel with axes; add <code>+ geom_point()</code> to draw the points."},
        html: `<p><b>ggplot2</b> is a powerful visualization package based on Leland Wilkinson\'s <b>(layered) Grammar of Graphics</b>.</p>
<ul><li><b>Advantages:</b> high level of abstraction, high-quality images, sticks to essential design rules, easy to generate good plots, active development & community.</li><li><b>Disadvantages:</b> <b>no 3D support</b>, and fine-tuning to perfection takes effort/knowledge.</li></ul>
<p>A graphic is built by combining components:</p>
<ul><li><b>data</b> (always a data frame);</li><li><b>aesthetic mappings</b>: visual properties mapped to columns (x, y, colour, shape, fill), e.g. categorical <code>sex</code> → colour, or continuous temperature → colour gradient;</li><li><b>geoms</b>: geometric objects (point, line, bar, boxplot …);</li><li><b>facets</b>: multiple panels for subsets.</li></ul>
<p>Each <b>layer</b> adds information; layers are combined with <code>+</code>. There are <b>no standalone methods</b> like <code>plot</code>, <code>hist</code>, <code>scatterplot</code>.</p>
<p><b>Syntax:</b> <code>ggplot()</code> specifies data (1st argument) and aesthetics (2nd, <code>aes()</code>) and returns a plot object of class <code>ggplot</code>; it <b>cannot be displayed without at least one layer</b>. Each layer may have its own aesthetics.</p>
<p>Example data: <code>diamonds</code> (~54,000 diamonds) subsetted to colours F–I and 200 random rows with <code>set.seed(123)</code>.</p>
<p><code>aes(x = carat, y = price)</code> + <code>geom_point()</code> = scatterplot; add <code>shape = cut</code>, <code>color = cut</code>, or both to distinguish groups.</p>
<div class="formula" data-tex="\\text{plot} = \\text{data} + \\text{aes} + \\text{geom}_1 + \\dots + \\text{geom}_L \\;(+\\; \\text{facets} + \\text{theme})" data-label="Grammar of graphics: layers combined with +">plot = data + aes + geoms (+ facets + theme)</div>`,
        food: "<p>A ggplot is <b>plating a dish</b>: data = ingredients, aes = the plating plan, geom = the form (dots of purée, stacked bars), <code>+</code> = the next component. An empty <code>ggplot()</code> is a set plate with nothing on it.</p>",
        football: "<p>A ggplot is a <b>film-room chart</b>: data = play-by-play sheet, aes = assignments (x, y, colour), geom = how each play is drawn, facets = one panel per quarter. <code>ggplot()</code> without a geom is a formation with no play called.</p>",
        moto: "<p>A ggplot is a <b>track-day telemetry chart</b>: data = lap-timer log, aes = which channel goes where, geom = one dot per bike, <code>+</code> = bolting on the next part. <code>ggplot()</code> without a geom is a frame with no engine.</p>",
        keyPoints: ["aes maps columns to x, y, colour, shape, fill.", "ggplot() alone draws an empty panel; no standalone plot()/hist().", "Downside: no 3D support in ggplot2."],
        code: [{ caption: 'Slides: diamonds subset & scatterplots', src: 'data(diamonds)\nds <- filter(diamonds, color %in% c("F", "G", "H", "I"))\nset.seed(123)\nids <- sample(1:nrow(ds), size = 200L, replace = FALSE)\nds <- ds[ids, ]\n\nggplot(data = ds, mapping = aes(x = carat, y = price)) +\n  geom_point()\nggplot(data = ds, mapping = aes(x = carat, y = price, shape = cut)) + geom_point()\nggplot(data = ds, mapping = aes(x = carat, y = price, color = cut)) + geom_point()\nggplot(data = ds, mapping = aes(x = carat, y = price, shape = cut, color = cut)) + geom_point()' }],
        viz: [{ title: 'Grammar-of-graphics builder (mpg sample)', caption: "Change one grammar component at a time and watch the R code update.", mount: vizGG },
          { title: 'Exploded view: a ggplot is a stack of layers', caption: "Add layers one + at a time: below 3 layers there is no geom, so the panel is empty.", mount: vizLayers }]
      },
      {
        id: 'ggplot-geoms',
        title: 'Geoms and facets: bars, histograms, boxplots, violins, jitter',
        tldr: "Pick the geom by data type: bars count categories, histograms bin continuous x, boxplots/violins compare y across groups.",
        check: {"type": "mc", "q": "Which <code>geom_bar()</code> position makes every bar the same height (1) so you compare proportions, as in this chart?", figure: (el, SG) => qBars(el, SG, 'fill'), figureCaption: "Bars of class counts split by year.", "options": ["\"stack\"", "\"dodge\"", "\"fill\"", "\"identity\""], "answer": 2, "explain": "position = \"fill\" stacks and rescales every bar to 1; \"dodge\" puts groups side by side, \"stack\" (default) piles up counts."},
        html: `<ul><li><b>Bar plot</b> (counts of a categorical x): <code>aes(x = cut) + geom_bar()</code>. With <code>fill = color</code> → <b>stacked</b> bars; <code>geom_bar(position = "dodge")</code> → side by side; <code>position = "fill"</code> → <b>proportions</b> (each bar height 1).</li>
<li><b>Histogram</b> (distribution of a continuous x): <code>geom_histogram()</code>; message <code>stat_bin() using bins = 30. Pick better value binwidth.</code></li>
<li><b>Boxplot</b> of continuous y per category x: <code>aes(x = cut, y = carat) + geom_boxplot()</code>; <b>violin</b>: <code>geom_violin()</code> (density shape); add <code>fill = cut</code> for colour.</li>
<li><b>Multiple geoms</b>: <code>geom_boxplot() + geom_jitter()</code> overlays the raw (slightly jittered) points.</li></ul>
<p><b>Facets</b> split the data by one or two categorical variables into panels: <code>facet_grid(rows = vars(cut), cols = vars(color))</code> builds a grid; <code>facet_wrap(cut ~ color)</code> is similar but wraps panels and you cannot fix the row variable. With n and m levels you get <b>n × m panels</b> (5 cuts × 4 colours = 20).</p>
<div class="formula" data-tex="\\#\\text{panels} = n_{\\text{rows}} \\times m_{\\text{cols}} = 5 \\times 4 = 20" data-label="facet_grid(rows = vars(cut), cols = vars(color))">panels = 5 × 4 = 20</div>
<div class="formula" data-tex="\\text{height}(x, c) = \\frac{\\text{count}(x, c)}{\\sum_{c'} \\text{count}(x, c')}, \\qquad \\sum_{c} \\text{height}(x, c) = 1" data-label="position fill: every bar sums to 1">height = count(x,c) / count(x); each bar sums to 1</div>`,
        food: "<p>Bars count plates per dish type: stacked splits each bar by sauce, dodge puts sauces side by side, fill shows each sauce's share. A boxplot is the spread of cooking times per chef, and facets repeat the chart per restaurant branch.</p>",
        football: "<p>Bars count plays per formation: stacked splits run/pass inside each bar, dodge puts them side by side, fill shows the run-pass percentage. A boxplot is 40-yard-dash times per position group, and facet_grid(rows = quarter, cols = down) gives one mini chart per quarter × down.</p>",
        moto: "<p>Bars count bikes per class: stacked splits by fuel type, dodge puts them side by side, fill shows each share. A boxplot is tyre wear per compound (a violin shows its full shape), and facets give one mini chart per track × session.</p>",
        keyPoints: ["geom_bar position: \"stack\" (default), \"dodge\", \"fill\" (proportions).", "Histogram default 30 bins; geom_jitter overlays raw points on boxplots.", "facet_grid(rows=, cols=) gives n×m panels; facet_wrap wraps them."],
        code: [{ caption: 'Slides: geoms & facets', src: 'ggplot(ds, aes(x = cut)) + geom_bar()\nggplot(ds, aes(x = cut, fill = color)) + geom_bar()\nggplot(ds, aes(x = cut, fill = color)) + geom_bar(position = "dodge")\nggplot(ds, aes(x = cut, fill = color)) + geom_bar(position = "fill")\nggplot(ds, aes(x = carat)) + geom_histogram()\nggplot(ds, aes(x = cut, y = carat)) + geom_boxplot()\nggplot(ds, aes(x = cut, y = carat)) + geom_violin()\nggplot(ds, aes(x = cut, y = carat)) + geom_boxplot() + geom_jitter()\nggplot(ds, aes(x = cut, y = carat, fill = cut)) + geom_violin()\n\nggplot(ds, aes(x = carat, y = price, shape = cut, colour = cut)) +\n  geom_point() + facet_grid(cols = vars(color))\n... + facet_grid(rows = vars(cut), cols = vars(color))\n... + facet_wrap(cut ~ color)' }],
        viz: [{ title: 'Try it yourself: R Lab (boxplot)', caption: "Turn the scatter into a boxplot of hwy per class, with axis labels.", mount(el, SG) { if (!SG.rlab) { el.textContent = 'R Lab failed to load.'; return; } return SG.rlab.mount(el, { exercises: ['r11'], freePlay: false }); } }]
      },
      {
        id: 'ggplot-themes',
        title: 'Themes, labels and saving plots',
        tldr: "Themes restyle only non-data parts; labs() sets titles and axis labels; ggsave() saves the last plot.",
        check: {"type": "mc", "q": "What does <code>+ theme_minimal()</code> change?", "options": ["Only non-data elements such as background, grid lines and fonts", "The data values that are plotted", "Which geom is drawn", "The aesthetic mappings"], "answer": 0, "explain": "Themes never touch the data or mappings — they control the look of non-data elements."},
        html: `<p><b>Themes</b> control the <b>non-data</b> components of a plot (elements like <code>plot.title</code> [text] or <code>legend.background</code> [rectangle]). Reasons: a style guide (e.g. black &amp; white), axis breaks, legend position, larger labels, margins, own colour palette. Two combinable approaches:</p>
<ul><li>apply a predefined theme: <code>theme_bw()</code>, <code>theme_grey()</code>, <code>theme_minimal()</code>;</li><li>change only specific parts: <code>theme(legend.position = "top", plot.title = element_text(colour = "tomato"))</code>.</li></ul>
<p>Labels: <code>labs(x = "Cut", y = "Carat", title = "Title")</code>. Build your own theme as a function returning <code>theme(...)</code> and set it globally with <code>theme_set(myTheme())</code>. <code>last_plot()</code> returns the most recent plot.</p>
<p><b>Saving</b> with <code>ggsave("figure.pdf")</code>:</p>
<ul><li>only the file name is mandatory; by default it saves the <b>last plot</b> (<code>last_plot()</code>);</li><li><code>ggsave("figure.pdf", plot = myplot)</code> saves a stored object;</li><li>the <b>file extension selects the device</b> (pdf, eps, png, jpeg, svg …).</li></ul>
<div class="note">Resources: RStudio cheatsheets, ggplot2 online docs, StackOverflow; books: Wickham (2016) <em>ggplot2: Elegant Graphics for Data Analysis</em>; Chang (2018) <em>R Graphics Cookbook</em>.</div>`,
        food: "<p>The theme is the <b>tableware and décor</b>: plates, slate, where the menu card sits, but never the food (data). <code>labs()</code> writes the menu names and <code>ggsave()</code> is the menu photo, whose file ending picks the format.</p>",
        football: "<p>The theme is the <b>uniform and broadcast graphics</b>: jerseys and where the score bug sits, but never the score (data). <code>theme_set()</code> is the network's standard look, and <code>ggsave()</code> exports the clip as .png or .pdf.</p>",
        moto: "<p>The theme is the <b>paint job and decals</b>: livery and number-board position, never the engine (data). <code>theme_set()</code> applies the team livery to every bike, and <code>ggsave()</code> takes the brochure photo in the format the file ending picks.</p>",
        keyPoints: ["Use theme_bw()/theme_minimal() or tweak parts via theme(legend.position = ...).", "theme_set() applies a theme globally.", "The file extension picks the device: .pdf, .png, .svg …"],
        code: [{ caption: 'Slides: themes & ggsave', src: 'last_plot() + theme_bw()\nlast_plot() + theme(legend.position = "top",\n                    plot.title = element_text(colour = "tomato"))\nggplot(ds, aes(x = cut, y = price)) + geom_boxplot() + theme_minimal()\nggplot(ds, aes(x = cut, y = price)) + geom_boxplot() +\n  labs(x = "Cut", y = "Carat", title = "Title") +\n  theme(plot.title = element_text(colour = "blue", size = 15))\n\nmyTheme = function() {\n  theme(\n    legend.position = "top",\n    panel.background = element_rect(fill = NA, colour = NA),\n    plot.background = element_rect(fill = NA, colour = NA)\n  )\n}\ntheme_set(myTheme())\n\nggsave("figure.pdf")                 # last plot\nggsave("figure.pdf", plot = myplot)  # a stored plot\nggsave("figure.png"); ggsave("figure.eps")' }]
      },
      {
        id: 'tutorial-00',
        title: 'Tutorial 00: the mpg exercises (a)–(g)',
        tldr: "Tutorial 00 drills filter, arrange + slice_head, mutate + select and group_by + summarise on the 234-car mpg data.",
        check: {"type": "mc", "q": "Which pipeline answers (d) \"the 10 cars with the highest highway fuel economy\"?", "options": ["mpg %>% filter(hwy > 10)", "mpg %>% arrange(hwy) %>% slice_head(n = 10)", "mpg %>% arrange(desc(hwy)) %>% slice_head(n = 10)", "mpg %>% slice_head(n = 10) %>% arrange(desc(hwy))"], "answer": 2, "explain": "Sort descending first, THEN take the first 10. arrange(hwy) gives the worst cars; slicing before sorting just reorders the first 10 rows of the data."},
        html: `<p>Data: <code>mpg</code> from ggplot2 — 234 cars × 11 columns: <code>manufacturer, model, displ</code> (engine size in litres), <code>year, cyl, trans, drv, cty</code> (city miles/gallon), <code>hwy</code> (highway mpg), <code>fl</code> (fuel type), <code>class</code>.</p>
<ol type="a"><li><b>Look at the data:</b> <code>library(tidyverse); mpg %>% head()</code>, help via <code>?mpg</code> / <code>help(mpg)</code>.</li>
<li><b>All Audi cars:</b> <code>mpg %>% filter(manufacturer == "audi")</code> → 18 rows.</li>
<li><b>displ &gt; 3 and hwy ≥ 25:</b> <code>filter(displ &gt; 3, hwy &gt;= 25)</code> → 25 rows (e.g. Audi a4 3.1, Corvette 5.7/6.2, Malibu).</li>
<li><b>Top 10 by hwy:</b> <code>arrange(desc(hwy)) %>% slice_head(n = 10)</code> → VW jetta &amp; new beetle (44), new beetle (41), corolla (37), civic (36) …</li>
<li><b>avg_mpg:</b> <code>mutate(avg_mpg = (cty + hwy) / 2) %>% select(manufacturer, model, cty, hwy, avg_mpg)</code> → 234 × 5, first row 23.5.</li>
<li><b>Average hwy per manufacturer, descending:</b> <code>group_by(manufacturer) %>% summarise(avg_hwy = mean(hwy)) %>% arrange(desc(avg_hwy))</code> → 15 rows, honda 32.6 top, land rover 16.5 last.</li>
<li><b>Count and average cty per class:</b> <code>group_by(class) %>% summarise(n_cars = n(), avg_cty = mean(cty))</code> → 7 classes, suv most common (62), subcompact highest avg_cty (20.4).</li></ol>
<div class="trap">(d) without <code>desc()</code> gives the 10 <em>worst</em> cars. (c) uses <code>&gt;</code> for displ but <code>&gt;=</code> for hwy ("at least 25"). (f) must sort <em>after</em> summarise, on the new column <code>avg_hwy</code>.</div>
<div class="formula" data-tex="\\text{avg\\_mpg} = \\frac{\\text{cty} + \\text{hwy}}{2} = \\frac{18 + 29}{2} = 23.5" data-label="Tut 00 (e), first row">avg_mpg = (cty + hwy)/2 = (18+29)/2 = 23.5</div>`,
        food: "<p>mpg is the pantry sheet: (b) keeps one supplier, (c) big jars that are still light, (d) the 10 freshest items. (e) adds an \"average quality\" column, (f) averages per supplier best-first, and (g) counts and averages per shelf.</p>",
        football: "<p>mpg is a roster: (b) keeps one team, (c) big bodies who still run fast, (d) the top 10 by a stat. (e) adds a mean-of-two-stats column, (f) ranks team averages, and (g) gives headcount and average per position group.</p>",
        moto: "<p>mpg is the workshop's bike list: (b) keeps one brand, (c) big engines that are still frugal, (d) the 10 most economical. (e) adds (cty + hwy) / 2, (f) ranks brand averages, and (g) gives bike count and average city economy per class.</p>",
        keyPoints: ["(c) filter(displ > 3, hwy >= 25): comma = AND, 25 rows.", "(d) arrange(desc(hwy)) first, then slice_head(n = 10).", "(f) sort after summarise, on the new avg_hwy column."],
        code: [{ caption: 'Tutorial 00 — full solution', src: 'library(tidyverse)\n# (a)\nmpg %>% head()\n# ?mpg   or   help(mpg)\n\n# (b)\nmpg %>%\n  filter(manufacturer == "audi")\n\n# (c)\nmpg %>%\n  filter(displ > 3, hwy >= 25)\n\n# (d)\nmpg %>%\n  arrange(desc(hwy)) %>%\n  slice_head(n = 10)\n\n# (e)\nmpg %>%\n  mutate(avg_mpg = (cty + hwy) / 2) %>%\n  select(manufacturer, model, cty, hwy, avg_mpg)\n\n# (f)\nmpg %>%\n  group_by(manufacturer) %>%\n  summarise(avg_hwy = mean(hwy)) %>%\n  arrange(desc(avg_hwy))\n\n# (g)\nclass_summary <- mpg %>%\n  group_by(class) %>%\n  summarise(\n    n_cars = n(),\n    avg_cty = mean(cty)\n  )\nclass_summary' }],
        viz: [{ title: 'Predict, then reveal: (f) and (g) on the full mpg', caption: "Guess the ranking, then reveal the official values on the full 234-row mpg.", mount: vizTutResults }]
      }
    ],
    pitfalls: [
      'Exam trap: R indexing starts at 1, not 0 — v[1] is the first element, v[0] returns an empty vector.',
      'Exam trap: filter() works on rows, select() on columns — swapping them is the most common mistake.',
      'Exam trap: filter(x = 3) is wrong; comparisons need ==. Commas inside filter() mean AND.',
      'Exam trap: arrange(hwy) sorts ascending — for "highest" you need arrange(desc(hwy)).',
      'Exam trap: group_by() alone changes no values; only summarise() collapses rows. Always ungroup() afterwards (slides).',
      'Exam trap: c() coerces to the most general type — c(1, "a") is a character vector, so arithmetic fails.',
      'Exam trap: df[df$group == "A"] without the comma selects columns, not rows — write df[df$group == "A", ].',
      'Exam trap: l[2] returns a list; l[[2]] or l$name returns the element itself.',
      'Exam trap: matrix() fills column by column; matrix(1:10, nrow = 2)[1, ] is 1 3 5 7 9.',
      'Exam trap: install.packages() once, library() every session; ggplot() with no geom draws an empty panel.'
    ],
    flashcards: [
      { q: 'Four main data types in R?', a: 'logical, numeric (double), integer, character (plus complex and factor).' },
      { q: 'What does <code>class()</code> do?', a: 'Returns the data type/class of an object, e.g. class("Hello") = "character".' },
      { q: 'What is a factor?', a: 'R\'s representation of categorical data: values restricted to a set of levels.' },
      { q: 'Result of <code>c(TRUE, FALSE, 1, 2)</code>?', a: '1 0 1 2 — coerced to numeric (most general type).' },
      { q: '<code>seq(0, 2, by = 0.5)</code>?', a: '0.0 0.5 1.0 1.5 2.0' },
      { q: '<code>rep(1:3, each = 2)</code> vs <code>rep(1:3, times = 2)</code>?', a: 'each: 1 1 2 2 3 3; times: 1 2 3 1 2 3' },
      { q: 'v &lt;- seq(10,100,by=10); <code>v[v &lt;= 50]</code>?', a: '10 20 30 40 50 (logical indexing).' },
      { q: 'How does matrix() fill values?', a: 'Column by column; all elements must have the same type.' },
      { q: 'Two ways to take an element out of a list?', a: '<code>l$name</code> or <code>l[[index]]</code> (double brackets).' },
      { q: 'What is a data frame?', a: 'A list of equal-length columns; columns may differ in type; each row = one observation.' },
      { q: 'Three benefits of tibbles?', a: 'Better printing incl. type per column; allows non-syntactic names; never changes variable names (no "X" prefix).' },
      { q: 'What does a function return without return()?', a: 'The value of the last evaluated expression.' },
      { q: 'install.packages() vs library() vs ::?', a: 'Install once from CRAN; load per session; pkg::fun() calls an installed function without loading (and avoids name clashes).' },
      { q: 'Name the core tidyverse packages.', a: 'dplyr, forcats, ggplot2, purrr, readr, stringr, tibble, tidyr.' },
      { q: 'readr vs base import?', a: 'read_csv() → tibble, 2–10× faster, progress bar; read.csv() → data.frame. write_csv uses UTF-8 and ISO 8601.' },
      { q: 'What does <code>%>%</code> do?', a: 'Passes the output of the left command as the first input to the next command: x %>% f(y) = f(x, y).' },
      { q: 'Must-do after group_by()?', a: 'ungroup() at the end of the pipeline.' },
      { q: 'filter vs select?', a: 'filter keeps rows (observations) by condition; select keeps columns (variables).' },
      { q: 'Helper functions for summarise?', a: 'n(), n_distinct(), mean(), median(), sd(), IQR(), mad(), first(), last(), nth(), any(), all().' },
      { q: 'Top 10 cars by hwy?', a: '<code>mpg %>% arrange(desc(hwy)) %>% slice_head(n = 10)</code>' },
      { q: 'Three properties of tidy data?', a: 'Each variable a column; each observation a row; each value its own cell.' },
      { q: 'pivot_longer vs pivot_wider arguments?', a: 'pivot_longer(cols, names_to, values_to): wide → long. pivot_wider(names_from, values_from): long → wide.' },
      { q: 'The three core components of a ggplot?', a: 'data, aesthetic mappings aes(), geoms — combined with + (plus facets, themes).' },
      { q: 'geom_bar position options?', a: '"stack" (default), "dodge" (side by side), "fill" (proportions).' },
      { q: 'facet_grid vs facet_wrap?', a: 'grid: rows and cols variables define a grid; wrap: wraps panels, row variable not fixable.' },
      { q: 'ggsave defaults?', a: 'Only filename is required; saves last_plot(); extension chooses the device (pdf, png, eps, svg…).' },
      { q: 'Tut 00 (g) code?', a: '<code>mpg %>% group_by(class) %>% summarise(n_cars = n(), avg_cty = mean(cty))</code>' }
    ],
    quiz: [
      { type: 'mc', q: 'What does <code>c("Hello World", 2, 3)</code> return?', options: ['An error', 'A numeric vector with NA', 'A character vector "Hello World" "2" "3"', 'A list of three elements'], answer: 2, explain: 'Vectors hold one type; c() coerces to the most general type present, character.', lens: { food: 'A box of labels turns the flour jar into just a label.', football: 'One name in the yards column turns the whole column into text.', moto: 'One \'n/a\' written into the lap-time column turns every lap time into text.' } },
      { type: 'num', q: 'v &lt;- seq(10, 100, by = 10). What is <code>sum(v[v &lt;= 50])</code>?', answer: 150, tolerance: 0, explain: 'v[v <= 50] = 10, 20, 30, 40, 50 → sum 150.', lens: { food: 'Walk the shelf, keep jars of 50 g or less, weigh them together.', football: 'Keep only the drives of 50 yards or less, then add their yards.', moto: 'Keep only the bays with a reading of 50 or less, then add the readings.' } },
      { type: 'num', q: 'How many elements does <code>seq(0, 2, by = 0.5)</code> have?', answer: 5, tolerance: 0, explain: '0, 0.5, 1, 1.5, 2 → 5 elements.' },
      { type: 'num', q: 'm &lt;- matrix(1:10, nrow = 2). What is <code>m[2, 3]</code>?', answer: 6, tolerance: 0, explain: 'Column-wise filling: column 1 = 1,2; column 2 = 3,4; column 3 = 5,6 → row 2 of column 3 is 6.', lens: { food: 'An egg carton filled top-to-bottom, then the next column.', football: 'The practice grid is filled one day-column at a time.', moto: 'The socket tray is filled column by column, not row by row.' } },
      { type: 'num', q: 'With <code>sum_of_squares &lt;- function(x) sum(x ** 2)</code>, what is sum_of_squares(c(1, 2, 3))?', answer: 14, tolerance: 0, explain: '1 + 4 + 9 = 14.' },
      { type: 'num', q: 'First Audi row: cty = 18, hwy = 29. What is avg_mpg from Tut 00 (e)?', answer: 23.5, tolerance: 0.01, explain: '(18 + 29) / 2 = 23.5 — matches the solution output.' },
      { type: 'num', q: 'facet_grid(rows = vars(cut), cols = vars(color)) with 5 cut levels and 4 colour levels: how many panels?', answer: 20, tolerance: 0, explain: 'n × m = 5 × 4 = 20 panels.' },
      { type: 'num', q: 'A wide table with 4 subjects and 3 measurement columns is pivoted longer. How many rows result?', answer: 12, tolerance: 0, explain: '4 rows × 3 pivoted columns = 12 rows (12 × 4 tibble in the slides).', lens: { food: 'Every taster × dish pair gets its own row.', football: 'Every player × week pair becomes a game-log row.', moto: 'Every bike × dyno run pair becomes its own row.' } },
      { type: 'mc', q: 'Which code finds the 10 cars with the HIGHEST highway mpg?', options: ['mpg %>% arrange(hwy) %>% slice_head(n = 10)', 'mpg %>% arrange(desc(hwy)) %>% slice_head(n = 10)', 'mpg %>% filter(hwy == max(hwy))', 'mpg %>% select(desc(hwy)) %>% head(10)'], answer: 1, explain: 'Sort descending with desc(), then take the first 10 rows.', lens: { food: 'Line up by freshness, best first, then take ten.', football: 'Rank by yards, best first, then the top ten make the ballot.', moto: 'Line the bikes up best economy first, then the first ten go.' } },
      { type: 'mc', q: 'Which code keeps cars with engine size greater than 3 and hwy of at least 25?', options: ['filter(displ > 3, hwy > 25)', 'select(displ > 3, hwy >= 25)', 'filter(displ > 3, hwy >= 25)', 'filter(displ >= 3 | hwy >= 25)'], answer: 2, explain: '"At least 25" means >= 25; the comma combines with AND; filter is for rows.', lens: { food: 'Big jars that are still light: both conditions at once.', football: 'Big linemen who still run fast: both boxes ticked.', moto: 'Big engines that are still frugal: both inspection items must pass.' } },
      { type: 'multi', q: 'Select ALL statements that are true about tibbles.', options: ['They print the data type of each column', 'They allow non-syntactic column names like ":-D"', 'They add an "X" before names that start with a number', 'They can be converted with as.data.frame()', 'They cannot be used with dplyr'], answer: [0, 1, 3], explain: 'Tibbles print types, allow non-syntactic names, keep names unchanged (base R adds the X), and convert back and forth.' },
      { type: 'multi', q: 'Select ALL valid ways to get the first column of df as a vector.', options: ['df$model', 'df[[1]]', 'df[,1]', 'df[1]', 'df[1,]'], answer: [0, 1, 2], explain: 'df[1] returns a one-column data frame (list subset), df[1,] is the first row.' },
      { type: 'tf', q: 'In R, vectors are indexed starting with 0.', answer: false, explain: 'R indexing starts with 1.' },
      { type: 'tf', q: 'If a function has no return() statement, it returns the result of the last calculation.', answer: true, explain: 'Stated on the slides: the last evaluated expression is returned.' },
      { type: 'tf', q: 'group_by() on its own changes the values of the data.', answer: false, explain: 'It only adds group structure; summarise/mutate then act per group.', lens: { food: 'Putting dishes onto shelves does not cook them.', football: 'Splitting film by team does not change a single play.', moto: 'Parking bikes in a garage per brand does not change a single bike.' } },
      { type: 'tf', q: 'ggplot2 supports 3D plots natively.', answer: false, explain: 'Listed disadvantage: no support for 3D data.' },
      { type: 'tf', q: 'A matrix may contain both numbers and strings in different cells while keeping their types.', answer: false, explain: 'A matrix is internally a vector, so all values must share one type.' },
      { type: 'mc', q: 'What does <code>install.packages("ggplot2")</code> do compared to <code>library(ggplot2)</code>?', options: ['Both load the package for this session', 'install downloads (once, from CRAN); library loads it into the current session', 'library downloads, install loads', 'install is only needed for tidyverse packages'], answer: 1, explain: 'Install at least once; load with library() each session.' },
      { type: 'mc', q: 'What is the role of <code>%>%</code>?', options: ['Modulo operator', 'Passes the result of the left side as first argument to the right-side function', 'Adds a ggplot layer', 'Assigns a value'], answer: 1, explain: 'Pipe: output of command i becomes input of command i+1. Layers in ggplot use +.', lens: { food: 'The conveyor belt hands the tray to the next station.', football: 'The ball spot after one play is the start of the next.', moto: 'The service lane rolls the bike into the next station.' } },
      { type: 'mc', q: 'Which geom_bar position shows proportions within each bar?', options: ['"stack"', '"dodge"', '"fill"', '"identity"'], answer: 2, explain: 'position = "fill" normalises each bar to height 1.', lens: { food: 'Each plate column shown as 100 %, split by sauce share.', football: 'Each formation shown as 100 %, split into run/pass share.', moto: 'Each bike class shown as 100 %, split into fuel-type share.' } },
      { type: 'mc', q: 'readr\'s read_csv() compared to read.csv():', options: ['returns a data.frame and is slower', 'returns a tibble and is often 2–10× faster', 'only reads Excel files', 'is part of base R'], answer: 1, explain: 'readr read_*() → tibbles, typically 2–10× faster with a progress bar.' },
      { type: 'multi', q: 'Select ALL properties of tidy data.', options: ['Each variable is its own column', 'Each observation is its own row', 'Each value has its own cell', 'Each table has exactly one numeric column'], answer: [0, 1, 2], explain: 'The three Wickham & Grolemund properties.' },
      { type: 'order', q: 'Order the pipeline for Tut 00 (f): average hwy per manufacturer, sorted descending.', items: ['mpg %>%', 'group_by(manufacturer) %>%', 'summarise(avg_hwy = mean(hwy)) %>%', 'arrange(desc(avg_hwy))'], explain: 'Group first, then summarise to one row per manufacturer, then sort on the new column.' },
      { type: 'order', q: 'Order the components when building a ggplot.', items: ['ggplot(data = ds, ...)', 'mapping = aes(x = carat, y = price)', '+ geom_point()', '+ facet_grid(cols = vars(color))', '+ theme_bw()'], explain: 'Data and aesthetics in ggplot(), then geom layers, facets, and themes added with +.' },
      { type: 'mc', q: 'Tut 00 (g) — which call counts the cars per class?', options: ['summarise(n_cars = count())', 'summarise(n_cars = n())', 'mutate(n_cars = length())', 'summarise(n_cars = nrow())'], answer: 1, explain: 'n() counts rows in the current group.' },
      { type: 'mc', q: 'What does <code>l[[2]]</code> return for <code>l &lt;- list(coin = c("Heads","Tails"), dice = 1:6)</code>?', options: ['list(dice = 1:6)', '1 2 3 4 5 6', '"Tails"', 'An error'], answer: 1, explain: 'Double brackets extract the element itself; l[2] would return a sub-list.' },
      { type: 'mc', q: 'Which theme call moves the legend to the top?', options: ['theme_bw(legend = "top")', 'labs(legend = "top")', 'theme(legend.position = "top")', 'ggsave(legend = "top")'], answer: 2, explain: 'theme() changes specific non-data elements, such as legend.position.' },
      { type: 'mc', q: 'What does <code>ggsave("figure.png")</code> save?', options: ['Nothing — plot argument is mandatory', 'The last generated plot, as PNG', 'All plots of the session', 'The data as a PNG table'], answer: 1, explain: 'Only the file name is required; default plot = last_plot(); extension chooses the device.' },
      /* ---- v4: visual questions (figures, R code, slide recreations) ---- */
      { type: 'mc', q: 'Which call produced this plot?', figure: (el, SG) => qScatter(el, SG, { colour: true }), figureCaption: 'Drawn from the 26-row mpg sample used in this module.',
        options: ['ggplot(mpg, aes(x = hwy, y = displ, colour = class)) + geom_point()', 'ggplot(mpg, aes(x = displ, y = hwy)) + geom_point(colour = "class")', 'ggplot(mpg, aes(x = displ, y = hwy, colour = class)) + geom_point()', 'ggplot(mpg, aes(x = displ, y = hwy, colour = class)) + geom_line()'], answer: 2,
        explain: 'Read the axis titles: displ is on x and hwy on y, so option 1 (axes swapped) is out. The points are coloured with a legend titled "class", so <code>colour = class</code> is a mapping <em>inside</em> aes(). Writing <code>colour = "class"</code> outside aes() is a fixed setting, and here R fails with "Unknown colour name: class". geom_line() would join the points with lines.' },
      { type: 'mc', q: 'This bar chart was made with <code>ggplot(mpg4, aes(x = class, fill = factor(year))) + geom_bar(position = ___)</code>. Which value fills the blank?', figure: (el, SG) => qBars(el, SG, 'dodge'), figureCaption: 'mpg4 = the four classes of the sample that have cars from both years.',
        options: ['"stack"', '"dodge"', '"fill"', '"jitter"'], answer: 1,
        explain: 'The two year bars stand <b>side by side</b> inside each class and the y axis shows raw counts, so the position is "dodge". "stack" (the default) would pile 1999 on top of 2008, and "fill" would stack them and stretch every bar to height 1. "jitter" is for points, not bars.',
        lens: { food: 'Two plates per dish type set next to each other on the pass, not stacked.', football: 'Two seasons of the same position group lined up shoulder to shoulder, not stacked on the depth chart.', moto: 'Two model years of each bike class parked side by side in the garage.' } },
      { type: 'mc', q: 'Which extra layer creates the two panels in this plot (base: <code>ggplot(mpg, aes(displ, hwy)) + geom_point()</code>)?', figure: (el, SG) => qScatter(el, SG, { facet: 'year' }), figureCaption: 'Look at the strips above the panels and how the panels are arranged.',
        options: ['+ facet_grid(rows = vars(year))', '+ aes(colour = factor(year))', '+ group_by(year)', '+ facet_wrap(~ year)'], answer: 3,
        explain: 'One panel per value of year, placed next to each other with a strip label on top: that is <code>facet_wrap(~ year)</code>. <code>facet_grid(rows = vars(year))</code> would stack the panels vertically. A colour mapping keeps a single panel, and group_by() is a dplyr verb, not a ggplot layer (you cannot add it with +).' },
      { type: 'mc', q: 'Which code draws this figure?', figure: (el, SG) => qBox(el, SG), figureCaption: 'Sample rows of four classes.',
        options: ['ggplot(mpg4, aes(x = class, y = hwy)) + geom_boxplot()', 'ggplot(mpg4, aes(x = hwy, y = class)) + geom_boxplot()', 'ggplot(mpg4, aes(x = class, y = hwy)) + geom_violin()', 'ggplot(mpg4, aes(x = class)) + geom_bar()'], answer: 0,
        explain: 'Boxes with a thick median line and whiskers are <code>geom_boxplot()</code>; the categorical variable class sits on x and hwy on y (swapping them would make the boxes horizontal). A violin shows a mirrored density shape instead of a box, and geom_bar() would show counts.' },
      { type: 'mc', q: 'The figure shows 8 rows of mpg before and after one <code>filter()</code> call. Which call was it?', figure: (el, SG) => qShelf(el, SG), figureCaption: 'Each row is labelled with its displ and hwy values.',
        options: ['filter(hwy &gt; 26)', 'filter(displ &lt; 3)', 'filter(hwy &gt;= 26)', 'filter(displ &gt; 3, hwy &gt;= 25)'], answer: 2,
        explain: 'Six rows survive: all with hwy of 26 or more, including two cars with exactly 26 (one has displ 6.2). <code>hwy &gt; 26</code> would also drop the two 26s (4 rows), <code>displ &lt; 3</code> would drop the 6.2 L car (5 rows), and <code>displ &gt; 3, hwy &gt;= 25</code> keeps only that 6.2 L car (1 row).',
        lens: { food: 'Only plates whose freshness score is 26 or more leave the pass.', football: 'Only players who ran 26 yards or more stay on the depth chart.', moto: 'Only bikes that reach 26 or more on the economy test pass inspection.' } },
      { type: 'mc', q: 'What does the second line print?', code: 'x <- 1:6\nx + c(10, 20)',
        options: ['[1] 11 12 13 14 15 16', 'Error: vectors must have the same length', '[1] 11 22', '[1] 11 22 13 24 15 26'], answer: 3,
        explain: 'Recycling: the shorter vector is repeated to length 6, giving 10, 20, 10, 20, 10, 20. Then the addition goes element by element: 1+10, 2+20, 3+10, … = 11 22 13 24 15 26. There is no warning because 6 is a multiple of 2.',
        lens: { food: 'Two spice shakers used in turn along six plates: salt, pepper, salt, pepper…', football: 'Two play calls alternated over six downs.', moto: 'Two tyre pressures applied alternately to six bikes on the line.' } },
      { type: 'mc', q: 'This pipeline stops with an error. Which line has the bug (lines numbered 1–4 from the top)?', code: 'library(tidyverse)\nmpg %>%\n  filter(manufacturer = "audi") %>%\n  select(model, hwy)',
        options: ['Line 1', 'Line 2', 'Line 3', 'Line 4'], answer: 2,
        explain: 'Inside filter() a comparison needs <code>==</code>. A single <code>=</code> looks like a named argument, so dplyr stops with "We detected a named input … Did you mean <code>manufacturer == "audi"</code>?". Line 1 loads dplyr and ggplot2 (which provides mpg), and lines 2 and 4 are fine.' },
      { type: 'multi', q: 'Select ALL calls that print exactly this output (full mpg data, 234 rows).', code: 'library(tidyverse)   # dplyr + ggplot2 (provides mpg)\n# ???   <- one of the calls below printed:', output: '# A tibble: 2 × 2\n   year     n\n  <int> <int>\n1  1999   117\n2  2008   117',
        options: ['mpg %&gt;% count(year)', 'mpg %&gt;% group_by(year) %&gt;% summarise(n = n())', 'mpg %&gt;% summarise(n = n())', 'mpg %&gt;% group_by(year)', 'mpg %&gt;% select(year) %&gt;% slice_head(n = 2)'], answer: [0, 1],
        explain: 'Two rows with a count per year means one summary row per group. <code>count(year)</code> is a shortcut for <code>group_by(year) %&gt;% summarise(n = n())</code>, so both print this table. Without group_by(), summarise() returns 1 row (n = 234). group_by() alone still prints all 234 rows (only tagged). select + slice_head gives the year of the first two cars and no n column.' },
      { type: 'num', q: 'How many rows does the result of this pipeline have?', code: 'df <- tibble(team = c("A", "B", "A", "C", "B", "A"),\n             pts  = c(3, 7, 2, 5, 1, 4))\ndf %>%\n  filter(pts > 2) %>%\n  group_by(team) %>%\n  summarise(total = sum(pts))', answer: 3, tolerance: 0,
        explain: 'filter(pts &gt; 2) keeps A 3, B 7, C 5 and A 4 (4 rows). group_by(team) finds 3 teams among them, and summarise() returns one row per group: A 7, B 7, C 5, so 3 rows.',
        lens: { food: 'Keep the plates that scored above 2, then one total line per chef: three chefs are left.', football: 'Keep the drives worth more than 2 points, then one row per team in the standings: A, B and C.', moto: 'Keep laps scoring above 2, then one summary line per rider: three riders.' } },
      { type: 'num', q: 'What number does the last line print?', code: 'f <- function(n) {\n  s <- 0\n  for (i in 1:n) {\n    if (i %% 2 == 0) s <- s + i\n  }\n  s\n}\nf(6)', answer: 12, tolerance: 0,
        explain: '<code>i %% 2 == 0</code> is TRUE for the even numbers 2, 4 and 6, so s = 2 + 4 + 6 = 12. With no return(), the function returns its last expression <code>s</code>, which prints as <code>[1] 12</code>.' },
      { type: 'num', q: 'Use the slide: how many cars with <code>vs == 0</code> does mtcars contain in total (both <code>am</code> groups together)?', answer: 18, tolerance: 0,
        slide: { ref: 'R Tutorial Part 1&2 · slide 35', title: 'Introducing the Pipe Operator %>%',
          html: '<ul><li>makes code that is a sequence of steps easier to read</li><li>the output of the i-th command is automatically used as the input of the next command</li><li><b>Important:</b> if you use <code>group_by()</code>, you must use <code>ungroup()</code> afterwards</li></ul>' +
            '<div class="formula" data-tex="x \\;\\texttt{\\%>\\%}\\; f(y) \\;=\\; f(x,\\, y)" data-label="pipe rule">x %&gt;% f(y) = f(x, y)</div>' +
            '<pre>mtcars %&gt;%\n  as_tibble() %&gt;%\n  filter(vs == 0) %&gt;%\n  group_by(am) %&gt;%\n  summarize(no.of.cars = n(), avg.hp = mean(hp), min.wt = min(wt)) %&gt;%\n  ungroup()\n#&gt; # A tibble: 2 × 4\n#&gt;      am no.of.cars avg.hp min.wt\n#&gt;   &lt;dbl&gt;      &lt;int&gt;  &lt;dbl&gt;  &lt;dbl&gt;\n#&gt; 1     0         12   194.   3.44\n#&gt; 2     1          6   181.   2.14</pre>' },
        explain: 'filter(vs == 0) keeps the cars with a V-shaped engine. group_by(am) splits them into automatic (am = 0) and manual (am = 1), and summarize() returns one row per group with no.of.cars = 12 and 6. So 12 + 6 = 18 cars (of 32). The final ungroup() removes the grouping, as the slide requires.',
        lens: { food: 'Sort the kitchen orders by station, count each station\'s tickets, then add the counts back up.', football: 'Split the roster into offense and defense, count each unit, then add the two unit counts for the team total.', moto: 'Count the V-engine bikes in each gearbox bay, then add both bays together.' } },
      { type: 'tf', q: 'According to this slide, ggplot2 draws a histogram with a named standalone function such as <code>hist()</code>, just like base R does.', answer: false,
        slide: { ref: 'R Tutorial Part 3 · slides 5–6', title: 'Grammar of Graphics & terminology',
          html: '<ul><li>ggplot2 is based on the (layered) <b>Grammar of Graphics</b> (Leland Wilkinson)</li><li>a graphic is built by combining components: <b>data</b>, <b>aesthetic mappings</b> (e.g. colour, position), <b>geometric objects</b> (e.g. points, lines)</li><li>each layer adds information or changes how the data are shown</li><li>layers are combined with the <code>+</code> operator. There are no named standalone methods like plot, hist or scatterplot</li></ul>' +
            '<table><tr><td><b>data</b></td><td>the actual data (always a data frame)</td></tr><tr><td><b>aesthetics</b></td><td>visual properties mapped to columns (e.g. sex to colour)</td></tr><tr><td><b>geoms</b></td><td>type of object drawn (point, boxplot, …)</td></tr><tr><td><b>facets</b></td><td>several panels, one per subset of the data</td></tr></table>' },
        explain: 'The slide says the opposite: there are no standalone methods like plot or hist. You start with <code>ggplot(data, aes(x = carat))</code> and <em>add</em> a geom layer with <code>+ geom_histogram()</code>. The same base plot becomes a bar chart, boxplot or violin plot only by changing the geom.',
        lens: { food: 'No ready-made "lasagne machine": you stack pasta, sauce and cheese layer by layer.', football: 'No single canned play: you build the call from formation, personnel and route layers.', moto: 'No one-piece bike: frame, engine and fairing are bolted on in layers.' } }
    ],
    glossary: [
      { term: 'Vector', def: 'Basic R object: ordered elements of one type; all R variables are vectors. Created with c().' },
      { term: 'Coercion', def: 'Automatic conversion of mixed elements to the most general type (logical < integer < numeric < character).' },
      { term: 'Factor', def: 'Categorical variable with a fixed set of levels (optionally ordered).' },
      { term: 'Matrix', def: 'Two-dimensional vector (single type), filled column-wise, indexed m[row, col].' },
      { term: 'List', def: 'Container for arbitrary R objects; access with $ or [[ ]].' },
      { term: 'Data frame', def: 'List of equal-length columns of possibly different types; rows are observations.' },
      { term: 'Tibble', def: 'Tidyverse data frame with nicer printing, types shown, names never altered.' },
      { term: 'CRAN', def: 'Comprehensive R Archive Network, default source for install.packages().' },
      { term: 'tidyverse', def: 'Collection of packages (dplyr, ggplot2, tidyr, readr, tibble, purrr, stringr, forcats) sharing one design philosophy.' },
      { term: 'Pipe %>%', def: 'Operator passing the left-hand result as first argument of the next function.' },
      { term: 'filter()', def: 'dplyr verb keeping rows that satisfy conditions.' },
      { term: 'select()', def: 'dplyr verb keeping (or dropping) columns.' },
      { term: 'mutate()', def: 'dplyr verb adding or changing columns.' },
      { term: 'arrange()', def: 'dplyr verb sorting rows; desc() for descending.' },
      { term: 'group_by() / ungroup()', def: 'Add / remove group structure so later verbs act per group.' },
      { term: 'summarise()', def: 'Collapse data (per group) into summary values like n(), mean().' },
      { term: 'Tidy data', def: 'Variables in columns, observations in rows, one value per cell.' },
      { term: 'pivot_longer / pivot_wider', def: 'tidyr functions to reshape wide → long and long → wide.' },
      { term: 'Grammar of Graphics', def: 'Wilkinson\'s idea that a plot is composed of data, aesthetic mappings, geoms, facets, etc., stacked as layers.' },
      { term: 'Aesthetic (aes)', def: 'Mapping of data columns to visual properties: x, y, colour, fill, shape.' },
      { term: 'Geom', def: 'Geometric object drawn for the data: point, bar, histogram, boxplot, violin, jitter.' },
      { term: 'Facet', def: 'Splitting a plot into panels by categorical variables (facet_grid, facet_wrap).' },
      { term: 'Theme', def: 'Controls non-data appearance of a ggplot (theme_bw, theme(), theme_set).' }
    ]
  });
})();
