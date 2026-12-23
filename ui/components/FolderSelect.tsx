import { flattenTree } from "@/lib/folders";
import { FIELD } from "@/lib/styles";
import type { Folder } from "@/lib/types";

/** Indentation of one level of the tree. */
const INDENT = "\u00a0\u00a0\u00a0";

/** Properties of the folder list. */
interface FolderSelectProps {
  name: string;
  label: string;
  emptyLabel: string;
  folders: Folder[];
  value: string | null;
  /** Folder that is left out of the list with everything inside it. */
  excludedId?: string;
}

/** Drop-down list of the folder tree. */
export function FolderSelect({
  name,
  label,
  emptyLabel,
  folders,
  value,
  excludedId,
}: FolderSelectProps) {
  return (
    <label className="block space-y-1.5">
      <span className="block">{label}</span>
      <select name={name} defaultValue={value ?? ""} className={FIELD}>
        <option value="">{emptyLabel}</option>
        {flattenTree(folders, excludedId).map(({ folder, depth }) => (
          <option key={folder.id} value={folder.id}>
            {INDENT.repeat(depth)}
            {folder.name}
          </option>
        ))}
      </select>
    </label>
  );
}
