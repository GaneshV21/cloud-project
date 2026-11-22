const express = require("express");
const router = express.Router();
const ProjectController = require("../controllers/ProjectController");
const { AuthMiddleWare, SuperUserOnly } = require("../middlewares/AuthMiddleWare");

router.get("/list/:account_id", AuthMiddleWare, ProjectController.listProject);
router.post(
  "/create/:account_id",
  AuthMiddleWare,
  SuperUserOnly,
  ProjectController.createProject,
);
router.get(
  "/summary/:account_id/:project_id",
  AuthMiddleWare,
  ProjectController.projectSummary,
);
router.put(
  "/select/:account_id/:project_id",
  AuthMiddleWare,
  ProjectController.selectProject,
);
router.get(
  "/get/:account_id/:project_id",
  AuthMiddleWare,
  ProjectController.getProject,
);
router.put(
  "/update/:account_id/:project_id",
  AuthMiddleWare,
  SuperUserOnly,
  ProjectController.updateProject,
);
router.delete(
  "/delete/:account_id/:project_id",
  AuthMiddleWare,
  SuperUserOnly,
  ProjectController.deleteProject,
);
router.put(
  "/manage-user/:account_id/:subuser_id",
  AuthMiddleWare,
  SuperUserOnly,
  ProjectController.manageUser,
);

module.exports = router;
