import Constants from "expo-constants";
import { Platform } from "react-native";
import { resolveApiBase } from "../utils/apiBase";

const detectedBase = resolveApiBase(
  undefined,
  Constants.expoConfig?.hostUri,
  Platform.OS === "web" ? globalThis.location?.hostname : undefined,
  Platform.OS === "android",
);
export const AUTH_API = resolveApiBase(
  process.env.EXPO_PUBLIC_AUTH_API || detectedBase,
);
export const EVENTS_API = resolveApiBase(
  process.env.EXPO_PUBLIC_EVENTS_API || AUTH_API,
);
