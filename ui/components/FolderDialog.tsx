import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { FolderSelect } from "@/components/FolderSelect";
import { errorText, texts } from "@/lib/messages";
import type { Folder } from "@/lib/types";

/** Values of the folder form. */
export interface FolderValues {
  name: string;
  parentId: string | null;
}

/** Properties of the folder form. */
interface FolderDialogProps {
  folders: Folder[];
  /** Folder to edit. Without it the form creates a folder. */
  folder?: Folder;
  /** Parent of a new folder. */
  parentId: string | null;
  onSave: (values: FolderValues) => Promise<void>;
  onClose: () => void;
}

/** Form that creates, renames or moves a folder. */
export function FolderDialog({
  folders,
  folder,
  parentId,
  onSave,
  onClose,
}: FolderDialogProps) {
  const [error, setError] = useState("");

  const submit = async (data: FormData) => {
    try {
      await onSave({
        name: String(data.get("name")).trim(),
        parentId: String(data.get("parentId")) || null,
      });
      onClose();
    } catch (cause) {
      setError(errorText(cause));
    }
  };

  return (
    <Dialog
      title={folder ? texts.editFolder : texts.newFolder}
      onClose={onClose}
    >
      <form
        className="flex flex-col gap-4"
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.metaKey) {
            event.preventDefault();
            event.currentTarget.requestSubmit();
          }
        }}
        onSubmit={(event) => {
          event.preventDefault();
          void submit(new FormData(event.currentTarget));
        }}
      >
        <label className="ui-label">
          {texts.name}
          <input
            name="name"
            required
            autoFocus
            pattern=".*\S.*"
            defaultValue={folder?.name}
            className="ui-field"
          />
        </label>
        <FolderSelect
          name="parentId"
          label={texts.parent}
          emptyLabel={texts.topLevel}
          folders={folders}
          value={folder ? folder.parentId : parentId}
          excludedId={folder?.id}
        />
        {error && (
          <p role="alert" className="ui-error">
            {error}
          </p>
        )}
        <div className="ui-dialog-buttons mt-2">
          <button type="submit" className="ui-button ui-button-primary">
            {texts.save}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ui-button ui-button-quiet"
          >
            {texts.cancel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
