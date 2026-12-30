# Connect your own AI app (D-443)

People paste `https://<site>/api/mcp` into Claude (Settings, Connectors, Add custom connector) or another MCP client, sign in to Pandora and choose Allow. Their own AI then searches, saves, tags and favourites links. Nothing here uses Pandora AI.

## Tools
| Tool | Does | Needs |
|---|---|---|
| `search_links` | Search or list links, 50 at most per page | `library:read` |
| `get_link` | One link with its picture (512px), description, note, look and colours, for use in a project | `library:read` |
| `list_tags` | Every tag path | `library:read` |
| `save_link` | Save a link with the title, note, tags and look the app supplies | `library:write` |
| `set_link_tags` | Replace a link's tags | `library:write` |
| `set_favorite` | Favourite or unfavourite | `library:write` |
| `check_links` | Check up to 10 due links, with the app's own monthly rules | `library:write` |
| `delete_dead_links` | Permanently delete up to 50 links already confirmed dead | `library:write` |

## Where things are
- `lib/mcp-auth.ts`: the OAuth server, token and permission check, connected apps. `lib/mcp-server.ts`: the tools. `lib/library.ts`: saving and tagging rules shared with the app.
- Public addresses: `/api/mcp`, `/auth/oauth2/{authorize,token,revoke}`, `/auth/jwks`, three under `/.well-known`, and the pages `/connect` and `/connect/allow`. Every other Better Auth endpoint answers 404. `lib/mcp-db.test.ts` fails if a route is added.
- Tables: `db/migrations/20261231000000_mcp.sql`, in schema `auth` with no API grants.

## Rules to keep
- The account comes only from the verified token. Tools never take an account id, and queries go through `accountDb(sub)` so row level security decides.
- Never import `lib/ai` from the connector, and never save with `needsTag`: both would spend Pandora AI.
- A live token is not enough: `withGrant` also reads `auth."oauthConsent"` on every request.
- The only delete is `delete_dead_links`, and the database query itself requires `health = 'dead'`. No tool may set `health`; only Pandora's own check does. A tricked AI therefore can't remove a working link.
- Page text is untrusted. Keep the warning in tool descriptions.
- The app chooses its own name, so always show its web address beside it.

## Limits
120 connector calls a minute per person, plus the app's own limits (30 page reads and 120 saves a minute, 200 new links a day, 1,000 links). One Add at a time, shared with the app. Token requests: 120 a minute per address.

## Rollout
1. Apply the migration: `node --env-file=.env.local db/migrate.mjs`. It is additive, so the live app is unaffected.
2. No new settings. `BETTER_AUTH_URL` must be the exact public https address without a trailing slash.
3. Deploy.
4. Open `https://<site>/.well-known/oauth-protected-resource/api/mcp`; `resource` must be the address people paste.
5. Connect from Claude with a spare account, save one link, disconnect it in Settings, and check that Claude is refused.

To switch it off, delete `app/api/mcp/route.ts` and deploy; saved permissions stay unused.

## Known limits
- An app must publish a client ID document (Claude and Claude Code do) or it can't connect. Apps that only support open registration are refused.
- Expired renewal tokens are not cleaned up: about one row an hour for each app in constant use. Delete old rows of `auth."oauthRefreshToken"` if the table grows.
