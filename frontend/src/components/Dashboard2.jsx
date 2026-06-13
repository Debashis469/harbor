import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock,
  ExternalLink,
  GitBranch,
  Github,
  Globe,
  LoaderCircle,
  LogOut,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Server,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api.js";

export default function Dashboard({ user, onLogout }) {
  const [route, setRoute] = useState(parseRoute());

  useEffect(() => {
    const onPop = () => setRoute(parseRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function navigate(path) {
    window.history.pushState(null, "", path);
    setRoute(parseRoute());
  }

  return (
    <main className="console-shell">
      <aside className="console-sidebar">
        <button className="brand-lockup brand-button" onClick={() => navigate("/dashboard")}>
          <span className="brand-mark">
            <Anchor size={18} />
          </span>
          <span>Harbor</span>
        </button>
        <nav className="console-nav" aria-label="Dashboard navigation">
          <NavItem active={route.name === "projects" || route.name === "project"} icon={<Globe />} label="Projects" onClick={() => navigate("/dashboard")} />
          <NavItem active={route.name === "deployments" || route.name === "deployment"} icon={<Activity />} label="Deployments" onClick={() => navigate("/deployments")} />
          <NavItem active={false} icon={<Github />} label="GitHub" onClick={() => navigate("/dashboard")} />
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">{user.avatar ? <img src={user.avatar} alt="" /> : user.username.slice(0, 1).toUpperCase()}</div>
          <span>{user.username}</span>
          <button className="icon-button" onClick={onLogout} aria-label="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <section className="console-main">
        {route.name === "project" && <ProjectDetail projectId={route.id} navigate={navigate} />}
        {route.name === "deployment" && <DeploymentDetail deploymentId={route.id} navigate={navigate} />}
        {route.name === "deployments" && <DeploymentsView navigate={navigate} />}
        {route.name === "projects" && <ProjectsView user={user} navigate={navigate} />}
      </section>
    </main>
  );
}

function ProjectsView({ user, navigate }) {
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

  const stats = useMemo(() => {
    return {
      total: projects.length,
      ready: projects.filter((project) => project.latestDeployment?.status === "SUCCESS").length,
      failing: projects.filter((project) => project.latestDeployment?.status === "FAILED").length,
    };
  }, [projects]);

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

function DeploymentsView({ navigate }) {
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

function ProjectDetail({ projectId, navigate }) {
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
      <DeleteProjectModal
        open={deleteOpen}
        project={project}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => navigate("/dashboard")}
      />
    </>
  );
}

function DeploymentDetail({ deploymentId, navigate }) {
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

function NewProjectModal({ open, repos, projects, loading, onLoadRepos, onClose, onComplete, navigate }) {
  const [phase, setPhase] = useState("select");
  const [query, setQuery] = useState("");
  const [manualUrl, setManualUrl] = useState("");
  const [candidate, setCandidate] = useState(null);
  const [projectName, setProjectName] = useState("");
  const [siteName, setSiteName] = useState("");
  const [availability, setAvailability] = useState({});
  const [deployment, setDeployment] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) onLoadRepos();
  }, [open]);

  useEffect(() => {
    if (phase !== "configure" || !projectName || !siteName) return;
    const handle = setTimeout(async () => {
      try {
        const payload = await api.checkAvailability({ projectName, siteName });
        setAvailability(payload.data);
      } catch (err) {
        setAvailability({});
      }
    }, 350);
    return () => clearTimeout(handle);
  }, [phase, projectName, siteName]);

  if (!open) return null;

  const filteredRepos = repos.filter((repo) => repo.fullName.toLowerCase().includes(query.toLowerCase()));
  const projectTaken = projects.some((project) => project.projectName?.toLowerCase() === projectName.toLowerCase());
  const canDeploy =
    candidate &&
    projectName.length >= 2 &&
    siteName.length >= 3 &&
    !projectTaken &&
    availability.projectName?.available !== false &&
    availability.siteName?.available !== false;

  function chooseRepo(repo) {
    const guessedName = repo.name;
    setCandidate({
      repoId: repo.id,
      repoName: repo.fullName,
      repoUrl: repo.repoUrl,
      defaultBranch: repo.defaultBranch || "main",
    });
    setProjectName(guessedName);
    setSiteName(slugify(guessedName));
    setPhase("configure");
  }

  function chooseManual(event) {
    event.preventDefault();
    const repoName = manualUrl.replace(/\.git$/, "").split("/").filter(Boolean).slice(-2).join("/");
    const name = repoName.split("/").pop() || "harbor-site";
    chooseRepo({
      id: `manual:${manualUrl}`,
      fullName: repoName || manualUrl,
      repoUrl: manualUrl,
      defaultBranch: "main",
      name,
    });
  }

  async function deploy() {
    setError("");
    setPhase("deploying");
    try {
      const created = await api.createProject({
        ...candidate,
        projectName,
        siteName,
      });
      const deploymentPayload = await api.createDeployment(created.data.project.id);
      const nextDeployment = deploymentPayload.data.deployment;
      setDeployment({ ...nextDeployment, project: created.data.project });
      await pollDeployment(nextDeployment.id, created.data.project);
    } catch (err) {
      setError(err.message);
      setPhase("failed");
    }
  }

  async function pollDeployment(deploymentId, project) {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await sleep(1800);
      const payload = await api.deployment(deploymentId).catch(() => null);
      const next = payload?.data?.deployment;
      if (!next) continue;
      setDeployment({ ...next, project });
      if (next.status === "SUCCESS") {
        setPhase("done");
        return;
      }
      if (next.status === "FAILED") {
        setError(next.errorMessage || "Deployment failed.");
        setPhase("failed");
        return;
      }
    }
    setPhase("started");
  }

  return (
    <div className="modal-backdrop">
      <section className="project-modal" role="dialog" aria-modal="true">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog">
          <X size={18} />
        </button>
        {phase === "select" && (
          <>
            <span className="eyebrow">New Project</span>
            <h2>Let&apos;s build something new</h2>
            <form className="repo-url-bar" onSubmit={chooseManual}>
              <Github size={18} />
              <input type="url" value={manualUrl} onChange={(event) => setManualUrl(event.target.value)} placeholder="Enter a GitHub repository URL..." required />
              <button className="button button-dark">Deploy</button>
            </form>
            <div className="modal-columns">
              <div>
                <h3>Import Git Repository</h3>
                <div className="input-row">
                  <Search size={18} />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search repositories" />
                  <button className="icon-button" onClick={onLoadRepos} aria-label="Refresh repositories">
                    <RefreshCw size={17} />
                  </button>
                </div>
                <div className="repo-list refined">
                  {loading ? (
                    <EmptyState title="Loading repositories" text="Reading GitHub repositories." icon={<LoaderCircle />} compact />
                  ) : (
                    filteredRepos.map((repo) => (
                      <button className="repo-row" key={repo.id} onClick={() => chooseRepo(repo)}>
                        <span>
                          <strong>{repo.fullName}</strong>
                          <small>{repo.private ? "Private" : "Public"} repository</small>
                        </span>
                        <span className="button button-dark">Import</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
              <div className="template-panel">
                <h3>Clone Template</h3>
                <div className="template-card">
                  <strong>Static Portfolio</strong>
                  <span>Ship a simple front-end site through Harbor.</span>
                </div>
              </div>
            </div>
          </>
        )}
        {phase === "configure" && (
          <ConfigureProject
            candidate={candidate}
            projectName={projectName}
            siteName={siteName}
            availability={availability}
            projectTaken={projectTaken}
            setProjectName={setProjectName}
            setSiteName={setSiteName}
            canDeploy={canDeploy}
            onDeploy={deploy}
            onBack={() => setPhase("select")}
          />
        )}
        {phase === "deploying" && <DeploymentProgress title="Deployment Started" deployment={deployment} />}
        {phase === "started" && <DeploymentProgress title="Deployment Started" deployment={deployment} showContinue onContinue={() => onComplete(deployment.project)} />}
        {phase === "done" && <DeploymentDone deployment={deployment} onContinue={() => onComplete(deployment.project)} navigate={navigate} />}
        {phase === "failed" && <DeploymentFailed error={error} deployment={deployment} onBack={() => setPhase("configure")} />}
      </section>
    </div>
  );
}

function ConfigureProject({ candidate, projectName, siteName, availability, projectTaken, setProjectName, setSiteName, canDeploy, onDeploy, onBack }) {
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={16} />
        Import a different repository
      </button>
      <span className="eyebrow">New Project</span>
      <h2>Configure project</h2>
      <div className="selected-repo">
        <Github size={18} />
        <strong>{candidate.repoName}</strong>
        <GitBranch size={16} />
        <span>{candidate.defaultBranch}</span>
      </div>
      <div className="config-grid">
        <ValidatedField
          label="Project Name"
          value={projectName}
          onChange={setProjectName}
          invalid={projectTaken || availability.projectName?.available === false}
          valid={availability.projectName?.available === true && !projectTaken}
          message={projectTaken ? "Project name already exists for your account." : availability.projectName?.message}
        />
        <ValidatedField
          label="Site Name"
          value={siteName}
          onChange={(value) => setSiteName(slugify(value))}
          suffix=".localhost:8000"
          helper="Use lowercase letters, numbers, and hyphens only. Example: my-portfolio. Hyphens cannot be the first or last character."
          invalid={availability.siteName?.available === false}
          valid={availability.siteName?.available === true}
          message={availability.siteName?.message}
        />
      </div>
      <div className="settings-stack">
        <button className="settings-row" type="button">Build and Output Settings</button>
        <button className="settings-row" type="button">Environment Variables</button>
      </div>
      <button className="button button-dark button-full" disabled={!canDeploy} onClick={onDeploy}>
        <Rocket size={16} />
        Deploy
      </button>
    </>
  );
}

function ValidatedField({ label, value, onChange, valid, invalid, message, suffix, helper }) {
  return (
    <label className="validated-field">
      <span>{label}</span>
      <div className={`validated-input ${valid ? "is-valid" : ""} ${invalid ? "is-invalid" : ""}`}>
        <input value={value} onChange={(event) => onChange(event.target.value)} />
        {suffix && <small>{suffix}</small>}
      </div>
      {helper && <small>{helper}</small>}
      {message && <em className={invalid ? "validation-error" : "validation-success"}>{message}</em>}
    </label>
  );
}

function DeploymentProgress({ title, deployment, showContinue, onContinue }) {
  return (
    <div className="deploy-state">
      <LoaderCircle className="spin" size={28} />
      <h2>{title}</h2>
      <p>Harbor started the build and is collecting deployment status.</p>
      <div className="deploy-steps">
        <span>Build Logs</span>
        <span>Deployment Summary</span>
        <span>Assigning Custom Domains</span>
      </div>
      {showContinue && <button className="button button-dark button-full" onClick={onContinue}>Continue to Dashboard</button>}
    </div>
  );
}

function DeploymentDone({ deployment, onContinue, navigate }) {
  return (
    <div className="deploy-state success-state">
      <CheckCircle2 size={32} />
      <h2>Deployed Successfully</h2>
      <p>{deployment.project.projectName} is live on Harbor.</p>
      <a className="live-link" href={deployment.project.url} target="_blank" rel="noreferrer">{deployment.project.url}</a>
      <button className="button button-dark button-full" onClick={onContinue}>Continue to Dashboard</button>
      <button className="button button-light button-full" onClick={() => navigate(`/deployments/${deployment.id}`)}>View Build Details</button>
    </div>
  );
}

function DeploymentFailed({ error, deployment, onBack }) {
  return (
    <div className="deploy-state failed-state">
      <AlertTriangle size={32} />
      <h2>Deployment Failed</h2>
      <p>{error}</p>
      {deployment?.id && <a className="live-link" href={`/deployments/${deployment.id}`}>Open deployment details</a>}
      <button className="button button-dark button-full" onClick={onBack}>Review Settings</button>
    </div>
  );
}

function DeleteProjectModal({ open, project, onClose, onDeleted }) {
  const [name, setName] = useState("");
  const [phrase, setPhrase] = useState("");
  const [error, setError] = useState("");
  const canDelete = name === project.projectName && phrase === "delete my project";

  if (!open) return null;

  async function remove() {
    setError("");
    try {
      await api.deleteProject(project.id);
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="modal-backdrop">
      <section className="delete-modal">
        <button className="icon-button modal-close" onClick={onClose} aria-label="Close delete dialog">
          <X size={18} />
        </button>
        <ShieldAlert size={34} />
        <h2>Delete {project.projectName}?</h2>
        <p>This action permanently removes the project, deployment history, logs, webhook link, and stored assets.</p>
        <ValidatedField label="Type project name" value={name} onChange={setName} />
        <ValidatedField label='Type "delete my project"' value={phrase} onChange={setPhrase} />
        {error && <div className="notice error">{error}</div>}
        <button className="button button-danger button-full" disabled={!canDelete} onClick={remove}>
          <Trash2 size={16} />
          Permanently Delete Project
        </button>
      </section>
    </div>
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

function ViewHeader({ eyebrow, title, children }) {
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

function Metric({ label, value, icon }) {
  return (
    <div className="metric">
      {React.cloneElement(icon, { size: 18 })}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Fact({ label, value }) {
  return (
    <div className="fact-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StatusPill({ status = "QUEUED" }) {
  const normalized = status === "SUCCESS" ? "READY" : status;
  const icon = {
    READY: <CheckCircle2 size={15} />,
    BUILDING: <LoaderCircle size={15} />,
    FAILED: <AlertTriangle size={15} />,
    QUEUED: <Clock size={15} />,
  }[normalized] || <CircleDot size={15} />;

  return <span className={`status-pill status-${status.toLowerCase()}`}>{icon}{labelStatus(status)}</span>;
}

function NavItem({ active, icon, label, onClick }) {
  return (
    <button className={active ? "active" : ""} onClick={onClick}>
      {React.cloneElement(icon, { size: 18 })}
      {label}
    </button>
  );
}

function EmptyState({ title, text, icon, compact = false }) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <div className="empty-icon">{React.cloneElement(icon, { size: 22 })}</div>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

function ErrorScreen({ message, onBack }) {
  return (
    <div className="error-screen">
      <AlertTriangle size={34} />
      <h1>Something needs attention</h1>
      <p>{message}</p>
      <button className="button button-dark" onClick={onBack}>Go back</button>
    </div>
  );
}

function parseRoute() {
  const path = window.location.pathname;
  if (path.startsWith("/project/")) return { name: "project", id: path.split("/")[2] };
  if (path.startsWith("/deployments/")) return { name: "deployment", id: path.split("/")[2] };
  if (path === "/deployments") return { name: "deployments" };
  return { name: "projects" };
}

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 63);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function labelStatus(status) {
  return { SUCCESS: "Ready", BUILDING: "Building", FAILED: "Error", QUEUED: "Queued" }[status] || status;
}

function shortSha(value) {
  return value ? value.slice(0, 7) : "pending";
}

function buildDuration(deployment) {
  if (!deployment.createdAt || !deployment.updatedAt) return "pending";
  const seconds = Math.max(1, Math.round((new Date(deployment.updatedAt) - new Date(deployment.createdAt)) / 1000));
  return `${seconds}s`;
}

function formatDate(value) {
  if (!value) return "Not deployed";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function formatRelative(value) {
  if (!value) return "pending";
  const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return formatDate(value);
}

function formatLogTime(value) {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(value));
}
