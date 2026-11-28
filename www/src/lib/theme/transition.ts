export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function startThemeViewTransition(
  updateDom: () => void,
  origin: { x: number; y: number },
): void {
  if (prefersReducedMotion()) {
    updateDom();
    return;
  }

  if (!("startViewTransition" in document)) {
    updateDom();
    return;
  }

  // Radius that reaches the farthest viewport corner from the origin.
  const radius = Math.hypot(
    Math.max(origin.x, window.innerWidth - origin.x),
    Math.max(origin.y, window.innerHeight - origin.y),
  );
  const root = document.documentElement.style;
  root.setProperty("--theme-x", `${origin.x}px`);
  root.setProperty("--theme-y", `${origin.y}px`);
  root.setProperty("--theme-r", `${radius}px`);

  const supportsTypedTransitions =
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("selector(:active-view-transition-type(theme))");

  if (supportsTypedTransitions) {
    document.startViewTransition({ update: updateDom, types: ["theme"] });
    return;
  }

  document.startViewTransition(updateDom);
}
