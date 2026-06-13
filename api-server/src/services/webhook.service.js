import crypto from "crypto";

export function verifyGithubSignature(rawBody, secret, signature) {
  if (!rawBody || !secret || !signature) {
    return false;
  }

  const digest = `sha256=${crypto.createHmac("sha256", secret).update(rawBody).digest("hex")}`;
  const expected = Buffer.from(digest);
  const actual = Buffer.from(signature);

  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}
