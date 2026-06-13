import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export function notFoundHandler(req, res) {
  return res.status(404).json({
    status: "error",
    statusCode: 404,
    message: `Route ${req.method} ${req.originalUrl} was not found.`,
  });
}

export function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Infrastructure Error";

  logger.error("Execution exception", err.stack || err);

  return res.status(statusCode).json({
    status: "error",
    statusCode,
    message,
    ...(env.NODE_ENV === "development" && { stack: err.stack }),
  });
}
