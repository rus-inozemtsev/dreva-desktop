import { Tree } from "@/components/Tree";
import { texts } from "@/lib/messages";
import { describeShortcut, useShortcuts } from "@/lib/shortcuts";
import { PRIMARY_BUTTON } from "@/lib/styles";

/** Properties of the first page. */
interface WelcomeProps {
  error: string;
  onChoose: () => void;
}

/** Page that asks the user to choose a folder with notes. */
export function Welcome({ error, onChoose }: WelcomeProps) {
  useShortcuts({ openFolder: onChoose });
  return (
    <main
      data-tauri-drag-region
      className="flex h-screen flex-col items-center justify-center gap-4 p-10 text-center"
    >
      <Tree className="size-28" isAnimated={false} />
      <h1 className="mt-2 text-3xl">{texts.welcome}</h1>
      <p className="max-w-md text-pretty text-muted">{texts.welcomeText}</p>
      <button
        type="button"
        autoFocus
        onClick={onChoose}
        className={`mt-3 ${PRIMARY_BUTTON}`}
      >
        {texts.chooseFolder}
        <span className="ml-2 font-normal opacity-60">
          {describeShortcut("openFolder")}
        </span>
      </button>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </main>
  );
}
