const mongoose = require("mongoose");
const NetworkSchema = new mongoose.Schema({
  // Public id, e.g. "qwert2-gftjaj-ganer22q" (see utils/generate-id.js)
  network_id: { type: String, required: true, index: { unique: true } },
  name: { type: String, required: true },
  // IPv4 range, e.g. "10.0.0.0/24"
  cidr: { type: String, required: true },
  // zone_id from utils/availability-zones.js
  availability_zone: { type: String, required: true },
  status: { type: String },
  gatewayip: { type: String },
  account_id: { type: String },
  project_id: { type: String },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("network", NetworkSchema);
