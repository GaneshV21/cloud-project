const express = require("express");
const router = express.Router();
const AuthController = require("../controllers/AuthController");

router.post("/login", AuthController.Login);
router.post("/subuser/login", AuthController.SubUserLogin);
router.post("/signup", AuthController.Signup);

module.exports = router;
