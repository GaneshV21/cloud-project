const mongoose = require("mongoose");
const { ProjectRoleSchema } = require("../utils/project-roles");
const SubUserSchema = new mongoose.Schema({
  subuser_id: { type: String, required: true, index: { unique: true } },
  // Account (root user's account_id) the sub-user belongs to and logs in with
  account_id: { type: String, required: true, index: true },
  parent_user_id: { type: String, required: true, index: true },
  is_superuser: { type: Boolean, default: false },
  name: { type: String, required: true },
  // Unique within the account (see the index below), so one email can be in several accounts
  email: { type: String, required: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  // Profile details the sub-user fills in themselves
  phone: { type: String, default: "" },
  organization: { type: String, default: "" },
  address: { type: String, default: "" },
  state: { type: String, default: "" },
  country: { type: String, default: "" },
  password_changed_at: { type: Date, default: null },
  status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  current_project_id: { type: String, default: "" },
  // Projects of the parent user this sub-user can use, with a role and permissions in each
  project_roles: { type: [ProjectRoleSchema], default: [] },
  createdAt: { type: Date, default: Date.now },
});

// Same account + same email can't be added twice
SubUserSchema.index({ account_id: 1, email: 1 }, { unique: true });

module.exports = mongoose.model("subuser", SubUserSchema);
