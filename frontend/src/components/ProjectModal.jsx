import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  GitBranch,
  Github,
  LoaderCircle,
  RefreshCw,
  Rocket,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { EmptyState, sleep, slugify } from "./dashboardShared.jsx";

export function NewProjectModal({ open, repos, projects, loading, onLoadRepos, onClose, onComplete, navigate }) {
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
      const created = await api.createProject({ ...candidate, projectName, siteName });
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
        {phase === "deploying" && <DeploymentProgress title="Deployment Started" />}
        {phase === "started" && <DeploymentProgress title="Deployment Started" showContinue onContinue={() => onComplete(deployment.project)} />}
        {phase === "done" && <DeploymentDone deployment={deployment} onContinue={() => onComplete(deployment.project)} navigate={navigate} />}
        {phase === "failed" && <DeploymentFailed error={error} deployment={deployment} onBack={() => setPhase("configure")} />}
      </section>
    </div>
  );
}

export function DeleteProjectModal({ open, project, onClose, onDeleted }) {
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

function DeploymentProgress({ title, showContinue, onContinue }) {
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
