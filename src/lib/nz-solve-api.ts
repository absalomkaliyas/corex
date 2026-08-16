import { nzAiRequestHeaders } from "@/lib/nz-ai-settings";

export async function requestNzSolveAnswer(question: string): Promise<string> {
  const response = await fetch("/api/nz-solve", {
    method: "POST",
    headers: nzAiRequestHeaders(),
    body: JSON.stringify({ question }),
  });

  const data = (await response.json()) as { answer?: string; error?: string };

  if (!response.ok) {
    throw new Error(data.error ?? "Could not reach Nz-Solve.");
  }

  return data.answer?.trim() || "Could not generate a solution.";
}
