import { test } from "node:test";
import assert from "node:assert/strict";
import { UserClientPool } from "../src/user-client-pool.js";

// Login singleflight, shared refresh, late 401s, outage and cooldown behaviour
// are covered by upstream's client tests. This file keeps the multi-user pool.

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

function login(token: string): Response {
  return json({
    accessToken: token,
    refreshToken: "synthetic-refresh",
    accessTokenExpiresAt: "2099-01-01T00:00:00.000Z",
    refreshTokenExpiresAt: "2099-02-01T00:00:00.000Z",
    sessionId: 7,
    user: { id: 12, username: "synthetic-user" },
  });
}

test("new SSE sessions reuse clients only for the same username AND credentials", async () => {
  let logins = 0;
  const pool = new UserClientPool("https://example.test", (async (
    input: string | URL | Request,
  ) => {
    const path = new URL(String(input)).pathname;
    if (path.endsWith("/auth/login")) {
      logins++;
      return login("access-1");
    }
    return json([]);
  }) as typeof fetch);
  const user = { username: "alice", password: "test-1" };
  await Promise.all(
    Array.from({ length: 20 }, () => pool.get({ ...user }).listLibraries()),
  );
  assert.equal(logins, 1);
  assert.equal(pool.get(user), pool.get({ ...user }));
  assert.notEqual(pool.get(user), pool.get({ username: "bob", password: "test-1" }));
  assert.notEqual(pool.get(user), pool.get({ username: "alice", password: "test-2" }));
});
