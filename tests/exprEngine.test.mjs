// run: node tests/exprEngine.test.mjs
import { evaluate as e } from '../src/Pages/Tools/engines/exprEngine.js';
let bad = 0;
const T = (x, exp, o = {}) => { const r = e(x, o); const ok = r === exp; if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', JSON.stringify(x), '=>', r, ok ? '' : `(want ${exp})`); };
T('0.1+0.2', 0.3); T('-2^2', -4); T('2^-1', 0.5); T('2^3^2', 512); T('5!+3^2', 129); T('2(3)', 6); T('2sin(30)', 1);
T('sin(180)', 0); T('cos(90)', 0); T('tan(45)', 1); T('tan(90)', 'Error'); T('100+10%', 110); T('200*10%', 20); T('50%', 0.5);
T('1/0', 'Error'); T('(1+2', 3); T('1+', 1); T('2+*3', ''); T('1e-12*3', 3e-12); T('2pi', 6.28318530718); T('\u221a9', 3);
T('log(1000)', 3); T('ln(e)', 1); T('asin(1)', 90); T('10\u00f74\u00d72', 5); T('abs(-5)+floor(2.7)', 7);
T('alert(1)', ''); T('constructor', ''); T('__proto__', ''); T('1e300*1e300', 'Error'); T('sin(cos(60))', 0.00872653549837);
process.exit(bad ? 1 : 0);
