import { useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import Login from "./Login";
import { Modal, ModalContext, type Picklists } from "./Modal";
import Settings from "./Settings";
import ObjectTable from "./ObjectTable";
import { OBJECTS, type ObjectKey } from "./objects";

interface Open {
  id: number;
  title: string;
  content: (close: () => void) => ReactNode;
}

const KEYS = Object.keys(OBJECTS) as ObjectKey[];
const fromHash = (): ObjectKey => (KEYS.find((k) => location.hash === `#${k}`) ?? "accounts");

let nextId = 1;

export default function App() {
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [tab, setTab] = useState<ObjectKey>(fromHash());
  const [modals, setModals] = useState<Open[]>([]);
  const [version, setVersion] = useState(0);
  const [picks, setPicks] = useState<Picklists>({});

  useEffect(() => {
    api<{ username: string }>("GET", "/api/me")
      .then((r) => setUser(r.username))
      .catch(() => setUser(null));
  }, []);

  useEffect(() => {
    if (user) api<Picklists>("GET", "/api/picklists").then(setPicks).catch(() => {});
  }, [user, version]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, select, textarea")) return;
      const modals = document.querySelectorAll("[data-modal]");
      const root: ParentNode = modals.length ? modals[modals.length - 1] : document;
      const rows = Array.from(root.querySelectorAll<HTMLElement>("tr.row"));
      if (rows.length === 0) return;
      const at = rows.indexOf(target.closest("tr.row") as HTMLElement);
      const next = at === -1 ? (e.key === "ArrowDown" ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, at + (e.key === "ArrowDown" ? 1 : -1)));
      e.preventDefault();
      rows[next].focus();
      rows[next].scrollIntoView({ block: "nearest" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onHash = () => setTab(fromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  if (user === undefined) return null;
  if (user === null) return <Login onLogin={setUser} />;

  const closeModal = (id: number) => setModals((m) => m.filter((x) => x.id !== id));
  const ctx = {
    open: (title: string, content: Open["content"]) => setModals((m) => [...m, { id: nextId++, title, content }]),
    picks,
    version,
    bump: () => setVersion((v) => v + 1),
  };

  const actions = (
    <>
      <span className="text-xs">{user}</span>
      <button className="text-xs underline" onClick={() => ctx.open("Settings", (close) => <Settings close={close} />)}>
        settings
      </button>
      <button
        className="text-xs underline"
        onClick={async () => {
          await api("POST", "/api/logout");
          setUser(null);
        }}
      >
        logout
      </button>
    </>
  );

  return (
    <ModalContext.Provider value={ctx}>
      <header className="hn-header bg-hn-orange text-white px-3 py-1.5 flex items-center gap-4">
        <span className="font-bold border border-white px-1.5">S</span>
        <span className="font-bold">Simple CRM</span>
        <nav className="flex gap-3">
          {KEYS.map((k) => (
            <a key={k} href={`#${k}`} className={`${tab === k ? "font-bold underline" : ""} hover:underline`}>
              {OBJECTS[k].label.toLowerCase()}
            </a>
          ))}
        </nav>
        <span className="ml-auto flex items-center gap-3">{actions}</span>
      </header>
      <header className="hs-header">
        <div className="hs-bar">
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <circle cx="13" cy="13" r="7" fill="none" stroke="#ff7a59" strokeWidth="3" />
            <circle cx="13" cy="13" r="2" fill="#ff7a59" />
          </svg>
          {KEYS.map((k) => (
            <a key={k} href={`#${k}`} className={`hs-tab ${tab === k ? "active" : ""}`}>
              {OBJECTS[k].label} <span className="hs-caret">▾</span>
            </a>
          ))}
          <span className="hs-actions">{actions}</span>
        </div>
      </header>
      <header className="sfdc-header">
        <div className="sfdc-top">
          <svg width="44" height="30" viewBox="0 0 44 30" aria-hidden="true">
            <path d="M18 3c3 0 5.600 1.500 7 3.800A8 8 0 0 1 28 6c4 0 7 3 7.400 6.500A7.500 7.500 0 0 1 34 27H11a9 9 0 0 1-2-17.800C10.200 5 13.600 3 18 3z" fill="#4a9fe0" />
          </svg>
          <span className="sfdc-actions">{actions}</span>
        </div>
        <div className="sfdc-nav">
          <span className="sfdc-app">Simple CRM</span>
          {KEYS.map((k) => (
            <a key={k} href={`#${k}`} className={`sfdc-tab ${tab === k ? "active" : ""}`}>
              {OBJECTS[k].label}
            </a>
          ))}
        </div>
      </header>
      <main className="p-4">
        <ObjectTable key={tab} object={tab} />
      </main>
      {modals.map((m, i) => (
        <Modal key={m.id} title={m.title} top={i === modals.length - 1} onClose={() => closeModal(m.id)}>
          {m.content(() => closeModal(m.id))}
        </Modal>
      ))}
    </ModalContext.Provider>
  );
}
