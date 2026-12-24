import type { ReactNode } from "react";
import { Tree } from "@/components/Tree";
import { WindowHeader } from "@/components/WindowHeader";
import { texts, withKeys } from "@/lib/messages";
import { describeShortcut, useShortcuts } from "@/lib/shortcuts";
import { ACTION_BUTTON } from "@/lib/styles";

/** Properties of the first page. */
interface WelcomeProps {
  /** Global key combination of the quick note. */
  keys: string;
  /** Messages under the header. */
  notices: ReactNode;
  /** Path of the offered folder. */
  defaultFolder: string;
  onChoose: () => void;
  /** Opens the offered folder. */
  onContinue: () => void;
}

/** Page that asks the user to choose a folder with notes. */
export function Welcome({
  keys,
  notices,
  defaultFolder,
  onChoose,
  onContinue,
}: WelcomeProps) {
  useShortcuts({
    openFolder: onChoose,
    openDefaultFolder: defaultFolder ? onContinue : undefined,
  });
  return (
    <div className="flex h-screen flex-col">
      <WindowHeader />
      {notices}
      <main
        data-tauri-drag-region
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6 pb-16 text-center"
      >
        <Tree className="size-24" isAnimated={false} />
        <h1 className="mt-4 text-2xl">{texts.welcome}</h1>
        <p className="max-w-sm text-base text-pretty text-muted">
          {texts.welcomeText}
        </p>
        <button
          type="button"
          autoFocus
          onClick={onChoose}
          className={`mt-4 ${ACTION_BUTTON}`}
        >
          {texts.chooseFolder}
          <kbd
            aria-hidden="true"
            className="font-sans text-xs font-normal opacity-70"
          >
            {describeShortcut("openFolder")}
          </kbd>
        </button>
        {defaultFolder && (
          <button
            type="button"
            onClick={onContinue}
            className="group inline-flex max-w-full items-baseline gap-2 rounded-sm text-sm outline-none focus-visible:ring-3 focus-visible:ring-foreground/30"
          >
            <span className="min-w-0 border-b border-foreground/25 break-words group-hover:border-foreground">
              {texts.continueIn.replace("{folder}", () => defaultFolder)}
            </span>
            <kbd
              aria-hidden="true"
              className="font-sans text-xs font-normal text-muted"
            >
              {describeShortcut("openDefaultFolder")}
            </kbd>
          </button>
        )}
        {keys && (
          <p className="text-xs text-muted">
            {withKeys(texts.quickNoteHint, keys)}
          </p>
        )}
      </main>
    </div>
  );
}
