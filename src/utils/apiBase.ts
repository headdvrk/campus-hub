// Pure resolver: tested without React Native. Explicit environment values always win.
export function resolveApiBase(
  explicit?: string,
  hostUri?: string | null,
  webHostname?: string,
  android = false,
) {
  if (explicit?.trim()) return explicit.trim().replace(/\/+$/, "");
  const host =
    webHostname ||
    hostUri
      ?.replace(/^[a-z]+:\/\//i, "")
      .split("/")[0]
      ?.split(":")[0];
  // Expo tunnel is only for Metro: it cannot forward the Node API on port 3000.
  if (host && !host.endsWith(".exp.direct") && !host.endsWith(".expo.dev"))
    return `http://${host}:3000`;
  return android ? "http://10.0.2.2:3000" : "http://localhost:3000";
}
