const User = require("../models/User");
const SubUser = require("../models/SubUser");
const {
  hashPassword,
  comparePassword,
  generateToken,
} = require("../utils/jwt");
const { createWithUniqueId, generateAccountId } = require("../utils/generate-id");

const ACCOUNT_ID_REGEX = /^\d{10}$/;

exports.Signup = async function (req, res, next) {
  try {
    let { name, email, password } = req.body;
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
          }),
        3,
        generateAccountId,
      ),
    );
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
    return res.status(200).json({
      data: loginResponse(subUser, subUser.subuser_id),
      message: "success",
    });
  } catch (err) {
    next(err);
  }
};
