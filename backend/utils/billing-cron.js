const cron = require("node-cron");
const { chargeCompletedHours } = require("./resource-billing");

let isRunning = false;

// Every minute: charge instances, networks and volumes that completed an hour
const startBillingCron = () =>
  cron.schedule("* * * * *", async () => {
    if (isRunning) return; // previous run still going
    isRunning = true;
    try {
      const charged = await chargeCompletedHours();
      if (charged) console.log(`Billing: charged ${charged} resource hour line(s)`);
    } catch (error) {
      console.error("Billing cron failed:", error?.message || error);
    } finally {
      isRunning = false;
    }
  });

module.exports = { startBillingCron };
