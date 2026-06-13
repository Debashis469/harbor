import "dotenv/config";
import express from "express";
import httpProxy from "http-proxy";
import crypto from "crypto";

import { createKafkaProducer } from "./kafka.js";

const app = express();

const PORT = process.env.PORT || 8000;

const BASE_URL =
  process.env.S3_OUTPUT_BASE_URL ||
  "https://deploy-pipeline-app.s3.ap-south-1.amazonaws.com/__outputs";

const proxy = httpProxy.createProxy();

const producer = createKafkaProducer();

start();

async function start() {
  try {
    if (producer) {
      await producer.connect();
      console.log("Kafka Connected");
    }

    app.listen(PORT, () => {
      console.log(`Harbor reverse proxy running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Startup failed:", error.message);
    process.exit(1);
  }
}

app.use((req, res) => {
  const siteName = req.hostname.split(".")[0];

  const targetBase = `${BASE_URL}/${siteName}`;

  const visitorId = getOrCreateVisitorId(req, res);

  const startedAt = Date.now();

  if (req.url === "/") {
    req.url = "/index.html";
  }

  res.on("finish", () => {
    publishAnalyticsEvent({
      siteName,
      path: req.url,
      method: req.method,
      status: res.statusCode,
      visitorId,
      userAgent: req.headers["user-agent"] || "",
      ip:
        req.headers["x-forwarded-for"] ||
        req.socket.remoteAddress ||
        "",
      durationMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    }).catch(() => null);
  });

  proxy.web(
    req,
    res,
    {
      target: targetBase,
      changeOrigin: true,
    },
    (error) => {
      console.error("Proxy Error:", error.message);
      res.status(500).send("Internal Server Error");
    },
  );
});

async function publishAnalyticsEvent(event) {
  if (!producer) return;

  await producer.send({
    topic:
      process.env.KAFKA_ANALYTICS_TOPIC ||
      "harbor-page-events",

    messages: [
      {
        key: event.siteName,

        value: JSON.stringify({
          site_name: event.siteName,
          path: event.path,
          method: event.method,
          status: event.status,
          visitor_id: event.visitorId,
          user_agent: event.userAgent,
          ip: String(event.ip).split(",")[0].trim(),
          duration_ms: event.durationMs,
          timestamp: event.timestamp,
        }),
      },
    ],
  });
}

function getOrCreateVisitorId(req, res) {
  const cookies = parseCookies(req.headers.cookie || "");

  if (cookies.harbor_vid) {
    return cookies.harbor_vid;
  }

  const visitorId = crypto.randomUUID();

  res.setHeader(
    "Set-Cookie",
    `harbor_vid=${visitorId}; Path=/; SameSite=Lax; Max-Age=31536000`,
  );

  return visitorId;
}

function parseCookies(cookieHeader) {
  return cookieHeader.split(";").reduce((acc, part) => {
    const [key, ...rest] = part.trim().split("=");

    if (key) {
      acc[key] = decodeURIComponent(rest.join("="));
    }

    return acc;
  }, {});
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down.`);

  if (producer) {
    await producer.disconnect().catch(() => null);
  }

  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));