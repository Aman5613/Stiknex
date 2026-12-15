import { useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom';
import DocsShell from '../DevDocs/DocsShell.jsx';
import { Page, H2, H3, P, C, UL, Code, Callout, Table, Tiles } from '../DevDocs/ui.jsx';
import { UTILITY_GROUPS, UTILITIES } from './spec.js';
import { fuzzyMatchScore } from '../../utils/smartSearch.js';

const REF_CONTEXT = {
  center: ['items-center', 'justify-center', 'text-center', 'mx-auto'],
  round: ['rounded'],
  circle: ['rounded-full'],
  hide: ['hidden', 'invisible', 'opacity-0'],
  space: ['p-', 'm-', 'gap-'],
};

// The real engine runs in the docs page (lazy chunk), so every example and table below is generated, not hand-written.
let enginePromise = null;
const loadEngine = () => (enginePromise ||= import('../../../packages/sx-classes/engine.mjs'));
function useEngine() { const [E, setE] = useState(null); useEffect(() => { let on = true; loadEngine().then((m) => on && setE(m)); return () => { on = false; }; }, []); return E; }

const CDN = (typeof window !== 'undefined' ? window.location.origin : 'https://stiknex.site') + '/class-api';

const NAV = [
  { title: 'Getting started', items: [
    { to: '', label: 'Introduction' },
    { to: 'install', label: 'Installation', keywords: 'npm cdn vite postcss' },
    { to: 'playground', label: 'Playground', keywords: 'try live editor search' },
    { to: 'frameworks', label: 'Frameworks', keywords: 'react vue next svelte angular' },
    { to: 'languages', label: 'Any language', keywords: 'php java python c# ruby go' },
  ] },
  { title: 'Core concepts', items: [
    { to: 'utility-first', label: 'Styling with utility classes', keywords: 'concepts' },
    { to: 'variants', label: 'Hover, focus, and other states', keywords: 'hover focus active disabled group' },
    { to: 'responsive', label: 'Responsive design', keywords: 'sm md lg xl 2xl breakpoint' },
    { to: 'dark-mode', label: 'Dark mode', keywords: 'dark theme' },
    { to: 'colors', label: 'Colors', keywords: 'palette shades teal slate' },
  ] },
  ...UTILITY_GROUPS.map((g) => ({
    title: g.title,
    items: g.items.map((i) => ({ to: `ref/${i.slug}`, label: i.label, keywords: `${g.title} ${i.props.join(' ')}` })),
  })),
  { title: 'Reference', items: [{ to: 'licensing', label: 'Licensing' }] },
];
const STATUS = '';
const OL = ({ children }) => <ol className="list-decimal pl-6 space-y-1.5 text-[15px] leading-7 text-slate-600 dark:text-slate-400">{children}</ol>;

function Intro() {
  const E = useEngine();
  const st = E ? E.stats() : { base: 158172, variants: 82, colors: 247 };
  return (
    <Page eyebrow="stiknex-classes" title="Stiknex CSS Classes" lead="The complete guide to a dependency-free utility-class engine. Plain class names, only the CSS you use, in the browser, in Vite and on the command line. Version 1.0.0.">
      <div className="grid grid-cols-3 gap-3 max-w-xl">
        {[['Base classes', st.base], ['Variants', st.variants], ['Colours', st.colors]].map(([k, v]) => (
          <div key={k} className="rounded-2xl p-4 border border-[#EADFD5] dark:border-[#1E293B] bg-white/60 dark:bg-white/[0.03]">
            <p className="text-2xl font-black text-[#134E5E] dark:text-teal-300">{Number(v).toLocaleString()}</p>
            <p className="text-xs text-slate-500">{k}</p>
          </div>
        ))}
      </div>

      <H2>1. What is stiknex-classes?</H2>
      <P>stiknex-classes turns short class names such as <C>flex</C>, <C>p-4</C> or <C>md:hover:bg-red-500</C> into CSS, on demand. You write the class in your HTML; stiknex-classes produces the CSS for exactly the classes you used, nothing more.</P>
      <UL>
        <li><b>No prefix.</b> Classes are plain names (<C>flex</C>, <C>p-4</C>, <C>w-1/2</C>), not <C>sx-flex</C>.</li>
        <li><b>Big vocabulary.</b> About 158,000 base classes, 82 variants (hover, md, dark, group-hover and more) and 247 colours.</li>
        <li><b>No dependencies.</b> One ES module (<C>engine.mjs</C>) runs in the browser, in Node, in Vite and in tests.</li>
        <li><b>Works offline.</b> The engine runs on your machine; the CDN is optional.</li>
        <li><b>Safe.</b> Unknown or unsafe class names are skipped instead of producing broken CSS.</li>
      </UL>
      <Callout title="Fonts are the one exception">Font classes keep the form <C>{'sx-<family>-<weight>'}</C> and come from the <Link to="/fonts" className="underline">Stiknex Fonts</Link> engine, not from this one.</Callout>

      <H2>2. Quick start (choose one)</H2>
      <H3>2.1 CDN: one script tag</H3>
      <P>The fastest way to try it. The lite script reads the classes on your page and fetches CSS only for those.</P>
      <Code lang="html" code={`<script src="${CDN}/sx-classes.js"></script>

<button class="px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">
  Save
</button>`} />
      <H3>2.2 Full in-browser engine</H3>
      <P>Generates the CSS inside the browser with no network calls after the script has loaded. Larger file, works offline.</P>
      <Code lang="html" code={`<script src="${CDN}/sx-classes.full.js"></script>`} />
      <H3>2.3 Vite plugin (recommended for apps)</H3>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import sx from "stiknex-classes/vite";\n\nexport default { plugins: [sx()] };` },
        { label: 'main.css', lang: 'css', code: `@import "stiknex-classes";` },
      ]} />
      <P>The plugin scans your source files, builds CSS for the classes it finds and supports hot reload in the dev server. Options: <C>include</C> (extra class names to always keep), <C>dirs</C> (extra folders to scan) and <C>preflight</C> (set to false to skip the base reset).</P>
      <H3>2.4 Command line</H3>
      <Code lang="bash" code={`npx sx-classes build ./src -o sx.css        # CSS for every class used in ./src
npx sx-classes info md:hover:bg-teal-500/50  # show the CSS of one class
npx sx-classes search flex                   # find class names
npx sx-classes stats                         # engine size`} />
      <Callout>Step-by-step setup for React, Vue, Svelte, Astro, Nuxt, Laravel, Next.js, Angular and plain HTML is on the <Link to="/classes/install" className="underline">Installation</Link> page.</Callout>

      <H2>3. How class names are built</H2>
      <P>Every class is written as <C>{'[variants:][!]base[/opacity]'}</C>.</P>
      <Table head={['Part', 'Example', 'Meaning']} rows={[
        ['base', 'p-4', 'The utility itself: padding 1rem.'],
        ['variants', 'md:hover:', 'Conditions, applied left to right: on medium screens and up, on hover.'],
        ['!', '!mt-2', 'Important: adds !important to the declaration.'],
        ['/opacity', 'bg-blue-500/50', 'Colour at 50% opacity.'],
        ['[value]', 'w-[13px]', 'Arbitrary value: any safe CSS length, colour or number.'],
        ['negative', '-mt-4', 'A leading minus gives a negative value (margins, inset, translate).'],
      ]} />
      <P><b>What each example produces:</b></P>
      <Table head={['Class', 'CSS']} rows={[
        ['flex', 'display: flex'],
        ['p-4', 'padding: 1rem'],
        ['-mt-4', 'margin-top: -1rem'],
        ['!mt-2', 'margin-top: 0.5rem !important'],
        ['w-[13px]', 'width: 13px'],
        ['bg-blue-500/50', 'background-color: rgb(69 139 254 / 0.5)'],
        ['md:hover:bg-red-500', '@media (min-width: 768px) { …:hover { background-color: #f94144 } }'],
        ['grid-cols-3', 'grid-template-columns: repeat(3, minmax(0, 1fr))'],
        ['text-xl', 'font-size: 1.25rem; line-height: 1.75rem'],
        ['rounded-lg', 'border-radius: 0.75rem'],
      ]} />

      <H2>4. Spacing and sizing</H2>
      <P>Spacing steps are in units of 0.25rem (4px): <C>p-4</C> = 1rem, <C>p-0.5</C> = 0.125rem. Half steps run to 20, whole steps continue far beyond (up to 400).</P>
      <Table head={['Family', 'Examples', 'Notes']} rows={[
        ['padding', 'p-4 px-6 py-2 pt-1 pr-2 pb-3 pl-4 ps-2 pe-2', 'x = left + right, y = top + bottom, s / e = start / end (RTL safe).'],
        ['margin', 'm-4 mx-auto my-2 -mt-1 mb-8', 'Negative with a leading minus; auto supported.'],
        ['gap / space', 'gap-4 gap-x-2 gap-y-6 space-x-4 space-y-2', 'For flex and grid.'],
        ['width / height', 'w-1/2 w-full w-screen h-dvh min-h-screen max-w-xl size-8', 'Fractions (1/2, 2/3, 5/12 …), full, screen, svh / lvh / dvh, min, max.'],
        ['inset', 'inset-0 top-4 right-0 -left-2 inset-x-0', 'Position offsets, fractions and auto.'],
      ]} />

      <H2>5. Colours</H2>
      <P>247 colours: 22 palettes with 11 shades each (50, 100 … 900, 950), plus black, white, transparent, current and inherit. Shades are generated in OKLCH and converted to sRGB hex, so they look the same in every browser.</P>
      <Table head={['Class', 'What it does']} rows={[
        ['bg-teal-500', 'Background colour.'],
        ['text-slate-700', 'Text colour.'],
        ['border-red-300', 'Border colour.'],
        ['ring-indigo-400', 'Focus ring colour.'],
        ['bg-blue-500/50', 'Any colour with opacity from the slash.'],
        ['bg-[#0ea5e9]', 'Any custom hex colour in square brackets.'],
      ]} />
      <P>Palettes: slate, gray, zinc, neutral, stone, red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink and rose.</P>

      <H2>6. Variants</H2>
      <P>Put a variant before the class, separated by a colon. Stack them: <C>md:hover:bg-red-500</C>.</P>
      <Table head={['Group', 'Variants']} rows={[
        ['Pointer & state', 'hover focus focus-within focus-visible active visited target'],
        ['Form state', 'disabled enabled checked indeterminate default required optional valid invalid in-range out-of-range placeholder-shown autofill read-only'],
        ['Structure', 'first last only odd even empty first-child last-child only-child first-of-type last-of-type only-of-type open'],
        ['ARIA', 'aria-checked aria-disabled aria-selected aria-expanded aria-busy'],
        ['Pseudo elements', 'before after placeholder file marker selection first-line first-letter backdrop'],
        ['Group (parent state)', 'group-hover group-focus group-active group-focus-within group-disabled (add class "group" to the parent)'],
        ['Peer (sibling state)', 'peer-hover peer-focus peer-checked peer-disabled peer-invalid peer-placeholder-shown peer-focus-visible (add class "peer" to the sibling)'],
        ['Screen size (min)', 'sm (640px) md (768px) lg (1024px) xl (1280px) 2xl (1536px)'],
        ['Screen size (max)', 'max-sm max-md max-lg max-xl max-2xl'],
        ['Theme & media', 'dark print portrait landscape motion-safe motion-reduce contrast-more pointer-coarse pointer-fine hover-hover'],
        ['Direction', 'ltr rtl'],
      ]} />
      <H3>Dark mode</H3>
      <P><C>dark:</C> follows the system setting automatically. You can also force it: add class <C>dark</C> or attribute <C>data-theme="dark"</C> to a parent (usually <C>{'<html>'}</C>), or class <C>light</C> to force light.</P>
      <Code lang="html" code={`<div class="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">…</div>`} />

      <H2>7. Arbitrary values</H2>
      <P>Need a value that is not in the scale? Put it in square brackets. Values are checked for safety; anything that could break out of the declaration is refused.</P>
      <Code lang="html" code={`<div class="w-[13px] h-[calc(100vh_-_4rem)] p-[2.5rem] bg-[#0ea5e9] top-[10%]"></div>`} />
      <Callout kind="warn" title="Underscores replace spaces">
        Spaces are not allowed inside a class name, so write an underscore where you need a space: <C>grid-cols-[1fr_2fr]</C> becomes <C>grid-template-columns: 1fr 2fr</C>. Inside <C>calc()</C> the + and - operators need spaces, so write them as <C>_+_</C> and <C>_-_</C>: <C>h-[calc(100vh_-_4rem)]</C> gives <C>height: calc(100vh - 4rem)</C>. Without the underscores the CSS is invalid and the browser ignores it.
      </Callout>

      <H2>8. Recipes</H2>
      <H3>Responsive card grid</H3>
      <Code lang="html" code={`<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
  <article class="rounded-xl border border-slate-200 p-4 shadow-md dark:border-slate-700">…</article>
</div>`} />
      <H3>Button with states</H3>
      <Code lang="html" code={`<button class="rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white
  hover:bg-indigo-700 focus-visible:ring-2 disabled:opacity-50">Add</button>`} />
      <H3>Reveal on hover (group)</H3>
      <Code lang="html" code={`<div class="group relative">
  <img src="a.jpg" class="w-full">
  <span class="absolute bottom-2 left-2 opacity-0 group-hover:opacity-100">Caption</span>
</div>`} />
      <H3>Floating label (peer)</H3>
      <Code lang="html" code={`<input class="peer" placeholder=" ">
<label class="peer-focus:text-indigo-600 peer-placeholder-shown:opacity-60">Name</label>`} />

      <H2>9. JavaScript API</H2>
      <Code lang="js" code={`import { generate, generateFromText, parse, resolve, stats } from "stiknex-classes";

generate(["flex", "p-4", "md:hover:bg-red-500"]); // CSS string
generateFromText(htmlOrJsxText);                  // scans text for classes
parse("md:hover:!mt-2");                          // { variants: ["md","hover"], important: true, base: "mt-2" }
resolve("p-4");                                   // "padding:1rem"
stats();                                          // { base, variants, total, colors }`} />
      <Table head={['Function', 'Returns']} rows={[
        ['generate(classes, opts)', 'CSS for exactly these class names. opts: preflight, keyframes, minify, skipped[].'],
        ['generateFromText(text, opts)', 'Scans any text (HTML, JSX, Vue, PHP …) and generates CSS for every valid class found.'],
        ['extractCandidates(text)', 'Set of possible class names found in text.'],
        ['parse(cls)', '{ variants, important, base } or null when invalid.'],
        ['resolve(base)', 'Declarations of a base class, e.g. "padding:1rem".'],
        ['base() / variants() / table()', 'All base class names / variant names / full lookup table.'],
        ['stats()', 'Counts of base classes, variants, colours and total combinations.'],
        ['cssUrl(classes)', 'CDN URL that serves CSS for those classes.'],
      ]} />

      <H2>10. Tips and troubleshooting</H2>
      <UL>
        <li><b>A class does nothing.</b> Check the spelling with <C>npx sx-classes info {'<class>'}</C>. If it prints “not a valid class” the engine does not know it.</li>
        <li><b>Classes built from variables</b> (<C>{'class={"p-" + n}'}</C>) cannot be found by the scanner. Write the full name somewhere, or list it in the plugin option <C>include</C>.</li>
        <li><b>Use <C>!</C> sparingly.</b> It is meant for overriding third-party CSS.</li>
        <li><b>Fonts:</b> <C>{'sx-<family>-<weight>'}</C> classes come from the Stiknex font engine, not from this engine.</li>
        <li><b>Print stylesheet:</b> use the <C>print:</C> variant, e.g. <C>print:hidden</C>.</li>
        <li><b>CSS size:</b> run <C>npx sx-classes build ./src -o sx.css</C> to see how small your final CSS is.</li>
      </UL>

      <H2>11. Licence and support</H2>
      <P>The package is MIT-licensed (see <Link to="/classes/licensing" className="underline">Licensing</Link>). For help or feedback, use Help → Feedback inside Stiknex or the contact on the <Link to="/about" className="underline">About</Link> page.</P>

      <Tiles Link={Link} items={[
        { to: '/classes/install', title: 'Installation', text: 'Every method and framework, step by step.' },
        { to: '/classes/playground', title: 'Playground', text: 'Type classes and see the generated CSS.' },
        { to: '/classes/variants', title: 'Hover, focus & responsive', text: 'md:flex, hover:bg-red-500, dark:text-white.' },
        { to: '/classes/ref/spacing', title: 'Class reference', text: 'Every utility with its CSS.' },
      ]} />
    </Page>
  );
}

function Install() {
  return (
    <Page eyebrow="Getting started" title="Installation" lead="Pick your stack in Quick Start below for a 3-step setup, or browse all 5 installation methods.">
      <H2>Quick Start (Pick Your Stack)</H2>
      <Code tabs={[
        { label: 'React (Vite)', lang: 'js', code: `// 1. Terminal:  npm i stiknex-classes\n// 2. vite.config.js\nimport { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport sxClasses from 'stiknex-classes/vite';\nexport default defineConfig({ plugins: [react(), sxClasses()] });\n\n// 3. src/index.css -> @import "stiknex-classes";\n// 4. Component  -> <div className="p-6 bg-teal-500 text-white rounded-xl">Works</div>` },
        { label: 'HTML (CDN)', lang: 'html', code: `<script src="${CDN}/sx-classes.js"></script>\n\n<div class="p-6 bg-teal-500 text-white rounded-xl">Works</div>` },
        { label: 'Next.js', lang: 'bash', code: `# Terminal:\nnpm i -D stiknex-classes\nnpx sx-classes build . -o app/sx.css\n# Then import './sx.css' in app/layout.jsx` },
        { label: 'Vue (Vite)', lang: 'js', code: `// vite.config.js: plugins: [vue(), sxClasses()]\n// src/style.css:  @import "stiknex-classes";\n// Template:       <div class="flex gap-4 p-6">Works</div>` },
      ]} />

      <H2>1. Before you start</H2>
      <Table head={['Method', 'You need']} rows={[
        ['CDN script', 'Nothing to install. Any HTML page, and an internet connection on the first visit.'],
        ['npm + Vite plugin', 'Node.js 18 or newer, npm / pnpm / yarn / bun and a Vite-based project (Vite, SvelteKit, Astro, Nuxt, Laravel Vite …).'],
        ['Command line', 'Node.js 18 or newer. Works with any bundler, or none.'],
      ]} />
      <Code lang="bash" code={`node -v    # must print v18.0.0 or higher`} />
      <Callout kind="warn" title="Use one utility library per page">stiknex-classes uses plain names such as <C>flex</C> and <C>p-4</C>. If the same page also loads Tailwind or Bootstrap, the two will fight over the same names. Pick one.</Callout>

      <H2>2. Choose a method</H2>
      <Table head={['Method', 'Best for', 'Build step', 'Offline']} rows={[
        ['A · CDN lite script', 'Prototypes, WordPress, static and server-rendered pages', 'None', 'After the first visit (cached in the browser)'],
        ['B · Full engine script', 'Pages that must make no network calls once loaded', 'None', 'Yes, once the script is cached'],
        ['C · Static CSS link', 'A handful of classes and no JavaScript at all', 'None', 'Browser cache only'],
        ['D · npm + Vite plugin', 'Apps built with Vite (recommended)', 'Vite', 'Yes'],
        ['E · Command line build', 'Next.js, Angular, webpack, any other build', 'One command', 'Yes'],
      ]} />

      <H2>3. Method A: CDN lite script</H2>
      <OL>
        <li>Open your layout or HTML file.</li>
        <li>Paste the script tag inside <C>{'<head>'}</C> (so styles are ready before the first paint).</li>
        <li>Use plain class names anywhere in the page.</li>
        <li>Open the page. The runtime reads every class, asks the Stiknex Classes API for CSS for those classes only, and keeps the answer in the browser (localStorage). Next visit it is styled instantly, even offline.</li>
      </OL>
      <Code lang="html" code={`<!doctype html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script src="${CDN}/sx-classes.js"></script>
</head>
<body>
  <div class="flex items-center gap-4 p-6 rounded-xl bg-teal-500 text-white">
    <h1 class="text-2xl font-bold">Hello</h1>
  </div>
</body>
</html>`} />
      <UL>
        <li>Classes added later by JavaScript are picked up automatically.</li>
        <li>Only classes that exist on your page are requested, so the CSS stays small.</li>
        <li>Running your own copy of the API? Point the script at it with <C>data-api</C>: <C>{'<script src="/sx-classes.js" data-api="https://your-host/class-api"></script>'}</C>.</li>
      </UL>

      <H2>4. Method B: full in-browser engine</H2>
      <P>The whole engine (about 31 KB) runs in the browser, so no network request is made after the script has loaded.</P>
      <Code lang="html" code={`<script src="${CDN}/sx-classes.full.js"></script>`} />
      <P>To serve it from your own domain, install the package and copy the file:</P>
      <Code lang="bash" code={`npm i stiknex-classes
cp node_modules/stiknex-classes/sx-classes.full.js public/vendor/sx-classes.full.js
# then:  <script src="/vendor/sx-classes.full.js"></script>`} />

      <H2>5. Method C: static CSS link (no JavaScript)</H2>
      <P>Ask the API for exactly the classes you need and link the result like any stylesheet:</P>
      <Code lang="html" code={`<link rel="stylesheet" href="${CDN}/css?c=flex,items-center,gap-4,p-6,rounded-xl,bg-teal-500,md:hover:bg-red-500">`} />
      <Callout>Keep the list short (the URL limit is about 6,000 characters) and URL-encode special characters such as <C>[</C>, <C>]</C> and <C>#</C>; the <C>cssUrl()</C> helper in the package does this for you. For bigger sites use Method D or E, which write a normal CSS file.</Callout>

      <H2>6. Method D: npm + Vite plugin</H2>
      <OL>
        <li>Install the package.</li>
        <li>Add the plugin to <C>vite.config.js</C>.</li>
        <li>Put <C>{'@import "stiknex-classes";'}</C> in your main CSS file. The plugin replaces this line with the CSS for the classes it finds.</li>
        <li>Make sure that CSS file is imported by your app entry (for example <C>{"import './index.css'"}</C> in <C>main.jsx</C>).</li>
        <li>Write classes in your components and run <C>npm run dev</C>. New classes appear without a restart (hot reload).</li>
        <li>Run <C>npm run build</C> for production. Only the classes you used are in the final CSS.</li>
      </OL>
      <Code tabs={[
        { label: 'npm', lang: 'bash', code: 'npm i stiknex-classes' },
        { label: 'pnpm', lang: 'bash', code: 'pnpm add stiknex-classes' },
        { label: 'yarn', lang: 'bash', code: 'yarn add stiknex-classes' },
        { label: 'bun', lang: 'bash', code: 'bun add stiknex-classes' },
      ]} />
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport sx from 'stiknex-classes/vite';\n\nexport default defineConfig({\n  plugins: [react(), sx()], // keep your existing plugins like react()\n});` },
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-classes";` },
        { label: 'src/main.jsx', lang: 'jsx', code: `import './index.css';` },
      ]} />
      <H3>Plugin options</H3>
      <Table head={['Option', 'Meaning']} rows={[
        ['include', 'Array of class names to always keep, e.g. classes built at run time: include: ["bg-red-500", "animate-spin"].'],
        ['dirs', 'Extra folders to scan (relative to the project root), e.g. a shared UI package: dirs: ["../shared-ui"].'],
        ['preflight', 'Set to false to skip the small base reset (box-sizing and similar).'],
      ]} />
      <P>The scanner reads .js .jsx .ts .tsx .vue .svelte .astro .html .php .blade.php .erb .ejs .hbs .twig .md .mdx .cshtml .jsp .py .java .cs .rb .go and .dart files, and skips node_modules, .git, dist, build, .next, .nuxt, .cache, .vite and vendor.</P>

      <H2>7. Method E: command line build</H2>
      <P>For projects that do not use Vite (Next.js, Angular, webpack, Laravel Mix, a plain folder of HTML). The CLI scans a folder and writes one CSS file.</P>
      <OL>
        <li>Install it as a dev dependency (or skip this and use <C>npx</C> directly).</li>
        <li>Build the CSS from the folder that holds your templates.</li>
        <li>Link or import the generated file.</li>
        <li>Add npm scripts so the file is rebuilt before every dev run and build.</li>
      </OL>
      <Code lang="bash" code={`npm i -D stiknex-classes
npx sx-classes build ./src -o public/sx.css
# 128 classes -> public/sx.css (9.4 KB)`} />
      <Code tabs={[
        { label: 'HTML', lang: 'html', code: `<link rel="stylesheet" href="/sx.css">` },
        { label: 'package.json', lang: 'json', code: `{\n  "scripts": {\n    "sx": "stiknex-classes build ./src -o public/sx.css",\n    "dev": "npm run sx && your-dev-command",\n    "build": "npm run sx && your-build-command"\n  }\n}` },
      ]} />
      <Table head={['Command', 'What it does']} rows={[
        ['stiknex-classes build <dir> -o <file>', 'Scans <dir> and writes CSS for every valid class it finds.'],
        ['stiknex-classes info <class…>', 'Prints the CSS of one or more classes, or says it is not a valid class.'],
        ['stiknex-classes search <text>', 'Lists class names that contain the text (first 40).'],
        ['stiknex-classes stats', 'Prints how many base classes, variants and colours the engine has.'],
      ]} />
      <Callout>The CLI does not watch files. Re-run it after you add new classes, or wrap it with a watcher such as <C>{'nodemon --watch src -e js,jsx,tsx,html --exec "npm run sx"'}</C>.</Callout>

      <H2>8. Framework walkthroughs</H2>
      <P>Vite-based frameworks use the plugin (Method D). Others use the command line (Method E).</P>

      <H3>React (Vite)</H3>
      <Code tabs={[
        { label: 'Create', lang: 'bash', code: `npm create vite@latest my-app -- --template react\ncd my-app\nnpm i\nnpm i stiknex-classes` },
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\nimport sx from 'stiknex-classes/vite';\n\nexport default defineConfig({ plugins: [react(), sx()] });` },
        { label: 'src/index.css', lang: 'css', code: `@import "stiknex-classes";` },
        { label: 'src/App.jsx', lang: 'jsx', code: `export default function App() {\n  return <div className="flex items-center gap-4 p-6 bg-teal-500 text-white">Hello</div>;\n}` },
      ]} />

      <H3>Vue 3 (Vite)</H3>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport vue from '@vitejs/plugin-vue';\nimport sx from 'stiknex-classes/vite';\n\nexport default defineConfig({ plugins: [vue(), sx()] });` },
        { label: 'src/style.css', lang: 'css', code: `@import "stiknex-classes";` },
        { label: 'App.vue', lang: 'html', code: `<template>\n  <div class="flex gap-4 p-6 rounded-xl bg-indigo-600 text-white">Hello</div>\n</template>` },
      ]} />

      <H3>SvelteKit</H3>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { sveltekit } from '@sveltejs/kit/vite';\nimport sx from 'stiknex-classes/vite';\n\nexport default { plugins: [sveltekit(), sx()] };` },
        { label: 'src/app.css', lang: 'css', code: `@import "stiknex-classes";` },
        { label: '+layout.svelte', lang: 'html', code: `<script>\n  import '../app.css';\n</script>\n\n<slot />` },
      ]} />

      <H3>Astro</H3>
      <Code tabs={[
        { label: 'astro.config.mjs', lang: 'js', code: `import { defineConfig } from 'astro/config';\nimport sx from 'stiknex-classes/vite';\n\nexport default defineConfig({ vite: { plugins: [sx()] } });` },
        { label: 'src/styles/global.css', lang: 'css', code: `@import "stiknex-classes";` },
        { label: 'Layout.astro', lang: 'html', code: `---\nimport '../styles/global.css';\n---\n<slot />` },
      ]} />

      <H3>Nuxt 3</H3>
      <Code tabs={[
        { label: 'nuxt.config.ts', lang: 'ts', code: `import sx from 'stiknex-classes/vite';\n\nexport default defineNuxtConfig({\n  css: ['~/assets/css/main.css'],\n  vite: { plugins: [sx()] },\n});` },
        { label: 'assets/css/main.css', lang: 'css', code: `@import "stiknex-classes";` },
      ]} />

      <H3>Laravel (Vite)</H3>
      <Code tabs={[
        { label: 'vite.config.js', lang: 'js', code: `import { defineConfig } from 'vite';\nimport laravel from 'laravel-vite-plugin';\nimport sx from 'stiknex-classes/vite';\n\nexport default defineConfig({\n  plugins: [laravel({ input: ['resources/css/app.css', 'resources/js/app.js'], refresh: true }), sx()],\n});` },
        { label: 'resources/css/app.css', lang: 'css', code: `@import "stiknex-classes";` },
        { label: 'layout.blade.php', lang: 'php', code: `@vite(['resources/css/app.css', 'resources/js/app.js'])\n\n<div class="flex gap-4 p-6">{{ $title }}</div>` },
      ]} />

      <H3>Next.js (command line)</H3>
      <Code tabs={[
        { label: 'package.json', lang: 'json', code: `{\n  "scripts": {\n    "sx": "stiknex-classes build . -o app/sx.css",\n    "dev": "npm run sx && next dev",\n    "build": "npm run sx && next build"\n  }\n}` },
        { label: 'app/layout.jsx', lang: 'jsx', code: `import './sx.css';\n\nexport default function RootLayout({ children }) {\n  return <html lang="en"><body>{children}</body></html>;\n}` },
      ]} />
      <P>The CLI scans one folder, so run it on the project root (<C>.</C>) when components live in several places; node_modules and .next are skipped automatically.</P>

      <H3>Angular (command line)</H3>
      <Code tabs={[
        { label: 'package.json', lang: 'json', code: `{\n  "scripts": {\n    "sx": "stiknex-classes build ./src -o src/sx.css",\n    "prestart": "npm run sx",\n    "prebuild": "npm run sx"\n  }\n}` },
        { label: 'angular.json', lang: 'json', code: `"styles": ["src/sx.css", "src/styles.css"]` },
      ]} />

      <H3>Plain HTML, WordPress, Blogger, Shopify</H3>
      <Code tabs={[
        { label: 'HTML', lang: 'html', code: `<script src="${CDN}/sx-classes.js"></script>` },
        { label: 'WordPress functions.php', lang: 'php', code: `add_action('wp_enqueue_scripts', function () {\n  wp_enqueue_script('stiknex-classes', '${CDN}/sx-classes.js', [], null, false);\n});` },
      ]} />
      <P>Other server languages (PHP, Java, Python, C#, Ruby, Go) only need the script line in the base layout; see <Link to="/classes/languages" className="underline">Any language</Link>.</P>

      <H2>9. Check that it works</H2>
      <OL>
        <li>Add <C>{'<div class="p-6 bg-teal-500 text-white rounded-xl">Works</div>'}</C> (or <C>className</C> in React) to a page.</li>
        <li><b>CDN users:</b> Open DevTools → Elements and look for <C>{'<style data-stiknex-classes>'}</C> in <C>{'<head>'}</C>.</li>
        <li><b>Vite plugin users:</b> There is no extra network script; inspect the element and verify <C>padding</C> and <C>background-color</C> are applied in Styles.</li>
        <li><b>VS Code autocomplete:</b> Run <C>npx sx-classes build ./src -o src/sx.css</C> or install the <i>HTML CSS Support</i> extension to get class suggestions.</li>
      </OL>

      <H2>10. Update and uninstall</H2>
      <Code lang="bash" code={`npm i stiknex-classes@latest     # update
npm rm stiknex-classes           # remove, then delete the plugin line and the @import line`} />
      <P>With the CDN there is nothing to update: you always get the current engine.</P>

      <H2>11. Security policy (CSP)</H2>
      <P>If your site sends a Content-Security-Policy header, the CDN methods need <C>https://stiknex.site</C> in <C>script-src</C> and <C>connect-src</C>, and permission for the inline <C>{'<style>'}</C> tag the runtime adds. Methods D and E produce a normal CSS file and need no CSP changes.</P>

      <H2>12. Troubleshooting</H2>
      <Table head={['Problem', 'Fix']} rows={[
        ['Nothing is styled (CDN)', 'Open DevTools → Network: sx-classes.js must load (200). Then look for the /class-api/css request. Blocked? Check your CSP and ad blockers.'],
        ['Nothing is styled (Vite)', 'Check that @import "stiknex-classes" is in a CSS file that your app really imports, and that sx() is listed in plugins.'],
        ['One class does nothing', 'Run npx sx-classes info <class>. “not a valid class” means a typo or an unsupported name.'],
        ['A class built in code is missing', 'Write the full name in source, or add it to the plugin option include.'],
        ['calc() or grid-cols-[…] is ignored', 'Use underscores instead of spaces: h-[calc(100vh_-_4rem)].'],
        ['Layout looks wrong next to Tailwind or Bootstrap', 'Both define flex, p-4 and others. Use only one library per page.'],
        ['Works online, blank offline (CDN)', 'The first visit must be online so the CSS can be cached. Use Method B, D or E for guaranteed offline use.'],
      ]} />
    </Page>
  );
}


function UtilityFirst() {
  const E = useEngine();
  const cardHtml = `<div class="mx-auto flex max-w-sm items-center gap-4 rounded-xl bg-white p-6 shadow-lg border border-slate-200">\n  <div class="w-12 h-12 shrink-0 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold">SX</div>\n  <div>\n    <div class="text-lg font-bold text-slate-900">Stiknex Notify</div>\n    <p class="text-sm text-slate-500">You have a new utility class!</p>\n  </div>\n</div>`;
  const cardCss = useMemo(() => (E ? E.generateFromText(cardHtml) : ''), [E]);
  return (
    <Page eyebrow="Core concepts" title="Styling with utility classes" lead="Building complex components from a constrained set of single-purpose primitive utilities directly in your markup.">
      <H2>Overview</H2>
      <P>Instead of inventing custom CSS class names and switching between HTML and CSS files, combine small single-purpose classes directly on each element:</P>
      {cardCss && (
        <div className="rounded-2xl border border-[#EADFD5] dark:border-[#1E293B] bg-slate-100/70 dark:bg-slate-900/50 p-6">
          <style>{cardCss}</style>
          <div dangerouslySetInnerHTML={{ __html: cardHtml }} />
        </div>
      )}
      <Code lang="html" code={cardHtml} />
      <UL>
        <li><b>Layout &amp; spacing:</b> <C>flex</C>, <C>shrink-0</C>, and <C>p-6</C> control alignment and inner padding.</li>
        <li><b>Size &amp; centering:</b> <C>max-w-sm</C> and <C>mx-auto</C> constrain width and center horizontally.</li>
        <li><b>Surface &amp; depth:</b> <C>bg-white</C>, <C>rounded-xl</C>, and <C>shadow-lg</C> style the card container.</li>
        <li><b>Typography:</b> <C>text-lg</C>, <C>font-bold</C>, and <C>text-slate-500</C> set hierarchy.</li>
      </UL>

      <H2>Why not just use inline styles?</H2>
      <UL>
        <li><b>Design constraints:</b> Utilities pick from a consistent spacing, colour, and type scale instead of arbitrary magic numbers.</li>
        <li><b>Hover, focus, and states:</b> Inline styles cannot target <C>:hover</C> or <C>:focus</C>; state variants like <C>hover:bg-teal-700</C> work right in HTML.</li>
        <li><b>Media queries &amp; dark mode:</b> Responsive prefixes (<C>sm:</C>, <C>md:</C>, <C>lg:</C>) and <C>dark:</C> work without writing CSS blocks.</li>
      </UL>
      <Code lang="html" code={`<div class="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">\n  <button class="px-4 py-2 rounded-full bg-teal-600 text-white hover:bg-teal-700 focus:ring-2">\n    Save changes\n  </button>\n</div>`} />

      <H2>Responsive &amp; dark mode</H2>
      <Code lang="html" code={`<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-white dark:bg-slate-900 p-6 rounded-xl">\n  <h3 class="text-slate-900 dark:text-white font-bold">Adapts everywhere</h3>\n</div>`} />

      <H2>Using arbitrary values</H2>
      <P>Need a one-off value outside the scale? Wrap any CSS value in square brackets:</P>
      <Code lang="html" code={`<button class="bg-[#134E5E] text-white px-[18px] py-[9px] rounded-[14px]">Custom</button>\n<div class="grid grid-cols-[240px_1fr] w-[min(100%,960px)]">…</div>`} />

      <H2>Managing duplication &amp; conflicts</H2>
      <UL>
        <li><b>Loops &amp; components:</b> Render repeated cards in a loop or extract a React/Vue component so class lists live in one place.</li>
        <li><b>Important modifier:</b> Add <C>!</C> (<C>!bg-red-500</C>) when you need to override higher-specificity third-party CSS.</li>
      </UL>
    </Page>
  );
}

function LiveExampleCard({ E, html, title }) {
  const css = useMemo(() => (E ? E.generateFromText(html) : ''), [E, html]);
  return (
    <div className="rounded-2xl border border-[#EADFD5] dark:border-[#1E293B] overflow-hidden bg-white/80 dark:bg-[#0F1520]">
      {title && <div className="px-4 py-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 border-b border-[#EADFD5] dark:border-[#1E293B] bg-[#FAF7F2]/80 dark:bg-slate-900/60">{title}</div>}
      <div className="p-6 flex items-center justify-center bg-[#FAF7F2]/50 dark:bg-[#0B0F17]/70 border-b border-[#EADFD5] dark:border-[#1E293B]">
        {css && <style>{css}</style>}
        <div className="w-full" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div className="p-4 space-y-3">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">JSX / HTML</p>
          <Code tabs={[
            { label: 'React / JSX', lang: 'jsx', code: html.replace(/\bclass="/g, 'className="') },
            { label: 'HTML', lang: 'html', code: html },
          ]} />
        </div>
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1.5">Generated CSS</p>
          <Code lang="css" code={css || '/* loading engine… */'} />
        </div>
      </div>
    </div>
  );
}

function Variants() {
  const E = useEngine();
  const btnHtml = `<div class="flex flex-wrap items-center justify-center gap-3">\n  <button class="rounded-full bg-teal-600 px-5 py-2 font-semibold text-white shadow-md hover:bg-teal-700 focus:ring-2 active:scale-95 transition-all">Save changes</button>\n  <button class="rounded-full border border-teal-600 px-5 py-2 font-semibold text-teal-700 hover:bg-teal-600 hover:text-white transition-colors">Secondary</button>\n</div>`;
  return (
    <Page eyebrow="Core concepts" title="Hover, focus, and other states" lead="Put a variant before any class, separated by a colon, to style hover, focus, active, disabled, and group states.">
      <LiveExampleCard E={E} title="Interactive state preview" html={btnHtml} />
      <Table head={['Variant', 'Applies when']} rows={[['hover:', 'pointer over the element'], ['focus:', 'element focused'], ['active:', 'pressed'], ['disabled:', 'element is disabled'], ['sm: md: lg: xl: 2xl:', 'viewport ≥ 640 / 768 / 1024 / 1280 / 1536 px'], ['dark:', 'dark mode (.dark class or system)'], ['group-hover:', 'parent with group is hovered']]} />
    </Page>
  );
}

function Frameworks() {
  return (
    <Page eyebrow="Guides" title="Frameworks">
      <H2>React / Next.js / Vue / Svelte / Angular</H2>
      <Code tabs={[{ label: 'index.css', lang: 'css', code: '@import "stiknex-classes";' }, { label: 'JSX', lang: 'jsx', code: '<div className="flex gap-4 p-6" />' }, { label: 'Vue', lang: 'html', code: '<div class="flex gap-4 p-6"></div>' }]} />
      <Callout>Class names are plain (flex, p-4). If the page already loads Tailwind or Bootstrap, use only one of them per page, or put stiknex-classes inside its own container.</Callout>
    </Page>
  );
}

function Languages() {
  const head = `<script src="${CDN}/sx-classes.js"></script>`;
  return (
    <Page eyebrow="Guides" title="Any language" lead="Add one line to the layout; classes work in every template engine.">
      {[['PHP / Laravel / WordPress', 'php'], ['Java JSP / Thymeleaf', 'jsp'], ['Python Django / Flask', 'html'], ['C# Razor / Blazor', 'razor'], ['Ruby on Rails', 'erb'], ['Go templates', 'html'], ['Solidity dApp front-end', 'html']].map(([t, l]) => (
        <div key={t}><H2>{t}</H2><Code lang={l} code={`${head}\n\n<div class="flex items-center gap-4 p-6">Hello</div>`} /></div>
      ))}
    </Page>
  );
}

function Licensing() {
  return (
    <Page eyebrow="Reference" title="Licensing" lead="Stiknex writes and owns the stiknex-classes code, naming scheme and generator.">
      <UL>
        <li>The CSS is generated by Stiknex’s own engine; no third-party stylesheet is copied.</li>
        <li>Property/value pairs such as <C>display: flex</C> are the CSS language itself — nobody owns them, and similar utility names exist in other libraries.</li>
        <li>The Stiknex code is released under the licence in the package (MIT by default) so users can use it freely.</li>
      </UL>
      <Callout kind="warn" title="Honest note">No licence can stop other people from writing similar class names. What you do own: the code, the docs, the package and the stiknex-classes name.</Callout>
    </Page>
  );
}

function Playground() {
  const E = useEngine();
  const [html, setHtml] = useState('<div class="flex items-center gap-4 p-6 rounded-2xl bg-teal-500 text-white shadow-lg hover:bg-teal-700 transition-colors">\n  <span class="text-2xl font-bold">Hello</span>\n  <span class="px-3 py-1 rounded-full bg-white/20 text-sm">plain class names</span>\n</div>');
  const [q, setQ] = useState(''); const [hits, setHits] = useState(null);
  const css = useMemo(() => (E ? E.generateFromText(html) : ''), [E, html]);
  useEffect(() => { if (!q.trim()) { setHits(null); return undefined; } const t = setTimeout(() => fetch(`/class-api/search?q=${encodeURIComponent(q.trim())}&limit=40`).then((r) => r.json()).then(setHits).catch(() => setHits({ items: [], total: 0 })), 200); return () => clearTimeout(t); }, [q]);
  const stats = E ? E.stats() : null;
  return (
    <Page eyebrow="Getting started" title="Playground" lead={stats ? `Type classes on the left. ${stats.base.toLocaleString()} base classes × ${stats.variants} variants = ${stats.total.toLocaleString()} valid class names.` : 'Loading the engine…'}>
      <div className="grid md:grid-cols-2 gap-4">
        <textarea value={html} onChange={(e) => setHtml(e.target.value)} spellCheck={false} aria-label="HTML" className="w-full h-56 p-3 rounded-xl font-mono text-xs bg-white dark:bg-white/5 border border-[#EADFD5] dark:border-white/10" />
        <iframe title="Preview" sandbox="" className="w-full h-56 rounded-xl border border-[#EADFD5] dark:border-white/10 bg-white" srcDoc={`<!doctype html><style>${css}</style><body style="margin:12px;font-family:system-ui">${html.replace(/<script/gi, '&lt;script')}</body>`} />
      </div>
      <H2>Generated CSS ({css.length.toLocaleString()} bytes)</H2>
      <Code lang="css" code={css || '/* nothing yet */'} />
      <H2>Find a class</H2>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search 158,000+ classes, e.g. teal, grid-cols, rounded" aria-label="Search classes" className="w-full max-w-md px-4 py-2.5 rounded-full text-sm bg-white dark:bg-white/5 border border-[#EADFD5] dark:border-white/10 outline-none focus:outline-none focus-visible:outline-none focus:border-[#1D6A7D]" />
      {hits && <><P>{hits.total.toLocaleString()} match(es){hits.items.length ? ', first ' + hits.items.length : ''}.</P><Table head={['Class', 'CSS']} rows={hits.items.map((i) => [i.class, i.css])} /></>}
    </Page>
  );
}

function Responsive() {
  const E = useEngine();
  const gridHtml = `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">\n  <div class="rounded-xl bg-teal-600 p-4 text-center font-bold text-white">01</div>\n  <div class="rounded-xl bg-teal-600 p-4 text-center font-bold text-white">02</div>\n  <div class="rounded-xl bg-teal-600 p-4 text-center font-bold text-white">03</div>\n  <div class="rounded-xl bg-teal-600 p-4 text-center font-bold text-white">04</div>\n</div>`;
  return (
    <Page eyebrow="Core concepts" title="Responsive design" lead="Prefix any utility with a breakpoint name to apply it at that screen width and above.">
      <LiveExampleCard E={E} title="Responsive grid preview" html={gridHtml} />
      <Table head={['Prefix', 'Minimum width', 'CSS']} rows={[['sm:', '640px', '@media (min-width: 640px)'], ['md:', '768px', '@media (min-width: 768px)'], ['lg:', '1024px', '@media (min-width: 1024px)'], ['xl:', '1280px', '@media (min-width: 1280px)'], ['2xl:', '1536px', '@media (min-width: 1536px)']]} />
    </Page>
  );
}

function DarkMode() {
  const E = useEngine();
  const darkHtml = `<div class="rounded-xl bg-white dark:bg-slate-800 p-6 shadow-lg border border-slate-200 dark:border-slate-700">\n  <h3 class="text-base font-bold text-slate-900 dark:text-white">Writes upside-down</h3>\n  <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Adapts automatically when dark mode is active.</p>\n</div>`;
  return (
    <Page eyebrow="Core concepts" title="Dark mode" lead="Style your site in dark mode using the dark: variant.">
      <LiveExampleCard E={E} title="Dark mode card preview" html={darkHtml} />
    </Page>
  );
}

function Colors() {
  const E = useEngine();
  const st = E ? E.stats() : { colors: 247 };
  const colorHtml = `<div class="flex flex-wrap items-center gap-3">\n  <button class="rounded-full bg-teal-600 hover:bg-teal-700 px-4 py-2 text-sm font-bold text-white">Teal</button>\n  <button class="rounded-full bg-violet-600 hover:bg-violet-700 px-4 py-2 text-sm font-bold text-white">Violet</button>\n  <button class="rounded-full bg-rose-500 hover:bg-rose-600 px-4 py-2 text-sm font-bold text-white">Rose</button>\n  <button class="rounded-full bg-amber-500 hover:bg-amber-600 px-4 py-2 text-sm font-bold text-white">Amber</button>\n</div>`;
  return (
    <Page eyebrow="Core concepts" title="Colors" lead={`${st.colors} built-in palette colours with shades 50–950 and opacity modifiers like bg-teal-500/50.`}>
      <LiveExampleCard E={E} title="Palette buttons preview" html={colorHtml} />
      <P>Works across <C>bg-*</C>, <C>text-*</C>, <C>border-*</C>, <C>ring-*</C>, <C>fill-*</C>, <C>stroke-*</C>, <C>accent-*</C>, <C>caret-*</C>, and <C>outline-*</C>.</P>
    </Page>
  );
}

const LEGACY_REF = { layout: 'display', flex: 'flex-direction', spacing: 'padding', sizing: 'width', typography: 'font-size', backgrounds: 'background-color', effects: 'box-shadow' };

function buildUtilityDemo(sec, examples) {
  const c1 = examples[0]?.[0] || sec.prefixes[0] || sec.slug;
  const c2 = examples[1]?.[0] || c1;
  const c3 = examples[2]?.[0] || c1;
  if (sec.group === 'Typography') {
    return `<div class="space-y-2 rounded-xl bg-white p-5 border border-slate-200">\n  <p class="${c1}">Stiknex Typography (${c1})</p>\n  <p class="${c2} text-slate-600">Previewing ${sec.label} utility (${c2})</p>\n</div>`;
  }
  if (sec.group === 'Flexbox & Grid' || sec.group === 'Layout') {
    return `<div class="${c1} flex gap-3 rounded-xl bg-slate-100 p-4">\n  <div class="rounded-lg bg-teal-600 px-4 py-2 text-sm font-bold text-white">01</div>\n  <div class="rounded-lg bg-teal-600 px-4 py-2 text-sm font-bold text-white">02</div>\n  <div class="rounded-lg bg-teal-600 px-4 py-2 text-sm font-bold text-white">03</div>\n</div>`;
  }
  if (sec.group === 'Effects' || sec.group === 'Borders' || sec.group === 'Backgrounds' || sec.group === 'Filters') {
    return `<div class="flex flex-wrap items-center justify-center gap-4">\n  <div class="${c1} rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white">${c1}</div>\n  <div class="${c2} rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white">${c2}</div>\n  <div class="${c3} rounded-xl bg-slate-800 px-5 py-3 text-sm font-bold text-white">${c3}</div>\n</div>`;
  }
  return `<div class="flex flex-wrap items-center justify-center gap-3">\n  <div class="${c1} rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white">${c1}</div>\n  <div class="${c2} rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800">${c2}</div>\n</div>`;
}

function Reference() {
  const E = useEngine();
  const { key } = useParams();
  const sec = UTILITIES[LEGACY_REF[key] || key];
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(100);
  useEffect(() => { setQ(''); setLimit(100); }, [key]);

  const allRows = useMemo(() => {
    if (!sec || !E) return [];
    const propSet = new Set(sec.props);
    const out = [];
    for (const c of E.base()) {
      if (sec.prefixes.length && !sec.prefixes.some((p) => c === p || c.startsWith(p))) continue;
      const css = E.resolve(c);
      if (!css) continue;
      const matchesProp = [...propSet].some((p) => css.includes(`${p}:`));
      if (matchesProp || (!sec.props.length && sec.prefixes.length)) out.push([c, css]);
    }
    return out;
  }, [sec, E]);

  const filtered = useMemo(() => {
    const term = q.trim();
    if (!term) return allRows;
    return allRows
      .map(([c, css]) => [[c, css], fuzzyMatchScore(term, `${c} ${css}`, REF_CONTEXT)])
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([row]) => row);
  }, [allRows, q]);

  const examples = useMemo(() => {
    if (!allRows.length) return [];
    const n = Math.min(5, allRows.length);
    if (allRows.length <= 5) return allRows;
    const step = Math.floor((allRows.length - 1) / (n - 1));
    return Array.from({ length: n }, (_, i) => allRows[Math.min(i * step, allRows.length - 1)]);
  }, [allRows]);

  const previewCss = useMemo(() => {
    if (!E || !examples.length) return '';
    return E.generateFromText(examples.map(([c]) => c).join(' '));
  }, [E, examples]);

  if (!sec) return <Intro />;
  const shown = filtered.slice(0, limit);
  const st = E ? E.stats() : { base: 158172, total: 13128276 };
  const demoHtml = buildUtilityDemo(sec, examples);
  return (
    <Page eyebrow={sec.group} title={sec.label} lead={`${sec.lead} (${st.base.toLocaleString()} base classes · ${st.total.toLocaleString()} with variants across the engine)`}>
      <div className="flex flex-wrap items-center gap-3">
        <input value={q} onChange={(e) => { setQ(e.target.value); setLimit(100); }} placeholder={`Filter ${sec.label} classes…`} aria-label="Filter classes" className="w-full max-w-sm px-4 py-2.5 rounded-full text-sm bg-white dark:bg-white/5 border border-[#EADFD5] dark:border-[#1E293B] outline-none focus:outline-none focus-visible:outline-none focus:border-[#1D6A7D]" />
        {E && <span className="text-xs font-semibold text-slate-500">{filtered.length.toLocaleString()} classes in {sec.label}</span>}
      </div>

      {E && examples.length > 0 && (
        <div className="space-y-5">
          <LiveExampleCard E={E} title={`${sec.label} live preview`} html={demoHtml} />
          <H2>Examples &amp; usage ({examples.length})</H2>
          <style>{previewCss}</style>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {examples.map(([cls, css], idx) => (
              <div key={cls} className="rounded-2xl border border-[#EADFD5] dark:border-[#1E293B] bg-white/75 dark:bg-white/[0.03] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Example {idx + 1}</span>
                  <code className="text-xs font-mono font-bold text-[#134E5E] dark:text-teal-300 truncate">{cls}</code>
                </div>
                <div className="rounded-xl border border-dashed border-[#EADFD5] dark:border-slate-700 p-3 min-h-[56px] flex items-center justify-center overflow-hidden bg-[#FAF7F2]/70 dark:bg-slate-900/60">
                  <div className={`${cls} px-2.5 py-1 rounded text-xs font-semibold border border-[#134E5E]/20`}>
                    <span className="inline-block px-1.5 py-0.5 rounded bg-[#134E5E]/10 mr-1">01</span>
                    <span className="inline-block px-1.5 py-0.5 rounded bg-[#134E5E]/10">02</span>
                  </div>
                </div>
                <p className="text-[11px] font-mono text-slate-500 truncate" title={css}>{css}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {!E && <P>Loading engine classes…</P>}
      {E && shown.length > 0 && (
        <>
          <H2>Class reference</H2>
          <Table head={['Class', 'CSS']} rows={shown} />
        </>
      )}
      {E && filtered.length > shown.length && (
        <button type="button" onClick={() => setLimit((n) => n + 200)} className="px-5 py-2 rounded-full text-xs font-bold text-white bg-[#134E5E] hover:opacity-90 transition-opacity">
          Show more ({(filtered.length - shown.length).toLocaleString()} remaining)
        </button>
      )}
      {E && !filtered.length && (
        <Callout title="Arbitrary values supported">
          No preset scale for <C>{sec.label}</C> in this filter, or use arbitrary CSS syntax like <C>[{sec.props[0] || sec.slug}:value]</C>.
        </Callout>
      )}
    </Page>
  );
}

export default function ClassesApp() {
  const { pathname } = useLocation();
  const key = pathname.replace(/\/$/, '') || '/classes';
  useEffect(() => {
    document.title = 'Stiknex CSS Classes (stiknex-classes) – Utility-first CSS Library, npm & CDN';
    const d = 'Utility CSS classes with plain names like flex, p-4, rounded-lg. Use with npm or CDN in any language.';
    let m = document.head.querySelector('meta[name="description"]'); if (!m) { m = document.createElement('meta'); m.name = 'description'; document.head.appendChild(m); } m.content = d;
    let c = document.head.querySelector('link[rel="canonical"]'); if (!c) { c = document.createElement('link'); c.rel = 'canonical'; document.head.appendChild(c); } c.href = `https://stiknex.site${key}`;
  }, [key]);
  return (
    <DocsShell product="classes" nav={NAV} status={STATUS}>
      <Routes>
        <Route index element={<Intro />} />
        <Route path="install" element={<Install />} />
        <Route path="utility-first" element={<UtilityFirst />} />
        <Route path="variants" element={<Variants />} />
        <Route path="responsive" element={<Responsive />} />
        <Route path="dark-mode" element={<DarkMode />} />
        <Route path="colors" element={<Colors />} />
        <Route path="playground" element={<Playground />} />
        <Route path="frameworks" element={<Frameworks />} />
        <Route path="languages" element={<Languages />} />
        <Route path="licensing" element={<Licensing />} />
        <Route path="ref/:key" element={<Reference />} />
        <Route path="*" element={<Intro />} />
      </Routes>
    </DocsShell>
  );
}
