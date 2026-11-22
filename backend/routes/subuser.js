const express = require("express");
const router = express.Router();
const SubUserController = require("../controllers/SubUserController");
const { AuthMiddleWare, SuperUserOnly } = require("../middlewares/AuthMiddleWare");

// Sub-users aren't tied to a project: everything is scoped by the account_id,
// and only the account's root user manages them
router.get("/list/:account_id", AuthMiddleWare, SuperUserOnly, SubUserController.listSubUser);
router.post("/create/:account_id", AuthMiddleWare, SuperUserOnly, SubUserController.createSubUser);
router.delete(
  "/delete/:account_id/:subuser_id",
  AuthMiddleWare,
  SuperUserOnly,
  SubUserController.deleteSubUser,
);

module.exports = router;
