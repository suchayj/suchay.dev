import { OwnerDevices } from "@/components/analytics/owner-devices";
import { VisitorIntelligence } from "@/components/analytics/visitor-intelligence";
import "./visitors.css";
import { getSessionIntelligence } from "@/services/analytics/session-intelligence";
import { requireUser } from "@/services/auth-service";
import { getOwnerDevices } from "@/services/owner-devices";

export default async function VisitorsPage() {
  await requireUser();
  const [visitorSummary, ownerDevices] = await Promise.all([
    getSessionIntelligence(), getOwnerDevices(),
  ]);
  return <>
    <VisitorIntelligence initialData={visitorSummary} />
    <details className="visitor-owner"><summary>My devices and sign-in history</summary><OwnerDevices data={ownerDevices} /></details>
  </>;
}
