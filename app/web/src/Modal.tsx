import { createContext, useContext, useEffect, type ReactNode } from "react";

export type Picklists = Record<string, { label: string; items: { value: string; active: boolean }[] }>;

export interface ModalApi {
  picks: Picklists;
  open: (title: string, content: (close: () => void) => ReactNode) => void;
  version: number;
  bump: () => void;
}

export const ModalContext = createContext<ModalApi>(null as unknown as ModalApi);
export const useModals = () => useContext(ModalContext);

export function Modal({ title, onClose, top, children }: { title: string; onClose: () => void; top: boolean; children: ReactNode }) {
  useEffect(() => {
    if (!top) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, top]);

  return (
    <div data-modal className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-6 overflow-auto" onMouseDown={onClose}>
      <div
        className="bg-white rounded shadow-xl border border-gray-300 w-full max-w-4xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-hn-beige rounded-t">
          <h2 className="font-bold">{title}</h2>
          <button className="text-gray-500 hover:text-gray-900 text-lg leading-none" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}
