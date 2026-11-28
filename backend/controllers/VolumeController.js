const Volume = require("../models/Volume");
const Instance = require("../models/Instance");
const { createWithUniqueId } = require("../utils/generate-id");
const { findUserProject, projectNotFound } = require("../utils/project-access");
const { QUOTAS, quotaExceeded } = require("../utils/quotas");
const { findZone } = require("../utils/availability-zones");
const { MIN_VOLUME_SIZE, pickDevice } = require("../utils/volume-options");
const { listVolumeTypes, findVolumeType } = require("../utils/bill-amounts");
const { addBillingLine, settleBillingLine } = require("../utils/resource-billing");

const volumeAmount = (size, type) => Math.round(size * (type.amount || 0) * 100) / 100;

// Letters, numbers, dots, dashes and underscores; starts with a letter or number
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;
const NAME_MESSAGE =
  "Name must be 1-63 letters, numbers, dots, dashes or underscores, starting with a letter or number";
const MAX_DESCRIPTION = 200;

const badRequest = (res, message) => res.status(400).json({ data: {}, message });
const volumeNotFound = (res) => res.status(404).json({ data: {}, message: "Volume Not Found" });

// Whole number of GB within the type's limits, or an error message
const checkSize = (size, type) => {
  if (!Number.isInteger(size)) return "Size must be a whole number of GB";
  if (size < MIN_VOLUME_SIZE || size > type.max_size_gb) {
    return `${type.name} volumes can be ${MIN_VOLUME_SIZE}-${type.max_size_gb} GB`;
  }
  return "";
};

// The instance must be in the same project and zone as the volume.
// Returns { instance, device } or { error }.
const prepareAttach = async (scope, instance_id, availability_zone) => {
  const instance = await Instance.findOne({ ...scope, instance_id }, { instance_id: 1, name: 1, availability_zone: 1 });
  if (!instance) return { error: "Instance not found in this project" };
  if (instance.availability_zone !== availability_zone) {
    return { error: `${instance.name} isn't in the volume's availability zone` };
  }
  const attached = await Volume.find({ ...scope, attached_to: instance_id }, { device: 1 });
  const device = pickDevice(attached.map((v) => v.device));
  if (!device) return { error: `${instance.name} can't take more volumes` };
  return { instance, device };
};

// Adds the attached instance's name for display
const withInstanceNames = async (scope, volumes) => {
  const ids = volumes.map((v) => v.attached_to).filter(Boolean);
  const instances = ids.length
    ? await Instance.find({ ...scope, instance_id: { $in: ids } }, { instance_id: 1, name: 1 })
    : [];
  const nameById = Object.fromEntries(instances.map((i) => [i.instance_id, i.name]));
  return volumes.map((v) => ({
    ...v.toJSON(),
    attached_to_name: v.attached_to ? nameById[v.attached_to] ?? "" : "",
  }));
};

exports.listVolumeTypes = async function (req, res, next) {
  try {
    res.status(200).json({ data: await listVolumeTypes(), message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};

exports.listVolume = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    const scope = { account_id, project_id };
    const volumeList = await Volume.find(scope, { __v: 0 }).sort({ createdAt: 1 });
    res.status(200).json({
      data: await withInstanceNames(scope, volumeList),
      quota: QUOTAS.volumes,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.createVolume = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    const scope = { account_id, project_id };
    if ((await Volume.countDocuments(scope)) >= QUOTAS.volumes) {
      return quotaExceeded(res, `a project can have up to ${QUOTAS.volumes} volumes.`);
    }

    const name = req.body.name?.trim();
    const description = (req.body.description ?? "").trim();
    const { volume_type, availability_zone, attached_to } = req.body;
    const size = Number(req.body.size);
    if (!name || !NAME_REGEX.test(name)) return badRequest(res, NAME_MESSAGE);
    if (description.length > MAX_DESCRIPTION) {
      return badRequest(res, `Description can be up to ${MAX_DESCRIPTION} characters`);
    }
    const type = await findVolumeType(volume_type);
    if (!type) return badRequest(res, "Select a volume type");
    const sizeError = checkSize(size, type);
    if (sizeError) return badRequest(res, sizeError);
    if (!findZone(availability_zone)) return badRequest(res, "Select an availability zone");
    if (await Volume.exists({ ...scope, name })) {
      return badRequest(res, "A volume with this name already exists");
    }

    // Optionally attach straight away
    let attachment = { status: "Available", attached_to: "", device: "" };
    if (attached_to) {
      const { device, error } = await prepareAttach(scope, attached_to, availability_zone);
      if (error) return badRequest(res, error);
      attachment = { status: "In-use", attached_to, device };
    }

    const volumeCreate = await createWithUniqueId((volume_id) =>
      Volume.create({
        volume_id,
        ...scope,
        name,
        description,
        volume_type,
        size,
        availability_zone,
        ...attachment,
      }),
    );
    // Start billing it: size × the type's hourly per-GB amount from the billamounts collection
    try {
      await addBillingLine(account_id, "volume", {
        volume_id: volumeCreate.volume_id,
        name,
        project_id,
        zone: availability_zone,
        volume_type,
        volume_size: size,
        amount: volumeAmount(size, type),
        status: volumeCreate.status,
      });
    } catch (billingError) {
      await Volume.deleteOne({ volume_id: volumeCreate.volume_id });
      throw billingError;
    }
    res.status(200).json({
      data: volumeCreate,
      message: "Created Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.getVolume = async function (req, res, next) {
  try {
    let { account_id, project_id, volume_id } = req.params;
    const volumeGet = await Volume.findOne({ account_id, project_id, volume_id });
    if (!volumeGet) {
      return res.status(404).json({
        data: {},
        message: "Not Found",
      });
    }
    res.status(200).json({
      data: volumeGet,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Edit: only the name and description change here
exports.updateVolume = async function (req, res, next) {
  try {
    let { account_id, project_id, volume_id } = req.params;
    const scope = { account_id, project_id };
    const name = req.body.name?.trim();
    const description = (req.body.description ?? "").trim();
    if (!name || !NAME_REGEX.test(name)) return badRequest(res, NAME_MESSAGE);
    if (description.length > MAX_DESCRIPTION) {
      return badRequest(res, `Description can be up to ${MAX_DESCRIPTION} characters`);
    }
    if (await Volume.exists({ ...scope, name, volume_id: { $ne: volume_id } })) {
      return badRequest(res, "A volume with this name already exists");
    }
    const volumeUpdate = await Volume.findOneAndUpdate(
      { ...scope, volume_id },
      { name, description },
      { new: true },
    );
    if (!volumeUpdate) return volumeNotFound(res);
    res.status(200).json({
      data: volumeUpdate,
      message: "Updated Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Body: { size } — the new size in GB, bigger than the current one
exports.extendVolume = async function (req, res, next) {
  try {
    let { account_id, project_id, volume_id } = req.params;
    const volume = await Volume.findOne({ account_id, project_id, volume_id });
    if (!volume) return volumeNotFound(res);
    const size = Number(req.body.size);
    const type = await findVolumeType(volume.volume_type);
    if (!type) return badRequest(res, "This volume's type is no longer available");
    if (Number.isInteger(size) && size <= volume.size) {
      return badRequest(res, `New size must be more than the current ${volume.size} GB`);
    }
    const sizeError = checkSize(size, type);
    if (sizeError) return badRequest(res, sizeError);
    // Bill the time so far at the old size, then continue at the new size's price
    await settleBillingLine(account_id, "volume", volume_id, {
      set: { volume_size: size, amount: volumeAmount(size, type) },
    });
    volume.size = size;
    await volume.save();
    res.status(200).json({
      data: volume,
      message: "Volume Extended Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Body: { instance_id }
exports.attachVolume = async function (req, res, next) {
  try {
    let { account_id, project_id, volume_id } = req.params;
    const scope = { account_id, project_id };
    const volume = await Volume.findOne({ ...scope, volume_id });
    if (!volume) return volumeNotFound(res);
    if (volume.attached_to) return badRequest(res, "Detach the volume before attaching it again");
    const { instance, device, error } = await prepareAttach(
      scope,
      req.body.instance_id,
      volume.availability_zone,
    );
    if (error) return badRequest(res, error);
    Object.assign(volume, { status: "In-use", attached_to: instance.instance_id, device });
    await volume.save();
    res.status(200).json({
      data: volume,
      message: `Attached to ${instance.name} as ${device}`,
    });
  } catch (error) {
    next(error);
  }
};

exports.detachVolume = async function (req, res, next) {
  try {
    let { account_id, project_id, volume_id } = req.params;
    const volume = await Volume.findOne({ account_id, project_id, volume_id });
    if (!volume) return volumeNotFound(res);
    if (!volume.attached_to) return badRequest(res, "The volume isn't attached");
    Object.assign(volume, { status: "Available", attached_to: "", device: "" });
    await volume.save();
    res.status(200).json({
      data: volume,
      message: "Volume Detached Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteVolume = async function (req, res, next) {
  try {
    let { account_id, project_id, volume_id } = req.params;
    const volume = await Volume.findOne({ account_id, project_id, volume_id });
    if (!volume) return volumeNotFound(res);
    if (volume.attached_to) {
      return badRequest(res, "Detach the volume from its instance before deleting it");
    }
    const volumeDelete = await Volume.deleteOne({ account_id, project_id, volume_id });
    if (volumeDelete.deletedCount) {
      await settleBillingLine(account_id, "volume", volume_id, { deleted: true });
    }
    res.status(200).json({
      data: volumeDelete,
      message: "Deleted Successfully",
    });
  } catch (error) {
    next(error);
  }
};
