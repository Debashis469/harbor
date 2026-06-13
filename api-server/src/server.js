import "dotenv/config";
import app from "./app.js";
import { prisma } from "./config/db.js";
import { env } from "./config/env.js";

const PORT = env.PORT;

let server;

async function start() {
  try {
    await prisma.$connect();

    console.log("PostgreSQL connected successfully.");

    server = app.listen(PORT, () => {
      console.log(`Harbor API is running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to connect to PostgreSQL.");
    console.error(error);

    process.exit(1);
  }
}

start();

async function shutdown(signal) {
  console.log(`${signal} received. Closing Harbor API.`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
