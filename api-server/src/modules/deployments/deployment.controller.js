import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  completeDeployment,
  appendDeploymentLog,
  createDeployment,
  getDeployment,
  listDeployments,
  listDeploymentDashboard,
} from "./deployment.service.js";

export const list = asyncHandler(async (req, res) => {
  const deployments = await listDeployments(req.user.id, req.query.projectId);
  return res.json({ data: { deployments } });
});

export const create = asyncHandler(async (req, res) => {
  const deployment = await createDeployment(req.user.id, req.validated.body.projectId);
  return res.status(202).json({
    message: "Deployment scheduled successfully.",
    data: { deployment },
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const deployment = await getDeployment(req.user.id, req.params.deploymentId);
  return res.json({ data: { deployment } });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const deployment = await completeDeployment(
    req.params.deploymentId,
    req.validated.body.status,
    req.validated.body.errorMessage,
  );

  return res.json({
    message: "Deployment status updated.",
    data: { deployment },
  });
});

export const appendLog = asyncHandler(async (req, res) => {
  const log = await appendDeploymentLog(req.params.deploymentId, req.validated.body);

  return res.status(201).json({
    message: "Deployment log appended.",
    data: { log },
  });
});
