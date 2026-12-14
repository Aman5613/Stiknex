import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/** Same subtle one-time reveal as Stiknex: fade + 20px Y + stagger on the ref'd element's children. */
export default function useGsapReveal({ stagger = 0.08, y = 20, duration = 0.5 } = {}) {
  const ref = useRef(null);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (done.current || !el || !el.children.length) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    done.current = true;
    gsap.fromTo(el.children, { opacity: 0, y }, { opacity: 1, y: 0, duration, ease: 'power2.out', stagger });
  }, [stagger, y, duration]);
  return ref;
}

export function useGsapRevealSelf({ delay = 0, y = 20, duration = 0.5 } = {}) {
  const ref = useRef(null);
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !ref.current) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    done.current = true;
    gsap.fromTo(ref.current, { opacity: 0, y }, { opacity: 1, y: 0, duration, delay, ease: 'power2.out' });
  }, [delay, y, duration]);
  return ref;
}
