// Volume types offered when creating a volume, served by the types API.
// Sizes are in GB.
const MIN_VOLUME_SIZE = 1;

const VOLUME_TYPES = [
  {
    type_id: "standard",
    name: "Standard HDD",
    description: "Low-cost storage for backups and infrequent access",
    iops: "Up to 500 IOPS",
    max_size_gb: 4096,
  },
  {
    type_id: "ssd",
    name: "General SSD",
    description: "Balanced performance for most workloads",
    iops: "Up to 3,000 IOPS",
    max_size_gb: 2048,
  },
  {
    type_id: "nvme",
    name: "High-IOPS NVMe",
    description: "Low latency for databases and busy applications",
    iops: "Up to 16,000 IOPS",
    max_size_gb: 1024,
  },
];

const findVolumeType = (type_id) => VOLUME_TYPES.find((t) => t.type_id === type_id);

// Linux device names given to attached volumes; vda is the instance's boot disk
const DEVICE_LETTERS = "bcdefghijklmnopqrstuvwxyz".split("");
const pickDevice = (usedDevices = []) =>
  DEVICE_LETTERS.map((l) => `/dev/vd${l}`).find((d) => !usedDevices.includes(d)) ?? "";

module.exports = { MIN_VOLUME_SIZE, VOLUME_TYPES, findVolumeType, pickDevice };
