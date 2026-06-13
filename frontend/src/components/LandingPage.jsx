import {
  Activity,
  Anchor,
  ArrowRight,
  CheckCircle2,
  Github,
  GitBranch,
  RefreshCw,
  Rocket,
  Server,
  ShieldCheck,
} from "lucide-react";
import React from "react";

export default function LandingPage({ onAuthOpen }) {
  return (
    <main className="landing-shell">
      <nav className="marketing-nav">
        <a className="brand-lockup" href="/">
          <span className="brand-mark">
            <Anchor size={18} />
          </span>
          <span>Harbor</span>
        </a>
        <div className="nav-actions">
          <button className="button button-ghost" onClick={onAuthOpen}>
            Log in
          </button>
          <button className="button button-dark" onClick={onAuthOpen}>
            Sign up
            <ArrowRight size={16} />
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">Frontend deployments from GitHub to S3</span>
          <h1>Harbor</h1>
          <p>
            A focused deployment platform that accepts a repository, launches an isolated Fargate build,
            stores production assets, and routes every site through a clean subdomain.
          </p>
          <div className="hero-actions">
            <button className="button button-dark" onClick={onAuthOpen}>
              Start deploying
              <Rocket size={16} />
            </button>
            <button className="button button-light" onClick={onAuthOpen}>
              Connect GitHub
              <Github size={16} />
            </button>
          </div>
        </div>

        <ProductPreview />
      </section>

      <section className="feature-band" aria-label="Harbor capabilities">
        <Feature icon={<Server />} title="Fargate builders" text="Each deployment runs in its own build container with repo and project context injected at runtime." />
        <Feature icon={<RefreshCw />} title="Webhook redeploys" text="GitHub push events are verified with per-project secrets before scheduling a new build." />
        <Feature icon={<ShieldCheck />} title="Database safety" text="PostgreSQL uniqueness keeps site names and repositories isolated under concurrent requests." />
      </section>
    </main>
  );
}

function ProductPreview() {
  return (
    <div className="product-preview" aria-label="Harbor dashboard preview">
      <div className="preview-topbar">
        <span></span>
        <span></span>
        <span></span>
      </div>
      <div className="preview-body">
        <aside className="preview-sidebar">
          <div className="preview-logo">H</div>
          <div className="preview-nav-line active"></div>
          <div className="preview-nav-line"></div>
          <div className="preview-nav-line short"></div>
        </aside>
        <div className="preview-main">
          <div className="preview-heading">
            <div>
              <strong>portfolio-site</strong>
              <span>portfolio-site.localhost:8000</span>
            </div>
            <CheckCircle2 size={20} />
          </div>
          <div className="preview-metrics">
            <PreviewMetric icon={<GitBranch size={16} />} label="main" value="pushed" />
            <PreviewMetric icon={<Activity size={16} />} label="status" value="building" />
            <PreviewMetric icon={<Server size={16} />} label="runtime" value="fargate" />
          </div>
          <div className="preview-log">
            <span>Pulling source from GitHub</span>
            <span>Installing dependencies</span>
            <span>Uploading dist/ to S3</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewMetric({ icon, label, value }) {
  return (
    <div className="preview-metric">
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Feature({ icon, title, text }) {
  return (
    <article className="feature-card">
      <div className="feature-icon">{icon}</div>
      <h2>{title}</h2>
      <p>{text}</p>
    </article>
  );
}
