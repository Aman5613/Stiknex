import assert from "node:assert";
import { buildLogoSvg, logoSpec, LOGO_COUNT, initialsOf } from "../src/Pages/Tools/engines/svgLogoEngine.js";
const seen = new Set();
for (let i = 0; i < LOGO_COUNT; i++) {
  const svg = buildLogoSvg(i, { name: "Acme & Co", tagline: "Build <better>" });
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"), "wrapped " + i);
  assert.ok(!svg.includes("<better>") && !/undefined|NaN/.test(svg), "escaped/clean " + i);
  const opens = (svg.match(/<(?!\/|!)[a-zA-Z]/g) || []).length, selfs = (svg.match(/\/>/g) || []).length, closes = (svg.match(/<\//g) || []).length;
  assert.strictEqual(opens, selfs + closes, "balanced tags " + i);
  seen.add(svg);
}
assert.strictEqual(seen.size, 500, "500 unique logos");
assert.strictEqual(initialsOf("  zeta labs"), "Z");
assert.deepStrictEqual(logoSpec(500), logoSpec(0));
assert.ok(buildLogoSvg(3, { name: "X", markOnly: true }).includes('viewBox="0 0 120 120"'));
console.log("svgLogo tests ok");
