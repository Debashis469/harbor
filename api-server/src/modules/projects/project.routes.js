import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { analytics, availability, create, getOne, list, remove } from "./project.controller.js";

const router = Router();

const projectBody = z.object({
  repoId: z.union([z.string(), z.number()]),
  projectName: z.string().min(2).max(80),
  repoName: z.string().min(2),
  repoUrl: z.string().url(),
  siteName: z.string().min(3).max(63).optional(),
  defaultBranch: z.string().min(1).max(255).optional(),
});

const availabilityQuery = z.object({
  projectName: z.string().min(2).max(80).optional(),
  siteName: z.string().min(3).max(63).optional(),
});

const projectParams = z.object({
  projectId: z.string().uuid(),
});

router.use(requireAuth);
router.get("/", list);
router.get("/availability", validate(z.object({ query: availabilityQuery })), availability);
router.post("/", validate(z.object({ body: projectBody })), create);
router.get("/:projectId/analytics", validate(z.object({ params: projectParams })), analytics) ;
router.get("/:projectId", validate(z.object({ params: projectParams })), getOne);
router.delete("/:projectId", validate(z.object({ params: projectParams })), remove);

export default router;
