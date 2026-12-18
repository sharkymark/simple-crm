import { useEffect, useState, type FormEvent } from "react";
import { api, type Row } from "./api";
import { OBJECTS, type Field, type ObjectKey } from "./objects";
import { useModals } from "./Modal";

function RefSelect({ field, value, onChange }: { field: Field; value: any; onChange: (v: string) => void }) {
  const [options, setOptions] = useState<Row[]>([]);
  useEffect(() => {
    api<Row[]>("GET", `/api/${field.ref}?limit=1000`).then(setOptions).catch(() => setOptions([]));
  }, [field.ref]);
  return (
    <select className="border border-gray-300 rounded px-2 py-1 w-full bg-white" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">(none)</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name ?? o.subject}
        </option>
      ))}
    </select>
  );
}

export default function RecordForm({
  object,
  row,
  preset,
  close,
  onSaved,
  onCancel,
}: {
  object: ObjectKey;
  row?: Row;
  preset?: Row;
  close: () => void;
  onSaved?: (saved: Row) => void;
  onCancel?: () => void;
}) {
  const def = OBJECTS[object];
  const { bump, picks } = useModals();
  const activeValues = (key?: string) => (picks[key ?? ""]?.items ?? []).filter((i) => i.active).map((i) => i.value);
  const [values, setValues] = useState<Row>(() => {
    const v: Row = {};
    for (const f of def.fields) v[f.key] = row?.[f.key] ?? preset?.[f.key] ?? (f.first ? (activeValues(f.pick)[0] ?? "") : "");
    return v;
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: string, v: any) => setValues((cur) => ({ ...cur, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const body: Row = {};
    for (const f of def.fields) {
      const v = values[f.key];
      if (f.type === "ref") body[f.key] = v === "" || v == null ? null : Number(v);
      else if (f.type === "number") body[f.key] = Number(v) || 0;
      else body[f.key] = v ?? "";
    }
    try {
      const saved = row ? await api<Row>("PUT", `/api/${object}/${row.id}`, body) : await api<Row>("POST", `/api/${object}`, body);
      bump();
      if (onSaved) onSaved(saved);
      else close();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  async function remove() {
    if (!row || !confirm(`Delete this ${def.singular.toLowerCase()}?${object === "accounts" ? " Its contacts, opportunities and tasks are deleted too." : ""}`)) return;
    try {
      await api("DELETE", `/api/${object}/${row.id}`);
      bump();
      close();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {def.fields.map((f) => (
          <label key={f.key} className={`block ${f.type === "textarea" ? "col-span-2" : ""}`}>
            <span className="block text-xs text-gray-600 mb-0.5">
              {f.label}
              {f.required && " *"}
            </span>
            {f.type === "ref" ? (
              <RefSelect field={f} value={values[f.key]} onChange={(v) => set(f.key, v)} />
            ) : f.type === "pick" ? (
              <select className="border border-gray-300 rounded px-2 py-1 w-full bg-white" value={values[f.key]} onChange={(e) => set(f.key, e.target.value)}>
                <option value="">(none)</option>
                {[...new Set([...activeValues(f.pick), ...(values[f.key] ? [values[f.key]] : [])])].map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea className="border border-gray-300 rounded px-2 py-1 w-full" rows={3} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} />
            ) : (
              <input
                className="border border-gray-300 rounded px-2 py-1 w-full"
                type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                required={f.required}
                value={values[f.key]}
                onChange={(e) => set(f.key, e.target.value)}
              />
            )}
          </label>
        ))}
      </div>
      {error && <p className="text-red-700 text-sm">{error}</p>}
      <div className="flex items-center gap-2">
        <button disabled={busy} className="btn-primary px-3 py-1 rounded font-semibold disabled:opacity-60">
          Save
        </button>
        <button type="button" className="px-3 py-1 rounded border border-gray-300" onClick={onCancel ?? close}>
          Cancel
        </button>
        {row && (
          <button type="button" className="ml-auto px-3 py-1 rounded border border-red-300 text-red-700 hover:bg-red-50" onClick={remove}>
            Delete
          </button>
        )}
      </div>
    </form>
  );
}
