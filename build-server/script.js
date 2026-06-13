import { fileURLToPath } from "url";
import path from "path";
import { env } from "./config/env.js";
import { s3Client } from "./config/aws.js";
import { createKafkaProducer } from "./services/kafka.js";
import { createPublishLog } from "./services/logger.js";
import { createPublishStatus } from "./services/status.js";
import { buildProject } from "./services/build.js";
import { uploadDirectoryToS3 } from "./services/uploader.js";
import { shouldUploadStaticFile } from "./utils/framework.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const deploymentId = env.DEPLOYMENT_ID || env.DEPLOYEMENT_ID;
const producer = createKafkaProducer();

const publishLog = createPublishLog({
  producer,
  projectId: env.PROJECT_ID,
  deploymentId,
  apiBaseUrl: env.HARBOR_API_URL,
  callbackSecret: env.HARBOR_BUILD_CALLBACK_SECRET,
  logTopic: env.KAFKA_LOG_TOPIC,
});

const publishStatus = createPublishStatus({
  apiBaseUrl : env.HARBOR_API_URL ,
  deploymentId ,
  callbackSecret: env.HARBOR_BUILD_CALLBACK_SECRET,
});

async function main() {
  if (!env.PROJECT_ID) throw new Error("PROJECT_ID is missing.");
  if (!deploymentId) throw new Error("DEPLOYMENT_ID is missing.");
  if (!env.S3_BUCKET_NAME) throw new Error("S3_BUCKET_NAME is missing.");

  if (producer) {
    await producer.connect();
  }

  await publishLog("Build started.");

  const projectRoot = path.join(__dirname, "output");
  const { buildPlan, outputDir } = await buildProject(projectRoot, publishLog);

  await publishLog("Uploading build output to S3.");

  const uploadedCount = await uploadDirectoryToS3({
    localDir: outputDir,
    bucketName: env.S3_BUCKET_NAME,
    keyPrefix: `${env.S3_OUTPUT_PREFIX}/${env.PROJECT_ID}`,
    s3Client,
    fileFilter:
      buildPlan.mode === "static" ? shouldUploadStaticFile : () => true,
  });

  await publishLog(`Deployment completed. Uploaded ${uploadedCount} file(s).`);
  await publishStatus("SUCCESS");
  await shutdown(0);
}

async function shutdown(code) {
  if (producer) {
    await producer.disconnect().catch(() => null);
  }

  process.exit(code);
}

main().catch(async (error) => {
  await publishLog(error.message, "ERROR").catch(() => null);
  await publishStatus("FAILED", error.message).catch(() => null);
  await shutdown(1);
});