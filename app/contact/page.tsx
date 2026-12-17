import { AssistantLink } from "@/components/voice/assistant-link";
import { VoiceEnquiry } from "@/components/voice/voice-enquiry";
import { voiceAvailable } from "@/services/voice-settings";
export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { SiteHeader } from "../site-header";
import { HomeFooter } from "../home/home-footer";
import { ContactTrigger } from "../contact-modal";
import { TrackedExternalLink } from "@/components/analytics/tracked-external-link";

const title = "Contact Suchay Janbandhu — Senior Full Stack Engineer";
const description = "Start a conversation with Suchay Janbandhu about product engineering, distributed systems and senior full-stack opportunities.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/contact" }, openGraph: { title, description, url: "https://suchay.dev/contact", images: ["/og.png"] }, twitter: { card: "summary_large_image", title, description, images: ["/og.png"] } };

export default async function ContactPage() {
  const available = await voiceAvailable();
  return <main className="route-page contact-page" id="main-content"><SiteHeader current="/contact" /><section className="contact-route-hero"><p className="eyebrow"><span /> Start a conversation</p><h1>Let’s <em>talk.</em></h1><p>Have a role or project in mind? Email me directly or leave an enquiry below.</p><ContactTrigger className="contact-email">suchayjanbandhu@gmail.com <span aria-hidden="true">↗</span></ContactTrigger><div className="contact-grid"><div><small>Location</small><span>Pune, India</span></div><div><small>Let’s talk</small><AssistantLink>{available ? "Talk to my AI assistant" : "Send an enquiry"} ↗</AssistantLink></div><div className="contact-social"><small>Elsewhere</small><span><TrackedExternalLink event="GITHUB_OPENED" href="https://github.com/suchayj" target="_blank" rel="noreferrer">GitHub ↗</TrackedExternalLink><TrackedExternalLink event="LINKEDIN_OPENED" href="https://www.linkedin.com/in/suchay-janbandhu-9a014779/" target="_blank" rel="noreferrer">LinkedIn ↗</TrackedExternalLink></span></div></div></section><VoiceEnquiry available={available} /><HomeFooter /></main>;
}
