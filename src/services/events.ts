import { EVENTS_API } from "../config/api";
import { createEventsClient } from "./eventsClient";
export { EventsError } from "./eventsClient";
export const { getEvents, getEvent, createEvent, deleteEvent } =
  createEventsClient(EVENTS_API, {
    log: (entry) => {
      if (__DEV__) console.info("[events]", JSON.stringify(entry));
    },
  });
