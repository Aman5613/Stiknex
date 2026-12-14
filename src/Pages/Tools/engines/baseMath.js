// Number-base conversion with BigInt. parseInt/Number lose precision above 2^53, so 64-bit values
// (e.g. 0xFFFFFFFFFFFFFFFF) were converted wrongly. Also supports negatives and 0x/0b/0o prefixes.
const DIGITS = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^[0-9]+$/, 16: /^[0-9a-f]+$/i };
const PREFIX = { 2: /^0b/i, 8: /^0o/i, 16: /^0x/i };

/** -> { ok:true, value:bigint } | { ok:false, empty?:true } */
export function parseBase(input, base) {
  let s = String(input ?? '').trim().replace(/[\s_]/g, '');
  if (s === '') return { ok: false, empty: true };
  let neg = false;
  if (s[0] === '-') { neg = true; s = s.slice(1); } else if (s[0] === '+') s = s.slice(1);
  if (PREFIX[base]) s = s.replace(PREFIX[base], '');
  if (!DIGITS[base] || !DIGITS[base].test(s)) return { ok: false };
  if (s.length > 4096) return { ok: false };
  let v = 0n; const B = BigInt(base);
  if (base === 10) v = BigInt(s);
  else for (const ch of s) v = v * B + BigInt(parseInt(ch, 16));
  return { ok: true, value: neg ? -v : v };
}

export const toBase = (big, base) => big.toString(base).toUpperCase();
export const bitLength = (big) => (big < 0n ? -big : big).toString(2).replace(/^0$/, '').length || 1;
