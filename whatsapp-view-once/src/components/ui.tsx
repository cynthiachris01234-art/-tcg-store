import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  return <button className={`btn btn-${variant} ${className}`} {...props} />;
}

export function StatusPill({ status, label }: { status: string; label: string }) {
  return <span className={`pill pill-${status}`}>{label}</span>;
}

export function Banner({ tone = "info", children }: { tone?: "info" | "warn" | "danger"; children: ReactNode }) {
  const toneClass = tone === "danger" ? "banner-danger" : tone === "warn" ? "banner-warn" : "";
  return <div className={`banner ${toneClass}`}>{children}</div>;
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="card" style={{ padding: "1.25rem" }}>
      <h3 style={{ margin: "0 0 0.35rem", fontFamily: "var(--font-fraunces), Georgia, serif" }}>{title}</h3>
      <p className="muted" style={{ margin: 0 }}>{body}</p>
    </div>
  );
}
