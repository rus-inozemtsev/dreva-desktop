import { Tree } from "@/components/Tree";
import { listKeys } from "@/lib/shortcuts";
import { useStore } from "@/lib/store";
import { useShortcuts } from "@/lib/use-shortcuts";
import { WindowHeader } from "~/components/WindowHeader";
import { texts, withKeys } from "~/lib/messages";
import { chooseFolder, openDefaultFolder } from "~/lib/open-folder";
import { status as appStatus } from "~/lib/status";

/** Page that asks the user to choose a folder with notes. */
export function Welcome() {
  const status = useStore(appStatus);
  const defaultFolder = status?.defaultFolder;
  const onChoose = () => void chooseFolder();
  const onContinue = () => void openDefaultFolder();
  useShortcuts({
    openDefaultFolder: defaultFolder ? onContinue : undefined,
  });
  return (
    <div className="flex h-screen flex-col">
      <WindowHeader />
      <main
        data-tauri-drag-region
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6 pb-16 text-center"
      >
        <Tree className="size-24 text-brand-text" />
        <h1 className="mt-4 text-2xl">{texts.welcome}</h1>
        <p className="max-w-sm text-base text-pretty text-muted">
          {texts.welcomeText}
        </p>
        <button
          type="button"
          autoFocus
          onClick={onChoose}
          className="ui-button ui-button-primary mt-4"
        >
          {texts.chooseFolder}
          <kbd aria-hidden="true" className="ui-key">
            {listKeys("openFolder")[0]}
          </kbd>
        </button>
        {defaultFolder && (
          <button
            type="button"
            onClick={onContinue}
            className="group inline-flex max-w-full items-center gap-2 rounded-sm text-sm outline-none focus-visible:ring-3 focus-visible:ring-foreground/30"
          >
            <span className="min-w-0 border-b border-foreground/25 break-words group-hover:border-foreground">
              {texts.continueIn.replace("{folder}", () => defaultFolder)}
            </span>
            <kbd aria-hidden="true" className="ui-key">
              {listKeys("openDefaultFolder")[0]}
            </kbd>
          </button>
        )}
        {status?.hasShortcut && (
          <p className="text-xs text-muted">
            {withKeys(texts.quickNoteHint, status.shortcut)}
          </p>
        )}
      </main>
    </div>
  );
}
