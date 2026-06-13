import { spawn } from "child_process";
import { detectBuildPlan, resolveDeployableOutputDir } from "../utils/framework.js";

function runCommand(command, cwd, publishLog) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, {
      cwd,
      shell: true,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });

    child.stdout.on("data", (data) => {
      const message = data.toString();
      process.stdout.write(message);
      publishLog(message).catch(() => null);
    });

    child.stderr.on("data", (data) => {
      const message = data.toString();
      process.stderr.write(message);
      publishLog(message, "ERROR").catch(() => null);
    });

    child.on("error", reject);

    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`Build command exited with code ${code}.`));
    });
  });
}

export async function buildProject(projectRoot, publishLog) {
  const buildPlan = detectBuildPlan(projectRoot);

  if (buildPlan.mode === "static") {
    return {
      buildPlan,
      outputDir: projectRoot,
    };
  }

  await publishLog(`Detected ${buildPlan.framework} project.`);
  await publishLog("Building project.");

  await runCommand(buildPlan.buildCommand, projectRoot, publishLog);

  const outputDir = resolveDeployableOutputDir(projectRoot, buildPlan);

  return {
    buildPlan,
    outputDir,
  };
}