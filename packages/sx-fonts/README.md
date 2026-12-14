# sx-fonts

Open-licence fonts as simple classes. `sx-inter-700` -> Inter Bold. Works with npm, a CDN and any language.

```html
<!-- CDN (like Bootstrap) -->
<script src="https://stiknex.site/font-api/stiknex-fonts.js" defer></script>
<h1 class="sx-playfair-display-700">Hello</h1>
<p class="sx-inter-400">Body text</p>
```

```bash
npm i sx-fonts
```
```css
/* index.css */
@import "sx-fonts";
```
```js
// vite.config.js  (optional: only the fonts you use, optionally self-hosted)
import sxFonts from 'sx-fonts/vite';
export default { plugins: [sxFonts({ selfHost: true })] };
```

Class format: `sx-<family>-<100..900>[-italic]`, multi-word names use hyphens (`sx-open-sans-300-italic`).

## No JavaScript / any language
`<link rel="stylesheet" href="https://stiknex.site/font-api/css?c=sx-inter-400,sx-inter-700">` - works in PHP, JSP, Razor, Django, Rails, Go templates...

## CLI
```bash
npx sx-fonts search "open sans"
npx sx-fonts add inter poppins --weights 400,700 --italic --out public/fonts
```

## Licences
Code: MIT. Fonts: original open licences, see NOTICE.md and https://stiknex.site/fonts/licenses.
