const crypto = require("node:crypto");
const Billing = require("../models/Billing");
const Instance = require("../models/Instance");
const Volume = require("../models/Volume");
const Network = require("../models/Network");
const { RESOURCES, monthKey, settleBillingLine } = require("./resource-billing");

const DAY_MS = 24 * 60 * 60 * 1000;
const GST_RATE = 0.09;
const SGST_RATE = 0.09;
const DUE_DAYS = 5;
const WARNING_DAYS = 13;
const TERMINATE_DAYS = 14;
const KINDS = Object.keys(RESOURCES); // instance, network, volume

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const daysAfter = (date, days) => new Date(new Date(date).getTime() + days * DAY_MS);

// ---------- 1. Monthly invoice ----------

// Builds the invoice for one closed month of a bill
const buildInvoice = (bill, month, now) => {
  const by_type = Object.fromEntries(
    KINDS.map((kind) => [
      kind,
      round2((bill[kind] ?? []).reduce((sum, line) => sum + (Number(line.monthly_usage?.[month]) || 0), 0)),
    ]),
  );
  const sub_total = round2(bill.monthly_usage?.[month]);
  const gst = round2(sub_total * GST_RATE);
  const sgst = round2(sub_total * SGST_RATE);
  return {
    invoice_id: `INV-${month.replace("-", "")}-${bill.account_id}`,
    month,
    issue_date: now,
    due_date: daysAfter(now, DUE_DAYS),
    by_type,
    sub_total,
    gst,
    sgst,
    total: round2(sub_total + gst + sgst),
    status: "Unpaid",
  };
};

const generateInvoices = async (now = new Date()) => {
  const currentMonth = monthKey(now);
  const bills = await Billing.find({}).lean();
  let created = 0;
  for (const bill of bills) {
    const invoiced = new Set((bill.billing_history ?? []).map((inv) => inv.month));
    const months = Object.keys(bill.monthly_usage ?? {})
      .filter((m) => m < currentMonth && !invoiced.has(m) && Number(bill.monthly_usage[m]) > 0)
      .sort();
    for (const month of months) {
      const result = await Billing.updateOne(
        { _id: bill._id, "billing_history.month": { $ne: month } },
        { $push: { billing_history: buildInvoice(bill, month, now) } },
      );
      if (result.modifiedCount) created++;
    }
  }
  return created;
};

const oldestUnpaid = (bill) =>
  (bill.billing_history ?? [])
    .filter((inv) => inv.status === "Unpaid")
    .sort((a, b) => new Date(a.issue_date) - new Date(b.issue_date))[0];

// Key dates for an unpaid invoice
const dueTimeline = (invoice) => ({
  due_date: daysAfter(invoice.issue_date, DUE_DAYS),
  suspend_on: daysAfter(invoice.issue_date, DUE_DAYS),
  warning_on: daysAfter(invoice.issue_date, WARNING_DAYS),
  terminate_on: daysAfter(invoice.issue_date, TERMINATE_DAYS),
});

// Day 5: shut off every running instance (charging the minutes they ran) and block new work
const suspendAccount = async (bill, now) => {
  const running = await Instance.find({ account_id: bill.account_id, status: "Running" }, { instance_id: 1 });
  for (const { instance_id } of running) {
    await settleBillingLine(bill.account_id, "instance", instance_id, { set: { status: "Shutoff" } });
  }
  await Instance.updateMany({ account_id: bill.account_id, status: "Running" }, { status: "Shutoff" });
  await Billing.updateOne({ _id: bill._id }, { $set: { suspend_account: true, suspended_at: now } });
  console.log(`Billing: account ${bill.account_id} suspended (${running.length} instance(s) shut off)`);
};

// Day 14: delete every instance, volume and network, charging what's left on each
const terminateAccount = async (bill, now) => {
  const scope = { account_id: bill.account_id };
  const resources = [
    { kind: "instance", model: Instance, idField: "instance_id" },
    { kind: "volume", model: Volume, idField: "volume_id" },
    { kind: "network", model: Network, idField: "network_id" },
  ];
  for (const { kind, model, idField } of resources) {
    const items = await model.find(scope, { [idField]: 1 });
    for (const item of items) {
      await settleBillingLine(bill.account_id, kind, item[idField], { deleted: true });
    }
    await model.deleteMany(scope);
  }
  await Billing.updateOne({ _id: bill._id }, { $set: { terminate_account: true, terminated_at: now } });
  console.log(`Billing: account ${bill.account_id} terminated, resources deleted`);
};

// Moves each account with an unpaid invoice to the step it has reached
const enforceUnpaidInvoices = async (now = new Date()) => {
  const bills = await Billing.find({ "billing_history.status": "Unpaid" }).lean();
  for (const bill of bills) {
    try {
      const invoice = oldestUnpaid(bill);
      if (!invoice) continue;
      const { suspend_on, warning_on, terminate_on } = dueTimeline(invoice);

      if (now >= terminate_on) {
        if (!bill.terminate_account) await terminateAccount(bill, now);
      } else if (now >= suspend_on && !bill.suspend_account) {
        await suspendAccount(bill, now);
      }
      if (now >= warning_on && now < terminate_on && !bill.pre_terminate_warning) {
        await Billing.updateOne({ _id: bill._id }, { $set: { pre_terminate_warning: true } });
        console.log(`Billing: account ${bill.account_id} warned, resources will be deleted on ${terminate_on.toISOString()}`);
      }
    } catch (error) {
      console.error(`Billing: unpaid invoice step failed for ${bill.account_id}: ${error?.message || error}`);
    }
  }
};

const payInvoice = async (account_id, invoice_id, now = new Date()) => {
  const payment_id = `PAY-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const result = await Billing.updateOne(
    { account_id, billing_history: { $elemMatch: { invoice_id, status: "Unpaid" } } },
    {
      $set: {
        "billing_history.$.status": "Paid",
        "billing_history.$.paid_at": now,
        "billing_history.$.payment_id": payment_id,
      },
    },
  );
  if (!result.modifiedCount) {
    const exists = await Billing.exists({ account_id, "billing_history.invoice_id": invoice_id });
    return { error: exists ? "This invoice is already paid" : "Invoice not found", status: exists ? 400 : 404 };
  }
  const bill = await Billing.findOne({ account_id }).lean();
  if (!oldestUnpaid(bill)) {
    await Billing.updateOne(
      { account_id },
      {
        $set: {
          suspend_account: false,
          suspended_at: null,
          pre_terminate_warning: false,
          terminate_account: false,
          terminated_at: null,
        },
      },
    );
  }
  return { invoice: bill.billing_history.find((inv) => inv.invoice_id === invoice_id) };
};

// Invoice finished months, then move unpaid accounts along (run daily by utils/billing-cycle-cron.js)
const runBillingCycle = async (now = new Date()) => {
  const created = await generateInvoices(now);
  if (created) console.log(`Billing: ${created} invoice(s) created`);
  await enforceUnpaidInvoices(now);
};

module.exports = {
  GST_RATE,
  SGST_RATE,
  DUE_DAYS,
  WARNING_DAYS,
  TERMINATE_DAYS,
  oldestUnpaid,
  dueTimeline,
  generateInvoices,
  enforceUnpaidInvoices,
  payInvoice,
  runBillingCycle,
};
