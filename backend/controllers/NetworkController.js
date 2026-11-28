const Network = require("../models/Network");
const Instance = require("../models/Instance");
const { createWithUniqueId } = require("../utils/generate-id");
const { findUserProject, projectNotFound } = require("../utils/project-access");
const { QUOTAS, quotaExceeded } = require("../utils/quotas");
const { AVAILABILITY_ZONES, findZone } = require("../utils/availability-zones");
const { getNetworkAmount, listNetworkAmount } = require("../utils/bill-amounts");
const { addBillingLine, settleBillingLine } = require("../utils/resource-billing");

// Letters, numbers, dots, dashes and underscores; starts with a letter or number
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;
const MIN_PREFIX = 16;
const MAX_PREFIX = 28;

// Private IPv4 ranges a network may use
const PRIVATE_RANGES = [
  ["10.0.0.0", 8],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
];

const toNumber = (ip) => ip.split(".").reduce((n, part) => ((n << 8) | Number(part)) >>> 0, 0);
const toIp = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
const maskOf = (prefix) => (prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0);

// "10.0.0.0/24" -> { ip, start, end, prefix }, or null when it isn't IPv4 CIDR
const parseCidr = (cidr) => {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(cidr ?? "");
  if (!match) return null;
  const parts = match.slice(1, 5).map(Number);
  const prefix = Number(match[5]);
  if (parts.some((n) => n > 255) || prefix > 32) return null;
  const ip = toNumber(parts.join("."));
  const start = (ip & maskOf(prefix)) >>> 0;
  return { ip, start, end: (start + 2 ** (32 - prefix) - 1) >>> 0, prefix };
};

const inRange = ({ start, end }, [base, prefix]) => {
  const range = parseCidr(`${base}/${prefix}`);
  return start >= range.start && end <= range.end;
};

// Returns an error message, or "" when the CIDR is usable
const checkCidr = (cidr, parsed) => {
  if (!parsed) return "Enter an IPv4 CIDR range, e.g. 10.0.0.0/24";
  if (parsed.prefix < MIN_PREFIX || parsed.prefix > MAX_PREFIX) {
    return `The prefix must be between /${MIN_PREFIX} and /${MAX_PREFIX}`;
  }
  if (parsed.ip !== parsed.start) {
    return `${cidr} isn't the start of its range. Did you mean ${toIp(parsed.start)}/${parsed.prefix}?`;
  }
  if (!PRIVATE_RANGES.some((range) => inRange(parsed, range))) {
    return "Use a private range: 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16";
  }
  return "";
};

const badRequest = (res, message) => res.status(400).json({ data: {}, message });

exports.listZones = async function (req, res, next) {
  try {
    res.status(200).json({ data: AVAILABILITY_ZONES, message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};

// Price of one network, from the billamounts collection
exports.getNetworkAmount = async function (req, res, next) {
  try {
    const { name, amount } = await listNetworkAmount();
    res.status(200).json({ data: { name, amount }, message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};

exports.listNetwork = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    const networkList = await Network.find({ account_id, project_id }).sort({ createdAt: 1 });
    res.status(200).json({
      data: networkList,
      quota: QUOTAS.networks,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.createNetwork = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    if ((await Network.countDocuments({ account_id, project_id })) >= QUOTAS.networks) {
      return quotaExceeded(res, `a project can have up to ${QUOTAS.networks} networks.`);
    }

    const name = req.body.name?.trim();
    const cidr = req.body.cidr?.trim();
    const { availability_zone } = req.body;
    if (!name || !NAME_REGEX.test(name)) {
      return badRequest(
        res,
        "Name must be 1-63 letters, numbers, dots, dashes or underscores, starting with a letter or number",
      );
    }
    if (!findZone(availability_zone)) return badRequest(res, "Select an availability zone");
    const parsed = parseCidr(cidr);
    const cidrError = checkCidr(cidr, parsed);
    if (cidrError) return badRequest(res, cidrError);

    // Names are unique in the project, and ranges can't overlap
    const existing = await Network.find({ account_id, project_id }, { name: 1, cidr: 1 });
    if (existing.some((n) => n.name?.toLowerCase() === name.toLowerCase())) {
      return badRequest(res, "A network with this name already exists");
    }
    const overlap = existing.find((n) => {
      const other = parseCidr(n.cidr);
      return other && parsed.start <= other.end && other.start <= parsed.end;
    });
    if (overlap) {
      return badRequest(res, `${cidr} overlaps ${overlap.name} (${overlap.cidr})`);
    }

    const networkCreate = await createWithUniqueId((network_id) =>
      Network.create({
        network_id,
        account_id,
        project_id,
        name,
        cidr,
        availability_zone,
        status: "Active",
        // First usable address in the range
        gatewayip: toIp(parsed.start + 1),
      }),
    );
    // Start billing it (hourly network amount from the billamounts collection)
    try {
      const { amount } = await getNetworkAmount();
      await addBillingLine(account_id, "network", {
        network_id: networkCreate.network_id,
        name,
        project_id,
        zone: availability_zone,
        amount,
        status: networkCreate.status,
      });
    } catch (billingError) {
      await Network.deleteOne({ network_id: networkCreate.network_id });
      throw billingError;
    }
    res.status(200).json({
      data: networkCreate,
      message: "Created Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.getNetwork = async function (req, res, next) {
  try {
    let { account_id, project_id, network_id } = req.params;
    const networkGet = await Network.findOne({ account_id, project_id, network_id });
    if (!networkGet) {
      return res.status(404).json({
        data: {},
        message: "Not Found",
      });
    }
    res.status(200).json({
      data: networkGet,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteNetwork = async function (req, res, next) {
  try {
    let { account_id, project_id, network_id } = req.params;
    const network = await Network.findOne({ account_id, project_id, network_id });
    if (!network) {
      return res.status(404).json({
        data: {},
        message: "Network Not Found",
      });
    }
    // Instances on the network have to go first
    const instances = await Instance.find({ account_id, project_id, network_id }, { name: 1 });
    if (instances.length) {
      const names = instances.map((i) => i.name);
      return res.status(400).json({
        data: { instances: names },
        message: `${network.name} is used by ${names.length} instance${
          names.length === 1 ? "" : "s"
        } (${names.join(", ")}). Delete them first.`,
      });
    }
    const networkDelete = await Network.deleteOne({ account_id, project_id, network_id });
    if (networkDelete.deletedCount) {
      await settleBillingLine(account_id, "network", network_id, { deleted: true });
    }
    res.status(200).json({
      data: networkDelete,
      message: "Deleted Successfully",
    });
  } catch (error) {
    next(error);
  }
};
