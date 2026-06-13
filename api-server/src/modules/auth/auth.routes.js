import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { devLogin, handleGithubCallback, logout, me, redirectToGithub } from "./auth.controller.js";

const router = Router();

const devLoginSchema = z.object({
  body: z.object({
    email: z.string().email(),
  }),
});

router.get("/github", redirectToGithub);
router.get("/github/callback", handleGithubCallback);
router.get("/me", requireAuth, me);
router.post("/logout", requireAuth, logout);
router.post("/dev-login", validate(devLoginSchema), devLogin);

export default router;
