import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  checkAvailability,
  createProject,
  deleteProject,
  getProjectAnalytics,
  getProject,
  listProjects,
} from "./project.service.js";

export const create = asyncHandler(async (req, res) => {
  const project = await createProject(req.user.id, req.validated.body);
  return res.status(201).json({
    message: "Project created successfully.",
    data: { project },
  });
});

export const list = asyncHandler(async (req, res) => {
  const projects = await listProjects(req.user.id);
  return res.json({ data: { projects } });
});

export const availability = asyncHandler(async (req, res) => {
  const result = await checkAvailability(req.user.id, req.query);
  return res.json({ data: result });
});

export const getOne = asyncHandler(async (req, res) => {
  const project = await getProject(req.user.id, req.params.projectId);
  return res.json({ data: { project } });
});

export const analytics = asyncHandler(async (req, res) => {
  const result = await getProjectAnalytics(req.user.id, req.params.projectId);
  return res.json({ data: result });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await deleteProject(req.user.id, req.params.projectId);
  return res.json({
    message: "Project deleted successfully.",
    data: result,
  });
});
