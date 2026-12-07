import express from "express";
import cors from "cors";
import { createEventsRouter, type EventItem } from "./events";
const config = require("../config");
require("../routes/auth");
const { handle } = require("../router");

export function createApp(seed?: EventItem[]) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    cors({
      origin: config.corsOrigins,
      methods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  const events = createEventsRouter(seed);
  // Log only method, status and duration; never tokens, request bodies or personal data.
  app.use(
    ["/events", "/api/events"],
    (req, res, next) => {
      const started = performance.now();
      console.info(`[events] ${req.method}: start`);
      res.on("finish", () =>
        console.info(
          `[events] ${req.method}: HTTP ${res.statusCode}; ${Math.round(performance.now() - started)} ms`,
        ),
      );
      next();
    },
    events,
  );
  // Existing auth router consumes its own request stream. Do not put express.json() here.
  app.use("/api", (req, res) => {
    void handle(req, res, new URL(req.originalUrl, "http://localhost"));
  });
  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  return app;
}
