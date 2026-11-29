const Billing = require("../models/Billing");

// Blocks creating or starting resources while the account is suspended
const blockIfSuspended = async (req, res, next) => {
  try {
    const bill = await Billing.findOne(
      { account_id: req.params.account_id },
      { suspend_account: 1, terminate_account: 1 },
    ).lean();
    if (bill?.suspend_account || bill?.terminate_account) {
      return res.status(403).json({
        data: {},
        message: "Your account is suspended for an unpaid invoice. Pay it on the Billing page to continue.",
      });
    }
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { blockIfSuspended };
