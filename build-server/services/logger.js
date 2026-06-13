export function createPublishLog( {
  producer,
  projectId,
  deploymentId,
  apiBaseUrl,
  callbackSecret,
  logTopic = "container-logs",
} ) {
  let sequence = 0;

  async function publishKafkaLog(payload) {
    if (!producer) return;

    await producer.send({
      topic: logTopic,
      messages: [
        {
          key: payload.deploymentId || payload.projectId || "build-log",
          value: JSON.stringify(payload),
        },
      ],
    });
  }

  async function publishApiLog(payload) {
    if (!apiBaseUrl || !deploymentId || !callbackSecret) return;

    await fetch(`${apiBaseUrl}/api/deployments/${deploymentId}/logs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-harbor-build-secret": callbackSecret,
      },
      body: JSON.stringify({
        sequence: payload.sequence,
        level: payload.level,
        message: payload.message,
      }),
    }).catch(() => null);
  }

  return async function publishLog(message, level = "INFO") {
    const payload = {
      projectId,
      deploymentId,
      sequence: ++sequence,
      level,
      message,
      timestamp: new Date().toISOString(),
    };

    await Promise.allSettled([publishKafkaLog(payload), publishApiLog(payload)]);
  };
}