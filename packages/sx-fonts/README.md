# stiknex-fonts

Free open-licence fonts (OFL, Apache 2.0, MIT, CC0) as simple CSS classes. Write `<p class="sx-inter-700">` and only that font weight downloads. Browse: https://stiknex.site/fonts

```bash
npm i stiknex-fonts
```

### Quick Start (Runtime)
```js
// main.jsx / main.js
import { start } from 'stiknex-fonts';
start();
```
```css
/* index.css */
@import "stiknex-fonts";
```
```jsx
<h1 className="sx-playfair-display-700">Heading</h1>
<p className="sx-inter-400">Body text</p>
```

### Zero runtime (Vite plugin)
```js
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import sxFonts from 'stiknex-fonts/vite';

export default defineConfig({
  plugins: [react(), sxFonts()], // or sxFonts({ selfHost: true })
});
```
```css
/* index.css */
@import "stiknex-fonts";
```
> With the Vite plugin, you do not need `start()` in `main.js`.

### CDN, no install
```html
<link rel="stylesheet" href="https://stiknex.site/font-api/stiknex-fonts.css">
<script src="https://stiknex.site/font-api/stiknex-fonts.js" defer></script>
```

Full install & framework guides: https://stiknex.site/fonts/install
