const ActivityLog = require("../models/ActivityLog");

// URL segment -> module stored in the log
const MODULES = {
  project: "project",
  subuser: "user",
  instance: "instance",
  keypair: "keypair",
  network: "network",
  securitygroup: "security_group",
  volume: "volume",
  profile: "profile",
};

const MODULE_LABELS = {
  project: "project",
  user: "user",
  instance: "instance",
  keypair: "keypair",
  network: "network",
  security_group: "security group",
  security_group_rule: "security group rule",
  volume: "volume",
};

// Route action -> [category, verb]
const ACTIONS = {
  create: ["create", "Created"],
  update: ["update", "Updated"],
  delete: ["delete", "Deleted"],
  extend: ["update", "Extended"],
  attach: ["update", "Attached"],
  detach: ["update", "Detached"],
  "manage-user": ["update", "Updated project access for"],
  select: ["access", "Switched to project"],
  "change-password": ["security", "Changed password"],
};

// Route params / response fields that identify the resource
const ID_FIELDS = [
  "security_group_rule_id",
  "securitygroup_id",
  "instance_id",
  "keypair_id",
  "network_id",
  "volume_id",
  "subuser_id",
  "project_id",
];

// Caller's address, without the IPv6 prefix Node adds to IPv4 addresses
const clientIp = (req) => {
  const raw =
    String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "";
  if (raw === "::1") return "127.0.0.1";
  return raw.replace(/^::ffff:/, "");
};

// Never lets a logging problem break the request that triggered it
const logActivity = (entry) =>
  ActivityLog.create(entry).catch((error) => console.error("Activity log failed:", error.message));

const buildMessage = (module, action, verb, name) => {
  if (module === "profile" && action === "update") return "Updated profile information";
  if (action === "change-password") return verb;
  if (action === "select" || action === "manage-user") return `${verb} ${name || ""}`.trim();
  const label = MODULE_LABELS[module] ?? module;
  return `${verb} ${label}${name ? ` ${name}` : ""}`;
};

// Global middleware: after any successful create / update / delete route, writes a log
// entry for the logged-in person (req.auth, set by AuthMiddleWare on the route).
const activityLogger = (req, res, next) => {
  if (!["POST", "PUT", "DELETE"].includes(req.method)) return next();
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const auth = req.auth;
      if (auth && res.statusCode < 400) {
        // e.g. /instance/create/<account>/<project> or /securitygroup/rule/update/...
        const segments = req.originalUrl.split("?")[0].split("/").filter(Boolean);
        const isRule = segments[0] === "securitygroup" && segments[1] === "rule";
        const module = isRule ? "security_group_rule" : MODULES[segments[0]];
        const action = isRule ? segments[2] : segments[1];
        const known = module && ACTIONS[action];
        if (known) {
          const [category, verb] = known;
          const data = body?.data && typeof body.data === "object" ? body.data : {};
          const params = req.params ?? {};
          const idField = ID_FIELDS.find((f) => params[f] || data[f]);
          const name = String(data.name ?? req.body?.name ?? "").trim();
          logActivity({
            account_id: auth.account_id,
            actor_id: auth.user_id,
            is_superuser: auth.is_superuser,
            category,
            module,
            action,
            resource_id: idField ? params[idField] || data[idField] : "",
            resource_name: name,
            project_id: params.project_id || (module === "project" ? data.project_id : "") || "",
            message: buildMessage(module, action, verb, name),
            ip: clientIp(req),
          });
        }
      }
    } catch (error) {
      console.error("Activity log failed:", error.message);
    }
    return originalJson(body);
  };
  next();
};

module.exports = { activityLogger, logActivity, clientIp };
