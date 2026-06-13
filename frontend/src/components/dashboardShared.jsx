import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  LoaderCircle,
} from "lucide-react";
import React from "react";

export function ViewHeader({ eyebrow, title, children }) {
  return (
    <header className="console-header">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
      </div>
      <div className="header-actions">{children}</div>
    </header>
  );
}

export function Metric({ label, value, icon }) {
  return (
    <div className="metric">
      {React.cloneElement(icon, { size: 18 })}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function Fact({ label, value }) {
  return (
    <div className="fact-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function StatusPill({ status = "QUEUED" }) {
  const normalized = status === "SUCCESS" ? "READY" : status;
  const icon = {
    READY: <CheckCircle2 size={15} />,
    BUILDING: <LoaderCircle size={15} />,
    FAILED: <AlertTriangle size={15} />,
    QUEUED: <Clock size={15} />,
  }[normalized] || <CircleDot size={15} />;

  return <span className={`status-pill status-${status.toLowerCase()}`}>{icon}{labelStatus(status)}</span>;
}

export function NavItem({ active, icon, label, onClick }) {
  return (
    <button className={active ? "active" : ""} onClick={onClick}>
      {React.cloneElement(icon, { size: 18 })}
      {label}
    </button>
  );
}

export function EmptyState({ title, text, icon, compact = false }) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <div className="empty-icon">{React.cloneElement(icon, { size: 22 })}</div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

export function ErrorScreen({ message, onBack }) {
  return (
    <div className="error-screen">
      <AlertTriangle size={34} />
      <h1>Something needs attention</h1>
      <p>{message}</p>
      <button className="button button-dark" onClick={onBack}>Go back</button>
    </div>
  );
}

export function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 63);
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function shortSha(value) {
  return value ? value.slice(0, 7) : "pending";
}

export function buildDuration(deployment) {
  if (!deployment.createdAt || !deployment.updatedAt) return "pending";
  const seconds = Math.max(1, Math.round((new Date(deployment.updatedAt) - new Date(deployment.createdAt)) / 1000));
  return `${seconds}s`;
}

export function formatDate(value) {
  if (!value) return "Not deployed";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function formatRelative(value) {
  if (!value) return "pending";
  const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return formatDate(value);
}

export function formatLogTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(value));
}

function labelStatus(status) {
  return { SUCCESS: "Ready", BUILDING: "Building", FAILED: "Error", QUEUED: "Queued" }[status] || status;
}
