/**
 * Colour-key background remover (no AI model, runs fully in the browser).
 * Works best on solid / studio / gradient-free backgrounds (logos, product shots, screenshots, signatures).
 */
const dist = (d, o, k) => {
  const dr = d[o] - k[0], dg = d[o + 1] - k[1], db = d[o + 2] - k[2];
  // weighted RGB distance (closer to human perception than plain euclid)
  return Math.sqrt(2 * dr * dr + 4 * dg * dg + 3 * db * db) / 3;
};

/** Average colour of the four corner patches = most likely background colour. */
export function autoKey({ data, width, height }) {
  const n = Math.max(2, Math.min(8, Math.floor(Math.min(width, height) / 20)));
  let r = 0, g = 0, b = 0, c = 0;
  for (const [x0, y0] of [[0, 0], [width - n, 0], [0, height - n], [width - n, height - n]])
    for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) { const o = (y * width + x) * 4; r += data[o]; g += data[o + 1]; b += data[o + 2]; c++; }
  return [Math.round(r / c), Math.round(g / c), Math.round(b / c)];
}

function boxBlur(mask, w, h, rad) {
  if (rad < 1) return mask;
  const out = new Float32Array(mask.length), tmp = new Float32Array(mask.length), size = rad * 2 + 1;
  for (let y = 0; y < h; y++) {
    let acc = 0;
    for (let x = -rad; x <= rad; x++) acc += mask[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / size;
      acc += mask[y * w + Math.min(w - 1, x + rad + 1)] - mask[y * w + Math.max(0, x - rad)];
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -rad; y <= rad; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / size;
      acc += tmp[Math.min(h - 1, y + rad + 1) * w + x] - tmp[Math.max(0, y - rad) * w + x];
    }
  }
  return out;
}

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img
 * @param {{mode?:'edge'|'global', key?:number[], tolerance?:number(0-100), feather?:number(0-6)}} opt
 * @returns {Uint8ClampedArray} new RGBA pixels with background alpha removed
 */
export function removeBackground(img, { mode = "edge", key, tolerance = 30, feather = 1 } = {}) {
  const { data, width: w, height: h } = img;
  const k = key || autoKey(img);
  const thr = (tolerance / 100) * 255;
  const bg = new Float32Array(w * h); // 1 = background
  if (mode === "global") {
    for (let i = 0; i < w * h; i++) if (dist(data, i * 4, k) <= thr) bg[i] = 1;
  } else {
    const stack = [];
    const push = (x, y) => { const i = y * w + x; if (!bg[i] && dist(data, i * 4, k) <= thr) { bg[i] = 1; stack.push(i); } };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      if (x > 0) push(x - 1, y);
      if (x < w - 1) push(x + 1, y);
      if (y > 0) push(x, y - 1);
      if (y < h - 1) push(x, y + 1);
    }
  }
  const soft = boxBlur(bg, w, h, Math.round(feather));
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    out[o] = data[o]; out[o + 1] = data[o + 1]; out[o + 2] = data[o + 2];
    // keep fully-removed pixels removed, fully-kept pixels kept, soften only the transition
    const m = bg[i] === 1 && soft[i] > 0.999 ? 1 : soft[i];
    out[o + 3] = Math.round(data[o + 3] * (1 - m));
  }
  return out;
}
