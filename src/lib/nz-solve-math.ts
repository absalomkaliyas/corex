/** Safe arithmetic for Nz-Solve — no eval / Function constructor. */

function normalizeExpression(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, "")
    .replace(/(\d+(?:\.\d+)?)%/g, "($1/100)");
}

function parseExpression(expr: string): number {
  let pos = 0;

  const peek = () => expr[pos] ?? "";
  const consume = () => expr[pos++];

  function parseNumber(): number {
    const start = pos;
    if (peek() === "-") consume();
    while (/[\d.]/.test(peek())) consume();
    const value = Number.parseFloat(expr.slice(start, pos));
    if (Number.isNaN(value)) throw new Error("invalid number");
    return value;
  }

  function parseFactor(): number {
    if (peek() === "(") {
      consume();
      const value = parseAddSub();
      if (consume() !== ")") throw new Error("unclosed paren");
      return value;
    }
    if (peek() === "-") {
      consume();
      return -parseFactor();
    }
    if (peek() === "+") {
      consume();
      return parseFactor();
    }
    return parseNumber();
  }

  function parseMulDiv(): number {
    let value = parseFactor();
    while (peek() === "*" || peek() === "/") {
      const op = consume();
      const right = parseFactor();
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }

  function parseAddSub(): number {
    let value = parseMulDiv();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseMulDiv();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  const result = parseAddSub();
  if (pos !== expr.length) throw new Error("trailing input");
  return result;
}

export function evaluateNzArithmetic(text: string, requireOperator = false): number | null {
  const expr = normalizeExpression(text);
  if (!expr || !/^[\d+\-*/().]+$/.test(expr) || !/\d/.test(expr)) return null;

  const hasOperator = /[+\-*/()]/.test(expr.replace(/^-?\d+(?:\.\d+)?$/, ""));
  if (requireOperator && !hasOperator) return null;

  try {
    const value = parseExpression(expr);
    if (typeof value !== "number" || Number.isNaN(value) || !Number.isFinite(value)) return null;
    return value;
  } catch {
    return null;
  }
}

export function formatNzArithmeticResult(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 1_000_000_000) / 1_000_000_000);
}

export function isPureArithmeticQuestion(text: string): boolean {
  const trimmed = text.trim();
  return (
    /^[0-9+\-*/.()%\s]+$/.test(trimmed) &&
    /[0-9]/.test(trimmed) &&
    /[+\-*/%]/.test(trimmed)
  );
}

export function looksLikeNzQuestion(text: string): boolean {
  return text.trim().length > 4 && /[a-zA-Z]/.test(text);
}
