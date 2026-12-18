import { useEffect, useState, type ReactNode } from "react";
import { api, type Row } from "./api";
import { LETTERS, type Letter, type ObjectKey } from "./objects";
import ObjectTable from "./ObjectTable";
import RecordModal from "./RecordModal";

const TASK_FK: Partial<Record<ObjectKey, string>> = { accounts: "account_id", contacts: "contact_id", opportunities: "opportunity_id" };

type Open = (title: string, content: (close: () => void) => ReactNode) => void;

export function openLetter(l: Letter, object: ObjectKey, row: Row, open: Open) {
  const info = LETTERS[l];
  if (l === "A") {
    if (!row.account_id) return;
    open(`Account: ${row.account_name}`, (close) => <AccountLoader id={row.account_id} close={close} />);
    return;
  }
  const name = row.name ?? row.subject;
  const filter = l === "T" ? { [TASK_FK[object]!]: row.id } : { account_id: row.id };
  open(`${info.title} for ${name}`, () => <ObjectTable object={info.target} fixed={filter} />);
}

function AccountLoader({ id, close }: { id: number; close: () => void }) {
  const [row, setRow] = useState<Row>();
  useEffect(() => {
    api<Row>("GET", `/api/accounts/${id}`).then(setRow);
  }, [id]);
  return row ? <RecordModal object="accounts" row={row} close={close} /> : <p>Loading...</p>;
}
