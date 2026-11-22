const express = require("express");
const router = express.Router();
const InstanceController = require("../controllers/InstanceController");
const { AuthMiddleWare, requirePermission } = require("../middlewares/AuthMiddleWare");

router.get("/flavors/:account_id", AuthMiddleWare, InstanceController.listFlavors);
router.get("/images/:account_id", AuthMiddleWare, InstanceController.listImages);

router.get(
  "/list/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("instance", "read"),
  InstanceController.listInstance,
);
router.post(
  "/create/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("instance", "create"),
  InstanceController.createInstance,
);
router.get(
  "/get/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "read"),
  InstanceController.getInstance,
);
router.delete(
  "/delete/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "delete"),
  InstanceController.deleteInstance,
);

module.exports = router;
