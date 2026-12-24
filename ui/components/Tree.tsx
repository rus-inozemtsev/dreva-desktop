/**
 * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/path
 */
import { CROSSES, ORNAMENT_HEIGHT, ORNAMENT_WIDTH } from "@/lib/ornament";

/** Delay between the appearance of adjacent crosses, in milliseconds. */
const STITCH_DELAY = 25;

/** Properties of the ornament. */
interface TreeProps {
  className: string;
  /** Description for screen readers. Without it the ornament is decorative. */
  label?: string;
  isAnimated?: boolean;
}

/** Ornament "Dreva": a tree of cross-stitches. */
export function Tree({ className, label, isAnimated }: TreeProps) {
  return (
    <svg
      viewBox={`-0.7 -0.7 ${ORNAMENT_WIDTH + 0.4} ${ORNAMENT_HEIGHT + 0.4}`}
      className={`fill-none stroke-brand-text ${className}`}
      strokeWidth={0.29}
      strokeLinecap="round"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {CROSSES.map(({ x, y }, index) => (
        <path
          key={`${x} ${y}`}
          d={`M${x - 0.32} ${y - 0.32}l.64 .64m0-.64l-.64 .64`}
          className={
            isAnimated
              ? "animate-stitch [transform-box:fill-box] origin-center"
              : ""
          }
          style={
            isAnimated
              ? { animationDelay: `${index * STITCH_DELAY}ms` }
              : undefined
          }
        />
      ))}
    </svg>
  );
}
