import fs from "fs";
import path from "path";
import { Kafka, logLevel } from "kafkajs";

export function createKafkaProducer() {
  const brokers = splitCsv(process.env.KAFKA_BROKERS);
  const username = process.env.KAFKA_USERNAME;
  const password = process.env.KAFKA_PASSWORD;
  const caPath = process.env.KAFKA_CA_CERT_PATH;

  if (!brokers.length || !username || !password) {
    return null;
  }

  const kafka = new Kafka({
    clientId: process.env.KAFKA_CLIENT_ID || "harbor-reverse-proxy",
    brokers,
    logLevel: logLevel.ERROR,

    ssl: caPath
      ? {
          ca: [fs.readFileSync(path.resolve(caPath), "utf8")],
        }
      : true,

    sasl: {
      mechanism: "plain",
      username,
      password,
    },
  });

  return kafka.producer();
}

function splitCsv(value = "") {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}