import express from "express";
import type { DB } from "./db.js";

export const PICKLISTS: Record<string, { label: string; table: string; column: string; defaults: string[] }> = {
  "account.industry": {
    label: "Account industry",
    table: "accounts",
    column: "industry",
    defaults: [
      "Technology", "Financial Services", "Banking", "Insurance", "Healthcare", "Defense", "Government",
      "Education", "Energy", "Utilities", "Manufacturing", "Automotive", "Transportation", "Retail",
      "Consumer Goods", "Food & Beverage", "Hospitality", "Media", "Telecommunications", "Construction",
      "Consulting", "Biotechnology",
    ],
  },
  "account.status": {
    label: "Account status",
    table: "accounts",
    column: "status",
    defaults: ["Prospect", "Active", "Customer", "Churned"],
  },
  "account.owner": { label: "Account owner", table: "accounts", column: "owner", defaults: ["admin"] },
  "opportunity.stage": {
    label: "Opportunity stage",
    table: "opportunities",
    column: "stage",
    defaults: ["Qualification", "Discovery", "Validation", "Negotiation", "Closed Won", "Closed Lost"],
  },
  "task.status": {
    label: "Task status",
    table: "tasks",
    column: "status",
    defaults: ["Not Started", "In Progress", "Completed"],
  },
};

export const RESOURCE_PICKS: Record<string, Record<string, string>> = {
  accounts: { industry: "account.industry", status: "account.status", owner: "account.owner" },
  opportunities: { stage: "opportunity.stage" },
  tasks: { status: "task.status" },
};

export function seedPicklists(db: DB): void {
  const n = (db.prepare("SELECT COUNT(*) AS n FROM picklists").get() as { n: number }).n;
  if (n > 0) return;
  const ins = db.prepare("INSERT INTO picklists (field, value, sort_order) VALUES (?, ?, ?)");
  db.transaction(() => {
    for (const [field, p] of Object.entries(PICKLISTS)) p.defaults.forEach((v, i) => ins.run(field, v, i));
  })();
}

/** Returns an error message, or undefined when every picklist column holds an allowed value. */
export function validatePicks(
  db: DB,
  resource: string,
  data: Record<string, unknown>,
  existing?: Record<string, unknown>,
): string | undefined {
  for (const [col, field] of Object.entries(RESOURCE_PICKS[resource] ?? {})) {
    const v = data[col];
    if (typeof v !== "string" || v === "") continue;
    if (existing && existing[col] === v) continue;
    if (!db.prepare("SELECT 1 FROM picklists WHERE field = ? AND value = ? AND active = 1").get(field, v)) {
      return `"${v}" is not an allowed ${PICKLISTS[field].label.toLowerCase()}`;
    }
  }
  return undefined;
}

export function picklistRouter(db: DB): express.Router {
  const router = express.Router();

  const known = (req: express.Request, res: express.Response) => {
    const field = String(req.params.field);
    if (!PICKLISTS[field]) {
      res.status(404).json({ error: "unknown picklist" });
      return undefined;
    }
    return field;
  };
  const value = (req: express.Request) => (typeof req.query.value === "string" ? req.query.value : "");
  const clean = (v: unknown) => (typeof v === "string" ? v.trim() : "");

  router.get("/", (_req, res) => {
    const out: Record<string, { label: string; items: { value: string; active: boolean }[] }> = {};
    for (const [field, p] of Object.entries(PICKLISTS)) out[field] = { label: p.label, items: [] };
    const rows = db
      .prepare("SELECT field, value, active FROM picklists ORDER BY field, sort_order, value")
      .all() as { field: string; value: string; active: number }[];
    for (const r of rows) out[r.field]?.items.push({ value: r.value, active: r.active === 1 });
    res.json(out);
  });

  router.post("/:field", (req, res) => {
    const field = known(req, res);
    if (!field) return;
    const v = clean(req.body?.value);
    if (!v) {
      res.status(400).json({ error: "value required" });
      return;
    }
    if (db.prepare("SELECT 1 FROM picklists WHERE field = ? AND value = ?").get(field, v)) {
      res.status(409).json({ error: "value already exists" });
      return;
    }
    const max = db.prepare("SELECT COALESCE(MAX(sort_order), -1) AS m FROM picklists WHERE field = ?").get(field) as { m: number };
    db.prepare("INSERT INTO picklists (field, value, sort_order) VALUES (?, ?, ?)").run(field, v, max.m + 1);
    res.status(201).json({ ok: true });
  });

  router.put("/:field/order", (req, res) => {
    const field = known(req, res);
    if (!field) return;
    const values = req.body?.values;
    if (!Array.isArray(values) || values.some((x) => typeof x !== "string")) {
      res.status(400).json({ error: "values array required" });
      return;
    }
    const upd = db.prepare("UPDATE picklists SET sort_order = ? WHERE field = ? AND value = ?");
    db.transaction(() => values.forEach((v: string, i: number) => upd.run(i, field, v)))();
    res.json({ ok: true });
  });

  router.put("/:field", (req, res) => {
    const field = known(req, res);
    if (!field) return;
    const current = value(req);
    if (!db.prepare("SELECT 1 FROM picklists WHERE field = ? AND value = ?").get(field, current)) {
      res.status(404).json({ error: "value not found" });
      return;
    }
    const { table, column } = PICKLISTS[field];
    const newValue = req.body?.newValue === undefined ? undefined : clean(req.body.newValue);
    if (newValue !== undefined) {
      if (!newValue) {
        res.status(400).json({ error: "value required" });
        return;
      }
      if (newValue !== current && db.prepare("SELECT 1 FROM picklists WHERE field = ? AND value = ?").get(field, newValue)) {
        res.status(409).json({ error: "value already exists" });
        return;
      }
    }
    db.transaction(() => {
      if (typeof req.body?.active === "boolean") {
        db.prepare("UPDATE picklists SET active = ? WHERE field = ? AND value = ?").run(req.body.active ? 1 : 0, field, current);
      }
      if (newValue !== undefined && newValue !== current) {
        db.prepare("UPDATE picklists SET value = ? WHERE field = ? AND value = ?").run(newValue, field, current);
        db.prepare(`UPDATE ${table} SET ${column} = ? WHERE ${column} = ?`).run(newValue, current);
      }
    })();
    res.json({ ok: true });
  });

  router.delete("/:field", (req, res) => {
    const field = known(req, res);
    if (!field) return;
    const current = value(req);
    const { table, column } = PICKLISTS[field];
    const used = db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`).get(current) as { n: number };
    if (used.n > 0) {
      res.status(409).json({ error: `in use by ${used.n} record(s); deactivate it instead` });
      return;
    }
    db.prepare("DELETE FROM picklists WHERE field = ? AND value = ?").run(field, current);
    res.status(204).end();
  });

  return router;
}
