import { OwnerHistory } from "@/components/analytics/owner-history";
import { VisitorIntelligence } from "@/components/analytics/visitor-intelligence";
import { getSessionIntelligence } from "@/services/analytics/session-intelligence";
import { requireUser } from "@/services/auth-service";

export default async function VisitorsPage() {
  await requireUser();
  const visitorSummary = await getSessionIntelligence();
  return <>
    <VisitorIntelligence initialData={visitorSummary} />
    <OwnerHistory />
  </>;
}
