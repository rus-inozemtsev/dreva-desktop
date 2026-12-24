/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code
 */
import { invoke } from "@tauri-apps/api/core";
import { type KeyboardEvent, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { errorText, texts } from "@/lib/messages";
import { describeShortcut } from "@/lib/shortcuts";
import type { Status } from "@/lib/status";
import { ACTION_BUTTON, KEY, OUTLINE_BUTTON, TOOL_BUTTON } from "@/lib/styles";
import { describeSync, useSync } from "@/lib/sync";

/** Codes of the modifier keys. */
const MODIFIER_CODE = /^(Control|Alt|Shift|Meta)(Left|Right)$/;

/** Properties of the settings. */
interface SettingsDialogProps {
  status: Status;
  /** Number of a new version of the app. */
  newVersion: string | null;
  /** Loads the state again. */
  onChange: () => Promise<void>;
  onToggleAccount: () => Promise<void>;
  /** Opens the state of the sync. Without an open folder it is not set. */
  onSync?: () => void;
  onUpdate: () => void;
  onDeleteData: () => void;
  onClose: () => void;
}

/** Settings: the global key, the launch at login, the account, the sync, the updates and the data. */
export function SettingsDialog({
  status,
  newVersion,
  onChange,
  onToggleAccount,
  onSync,
  onUpdate,
  onDeleteData,
  onClose,
}: SettingsDialogProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const sync = useSync();

  /** Runs a change, shows its error and loads the state again. */
  const change = async (run: () => Promise<unknown>) => {
    setError("");
    try {
      await run();
    } catch (cause) {
      setError(errorText(cause));
    }
    setMessage("");
    await onChange();
  };

  /**
   * Reads a new global key combination from a key press.
   *
   * - waits for a key that is not a modifier
   * - leaves the mode without a change if the key is Escape
   * - sends the combination to the app
   */
  const record = (event: KeyboardEvent) => {
    if (!isRecording) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (MODIFIER_CODE.test(event.code)) {
      return;
    }
    setIsRecording(false);
    if (event.code === "Escape") {
      return;
    }
    const keys = [
      event.ctrlKey && "Control",
      event.altKey && "Alt",
      event.shiftKey && "Shift",
      event.metaKey && "Super",
      event.code,
    ];
    void change(() =>
      invoke("set_shortcut", { shortcut: keys.filter(Boolean).join("+") }),
    );
  };

  return (
    <Dialog
      title={texts.settings}
      isWide
      onClose={() => {
        if (!isRecording) {
          onClose();
        }
      }}
    >
      <div
        onKeyDownCapture={record}
        className="my-4 divide-y divide-line border-y border-line *:flex *:min-h-14 *:items-center *:gap-3 *:py-2"
      >
        <section>
          <h3 className="flex-1">{texts.shortcuts.capture}</h3>
          <kbd className={KEY}>
            {isRecording ? texts.pressKeys : status.shortcut}
          </kbd>
          <button
            type="button"
            onClick={() => {
              setError("");
              setIsRecording(true);
            }}
            onBlur={() => setIsRecording(false)}
            className={OUTLINE_BUTTON}
          >
            {texts.changeKeys}
          </button>
        </section>
        <label>
          <span className="flex-1">{texts.launchAtLogin}</span>
          <input
            type="checkbox"
            checked={status.isLaunchedAtLogin}
            onChange={(event) => {
              const isEnabled = event.target.checked;
              void change(() => invoke("set_launch_at_login", { isEnabled }));
            }}
          />
        </label>
        <section>
          <div className="flex-1">
            <h3>{texts.account}</h3>
            <p className="text-xs text-muted">
              {message ||
                (status.isSignedIn ? texts.signedIn : texts.accountHint)}
            </p>
          </div>
          <button
            type="button"
            title={describeShortcut("account")}
            onClick={() => {
              setMessage(status.isSignedIn ? "" : texts.signingIn);
              void change(onToggleAccount);
            }}
            className={OUTLINE_BUTTON}
          >
            {status.isSignedIn ? texts.signOut : texts.signIn}
          </button>
        </section>
        {onSync && (
          <section>
            <div className="flex-1">
              <h3>{texts.folderSync}</h3>
              <p className="text-xs text-muted">
                {sync.status.state === "off"
                  ? texts.syncOff
                  : describeSync(sync.status)}
              </p>
            </div>
            <button
              type="button"
              title={describeShortcut("sync")}
              onClick={onSync}
              className={OUTLINE_BUTTON}
            >
              {texts.configure}
            </button>
          </section>
        )}
        <section>
          <div className="flex-1">
            <h3>
              {texts.version} {status.version}
            </h3>
            {newVersion && (
              <p className="text-xs text-muted">
                {texts.newVersion} {newVersion}
              </p>
            )}
          </div>
          <button
            type="button"
            title={describeShortcut("update")}
            onClick={onUpdate}
            className={OUTLINE_BUTTON}
          >
            {newVersion ? texts.update : texts.checkUpdates}
          </button>
        </section>
      </div>
      {error && (
        <p role="alert" className="mb-4 text-danger">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className={ACTION_BUTTON}
        >
          {texts.close}
        </button>
        <button
          type="button"
          onClick={onDeleteData}
          className={`ml-auto text-danger! ${TOOL_BUTTON}`}
        >
          {texts.deleteData}
        </button>
      </div>
    </Dialog>
  );
}
