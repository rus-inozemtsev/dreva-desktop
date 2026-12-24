import { Dialog } from "@/components/Dialog";
import { texts } from "@/lib/messages";
import { ACTION_BUTTON, DANGER_BUTTON, TOOL_BUTTON } from "@/lib/styles";

/** Question to the user. */
export interface Question {
  title: string;
  text?: string;
  /** Name of the main answer. */
  confirm: string;
  /** True if the main answer deletes something. */
  isDangerous?: boolean;
  /** Name of the other answer. Without it, the user can only confirm or cancel. */
  decline?: string;
}

/** Properties of the dialog with a question. */
interface ChoiceDialogProps {
  question: Question;
  /** Handles the answer. It is null if the user cancels the action. */
  onAnswer: (answer: boolean | null) => void;
}

/** Dialog that asks the user to choose an answer. */
export function ChoiceDialog({ question, onAnswer }: ChoiceDialogProps) {
  const { title, text, confirm, decline, isDangerous } = question;
  return (
    <Dialog title={title} onClose={() => onAnswer(null)}>
      {text && <p className="mt-3">{text}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => onAnswer(true)}
          className={isDangerous ? DANGER_BUTTON : ACTION_BUTTON}
        >
          {confirm}
        </button>
        {decline && (
          <button
            type="button"
            onClick={() => onAnswer(false)}
            className={TOOL_BUTTON}
          >
            {decline}
          </button>
        )}
        <button
          type="button"
          onClick={() => onAnswer(null)}
          className={TOOL_BUTTON}
        >
          {texts.cancel}
        </button>
      </div>
    </Dialog>
  );
}
