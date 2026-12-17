export const navigationLabels = {
  navigate: "Page load",
  route: "In-site navigation",
  back_forward: "Browser history",
  reload: "Refresh",
} as const;

export type NavigationType = keyof typeof navigationLabels;

export function navigationType(value: unknown): NavigationType | null {
  return typeof value === "string" && Object.hasOwn(navigationLabels, value)
    ? value as NavigationType : null;
}

export function navigationLabel(value: NavigationType | null) {
  return value ? navigationLabels[value] : "Load type not recorded";
}

// Collapse only a confirmed refresh of the immediately preceding path. Other
// tabs can interleave views, so a refresh on a different path stays visible.
export function journeyPreview(steps: { path: string; label: string; navigationType: NavigationType | null }[]) {
  const labels: string[] = [];
  let refreshes = 0;
  for (const [index, step] of steps.entries()) {
    if (step.navigationType === "reload") {
      refreshes++;
      if (step.path === steps[index - 1]?.path) continue;
    }
    labels.push(step.label);
  }
  const visible = labels.length > 4 ? [labels[0], `+${labels.length - 2} views`, labels.at(-1)] : labels;
  return { summary: visible.join(" → "), refreshes };
}
