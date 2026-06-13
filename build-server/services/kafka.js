import fs from "fs";
import path from "path";
import { Kafka } from "kafkajs";
import { env, splitCsv } from "../config/env.js";

export function createKafkaProducer() {
  const brokers = splitCsv(env.KAFKA_BROKERS);
  const username = env.KAFKA_USERNAME;
  const password = env.KAFKA_PASSWORD;
  const caPath = env.KAFKA_CA_CERT_PATH;

  if (!brokers.length || !username || !password) {
    return null;
  }

  const kafka = new Kafka({
    clientId: `harbor-build-${env.DEPLOYMENT_ID || Date.now()}`,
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

  return kafka.producer();
}