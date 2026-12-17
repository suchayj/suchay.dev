import { AssistantLink } from "@/components/voice/assistant-link";
import type { Metadata } from "next";
import Link from "next/link";
import { PhotoFrame } from "./photo-frame";
import { SiteHeader } from "../site-header";
import { HomeFooter } from "../home/home-footer";
import { ContactTrigger } from "../contact-modal";
import { TrackedExternalLink } from "@/components/analytics/tracked-external-link";
import "./about.css";

export const metadata: Metadata = {
  title: "About Suchay Janbandhu — Full Stack Engineer in Pune",
  description: "Suchay Janbandhu is a Pune-based Full Stack Engineer working across enterprise systems, product engineering, production delivery and practical AI workflows.",
  alternates: { canonical: "/about" },
  openGraph: { title: "About Suchay Janbandhu", description: "A visual engineering biography: from enterprise foundations to complete products and AI-enabled systems.", url: "https://suchay.dev/about", images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: "About Suchay Janbandhu", description: "A visual engineering biography of Suchay Janbandhu.", images: ["/og.png"] },
};

const Arrow = () => <span aria-hidden="true">↗</span>;

export default function AboutPage() {
  return (
    <main className="about-page" id="main-content">
      <SiteHeader current="/about" />

      <section className="about-hero about-shell">
        <div className="about-hero-copy">
          <p className="about-kicker"><span /> About Suchay</p>
          <h1>What happens <em>after the click?</em></h1>
          <p className="about-intro">I’m Suchay, a full-stack engineer based in Pune. I like understanding how people work, then building software they can rely on.</p>
          <p className="about-intro">Away from the keyboard, I make time for fitness, wildlife, travel and music.</p>
        </div>
        <PhotoFrame priority src="/images/about/beach-goggle.jpg" alt="Suchay smiling beside the water in sunglasses" label="Beyond the code" sizes="(max-width: 760px) 100vw, 400px" objectPosition="50% 28%" />
      </section>

      <section className="statement about-shell">
        <blockquote>“I care about what happens <em>after the interface:</em> state, correctness, deployment, recovery and whether the workflow genuinely works.”</blockquote>
        <div className="statement-body">
          <p className="about-kicker"><span /> A working philosophy</p>
          <p>I start with the people doing the work. What decisions do they make? What happens if a service fails halfway through?</p>
          <p>Those answers shape the interface, the data model and the recovery path. I use AI where it helps, while keeping consequential decisions with people.</p>
        </div>
      </section>

      <section className="statement about-shell" aria-labelledby="ownership-title">
        <div><p className="about-kicker"><span /> Product ownership</p><h2 id="ownership-title">From the first problem to a working product.</h2></div>
        <div className="statement-body">
          <p>I lead Rentora and Edvora as independent products. My responsibility connects the problem, design, implementation and delivery, rather than ending at an individual feature.</p>
          <p>Rentora brings rough rental requests into reviewable plans for equipment, people and logistics. Edvora connects academic and administrative work in a multi-tenant education platform.</p>
          <p><Link href="/work/rentora">Explore Rentora →</Link> · <Link href="/work/edvora">Explore Edvora →</Link></p>
        </div>
      </section>

      <section className="about-closing about-shell" id="about-contact">
        <p className="about-kicker"><span /> Start a conversation</p>
        <h2>What are you <em>working on?</em></h2>
        <div className="closing-actions"><ContactTrigger className="closing-email">suchayjanbandhu@gmail.com <Arrow /></ContactTrigger><Link className="btn btn-primary" href="/timeline">Work timeline <span aria-hidden="true">→</span></Link></div>
        <div className="closing-meta"><div><small>Location</small><span>Pune, India</span></div><div><small>Let’s talk</small><AssistantLink>Talk to my AI assistant ↗</AssistantLink></div><div><small>Elsewhere</small><span><TrackedExternalLink event="GITHUB_OPENED" href="https://github.com/suchayj" target="_blank" rel="noreferrer">GitHub <Arrow /></TrackedExternalLink><TrackedExternalLink event="LINKEDIN_OPENED" href="https://www.linkedin.com/in/suchay-janbandhu-9a014779/" target="_blank" rel="noreferrer">LinkedIn <Arrow /></TrackedExternalLink></span></div></div>
      </section>
      <HomeFooter />
    </main>
  );
}
