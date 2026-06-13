import fs from "fs";
import path from "path";
import mime from "mime-types";
import { PutObjectCommand } from "@aws-sdk/client-s3";

function walkFiles(rootDir) {
  const files = [];

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        files.push(fullPath);
      }
    }
  }

  walk(rootDir);
  return files;
}

export async function uploadDirectoryToS3({
  localDir,
  bucketName,
  keyPrefix,
  s3Client,
  fileFilter = () => true,
}) {
  const files = walkFiles(localDir);
  let uploadedCount = 0;

  for (const absolutePath of files) {
    const relativePath = path.relative(localDir, absolutePath);

    if (!fileFilter(relativePath)) {
      continue;
    }

    const key = `${keyPrefix}/${relativePath}`.split(path.sep).join("/");

    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: fs.createReadStream(absolutePath),
        ContentType: mime.lookup(absolutePath) || "application/octet-stream",
      })
    );

    uploadedCount += 1;
  }

  return uploadedCount;
}