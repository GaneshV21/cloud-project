const mongoose = require("mongoose");
const InstanceSchema = new mongoose.Schema({
  instance_id: { type: String, required: true, index: { unique: true } },
  name: { type: String },
  status: { type: String },
  // Display values, copied from the chosen image / flavor / network / keypair
  os: { type: String },
  ip: { type: String },
  cpu: { type: String },
  ram: { type: String },
  disk: { type: String },
  keypair: { type: String },
  network: { type: String },
  // What was chosen at create time (see utils/instance-options.js and the service collections)
  // zone_id from utils/availability-zones.js; the network must be in the same zone
  availability_zone: { type: String },
  flavor_id: { type: String },
  image_id: { type: String },
  network_id: { type: String },
  keypair_id: { type: String },
  securitygroup_ids: { type: [String], default: [] },
  account_id: { type: String },
  project_id: { type: String },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("instance", InstanceSchema);
