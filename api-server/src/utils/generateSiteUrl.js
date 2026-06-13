import { env } from "../config/env.js";

export function generateSiteUrl(siteName) {
  const baseUrl = new URL(env.PROXY_BASE_URL);
  return `${baseUrl.protocol}//${siteName}.${baseUrl.host}`;
}
