// Applies db/base.sql (first run only) and every pending file in db/migrations, all in one transaction.
// Usage: node --env-file=.env.local db/migrate.mjs
import { readFileSync, readdirSync } from "node:fs";
import pg from "pg";

const dir = new URL("./migrations/", import.meta.url);
// Migrations need a direct session, not Neon's transaction pooler.
const db = new pg.Client({ connectionString: process.env.DATABASE_URL.replace("-pooler.", ".") });
await db.connect();
try {
  await db.query("begin");
  const fresh = !(await db.query("select to_regclass('migrations.applied') as t")).rows[0].t;
  if (fresh) {
    await db.query("create schema migrations; create table migrations.applied(name text primary key, applied_at timestamptz not null default now())");
    await db.query(readFileSync(new URL("./base.sql", import.meta.url), "utf8"));
  }
  const done = new Set((await db.query("select name from migrations.applied")).rows.map((r) => r.name));
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    try { await db.query(readFileSync(new URL(name, dir), "utf8")); } catch (e) { throw new Error(`${name}: ${e.message}`); }
    await db.query("insert into migrations.applied(name) values($1)", [name]);
    console.log("applied", name);
  }
  await db.query("commit");
} catch (e) {
  await db.query("rollback");
  throw e;
} finally {
  await db.end();
}
