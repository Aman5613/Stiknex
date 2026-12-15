import { createElement as h, useEffect, useRef, useState } from 'react';
import Stiknex from './stiknex.js';

const isLottieName = (name = '') => /^noto-animated[:/]/.test(name);

export function LottieIcon({ name, size = 24, loop = true, autoplay = true, className, style, title, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !name) return;
    let dead = false;
    let anim = null;
    const url = /^https?:\/\//.test(name) ? name : `${Stiknex.configure().cdn}/api/lottie/${name.replace(':', '/')}`;
    Promise.all([
      import('lottie-web/build/player/lottie_light'),
      fetch(url).then((r) => (r.ok ? r.json() : null)),
    ]).then(([mod, data]) => {
      if (dead || !data || !ref.current) return;
      const lottie = mod.default || mod;
      anim = lottie.loadAnimation({ container: ref.current, renderer: 'svg', loop, autoplay, animationData: data });
    }).catch(() => {});
    return () => { dead = true; anim?.destroy(); };
  }, [name, loop, autoplay]);

  const px = typeof size === 'number' ? `${size}px` : size;
  return h('span', {
    ...rest,
    ref,
    className,
    role: title ? 'img' : undefined,
    'aria-label': title,
    'aria-hidden': title ? undefined : true,
    style: { display: 'inline-flex', width: px, height: px, ...style },
  });
}

/** <Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.5} /> */
export function Icon({ name, size = 24, color, strokeWidth, lottie, className, style, title, ...rest }) {
  if (lottie || isLottieName(name)) {
    return h(LottieIcon, { name, size, className, style, title, ...rest });
  }
  const [svg, setSvg] = useState(() => Stiknex.peek(name));
  useEffect(() => {
    let on = true;
    Stiknex.fetchSvg(name).then((s) => on && setSvg(s)).catch(() => on && setSvg(''));
    return () => { on = false; };
  }, [name]);

  const px = typeof size === 'number' ? `${size}px` : size;
  return h('span', {
    ...rest,
    className,
    role: title ? 'img' : undefined,
    'aria-label': title,
    'aria-hidden': title ? undefined : true,
    style: { display: 'inline-flex', width: px, height: px, color, ...style },
    dangerouslySetInnerHTML: { __html: svg ? Stiknex.transform(svg, { size: '100%', strokeWidth }) : '' },
  });
}
export default Icon;
