/*! sx-classes runtime (CDN) - one <script>, plain class names (flex, p-4, md:bg-teal-500, w-[13px]). MIT.
 *  <script src="https://stiknex.site/class-api/sx-classes.js"></script>
 *  The page's class names are sent to the Stiknex Classes API, which returns CSS for exactly those classes. The CSS is
 *  cached in localStorage: the next visit styles the page instantly (even offline), then only changes are re-requested.
 *  Need zero network? use sx-classes.full.js (engine inside) or the Vite plugin. */
(function () {
  'use strict';
  var cur = document.currentScript, src = (cur && cur.src) || '', base = (cur && cur.getAttribute('data-api')) || src.replace(/\/sx-classes(\.full)?\.js(\?.*)?$/, '') || 'https://stiknex.site/class-api';
  var VER = 'sxc1', KEY = VER + ':css', KNOWN = VER + ':known', style = document.createElement('style'), known = Object.create(null), dirty = false, timer = 0, busy = false, again = false;
  style.setAttribute('data-sx-classes', ''); (document.head || document.documentElement).appendChild(style);
  try { var c = localStorage.getItem(KEY), k = localStorage.getItem(KNOWN); if (c && k) { style.textContent = c; JSON.parse(k).forEach(function (n) { known[n] = 1; }); } } catch (e) {}
  // quick filter: skip tokens that cannot be utilities (saves the round trip for app-specific class names)
  var MAYBE = /^[!-]?[a-z0-9\[][a-z0-9_:\/%.\-\[\]#(),!=&'"*+|~$^?]*$/i, seen = Object.create(null);
  function collect(root) {
    var els = root.nodeType === 1 ? [root].concat([].slice.call(root.querySelectorAll('[class]'))) : [];
    for (var i = 0; i < els.length; i++) { var cn = els[i].getAttribute && els[i].getAttribute('class'); if (!cn) continue; var parts = cn.split(/\s+/); for (var j = 0; j < parts.length; j++) { var t = parts[j]; if (t && t.length < 160 && !seen[t] && MAYBE.test(t)) { seen[t] = 1; if (!known[t]) { known[t] = 1; dirty = true; } } } }
    if (dirty) schedule();
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(sync, 30); }
  function sync() {
    if (busy) { again = true; return; } busy = true; dirty = false;
    var list = Object.keys(known).sort(), q = encodeURIComponent(list.join(',')), done = function (css) {
      if (typeof css === 'string') { style.textContent = css; try { localStorage.setItem(KEY, css); localStorage.setItem(KNOWN, JSON.stringify(list)); } catch (e) {} }
      busy = false; if (again || dirty) { again = false; schedule(); }
    };
    var req = q.length < 6000 ? fetch(base + '/css?c=' + q) : fetch(base + '/css', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ c: list }) });
    req.then(function (r) { return r.ok ? r.text() : null; }).then(done, function () { done(); });
  }
  function start() {
    collect(document.documentElement);
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.type === 'attributes') collect(m.target); else for (var j = 0; j < m.addedNodes.length; j++) if (m.addedNodes[j].nodeType === 1) collect(m.addedNodes[j]); } })
      .observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.sxClasses = { refresh: function () { seen = Object.create(null); collect(document.documentElement); sync(); }, api: base };
})();
