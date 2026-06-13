import { config } from "./config.js";

function normalizeEvent(raw) {
  const event = JSON.parse(raw);

  return {
    site_name: String(event.site_name || ""),
    path: String(event.path || "/"),
    method: String(event.method || "GET"),
    status: Number(event.status || 0),
    visitor_id: String(event.visitor_id || ""),
    user_agent: String(event.user_agent || ""),
    ip: String(event.ip || ""),
    duration_ms: Number(event.duration_ms || 0),
    timestamp: event.timestamp ? new Date(event.timestamp).toISOString() : new Date().toISOString(),
  };
}

export async function startConsumer({ consumer, clickhouse, logger }) {
  await consumer.connect();
  logger.info("Connected to Kafka.");

  await consumer.subscribe({
    topic: config.kafka.topic,
    fromBeginning: false,
  });
  logger.info(`Subscribed to topic ${config.kafka.topic}.`);

  await consumer.run({
    eachMessage: async ({ message }) => {
      const raw = message.value?.toString("utf-8");

      if (!raw) {
        logger.warn("Skipping empty Kafka message.");
        return;
      }

      const row = normalizeEvent(raw);

      await clickhouse.insert({
        table: config.clickhouse.table,
        values: [row],
        format: "JSONEachRow",
      });
    },
  });
}