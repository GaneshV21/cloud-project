const Billing = require("../models/Billing");
const User = require("../models/User");

const MINUTE_MS = 60 * 1000;

const RESOURCES = {
  instance: { idField: "instance_id", amountField: "flavor_amount" },
  network: { idField: "network_id", amountField: "amount" },
  volume: { idField: "volume_id", amountField: "amount" },
};

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Billing month of a date in IST, e.g. "2026-11"
const IST_OFFSET_MS = 330 * MINUTE_MS;
const monthKey = (date = new Date()) =>
  new Date(new Date(date).getTime() + IST_OFFSET_MS).toISOString().slice(0, 7);

// Adds a charge to the line, its month, and the account's totals ($inc fields)
const chargeInc = (kind, amount, minutes, date = new Date()) => {
  const month = monthKey(date);
  return {
    [`${kind}.$.usage_amount`]: amount,
    [`${kind}.$.total_usage_minutes`]: minutes,
    [`${kind}.$.monthly_usage.${month}`]: amount,
    amount_used: amount,
    [`monthly_usage.${month}`]: amount,
  };
};

// Billing record for the account. Accounts that signed up before billing
// existed get one now, from their root user.
const getOrCreateBilling = async (account_id) => {
  const bill = await Billing.findOne({ account_id }, { _id: 1 });
  if (bill) return bill;
  const user = await User.findOne({ account_id });
  if (!user) throw new Error(`No user for account ${account_id}`);
  try {
    return await Billing.create({
      account_id,
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      billing_type: "postpaid",
      country: user.country,
      state: user.state,
      address: user.address,
      phone: user.phone,
    });
  } catch (error) {
    if (error?.code === 11000) return Billing.findOne({ account_id }, { _id: 1 });
    throw error;
  }
};

// Adds a billing line when a resource is created
const addBillingLine = async (account_id, kind, entry) => {
  await getOrCreateBilling(account_id);
  const now = new Date();
  await Billing.updateOne(
    { account_id },
    { $push: { [kind]: { ...entry, created_time: now, change_time: now } } },
  );
};

// A shut-off instance isn't charged: its billing is paused until it's started again
const PAUSED_STATUS = "Shutoff";
const isBillingPaused = (line) => line?.status === PAUSED_STATUS;

const settleBillingLine = async (account_id, kind, id, { deleted = false, set = {} } = {}) => {
  const { idField, amountField } = RESOURCES[kind];
  const active = { [idField]: id, deleted: false };

  // Retry if the cron moved change_time between our read and write
  for (let attempt = 0; attempt < 3; attempt++) {
    const bill = await Billing.findOne(
      { account_id, [kind]: { $elemMatch: active } },
      { [`${kind}.$`]: 1 },
    ).lean();
    const line = bill?.[kind]?.[0];
    if (!line) return null;

    const now = new Date();
    const minutes = isBillingPaused(line)
      ? 0
      : Math.max(0, Math.floor((now - new Date(line.change_time)) / MINUTE_MS));
    const charge = round2((minutes / 60) * (line[amountField] || 0));

    const $set = { [`${kind}.$.change_time`]: now };
    if (deleted) {
      Object.assign($set, {
        [`${kind}.$.deleted`]: true,
        [`${kind}.$.deleted_time`]: now,
        [`${kind}.$.status`]: "Deleted",
      });
    }
    for (const [field, value] of Object.entries(set)) $set[`${kind}.$.${field}`] = value;

    const result = await Billing.updateOne(
      { account_id, [kind]: { $elemMatch: { ...active, change_time: line.change_time } } },
      {
        $set,
        $inc: chargeInc(kind, charge, minutes, now),
      },
    );
    if (result.modifiedCount) return charge;
  }
  throw new Error(`Could not update the ${kind} billing line for ${id}`);
};

module.exports = {
  RESOURCES,
  PAUSED_STATUS,
  isBillingPaused,
  getOrCreateBilling,
  monthKey,
  chargeInc,
  addBillingLine,
  settleBillingLine,
};
