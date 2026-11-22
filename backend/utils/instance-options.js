const FLAVORS = [
  { flavor_id: "flv-gp-micro", name: "gp.micro", category: "General purpose", vcpus: 1, ram_gb: 1, disk_gb: 20 },
  { flavor_id: "flv-gp-small", name: "gp.small", category: "General purpose", vcpus: 1, ram_gb: 2, disk_gb: 40 },
  { flavor_id: "flv-gp-medium", name: "gp.medium", category: "General purpose", vcpus: 2, ram_gb: 4, disk_gb: 60 },
  { flavor_id: "flv-gp-large", name: "gp.large", category: "General purpose", vcpus: 4, ram_gb: 8, disk_gb: 80 },
  { flavor_id: "flv-co-large", name: "co.large", category: "Compute optimized", vcpus: 4, ram_gb: 4, disk_gb: 60 },
  { flavor_id: "flv-co-xlarge", name: "co.xlarge", category: "Compute optimized", vcpus: 8, ram_gb: 8, disk_gb: 100 },
  { flavor_id: "flv-mo-large", name: "mo.large", category: "Memory optimized", vcpus: 2, ram_gb: 16, disk_gb: 80 },
  { flavor_id: "flv-mo-xlarge", name: "mo.xlarge", category: "Memory optimized", vcpus: 4, ram_gb: 32, disk_gb: 120 },
];

const IMAGES = [
  { image_id: "img-ubuntu-2404", name: "Ubuntu", family: "ubuntu", version: "24.04 LTS", size_gb: 2.5, min_disk_gb: 10 },
  { image_id: "img-ubuntu-2204", name: "Ubuntu", family: "ubuntu", version: "22.04 LTS", size_gb: 2.2, min_disk_gb: 10 },
  { image_id: "img-debian-12", name: "Debian", family: "debian", version: "12 (Bookworm)", size_gb: 1.8, min_disk_gb: 10 },
  { image_id: "img-rocky-9", name: "Rocky Linux", family: "rocky", version: "9.4", size_gb: 2.1, min_disk_gb: 10 },
  { image_id: "img-alma-9", name: "AlmaLinux", family: "alma", version: "9.4", size_gb: 2.0, min_disk_gb: 10 },
  { image_id: "img-centos-s9", name: "CentOS Stream", family: "centos", version: "9", size_gb: 2.3, min_disk_gb: 10 },
  { image_id: "img-fedora-40", name: "Fedora", family: "fedora", version: "40", size_gb: 2.4, min_disk_gb: 15 },
  { image_id: "img-windows-2022", name: "Windows Server", family: "windows", version: "2022 Datacenter", size_gb: 18, min_disk_gb: 60 },
];

const findFlavor = (flavor_id) => FLAVORS.find((f) => f.flavor_id === flavor_id);
const findImage = (image_id) => IMAGES.find((i) => i.image_id === image_id);

const pickIp = (cidr, usedIps = []) => {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(cidr ?? "");
  if (!match) return "";
  const [a, b, c, d, prefix] = match.slice(1).map(Number);
  if (prefix > 30) return "";
  const size = 2 ** (32 - prefix);
  const base = (((a << 24) | (b << 16) | (c << 8) | d) & ~(size - 1)) >>> 0;
  const used = new Set(usedIps);
  for (let offset = 2; offset < size - 1; offset++) {
    const n = (base + offset) >>> 0;
    const ip = [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
    if (!used.has(ip)) return ip;
  }
  return "";
};

module.exports = { FLAVORS, IMAGES, findFlavor, findImage, pickIp };
