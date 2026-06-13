export function createPublishStatus({
  apiBaseUrl,
  deploymentId,
  callbackSecret,
}) {
  return async function publishStatus(status, errorMessage) {
    if (!apiBaseUrl || !deploymentId || !callbackSecret) return;

    await fetch(`${apiBaseUrl}/api/deployments/${deploymentId}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-harbor-build-secret": callbackSecret,
      },
      body: JSON.stringify({
        status,
        ...(errorMessage && { errorMessage }),
      }),
    }).catch(() => null);
  };
}