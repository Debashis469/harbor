import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { awsConfig, s3Client } from "../config/aws.js";

export async function purgeSiteAssets(siteName) {
  if (!awsConfig.bucketName) {
    return { skipped: true, reason: "S3 bucket is not configured." };
  }

  let continuationToken;
  let deleted = 0;

  do {
    const listed = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: awsConfig.bucketName,
        Prefix: `${awsConfig.outputPrefix}/${siteName}/`,
        ContinuationToken: continuationToken,
      }),
    );

    const objects = (listed.Contents || []).map((item) => ({ Key: item.Key }));

    if (objects.length) {
      await s3Client.send(
        new DeleteObjectsCommand({
          Bucket: awsConfig.bucketName,
          Delete: { Objects: objects },
        }),
      );
      deleted += objects.length;
    }

    continuationToken = listed.NextContinuationToken;
  } while (continuationToken);

  return { deleted };
}
