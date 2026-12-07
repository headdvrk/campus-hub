export type ApiReply = {
  ok: boolean;
  status: number;
  data: Record<string, any>;
};

export function createAuthClient(
  baseUrl: string,
  options: { fetcher?: typeof fetch; timeoutMs?: number } = {},
) {
  const fetcher = options.fetcher ?? fetch;
  return async function request(
    path: string,
    body?: object,
    token?: string,
  ): Promise<ApiReply> {
    // React Native's AbortSignal polyfill has no static timeout() method.
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 20000,
    );
    try {
      const response = await fetcher(baseUrl + path, {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const data: unknown = await response.json().catch(() => null);
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return {
          ok: false,
          status: response.status,
          data: { error: "invalid_response" },
        };
      }
      return {
        ok: response.ok,
        status: response.status,
        data: data as Record<string, any>,
      };
    } catch {
      return { ok: false, status: 0, data: { error: "network" } };
    } finally {
      clearTimeout(timeout);
    }
  };
}
