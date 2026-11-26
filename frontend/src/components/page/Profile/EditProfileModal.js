import React, { useState } from "react";
import { ConfigProvider, Modal } from "antd";
import { CustomButton, CustomInput, CustomSecondaryButton } from "../../../utils/custom-input";

// Same rule as the backend
const PHONE_REGEX = /^\+?[0-9][0-9\s-]{6,19}$/;

const Label = ({ children, required }) => (
  <p className="text-[13px] font-medium text-[#344054] mb-1">
    {children} {required && <span className="text-[#F04438]">*</span>}
  </p>
);

const FieldError = ({ message }) =>
  message ? <p className="text-[12px] text-[#F04438] mt-1">{message}</p> : null;

function EditProfileModal({ open, profile, onClose, onSave }) {
  const [form, setForm] = useState({
    name: profile?.name ?? "",
    phone: profile?.phone ?? "",
    organization: profile?.organization ?? "",
    address: profile?.address ?? "",
    state: profile?.state ?? "",
    country: profile?.country ?? "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleSave = async () => {
    if (saving) return;
    const next = {};
    if (!form.name.trim()) next.name = "Name is required.";
    if (form.phone.trim() && !PHONE_REGEX.test(form.phone.trim())) {
      next.phone = "Enter a valid phone number, e.g. +91 98765 43210.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSave(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])));
    } finally {
      setSaving(false);
    }
  };

  const input = (key, placeholder, props = {}) => (
    <CustomInput
      placeholder={placeholder}
      maxLength={100}
      value={form[key]}
      status={errors[key] ? "error" : undefined}
      onChange={(e) => setField(key, e.target.value)}
      {...props}
    />
  );

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={onClose}
        width={560}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">Edit Profile</span>
            <span className="text-[13px] font-normal text-[#535862]">
              Update your personal details. Your email is your login and can't be changed here.
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
            <CustomButton label="Save Changes" onClick={handleSave} loading={saving} />
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-4 mt-3">
          <div>
            <Label required>Full name</Label>
            {input("name", "e.g. Ganesh V", { autoFocus: true, maxLength: 50 })}
            <FieldError message={errors.name} />
          </div>
          <div>
            <Label>Email</Label>
            <CustomInput value={profile?.email} disabled />
          </div>
          <div>
            <Label>Phone number</Label>
            {input("phone", "+91 98765 43210", { maxLength: 20 })}
            <FieldError message={errors.phone} />
          </div>
          <div>
            <Label>Organization</Label>
            {input("organization", "e.g. Zybisys Consulting Services")}
          </div>
          <div className="col-span-2">
            <Label>Address</Label>
            {input("address", "Street, area")}
          </div>
          <div>
            <Label>City / State</Label>
            {input("state", "e.g. Trichy")}
          </div>
          <div>
            <Label>Country</Label>
            {input("country", "e.g. India")}
          </div>
        </div>
      </Modal>
    </ConfigProvider>
  );
}

export default EditProfileModal;
