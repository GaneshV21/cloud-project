const Project = require("../models/Project");
const User = require("../models/User");
const SubUser = require("../models/SubUser");
const Instance = require("../models/Instance");
const Keypair = require("../models/Keypair");
const Network = require("../models/Network");
const SecurityGroup = require("../models/SecurityGroup");
const SecurityGroupRule = require("../models/SecurityGroupRule");
const Volume = require("../models/Volume");
const Billing = require("../models/Billing");
const ActivityLog = require("../models/ActivityLog");
const { RESOURCES, monthKey, isBillingPaused } = require("../utils/resource-billing");
const { createWithUniqueId } = require("../utils/generate-id");
const { QUOTAS } = require("../utils/quotas");
const { adminProjectRole, buildProjectRoles } = require("../utils/project-roles");
const {
  canUseProject,
  findMember,
  projectNotFound,
  updateMember,
} = require("../utils/project-access");

exports.listProject = async function (req, res, next) {
  try {
    let { account_id } = req.params;
    // Only the projects in the logged-in person's project_roles (and still existing)
    const user = await findMember(req.auth, { current_project_id: 1, project_roles: 1 });
    const roleById = Object.fromEntries(
      (user?.project_roles ?? []).map((r) => [r.project_id, r]),
    );
    const projects = await Project.find({
      account_id,
      project_id: { $in: Object.keys(roleById) },
    }).sort({ createdAt: 1 });
    const projectList = projects.map((project) => ({
      ...project.toJSON(),
      role: roleById[project.project_id].role,
      permissions: roleById[project.project_id].permissions,
    }));

    let current_project_id = user?.current_project_id || "";
    // Saved project was deleted: clear it
    if (current_project_id && !projectList.some((p) => p.project_id === current_project_id)) {
      current_project_id = "";
    }
    // Only one project: it's the current one
    if (!current_project_id && projectList.length === 1) {
      current_project_id = projectList[0].project_id;
    }
    if (user && current_project_id !== (user.current_project_id || "")) {
      await updateMember(req.auth, { current_project_id });
    }

    res.status(200).json({
      data: projectList,
      current_project_id,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.createProject = async function (req, res, next) {
  try {
    let { account_id } = req.params;
    const { name, description } = req.body;
    const projectCreate = await createWithUniqueId((project_id) =>
      Project.create({
        project_id,
        account_id,
        name,
        description,
      }),
    );
    // The creator (the account's root user) is the project's admin, with every permission
    await updateMember(req.auth, { $push: { project_roles: adminProjectRole(projectCreate) } });
    res.status(200).json({
      data: projectCreate,
      message: "Created Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.getProject = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await canUseProject(req.auth, project_id))) return projectNotFound(res);
    const projectGet = await Project.findOne({ account_id, project_id });
    if (!projectGet) {
      return res.status(404).json({
        data: {},
        message: "Project Not Found",
      });
    }
    res.status(200).json({
      data: projectGet,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.updateProject = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    const { name, description } = req.body;
    const projectUpdate = await Project.findOneAndUpdate(
      { account_id, project_id },
      { name, description },
      { new: true },
    );
    if (!projectUpdate) {
      return res.status(404).json({
        data: {},
        message: "Not Found",
      });
    }
    // Keep the stored project name in everyone's project_roles in sync
    const renamed = [
      { "project_roles.project_id": project_id },
      { $set: { "project_roles.$[entry].project_name": projectUpdate.name } },
      { arrayFilters: [{ "entry.project_id": project_id }] },
    ];
    await Promise.all([User.updateMany(...renamed), SubUser.updateMany(...renamed)]);
    res.status(200).json({
      data: projectUpdate,
      message: "Updated Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Sub-users of this user who have access to the project
const findProjectSubUsers = (account_id, project_id) =>
  SubUser.find(
    { account_id, "project_roles.project_id": project_id },
    { _id: 0, subuser_id: 1, name: 1, email: 1 },
  ).sort({ createdAt: 1 });

// How many of each resource (and sub-users) a project contains
const countProjectResources = async (account_id, project_id) => {
  const filter = { account_id, project_id };
  const [instances, keypairs, networks, security_groups, security_group_rules, volumes, users] =
    await Promise.all([
      Instance.countDocuments(filter),
      Keypair.countDocuments(filter),
      Network.countDocuments(filter),
      SecurityGroup.countDocuments(filter),
      SecurityGroupRule.countDocuments(filter),
      Volume.countDocuments(filter),
      SubUser.countDocuments({ account_id, "project_roles.project_id": project_id }),
    ]);
  return { instances, keypairs, networks, security_groups, security_group_rules, volumes, users };
};

const RESOURCE_LABELS = {
  instances: "instance",
  keypairs: "keypair",
  networks: "network",
  security_groups: "security group",
  security_group_rules: "security group rule",
  volumes: "volume",
  users: "user",
};

exports.deleteProject = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    const project = await Project.findOne({ account_id, project_id });
    if (!project) {
      return res.status(404).json({
        data: {},
        message: "Project Not Found",
      });
    }

    // Only an empty project with no sub-users in it can be deleted
    const counts = await countProjectResources(account_id, project_id);
    const remaining = Object.entries(counts)
      .filter(([, count]) => count > 0)
      .map(([key, count]) => `${count} ${RESOURCE_LABELS[key]}${count === 1 ? "" : "s"}`);
    if (remaining.length) {
      const users = counts.users ? await findProjectSubUsers(account_id, project_id) : [];
      return res.status(400).json({
        data: { counts, users },
        message: `This project still has ${remaining.join(", ")}. Remove them first.`,
      });
    }

    const projectDelete = await Project.deleteOne({ account_id, project_id });
    // Take the project out of everyone's project_roles, and unselect it where it was current
    await Promise.all(
      [User, SubUser].flatMap((Model) => [
        Model.updateMany(
          { "project_roles.project_id": project_id },
          { $pull: { project_roles: { project_id } } },
        ),
        Model.updateMany({ current_project_id: project_id }, { current_project_id: "" }),
      ]),
    );
    res.status(200).json({
      data: projectDelete,
      message: "Deleted Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Saves the project the user is working in as their current_project_id
exports.selectProject = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await canUseProject(req.auth, project_id))) return projectNotFound(res);
    const project = await Project.findOne({ account_id, project_id });
    await updateMember(req.auth, { current_project_id: project_id });
    res.status(200).json({
      data: project,
      message: "Project Selected",
    });
  } catch (error) {
    next(error);
  }
};

// Which permission module each summary count belongs to
const COUNT_MODULES = {
  instances: "instance",
  keypairs: "keypair",
  networks: "network",
  security_groups: "security_group",
  security_group_rules: "security_group",
  volumes: "volume",
};

// Resource counts for a project's dashboard
exports.projectSummary = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await canUseProject(req.auth, project_id))) return projectNotFound(res);
    const project = await Project.findOne({ account_id, project_id });
    const [counts, users] = await Promise.all([
      countProjectResources(account_id, project_id),
      // Only the root user manages (and sees) the account's users
      req.auth.is_superuser ? findProjectSubUsers(account_id, project_id) : [],
    ]);
    // Sub-users only see counts of what their role can read (null = not allowed)
    if (!req.auth.is_superuser) {
      const member = await findMember(req.auth, { project_roles: 1 });
      const permissions =
        member?.project_roles.find((r) => r.project_id === project_id)?.permissions ?? [];
      Object.entries(COUNT_MODULES).forEach(([key, module]) => {
        if (!permissions.includes(`${module}:read`)) counts[key] = null;
      });
      counts.users = null;
    }
    const canReadInstances = counts.instances !== null;
    const [instanceStatus, recentActivity, cost] = await Promise.all([
      canReadInstances ? countInstancesByStatus(account_id, project_id) : null,
      // Root user: everyone's actions in the project; sub-user: their own
      ActivityLog.find(
        {
          account_id,
          project_id,
          ...(!req.auth.is_superuser && { actor_id: req.auth.user_id }),
        },
        { _id: 0, category: 1, module: 1, message: 1, createdAt: 1 },
      )
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      req.auth.is_superuser ? projectCostThisMonth(account_id, project_id) : null,
    ]);
    res.status(200).json({
      data: {
        project,
        counts,
        users,
        quotas: QUOTAS,
        instance_status: instanceStatus,
        recent_activity: recentActivity,
        cost,
      },
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// { running, shutoff } instances in the project
const countInstancesByStatus = async (account_id, project_id) => {
  const [running, shutoff] = await Promise.all([
    Instance.countDocuments({ account_id, project_id, status: "Running" }),
    Instance.countDocuments({ account_id, project_id, status: "Shutoff" }),
  ]);
  return { running, shutoff };
};

// This month's charges and the current hourly rate of the project's resources
const projectCostThisMonth = async (account_id, project_id) => {
  const bill = await Billing.findOne({ account_id }).lean();
  const month = monthKey();
  let monthUsage = 0;
  let hourlyRate = 0;
  for (const [kind, { amountField }] of Object.entries(RESOURCES)) {
    for (const line of bill?.[kind] ?? []) {
      if (line.project_id !== project_id) continue;
      monthUsage += Number(line.monthly_usage?.[month]) || 0;
      if (!line.deleted && !isBillingPaused(line)) hourlyRate += Number(line[amountField]) || 0;
    }
  }
  const round2 = (n) => Math.round(n * 100) / 100;
  return { month, month_usage: round2(monthUsage), hourly_rate: round2(hourlyRate) };
};

// Sets which of this user's projects a sub-user can use, and the role in each.
// Body: { projects: [{ project_id, role, permissions }] }; an empty list removes all access.
exports.manageUser = async function (req, res, next) {
  try {
    let { account_id, subuser_id } = req.params;
    const subUser = await SubUser.findOne({ account_id, subuser_id });
    if (!subUser) {
      return res.status(404).json({
        data: {},
        message: "User Not Found",
      });
    }
    const { project_roles, error } = await buildProjectRoles(account_id, req.body.projects ?? []);
    if (error) {
      return res.status(error === "Project Not Found" ? 404 : 400).json({
        data: {},
        message: error,
      });
    }
    const update = { project_roles };
    // Lost access to the project they were working in
    if (!project_roles.some((r) => r.project_id === subUser.current_project_id)) {
      update.current_project_id = "";
    }
    const subUserUpdate = await SubUser.findOneAndUpdate(
      { account_id, subuser_id },
      update,
      { new: true, projection: { password: 0, _id: 0, __v: 0 } },
    );
    res.status(200).json({
      data: subUserUpdate,
      message: "User Access Updated Successfully",
    });
  } catch (error) {
    next(error);
  }
};
