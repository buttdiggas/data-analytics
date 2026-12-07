/* 03-decision-trees.js — Decision Trees (MDA_04 lecture + Tutorial 03&04 tree exercises) */
(function () {
  'use strict';

  /* ---------------------------------------------------------------- helpers: impurity */
  const sum = a => a.reduce((s, x) => s + x, 0);
  const argmax = a => a.reduce((bi, x, i) => (x > a[bi] ? i : bi), 0);
  function gini(c) { const n = sum(c); if (!n) return 0; return 1 - c.reduce((s, x) => s + (x / n) * (x / n), 0); }
  function entropy(c) { const n = sum(c); if (!n) return 0; return -c.reduce((s, x) => (x > 0 ? s + (x / n) * Math.log2(x / n) : s), 0); }
  function misc(c) { const n = sum(c); if (!n) return 0; return 1 - Math.max(...c) / n; }
  const IMP = { gini, entropy, misc };
  const IMPNAME = { gini: 'Gini', entropy: 'Entropy', misc: 'Misclassification' };

  /* ---------------------------------------------------------------- mtcars (R datasets) */
  // [name, mpg, cyl, disp, hp, wt]
  const MT = [
    ['Mazda RX4', 21.0, 6, 160.0, 110, 2.620], ['Mazda RX4 Wag', 21.0, 6, 160.0, 110, 2.875], ['Datsun 710', 22.8, 4, 108.0, 93, 2.320],
    ['Hornet 4 Drive', 21.4, 6, 258.0, 110, 3.215], ['Hornet Sportabout', 18.7, 8, 360.0, 175, 3.440], ['Valiant', 18.1, 6, 225.0, 105, 3.460],
    ['Duster 360', 14.3, 8, 360.0, 245, 3.570], ['Merc 240D', 24.4, 4, 146.7, 62, 3.190], ['Merc 230', 22.8, 4, 140.8, 95, 3.150],
    ['Merc 280', 19.2, 6, 167.6, 123, 3.440], ['Merc 280C', 17.8, 6, 167.6, 123, 3.440], ['Merc 450SE', 16.4, 8, 275.8, 180, 4.070],
    ['Merc 450SL', 17.3, 8, 275.8, 180, 3.730], ['Merc 450SLC', 15.2, 8, 275.8, 180, 3.780], ['Cadillac Fleetwood', 10.4, 8, 472.0, 205, 5.250],
    ['Lincoln Continental', 10.4, 8, 460.0, 215, 5.424], ['Chrysler Imperial', 14.7, 8, 440.0, 230, 5.345], ['Fiat 128', 32.4, 4, 78.7, 66, 2.200],
    ['Honda Civic', 30.4, 4, 75.7, 52, 1.615], ['Toyota Corolla', 33.9, 4, 71.1, 65, 1.835], ['Toyota Corona', 21.5, 4, 120.1, 97, 2.465],
    ['Dodge Challenger', 15.5, 8, 318.0, 150, 3.520], ['AMC Javelin', 15.2, 8, 304.0, 150, 3.435], ['Camaro Z28', 13.3, 8, 350.0, 245, 3.840],
    ['Pontiac Firebird', 19.2, 8, 400.0, 175, 3.845], ['Fiat X1-9', 27.3, 4, 79.0, 66, 1.935], ['Porsche 914-2', 26.0, 4, 120.3, 91, 2.140],
    ['Lotus Europa', 30.4, 4, 95.1, 113, 1.513], ['Ford Pantera L', 15.8, 8, 351.0, 264, 3.170], ['Ferrari Dino', 19.7, 6, 145.0, 175, 2.770],
    ['Maserati Bora', 15.0, 8, 301.0, 335, 3.570], ['Volvo 142E', 21.4, 4, 121.0, 109, 2.780]
  ];

  /* ---------------------------------------------------------------- classification tree (CART, Gini) */
  // X: array of feature arrays, y: class index array. order: feature search order (ties -> first in order wins, like rpart's formula order)
  function bestSplit(X, y, G, idx, minbucket, order, crit) {
    const imp = IMP[crit || 'gini'];
    const pc = Array(G).fill(0); idx.forEach(i => pc[y[i]]++);
    const ip = imp(pc), n = idx.length;
    let best = null;
    for (const f of order) {
      const s = idx.slice().sort((a, b) => X[a][f] - X[b][f]);
      const L = Array(G).fill(0), R = pc.slice();
      for (let j = 0; j < n - 1; j++) {
        L[y[s[j]]]++; R[y[s[j]]]--;
        const v = X[s[j]][f], w = X[s[j + 1]][f];
        if (v === w) continue;
        const nl = j + 1, nr = n - nl;
        if (nl < minbucket || nr < minbucket) continue;
        const gain = ip - nl / n * imp(L) - nr / n * imp(R);
        if (!best || gain > best.gain + 1e-12) best = { f, thr: (v + w) / 2, gain, nl, nr };
      }
    }
    return best;
  }
  let NID = 0;
  function grow(X, y, G, idx, depth, o) {
    const counts = Array(G).fill(0); idx.forEach(i => counts[y[i]]++);
    const node = { id: ++NID, idx, counts, n: idx.length, cls: argmax(counts), depth, imp: gini(counts) };
    if (node.imp < 1e-12) { node.stop = 'pure'; return node; }
    if (depth >= o.maxdepth) { node.stop = 'maxdepth'; return node; }
    if (idx.length < o.minsplit) { node.stop = 'minsplit'; return node; }
    const b = bestSplit(X, y, G, idx, o.minbucket || 1, o.order, 'gini');
    if (!b || b.gain <= (o.mingain || 1e-12)) { node.stop = b ? 'gain too small' : 'minbucket'; return node; }
    node.split = b;
    const L = idx.filter(i => X[i][b.f] < b.thr), R = idx.filter(i => X[i][b.f] >= b.thr);
    node.left = grow(X, y, G, L, depth + 1, o); node.right = grow(X, y, G, R, depth + 1, o);
    // display convention: TRUE branch drawn left; flip to "≥" when the right child has the smaller majority class (reproduces the slide)
    node.flip = node.right.cls < node.left.cls;
    return node;
  }
  function bfsSplits(root) { const out = [], q = [root]; while (q.length) { const t = q.shift(); if (t.split) { out.push(t); q.push(t.left, t.right); } } out.forEach((t, i) => (t.order = i)); return out; }

  /* ---------------------------------------------------------------- drawing helpers */
  const T = (x, y, s, o = {}) => SG.svg('text', Object.assign({ x, y, 'font-size': o.size || 12, fill: o.fill || 'var(--ink)', 'text-anchor': o.anchor || 'middle' }, o.attrs || {}), s);
  function axes(g, x, y, W, H, m, xlab, ylab, xt, yt, small) {
    g.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: 'var(--muted)' }));
    g.appendChild(SG.svg('line', { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, stroke: 'var(--muted)' }));
    (xt || []).forEach(v => { if (small && xt.length > 4 && xt.indexOf(v) % 2) return; g.appendChild(SG.svg('line', { x1: x(v), x2: x(v), y1: H - m.b, y2: H - m.b + 4, stroke: 'var(--muted)' })); g.appendChild(T(x(v), H - m.b + 16, String(v))); });
    (yt || []).forEach(v => { g.appendChild(SG.svg('line', { x1: m.l - 4, x2: m.l, y1: y(v), y2: y(v), stroke: 'var(--muted)' })); g.appendChild(T(m.l - 6, y(v) + 4, String(v), { anchor: 'end' })); });
    if (xlab) g.appendChild(T((m.l + W - m.r) / 2, H - 4, xlab));
    if (ylab) g.appendChild(T(12, (m.t + H - m.b) / 2, ylab, { attrs: { transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` } }));
  }
  function dot(g, cx, cy, cls, r = 4.5) {
    const col = SG.color(cls + 1);
    if (cls === 1) g.appendChild(SG.svg('rect', { x: cx - r, y: cy - r, width: 2 * r, height: 2 * r, fill: col, stroke: 'var(--bg)', 'stroke-width': 1 }));
    else if (cls === 2) g.appendChild(SG.svg('path', { d: `M${cx} ${cy - r - 1}L${cx + r + 1} ${cy}L${cx} ${cy + r + 1}L${cx - r - 1} ${cy}Z`, fill: col, stroke: 'var(--bg)', 'stroke-width': 1 }));
    else g.appendChild(SG.svg('circle', { cx, cy, r, fill: col, stroke: 'var(--bg)', 'stroke-width': 1 }));
  }
  // partition rectangles of current leaves
  function drawPartition(s, W, H, o) {
    const m = { l: W < 520 ? 40 : 48, r: 10, t: 10, b: 38 };
    const x = SG.scale(o.dom[0], [m.l, W - m.r]), y = SG.scale(o.dom[1], [H - m.b, m.t]);
    const rects = [];
    (function rec(t, b) {
      if (o.isLeaf(t)) { rects.push([t, b]); return; }
      const sp = t.split, lb = b.slice(), rb = b.slice();
      if (sp.f === 0) { lb[1] = sp.thr; rb[0] = sp.thr; } else { lb[3] = sp.thr; rb[2] = sp.thr; }
      rec(t.left, lb); rec(t.right, rb);
    })(o.root, [o.dom[0][0], o.dom[0][1], o.dom[1][0], o.dom[1][1]]);
    rects.forEach(([t, b]) => s.appendChild(SG.svg('rect', { x: x(b[0]), y: y(b[3]), width: Math.max(0, x(b[1]) - x(b[0])), height: Math.max(0, y(b[2]) - y(b[3])), fill: SG.color(t.cls + 1), 'fill-opacity': 0.16, stroke: 'var(--ink)', 'stroke-width': 1, 'stroke-opacity': 0.55 })));
    axes(s, x, y, W, H, m, o.xlab, o.ylab, o.xt, o.yt, W < 520);
    o.X.forEach((p, i) => dot(s, x(p[0]), y(p[1]), o.y[i], o.r || 4.5));
  }
  // tree diagram
  function drawTree(s, W, H, o) {
    const isLeaf = o.isLeaf;
    let leafCount = 0, maxD = 0;
    (function lay(t) { maxD = Math.max(maxD, t.depth); if (isLeaf(t)) { t._x = leafCount++; return; } const kids = t.flip ? [t.right, t.left] : [t.left, t.right]; kids.forEach(lay); t._x = (kids[0]._x + kids[1]._x) / 2; })(o.root);
    const colW = (W - 8) / Math.max(1, leafCount), bw = Math.min(96, colW - 4), bh = 34;
    const rowH = Math.min(84, (H - bh - 14) / Math.max(1, maxD));
    const X = t => 4 + colW * (t._x + 0.5), Y = t => 6 + t.depth * rowH;
    const g = SG.svg('g');
    (function edges(t) {
      if (isLeaf(t)) return;
      const kids = t.flip ? [t.right, t.left] : [t.left, t.right];
      kids.forEach((k, j) => {
        g.appendChild(SG.svg('line', { x1: X(t), y1: Y(t) + bh, x2: X(k), y2: Y(k), stroke: 'var(--muted)', 'stroke-width': 1.5 }));
        if (colW > 50) g.appendChild(T((X(t) + X(k)) / 2 + (j ? 14 : -14), (Y(t) + bh + Y(k)) / 2 + 10, j ? 'F' : 'T', { fill: 'var(--muted)' }));
        edges(k);
      });
    })(o.root);
    (function nodes(t) {
      const leaf = isLeaf(t);
      g.appendChild(SG.svg('rect', { x: X(t) - bw / 2, y: Y(t), width: bw, height: bh, rx: 5, fill: leaf ? SG.color(t.cls + 1) : 'var(--panel)', 'fill-opacity': leaf ? 0.25 : 1, stroke: o.highlight === t ? 'var(--accent)' : 'var(--ink)', 'stroke-width': o.highlight === t ? 3 : 1 }));
      g.appendChild(T(X(t), Y(t) + 14, (bw > 70 ? o.clsPrefix : '') + o.classNames[t.cls]));
      g.appendChild(T(X(t), Y(t) + 28, t.counts.join('/')));
      if (!leaf) {
        const sp = t.split, nm = o.featNames[sp.f], v = o.fmtThr ? o.fmtThr(sp.thr) : SG.fmt(sp.thr, 2);
        const lab = (bw > 70 ? nm : o.featShort[sp.f]) + (t.flip ? ' ≥ ' : ' < ') + v;
        g.appendChild(T(X(t), Y(t) + bh + 14, lab, { attrs: { 'font-weight': 600, 'paint-order': 'stroke', stroke: 'var(--bg)', 'stroke-width': 4 } }));
        nodes(t.left); nodes(t.right);
      }
    })(o.root);
    s.appendChild(g);
  }
  function twoPanels(el) {
    const wrap = SG.h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } });
    const a = SG.h('div', { style: { flex: '1 1 300px', minWidth: '0' } }), b = SG.h('div', { style: { flex: '1 1 300px', minWidth: '0' } });
    wrap.append(a, b); el.appendChild(wrap); return [a, b];
  }
  const outBox = () => SG.h('div', { class: 'sg-readout', style: { margin: '6px 0', lineHeight: '1.5' } });

  /* ---------------------------------------------------------------- lens labels */
  const LAB = {
    plain: { p: 'proportion of class 1 in node t', x1: 'x₁', x2: 'x₂', c: ['class A', 'class B'] },
    food: { p: 'share of apples in the fruit bowl', x1: 'spiciness', x2: 'richness', c: ['starter', 'main'] },
    football: { p: 'share of passes in the play group', x1: 'yards to go', x2: 'defenders in box', c: ['run', 'pass'] },
    moto: { p: 'share of failed bikes in the row', x1: 'tyre tread (mm)', x2: 'brake pad (mm)', c: ['passed', 'failed'] }
  };
  const lab = () => LAB[SG.lens()] || LAB.plain;

  /* ================================================================= VIZ 1: impurity curves */
  function vizCurves(el) {
    let p = 0.3;
    const out = outBox();
    const f = SG.fig(el, (s, W, H) => {
      const m = { l: 46, r: 12, t: 12, b: 40 };
      const x = SG.scale([0, 1], [m.l, W - m.r]), y = SG.scale([0, 1.05], [H - m.b, m.t]);
      for (const v of [0.25, 0.5, 0.75, 1]) s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'var(--grid)' }));
      axes(s, x, y, W, H, m, lab().p, 'impurity i(t)', [0, 0.25, 0.5, 0.75, 1], [0, 0.5, 1], W < 520);
      const fns = [['gini', 1], ['entropy', 2], ['misc', 3]];
      fns.forEach(([k, c]) => {
        let d = ''; for (let i = 0; i <= 200; i++) { const q = i / 200; d += (i ? 'L' : 'M') + x(q).toFixed(1) + ' ' + y(IMP[k]([q, 1 - q])).toFixed(1); }
        s.appendChild(SG.svg('path', { d, fill: 'none', stroke: SG.color(c), 'stroke-width': 2.5, 'stroke-dasharray': k === 'misc' ? '6 4' : null }));
        const v = IMP[k]([p, 1 - p]);
        s.appendChild(SG.svg('circle', { cx: x(p), cy: y(v), r: 5, fill: SG.color(c), stroke: 'var(--bg)' }));
      });
      s.appendChild(SG.svg('line', { x1: x(p), x2: x(p), y1: m.t, y2: H - m.b, stroke: 'var(--accent)', 'stroke-dasharray': '3 3' }));
      const lx = W < 520 ? m.l + 8 : W - m.r - 150;
      fns.forEach(([k, c], i) => { s.appendChild(SG.svg('line', { x1: lx, x2: lx + 20, y1: m.t + 10 + i * 18, y2: m.t + 10 + i * 18, stroke: SG.color(c), 'stroke-width': 3, 'stroke-dasharray': k === 'misc' ? '6 4' : null })); s.appendChild(T(lx + 26, m.t + 14 + i * 18, IMPNAME[k], { anchor: 'start' })); });
    }, { height: 320, label: 'Impurity curves' });
    const upd = () => {
      const q = 1 - p;
      out.innerHTML = `<div class="formula">p = ${SG.fmt(p, 2)}, 1−p = ${SG.fmt(q, 2)}<br>Gini: 1 − (${SG.fmt(p, 2)}² + ${SG.fmt(q, 2)}²) = <b>${SG.fmt(gini([p, q]))}</b> &nbsp;(= 2p(1−p))<br>Entropy: −(${SG.fmt(p, 2)}·log₂${SG.fmt(p, 2)} + ${SG.fmt(q, 2)}·log₂${SG.fmt(q, 2)}) = <b>${SG.fmt(entropy([p, q]))}</b><br>Misclassification: 1 − max(${SG.fmt(p, 2)}, ${SG.fmt(q, 2)}) = <b>${SG.fmt(misc([p, q]))}</b></div>`;
      f.redraw();
    };
    el.appendChild(SG.controls(SG.slider({ label: 'p (class-1 share)', min: 0, max: 1, step: 0.01, value: p, format: v => v.toFixed(2), onInput: v => { p = v; upd(); } })));
    el.appendChild(out); upd();
    const un = SG.onLens(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  /* ================================================================= VIZ 2: split finder */
  function makeTwoClass(seed, n) {
    const r = SG.rng(seed), X = [], y = [];
    for (let i = 0; i < n; i++) {
      const c = i < n / 2 ? 0 : 1;
      const cx = c ? 6.4 : 3.6, cy = c ? 6.2 : 3.8;
      X.push([Math.min(9.8, Math.max(0.2, cx + 1.7 * SG.randn(r))), Math.min(9.8, Math.max(0.2, cy + 1.7 * SG.randn(r)))]); y.push(c);
    }
    return { X, y };
  }
  function vizSplitFinder(el) {
    let seed = 7, D = makeTwoClass(seed, 36), st = { f: 0, thr: 5 }, crit = 'gini', sc = null, drag = false;
    const out = outBox();
    const stats = thr => {
      const L = [0, 0], R = [0, 0]; D.X.forEach((p, i) => (p[st.f] < thr ? L : R)[D.y[i]]++);
      const n = D.X.length, P = [L[0] + R[0], L[1] + R[1]], imp = IMP[crit];
      const nl = sum(L), nr = sum(R);
      return { L, R, P, n, nl, nr, ip: imp(P), il: imp(L), ir: imp(R), gain: imp(P) - nl / n * imp(L) - nr / n * imp(R) };
    };
    const cands = f => { const v = [...new Set(D.X.map(p => p[f]))].sort((a, b) => a - b); return v.slice(1).map((w, i) => (v[i] + w) / 2); };
    const f = SG.fig(el, (s, W, H) => {
      const L = lab(), plotH = H * 0.72;
      const m = { l: 44, r: 12, t: 10, b: 36 };
      const x = SG.scale([0, 10], [m.l, W - m.r]), y = SG.scale([0, 10], [plotH - m.b, m.t]);
      sc = { x, y };
      // shading
      if (st.f === 0) { s.appendChild(SG.svg('rect', { x: m.l, y: m.t, width: x(st.thr) - m.l, height: plotH - m.b - m.t, fill: 'var(--c4)', 'fill-opacity': 0.08 })); }
      else { s.appendChild(SG.svg('rect', { x: m.l, y: y(st.thr), width: W - m.r - m.l, height: plotH - m.b - y(st.thr), fill: 'var(--c4)', 'fill-opacity': 0.08 })); }
      axes(s, x, y, W, plotH, m, L.x1, L.x2, [0, 2, 4, 6, 8, 10], [0, 5, 10], W < 520);
      D.X.forEach((p, i) => dot(s, x(p[0]), y(p[1]), D.y[i]));
      const line = st.f === 0 ? { x1: x(st.thr), x2: x(st.thr), y1: m.t, y2: plotH - m.b } : { x1: m.l, x2: W - m.r, y1: y(st.thr), y2: y(st.thr) };
      s.appendChild(SG.svg('line', Object.assign({ stroke: 'var(--accent)', 'stroke-width': 3, style: 'cursor:grab' }, line)));
      s.appendChild(T(st.f === 0 ? x(st.thr) + 4 : W - m.r - 4, st.f === 0 ? m.t + 14 : y(st.thr) - 6, (st.f === 0 ? L.x1 : L.x2) + ' < ' + SG.fmt(st.thr, 2), { anchor: st.f === 0 ? 'start' : 'end', attrs: { 'font-weight': 600 } }));
      // gain strip
      const g0 = plotH + 4, g1 = H - 22;
      const cs = cands(st.f), gains = cs.map(stats).map(z => z.gain);
      const gm = Math.max(0.01, ...gains);
      const gy = SG.scale([0, gm], [g1, g0 + 6]);
      const gx = SG.scale([0, 10], [m.l, W - m.r]);
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: g1, y2: g1, stroke: 'var(--muted)' }));
      let d = ''; cs.forEach((c, i) => { d += (i ? 'L' : 'M') + gx(c).toFixed(1) + ' ' + gy(gains[i]).toFixed(1); });
      s.appendChild(SG.svg('path', { d, fill: 'none', stroke: 'var(--c5)', 'stroke-width': 2 }));
      cs.forEach((c, i) => s.appendChild(SG.svg('circle', { cx: gx(c), cy: gy(gains[i]), r: 2.5, fill: 'var(--c5)' })));
      const cur = stats(st.thr);
      s.appendChild(SG.svg('circle', { cx: gx(st.thr), cy: gy(Math.max(0, cur.gain)), r: 5, fill: 'var(--accent)' }));
      s.appendChild(T(m.l, H - 6, 'Δi for every candidate threshold on ' + (st.f === 0 ? L.x1 : L.x2) + (W < 520 ? '' : ' (dots = midpoints)'), { anchor: 'start', fill: 'var(--muted)' }));
    }, { height: 420, label: 'Split finder' });
    const upd = () => {
      const z = stats(st.thr), L = lab(), nm = IMPNAME[crit], fx = st.f === 0 ? L.x1 : L.x2;
      out.innerHTML = `<div class="formula">Parent t: ${z.P[0]} ${L.c[0]} / ${z.P[1]} ${L.c[1]} → i(t) = ${SG.fmt(z.ip)} (${nm})<br>` +
        `t<sub>L</sub> (${fx} &lt; ${SG.fmt(st.thr, 2)}): ${z.L[0]} / ${z.L[1]}, |t<sub>L</sub>| = ${z.nl} → i(t<sub>L</sub>) = ${SG.fmt(z.il)}<br>` +
        `t<sub>R</sub> (${fx} ≥ ${SG.fmt(st.thr, 2)}): ${z.R[0]} / ${z.R[1]}, |t<sub>R</sub>| = ${z.nr} → i(t<sub>R</sub>) = ${SG.fmt(z.ir)}<br>` +
        `Δi(s,t) = ${SG.fmt(z.ip)} − ${z.nl}/${z.n}·${SG.fmt(z.il)} − ${z.nr}/${z.n}·${SG.fmt(z.ir)} = <b>${SG.sig(z.gain)}</b></div>`; // 2dp exception: small impurity decreases (e.g. 0.0134) keep 2 significant digits via SG.sig
      f.redraw();
    };
    const toThr = ev => { if (!sc) return; const r = f.svg.getBoundingClientRect(); const v = st.f === 0 ? sc.x.invert(ev.clientX - r.left) : sc.y.invert(ev.clientY - r.top); st.thr = Math.min(10, Math.max(0, v)); upd(); };
    f.svg.addEventListener('pointerdown', ev => { drag = true; try { f.svg.setPointerCapture(ev.pointerId); } catch (e) {} toThr(ev); });
    f.svg.addEventListener('pointermove', ev => { if (drag) toThr(ev); });
    const stop = () => { drag = false; };
    f.svg.addEventListener('pointerup', stop); f.svg.addEventListener('pointercancel', stop);
    f.svg.style.touchAction = 'none';
    const findBest = () => {
      const idx = D.X.map((_, i) => i);
      const b = bestSplit(D.X, D.y, 2, idx, 1, [0, 1], crit);
      if (b) { st.f = b.f; st.thr = b.thr; selEl.querySelector('select').value = String(b.f); }
      upd();
    };
    const stepC = dir => { const cs = cands(st.f); let i = dir > 0 ? cs.findIndex(c => c > st.thr + 1e-9) : cs.length - 1 - cs.slice().reverse().findIndex(c => c < st.thr - 1e-9); if (i >= 0 && i < cs.length) st.thr = cs[i]; upd(); };
    const selEl = SG.select({ label: 'Split feature', options: [{ value: '0', label: 'horizontal axis' }, { value: '1', label: 'vertical axis' }], value: '0', onChange: v => { st.f = +v; st.thr = 5; upd(); } });
    el.appendChild(SG.controls(selEl,
      SG.select({ label: 'Criterion', options: [{ value: 'gini', label: 'Gini' }, { value: 'entropy', label: 'Entropy' }, { value: 'misc', label: 'Misclassification' }], value: 'gini', onChange: v => { crit = v; upd(); } }),
      SG.button('◀ prev candidate', () => stepC(-1), { kind: 'ghost' }), SG.button('next candidate ▶', () => stepC(1), { kind: 'ghost' }),
      SG.button('Find best split', findBest, { kind: 'primary' }),
      SG.button('New data', () => { seed += 11; D = makeTwoClass(seed, 36); upd(); }, { kind: 'ghost' })));
    el.appendChild(out); upd();
    const un = SG.onLens(upd);
    return () => { un(); f.destroy(); };
  }

  /* ================================================================= VIZ 3: recursive partitioning on mtcars */
  function vizRecursive(el) {
    const X = MT.map(r => [r[3], r[1]]), y = MT.map(r => ({ 4: 0, 6: 1, 8: 2 })[r[2]]);
    let o = { maxdepth: 3, minsplit: 2, minbucket: 1, order: [1, 0] }, root, splits, k = 0;
    const status = outBox();
    const rebuild = () => { NID = 0; root = grow(X, y, 3, X.map((_, i) => i), 0, o); splits = bfsSplits(root); k = Math.min(k, splits.length); };
    const isLeaf = t => !t.split || t.order >= k;
    const leaves = t => (t.split ? [...leaves(t.left), ...leaves(t.right)] : [t]);
    rebuild();
    const [pa, pb] = twoPanels(el);
    const f1 = SG.fig(pa, (s, W, H) => drawPartition(s, W, H, { root, isLeaf, X, y, dom: [[60, 480], [9, 35]], xlab: 'displacement (in³)', ylab: 'miles per gallon', xt: [100, 200, 300, 400], yt: [10, 15, 20, 25, 30, 35] }), { height: 320, label: 'Partition of feature space' });
    const f2 = SG.fig(pb, (s, W, H) => drawTree(s, W, H, { root, isLeaf, highlight: k > 0 ? splits[k - 1] : null, classNames: ['4', '6', '8'], clsPrefix: 'Cyl: ', featNames: ['Displacement', 'Miles per Gallon'], featShort: ['disp', 'mpg'] }), { height: 320, label: 'Tree diagram' });
    const upd = () => {
      f1.redraw(); f2.redraw();
      if (k === 0) status.innerHTML = `Root node: all 32 cars, counts 4/6/8 cyl = ${root.counts.join('/')}, Gini = ${SG.fmt(root.imp)}. ${splits.length} split(s) available with these settings — press <b>Next split</b>.`;
      else {
        const t = splits[k - 1], sp = t.split, nm = sp.f === 0 ? 'disp' : 'mpg';
        status.innerHTML = `Split ${k}/${splits.length}: node with n = ${t.n} (${t.counts.join('/')}, Gini ${SG.fmt(t.imp)}) → <b>${nm} ${t.flip ? '≥' : '<'} ${SG.fmt(sp.thr, 2)}</b>, children ${(t.flip ? t.right : t.left).counts.join('/')} | ${(t.flip ? t.left : t.right).counts.join('/')}, Δi = ${SG.sig(sp.gain)}.` + // 2dp exception: small impurity decreases (e.g. 0.0134) keep 2 significant digits via SG.sig
          (k === splits.length ? `<br>Done. Leaves stopped because: ${[...new Set(leaves(root).map(l => l.stop))].join(', ')}.` : '');
      }
    };
    const re = () => { rebuild(); upd(); };
    el.appendChild(SG.controls(
      SG.button('Next split', () => { if (k < splits.length) k++; upd(); }, { kind: 'primary' }),
      SG.button('Previous', () => { if (k > 0) k--; upd(); }, { kind: 'ghost' }),
      SG.button('Grow all', () => { k = splits.length; upd(); }, { kind: 'ghost' }),
      SG.button('Reset', () => { k = 0; upd(); }, { kind: 'ghost' }),
      SG.slider({ label: 'maxdepth', min: 1, max: 5, value: 3, onInput: v => { o.maxdepth = v; re(); } }),
      SG.slider({ label: 'minsplit', min: 2, max: 24, value: 2, onInput: v => { o.minsplit = v; re(); } }),
      SG.slider({ label: 'minbucket', min: 1, max: 10, value: 1, onInput: v => { o.minbucket = v; re(); } })));
    el.appendChild(status); upd();
    return () => { f1.destroy(); f2.destroy(); };
  }

  /* ================================================================= VIZ 4: cost-complexity pruning */
  // noisy two-class data with a wavy boundary; noise = share of flipped labels
  function genNoisy(seed, n, noise) { const r = SG.rng(seed), X = [], y = []; for (let i = 0; i < n; i++) { const a = r(), b = r(); let c = b > 0.5 + 0.22 * Math.sin(2 * Math.PI * a) ? 1 : 0; if (r() < noise) c = 1 - c; X.push([a, b]); y.push(c); } return { X, y }; }
  function vizPruning(el) {
    const gen = (seed, n) => genNoisy(seed, n, 0.15);
    const tr = gen(31, 260), te = gen(977, 3000);
    NID = 0;
    const root = grow(tr.X, tr.y, 2, tr.X.map((_, i) => i), 0, { maxdepth: 14, minsplit: 2, minbucket: 1, order: [0, 1] });
    const ntr = tr.X.length;
    // weakest-link pruning sequence (Breiman et al. 1984)
    const internal = []; (function c(t) { if (t.split) { internal.push(t); c(t.left); c(t.right); } })(root);
    internal.forEach(t => (t.pruneAt = Infinity));
    const leafAt = (t, a) => !t.split || t.pruneAt <= a;
    const stat = (t, a) => (leafAt(t, a) ? { L: 1, E: t.n - t.counts[t.cls] } : (() => { const l = stat(t.left, a), r = stat(t.right, a); return { L: l.L + r.L, E: l.E + r.E }; })());
    const seq = [0]; let cur = 0;
    while (!leafAt(root, cur)) {
      let gmin = Infinity; const gs = [];
      (function act(t) { if (leafAt(t, cur)) return; gs.push(t); act(t.left); act(t.right); })(root); // only nodes not inside pruned branches
      gs.forEach(t => { const s = stat(t, cur); t._g = ((t.n - t.counts[t.cls]) - s.E) / ntr / (s.L - 1); if (t._g < gmin) gmin = t._g; });
      const a = Math.max(gmin, cur + 1e-12);
      gs.forEach(t => { if (t._g <= gmin + 1e-12) t.pruneAt = a; });
      seq.push(a); cur = a;
    }
    const pred = (t, p, a) => (leafAt(t, a) ? t.cls : pred(p[t.split.f] < t.split.thr ? t.left : t.right, p, a));
    const R0 = (root.n - root.counts[root.cls]) / ntr;
    const rows = seq.map(a => { const s = stat(root, a); let e = 0; te.X.forEach((p, i) => { if (pred(root, p, a) !== te.y[i]) e++; }); return { a, cp: a / R0, leaves: s.L, tr: s.E / ntr, te: e / te.X.length }; });
    const bestK = rows.reduce((bi, r, i) => (r.te < rows[bi].te ? i : bi), 0);
    let k = 0;
    const out = outBox();
    const [pa, pb] = twoPanels(el);
    const f1 = SG.fig(pa, (s, W, H) => {
      const m = { l: 46, r: 12, t: 12, b: 40 };
      const maxL = rows[0].leaves;
      const x = SG.scale([0, Math.log2(maxL)], [W - m.r, m.l]), y = SG.scale([0, 0.5], [H - m.b, m.t]);
      const xt = [1, 2, 4, 8, 16, 32, 64].filter(v => v <= maxL);
      const lx = v => x(Math.log2(v));
      [0.1, 0.2, 0.3, 0.4].forEach(v => s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'var(--grid)' })));
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: 'var(--muted)' }));
      s.appendChild(SG.svg('line', { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, stroke: 'var(--muted)' }));
      xt.forEach(v => { s.appendChild(T(lx(v), H - m.b + 16, String(v))); });
      [0, 0.1, 0.2, 0.3, 0.4, 0.5].forEach(v => s.appendChild(T(m.l - 6, y(v) + 4, String(v), { anchor: 'end' })));
      s.appendChild(T((m.l + W - m.r) / 2, H - 4, '← big tree   number of leaves (log scale)   small tree →'.slice(W < 520 ? 13 : 0, W < 520 ? 53 : 99)));
      s.appendChild(T(12, (H - m.b + m.t) / 2, 'error rate', { attrs: { transform: `rotate(-90 12 ${(H - m.b + m.t) / 2})` } }));
      [['tr', 1, 'training (apparent) error'], ['te', 2, 'test error (new data)']].forEach(([key, c, nm], j) => {
        let d = ''; rows.forEach((r, i) => { d += (i ? 'L' : 'M') + lx(r.leaves).toFixed(1) + ' ' + y(r[key]).toFixed(1); });
        s.appendChild(SG.svg('path', { d, fill: 'none', stroke: SG.color(c), 'stroke-width': 2.5 }));
        rows.forEach(r => s.appendChild(SG.svg('circle', { cx: lx(r.leaves), cy: y(r[key]), r: 2.5, fill: SG.color(c) })));
        s.appendChild(SG.svg('circle', { cx: lx(rows[k].leaves), cy: y(rows[k][key]), r: 6, fill: SG.color(c), stroke: 'var(--ink)' }));
        s.appendChild(SG.svg('line', { x1: m.l + 8, x2: m.l + 26, y1: m.t + 10 + j * 18, y2: m.t + 10 + j * 18, stroke: SG.color(c), 'stroke-width': 3 }));
        s.appendChild(T(m.l + 32, m.t + 14 + j * 18, nm, { anchor: 'start' }));
      });
      s.appendChild(SG.svg('line', { x1: lx(rows[bestK].leaves), x2: lx(rows[bestK].leaves), y1: m.t, y2: H - m.b, stroke: 'var(--good)', 'stroke-dasharray': '4 3' }));
    }, { height: 320, label: 'Error vs tree size' });
    const f2 = SG.fig(pb, (s, W, H) => drawPartition(s, W, H, { root, isLeaf: t => leafAt(t, rows[k].a), X: tr.X, y: tr.y, dom: [[0, 1], [0, 1]], xlab: 'x₁', ylab: 'x₂', xt: [0, 0.5, 1], yt: [0, 0.5, 1], r: 3.5 }), { height: 320, label: 'Pruned partition' });
    const upd = () => {
      const r = rows[k];
      out.innerHTML = `Subtree T<sub>${k}</sub> of ${rows.length - 1}: α = ${SG.fmt(r.a)} (rpart-style cp = α / R(root) = ${SG.sig(r.cp)}) → <b>${r.leaves} leaves</b>, training error ${SG.fmt(r.tr * 100, 1)}%, test error ${SG.fmt(r.te * 100, 1)}%.` + // 2dp exception: cp values are small (0.0x), SG.sig keeps 2 significant digits
        ` Best test error at ${rows[bestK].leaves} leaves (green line). Data have 15% label noise, so ~15% is the floor no tree can beat.`;
      f1.redraw(); f2.redraw();
    };
    el.appendChild(SG.controls(SG.slider({ label: 'prune step (↑ = larger cp)', min: 0, max: rows.length - 1, value: 0, format: v => 'cp ≈ ' + SG.sig(rows[v].cp), onInput: v => { k = v; upd(); } }))); // 2dp exception: cp values are small (0.0x), SG.sig keeps 2 significant digits
    el.appendChild(out); upd();
    return () => { f1.destroy(); f2.destroy(); };
  }

  /* ================================================================= VIZ 5: Gini calculator */
  function vizCalc(el) {
    const st = { la: 1, lb: 1, ra: 2, rb: 1, crit: 'gini' };
    const out = outBox();
    const sliders = {};
    const f = SG.fig(el, (s, W, H) => {
      const P = [st.la + st.ra, st.lb + st.rb], Lc = [st.la, st.lb], Rc = [st.ra, st.rb], imp = IMP[st.crit];
      const n = sum(P) || 1, bw = Math.min(220, W * 0.4);
      const box = (cx, cy, c, title) => {
        const tot = sum(c), g = SG.svg('g');
        g.appendChild(SG.svg('rect', { x: cx - bw / 2, y: cy, width: bw, height: 26, fill: 'var(--panel)', stroke: 'var(--ink)' }));
        let xx = cx - bw / 2;
        c.forEach((v, i) => { const w = tot ? bw * v / tot : 0; g.appendChild(SG.svg('rect', { x: xx, y: cy, width: w, height: 26, fill: SG.color(i + 1), 'fill-opacity': 0.75 })); xx += w; });
        g.appendChild(T(cx, cy - 6, `${title}: ${c[0]} T / ${c[1]} F`));
        g.appendChild(T(cx, cy + 44, `i = ${SG.fmt(imp(c))}`, { attrs: { 'font-weight': 600 } }));
        s.appendChild(g);
      };
      const cx = W / 2, lx = W * 0.25, rx = W * 0.75;
      s.appendChild(SG.svg('line', { x1: cx, y1: 60, x2: lx, y2: 120, stroke: 'var(--muted)', 'stroke-width': 1.5 }));
      s.appendChild(SG.svg('line', { x1: cx, y1: 60, x2: rx, y2: 120, stroke: 'var(--muted)', 'stroke-width': 1.5 }));
      box(cx, 22, P, 'parent t'); box(lx, 138, Lc, 't_L'); box(rx, 138, Rc, 't_R');
      s.appendChild(T(lx, 100, `weight ${sum(Lc)}/${n}`, { fill: 'var(--muted)' })); s.appendChild(T(rx, 100, `weight ${sum(Rc)}/${n}`, { fill: 'var(--muted)' }));
    }, { height: 200, label: 'Impurity calculator' });
    const fmtTerm = (c) => { const n = sum(c); if (!n) return '0 (empty node)'; if (st.crit === 'gini') return `1 − (${c.map(v => `(${v}/${n})²`).join(' + ')})`; if (st.crit === 'entropy') return `−(${c.map(v => `${v}/${n}·log₂(${v}/${n})`).join(' + ')})`; return `1 − max(${c.map(v => `${v}/${n}`).join(', ')})`; };
    const upd = () => {
      const P = [st.la + st.ra, st.lb + st.rb], Lc = [st.la, st.lb], Rc = [st.ra, st.rb], imp = IMP[st.crit], n = sum(P);
      const nl = sum(Lc), nr = sum(Rc), d = n ? imp(P) - nl / n * imp(Lc) - nr / n * imp(Rc) : 0;
      out.innerHTML = `<div class="formula">i(t) = ${fmtTerm(P)} = <b>${SG.fmt(imp(P))}</b><br>i(t<sub>L</sub>) = ${fmtTerm(Lc)} = <b>${SG.fmt(imp(Lc))}</b><br>i(t<sub>R</sub>) = ${fmtTerm(Rc)} = <b>${SG.fmt(imp(Rc))}</b><br>` +
        `Δi(s,t) = i(t) − |t<sub>L</sub>|/|t|·i(t<sub>L</sub>) − |t<sub>R</sub>|/|t|·i(t<sub>R</sub>) = ${SG.fmt(imp(P))} − ${nl}/${n}·${SG.fmt(imp(Lc))} − ${nr}/${n}·${SG.fmt(imp(Rc))} = <b>${SG.sig(d)}</b></div>` + // 2dp exception: small impurity decreases (e.g. 0.0134) keep 2 significant digits via SG.sig
        (st.crit === 'entropy' ? '<div class="note">Convention: 0·log₂0 := 0.</div>' : '');
      f.redraw();
    };
    const mk = (key, label) => (sliders[key] = SG.slider({ label, min: 0, max: 12, value: st[key], onInput: v => { st[key] = v; upd(); } }));
    const setP = (a, b, c, d) => { Object.assign(st, { la: a, lb: b, ra: c, rb: d }); ['la', 'lb', 'ra', 'rb'].forEach(kk => { const inp = sliders[kk].querySelector('input'), o = sliders[kk].querySelector('output'); inp.value = st[kk]; o.textContent = st[kk]; }); upd(); };
    el.appendChild(SG.controls(mk('la', 't_L: # T'), mk('lb', 't_L: # F'), mk('ra', 't_R: # T'), mk('rb', 't_R: # F')));
    el.appendChild(SG.controls(
      SG.select({ label: 'Criterion', options: [{ value: 'gini', label: 'Gini' }, { value: 'entropy', label: 'Entropy' }, { value: 'misc', label: 'Misclassification' }], value: 'gini', onChange: v => { st.crit = v; upd(); } }),
      SG.button('Slide: color = green?', () => setP(1, 1, 2, 1), { kind: 'ghost' }),
      SG.button('Slide: size = small?', () => setP(3, 0, 0, 2), { kind: 'ghost' }),
      SG.button('Banana: color = yellow?', () => setP(4, 0, 0, 4), { kind: 'ghost' }),
      SG.button('Banana: size = small?', () => setP(2, 2, 2, 2), { kind: 'ghost' })));
    el.appendChild(out); upd();
    return () => f.destroy();
  }

  /* ================================================================= VIZ 6: regression split (Tutorial Ex. 1) */
  function vizRegSplit(el) {
    const FE = { wt: 5, cyl: 2, disp: 3, hp: 4 }, y = MT.map(r => r[1]);
    let fname = 'wt', ki = 0;
    const loss = v => { if (!v.length) return 0; const mu = sum(v) / v.length; return sum(v.map(a => (a - mu) ** 2)); };
    const info = fn => {
      const xs = MT.map(r => r[FE[fn]]), u = [...new Set(xs)].sort((a, b) => a - b);
      const sp = u.slice(1).map((w, i) => u[i + 1] - (u[i + 1] - u[i]) / 2);
      const ls = sp.map(s => { const a = [], b = []; xs.forEach((x, i) => (x < s ? a : b).push(y[i])); return { s, ssr: loss(a) + loss(b), ma: sum(a) / a.length, mb: sum(b) / b.length, na: a.length, nb: b.length }; });
      return { xs, sp, ls, best: ls.reduce((bi, z, i) => (z.ssr < ls[bi].ssr ? i : bi), 0) };
    };
    let I = info(fname); ki = I.best;
    const out = outBox();
    const [pa, pb] = twoPanels(el);
    const f1 = SG.fig(pa, (s, W, H) => {
      const m = { l: 44, r: 10, t: 10, b: 38 }, xs = I.xs, lo = Math.min(...xs), hi = Math.max(...xs), pad = (hi - lo) * 0.05;
      const x = SG.scale([lo - pad, hi + pad], [m.l, W - m.r]), yy = SG.scale([9, 35], [H - m.b, m.t]);
      axes(s, x, yy, W, H, m, fname, 'mpg', null, [10, 20, 30], W < 520);
      [lo, (lo + hi) / 2, hi].forEach(v => s.appendChild(T(x(v), H - m.b + 16, SG.fmt(v, 1))));
      const z = I.ls[ki];
      s.appendChild(SG.svg('line', { x1: x(z.s), x2: x(z.s), y1: m.t, y2: H - m.b, stroke: 'var(--accent)', 'stroke-width': 2.5 }));
      s.appendChild(SG.svg('line', { x1: x(lo - pad), x2: x(z.s), y1: yy(z.ma), y2: yy(z.ma), stroke: 'var(--c1)', 'stroke-width': 2.5 }));
      s.appendChild(SG.svg('line', { x1: x(z.s), x2: x(hi + pad), y1: yy(z.mb), y2: yy(z.mb), stroke: 'var(--c2)', 'stroke-width': 2.5 }));
      xs.forEach((v, i) => { const c = v < z.s ? 0 : 1; s.appendChild(SG.svg('line', { x1: x(v), x2: x(v), y1: yy(y[i]), y2: yy(c ? z.mb : z.ma), stroke: SG.color(c + 1), 'stroke-opacity': 0.35 })); dot(s, x(v), yy(y[i]), c, 4); });
      s.appendChild(T(x(z.s) + 4, m.t + 14, `${fname} < ${SG.fmt(z.s)}`, { anchor: 'start', attrs: { 'font-weight': 600 } }));
    }, { height: 300, label: 'Regression split' });
    const f2 = SG.fig(pb, (s, W, H) => {
      const m = { l: 52, r: 10, t: 10, b: 38 }, ls = I.ls;
      const x = SG.scale([ls[0].s, ls[ls.length - 1].s], [m.l, W - m.r]), ymax = Math.max(...ls.map(z => z.ssr)), yy = SG.scale([0, 1200], [H - m.b, m.t]);
      axes(s, x, yy, W, H, m, 'candidate split value (' + fname + ')', 'total SSR', null, [0, 400, 800, 1126], W < 520);
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: yy(1126.047), y2: yy(1126.047), stroke: 'var(--muted)', 'stroke-dasharray': '4 3' }));
      s.appendChild(T(W - m.r, yy(1126.047) - 4, 'root SSR = 1126.05', { anchor: 'end', fill: 'var(--muted)' }));
      let d = ''; ls.forEach((z, i) => { d += (i ? 'L' : 'M') + x(z.s).toFixed(1) + ' ' + yy(z.ssr).toFixed(1); }); void ymax;
      s.appendChild(SG.svg('path', { d, fill: 'none', stroke: 'var(--c3)', 'stroke-width': 2 }));
      ls.forEach((z, i) => s.appendChild(SG.svg('circle', { cx: x(z.s), cy: yy(z.ssr), r: i === ki ? 6 : 2.5, fill: i === I.best ? 'var(--good)' : 'var(--c3)', stroke: i === ki ? 'var(--ink)' : null })));
    }, { height: 300, label: 'SSR per candidate split' });
    let sl;
    const upd = () => {
      const z = I.ls[ki];
      out.innerHTML = `<div class="formula">R1 = {${fname} &lt; ${SG.fmt(z.s)}}: n = ${z.na}, ŷ<sub>R1</sub> = ${SG.fmt(z.ma, 2)} &nbsp;|&nbsp; R2 = {${fname} ≥ ${SG.fmt(z.s)}}: n = ${z.nb}, ŷ<sub>R2</sub> = ${SG.fmt(z.mb, 2)}<br>SSR = Σ<sub>i∈R1</sub>(y<sub>i</sub> − ŷ<sub>R1</sub>)² + Σ<sub>i∈R2</sub>(y<sub>i</sub> − ŷ<sub>R2</sub>)² = <b>${SG.fmt(z.ssr, 2)}</b> &nbsp;(best for ${fname}: ${SG.fmt(I.ls[I.best].s)} with SSR ${SG.fmt(I.ls[I.best].ssr, 2)})</div>`;
      f1.redraw(); f2.redraw();
    };
    const mkSl = () => SG.slider({ label: 'candidate #', min: 0, max: I.sp.length - 1, value: ki, format: v => SG.fmt(I.sp[v]), onInput: v => { ki = v; upd(); } });
    sl = mkSl();
    const ctr = SG.controls(SG.select({ label: 'Feature', options: Object.keys(FE).map(k => ({ value: k, label: k })), value: 'wt', onChange: v => { fname = v; I = info(v); ki = I.best; const n2 = mkSl(); ctr.replaceChild(n2, sl); sl = n2; upd(); } }), sl,
      SG.button('Jump to best', () => { ki = I.best; const inp = sl.querySelector('input'); inp.value = ki; sl.querySelector('output').textContent = SG.fmt(I.sp[ki]); upd(); }, { kind: 'primary' }));
    el.appendChild(ctr); el.appendChild(out); upd();
    return () => { f1.destroy(); f2.destroy(); };
  }

  /* ================================================================= v3 helpers: KaTeX readouts + scene kit (guarded) */
  function texInto(el, tex, fb, extra) {
    let body = null;
    if (window.katex && typeof window.katex.renderToString === 'function') { try { body = window.katex.renderToString(tex, { throwOnError: true, displayMode: true }); } catch (e) { body = null; } }
    el.innerHTML = '<div class="formula">' + (body || fb) + '</div>' + (extra || '');
  }
  const WFB = {
    food: { item: 'dish', items: 'dishes', good: 'fresh', bad: 'spoiled', container: 'plate', learner: 'chef', measure: 'score card' },
    football: { item: 'player', items: 'players', good: 'touchdown', bad: 'fumble', container: 'huddle', learner: 'coach', measure: 'scoreboard' },
    moto: { item: 'bike', items: 'bikes', good: 'passed', bad: 'failed', container: 'garage', learner: 'mechanic', measure: 'lap timer' },
    plain: { item: 'observation', items: 'observations', good: 'positive', bad: 'negative', container: 'group', learner: 'learner', measure: 'metric' }
  };
  const world = () => { let w = null; try { w = SG.scene && SG.scene.world ? SG.scene.world() : null; } catch (e) {} w = w || SG.lens(); return WFB[w] ? w : 'plain'; };
  const words = () => { const w = world(); let s = null; try { s = SG.scene && SG.scene.words ? SG.scene.words(w) : null; } catch (e) {} return Object.assign({}, WFB[w], s || {}); };
  const onWorld = cb => (SG.scene && typeof SG.scene.onWorld === 'function' ? SG.scene.onWorld(cb) : SG.onLens(cb));
  function role(parent, r, o) {
    if (SG.scene && typeof SG.scene.role === 'function') { try { const g = SG.scene.role(parent, r, o); if (g) return g; } catch (e) { /* fall back to plain glyphs */ } }
    const s = o.size || 24, g = SG.svg('g', { transform: `translate(${o.x},${o.y})` });
    const fill = o.state === 'good' ? 'var(--good)' : o.state === 'bad' ? 'var(--bad)' : o.state === 'highlight' ? 'var(--accent)' : (o.cls ? SG.color(o.cls) : 'var(--c1)');
    if (r === 'item') g.appendChild(SG.svg('circle', { r: s * 0.36, fill, stroke: 'var(--bg)', 'stroke-width': 1.5 }));
    else if (r === 'container') g.appendChild(SG.svg('rect', { x: -s * 0.6, y: -s * 0.4, width: s * 1.2, height: s * 0.8, rx: 4, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.5 }));
    else if (r === 'measure') { g.appendChild(SG.svg('circle', { r: s * 0.4, fill: 'var(--panel)', stroke: 'var(--ink)' })); g.appendChild(SG.svg('line', { x1: 0, y1: 0, x2: s * 0.25, y2: -s * 0.25, stroke: 'var(--accent)', 'stroke-width': 2 })); }
    else g.appendChild(SG.svg('rect', { x: -s * 0.4, y: -s * 0.4, width: s * 0.8, height: s * 0.8, rx: 3, fill: 'var(--panel)', stroke: 'var(--ink)' }));
    if (o.label) g.appendChild(T(0, s * 0.5 + 12, o.label));
    parent.appendChild(g); return g;
  }
  const clip = (s, n) => (s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s);
  const sfx = n => { try { SG.sfx && SG.sfx.play(n); } catch (e) {} };

  /* ================================================================= LENS VIZ A: a split sorts items into two containers (live Gini) */
  const SPLITW = {
    moto: { f: 'tyre tread depth (mm)', s: 'tread' },
    food: { f: 'days left before best-before', s: 'days left' },
    football: { f: 'ball-security grade (0–10)', s: 'security' },
    plain: { f: 'feature x', s: 'x' }
  };
  function vizSceneSplit(el) {
    const V = [0.8, 1.4, 2.1, 2.9, 3.6, 4.3, 5.2, 6.0, 6.9, 7.8];
    const S = [1, 1, 1, 0, 1, 0, 0, 1, 0, 0]; // 1 = bad (failed / spoiled / fumble), 0 = good
    let thr = 4.0;
    const out = outBox();
    const cnt = side => { const c = [0, 0]; V.forEach((v, i) => { if ((v < thr) === side) c[S[i]]++; }); return c; }; // [good, bad]
    const f = SG.fig(el, (s, W, H) => {
      const w = words(), fw = SPLITW[world()], small = W < 520;
      const x = SG.scale([0, 8.6], [26, W - 26]);
      const isz = Math.max(18, Math.min(30, (W - 40) / 12));
      const ly = 58;
      s.appendChild(T(12, 18, (small ? fw.s : fw.f) + ' →', { anchor: 'start', fill: 'var(--muted)' }));
      s.appendChild(T(W - 12, 18, `row of ${V.length} ${w.items}`, { anchor: 'end', fill: 'var(--muted)' }));
      s.appendChild(SG.svg('line', { x1: 12, x2: W - 12, y1: ly + isz * 0.62, y2: ly + isz * 0.62, stroke: 'var(--muted)' }));
      V.forEach((v, i) => role(s, 'item', { x: x(v), y: ly, size: isz, state: S[i] ? 'bad' : 'good' }));
      s.appendChild(SG.svg('line', { x1: x(thr), x2: x(thr), y1: 26, y2: ly + isz + 4, stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-dasharray': '6 3' }));
      s.appendChild(T(x(thr), ly + isz + 20, `${fw.s} < ${SG.fmt(thr, 1)} ?`, { attrs: { 'font-weight': 700, 'paint-order': 'stroke', stroke: 'var(--bg)', 'stroke-width': 4 } }));
      // two containers
      const gap = 12, tw = (W - 3 * gap) / 2, ty = ly + isz + 40, th = H - ty - 44;
      [true, false].forEach((side, j) => {
        const tx = gap + j * (tw + gap), c = cnt(side), n = c[0] + c[1];
        s.appendChild(SG.svg('rect', { x: tx, y: ty, width: tw, height: th, rx: 10, fill: 'var(--panel)', stroke: j ? 'var(--c2)' : 'var(--c1)', 'stroke-width': 2 }));
        role(s, 'container', { x: tx + 22, y: ty + 18, size: 26 });
        s.appendChild(T(tx + 42, ty + 22, (side ? 'TRUE: ' : 'FALSE: ') + (small ? '' : `${fw.s} ${side ? '<' : '≥'} ${SG.fmt(thr, 1)}`), { anchor: 'start', attrs: { 'font-weight': 600 } }));
        const ids = V.map((v, i) => i).filter(i => (V[i] < thr) === side);
        const cs = Math.max(16, Math.min(isz, (tw - 16) / 5)), cols = Math.max(1, Math.floor((tw - 12) / (cs + 4)));
        ids.forEach((i, k) => role(s, 'item', { x: tx + 8 + cs / 2 + (k % cols) * (cs + 4), y: ty + 44 + cs / 2 + Math.floor(k / cols) * (cs + 6), size: cs, state: S[i] ? 'bad' : 'good' }));
        const gi = gini(c);
        s.appendChild(T(tx + tw / 2, ty + th + 16, `${c[0]} ${w.good} · ${c[1]} ${w.bad}`, { size: 12 }));
        s.appendChild(T(tx + tw / 2, ty + th + 34, n ? `Gini = ${SG.fmt(gi)}` : 'empty', { size: 13, attrs: { 'font-weight': 700 } }));
        // purity meter inside container (top right)
        const mw = Math.min(70, tw * 0.3);
        s.appendChild(SG.svg('rect', { x: tx + tw - mw - 8, y: ty + 12, width: mw, height: 8, rx: 4, fill: 'var(--grid)' }));
        s.appendChild(SG.svg('rect', { x: tx + tw - mw - 8, y: ty + 12, width: mw * (n ? gi / 0.5 : 0), height: 8, rx: 4, fill: 'var(--bad)', 'fill-opacity': 0.8 }));
      });
    }, { height: 360, label: 'A split sorts items into two containers' });
    let sl;
    const upd = () => {
      const L = cnt(true), R = cnt(false), P = [L[0] + R[0], L[1] + R[1]], n = 10, nl = L[0] + L[1], nr = R[0] + R[1];
      const ip = gini(P), il = gini(L), ir = gini(R), d = ip - nl / n * il - nr / n * ir, w = words();
      texInto(out, `\\Delta i = \\underbrace{${SG.fmt(ip)}}_{i(t)} - \\tfrac{${nl}}{${n}}\\cdot ${SG.fmt(il)} - \\tfrac{${nr}}{${n}}\\cdot ${SG.fmt(ir)} = \\mathbf{${SG.sig(d)}}`, // 2dp exception: small impurity decreases (e.g. 0.0134) keep 2 significant digits via SG.sig
        `Δi = ${SG.fmt(ip)} − ${nl}/${n}·${SG.fmt(il)} − ${nr}/${n}·${SG.fmt(ir)} = <b>${SG.sig(d)}</b>`, // 2dp exception: small impurity decreases (e.g. 0.0134) keep 2 significant digits via SG.sig
        `<div>Parent row: ${P[0]} ${w.good} / ${P[1]} ${w.bad} → Gini ${SG.fmt(ip, 2)}. The red bar in each container is its impurity (full bar = 0.5, a 50/50 mix). ${d > 0.2 ? '<b>Strong split</b> — one container is (almost) pure.' : d < 0.02 ? 'This cut barely un-mixes anything.' : 'Some progress — try to find the best cut.'}</div>`);
      f.redraw();
    };
    const setThr = v => { thr = v; const inp = sl.querySelector('input'); inp.value = v; sl.querySelector('output').textContent = SG.fmt(v, 1); upd(); };
    sl = SG.slider({ label: 'cut-off', min: 0.5, max: 8.5, step: 0.1, value: thr, format: v => SG.fmt(v, 1), onInput: v => { thr = v; upd(); } });
    const best = () => { let b = null; for (let i = 0; i < V.length - 1; i++) { const t = (V[i] + V[i + 1]) / 2; thr = t; const L = cnt(true), R = cnt(false), P = [L[0] + R[0], L[1] + R[1]]; const d = gini(P) - sum(L) / 10 * gini(L) - sum(R) / 10 * gini(R); if (!b || d > b.d + 1e-12) b = { t, d }; } setThr(+b.t.toFixed(2)); sfx('spark'); };
    el.appendChild(SG.controls(sl, SG.button('Find best cut', best, { kind: 'primary' }), SG.button('Useless cut', () => { setThr(0.5); sfx('click'); }, { kind: 'ghost' })));
    el.appendChild(out); upd();
    const un = onWorld(() => upd());
    return () => { un(); f.destroy(); };
  }

  /* ================================================================= LENS VIZ B: tree as a flowchart whose leaves are containers */
  const TREEQ = {
    moto: { q1: 'Brake pads < 2 mm?', q2: 'Tyre tread < 1.6 mm?', s1: 'Pads < 2 mm?', s2: 'Tread < 1.6?' },
    food: { q1: 'Older than 3 days?', q2: 'Fridge above 7 °C?', s1: '> 3 days?', s2: 'Fridge > 7 °C?' },
    football: { q1: 'Ball-security grade < C?', q2: 'Hit in the backfield?', s1: 'Security < C?', s2: 'Backfield hit?' },
    plain: { q1: 'x₁ < 3 ?', q2: 'x₂ < 5 ?', s1: 'x₁ < 3 ?', s2: 'x₂ < 5 ?' }
  };
  function vizSceneTree(el) {
    const IT = [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 0], [1, 0, 0], [0, 0, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0]]; // [answer Q1, answer Q2, bad?]
    const leafOf = it => (it[0] ? 0 : it[1] ? 1 : 2);
    const LEAFCLS = [1, 1, 0]; // majority of the full data: bad, bad, good
    let k = 0;
    const out = outBox();
    const f = SG.fig(el, (s, W, H) => {
      const w = words(), q = TREEQ[world()], small = W < 520;
      const bw = Math.min(180, W * 0.42), bh = 30;
      const P = { q1: [W / 2, 30], q2: [W * 0.66, 104] }, LX = [W * 0.17, W * 0.5, W * 0.83], ly = 170;
      const tw = Math.min(160, W * 0.3), th = H - ly - 40;
      const last = k > 0 ? IT[k - 1] : null, lastLeaf = last ? leafOf(last) : -1;
      const hot = (a, b) => !!last && ((a === 'q1' && b === 'L0' && last[0]) || (a === 'q1' && b === 'q2' && !last[0]) || (a === 'q2' && b === 'L1' && !last[0] && last[1]) || (a === 'q2' && b === 'L2' && !last[0] && !last[1]));
      const edge = (a, b, x1, y1, x2, y2, lab) => {
        const h = hot(a, b);
        s.appendChild(SG.svg('path', { d: `M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`, fill: 'none', stroke: h ? 'var(--accent)' : 'var(--muted)', 'stroke-width': h ? 4 : 1.5 }));
        s.appendChild(T((x1 + x2) / 2 + (lab === 'TRUE' ? -8 : 8), (y1 + y2) / 2 - 2, small ? lab[0] : lab, { anchor: lab === 'TRUE' ? 'end' : 'start', fill: h ? 'var(--accent)' : 'var(--muted)', attrs: { 'font-weight': 600 } }));
      };
      edge('q1', 'L0', P.q1[0], P.q1[1] + bh / 2, LX[0], ly, 'TRUE');
      edge('q1', 'q2', P.q1[0], P.q1[1] + bh / 2, P.q2[0], P.q2[1] - bh / 2, 'FALSE');
      edge('q2', 'L1', P.q2[0], P.q2[1] + bh / 2, LX[1], ly, 'TRUE');
      edge('q2', 'L2', P.q2[0], P.q2[1] + bh / 2, LX[2], ly, 'FALSE');
      [['q1', q.q1, q.s1], ['q2', q.q2, q.s2]].forEach(([id, lt, st]) => {
        const [cx, cy] = P[id], bwx = id === 'q2' ? Math.min(bw, W * 0.36) : bw;
        s.appendChild(SG.svg('rect', { x: cx - bwx / 2, y: cy - bh / 2, width: bwx, height: bh, rx: 15, fill: 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': 1.5 }));
        s.appendChild(T(cx, cy + 4, bwx < 150 ? st : lt, { attrs: { 'font-weight': 600 } }));
      });
      if (!small) role(s, 'learner', { x: 34, y: 40, size: 50 });
      // leaves = containers
      LX.forEach((cx, j) => {
        const tx = cx - tw / 2, ids = IT.slice(0, k).map((it, i) => i).filter(i => leafOf(IT[i]) === j), c = [0, 0];
        ids.forEach(i => c[IT[i][2]]++);
        s.appendChild(SG.svg('rect', { x: tx, y: ly, width: tw, height: th, rx: 10, fill: 'var(--panel)', stroke: j === lastLeaf ? 'var(--accent)' : 'var(--muted)', 'stroke-width': j === lastLeaf ? 3 : 1.5 }));
        role(s, 'container', { x: cx, y: ly + 16, size: 24 });
        const cs = Math.max(16, Math.min(24, (tw - 12) / 4.4)), cols = Math.max(1, Math.floor((tw - 8) / (cs + 3)));
        ids.forEach((i, m) => role(s, 'item', { x: tx + 6 + cs / 2 + (m % cols) * (cs + 3), y: ly + 38 + cs / 2 + Math.floor(m / cols) * (cs + 4), size: cs, state: IT[i][2] ? 'bad' : 'good' }));
        s.appendChild(T(cx, ly + th + 15, `→ ${LEAFCLS[j] ? w.bad : w.good}`, { attrs: { 'font-weight': 700 } }));
        s.appendChild(T(cx, ly + th + 32, ids.length ? `${c[0]}/${c[1]} · Gini ${SG.fmt(gini(c), 2)}` : 'empty', { fill: 'var(--muted)' }));
      });
      if (k < IT.length) { const nx = IT[k]; role(s, 'item', { x: small ? 18 : W - 30, y: small ? 30 : 34, size: 26, state: 'neutral', label: small ? '' : 'next' }); void nx; }
    }, { height: 340, label: 'Decision tree as a flowchart of containers' });
    const upd = () => {
      const w = words(), q = TREEQ[world()];
      if (!k) { out.innerHTML = `All ${IT.length} ${w.items} wait at the <b>root</b>. Press <b>Send next</b>: each one answers the questions (TRUE → left, FALSE → right) and lands in a leaf container.`; f.redraw(); return; }
      const it = IT[k - 1], j = leafOf(it), path = it[0] ? [`${q.q1} TRUE`] : it[1] ? [`${q.q1} FALSE`, `${q.q2} TRUE`] : [`${q.q1} FALSE`, `${q.q2} FALSE`];
      const pred = LEAFCLS[j] ? w.bad : w.good, act = it[2] ? w.bad : w.good;
      out.innerHTML = `${w.item} #${k}: ${path.join(' <b>∧</b> ')} → leaf ${j + 1} → predicted <b>${pred}</b>, actually ${act} ${pred === act ? '✓' : '✗ (a stray: leaves predict their majority, so some training ' + w.items + ' are misclassified)'}.` +
        (k === IT.length ? `<br>Rule for “${w.bad}” = (leaf 1) <b>∨</b> (leaf 2): a disjunction of conjunctions.` : '');
      f.redraw();
    };
    el.appendChild(SG.controls(SG.button('Send next ▶', () => { if (k < IT.length) { k++; sfx('click'); } upd(); }, { kind: 'primary' }),
      SG.button('Send all', () => { k = IT.length; sfx('spark'); upd(); }, { kind: 'ghost' }), SG.button('Reset', () => { k = 0; upd(); }, { kind: 'ghost' })));
    el.appendChild(out); upd();
    const un = onWorld(() => upd());
    return () => { un(); f.destroy(); };
  }

  /* ================================================================= LENS VIZ C: pruning = the manual / menu / playbook gets shorter */
  const PRUNEW = {
    moto: { t: 'Diagnostic manual', l: [['Default: standard service', 99], ['Engine won’t crank → battery & starter', 5], ['Cranks, no spark → plug & coil', 4], ['Spark OK, fuel pressure < 2.5 bar → fuel pump', 3], ['…serviced on a Tuesday → re-check wiring', 1], ['…red paint, two owners → swap airbox', 2]] },
    food: { t: 'Menu', l: [['Default: house special', 99], ['Vegetarian guest → veggie curry', 5], ['Loves heat → chilli stew', 4], ['Child under 10 → mild pasta', 3], ['Table 7 on Tuesdays → extra salt', 1], ['Guest in a red shirt → add basil', 2]] },
    football: { t: 'Playbook', l: [['Default: base 4-3 defense', 99], ['3rd & long → Cover-2', 5], ['Goal line → 6-2 run stop', 4], ['2-minute drill → prevent', 3], ['Left hash, after timeout, in rain → zero blitz', 1], ['Opposing QB wore gloves → QB spy', 2]] },
    plain: { t: 'Rule list (leaves)', l: [['Default: majority class', 99], ['x₁ < 3 → class A', 5], ['x₂ ≥ 7 → class B', 4], ['x₁ ≥ 8 → class B', 3], ['4.10 ≤ x₂ < 4.12 → class A', 1], ['5.03 ≤ x₁ < 5.05 → class B', 2]] }
  };
  const PR_TR = [0, 3, 6, 11, 19, 45], PR_TE = [24, 17, 12, 13, 21, 46];
  function vizScenePrune(el) {
    let k = 0;
    const out = outBox();
    const f = SG.fig(el, (s, W, H) => {
      const pw = PRUNEW[world()], w = words(), small = W < 520;
      const px = small ? 10 : 84, pwid = small ? W - 20 : W - 84 - 170, py = 14;
      if (!small) role(s, 'learner', { x: 40, y: 70, size: 60 });
      let yy = py + 34;
      const rows = pw.l.map(([txt, at]) => { const alive = at > k; const r = { txt, at, alive, y: yy }; yy += alive ? 30 : 19; return r; });
      const ph = yy - py + 6;
      s.appendChild(SG.svg('rect', { x: px, y: py, width: pwid, height: ph, rx: 6, fill: 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': 1.5 }));
      s.appendChild(SG.svg('rect', { x: px, y: py, width: pwid, height: 26, rx: 6, fill: 'var(--accent)', 'fill-opacity': 0.18 }));
      s.appendChild(T(px + 10, py + 18, `${pw.t} · edition ${k} · ${6 - k} ${6 - k === 1 ? 'entry' : 'entries'}`, { anchor: 'start', attrs: { 'font-weight': 700 } }));
      const maxc = Math.floor((pwid - 30) / 6.8);
      rows.forEach(r => {
        if (r.alive) {
          s.appendChild(SG.svg('circle', { cx: px + 14, cy: r.y + 10, r: 4, fill: r.at === 99 ? 'var(--muted)' : 'var(--c1)' }));
          s.appendChild(T(px + 24, r.y + 14, clip(r.txt, maxc), { anchor: 'start' }));
        } else {
          const t = T(px + 24, r.y + 13, clip('✂ ' + r.txt, maxc), { anchor: 'start', fill: 'var(--muted)', attrs: { opacity: 0.55, 'text-decoration': 'line-through' } });
          s.appendChild(t);
          s.appendChild(SG.svg('line', { x1: px + 24, x2: Math.min(px + pwid - 10, px + 24 + 6.6 * Math.min(maxc, r.txt.length + 2)), y1: r.y + 9, y2: r.y + 9, stroke: 'var(--bad)', 'stroke-opacity': 0.6 }));
        }
      });
      // error bars
      const bx = small ? 20 : W - 160, by = small ? py + ph + 26 : py + 30, bwid = small ? W - 40 : 150, bhh = small ? H - by - 30 : H - by - 40;
      const sc = SG.scale([0, 50], [0, bhh - 20]);
      role(s, 'measure', { x: bx + bwid / 2, y: by - 2, size: small ? 22 : 34 });
      [['training', PR_TR[k], 'var(--c1)'], ['new data', PR_TE[k], 'var(--c2)']].forEach(([nm, v, col], j) => {
        const cx = bx + bwid * (j ? 0.72 : 0.28), base = by + bhh;
        s.appendChild(SG.svg('rect', { x: cx - 22, y: base - sc(v), width: 44, height: sc(v), fill: col, 'fill-opacity': 0.85, rx: 3 }));
        s.appendChild(T(cx, base - sc(v) - 5, v + '%', { attrs: { 'font-weight': 700 } }));
        s.appendChild(T(cx, base + 15, nm));
      });
      s.appendChild(SG.svg('line', { x1: bx, x2: bx + bwid, y1: by + bhh, y2: by + bhh, stroke: 'var(--muted)' }));
      void w;
    }, { height: 380, label: 'Pruning shortens the manual' });
    let sl;
    const upd = () => {
      const w = words(), pw = PRUNEW[world()];
      const cut = pw.l.filter(r => r[1] <= k).sort((a, b) => a[1] - b[1]).map(r => '“' + r[0] + '”');
      out.innerHTML = `Edition ${k}: <b>${6 - k} leaves</b>, training error <b>${PR_TR[k]}%</b>, error on new ${w.items} <b>${PR_TE[k]}%</b>${k === 2 ? ' ← best trade-off' : ''}. ` +
        (k ? `Cut so far (weakest link first): ${cut.join(', ')}. ` : 'Full tree: every quirk has its own entry, training error 0 %. ') +
        `<span style="color:var(--muted)">Illustrative numbers; the real weakest-link computation is in the chart above.</span>`;
      f.redraw();
    };
    sl = SG.slider({ label: 'prune steps (↑ cp)', min: 0, max: 5, value: 0, onInput: v => { k = Math.round(v); upd(); } });
    el.appendChild(SG.controls(sl, SG.button('Prune one more ✂', () => { if (k < 5) { k++; sl.querySelector('input').value = k; sl.querySelector('output').textContent = k; sfx('click'); upd(); } }, { kind: 'primary' })));
    el.appendChild(out); upd();
    const un = onWorld(() => upd());
    return () => { un(); f.destroy(); };
  }

  /* ================================================================= CHART D: collapsible D3 tree of the mtcars trees */
  const TN = (split, n, info, pred, v, kids) => ({ split, n, info, pred, v, kids });
  const TL = (n, info, pred, v) => ({ n, info, pred, v });
  const MT_TREES = {
    cyl: { label: 'Lecture tree: cylinders (classification)', reg: false,
      root: TN('Displacement < 266.90', 32, '11/7/14', '8 cyl', 2, [
        TN('Miles per Gallon ≥ 21.45', 18, '11/7/0', '4 cyl', 0, [TL(10, '10/0/0', '4 cyl', 0), TN('Displacement < 133.00', 8, '1/7/0', '6 cyl', 1, [TL(1, '1/0/0', '4 cyl', 0), TL(7, '0/7/0', '6 cyl', 1)])]),
        TL(14, '0/0/14', '8 cyl', 2)]) },
    tree: { label: 'Tutorial Ex. 2: tree(mpg ~ .)', reg: true,
      root: TN('wt < 2.26', 32, 'dev 1126', 'ŷ 20.09', 20.09, [TL(6, 'dev 44.55', 'ŷ 30.07', 30.07),
        TN('cyl < 7', 26, 'dev 346.6', 'ŷ 17.79', 17.79, [TN('cyl < 5', 12, 'dev 42.12', 'ŷ 20.92', 20.92, [TL(5, 'dev 5.97', 'ŷ 22.58', 22.58), TL(7, 'dev 12.68', 'ŷ 19.74', 19.74)]),
          TN('hp < 192.5', 14, 'dev 85.20', 'ŷ 15.10', 15.10, [TL(7, 'dev 16.59', 'ŷ 16.79', 16.79), TL(7, 'dev 28.83', 'ŷ 13.41', 13.41)])])]) },
    rpart: { label: 'Tutorial Ex. 3: lrn("regr.rpart")', reg: true,
      root: TN('cyl ≥ 5', 32, 'dev 1126.05', 'ŷ 20.09', 20.09, [TN('hp ≥ 192.5', 21, 'dev 198.47', 'ŷ 16.65', 16.65, [TL(7, 'dev 28.83', 'ŷ 13.41', 13.41), TL(14, 'dev 59.87', 'ŷ 18.26', 18.26)]),
        TL(11, 'dev 203.39', 'ŷ 26.66', 26.66)]) }
  };
  (function ids() { Object.keys(MT_TREES).forEach(key => (function lab(t, id, d) { t.id = key + id; t.depth = d; (t.kids || []).forEach((c, i) => { c.parent = t; c.isTrue = i === 0; lab(c, id + i, d + 1); }); })(MT_TREES[key].root, 'r', 0)); })();
  const negate = s => (s.includes(' < ') ? s.replace(' < ', ' ≥ ') : s.replace(' ≥ ', ' < '));
  const shortName = s => s.replace('Displacement', 'disp').replace('Miles per Gallon', 'mpg');
  function vizD3Tree(el) {
    let key = 'cyl', sel = null, animate = false;
    const pos = {}, out = outBox();
    const visKids = t => (t.kids && !t.col ? t.kids : null);
    const f = SG.fig(el, (s, W, H) => {
      const TR = MT_TREES[key], small = W < 520, d3 = window.d3;
      let nodes = [];
      let maxD = 0; (function md(t) { maxD = Math.max(maxD, t.depth); (visKids(t) || []).forEach(md); })(TR.root);
      const bh = 34, top = 6, rowH = Math.min(92, (H - top - bh - 26) / Math.max(1, maxD));
      let nLeaves = 0; (function cl(t) { const k = visKids(t); if (!k) nLeaves++; else k.forEach(cl); })(TR.root);
      const colW = (W - 12) / Math.max(1, nLeaves), bw = Math.max(54, Math.min(124, colW - 8));
      if (d3 && d3.hierarchy && d3.tree) {
        const h = d3.hierarchy(TR.root, visKids);
        d3.tree().size([Math.max(10, W - bw - 12), 1]).separation((a, b) => (a.parent === b.parent ? 1 : 1.15))(h);
        h.descendants().forEach(d => nodes.push({ t: d.data, x: 6 + bw / 2 + d.x, y: top + d.depth * rowH }));
      } else {
        let li = 0;
        (function lay(t) { const k = visKids(t); if (!k) { t._lx = li++; } else { k.forEach(lay); t._lx = (k[0]._lx + k[k.length - 1]._lx) / 2; } nodes.push({ t, x: 6 + colW * (t._lx + 0.5), y: top + t.depth * rowH }); })(TR.root);
      }
      const P = {}; nodes.forEach(n => (P[n.t.id] = n));
      const fillOf = t => (TR.reg ? 'var(--c4)' : SG.color(t.v + 1));
      const opOf = t => (TR.reg ? 0.12 + 0.6 * (t.v - 13) / 18 : (visKids(t) ? 0.12 : 0.3));
      const gL = SG.svg('g'), gN = SG.svg('g');
      s.appendChild(gL); s.appendChild(gN);
      nodes.forEach(n => {
        if (!n.t.parent) return;
        const p = P[n.t.parent.id];
        const y0 = p.y + bh + 20, path = SG.svg('path', { d: `M${p.x} ${y0} C${p.x} ${(y0 + n.y) / 2} ${n.x} ${(y0 + n.y) / 2} ${n.x} ${n.y}`, fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1.5 });
        gL.appendChild(path);
        if (colW > 60) gL.appendChild(T((p.x + n.x) / 2 + (n.t.isTrue ? -10 : 10), (y0 + n.y) / 2 + 12, n.t.isTrue ? 'T' : 'F', { fill: 'var(--muted)' }));
        if (animate && d3) d3.select(path).attr('opacity', 0).transition().duration(450).attr('opacity', 1);
      });
      nodes.forEach(n => {
        const t = n.t, inner = !!t.kids, open = !!visKids(t);
        const g = SG.svg('g', { transform: `translate(${n.x},${n.y})`, style: 'cursor:pointer', role: 'button', 'aria-label': (open ? 'collapse ' : inner ? 'expand ' : 'select ') + t.pred });
        g.appendChild(SG.svg('rect', { x: -bw / 2, y: 0, width: bw, height: bh, rx: 6, fill: fillOf(t), 'fill-opacity': opOf(t), stroke: sel === t ? 'var(--accent)' : 'var(--ink)', 'stroke-width': sel === t ? 3 : 1, 'stroke-dasharray': inner && !open ? '5 3' : null }));
        g.appendChild(T(0, 14, t.pred + (inner ? (open ? '  −' : '  +') : ''), { attrs: { 'font-weight': 700 } }));
        g.appendChild(T(0, 28, bw > 100 ? `n=${t.n} · ${t.info}` : (TR.reg ? 'n=' + t.n : t.info)));
        if (open) g.appendChild(T(0, bh + 14, small ? shortName(t.split) : t.split, { attrs: { 'font-weight': 600, 'paint-order': 'stroke', stroke: 'var(--bg)', 'stroke-width': 4 } }));
        g.addEventListener('click', () => { sel = t; if (inner) { t.col = !t.col; sfx('toggle'); } else sfx('click'); animate = true; f.redraw(); animate = false; info(); });
        gN.appendChild(g);
        const from = pos[t.id] || (t.parent && pos[t.parent.id]);
        if (animate && d3 && from && (from.x !== n.x || from.y !== n.y)) { g.setAttribute('transform', `translate(${from.x},${from.y})`); d3.select(g).transition().duration(450).attrTween('transform', () => q => `translate(${from.x + (n.x - from.x) * q},${from.y + (n.y - from.y) * q})`); }
      });
      Object.keys(pos).forEach(k2 => delete pos[k2]);
      nodes.forEach(n => (pos[n.t.id] = { x: n.x, y: n.y }));
    }, { height: 340, label: 'Collapsible mtcars tree' });
    const info = () => {
      const TR = MT_TREES[key], t = sel;
      if (!t) { out.innerHTML = `<b>${TR.label}</b>. Click an inner node to collapse/expand its subtree (a collapsed node predicts its own ${TR.reg ? 'mean' : 'majority class'} — exactly what pruning that subtree does). Click a leaf to read its rule.`; return; }
      const conds = []; let c = t; while (c.parent) { conds.unshift(c.isTrue ? c.parent.split : negate(c.parent.split)); c = c.parent; }
      const kind = t.kids ? (t.col ? 'collapsed inner node (acts as a leaf)' : 'inner node') : 'leaf';
      out.innerHTML = `<b>${kind}</b>: ${conds.length ? conds.join(' <b>∧</b> ') : 'root (no condition yet)'} → n = ${t.n}, ${t.info}, prediction <b>${t.pred}</b>.` + (TR.reg ? ' deviance = SSR of the node; ŷ = mean mpg.' : ' counts = 4/6/8 cylinders.');
    };
    const reset = () => { (function op(t) { t.col = false; (t.kids || []).forEach(op); })(MT_TREES[key].root); };
    el.appendChild(SG.controls(
      SG.select({ label: 'Tree', options: Object.keys(MT_TREES).map(k2 => ({ value: k2, label: MT_TREES[k2].label })), value: key, onChange: v => { key = v; sel = null; reset(); Object.keys(pos).forEach(k2 => delete pos[k2]); f.redraw(); info(); } }),
      SG.button('Expand all', () => { reset(); animate = true; f.redraw(); animate = false; info(); }, { kind: 'ghost' }),
      SG.button('Collapse to root', () => { MT_TREES[key].root.col = true; sel = MT_TREES[key].root; animate = true; f.redraw(); animate = false; info(); }, { kind: 'ghost' })));
    el.appendChild(out); info(); f.redraw();
    return () => { reset(); f.destroy(); };
  }

  /* ================================================================= CHART E: impurity decrease for every candidate threshold (mtcars root) */
  function vizDeltaBars(el) {
    const yc = MT.map(r => ({ 4: 0, 6: 1, 8: 2 })[r[2]]);
    const FEAT = { disp: [3, 'displacement'], mpg: [1, 'miles per gallon'], hp: [4, 'horsepower'], wt: [5, 'weight'] };
    const root = [11, 7, 14], ip = gini(root);
    const cand = fn => { const fi = FEAT[fn][0], u = [...new Set(MT.map(r => r[fi]))].sort((a, b) => a - b); return u.slice(1).map((w, i) => { const t = (u[i] + w) / 2, L = [0, 0, 0], R = [0, 0, 0]; MT.forEach((r, j) => (r[fi] < t ? L : R)[yc[j]]++); const nl = sum(L), nr = sum(R); return { t, L, R, nl, nr, il: gini(L), ir: gini(R), d: ip - nl / 32 * gini(L) - nr / 32 * gini(R) }; }); };
    const C = {}; Object.keys(FEAT).forEach(k2 => (C[k2] = cand(k2)));
    const bestOf = a => a.reduce((bi, z, i) => (z.d > a[bi].d + 1e-12 ? i : bi), 0);
    const gBest = Object.keys(C).map(k2 => ({ k: k2, i: bestOf(C[k2]) })).reduce((b, z) => (C[z.k][z.i].d > C[b.k][b.i].d ? z : b));
    let fn = 'disp', sel = bestOf(C.disp), animate = false;
    const out = outBox();
    const f = SG.fig(el, (s, W, H) => {
      const cs = C[fn], bi = bestOf(cs), small = W < 520, d3 = window.d3;
      const m = { l: 44, r: 10, t: 22, b: small ? 34 : 48 };
      const bw = (W - m.l - m.r) / cs.length, y = SG.scale([0, 0.4], [H - m.b, m.t]);
      [0.1, 0.2, 0.3, 0.4].forEach(v => s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'var(--grid)' })));
      [0, 0.1, 0.2, 0.3, 0.4].forEach(v => s.appendChild(T(m.l - 6, y(v) + 4, String(v), { anchor: 'end' })));
      s.appendChild(T(12, (m.t + H - m.b) / 2, 'Δi (Gini)', { attrs: { transform: `rotate(-90 12 ${(m.t + H - m.b) / 2})` } }));
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: 'var(--muted)' }));
      const gb = C[gBest.k][gBest.i];
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(gb.d), y2: y(gb.d), stroke: 'var(--good)', 'stroke-dasharray': '5 4' }));
      s.appendChild(T(W - m.r, y(gb.d) - 5, `best of all features: ${gBest.k} < ${SG.fmt(gb.t, 2)} (Δi ${SG.fmt(gb.d)})`.slice(0, small ? 34 : 80), { anchor: 'end', fill: 'var(--muted)' }));
      cs.forEach((z, i) => {
        const x0 = m.l + i * bw + bw * 0.12, w0 = Math.max(1, bw * 0.76), hgt = Math.max(0, y(0) - y(Math.max(0, z.d)));
        const col = i === sel ? 'var(--accent)' : i === bi ? 'var(--good)' : 'var(--c1)';
        const r = SG.svg('rect', { x: x0, y: y(0) - hgt, width: w0, height: hgt, fill: col, 'fill-opacity': i === sel || i === bi ? 0.95 : 0.6, rx: 2, style: 'cursor:pointer' });
        r.appendChild(SG.svg('title', {}, `${fn} < ${SG.fmt(z.t)}: Δi = ${SG.fmt(z.d)}`));
        r.addEventListener('click', () => { sel = i; sfx('click'); upd(); });
        s.appendChild(r);
        if (animate && d3) d3.select(r).attr('y', y(0)).attr('height', 0).transition().delay(i * 12).duration(380).attr('y', y(0) - hgt).attr('height', hgt);
        const every = Math.ceil(cs.length / (small ? 4 : 9));
        if (i === bi || i === sel || (!small && i % every === 0)) s.appendChild(T(x0 + w0 / 2, H - m.b + 14 + (i === sel && i !== bi ? 14 : 0), SG.fmt(z.t, 1), { fill: i === bi ? 'var(--good)' : i === sel ? 'var(--accent)' : 'var(--muted)' }));
      });
      s.appendChild(T(m.l, 14, `${cs.length} candidate thresholds on ${FEAT[fn][1]} (midpoints) — root node 11/7/14`.slice(0, small ? 44 : 90), { anchor: 'start', fill: 'var(--muted)' }));
      if (!small) s.appendChild(T((m.l + W - m.r) / 2, H - 6, 'threshold s (split “' + fn + ' < s”)', { fill: 'var(--muted)' }));
    }, { height: 320, label: 'Impurity decrease per candidate threshold' });
    const upd = () => {
      const z = C[fn][sel];
      texInto(out, `\\Delta i(\\text{${fn}} < ${SG.fmt(z.t, 2)}) = ${SG.fmt(ip)} - \\tfrac{${z.nl}}{32}\\cdot ${SG.fmt(z.il)} - \\tfrac{${z.nr}}{32}\\cdot ${SG.fmt(z.ir)} = \\mathbf{${SG.fmt(z.d)}}`,
        `Δi(${fn} &lt; ${SG.fmt(z.t, 2)}) = ${SG.fmt(ip)} − ${z.nl}/32·${SG.fmt(z.il)} − ${z.nr}/32·${SG.fmt(z.ir)} = <b>${SG.fmt(z.d)}</b>`,
        `<div>t<sub>L</sub> = ${z.L.join('/')} (4/6/8 cyl), t<sub>R</sub> = ${z.R.join('/')}. Green bar = best threshold for this feature; dashed line = best over all four features — that is the root split CART picks (disp &lt; 266.9, as on the slide). Click any bar.</div>`);
      f.redraw();
    };
    el.appendChild(SG.controls(SG.select({ label: 'Feature', options: Object.keys(FEAT).map(k2 => ({ value: k2, label: k2 + ' — ' + FEAT[k2][1] })), value: fn, onChange: v => { fn = v; sel = bestOf(C[v]); animate = true; upd(); animate = false; } }),
      SG.button('Jump to best', () => { sel = bestOf(C[fn]); sfx('spark'); upd(); }, { kind: 'primary' })));
    el.appendChild(out); upd();
    return () => f.destroy();
  }

  /* ================================================================= CHART F: depth vs training / test error */
  function vizDepthCurve(el) {
    let noise = 0.15, dsel = 3, rows = [], bestD = 0;
    const build = () => {
      const tr = genNoisy(31, 200, noise), te = genNoisy(977, 2000, noise);
      NID = 0;
      const root = grow(tr.X, tr.y, 2, tr.X.map((_, i) => i), 0, { maxdepth: 12, minsplit: 2, minbucket: 1, order: [0, 1] });
      const pred = (t, p, d) => { while (t.split && t.depth < d) t = p[t.split.f] < t.split.thr ? t.left : t.right; return t.cls; };
      const leaves = (t, d) => (!t.split || t.depth >= d ? 1 : leaves(t.left, d) + leaves(t.right, d));
      const err = (D, d) => D.X.reduce((e, p, i) => e + (pred(root, p, d) !== D.y[i] ? 1 : 0), 0) / D.X.length;
      rows = []; for (let d = 0; d <= 12; d++) rows.push({ d, L: leaves(root, d), tr: err(tr, d), te: err(te, d) });
      bestD = rows.reduce((b, r) => (r.te < rows[b].te - 1e-12 ? r.d : b), 0);
    };
    build();
    const out = outBox();
    const f = SG.fig(el, (s, W, H) => {
      const m = { l: 46, r: 12, t: 14, b: 40 }, small = W < 520, d3 = window.d3;
      const x = SG.scale([0, 12], [m.l, W - m.r]), y = SG.scale([0, 0.55], [H - m.b, m.t]);
      s.appendChild(SG.svg('rect', { x: x(bestD), y: m.t, width: W - m.r - x(bestD), height: H - m.b - m.t, fill: 'var(--bad)', 'fill-opacity': 0.06 }));
      if (!small) s.appendChild(T(W - m.r - 6, H - m.b - 8, 'deeper → overfitting zone', { anchor: 'end', fill: 'var(--muted)' }));
      [0.1, 0.2, 0.3, 0.4, 0.5].forEach(v => s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'var(--grid)' })));
      axes(s, x, y, W, H, m, 'maxdepth (root = depth 0)', 'error rate', [0, 2, 4, 6, 8, 10, 12], [0, 0.1, 0.2, 0.3, 0.4, 0.5], small);
      s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(noise), y2: y(noise), stroke: 'var(--muted)', 'stroke-dasharray': '2 4' }));
      s.appendChild(T(m.l + 6, y(noise) - 5, `label noise ${Math.round(noise * 100)}% = floor`, { anchor: 'start', fill: 'var(--muted)' }));
      [['tr', 1, 'training error'], ['te', 2, 'test error (new data)']].forEach(([kk, c, nm], j) => {
        let d;
        if (d3 && d3.line) d = d3.line().x(r => x(r.d)).y(r => y(r[kk])).curve(d3.curveMonotoneX)(rows);
        else d = rows.map((r, i) => (i ? 'L' : 'M') + x(r.d).toFixed(1) + ' ' + y(r[kk]).toFixed(1)).join('');
        s.appendChild(SG.svg('path', { d, fill: 'none', stroke: SG.color(c), 'stroke-width': 2.5 }));
        rows.forEach(r => s.appendChild(SG.svg('circle', { cx: x(r.d), cy: y(r[kk]), r: r.d === dsel ? 6 : 2.5, fill: SG.color(c), stroke: r.d === dsel ? 'var(--ink)' : null })));
        const lx = small ? m.l + 8 : W - m.r - 190;
        s.appendChild(SG.svg('line', { x1: lx, x2: lx + 18, y1: m.t + 10 + j * 18, y2: m.t + 10 + j * 18, stroke: SG.color(c), 'stroke-width': 3 }));
        s.appendChild(T(lx + 24, m.t + 14 + j * 18, nm, { anchor: 'start' }));
      });
      s.appendChild(SG.svg('line', { x1: x(bestD), x2: x(bestD), y1: m.t, y2: H - m.b, stroke: 'var(--good)', 'stroke-dasharray': '4 3', 'stroke-width': 2 }));
      s.appendChild(SG.svg('line', { x1: x(dsel), x2: x(dsel), y1: m.t, y2: H - m.b, stroke: 'var(--accent)', 'stroke-opacity': 0.5 }));
    }, { height: 320, label: 'Depth vs training and test error' });
    const upd = () => {
      const r = rows[dsel], b = rows[bestD];
      out.innerHTML = `maxdepth ${r.d}: <b>${r.L} leaves</b>, training error <b>${SG.fmt(r.tr * 100, 1)}%</b>, test error <b>${SG.fmt(r.te * 100, 1)}%</b>. Best test error at depth ${b.d} (${b.L} leaves, ${SG.fmt(b.te * 100, 1)}%, green line). ` +
        (r.d > b.d ? 'Deeper than that, training error keeps falling while test error rises — the tree memorises noise (overfitting).' : r.d < b.d ? 'Too shallow: both errors are high (underfitting).' : 'Sweet spot.');
      f.redraw();
    };
    el.appendChild(SG.controls(SG.slider({ label: 'maxdepth', min: 0, max: 12, value: dsel, onInput: v => { dsel = Math.round(v); upd(); } }),
      SG.select({ label: 'label noise', options: [{ value: '0.05', label: '5%' }, { value: '0.15', label: '15%' }, { value: '0.3', label: '30%' }], value: '0.15', onChange: v => { noise = +v; build(); upd(); } })));
    el.appendChild(out); upd();
    return () => f.destroy();
  }

  /* ================================================================= QUIZ FIGURES (figure questions; the answer is never printed in the picture) */
  // Wraps SG.fig at ≤ 640 px wide, redraws on lens change; returns cleanup.
  function quizFig(el, draw, height, label, after) {
    const box = SG.h('div', { style: { maxWidth: '640px' } });
    el.appendChild(box);
    const f = SG.fig(box, draw, { height: height || 300, label: label || 'quiz figure' });
    if (after) box.appendChild(after);
    const un = onWorld(() => f.redraw());
    return () => { un(); f.destroy(); if (box.parentNode) box.parentNode.removeChild(box); };
  }
  const QCLS = ['A', 'B', 'C'];
  // spec tree: inner {q:'x₁ < 3.5', kids:[TRUE child, FALSE child]}, leaf {c: class index, n: [count A, count B, ...]}
  function drawSpecTree(s, W, H, root) {
    let nl = 0, maxD = 0;
    (function lay(t, d) { t._d = d; maxD = Math.max(maxD, d); if (!t.kids) { t._x = nl++; return; } t.kids.forEach(k => lay(k, d + 1)); t._x = (t.kids[0]._x + t.kids[1]._x) / 2; })(root, 0);
    const small = W < 520, colW = (W - 8) / Math.max(1, nl), bw = Math.max(40, Math.min(small ? 66 : 112, colW - 6)), bh = 36;
    const rowH = (H - bh - 10) / Math.max(1, maxD);
    const X = t => 4 + colW * (t._x + 0.5), Y = t => 4 + t._d * rowH;
    (function edges(t) {
      if (!t.kids) return;
      t.kids.forEach((k, j) => {
        s.appendChild(SG.svg('line', { x1: X(t), y1: Y(t) + bh, x2: X(k), y2: Y(k), stroke: 'var(--muted)', 'stroke-width': 1.5 }));
        s.appendChild(T((X(t) + X(k)) / 2 + (j ? 10 : -10), (Y(t) + bh + Y(k)) / 2 + 4, small ? (j ? 'F' : 'T') : (j ? 'FALSE' : 'TRUE'), { anchor: j ? 'start' : 'end', fill: 'var(--muted)', size: 11 }));
        edges(k);
      });
    })(root);
    (function nodes(t) {
      if (t.kids) {
        s.appendChild(SG.svg('rect', { x: X(t) - bw / 2, y: Y(t), width: bw, height: bh, rx: 14, fill: 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': 1.2 }));
        s.appendChild(T(X(t), Y(t) + bh / 2 + 4, t.q, { size: small ? 12 : 13, attrs: { 'font-weight': 600 } }));
        t.kids.forEach(nodes);
      } else {
        s.appendChild(SG.svg('rect', { x: X(t) - bw / 2, y: Y(t), width: bw, height: bh, rx: 4, fill: SG.color(t.c + 1), 'fill-opacity': 0.25, stroke: 'var(--ink)' }));
        s.appendChild(T(X(t), Y(t) + 15, (bw >= 80 ? 'class ' : '') + QCLS[t.c], { attrs: { 'font-weight': 700 } }));
        s.appendChild(T(X(t), Y(t) + 30, t.n.join('/'), { size: 12 }));
      }
    })(root);
  }
  // Q: follow a drawn tree for a new observation (answer: leaf 2/9 → class B)
  const QF_TREE = { q: 'x₁ < 3.5', kids: [
    { q: 'x₂ < 6', kids: [{ c: 0, n: [8, 1] }, { c: 1, n: [1, 5] }] },
    { q: 'x₂ < 2.5', kids: [{ c: 0, n: [4, 0] }, { q: 'x₁ < 7', kids: [{ c: 1, n: [2, 9] }, { c: 0, n: [6, 2] }] }] }] };
  function figTreeClassify(el) {
    return quizFig(el, (s, W, H) => {
      const th = H - 58;
      drawSpecTree(s, W, th, QF_TREE);
      const w = words();
      s.appendChild(SG.svg('line', { x1: 8, x2: W - 8, y1: th + 6, y2: th + 6, stroke: 'var(--grid)' }));
      role(s, 'item', { x: 30, y: th + 30, size: 34, state: 'highlight' });
      s.appendChild(T(56, th + 26, `new ${w.item}:`, { anchor: 'start', fill: 'var(--muted)' }));
      s.appendChild(T(56, th + 44, 'x₁ = 5.2, x₂ = 4', { anchor: 'start', size: 14, attrs: { 'font-weight': 700 } }));
      if (W >= 520) s.appendChild(T(W - 10, th + 44, 'leaf counts = A/B', { anchor: 'end', fill: 'var(--muted)' }));
    }, 330, 'Decision tree and a new observation');
  }
  // Q: count the glyphs in a node → Gini (6 / 3 / 1 → 0.54)
  function figNodeGlyphs(el) {
    const ORD = [0, 1, 0, 0, 2, 1, 0, 0, 1, 0];
    return quizFig(el, (s, W, H) => {
      const w = words(), small = W < 520;
      const bw = Math.min(W - 20, 420), bx = (W - bw) / 2, by = 30, bh = H - 80;
      s.appendChild(T(W / 2, 18, `node t: one ${w.container} with ${ORD.length} ${w.items}`, { attrs: { 'font-weight': 600 } }));
      s.appendChild(SG.svg('rect', { x: bx, y: by, width: bw, height: bh, rx: 14, fill: 'var(--panel)', stroke: 'var(--ink)', 'stroke-width': 1.5 }));
      const cols = 5, cw = bw / cols, r = Math.min(14, cw * 0.28);
      ORD.forEach((c, i) => dot(s, bx + cw * (i % cols + 0.5), by + bh * (Math.floor(i / cols) === 0 ? 0.3 : 0.7), c, r));
      const ly = H - 26, items = [['class 1', 0], ['class 2', 1], ['class 3', 2]], step = small ? (W - 20) / 3 : 120, lx0 = W / 2 - step * 1.5;
      items.forEach(([nm, c], j) => { dot(s, lx0 + j * step + 12, ly, c, 7); s.appendChild(T(lx0 + j * step + 24, ly + 4, nm, { anchor: 'start' })); });
    }, 260, 'Node with ten observations of three classes');
  }
  // Q: bar chart of class counts → entropy (6 / 2 → 0.81)
  function figCountBars(el) {
    return quizFig(el, (s, W, H) => {
      const m = { l: 40, r: 14, t: 26, b: 36 }, cnt = [6, 2], w = words();
      const y = SG.scale([0, 8], [H - m.b, m.t]);
      [2, 4, 6, 8].forEach(v => s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'var(--grid)' })));
      axes(s, v => v, y, W, H, m, null, null, null, [0, 2, 4, 6, 8], W < 520);
      s.appendChild(T(m.l, 16, `class counts of the ${w.items} in node t`, { anchor: 'start', fill: 'var(--muted)' }));
      const slot = (W - m.l - m.r) / 2, bw = Math.min(110, slot * 0.55);
      cnt.forEach((v, i) => {
        const cx = m.l + slot * (i + 0.5);
        s.appendChild(SG.svg('rect', { x: cx - bw / 2, y: y(v), width: bw, height: y(0) - y(v), fill: SG.color(i + 1), 'fill-opacity': 0.8, rx: 3 }));
        s.appendChild(T(cx, H - m.b + 18, 'class ' + (i + 1)));
      });
    }, 260, 'Bar chart of class counts in a node');
  }
  // Q: two candidate splits of the same 8/8 parent; Gini prefers B (Δi 0.17 vs 0.13), misclassification ties
  function miniSplit(s, x0, y0, w, h, title, P, L, R) {
    const bw = Math.min(130, w * 0.42), bar = (cx, cy, c) => {
      const n = c[0] + c[1]; let xx = cx - bw / 2;
      s.appendChild(SG.svg('rect', { x: cx - bw / 2, y: cy, width: bw, height: 16, fill: 'var(--panel)', stroke: 'var(--ink)' }));
      c.forEach((v, i) => { const ww = bw * v / n; if (ww > 0) s.appendChild(SG.svg('rect', { x: xx, y: cy, width: ww, height: 16, fill: SG.color(i + 1), 'fill-opacity': 0.8 })); xx += ww; });
      dot(s, cx - 22, cy + 30, 0, 5); s.appendChild(T(cx - 14, cy + 34, String(c[0]), { anchor: 'start' }));
      dot(s, cx + 10, cy + 30, 1, 5); s.appendChild(T(cx + 18, cy + 34, String(c[1]), { anchor: 'start' }));
    };
    const cx = x0 + w / 2, lx = x0 + w * 0.25, rx = x0 + w * 0.75, cy = y0 + h - 46;
    s.appendChild(SG.svg('rect', { x: x0 + 2, y: y0, width: w - 4, height: h - 4, rx: 10, fill: 'none', stroke: 'var(--grid)' }));
    s.appendChild(T(cx, y0 + 18, title, { attrs: { 'font-weight': 700 } }));
    bar(cx, y0 + 28, P);
    s.appendChild(SG.svg('line', { x1: cx, y1: y0 + 72, x2: lx, y2: cy - 4, stroke: 'var(--muted)', 'stroke-width': 1.5 }));
    s.appendChild(SG.svg('line', { x1: cx, y1: y0 + 72, x2: rx, y2: cy - 4, stroke: 'var(--muted)', 'stroke-width': 1.5 }));
    s.appendChild(T((cx + lx) / 2 - 6, (y0 + 72 + cy) / 2, 'T', { anchor: 'end', fill: 'var(--muted)' }));
    s.appendChild(T((cx + rx) / 2 + 6, (y0 + 72 + cy) / 2, 'F', { anchor: 'start', fill: 'var(--muted)' }));
    bar(lx, cy, L); bar(rx, cy, R);
  }
  function figTwoSplits(el) {
    return quizFig(el, (s, W, H) => {
      miniSplit(s, 0, 4, W / 2, H - 4, 'Split A: x₁ < 5', [8, 8], [6, 2], [2, 6]);
      miniSplit(s, W / 2, 4, W / 2, H - 4, 'Split B: x₂ < 3', [8, 8], [8, 4], [0, 4]);
    }, 210, 'Two candidate splits of the same node', null);
  }
  // Q: axis-parallel partition → which tree? (x₁ < 4 → A; else x₂ < 6 → B, else C)
  const QP_ROOT = { split: { f: 0, thr: 4 }, left: { cls: 0 }, right: { split: { f: 1, thr: 6 }, left: { cls: 1 }, right: { cls: 2 } } };
  const QP_DATA = (() => { const r = SG.rng(404), X = [], y = []; for (let i = 0; i < 42; i++) { const a = 0.3 + 9.4 * r(), b = 0.3 + 9.4 * r(); X.push([a, b]); y.push(a < 4 ? 0 : b < 6 ? 1 : 2); } return { X, y }; })();
  function figPartition(el) {
    const leg = SG.h('div', { class: 'sg-readout', html: 'Legend: <span style="color:var(--c1)">●</span> class A &nbsp; <span style="color:var(--c2)">■</span> class B &nbsp; <span style="color:var(--c3)">◆</span> class C' });
    return quizFig(el, (s, W, H) => drawPartition(s, W, H, { root: QP_ROOT, isLeaf: t => !t.split, X: QP_DATA.X, y: QP_DATA.y, dom: [[0, 10], [0, 10]], xlab: 'x₁', ylab: 'x₂', xt: [0, 2, 4, 6, 8, 10], yt: [0, 2, 4, 6, 8, 10] }), 300, 'Axis-parallel partition of the feature space', leg);
  }
  // Q: training / test error vs maxdepth → prune at the test-error minimum (depth 4)
  const QD_TR = [0.45, 0.31, 0.22, 0.16, 0.12, 0.09, 0.06, 0.04, 0.02, 0.01, 0];
  const QD_TE = [0.46, 0.34, 0.26, 0.21, 0.18, 0.2, 0.22, 0.24, 0.26, 0.27, 0.28];
  function figDepthErrors(el) {
    return quizFig(el, (s, W, H) => {
      const m = { l: 46, r: 12, t: 14, b: 40 }, small = W < 520, d3 = window.d3;
      const x = SG.scale([0, 10], [m.l, W - m.r]), y = SG.scale([0, 0.5], [H - m.b, m.t]);
      [0.1, 0.2, 0.3, 0.4, 0.5].forEach(v => s.appendChild(SG.svg('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), stroke: 'var(--grid)' })));
      axes(s, x, y, W, H, m, 'maxdepth of the tree', 'error rate', [0, 2, 4, 6, 8, 10], [0, 0.1, 0.2, 0.3, 0.4, 0.5], small);
      [[QD_TR, 1, 'training error'], [QD_TE, 2, small ? 'test error' : 'test error (new data)']].forEach(([arr, c, nm], j) => {
        const pts = arr.map((v, i) => [x(i), y(v)]);
        const d = d3 && d3.line ? d3.line().curve(d3.curveMonotoneX)(pts) : pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
        s.appendChild(SG.svg('path', { d, fill: 'none', stroke: SG.color(c), 'stroke-width': 2.5 }));
        pts.forEach(p => s.appendChild(SG.svg('circle', { cx: p[0], cy: p[1], r: 3, fill: SG.color(c) })));
        const lx = small ? W - m.r - 110 : W - m.r - 170;
        s.appendChild(SG.svg('line', { x1: lx, x2: lx + 18, y1: m.t + 10 + j * 18, y2: m.t + 10 + j * 18, stroke: SG.color(c), 'stroke-width': 3 }));
        s.appendChild(T(lx + 24, m.t + 14 + j * 18, nm, { anchor: 'start' }));
      });
    }, 300, 'Training and test error against tree depth');
  }

  /* ================================================================= module content */
  SG.registerModule({
    id: 'decision-trees',
    order: 3,
    title: 'Decision Trees',
    short: 'Trees',
    lecture: 'MDA_04 · Tutorial 03&04 (Ex. 1–3)',
    summary: 'A decision tree greedily asks axis-parallel yes/no questions that maximize impurity decrease; stopping rules and pruning prevent memorizing noise.',
    goals: [
      'Compute p̂ₜ(Cₖ), Gini, entropy and misclassification impurity by hand.',
      'Compute Δi(s,t) and choose the best split (fruit: 0.013 vs 0.48).',
      'Name stopping criteria and rpart’s minsplit, minbucket, maxdepth, cp.',
      'Explain overfitting and how cost-complexity pruning trades size against error.',
      'Find a regression split via SSR; read tree/rpart print-outs; list pros/cons.'
    ],
    bigIdea: {
      plain: 'Ask the yes/no question that best un-mixes the classes, repeat inside each group until groups are (nearly) pure, then trim questions that only memorize noise.',
      food: 'A chef’s fruit-sorting flowchart — “Is it yellow? Is it small?” — each question leaves bowls as un-mixed as possible; over-detailed charts get trimmed.',
      football: 'A defensive coordinator’s call sheet — “Down ≤ 2? Distance < 4?” — each check splits plays into clearly-run or clearly-pass groups; overloaded sheets get trimmed.',
      moto: 'A workshop’s diagnostic flowchart — “Engine cranks? Spark present?” — each test splits bikes into clearly passed or clearly failed groups; an over-detailed manual gets trimmed.'
    },
    sections: [
      /* -------------------------------------------------- 1 */
      {
        id: 'learners-recap', title: 'Common learners & where trees fit',
        tldr: "Decision trees are one family among many supervised learners, alongside kNN, regression, SVMs, neural nets and boosting.",
        check: { type: 'tf', q: "Decision trees are the only learners that can do classification.", answer: false, explain: "Trees are one family among many: majority vote, logistic regression, kNN, naïve Bayes, LDA/QDA, SVMs, neural nets, bagging/boosting." },
        html: `<p>The lecture first recaps the zoo of <b>common learners</b> for supervised learning:</p>
<ul><li>very simple decision rules (e.g., majority vote)</li><li>logistic / linear regression</li><li>nearest neighbor classification</li><li>naïve Bayes</li><li>discriminant analysis (LDA, QDA, RDA, etc.)</li><li>support vector machines</li><li>perceptrons, neural networks and deep learning</li><li><b>tree-based approaches</b> (trees, random forests, etc.)</li><li>bagging and boosting</li><li>etc.</li></ul>
<p>Decision trees sit inside chapter 2 “General Concepts of Supervised Machine Learning” (General Introduction → Classification → Regression → <b>Decision Trees</b>).</p>
<p><b>Reminder: classification.</b> Given (training) data</p>
<div class="formula" data-label="Training data: n observations × (p features + 1 target)" data-tex="Z = \\begin{bmatrix} X_{11} & \\cdots & X_{1p} & Y_1 \\\\ \\vdots & \\ddots & \\vdots & \\vdots \\\\ X_{n1} & \\cdots & X_{np} & Y_n \\end{bmatrix} \\in \\mathbb{R}^{n \\times (p+1)}">Z = [X<sub>11</sub> … X<sub>1p</sub> Y<sub>1</sub>; … ; X<sub>n1</sub> … X<sub>np</sub> Y<sub>n</sub>] ∈ ℝ<sup>n×(p+1)</sup></div>
<p>with features (input vectors) X<sub>i1</sub>, …, X<sub>ip</sub> ∈ ℝ, i = 1, …, n, and target variable Y<sub>i</sub> ∈ {C<sub>1</sub>, …, C<sub>G</sub>} (G classes; also called response or outcome).</p>
<p><b>Goal:</b> find a model f : ℝ<sup>p</sup> → {C<sub>1</sub>, …, C<sub>G</sub>} such that f(x<sub>i1</sub>, …, x<sub>ip</sub>) = y<sub>i</sub>.</p>
<div class="note">🏰 <b>Dresden aside:</b> A decision tree works like asking a Dresden tram driver for directions: one yes/no question at a time until you reach your stop (a leaf).</div>`,
        food: `<p>Learners are an apprentice’s training styles, and the <b>decision tree</b> is the one that follows a yes/no flowchart. Others cook the most-ordered dish (majority vote) or copy the most similar past order (nearest neighbour); Z is the order book (rows = orders, p properties X, dish category Y) and f maps a new order to its category.</p>`,
        football: `<p>Learners are different analysts, and the <b>decision tree</b> is the one who builds a yes/no call sheet. Others always predict the most common play (majority vote) or find the most similar past snap (nearest neighbour); Z is the play-by-play log (rows = snaps, p features like down and distance, Y = run or pass) and f maps a new situation to a play call.</p>`,
        moto: `<p>Learners are ways to train an inspector, and the <b>decision tree</b> is the one that follows the wall flowchart. Others fail whatever failed most often (majority vote) or judge like the most similar past bike (nearest neighbour); Z is the logbook (n bikes, p measurements X, verdict Y ∈ {passed, failed}) and f turns measurements into a verdict, though real inspectors also use judgement the logbook never saw.</p>`,
        keyPoints: ['Classification: find f : ℝᵖ → {C₁,…,C_G} with f(xᵢ) = yᵢ.', 'Data Z ∈ ℝ^{n×(p+1)}: n rows, p feature columns plus one target column.']
      },
      /* -------------------------------------------------- 2 */
      {
        id: 'why-trees', title: 'Introducing decision trees — why use them?',
        tldr: "Trees are easy to visualise and interpret, handle classification and regression with mixed inputs, and power random forests and boosting.",
        check: { type: 'mc', q: "Which is NOT a reason given for using decision trees?", options: ["Guaranteed globally optimal model","High interpretability","Handle numerical and categorical inputs","Building block of random forests and xgboost"], answer: 0, explain: "Trees are grown greedily, so global optimality is not guaranteed. The other three are listed advantages." },
        html: `<p>Classic references: <b>Breiman, Friedman, Olshen &amp; Stone (1984)</b>, <em>Classification and Regression Trees</em> (the CART book) and <b>Hastie, Tibshirani &amp; Friedman (2009)</b>, <em>The Elements of Statistical Learning</em>.</p>
<p>Why use decision trees?</p>
<ul><li>they are <b>easy to visualize</b> (and understand)</li>
<li><b>high interpretability</b> → widely accepted and used (also outside of academia)</li>
<li><b>very flexible</b>: usable for <b>classification and regression</b>; able to handle <b>numerical and categorical</b> input (and even <b>missing values</b>)</li>
<li>fundamental ingredient of powerful ML algorithms like <b>random forests (bagging)</b> or <b>xgboost (boosting)</b></li></ul>`,
        food: `<p>A kitchen flowchart is popular because <b>anyone can read it</b> (interpretable). It answers “which category?” and “how many grams?” (classification and regression), takes numbers and labels like “cuisine = Thai” (categorical), has fallbacks for unknown values (missing), and hundreds of chefs voting with their own flowcharts make a <b>random forest</b>.</p>`,
        football: `<p>A call sheet is a tree a rookie linebacker can follow on the sideline (interpretable). It answers “run or pass?” (classification) or “how many yards?” (regression), mixes numbers (yards to go) with categories (formation = shotgun), survives a missing stat, and a <b>staff of assistant coaches</b> with slightly different sheets combined into one call is a forest or boosting.</p>`,
        moto: `<p>Any new mechanic can follow the <b>diagnostic flowchart</b> above the workbench (interpretable). It answers “which fault?” (classification) and “how many minutes of labour?” (regression), mixes numbers (fuel pressure) with categories (brand = Ducati), has a fallback for a broken gauge (missing values), and 500 mechanics’ flowcharts voting make a <b>random forest</b> while flowcharts targeting earlier misdiagnoses make <b>boosting</b>.</p>`,
        keyPoints: ['Classic reference: the CART book, Breiman, Friedman, Olshen & Stone (1984).', 'Inputs may be numeric or categorical, even with missing values.', 'Random forests = bagging of trees; xgboost = boosting of trees.']
      },
      /* -------------------------------------------------- 3 */
      {
        id: 'why-tree', title: 'Why is it called a tree?',
        tldr: "Each root-to-leaf path is an AND of binary decisions; observations go TRUE-left, FALSE-right and get their leaf's class.",
        check: { type: 'mc', q: "In the slide convention, which way does an observation go when a node's condition is TRUE?", options: ["Right","Back to the root","Left","It stops at that node"], answer: 2, explain: "TRUE = left, FALSE = right. The observation receives the class of the leaf it ends up in." },
        html: `<p>The <b>rules</b> of a decision tree are <b>disjunctions and conjunctions of binary decisions</b>, e.g.</p>
<div class="formula" data-label="One root-to-leaf path = a conjunction of binary decisions" data-tex="(X_a \\le d_1) \\land (X_b \\ge d_2) \\land (X_c \\le d_3)">(X<sub>a</sub> ≤ d<sub>1</sub>) ∧ (X<sub>b</sub> ≥ d<sub>2</sub>) ∧ (X<sub>c</sub> ≤ d<sub>3</sub>)</div>
<p>Each path from the root to a leaf is a <b>conjunction (AND)</b> of conditions; a class is predicted by the <b>disjunction (OR)</b> of all paths that end in a leaf of that class. These rules can be visualized as a tree:</p>
<ul><li><b>branches</b>: decisions (e.g., <code>TRUE</code>, <code>FALSE</code>)</li>
<li><b>root</b>: set of observations <em>before the first</em> decision</li>
<li><b>leaf</b>: set of observations <em>after the last</em> decision</li>
<li>follow the <b>left (TRUE)</b> or <b>right (FALSE)</b> branch depending on the decision</li>
<li>the <b>class of the corresponding leaf</b> will be assigned to the observation</li></ul>
<div class="note">Slide convention: TRUE = left, FALSE = right. Also note that root and leaf are defined as <em>sets of observations</em>, not just boxes in a picture.</div>`,
        food: `<p>One flowchart path, <b>spicy</b> → yes → <b>vegetarian</b> → yes → <em>veggie curry</em>, is an AND of answers, and two paths ending in veggie curry are joined by OR. The <b>root</b> is the pile of orders before any question, a <b>leaf</b> the pile after the last one, and new orders landing there get its dominant dish.</p>`,
        football: `<p>On a call sheet, <b>Down ≤ 2</b> → TRUE → <b>Distance &lt; 4 yards</b> → TRUE → <em>run blitz</em> (FALSE → <em>Cover-2</em>) is one path, an AND of situation checks. All snaps before any check form the <b>root</b>, the snaps reaching a bottom box form a <b>leaf</b>, and its call goes to any new snap landing there (TRUE left, FALSE right, as on the slide).</p>`,
        moto: `<p>A flowchart path, <b>engine cranks</b> → <b>spark present</b> → <b>fuel pressure &lt; 2.5 bar</b> → <em>fuel pump</em> (all TRUE, left), is an AND of answers. A second path ending in fuel pump is joined by OR; the <b>root</b> is all bikes before any test, a <b>leaf</b> one diagnosis bay after the last, and every new bike landing there gets its diagnosis.</p>`,
        keyPoints: ['A class = OR (disjunction) over all paths ending in its leaves.', 'Root = observations before the first decision; leaf = observations after the last.'],
        viz: [{ title: 'Lens visual: the tree as a flowchart of containers', caption: 'Send items through both questions (TRUE left, FALSE right); strays in a leaf are training errors.', mount: vizSceneTree }]
      },
      /* -------------------------------------------------- 4 */
      {
        id: 'terminology', title: 'A computer scientist’s version of a tree',
        tldr: "Computer-science trees grow upside down: the root holds all data, inner nodes hold tests, leaves hold predictions.",
        check: { type: 'mc', q: "What does a leaf of a classification tree predict?", options: ["The mean of the target","The majority class of its observations","The first class alphabetically","The class of the root"], answer: 1, explain: "Leaves predict the majority class (classification) or the mean (regression) of the observations they contain." },
        html: `<p>In computer science, trees grow <b>upside down</b>: the <b>root</b> is on top, the <b>leaves</b> at the bottom. The slide’s example is the Motor Trend (mtcars) tree for the number of cylinders (counts 4 / 6 / 8 cylinders):</p>
<table><tr><th>Node</th><th>Condition (TRUE → left)</th><th>Counts 4/6/8</th><th>Prediction</th></tr>
<tr><td>root</td><td>Displacement &lt; 266.90</td><td>11 / 7 / 14</td><td>8</td></tr>
<tr><td>inner</td><td>Miles per Gallon ≥ 21.45</td><td>11 / 7 / 0</td><td>4</td></tr>
<tr><td>leaf</td><td>—</td><td>0 / 0 / 14</td><td>8</td></tr>
<tr><td>leaf</td><td>—</td><td>10 / 0 / 0</td><td>4</td></tr>
<tr><td>inner</td><td>Displacement &lt; 133.00</td><td>1 / 7 / 0</td><td>6</td></tr>
<tr><td>leaf</td><td>—</td><td>1 / 0 / 0</td><td>4</td></tr>
<tr><td>leaf</td><td>—</td><td>0 / 7 / 0</td><td>6</td></tr></table>
<p>Vocabulary you must know:</p>
<ul><li><b>Root node</b>: top node, contains all n training observations (here 32 cars).</li>
<li><b>Inner (internal / decision) node</b>: a node that has a split (test) and two children.</li>
<li><b>Leaf (terminal node)</b>: no further split; carries the prediction (majority class, or mean for regression). In R print-outs marked with <code>*</code>.</li>
<li><b>Parent / child</b>: a split turns a parent t into a left child t<sub>L</sub> and a right child t<sub>R</sub>; CART trees are <b>binary</b>.</li>
<li><b>Branch / edge</b>: the TRUE/FALSE connection; a <b>path</b> root → leaf is one rule.</li>
<li><b>Depth</b> of a node: number of edges from the root (root has depth 0); <b>depth of the tree</b> = maximal leaf depth (here 3). <b>Size</b> of a tree: number of leaves (here 4) or of nodes (here 7).</li>
<li><b>Subtree</b> T<sub>t</sub>: node t together with all its descendants (what pruning cuts off).</li></ul>
<div class="note">Each box on the slide shows the majority class (“Cylinders: 8”) and the class counts “11 / 7 / 14”.</div>`,
        food: `<p>The <b>root</b> is the full delivery crate (32 items), each <b>inner node</b> a question card (“weight &gt; 200 g?”), each <b>leaf</b> a labelled bowl (“lemons”). <b>Depth</b> = questions answered to reach a bowl, and a <b>subtree</b> = one question card plus everything below it, which the chef can tear off in one go.</p>`,
        football: `<p>The <b>root</b> is every snap in the film library, <b>inner nodes</b> are situational checks, and <b>leaves</b> are call boxes (“Cover-2”). A box’s counts (10 runs / 2 passes) are the film evidence, <b>depth</b> = checks made before the call, and a <b>subtree</b> = a whole third-down package hanging off one check.</p>`,
        moto: `<p>The <b>root</b> is the queue of 32 bikes, each <b>inner node</b> a test station (“brake pads &lt; 2 mm?”), each <b>leaf</b> a garage bay with its verdict counts. <b>Depth</b> = stations passed before the bay, <b>size</b> = number of bays, and a <b>subtree</b> = one station plus everything behind it, a manual chapter you could tear out.</p>`,
        keyPoints: ['Depth of root = 0; tree depth = max leaf depth; size = #leaves (or #nodes).', 'Leaf predicts majority class (classification) or mean (regression); R marks leaves with *.', 'mtcars tree: disp < 266.9 → mpg ≥ 21.45 → disp < 133; root 11/7/14.'],
        viz: [{ title: 'Recursive partitioning, step by step (mtcars: displacement × mpg → cylinders)', caption: 'Press “Next split” to grow the slide’s tree; the sliders show stopping criteria at work.', mount: vizRecursive }]
      },
      /* -------------------------------------------------- 5 */
      {
        id: 'finding-splits', title: 'Finding the splits',
        tldr: "Trees grow greedily top-down, choosing at each node the feature/value split that makes children most homogeneous.",
        check: { type: 'tf', q: "In greedy tree growing, a split chosen at one node is never revised later.", answer: true, explain: "Each split is the best one right now and is never revised, so the result is not necessarily globally optimal (e.g. XOR)." },
        html: `<ul><li><b>Greedy top-down</b> approach (from root to leaves) — each split is chosen as the best one <em>right now</em>, never revised later.</li>
<li>Decisions are generated <b>per node</b>: select the <b>“best” combination of feature and feature value</b> per split.</li>
<li>“Best” split: observations of the current node are split into two distinct groups — <b>heterogeneous between</b> groups, <b>homogeneous within</b> groups.</li>
<li>The <b>quality of a split, and the type of the tree, depend on the impurity criterion</b>.</li></ul>
<div class="note">Greedy ≠ globally optimal: a split that looks poor now might enable excellent splits later (classic example: XOR patterns). Finding the globally optimal tree is computationally infeasible, which is why greedy search is used.</div>`,
        food: `<p>Sorting a mixed crate, the chef asks the <b>single question that leaves the most un-mixed bowls</b> right now (greedy). Fruit should be alike within a bowl and bowls different from each other (homogeneous within, heterogeneous between), and she never rethinks an earlier question.</p>`,
        football: `<p>The DC takes the single situational check that best separates runs from passes right now (greedy), then repeats inside each group. Ideal groups are almost all runs vs almost all passes: homogeneous within, different between.</p>`,
        moto: `<p>The mechanic picks the single measurement and cut-off (tread &lt; 1.6 mm, pads &lt; 2 mm …) that splits a mixed row of bikes into the two least-mixed rows <b>right now</b> (greedy). He never reorders earlier stations, even if another first test would have allowed a cleverer flowchart.</p>`,
        keyPoints: ['Greedy = best split right now, never revised → not globally optimal (e.g. XOR).', 'Good split: homogeneous within groups, heterogeneous between groups.', 'The impurity criterion decides split quality and the tree type.'],
        viz: [{ title: 'Split finder: drag the split line', caption: 'Drag the threshold and watch Δi recompute; “Find best split” runs CART’s exhaustive search.', mount: vizSplitFinder }]
      },
      /* -------------------------------------------------- 6 */
      {
        id: 'math-foundations', title: 'Mathematical foundations for split criteria',
        tldr: "Split criteria are built on class proportions p̂ₜ(Cₖ) within a node, which always sum to 1.",
        check: { type: 'mc', q: "The mtcars root has 11/7/14 cars with 4/6/8 cylinders. What is p̂(8 cyl)?", options: ["14/18 ≈ 0.78","11/32 ≈ 0.34","1/3","14/32 ≈ 0.44"], answer: 3, explain: "p̂ₜ(Cₖ) = count of class Cₖ in the node divided by |t| = 14/32." },
        html: `<p>Most criteria rely on the <b>proportion</b> (relative frequency) of observations of class C<sub>k</sub> in the current node t:</p>
<div class="formula" data-label="Proportion of class Cₖ in node t" data-tex="\\hat{p}_t(C_k) = \\frac{1}{|t|} \\sum_{x_i \\in t} \\mathbb{1}(y_i = C_k), \\qquad C_k = C_1, \\dots, C_G">p̂<sub>t</sub>(C<sub>k</sub>) = (1/|t|) · Σ<sub>x<sub>i</sub> ∈ t</sub> 𝟙(y<sub>i</sub> = C<sub>k</sub>), &nbsp; C<sub>k</sub> = C<sub>1</sub>, …, C<sub>G</sub></div>
<p>Here 𝟙 is the <b>indicator function</b>: 𝟙(condition) = 1 if the condition is true, 0 if it is false. |t| is the number of observations in node t.</p>
<p>Example: root of mtcars with 11/7/14 cars → p̂(4 cyl) = 11/32 ≈ 0.34, p̂(6) = 7/32 ≈ 0.22, p̂(8) = 14/32 ≈ 0.44. The proportions always sum to 1.</p>`,
        food: `<p>p̂<sub>t</sub>(apple) is the fraction of apples in this bowl: score each fruit 1 if apple, 0 otherwise (the indicator), add up and divide by the bowl’s size |t|. A bowl of 6 apples and 2 pears gives p̂(apple) = 6/8 = 0.75 and p̂(pear) = 0.25, and every impurity score takes these shares as its ingredients.</p>`,
        football: `<p>p̂<sub>t</sub>(pass) is the share of passes in this film group: tally 1 per pass, 0 per run (the indicator), and divide by the number of snaps |t|. 20 third-down snaps with 15 passes give p̂(pass) = 0.75 and p̂(run) = 0.25, and Gini and entropy need only this tendency sheet.</p>`,
        moto: `<p>p̂<sub>t</sub>(failed) is the share of failed bikes in bay t: tick 1 per failed bike, 0 per passed one (the indicator), add up and divide by the bay’s size |t|. A bay of 12 bikes with 3 failed gives p̂(failed) = 3/12 = 0.25 and p̂(passed) = 0.75; the shares always sum to 1.</p>`,
        keyPoints: ['p̂ₜ(Cₖ) = (1/|t|) Σ_{xᵢ∈t} 𝟙(yᵢ = Cₖ); |t| = #observations in t.', 'Indicator 𝟙(cond) = 1 if true, 0 if false.', 'mtcars root: p̂(4 / 6 / 8 cyl) = 0.34 / 0.22 / 0.44.']
      },
      /* -------------------------------------------------- 7 */
      {
        id: 'tree-types', title: 'Common types of decision trees',
        tldr: "Tree types differ by impurity criterion: CART uses Gini, C4.5 uses entropy, CHAID uses the χ²-test.",
        check: { type: 'mc', q: "Which impurity criterion does CART (rpart) use?", options: ["Entropy","χ²-test","Gini impurity","Misclassification rate"], answer: 2, explain: "CART uses Gini, C4.5 entropy/information gain, CHAID the χ²-test." },
        html: `<ul><li><b>CART</b> (classification and regression tree) uses <b>Gini impurity</b>:
<div class="formula" data-label="Gini impurity (CART)" data-tex="i(t) := \\sum_{k=1}^{G} \\hat{p}_t(C_k)\\,\\bigl(1 - \\hat{p}_t(C_k)\\bigr) = 1 - \\sum_{k=1}^{G} \\hat{p}_t^{\\,2}(C_k)">i(t) := Σ<sub>k=1</sub><sup>G</sup> p̂<sub>t</sub>(C<sub>k</sub>) · (1 − p̂<sub>t</sub>(C<sub>k</sub>)) = 1 − Σ<sub>k=1</sub><sup>G</sup> p̂<sub>t</sub><sup>2</sup>(C<sub>k</sub>)</div></li>
<li><b>C4.5</b> trees use <b>entropy</b> (or information index / information gain):
<div class="formula" data-label="Entropy impurity (C4.5)" data-tex="i(t) := -\\sum_{k=1}^{G} \\hat{p}_t(C_k)\\,\\log_2\\bigl(\\hat{p}_t(C_k)\\bigr)">i(t) := − Σ<sub>k=1</sub><sup>G</sup> p̂<sub>t</sub>(C<sub>k</sub>) · log<sub>2</sub>(p̂<sub>t</sub>(C<sub>k</sub>))</div></li>
<li>Useful R packages for creating decision trees: <b><code>rpart</code></b> (Therneau &amp; Atkinson; Recursive PARTitioning, implements CART) and <b><code>party</code></b> (Hothorn, Hornik &amp; Zeileis 2006: unbiased recursive partitioning, conditional inference trees). The tutorial also uses the <code>tree</code> package.</li>
<li>Other famous alternative: <b>CHAID</b> (CHI-squared Automatic Interaction Detection), which uses the <b>χ²-test</b>.</li></ul>
<div class="note">Why do both Gini forms agree? Σ p(1−p) = Σ p − Σ p² = 1 − Σ p², because Σ p = 1. In mlr3, <code>lrn("classif.rpart")</code> / <code>lrn("regr.rpart")</code> wrap <code>rpart</code>.</div>`,
        food: `<p>Cooking schools judge “how mixed is this bowl?” differently, each with its own score. CART uses <b>Gini</b> (chance two random picks are different fruits), C4.5 <b>entropy</b> (average yes/no questions to name a random fruit), and CHAID a <b>χ²-test</b> (does a question truly separate fruits, or only by chance).</p>`,
        football: `<p>Three scouting departments grade how mixed a group of plays is, each with its own score. CART uses <b>Gini</b> (probability two random snaps are different play types), C4.5 <b>entropy</b> (how unpredictable the next call is), and CHAID a <b>χ²-test</b> (is a split real or noise in a small film sample).</p>`,
        moto: `<p>Three inspection authorities grade how mixed a row of bikes is, each with its own gauge. CART uses <b>Gini</b> (chance two random bikes got different verdicts; <code>rpart</code> is its software), C4.5 <b>entropy</b> (average yes/no questions to guess a verdict), and CHAID a <b>χ²-test</b> (does a station really separate passed from failed, or was it luck).</p>`,
        keyPoints: ['Gini: Σ p(1−p) = 1 − Σ p², because Σ p = 1.', 'R packages: rpart (CART) and party (conditional inference); tutorial also uses tree.', 'mlr3: lrn("classif.rpart") / lrn("regr.rpart") wrap rpart.']
      },
      /* -------------------------------------------------- 8 */
      {
        id: 'constructing', title: 'Constructing a tree (recursive partitioning)',
        tldr: "At each node try every feature and split position, pick the largest impurity decrease Δi, then recurse into each child.",
        check: { type: 'mc', q: "Δi(s,t) = i(t) − |t_L|/|t|·i(t_L) − |t_R|/|t|·i(t_R). Which split is chosen?", options: ["The one with the largest Δi","The one with the smallest Δi","The first feature tested","The one with the most equal child sizes"], answer: 0, explain: "The feature/split combination with the biggest impurity decrease wins." },
        html: `<p>Begin with the entire (training) data in the root node and sequentially perform the following steps for each node t:</p>
<ol><li>For each of the p features …
<ol type="i"><li>test each realization of the actual feature as a possible split position s, resulting in two groups (per split): t<sub>L</sub> (observations in the left child node) and t<sub>R</sub> (observations in the right child node).</li>
<li>calculate the <b>decrease of the impurity</b> for each possible split:
<div class="formula" data-label="Impurity decrease of split s in node t" data-tex="\\Delta i(s,t) = \\underbrace{i(t)}_{\\text{current node}} - \\underbrace{\\frac{|t_L|}{|t|}\\, i(t_L)}_{\\text{weighted left}} - \\underbrace{\\frac{|t_R|}{|t|}\\, i(t_R)}_{\\text{weighted right}}">Δi(s, t) = i(t) − (|t<sub>L</sub>| / |t|) · i(t<sub>L</sub>) − (|t<sub>R</sub>| / |t|) · i(t<sub>R</sub>)<br><small>current node − weighted left subtree − weighted right subtree</small></div>
<div class="formula" data-label="Weighted child impurity — Δi is “parent minus this”" data-tex="i_{\\text{children}}(s,t) = \\frac{|t_L|}{|t|}\\, i(t_L) + \\frac{|t_R|}{|t|}\\, i(t_R), \\qquad \\Delta i(s,t) = i(t) - i_{\\text{children}}(s,t)">weighted child impurity = |t<sub>L</sub>|/|t| · i(t<sub>L</sub>) + |t<sub>R</sub>|/|t| · i(t<sub>R</sub>); Δi = i(t) − weighted child impurity</div></li>
<li>choose the <b>combination of feature and split position</b> that results in the <b>biggest decrease</b> of impurity.</li></ol></li>
<li><b>Repeat</b> the previous steps <b>recursively</b> for each child node. → Generate a <b>huge tree with a lot of leaves</b>, which are either pure or consist of just a few observations.</li>
<li>Each leaf receives the class that <b>minimizes the expected misclassification costs</b>, i.e., usually the <b>majority class</b> within that node.</li></ol>
<p><b>Candidate split positions</b> for a numeric feature: in practice the midpoints between neighbouring sorted unique values (Tutorial Ex. 1: <code>u_s[i+1] − (u_s[i+1] − u_s[i]) / 2</code>). A feature with m distinct values gives m − 1 candidates; any threshold between two neighbours produces the same partition.</p>
<div class="note">The weights |t<sub>L</sub>|/|t| and |t<sub>R</sub>|/|t| matter: a tiny pure child should not count as much as a big pure child. Δi ≥ 0 always holds for concave criteria such as Gini and entropy.</div>`,
        food: `<p>The chef tries every cut on every property (“weight &lt; 150 g?”) and scores how much less mixed the bowls get, <b>weighted by how much fruit lands in each</b>. She keeps the best cut, repeats on each new bowl, and labels each final bowl with its most common fruit (majority class = fewest wrong servings).</p>`,
        football: `<p>The DC tries every situational check (every “distance &lt; d yards”, every down) and scores how much cleaner the run/pass groups become, <b>weighting each group by its snaps</b>. He keeps the best check, repeats inside each group until groups are pure or tiny, and gives each final box the play run most often there (fewest expected busts).</p>`,
        moto: `<p>The mechanic tries every cut-off on every measurement and scores how much less mixed the two rows get, <b>weighting each row by its number of bikes</b>. A pure row of 2 counts less than a pure row of 20; he keeps the best station, repeats until bays are pure or tiny, and each bay gets its majority verdict.</p>`,
        keyPoints: ['Children weighted by size (|t_L|/|t|, |t_R|/|t|): tiny pure children count less.', 'Leaf label minimises expected misclassification cost: usually the majority class.', 'Candidates: midpoints between sorted unique values (m values → m−1 splits).'],
        viz: [{ title: 'Impurity decrease for every candidate threshold (mtcars root, Gini)', caption: 'Each bar is Δi for one candidate midpoint at the mtcars root; disp < 266.9 wins.', mount: vizDeltaBars }]
      },
      /* -------------------------------------------------- 9 */
      {
        id: 'stopping', title: 'Stopping criteria',
        tldr: "Stop splitting when a node is pure, too small, too deep, or the impurity gain or significance is too low.",
        check: { type: 'mc', q: "In rpart, what does minbucket control?", code: "rpart.control()[c(\"minsplit\", \"minbucket\", \"cp\", \"maxdepth\")]", output: "$minsplit\n[1] 20\n\n$minbucket\n[1] 7\n\n$cp\n[1] 0.01\n\n$maxdepth\n[1] 30", options: ["Minimum observations needed to attempt a split","Maximum tree depth","Minimum impurity decrease","Minimum observations in any leaf"], answer: 3, explain: "minbucket is the minimal leaf size (default round(minsplit/3) = 7); minsplit is the size needed to try a split." },
        html: `<p>Several stopping criteria are possible:</p>
<ul><li>a <b>pure node</b> (all observations belong to the same class) can not be split anymore</li>
<li>the tree reaches a predefined <b>maximum tree depth</b> threshold</li>
<li>the <b>size of a node</b> is less than a predefined threshold</li>
<li>the <b>decrease of impurity of the best split</b> is less than a threshold</li>
<li><b>hypothesis testing</b> (χ²-test) — split only if it is statistically significant (CHAID, conditional inference trees)</li></ul>
<p>In <code>rpart</code> (and thus <code>lrn("classif.rpart")</code> / <code>lrn("regr.rpart")</code>), these are hyperparameters of <code>rpart.control()</code>:</p>
<table><tr><th>Parameter</th><th>Meaning</th><th>rpart default</th></tr>
<tr><td><code>minsplit</code></td><td>minimum #observations a node must have for a split to be <em>attempted</em></td><td>20</td></tr>
<tr><td><code>minbucket</code></td><td>minimum #observations in any <em>leaf</em> (child)</td><td>round(minsplit/3) = 7</td></tr>
<tr><td><code>maxdepth</code></td><td>maximum depth of any node (root = depth 0)</td><td>30</td></tr>
<tr><td><code>cp</code></td><td>complexity parameter: a split must improve the overall fit by at least a factor cp, else it is not attempted</td><td>0.01</td></tr></table>
<p>The <code>tree</code> package (Tutorial Ex. 2) has different defaults (<code>mincut</code> = 5, <code>minsize</code> = 10, <code>mindev</code> = 0.01) — that is why <code>tree()</code> and <code>rpart</code> grow <b>different trees on the same mtcars data</b> (see Motor Trend section).</p>`,
        food: `<p>The chef stops splitting a bowl when it holds one kind of fruit (pure), the chart is <code>maxdepth</code> questions deep, or the bowl has fewer than <code>minsplit</code> fruits. She also stops if a split would leave a bowl with fewer than <code>minbucket</code> fruits or barely un-mixes anything (cp).</p>`,
        football: `<p>The DC stops adding checks when the group is all runs (pure), the sheet has <code>maxdepth</code> checks, or fewer than <code>minsplit</code> snaps remain (four snaps is not a tendency). He also stops if a check would leave a box with fewer than <code>minbucket</code> snaps or barely improves the hit rate (cp).</p>`,
        moto: `<p>The mechanic stops adding stations when every bike in a bay has the same verdict (pure), the manual is <code>maxdepth</code> stations deep, or the bay holds fewer than <code>minsplit</code> bikes. He also stops if a test would leave a bay with fewer than <code>minbucket</code> bikes, barely helps (cp), or a χ²-test says the difference could be chance.</p>`,
        keyPoints: ['rpart defaults: minsplit = 20, minbucket = round(minsplit/3) = 7, maxdepth = 30, cp = 0.01.', 'minsplit = size needed to try a split; minbucket = minimal leaf size.', 'tree package defaults differ (mincut 5, minsize 10) → different trees.'],
        code: [{ caption: 'Stopping criteria as rpart / mlr3 hyperparameters', src: 'library(rpart)\nfit = rpart(mpg ~ ., data = mtcars,\n            control = rpart.control(minsplit = 20, minbucket = 7, maxdepth = 30, cp = 0.01))\n\n# same via mlr3\nlibrary(mlr3)\nlearner = lrn("regr.rpart", minsplit = 10, maxdepth = 3, cp = 0.01)\nlearner$param_set   # lists all rpart hyperparameters' }]
      },
      /* -------------------------------------------------- 10 */
      {
        id: 'impurity-intuition', title: 'Impurity: intuition',
        tldr: "Impurity measures how mixed a node is; a good split yields purer children than the parent.",
        check: { type: 'mc', q: "8 objects (4 bananas, 4 not). Which split is better?", options: ["size = small? giving children T,T,F,F and T,T,F,F","color = yellow? giving children T,T,T,T and F,F,F,F","Both are equally good","Neither reduces impurity"], answer: 1, explain: "color = yellow? gives pure children; size = small? leaves both children as mixed as the parent (Δi = 0)." },
        html: `<p>Assume a <b>binary classification</b> problem: an observation is classified into <b>banana (T)</b> or not (F). Consider two simple decision trees on 8 objects (4 T, 4 F):</p>
<table><tr><th>Tree</th><th>left child</th><th>right child</th></tr>
<tr><td><code>color = yellow?</code></td><td>T, T, T, T</td><td>F, F, F, F</td></tr>
<tr><td><code>size = small?</code></td><td>T, T, F, F</td><td>T, T, F, F</td></tr></table>
<p><b>Which of the two trees is better?</b> Clearly <code>color = yellow?</code>: both children are <b>pure</b> (impurity 0), whereas <code>size = small?</code> leaves both children exactly as mixed as the parent (Gini 0.5 each) — it gains nothing (Δi = 0.5 − ½·0.5 − ½·0.5 = 0). Impurity measures formalize “how mixed is a node?”.</p>`,
        food: `<p>“Is it yellow?” puts all bananas in one bowl and all others in another: two perfectly <b>un-mixed</b> bowls. “Is it small?” gives two bowls that are each half bananas, just as mixed as the original crate, so impurity = <b>how mixed the bowl is</b>.</p>`,
        football: `<p>On 8 snaps (4 runs, 4 passes), “Is it 3rd-and-long?” sends all 4 passes one way and all 4 runs the other: a perfect tendency. “Is the ball on the left hash?” gives 2 runs + 2 passes on each side, so the DC learns nothing; impurity = <b>how mixed a group of plays is</b>.</p>`,
        moto: `<p>In a row of 8 bikes (4 passed, 4 failed), “Tread &lt; 1.6 mm?” sends all 4 failed bikes left and all 4 passed right: two <b>un-mixed</b> rows. “Is it painted red?” puts 2 passed + 2 failed on each side, as mixed as before (Δi = 0); impurity = <b>how mixed a row of bikes is</b>.</p>`,
        keyPoints: ['Banana example: color = yellow? → pure children; size = small? → Δi = 0.', '“size = small?” children keep Gini 0.5, exactly as mixed as the parent.'],
        viz: [{ title: 'Lens visual: one split sorts the row into two containers', caption: 'Drag the cut-off to find the purest containers; red bars show each container’s Gini (full = 0.5).', mount: vizSceneSplit }]
      },
      /* -------------------------------------------------- 11 */
      {
        id: 'impurity-formal', title: 'Impurity: formal perspective',
        tldr: "An impurity measure is 0 for a pure node and maximal when all classes are equally likely (Gini, entropy, misclassification).",
        check: { type: 'mc', q: "What is the maximum Gini impurity for G = 2 classes?", options: ["0.5","0.25","1","0.75"], answer: 0, explain: "Gini max = 1 − 1/G = 0.5 for two equally likely classes. Entropy would reach 1." },
        html: `<p>An impurity measure of a node should fulfill two requirements:</p>
<ul><li><b>maximal</b> ⇔ node contains observations from all classes (with <b>equal probability</b>)</li>
<li><b>minimal</b> ⇔ all observations in a node belong to <b>one class</b></li></ul>
<p>Examples for G classes:</p>
<div class="formula" data-label="Gini impurity" data-tex="i(t) := 1 - \\sum_{k=1}^{G} \\hat{p}_t^{\\,2}(C_k)">Gini impurity: &nbsp; i(t) := 1 − Σ<sub>k=1</sub><sup>G</sup> p̂<sub>t</sub><sup>2</sup>(C<sub>k</sub>)</div>
<div class="formula" data-label="Entropy impurity" data-tex="i(t) := -\\sum_{k=1}^{G} \\hat{p}_t(C_k)\\,\\log_2\\bigl(\\hat{p}_t(C_k)\\bigr)">entropy impurity: &nbsp; i(t) := − Σ<sub>k=1</sub><sup>G</sup> p̂<sub>t</sub>(C<sub>k</sub>) · log<sub>2</sub>(p̂<sub>t</sub>(C<sub>k</sub>))</div>
<div class="formula" data-label="Misclassification impurity" data-tex="i(t) = 1 - \\max_{k=1,\\dots,G} P(C_k)">misclassification impurity: &nbsp; i(t) = 1 − max<sub>k=1,…,G</sub> P(C<sub>k</sub>)</div>
<p>Ranges: minimum 0 for all three (pure node; use 0·log₂0 := 0). Maximum for G equal classes: Gini 1 − 1/G (0.5 for G = 2), entropy log₂G (1 for G = 2), misclassification 1 − 1/G (0.5 for G = 2).</p>
<p><b>Regression trees</b> (not on this slide, but used in Tutorial 03&amp;04 and by <code>regr.rpart</code>): the node impurity is the <b>squared error around the node mean</b>, i.e. variance / sum of squared residuals:</p>
<div class="formula" data-label="Regression trees: node mean, node impurity (MSE) and split SSR" data-tex="\\begin{aligned} \\hat{y}_t &= \\frac{1}{|t|} \\sum_{x_i \\in t} y_i, \\qquad i(t) = \\frac{1}{|t|} \\sum_{x_i \\in t} (y_i - \\hat{y}_t)^2 \\\\ \\mathrm{SSR} &= \\sum_{i:\\,x_i \\in R_1} (y_i - \\hat{y}_{R_1})^2 + \\sum_{i:\\,x_i \\in R_2} (y_i - \\hat{y}_{R_2})^2 \\;\\to\\; \\min \\end{aligned}">ŷ<sub>t</sub> = (1/|t|) Σ<sub>x<sub>i</sub>∈t</sub> y<sub>i</sub>, &nbsp;&nbsp; i(t) = (1/|t|) Σ<sub>x<sub>i</sub>∈t</sub> (y<sub>i</sub> − ŷ<sub>t</sub>)² &nbsp;(MSE / variance)<br>
split quality: SSR = Σ<sub>i: x<sub>i</sub>∈R<sub>1</sub></sub>(y<sub>i</sub> − ŷ<sub>R1</sub>)² + Σ<sub>i: x<sub>i</sub>∈R<sub>2</sub></sub>(y<sub>i</sub> − ŷ<sub>R2</sub>)² → minimize</div>
<p>Minimizing the SSR of the children is the same as maximizing Δi with the variance impurity (weights |t<sub>L</sub>|/|t| turn variances into sums of squares). The leaf predicts the <b>mean</b> of its observations. In R print-outs the “deviance” column is exactly this SSR of the node.</p>`,
        food: `<p>A “mixedness score” must be <b>highest for a perfect fruit salad</b> (all types equal) and <b>zero for a one-fruit bowl</b>. Gini = chance two random fruits differ, entropy = average yes/no questions to identify a fruit, misclassification = share served wrong if the bowl is labelled with its majority fruit, and for regression (a soup’s saltiness) it is the spread around the bowl’s average.</p>`,
        football: `<p>A “tendency score” must be <b>maximal at 50/50 run/pass</b> and <b>zero when the group is all one play type</b>. Gini = chance two random snaps differ, entropy = average yes/no guesses the DC needs, misclassification = share of snaps missed by always calling the majority, and for regression (yards gained) it is the spread of yards around the group’s average.</p>`,
        moto: `<p>The “mixedness gauge” must read <b>maximal when passed and failed are equally common</b> and <b>zero when all verdicts agree</b>. Gini = chance two random bikes disagree, entropy = average yes/no questions to guess a verdict, misclassification = share wrong if the row is stamped with its majority verdict, and for regression (<b>lap time</b>) it is the spread around the row’s average lap, the SSR.</p>`,
        keyPoints: ['Gini 1 − Σp²; entropy −Σp log₂p; misclassification 1 − max p.', 'Max (G = 2): Gini 0.5, entropy 1, misclassification 0.5; generally Gini 1 − 1/G.', 'Regression: impurity = variance/SSR around node mean; leaf predicts the mean.']
      },
      /* -------------------------------------------------- 12 */
      {
        id: 'impurity-visual', title: 'Visual comparison for binary classification',
        tldr: "For two classes all impurities peak at p = 0.5; misclassification is less sensitive, so Gini/entropy are preferred for growing.",
        check: { type: 'tf', q: "Misclassification impurity is preferred over Gini for growing trees because it reacts more sensitively to purer children.", answer: false, explain: "It is piecewise linear and less sensitive (often Δi = 0 even when children get purer), so Gini or entropy are preferred." },
        html: `<p>For two classes with proportion p of class 1 in node t:</p>
<div class="formula" data-label="Two classes, p = share of class 1 in node t" data-tex="\\begin{aligned} \\mathrm{Gini}(p) &= 1 - p^2 - (1-p)^2 = 2p(1-p) \\\\ \\mathrm{Entropy}(p) &= -p\\log_2 p - (1-p)\\log_2(1-p) \\\\ \\mathrm{Misclass}(p) &= 1 - \\max(p,\\,1-p) = \\min(p,\\,1-p) \\end{aligned}">Gini(p) = 1 − p² − (1−p)² = 2p(1 − p) &nbsp;&nbsp; Entropy(p) = −p log₂p − (1−p) log₂(1−p) &nbsp;&nbsp; Misclass(p) = 1 − max(p, 1−p) = min(p, 1−p)</div>
<ul><li>All three are <b>0 at p = 0 and p = 1</b> (pure) and <b>maximal at p = 0.5</b> and symmetric around it.</li>
<li>Entropy is the highest curve (max 1), Gini and misclassification both peak at 0.5.</li>
<li>Gini and entropy are <b>strictly concave</b> (smoothly curved); misclassification is <b>piecewise linear</b> (a tent).</li>
<li>Therefore misclassification is <b>less sensitive</b> to changes in node probabilities: many splits get the same score (often Δi = 0 even though children became purer) → Gini/entropy are preferred for growing the tree.</li></ul>`,
        food: `<p>Every mixedness score is 0 for a pure bowl and peaks at half-half, but misclassification, min(p, 1−p), is a straight tent. Splitting 80 apples / 20 pears into (40 / 0) and (40 / 20) leaves its weighted score at 0.2 (Δi = 0) although one bowl is now pure, while curved Gini and entropy reward that split and so grow better flowcharts.</p>`,
        football: `<p>Every tendency score is 0 for a 100% predictable group and highest at 50/50, but misclassification, min(p, 1−p), is a straight tent. Splitting an 80/20 pass-heavy group into (40/0) and (40/20) leaves its weighted score at 0.2 (Δi = 0) although one group is now pure, while curved Gini and entropy reward that split.</p>`,
        moto: `<p>All three gauges read 0 for a pure row and peak at p = 0.5, but misclassification, min(p, 1−p), is a straight tent. Splitting 80 failed / 20 passed into (40 / 0) and (40 / 20) leaves its weighted reading at 0.2 (Δi = 0) while strictly concave Gini and entropy reward it; where it breaks, a gauge reads one row whereas Δi compares a parent with its two weighted children.</p>`,
        keyPoints: ['Binary Gini = 2p(1−p), max 0.5; entropy max 1 (highest curve).', 'Misclassification = min(p, 1−p): piecewise linear, often Δi = 0 despite purer children.', 'Gini and entropy are strictly concave (smoothly curved).'],
        viz: [{ title: 'Impurity curves: Gini vs entropy vs misclassification', caption: 'Move p: all three curves peak at 0.5, but misclassification is a straight “tent”.', mount: vizCurves }]
      },
      /* -------------------------------------------------- 13 */
      {
        id: 'gini-example', title: 'Worked example: constructing a split based on Gini impurity',
        tldr: "Compute root Gini, then each split's weighted child Gini; the split with the largest decrease becomes the root split.",
        check: { type: 'mc', q: "Root: 3 fruits, 2 non-fruits. What is its Gini impurity?", options: ["0.24","0.4","0.48","0.5"], answer: 2, explain: "1 − (3/5)² − (2/5)² = 1 − 0.36 − 0.16 = 0.48." },
        html: `<p>Predict whether an object is a <b>fruit</b> (or not) based on the features <b>color</b> and <b>size</b>:</p>
<table><tr><th>color</th><th>size</th><th>fruit</th></tr><tr><td>green</td><td>small</td><td>false</td></tr><tr><td>red</td><td>large</td><td>true</td></tr><tr><td>green</td><td>large</td><td>true</td></tr><tr><td>red</td><td>large</td><td>true</td></tr><tr><td>red</td><td>small</td><td>false</td></tr></table>
<p><b>Step 1 — impurity of the root node</b> (3 true, 2 false):</p>
<div class="formula" data-label="Step 1: Gini of the root (3 fruits, 2 non-fruits)" data-tex="i(\\text{root}) = 1 - \\Bigl(\\bigl(\\tfrac{3}{5}\\bigr)^2 + \\bigl(\\tfrac{2}{5}\\bigr)^2\\Bigr) = 1 - (0.36 + 0.16) = 0.48">i(root) = 1 − ( (3/5)² + (2/5)² ) = 1 − (0.36 + 0.16) = 0.48</div>
<p><b>Step 2 — identify the best split option:</b> Δi(color = green, root) = ? and Δi(size = small, root) = ?</p>
<p><b>color = green?</b> → left (green): T, F; right (red): T, T, F</p>
<div class="formula" data-label="Split color = green?" data-tex="\\begin{aligned} i(\\text{root}_l) &= 1 - 0.25 - 0.25 = 0.5 \\\\ i(\\text{root}_r) &= 1 - \\bigl(\\tfrac{2}{3}\\bigr)^2 - \\bigl(\\tfrac{1}{3}\\bigr)^2 = \\tfrac{4}{9} \\approx 0.44 \\\\ \\Delta i(\\text{color = green}, \\text{root}) &= 0.48 - \\tfrac{2}{5}\\cdot i(\\text{root}_l) - \\tfrac{3}{5}\\cdot i(\\text{root}_r) = 0.48 - 0.2 - \\tfrac{4}{15} \\approx \\mathbf{0.013} \\end{aligned}">i(root<sub>l</sub>) = 1 − 0.25 − 0.25 = 0.5<br>i(root<sub>r</sub>) = 1 − (2/3)² − (1/3)² = 4/9 ≈ 0.44<br>Δi(color = green, root) = 0.48 − 2/5 · i(root<sub>l</sub>) − 3/5 · i(root<sub>r</sub>) = 0.48 − 0.2 − 4/15 ≈ <b>0.013</b></div>
<p><b>size = small?</b> → the two small objects are both non-fruits, the three large ones are all fruits: both children are pure.</p>
<div class="formula" data-label="Split size = small? (both children pure)" data-tex="\\begin{aligned} i(\\text{root}_l) &= 1 - 1 - 0 = 0, \\qquad i(\\text{root}_r) = 1 - 0 - 1 = 0 \\\\ \\Delta i(\\text{size = small}, \\text{root}) &= 0.48 - \\tfrac{3}{5}\\cdot i(\\text{root}_l) - \\tfrac{2}{5}\\cdot i(\\text{root}_r) = \\mathbf{0.48} \\end{aligned}">i(root<sub>l</sub>) = 1 − 1 − 0 = 0 &nbsp;&nbsp; i(root<sub>r</sub>) = 1 − 0 − 1 = 0<br>Δi(size = small, root) = 0.48 − 3/5 · i(root<sub>l</sub>) − 2/5 · i(root<sub>r</sub>) = <b>0.48</b></div>
<p>⇒ <b>choose the 2nd split (size = small) as root node</b>, as it has the largest decrease of impurity (it even removes all impurity).</p>
<p><b>Why do we not check Δi(color = red, root)?</b> Because color is binary here: “color = red?” produces exactly the same two groups as “color = green?”, only with left and right swapped — Δi is identical (≈ 0.013). For a binary split, testing one level is enough.</p>
<div class="note">Slide detail: the slide’s size-tree drawing shows the children as “T,T,T” | “F,F” with weights 3/5 and 2/5 (i.e. listed as fruit | non-fruit). From the table, the <em>small</em> objects are the two non-fruits. Since both children are pure, the weighting order does not change the result: Δi = 0.48 either way.</div>
<div class="note">Rounding: exact arithmetic gives 0.48 − 0.2 − 4/15 = 1/75 ≈ 0.013; the slide’s 0.0134 comes from rounding i(root<sub>r</sub>) = 4/9 to four decimals before subtracting. Both are fine.</div>`,
        food: `<p>Of five items (3 fruit, 2 not), “Is it small?” gives one all-non-fruit bowl and one all-fruit bowl (Δi = 0.48, all mess removed), so it tops the flowchart. “Is it green?” leaves one bowl half fruit and one ⅔ fruit (Δi ≈ 0.013), and “Is it red?” would only swap its bowls.</p>`,
        football: `<p>Of five snaps (3 passes, 2 runs, root Gini 0.48), check B, “Is it short yardage?”, separates runs from passes perfectly (Δi = 0.48) and tops the call sheet. Check A, “Is the TE lined up tight?”, leaves mixed groups (Δi ≈ 0.013), and asking “Is the TE <em>not</em> tight?” would just mirror it: same groups, same score.</p>`,
        moto: `<p>Of five bikes (3 passed, 2 failed), test B, “Is the tread worn?”, puts the 2 failed and the 3 passed in separate pure bays (Δi = 0.48) and tops the flowchart. Test A, “Is the paint green?”, leaves both rows mixed (½ and ⅔ passed, Δi ≈ 0.013), and “Is the paint red?” would only swap its rows.</p>`,
        keyPoints: ['i(root) = 1 − (3/5)² − (2/5)² = 0.48.', 'color = green: Δi ≈ 0.013; size = small: pure children, Δi = 0.48 → chosen.', 'color = red mirrors color = green → same Δi, no need to check.'],
        viz: [{ title: 'Impurity calculator with worked formula', caption: 'Set child class counts and follow the worked formula; presets reproduce the slide examples.', mount: vizCalc }]
      },
      /* -------------------------------------------------- 14 */
      {
        id: 'regression-split', title: 'Tutorial Ex. 1: implementing the first split of a regression tree',
        tldr: "A regression tree picks the split minimising the summed squared residuals of the two regions around their means.",
        check: { type: 'mc', q: "For a regression split, what does each region predict and what is minimised?", options: ["Its median; the MAE","Its mean; the total SSR of both regions","Its majority class; Gini","Its mean; the number of observations"], answer: 1, explain: "Each region predicts its mean, and the split minimises SSR summed over both regions." },
        html: `<p>Tutorial 03&amp;04, Exercise 1 implements the first split for the <b>mtcars</b> data with target <b>mpg</b> (a regression tree):</p>
<ol type="a"><li>Explore with <code>ggplot2</code>: plotting <code>wt</code> vs <code>hp</code> with point size/colour = <code>mpg</code> shows that <b>lighter, less powerful cars have higher mpg</b> (lower fuel consumption).</li>
<li>Split into feature matrix <code>X</code> (all columns but mpg) and target <code>y</code>; write <code>partition(X, s_var, s_val)</code> returning two logical vectors: R1 = <code>X[[s_var]] &lt; s_val</code>, R2 = <code>X[[s_var]] &gt;= s_val</code>.</li>
<li><code>loss_part(y, idx)</code>: total <b>sum of squared residuals</b> SSR = Σ<sub>i:x<sub>i</sub>∈R1</sub>(y<sub>i</sub> − ŷ<sub>R1</sub>)² + Σ<sub>i:x<sub>i</sub>∈R2</sub>(y<sub>i</sub> − ŷ<sub>R2</sub>)², ŷ = mean of the region.</li>
<li><code>all_splits(X)</code>: for every feature, the midpoints between consecutive sorted unique values.</li>
<li><code>all_losses(X, y, splits)</code>: SSR for every candidate split.</li>
<li><code>get_var_split(splits, losses)</code>: variable and value with the minimal SSR.</li>
<li><code>get_first_split(X, y)</code> puts it together → result: <b><code>"wt"</code>, 2.26</b>.</li></ol>
<div class="formula" data-label="Sum of squared residuals of a split (loss_part)" data-tex="\\mathrm{SSR}(s) = \\sum_{i:\\,x_i \\in R_1} (y_i - \\hat{y}_{R_1})^2 + \\sum_{i:\\,x_i \\in R_2} (y_i - \\hat{y}_{R_2})^2, \\qquad \\hat{y}_{R_m} = \\operatorname{mean}\\{y_i : x_i \\in R_m\\}">SSR = Σ<sub>i∈R1</sub>(y<sub>i</sub> − ŷ<sub>R1</sub>)² + Σ<sub>i∈R2</sub>(y<sub>i</sub> − ŷ<sub>R2</sub>)², ŷ = region mean</div>
<p>This is exactly step (1)(i)–(iii) of the construction algorithm with the SSR criterion: exhaustive search over all features × candidate positions, keep the minimum. Root SSR (no split) = 1126.05; the best split <code>wt &lt; 2.26</code> leaves 6 light cars (mean 30.07) and 26 heavier cars (mean 17.79).</p>`,
        food: `<p>To predict calories, the chef tries every cut on every ingredient measure (“butter &lt; 20 g?”) and predicts each side’s average. She keeps the cut whose predictions miss least (smallest total squared miss = SSR), the analogue of <code>wt &lt; 2.26</code>.</p>`,
        football: `<p>To predict yards per carry, the scout tries every cut on every combine measurement (“40-yard dash &lt; 4.5 s?”) and predicts each group’s average. He keeps the cut with the smallest total squared miss; in mtcars weight (<code>wt</code>) wins, just as body weight often drives a running back’s profile.</p>`,
        moto: `<p>To predict <b>fuel consumption</b> (mtcars’ mpg), the tuner tries every cut on every spec (weight &lt; 180 kg, power &lt; 70 hp …) and predicts each side’s average. He keeps the cut with the smallest total squared miss (SSR); in mtcars weight wins (<code>wt &lt; 2.26</code>), as a light single sips fuel next to a heavy tourer.</p>`,
        keyPoints: ['Candidates: midpoints of consecutive sorted unique values per feature.', 'mtcars mpg: best first split wt < 2.26 (root SSR 1126.05).', 'Children: 6 light cars (mean 30.07) vs 26 heavier cars (mean 17.79).'],
        code: [{ caption: 'Tutorial 03&04 Ex. 1 — solution code', src: 'library(tidyverse)\ndata <- mtcars\n\nggplot(data = data, mapping = aes(x = wt, y = hp, size = mpg, color = mpg)) +\n  geom_point() + scale_color_viridis_c()\n\nX <- data[,-1]\ny <- data[,1]\n\npartition <- function(X, s_var, s_val) {\n  r1 <- X[,s_var] < s_val\n  r2 <- X[,s_var] >= s_val\n  list(r1, r2)\n}\n\nloss <- function(y) {\n  (y - mean(y)) ** 2 %>% sum\n}\nloss_part <- function(y, idx) {\n  loss(y[idx[[1]]]) + loss(y[idx[[2]]])\n}\n\nvar_splits <- function(var) {\n  u_s <- var %>% unique %>% sort\n  splits <- vector(mode = "numeric", length = length(u_s) - 1)\n  for (i in 1:(length(u_s) - 1)) {\n    splits[i] <- u_s[i + 1] - (u_s[i + 1] - u_s[i]) / 2\n  }\n  splits\n}\nall_splits <- function(X) {\n  lapply(X, var_splits)\n}\n\nall_losses <- function(X, y, splits) {\n  losses <- splits\n  for (j in 1:length(splits)) {\n    for (k in 1:length(splits[[j]])) {\n      losses[[j]][k] <- partition(X, j, splits[[j]][k]) %>%\n        loss_part(y = y, idx = .)\n    }\n  }\n  losses\n}\n\nget_var_split <- function(splits, losses) {\n  var_idx   <- lapply(losses, min) %>% unlist %>% which.min\n  var_name  <- names(splits)[var_idx]\n  idx_list  <- lapply(losses, which.min)\n  split_idx <- idx_list[[var_idx]]\n  split_val <- splits[[var_idx]][split_idx]\n  list(var_name, split_val)\n}\n\nget_first_split <- function(X, y) {\n  splits <- all_splits(X)\n  losses <- all_losses(X, y, splits)\n  get_var_split(splits, losses)\n}\nget_first_split(X, y)\n#> [[1]] "wt"\n#> [[2]] 2.26' }],
        viz: [{ title: 'SSR split search on real mtcars (target mpg)', caption: 'Step through each feature’s candidate midpoints; the SSR minimum (green) is wt at 2.26.', mount: vizRegSplit }]
      },
      /* -------------------------------------------------- 15 */
      {
        id: 'overfitting', title: 'Overfitting',
        tldr: "Huge trees memorise training noise; near-zero training error says nothing about performance on new data.",
        check: { type: 'tf', q: "A fully grown tree can reach training error 0 while predicting new data worse than a smaller tree.", figure: figDepthErrors, figureCaption: "Training and test error against tree depth (illustrative).", answer: true, explain: "It has learned the data by heart, including noise, putting too little emphasis on general patterns." },
        html: `<ul><li>Trees are usually <b>very complex</b> (step 2 grows a huge tree).</li>
<li>Danger of <b>overfitting</b>: the model adapts perfectly to the training data (incl. potential <b>noise and random effects</b>) → the model is <b>learning the data by heart</b>.</li>
<li>By focusing on all the details, the model puts <b>too little emphasis on the general patterns</b>.</li>
<li>This could lead to a <b>worse prediction error on new data</b>.</li></ul>
<p>A fully grown tree with leaves of size 1 has training error 0 (unless identical feature vectors have different labels) — that number is meaningless as a quality estimate.</p>`,
        food: `<p>An apprentice who memorized “table 7 on Tuesday got extra salt because the cook sneezed” has learned the noise. His flowchart reproduces every past order perfectly, but tomorrow’s guests get weird dishes: an overfitted, overly detailed menu.</p>`,
        football: `<p>A DC who builds a check for “3rd-and-7 on the left hash after a timeout in the rain” has memorized one game’s film. His call sheet would have nailed last season’s snaps, but next week’s opponent lacks those quirks and burns him: he learned the film by heart instead of the tendencies.</p>`,
        moto: `<p>An apprentice’s manual saying “red 2014 model, scratched left mirror, rainy Tuesday → replace the stator” explains every bike he has seen (training error 0). The next bike gets a nonsense diagnosis, because he memorised quirks (noise) instead of mechanics (general patterns).</p>`,
        keyPoints: ['Focus on all details → too little emphasis on general patterns.', 'Leaves of size 1 give training error 0 (unless identical inputs disagree).'],
        viz: [{ title: 'Tree depth vs training and test error', caption: 'Training error keeps falling with depth, while test error bottoms out and then rises.', mount: vizDepthCurve }]
      },
      /* -------------------------------------------------- 16 */
      {
        id: 'pruning', title: 'Pruning (cost-complexity)',
        tldr: "Pruning grows the full tree, then cuts the weakest branches, trading a bit of training error for better generalisation.",
        check: { type: 'mc', q: "What happens to the training (apparent) error when a tree is pruned?", options: ["It decreases","It stays exactly the same","It becomes zero","It increases"], answer: 3, explain: "Pruning raises apparent error on training data but should generalise better to unseen data." },
        html: `<ul><li>Use <b>pruning to avoid overfitting</b>. Idea: <b>first grow the full</b> (large and complex) tree, <b>afterwards iteratively “cut off” weak branches</b>.</li>
<li>Always prune those branches that provide the <b>least additional predictive power</b>.</li>
<li>Pruning a tree will <b>increase its apparent error rate</b> (on the training data), but the resulting models should ideally <b>generalize better</b> to unseen data.</li>
<li>Once the tree has been pruned to its root, <b>select the tree with the best tradeoff between tree size and performance</b>.</li>
<li>Implementations of decision trees perform pruning <b>automatically</b>.</li></ul>
<p><b>Cost-complexity (weakest-link) pruning</b> (Breiman et al. 1984, as used by <code>rpart</code>) makes this precise — <em>the formulas below go beyond the slides, which describe pruning only in words</em>. For a subtree T with |T̃| leaves and training error R(T):</p>
<div class="formula" data-label="Cost-complexity criterion (α = price per leaf) — extra, not on the slides" data-tex="R_\\alpha(T) = R(T) + \\alpha \\cdot |\\tilde{T}|, \\qquad \\alpha \\ge 0">R<sub>α</sub>(T) = R(T) + α · |T̃| &nbsp;&nbsp; (α ≥ 0 = price per leaf)</div>
<p>For an inner node t with subtree T<sub>t</sub>, collapsing T<sub>t</sub> into a leaf pays off once α exceeds</p>
<div class="formula" data-label="Weakest link: α at which collapsing T_t pays off — extra, not on the slides" data-tex="g(t) = \\frac{R(t) - R(T_t)}{|\\tilde{T}_t| - 1}">g(t) = ( R(t) − R(T<sub>t</sub>) ) / ( |T̃<sub>t</sub>| − 1 )</div>
<p>Weakest link = node with smallest g(t) — prune it first, repeat until only the root remains. This yields a nested sequence of subtrees T<sub>0</sub> ⊃ T<sub>1</sub> ⊃ … ⊃ root with increasing α.</p>
<p><code>rpart</code> reports α relative to the root error as <b>cp</b> (complexity parameter): cp = α / R(root). Larger cp ⇒ smaller tree. rpart picks cp via its internal cross-validation (<code>printcp()</code>, <code>prune(fit, cp = …)</code>).</p>
<div class="formula" data-label="rpart’s complexity parameter — extra, not on the slides" data-tex="\\mathrm{cp} = \\frac{\\alpha}{R(\\text{root})} \\qquad (\\text{larger cp} \\Rightarrow \\text{smaller tree})">cp = α / R(root) &nbsp; (larger cp ⇒ smaller tree)</div>
<div class="note">Exam scope: the formulas for R<sub>α</sub> and g(t) go beyond the slide text; the slide only requires the idea in the list above.</div>`,
        food: `<p><b>Pruning = trimming an over-complicated menu</b>: write down every variation ever ordered (full tree), then repeatedly remove the line with the <b>least extra happiness</b> (weakest link, g(t)). Past orders match slightly worse (apparent error ↑) but new guests are served better (generalization ↑); cp = what a menu line must earn to stay.</p>`,
        football: `<p><b>Pruning = trimming an overloaded playbook</b>: install a check for every film quirk (full tree), then cut the package adding the <b>least success per extra call</b> (weakest link). Last season’s film matches a bit worse but the leaner playbook <b>generalizes to new opponents</b>; cp = the minimum improvement a package must bring to survive.</p>`,
        moto: `<p><b>Pruning = trimming an over-detailed diagnostic manual</b>: write a page for every quirk (full tree), then tear out the chapter buying the <b>fewest extra correct diagnoses</b> (weakest link, smallest g(t)). Old job cards match a bit worse (apparent error ↑) but new bikes are diagnosed better (generalisation ↑); cp = what a page must earn to stay, and rpart estimates it by internal cross-validation since future bikes cannot be tested.</p>`,
        keyPoints: ['Cut branches with least predictive power first; pick best size/performance tradeoff.', 'R_α(T) = R(T) + α|T̃|; rpart cp = α / R(root).', 'Larger cp → fewer splits → smaller tree.'],
        code: [{ caption: 'Cost-complexity pruning with rpart', src: 'library(rpart)\nfit = rpart(cyl ~ disp + mpg, data = transform(mtcars, cyl = factor(cyl)),\n            method = "class", control = rpart.control(cp = 0, minsplit = 2))\nprintcp(fit)            # cp table: cp, nsplit, rel error, xerror (cross-validated)\npruned = prune(fit, cp = 0.05)   # keep only splits worth at least cp\n\n# in mlr3, cp is a hyperparameter of the learner\nlearner = lrn("classif.rpart", cp = 0.05)' }],
        viz: [{ title: 'Cost-complexity pruning: tree size vs training error vs test error', caption: 'Raise cp: training error only rises, while test error is U-shaped (best at the green line).', mount: vizPruning }, { title: 'Lens visual: pruning makes the manual shorter', caption: 'Each step tears out the weakest entry; error on new cases falls, then rises (illustrative numbers).', mount: vizScenePrune }]
      },
      /* -------------------------------------------------- 17 */
      {
        id: 'mtcars', title: 'Example: Motor Trend data (mtcars) & Tutorial Ex. 2–3',
        tldr: "On mtcars, a few axis-parallel splits classify cylinders; different packages give different trees because of their default settings.",
        check: { type: 'mc', q: "Why does the rpart tree on mtcars differ from the tree-package tree?", options: ["rpart uses entropy","rpart ignores numeric features","Different default stopping settings (minsplit, minbucket)","The data are shuffled"], answer: 2, explain: "rpart's defaults (minsplit = 20, minbucket = 7) stop growth earlier on the 32-car data." },
        html: `<p><b>Source:</b> <code>mtcars</code> data set from R (1974 <em>Motor Trend</em> US magazine): <b>11 attributes</b> of automobile design and performance for <b>32 automobiles</b> (1973–74 models): <code>mpg cyl disp hp drat wt qsec vs am gear carb</code>.</p>
<p><b>Goal (lecture):</b> a (simple) classifier for the <b>number of cylinders</b> per car.</p>
<p>The lecture tree (shown next to a scatter plot of Miles per Gallon vs Displacement in inches³):</p>
<ul><li>root (11/7/14): <b>Displacement &lt; 266.90</b> → FALSE: leaf <b>8 cyl</b> (0/0/14)</li>
<li>TRUE (11/7/0): <b>Miles per Gallon ≥ 21.45</b> → TRUE: leaf <b>4 cyl</b> (10/0/0)</li>
<li>FALSE (1/7/0): <b>Displacement &lt; 133.00</b> → TRUE: leaf 4 cyl (1/0/0), FALSE: leaf <b>6 cyl</b> (0/7/0)</li></ul>
<p>In the scatter plot, these three splits are three <b>axis-parallel lines</b> cutting the plane into four rectangles; all 32 training cars are classified correctly.</p>
<h4>Tutorial Ex. 2 — package <code>tree</code> (regression on mpg)</h4>
<p><code>tree.mtcars &lt;- tree(mpg ~ ., data = mtcars)</code> prints <code>node), split, n, deviance, yval</code>; <b><code>*</code> denotes a terminal node (leaf)</b>. deviance = SSR in the node; yval = mean mpg (prediction).</p>
<table><tr><th>node</th><th>split</th><th>n</th><th>deviance</th><th>yval</th></tr>
<tr><td>1</td><td>root</td><td>32</td><td>1126</td><td>20.09</td></tr>
<tr><td>2</td><td>wt &lt; 2.26</td><td>6</td><td>44.55</td><td>30.07 *</td></tr>
<tr><td>3</td><td>wt &gt; 2.26</td><td>26</td><td>346.6</td><td>17.79</td></tr>
<tr><td>6</td><td>cyl &lt; 7</td><td>12</td><td>42.12</td><td>20.92</td></tr>
<tr><td>12</td><td>cyl &lt; 5</td><td>5</td><td>5.97</td><td>22.58 *</td></tr>
<tr><td>13</td><td>cyl &gt; 5</td><td>7</td><td>12.68</td><td>19.74 *</td></tr>
<tr><td>7</td><td>cyl &gt; 7</td><td>14</td><td>85.2</td><td>15.10</td></tr>
<tr><td>14</td><td>hp &lt; 192.5</td><td>7</td><td>16.59</td><td>16.79 *</td></tr>
<tr><td>15</td><td>hp &gt; 192.5</td><td>7</td><td>28.83</td><td>13.41 *</td></tr></table>
<p>Node numbering: children of node k are 2k and 2k+1.</p>
<p>(c) <b>Not all features are used</b> — only <code>wt</code>, <code>cyl</code>, <code>hp</code>: a tree picks the features that give the largest SSR reduction at each split (<b>automatic feature selection</b>). The first split equals our hand-made <code>get_first_split()</code> result (wt, 2.26).</p>
<h4>Tutorial Ex. 3 — <code>rpart</code> via mlr3</h4>
<p><code>lrn("regr.rpart")</code> trained on the task gives a <b>different</b> tree:</p>
<ul><li>root → <code>cyl &gt;= 5</code> (21 cars, 16.65) vs <code>cyl &lt; 5</code> (11 cars, 26.66 *)</li>
<li>the 21-car node splits on <code>hp &gt;= 192.5</code> (7 cars, 13.41 *) vs <code>hp &lt; 192.5</code> (14 cars, 18.26 *)</li></ul>
<p><b>Reason:</b> different <b>default settings</b> (minsplit, minbucket): rpart’s minbucket = 7 forbids the <code>wt &lt; 2.26</code> leaf with only 6 cars, and with minsplit = 20 the nodes with 11 and 14 cars may not be split any further.</p>
<p>Training RMSE of rpart = <b>3.02</b>; the featureless baseline (always predicts the mean 20.09) has RMSE <b>5.93</b> → the tree captures real patterns.</p>`,
        food: `<p>The mtcars tree is a 3-question card for an engine’s size class: big pot (disp ≥ 266.9) → 8 cylinders, else thrifty (mpg ≥ 21.45) → 4, else small pot (disp &lt; 133) → 4, otherwise 6. Two kitchens (<code>tree</code> vs <code>rpart</code>) with different minimum-portion rules (minbucket) write different cards from the same ingredients.</p>`,
        football: `<p>The mtcars tree is a combine checklist sorting prospects into position groups, like “weight ≥ 300 lb → lineman” for disp ≥ 266.9 → 8 cylinders. The two R packages are scouting departments with different minimum-sample rules (rpart refuses a group of only 6 prospects, minbucket 7), and the featureless learner is the consensus-mock-draft baseline every useful scout must beat.</p>`,
        moto: `<p>Engines sort into layouts almost literally from the spec sheet: displacement ≥ 266.9 → 8 cylinders, else mpg ≥ 21.45 → 4, else displacement &lt; 133 → 4, otherwise 6. rpart refuses a bay for fewer than 7 vehicles (minbucket), so it starts with a different test, and the featureless learner quotes the average for every vehicle, the baseline to beat (RMSE 5.93 vs 3.02).</p>`,
        keyPoints: ['mtcars: 32 cars × 11 attributes; rpart RMSE 3.02 vs featureless 5.93.', 'tree() print-out: node), split, n, deviance, yval; * = leaf; uses only wt, cyl, hp.', 'rpart’s minbucket = 7 forbids the 6-car leaf wt < 2.26.'],
        code: [{ caption: 'Tutorial 03&04 Ex. 2 — package tree', src: 'library(tree)\ntree.mtcars <- tree(mpg ~ ., data = mtcars)\ntree.mtcars\n#> node), split, n, deviance, yval\n#>       * denotes terminal node\n#>  1) root 32 1126.000 20.09\n#>    2) wt < 2.26 6   44.550 30.07 *\n#>    3) wt > 2.26 26 346.600 17.79\n#>      6) cyl < 7 12  42.120 20.92\n#>       12) cyl < 5 5  5.968 22.58 *\n#>       13) cyl > 5 7 12.680 19.74 *\n#>      7) cyl > 7 14  85.200 15.10\n#>       14) hp < 192.5 7 16.590 16.79 *\n#>       15) hp > 192.5 7 28.830 13.41 *\n\ntree.mtcars %>% plot\ntree.mtcars %>% text(pretty = 0)' },
          { caption: 'Tutorial 03&04 Ex. 3 — rpart learner in mlr3 (tree part)', src: 'task_mtcars <- TaskRegr$new("mtcars_mpg", mtcars, "mpg")\nlearner_rpart <- lrn("regr.rpart")\nlearner_rpart$train(task_mtcars)\n\ntree_mtcars <- learner_rpart$model\ntree_mtcars\n#> n= 32\n#> node), split, n, deviance, yval\n#>       * denotes terminal node\n#> 1) root 32 1126.04700 20.09062\n#>   2) cyl>=5 21 198.47240 16.64762\n#>     4) hp>=192.5 7  28.82857 13.41429 *\n#>     5) hp< 192.5 14 59.87214 18.26429 *\n#>   3) cyl< 5 11 203.38550 26.66364 *\n# plot(tree_mtcars); text(tree_mtcars, pretty = 0)\n\nmeasure_rmse <- msr("regr.rmse")\npred_rpart <- learner_rpart$predict(task_mtcars)\npred_rpart$score(measure_rmse)      #> regr.rmse 3.021207\n\nlearner_featureless <- lrn("regr.featureless")   # predicts the training mean\nlearner_featureless$train(task_mtcars)\nlearner_featureless$predict(task_mtcars)$score(measure_rmse)   #> regr.rmse 5.93203' }],
        viz: [{ title: 'Interactive tree diagrams: lecture tree, tree() and rpart on mtcars', caption: 'Pick a tree, click a node to read its rule, and collapse inner nodes to prune by hand.', mount: vizD3Tree }]
      },
      /* -------------------------------------------------- 18 */
      {
        id: 'summary', title: 'Summary: advantages, disadvantages & wrap-up',
        tldr: "Trees are interpretable, flexible and efficient, but only split axis-parallel and aggregate predictions to one value per leaf.",
        check: { type: 'tf', q: "Log-transforming a feature changes the splits a decision tree finds.", answer: false, explain: "Splits only depend on the order of values, so trees are invariant to monotonic transformations." },
        html: `<p><b>Advantages</b></p><ul><li>simple to understand and/or interpret</li>
<li>high flexibility w.r.t. the type of input data (numerical, categorical, missing values, <b>monotonic transformations</b>, …) — splits only depend on the <em>order</em> of values, so log-transforming a feature does not change the tree</li>
<li><b>automatic (internal) feature selection</b></li>
<li>very <b>efficient</b> and also <b>scalable</b> → applicable to big data, streaming data, …</li>
<li>due to its efficiency, important ingredient of various powerful ML algorithms (random forests, boosting trees, etc.)</li></ul>
<p><b>Disadvantages</b></p><ul><li><b>only axis-parallel splits</b> possible (a diagonal boundary needs a staircase of many splits)</li>
<li>partitions always inherit values of the <b>majority class</b> (or <b>averages</b> in case of regression) → <b>extreme aggregation</b> (piecewise-constant predictions)</li></ul>
<p><b>Wrap-up</b></p><ul><li>interpretable ML model</li>
<li>greedy construction procedure</li>
<li>partitioning of the search space by means of axis-parallel splits</li>
<li>type and quality of the tree depend on the underlying impurity criterion</li>
<li>several stopping criteria prevent construction of extremely large trees</li>
<li>internal pruning mechanisms help to prevent overfitting</li></ul>`,
        food: `<p>The flowchart kitchen is fast, readable and copes with any ingredient label, ignoring ingredients that never help (feature selection). But it only asks one-ingredient questions (“spice &gt; 3?”, never “spice + sweetness &gt; 7?”: axis-parallel), and every guest whose order ends in the same bowl gets <b>exactly the same dish</b> (extreme aggregation).</p>`,
        football: `<p>The call sheet is quick to read on the sideline and ignores stats that never matter. But each check looks at one stat at a time (“distance &lt; 4?”, never “distance minus field position”: axis-parallel), and every snap landing in a box gets the <b>same call</b>, with no nuance within a box (extreme aggregation).</p>`,
        moto: `<p>The flowchart workshop is fast, readable, ignores useless measurements (feature selection) and does not care whether mileage is in km or log(km) (monotonic invariance). But each station reads <b>one gauge at a time</b>, never “tread + pad thickness &lt; 4” (axis-parallel only), and every bike in a bay gets <b>exactly the same verdict</b> (extreme aggregation).</p>`,
        keyPoints: ['Splits depend only on value order → invariant to monotonic transformations.', 'Automatic feature selection; efficient and scalable; basis of random forests and boosting.', 'Diagonal boundaries need a staircase of many axis-parallel splits.']
      }
    ],
    pitfalls: [
      'Exam trap: forgetting the weights |t_L|/|t| and |t_R|/|t| in Δi(s,t) — a tiny pure child must not count as much as a large one.',
      'Exam trap: Gini max for 2 classes is 0.5, entropy max is 1 (log₂2). For G classes: Gini 1−1/G, entropy log₂G.',
      'Exam trap: “Why not check color = red?” — for a binary feature it is the mirror split of color = green (same children swapped) → same Δi.',
      'Exam trap: greedy ≠ optimal. Each split is the best one locally; the resulting tree need not be the globally best tree.',
      'Exam trap: pruning INCREASES the training (apparent) error; it is done to improve generalization to unseen data.',
      'Exam trap: minsplit (node size needed to attempt a split) vs minbucket (minimum leaf size) — not the same thing; rpart default minbucket = round(minsplit/3).',
      'Exam trap: larger cp ⇒ fewer splits ⇒ smaller tree (cp is a price per split/leaf).',
      'Exam trap: misclassification impurity is piecewise linear → insensitive; Gini/entropy are preferred for growing trees.',
      'Exam trap: regression trees predict the MEAN of a leaf and use SSR/variance as impurity, not Gini.',
      'Exam trap: different implementations (tree vs rpart) give different trees on the same data because of different default stopping parameters.'
    ],
    flashcards: [
      { q: 'Formula: proportion of class Cₖ in node t', a: 'p̂ₜ(Cₖ) = (1/|t|) Σ_{xᵢ∈t} 𝟙(yᵢ = Cₖ)' },
      { q: 'Gini impurity (two equivalent forms)', a: 'i(t) = Σₖ p̂ₜ(Cₖ)(1 − p̂ₜ(Cₖ)) = 1 − Σₖ p̂ₜ²(Cₖ)' },
      { q: 'Entropy impurity', a: 'i(t) = −Σₖ p̂ₜ(Cₖ) log₂ p̂ₜ(Cₖ) (with 0·log₂0 = 0)' },
      { q: 'Misclassification impurity', a: 'i(t) = 1 − max_k P(Cₖ)' },
      { q: 'Impurity decrease of split s in node t', a: 'Δi(s,t) = i(t) − |t_L|/|t|·i(t_L) − |t_R|/|t|·i(t_R)' },
      { q: 'Which tree types use which criterion?', a: 'CART → Gini; C4.5 → entropy (information gain); CHAID → χ²-test' },
      { q: 'Two requirements for an impurity measure', a: 'Maximal when all classes are equally likely in the node; minimal when all observations belong to one class.' },
      { q: 'Maximum Gini / entropy for 2 classes', a: 'Gini 0.5, entropy 1 (both at p = 0.5); misclassification 0.5' },
      { q: 'Root Gini in the slide fruit example (3 true, 2 false)', a: '1 − (3/5)² − (2/5)² = 0.48' },
      { q: 'Δi(color = green) vs Δi(size = small) in the fruit example', a: '≈ 0.013 vs 0.48 → size = small is chosen as root split' },
      { q: 'Why not check color = red?', a: 'It produces the same two groups as color = green (swapped) → identical Δi.' },
      { q: 'Root / leaf definitions (slide)', a: 'Root: set of observations before the first decision. Leaf: set of observations after the last decision.' },
      { q: 'Which branch is TRUE on the slides?', a: 'Left = TRUE, right = FALSE.' },
      { q: 'What label does a leaf get?', a: 'The class minimizing expected misclassification costs — usually the majority class (regression: mean).' },
      { q: 'Five stopping criteria', a: 'Pure node; max depth reached; node size below threshold; impurity decrease below threshold; χ²-hypothesis test.' },
      { q: 'rpart: minsplit vs minbucket vs maxdepth vs cp', a: 'minsplit: min obs to attempt a split (20); minbucket: min obs in a leaf (round(minsplit/3)); maxdepth: max node depth (30); cp: min relative improvement per split (0.01).' },
      { q: 'Idea of pruning', a: 'Grow the full tree, then iteratively cut off the weakest branches (least additional predictive power); choose the best size/performance tradeoff.' },
      { q: 'Effect of pruning on training error?', a: 'Apparent (training) error increases; generalization should improve.' },
      { q: 'Cost-complexity criterion', a: 'R_α(T) = R(T) + α·|T̃| (|T̃| = #leaves); weakest link g(t) = (R(t) − R(T_t))/(|T̃_t| − 1).' },
      { q: 'mtcars lecture tree splits', a: 'Displacement < 266.90 → Miles per Gallon ≥ 21.45 → Displacement < 133.00 (root counts 11/7/14 for 4/6/8 cyl).' },
      { q: 'Tutorial Ex. 1 result of get_first_split(X, y)?', a: '"wt", 2.26 (minimal SSR split for mpg)' },
      { q: 'What does * mean in tree()/rpart print-outs?', a: 'Terminal node (leaf).' },
      { q: 'Columns of a tree print-out', a: 'node), split, n, deviance (SSR in node), yval (prediction = mean)' },
      { q: 'Why do tree() and regr.rpart give different mtcars trees?', a: 'Different default settings (minsplit/minbucket etc.); rpart minbucket 7 forbids the 6-car leaf wt < 2.26.' },
      { q: 'What does the featureless regression learner predict?', a: 'The mean of the target in the training data (baseline); RMSE 5.93 vs rpart 3.02 on mtcars.' },
      { q: 'Main disadvantages of trees', a: 'Only axis-parallel splits; extreme aggregation (each partition gets majority class / mean).' },
      { q: 'Why are trees invariant to monotonic transformations?', a: 'Splits depend only on the ordering of feature values, which monotonic transforms preserve.' },
      { q: 'Regression tree impurity', a: 'Squared error around node mean (variance / SSR); split minimizes SSR of the two children.' }
    ],
    quiz: [
      { type: 'num', q: 'A node contains 3 objects of class “true” and 2 of class “false”. Compute its Gini impurity (2 decimals).', answer: 0.48, tolerance: 0.01, explain: '1 − (3/5)² − (2/5)² = 1 − 0.36 − 0.16 = 0.48.', lens: { food: 'A bowl with 3 apples and 2 pears.', football: '3 passes and 2 runs in a film group.', moto: 'A row of 5 bikes: 3 passed, 2 failed inspection.' } },
      { type: 'num', q: 'Fruit example: split color = green gives left (T,F) and right (T,T,F); root Gini 0.48. Compute Δi (2 significant digits, e.g. 0.0xx).', answer: 0.013, tolerance: 0.002 /* 2dp exception: tiny Δi, 2 significant digits */, explain: 'i(L) = 0.5, i(R) = 1 − 4/9 − 1/9 = 4/9 ≈ 0.44. Δi = 0.48 − 2/5·0.5 − 3/5·4/9 = 0.48 − 0.2 − 4/15 ≈ 0.013 (slide: 0.0134).', lens: { food: '“Is it green?” leaves one bowl half fruit and one two-thirds fruit — still messy.', football: 'A check that leaves both film groups still mixed barely helps.', moto: 'Test “paint green?” leaves both rows of bikes mixed — small Δi.' } },
      { type: 'num', q: 'Compute the entropy impurity (log₂) of a node with 3 vs 2 observations (round to 2 decimals).', answer: 0.97, tolerance: 0.01, explain: '−(0.6·log₂0.6 + 0.4·log₂0.4) ≈ −(0.6·(−0.74) + 0.4·(−1.32)) ≈ 0.44 + 0.53 = 0.97.', lens: { food: 'How many yes/no questions to guess a random item from a 3-apple/2-pear bowl?', football: 'How unpredictable is a group of 3 passes and 2 runs?', moto: 'How many yes/no questions to guess a random bike’s verdict in a 3-passed/2-failed row?' } },
      { type: 'num', q: 'mtcars root node has 11 / 7 / 14 cars with 4 / 6 / 8 cylinders. Compute its Gini impurity (round to 2 decimals).', answer: 0.64, tolerance: 0.01, explain: '1 − (11² + 7² + 14²)/32² = 1 − 366/1024 ≈ 0.64.' },
      { type: 'num', q: 'mtcars root (11/7/14): misclassification impurity? (round to 2 decimals)', answer: 0.56, tolerance: 0.01, explain: '1 − max p = 1 − 14/32 = 18/32 ≈ 0.56.' },
      { type: 'num', q: 'mtcars root (Gini 1 − 366/1024 ≈ 0.64) is split by disp < 266.9 into 11/7/0 (n = 18) and 0/0/14. Compute Δi (2 decimals).', answer: 0.38, tolerance: 0.01, explain: 'i(L) = 1 − (121 + 49)/324 ≈ 0.48, i(R) = 0. Δi = i(root) − 18/32·i(L) − 0 ≈ 0.64 − 0.27 ≈ 0.38 (keep full precision until the end; rounding the intermediates first gives 0.37, also accepted).', lens: { food: 'One bowl becomes pure — weight the other bowl by its share 18/32.', football: 'One film group is pure; weight the other by its 18 of 32 snaps.', moto: 'One garage bay is pure (14 big-engine vehicles); weight the other by 18/32.' } },
      { type: 'num', q: 'What is the maximal Gini impurity for G = 4 classes? (2 decimals)', answer: 0.75, tolerance: 0.01, explain: 'All p = 1/4: 1 − 4·(1/16) = 1 − 1/G = 0.75.' },
      { type: 'mc', q: 'Which criterion does CART use?', options: ['Entropy', 'Gini impurity', 'χ²-test', 'Misclassification rate'], answer: 1, explain: 'CART uses Gini; C4.5 uses entropy; CHAID uses the χ²-test.' },
      { type: 'mc', q: 'Which tree type uses the χ²-test?', options: ['CART', 'C4.5', 'CHAID', 'rpart'], answer: 2, explain: 'CHAID = CHI-squared Automatic Interaction Detection.' },
      { type: 'mc', q: 'In the fruit example, why is Δi(color = red, root) not computed?', options: ['Red objects are always fruits', 'It gives the same partition as color = green (mirrored), so the same Δi', 'Gini cannot handle the value red', 'Because red is the majority value'], answer: 1, explain: 'For a binary feature, “red?” and “green?” split into identical groups with left/right swapped.' },
      { type: 'mc', q: 'Which split is preferred: color = yellow? → (T,T,T,T | F,F,F,F) or size = small? → (T,T,F,F | T,T,F,F)?', options: ['size = small', 'color = yellow', 'Both equal', 'Cannot be decided without entropy'], answer: 1, explain: 'color = yellow gives two pure children (Δi = 0.5 with Gini); size = small leaves both children as mixed as the parent (Δi = 0).' },
      { type: 'mc', q: 'How does a leaf of a classification tree get its label?', options: ['Random class', 'Class minimizing expected misclassification costs, usually the majority class', 'The class of the first observation', 'The class with the smallest Gini'], answer: 1, explain: 'Step (3) of the construction algorithm.', lens: { food: 'Which dish name goes on the bowl?', football: 'Which call is printed in the box?', moto: 'Which verdict sign hangs over a garage bay?' } },
      { type: 'mc', q: 'Increasing rpart’s cp parameter will usually …', options: ['grow a larger tree', 'grow a smaller tree', 'not change the tree', 'change the impurity criterion'], answer: 1, explain: 'A split must improve the fit by at least cp; larger cp ⇒ fewer splits.', lens: { food: 'Each menu line must earn more to stay on the menu.', football: 'Each package must add more success to stay in the playbook.', moto: 'Each page must earn more correct diagnoses to stay in the manual.' } },
      { type: 'mc', q: 'In the R print-out of tree()/rpart, what does * denote?', options: ['A significant split', 'A terminal node (leaf)', 'The root', 'A pruned node'], answer: 1, explain: '“* denotes terminal node”.' },
      { type: 'mc', q: 'Tutorial Ex. 1: what does get_first_split(X, y) return for mtcars (target mpg)?', options: ['"cyl", 5', '"wt", 2.26', '"hp", 192.5', '"disp", 266.9'], answer: 1, explain: 'The SSR-minimizing first split is wt < 2.26 (6 cars vs 26).' },
      { type: 'mc', q: 'Why does lrn("regr.rpart") produce a different mtcars tree than tree()?', options: ['rpart uses entropy for regression', 'Different default settings such as minsplit/minbucket', 'rpart uses random splits', 'tree() prunes and rpart doesn’t'], answer: 1, explain: 'With minbucket = 7, rpart cannot create the 6-car wt < 2.26 leaf; with minsplit = 20 it stops splitting the 11- and 14-car nodes.' },
      { type: 'multi', q: 'Select ALL stopping criteria mentioned in the lecture.', options: ['Pure node', 'Maximum tree depth reached', 'Node size below a threshold', 'Impurity decrease of best split below a threshold', 'χ²-hypothesis test', 'Training error equals test error'], answer: [0, 1, 2, 3, 4], explain: 'All but the last are on the slide.' },
      { type: 'multi', q: 'Select ALL advantages of decision trees listed in the summary.', options: ['Simple to interpret', 'Automatic feature selection', 'Handles numeric, categorical and missing values', 'Arbitrary oblique (diagonal) splits', 'Efficient and scalable'], answer: [0, 1, 2, 4], explain: 'Only axis-parallel splits are possible — that is a disadvantage.' },
      { type: 'multi', q: 'Which statements about impurity curves for 2 classes are true?', options: ['All three are 0 at p = 0 and p = 1', 'All three are maximal at p = 0.5', 'Entropy reaches 1 at its maximum', 'Misclassification is strictly concave', 'Gini = 2p(1−p)'], answer: [0, 1, 2, 4], explain: 'Misclassification is piecewise linear (a tent), not strictly concave.' },
      { type: 'tf', q: 'Pruning a tree decreases its training (apparent) error.', answer: false, explain: 'Pruning increases the apparent error; the hope is better generalization.', lens: { food: 'A shorter menu matches past orders less exactly.', football: 'A leaner playbook fits last season’s film a bit worse.', moto: 'A thinner manual explains fewer of the old job cards.' } },
      { type: 'tf', q: 'Tree construction is greedy: once a split is chosen it is never revised during growing.', answer: true, explain: 'Greedy top-down approach.' },
      { type: 'tf', q: 'Decision trees can produce splits like x₁ + x₂ < 5.', answer: false, explain: 'Only axis-parallel splits on a single feature.', lens: { food: 'Each flowchart question looks at one ingredient only.', football: 'Each check reads one stat only.', moto: 'Each test station reads one gauge only.' } },
      { type: 'tf', q: 'Applying log() to a numeric feature changes which observations end up together in a decision tree’s leaves.', answer: false, explain: 'Splits only depend on the order of values; monotonic transformations preserve the order.', lens: { food: 'Ranking dishes by spice or by log(spice) gives the same order.', football: 'Sorting prospects by 40 time or log(40 time) gives the same order.', moto: 'Logging mileage in km or log(km) keeps the bikes in the same order.' } },
      { type: 'tf', q: 'In the slides, the TRUE branch is drawn on the left.', answer: true, explain: '“follow left (TRUE) or right branch (FALSE)”.' },
      { type: 'order', q: 'Put the tree construction steps in order.', items: ['Put all training data in the root node', 'For each feature, test each split position and compute Δi(s,t)', 'Choose the feature/split position with the biggest decrease of impurity', 'Repeat recursively in each child until stopping criteria apply', 'Assign each leaf its majority class', 'Prune weak branches and choose the best size/performance tradeoff'], explain: 'Grow (steps 1–3 of the slide), label leaves, then prune.' },
      { type: 'order', q: 'Order the steps of the Tutorial Ex. 1 pipeline.', items: ['all_splits(X): candidate midpoints per feature', 'all_losses(X, y, splits): SSR per candidate via partition() + loss_part()', 'get_var_split(splits, losses): pick minimal SSR', 'get_first_split(X, y) returns "wt", 2.26'], explain: 'get_first_split chains all_splits → all_losses → get_var_split.' },
      { type: 'mc', q: 'Which value does a regression tree leaf predict?', options: ['Median of the node', 'Mean of the target in the node', 'Majority class', 'Mean of the whole training data'], answer: 1, explain: 'The leaf predicts the average (yval). The featureless learner would predict the overall mean.' },
      { type: 'num', q: 'Tutorial Ex. 3: rpart RMSE on mtcars is 3.02, featureless RMSE is 5.93. By what factor is the tree’s RMSE smaller? (2 decimals)', answer: 1.96, tolerance: 0.02, explain: '5.93 / 3.02 ≈ 1.96 — the tree roughly halves the error compared to always predicting the mean.' },
      /* ---------- visual questions: R code / figures / slide recreations ---------- */
      { type: 'multi', q: 'The lecture tree for the number of cylinders, grown with <code>rpart</code>. Select ALL nodes of the print-out that are <b>leaves</b>.',
        code: 'library(rpart)\nmtcars$cyl <- factor(mtcars$cyl)\nfit <- rpart(cyl ~ mpg + disp, data = mtcars, method = "class",\n             control = rpart.control(minsplit = 2, minbucket = 1))\nfit',
        output: 'n= 32 \n\nnode), split, n, loss, yval, (yprob)\n      * denotes terminal node\n\n 1) root 32 18 8 (0.3437500 0.2187500 0.4375000)  \n   2) disp< 266.9 18  7 4 (0.6111111 0.3888889 0.0000000)  \n     4) mpg>=21.45 10  0 4 (1.0000000 0.0000000 0.0000000) *\n     5) mpg< 21.45 8  1 6 (0.1250000 0.8750000 0.0000000)  \n      10) disp< 133 1  0 4 (1.0000000 0.0000000 0.0000000) *\n      11) disp>=133 7  0 6 (0.0000000 1.0000000 0.0000000) *\n   3) disp>=266.9 14  0 8 (0.0000000 0.0000000 1.0000000) *',
        options: ['1) root', '2) disp&lt; 266.9', '3) disp&gt;=266.9', '4) mpg&gt;=21.45', '5) mpg&lt; 21.45', '10) disp&lt; 133', '11) disp&gt;=133'], answer: [2, 3, 5, 6],
        explain: 'A line ending in <b>*</b> is a terminal node (leaf): nodes 3, 4, 10 and 11, i.e. four leaves = four rectangles in the mpg/disp plot. Nodes 1, 2 and 5 have children (node k has children 2k and 2k+1), so they are inner nodes. It is exactly the slide tree: disp &lt; 266.9, then mpg ≥ 21.45, then disp &lt; 133.',
        lens: { football: 'The * marks the boxes of the play-call sheet where the coordinator stops reading and makes the call.', moto: 'The * marks the last station of the inspection line, where the bike gets its verdict.' } },
      { type: 'mc', q: 'Read the print-out of this cp = 0.1 tree. A new car has mpg = 20 and disp = 150. What does the tree predict, and how many training cars in that leaf are misclassified?',
        code: 'mtcars$cyl <- factor(mtcars$cyl)\ntask = as_task_classif(mtcars[, c("cyl", "mpg", "disp")], target = "cyl")\nlearner = lrn("classif.rpart", cp = 0.1, minsplit = 2, minbucket = 1)\nlearner$train(task)\nlearner$model',
        output: 'n= 32 \n\nnode), split, n, loss, yval, (yprob)\n      * denotes terminal node\n\n1) root 32 18 8 (0.3437500 0.2187500 0.4375000)  \n  2) disp< 266.9 18  7 4 (0.6111111 0.3888889 0.0000000)  \n    4) mpg>=21.45 10  0 4 (1.0000000 0.0000000 0.0000000) *\n    5) mpg< 21.45 8  1 6 (0.1250000 0.8750000 0.0000000) *\n  3) disp>=266.9 14  0 8 (0.0000000 0.0000000 1.0000000) *',
        options: ['4 cylinders; 0 misclassified', '6 cylinders; 1 misclassified', '6 cylinders; 8 misclassified', '8 cylinders; 0 misclassified'], answer: 1,
        explain: 'disp = 150 &lt; 266.9 → node 2; mpg = 20 &lt; 21.45 → node 5, a leaf (*). Its line reads n = 8 cars, loss = 1 (cars not of the predicted class), yval = 6, class shares (0.13, 0.88, 0) for 4/6/8. So the prediction is 6 cylinders, with 1 of the 8 training cars misclassified. With cp = 0.1 the last split (disp &lt; 133) is not made, because it would only improve the fit by about 0.06 of the root error.',
        lens: { food: 'Follow the menu card question by question until you hit a box with a dish name; the loss is how many past guests in that box ordered something else.', football: 'Run the read progression: first read sends you left, second read lands on a call; loss counts snaps in that bucket where the call was wrong.', moto: 'Two gauge checks route the bike into bay 5; the loss says one of the 8 bikes parked there had a different engine layout.' } },
      { type: 'mc', q: 'With rpart’s <b>default</b> settings, the cylinder tree stops after one split. Why is node 2 (11/7/0 cars, clearly impure) not split further?',
        code: 'fit0 <- rpart(cyl ~ mpg + disp, data = mtcars, method = "class")   # default rpart.control()\nfit0',
        output: 'n= 32 \n\nnode), split, n, loss, yval, (yprob)\n      * denotes terminal node\n\n1) root 32 18 8 (0.3437500 0.2187500 0.4375000)  \n  2) disp< 266.9 18  7 4 (0.6111111 0.3888889 0.0000000) *\n  3) disp>=266.9 14  0 8 (0.0000000 0.0000000 1.0000000) *',
        options: ['Node 2 is pure, so there is nothing left to split', 'The default cp = 0.01 is larger than any possible improvement', 'The default maxdepth = 30 has been reached', 'Node 2 holds only 18 cars, fewer than the default minsplit = 20'], answer: 3,
        explain: 'rpart.control() defaults are minsplit = 20, minbucket = round(minsplit/3) = 7, cp = 0.01, maxdepth = 30. A node is only considered for splitting if it has at least minsplit observations: 18 &lt; 20, so node 2 becomes a leaf although its loss is 7. This is a <b>node-size stopping criterion</b> from the slide, the same reason <code>lrn("regr.rpart")</code> builds a smaller mtcars tree than <code>tree()</code> in Tutorial Ex. 3.' },
      { type: 'num', q: 'Use the <code>printcp()</code> table: how many training cars does the tree with <b>2 splits</b> misclassify?',
        code: 'fit <- rpart(cyl ~ mpg + disp, data = mtcars, method = "class",\n             control = rpart.control(minsplit = 2, minbucket = 1, xval = 0))\nprintcp(fit)',
        output: 'Variables actually used in tree construction:\n[1] disp mpg \n\nRoot node error: 18/32 = 0.5625\n\nn= 32 \n\n        CP nsplit rel error\n1 0.611111      0  1.000000\n2 0.333333      1  0.388889\n3 0.055556      2  0.055556\n4 0.010000      3  0.000000',
        answer: 1, tolerance: 0.005,
        explain: '“rel error” is the training error relative to the root error (18 misclassified cars when predicting the majority class 8 for everyone). For nsplit = 2, rel error ≈ 0.06 = 1/18, so 1/18 × 18 = 1 misclassified car (absolute training error 1/32 ≈ 0.03). CP is the relative improvement a split brings; any cp above 0.06 prunes the third split away (e.g. cp = 0.1 gives the 3-leaf tree).' },
      { type: 'mc', q: 'Classify the new observation shown below the tree (TRUE = left branch, as on the slides). Which leaf does it end in?',
        figure: figTreeClassify, figureCaption: 'A classification tree; leaf boxes show the majority class and the training counts A/B.',
        options: ['Class A, the leaf with counts 4/0', 'Class B, the leaf with counts 1/5', 'Class B, the leaf with counts 2/9', 'Class A, the leaf with counts 6/2'], answer: 2,
        explain: 'Root: x₁ = 5.2 &lt; 3.5 is FALSE → right. x₂ = 4 &lt; 2.5 is FALSE → right. x₁ = 5.2 &lt; 7 is TRUE → left: the leaf with 2 A / 9 B, so the prediction is its majority class B. Each path from root to leaf is a conjunction of conditions: x₁ ≥ 3.5 ∧ x₂ ≥ 2.5 ∧ x₁ &lt; 7.',
        lens: { food: 'Answer the questions on the recipe card one at a time; the first box you reach without a question is your dish.', football: 'Like a QB progression: each read sends you left (TRUE) or right (FALSE) until you reach the call.', moto: 'The bike rolls down the inspection line; each station sends it to one lane until it reaches a verdict bay.' } },
      { type: 'num', q: 'Count the observations of each class in the node shown and compute its <b>Gini impurity</b> (round to 2 decimals).',
        figure: figNodeGlyphs, figureCaption: 'One node t with ten observations; shape and colour mark the class.',
        answer: 0.54, tolerance: 0.005,
        explain: 'Counts: 6 circles (class 1), 3 squares (class 2), 1 diamond (class 3), n = 10. Gini = 1 − (0.6² + 0.3² + 0.1²) = 1 − (0.36 + 0.09 + 0.01) = 0.54. For comparison the maximum for G = 3 is 1 − 1/3 ≈ 0.67.',
        lens: { football: 'A film group of 10 snaps: 6 runs, 3 passes, 1 screen. How mixed is it?', moto: 'A bay of 10 bikes: 6 singles, 3 twins, 1 four-cylinder.' } },
      { type: 'num', q: 'Compute the <b>entropy</b> impurity (log₂) of the node whose class counts are shown in the bar chart (round to 2 decimals).',
        figure: figCountBars, figureCaption: 'Class counts of the observations in node t.',
        answer: 0.81, tolerance: 0.005,
        explain: 'Bars: 6 of class 1 and 2 of class 2, n = 8, so p = 0.75 and 0.25. Entropy = −(0.75·log₂0.75 + 0.25·log₂0.25) = −(0.75·(−0.42) + 0.25·(−2)) ≈ 0.31 + 0.5 = 0.81 (max 1 for a 50/50 node). Gini of the same node would be 1 − 0.56 − 0.06 ≈ 0.38.' },
      { type: 'mc', q: 'Both candidate splits act on the same parent (8 / 8). Which split does <b>Gini</b> impurity decrease Δi choose?',
        figure: figTwoSplits, figureCaption: 'Two candidate splits; each bar is a node, the numbers are the class counts.',
        options: ['Split A', 'Split B', 'Both are equally good under Gini', 'Neither: Gini cannot compare children of different sizes'], answer: 1,
        explain: 'Parent Gini = 0.5. Split A: both children 6/2 → Gini 0.38 each → Δi = 0.5 − 0.38 = 0.13. Split B: left 8/4 (n = 12) → Gini 1 − 4/9 − 1/9 ≈ 0.44, weight 12/16; right 0/4 pure → Δi = 0.5 − 0.75·0.44 ≈ 0.17. B wins because it creates a pure child. Note: with <b>misclassification</b> impurity both splits give Δi = 0.5 − 4/16 = 0.25, a tie; this insensitivity is why Gini/entropy are preferred for growing.',
        lens: { food: 'Split B fills one plate with only mains; split A leaves both plates mixed.', football: 'Split B produces one film group that is pure pass; split A leaves two mixed groups.', moto: 'Split B sends four bikes into a bay where every bike failed; split A leaves both bays mixed.' } },
      { type: 'mc', q: 'The coloured rectangles are the leaves of a decision tree (axis-parallel splits). Which tree produces exactly this partition?',
        figure: figPartition, figureCaption: 'Partition of the (x₁, x₂) plane; each rectangle is shaded by the class it predicts.',
        options: ['Root x₂ &lt; 6: TRUE → (x₁ &lt; 4 ? A : B), FALSE → C', 'Root x₁ &lt; 4: TRUE → A, FALSE → (x₂ &lt; 6 ? C : B)', 'Root x₁ &lt; 6: TRUE → A, FALSE → (x₂ &lt; 4 ? B : C)', 'Root x₁ &lt; 4: TRUE → A, FALSE → (x₂ &lt; 6 ? B : C)'], answer: 3,
        explain: 'The full-height vertical line at x₁ = 4 must be the root split (it cuts the whole plane), and the horizontal line at x₂ = 6 only exists for x₁ ≥ 4, so it is the second split in the FALSE (right) child. Left of 4 is A; right of 4, below 6 is B and above 6 is C. Option 1 would also put the area x₁ &lt; 4, x₂ ≥ 6 into C; option 2 swaps B and C; option 3 uses the wrong thresholds.' },
      { type: 'mc', q: 'A tree was grown to depth 10 and then pruned step by step. Based on the curves, which maxdepth gives the best tree for new data?',
        figure: figDepthErrors, figureCaption: 'Training error and test error against tree depth (illustrative).',
        options: ['4', '2', '10 (the full tree, training error 0)', '0 (only the root)'], answer: 0,
        explain: 'Choose the size with the lowest error on new data: test error is minimal (≈ 0.18) at depth 4. Deeper trees keep lowering the training (apparent) error down to 0 at depth 10 but the test error rises again: overfitting. Depths 0–2 underfit (both errors high). This is the slide’s “best trade-off between tree size and performance”.',
        lens: { food: 'A menu with a rule for every past guest fits last month perfectly but serves new guests worse than a 4-level menu.', football: 'A playbook that scripts every quirk from last season’s film beats the old film but loses on Sunday.', moto: 'A diagnostic manual with an entry for every past job card is perfect on old cards and worse on new bikes.' } },
      { type: 'mc', q: 'Following the rule on this slide, which branch should be cut <b>first</b>?<br>Branch X: removing it raises the training errors by 9. Branch Y: removing it raises the training errors by 1.',
        slide: { ref: 'MDA_04 p. 21', title: 'Pruning', html: '<ul><li>use pruning to <em>avoid overfitting</em></li><li>idea: first grow the full (large and complex) tree; afterwards iteratively <em>“cut off” weak branches</em></li><li>always prune the branches that provide the <b>least additional predictive power</b></li><li>pruning increases the apparent (training) error rate, but the resulting model should generalize better to unseen data</li><li>once pruned to the root, select the tree with the best trade-off between tree size and performance</li><li>implementations of decision trees prune automatically</li></ul>' },
        options: ['Branch X, because large branches are the most complex', 'Branch Y, because it adds the least predictive power', 'Both at once, because pruning always removes two branches', 'Neither: pruning starts at the root'], answer: 1,
        explain: 'The weakest link goes first: branch Y only buys 1 correctly classified training observation, so removing it costs the least. Each cut increases the apparent error a little; the sequence continues to the root and the tree with the best size/performance trade-off is selected (in rpart via cp).',
        lens: { football: 'Cut the trick play that converted one third down all season before the base run game.', moto: 'Drop the manual page that fixed one bike before the page that fixed nine.' } },
      { type: 'num', q: 'Apply the tutorial’s loss to five toy cars: wt = 1.6, 1.9, 2.2, 3.4, 3.6 with mpg = 30, 32, 34, 15, 17. For the split <code>wt &lt; 2.8</code>, compute the total SSR.',
        slide: { ref: 'Tutorial 03&04, Ex. 1', title: 'Implementing the first split (mtcars, target mpg)', html: '<p><code>partition(X, s_var, s_val)</code> returns two logical vectors:</p><ul><li>R1: observations with <code>X[[s_var]] &lt; s_val</code></li><li>R2: observations with <code>X[[s_var]] &gt;= s_val</code></li></ul><p>A split is evaluated by the total sum of squared residuals, where ŷ<sub>R1</sub>, ŷ<sub>R2</sub> are the mean targets in each region:</p><div class="formula" data-tex="\\mathrm{SSR} = \\sum_{i:\\,x_i \\in R_1} (y_i - \\hat y_{R_1})^2 + \\sum_{i:\\,x_i \\in R_2} (y_i - \\hat y_{R_2})^2">SSR = Σ<sub>i∈R1</sub>(y<sub>i</sub> − ŷ<sub>R1</sub>)² + Σ<sub>i∈R2</sub>(y<sub>i</sub> − ŷ<sub>R2</sub>)²</div><p><code>loss_part(y, idx)</code> → <code>all_splits(X)</code> → <code>all_losses()</code> → <code>get_var_split()</code> → <code>get_first_split(X, y)</code></p>' },
        answer: 10, tolerance: 0.005,
        explain: 'R1 (wt &lt; 2.8): mpg 30, 32, 34 → mean 32 → SSR = 4 + 0 + 4 = 8. R2 (wt ≥ 2.8): mpg 15, 17 → mean 16 → SSR = 1 + 1 = 2. Total SSR = 10. get_first_split() computes this for every candidate midpoint of every feature and keeps the minimum (on the real mtcars: wt &lt; 2.26).',
        lens: { food: 'Each region predicts its average rating; SSR adds up how far every dish lands from its table’s average, squared.', football: 'Each group of drives is projected at its average yards; SSR sums the squared misses.' } }
    ],
    glossary: [
      { term: 'Decision tree', def: 'Model of nested binary decisions; each path root→leaf is a conjunction of feature tests, each leaf predicts a class (or mean).' },
      { term: 'Root node', def: 'Top node; the set of observations before the first decision.' },
      { term: 'Inner node', def: 'Node with a split (test on one feature) and two children.' },
      { term: 'Leaf (terminal node)', def: 'Node without further split; set of observations after the last decision; marked * in R output.' },
      { term: 'Depth', def: 'Number of edges from the root to a node (root = 0); tree depth = max leaf depth.' },
      { term: 'Split / split position s', def: 'A test “feature < value” (or category set) dividing node t into t_L and t_R.' },
      { term: 'Impurity i(t)', def: 'Measure of how mixed a node is; max when all classes equally likely, 0 when pure.' },
      { term: 'Gini impurity', def: '1 − Σ p̂ₜ²(Cₖ); criterion of CART.' },
      { term: 'Entropy', def: '−Σ p̂ₜ(Cₖ) log₂ p̂ₜ(Cₖ); criterion of C4.5 (information gain).' },
      { term: 'Misclassification impurity', def: '1 − maxₖ P(Cₖ); piecewise linear, less sensitive.' },
      { term: 'Impurity decrease Δi(s,t)', def: 'i(t) − |t_L|/|t|·i(t_L) − |t_R|/|t|·i(t_R); the best split maximizes it.' },
      { term: 'CART', def: 'Classification and Regression Trees (Breiman et al. 1984); binary splits, Gini; implemented in rpart.' },
      { term: 'C4.5', def: 'Tree algorithm using entropy / information gain.' },
      { term: 'CHAID', def: 'CHI-squared Automatic Interaction Detection; uses χ²-tests for splitting/stopping.' },
      { term: 'Recursive partitioning', def: 'Greedy top-down procedure: split a node, then apply the same procedure to each child.' },
      { term: 'minsplit / minbucket', def: 'rpart: minimal node size to attempt a split / minimal size of a leaf.' },
      { term: 'maxdepth', def: 'Maximal depth of any node in the tree.' },
      { term: 'cp (complexity parameter)', def: 'rpart: minimal relative improvement a split must bring; larger cp ⇒ smaller tree; used for pruning.' },
      { term: 'Pruning', def: 'Cutting weak branches from a fully grown tree to avoid overfitting (cost-complexity / weakest link).' },
      { term: 'Overfitting', def: 'Model learns training data by heart incl. noise; worse error on new data.' },
      { term: 'SSR', def: 'Sum of squared residuals around region means; split criterion of regression trees (“deviance” in print-outs).' },
      { term: 'Featureless learner', def: 'Baseline that ignores features; regression: predicts the training mean of the target.' },
      { term: 'Extreme aggregation', def: 'All observations in a partition receive the same prediction (majority class / mean).' }
    ]
  });
})();
