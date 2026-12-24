/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code
 */
import { invoke } from "@tauri-apps/api/core";
import { type KeyboardEvent, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { SyncSection } from "@/components/SyncSection";
import { errorText, texts } from "@/lib/messages";
import { describeShortcut } from "@/lib/shortcuts";
import type { Status } from "@/lib/status";

/** Codes of the modifier keys. */
const MODIFIER_CODE = /^(Control|Alt|Shift|Meta)(Left|Right)$/;

/** Properties of the settings. */
interface SettingsDialogProps {
  status: Status;
  /** Open folder. */
  root: string | null;
  /** Loads the state again. */
  onChange: () => Promise<void>;
  onToggleAccount: () => Promise<void>;
  /** Opens the state of the sync. */
  onSync: () => void;
  onUpdate: () => void;
  onDeleteData: () => void;
  onClose: () => void;
}

/** Settings: the sync, the global key, the launch at login, the updates and the data. */
export function SettingsDialog({
  status,
  root,
  onChange,
  onToggleAccount,
  onSync,
  onUpdate,
  onDeleteData,
  onClose,
}: SettingsDialogProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState("");

  /** Runs a change, shows its error and loads the state again. */
  const change = async (run: () => Promise<unknown>) => {
    setError("");
    try {
      await run();
    } catch (cause) {
      setError(errorText(cause));
    }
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
      focusesTitle
      onClose={() => {
        if (!isRecording) {
          onClose();
        }
      }}
    >
      <div onKeyDownCapture={record} className="ui-settings">
        <SyncSection
          status={status}
          root={root}
          onChange={onChange}
          onToggleAccount={onToggleAccount}
          onDetails={onSync}
        />
        <section>
          <h3>{texts.shortcuts.capture}</h3>
          <div className="flex flex-wrap items-center gap-3">
            <kbd className="ui-key">
              {isRecording ? texts.pressKeys : status.shortcut}
            </kbd>
            <button
              type="button"
              onClick={() => {
                setError("");
                setIsRecording(true);
              }}
              onBlur={() => setIsRecording(false)}
              className="ui-button ui-button-secondary"
            >
              {texts.changeKeys}
            </button>
          </div>
        </section>
        <section>
          <h3>{texts.launch}</h3>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={status.isLaunchedAtLogin}
              onChange={(event) => {
                const isEnabled = event.target.checked;
                void change(() => invoke("set_launch_at_login", { isEnabled }));
              }}
              className="ui-checkbox"
            />
            {texts.launchAtLogin}
          </label>
        </section>
        <section>
          <h3>{texts.version}</h3>
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-1 text-muted">{status.version}</p>
            <button
              type="button"
              title={describeShortcut("update")}
              onClick={onUpdate}
              className="ui-button ui-button-secondary"
            >
              {texts.checkUpdates}
            </button>
            <button
              type="button"
              onClick={() => void change(() => invoke("open_docs"))}
              className="ui-button ui-button-quiet"
            >
              {texts.docs}
            </button>
          </div>
        </section>
      </div>
      {error && (
        <p role="alert" className="ui-error mt-4">
          {error}
        </p>
      )}
      <div className="ui-dialog-buttons">
        <button
          type="button"
          onClick={onClose}
          className="ui-button ui-button-secondary"
        >
          {texts.close}
        </button>
        <button
          type="button"
          onClick={onDeleteData}
          className="ui-button ui-button-quiet ml-auto text-danger"
        >
          {texts.deleteData}
        </button>
      </div>
    </Dialog>
  );
}
