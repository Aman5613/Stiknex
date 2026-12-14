// Pure time maths. Fixes: NaN leaking into the UI from empty/garbage fields, payroll computed from an
// already-rounded decimal (7h20m @100 gave 733.00 instead of 733.33), unit converter losing small values,
// negative break minutes adding time, and "HH:MM:SS" inputs being silently truncated.
const int = (v) => { const n = parseInt(String(v ?? '').trim() || '0', 10); return Number.isFinite(n) ? n : 0; };

export const hmsToSeconds = (h, m, s) => int(h) * 3600 + int(m) * 60 + int(s);

export function splitSeconds(total) {
  const neg = total < 0; const abs = Math.abs(Math.trunc(total));
  return { neg, h: Math.floor(abs / 3600), m: Math.floor((abs % 3600) / 60), s: abs % 60, abs };
}

export function intervalMath(a, b, op = 'add') {
  const t1 = hmsToSeconds(a.h, a.m, a.s); const t2 = hmsToSeconds(b.h, b.m, b.s);
  const total = op === 'add' ? t1 + t2 : t1 - t2;
  const { neg, h, m, s, abs } = splitSeconds(total);
  const pad = (n) => String(n).padStart(2, '0');
  const sign = neg ? '\u2212' : '';
  return {
    isNegative: neg, outHours: h, outMinutes: m, outSecs: s, totalSeconds: total,
    digital: `${sign}${pad(h)}:${pad(m)}:${pad(s)}`,
    formatted: `${sign}${h}h ${m}m ${s}s`,
    hoursExact: total / 3600,
    decimalHours: (total / 3600).toFixed(2),
    decimalMinutes: (total / 60).toFixed(1),
    fractionOfDay: ((abs / 86400) * 100).toFixed(1),
    workDayRatio: ((abs / 28800) * 100).toFixed(0),
  };
}

/** Parses "HH:MM" or "HH:MM:SS" (24h). Returns minutes-from-midnight (fractional for seconds) or null. */
export function parseClock(str) {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(str || '').trim());
  if (!m) return null;
  const h = +m[1]; const mi = +m[2]; const s = m[3] ? +m[3] : 0;
  if (h > 23 || mi > 59 || s > 59) return null;
  return h * 60 + mi + s / 60;
}

export function clockSpan(start, end, breakMins = 0) {
  const a = parseClock(start); const b = parseClock(end);
  if (a === null || b === null) return null;
  const brk = Math.max(0, int(breakMins));
  const crossesMidnight = b < a;
  const grossMins = Math.round(((crossesMidnight ? b + 1440 : b) - a));
  const netMins = Math.max(0, grossMins - brk);
  const pad = (n) => String(n).padStart(2, '0');
  const outHours = Math.floor(netMins / 60); const outMinutes = netMins % 60;
  return {
    crossesMidnight, grossMins, netMins, deduction: brk, breakExceedsShift: brk > grossMins,
    outHours, outMinutes, digital: `${pad(outHours)}:${pad(outMinutes)}:00`,
    formatted: `${outHours}h ${outMinutes}m`, hoursExact: netMins / 60,
    decimalHours: (netMins / 60).toFixed(2), workDayRatio: ((netMins / 480) * 100).toFixed(0),
  };
}

const UNIT_SECONDS = { seconds: 1, minutes: 60, hours: 3600, days: 86400, weeks: 604800 };
/** Exact conversion; values are rounded only for display (6 significant digits kept for tiny numbers). */
export function convertTime(value, unit) {
  const v = parseFloat(value === '' || value == null ? '0' : String(value));
  if (!Number.isFinite(v) || !(unit in UNIT_SECONDS)) return null;
  const sec = v * UNIT_SECONDS[unit];
  const nice = (x) => Number(x.toPrecision(10));
  return { seconds: nice(sec), minutes: nice(sec / 60), hours: nice(sec / 3600), days: nice(sec / 86400), weeks: nice(sec / 604800) };
}

/** Pay from EXACT hours, rounded to cents once at the end. */
export function payroll(wage, hoursExact) {
  const w = parseFloat(wage); const h = Number(hoursExact);
  if (!Number.isFinite(w) || !Number.isFinite(h) || h <= 0 || w < 0) return '0.00';
  return (Math.round(w * h * 100) / 100).toFixed(2);
}
