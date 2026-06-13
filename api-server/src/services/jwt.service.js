import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function issueSessionToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
    },
    env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

export function verifySessionToken(token) {
  return jwt.verify(token, env.JWT_SECRET);
}