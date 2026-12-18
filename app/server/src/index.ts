import path from "node:path";
import { createApp } from "./app.js";
import { ensureAdmin, openDb, seedIfEmpty } from "./db.js";

const port = Number(process.env.PORT ?? 4817);
const dataDir = process.env.DATA_DIR ?? "/data";
const adminUser = process.env.ADMIN_USER || "admin";
const adminPassword = process.env.ADMIN_PASSWORD || "admin";

const db = openDb(path.join(dataDir, "crm.db"));
// An explicitly set ADMIN_PASSWORD always wins, which doubles as password recovery.
ensureAdmin(db, adminUser, adminPassword, Boolean(process.env.ADMIN_PASSWORD));
if (process.env.SEED_DEMO !== "false") seedIfEmpty(db);

const app = createApp(db, {
  webDir: process.env.WEB_DIR ?? path.resolve("../web/dist"),
  cookieSecure: process.env.COOKIE_SECURE === "true",
});

const server = app.listen(port, () => console.log(`simple-crm listening on :${port}`));
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, () => server.close(() => { db.close(); process.exit(0); }));
}
