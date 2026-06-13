export function createLogger(scope = "analytics-consumer") {
  function format(level, message) {
    return `[${new Date().toISOString()}] ${level} [${scope}] ${message}`;
  }

  return {
    info(message) {
      console.log(format("INFO", message));
    },
    warn(message) {
      console.warn(format("WARN", message));
    },
    error(message, error) {
      console.error(format("ERROR", message));
      if (error) {
        console.error(error);
      }
    },
  };
}