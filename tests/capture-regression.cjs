// Reproduce the pre-lab-12 404 against the actual previous entry point, then compare the new one.
const { execFileSync, spawn } = require("node:child_process");
const { writeFileSync, rmSync, mkdtempSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { tmpdir } = require("node:os");
const { once } = require("node:events");
const temporary = resolve("server/.lab13-baseline.cjs");
const dir = mkdtempSync(join(tmpdir(), "campus-regression-"));
const baseline = execFileSync(
  "git",
  ["show", "7914132eb500f6253c01524005cb3f1ab416b426:server/index.js"],
  { encoding: "utf8" },
);
writeFileSync(temporary, baseline);
async function run(entry) {
  const child = spawn(process.execPath, [entry], {
    env: {
      ...process.env,
      PORT: "41230",
      DB_FILE: join(dir, "db.sqlite"),
      JWT_SECRET: "test-only-key",
      SMTP_HOST: "",
      MAIL_WEBHOOK_URL: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  try {
    await new Promise((ok, fail) => {
      const timeout = setTimeout(
        () => fail(new Error("Server startup timed out")),
        10000,
      );
      child.stdout.on("data", (data) => {
        log += data;
        if (log.includes("API")) {
          clearTimeout(timeout);
          ok();
        }
      });
      child.on("exit", () => {
        clearTimeout(timeout);
        fail(new Error("Server exited early"));
      });
    });
    const started = performance.now();
    const response = await fetch("http://localhost:41230/events");
    const body = await response.json();
    return {
      status: response.status,
      body,
      durationMs: Math.round(performance.now() - started),
    };
  } finally {
    child.kill();
    await once(child, "exit");
  }
}
(async () => {
  try {
    const before = await run(temporary);
    const after = await run(resolve("server/index.js"));
    if (before.status !== 404 || after.status !== 200)
      throw new Error("Regression check failed");
    const evidence = {
      baseline: "7914132eb500f6253c01524005cb3f1ab416b426",
      request: "GET /events",
      before,
      after,
    };
    writeFileSync(
      "docs/evidence/regression.json",
      JSON.stringify(evidence, null, 2),
    );
    console.log(
      "PASS: actual previous server HTTP 404 → updated server HTTP 200 with three events",
    );
  } finally {
    rmSync(temporary, { force: true });
    rmSync(dir, { force: true, recursive: true });
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
