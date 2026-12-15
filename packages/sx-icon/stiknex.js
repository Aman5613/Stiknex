/*! sx-icon runtime - https://stiknex.site  (MIT)
 * <i class="sx sx-home"></i>   |   <sx-icon name="home" size="24"></sx-icon>
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.Stiknex = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  var DEFAULT_CDN = 'https://stiknex.site/icon-api';
  var doc = root.document;
  var script = doc && doc.currentScript;

  function guessCdn() {
    try {
      if (script && script.getAttribute('data-cdn')) return script.getAttribute('data-cdn').replace(/\/$/, '');
      if (script && script.src) return new URL('.', script.src).href.replace(/\/$/, ''); // folder of stiknex.js, e.g. https://stiknex.site/icon-api
    } catch (e) { /* ignore */ }
    if (typeof process !== 'undefined' && process.env && process.env.STIKNEX_CDN) return process.env.STIKNEX_CDN.replace(/\/$/, '');
    return DEFAULT_CDN;
  }

  var cfg = {
    cdn: guessCdn(),
    sets: ['line', 'stroke', 'clean', 'clean-outline', 'clean-solid', 'brand', 'logo'],
  };
  var memo = {}; // id -> Promise<string>
  var store = {}; // id -> resolved svg text

  function split(id) {
    var str = String(id || '');
    var m = /^([a-z0-9_-]+)[:\/](.+)$/i.exec(str);
    if (m) return { set: m[1].toLowerCase(), name: m[2] };
    return /^[a-z0-9][a-z0-9._-]*$/i.test(str) ? { set: '_', name: str } : null; // bare name -> best match in any set
  }
  function qs(o) {
    var a = [];
    if (o) ['size', 'color', 'stroke', 'bg'].forEach(function (k) { if (o[k] != null) a.push(k + '=' + encodeURIComponent(o[k])); });
    return a.length ? '?' + a.join('&') : '';
  }
  function need(id) {
    var p = split(id);
    if (!p) throw new Error('Stiknex: use "set:name", e.g. "line:home" (got "' + id + '")');
    return p;
  }

  function svgUrl(id, o) { var p = need(id); return cfg.cdn + '/svg/' + p.set + '/' + p.name + '.svg' + qs(o); }
  function pngUrl(id, o) { var p = need(id); return cfg.cdn + '/png/' + p.set + '/' + p.name + '.png' + qs(o); }
  function cssUrl(ids) { return cfg.cdn + '/css/bundle.css?icons=' + [].concat(ids).join(','); }

  // local-first: every icon that was fetched once is kept in localStorage, so next visit it renders instantly and offline
  var LS = 'sx1:', ls = null;
  try { ls = root.localStorage; } catch (e) { ls = null; }
  function lsGet(id) { try { return ls && ls.getItem(LS + cfg.cdn + '|' + id); } catch (e) { return null; } }
  function lsSet(id, t) {
    if (!ls) return;
    try { ls.setItem(LS + cfg.cdn + '|' + id, t); }
    catch (e) { try { for (var i = ls.length - 1; i >= 0; i--) { var k = ls.key(i); if (k && k.indexOf(LS) === 0) ls.removeItem(k); } } catch (e2) { /* ignore */ } }
  }

  function fetchSvg(id) {
    if (memo[id]) return memo[id];
    need(id);
    var hit = lsGet(id);
    if (hit) { store[id] = hit; memo[id] = Promise.resolve(hit); return memo[id]; }
    var p = fetch(svgUrl(id)).then(function (r) {
      if (!r.ok) throw new Error('Stiknex: icon not found: ' + id);
      return r.text();
    }).then(function (t) { store[id] = t; lsSet(id, t); return t; });
    memo[id] = p;
    p.catch(function () { delete memo[id]; });
    return p;
  }
  function peek(id) { return store[id] || ''; }

  function transform(svg, o) {
    o = o || {};
    if (o.size != null) {
      svg = svg.replace(/(<svg[^>]*?)\swidth="[^"]*"/, '$1').replace(/(<svg[^>]*?)\sheight="[^"]*"/, '$1')
        .replace('<svg', '<svg width="' + o.size + '" height="' + o.size + '"');
    }
    if (o.strokeWidth != null) svg = svg.replace(/stroke-width="[\d.]+"/g, 'stroke-width="' + o.strokeWidth + '"');
    if (o.color) svg = svg.replace(/currentColor/g, o.color);
    return svg;
  }
  function getSvg(id, o) { return fetchSvg(id).then(function (s) { return transform(s, o); }); }

  function api(path) {
    return fetch(cfg.cdn + path).then(function (r) { if (!r.ok) throw new Error('Stiknex API ' + r.status); return r.json(); });
  }
  function search(q, o) {
    o = o || {};
    var a = ['q=' + encodeURIComponent(q || '')];
    ['set', 'cat', 'style', 'type', 'dim', 'page', 'limit', 'mode'].forEach(function (k) { if (o[k] != null) a.push(k + '=' + encodeURIComponent(o[k])); });
    return api('/api/search?' + a.join('&'));
  }
  function sets() { return api('/api/sets'); }

  function configure(o) {
    if (o && o.cdn) { cfg.cdn = String(o.cdn).replace(/\/$/, ''); memo = {}; store = {}; }
    if (o && o.sets) cfg.sets = o.sets;
    return cfg;
  }

  // ---------- class based usage (browser only) ----------
  // <i class="sx sx-apple"> -> icon "apple" (the server picks the best set). Long form sx-<set>-<name> also works.
  function resolve(cls) {
    if (cls.indexOf('sx-') !== 0) return null;
    var rest = cls.slice(3);
    if (!rest || /^(sm|lg|xl|2x|3x)$/.test(rest) || /^(anim|rotate|flip|bg|ring)-/.test(rest)) return null;
    return '_:' + rest;
  }

  function apply(el) {
    var id = null;
    for (var i = 0; i < el.classList.length; i++) {
      var r = resolve(el.classList[i]);
      if (r) { id = r; break; }
    }
    if (!id) return;
    if (el.__sx === id) return;
    el.__sx = id;
    fetchSvg(id).then(function (svg) {
      if (el.__sx !== id) return;
      var uri = 'url("data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22') + '")';
      if (/currentColor/.test(svg)) {
        el.style.setProperty('--sx', uri); // monochrome -> CSS mask, follows text color
      } else {
        el.style.background = uri + ' center/100% 100% no-repeat'; // multicolor logo
        el.style.setProperty('-webkit-mask', 'none');
        el.style.setProperty('mask', 'none');
      }
    }).catch(function (err) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[stiknex-icon] Could not load icon "' + id + '":', err && err.message ? err.message : err);
      }
    });
  }

  function scan(node) {
    if (!doc) return;
    var base = node && node.querySelectorAll ? node : doc;
    if (node && node.classList && node.classList.contains('sx')) apply(node);
    var list = base.querySelectorAll('.sx');
    for (var i = 0; i < list.length; i++) apply(list[i]);
  }

  function init() {
    scan();
    if (!root.MutationObserver) return;
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'attributes') { if (m.target.classList && m.target.classList.contains('sx')) apply(m.target); }
        else for (var j = 0; j < m.addedNodes.length; j++) if (m.addedNodes[j].nodeType === 1) scan(m.addedNodes[j]);
      }
    }).observe(doc.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }

  // ---------- <sx-icon name="line:home" size="24" color="red" stroke-width="1.5"> ----------
  if (doc && root.customElements && !root.customElements.get('sx-icon')) {
    var SxIcon = class extends root.HTMLElement {
      static get observedAttributes() { return ['name', 'size', 'color', 'stroke-width']; }
      connectedCallback() { this.style.display = 'inline-flex'; this.render(); }
      attributeChangedCallback() { if (this.isConnected) this.render(); }
      render() {
        var self = this, n = this.getAttribute('name');
        if (!n) return;
        var size = this.getAttribute('size') || '24';
        this.style.width = this.style.height = /^\d+$/.test(size) ? size + 'px' : size;
        if (this.getAttribute('color')) this.style.color = this.getAttribute('color');
        fetchSvg(n).then(function (s) {
          if (self.getAttribute('name') !== n) return;
          self.innerHTML = transform(s, { size: '100%', strokeWidth: self.getAttribute('stroke-width') });
        }).catch(function () { self.textContent = ''; });
      }
    };
    root.customElements.define('sx-icon', SxIcon);
  }

  if (doc && !(script && script.getAttribute('data-auto') === 'false')) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { version: '1.0.0', configure: configure, svgUrl: svgUrl, pngUrl: pngUrl, cssUrl: cssUrl, fetchSvg: fetchSvg, getSvg: getSvg, transform: transform, peek: peek, search: search, sets: sets, scan: scan };
});
