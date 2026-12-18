import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp } from "../src/app.js";
import { ensureAdmin, openDb, seedIfEmpty } from "../src/db.js";

let server: Server;
let base: string;
let cookie = "";

async function call(method: string, url: string, body?: unknown, withCookie = true) {
  const res = await fetch(base + url, {
    method,
    headers: { "content-type": "application/json", ...(withCookie && cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { res, json: text ? JSON.parse(text) : null };
}

before(async () => {
  const db = openDb(":memory:");
  ensureAdmin(db, "admin", "pw12345");
  seedIfEmpty(db);
  server = createApp(db).listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

test("rejects unauthenticated API calls but allows healthz", async () => {
  assert.equal((await call("GET", "/api/accounts", undefined, false)).res.status, 401);
  assert.equal((await call("GET", "/healthz", undefined, false)).res.status, 200);
});

test("login fails with bad password, succeeds with good", async () => {
  assert.equal((await call("POST", "/api/login", { username: "admin", password: "nope" }, false)).res.status, 401);
  const { res } = await call("POST", "/api/login", { username: "admin", password: "pw12345" }, false);
  assert.equal(res.status, 200);
  cookie = (res.headers.get("set-cookie") ?? "").split(";")[0];
  assert.match(cookie, /^sid=/);
});

test("account CRUD round trip with cascade", async () => {
  const created = await call("POST", "/api/accounts", { name: "Zeta Corp", industry: "Technology" });
  assert.equal(created.res.status, 201);
  const id = created.json.id;
  const contact = await call("POST", "/api/contacts", { account_id: id, last_name: "Zed" });
  assert.equal(contact.json.account_name, "Zeta Corp");
  const upd = await call("PUT", `/api/accounts/${id}`, { name: "Zeta Inc", industry: "Technology" });
  assert.equal(upd.json.name, "Zeta Inc");
  assert.equal((await call("DELETE", `/api/accounts/${id}`)).res.status, 204);
  assert.equal((await call("GET", `/api/contacts/${contact.json.id}`)).res.status, 404);
});

test("validation errors return 400", async () => {
  assert.equal((await call("POST", "/api/accounts", { name: "" })).res.status, 400);
});

test("sort, q filter, and relation filter", async () => {
  const asc = (await call("GET", "/api/accounts?sort=name&dir=asc")).json;
  const desc = (await call("GET", "/api/accounts?sort=name&dir=desc")).json;
  assert.equal(asc[0].name, desc[desc.length - 1].name);
  const q = (await call("GET", "/api/accounts?q=anthropic")).json;
  assert.equal(q.length, 1);
  assert.equal(q[0].name, "Anthropic");
  const tasks = (await call("GET", "/api/tasks?account_id=1")).json;
  assert.ok(tasks.length > 0 && tasks.every((t: { account_id: number }) => t.account_id === 1));
  const injected = await call("GET", "/api/accounts?sort=name;DROP TABLE accounts");
  assert.equal(injected.res.status, 200);
});

test("change password, then reset data", async () => {
  assert.equal((await call("POST", "/api/admin/password", { current: "bad", next: "newpassword1" })).res.status, 403);
  assert.equal((await call("POST", "/api/admin/password", { current: "pw12345", next: "short" })).res.status, 400);
  assert.equal((await call("POST", "/api/admin/password", { current: "pw12345", next: "newpassword1" })).res.status, 200);
  assert.equal((await call("GET", "/api/me")).res.status, 200);
  assert.equal((await call("POST", "/api/login", { username: "admin", password: "pw12345" }, false)).res.status, 401);
  assert.equal((await call("POST", "/api/login", { username: "admin", password: "newpassword1" }, false)).res.status, 200);

  assert.equal((await call("POST", "/api/admin/reset", { mode: "empty" })).res.status, 200);
  assert.equal((await call("GET", "/api/accounts")).json.length, 0);
  assert.equal((await call("POST", "/api/admin/reset", { mode: "demo" })).res.status, 200);
  assert.equal((await call("GET", "/api/accounts")).json.length, 10);
  assert.equal((await call("POST", "/api/admin/reset", { mode: "bogus" })).res.status, 400);
});

test("picklists: validation, rename cascade, in-use delete, deactivate", async () => {
  const lists = (await call("GET", "/api/picklists")).json;
  assert.ok(lists["account.industry"].items.some((i: { value: string }) => i.value === "Technology"));
  assert.equal((await call("POST", "/api/accounts", { name: "X", industry: "Not A Real Industry" })).res.status, 400);
  assert.equal((await call("POST", "/api/accounts", { name: "X", industry: "Technology", status: "Prospect", owner: "admin" })).res.status, 201);

  assert.equal((await call("POST", "/api/picklists/account.industry", { value: "Space" })).res.status, 201);
  assert.equal((await call("POST", "/api/picklists/account.industry", { value: "Space" })).res.status, 409);
  const acct = (await call("POST", "/api/accounts", { name: "Orbital", industry: "Space" })).json;
  assert.equal((await call("PUT", "/api/picklists/account.industry?value=Space", { newValue: "Aerospace" })).res.status, 200);
  assert.equal((await call("GET", `/api/accounts/${acct.id}`)).json.industry, "Aerospace");

  assert.equal((await call("DELETE", "/api/picklists/account.industry?value=Aerospace")).res.status, 409);
  assert.equal((await call("PUT", "/api/picklists/account.industry?value=Aerospace", { active: false })).res.status, 200);
  assert.equal((await call("POST", "/api/accounts", { name: "Y", industry: "Aerospace" })).res.status, 400);
  assert.equal((await call("PUT", `/api/accounts/${acct.id}`, { name: "Orbital", industry: "Aerospace" })).res.status, 200);
  assert.equal((await call("DELETE", `/api/accounts/${acct.id}`)).res.status, 204);
  assert.equal((await call("DELETE", "/api/picklists/account.industry?value=Aerospace")).res.status, 204);
});

test("csv export: header, count, quoting, formula neutralizing", async () => {
  await call("POST", "/api/accounts", { name: '=cmd|x', industry: "Technology", notes: 'has, comma and "quote"' });
  const res = await fetch(base + "/api/export/accounts", { headers: { cookie } });
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /text\/csv/);
  const text = await res.text();
  const lines = text.trim().split("\r\n");
  assert.equal(lines[0].split(",")[0], "id");
  assert.equal(Number(res.headers.get("x-row-count")), (await call("GET", "/api/accounts")).json.length);
  assert.ok(text.includes("'=cmd|x"));
  assert.ok(text.includes('"has, comma and ""quote"""'));
  assert.equal((await call("GET", "/api/export/nope")).res.status, 404);
  assert.equal((await fetch(base + "/api/export/accounts")).status, 401);
});
