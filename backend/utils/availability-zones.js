// Availability zones networks and instances can be placed in, served by the zones API
const AVAILABILITY_ZONES = [
  { zone_id: "az-1a", name: "Zone A", region: "Chennai", description: "Primary zone" },
  { zone_id: "az-1b", name: "Zone B", region: "Chennai", description: "Secondary zone" },
  { zone_id: "az-1c", name: "Zone C", region: "Chennai", description: "Disaster recovery zone" },
];

const findZone = (zone_id) => AVAILABILITY_ZONES.find((z) => z.zone_id === zone_id);

module.exports = { AVAILABILITY_ZONES, findZone };
