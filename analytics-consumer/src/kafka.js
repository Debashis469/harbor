import fs from "fs";
import path from "path";
import { Kafka } from "kafkajs";
import { config } from "./config.js";

export function createKafkaConsumer() {
  const ssl =
    config.kafka.caCertPath
      ? {
          ca: [fs.readFileSync(path.resolve(config.kafka.caCertPath), "utf-8")],
        }
      : true;

  const kafka = new Kafka({
    clientId: config.kafka.clientId,
    brokers: config.kafka.brokers,
    ssl,
    sasl: {
      mechanism: "plain",
      username: config.kafka.username,
      password: config.kafka.password,
    },
  });

  return kafka.consumer({
    groupId: config.kafka.groupId,
  });
}