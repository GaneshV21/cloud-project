var express = require("express");
var path = require("path");
var cookieParser = require("cookie-parser");
var logger = require("morgan");

var usersRouter = require("./routes/users");
var authRouter = require("./routes/auth");
var instanceRouter = require("./routes/instance");
var networkRouter = require("./routes/network");
var securityGroupRouter = require("./routes/securitygroup");
var volumeRouter = require("./routes/volume");
var projectRouter = require("./routes/project");
var keypairRouter = require("./routes/keypair");
var subUserRouter = require("./routes/subuser");
var billRouter = require("./routes/bill");
var profileRouter = require("./routes/profile");
const { activityLogger } = require("./utils/activity-log");
const cors = require("cors");

require("./config/db");
require("dotenv");

// Make sure the billamounts price list (flavors, volume types, network) exists
require("./utils/bill-amounts")
  .seedBillAmounts()
  .catch((err) => console.error("Failed to seed bill amounts:", err));

// Every minute: charge instances, networks and volumes that completed an hour
require("./utils/billing-cron");

// Daily: invoice last month on the 1st, suspend / terminate accounts with unpaid invoices
require("./utils/billing-cycle-cron");

var app = express();

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));
app.use(cors());
// Logs every successful create / update / delete for the profile's activity (utils/activity-log.js)
app.use(activityLogger);
app.use("/users", usersRouter);
app.use("/auth", authRouter);
app.use("/instance", instanceRouter);
app.use("/network", networkRouter);
app.use("/securitygroup", securityGroupRouter);
app.use("/volume", volumeRouter);
app.use("/project", projectRouter);
app.use("/keypair", keypairRouter);
app.use("/subuser", subUserRouter);
app.use("/billing", billRouter);
app.use("/profile", profileRouter);

// error handler
app.use(function (err, req, res, next) {
  res.locals.message = err.message;
  res.locals.error = req.app.get("env") === "development" ? err : {};
  res.status(err.status || 500);
  res.render("error");
});

module.exports = app;
