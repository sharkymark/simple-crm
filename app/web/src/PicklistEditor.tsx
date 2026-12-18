import { useState } from "react";
import { api } from "./api";
import { useModals } from "./Modal";

export default function PicklistEditor() {
  const { picks, bump } = useModals();
  const fields = Object.keys(picks);
  const [field, setField] = useState(fields[0] ?? "");
  const [newValue, setNewValue] = useState("");
  const [error, setError] = useState("");
  const items = picks[field]?.items ?? [];
  const q = (v: string) => `/api/picklists/${field}?value=${encodeURIComponent(v)}`;

  async function run(fn: () => Promise<unknown>) {
    setError("");
    try {
      await fn();
      bump();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const move = (i: number, d: number) => {
    const values = items.map((x) => x.value);
    [values[i], values[i + d]] = [values[i + d], values[i]];
    run(() => api("PUT", `/api/picklists/${field}/order`, { values }));
  };

  const btn = "px-2 py-0.5 rounded border border-gray-300 text-xs hover:bg-gray-50 disabled:opacity-30";

  return (
    <div className="space-y-2 max-w-lg">
      <select className="border border-gray-300 rounded px-2 py-1 bg-white" value={field} onChange={(e) => setField(e.target.value)}>
        {fields.map((f) => (
          <option key={f} value={f}>
            {picks[f].label}
          </option>
        ))}
      </select>
      <ul className="border border-gray-200 rounded divide-y divide-gray-100 max-h-64 overflow-auto bg-white">
        {items.map((it, i) => (
          <li key={it.value} className="flex items-center gap-1 px-2 py-1">
            <span className={`flex-1 ${it.active ? "" : "text-gray-400 line-through"}`}>{it.value}</span>
            <button className={btn} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">▲</button>
            <button className={btn} disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down">▼</button>
            <button
              className={btn}
              onClick={() => {
                const v = prompt("Rename value (records using it are updated)", it.value);
                if (v && v.trim() !== it.value) run(() => api("PUT", q(it.value), { newValue: v }));
              }}
            >
              Rename
            </button>
            <button className={btn} onClick={() => run(() => api("PUT", q(it.value), { active: !it.active }))}>
              {it.active ? "Deactivate" : "Activate"}
            </button>
            <button
              className={`${btn} text-red-700`}
              onClick={() => confirm(`Delete "${it.value}"?`) && run(() => api("DELETE", q(it.value)))}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newValue.trim()) return;
          run(() => api("POST", `/api/picklists/${field}`, { value: newValue })).then(() => setNewValue(""));
        }}
      >
        <input className="border border-gray-300 rounded px-2 py-1 flex-1" placeholder="New value" value={newValue} onChange={(e) => setNewValue(e.target.value)} />
        <button className="btn-primary px-3 py-1 rounded font-semibold">Add</button>
      </form>
      {error && <p className="text-red-700 text-sm">{error}</p>}
    </div>
  );
}
