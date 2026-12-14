import { createElement as h, useEffect, useState } from 'react';
import Stiknex from './stiknex.js';

/** <Icon name="line:home" size={24} color="#134E5E" strokeWidth={1.5} /> */
export function Icon({ name, size = 24, color, strokeWidth, className, style, title, ...rest }) {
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
