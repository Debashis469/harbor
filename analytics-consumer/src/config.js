import "dotenv/config";

function splitCsv(value = "") {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function required(value, name) {
  if (!value) {
    throw new Error(`${name} is missing.`);
  }
  return value;
}

export const config = {
  env: process.env.NODE_ENV || "development",

  kafka: {
    brokers: splitCsv(required(process.env.KAFKA_BROKERS, "KAFKA_BROKERS")),
    clientId: process.env.KAFKA_CLIENT_ID || "harbor-analytics-consumer",
    groupId: process.env.KAFKA_GROUP_ID || "harbor-analytics-consumer",
    username: required(process.env.KAFKA_USERNAME, "KAFKA_USERNAME"),
    password: required(process.env.KAFKA_PASSWORD, "KAFKA_PASSWORD"),
    caCertPath: process.env.KAFKA_CA_CERT_PATH || "",
    topic: process.env.KAFKA_TOPIC || "harbor-page-events",
  },

  clickhouse: {
    url: required(process.env.CLICKHOUSE_URL, "CLICKHOUSE_URL"),
    username: required(process.env.CLICKHOUSE_USERNAME, "CLICKHOUSE_USERNAME"),
    password: required(process.env.CLICKHOUSE_PASSWORD, "CLICKHOUSE_PASSWORD"),
    database: process.env.CLICKHOUSE_DATABASE || "harbor",
    table: process.env.CLICKHOUSE_TABLE || "harbor_page_events",
  },
};

export function splitCsvPublic(value = "") {
  return splitCsv(value);
}