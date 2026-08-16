export function buildNzSolvePrompt(question: string): string {
  return (
    `Solve this question step by step:\n\n"${question}"\n\n` +
    `1. State what type of problem this is — if it's a recognized mathematical theory/branch (Number theory, Group theory, Graph theory, Probability, etc), name it; otherwise describe the problem type (logic, word problem, physics, general reasoning).\n` +
    `2. Briefly explain the approach or core idea you'll use (1-2 sentences).\n` +
    `3. Work through it step by step, showing your reasoning clearly.\n` +
    `4. State the final answer clearly at the end.\n` +
    `Keep it concise and use plain text formatting (no markdown headers), since it will be inserted directly into a document.`
  );
}
