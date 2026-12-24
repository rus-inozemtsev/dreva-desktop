/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { useEffect } from "react";
import { FolderForm } from "@/components/FolderForm";
import { Notices } from "@/components/Notices";
import { Question } from "@/components/Question";
import { TextsProvider } from "@/components/TextsProvider";
import { COMMON_SHORTCUTS } from "@/lib/common-shortcuts";
import { useStore } from "@/lib/store";
import { useShortcuts } from "@/lib/use-shortcuts";
import { SettingsDialog } from "~/components/SettingsDialog";
import { ShortcutsDialog } from "~/components/ShortcutsDialog";
import { SyncDialog } from "~/components/SyncDialog";
import { Welcome } from "~/components/Welcome";
import { Workspace } from "~/components/Workspace";
import { toggleAccountWithNotice } from "~/lib/account-actions";
import { texts } from "~/lib/messages";
import { chooseFolder, showError } from "~/lib/open-folder";
import { checkUpdates } from "~/lib/settings-actions";
import { startWork } from "~/lib/start";
import { dialog, isStarted, root } from "~/lib/window-stores";

/** Window with all notes: the choice of a folder or the notes of the opened one. */
export function App() {
  const folder = useStore(root);
  const isReady = useStore(isStarted) || folder !== null;
  const current = useStore(dialog);

  useEffect(() => startWork(), []);

  useShortcuts({
    ...COMMON_SHORTCUTS,
    openFolder: () => void chooseFolder(),
    account: () => void toggleAccountWithNotice(),
    update: checkUpdates,
    site: () => void invoke("open_site").catch(showError),
  });

  if (!isReady) {
    return null;
  }

  return (
    <TextsProvider texts={texts}>
      {folder === null ? <Welcome /> : <Workspace />}
      {current === "keys" && <ShortcutsDialog />}
      {current === "settings" && <SettingsDialog />}
      {current === "sync" && folder !== null && <SyncDialog />}
      <FolderForm />
      <Question />
      <Notices />
    </TextsProvider>
  );
}
