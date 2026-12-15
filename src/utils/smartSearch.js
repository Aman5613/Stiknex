// Shared typo-tolerant (bounded edit-distance) + context-aware search helpers for client UIs.

export function editDistance(a, b, maxDist = 2) {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (a === b) return 0;
  let prev = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    prev = curr;
  }
  return prev[lb];
}

export function fuzzyMatchScore(query, haystack, contextMap = {}) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return 1;
  const text = String(haystack || '').toLowerCase();
  if (text === q) return 100;
  if (text.startsWith(q)) return 85;
  if (text.includes(q)) return 70;

  const qTokens = q.split(/[\s,_-]+/).filter(Boolean);
  const hTokens = text.split(/[\s,_-]+/).filter(Boolean);
  let score = 0;

  for (const qt of qTokens) {
    let best = 0;
    // Direct or prefix match on any token
    for (const ht of hTokens) {
      if (ht === qt) { best = Math.max(best, 50); break; }
      if (ht.startsWith(qt)) best = Math.max(best, 38);
      else if (ht.includes(qt)) best = Math.max(best, 26);
      else if (qt.length >= 3) {
        const maxD = qt.length >= 6 ? 2 : 1;
        const d = editDistance(qt, ht.slice(0, qt.length + maxD), maxD);
        if (d <= maxD) best = Math.max(best, d === 1 ? 22 : 14);
      }
    }
    // Context / synonym expansion
    const syns = contextMap[qt];
    if (syns) {
      for (const s of syns) {
        if (text.includes(s)) best = Math.max(best, 30);
      }
    }
    if (!best) return 0;
    score += best;
  }
  return score;
}
