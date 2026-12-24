/**
 * @see https://v2.tauri.app/develop/calling-rust/
 * @see https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code
 */
import { invoke } from "@tauri-apps/api/core";
import { type KeyboardEvent, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { ThemeField } from "@/components/ThemeField";
import { listKeys } from "@/lib/shortcuts";
import { useStore } from "@/lib/store";
import { SyncSection } from "~/components/SyncSection";
import { errorText, texts } from "~/lib/messages";
import { checkUpdates, deleteData } from "~/lib/settings-actions";
import { refreshStatus, status as appStatus } from "~/lib/status";
import { dialog } from "~/lib/window-stores";

/** Codes of the modifier keys. */
const MODIFIER_CODE = /^(Control|Alt|Shift|Meta)(Left|Right)$/;

/** Settings: the sync, the color theme, the global key, the launch at login, the updates and the data. */
export function SettingsDialog() {
  const status = useStore(appStatus);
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
    await refreshStatus();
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

  if (!status) {
    return null;
  }

  const close = () => dialog.set(null);

  return (
    <Dialog
      title={texts.settings}
      isWide
      focusesTitle
      onClose={() => {
        if (!isRecording) {
          close();
        }
      }}
    >
      <div onKeyDownCapture={record} className="ui-settings">
        <SyncSection status={status} />
        <ThemeField />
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
              title={listKeys("update")[0]}
              onClick={checkUpdates}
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
          onClick={close}
          className="ui-button ui-button-secondary"
        >
          {texts.close}
        </button>
        <button
          type="button"
          onClick={() => void deleteData()}
          className="ui-button ui-button-quiet ml-auto text-danger"
        >
          {texts.deleteData}
        </button>
      </div>
    </Dialog>
  );
}
