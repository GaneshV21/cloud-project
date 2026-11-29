const express = require("express");
const router = express.Router();
const NetworkController = require("../controllers/NetworkController");
const { AuthMiddleWare, requirePermission } = require("../middlewares/AuthMiddleWare");
const { blockIfSuspended } = require("../middlewares/BillingGuard");

// Availability zones (not tied to a project)
router.get("/zones/:account_id", AuthMiddleWare, NetworkController.listZones);
// Price of a network (not tied to a project)
router.get("/amount/:account_id", AuthMiddleWare, NetworkController.getNetworkAmount);
router.get(
  "/list/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("network", "read"),
  NetworkController.listNetwork,
);
router.post(
  "/create/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("network", "create"),
  blockIfSuspended,
  NetworkController.createNetwork,
);
router.get(
  "/get/:account_id/:project_id/:network_id",
  AuthMiddleWare,
  requirePermission("network", "read"),
  NetworkController.getNetwork,
);
router.delete(
  "/delete/:account_id/:project_id/:network_id",
  AuthMiddleWare,
  requirePermission("network", "delete"),
  NetworkController.deleteNetwork,
);

module.exports = router;
