/**
 * @see https://v2.tauri.app/develop/calling-rust/
 */
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { ColumnsDialog } from "@/components/ColumnsDialog";
import { FilterForm } from "@/components/FilterForm";
import { Icon } from "@/components/Icon";
import { TableGrid } from "@/components/TableGrid";
import { ToolButton } from "@/components/ToolButton";
import {
  InvalidBaseError,
  parseBase,
  updateView,
  type ViewChanges,
  viewFilter,
} from "@/lib/base-file";
import { UnsupportedError } from "@/lib/expressions";
import { InvalidPropertiesError, type PropertyValue } from "@/lib/front-matter";
import { errorText, texts } from "@/lib/messages";
import { titleOf, withTitle } from "@/lib/paths";
import { useShortcuts } from "@/lib/shortcuts";
import { LINK_BUTTON } from "@/lib/styles";
import {
  type KnownProperty,
  loadRows,
  saveProperty,
  type TableRows,
} from "@/lib/table-data";
import type { Contents } from "@/lib/types";

/** Number of rows that appear at once. */
const PAGE_SIZE = 200;

/** Text of the file with its version. */
interface TableFile {
  content: string;
  version: string;
}

/** Properties of the open table. */
interface TableViewProps {
  path: string;
  contents: Contents;
  onOpen: (path: string) => void;
  /** Renames or moves the file. Returns false if the user cancels it. */
  onMove: (from: string, to: string) => Promise<boolean>;
  onRemove: () => void;
}

/** Returns the text of an error of the table. */
function describeError(error: unknown): string {
  if (error instanceof InvalidPropertiesError) {
    return texts.invalidProperties;
  }
  return error === "unsaved" ? texts.noteBusy : errorText(error);
}

/** Reads the text of a table. Returns null if it is not valid. */
function readBase(text: string) {
  try {
    return parseBase(text);
  } catch (error) {
    if (error instanceof InvalidBaseError) {
      return null;
    }
    throw error;
  }
}

/** Open table: the title, the views, the conditions and the notes. */
export function TableView({
  path,
  contents,
  onOpen,
  onMove,
  onRemove,
}: TableViewProps) {
  const [title, setTitle] = useState(titleOf(path));
  const [file, setFile] = useState<TableFile | null>(null);
  const [viewIndex, setViewIndex] = useState(0);
  const [known, setKnown] = useState<KnownProperty[]>([]);
  const [found, setFound] = useState<TableRows | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [reloads, setReloads] = useState(0);
  const [hasFilters, setHasFilters] = useState(false);
  const [hasColumns, setHasColumns] = useState(false);
  const [error, setError] = useState("");
  const [unsupported, setUnsupported] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);
  const latestFile = useRef<TableFile | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const content = file?.content;
  const base = useMemo(
    () => (content === undefined ? undefined : readBase(content)),
    [content],
  );
  const view = base?.views[viewIndex] ?? base?.views[0];
  const position = view && base ? base.views.indexOf(view) : 0;

  /** Runs an action and shows its error. */
  const run = async (action: () => Promise<unknown>) => {
    setError("");
    try {
      await action();
    } catch (cause) {
      setError(describeError(cause));
    }
  };

  const showFile = (next: TableFile) => {
    latestFile.current = next;
    setFile((current) => (current?.version === next.version ? current : next));
  };

  const readFile = async () =>
    showFile(await invoke<TableFile>("read_note", { path }));

  /** Changes the view in the file. The changes are saved one after another. */
  const change = (changes: ViewChanges) => {
    queue.current = queue.current.then(() =>
      run(async () => {
        const current = latestFile.current;
        if (!current) {
          return;
        }
        const next = updateView(current.content, position, changes);
        try {
          const version = await invoke<string>("write_note", {
            path,
            content: next,
            version: current.version,
          });
          showFile({ content: next, version });
        } catch (cause) {
          if (cause !== "changed") {
            throw cause;
          }
          await readFile();
          setError(texts.tableChanged);
        }
      }),
    );
  };

  const edit = (note: string, column: string, value: PropertyValue) =>
    void run(async () => {
      try {
        await saveProperty(note, column, value);
      } finally {
        setReloads((count) => count + 1);
      }
    });

  const rename = () => {
    const next = title.trim();
    if (!next || next === titleOf(path)) {
      setTitle(titleOf(path));
      return;
    }
    void run(async () => {
      if (!(await onMove(path, withTitle(path, next)))) {
        setTitle(titleOf(path));
      }
    });
  };

  const reveal = () => void run(() => invoke("reveal_item", { path }));

  useShortcuts({
    filters: () => setHasFilters(!hasFilters),
    columns: () => setHasColumns(true),
    rename: () => titleRef.current?.select(),
    remove: onRemove,
    reveal,
  });

  const reload = useEffectEvent(() => {
    queue.current = queue.current.then(() => run(readFile));
  });

  useEffect(() => reload(), [path, contents]);

  useEffect(() => setTitle(titleOf(path)), [path]);

  useEffect(() => {
    if (!base || !view) {
      return;
    }
    let isCurrent = true;
    const load = async () => {
      const sort = view.group ? [view.group, ...view.sort] : view.sort;
      const count = Math.min(limit, view.limit ?? limit);
      const filter = viewFilter(base, view);
      const [rows, properties] = await Promise.all([
        loadRows(filter, sort, view.columns, count),
        invoke<KnownProperty[]>("list_properties"),
      ]);
      return { rows, properties };
    };
    load().then(
      ({ rows, properties }) => {
        if (isCurrent) {
          setUnsupported("");
          setKnown(properties);
          const visible = rows.rows.filter((row) =>
            contents.notes.some(({ id }) => id === row.path),
          );
          const hiddenCount = rows.rows.length - visible.length;
          setFound({
            rows: visible,
            total: Math.min(rows.total, view.limit ?? rows.total) - hiddenCount,
          });
        }
      },
      (cause: unknown) => {
        if (!isCurrent) {
          return;
        }
        setFound({ rows: [], total: 0 });
        if (cause instanceof UnsupportedError) {
          setUnsupported(cause.message);
        } else {
          setError(describeError(cause));
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [base, view, limit, reloads, contents]);

  return (
    <article className="flex min-w-0 flex-col gap-4">
      <div className="-mr-2 -ml-3 flex items-center gap-1">
        {base && base.views.length > 1 && (
          <label className="ui-button ui-button-quiet min-w-24 shrink has-focus-visible:ring-3 has-focus-visible:ring-foreground/30">
            <Icon name="table" />
            <select
              aria-label={texts.tableView}
              value={position}
              onChange={(event) => {
                setViewIndex(Number(event.target.value));
                setFound(null);
                setLimit(PAGE_SIZE);
              }}
              className="field-sizing-content max-w-40 appearance-none truncate bg-transparent outline-none"
            >
              {base.views.map(({ name }, index) => (
                <option key={`${index} ${name}`} value={index}>
                  {name}
                </option>
              ))}
            </select>
            <Icon name="expand" />
          </label>
        )}
        {view && (
          <>
            <ToolButton
              icon="filters"
              label={`${texts.filters} ${view.conditions.length || ""}`.trim()}
              shortcut="filters"
              hasLabel
              isExpanded={hasFilters}
              onClick={() => setHasFilters(!hasFilters)}
            />
            <ToolButton
              icon="columns"
              label={texts.columns}
              shortcut="columns"
              hasLabel
              onClick={() => setHasColumns(true)}
            />
          </>
        )}
        <span className="flex-1" />
        <ToolButton
          icon="reveal"
          label={texts.reveal}
          shortcut="reveal"
          onClick={reveal}
        />
        <ToolButton
          icon="trash"
          label={texts.remove}
          shortcut="remove"
          onClick={onRemove}
        />
      </div>
      <input
        ref={titleRef}
        value={title}
        aria-label={texts.title}
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={rename}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            setTitle(titleOf(path));
          }
        }}
        className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none"
      />

      {error && (
        <p role="alert" className="ui-error">
          {error}
        </p>
      )}
      {base === null && <p role="alert">{texts.invalidTable}</p>}
      {base && view && (
        <>
          {hasFilters && (
            <FilterForm
              key={position}
              mode={view.mode}
              conditions={view.conditions}
              common={base.filter}
              known={known}
              folders={contents.folders}
              onChange={(mode, conditions) => change({ mode, conditions })}
            />
          )}
          {unsupported && (
            <p role="alert" className="ui-error">
              {texts.unsupported} <code>{unsupported}</code>
            </p>
          )}
          {view.columns.some(({ scope }) => scope === "formula") && (
            <p className="text-muted">{texts.noFormulas}</p>
          )}
          {view.group && <p className="text-muted">{texts.noGroups}</p>}
          {found === null ? (
            <p role="status" className="text-muted">
              {texts.indexing}
            </p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <TableGrid
                  title={titleOf(path)}
                  columns={view.columns}
                  rows={found.rows}
                  sort={view.sort}
                  known={known}
                  labels={base.labels}
                  onSort={(sort) => change({ sort })}
                  onReorder={(columns) => change({ columns })}
                  onOpen={onOpen}
                  onEdit={edit}
                />
              </div>
              {found.total === 0 && !unsupported && (
                <p className="text-muted">{texts.noRows}</p>
              )}
              {found.total > 0 && (
                <p className="flex items-baseline gap-5 text-sm text-muted">
                  {texts.shown}: {found.rows.length} / {found.total}
                  {found.rows.length < found.total && (
                    <button
                      type="button"
                      onClick={() => setLimit(limit + PAGE_SIZE)}
                      className={LINK_BUTTON}
                    >
                      {texts.moreRows}
                    </button>
                  )}
                </p>
              )}
            </>
          )}
          {hasColumns && (
            <ColumnsDialog
              columns={view.columns}
              known={known}
              labels={base.labels}
              onChange={(columns) => change({ columns })}
              onClose={() => setHasColumns(false)}
            />
          )}
        </>
      )}
    </article>
  );
}
