const ActivityLog = require("../models/ActivityLog");
const { hashPassword, comparePassword } = require("../utils/jwt");
const { findMember, updateMember } = require("../utils/project-access");

// Profile of the logged-in person (req.auth): the root user or a sub-user.

const MAX_FIELD = 100;
const PHONE_REGEX = /^\+?[0-9][0-9\s-]{6,19}$/;
const EDITABLE_FIELDS = ["phone", "organization", "address", "state", "country"];

// Same rules as signup and the Add User form
const PASSWORD_RULES = [
  [(p) => p.length >= 8, "at least 8 characters"],
  [(p) => /[A-Z]/.test(p), "a capital letter"],
  [(p) => /\d/.test(p), "a number"],
  [(p) => /[^A-Za-z0-9\s]/.test(p), "a special character"],
];

const ACTIVITY_RANGES = [7, 30, 90];
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RECENT = 100;

const badRequest = (res, message) => res.status(400).json({ data: {}, message });
const notFound = (res) => res.status(404).json({ data: {}, message: "User Not Found" });

const toProfile = (person) => ({
  account_id: person.account_id,
  user_id: person.is_superuser ? person.user_id : person.subuser_id,
  is_superuser: person.is_superuser !== false,
  role: person.is_superuser !== false ? "Admin" : "Sub-user",
  name: person.name,
  email: person.email,
  phone: person.phone ?? "",
  organization: person.organization ?? "",
  address: person.address ?? "",
  state: person.state ?? "",
  country: person.country ?? "",
  status: person.status ?? "Active",
  member_since: person.createdAt ?? person._id?.getTimestamp?.() ?? null,
  password_changed_at: person.password_changed_at ?? null,
});

exports.getProfile = async function (req, res, next) {
  try {
    const person = await findMember(req.auth, { password: 0, project_roles: 0 });
    if (!person) return notFound(res);
    res.status(200).json({ data: toProfile(person), message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};

// Body: { name, phone, organization, address, state, country }. Email stays as is (it's the login).
exports.updateProfile = async function (req, res, next) {
  try {
    const name = String(req.body.name ?? "").trim();
    if (!name) return badRequest(res, "Name is required");
    if (name.length > 50) return badRequest(res, "Name can be up to 50 characters");
    const update = { name };
    for (const field of EDITABLE_FIELDS) {
      const value = String(req.body[field] ?? "").trim();
      if (value.length > MAX_FIELD) {
        return badRequest(res, `${field} can be up to ${MAX_FIELD} characters`);
      }
      update[field] = value;
    }
    if (update.phone && !PHONE_REGEX.test(update.phone)) {
      return badRequest(res, "Enter a valid phone number, e.g. +91 98765 43210");
    }
    await updateMember(req.auth, update);
    const person = await findMember(req.auth, { password: 0, project_roles: 0 });
    if (!person) return notFound(res);
    res.status(200).json({ data: toProfile(person), message: "Profile Updated Successfully" });
  } catch (error) {
    next(error);
  }
};

// Body: { current_password, new_password }
exports.changePassword = async function (req, res, next) {
  try {
    const current = String(req.body.current_password ?? "");
    const newPassword = String(req.body.new_password ?? "");
    const person = await findMember(req.auth, { password: 1 });
    if (!person) return notFound(res);
    if (!current || !(await comparePassword(current, person.password))) {
      return badRequest(res, "Current password is incorrect");
    }
    const missing = PASSWORD_RULES.filter(([test]) => !test(newPassword)).map(([, l]) => l);
    if (missing.length) return badRequest(res, `New password needs ${missing.join(", ")}`);
    if (await comparePassword(newPassword, person.password)) {
      return badRequest(res, "New password must be different from the current one");
    }
    const password_changed_at = new Date();
    await updateMember(req.auth, {
      password: await hashPassword(newPassword),
      password_changed_at,
    });
    res.status(200).json({
      data: { password_changed_at },
      message: "Password Changed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// Day index (0 = oldest day of the period) for a timestamp
const dayIndex = (date, start) => Math.floor((date - start) / DAY_MS);

// ?range=7|30|90 (days). For each metric: total in the period, % change against the
// period before it (null when that was 0), and a per-day series for the sparkline.
exports.activityOverview = async function (req, res, next) {
  try {
    const range = ACTIVITY_RANGES.includes(Number(req.query.range)) ? Number(req.query.range) : 30;
    const now = Date.now();
    const start = new Date(now - range * DAY_MS);
    const previousStart = new Date(now - 2 * range * DAY_MS);
    const logs = await ActivityLog.find(
      {
        account_id: req.auth.account_id,
        actor_id: req.auth.user_id,
        createdAt: { $gte: previousStart },
      },
      { category: 1, project_id: 1, createdAt: 1 },
    );
    const current = logs.filter((l) => l.createdAt >= start);
    const previous = logs.filter((l) => l.createdAt < start);

    const metric = (pick, countOf) => {
      const total = countOf(current.filter(pick));
      const before = countOf(previous.filter(pick));
      const series = Array.from({ length: range }, (_, day) =>
        countOf(current.filter((l) => pick(l) && dayIndex(l.createdAt, start) === day)),
      );
      return {
        total,
        change_pct: before ? Math.round(((total - before) / before) * 100) : null,
        series,
      };
    };
    const count = (list) => list.length;
    const distinctProjects = (list) => new Set(list.map((l) => l.project_id)).size;

    res.status(200).json({
      data: {
        range,
        logins: metric((l) => l.category === "login", count),
        projects_accessed: metric((l) => !!l.project_id, distinctProjects),
        changes: metric((l) => ["create", "update", "delete"].includes(l.category), count),
      },
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

// ?limit=5 (max 100): the person's latest actions, newest first
exports.recentActivity = async function (req, res, next) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 5, 1), MAX_RECENT);
    const logs = await ActivityLog.find(
      { account_id: req.auth.account_id, actor_id: req.auth.user_id },
      { _id: 0, category: 1, module: 1, action: 1, message: 1, ip: 1, createdAt: 1 },
    )
      .sort({ createdAt: -1 })
      .limit(limit);
    res.status(200).json({ data: logs, message: "Request Processed Successfully" });
  } catch (error) {
    next(error);
  }
};
