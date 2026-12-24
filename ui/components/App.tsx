/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/develop/calling-frontend/
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useEffectEvent, useState } from "react";
import { ChoiceDialog, type Question } from "@/components/ChoiceDialog";
import { NoticeBar } from "@/components/NoticeBar";
import { SettingsDialog } from "@/components/SettingsDialog";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { UndoNotice } from "@/components/UndoNotice";
import { Welcome } from "@/components/Welcome";
import { Workspace } from "@/components/Workspace";
import { errorText, texts, withKeys } from "@/lib/messages";
import { finishNaming } from "@/lib/note-naming";
import { forgetAll, saveAll } from "@/lib/note-session";
import { titleOf } from "@/lib/paths";
import { finishRemoval } from "@/lib/removal";
import { useShortcuts } from "@/lib/shortcuts";
import { loadStatus, type Status } from "@/lib/status";

/** Event that the library of the updates sends before the app restarts. */
const RESTART_EVENT = "plotno-updater:before-restart";

/** Details of the event about the restart. */
interface RestartDetail {
  /** Delays the restart until the promise is settled and cancels it if the result is false. */
  waitUntil: (task: Promise<boolean>) => void;
}

/** Question that waits for an answer. */
interface PendingQuestion {
  question: Question;
  answer: (answer: boolean | null) => void;
}

/** Message under the header. */
export interface Notice {
  text: string;
  isError?: boolean;
}

/** Window with all notes: the choice of a folder or the notes of the opened one. */
export function App() {
  const [root, setRoot] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pending, setPending] = useState<PendingQuestion | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [dialog, setDialog] = useState<"settings" | "sync" | "keys" | null>(
    null,
  );

  const showError = (cause: unknown) =>
    setNotice({ text: errorText(cause), isError: true });

  /** Loads the state of the app again and returns it. */
  const refreshStatus = async () => {
    const next = await loadStatus();
    setStatus(next);
    return next;
  };

  /** Asks the user a question and waits for the answer. */
  const ask = (question: Question) =>
    new Promise<boolean | null>((resolve) => {
      setPending({
        question,
        answer: (answer) => {
          setPending(null);
          resolve(answer);
        },
      });
    });

  /**
   * Prepares the notes for the end of the work with the folder.
   *
   * - finishes the deletion that can still be undone
   * - names and saves all notes
   * - if it is impossible, asks whether to lose the unsaved text
   */
  const canLeave = async (confirm: string) => {
    await finishRemoval();
    await finishNaming();
    const unsaved = await saveAll();
    if (unsaved.length === 0) {
      return true;
    }
    await invoke("show_notes");
    return ask({
      title: texts.unsavedTitle,
      text: unsaved.map(titleOf).join(", "),
      confirm,
      isDangerous: true,
    });
  };

  const chooseFolder = async () => {
    setNotice(null);
    try {
      const path = await invoke<string | null>("choose_folder");
      if (path && (await canLeave(texts.openAnyway))) {
        const opened = await invoke<string>("open_folder", { path });
        forgetAll();
        setRoot(opened);
      }
    } catch (cause) {
      showError(cause);
    }
  };

  /** Opens the folder that the app offers before the first choice. */
  const openDefaultFolder = async () => {
    setNotice(null);
    try {
      setRoot(await invoke<string>("open_default_folder"));
    } catch (cause) {
      showError(cause);
    }
  };

  /** Signs the user in through the browser. */
  const signIn = async () => {
    await invoke("sign_in");
    await refreshStatus();
  };

  /** Signs the user out, or in if the user is signed out. */
  const toggleAccount = async () => {
    if (status?.isSignedIn) {
      try {
        await invoke("sign_out");
      } finally {
        await refreshStatus();
      }
    } else {
      await signIn();
    }
  };

  /** Changes the account and shows the result under the header. */
  const toggleAccountWithNotice = async () => {
    const isSignedIn = status?.isSignedIn;
    setNotice(isSignedIn ? null : { text: texts.signingIn });
    try {
      await toggleAccount();
      setNotice({ text: isSignedIn ? texts.signedOut : texts.signedIn });
    } catch (cause) {
      showError(cause);
    }
  };

  /** Looks for a new version. The library of the updates shows the result. */
  const checkUpdates = () => void invoke("plugin:plotno-updater|check");

  /** Deletes the data of the app after a question. The notes stay. */
  const deleteData = async () => {
    const isAccepted = await ask({
      title: texts.deleteDataTitle,
      text: texts.deleteDataText,
      confirm: texts.deleteData,
      isDangerous: true,
    });
    if (isAccepted && (await canLeave(texts.quitAnyway))) {
      setDialog(null);
      try {
        localStorage.clear();
        await invoke("delete_data");
      } catch (cause) {
        showError(cause);
      }
    }
  };

  const prepareRestart = useEffectEvent(
    async () => !pending && (await canLeave(texts.updateAnyway)) === true,
  );

  const requestSettings = useEffectEvent(async () => {
    await invoke("show_notes");
    if (!pending) {
      setDialog("settings");
    }
  });

  const quit = useEffectEvent(async () => {
    if (!pending && (await canLeave(texts.quitAnyway))) {
      await invoke("quit");
    }
  });

  const start = useEffectEvent(async () => {
    const { hasShortcut, shortcut } = await refreshStatus();
    if (!hasShortcut) {
      setNotice({ text: withKeys(texts.noShortcut, shortcut) });
    }
  });

  useEffect(() => {
    invoke<string | null>("restore_folder")
      .then(setRoot, () => setNotice({ text: texts.folderGone, isError: true }))
      .finally(() => setIsLoading(false));
    start().catch(() => undefined);
    const listeners = [
      listen("quit-requested", () => void quit()),
      listen("settings-requested", () => void requestSettings()),
    ];
    const saveBeforeRestart = (event: Event) => {
      const { detail } = event as CustomEvent<RestartDetail>;
      detail.waitUntil(prepareRestart());
    };
    window.addEventListener(RESTART_EVENT, saveBeforeRestart);
    return () => {
      window.removeEventListener(RESTART_EVENT, saveBeforeRestart);
      for (const unlisten of listeners) {
        void unlisten.then((stop) => stop());
      }
    };
  }, []);

  useShortcuts({
    settings: () => setDialog("settings"),
    help: () => setDialog("keys"),
    account: () => void toggleAccountWithNotice(),
    update: checkUpdates,
    site: () => void invoke("open_site").catch(showError),
  });

  if (isLoading) {
    return null;
  }

  const notices = (
    <>
      {notice && (
        <NoticeBar
          text={notice.text}
          isError={notice.isError}
          onClose={() => setNotice(null)}
        />
      )}
    </>
  );

  return (
    <>
      {root === null ? (
        <Welcome
          keys={status?.hasShortcut ? status.shortcut : ""}
          notices={notices}
          defaultFolder={status?.defaultFolder ?? ""}
          onChoose={() => void chooseFolder()}
          onContinue={() => void openDefaultFolder()}
        />
      ) : (
        <Workspace
          key={root}
          root={root}
          notices={notices}
          onNotice={setNotice}
          ask={ask}
          isSignedIn={status?.isSignedIn ?? false}
          onSignIn={signIn}
          hasSync={dialog === "sync"}
          onOpenDialog={setDialog}
          onChooseFolder={() => void chooseFolder()}
        />
      )}
      <UndoNotice />
      {dialog === "keys" && (
        <ShortcutsDialog
          keys={status?.hasShortcut ? status.shortcut : ""}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "settings" && status && (
        <SettingsDialog
          status={status}
          root={root}
          onChange={async () => void (await refreshStatus())}
          onToggleAccount={toggleAccount}
          onSync={() => setDialog("sync")}
          onUpdate={checkUpdates}
          onDeleteData={() => void deleteData()}
          onClose={() => setDialog(null)}
        />
      )}
      {pending && (
        <ChoiceDialog question={pending.question} onAnswer={pending.answer} />
      )}
    </>
  );
}
