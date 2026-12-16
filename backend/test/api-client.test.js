import test from "node:test";
import assert from "node:assert/strict";
import { apiFetch } from "../../frontend/src/api.js";

test("client refreshes a failed protected request and retries once", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(url);
    return new Response("{}", { status: calls.length === 1 ? 401 : 200 });
  });
  assert.equal((await apiFetch("/auth/me")).status, 200);
  assert.deepEqual(calls, [
    "/api/auth/me",
    "/api/auth/refresh",
    "/api/auth/me",
  ]);
});

test("client shares one refresh for concurrent requests", async (t) => {
  let refreshes = 0,
    protectedCalls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url === "/api/auth/refresh") {
      refreshes++;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response("{}");
    }
    return new Response("{}", { status: ++protectedCalls <= 2 ? 401 : 200 });
  });
  const responses = await Promise.all([
    apiFetch("/readings"),
    apiFetch("/reports"),
  ]);
  assert.equal(refreshes, 1);
  assert.deepEqual(
    responses.map((r) => r.status),
    [200, 200],
  );
});

test("client does not refresh bad login or loop after failed refresh", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(url);
    return new Response("{}", { status: 401 });
  });
  assert.equal((await apiFetch("/auth/login", { method: "POST" })).status, 401);
  assert.deepEqual(calls, ["/api/auth/login"]);
  calls.length = 0;
  assert.equal((await apiFetch("/auth/me")).status, 401);
  assert.deepEqual(calls, ["/api/auth/me", "/api/auth/refresh"]);
});
