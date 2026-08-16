const STORAGE_KEY = "netzor-nz-anthropic-api-key";

export function getStoredAnthropicApiKey(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(STORAGE_KEY)?.trim() ?? "";
}

export function saveStoredAnthropicApiKey(key: string): void {
  const trimmed = key.trim();
  if (trimmed) localStorage.setItem(STORAGE_KEY, trimmed);
  else localStorage.removeItem(STORAGE_KEY);
}

export function nzAiRequestHeaders(): HeadersInit {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const key = getStoredAnthropicApiKey();
  if (key) headers["x-anthropic-api-key"] = key;
  return headers;
}

export function hasNzAiKeyConfigured(): boolean {
  return getStoredAnthropicApiKey().length >= 20;
}
