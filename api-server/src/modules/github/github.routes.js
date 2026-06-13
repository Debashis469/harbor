import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { listRepos } from "./github.controller.js";

const router = Router();

router.get("/repos", requireAuth, listRepos);

export default router;
