/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Page, H2, H3, P, C, UL, Code, Callout, Table, Tiles } from '../DevDocs/ui.jsx';
import { api, CDN, fmt } from './lib/api.js';


export const ICON_NAV = [
  { title: 'Getting started', items: [
    { to: '', label: 'Introduction' },
    { to: 'install', label: 'Installation', keywords: 'npm cdn vite import' },
    { to: 'usage', label: 'Using icons', keywords: 'class size color stroke' },
    { to: 'animation', label: 'Animations', keywords: 'anim spin beat lottie' },
  ] },
  { title: 'Usage & Customization', items: [
    { to: 'sizing', label: 'Sizing & colours', keywords: 'sx-lg sx-2x font-size currentColor dark' },
    { to: 'styling', label: 'Stroke & transforms', keywords: 'stroke-width rotate flip hover' },
    { to: 'react-jsx', label: 'React & JSX', keywords: 'className i tag Icon component' },
    { to: 'formats', label: 'SVG, PNG & Lottie', keywords: 'bundle css img json download' },
  ] },
  { title: 'Explore by style', items: [
    { to: 'icons', label: 'Browse all icons', keywords: 'search' },
    { to: 'collections', label: 'Collections (181+)', keywords: 'sets lucide tabler material' },
    { to: 'icons?style=stroke', label: 'Line & stroke', keywords: 'outline thin' },
    { to: 'icons?style=flat', label: 'Solid & flat', keywords: 'filled' },
    { to: 'icons?style=duotone', label: 'Duotone', keywords: 'two tone' },
    { to: 'icons?type=brand', label: 'Brand logos', keywords: 'github google react' },
    { to: 'icons?motion=animated', label: 'Animated SVG', keywords: 'motion' },
    { to: 'icons?motion=lottie', label: 'Lottie animations', keywords: 'json' },
    { to: 'icons?dim=3d', label: '3D icons', keywords: '3d render' },
    { to: 'icons?style=emoji', label: 'Emoji', keywords: 'unicode' },
  ] },
  { title: 'Guides', items: [
    { to: 'frameworks', label: 'Frameworks', keywords: 'react vue angular svelte next astro tailwind' },
    { to: 'languages', label: 'Any language', keywords: 'php java jsp python c# ruby go solidity node' },
  ] },
  { title: 'Reference', items: [
    { to: 'api', label: 'REST API & CLI' },
    { to: 'licenses', label: 'Licences' },
    { to: 'legal', label: 'Legal & takedown' },
  ] },
];
const OL = ({ children }) => <ol className="list-decimal pl-6 space-y-1.5 text-[15px] leading-7 text-slate-600 dark:text-slate-400">{children}</ol>;

export function Intro() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [stats, setStats] = useState(null);
  useEffect(() => { api.stats().then(setStats).catch(() => {}); }, []);
  return (
    <Page eyebrow="stiknex-icon" title="Stiknex Icons"
      lead="The complete guide to free, open-source SVG icons, brand logos and animated icons. Type a class like sx-home in any HTML, import one CSS line in Vite, or link the CDN: no build step needed, any language. Updated for version 1.1.0.">
      <form onSubmit={(e) => { e.preventDefault(); nav(`/icon/icons${q ? `?q=${encodeURIComponent(q)}` : ''}`); }} className="relative max-w-xl">
        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search icons: home, arrow, github…" aria-label="Search icons"
          className="w-full pl-11 pr-28 py-3.5 rounded-full text-sm bg-white dark:bg-white/5 border border-[#EADFD5] dark:border-[#1E293B] outline-none focus:border-[#1D6A7D]" />
        <button className="absolute right-1.5 top-1.5 bottom-1.5 px-5 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#134E5E] to-[#1D6A7D]">Search</button>
      </form>
      <div className="grid grid-cols-3 gap-3 max-w-xl">
        {[['Icons', stats?.icons ?? stats?.total], ['Sets', stats?.sets], ['Languages', '∞']].map(([k, v]) => (
          <div key={k} className="rounded-2xl p-4 border border-[#EADFD5] dark:border-[#1E293B] bg-white/60 dark:bg-white/[0.03]">
            <p className="text-2xl font-black text-[#134E5E] dark:text-teal-300">{v == null ? '–' : typeof v === 'number' ? fmt(v) : v}</p>
            <p className="text-xs text-slate-500">{k}</p>
          </div>
        ))}
      </div>

      <H2>1. What is Stiknex Icons?</H2>
      <P>Stiknex Icons is a free icon, logo and animated-icon library. Every icon is available as a CSS class (<C>sx-home</C>), an SVG URL, a PNG URL, a web component and an npm package. Only icons with open licences (MIT, Apache-2.0, ISC, CC0, CC BY) are included, and every icon page shows its author and licence.</P>
      <UL>
        <li><b>Class format:</b> <C>{'sx sx-<icon-name>'}</C> (example: <C>sx sx-home</C>). If two collections have the same name use the long form <C>{'sx-<set>-<icon-name>'}</C> (example: <C>sx-line-home</C>).</li>
        <li><b>Size follows font-size</b>, and <b>colour follows the text colour</b> (CSS <C>currentColor</C>). Multicolour logos keep their own colours.</li>
        <li><b>Modifiers:</b> <C>sx-sm</C>, <C>sx-lg</C>, <C>sx-2x</C>, <C>sx-3x</C>, <C>sx-flip-h</C>, <C>sx-rotate-90</C>, <C>sx-anim-spin</C>, <C>sx-anim-beat</C>, <C>sx-anim-bounce</C> and more.</li>
        <li><b>Local-first:</b> every icon the runtime loads once is saved in the browser (localStorage), so the next visit renders instantly, even offline.</li>
        <li><b>Browse and copy code:</b> <Link to="/icon/icons" className="underline">Browse icons</Link>.</li>
      </UL>

      <H2>2. Quick start (choose one)</H2>
      <H3>2.1 CDN: no install, like Bootstrap</H3>
      <Code lang="html" code={`<link rel="stylesheet" href="${CDN}/stiknex.css">
<script src="${CDN}/stiknex.js" defer></script>

<i class="sx sx-home"></i>
<i class="sx sx-github" style="font-size:32px;color:#134E5E"></i>`} />
      <H3>2.2 npm package</H3>
      <Code tabs={[
        { label: 'Install', lang: 'bash', code: 'npm i stiknex-icon' },
        { label: 'main.js', lang: 'js', code: `import "stiknex-icon"; // auto-loads the icons used on the page and caches them locally` },
        { label: 'index.css', lang: 'css', code: `@import "stiknex-icon";` },
        { label: 'Use', lang: 'jsx', code: `<i className="sx sx-home sx-lg"></i>` },
      ]} />
      <H3>2.3 Vite plugin: zero runtime, fully offline</H3>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import stiknexIcons from "stiknex-icon/vite";\n\nexport default { plugins: [stiknexIcons()] };` },
        { label: 'index.css', lang: 'css', code: `@import "stiknex-icon";` },
      ]} />
      <P>At build time the plugin finds every <C>sx-*</C> class in your source and inlines only those icons into your CSS. The result is cached in <C>node_modules</C>, so later builds work offline.</P>
      <H3>2.4 CLI: copy icons into your project</H3>
      <Code lang="bash" code={`npx sx-icon search "arrow left" --set line
npx sx-icon add line:home stroke:heart brand:github --out src/icons --format tsx`} />
      <Callout>Every method in detail, with framework steps, is on the <Link to="/icon/install" className="underline">Installation</Link> page.</Callout>

      <H2>3. How icon names are built</H2>
      <Table head={['Form', 'Example', 'Where you use it']} rows={[
        ['sx sx-<name>', 'sx sx-home', 'CSS class. The server picks the best set for that name.'],
        ['sx sx-<set>-<name>', 'sx sx-line-home', 'CSS class, long form. Use it when two sets share a name.'],
        ['<set>:<name>', 'line:home', 'Icon id for the web component, image URLs, the API, the CLI and the React component.'],
      ]} />
      <P>The element needs both classes: the base class <C>sx</C> and the icon class. The drawer on every icon page shows the exact class, id and code to copy. See <Link to="/icon/collections" className="underline">Collections</Link> for the sets.</P>

      <H2>4. Size, colour and modifiers</H2>
      <Code lang="html" code={`<i class="sx sx-heart" style="font-size:32px;color:#e11d48"></i>
<i class="sx sx-heart sx-lg"></i>
<i class="sx sx-refresh sx-spin"></i>
<i class="sx sx-arrow-right sx-rotate-90 sx-flip-h"></i>
<i class="sx sx-bell sx-anim-shake"></i>`} />
      <Table head={['Class', 'Effect']} rows={[
        ['sx-sm / sx-lg / sx-xl / sx-2x / sx-3x', 'Preset sizes (relative to the surrounding text).'],
        ['sx-flip-h / sx-flip-v', 'Mirror horizontally / vertically.'],
        ['sx-rotate-90 / -180 / -270', 'Rotate.'],
        ['sx-spin', 'Rotate forever (loaders).'],
        ['sx-anim-beat, bounce, fade, float, pulse, shake, spin, swing, tada, wiggle', 'Ready-made CSS animations. Example: sx-anim-beat.'],
      ]} />
      <P>See <Link to="/icon/animation" className="underline">Animations</Link> for more.</P>

      <H2>5. Other ways to use an icon</H2>
      <H3>Image URLs (SVG and PNG)</H3>
      <Code lang="html" code={`<img src="${CDN}/svg/line/home.svg?size=32&color=%23134E5E" alt="home">
<img src="${CDN}/png/brand/github.png?size=256" alt="github">`} />
      <Table head={['Parameter', 'Meaning']} rows={[['size', '8 – 2048'], ['color', 'Any CSS colour (URL-encoded, # becomes %23)'], ['stroke', 'Stroke width for outline icons'], ['bg', 'PNG background colour']]} />
      <H3>Web component</H3>
      <Code lang="html" code={`<sx-icon name="line:heart" size="32" color="crimson"></sx-icon>`} />
      <H3>Zero-JavaScript: only the icons you need as one tiny CSS file</H3>
      <Code lang="html" code={`<link rel="stylesheet" href="${CDN}/css/bundle.css?icons=home,heart,github">`} />

      <H2>6. JavaScript API</H2>
      <Code lang="js" code={`import Stiknex from "stiknex-icon";

const svg = await Stiknex.getSvg("line:home", { size: 48, color: "#e11d48" });
document.body.insertAdjacentHTML("beforeend", svg);

const { items } = await Stiknex.search("arrow", { set: "line", limit: 10 });
console.log(items.map((i) => i.id));`} />
      <Table head={['Function', 'Returns']} rows={[
        ['getSvg(id, opts)', 'Promise of the SVG text, resized or recoloured with opts (size, color, strokeWidth).'],
        ['fetchSvg(id)', 'Promise of the raw SVG text (cached in memory and localStorage).'],
        ['search(query, opts)', 'Promise of { items, total }. opts: set, limit.'],
        ['sets()', 'Promise of the list of icon sets with their licences.'],
        ['svgUrl(id, opts) / pngUrl(id, opts)', 'Image URL strings for an icon.'],
        ['cssUrl(ids)', 'URL of a bundle.css that contains only those icons.'],
        ['scan(node?)', 'Look for new sx elements (use after adding icons to a page yourself).'],
        ['configure({ cdn, sets })', 'Use another CDN host or change the set order.'],
        ['peek(id)', 'The SVG if it is already loaded, otherwise an empty string.'],
      ]} />

      <H2>7. Recipes</H2>
      <H3>Button with an icon</H3>
      <Code lang="html" code={`<button class="btn"><i class="sx sx-download"></i> Download</button>`} />
      <H3>Animated like button</H3>
      <Code lang="html" code={`<button aria-label="Like"><i class="sx sx-heart sx-anim-beat" style="color:#e11d48"></i></button>`} />
      <H3>With Tailwind or stiknex-classes</H3>
      <Code lang="html" code={`<i class="sx sx-home text-2xl text-indigo-600 hover:text-indigo-500"></i>`} />
      <H3>Add an icon inside JavaScript</H3>
      <Code lang="js" code={`const i = document.createElement("i");
i.className = "sx sx-check";
document.body.appendChild(i); // detected automatically; call Stiknex.scan() if you use a shadow root`} />

      <H2>8. Licences and credits (important)</H2>
      <UL>
        <li>Icons come from open-source collections. Each icon page shows its author and licence.</li>
        <li><b>MIT / Apache-2.0 / ISC / CC0:</b> free for personal and commercial use.</li>
        <li><b>CC BY:</b> free for commercial use but you must credit the author. A NOTICE file is available on the <Link to="/icon/licenses" className="underline">Licences</Link> page.</li>
        <li>Brand logos are trademarks of their owners; use them only to refer to that brand.</li>
        <li>Stiknex does not sell or claim ownership of third-party icons. Owners can request removal at the contact address on the <Link to="/icon/legal" className="underline">legal page</Link> and it is processed within 24 hours.</li>
      </UL>

      <H2>9. Troubleshooting</H2>
      <UL>
        <li><b>Icon not visible.</b> Check that both <C>stiknex.css</C> and <C>stiknex.js</C> are loaded and the element has both classes: <C>sx</C> and <C>{'sx-<name>'}</C>.</li>
        <li><b>Wrong icon picked.</b> Use the long form <C>{'sx-<set>-<name>'}</C> (see the drawer on the icon page).</li>
        <li><b>Icons added by JavaScript later.</b> They are detected automatically; or call <C>Stiknex.scan()</C>.</li>
        <li><b>Content-Security-Policy.</b> Allow <C>https://stiknex.site</C> in style-src, script-src and img-src, and allow <C>data:</C> images.</li>
      </UL>

      <H2>10. Support</H2>
      <P>Use Help → Feedback inside Stiknex, or the contact on the <Link to="/about" className="underline">About</Link> page.</P>

      <Tiles Link={Link} items={[
        { to: '/icon/install', title: 'Installation', text: 'Every method and framework, step by step.' },
        { to: '/icon/usage', title: 'Using icons', text: 'Classes, size, colour, stroke width and web component.' },
        { to: '/icon/languages', title: 'Any language', text: 'PHP, Java JSP, Python, C#, Ruby, Go, Solidity…' },
        { to: '/icon/icons', title: 'Browse icons', text: 'Search and copy SVG, class, React or CDN code.' },
      ]} />
    </Page>
  );
}

export function Install() {
  return (
    <Page eyebrow="Getting started" title="Installation" lead="Pick your stack in Quick Start below for a 3-step setup, or browse all 6 installation methods.">
      <H2>Quick Start (Pick Your Stack)</H2>
      <Code tabs={[
        { label: 'React (Vite)', lang: 'js', code: `// 1. Terminal:  npm i stiknex-icon\n// 2. vite.config.js\nimport { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport stiknexIcons from 'stiknex-icon/vite';\nexport default defineConfig({ plugins: [react(), stiknexIcons()] });\n\n// 3. src/index.css -> @import "stiknex-icon";\n// 4. Component  -> <i className="sx sx-home sx-2x" />` },
        { label: 'HTML (CDN)', lang: 'html', code: `<!-- Add to <head> — no npm needed -->\n<link rel="stylesheet" href="${CDN}/stiknex.css">\n<script src="${CDN}/stiknex.js" defer></script>\n\n<i class="sx sx-home sx-2x"></i>` },
        { label: 'Next.js', lang: 'jsx', code: `// 1. npm i stiknex-icon\n// 2. app/sx-icon-loader.jsx\n'use client';\nimport 'stiknex-icon';\nexport default function SxIconLoader() { return null; }\n\n// 3. app/layout.jsx: import 'stiknex-icon/stiknex.css'; and render <SxIconLoader />` },
        { label: 'Vue (Vite)', lang: 'js', code: `// 1. npm i stiknex-icon\n// 2. src/main.js\nimport 'stiknex-icon';\nimport 'stiknex-icon/stiknex.css';\n// 3. Template -> <i class="sx sx-home sx-2x"></i>` },
      ]} />
      <Callout kind="warn" title="Seeing a blank box?">
        <C>{'@import "stiknex-icon"'}</C> alone only loads base layout CSS — icons will be empty unless you either add <C>{"import 'stiknex-icon';"}</C> in <C>main.jsx</C> (Method C) <b>or</b> add <C>stiknexIcons()</C> in <C>vite.config.js</C> (Method D). In React JSX, always use <C>className="sx sx-home"</C> instead of <C>class="..."</C>.
      </Callout>
      <Callout title="React: <i className> vs <Icon />">
        <b>Recommended:</b> Use <C>{'<i className="sx sx-home" />'}</C> with the Vite plugin (zero runtime). If you prefer a standalone component without editing CSS, use <C>{'<Icon name="line:home" />'}</C> from <C>stiknex-icon/react</C> — it works on its own without <C>@import "stiknex-icon"</C> and gives TypeScript autocomplete in VS Code.
      </Callout>

      <H2>1. Before you start</H2>
      <Table head={['Method', 'You need']} rows={[
        ['CDN', 'Nothing to install. Any HTML page and an internet connection on the first visit.'],
        ['npm / Vite plugin', 'Node.js 18 or newer and npm / pnpm / yarn / bun. The plugin needs a Vite-based project.'],
        ['CLI', 'Node.js 18 or newer. Works with any stack.'],
      ]} />
      <Code lang="bash" code={`node -v    # must print v18.0.0 or higher`} />

      <H2>2. Choose a method</H2>
      <Table head={['Method', 'Best for', 'Runtime JS', 'Offline']} rows={[
        ['A · CDN runtime', 'Static sites, WordPress, any server language', 'Yes (small)', 'After the first visit'],
        ['B · CDN bundle.css', 'A fixed set of icons and no JavaScript', 'No', 'Browser cache only'],
        ['C · npm runtime', 'Apps without Vite, quick start', 'Yes', 'After the first visit'],
        ['D · Vite plugin', 'Vite apps (recommended): icons inlined into CSS', 'No', 'Yes'],
        ['E · CLI add', 'Icons as .svg / .jsx / .tsx files you own', 'No', 'Yes'],
        ['F · Image URLs', 'Emails, PDFs, markdown, mobile apps', 'No', 'No'],
      ]} />

      <H2>3. Method A: CDN runtime</H2>
      <OL>
        <li>Open your layout file and find <C>{'<head>'}</C>.</li>
        <li>Paste the stylesheet and the script (with <C>defer</C>).</li>
        <li>Add an element with both classes: <C>sx</C> and <C>{'sx-<name>'}</C>.</li>
        <li>Open the page. The runtime finds every icon, loads it once and saves it in the browser. Icons added later by JavaScript are detected too.</li>
      </OL>
      <Code lang="html" code={`<!doctype html>
<html>
<head>
  <link rel="stylesheet" href="${CDN}/stiknex.css">
  <script src="${CDN}/stiknex.js" defer></script>
</head>
<body>
  <button><i class="sx sx-download"></i> Download</button>
</body>
</html>`} />
      <UL>
        <li>Running your own copy of the API? Point the script at it: <C>{'<script src="/stiknex.js" data-cdn="https://your-host/icon-api" defer></script>'}</C>.</li>
        <li>Want to start scanning yourself? Add <C>data-auto="false"</C> to the script tag and call <C>Stiknex.scan()</C> when ready.</li>
      </UL>

      <H2>4. Method B: CDN bundle.css (no JavaScript)</H2>
      <P>Load one tiny stylesheet that contains only the icons you list:</P>
      <Code lang="html" code={`<link rel="stylesheet" href="${CDN}/css/bundle.css?icons=home,heart,github">
<i class="sx sx-home"></i>
<i class="sx sx-heart"></i>
<i class="sx sx-github"></i>`} />
      <P>To pick a set for an icon, write it as <C>set:name</C> (for example <C>line:home,stroke:heart,brand:github</C>) and use just the icon name in the class (<C>sx-home</C>).</P>

      <H2>5. Method C: npm runtime</H2>
      <OL>
        <li>Install the package.</li>
        <li>Add <C>{'@import "stiknex-icon";'}</C> to your main CSS file (the base <C>.sx</C> styles).</li>
        <li>Add <C>{'import "stiknex-icon";'}</C> to your main JavaScript file (the runtime that loads the icons).</li>
        <li>Use the classes in any component.</li>
      </OL>
      <Code tabs={[
        { label: 'npm', lang: 'bash', code: 'npm i stiknex-icon' },
        { label: 'pnpm', lang: 'bash', code: 'pnpm add stiknex-icon' },
        { label: 'yarn', lang: 'bash', code: 'yarn add stiknex-icon' },
        { label: 'bun', lang: 'bash', code: 'bun add stiknex-icon' },
      ]} />
      <Code tabs={[
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-icon";` },
        { label: 'src/main.jsx', lang: 'jsx', code: `import 'stiknex-icon';\nimport './index.css';` },
        { label: 'Component', lang: 'jsx', code: `export default () => <i className="sx sx-home sx-lg" />;` },
      ]} />
      <Callout>Your bundler does not understand <C>{'@import "stiknex-icon"'}</C>? Import the file directly: <C>{"import 'stiknex-icon/stiknex.css';"}</C>.</Callout>

      <H2>6. Method D: Vite plugin (zero runtime)</H2>
      <OL>
        <li>Install the package (Method C, step 1).</li>
        <li>Add the plugin to <C>vite.config.js</C>.</li>
        <li>Put <C>{'@import "stiknex-icon";'}</C> in your main CSS file and make sure your app imports it.</li>
        <li>Use <C>sx-*</C> classes in your components. You do not need <C>{'import "stiknex-icon"'}</C> any more.</li>
        <li>Run <C>npm run build</C>. The plugin scans your source and puts only the icons you used into the CSS.</li>
      </OL>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport stiknexIcons from 'stiknex-icon/vite';\n\nexport default defineConfig({\n  plugins: [react(), stiknexIcons()], // keep your existing plugins like react()\n});` },
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-icon";` },
      ]} />
      <Table head={['Option', 'Meaning']} rows={[
        ['include', 'Icon names to always include, for example icons whose class is built at run time: include: ["home", "heart"].'],
        ['dirs', 'Extra folders to scan, relative to the project root.'],
        ['cdn', 'Fetch icons from another host (your own copy of the API).'],
      ]} />
      <P>The first build needs internet to fetch the icons; they are then cached in <C>node_modules</C>, so later builds work offline. Class names built from variables (<C>{'"sx-" + name'}</C>) cannot be found by the scanner: write the full name somewhere or use <C>include</C>.</P>

      <H2>7. Method E: CLI, icons as files</H2>
      <P>Copy the icons you need into your project as SVG files or ready-made React components. No runtime, no network, and the files are yours to edit.</P>
      <OL>
        <li>Find icons with <C>search</C> (the id is shown in the first column).</li>
        <li>Add them with <C>add</C>, choosing <C>--format svg</C>, <C>jsx</C> or <C>tsx</C>.</li>
        <li>Import the file.</li>
      </OL>
      <Code lang="bash" code={`npx sx-icon sets
npx sx-icon search "arrow left" --set line
npx sx-icon add line:home stroke:heart brand:github --out src/icons --format tsx`} />
      <Code lang="tsx" code={`import LineHome from './icons/LineHome';\n\nexport default () => <LineHome className="text-indigo-600" width={24} height={24} />;`} />
      <Table head={['Command / flag', 'Meaning']} rows={[
        ['add <id…>', 'Download icons. File names: line-home.svg, or LineHome.tsx for components.'],
        ['--out <dir>', 'Folder to write into (default icons).'],
        ['--format svg|jsx|tsx', 'File type (default svg).'],
        ['search "<text>" [--set line] [--limit 20]', 'Find icons and print their class names.'],
        ['sets', 'List all icon sets with licences.'],
        ['--cdn <url>', 'Use another host (or set STIKNEX_CDN).'],
      ]} />

      <H2>8. Method F: image URLs</H2>
      <Code lang="html" code={`<img src="${CDN}/svg/line/home.svg?size=32&color=%23134E5E" alt="home">
<img src="${CDN}/png/brand/github.png?size=256" alt="github">`} />
      <P>Use PNG for e-mails and places that do not render SVG. Parameters: <C>size</C> (8 to 2048), <C>color</C>, <C>stroke</C>, and <C>bg</C> (PNG only).</P>

      <H2>9. Framework walkthroughs</H2>
      <H3>React (Vite)</H3>
      <Code tabs={[
        { label: 'Create', lang: 'bash', code: `npm create vite@latest my-app -- --template react\ncd my-app\nnpm i\nnpm i stiknex-icon` },
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport sxIcon from 'stiknex-icon/vite';\n\nexport default defineConfig({ plugins: [react(), sxIcon()] });` },
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-icon";` },
        { label: 'src/App.jsx', lang: 'jsx', code: `export default function App() {\n  return <button><i className="sx sx-home" /> Home</button>;\n}` },
        { label: 'React component', lang: 'jsx', code: `import { Icon } from 'stiknex-icon/react';\n\n<Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.5} />` },
      ]} />
      <H3>Next.js (App Router)</H3>
      <Code tabs={[
        { label: 'Install', lang: 'bash', code: 'npm i stiknex-icon' },
        { label: 'app/sx-icon-loader.jsx', lang: 'jsx', code: `'use client';\nimport 'stiknex-icon';\n\nexport default function SxIconLoader() {\n  return null;\n}` },
        { label: 'app/layout.jsx', lang: 'jsx', code: `import 'stiknex-icon/stiknex.css';\nimport SxIconLoader from './sx-icon-loader';\n\nexport default function RootLayout({ children }) {\n  return (\n    <html lang="en">\n      <body><SxIconLoader />{children}</body>\n    </html>\n  );\n}` },
      ]} />
      <H3>Next.js (Pages Router)</H3>
      <Code lang="jsx" code={`// pages/_app.js
import 'stiknex-icon/stiknex.css';
import 'stiknex-icon';

export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />;
}`} />
      <H3>Vue 3 (Vite)</H3>
      <Code tabs={[
        { label: 'src/main.js', lang: 'js', code: `import { createApp } from 'vue';\nimport App from './App.vue';\nimport 'stiknex-icon';\nimport 'stiknex-icon/stiknex.css';\n\ncreateApp(App).mount('#app');` },
        { label: 'App.vue', lang: 'html', code: `<template><i class="sx sx-github sx-2x"></i></template>` },
      ]} />
      <H3>Nuxt 3</H3>
      <Code tabs={[
        { label: 'nuxt.config.ts', lang: 'ts', code: `export default defineNuxtConfig({\n  css: ['stiknex-icon/stiknex.css'],\n});` },
        { label: 'plugins/sx-icon.client.js', lang: 'js', code: `import 'stiknex-icon';\n\nexport default defineNuxtPlugin(() => {});` },
      ]} />
      <H3>Angular</H3>
      <Code tabs={[
        { label: 'Install', lang: 'bash', code: 'npm i stiknex-icon' },
        { label: 'angular.json', lang: 'json', code: `"styles": ["node_modules/stiknex-icon/stiknex.css", "src/styles.css"]` },
        { label: 'src/main.ts', lang: 'ts', code: `import 'stiknex-icon';` },
        { label: 'Template', lang: 'html', code: `<i class="sx sx-home"></i>` },
      ]} />
      <H3>SvelteKit</H3>
      <Code lang="html" code={`<!-- src/routes/+layout.svelte -->
<script>
  import 'stiknex-icon';
  import 'stiknex-icon/stiknex.css';
</script>

<slot />`} />
      <H3>Astro</H3>
      <Code lang="html" code={`---
// src/layouts/Layout.astro
import 'stiknex-icon/stiknex.css';
---
<slot />
<script>
  import 'stiknex-icon';
</script>`} />
      <H3>Tailwind CSS v4</H3>
      <Code tabs={[
        { label: 'index.css', lang: 'css', code: `@import "tailwindcss";\n@import "stiknex-icon";` },
        { label: 'HTML', lang: 'html', code: `<i class="sx sx-home text-2xl text-indigo-600"></i>` },
      ]} />
      <H3>Laravel, WordPress and other server-rendered sites</H3>
      <P>Add the two CDN lines once to the layout (Method A) and use the classes in your templates. Copy-ready snippets for each language are on the <Link to="/icon/languages" className="underline">Any language</Link> page.</P>

      <H2>10. Check that it works</H2>
      <OL>
        <li>Add <C>{'<i class="sx sx-home sx-2x"></i>'}</C> (HTML) or <C>{'<i className="sx sx-home sx-2x" />'}</C> (React) to a page.</li>
        <li><b>CDN users:</b> Open DevTools → Network and verify <C>stiknex.css</C> and <C>stiknex.js</C> return <C>200</C>.</li>
        <li><b>npm runtime users:</b> Open DevTools → Network and look for <C>/icon-api/svg/_/home.svg</C> (<C>200</C>).</li>
        <li><b>Vite plugin users:</b> There is no <C>stiknex.js</C> network request (it is bundled!). Right-click → Inspect and verify <C>.sx-home</C> has <C>--sx: url(...)</C> in Styles.</li>
        <li><b>VS Code autocomplete:</b> Install the <i>HTML CSS Support</i> extension for CSS class suggestions, or use <C>{'<Icon name="..." />'}</C> from <C>stiknex-icon/react</C> for built-in TypeScript icon suggestions.</li>
      </OL>

      <H2>11. Update and uninstall</H2>
      <Code lang="bash" code={`npm i stiknex-icon@latest     # update
npm rm stiknex-icon           # remove, then delete the plugin line, import "stiknex-icon" and the @import line`} />
      <P>With the CDN there is nothing to update. Files created with the CLI (Method E) stay in your project until you delete them.</P>

      <H2>12. Security policy (CSP)</H2>
      <P>If your site sends a Content-Security-Policy header, the CDN methods need <C>https://stiknex.site</C> in <C>style-src</C>, <C>script-src</C> and <C>img-src</C>, plus <C>data:</C> in <C>img-src</C>. The Vite plugin and the CLI (D, E) need no CSP changes.</P>

      <H2>13. Troubleshooting</H2>
      <Table head={['Problem', 'Fix']} rows={[
        ['Icon not visible', 'The element needs both classes: sx and sx-<name>. Check that stiknex.css and stiknex.js are loaded.'],
        ['Wrong icon appears', 'Use the long form sx-<set>-<name>, shown in the drawer on the icon page.'],
        ['Icon missing only in production (Vite)', 'The plugin cannot see class names built in code. Write the full name in source or use the include option.'],
        ['Icon added by JavaScript is empty', 'It is detected automatically. If it is inside a shadow root, call Stiknex.scan(root).'],
        ['Next.js: icons do not appear', 'Import stiknex-icon inside a client component (use client) and import stiknex.css in the layout, as shown above.'],
        ['Blocked by CSP', 'Allow https://stiknex.site and data: images (see section 12).'],
        ['Build fails offline (Vite plugin)', 'The first build needs internet. After that, icons come from the cache in node_modules.'],
      ]} />
    </Page>
  );
}


export function Usage() {
  return (
    <Page eyebrow="Getting started" title="Using icons" lead="An icon is an element with the sx class and a name. It follows font-size and text colour, so it behaves like text.">
      <H2>Basic usage</H2>
      <Code lang="html" code={`<i class="sx sx-home"></i>\n<i class="sx sx-github"></i>        <!-- brand -->\n<i class="sx sx-react"></i>         <!-- multicolour logo keeps its colours -->`} />
      <H2>Size and colour</H2>
      <Code lang="html" code={`<i class="sx sx-heart" style="font-size:32px;color:#e11d48"></i>\n<i class="sx sx-heart sx-lg"></i>`} />
      <Table head={['Class', 'Effect']} rows={[
        ['sx-xs / sm / lg / xl / 2x', 'Preset sizes'], ['sx-spin', 'Rotate forever'], ['sx-fw', 'Fixed width'],
      ]} />
      <H2>Web component</H2>
      <Code lang="html" code={`<sx-icon name="stroke:heart" size="32" color="crimson" stroke-width="1.5"></sx-icon>`} />
      <H2>Image URLs</H2>
      <Code lang="html" code={`<img src="${CDN}/svg/line/home.svg?size=48&color=%23134E5E&stroke=1.5">\n<img src="${CDN}/png/brand/github.png?size=512&bg=%23ffffff">`} />
      <Table head={['Parameter', 'Meaning']} rows={[['size', '8 – 2048'], ['color', 'Any CSS colour (url-encoded)'], ['stroke', 'Stroke width for outline icons'], ['bg', 'PNG background']]} />
    </Page>
  );
}

export function Animation() {
  return (
    <Page eyebrow="Getting started" title="Animations" lead="Add an sx-anim class to any icon. Pure CSS — no extra JavaScript.">
      <Code lang="html" code={`<i class="sx sx-bell sx-anim-ring"></i>\n<i class="sx sx-heart sx-anim-beat"></i>\n<i class="sx sx-refresh sx-spin"></i>`} />
      <P>Animated Lottie icons are available in the explorer; copy their JSON or use the player snippet shown in the icon drawer.</P>
    </Page>
  );
}

export function Frameworks() {
  return (
    <Page eyebrow="Guides" title="Frameworks" lead="Every framework uses the same class. Pick yours for the exact wiring.">
      <H2>React / Next.js</H2>
      <Code tabs={[
        { label: 'Class', lang: 'jsx', code: `// app/globals.css  ->  @import "stiknex-icon";\nexport default () => <i className="sx sx-home" />;` },
        { label: 'Component', lang: 'jsx', code: `import { Icon } from 'stiknex-icon/react';\n<Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.5} />` },
      ]} />
      <H2>Vue / Nuxt</H2>
      <Code lang="vue" code={`<template><i class="sx sx-home" /></template>\n<!-- main.css -> @import "stiknex-icon"; -->`} />
      <H2>Angular</H2>
      <Code tabs={[
        { label: 'styles.css', lang: 'css', code: `@import "stiknex-icon/stiknex.css";` },
        { label: 'component', lang: 'html', code: `<i class="sx sx-home"></i>` },
      ]} />
      <H2>Svelte / SvelteKit / Astro</H2>
      <Code lang="html" code={`<i class="sx sx-home"></i>`} />
      <H2>Tailwind CSS</H2>
      <P>Use them together: Tailwind utilities style the icon, <C>stiknex-icon</C> draws it.</P>
      <Code lang="html" code={`<i class="sx sx-heart text-2xl text-rose-600 hover:text-rose-500"></i>`} />
    </Page>
  );
}

export function Languages() {
  const html = `<link rel="stylesheet" href="${CDN}/stiknex.css">\n<script src="${CDN}/stiknex.js" defer></script>`;
  return (
    <Page eyebrow="Guides" title="Any language" lead="Icons are CSS classes, so any language that can output HTML can use them. Add the two CDN lines to your layout once.">
      <Code lang="html" code={html} />
      {[
        ['PHP / Laravel / WordPress', 'php', `<?php /* layout.php */ ?>\n${html}\n<button><i class="sx sx-home"></i> Home</button>`],
        ['Java — JSP / Thymeleaf', 'jsp', `<%-- header.jsp --%>\n${html}\n<i class="sx sx-home"></i>`],
        ['Python — Django / Flask / FastAPI', 'html', `{# base.html #}\n${html}\n<i class="sx sx-home"></i>`],
        ['C# — ASP.NET Razor / Blazor', 'razor', `@* _Layout.cshtml *@\n${html}\n<i class="sx sx-home"></i>`],
        ['Ruby on Rails', 'erb', `<%# application.html.erb %>\n${html}\n<%= content_tag :i, '', class: 'sx sx-home' %>`],
        ['Go templates', 'html', `{{/* layout.html */}}\n${html}\n<i class="sx sx-home"></i>`],
        ['Node / Express (EJS, Pug)', 'html', `<%- include('head') %>\n<i class="sx sx-home"></i>`],
        ['Solidity — on-chain SVG / dApp front-end', 'solidity', `// dApp front-end is plain HTML + ethers.js — use the CDN lines above.\n// For on-chain SVG, fetch the SVG once and store the string:\n//   ${CDN}/svg/line/home.svg\nstring constant ICON = '<svg xmlns="http://www.w3.org/2000/svg" ...>...</svg>';`],
      ].map(([t, lang, code]) => (<div key={t}><H2>{t}</H2><Code lang={lang} code={code} /></div>))}
      <Callout title="Full guide">Download the per-language DOCX guide from the package: <C>node_modules/stiknex-icon/Stiknex-Icons-Guide.docx</C>.</Callout>
    </Page>
  );
}

export function SizingColors() {
  return (
    <Page eyebrow="Usage & Customization" title="Sizing & colours" lead="Every monochrome icon inherits font-size and color from its parent, just like text.">
      <Code lang="html" code={`<!-- Built-in size classes -->\n<i class="sx sx-home sx-sm"></i>\n<i class="sx sx-home sx-lg"></i>\n<i class="sx sx-home sx-2x"></i>\n\n<!-- Custom size & colour via CSS or Tailwind -->\n<i class="sx sx-heart text-2xl text-rose-500"></i>\n<i class="sx sx-star" style="font-size: 32px; color: #134E5E"></i>`} />
      <Table head={['Class', 'Size']} rows={[['sx-xs', '0.75em'], ['sx-sm', '0.875em'], ['sx-md', '1em (default)'], ['sx-lg', '1.25em'], ['sx-xl', '1.5em'], ['sx-2x', '2em'], ['sx-3x', '3em']]} />
      <Callout title="Multicolour & brand logos">Brand and colour sets (like <C>sx-github</C> or <C>sx-react</C>) keep their original palette automatically.</Callout>
    </Page>
  );
}

export function StrokeTransforms() {
  return (
    <Page eyebrow="Usage & Customization" title="Stroke & transforms" lead="Adjust stroke weight, rotation, flips and hover transitions using CSS or the <Icon> component.">
      <Code lang="jsx" code={`// React component with custom strokeWidth\nimport { Icon } from 'stiknex-icon/react';\n\n<Icon name="line:home" size={28} strokeWidth={1.5} color="#134E5E" />`} />
      <Code lang="html" code={`<!-- Rotate, flip or animate with CSS / Tailwind -->\n<i class="sx sx-arrow-right rotate-90 transition-transform hover:translate-x-1"></i>\n<i class="sx sx-refresh sx-anim-spin"></i>`} />
    </Page>
  );
}

export function ReactJsxGuide() {
  return (
    <Page eyebrow="Usage & Customization" title="React & JSX" lead="Use lightweight <i> tags with className, or the <Icon /> React component from stiknex-icon/react.">
      <H2>1. With &lt;i&gt; tag in JSX</H2>
      <Code lang="jsx" code={`// In index.css -> @import "stiknex-icon";\nexport function SaveButton() {\n  return (\n    <button className="inline-flex items-center gap-2">\n      <i className="sx sx-check text-emerald-500" aria-hidden="true" />\n      <span>Save changes</span>\n    </button>\n  );\n}`} />
      <H2>2. With &lt;Icon /&gt; component</H2>
      <Code lang="jsx" code={`import { Icon } from 'stiknex-icon/react';\n\n<Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.75} />`} />
    </Page>
  );
}

export function FormatsGuide() {
  return (
    <Page eyebrow="Usage & Customization" title="SVG, PNG & Lottie" lead="Serve icons as CSS bundles, direct SVG/PNG URLs, or Lottie JSON animations.">
      <Code lang="html" code={`<!-- Zero-JS CSS bundle for specific icons -->\n<link rel="stylesheet" href="${CDN}/css/bundle.css?icons=line:home,brand:github">\n\n<!-- Direct SVG or PNG image -->\n<img src="${CDN}/svg/line/home.svg" alt="Home" width="24" height="24">\n<img src="${CDN}/png/line/home.png?size=128&color=%23134E5E" alt="Home" width="64" height="64">`} />
      <Code lang="js" code={`// Lottie animation JSON\nconst res = await fetch('${CDN}/api/lottie/animated-icons/heart');\nconst animationData = await res.json();`} />
    </Page>
  );
}

export function ApiRef() {
  return (
    <Page eyebrow="Reference" title="REST API & CLI">
      <H2>REST API</H2>
      <Code lang="http" code={`GET ${CDN}/api/search?q=arrow&set=line&page=1&limit=60\nGET ${CDN}/api/icon/line/home\nGET ${CDN}/api/sets\nGET ${CDN}/api/stats`} />
      <H2>CLI</H2>
      <Code lang="bash" code={`npx sx-icon add line:home brand:github --out src/icons --format tsx\nnpx sx-icon search "arrow left" --set line\nnpx sx-icon sets`} />
      <H2>JavaScript</H2>
      <Code lang="js" code={`import Stiknex from 'stiknex-icon';\nStiknex.configure({ cdn: '${CDN}' });\nconst svg = await Stiknex.getSvg('line:home', { size: 24 });\nconst { items } = await Stiknex.search('arrow left', { set: 'line' });`} />
    </Page>
  );
}
