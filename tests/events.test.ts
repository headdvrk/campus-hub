import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "node:http";
import { createEventsClient, EventsError } from "../src/services/eventsClient";
import { resolveApiBase } from "../src/utils/apiBase";

const dir = mkdtempSync(join(tmpdir(), "campus-events-"));
process.env.DB_FILE = join(dir, "auth.db");
process.env.JWT_SECRET = "test-only-secret";
let server: Server;
let base: string;
before(async () => {
  const { createApp } = await import("../server/src/app");
  server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address === "object");
  base = `http://127.0.0.1:${address.port}`;
});
after(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  const { db } = await import("../server/db.js");
  db.close(); // Windows also requires the SQLite file to be closed before removal.
  rmSync(dir, { recursive: true, force: true });
});
const json = async (path: string, method = "GET", body?: unknown) =>
  fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

test("health, list, GET by id and not found contracts", async () => {
  assert.deepEqual(await (await json("/health")).json(), { status: "ok" });
  const response = await json("/events");
  assert.equal(response.status, 200);
  const events = await response.json();
  assert.equal(events.length, 3);
  assert.deepEqual(await (await json("/events/1")).json(), {
    id: 1,
    title: "SQL Workshop",
    seats: 20,
  });
  for (const id of ["999999", "abc", "1.5", "-1"]) {
    const r = await json(`/events/${id}`);
    assert.equal(r.status, 404);
    assert.deepEqual(await r.json(), { error: "Not found" });
  }
});
test("invalid title/seats and malformed JSON do not mutate store", async () => {
  const before = await (await json("/events")).json();
  for (const body of [
    {},
    null,
    [],
    { title: " ", seats: 1 },
    { title: "A", seats: -1 },
    { title: "A", seats: 1.5 },
    { title: "A", seats: "20" },
    { title: 7, seats: 2 },
    { title: "a".repeat(121), seats: 2 },
    { title: "A", seats: 1_000_001 },
  ]) {
    assert.equal((await json("/events", "POST", body)).status, 400);
  }
  const malformed = await fetch(base + "/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{broken",
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await (await json("/events")).json(), before);
});
test("POST 201, trim, zero seats, DELETE 204 empty body, no ID reuse", async () => {
  const response = await json("/events", "POST", {
    title: "  New event  ",
    seats: 0,
  });
  assert.equal(response.status, 201);
  const item = await response.json();
  assert.equal(item.title, "New event");
  assert.equal(item.seats, 0);
  const deleted = await json(`/events/${item.id}`, "DELETE");
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), "");
  assert.equal((await json(`/events/${item.id}`, "DELETE")).status, 404);
  const next = await (
    await json("/events", "POST", { title: "Next", seats: 5 })
  ).json();
  assert(next.id > item.id);
  await json(`/events/${next.id}`, "DELETE");
});
test("DELETE allowed by CORS for Expo web and auth health preserved", async () => {
  const response = await fetch(base + "/events/1", {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:8081",
      "Access-Control-Request-Method": "DELETE",
    },
  });
  assert.equal(response.status, 204);
  assert.match(response.headers.get("access-control-allow-methods")!, /DELETE/);
  assert.equal(
    response.headers.get("access-control-allow-origin"),
    "http://localhost:8081",
  );
  assert.equal((await json("/api/health")).status, 200);
});
test("client complete CRUD and HTTP errors", async () => {
  const client = createEventsClient(base);
  assert.equal((await client.getEvents()).length, 3);
  const item = await client.createEvent("Client-created", 10);
  assert.deepEqual(await client.getEvent(item.id), item);
  await client.deleteEvent(item.id);
  await assert.rejects(
    client.getEvent(item.id),
    (e) => e instanceof EventsError && e.status === 404,
  );
});
test("empty is success; HTTP 500 and malformed payload are errors", async () => {
  const fake = (body: string, status = 200) =>
    createEventsClient("http://test", {
      fetcher: async () => new Response(body, { status }),
    });
  assert.deepEqual(await fake("[]").getEvents(), []);
  await assert.rejects(
    fake('{"error":"Test"}', 500).getEvents(),
    (e) => e instanceof EventsError && e.status === 500,
  );
  for (const body of ["oops", "{}", '[{"id":1,"title":"A","seats":"20"}]'])
    await assert.rejects(
      fake(body).getEvents(),
      (e) => e instanceof EventsError && e.kind === "invalid",
    );
});
test("timeout, network failure, user cancellation and retry", async () => {
  const slow: typeof fetch = async (_input, init) =>
    new Promise((_resolve, reject) => {
      if (init?.signal?.aborted) {
        reject(new DOMException("Aborted", "AbortError"));
        return;
      }
      init?.signal?.addEventListener(
        "abort",
        () => reject(new DOMException("Aborted", "AbortError")),
        { once: true },
      );
    });
  const client = createEventsClient("http://test", {
    fetcher: slow,
    timeoutMs: 20,
  });
  await assert.rejects(
    client.getEvents(),
    (e) => e instanceof EventsError && e.kind === "timeout",
  );
  const abort = new AbortController();
  const pending = client.getEvents(abort.signal);
  abort.abort();
  await assert.rejects(pending, { name: "AbortError" });
  let online = false;
  const retry = createEventsClient("http://test", {
    fetcher: async () => {
      if (!online) throw new TypeError("Network failed");
      return new Response("[]");
    },
  });
  await assert.rejects(
    retry.getEvents(),
    (e) => e instanceof EventsError && e.kind === "network",
  );
  online = true;
  assert.deepEqual(await retry.getEvents(), []);
});
test("request log contains status and duration, never body contents", async () => {
  const logs: unknown[] = [];
  const client = createEventsClient(base, { log: (entry) => logs.push(entry) });
  const item = await client.createEvent("PRIVATE_TEST_TITLE", 1);
  await client.deleteEvent(item.id);
  assert(!JSON.stringify(logs).includes("PRIVATE_TEST_TITLE"));
  assert(
    logs.some(
      (entry: any) =>
        entry.status === 201 && typeof entry.durationMs === "number",
    ),
  );
  const invalid = createEventsClient("http://test", {
    fetcher: async () => new Response('{"invalid":"schema"}'),
    log: (entry) => logs.push(entry),
  });
  await assert.rejects(
    invalid.getEvents(),
    (error) => error instanceof EventsError && error.kind === "invalid",
  );
  assert(
    logs.some(
      (entry: any) => entry.status === 200 && entry.error === "invalid",
    ),
  );
});
test("LAN detection, explicit override, browser, emulator and tunnel", () => {
  assert.equal(
    resolveApiBase(undefined, "172.20.10.2:8081"),
    "http://172.20.10.2:3000",
  );
  assert.equal(
    resolveApiBase("https://api.example.test/"),
    "https://api.example.test",
  );
  assert.equal(
    resolveApiBase(undefined, undefined, "localhost"),
    "http://localhost:3000",
  );
  assert.equal(
    resolveApiBase(undefined, undefined, undefined, true),
    "http://10.0.2.2:3000",
  );
  assert.equal(
    resolveApiBase(undefined, "test.exp.direct:80"),
    "http://localhost:3000",
  );
});
test("real server stop and restart recovers the same client", async () => {
  const { createApp } = await import("../server/src/app");
  let temporary = createApp().listen(0, "127.0.0.1");
  await once(temporary, "listening");
  const address = temporary.address();
  assert(address && typeof address === "object");
  const client = createEventsClient(`http://127.0.0.1:${address.port}`, {
    timeoutMs: 1000,
  });
  try {
    assert.equal((await client.getEvents()).length, 3);
    temporary.closeAllConnections();
    await new Promise<void>((resolve) => temporary.close(() => resolve()));
    await assert.rejects(
      client.getEvents(),
      (e) => e instanceof EventsError && e.kind === "network",
    );
    temporary = createApp().listen(address.port, "127.0.0.1");
    await once(temporary, "listening");
    assert.equal((await client.getEvents()).length, 3);
  } finally {
    temporary.closeAllConnections();
    await new Promise<void>((resolve) => temporary.close(() => resolve()));
  }
});
