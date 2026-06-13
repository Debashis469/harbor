import { prisma } from "../../config/db.js";

export function createDeploymentRecord(projectId, metadata = {}) {
  return prisma.deployment.create({
    data: {
      projectId,
      source: metadata.source || "MANUAL",
      commitSha: metadata.commitSha || null,
      githubDeliveryId: metadata.githubDeliveryId || null,
    },
  });
}

export function updateDeploymentStatus(deploymentId, status, errorMessage = null) {
  return prisma.deployment.update({
    where: { id: deploymentId },
    data: { status, errorMessage },
  });
}

export function findDeploymentById(deploymentId) {
  return prisma.deployment.findUnique({
    where: { id: deploymentId },
    include: { project: true },
  });
}

export function findDeploymentByGithubDelivery(githubDeliveryId) {
  return prisma.deployment.findUnique({
    where: { githubDeliveryId },
    include: { project: true },
  });
}

export function findDeploymentForUser(deploymentId, userId) {
  return prisma.deployment.findFirst({
    where: {
      id: deploymentId,
      project: { userId },
    },
    include: { project: true },
  });
}

export function listDeploymentsForUser(userId, projectId) {
  return prisma.deployment.findMany({
    where: {
      project: {
        userId,
        ...(projectId ? { id: projectId } : {}),
      },
    },
    orderBy: { createdAt: "desc" },
    include: { project: true },
  });
}

export function createDeploymentLogRecord(deploymentId, data) {
  return prisma.deploymentLog.create({
    data: {
      deploymentId,
      sequence: data.sequence,
      message: data.message,
      level: data.level || "INFO",
    },
  });
}

export function countDeploymentLogs(deploymentId) {
  return prisma.deploymentLog.count({
    where: { deploymentId },
  });
}

export function listDeploymentLogsForUser(deploymentId, userId) {
  return prisma.deploymentLog.findMany({
    where: {
      deploymentId,
      deployment: {
        project: { userId },
      },
    },
    orderBy: { sequence: "asc" },
  });
}
