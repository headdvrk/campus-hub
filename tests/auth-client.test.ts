import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createAuthClient } from "../src/services/authClient";

const require = createRequire(import.meta.url);
const native = require("abort-controller/dist/abort-controller");

test("auth requests work with React Native's real AbortSignal polyfill", async () => {
  assert.equal(typeof native.AbortSignal.timeout, "undefined");
  const previous = globalThis.AbortController;
  globalThis.AbortController = native.AbortController;
  try {
    let sent = false;
    const api = createAuthClient("http://campus.test", {
      fetcher: async (url, init) => {
        sent = true;
        assert.equal(url, "http://campus.test/api/auth/register");
        assert.equal(init?.method, "POST");
        assert(init?.signal instanceof native.AbortSignal);
        assert.equal(init.signal.aborted, false);
        assert.deepEqual(JSON.parse(String(init.body)), {
          email: "student@example.test",
        });
        return new Response(JSON.stringify({ needsCode: true }), {
          status: 201,
        });
      },
    });
    assert.deepEqual(
      await api("/api/auth/register", { email: "student@example.test" }),
      {
        ok: true,
        status: 201,
        data: { needsCode: true },
      },
    );
    assert(
      sent,
      "request must reach fetch instead of being mistaken for a network error",
    );
  } finally {
    globalThis.AbortController = previous;
  }
});

test("session GET includes the token and keeps server errors", async () => {
  const api = createAuthClient("http://campus.test", {
    fetcher: async (_url, init) => {
      assert.equal(init?.method, "GET");
      assert.equal(
        (init?.headers as Record<string, string>).Authorization,
        "Bearer test-token",
      );
      assert.equal(init?.body, undefined);
      return new Response('{"error":"bad_credentials"}', { status: 401 });
    },
  });
  assert.deepEqual(await api("/api/me", undefined, "test-token"), {
    ok: false,
    status: 401,
    data: { error: "bad_credentials" },
  });
});

test("a hanging request times out with the React Native controller", async () => {
  const previous = globalThis.AbortController;
  globalThis.AbortController = native.AbortController;
  try {
    const api = createAuthClient("http://campus.test", {
      timeoutMs: 10,
      fetcher: async (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    });
    assert.deepEqual(await api("/api/health"), {
      ok: false,
      status: 0,
      data: { error: "network" },
    });
  } finally {
    globalThis.AbortController = previous;
  }
});

test("invalid JSON or a non-object response is not a successful session", async () => {
  for (const body of ["<html>Proxy error</html>", "null", "[]", '"ok"']) {
    const api = createAuthClient("http://campus.test", {
      fetcher: async () => new Response(body),
    });
    assert.deepEqual(await api("/api/auth/login", {}), {
      ok: false,
      status: 200,
      data: { error: "invalid_response" },
    });
  }
});

test("network failures allow a later retry; successful requests clear their timer", async () => {
  let online = false;
  let signal: AbortSignal | undefined;
  const api = createAuthClient("http://campus.test", {
    timeoutMs: 10,
    fetcher: async (_url, init) => {
      if (!online) throw new TypeError("Network failed");
      signal = init?.signal ?? undefined;
      return new Response('{"ok":true}');
    },
  });
  assert.equal((await api("/api/health")).status, 0);
  online = true;
  assert.equal((await api("/api/health")).ok, true);
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(signal?.aborted, false);
});
