import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes.js";
import deploymentRoutes from "../modules/deployments/deployment.routes.js";
import githubRoutes from "../modules/github/github.routes.js";
import logRoutes from "../modules/logs/log.routes.js";
import projectRoutes from "../modules/projects/project.routes.js";
import webhookRoutes from "../modules/webhooks/webhook.routes.js";

const router = Router();

router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "harbor-api",
    timestamp: new Date().toISOString(),
  });
});

router.use("/auth", authRoutes);
router.use("/github", githubRoutes);
router.use("/projects", projectRoutes);
router.use("/deployments", deploymentRoutes);
router.use("/webhooks", webhookRoutes);
router.use("/logs", logRoutes);

export default router;
