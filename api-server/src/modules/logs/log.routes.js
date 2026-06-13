import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { listLogs } from "./log.controller.js";

const router = Router();

router.get(
  "/:deploymentId",
  requireAuth,
  validate(z.object({ params: z.object({ deploymentId: z.string().uuid() }) })),
  listLogs,
);

export default router;
