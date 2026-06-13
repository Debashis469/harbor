import { RunTaskCommand } from "@aws-sdk/client-ecs";
import { awsConfig, ecsClient, isEcsConfigured } from "../config/aws.js";
import { env } from "../config/env.js";
import { httpError } from "../utils/errors.js";

export async function triggerBuildTask(gitUrl, projectSlug, deploymentId) {
  if (!isEcsConfigured()) {
    throw httpError(503, "AWS ECS is not configured yet. Add credentials and network config to .env.");
  }

  const command = new RunTaskCommand({
    cluster: awsConfig.clusterArn,
    taskDefinition: awsConfig.taskDefinitionArn,
    launchType: "FARGATE",
    count: 1,
    networkConfiguration: {
      awsvpcConfiguration: {
        subnets: awsConfig.subnets,
        securityGroups: awsConfig.securityGroups,
        assignPublicIp: "ENABLED",
      },
    },
    overrides: {
      containerOverrides: [
        {
          name: awsConfig.containerName,
          environment: [
            { name: "GIT_REPO_URL", value: gitUrl },
            { name: "GIT_REPOSITORY__URL", value: gitUrl },
            { name: "AWS_REGION", value: env.AWS_REGION },
            { name: "AWS_ACCESS_KEY_ID", value: env.AWS_ACCESS_KEY_ID },
            { name: "AWS_SECRET_ACCESS_KEY", value: env.AWS_SECRET_ACCESS_KEY },
            { name: "PROJECT_ID", value: projectSlug },
            { name: "DEPLOYMENT_ID", value: deploymentId },
            { name: "DEPLOYEMENT_ID", value: deploymentId },
            { name: "HARBOR_API_URL", value: env.API_BASE_URL },
            { name: "HARBOR_BUILD_CALLBACK_SECRET", value: env.BUILD_CALLBACK_SECRET },
            { name: "S3_BUCKET_NAME", value: env.S3_BUCKET_NAME },
            { name: "S3_OUTPUT_PREFIX", value: env.S3_OUTPUT_PREFIX },
          ],
        },
      ],
    },
  });

  return ecsClient.send(command);
}
