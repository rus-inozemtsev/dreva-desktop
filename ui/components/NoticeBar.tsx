import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { texts } from "@/lib/messages";
import { HEADER_BUTTON } from "@/lib/styles";

/** Properties of a message under the header. */
interface NoticeBarProps {
  text: string;
  isError?: boolean;
  /** Buttons next to the text. */
  children?: ReactNode;
  onClose: () => void;
}

/** Message under the header of the window. */
export function NoticeBar({
  text,
  isError,
  children,
  onClose,
}: NoticeBarProps) {
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex min-h-10 shrink-0 items-center gap-2 border-y border-line bg-surface py-1 pr-2 pl-4 text-sm select-text ${isError ? "text-danger" : ""}`}
    >
      <span>{text}</span>
      {children}
      <button
        type="button"
        aria-label={texts.close}
        title={texts.close}
        onClick={onClose}
        className={`ml-auto ${HEADER_BUTTON}`}
      >
        <Icon name="close" />
      </button>
    </div>
  );
}
