import { Dialog } from "@/components/Dialog";
import { formatColumn, type Property } from "@/lib/expressions";
import { texts } from "@/lib/messages";
import {
  isTitle,
  type KnownProperty,
  labelOf,
  listProperties,
} from "@/lib/table-data";

/** Properties of the dialog with the columns. */
interface ColumnsDialogProps {
  columns: Property[];
  known: KnownProperty[];
  labels: Map<string, string>;
  onChange: (columns: Property[]) => void;
  onClose: () => void;
}

/** Dialog that shows and hides the columns of a view. */
export function ColumnsDialog({
  columns,
  known,
  labels,
  onChange,
  onClose,
}: ColumnsDialogProps) {
  const isEqual = (first: Property, second: Property) =>
    (isTitle(first) && isTitle(second)) ||
    formatColumn(first).toLowerCase() === formatColumn(second).toLowerCase();
  const options = listProperties(known);
  const others = columns.filter(
    (column) => !options.some((option) => isEqual(option, column)),
  );
  return (
    <Dialog title={texts.columns} onClose={onClose}>
      <ul className="max-h-52 overflow-y-auto border-y border-line py-1 text-sm outline-none">
        {[...options, ...others].map((option, index) => {
          const isShown = columns.some((column) => isEqual(column, option));
          return (
            <li key={formatColumn(option)}>
              <label className="flex items-center gap-3 rounded-control px-2 py-1 hover:bg-hover">
                <input
                  type="checkbox"
                  className="ui-checkbox"
                  autoFocus={index === 0}
                  checked={isShown}
                  disabled={isShown && columns.length === 1}
                  onChange={() =>
                    onChange(
                      isShown
                        ? columns.filter((column) => !isEqual(column, option))
                        : [...columns, option],
                    )
                  }
                />
                {labelOf(option, labels)}
              </label>
            </li>
          );
        })}
      </ul>
      <div className="ui-dialog-buttons">
        <button
          type="button"
          onClick={onClose}
          className="ui-button ui-button-primary"
        >
          {texts.close}
        </button>
      </div>
    </Dialog>
  );
}
