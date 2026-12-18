import express from "express";
import fs from "node:fs";
import path from "node:path";
import { ZodError } from "zod";
import { adminRouter } from "./admin.js";
import { authRouter, requireAuth } from "./auth.js";
import type { DB } from "./db.js";
import { exportRouter } from "./export.js";
import { picklistRouter, validatePicks } from "./picklists.js";
import { resources, type Resource } from "./resources.js";

export interface AppOptions {
  webDir?: string;
  cookieSecure?: boolean;
}

function crudRouter(db: DB, name: string, r: Resource): express.Router {
  const router = express.Router();
  const base = `SELECT ${r.select} FROM ${r.table} ${r.alias} ${r.joins}`;
  const cols = Object.keys(r.schema.shape);

  router.get("/", (req, res) => {
    const where: string[] = [];
    const params: unknown[] = [];

    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (q) {
      where.push("(" + r.search.map((c) => `${c} LIKE ? ESCAPE '\\'`).join(" OR ") + ")");
      const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
      r.search.forEach(() => params.push(like));
    }
    for (const f of r.filters) {
      const v = req.query[f];
      if (typeof v === "string" && /^\d+$/.test(v)) {
        where.push(`${r.alias}.${f} = ?`);
        params.push(Number(v));
      }
    }

    const sortKey = typeof req.query.sort === "string" ? req.query.sort : "";
    const sortExpr = r.sort[sortKey] ?? r.defaultSort;
    const dir = req.query.dir === "desc" ? "DESC" : "ASC";
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? "500"), 10) || 500, 1), 1000);

    const sql = `${base} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY ${sortExpr} COLLATE NOCASE ${dir}, ${r.alias}.id ASC LIMIT ?`;
    res.json(db.prepare(sql).all(...params, limit));
  });

  router.get("/:id", (req, res) => {
    const row = db.prepare(`${base} WHERE ${r.alias}.id = ?`).get(Number(req.params.id));
    if (!row) {
      res.status(404).json({ error: "not found" });
      return;
    }
    res.json(row);
  });

  router.post("/", (req, res) => {
    const data = r.schema.parse(req.body ?? {});
    const bad = validatePicks(db, name, data);
    if (bad) {
      res.status(400).json({ error: bad });
      return;
    }
    const info = db
      .prepare(`INSERT INTO ${r.table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`)
      .run(...cols.map((c) => data[c] as never));
    res.status(201).json(db.prepare(`${base} WHERE ${r.alias}.id = ?`).get(info.lastInsertRowid));
  });

  router.put("/:id", (req, res) => {
    const id = Number(req.params.id);
    const data = r.schema.parse(req.body ?? {});
    const existing = db.prepare(`SELECT * FROM ${r.table} WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
    const bad = existing ? validatePicks(db, name, data, existing) : undefined;
    if (bad) {
      res.status(400).json({ error: bad });
      return;
    }
    const info = db
      .prepare(`UPDATE ${r.table} SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`)
      .run(...cols.map((c) => data[c] as never), id);
    if (info.changes === 0) {
      res.status(404).json({ error: "not found" });
      return;
    }
    res.json(db.prepare(`${base} WHERE ${r.alias}.id = ?`).get(id));
  });

  router.delete("/:id", (req, res) => {
    const info = db.prepare(`DELETE FROM ${r.table} WHERE id = ?`).run(Number(req.params.id));
    if (info.changes === 0) {
      res.status(404).json({ error: "not found" });
      return;
    }
    res.status(204).end();
  });

  return router;
}

export function createApp(db: DB, opts: AppOptions = {}): express.Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", true);
  app.use(express.json({ limit: "100kb" }));

  app.get("/healthz", (_req, res) => {
    db.prepare("SELECT 1").get();
    res.json({ ok: true });
  });

  const api = express.Router();
  api.use(authRouter(db, opts.cookieSecure ?? false));
  api.use(requireAuth(db));
  api.use("/admin", adminRouter(db));
  api.use("/picklists", picklistRouter(db));
  api.use("/export", exportRouter(db));
  for (const [name, r] of Object.entries(resources)) api.use(`/${name}`, crudRouter(db, name, r));
  api.use((_req, res) => {
    res.status(404).json({ error: "not found" });
  });
  app.use("/api", api);

  if (opts.webDir && fs.existsSync(opts.webDir)) {
    app.use(express.static(opts.webDir));
    app.use((req, res, next) => {
      if (req.method !== "GET") return next();
      res.sendFile(path.join(path.resolve(opts.webDir!), "index.html"));
    });
  }

  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: "invalid input", issues: err.issues });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: "invalid json" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "internal error" });
  });

  return app;
}
