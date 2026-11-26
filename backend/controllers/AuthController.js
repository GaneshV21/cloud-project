const User = require("../models/User");
const SubUser = require("../models/SubUser");
const Billing = require("../models/Billing");
const {
  hashPassword,
  comparePassword,
  generateToken,
} = require("../utils/jwt");
const { createWithUniqueId, generateAccountId } = require("../utils/generate-id");
const { clientIp, logActivity } = require("../utils/activity-log");

const ACCOUNT_ID_REGEX = /^\d{10}$/;

exports.Signup = async function (req, res, next) {
  try {
    let { name, email, password } = req.body;
    const clean = (value) => String(value ?? "").trim();
    const profile = {
      country: clean(req.body.country),
      state: clean(req.body.state),
      address: clean(req.body.address),
      phone: clean(req.body.phone),
    };
    let existUser = await User.findOne({ email });
    if (existUser) {
      return res.status(400).json({
        data: {},
        message: "User already Exist",
      });
    }
    const hashedPassword = await hashPassword(password);
    // Every signup is a new account with its own 10-digit account_id
    const newUser = await createWithUniqueId((user_id) =>
      createWithUniqueId(
        (account_id) =>
          User.create({
            user_id,
            account_id,
            is_superuser: true,
            name,
            email,
            password: hashedPassword,
            ...profile,
          }),
        3,
        generateAccountId,
      ),
    );
    // Billing record for the new account. If it can't be created, undo the signup
    // so the account never exists without billing.
    try {
      await Billing.create({
        account_id: newUser.account_id,
        user_id: newUser.user_id,
        name: newUser.name,
        email: newUser.email,
        billing_type: "postpaid",
        ...profile,
      });
    } catch (billingError) {
      await User.deleteOne({ _id: newUser._id });
      throw billingError;
    }
    const userData = newUser.toJSON();
    sanitizeUser(userData);

    return res.status(201).json({
      data: userData,
      message: "User registered Successfully",
    });
  } catch (err) {
    next(err);
  }
};

function sanitizeUser(user) {
  ["_id", "password", "__v"].forEach((field) => delete user[field]);
}

// Token + public profile. user_id is the root user's user_id or the sub-user's subuser_id,
// so the rest of the app can treat both the same way.
const loginResponse = (person, user_id) => {
  const token = generateToken({
    user_id,
    account_id: person.account_id,
    is_superuser: person.is_superuser,
    name: person.name,
    email: person.email,
  });
  const userData = person.toJSON();
  sanitizeUser(userData);
  return { ...userData, user_id, token };
};

// Login entry for the profile's activity overview and recent activity
const recordLogin = (req, person, user_id) => {
  const ip = clientIp(req);
  logActivity({
    account_id: person.account_id,
    actor_id: user_id,
    is_superuser: person.is_superuser,
    category: "login",
    module: "auth",
    action: "login",
    message: `Logged in from ${ip || "an unknown address"}`,
    ip,
  });
};

// Root user: email + password
exports.Login = async function (req, res, next) {
  try {
    let { email, password } = req.body;
    let existUser = await User.findOne({ email });
    if (!existUser) {
      return res.status(404).json({
        data: {},
        message: "User not Found",
      });
    }
    let passwordCheck = await comparePassword(password, existUser?.password);
    if (!passwordCheck) {
      return res.status(400).json({
        data: {},
        message: "Verify the username and password are correct or not",
      });
    }
    recordLogin(req, existUser, existUser.user_id);
    return res.status(200).json({
      data: loginResponse(existUser, existUser.user_id),
      message: "success",
    });
  } catch (err) {
    next(err);
  }
};

// Sub-user: account_id + email + password. One message for every failure,
// so the form doesn't reveal which accounts or emails exist.
exports.SubUserLogin = async function (req, res, next) {
  try {
    const account_id = String(req.body.account_id ?? "").trim();
    const email = String(req.body.email ?? "").trim().toLowerCase();
    const password = req.body.password ?? "";
    const invalid = () =>
      res.status(400).json({ data: {}, message: "Invalid account ID, email or password" });

    if (!ACCOUNT_ID_REGEX.test(account_id) || !email || !password) return invalid();
    const subUser = await SubUser.findOne({ account_id, email });
    if (!subUser || !(await comparePassword(password, subUser.password))) return invalid();
    if (subUser.status !== "Active") {
      return res.status(403).json({ data: {}, message: "This user is inactive. Contact your account admin." });
    }
    recordLogin(req, subUser, subUser.subuser_id);
    return res.status(200).json({
      data: loginResponse(subUser, subUser.subuser_id),
      message: "success",
    });
  } catch (err) {
    next(err);
  }
};
