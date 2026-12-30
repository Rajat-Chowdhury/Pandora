import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("message preferences enforce visits, eligibility, cooldowns, legacy answers and account isolation", async () => {
  const db = new PGlite();
  const a = "00000000-0000-0000-0000-000000000001", b = "00000000-0000-0000-0000-000000000002";
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key); create table auth.sessions(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema public,auth to anon,authenticated;
      create table profiles(id uuid primary key references auth.users,created_at timestamptz not null default now()-interval '8 days',onboarded_at timestamptz default now(),share_prompted_at timestamptz);
      create table items(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users);
      insert into auth.users values ('${a}'),('${b}'); insert into profiles(id) select id from auth.users;
      insert into items(user_id) select '${a}'::uuid from generate_series(1,10);
      update profiles set share_prompted_at=now()-interval '1 day' where id='${b}';`);
    await db.exec(readFileSync("db/migrations/20261025000001_workspace_messages.sql", "utf8"));
    const call = async (user: string, event: string, kind: string | null = null) => {
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
      await db.exec("set role authenticated");
      try { return (await db.query<{ visits: number; claimed: boolean; share_done_at: string | null }>("select * from workspace_message($1,$2)", [event, kind])).rows[0]; }
      finally { await db.exec("reset role"); }
    };
    expect((await call(a, "visit")).visits).toBe(1);
    expect((await call(a, "visit")).visits).toBe(1);
    expect((await call(a, "show", "install")).claimed).toBe(false);
    await db.exec("update workspace_messages set last_seen_at=now()-interval '31 minutes'");
    expect((await call(a, "visit")).visits).toBe(2);
    expect((await call(a, "show", "install")).claimed).toBe(true);
    expect((await call(a, "show", "install")).claimed).toBe(false);
    await db.exec("update workspace_messages set last_seen_at=now()-interval '31 minutes',last_prompt_at=now()-interval '13 days'");
    expect((await call(a, "visit")).visits).toBe(3);
    expect((await call(a, "show", "share")).claimed).toBe(false);
    await db.exec("update workspace_messages set last_prompt_at=now()-interval '14 days'");
    expect((await call(a, "show", "share")).claimed).toBe(true);
    await call(a, "dismiss", "share");
    expect((await db.query<{ snoozed: boolean }>("select share_next_at>now()+interval '59 days' as snoozed from workspace_messages")).rows[0].snoozed).toBe(true);
    await db.exec("update workspace_messages set last_seen_at=now()-interval '31 minutes',last_prompt_at=now()-interval '1 day'");
    await call(a, "visit");
    expect((await call(a, "show", "share")).claimed).toBe(false);
    await call(a, "shared");
    await db.exec("update workspace_messages set share_next_at=now()-interval '1 day'");
    expect((await call(a, "show", "share")).claimed).toBe(false);
    expect((await call(b, "visit")).share_done_at).not.toBeNull();
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [a]);
    await db.exec("set role authenticated");
    expect((await db.query("select user_id from workspace_messages")).rows).toEqual([{ user_id: a }]);
    await expect(db.exec("update workspace_messages set visits=100")).rejects.toThrow(/permission denied/);
    await db.exec("reset role; set role anon");
    await expect(db.exec("select * from workspace_message('visit')")).rejects.toThrow(/permission denied/);
    await db.exec("reset role");
    await expect(call(a, "show", "other")).rejects.toThrow(/Invalid message event/);
  } finally { await db.close(); }
}, 20_000);
