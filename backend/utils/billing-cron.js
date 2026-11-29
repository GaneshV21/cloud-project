const cron = require("node-cron");
const Billing = require("../models/Billing");
const { chargeInc, isBillingPaused } = require("./resource-billing");
const ONE_HOUR = 3600000;
const round2 = (value) => Number(Number(value || 0).toFixed(2));

// Returns the amount charged (0 if the hour isn't completed yet).
function chargeIfHourCompleted(line, hourlyAmount) {
  const time = new Date(line.change_time);
  if (Number.isNaN(time.getTime()) || time.getTime() + ONE_HOUR > Date.now()) {
    return 0;
  }
  const amount = round2(hourlyAmount);
  // Next hour starts where this one ended (usage totals are added in saveLine)
  line.change_time = new Date(time.getTime() + ONE_HOUR);
  return amount;
}

// Saves one charged line. Matches the line's old change_time and deleted:
async function saveLine(bill, array, idField, line, oldChangeTime, amount) {
  await Billing.updateOne(
    {
      _id: bill._id,
      [array]: { $elemMatch: { [idField]: line[idField], deleted: false, change_time: oldChangeTime } },
    },
    {
      $set: { [`${array}.$.change_time`]: line.change_time },
      // usage_amount, total_usage_minutes, this month's usage and the account totals
      $inc: chargeInc(array, amount, 60),
    },
  );
}

// Charges every line in one resource array of the bill
async function handleResource(bill, array, idField, amountField) {
  for (const line of bill[array]) {
    // Deleted, or shut off (not charged until it's started again)
    if (line.deleted || isBillingPaused(line)) continue;
    const oldChangeTime = line.change_time;
    const amount = chargeIfHourCompleted(line, line[amountField]);
    if (amount > 0) {
      await saveLine(bill, array, idField, line, oldChangeTime, amount);
    }
  }
}

const handleInstance = (bill) => handleResource(bill, "instance", "instance_id", "flavor_amount");
const handleNetwork = (bill) => handleResource(bill, "network", "network_id", "amount");
const handleVolume = (bill) => handleResource(bill, "volume", "volume_id", "amount");

const BillingLogic = async () => {
  try {
    const bills = await Billing.find({}).lean();

    // Each account's bill is independent, so process them in parallel
    await Promise.all(
      bills.map(async (bill) => {
        try {
          await handleInstance(bill);
          await handleNetwork(bill);
          await handleVolume(bill);
        } catch (billError) {
          console.error(`Error processing bill ${bill.account_id}: ${billError?.message || billError}`);
        }
      }),
    );
  } catch (error) {
    console.error(`Error in BillingLogic: ${error?.message || error}`);
  }
};

let isBillingRunning = false;
// Running the cron every 1 minute to track the resources
cron.schedule("* * * * *", async () => {
  if (isBillingRunning) {
    console.log("Previous billing still running. Skipping...");
    return;
  }
  isBillingRunning = true;
  try {
    console.log("Billing started...");
    await BillingLogic();
    console.log("Billing finished...");
  } catch (err) {
    console.error(`Billing error: ${err?.message || err}`);
  } finally {
    isBillingRunning = false;
  }
});

module.exports = { BillingLogic };
