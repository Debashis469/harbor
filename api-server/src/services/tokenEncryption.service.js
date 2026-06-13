import crypto from "crypto";
import { env } from "../config/env.js";

const ALGORITHM = "aes-256-gcm";
const KEY = Buffer.from(env.GITHUB_TOKEN_ENCRYPTION_KEY, "hex");

export function encryptGithubToken(token) {
  if (token === "dev-token") return token;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return ["v1", iv.toString("hex"), tag.toString("hex"), encrypted.toString("hex")].join(":");
}

export function decryptGithubToken(value) {
  if (value === "dev-token") return value;

  const [version, ivHex, tagHex, encryptedHex] = value.split(":");

  if (version !== "v1" || !ivHex || !tagHex || !encryptedHex) {
    throw new Error("Stored GitHub token has an unsupported format.");
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));

  return Buffer.concat([
    decipher.update(Buffer.from(encryptedHex, "hex")),
    decipher.final(),
  ]).toString("utf8");
}
