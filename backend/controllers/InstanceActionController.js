// Instance actions: resize, reboot, shut off, start, security groups and console.
// Billing changes go through settleBillingLine (see utils/resource-billing.js).
const Instance = require("../models/Instance");
const SecurityGroup = require("../models/SecurityGroup");
const { findImage } = require("../utils/instance-options");
const { findFlavor } = require("../utils/bill-amounts");
const { settleBillingLine } = require("../utils/resource-billing");
const { buildConsole } = require("../utils/instance-console");

const badRequest = (res, message) => res.status(400).json({ data: {}, message });


const instanceNotFound = (res) => res.status(404).json({ data: {}, message: "Instance Not Found" });
const RUNNING = "Running";
const SHUTOFF = "Shutoff";

// Loads the instance in the URL; sends 404 and returns null if it isn't there
const loadInstance = async (req, res) => {
  const { account_id, project_id, instance_id } = req.params;
  const instance = await Instance.findOne({ account_id, project_id, instance_id });
  if (!instance) instanceNotFound(res);
  return instance;
};

// Body: { flavor_id } — the new flavor. The disk can't get smaller.
exports.resizeInstance = async function (req, res, next) {
  try {
    const { account_id, instance_id } = req.params;
    const instance = await loadInstance(req, res);
    if (!instance) return;
    const flavor = await findFlavor(req.body.flavor_id);
    if (!flavor) return badRequest(res, "Select a flavor");
    if (flavor.flavor_id === instance.flavor_id) {
      return badRequest(res, `${instance.name} already uses ${flavor.name}`);
    }
    const current = await findFlavor(instance.flavor_id);
    if (current && flavor.disk_gb < current.disk_gb) {
      return badRequest(res, `${flavor.name} has a smaller disk than ${current.name}. Disks can't be made smaller.`);
    }
    const image = findImage(instance.image_id);
    if (image && image.min_disk_gb > flavor.disk_gb) {
      return badRequest(res, `${image.name} ${image.version} needs at least ${image.min_disk_gb} GB disk`);
    }

    // Bill the time so far at the old flavor's price, then continue at the new one
    await settleBillingLine(account_id, "instance", instance_id, {
      set: { flavor_id: flavor.flavor_id, flavor_name: flavor.name, flavor_amount: flavor.amount },
    });
    Object.assign(instance, {
      flavor_id: flavor.flavor_id,
      cpu: `${flavor.vcpus} vCPU`,
      ram: `${flavor.ram_gb} GB`,
      disk: `${flavor.disk_gb} GB`,
    });
    await instance.save();
    res.status(200).json({ data: instance, message: `Resized to ${flavor.name}` });
  } catch (error) {
    next(error);
  }
};

// Restart a running instance. Billing carries on as before.
exports.rebootInstance = async function (req, res, next) {
  try {
    const instance = await loadInstance(req, res);
    if (!instance) return;
    if (instance.status !== RUNNING) return badRequest(res, "Start the instance before rebooting it");
    instance.started_at = new Date();
    await instance.save();
    res.status(200).json({ data: instance, message: `${instance.name} rebooted` });
  } catch (error) {
    next(error);
  }
};

// Stop a running instance: the minutes it ran are charged, then billing pauses
exports.shutoffInstance = async function (req, res, next) {
  try {
    const { account_id, instance_id } = req.params;
    const instance = await loadInstance(req, res);
    if (!instance) return;
    if (instance.status !== RUNNING) return badRequest(res, "The instance is already shut off");
    await settleBillingLine(account_id, "instance", instance_id, { set: { status: SHUTOFF } });
    instance.status = SHUTOFF;
    await instance.save();
    res.status(200).json({ data: instance, message: `${instance.name} shut off` });
  } catch (error) {
    next(error);
  }
};

// Start a shut-off instance: billing resumes from now (change_time = start time)
exports.startInstance = async function (req, res, next) {
  try {
    const { account_id, instance_id } = req.params;
    const instance = await loadInstance(req, res);
    if (!instance) return;
    if (instance.status !== SHUTOFF) return badRequest(res, "The instance is already running");
    await settleBillingLine(account_id, "instance", instance_id, { set: { status: RUNNING } });
    Object.assign(instance, { status: RUNNING, started_at: new Date() });
    await instance.save();
    res.status(200).json({ data: instance, message: `${instance.name} started` });
  } catch (error) {
    next(error);
  }
};

// Body: { securitygroup_ids } — replaces the instance's security groups
exports.updateSecurityGroups = async function (req, res, next) {
  try {
    const { account_id, project_id } = req.params;
    const instance = await loadInstance(req, res);
    if (!instance) return;
    const ids = Array.isArray(req.body.securitygroup_ids) ? [...new Set(req.body.securitygroup_ids)] : [];
    if (!ids.length) return badRequest(res, "Select at least one security group");
    const found = await SecurityGroup.countDocuments({ account_id, project_id, securitygroup_id: { $in: ids } });
    if (found !== ids.length) return badRequest(res, "Security group not found in this project");
    instance.securitygroup_ids = ids;
    await instance.save();
    res.status(200).json({ data: instance, message: "Security groups updated" });
  } catch (error) {
    next(error);
  }
};

// Console details and boot log (sample console; see utils/instance-console.js)
exports.getConsole = async function (req, res, next) {
  try {
    const instance = await loadInstance(req, res);
    if (!instance) return;
    if (instance.status !== RUNNING) {
      return badRequest(res, "The console is only available while the instance is running");
    }
    res.status(200).json({ data: buildConsole(instance), message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};
