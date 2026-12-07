// Run from the repository root after flutter pub get. Uses a local web build.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("@playwright/test");

async function main() {
  const root = path.resolve("campus_hub_flutter");
  const source = path.join(root, "lib/main.dart");
  const original = fs.readFileSync(source, "utf8");
  const messages = [];
  const flutter = spawn(
    process.env.FLUTTER_BIN || "flutter",
    [
      "run",
      "-d",
      "web-server",
      "--web-port=8083",
      "--web-hostname=127.0.0.1",
      "--no-web-resources-cdn",
    ],
    {
      cwd: root,
      env: { ...process.env, CI: "true", FLUTTER_SUPPRESS_ANALYTICS: "true" },
      stdio: "pipe",
    },
  );
  let browser;
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(
        () => reject(new Error("Flutter startup timed out")),
        120000,
      );
      flutter.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });
      flutter.on("exit", (code) => {
        clearTimeout(timeout);
        reject(new Error(`Flutter exited: ${code}`));
      });
      for (const stream of [flutter.stdout, flutter.stderr])
        stream.on("data", (data) => {
          const text = data.toString();
          messages.push(text);
          process.stdout.write(text);
          if (text.includes("http://127.0.0.1:8083")) {
            clearTimeout(timeout);
            resolve();
          }
        });
    });
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--no-sandbox"],
    });
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") console.log(message.text());
    });
    await page.goto("http://127.0.0.1:8083");
    await page
      .locator("flt-semantics-placeholder")
      .waitFor({ state: "attached", timeout: 60000 });
    await page
      .locator("flt-semantics-placeholder")
      .evaluate((node) => node.click());
    const details = page.getByRole("button", {
      name: "Толығырақ",
      exact: true,
    });
    await details.first().waitFor({ timeout: 60000 });
    await page.screenshot({ path: "docs/evidence/14-flutter-list.png" });
    const checked = [];
    for (const event of [
      { title: "SQL Workshop", seats: 20 },
      { title: "AppStorm Meetup", seats: 35 },
      { title: "IT Hackathon", seats: 50 },
    ]) {
      await details.nth(checked.length).click();
      await page
        .getByText(`Орын саны: ${event.seats}`, { exact: true })
        .waitFor();
      if (!checked.length)
        await page.screenshot({ path: "docs/evidence/14-flutter-dialog.png" });
      await page.getByRole("button", { name: "Жабу", exact: true }).click();
      checked.push(event.title);
    }
    // Exercise actual hot reload, then restore the submitted source and reload again.
    fs.writeFileSync(
      source,
      original.replace(
        "title: const Text('Campus Hub'),",
        "title: const Text('Campus Hub · Reload'),",
      ),
    );
    flutter.stdin.write("r\n");
    await page
      .getByText("Campus Hub · Reload", { exact: true })
      .waitFor({ timeout: 60000 });
    await page.screenshot({ path: "docs/evidence/14-hot-reload.png" });
    fs.writeFileSync(source, original);
    flutter.stdin.write("r\n");
    await page
      .getByText("Campus Hub", { exact: true })
      .waitFor({ timeout: 60000 });
    if (errors.length) throw new Error(errors.join("\n"));
    fs.writeFileSync(
      "docs/evidence/flutter-browser.json",
      JSON.stringify(
        {
          runtime: `Flutter web debug, Chromium ${browser.version()}, Linux, 390x844`,
          dialogs: checked,
          hotReload:
            "AppBar title changed, then original source restored via a second hot reload",
          pageErrors: errors,
        },
        null,
        2,
      ),
    );
  } finally {
    fs.writeFileSync(source, original);
    if (browser) await browser.close();
    flutter.stdin.write("q\n");
    flutter.kill("SIGTERM");
    fs.writeFileSync("docs/evidence/flutter-run.txt", messages.join(""));
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
