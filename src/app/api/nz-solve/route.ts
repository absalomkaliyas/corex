import { NextResponse } from "next/server";
import { anthropicModel, NZ_AI_NOT_CONFIGURED, resolveAnthropicApiKey } from "@/lib/nz-ai-server";
import { buildNzSolvePrompt } from "@/lib/nz-solve-prompt";

export async function POST(request: Request) {
  let question = "";
  try {
    const body = (await request.json()) as { question?: string };
    question = body.question?.trim() ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!question) {
    return NextResponse.json({ error: "Question is required." }, { status: 400 });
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
        max_tokens: 1000,
        messages: [{ role: "user", content: buildNzSolvePrompt(question) }],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Solver request failed." }, { status: 502 });
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    const answer =
      (data.content ?? [])
        .filter((block) => block.type === "text" && block.text)
        .map((block) => block.text)
        .join("\n")
        .trim() || "Could not generate a solution.";

    return NextResponse.json({ answer });
  } catch {
    return NextResponse.json({ error: "Could not reach the solver right now." }, { status: 502 });
  }
}
