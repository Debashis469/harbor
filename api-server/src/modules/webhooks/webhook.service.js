import { verifyGithubSignature } from "../../services/webhook.service.js";
import { httpError } from "../../utils/errors.js";
import { findProjectBySiteName } from "../projects/project.repository.js";
import { createDeploymentFromWebhook } from "../deployments/deployment.service.js";

export async function handleGithubPushWebhook(siteName, headers, rawBody, payload) {
  const project = await findProjectBySiteName(siteName);

  if (!project) {
    throw httpError(404, "Webhook target project was not found.");
  }

  const signature = headers["x-hub-signature-256"];
  const isValid = verifyGithubSignature(rawBody, project.webhookSecret, signature);

  if (!isValid) {
    throw httpError(401, "Invalid GitHub webhook signature.");
  }

  if (headers["x-github-event"] !== "push") {
    return { accepted: true, ignored: true, reason: "Only push events trigger deployments." };
  }

  if (payload.repository?.clone_url && payload.repository.clone_url !== project.repoUrl) {
    throw httpError(409, "Webhook repository does not match this project.");
  }

  const expectedRef = `refs/heads/${project.productionBranch}`;

  if (payload.ref !== expectedRef) {
    return {
      accepted: true,
      ignored: true,
      reason: `Push was not made to the production branch ${project.productionBranch}.`,
    };
  }

  const deployment = await createDeploymentFromWebhook(siteName, {
    commitSha: payload.after,
    githubDeliveryId: headers["x-github-delivery"],
  });

  return {
    accepted: true,
    ignored: false,
    deployment,
  };
}
