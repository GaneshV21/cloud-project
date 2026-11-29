const mongoose = require("mongoose");
const InstanceSchema = new mongoose.Schema({
  instance_id: { type: String, required: true, index: { unique: true } },
  name: { type: String },
  status: { type: String },
  os: { type: String },
  ip: { type: String },
  cpu: { type: String },
  ram: { type: String },
  disk: { type: String },
  keypair: { type: String },
  network: { type: String },
  availability_zone: { type: String },
  flavor_id: { type: String },
  image_id: { type: String },
  network_id: { type: String },
  keypair_id: { type: String },
  securitygroup_ids: { type: [String], default: [] },
  account_id: { type: String },
  project_id: { type: String },
  createdAt: { type: Date, default: Date.now },
  started_at: { type: Date, default: Date.now },
});

module.exports = mongoose.model("instance", InstanceSchema);
