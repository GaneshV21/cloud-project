import React, { useState } from "react";
import { ConfigProvider, Modal, message } from "antd";
import {
  CopyOutlined,
  DownloadOutlined,
  ExclamationCircleFilled,
  KeyOutlined,
} from "@ant-design/icons";
import { CustomButton, CustomInput, CustomSecondaryButton } from "../../../utils/custom-input";

// Same rule as the backend
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;

// Saves the private key as <name>.pem
const downloadKey = (name, privateKey) => {
  const url = URL.createObjectURL(new Blob([privateKey], { type: "application/x-pem-file" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.pem`;
  link.click();
  URL.revokeObjectURL(url);
};

// Step 1: name the keypair. Step 2: the private key, shown once (the server never stores it).
// onCreate(payload) resolves with the created keypair (including private_key), or throws.
function KeypairModal({ open, existingNames = [], onClose, onCreate }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);
  const [downloaded, setDownloaded] = useState(false);

  const handleCreate = async () => {
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed) return setError("Name is required.");
    if (!NAME_REGEX.test(trimmed)) {
      return setError("Use letters, numbers, dots, dashes or underscores, starting with a letter or number.");
    }
    if (existingNames.some((n) => n?.toLowerCase() === trimmed.toLowerCase())) {
      return setError("A keypair with this name already exists.");
    }
    setSaving(true);
    try {
      const keypair = await onCreate({ name: trimmed, type: "ssh" });
      if (keypair) {
        setCreated(keypair);
        // Start the download right away so the key isn't lost
        downloadKey(keypair.name, keypair.private_key);
        setDownloaded(true);
      }
    } finally {
      setSaving(false);
    }
  };

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(created.private_key);
      message.success("Private key copied.");
    } catch {
      message.error("Couldn't copy. Use Download instead.");
    }
  };

  // Closing after creation needs a confirmation if the key was never downloaded
  const handleClose = () => {
    if (created && !downloaded) {
      Modal.confirm({
        title: "Close without saving the private key?",
        content: "It can't be shown again. You'd have to create a new keypair.",
        okText: "Close anyway",
        okButtonProps: { danger: true },
        onOk: onClose,
      });
      return;
    }
    onClose();
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={handleClose}
        maskClosable={!created}
        width={created ? 560 : 460}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">
              {created ? "Save Your Private Key" : "Create Keypair"}
            </span>
            <span className="text-[13px] font-normal text-[#535862]">
              {created
                ? `Keypair "${created.name}" was created. This is the only time you can get its private key.`
                : "An SSH keypair for logging in to instances. You'll get the private key once."}
            </span>
          </div>
        }
        footer={
          created ? (
            <div className="flex justify-end">
              <CustomButton label="Done" onClick={handleClose} />
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
              <CustomButton label="Create Keypair" onClick={handleCreate} loading={saving} />
            </div>
          )
        }
      >
        {!created ? (
          <div className="flex flex-col gap-4 mt-3">
            <div>
              <p className="text-[13px] font-medium text-[#344054] mb-1">
                Name <span className="text-[#F04438]">*</span>
              </p>
              <CustomInput
                autoFocus
                placeholder="e.g. my-laptop"
                maxLength={63}
                value={name}
                status={error ? "error" : undefined}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                onPressEnter={handleCreate}
              />
              {error && <p className="text-[12px] text-[#F04438] mt-1">{error}</p>}
            </div>
            <div>
              <p className="text-[13px] font-medium text-[#344054] mb-1">Key type</p>
              <div className="flex items-center gap-3 p-3 rounded-xl border-solid border-[1px] border-[#5142D4] bg-[#F8F7FF]">
                <KeyOutlined className="text-[#5142D4]" />
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-[#101828]">SSH</span>
                  <span className="text-[12px] text-[#667085]">Ed25519 SSH key, modern and secure</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 mt-3">
            <div className="flex items-start gap-2 p-3 rounded-xl bg-[#FFFAEB] border-solid border-[1px] border-[#FEDF89]">
              <ExclamationCircleFilled className="text-[#DC6803] mt-[3px]" />
              <p className="text-[13px] text-[#93370D]">
                The private key isn't stored anywhere. It was downloaded as{" "}
                <span className="font-semibold">{created.name}.pem</span>. Keep it safe; anyone
                with this file can log in to instances that use this keypair.
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-[13px] font-medium text-[#344054]">Private key</p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={copyKey}
                    className="flex items-center gap-1 text-[13px] font-medium text-[#5142D4] bg-transparent border-0 cursor-pointer hover:underline"
                  >
                    <CopyOutlined /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadKey(created.name, created.private_key);
                      setDownloaded(true);
                    }}
                    className="flex items-center gap-1 text-[13px] font-medium text-[#5142D4] bg-transparent border-0 cursor-pointer hover:underline"
                  >
                    <DownloadOutlined /> Download again
                  </button>
                </div>
              </div>
              <pre className="m-0 p-3 max-h-[180px] overflow-auto rounded-lg bg-[#101828] text-[#D0D5DD] text-[11px] leading-4 whitespace-pre-wrap break-all">
                {created.private_key}
              </pre>
            </div>
            <div>
              <p className="text-[13px] font-medium text-[#344054] mb-1">Fingerprint</p>
              <p className="text-[12px] font-mono text-[#475467] break-all">{created.fingerprint}</p>
            </div>
          </div>
        )}
      </Modal>
    </ConfigProvider>
  );
}

export default KeypairModal;
