import "dotenv/config";
import { exec } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import mime from "mime-types";
import { Kafka } from "kafkajs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ID = process.env.PROJECT_ID;
const DEPLOYMENT_ID = process.env.DEPLOYMENT_ID || process.env.DEPLOYEMENT_ID;
const HARBOR_API_URL = process.env.HARBOR_API_URL;
const CALLBACK_SECRET = process.env.HARBOR_BUILD_CALLBACK_SECRET;
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;
const S3_OUTPUT_PREFIX = process.env.S3_OUTPUT_PREFIX || "__outputs";

let logSequence = 0;

const s3Client = new S3Client({
  region: process.env.AWS_REGION || "ap-south-1",
  credentials:
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        }
      : undefined,
});

const kafka = createKafkaClient();
const producer = kafka?.producer();

async function publishLog(message, level = "INFO") {
  const payload = {
    projectId: PROJECT_ID,
    deploymentId: DEPLOYMENT_ID,
    sequence: ++logSequence,
    level,
    message,
    timestamp: new Date().toISOString(),
  };

  await Promise.allSettled([publishKafkaLog(payload), publishApiLog(payload)]);
}

async function publishKafkaLog(payload) {
  if (!producer) return;

  await producer.send({
    topic: process.env.KAFKA_LOG_TOPIC || "container-logs",
    messages: [
      {
        key: payload.deploymentId || payload.projectId || "build-log",
        value: JSON.stringify(payload),
      },
    ],
  });
}

async function publishApiLog(payload) {
  if (!HARBOR_API_URL || !DEPLOYMENT_ID || !CALLBACK_SECRET) return;

  await fetch(`${HARBOR_API_URL}/api/deployments/${DEPLOYMENT_ID}/logs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-harbor-build-secret": CALLBACK_SECRET,
    },
    body: JSON.stringify({
      sequence: payload.sequence,
      level: payload.level,
      message: payload.message,
    }),
  }).catch(() => null);
}

async function publishStatus(status, errorMessage) {
  if (!HARBOR_API_URL || !DEPLOYMENT_ID || !CALLBACK_SECRET) return;

  await fetch(`${HARBOR_API_URL}/api/deployments/${DEPLOYMENT_ID}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-harbor-build-secret": CALLBACK_SECRET,
    },
    body: JSON.stringify({
      status,
      ...(errorMessage && { errorMessage }),
    }),
  }).catch(() => null);
}

console.log("PROJECT_ID =", PROJECT_ID);
console.log("DEPLOYMENT_ID =", DEPLOYMENT_ID);
console.log("S3_BUCKET_NAME =", S3_BUCKET_NAME);
console.log("AWS_REGION =", process.env.AWS_REGION);

async function init() {
  if (!PROJECT_ID) throw new Error("PROJECT_ID is missing.");
  if (!DEPLOYMENT_ID) throw new Error("DEPLOYMENT_ID is missing.");
  if (!S3_BUCKET_NAME) throw new Error("S3_BUCKET_NAME is missing.");

  if (producer) await producer.connect();

  await publishLog("Build started.");

  const outDirPath = path.join(__dirname, "output");
  const child = exec(`cd ${outDirPath} && npm install && npm run build`);

  child.stdout.on("data", (data) => {
    const message = data.toString();
    console.log(message);
    publishLog(message).catch(() => null);
  });

  child.stderr.on("data", (data) => {
    const message = data.toString();
    console.error(message);
    publishLog(message, "ERROR").catch(() => null);
  });

  child.on("close", async (code) => {
    try {
      if (code !== 0) {
        throw new Error(`Build command exited with code ${code}.`);
      }

      await uploadDist();
      await publishLog("Deployment completed.");
      await publishStatus("SUCCESS");
      await shutdown(0);
    } catch (error) {
      await publishLog(error.message, "ERROR");
      await publishStatus("FAILED", error.message);
      await shutdown(1);
    }
  });
}

async function uploadDist() {
  const distFolderPath = path.join(__dirname, "output", "dist");

  if (!fs.existsSync(distFolderPath)) {
    throw new Error("Build output folder dist/ was not found.");
  }

  const files = fs.readdirSync(distFolderPath, { recursive: true });
  await publishLog("Uploading build output to S3.");

  for (const file of files) {
    const filePath = path.join(distFolderPath, file);
    if (fs.lstatSync(filePath).isDirectory()) continue;

    await publishLog(`Uploading ${file}.`);

    await s3Client.send(
      new PutObjectCommand({
        Bucket: S3_BUCKET_NAME,
        Key: `${S3_OUTPUT_PREFIX}/${PROJECT_ID}/${file}`.replaceAll("\\", "/"),
        Body: fs.createReadStream(filePath),
        ContentType: mime.lookup(filePath) || "application/octet-stream",
      }),
    );
  }
}

async function shutdown(code) {
  if (producer) await producer.disconnect().catch(() => null);
  process.exit(code);
}

function createKafkaClient() {
  const brokers = splitCsv(process.env.KAFKA_BROKERS || process.env.KAFKA_BROKERS);
  const username = process.env.KAFKA_USERNAME || process.env.KAFKA_USERNAME;
  const password = process.env.KAFKA_PASSWORD || process.env.KAFKA_PASSWORD;
  const caPath = process.env.KAFKA_CA_CERT_PATH || process.env.KAFKA_CA_CERT_PATH;

  if (!brokers.length || !username || !password) return null;

  return new Kafka({
    clientId: `harbor-build-${DEPLOYMENT_ID || Date.now()}`,
    brokers,
    ssl: caPath
      ? {
          ca: [fs.readFileSync(path.resolve(caPath), "utf-8")],
        }
      : true,
    sasl: {
      username,
      password,
      mechanism: "plain",
    },
  });
}

function splitCsv(value = "") {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

init().catch(async (error) => {
  console.error(error);
  await publishLog(error.message, "ERROR").catch(() => null);
  await publishStatus("FAILED", error.message);
  await shutdown(1);
});
