import { createApp } from "./app";
const config = require("../config");
const app = createApp();
const server = app.listen(config.port, "0.0.0.0", () => {
  const mail = config.mailWebhook.url
    ? "Apps Script relay"
    : config.mailEnabled
      ? `SMTP ${config.smtp.host}`
      : "DEMO (codes on screen)";
  console.log(
    `Campus Hub API → http://localhost:${config.port} (events: /events, auth: /api)`,
  );
  console.log(`Email: ${mail}`);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
  });
}
