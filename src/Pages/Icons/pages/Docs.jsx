import CodeBlock from '../components/CodeBlock.jsx';
import { CDN } from '../lib/api.js';

const Section = ({ title, children }) => (
  <section className="space-y-3">
    <h2 className="text-2xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">{title}</h2>
    {children}
  </section>
);
const P = ({ children }) => <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{children}</p>;

export default function Docs() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 space-y-12">
      <header className="space-y-3">
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-[#0F3944] dark:text-white">
          Docs &amp; <span className="font-serif italic font-normal text-[#134E5E] dark:text-teal-400">CDN</span>
        </h1>
        <P>Free to use. Link the CDN from any website, or install the npm package. Icon id format is <code>set:name</code> (e.g. <code>line:home</code>); class format is <code>sx-name</code> (e.g. <code>sx-home</code>).</P>
      </header>

      <Section title="1. CSS class (CDN)">
        <CodeBlock lang="html" code={`<link rel="stylesheet" href="${CDN}/stiknex.css">\n<script src="${CDN}/stiknex.js" defer></script>\n\n<i class="sx sx-home"></i>                 <!-- follows color & font-size -->\n<i class="sx sx-github sx-lg"></i>\n<i class="sx sx-react"></i>       <!-- multicolor logo -->`} />
        <P>Zero-JS alternative — a tiny CSS file with only the icons you pick:</P>
        <CodeBlock lang="html" code={`<link rel="stylesheet" href="${CDN}/css/bundle.css?icons=line:home,stroke:heart,brand:github">\n<i class="sx sx-home"></i>`} />
      </Section>

      <Section title="2. SVG & PNG URLs">
        <CodeBlock lang="html" code={`<img src="${CDN}/svg/line/home.svg">\n<img src="${CDN}/svg/line/home.svg?size=48&color=%23134E5E&stroke=1.5">\n<img src="${CDN}/png/brand/github.png?size=512&color=%23000000&bg=%23ffffff">`} />
        <P>Parameters: <code>size</code> (8–2048), <code>color</code>, <code>stroke</code> (stroke icons), <code>bg</code> (PNG only). Multicolor logos keep their own colours.</P>
      </Section>

      <Section title="3. Web component">
        <CodeBlock lang="html" code={`<script src="${CDN}/stiknex.js" defer></script>\n<sx-icon name="stroke:heart" size="32" color="crimson" stroke-width="1.5"></sx-icon>`} />
      </Section>

      <Section title="4. npm package">
        <CodeBlock lang="bash" code={`npm i stiknex-icon`} />
        <CodeBlock lang="jsx" code={`import { Icon } from 'stiknex-icon/react';\n\n<Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.5} />`} />
        <CodeBlock lang="js" code={`import Stiknex from 'stiknex-icon';\n\nStiknex.configure({ cdn: '${CDN}' });\nconst svg = await Stiknex.getSvg('line:home', { size: 24 });\nconst { items } = await Stiknex.search('arrow left', { set: 'line' });`} />
      </Section>

      <Section title="5. CLI — copy icons into your project">
        <CodeBlock lang="bash" code={`npx sx-icon add line:home brand:github --out src/icons --format tsx\nnpx sx-icon search "arrow left" --set line\nnpx sx-icon sets`} />
      </Section>

      <Section title="6. REST API">
        <CodeBlock lang="http" code={`GET ${CDN}/api/search?q=arrow&set=line&style=mono&page=1&limit=60&mode=keyword|semantic|hybrid\nGET ${CDN}/api/icon/line/home\nGET ${CDN}/api/sets\nGET ${CDN}/api/stats`} />
      </Section>

      <Section title="Licences">
        <P>Each set keeps its original licence (MIT, ISC, Apache-2.0, CC0, CC BY …) — shown on every icon and via <code>/api/sets</code>. Some licences require attribution; brand logos remain the property of their owners.</P>
      </Section>
    </div>
  );
}
