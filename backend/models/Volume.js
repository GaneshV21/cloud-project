const mongoose = require("mongoose");
const VolumeSchema = new mongoose.Schema({
  // Public id, e.g. "qwert2-gftjaj-ganer22q" (see utils/generate-id.js)
  volume_id: { type: String, required: true, index: { unique: true } },
  name: { type: String, required: true },
  description: { type: String, default: "" },
  // type_id from utils/volume-options.js
  volume_type: { type: String, required: true },
  // Size in GB; can only grow (extend)
  size: { type: Number, required: true },
  // zone_id from utils/availability-zones.js; only instances in this zone can attach it
  availability_zone: { type: String, required: true },
  // "Available" when free, "In-use" when attached
  status: { type: String, default: "Available" },
  // instance_id it's attached to, "" when free
  attached_to: { type: String, default: "" },
  // Device name inside the instance, e.g. /dev/vdb
  device: { type: String, default: "" },
  account_id: { type: String },
  project_id: { type: String },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("volume", VolumeSchema);
