export function buildNzDiagramPrompt(topic: string): string {
  return (
    `Create a simple explanatory SVG diagram for this topic/question: "${topic}"\n\n` +
    `Rules:\n` +
    `- Return ONLY raw <svg>...</svg> markup, nothing else — no markdown fences, no explanation text.\n` +
    `- Use viewBox="0 0 600 360" and width="100%".\n` +
    `- Use only inline styles/attributes (fill, stroke as hex colors) — do not rely on external CSS classes or variables.\n` +
    `- Keep it simple: boxes, lines, arrows, short text labels. Light background colors (e.g. #eef1f6, #e6f1fb), dark text (e.g. #1a1f2b).\n` +
    `- No more than 6-8 elements/labels total.`
  );
}
