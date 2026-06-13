import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { githubWebhook } from "./webhook.controller.js";

const router = Router();

const webhookParams = z.object({
  siteName: z.string().min(3).max(63),
});

router.post("/github/:siteName", validate(z.object({ params: webhookParams })), githubWebhook);

export default router;
