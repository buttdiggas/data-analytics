/* sg-base.js — shared foundation for the study guide. Loaded FIRST, before modules and app.js.
   Content modules may rely ONLY on the API defined here (see CONTRACT.md). */
(function () {
  'use strict';
  const SVGNS = 'http://www.w3.org/2000/svg';
  const lensListeners = [];
  let currentLens = 'food';
  try { const s = localStorage.getItem('sg.lens'); if (s === 'food' || s === 'football' || s === 'moto' || s === 'plain') currentLens = s; } catch (e) {}

  function append(el, kids) {
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false) continue;
      el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
    }
  }
  function setAttrs(el, attrs, isSvg) {
    if (!attrs) return;
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'class' && !isSvg) el.className = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  /** h('div', {class:'x', onclick: fn, html:'<b>raw</b>'}, child1, 'text', [more]) */
  function h(tag, attrs, ...kids) { const el = document.createElement(tag); setAttrs(el, attrs, false); append(el, kids); return el; }
  /** svg('circle', {cx:1, cy:2, r:3, fill:'var(--c1)'}) */
  function svg(tag, attrs, ...kids) { const el = document.createElementNS(SVGNS, tag); setAttrs(el, attrs, true); append(el, kids); return el; }

  /** Seeded PRNG in [0,1). rng(42)() */
  function rng(seed) { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  /** Standard normal from a uniform rng */
  function randn(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  /** Linear scale: scale([d0,d1],[r0,r1])(x) */
  function scale(dom, ran) { const [d0, d1] = dom, [r0, r1] = ran; const f = x => r0 + (x - d0) / ((d1 - d0) || 1) * (r1 - r0); f.invert = y => d0 + (y - r0) / ((r1 - r0) || 1) * (d1 - d0); return f; }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  /** fmt(x, d=2) — THE number formatter for anything shown to the user: rounds to at most d decimals
      (default 2, the site-wide cap), strips trailing zeros ("0.5", "0.25", integers stay "3"), avoids "-0". */
  function fmt(x, d = 2) { if (!Number.isFinite(x)) return String(x); const r = +x.toFixed(d); return (Object.is(r, -0) ? 0 : r).toString(); }
  /** sig(x, s=2) — exception formatter for small values where 2-dp rounding would destroy the meaning
      (0.0134 -> "0.013", 0.0016 -> "0.0016", lr 0.001): |x| >= 0.1 (or 0) behaves like fmt(x, 2); smaller
      magnitudes keep s significant digits. Use ONLY for such values (tiny gains, p-values, probabilities, cp, sd). */
  function sig(x, s = 2) { if (!Number.isFinite(x)) return String(x); if (x === 0 || Math.abs(x) >= 0.1) return fmt(x, 2); return (+x.toPrecision(s)).toString(); }
  /** Categorical colour n (1..6) as CSS var, usable in SVG fill/stroke */
  function color(n) { return `var(--c${((n - 1) % 6 + 6) % 6 + 1})`; }

  /** fig(parent, draw, opts) — responsive SVG figure. draw(svgEl, W, H) is called on mount and on resize; clear & redraw inside.
      opts.height (px, default 320). Returns {el, svg, redraw, destroy}. */
  function fig(parent, draw, opts = {}) {
    const box = h('div', { class: 'fig', style: { minHeight: (opts.height || 320) + 'px' } });
    const s = svg('svg', { role: 'img', 'aria-label': opts.label || 'interactive figure' });
    box.appendChild(s); parent.appendChild(box);
    const redraw = () => { const W = s.clientWidth || box.clientWidth || 600, H = s.clientHeight || opts.height || 320; while (s.firstChild) s.removeChild(s.firstChild); try { draw(s, W, H); } catch (e) { console.error('[SG fig]', e); } };
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => redraw()); ro.observe(box); }
    requestAnimationFrame(redraw);
    return { el: box, svg: s, redraw, destroy() { if (ro) ro.disconnect(); } };
  }

  let idc = 0;
  /** slider({label, min, max, step, value, format(v)->string, onInput(v)}) -> element */
  function slider(o) {
    const id = o.id || 'sgs' + (++idc);
    const out = h('output', { for: id, class: 'sg-out' }, o.format ? o.format(o.value) : String(o.value));
    const inp = h('input', { type: 'range', id, min: o.min, max: o.max, step: o.step || 1, value: o.value });
    inp.addEventListener('input', () => { const v = +inp.value; out.textContent = o.format ? o.format(v) : String(v); o.onInput && o.onInput(v); });
    return h('label', { class: 'sg-slider', for: id }, h('span', { class: 'sg-lab' }, o.label), inp, out);
  }
  /** button(label, onClick, {kind:'primary'|'ghost'}) */
  function button(label, onClick, o = {}) { return h('button', { type: 'button', class: 'sg-btn ' + (o.kind || ''), onclick: onClick }, label); }
  /** select({label, options:[{value,label}], value, onChange}) */
  function select(o) {
    const id = o.id || 'sgsel' + (++idc);
    const sel = h('select', { id }, o.options.map(op => h('option', { value: op.value, selected: op.value === o.value }, op.label)));
    sel.addEventListener('change', () => o.onChange && o.onChange(sel.value));
    return h('label', { class: 'sg-select', for: id }, h('span', { class: 'sg-lab' }, o.label), sel);
  }
  /** controls(...elements) — a wrapping row for sliders/buttons under a figure */
  function controls(...kids) { return h('div', { class: 'sg-controls' }, kids); }

  function lens() { return currentLens; }
  function setLens(l) { if (l === currentLens) return; currentLens = l; try { localStorage.setItem('sg.lens', l); } catch (e) {} lensListeners.slice().forEach(cb => { try { cb(l); } catch (e) { console.error(e); } }); }
  /** onLens(cb) -> unsubscribe fn */
  function onLens(cb) { lensListeners.push(cb); return () => { const i = lensListeners.indexOf(cb); if (i >= 0) lensListeners.splice(i, 1); }; }

  const modules = [];
  function registerModule(m) {
    if (!m || !m.id) { console.error('[SG] module without id', m); return; }
    if (modules.some(x => x.id === m.id)) { console.warn('[SG] duplicate module', m.id); return; }
    modules.push(m); modules.sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  window.SG = { h, svg, rng, randn, scale, esc, fmt, sig, color, fig, slider, button, select, controls, lens, setLens, onLens, registerModule, modules, version: 1 };
})();
