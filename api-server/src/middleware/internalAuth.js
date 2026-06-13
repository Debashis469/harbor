import crypto from "crypto";
import { env } from "../config/env.js";

export function requireBuildCallback(req, res, next) {
  const provided = req.headers["x-harbor-build-secret"];

  if (!provided || !safeEqual(String(provided), env.BUILD_CALLBACK_SECRET)) {
    return res.status(401).json({ message: "Invalid build callback credentials." });
  }

  return next();
}

function safeEqual(value, expected) {
  const actualBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);

  return (
    actualBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(actualBuffer, expectedBuffer)
  );
}