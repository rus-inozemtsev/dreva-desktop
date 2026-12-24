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
import { describeShortcut, useShortcuts } from "@/lib/shortcuts";
import { loadStatus, type Status } from "@/lib/status";
import { HEADER_BUTTON } from "@/lib/styles";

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
  const [newVersion, setNewVersion] = useState<string | null>(null);
  const [isUpdateHidden, setIsUpdateHidden] = useState(false);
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

  /**
   * Installs a new version.
   *
   * - looks for a new version if none is known
   * - asks the user and saves the notes
   * - installs the version and restarts the app
   */
  const update = async () => {
    if (pending) {
      return;
    }
    setDialog(null);
    setNotice(null);
    try {
      const version =
        newVersion ?? (await invoke<string | null>("find_update"));
      setNewVersion(version);
      if (!version) {
        setNotice({ text: texts.upToDate });
        return;
      }
      const isAccepted = await ask({
        title: `${texts.updateTitle}: ${version}`,
        text: texts.updateText,
        confirm: texts.install,
      });
      if (isAccepted && (await canLeave(texts.updateAnyway))) {
        setNotice({ text: texts.updating });
        await invoke("install_update");
      }
    } catch (cause) {
      showError(cause);
    }
  };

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

  const requestUpdate = useEffectEvent(async () => {
    await invoke("show_notes");
    await update();
  });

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
    invoke<string | null>("find_update").then(setNewVersion, () => undefined);
    const listeners = [
      listen("quit-requested", () => void quit()),
      listen("update-requested", () => void requestUpdate()),
      listen("settings-requested", () => void requestSettings()),
      listen<string>("update-found", ({ payload }) => setNewVersion(payload)),
    ];
    return () => {
      for (const unlisten of listeners) {
        void unlisten.then((stop) => stop());
      }
    };
  }, []);

  useShortcuts({
    settings: () => setDialog("settings"),
    help: () => setDialog("keys"),
    account: () => void toggleAccountWithNotice(),
    update: () => void update(),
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
      {newVersion && !isUpdateHidden && (
        <NoticeBar
          text={`${texts.newVersion} ${newVersion}`}
          onClose={() => setIsUpdateHidden(true)}
        >
          <button
            type="button"
            title={describeShortcut("update")}
            onClick={() => void update()}
            className={`text-foreground! underline underline-offset-4 ${HEADER_BUTTON}`}
          >
            {texts.update}
          </button>
        </NoticeBar>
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
          keys={status?.shortcut ?? ""}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "settings" && status && (
        <SettingsDialog
          status={status}
          root={root}
          newVersion={newVersion}
          onChange={async () => void (await refreshStatus())}
          onToggleAccount={toggleAccount}
          onSync={() => setDialog("sync")}
          onUpdate={() => void update()}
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
