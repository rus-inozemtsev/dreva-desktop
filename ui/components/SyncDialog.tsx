/**
 * @see https://react.dev/reference/react/useState
 */
import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { useContents } from "@/lib/contents";
import { useStore } from "@/lib/store";
import { LINK_BUTTON } from "@/lib/styles";
import { open } from "@/lib/workspace";
import { signIn } from "~/lib/account-actions";
import { errorText, texts } from "~/lib/messages";
import { status as appStatus } from "~/lib/status";
import {
  describeSync,
  disableSync,
  enableSync,
  explainFailure,
  isConflict,
  runSync,
  type SyncStatus,
  syncStatus,
} from "~/lib/sync";
import { dialog } from "~/lib/window-stores";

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
      return explainFailure(status.error);
  }
}

/** Dialog that shows the state of the synchronization and turns it on or off. */
export function SyncDialog() {
  const status = useStore(syncStatus);
  const contents = useContents();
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

  const conflicts = [...contents.notes, ...contents.tables].filter(
    ({ title }) => isConflict(title),
  );

  /** Turns on the synchronization. Signs the user in if it is needed. */
  const enable = async () => {
    if (!appStatus.get()?.isSignedIn) {
      await signIn();
    }
    await enableSync();
  };

  /** Signs the user in and continues the synchronization. */
  const resume = async () => {
    await signIn();
    await runSync(false);
  };

  const close = () => dialog.set(null);

  const report = status.state === "done" ? status.report : null;
  const isSignedOut = status.state === "failed" && status.error === "signedOut";

  /** Main action for the state. */
  const [label, action] = report?.deletions
    ? [texts.syncRestore, enable]
    : isSignedOut
      ? [texts.signIn, resume]
      : status.state === "off"
        ? [texts.syncOn, enable]
        : [
            status.state === "failed" ? texts.retry : texts.syncNow,
            () => runSync(false),
          ];

  return (
    <Dialog
      title={status.state === "off" ? texts.syncOff : describeSync(status)}
      onClose={close}
    >
      <p>{explain(status)}</p>
      {status.state !== "off" && conflicts.length > 0 && (
        <section className="mt-4">
          <p>{texts.syncConflicts}</p>
          <ul className="max-h-32 overflow-y-auto">
            {conflicts.map(({ id, title }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => {
                    close();
                    void open(id);
                  }}
                  className={`text-left ${LINK_BUTTON}`}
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
        <p role="alert" className="ui-error mt-4">
          {error}
        </p>
      )}
      <div className="ui-dialog-buttons">
        <button
          type="button"
          onClick={close}
          className="ui-button ui-button-quiet"
        >
          {texts.close}
        </button>
        {status.state !== "off" && (
          <button
            type="button"
            onClick={() => void run(disableSync)}
            className="ui-button ui-button-quiet"
          >
            {texts.stopSync}
          </button>
        )}
        <button
          type="button"
          data-focused
          disabled={isBusy}
          onClick={() => void run(action)}
          className={`ui-button ${report?.deletions ? "ui-button-secondary" : "ui-button-primary"}`}
        >
          {label}
        </button>
        {report?.deletions && (
          <button
            type="button"
            onClick={() => void run(() => runSync(true))}
            className="ui-button ui-button-danger"
          >
            {texts.syncDelete}
          </button>
        )}
      </div>
    </Dialog>
  );
}
