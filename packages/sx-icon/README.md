# sx-icon

Free open-source icons, brand logos and animated icons. Use them as **CSS classes** (`<i class="sx sx-home">`), **CDN**, **npm**, SVG/PNG URLs, a web component or React. Works in any language/framework. Browse: https://stiknex.site/icon

```bash
npm i sx-icon
```
```js
// main.js  (auto-loads the icons used on the page and caches them locally)
import "sx-icon";
```
```css
/* index.css */
@import "sx-icon";
```
```html
<i class="sx sx-home"></i>  <i class="sx sx-github sx-2x"></i>  <i class="sx sx-heart sx-anim-beat"></i>
```

### Zero runtime (Vite)
```js
import stiknexIcons from "sx-icon/vite";
export default { plugins: [stiknexIcons()] };   // inlines only the icons you use
```

### CDN, no install
```html
<link rel="stylesheet" href="https://stiknex.site/icon-api/stiknex.css">
<script src="https://stiknex.site/icon-api/stiknex.js" defer></script>
```

Guides for React, Vue, Angular, PHP, Java, Python, C#, Go, Rails, Solidity, Flutter and more: `Stiknex-Icons-Guide.docx` / https://stiknex.site/icon/docs

## Licences
Only open licences are included (MIT, Apache-2.0, ISC, CC0, CC BY). Each icon keeps its author and licence; see `NOTICE.md`. Brand logos belong to their owners.
