/** Styles of the main button. */
export const ACTION_BUTTON =
  "inline-flex h-control shrink-0 items-center gap-2 rounded-control bg-foreground px-3.5 text-sm font-semibold whitespace-nowrap text-background outline-none hover:bg-foreground/80 focus-visible:ring-3 focus-visible:ring-foreground/30 disabled:cursor-default disabled:opacity-50";

/** Styles of the main button of a deletion that cannot be undone. */
export const DANGER_BUTTON = `bg-danger! hover:bg-danger/85! ${ACTION_BUTTON}`;

/** Styles of a button without a background. */
export const TOOL_BUTTON =
  "inline-flex h-control shrink-0 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium whitespace-nowrap text-muted outline-none hover:bg-hover hover:text-foreground focus-visible:ring-3 focus-visible:ring-foreground/30 focus-visible:ring-inset disabled:cursor-default disabled:opacity-50";

/** Styles of a button in the header of the window. */
export const HEADER_BUTTON = `h-7! px-2! ${TOOL_BUTTON}`;

/** Styles of a secondary button with a border. */
export const OUTLINE_BUTTON =
  "inline-flex h-control shrink-0 items-center gap-1.5 rounded-control border border-field bg-surface px-3 text-sm font-semibold whitespace-nowrap outline-none hover:border-foreground focus-visible:ring-3 focus-visible:ring-foreground/30 disabled:cursor-default disabled:opacity-50";

/** Styles of an underlined button inside a text. */
export const LINK_BUTTON =
  "rounded-sm border-b border-foreground/25 text-sm outline-none hover:border-foreground focus-visible:ring-3 focus-visible:ring-foreground/30";

/** Styles of an input field. */
export const FIELD =
  "h-control w-full rounded-control border border-field bg-surface px-3 text-sm outline-none focus-visible:border-foreground";

/** Styles of the name of a key. */
export const KEY =
  "rounded-md border border-line bg-surface px-1.5 py-0.5 font-sans text-xs font-medium whitespace-nowrap";
