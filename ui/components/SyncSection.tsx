/**
 * @see https://react.dev/reference/react/useEffectEvent
 */
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { useStore } from "@/lib/store";
import { listKeys } from "@/lib/shortcuts";
import { useShortcuts } from "@/lib/use-shortcuts";
import { toggleAccount } from "~/lib/account-actions";
import { errorText, texts } from "~/lib/messages";
import { refreshStatus, type Status } from "~/lib/status";
import {
  describeSync,
  describeTime,
  disableSync,
  explainFailure,
  runSync,
  syncStatus,
} from "~/lib/sync";
import { dialog, root } from "~/lib/window-stores";

/** Scheme at the start of an address. */
const SCHEME = /^https?:\/\//;

/** Path of the home folder at the start of a path. */
const HOME = /^\/Users\/[^/]+/;

/** Properties of the section about the synchronization. */
interface SyncSectionProps {
  status: Status;
}

/** Name of a value and the value. In a narrow window the value is under its name. */
function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-x-4 sm:flex-row sm:justify-between">
      <dt className="shrink-0 text-muted">{name}</dt>
      <dd className="min-w-0 break-words sm:text-right">{children}</dd>
    </div>
  );
}

/** Section of the settings that shows with what the notes are synchronized. */
export function SyncSection({ status }: SyncSectionProps) {
  const folder = useStore(root);
  const sync = useStore(syncStatus);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { isSignedIn, profile } = status;
  const isOn = isSignedIn && sync.state !== "off";
  const failure = isOn && sync.state === "failed" ? sync.error : null;
  const hasDetails =
    failure === "otherAccount" ||
    (sync.state === "done" &&
      (sync.report.deletions !== null || sync.report.skipped.length > 0));
  const name = profile?.name?.trim();

  const refresh = useEffectEvent(() => void refreshStatus());
  useEffect(() => refresh(), [sync.state, sync.syncedAt]);

  /** Runs an action and shows its error. */
  const attempt = async (action: () => Promise<unknown>) => {
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(errorText(cause));
    }
    setMessage("");
  };

  const changeAccount = () => {
    setMessage(isSignedIn ? "" : texts.signingIn);
    void attempt(toggleAccount);
  };

  useShortcuts({ account: changeAccount }, { isInDialog: true });

  const alert = error || (failure && explainFailure(failure));

  return (
    <section>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h3>{texts.syncTitle}</h3>
        {isSignedIn && (
          <p role="status" className="text-muted">
            {isOn ? describeSync(sync) : texts.turnedOff}
          </p>
        )}
      </div>
      {isSignedIn ? (
        <dl className="flex flex-col gap-2">
          <Row name={texts.account}>
            {profile ? (
              <>
                {name && <p>{name}</p>}
                <p className={name ? "text-muted" : ""}>{profile.email}</p>
              </>
            ) : (
              texts.signedIn
            )}
          </Row>
          {folder !== null && (
            <Row name={texts.folderPath}>{folder.replace(HOME, "~")}</Row>
          )}
          <Row name={texts.server}>{status.server.replace(SCHEME, "")}</Row>
          {isOn && (
            <Row name={texts.lastSync}>
              {sync.syncedAt === null
                ? texts.notYet
                : describeTime(sync.syncedAt)}
            </Row>
          )}
        </dl>
      ) : (
        <div>
          <p>{texts.onlyHere}</p>
          <p className="text-xs text-muted">{message || texts.accountHint}</p>
        </div>
      )}
      {alert && (
        <p role="alert" className="ui-error">
          {alert}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {isOn && (
          <button
            type="button"
            disabled={sync.state === "syncing"}
            onClick={() => void attempt(() => runSync(false))}
            className="ui-button ui-button-secondary"
          >
            {failure ? texts.retry : texts.syncNow}
          </button>
        )}
        {isSignedIn && folder !== null && (!isOn || hasDetails) && (
          <button
            type="button"
            title={listKeys("sync")[0]}
            onClick={() => dialog.set("sync")}
            className={
              isOn
                ? "ui-button ui-button-quiet"
                : "ui-button ui-button-secondary"
            }
          >
            {isOn ? texts.details : texts.syncOn}
          </button>
        )}
        {isOn && (
          <button
            type="button"
            onClick={() => void attempt(disableSync)}
            className="ui-button ui-button-quiet"
          >
            {texts.stopSync}
          </button>
        )}
        <button
          type="button"
          onClick={changeAccount}
          className={
            isSignedIn
              ? "ui-button ui-button-quiet"
              : "ui-button ui-button-primary"
          }
        >
          {isSignedIn ? texts.signOut : texts.signIn}
          <kbd className="ui-key">{listKeys("account")[0]}</kbd>
        </button>
      </div>
    </section>
  );
}
