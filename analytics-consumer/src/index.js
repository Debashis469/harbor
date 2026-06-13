import { config } from "./config.js";
import { createLogger } from "./logger.js";
import { createKafkaConsumer } from "./kafka.js";
import { createClickHouseClient } from "./clickhouse.js";
import { startConsumer } from "./consumer.js";

const logger = createLogger("analytics-consumer");
const consumer = createKafkaConsumer();
const clickhouse = createClickHouseClient();

let shuttingDown = false;

async function main() {
  logger.info("Starting analytics consumer...");
  logger.info(`Kafka topic: ${config.kafka.topic}`);
  logger.info(`ClickHouse table: ${config.clickhouse.database}.${config.clickhouse.table}`);

  await startConsumer({
    consumer,
    clickhouse,
    logger,
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  logger.info(`${signal} received. Shutting down...`);

  await consumer.disconnect().catch(() => null);
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

main().catch(async (error) => {
  logger.error("Consumer failed to start.", error);
  await consumer.disconnect().catch(() => null);
  process.exit(1);
});