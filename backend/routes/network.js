const express = require("express");
const router = express.Router();
const NetworkController = require("../controllers/NetworkController");
const { AuthMiddleWare } = require("../middlewares/AuthMiddleWare");

// Availability zones (not tied to a project)
router.get("/zones/:user_id", AuthMiddleWare, NetworkController.listZones);
router.get(
  "/list/:user_id/:project_id",
  AuthMiddleWare,
  NetworkController.listNetwork,
);
router.post(
  "/create/:user_id/:project_id",
  AuthMiddleWare,
  NetworkController.createNetwork,
);
router.get(
  "/get/:user_id/:project_id/:network_id",
  AuthMiddleWare,
  NetworkController.getNetwork,
);
router.delete(
  "/delete/:user_id/:project_id/:network_id",
  AuthMiddleWare,
  NetworkController.deleteNetwork,
);

module.exports = router;
