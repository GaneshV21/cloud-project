const express = require("express");
const router = express.Router();
const VolumeController = require("../controllers/VolumeController");
const { AuthMiddleWare } = require("../middlewares/AuthMiddleWare");

// Volume types (not tied to a project)
router.get("/types/:user_id", AuthMiddleWare, VolumeController.listVolumeTypes);
router.get(
  "/list/:user_id/:project_id",
  AuthMiddleWare,
  VolumeController.listVolume,
);
router.post(
  "/create/:user_id/:project_id",
  AuthMiddleWare,
  VolumeController.createVolume,
);
router.get(
  "/get/:user_id/:project_id/:volume_id",
  AuthMiddleWare,
  VolumeController.getVolume,
);
router.put(
  "/update/:user_id/:project_id/:volume_id",
  AuthMiddleWare,
  VolumeController.updateVolume,
);
router.put(
  "/extend/:user_id/:project_id/:volume_id",
  AuthMiddleWare,
  VolumeController.extendVolume,
);
router.put(
  "/attach/:user_id/:project_id/:volume_id",
  AuthMiddleWare,
  VolumeController.attachVolume,
);
router.put(
  "/detach/:user_id/:project_id/:volume_id",
  AuthMiddleWare,
  VolumeController.detachVolume,
);
router.delete(
  "/delete/:user_id/:project_id/:volume_id",
  AuthMiddleWare,
  VolumeController.deleteVolume,
);

module.exports = router;
