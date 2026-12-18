import { useState, type FormEvent } from "react";
import { api } from "./api";
import { useModals } from "./Modal";
import { OBJECTS, type ObjectKey } from "./objects";
import PicklistEditor from "./PicklistEditor";

type Theme = "hn" | "sfdc" | "hubspot";
const THEMES: Theme[] = ["hn", "sfdc", "hubspot"];
const TABS = ["General", "Pick lists", "Export", "Data"] as const;
type Tab = (typeof TABS)[number];
const OBJECT_KEYS = Object.keys(OBJECTS) as ObjectKey[];

function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem("simplecrm.theme", t);
  } catch {}
}

function localDate(): string {
  return new Date().toLocaleDateString("en-CA");
}

function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function General() {
  const active = document.documentElement.dataset.theme as Theme;
  const [theme, setThemeState] = useState<Theme>(THEMES.includes(active) ? active : "hn");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    setError("");
    try {
      await api("POST", "/api/admin/password", { current, next });
      setCurrent("");
      setNext("");
      setMsg("Password changed.");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h3 className="font-bold">Theme</h3>
        <select
          className="border border-gray-300 rounded px-2 py-1 bg-white"
          value={theme}
          onChange={(e) => {
            setTheme(e.target.value as Theme);
            setThemeState(e.target.value as Theme);
          }}
        >
          <option value="hn">hackernews</option>
          <option value="sfdc">sfdc</option>
          <option value="hubspot">hubspot</option>
        </select>
      </div>
      <form onSubmit={changePassword} className="space-y-2 max-w-sm">
        <h3 className="font-bold">Change password</h3>
        <input className="border border-gray-300 rounded px-2 py-1 w-full" type="password" placeholder="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <input className="border border-gray-300 rounded px-2 py-1 w-full" type="password" placeholder="New password (8+ characters)" value={next} onChange={(e) => setNext(e.target.value)} />
        <button className="btn-primary px-3 py-1 rounded font-semibold">Change password</button>
        {msg && <p className="text-green-700 text-sm">{msg}</p>}
        {error && <p className="text-red-700 text-sm">{error}</p>}
      </form>
    </div>
  );
}

function Export() {
  const [selected, setSelected] = useState<Set<ObjectKey>>(new Set(OBJECT_KEYS));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const [error, setError] = useState("");
  const all = selected.size === OBJECT_KEYS.length;

  const toggle = (k: ObjectKey) =>
    setSelected((cur) => {
      const n = new Set(cur);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  async function run() {
    setBusy(true);
    setError("");
    setDone([]);
    const date = localDate();
    try {
      for (const k of OBJECT_KEYS.filter((x) => selected.has(x))) {
        const res = await fetch(`/api/export/${k}`);
        if (!res.ok) throw new Error(`${OBJECTS[k].label}: ${res.statusText}`);
        const count = Number(res.headers.get("X-Row-Count") ?? 0);
        const name = `${OBJECTS[k].singular.toLowerCase()}_${date}-${count}.csv`;
        saveFile(name, await res.text());
        setDone((d) => [...d, name]);
        await new Promise((r) => setTimeout(r, 300));
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 max-w-md">
      <h3 className="font-bold">Export to CSV</h3>
      <p className="text-gray-600">One file per object, named like <code>account_{localDate()}-10.csv</code> (object, date, row count).</p>
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={all} onChange={() => setSelected(all ? new Set() : new Set(OBJECT_KEYS))} />
        All
      </label>
      <div className="pl-5 space-y-1">
        {OBJECT_KEYS.map((k) => (
          <label key={k} className="flex items-center gap-2">
            <input type="checkbox" checked={selected.has(k)} onChange={() => toggle(k)} />
            {OBJECTS[k].label}
          </label>
        ))}
      </div>
      <button className="btn-primary px-3 py-1 rounded font-semibold disabled:opacity-60" disabled={busy || selected.size === 0} onClick={run}>
        {busy ? "Exporting..." : "Export"}
      </button>
      {done.length > 0 && (
        <ul className="text-sm text-green-800">
          {done.map((n) => (
            <li key={n}>Downloaded {n}</li>
          ))}
        </ul>
      )}
      {done.length > 1 && <p className="text-xs text-gray-500">If only one file arrived, allow multiple downloads for this site in your browser.</p>}
      {error && <p className="text-red-700 text-sm">{error}</p>}
    </div>
  );
}

function Data({ close }: { close: () => void }) {
  const { bump } = useModals();
  const [error, setError] = useState("");

  async function reset(mode: "demo" | "empty") {
    const what = mode === "demo" ? "Delete ALL accounts, contacts, opportunities and tasks and reload the demo data?" : "Delete ALL accounts, contacts, opportunities and tasks?";
    if (!confirm(what + " This cannot be undone.")) return;
    setError("");
    try {
      await api("POST", "/api/admin/reset", { mode });
      bump();
      close();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="border border-red-200 rounded p-3 space-y-2 max-w-lg">
      <h3 className="font-bold text-red-800">Start over</h3>
      <p className="text-gray-600">Removes all accounts, contacts, opportunities and tasks. Your login, password and pick lists are kept. Export first if you need a copy.</p>
      <div className="flex gap-2">
        <button className="px-3 py-1 rounded border border-red-300 text-red-700 hover:bg-red-50" onClick={() => reset("empty")}>
          Wipe data only (leave empty)
        </button>
        <button className="px-3 py-1 rounded border border-red-300 text-red-700 hover:bg-red-50" onClick={() => reset("demo")}>
          Wipe and reload demo data
        </button>
      </div>
      {error && <p className="text-red-700 text-sm">{error}</p>}
    </div>
  );
}

export default function Settings({ close }: { close: () => void }) {
  const [tab, setTab] = useState<Tab>("General");
  return (
    <div>
      <div className="settings-tabs flex gap-1 border-b border-gray-200 mb-4" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`settings-tab px-3 py-1.5 ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="min-h-[18rem]">
        {tab === "General" && <General />}
        {tab === "Pick lists" && <PicklistEditor />}
        {tab === "Export" && <Export />}
        {tab === "Data" && <Data close={close} />}
      </div>
    </div>
  );
}
