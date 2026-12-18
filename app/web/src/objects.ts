export type ObjectKey = "accounts" | "contacts" | "opportunities" | "tasks";
export type Letter = "A" | "C" | "O" | "T";

export interface Field {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "ref" | "pick";
  pick?: string;
  first?: boolean;
  ref?: ObjectKey;
  required?: boolean;
}

export interface Col {
  key: string;
  label: string;
  money?: boolean;
}

export interface ObjectDef {
  label: string;
  singular: string;
  cols: Col[];
  fields: Field[];
  buttons: Letter[];
}

export const LETTERS: Record<Letter, { title: string; bg: string; border: string; target: ObjectKey }> = {
  A: { title: "Account", bg: "#fde68a", border: "#fcd34d", target: "accounts" },
  C: { title: "Contacts", bg: "#bfdbfe", border: "#93c5fd", target: "contacts" },
  O: { title: "Opportunities", bg: "#bbf7d0", border: "#86efac", target: "opportunities" },
  T: { title: "Tasks", bg: "#ddd6fe", border: "#c4b5fd", target: "tasks" },
};

export const OBJECTS: Record<ObjectKey, ObjectDef> = {
  accounts: {
    label: "Accounts",
    singular: "Account",
    buttons: ["C", "O", "T"],
    cols: [
      { key: "name", label: "Name" },
      { key: "industry", label: "Industry" },
      { key: "status", label: "Status" },
      { key: "website", label: "Website" },
      { key: "phone", label: "Phone" },
      { key: "owner", label: "Owner" },
    ],
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "industry", label: "Industry", type: "pick", pick: "account.industry" },
      { key: "status", label: "Status", type: "pick", pick: "account.status", first: true },
      { key: "website", label: "Website" },
      { key: "phone", label: "Phone" },
      { key: "owner", label: "Owner", type: "pick", pick: "account.owner" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  contacts: {
    label: "Contacts",
    singular: "Contact",
    buttons: ["A", "T"],
    cols: [
      { key: "name", label: "Name" },
      { key: "account_name", label: "Account" },
      { key: "title", label: "Title" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
    fields: [
      { key: "first_name", label: "First name" },
      { key: "last_name", label: "Last name", required: true },
      { key: "account_id", label: "Account", type: "ref", ref: "accounts" },
      { key: "title", label: "Title" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
    ],
  },
  opportunities: {
    label: "Opportunities",
    singular: "Opportunity",
    buttons: ["A", "T"],
    cols: [
      { key: "name", label: "Name" },
      { key: "account_name", label: "Account" },
      { key: "stage", label: "Stage" },
      { key: "amount", label: "Amount", money: true },
      { key: "close_date", label: "Close date" },
    ],
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "account_id", label: "Account", type: "ref", ref: "accounts" },
      { key: "stage", label: "Stage", type: "pick", pick: "opportunity.stage", first: true },
      { key: "amount", label: "Amount", type: "number" },
      { key: "close_date", label: "Close date", type: "date" },
    ],
  },
  tasks: {
    label: "Tasks",
    singular: "Task",
    buttons: ["A"],
    cols: [
      { key: "subject", label: "Subject" },
      { key: "account_name", label: "Account" },
      { key: "contact_name", label: "Contact" },
      { key: "opportunity_name", label: "Opportunity" },
      { key: "due_date", label: "Due" },
      { key: "status", label: "Status" },
    ],
    fields: [
      { key: "subject", label: "Subject", required: true },
      { key: "account_id", label: "Account", type: "ref", ref: "accounts" },
      { key: "contact_id", label: "Contact", type: "ref", ref: "contacts" },
      { key: "opportunity_id", label: "Opportunity", type: "ref", ref: "opportunities" },
      { key: "due_date", label: "Due", type: "date" },
      { key: "status", label: "Status", type: "pick", pick: "task.status", first: true },
    ],
  },
};
