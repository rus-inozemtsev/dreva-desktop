import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { errorText, texts } from "@/lib/messages";
import { PRIMARY_BUTTON, TEXT_BUTTON } from "@/lib/styles";
import { describeSync, type SyncStatus } from "@/lib/sync";
import type { NoteSummary } from "@/lib/types";

/** Properties of the dialog about the synchronization. */
interface SyncDialogProps {
  status: SyncStatus;
  /** Notes that keep the local texts after conflicts. */
  conflicts: NoteSummary[];
  onEnable: () => Promise<void>;
  onSignIn: () => Promise<void>;
  onDisable: () => Promise<void>;
  onRun: (allowsDeletions: boolean) => Promise<void>;
  onOpen: (path: string) => void;
  onClose: () => void;
}

/** Returns the explanation of the state. */
function explain(status: SyncStatus): string {
  switch (status.state) {
    case "off":
      return texts.syncAbout;
    case "syncing":
      return texts.syncing;
    case "done": {
      const { deletions } = status.report;
      return deletions
        ? `${texts.syncDeletions} ${deletions.local} / ${deletions.remote}`
        : texts.syncDone;
    }
    case "failed":
      return status.error === "signedOut"
        ? texts.signedOutSync
        : errorText(status.error);
  }
}

/** Dialog that shows the state of the synchronization and turns it on or off. */
export function SyncDialog({
  status,
  conflicts,
  onEnable,
  onSignIn,
  onDisable,
  onRun,
  onOpen,
  onClose,
}: SyncDialogProps) {
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  /** Runs an action and shows its error. */
  const run = async (action: () => Promise<void>) => {
    setError("");
    setIsBusy(true);
    try {
      await action();
    } catch (cause) {
      setError(errorText(cause));
    }
    setIsBusy(false);
  };

  const report = status.state === "done" ? status.report : null;
  const isSignedOut = status.state === "failed" && status.error === "signedOut";

  /** Main action for the state. */
  const [label, action] = report?.deletions
    ? [texts.syncRestore, onEnable]
    : isSignedOut
      ? [texts.signIn, onSignIn]
      : status.state === "off"
        ? [texts.syncOn, onEnable]
        : [texts.syncNow, () => onRun(false)];

  return (
    <Dialog
      title={status.state === "off" ? texts.syncOff : describeSync(status)}
      onClose={onClose}
    >
      <p className="mt-3">{explain(status)}</p>
      {status.state !== "off" && conflicts.length > 0 && (
        <section className="mt-4">
          <p>{texts.syncConflicts}</p>
          <ul className="max-h-32 overflow-y-auto">
            {conflicts.map(({ id, title }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onOpen(id)}
                  className="text-left text-danger outline-none hover:underline focus-visible:underline"
                >
                  {title}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {report && report.skipped.length > 0 && (
        <section className="mt-4">
          <p>{texts.syncSkipped}</p>
          <ul className="max-h-32 overflow-y-auto text-muted">
            {report.skipped.map((path) => (
              <li key={path}>{path}</li>
            ))}
          </ul>
        </section>
      )}
      {error && (
        <p role="alert" className="mt-4 text-danger">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          autoFocus
          disabled={isBusy}
          onClick={() => void run(action)}
          className={PRIMARY_BUTTON}
        >
          {label}
        </button>
        {report?.deletions && (
          <button
            type="button"
            onClick={() => void run(() => onRun(true))}
            className={TEXT_BUTTON}
          >
            {texts.syncDelete}
          </button>
        )}
        {status.state !== "off" && (
          <button
            type="button"
            onClick={() => void run(onDisable)}
            className={TEXT_BUTTON}
          >
            {texts.stopSync}
          </button>
        )}
        <button type="button" onClick={onClose} className={TEXT_BUTTON}>
          {texts.close}
        </button>
      </div>
    </Dialog>
  );
}
