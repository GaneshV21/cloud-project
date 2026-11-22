const { verifyToken } = require("../utils/jwt");
const SubUser = require("../models/SubUser");

// Token must be valid and issued for the account in the URL (:account_id).
// Sets req.auth = { account_id, user_id, is_superuser } — user_id is the
// root user's user_id, or the sub-user's subuser_id.
const AuthMiddleWare = (req, res, next) => {
  // Node lowercases incoming header names
  let token = req.headers["x-auth-header"];
  let account_id = req.params.account_id;
  if (!token) {
    return next({ status: 401, message: "UnAuthourized User" });
  }
  let verify = verifyToken(token);
  let payload = verify?.decoded;
  if (!verify.valid || !payload?.account_id || payload.account_id !== account_id) {
    return next({
      status: 401,
      message: "Token is Expired or UnAuthourized User",
    });
  }
  req.auth = {
    account_id,
    user_id: payload.user_id,
    is_superuser: payload.is_superuser === true,
  };
  next();
};

const forbidden = (res, message) => res.status(403).json({ data: {}, message });

// IAM and project management: the account's root user only
const SuperUserOnly = (req, res, next) => {
  if (req.auth?.is_superuser) return next();
  return forbidden(res, "You are not allowed to access this");
};

const MODULE_LABELS = {
  instance: "instances",
  keypair: "keypairs",
  network: "networks",
  security_group: "security groups",
  volume: "volumes",
};

// Sub-users need "<module>:<action>" in their role for the project in the URL.
// The root user has every permission.
const requirePermission = (module, action) => async (req, res, next) => {
  try {
    if (req.auth?.is_superuser) return next();
    const subUser = await SubUser.findOne(
      { account_id: req.auth.account_id, subuser_id: req.auth.user_id, status: "Active" },
      { project_roles: 1 },
    );
    if (!subUser) return next({ status: 401, message: "Token is Expired or UnAuthourized User" });
    const role = subUser.project_roles.find((r) => r.project_id === req.params.project_id);
    if (!role) return res.status(404).json({ data: {}, message: "Project Not Found" });
    if (!role.permissions.includes(`${module}:${action}`)) {
      return forbidden(res, `You are not allowed to ${action} ${MODULE_LABELS[module]}`);
    }
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { AuthMiddleWare, SuperUserOnly, requirePermission };
