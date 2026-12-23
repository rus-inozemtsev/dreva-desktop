/**
 * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
 */
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";

/** Properties of the dialog. */
interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Moves the focus between the buttons of a dialog with the arrow keys. */
function moveBetweenButtons(event: KeyboardEvent<HTMLElement>): void {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  const current = buttons.indexOf(event.target as HTMLButtonElement);
  if (step && current !== -1) {
    event.preventDefault();
    buttons[(current + step + buttons.length) % buttons.length]?.focus();
  }
}

/** Modal dialog that closes with Escape. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={moveBetweenButtons}
      className="m-auto w-full max-w-md rounded-2xl bg-background p-6 text-foreground backdrop:bg-foreground/30"
    >
      <h2 className="text-2xl">{title}</h2>
      {children}
    </dialog>
  );
}
