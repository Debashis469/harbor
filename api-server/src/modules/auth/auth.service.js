import crypto from "crypto";
import { env } from "../../config/env.js";
import { buildGithubOAuthUrl, exchangeGithubCode, fetchGithubViewer } from "../../services/github.service.js";
import { issueSessionToken } from "../../services/jwt.service.js";
import { encryptGithubToken } from "../../services/tokenEncryption.service.js";
import { httpError } from "../../utils/errors.js";
import { findUserById, upsertDevUser, upsertGithubUser } from "./auth.repository.js";

export function createGithubLoginRequest() {
  const state = crypto.randomBytes(24).toString("hex");
  return {
    state,
    url: buildGithubOAuthUrl(state),
  };
}

export async function completeGithubLogin(code, state, expectedState) {
  if (!code) {
    throw httpError(400, "GitHub OAuth callback is missing the code parameter.");
  }

  if (!state || !expectedState || !safeEqual(state, expectedState)) {
    throw httpError(401, "GitHub OAuth state is missing or invalid.");
  }

  const accessToken = await exchangeGithubCode(code);
  const profile = await fetchGithubViewer(accessToken);
  const user = await upsertGithubUser(profile, encryptGithubToken(accessToken));
  const token = issueSessionToken(user);

  return { token, user: publicUser(user) };
}

export async function getCurrentUser(userId) {
  const user = await findUserById(userId);

  if (!user) {
    throw httpError(401, "Authenticated user no longer exists.");
  }

  return publicUser(user);
}

export async function createDevSession(email) {
  if (!env.ALLOW_DEV_AUTH) {
    throw httpError(403, "Developer email login is disabled.");
  }

  const user = await upsertDevUser(email);
  const token = issueSessionToken(user);

  return { token, user: publicUser(user) };
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    avatar: user.avatar,
    createdAt: user.createdAt,
  };
}

function safeEqual(value, expected) {
  const actualBuffer = Buffer.from(value);
  const expectedBuffer = Buffer.from(expected);

  return (
    actualBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(actualBuffer, expectedBuffer)
  );
}
