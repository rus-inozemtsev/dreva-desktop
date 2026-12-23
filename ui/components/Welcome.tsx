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
      className="flex h-screen flex-col items-center justify-center gap-6 p-10 text-center"
    >
      <Tree className="size-28" isAnimated={false} />
      <h1 className="text-3xl">{texts.welcome}</h1>
      <p className="max-w-md">{texts.welcomeText}</p>
      <button
        type="button"
        autoFocus
        onClick={onChoose}
        className={PRIMARY_BUTTON}
      >
        {texts.chooseFolder} {describeShortcut("openFolder")}
      </button>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </main>
  );
}
