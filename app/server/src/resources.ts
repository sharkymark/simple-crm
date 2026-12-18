import { z } from "zod";

export interface Resource {
  table: string;
  alias: string;
  select: string;
  joins: string;
  schema: z.ZodObject<z.ZodRawShape>;
  search: string[];
  sort: Record<string, string>;
  filters: string[];
  defaultSort: string;
}

const text = z.string().trim().default("");
const fk = z.number().int().positive().nullable().default(null);

export const resources: Record<string, Resource> = {
  accounts: {
    table: "accounts",
    alias: "a",
    select: "a.*",
    joins: "",
    schema: z.object({
      name: z.string().trim().min(1),
      industry: text,
      website: text,
      phone: text,
      owner: text,
      status: text,
      notes: text,
    }),
    search: ["a.name", "a.industry", "a.website", "a.owner", "a.status", "a.notes"],
    sort: { name: "a.name", industry: "a.industry", owner: "a.owner", status: "a.status", phone: "a.phone", created_at: "a.created_at" },
    filters: [],
    defaultSort: "a.name",
  },
  contacts: {
    table: "contacts",
    alias: "c",
    select: "c.*, (c.first_name || ' ' || c.last_name) AS name, a.name AS account_name",
    joins: "LEFT JOIN accounts a ON a.id = c.account_id",
    schema: z.object({
      account_id: fk,
      first_name: text,
      last_name: z.string().trim().min(1),
      email: text,
      phone: text,
      title: text,
    }),
    search: ["c.first_name", "c.last_name", "c.email", "c.title", "a.name"],
    sort: { name: "c.last_name", account_name: "a.name", email: "c.email", title: "c.title", phone: "c.phone" },
    filters: ["account_id"],
    defaultSort: "c.last_name",
  },
  opportunities: {
    table: "opportunities",
    alias: "o",
    select: "o.*, a.name AS account_name",
    joins: "LEFT JOIN accounts a ON a.id = o.account_id",
    schema: z.object({
      account_id: fk,
      name: z.string().trim().min(1),
      stage: text,
      amount: z.number().min(0).default(0),
      close_date: text,
    }),
    search: ["o.name", "o.stage", "a.name"],
    sort: { name: "o.name", account_name: "a.name", stage: "o.stage", amount: "o.amount", close_date: "o.close_date" },
    filters: ["account_id"],
    defaultSort: "o.close_date",
  },
  tasks: {
    table: "tasks",
    alias: "t",
    select:
      "t.*, a.name AS account_name, (ct.first_name || ' ' || ct.last_name) AS contact_name, op.name AS opportunity_name",
    joins:
      "LEFT JOIN accounts a ON a.id = t.account_id LEFT JOIN contacts ct ON ct.id = t.contact_id LEFT JOIN opportunities op ON op.id = t.opportunity_id",
    schema: z.object({
      account_id: fk,
      contact_id: fk,
      opportunity_id: fk,
      subject: z.string().trim().min(1),
      due_date: text,
      status: text,
    }),
    search: ["t.subject", "t.status", "a.name", "ct.last_name", "op.name"],
    sort: { subject: "t.subject", account_name: "a.name", contact_name: "ct.last_name", opportunity_name: "op.name", due_date: "t.due_date", status: "t.status" },
    filters: ["account_id", "contact_id", "opportunity_id"],
    defaultSort: "t.due_date",
  },
};
