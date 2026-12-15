import { useEffect, useRef, useState } from "react";
import { easeOutCubic, motionAllowed } from "../lib/motion";

/**
 * Counts up to `value` the first time it scrolls into view, then always shows `format(value)` exactly.
 * With motion off (reduced motion, tests, old browsers) it renders the final value straight away.
 */
export function CountUp({ value, format, durationMs = 1200 }: { value: number; format: (n: number) => string; durationMs?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [animate] = useState(() => motionAllowed() && value > 0);
  const [shown, setShown] = useState<number | null>(animate ? 0 : null);

  useEffect(() => {
    if (!animate) return;
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / durationMs);
          if (p >= 1) {
            setShown(null);
            return;
          }
          setShown(Math.round(easeOutCubic(p) * value));
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // Counts once; later value changes (polling) show the new final value directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const final = format(value);
  if (shown === null) return <span ref={ref}>{final}</span>;
  return (
    <span ref={ref}>
      <span aria-hidden="true">{format(Math.min(shown, value))}</span>
      <span className="sr-only">{final}</span>
    </span>
  );
}
