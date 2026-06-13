import {
  Activity,
  Anchor,
  Github,
  Globe,
  LogOut,
} from "lucide-react";
import { useEffect, useState } from "react";
import { DeploymentDetail, DeploymentsView } from "./DeploymentViews.jsx";
import { NavItem } from "./dashboardShared.jsx";
import { ProjectDetail, ProjectsView } from "./ProjectViews.jsx";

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

function parseRoute() {
  const path = window.location.pathname;
  if (path.startsWith("/project/")) return { name: "project", id: path.split("/")[2] };
  if (path.startsWith("/deployments/")) return { name: "deployment", id: path.split("/")[2] };
  if (path === "/deployments") return { name: "deployments" };
  return { name: "projects" };
}
