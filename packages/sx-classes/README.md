# stiknex-classes

Dependency-free utility-first CSS engine with plain class names (`flex`, `p-4`, `bg-teal-500`, `md:hover:w-1/2`, `w-[13px]`). 158,000+ base classes, 82 variants. Browse: https://stiknex.site/classes

```bash
npm i stiknex-classes
```

### Quick Start (Vite plugin — recommended)
```js
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import sxClasses from 'stiknex-classes/vite';

export default defineConfig({
  plugins: [react(), sxClasses()],
});
```
```css
/* index.css */
@import "stiknex-classes";
```

### CDN, no install
```html
<script src="https://stiknex.site/class-api/sx-classes.js"></script>
```

### CLI
```bash
npx sx-classes build ./src -o public/sx.css
npx sx-classes info md:hover:bg-teal-500/50
```

Full install & framework guides: https://stiknex.site/classes/install
