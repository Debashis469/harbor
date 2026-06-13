import { env } from "../config/env.js";

export function isClickHouseConfigured() {
  return Boolean(env.CLICKHOUSE_URL && env.CLICKHOUSE_USERNAME && env.CLICKHOUSE_PASSWORD);
}

export async function getProjectTrafficSummary(siteName) {
  if (!isClickHouseConfigured()) {
    return fallbackAnalytics();
  }

  const table = env.CLICKHOUSE_EVENTS_TABLE;
  const query = `
    SELECT
      uniqExact(visitor_id) AS uniqueVisitors,
      count() AS requests,
      countIf(status >= 500) AS errors
    FROM ${table}
    WHERE site_name = {siteName:String}
      AND timestamp >= now() - INTERVAL 24 HOUR
  `;

  const data = await clickhouseQuery(query, { siteName });
  const row = data?.[0] || {};

  return {
    configured: true,
    uniqueVisitors: Number(row.uniqueVisitors || 0),
    requests: Number(row.requests || 0),
    errors: Number(row.errors || 0),
    window: "24h",
  };
}

export async function getProjectTrafficSeries(siteName) {
  if (!isClickHouseConfigured()) {
    return [];
  }

  const table = env.CLICKHOUSE_EVENTS_TABLE;
  const query = `
    SELECT
      toStartOfInterval(timestamp, INTERVAL 1 HOUR) AS bucket,
      count() AS requests
    FROM ${table}
    WHERE site_name = {siteName:String}
      AND timestamp >= now() - INTERVAL 24 HOUR
    GROUP BY bucket
    ORDER BY bucket ASC
  `;

  const data = await clickhouseQuery(query, { siteName });

  return data.map((row) => ({
    bucket: row.bucket,
    requests: Number(row.requests || 0),
  }));
}

async function clickhouseQuery(query, params) {
  const url = new URL("/", env.CLICKHOUSE_URL);
  url.searchParams.set("database", env.CLICKHOUSE_DATABASE);
  url.searchParams.set("default_format", "JSON");

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(`param_${key}`, value);
  });

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${env.CLICKHOUSE_USERNAME}:${env.CLICKHOUSE_PASSWORD}`).toString("base64")}`,
      "Content-Type": "text/plain",
    },
    body: query,
  });

  if (!response.ok) {
    throw new Error(`ClickHouse query failed with status ${response.status}.`);
  }

  const payload = await response.json();
  return payload.data || [];
}


export async function deleteProjectAnalytics(siteName) {
  if (!isClickHouseConfigured()) {
    return {
      skipped: true,
      reason: "ClickHouse is not configured.",
    };
  }

  const table = env.CLICKHOUSE_EVENTS_TABLE;

  const query = `
    ALTER TABLE ${table}
    DELETE WHERE site_name = {siteName:String}
  `;

  await clickhouseQuery(query, { siteName });

  return {
    deleted: true,
    siteName,
  };
}

function fallbackAnalytics() {
  return {
    configured: false,
    uniqueVisitors: 0,
    requests: 0,
    errors: 0,
    window: "24h",
  };
}
