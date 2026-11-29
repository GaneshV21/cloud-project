const mongoose = require("mongoose");

const InstanceBillingSchema = new mongoose.Schema(
  {
    instance_id: { type: String, required: true },
    name: { type: String, default: "" },
    project_id: { type: String, default: "" },
    os_name: { type: String, default: "" },
    flavor_id: { type: String, default: "" },
    flavor_name: { type: String, default: "" },
    zone: { type: String, default: "" },
    // Per hour
    flavor_amount: { type: Number, required: true },
    // Charged so far for this instance
    usage_amount: { type: Number, default: 0 },
    // Charged per month, e.g. { "2026-11": 120 } (IST months)
    monthly_usage: { type: mongoose.Schema.Types.Mixed, default: {} },
    total_usage_minutes: { type: Number, default: 0 },
    status: { type: String, default: "" },
    deleted: { type: Boolean, default: false },
    created_time: { type: Date, required: true },
    change_time: { type: Date, required: true },
    deleted_time: { type: Date, default: null },
  },
  { _id: false },
);

const NetworkBillingSchema = new mongoose.Schema(
  {
    network_id: { type: String, required: true },
    name: { type: String, default: "" },
    project_id: { type: String, default: "" },
    zone: { type: String, default: "" },
    // Per hour
    amount: { type: Number, required: true },
    usage_amount: { type: Number, default: 0 },
    // Charged per month, e.g. { "2026-11": 120 } (IST months)
    monthly_usage: { type: mongoose.Schema.Types.Mixed, default: {} },
    total_usage_minutes: { type: Number, default: 0 },
    status: { type: String, default: "" },
    deleted: { type: Boolean, default: false },
    created_time: { type: Date, required: true },
    change_time: { type: Date, required: true },
    deleted_time: { type: Date, default: null },
  },
  { _id: false },
);

const VolumeBillingSchema = new mongoose.Schema(
  {
    volume_id: { type: String, required: true },
    name: { type: String, default: "" },
    project_id: { type: String, default: "" },
    zone: { type: String, default: "" },
    volume_type: { type: String, default: "" },
    volume_size: { type: Number, default: 0 },
    // Per hour: volume_size × the type's per-GB amount
    amount: { type: Number, required: true },
    usage_amount: { type: Number, default: 0 },
    // Charged per month, e.g. { "2026-11": 120 } (IST months)
    monthly_usage: { type: mongoose.Schema.Types.Mixed, default: {} },
    total_usage_minutes: { type: Number, default: 0 },
    status: { type: String, default: "" },
    deleted: { type: Boolean, default: false },
    created_time: { type: Date, required: true },
    change_time: { type: Date, required: true },
    deleted_time: { type: Date, default: null },
  },
  { _id: false },
);

// One postpaid invoice: a closed month's usage plus taxes (see utils/billing-cycle.js)
const InvoiceSchema = new mongoose.Schema(
  {
    invoice_id: { type: String, required: true },
    month: { type: String, required: true },
    issue_date: { type: Date, required: true },
    due_date: { type: Date, required: true },
    by_type: {
      instance: { type: Number, default: 0 },
      network: { type: Number, default: 0 },
      volume: { type: Number, default: 0 },
    },
    sub_total: { type: Number, required: true },
    gst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    total: { type: Number, required: true },
    status: { type: String, enum: ["Unpaid", "Paid"], default: "Unpaid" },
    paid_at: { type: Date, default: null },
    payment_id: { type: String, default: "" },
  },
  { _id: false },
);

// One billing record per account, created at signup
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
    // Total charged across all resources
    amount_used: { type: Number, default: 0 },
    // Total charged per month across all resources, e.g. { "2026-11": 450.5 }
    monthly_usage: { type: mongoose.Schema.Types.Mixed, default: {} },
    billing_history: { type: [InvoiceSchema], default: [] },
    suspend_account: { type: Boolean, default: false },
    suspended_at: { type: Date, default: null },
    pre_terminate_warning: { type: Boolean, default: false },
    terminate_account: { type: Boolean, default: false },
    terminated_at: { type: Date, default: null },
    instance: { type: [InstanceBillingSchema], default: [] },
    network: { type: [NetworkBillingSchema], default: [] },
    volume: { type: [VolumeBillingSchema], default: [] },
  },
  { timestamps: true },
);

// Collection: billings
module.exports = mongoose.model("billing", BillingSchema);
