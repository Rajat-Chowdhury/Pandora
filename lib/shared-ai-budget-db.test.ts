import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("shared AI reservations enforce a fixed UTC allowance, release failures and deny browser access", async () => {
  const db = new PGlite();
  const user = "00000000-0000-0000-0000-000000000001";
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key); create table auth.sessions(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema auth,public to anon,authenticated,service_role;`);
    await db.exec(readFileSync("db/migrations/20261021010000_shared_ai_usage.sql", "utf8"));
    await db.exec(readFileSync("db/migrations/20261023000003_atomic_ai_allowance.sql", "utf8"));
    await db.query("insert into auth.users values ($1)", [user]);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
    await db.exec("set timezone='Pacific/Auckland';");
    const today = (await db.query<{ day: string }>("select (now() at time zone 'UTC')::date::text as day")).rows[0].day;
    await db.query("insert into ai_usage(user_id,day,calls) values ($1,$2,59)", [user,today]);
    await db.exec("set role service_role;");
    const reserve = async () => (await db.query<{ id: string | null }>("select reserve_shared_ai($1) as id", [user])).rows[0].id;
    const settle = async (id: string, success: boolean) => (await db.query<{ ok: boolean }>("select finish_shared_ai($1,$2) as ok", [id,success])).rows[0].ok;
    const ids = await Promise.all(Array.from({ length: 8 }, reserve));
    expect(ids.filter(Boolean)).toHaveLength(1);
    const id = ids.find(Boolean)!;
    expect((await db.query<{ n: number }>("select shared_ai_used() as n")).rows[0].n).toBe(60);
    expect(await settle(id,false)).toBe(true);
    expect(await settle(id,false)).toBe(false);
    const replacement = (await reserve())!;
    expect(replacement).toBeTruthy();
    expect(await settle(replacement,true)).toBe(true);
    expect(await settle(replacement,true)).toBe(true);
    expect(await settle(replacement,false)).toBe(false);
    expect(await reserve()).toBeNull();
    await db.exec("reset role;");
    expect((await db.query("select calls from ai_usage where user_id=$1 and day=$2", [user,today])).rows).toEqual([{ calls: 60 }]);
    // A crashed request's expired hold frees a slot; its late response cannot be charged or delivered.
    await db.query("update ai_usage set calls=59 where user_id=$1", [user]);
    const abandoned = (await reserve())!;
    await db.query("update ai_reservations set expires_at=now()-interval '1 second' where id=$1", [abandoned]);
    expect(await settle(abandoned,true)).toBe(false);
    const recovered = (await reserve())!;
    expect(recovered).toBeTruthy();
    // Midnight settlement belongs to the reservation's UTC day, never tomorrow's budget.
    await db.query("insert into ai_usage(user_id,day,calls) values($1,$2::date-1,0)", [user,today]);
    await db.query("update ai_reservations set day=$2::date-1 where id=$1", [recovered,today]);
    expect(await settle(recovered,true)).toBe(true);
    expect((await db.query("select calls from ai_usage where user_id=$1 and day=$2::date-1", [user,today])).rows).toEqual([{ calls: 1 }]);
    expect((await db.query("select calls from ai_usage where user_id=$1 and day=$2", [user,today])).rows).toEqual([{ calls: 59 }]);
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role};`);
      await expect(reserve()).rejects.toThrow(/permission denied/);
      await expect(settle(replacement,false)).rejects.toThrow(/permission denied/);
      await expect(db.exec("select take_shared_ai(999999)")).rejects.toThrow(/permission denied/);
      await expect(db.exec("select * from ai_reservations")).rejects.toThrow(/permission denied/);
      await db.exec("reset role;");
    }
  } finally { await db.close(); }
}, 20_000);
