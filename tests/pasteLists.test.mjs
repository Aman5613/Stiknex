// Unit test for normalizePastedLists (runs in plain node with jsdom if available)
import { createRequire } from "module";
const require = createRequire(import.meta.url);
let JSDOM; try { ({ JSDOM } = require("jsdom")); } catch { console.log("jsdom missing - skip"); process.exit(0); }
const dom = new JSDOM("<!doctype html><div id=e contenteditable></div>");
globalThis.window = dom.window; globalThis.document = dom.window.document; globalThis.Node = dom.window.Node;
const src = (await import("fs")).readFileSync(new URL("../src/Pages/Notebook/notebookClipboard.js", import.meta.url), "utf8");
const m = src.match(/export function normalizePastedLists[\s\S]*?\n}\n/)[0].replace("export ", "");
const fn = new Function(`${m}; return normalizePastedLists;`)();
const ed = document.getElementById("e");
const t = (h, r) => fn(h, r, ed);
const a = t("<ol><li>hello world</li></ol>", "hello world");
const b = t("<ol><li>one</li><li>two</li></ol>", "1. one\n2. two");
const c = t("<ul><li>x</li></ul>", "x");
if (a !== "<p>hello world</p>") throw new Error("single li not unwrapped: " + a);
if (!b.includes("<ol>")) throw new Error("real list destroyed: " + b);
if (c !== "<p>x</p>") throw new Error("ul: " + c);
console.log("pasteLists: 3 passed");
