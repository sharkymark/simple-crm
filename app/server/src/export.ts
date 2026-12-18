import express from "express";
import type { DB } from "./db.js";
import { resources } from "./resources.js";

// Neutralize spreadsheet formula injection: a text cell starting with = + - @ tab or CR is prefixed with '.
function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportRouter(db: DB): express.Router {
  const router = express.Router();

  router.get("/:object", (req, res) => {
    const r = resources[String(req.params.object)];
    if (!r) {
      res.status(404).json({ error: "unknown object" });
      return;
    }
    const rows = db
      .prepare(`SELECT ${r.select} FROM ${r.table} ${r.alias} ${r.joins} ORDER BY ${r.alias}.id`)
      .all() as Record<string, unknown>[];
    const cols = rows.length ? Object.keys(rows[0]) : (db.prepare(`SELECT ${r.select} FROM ${r.table} ${r.alias} ${r.joins} LIMIT 0`).columns().map((c) => c.name));
    const lines = [cols.join(","), ...rows.map((row) => cols.map((c) => cell(row[c])).join(","))];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("X-Row-Count", String(rows.length));
    res.send(lines.join("\r\n") + "\r\n");
  });

  return router;
}
