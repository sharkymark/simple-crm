import bcrypt from "bcryptjs";
import express from "express";
import { hashToken, sessionUser } from "./auth.js";
import type { DB } from "./db.js";
import { seedDemo } from "./seed.js";

export function adminRouter(db: DB): express.Router {
  const router = express.Router();

  router.post("/password", (req, res) => {
    const user = sessionUser(db, req)!;
    const { current, next } = (req.body ?? {}) as { current?: unknown; next?: unknown };
    if (typeof current !== "string" || typeof next !== "string") {
      res.status(400).json({ error: "current and next password required" });
      return;
    }
    if (next.length < 8) {
      res.status(400).json({ error: "new password must be at least 8 characters" });
      return;
    }
    const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash: string };
    if (!bcrypt.compareSync(current, row.password_hash)) {
      res.status(403).json({ error: "current password is incorrect" });
      return;
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(bcrypt.hashSync(next, 10), user.id);
    const token = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").run(
      user.id,
      token ? hashToken(decodeURIComponent(token)) : "",
    );
    res.json({ ok: true });
  });

  router.post("/reset", (req, res) => {
    const mode = (req.body as { mode?: unknown } | undefined)?.mode;
    if (mode !== "demo" && mode !== "empty") {
      res.status(400).json({ error: "mode must be demo or empty" });
      return;
    }
    db.transaction(() => {
      for (const t of ["tasks", "opportunities", "contacts", "accounts"]) db.prepare(`DELETE FROM ${t}`).run();
      if (mode === "demo") seedDemo(db);
    })();
    res.json({ ok: true });
  });

  return router;
}
