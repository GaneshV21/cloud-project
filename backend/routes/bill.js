const express = require("express");
const router = express.Router();
const BillingController = require("../controllers/BillingController");
const { AuthMiddleWare, SuperUserOnly } = require("../middlewares/AuthMiddleWare");

// Billing is per account: the root user only
router.get("/summary/:account_id", AuthMiddleWare, SuperUserOnly, BillingController.getSummary);
router.post("/pay/:account_id/:invoice_id", AuthMiddleWare, SuperUserOnly, BillingController.payInvoice);

module.exports = router;
