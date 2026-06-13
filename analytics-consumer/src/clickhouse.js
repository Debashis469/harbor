import { createClient } from "@clickhouse/client";
import { config } from "./config.js";

export function createClickHouseClient() {
  return createClient({
    url: config.clickhouse.url,
    username: config.clickhouse.username,
    password: config.clickhouse.password,
    database: config.clickhouse.database,
  });
}