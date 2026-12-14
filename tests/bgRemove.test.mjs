import assert from "node:assert";
import { autoKey, removeBackground } from "../src/Pages/Tools/engines/bgRemoveCore.js";
const w = 40, h = 40, data = new Uint8ClampedArray(w * h * 4);
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  const o = (y * w + x) * 4, inside = x >= 10 && x < 30 && y >= 10 && y < 30;
  const hole = x >= 17 && x < 23 && y >= 17 && y < 23; // white spot inside a red square (enclosed bg-coloured area)
  const c = inside ? (hole ? [255, 255, 255] : [220, 20, 20]) : [255, 255, 255];
  data.set([...c, 255], o);
}
const img = { data, width: w, height: h };
assert.deepStrictEqual(autoKey(img), [255, 255, 255]);
const edge = removeBackground(img, { mode: "edge", tolerance: 20, feather: 0 });
const a = (x, y) => edge[(y * w + x) * 4 + 3];
assert.strictEqual(a(2, 2), 0, "outer bg removed");
assert.strictEqual(a(12, 12), 255, "subject kept");
assert.strictEqual(a(20, 20), 255, "enclosed white kept in edge mode");
const glob = removeBackground(img, { mode: "global", tolerance: 20, feather: 0 });
assert.strictEqual(glob[(20 * w + 20) * 4 + 3], 0, "global removes enclosed colour too");
const soft = removeBackground(img, { mode: "edge", tolerance: 20, feather: 2 });
assert.ok(soft[(9 * w + 20) * 4 + 3] > 0 && soft[(9 * w + 20) * 4 + 3] < 255, "feathered edge partial alpha");
console.log("bgRemove tests ok");
