import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { requireBuildCallback } from "../../middleware/internalAuth.js";
import { validate } from "../../middleware/validate.js";
import { appendLog, create, getOne, list, updateStatus } from "./deployment.controller.js";

const router = Router();

const createDeploymentSchema = z.object({
  body: z.object({
    projectId: z.string().uuid(),
  }),
});

const listDeploymentQuery = z.object({
  projectId: z.string().uuid().optional(),
});

const deploymentParams = z.object({
  deploymentId: z.string().uuid(),
});

const statusUpdateSchema = z.object({
  params: deploymentParams,
  body: z.object({
    status: z.enum(["SUCCESS", "FAILED"]),
    errorMessage: z.string().max(2000).optional(),
  }),
});

const appendLogSchema = z.object({
  params: deploymentParams,
  body: z.object({
    message: z.string().min(1).max(4000),
    level: z.enum(["INFO", "WARN", "ERROR"]).optional(),
    sequence: z.coerce.number().int().positive().optional(),
  }),
});

router.patch(
  "/:deploymentId/status",
  requireBuildCallback,
  validate(statusUpdateSchema),
  updateStatus,
);

router.post(
  "/:deploymentId/logs",
  requireBuildCallback,
  validate(appendLogSchema),
  appendLog,
);

router.use(requireAuth);
router.get("/", validate(z.object({ query: listDeploymentQuery })), list);
router.post("/", validate(createDeploymentSchema), create);
router.get("/:deploymentId", validate(z.object({ params: deploymentParams })), getOne);

export default router;
