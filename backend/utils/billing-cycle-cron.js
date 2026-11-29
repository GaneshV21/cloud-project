const cron = require("node-cron");
const { runBillingCycle } = require("./billing-cycle");

let isCycleRunning = false;

const runCycle = async () => {
  if (isCycleRunning) {
    console.log("Previous billing cycle still running. Skipping...");
    return;
  }
  isCycleRunning = true;
  try {
    console.log("Billing cycle started...");
    await runBillingCycle();
    console.log("Billing cycle finished...");
  } catch (error) {
    console.error(`Billing cycle error: ${error?.message || error}`);
  } finally {
    isCycleRunning = false;
  }
};

// Daily at 12:01 AM IST: invoice last month (on the 1st) and check unpaid invoices
cron.schedule("1 0 * * *", runCycle, { timezone: "Asia/Kolkata" });

// Also once shortly after startup, so a 1st missed while the server was down is still invoiced
setTimeout(runCycle, 10 * 1000);
