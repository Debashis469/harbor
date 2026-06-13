import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  LoaderCircle,
  Plus,
  RefreshCw,
  Rocket,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { DeleteProjectModal, NewProjectModal } from "./ProjectModal.jsx";
import {
  EmptyState,
  ErrorScreen,
  Fact,
  formatDate,
  formatRelative,
  Metric,
  shortSha,
  StatusPill,
  ViewHeader,
} from "./dashboardShared.jsx";

export function ProjectsView({ user, navigate }) {
  const [projects, setProjects] = useState([]);
  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [repoLoading, setRepoLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function refreshProjects() {
    setLoading(true);
    setError("");
    try {
      const payload = await api.projects();
      setProjects(payload.data.projects);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadRepos() {
    setRepoLoading(true);
    setError("");
    try {
      const payload = await api.repos();
      setRepos(payload.data.repos);
    } catch (err) {
      setError(err.message);
    } finally {
      setRepoLoading(false);
    }
  }

  useEffect(() => {
    refreshProjects();
  }, []);

  const stats = useMemo(() => ({
    total: projects.length,
    ready: projects.filter((project) => project.latestDeployment?.status === "SUCCESS").length,
    failing: projects.filter((project) => project.latestDeployment?.status === "FAILED").length,
  }), [projects]);

  return (
    <>
      <ViewHeader eyebrow="Dashboard" title="Production sites" user={user}>
        <button className="button button-dark" onClick={() => setModalOpen(true)}>
          <Plus size={17} />
          New project
        </button>
      </ViewHeader>
      <section className="metric-strip">
        <Metric label="Projects" value={stats.total} icon={<Globe />} />
        <Metric label="Ready" value={stats.ready} icon={<CheckCircle2 />} />
        <Metric label="Needs attention" value={stats.failing} icon={<AlertTriangle />} />
      </section>
      {notice && <div className="notice success">{notice}</div>}
      {error && <div className="notice error">{error}</div>}
      <section className="project-grid">
        {loading ? (
          <EmptyState title="Loading projects" text="Fetching your Harbor projects." icon={<LoaderCircle />} />
        ) : projects.length ? (
          projects.map((project) => (
            <ProjectCard key={project.id} project={project} navigate={navigate} onDeployStarted={refreshProjects} />
          ))
        ) : (
          <EmptyState title="No projects yet" text="Import a GitHub repository to create your first deployment." icon={<Rocket />} />
        )}
      </section>
      <NewProjectModal
        open={modalOpen}
        repos={repos}
        projects={projects}
        loading={repoLoading}
        onLoadRepos={loadRepos}
        onClose={() => setModalOpen(false)}
        onComplete={async (project) => {
          setNotice(`${project.projectName} was created.`);
          setModalOpen(false);
          await refreshProjects();
        }}
        navigate={navigate}
      />
    </>
  );
}

export function ProjectDetail({ projectId, navigate }) {
  const [project, setProject] = useState(null);
  const [deployments, setDeployments] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const [projectPayload, deploymentPayload, analyticsPayload] = await Promise.all([
        api.project(projectId),
        api.deployments({ projectId }),
        api.projectAnalytics(projectId),
      ]);
      setProject(projectPayload.data.project);
      setDeployments(deploymentPayload.data.deployments);
      setAnalytics(analyticsPayload.data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [projectId]);

  if (error) return <ErrorScreen message={error} onBack={() => navigate("/dashboard")} />;
  if (!project) return <EmptyState title="Loading project" text="Opening project cockpit." icon={<LoaderCircle />} />;

  const latest = project.latestDeployment;

  return (
    <>
      <button className="back-link" onClick={() => navigate("/dashboard")}>
        <ArrowLeft size={16} />
        Projects
      </button>
      <ViewHeader eyebrow="Project" title={project.projectName}>
        <button className="button button-light" onClick={load}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </ViewHeader>
      <section className="project-cockpit">
        <div className="preview-pane">
          <div className="preview-window">
            <span>{project.url}</span>
            <a href={project.url} target="_blank" rel="noreferrer">
              <ExternalLink size={16} />
            </a>
          </div>
          <div className="site-preview">
            <strong>{project.projectName}</strong>
            <span>{project.repoName}</span>
          </div>
        </div>
        <div className="project-facts">
          <Fact label="Production status" value={<StatusPill status={latest?.status || "QUEUED"} />} />
          <Fact label="Production branch" value={project.productionBranch} />
          <Fact label="Repository" value={project.repoName} />
          <Fact label="Latest deployment" value={latest ? formatRelative(latest.createdAt) : "No deployment yet"} />
        </div>
      </section>
      <section className="detail-grid">
        <AnalyticsPanel analytics={analytics} />
        <DeploymentTimeline deployments={deployments} navigate={navigate} />
      </section>
      <section className="danger-zone">
        <div>
          <h2>Danger Zone</h2>
          <p>Permanently delete this project, its deployment records, tracked logs, webhook link, and S3 assets.</p>
        </div>
        <button className="button button-danger" onClick={() => setDeleteOpen(true)}>
          <Trash2 size={16} />
          Delete Project
        </button>
      </section>
      <DeleteProjectModal open={deleteOpen} project={project} onClose={() => setDeleteOpen(false)} onDeleted={() => navigate("/dashboard")} />
    </>
  );
}

function ProjectCard({ project, navigate, onDeployStarted }) {
  const status = project.latestDeployment?.status || "QUEUED";

  async function redeploy(event) {
    event.stopPropagation();
    await api.createDeployment(project.id).catch(() => null);
    onDeployStarted();
  }

  return (
    <article className="project-card clickable" onClick={() => navigate(`/project/${project.id}`)}>
      <div className="project-card-head">
        <div>
          <h2>{project.projectName}</h2>
          <p>{project.repoName}</p>
        </div>
        <StatusPill status={status} />
      </div>
      <div className="project-url">
        <Globe size={16} />
        <a href={project.url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>{project.url}</a>
      </div>
      <div className="project-meta">
        <span><Clock size={15} />{formatDate(project.createdAt)}</span>
        <span><Activity size={15} />{project.latestDeployment ? "Latest deployment tracked" : "No deployment yet"}</span>
      </div>
      <div className="project-actions">
        <button className="button button-soft" onClick={redeploy}><RefreshCw size={16} />Deploy</button>
        <a className="button button-light" href={project.url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}><ExternalLink size={16} />Visit</a>
      </div>
    </article>
  );
}

function AnalyticsPanel({ analytics }) {
  const summary = analytics?.summary || {};
  const series = analytics?.series || [];
  const max = Math.max(...series.map((point) => point.requests), 1);

  return (
    <article className="analytics-panel">
      <div className="section-head">
        <h2>Live Analytics</h2>
        <span>{summary.configured ? "Aiven ClickHouse" : "Not configured"}</span>
      </div>
      <div className="analytics-metrics">
        <Metric label="Unique visitors" value={summary.uniqueVisitors || 0} icon={<Globe />} />
        <Metric label="Requests" value={summary.requests || 0} icon={<Activity />} />
        <Metric label="Errors" value={summary.errors || 0} icon={<AlertTriangle />} />
      </div>
      <div className="sparkline" aria-label="Request volume">
        {series.length ? series.map((point, index) => <span key={point.bucket || index} style={{ height: `${Math.max(8, (point.requests / max) * 72)}px` }} />) : <p>Kafka and ClickHouse metrics will appear after Aiven is connected.</p>}
      </div>
    </article>
  );
}

function DeploymentTimeline({ deployments, navigate }) {
  return (
    <article className="timeline-panel">
      <div className="section-head">
        <h2>Recent Deployments</h2>
        <span>{deployments.length}</span>
      </div>
      <div className="timeline-list">
        {deployments.map((deployment) => (
          <button key={deployment.id} onClick={() => navigate(`/deployments/${deployment.id}`)}>
            <StatusPill status={deployment.status} />
            <span>{formatRelative(deployment.createdAt)}</span>
            <small>{shortSha(deployment.commitSha)}</small>
          </button>
        ))}
      </div>
    </article>
  );
}
