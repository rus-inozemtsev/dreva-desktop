/**
 * @see https://developer.mozilla.org/en-US/docs/Web/API/HTML_Drag_and_Drop_API
 */
import { type ReactNode, useState } from "react";
import { allowDrop, type DroppedItem, readDrop, startDrag } from "@/lib/drag";
import { treeItem } from "@/lib/list-keys";

/** Properties of a button of the tree. */
interface TreeButtonProps {
  /** Folder or note that the button stands for. */
  item: DroppedItem;
  isCurrent?: boolean;
  /** True for the folder in which new notes appear. */
  isSelected?: boolean;
  isExpanded?: boolean;
  /** Shows or hides the contents of the folder. */
  onExpand?: (isExpanded: boolean) => void;
  onSelect: () => void;
  /** Handles an item that is dropped on the button. Without it nothing can be dropped. */
  onDropItem?: (item: DroppedItem) => void;
  children: ReactNode;
}

/** Folder or note of the tree that can be dragged. */
export function TreeButton({
  item,
  isCurrent,
  isSelected,
  isExpanded,
  onExpand,
  onSelect,
  onDropItem,
  children,
}: TreeButtonProps) {
  const [isTarget, setIsTarget] = useState(false);
  return (
    <button
      type="button"
      aria-current={isCurrent ? "page" : undefined}
      aria-expanded={isExpanded}
      data-list-item
      {...treeItem(item)}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          onExpand?.(event.key === "ArrowRight");
        }
      }}
      draggable
      onDragStart={(event) => startDrag(event, item)}
      onDragOver={(event) => {
        if (onDropItem) {
          event.stopPropagation();
          setIsTarget(allowDrop(event));
        }
      }}
      onDragLeave={() => setIsTarget(false)}
      onDrop={(event) => {
        if (onDropItem) {
          event.stopPropagation();
          setIsTarget(false);
          const dropped = readDrop(event);
          if (dropped) {
            onDropItem(dropped);
          }
        }
      }}
      className={`flex w-full min-w-0 items-center gap-1.5 rounded-control px-2 py-1 text-left text-sm outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-foreground/30 focus-visible:ring-inset aria-[current=page]:bg-line/60 ${isSelected ? "bg-hover" : ""} ${isTarget ? "ring-2 ring-foreground" : ""}`}
    >
      {children}
    </button>
  );
}
