// Safe math expression engine (recursive descent). No eval / Function. Shared by Scientific + Simple calculators.
//   evaluate("sin(cos(30))^2 + 5!", { rad:false }) -> number | "Error" | ""
// "" means "incomplete / not parseable yet" (live preview while typing); "Error" means a real math error.

const CONST = { pi: Math.PI, e: Math.E, "\u03c0": Math.PI };

const FUNCS = {
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10, log2: Math.log2,
  floor: Math.floor, ceil: Math.ceil, round: Math.round, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
};
const TRIG = { sin: Math.sin, cos: Math.cos, tan: Math.tan };
const ATRIG = { asin: Math.asin, acos: Math.acos, atan: Math.atan };

class SyntaxErr extends Error {}
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function tokenize(src) {
  const t = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      // scientific notation: 1.5e3 / 2E-4 (only when followed by digits, so "2e" still means 2*e)
      const m = /^[eE][+-]?\d+/.exec(src.slice(j));
      if (m) j += m[0].length;
      const txt = src.slice(i, j);
      if ((txt.match(/\./g) || []).length > 1 || txt === ".") throw new SyntaxErr();
      t.push({ k: "num", v: Number(txt) });
      i = j; continue;
    }
    if (/[a-zA-Z\u03c0]/.test(c)) {
      let j = i;
      while (j < src.length && /[a-zA-Z0-9\u03c0]/.test(src[j]) && !(j > i && /[0-9]/.test(src[j]) && !/^(log2)$/.test(src.slice(i, j + 1)))) j++;
      t.push({ k: "id", v: src.slice(i, j).toLowerCase() });
      i = j; continue;
    }
    if (c === "\u221a") { t.push({ k: "id", v: "sqrt" }); i++; continue; }
    if (c === "\u221b") { t.push({ k: "id", v: "cbrt" }); i++; continue; }
    if ("+-*/^()!%".includes(c)) { t.push({ k: c }); i++; continue; }
    throw new SyntaxErr();
  }
  return t;
}

function fact(n) {
  if (!Number.isInteger(n) || n < 0) return NaN;
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

export function evaluate(input, { rad = false } = {}) {
  try {
    if (!input || !String(input).trim()) return "";
    let src = String(input)
      .replace(/\u00d7/g, "*").replace(/\u00f7/g, "/").replace(/\u2212/g, "-").replace(/\u2013|\u2014/g, "-");
    // auto-close parentheses, drop trailing operators (live preview)
    const open = (src.match(/\(/g) || []).length - (src.match(/\)/g) || []).length;
    if (open > 0) src += ")".repeat(open);
    src = src.replace(/[+\-*/^.\s]+$/, "").replace(/\(\)/g, "(0)");
    if (!src) return "";

    const toks = tokenize(src);
    let p = 0;
    const peek = () => toks[p];
    const next = () => toks[p++];
    const isStartOfOperand = (tk) => tk && (tk.k === "num" || tk.k === "id" || tk.k === "(");

    // expr := term (('+'|'-') term)*      (a + b%  means  a + a*b/100)
    function expr() {
      let left = term();
      while (peek() && (peek().k === "+" || peek().k === "-")) {
        const op = next().k;
        const right = term();
        const r = right.pct ? left.v * right.v : right.v;
        left = { v: op === "+" ? left.v + r : left.v - r, pct: false };
      }
      return left;
    }
    // term := unary (('*'|'/'|implicit) unary)*
    function term() {
      let left = unary();
      for (;;) {
        const tk = peek();
        if (tk && (tk.k === "*" || tk.k === "/")) {
          next();
          const right = unary();
          left = { v: tk.k === "*" ? left.v * right.v : left.v / right.v, pct: false };
        } else if (isStartOfOperand(tk)) { // implicit multiplication: 2(3), 2sin(30), (1)(2), 2pi
          const right = unary();
          left = { v: left.v * right.v, pct: false };
        } else break;
      }
      return left;
    }
    // unary := ('-'|'+') unary | power        (-2^2 = -4)
    function unary() {
      const tk = peek();
      if (tk && (tk.k === "-" || tk.k === "+")) {
        next();
        const u = unary();
        return { v: tk.k === "-" ? -u.v : u.v, pct: u.pct };
      }
      return power();
    }
    // power := postfix ('^' unary)?           (right-assoc, allows 2^-1)
    function power() {
      const base = postfix();
      if (peek() && peek().k === "^") {
        next();
        const exp = unary();
        return { v: Math.pow(base.v, exp.v), pct: false };
      }
      return base;
    }
    // postfix := primary ('!' | '%')*
    function postfix() {
      let x = primary();
      while (peek() && (peek().k === "!" || peek().k === "%")) {
        const k = next().k;
        x = k === "!" ? { v: fact(x.v), pct: false } : { v: x.v / 100, pct: true };
      }
      return x;
    }
    function primary() {
      const tk = next();
      if (!tk) throw new SyntaxErr();
      if (tk.k === "num") return { v: tk.v, pct: false };
      if (tk.k === "(") {
        const e = expr();
        if (!peek() || peek().k !== ")") throw new SyntaxErr();
        next();
        return { v: e.v, pct: false };
      }
      if (tk.k === "id") {
        const id = tk.v;
        if (has(CONST, id)) return { v: CONST[id], pct: false };
        const isFn = has(FUNCS, id) || has(TRIG, id) || has(ATRIG, id);
        if (!isFn) throw new SyntaxErr();
        let arg;
        if (peek() && peek().k === "(") { next(); arg = expr(); if (!peek() || peek().k !== ")") throw new SyntaxErr(); next(); }
        else if (id === "sqrt" || id === "cbrt") arg = power(); // "√9", "√2^2" => √(2^2)? keep tight: √9
        else throw new SyntaxErr();
        let v = arg.v;
        if (has(TRIG, id)) {
          const a = rad ? v : (v * Math.PI) / 180;
          v = TRIG[id](a);
          // clean float noise at exact angles: sin(180°) = 0, cos(90°) = 0, tan(45°) = 1
          if (Math.abs(v) < 1e-14) v = 0;
          if (id === "tan" && !rad && Math.abs((((arg.v % 180) + 180) % 180) - 90) < 1e-9) return { v: NaN, pct: false };
        } else if (has(ATRIG, id)) {
          v = ATRIG[id](v);
          if (!rad) v = (v * 180) / Math.PI;
        } else v = FUNCS[id](v);
        return { v, pct: false };
      }
      throw new SyntaxErr();
    }

    const out = expr();
    if (p < toks.length) throw new SyntaxErr();
    const r = out.v;
    if (typeof r !== "number" || Number.isNaN(r) || !Number.isFinite(r)) return "Error";
    return clean(r);
  } catch (e) {
    return e instanceof SyntaxErr ? "" : "";
  }
}

/** 12 significant digits removes 0.1+0.2 noise without destroying tiny (1e-12) or huge (1e300) values. */
export function clean(n) {
  if (n === 0) return 0;
  return Number(Number(n).toPrecision(12));
}
