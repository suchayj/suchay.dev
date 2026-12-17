import Link from "next/link";
import { ArrowLeft, AudioLines } from "lucide-react";
import { prisma } from "@/lib/db";
import { formatCareerDateTime } from "@/lib/analytics/visitor-presentation";
import { EnquiryControls } from "./enquiry-controls";
import { EnquiryAudio } from "./enquiry-audio";

const states: Record<string, string> = {
  CONNECTING: "Connecting", ACTIVE: "In conversation", COMPLETED: "Completed",
  FAILED: "Couldn’t connect", INTERRUPTED: "Interrupted", LIMIT_REACHED: "Time limit reached",
};

export async function EnquiryDetail({ id, back }: { id: string | null; back: string }) {
  const item = id ? await prisma.voiceEnquiry.findUnique({ where: { id }, select: {
    id: true, name: true, email: true, phone: true, createdAt: true, reason: true, message: true, followUp: true,
    startedAt: true, endedAt: true, state: true, summary: true, summaryKind: true, transcript: true,
    audioState: true, audioConsent: true,
  } }) : null;
  const returnLink = <Link className="inbox-back" href={back}><ArrowLeft size={16} aria-hidden="true" /> Back to enquiries</Link>;
  if (!item) return <>{returnLink}<h1 className="missing-enquiry">This enquiry is unavailable.</h1></>;

  const stale = ["ACTIVE", "CONNECTING"].includes(item.state) && item.startedAt && new Date().getTime() - item.startedAt.getTime() > 6 * 60 * 1000;
  const seconds = item.startedAt && item.endedAt ? Math.max(0, Math.round((item.endedAt.getTime() - item.startedAt.getTime()) / 1000)) : null;
  return <article className="enquiry-detail">
    {returnLink}
    <header>
      <p className="eyebrow"><span /> {item.reason}</p>
      <h1>{item.name}</h1>
      <time dateTime={item.createdAt.toISOString()}>{formatCareerDateTime(item.createdAt)}</time>
    </header>
    <div className="enquiry-body">
      <section className="enquiry-message"><h2>Message</h2><p>{item.message}</p></section>
      {(item.startedAt || item.summary || item.transcript || item.audioState !== "NONE") && <section className="enquiry-voice">
        <h2><AudioLines size={18} aria-hidden="true" /> AI voice conversation</h2>
        {item.startedAt && <p className="call-state">{stale ? "Connection interrupted · status unconfirmed" : states[item.state] ?? item.state}
          {seconds !== null && ` · ${Math.floor(seconds / 60)}m ${seconds % 60}s`}</p>}
        {item.summary && <section><h3>{item.summaryKind === "AI" ? "AI summary · review for accuracy" : "Conversation note"}</h3><p>{item.summary}</p></section>}
        <EnquiryAudio id={item.id} state={item.audioState} consent={item.audioConsent} />
        {item.transcript && <details><summary>Read transcript</summary><p>{item.transcript}</p></details>}
      </section>}
      <aside>
        <h2>Contact details</h2>
        <a href={`mailto:${item.email}`}>{item.email}</a>
        {item.phone && <a href={`tel:${item.phone}`}>{item.phone}</a>}
        <p>Provided by the sender · unverified</p>
        <EnquiryControls id={item.id} status={item.followUp} />
      </aside>
    </div>
  </article>;
}
