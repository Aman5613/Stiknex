import { useEffect, useRef } from 'react';
import { api } from '../lib/api.js';

// lottie-web is loaded only when a Lottie icon is actually on screen (keeps the main bundle small).
// The animation JSON is fetched when the card scrolls into view, and played only while visible.
export default function LottiePlayer({ set, name, className = '', style, hoverOnly = false }) {
  const box = useRef(null);
  useEffect(() => {
    let anim; let dead = false;
    const el = box.current;
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting || anim || dead) return;
      io.disconnect();
      try {
        const [{ default: lottie }, data] = await Promise.all([import('lottie-web/build/player/lottie_light'), api.lottie(set, name)]);
        if (dead) return;
        anim = lottie.loadAnimation({ container: el, renderer: 'svg', loop: true, autoplay: !hoverOnly, animationData: data });
        if (hoverOnly) { el.parentElement?.addEventListener('mouseenter', () => anim.play()); el.parentElement?.addEventListener('mouseleave', () => anim.pause()); }
      } catch { /* ignore */ }
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => { dead = true; io.disconnect(); anim?.destroy(); };
  }, [set, name, hoverOnly]);
  return <div ref={box} className={className} style={style} />;
}
