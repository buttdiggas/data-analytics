/* linux-warning.js — a full-screen "warning" (rickroll) for desktop Linux visitors.
   Android and ChromeOS also report "Linux" in the user agent; they are excluded.
   Dismissible; it does not show again in the same tab session. */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  var isLinux = /linux/i.test(plat + ' ' + ua) && !/android|cros/i.test(ua);
  if (!isLinux) return;

  // After the warning: Clippy thanks Ben, with a big gong "DONG".
  function dong() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var ac = new AC(), t = ac.currentTime, out = ac.createGain();
      out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 4); out.connect(ac.destination);
      [[98, 1], [196.5, 0.5], [262, 0.35], [415, 0.2]].forEach(function (p) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.frequency.setValueAtTime(p[0] * 1.03, t); o.frequency.exponentialRampToValueAtTime(p[0], t + 0.4);
        g.gain.value = p[1]; o.connect(g); g.connect(out); o.start(t); o.stop(t + 4.1);
      });
    } catch (e) {}
  }
  function thanksBen(withSound) {
    if (withSound && !(window.SG && SG.sfx && SG.sfx.muted && SG.sfx.muted())) dong();
    var tries = 0;
    (function trySay() {
      if (window.SG && SG.mascot && SG.mascot.say) { SG.mascot.say('<b>DONG!</b> 🔔 thanks ben', { mood: 'cheer', duration: 6000 }); return; }
      if (++tries < 20) setTimeout(trySay, 250);
    })();
  }
  // Ben's birthday request: a tiny cartoon doodle on Clippy, Linux only. Re-added if Clippy's SVG is rebuilt.
  function doodle() {
    var svg = document.querySelector('.sg-mascot svg.sgm-svg');
    if (!svg || svg.querySelector('.sgm-ben')) return;
    var NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'sgm-ben');
    g.setAttribute('transform', 'translate(50 64)');
    g.innerHTML = '<circle cx="-2.1" cy="0" r="2" fill="#f2b8a0" stroke="#3a2a24" stroke-width=".8"/>' +
      '<circle cx="2.1" cy="0" r="2" fill="#f2b8a0" stroke="#3a2a24" stroke-width=".8"/>' +
      '<rect x="-1.5" y="-7.5" width="3" height="7" rx="1.5" fill="#f2b8a0" stroke="#3a2a24" stroke-width=".8"/>' +
      '<title>happy birthday ben</title>';
    svg.appendChild(g);
  }
  setInterval(doodle, 1500);

  try { if (sessionStorage.getItem('sg.linuxWarned')) { setTimeout(function () { thanksBen(false); }, 1500); return; } } catch (e) {}

  function show() {
    var o = document.createElement('div');
    o.setAttribute('role', 'alertdialog');
    o.setAttribute('aria-modal', 'true');
    o.setAttribute('aria-label', 'Linux warning');
    o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;gap:16px;padding:20px;background:repeating-linear-gradient(45deg,#111 0 24px,#2a2a00 24px 48px);' +
      'color:#fff;font:600 18px/1.4 system-ui,sans-serif;text-align:center;overflow:auto';
    o.innerHTML =
      '<div style="font-size:clamp(40px,9vw,110px);line-height:1;color:#ffd400;text-shadow:0 0 18px #f00">&#9888; WARNING &#9888;</div>' +
      '<div style="font-size:clamp(18px,3vw,30px);max-width:40ch">LINUX USER DETECTED.<br>Critical security briefing below. Please watch in full.</div>' +
      '<div style="width:min(90vw,800px);aspect-ratio:16/9;background:#000;border:4px solid #ffd400">' +
      '<iframe style="width:100%;height:100%;border:0" src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&playsinline=1&loop=1&playlist=dQw4w9WgXcQ&enablejsapi=1" ' +
      'title="Security briefing" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>' +
      '<div class="lw-hint" style="font-size:15px;opacity:.85">(click anywhere for sound)</div>' +
      '<button type="button" style="font:700 16px system-ui,sans-serif;padding:12px 22px;border-radius:10px;border:0;' +
      'background:#ffd400;color:#111;cursor:pointer">I use Arch, btw. Let me study.</button>';
    function close() {
      o.remove();
      try { sessionStorage.setItem('sg.linuxWarned', '1'); } catch (e) {}
      document.removeEventListener('keydown', onKey);
      thanksBen(true);
    }
    function onKey(e) { if (e.key === 'Escape') close(); else unmute(); }
    // Browsers only allow muted autoplay; unmute on the first gesture on the overlay.
    var unmuted = false;
    function unmute(e) {
      if (unmuted || (e && e.target && e.target.tagName === 'BUTTON')) return;
      var f = o.querySelector('iframe');
      if (!f || !f.contentWindow) return;
      ['unMute', 'playVideo'].forEach(function (fn) {
        f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args: [] }), '*');
      });
      unmuted = true;
      var hint = o.querySelector('.lw-hint'); if (hint) hint.remove();
    }
    o.addEventListener('pointerdown', unmute);
    o.querySelector('button').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(o);
    o.querySelector('button').focus();
  }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
})();
