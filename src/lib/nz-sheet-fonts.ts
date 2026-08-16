export const NZ_SHEET_FONTS = [
  { value: "Arial", label: "Arial" },
  { value: "Georgia", label: "Georgia" },
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "Courier New", label: "Courier New" },
  { value: "Verdana", label: "Verdana" },
  { value: "Tahoma", label: "Tahoma" },
  { value: "Trebuchet MS", label: "Trebuchet MS" },
  { value: "Brush Script MT", label: "Brush Script" },
  { value: "Comic Sans MS", label: "Comic Sans" },
  { value: "Impact", label: "Impact" },
  { value: "Garamond", label: "Garamond" },
  { value: "Lucida Console", label: "Lucida Console" },
] as const;

export function wrapSelectionFontSize(factor: number) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
  const range = sel.getRangeAt(0);
  const span = document.createElement("span");
  span.appendChild(range.extractContents());
  const currentSize = Number.parseFloat(window.getComputedStyle(span).fontSize) || 16;
  span.style.fontSize = `${Math.max(8, Math.round(currentSize * factor))}px`;
  range.insertNode(span);
  sel.removeAllRanges();
  const newRange = document.createRange();
  newRange.selectNodeContents(span);
  sel.addRange(newRange);
}
