import { Prisma } from "@prisma/client";
import { prisma } from "../../config/db.js";

export async function createProjectWithinLimit(userId, maxProjects, data) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const currentCount = await tx.project.count({ where: { userId } });

          if (currentCount >= maxProjects) {
            const error = new Error("PROJECT_LIMIT_REACHED");
            error.code = "PROJECT_LIMIT_REACHED";
            throw error;
          }

          return tx.project.create({ data });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if (error.code === "P2034" && attempt < 2) continue;
      throw error;
    }
  }

  throw new Error("Could not create project after retrying the transaction.");
}

export function updateProjectWebhookId(projectId, githubWebhookId) {
  return prisma.project.update({
    where: { id: projectId },
    data: { githubWebhookId },
  });
}

export function findProjectNameForUser(userId, projectName) {
  return prisma.project.findFirst({
    where: {
      userId,
      projectName,
    },
    select: { id: true },
  });
}

export function findProjectBySiteNameForAvailability(siteName) {
  return prisma.project.findUnique({
    where: { siteName },
    select: { id: true },
  });
}

export function listProjectsForUser(userId) {
  return prisma.project.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      deployments: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
}

export function findProjectForUser(projectId, userId) {
  return prisma.project.findFirst({
    where: { id: projectId, userId },
    include: {
      deployments: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });
}

export function findProjectBySiteName(siteName) {
  return prisma.project.findUnique({
    where: { siteName },
  });
}

export async function deleteProjectRecord(projectId, userId) {
  const project = await prisma.project.findFirstOrThrow({
    where: { id: projectId, userId },
  });

  await prisma.project.delete({
    where: { id: project.id },
  });

  return project;
}
