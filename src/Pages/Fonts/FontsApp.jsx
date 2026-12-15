import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { Search, X, Copy, Check } from 'lucide-react';
import DocsShell from '../DevDocs/DocsShell.jsx';
import { Page, H2, H3, P, C, UL, Code, Callout, Table, Tiles } from '../DevDocs/ui.jsx';
import { cached } from '../DevDocs/idb.js';
import { fuzzyMatchScore } from '../../utils/smartSearch.js';

const FONT_CONTEXT = {
  coding: ['monospace', 'jetbrains', 'fira', 'source code', 'ibm plex mono'],
  code: ['monospace', 'jetbrains', 'fira', 'source code', 'mono'],
  terminal: ['monospace', 'mono', 'courier'],
  hindi: ['devanagari', 'hind', 'poppins', 'noto sans devanagari', 'kalam', 'mukta'],
  devanagari: ['devanagari', 'hind', 'poppins', 'mukta', 'kalam'],
  wedding: ['serif', 'playfair', 'cormorant', 'great vibes', 'dancing'],
  elegant: ['serif', 'playfair', 'cormorant', 'lora', 'merriweather'],
  editorial: ['serif', 'merriweather', 'lora', 'libre baskerville'],
  modern: ['sans-serif', 'inter', 'dm sans', 'plus jakarta', 'outfit'],
  clean: ['sans-serif', 'inter', 'roboto', 'open sans'],
  poster: ['display', 'bebas', 'oswald', 'anton', 'syne'],
  logo: ['display', 'syne', 'space grotesk', 'outfit', 'montserrat'],
  cursive: ['handwriting', 'dancing', 'pacifico', 'caveat'],
  signature: ['handwriting', 'great vibes', 'sacramento', 'caveat'],
  handwritten: ['handwriting', 'caveat', 'kalam', 'patrick hand'],
};

const API = '/font-api';
const CDN = (typeof window !== 'undefined' ? window.location.origin : 'https://stiknex.site') + API;

const NAV = [
  { title: 'Getting started', items: [
    { to: '', label: 'Introduction' },
    { to: 'install', label: 'Installation', keywords: 'npm cdn vite import' },
    { to: 'usage', label: 'Using fonts', keywords: 'class weight italic' },
  ] },
  { title: 'Typography & Usage', items: [
    { to: 'weights', label: 'Weights & italics', keywords: '100 400 700 900 bold italic' },
    { to: 'pairing', label: 'Font pairing', keywords: 'heading body code combination' },
    { to: 'scripts', label: 'Multi-script & Hindi', keywords: 'devanagari hindi arabic cjk subsets' },
    { to: 'css-tailwind', label: 'CSS & Tailwind', keywords: 'stiknex-classes tailwind font-family' },
    { to: 'performance', label: 'Performance & preload', keywords: 'swap cache woff2 preload' },
  ] },
  { title: 'Categories', items: [
    { to: 'browse?cat=sans-serif', label: 'Sans-serif', keywords: 'inter roboto poppins' },
    { to: 'browse?cat=serif', label: 'Serif', keywords: 'playfair merriweather lora' },
    { to: 'browse?cat=monospace', label: 'Monospace', keywords: 'jetbrains fira code' },
    { to: 'browse?cat=display', label: 'Display', keywords: 'heading poster' },
    { to: 'browse?cat=handwriting', label: 'Handwriting', keywords: 'script cursive' },
  ] },
  { title: 'Guides', items: [
    { to: 'frameworks', label: 'Frameworks', keywords: 'react vue angular svelte next tailwind' },
    { to: 'languages', label: 'Any language', keywords: 'php java jsp python c# ruby go' },
    { to: 'self-host', label: 'Self-hosting & CLI', keywords: 'cli download woff2' },
  ] },
  { title: 'Explore', items: [{ to: 'browse', label: 'Browse all fonts', keywords: 'search preview' }] },
  { title: 'Reference', items: [{ to: 'licenses', label: 'Licences & legal' }] },
];
const OL = ({ children }) => <ol className="list-decimal pl-6 space-y-1.5 text-[15px] leading-7 text-slate-600 dark:text-slate-400">{children}</ol>;

function Intro() {
  return (
    <Page eyebrow="stiknex-fonts" title="Stiknex Fonts" lead="The complete guide to free open-licence fonts as simple classes. Write sx-inter-700 and the font loads, from npm, from the CDN or from your own server. Version 1.0.0.">
      <H2>1. What is stiknex-fonts?</H2>
      <P>stiknex-fonts is a free font library made of open-licence fonts (SIL OFL 1.1, Apache 2.0, MIT, CC0). You do not write <C>@font-face</C> rules: you put a class on an element and the font is loaded for you.</P>
      <UL>
        <li><b>One class format:</b> <C>{'sx-<family>-<weight>[-italic]'}</C>. Examples: <C>sx-inter-700</C>, <C>sx-playfair-display-400</C>, <C>sx-roboto-400-italic</C>. Multi-word names use hyphens.</li>
        <li><b>Only what you use is downloaded.</b> Fonts are WOFF2 with <C>font-display: swap</C>.</li>
        <li><b>Local-first.</b> The CSS is cached in the browser (localStorage) and font files are cached for one year (immutable).</li>
        <li><b>Three homes.</b> Use it from npm, from a CDN link, or self-host the files on your own server.</li>
        <li><b>Any language.</b> The class is plain HTML, so PHP, Java, Python, C#, Ruby, Go and Node all work the same way.</li>
      </UL>

      <H2>2. Quick start (choose one)</H2>
      <H3>2.1 CDN: two lines, like Bootstrap</H3>
      <Code lang="html" code={`<link rel="stylesheet" href="${CDN}/stiknex-fonts.css">
<script src="${CDN}/stiknex-fonts.js" defer></script>

<h1 class="sx-playfair-display-700">Hello</h1>
<p class="sx-inter-400">Body text</p>`} />
      <H3>2.2 CDN without JavaScript</H3>
      <P>Ask for exactly the fonts you need in one stylesheet link:</P>
      <Code lang="html" code={`<link rel="stylesheet" href="${CDN}/css?c=sx-inter-400,sx-inter-700,sx-playfair-display-700">
<p class="sx-inter-400">Hello</p>`} />
      <H3>2.3 npm package</H3>
      <Code tabs={[
        { label: 'Install', lang: 'bash', code: 'npm i stiknex-fonts' },
        { label: 'index.css', lang: 'css', code: `@import "stiknex-fonts";` },
        { label: 'main.js', lang: 'js', code: `import { start } from 'stiknex-fonts';\nstart(); // loads fonts for the sx- classes found on the page, also ones added later` },
      ]} />
      <H3>2.4 Vite plugin (recommended for apps)</H3>
      <P>Puts only the fonts you use into your CSS. With <C>selfHost: true</C> it also copies the WOFF2 files into your own project, so no third-party host is needed.</P>
      <Code lang="js" code={`// vite.config.js
import sxFonts from 'stiknex-fonts/vite';

export default { plugins: [sxFonts({ selfHost: true })] };`} />
      <H3>2.5 CLI: download the files into your project</H3>
      <Code lang="bash" code={`npx sx-fonts search "open sans"
npx sx-fonts add inter poppins --weights 400,700 --italic --out public/fonts --public /fonts
# writes fonts.css, the woff2 files and FONT-LICENSES.txt`} />
      <Callout>Every method in detail, with framework steps, is on the <Link to="/fonts/install" className="underline">Installation</Link> page.</Callout>

      <H2>3. How font class names are built</H2>
      <P>Every font class is written as <C>{'sx-<family>-<weight>[-italic]'}</C>.</P>
      <Table head={['Part', 'Example', 'Meaning']} rows={[
        ['sx-', 'sx-inter-700', 'Prefix. Font classes are the one place where sx- is used (utility classes have no prefix).'],
        ['family', 'playfair-display', 'Family name in lower case. Spaces become hyphens: Open Sans → open-sans.'],
        ['weight', '700', 'A number from 100 to 900 (table below).'],
        ['-italic', 'sx-roboto-400-italic', 'Optional. Only works for families that have an italic style.'],
      ]} />
      <Table head={['Weight', 'Name']} rows={[
        ['100', 'Thin'], ['200', 'Extra Light'], ['300', 'Light'], ['400', 'Regular'], ['500', 'Medium'],
        ['600', 'Semi Bold'], ['700', 'Bold'], ['800', 'Extra Bold'], ['900', 'Black'],
      ]} />
      <P>If a family has no exact weight, the nearest available weight is used. Find the right family name with the search box on <Link to="/fonts/browse" className="underline">Browse fonts</Link> or with <C>npx sx-fonts search inter</C>.</P>

      <H2>4. Using a font</H2>
      <P>Put the class on any element. It sets <C>font-family</C>, weight and style.</P>
      <Code lang="html" code={`<h1 class="sx-playfair-display-700">Heading</h1>
<p class="sx-inter-400">Paragraph</p>
<em class="sx-roboto-400-italic">Italic</em>
<code class="sx-jetbrains-mono-500">code()</code>`} />
      <P>It combines freely with other CSS, including Tailwind or <Link to="/classes" className="underline">stiknex-classes</Link>:</P>
      <Code lang="html" code={`<p class="sx-inter-500 text-lg text-slate-700">Mix with any CSS framework</p>`} />
      <P>In your own stylesheet you can use the family name once the font has loaded:</P>
      <Code lang="css" code={`h1 { font-family: "Playfair Display", serif; font-weight: 700; }`} />

      <H2>5. Every language</H2>
      <P>Add the two CDN lines once to your base layout, then use the classes anywhere in your templates. Ready-to-copy snippets for PHP, Laravel, WordPress, Java JSP, Thymeleaf, Python, C#, Ruby, Go, Node, Solidity dApps and mobile apps are on the <Link to="/fonts/languages" className="underline">Any language</Link> page.</P>

      <H2>6. Speed and caching</H2>
      <UL>
        <li>Only the weights you use are requested, as WOFF2 with <C>font-display: swap</C> (text shows at once in a fallback font, then switches).</li>
        <li>The runtime saves each font’s CSS in localStorage and applies it before the network answers, so repeat visits are instant.</li>
        <li>Font files are served with immutable one-year cache headers.</li>
        <li>Behind a firewall or with strict privacy rules? Self-host with the CLI or the Vite plugin (<C>selfHost: true</C>).</li>
      </UL>

      <H2>7. Hindi and other scripts</H2>
      <P>Pick a family that includes the script you need. For Hindi / Devanagari use one that has the devanagari subset, for example <C>sx-hind-400</C> or <C>sx-noto-sans-devanagari-400</C>. Use the category and language filters on <Link to="/fonts/browse" className="underline">Browse fonts</Link> or <C>npx sx-fonts search --lang hindi</C> to find more.</P>

      <H2>8. Licences and legal</H2>
      <UL>
        <li>The code of stiknex-fonts (runtime, plugin, CLI) is MIT, by Stiknex.</li>
        <li>Font files keep their original open licence and copyright holders (list on the <Link to="/fonts/licenses" className="underline">Licences</Link> page and in <C>FONT-LICENSES.txt</C>).</li>
        <li>Fonts are not renamed, so OFL Reserved Font Names are respected.</li>
        <li>Only fonts whose licence allows redistribution are hosted. “Free for commercial use” fonts that do not allow redistribution are never re-hosted.</li>
        <li>Open licences do not give anyone ownership of someone else’s font. Stiknex owns its own code, class names and service, and any fonts it created itself.</li>
      </UL>

      <H2>9. Troubleshooting</H2>
      <UL>
        <li><b>The font does not change.</b> Check the class (<C>sx-inter-700</C>, not <C>sx-inter-bold</C>) and that the family exists: <C>npx sx-fonts search inter</C>.</li>
        <li><b>Wrong weight.</b> The nearest weight is used when a family has no exact weight.</li>
        <li><b>Blocked by a firewall.</b> Self-host the files with the CLI or the Vite plugin.</li>
        <li><b>Hindi text shows a fallback font.</b> The family has no devanagari subset. Use <C>sx-hind-400</C> or <C>sx-noto-sans-devanagari-400</C>.</li>
      </UL>

      <H2>10. Support</H2>
      <P>Use Help → Feedback inside Stiknex, or the contact on the <Link to="/about" className="underline">About</Link> page. Font owners can ask for removal there; takedowns are processed immediately.</P>

      <Tiles Link={Link} items={[
        { to: '/fonts/browse', title: 'Browse fonts', text: 'Live preview, copy class / CSS / CDN code.' },
        { to: '/fonts/install', title: 'Installation', text: 'Every method and framework, step by step.' },
        { to: '/fonts/self-host', title: 'Self-hosting', text: 'Serve the font files from your own domain.' },
        { to: '/fonts/licenses', title: 'Licences', text: 'What we host and why it is safe to use.' },
      ]} />
    </Page>
  );
}

function Install() {
  return (
    <Page eyebrow="Getting started" title="Installation" lead="Pick your stack in Quick Start below for a 3-step setup, or browse all 6 installation methods.">
      <H2>Quick Start (Pick Your Stack)</H2>
      <Code tabs={[
        { label: 'React (Vite)', lang: 'js', code: `// 1. Terminal:  npm i stiknex-fonts\n// 2. vite.config.js\nimport { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport sxFonts from 'stiknex-fonts/vite';\nexport default defineConfig({ plugins: [react(), sxFonts()] });\n\n// 3. src/index.css -> @import "stiknex-fonts";\n// 4. Component  -> <h1 className="sx-playfair-display-700">Hello</h1>` },
        { label: 'HTML (CDN)', lang: 'html', code: `<link rel="stylesheet" href="${CDN}/stiknex-fonts.css">\n<script src="${CDN}/stiknex-fonts.js" defer></script>\n\n<h1 class="sx-playfair-display-700">Hello</h1>` },
        { label: 'Next.js', lang: 'jsx', code: `// 1. npm i stiknex-fonts\n// 2. app/sx-fonts-loader.jsx\n'use client';\nimport 'stiknex-fonts/stiknex-fonts.css';\nimport { start } from 'stiknex-fonts';\nstart();\nexport default function SxFontsLoader() { return null; }` },
        { label: 'Vue (Vite)', lang: 'js', code: `// vite.config.js: plugins: [vue(), sxFonts()]\n// src/style.css:  @import "stiknex-fonts";\n// Template:       <h1 class="sx-inter-700">Hello</h1>` },
      ]} />
      <Callout kind="warn" title="Font not changing?">
        <C>{'@import "stiknex-fonts"'}</C> alone adds no <C>@font-face</C> rules — you must either call <C>start()</C> from <C>stiknex-fonts</C> in <C>main.jsx</C> (Method C) <b>or</b> add <C>sxFonts()</C> in <C>vite.config.js</C> (Method D). Always include your existing plugins like <C>react()</C>.
      </Callout>

      <H2>1. Before you start</H2>
      <Table head={['Method', 'You need']} rows={[
        ['CDN', 'Nothing to install. Any HTML page and an internet connection on the first visit.'],
        ['npm / Vite plugin', 'Node.js 18 or newer, npm / pnpm / yarn / bun. The plugin needs a Vite-based project.'],
        ['CLI (self-host)', 'Node.js 18 or newer. Works with any stack, including servers and mobile apps.'],
      ]} />
      <Code lang="bash" code={`node -v    # must print v18.0.0 or higher`} />
      <P>First find the family you want and note its class name, for example from <Link to="/fonts/browse" className="underline">Browse fonts</Link> or with the CLI:</P>
      <Code lang="bash" code={`npx sx-fonts search "open sans"
# example output: one line per matching family, with its slug and weights`} />

      <H2>2. Choose a method</H2>
      <Table head={['Method', 'Best for', 'Build step', 'Third-party host']} rows={[
        ['A · CDN runtime', 'Static sites, WordPress, any server language', 'None', 'Yes (stiknex.site)'],
        ['B · CDN stylesheet only', 'No JavaScript allowed, fixed set of fonts', 'None', 'Yes'],
        ['C · npm runtime', 'Apps without Vite, quick start', 'Your bundler', 'Yes'],
        ['D · Vite plugin', 'Vite apps: only used fonts in your CSS', 'Vite', 'Yes'],
        ['E · Vite plugin, self-hosted', 'Privacy, no external requests, best control', 'Vite', 'No'],
        ['F · CLI download', 'Next.js, Angular, PHP, Java, mobile, any stack', 'One command', 'No'],
      ]} />

      <H2>3. Method A: CDN runtime</H2>
      <OL>
        <li>Open your layout file and find <C>{'<head>'}</C>.</li>
        <li>Paste the stylesheet and the script (with <C>defer</C>).</li>
        <li>Put font classes on your elements.</li>
        <li>Open the page. The runtime finds every <C>sx-</C> font class, loads only those fonts, and caches them. Fonts added later by JavaScript are detected too.</li>
      </OL>
      <Code lang="html" code={`<!doctype html>
<html>
<head>
  <link rel="stylesheet" href="${CDN}/stiknex-fonts.css">
  <script src="${CDN}/stiknex-fonts.js" defer></script>
</head>
<body>
  <h1 class="sx-playfair-display-700">Hello</h1>
  <p class="sx-inter-400">Body text</p>
</body>
</html>`} />

      <H2>4. Method B: CDN stylesheet only</H2>
      <P>List the exact classes in one stylesheet link. No JavaScript runs.</P>
      <Code lang="html" code={`<link rel="stylesheet" href="${CDN}/css?c=sx-inter-400,sx-inter-700,sx-playfair-display-700">
<p class="sx-inter-400">Hello</p>`} />

      <H2>5. Method C: npm runtime</H2>
      <OL>
        <li>Install the package.</li>
        <li>Add <C>{'@import "stiknex-fonts";'}</C> to your main CSS file (small base styles).</li>
        <li>In your main JavaScript file call <C>start()</C>. It loads the fonts for the classes found on the page, also ones added later. On the server it does nothing, so it is safe in Next.js and Nuxt.</li>
        <li>Use the classes.</li>
      </OL>
      <Code tabs={[
        { label: 'npm', lang: 'bash', code: 'npm i stiknex-fonts' },
        { label: 'pnpm', lang: 'bash', code: 'pnpm add stiknex-fonts' },
        { label: 'yarn', lang: 'bash', code: 'yarn add stiknex-fonts' },
        { label: 'bun', lang: 'bash', code: 'bun add stiknex-fonts' },
      ]} />
      <Code tabs={[
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-fonts";` },
        { label: 'src/main.js', lang: 'js', code: `import { start } from 'stiknex-fonts';\n\nstart();` },
        { label: 'Component', lang: 'jsx', code: `<h1 className="sx-poppins-700">Hello</h1>` },
      ]} />
      <Callout kind="warn" title="CSS import alone loads no fonts">Without the Vite plugin, <C>{'@import "stiknex-fonts"'}</C> only adds small base styles. The font files come from <C>start()</C> (this method), the Vite plugin (D, E) or the CLI (F).</Callout>

      <H2>6. Method D: Vite plugin</H2>
      <OL>
        <li>Install the package (Method C, step 1).</li>
        <li>Add the plugin to <C>vite.config.js</C>.</li>
        <li>Put <C>{'@import "stiknex-fonts";'}</C> in your main CSS file and make sure your app imports that file.</li>
        <li>Use font classes in your components and run <C>npm run dev</C>.</li>
        <li>Run <C>npm run build</C>. The plugin finds every font class in your source and writes only those <C>@font-face</C> rules into your CSS.</li>
      </OL>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport sxFonts from 'stiknex-fonts/vite';\n\nexport default defineConfig({ plugins: [sxFonts()] });` },
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-fonts";` },
      ]} />
      <Table head={['Option', 'Default', 'Meaning']} rows={[
        ['selfHost', 'false', 'true copies the WOFF2 files into your project and points the CSS at them (Method E).'],
        ['outDir', 'public/fonts/sx-fonts', 'Folder for the copied files (relative to the project root).'],
        ['publicPath', '/fonts/sx-fonts', 'URL prefix written into the CSS for those files.'],
        ['cdn', 'https://stiknex.site/font-api', 'Use another host, or set the SX_FONTS_CDN environment variable.'],
        ['include', '[]', 'Font classes to always include, e.g. classes built at run time.'],
        ['dirs', '[]', 'Extra folders to scan.'],
      ]} />
      <P>The first build needs internet to fetch the CSS; the result is cached in <C>node_modules/.vite/sx-fonts.json</C>, so later builds with the same classes work offline. If the host cannot be reached the plugin prints a warning and your build still finishes.</P>

      <H2>7. Method E: Vite plugin with self-hosting</H2>
      <OL>
        <li>Use the plugin from Method D and set <C>selfHost: true</C>.</li>
        <li>Run <C>npm run dev</C> or <C>npm run build</C> once with internet. The WOFF2 files appear in <C>public/fonts/sx-fonts</C>.</li>
        <li>Commit those files (or let your build create them). Your pages now load fonts only from your own domain.</li>
        <li>Keep the font licence notices with the files (see Licences below).</li>
      </OL>
      <Code lang="js" code={`// vite.config.js
import { defineConfig } from 'vite';
import sxFonts from 'stiknex-fonts/vite';

export default defineConfig({
  plugins: [sxFonts({ selfHost: true, outDir: 'public/fonts/sx-fonts', publicPath: '/fonts/sx-fonts' })],
});`} />

      <H2>8. Method F: CLI download (works with any stack)</H2>
      <OL>
        <li>Search for the family slug.</li>
        <li>Download the families and weights you need.</li>
        <li>Serve the output folder from your site and link <C>fonts.css</C>.</li>
        <li>Keep <C>FONT-LICENSES.txt</C> next to the fonts.</li>
      </OL>
      <Code lang="bash" code={`npx sx-fonts search "open sans"
npx sx-fonts add inter poppins --weights 400,700 --italic --out public/fonts --public /fonts`} />
      <Code lang="html" code={`<link rel="stylesheet" href="/fonts/fonts.css">
<h1 class="sx-poppins-700">Hello</h1>`} />
      <Table head={['Flag', 'Meaning']} rows={[
        ['add <slug…>', 'One or more family slugs, e.g. inter poppins open-sans.'],
        ['--weights 400,700', 'Only these weights (default: all the family has).'],
        ['--italic', 'Also download the italic style when the family has one.'],
        ['--out public/fonts', 'Folder to write into (default public/fonts).'],
        ['--public /fonts', 'URL prefix written into fonts.css for the files.'],
        ['--cdn <url>', 'Use another host (or set SX_FONTS_CDN).'],
        ['search "<name>" [--cat serif] [--lang hindi]', 'Find a family by name, category or language.'],
      ]} />
      <P>The command writes <C>fonts.css</C>, the WOFF2 files and <C>FONT-LICENSES.txt</C>.</P>

      <H2>9. Framework walkthroughs</H2>
      <H3>React (Vite)</H3>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport sxFonts from 'stiknex-fonts/vite';\n\nexport default defineConfig({ plugins: [react(), sxFonts({ selfHost: true })] });` },
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-fonts";` },
        { label: 'src/App.jsx', lang: 'jsx', code: `export default function App() {\n  return <h1 className="sx-poppins-700">Hello</h1>;\n}` },
      ]} />
      <H3>Vue 3 (Vite)</H3>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport vue from '@vitejs/plugin-vue';\nimport sxFonts from 'stiknex-fonts/vite';\n\nexport default defineConfig({ plugins: [vue(), sxFonts()] });` },
        { label: 'src/style.css', lang: 'css', code: `@import "stiknex-fonts";` },
        { label: 'App.vue', lang: 'html', code: `<template><p class="sx-inter-400">Hello</p></template>` },
      ]} />
      <H3>Next.js</H3>
      <P>Easiest and fastest: self-host with the CLI (Method F). The files live in <C>public/</C>.</P>
      <Code tabs={[
        { label: 'Terminal', lang: 'bash', code: `npx sx-fonts add inter poppins --weights 400,700 --out public/fonts --public /fonts` },
        { label: 'app/layout.jsx', lang: 'jsx', code: `export default function RootLayout({ children }) {\n  return (\n    <html lang="en">\n      <head><link rel="stylesheet" href="/fonts/fonts.css" /></head>\n      <body className="sx-inter-400">{children}</body>\n    </html>\n  );\n}` },
      ]} />
      <P>Prefer the CDN runtime? Create a small client component and render it once in the layout:</P>
      <Code tabs={[
        { label: 'app/sx-fonts-loader.jsx', lang: 'jsx', code: `'use client';\nimport 'stiknex-fonts/stiknex-fonts.css';\nimport { start } from 'stiknex-fonts';\n\nstart();\n\nexport default function SxFontsLoader() {\n  return null;\n}` },
        { label: 'app/layout.jsx', lang: 'jsx', code: `import SxFontsLoader from './sx-fonts-loader';\n\nexport default function RootLayout({ children }) {\n  return <html lang="en"><body><SxFontsLoader />{children}</body></html>;\n}` },
      ]} />
      <H3>Nuxt 3</H3>
      <Code tabs={[
        { label: 'nuxt.config.ts', lang: 'ts', code: `import sxFonts from 'stiknex-fonts/vite';\n\nexport default defineNuxtConfig({\n  css: ['~/assets/css/main.css'],\n  vite: { plugins: [sxFonts({ selfHost: true })] },\n});` },
        { label: 'assets/css/main.css', lang: 'css', code: `@import "stiknex-fonts";` },
      ]} />
      <H3>Angular</H3>
      <Code tabs={[
        { label: 'Terminal', lang: 'bash', code: `npx sx-fonts add inter --weights 400,700 --out public/fonts --public /fonts` },
        { label: 'src/index.html', lang: 'html', code: `<link rel="stylesheet" href="fonts/fonts.css">` },
        { label: 'Template', lang: 'html', code: `<h1 class="sx-inter-700">Hello</h1>` },
      ]} />
      <P>On Angular older than 18 use <C>--out src/assets/fonts --public /assets/fonts</C> and link <C>assets/fonts/fonts.css</C>.</P>
      <H3>SvelteKit and Astro</H3>
      <Code tabs={[
        { label: 'SvelteKit', lang: 'js', code: `// vite.config.js\nimport { sveltekit } from '@sveltejs/kit/vite';\nimport sxFonts from 'stiknex-fonts/vite';\n\nexport default { plugins: [sveltekit(), sxFonts({ selfHost: true })] };\n// src/app.css -> @import "stiknex-fonts";  (import it in +layout.svelte)` },
        { label: 'Astro', lang: 'js', code: `// astro.config.mjs\nimport { defineConfig } from 'astro/config';\nimport sxFonts from 'stiknex-fonts/vite';\n\nexport default defineConfig({ vite: { plugins: [sxFonts({ selfHost: true })] } });\n// src/styles/global.css -> @import "stiknex-fonts";  (import it in your layout)` },
      ]} />
      <H3>Tailwind CSS</H3>
      <Code lang="html" code={`<p class="sx-inter-500 text-lg text-slate-700">Mix freely with Tailwind utilities</p>`} />
      <H3>WordPress</H3>
      <Code lang="php" code={`// functions.php
add_action('wp_enqueue_scripts', function () {
  wp_enqueue_style('stiknex-fonts', '${CDN}/stiknex-fonts.css');
  wp_enqueue_script('stiknex-fonts', '${CDN}/stiknex-fonts.js', [], null, ['strategy' => 'defer']);
});`} />
      <H3>Mobile apps (Flutter, React Native, Swift)</H3>
      <P>Download the files with the CLI, then register them in the app. Convert to .ttf if your platform needs it.</P>
      <Code lang="bash" code={`npx sx-fonts add inter --weights 400,700 --out assets/fonts
# Flutter pubspec.yaml -> fonts: - family: Inter  fonts: - asset: assets/fonts/<family>/<file>.woff2`} />
      <P>Other server languages (PHP, Java, Python, C#, Ruby, Go) only need the two CDN lines in the base layout; see <Link to="/fonts/languages" className="underline">Any language</Link>.</P>

      <H2>10. Check that it works</H2>
      <OL>
        <li>Add <C>{'<p class="sx-playfair-display-700">Fonts work</p>'}</C> (or <C>className</C> in React) to a page.</li>
        <li><b>CDN / npm runtime users:</b> Open DevTools → Network → Font and verify a <C>.woff2</C> file loads (<C>200</C>).</li>
        <li><b>Vite plugin users:</b> Inspect the element → Computed → <C>font-family</C> should show <C>"Playfair Display"</C>.</li>
      </OL>

      <H2>11. Update and uninstall</H2>
      <Code lang="bash" code={`npm i stiknex-fonts@latest     # update
npm rm stiknex-fonts           # remove, then delete the plugin line, start() call and @import line`} />
      <P>Self-hosted files (Method E, F) are copies: delete the folder when you stop using them, or run the command again to refresh.</P>

      <H2>12. Security policy (CSP)</H2>
      <P>If your site sends a Content-Security-Policy header, the CDN methods need <C>https://stiknex.site</C> in <C>style-src</C>, <C>font-src</C> and (Method A, C) <C>script-src</C> and <C>connect-src</C>. Self-hosted methods (E, F) only need your own domain.</P>

      <H2>13. Licences</H2>
      <P>Fonts keep their original open licence. Keep <C>FONT-LICENSES.txt</C> (written by the CLI) next to self-hosted files. Details: <Link to="/fonts/licenses" className="underline">Licences & legal</Link>.</P>

      <H2>14. Troubleshooting</H2>
      <Table head={['Problem', 'Fix']} rows={[
        ['Font does not change', 'Use the exact class: sx-inter-700, not sx-inter-bold. Check the family exists with npx sx-fonts search inter.'],
        ['npm import shows no font', 'Call start() from stiknex-fonts in your main JS file, or use the Vite plugin. The CSS import alone loads no fonts.'],
        ['Works in dev, not in production', 'Check that your CSP allows stiknex.site, or switch to self-hosting.'],
        ['Flash of fallback font', 'Expected with font-display: swap. Self-host and add <link rel="preload" as="font" type="font/woff2" crossorigin> for your main font to reduce it.'],
        ['Self-hosted fonts give 404', 'Make sure publicPath / --public matches the folder you serve (public/fonts is served at /fonts).'],
        ['Hindi text in a fallback font', 'Pick a family with the devanagari subset, e.g. sx-hind-400.'],
        ['Build fails offline', 'The first build needs internet. After that the plugin cache in node_modules/.vite is used.'],
      ]} />
    </Page>
  );
}


function Usage() {
  return (
    <Page eyebrow="Getting started" title="Using fonts" lead="Put the class on any element. It sets font-family, weight and style.">
      <Code lang="html" code={`<h1 class="sx-playfair-display-700">Heading</h1>\n<p class="sx-inter-400">Paragraph</p>\n<em class="sx-roboto-400-italic">Italic</em>\n<code class="sx-jetbrains-mono-500">code()</code>`} />
      <H2>In CSS</H2>
      <P>After the CDN stylesheet loads, each family is also a CSS variable-friendly name:</P>
      <Code lang="css" code={`h1 { font-family: "Playfair Display", serif; font-weight: 700; }`} />
      <H2>Weights</H2>
      <P>Weights are 100–900. If a family has no exact weight, the nearest available one is used automatically.</P>
      <H2>Hindi / other scripts</H2>
      <P>Latin, Latin-extended and Devanagari subsets are included by default; others on request via <C>?subsets=</C>.</P>
    </Page>
  );
}

function Frameworks() {
  return (
    <Page eyebrow="Guides" title="Frameworks">
      <H2>React / Next.js</H2>
      <Code lang="jsx" code={`// index.css: @import "stiknex-fonts";\nexport default () => <h1 className="sx-poppins-700">Hello</h1>;`} />
      <H2>Vue / Nuxt / Angular / Svelte</H2>
      <Code lang="html" code={`<h1 class="sx-poppins-700">Hello</h1>`} />
      <H2>Tailwind CSS</H2>
      <Code lang="html" code={`<p class="sx-inter-500 text-lg text-slate-700">Mix freely with Tailwind utilities</p>`} />
    </Page>
  );
}

function Languages() {
  const head = `<link rel="stylesheet" href="${CDN}/stiknex-fonts.css">\n<script src="${CDN}/stiknex-fonts.js" defer></script>`;
  return (
    <Page eyebrow="Guides" title="Any language" lead="Add the two lines to your layout once, then use the classes anywhere in your templates.">
      {[['PHP / Laravel / WordPress', 'php'], ['Java JSP / Thymeleaf', 'jsp'], ['Python Django / Flask', 'html'], ['C# Razor / Blazor', 'razor'], ['Ruby on Rails', 'erb'], ['Go templates', 'html']].map(([t, l]) => (
        <div key={t}><H2>{t}</H2><Code lang={l} code={`${head}\n\n<h1 class="sx-playfair-display-700">Hello</h1>`} /></div>
      ))}
    </Page>
  );
}

function WeightsItalics() {
  return (
    <Page eyebrow="Typography & Usage" title="Weights & italics" lead="Pick any weight from 100 to 900, and append -italic when needed.">
      <Code lang="html" code={`<p class="sx-inter-300">Light (300)</p>\n<p class="sx-inter-400">Regular (400)</p>\n<p class="sx-inter-600">Semi-bold (600)</p>\n<p class="sx-inter-800">Extra-bold (800)</p>\n<em class="sx-roboto-400-italic">Regular Italic</em>`} />
      <Table head={['Weight', 'Name', 'Class suffix']} rows={[['100', 'Thin', '-100'], ['200', 'Extra Light', '-200'], ['300', 'Light', '-300'], ['400', 'Regular', '-400'], ['500', 'Medium', '-500'], ['600', 'Semi Bold', '-600'], ['700', 'Bold', '-700'], ['800', 'Extra Bold', '-800'], ['900', 'Black', '-900']]} />
      <Callout title="Automatic fallback">If a family only ships 400 and 700, requesting <C>sx-family-600</C> automatically serves the nearest available weight.</Callout>
    </Page>
  );
}

function Pairing() {
  return (
    <Page eyebrow="Typography & Usage" title="Font pairing" lead="Combine a display/serif heading font with a clean sans-serif body and monospace code font.">
      <H2>Editorial (Playfair Display + Inter)</H2>
      <Code lang="html" code={`<article>\n  <h1 class="sx-playfair-display-700 text-4xl">Editorial Headline</h1>\n  <p class="sx-inter-400 text-base leading-relaxed">Clean, readable body copy.</p>\n</article>`} />
      <H2>Modern SaaS (Poppins + Open Sans + JetBrains Mono)</H2>
      <Code lang="html" code={`<section>\n  <h2 class="sx-poppins-700 text-3xl">Ship faster</h2>\n  <p class="sx-open-sans-400">Built for teams and developers.</p>\n  <code class="sx-jetbrains-mono-500">npm i stiknex-fonts</code>\n</section>`} />
    </Page>
  );
}

function Scripts() {
  return (
    <Page eyebrow="Typography & Usage" title="Multi-script & Hindi" lead="Use Devanagari, Arabic, Japanese, Korean, Cyrillic and Latin-extended fonts with the same class syntax.">
      <Code lang="html" code={`<!-- Hindi / Devanagari -->\n<h1 class="sx-poppins-700">नमस्ते दुनिया</h1>\n<p class="sx-hind-400">स्टिक्नेक्स फोंट्स का उपयोग करना बहुत आसान है।</p>\n<p class="sx-noto-sans-devanagari-500">देवनागरी टेक्स्ट</p>`} />
      <P>To request specific subsets via the CDN API directly, pass <C>?subsets=devanagari,latin</C> on <C>/font-api/css</C>, or filter by script in <Link to="/fonts/browse" className="underline">Browse fonts</Link>.</P>
    </Page>
  );
}

function CssTailwind() {
  return (
    <Page eyebrow="Typography & Usage" title="CSS & Tailwind" lead="Mix stiknex-fonts classes directly with stiknex-classes, Tailwind CSS, or custom CSS rules.">
      <Code lang="html" code={`<h1 class="sx-space-grotesk-700 text-4xl tracking-tight text-slate-900">Hero Title</h1>\n<p class="sx-inter-400 text-base leading-7 text-slate-600">Body paragraph</p>`} />
      <H2>Using font-family in custom CSS</H2>
      <Code lang="css" code={`body {\n  font-family: "Inter", system-ui, sans-serif;\n}\ncode, pre {\n  font-family: "JetBrains Mono", monospace;\n}`} />
    </Page>
  );
}

function Performance() {
  return (
    <Page eyebrow="Typography & Usage" title="Performance & preload" lead="Zero unused weights, font-display: swap, browser caching and optional preloading.">
      <UL>
        <li><b>Only requested weights load:</b> Using <C>sx-inter-400</C> downloads only weight 400 WOFF2, not the entire family.</li>
        <li><b>1-year immutable cache:</b> Font files are served with long-lived <C>Cache-Control: immutable</C> headers and localStorage CSS caching.</li>
        <li><b>Reduce FOUT:</b> Self-host via CLI (<C>npx sx-fonts add</C>) or Vite plugin (<C>selfHost: true</C>) and preload your primary WOFF2 file:</li>
      </UL>
      <Code lang="html" code={`<link rel="preload" href="/fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin>`} />
    </Page>
  );
}

function SelfHost() {
  return (
    <Page eyebrow="Guides" title="Self-hosting" lead="Prefer your own server? Download the files once and serve them yourself.">
      <Code lang="bash" code={`npx sx-fonts add inter poppins --weights 400,700 --out public/fonts`} />
      <P>The command writes WOFF2 files plus a ready-made CSS file, including each font’s licence text.</P>
    </Page>
  );
}

function Licenses() {
  const [rows, setRows] = useState([]);
  useEffect(() => { cached('fonts:lic', () => fetch(`${API}/licenses`).then((r) => r.json()), (d) => setRows(d.families || [])).catch(() => {}); }, []);
  return (
    <Page eyebrow="Reference" title="Licences & legal" lead="We only host fonts whose licence explicitly allows redistribution.">
      <Table head={['Licence', 'Allows']} rows={[['SIL OFL 1.1', 'Use, embed, redistribute, commercial use; cannot be sold on its own'], ['Apache 2.0', 'Use, modify, redistribute with notice'], ['MIT', 'Use, modify, redistribute with notice'], ['CC0', 'No restrictions']]} />
      <Callout kind="warn" title="Honest note">Open licences do not let anyone claim ownership of a font they did not create. Stiknex owns its code, class names and service — each font stays credited to its original author. Fonts that are only “free to use” (not redistributable) are never re-hosted; we link to their source instead.</Callout>
      <H2>Hosted families</H2>
      {rows.length === 0 ? <P>Loading… (or the catalogue is still empty).</P> : (
        <Table head={['Family', 'Licence', 'Copyright']} rows={rows.map((r) => [r.name, r.license, r.copyright || '—'])} />
      )}
      <P>Owner of a font and want it removed? Write to the contact on the <Link className="underline" to="/about">About</Link> page; takedowns are processed immediately.</P>
    </Page>
  );
}

const CATS = ['all', 'sans-serif', 'serif', 'monospace', 'display', 'handwriting'];

function Browse() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCat = searchParams.get('cat') || 'all';
  const [all, setAll] = useState([]);
  const [err, setErr] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(CATS.includes(urlCat) ? urlCat : 'all');
  useEffect(() => {
    const next = CATS.includes(urlCat) ? urlCat : 'all';
    setCat(next);
    setLimit(36);
  }, [urlCat]);
  const [text, setText] = useState('The quick brown fox jumps over the lazy dog');
  const [size, setSize] = useState(32);
  const [sel, setSel] = useState(null);
  const [limit, setLimit] = useState(36);
  const [copied, setCopied] = useState(null);
  const loaded = useRef(new Set());
  const copyClass = (e, cls) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(cls).catch(() => {});
    setCopied(cls);
    setTimeout(() => setCopied((c) => (c === cls ? null : c)), 1400);
  };

  useEffect(() => { cached('fonts:all', () => fetch(`${API}/families?all=1`).then((r) => r.json()), (d) => { setAll(d.items || []); setErr(false); }).catch(() => setErr(true)); }, []);
  const list = useMemo(() => {
    const byCat = all.filter((f) => cat === 'all' || f.category === cat);
    if (!q.trim()) return byCat;
    return byCat
      .map((f) => {
        const hay = `${f.name} ${f.slug} ${f.category || ''} ${(f.subsets || []).join(' ')}`;
        return [f, fuzzyMatchScore(q, hay, FONT_CONTEXT)];
      })
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([f]) => f);
  }, [all, q, cat]);
  const shown = list.slice(0, limit);

  useEffect(() => {
    const need = shown.map((f) => `sx-${f.slug}-${f.weights.includes(400) ? 400 : f.weights[0]}`).filter((c) => !loaded.current.has(c));
    if (!need.length) return;
    need.forEach((c) => loaded.current.add(c));
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${API}/css?c=${need.join(',')}`; document.head.appendChild(l);
  }, [shown]);
  useEffect(() => {
    if (!sel) return;
    const c = sel.weights.map((w) => `sx-${sel.slug}-${w}`).join(',');
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `${API}/css?c=${c}`; document.head.appendChild(l);
  }, [sel]);

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-[#0F3944] dark:text-white">Browse fonts <span className="text-base font-semibold text-slate-500">({list.length})</span></h1>
      <div className="mt-5 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(36); }} placeholder="Search fonts…" aria-label="Search fonts" className="w-full pl-9 pr-3 py-2.5 rounded-full text-sm bg-white dark:bg-white/5 border border-[#EADFD5] dark:border-[#1E293B] outline-none focus:outline-none focus-visible:outline-none focus:border-[#1D6A7D]" />
        </div>
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Preview text" className="flex-[2] min-w-[200px] px-4 py-2.5 rounded-full text-sm bg-white dark:bg-white/5 border border-[#EADFD5] dark:border-[#1E293B] outline-none focus:outline-none focus-visible:outline-none focus:border-[#1D6A7D]" />
        <label className="flex items-center gap-2 text-xs text-slate-500">Size<input type="range" min="14" max="72" value={size} onChange={(e) => setSize(+e.target.value)} /></label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {CATS.map((c) => <button key={c} type="button" onClick={() => { setCat(c); setLimit(36); setSearchParams(c === 'all' ? {} : { cat: c }); }} className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${cat === c ? 'bg-[#134E5E] text-white border-[#134E5E]' : 'border-[#EADFD5] dark:border-[#1E293B] text-slate-600 dark:text-slate-300 hover:border-[#FFA07A]'}`}>{c}</button>)}
      </div>
      {err && !all.length && <Callout kind="warn">Font catalogue could not be loaded. It works offline after the first successful visit.</Callout>}
      {!err && all.length === 0 && <P>Loading…</P>}
      <div className="mt-6 grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {shown.map((f) => {
          const cls = `sx-${f.slug}-${f.weights.includes(400) ? 400 : f.weights[0]}`;
          const isCopied = copied === cls;
          return (
            <div
              key={f.slug}
              role="button"
              tabIndex={0}
              onClick={() => setSel(f)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(f); } }}
              className="group relative cursor-pointer text-left rounded-2xl p-5 border border-[#EADFD5] dark:border-[#1E293B] bg-white/60 dark:bg-white/[0.03] hover:border-[#FFA07A] hover:-translate-y-0.5 hover:shadow-lg transition-all"
            >
              <div className="flex items-center justify-between text-xs text-slate-500"><span className="font-bold text-[#0F3944] dark:text-white">{f.name}</span><span>{f.license}</span></div>
              <p className="mt-3 truncate text-[#134E5E] dark:text-teal-200" style={{ fontFamily: `"${f.name}", ${f.category}`, fontSize: size }}>{text}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] text-slate-500 truncate">{cls} · {f.weights.length} weights</p>
                <button
                  type="button"
                  onClick={(e) => copyClass(e, cls)}
                  title={`Copy ${cls}`}
                  aria-label={`Copy ${cls}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-all shrink-0 ${isCopied ? 'opacity-100 bg-[#134E5E] text-white border-[#134E5E]' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 bg-white dark:bg-slate-800 text-[#134E5E] dark:text-teal-200 border-[#EADFD5] dark:border-slate-700 hover:border-[#134E5E]'}`}
                >
                  {isCopied ? <><Check className="w-3 h-3" />Copied</> : <><Copy className="w-3 h-3" />Copy</>}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {list.length > limit && <div className="text-center mt-6"><button type="button" onClick={() => setLimit((l) => l + 36)} className="px-6 py-2.5 rounded-full text-xs font-bold uppercase text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D]">Load more</button></div>}
      {!!all.length && list.length === 0 && <P>No font matches.</P>}

      {sel && (
        <div className="fixed inset-0 z-[70] flex justify-end" role="dialog" aria-label={sel.name}>
          <div className="absolute inset-0 bg-black/50" onClick={() => setSel(null)} />
          <div className="relative w-full max-w-lg h-full overflow-y-auto p-6 bg-[#FAF7F2] dark:bg-[#0B0F17] border-l border-[#EADFD5] dark:border-[#1E293B]">
            <button type="button" onClick={() => setSel(null)} aria-label="Close" className="absolute right-4 top-4 p-2 rounded-full text-slate-500 hover:bg-black/5"><X className="w-5 h-5" /></button>
            <h2 className="text-2xl font-extrabold text-[#0F3944] dark:text-white">{sel.name}</h2>
            <p className="text-xs text-slate-500 mt-1">{sel.category} · {sel.license}{sel.author ? ` · ${sel.author}` : ''}</p>
            <div className="mt-5 space-y-2.5">
              {sel.weights.map((w) => {
                const wCls = `sx-${sel.slug}-${w}`;
                return (
                  <div key={w} className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => copyClass(e, wCls)}
                      title={`Copy ${wCls}`}
                      className="shrink-0 px-2 py-0.5 rounded-md font-mono text-xs font-semibold border border-[#EADFD5] dark:border-slate-700 bg-white/80 dark:bg-white/5 text-[#0F3944] dark:text-slate-200 hover:border-[#134E5E] transition-colors"
                    >
                      {copied === wCls ? 'Copied!' : `${w} · ${wCls}`}
                    </button>
                    <p className="truncate min-w-0 flex-1 text-[#134E5E] dark:text-teal-200" style={{ fontFamily: `"${sel.name}"`, fontWeight: w, fontSize: 24 }}>{text}</p>
                  </div>
                );
              })}
            </div>
            <H3>Use it</H3>
            <Code tabs={[
              { label: 'React / JSX', lang: 'jsx', code: `<p className="sx-${sel.slug}-${sel.weights.includes(400) ? 400 : sel.weights[0]}">Hello</p>` },
              { label: 'HTML', lang: 'html', code: `<p class="sx-${sel.slug}-${sel.weights.includes(400) ? 400 : sel.weights[0]}">Hello</p>` },
              { label: 'CDN', lang: 'html', code: `<link rel="stylesheet" href="${CDN}/css?c=${sel.weights.map((w) => `sx-${sel.slug}-${w}`).join(',')}">` },
              { label: 'npm', lang: 'bash', code: `npm i stiknex-fonts\n# index.css\n@import "stiknex-fonts";\n# JSX (React)\n<p className="sx-${sel.slug}-${sel.weights.includes(400) ? 400 : sel.weights[0]}">Hello</p>` },
            ]} />
            <p className="text-xs text-slate-500">Licence: <a className="underline" href={`${API}/licenses`}>{sel.license}</a>. Credit stays with the original author.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FontsApp() {
  const { pathname } = useLocation();
  const key = pathname.replace(/\/$/, '') || '/fonts';
  useEffect(() => {
    document.title = key === '/fonts/browse' ? 'Browse Free Open-Licence Fonts – Stiknex Fonts (stiknex-fonts)' : 'Stiknex Fonts (stiknex-fonts) – Free Font CDN, npm Package and CSS Classes';
    const d = 'Open-licence fonts (OFL, Apache, MIT) as simple classes like sx-inter-700. Use with npm, CDN or any language.';
    let m = document.head.querySelector('meta[name="description"]'); if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m); } m.content = d;
    let c = document.head.querySelector('link[rel="canonical"]'); if (!c) { c = document.createElement('link'); c.rel = 'canonical'; document.head.appendChild(c); } c.href = `https://stiknex.site${key}`;
  }, [key]);
  return (
    <DocsShell product="fonts" nav={NAV} wide={key === '/fonts/browse'}>
      <Routes>
        <Route index element={<Intro />} />
        <Route path="install" element={<Install />} />
        <Route path="usage" element={<Usage />} />
        <Route path="weights" element={<WeightsItalics />} />
        <Route path="pairing" element={<Pairing />} />
        <Route path="scripts" element={<Scripts />} />
        <Route path="css-tailwind" element={<CssTailwind />} />
        <Route path="performance" element={<Performance />} />
        <Route path="frameworks" element={<Frameworks />} />
        <Route path="languages" element={<Languages />} />
        <Route path="self-host" element={<SelfHost />} />
        <Route path="browse" element={<Browse />} />
        <Route path="licenses" element={<Licenses />} />
        <Route path="*" element={<Intro />} />
      </Routes>
    </DocsShell>
  );
}
