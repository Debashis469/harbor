import { githubConfig, isGithubOAuthConfigured } from "../config/github.js";
import { env } from "../config/env.js";
import { httpError } from "../utils/errors.js";

const GITHUB_API = "https://api.github.com";

export function buildGithubOAuthUrl(state) {
  if (!isGithubOAuthConfigured()) {
    throw httpError(503, "GitHub OAuth is not configured yet.");
  }

  const params = new URLSearchParams({
    client_id: githubConfig.clientId,
    redirect_uri: githubConfig.callbackUrl,
    scope: githubConfig.scopes.join(" "),
    state,
  });

  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

export async function exchangeGithubCode(code) {
  if (!isGithubOAuthConfigured()) {
    throw httpError(503, "GitHub OAuth is not configured yet.");
  }

  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      client_id: githubConfig.clientId,
      client_secret: githubConfig.clientSecret,
      redirect_uri: githubConfig.callbackUrl,
      code,
    }),
  });

  const payload = await response.json();

  if (!response.ok || payload.error) {
    throw httpError(
      400,
      payload.error_description || "Could not exchange GitHub OAuth code.",
    );
  }

  return payload.access_token;
}

export async function fetchGithubViewer(accessToken) {
  const response = await fetch(`${GITHUB_API}/user`, {
    headers: githubHeaders(accessToken),
  });

  if (!response.ok) {
    throw httpError(401, "Could not read the authenticated GitHub profile.");
  }

  return response.json();
}

export async function fetchGithubRepos(accessToken) {
  if (env.ALLOW_DEV_AUTH && accessToken === "dev-token") {
    return demoRepos();
  }

  const response = await fetch(
    `${GITHUB_API}/user/repos?per_page=50&sort=updated`,
    {
      headers: githubHeaders(accessToken),
    },
  );

  if (!response.ok) {
    throw httpError(401, "Could not read GitHub repositories for this user.");
  }

  const repos = await response.json();

  return repos.map((repo) => ({
    id: String(repo.id),
    name: repo.name,
    fullName: repo.full_name,
    private: repo.private,
    repoUrl: repo.clone_url || repo.html_url,
    htmlUrl: repo.html_url,
    defaultBranch: repo.default_branch,
    updatedAt: repo.updated_at,
  }));
}

export async function createGithubWebhook(
  accessToken,
  repoFullName,
  webhookUrl,
  secret,
) {
  if (
    !repoFullName ||
    repoFullName.startsWith("manual/") ||
    accessToken === "dev-token"
  ) {
    return null;
  }

  const response = await fetch(`${GITHUB_API}/repos/${repoFullName}/hooks`, {
    method: "POST",
    headers: {
      ...githubHeaders(accessToken),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "web",
      active: true,
      events: ["push"],
      config: {
        url: webhookUrl,
        content_type: "json",
        secret,
        insecure_ssl: "0",
      },
    }),
  });

  

  if (!response.ok) {
    console.log("Webhook status:", response.status);
    console.log("Webhook response:", await response.clone().json());

    const payload = await response.json().catch(() => ({}));
    throw httpError(502, payload.message || "Could not create GitHub webhook.");
  }

  return response.json();
}

export async function deleteGithubWebhook(
  accessToken,
  repoFullName,
  webhookId,
) {
  if (
    !repoFullName ||
    !webhookId ||
    repoFullName.startsWith("manual/") ||
    accessToken === "dev-token"
  ) {
    return { skipped: true };
  }

  const response = await fetch(
    `${GITHUB_API}/repos/${repoFullName}/hooks/${webhookId}`,
    {
      method: "DELETE",
      headers: githubHeaders(accessToken),
    },
  );

  if (!response.ok && response.status !== 404) {
    const payload = await response.json().catch(() => ({}));
    throw httpError(502, payload.message || "Could not delete GitHub webhook.");
  }

  return { deleted: response.status !== 404 };
}

function githubHeaders(accessToken) {
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
}

function demoRepos() {
  return [
    {
      id: "demo-harbor-docs",
      name: "harbor-docs",
      fullName: "demo/harbor-docs",
      private: false,
      repoUrl: "https://github.com/demo/harbor-docs.git",
      htmlUrl: "https://github.com/demo/harbor-docs",
      defaultBranch: "main",
      updatedAt: new Date().toISOString(),
    },
    {
      id: "demo-commerce",
      name: "commerce-ui",
      fullName: "demo/commerce-ui",
      private: true,
      repoUrl: "https://github.com/demo/commerce-ui.git",
      htmlUrl: "https://github.com/demo/commerce-ui",
      defaultBranch: "main",
      updatedAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];
}
