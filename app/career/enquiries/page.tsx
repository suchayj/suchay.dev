import Link from "next/link";
import { ArrowRight, AudioLines, Inbox, Mail } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/services/auth-service";
import { formatCareerDateTime } from "@/lib/analytics/visitor-presentation";
import { voiceEnabled } from "@/lib/voice/validation";
import { EnquiryDetail } from "@/components/career/enquiry-detail";
import "./inbox.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enquiries" };

const path = "/career/enquiries";
const filters = { NEW: "New", CONTACTED: "Contacted", CLOSED: "Closed" };
const pageSize = 20;
type Params = { page?: string; status?: string; enquiry?: string };

function inboxLink(status: string, page = 1, enquiry?: string) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  if (enquiry) params.set("enquiry", enquiry);
  return params.size ? `${path}?${params}` : path;
}

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireUser();
  const params = await searchParams;
  const status = typeof params.status === "string" && Object.hasOwn(filters, params.status) ? params.status : "";
  const requested = Number.isSafeInteger(Number(params.page)) && Number(params.page) > 0 ? Number(params.page) : 1;
  if (params.enquiry !== undefined) {
    const id = typeof params.enquiry === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(params.enquiry) ? params.enquiry : null;
    return <EnquiryDetail id={id} back={inboxLink(status, requested)} />;
  }

  const groups = await prisma.voiceEnquiry.groupBy({ by: ["followUp"], _count: { _all: true } });
  const total = groups.reduce((sum, group) => sum + group._count._all, 0);
  const counts = new Map(groups.map(group => [group.followUp, group._count._all]));
  const count = status ? counts.get(status) ?? 0 : total;
  const last = Math.max(1, Math.ceil(count / pageSize));
  const page = Math.min(requested, last);
  const enquiries = count ? await prisma.voiceEnquiry.findMany({
    where: status ? { followUp: status } : {},
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: { id: true, createdAt: true, name: true, reason: true, message: true, followUp: true, startedAt: true, state: true },
  }) : [];

  return <div className="inbox">
    <header className="inbox-heading">
      <div><p className="eyebrow"><span /> Contact form</p><h1>Enquiries</h1></div>
      <span className="voice-config"><AudioLines size={16} aria-hidden="true" /> AI voice {voiceEnabled() ? "enabled" : "off"}</span>
    </header>
    <nav aria-label="Filter by follow-up status" className="inbox-filters">
      {Object.entries({ "": "All", ...filters }).map(([key, label]) =>
        <Link key={key} href={inboxLink(key)} aria-current={key === status ? "page" : undefined}>
          {label} <span>{key ? counts.get(key) ?? 0 : total}</span>
        </Link>)}
    </nav>
    {enquiries.length ? <ul className="inbox-list">
      {enquiries.map(item => <li key={item.id}>
        <Link href={inboxLink(status, page, item.id)} prefetch={false} className="inbox-row">
          <span className="sender"><strong>{item.name}</strong>
            <time dateTime={item.createdAt.toISOString()}>{formatCareerDateTime(item.createdAt)}</time>
          </span>
          <span className="preview"><strong>{item.reason}</strong><span>{item.message}</span></span>
          <span className="channel">{item.startedAt
            ? <><AudioLines size={15} aria-hidden="true" /> {item.state === "FAILED" ? "Voice failed" : "Voice"}</>
            : <><Mail size={15} aria-hidden="true" /> Written</>}</span>
          <span className="follow-up" data-new={item.followUp === "NEW"}>{filters[item.followUp as keyof typeof filters] ?? item.followUp}</span>
          <ArrowRight className="open-enquiry" size={17} aria-hidden="true" />
        </Link>
      </li>)}
    </ul> : <section className="inbox-empty">
      <Inbox aria-hidden="true" size={28} strokeWidth={1.5} />
      <h2>{status ? "No enquiries with this status." : "No enquiries yet."}</h2>
      {status ? <Link href={path}>Show all enquiries</Link> : <>
        <p>Messages from the contact form will appear here, along with any voice conversations.</p>
        <Link href="/contact">View contact form →</Link>
      </>}
    </section>}
    {last > 1 && <nav className="enquiry-pagination" aria-label="Enquiry pages">
      {page > 1 && <Link href={inboxLink(status, page - 1)}>← Newer</Link>}
      <span>Page {page} of {last}</span>
      {page < last && <Link href={inboxLink(status, page + 1)}>Older →</Link>}
    </nav>}
  </div>;
}
