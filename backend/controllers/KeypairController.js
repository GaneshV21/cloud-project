const Keypair = require("../models/Keypair");
const { createWithUniqueId } = require("../utils/generate-id");
const { generateKeyPair } = require("../utils/jwt");
const { findUserProject, projectNotFound } = require("../utils/project-access");
const { QUOTAS, quotaExceeded } = require("../utils/quotas");

// Letters, numbers, dots, dashes and underscores; starts with a letter or number
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;
// Only SSH keypairs (generateKeyPair makes an Ed25519 SSH key)
const KEY_TYPES = ["ssh"];

const badRequest = (res, message) => res.status(400).json({ data: {}, message });

exports.listKeypair = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    const keypairList = await Keypair.find({ account_id, project_id }, { __v: 0 });
    res.status(200).json({
      data: keypairList,
      quota: QUOTAS.keypairs,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.createKeypair = async function (req, res, next) {
  try {
    let { account_id, project_id } = req.params;
    if (!(await findUserProject(account_id, project_id))) return projectNotFound(res);
    if ((await Keypair.countDocuments({ account_id, project_id })) >= QUOTAS.keypairs) {
      return quotaExceeded(res, `a project can have up to ${QUOTAS.keypairs} keypairs.`);
    }
    const name = String(req.body.name ?? "").trim();
    const type = String(req.body.type ?? "ssh").toLowerCase();
    if (!NAME_REGEX.test(name)) {
      return badRequest(
        res,
        "Name must be 1-63 letters, numbers, dots, dashes or underscores, starting with a letter or number",
      );
    }
    if (!KEY_TYPES.includes(type)) return badRequest(res, "Key type must be ssh");
    if (await Keypair.exists({ account_id, project_id, name })) {
      return badRequest(res, "A keypair with this name already exists");
    }
    const { private_key, public_key, fingerprint } = generateKeyPair();
    const keypairCreate = await createWithUniqueId((keypair_id) =>
      Keypair.create({
        keypair_id,
        account_id,
        project_id,
        name,
        type,
        public_key,
        fingerprint,
      }),
    );

    // The private key is only returned here, once; it is never stored
    res.status(200).json({
      data: { ...keypairCreate.toJSON(), private_key },
      message: "Created Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.getKeypair = async function (req, res, next) {
  try {
    let { account_id, project_id, keypair_id } = req.params;
    const keypairGet = await Keypair.findOne({ account_id, project_id, keypair_id }, { __v: 0 });
    if (!keypairGet) {
      return res.status(404).json({
        data: {},
        message: "Keypair Not Found",
      });
    }
    res.status(200).json({
      data: keypairGet,
      message: "Request Processed Successfully",
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteKeypair = async function (req, res, next) {
  try {
    let { account_id, project_id, keypair_id } = req.params;
    const keypairDelete = await Keypair.deleteOne({
      account_id,
      project_id,
      keypair_id,
    });
    res.status(200).json({
      data: keypairDelete,
      message: "Deleted Successfully",
    });
  } catch (error) {
    next(error);
  }
};
