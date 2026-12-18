import { useEffect, useState } from "react";
import { api, type Row } from "./api";
import { LETTERS, OBJECTS, type ObjectKey } from "./objects";
import { useModals } from "./Modal";
import RecordModal from "./RecordModal";
import { openLetter } from "./related";

const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const ICON_COLORS: Record<ObjectKey, string> = { accounts: "#7f8de1", contacts: "#8e24aa", opportunities: "#f08040", tasks: "#4bc076" };

export default function ObjectTable({ object, fixed }: { object: ObjectKey; fixed?: Row }) {
  const def = OBJECTS[object];
  const { open, version } = useModals();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<string>(def.cols[0].key);
  const [dir, setDir] = useState<"asc" | "desc">("asc");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams({ sort, dir, ...(q ? { q } : {}), ...(fixed ?? {}) });
    const t = setTimeout(() => {
      api<Row[]>("GET", `/api/${object}?${params}`)
        .then((r) => {
          setRows(r);
          setError("");
          setLoaded(true);
        })
        .catch((e) => setError(e.message));
    }, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [object, q, sort, dir, version, JSON.stringify(fixed)]);

  function clickSort(key: string) {
    if (key === sort) setDir(dir === "asc" ? "desc" : "asc");
    else {
      setSort(key);
      setDir("asc");
    }
  }

  function edit(row?: Row, mode: "view" | "edit" = "view") {
    open(row ? `${def.singular}: ${row.name ?? row.subject}` : `New ${def.singular}`, (close) => (
      <RecordModal object={object} row={row} preset={fixed} mode={mode} close={close} />
    ));
  }

  const sortLabel = def.cols.find((c) => c.key === sort)?.label ?? "";

  return (
    <div>
      {!fixed && (
        <div className="page-head">
          <span className="obj-icon" style={{ background: ICON_COLORS[object] }}>
            {def.singular[0]}
          </span>
          <div>
            <div className="page-sub">{def.label}</div>
            <h1 className="page-title">All {def.label}</h1>
            <div className="page-meta">
              {loaded ? `${rows.length} items` : "loading..."} • Sorted by {sortLabel}
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center gap-2 mb-2">
        <input
          className="border border-gray-300 rounded px-2 py-1 w-64 bg-white"
          placeholder={`Filter ${def.label.toLowerCase()}...`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn-primary px-3 py-1 rounded font-semibold" onClick={() => edit()}>
          + New
        </button>
        <span className="text-gray-500 text-xs">{loaded ? `${rows.length} shown` : "loading..."}</span>
      </div>
      {error && <p className="text-red-700 text-sm mb-2">{error}</p>}
      <div className="bg-white border border-gray-200 rounded overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="thead-row">
              <th className="rownum px-2 py-1.5 w-10"></th>
              {def.cols.map((c) => (
                <th key={c.key} className={`px-2 py-1.5 font-semibold cursor-pointer select-none whitespace-nowrap ${c.money ? "text-right" : ""}`} onClick={() => clickSort(c.key)}>
                  {c.label}
                  {sort === c.key && <span className="ml-1">{dir === "asc" ? "▲" : "▼"}</span>}
                </th>
              ))}
              <th className="px-2 py-1.5 w-32"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={row.id} className="row border-t border-gray-100 hover:bg-hn-beige cursor-pointer focus:outline-none focus:bg-hn-beige"
                tabIndex={0}
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest("button, a, input, select")) edit(row);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target === e.currentTarget) edit(row);
                }}
              >
                <td className="rownum px-2 py-1 text-gray-500">{ri + 1}</td>
                {def.cols.map((c, i) => (
                  <td key={c.key} className={`px-2 py-1 ${c.money ? "text-right" : ""}`}>
                    {i === 0 ? (
                      <button className="name-link text-left font-semibold hover:underline" onClick={() => edit(row)}>
                        {row[c.key] || "(blank)"}
                      </button>
                    ) : c.money ? (
                      money(row[c.key] ?? 0)
                    ) : (
                      row[c.key]
                    )}
                  </td>
                ))}
                <td className="px-2 py-1">
                  <div className="flex gap-1 justify-end">
                    <button
                      className="action-btn"
                      style={{ background: "#e5e7eb", borderColor: "#d1d5db" }}
                      title={`Edit ${def.singular.toLowerCase()}`}
                      aria-label={`Edit ${def.singular.toLowerCase()}`}
                      onClick={() => edit(row, "edit")}
                    >
                      ✎
                    </button>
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
                </td>
              </tr>
            ))}
            {loaded && rows.length === 0 && (
              <tr>
                <td className="px-2 py-3 text-gray-500" colSpan={def.cols.length + 2}>
                  No {def.label.toLowerCase()} found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
