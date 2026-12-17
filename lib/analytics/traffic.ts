export const trafficLabels = {
  external: "Visitors only",
  bot: "Bots & crawlers",
  suspected: "Suspected automation",
  qa: "Release QA",
  own: "Your devices",
  all: "All traffic",
} as const;

export type TrafficFilter = keyof typeof trafficLabels;
export type Traffic = Exclude<TrafficFilter, "all">;

export function trafficReason(traffic: Traffic, automated: boolean) {
  switch (traffic) {
    case "own": return "Registered owner device";
    case "qa": return "Session tagged with utm_source=suchay_release_qa";
    case "bot": return "Browser identifies as a bot or crawler";
    case "suspected": return automated
      ? "Headless browser or automation tool in user agent"
      : "Same page 10+ times in one IST day, at least two thirds of intervals near 30 minutes, no session actions";
    case "external": return "No owner, QA or automation signals detected";
  }
}

export function trafficLabel(traffic: Traffic, returning: boolean) {
  if (traffic !== "external") return trafficLabels[traffic];
  return returning ? "Returning visitor" : "New visitor";
}
