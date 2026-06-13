import { env } from "../config/env.js";

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(env.COOKIE_DOMAIN && { domain: env.COOKIE_DOMAIN }),
  };
}

export function clearSessionCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 0,
  };
}

export function oauthStateCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 10 * 60 * 1000,
  };
}
