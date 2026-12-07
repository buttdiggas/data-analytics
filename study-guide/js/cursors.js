/* cursors.js — tiny delegated helper for css/cursors.css. Touches no module code paths:
   1. orients threshold lines marked cursor:grab (vertical line -> ew-resize, horizontal -> ns-resize) on hover;
   2. while a pointer is down on a draggable mark, sets html.sg-drag / sg-drag-ew / sg-drag-ns so the cursor
      holds (grabbing or the resize arrow) even when the pointer slides off a thin handle. Mouse/pen only. */
(function () {
  'use strict';
  const root = document.documentElement;
  const DRAG = '[data-out], [data-res], [data-drag], [draggable="true"], .drag, .drag-handle, .handle, [data-axis], ' +
    '[style*="cursor: grab"], [style*="cursor:grab"], [style*="ew-resize"], [style*="ns-resize"]';
  const SURFACES = 'svg[aria-label="Split finder" i], svg[data-drag-surface]';
  const isLine = el => el && el.namespaceURI === 'http://www.w3.org/2000/svg' && el.tagName.toLowerCase() === 'line';
  function orient(el) {
    if (!isLine(el)) return;
    const c = el.style.cursor;
    if (c !== 'grab' && c !== 'ew-resize' && c !== 'ns-resize') return;
    const x1 = +el.getAttribute('x1'), x2 = +el.getAttribute('x2'), y1 = +el.getAttribute('y1'), y2 = +el.getAttribute('y2');
    if (Math.abs(x1 - x2) < 0.5 && Math.abs(y1 - y2) > 0.5) el.style.cursor = 'ew-resize';
    else if (Math.abs(y1 - y2) < 0.5 && Math.abs(x1 - x2) > 0.5) el.style.cursor = 'ns-resize';
  }
  function axisOf(el) {
    const c = (el.style && el.style.cursor) || getComputedStyle(el).cursor;
    return c === 'ew-resize' || c === 'col-resize' ? 'ew' : c === 'ns-resize' || c === 'row-resize' ? 'ns' : '';
  }
  let on = '';
  const stop = () => { if (on) { root.classList.remove(on); on = ''; } };
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') orient(e.target); }, true);
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0 || !e.target || !e.target.closest) return;
    let el = e.target.closest(DRAG);
    if (!el) {   // drag-anywhere surfaces: pressing the plot moves the threshold line, so borrow that line's axis
      const surf = e.target.closest(SURFACES);
      el = surf && surf.querySelector('line[style*="grab"], line[style*="resize"]');
    }
    if (!el || el.matches('input, textarea, select, button, a[href]')) return;
    orient(el);
    const ax = axisOf(el);
    stop(); on = ax ? 'sg-drag-' + ax : 'sg-drag'; root.classList.add(on);
  }, true);
  ['pointerup', 'pointercancel', 'dragend'].forEach(t => window.addEventListener(t, stop, true));
  window.addEventListener('blur', stop);   // window only (element blurs do not bubble to a bubbling listener)
  document.addEventListener('visibilitychange', stop);
})();
