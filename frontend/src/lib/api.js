export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:9001";
export const DEV_AUTH_ENABLED = import.meta.env.VITE_ALLOW_DEV_AUTH === "true";

export function loginWithGithub() {
  window.location.href = `${API_BASE_URL}/api/auth/github`;
}

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.message || "Harbor API request failed.");
  }

  return payload;
}

export const api = {
  me: () => apiRequest("/api/auth/me"),
  logout: () => apiRequest("/api/auth/logout", { method: "POST" }),
  devLogin: (email) =>
    apiRequest("/api/auth/dev-login", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),
  repos: () => apiRequest("/api/github/repos"),
  projects: () => apiRequest("/api/projects"),
  project: (projectId) => apiRequest(`/api/projects/${projectId}`),
  projectAnalytics: (projectId) => apiRequest(`/api/projects/${projectId}/analytics`),
  checkAvailability: (params) => apiRequest(`/api/projects/availability?${new URLSearchParams(params)}`),
  deleteProject: (projectId) =>
    apiRequest(`/api/projects/${projectId}`, {
      method: "DELETE",
    }),
  deployments: (params = {}) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
    return apiRequest(`/api/deployments${query.toString() ? `?${query}` : ""}`);
  },
  deployment: (deploymentId) => apiRequest(`/api/deployments/${deploymentId}`),
  logs: (deploymentId) => apiRequest(`/api/logs/${deploymentId}`),
  createProject: (project) =>
    apiRequest("/api/projects", {
      method: "POST",
      body: JSON.stringify(project),
    }),
  createDeployment: (projectId) =>
    apiRequest("/api/deployments", {
      method: "POST",
      body: JSON.stringify({ projectId }),
    }),
};
