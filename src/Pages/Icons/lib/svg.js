/** Client-side tweaks for the live preview / copied code. */
export function applyOpts(svg, { size, color, strokeWidth, mono = true } = {}) {
  let s = svg;
  if (size) s = s.replace('width="1em"', `width="${size}"`).replace('height="1em"', `height="${size}"`);
  if (strokeWidth) s = s.replace(/stroke-width="[\d.]+"/g, `stroke-width="${strokeWidth}"`);
  if (color && mono) s = s.replace(/currentColor/g, color);
  return s;
}
export const hasStroke = (svg) => /stroke-width="[\d.]+"/.test(svg);
export const pascal = (s) => s.replace(/(^|[^a-z0-9]+)([a-z0-9])/gi, (_, __, c) => c.toUpperCase());
