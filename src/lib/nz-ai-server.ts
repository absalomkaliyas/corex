/** Resolve Anthropic key: server env first, then optional per-user header from Nz-Solve settings. */
export function resolveAnthropicApiKey(request: Request): string | null {
  const envKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (envKey) return envKey;

  const headerKey = request.headers.get("x-anthropic-api-key")?.trim();
  if (headerKey && headerKey.length >= 20) return headerKey;

  return null;
}

export function anthropicModel(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-20250514";
}

export const NZ_AI_NOT_CONFIGURED =
  "Nz-Solve AI is not configured. Add your Anthropic API key in Nz-Solve settings (⚙), or set ANTHROPIC_API_KEY in the server environment.";
