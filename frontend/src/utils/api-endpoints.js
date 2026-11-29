// Backend base URL from .env (REACT_APP_API_URL), without a trailing slash
const URL = (process.env.REACT_APP_API_URL || "").replace(/\/+$/, "");
console.log("🚀 ~ URL:", URL)
export const SIGNUP = `${URL}/auth/signup`;
export const LOGIN = `${URL}/auth/login`;
// Sub-user login: account ID + email + password
export const SUBUSER_LOGIN = `${URL}/auth/subuser/login`;

// Projects
export const PROJECT_LIST = (accountId) => `${URL}/project/list/${accountId}`;
export const PROJECT_CREATE = (accountId) => `${URL}/project/create/${accountId}`;
export const PROJECT_UPDATE = (accountId, projectId) =>
  `${URL}/project/update/${accountId}/${projectId}`;
export const PROJECT_DELETE = (accountId, projectId) =>
  `${URL}/project/delete/${accountId}/${projectId}`;
export const PROJECT_SELECT = (accountId, projectId) =>
  `${URL}/project/select/${accountId}/${projectId}`;
export const PROJECT_SUMMARY = (accountId, projectId) =>
  `${URL}/project/summary/${accountId}/${projectId}`;

// Instances
export const INSTANCE_LIST = (accountId, projectId) =>
  `${URL}/instance/list/${accountId}/${projectId}`;
export const INSTANCE_CREATE = (accountId, projectId) =>
  `${URL}/instance/create/${accountId}/${projectId}`;
export const INSTANCE_DELETE = (accountId, projectId, instanceId) =>
  `${URL}/instance/delete/${accountId}/${projectId}/${instanceId}`;
// Options for the create instance form
export const INSTANCE_FLAVORS = (accountId) => `${URL}/instance/flavors/${accountId}`;
export const INSTANCE_IMAGES = (accountId) => `${URL}/instance/images/${accountId}`;
// Instance actions (PUT): action is resize | reboot | shutoff | start | security-groups
export const INSTANCE_ACTION = (action, accountId, projectId, instanceId) =>
  `${URL}/instance/${action}/${accountId}/${projectId}/${instanceId}`;
export const INSTANCE_CONSOLE = (accountId, projectId, instanceId) =>
  `${URL}/instance/console/${accountId}/${projectId}/${instanceId}`;

// Networks
export const NETWORK_LIST = (accountId, projectId) =>
  `${URL}/network/list/${accountId}/${projectId}`;
export const NETWORK_CREATE = (accountId, projectId) =>
  `${URL}/network/create/${accountId}/${projectId}`;
export const NETWORK_DELETE = (accountId, projectId, networkId) =>
  `${URL}/network/delete/${accountId}/${projectId}/${networkId}`;
// Availability zones for networks and instances
export const NETWORK_ZONES = (accountId) => `${URL}/network/zones/${accountId}`;
// Price of one network
export const NETWORK_AMOUNT = (accountId) => `${URL}/network/amount/${accountId}`;

// Security groups
export const SECURITY_GROUP_LIST = (accountId, projectId) =>
  `${URL}/securitygroup/list/${accountId}/${projectId}`;

// Keypairs
export const KEYPAIR_LIST = (accountId, projectId) =>
  `${URL}/keypair/list/${accountId}/${projectId}`;
export const KEYPAIR_CREATE = (accountId, projectId) =>
  `${URL}/keypair/create/${accountId}/${projectId}`;
export const KEYPAIR_DELETE = (accountId, projectId, keypairId) =>
  `${URL}/keypair/delete/${accountId}/${projectId}/${keypairId}`;

// Volumes
export const VOLUME_LIST = (accountId, projectId) =>
  `${URL}/volume/list/${accountId}/${projectId}`;
export const VOLUME_CREATE = (accountId, projectId) =>
  `${URL}/volume/create/${accountId}/${projectId}`;
export const VOLUME_UPDATE = (accountId, projectId, volumeId) =>
  `${URL}/volume/update/${accountId}/${projectId}/${volumeId}`;
export const VOLUME_EXTEND = (accountId, projectId, volumeId) =>
  `${URL}/volume/extend/${accountId}/${projectId}/${volumeId}`;
export const VOLUME_ATTACH = (accountId, projectId, volumeId) =>
  `${URL}/volume/attach/${accountId}/${projectId}/${volumeId}`;
export const VOLUME_DETACH = (accountId, projectId, volumeId) =>
  `${URL}/volume/detach/${accountId}/${projectId}/${volumeId}`;
export const VOLUME_DELETE = (accountId, projectId, volumeId) =>
  `${URL}/volume/delete/${accountId}/${projectId}/${volumeId}`;
// Volume types for the create form
export const VOLUME_TYPES = (accountId) => `${URL}/volume/types/${accountId}`;
export const SECURITY_GROUP_GET = (accountId, projectId, securityGroupId) =>
  `${URL}/securitygroup/get/${accountId}/${projectId}/${securityGroupId}`;
export const SECURITY_GROUP_CREATE = (accountId, projectId) =>
  `${URL}/securitygroup/create/${accountId}/${projectId}`;
export const SECURITY_GROUP_UPDATE = (accountId, projectId, securityGroupId) =>
  `${URL}/securitygroup/update/${accountId}/${projectId}/${securityGroupId}`;
export const SECURITY_GROUP_DELETE = (accountId, projectId, securityGroupId) =>
  `${URL}/securitygroup/delete/${accountId}/${projectId}/${securityGroupId}`;

// Security group rules
export const RULE_TYPES = (accountId) => `${URL}/securitygroup/rule/types/${accountId}`;
export const RULE_PROTOCOLS = (accountId) => `${URL}/securitygroup/rule/protocols/${accountId}`;
export const RULE_LIST = (accountId, projectId, securityGroupId) =>
  `${URL}/securitygroup/rule/list/${accountId}/${projectId}/${securityGroupId}`;
export const RULE_CREATE = (accountId, projectId, securityGroupId) =>
  `${URL}/securitygroup/rule/create/${accountId}/${projectId}/${securityGroupId}`;
export const RULE_UPDATE = (accountId, projectId, securityGroupId, ruleId) =>
  `${URL}/securitygroup/rule/update/${accountId}/${projectId}/${securityGroupId}/${ruleId}`;
export const RULE_DELETE = (accountId, projectId, securityGroupId, ruleId) =>
  `${URL}/securitygroup/rule/delete/${accountId}/${projectId}/${securityGroupId}/${ruleId}`;

// Sub-users (IAM is per user, not per project)
export const SUBUSER_LIST = (accountId) => `${URL}/subuser/list/${accountId}`;
export const SUBUSER_CREATE = (accountId) => `${URL}/subuser/create/${accountId}`;
export const SUBUSER_DELETE = (accountId, subuserId) =>
  `${URL}/subuser/delete/${accountId}/${subuserId}`;
// Sets a sub-user's projects and role in each
export const PROJECT_MANAGE_USER = (accountId, subuserId) =>
  `${URL}/project/manage-user/${accountId}/${subuserId}`;

// Billing (root user): month is "YYYY-MM", omitted for the current month
export const BILLING_SUMMARY = (accountId, month) =>
  `${URL}/billing/summary/${accountId}${month ? `?month=${month}` : ""}`;
// Pay one invoice (POST)
export const BILLING_PAY = (accountId, invoiceId) => `${URL}/billing/pay/${accountId}/${invoiceId}`;

// Profile (the logged-in person, root user or sub-user)
export const PROFILE_GET = (accountId) => `${URL}/profile/get/${accountId}`;
export const PROFILE_UPDATE = (accountId) => `${URL}/profile/update/${accountId}`;
export const PROFILE_CHANGE_PASSWORD = (accountId) =>
  `${URL}/profile/change-password/${accountId}`;
// range: 7 | 30 | 90 days
export const ACTIVITY_OVERVIEW = (accountId, range) =>
  `${URL}/profile/activity/overview/${accountId}?range=${range}`;
export const ACTIVITY_RECENT = (accountId, limit) =>
  `${URL}/profile/activity/recent/${accountId}?limit=${limit}`;
