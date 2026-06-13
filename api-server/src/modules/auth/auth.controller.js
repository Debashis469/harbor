import { env } from "../../config/env.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  clearSessionCookieOptions,
  oauthStateCookieOptions,
  sessionCookieOptions,
} from "../../utils/cookie.js";
import {
  completeGithubLogin,
  createDevSession,
  createGithubLoginRequest,
  getCurrentUser,
} from "./auth.service.js";

export const redirectToGithub = asyncHandler(async (req, res) => {
  const loginRequest = createGithubLoginRequest();
  res.cookie(env.OAUTH_STATE_COOKIE_NAME, loginRequest.state, oauthStateCookieOptions());
  return res.redirect(loginRequest.url);
});

export const handleGithubCallback = asyncHandler(async (req, res) => {
  const expectedState = req.cookies?.[env.OAUTH_STATE_COOKIE_NAME];
  const { token } = await completeGithubLogin(req.query.code, req.query.state, expectedState);

  res.cookie(env.COOKIE_NAME, token, {
    ...sessionCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  res.clearCookie(env.OAUTH_STATE_COOKIE_NAME, clearSessionCookieOptions());

  return res.redirect(`${env.CLIENT_URL}/dashboard`);
});

export const me = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);
  return res.json({ data: { user } });
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie(env.COOKIE_NAME, clearSessionCookieOptions());
  return res.json({ message: "Logged out successfully." });
});

export const devLogin = asyncHandler(async (req, res) => {
  const { token, user } = await createDevSession(req.validated.body.email);

  res.cookie(env.COOKIE_NAME, token, {
    ...sessionCookieOptions(),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(201).json({ data: { user } });
});
