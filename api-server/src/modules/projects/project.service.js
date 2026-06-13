import crypto from "crypto";
import { generateSlug } from "random-word-slugs";
import { env } from "../../config/env.js";
import { createGithubWebhook, deleteGithubWebhook } from "../../services/github.service.js";
import { purgeSiteAssets } from "../../services/s3.service.js";
import { getProjectTrafficSeries, getProjectTrafficSummary, deleteProjectAnalytics } from "../../services/clickhouse.service.js";
import { decryptGithubToken } from "../../services/tokenEncryption.service.js";
import { generateSiteUrl } from "../../utils/generateSiteUrl.js";
import { httpError } from "../../utils/errors.js";
import { findUserWithToken } from "../auth/auth.repository.js";
import {
  createProjectWithinLimit,
  deleteProjectRecord,
  findProjectForUser,
  findProjectBySiteNameForAvailability,
  findProjectNameForUser,
  listProjectsForUser,
  updateProjectWebhookId,
} from "./project.repository.js";

export async function createProject(userId, payload) {
  const siteName = normalizeSiteName(payload.siteName || generateSlug(2));
  const webhookSecret = crypto.randomBytes(20).toString("hex");

  try {
    const project = await createProjectWithinLimit(userId, env.MAX_PROJECTS_PER_USER, {
      userId,
      githubRepoId: String(payload.repoId),
      projectName: normalizeProjectName(payload.projectName),
      repoName: payload.repoName,
      repoUrl: payload.repoUrl,
      siteName,
      productionBranch: payload.defaultBranch || "main",
      webhookSecret,
    });

    const webhook = await tryCreateWebhook(userId, project);

    return decorateProject(project, { webhook });
  } catch (error) {
    if (error.code === "PROJECT_LIMIT_REACHED") {
      throw httpError(
        403,
        `Free tier limit reached. Maximum ${env.MAX_PROJECTS_PER_USER} projects allowed.`,
      );
    }

    if (error.code === "P2002") {
      const target = error.meta?.target?.[0] || "Field";
      throw httpError(409, `${target} is already deployed or occupied by another project.`);
    }

    throw error;
  }
}

export async function listProjects(userId) {
  const projects = await listProjectsForUser(userId);
  return projects.map((project) => decorateProject(project));
}

export async function checkAvailability(userId, payload) {
  const result = {};

  if (payload.projectName) {
    const projectName = normalizeProjectName(payload.projectName);
    const existing = await findProjectNameForUser(userId, projectName);
    result.projectName = {
      value: projectName,
      available: !existing,
      message: existing ? "Project name already exists for your account." : "Project name is available.",
    };
  }

  if (payload.siteName) {
    const siteName = normalizeSiteName(payload.siteName);
    const existing = await findProjectBySiteNameForAvailability(siteName);
    result.siteName = {
      value: siteName,
      available: !existing,
      message: existing ? "Site name is already taken." : "Site name is available.",
    };
  }

  return result;
}

export async function getProject(userId, projectId) {
  const project = await findProjectForUser(projectId, userId);

  if (!project) {
    throw httpError(404, "Project was not found.");
  }

  return decorateProject(project);
}

export async function getProjectAnalytics(userId, projectId) {
  const project = await findProjectForUser(projectId, userId);

  if (!project) {
    throw httpError(404, "Project was not found.");
  }

  const [summary, series] = await Promise.all([
    getProjectTrafficSummary(project.siteName),
    getProjectTrafficSeries(project.siteName),
  ]);

  return {
    projectId: project.id,
    summary,
    series,
  };
}

export async function deleteProject(userId, projectId) {
  const project = await findProjectForUser(projectId, userId);

  if (!project) {
    throw httpError(404, "Project was not found.");
  }

  console.log("Deleting project:", project.repoName);

  const user = await findUserWithToken(userId);
  const accessToken = decryptGithubToken(user.accessToken);

  const [assetCleanup, webhookCleanup, analyticsCleanup] = await Promise.all([
     purgeSiteAssets(project.siteName).catch((error) => ({
       skipped: true,
       reason: error.message,
     })),
     deleteGithubWebhook(
       accessToken,
       project.repoName,
       project.githubWebhookId
     ).catch((error) => ({
       skipped: true,
       reason: error.message,
     })),
     deleteProjectAnalytics(project.siteName).catch((error) => ({
       skipped: true,
       reason: error.message,
     })),
  ]);

  await deleteProjectRecord(projectId, userId);

  return {
    project: decorateProject(project),
    cleanup: { assetCleanup, webhookCleanup },
  };
}

function normalizeSiteName(value) {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!slug || slug.length < 3) {
    throw httpError(400, "Site name must contain at least 3 URL-safe characters.");
  }

  if (slug.length > 63) {
    throw httpError(400, "Site name must be 63 characters or less.");
  }

  return slug;
}

function normalizeProjectName(value) {
  const name = String(value || "").trim();

  if (!name || name.length < 2) {
    throw httpError(400, "Project name must contain at least 2 characters.");
  }

  if (name.length > 80) {
    throw httpError(400, "Project name must be 80 characters or less.");
  }

  return name;
}

async function tryCreateWebhook(userId, project) {
  const user = await findUserWithToken(userId);
  const webhookUrl = `${env.API_BASE_URL}/api/webhooks/github/${project.siteName}`;

  console.log("repoName =", project.repoName);

  try {
    const accessToken = decryptGithubToken(user.accessToken);
    const hook = await createGithubWebhook(accessToken, project.repoName, webhookUrl, project.webhookSecret);

    if (hook?.id) {
      await updateProjectWebhookId(project.id, hook.id);
    }

    return hook
      ? { created: true, id: hook.id, url: webhookUrl }
      : { created: false, url: webhookUrl };
  } catch (error) {
    return { created: false, url: webhookUrl, warning: error.message };
  }
}

function decorateProject(project, extra = {}) {
  const latestDeployment = project.deployments?.[0] || null;

  return {
    id: project.id,
    projectName: project.projectName || project.siteName,
    repoName: project.repoName,
    repoUrl: project.repoUrl,
    siteName: project.siteName,
    productionBranch: project.productionBranch,
    url: generateSiteUrl(project.siteName),
    latestDeployment,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    ...extra,
  };
}
