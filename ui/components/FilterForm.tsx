import { useId, useState } from "react";
import {
  type Condition,
  formatCondition,
  hasValue,
  type Kind,
  parseCondition,
  RELATIONS,
  type Relation,
} from "@/lib/conditions";
import { formatColumn, parseColumn } from "@/lib/expressions";
import { describeFilter, type FilterNode, type Mode } from "@/lib/base-file";
import { texts } from "@/lib/messages";
import { TEXT_BUTTON } from "@/lib/styles";
import {
  type KnownProperty,
  kindOf,
  labelOf,
  listProperties,
} from "@/lib/table-data";
import type { Folder } from "@/lib/types";

/** Styles of a field of a condition. */
const FIELD =
  "min-w-0 max-w-56 rounded-lg border border-line bg-white px-2 py-1 outline-none focus-visible:border-foreground";

/** Condition of a new row. */
const NEW_CONDITION: Condition = {
  property: { scope: "file", name: "tags" },
  relation: "contains",
  value: "",
};

/** Properties of one condition. */
interface ConditionRowProps {
  condition: Condition;
  known: KnownProperty[];
  folders: Folder[];
  takesFocus?: boolean;
  /** Handles a condition that has all its parts. */
  onChange: (source: string) => void;
  onRemove: () => void;
}

/** Properties of the field for a value. */
interface ValueFieldProps {
  kind: Kind;
  value: string;
  folders: Folder[];
  onChange: (value: string) => void;
  onCommit: (value: string) => void;
}

/** Field for the value of a condition. */
function ValueField({
  kind,
  value,
  folders,
  onChange,
  onCommit,
}: ValueFieldProps) {
  if (kind === "boolean" || kind === "folder") {
    return (
      <select
        aria-label={texts.value}
        value={value}
        onChange={(event) => onCommit(event.target.value)}
        className={FIELD}
      >
        {kind === "boolean" ? (
          <>
            <option value="true">{texts.yes}</option>
            <option value="false">{texts.no}</option>
          </>
        ) : (
          <>
            {!folders.some(({ id }) => id === value) && (
              <option value={value}>{value}</option>
            )}
            {folders.map(({ id }) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </>
        )}
      </select>
    );
  }
  return (
    <input
      type={kind === "date" ? "date" : "text"}
      aria-label={texts.value}
      placeholder={texts.value}
      autoCorrect="off"
      spellCheck={false}
      value={kind === "date" ? value.slice(0, 10) : value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => onCommit(value)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          onCommit(value);
        }
      }}
      className={FIELD}
    />
  );
}

/** Condition with a property, a relation and a value. */
function ConditionRow({
  condition,
  known,
  folders,
  takesFocus,
  onChange,
  onRemove,
}: ConditionRowProps) {
  const [draft, setDraft] = useState(condition);
  const kind = kindOf(draft.property, known);
  const current = formatColumn(draft.property);
  const options = listProperties(known);
  const isFile = draft.property.scope === "file";
  const suitable = RELATIONS[kind].filter(
    (relation) => !(isFile && kind === "date" && relation === "equal"),
  );
  const relations = suitable.includes(draft.relation)
    ? suitable
    : [...suitable, draft.relation];

  /** Shows a condition and saves it if it has all its parts. */
  const commit = (next: Condition) => {
    setDraft(next);
    const source = formatCondition(next, kindOf(next.property, known));
    if (
      source &&
      source !== formatCondition(condition, kindOf(condition.property, known))
    ) {
      onChange(source);
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-2">
      <select
        aria-label={texts.property}
        autoFocus={takesFocus}
        value={current}
        onChange={(event) => {
          const property = parseColumn(event.target.value);
          const next = kindOf(property, known);
          const [relation = "equal"] = RELATIONS[next];
          commit({
            property,
            relation:
              property.scope === "file" && next === "date"
                ? "greater"
                : relation,
            value:
              next === "boolean"
                ? "true"
                : next === "folder"
                  ? (folders[0]?.id ?? "")
                  : "",
          });
        }}
        className={FIELD}
      >
        {!options.some((option) => formatColumn(option) === current) && (
          <option value={current}>{labelOf(draft.property)}</option>
        )}
        {options.map((option) => (
          <option key={formatColumn(option)} value={formatColumn(option)}>
            {labelOf(option)}
          </option>
        ))}
      </select>
      <select
        aria-label={texts.relation}
        value={draft.relation}
        onChange={(event) =>
          commit({ ...draft, relation: event.target.value as Relation })
        }
        className={FIELD}
      >
        {relations.map((relation) => (
          <option key={relation} value={relation}>
            {texts.relations[relation]}
          </option>
        ))}
      </select>
      {hasValue(draft.relation) && (
        <ValueField
          kind={kind}
          value={draft.value}
          folders={folders}
          onChange={(value) => setDraft({ ...draft, value })}
          onCommit={(value) => commit({ ...draft, value })}
        />
      )}
      <button
        type="button"
        aria-label={texts.removeFilter}
        title={texts.removeFilter}
        onClick={onRemove}
        className="rounded-lg px-2 py-1 text-muted outline-none hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/30"
      >
        ×
      </button>
    </li>
  );
}

/** Properties of the form with the conditions of a view. */
interface FilterFormProps {
  mode: Mode;
  conditions: FilterNode[];
  /** Filter of all views. */
  common: FilterNode | null;
  known: KnownProperty[];
  folders: Folder[];
  onChange: (mode: Mode, conditions: FilterNode[]) => void;
}

/** Form that shows and changes the conditions of a view. */
export function FilterForm({
  mode,
  conditions,
  common,
  known,
  folders,
  onChange,
}: FilterFormProps) {
  const [hasDraft, setHasDraft] = useState(false);
  const modeId = useId();
  const names = { and: texts.allOf, or: texts.anyOf, not: texts.noneOf };

  return (
    <section aria-label={texts.filters} className="space-y-2 text-base">
      {common && (
        <p className="text-muted">
          {texts.everyView} <code>{describeFilter(common)}</code>
        </p>
      )}
      {conditions.length > 0 && (
        <select
          id={modeId}
          aria-label={texts.filters}
          value={mode}
          onChange={(event) => onChange(event.target.value as Mode, conditions)}
          className={FIELD}
        >
          {Object.entries(names).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      )}
      <ul className="space-y-2">
        {conditions.map((node, index) => {
          const source = describeFilter(node);
          const condition =
            typeof node === "string" ? parseCondition(node) : null;
          const remove = () => onChange(mode, conditions.toSpliced(index, 1));
          return condition ? (
            <ConditionRow
              key={`${index} ${source}`}
              condition={condition}
              known={known}
              folders={folders}
              onChange={(next) => onChange(mode, conditions.with(index, next))}
              onRemove={remove}
            />
          ) : (
            <li
              key={`${index} ${source}`}
              className="flex flex-wrap items-center gap-2"
            >
              <code>{source}</code>
              <button
                type="button"
                aria-label={texts.removeFilter}
                title={texts.removeFilter}
                onClick={remove}
                className="rounded-lg px-2 py-1 text-muted outline-none hover:text-foreground focus-visible:text-foreground"
              >
                ×
              </button>
            </li>
          );
        })}
        {hasDraft && (
          <ConditionRow
            key="draft"
            condition={NEW_CONDITION}
            known={known}
            folders={folders}
            takesFocus
            onChange={(source) => {
              setHasDraft(false);
              onChange(mode, [...conditions, source]);
            }}
            onRemove={() => setHasDraft(false)}
          />
        )}
      </ul>
      {!hasDraft && (
        <button
          type="button"
          onClick={() => setHasDraft(true)}
          className={TEXT_BUTTON}
        >
          {texts.addFilter}
        </button>
      )}
    </section>
  );
}
