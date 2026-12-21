import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "motion/react";

const format = new Intl.NumberFormat("vi-VN");

/** Counts up from 0 to `value` the first time it scrolls into view. */
export function AnimatedNumber({
  value,
  duration = 0.9,
  className,
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  const shown = useRef(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced || !inView) {
      if (reduced) node.textContent = format.format(value);
      return;
    }
    const controls = animate(shown.current, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        shown.current = latest;
        node.textContent = format.format(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [value, inView, reduced, duration]);

  return (
    <span ref={ref} className={className}>
      {reduced ? format.format(value) : "0"}
    </span>
  );
}
