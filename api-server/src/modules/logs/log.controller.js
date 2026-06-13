import { asyncHandler } from "../../utils/asyncHandler.js";
import { findDeploymentForUser, listDeploymentLogsForUser } from "../deployments/deployment.repository.js";
import { httpError } from "../../utils/errors.js";

export const listLogs = asyncHandler(async (req, res) => {
  const deployment = await findDeploymentForUser(req.params.deploymentId, req.user.id);

  if (!deployment) {
    throw httpError(404, "Deployment was not found.");
  }

  const logs = await listDeploymentLogsForUser(req.params.deploymentId, req.user.id);

  return res.json({
    data: {
      deploymentId: req.params.deploymentId,
      logs: logs.length ? logs : fallbackLogs(deployment),
    },
  });
});

function fallbackLogs(deployment) {
  const createdAt = deployment.createdAt || new Date().toISOString();
  const base = [
    {
      id: "synthetic-1",
      sequence: 1,
      level: "INFO",
      message: `Deployment ${deployment.status.toLowerCase()} for ${deployment.project.siteName}.`,
      createdAt,
    },
  ];

  if (deployment.errorMessage) {
    base.push({
      id: "synthetic-2",
      sequence: 2,
      level: "ERROR",
      message: deployment.errorMessage,
      createdAt: deployment.updatedAt || createdAt,
    });
  }

  return base;
}
