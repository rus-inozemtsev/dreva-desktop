/**
 * @see https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/d
 */

/** Lines of each icon on a grid of 16 units. */
const PATHS = {
  back: "M10 3L5 8l5 5",
  chevron: "M6 3.5L10.5 8 6 12.5",
  close: "M4 4l8 8M12 4l-8 8",
  columns: "M2 3h12v10H2zM6 3v10M10 3v10",
  download: "M8 2.5v7.7M4.8 7L8 10.2 11.2 7M2.8 13.2h10.4",
  edit: "M10.8 2.7l2.5 2.5-7.8 7.8-3 .5.5-3z",
  filters: "M2 4h12M4.5 8h7M6.5 12h3",
  folder:
    "M1.8 4.2C1.8 3.5 2.3 3 3 3h3l1.5 1.7H13c.7 0 1.2.5 1.2 1.2v5.9c0 .7-.5 1.2-1.2 1.2H3c-.7 0-1.2-.5-1.2-1.2z",
  keyboard:
    "M2.8 4h10.4c.6 0 1 .4 1 1v6c0 .6-.4 1-1 1H2.8c-.6 0-1-.4-1-1V5c0-.6.4-1 1-1zM4.5 6.7h.01M7 6.7h.01M9.4 6.7h.01M11.6 6.7h.01M5 9.5h6",
  menu: "M2 4h12M2 8h12M2 12h12",
  newFolder:
    "M1.8 4.2C1.8 3.5 2.3 3 3 3h3l1.5 1.7H13c.7 0 1.2.5 1.2 1.2v5.9c0 .7-.5 1.2-1.2 1.2H3c-.7 0-1.2-.5-1.2-1.2zM8 7.1v3.6M6.2 8.9h3.6",
  plus: "M8 3v10M3 8h10",
  read: "M1.5 8S4 3.7 8 3.7 14.5 8 14.5 8 12 12.3 8 12.3 1.5 8 1.5 8zM8 6.2a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z",
  reveal: "M9.5 2.5h4v4M13.5 2.5l-6 6M11.5 9v4.5h-9v-9H7",
  search: "M7 2.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM10.3 10.3l3.2 3.2",
  settings:
    "M2 4.5h6.2M12 4.5h2M10.1 2.7a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6zM2 11.5h2M7.8 11.5H14M5.9 9.7a1.8 1.8 0 100 3.6 1.8 1.8 0 000-3.6z",
  sync: "M13.3 6.7A5.5 5.5 0 003.2 5.2M2.7 9.3a5.5 5.5 0 0010.1 1.5M3 2.6v2.8h2.8M13 13.4v-2.8h-2.8",
  table: "M2 3h12v10H2zM2 6.4h12M6.4 6.4V13",
  trash:
    "M2.8 4.2h10.4M6.2 4V2.6h3.6V4M4 4.2l.6 9.2h6.8l.6-9.2M6.6 7v3.8M9.4 7v3.8",
  upload: "M8 10.5V2.8M4.8 6L8 2.8 11.2 6M2.8 13.2h10.4",
} as const;

/** Name of an icon. */
export type IconName = keyof typeof PATHS;

/** Properties of an icon. */
interface IconProps {
  name: IconName;
  className?: string;
}

/** Decorative icon of thin lines. */
export function Icon({ name, className = "" }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`size-4 shrink-0 fill-none stroke-current stroke-[1.4] ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
