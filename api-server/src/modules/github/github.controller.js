import { asyncHandler } from "../../utils/asyncHandler.js";
import { fetchGithubRepos } from "../../services/github.service.js";
import { decryptGithubToken } from "../../services/tokenEncryption.service.js";
import { findUserWithToken } from "../auth/auth.repository.js";
import { httpError } from "../../utils/errors.js";

export const listRepos = asyncHandler(async (req, res) => {
  const user = await findUserWithToken(req.user.id);

  if (!user) {
    throw httpError(401, "Authenticated user no longer exists.");
  }

  const repos = await fetchGithubRepos(decryptGithubToken(user.accessToken));
  return res.json({ data: { repos } });
});
