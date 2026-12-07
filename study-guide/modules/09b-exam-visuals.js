/* 09b-exam-visuals.js — augments the exam module (id 'exam') at load time with picture-based study material:
   a visual cheat sheet (12 poster diagrams), an interactive picture drill, [Visual] quiz questions and flashcards.
   Must be loaded AFTER modules/09-exam.js. Uses only the SG base API. */
(function () {
  'use strict';
  const m = SG.modules.find(x => x.id === 'exam');
  if (!m) return;
  const S = SG.svg, h = SG.h;
  const FS = 13;

  /* ------------------------------------------------------------ drawing helpers */
  function T(x, y, s, o = {}) {
    return S('text', {
      x, y, dy: '0.35em', 'font-size': o.size || FS, fill: o.fill || 'var(--ink)', 'text-anchor': o.anchor || 'middle',
      'font-weight': o.bold ? 700 : null, 'font-style': o.italic ? 'italic' : null,
      transform: o.rot ? `rotate(${o.rot} ${x} ${y})` : null
    }, s);
  }
  function L(x1, y1, x2, y2, o = {}) {
    return S('line', { x1, y1, x2, y2, stroke: o.c || 'var(--ink)', 'stroke-width': o.w || 2, 'stroke-dasharray': o.dash || null,
      'stroke-linecap': 'round', 'marker-end': o.arrow ? `url(#${o.arrow})` : null, 'data-draw': o.draw ? 1 : null });
  }
  function P(d, o = {}) {
    return S('path', { d, fill: o.fill || 'none', 'fill-opacity': o.fo != null ? o.fo : null, stroke: o.c || 'none', 'stroke-width': o.w || 2,
      'stroke-dasharray': o.dash || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
      'marker-end': o.arrow ? `url(#${o.arrow})` : null, 'data-draw': o.draw ? 1 : null });
  }
  function R(x, y, w, hh, o = {}) {
    return S('rect', { x, y, width: Math.max(0, w), height: Math.max(0, hh), rx: o.rx != null ? o.rx : 6, fill: o.fill || 'none',
      'fill-opacity': o.fo != null ? o.fo : null, stroke: o.c || 'none', 'stroke-width': o.w || 1.5, 'stroke-dasharray': o.dash || null });
  }
  function C(cx, cy, r, o = {}) {
    return S('circle', { cx, cy, r, fill: o.fill || 'var(--ink)', 'fill-opacity': o.fo != null ? o.fo : null, stroke: o.c || 'none', 'stroke-width': o.w || 1.5 });
  }
  function G(step, ...kids) { return S('g', { 'data-a': step }, kids); }
  function line(pts) { return pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' '); }
  let uid = 0;
  function arrows(s) {
    const d = S('defs'); s.appendChild(d); const cache = {};
    return c => {
      c = c || 'var(--ink)'; if (cache[c]) return cache[c];
      const id = 'xv' + (++uid);
      d.appendChild(S('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
        S('path', { d: 'M0,0 L10,5 L0,10 z', fill: c })));
      return (cache[c] = id);
    };
  }
  /** box with 1–2 lines of centred text */
  function box(cx, cy, w, hh, lines, o = {}) {
    const g = S('g', null, R(cx - w / 2, cy - hh / 2, w, hh, { fill: o.fill || 'var(--panel)', fo: o.fo, c: o.c || 'var(--ink)', w: o.w || 2, rx: o.rx != null ? o.rx : 8 }));
    lines = [].concat(lines);
    lines.forEach((t, i) => g.appendChild(T(cx, cy + (i - (lines.length - 1) / 2) * 16, t, { bold: i === 0 && !o.plain, fill: i === 0 ? 'var(--ink)' : 'var(--muted)' })));
    return g;
  }
  /** segment from box a to box b, clipped at both box edges */
  function clip(a, b, gap = 4) {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const ta = Math.min(a.w / 2 / Math.abs(dx || 1e-9), a.h / 2 / Math.abs(dy || 1e-9)) + gap / len;
    const tb = Math.min(b.w / 2 / Math.abs(dx || 1e-9), b.h / 2 / Math.abs(dy || 1e-9)) + gap / len;
    return [a.x + dx * ta, a.y + dy * ta, b.x - dx * tb, b.y - dy * tb];
  }
  const reduced = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };

  /** poster(title, remember, height, draw(s,W,H,A,narrow)) → viz object with a gentle draw-in animation on first view */
  function poster(title, remember, height, draw) {
    return {
      title, caption: '<b>Remember:</b> ' + remember,
      mount(el) {
        let played = false, io = null, tm = null;
        const f = SG.fig(el, (s, W, H) => {
          draw(s, W, H, arrows(s), W < 520);
          if (played || reduced()) return;
          const items = Array.from(s.querySelectorAll('[data-a]'));
          items.forEach(g => {
            const st = +g.getAttribute('data-a') || 0;
            g.style.opacity = '0'; g.style.transition = `opacity .5s ease ${(st * 0.35).toFixed(2)}s`;
            g.querySelectorAll('[data-draw]').forEach(p => {
              let len = 0; try { len = typeof p.getTotalLength === 'function' ? p.getTotalLength() : 0; } catch (e) { len = 0; }
              if (len > 0) { p.style.strokeDasharray = String(len); p.style.strokeDashoffset = String(len); p.style.transition = `stroke-dashoffset 1s ease ${(st * 0.35 + 0.1).toFixed(2)}s`; }
            });
          });
          const go = () => {
            if (played) return; played = true; if (io) io.disconnect();
            s.getBoundingClientRect();
            items.forEach(g => { g.style.opacity = '1'; g.querySelectorAll('[data-draw]').forEach(p => { p.style.strokeDashoffset = '0'; }); });
          };
          if (io) io.disconnect();
          if (typeof IntersectionObserver === 'function') { io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) go(); }, { threshold: 0.2 }); io.observe(s); }
          else { clearTimeout(tm); tm = setTimeout(go, 60); }
        }, { height, label: title });
        return () => { if (io) io.disconnect(); clearTimeout(tm); f.destroy(); };
      }
    };
  }

  /* ============================================================ 12 POSTERS */

  /* 1 — confusion matrix anatomy */
  function drawCM(s, W, H, A, n) {
    const x0 = n ? 64 : 78, y0 = 56, cw = n ? Math.min(110, (W - x0 - 14) / 2) : Math.min(120, (W - x0 - 270) / 2), ch = n ? 58 : 64;
    const bot = y0 + 2 * ch;
    s.appendChild(G(0,
      T(x0 + cw, y0 - 38, 'TRUE class', { bold: true, fill: 'var(--muted)' }),
      T(x0 + cw / 2, y0 - 16, 'True +'), T(x0 + 1.5 * cw, y0 - 16, 'True −'),
      T(x0 - 8, y0 + ch / 2, 'Pred +', { anchor: 'end' }), T(x0 - 8, y0 + 1.5 * ch, 'Pred −', { anchor: 'end' }),
      [[0, 0, 'TP', 'hit', 'good'], [1, 0, 'FP', 'false alarm', 'bad'], [0, 1, 'FN', 'miss', 'bad'], [1, 1, 'TN', 'correct no', 'good']].map(([c, r, lab, sub, k]) => {
        const cx = x0 + (c + 0.5) * cw, cy = y0 + (r + 0.5) * ch;
        return S('g', null, R(x0 + c * cw + 3, y0 + r * ch + 3, cw - 6, ch - 6, { fill: `var(--${k})`, fo: 0.15, c: `var(--${k})`, rx: 8 }),
          T(cx, cy - 9, lab, { bold: true, size: 16 }), T(cx, cy + 12, sub, { fill: 'var(--muted)' }));
      })));
    // TPR (left column) and FPR (right column) — labels under the columns with arrows up
    s.appendChild(G(1, R(x0 + 1, y0 + 1, cw - 2, 2 * ch - 2, { c: 'var(--c1)', w: 3, dash: '7 4' }),
      L(x0 + cw / 2, bot + 28, x0 + cw / 2, bot + 6, { c: 'var(--c1)', arrow: A('var(--c1)'), draw: true }),
      T(x0 + cw / 2, bot + 40, 'TPR = TP/(TP+FN)', { bold: true, fill: 'var(--c1)' }), T(x0 + cw / 2, bot + 58, 'of all truly +', { fill: 'var(--muted)' })));
    s.appendChild(G(2, R(x0 + cw + 4, y0 + 4, cw - 8, 2 * ch - 8, { c: 'var(--c4)', w: 3, dash: '3 4' }),
      L(x0 + 1.5 * cw, bot + 70, x0 + 1.5 * cw, bot + 6, { c: 'var(--c4)', arrow: A('var(--c4)'), draw: true }),
      T(x0 + 1.5 * cw, bot + 82, 'FPR = FP/(FP+TN)', { bold: true, fill: 'var(--c4)' }), T(x0 + 1.5 * cw, bot + 100, 'of all truly −', { fill: 'var(--muted)' })));
    const diag = L(x0 + cw / 2 + 14, y0 + ch / 2 + 10, x0 + 1.5 * cw - 14, y0 + 1.5 * ch - 10, { c: 'var(--good)', w: 2, dash: '4 4' });
    if (!n) {
      const fx = x0 + 2 * cw + 40;
      s.appendChild(G(3, R(x0 + 6, y0 + 6, 2 * cw - 12, ch - 12, { c: 'var(--c3)', w: 3 }),
        L(x0 + 2 * cw + 4, y0 + ch / 2, fx - 6, y0 + ch / 2, { c: 'var(--c3)', arrow: A('var(--c3)'), draw: true }),
        T(fx, y0 + ch / 2 - 9, 'Precision = TP/(TP+FP)', { anchor: 'start', bold: true, fill: 'var(--c3)' }),
        T(fx, y0 + ch / 2 + 10, 'top row: of all predicted +', { anchor: 'start', fill: 'var(--muted)' })));
      s.appendChild(G(4, diag, L(x0 + 2 * cw + 4, y0 + 1.5 * ch, fx - 6, y0 + 1.5 * ch, { c: 'var(--good)', arrow: A('var(--good)'), draw: true }),
        T(fx, y0 + 1.5 * ch - 9, 'Accuracy = (TP+TN)/n', { anchor: 'start', bold: true, fill: 'var(--good)' }),
        T(fx, y0 + 1.5 * ch + 10, 'the diagonal = all correct', { anchor: 'start', fill: 'var(--muted)' })));
      s.appendChild(G(5, T(fx, bot + 40, 'Layout as on the slides:', { anchor: 'start', fill: 'var(--muted)' }),
        T(fx, bot + 58, 'rows = predicted, cols = true', { anchor: 'start', fill: 'var(--muted)' })));
    } else {
      s.appendChild(G(3, R(x0 + 6, y0 + 6, 2 * cw - 12, ch - 12, { c: 'var(--c3)', w: 3 }),
        T(12, bot + 128, 'Precision = TP/(TP+FP)', { anchor: 'start', bold: true, fill: 'var(--c3)' }),
        T(12, bot + 146, 'top row: of all predicted +', { anchor: 'start', fill: 'var(--muted)' })));
      s.appendChild(G(4, diag, T(12, bot + 172, 'Accuracy = (TP+TN)/n (diagonal)', { anchor: 'start', bold: true, fill: 'var(--good)' })));
    }
  }

  /* 2 — ROC anatomy */
  function drawROC(s, W, H, A, n) {
    const padL = n ? 46 : 58, padT = 18, side = Math.max(120, Math.min(W - padL - (n ? 16 : 230), H - padT - (n ? 96 : 52)));
    const sx = v => padL + v * side, sy = v => padT + (1 - v) * side;
    const f = x => 1 - Math.pow(1 - x, 4);
    const pts = []; for (let i = 0; i <= 60; i++) { const x = i / 60; pts.push([sx(x), sy(f(x))]); }
    s.appendChild(G(0, L(sx(0), sy(0), sx(1), sy(0), { c: 'var(--muted)' }), L(sx(0), sy(0), sx(0), sy(1), { c: 'var(--muted)' }),
      T(sx(0.5), sy(0) + 28, n ? 'FPR = 1 − spec' : 'FPR = 1 − specificity'), T(padL - 30, sy(0.5), 'TPR = sensitivity', { rot: -90 }),
      T(sx(0), sy(0) + 12, '0', { fill: 'var(--muted)' }), T(sx(1), sy(0) + 12, '1', { fill: 'var(--muted)' }), T(sx(0) - 10, sy(1), '1', { fill: 'var(--muted)' })));
    s.appendChild(G(1, L(sx(0), sy(0), sx(1), sy(1), { c: 'var(--muted)', dash: '6 5' }), T(sx(0.7), sy(0.45), 'random: AUC 0.5', { fill: 'var(--muted)' })));
    s.appendChild(G(2, P(line(pts) + ` L${sx(1)},${sy(0)} L${sx(0)},${sy(0)} Z`, { fill: 'var(--c1)', fo: 0.13 }),
      P(line(pts), { c: 'var(--c1)', w: 3, draw: true }), T(sx(0.72), sy(0.2), 'AUC = 0.8 (area)', { bold: true, fill: 'var(--c1)' })));
    s.appendChild(G(3, C(sx(0), sy(1), 7, { fill: 'var(--good)' }), T(sx(0) + 14, sy(1), 'ideal (0, 1)', { anchor: 'start', bold: true, fill: 'var(--good)' })));
    const th = [[0.05, 'θ high'], [0.2, ''], [0.5, 'θ low']];
    s.appendChild(G(4, th.map(([x, lab]) => S('g', null, C(sx(x), sy(f(x)), 5.5, { fill: 'var(--accent)' }),
      lab ? T(sx(x) + 10, sy(f(x)) + 12, lab, { anchor: 'start', fill: 'var(--accent)', bold: true }) : null)),
      P(`M${sx(0.08)},${sy(f(0.08)) - 14} Q${sx(0.2)},${sy(f(0.3)) - 26} ${sx(0.42)},${sy(f(0.42)) - 12}`, { c: 'var(--accent)', w: 2, arrow: A('var(--accent)'), draw: true })));
    const notes = ['Each point = one threshold θ.', 'Lower θ → more predicted +', '→ TPR and FPR both rise.', '(0,0) = all −, (1,1) = all +'];
    if (!n) s.appendChild(G(5, notes.map((t, i) => T(sx(1) + 24, padT + 30 + i * 24, t, { anchor: 'start', fill: i ? 'var(--ink)' : 'var(--muted)' }))));
    else s.appendChild(G(5, T(12, sy(0) + 54, 'Each point = one threshold θ;', { anchor: 'start' }), T(12, sy(0) + 74, 'lower θ → TPR and FPR both rise.', { anchor: 'start' })));
  }

  /* 3 — sums of squares as real squares */
  const SSX = [1, 2, 3, 4, 5, 6], SSY = [1.4, 2.4, 2.2, 4.1, 3.6, 5.2];
  function lsFit(xs, ys) {
    const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) * (x - mx); });
    const b = sxy / sxx; return { b, a: my - b * mx, my };
  }
  function drawSS(s, W, H, A, n) {
    const fit = lsFit(SSX, SSY), yh = SSX.map(x => fit.a + fit.b * x), yb = fit.my;
    const sst = SSY.reduce((t, y) => t + (y - yb) ** 2, 0), ssr = yh.reduce((t, y) => t + (y - yb) ** 2, 0), sse = SSY.reduce((t, y, i) => t + (y - yh[i]) ** 2, 0);
    const kinds = [
      ['SSTot', 'Σ(yᵢ − ȳ)²', 'total variation', 'var(--c4)', i => [SSY[i], yb]],
      ['SSReg', 'Σ(ŷᵢ − ȳ)²', 'explained', 'var(--c1)', i => [yh[i], yb]],
      ['SSRes', 'Σ(yᵢ − ŷᵢ)²', 'unexplained', 'var(--bad)', i => [SSY[i], yh[i]]]];
    const panel = (px, py, pw, ph, k, step) => {
      const u = Math.min(pw / 7.6, ph / 6.2), X = x => px + x * u, Y = y => py + ph - y * u;
      const g = G(step, L(X(0), Y(0), X(7.2), Y(0), { c: 'var(--grid)', w: 1.5 }), L(X(0), Y(0), X(0), Y(6), { c: 'var(--grid)', w: 1.5 }),
        L(X(0.3), Y(yb), X(7), Y(yb), { c: 'var(--muted)', dash: '5 4', w: 1.5 }));
      SSX.forEach((x, i) => { const [a, b] = k[4](i), side = Math.abs(a - b) * u; g.appendChild(R(X(x), Y(Math.max(a, b)), side, side, { rx: 1, fill: k[3], fo: 0.22, c: k[3], w: 1.2 })); });
      if (k[0] !== 'SSTot') g.appendChild(L(X(0.4), Y(fit.a + fit.b * 0.4), X(6.8), Y(fit.a + fit.b * 6.8), { c: 'var(--c1)', w: 2.5 }));
      SSX.forEach((x, i) => g.appendChild(C(X(x), Y(SSY[i]), 4)));
      g.appendChild(T(X(7.2), Y(yb) - 10, 'ȳ', { fill: 'var(--muted)', anchor: 'end' }));
      return g;
    };
    if (!n) {
      const pw = (W - 40) / 3 - 12, ph = H - 128;
      kinds.forEach((k, i) => {
        const px = 20 + i * (pw + 18);
        s.appendChild(G(i, T(px + pw / 2, 16, k[0] + ' = ' + k[1], { bold: true, fill: k[3] }), T(px + pw / 2, 36, k[2], { fill: 'var(--muted)' })));
        s.appendChild(panel(px, 52, pw, ph, k, i));
      });
    } else {
      const ph = (H - 76) / 3 - 10, pw = 150;
      kinds.forEach((k, i) => {
        const py = 6 + i * (ph + 10);
        s.appendChild(panel(10, py, pw, ph, k, i));
        s.appendChild(G(i, T(pw + 24, py + ph / 2 - 20, k[0], { anchor: 'start', bold: true, fill: k[3] }), T(pw + 24, py + ph / 2, k[1], { anchor: 'start' }),
          T(pw + 24, py + ph / 2 + 20, k[2], { anchor: 'start', fill: 'var(--muted)' })));
      });
    }
    s.appendChild(G(3, T(W / 2, H - 46, `SSTot ${SG.fmt(sst, 2)} = SSReg ${SG.fmt(ssr, 2)} + SSRes ${SG.fmt(sse, 2)}`, { bold: true }),
      T(W / 2, H - 22, `R² = 1 − SSRes/SSTot = ${SG.fmt(1 - sse / sst, 3)}`, { fill: 'var(--muted)' })));
  }

  /* 4 — under/overfitting U-curve */
  const trainE = c => 0.08 + 0.62 * Math.exp(-3.2 * c), testE = c => 0.1 + 0.62 * Math.exp(-3.2 * c) + 0.5 * Math.pow(c, 2.4);
  const sweet = (() => { let b = 0, bv = 9; for (let i = 0; i <= 1000; i++) { const c = i / 1000, v = testE(c); if (v < bv) { bv = v; b = c; } } return b; })();
  function drawU(s, W, H, A, n) {
    const x0 = 46, x1 = W - (n ? 14 : 24), yT = 34, yB = H - 44;
    const sx = SG.scale([0, 1], [x0, x1]), sy = SG.scale([0, 0.85], [yB, yT]);
    const cur = fn => { const p = []; for (let i = 0; i <= 80; i++) { const c = i / 80; p.push([sx(c), sy(fn(c))]); } return line(p); };
    s.appendChild(G(0, R(x0, yT, sx(sweet) - x0 - 30, yB - yT, { fill: 'var(--c2)', fo: 0.07, rx: 0 }), R(sx(sweet) + 30, yT, x1 - sx(sweet) - 30, yB - yT, { fill: 'var(--bad)', fo: 0.07, rx: 0 }),
      L(x0, yB, x1, yB, { c: 'var(--muted)', arrow: A('var(--muted)') }), L(x0, yB, x0, yT - 10, { c: 'var(--muted)', arrow: A('var(--muted)') }),
      T((x0 + x1) / 2, yB + 24, 'model complexity →  (e.g. tree depth, 1/k)'), T(18, (yT + yB) / 2, 'error', { rot: -90 }),
      T(sx(0.13), yT - 14, 'underfitting', { bold: true, fill: 'var(--c2)' }), T(sx(0.86), yT - 14, 'overfitting', { bold: true, fill: 'var(--bad)' })));
    s.appendChild(G(1, P(cur(trainE), { c: 'var(--c1)', w: 3, draw: true }), T(sx(0.97), sy(trainE(0.97)) + 16, 'training error', { anchor: 'end', bold: true, fill: 'var(--c1)' })));
    s.appendChild(G(2, P(cur(testE), { c: 'var(--c4)', w: 3, draw: true }), T(sx(0.8), sy(testE(0.8)) - 16, 'test error', { anchor: 'end', bold: true, fill: 'var(--c4)' })));
    s.appendChild(G(3, L(sx(sweet), yB, sx(sweet), sy(testE(sweet)) - 26, { c: 'var(--good)', dash: '5 4' }), C(sx(sweet), sy(testE(sweet)), 6, { fill: 'var(--good)' }),
      T(sx(sweet), sy(testE(sweet)) - 38, 'sweet spot', { bold: true, fill: 'var(--good)' })));
    const gx = sx(0.93);
    s.appendChild(G(4, L(gx, sy(trainE(0.93)) - 4, gx, sy(testE(0.93)) + 6, { c: 'var(--accent)', arrow: A('var(--accent)') }), T(gx - 8, (sy(trainE(0.93)) + sy(testE(0.93))) / 2, 'gap', { anchor: 'end', bold: true, fill: 'var(--accent)' })));
  }

  /* 5 — decision tree anatomy + partition */
  function drawTree(s, W, H, A, n) {
    const tw = n ? W : W * 0.5, ty = 34, dy = n ? 76 : 96;
    const N = { root: { x: tw * 0.5, y: ty, w: 92, h: 34 }, a1: { x: tw * 0.22, y: ty + dy, w: 44, h: 34 }, in: { x: tw * 0.68, y: ty + dy, w: 92, h: 34 },
      b: { x: tw * 0.5, y: ty + 2 * dy, w: 44, h: 34 }, a2: { x: tw * 0.86, y: ty + 2 * dy, w: 44, h: 34 } };
    const edge = (a, b, lab, left) => { const [x1, y1, x2, y2] = clip(a, b, 2); return S('g', null, L(x1, y1, x2, y2, { c: 'var(--muted)', draw: true }),
      T((x1 + x2) / 2 + (left ? -8 : 8), (y1 + y2) / 2 - 4, lab, { anchor: left ? 'end' : 'start', fill: left ? 'var(--good)' : 'var(--bad)' })); };
    s.appendChild(G(0, box(N.root.x, N.root.y, 92, 34, 'x₁ < 4 ?', { c: 'var(--accent)' }), T(N.root.x - 54, N.root.y, 'root', { anchor: 'end', bold: true, fill: 'var(--accent)' }),
      T(4, N.root.y, 'depth 0', { anchor: 'start', fill: 'var(--muted)' })));
    s.appendChild(G(1, edge(N.root, N.a1, 'TRUE', true), edge(N.root, N.in, 'FALSE', false), box(N.a1.x, N.a1.y, 44, 34, 'A', { fill: 'var(--c1)', fo: 0.2, c: 'var(--c1)' }),
      box(N.in.x, N.in.y, 92, 34, 'x₂ < 3 ?', { c: 'var(--c5)' }), T(N.in.x - 50, N.in.y, 'inner node', { anchor: 'end', bold: true, fill: 'var(--c5)' }),
      T(N.a1.x, N.a1.y + 28, 'leaf', { bold: true, fill: 'var(--c1)' }), T(4, N.a1.y + (n ? 40 : 0), 'depth 1', { anchor: 'start', fill: 'var(--muted)' })));
    s.appendChild(G(2, edge(N.in, N.b, 'TRUE', true), edge(N.in, N.a2, 'FALSE', false), box(N.b.x, N.b.y, 44, 34, 'B', { fill: 'var(--c4)', fo: 0.2, c: 'var(--c4)' }),
      box(N.a2.x, N.a2.y, 44, 34, 'A', { fill: 'var(--c1)', fo: 0.2, c: 'var(--c1)' }), T(N.b.x, N.b.y + 28, 'leaf', { bold: true, fill: 'var(--c4)' }),
      T(4, N.b.y, 'depth 2', { anchor: 'start', fill: 'var(--muted)' }), T(tw / 2, N.b.y + (n ? 44 : 56), 'tree depth = 2 · size = 3 leaves', { fill: 'var(--muted)' })));
    // partition
    const size = n ? Math.min(W - 80, H - 304) : Math.min(W * 0.5 - 110, H - 90), px = n ? (W - size) / 2 + 10 : W * 0.5 + 44, py = n ? 272 : 30;
    const X = SG.scale([0, 10], [px, px + size]), Y = SG.scale([0, 10], [py + size, py]);
    const r = SG.rng(4), pts = []; for (let i = 0; i < 26; i++) { const a = r() * 10, b = r() * 10; pts.push([a, b, a < 4 || b >= 3 ? 'A' : 'B']); }
    s.appendChild(G(0, R(px, py, size, size, { c: 'var(--muted)', rx: 0 }), T(px + size / 2, py + size + 16, 'x₁'), T(px - 14, py + size / 2, 'x₂'),
      pts.map(p => C(X(p[0]), Y(p[1]), 3.5, { fill: p[2] === 'A' ? 'var(--c1)' : 'var(--c4)' }))));
    s.appendChild(G(1, R(X(0), Y(10), X(4) - X(0), size, { fill: 'var(--c1)', fo: 0.12, rx: 0 }), L(X(4), Y(0), X(4), Y(10), { c: 'var(--accent)', w: 3, draw: true }),
      T(X(2), Y(5), 'A', { bold: true, size: 18, fill: 'var(--c1)' }), T(X(4), py - 12, 'x₁ = 4', { fill: 'var(--accent)', bold: true })));
    s.appendChild(G(2, R(X(4), Y(10), X(10) - X(4), Y(3) - Y(10), { fill: 'var(--c1)', fo: 0.12, rx: 0 }), R(X(4), Y(3), X(10) - X(4), Y(0) - Y(3), { fill: 'var(--c4)', fo: 0.14, rx: 0 }),
      L(X(4), Y(3), X(10), Y(3), { c: 'var(--c5)', w: 3, draw: true }), T(X(7), Y(6.5), 'A', { bold: true, size: 18, fill: 'var(--c1)' }), T(X(7), Y(1.5), 'B', { bold: true, size: 18, fill: 'var(--c4)' }),
      T(X(10) + 4, Y(3), 'x₂ = 3', { anchor: 'start', fill: 'var(--c5)', bold: true })));
  }

  /* 6 — impurity curves */
  const gini = p => 2 * p * (1 - p), ent = p => (p <= 0 || p >= 1) ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p), mis = p => Math.min(p, 1 - p);
  function drawImp(s, W, H, A, n) {
    const x0 = 46, x1 = W - 16, yT = 38, yB = H - 48, sx = SG.scale([0, 1], [x0, x1]), sy = SG.scale([0, 1.05], [yB, yT]);
    const cur = fn => { const p = []; for (let i = 0; i <= 100; i++) p.push([sx(i / 100), sy(fn(i / 100))]); return line(p); };
    s.appendChild(G(0, L(x0, yB, x1, yB, { c: 'var(--muted)' }), L(x0, yB, x0, yT - 8, { c: 'var(--muted)' }), T((x0 + x1) / 2, yB + 26, 'p = share of class 1 in the node'),
      T(18, (yT + yB) / 2, 'impurity', { rot: -90 }), [0, 0.5, 1].map(v => T(sx(v), yB + 10, String(v), { fill: 'var(--muted)' })),
      [0.5, 1].map(v => T(x0 - 6, sy(v), String(v), { anchor: 'end', fill: 'var(--muted)' })), L(sx(0.5), yB, sx(0.5), sy(1.02), { c: 'var(--grid)', dash: '4 4' })));
    s.appendChild(G(1, P(cur(ent), { c: 'var(--c3)', w: 3, draw: true }), T(sx(0.5), sy(1) - 16, 'entropy (max 1)', { bold: true, fill: 'var(--c3)' })));
    s.appendChild(G(2, P(cur(gini), { c: 'var(--c1)', w: 3, draw: true }), T(sx(0.2), sy(0.47), 'Gini 2p(1−p)', { bold: true, fill: 'var(--c1)' })));
    s.appendChild(G(3, P(cur(mis), { c: 'var(--c4)', w: 3, draw: true }), T(sx(0.72), sy(0.09), n ? 'misclass. (tent)' : 'misclassification min(p, 1−p)', { bold: true, fill: 'var(--c4)' })));
    s.appendChild(G(4, C(sx(0), sy(0), 6, { fill: 'var(--good)' }), C(sx(1), sy(0), 6, { fill: 'var(--good)' }), T(sx(0) + 10, sy(0) - 14, 'pure = 0', { anchor: 'start', bold: true, fill: 'var(--good)' }),
      T(sx(0.5), sy(0.62), n ? 'both peak 0.5' : 'Gini & misclass. peak 0.5', { fill: 'var(--muted)' })));
  }

  /* 7 — holdout / k-fold CV / bootstrap */
  function bootRows() {
    const r = SG.rng(11), rows = [];
    for (let b = 0; b < 3; b++) { const cnt = Array(10).fill(0); for (let i = 0; i < 10; i++) cnt[Math.floor(r() * 10)]++; rows.push(cnt); }
    return rows;
  }
  const BOOT = bootRows();
  function cells(x, y, w, colors, texts, bh) {
    const bw = w / colors.length;
    return S('g', null, colors.map((c, i) => S('g', null, R(x + i * bw + 1, y, bw - 2, bh, { rx: 2, fill: c, fo: c === 'var(--c4)' ? 0.85 : 0.7 }),
      texts && texts[i] ? T(x + i * bw + bw / 2, y + bh / 2, texts[i], { size: 13, bold: true, fill: 'var(--panel)' }) : null)));
  }
  function drawRes(s, W, H, A, n) {
    const TR = 'var(--c1)', TE = 'var(--c4)';
    const blocks = [
      { t: 'Holdout', sub: ['one split, ratio 4/5', 'high variance'], rows: [Array.from({ length: 10 }, (_, i) => i < 8 ? TR : TE)] },
      { t: '5-fold CV', sub: ['each obs tested once', 'average the 5 errors'], rows: Array.from({ length: 5 }, (_, r) => Array.from({ length: 10 }, (_, i) => Math.floor(i / 2) === r ? TE : TR)) },
      { t: 'Bootstrap', sub: ['n draws with replacement', 'OOB ≈ 36.8 % = test'], rows: BOOT.map(c => c.map(k => k ? TR : TE)), txt: BOOT.map(c => c.map(k => k > 1 ? String(k) : '')) }];
    const bh = n ? 18 : 16, gap = n ? 22 : 21;
    if (!n) {
      const cw = (W - 64) / 3;
      blocks.forEach((b, k) => {
        const x = 16 + k * (cw + 16);
        s.appendChild(G(k, T(x + cw / 2, 16, b.t, { bold: true, size: 15 }), b.rows.map((row, r) => cells(x, 40 + r * gap, cw, row, b.txt && b.txt[r], bh)),
          b.sub.map((t, i) => T(x + cw / 2, 40 + b.rows.length * gap + 14 + i * 19, t, { fill: i ? 'var(--muted)' : 'var(--ink)' }))));
      });
    } else {
      let y = 12;
      blocks.forEach((b, k) => {
        const g = G(k, T(12, y, b.t, { anchor: 'start', bold: true, size: 15 }), T(W - 12, y, b.sub[0], { anchor: 'end', fill: 'var(--muted)' }));
        b.rows.forEach((row, r) => g.appendChild(cells(12, y + 16 + r * gap, W - 24, row, b.txt && b.txt[r], bh)));
        y += 16 + b.rows.length * gap + 6;
        g.appendChild(T(12, y, b.sub[1], { anchor: 'start', fill: 'var(--muted)' })); y += 28;
        s.appendChild(g);
      });
    }
    const ly = H - 16;
    s.appendChild(G(3, R(16, ly - 8, 16, 16, { rx: 2, fill: TR, fo: 0.7 }), T(38, ly, 'train / in-bag (digit = drawn k×)', { anchor: 'start' }),
      R(16, ly - 32, 16, 16, { rx: 2, fill: TE, fo: 0.85 }), T(38, ly - 24, 'test / out-of-bag (OOB)', { anchor: 'start' })));
  }

  /* 8 — mlr3 object flow */
  function drawMlr3(s, W, H, A, n) {
    const nodes = [['Task', 'tsk()', 'var(--c1)'], ['Learner', 'lrn()', 'var(--c2)'], ['$train()', 'fills $model', 'var(--c3)'], ['learner$model', 'fitted model', 'var(--c3)'],
      ['$predict()', 'task or newdata', 'var(--c5)'], ['Prediction', 'truth, response', 'var(--c5)'], ['$score()', '→ one number', 'var(--c6)'], ['Measure', 'msr()', 'var(--c6)']];
    let pos;
    if (!n) {
      const cw = (W - 20) / 4, bw = cw - 24, bh = 52, r1 = 78, r2 = 224;
      const grid = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [2, 1], [1, 1], [0, 1]];
      pos = grid.map(([c, r]) => ({ x: 10 + cw * (c + 0.5), y: r ? r2 : r1, w: bw, h: bh }));
    } else {
      const bw = Math.min(230, W - 100), cx = W / 2 + 22;
      pos = nodes.map((_, i) => ({ x: cx, y: 24 + i * 46, w: bw, h: 32 }));
    }
    const ed = (a, b, c, step) => { const [x1, y1, x2, y2] = clip(pos[a], pos[b], 3); return G(step, L(x1, y1, x2, y2, { c, w: 2.5, arrow: A(c), draw: true })); };
    nodes.forEach((nd, i) => s.appendChild(G(i < 2 ? 0 : i < 4 ? 1 : i < 6 ? 2 : 3,
      n ? box(pos[i].x, pos[i].y, pos[i].w, pos[i].h, nd[0] + '  ·  ' + nd[1], { c: nd[2], plain: false }) : box(pos[i].x, pos[i].y, pos[i].w, pos[i].h, [nd[0], nd[1]], { c: nd[2] }))));
    const a = pos[0], t = pos[2];
    if (!n) s.appendChild(G(1, P(`M${a.x},${a.y - a.h / 2 - 3} C${a.x},${a.y - 64} ${t.x},${t.y - 64} ${t.x},${t.y - t.h / 2 - 4}`, { c: 'var(--c1)', w: 2.5, arrow: A('var(--c1)'), draw: true }),
      T((a.x + t.x) / 2, a.y - 68, 'task (+ row_ids)', { fill: 'var(--c1)' })));
    else s.appendChild(G(1, P(`M${a.x - a.w / 2 - 2},${a.y} C${a.x - a.w / 2 - 40},${a.y} ${t.x - t.w / 2 - 40},${t.y} ${t.x - t.w / 2 - 4},${t.y}`, { c: 'var(--c1)', w: 2.5, arrow: A('var(--c1)'), draw: true })));
    s.appendChild(ed(1, 2, 'var(--c2)', 1)); s.appendChild(ed(2, 3, 'var(--c3)', 1)); s.appendChild(ed(3, 4, 'var(--c3)', 2));
    s.appendChild(ed(4, 5, 'var(--c5)', 2)); s.appendChild(ed(5, 6, 'var(--c5)', 3)); s.appendChild(ed(7, 6, 'var(--c6)', 3));
    if (!n) s.appendChild(G(4, T(W / 2, H - 46, 'R6 objects: $train() changes the learner in place (fills learner$model).', { fill: 'var(--muted)' }),
      T(W / 2, H - 24, '$predict_newdata(df) → truth is NA → nothing to $score().', { fill: 'var(--muted)' })));
  }

  /* 9 — evolutionary loop */
  function drawEA(s, W, H, A, n) {
    const cx = W / 2, cy = H / 2 - 14, rx = n ? W / 2 - 62 : Math.min(W / 2 - 100, 250), ry = H / 2 - 74, bw = n ? 112 : 132, bh = 44;
    const V = 'var(--c2)', SEL = 'var(--c3)', EV = 'var(--c1)';
    const lab = [[['select parents'], SEL], [['recombine'], V], [['mutate'], V], [['evaluate', 'offspring'], EV], [['survivors', '(μ+λ) | (μ,λ)'], SEL], [['terminate?'], 'var(--accent)']];
    const pos = lab.map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 3; return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), w: bw, h: bh }; });
    const ctr = { x: cx, y: cy, w: n ? 112 : 128, h: 44 };
    s.appendChild(G(0, box(ctr.x, ctr.y, ctr.w, ctr.h, ['init μ random', '+ evaluate'], { c: EV, plain: true }), (() => { const [a, b, c, d] = clip(ctr, pos[0], 3); return L(a, b, c, d, { c: EV, arrow: A(EV), draw: true }); })()));
    lab.forEach((l, i) => {
      const nx = (i + 1) % 6, [a, b, c, d] = clip(pos[i], pos[nx], 4);
      s.appendChild(G(i + 1, box(pos[i].x, pos[i].y, bw, bh, l[0], { c: l[1], plain: l[0].length > 1 && i === 4 ? false : false }),
        L(a, b, c, d, { c: 'var(--muted)', w: 2.5, arrow: A('var(--muted)'), draw: true }),
        i === 5 ? T((a + c) / 2 + 10, (b + d) / 2 + 4, 'no', { anchor: 'start', bold: true, fill: 'var(--accent)' }) : null));
    });
    s.appendChild(G(7, T(pos[5].x - 6, pos[5].y - 36, 'yes → stop', { bold: true, fill: 'var(--accent)' })));
    s.appendChild(G(7, T(W / 2, H - 42, 'variation (recombine, mutate) = exploration', { fill: V, bold: true }),
      T(W / 2, H - 20, 'selection = exploitation · elitism only in (μ+λ)', { fill: SEL, bold: true })));
  }

  /* 10 — grid vs random search */
  const GRIDP = [1 / 6, 0.5, 5 / 6].flatMap(a => [1 / 6, 0.5, 5 / 6].map(b => [a, b]));
  const RANDP = [[0.08, 0.7], [0.27, 0.2], [0.35, 0.9], [0.49, 0.45], [0.58, 0.12], [0.66, 0.62], [0.74, 0.33], [0.88, 0.8], [0.95, 0.5]];
  const perf = x => Math.exp(-Math.pow((x - 0.68) / 0.1, 2));
  function drawGR(s, W, H, A, n) {
    const blocks = [['Grid search', GRIDP, '3 distinct values tried'], ['Random search', RANDP, '9 distinct values tried']];
    const sz = n ? Math.min(W - 80, (H - 2 * 100) / 2) : Math.min((W - 130) / 2, H - 140);
    blocks.forEach((b, k) => {
      const px = n ? (W - sz) / 2 + 12 : 46 + k * (sz + 70), py = n ? 26 + k * (sz + 100) : 28;
      const X = SG.scale([0, 1], [px, px + sz]), Y = SG.scale([0, 1], [py + sz, py]), sy0 = py + sz + 46;
      const cur = []; for (let i = 0; i <= 60; i++) cur.push([X(i / 60), sy0 - 26 * perf(i / 60)]);
      const best = b[1].reduce((m2, p) => perf(p[0]) > perf(m2[0]) ? p : m2, b[1][0]);
      s.appendChild(G(0, T(px + sz / 2, py - 14, b[0], { bold: true, size: 15 }), R(px, py, sz, sz, { c: 'var(--muted)', rx: 0 }),
        T(px - 12, py + sz / 2, 'unimportant HP', { rot: -90, fill: 'var(--muted)' })));
      s.appendChild(G(1 + k, b[1].map(p => C(X(p[0]), Y(p[1]), 6, { fill: 'var(--c1)' }))));
      s.appendChild(G(3, b[1].map(p => L(X(p[0]), Y(p[1]) + 7, X(p[0]), sy0, { c: 'var(--muted)', w: 1, dash: '3 3' })),
        L(px, sy0, px + sz, sy0, { c: 'var(--muted)' }), P(line(cur), { c: 'var(--c4)', w: 2.5, draw: true }),
        b[1].map(p => C(X(p[0]), sy0, 3.5, { fill: 'var(--ink)' })), C(X(best[0]), sy0 - 26 * perf(best[0]), 6, { fill: 'var(--good)' }),
        T(px + sz / 2, sy0 + 18, 'important HP → ' + b[2], { fill: 'var(--ink)' })));
    });
  }

  /* 11 — nested resampling */
  function drawNested(s, W, H, A, n) {
    const x0 = 16, bw = W - 32, OT = 'var(--c4)', OTR = 'var(--c1)', IT = 'var(--c2)', IV = 'var(--c3)', bh = 20;
    s.appendChild(G(0, T(x0, 14, 'Outer loop (3-fold CV): estimate performance', { anchor: 'start', bold: true })));
    let y = 34;
    const seg = (x, w, c, fo) => R(x + 1, 0, w - 2, bh, { rx: 3, fill: c, fo: fo || 0.75 });
    for (let f = 0; f < 3; f++) {
      const g = G(f === 0 ? 1 : 3, T(x0, y + 6, 'outer fold ' + (f + 1), { anchor: 'start', fill: 'var(--muted)' }));
      const bar = S('g', { transform: `translate(0 ${y + 18})` });
      for (let k = 0; k < 3; k++) bar.appendChild(seg(x0 + k * bw / 3, bw / 3, k === f ? OT : OTR));
      bar.appendChild(T(x0 + (f + 0.5) * bw / 3, bh / 2, 'test', { bold: true, fill: 'var(--panel)' }));
      g.appendChild(bar); s.appendChild(g);
      y += 18 + bh + 8;
      if (f === 0) {
        const ix = x0 + bw / 3, iw = 2 * bw / 3;
        const gi = G(2, T(ix + 6, y + 6, 'inner 3-fold CV on the outer train part: tune λ', { anchor: n ? 'start' : 'start', fill: 'var(--c3)', bold: true, size: 13 }));
        if (n) gi.lastChild.textContent = 'inner CV: tune λ';
        for (let r = 0; r < 3; r++) {
          const row = S('g', { transform: `translate(0 ${y + 18 + r * (bh + 4)})` });
          for (let k = 0; k < 3; k++) row.appendChild(seg(ix + k * iw / 3, iw / 3, k === r ? IV : IT, 0.7));
          gi.appendChild(row);
        }
        gi.appendChild(L(ix, y - 6, ix, y + 18 + 3 * (bh + 4) - 4, { c: 'var(--c3)', w: 2, dash: '4 3' }));
        s.appendChild(gi);
        y += 18 + 3 * (bh + 4) + 12;
      } else { s.appendChild(G(3, T(x0 + bw / 3 + 4, y - 2, '(same inner CV inside)', { anchor: 'start', fill: 'var(--muted)' }))); y += 16; }
    }
    const items = [[OT, 'outer test'], [OTR, 'outer train'], [IT, 'inner train'], [IV, 'inner validation']];
    const per = n ? 2 : 4, iw2 = (W - 32) / per;
    s.appendChild(G(4, items.map(([c, t], i) => S('g', null, R(x0 + (i % per) * iw2, y + 4 + Math.floor(i / per) * 24, 16, 16, { rx: 2, fill: c, fo: 0.75 }),
      T(x0 + (i % per) * iw2 + 22, y + 12 + Math.floor(i / per) * 24, t, { anchor: 'start' }))),
      T(x0, H - 16, n ? 'auto_tuner() inside resample()' : 'Inner loop never sees the outer test fold · auto_tuner() inside resample()', { anchor: 'start', bold: true, fill: 'var(--accent)' })));
  }

  /* 12 — successive halving bracket (η = 2, R = 8) */
  function drawSH(s, W, H, A, n) {
    const cw = (W - 20) / 4, top = 58, area = H - top - 74, slot = area / 8, th = Math.min(slot - 5, 20);
    for (let st = 0; st < 4; st++) {
      const nn = 8 >> st, r = 1 << st, x = 10 + st * cw, len = Math.max(7, r / 8 * (cw - 30));
      const g = G(st, T(x + cw / 2, 14, 'n = ' + nn + (n ? '' : nn > 1 ? ' configs' : ' config'), { bold: true }), T(x + cw / 2, 34, (n ? 'r = ' : 'budget r = ') + r, { fill: 'var(--muted)' }));
      for (let i = 0; i < nn; i++) {
        const keep = st === 3 || i < nn / 2, yy = top + i * slot + (slot - th) / 2;
        g.appendChild(R(x + 8, yy, len, th, { rx: 3, fill: st === 3 ? 'var(--good)' : 'var(--c1)', fo: keep ? 0.85 : 0.2, c: keep ? 'none' : 'var(--c1)', dash: keep ? null : '3 3' }));
        if (!keep) g.appendChild(T(x + 14 + len, yy + th / 2, '✕', { anchor: 'start', fill: 'var(--bad)', bold: true }));
      }
      if (st === 3) g.appendChild(T(x + cw / 2, top + slot + 10, 'winner', { bold: true, fill: 'var(--good)' }));
      s.appendChild(g);
    }
    s.appendChild(G(4, T(W / 2, H - 44, 'η = 2: keep the top 1/η, multiply budget by η', { bold: true }),
      T(W / 2, H - 20, n ? 'Hyperband = several brackets' : 'Hyperband = several such brackets (s = 3, 2, 1, 0)', { fill: 'var(--muted)' })));
  }

  const POSTERS = [
    poster('Confusion matrix anatomy', 'columns = truth → TPR & FPR; rows = prediction → precision; diagonal → accuracy.', 380, drawCM),
    poster('ROC curve anatomy', 'one point per threshold; top-left is ideal, the diagonal is random (AUC 0.5).', 400, drawROC),
    poster('SSTot = SSReg + SSRes as real squares', 'total squares = explained squares + residual squares (least squares with intercept).', 420, drawSS),
    poster('Under- vs overfitting: the U-curve', 'training error only falls; test error is U-shaped. Pick complexity by test error.', 330, drawU),
    poster('Decision tree anatomy = axis-parallel boxes', 'every split is one axis-parallel cut; each leaf is one rectangle with one prediction.', 440, drawTree),
    poster('Impurity curves for two classes', 'all are 0 when pure and peak at p = 0.5; entropy is highest, misclassification is a tent.', 330, drawImp),
    poster('Holdout vs k-fold CV vs bootstrap', 'CV tests each observation once; bootstrap draws with replacement and tests on the ≈36.8 % OOB.', 440, drawRes),
    poster('The mlr3 object flow', 'Task + Learner → $train() → $model → $predict() → Prediction → $score(Measure).', 400, drawMlr3),
    poster('The evolutionary loop', 'init → [select parents → recombine → mutate → evaluate → survivors → terminate?] repeat.', 440, drawEA),
    poster('Grid vs random search', 'random search tries more distinct values of the important hyperparameter.', 480, drawGR),
    poster('Nested resampling', 'inner CV tunes, outer CV estimates; the outer test fold is never used for tuning.', 400, drawNested),
    poster('Successive halving bracket', 'many configs on a small budget, cut the worst, give survivors more budget.', 380, drawSH)
  ];

  /* ============================================================ VISUAL DRILLS */
  function panels(W, k, top = 30, bottom = 10, H = 260) {
    const gap = 12, w = (W - 20 - gap * (k - 1)) / k;
    return Array.from({ length: k }, (_, i) => ({ x: 10 + i * (w + gap), y: top, w, h: H - top - bottom, lab: String.fromCharCode(65 + i) }));
  }
  function frame(s, p) { s.appendChild(R(p.x, p.y, p.w, p.h, { c: 'var(--grid)', rx: 6 })); s.appendChild(T(p.x + p.w / 2, p.y - 14, p.lab, { bold: true, size: 16, fill: 'var(--accent)' })); }
  const FX = [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5], FY = [1.2, 2.6, 3.1, 2.4, 2.0, 2.9, 4.2, 4.6];
  function fitPanel(s, p, kind) {
    frame(s, p);
    const X = SG.scale([0, 8], [p.x + 8, p.x + p.w - 8]), Y = SG.scale([0, 5.5], [p.y + p.h - 8, p.y + 8]);
    FX.forEach((x, i) => s.appendChild(C(X(x), Y(FY[i]), 4)));
    let pts = [];
    if (kind === 'line') { const f = lsFit(FX, FY); pts = [[X(0.2), Y(f.a + f.b * 0.2)], [X(7.8), Y(f.a + f.b * 7.8)]]; }
    else if (kind === 'smooth') { for (let i = 0; i <= 40; i++) { const x = 0.2 + i / 40 * 7.6; pts.push([X(x), Y(1.6 + 0.38 * x + 0.5 * Math.sin(x * 0.9))]); } }
    else { pts = [[X(0.2), Y(0.6)]].concat(FX.map((x, i) => [X(x), Y(FY[i])])).concat([[X(7.8), Y(5.4)]]); for (let i = pts.length - 2; i > 0; i--) pts.splice(i, 0, [(pts[i][0] + pts[i - 1][0]) / 2, pts[i][1] + (i % 2 ? -18 : 18)]); }
    s.appendChild(P(line(pts), { c: 'var(--c4)', w: 2.5 }));
  }
  function rocPanel(s, p, curves) {
    const sz = Math.min(p.w, p.h), X = SG.scale([0, 1], [p.x + (p.w - sz) / 2, p.x + (p.w + sz) / 2]), Y = SG.scale([0, 1], [p.y + p.h, p.y + p.h - sz]);
    s.appendChild(R(X(0), Y(1), sz, sz, { c: 'var(--grid)', rx: 0 }));
    s.appendChild(L(X(0), Y(0), X(1), Y(1), { c: 'var(--muted)', dash: '5 4' }));
    curves.forEach(([lab, k, col, tx]) => {
      const pts = []; for (let i = 0; i <= 40; i++) { const x = i / 40; pts.push([X(x), Y(1 - Math.pow(1 - x, k))]); }
      s.appendChild(P(line(pts), { c: col, w: 3 })); s.appendChild(T(X(tx), Y(1 - Math.pow(1 - tx, k)) - 14, lab, { bold: true, size: 16, fill: col }));
    });
    s.appendChild(T(X(0.5), Y(0) + 12, 'FPR', { fill: 'var(--muted)' }));
  }
  function partPanel(s, p, kind) {
    frame(s, p);
    const X = SG.scale([0, 1], [p.x, p.x + p.w]), Y = SG.scale([0, 1], [p.y + p.h, p.y]);
    const col = c => c ? 'var(--c1)' : 'var(--c4)';
    if (kind === 'tree') {
      [[0, 0, 0.4, 1, 1], [0.4, 0, 1, 0.55, 0], [0.4, 0.55, 0.75, 1, 1], [0.75, 0.55, 1, 1, 0]].forEach(([a, b, c, d, k]) =>
        s.appendChild(R(X(a), Y(d), X(c) - X(a), Y(b) - Y(d), { rx: 0, fill: col(k), fo: 0.3, c: 'var(--panel)', w: 1 })));
    } else if (kind === 'knn') {
      const r = SG.rng(5), seeds = Array.from({ length: 16 }, () => [r(), r(), r() < 0.5 ? 1 : 0]), g = 14;
      for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
        const cx = (i + 0.5) / g, cy = (j + 0.5) / g; let best = 9, cls = 0;
        seeds.forEach(sd => { const d = (sd[0] - cx) ** 2 + (sd[1] - cy) ** 2; if (d < best) { best = d; cls = sd[2]; } });
        s.appendChild(R(X(i / g), Y((j + 1) / g), p.w / g + 0.5, p.h / g + 0.5, { rx: 0, fill: col(cls), fo: 0.3 }));
      }
      seeds.forEach(sd => s.appendChild(C(X(sd[0]), Y(sd[1]), 3, { fill: col(sd[2]) })));
    } else {
      s.appendChild(P(`M${X(0)},${Y(0)} L${X(1)},${Y(0)} L${X(0)},${Y(1)} Z`, { fill: col(1), fo: 0.3 }));
      s.appendChild(P(`M${X(1)},${Y(1)} L${X(1)},${Y(0)} L${X(0)},${Y(1)} Z`, { fill: col(0), fo: 0.3 }));
    }
  }
  function resPanel(s, p, kind) {
    frame(s, p);
    const TR = 'var(--c1)', TE = 'var(--c4)', bh = 13, gap = 17, x = p.x + 6, w = p.w - 12;
    let rows, txt = null;
    if (kind === 'cv') rows = Array.from({ length: 5 }, (_, r) => Array.from({ length: 10 }, (_, i) => Math.floor(i / 2) === r ? TE : TR));
    else if (kind === 'boot') { rows = BOOT.map(c => c.map(k => k ? TR : TE)); txt = BOOT.map(c => c.map(k => k > 1 ? String(k) : '')); }
    else rows = [Array.from({ length: 10 }, (_, i) => i < 8 ? TR : TE)];
    rows.forEach((row, r) => s.appendChild(cells(x, p.y + 12 + r * gap, w, row, p.w > 150 && txt ? txt[r] : null, bh)));
  }
  function splitPanel(s, p, l, r) {
    frame(s, p);
    const cx = p.x + p.w / 2, nb = (x, y, a, b) => box(x, y, Math.min(70, p.w / 2 - 6), 30, a + '● ' + b + '○', { plain: true, c: 'var(--muted)' });
    s.appendChild(nb(cx, p.y + 34, 4, 4));
    const lx = p.x + p.w * 0.27, rx = p.x + p.w * 0.73;
    s.appendChild(L(cx, p.y + 50, lx, p.y + p.h - 68, { c: 'var(--muted)' })); s.appendChild(L(cx, p.y + 50, rx, p.y + p.h - 68, { c: 'var(--muted)' }));
    s.appendChild(nb(lx, p.y + p.h - 50, l[0], l[1])); s.appendChild(nb(rx, p.y + p.h - 50, r[0], r[1]));
  }
  function curvePanel(s, p, fns) {
    frame(s, p);
    const X = SG.scale([0, 1], [p.x + 8, p.x + p.w - 8]), Y = SG.scale([0, 1.05], [p.y + p.h - 8, p.y + 26]);
    fns.forEach(([lab, fn, col, tx]) => {
      const pts = []; for (let i = 0; i <= 80; i++) pts.push([X(i / 80), Y(fn(i / 80))]);
      s.appendChild(P(line(pts), { c: col, w: 3 })); s.appendChild(T(X(tx), Y(fn(tx)) - 14, lab, { bold: true, size: 16, fill: col }));
    });
  }
  function cmPanel(s, W, H, hi) {
    const cw = Math.min(110, (W - 100) / 2), ch = 70, x0 = (W - 2 * cw) / 2 + 20, y0 = 54;
    s.appendChild(T(x0 + cw / 2, y0 - 16, 'True +')); s.appendChild(T(x0 + 1.5 * cw, y0 - 16, 'True −'));
    s.appendChild(T(x0 - 8, y0 + ch / 2, 'Pred +', { anchor: 'end' })); s.appendChild(T(x0 - 8, y0 + 1.5 * ch, 'Pred −', { anchor: 'end' }));
    [['TP', 0, 0], ['FP', 1, 0], ['FN', 0, 1], ['TN', 1, 1]].forEach(([l, c, r]) => {
      const on = hi.includes(l);
      s.appendChild(R(x0 + c * cw + 3, y0 + r * ch + 3, cw - 6, ch - 6, { fill: on ? 'var(--accent)' : 'var(--grid)', fo: on ? 0.3 : 0.25, c: on ? 'var(--accent)' : 'none', w: 3 }));
      s.appendChild(T(x0 + (c + 0.5) * cw, y0 + (r + 0.5) * ch, l, { bold: true, size: 16 }));
    });
  }
  function shPanel(s, p, stages) {
    frame(s, p);
    const sw = (p.w - 8) / stages.length, slot = (p.h - 16) / 8;
    stages.forEach(([nn, r], st) => { for (let i = 0; i < nn; i++) s.appendChild(R(p.x + 4 + st * sw + 2, p.y + 8 + i * slot + 1, Math.max(3, r / 8 * (sw - 6)), Math.max(2, slot - 3), { rx: 1, fill: 'var(--c1)', fo: 0.8 })); });
  }
  function ptsPanel(s, p, pts) {
    frame(s, p);
    const sz = Math.min(p.w, p.h) - 16, X = SG.scale([0, 1], [p.x + (p.w - sz) / 2, p.x + (p.w + sz) / 2]), Y = SG.scale([0, 1], [p.y + 8 + sz, p.y + 8]);
    pts.forEach(q => s.appendChild(C(X(q[0]), Y(q[1]), 5, { fill: 'var(--c1)' })));
    s.appendChild(T(p.x + p.w / 2, p.y + p.h - 2, 'important HP →', { fill: 'var(--muted)' }));
  }

  const DRILLS = [
    { q: 'Which fit is <b>overfitting</b>?', options: ['A', 'B', 'C'], answer: 2,
      explain: 'C passes through every training point, so it learned the noise "by heart". A is too simple (underfitting); B follows the general pattern.',
      draw(s, W) { const ps = panels(W, 3); fitPanel(s, ps[0], 'line'); fitPanel(s, ps[1], 'smooth'); fitPanel(s, ps[2], 'wiggle'); } },
    { q: 'Which classifier has the <b>better ROC curve</b> (larger AUC)?', options: ['A', 'B', 'Both are equal', 'Neither beats random'], answer: 1,
      explain: 'B bends closer to the top-left corner (0,1), so it covers more area. A is closer to the diagonal (random, AUC 0.5).',
      draw(s, W, H) { rocPanel(s, { x: 20, y: 10, w: W - 40, h: H - 34 }, [['A', 1.6, 'var(--c4)', 0.55], ['B', 6, 'var(--c1)', 0.2]]); } },
    { q: 'Which partition was produced by a <b>decision tree</b>?', options: ['A', 'B', 'C'], answer: 0,
      explain: 'Trees only make axis-parallel splits, so their regions are rectangles (A). B is a jagged 1-NN-style boundary, C a single oblique (linear) boundary.',
      draw(s, W) { const ps = panels(W, 3); partPanel(s, ps[0], 'tree'); partPanel(s, ps[1], 'knn'); partPanel(s, ps[2], 'linear'); } },
    { q: 'Which resampling diagram is the <b>bootstrap</b>? (blue = train, orange = test)', options: ['A', 'B', 'C'], answer: 1,
      explain: 'B draws with replacement: some observations appear several times (digits) and the never-drawn ones (out-of-bag) are the test set. A is 5-fold CV, C is holdout.',
      draw(s, W) { const ps = panels(W, 3, 30, 60); resPanel(s, ps[0], 'cv'); resPanel(s, ps[1], 'boot'); resPanel(s, ps[2], 'holdout'); } },
    { q: 'Parent node: 4● 4○. Which split has the <b>lower weighted Gini</b> impurity?', options: ['A', 'B', 'They are equal'], answer: 1,
      explain: 'A: both children 3:1 → Gini 0.375 each → weighted 0.375. B: left 4:2 → Gini 0.444 × 6/8 = 0.333, right pure → 0. B is lower (bigger Δi).',
      draw(s, W) { const ps = panels(W, 2); splitPanel(s, ps[0], [3, 1], [1, 3]); splitPanel(s, ps[1], [4, 2], [0, 2]); } },
    { q: 'Two-class impurity curves. Which one is <b>entropy</b>?', options: ['A', 'B', 'C'], answer: 0,
      explain: 'Entropy is the highest curve with maximum 1 at p = 0.5. B is Gini (max 0.5, smooth), C is misclassification (piecewise linear tent).',
      draw(s, W, H) { curvePanel(s, { x: 20, y: 30, w: W - 40, h: H - 40, lab: '' }, [['A', ent, 'var(--c3)', 0.5], ['B', gini, 'var(--c1)', 0.2], ['C', mis, 'var(--c4)', 0.82]]); } },
    { q: 'Error vs model complexity. Which curve is the <b>test</b> error?', options: ['A', 'B', 'Both could be'], answer: 1,
      explain: 'Test error is U-shaped: it falls, then rises again when the model overfits. Training error (A) only falls with complexity.',
      draw(s, W, H) { curvePanel(s, { x: 20, y: 30, w: W - 40, h: H - 40, lab: '' }, [['A', c => trainE(c), 'var(--c1)', 0.9], ['B', c => testE(c), 'var(--c4)', 0.92]]); } },
    { q: 'The highlighted cells form the <b>denominator</b> of which metric?', options: ['Recall (TPR)', 'Precision', 'FPR', 'Specificity'], answer: 1,
      explain: 'TP + FP is the top row = all predicted positives, the denominator of precision = TP/(TP+FP).',
      draw(s, W, H) { cmPanel(s, W, H, ['TP', 'FP']); } },
    { q: 'Bars = configurations, length = budget, columns = stages. Which picture is <b>successive halving</b>?', options: ['A', 'B', 'C'], answer: 0,
      explain: 'A starts many configurations on a small budget and keeps halving them while doubling the budget. B evaluates all at full budget (plain random search); C is one config getting more budget.',
      draw(s, W) { const ps = panels(W, 3); shPanel(s, ps[0], [[8, 1], [4, 2], [2, 4], [1, 8]]); shPanel(s, ps[1], [[8, 8]]); shPanel(s, ps[2], [[1, 1], [1, 2], [1, 4], [1, 8]]); } },
    { q: '9 evaluations each. Which design tries <b>more distinct values</b> of the important hyperparameter (x-axis)?', options: ['A', 'B', 'Same number'], answer: 1,
      explain: 'B (random search) gives 9 distinct x-values; the 3×3 grid A only tries 3. With low effective dimensionality, that is why random search often wins.',
      draw(s, W) { const ps = panels(W, 2); ptsPanel(s, ps[0], GRIDP); ptsPanel(s, ps[1], RANDP); } },
    { q: 'Maximise fitness. Parents P1 = 9, P2 = 4; offspring 7, 5, 3. The survivors (green) are P1 and 7. Which survivor selection was used?', options: ['(μ+λ)', '(μ,λ)', 'Neither can produce this'], answer: 0,
      explain: 'P1 is a parent, and parents can only survive in (μ+λ), which selects the best μ from parents ∪ offspring (elitism). (μ,λ) would keep 7 and 5.',
      draw(s, W, H) {
        const items = [['P1', 9, 1], ['P2', 4, 0], ['O1', 7, 1], ['O2', 5, 0], ['O3', 3, 0]], gw = (W - 20) / 5;
        s.appendChild(T(10 + gw, 18, 'parents (μ = 2)', { fill: 'var(--muted)' })); s.appendChild(T(10 + 3.5 * gw, 18, 'offspring (λ = 3)', { fill: 'var(--muted)' }));
        items.forEach(([l, f, k], i) => {
          const x = 10 + (i + 0.5) * gw, bh = f * 18;
          s.appendChild(R(x - Math.min(24, gw / 2 - 6), H - 40 - bh, Math.min(48, gw - 12), bh, { rx: 4, fill: k ? 'var(--good)' : 'var(--grid)', fo: k ? 0.7 : 0.6 }));
          s.appendChild(T(x, H - 52 - bh, 'f = ' + f, { bold: true })); s.appendChild(T(x, H - 24, l, { bold: true }));
        });
        s.appendChild(L(10 + 2 * gw, 30, 10 + 2 * gw, H - 30, { c: 'var(--muted)', dash: '4 4' }));
      } },
    { q: 'Nested resampling: which data does the <b>inner</b> (tuning) loop never see?', options: ['The inner validation folds', 'The outer test fold', 'The outer training data'], answer: 1,
      explain: 'Tuning (inner CV) only splits the outer training part. The outer test fold stays untouched so the outer estimate is unbiased.',
      draw(s, W) {
        const x0 = 16, bw = W - 32, bh = 24, seg = (x, y, w, c, t) => S('g', null, R(x + 1, y, w - 2, bh, { rx: 3, fill: c, fo: 0.75 }), t ? T(x + w / 2, y + bh / 2, t, { bold: true, fill: 'var(--panel)' }) : null);
        s.appendChild(T(x0, 14, 'outer fold 1', { anchor: 'start', fill: 'var(--muted)' }));
        s.appendChild(seg(x0, 28, bw / 3, 'var(--c4)', 'outer test')); s.appendChild(seg(x0 + bw / 3, 28, 2 * bw / 3, 'var(--c1)', 'outer train'));
        s.appendChild(T(x0 + bw / 3, 74, 'inner CV (tuning):', { anchor: 'start', fill: 'var(--muted)' }));
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) s.appendChild(seg(x0 + bw / 3 + k * 2 * bw / 9, 92 + r * 30, 2 * bw / 9, k === r ? 'var(--c3)' : 'var(--c2)', k === r && W > 420 ? 'valid.' : ''));
        s.appendChild(L(x0 + bw / 3, 56, x0 + bw / 3, 182, { c: 'var(--c3)', dash: '4 3' }));
        s.appendChild(T(x0, 214, W < 420 ? 'inner row: 1 valid. + 2 train' : 'each inner row: 1 validation part, 2 train parts', { anchor: 'start', fill: 'var(--muted)' }));
      } }
  ];

  function mountDrills(el) {
    let i = 0, score = 0, done = 0, answered = false;
    const head = h('div', { class: 'drill-head', style: { display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', margin: '0 0 6px' } });
    const qEl = h('p', { class: 'drill-q', style: { fontWeight: '600', margin: '4px 0 8px' } });
    el.appendChild(head); el.appendChild(qEl);
    const f = SG.fig(el, (s, W, H) => DRILLS[i].draw(s, W, H), { height: 260, label: 'picture question' });
    const opts = h('div', { class: 'sg-controls drill-opts' });
    const fb = h('div', { class: 'q-fb', 'aria-live': 'polite', style: { minHeight: '1.5em', margin: '8px 0' } });
    const next = SG.button('Next picture →', () => { i = (i + 1) % DRILLS.length; render(); }, { kind: 'primary' });
    el.appendChild(opts); el.appendChild(fb); el.appendChild(SG.controls(next));
    function render() {
      answered = false; const d = DRILLS[i];
      head.textContent = '';
      head.appendChild(h('span', null, 'Picture ' + (i + 1) + ' / ' + DRILLS.length)); head.appendChild(h('span', null, 'Score ' + score + ' / ' + done));
      qEl.innerHTML = d.q; fb.textContent = ''; fb.className = 'q-fb';
      opts.textContent = '';
      d.options.forEach((o, k) => {
        const b = SG.button(o, () => {
          if (answered) return; answered = true; done++;
          const ok = k === d.answer; if (ok) score++;
          Array.from(opts.children).forEach((x, j) => { x.disabled = true; if (j === d.answer) { x.style.borderColor = 'var(--good)'; x.style.outline = '2px solid var(--good)'; x.textContent = '✓ ' + x.textContent; } else if (j === k) { x.style.borderColor = 'var(--bad)'; x.textContent = '✗ ' + x.textContent; } });
          fb.className = 'q-fb ' + (ok ? 'is-right' : 'is-wrong');
          fb.innerHTML = '<b>' + (ok ? 'Correct.' : 'Not quite.') + '</b> ' + d.explain;
          head.lastChild.textContent = 'Score ' + score + ' / ' + done;
          if (SG.mascot) SG.mascot.react(ok ? 'correct' : 'wrong');
        });
        opts.appendChild(b);
      });
      f.redraw();
    }
    render();
    return () => f.destroy();
  }

  /* ============================================================ inline SVG strings for quiz & flashcards */
  const SV = (vb, inner, label, max) => `<svg viewBox="${vb}" role="img" aria-label="${label}" style="width:100%;max-width:${max || 360}px;display:block;margin:6px 0" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const st = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 11}" fill="${o.fill || 'var(--ink)'}" text-anchor="${o.anchor || 'middle'}"${o.bold ? ' font-weight="700"' : ''}>${t}</text>`;
  const sp = (fn, x0, y0, w, hh, n2 = 40) => Array.from({ length: n2 + 1 }, (_, i) => { const x = i / n2; return (i ? 'L' : 'M') + (x0 + x * w).toFixed(1) + ',' + (y0 - fn(x) * hh).toFixed(1); }).join(' ');
  const svROC = (curves, mark) => SV('0 0 240 150', `<rect x="40" y="10" width="130" height="120" fill="none" stroke="var(--grid)"/><line x1="40" y1="130" x2="170" y2="10" stroke="var(--muted)" stroke-dasharray="4 4"/>` +
    curves.map(([k, c, lab, tx]) => `<path d="${sp(x => 1 - Math.pow(1 - x, k), 40, 130, 130, 120)}" fill="none" stroke="${c}" stroke-width="2.5"/>` + st(40 + tx * 130 + 8, 130 - (1 - Math.pow(1 - tx, k)) * 120 + 4, lab, { bold: true, fill: c, anchor: 'start' })).join('') +
    (mark ? `<circle cx="40" cy="10" r="5" fill="var(--accent)"/>` + st(52, 24, '?', { bold: true, fill: 'var(--accent)', anchor: 'start', size: 13 }) : '') +
    st(105, 145, 'FPR') + st(22, 75, 'TPR'), 'ROC curve sketch');
  const svCM = (vals, hi) => SV('0 0 240 130', st(105, 14, 'True +') + st(175, 14, 'True −') + st(66, 49, 'Pred +', { anchor: 'end' }) + st(66, 99, 'Pred −', { anchor: 'end' }) +
    [['TP', 0, 0], ['FP', 1, 0], ['FN', 0, 1], ['TN', 1, 1]].map(([l, c, r]) => `<rect x="${72 + c * 70}" y="${24 + r * 50}" width="66" height="46" rx="6" fill="${(hi || []).includes(l) ? 'var(--accent)' : 'var(--grid)'}" fill-opacity="0.3"/>` +
      st(105 + c * 70, 45 + r * 50, l, { bold: true }) + (vals ? st(105 + c * 70, 61 + r * 50, String(vals[l]), { size: 12 }) : '')).join(''), 'confusion matrix');
  const svU = (marks) => SV('0 0 240 140', `<line x1="20" y1="120" x2="230" y2="120" stroke="var(--muted)"/><line x1="20" y1="120" x2="20" y2="8" stroke="var(--muted)"/>` +
    `<path d="${sp(c => trainE(c) / 0.85, 20, 120, 210, 108)}" fill="none" stroke="var(--c1)" stroke-width="2.5"/><path d="${sp(c => testE(c) / 0.85, 20, 120, 210, 108)}" fill="none" stroke="var(--c4)" stroke-width="2.5"/>` +
    (marks || []).map(([c, l]) => `<line x1="${20 + c * 210}" y1="120" x2="${20 + c * 210}" y2="14" stroke="var(--muted)" stroke-dasharray="3 3"/>` + st(20 + c * 210, 136, l, { bold: true, fill: 'var(--accent)' })).join('') +
    st(226, 120 - trainE(1) / 0.85 * 108 + 14, 'train', { anchor: 'end', fill: 'var(--c1)' }) + st(226, 120 - testE(0.97) / 0.85 * 108 - 6, 'test', { anchor: 'end', fill: 'var(--c4)' }), 'error versus complexity');
  const svImp = (bare) => SV('0 0 240 130', `<line x1="20" y1="115" x2="230" y2="115" stroke="var(--muted)"/>` +
    [[ent, 'var(--c3)', 'entropy', 0.5, 1], [gini, 'var(--c1)', 'Gini', 0.2, 1], [mis, 'var(--c4)', 'misclass.', 0.5, 0]].map(([fn, c, l, tx, up]) => `<path d="${sp(fn, 20, 115, 210, 100)}" fill="none" stroke="${c}" stroke-width="2.5"/>` +
      (bare ? '' : st(20 + tx * 210, 115 - fn(tx) * 100 - (up ? 6 : -18), l, { fill: c, bold: true }))).join('') + st(20, 127, '0') + st(125, 127, 'p = 0.5') + st(230, 127, '1'), 'impurity curves');
  const svCells = (rows, txt) => rows.map((row, r) => row.map((c, i) => `<rect x="${10 + i * 22}" y="${8 + r * 20}" width="20" height="16" rx="2" fill="${c}" fill-opacity="0.75"/>` +
    (txt && txt[r][i] ? st(20 + i * 22, 20 + r * 20, txt[r][i], { bold: true, fill: 'var(--panel)' }) : '')).join('')).join('');
  const svCV = () => SV('0 0 240 112', svCells(Array.from({ length: 5 }, (_, r) => Array.from({ length: 10 }, (_, i) => Math.floor(i / 2) === r ? 'var(--c4)' : 'var(--c1)'))), 'resampling diagram');
  const svBoot = () => SV('0 0 240 72', svCells(BOOT.map(c => c.map(k => k ? 'var(--c1)' : 'var(--c4)')), BOOT.map(c => c.map(k => k > 1 ? String(k) : ''))), 'bootstrap diagram');
  const svSH = () => SV('0 0 240 120', [[8, 1], [4, 2], [2, 4], [1, 8]].map(([nn, r], s2) => Array.from({ length: nn }, (_, i) => `<rect x="${8 + s2 * 58}" y="${18 + i * 12}" width="${Math.max(5, r / 8 * 50)}" height="9" rx="1" fill="var(--c1)" fill-opacity="0.8"/>`).join('') + st(8 + s2 * 58 + 25, 10, 'r=' + r, { size: 10 })).join(''), 'successive halving');
  const svPts = (pts) => SV('0 0 120 100', `<rect x="10" y="5" width="100" height="85" fill="none" stroke="var(--grid)"/>` + pts.map(q => `<circle cx="${(15 + q[0] * 90).toFixed(1)}" cy="${(85 - q[1] * 75).toFixed(1)}" r="4" fill="var(--c1)"/>`).join(''), 'search design', 160);
  const svPart = (kind) => {
    const fill = (k) => k ? 'var(--c1)' : 'var(--c4)';
    let inner = '';
    if (kind === 'tree') inner = [[0, 0, 40, 80, 1], [40, 0, 60, 45, 0], [40, 45, 35, 35, 1], [75, 45, 25, 35, 0]].map(([x, y, w, hh, k]) => `<rect x="${10 + x}" y="${5 + y}" width="${w}" height="${hh}" fill="${fill(k)}" fill-opacity="0.35" stroke="var(--panel)"/>`).join('');
    else if (kind === 'diag') inner = `<path d="M10,85 L110,85 L10,5 Z" fill="${fill(1)}" fill-opacity="0.35"/><path d="M110,5 L110,85 L10,5 Z" fill="${fill(0)}" fill-opacity="0.35"/>`;
    else if (kind === 'circle') inner = `<rect x="10" y="5" width="100" height="80" fill="${fill(0)}" fill-opacity="0.35"/><circle cx="60" cy="45" r="28" fill="${fill(1)}" fill-opacity="0.6"/>`;
    else inner = `<rect x="10" y="5" width="100" height="80" fill="${fill(0)}" fill-opacity="0.35"/><path d="M10,70 C40,10 70,90 110,20 L110,85 L10,85 Z" fill="${fill(1)}" fill-opacity="0.45"/>`;
    return SV('0 0 120 90', inner + `<rect x="10" y="5" width="100" height="80" fill="none" stroke="var(--muted)"/>`, 'partition of the feature space', 150);
  };
  const svEA = () => {
    const lab = ['select parents', 'recombine', '?', 'evaluate', 'survivors', 'terminate?'];
    const pos = lab.map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [120 + 82 * Math.cos(a), 75 + 52 * Math.sin(a)]; });
    return SV('0 0 240 150', pos.map(([x, y], i) => { const [nx, ny] = pos[(i + 1) % 6]; return `<line x1="${x}" y1="${y}" x2="${(x + nx) / 2}" y2="${(y + ny) / 2}" stroke="var(--muted)" stroke-width="1.5"/>`; }).join('') +
      pos.map(([x, y], i) => `<rect x="${x - 36}" y="${y - 10}" width="72" height="20" rx="5" fill="var(--panel)" stroke="${lab[i] === '?' ? 'var(--accent)' : 'var(--ink)'}" stroke-width="${lab[i] === '?' ? 2.5 : 1}"/>` + st(x, y + 4, lab[i], { size: 10, bold: lab[i] === '?' })).join(''), 'evolutionary loop with a missing step');
  };
  const svFlow = () => {
    const lab = ['Task', 'Learner', '?', 'learner$model'];
    return SV('0 0 240 50', lab.map((l, i) => `<rect x="${4 + i * 60}" y="12" width="52" height="24" rx="5" fill="var(--panel)" stroke="${l === '?' ? 'var(--accent)' : 'var(--ink)'}" stroke-width="${l === '?' ? 2.5 : 1}"/>` +
      st(30 + i * 60, 28, l === 'learner$model' ? '$model' : l, { size: 10, bold: l === '?' }) + (i < 3 ? `<path d="M${57 + i * 60},24 l6,0" stroke="var(--muted)" stroke-width="2"/>` : '')).join(''), 'mlr3 flow with a missing step');
  };
  const svSSRes = () => {
    const fit = lsFit(SSX, SSY), u = 16, X = x => 20 + x * u * 1.6, Y = y => 110 - y * u;
    return SV('0 0 240 120', `<line x1="${X(0.3)}" y1="${Y(fit.a + fit.b * 0.3)}" x2="${X(6.8)}" y2="${Y(fit.a + fit.b * 6.8)}" stroke="var(--c1)" stroke-width="2"/>` +
      SSX.map((x, i) => { const yh = fit.a + fit.b * x, sd = Math.abs(SSY[i] - yh) * u; return `<rect x="${X(x)}" y="${Y(Math.max(SSY[i], yh))}" width="${sd}" height="${sd}" fill="var(--bad)" fill-opacity="0.3" stroke="var(--bad)"/><circle cx="${X(x)}" cy="${Y(SSY[i])}" r="3" fill="var(--ink)"/>`; }).join(''), 'squares between points and fitted line');
  };
  const svNested = () => SV('0 0 240 80', `<rect x="10" y="8" width="70" height="16" fill="var(--c4)" fill-opacity="0.75"/><rect x="82" y="8" width="148" height="16" fill="var(--c1)" fill-opacity="0.75"/>` +
    [0, 1, 2].map(r => [0, 1, 2].map(k => `<rect x="${82 + k * 50}" y="${32 + r * 15}" width="47" height="12" fill="${k === r ? 'var(--c3)' : 'var(--c2)'}" fill-opacity="0.75"/>`).join('')).join('') +
    st(45, 20, 'outer test', { size: 10, fill: 'var(--panel)', bold: true }) + st(45, 50, 'inner CV →', { size: 10, fill: 'var(--muted)' }), 'nested resampling');
  const svTree = () => SV('0 0 240 120', `<line x1="120" y1="22" x2="60" y2="62" stroke="var(--muted)"/><line x1="120" y1="22" x2="170" y2="62" stroke="var(--muted)"/><line x1="170" y1="62" x2="135" y2="100" stroke="var(--muted)"/><line x1="170" y1="62" x2="205" y2="100" stroke="var(--muted)"/>` +
    [[120, 22, 'x₁ < 4', 'root'], [60, 62, 'A', 'leaf'], [170, 62, 'x₂ < 3', 'inner'], [135, 100, 'B', 'leaf'], [205, 100, 'A', 'leaf']].map(([x, y, t, k]) => `<rect x="${x - 26}" y="${y - 10}" width="52" height="20" rx="5" fill="var(--panel)" stroke="var(--ink)"/>` + st(x, y + 4, t, { size: 10, bold: true }) + st(x - 30, y + 4, k, { size: 9, fill: 'var(--accent)', anchor: 'end' })).join('') +
    st(10, 22, 'd 0', { size: 9, anchor: 'start', fill: 'var(--muted)' }) + st(10, 62, 'd 1', { size: 9, anchor: 'start', fill: 'var(--muted)' }) + st(10, 100, 'd 2', { size: 9, anchor: 'start', fill: 'var(--muted)' }), 'tree anatomy');
  const svPools = () => SV('0 0 240 70', st(60, 12, '(μ+λ): pick from', { size: 10 }) + st(180, 12, '(μ,λ): pick from', { size: 10 }) +
    `<rect x="10" y="20" width="100" height="40" rx="6" fill="var(--good)" fill-opacity="0.2" stroke="var(--good)"/><rect x="130" y="20" width="100" height="40" rx="6" fill="none" stroke="var(--muted)" stroke-dasharray="3 3"/><rect x="180" y="24" width="46" height="32" rx="5" fill="var(--good)" fill-opacity="0.2" stroke="var(--good)"/>` +
    st(36, 44, 'parents', { size: 10 }) + st(84, 44, 'offspring', { size: 10 }) + st(155, 44, 'parents', { size: 10, fill: 'var(--muted)' }) + st(203, 44, 'offspring', { size: 10 }), 'plus versus comma selection');

  const QUIZ = [
    { type: 'mc', q: '[Visual] Which classifier has the larger AUC?' + svROC([[1.7, 'var(--c4)', 'A', 0.55], [6, 'var(--c1)', 'B', 0.14]]), options: ['A', 'B', 'Equal', 'Cannot tell from an ROC plot'], answer: 1,
      explain: 'B lies above A everywhere and bends towards the ideal corner (0,1), so it encloses more area (larger AUC). The dashed diagonal is the random baseline.' },
    { type: 'mc', q: '[Visual] What does the marked point (0, 1) of the ROC plot represent?' + svROC([[4, 'var(--c1)', '', 0.5]], true), options: ['A random classifier', 'Predicting everything positive', 'The perfect classifier: TPR = 1, FPR = 0', 'Predicting everything negative'], answer: 2,
      explain: 'Top-left = no false negatives and no false positives. (1,1) is "all positive", (0,0) is "all negative".' },
    { type: 'mc', q: '[Visual] Slide layout (rows = predicted, columns = true). What is the recall?' + svCM({ TP: 40, FP: 10, FN: 20, TN: 30 }), options: ['0.8', '0.667', '0.75', '0.5'], answer: 1,
      explain: 'Recall = TP/(TP+FN) = 40/(40+20) = 0.667, the left column. (0.8 would be precision = 40/50.)' },
    { type: 'mc', q: '[Visual] Blue = training error, orange = test error. Which marked complexity is the best choice?' + svU([[0.08, 'A'], [sweet, 'B'], [0.93, 'C']]), options: ['A', 'B', 'C', 'Wherever training error is lowest'], answer: 1,
      explain: 'Choose complexity where the test (generalisation) error is minimal: B. A underfits, C overfits even though its training error is lowest.' },
    { type: 'mc', q: '[Visual] Which partition of a 2-D feature space can a single decision tree produce?', options: [svPart('diag'), svPart('tree'), svPart('circle'), svPart('curve')], answer: 1,
      explain: 'Trees split on one feature at a time, so regions are axis-parallel rectangles. Diagonal, circular or curved boundaries need other learners (or many staircase splits).' },
    { type: 'mc', q: '[Visual] Which curve is the misclassification impurity?' + svImp(true), options: ['The highest curve', 'The smooth middle curve', 'The straight-lined "tent"', 'None, it is constant'], answer: 2,
      explain: 'Misclassification = min(p, 1−p) is piecewise linear (a tent). Entropy is the highest curve (max 1), Gini the smooth curve with max 0.5.' },
    { type: 'mc', q: '[Visual] Orange = test, blue = train. Which resampling strategy is drawn?' + svCV(), options: ['Holdout', 'Bootstrap', '5-fold cross-validation', 'Subsampling with ratio 4/5'], answer: 2,
      explain: '5 iterations, each test block is a different fifth of the data and every observation is tested exactly once: 5-fold CV.' },
    { type: 'mc', q: '[Visual] In this bootstrap picture (digits = drawn several times), what are the orange (never drawn) observations used for?' + svBoot(), options: ['Training', 'Testing (out-of-bag)', 'Nothing, they are discarded', 'Tuning only'], answer: 1,
      explain: 'Observations that were never drawn form the out-of-bag (OOB) test set, on average (1 − 1/n)ⁿ ≈ 36.8 % of the data.' },
    { type: 'mc', q: '[Visual] Successive halving with η = 2 as drawn (8 configs, budget r = 1 … 8). How many configurations get the full budget?' + svSH(), options: ['8', '4', '2', '1'], answer: 3,
      explain: 'Each stage keeps the top 1/η = 1/2: 8 → 4 → 2 → 1. Only one configuration is trained with r = 8.' },
    { type: 'mc', q: '[Visual] Which design shows random search with 9 evaluations on two hyperparameters?', options: [svPts(GRIDP), svPts(RANDP), svPts(Array.from({ length: 9 }, (_, i) => [0.1 + i * 0.1, 0.5]))], answer: 1,
      explain: 'Random search samples each hyperparameter independently and uniformly, so points are scattered with 9 distinct values per axis. The first is a 3×3 grid; the third varies only one parameter.' },
    { type: 'mc', q: '[Visual] Which step belongs in the "?" box of the evolutionary loop?' + svEA(), options: ['Initialisation', 'Mutation', 'Survivor selection', 'Termination'], answer: 1,
      explain: 'Order: parent selection → recombination → mutation → evaluation → survivor selection → termination check.' },
    { type: 'mc', q: '[Visual] Which mlr3 call fills the "?" box?' + svFlow(), options: ['$predict()', '$score()', '$train()', 'msr()'], answer: 2,
      explain: 'learner$train(task) fits the model in place and stores it in learner$model (NULL before training).' },
    { type: 'mc', q: '[Visual] The red squares are drawn between each point and the fitted line. Their total area is…' + svSSRes(), options: ['SSTot', 'SSReg', 'SSRes', 'R²'], answer: 2,
      explain: 'SSRes = Σ(yᵢ − ŷᵢ)², the squared vertical distances to the fitted line. SSTot measures distances to ȳ, SSReg the distances of ŷᵢ to ȳ.' },
    { type: 'mc', q: '[Visual] Gini impurity of a node with 6 ● and 2 ○?' + SV('0 0 240 50', `<rect x="70" y="8" width="100" height="32" rx="6" fill="var(--panel)" stroke="var(--ink)"/>` + st(120, 29, '6 ●  2 ○', { size: 13, bold: true }), 'node'), options: ['0.25', '0.375', '0.5', '0.625'], answer: 1,
      explain: '1 − (6/8)² − (2/8)² = 1 − 0.5625 − 0.0625 = 0.375.' }
  ];

  const CARDS = [
    { q: 'What does the dashed diagonal mean?' + svROC([[4, 'var(--c1)', '', 0.5]]), a: 'The <b>random classifier</b> baseline: TPR = FPR at every threshold, AUC = 0.5. A useful model lies above it, ideally close to the top-left corner (0,1).' },
    { q: '[Visual] Draw the confusion matrix in the slide layout. Which cells form recall, precision, FPR?', a: svCM(null, ['TP', 'FN']) + 'Rows = predicted, columns = true. Recall = TP/(TP+FN) (highlighted left column), precision = TP/(TP+FP) (top row), FPR = FP/(FP+TN) (right column).' },
    { q: 'Name both curves and the two regions.' + svU([[sweet, 'best']]), a: 'Blue = training error (only falls), orange = test error (U-shaped). Left of the minimum = <b>underfitting</b>, right = <b>overfitting</b>. Choose complexity by (estimated) test error.' },
    { q: '[Visual] Sketch the three impurity curves for two classes.', a: svImp() + 'All 0 when pure, maximal at p = 0.5. Entropy max 1, Gini max 0.5 (smooth), misclassification max 0.5 (tent, less sensitive).' },
    { q: 'Bootstrap (digits = drawn several times). What share of observations is orange (OOB) on average?' + svBoot(), a: '(1 − 1/n)ⁿ → 1/e ≈ <b>36.8 %</b> are never drawn (out-of-bag, used for testing); ≈ 63.2 % unique observations are in-bag.' },
    { q: '[Visual] Successive halving: what happens from one stage to the next?', a: svSH() + 'Keep the best 1/η of the configurations and multiply their budget by η (here η = 2: 8→4→2→1 configs, r = 1→2→4→8). Hyperband runs several such brackets.' },
    { q: '(μ+λ) vs (μ,λ): which pool are survivors picked from?' + svPools(), a: '(μ+λ): best μ from parents ∪ offspring → <b>elitist</b>. (μ,λ): best μ from offspring only (needs λ ≥ μ), parents always die.' },
    { q: '[Visual] Draw nested resampling.', a: svNested() + 'Outer CV estimates performance; inside each outer training part an inner CV tunes the hyperparameters. The outer test fold is never used for tuning. mlr3: auto_tuner() inside resample().' },
    { q: 'Why does random search often beat grid search with the same budget?' + `<div style="display:flex;gap:8px;max-width:340px">${svPts(GRIDP)}${svPts(RANDP)}</div>`, a: 'Low effective dimensionality: often only a few hyperparameters matter. A 3×3 grid tests only 3 values of the important one; 9 random points test 9 distinct values.' },
    { q: '[Visual] Label root, inner node, leaves and depths of a tree.', a: svTree() + 'Root = all data (depth 0), inner nodes carry a test, leaves carry the prediction (majority class / mean). Depth of the tree = max leaf depth = 2; size = 3 leaves.' }
  ];

  /* ============================================================ sections */
  const secCheat = {
    id: 'visual-cheatsheet',
    title: 'Visual cheat sheet: 12 pictures to know by heart',
    tldr: 'Twelve key exam concepts as one picture each: if you can redraw these from memory, you can rebuild the formulas.',
    check: { type: 'mc', q: 'On the ROC poster, where is the ideal classifier and what is the random baseline?', options: ['Bottom-right; the x-axis', 'Top-left (0,1); the diagonal with AUC 0.5', 'Top-right (1,1); the y-axis', 'Center; AUC 1'], answer: 1,
      explain: 'Top-left means TPR = 1 and FPR = 0. The diagonal is random guessing (AUC 0.5).' },
    html: `<p>Pictures are easier to recall under exam pressure than paragraphs (<b>dual coding</b>: words + images are stored twice). Each poster below shows one concept the exam loves. Study routine:</p>
<ol><li>Look at a poster for 30 seconds and read its "Remember" line.</li>
<li>Close your eyes or cover it and <b>redraw it on paper</b> with all labels.</li>
<li>Compare, fix what you missed, and come back tomorrow (spacing).</li></ol>
<p>Covered: confusion matrix, ROC/AUC, sums of squares, under/overfitting, tree anatomy, impurity curves, holdout/CV/bootstrap, the mlr3 object flow, the evolutionary loop, grid vs random search, nested resampling and successive halving.</p>
<div class="note">Every picture is computed, not decorative: the impurity curves are the real formulas, the SS numbers come from a real least-squares fit, the bootstrap rows are real draws with replacement.</div>`,
    food: '<p>Like the <b>plating photos taped above the pass</b> in a restaurant kitchen: a cook does not reread the recipe mid-service, one glance at the picture says which components go where. Redrawing a poster from memory = plating the dish without looking at the photo.</p>',
    football: '<p>Like the <b>play diagrams on a QB\'s wristband</b>: under the play clock nobody reads paragraphs, the quarterback recognises the drawn formation and routes instantly. Redrawing a poster from memory = drawing the play on the whiteboard in the film room without the playbook.</p>',
    keyPoints: ['One concept = one picture; redraw each from memory.', 'Confusion matrix columns → TPR/FPR, top row → precision.', 'Test error is U-shaped; training error only falls.', 'Trees = axis-parallel boxes; random search covers the important axis better.'],
    viz: POSTERS
  };
  const secDrills = {
    id: 'visual-drills',
    title: 'Picture this: visual exam drills',
    tldr: 'See a picture, name the concept: overfitting, better ROC, tree partitions, bootstrap, lower Gini, successive halving and more.',
    check: { type: 'tf', q: 'A partition made of axis-parallel rectangles is the typical fingerprint of a decision tree.', answer: true,
      explain: 'Each tree split uses one feature and one threshold, so all region borders are parallel to the axes.' },
    html: `<p>Exams often show a <b>plot or diagram</b> and ask you to interpret it. These ${DRILLS.length} picture questions train exactly that skill: look, decide, then read the explanation. Retrieval practice works best when you commit to an answer <em>before</em> checking.</p>
<p>Clues to look for:</p>
<ul><li><b>Overfitting</b>: a fit that passes through every point; test error rising while training error keeps falling.</li>
<li><b>ROC</b>: the curve closer to the top-left has the larger AUC; the diagonal is random.</li>
<li><b>Trees</b>: only axis-parallel boundaries. <b>kNN with small k</b>: jagged islands.</li>
<li><b>Bootstrap</b>: duplicates and out-of-bag observations. <b>CV</b>: each observation tested exactly once.</li>
<li><b>Successive halving</b>: many short bars, then fewer and longer ones.</li></ul>`,
    food: '<p>A <b>blind tasting</b>: you get the plate without the menu card and have to name the dish from what you see and taste. The more plates you identify, the faster you recognise them on exam day.</p>',
    football: '<p><b>Film-room quiz</b>: the coach freezes the tape on a formation and you have to call it (Cover 2 or Cover 3? blitz or not?) from the picture alone before he unpauses.</p>',
    keyPoints: ['Commit to an answer before reading the feedback.', 'Look for fingerprints: rectangles = tree, duplicates + OOB = bootstrap.', 'Closer to top-left = better ROC; U-shape = test error.'],
    viz: [{ title: 'Picture drill: name what you see', caption: `${DRILLS.length} picture questions: pick an answer, read the explanation, go on; the score counts this session only.`, mount: mountDrills }]
  };


  /* ============================================================ v3: D3 charts + lens scenes */
  const D3 = () => (window.d3 && typeof window.d3.select === 'function' && typeof window.d3.scaleBand === 'function') ? window.d3 : null;
  const SFX = n => { try { SG.sfx && SG.sfx.play(n); } catch (e) {} };
  function kx(tex, display) {
    const k = window.katex; if (!k || typeof k.renderToString !== 'function') return null;
    try { return k.renderToString(tex, { throwOnError: false, displayMode: !!display, strict: 'ignore' }); } catch (e) { return null; }
  }
  /** band layout (d3.scaleBand when available, same maths by hand otherwise) */
  function band(keys, r0, r1, pad) {
    const d3 = D3();
    if (d3) { const b = d3.scaleBand().domain(keys).range([r0, r1]).padding(pad); return { pos: k => b(k), bw: b.bandwidth() }; }
    const n = keys.length, step = (r1 - r0) / Math.max(1, n - pad + 2 * pad), bw = step * (1 - pad);
    return { pos: k => r0 + step * pad + keys.indexOf(k) * step, bw };
  }
  function linear(d0, d1, r0, r1) {
    const d3 = D3();
    if (d3) { const s = d3.scaleLinear().domain([d0, d1]).range([r0, r1]); return { f: s, ticks: n => s.ticks(n) }; }
    const f = SG.scale([d0, d1], [r0, r1]);
    return { f, ticks: n => { const st = Math.pow(10, Math.floor(Math.log10((d1 - d0) / n || 1))); const m = [1, 2, 5, 10].find(x => (d1 - d0) / (x * st) <= n) * st; const out = []; for (let v = Math.ceil(d0 / m) * m; v <= d1 + 1e-9; v += m) out.push(+v.toFixed(6)); return out; } };
  }
  function xAxis(s, sc, y, x0, x1, n, fmt) {
    sc.ticks(n).forEach(v => {
      const x = sc.f(v); if (x < x0 - 1 || x > x1 + 1) return;
      s.appendChild(L(x, y, x, y + 4, { c: 'var(--muted)', w: 1 }));
      s.appendChild(L(x, 26, x, y, { c: 'var(--grid)', w: 1, dash: '2 4' }));
      s.appendChild(T(x, y + 14, fmt(v), { size: 12, fill: 'var(--muted)' }));
    });
  }

  /* ---- chart 1: topic weight (slide pages per lecture, counted from the course PDFs) ---- */
  const WEIGHT = [
    { id: 'MDA_02', name: 'ML foundations', lec: 32, tut: 6, tn: 'T01' },
    { id: 'MDA_03', name: 'Classif. & regression', lec: 40, tut: 7, tn: 'T02' },
    { id: 'MDA_04', name: 'Decision trees', lec: 26, tut: 4, tn: '½ T03&04' },
    { id: 'MDA_05', name: 'mlr3 intro', lec: 35, tut: 4, tn: '½ T03&04' },
    { id: 'MDA_06', name: 'Performance assessment', lec: 40, tut: 3.5, tn: '½ T05&06' },
    { id: 'MDA_07', name: 'Evolutionary optimisation', lec: 50, tut: 3.5, tn: '½ T05&06' },
    { id: 'MDA_08', name: 'HPO intro', lec: 54, tut: 11, tn: 'T07' },
    { id: 'MDA_09', name: 'HPO methods', lec: 31, tut: 2, tn: 'T08 (tasks only)' }
  ];
  function mountWeight(el) {
    let withTut = true, sorted = false;
    const note = h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const n = W < 520;
      const rows = WEIGHT.map(d => Object.assign({}, d, { tot: d.lec + (withTut ? d.tut : 0) }));
      const total = rows.reduce((a, d) => a + d.tot, 0);
      rows.forEach(d => { d.share = d.tot / total; d.sl = d.lec / total; d.st = withTut ? d.tut / total : 0; });
      if (sorted) rows.sort((a, b) => b.share - a.share);
      const top3 = rows.slice().sort((a, b) => b.share - a.share).slice(0, 3).map(d => d.id);
      const left = n ? 62 : 190, right = n ? 44 : 60, x1 = W - right;
      const by = band(rows.map(d => d.id), 30, H - 30, 0.22);
      const maxS = Math.max(...rows.map(d => d.share));
      const sx = linear(0, Math.ceil(maxS * 20) / 20, left, x1);
      xAxis(s, sx, H - 26, left, x1, n ? 3 : 5, v => Math.round(v * 100) + '%');
      s.appendChild(T(left, 12, n ? 'share of pages' : 'share of course pages (lecture slides' + (withTut ? ' + tutorial solutions)' : ')'), { anchor: 'start', size: 12, fill: 'var(--muted)' }));
      rows.forEach((d, i) => {
        const y = by.pos(d.id), bh = by.bw, hot = top3.includes(d.id);
        s.appendChild(T(left - 8, y + bh / 2, n ? d.id.replace('MDA_', 'L') : d.id + ' · ' + d.name, { anchor: 'end', size: 12, bold: hot }));
        const r1 = R(left, y, 0, bh, { fill: hot ? 'var(--accent)' : 'var(--c1)', rx: 3 });
        const r2 = R(left, y, 0, bh, { fill: 'var(--c2)', rx: 3 });
        const t1 = sx.f(d.sl) - left, t2 = sx.f(d.sl + d.st) - sx.f(d.sl);
        s.appendChild(r1); s.appendChild(r2);
        const set = () => { r1.setAttribute('width', Math.max(0, t1)); r2.setAttribute('x', left + t1); r2.setAttribute('width', Math.max(0, t2)); };
        const d3 = D3();
        if (d3 && !reduced() && typeof d3.select(r1).transition === 'function') {
          try {
            d3.select(r1).transition().duration(600).delay(i * 50).attr('width', Math.max(0, t1));
            d3.select(r2).attr('x', left + t1).transition().duration(600).delay(i * 50 + 200).attr('width', Math.max(0, t2));
          } catch (e) { set(); }
        } else set();
        const tt = S('title', null, d.id + ' ' + d.name + ': ' + d.lec + ' slide pages' + (withTut ? ' + ' + d.tut + ' tutorial pages (' + d.tn + ')' : '') + ' = ' + Math.round(d.share * 1000) / 10 + ' %');
        r1.appendChild(tt);
        s.appendChild(T(sx.f(d.share) + 6, y + bh / 2, Math.round(d.share * 100) + '%', { anchor: 'start', size: 12, fill: 'var(--muted)' }));
      });
      const lw = WEIGHT.reduce((a, d) => a + d.lec, 0), tw = WEIGHT.reduce((a, d) => a + d.tut, 0);
      note.innerHTML = '<b>Top 3 by pages:</b> ' + top3.join(', ') + '. Counted: ' + lw + ' lecture slide pages' + (withTut ? ' + ' + tw + ' tutorial-solution pages (combined sheets split evenly)' : '') +
        '. <em>Pages are only a proxy for exam weight — the lecturer did not publish a weighting; MDA_00 (organisation) is excluded.</em>';
    }, { height: 330, label: 'Estimated topic weight per lecture' });
    el.appendChild(SG.controls(
      SG.button('slides + tutorials ⇄ slides only', () => { withTut = !withTut; SFX('toggle'); f.redraw(); }, { kind: 'ghost' }),
      SG.button('sort by weight ⇅', () => { sorted = !sorted; SFX('toggle'); f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(note);
    return () => f.destroy();
  }

  /* ---- chart 2: my weak spots (reads the guide's own progress store, read-only) ---- */
  function readHistory() {
    let st = null;
    try { const raw = window.localStorage && window.localStorage.getItem('sg.progress.v1'); st = raw ? JSON.parse(raw) : null; } catch (e) { st = null; }
    const wrong = st && st.wrong && typeof st.wrong === 'object' ? st.wrong : {};
    const quiz = st && st.quiz && typeof st.quiz === 'object' ? st.quiz : {};
    return { wrong, quiz };
  }
  function weakRows(mode) {
    const { wrong, quiz } = readHistory();
    const mods = (SG.modules || []).filter(x => x && x.id);
    const acc = {};
    const add = (key, label, w) => { const a = acc[key] || (acc[key] = { key, label, seen: 0, n: 0 }); a.seen += +w.seen || 0; a.n += +w.n || 0; };
    Object.keys(wrong).forEach(qid => {
      const w = wrong[qid]; if (!w || typeof w !== 'object') return;
      const mm = /^(.*):q(\d+)$/.exec(qid); if (!mm) return;
      const mod = mods.find(x => x.id === mm[1]); if (!mod) return;
      if (mode === 'module') add(mod.id, mod.short || mod.title, w);
      else if (mod.id === 'exam') {
        const q = (mod.quiz || [])[+mm[2]]; const tag = q && /^\s*\[([^\]]+)\]/.exec(q.q || '');
        add(tag ? tag[1] : 'other', tag ? tag[1] : 'other', w);
      }
    });
    let rows = Object.values(acc).filter(r => r.seen > 0).map(r => Object.assign(r, { rate: r.n / r.seen }));
    if (mode === 'module') rows.forEach(r => { const q = quiz[r.key]; r.best = q && typeof q.best === 'number' ? q.best : null; });
    rows.sort((a, b) => b.rate - a.rate || b.seen - a.seen);
    return rows;
  }
  const DEMO = [['Trees', 0.45, 11], ['Resampling', 0.38, 13], ['HPO', 0.33, 18], ['Classif', 0.25, 16], ['mlr3', 0.2, 10], ['EA', 0.12, 8]]
    .map(([label, rate, seen]) => ({ key: label, label, rate, seen, n: Math.round(rate * seen), demo: true }));
  function mountWeak(el) {
    let mode = 'module';
    const note = h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const n = W < 520;
      let rows = weakRows(mode); const demo = !rows.length; if (demo) rows = DEMO;
      rows = rows.slice(0, 10);
      const left = n ? 92 : 150, x1 = W - (n ? 70 : 110);
      const by = band(rows.map(r => r.key), 34, H - 30, 0.25);
      const sx = linear(0, 1, left, x1);
      xAxis(s, sx, H - 26, left, x1, n ? 2 : 5, v => Math.round(v * 100) + '%');
      s.appendChild(T(left, 14, demo ? 'EXAMPLE DATA — answer some quiz questions first' : (n ? 'error rate' : 'error rate = wrong answers / answers given'), { anchor: 'start', size: 12, fill: demo ? 'var(--bad)' : 'var(--muted)', bold: demo }));
      rows.forEach((r, i) => {
        const y = by.pos(r.key), bh = by.bw;
        const col = r.rate >= 0.4 ? 'var(--bad)' : r.rate >= 0.2 ? 'var(--c4)' : 'var(--good)';
        s.appendChild(T(left - 8, y + bh / 2, String(r.label).slice(0, n ? 11 : 20), { anchor: 'end', size: 12, bold: i < 3 && !demo }));
        s.appendChild(R(left, y, x1 - left, bh, { fill: 'var(--grid)', fo: 0.35, rx: 3 }));
        const b = R(left, y, Math.max(2, sx.f(r.rate) - left), bh, { fill: col, fo: demo ? 0.35 : 0.9, rx: 3, dash: demo ? '4 3' : null, c: demo ? col : 'none' });
        b.appendChild(S('title', null, r.label + ': ' + r.n + ' wrong of ' + r.seen + ' answers'));
        s.appendChild(b);
        s.appendChild(T(Math.min(x1, sx.f(r.rate)) + 6, y + bh / 2, Math.round(r.rate * 100) + '% (' + r.n + '/' + r.seen + ')', { anchor: 'start', size: 12, fill: 'var(--muted)' }));
      });
      const worst = rows.slice(0, 3).map(r => '<b>' + SG.esc(r.label) + '</b>').join(', ');
      note.innerHTML = demo
        ? 'No quiz history found in this browser yet (or storage is blocked). The dashed bars are <b>example data</b>. Do a few quizzes, then press <b>refresh</b>: the chart reads your own answer history (read-only).'
        : 'Revise first: ' + worst + '. Red ≥ 40 % wrong, amber ≥ 20 %, green below. ' + (mode === 'module' ? 'Use the topic view to split the Exam Prep quiz by its [tags].' : 'Topics are the [tags] of the Exam Prep quiz questions.') + ' Tip: the quiz page has a "missed only" filter.';
    }, { height: 320, label: 'My weak spots from quiz history' });
    el.appendChild(SG.controls(
      SG.select({ label: 'Group by', value: 'module', options: [{ value: 'module', label: 'module' }, { value: 'topic', label: 'exam-quiz topic' }], onChange: v => { mode = v; f.redraw(); } }),
      SG.button('refresh ↻', () => { SFX('click'); f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(note);
    return () => f.destroy();
  }

  /* ---- chart 3: HPO methods radar (0–3 reading of the comparison table) ---- */
  const AXES = [
    { k: 'par', l: 'Parallelisable', s: 'Parallel' },
    { k: 'mix', l: 'Mixed / conditional spaces', s: 'Mixed' },
    { k: 'mod', l: 'Learns a model', s: 'Model' },
    { k: 'mf', l: 'Multi-fidelity', s: 'Fidelity' },
    { k: 'exp', l: 'Good for expensive evals', s: 'Expensive' }
  ];
  const HPO = [
    { id: 'grid', n: 'Grid search', v: [3, 3, 0, 0, 0], r: 'baseline; curse of dimensionality, wastes budget' },
    { id: 'random', n: 'Random search', v: [3, 3, 0, 0, 1], r: 'pure exploration; usually preferred over grid' },
    { id: 'gensa', n: 'Simulated annealing', v: [0, 0, 0, 0, 1], r: 'sequential; numeric only in mlr3 → trafo' },
    { id: 'cmaes', n: 'CMA-ES', v: [2, 0, 0, 0, 1], r: 'real-valued + cheap evaluations (hundreds+)' },
    { id: 'bo', n: 'BO (GP)', v: [0, 1, 3, 0, 3], r: 'surrogate + EI; inherently sequential; for expensive evaluations' },
    { id: 'smac', n: 'SMAC', v: [0, 3, 3, 0, 3], r: 'random-forest surrogate; complex / conditional spaces' },
    { id: 'sh', n: 'Successive halving', v: [2, 3, 0, 3, 2], r: 'keep best 1/η, budget × η' },
    { id: 'hb', n: 'Hyperband', v: [2, 3, 0, 3, 2], r: 'several SH brackets with different starting budgets' },
    { id: 'irace', n: 'irace', v: [2, 3, 2, 3, 2], r: 'racing + Friedman test; sampling model (EDA)' }
  ];
  function mountRadar(el) {
    let sel = ['random', 'bo', 'hb'];
    const legend = h('div', { class: 'note' });
    const chips = h('div', { class: 'sg-controls' });
    const f = SG.fig(el, (s, W, H) => {
      const n = W < 520, cx = W / 2, cy = H / 2 + 6, rad = Math.max(40, Math.min(W / 2 - (n ? 58 : 110), H / 2 - 34));
      const ang = i => -Math.PI / 2 + i * 2 * Math.PI / AXES.length;
      const pt = (i, v) => [cx + Math.cos(ang(i)) * rad * v / 3, cy + Math.sin(ang(i)) * rad * v / 3];
      for (let ring = 1; ring <= 3; ring++) s.appendChild(P(AXES.map((_, i) => (i ? 'L' : 'M') + pt(i, ring).map(x => x.toFixed(1)).join(',')).join(' ') + 'Z', { c: 'var(--grid)', w: 1 }));
      AXES.forEach((a, i) => {
        const [x, y] = pt(i, 3); s.appendChild(L(cx, cy, x, y, { c: 'var(--grid)', w: 1 }));
        const [lx, ly] = pt(i, 3.55);
        s.appendChild(T(lx, ly, n ? a.s : a.l, { size: 12, anchor: Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end', bold: true }));
      });
      [1, 2, 3].forEach(v => { const [x, y] = pt(0, v); s.appendChild(T(x + 8, y, String(v), { size: 11, fill: 'var(--muted)', anchor: 'start' })); });
      const d3 = D3();
      sel.forEach((id, j) => {
        const m = HPO.find(x => x.id === id); if (!m) return;
        const col = 'var(--c' + (j + 1) + ')';
        let d;
        if (d3 && d3.lineRadial && d3.curveLinearClosed) {
          d = d3.lineRadial().angle((v, i) => i * 2 * Math.PI / AXES.length).radius(v => Math.max(2, rad * v / 3)).curve(d3.curveLinearClosed)(m.v);
          const p = P(d, { fill: col, fo: 0.16, c: col, w: 2.5 }); p.setAttribute('transform', 'translate(' + cx + ',' + cy + ')'); s.appendChild(p);
        } else {
          d = m.v.map((v, i) => (i ? 'L' : 'M') + pt(i, Math.max(0.06, v)).map(x => x.toFixed(1)).join(',')).join(' ') + 'Z';
          s.appendChild(P(d, { fill: col, fo: 0.16, c: col, w: 2.5 }));
        }
        m.v.forEach((v, i) => { const [x, y] = pt(i, Math.max(0.06, v)); s.appendChild(C(x, y, 4, { fill: col })); });
      });
      legend.innerHTML = sel.map((id, j) => { const m = HPO.find(x => x.id === id); return '<span style="color:var(--c' + (j + 1) + ')">■</span> <b>' + m.n + '</b> — ' + m.r; }).join('<br>') +
        '<br><em>Scores 0–3 are a qualitative reading of the HPO comparison table above (parallel?, categorical/conditional?, model-based?, multi-fidelity?, expensive evaluations?) — memorise the table, the radar is the picture of it.</em>';
    }, { height: 340, label: 'HPO method comparison radar' });
    function chipsRender() {
      while (chips.firstChild) chips.removeChild(chips.firstChild);
      HPO.forEach(m => chips.appendChild(SG.button((sel.includes(m.id) ? '✓ ' : '') + m.n, () => {
        if (sel.includes(m.id)) { if (sel.length > 1) sel = sel.filter(x => x !== m.id); }
        else { sel = sel.concat(m.id); if (sel.length > 3) sel = sel.slice(1); }
        SFX('toggle'); chipsRender(); f.redraw();
      }, { kind: sel.includes(m.id) ? 'primary' : 'ghost' })));
    }
    chipsRender();
    el.appendChild(chips); el.appendChild(legend);
    return () => f.destroy();
  }

  /* ---- lens scenes (SG.scene) ---- */
  const W0 = { item: 'observation', items: 'observations', learner: 'learner', judge: 'measure', good: 'positive', bad: 'negative', container: 'group', measure: 'metric', target: 'target', feature: 'feature' };
  const words = () => { try { return (SG.scene && SG.scene.words && SG.scene.words()) || W0; } catch (e) { return W0; } };
  const world = () => { try { return (SG.scene && SG.scene.world && SG.scene.world()) || SG.lens(); } catch (e) { return 'plain'; } };
  const noScene = el => { el.appendChild(h('div', { class: 'note' }, 'The illustrated scene kit (scenes.js) did not load, so this picture is unavailable. The text version above covers the same content.')); };
  const role = (s, r, o) => { try { return SG.scene.role(s, r, o); } catch (e) { return null; } };

  const PIPE = [
    { k: 'task', t: 'Task', call: 'tsk("sonar") / as_task_classif(df, target = "y")', role: 'container',
      x: w => 'The task bundles the ' + w.items + ' (rows), their ' + w.feature + 's (features) and the target to predict (' + w.good + ' vs ' + w.bad + ').',
      wd: { food: 'The order ticket: which dish rating to predict from which ingredients.', football: 'The scouting question: predict touchdown or fumble from the stat sheet.', moto: 'The job card: predict passed or failed inspection from the bike specs.', plain: 'Data + target name (+ positive class).' } },
    { k: 'learner', t: 'Learner', call: 'lrn("classif.rpart", cp = 0.01)', role: 'learner',
      x: w => 'The ' + w.learner + ' = algorithm + hyperparameters, fixed before seeing the data. Training turns it into a model with parameters.',
      wd: { food: 'Recipe + oven temperature chosen before cooking.', football: 'Scheme + tempo/personnel set before the game.', moto: 'Method + fuel map / gearing preset fixed before the session.', plain: 'Learner = algorithm + hyperparameters.' } },
    { k: 'resampling', t: 'Resampling', call: 'resample(task, learner, rsmp("cv", folds = 5))', role: 'item',
      x: w => 'Split the ' + w.items + ': most train the ' + w.learner + ', the highlighted one is held out as unseen test data — rotated so each is tested once (CV).',
      wd: { food: 'Blind tastings on portions the cook never tasted.', football: 'Scrimmages against opponents the scheme never studied.', moto: 'Test rides on bikes that were never on the dyno.', plain: 'Estimate the generalisation error honestly.' } },
    { k: 'measure', t: 'Measure', call: 'msr("classif.ce") / rr$aggregate()', role: 'measure',
      x: w => 'The ' + w.measure + ' scores predictions on the held-out ' + w.items + ' only; aggregate the fold scores (usually the mean).',
      wd: { food: 'The critic’s score card.', football: 'The scoreboard / stat sheet.', moto: 'The lap timer and the inspector’s checklist.', plain: 'Loss per fold, then the mean.' } },
    { k: 'tuning', t: 'Tuning', call: 'auto_tuner(tnr("random_search"), learner, rsmp("cv", folds = 3), msr("classif.ce"), trm("evals", n_evals = 50))', role: 'feature',
      x: w => 'Try hyperparameter settings (the ' + w.feature + ' knobs); each setting is judged by an INNER resampling. The outer resampling still grades the whole tuned learner.',
      wd: { food: 'Test batches at different oven settings.', football: 'Practice-week call-sheet tweaks.', moto: 'Dyno sessions with different fuel maps.', plain: 'Inner loop selects λ, outer loop estimates.' } },
    { k: 'final', t: 'Final model', call: 'at$train(task)  # all data', role: 'target',
      x: w => 'Resampling models are discarded. Train once on ALL ' + w.items + ' with the chosen settings → the ' + w.target + ' you deploy.',
      wd: { food: 'The signature dish for the public.', football: 'The regular-season playbook.', moto: 'The race bike that goes to the grid.', plain: 'One final fit on all data.' } }
  ];
  function mountPipeScene(el) {
    if (!SG.scene) { noScene(el); return; }
    let cur = 0;
    const panel = h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const n = W < 520, cols = n ? 3 : 6, rows = n ? 2 : 1, w = words();
      const A = arrows(s);
      role(s, 'background', { x: 0, y: H - 40, w: W, h: 40, size: 40 });
      const cw = W / cols, rh = (H - 40) / rows;
      const pos = PIPE.map((_, i) => { const r = Math.floor(i / cols), c = i % cols; return { x: cw * c + cw / 2, y: rh * r + rh / 2 - 8 }; });
      const sz = Math.max(30, Math.min(cw * 0.5, rh * 0.5, 74));
      for (let i = 0; i < PIPE.length - 1; i++) {
        const a = pos[i], b = pos[i + 1];
        if (Math.abs(a.y - b.y) < 1) s.appendChild(L(a.x + sz * 0.62, a.y, b.x - sz * 0.62, b.y, { c: 'var(--muted)', w: 2, arrow: A('var(--muted)') }));
        else s.appendChild(P('M' + a.x + ',' + (a.y + sz * 0.75) + ' C' + a.x + ',' + (a.y + rh * 0.55) + ' ' + b.x + ',' + (b.y - rh * 0.6) + ' ' + b.x + ',' + (b.y - sz * 0.72), { c: 'var(--muted)', w: 2, dash: '5 4', arrow: A('var(--muted)') }));
      }
      PIPE.forEach((st, i) => {
        const p = pos[i], on = i === cur;
        const g = S('g', { style: 'cursor:pointer', tabindex: 0, role: 'button', 'aria-label': st.t });
        g.appendChild(R(p.x - cw / 2 + 4, p.y - sz * 0.7 - 16, cw - 8, sz * 1.4 + 38, { fill: on ? 'var(--accent)' : 'var(--panel)', fo: on ? 0.16 : 0.6, c: on ? 'var(--accent)' : 'var(--grid)', w: on ? 2.5 : 1, rx: 10 }));
        g.appendChild(T(p.x, p.y - sz * 0.7 - 4, (i + 1) + '. ' + st.t, { size: n ? 11 : 13, bold: true }));
        if (st.k === 'resampling') {
          const k = 4, gap = Math.min(sz * 0.42, (cw - 16) / k);
          for (let j = 0; j < k; j++) role(g, 'item', { x: p.x + (j - (k - 1) / 2) * gap, y: p.y + 4, size: gap * 0.95, state: j === (cur === i ? 3 : 2) ? 'highlight' : 'neutral' });
        } else if (st.k === 'tuning') {
          role(g, 'learner', { x: p.x - sz * 0.2, y: p.y + 2, size: sz * 0.8 });
          role(g, 'feature', { x: p.x + sz * 0.35, y: p.y + sz * 0.25, size: sz * 0.45, state: 'highlight' });
        } else if (st.k === 'task') {
          role(g, 'container', { x: p.x, y: p.y + 4, size: sz });
          role(g, 'item', { x: p.x, y: p.y - 2, size: sz * 0.55, state: 'neutral' });
        } else role(g, st.role, { x: p.x, y: p.y + 2, size: sz, state: st.k === 'final' ? 'good' : on ? 'highlight' : 'neutral', value: st.k === 'measure' ? 0.7 : undefined });
        if (!n) g.appendChild(T(p.x, p.y + sz * 0.7 + 14, st.k === 'resampling' ? w.items : st.k === 'tuning' ? w.feature + ' knobs' : st.k === 'task' ? w.container : st.k === 'learner' ? w.learner : st.k === 'measure' ? w.measure : w.target, { size: 11, fill: 'var(--muted)' }));
        const go = () => { cur = i; SFX('click'); f.redraw(); };
        g.addEventListener('click', go); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        s.appendChild(g);
      });
      const st = PIPE[cur], wd = world();
      panel.innerHTML = '<b>' + (cur + 1) + '. ' + st.t + '</b> — ' + SG.esc(st.x(w)) + '<br><b>In this world:</b> ' + SG.esc(st.wd[wd] || st.wd.plain) + '<br><b>mlr3:</b> <code>' + SG.esc(st.call) + '</code>';
    }, { height: 300, label: 'The whole ML pipeline as one scene' });
    el.appendChild(SG.controls(
      SG.button('◀ back', () => { cur = (cur + PIPE.length - 1) % PIPE.length; SFX('next'); f.redraw(); }, { kind: 'ghost' }),
      SG.button('next stage ▶', () => { cur = (cur + 1) % PIPE.length; SFX('next'); f.redraw(); }, { kind: 'primary' })
    ));
    el.appendChild(panel);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  function mountCMScene(el) {
    if (!SG.scene) { noScene(el); return; }
    let cnt = { TP: 4, FP: 1, FN: 2, TN: 5 }, seed = 3;
    const panel = h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const n = W < 520, w = words();
      const x0 = n ? 70 : 150, y0 = 44, gw = Math.min(W - x0 - 10, n ? 290 : 460), cw = gw / 2, ch = (H - y0 - 8) / 2;
      s.appendChild(T(x0 + cw / 2, 14, 'truly ' + w.bad, { bold: true, size: n ? 11 : 13 }));
      s.appendChild(T(x0 + cw * 1.5, 14, 'truly ' + w.good, { bold: true, size: n ? 11 : 13 }));
      s.appendChild(T(x0 + gw / 2, 32, n ? '(columns = truth)' : 'columns = true class · positive class = ' + w.bad, { size: 11, fill: 'var(--muted)' }));
      s.appendChild(T(x0 - 8, y0 + ch / 2, n ? 'pred. ' + w.bad : 'predicted ' + w.bad, { anchor: 'end', bold: true, size: n ? 11 : 13 }));
      s.appendChild(T(x0 - 8, y0 + ch * 1.5, n ? 'pred. ' + w.good : 'predicted ' + w.good, { anchor: 'end', bold: true, size: n ? 11 : 13 }));
      const cells = [['TP', 0, 0, 'bad', true], ['FP', 1, 0, 'good', false], ['FN', 0, 1, 'bad', false], ['TN', 1, 1, 'good', true]];
      cells.forEach(([k, c, r, state, ok]) => {
        const x = x0 + c * cw, y = y0 + r * ch;
        s.appendChild(R(x + 3, y + 3, cw - 6, ch - 6, { fill: ok ? 'var(--good)' : 'var(--bad)', fo: 0.12, c: ok ? 'var(--good)' : 'var(--bad)', w: 2, rx: 10 }));
        s.appendChild(T(x + 14, y + 16, k + ' = ' + cnt[k], { anchor: 'start', bold: true, size: 13 }));
        const m = cnt[k]; if (!m) return;
        const cols = Math.ceil(Math.sqrt(m * (cw / ch))), rws = Math.ceil(m / cols);
        const gx = (cw - 16) / cols, gy = (ch - 34) / rws, sz = Math.max(14, Math.min(gx, gy) * 0.9);
        for (let i = 0; i < m; i++) {
          const ci = i % cols, ri = Math.floor(i / cols);
          role(s, 'item', { x: x + 8 + gx * (ci + 0.5), y: y + 28 + gy * (ri + 0.5), size: sz, state });
        }
      });
      const t = cnt, prec = t.TP / ((t.TP + t.FP) || 1), rec = t.TP / ((t.TP + t.FN) || 1), fpr = t.FP / ((t.FP + t.TN) || 1), acc = (t.TP + t.TN) / (t.TP + t.FP + t.FN + t.TN);
      const fmt = v => SG.fmt(v, 3);
      const rows = [
        ['Precision (row: of all flagged ' + w.bad + ', truly ' + w.bad + ')', '\\mathrm{prec} = \\frac{TP}{TP+FP} = \\frac{' + t.TP + '}{' + (t.TP + t.FP) + '} = ' + fmt(prec), 'prec = TP/(TP+FP) = ' + t.TP + '/' + (t.TP + t.FP) + ' = ' + fmt(prec)],
        ['Recall / TPR (column: of all truly ' + w.bad + ', flagged)', '\\mathrm{tpr} = \\frac{TP}{TP+FN} = \\frac{' + t.TP + '}{' + (t.TP + t.FN) + '} = ' + fmt(rec), 'tpr = TP/(TP+FN) = ' + t.TP + '/' + (t.TP + t.FN) + ' = ' + fmt(rec)],
        ['FPR (column: truly ' + w.good + ' but flagged)', '\\mathrm{fpr} = \\frac{FP}{FP+TN} = \\frac{' + t.FP + '}{' + (t.FP + t.TN) + '} = ' + fmt(fpr), 'fpr = FP/(FP+TN) = ' + fmt(fpr)],
        ['Accuracy', '\\mathrm{acc} = \\frac{TP+TN}{n} = \\frac{' + (t.TP + t.TN) + '}{' + (t.TP + t.FP + t.FN + t.TN) + '} = ' + fmt(acc), 'acc = ' + fmt(acc)]
      ];
      panel.innerHTML = rows.map(r => '<div><b>' + SG.esc(r[0]) + ':</b> ' + (kx(r[1], false) || SG.esc(r[2])) + '</div>').join('') +
        '<div style="margin-top:.3em"><em>Green cells = correct decisions (diagonal), red = errors. Each picture shows the TRUE state of the ' + SG.esc(w.item) + '; the row says what the ' + SG.esc(w.judge) + ' decided.</em></div>';
    }, { height: 320, label: 'Confusion matrix drawn with items' });
    el.appendChild(SG.controls(
      SG.button('new inspection batch 🎲', () => {
        const r = SG.rng(++seed * 7919), k = () => Math.floor(r() * 7);
        cnt = { TP: 1 + k(), FP: k(), FN: k(), TN: 1 + k() }; SFX('spark'); f.redraw();
      }, { kind: 'primary' }),
      SG.button('Tutorial 02 spam numbers', () => { cnt = { TP: 4, FP: 0, FN: 2, TN: 4 }; SFX('click'); f.redraw(); }, { kind: 'ghost' })
    ));
    el.appendChild(panel);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  const DQ = [
    { role: 'measure', q: { plain: 'Is there a fidelity parameter (epochs, nrounds, data subset)?', food: 'Can you judge a sauce from a quick sip before it fully simmers?', football: 'Can you judge a play from a few practice reps?', moto: 'Can you judge a setup from a few short laps?' },
      yes: { n: 'Hyperband / BOHB', c: 'tnr("hyperband", eta = 3)' } },
    { role: 'feature', q: { plain: 'Categorical / conditional (hierarchical) hyperparameters?', food: 'Whole ingredients swapped, some knobs only exist for some ovens?', football: 'Swap whole formations; some settings only exist in some schemes?', moto: 'Swap whole parts; some adjusters only exist on some forks?' },
      yes: { n: 'SMAC (or TPE)', c: 'random-forest surrogate' } },
    { role: 'judge', q: { plain: 'All real-valued: is ONE evaluation expensive?', food: 'Does every test batch cost a whole evening?', football: 'Does every test of a plan cost a full game?', moto: 'Does every dyno run cost a full day?' },
      yes: { n: 'BO with GP', c: 'tnr("mbo") (mlr3mbo)' }, no: { n: 'CMA-ES', c: 'tnr("cmaes")' } }
  ];
  function mountDecisionScene(el) {
    if (!SG.scene) { noScene(el); return; }
    let ans = [false, false, true];
    const panel = h('div', { class: 'note' });
    const f = SG.fig(el, (s, W, H) => {
      const n = W < 520, wd = world(), A = arrows(s);
      let stop = DQ.length - 1; for (let i = 0; i < DQ.length; i++) if (ans[i]) { stop = i; break; }
      const rh = (H - 16) / 4, sz = Math.min(rh * 0.6, 46);
      const bx = n ? W * 0.42 : W * 0.4, bw = n ? W - bx - 6 : Math.min(W * 0.55, 460), qx = bx + bw / 2;
      DQ.forEach((d, i) => {
        const y = 10 + rh * i + rh / 2, reached = i <= stop, onYes = reached && ans[i], onNo = reached && !ans[i];
        const g = S('g', { opacity: reached ? 1 : 0.35, style: 'cursor:pointer', role: 'button', 'aria-label': 'flip answer' });
        g.appendChild(R(bx, y - rh * 0.42, bw, rh * 0.84, { fill: 'var(--panel)', c: reached ? 'var(--accent)' : 'var(--grid)', w: reached ? 2 : 1, rx: 10 }));
        role(g, d.role, { x: bx + sz * 0.65, y, size: sz, state: reached ? 'highlight' : 'neutral' });
        const qt = d.q[wd] || d.q.plain, tx = bx + sz * 1.35, maxc = Math.max(12, Math.floor((bw - sz * 1.45 - 6) / 6.4));
        const parts = []; let line = ''; qt.split(' ').forEach(wd2 => { if ((line + ' ' + wd2).trim().length > maxc) { parts.push(line.trim()); line = wd2; } else line += ' ' + wd2; }); parts.push(line.trim());
        const shown = parts.slice(0, 3);
        shown.forEach((p, j) => g.appendChild(T(tx, y + (j - (shown.length - 1) / 2) * 14, p, { anchor: 'start', size: n ? 11 : 12 })));
        g.addEventListener('click', () => { ans[i] = !ans[i]; SFX('toggle'); f.redraw(); });
        s.appendChild(g);
        // yes-leaf on the left of the question box
        s.appendChild(L(bx - 4, y, bx - (n ? 16 : 30), y, { c: onYes ? 'var(--good)' : 'var(--grid)', w: onYes ? 3 : 1.5, arrow: A(onYes ? 'var(--good)' : 'var(--grid)') }));
        s.appendChild(T(bx - (n ? 10 : 17), y - 10, 'yes', { size: 11, fill: onYes ? 'var(--good)' : 'var(--muted)', bold: onYes }));
        role(s, 'target', { x: sz * 0.42 + 2, y, size: sz * 0.75, state: onYes ? 'good' : 'neutral' });
        const lt = sz * 0.85 + 6;
        s.appendChild(T(lt, y - (n ? 0 : 7), d.yes.n, { anchor: 'start', size: n ? 11 : 13, bold: onYes, fill: onYes ? 'var(--ink)' : 'var(--muted)' }));
        if (!n) s.appendChild(T(lt, y + 9, d.yes.c, { anchor: 'start', size: 11, fill: 'var(--muted)' }));
        // no-arrow down to the next question (or the last leaf)
        const ny = y + rh;
        s.appendChild(L(qx, y + rh * 0.42, qx, ny - rh * 0.44, { c: onNo ? 'var(--bad)' : 'var(--grid)', w: onNo ? 3 : 1.5, arrow: A(onNo ? 'var(--bad)' : 'var(--grid)') }));
        s.appendChild(T(qx + 8, y + rh / 2, 'no', { size: 11, fill: onNo ? 'var(--bad)' : 'var(--muted)', bold: onNo, anchor: 'start' }));
        if (d.no) {
          role(s, 'target', { x: bx + sz * 0.5, y: ny, size: sz * 0.75, state: onNo ? 'good' : 'neutral' });
          s.appendChild(T(bx + sz * 0.95 + 4, ny - (n ? 0 : 7), d.no.n, { size: n ? 11 : 13, bold: onNo, anchor: 'start', fill: onNo ? 'var(--ink)' : 'var(--muted)' }));
          if (!n) s.appendChild(T(bx + sz * 0.95 + 4, ny + 9, d.no.c, { size: 11, anchor: 'start', fill: 'var(--muted)' }));
        }
      });
      const pick = ans[stop] ? DQ[stop].yes : DQ[stop].no;
      const w = words();
      panel.innerHTML = '<b>Recommendation (MDA_09):</b> ' + pick.n + ' — <code>' + SG.esc(pick.c) + '</code>. Click a question box to flip its answer. Rule: multi-fidelity → Hyperband/BOHB; else complex/conditional → SMAC/TPE; else all real-valued: expensive → BO with GP, cheap → CMA-ES. Random search stays the honest baseline (usually better than grid). <em>The ' + SG.esc(w.learner) + ' being tuned is the same; only the search strategy changes.</em>';
    }, { height: 360, label: 'Which HPO method? decision path' });
    el.appendChild(panel);
    const un = SG.scene.onWorld(() => f.redraw());
    return () => { un(); f.destroy(); };
  }

  const secFocus = {
    id: 'focus',
    title: 'Where to focus: topic weight & your weak spots',
    tldr: 'Spend revision time where the course spent its pages and where your own quiz history shows mistakes.',
    check: { type: 'tf', q: 'A lecture with many slide pages is guaranteed to carry the most exam points.', answer: false,
      explain: 'Page count is only a proxy: no official weighting was published. Use it together with your own error rate to plan revision.' },
    html: `<p>Two charts to plan the last weeks before the exam:</p>
<ol><li><b>Topic weight</b> — how many pages each lecture (and its tutorial solutions) occupies in the course material, counted from the PDFs.
<ul><li>Longest decks: MDA_08 (HPO intro, 54 slides) and MDA_07 (evolutionary optimisation, 50 slides).</li><li>Shortest: MDA_04 (trees, 26 slides).</li><li>Long decks are not automatically worth more points, but they hide more definitions to learn.</li></ul></li>
<li><b>My weak spots</b> — read-only view of this guide's own quiz history in your browser: per module (or per [tag] of the Exam Prep quiz) the share of answers you got wrong. Nothing is uploaded.</li></ol>
<p><b>Planning rule:</b> priority = weight × error rate.</p>
<ul><li>A heavy topic you already master needs only spaced review.</li><li>A heavy topic with a red bar gets today's slot.</li><li>Re-run the quiz with "missed only" after revising.</li></ul>
<div class="note">The chart counts pages, not points. MDA_00 (organisation) and the R tutorial are excluded; combined tutorial sheets (03&04, 05&06) are split evenly between their two lectures.</div>`,
    food: '<p>Like <b>planning a week of prep in a restaurant</b>: the topic-weight chart is the <b>sales report</b>, the weak-spot chart the list of <b>plates sent back</b>. Practise the big seller that keeps coming back — high sales × high return rate. Where it breaks: sales are known exactly; the exam\'s point split is only estimated from page counts.</p>',
    football: '<p><b>Self-scouting film week</b>: the topic-weight chart is the <b>play-call frequency report</b> (what the exam runs most, estimated from the course\'s own tape), the weak-spot chart your <b>missed-assignment report</b>. A coverage you face every series and keep busting gets the most reps. Where it breaks: tendencies come from real games; page counts are only a proxy for exam questions.</p>',
    moto: '<p><b>Pre-season planning in the race workshop</b>: the topic-weight chart is the <b>track map counting each corner type</b> (estimated from the course pages), the weak-spot chart your <b>sector-time analysis</b>. Train the corner type that is both frequent and slow for you: frequency × time lost. Where it breaks: circuit layouts are known; the exam\'s question mix is only estimated.</p>',
    keyPoints: ['Pages per lecture are a proxy, not an official weighting.', 'Priority = topic weight × your own error rate.', 'The weak-spot chart reads the guide\'s local quiz history (read-only).', 'After revising, re-quiz the missed questions only.'],
    viz: [
      { title: 'Topic weight: course pages per lecture', caption: 'Slide pages (+ tutorial-solution pages) per lecture, counted from the PDFs; top 3 highlighted, hover a bar for exact numbers.', mount: mountWeight },
      { title: 'My weak spots (from your quiz history)', caption: 'Error rate per module or exam-quiz topic from this browser\'s progress store; shows example data until you have answered some questions.', mount: mountWeak }
    ]
  };

  /* lens analogies for the two picture sections (moto added, food/football extended) */
  secCheat.food = '<p>Like the <b>plating photos taped above the pass</b>: mid-service a cook glances at the picture instead of rereading the recipe. Each poster = one plating photo; redrawing it from memory = plating without the photo. Where it breaks: a photo shows one dish; a poster also encodes a rule (such as which denominator) that you must say out loud.</p>';
  secCheat.football = '<p>Like the <b>play diagrams on a QB\'s wristband</b>: under the play clock nobody reads paragraphs, the quarterback recognises the drawn formation instantly. Each poster = one wristband card (confusion matrix = "called blitz / no blitz" against "was blitz / wasn\'t"). Redrawing a poster from memory = drawing the play on the film-room whiteboard without the playbook.</p>';
  secCheat.moto = '<p>Like the <b>exploded-view diagrams on the workshop wall</b>: mid-job a mechanic glances at the drawing instead of reading the manual. Each poster = one exploded view (confusion matrix = the inspection sheet\'s four boxes, successive halving = qualifying knock-outs). Redrawing a poster from memory = reassembling the gearbox without the diagram. Where it breaks: a diagram shows parts; an exam poster also stands for a formula you must write down.</p>';
  secDrills.food = '<p>A <b>blind tasting</b>: you get the plate without the menu card and name the dish from what you see — jagged islands of flavour = small-k kNN, neat rectangular portions = a tree, a sauce reduced in rounds = successive halving. The more plates you identify, the faster you recognise them on exam day.</p>';
  secDrills.football = '<p><b>Film-room quiz</b>: the coach freezes the tape on a formation and you call it (Cover 2 or Cover 3, blitz or not) before he unpauses. Same here: freeze-frame of a plot, you call "overfitting", "bootstrap" or "better ROC" before reading the explanation.</p>';
  secDrills.moto = '<p><b>Diagnosis by photo</b>: the senior mechanic shows a worn tyre or spark plug and you name the cause before he tells you. Here the "worn parts" are plots: a curve that hits every point = overfitting, duplicates + never-picked items = bootstrap, many short sessions then a few long ones = successive halving. Commit to the diagnosis first, then check.</p>';

  if (!m.sections.some(s => s.id === 'visual-cheatsheet')) {
    m.sections.splice(1, 0, secFocus, secCheat, secDrills);
    m.quiz = (m.quiz || []).concat(QUIZ);
    m.flashcards = (m.flashcards || []).concat(CARDS);
    const addViz = (sid, v) => { const sec = m.sections.find(s => s.id === sid); if (sec) sec.viz = (sec.viz || []).concat(v); };
    addViz('pipeline', { title: 'The whole ML pipeline in one picture (your lens world)', caption: 'The whole pipeline drawn as kitchen, gridiron or workshop — switch the lens to redraw, click a station or step through.', mount: mountPipeScene });
    addViz('formulas', { title: 'Confusion matrix of real items', caption: 'Each cell shows the actual items: picture = true state, row = decision (rows = predicted, columns = truth, slide layout); metrics recompute below.', mount: mountCMScene });
    addViz('compare', [
      { title: 'HPO methods side by side (radar)', caption: 'Pick up to three methods; five properties from the comparison table, scored 0–3 — no method wins every axis.', mount: mountRadar },
      { title: 'Which HPO method? — the decision path', caption: 'Click a question to flip yes/no; the highlighted path ends at the MDA_09 recommendation (questions follow your lens).', mount: mountDecisionScene }
    ]);
  }
})();
