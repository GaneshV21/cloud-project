const mongoose = require("mongoose");

// One billing record per account, created at signup.
// Resource prices live in the billamounts collection (models/BillAmount.js).
const BillingSchema = new mongoose.Schema(
  {
    account_id: { type: String, index: { unique: true }, required: true },
    // Root user of the account
    user_id: { type: String, required: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    billing_type: { type: String, enum: ["postpaid", "prepaid"], default: "postpaid" },
    country: { type: String, default: "" },
    state: { type: String, default: "" },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
  },
  { timestamps: true },
);

// Collection: billings
module.exports = mongoose.model("billing", BillingSchema);
