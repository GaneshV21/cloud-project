const express = require("express");
const router = express.Router();
const VolumeController = require("../controllers/VolumeController");
const { AuthMiddleWare, requirePermission } = require("../middlewares/AuthMiddleWare");
const { blockIfSuspended } = require("../middlewares/BillingGuard");

// Volume types (not tied to a project)
router.get("/types/:account_id", AuthMiddleWare, VolumeController.listVolumeTypes);
router.get(
  "/list/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("volume", "read"),
  VolumeController.listVolume,
);
router.post(
  "/create/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("volume", "create"),
  blockIfSuspended,
  VolumeController.createVolume,
);
router.get(
  "/get/:account_id/:project_id/:volume_id",
  AuthMiddleWare,
  requirePermission("volume", "read"),
  VolumeController.getVolume,
);
router.put(
  "/update/:account_id/:project_id/:volume_id",
  AuthMiddleWare,
  requirePermission("volume", "update"),
  VolumeController.updateVolume,
);
router.put(
  "/extend/:account_id/:project_id/:volume_id",
  AuthMiddleWare,
  requirePermission("volume", "update"),
  blockIfSuspended,
  VolumeController.extendVolume,
);
router.put(
  "/attach/:account_id/:project_id/:volume_id",
  AuthMiddleWare,
  requirePermission("volume", "update"),
  VolumeController.attachVolume,
);
router.put(
  "/detach/:account_id/:project_id/:volume_id",
  AuthMiddleWare,
  requirePermission("volume", "update"),
  VolumeController.detachVolume,
);
router.delete(
  "/delete/:account_id/:project_id/:volume_id",
  AuthMiddleWare,
  requirePermission("volume", "delete"),
  VolumeController.deleteVolume,
);

module.exports = router;
