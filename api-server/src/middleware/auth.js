import { env } from "../config/env.js";
import { verifySessionToken } from "../services/jwt.service.js";

export function requireAuth(req, res, next) {
  const token = req.cookies?.[env.COOKIE_NAME];

  if (!token) {
    return res.status(401).json({ message: "Unauthorized: Missing authentication token" });
  }

  try {
    const decoded = verifySessionToken(token);
    req.user = { id: decoded.userId };
    return next();
  } catch (err) {
    return res.status(401).json({ message: "Unauthorized: Invalid or expired token" });
  }
}
