import { asyncHandler } from "../../utils/asyncHandler.js";
import { handleGithubPushWebhook } from "./webhook.service.js";

export const githubWebhook = asyncHandler(async (req, res) => {
  const result = await handleGithubPushWebhook(req.params.siteName, req.headers, req.rawBody, req.body);

  return res.status(result.ignored ? 200 : 202).json({
    message: result.ignored ? "Webhook accepted and ignored." : "Webhook accepted, redeployment scheduled.",
    data: result,
  });
});
