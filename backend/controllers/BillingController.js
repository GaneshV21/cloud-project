const Billing = require("../models/Billing");
const Project = require("../models/Project");
const { AVAILABILITY_ZONES } = require("../utils/availability-zones");
const { getVolumeTypes } = require("../utils/bill-amounts");
const { RESOURCES, getOrCreateBilling, monthKey, isBillingPaused } = require("../utils/resource-billing");
const {
  GST_RATE,
  SGST_RATE,
  DUE_DAYS,
  WARNING_DAYS,
  TERMINATE_DAYS,
  oldestUnpaid,
  dueTimeline,
  payInvoice,
} = require("../utils/billing-cycle");

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const HOUR_MS = 3600000;
const IST_OFFSET_MS = 330 * 60 * 1000;
const KINDS = Object.keys(RESOURCES); // instance, network, volume

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const monthEndOf = (month) => {
  const [year, mon] = month.split("-").map(Number);
  return Date.UTC(year, mon, 1) - IST_OFFSET_MS;
};

const nextChargeAt = (line) => new Date(line.change_time).getTime() + HOUR_MS;
const hourMarksBefore = (line, end) => {
  const first = nextChargeAt(line);
  return first >= end ? 0 : Math.floor((end - first - 1) / HOUR_MS) + 1;
};

const emptyCounts = () => ({ active: 0, month_usage: 0, hourly_rate: 0 });

exports.getSummary = async function (req, res, next) {
  try {
    const { account_id } = req.params;
    const currentMonth = monthKey();
    const month = MONTH_REGEX.test(req.query.month ?? "") ? req.query.month : currentMonth;
    const isCurrentMonth = month === currentMonth;

    await getOrCreateBilling(account_id);
    const [bill, projects, volumeTypes] = await Promise.all([
      Billing.findOne({ account_id }).lean(),
      Project.find({ account_id }, { project_id: 1, name: 1 }).lean(),
      getVolumeTypes(),
    ]);
    const projectName = Object.fromEntries(projects.map((p) => [p.project_id, p.name]));
    const zoneName = Object.fromEntries(AVAILABILITY_ZONES.map((z) => [z.zone_id, z.name]));
    const volumeTypeName = Object.fromEntries(volumeTypes.map((t) => [t.type_id, t.name]));

    const byType = Object.fromEntries(KINDS.map((kind) => [kind, emptyCounts()]));
    const zones = new Map(
      AVAILABILITY_ZONES.map((z) => [
        z.zone_id,
        { zone: z.zone_id, zone_name: z.name, region: z.region, ...Object.fromEntries(KINDS.map((k) => [k, emptyCounts()])) },
      ]),
    );
    const resources = Object.fromEntries(KINDS.map((kind) => [kind, []]));
    // Current month: charges still to come before month end, and the next upcoming charge
    const monthEnd = monthEndOf(month);
    let remainingCharges = 0;
    let nextCharge = null; // { at, amount }

    for (const kind of KINDS) {
      const { idField, amountField } = RESOURCES[kind];
      for (const line of bill[kind] ?? []) {
        const monthUsage = round2(line.monthly_usage?.[month]);
        const active = !line.deleted;
        // This month: everything running now, plus anything charged this month.
        // Past months: whatever was charged in that month.
        if (!(monthUsage > 0 || (isCurrentMonth && active))) continue;

        const hourly = Number(line[amountField]) || 0;
        // Shut-off instances are listed but not charged, so they don't count as active
        const paused = isBillingPaused(line);
        const countsActive = isCurrentMonth && active && !paused;
        if (!zones.has(line.zone)) {
          zones.set(line.zone, {
            zone: line.zone,
            zone_name: line.zone || "Unknown",
            region: "",
            ...Object.fromEntries(KINDS.map((k) => [k, emptyCounts()])),
          });
        }
        if (countsActive && hourly > 0) {
          remainingCharges += hourMarksBefore(line, monthEnd) * hourly;
          const at = nextChargeAt(line);
          // Resources whose hour completes at the same minute are charged together
          if (!nextCharge || at < nextCharge.at - 60000) nextCharge = { at, amount: hourly };
          else if (Math.abs(at - nextCharge.at) < 60000) nextCharge.amount += hourly;
        }
        for (const counts of [byType[kind], zones.get(line.zone)[kind]]) {
          counts.month_usage += monthUsage;
          if (countsActive) {
            counts.active += 1;
            counts.hourly_rate += hourly;
          }
        }

        resources[kind].push({
          id: line[idField],
          name: line.name,
          project_id: line.project_id,
          project_name: projectName[line.project_id] ?? "Deleted project",
          zone: line.zone,
          zone_name: zoneName[line.zone] ?? line.zone,
          hourly_amount: hourly,
          month_usage: monthUsage,
          total_usage_amount: round2(line.usage_amount),
          total_usage_minutes: line.total_usage_minutes ?? 0,
          status: !active ? "Deleted" : paused ? "Shutoff" : "Active",
          created_time: line.created_time,
          deleted_time: line.deleted_time,
          // When this resource is next charged its hourly amount (active only)
          next_charge_at: countsActive ? new Date(nextChargeAt(line)) : null,
          ...(kind === "instance" && { flavor_name: line.flavor_name, os_name: line.os_name }),
          ...(kind === "volume" && {
            volume_type: line.volume_type,
            volume_type_name: volumeTypeName[line.volume_type] ?? line.volume_type,
            volume_size: line.volume_size,
          }),
        });
      }
      resources[kind].sort((a, b) => b.month_usage - a.month_usage);
    }

    const roundCounts = (c) => ({ ...c, month_usage: round2(c.month_usage), hourly_rate: round2(c.hourly_rate) });
    const byZone = [...zones.values()].map((z) => {
      const row = { zone: z.zone, zone_name: z.zone_name, region: z.region };
      KINDS.forEach((k) => (row[k] = roundCounts(z[k])));
      row.total = round2(KINDS.reduce((sum, k) => sum + z[k].month_usage, 0));
      row.active = KINDS.reduce((sum, k) => sum + z[k].active, 0);
      return row;
    });
    KINDS.forEach((k) => (byType[k] = roundCounts(byType[k])));

    const monthUsage = round2(bill.monthly_usage?.[month]);
    const hourlyRate = round2(KINDS.reduce((sum, k) => sum + byType[k].hourly_rate, 0));
    const months = [...new Set([currentMonth, ...Object.keys(bill.monthly_usage ?? {})])]
      .filter((m) => MONTH_REGEX.test(m))
      .sort()
      .reverse();

    res.status(200).json({
      data: {
        account: {
          account_id,
          name: bill.name,
          email: bill.email,
          billing_type: bill.billing_type,
        },
        month,
        months,
        is_current_month: isCurrentMonth,
        billing_unit: "hour",
        totals: {
          month_usage: monthUsage,
          hourly_rate: hourlyRate,
          active_resources: KINDS.reduce((sum, k) => sum + byType[k].active, 0),
          projected: isCurrentMonth ? round2(monthUsage + remainingCharges) : null,
          next_charge: nextCharge
            ? { at: new Date(nextCharge.at), amount: round2(nextCharge.amount) }
            : null,
          amount_used: round2(bill.amount_used),
        },
        by_type: byType,
        by_zone: byZone,
        resources,
        payment: paymentSummary(bill),
      },
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Invoices, what's owed, and which step of the unpaid-invoice timeline the account is on
const paymentSummary = (bill) => {
  const invoices = [...(bill.billing_history ?? [])].sort((a, b) => b.month.localeCompare(a.month));
  const unpaid = invoices.filter((inv) => inv.status === "Unpaid");
  const oldest = oldestUnpaid(bill);
  const timeline = oldest ? dueTimeline(oldest) : null;

  // active: nothing owed | due: unpaid, before the due date | suspended | terminated
  let state = "active";
  if (bill.terminate_account) state = "terminated";
  else if (bill.suspend_account) state = "suspended";
  else if (oldest) state = "due";

  return {
    state,
    outstanding: round2(unpaid.reduce((sum, inv) => sum + inv.total, 0)),
    unpaid_count: unpaid.length,
    oldest_unpaid: oldest ? { invoice_id: oldest.invoice_id, month: oldest.month, total: oldest.total } : null,
    timeline,
    warned: !!bill.pre_terminate_warning,
    suspended_at: bill.suspended_at,
    terminated_at: bill.terminated_at,
    rules: {
      gst_rate: GST_RATE,
      sgst_rate: SGST_RATE,
      due_days: DUE_DAYS,
      warning_days: WARNING_DAYS,
      terminate_days: TERMINATE_DAYS,
    },
    invoices,
  };
};

// POST /billing/pay/:account_id/:invoice_id — pays one invoice (simulated payment, no gateway)
exports.payInvoice = async function (req, res, next) {
  try {
    const { account_id, invoice_id } = req.params;
    const { invoice, error, status } = await payInvoice(account_id, invoice_id);
    if (error) return res.status(status).json({ data: {}, message: error });
    res.status(200).json({ data: invoice, message: `Invoice ${invoice_id} paid` });
  } catch (error) {
    next(error);
  }
};
