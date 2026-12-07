import { test, expect } from "@playwright/test";

test("real registration, six-digit verification and persisted login", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/wp-json/**", (route) => route.fulfill({ json: [] }));
  // Match native: browsers normally provide AbortSignal.timeout; React Native does not.
  await page.addInitScript(() =>
    Object.defineProperty(AbortSignal, "timeout", {
      value: undefined,
      configurable: true,
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Тіркелу", exact: true }).click();
  await page.getByRole("textbox", { name: "Аты", exact: true }).fill("Тест");
  await page
    .getByRole("textbox", { name: "Тегі", exact: true })
    .fill("Студент");
  await page
    .getByRole("textbox", { name: "Электрондық пошта", exact: true })
    .fill(`campus-check-${Date.now()}@example.test`);
  await page
    .getByRole("textbox", { name: "Телефон нөмірі", exact: true })
    .fill("+7 707 123 45 67");
  await page
    .getByRole("radio", { name: "Технологиялар мектебі", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Тобы", exact: true })
    .fill("ПИ-24-1К");
  await page.getByRole("textbox", { name: "Құпиясөз", exact: true }).fill("CampusTest2026");
  await page
    .getByLabel("Құпиясөзді қайталаңыз", { exact: true })
    .fill("CampusTest2026");
  const registration = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/auth/register") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Аккаунт ашу", exact: true }).click();
  const reply = await registration;
  expect(reply.ok()).toBeTruthy();
  const code = String((await reply.json()).demoCode);
  expect(code).toMatch(/^\d{6}$/);
  const input = page.getByRole("textbox", { name: "Растау коды", exact: true });
  await input.fill(code + "1234");
  await expect(input).toHaveValue(code);
  await page.getByRole("button", { name: "Растау", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Іс-шаралар", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Іс-шаралар", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
