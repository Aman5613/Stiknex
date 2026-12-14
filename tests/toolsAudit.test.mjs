import assert from 'node:assert/strict';
import * as P from '../src/Pages/Tools/engines/percentMath.js';
import * as T from '../src/Pages/Tools/engines/timeMath.js';
import * as C from '../src/Pages/Tools/engines/colorMath.js';
import * as B from '../src/Pages/Tools/engines/baseMath.js';
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };

// ---- percentage
t('percentOf basic', () => assert.equal(P.percentOf(15, 250), 37.5));
t('percentOf float drift', () => assert.equal(P.percentOf(0.1, 3), 0.003));
t('round 1.005', () => assert.equal(P.round(1.005, 2), 1.01));
t('whatPercent y=0 -> null', () => assert.equal(P.whatPercent(5, 0), null));
t('whatPercent', () => assert.equal(P.whatPercent(45, 180), 25));
t('change from 0 -> null percent', () => assert.equal(P.percentChange(0, 50).percent, null));
t('change up/down/same', () => {
  assert.deepEqual(P.percentChange(80, 120), { diff: 40, percent: 50, direction: 'up' });
  assert.equal(P.percentChange(120, 80).percent, -33.33);
  assert.equal(P.fmtPercentChange(P.percentChange(5, 5)), '0%');
  assert.equal(P.fmtPercentChange(P.percentChange(0, 5)), 'N/A');
});
t('change negative base', () => assert.equal(P.percentChange(-50, -25).percent, 50));
t('discount clamp >100', () => assert.deepEqual(P.discountTip(100, 150, 10), { discountAmount: 100, priceAfterDiscount: 0, tipAmount: 0, finalTotal: 0 }));
t('discount+tip cents add up', () => {
  const r = P.discountTip(120, 20, 15);
  assert.deepEqual(r, { discountAmount: 24, priceAfterDiscount: 96, tipAmount: 14.4, finalTotal: 110.4 });
  const q = P.discountTip(19.99, 33, 7);
  assert.equal(Math.round((q.priceAfterDiscount + q.tipAmount) * 100), Math.round(q.finalTotal * 100));
});
t('num handles commas/garbage', () => { assert.equal(P.num('1,200.5'), 1200.5); assert.equal(P.num('abc'), 0); });

// ---- time
t('interval add', () => assert.equal(T.intervalMath({ h: 1, m: 45, s: 30 }, { h: 0, m: 20, s: 40 }).formatted, '2h 6m 10s'));
t('interval garbage -> no NaN', () => { const r = T.intervalMath({ h: 'abc', m: '-', s: '' }, { h: 1, m: 0, s: 0 }); assert.equal(r.formatted, '1h 0m 0s'); assert.ok(!/NaN/.test(r.digital)); });
t('interval negative', () => { const r = T.intervalMath({ h: 1 }, { h: 2 }, 'sub'); assert.equal(r.digital, '\u221201:00:00'); assert.equal(r.decimalHours, '-1.00'); });
t('payroll uses exact hours (7h20m @100)', () => {
  const r = T.intervalMath({ h: 7, m: 20, s: 0 }, { h: 0, m: 0, s: 0 });
  assert.equal(T.payroll(100, r.hoursExact), '733.33');
  assert.equal(T.payroll('abc', 1), '0.00'); assert.equal(T.payroll(10, -2), '0.00');
});
t('clock cross midnight + break', () => { const r = T.clockSpan('22:00', '06:30', 30); assert.equal(r.crossesMidnight, true); assert.equal(r.formatted, '8h 0m'); });
t('clock negative break ignored', () => assert.equal(T.clockSpan('09:00', '17:00', -60).netMins, 480));
t('clock break > shift', () => { const r = T.clockSpan('09:00', '10:00', 90); assert.equal(r.netMins, 0); assert.equal(r.breakExceedsShift, true); });
t('clock invalid', () => { assert.equal(T.clockSpan('25:00', '10:00'), null); assert.equal(T.clockSpan('', '10:00'), null); });
t('clock accepts HH:MM:SS', () => assert.equal(T.parseClock('09:30:30'), 9 * 60 + 30.5));
t('convertTime exact small', () => { const r = T.convertTime('1', 'seconds'); assert.equal(r.minutes, 0.01666666667); assert.equal(T.convertTime('x', 'hours'), null); assert.equal(T.convertTime('2', 'weeks').days, 14); });

// ---- colour
t('hex partial -> null', () => { assert.equal(C.normalizeHex('#4F5CF'), null); assert.equal(C.normalizeHex('#4F5CFFA'), null); });
t('hex forms', () => { assert.equal(C.normalizeHex('#abc'), '#aabbccff'); assert.equal(C.normalizeHex('4F5CFF'), '#4f5cffff'); assert.equal(C.normalizeHex('#f008'), '#ff000088'); });
t('opaque colour -> 6 digit output', () => { const d = C.describeColor('#4F5CFF'); assert.equal(d.hex, '#4f5cff'); assert.equal(d.tailwindBg, 'bg-[#4f5cff]'); assert.equal(d.rgbString, 'rgb(79, 92, 255)'); });
t('alpha colour keeps 8 digits', () => { const d = C.describeColor('#ff000080'); assert.equal(d.hex, '#ff000080'); assert.equal(d.rgbString, 'rgba(255, 0, 0, 0.5)'); });
t('incomplete input keeps last good colour', () => { const d = C.describeColor('#4F5C', '#112233'); assert.equal(d.valid, true); const e = C.describeColor('#4F5CF', '#112233'); assert.equal(e.valid, false); assert.equal(e.hex, '#112233'); });
t('hsl known values', () => { assert.deepEqual(C.rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 }); assert.deepEqual(C.rgbToHsl({ r: 0, g: 0, b: 255 }), { h: 240, s: 100, l: 50 }); assert.deepEqual(C.rgbToHsl({ r: 128, g: 128, b: 128 }), { h: 0, s: 0, l: 50 }); });

// ---- base converter
t('64-bit hex exact', () => { const r = B.parseBase('FFFFFFFFFFFFFFFF', 16); assert.equal(B.toBase(r.value, 10), '18446744073709551615'); assert.equal(B.toBase(r.value, 2), '1'.repeat(64)); });
t('prefix + negative', () => { assert.equal(B.parseBase('0xff', 16).value, 255n); assert.equal(B.toBase(B.parseBase('-255', 10).value, 16), '-FF'); });
t('invalid digit', () => { assert.equal(B.parseBase('12', 2).ok, false); assert.equal(B.parseBase('', 10).empty, true); assert.equal(B.parseBase('1e5', 10).ok, false); });
t('big decimal -> binary roundtrip', () => { const s = '123456789012345678901234567890'; const v = B.parseBase(s, 10).value; assert.equal(B.parseBase(B.toBase(v, 2), 2).value, v); });
console.log(`\n${n} tests passed`);
