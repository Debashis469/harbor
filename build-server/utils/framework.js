import fs from "fs";
import path from "path";

const STATIC_IGNORE_FILES = new Set([
  ".gitignore",
  ".gitattributes",
  ".env",
  ".env.local",
  ".env.development",
  ".env.production",
  "package.json",
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "Dockerfile",
  "main.sh",
  "script.js",
  "build-plan.js",
  "uploader.js",
  "logger.js",
  "status.js",
  "kafka.js",
  "README",
  "README.md",
]);

export function detectBuildPlan(projectRoot) {
  const packageJsonPath = path.join(projectRoot, "package.json");

  if (!fs.existsSync(packageJsonPath)) {
    return {
      mode: "static",
      framework: "static-html",
      buildCommand: null,
    };
  }

  let packageJson;
  try {
    packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
  } catch {
    return {
      mode: "static",
      framework: "static-html",
      buildCommand: null,
    };
  }

  const scripts = packageJson.scripts || {};
  const deps = {
    ...(packageJson.dependencies || {}),
    ...(packageJson.devDependencies || {}),
  };

  if (!scripts.build) {
    return {
      mode: "static",
      framework: "static-html",
      buildCommand: null,
    };
  }

  const hasNextConfig =
    fs.existsSync(path.join(projectRoot, "next.config.js")) ||
    fs.existsSync(path.join(projectRoot, "next.config.mjs")) ||
    fs.existsSync(path.join(projectRoot, "next.config.ts"));

  const hasViteConfig =
    fs.existsSync(path.join(projectRoot, "vite.config.js")) ||
    fs.existsSync(path.join(projectRoot, "vite.config.mjs")) ||
    fs.existsSync(path.join(projectRoot, "vite.config.ts"));

  if (deps.next || hasNextConfig) {
    return {
      mode: "build",
      framework: "next-static",
      buildCommand: "npm install && npm run build",
    };
  }

  if (deps["react-scripts"]) {
    return {
      mode: "build",
      framework: "cra",
      buildCommand: "npm install && npm run build",
    };
  }

  if (deps.vite || hasViteConfig) {
    return {
      mode: "build",
      framework: "vite",
      buildCommand: "npm install && npm run build",
    };
  }

  if (deps.vue) {
    return {
      mode: "build",
      framework: "vue-vite",
      buildCommand: "npm install && npm run build",
    };
  }

  return {
    mode: "build",
    framework: "generic",
    buildCommand: "npm install && npm run build",
  };
}

export function resolveDeployableOutputDir(projectRoot, buildPlan) {
  if (buildPlan.mode === "static") {
    return projectRoot;
  }

  const candidates = ["dist", "build", "out"];

  for (const candidate of candidates) {
    const fullPath = path.join(projectRoot, candidate);
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }

  if (buildPlan.framework === "next-static") {
    throw new Error(
      "Next.js detected, but no static export folder was found. Configure the app to export to out/ for S3 hosting."
    );
  }

  throw new Error(
    "Build finished, but no deployable output folder was found. Expected dist/, build/, or out/."
  );
}

export function shouldUploadStaticFile(relativePath) {
  const normalized = relativePath.split(path.sep).join("/");

  if (!normalized) return false;

  const firstPart = normalized.split("/")[0];
  if (firstPart === ".git" || firstPart === ".github" || firstPart === ".vscode" || firstPart === "node_modules") {
    return false;
  }

  const baseName = path.basename(normalized);

  if (STATIC_IGNORE_FILES.has(baseName)) return false;
  if (baseName.startsWith(".env")) return false;
  if (baseName.endsWith(".log")) return false;

  return true;
}