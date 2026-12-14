// Find & Replace engine for the contenteditable notepad.
// Works on the live DOM with Range objects (no <mark> wrapping), so it never touches the saved HTML,
// never breaks Yjs/sync, and matches that span several inline elements ("he<b>llo</b>") still work.
const BLOCK = /^(P|DIV|LI|H[1-6]|TD|TH|BLOCKQUOTE|PRE|TR|UL|OL|TABLE|FIGURE|FIGCAPTION|HR|SECTION)$/;

const blockOf = (node, root) => {
  let el = node.parentElement;
  while (el && el !== root && !BLOCK.test(el.tagName)) el = el.parentElement;
  return el || root;
};

export function buildTextMap(root) {
  const segs = [];
  let text = "";
  let lastBlock = null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && n.parentElement.closest("[data-nb-skip],script,style") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  let n;
  while ((n = walker.nextNode())) {
    const b = blockOf(n, root);
    if (lastBlock && b !== lastBlock) { segs.push({ node: null, start: text.length, len: 1 }); text += "\n"; }
    lastBlock = b;
    segs.push({ node: n, start: text.length, len: n.nodeValue.length });
    text += n.nodeValue;
  }
  return { text, segs };
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function buildRegex(query, { matchCase = false, wholeWord = false, regex = false } = {}) {
  if (!query) return null;
  let src = regex ? query : esc(query);
  if (wholeWord) src = `(?<![\\p{L}\\p{N}_])(?:${src})(?![\\p{L}\\p{N}_])`;
  try { return new RegExp(src, `g${matchCase ? "" : "i"}u`); } catch { return null; }
}

function locate(segs, idx, isEnd) {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (!s.node) continue;
    if (idx >= s.start && (idx < s.start + s.len || (isEnd && idx === s.start + s.len))) return { node: s.node, offset: idx - s.start };
  }
  return null;
}

export function findRanges(root, query, opts = {}) {
  const re = buildRegex(query, opts);
  if (!root || !re) return [];
  const { text, segs } = buildTextMap(root);
  const out = [];
  let m;
  let guard = 0;
  while ((m = re.exec(text)) && guard++ < 5000) {
    if (m[0] === "") { re.lastIndex++; continue; }
    const a = locate(segs, m.index, false);
    const b = locate(segs, m.index + m[0].length, true);
    if (!a || !b) continue;
    const r = document.createRange();
    try { r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset); out.push(r); } catch { /* stale node */ }
  }
  return out;
}

export function clearHighlights() {
  try { if (typeof CSS !== "undefined" && CSS.highlights) { CSS.highlights.delete("nb-find"); CSS.highlights.delete("nb-find-current"); } } catch { /* ignore */ }
}

export function paintHighlights(ranges, currentIndex) {
  clearHighlights();
  if (typeof CSS === "undefined" || !CSS.highlights || typeof Highlight === "undefined") return;
  try {
    CSS.highlights.set("nb-find", new Highlight(...ranges));
    if (ranges[currentIndex]) CSS.highlights.set("nb-find-current", new Highlight(ranges[currentIndex]));
  } catch { /* ignore */ }
}

/** Scroll the current match into the middle of its scroll parent (no focus steal). */
export function revealRange(range, scroller) {
  if (!range) return;
  const rect = range.getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) return;
  const host = scroller || document.scrollingElement;
  const hr = host.getBoundingClientRect ? host.getBoundingClientRect() : { top: 0, height: window.innerHeight };
  const delta = rect.top - hr.top - hr.height / 2;
  if (Math.abs(delta) > hr.height / 3) host.scrollBy({ top: delta, behavior: "smooth" });
}

function selectRange(range) {
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

export function replaceOne(editor, range, replacement) {
  if (!range) return false;
  editor.focus({ preventScroll: true });
  selectRange(range);
  document.execCommand("insertText", false, replacement);
  return true;
}

export function replaceAll(editor, query, replacement, opts) {
  let count = 0;
  // Re-scan from the end each pass so earlier ranges stay valid while we edit.
  const ranges = findRanges(editor, query, opts);
  editor.focus({ preventScroll: true });
  for (let i = ranges.length - 1; i >= 0; i--) {
    selectRange(ranges[i]);
    document.execCommand("insertText", false, replacement);
    count++;
  }
  return count;
}
