import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import DocsShell from '../DevDocs/DocsShell.jsx';
import Explorer from './pages/Explorer.jsx';
import Collections from './pages/Collections.jsx';
import { Legal, Licenses } from './pages/Legal.jsx';
import { ICON_NAV, Intro, Install, Usage, Animation, SizingColors, StrokeTransforms, ReactJsxGuide, FormatsGuide, Frameworks, Languages, ApiRef } from './IconsDocs.jsx';
import { api } from './lib/api.js';
import './icons.css';

const META = {
  '/icon': ['Stiknex Icons (stiknex-icon) – Free Icon & Logo CDN, npm Package and CSS Classes', 'Free open-source SVG icons, brand logos and animated icons. Use sx- CSS classes, npm or CDN in any language.'],
  '/icon/icons': ['Search Free SVG Icons, Logos & Lottie Animations – Stiknex Icons', 'Find line, solid, 3D, brand and animated icons. Copy SVG, React, Vue, CSS or CDN code in one click.'],
  '/icon/collections': ['Icon Collections – Stiknex Icons', 'Browse icon collections with author and licence details.'],
  '/icon/install': ['Install stiknex-icon – CDN, npm and Vite | Stiknex Icons', 'Install Stiknex Icons with a CDN link, npm i stiknex-icon or a Vite @import.'],
  '/icon/usage': ['Using Icons – sx- classes, size, colour | Stiknex Icons', 'Use icons as simple CSS classes, web components or image URLs.'],
  '/icon/frameworks': ['Icons for React, Vue, Angular, Svelte, Tailwind | Stiknex Icons', 'Framework guides for the stiknex-icon library.'],
  '/icon/languages': ['Icons for PHP, Java, Python, C#, Ruby, Go, Solidity | Stiknex Icons', 'Use Stiknex Icons from any server-side language through CDN classes.'],
  '/icon/docs': ['Stiknex Icons Docs', 'Documentation for the Stiknex Icons library.'],
};

export default function IconsApp() {
  const { pathname } = useLocation();
  const key = pathname.replace(/\/$/, '') || '/icon';
  const [title, desc] = META[key] || META['/icon'];
  useEffect(() => {
    document.title = title;
    const set = (sel, make, attr, val) => { let el = document.head.querySelector(sel); if (!el) { el = make(); document.head.appendChild(el); } el.setAttribute(attr, val); };
    set('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' }), 'content', desc);
    set('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', `https://stiknex.site${key}`);
  }, [title, desc, key]);
  useEffect(() => {
    const go = () => { api.sets().catch(() => {}); api.search({ page: 1, limit: 96 }).catch(() => {}); };
    if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 300);
  }, []);
  const wide = /^\/icon\/(icons|collections)$/.test(key);
  return (
    <div className="sxi-root">
      <DocsShell product="icon" nav={ICON_NAV} wide={wide}>
        <Routes>
          <Route index element={<Intro />} />
          <Route path="install" element={<Install />} />
          <Route path="usage" element={<Usage />} />
          <Route path="animation" element={<Animation />} />
          <Route path="sizing" element={<SizingColors />} />
          <Route path="styling" element={<StrokeTransforms />} />
          <Route path="react-jsx" element={<ReactJsxGuide />} />
          <Route path="formats" element={<FormatsGuide />} />
          <Route path="frameworks" element={<Frameworks />} />
          <Route path="languages" element={<Languages />} />
          <Route path="docs" element={<Install />} />
          <Route path="api" element={<ApiRef />} />
          <Route path="icons" element={<Explorer />} />
          <Route path="collections" element={<Collections />} />
          <Route path="licenses" element={<Licenses />} />
          <Route path="legal" element={<Legal />} />
          <Route path="*" element={<Intro />} />
        </Routes>
      </DocsShell>
    </div>
  );
}
