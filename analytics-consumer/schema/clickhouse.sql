CREATE DATABASE IF NOT EXISTS harbor;

CREATE TABLE IF NOT EXISTS harbor.harbor_page_events
(
    site_name LowCardinality(String),
    path String,
    method LowCardinality(String),
    status UInt16,
    visitor_id String,
    user_agent String,
    ip String,
    duration_ms UInt32,
    timestamp DateTime64(3, 'UTC'),
    received_at DateTime64(3, 'UTC') DEFAULT now64(3)
)
ENGINE = MergeTree
PARTITION BY toDate(timestamp)
ORDER BY (site_name, timestamp, path, visitor_id);