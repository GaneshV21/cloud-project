import React, { useState } from "react";
import { ConfigProvider, Modal } from "antd";
import { CustomButton, CustomInput, CustomSecondaryButton } from "../../../utils/custom-input";
import ZonePicker from "./ZonePicker";
import { formatAmount } from "../../../utils/common";

// Same rules as the backend
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;
const CIDR_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/;
const MIN_PREFIX = 16;
const MAX_PREFIX = 28;
const SUGGESTED_CIDRS = ["10.0.0.0/24", "172.16.0.0/24", "192.168.0.0/24"];

// Usable addresses in a CIDR (minus network, gateway and broadcast), or null when invalid
const usableAddresses = (cidr) => {
  const match = CIDR_REGEX.exec(cidr.trim());
  if (!match) return null;
  const prefix = Number(match[5]);
  if (match.slice(1, 5).some((n) => Number(n) > 255)) return null;
  if (prefix < MIN_PREFIX || prefix > MAX_PREFIX) return null;
  return 2 ** (32 - prefix) - 3;
};

const Label = ({ children }) => (
  <p className="text-[13px] font-medium text-[#344054] mb-1">
    {children} <span className="text-[#F04438]">*</span>
  </p>
);

const FieldError = ({ message }) =>
  message ? <p className="text-[12px] text-[#F04438] mt-1">{message}</p> : null;

// amount: price of one network (billamounts collection), null while unknown
function NetworkModal({ open, zones, networks = [], amount, onClose, onSave }) {
  const [form, setForm] = useState({ name: "", cidr: "", zone: zones?.[0]?.zone_id });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const zoneCounts = networks.reduce((acc, n) => {
    acc[n.availability_zone] = (acc[n.availability_zone] ?? 0) + 1;
    return acc;
  }, {});
  const usable = usableAddresses(form.cidr);

  const validate = () => {
    const next = {};
    const name = form.name.trim();
    const cidr = form.cidr.trim();
    if (!name) next.name = "Name is required.";
    else if (!NAME_REGEX.test(name)) {
      next.name = "Use letters, numbers, dots, dashes or underscores, starting with a letter or number.";
    } else if (networks.some((n) => n.name?.toLowerCase() === name.toLowerCase())) {
      next.name = "A network with this name already exists.";
    }
    if (!cidr) next.cidr = "CIDR range is required.";
    else if (!CIDR_REGEX.test(cidr)) next.cidr = "Enter an IPv4 CIDR range, e.g. 10.0.0.0/24.";
    else if (usable === null) next.cidr = `The prefix must be between /${MIN_PREFIX} and /${MAX_PREFIX}.`;
    if (!form.zone) next.zone = "Select an availability zone.";
    setErrors(next);
    return !Object.keys(next).length;
  };

  // Overlap and private-range checks happen on the server; its message is shown as a toast
  const handleSave = async () => {
    if (saving || !validate()) return;
    setSaving(true);
    try {
      await onSave({
        name: form.name.trim(),
        cidr: form.cidr.trim(),
        availability_zone: form.zone,
      });
    } finally {
      setSaving(false);
    }
  };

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
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">
              Create Network
            </span>
            <span className="text-[13px] font-normal text-[#535862]">
              A private network in one availability zone. Instances in that zone can join it.
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
            <CustomButton label="Create Network" onClick={handleSave} loading={saving} />
          </div>
        }
      >
        <div className="flex flex-col gap-4 mt-3">
          <div>
            <Label>Name</Label>
            <CustomInput
              autoFocus
              placeholder="e.g. app-network"
              maxLength={63}
              value={form.name}
              status={errors.name ? "error" : undefined}
              onChange={(e) => setField("name", e.target.value)}
            />
            <FieldError message={errors.name} />
          </div>

          <div>
            <Label>CIDR range</Label>
            <CustomInput
              placeholder="e.g. 10.0.0.0/24"
              value={form.cidr}
              status={errors.cidr ? "error" : undefined}
              onChange={(e) => setField("cidr", e.target.value)}
            />
            <FieldError message={errors.cidr} />
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[12px] text-[#667085] mr-1">Suggestions:</span>
                {SUGGESTED_CIDRS.map((cidr) => (
                  <button
                    type="button"
                    key={cidr}
                    onClick={() => setField("cidr", cidr)}
                    className="px-2 py-[1px] rounded-md text-[12px] cursor-pointer border-solid border-[1px] border-[#EAECF0] bg-[#F9FAFB] text-[#344054] hover:border-[#5142D4] hover:text-[#5142D4]"
                  >
                    {cidr}
                  </button>
                ))}
              </div>
              {usable !== null && (
                <span className="text-[12px] text-[#079455]">
                  {usable.toLocaleString()} usable addresses
                </span>
              )}
            </div>
          </div>

          <div>
            <Label>Availability zone</Label>
            <ZonePicker
              zones={zones}
              value={form.zone}
              counts={zoneCounts}
              onChange={(zone) => setField("zone", zone)}
            />
            <FieldError message={errors.zone} />
          </div>

          {amount !== null && amount !== undefined && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F7FF] border-solid border-[1px] border-[#E4E1FB]">
              <div className="flex flex-col">
                <span className="text-[13px] text-[#667085]">Estimated cost</span>
                <span className="text-[12px] text-[#98A2B3]">Flat price per network</span>
              </div>
              <span className="text-[20px] font-semibold text-[#5142D4]">
                {formatAmount(amount)}
                <span className="text-[13px] font-normal text-[#667085]"> / month</span>
              </span>
            </div>
          )}
        </div>
      </Modal>
    </ConfigProvider>
  );
}

export default NetworkModal;
