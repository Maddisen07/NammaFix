import { useEffect, useRef, useState } from 'react';

export default function CountUp({ value, decimals = 0, suffix = '' }) {
  const [display, setDisplay] = useState(value);
  const elRef = useRef(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || hasAnimatedRef.current) {
      setDisplay(value);
      return;
    }

    const node = elRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setDisplay(value);
      return;
    }

    let rafId = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        observer.disconnect();

        const start = performance.now();
        const duration = 380;

        const tick = (now) => {
          const progress = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - progress, 3);
          setDisplay(value * eased);
          if (progress < 1) {
            rafId = requestAnimationFrame(tick);
          } else {
            setDisplay(value);
          }
        };

        rafId = requestAnimationFrame(tick);
      },
      { threshold: 0.2 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value]);

  const formatted =
    typeof display === 'number' && Number.isFinite(display)
      ? decimals > 0
        ? display.toFixed(decimals)
        : Math.round(display).toString()
      : '—';

  return (
    <span ref={elRef}>
      {formatted}
      {suffix}
    </span>
  );
}
