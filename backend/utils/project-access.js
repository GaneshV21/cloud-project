const Project = require("../models/Project");
const User = require("../models/User");
const SubUser = require("../models/SubUser");

// The project in the URL must belong to the account
const findUserProject = (account_id, project_id) => Project.exists({ account_id, project_id });

const projectNotFound = (res) =>
  res.status(404).json({ data: {}, message: "Project Not Found" });

// The logged-in person (req.auth from AuthMiddleWare): the root user in the auth
// collection, or a sub-user in the subusers collection
const memberModel = (auth) => (auth.is_superuser ? User : SubUser);
const memberFilter = (auth) =>
  auth.is_superuser
    ? { account_id: auth.account_id, user_id: auth.user_id }
    : { account_id: auth.account_id, subuser_id: auth.user_id };
const findMember = (auth, projection) => memberModel(auth).findOne(memberFilter(auth), projection);
const updateMember = (auth, update) => memberModel(auth).updateOne(memberFilter(auth), update);

// The project exists in the account and the person has a role in it
const canUseProject = async (auth, project_id) => {
  if (!(await findUserProject(auth.account_id, project_id))) return false;
  if (auth.is_superuser) return true;
  const member = await findMember(auth, { project_roles: 1 });
  return !!member?.project_roles.some((r) => r.project_id === project_id);
};

module.exports = {
  findUserProject,
  projectNotFound,
  findMember,
  updateMember,
  canUseProject,
};
