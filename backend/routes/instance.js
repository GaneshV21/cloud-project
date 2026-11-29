const express = require("express");
const router = express.Router();
const InstanceController = require("../controllers/InstanceController");
const InstanceActionController = require("../controllers/InstanceActionController");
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

// Instance actions: changing an instance needs "instance:update"
router.put(
  "/resize/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "update"),
  InstanceActionController.resizeInstance,
);
router.put(
  "/reboot/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "update"),
  InstanceActionController.rebootInstance,
);
router.put(
  "/shutoff/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "update"),
  InstanceActionController.shutoffInstance,
);
router.put(
  "/start/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "update"),
  InstanceActionController.startInstance,
);
router.put(
  "/security-groups/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "update"),
  InstanceActionController.updateSecurityGroups,
);
// Viewing the console only needs read access
router.get(
  "/console/:account_id/:project_id/:instance_id",
  AuthMiddleWare,
  requirePermission("instance", "read"),
  InstanceActionController.getConsole,
);

module.exports = router;
