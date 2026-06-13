import {
  Activity,
  ArrowLeft,
  ChevronDown,
  GitBranch,
  LoaderCircle,
  RefreshCw,
  Server,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import {
  buildDuration,
  EmptyState,
  ErrorScreen,
  Fact,
  formatLogTime,
  formatRelative,
  shortSha,
  StatusPill,
  ViewHeader,
} from "./dashboardShared.jsx";

export function DeploymentsView({ navigate }) {
  const [projects, setProjects] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [projectId, setProjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [projectPayload, deploymentPayload] = await Promise.all([
        api.projects(),
        api.deployments({ projectId }),
      ]);
      setProjects(projectPayload.data.projects);
      setDeployments(deploymentPayload.data.deployments);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [projectId]);

  return (
    <>
      <ViewHeader eyebrow="Deployments" title="All deployments">
        <button className="button button-light" onClick={load}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </ViewHeader>
      <section className="filters-row">
        <label className="select-control">
          <Server size={17} />
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
            <option value="">All projects</option>
            {projects.map((project) => (
              <option value={project.id} key={project.id}>
                {project.projectName}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </label>
      </section>
      {error && <div className="notice error">{error}</div>}
      <section className="deployments-table">
        {loading ? (
          <EmptyState title="Loading deployments" text="Reading deployment history." icon={<LoaderCircle />} compact />
        ) : deployments.length ? (
          deployments.map((deployment) => (
            <button className="deployment-row" key={deployment.id} onClick={() => navigate(`/deployments/${deployment.id}`)}>
              <span className="deployment-name">{deployment.project?.projectName || deployment.project?.siteName}</span>
              <StatusPill status={deployment.status} />
              <span>{deployment.project?.repoName}</span>
              <span>
                <GitBranch size={15} />
                {deployment.project?.productionBranch || "main"}
              </span>
              <span>{shortSha(deployment.commitSha)}</span>
              <time>{formatRelative(deployment.createdAt)}</time>
            </button>
          ))
        ) : (
          <EmptyState title="No deployments" text="Deployments will appear here after a project build starts." icon={<Activity />} compact />
        )}
      </section>
    </>
  );
}

export function DeploymentDetail({ deploymentId, navigate }) {
  const [deployment, setDeployment] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const [deploymentPayload, logPayload] = await Promise.all([
        api.deployment(deploymentId),
        api.logs(deploymentId),
      ]);
      setDeployment(deploymentPayload.data.deployment);
      setLogs(logPayload.data.logs);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [deploymentId]);

  if (error) return <ErrorScreen message={error} onBack={() => navigate("/deployments")} />;
  if (!deployment) return <EmptyState title="Loading deployment" text="Preparing build detail view." icon={<LoaderCircle />} />;

  return (
    <>
      <button className="back-link" onClick={() => navigate("/deployments")}>
        <ArrowLeft size={16} />
        Deployments
      </button>
      <ViewHeader eyebrow="Deployment" title={deployment.project?.projectName || deployment.id}>
        <StatusPill status={deployment.status} />
      </ViewHeader>
      <section className="deployment-hero">
        <div className="site-preview wide">
          <strong>{deployment.project?.projectName}</strong>
          <span>{deployment.project?.url}</span>
        </div>
        <div className="project-facts">
          <Fact label="Status" value={<StatusPill status={deployment.status} />} />
          <Fact label="Duration" value={buildDuration(deployment)} />
          <Fact label="Branch" value={deployment.project?.productionBranch || "main"} />
          <Fact label="Commit" value={shortSha(deployment.commitSha)} />
          <Fact label="Environment" value="Production" />
        </div>
      </section>
      <section className="log-terminal">
        <div className="terminal-head">
          <span>Build Logs</span>
          <span>{logs.length} lines</span>
        </div>
        <div className="terminal-body">
          {logs.map((log) => (
            <div className={`terminal-line level-${String(log.level).toLowerCase()}`} key={log.id || log.sequence}>
              <time>{formatLogTime(log.createdAt)}</time>
              <span>{log.message}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
