/**
 * @see https://codemirror.net/docs/guide/
 * @see https://codemirror.net/examples/autocompletion/
 * @see https://codemirror.net/examples/styling/
 * @see https://codemirror.net/docs/ref/#state.EditorState^lineSeparator
 */
import {
  autocompletion,
  type CompletionContext,
  type CompletionResult,
  completionKeymap,
} from "@codemirror/autocomplete";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { useEffect, useEffectEvent, useRef } from "react";

/** Styles of the Markdown syntax. */
const HIGHLIGHT = HighlightStyle.define([
  {
    tag: tags.heading,
    fontWeight: "600",
    fontFamily: "inherit",
  },
  { tag: tags.strong, fontWeight: "700" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  {
    tag: tags.monospace,
    fontFamily: "ui-monospace, monospace",
    fontSize: "var(--text-sm)",
  },
  {
    tag: [tags.link, tags.url],
    textDecoration: "underline",
    textDecorationColor:
      "color-mix(in oklab, var(--foreground) 30%, transparent)",
    textUnderlineOffset: "0.25em",
  },
  {
    tag: [tags.processingInstruction, tags.meta],
    color: "var(--muted)",
  },
]);

/** Styles of the editor. */
const THEME = EditorView.theme({
  "&": { fontSize: "inherit" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily: "inherit",
    lineHeight: "var(--leading-relaxed)",
  },
  ".cm-content": { padding: "0", minHeight: "calc(var(--spacing) * 80)" },
  ".cm-line": { padding: "0" },
  ".cm-placeholder": { color: "var(--muted)" },
  ".cm-tooltip.cm-tooltip-autocomplete": {
    border: "1px solid var(--line)",
    borderRadius: "var(--control-radius)",
    backgroundColor: "var(--surface)",
    overflow: "hidden",
  },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": { fontFamily: "inherit" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": {
    padding: "0.25rem 0.75rem",
  },
  ".cm-tooltip-autocomplete ul li[aria-selected]": {
    backgroundColor: "var(--hover)",
    color: "inherit",
  },
});

/**
 * Returns the extensions that keep carriage returns inside a text.
 *
 * - divides the text into lines only at line feeds
 * - removes carriage returns from pasted text
 */
function keepCarriageReturns(text: string): Extension {
  return text.includes("\r")
    ? [
        EditorState.lineSeparator.of("\n"),
        EditorView.clipboardInputFilter.of((pasted) =>
          pasted.replace(/\r\n?/g, "\n"),
        ),
      ]
    : [];
}

/** Returns the number of the line with the cursor. */
const lineOf = ({ doc, selection }: EditorState) =>
  doc.lineAt(selection.main.head).number;

/** Properties of the editor. */
interface EditorProps {
  initialText: string;
  label: string;
  hint: string;
  /** If false, takes the focus only when no other element has it. */
  takesFocus: boolean;
  /** Titles that are suggested in links. */
  titles: string[];
  onChange: (text: string) => void;
  /** Runs when the cursor moves to another line and when the editor loses the focus or closes. */
  onLeaveLine: () => void;
}

/** Markdown editor that suggests titles after two opening brackets. */
export function Editor({
  initialText,
  label,
  hint,
  takesFocus,
  titles,
  onChange,
  onLeaveLine,
}: EditorProps) {
  const ref = useRef<HTMLDivElement>(null);

  const change = useEffectEvent((text: string) => onChange(text));

  const leaveLine = useEffectEvent(() => onLeaveLine());

  const suggest = useEffectEvent(
    (context: CompletionContext): CompletionResult | null => {
      const match = context.matchBefore(/\[\[[^[\]|#\n]*$/);
      if (!match) {
        return null;
      }
      return {
        from: match.from + 2,
        validFor: /^[^[\]|#\n]*$/,
        options: titles.map((title) => ({
          label: title,
          apply(view, _completion, from, to) {
            const isClosed = view.state.sliceDoc(to, to + 2) === "]]";
            view.dispatch({
              changes: { from, to, insert: isClosed ? title : `${title}]]` },
              selection: { anchor: from + title.length + 2 },
              userEvent: "input.complete",
            });
          },
        })),
      };
    },
  );

  const create = useEffectEvent((parent: HTMLElement) => {
    const view = new EditorView({
      parent,
      state: EditorState.create({
        doc: initialText,
        extensions: [
          history(),
          keepCarriageReturns(initialText),
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(HIGHLIGHT),
          autocompletion({
            override: [(context) => suggest(context)],
            icons: false,
          }),
          keymap.of([
            ...completionKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            indentWithTab,
          ]),
          placeholder(hint),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            "aria-label": label,
            spellcheck: "true",
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              change(update.state.doc.toString());
            }
            const hasLeftLine =
              lineOf(update.state) !== lineOf(update.startState);
            if (hasLeftLine || (update.focusChanged && !update.view.hasFocus)) {
              leaveLine();
            }
          }),
          THEME,
        ],
      }),
    });
    if (takesFocus || document.activeElement === document.body) {
      view.focus();
    }
    return view;
  });

  useEffect(() => {
    if (!ref.current) {
      return;
    }
    const view = create(ref.current);
    return () => {
      leaveLine();
      view.destroy();
    };
  }, []);

  return <div ref={ref} />;
}
