import { triggerBuildTask } from "../../services/ecs.service.js";
import { generateSiteUrl } from "../../utils/generateSiteUrl.js";
import { httpError } from "../../utils/errors.js";
import { findProjectBySiteName, findProjectForUser, listProjectsForUser } from "../projects/project.repository.js";
import {
  createDeploymentRecord,
  createDeploymentLogRecord,
  countDeploymentLogs,
  findDeploymentByGithubDelivery,
  findDeploymentById,
  findDeploymentForUser,
  listDeploymentsForUser,
  updateDeploymentStatus,
} from "./deployment.repository.js";

export async function listDeploymentDashboard(userId) {
  const projects = await listProjectsForUser(userId);

  return projects.map((project) => ({
    id: project.id,
    repoName: project.repoName,
    repoUrl: project.repoUrl,
    siteName: project.siteName,
    url: generateSiteUrl(project.siteName),
    latestDeployment: project.deployments?.[0] || null,
    createdAt: project.createdAt,
  }));
}

export async function listDeployments(userId, projectId) {
  const deployments = await listDeploymentsForUser(userId, projectId);
  return deployments.map((deployment) => decorateDeployment(deployment));
}

export async function createDeployment(userId, projectId) {
  const project = await findProjectForUser(projectId, userId);

  if (!project) {
    throw httpError(404, "Project was not found.");
  }

  return scheduleDeployment(project);
}

export async function getDeployment(userId, deploymentId) {
  const deployment = await findDeploymentForUser(deploymentId, userId);

  if (!deployment) {
    throw httpError(404, "Deployment was not found.");
  }

  return decorateDeployment(deployment);
}

export async function createDeploymentFromWebhook(siteName, metadata) {
  const project = await findProjectBySiteName(siteName);

  if (!project) {
    throw httpError(404, "Webhook target project was not found.");
  }

  if (metadata.githubDeliveryId) {
    const existing = await findDeploymentByGithubDelivery(metadata.githubDeliveryId);
    if (existing) return decorateDeployment(existing);
  }

  return scheduleDeployment(project, {
    source: "WEBHOOK",
    commitSha: metadata.commitSha,
    githubDeliveryId: metadata.githubDeliveryId,
  });
}

export async function completeDeployment(deploymentId, status, errorMessage) {
  const deployment = await findDeploymentById(deploymentId);

  if (!deployment) {
    throw httpError(404, "Deployment was not found.");
  }

  const updated = await updateDeploymentStatus(deploymentId, status, errorMessage || null);
  return decorateDeployment({ ...updated, project: deployment.project });
}

export async function appendDeploymentLog(deploymentId, payload) {
  const sequence = payload.sequence || (await countDeploymentLogs(deploymentId)) + 1;
  return createDeploymentLogRecord(deploymentId, {
    sequence,
    message: payload.message,
    level: payload.level,
  });
}

async function scheduleDeployment(project, metadata = {}) {
  let deployment;

  try {
    deployment = await createDeploymentRecord(project.id, metadata);
  } catch (error) {
    if (error.code === "P2002" && metadata.githubDeliveryId) {
      const existing = await findDeploymentByGithubDelivery(metadata.githubDeliveryId);
      if (existing) return decorateDeployment(existing);
    }

    throw error;
  }

  try {
    await updateDeploymentStatus(deployment.id, "BUILDING");
    await triggerBuildTask(project.repoUrl, project.siteName, deployment.id);

    return decorateDeployment({
      ...deployment,
      status: "BUILDING",
      project,
    });
  } catch (error) {
    const failed = await updateDeploymentStatus(deployment.id, "FAILED", error.message);
    error.deployment = decorateDeployment({ ...failed, project });
    throw error;
  }
}

function decorateDeployment(deployment) {
  return {
    id: deployment.id,
    status: deployment.status,
    source: deployment.source,
    commitSha: deployment.commitSha,
    errorMessage: deployment.errorMessage,
    createdAt: deployment.createdAt,
    updatedAt: deployment.updatedAt,
    project: deployment.project
      ? {
          id: deployment.project.id,
          projectName: deployment.project.projectName || deployment.project.siteName,
          siteName: deployment.project.siteName,
          repoName: deployment.project.repoName,
          productionBranch: deployment.project.productionBranch,
          url: generateSiteUrl(deployment.project.siteName),
        }
      : undefined,
  };
}
