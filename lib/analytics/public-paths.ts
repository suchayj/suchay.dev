const publicPaths = new Set([
  "/", "/work", "/timeline", "/capabilities", "/about", "/contact", "/resume", "/privacy",
]);

export function isTrackablePublicPath(path: string) {
  if (publicPaths.has(path)) return true;
  return path.startsWith("/work/") || path === "/resume/print";
}
