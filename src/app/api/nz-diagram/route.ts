import { NextResponse } from "next/server";
import { anthropicModel, NZ_AI_NOT_CONFIGURED, resolveAnthropicApiKey } from "@/lib/nz-ai-server";
import { buildNzDiagramPrompt } from "@/lib/nz-diagram-prompt";

export async function POST(request: Request) {
  let topic = "";
  try {
    const body = (await request.json()) as { topic?: string };
    topic = body.topic?.trim() ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!topic) {
    return NextResponse.json({ error: "Topic is required." }, { status: 400 });
  }

  const apiKey = resolveAnthropicApiKey(request);
  if (!apiKey) {
    return NextResponse.json({ error: NZ_AI_NOT_CONFIGURED }, { status: 503 });
  }

  const model = anthropicModel();

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        messages: [{ role: "user", content: buildNzDiagramPrompt(topic) }],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Diagram request failed." }, { status: 502 });
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    let svg =
      (data.content ?? [])
        .filter((block) => block.type === "text" && block.text)
        .map((block) => block.text)
        .join("\n")
        .trim() ?? "";

    svg = svg.replace(/```svg|```html|```/g, "").trim();

    if (!svg.startsWith("<svg")) {
      return NextResponse.json({ error: "Could not generate a diagram for this topic." }, { status: 502 });
    }

    return NextResponse.json({ svg });
  } catch {
    return NextResponse.json({ error: "Could not generate a diagram right now." }, { status: 502 });
  }
}
