const express = require("express");
const router = express.Router();
const ProfileController = require("../controllers/ProfileController");
const { AuthMiddleWare } = require("../middlewares/AuthMiddleWare");

// The logged-in person's own profile (root user or sub-user)
router.get("/get/:account_id", AuthMiddleWare, ProfileController.getProfile);
router.put("/update/:account_id", AuthMiddleWare, ProfileController.updateProfile);
router.put("/change-password/:account_id", AuthMiddleWare, ProfileController.changePassword);
router.get("/activity/overview/:account_id", AuthMiddleWare, ProfileController.activityOverview);
router.get("/activity/recent/:account_id", AuthMiddleWare, ProfileController.recentActivity);

module.exports = router;
