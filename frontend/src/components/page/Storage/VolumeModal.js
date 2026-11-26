import React, { useState } from "react";
import { ConfigProvider, Modal } from "antd";
import { CheckCircleFilled } from "@ant-design/icons";
import {
  CustomButton,
  CustomInput,
  CustomSecondaryButton,
  CustomSelect,
  CustomTextArea,
} from "../../../utils/custom-input";
import ZonePicker from "../Network/ZonePicker";
import { formatAmount } from "../../../utils/common";

// Same rules as the backend
const NAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9._-]{0,62}$/;
const MAX_DESCRIPTION = 200;
const QUICK_SIZES = [10, 50, 100, 500];

const Label = ({ children, required }) => (
  <p className="text-[13px] font-medium text-[#344054] mb-1">
    {children} {required && <span className="text-[#F04438]">*</span>}
  </p>
);

const FieldError = ({ message }) =>
  message ? <p className="text-[12px] text-[#F04438] mt-1">{message}</p> : null;

// mode: "create" | "edit" (edit changes only the name and description)
// instances: the project's instances, for attaching on create
function VolumeModal({
  open,
  mode,
  volume,
  volumeTypes = [],
  zones = [],
  instances = [],
  volumes = [],
  onClose,
  onSave,
}) {
  const isEdit = mode === "edit";
  const [form, setForm] = useState({
    name: volume?.name ?? "",
    description: volume?.description ?? "",
    volumeType: volumeTypes.find((t) => t.type_id === "ssd")?.type_id ?? volumeTypes[0]?.type_id,
    size: "",
    zone: zones[0]?.zone_id,
    attachTo: undefined,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const type = volumeTypes.find((t) => t.type_id === form.volumeType);
  // Price per GB (billamounts collection) x size, once the size is a valid number
  const sizeGb = Number(form.size);
  const estimate =
    type && Number.isInteger(sizeGb) && sizeGb > 0 ? sizeGb * (type.amount ?? 0) : null;
  const zoneInstances = instances.filter((i) => i.availability_zone === form.zone);
  const instancesPerZone = instances.reduce((acc, i) => {
    acc[i.availability_zone] = (acc[i.availability_zone] ?? 0) + 1;
    return acc;
  }, {});

  // A new zone can't keep an instance from another zone
  const chooseZone = (zone) => {
    setField("zone", zone);
    if (!instances.some((i) => i.instance_id === form.attachTo && i.availability_zone === zone)) {
      setField("attachTo", undefined);
    }
  };

  const validate = () => {
    const next = {};
    const name = form.name.trim();
    if (!name) next.name = "Name is required.";
    else if (!NAME_REGEX.test(name)) {
      next.name = "Use letters, numbers, dots, dashes or underscores, starting with a letter or number.";
    } else if (
      volumes.some(
        (v) => v.volume_id !== volume?.volume_id && v.name?.toLowerCase() === name.toLowerCase()
      )
    ) {
      next.name = "A volume with this name already exists.";
    }
    if (!isEdit) {
      const size = Number(form.size);
      if (!type) next.volumeType = "Select a volume type.";
      if (!form.size) next.size = "Size is required.";
      else if (!Number.isInteger(size) || size < 1) next.size = "Enter a whole number of GB.";
      else if (type && size > type.max_size_gb) {
        next.size = `${type.name} volumes can be up to ${type.max_size_gb} GB.`;
      }
      if (!form.zone) next.zone = "Select an availability zone.";
    }
    setErrors(next);
    return !Object.keys(next).length;
  };

  const handleSave = async () => {
    if (saving || !validate()) return;
    setSaving(true);
    const base = { name: form.name.trim(), description: form.description.trim() };
    try {
      await onSave(
        isEdit
          ? base
          : {
              ...base,
              volume_type: form.volumeType,
              size: Number(form.size),
              availability_zone: form.zone,
              attached_to: form.attachTo ?? "",
            }
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfigProvider theme={{ token: { colorPrimary: "#5142D4", borderRadius: 8 } }}>
      <Modal
        open={open}
        onCancel={onClose}
        width={isEdit ? 480 : 620}
        centered
        destroyOnHidden
        title={
          <div className="flex flex-col">
            <span className="text-[17px] leading-6 font-semibold text-[#181D27]">
              {isEdit ? "Edit Volume" : "Create Volume"}
            </span>
            <span className="text-[13px] font-normal text-[#535862]">
              {isEdit
                ? "Update the volume's name and description."
                : "Block storage you can attach to an instance in the same zone."}
            </span>
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <CustomSecondaryButton label="Cancel" onClick={onClose} disabled={saving} />
            <CustomButton
              label={isEdit ? "Save Changes" : "Create Volume"}
              onClick={handleSave}
              loading={saving}
            />
          </div>
        }
      >
        <div className="flex flex-col gap-4 mt-3 max-h-[70vh] overflow-y-auto pr-1">
          <div>
            <Label required>Name</Label>
            <CustomInput
              autoFocus
              placeholder="e.g. db-data"
              maxLength={63}
              value={form.name}
              status={errors.name ? "error" : undefined}
              onChange={(e) => setField("name", e.target.value)}
            />
            <FieldError message={errors.name} />
          </div>

          <div>
            <Label>Description</Label>
            <CustomTextArea
              rows={2}
              placeholder="What is this volume for?"
              maxLength={MAX_DESCRIPTION}
              showCount
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
            />
          </div>

          {!isEdit && (
            <>
              <div>
                <Label required>Volume type</Label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {volumeTypes.map((t) => {
                    const selected = t.type_id === form.volumeType;
                    return (
                      <button
                        type="button"
                        key={t.type_id}
                        onClick={() => setField("volumeType", t.type_id)}
                        className={`relative flex flex-col gap-1 p-3 rounded-xl text-left cursor-pointer border-solid border-[1px] transition-colors ${
                          selected
                            ? "border-[#5142D4] bg-[#F8F7FF] shadow-[0_0_0_3px_#5142D41A]"
                            : "border-[#EAECF0] bg-white hover:border-[#C7C2F3]"
                        }`}
                      >
                        {selected && (
                          <CheckCircleFilled className="absolute top-3 right-3 text-[#5142D4]" />
                        )}
                        <span className="text-sm font-semibold text-[#101828] pr-5">{t.name}</span>
                        <span className="text-[12px] font-medium text-[#5142D4]">{t.iops}</span>
                        <span className="text-[12px] text-[#667085]">{t.description}</span>
                        <span className="text-[13px] font-semibold text-[#101828] mt-1">
                          {formatAmount(t.amount)}
                          <span className="text-[12px] font-normal text-[#667085]"> / GB / mo</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <FieldError message={errors.volumeType} />
              </div>

              <div>
                <Label required>Size (GB)</Label>
                <CustomInput
                  type="number"
                  min={1}
                  max={type?.max_size_gb}
                  placeholder={type ? `1 - ${type.max_size_gb}` : "e.g. 50"}
                  value={form.size}
                  status={errors.size ? "error" : undefined}
                  onChange={(e) => setField("size", e.target.value)}
                  suffix={<span className="text-[13px] text-[#98A2B3]">GB</span>}
                />
                <FieldError message={errors.size} />
                <div className="flex flex-wrap items-center gap-1 mt-2">
                  {QUICK_SIZES.filter((s) => !type || s <= type.max_size_gb).map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setField("size", String(s))}
                      className={`px-2 py-[1px] rounded-md text-[12px] cursor-pointer border-solid border-[1px] ${
                        Number(form.size) === s
                          ? "border-[#5142D4] text-[#5142D4] bg-[#F8F7FF]"
                          : "border-[#EAECF0] bg-[#F9FAFB] text-[#344054] hover:border-[#5142D4] hover:text-[#5142D4]"
                      }`}
                    >
                      {s} GB
                    </button>
                  ))}
                  <span className="text-[12px] text-[#98A2B3] ml-1">
                    Can be extended later, not reduced.
                  </span>
                </div>
              </div>

              <div>
                <Label required>Availability zone</Label>
                <ZonePicker
                  zones={zones}
                  value={form.zone}
                  counts={instancesPerZone}
                  countLabel="instance"
                  onChange={chooseZone}
                />
                <FieldError message={errors.zone} />
              </div>

              <div>
                <Label>Attach to</Label>
                <CustomSelect
                  allowClear
                  showSearch
                  className="w-full"
                  optionFilterProp="label"
                  placeholder={
                    zoneInstances.length
                      ? "Optional: attach to an instance"
                      : "No instances in this zone"
                  }
                  disabled={!zoneInstances.length}
                  value={form.attachTo}
                  onChange={(value) => setField("attachTo", value)}
                  options={zoneInstances.map((i) => ({ value: i.instance_id, label: i.name }))}
                />
                <p className="text-[12px] text-[#667085] mt-1">
                  Leave empty to keep the volume available. You can attach it later.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F7FF] border-solid border-[1px] border-[#E4E1FB]">
                <div className="flex flex-col">
                  <span className="text-[13px] text-[#667085]">Estimated cost</span>
                  <span className="text-[12px] text-[#98A2B3]">
                    {estimate !== null
                      ? `${sizeGb} GB × ${formatAmount(type.amount)} per GB`
                      : "Enter a size to see the price"}
                  </span>
                </div>
                <span className="text-[20px] font-semibold text-[#5142D4]">
                  {estimate !== null ? formatAmount(estimate) : "—"}
                  {estimate !== null && (
                    <span className="text-[13px] font-normal text-[#667085]"> / month</span>
                  )}
                </span>
              </div>
            </>
          )}
        </div>
      </Modal>
    </ConfigProvider>
  );
}

export default VolumeModal;
