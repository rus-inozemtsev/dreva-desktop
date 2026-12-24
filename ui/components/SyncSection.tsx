/**
 * @see https://react.dev/reference/react/useEffectEvent
 */
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import { errorText, texts } from "@/lib/messages";
import { describeShortcut, useShortcuts } from "@/lib/shortcuts";
import type { Status } from "@/lib/status";
import { ACTION_BUTTON, OUTLINE_BUTTON, TOOL_BUTTON } from "@/lib/styles";
import {
  describeSync,
  describeTime,
  explainFailure,
  useSync,
} from "@/lib/sync";

/** Scheme at the start of an address. */
const SCHEME = /^https?:\/\//;

/** Path of the home folder at the start of a path. */
const HOME = /^\/Users\/[^/]+/;

/** Properties of the section about the synchronization. */
interface SyncSectionProps {
  status: Status;
  /** Open folder. */
  root: string | null;
  /** Loads the state of the app again. */
  onChange: () => Promise<void>;
  onToggleAccount: () => Promise<void>;
  /** Opens the dialog with the conflicts, the skipped files and the deletions. */
  onDetails: () => void;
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
export function SyncSection({
  status,
  root,
  onChange,
  onToggleAccount,
  onDetails,
}: SyncSectionProps) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { status: sync, run, disable } = useSync();
  const { isSignedIn, profile } = status;
  const isOn = isSignedIn && sync.state !== "off";
  const failure = isOn && sync.state === "failed" ? sync.error : null;
  const hasDetails =
    failure === "otherAccount" ||
    (sync.state === "done" &&
      (sync.report.deletions !== null || sync.report.skipped.length > 0));
  const name = profile?.name?.trim();

  const refresh = useEffectEvent(() => void onChange());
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

  const toggleAccount = () => {
    setMessage(isSignedIn ? "" : texts.signingIn);
    void attempt(onToggleAccount);
  };

  useShortcuts({ account: toggleAccount }, { isInDialog: true });

  const alert = error || (failure && explainFailure(failure));

  return (
    <section className="my-4 flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h3 className="font-semibold">{texts.syncTitle}</h3>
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
          {root !== null && (
            <Row name={texts.folderPath}>{root.replace(HOME, "~")}</Row>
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
        <p role="alert" className="text-danger">
          {alert}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1">
        {isOn && (
          <button
            type="button"
            disabled={sync.state === "syncing"}
            onClick={() => void attempt(() => run(false))}
            className={OUTLINE_BUTTON}
          >
            {failure ? texts.retry : texts.syncNow}
          </button>
        )}
        {isSignedIn && root !== null && (!isOn || hasDetails) && (
          <button
            type="button"
            title={describeShortcut("sync")}
            onClick={onDetails}
            className={isOn ? TOOL_BUTTON : OUTLINE_BUTTON}
          >
            {isOn ? texts.details : texts.syncOn}
          </button>
        )}
        {isOn && (
          <button
            type="button"
            onClick={() => void attempt(disable)}
            className={TOOL_BUTTON}
          >
            {texts.stopSync}
          </button>
        )}
        <button
          type="button"
          onClick={toggleAccount}
          className={isSignedIn ? TOOL_BUTTON : ACTION_BUTTON}
        >
          {isSignedIn ? texts.signOut : texts.signIn}
          <kbd className="font-sans opacity-60">
            {describeShortcut("account")}
          </kbd>
        </button>
      </div>
    </section>
  );
}
