/** Folder of notes. */
export interface Folder {
  /** Path inside the opened folder. */
  id: string;
  parentId: string | null;
  name: string;
}

/** Note in the list. */
export interface NoteSummary {
  /** Path of the file inside the opened folder. */
  id: string;
  folderId: string | null;
  title: string;
}

/** Contents of the opened folder. */
export interface Contents {
  folders: Folder[];
  notes: NoteSummary[];
  tables: NoteSummary[];
  /** Paths of the pictures. */
  pictures: string[];
}

/** Search result. */
export interface FoundNote {
  path: string;
  excerpt: string;
}
