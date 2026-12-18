import { useState } from "react";
import type { Row } from "./api";
import { LETTERS, OBJECTS, type Field, type ObjectKey } from "./objects";
import { useModals } from "./Modal";
import { openLetter } from "./related";
import RecordForm from "./RecordForm";

const REF_NAME: Record<string, string> = { account_id: "account_name", contact_id: "contact_name", opportunity_id: "opportunity_name" };

const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function display(f: Field, row: Row): string {
  if (f.type === "ref") return row[REF_NAME[f.key]] ?? "";
  if (f.type === "number") return money(row[f.key] ?? 0);
  return row[f.key] ?? "";
}

export default function RecordModal({
  object,
  row: initial,
  preset,
  mode: startMode = "view",
  close,
}: {
  object: ObjectKey;
  row?: Row;
  preset?: Row;
  mode?: "view" | "edit";
  close: () => void;
}) {
  const def = OBJECTS[object];
  const { open } = useModals();
  const [row, setRow] = useState<Row | undefined>(initial);
  const [mode, setMode] = useState<"view" | "edit">(initial ? startMode : "edit");

  if (!row) return <RecordForm object={object} preset={preset} close={close} />;

  return (
    <div>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="record-mode-tabs" role="tablist">
          {(["view", "edit"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} className={`record-mode-tab ${mode === m ? "active" : ""}`} onClick={() => setMode(m)}>
              {m}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {def.buttons.map((l) => {
            const info = LETTERS[l];
            const disabled = l === "A" && !row.account_id;
            return (
              <button
                key={l}
                className="action-btn"
                style={{ background: info.bg, borderColor: info.border, opacity: disabled ? 0.35 : 1 }}
                title={info.title}
                aria-label={info.title}
                disabled={disabled}
                onClick={() => openLetter(l, object, row, open)}
              >
                {l}
              </button>
            );
          })}
        </div>
      </div>
      {mode === "edit" ? (
        <RecordForm
          key={JSON.stringify(row)}
          object={object}
          row={row}
          close={close}
          onSaved={(saved) => {
            setRow(saved);
            setMode("view");
          }}
          onCancel={() => setMode("view")}
        />
      ) : (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
          {def.fields.map((f) => (
            <div key={f.key} className={`border-b border-gray-200 pb-1 ${f.type === "textarea" ? "col-span-2" : ""}`}>
              <dt className="text-xs text-gray-600">{f.label}</dt>
              <dd className={`min-h-[1.25rem] ${f.type === "textarea" ? "whitespace-pre-wrap" : ""}`}>{display(f, row) || <span className="text-gray-400">—</span>}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
