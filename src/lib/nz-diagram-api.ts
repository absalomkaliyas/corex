import { nzAiRequestHeaders } from "@/lib/nz-ai-settings";

export async function requestNzDiagramSvg(topic: string): Promise<string> {
  const response = await fetch("/api/nz-diagram", {
    method: "POST",
    headers: nzAiRequestHeaders(),
    body: JSON.stringify({ topic }),
  });

  const data = (await response.json()) as { svg?: string; error?: string };

  if (!response.ok) {
    throw new Error(data.error ?? "Could not generate a diagram.");
  }

  const svg = data.svg?.trim() ?? "";
  if (!svg.startsWith("<svg")) {
    throw new Error("Could not generate a diagram for this topic.");
  }

  return svg;
}
