import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("monthly discovery enforces opt-in, independent votes, moderation and database permissions", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key); create table auth.sessions(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      grant usage on schema auth, public to anon, authenticated, service_role;
      grant execute on function auth.uid() to anon, authenticated, service_role;
      create table public.items(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users,
        url text not null, url_normalized text, favorite boolean not null default false);
    `);
    await db.exec(readFileSync("db/migrations/20261023000002_popular_monthly.sql", "utf8"));
    const users = Array.from({ length: 7 }, (_, i) => `00000000-0000-0000-0000-${String(i + 1).padStart(12, "0")}`);
    for (const id of users) {
      await db.query("insert into auth.users values ($1)", [id]);
      await db.query("insert into items(user_id,url,save_source) values ($1,'https://example.com/before-consent','capture')", [id]);
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
      await db.exec("set role authenticated; select public.set_discovery_preference(true); reset role;");
    }
    await db.exec("insert into items(user_id,url,save_source) select id,'https://example.com/reference','capture' from auth.users;");
    await db.exec("insert into items(user_id,url,save_source) select id,'https://example.com/import','import' from auth.users;");
    await db.exec("insert into items(user_id,url,save_source) select id,'https://example.com/featured','popular' from auth.users;");
    await db.exec("insert into items(user_id,url,save_source) select id,'https://example.com/private?token=secret','capture' from auth.users;");
    expect((await db.query("select * from discovery_signals where url like '%before-consent%'")).rows).toEqual([]);
    expect((await db.query("select * from discovery_signals")).rows).toHaveLength(7);
    // Delete/re-add retains the original vote date, rather than creating another independent vote.
    await db.query("delete from items where user_id=$1 and url='https://example.com/reference'", [users[0]]);
    await db.query("insert into items(user_id,url,save_source) values ($1,'https://www.example.com/reference/','capture')", [users[0]]);
    expect((await db.query("select * from discovery_signals")).rows).toHaveLength(7);
    await db.exec("update items set favorite=true where url like '%reference%';");
    await db.exec("update discovery_signals set first_saved_at=date_trunc('month',now())-interval '2 days';");
    // Opting out erases that user's eligible signals immediately.
    await db.exec("set role authenticated; select public.set_discovery_preference(false); reset role;");
    expect((await db.query("select * from discovery_signals")).rows).toHaveLength(6);
    const month = (await db.query<{ month: string }>("select (date_trunc('month',now())-interval '1 month')::date::text as month")).rows[0].month;
    await db.query("select prepare_popular_month($1)", [month]);
    expect((await db.query("select unique_savers,favourites,score from popular_monthly")).rows).toEqual([{ unique_savers: 6, favourites: 6, score: 12 }]);
    expect((await db.query("select title,description,tags,status from popular_resources")).rows).toEqual([{ title: "", description: "", tags: [], status: "pending" }]);
    await db.query("select publish_popular_month($1)", [month]);
    expect((await db.query<Record<string, unknown>>("select * from get_published_popular()")).rows).toEqual([]);
    await expect(db.exec("update popular_resources set status='approved'")).rejects.toThrow();
    await db.exec("update popular_resources set title='Public page title', tags=array['components/card'],reviewed_at=now(),status='approved';");
    await db.query("select publish_popular_month($1)", [month]);
    await db.exec("set role anon;");
    const visible = (await db.query<Record<string, unknown>>("select * from get_published_popular()")).rows;
    expect(visible).toHaveLength(1);
    expect(Object.keys(visible[0])).toEqual(["url", "title", "description", "image", "site_name", "tags"]);
    await expect(db.exec("select * from popular_resources")).rejects.toThrow(/permission denied/);
    await expect(db.query("select prepare_popular_month($1)", [month])).rejects.toThrow(/permission denied/);
    await db.exec("reset role; set role authenticated;");
    expect((await db.query("select * from discovery_preferences")).rows).toHaveLength(1);
    await expect(db.exec("insert into discovery_preferences(user_id) select id from auth.users limit 1")).rejects.toThrow(/permission denied/);
    await expect(db.exec("select * from discovery_signals")).rejects.toThrow(/permission denied/);
    await expect(db.exec("update popular_resources set status='approved'")).rejects.toThrow(/permission denied/);
    await db.exec("reset role; update items set favorite=false;");
    await db.query("select prepare_popular_month($1)", [month]);
    expect((await db.query("select score from popular_monthly")).rows).toEqual([{ score: 12 }]);
    await db.exec("update popular_resources set status='rejected';");
    expect((await db.query("select * from get_published_popular()")).rows).toEqual([]);
    await expect(db.exec("update popular_resources set tags=array['']")).rejects.toThrow();
    // A second month proves the five-user threshold, bounded shortlist and stable tie ordering.
    await db.exec("insert into items(user_id,url,save_source) select u.id,'https://example.com/resource-'||lpad(n::text,2,'0'),'capture' from auth.users u cross join generate_series(1,25) n;");
    for (const id of users.slice(0, 4)) await db.query("insert into items(user_id,url,save_source) values($1,'https://example.com/too-few','capture')", [id]);
    await db.exec("update discovery_signals set first_saved_at=date_trunc('month',now())-interval '1 month 2 days' where url like '%resource-%' or url like '%too-few%';");
    const earlier = (await db.query<{ month: string }>("select (date_trunc('month',now())-interval '2 months')::date::text as month")).rows[0].month;
    await db.query("select prepare_popular_month($1)", [earlier]);
    const ranked = (await db.query<{ url_key: string }>("select url_key from popular_monthly where month=$1 order by score desc,url_key", [earlier])).rows;
    expect(ranked).toHaveLength(20);
    expect(ranked[0].url_key).toBe("example.com/resource-01");
    expect(ranked.at(-1)?.url_key).toBe("example.com/resource-20");
    expect(ranked.some(row => row.url_key.includes("too-few"))).toBe(false);
    await expect(db.exec("select prepare_popular_month(date_trunc('month',now())::date)")).rejects.toThrow(/completed UTC/);
  } finally { await db.close(); }
}, 20_000);
