const mongoose = require("mongoose");

// One entry per action someone takes: logins, creates, updates, deletes, project switches...
// Written by utils/activity-log.js; read by the profile's activity APIs.
const ActivityLogSchema = new mongoose.Schema({
  account_id: { type: String, required: true },
  // Who did it: the root user's user_id or the sub-user's subuser_id
  actor_id: { type: String, required: true },
  is_superuser: { type: Boolean, default: true },
  // login | create | update | delete | access | security
  category: { type: String, required: true },
  // auth, profile, project, user, instance, keypair, network, security_group,
  // security_group_rule, volume
  module: { type: String, required: true },
  // The route's action, e.g. create, extend, attach, select, change-password
  action: { type: String, required: true },
  resource_id: { type: String, default: "" },
  resource_name: { type: String, default: "" },
  project_id: { type: String, default: "" },
  // Ready-to-show text, e.g. "Created instance web-01"
  message: { type: String, required: true },
  ip: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
});

// A person's activity, newest first
ActivityLogSchema.index({ account_id: 1, actor_id: 1, createdAt: -1 });

module.exports = mongoose.model("activitylog", ActivityLogSchema);
