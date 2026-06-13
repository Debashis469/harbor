import { prisma } from "../../config/db.js";

export function findUserById(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      githubId: true,
      username: true,
      avatar: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export function findUserWithToken(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
  });
}

export function upsertGithubUser(profile, accessToken) {
  return prisma.user.upsert({
    where: { githubId: String(profile.id) },
    update: {
      username: profile.login,
      avatar: profile.avatar_url,
      accessToken,
    },
    create: {
      githubId: String(profile.id),
      username: profile.login,
      avatar: profile.avatar_url,
      accessToken,
    },
  });
}

export function upsertDevUser(email) {
  const username = email.split("@")[0];

  return prisma.user.upsert({
    where: { githubId: `dev:${email.toLowerCase()}` },
    update: {
      username,
      accessToken: "dev-token",
    },
    create: {
      githubId: `dev:${email.toLowerCase()}`,
      username,
      avatar: null,
      accessToken: "dev-token",
    },
  });
}
