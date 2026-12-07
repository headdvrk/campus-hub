import type { EventItem } from "../types/event";
export class EventsError extends Error {
  constructor(
    public readonly kind: "http" | "network" | "timeout" | "invalid",
    public readonly status = 0,
  ) {
    super(kind === "http" ? `HTTP ${status}` : kind);
    this.name = "EventsError";
  }
}
export type RequestLog = {
  method: string;
  phase: "start" | "finish";
  status?: number;
  durationMs?: number;
  error?: string;
};
export function isEvent(value: unknown): value is EventItem {
  if (!value || typeof value !== "object") return false;
  const e = value as EventItem;
  return (
    Number.isSafeInteger(e.id) &&
    e.id > 0 &&
    typeof e.title === "string" &&
    !!e.title.trim() &&
    Number.isSafeInteger(e.seats) &&
    e.seats >= 0
  );
}
export function createEventsClient(
  baseUrl: string,
  options: {
    fetcher?: typeof fetch;
    timeoutMs?: number;
    log?: (entry: RequestLog) => void;
  } = {},
) {
  const fetcher = options.fetcher ?? fetch;
  async function request<T>(
    path: string,
    method: string,
    parse: (data: unknown) => T,
    body?: object,
    signal?: AbortSignal,
  ): Promise<T> {
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, options.timeoutMs ?? 10000);
    const started = performance.now();
    let status: number | undefined;
    let failure: string | undefined;
    options.log?.({ method, phase: "start" });
    try {
      const response = await fetcher(baseUrl + path, {
        method,
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      status = response.status;
      if (!response.ok) throw new EventsError("http", status);
      if (status === 204) return parse(undefined);
      let data: unknown;
      try {
        data = await response.json();
      } catch {
        throw new EventsError("invalid");
      }
      return parse(data); // Schema errors must also appear in the finish/error log.
    } catch (error) {
      if (signal?.aborted) {
        failure = "cancelled";
        throw new DOMException("Cancelled", "AbortError");
      }
      const normalized = timedOut
        ? new EventsError("timeout")
        : error instanceof EventsError
          ? error
          : new EventsError("network");
      failure = normalized.kind;
      throw normalized;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      options.log?.({
        method,
        phase: "finish",
        status,
        error: failure,
        durationMs: Math.round(performance.now() - started),
      });
    }
  }
  const event = (data: unknown) => {
    if (!isEvent(data)) throw new EventsError("invalid");
    return data;
  };
  return {
    async getEvents(signal?: AbortSignal): Promise<EventItem[]> {
      return request(
        "/events",
        "GET",
        (data) => {
          if (!Array.isArray(data) || !data.every(isEvent))
            throw new EventsError("invalid");
          return data;
        },
        undefined,
        signal,
      );
    },
    async getEvent(id: number, signal?: AbortSignal) {
      return request(`/events/${id}`, "GET", event, undefined, signal);
    },
    async createEvent(title: string, seats: number, signal?: AbortSignal) {
      return request("/events", "POST", event, { title, seats }, signal);
    },
    async deleteEvent(id: number, signal?: AbortSignal) {
      await request(
        `/events/${id}`,
        "DELETE",
        () => undefined,
        undefined,
        signal,
      );
    },
  };
}
