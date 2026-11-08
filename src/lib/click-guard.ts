/**
 * Tells a deliberate click on a flip surface apart from the end of a drag (> 8 px, e.g. a touch
 * tilt), a double-click or a text selection. Keyboard clicks (`detail === 0`) always count.
 * Swipes suppress their own click in swipe.ts.
 */
export function clickGuard() {
  let start: { x: number; y: number } | undefined;

  return {
    onpointerdown(event: PointerEvent) {
      start = { x: event.clientX, y: event.clientY };
    },
    onpointercancel() {
      start = undefined;
    },
    isClean(event: MouseEvent) {
      const down = start;
      start = undefined;
      if (event.detail === 0) return true; // Enter / Space
      if (event.detail > 1) return false;
      if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) return false;
      const selection = getSelection();
      return !selection || selection.isCollapsed;
    }
  };
}
