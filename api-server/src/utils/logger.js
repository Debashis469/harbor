export const logger = {
  info(message, meta) {
    console.log(`[Harbor] ${message}`, meta || "");
  },
  warn(message, meta) {
    console.warn(`[Harbor] ${message}`, meta || "");
  },
  error(message, meta) {
    console.error(`[Harbor] ${message}`, meta || "");
  },
};