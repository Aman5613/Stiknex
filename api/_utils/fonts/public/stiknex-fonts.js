/*! sx-fonts - Stiknex Fonts runtime (MIT). Fonts keep their own open licences: https://stiknex.site/fonts/licenses
 * Browser:  <script src=".../stiknex-fonts.js" defer></script>   then   <p class="sx-inter-700">
 * Node/bundlers: require('sx-fonts') -> helpers (classFor, parseClass, cssUrl, configure, search, family)
 * Local-first: the CSS for each class is saved in localStorage and applied before the network answers. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else { root.SxFonts = factory(root); if (root.document) root.SxFonts.start(); }
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  var DEFAULT_CDN = 'https://stiknex.site/font-api';
  var RE = /^sx-([a-z0-9]+(?:-[a-z0-9]+)*?)-([1-9]00)(-italic)?$/;
  var cfg = { cdn: DEFAULT_CDN };
  var NS = 'sxf1:';

  function configure(o) { if (o && o.cdn) cfg.cdn = String(o.cdn).replace(/\/+$/, ''); return cfg; }
  function parseClass(c) { var m = RE.exec(String(c)); return m ? { slug: m[1], weight: +m[2], italic: !!m[3], cls: m[0] } : null; }
  function classFor(slug, weight, italic) { return 'sx-' + String(slug).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + (weight || 400) + (italic ? '-italic' : ''); }
  function cssUrl(classes) { return cfg.cdn + '/css?c=' + [].concat(classes).join(','); }
  function get(path) { return fetch(cfg.cdn + path).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function search(q, o) { o = o || {}; var qs = 'q=' + encodeURIComponent(q || '') + (o.cat ? '&cat=' + o.cat : '') + (o.lang ? '&lang=' + o.lang : '') + (o.page ? '&page=' + o.page : ''); return get('/families?' + qs); }
  function family(slug) { return get('/family/' + encodeURIComponent(slug)); }

  // ---------- browser runtime ----------
  var have = new Set(), miss = new Set(), pending = new Set(), timer = null, style = null;
  function ls() { try { return root.localStorage; } catch (e) { return null; } }
  function inject(css) {
    if (!style) { style = document.createElement('style'); style.id = 'sx-fonts-style'; document.head.appendChild(style); }
    style.appendChild(document.createTextNode(css));
    css.replace(/\.(sx-[a-z0-9-]+)\{/g, function (_, c) { have.add(c); return _; });
  }
  function absolute(css) { return css.replace(/url\((\/font-api)\//g, 'url(' + cfg.cdn + '/'); }
  function loadCache() {
    var s = ls(); if (!s) return;
    try {
      var idx = JSON.parse(s.getItem(NS + 'idx') || '[]');
      miss = new Set(JSON.parse(s.getItem(NS + 'miss') || '[]'));
      idx.forEach(function (k) { var v = s.getItem(NS + 'c:' + k); if (v) inject(v); });
    } catch (e) { /* ignore */ }
  }
  function save(classes, css) {
    var s = ls(); if (!s) return;
    try {
      var k = classes.slice().sort().join(',');
      var idx = JSON.parse(s.getItem(NS + 'idx') || '[]');
      if (idx.indexOf(k) < 0) idx.push(k);
      s.setItem(NS + 'c:' + k, css); s.setItem(NS + 'idx', JSON.stringify(idx.slice(-60)));
      var unknown = classes.filter(function (c) { return !have.has(c); });
      unknown.forEach(function (c) { miss.add(c); });
      s.setItem(NS + 'miss', JSON.stringify(Array.from(miss).slice(-300)));
    } catch (e) { /* quota - ignore */ }
  }
  function flush() {
    timer = null;
    var list = Array.from(pending); pending.clear();
    if (!list.length) return;
    fetch(cssUrl(list)).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (css) { css = absolute(css); inject(css); save(list, css); })
      .catch(function () { list.forEach(function (c) { /* retry on next scan */ void c; }); });
  }
  function want(c) {
    if (have.has(c) || miss.has(c) || pending.has(c) || !RE.test(c)) return;
    pending.add(c);
    if (!timer) timer = setTimeout(flush, 16);
  }
  function scan(node) {
    if (!node || node.nodeType !== 1) return;
    var els = [node].concat(Array.prototype.slice.call(node.querySelectorAll('[class*="sx-"]')));
    els.forEach(function (el) { var cl = el.classList; if (cl) for (var i = 0; i < cl.length; i++) want(cl[i]); });
  }
  function start() {
    if (start.done || !root.document) return; start.done = true;
    var s = document.currentScript && document.currentScript.src;
    if (s && !/^(https?:)?\/\/stiknex\.site\//.test(s)) { try { cfg.cdn = new URL('.', s).href.replace(/\/+$/, ''); } catch (e) { /* keep default */ } }
    loadCache();
    var run = function () {
      scan(document.documentElement);
      new MutationObserver(function (ms) {
        ms.forEach(function (m) {
          if (m.type === 'attributes') scan(m.target); else m.addedNodes.forEach(scan);
        });
      }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
  }

  return { configure: configure, parseClass: parseClass, classFor: classFor, cssUrl: cssUrl, search: search, family: family, start: start, RE: RE };
});
