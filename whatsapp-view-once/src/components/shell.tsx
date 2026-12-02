"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { COMPLIANCE_SUMMARY, THEME_STORAGE_KEY } from "@/lib/constants";
import { signOutAction } from "@/server/actions";

const SECTIONS = [
  {
    label: "Overview",
    links: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/analytics", label: "Analytics" },
    ],
  },
  {
    label: "People",
    links: [
      { href: "/contacts", label: "Contacts" },
      { href: "/import", label: "Import" },
      { href: "/groups", label: "Groups" },
    ],
  },
  {
    label: "Send",
    links: [
      { href: "/campaigns/new", label: "Create campaign" },
      { href: "/queue", label: "Queue" },
      { href: "/history", label: "History" },
    ],
  },
  {
    label: "Workspace",
    links: [
      { href: "/settings", label: "Settings" },
      { href: "/security", label: "Security & audit" },
    ],
  },
];

function active(pathname: string, href: string): boolean {
  if (href === "/campaigns/new") return pathname === href;
  if (href === "/queue") return pathname === "/queue" || /^\/campaigns\/[^/]+$/.test(pathname);
  return pathname === href;
}

export function Shell({
  children,
  email,
  mode,
  simulated,
  businessName,
  businessWhatsapp,
}: {
  children: React.ReactNode;
  email: string;
  mode: "cursor" | "supabase";
  simulated: boolean;
  businessName: string;
  businessWhatsapp: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function toggleTheme() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
  }

  return (
    <div className="shell">
      <aside className="sidebar" data-open={open}>
        <div className="brand">
          <div className="mark" aria-hidden>
            HH
          </div>
          <div>
            <h1>{businessName}</h1>
            <p>Distribution</p>
          </div>
        </div>
        <nav className="nav" aria-label="Workspace">
          {SECTIONS.map((section) => (
            <div className="nav-section" key={section.label}>
              <p className="nav-label">{section.label}</p>
              {section.links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  data-active={active(pathname, link.href)}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div>
            <strong style={{ display: "block" }}>{businessWhatsapp}</strong>
            <span className="muted" style={{ fontSize: "0.78rem" }}>
              WhatsApp Business app number. A setting, not an API login.
            </span>
          </div>
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            {email}
            {mode === "cursor" && simulated ? " · simulated viewer" : ""}
          </span>
          <div className="row">
            <button className="btn btn-secondary" type="button" onClick={toggleTheme}>
              Theme
            </button>
            <Link href="/terms" className="muted" style={{ fontSize: "0.78rem" }}>
              Terms
            </Link>
            {mode === "supabase" ? (
              <form action={signOutAction}>
                <button className="btn btn-ghost" type="submit">
                  Sign out
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </aside>
      <div className="main">
        <div className="menu-row">
          <button className="btn btn-secondary menu-btn" type="button" onClick={() => setOpen((value) => !value)}>
            Menu
          </button>
        </div>
        <div className="top-rule">{COMPLIANCE_SUMMARY}</div>
        {mode === "cursor" ? (
          <div className="banner" style={{ marginBottom: "1rem" }}>
            {simulated
              ? "This viewer is simulated on the dev server. It is not a signed-in person, and nothing is written to Supabase."
              : "Signed in with Cursor. Supabase is not configured, so this workspace stays with your account on this app."}
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
