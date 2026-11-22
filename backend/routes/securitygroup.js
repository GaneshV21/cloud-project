const express = require("express");
const router = express.Router();
const SecurityGroupController = require("../controllers/SecurityGroupController");
const SecurityGroupRuleController = require("../controllers/SecurityGroupRuleController");
const { AuthMiddleWare, requirePermission } = require("../middlewares/AuthMiddleWare");

router.get(
  "/list/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("security_group", "read"),
  SecurityGroupController.listSecurityGroup,
);
router.post(
  "/create/:account_id/:project_id",
  AuthMiddleWare,
  requirePermission("security_group", "create"),
  SecurityGroupController.createSecurityGroup,
);
router.get(
  "/get/:account_id/:project_id/:securitygroup_id",
  AuthMiddleWare,
  requirePermission("security_group", "read"),
  SecurityGroupController.getSecurityGroup,
);
router.put(
  "/update/:account_id/:project_id/:securitygroup_id",
  AuthMiddleWare,
  requirePermission("security_group", "update"),
  SecurityGroupController.updateSecurityGroup,
);
router.delete(
  "/delete/:account_id/:project_id/:securitygroup_id",
  AuthMiddleWare,
  requirePermission("security_group", "delete"),
  SecurityGroupController.deleteSecurityGroup,
);

// Rule options
router.get(
  "/rule/types/:account_id",
  AuthMiddleWare,
  SecurityGroupRuleController.listRuleTypes,
);
router.get(
  "/rule/protocols/:account_id",
  AuthMiddleWare,
  SecurityGroupRuleController.listRuleProtocols,
);

// Rules of a security group
router.get(
  "/rule/list/:account_id/:project_id/:securitygroup_id",
  AuthMiddleWare,
  requirePermission("security_group", "read"),
  SecurityGroupRuleController.listRule,
);
router.post(
  "/rule/create/:account_id/:project_id/:securitygroup_id",
  AuthMiddleWare,
  requirePermission("security_group", "update"),
  SecurityGroupRuleController.createRule,
);
router.put(
  "/rule/update/:account_id/:project_id/:securitygroup_id/:security_group_rule_id",
  AuthMiddleWare,
  requirePermission("security_group", "update"),
  SecurityGroupRuleController.updateRule,
);
router.delete(
  "/rule/delete/:account_id/:project_id/:securitygroup_id/:security_group_rule_id",
  AuthMiddleWare,
  requirePermission("security_group", "update"),
  SecurityGroupRuleController.deleteRule,
);

module.exports = router;
