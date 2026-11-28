const BillAmount = require("../models/BillAmount");
const { getOrSet, invalidate } = require("./cache");
const { FLAVORS } = require("./instance-options");
const { VOLUME_TYPES } = require("./volume-options");

// Starting prices written to the billamounts collection the first time the app runs.
// After that the database is the source of truth, so prices can be changed there.
// All amounts are per HOUR (billed hourly by utils/resource-billing.js).
const DEFAULT_FLAVOR_AMOUNTS = {
  "flv-gp-micro": 5,
  "flv-gp-small": 10,
  "flv-gp-medium": 20,
  "flv-gp-large": 40,
  "flv-co-large": 35,
  "flv-co-xlarge": 70,
  "flv-mo-large": 45,
  "flv-mo-xlarge": 90,
};
// Per GB per hour
const DEFAULT_VOLUME_AMOUNTS = { standard: 1, ssd: 2, nvme: 4 };
const DEFAULT_NETWORK_AMOUNT = 5;

// Creates the billamounts document if missing, and adds any flavor or volume type
// that isn't in it yet. Existing entries (and their amounts) are left alone.
const seedBillAmounts = async () => {
  const doc = (await BillAmount.findOne()) ?? new BillAmount();
  const flavorIds = new Set(doc.flavor.map((f) => f.flavor_id));
  const typeIds = new Set(doc.volume.map((v) => v.type_id));

  FLAVORS.filter((f) => !flavorIds.has(f.flavor_id)).forEach((f) =>
    doc.flavor.push({ ...f, amount: DEFAULT_FLAVOR_AMOUNTS[f.flavor_id] ?? 0 }),
  );
  VOLUME_TYPES.filter((t) => !typeIds.has(t.type_id)).forEach((t) =>
    doc.volume.push({ ...t, amount: DEFAULT_VOLUME_AMOUNTS[t.type_id] ?? 0 }),
  );
  if (!doc.network.length) doc.network.push({ name: "Network", amount: DEFAULT_NETWORK_AMOUNT });
  // Write billing_unit to documents created before it existed
  if (doc.$isDefault("billing_unit")) doc.markModified("billing_unit");

  if (doc.isNew || doc.isModified()) {
    await doc.save();
    // The price list changed: don't serve the old one from the cache
    await invalidate(...Object.values(CACHE_KEYS));
  }
};

const getBillAmounts = async () => (await BillAmount.findOne().lean()) ?? { flavor: [], network: [], volume: [] };

const getFlavors = async () => (await getBillAmounts()).flavor;
const getVolumeTypes = async () => (await getBillAmounts()).volume;
// The network charge ({ name, amount }), or an amount of 0 if none is set
const getNetworkAmount = async () =>
  (await getBillAmounts()).network?.[0] ?? { name: "Network", amount: 0 };
const findFlavor = async (flavor_id) => (await getFlavors()).find((f) => f.flavor_id === flavor_id);
const findVolumeType = async (type_id) => (await getVolumeTypes()).find((t) => t.type_id === type_id);

// Cached copies for the list APIs (flavors, volume types, network price), kept in Redis
const CACHE_TTL_SECONDS = 5 * 60;
const CACHE_KEYS = {
  flavors: "billamounts:flavors",
  volumeTypes: "billamounts:volume_types",
  network: "billamounts:network",
};
const listFlavors = () => getOrSet(CACHE_KEYS.flavors, CACHE_TTL_SECONDS, getFlavors);
const listVolumeTypes = () => getOrSet(CACHE_KEYS.volumeTypes, CACHE_TTL_SECONDS, getVolumeTypes);
const listNetworkAmount = () => getOrSet(CACHE_KEYS.network, CACHE_TTL_SECONDS, getNetworkAmount);

module.exports = {
  seedBillAmounts,
  getBillAmounts,
  getFlavors,
  getVolumeTypes,
  getNetworkAmount,
  findFlavor,
  findVolumeType,
  listFlavors,
  listVolumeTypes,
  listNetworkAmount,
  CACHE_KEYS,
};
