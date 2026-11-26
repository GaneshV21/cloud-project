const mongoose = require("mongoose");

// Price list for billable resources. A single document holds every flavor,
// volume type and the network charge (see utils/bill-amounts.js for the seed).

const FlavorAmountSchema = new mongoose.Schema(
  {
    flavor_id: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, default: "" },
    vcpus: { type: Number, required: true },
    ram_gb: { type: Number, required: true },
    disk_gb: { type: Number, required: true },
    amount: { type: Number, required: true },
  },
  { _id: false },
);

const NetworkAmountSchema = new mongoose.Schema(
  {
    name: { type: String, default: "Network" },
    amount: { type: Number, required: true },
  },
  { _id: false },
);

const VolumeTypeAmountSchema = new mongoose.Schema(
  {
    type_id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    iops: { type: String, default: "" },
    max_size_gb: { type: Number, required: true },
    // Charge per GB
    amount: { type: Number, required: true },
  },
  { _id: false },
);

const BillAmountSchema = new mongoose.Schema({
  flavor: { type: [FlavorAmountSchema], default: [] },
  network: { type: [NetworkAmountSchema], default: [] },
  volume: { type: [VolumeTypeAmountSchema], default: [] },
});

// Collection: billamounts
module.exports = mongoose.model("billamount", BillAmountSchema);
