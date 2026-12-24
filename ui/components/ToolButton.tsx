import { Icon, type IconName } from "@/components/Icon";
import { describeShortcut, type ShortcutName } from "@/lib/shortcuts";
import { TOOL_BUTTON } from "@/lib/styles";

/** Properties of a button of a toolbar. */
interface ToolButtonProps {
  icon: IconName;
  label: string;
  shortcut?: ShortcutName;
  /** Shows the label next to the icon. Otherwise the label is only a hint. */
  hasLabel?: boolean;
  /** Hides the label in a narrow window. */
  isCompact?: boolean;
  /** State of the part of the window that the button shows or hides. */
  isExpanded?: boolean;
  onClick: () => void;
}

/** Button of a toolbar with an icon and a hint about its key combination. */
export function ToolButton({
  icon,
  label,
  shortcut,
  hasLabel,
  isCompact,
  isExpanded,
  onClick,
}: ToolButtonProps) {
  return (
    <button
      type="button"
      title={shortcut ? `${label} ${describeShortcut(shortcut)}` : label}
      aria-label={label}
      aria-expanded={isExpanded}
      onClick={onClick}
      className={`${TOOL_BUTTON} aria-expanded:bg-hover aria-expanded:text-foreground`}
    >
      <Icon name={icon} />
      {hasLabel && (
        <span className={isCompact ? "max-md:hidden" : undefined}>{label}</span>
      )}
    </button>
  );
}
