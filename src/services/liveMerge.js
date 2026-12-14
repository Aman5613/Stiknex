// Phase 4: small, dependency-free merge helpers used by the live whiteboard and sticky notes.

/** Elements whose (version, versionNonce) differ from what peers already know. `known` is mutated. */
export function diffChangedElements(elements, known) {
  const out = [];
  for (const el of elements || []) {
    if (!el || !el.id) continue;
    const sig = `${el.version}:${el.versionNonce}`;
    if (known.get(el.id) !== sig) {
      known.set(el.id, sig);
      out.push(el);
    }
  }
  return out;
}

/** Mark elements as already shared (e.g. right after applying a remote update) so they are not echoed back. */
export function markKnown(elements, known) {
  for (const el of elements || []) if (el?.id) known.set(el.id, `${el.version}:${el.versionNonce}`);
}

/**
 * Replays the edit "prev -> next" (made on another device) onto `local`, which may have diverged.
 * Returns the merged string. Falls back to `next` (last-writer-wins) if the edit cannot be anchored.
 */
export function applyTextPatch(local, prev, next) {
  local = typeof local === "string" ? local : "";
  if (typeof prev !== "string" || typeof next !== "string") return typeof next === "string" ? next : local;
  if (local === prev) return next;
  if (local === next) return local;

  let p = 0;
  const min = Math.min(prev.length, next.length);
  while (p < min && prev.charCodeAt(p) === next.charCodeAt(p)) p++;
  let s = 0;
  while (s < min - p && prev.charCodeAt(prev.length - 1 - s) === next.charCodeAt(next.length - 1 - s)) s++;
  const removed = prev.slice(p, prev.length - s);
  const inserted = next.slice(p, next.length - s);
  const before = prev.slice(Math.max(0, p - 24), p); // context that precedes the edit
  const after = prev.slice(prev.length - s, prev.length - s + 24); // context that follows it

  // Candidate positions: same offset first, then wherever the preceding context now lives.
  const candidates = [p];
  if (before) {
    let i = local.indexOf(before);
    while (i !== -1 && candidates.length < 8) {
      candidates.push(i + before.length);
      i = local.indexOf(before, i + 1);
    }
  } else candidates.push(0);

  for (const at of candidates) {
    if (at < 0 || at > local.length) continue;
    if (local.slice(at, at + removed.length) !== removed) continue;
    const tail = local.slice(at + removed.length, at + removed.length + after.length);
    if (after && !tail.startsWith(after.slice(0, tail.length))) continue;
    if (before && !local.slice(Math.max(0, at - before.length), at).endsWith(before.slice(-Math.min(before.length, at)))) continue;
    return local.slice(0, at) + inserted + local.slice(at + removed.length);
  }
  return next; // cannot anchor safely
}

/** Trailing+leading throttle that always delivers the latest arguments. */
export function throttleLatest(fn, ms) {
  let last = 0;
  let timer = null;
  let pending = null;
  const run = () => {
    timer = null;
    last = Date.now();
    const args = pending;
    pending = null;
    if (args) fn(...args);
  };
  const t = (...args) => {
    pending = args;
    const wait = ms - (Date.now() - last);
    if (wait <= 0) {
      if (timer) { clearTimeout(timer); timer = null; }
      run();
    } else if (!timer) {
      timer = setTimeout(run, wait);
    }
  };
  t.flush = () => { if (timer) { clearTimeout(timer); run(); } };
  t.cancel = () => { if (timer) clearTimeout(timer); timer = null; pending = null; };
  return t;
}

/** Stable pastel colour pair per device id (for live cursors). */
export function colorFor(id = "") {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return { background: `hsl(${hue} 85% 78%)`, stroke: `hsl(${hue} 70% 38%)` };
}
