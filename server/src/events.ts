import { Router, json } from "express";
import type { ErrorRequestHandler } from "express";

export type EventItem = { id: number; title: string; seats: number };
export const initialEvents: EventItem[] = [
  { id: 1, title: "SQL Workshop", seats: 20 },
  { id: 2, title: "AppStorm Meetup", seats: 35 },
  { id: 3, title: "IT Hackathon", seats: 50 },
];

// Each app/test owns its own in-memory store. Restart restores the teaching data.
export function createEventsRouter(seed: EventItem[] = initialEvents) {
  const router = Router();
  const events = seed.map((item) => ({ ...item }));
  let nextId = Math.max(0, ...events.map((item) => item.id)) + 1;
  router.use(json({ limit: "16kb" }));
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  router.get("/", (_req, res) => {
    res.json(events);
  });
  router.post("/", (req, res) => {
    const { title, seats } = req.body ?? {};
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 120 ||
      !Number.isSafeInteger(seats) ||
      seats < 0 ||
      seats > 1_000_000
    ) {
      res.status(400).json({ error: "Invalid event" });
      return;
    }
    const item = { id: nextId++, title: title.trim(), seats };
    events.push(item);
    res.status(201).json(item);
  });
  router.get("/:id", (req, res) => {
    const item = events.find((event) => String(event.id) === req.params.id);
    if (!item) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(item);
  });
  router.delete("/:id", (req, res) => {
    const index = events.findIndex(
      (event) => String(event.id) === req.params.id,
    );
    if (index < 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    events.splice(index, 1);
    res.status(204).end();
  });
  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    const status =
      error.type === "entity.too.large"
        ? 413
        : error.type === "entity.parse.failed"
          ? 400
          : 500;
    res
      .status(status)
      .json({ error: status === 500 ? "Server error" : "Invalid event" });
  };
  router.use(onError);
  return router;
}
