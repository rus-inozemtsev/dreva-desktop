/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://v2.tauri.app/develop/calling-frontend/
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useEffect, useEffectEvent, useState } from "react";
import { ChoiceDialog, type Question } from "@/components/ChoiceDialog";
import { Welcome } from "@/components/Welcome";
import { Workspace } from "@/components/Workspace";
import { errorText, texts } from "@/lib/messages";
import { forgetAll, saveAll } from "@/lib/note-session";
import { titleOf } from "@/lib/paths";

/** Question that waits for an answer. */
interface PendingQuestion {
  question: Question;
  answer: (answer: boolean | null) => void;
}

/** Window with all notes: the choice of a folder or the notes of the opened one. */
export function App() {
  const [root, setRoot] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [newVersion, setNewVersion] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingQuestion | null>(null);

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

  /** Saves all notes. If it is impossible, asks whether to lose the unsaved text. */
  const canLeave = async (confirm: string) => {
    const unsaved = await saveAll();
    if (unsaved.length === 0) {
      return true;
    }
    await invoke("show_notes");
    return ask({
      title: texts.unsavedTitle,
      text: unsaved.map(titleOf).join(", "),
      confirm,
    });
  };

  const chooseFolder = async () => {
    setError("");
    try {
      const path = await invoke<string | null>("choose_folder");
      if (path && (await canLeave(texts.openAnyway))) {
        const opened = await invoke<string>("open_folder", { path });
        forgetAll();
        setRoot(opened);
      }
    } catch (cause) {
      setError(errorText(cause));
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
    setError("");
    try {
      const version =
        newVersion ?? (await invoke<string | null>("find_update"));
      setNewVersion(version);
      if (!version) {
        setError(texts.upToDate);
        return;
      }
      const isAccepted = await ask({
        title: `${texts.updateTitle}: ${version}`,
        text: texts.updateText,
        confirm: texts.install,
      });
      if (isAccepted && (await canLeave(texts.updateAnyway))) {
        setError(texts.updating);
        await invoke("install_update");
      }
    } catch (cause) {
      setError(errorText(cause));
    }
  };

  const requestUpdate = useEffectEvent(async () => {
    await invoke("show_notes");
    await update();
  });

  const quit = useEffectEvent(async () => {
    if (!pending && (await canLeave(texts.quitAnyway))) {
      await invoke("quit");
    }
  });

  useEffect(() => {
    invoke<string | null>("restore_folder")
      .then(setRoot, () => setError(texts.folderGone))
      .finally(() => setIsLoading(false));
    invoke<string | null>("find_update").then(setNewVersion, () => undefined);
    const listeners = [
      listen("quit-requested", () => void quit()),
      listen("update-requested", () => void requestUpdate()),
      listen<string>("update-found", ({ payload }) => setNewVersion(payload)),
    ];
    return () => {
      for (const unlisten of listeners) {
        void unlisten.then((stop) => stop());
      }
    };
  }, []);

  if (isLoading) {
    return null;
  }
  return (
    <>
      {root === null ? (
        <Welcome error={error} onChoose={() => void chooseFolder()} />
      ) : (
        <Workspace
          key={root}
          root={root}
          error={error}
          ask={ask}
          newVersion={newVersion}
          onUpdate={() => void update()}
          onChooseFolder={() => void chooseFolder()}
        />
      )}
      {pending && (
        <ChoiceDialog question={pending.question} onAnswer={pending.answer} />
      )}
    </>
  );
}
