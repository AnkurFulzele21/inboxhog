// Shared stack so nested modals/drawers close top-first on Escape and
// restore document.body.style.overflow only when the last overlay closes.

const stack: symbol[] = [];
let savedOverflow: string | null = null;

export function pushOverlay(id: symbol): void {
  if (stack.length === 0) {
    savedOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  if (!stack.includes(id)) {
    stack.push(id);
  }
}

export function popOverlay(id: symbol): void {
  const idx = stack.indexOf(id);
  if (idx !== -1) {
    stack.splice(idx, 1);
  }
  if (stack.length === 0 && savedOverflow !== null) {
    document.body.style.overflow = savedOverflow;
    savedOverflow = null;
  }
}

export function isTopOverlay(id: symbol): boolean {
  return stack.length > 0 && stack[stack.length - 1] === id;
}

export function hasOpenOverlay(): boolean {
  return stack.length > 0;
}
