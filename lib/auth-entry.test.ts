import { expect, test } from "vitest";
import { accountIdentity } from "./auth-entry";

test("account chips use verified signup provider and the account identifier, without inventing email", () => {
  expect(accountIdentity({ app_metadata: { provider: "google" }, email: "you@example.com" })).toEqual({ provider: "google", account: "you@example.com" });
  expect(accountIdentity({ app_metadata: { provider: "custom:dribbble" }, user_metadata: { preferred_username: "designer", name: "Designer" } })).toEqual({ provider: "dribbble", account: "@designer" });
  expect(accountIdentity({ app_metadata: { provider: "github" }, user_metadata: { user_name: "octocat" } })?.account).toBe("@octocat");
  expect(accountIdentity({ app_metadata: { provider: "untrusted" }, email: "you@example.com" })).toBeUndefined();
});
