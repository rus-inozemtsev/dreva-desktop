import { TreeButton } from "@/components/TreeButton";
import type { DroppedItem } from "@/lib/drag";
import { isTable } from "@/lib/paths";
import type { Contents, Folder, NoteSummary } from "@/lib/types";

/** Folders and notes of one parent. */
interface Branch {
  folders: Folder[];
  notes: NoteSummary[];
}

/** Folders and notes by their parents. */
export type Branches = Map<string | null, Branch>;

/** Groups the contents of the opened folder by their parents. */
export function groupByParent({ folders, notes, tables }: Contents): Branches {
  const branches: Branches = new Map();
  const branchOf = (parent: string | null) => {
    const branch = branches.get(parent) ?? { folders: [], notes: [] };
    branches.set(parent, branch);
    return branch;
  };
  for (const folder of folders) {
    branchOf(folder.parentId).folders.push(folder);
  }
  for (const note of [...tables, ...notes]) {
    branchOf(note.folderId).notes.push(note);
  }
  return branches;
}

/** Properties of the tree. */
interface NoteTreeProps {
  branches: Branches;
  parentId?: string | null;
  /** Path of the open note. */
  noteId: string | null;
  /** Path of the folder in which new notes appear. */
  folderId: string | null;
  openFolders: Set<string>;
  onToggleFolder: (id: string, isOpen: boolean) => void;
  onOpenNote: (id: string) => void;
  onSelectFolder: (id: string) => void;
  onDropItem: (item: DroppedItem, folderId: string) => void;
}

/** Properties of one folder of the tree. */
interface FolderNodeProps extends Omit<NoteTreeProps, "parentId"> {
  folder: Folder;
}

/** Folder that shows or hides its contents. */
function FolderNode({ folder, ...tree }: FolderNodeProps) {
  const isOpen = tree.openFolders.has(folder.id);
  return (
    <li>
      <TreeButton
        item={{ kind: "folder", id: folder.id }}
        isExpanded={isOpen}
        onExpand={(next) => tree.onToggleFolder(folder.id, next)}
        onSelect={() => {
          tree.onToggleFolder(folder.id, !isOpen);
          tree.onSelectFolder(folder.id);
        }}
        onDropItem={(item) => tree.onDropItem(item, folder.id)}
      >
        <svg
          viewBox="0 0 10 10"
          aria-hidden="true"
          className={`size-2.5 shrink-0 fill-none stroke-current stroke-2 text-muted ${isOpen ? "rotate-90" : ""}`}
        >
          <path d="M3 1l4 4-4 4" />
        </svg>
        <span
          className={`truncate font-heading font-semibold ${tree.folderId === folder.id ? "text-danger" : ""}`}
        >
          {folder.name}
        </span>
      </TreeButton>
      {isOpen && (
        <div className="ml-3 border-l border-line pl-2">
          <NoteTree {...tree} parentId={folder.id} />
        </div>
      )}
    </li>
  );
}

/** Folders and notes of one parent with everything inside them. */
export function NoteTree({ parentId = null, ...tree }: NoteTreeProps) {
  const branch = tree.branches.get(parentId);
  return (
    <ul>
      {branch?.folders.map((folder) => (
        <FolderNode key={folder.id} folder={folder} {...tree} />
      ))}
      {branch?.notes.map((note) => (
        <li key={note.id}>
          <TreeButton
            item={{ kind: "note", id: note.id }}
            isCurrent={tree.noteId === note.id}
            onSelect={() => tree.onOpenNote(note.id)}
          >
            {isTable(note.id) && (
              <svg
                viewBox="0 0 12 12"
                aria-hidden="true"
                className="size-3 shrink-0 fill-none stroke-current text-muted"
              >
                <path d="M1 1.5h10v9H1zM1 4.5h10M5 4.5v6" />
              </svg>
            )}
            <span className="truncate">{note.title}</span>
          </TreeButton>
        </li>
      ))}
    </ul>
  );
}
