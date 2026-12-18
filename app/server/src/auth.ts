import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response, Router } from "express";
import express from "express";
import type { DB } from "./db.js";

const COOKIE = "sid";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILURES = 10;
const WINDOW_MS = 5 * 60 * 1000;

export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
const hash = hashToken;

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

export function sessionUser(db: DB, req: Request): { id: number; username: string } | undefined {
  const token = readCookie(req, COOKIE);
  if (!token) return undefined;
  return db
    .prepare(
      "SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
    )
    .get(hash(token), Date.now()) as { id: number; username: string } | undefined;
}

export function requireAuth(db: DB) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!sessionUser(db, req)) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    next();
  };
}

export function authRouter(db: DB, cookieSecure: boolean): Router {
  const router = express.Router();
  const failures = new Map<string, { count: number; reset: number }>();

  const cookieAttrs = (maxAgeMs: number) =>
    `HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(maxAgeMs / 1000)}${cookieSecure ? "; Secure" : ""}`;

  router.post("/login", (req, res) => {
    const ip = req.ip ?? "unknown";
    const now = Date.now();
    const f = failures.get(ip);
    if (f && f.reset > now && f.count >= MAX_FAILURES) {
      res.status(429).json({ error: "too many attempts, try again later" });
      return;
    }
    const { username, password } = (req.body ?? {}) as { username?: unknown; password?: unknown };
    const user =
      typeof username === "string" && typeof password === "string"
        ? (db.prepare("SELECT id, username, password_hash FROM users WHERE username = ?").get(username) as
            | { id: number; username: string; password_hash: string }
            | undefined)
        : undefined;
    const ok = user && bcrypt.compareSync(password as string, user.password_hash);
    if (!user || !ok) {
      const cur = f && f.reset > now ? f : { count: 0, reset: now + WINDOW_MS };
      cur.count++;
      failures.set(ip, cur);
      res.status(401).json({ error: "invalid username or password" });
      return;
    }
    failures.delete(ip);
    db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
    const token = crypto.randomBytes(32).toString("hex");
    db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
      hash(token),
      user.id,
      now + SESSION_MS,
    );
    res.setHeader("Set-Cookie", `${COOKIE}=${token}; ${cookieAttrs(SESSION_MS)}`);
    res.json({ username: user.username });
  });

  router.post("/logout", (req, res) => {
    const token = readCookie(req, COOKIE);
    if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hash(token));
    res.setHeader("Set-Cookie", `${COOKIE}=; ${cookieAttrs(0)}`);
    res.json({ ok: true });
  });

  router.get("/me", (req, res) => {
    const user = sessionUser(db, req);
    if (!user) {
      res.status(401).json({ error: "unauthorized" });
      return;
    }
    res.json({ username: user.username });
  });

  return router;
}
