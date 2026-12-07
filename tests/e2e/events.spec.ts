import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
const profile = {
  firstName: "Demo",
  lastName: "Student",
  email: "demo@example.test",
  phone: "",
  faculty: "technology",
  group: "CS-2201",
};
async function openEvents(page: Page, language = "kk", theme = "light") {
  await page.addInitScript(
    ({ profile, language, theme }) => {
      localStorage.setItem(
        "@campus_hub_session",
        JSON.stringify({ token: "test-session", profile }),
      );
      localStorage.setItem(
        "@campus_hub_settings",
        JSON.stringify({ language, theme, fontScale: "normal" }),
      );
    },
    { profile, language, theme },
  );
  await page.route("**/api/me", (route) =>
    route.fulfill({ json: { user: profile } }),
  );
  await page.route("**/wp-json/**", (route) => route.fulfill({ json: [] }));
  await page.goto("/");
  const title = { kk: "Іс-шаралар", ru: "Мероприятия", en: "Events" }[
    language
  ]!;
  await page.getByRole("button", { name: title, exact: true }).click();
}
const shot = async (page: Page, name: string) => {
  await page.screenshot({ path: `docs/evidence/${name}.png`, animations: "disabled" });
};

test("real API CRUD, field validation, search, details and deletion confirmation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openEvents(page);
  await expect(page.getByText("SQL Workshop", { exact: true })).toBeVisible();
  await shot(page, "12-events-list");
  await page.getByRole("button", { name: "Іс-шара қосу", exact: true }).click();
  await page
    .getByRole("button", { name: "Іс-шара қосу", exact: true })
    .last()
    .click();
  await expect(
    page.getByText("1–120 таңбадан тұратын атау енгізіңіз."),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Орын саны", exact: true })
    .fill("-5");
  await shot(page, "12-invalid-input");
  await page
    .getByRole("textbox", { name: "Іс-шара атауы", exact: true })
    .fill("Campus Test Meeting");
  await page
    .getByRole("textbox", { name: "Орын саны", exact: true })
    .fill("24");
  await page
    .getByRole("button", { name: "Іс-шара қосу", exact: true })
    .last()
    .click();
  await expect(
    page.getByText("Іс-шара қосылды.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Іс-шараны іздеу" })
    .fill("Campus Test Meeting");
  await page
    .getByRole("button", {
      name: "Толығырақ: Campus Test Meeting",
      exact: true,
    })
    .click();
  await expect(page.getByText("24 орын", { exact: true }).last()).toBeVisible();
  await shot(page, "12-event-details");
  await page.getByRole("button", { name: "Жабу", exact: true }).click();
  await page
    .getByRole("button", { name: "Жою: Campus Test Meeting", exact: true })
    .click();
  await page.getByRole("button", { name: "Жабу", exact: true }).click();
  await expect(
    page.getByText("Campus Test Meeting", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Жою: Campus Test Meeting", exact: true })
    .click();
  await page.getByRole("button", { name: "Жою", exact: true }).click();
  await expect(
    page.getByText("Іс-шара жойылды.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Campus Test Meeting", { exact: true }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("loading, offline, retry recovery, empty and HTTP 500 states", async ({
  page,
}) => {
  let mode = "slow";
  await page.route("**/events", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    if (mode === "offline") return route.abort("connectionrefused");
    if (mode === "empty") return route.fulfill({ json: [] });
    if (mode === "500")
      return route.fulfill({ status: 500, json: { error: "Test" } });
    if (mode === "slow")
      await new Promise((resolve) => setTimeout(resolve, 1500));
    return route.continue();
  });
  await openEvents(page);
  await expect(page.getByText("Іс-шаралар жүктелуде…")).toBeVisible();
  await shot(page, "13-loading");
  await expect(page.getByText("SQL Workshop", { exact: true })).toBeVisible();
  mode = "offline";
  await page.getByRole("button", { name: "Жаңарту", exact: true }).click();
  await expect(
    page.getByText("Сервермен байланыс жоқ. Қосылымды тексеріп, қайталаңыз."),
  ).toBeVisible();
  await shot(page, "13-offline");
  mode = "normal";
  await page.getByRole("button", { name: "Қайталау", exact: true }).click();
  await expect(page.getByText("SQL Workshop", { exact: true })).toBeVisible();
  await shot(page, "13-recovered");
  mode = "empty";
  await page.getByRole("button", { name: "Жаңарту", exact: true }).click();
  await expect(page.getByText("Іс-шаралар әзірге жоқ")).toBeVisible();
  await shot(page, "13-empty");
  mode = "500";
  await page
    .getByRole("button", { name: "Жаңарту", exact: true })
    .first()
    .click();
  await expect(
    page.getByText("Сервер қатесі (HTTP 500). Қайта көріңіз."),
  ).toBeVisible();
  await shot(page, "13-http-500");
});

for (const language of ["ru", "en"])
  test(`translated UI and dark theme: ${language}`, async ({ page }) => {
    await openEvents(page, language, "dark");
    await expect(page.getByText("SQL Workshop", { exact: true })).toBeVisible();
    const add = language === "ru" ? "Добавить мероприятие" : "Add event";
    await expect(
      page.getByRole("button", { name: add, exact: true }),
    ).toBeVisible();
    await shot(page, `12-events-${language}-dark`);
  });

test("five API samples and five first-layout samples per 500-row list", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const measurements: Record<string, number[]> = {
    ScrollView: [],
    FlatList: [],
  };
  page.on("console", (message) => {
    const text = message.text();
    if (text.startsWith("[list-layout] ")) {
      const entry = JSON.parse(text.slice("[list-layout] ".length));
      measurements[entry.mode].push(entry.durationMs);
    }
  });
  await openEvents(page);
  await page
    .getByRole("button", { name: "Тестілеу және өлшемдер", exact: true })
    .click();
  await expect(
    page.getByText("Өнімділік зертханасы", { exact: true }),
  ).toBeVisible();
  // Exclude the automatic initial mount; compare five explicit remounts per mode.
  await expect(page.getByTestId("layout-result")).not.toHaveText("…");
  measurements.FlatList = [];
  for (const mode of ["ScrollView", "FlatList"]) {
    for (let i = 0; i < 5; i++) {
      const before = measurements[mode].length;
      await page.getByRole("tab", { name: mode, exact: true }).click();
      await expect.poll(() => measurements[mode].length).toBe(before + 1);
      const list = page.getByTestId("benchmark-list");
      await list.hover();
      await page.mouse.wheel(0, 1200);
      await page.waitForTimeout(120);
    }
  }
  await page.getByRole("button", { name: "API: 5 өлшем", exact: true }).click();
  await expect(page.getByTestId("api-results")).toContainText("Медиана:");
  const api = await page.getByTestId("api-results").innerText();
  const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[2];
  const result = {
    runtime: "Chromium, React Native Web production export, 390x844, Linux",
    metric:
      "component entry to first onLayout callback (not FPS or Profiler commit duration)",
    samples: measurements,
    median: {
      ScrollView: med(measurements.ScrollView),
      FlatList: med(measurements.FlatList),
    },
    api,
    scrolling:
      "Both lists scrolled without a page exception in five runs; subjective native smoothness was not measured.",
  };
  expect(errors).toEqual([]);
  fs.writeFileSync(
    "docs/evidence/performance.json",
    JSON.stringify(result, null, 2),
  );
  await shot(page, "13-performance");
});
