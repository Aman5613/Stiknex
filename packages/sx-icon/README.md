# stiknex-icon

Free open-source icons, brand logos and animated icons. Use them as **CSS classes** (`<i class="sx sx-home">`), **React components**, **Vite plugin**, or **CDN**. Browse: https://stiknex.site/icon

```bash
npm i stiknex-icon
```

### Quick Start (React / Vite / Any JS App)
```js
// main.jsx / main.js (runtime loader + base CSS)
import 'stiknex-icon';
```
```css
/* index.css */
@import "stiknex-icon";
```
```jsx
<i className="sx sx-home" />
<i className="sx sx-github sx-2x" />
<i className="sx sx-heart sx-anim-beat" />
```

### Zero runtime (Vite plugin)
```js
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import stiknexIcons from 'stiknex-icon/vite';

export default defineConfig({
  plugins: [react(), stiknexIcons()], // inlines only the icons you use
});
```
```css
/* index.css */
@import "stiknex-icon";
```
> With the Vite plugin, you do not need `import 'stiknex-icon'` in `main.js`.

### React Component
```jsx
import { Icon } from 'stiknex-icon/react';

<Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.5} />
```

### CDN, no install
```html
<link rel="stylesheet" href="https://stiknex.site/icon-api/stiknex.css">
<script src="https://stiknex.site/icon-api/stiknex.js" defer></script>
```

Full install & framework guides: https://stiknex.site/icon/install
