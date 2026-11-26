import React, { useState } from "react";
import { ConfigProvider, Modal } from "antd";
import { CheckCircleFilled, CloseCircleOutlined } from "@ant-design/icons";
import {
  CustomButton,
  CustomInputPassword,
  CustomSecondaryButton,
} from "../../../utils/custom-input";

// Same rules as the backend
const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (p) => p.length >= 8 },
  { label: "One capital letter (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { label: "One number (0-9)", test: (p) => /\d/.test(p) },
  { label: "One special character (!@#$...)", test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

const Label = ({ children }) => (
  <p className="text-[13px] font-medium text-[#344054] mb-1">
    {children} <span className="text-[#F04438]">*</span>
  </p>
);

const FieldError = ({ message }) =>
  message ? <p className="text-[12px] text-[#F04438] mt-1">{message}</p> : null;

function ChangePasswordModal({ open, onClose, onSave }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSave = async () => {
    if (saving) return;
    const errs = {};
    if (!form.current) errs.current = "Current password is required.";
    if (!PASSWORD_RULES.every((r) => r.test(form.next))) {
      errs.next = "New password doesn't meet all the requirements below.";
    } else if (form.next === form.current) {
      errs.next = "New password must be different from the current one.";
    }
    if (form.confirm !== form.next) errs.confirm = "Passwords don't match.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await onSave({ current_password: form.current, new_password: form.next });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={onClose}
        width={460}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">
              Change Password
            </span>
            <span className="text-[13px] font-normal text-[#535862]">
              Enter your current password, then choose a new one.
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
            <CustomButton label="Change Password" onClick={handleSave} loading={saving} />
          </div>
        }
      >
        <div className="flex flex-col gap-4 mt-3">
          <div>
            <Label>Current password</Label>
            <CustomInputPassword
              autoFocus
              autoComplete="current-password"
              placeholder="Enter current password"
              value={form.current}
              status={errors.current ? "error" : undefined}
              onChange={(e) => setField("current", e.target.value)}
            />
            <FieldError message={errors.current} />
          </div>
          <div>
            <Label>New password</Label>
            <CustomInputPassword
              autoComplete="new-password"
              placeholder="Enter a strong password"
              value={form.next}
              status={errors.next ? "error" : undefined}
              onChange={(e) => setField("next", e.target.value)}
            />
            <FieldError message={errors.next} />
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2">
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(form.next);
                return (
                  <p
                    key={rule.label}
                    className={`flex items-center gap-1 text-[12px] ${
                      met ? "text-[#079455]" : "text-[#667085]"
                    }`}
                  >
                    {met ? <CheckCircleFilled /> : <CloseCircleOutlined />}
                    {rule.label}
                  </p>
                );
              })}
            </div>
          </div>
          <div>
            <Label>Confirm new password</Label>
            <CustomInputPassword
              autoComplete="new-password"
              placeholder="Re-enter new password"
              value={form.confirm}
              status={errors.confirm ? "error" : undefined}
              onChange={(e) => setField("confirm", e.target.value)}
              onPressEnter={handleSave}
            />
            <FieldError message={errors.confirm} />
          </div>
        </div>
      </Modal>
    </ConfigProvider>
  );
}

export default ChangePasswordModal;
