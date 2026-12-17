"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { logoutAction } from "@/actions/auth-actions";
import { ThemeToggle } from "@/app/theme-toggle";

const links = [
  ["Enquiries", "/career/enquiries"],
  ["AI costs", "/career/costs"],
  ["Visitors", "/visitors"],
  ["Profile", "/career/profile"],
] as const;

export function CareerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return <div className="career-app">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="career-header">
      <Link className="wordmark" href="/" aria-label="Suchay home">Suchay<span>.</span><small>CareerOS</small></Link>
      <nav aria-label="CareerOS navigation">{links.map(([label, href]) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>{label}</Link>)}</nav>
      <div className="career-account"><ThemeToggle /><form action={logoutAction} noValidate><button className="text-button" type="submit">Sign out</button></form></div>
    </header>
    <main className="career-main" id="main-content">{children}</main>
  </div>;
}
