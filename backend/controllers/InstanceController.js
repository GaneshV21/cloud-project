const Instance = require("../models/Instance");
const Network = require("../models/Network");
const SecurityGroup = require("../models/SecurityGroup");
const Keypair = require("../models/Keypair");
const Volume = require("../models/Volume");
const { createWithUniqueId } = require("../utils/generate-id");
const { findUserProject, projectNotFound } = require("../utils/project-access");
const { QUOTAS, quotaExceeded } = require("../utils/quotas");
const { IMAGES, findImage, pickIp } = require("../utils/instance-options");
const { listFlavors, findFlavor } = require("../utils/bill-amounts");
const { addBillingLine, settleBillingLine } = require("../utils/resource-billing");
const { findZone } = require("../utils/availability-zones");

// Letters, numbers, dots, dashes and underscores; starts with a letter or number
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;

const badRequest = (res, message) => res.status(400).json({ data: {}, message });

exports.listFlavors = async function (req, res, next) {
  try {
    res.status(200).json({ data: await listFlavors(), message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};

exports.listImages = async function (req, res, next) {
  try {
    res.status(200).json({ data: IMAGES, message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};

exports.listInstance = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    const instanceList = await Instance.find({ account_id, project_id });
    res.status(200).json({
      data: instanceList,
      quota: QUOTAS.instances,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.createInstance = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    if ((await Instance.countDocuments({ account_id, project_id })) >= QUOTAS.instances) {
      return quotaExceeded(res, `a project can have up to ${QUOTAS.instances} instances.`);
    }
    const name = req.body.name?.trim();
    const { availability_zone, flavor_id, image_id, network_id, keypair_id } = req.body;
    const securitygroup_ids = [...new Set(req.body.securitygroup_ids ?? [])];

    if (!name || !NAME_REGEX.test(name)) {
      return badRequest(
        res,
        "Name must be 1-63 letters, numbers, dots, dashes or underscores, starting with a letter or number",
      );
    }
    if (!findZone(availability_zone)) return badRequest(res, "Select an availability zone");
    const flavor = await findFlavor(flavor_id);
    if (!flavor) return badRequest(res, "Select a flavor");
    const image = findImage(image_id);
    if (!image) return badRequest(res, "Select an image");
    if (image.min_disk_gb > flavor.disk_gb) {
      return badRequest(res, `${image.name} ${image.version} needs at least ${image.min_disk_gb} GB disk`);
    }
    if (!network_id) return badRequest(res, "Select a network");
    if (!keypair_id) return badRequest(res, "Select a keypair");
    if (!securitygroup_ids.length) return badRequest(res, "Select at least one security group");

    // Everything chosen must belong to this project
    const scope = { account_id, project_id };
    const [network, keypair, securityGroupCount, nameTaken] = await Promise.all([
      Network.findOne({ ...scope, network_id }),
      Keypair.findOne({ ...scope, keypair_id }),
      SecurityGroup.countDocuments({ ...scope, securitygroup_id: { $in: securitygroup_ids } }),
      Instance.exists({ ...scope, name }),
    ]);
    if (!network) return badRequest(res, "Network not found in this project");
    if (network.availability_zone !== availability_zone) {
      return badRequest(res, "The network isn't in the selected availability zone");
    }
    if (!keypair) return badRequest(res, "Keypair not found in this project");
    if (securityGroupCount !== securitygroup_ids.length) {
      return badRequest(res, "Security group not found in this project");
    }
    if (nameTaken) return badRequest(res, "An instance with this name already exists");

    // Next free address in the network
    const usedIps = (await Instance.find({ ...scope, network_id }, { ip: 1 })).map((i) => i.ip);
    const ip = pickIp(network.cidr, usedIps);

    const instanceCreate = await createWithUniqueId((instance_id) =>
      Instance.create({
        instance_id,
        account_id,
        project_id,
        name,
        status: "Running",
        os: `${image.name} ${image.version}`,
        ip,
        cpu: `${flavor.vcpus} vCPU`,
        ram: `${flavor.ram_gb} GB`,
        disk: `${flavor.disk_gb} GB`,
        network: network.name,
        keypair: keypair.name,
        availability_zone,
        flavor_id,
        image_id,
        network_id,
        keypair_id,
        securitygroup_ids,
      }),
    );
    // Start billing it (hourly flavor amount from the billamounts collection)
    try {
      await addBillingLine(account_id, "instance", {
        instance_id: instanceCreate.instance_id,
        name,
        project_id,
        os_name: instanceCreate.os,
        flavor_id: flavor.flavor_id,
        flavor_name: flavor.name,
        zone: availability_zone,
        flavor_amount: flavor.amount,
        status: instanceCreate.status,
      });
    } catch (billingError) {
      await Instance.deleteOne({ instance_id: instanceCreate.instance_id });
      throw billingError;
    }
    res.status(200).json({
      data: instanceCreate,
      message: "Created Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.getInstance = async function (req, res, next) {
  try {
    let { account_id, project_id, instance_id } = req.params;
    const instanceGet = await Instance.findOne({ account_id, project_id, instance_id });
    if (!instanceGet) {
      return res.status(404).json({
        data: {},
        message: "Not Found",
      });
    }
    res.status(200).json({
      data: instanceGet,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteInstance = async function (req, res, next) {
  try {
    let { account_id, project_id, instance_id } = req.params;
    const instanceDelete = await Instance.deleteOne({
      account_id,
      project_id,
      instance_id,
    });
    // Its volumes are detached, not deleted
    if (instanceDelete.deletedCount) {
      // Charge the minutes since the last full hour and close the billing line
      await settleBillingLine(account_id, "instance", instance_id, { deleted: true });
      await Volume.updateMany(
        { account_id, project_id, attached_to: instance_id },
        { status: "Available", attached_to: "", device: "" },
      );
    }
    res.status(200).json({
      data: instanceDelete,
      message: "Deleted Successfully",
    });
  } catch (error) {
    next(error);
  }
};
