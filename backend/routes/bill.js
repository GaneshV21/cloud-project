const express = require("express");
const router = express.Router();
const BillingController = require("../controllers/BillingController");
const { AuthMiddleWare, SuperUserOnly } = require("../middlewares/AuthMiddleWare");

// Billing is per account: the root user only
router.get("/summary/:account_id", AuthMiddleWare, SuperUserOnly, BillingController.getSummary);

module.exports = router;
