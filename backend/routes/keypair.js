const express = require("express");
const router = express.Router();
const KeypairController = require("../controllers/KeypairController");
const { AuthMiddleWare, requirePermission } = require("../middlewares/AuthMiddleWare");

router.get(
  "/list/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("keypair", "read"),
  KeypairController.listKeypair,
);
router.post(
  "/create/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("keypair", "create"),
  KeypairController.createKeypair,
);
router.get(
  "/get/:account_id/:project_id/:keypair_id",
  AuthMiddleWare,
  requirePermission("keypair", "read"),
  KeypairController.getKeypair,
);
router.delete(
  "/delete/:account_id/:project_id/:keypair_id",
  AuthMiddleWare,
  requirePermission("keypair", "delete"),
  KeypairController.deleteKeypair,
);

module.exports = router;
